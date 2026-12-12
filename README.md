# HOPEs&Clothes — store + admin

Two separate websites that share one Supabase database:

| Folder | What it is | Who uses it |
|---|---|---|
| `/` (root) | The public shop: browse, filter, wishlist, bag, send order on WhatsApp / Instagram / email | Customers |
| `admin/` | Login with WhatsApp number + password; add, edit, reorder photos, mark sold out, delete products | The owner only |
| `supabase/setup.sql` | Tables, photo storage, security rules, phone login | Run once |
| `supabase/orders.sql` | Orders table + secure checkout function | Run once, after hardening |
| `supabase/hardening.sql` | Locks things down after setup (no new sign-ups, data limits) | Run once, after setup |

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

## 3. Logging in
- **WhatsApp number + password**, or **Continue with Google** (ceohopethomas@gmail.com only).
- Forgot the password? Continue with Google, then **Change password** sets a new one for the phone login.
- Nobody else can sign in: website sign-ups are blocked, and Google only works for addresses in `public.admins`.

Google sign-in needs a Google OAuth client set up once in Supabase → Authentication → Sign In / Providers → Google,
with `https://timothy7380.github.io/hopes-clothes/admin/` added under Authentication → URL Configuration → Redirect URLs.
