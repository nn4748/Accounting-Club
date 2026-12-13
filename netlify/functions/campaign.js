// حملات إيميل الموارد (مثل دعوة فعالية سياق) — ترسل من Gmail الموارد، رسالة مستقلة لكل شخص،
// باسمه، بدون تكرار: كل إيميل ينسجل بعد ما يوصله، والإرسال يتخطاه بعدين.
// الصلاحية: كلمة مرور لوحة الموارد (على الخادم).
const crypto = require("crypto");
const { getStore, connectLambda } = require("@netlify/blobs");
const mailer = require("../lib/mailer");

const HR_HASH = "3f3f87010a960eed02a37345d4e8cc61c841db4d0fbb93cdca59aa8e118f2951";
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const isAdmin = (p) => { const g = String(p || "").trim(); return !!g && (sha(g) === HR_HASH || [process.env.REVIEW_PASSWORD, process.env.ADMIN_PUSH_PASSWORD].some((x) => x && String(x).trim() === g)); };
const json = (s, b) => ({ statusCode: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify(b) });
const norm = (e) => String(e || "").trim().toLowerCase().replace(/[‎‏‪-‮\s]/g, "");
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const slug = (s) => String(s || "").replace(/[^a-z0-9-]/gi, "").slice(0, 40);
const store = (id) => getStore("campaign-" + slug(id));
const keyOf = (e) => sha("c|" + norm(e)).slice(0, 40);
const firstName = (n) => String(n || "").trim().split(/\s+/)[0] || "";

