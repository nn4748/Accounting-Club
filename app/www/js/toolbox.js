/* =========================================================
   تبويب «المحاسب»: حاسبات مالية + قاموس + بطاقات مراجعة + معادلات + تحدي
   كله يشتغل بدون إنترنت، والتقدّم يُحفظ على الجهاز.
   ========================================================= */
(function () {
  "use strict";
  const U = window.AppUI, T = window.Tools, L = window.LEARN;
  const { $, $$, esc, tap, notify, toast, store } = U;
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const ar = (n) => String(n).replace(/[0-9]/g, (d) => AR[d]);
  const num = (v) => { const n = parseFloat(U.toLatin(v).replace(/[,،\s]/g, "").replace("٫", ".")); return isFinite(n) ? n : 0; };
  const fmt = (n, d = 2) => (isFinite(n) ? n : 0).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: d });
  const sar = (n) => `<bdi dir="ltr">${fmt(n)}</bdi> ريال`;
  const pct = (n) => `<bdi dir="ltr">${fmt(n * 100, 1)}٪</bdi>`;
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const SVG = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
  const IC = {
    vat: SVG('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9.5 16l5-5"/>'),
    zakat: SVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v10M9.5 9.5c0-1.2 1.1-2 2.5-2s2.5.8 2.5 2-1.1 1.7-2.5 2.2-2.5 1-2.5 2.3 1.1 2 2.5 2 2.5-.8 2.5-2"/>'),
    dep: SVG('<path d="M4 4v16h16"/><path d="M7 8l4 4 3-2 5 6"/>'),
    loan: SVG('<path d="M3 10l9-6 9 6"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>'),
    be: SVG('<path d="M4 20 20 4"/><path d="M4 14h16"/><circle cx="14" cy="10" r="1.6"/>'),
    ratio: SVG('<rect x="4" y="12" width="3.5" height="8" rx="1"/><rect x="10.25" y="7" width="3.5" height="13" rx="1"/><rect x="16.5" y="3" width="3.5" height="17" rx="1"/>'),
    tvm: SVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/><path d="M3 5l2 2 2-2"/>'),
    book: SVG('<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 7h7M8 11h7"/>'),
    cards: SVG('<rect x="3" y="6" width="13" height="15" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>'),
    sigma: SVG('<path d="M18 5H6l6 7-6 7h12"/>'),
    trophy: SVG('<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/>'),
  };

  /* =========================================================
     الحاسبات
     ========================================================= */
  const CALCS = [
    {
      key: "vat", icon: "vat", title: "ضريبة القيمة المضافة", sub: "أضف الضريبة أو استخرجها من مبلغ شامل",
      fields: [
        { id: "mode", label: "العملية", type: "seg", options: [["add", "إضافة الضريبة"], ["extract", "استخراج من مبلغ شامل"]] },
        { id: "amount", label: "المبلغ", suffix: "ريال", value: "1000" },
        { id: "rate", label: "نسبة الضريبة", suffix: "٪", value: "15" },
      ],
      compute(v) {
        const r = num(v.rate) / 100, a = num(v.amount);
        const net = v.mode === "extract" ? a / (1 + r) : a;
        const tax = net * r;
        return { rows: [["المبلغ قبل الضريبة", sar(net)], ["مبلغ الضريبة", sar(tax), "hl"], ["الإجمالي شامل الضريبة", sar(net + tax), "total"]],
          note: v.mode === "extract" ? `الضريبة = المبلغ الشامل × ${ar(num(v.rate))} ÷ ${ar(100 + num(v.rate))}` : `الضريبة = المبلغ × ${ar(num(v.rate))}٪` };
      },
    },
    {
      key: "zakat", icon: "zakat", title: "حاسبة الزكاة", sub: "قدّر زكاة أموالك أو عروض التجارة",
      fields: [
        { id: "year", label: "نوع السنة", type: "seg", options: [["h", "هجرية ٢٫٥٪"], ["g", "ميلادية ٢٫٥٧٧٦٪"]] },
        { id: "cash", label: "النقد والأرصدة البنكية", suffix: "ريال", value: "50000" },
        { id: "goods", label: "عروض التجارة (البضاعة بسعر السوق)", suffix: "ريال", value: "0" },
        { id: "inv", label: "الاستثمارات والأسهم المعدّة للتجارة", suffix: "ريال", value: "0" },
        { id: "recv", label: "الديون المرجو تحصيلها", suffix: "ريال", value: "0" },
        { id: "debt", label: "الديون الحالّة عليك", suffix: "ريال", value: "0" },
      ],
      compute(v) {
        const base = Math.max(0, num(v.cash) + num(v.goods) + num(v.inv) + num(v.recv) - num(v.debt));
        const rate = v.year === "g" ? 0.025776 : 0.025;
        return { rows: [["الوعاء الزكوي", sar(base)], ["النسبة", pct(rate)], ["الزكاة الواجبة", sar(base * rate), "total"]],
          note: "تجب الزكاة إذا بلغ المال النصاب (قيمة ٨٥ جرام ذهب تقريبًا) وحال عليه الحول. الحاسبة للتقدير والتعلّم، وللمسائل الخاصة يُرجع لأهل العلم أو هيئة الزكاة والضريبة والجمارك." };
      },
    },
    {
      key: "dep", icon: "dep", title: "حاسبة الإهلاك", sub: "جدول الإهلاك بالقسط الثابت أو المتناقص",
      fields: [
        { id: "method", label: "الطريقة", type: "seg", options: [["sl", "القسط الثابت"], ["ddb", "المتناقص المضاعف"]] },
        { id: "cost", label: "تكلفة الأصل", suffix: "ريال", value: "100000" },
        { id: "salvage", label: "القيمة المتبقية (الخردة)", suffix: "ريال", value: "10000" },
        { id: "life", label: "العمر الإنتاجي", suffix: "سنة", value: "5" },
      ],
      compute(v) {
        const cost = num(v.cost), salv = Math.min(num(v.salvage), cost), n = Math.min(50, Math.max(1, Math.round(num(v.life))));
        let bv = cost, acc = 0; const rows = [];
        for (let y = 1; y <= n; y++) {
          let e = v.method === "ddb" ? bv * (2 / n) : (cost - salv) / n;
          if (v.method === "ddb" && y === n) e = bv - salv;
          e = Math.max(0, Math.min(e, bv - salv));
          acc += e; bv -= e;
          rows.push([ar(y), fmt(e), fmt(acc), fmt(bv)]);
        }
        return {
          rows: [["إهلاك السنة الأولى", sar(+rows[0][1].replace(/,/g, "")), "hl"], ["إجمالي الإهلاك", sar(cost - salv), "total"]],
          table: { head: ["السنة", "الإهلاك", "المجمع", "القيمة الدفترية"], rows },
          note: v.method === "ddb" ? "المتناقص المضاعف: القيمة الدفترية × (٢ ÷ العمر)، وآخر سنة تنزل القيمة للخردة." : "القسط الثابت: (التكلفة − الخردة) ÷ العمر.",
        };
      },
    },
    {
      key: "loan", icon: "loan", title: "حاسبة التمويل", sub: "القسط الشهري وإجمالي التكلفة",
      fields: [
        { id: "type", label: "طريقة احتساب الربح", type: "seg", options: [["flat", "نسبة ثابتة (Flat)"], ["apr", "متناقصة (APR)"]] },
        { id: "p", label: "مبلغ التمويل", suffix: "ريال", value: "100000" },
        { id: "r", label: "النسبة السنوية", suffix: "٪", value: "4" },
        { id: "n", label: "المدة", suffix: "شهر", value: "60" },
      ],
      compute(v) {
        const P = num(v.p), R = num(v.r) / 100, n = Math.max(1, Math.round(num(v.n)));
        let m, total;
        if (v.type === "flat") { total = P + P * R * (n / 12); m = total / n; }
        else { const r = R / 12; m = r ? (P * r) / (1 - Math.pow(1 + r, -n)) : P / n; total = m * n; }
        return { rows: [["القسط الشهري", sar(m), "total"], ["إجمالي المبلغ المدفوع", sar(total)], ["إجمالي الربح (التكلفة)", sar(total - P), "hl"]],
          note: v.type === "flat" ? "النسبة الثابتة تُحسب على أصل المبلغ كامل طول المدة، فتكلفتها الفعلية أعلى من نفس النسبة المتناقصة." : "المتناقصة تُحسب على الرصيد المتبقي كل شهر." };
      },
    },
    {
      key: "be", icon: "be", title: "نقطة التعادل", sub: "كم وحدة تبيع عشان تغطي تكاليفك؟",
      fields: [
        { id: "fixed", label: "التكاليف الثابتة", suffix: "ريال", value: "30000" },
        { id: "price", label: "سعر بيع الوحدة", suffix: "ريال", value: "50" },
        { id: "var", label: "التكلفة المتغيرة للوحدة", suffix: "ريال", value: "30" },
        { id: "target", label: "الربح المستهدف (اختياري)", suffix: "ريال", value: "0" },
      ],
      compute(v) {
        const F = num(v.fixed), p = num(v.price), c = num(v.var), t = num(v.target), cm = p - c;
        if (cm <= 0) return { rows: [["هامش المساهمة", sar(cm), "bad"]], note: "سعر البيع لازم يكون أعلى من التكلفة المتغيرة عشان توصل للتعادل." };
        const rows = [["هامش المساهمة للوحدة", sar(cm)], ["نسبة هامش المساهمة", pct(cm / p)], ["نقطة التعادل بالوحدات", `<bdi dir="ltr">${fmt(Math.ceil(F / cm), 0)}</bdi> وحدة`, "total"], ["نقطة التعادل بالريال", sar(F / (cm / p)), "hl"]];
        if (t > 0) rows.push(["وحدات لتحقيق الربح المستهدف", `<bdi dir="ltr">${fmt(Math.ceil((F + t) / cm), 0)}</bdi> وحدة`]);
        return { rows, note: "التعادل = التكاليف الثابتة ÷ هامش المساهمة للوحدة." };
      },
    },
    {
      key: "ratio", icon: "ratio", title: "النسب المالية", sub: "حلل قوائم أي شركة في ثواني",
      fields: [
        { id: "ca", label: "الأصول المتداولة", suffix: "ريال", value: "400000" },
        { id: "inv", label: "منها المخزون", suffix: "ريال", value: "150000" },
        { id: "cl", label: "الخصوم المتداولة", suffix: "ريال", value: "200000" },
        { id: "ta", label: "إجمالي الأصول", suffix: "ريال", value: "1000000" },
        { id: "tl", label: "إجمالي الخصوم", suffix: "ريال", value: "450000" },
        { id: "rev", label: "صافي المبيعات", suffix: "ريال", value: "800000" },
        { id: "ni", label: "صافي الربح (أو الخسارة بالسالب)", suffix: "ريال", value: "90000", neg: true },
      ],
      compute(v) {
        const ca = num(v.ca), inv = num(v.inv), cl = num(v.cl), ta = num(v.ta), tl = num(v.tl), rev = num(v.rev), ni = num(v.ni), eq = ta - tl;
        const d = (a, b) => (b ? a / b : 0);
        const tag = (ok, good, bad) => `<span class="tagx ${ok ? "ok" : "warn"}">${ok ? good : bad}</span>`;
        const cr = d(ca, cl), qr = d(ca - inv, cl), dr = d(tl, ta);
        return { rows: [
          ["رأس المال العامل", sar(ca - cl)],
          ["نسبة التداول", `<bdi dir="ltr">${fmt(cr)}</bdi> ${tag(cr >= 1, "سيولة جيدة", "سيولة ضعيفة")}`],
          ["نسبة السيولة السريعة", `<bdi dir="ltr">${fmt(qr)}</bdi> ${tag(qr >= 1, "جيدة", "منخفضة")}`],
          ["نسبة المديونية", `${pct(dr)} ${tag(dr <= 0.6, "معتدلة", "مرتفعة")}`],
          ["حقوق الملكية", sar(eq)],
          ["هامش صافي الربح", pct(d(ni, rev)), "hl"],
          ["العائد على الأصول ROA", pct(d(ni, ta))],
          ["العائد على حقوق الملكية ROE", pct(d(ni, eq)), "total"],
        ], note: "الأحكام (جيدة/منخفضة) استرشادية عامة، والمقارنة الأدق تكون مع متوسط القطاع." };
      },
    },
    {
      key: "tvm", icon: "tvm", title: "القيمة الزمنية للنقود", sub: "كم يصير مبلغك بعد سنين؟",
      fields: [
        { id: "mode", label: "احسب", type: "seg", options: [["fv", "القيمة المستقبلية"], ["pv", "القيمة الحالية"]] },
        { id: "amt", label: "المبلغ", suffix: "ريال", value: "10000" },
        { id: "rate", label: "معدل العائد السنوي", suffix: "٪", value: "6" },
        { id: "years", label: "عدد السنوات", suffix: "سنة", value: "10" },
      ],
      compute(v) {
        const a = num(v.amt), r = num(v.rate) / 100, n = Math.min(100, Math.max(0, num(v.years))), f = Math.pow(1 + r, n);
        return v.mode === "pv"
          ? { rows: [["القيمة الحالية", sar(a / f), "total"], ["الخصم", sar(a - a / f), "hl"]], note: "القيمة الحالية = القيمة المستقبلية ÷ (١ + المعدل)^السنوات" }
          : { rows: [["القيمة المستقبلية", sar(a * f), "total"], ["العائد المتراكم", sar(a * f - a), "hl"]], note: "القيمة المستقبلية = المبلغ × (١ + المعدل)^السنوات" };
      },
    },
  ];

  function openCalc(c) {
    const saved = store.get("calc:" + c.key, {});
    const val = (f) => (saved[f.id] != null ? saved[f.id] : f.type === "seg" ? f.options[0][0] : f.value);
    T.openPage(c.title, `
      <div class="calc-hero"><span class="tool-ic">${IC[c.icon]}</span><div><b>${esc(c.title)}</b><small>${esc(c.sub)}</small></div></div>
      <form class="card form calc" id="calcForm" novalidate>
        ${c.fields.map((f) => f.type === "seg" ? `
          <div class="field"><span>${esc(f.label)}</span><div class="mini-seg" data-f="${f.id}">${f.options.map(([k, l]) => `<button type="button" data-v="${k}" class="${val(f) === k ? "on" : ""}">${esc(l)}</button>`).join("")}</div></div>`
          : `<label class="field"><span>${esc(f.label)}</span><div class="inp"><input data-f="${f.id}" ${f.neg ? 'data-neg="1" inputmode="text"' : 'inputmode="decimal"'} dir="ltr" value="${esc(String(val(f)).replace(f.neg ? /$^/ : /[-−]/g, ""))}"><em>${esc(f.suffix || "")}</em></div></label>`).join("")}
      </form>
      <div class="card calc-out" id="calcOut"></div>
      <button class="btn ghost" id="calcReset" type="button">إعادة تعيين</button>`);
    const body = T.body;
    const read = () => {
      const v = {};
      $$("[data-f]", body).forEach((el) => {
        if (el.tagName !== "INPUT") { v[el.dataset.f] = ($(".on", el) || {}).dataset.v; return; }
        // الأرقام السالبة ما لها معنى بأغلب الحاسبات (مثل ضريبة سالبة)، فنشيل علامة السالب.
        if (!el.dataset.neg && /[-−]/.test(el.value)) el.value = el.value.replace(/[-−]/g, "");
        v[el.dataset.f] = el.value;
      });
      return v;
    };
    const draw = () => {
      const v = read(); store.set("calc:" + c.key, v);
      let r; try { r = c.compute(v); } catch (e) { r = { rows: [["تأكد من الأرقام", "—"]] }; }
      $("#calcOut").innerHTML = `
        ${r.rows.map(([l, x, cls]) => `<div class="res-row ${cls || ""}"><span>${l}</span><b>${x}</b></div>`).join("")}
        ${r.table ? `<div class="tbl-wrap"><table class="tbl"><thead><tr>${r.table.head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${r.table.rows.map((row) => `<tr>${row.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}
        ${r.note ? `<p class="calc-note">${r.note}</p>` : ""}`;
    };
    $$(".mini-seg", body).forEach((sg) => sg.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return; tap();
      $$("button", sg).forEach((x) => x.classList.toggle("on", x === b)); draw();
    }));
    $$("input[data-f]", body).forEach((i) => { i.addEventListener("input", draw); i.addEventListener("focus", () => i.select()); });
    $("#calcForm").addEventListener("submit", (e) => { e.preventDefault(); document.activeElement && document.activeElement.blur(); });
    $("#calcReset").addEventListener("click", () => { tap(); store.set("calc:" + c.key, null); T.close(); setTimeout(() => openCalc(c), 340); });
    draw();
  }

  /* =========================================================
     القاموس
     ========================================================= */
  const CATS = [...new Set(L.GLOSSARY.map((g) => g.cat))];
  const norm = (s) => String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[ً-ْـ]/g, "");
  function glossary() {
    let cat = "الكل";
    T.openPage("قاموس المحاسب", `
      <div class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input id="gq" placeholder="ابحث بالعربي أو English" autocomplete="off" autocorrect="off"></div>
      <div class="chips" id="gcats">${["الكل", ...CATS].map((c) => `<button class="chipb ${c === cat ? "on" : ""}" data-c="${esc(c)}">${esc(c)}</button>`).join("")}</div>
      <p class="muted" id="gcount"></p>
      <div class="card rows gl" id="glist"></div>`);
    const draw = () => {
      const q = norm($("#gq").value.trim());
      const list = L.GLOSSARY.filter((g) => (cat === "الكل" || g.cat === cat) && (!q || norm(g.ar + " " + g.en + " " + g.def).includes(q)));
      $("#gcount").textContent = `${ar(list.length)} مصطلح`;
      $("#glist").innerHTML = list.length ? list.map((g) => `
        <details class="gl-item"><summary><span class="gl-ar">${esc(g.ar)}</span><span class="gl-en" dir="ltr">${esc(g.en)}</span></summary>
          <p>${esc(g.def)}</p>${g.ex ? `<p class="gl-ex">مثال: ${esc(g.ex)}</p>` : ""}<span class="gl-cat">${esc(g.cat)}</span></details>`).join("")
        : `<div class="empty-sm">ما لقينا مصطلح بهالاسم 🔍</div>`;
    };
    $("#gq").addEventListener("input", draw);
    $("#gcats").addEventListener("click", (e) => { const b = e.target.closest("[data-c]"); if (!b) return; tap(); cat = b.dataset.c; $$(".chipb", T.body).forEach((x) => x.classList.toggle("on", x === b)); draw(); });
    $("#glist").addEventListener("toggle", (e) => { if (e.target.open) tap(); }, true);
    draw();
  }

  /* =========================================================
     بطاقات المراجعة
     ========================================================= */
  function flashcards() {
    const known = new Set(store.get("fc-known", []));
    let deck = shuffle(L.GLOSSARY.filter((g) => !known.has(g.ar)));
    if (!deck.length) { known.clear(); store.set("fc-known", []); deck = shuffle(L.GLOSSARY); }
    let i = 0;
    T.openPage("بطاقات المراجعة", `<div id="fcWrap"></div>`);
    const draw = () => {
      if (i >= deck.length) {
        $("#fcWrap").innerHTML = `<div class="card done"><div class="done-ic">🎉</div><h3>خلصت الدفعة!</h3><p>تعرف ${ar(known.size)} من ${ar(L.GLOSSARY.length)} مصطلح.</p></div>
          <button class="btn primary" id="fcMore" style="margin-top:14px">دفعة جديدة</button>`;
        $("#fcMore").onclick = () => { tap(); T.close(); setTimeout(flashcards, 340); };
        notify(); return;
      }
      const g = deck[i];
      $("#fcWrap").innerHTML = `
        <div class="fc-top"><span>باقي ${ar(deck.length - i)} بطاقة</span><span>تعرف ${ar(known.size)} من ${ar(L.GLOSSARY.length)} ✓</span></div>
        <div class="q-track"><div class="q-bar" style="width:${(known.size / L.GLOSSARY.length) * 100}%"></div></div>
        <button class="fc" id="fc"><div class="fc-in">
          <div class="fc-face fc-front"><small>${esc(g.cat)}</small><b>${esc(g.ar)}</b><span dir="ltr">${esc(g.en)}</span><em>اضغط عشان تشوف التعريف</em></div>
          <div class="fc-face fc-back"><b>${esc(g.ar)}</b><p>${esc(g.def)}</p>${g.ex ? `<small>${esc(g.ex)}</small>` : ""}</div>
        </div></button>
        <div class="q-nav two"><button class="btn ghost" id="fcAgain">راجعها لاحقًا</button><button class="btn primary" id="fcKnow">أعرفها ✓</button></div>`;
      $("#fc").onclick = () => { tap(); $("#fc").classList.toggle("flip"); };
      $("#fcAgain").onclick = () => { tap(); deck.push(g); i++; draw(); };
      $("#fcKnow").onclick = () => { tap("MEDIUM"); known.add(g.ar); store.set("fc-known", [...known]); i++; draw(); };
    };
    draw();
  }

  /* =========================================================
     المعادلات
     ========================================================= */
  function formulas() {
    const cats = [...new Set(L.FORMULAS.map((f) => f.cat))];
    T.openPage("المعادلات والنسب", cats.map((c) => `
      <section><h3 class="sec-h">${esc(c)}</h3><div class="card rows">${L.FORMULAS.filter((f) => f.cat === c).map((f) => `
        <div class="fx"><b>${esc(f.title)}</b><code>${esc(f.formula)}</code>${f.note ? `<small>${esc(f.note)}</small>` : ""}</div>`).join("")}</div></section>`).join(""));
  }

  /* =========================================================
     تحدي المحاسبة
     ========================================================= */
  const DOMAINS = [...new Set(L.QUESTIONS.map((q) => q.domain))];
  const best = () => store.get("ch-best", {});
  function challenge() {
    const b = best();
    T.openPage("تحدي المحاسبة", `
      <div class="tool-hero"><span class="tool-ic big">${IC.trophy}</span><h2>تحدي المحاسبة</h2><p>١٠ أسئلة عشوائية، وبعد كل إجابة نشرح لك السبب.</p></div>
      <div class="stack">
        ${["الكل", ...DOMAINS].map((d) => `<button class="card dom press" data-d="${esc(d)}"><span><b>${d === "الكل" ? "كل المجالات" : esc(d)}</b><small>${d === "الكل" ? "أسئلة منوعة من ٥ مجالات" : ar(L.QUESTIONS.filter((q) => q.domain === d).length) + " سؤال"}</small></span><span class="best">${b[d] != null ? `أفضل نتيجة ${ar(b[d])}/١٠` : "ابدأ"}</span></button>`).join("")}
      </div>`);
    $$(".dom", T.body).forEach((x) => x.addEventListener("click", () => { tap(); play(x.dataset.d); }));
  }
  function play(domain) {
    const pool = domain === "الكل" ? L.QUESTIONS : L.QUESTIONS.filter((q) => q.domain === domain);
    const qs = shuffle(pool).slice(0, 10);
    let i = 0, score = 0; const wrong = [];
    const draw = () => {
      const q = qs[i];
      const order = shuffle(q.options.map((t, k) => ({ t, k })));
      T.body.innerHTML = `
        <div class="q-progress"><div class="q-progress-head"><span>السؤال ${ar(i + 1)} من ${ar(qs.length)}</span><span>✓ ${ar(score)}</span></div><div class="q-track"><div class="q-bar" style="width:${(i / qs.length) * 100}%"></div></div></div>
        <div class="q-card card"><small class="q-dom">${esc(q.domain)}</small><h2 class="q-text">${esc(q.question)}</h2>
          <div class="q-choices">${order.map((o) => `<button class="q-choice press" data-k="${o.k}"><span class="q-mark"></span><span>${esc(o.t)}</span></button>`).join("")}</div>
          <div class="why" id="why" hidden></div></div>
        <button class="btn primary" id="chNext" hidden>${i === qs.length - 1 ? "اعرض النتيجة" : "التالي"}</button>`;
      T.toTop();
      $$(".q-choice", T.body).forEach((b) => b.addEventListener("click", () => {
        if (!$("#chNext").hidden) return;
        const k = +b.dataset.k, ok = k === q.answerIndex;
        if (ok) { score++; notify(); } else { wrong.push(q); notify("ERROR"); }
        $$(".q-choice", T.body).forEach((x) => { const kk = +x.dataset.k; x.classList.add(kk === q.answerIndex ? "right" : kk === k ? "wrong" : "dim"); });
        $("#why").innerHTML = `<b>${ok ? "✓ إجابة صحيحة" : "✕ الإجابة الصحيحة: " + esc(q.options[q.answerIndex])}</b><p>${esc(q.why)}</p>`;
        $("#why").hidden = false; $("#chNext").hidden = false;
      }));
      $("#chNext").addEventListener("click", () => { tap(); i++; if (i < qs.length) draw(); else end(); });
    };
    const end = () => {
      const b = best(); const prev = b[domain]; const rec = prev == null || score > prev;
      if (rec) { b[domain] = score; store.set("ch-best", b); }
      const msg = score >= 9 ? ["محاسب محترف! 🏆", "مستواك ممتاز."] : score >= 7 ? ["أداء قوي 💪", "قريب من العلامة الكاملة."] : score >= 5 ? ["بداية حلوة 👍", "راجع الأسئلة اللي فاتتك وجرّب مرة ثانية."] : ["لا تستسلم 📚", "راجع القاموس والمعادلات وارجع للتحدي."];
      T.body.innerHTML = `
        <div class="card ch-end"><div class="ch-score"><b>${ar(score)}</b><small>من ${ar(qs.length)}</small></div><h3>${msg[0]}</h3><p>${msg[1]}</p>${rec && prev != null ? `<span class="tagx ok">رقم قياسي جديد!</span>` : ""}</div>
        ${wrong.length ? `<h3 class="sec-h">راجع الأسئلة اللي فاتتك</h3><div class="card rows">${wrong.map((q) => `<div class="fx"><b>${esc(q.question)}</b><code>${esc(q.options[q.answerIndex])}</code><small>${esc(q.why)}</small></div>`).join("")}</div>` : ""}
        <div class="q-nav two"><button class="btn ghost" id="chBack">المجالات</button><button class="btn primary" id="chAgain">العب مرة ثانية</button></div>`;
      T.toTop(); notify();
      $("#chAgain").onclick = () => { tap(); play(domain); };
      $("#chBack").onclick = () => { tap(); T.close(); setTimeout(challenge, 340); };
      renderTab();
    };
    draw();
  }

  /* =========================================================
     سؤال اليوم (الرئيسية)
     ========================================================= */
  function daily() {
    const box = $("#dailyQ"); if (!box) return;
    const d = new Date(); const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const idx = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5)) % L.QUESTIONS.length;
    const q = L.QUESTIONS[idx]; const ans = store.get("daily", {});
    const answered = ans.key === key ? ans.k : null;
    box.innerHTML = `
      <small class="q-dom">${esc(q.domain)}</small><h3>${esc(q.question)}</h3>
      <div class="q-choices">${q.options.map((t, k) => `<button class="q-choice ${answered == null ? "" : k === q.answerIndex ? "right" : k === answered ? "wrong" : "dim"}" data-k="${k}"><span class="q-mark"></span><span>${esc(t)}</span></button>`).join("")}</div>
      ${answered == null ? "" : `<div class="why"><b>${answered === q.answerIndex ? "✓ صح عليك!" : "✕ الإجابة: " + esc(q.options[q.answerIndex])}</b><p>${esc(q.why)}</p><small>سؤال جديد بكرة ✨</small></div>`}`;
    if (answered == null) $$(".q-choice", box).forEach((b) => b.addEventListener("click", () => {
      const k = +b.dataset.k; store.set("daily", { key, k });
      if (k === q.answerIndex) notify(); else notify("ERROR");
      daily();
    }));
  }

  /* =========================================================
     التبويب
     ========================================================= */
  function renderTab() {
    const b = best(), known = store.get("fc-known", []).length;
    const top = Object.values(b).length ? Math.max(...Object.values(b)) : null;
    $("#tbStats").innerHTML = `
      <div><b>${ar(L.GLOSSARY.length)}</b><small>مصطلح</small></div>
      <div><b>${ar(known)}</b><small>تعرفها</small></div>
      <div><b>${top == null ? "—" : ar(top) + "/١٠"}</b><small>أفضل نتيجة</small></div>`;
    $("#tbCalcs").innerHTML = CALCS.map((c, i) => `<button class="tile press" data-calc="${i}"><span class="tool-ic">${IC[c.icon]}</span><b>${esc(c.title)}</b><small>${esc(c.sub)}</small></button>`).join("");
    const L2 = [
      ["glossary", IC.book, "قاموس المحاسب", `${ar(L.GLOSSARY.length)} مصطلح بالعربي والإنجليزي`],
      ["flash", IC.cards, "بطاقات المراجعة", "احفظ المصطلحات بطريقة البطاقات"],
      ["formulas", IC.sigma, "المعادلات والنسب", `${ar(L.FORMULAS.length)} معادلة تحتاجها بالمذاكرة`],
      ["challenge", IC.trophy, "تحدي المحاسبة", `${ar(L.QUESTIONS.length)} سؤال في ٥ مجالات مع الشرح`],
    ];
    $("#tbLearn").innerHTML = L2.map(([k, ic, t, s]) => `<button class="card tool press" data-r="${k}"><span class="tool-ic">${ic}</span><span class="tool-main"><b>${t}</b><small>${s}</small></span><span class="chev">‹</span></button>`).join("");
  }

  const routes = { glossary, flash: flashcards, formulas, challenge };
  window.Toolbox = { routes, renderTab, daily };

  renderTab(); daily();
  $("#tbCalcs").addEventListener("click", (e) => { const b = e.target.closest("[data-calc]"); if (b) { tap(); openCalc(CALCS[+b.dataset.calc]); } });
  $("#tab-toolbox").addEventListener("click", (e) => { const b = e.target.closest("[data-r]"); if (b) { tap(); routes[b.dataset.r](); } });
  // روابط تفتح شريحة معيّنة (مثل «الزيارات» داخل الفعاليات)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-seg-open]"); if (!b) return;
    setTimeout(() => { const s = $(`.seg[data-seg="${b.dataset.segOpen}"]`); if (s) s.click(); }, 30);
  });
})();
