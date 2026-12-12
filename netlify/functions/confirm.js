// تأكيد الحضور للفعاليات — الإعدادات من تبويب "تأكيد الحضور" بشيت الفعاليات:
//   الفعالية | الرمز | الحالة (مفتوح/مقفل/منتهية/مخفي) | شيت المسجلين | الموعد | المكان
//   | جهة التسجيل | رابط جهة التسجيل | صورة إثبات (نعم/لا) | رابط القروب
//
// للطلاب (بدون كلمة مرور):
//   events  : الفعاليات المفتوح تأكيدها.
//   check   : يتأكد إن الإيميل مسجل بشيت المسجلين، ويحفظ تأكيد الحضور.
//   partner : يرفع صورة تسجيله عند الجهة ← نحفظها ونرجّع رابط القروب.
// للموارد (بكلمة المرور):
//   hr-events, hr-list, review-set, send-email
// روابط القروب محفوظة بالخادم، وما تنكشف للصفحة إلا بعد الخطوات.
const crypto = require("crypto");
const quota = require("../lib/email-quota");
const mailer = require("../lib/mailer");
const { getStore, connectLambda } = require("@netlify/blobs");

const EVENTS_SHEET = "1M0VZlDs8J5FWIFc1OTWRYbMfpCX82hzaQpk4jTr2QuU";
const CONFIG_GID = "510001";
// أول فعالية (ما وراء الأرقام) بياناتها بالمخازن القديمة، ونستخدمها لو الشيت ما فتح.
const LEGACY = "beyond-numbers";
const LEGACY_EVENT = {
  slug: LEGACY, name: "ما وراء الأرقام", status: "ended",
  responsesSheetId: "1HztJpguUJqsqUlxa-WZEVs62abHzXtucnmP56zGrlsI",
  when: "يوم الأحد ١٥ نوفمبر من ٥ إلى ٧ مساءً", place: "مركز دعم منشآت - الرياض",
  partner: "منشآت", partnerLink: "https://www.monshaat.gov.sa/ar/node/526412", photo: true,
  groupLink: "https://chat.whatsapp.com/Hbf0DNMEIMm5wB9GpNsLwd?s=cl&p=i&mlu=4&ilr=4&iam=2",
};

function parseCSV(text) {
  const rows = [];
  let row = [], value = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], n = text[i + 1];
    if (c === '"' && q && n === '"') { value += '"'; i++; }
    else if (c === '"') q = !q;
    else if (c === "," && !q) { row.push(value); value = ""; }
    else if ((c === "\n" || c === "\r") && !q) {
      if (c === "\r" && n === "\n") i++;
      row.push(value); rows.push(row); row = []; value = "";
    } else value += c;
  }
  if (value !== "" || row.length) { row.push(value); rows.push(row); }
  return rows;
}

const normEmail = (s) => String(s || "").trim().toLowerCase();
const keyOf = (email) => normEmail(email).replace(/[^a-z0-9@._+-]/g, "_");
const sheetIdOf = (url) => (String(url || "").match(/spreadsheets\/d\/([\w-]+)/) || [])[1] || "";

function statusOf(raw) {
  const s = String(raw || "").trim();
  if (/مخفي|hidden/i.test(s)) return "hidden";
  if (/منته|انته|ended/i.test(s)) return "ended";
  if (/مقفل|مغلق|closed/i.test(s)) return "closed";
  return "open";
}

/* ---------- التاريخ ---------- */
const EN_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const AR_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const toLatin = (t) => String(t || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const toArabicDigits = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
// تاريخ الشيت (مثل 15Nov أو 2026/11/15 أو 15 نوفمبر) ← وقت بتوقيت الرياض، أو null.
function parseDate(text) {
  const s = toLatin(text).replace(/إ|آ/g, "أ");
  const now = new Date();
  const withYear = (m, d, y) => {
    if (y) return Date.UTC(y, m, d);
    let t = Date.UTC(now.getUTCFullYear(), m, d);
    if (now - t > 180 * 864e5) t = Date.UTC(now.getUTCFullYear() + 1, m, d);
    return t;
  };
  let m = s.match(/(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1]);
  m = s.match(/(\d{1,2})\s*([A-Za-z]{3,})/);
  if (m && EN_MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) >= 0) return withYear(EN_MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()), +m[1]);
  m = s.match(/(\d{1,2})\s*(يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر)/);
  if (m) return withYear(AR_MONTHS.indexOf(m[2].replace(/^ا/, "أ")), +m[1]);
  return null;
}
const arabicDay = (t) => { const d = new Date(t); return `يوم ${AR_DAYS[d.getUTCDay()]} ${toArabicDigits(d.getUTCDate())} ${AR_MONTHS[d.getUTCMonth()]}`; };
const todayUTC = () => { const n = new Date(Date.now() + 3 * 3600e3); return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()); };

