-- HOPEs&Clothes security hardening (run after setup.sql)

-- 1. The one-time setup is finished: remove it so nobody can try codes against it
drop function if exists public.setup_admin(text, text, text);

-- 2. New accounts: only Google sign-ins for addresses on the admin list.
--    Email/password sign-ups are refused for everyone, even listed addresses.
create or replace function public.block_public_signups()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(current_setting('app.admin_setup', true), '') = 'on' then
    return new;  -- manual creation from the SQL editor only
  end if;
  if coalesce(new.raw_app_meta_data ->> 'provider', '') = 'google'
     and exists (select 1 from public.admins where email = lower(new.email)) then
    return new;
  end if;
  raise exception 'Sign-ups are closed';
end $$;
revoke all on function public.block_public_signups() from public, anon, authenticated;

-- 3. Helper functions the website never needs to call
revoke all on function public.phone_login_email(text) from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;

-- 4. Only the admin helper and the password change stay callable
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
revoke all on function public.admin_set_phone_password(text) from public, anon;
grant execute on function public.admin_set_phone_password(text) to authenticated;

-- 5. Sensible limits on product data
alter table public.products drop constraint if exists products_category_ok;
alter table public.products add constraint products_category_ok
  check (category in ('Jeans','Dungarees','Tops','Sets','Gowns','Shoes'));
alter table public.products drop constraint if exists products_limits_ok;
alter table public.products add constraint products_limits_ok check (
  price <= 100000000 and (old_price is null or old_price <= 100000000)
  and char_length(colour) <= 60
  and coalesce(array_length(sizes, 1), 0) <= 30
  and coalesce(array_length(images, 1), 0) <= 12
);

-- 6. Photos may only be stored under a product folder, as images
drop policy if exists "Admins upload product photos" on storage.objects;
create policy "Admins upload product photos" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'products' and (select public.is_admin())
    and name ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp|gif)$'
  );

-- 7. Nobody but admins can see the admin list or other tables
revoke all on public.admins from anon, authenticated;
revoke insert, update, delete on public.products from anon;

select 'hardened' as status;
