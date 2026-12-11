# HOPEs&Clothes — store + admin

Two separate websites that share one Supabase database:

| Folder | What it is | Who uses it |
|---|---|---|
| `/` (root) | The public shop: browse, filter, wishlist, bag, send order on WhatsApp / Instagram / email | Customers |
| `admin/` | Login with WhatsApp number + password; add, edit, reorder photos, mark sold out, delete products | The owner only |
| `supabase/setup.sql` | Tables, photo storage, security rules, phone login | Run once |

## 1. Database (Supabase)
**Already done:** project `hopes-clothes` (ref `cqhfthvrrkwqjgnxfgvy`, West EU) has `setup.sql` applied,
and both `config.js` files point at it. Only step 2 below (adding her number) is left.

1. (For a fresh project only) run `supabase/setup.sql` in the SQL editor.
2. Add the owner (her WhatsApp number + a one-time setup code you give her):
   ```sql
   insert into public.admins (email, setup_code_hash)
   values (public.phone_login_email('+234 80X XXX XXXX'),
           extensions.crypt('YOUR-SETUP-CODE', extensions.gen_salt('bf')));
   ```
3. Copy the project URL and publishable key (Project Settings → API) into
   `config.js` and `admin/config.js`. Put her WhatsApp number in `config.js` too.

## 2. Hosting (GitHub Pages)
- Store: https://timothy7380.github.io/hopes-clothes/
- Admin: https://timothy7380.github.io/hopes-clothes/admin/

Every push to `main` updates the live sites within a minute or two.

## 3. Her first login
1. Open the admin site → **First-time setup**.
2. Enter her WhatsApp number, the setup code, and a password she chooses.
3. From then on: **Log in** with number + password. She can change it under **Change password**.

The setup code only works once. Nobody else can create an account: website sign-ups are blocked.

## Resetting a forgotten password
In Supabase SQL editor (replace the number and set a new setup code):
```sql
delete from auth.users where email = public.phone_login_email('+234 80X XXX XXXX');
update public.admins set setup_code_hash = extensions.crypt('NEW-CODE', extensions.gen_salt('bf'))
where email = public.phone_login_email('+234 80X XXX XXXX');
```
Then she runs **First-time setup** again with the new code. Products are not affected.
