/**
 * بوادر | BAWADER — نسخة قائمة المهتمين في Google Sheets
 *
 * (اختياري) الشيت يتحدث تلقائيًا الآن عبر =IMPORTDATA من رابط CSV سري في الخلية A1.
 * هذا الكود بديل لو احتجتم كتابة مباشرة للشيت بدل السحب.
 *
 * طريقة الربط (مرة وحدة):
 * الشيت: https://docs.google.com/spreadsheets/d/1ETxjq_yhvtv6Hw73sAEV1kV6VW2mzBKFprrFLeuz10g/edit
 * 1) افتح شيت «بوادر | BAWADER — قائمة المهتمين» ← Extensions ← Apps Script، والصق هذا الكود كاملًا.
 * 2) Project Settings ← Script Properties ← أضف:  SECRET = (نص سري طويل من اختيارك)
 * 3) Deploy ← New deployment ← Web app:  Execute as: Me  ·  Who has access: Anyone ← Deploy
 * 4) في Netlify ← Site configuration ← Environment variables أضف:
 *      BAWADER_SHEET_WEBHOOK = رابط الـ Web app (ينتهي بـ /exec)
 *      BAWADER_SHEET_SECRET  = نفس SECRET
 * 5) من لوحة بوادر اضغط «مزامنة الكل مع Google Sheets».
 *
 * الكود ما يعرض أي بيانات للعامة: يقبل الكتابة فقط، وبالسر المشترك.
 */
const SHEET_NAME = 'المهتمون';
const HEAD = ['المعرّف', 'البريد الإلكتروني', 'تاريخ ووقت التسجيل', 'حالة الاشتراك', 'حالة الإشعار', 'تاريخ الإرسال', 'المصدر'];

function doPost(e) {
  const out = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (x) { return out({ ok: false, error: 'bad_json' }); }
  const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
  if (!secret || body.secret !== secret) return out({ ok: false, error: 'unauthorized' });
  if (body.action !== 'upsert' || !Array.isArray(body.rows)) return out({ ok: false, error: 'bad_action' });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
    if (sh.getLastRow() === 0) { sh.appendRow(HEAD); sh.setFrozenRows(1); sh.getRange('B:B').setNumberFormat('@'); }
    const n = Math.max(sh.getLastRow() - 1, 0);
    const emails = n ? sh.getRange(2, 2, n, 1).getValues().map((r) => String(r[0]).toLowerCase()) : [];
    body.rows.forEach((r) => {
      const vals = [r.id, r.email, r.createdAt ? new Date(r.createdAt) : '', r.status, r.notify, r.sentAt ? new Date(r.sentAt) : '', r.source || ''];
      const i = emails.indexOf(String(r.email).toLowerCase());
      if (i >= 0) sh.getRange(i + 2, 1, 1, vals.length).setValues([vals]);
      else { sh.appendRow(vals); emails.push(String(r.email).toLowerCase()); }
    });
    return out({ ok: true, count: body.rows.length });
  } finally { lock.releaseLock(); }
}

function doGet() {
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}
