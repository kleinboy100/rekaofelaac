CREATE TABLE public.delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  fee numeric(10,2) NOT NULL CHECK (fee >= 0),
  search_terms text[] NOT NULL DEFAULT '{}',
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.delivery_zones TO anon, authenticated;
GRANT ALL ON public.delivery_zones TO service_role;
ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads active delivery areas" ON public.delivery_zones FOR SELECT TO anon, authenticated USING (is_active);

INSERT INTO public.delivery_zones (name, fee, search_terms, display_order) VALUES
  ('Flamwood', 35, '{flamwood}', 1),
  ('Wilkoppies', 35, '{wilkoppies}', 2),
  ('Adamayview', 35, '{adamayview,"adamay view"}', 3),
  ('Meiringspark', 35, '{meiringspark,"meirings park"}', 4),
  ('Elandsheuwel', 35, '{elandsheuwel}', 5),
  ('CBD', 45, '{cbd}', 6),
  ('Irene Park', 45, '{"irene park",irenepark}', 7),
  ('Roosheuwel', 45, '{roosheuwel}', 8),
  ('Neserhof', 45, '{neserhof}', 9),
  ('La Hoff', 45, '{"la hoff",lahoff}', 10),
  ('Stilfontein (Town & Khuma turn-off)', 65, '{stilfontein,khuma}', 11),
  ('Alabama', 85, '{alabama}', 12),
  ('Jouberton', 95, '{jouberton}', 13),
  ('Kanana', 110, '{kanana}', 14);

ALTER TABLE public.orders ADD COLUMN delivery_area text;

