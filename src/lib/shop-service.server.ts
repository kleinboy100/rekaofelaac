import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Everything here runs on Lovable hosting, where the private keys live. Other hosts (Netlify)
// forward /api/public/* to it, so they never need those keys themselves.
export const WEBHOOK_URL = "https://project--dc2c59f6-c409-4423-a6ed-f0491c59d535.lovable.app/api/public/yoco-webhook";
const MAPBOX_GATEWAY = "https://connector-gateway.lovable.dev/mapbox";
const YOCO_API = "https://payments.yoco.com/api";

export class ServiceError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

export function failure(error: unknown) {
  if (error instanceof ServiceError) return Response.json({ error: error.message }, { status: error.status });
  console.error(error);
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

function setting(name: string) {
  const value = process.env[name];
  if (!value) throw new ServiceError(503, "This feature is not available on this site yet.");
  return value;
}

export const serviceSecret = () => setting("ORDER_SERVICE_SECRET");

export function databaseClient(token?: string): SupabaseClient<Database> {
  const url = setting("SUPABASE_URL");
  const key = setting("SUPABASE_PUBLISHABLE_KEY");
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export async function requireUser(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (token.split(".").length !== 3) throw new ServiceError(401, "Sign in to continue.");
  const supabase = databaseClient(token);
  const { data, error } = await supabase.auth.getClaims(token);
  const userId = data?.claims.sub;
  if (error || !userId) throw new ServiceError(401, "Sign in to continue.");
  return { supabase, userId };
}

export async function readIntegration(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase.rpc("read_shop_integration", { p_secret: serviceSecret() });
  const row = data?.[0];
  if (error || !row) throw new ServiceError(500, "Shop settings could not be read.");
  return row;
}

export async function mapbox(path: string, params: Record<string, string>) {
  const response = await fetch(`${MAPBOX_GATEWAY}${path}?${new URLSearchParams(params).toString()}`, {
    headers: { Authorization: `Bearer ${setting("LOVABLE_API_KEY")}`, "X-Connection-Api-Key": setting("MAPBOX_API_KEY") },
  });
  if (!response.ok) {
    console.error(`Mapbox request failed [${response.status}]: ${await response.text()}`);
    throw new ServiceError(502, "Address lookup is unavailable right now. Please try again shortly.");
  }
  const body: unknown = await response.json();
  return body;
}

export async function yoco(secretKey: string, path: string, init: { method: "GET" | "POST"; body?: unknown; idempotencyKey?: string }) {
  const response = await fetch(`${YOCO_API}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
      ...(init.idempotencyKey ? { "Idempotency-Key": init.idempotencyKey } : {}),
    },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  if (!response.ok) {
    console.error(`Yoco request failed [${response.status}]: ${await response.text()}`);
    throw new ServiceError(502, response.status === 401 || response.status === 403
      ? "Yoco did not accept the secret key."
      : "Yoco could not complete the request. Please try again.");
  }
  const body: unknown = await response.json();
  return body;
}

function toBase64(bytes: Uint8Array) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

export function fromBase64(text: string) {
  return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
}

async function encryptionKey() {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(setting("INTEGRATION_ENCRYPTION_SECRET")));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptText(plain: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await encryptionKey(), new TextEncoder().encode(plain)));
  const packed = new Uint8Array(iv.length + sealed.length);
  packed.set(iv);
  packed.set(sealed, iv.length);
  return toBase64(packed);
}

export async function decryptText(packedText: string) {
  const packed = fromBase64(packedText);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: packed.slice(0, 12) }, await encryptionKey(), packed.slice(12));
  return new TextDecoder().decode(plain);
}

// Yoco signs deliveries with the Standard Webhooks scheme.
export async function validYocoSignature(secret: string, id: string, timestamp: string, body: string, header: string) {
  const seconds = Number(timestamp);
  if (!id || !Number.isFinite(seconds) || Math.abs(Date.now() / 1000 - seconds) > 180) return false;
  const key = await crypto.subtle.importKey("raw", fromBase64(secret.replace(/^whsec_/, "")), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = toBase64(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`))));
  return header.split(" ").some((entry) => {
    const candidate = entry.startsWith("v1,") ? entry.slice(3) : "";
    if (candidate.length !== expected.length) return false;
    let difference = 0;
    for (let index = 0; index < expected.length; index += 1) difference |= candidate.charCodeAt(index) ^ expected.charCodeAt(index);
    return difference === 0;
  });
}

export function returnOrigin(request: Request) {
  const origin = request.headers.get("origin") ?? process.env["LOVABLE_SITE_URL"] ?? "";
  if (!/^https?:\/\/[^/]+$/.test(origin)) throw new ServiceError(400, "The payment return address is not valid.");
  return origin;
}
