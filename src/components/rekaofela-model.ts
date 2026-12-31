import type { Database } from "@/integrations/supabase/types";

export type Role = Database["public"]["Enums"]["app_role"];
export type Category = Database["public"]["Tables"]["menu_categories"]["Row"];
export type Meal = Database["public"]["Tables"]["menu_items"]["Row"] & { image_url?: string };
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type Reservation = Database["public"]["Tables"]["reservations"]["Row"];

export type Person = {
  id: string;
  email: string;
  role: Role;
  displayName: string;
  phone: string;
};

export type Panel = "customer" | "driver" | "admin";
export function canOpenWorkspace(role: Role | undefined, panel: Panel) {
  return panel === "customer" || (panel === "admin" && role === "admin") || (panel === "driver" && role === "driver");
}
export type Modal = "account" | "cart" | "reservation" | "profile" | null;
export type AdminTab = "overview" | "kitchen" | "menu" | "drivers" | "history" | "payments";
export type AuthMode = "sign-in" | "create-account";
export type MealDraft = { name: string; description: string; price: string; category_id: string };

export const money = (amount: number) => `R${amount.toFixed(2)}`;

export const shortDateTime = (value: string | null) => {
  if (!value) return "Not yet";
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
};

export const orderLabel = (status: string) =>
  status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export function roleName(role: Role) {
  if (role === "admin") return "Kitchen administrator";
  if (role === "driver") return "Delivery driver";
  return "Customer";
}

export function errorMessage(error: unknown) {
  if (!(error instanceof Error)) return "Something went wrong. Please try again.";
  if (error.message.includes("duplicate key")) return "An item with that name already exists.";
  return error.message;
}

export function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function hashToken(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function bytesToBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}
export function paymentLabel(order: Pick<Order, "payment_provider" | "online_payment_status">) {
  if (order.payment_provider !== "yoco") return "cash on delivery";
  return order.online_payment_status === "paid" ? "paid online" : "awaiting online payment";
}
