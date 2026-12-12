// HOPEs&Clothes — Paystack webhook (backup confirmation if the customer closes the page early).
// Checks Paystack's signature, then re-checks the payment with Paystack before marking an order paid.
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
const WHSEC = Deno.env.get("PAYSTACK_WEBHOOK_SECRET") ?? ""; // optional: newer signing secret (whsec_…)

const enc = new TextEncoder();
const hmac512 = async (key: string, data: string) => {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
};
const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
};

async function signatureOk(req: Request, raw: string) {
  const modern = req.headers.get("paystack-signature");
  if (modern && WHSEC) {
    const parts = Object.fromEntries(modern.split(",").map((p) => p.split("=").map((s) => s.trim())).filter((p) => p.length === 2)) as Record<string, string>;
    const t = Number(parts.t);
    if (!t || Math.abs(Date.now() / 1000 - t) > 300) return false;
    const expected = await hmac512(WHSEC, `${t}.${raw}`);
    const sigs = modern.split(",").filter((p) => p.trim().startsWith("v1=")).map((p) => p.trim().slice(3).split(":").pop() ?? "");
    if (sigs.some((s) => same(s, expected))) return true;
  }
  const legacy = req.headers.get("x-paystack-signature");
  if (legacy && PSK) return same(legacy, await hmac512(PSK, raw));
  return false;
}

const db = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    ...init,
    headers: { ...SB_HEADERS, "content-type": "application/json", Prefer: "return=representation", ...(init.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`db ${r.status}: ${await r.text()}`);
  return r.json();
};

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const raw = await req.text();
  if (!(await signatureOk(req, raw))) return new Response("Invalid signature", { status: 401 });

  let evt: { event?: string; data?: { reference?: string } };
  try { evt = JSON.parse(raw); } catch { return new Response("ok", { status: 200 }); }
  if (evt.event !== "charge.success" || !evt.data?.reference) return new Response("ok", { status: 200 });

  const reference = String(evt.data.reference);
  try {
    const rows = await db(`orders?paystack_ref=eq.${encodeURIComponent(reference)}&select=id,total,payment_status`);
    const order = rows[0];
    if (order && order.payment_status === "unpaid") {
      const v = await fetch(`${PAYSTACK}/transaction/verify/${encodeURIComponent(reference)}`, { headers: { Authorization: `Bearer ${PSK}` } });
      const d = (await v.json().catch(() => ({})))?.data;
      if (v.ok && d?.status === "success" && d.currency === "NGN" && Number(d.amount) === order.total * 100 && d.reference === reference) {
        await db(`orders?id=eq.${order.id}&payment_status=eq.unpaid`, {
          method: "PATCH",
          body: JSON.stringify({ payment_status: "paid", status: "paid", paid_at: new Date().toISOString(), paid_amount: Math.round(Number(d.amount) / 100) }),
        });
      }
    }
  } catch (e) {
    console.error(e);
  }
  return new Response("ok", { status: 200 });
});