/* ---------- إعدادات الفعاليات من الشيت ---------- */
// ١) تبويب "تأكيد الحضور": إعدادات خاصة (مثل ما وراء الأرقام).
// ٢) تبويب Events: أي فعالية فيها شيت مسجلين (responses) تنضاف تلقائيًا — تأكيد بدون صورة.
// والفعالية اللي تنحذف من Events تبقى محفوظة (منتهية) عشان الموارد يرجعون لها.
const csvOf = async (gid) => {
  const res = await fetch(`https://docs.google.com/spreadsheets/d/${EVENTS_SHEET}/export?format=csv&gid=${gid}&t=${Date.now()}`);
  if (!res.ok) throw new Error("sheet " + res.status);
  return parseCSV(await res.text());
};
const slugOf = (name) => "e" + crypto.createHash("md5").update(String(name).trim()).digest("hex").slice(0, 8);
const normName = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/\s+/g, " ").trim();

let cache = { at: 0, list: null };
async function loadEvents() {
  if (cache.list && Date.now() - cache.at < 30e3) return cache.list;
  let list = [];
  let auto = [];
  try {
    const rows = await csvOf(CONFIG_GID);
    const header = (rows[0] || []).map((h) => h.trim());
    const col = (re) => header.findIndex((h) => re.test(h));
    const c = {
      name: col(/^الفعالية|^الاسم/), slug: col(/الرمز/), status: col(/الحالة/), responses: col(/شيت/),
      when: col(/الموعد|التاريخ/), place: col(/المكان/), partnerLink: col(/رابط جهة/), partner: col(/^جهة/),
      photo: col(/صورة/), group: col(/قروب/),
    };
    const cell = (r, i) => (i >= 0 ? String(r[i] || "").trim() : "");
    list = rows.slice(1).map((r) => {
      const name = cell(r, c.name);
      if (!name) return null;
      let slug = cell(r, c.slug).toLowerCase();
      if (!/^[a-z0-9-]{1,40}$/.test(slug)) slug = slugOf(name);
      const partnerLink = cell(r, c.partnerLink);
      const when = cell(r, c.when);
      return {
        slug, name, status: statusOf(cell(r, c.status)),
        responsesSheetId: sheetIdOf(cell(r, c.responses)),
        when, place: cell(r, c.place), date: slug === LEGACY ? Date.UTC(2026, 10, 15) : parseDate(when),
        partner: cell(r, c.partner), partnerLink,
        photo: !!partnerLink && !/^(لا|no)$/i.test(cell(r, c.photo)),
        groupLink: cell(r, c.group),
      };
    }).filter((e) => e && e.responsesSheetId);
  } catch (e) {
    list = (cache.list || []).filter((x) => !x.auto);
  }
  if (!list.some((e) => e.slug === LEGACY)) list.push(Object.assign({ date: Date.UTC(2026, 10, 15) }, LEGACY_EVENT));

  // الفعاليات من تبويب Events.
  const registry = getStore("events-registry");
  try {
    const rows = await csvOf("0");
    const header = (rows[0] || []).map((h) => h.trim().toLowerCase());
    const col = (n) => header.indexOf(n);
    const cell = (r, n) => (col(n) >= 0 ? String(r[col(n)] || "").trim() : "");
    const known = new Set(list.map((e) => normName(e.name)));
    const today = todayUTC();
    for (const r of rows.slice(1)) {
      const name = cell(r, "name");
      const responsesSheetId = sheetIdOf(cell(r, "responses"));
      if (!name || !responsesSheetId || known.has(normName(name))) continue;
      const raw = cell(r, "status");
      if (/مخفي|hidden/i.test(raw)) continue;
      const date = parseDate(cell(r, "date"));
      const past = date !== null && date < today;
      const ev = {
        slug: slugOf(name), name, auto: true,
        // التأكيد مفتوح لين يعدّي يوم الفعالية (إلا لو مؤجلة).
        status: /مؤجل/.test(raw) ? "closed" : past ? "ended" : "open",
        responsesSheetId, date,
        when: date !== null ? arabicDay(date) : cell(r, "date"),
        place: cell(r, "location").replace(/📍/g, "").replace(/\s+/g, " ").trim(),
        partner: "", partnerLink: "", photo: false,
        groupLink: cell(r, "whatsapp"),
      };
      auto.push(ev);
    }
    // نحفظ آخر نسخة من كل فعالية (عشان تبقى بعد ما تنحذف من الشيت).
    await Promise.all(auto.map(async (ev) => {
      const old = await registry.get(ev.slug, { type: "json" });
      const { status, ...data } = ev;
      if (!old || JSON.stringify(old.data) !== JSON.stringify(data)) await registry.setJSON(ev.slug, { data, savedAt: Date.now() });
    }));
  } catch (e) { /* نكمل بالمحفوظ */ }
  try {
    const present = new Set(auto.map((e) => e.slug).concat(list.map((e) => e.slug)));
    const { blobs } = await registry.list();
    const saved = await Promise.all(blobs.filter(({ key }) => !present.has(key)).map(({ key }) => registry.get(key, { type: "json" })));
    // فعالية انغيّر اسمها بالشيت = نفس شيت الردود، فما نكررها كفعالية منتهية.
    const liveSheets = new Set(auto.map((e) => e.responsesSheetId).filter(Boolean));
    saved.filter((x) => x && !liveSheets.has(x.data && x.data.responsesSheetId))
      .forEach(({ data }) => auto.push(Object.assign({}, data, { status: "ended" })));
  } catch (e) { /* */ }

  // بالترتيب: الأقدم أول (ما وراء الأرقام ← الفعالية الجاية ← اللي بعدها).
  list = list.concat(auto).sort((a, b) => (a.date || 9e15) - (b.date || 9e15));
  cache = { at: Date.now(), list };
  return list;
}

