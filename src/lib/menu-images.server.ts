import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const MENU_BUCKET = "rekaofela-menu";
const LINK_LIFETIME_SECONDS = 86400;

// Pictures are private files. Visitors get a time-limited link only for a picture that a meal
// currently on the public menu points to, so the public menu rules decide what can be seen.
export async function signVisibleMenuImages(): Promise<Record<string, string>> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return {};

  const publicClient = createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });

  const { data: meals, error } = await publicClient
    .from("menu_items")
    .select("id, image_path")
    .eq("is_available", true)
    .not("image_path", "is", null);
  if (error) {
    console.error("Menu pictures could not be listed", error.message);
    return {};
  }

  const paths = meals.flatMap((meal) => (meal.image_path ? [meal.image_path] : []));
  if (paths.length === 0) return {};

  const { data: signed, error: signError } = await supabaseAdmin.storage
    .from(MENU_BUCKET)
    .createSignedUrls(paths, LINK_LIFETIME_SECONDS);
  if (signError) {
    console.error("Menu pictures could not be signed", signError.message);
    return {};
  }

  const browserBase = (import.meta.env["VITE_SUPABASE_URL"] ?? url).replace(/\/+$/, "");
  const serverBase = url.replace(/\/+$/, "");
  const linkByPath = new Map<string, string>();
  for (const entry of signed) {
    if (!entry.path || !entry.signedUrl || entry.error) continue;
    const link = entry.signedUrl.startsWith(`${serverBase}/`)
      ? browserBase + entry.signedUrl.slice(serverBase.length)
      : entry.signedUrl;
    linkByPath.set(entry.path, link);
  }

  const result: Record<string, string> = {};
  for (const meal of meals) {
    const link = meal.image_path ? linkByPath.get(meal.image_path) : undefined;
    if (link) result[meal.id] = link;
  }
  return result;
}
