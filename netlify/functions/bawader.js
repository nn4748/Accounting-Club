// ملتقى بوادر | BAWADER — قائمة المهتمين (Waitlist) + لوحة الإدارة + إشعار فتح التسجيل.
//
// التخزين الأساسي: Netlify Blobs (دائم، على الخادم، غير متاح للعامة).
// نسخة في Google Sheets: كل تغيير ينرسل لـ Apps Script Web App لو ضُبط
//   BAWADER_SHEET_WEBHOOK (رابط الـ Web App) و BAWADER_SHEET_SECRET (سر مشترك).
// الإرسال: Resend (RESEND_API_KEY) مع العدّاد اليومي المشترك (../lib/email-quota).
// صلاحية الإدارة: نفس كلمة مرور لوحة الموارد (تُتحقق على الخادم فقط)،
//   أو BAWADER_ADMIN_PASSWORD لو ضُبط في Netlify.
const crypto = require("crypto");
const { getStore, connectLambda } = require("@netlify/blobs");
const quota = require("../lib/email-quota");

const SITE = "https://accclubimamu.com";
const PAGE = SITE + "/bawader/";
const FN = SITE + "/.netlify/functions/bawader";
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
const NOTIFY_STATES = ["none", "pending", "sent", "failed"];

const json = (status, body, extra) => ({
  statusCode: status,
  headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, extra || {}),
  body: JSON.stringify(body),
});
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const norm = (e) => String(e || "").trim().toLowerCase().replace(/[‎‏‪-‮\s]/g, "");
const keyOf = (e) => sha("bw|" + norm(e)).slice(0, 40);
const escHTML = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const SECRET = () => process.env.BAWADER_SECRET || process.env.MEMBER_SECRET || sha("bawader|" + (process.env.ADMIN_PUSH_PASSWORD || "acc-club"));
const unsubToken = (email) => { const e = norm(email); return Buffer.from(e).toString("base64url") + "." + crypto.createHmac("sha256", SECRET()).update("u|" + e).digest("hex").slice(0, 20); };
const unsubEmail = (tok) => {
  const [b, sig] = String(tok || "").split(".");
  if (!b || !sig) return null;
  let e; try { e = norm(Buffer.from(b, "base64url").toString("utf8")); } catch (x) { return null; }
  const want = crypto.createHmac("sha256", SECRET()).update("u|" + e).digest("hex").slice(0, 20);
  return sig.length === want.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want)) ? e : null;
};
const unsubUrl = (email) => FN + "?unsub=" + unsubToken(email);
// رابط CSV سري يقرأه Google Sheets عبر =IMPORTDATA(...) — بدون Apps Script ولا مفاتيح
const csvToken = () => crypto.createHmac("sha256", SECRET()).update("bawader-csv-v1").digest("hex").slice(0, 32);
const csvOk = (t) => { const w = csvToken(), g = String(t || ""); return g.length === w.length && crypto.timingSafeEqual(Buffer.from(g), Buffer.from(w)); };
const riyadh = (t) => t ? new Date(t + 3 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "";
function toCSV(rows) {
  const N = { none: "لم يُرسل", pending: "قيد الإرسال", sent: "تم الإرسال", failed: "فشل" };
  const cell = (v) => { let x = String(v == null ? "" : v); if (/^[=+\-@]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
  const head = ["المعرّف", "البريد الإلكتروني", "تاريخ ووقت التسجيل (الرياض)", "حالة الاشتراك", "حالة الإشعار", "تاريخ الإرسال (الرياض)", "المصدر"];
  return [head.map(cell).join(",")].concat(rows.map((r) => [r.id, r.email, riyadh(r.createdAt), r.status === "unsub" ? "ملغي" : "فعال", N[r.notify || "none"], riyadh(r.sentAt), r.source || ""].map(cell).join(","))).join("\n");
}

// نفس فحص لوحة الموارد (hash لكلمة المرور، بدون تخزين الكلمة نفسها)
const HR_HASH = "3f3f87010a960eed02a37345d4e8cc61c841db4d0fbb93cdca59aa8e118f2951";
const isAdmin = (p) => {
  const given = String(p || "").trim();
  if (!given) return false;
  if (sha(given) === HR_HASH) return true;
  return [process.env.BAWADER_ADMIN_PASSWORD, process.env.ADMIN_PUSH_PASSWORD].some((x) => x && String(x).trim() === given);
};

const subs = () => getStore({ name: "bawader-subs", consistency: "strong" });
const meta = () => getStore({ name: "bawader-meta", consistency: "strong" });

const DEFAULT_CONFIG = {
  open: false,
  regUrl: "",
  subject: "فُتح التسجيل في ملتقى بوادر | BAWADER",
  body: "مرحبًا،\n\nسجّلت اهتمامك بملتقى بوادر، ويسعدنا نبلغك أن التسجيل الرسمي فُتح الآن.\n\nسجّل من الرابط بالأسفل قبل اكتمال المقاعد.\n\nنادي المحاسبة — جامعة الإمام محمد بن سعود الإسلامية",
  campaign: 1, // رقم الإشعار الحالي — زيادته تعني إشعار جديد يُسمح بإرساله مرة ثانية
};
async function getConfig() {
  const c = (await meta().get("config", { type: "json" })) || {};
  return Object.assign({}, DEFAULT_CONFIG, c);
}

async function listAll() {
  const s = subs();
  const { blobs } = await s.list();
  const rows = await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })));
  return rows.filter(Boolean).sort((a, b) => a.id - b.id);
}

