export type OrderAlertKind = "new" | "update";

// New orders: three rising notes. Updates: two lower alternating notes.
export function startOrderAlarm(context: AudioContext, kind: OrderAlertKind) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "square";
  gain.gain.value = 0;
  oscillator.connect(gain);
  gain.connect(context.destination);
  const ring = () => {
    const now = context.currentTime;
    const notes = kind === "new" ? [660, 880, 1100] : [440, 587];
    notes.forEach((frequency, index) => {
      const start = now + index * 0.24;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.35, start + 0.015);
      gain.gain.setValueAtTime(0.35, start + 0.13);
      gain.gain.linearRampToValueAtTime(0, start + 0.19);
    });
  };
  oscillator.start();
  ring();
  const timer = window.setInterval(ring, 2400);
  return () => {
    window.clearInterval(timer);
    gain.gain.cancelScheduledValues(context.currentTime);
    gain.gain.value = 0;
    oscillator.stop();
    oscillator.disconnect();
    gain.disconnect();
  };
}