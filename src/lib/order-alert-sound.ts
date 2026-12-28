export type OrderAlertKind = "new" | "update" | "message";

export function orderAnnouncement(kind: OrderAlertKind, status: string) {
  if (kind === "message") return "New message about your order.";
  if (kind === "new") return "New order received.";
  switch (status) {
    case "pending": return "Order received. Waiting for confirmation.";
    case "confirmed": return "Order confirmed.";
    case "preparing": return "Your order is being prepared.";
    case "ready": return "Ready for collection.";
    case "assigned": return "Delivery driver assigned.";
    case "picked_up": return "Order collected.";
    case "delivered": return "Order delivered. Customer received the order.";
    case "cancelled": return "Order cancelled.";
    default: return "Order updated.";
  }
}

function startSpokenAlarm(text: string) {
  const speech = window.speechSynthesis;
  let stopped = false;
  const speak = () => {
    if (stopped || speech.speaking || speech.pending) return;
    const announcement = new SpeechSynthesisUtterance(text);
    const englishVoices = speech.getVoices().filter((voice) => voice.lang.startsWith("en"));
    const voice = englishVoices.find((voice) => voice.localService && voice.lang === "en-ZA")
      ?? englishVoices.find((voice) => voice.localService)
      ?? englishVoices.find((voice) => voice.lang === "en-ZA")
      ?? englishVoices[0];
    if (voice) announcement.voice = voice;
    announcement.lang = voice?.lang ?? "en-ZA";
    announcement.volume = 1;
    announcement.rate = 0.95;
    announcement.pitch = 1;
    speech.resume();
    speech.speak(announcement);
  };
  speak();
  const timer = window.setInterval(speak, 4800);
  return () => {
    stopped = true;
    window.clearInterval(timer);
    speech.cancel();
  };
}

// New orders: three rising notes. Updates: two lower alternating notes.
export function startOrderAlarm(context: AudioContext, kind: OrderAlertKind, status = "pending") {
  if ("speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined") {
    return startSpokenAlarm(orderAnnouncement(kind, status));
  }
  // Keep audible alerts on devices that do not support spoken announcements.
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