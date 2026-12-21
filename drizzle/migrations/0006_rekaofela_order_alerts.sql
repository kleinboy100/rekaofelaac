CREATE TABLE public.order_alerts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('new', 'update')),
 order_status public.order_status NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 attended_at timestamptz
);
CREATE INDEX order_alerts_recipient_pending_idx ON public.order_alerts(recipient_id, created_at, id) WHERE attended_at IS NULL;
CREATE INDEX order_alerts_order_idx ON public.order_alerts(order_id);
GRANT SELECT ON public.order_alerts TO authenticated;
GRANT UPDATE(attended_at) ON public.order_alerts TO authenticated;
GRANT ALL ON public.order_alerts TO service_role;
ALTER TABLE public.order_alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Recipients read accessible order alerts" ON public.order_alerts FOR SELECT TO authenticated USING (recipient_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.orders WHERE orders.id = order_alerts.order_id));
CREATE POLICY "Recipients attend accessible order alerts" ON public.order_alerts FOR UPDATE TO authenticated USING (recipient_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM public.orders WHERE orders.id = order_alerts.order_id)) WITH CHECK (recipient_id = (SELECT auth.uid()) AND attended_at IS NOT NULL);
CREATE FUNCTION public.notify_order_recipients() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF TG_OP = 'UPDATE' AND (to_jsonb(NEW) - 'updated_at') = (to_jsonb(OLD) - 'updated_at') THEN RETURN NEW; END IF;
 INSERT INTO public.order_alerts(recipient_id, order_id, kind, order_status)
 SELECT DISTINCT recipients.id, NEW.id, CASE WHEN TG_OP = 'INSERT' THEN 'new' ELSE 'update' END, NEW.status
 FROM (
   SELECT NEW.customer_id AS id
   UNION SELECT NEW.assigned_driver_id WHERE NEW.assigned_driver_id IS NOT NULL
   UNION SELECT user_id FROM public.user_roles WHERE role = 'admin'
 ) recipients;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_order_recipients() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER rekaofela_notify_order_recipients AFTER INSERT OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.notify_order_recipients();