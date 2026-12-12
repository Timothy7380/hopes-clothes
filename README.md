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
The admin site (https://timothy7380.github.io/hopes-clothes/admin/) uses **WhatsApp number + password** only.
She can change her password any time under **Change password**.

## Resetting a forgotten password (developer)
In Supabase → SQL editor, set a temporary password, give it to her privately, and ask her to change it straight away:
```sql
update auth.users
set encrypted_password = extensions.crypt('TEMPORARY-PASSWORD', extensions.gen_salt('bf')), updated_at = now()
where email = '2348072060594@admin.hopesclothes.app';
```

## Orders
Customers fill in name, WhatsApp number and delivery city at checkout. The order is saved with an order number
(like HC-7K3Q9) and the customer then sends it on WhatsApp. In the admin's **Orders** tab she can change the status
(New → Confirmed → Paid → Shipped → Delivered, or Cancelled), add private notes and message the customer on WhatsApp.
Prices always come from the product list, never from the customer's browser. One number can place at most 5 orders an hour.

## Security summary
- Website sign-ups are fully blocked; the only login is her WhatsApp number + password.
- Products and photos: anyone can view; only the admin can add, change or delete (enforced by the database, not the page).
- Orders: customers can only create them through `place_order`, which checks items and prices; only the admin can read them.
- Strict Content-Security-Policy on both pages; the Supabase library is hosted in this repo (`vendor/`), not loaded from a CDN.
- Admin page: not indexed by search engines, refuses to run inside other sites' frames, signs out after 30 minutes idle.

## Paystack payments

Customers pick a delivery zone at checkout, then pay with Paystack. The order is saved first as **Awaiting payment** and becomes **Paid – to ship** only after the server re-checks the payment with Paystack (amount, currency and reference).

| Piece | Where |
| --- | --- |
| Delivery fees | Admin → **Delivery fees** tab |
| `pay` function | Supabase → Edge Functions (JWT verification off) — starts and confirms payments |
| `paystack-webhook` function | Supabase → Edge Functions (JWT verification off) — backup confirmation if the customer closes the page |
| Secret key | Supabase → Edge Functions → Secrets → `PAYSTACK_SECRET_KEY` (never in the website files) |

Setup / going live:
1. In Paystack → Settings → API Keys & Webhooks, copy the secret key (`sk_test_…` while testing, `sk_live_…` when live) into the Supabase secret `PAYSTACK_SECRET_KEY`.
2. Set the webhook URL there to `https://cqhfthvrrkwqjgnxfgvy.supabase.co/functions/v1/paystack-webhook`.
3. To go live, just swap the secret to the `sk_live_…` key and set the same webhook URL in Live mode. No code changes needed.
