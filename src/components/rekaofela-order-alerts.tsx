import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { orderLabel } from "@/components/rekaofela-model";
import type { useOrderAlerts } from "@/hooks/use-order-alerts";

export function OrderAlerts({ alerts: model }: { alerts: ReturnType<typeof useOrderAlerts> }) {
  return <Popover>
    <PopoverTrigger asChild><Button className="icon-button" variant="ghost" size="icon" aria-label="Open menu"><Menu size={20} /></Button></PopoverTrigger>
    <PopoverContent align="end" className="w-80 max-w-[calc(100vw-24px)]" aria-label="Order notification settings">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <label htmlFor="order-notification-toggle" className="text-sm font-semibold">Order notification sound <span className="block text-xs font-normal">{model.soundEnabled ? "On" : "Off"}</span></label>
      <Switch id="order-notification-toggle" checked={model.soundEnabled} onCheckedChange={(enabled) => { if (enabled) void model.enableSound(); else model.disableSound(); }} />
    </div>
    <p className="mt-3 text-xs text-muted-foreground">When on, spoken updates repeat until attended. Keep the app open and your device volume up. Turning sound off does not mark alerts attended.</p>
    {model.alertError && <div role="alert" className="order-alert-error">{model.alertError}<Button size="sm" variant="outline" onClick={model.refreshAlerts}>Retry alerts</Button></div>}
    {model.alerts.length > 0 && <div className="order-alert-list" role="log" aria-live="polite" aria-label="Unattended order alerts">
      {model.alerts.map((alert) => <div className="order-alert-row" key={alert.id}>
        <div><strong>{alert.kind === "new" ? "New order" : alert.kind === "message" ? "Order message" : "Order update"} · #{alert.order_id.slice(0, 8).toUpperCase()}</strong><span>{orderLabel(alert.order_status)}</span></div>
        <Button size="sm" variant="outline" disabled={!!model.attendingId} aria-label={`Mark ${alert.kind === "new" ? "new order" : alert.kind === "message" ? "order message" : "order update"} ${alert.order_id.slice(0, 8).toUpperCase()} attended`} onClick={() => model.attendAlert(alert.id)}>{model.attendingId === alert.id ? "Saving…" : "Attended"}</Button>
      </div>)}
    </div>}
    </PopoverContent>
   </Popover>;
}