-- LojaFácil — Fase 9: carrinho e pedidos.
-- Princípios:
--  * O pedido é criado SÓ no servidor (place_order): preço, frete e total são recalculados aqui,
--    nunca aceitos do navegador.
--  * Pedido novo NÃO baixa estoque (evita que alguém "esgote" a loja com pedidos falsos).
--    O estoque baixa quando a lojista confirma o pedido (status pago/preparando/enviado/entregue)
--    e volta se ela cancelar. Tudo atômico, com trava na linha da variante.
--  * Limite de pedidos por telefone e por loja contra abuso.

-- ---------------------------------------------------------------------
-- Criar pedido (visitante)
-- ---------------------------------------------------------------------
create function public.place_order(p_store_slug text, p_items jsonb, p_customer jsonb, p_delivery jsonb, p_notes text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_store public.stores;
  v_settings jsonb;
  v_ship jsonb;
  v_item jsonb;
  v_qty int;
  v_row record;
  v_subtotal bigint := 0;
  v_shipping int := 0;
  v_method text := p_delivery ->> 'method';
  v_free int;
  v_fee int;
  v_name text := btrim(coalesce(p_customer ->> 'name', ''));
  v_phone text := regexp_replace(coalesce(p_customer ->> 'phone', ''), '\D', '', 'g');
  v_email text := nullif(btrim(coalesce(p_customer ->> 'email', '')), '');
  v_addr jsonb;
  v_order public.orders;
  v_lines jsonb := '[]';
begin
  select * into v_store from public.stores where slug = lower(p_store_slug) and status = 'active';
  if not found then raise exception 'Loja indisponível.' using errcode = 'P0001'; end if;
  v_settings := coalesce(v_store.settings, '{}');
  v_ship := coalesce(v_settings -> 'shipping', '{}');

  -- cliente
  if char_length(v_name) < 2 or char_length(v_name) > 120 then raise exception 'Informe seu nome.' using errcode = 'P0001'; end if;
  if char_length(v_phone) < 10 or char_length(v_phone) > 13 then raise exception 'Informe um WhatsApp válido com DDD.' using errcode = 'P0001'; end if;
  if v_email is not null and (char_length(v_email) > 200 or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
    raise exception 'E-mail inválido.' using errcode = 'P0001'; end if;
  if p_notes is not null and char_length(p_notes) > 500 then raise exception 'Observação muito longa.' using errcode = 'P0001'; end if;

  -- anti-abuso: até 5 pedidos por telefone/hora e 300 por loja/hora
  if (select count(*) from public.orders where store_id = v_store.id and created_at > now() - interval '1 hour'
      and customer_snapshot ->> 'phone' = v_phone) >= 5
     or (select count(*) from public.orders where store_id = v_store.id and created_at > now() - interval '1 hour') >= 300 then
    raise exception 'Muitos pedidos em pouco tempo. Tente mais tarde ou fale com a loja.' using errcode = 'P0001';
  end if;

  -- itens
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Sacola vazia ou grande demais.' using errcode = 'P0001'; end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty not between 1 and 10 then raise exception 'Quantidade inválida.' using errcode = 'P0001'; end if;
    select p.id as product_id, p.name, v.id as variant_id, v.color, v.size, v.stock,
           coalesce(v.price_cents, p.price_cents) as price
      into v_row
      from public.product_variants v join public.products p on p.id = v.product_id
     where v.id = private.try_uuid(v_item ->> 'variant_id') and v.store_id = v_store.id
       and v.active and p.status = 'active';
    if not found then raise exception 'Um produto da sacola não está mais disponível.' using errcode = 'P0001'; end if;
    if v_row.stock < v_qty then
      raise exception 'Estoque insuficiente para %.', v_row.name using errcode = 'P0001'; end if;
    v_subtotal := v_subtotal + v_row.price * v_qty;
    v_lines := v_lines || jsonb_build_object('product_id', v_row.product_id, 'variant_id', v_row.variant_id,
      'name', v_row.name, 'label', nullif(concat_ws(' / ', v_row.color, nullif(v_row.size, 'Único')), ''),
      'price', v_row.price, 'qty', v_qty);
  end loop;

  -- entrega
  v_free := nullif(v_settings ->> 'free_shipping_threshold_cents', '')::int;
  if v_method = 'pickup' then
    if coalesce((v_ship ->> 'pickup_enabled')::boolean, false) is not true then
      raise exception 'Esta loja não oferece retirada.' using errcode = 'P0001'; end if;
  elsif v_method = 'delivery' then
    v_addr := p_delivery -> 'address';
    if v_addr is null or char_length(regexp_replace(coalesce(v_addr ->> 'cep', ''), '\D', '', 'g')) <> 8
       or char_length(btrim(coalesce(v_addr ->> 'street', ''))) < 2 or char_length(btrim(coalesce(v_addr ->> 'number', ''))) < 1
       or char_length(btrim(coalesce(v_addr ->> 'city', ''))) < 2 or char_length(coalesce(v_addr ->> 'uf', '')) <> 2 then
      raise exception 'Endereço incompleto.' using errcode = 'P0001'; end if;
    if char_length(v_addr::text) > 1000 then raise exception 'Endereço inválido.' using errcode = 'P0001'; end if;
    v_addr := jsonb_build_object('cep', regexp_replace(v_addr ->> 'cep', '\D', '', 'g'), 'street', btrim(v_addr ->> 'street'),
      'number', btrim(v_addr ->> 'number'), 'complement', nullif(btrim(coalesce(v_addr ->> 'complement', '')), ''),
      'district', nullif(btrim(coalesce(v_addr ->> 'district', '')), ''), 'city', btrim(v_addr ->> 'city'), 'uf', upper(v_addr ->> 'uf'));
    v_fee := nullif(v_ship ->> 'delivery_fee_cents', '')::int;
    v_shipping := case when v_free is not null and v_subtotal >= v_free then 0 else coalesce(v_fee, 0) end;
  else
    raise exception 'Escolha a forma de entrega.' using errcode = 'P0001';
  end if;

  insert into public.orders (store_id, number, subtotal_cents, shipping_cents, total_cents, customer_snapshot,
    shipping_address, shipping_method, notes, payment_provider)
  values (v_store.id, 0, v_subtotal, v_shipping, v_subtotal + v_shipping,
    jsonb_build_object('name', v_name, 'phone', v_phone, 'email', v_email),
    v_addr,
    jsonb_build_object('method', v_method,
      'to_combine', v_method = 'delivery' and v_fee is null and not (v_free is not null and v_subtotal >= v_free),
      'free', v_method = 'delivery' and v_free is not null and v_subtotal >= v_free),
    nullif(btrim(coalesce(p_notes, '')), ''), 'whatsapp')
  returning * into v_order;

  insert into public.order_items (store_id, order_id, product_id, variant_id, product_name, variant_label, unit_price_cents, quantity)
  select v_store.id, v_order.id, (l ->> 'product_id')::uuid, (l ->> 'variant_id')::uuid, l ->> 'name', l ->> 'label',
         (l ->> 'price')::int, (l ->> 'qty')::int
    from jsonb_array_elements(v_lines) l;

  return jsonb_build_object('number', v_order.number, 'token', v_order.public_token, 'total_cents', v_order.total_cents);
end $$;

-- ---------------------------------------------------------------------
-- Ver pedido pelo link secreto (página de confirmação da cliente)
-- ---------------------------------------------------------------------
create function public.get_public_order(p_token uuid)
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'number', o.number, 'status', o.status, 'created_at', o.created_at,
    'subtotal_cents', o.subtotal_cents, 'shipping_cents', o.shipping_cents, 'total_cents', o.total_cents,
    'shipping_method', o.shipping_method, 'shipping_address', o.shipping_address, 'notes', o.notes,
    'customer_name', o.customer_snapshot ->> 'name',
    'store', jsonb_build_object('slug', s.slug, 'name', s.name),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('name', i.product_name, 'label', i.variant_label,
               'unit_price_cents', i.unit_price_cents, 'quantity', i.quantity, 'total_cents', i.total_cents) order by i.product_name), '[]')
              from public.order_items i where i.order_id = o.id))
  from public.orders o join public.stores s on s.id = o.store_id
  where o.public_token = p_token;
