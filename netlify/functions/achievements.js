// حصر مشاركات الطلاب في المسابقات والهاكثونات.
// التسجيل من صفحة /achievements، والتخزين في Netlify Blobs (على الخادم، غير متاح للعامة).
// نسخة في Google Sheets عبر =IMPORTDATA(رابط CSV سري) — بدون مفاتيح ولا Apps Script.
const crypto = require("crypto");
const { getStore, connectLambda } = require("@netlify/blobs");

const json = (s, b) => ({ statusCode: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, body: JSON.stringify(b) });
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest("hex");
const SECRET = () => process.env.ACHIEVE_SECRET || process.env.BAWADER_SECRET || process.env.MEMBER_SECRET || sha("achieve|" + (process.env.ADMIN_PUSH_PASSWORD || "acc-club"));
const csvToken = () => crypto.createHmac("sha256", SECRET()).update("achieve-csv-v1").digest("hex").slice(0, 32);
const csvOk = (t) => { const w = csvToken(), g = String(t || ""); return g.length === w.length && crypto.timingSafeEqual(Buffer.from(g), Buffer.from(w)); };
const HR_HASH = "3f3f87010a960eed02a37345d4e8cc61c841db4d0fbb93cdca59aa8e118f2951";
const isAdmin = (p) => { const g = String(p || "").trim(); return !!g && (sha(g) === HR_HASH || [process.env.ADMIN_PUSH_PASSWORD].some((x) => x && String(x).trim() === g)); };

const AR = "٠١٢٣٤٥٦٧٨٩", FA = "۰۱۲۳۴۵۶۷۸۹";
const digits = (s) => String(s || "").replace(/[٠-٩]/g, (d) => AR.indexOf(d)).replace(/[۰-۹]/g, (d) => FA.indexOf(d));
const clean = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f‎‏‪-‮]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const PLACE = ["داخلية", "خارجية"], MODE = ["فردية", "جماعية"];
const riyadh = (t) => t ? new Date(t + 3 * 3600e3).toISOString().slice(0, 16).replace("T", " ") : "";
const store = () => getStore("achievements");

function validate(b) {
  const r = {
    name: clean(b.name, 80), college: clean(b.college, 80), nid: digits(b.nid).replace(/\D/g, ""),
    place: clean(b.place, 10), mode: clean(b.mode, 10), competition: clean(b.competition, 120), rank: clean(b.rank, 160),
  };
  const err = {};
  if (r.name.split(" ").filter(Boolean).length < 3) err.name = "اكتب الاسم الثلاثي";
  if (r.college.length < 2) err.college = "اكتب الكلية";
  if (!/^[12]\d{9}$/.test(r.nid)) err.nid = "السجل المدني ١٠ أرقام ويبدأ بـ ١ أو ٢";
  if (!PLACE.includes(r.place)) err.place = "اختر داخلية أو خارجية";
  if (!MODE.includes(r.mode)) err.mode = "اختر فردية أو جماعية";
  if (r.competition.length < 2) err.competition = "اكتب اسم المسابقة أو الهاكثون";
  if (r.rank.length < 1) err.rank = "اكتب المركز، أو «لا يوجد»";
  return { r, err };
}

function toCSV(rows) {
  const cell = (v) => { let x = String(v == null ? "" : v); if (/^[=+\-@]/.test(x)) x = "'" + x; return '"' + x.replace(/"/g, '""') + '"'; };
  const head = ["التاريخ والوقت (الرياض)", "اسم الطالب الثلاثي", "الكلية", "السجل المدني", "نوع المشاركة", "فردية / جماعية", "اسم المسابقة / الهاكثون", "المراكز المحققة"];
  // السجل المدني يتخزن بالشيت كنص (عشان ما يتحول لرقم علمي)
  return [head.map(cell).join(",")].concat(rows.map((x) => [riyadh(x.at), x.name, x.college, x.nid, x.place, x.mode, x.competition, x.rank].map(cell).join(","))).join("\n");
}

async function listAll() {
  const s = store();
  const { blobs } = await s.list({ prefix: "e/" });
  const rows = (await Promise.all(blobs.map((b) => s.get(b.key, { type: "json" })))).filter(Boolean);
  return rows.sort((a, b) => a.at - b.at);
}

exports.handler = async (event) => {
  connectLambda(event);
  const qs = event.queryStringParameters || {};
  if (event.httpMethod === "GET" && qs.csv) {
    if (!csvOk(qs.csv)) return json(404, { error: "not_found" });
    return { statusCode: 200, headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" }, body: toCSV(await listAll()) };
  }
  if (event.httpMethod !== "POST") return json(405, { error: "method" });
  let b; try { b = JSON.parse(event.body || "{}"); } catch (e) { return json(400, { error: "bad_json" }); }

  if (b.action === "sheet-link") {
    if (!isAdmin(b.password)) return json(401, { error: "unauthorized" });
    return json(200, { url: "https://accclubimamu.com/.netlify/functions/achievements?csv=" + csvToken() });
  }

  if (b.action !== "submit") return json(400, { error: "unknown_action" });
  if (b.website) return json(200, { ok: true }); // فخ السبام (حقل مخفي)
  const { r, err } = validate(b);
  if (Object.keys(err).length) return json(400, { error: "invalid", fields: err });

  // نفس الطالب ونفس المسابقة = تحديث بدل تكرار
  const id = sha("a|" + r.nid + "|" + r.competition.toLowerCase()).slice(0, 32);
  const s = store();
  const old = await s.get("e/" + id, { type: "json" });
  await s.setJSON("e/" + id, Object.assign(r, { at: old ? old.at : Date.now(), updated: old ? Date.now() : 0 }));
  return json(200, { ok: true, updated: !!old });
};

exports._test = { validate, toCSV, csvToken, digits };