// مخازن كل فعالية — "ما وراء الأرقام" باقية على المخازن القديمة.
function storesOf(slug) {
  const sfx = slug === LEGACY ? "" : "-" + slug;
  return {
    conf: getStore("confirmations" + sfx),
    proofs: getStore("confirmation-proofs" + sfx),
    log: getStore("email-reminders" + sfx),
  };
}

const publicEvent = (e) => ({ slug: e.slug, name: e.name, when: e.when, place: e.place, partner: e.partner, photo: e.photo, group: !!e.groupLink, status: e.status, date: e.date || null });

/* ---------- المسجلين ---------- */
async function registrants(ev) {
  const res = await fetch(`https://docs.google.com/spreadsheets/d/${ev.responsesSheetId}/export?format=csv&t=${Date.now()}`);
  if (!res.ok) throw new Error("sheet " + res.status);
  const rows = parseCSV(await res.text());
  const header = (rows[0] || []).map((h) => h.trim());
  const col = (re) => header.findIndex((h) => re.test(h));
  const emailCol = col(/بريد|ايميل|إيميل|email/i);
  const nameCol = col(/اسم/);
  const phoneCol = col(/جوال|هاتف|رقم/);
  const majorCol = col(/تخصص/);
  const timeCol = col(/طابع|timestamp/i);
  if (emailCol < 0) throw new Error("no email column");
  const cell = (r, c) => (c >= 0 ? String(r[c] || "").trim() : "");
  return rows.slice(1).filter((r) => r.some((v) => String(v).trim())).map((r, i) => ({
    row: i + 2, name: cell(r, nameCol), email: cell(r, emailCol), phone: cell(r, phoneCol),
    major: cell(r, majorCol), registeredAt: cell(r, timeCol),
  }));
}

async function findRegistrant(ev, email) {
  const list = await registrants(ev);
  // آخر تسجيل بنفس الإيميل هو المعتمد.
  for (let i = list.length - 1; i >= 0; i--) {
    if (normEmail(list[i].email) === email) return { name: list[i].name, phone: list[i].phone };
  }
  return null;
}

async function allRecords(store) {
  const { blobs } = await store.list();
  return (await Promise.all(blobs.map(({ key }) => store.get(key, { type: "json" })))).filter(Boolean);
}

async function reminderLog(store) {
  const { blobs } = await store.list();
  const out = {};
  await Promise.all(blobs.map(async ({ key }) => { out[key] = await store.get(key, { type: "json" }); }));
  return out;
}

