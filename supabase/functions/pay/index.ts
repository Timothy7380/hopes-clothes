// HOPEs&Clothes — start and confirm Paystack payments.
// The Paystack secret key lives only here (Supabase secret PAYSTACK_SECRET_KEY).
const PAYSTACK = "https://api.paystack.co";
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SB_KEY = (() => {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  try { const v = JSON.parse(raw); return String(Array.isArray(v) ? v[0] : Object.values(v)[0]); } catch { return raw; }
})();
const SB_HEADERS: Record<string, string> = SB_KEY.startsWith("sb_") ? { apikey: SB_KEY } : { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
const PSK = Deno.env.get("PAYSTACK_SECRET_KEY") ?? "";
const ALLOWED = ["https://timothy7380.github.io"];

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin": origin && ALLOWED.includes(origin) ? origin : ALLOWED[0],
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-client-info",
  "Vary": "Origin",
});
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "content-type": "application/json" } });

const db = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...SB_HEADERS, "content-type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`db ${r.status}: ${await r.text()}`);
  return r.json();
};
const getOrder = async (ref: string) => {
  const rows = await db(`orders?ref=eq.${encodeURIComponent(ref)}&select=id,ref,total,customer_email,customer_name,customer_phone,payment_status,paystack_ref,created_at`);
  return rows[0] ?? null;
};
const paystack = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(`${PAYSTACK}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${PSK}`, "content-type": "application/json", ...(init.headers ?? {}) },
  });
  return { ok: r.ok, body: await r.json().catch(() => ({})) };
};

export async function confirmPaid(order: { id: string; total: number }, reference: string) {
  const v = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
  const d = v.body?.data;
  if (!v.ok || !d) return { paid: false, reason: "verify_failed" };
  if (d.status !== "success") return { paid: false, reason: d.status ?? "not_successful" };
  if (d.currency !== "NGN" || Number(d.amount) !== order.total * 100 || d.reference !== reference) {
    return { paid: false, reason: "amount_mismatch" };
  }
  await db(`orders?id=eq.${order.id}&payment_status=eq.unpaid`, {
    method: "PATCH",
    body: JSON.stringify({ payment_status: "paid", status: "paid", paid_at: new Date().toISOString(), paid_amount: Math.round(Number(d.amount) / 100) }),
  });
  return { paid: true };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, origin);
  if (!PSK) return json({ error: "Payments are not set up yet. Please try again later." }, 503, origin);

  let body: { action?: string; ref?: string };
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400, origin); }
  const ref = String(body.ref ?? "").toUpperCase().trim();
  if (!/^HC-[A-Z0-9]{6}$/.test(ref)) return json({ error: "Unknown order" }, 400, origin);

  try {
    const order = await getOrder(ref);
    if (!order) return json({ error: "Unknown order" }, 404, origin);

    if (body.action === "init") {
      if (order.payment_status === "paid") return json({ paid: true }, 200, origin);
      if (Date.now() - Date.parse(order.created_at) > 48 * 3600 * 1000) return json({ error: "This order has expired. Please place it again." }, 410, origin);
      // Each attempt needs a fresh Paystack reference
      const attempt = `${ref}-${crypto.randomUUID().slice(0, 8)}`;
      const init = await paystack("/transaction/initialize", {
        method: "POST",
        body: JSON.stringify({
          email: order.customer_email, amount: order.total * 100, currency: "NGN", reference: attempt,
          metadata: { order_ref: ref, customer_name: order.customer_name, customer_phone: order.customer_phone },
        }),
      });
      if (!init.ok || !init.body?.data?.access_code) return json({ error: init.body?.message ?? "Could not start payment" }, 502, origin);
      await db(`orders?id=eq.${order.id}`, { method: "PATCH", body: JSON.stringify({ paystack_ref: attempt }) });
      return json({ access_code: init.body.data.access_code }, 200, origin);
    }

    if (body.action === "verify") {
      if (order.payment_status === "paid") return json({ paid: true }, 200, origin);
      if (!order.paystack_ref) return json({ paid: false }, 200, origin);
      const r = await confirmPaid(order, order.paystack_ref);
      return json(r, 200, origin);
    }
    return json({ error: "Bad request" }, 400, origin);
  } catch (e) {
    console.error(e);
    return json({ error: "Something went wrong. Please try again." }, 500, origin);
  }
});