// نمط «شخصي»: إيميل عادي مثل اللي يكتبه شخص — نص بسيط، الرابط نص، والبوستر صورة مرفقة داخل الرسالة.
// Gmail يصنّف الإيميلات المصممة (صناديق وأزرار وترويسات قوائم) كـ«عروض»، والبسيطة تروح «الرئيسي».
function renderPersonal(cfg, r) {
  // greet:"none" = السطر الأول الاسم بس (مثل: «نورة»)
  const hi = cfg.greet === "none" ? (r.name ? firstName(r.name) : "") : `${cfg.greet || "مرحبًا"}${r.name ? " " + firstName(r.name) : ""}،`;
  const url = String(cfg.regUrl || "").replace(/^https:\/\//, "");
  const top = hi ? [hi, "", String(cfg.body || "").trim()] : [String(cfg.body || "").trim()];
  const bottom = [];
  (cfg.details || []).filter((d) => d && d[1]).forEach((d) => bottom.push(d[0] ? `${d[0]}: ${d[1]}` : d[1]));
  bottom.push("", cfg.regLabel || "سجل الآن عبر موقعنا:", (cfg.noIcon ? "" : "🔗 ") + url, "", cfg.closing || "");
  if (cfg.signature) bottom.push("", cfg.signature);
  const toHtml = (arr) => esc(arr.join("\n").replace(/\n{3,}/g, "\n\n").trim()).replace(cfg.noIcon ? new RegExp("(^|<br>|\\n)(" + url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")(?=\\n|$)") : /🔗 (\S+)/, cfg.noIcon ? (m, p, u) => `${p}<a href="${esc(cfg.regUrl)}">${u}</a>` : (m, u) => `🔗 <a href="${esc(cfg.regUrl)}">${u}</a>`).replace(/\n/g, "<br>");
  // الترتيب: التحية والنص، ثم البوستر، ثم التفاصيل ورابط التسجيل
  const img = `<img src="cid:poster@club" alt="${esc(cfg.title || "")}" width="480" style="max-width:100%;height:auto">`;
  // posterLast: الصورة آخر شي تحت رابط الموقع
  const html = cfg.poster && cfg.posterLast
    ? `<div dir="rtl" style="text-align:right">${toHtml(top)}<br><br>${toHtml(bottom)}<br><br>${img}</div>`
    : `<div dir="rtl" style="text-align:right">${toHtml(top)}${cfg.poster ? `<br><br>${img}<br><br>` : "<br><br>"}${toHtml(bottom)}</div>`;
  const text = (top.join("\n") + "\n\n" + bottom.join("\n")).replace(/\n{3,}/g, "\n\n").trim();
  const attachments = cfg.poster ? [{ filename: String(cfg.poster).split("/").pop() || "poster.jpg", path: cfg.poster, cid: "poster@club" }] : undefined;
  return { subject: cfg.subject || cfg.title || "دعوة من نادي المحاسبة", html, text, attachments, plain: true };
}

// الرسالة: ترحيب بالاسم + البوستر + زر التسجيل + التفاصيل
function render(cfg, r) {
  if (cfg.style === "personal") return renderPersonal(cfg, r);
  const greet = cfg.greet || "مرحبًا";
  const hi = r.name ? `${esc(greet)} ${esc(firstName(r.name))}،` : `${esc(greet)}،`;
  const paras = String(cfg.body || "").split(/\n{2,}/).filter(Boolean).map((p) => `<p style="margin:0 0 14px;line-height:1.9">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const details = (cfg.details || []).filter((d) => d && d[1]).map((d) => `<tr><td style="padding:6px 0;color:#6a6f97;width:90px;vertical-align:top">${esc(d[0])}</td><td style="padding:6px 0;color:#000878;font-weight:bold">${esc(d[1])}</td></tr>`).join("");
  const html = `<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#eef1f8;padding:22px 10px">
<div dir="rtl" style="max-width:560px;margin:auto;font-family:Tahoma,Arial,sans-serif;text-align:right;color:#121638">
  <div style="background:#fff;border-radius:20px;overflow:hidden">
    <div style="padding:24px 24px 8px;font-size:16px">
      <p style="margin:0 0 12px;font-size:18px;font-weight:bold;color:#000878">${hi}</p>${paras}
    </div>
    ${cfg.poster ? `<a href="${esc(cfg.regUrl || "#")}" style="display:block;padding:6px 24px 0"><img src="${esc(cfg.poster)}" alt="${esc(cfg.title || "")}" width="512" style="display:block;width:100%;max-width:512px;height:auto;border-radius:14px;border:0"></a>` : ""}
    <div style="padding:20px 24px 26px">
      ${details ? `<table style="width:100%;border-collapse:collapse;font-size:15px;margin-bottom:18px">${details}</table>` : ""}
      ${cfg.regLabel ? `<p style="margin:0 0 10px;font-size:15px;color:#121638">${esc(cfg.regLabel)}</p>` : ""}
      ${cfg.regUrl ? `<a href="${esc(cfg.regUrl)}" style="display:block;text-align:center;background:#000878;color:#fff;text-decoration:none;padding:14px 20px;border-radius:12px;font-weight:bold;font-size:16px">${esc(cfg.button || "سجّل الآن")}</a>` : ""}
      ${cfg.closing ? `<p style="margin:18px 0 0;font-size:15px;color:#121638;font-weight:bold">${esc(cfg.closing)}</p>` : ""}
    </div>
  </div>
  <p style="text-align:center;font-size:12px;color:#8a8fae;margin:14px 0 0;line-height:1.8">الموارد البشرية — نادي المحاسبة<br>جامعة الإمام محمد بن سعود الإسلامية<br>وصلتك هذه الرسالة لأنك عضو في نادي المحاسبة أو سجّلت في إحدى فعالياته. لإيقاف الرسائل ردّ بكلمة «إيقاف».</p>
</div></body></html>`;
  const text = `${(cfg.greet || "مرحبًا") + (r.name ? " " + firstName(r.name) : "") + "،"}\n\n${cfg.body || ""}\n\n${(cfg.details || []).filter((d) => d && d[1]).map((d) => d[0] + ": " + d[1]).join("\n")}\n\n${cfg.regLabel || "التسجيل:"} ${cfg.regUrl || ""}\n\n${cfg.closing || ""}\n\nالموارد البشرية — نادي المحاسبة`;
  return { subject: cfg.subject || cfg.title || "دعوة من نادي المحاسبة", html, text };
}

// سجل الإرسال: مفتاح مستقل لكل إيميل (sent/<key>) — ما فيه ملف مشترك ينكتب فوقه
async function loadAll(s) {
  const cfg = (await s.get("config", { type: "json" })) || {};
  const list = (await s.get("recipients", { type: "json" })) || [];
  const { blobs } = await s.list({ prefix: "sent/" });
  const sent = {};
  await Promise.all(blobs.map(async (x) => { sent[x.key.slice(5)] = await s.get(x.key, { type: "json" }); }));
  return { cfg, list, sent };
}

exports.handler = async (event) => {
  connectLambda(event);
  if (event.httpMethod !== "POST") return json(405, { error: "method" });
  let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return json(400, { error: "bad_json" }); }
  if (!isAdmin(b.password)) return json(401, { error: "unauthorized" });
  const a = String(b.action || "");

  if (a === "verify") return json(200, Object.assign({ ready: mailer.ready() }, await mailer.verify()));

  // رسالة نصية قصيرة لعناوين محددة (حد أقصى 5) — للتجربة السريعة
  if (a === "quick") {
    const to = (Array.isArray(b.to) ? b.to : []).map(norm).filter((e) => EMAIL_RE.test(e)).slice(0, 5);
    if (!to.length) return json(400, { error: "invalid_email" });
    const text = String(b.text || "").slice(0, 2000), subject = String(b.subject || text).slice(0, 150);
    // plain: نفس شكل تذكيرات لوحة الموارد (إيميل عادي، الروابط قابلة للضغط)
    const html = b.plain
      ? `<div dir="rtl" style="text-align:right">${esc(text).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>")}</div>`
      : `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;font-size:16px;color:#121638">${esc(text).replace(/\n/g, "<br>")}</div>`;
    const results = [];
    for (const e of to) results.push(Object.assign({ to: e }, await mailer.send({ to: e, subject, text, html, plain: !!b.plain, fromName: b.fromName ? String(b.fromName).slice(0, 60) : undefined })));
    return json(results.every((r) => r.ok) ? 200 : 502, { results });
  }

  const id = slug(b.campaign);
  if (!id) return json(400, { error: "campaign_required" });
  const s = store(id);

  if (a === "config") {
    const cur = (await s.get("config", { type: "json" })) || {};
    const pick = ["title", "subject", "body", "poster", "regUrl", "button", "details", "greet", "closing", "regLabel", "style", "signature", "fromName", "noIcon", "posterLast"];
    pick.forEach((k) => { if (k in b) cur[k] = b[k]; });
    if (cur.regUrl && !/^https:\/\//.test(cur.regUrl)) return json(400, { error: "bad_url" });
    if (cur.poster && !/^https:\/\//.test(cur.poster)) return json(400, { error: "bad_poster" });
    await s.setJSON("config", cur);
    return json(200, { ok: true, config: cur });
  }

  // القائمة: [{email, name, group}] — نشيل المكرر والإيميلات الغلط هنا
  if (a === "recipients") {
    const seen = new Set(), out = [], bad = [];
    for (const r of Array.isArray(b.list) ? b.list : []) {
      const e = norm(r.email);
      if (!EMAIL_RE.test(e)) { bad.push(r.email); continue; }
      if (seen.has(e)) continue;
      seen.add(e); out.push({ email: e, name: String(r.name || "").slice(0, 80), group: String(r.group || "").slice(0, 30) });
    }
    await s.setJSON("recipients", out);
    return json(200, { ok: true, count: out.length, duplicatesRemoved: (b.list || []).length - out.length - bad.length, invalid: bad });
  }

  if (a === "status") {
    const { cfg, list, sent } = await loadAll(s);
    const ok = list.filter((r) => sent[keyOf(r.email)] && sent[keyOf(r.email)].ok).length;
    const failed = list.filter((r) => sent[keyOf(r.email)] && !sent[keyOf(r.email)].ok);
    const groups = {}; list.forEach((r) => { groups[r.group || "-"] = (groups[r.group || "-"] || 0) + 1; });
    return json(200, { config: cfg, total: list.length, groups, sent: ok, failed: failed.length, failedList: failed.map((r) => ({ email: r.email, error: sent[keyOf(r.email)].error })), remaining: list.length - ok - failed.length, gmail: mailer.ready() });
  }

  if (a === "preview") {
    const { cfg } = await loadAll(s);
    return json(200, render(cfg, { name: b.name || "نوره العيسى" }));
  }

  // تجربة لعنوان واحد — ما تنحسب على القائمة
  if (a === "test") {
    const to = norm(b.to);
    if (!EMAIL_RE.test(to)) return json(400, { error: "invalid_email" });
    const { cfg } = await loadAll(s);
    const m = render(cfg, { name: b.name || "" });
    const r = await mailer.send({ to, subject: (b.raw ? "" : "[تجربة] ") + m.subject, html: m.html, text: m.text, attachments: m.attachments, plain: m.plain, fromName: cfg.fromName });
    return r.ok ? json(200, { ok: true }) : json(502, r);
  }

  // الإرسال الفعلي: دفعة صغيرة لكل طلب (حد وقت الدالة)، وتكرار الطلب لين يخلص
  if (a === "send") {
    if (b.confirm !== "SEND") return json(400, { error: "confirm_required" });
    if (!mailer.ready()) return json(400, { error: "gmail_not_configured" });
    const { cfg, list, sent } = await loadAll(s);
    if (!cfg.subject || !cfg.poster) return json(400, { error: "config_incomplete" });
    const retry = b.retry === true;
    // المؤشر: ترتيب القائمة ثابت، والصفحة/المرسل يمرر المؤشر التالي. حتى لو سجل الإرسال تأخر
    // بالظهور (التخزين يتزامن بعد ثواني)، المؤشر يمنع الرجوع لنفس الأشخاص.
    const cursor = Math.max(0, Number(b.cursor) || 0);
    const n = Math.min(Number(b.batch) || 6, 8);
    let okN = 0, failN = 0, limit = false, i = retry ? 0 : cursor;
    const picked = [];
    for (; i < list.length && picked.length < n; i++) {
      const x = sent[keyOf(list[i].email)];
      if (retry ? (x && !x.ok) : !x) picked.push(i);
    }
    let next = retry ? 0 : (picked.length ? picked[picked.length - 1] + 1 : list.length);
    for (const idx of picked) {
      const r = list[idx];
      const m = render(cfg, r);
      const res = await mailer.send({ to: r.email, subject: m.subject, html: m.html, text: m.text, attachments: m.attachments, plain: m.plain, fromName: cfg.fromName });
      if (res.limit) { limit = true; next = idx; break; } // حد Gmail اليومي: نوقف هنا ونكمل منه بعدين
      await s.setJSON("sent/" + keyOf(r.email), { at: Date.now(), ok: !!res.ok, error: res.ok ? "" : res.error });
      res.ok ? okN++ : failN++;
      await new Promise((z) => setTimeout(z, 700)); // تهدئة بين الرسائل: الإرسال المتسارع يرفع احتمال السبام
    }
    const remaining = retry ? 0 : list.length - next;
    return json(limit ? 429 : 200, { ok: !limit, limit, sent: okN, failed: failN, cursor: next, remaining, done: !limit && remaining === 0 });
  }

  return json(400, { error: "unknown_action" });
};

exports._test = { render, keyOf, norm };