// حالة المراجعة: الفعاليات اللي ما تحتاج صورة، أي تأكيد = مقبول.
function reviewOf(ev, r) {
  if (!ev.photo) return "approved";
  return r.partnerAt && r.proofId ? (r.review || "pending") : "no_photo";
}

const escHTML = (t) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// إيميل بهوية النادي: شعار، بطاقة الفعالية، وزر كبير لأي رابط تأكيد. (جداول + ستايل داخلي عشان يشتغل بكل برامج البريد)
// إلغاء الاشتراك بضغطة (List-Unsubscribe): يحسّن وصول الإيميل للوارد بدل السبام.
const UNSUB_SECRET = () => process.env.MEMBER_SECRET || crypto.createHash("sha256").update("acc-unsub|" + (process.env.ADMIN_PUSH_PASSWORD || "acc-club")).digest("hex");
const unsubToken = (email) => {
  const e = normEmail(email);
  return Buffer.from(e).toString("base64url") + "." + crypto.createHmac("sha256", UNSUB_SECRET()).update(e).digest("hex").slice(0, 16);
};
const unsubEmail = (tok) => {
  const [b, sig] = String(tok || "").split(".");
  if (!b || !sig) return null;
  let e; try { e = normEmail(Buffer.from(b, "base64url").toString("utf8")); } catch (x) { return null; }
  return crypto.createHmac("sha256", UNSUB_SECRET()).update(e).digest("hex").slice(0, 16) === sig ? e : null;
};
const UNSUB_URL = (email) => "https://accclubimamu.com/.netlify/functions/confirm?unsub=" + unsubToken(email);

function emailHTML(text, ev, unsub) {
  const SITE = "https://accclubimamu.com";
  const btn = (url, label) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:22px auto"><tr><td bgcolor="#000878" style="border-radius:14px;background:#000878">
    <a href="${url}" style="display:inline-block;padding:15px 34px;font-family:Tahoma,Arial,sans-serif;font-size:17px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:14px">${label}</a></td></tr></table>`;
  const lines = String(text).split("\n");
  const sig = [];
  // التوقيع (آخر سطرين) نطلعه بالذيل بدل النص.
  while (lines.length && /الموارد البشرية|جامعة الإمام|^\s*$/.test(lines[lines.length - 1])) sig.unshift(lines.pop());
  let html = "";
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { html += '<div style="height:12px;line-height:12px">&nbsp;</div>'; continue; }
    if (/^https:\/\/\S+$/.test(line)) {
      const label = /confirm/.test(line) ? "تأكيد الحضور" : /chat\.whatsapp/.test(line) ? "الانضمام لقروب الواتساب" : /maps/.test(line) ? "موقع الفعالية" : "فتح الرابط";
      html += btn(escHTML(line), label);
      continue;
    }
    const safe = escHTML(line).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1b2bb8;font-weight:bold">$1</a>');
    const big = /^مرحبًا/.test(line);
    html += `<p style="margin:0 0 6px;font-family:Tahoma,Arial,sans-serif;font-size:${big ? 18 : 15.5}px;line-height:1.9;color:${big ? "#000878" : "#2b2f55"};${big ? "font-weight:bold" : ""}">${safe}</p>`;
  }
  const info = ev ? [ev.when, ev.place].filter(Boolean).map(escHTML) : [];
  const card = ev ? `<tr><td style="padding:0 28px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f2f5ff;border-radius:16px;border-right:4px solid #6ccff6"><tr><td style="padding:16px 18px;font-family:Tahoma,Arial,sans-serif;text-align:right">
        <div style="font-size:12px;color:#6a6f97;font-weight:bold">الفعالية</div>
        <div style="font-size:18px;color:#000878;font-weight:bold;margin-top:2px">${escHTML(ev.name)}</div>
        ${info.length ? `<div style="font-size:13.5px;color:#4a4e78;margin-top:6px">${info.join(" &nbsp;·&nbsp; ")}</div>` : ""}
      </td></tr></table></td></tr>` : "";
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:#eef1f8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef1f8" style="background:#eef1f8"><tr><td align="center" style="padding:24px 12px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="rtl" style="max-width:560px;background:#ffffff;border-radius:22px;overflow:hidden;text-align:right">
    <tr><td bgcolor="#000878" style="background:#000878;background-image:linear-gradient(160deg,#1a2cc4,#000878 60%,#02063a);padding:26px 28px 22px;text-align:right">
      <img src="${SITE}/assets/email/logo-white.png" width="150" height="53" alt="نادي المحاسبة" style="display:block;border:0;width:150px;height:auto">
      <div style="font-family:Tahoma,Arial,sans-serif;color:#9be0ff;font-size:13px;font-weight:bold;margin-top:14px">الموارد البشرية · نادي المحاسبة</div>
    </td></tr>
    <tr><td style="height:22px;line-height:22px">&nbsp;</td></tr>
    ${card}
    <tr><td style="padding:22px 28px 8px;text-align:right">${html}</td></tr>
    <tr><td style="padding:8px 28px 26px"><div style="border-top:1px solid #e6e9f4;padding-top:16px;font-family:Tahoma,Arial,sans-serif;font-size:13px;line-height:1.8;color:#6a6f97;text-align:right">
      ${sig.filter((x) => x.trim()).map(escHTML).join("<br>") || "الموارد البشرية — نادي المحاسبة<br>جامعة الإمام محمد بن سعود الإسلامية"}
      <br><a href="${SITE}" style="color:#1b2bb8;text-decoration:none;font-weight:bold">accclubimamu.com</a>
    </div></td></tr>
  </table>
  <div style="font-family:Tahoma,Arial,sans-serif;font-size:11.5px;color:#9a9fbd;margin-top:14px">وصلك هذا الإيميل لأنك سجّلت في فعالية لنادي المحاسبة.${unsub ? ` <a href="${unsub}" style="color:#9a9fbd">إيقاف رسائل النادي</a>` : ""}</div>
