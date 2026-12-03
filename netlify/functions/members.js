// بطاقات العضوية: البيانات من «قاعدة بيانات الترم» (تبويب لوحة الادارة).
//  GET  ?t=رمز            : بيانات العضو للصفحة اللي تفتح من الـQR (بدون إيميل أو جوال).
//  GET  ?pass=رمز         : بطاقة Apple Wallet (.pkpass) — يحتاج شهادات التوقيع في Netlify.
//  POST list / send / set-active : للموارد بكلمة المرور.
// الرمز = رقم العضوية + توقيع سري، عشان ما أحد يقدر يخمّن بطاقة غيره.
// المفتاح الخاص للتوقيع: متغير PASS_KEY_PEM_B64 في Netlify (أو ملف مرفوع من /hr-members).
const crypto = require("crypto");
const quota = require("../lib/email-quota");
const { getStore, connectLambda } = require("@netlify/blobs");

const SHEET = "1rsmJRtDDdZHWwssFYTG6wmKiOSdVw0irFXE8i3gjC90";
const GID = "1724281511";
const SITE = "https://accclubimamu.com";
const LEADER = /رئيس|نائب|مستشار|قائد/;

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
const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();

let cache = { at: 0, list: null };
async function loadMembers() {
  if (cache.list && Date.now() - cache.at < 60e3) return cache.list;
  const res = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET}/export?format=csv&gid=${GID}&t=${Date.now()}`);
  if (!res.ok) throw new Error("sheet " + res.status);
  const rows = parseCSV(await res.text());
  // الأعمدة من صف العناوين.
  const hi = rows.findIndex((r) => r.some((c) => /الاسم الثلاثي بالعربي|الأسم الثلاثي بالعربي/.test(c)));
  const h = (rows[hi] || []).map(clean);
  const col = (re, d) => { const i = h.findIndex((x) => re.test(x)); return i >= 0 ? i : d; };
  const C = { name: col(/بالعربي/, 1), en: col(/بالانجليزي|بالإنجليزي/, 2), id: col(/الرقم الجامعي/, 4), role: col(/دورك/, 6), email: col(/الايميل|الإيميل|البريد/, 7), no: col(/رقم العضوية/, 11) };
  let dept = "", committee = "";
  const list = [];
  for (const r of rows.slice(hi + 1)) {
    const a = clean(r[0]), b = clean(r[C.name]);
    if (!b) continue;
    const no = clean(r[C.no]);
    // صف عنوان قسم (إدارة أو لجنة): ما له رقم عضوية. (بعض العناوين فيها رقم بالعمود الأول، فما نعتمد عليه.)
    if (!/^\d{3,6}$/.test(no)) {
      if (/^لجنة/.test(b)) committee = b;
      else if (/^(إدارة|ادارة|الإدارة)/.test(b)) { dept = b.replace(/^ادارة/, "إدارة"); committee = ""; }
      continue;
    }
    const role = clean(r[C.role]);
    // لو المنصب نفسه يذكر لجنة (مثل «قائد لجنة الحلول التقنية») فهي الأصح.
    const fromRole = (role.match(/لجنة [^،,()]+/) || [])[0];
    list.push({
      no, name: b, nameEn: clean(r[C.en]), email: clean(r[C.email]).toLowerCase(),
      dept, committee: fromRole ? clean(fromRole) : committee, role, leader: LEADER.test(role),
    });
  }
  // أسماء خاصة على البطاقة فقط (الشيت يبقى بالاسم الأصلي).
  const CARD_NAMES = { "4202": "الملكة نجلاء العنزان" };
  list.forEach((m) => { if (CARD_NAMES[m.no]) m.name = CARD_NAMES[m.no]; });
  // عضو تجريبي لمراجعة Apple (ما يطلع بلوحة الموارد ولا ينرسل له إيميل).
  list.push({ no: "900001", name: "عضو تجريبي", nameEn: "Demo Member", email: "appreview@accclubimamu.com", dept: "إدارة الموارد البشرية", committee: "", role: "عضو", leader: false, demo: true });
  cache = { at: Date.now(), list };
  return list;
}

const SECRET = () => process.env.MEMBER_SECRET
  || crypto.createHash("sha256").update("acc-members|" + (process.env.ADMIN_PUSH_PASSWORD || "")).digest("hex");
const sign = (no) => crypto.createHmac("sha256", SECRET()).update(String(no)).digest("hex").slice(0, 10);
const tokenOf = (no) => `${no}-${sign(no)}`;
function fromToken(t) {
  const m = String(t || "").match(/^(\d{3,6})-([a-f0-9]{10})$/);
  if (!m) return null;
  const a = Buffer.from(sign(m[1])), b = Buffer.from(m[2]);
  return a.length === b.length && crypto.timingSafeEqual(a, b) ? m[1] : null;
}
const line1 = (m) => [m.dept, m.committee].filter(Boolean).join(" - ");
const publicOf = (m, active) => ({ no: m.no, name: m.name, nameEn: m.nameEn, dept: m.dept, committee: m.committee, line1: line1(m), role: m.role, leader: m.leader, active });

function json(statusCode, body) {
  // CORS: تطبيق الآيفون (capacitor://localhost) يقرأ البطاقة.
  return { statusCode, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" }, body: JSON.stringify(body) };
}

/* ---------- Apple Wallet ---------- */
const b64 = (name) => (process.env[name] ? Buffer.from(process.env[name], "base64") : null);
// الشهادات العامة والمعرّفات بالكود، والمفتاح الخاص بس من Netlify.
const CERTS = require("./pass-certs");
const passTypeId = () => process.env.PASS_TYPE_ID || CERTS.passTypeId;
const teamId = () => process.env.PASS_TEAM_ID || CERTS.teamId;
// المفتاح الخاص: من متغير Netlify، أو من الملف اللي ترفعه الإدارة (محفوظ في Blobs).
let uploadedKey = null;
async function loadKey() {
  if (uploadedKey !== null) return;
  try { uploadedKey = (await getStore("wallet-secrets").get("signer-key")) || ""; } catch (e) { uploadedKey = ""; }
}
// يقبل أي اسم معقول للمتغير (PASS_KEY_PEM_B64 أو PASS_PRIVATE_KEY…)، ويتأكد إن قيمته مفتاح فعلًا.
function envKey() {
  const looksKey = (v) => /PRIVATE KEY/.test(v) || /PRIVATE KEY/.test(Buffer.from(v, "base64").toString("utf8"));
  const names = Object.keys(process.env).filter((k) => /PASS|WALLET|PKPASS|SIGN/i.test(k) && /KEY/i.test(k) && !/PHRASE|PASSWORD|_PW/i.test(k));
  names.sort((a, b) => (a === "PASS_KEY_PEM_B64" ? -1 : b === "PASS_KEY_PEM_B64" ? 1 : 0));
  for (const k of names) { const v = String(process.env[k] || "").trim(); if (v && looksKey(v)) return v; }
  return "";
}
const walletEnvNames = () => Object.keys(process.env).filter((k) => /PASS|WALLET|PKPASS|SIGN|CERT|WWDR/i.test(k) && !/^(PATH|PWD)$/.test(k)).sort();
const passphrase = () => process.env.PASS_KEY_PASSPHRASE || Object.keys(process.env).filter((k) => /PASS.*PHRASE|KEY.*PASSWORD/i.test(k)).map((k) => process.env[k])[0] || undefined;
function signerKey() {
  const v = envKey();
  if (v) return /BEGIN/.test(v) ? Buffer.from(v.replace(/\\n/g, "\n")) : Buffer.from(v, "base64");
  return uploadedKey ? Buffer.from(uploadedKey) : null;
}
const passReady = () => !!signerKey();

// يقرأ ملف .p12 أو .pem/.key ويتأكد إن المفتاح يطابق شهادة البطاقة.
function extractKey(fileB64, passphrase) {
  const forge = require("node-forge");
  const raw = Buffer.from(fileB64, "base64");
  let key = null;
  const text = raw.toString("utf8");
  if (/BEGIN (RSA |ENCRYPTED )?PRIVATE KEY/.test(text)) {
    key = /ENCRYPTED/.test(text) ? forge.pki.decryptRsaPrivateKey(text, passphrase || "") : forge.pki.privateKeyFromPem(text);
  } else {
    const p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(raw.toString("binary")), passphrase || "");
    const bags = Object.assign({}, p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag }), p12.getBags({ bagType: forge.pki.oids.keyBag }));
    const all = [].concat(bags[forge.pki.oids.pkcs8ShroudedKeyBag] || [], bags[forge.pki.oids.keyBag] || []);
    key = all.length ? all[0].key : null;
  }
  if (!key) throw new Error("no_key");
  // نقارن بالشهادة اللي فعلًا نوقّع فيها: اللي في Netlify لو موجودة، وإلا اللي بالكود.
  const cert = forge.pki.certificateFromPem((b64("PASS_CERT_PEM_B64") || Buffer.from(CERTS.cert)).toString("utf8"));
  if (cert.publicKey.n.compareTo(key.n) !== 0) throw new Error("key_mismatch");
  return forge.pki.privateKeyToPem(key);
}

async function makePass(m, active) {
  const { PKPass } = require("passkit-generator");
  const A = require("./pass-assets");
  const look = m.leader ? A.dark : A.light;
  const files = {};
  Object.entries(Object.assign({}, A.common, look)).forEach(([k, v]) => { files[k] = Buffer.from(v, "base64"); });
  const url = `${SITE}/m/${tokenOf(m.no)}`;
  files["pass.json"] = Buffer.from(JSON.stringify({
    formatVersion: 1,
    passTypeIdentifier: passTypeId(),
    teamIdentifier: teamId(),
    serialNumber: "acc-member-" + m.no,
    organizationName: "نادي المحاسبة",
    description: "بطاقة عضوية نادي المحاسبة",
    // تصميم Wallet كحلي: شعار النادي مع الكلام فوق يمين، ثم الاسم والمنصب، ثم الإدارة - اللجنة ورقم العضوية، والـQR تحت.
    // الـQR يفتح بطاقة الموقع (/m/…) بالتصميم الكامل.
    backgroundColor: "rgb(1,9,162)",
    foregroundColor: "rgb(255,255,255)",
    labelColor: "rgb(108,207,246)",
    sharingProhibited: true,
    // generic: بدون شريط، فيطلع صفّين منفصلين. شعار النادي مع الكلام صورة (thumbnail) فوق يمين.
    generic: {
      // الصف الأول: الاسم يمين، وجنبه المنصب. (الترتيب يسار ← يمين)
      secondaryFields: [
        { key: "role", label: "المنصب", value: m.role || "عضو" },
        { key: "name", label: "الاسم", value: m.name, textAlignment: "PKTextAlignmentRight" },
      ],
      // الصف الثاني: الإدارة - اللجنة يمين، وجنبها رقم العضوية.
      auxiliaryFields: [
        { key: "no", label: "رقم العضوية", value: m.no },
        { key: "unit", label: "الإدارة - اللجنة", value: line1(m) || "نادي المحاسبة", textAlignment: "PKTextAlignmentRight" },
      ],
      backFields: [
        { key: "status", label: "حالة العضوية", value: active ? "فعّالة" : "غير فعّالة" },
        { key: "nameEn", label: "Name", value: m.nameEn || m.name },
        { key: "term", label: "الفصل", value: "الترم الأول ١٤٤٨هـ" },
        { key: "link", label: "صفحة العضو", value: url },
        { key: "club", label: "نادي المحاسبة", value: "جامعة الإمام محمد بن سعود الإسلامية — accclubimamu.com" },
      ],
    },
    barcodes: [{ format: "PKBarcodeFormatQR", message: url, messageEncoding: "iso-8859-1", altText: "امسح لعرض بطاقة العضو" }],
  }));
  const pass = new PKPass(files, {
    wwdr: b64("PASS_WWDR_PEM_B64") || Buffer.from(CERTS.wwdr),
    signerCert: b64("PASS_CERT_PEM_B64") || Buffer.from(CERTS.cert),
    signerKey: signerKey(),
    signerKeyPassphrase: passphrase(),
  });
  // لغة واحدة للبطاقة (en.lproj) عشان Wallet يعرضها بنفس الترتيب على آيفون عربي وإنجليزي:
  // الاسم يمين، والشعار فوق يمين — بدون ما يقلبها.
  pass.localize("en", { "الاسم": "الاسم" });
  return pass.getAsBuffer();
}

/* ---------- الإيميل ---------- */
const escHTML = (t) => String(t || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function cardEmail(m) {
  const t = tokenOf(m.no);
  const page = `${SITE}/m/${t}`, pass = `${SITE}/.netlify/functions/members?pass=${t}`;
  const text = `مرحبًا ${m.name.split(" ")[0]}،\n\nبطاقة عضويتك في نادي المحاسبة جاهزة.\n\nأضفها إلى Apple Wallet:\n${pass}\n\nأو افتح بطاقتك:\n${page}\n\nالموارد البشرية — نادي المحاسبة\nجامعة الإمام محمد بن سعود الإسلامية`;
  const html = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:520px;margin:auto;color:#121638;text-align:right">
  <div style="background:${m.leader ? "#040ca8" : "#4cb4e4"};border-radius:18px;padding:22px;color:#fff">
    <div style="font-size:13px;opacity:.85">نادي المحاسبة · بطاقة العضوية</div>
    <div style="font-size:24px;font-weight:bold;margin-top:10px">${escHTML(m.name)}</div>
    <div style="font-size:14px;margin-top:6px">${escHTML(line1(m))}</div>
    <div style="font-size:14px;margin-top:2px">${escHTML(m.role)} · رقم العضوية ${escHTML(m.no)}</div>
  </div>
  <p style="font-size:15px;line-height:1.9">مرحبًا ${escHTML(m.name.split(" ")[0])}، بطاقة عضويتك جاهزة. اضغط الزر من جوال آيفون وتنضاف لمحفظتك.</p>
  <p><a href="${pass}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:bold"> أضف إلى Apple Wallet</a></p>
  <p style="font-size:14px">أو افتح بطاقتك من هنا: <a href="${page}" style="color:#000878;font-weight:bold">بطاقتي</a></p>
  <p style="font-size:13px;color:#6a6f97">الموارد البشرية — نادي المحاسبة<br>جامعة الإمام محمد بن سعود الإسلامية</p></div>`;
  return { text, html };
}