$$;

grant execute on function public.place_order(text, jsonb, jsonb, jsonb, text), public.get_public_order(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Estoque acompanha o andamento do pedido
-- ---------------------------------------------------------------------
create function private.order_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_was boolean := old.status in ('paid','preparing','shipped','delivered');
  v_is  boolean := new.status in ('paid','preparing','shipped','delivered');
  v_item record;
begin
  if v_was = v_is then return new; end if;
  for v_item in select variant_id, product_name, variant_label, quantity from public.order_items
                where order_id = new.id and variant_id is not null order by variant_id loop
    if v_is then
      update public.product_variants set stock = stock - v_item.quantity
       where id = v_item.variant_id and stock >= v_item.quantity;
      if not found then
        raise exception 'Estoque insuficiente para % %. Ajuste o estoque ou cancele o pedido.',
          v_item.product_name, coalesce('(' || v_item.variant_label || ')', '') using errcode = 'P0001';
      end if;
    else
      update public.product_variants set stock = stock + v_item.quantity where id = v_item.variant_id;
    end if;
  end loop;
  return new;
end $$;
create trigger orders_stock after update of status on public.orders
  for each row execute function private.order_stock();

-- Pedido só é criado pelo servidor: lojista não insere pedido direto
revoke insert on public.orders, public.order_items from authenticated;
