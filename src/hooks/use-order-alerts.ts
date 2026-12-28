import { useCallback, useEffect, useRef, useState } from "react";
import { REALTIME_SUBSCRIBE_STATES } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { startOrderAlarm } from "@/lib/order-alert-sound";

export type OrderAlert = Database["public"]["Tables"]["order_alerts"]["Row"];

export function useOrderAlerts(personId: string | undefined) {
  const [alerts, setAlerts] = useState<OrderAlert[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [alertError, setAlertError] = useState("");
  const [attendingId, setAttendingId] = useState("");
  const audio = useRef<AudioContext | null>(null);
  const requestVersion = useRef(0);
  const invalidateRequests = useCallback(() => { requestVersion.current++; }, []);

  const refreshAlerts = useCallback(async () => {
    if (!personId) return;
    const version = ++requestVersion.current;
    try {
      const { data, error } = await supabase.from("order_alerts")
        .select("*").eq("recipient_id", personId).is("attended_at", null)
        .order("created_at").order("id").limit(50);
      if (version !== requestVersion.current) return;
      if (error) throw error;
      setAlerts(data ?? []);
      setAlertError("");
    } catch {
      if (version === requestVersion.current) setAlertError("Order alerts could not refresh. Please retry.");
    }
  }, [personId]);

  useEffect(() => {
    setAlerts([]);
    setSoundEnabled(false);
    setAlertError("");
    if (!personId) return;
    let timer: number | undefined;
    const refreshSoon = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => { void refreshAlerts(); }, 150);
    };
    const channel = supabase.channel(`order-alerts-${personId}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "order_alerts", filter: `recipient_id=eq.${personId}` }, refreshSoon)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "order_alerts", filter: `recipient_id=eq.${personId}` }, refreshSoon)
      .subscribe((status) => {
        if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) void refreshAlerts();
        if (status === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR || status === REALTIME_SUBSCRIBE_STATES.TIMED_OUT) setAlertError("Live alerts disconnected. Reconnecting; you can also retry.");
      });
    const onVisible = () => { if (document.visibilityState === "visible") void refreshAlerts(); };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    void refreshAlerts();
    return () => {
      invalidateRequests();
      if (timer !== undefined) window.clearTimeout(timer);
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      void supabase.removeChannel(channel);
      const context = audio.current;
      audio.current = null;
      if (context) void context.close().catch(() => {});
    };
  }, [personId, refreshAlerts, invalidateRequests]);

  const alarmKind = alerts.some((alert) => alert.kind === "new") ? "new" : alerts.some((alert) => alert.kind === "message") ? "message" : "update";
  const activeAlert = alerts.find((alert) => alert.kind === alarmKind);
  const alarmStatus = activeAlert?.order_status ?? "pending";
  const alarmId = activeAlert?.id;
  const hasAlerts = alerts.length > 0;
  useEffect(() => {
    const context = audio.current;
    if (!soundEnabled || !hasAlerts || !context) return;
    return startOrderAlarm(context, alarmKind, alarmStatus);
  }, [soundEnabled, hasAlerts, alarmKind, alarmStatus, alarmId]);

  async function enableSound() {
    try {
      const context = audio.current ?? new AudioContext();
      audio.current = context;
      await context.resume();
      if (context.state !== "running") throw new Error("Audio blocked");
      context.addEventListener("statechange", () => {
        if (context.state !== "running") setSoundEnabled(false);
      });
      setSoundEnabled(true);
      setAlertError("");
    } catch {
      setSoundEnabled(false);
      setAlertError("Sound could not start. Tap Enable order sounds again and check your device volume.");
    }
  }

  function testSound() {
    const context = audio.current;
    if (!context || context.state !== "running" || hasAlerts) return;
    const stop = startOrderAlarm(context, "new");
    window.setTimeout(stop, 4500);
  }

  async function attendAlert(id: string) {
    if (!personId || attendingId) return;
    setAttendingId(id);
    try {
      const { data, error } = await supabase.from("order_alerts")
        .update({ attended_at: new Date().toISOString() }).eq("id", id)
        .eq("recipient_id", personId).is("attended_at", null).select("id");
      if (error) throw error;
      // Do not silence anything until Cloud confirms attendance.
      if (data?.some((alert) => alert.id === id)) setAlerts((current) => current.filter((alert) => alert.id !== id));
      await refreshAlerts();
    } catch {
      setAlertError("Could not mark this alert attended. Please retry; the alert remains active.");
    } finally {
      setAttendingId("");
    }
  }

  function disableSound() {
    setSoundEnabled(false);
  }

  return { alerts, soundEnabled, alertError, attendingId, enableSound, disableSound, testSound, attendAlert, refreshAlerts };
}