</td></tr></table></body></html>`;
}

function json(statusCode, body) {
  return { statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: JSON.stringify(body) };
}

exports.handler = async (event) => {
  connectLambda(event);
  const events = await loadEvents();
  const bySlug = (s) => events.find((e) => e.slug === String(s || "").trim().toLowerCase());

  {
    const uq = (event.queryStringParameters || {}).unsub;
    if (uq) {
      const e = unsubEmail(uq);
      if (e) await getStore("email-unsub").set(keyOf(e), String(Date.now()));
      if (event.httpMethod === "POST") return { statusCode: 200, body: "ok" };
      const msg = e ? "تم إيقاف رسائل نادي المحاسبة لهذا الإيميل." : "الرابط غير صحيح.";
      return { statusCode: 200, headers: { "Content-Type": "text/html; charset=utf-8" },
        body: `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>نادي المحاسبة</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#eef1f8;font-family:Tahoma,Arial,sans-serif"><div style="background:#fff;border-radius:20px;padding:32px 26px;max-width:380px;text-align:center;color:#000878"><h2 style="margin:10px 0">${msg}</h2><p style="color:#6a6f97;line-height:1.8">لو تبي ترجع توصلك رسائل الفعاليات تواصل معنا: hracc.imamu@gmail.com</p></div></body></html>` };
    }
  }

  if (event.httpMethod === "GET") {
    const qs = event.queryStringParameters || {};
    // للشيت (IMPORTDATA): الإيميل، الحالة، رابط الصورة.
    if (qs.feed) {
      const ev = bySlug(qs.e) || bySlug(LEGACY);
      const records = await allRecords(storesOf(ev.slug).conf);
      const base = "https://" + (event.headers.host || "accclubimamu.com") + "/.netlify/functions/confirm?proof=";
      const label = (r) => {
        const s = reviewOf(ev, r);
        return !ev.photo ? "مؤكد" : s === "approved" ? "مقبول" : s === "rejected" ? "مرفوض" : s === "pending" ? "بانتظار المراجعة" : "أكّد بدون صورة";
      };
      const csv = records.map((r) => [r.email, label(r), r.partnerAt && r.proofId ? base + r.proofId : ""].join(",")).join("\n") || "none@none,غير مؤكد,";
      return { statusCode: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store" }, body: csv };
    }
    if (qs.proof && /^[a-z0-9]{16,40}$/.test(qs.proof)) {
      const ref = await getStore("confirmation-proof-ids").get(qs.proof);
      if (!ref) return { statusCode: 404, body: "" };
      const [slug, key] = ref.includes("|") ? ref.split("|") : [LEGACY, ref];
      const image = await storesOf(slug).proofs.get(key);
      const m = image && image.match(/^data:(image\/[a-z]+);base64,(.+)$/);
      if (!m) return { statusCode: 404, body: "" };
      return { statusCode: 200, headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=3600" }, body: m[2], isBase64Encoded: true };
    }
    return { statusCode: 404, body: "" };
  }

  if (event.httpMethod !== "POST") return json(405, { error: "method" });
  let body = {};
  try {
    body = JSON.parse((event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body) || "{}");
  } catch (e) { return json(400, { error: "bad json" }); }

  const action = body.action;
  // كلمة مرور الموارد (بصمتها بس) أو REVIEW_PASSWORD أو كلمة الأدمن، مع تجاهل المسافات.
  const isReviewer = () => {
    const given = String(body.password || "").trim();
    if (!given) return false;
    const hash = crypto.createHash("sha256").update(given).digest("hex");
    if (hash === "3f3f87010a960eed02a37345d4e8cc61c841db4d0fbb93cdca59aa8e118f2951") return true;
    return [process.env.REVIEW_PASSWORD, process.env.ADMIN_PUSH_PASSWORD]
      .some((pw) => pw && String(pw).trim() === given);
  };

  /* ---------- للطلاب ---------- */
  if (action === "events") {
    return json(200, { events: events.filter((e) => e.status === "open").map(publicEvent) });
  }

  /* ---------- للموارد ---------- */
  if (action && action.startsWith("hr-") || ["review-list", "review-set", "send-email", "remove", "preview-email"].includes(action)) {
    if (!isReviewer()) return json(401, { error: "كلمة المرور غير صحيحة" });
  }

  if (action === "hr-events") {
    return json(200, { events: events.filter((e) => e.status !== "hidden").map(publicEvent) });
  }

  // الفعالية المطلوبة (لو ما انحددت = ما وراء الأرقام، عشان الروابط القديمة).
  const ev = bySlug(body.event) || (body.event ? null : bySlug(LEGACY));

  if (action === "review-list" || action === "hr-list") {
    if (!ev) return json(404, { error: "no_event" });
    const { conf, log } = storesOf(ev.slug);
    let regs = null;
    if (action === "hr-list") {
      try { regs = await registrants(ev); } catch (e) { return json(502, { error: "sheet_unavailable" }); }
    }
    const records = await allRecords(conf);
    const base = "/.netlify/functions/confirm?proof=";
    records.sort((a, b) => (b.partnerAt || b.confirmedAt || 0) - (a.partnerAt || a.confirmedAt || 0));
    return json(200, {
      event: publicEvent(ev),
      items: records.map((r) => ({
        name: r.name, email: r.email, phone: r.phone,
        confirmedAt: r.confirmedAt, proofAt: r.partnerAt || null,
        image: r.partnerAt && r.proofId ? base + r.proofId : null,
        review: reviewOf(ev, r),
        note: r.reviewNote || "", reviewedAt: r.reviewedAt || null,
      })),
      registrants: regs || undefined,
      emailEnabled: !!process.env.RESEND_API_KEY || mailer.ready(),
      reminders: regs ? await reminderLog(log) : undefined,
    });
  }

  // معاينة الإيميل بصفحة الموارد قبل الإرسال.
  if (action === "preview-email") {
    if (!ev) return json(404, { error: "no_event" });
    return json(200, { html: emailHTML(String(body.text || "").slice(0, 5000), ev) });
  }

  if (action === "send-email") {
    if (!ev) return json(404, { error: "no_event" });
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey && !mailer.ready()) return json(400, { error: "email_not_configured" });
    const messages = Array.isArray(body.messages) ? body.messages.slice(0, 100) : [];
    if (!messages.length) return json(400, { error: "no messages" });
    const { conf, log } = storesOf(ev.slug);
    // نرسل بس للمسجلين بالفعالية واللي أكّدوا (عشان ما تنستخدم للإرسال لأي أحد).
    let allowed;
    try { allowed = new Set((await registrants(ev)).map((r) => normEmail(r.email))); } catch (e) { return json(502, { error: "sheet_unavailable" }); }
    (await conf.list()).blobs.forEach(({ key }) => allowed.add(normEmail(key)));
    const unsubStore = getStore("email-unsub");
    const off = new Set((await Promise.all(messages.map(async (m) => ((await unsubStore.get(keyOf(m.to))) ? normEmail(m.to) : null)))).filter(Boolean));
    const valid = messages.filter((m) => allowed.has(normEmail(m.to)) && !off.has(normEmail(m.to)) && String(m.text || "").trim());
    if (!valid.length) return json(400, { error: "no valid recipients" });
    // من Gmail الموارد (لو مضبوط): إيميل عادي بسيط يوصل الوارد الرئيسي، رسالة لكل شخص، بدون حد Resend
    if (mailer.ready()) {
      const sentTo = [], at = Date.now();
      let failed = "";
      for (const m of valid.slice(0, 8)) {
        const text = String(m.text).slice(0, 5000);
        const html = `<div dir="rtl" style="text-align:right">${escHTML(text).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>")}</div>`;
        const r = await mailer.send({ to: normEmail(m.to), subject: String(m.subject || "نادي المحاسبة").slice(0, 150), text, html, plain: true, fromName: "نادي المحاسبة" });
        if (r.ok) { sentTo.push(normEmail(m.to)); await log.setJSON(keyOf(m.to), { at, kind: String(m.kind || "") }); }
        else { failed = r.limit ? "وصلنا حد Gmail اليومي" : (r.error || "send_failed"); if (r.limit) break; }
      }
      const limited = valid.length - sentTo.length;
      if (!sentTo.length) return json(502, { error: "send_failed", detail: failed });
      return json(200, { ok: true, sent: sentTo.length, skipped: messages.length - valid.length, unsubscribed: off.size, limited: failed && limited ? limited : 0, sentTo, via: "gmail" });
    }
    // الحد اليومي المشترك (مع احتياطي لرموز التحقق)
    const room = await quota.available("bulk");
    if (room < 1) return json(429, { error: "quota", detail: quota.QUOTA_MSG, sent: 0, limited: valid.length });
    const limited = Math.max(0, valid.length - room);
    valid.splice(room);
    const from = process.env.EMAIL_FROM || "الموارد البشرية - نادي المحاسبة <hr@accclubimamu.com>";
    const replyTo = process.env.EMAIL_REPLY_TO || "hracc.imamu@gmail.com";
    const payload = valid.map((m) => ({
      from, to: [normEmail(m.to)], reply_to: replyTo,
      subject: String(m.subject || "نادي المحاسبة").slice(0, 150),
      text: String(m.text).slice(0, 5000) + "\n\nلإيقاف رسائل النادي: " + UNSUB_URL(m.to),
      html: emailHTML(String(m.text).slice(0, 5000), ev, UNSUB_URL(m.to)),
      headers: {
        "List-Unsubscribe": `<${UNSUB_URL(m.to)}>, <mailto:${replyTo}?subject=unsubscribe>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }));
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST", headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (quota.isQuotaError(res.status, out)) { await quota.block(out.message); return json(429, { error: "quota", detail: quota.QUOTA_MSG, sent: 0, limited: valid.length + limited }); }
      return json(502, { error: "send_failed", detail: out.message || out.name || res.status });
    }
    await quota.record(valid.length);
    const at = Date.now();
    await Promise.all(valid.map((m) => log.setJSON(keyOf(m.to), { at, kind: String(m.kind || "") })));
    return json(200, { ok: true, sent: valid.length, skipped: messages.length - valid.length - limited, unsubscribed: off.size, limited, sentTo: valid.map((m) => normEmail(m.to)) });
  }

  if (action === "review-set") {
    if (!ev) return json(404, { error: "no_event" });
    const { conf } = storesOf(ev.slug);
    const k = keyOf(body.email);
    const rec = await conf.get(k, { type: "json" });
    if (!rec) return json(404, { error: "not_found" });
    if (!["approved", "rejected", "pending"].includes(body.decision)) return json(400, { error: "bad decision" });
    rec.review = body.decision;
    rec.reviewNote = String(body.note || "").slice(0, 200);
    rec.reviewedAt = Date.now();
    await conf.setJSON(k, rec);
    return json(200, { ok: true });
  }

  // (للموارد) حذف تأكيد — مثل تسجيل تجريبي أو بالغلط.
  if (action === "remove") {
    if (!ev) return json(404, { error: "no_event" });
    const { conf, proofs } = storesOf(ev.slug);
    const k = keyOf(body.email);
    if (!(await conf.get(k))) return json(404, { error: "not_found" });
    await conf.delete(k);
    try { await proofs.delete(k); } catch (e) { /* */ }
    return json(200, { ok: true });
  }

  // (للأدمن من صفحة الإشعارات) ملف CSV بالتأكيدات.
  if (action === "export") {
    if (!process.env.ADMIN_PUSH_PASSWORD || body.password !== process.env.ADMIN_PUSH_PASSWORD) {
      return json(401, { error: "كلمة المرور غير صحيحة" });
    }
    if (!ev) return json(404, { error: "no_event" });
    const records = await allRecords(storesOf(ev.slug).conf);
    const esc = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
    const fmt = (t) => (t ? new Date(t + 3 * 3600e3).toISOString().replace("T", " ").slice(0, 16) : "");
    const label = { approved: "مقبول", rejected: "مرفوض", pending: "بانتظار المراجعة", no_photo: "بدون صورة" };
    const lines = [["الاسم", "البريد", "الجوال", "وقت تأكيد الحضور", "وقت رفع الصورة", "الحالة"].map(esc).join(",")];
    records.sort((a, b) => a.confirmedAt - b.confirmedAt).forEach((r) => {
      lines.push([r.name, r.email, r.phone, fmt(r.confirmedAt), fmt(r.partnerAt), label[reviewOf(ev, r)]].map(esc).join(","));
    });
    return json(200, { csv: "﻿" + lines.join("\n"), count: records.length });
  }

  /* ---------- تأكيد الطالب ---------- */
  if (action === "check" || action === "partner") {
    // بدون فعالية محددة: لو فيه وحدة مفتوحة بس نستخدمها.
    let target = body.event ? bySlug(body.event) : null;
    if (!body.event) {
      const open = events.filter((e) => e.status === "open");
      if (open.length === 1) target = open[0];
      else return json(400, { error: open.length ? "choose_event" : "no_open_event" });
    }
    if (!target || target.status === "hidden") return json(404, { error: "no_event" });

    const email = normEmail(body.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "invalid_email" });
    const key = keyOf(email);
    const { conf, proofs } = storesOf(target.slug);
    const existing = (await conf.get(key, { type: "json" })) || null;
    const isOpen = target.status === "open";

    const reply = (record) => {
      const rejected = target.photo && record.review === "rejected";
      const done = !target.photo || (!!record.partnerAt && !rejected);
      return {
        ok: true, event: publicEvent(target),
        firstName: (record.name || "").split(/\s+/)[0] || "",
        partnerLink: target.photo ? target.partnerLink : null,
        partnerDone: done, rejected,
        rejectNote: rejected ? (record.reviewNote || "") : "",
        groupLink: done ? (target.groupLink || null) : null,
      };
    };

    if (action === "check") {
      // بعد ما يقفل التأكيد: اللي أكّد قبل يقدر يرجع يشوف حالته، والجديد لا.
      if (!existing && !isOpen) return json(403, { error: "closed", event: publicEvent(target) });
      if (existing) return json(200, reply(existing));
      let found;
      try { found = await findRegistrant(target, email); } catch (e) { return json(502, { error: "sheet_unavailable" }); }
      if (!found) return json(404, { error: "not_registered", event: publicEvent(target) });
      const record = { email, name: found.name, phone: found.phone, confirmedAt: Date.now(), partnerAt: null };
      await conf.setJSON(key, record);
      return json(200, reply(record));
    }

    // partner: رفع صورة الإثبات.
    if (!existing) return json(404, { error: "not_confirmed" });
    if (!isOpen) return json(403, { error: "closed" });
    if (!target.photo) return json(200, reply(existing));
    const image = String(body.image || "");
    if (!/^data:image\/(jpeg|png|webp|heic|heif|gif);base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 5.5e6) {
      return json(400, { error: "invalid_image" });
    }
    await proofs.set(key, image);
    // معرّف عشوائي للصورة (يستخدمه الشيت لعرضها) بدل الإيميل.
    if (!existing.proofId) {
      existing.proofId = crypto.randomBytes(12).toString("hex");
      await getStore("confirmation-proof-ids").set(existing.proofId, target.slug === LEGACY ? key : `${target.slug}|${key}`);
    }
    existing.partnerAt = Date.now();
    existing.review = "pending";
    existing.reviewNote = "";
    await conf.setJSON(key, existing);
    return json(200, reply(existing));
  }

  return json(400, { error: "unknown action" });
};
