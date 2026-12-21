import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useOrderAlerts, type OrderAlert } from "@/hooks/use-order-alerts";

const mock = vi.hoisted(() => ({
  rows: new Array<OrderAlert>(),
  failAttendance: false,
  filters: vi.fn(),
  receive: () => {},
  tones: vi.fn(),
  stop: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      let update = false;
      let id = "";
      const save = () => {
        if (mock.failAttendance) return Promise.resolve({ data: [], error: new Error("offline") });
        mock.rows = mock.rows.filter((row) => row.id !== id);
        return Promise.resolve({ data: [{ id }], error: null });
      };
      const chain = {
        select: () => update ? save() : chain,
        eq: (key: string, value: string) => { mock.filters(key, value); if (key === "id") id = value; return chain; },
        is: () => chain,
        order: () => chain,
        limit: () => Promise.resolve({ data: mock.rows, error: null }),
        update: () => { update = true; return chain; },
      };
      return chain;
    },
    channel: () => {
      const chain = {
        on: (_event: string, _filter: unknown, receive: () => void) => { mock.receive = receive; return chain; },
        subscribe: () => chain,
      };
      return chain;
    },
    removeChannel: vi.fn(),
  },
}));

class TestAudioContext {
  state = "running";
  currentTime = 0;
  destination = {};
  resume = async () => {};
  close = async () => {};
  addEventListener = () => {};
  createOscillator() {
    return { type: "", frequency: { setValueAtTime: mock.tones }, connect: () => {}, start: () => {}, stop: mock.stop, disconnect: () => {} };
  }
  createGain() {
    return { gain: { value: 0, setValueAtTime: () => {}, linearRampToValueAtTime: () => {}, cancelScheduledValues: () => {} }, connect: () => {}, disconnect: () => {} };
  }
}

const alert = (id: string, kind: "new" | "update"): OrderAlert => ({
  id, kind, recipient_id: "customer-a", order_id: "order-a", order_status: "pending",
  created_at: "2026-12-21T18:00:00Z", attended_at: null,
});

describe("Repeating order alerts", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); mock.rows = []; mock.failAttendance = false; vi.stubGlobal("AudioContext", TestAudioContext); });
  afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("loads only the signed-in recipient's saved alerts without autoplay", async () => {
    const { result } = renderHook(() => useOrderAlerts("customer-a"));
    await act(async () => { await result.current.refreshAlerts(); });
    expect(mock.filters).toHaveBeenCalledWith("recipient_id", "customer-a");
    expect(result.current.soundEnabled).toBe(false);
    expect(mock.tones).not.toHaveBeenCalled();
  });

  it("repeats a new-order alarm until attended, including restored saved alerts", async () => {
    const rows: OrderAlert[] = [alert("new-a", "new")];
    Object.assign(mock, { rows });
    const { result } = renderHook(() => useOrderAlerts("customer-a"));
    await act(async () => { await result.current.refreshAlerts(); await result.current.enableSound(); });
    expect(mock.tones.mock.calls.map((call) => call[0])).toEqual([660, 880, 1100]);
    act(() => { vi.advanceTimersByTime(4800); });
    expect(mock.tones).toHaveBeenCalledTimes(9);
    await act(async () => { await result.current.attendAlert("new-a"); });
    expect(mock.stop).toHaveBeenCalledTimes(1);
    act(() => { vi.advanceTimersByTime(4800); });
    expect(mock.tones).toHaveBeenCalledTimes(9);
    expect(result.current.alerts).toEqual([]);
  });

  it("uses a distinct update sound and continues while any alert is unattended", async () => {
    const rows: OrderAlert[] = [alert("new-a", "new"), alert("update-a", "update")];
    Object.assign(mock, { rows });
    const { result } = renderHook(() => useOrderAlerts("customer-a"));
    await act(async () => { await result.current.refreshAlerts(); await result.current.enableSound(); });
    await act(async () => { await result.current.attendAlert("new-a"); });
    expect(result.current.alerts).toHaveLength(1);
    expect(mock.tones.mock.calls.slice(-2).map((call) => call[0])).toEqual([440, 587]);
    const calls = mock.tones.mock.calls.length;
    act(() => { vi.advanceTimersByTime(2400); });
    expect(mock.tones).toHaveBeenCalledTimes(calls + 2);
  });

  it("does not silence an alert when saving attendance fails", async () => {
    const rows: OrderAlert[] = [alert("new-a", "new")];
    Object.assign(mock, { rows, failAttendance: true });
    const { result } = renderHook(() => useOrderAlerts("customer-a"));
    await act(async () => { await result.current.refreshAlerts(); await result.current.enableSound(); });
    await act(async () => { await result.current.attendAlert("new-a"); });
    expect(result.current.alerts).toHaveLength(1);
    expect(result.current.alertError).toContain("remains active");
    expect(mock.stop).not.toHaveBeenCalled();
  });

  it("turns sound off without attending alerts and resumes when turned on", async () => {
    Object.assign(mock, { rows: [alert("new-a", "new")] });
    const { result } = renderHook(() => useOrderAlerts("customer-a"));
    await act(async () => { await result.current.refreshAlerts(); await result.current.enableSound(); });
    act(() => { result.current.disableSound(); });
    expect(result.current.soundEnabled).toBe(false);
    expect(result.current.alerts).toHaveLength(1);
    expect(mock.stop).toHaveBeenCalledTimes(1);
    const calls = mock.tones.mock.calls.length;
    act(() => { vi.advanceTimersByTime(4800); });
    expect(mock.tones).toHaveBeenCalledTimes(calls);
    await act(async () => { await result.current.enableSound(); });
    expect(result.current.soundEnabled).toBe(true);
    expect(mock.tones).toHaveBeenCalledTimes(calls + 3);
  });

  it("receives new live alerts and stops sound on sign-out", async () => {
    const initialProps: { personId: string | undefined } = { personId: "customer-a" };
    const { result, rerender } = renderHook(({ personId }: { personId: string | undefined }) => useOrderAlerts(personId), { initialProps });
    await act(async () => { await result.current.refreshAlerts(); await result.current.enableSound(); });
    const rows: OrderAlert[] = [alert("update-a", "update")];
    Object.assign(mock, { rows });
    await act(async () => { mock.receive(); vi.advanceTimersByTime(150); });
    expect(result.current.alerts).toHaveLength(1);
    expect(mock.tones.mock.calls.map((call) => call[0])).toEqual([440, 587]);
    rerender({ personId: undefined });
    expect(result.current.alerts).toEqual([]);
    expect(mock.stop).toHaveBeenCalledTimes(1);
  });
});