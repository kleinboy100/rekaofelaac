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
    RAISE EXCEPTION 'Use the updated Mapbox checkout to calculate your delivery distance.';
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
  IF p_fulfillment = 'delivery' THEN RAISE EXCEPTION 'Use the updated Mapbox checkout.'; END IF;
  RETURN public.create_customer_order(p_items, p_fulfillment, p_recipient_name, p_recipient_phone, p_delivery_address, p_delivery_instructions, v_area);
END;
$compat$;
COMMENT ON FUNCTION public.create_customer_order(jsonb, text, text, text, text, text) IS 'Compatibility entry point for previously deployed checkout; delegates area fees and minimum to the current checkout.';

CREATE FUNCTION public.verify_order_service(p_secret text) RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.order_service_guard WHERE secret_hash=encode(extensions.digest(p_secret,'sha256'),'hex')); $$;
REVOKE ALL ON FUNCTION public.verify_order_service(text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.read_shop_integration(p_secret text) RETURNS SETOF public.shop_integrations LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF NOT public.verify_order_service(p_secret) THEN RAISE EXCEPTION 'Unauthorized'; END IF; RETURN QUERY SELECT * FROM public.shop_integrations WHERE id; END; $$;
REVOKE ALL ON FUNCTION public.read_shop_integration(text) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.read_shop_integration(text) TO anon,authenticated;
CREATE FUNCTION public.issue_delivery_quote(p_secret text,p_address text,p_longitude double precision,p_latitude double precision,p_distance_meters integer) RETURNS public.delivery_quotes LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE q public.delivery_quotes; BEGIN IF NOT public.verify_order_service(p_secret) OR auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF; IF p_distance_meters NOT BETWEEN 0 AND 1000000 OR length(p_address) NOT BETWEEN 5 AND 500 OR p_longitude NOT BETWEEN -180 AND 180 OR p_latitude NOT BETWEEN -90 AND 90 THEN RAISE EXCEPTION 'Invalid delivery route'; END IF; INSERT INTO public.delivery_quotes(customer_id,address,longitude,latitude,distance_meters,fee,expires_at) VALUES(auth.uid(),p_address,p_longitude,p_latitude,p_distance_meters,round(p_distance_meters::numeric*9/1000,2),now()+interval '15 minutes') RETURNING * INTO q; RETURN q; END; $$;
REVOKE ALL ON FUNCTION public.issue_delivery_quote(text,text,double precision,double precision,integer) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.issue_delivery_quote(text,text,double precision,double precision,integer) TO authenticated;
CREATE FUNCTION public.create_distance_order(p_items jsonb,p_fulfillment text,p_recipient_name text,p_recipient_phone text,p_delivery_instructions text,p_quote_id uuid,p_payment_provider text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE q public.delivery_quotes; oid uuid; sub numeric; fee numeric:=0;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to place an order.'; END IF;
 IF p_payment_provider NOT IN ('yoco','cash_on_delivery') OR p_fulfillment NOT IN ('delivery','collection') THEN RAISE EXCEPTION 'Invalid checkout options.'; END IF;
 IF p_payment_provider='yoco' AND NOT EXISTS(SELECT 1 FROM public.shop_integrations WHERE yoco_ciphertext IS NOT NULL AND webhook_ciphertext IS NOT NULL) THEN RAISE EXCEPTION 'Online payments are not configured yet.'; END IF;
 IF p_fulfillment='delivery' THEN
 SELECT * INTO q FROM public.delivery_quotes WHERE id=p_quote_id AND customer_id=auth.uid() AND expires_at>now() AND used_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Select your address again for a fresh delivery quote.'; END IF; fee:=q.fee;
 END IF;
 oid:=public.create_customer_order(p_items,'collection',p_recipient_name,p_recipient_phone,'',p_delivery_instructions,'');
 SELECT subtotal INTO sub FROM public.orders WHERE id=oid;
 IF fee>50 AND sub<150 THEN RAISE EXCEPTION 'Delivery fees above R50 require at least R150.00 in meals.'; END IF;
 UPDATE public.orders SET fulfillment=p_fulfillment::public.fulfillment_method,delivery_address=q.address,delivery_area=NULL,delivery_distance_meters=q.distance_meters,delivery_longitude=q.longitude,delivery_latitude=q.latitude,delivery_fee=fee,total=sub+fee,payment_provider=p_payment_provider,online_payment_status=CASE WHEN p_payment_provider='yoco' THEN 'pending' ELSE 'not_required' END WHERE id=oid;
 UPDATE public.payment_transactions SET amount=sub+fee,method=p_payment_provider::public.payment_method,status=CASE WHEN p_payment_provider='yoco' THEN 'pending'::public.payment_status ELSE 'awaiting_collection'::public.payment_status END WHERE order_id=oid;
 UPDATE public.delivery_events SET details=jsonb_build_object('fulfillment',p_fulfillment,'delivery_fee',fee,'distance_meters',q.distance_meters,'payment_provider',p_payment_provider) WHERE order_id=oid AND event_type='order_placed';
 IF q.id IS NOT NULL THEN UPDATE public.delivery_quotes SET used_at=now() WHERE id=q.id; END IF;
 RETURN oid;
END; $$;
REVOKE ALL ON FUNCTION public.create_distance_order(jsonb,text,text,text,text,uuid,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.create_distance_order(jsonb,text,text,text,text,uuid,text) TO authenticated;
CREATE FUNCTION public.save_yoco_checkout(p_secret text,p_order_id uuid,p_checkout_id text,p_redirect_url text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF NOT public.verify_order_service(p_secret) OR auth.uid() IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF; UPDATE public.orders SET yoco_checkout_id=p_checkout_id,yoco_redirect_url=p_redirect_url WHERE id=p_order_id AND customer_id=auth.uid() AND payment_provider='yoco' AND online_payment_status='pending' AND (yoco_checkout_id IS NULL OR yoco_checkout_id=p_checkout_id); IF NOT FOUND THEN RAISE EXCEPTION 'Checkout not available'; END IF; RETURN true; END; $$;
REVOKE ALL ON FUNCTION public.save_yoco_checkout(text,uuid,text,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.save_yoco_checkout(text,uuid,text,text) TO authenticated;
CREATE FUNCTION public.confirm_yoco_payment(p_secret text,p_event_id text,p_checkout_id text,p_amount integer,p_mode text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE o public.orders; BEGIN IF NOT public.verify_order_service(p_secret) THEN RAISE EXCEPTION 'Unauthorized'; END IF; IF EXISTS(SELECT 1 FROM public.yoco_events WHERE id=p_event_id) THEN RETURN true; END IF; SELECT * INTO o FROM public.orders WHERE yoco_checkout_id=p_checkout_id AND payment_provider='yoco' FOR UPDATE; IF NOT FOUND THEN RETURN false; END IF; IF round(o.total*100)<>p_amount OR NOT EXISTS(SELECT 1 FROM public.shop_integrations WHERE yoco_mode=p_mode) THEN RAISE EXCEPTION 'Payment does not match order'; END IF; UPDATE public.orders SET online_payment_status='paid' WHERE id=o.id; UPDATE public.payment_transactions SET status='paid',paid_at=now() WHERE order_id=o.id; INSERT INTO public.yoco_events(id,checkout_id) VALUES(p_event_id,p_checkout_id) ON CONFLICT DO NOTHING; RETURN true; END; $$;
REVOKE ALL ON FUNCTION public.confirm_yoco_payment(text,text,text,integer,text) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.confirm_yoco_payment(text,text,text,integer,text) TO anon,authenticated;
CREATE FUNCTION public.protect_online_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF NEW.status IS DISTINCT FROM OLD.status AND OLD.payment_provider='yoco' AND OLD.online_payment_status<>'paid' AND NEW.status NOT IN ('pending','cancelled') THEN RAISE EXCEPTION 'Wait for verified online payment before preparing this order.'; END IF; RETURN NEW; END; $$;
CREATE TRIGGER protect_online_order_before_update BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.protect_online_order();
CREATE OR REPLACE FUNCTION public.transition_order(p_order_id uuid,p_next_status public.order_status) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE v_user uuid:=auth.uid(); v_order public.orders%ROWTYPE; v_event public.delivery_event_type; BEGIN IF v_user IS NULL THEN RAISE EXCEPTION 'Sign in to update this order.'; END IF; SELECT * INTO v_order FROM public.orders WHERE id=p_order_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Order not found.'; END IF; IF public.has_role(v_user,'admin') THEN IF NOT((v_order.status='pending' AND p_next_status IN('confirmed','cancelled')) OR (v_order.status='confirmed' AND p_next_status IN('preparing','cancelled')) OR (v_order.status='preparing' AND p_next_status IN('ready','cancelled')) OR (v_order.status IN('ready','assigned') AND p_next_status='cancelled') OR (v_order.status='ready' AND v_order.fulfillment='collection' AND p_next_status='delivered')) THEN RAISE EXCEPTION 'That kitchen or collection status change is not allowed.'; END IF; ELSIF public.has_role(v_user,'driver') THEN IF v_order.assigned_driver_id IS DISTINCT FROM v_user OR NOT((v_order.status='assigned' AND p_next_status='picked_up') OR (v_order.status='picked_up' AND p_next_status='delivered')) THEN RAISE EXCEPTION 'Drivers can update only their assigned deliveries.'; END IF; ELSE RAISE EXCEPTION 'This account cannot update operational order status.'; END IF; IF p_next_status='picked_up' THEN UPDATE public.orders SET status=p_next_status,picked_up_at=now(),updated_at=now() WHERE id=p_order_id; v_event:='picked_up'; ELSIF p_next_status='delivered' THEN UPDATE public.orders SET status=p_next_status,customer_received_at=now(),updated_at=now() WHERE id=p_order_id; UPDATE public.payment_transactions SET status='collected',paid_at=now(),collected_by=v_user WHERE order_id=p_order_id AND method='cash_on_delivery'; v_event:='delivered'; ELSE UPDATE public.orders SET status=p_next_status,updated_at=now() WHERE id=p_order_id; IF p_next_status='cancelled' THEN v_event:='cancelled'; ELSE v_event:='status_changed'; END IF; END IF; INSERT INTO public.delivery_events(order_id,actor_id,event_type,details) VALUES(p_order_id,v_user,v_event,jsonb_build_object('status',p_next_status)); RETURN true; END; $$;
