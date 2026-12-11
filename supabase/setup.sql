-- HOPEs&Clothes — database, photo storage and admin login
-- Run once in a new Supabase project (SQL editor), or via migration.

create extension if not exists pgcrypto with schema extensions;

-- Phone number -> login identity. Phone login works without SMS:
-- the number is turned into an internal address that only this system uses.
create or replace function public.phone_login_email(p_phone text)
returns text language sql immutable set search_path = '' as $$
  select case
    when d ~ '^0[0-9]{10}$' then '234' || substr(d, 2)
    else d
  end || '@admin.hopesclothes.app'
  from (select regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') as d) x
$$;

-- Who may manage the shop
create table if not exists public.admins (
  email text primary key,
  setup_code_hash text
);
alter table public.admins enable row level security;
-- no policies: nobody reads or writes this table from the website

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

-- Products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  category text not null,
  price integer not null check (price >= 0),
  old_price integer check (old_price is null or old_price >= 0),
  colour text not null default '',
  sizes text[] not null default '{}',
  description text not null default '' check (char_length(description) <= 1000),
  images text[] not null default '{}',
  is_new boolean not null default true,
  best_seller boolean not null default false,
  sold_out boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant execute on function public.is_admin() to anon, authenticated;

drop policy if exists "Anyone can view products" on public.products;
create policy "Anyone can view products" on public.products
  for select to anon, authenticated using (true);
drop policy if exists "Admins add products" on public.products;
create policy "Admins add products" on public.products
  for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "Admins edit products" on public.products;
create policy "Admins edit products" on public.products
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admins delete products" on public.products;
create policy "Admins delete products" on public.products
  for delete to authenticated using ((select public.is_admin()));

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists products_touch on public.products;
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

-- Product photos (public to view, only admins can change)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('products', 'products', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Admins view product photos" on storage.objects;
create policy "Admins view product photos" on storage.objects
  for select to authenticated using (bucket_id = 'products' and (select public.is_admin()));
drop policy if exists "Admins upload product photos" on storage.objects;
create policy "Admins upload product photos" on storage.objects
  for insert to authenticated with check (bucket_id = 'products' and (select public.is_admin()));
drop policy if exists "Admins update product photos" on storage.objects;
create policy "Admins update product photos" on storage.objects
  for update to authenticated using (bucket_id = 'products' and (select public.is_admin()));
drop policy if exists "Admins delete product photos" on storage.objects;
create policy "Admins delete product photos" on storage.objects
  for delete to authenticated using (bucket_id = 'products' and (select public.is_admin()));

-- Block every sign-up from the website except the one-time admin setup below
create or replace function public.block_public_signups()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('app.admin_setup', true), '') <> 'on' then
    raise exception 'Sign-ups are closed';
  end if;
  return new;
end $$;
drop trigger if exists block_public_signups on auth.users;
create trigger block_public_signups before insert on auth.users
  for each row execute function public.block_public_signups();

-- One-time setup: the owner enters her phone number, the setup code and her new password
create or replace function public.setup_admin(p_phone text, p_code text, p_password text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_email text := public.phone_login_email(p_phone);
  v_hash text;
  v_id uuid := gen_random_uuid();
begin
  select setup_code_hash into v_hash from public.admins where email = v_email;
  if v_hash is null or extensions.crypt(coalesce(p_code, ''), v_hash) <> v_hash then
    perform pg_sleep(1);
    raise exception 'That number or setup code is not right';
  end if;
  if char_length(coalesce(p_password, '')) < 8 then
    raise exception 'Password must be at least 8 characters';
  end if;
  if exists (select 1 from auth.users where email = v_email) then
    raise exception 'This number is already set up. Log in instead.';
  end if;

  perform set_config('app.admin_setup', 'on', true);
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now(), '', '', '', '');
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (v_id::text, v_id, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
    'email', now(), now(), now());
  update public.admins set setup_code_hash = null where email = v_email;
  return 'ok';
end $$;
revoke all on function public.setup_admin(text, text, text) from public;
grant execute on function public.setup_admin(text, text, text) to anon, authenticated;
revoke all on function public.block_public_signups() from public, anon, authenticated;

-- Add the owner (run once, with her number and a setup code you give her):
-- insert into public.admins (email, setup_code_hash)
-- values (public.phone_login_email('+234 80X XXX XXXX'), extensions.crypt('SETUP-CODE', extensions.gen_salt('bf')));
-- Allow sign-ups only for addresses on the admin list (used by Google sign-in)
create or replace function public.block_public_signups()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('app.admin_setup', true), '') = 'on'
     or exists (select 1 from public.admins where email = lower(new.email)) then
    return new;
  end if;
  raise exception 'Sign-ups are closed';
end $$;

-- Her Google account may sign in to the admin site
insert into public.admins (email) values ('ceohopethomas@gmail.com') on conflict (email) do nothing;

-- A signed-in admin can set a new password for the phone login
create or replace function public.admin_set_phone_password(p_password text)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Not allowed'; end if;
  if char_length(coalesce(p_password, '')) < 8 then raise exception 'Password must be at least 8 characters'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now()
  where email in (select email from public.admins where email like '%@admin.hopesclothes.app');
  return 'ok';
end $$;
revoke all on function public.admin_set_phone_password(text) from public, anon;
grant execute on function public.admin_set_phone_password(text) to authenticated;
