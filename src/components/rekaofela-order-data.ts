import { supabase } from "@/integrations/supabase/client";
import type { Order, ProfileRow, Reservation, Role } from "@/components/rekaofela-model";

type OrderingRecords = {
  customerOrders?: Order[];
  orders?: Order[];
  drivers?: ProfileRow[];
  reservations?: Reservation[];
};

export async function fetchOrderingRecords(role: Role, userId: string): Promise<OrderingRecords> {
  if (role === "customer") {
    const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(50);
    if (error) throw new Error("Your recent orders could not load.");
    return { customerOrders: data ?? [] };
  }

  let orderQuery = supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(100);
  if (role === "driver") orderQuery = orderQuery.eq("assigned_driver_id", userId);

  const [orderResult, driverResult, reservationResult] = await Promise.all([
    orderQuery,
    role === "admin"
      ? supabase.from("user_roles").select("user_id").eq("role", "driver")
      : Promise.resolve({ data: [], error: null }),
    role === "admin"
      ? supabase.from("reservations").select("*").order("requested_at").limit(100)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (orderResult.error) throw new Error("The latest order list could not load.");
  if (reservationResult.error) throw new Error("Reservations could not load.");

  const driverIds = (driverResult.data ?? []).map((row) => row.user_id);
  let drivers: ProfileRow[] = [];
  if (role === "admin" && driverIds.length > 0) {
    const { data, error } = await supabase.from("profiles").select("*").in("id", driverIds).order("display_name");
    if (error) throw new Error("The driver list could not load.");
    drivers = data ?? [];
  }

  return {
    orders: orderResult.data ?? [],
    drivers,
    reservations: reservationResult.data ?? [],
  };
}