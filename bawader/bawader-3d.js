/* بوادر | BAWADER — الشعار الثلاثي الأبعاد، خط الركائز، والحركة مع السكرول.
   الشكل مأخوذ من رمز الشعار الأصلي (ملف الهوية) — مضلّعان، الارتفاع موحّد على وحدتين. */
(function () {
  "use strict";
  var POLYS = [[[-0.0567,0.9744],[-0.0833,0.9522],[-0.3011,0.75],[-0.6967,0.3744],[-0.8811,0.1944],[-0.9056,0.1567],[-0.9256,0.11],[-0.9322,0.0833],[-0.9322,0.0389],[-0.9344,0.0367],[-0.9344,-0.29],[-0.9144,-0.33],[-0.8811,-0.3656],[-0.8456,-0.3833],[-0.8167,-0.3878],[-0.69,-0.3856],[-0.65,-0.3744],[-0.61,-0.3522],[-0.4411,-0.1944],[0.4878,0.6878],[0.6789,0.8744],[0.6856,0.8856],[0.69,0.8989],[0.69,0.9367],[0.6811,0.9567],[0.6544,0.9878],[0.63,0.9967],[0.6033,0.9967],[0.6011,0.9989],[0.0033,0.9989]],[[0.3167,0.1611],[0.2322,0.1611],[0.1767,0.1544],[0.13,0.1344],[0.0989,0.1122],[-0.8411,-0.7789],[-0.9167,-0.8544],[-0.9322,-0.8833],[-0.9344,-0.9233],[-0.9256,-0.9522],[-0.9167,-0.9656],[-0.8967,-0.9856],[-0.87,-0.9989],[-0.3056,-0.9989],[-0.3033,-0.9967],[-0.2789,-0.9967],[-0.2544,-0.99],[-0.2211,-0.9744],[-0.1767,-0.9411],[0.15,-0.6189],[0.2033,-0.57],[0.23,-0.5522],[0.2611,-0.5478],[0.2944,-0.5544],[0.3144,-0.5656],[0.3367,-0.5878],[0.3522,-0.6189],[0.3544,-0.6989],[0.3567,-0.9278],[0.3611,-0.9478],[0.3722,-0.9656],[0.4011,-0.99],[0.4211,-0.9989],[0.85,-0.9989],[0.8522,-0.9967],[0.8767,-0.9967],[0.8944,-0.9856],[0.9144,-0.9656],[0.93,-0.9367],[0.9322,-0.9211],[0.9344,-0.57],[0.9322,-0.5678],[0.9322,-0.5011],[0.9278,-0.4811],[0.9122,-0.4544],[0.8989,-0.4411],[0.8744,-0.4256],[0.55,-0.4211],[0.5144,-0.4011],[0.4967,-0.3811],[0.4856,-0.3589],[0.4833,-0.31],[0.4878,-0.2944],[0.4967,-0.2811],[0.7611,-0.0167],[0.8011,0.03],[0.81,0.0522],[0.81,0.0856],[0.7967,0.1189],[0.7856,0.1344],[0.7767,0.1433],[0.7567,0.1544],[0.7211,0.1611],[0.3189,0.1633]]];

  var root = document.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (id) { return document.getElementById(id); };
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  var motion = "IntersectionObserver" in window && !reduce;
  if (motion) root.classList.add("js");

  /* ---------- خطوط الشعار في الخلفية (من نفس المضلعات) ---------- */
  (function bgShapes() {
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    POLYS.forEach(function (P) { P.forEach(function (p) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }); });
    var s = 469 / (maxY - minY), d = POLYS.map(function (P) {
      return "M" + P.map(function (p) { return ((p[0] - minX) * s).toFixed(1) + " " + ((maxY - p[1]) * s).toFixed(1); }).join("L") + "Z";
    }).join("");
    var w = Math.round((maxX - minX) * s);
    document.querySelectorAll(".bg-shape").forEach(function (el) {
      el.innerHTML = '<svg viewBox="0 0 ' + w + ' 469" preserveAspectRatio="xMidYMid meet"><path d="' + d + '"/></svg>';
    });
  })();

  /* ---------- 1) خط الركائز: يربط الأيقونات يمين ويسار ---------- */
  var map = $("map"), mapBase = $("map-base"), mapLive = $("map-live"), stops = map ? map.querySelectorAll(".stop") : [], stopAt = [];
  function roundedPath(pts, r) {
    var d = "M" + pts[0][0].toFixed(1) + " " + pts[0][1].toFixed(1), i, a, b, c, l1, l2, rr;
    for (i = 1; i < pts.length - 1; i++) {
      a = pts[i - 1]; b = pts[i]; c = pts[i + 1];
      l1 = Math.hypot(b[0] - a[0], b[1] - a[1]); l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      rr = Math.min(r, l1 / 2, l2 / 2);
      if (rr < .5) { d += "L" + b[0].toFixed(1) + " " + b[1].toFixed(1); continue; }
      d += "L" + (b[0] - (b[0] - a[0]) / l1 * rr).toFixed(1) + " " + (b[1] - (b[1] - a[1]) / l1 * rr).toFixed(1) +
           "Q" + b[0].toFixed(1) + " " + b[1].toFixed(1) + " " + (b[0] + (c[0] - b[0]) / l2 * rr).toFixed(1) + " " + (b[1] + (c[1] - b[1]) / l2 * rr).toFixed(1);
    }
    var z = pts[pts.length - 1];
    return d + "L" + z[0].toFixed(1) + " " + z[1].toFixed(1);
  }
  function layoutMap() {
    if (!map || !stops.length) return;
    var m = map.getBoundingClientRect(), W = m.width, H = m.height;
    if (!W || !H) return;
    var ic = [], i;
    for (i = 0; i < stops.length; i++) {
      var s = stops[i].getBoundingClientRect(), k = stops[i].querySelector(".stop-ico").getBoundingClientRect();
      ic.push({ x: k.left + k.width / 2 - m.left, y: k.top + k.height / 2 - m.top, top: s.top - m.top, bottom: s.bottom - m.top });
    }
    var pts = [[ic[0].x, 0], [ic[0].x, ic[0].y]], marks = [pts.length];
    for (i = 1; i < ic.length; i++) {
      var mid = (ic[i - 1].bottom + ic[i].top) / 2;
      pts.push([ic[i - 1].x, mid], [ic[i].x, mid], [ic[i].x, ic[i].y]);
      marks.push(pts.length);
    }
    var last = ic[ic.length - 1];
    pts.push([last.x, H]);
    var d = roundedPath(pts, 26);
    mapBase.setAttribute("d", d); mapLive.setAttribute("d", d);
    var total = mapLive.getTotalLength() || 1, probe = document.createElementNS("http://www.w3.org/2000/svg", "path");
    stopAt = marks.map(function (n) { probe.setAttribute("d", roundedPath(pts.slice(0, n), 26)); return probe.getTotalLength() / total; });
  }

  /* ---------- 2) محرّك السكرول ---------- */
  var track = $("track"), line = track ? track.querySelector(".track-line") : null, sessions = track ? track.querySelectorAll(".session") : [];
  var bg = $("bg"), brand = $("nav"), ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var vh = window.innerHeight, y = window.pageYOffset || 0, mark = vh * .62;
      if (brand) brand.classList.toggle("is-stuck", y > 30);
      if (!reduce && bg) bg.style.setProperty("--sp", clamp(y / Math.max(1, root.scrollHeight - vh), 0, 1).toFixed(4));
      if (track && line) {
        var r = track.getBoundingClientRect();
        line.style.setProperty("--p", clamp((mark - r.top) / r.height, 0, 1).toFixed(4));
        var best = null, bestD = 1e9;
        sessions.forEach(function (s) {
          var b = s.getBoundingClientRect(), n = s.querySelector(".node").getBoundingClientRect();
          s.classList.toggle("is-on", n.top + n.height / 2 < mark);
          var c = b.top + b.height / 2, dist = Math.abs(c - vh / 2);
          if (b.bottom > vh * .2 && b.top < vh * .8 && dist < bestD) { best = s; bestD = dist; }
          if (motion) {
            var p = clamp((vh * .96 - b.top) / (vh * .42), 0, 1);
            s.style.setProperty("--p", (1 - Math.pow(1 - p, 3)).toFixed(4));
            s.style.setProperty("--q", clamp((c - vh / 2) / vh, -1, 1).toFixed(4));
          }
        });
        sessions.forEach(function (s) { s.classList.toggle("is-current", s === best); });
      }
      if (map) {
        var mm = map.getBoundingClientRect(), mp = clamp((vh * .7 - mm.top) / mm.height, 0, 1);
        if (!motion) mp = 1;
        map.style.setProperty("--mp", mp.toFixed(4));
        for (var i = 0; i < stops.length; i++) stops[i].classList.toggle("is-on", mp >= (stopAt[i] || 0) - .005);
      }
    });
  }
  function relayout() { layoutMap(); onScroll(); }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", relayout);
  if ("ResizeObserver" in window && map) new ResizeObserver(relayout).observe(map);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  relayout();
  // تغيير اللغة يغيّر ترتيب العناصر: نعيد القياس
  new MutationObserver(function () { setTimeout(relayout, 60); }).observe(root, { attributes: true, attributeFilter: ["dir"] });
  if (bg && !reduce) window.addEventListener("pointermove", function (e) {
    bg.style.setProperty("--px", (e.clientX / window.innerWidth - .5).toFixed(3));
    bg.style.setProperty("--py", (e.clientY / window.innerHeight - .5).toFixed(3));
  }, { passive: true });

  /* ---------- 3) الشعار الثلاثي الأبعاد ---------- */
  var stage = $("stage"), canvas = $("mark3d"), toneBtns = document.querySelectorAll(".tone"), api = null;
  if (!stage || !canvas) return;
  function setToneUI(i) { toneBtns.forEach(function (b) { b.setAttribute("aria-pressed", +b.getAttribute("data-tone") === i ? "true" : "false"); }); }
  toneBtns.forEach(function (b) {
    b.addEventListener("click", function () { var i = +b.getAttribute("data-tone"); if (api) api.goTo(i, true); else setToneUI(i); });
  });

  function smoothNormals(geo, maxDeg) {
    var THREE = window.THREE;
    var pos = geo.attributes.position, n = pos.count, nor = new Float32Array(n * 3), fn = new Float32Array(n * 3);
    var cos = Math.cos(maxDeg * Math.PI / 180), mp = Object.create(null), i, k;
    var ax, ay, az, bx, by, bz, cx, cy, cz, ux, uy, uz, wx, wy, wz, x, y, z, l;
    for (i = 0; i < n; i += 3) {
      ax = pos.getX(i); ay = pos.getY(i); az = pos.getZ(i);
      bx = pos.getX(i + 1); by = pos.getY(i + 1); bz = pos.getZ(i + 1);
      cx = pos.getX(i + 2); cy = pos.getY(i + 2); cz = pos.getZ(i + 2);
      ux = bx - ax; uy = by - ay; uz = bz - az; wx = cx - ax; wy = cy - ay; wz = cz - az;
      x = uy * wz - uz * wy; y = uz * wx - ux * wz; z = ux * wy - uy * wx;
      for (k = 0; k < 3; k++) {
        fn[(i + k) * 3] = x; fn[(i + k) * 3 + 1] = y; fn[(i + k) * 3 + 2] = z;
        var id = Math.round(pos.getX(i + k) * 2000) + "_" + Math.round(pos.getY(i + k) * 2000) + "_" + Math.round(pos.getZ(i + k) * 2000);
        (mp[id] || (mp[id] = [])).push(i + k);
      }
    }
    for (var id2 in mp) {
      var list = mp[id2];
      for (var a = 0; a < list.length; a++) {
        var va = list[a], nx = fn[va * 3], ny = fn[va * 3 + 1], nz = fn[va * 3 + 2], la = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        x = 0; y = 0; z = 0;
        for (var bb = 0; bb < list.length; bb++) {
          var vb = list[bb], mx2 = fn[vb * 3], my2 = fn[vb * 3 + 1], mz2 = fn[vb * 3 + 2], lb = Math.sqrt(mx2 * mx2 + my2 * my2 + mz2 * mz2) || 1;
          if ((nx * mx2 + ny * my2 + nz * mz2) / (la * lb) >= cos) { x += mx2; y += my2; z += mz2; }
        }
        l = Math.sqrt(x * x + y * y + z * z) || 1;
        nor[va * 3] = x / l; nor[va * 3 + 1] = y / l; nor[va * 3 + 2] = z / l;
      }
    }
    geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  }

  function init3D() {
    var THREE = window.THREE;
    if (!THREE) return;
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); } catch (e) { return; }
    if (!renderer.getContext()) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.physicallyCorrectLights = false;

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(28, 1, .1, 60);

    var envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ color: 0x030d17, side: THREE.BackSide })));
    function panel(hex, power, x, y, z, w, h) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); envScene.add(m);
    }
    panel(0xffffff, 6.0, -7, 8, 6, 10, 8);     // سوفت بوكس رئيسي
    panel(0xeaf3ff, 2.6, 9, 2, 5, 3, 12);       // شريط جانبي يرسم حافة لامعة
    panel(0x3d7fd6, 0.9, 0, -9, -4, 16, 5);     // انعكاس أزرق هادئ من تحت
    panel(0xffffff, 1.8, 3, 9, -7, 12, 3);      // إضاءة خلفية للحواف
    panel(0x9cc4f5, 1.1, -10, -1, -3, 3, 10);
    panel(0xffffff, 3.2, 0, 1, 11, 2.2, 2.2);   // لمعة أمامية صغيرة
    var pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(envScene, .035).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(0xe4eeff, 0x04101b, .5));
    var key = new THREE.DirectionalLight(0xffffff, 1.05); key.position.set(-3.5, 5, 6); scene.add(key);
    var rim = new THREE.DirectionalLight(0x4aa3ff, .8); rim.position.set(5, -3, -4); scene.add(rim);

    var shapes = POLYS.map(function (poly) { return new THREE.Shape(poly.map(function (p) { return new THREE.Vector2(p[0], p[1]); })); });
    var geo = new THREE.ExtrudeGeometry(shapes, { depth: .5, steps: 1, curveSegments: 1, bevelEnabled: true, bevelThickness: .07, bevelSize: .055, bevelOffset: -.055, bevelSegments: 10 });
    geo.center();
    geo = geo.toNonIndexed ? (geo.index ? geo.toNonIndexed() : geo) : geo;
    smoothNormals(geo, 38);

    var rimU = { color: { value: new THREE.Color(0xd2e8ff) }, alpha: { value: .8 }, power: { value: 2.3 }, gain: { value: 1 } };
    var rimS = { color: { value: new THREE.Color(0xbfe0ff) }, alpha: { value: 0 }, power: { value: 2.6 }, gain: { value: 0 } };
    function withRim(mat, u) {
      mat.onBeforeCompile = function (shader) {
        shader.uniforms.uRimColor = u.color; shader.uniforms.uRimAlpha = u.alpha; shader.uniforms.uRimPower = u.power; shader.uniforms.uRimGain = u.gain;
        shader.fragmentShader = "uniform vec3 uRimColor;\nuniform float uRimAlpha;\nuniform float uRimPower;\nuniform float uRimGain;\n" +
          shader.fragmentShader.replace("gl_FragColor = vec4( outgoingLight, diffuseColor.a );",
            "float rimF = pow( 1.0 - clamp( abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), 0.0, 1.0 ), uRimPower );\n" +
            "outgoingLight += uRimColor * rimF * uRimGain;\n" +
            "diffuseColor.a = clamp( diffuseColor.a + rimF * uRimAlpha, 0.0, 1.0 );\n" +
            "gl_FragColor = vec4( outgoingLight, diffuseColor.a );");
      };
      return mat;
    }
    var solidMat = withRim(new THREE.MeshPhysicalMaterial({ color: 0xf4f6f9, metalness: .06, roughness: .24, clearcoat: 1, clearcoatRoughness: .14, envMapIntensity: 1.0 }), rimS);
    var glassOpts = { color: 0x7fb0ea, metalness: 0, roughness: .08, clearcoat: 1, clearcoatRoughness: .06, transparent: true, opacity: .4, depthWrite: false, envMapIntensity: .85 };
    var glassBack = withRim(new THREE.MeshPhysicalMaterial(glassOpts), rimU); glassBack.side = THREE.BackSide; glassBack.color.convertSRGBToLinear();
    var glassFront = withRim(new THREE.MeshPhysicalMaterial(glassOpts), rimU); glassFront.side = THREE.FrontSide; glassFront.color.convertSRGBToLinear();

    var group = new THREE.Group();
    var mBack = new THREE.Mesh(geo, glassBack), mSolid = new THREE.Mesh(geo, solidMat), mFront = new THREE.Mesh(geo, glassFront);
    mBack.renderOrder = 1; mSolid.renderOrder = 2; mFront.renderOrder = 3;
    group.add(mBack, mSolid, mFront);
    scene.add(group);

    var TONES = [
      { c: new THREE.Color(0xf3f5f8).convertSRGBToLinear(), metal: .06, rough: .24, coat: 1.0, env: 1.0, rim: .0, glow: [255, 255, 255], ga: .12, pose: [-.56, .38, .02] },
      { c: new THREE.Color(0x1a5fc2).convertSRGBToLinear(), metal: .2, rough: .36, coat: .7, env: .5, rim: .14, glow: [70, 150, 255], ga: .22, pose: [-.44, -.36, -.02] },
      { c: new THREE.Color(0x4f8bd6).convertSRGBToLinear(), metal: .0, rough: .10, coat: 1.0, env: .5, rim: .4, glow: [130, 190, 255], ga: .24, pose: [-.72, -.56, .05] }
    ];
    TONES.forEach(function (t) { t.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(t.pose[0], t.pose[1], t.pose[2], "YXZ")); });

    var m = 0, mTarget = 0, shown = 0;
    var q = TONES[0].q.clone(), qRest = TONES[0].q.clone();
    var vx = 0, vy = 0, spin = 0, idle = 1, dragging = false;
    var AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), dq = new THREE.Quaternion(), qOut = new THREE.Quaternion();
    var tmpC = new THREE.Color();

    function rotate(ax, ay) { dq.setFromAxisAngle(AY, ax); q.premultiply(dq); dq.setFromAxisAngle(AX, ay); q.premultiply(dq); q.normalize(); }
    function mod3(v) { return ((v % 3) + 3) % 3; }
    function applyTone() {
      var mm = mod3(m), i = Math.floor(mm) % 3, f = mm - Math.floor(mm);
      f = f * f * (3 - 2 * f);
      var a = TONES[i], b = TONES[(i + 1) % 3], w = [0, 0, 0];
      w[i] += 1 - f; w[(i + 1) % 3] += f;
      var ws = w[0] + w[1];
      if (ws > .0001) tmpC.copy(TONES[0].c).lerp(TONES[1].c, w[1] / ws); else tmpC.copy(TONES[1].c);
      solidMat.color.copy(tmpC);
      solidMat.metalness = a.metal + (b.metal - a.metal) * f;
      solidMat.roughness = a.rough + (b.rough - a.rough) * f;
      solidMat.clearcoat = a.coat + (b.coat - a.coat) * f;
      solidMat.envMapIntensity = a.env + (b.env - a.env) * f;
      rimS.gain.value = a.rim + (b.rim - a.rim) * f;
      var so = 1 - w[2];
      solidMat.opacity = so;
      var wasT = solidMat.transparent; solidMat.transparent = so < .999;
      if (wasT !== solidMat.transparent) solidMat.needsUpdate = true;
      mSolid.visible = so > .01;
      var g = w[2];
      mBack.visible = mFront.visible = g > .01;
      glassBack.opacity = .46 * g; glassFront.opacity = .34 * g;
      rimU.alpha.value = .85 * g; rimU.gain.value = .95 * g;
      var gl = [0, 1, 2].map(function (k) { return Math.round(a.glow[k] + (b.glow[k] - a.glow[k]) * f); });
      stage.style.setProperty("--glow", gl.join(","));
      stage.style.setProperty("--glow-a", (a.ga + (b.ga - a.ga) * f).toFixed(3));
      var now = Math.round(mm) % 3;
      if (now !== shown) { shown = now; setToneUI(now); }
    }
    function goTo(i, withSpin) {
      var cur = Math.round(m), diff = ((i - mod3(cur)) % 3 + 3) % 3;
      if (diff === 2) diff = -1;
      mTarget = cur + diff;
      qRest.copy(TONES[mod3(mTarget)].q);
      if (withSpin && diff !== 0 && !reduce) spin += (diff > 0 ? 1 : -1) * Math.PI * 2;
      idle = 1; wake();
    }
    var px = 0, py = 0, moved = 0, downAt = 0, pid = null, mStart = 0;
    function settle() {
      var d = m - mStart;
      mTarget = Math.abs(d) < .2 ? mStart : mStart + (d > 0 ? 1 : -1) * Math.max(1, Math.round(Math.abs(d)));
      qRest.copy(TONES[mod3(mTarget)].q);
    }
    stage.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      dragging = true; pid = e.pointerId; px = e.clientX; py = e.clientY; moved = 0; downAt = performance.now(); mStart = Math.round(m);
      vx = vy = 0; stage.classList.add("is-dragging");
      try { stage.setPointerCapture(pid); } catch (err) { /* */ }
      wake();
    });
    stage.addEventListener("pointermove", function (e) {
      if (!dragging || e.pointerId !== pid) return;
      var dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      var k = 4.4 / Math.max(260, stage.clientWidth * .62);
      rotate(dx * k, dy * k);
      vx = dx * k * 60; vy = dy * k * 60;
      m += (dx - dy) / Math.max(240, Math.min(stage.clientWidth, 720) * .55);
      mTarget = m;
    });
    function release(e, cancelled) {
      if (!dragging || (e && e.pointerId !== pid)) return;
      dragging = false; idle = 0; stage.classList.remove("is-dragging");
      try { stage.releasePointerCapture(pid); } catch (err) { /* */ }
      if (!cancelled && moved < 7 && performance.now() - downAt < 450) { goTo(mod3(Math.round(m) + 1), true); return; }
      settle();
    }
    stage.addEventListener("pointerup", function (e) { release(e, false); });
    stage.addEventListener("pointercancel", function (e) { release(e, true); });
    stage.addEventListener("lostpointercapture", function (e) { release(e, true); });
    stage.addEventListener("keydown", function (e) {
      var k = e.key, step = 0;
      if (k === "ArrowRight" || k === "ArrowUp") step = 1; else if (k === "ArrowLeft" || k === "ArrowDown") step = -1; else return;
      e.preventDefault();
      if (k === "ArrowRight" || k === "ArrowLeft") vx = step * 5; else vy = -step * 4;
      idle = 0;
      goTo(mod3(Math.round(mTarget) + step), false);
    });

    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.set(0, 0, 6.9 * Math.max(1, 1.02 / camera.aspect));
      camera.updateProjectionMatrix();
    }
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(stage); else window.addEventListener("resize", resize);
    resize();

    var visible = true, raf = 0, last = 0, t = 0;
    function frame(now) {
      raf = 0;
      var dt = Math.min(.05, (now - (last || now)) / 1000); last = now; t += dt;
      if (!dragging) {
        if (Math.abs(vx) + Math.abs(vy) > .002) { rotate(vx * dt, vy * dt); var damp = Math.pow(.045, dt); vx *= damp; vy *= damp; }
        idle = Math.min(1, idle + dt * .9);
        q.slerp(qRest, 1 - Math.exp(-dt * 3.4 * idle * idle));
        m += (mTarget - m) * (1 - Math.exp(-dt * 5));
        if (Math.abs(mTarget - m) < .0006) m = mTarget;
      }
      spin *= Math.exp(-dt * 3.1); if (Math.abs(spin) < .0008) spin = 0;
      applyTone();
      var sway = reduce ? 0 : 1;
      dq.setFromAxisAngle(AY, spin + Math.sin(t * .55) * .2 * sway);
      qOut.copy(q).premultiply(dq);
      var sc = reduce ? 0 : Math.min(1.2, (window.pageYOffset || 0) / Math.max(1, window.innerHeight));
      dq.setFromAxisAngle(AY, sc * .9); qOut.premultiply(dq);
      dq.setFromAxisAngle(AX, Math.cos(t * .42) * .07 * sway + sc * .35);
      qOut.premultiply(dq);
      group.quaternion.copy(qOut);
      group.position.y = Math.sin(t * .8) * .05 * sway;
      renderer.render(scene, camera);
      var busy = dragging || spin !== 0 || m !== mTarget || Math.abs(vx) + Math.abs(vy) > .002 || idle < 1;
      if (visible && !document.hidden && (!reduce || busy)) raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) wake(); }, { rootMargin: "120px" }).observe(stage);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) wake(); });

    applyTone();
    renderer.render(scene, camera);
    stage.classList.add("is-3d");
    api = { goTo: goTo };
    wake();
  }

  try { init3D(); } catch (e) { stage.classList.remove("is-3d"); if (window.console) console.warn("Bawader 3D:", e); }
})();
