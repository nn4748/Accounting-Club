// «تواصل معنا»: كل رسالة توصل لإيميل الإدارة المختصة على دومين النادي.
// الانضمام للنادي ← الموارد البشرية، تعاون ← العلاقات العامة، بوادر ← بوادر، والباقي ← الإيميل الرسمي.
// الإرسال من Gmail الموارد (../lib/mailer)، والرد يروح مباشرة لصاحب الرسالة (Reply-To).
const { getStore, connectLambda } = require("@netlify/blobs");
const crypto = require("crypto");
const mailer = require("../lib/mailer");

const D = "accclubimamu.com";
const ROUTES = { "الانضمام للنادي": "hr@" + D, "تعاون": "pr@" + D, "ملتقى بوادر": "bawader@" + D };
const OFFICIAL = "official@" + D;
const routeOf = (purpose) => ROUTES[purpose] || OFFICIAL;

const json = (s, b) => ({ statusCode: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" }, body: JSON.stringify(b) });
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u0008\u000b-\u001f\u200e\u200f\u202a-\u202e]/g, "").trim().slice(0, n);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return json(200, {});
  if (event.httpMethod !== "POST") return json(405, { error: "method" });
  let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return json(400, { error: "bad_json" }); }
  if (b.website) return json(200, { ok: true }); // فخ السبام
  const name = clean(b.name, 80), email = clean(b.email, 120).toLowerCase(), purpose = clean(b.purpose, 40), details = clean(b.details, 3000);
  const source = clean(b.source, 20) || "site";
  if (!name || !EMAIL_RE.test(email) || !purpose || details.length < 2) return json(400, { error: "invalid" });
  if (!mailer.ready()) return json(200, { ok: true, routed: false });

  // حد بسيط: ٥ رسائل لكل إيميل بالساعة
  try {
    connectLambda(event);
    const s = getStore("contact-rate"), k = crypto.createHash("sha256").update(email).digest("hex").slice(0, 32);
    const r = (await s.get(k, { type: "json" })) || { n: 0, t: Date.now() };
    if (Date.now() - r.t > 3600e3) { r.n = 0; r.t = Date.now(); }
    if (r.n >= 5) return json(429, { error: "rate" });
    r.n++; await s.setJSON(k, r);
  } catch (e) { /* التخزين مو ضروري للإرسال */ }

  const to = routeOf(purpose);
  const when = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
  const text = `رسالة جديدة من «تواصل معنا» (${source === "app" ? "التطبيق" : "الموقع"})\n\nالاسم: ${name}\nالإيميل: ${email}\nالغرض: ${purpose}\nالوقت: ${when} (الرياض)\n\n${details}\n\n— للرد: اضغط «رد» ويوصل الرد لصاحب الرسالة مباشرة.`;
  const html = `<div dir="rtl" style="text-align:right;font-family:Tahoma,Arial,sans-serif">رسالة جديدة من «تواصل معنا» (${source === "app" ? "التطبيق" : "الموقع"})<br><br><b>الاسم:</b> ${esc(name)}<br><b>الإيميل:</b> ${esc(email)}<br><b>الغرض:</b> ${esc(purpose)}<br><b>الوقت:</b> ${when} (الرياض)<br><br>${esc(details).replace(/\n/g, "<br>")}<br><br><span style="color:#777">للرد: اضغط «رد» ويوصل الرد لصاحب الرسالة مباشرة.</span></div>`;
  const res = await mailer.send({ to, subject: `${purpose} — ${name}`, text, html, replyTo: `${name.replace(/[<>"]/g, "")} <${email}>`, plain: true, fromName: "موقع نادي المحاسبة" });
  return json(200, { ok: true, routed: !!res.ok });
};

exports._test = { routeOf };
