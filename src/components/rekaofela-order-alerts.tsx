import { BellRing, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { orderLabel } from "@/components/rekaofela-model";
import type { useOrderAlerts } from "@/hooks/use-order-alerts";

export function OrderAlerts({ alerts: model }: { alerts: ReturnType<typeof useOrderAlerts> }) {
  return <section className="order-alert-center" aria-label="Order notifications">
    <div className="order-alert-heading">
      <div><strong><BellRing size={17} />Order alerts</strong><p>{model.soundEnabled ? "Sound enabled · repeats until each alert is attended." : "Enable sounds once per visit. Keep this app open and your device volume up."}</p><p>Spoken order updates use your device’s English voice. Devices without voice support use alert tones.</p></div>
      {model.soundEnabled ? <Button variant="outline" size="sm" disabled={model.alerts.length > 0} onClick={model.testSound}><Volume2 size={15} />Test order sound</Button> : <Button size="sm" onClick={model.enableSound}><Volume2 size={15} />Enable order sounds</Button>}
    </div>
    {model.alertError && <div role="alert" className="order-alert-error">{model.alertError}<Button size="sm" variant="outline" onClick={model.refreshAlerts}>Retry alerts</Button></div>}
    {model.alerts.length > 0 && <div className="order-alert-list" role="log" aria-live="polite" aria-label="Unattended order alerts">
      {model.alerts.map((alert) => <div className="order-alert-row" key={alert.id}>
        <div><strong>{alert.kind === "new" ? "New order" : "Order update"} · #{alert.order_id.slice(0, 8).toUpperCase()}</strong><span>{orderLabel(alert.order_status)}</span></div>
        <Button size="sm" variant="outline" disabled={!!model.attendingId} aria-label={`Mark ${alert.kind === "new" ? "new order" : "order update"} ${alert.order_id.slice(0, 8).toUpperCase()} attended`} onClick={() => model.attendAlert(alert.id)}>{model.attendingId === alert.id ? "Saving…" : "Attended"}</Button>
      </div>)}
    </div>}
  </section>;
}