CREATE OR REPLACE FUNCTION public.create_customer_order(p_items jsonb, p_fulfillment text, p_recipient_name text, p_recipient_phone text, p_delivery_address text, p_delivery_instructions text, p_delivery_area text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_requested_count integer;
  v_valid_count integer;
  v_subtotal numeric(10,2);
  v_delivery_fee numeric(10,2) := 0;
  v_area text;
BEGIN
  IF v_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id) THEN RAISE EXCEPTION 'Sign in to place an order.'; END IF;
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Add between one and fifty menu items.'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p_items) AS entry WHERE jsonb_typeof(entry) <> 'object' OR COALESCE(entry ->> 'menu_item_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR CASE WHEN COALESCE(entry ->> 'quantity', '') ~ '^[1-9][0-9]{0,2}$' THEN (entry ->> 'quantity')::integer > 99 ELSE true END) THEN RAISE EXCEPTION 'The order contains an invalid menu item or quantity.'; END IF;
  IF p_fulfillment NOT IN ('delivery', 'collection') THEN RAISE EXCEPTION 'Choose delivery or collection.'; END IF;
  IF length(btrim(COALESCE(p_recipient_name, ''))) NOT BETWEEN 1 AND 100 OR length(btrim(COALESCE(p_recipient_phone, ''))) NOT BETWEEN 7 AND 32 THEN RAISE EXCEPTION 'Enter a valid recipient name and contact number.'; END IF;
  IF p_fulfillment = 'delivery' AND length(btrim(COALESCE(p_delivery_address, ''))) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Enter a delivery address.'; END IF;
  IF length(COALESCE(p_delivery_instructions, '')) > 1000 THEN RAISE EXCEPTION 'Delivery instructions are too long.'; END IF;
  SELECT count(DISTINCT entry ->> 'menu_item_id')::integer INTO v_requested_count FROM jsonb_array_elements(p_items) AS entry;
  WITH requested AS (SELECT (entry ->> 'menu_item_id')::uuid AS menu_item_id, sum((entry ->> 'quantity')::integer)::integer AS quantity FROM jsonb_array_elements(p_items) AS entry GROUP BY (entry ->> 'menu_item_id')::uuid)
  SELECT count(*)::integer, COALESCE(sum(menu_item.price * requested.quantity), 0)::numeric(10,2) INTO v_valid_count, v_subtotal
  FROM requested JOIN public.menu_items AS menu_item ON menu_item.id = requested.menu_item_id AND menu_item.is_available JOIN public.menu_categories AS category ON category.id = menu_item.category_id AND category.is_active WHERE requested.quantity BETWEEN 1 AND 99;
  IF v_valid_count <> v_requested_count THEN RAISE EXCEPTION 'A meal is no longer available or a quantity is invalid. Refresh the menu and try again.'; END IF;
  IF p_fulfillment = 'delivery' THEN
    SELECT zone.name, zone.fee INTO v_area, v_delivery_fee FROM public.delivery_zones AS zone WHERE zone.is_active AND lower(zone.name) = lower(btrim(COALESCE(p_delivery_area, '')));
    IF NOT FOUND THEN RAISE EXCEPTION 'Choose your delivery area from the suggestions so the delivery fee can be worked out.'; END IF;
    IF v_delivery_fee > 50 AND v_subtotal < 150 THEN RAISE EXCEPTION 'Deliveries to % need a meal total of at least R150.00.', v_area; END IF;
  ELSE
    v_delivery_fee := 0;
  END IF;
  INSERT INTO public.orders (customer_id, status, fulfillment, recipient_name, recipient_phone, delivery_address, delivery_area, delivery_instructions, subtotal, delivery_fee, total)
  VALUES (v_user_id, 'pending', p_fulfillment::public.fulfillment_method, btrim(p_recipient_name), btrim(p_recipient_phone), CASE WHEN p_fulfillment = 'delivery' THEN btrim(p_delivery_address) ELSE NULL END, v_area, COALESCE(btrim(p_delivery_instructions), ''), v_subtotal, v_delivery_fee, v_subtotal + v_delivery_fee)
  RETURNING id INTO v_order_id;
  INSERT INTO public.order_items (order_id, menu_item_id, item_name, item_description, unit_price, quantity, line_total)
  SELECT v_order_id, menu_item.id, menu_item.name, menu_item.description, menu_item.price, requested.quantity, menu_item.price * requested.quantity
  FROM (SELECT (entry ->> 'menu_item_id')::uuid AS menu_item_id, sum((entry ->> 'quantity')::integer)::integer AS quantity FROM jsonb_array_elements(p_items) AS entry GROUP BY (entry ->> 'menu_item_id')::uuid) AS requested JOIN public.menu_items AS menu_item ON menu_item.id = requested.menu_item_id;
  INSERT INTO public.payment_transactions (order_id, amount, method, status) VALUES (v_order_id, v_subtotal + v_delivery_fee, 'cash_on_delivery', 'awaiting_collection');
  INSERT INTO public.delivery_events (order_id, actor_id, event_type, details) VALUES (v_order_id, v_user_id, 'order_placed', jsonb_build_object('fulfillment', p_fulfillment, 'delivery_fee', v_delivery_fee, 'delivery_area', v_area));
  RETURN v_order_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_customer_order(jsonb, text, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_customer_order(jsonb, text, text, text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_customer_order(p_items jsonb, p_fulfillment text, p_recipient_name text, p_recipient_phone text, p_delivery_address text DEFAULT NULL::text, p_delivery_instructions text DEFAULT ''::text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $compat$
DECLARE v_area text; v_matches integer;
BEGIN
  IF p_fulfillment = 'delivery' THEN
    SELECT min(z.name), count(*) INTO v_area, v_matches FROM public.delivery_zones z
    WHERE z.is_active AND EXISTS (SELECT 1 FROM unnest(z.search_terms) term WHERE lower(COALESCE(p_delivery_address, '')) ~ ('\m' || term || '\M'));
    IF v_matches <> 1 THEN RAISE EXCEPTION 'Choose your delivery area in the updated checkout before placing an order.'; END IF;
  END IF;
  RETURN public.create_customer_order(p_items, p_fulfillment, p_recipient_name, p_recipient_phone, p_delivery_address, p_delivery_instructions, v_area);
END;
$compat$;
COMMENT ON FUNCTION public.create_customer_order(jsonb, text, text, text, text, text) IS 'Compatibility entry point for previously deployed checkout; delegates area fees and minimum to the current checkout.';

CREATE TABLE public.order_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id),
  body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_messages_order_id_created_at_idx ON public.order_messages (order_id, created_at);
CREATE INDEX order_messages_sender_id_idx ON public.order_messages (sender_id);
GRANT SELECT, INSERT ON public.order_messages TO authenticated;
GRANT ALL ON public.order_messages TO service_role;
ALTER TABLE public.order_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Order customer and admins read order messages" ON public.order_messages FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)) OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_messages.order_id AND o.customer_id = (SELECT auth.uid())));
CREATE POLICY "Order customer and admins send order messages" ON public.order_messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = (SELECT auth.uid()) AND ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)) OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_messages.order_id AND o.customer_id = (SELECT auth.uid()))));
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_messages;

ALTER TABLE public.order_alerts DROP CONSTRAINT order_alerts_kind_check;
ALTER TABLE public.order_alerts ADD CONSTRAINT order_alerts_kind_check CHECK (kind IN ('new', 'update', 'message'));

CREATE FUNCTION public.notify_order_message_recipients() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $fn$
DECLARE
  v_customer_id uuid;
  v_status public.order_status;
BEGIN
  SELECT o.customer_id, o.status INTO v_customer_id, v_status FROM public.orders o WHERE o.id = NEW.order_id;
  INSERT INTO public.order_alerts(recipient_id, order_id, kind, order_status)
  SELECT DISTINCT recipients.id, NEW.order_id, 'message', v_status
  FROM (
    SELECT v_customer_id AS id
    UNION SELECT user_id FROM public.user_roles WHERE role = 'admin' AND NEW.sender_id = v_customer_id
  ) recipients
  WHERE recipients.id <> NEW.sender_id;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.notify_order_message_recipients() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER rekaofela_notify_order_message_recipients AFTER INSERT ON public.order_messages
  FOR EACH ROW EXECUTE FUNCTION public.notify_order_message_recipients();
