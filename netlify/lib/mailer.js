// إرسال الإيميل من Gmail الموارد (SMTP) — بديل مجاني لـ Resend (حد Gmail تقريبًا 500 مستلم يوميًا).
// يحتاج في Netlify: GMAIL_USER و GMAIL_APP_PASSWORD (كلمة مرور تطبيق من حساب Google، مو كلمة المرور الأصلية).
const nodemailer = require("nodemailer");

const FROM_NAME = () => process.env.GMAIL_FROM_NAME || "الموارد البشرية - نادي المحاسبة";
const ready = () => !!(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);

let transport;
function tx() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: "smtp.gmail.com", port: 465, secure: true, pool: true, maxConnections: 2, maxMessages: 50,
      auth: { user: process.env.GMAIL_USER, pass: String(process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "") },
    });
  }
  return transport;
}

// يتأكد إن الحساب يقبل الدخول — بدون ما يرسل شي
async function verify() {
  if (!ready()) return { ok: false, error: "not_configured" };
  try { await tx().verify(); return { ok: true, user: process.env.GMAIL_USER }; }
  catch (e) { return { ok: false, error: String(e.responseCode || e.code || e.message).slice(0, 200) }; }
}

// رسالة لمستلم واحد. Gmail يرجع 550/5.4.5 لما يتجاوز الحد اليومي
async function send({ to, subject, html, text, headers, replyTo, attachments, plain, fromName }) {
  if (!ready()) return { ok: false, error: "not_configured" };
  try {
    const info = await tx().sendMail({
      from: { name: fromName || FROM_NAME(), address: process.env.GMAIL_USER },
      to, subject, html, text,
      // ترويسات تساعد Gmail يعرف إن الرسالة من جهة معروفة وتقدر تنلغى (تقلل السبام)
      // plain: رسالة شخصية عادية (بدون ترويسات القوائم البريدية اللي تخليها تروح «العروض/الإعلانات»)
      headers: plain ? (headers || {}) : Object.assign({
        "List-Unsubscribe": `<mailto:${process.env.GMAIL_USER}?subject=${encodeURIComponent("إيقاف الرسائل")}>`,
        "X-Entity-Ref-ID": Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      }, headers || {}),
      attachments,
      replyTo: replyTo || process.env.GMAIL_USER,
    });
    const rejected = (info.rejected || []).length;
    return rejected ? { ok: false, error: "rejected" } : { ok: true, id: info.messageId };
  } catch (e) {
    const msg = String(e.response || e.message || e);
    const limit = /5\.4\.5|daily (user )?sending (quota|limit)|limit exceeded/i.test(msg);
    return { ok: false, limit, error: msg.slice(0, 200) };
  }
}

module.exports = { ready, verify, send, FROM_NAME };
