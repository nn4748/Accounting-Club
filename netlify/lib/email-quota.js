// عدّاد يومي مشترك لإيميلات Resend (بطاقات العضوية + تذكيرات الموارد + رموز التحقق).
// - الحد اليومي من RESEND_DAILY_LIMIT (افتراضي 100 = خطة Resend المجانية).
// - نخلي احتياطي (RESEND_OTP_RESERVE، افتراضي 15) لرموز التحقق، فالإرسال الجماعي ما يستهلكه.
// - لو Resend رد بخطأ الحد اليومي، نقفل الإرسال لباقي اليوم بدل ما نكرر المحاولة.
// اليوم بتوقيت UTC لأن حدود Resend تنحسب كذا.
const { getStore } = require("@netlify/blobs");

const LIMIT = () => Math.max(1, parseInt(process.env.RESEND_DAILY_LIMIT || "100", 10) || 100);
const RESERVE = () => Math.max(0, parseInt(process.env.RESEND_OTP_RESERVE || "15", 10) || 0);
const dayKey = (now = new Date()) => now.toISOString().slice(0, 10);
const store = () => getStore("email-quota");

async function status() {
  const d = (await store().get(dayKey(), { type: "json" })) || { used: 0, blocked: false };
  const limit = LIMIT(), reserve = RESERVE();
  const left = d.blocked ? 0 : Math.max(0, limit - d.used);
  return {
    day: dayKey(), used: d.used, limit, reserve, blocked: !!d.blocked,
    left, // للرموز
    bulkLeft: d.blocked ? 0 : Math.max(0, limit - reserve - d.used), // للإرسال الجماعي
    resetsAt: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() + 1)).toISOString(),
  };
}

// كم نقدر نرسل الحين: kind = "bulk" (بطاقات/تذكيرات) أو "otp" (رمز تحقق)
async function available(kind) {
  const s = await status();
  return kind === "otp" ? s.left : s.bulkLeft;
}

async function record(n) {
  if (!n) return;
  const s = store(), k = dayKey();
  const d = (await s.get(k, { type: "json" })) || { used: 0, blocked: false };
  d.used += n;
  await s.setJSON(k, d);
}

async function block(reason) {
  const s = store(), k = dayKey();
  const d = (await s.get(k, { type: "json" })) || { used: 0, blocked: false };
  d.blocked = true; d.reason = String(reason || "quota").slice(0, 200); d.blockedAt = Date.now();
  await s.setJSON(k, d);
}

// خطأ الحد من Resend (اليومي أو الشهري)
const isQuotaError = (status, out) =>
  status === 429 && /quota/i.test(String((out && (out.name || "")) + " " + (out && (out.message || ""))));

const QUOTA_MSG = "وصلنا الحد اليومي لإرسال الإيميلات من Resend. الباقي ينرسل تلقائيًا لما تضغطون «إرسال لكل اللي ما وصلتهم» بعد تجدد الحد.";

module.exports = { status, available, record, block, isQuotaError, QUOTA_MSG };
