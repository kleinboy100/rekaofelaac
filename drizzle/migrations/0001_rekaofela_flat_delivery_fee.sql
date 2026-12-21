ALTER TABLE public.orders ADD COLUMN delivery_fee numeric(10,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0);
ALTER TABLE public.onboarding_settings ADD COLUMN delivery_fee numeric(10,2) NOT NULL DEFAULT 25 CHECK (delivery_fee >= 0);
UPDATE public.onboarding_settings SET delivery_fee = 25 WHERE id IS TRUE;
CREATE OR REPLACE FUNCTION public.create_customer_order(p_items jsonb, p_fulfillment text, p_recipient_name text, p_recipient_phone text, p_delivery_address text DEFAULT NULL, p_delivery_instructions text DEFAULT '')
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_order_id uuid;
  v_requested_count integer;
  v_valid_count integer;
  v_subtotal numeric(10,2);
  v_delivery_fee numeric(10,2) := 0;
BEGIN
  IF v_user_id IS NULL OR NOT public.has_role(v_user_id, 'customer') THEN RAISE EXCEPTION 'A customer account is required to place an order.'; END IF;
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
  IF p_fulfillment = 'delivery' THEN SELECT setting.delivery_fee INTO v_delivery_fee FROM public.onboarding_settings AS setting WHERE setting.id IS TRUE; END IF;
  v_delivery_fee := COALESCE(v_delivery_fee, 25);
  IF p_fulfillment = 'collection' THEN v_delivery_fee := 0; END IF;
  INSERT INTO public.orders (customer_id, status, fulfillment, recipient_name, recipient_phone, delivery_address, delivery_instructions, subtotal, delivery_fee, total)
  VALUES (v_user_id, 'pending', p_fulfillment::public.fulfillment_method, btrim(p_recipient_name), btrim(p_recipient_phone), CASE WHEN p_fulfillment = 'delivery' THEN btrim(p_delivery_address) ELSE NULL END, COALESCE(btrim(p_delivery_instructions), ''), v_subtotal, v_delivery_fee, v_subtotal + v_delivery_fee)
  RETURNING id INTO v_order_id;
  INSERT INTO public.order_items (order_id, menu_item_id, item_name, item_description, unit_price, quantity, line_total)
  SELECT v_order_id, menu_item.id, menu_item.name, menu_item.description, menu_item.price, requested.quantity, menu_item.price * requested.quantity
  FROM (SELECT (entry ->> 'menu_item_id')::uuid AS menu_item_id, sum((entry ->> 'quantity')::integer)::integer AS quantity FROM jsonb_array_elements(p_items) AS entry GROUP BY (entry ->> 'menu_item_id')::uuid) AS requested JOIN public.menu_items AS menu_item ON menu_item.id = requested.menu_item_id;
  INSERT INTO public.payment_transactions (order_id, amount, method, status) VALUES (v_order_id, v_subtotal + v_delivery_fee, 'cash_on_delivery', 'awaiting_collection');
  INSERT INTO public.delivery_events (order_id, actor_id, event_type, details) VALUES (v_order_id, v_user_id, 'order_placed', jsonb_build_object('fulfillment', p_fulfillment, 'delivery_fee', v_delivery_fee));
  RETURN v_order_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_customer_order(jsonb, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_customer_order(jsonb, text, text, text, text, text) TO authenticated, service_role;