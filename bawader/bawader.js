/* بوادر | BAWADER — واجهة الموقع: اللغة، المحتوى القابل للتحديث، تسجيل الاهتمام، حالة التسجيل */
(function () {
  "use strict";
  const API = "/.netlify/functions/bawader";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- الترجمة ---------- */
  const EN = {
    skip: "Skip to content",
    "nav.about": "About", "nav.tracks": "Tracks", "nav.exp": "Experience", "nav.info": "Forum info", "nav.cta": "Get notified",
    "hero.kicker": "A professional forum · by the Accounting Club",
    "hero.sub": "BAWADER brings accounting students closer to the profession: explore career tracks, live experiences close to the workplace, and take your first steps with confidence.",
    "hero.expected": "Expected", "hero.uni": "Imam Mohammad Ibn Saud Islamic University",
    "hero.cta1": "Notify me when registration opens", "hero.cta2": "Explore the forum",
    "about.eyebrow": "About BAWADER", "about.title": "Where the path to the profession begins",
    "about.p1": "BAWADER is a professional forum focused on career experiences for accounting students. It builds an early bridge between students and the workplace, so they can discover the tracks available to them and see them up close before they choose.",
    "about.org": "Organized by the Accounting Club at Imam Mohammad Ibn Saud Islamic University",
    "v1.t": "Discover career tracks", "v1.p": "Learn about accounting career tracks and what sets each one apart.",
    "v2.t": "Hands-on experiences", "v2.p": "Get closer to real professional work through experiences designed for students.",
    "v3.t": "A clearer decision", "v3.p": "Leave with a clearer picture to help you choose your next step.",
    "tracks.eyebrow": "Career tracks", "tracks.title": "Forum tracks",
    "exp.eyebrow": "Visitor experience", "exp.title": "What awaits you at BAWADER?",
    "info.eyebrow": "Forum info", "info.title": "Date, venue and program", "info.date": "Date", "info.venue": "Venue", "info.program": "Program",
    "reg.badge": "Registration is not open yet", "reg.title": "Be the first to know when registration for BAWADER opens.",
    "reg.label": "Email address", "reg.ph": "Enter your email", "reg.btn": "Notify me when registration opens",
    "reg.fine": "This only signs you up for an email notification when registration opens. It is not a final registration to attend the forum. You can unsubscribe at any time.",
    "reg.openBadge": "Registration is open", "reg.openTitle": "Register for BAWADER", "reg.openFine": "Official registration is through the link below. Seats are limited.", "reg.openBtn": "Go to official registration",
    "contact.eyebrow": "Contact", "contact.title": "Have a question about the forum?", "contact.p": "Reach out to the Accounting Club, the organizer of BAWADER.", "contact.club": "Contact via the club website",
    "foot.org": "A forum organized by", "foot.club": "the Accounting Club", "foot.uni": "— Imam Mohammad Ibn Saud Islamic University",
  };
  const MSG = {
    ar: {
      invalid: "اكتب بريدًا إلكترونيًا صحيحًا، مثل name@example.com", saving: "جارِ الحفظ...",
      ok: "تم تسجيل اهتمامك. بنرسل لك إشعار على بريدك أول ما يُفتح التسجيل.", again: "رجّعنا اشتراكك. بيوصلك إشعار عند فتح التسجيل.",
      exists: "بريدك مسجّل مسبقًا، وبيوصلك الإشعار عند فتح التسجيل.", rate: "محاولات كثيرة، جرّب بعد دقائق.",
      fail: "تعذّر الحفظ الآن. تأكد من اتصالك وحاول مرة ثانية.",
      soonTracks: ["تُعلن المسارات قريبًا", "نعمل على اعتماد مسارات الملتقى، وسيتم نشرها هنا فور اعتمادها."],
      soonExp: ["تفاصيل التجربة قريبًا", "سننشر تفاصيل تجربة الزائر هنا عند اعتمادها."],
      tbd: "يُعلن لاحقًا", expected: "موعد متوقع",
    },
    en: {
      invalid: "Enter a valid email, e.g. name@example.com", saving: "Saving...",
      ok: "You're on the list. We'll email you as soon as registration opens.", again: "Welcome back — you'll be notified when registration opens.",
      exists: "This email is already on the list. You'll be notified when registration opens.", rate: "Too many attempts. Please try again in a few minutes.",
      fail: "We couldn't save that right now. Check your connection and try again.",
      soonTracks: ["Tracks coming soon", "The forum tracks are being finalized and will be published here once approved."],
      soonExp: ["Experience details coming soon", "Visitor experience details will be published here once approved."],
      tbd: "To be announced", expected: "Expected",
    },
  };
  const AR_TEXT = new Map();
  $$("[data-i18n]").forEach((el) => AR_TEXT.set(el, el.textContent));
  const AR_PH = new Map();
  $$("[data-i18n-ph]").forEach((el) => AR_PH.set(el, el.getAttribute("placeholder")));

  let lang = "ar", content = null;
  try { const q = new URLSearchParams(location.search).get("lang"); lang = q === "en" || q === "ar" ? q : (localStorage.getItem("bw-lang") || "ar"); } catch (e) { /* */ }

  function setLang(l) {
    lang = l === "en" ? "en" : "ar";
    const html = document.documentElement;
    html.lang = lang; html.dir = lang === "en" ? "ltr" : "rtl";
    $$("[data-i18n]").forEach((el) => { el.textContent = lang === "en" ? (EN[el.dataset.i18n] || AR_TEXT.get(el)) : AR_TEXT.get(el); });
    $$("[data-i18n-ph]").forEach((el) => el.setAttribute("placeholder", lang === "en" ? EN[el.dataset.i18nPh] : AR_PH.get(el)));
    const b = $("#langBtn"); b.textContent = lang === "en" ? "ع" : "EN"; b.setAttribute("aria-label", lang === "en" ? "العربية" : "English");
    document.title = lang === "en" ? "BAWADER | بوادر — A professional forum by the Accounting Club" : "بوادر | BAWADER — ملتقى مهني من نادي المحاسبة";
    try { localStorage.setItem("bw-lang", lang); } catch (e) { /* */ }
    render();
  }

  /* ---------- المحتوى من content.json ---------- */
  const pickL = (o) => (o && typeof o === "object" ? (o[lang] || o.ar || o.en || "") : String(o || ""));
  function soon(kind) {
    const [t, p] = MSG[lang][kind];
    return `<div class="soon"><img src="assets/mark.webp" alt="" width="44" height="47"><div><h3>${esc(t)}</h3><p>${esc(p)}</p></div></div>`;
  }
  function cards(list) {
    return list.map((x, i) => `<article class="card rv in"><span class="n">${String(i + 1).padStart(2, "0")}</span><h3>${esc(pickL(x.title))}</h3>${pickL(x.desc) ? `<p>${esc(pickL(x.desc))}</p>` : ""}</article>`).join("");
  }
  function render() {
    if (!content) return;
    const M = MSG[lang];
    const tracks = (content.tracks || []).filter((x) => pickL(x.title));
    const exp = (content.experience || []).filter((x) => pickL(x.title));
    $("#tracksGrid").innerHTML = tracks.length ? cards(tracks) : soon("soonTracks");
    $("#expGrid").innerHTML = exp.length ? cards(exp) : soon("soonExp");
    const d = pickL(content.date) || "";
    const confirmed = content.date && content.date.confirmed;
    $("#heroDate").textContent = d;
    $("#infoDate").innerHTML = d ? `${esc(d)}${confirmed ? "" : `<span class="tag">${esc(M.expected)}</span>`}` : `<span class="tbd">${esc(M.tbd)}</span>`;
    const v = pickL(content.venue);
    $("#infoVenue").innerHTML = v ? esc(v) : `<span class="tbd">${esc(M.tbd)}</span>`;
    const prog = (content.program || []).map(pickL).filter(Boolean);
    $("#infoProgram").innerHTML = prog.length ? `<ul>${prog.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : `<p class="tbd">${esc(M.tbd)}</p>`;
    const c = content.contact || {};
    const extra = [
      c.email && `<a class="btn ghost" href="mailto:${esc(c.email)}" dir="ltr">${esc(c.email)}</a>`,
      c.x && `<a class="btn ghost" href="${esc(c.x)}" target="_blank" rel="noopener">X</a>`,
      c.instagram && `<a class="btn ghost" href="${esc(c.instagram)}" target="_blank" rel="noopener">Instagram</a>`,
      c.linkedin && `<a class="btn ghost" href="${esc(c.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`,
    ].filter(Boolean).join("");
    const box = $("#contactLinks");
    box.querySelectorAll(".x").forEach((n) => n.remove());
    if (extra) box.insertAdjacentHTML("beforeend", extra.replace(/class="btn ghost"/g, 'class="btn ghost x"'));
  }
  fetch("content.json", { cache: "no-cache" }).then((r) => r.json()).then((c) => { content = c; render(); }).catch(() => {
    content = { tracks: [], experience: [], program: [], date: { ar: "مارس ٢٠٢٧", en: "March 2027" } }; render();
  });

  /* ---------- حالة التسجيل (مغلق/مفتوح) ---------- */
  fetch(API, { cache: "no-store" }).then((r) => r.json()).then((s) => {
    if (s && s.open && /^https:\/\//.test(s.regUrl || "")) {
      $("#regClosed").hidden = true; $("#regOpen").hidden = false; $("#regLink").href = s.regUrl;
      // أزرار «أعلمني» تصير «سجّل الآن»
      EN["hero.cta1"] = EN["nav.cta"] = "Register now";
      $$('[data-i18n="hero.cta1"],[data-i18n="nav.cta"]').forEach((a) => AR_TEXT.set(a, "سجّل الآن"));
      setLang(lang);
    }
  }).catch(() => { /* نخلي النموذج ظاهر */ });

  /* ---------- تسجيل الاهتمام ---------- */
  const form = $("#wlForm"), input = $("#wlEmail"), btn = $("#wlBtn"), msg = $("#wlMsg");
  const RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
  const show = (type, text) => { msg.className = "wl-msg " + type; msg.textContent = text; msg.hidden = false; };
  input.addEventListener("input", () => { input.removeAttribute("aria-invalid"); if (msg.classList.contains("err")) msg.hidden = true; });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const M = MSG[lang];
    const email = input.value.trim();
    if (!RE.test(email)) { input.setAttribute("aria-invalid", "true"); show("err", M.invalid); input.focus(); return; }
    const label = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = `<span class="spin" aria-hidden="true"></span><span>${esc(M.saving)}</span>`;
    try {
      const src = new URLSearchParams(location.search).get("src") || (document.referrer.includes("accclubimamu.com") && !document.referrer.includes("/bawader") ? "club-site" : "bawader");
      const res = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "join", email, source: src, website: form.website.value }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) { show("ok", d.again ? M.again : M.ok); form.reset(); }
      else if (d.exists) show("warn", M.exists);
      else if (res.status === 400) { input.setAttribute("aria-invalid", "true"); show("err", M.invalid); }
      else if (res.status === 429) show("warn", M.rate);
      else show("err", M.fail);
    } catch (x) { show("err", M.fail); }
    btn.disabled = false; btn.innerHTML = label;
    if (lang === "en") $("[data-i18n]", btn).textContent = EN["reg.btn"];
  });

  /* ---------- التنقل ---------- */
  const nav = $("#nav"), burger = $("#burger"), links = $("#links");
  const onScroll = () => nav.classList.toggle("solid", scrollY > 20);
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  burger.addEventListener("click", () => { const o = !links.classList.contains("open"); links.classList.toggle("open", o); burger.setAttribute("aria-expanded", String(o)); });
  links.addEventListener("click", (e) => { if (e.target.closest("a")) { links.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && links.classList.contains("open")) { links.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); burger.focus(); } });
  $("#langBtn").addEventListener("click", () => setLang(lang === "en" ? "ar" : "en"));

  // القسم الحالي في القائمة
  const secs = ["about", "tracks", "experience", "info", "register"].map((id) => document.getElementById(id));
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (en.isIntersecting) $$(".links a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    secs.forEach((s) => s && io.observe(s));
    const rv = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); rv.unobserve(en.target); } }), { threshold: 0.12 });
    $$(".rv").forEach((el, i) => { el.style.transitionDelay = (el.closest(".hero") ? i * 90 : 0) + "ms"; rv.observe(el); });
  } else $$(".rv").forEach((el) => el.classList.add("in"));

  setLang(lang);
})();