async function nextId() {
  const m = meta();
  const n = (Number(await m.get("seq")) || 0) + 1;
  await m.set("seq", String(n));
  return n;
}

// ---------- مزامنة Google Sheets (اختيارية لحين ضبط الـ Web App) ----------
const sheetReady = () => !!(process.env.BAWADER_SHEET_WEBHOOK && process.env.BAWADER_SHEET_SECRET);
const sheetRow = (r) => ({
  id: r.id, email: r.email, createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : "",
  status: r.status === "unsub" ? "ملغي" : "فعال",
  notify: { none: "لم يُرسل", pending: "قيد الإرسال", sent: "تم الإرسال", failed: "فشل" }[r.notify || "none"],
  sentAt: r.sentAt ? new Date(r.sentAt).toISOString() : "", source: r.source || "",
});
async function pushSheet(rows) {
  if (!sheetReady() || !rows.length) return { ok: false, skipped: true };
  try {
    const res = await fetch(process.env.BAWADER_SHEET_WEBHOOK, {
      method: "POST", redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" }, // Apps Script يقبلها بدون preflight
      body: JSON.stringify({ secret: process.env.BAWADER_SHEET_SECRET, action: "upsert", rows: rows.map(sheetRow) }),
    });
    const out = await res.json().catch(() => ({}));
    return { ok: res.ok && out.ok === true, status: res.status, error: out.error };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

// ---------- حماية من التكرار والسبام ----------
async function rateLimited(ip) {
  if (!ip) return false;
  const m = meta(), k = "rl-" + sha(ip).slice(0, 16) + "-" + Math.floor(Date.now() / 600e3);
  const n = (Number(await m.get(k)) || 0) + 1;
  await m.set(k, String(n));
  return n > 8; // 8 محاولات كل 10 دقائق لكل IP
}

// ---------- الإيميل ----------
function emailHTML(cfg, email) {
  const paras = String(cfg.body || "").split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px;line-height:1.9">${escHTML(p).replace(/\n/g, "<br>")}</p>`).join("");
  const btn = cfg.regUrl ? `<p style="margin:22px 0 6px"><a href="${escHTML(cfg.regUrl)}" style="display:inline-block;background:#c9d3e6;color:#06102e;text-decoration:none;padding:13px 26px;border-radius:12px;font-weight:bold">التسجيل في الملتقى</a></p>` : "";
  return `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#eef1f7;padding:24px 12px">
<div dir="rtl" style="max-width:560px;margin:auto;font-family:Tahoma,Arial,sans-serif;text-align:right">
  <div style="background:linear-gradient(135deg,#050b24,#0b1d4f);border-radius:20px 20px 0 0;padding:26px 24px;color:#fff">
    <div style="font-size:26px;font-weight:bold;letter-spacing:.5px">بوادر <span style="opacity:.55">|</span> <span style="letter-spacing:3px">BAWADER</span></div>
    <div style="font-size:13px;color:#b9c4dc;margin-top:6px">ملتقى مهني من تنظيم نادي المحاسبة</div>
  </div>
  <div style="background:#fff;border-radius:0 0 20px 20px;padding:26px 24px;color:#0b1430;font-size:15px">${paras}${btn}</div>
  <div style="font-size:11.5px;color:#8a91aa;margin-top:14px;line-height:1.8;text-align:center">وصلك هذا الإيميل لأنك سجّلت اهتمامك بملتقى بوادر.<br><a href="${unsubUrl(email)}" style="color:#8a91aa">إلغاء الاشتراك</a></div>
</div></body></html>`;
}
const emailText = (cfg, email) => `${cfg.body}${cfg.regUrl ? "\n\nرابط التسجيل: " + cfg.regUrl : ""}\n\nلإلغاء الاشتراك: ${unsubUrl(email)}`;

async function sendOne(cfg, email) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "email_not_configured" };
  const from = process.env.BAWADER_EMAIL_FROM || "ملتقى بوادر - نادي المحاسبة <hr@accclubimamu.com>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      from, to: [email], subject: String(cfg.subject || DEFAULT_CONFIG.subject).slice(0, 200),
      html: emailHTML(cfg, email), text: emailText(cfg, email),
      reply_to: process.env.EMAIL_REPLY_TO || "hracc.imamu@gmail.com",
      headers: { "List-Unsubscribe": `<${unsubUrl(email)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    }),
  });
  const out = await res.json().catch(() => ({}));
  if (res.ok) return { ok: true, id: out.id };
  if (quota.isQuotaError(res.status, out)) { await quota.block(out.message); return { ok: false, quota: true, error: "quota" }; }
  return { ok: false, error: String(out.message || out.name || res.status).slice(0, 200) };
}

const unsubPage = (ok) => ({
  statusCode: 200,
  headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" },
  body: `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>بوادر | BAWADER</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#050b24;font-family:Tahoma,Arial,sans-serif;color:#fff;padding:16px">
<div style="max-width:420px;text-align:center;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:20px;padding:34px 26px">
<div style="font-size:22px;font-weight:bold;letter-spacing:.5px">بوادر | BAWADER</div>
<h2 style="font-size:18px;margin:18px 0 10px">${ok ? "تم إلغاء اشتراكك" : "الرابط غير صحيح"}</h2>
<p style="color:#b9c4dc;line-height:1.9;margin:0 0 20px">${ok ? "ما راح توصلك رسائل ملتقى بوادر بعد الآن." : "تأكد من الرابط أو تواصل معنا."}</p>
<a href="${PAGE}" style="color:#c9d3e6">الرجوع لموقع بوادر</a></div></body></html>`,
});

async function doUnsub(email, by) {
  const s = subs(), k = keyOf(email);
  const r = await s.get(k, { type: "json" });
  if (!r) return null;
  if (r.status !== "unsub") { r.status = "unsub"; r.unsubAt = Date.now(); r.unsubBy = by; await s.setJSON(k, r); }
  await pushSheet([r]);
  return r;
}

exports.handler = async (event) => {
  connectLambda(event);
  const qs = event.queryStringParameters || {};

  // إلغاء الاشتراك من رابط الإيميل (GET يعرض صفحة، POST = ضغطة واحدة من برنامج البريد)
  if (qs.unsub) {
    const e = unsubEmail(qs.unsub);
    if (e) await doUnsub(e, "link");
    return event.httpMethod === "POST" ? { statusCode: 200, body: "ok" } : unsubPage(!!e);
  }

  // نسخة CSV للشيت (برابط سري فقط)
  if (event.httpMethod === "GET" && qs.csv) {
    if (!csvOk(qs.csv)) return json(404, { error: "not_found" });
    return { statusCode: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }, body: toCSV(await listAll()) };
  }

  // حالة التسجيل للعامة (بدون أي بيانات مشتركين)
  if (event.httpMethod === "GET") {
    const c = await getConfig();
    return json(200, { open: !!c.open, regUrl: c.open ? c.regUrl || "" : "" }, { "Cache-Control": "public, max-age=30" });
  }
  if (event.httpMethod !== "POST") return json(405, { error: "method" });

  let body;
  try { body = JSON.parse(event.body || "{}"); } catch (e) { return json(400, { error: "bad_json" }); }
  const action = String(body.action || "");

  // ---------- تسجيل الاهتمام (عام) ----------
  if (action === "join") {
    if (body.website) return json(200, { ok: true }); // honeypot: البوتات تعبيه
    const email = norm(body.email);
    if (!email || email.length > 160 || !EMAIL_RE.test(email)) return json(400, { error: "invalid_email" });
    const ip = (event.headers && (event.headers["x-nf-client-connection-ip"] || event.headers["x-forwarded-for"] || "")).split(",")[0].trim();
    if (await rateLimited(ip)) return json(429, { error: "rate_limited" });
    const s = subs(), k = keyOf(email);
    const old = await s.get(k, { type: "json" });
    if (old && old.status !== "unsub") return json(200, { ok: false, exists: true }); // 200 حتى ما يطلع خطأ في Console المتصفح
    const source = String(body.source || "site").replace(/[^\w\-.:؀-ۿ ]/g, "").slice(0, 40) || "site";
    const r = old
      ? Object.assign(old, { status: "active", resubAt: Date.now(), source: old.source || source })
      : { id: await nextId(), email, createdAt: Date.now(), status: "active", notify: "none", sentAt: null, source, campaign: 0 };
    // setJSON يرمي خطأ لو ما انحفظ، فما نقول «تم» إلا بعد حفظ مؤكد
    try { await s.setJSON(k, r); } catch (e) { return json(500, { error: "save_failed" }); }
    const sheet = await pushSheet([r]);
    return json(200, { ok: true, again: !!old, sheet: sheet.ok });
  }

  // ---------- الإدارة: كل شي تحت يحتاج صلاحية ----------
  if (!isAdmin(body.password)) return json(401, { error: "unauthorized" });

  if (action === "list") {
    const [rows, cfg, q] = await Promise.all([listAll(), getConfig(), quota.status()]);
    const stats = {
      total: rows.length,
      active: rows.filter((r) => r.status !== "unsub").length,
      unsub: rows.filter((r) => r.status === "unsub").length,
      sent: rows.filter((r) => r.notify === "sent").length,
      failed: rows.filter((r) => r.notify === "failed").length,
    };
    return json(200, { rows, stats, config: cfg, quota: q, email: !!process.env.RESEND_API_KEY, sheet: sheetReady() });
  }

  if (action === "config") {
    const cur = await getConfig();
    const next = Object.assign({}, cur);
    if ("open" in body) next.open = body.open === true;
    if ("regUrl" in body) {
      const u = String(body.regUrl || "").trim();
      if (u && !/^https:\/\/[^\s<>"]+$/i.test(u)) return json(400, { error: "bad_url" });
      next.regUrl = u;
    }
    if ("subject" in body) next.subject = String(body.subject || "").slice(0, 200);
    if ("body" in body) next.body = String(body.body || "").slice(0, 5000);
    if (next.open && !next.regUrl) return json(400, { error: "need_url" });
    await meta().setJSON("config", next);
    return json(200, { ok: true, config: next });
  }

  if (action === "unsubscribe") {
    const r = await doUnsub(body.email, "admin");
    return r ? json(200, { ok: true, row: r }) : json(404, { error: "not_found" });
  }

  // حذف نهائي (لسجلات الاختبار أو طلب حذف البيانات) — الإلغاء العادي يكون بـ unsubscribe
  if (action === "delete") {
    if (body.confirm !== "DELETE") return json(400, { error: "confirm_required" });
    const s = subs(), k = keyOf(body.email);
    if (!(await s.get(k, { type: "json" }))) return json(404, { error: "not_found" });
    await s.delete(k);
    return json(200, { ok: true });
  }

  if (action === "reactivate") {
    const s = subs(), k = keyOf(body.email);
    const r = await s.get(k, { type: "json" });
    if (!r) return json(404, { error: "not_found" });
    r.status = "active"; r.resubAt = Date.now();
    await s.setJSON(k, r); await pushSheet([r]);
    return json(200, { ok: true, row: r });
  }

  if (action === "preview") {
    const cfg = Object.assign(await getConfig(), pick(body));
    return json(200, { subject: cfg.subject, html: emailHTML(cfg, "preview@example.com") });
  }

  // إرسال تجريبي لعنوان واحد يحدده المسؤول (ما يغيّر حالة أي مشترك)
  if (action === "test") {
    const to = norm(body.to);
    if (!EMAIL_RE.test(to)) return json(400, { error: "invalid_email" });
    if ((await quota.available("bulk")) < 1) return json(429, { error: "quota", message: quota.QUOTA_MSG });
    const cfg = Object.assign(await getConfig(), pick(body));
    const r = await sendOne(cfg, to);
    if (r.ok) await quota.record(1);
    return r.ok ? json(200, { ok: true }) : json(r.quota ? 429 : 502, { error: r.error });
  }

  // الإرسال الفعلي: دفعة لكل طلب، والصفحة تكرر لين يخلص
  if (action === "send") {
    if (body.confirm !== "SEND") return json(400, { error: "confirm_required" });
    const cfg = await getConfig();
    if (!cfg.regUrl) return json(400, { error: "need_url" });
    if (!process.env.RESEND_API_KEY) return json(400, { error: "email_not_configured" });
    const retry = body.retry === true; // إعادة المحاولة للفاشلين فقط
    const rows = await listAll();
    const active = rows.filter((r) => r.status !== "unsub");
    const already = active.filter((r) => r.notify === "sent" && r.campaign === cfg.campaign);
    const targets = active.filter((r) => !(r.notify === "sent" && r.campaign === cfg.campaign) && (!retry || r.notify === "failed"));
    const summary = { targeted: active.length, skippedSent: already.length, skippedUnsub: rows.length - active.length, sent: 0, failed: 0, remaining: targets.length };
    if (!targets.length) return json(200, Object.assign({ ok: true, done: true }, summary));
    const room = Math.min(25, await quota.available("bulk"));
    if (room < 1) return json(429, Object.assign({ error: "quota", message: quota.QUOTA_MSG }, summary));
    const s = subs(), batch = targets.slice(0, room), changed = [];
    for (const r of batch) {
      r.notify = "pending"; await s.setJSON(keyOf(r.email), r);
      const out = await sendOne(cfg, r.email);
      if (out.quota) { r.notify = "failed"; r.error = "quota"; await s.setJSON(keyOf(r.email), r); changed.push(r); summary.failed++; break; }
      if (out.ok) { r.notify = "sent"; r.sentAt = Date.now(); r.campaign = cfg.campaign; r.error = ""; await quota.record(1); summary.sent++; }
      else { r.notify = "failed"; r.error = out.error; summary.failed++; }
      await s.setJSON(keyOf(r.email), r); changed.push(r);
    }
    await pushSheet(changed);
    summary.remaining = targets.length - summary.sent - summary.failed;
    return json(200, Object.assign({ ok: true, done: summary.remaining <= 0 }, summary, { quota: await quota.status() }));
  }

  // إشعار جديد (مثلاً تذكير): يسمح بإرسال الإشعار مرة ثانية للكل، بعد تأكيد
  if (action === "new-campaign") {
    if (body.confirm !== "NEW") return json(400, { error: "confirm_required" });
    const cfg = await getConfig();
    cfg.campaign = (cfg.campaign || 1) + 1;
    await meta().setJSON("config", cfg);
    const s = subs(), rows = await listAll();
    await Promise.all(rows.map((r) => { r.notify = "none"; r.error = ""; return s.setJSON(keyOf(r.email), r); }));
    await pushSheet(rows);
    return json(200, { ok: true, campaign: cfg.campaign });
  }

  if (action === "sheet-link") return json(200, { url: FN + "?csv=" + csvToken() });

  if (action === "sync-sheet") {
    if (!sheetReady()) return json(400, { error: "sheet_not_configured" });
    const out = await pushSheet(await listAll());
    return out.ok ? json(200, { ok: true }) : json(502, { error: out.error || "sheet_failed", status: out.status });
  }

  return json(400, { error: "unknown_action" });
};

function pick(b) {
  const o = {};
  if (typeof b.subject === "string") o.subject = b.subject.slice(0, 200);
  if (typeof b.body === "string") o.body = b.body.slice(0, 5000);
  if (typeof b.regUrl === "string" && /^https:\/\//i.test(b.regUrl.trim())) o.regUrl = b.regUrl.trim();
  return o;
}

exports._test = { csvToken, toCSV, emailHTML, unsubToken, unsubEmail, keyOf, norm, NOTIFY_STATES };
