/* =========================================================
   تبويب «بطاقتي»: بطاقة العضوية + Apple Wallet + فعالياتي + ساعاتي
   الدخول برقم العضوية + رمز تحقق يوصل لإيميل العضو المسجّل بالنادي،
   والبطاقة تنحفظ على الجهاز فتنعرض بدون إنترنت.
   ========================================================= */
(function () {
  "use strict";
  const U = window.AppUI, D = window.CLUB;
  const { $, $$, esc, tap, notify, toast, store } = U;
  const API = D.site + "/.netlify/functions/members";
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const ar = (n) => String(n).replace(/[0-9]/g, (d) => AR[d]);
  const root = () => $("#cardRoot");

  function qrCanvas(text, scan) {
    const q = qrcode(0, "M"); q.addData(text); q.make();
    const n = q.getModuleCount(), s = scan ? 12 : 8, pad = scan ? 4 * s : 0, c = document.createElement("canvas");
    c.width = c.height = n * s + pad * 2;
    const x = c.getContext("2d");
    if (scan) { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
    x.fillStyle = scan ? "#000" : "#fff";
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(pad + k * s, pad + r * s, s, s);
    return c;
  }

  function loginView(msg) {
    root().innerHTML = `
      <section class="card-intro">
        <div class="ci-art"><img src="assets/member-dark.webp" alt=""><img src="assets/member-light.webp" alt=""></div>
        <h2>بطاقة عضويتك في جيبك</h2>
        <p>أعضاء نادي المحاسبة يقدرون يعرضون بطاقتهم الرقمية، ويضيفونها لـ Apple Wallet، ويتابعون فعالياتهم وساعاتهم التطوعية.</p>
      </section>
      <form class="card form" id="mcForm" novalidate>
        <label class="field"><span>رقم العضوية</span><input id="mcNo" inputmode="numeric" dir="ltr" autocomplete="off" placeholder="مثال: 1024"></label>
        <p class="form-err" id="mcErr" ${msg ? "" : "hidden"}>${esc(msg || "")}</p>
        <button class="btn primary" id="mcBtn" type="submit">عرض بطاقتي</button>
        <p class="fine">رقم العضوية موجود في إيميل بطاقة العضوية اللي وصلك من الموارد البشرية.</p>
      </form>
      ${extras()}`;
    const post = (data) => fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    $("#mcForm").addEventListener("submit", async (e) => {
      e.preventDefault(); tap();
      const no = U.toLatin($("#mcNo").value).replace(/\D/g, "");
      const err = $("#mcErr"), btn = $("#mcBtn");
      const fail = (m) => { err.textContent = m; err.hidden = false; notify("WARNING"); btn.disabled = false; btn.textContent = "عرض بطاقتي"; };
      if (!no) return fail("اكتب رقم عضويتك.");
      btn.disabled = true; btn.textContent = "جارِ الإرسال...";
      try {
        const res = await post({ action: "send-code", no });
        const d = await res.json().catch(() => ({}));
        if (res.status === 404) return fail("ما لقينا عضوية بهالرقم. تأكد من الرقم وحاول مرة ثانية.");
        if (d.error === "no_email") return fail("ما عندنا إيميل مسجّل لهالعضوية، تواصل مع الموارد البشرية.");
        if (d.error === "quota") return fail("ضغط على الإرسال اليوم، جرّب بعد ساعات. لو تحتاجها ضروري تواصل مع الموارد البشرية.");
        if (res.ok || d.error === "wait") return codeView(no, d.masked, d.retryIn || 60);
        fail("تعذّر إرسال الرمز، حاول بعد شوي.");
      } catch (x) { fail("تعذّر الاتصال، تأكد من الإنترنت."); }
    });
    bindExtras();
  }

  function codeView(no, masked, wait) {
    const post = (data) => fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    root().innerHTML = `
      <section class="card-intro">
        <div class="code-ic">✉️</div>
        <h2>أدخل رمز التحقق</h2>
        <p>أرسلنا رمز من ٦ أرقام لإيميلك المسجّل بالنادي<br><b dir="ltr">${esc(masked || "")}</b></p>
      </section>
      <form class="card form" id="cdForm" novalidate>
        <label class="field"><span>رمز التحقق</span><input id="cdCode" class="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" dir="ltr" placeholder="••••••"></label>
        <p class="form-err" id="cdErr" hidden></p>
        <button class="btn primary" id="cdBtn" type="submit">تأكيد</button>
        <div class="code-links"><button type="button" class="link" id="cdResend"></button><button type="button" class="link" id="cdBack">تغيير الرقم</button></div>
        <p class="fine">ما وصلك؟ شيّك على مجلد الرسائل غير المرغوب فيها (Spam).</p>
      </form>`;
    const inp = $("#cdCode"), err = $("#cdErr"), btn = $("#cdBtn"), rs = $("#cdResend");
    setTimeout(() => inp.focus(), 300);
    let left = wait, timer;
    const tick = () => { rs.disabled = left > 0; rs.textContent = left > 0 ? `إعادة الإرسال بعد ${left} ث` : "إعادة إرسال الرمز"; if (left-- <= 0) clearInterval(timer); };
    tick(); timer = setInterval(tick, 1000);
    const fail = (m) => { err.textContent = m; err.hidden = false; notify("WARNING"); btn.disabled = false; btn.textContent = "تأكيد"; };
    const submit = async () => {
      const code = U.toLatin(inp.value).replace(/\D/g, "");
      if (code.length !== 6) return fail("الرمز ٦ أرقام.");
      btn.disabled = true; btn.textContent = "جارِ التحقق..."; err.hidden = true;
      try {
        const res = await post({ action: "verify-code", no, code });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d.found) { clearInterval(timer); store.set("member", d); notify(); cardView(d); return; }
        if (d.error === "wrong_code") return fail("الرمز غير صحيح.");
        if (d.error === "expired" || d.error === "no_code") return fail("انتهت صلاحية الرمز، اطلب رمز جديد.");
        if (d.error === "too_many") return fail("محاولات كثيرة، اطلب رمز جديد.");
        fail("تعذّر التحقق، حاول بعد شوي.");
      } catch (x) { fail("تعذّر الاتصال، تأكد من الإنترنت."); }
    };
    $("#cdForm").addEventListener("submit", (e) => { e.preventDefault(); tap(); submit(); });
    inp.addEventListener("input", () => { err.hidden = true; if (U.toLatin(inp.value).replace(/\D/g, "").length === 6) submit(); });
    rs.addEventListener("click", async () => {
      tap(); rs.disabled = true;
      try { const r = await post({ action: "send-code", no }); const d = await r.json().catch(() => ({})); left = d.retryIn || 60; if (r.ok) toast("أرسلنا رمز جديد"); }
      catch (x) { left = 5; }
      clearInterval(timer); tick(); timer = setInterval(tick, 1000);
    });
    $("#cdBack").addEventListener("click", () => { tap(); clearInterval(timer); loginView(); });
  }

  function cardView(m) {
    const url = D.site + "/m/" + m.token;
    root().innerHTML = `
      <div class="mcard ${m.leader ? "" : "light"}" style="background-image:url(assets/member-${m.leader ? "dark" : "light"}.webp)">
        <div class="mc-qr" id="mcQr"></div>
        <div class="mc-info"><div class="mc-name">${esc(m.name)}</div><div class="mc-unit">${esc(m.line1 || "نادي المحاسبة")}</div><div class="mc-role">${esc(m.role || "عضو")}</div></div>
      </div>
      <div class="mc-meta"><span class="badge ${m.active ? "on" : "off"}">${m.active ? "✓ العضوية فعّالة" : "✕ العضوية غير فعّالة"}</span><span>رقم العضوية <bdi dir="ltr">${esc(m.no)}</bdi></span></div>
      ${m.wallet ? `<button class="wallet-btn press" id="mcWallet" aria-label="أضف إلى Apple Wallet"><span class="wb-ic"><i style="background:#3f9be0"></i><i style="background:#f3b13c"></i><i style="background:#ea5a47"></i><i style="background:#55b96a"></i></span><span class="wb-t"><small>أضف إلى</small><b>Apple Wallet</b></span></button>` : ""}
      <button class="btn ghost" id="mcBright">تكبير الـ QR للمسح</button>
      ${extras()}
      <button class="link-btn" id="mcOut">تسجيل الخروج من البطاقة</button>`;
    try { $("#mcQr").appendChild(qrCanvas(url)); } catch (e) { /* */ }
    if ($("#mcWallet")) $("#mcWallet").onclick = () => { tap("MEDIUM"); U.openUrl(API + "?pass=" + encodeURIComponent(m.token)); };
    $("#mcBright").onclick = () => { tap(); const c = qrCanvas(url, true); U.openViewer(c.toDataURL()); };
    $("#mcOut").onclick = () => { tap(); store.set("member", null); loginView(); };
    bindExtras();
    // تحديث الحالة بالخلفية (لو تغيّرت الفعالية أو المنصب)
    fetch(API + "?t=" + encodeURIComponent(m.token)).then((r) => r.json()).then((d) => {
      if (!d || !d.found) return;
      const nm = Object.assign({}, m, d, { token: m.token });
      if (JSON.stringify(nm) !== JSON.stringify(m)) { store.set("member", nm); if (root().querySelector(".mcard")) cardView(nm); }
    }).catch(() => {});
  }

  function extras() {
    const reg = store.get("registered", []);
    const rem = store.get("reminders", []);
    return `
      <section class="block"><div class="block-head"><h2>فعالياتي</h2></div>
        ${reg.length ? `<div class="card rows">${reg.slice().reverse().map((n) => `<div class="row"><span class="row-ic">✓</span><span class="row-main">${esc(n)}<small class="rtl">${rem.includes(n) ? "🔔 مفعّل التذكير" : "مسجّل"}</small></span></div>`).join("")}</div>`
          : `<div class="card empty-sm">لما تسجّل في فعالية من التطبيق بتطلع هنا ✨<br><button class="btn ghost" data-go="events" style="margin-top:12px">تصفّح الفعاليات</button></div>`}
      </section>
      <section class="block"><div class="card rows">
        <button class="row" data-page="hours"><span class="row-ic">⏱</span><span class="row-main">ساعاتي التطوعية<small class="rtl">استعلم برقمك الجامعي</small></span><span class="chev">‹</span></button>
        <button class="row" data-goto-club><span class="row-ic">✉</span><span class="row-main">مو عضو؟ انضم للنادي<small class="rtl">أرسل لنا طلب انضمام</small></span><span class="chev">‹</span></button>
      </div></section>`;
  }
  function bindExtras() {
    $$("#cardRoot [data-page]").forEach((b) => b.addEventListener("click", () => { tap(); window.Tools.open(b.dataset.page); }));
    $$("#cardRoot [data-go]").forEach((b) => b.addEventListener("click", () => { tap(); $(`.tab[data-tab="${b.dataset.go}"]`).click(); }));
    $$("#cardRoot [data-goto-club]").forEach((b) => b.addEventListener("click", () => {
      tap(); $('.tab[data-tab="club"]').click();
      setTimeout(() => { const p = $("#cPurpose"); if (p) { p.value = "الانضمام للنادي"; $("#contactForm").scrollIntoView({ behavior: "smooth", block: "center" }); } }, 250);
    }));
  }

  function render() { const m = store.get("member", null); if (m && m.token) cardView(m); else loginView(); }
  window.MyCard = { render };
  render();
  // نحدّث «فعالياتي» لما يرجع للتبويب
  $$('.tab[data-tab="card"]').forEach((t) => t.addEventListener("click", () => setTimeout(render, 0)));
})();
