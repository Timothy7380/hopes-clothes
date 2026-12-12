-- HOPEs&Clothes orders (run after setup.sql and hardening.sql)

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique,
  items jsonb not null,
  subtotal integer not null check (subtotal >= 0),
  customer_name text not null check (char_length(customer_name) between 2 and 80),
  customer_phone text not null check (customer_phone ~ '^[0-9]{7,15}$'),
  delivery_city text not null check (char_length(delivery_city) between 2 and 80),
  note text not null default '' check (char_length(note) <= 300),
  status text not null default 'new'
    check (status in ('new','confirmed','paid','shipped','delivered','cancelled')),
  admin_note text not null default '' check (char_length(admin_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_phone_idx on public.orders (customer_phone, created_at desc);

alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
grant select, update, delete on public.orders to authenticated;

drop policy if exists "Admins view orders" on public.orders;
create policy "Admins view orders" on public.orders
  for select to authenticated using ((select public.is_admin()));
drop policy if exists "Admins update orders" on public.orders;
create policy "Admins update orders" on public.orders
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admins delete orders" on public.orders;
create policy "Admins delete orders" on public.orders
  for delete to authenticated using ((select public.is_admin()));

drop trigger if exists orders_touch on public.orders;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- Customers place orders only through this function.
-- It re-checks every item against the real product list and uses the real prices.
create or replace function public.place_order(
  p_items jsonb, p_name text, p_phone text, p_city text, p_note text default ''
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_phone text := regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
  v_name text := btrim(coalesce(p_name, ''));
  v_city text := btrim(coalesce(p_city, ''));
  v_note text := btrim(coalesce(p_note, ''));
  v_item jsonb;
  v_prod public.products%rowtype;
  v_qty int;
  v_size text;
  v_lines jsonb := '[]'::jsonb;
  v_total bigint := 0;
  v_ref text;
  v_tries int := 0;
begin
  if v_phone ~ '^0[0-9]{10}$' then v_phone := '234' || substr(v_phone, 2); end if;
  if char_length(v_name) < 2 or char_length(v_name) > 80 then raise exception 'Please enter your name'; end if;
  if v_phone !~ '^[0-9]{7,15}$' then raise exception 'Please enter a valid phone number'; end if;
  if char_length(v_city) < 2 or char_length(v_city) > 80 then raise exception 'Please enter your delivery city'; end if;
  if char_length(v_note) > 300 then raise exception 'Note is too long'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 30 then
    raise exception 'Your bag is empty or too large';
  end if;

  -- Flood protection
  if (select count(*) from public.orders where customer_phone = v_phone and created_at > now() - interval '1 hour') >= 5 then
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
    v_total := v_total + v_prod.price::bigint * v_qty;
    v_lines := v_lines || jsonb_build_object(
      'id', v_prod.id, 'name', v_prod.name, 'colour', v_prod.colour,
      'size', v_size, 'qty', v_qty, 'price', v_prod.price,
      'image', coalesce(v_prod.images[1], ''));
  end loop;

  if v_total > 2000000000 then raise exception 'Order total is too large. Please message the store.'; end if;

  loop
    v_ref := 'HC-' || upper(substr(translate(encode(extensions.gen_random_bytes(6), 'base64'), '+/=0O1Il', ''), 1, 6));
    exit when char_length(v_ref) = 9 and not exists (select 1 from public.orders where ref = v_ref);
    v_tries := v_tries + 1;
    if v_tries > 10 then raise exception 'Please try again'; end if;
  end loop;

  insert into public.orders (ref, items, subtotal, customer_name, customer_phone, delivery_city, note)
  values (v_ref, v_lines, v_total, v_name, v_phone, v_city, v_note);

  return jsonb_build_object('ref', v_ref, 'subtotal', v_total);
end $$;
revoke all on function public.place_order(jsonb, text, text, text, text) from public;
grant execute on function public.place_order(jsonb, text, text, text, text) to anon, authenticated;

select 'orders ready' as status;