exports.handler = async (event) => {
  connectLambda(event);
  await loadKey();
  const status = getStore("members-status"); // الأعضاء الموقوفة عضويتهم
  const isActive = async (no) => !(await status.get(no));

  if (event.httpMethod === "GET") {
    const qs = event.queryStringParameters || {};
    const no = fromToken(qs.t || qs.pass);
    if (!no) return json(404, { error: "not_found" });
    let m;
    try { m = (await loadMembers()).find((x) => x.no === no); } catch (e) { return json(502, { error: "sheet_unavailable" }); }
    if (!m) return json(200, { found: false, active: false, no });
    const active = await isActive(no);
    if (qs.pass) {
      if (!passReady()) return json(503, { error: "wallet_not_configured" });
      try {
        const buf = await makePass(m, active);
        return {
          statusCode: 200,
          headers: { "Content-Type": "application/vnd.apple.pkpass", "Content-Disposition": `attachment; filename="acc-${no}.pkpass"`, "Cache-Control": "no-store" },
          body: buf.toString("base64"), isBase64Encoded: true,
        };
      } catch (e) { return json(500, { error: "pass_failed", detail: String(e.message || e).slice(0, 200) }); }
    }
    return json(200, Object.assign({ found: true, wallet: passReady() }, publicOf(m, active)));
  }

  if (event.httpMethod === "OPTIONS") return json(200, {});
  if (event.httpMethod !== "POST") return json(405, { error: "method" });
  let body = {};
  try { body = JSON.parse((event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body) || "{}"); }
  catch (e) { return json(400, { error: "bad json" }); }

  // «بطاقتي» (من build 6): رقم العضوية + رمز تحقق يوصل لإيميل العضو المسجّل بالنادي.
  if (body.action === "send-code" || body.action === "verify-code") {
    const no = String(body.no || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");
    if (!no) return json(400, { error: "missing" });
    let list;
    try { list = await loadMembers(); } catch (e) { return json(502, { error: "sheet_unavailable" }); }
    const m = list.find((x) => x.no === no);
    if (!m) return json(404, { error: "not_found" });
    const codes = getStore("member-codes");
    const DEMO_CODE = "246810"; // لمراجع Apple مع العضو التجريبي 900001
    const mask = (e) => { const [u, d] = String(e).split("@"); return u.slice(0, 2) + "•••@" + d; };

    if (body.action === "send-code") {
      if (m.demo) return json(200, { ok: true, masked: mask(m.email) });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email || "")) return json(400, { error: "no_email" });
      const key = process.env.RESEND_API_KEY;
      if (!key) return json(503, { error: "email_not_configured" });
      const old = await codes.get(no, { type: "json" });
      if (old && Date.now() - old.sentAt < 60e3) return json(429, { error: "wait", masked: mask(m.email), retryIn: Math.ceil((60e3 - (Date.now() - old.sentAt)) / 1000) });
      if ((await quota.available("otp")) < 1) return json(429, { error: "quota", message: "وصلنا الحد اليومي لإرسال الإيميلات، جرّب بعد ساعات." });
      const code = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
      await codes.setJSON(no, { hash: crypto.createHash("sha256").update(no + ":" + code).digest("hex"), exp: Date.now() + 10 * 60e3, tries: 0, sentAt: Date.now() });
      const first = escHTML(m.name.split(" ")[0]);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || "الموارد البشرية - نادي المحاسبة <hr@accclubimamu.com>",
          to: [m.email], reply_to: process.env.EMAIL_REPLY_TO || "hracc.imamu@gmail.com",
          subject: `رمز التحقق: ${code} — بطاقة العضوية`,
          text: `مرحبًا ${m.name.split(" ")[0]}،\n\nرمز التحقق لعرض بطاقة عضويتك في تطبيق نادي المحاسبة: ${code}\n\nالرمز صالح لمدة ١٠ دقائق. إذا ما طلبته تجاهل هذه الرسالة.\n\nنادي المحاسبة — جامعة الإمام محمد بن سعود الإسلامية`,
          html: `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:480px;margin:auto;color:#121638;text-align:right">
  <p style="font-size:15px">مرحبًا ${first}،</p>
  <p style="font-size:15px">رمز التحقق لعرض بطاقة عضويتك في تطبيق نادي المحاسبة:</p>
  <div style="font-size:34px;font-weight:bold;letter-spacing:8px;background:#f2f5ff;color:#000878;border-radius:14px;padding:16px;text-align:center;direction:ltr">${code}</div>
  <p style="font-size:13px;color:#6a6f97">الرمز صالح لمدة ١٠ دقائق. إذا ما طلبته تجاهل هذه الرسالة.</p>
  <p style="font-size:13px;color:#6a6f97">نادي المحاسبة — جامعة الإمام محمد بن سعود الإسلامية</p></div>`,
        }),
      });
      if (!res.ok) {
        const out = await res.json().catch(() => ({}));
        await codes.delete(no); // الرمز ما وصل، فما نحسبه ولا نخليه يمنع إعادة الطلب
        if (quota.isQuotaError(res.status, out)) { await quota.block(out.message); return json(429, { error: "quota", message: "وصلنا الحد اليومي لإرسال الإيميلات، جرّب بعد ساعات." }); }
        return json(502, { error: "send_failed" });
      }
      await quota.record(1);
      return json(200, { ok: true, masked: mask(m.email) });
    }

    // verify-code
    const code = String(body.code || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");
    let ok = false;
    if (m.demo) ok = code === DEMO_CODE;
    else {
      const rec = await codes.get(no, { type: "json" });
      if (!rec) return json(400, { error: "no_code" });
      if (Date.now() > rec.exp) { await codes.delete(no); return json(410, { error: "expired" }); }
      if (rec.tries >= 5) { await codes.delete(no); return json(429, { error: "too_many" }); }
      ok = crypto.createHash("sha256").update(no + ":" + code).digest("hex") === rec.hash;
      if (ok) await codes.delete(no); else { rec.tries += 1; await codes.setJSON(no, rec); }
    }
    if (!ok) return json(401, { error: "wrong_code" });
    return json(200, Object.assign({ found: true, token: tokenOf(m.no), wallet: passReady() }, publicOf(m, await isActive(m.no))));
  }

  // «بطاقتي» برقم العضوية فقط (بدون رمز تحقق) — بطلب النادي. يشتغل لكل نسخ التطبيق.
  if (body.action === "lookup") {
    const no = String(body.no || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");
    if (!no) return json(400, { error: "missing" });
    let list;
    try { list = await loadMembers(); } catch (e) { return json(502, { error: "sheet_unavailable" }); }
    const m = list.find((x) => x.no === no);
    if (!m) return json(404, { error: "not_found" });
    return json(200, Object.assign({ found: true, token: tokenOf(m.no), wallet: passReady() }, publicOf(m, await isActive(m.no))));
  }
  // نفس كلمات مرور لوحة الموارد.
  const given = String(body.password || "").trim();
  const ok = given && (crypto.createHash("sha256").update(given).digest("hex") === "3f3f87010a960eed02a37345d4e8cc61c841db4d0fbb93cdca59aa8e118f2951"
    || [process.env.REVIEW_PASSWORD, process.env.ADMIN_PUSH_PASSWORD].some((p) => p && String(p).trim() === given));
  if (!ok) return json(401, { error: "كلمة المرور غير صحيحة" });

  let members;
  try { members = await loadMembers(); } catch (e) { return json(502, { error: "sheet_unavailable" }); }
  const sent = getStore("members-sent");

  members = members.filter((m) => !m.demo);
  if (body.action === "list") {
    const out = await Promise.all(members.map(async (m) => Object.assign(publicOf(m, await isActive(m.no)), {
      email: m.email, token: tokenOf(m.no), sentAt: Number(await sent.get(m.no)) || null,
    })));
    const failed = getStore("members-failed");
    await Promise.all(out.map(async (o) => { const f = await failed.get(o.no, { type: "json" }); if (f && !o.sentAt) o.failed = f; }));
    return json(200, { members: out, wallet: passReady(), walletEnv: walletEnvNames(), email: !!process.env.RESEND_API_KEY, quota: await quota.status() });
  }

  if (body.action === "upload-key") {
    try {
      const pem = extractKey(String(body.file || ""), String(body.passphrase || ""));
      await getStore("wallet-secrets").set("signer-key", pem);
      uploadedKey = pem;
      return json(200, { ok: true });
    } catch (e) {
      const m = String(e.message || e);
      return json(400, { error: m === "key_mismatch" ? "key_mismatch" : /password|Invalid|MAC|decrypt/i.test(m) ? "bad_password" : "bad_file" });
    }
  }

  if (body.action === "set-active") {
    const m = members.find((x) => x.no === String(body.no));
    if (!m) return json(404, { error: "not_found" });
    if (body.active) await status.delete(m.no); else await status.set(m.no, "1");
    return json(200, { ok: true });
  }

  // إرسال البطاقات: كل طلب يرسل دفعة (حد أقصى 50) من اللي ما وصلتهم، ضمن الحد اليومي،
  // ويحفظ حالة كل عضو (وصلت / فشلت). الصفحة تكرر الطلب لين يخلص الباقي أو يخلص الحد.
  if (body.action === "send") {
    const key = process.env.RESEND_API_KEY;
    if (!key) return json(400, { error: "email_not_configured" });
    const nos = new Set((Array.isArray(body.nos) ? body.nos : []).map(String));
    const force = body.force === true; // «إعادة إرسال» لعضو معيّن فقط
    const failedStore = getStore("members-failed");
    const valid = members.filter((m) => nos.has(m.no) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email));
    const noEmail = nos.size - valid.length;
    const already = new Set();
    if (!force) await Promise.all(valid.map(async (m) => { if (await sent.get(m.no)) already.add(m.no); }));
    const pending = valid.filter((m) => !already.has(m.no));
    const q0 = await quota.status();
    const base = { sent: 0, skippedSent: already.size, noEmail, remaining: pending.length, quota: q0 };
    if (!pending.length) return json(200, Object.assign({ ok: true, done: true }, base));
    const room = Math.min(50, q0.bulkLeft);
    if (room < 1) return json(429, Object.assign({ error: "quota", message: quota.QUOTA_MSG }, base));
    const batch = pending.slice(0, room);
    const from = process.env.EMAIL_FROM || "الموارد البشرية - نادي المحاسبة <hr@accclubimamu.com>";
    const payload = batch.map((m) => Object.assign({ from, to: [m.email], reply_to: process.env.EMAIL_REPLY_TO || "hracc.imamu@gmail.com", subject: "بطاقة عضويتك في نادي المحاسبة" }, cardEmail(m)));
    const res = await fetch("https://api.resend.com/emails/batch", { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      // دفعة Resend تنقبل كلها أو تنرفض كلها، فما فيه أحد وصله شي من هالدفعة.
      if (quota.isQuotaError(res.status, out)) {
        await quota.block(out.message);
        return json(429, Object.assign({ error: "quota", message: quota.QUOTA_MSG }, base, { quota: await quota.status() }));
      }
      const at = Date.now(), why = String(out.message || out.name || res.status).slice(0, 200);
      await Promise.all(batch.map((m) => failedStore.setJSON(m.no, { at, error: why })));
      return json(502, Object.assign({ error: "send_failed", detail: why }, base));
    }
    const ids = (out && Array.isArray(out.data)) ? out.data : [];
    const at = String(Date.now());
    await Promise.all(batch.map(async (m, i) => { await sent.set(m.no, at); await failedStore.delete(m.no); if (ids[i] && ids[i].id) await getStore("members-sent-ids").set(m.no, ids[i].id); }));
    await quota.record(batch.length);
    return json(200, Object.assign({ ok: true }, base, { sent: batch.length, remaining: pending.length - batch.length, done: pending.length === batch.length, quota: await quota.status() }));
  }

  // تسجيل إرسال يدوي (من Gmail) عشان ما تنرسل البطاقة مرة ثانية من الموقع.
  if (body.action === "mark-sent") {
    const m = members.find((x) => x.no === String(body.no));
    if (!m) return json(404, { error: "not_found" });
    await sent.set(m.no, String(Date.now()));
    await getStore("members-failed").delete(m.no);
    return json(200, { ok: true });
  }

  return json(400, { error: "unknown action" });
};
