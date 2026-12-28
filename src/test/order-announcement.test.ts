import { afterEach, describe, expect, it, vi } from "vitest";
import { orderAnnouncement, startOrderAlarm } from "@/lib/order-alert-sound";

describe("Spoken order announcements", () => {
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it.each([
    ["new", "pending", "New order received."],
    ["message", "pending", "New message about your order."],
    ["update", "confirmed", "Order confirmed."],
    ["update", "preparing", "Your order is being prepared."],
    ["update", "ready", "Ready for collection."],
    ["update", "assigned", "Delivery driver assigned."],
    ["update", "picked_up", "Order collected."],
    ["update", "delivered", "Order delivered. Customer received the order."],
    ["update", "cancelled", "Order cancelled."],
  ])("announces %s / %s", (kind, status, expected) => {
    if (kind !== "new" && kind !== "update" && kind !== "message") throw new Error("Invalid test kind");
    expect(orderAnnouncement(kind, status)).toBe(expected);
  });

  it("repeats full-volume speech until attended, without overlapping announcements", () => {
    vi.useFakeTimers();
    const speak = vi.fn();
    const cancel = vi.fn();
    const speech = { speaking: false, pending: false, speak, cancel, resume: vi.fn(), getVoices: () => [] };
    class TestUtterance {
      volume = 0;
      rate = 0;
      pitch = 0;
      lang = "";
      constructor(public text: string) {}
    }
    vi.stubGlobal("speechSynthesis", speech);
    vi.stubGlobal("SpeechSynthesisUtterance", TestUtterance);
    vi.stubGlobal("AudioContext", class { currentTime = 0; });
    // The voice path must not need an oscillator or network call.
    const stop = startOrderAlarm(new AudioContext(), "update", "ready");
    expect(speak).toHaveBeenCalledWith(expect.objectContaining({ text: "Ready for collection.", volume: 1 }));
    vi.advanceTimersByTime(4800);
    expect(speak).toHaveBeenCalledTimes(2);
    speech.speaking = true;
    vi.advanceTimersByTime(4800);
    expect(speak).toHaveBeenCalledTimes(2);
    stop();
    expect(cancel).toHaveBeenCalledOnce();
    speech.speaking = false;
    vi.advanceTimersByTime(9600);
    expect(speak).toHaveBeenCalledTimes(2);
  });
});