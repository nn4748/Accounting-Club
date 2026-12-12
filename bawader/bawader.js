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
    "nav.about": "The forum", "nav.tracks": "Tracks", "nav.exp": "Experience", "nav.info": "Details", "nav.cta": "Get notified",
    "hero.kicker": "Accounting Club · Imam Mohammad Ibn Saud Islamic University",
    "hero.h1a": "From the lecture hall", "hero.h1b": "to the workplace.",
    "hero.sub": "BAWADER is a professional forum organized by the Accounting Club. It puts accounting students in front of the profession as it is actually practiced, so they understand its tracks and choose their path with insight.",
    "hero.cta1": "Get notified", "hero.cta2": "About the forum",
    "f.when": "Expected date", "f.by": "Organized by", "f.byV": "The Accounting Club", "f.kind": "Format", "f.kindV": "Professional forum",
    "about.eyebrow": "About the forum",
    "about.st": "In Arabic, bawader means the first signs. That is the idea behind the forum: a chance for students to see the profession from the inside before choosing their path in it.",
    "about.p1": "BAWADER focuses on professional experience. Instead of hearing about accounting from a distance, students get close to the day-to-day work and its demands, and see the real differences between career tracks.",
    "about.p2": "The forum is organized by the Accounting Club at Imam Mohammad Ibn Saud Islamic University, extending the club's work in connecting students with the profession early on.",
    "tone.0": "White", "tone.1": "Blue", "tone.2": "Glass", "stage.aria": "3D Bawader mark — drag to rotate or tap to change its color",
    "v1.t": "A deeper view of each track", "v1.p": "A clear picture of every track: the nature of the work, the skills it needs and what it demands.",
    "v2.t": "Direct contact with the profession", "v2.p": "Experiences close to reality that move students from theory to practice.",
    "v3.t": "Decisions grounded in experience", "v3.p": "Choosing a path with knowledge, not guesswork or impressions.",
    "tracks.eyebrow": "Career tracks", "tracks.title": "Forum tracks",
    "exp.eyebrow": "Visitor experience", "exp.title": "What awaits you at BAWADER",
    "info.eyebrow": "Forum details", "info.title": "Date, venue and program", "info.date": "Date", "info.venue": "Venue", "info.program": "Program",
    "reg.badge": "Registration is not open yet", "reg.title": "Be the first to know when registration for BAWADER opens.",
    "reg.label": "Email address", "reg.ph": "Enter your email", "reg.btn": "Notify me",
    "reg.fine": "This only signs you up for an email notification when registration opens. It is not a final registration to attend the forum. You can unsubscribe at any time.",
    "reg.openBadge": "Registration is open", "reg.openTitle": "Register for BAWADER.", "reg.openFine": "Official registration is through the link below. Seats are limited.", "reg.openBtn": "Go to official registration",
    "contact.eyebrow": "Contact", "contact.title": "Have a question about the forum?", "contact.p": "The Accounting Club team, organizer of BAWADER, will be glad to help.", "contact.club": "Contact the club",
    "foot.org": "A forum organized by", "foot.club": "the Accounting Club", "foot.uni": "— Imam Mohammad Ibn Saud Islamic University",
  };
  const MSG = {
    ar: {
      invalid: "يرجى إدخال بريد إلكتروني صحيح، مثل name@example.com", saving: "جارٍ الحفظ…",
      ok: "تم تسجيل اهتمامك. سيصلك إشعار على بريدك فور فتح التسجيل.", again: "أُعيد تفعيل اشتراكك، وسيصلك إشعار عند فتح التسجيل.",
      exists: "هذا البريد مسجّل لدينا مسبقًا، وسيصلك الإشعار عند فتح التسجيل.", rate: "عدد المحاولات كبير، يرجى المحاولة بعد دقائق.",
      fail: "تعذّر الحفظ حاليًا. تحقّق من اتصالك وأعد المحاولة.",
      soonTracks: ["قيد الإعداد", "يعمل الفريق على اعتماد مسارات الملتقى، وستُنشر هنا فور اعتمادها."],
      soonExp: ["قيد الإعداد", "تُنشر تفاصيل تجربة الزائر هنا عند اكتمالها."],
      tbd: "يُعلن لاحقًا", expected: "متوقع",
    },
    en: {
      invalid: "Please enter a valid email, e.g. name@example.com", saving: "Saving…",
      ok: "You're on the list. We'll email you as soon as registration opens.", again: "Your subscription is active again. We'll email you when registration opens.",
      exists: "This email is already on our list. You'll be notified when registration opens.", rate: "Too many attempts. Please try again in a few minutes.",
      fail: "We couldn't save that right now. Check your connection and try again.",
      soonTracks: ["In preparation", "The team is finalizing the forum tracks. They will be published here once approved."],
      soonExp: ["In preparation", "Visitor experience details will be published here once finalized."],
      tbd: "To be announced", expected: "Expected",
    },
  };
  const AR_TEXT = new Map();
  $$("[data-i18n]").forEach((el) => AR_TEXT.set(el, el.textContent));
  const AR_ARIA = new Map();
  $$("[data-i18n-aria]").forEach((el) => AR_ARIA.set(el, el.getAttribute("aria-label")));
  const AR_PH = new Map();
  $$("[data-i18n-ph]").forEach((el) => AR_PH.set(el, el.getAttribute("placeholder")));

  let lang = "ar", content = null;
  try { const q = new URLSearchParams(location.search).get("lang"); lang = q === "en" || q === "ar" ? q : (localStorage.getItem("bw-lang") || "ar"); } catch (e) { /* */ }

  function setLang(l) {
    lang = l === "en" ? "en" : "ar";
    const html = document.documentElement;
    html.lang = lang; html.dir = lang === "en" ? "ltr" : "rtl";
    $$("[data-i18n]").forEach((el) => { el.textContent = lang === "en" ? (EN[el.dataset.i18n] || AR_TEXT.get(el)) : AR_TEXT.get(el); });
    $$("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", lang === "en" ? (EN[el.dataset.i18nAria] || AR_ARIA.get(el)) : AR_ARIA.get(el)));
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
    return `<div class="pending"><h3>${esc(t)}</h3><p>${esc(p)}</p></div>`;
  }
  function cards(list) {
    return list.map((x, i) => `<article class="item"><span class="n">${String(i + 1).padStart(2, "0")}</span><div><h3>${esc(pickL(x.title))}</h3>${pickL(x.desc) ? `<p>${esc(pickL(x.desc))}</p>` : ""}</div></article>`).join("");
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
  input.addEventListener("input", () => { input.removeAttribute("aria-invalid"); form.classList.remove("bad"); if (msg.classList.contains("err")) msg.hidden = true; });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const M = MSG[lang];
    const email = input.value.trim();
    if (!RE.test(email)) { input.setAttribute("aria-invalid", "true"); form.classList.add("bad"); show("err", M.invalid); input.focus(); return; }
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
    btn.disabled = false; btn.innerHTML = label; form.classList.toggle("bad", input.getAttribute("aria-invalid") === "true");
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
