-- HOPEs&Clothes: Paystack payments + delivery zones (run after orders.sql)

-- Delivery zones (editable by the admin)
create table if not exists public.delivery_zones (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 2 and 60),
  fee integer not null check (fee between 0 and 10000000),
  sort integer not null default 0,
  active boolean not null default true
);
alter table public.delivery_zones enable row level security;
revoke all on public.delivery_zones from anon, authenticated;
grant select on public.delivery_zones to anon, authenticated;
grant insert, update, delete on public.delivery_zones to authenticated;
drop policy if exists "Anyone can view zones" on public.delivery_zones;
create policy "Anyone can view zones" on public.delivery_zones for select to anon, authenticated using (true);
drop policy if exists "Admins manage zones" on public.delivery_zones;
create policy "Admins manage zones" on public.delivery_zones for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

insert into public.delivery_zones (id, name, fee, sort) values
  ('lagos-mainland', 'Lagos Mainland', 3000, 1),
  ('lagos-island', 'Lagos Island', 4000, 2),
  ('other-states', 'Other states in Nigeria', 7000, 3),
  ('international', 'Outside Nigeria', 35000, 4)
on conflict (id) do nothing;

-- Payment fields on orders
alter table public.orders add column if not exists customer_email text not null default '';
alter table public.orders add column if not exists zone_id text;
alter table public.orders add column if not exists zone_name text not null default '';
alter table public.orders add column if not exists delivery_fee integer not null default 0;
alter table public.orders add column if not exists total integer not null default 0;
alter table public.orders add column if not exists payment_status text not null default 'unpaid';
alter table public.orders add column if not exists paystack_ref text;
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists paid_amount integer;
alter table public.orders drop constraint if exists orders_payment_status_check;
alter table public.orders add constraint orders_payment_status_check check (payment_status in ('unpaid','paid','refunded'));
create unique index if not exists orders_paystack_ref_idx on public.orders (paystack_ref) where paystack_ref is not null;
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('awaiting_payment','new','confirmed','paid','shipped','delivered','cancelled'));
alter table public.orders drop constraint if exists orders_delivery_city_check;
alter table public.orders add constraint orders_delivery_city_check check (char_length(delivery_city) between 2 and 200);

-- The admin may only change status and private notes; payment fields are set by the server alone
revoke update on public.orders from authenticated;
grant update (status, admin_note) on public.orders to authenticated;

-- Checkout: re-checks items, uses real prices and the real delivery fee, saves the order awaiting payment
drop function if exists public.place_order(jsonb, text, text, text, text);
create or replace function public.place_order(
  p_items jsonb, p_name text, p_phone text, p_email text, p_zone text, p_address text, p_note text default ''
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_name text := btrim(coalesce(p_name, ''));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_addr text := btrim(coalesce(p_address, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v_zone public.delivery_zones%rowtype;
  v_item jsonb;
  v_prod public.products%rowtype;
  v_qty int;
  v_size text;
  v_lines jsonb := '[]'::jsonb;
  v_sub bigint := 0;
  v_ref text;
  v_tries int := 0;
begin
  if v_phone ~ '^0[0-9]{10}$' then v_phone := '234' || substr(v_phone, 2); end if;
  if char_length(v_name) < 2 or char_length(v_name) > 80 then raise exception 'Please enter your name'; end if;
  if v_phone !~ '^[0-9]{7,15}$' then raise exception 'Please enter a valid phone number'; end if;
  if v_email !~ '^[^@\s]{1,64}@[^@\s]{1,190}\.[a-z]{2,24}$' then raise exception 'Please enter a valid email address'; end if;
  if char_length(v_addr) < 5 or char_length(v_addr) > 200 then raise exception 'Please enter your delivery address'; end if;
  if char_length(v_note) > 300 then raise exception 'Note is too long'; end if;
  select * into v_zone from public.delivery_zones where id = p_zone and active;
  if not found then raise exception 'Please choose a delivery area'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'Your bag is empty or too large';
  end if;

  if (select count(*) from public.orders where customer_phone = v_phone and created_at > now() - interval '1 hour') >= 6 then
    raise exception 'Too many orders from this number. Please message the store on WhatsApp.';
  end if;
  if (select count(*) from public.orders where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'The store is busy. Please try again in a minute.';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    begin
      v_qty := (v_item ->> 'qty')::int;
    exception when others then raise exception 'Invalid quantity';
    end;
    if v_qty is null or v_qty < 1 or v_qty > 20 then raise exception 'Invalid quantity'; end if;
    select * into v_prod from public.products where id::text = (v_item ->> 'id');
    if not found then raise exception 'An item in your bag is no longer available'; end if;
    if v_prod.sold_out then raise exception '% is sold out', v_prod.name; end if;
    v_size := left(btrim(coalesce(v_item ->> 'size', '')), 20);
    if cardinality(v_prod.sizes) > 0 and not (v_size = any (v_prod.sizes)) then
      raise exception 'Please choose a valid size for %', v_prod.name;
    end if;
    v_sub := v_sub + v_prod.price::bigint * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'id', v_prod.id, 'name', v_prod.name, 'colour', v_prod.colour,
      'size', v_size, 'qty', v_qty, 'price', v_prod.price,
      'image', coalesce(v_prod.images[1], ''));
  end loop;
  if v_sub + v_zone.fee > 2000000000 then raise exception 'Order total is too large. Please message the store.'; end if;

  loop
    v_ref := 'HC-' || upper(substr(translate(encode(extensions.gen_random_bytes(6), 'base64'), '+/=0O1Il', ''), 1, 6));
    exit when char_length(v_ref) = 9 and not exists (select 1 from public.orders where ref = v_ref);
    v_tries := v_tries + 1;
    if v_tries > 10 then raise exception 'Please try again'; end if;
  end loop;

  insert into public.orders (ref, items, subtotal, delivery_fee, total, customer_name, customer_phone, customer_email,
    zone_id, zone_name, delivery_city, note, status, payment_status)
  values (v_ref, v_lines, v_sub, v_zone.fee, v_sub + v_zone.fee, v_name, v_phone, v_email,
    v_zone.id, v_zone.name, v_addr, v_note, 'awaiting_payment', 'unpaid');

  return jsonb_build_object('ref', v_ref, 'subtotal', v_sub, 'delivery_fee', v_zone.fee, 'total', v_sub + v_zone.fee);
end $$;
revoke all on function public.place_order(jsonb, text, text, text, text, text, text) from public;
grant execute on function public.place_order(jsonb, text, text, text, text, text, text) to anon, authenticated;

-- Lets the customer's page check (only) whether its own order is paid, by order number
create or replace function public.order_payment_status(p_ref text)
returns text language sql stable security definer set search_path = '' as $$
  select payment_status from public.orders where ref = upper(btrim(p_ref)) limit 1
$$;
revoke all on function public.order_payment_status(text) from public;
grant execute on function public.order_payment_status(text) to anon, authenticated;

select 'payments ready' as status;
