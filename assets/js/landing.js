/* 첫 화면 맨 앞의 표지 '먹의 흐름'
 * 수천 개의 가는 결이 보이지 않는 흐름(심플렉스 노이즈)을 따라 비단처럼 천천히 흐릅니다.
 * 먹물을 물에 띄워 무늬를 뜨는 마블링에서 가져온 움직임이고, 사진 없이 브라우저가 그립니다.
 * - 빠르기는 실제 시간 기준이라 화면 주사율(60Hz · 120Hz)과 상관없이 같습니다. 아래 SPEED · FLOW · FADE로 조절합니다.
 * - 표지가 화면에 보이고 탭이 열려 있을 때만 움직입니다(아래로 내려가거나 다른 탭이면 멈춤).
 * - '움직임 줄이기'를 켠 기기에서는 멈춘 그림 한 장만 그립니다.
 * - 오른쪽 위 단추로 멈추고 다시 재생할 수 있습니다. */
(function () {
  "use strict";
  var el = document.getElementById("cover");
  if (!el) return;
  var canvas = el.querySelector("canvas"), btn = el.querySelector(".cover-pp");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  /* 3D simplex noise (Stefan Gustavson), seeded; returns roughly -1..1 */
  function simplex3(seed) {
    var G = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
    var r = mulberry32(seed), p = new Uint8Array(256), i;
    for (i = 0; i < 256; i++) p[i] = i;
    for (i = 255; i > 0; i--) { var j = Math.floor(r() * (i + 1)), s = p[i]; p[i] = p[j]; p[j] = s; }
    var perm = new Uint8Array(512), m12 = new Uint8Array(512);
    for (i = 0; i < 512; i++) { perm[i] = p[i & 255]; m12[i] = perm[i] % 12; }
    var F3 = 1 / 3, G3 = 1 / 6;
    function c(t, gi, x, y, z) { if (t < 0) return 0; var g = G[gi]; t *= t; return t * t * (g[0] * x + g[1] * y + g[2] * z); }
    return function (x, y, z) {
      var s = (x + y + z) * F3, i0 = Math.floor(x + s), j0 = Math.floor(y + s), k0 = Math.floor(z + s);
      var t = (i0 + j0 + k0) * G3, x0 = x - (i0 - t), y0 = y - (j0 - t), z0 = z - (k0 - t);
      var i1, j1, k1, i2, j2, k2;
      if (x0 >= y0) {
        if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
        else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
        else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
      } else {
        if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
        else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
        else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      }
      var x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
      var x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
      var x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
      var ii = i0 & 255, jj = j0 & 255, kk = k0 & 255;
      return 32 * (c(0.6 - x0 * x0 - y0 * y0 - z0 * z0, m12[ii + perm[jj + perm[kk]]], x0, y0, z0) +
        c(0.6 - x1 * x1 - y1 * y1 - z1 * z1, m12[ii + i1 + perm[jj + j1 + perm[kk + k1]]], x1, y1, z1) +
        c(0.6 - x2 * x2 - y2 * y2 - z2 * z2, m12[ii + i2 + perm[jj + j2 + perm[kk + k2]]], x2, y2, z2) +
        c(0.6 - x3 * x3 - y3 * y3 - z3 * z3, m12[ii + 1 + perm[jj + 1 + perm[kk + 1]]], x3, y3, z3));
    };
  }

  var BG = "#0A0F1E";
  /* 결의 색: 상아(대부분) · 샴페인 금 · 청록 */
  var COLS = ["rgba(239, 230, 210, 0.24)", "rgba(227, 196, 138, 0.32)", "rgba(108, 224, 240, 0.28)"];
  var SPEED = 0.034;      /* 결이 1초에 움직이는 거리 = 표지 높이의 3.4% */
  var FLOW = 0.012;       /* 흐름 무늬 자체가 바뀌는 빠르기 */
  var FADE = 0.06, FADE_EVERY = 0.2;   /* 0.2초마다 6%씩 덮어 지난 결이 약 2초에 절반으로 옅어짐 */
  var SEG = 1.6;          /* 결이 이만큼(px) 움직일 때마다 한 번 긋기 — 느려도 선 밝기가 같도록 */
  var noise = simplex3(23), rnd = mulberry32(5);
  var w = 0, h = 0, P = [], t = 0, fadeAcc = 0;

  function spawn(any) {
    var roll = rnd(), x = rnd() * w, y = rnd() * h;
    return { x: x, y: y, lx: x, ly: y, life: (any ? rnd() : 1) * (10 + rnd() * 14), c: roll < 0.84 ? 0 : roll < 0.95 ? 1 : 2 };
  }
  /* dt초만큼 흐르기: 가끔 화면을 아주 옅게 덮어 지난 결이 천천히 사라지게 하고, 결마다 흐름 방향으로 움직입니다. */
  function step(dt) {
    t += dt; fadeAcc += dt;
    if (fadeAcc >= FADE_EVERY) {
      fadeAcc -= FADE_EVERY;
      ctx.fillStyle = "rgba(10, 15, 30, " + FADE + ")";
      ctx.fillRect(0, 0, w, h);
    }
    var k = 1.45 / h, tz = t * FLOW, v = h * SPEED * dt, seg2 = SEG * SEG;
    ctx.lineWidth = Math.max(0.7, h / 700);
    for (var c = 0; c < 3; c++) {
      ctx.strokeStyle = COLS[c];
      ctx.beginPath();
      for (var i = 0; i < P.length; i++) {
        var p = P[i];
        if (p.c !== c) continue;
        var a = noise(p.x * k, p.y * k, tz) * 3.2 + noise(p.x * k * 2.3, p.y * k * 2.3, tz + 9) * 0.9;
        p.x += Math.cos(a) * v; p.y += Math.sin(a) * v * 0.82; p.life -= dt;
        var dx = p.x - p.lx, dy = p.y - p.ly;
        if (dx * dx + dy * dy >= seg2) { ctx.moveTo(p.lx, p.ly); ctx.lineTo(p.x, p.y); p.lx = p.x; p.ly = p.y; }
        if (p.life <= 0 || p.x < -5 || p.y < -5 || p.x > w + 5 || p.y > h + 5) P[i] = spawn(false);
      }
      ctx.stroke();
    }
  }
  function size() {
    var r = canvas.getBoundingClientRect();
    var nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
    if (nw === w && nh === h) return;
    w = nw; h = nh;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);
    var n = Math.round(Math.min(1800, Math.max(500, w * h / 520)));
    P = [];
    for (var i = 0; i < n; i++) P.push(spawn(true));
    /* 처음 화면부터 결이 보이도록 몇 초를 미리 흘려 둡니다(멈춘 그림 한 장이면 더 길게). */
    for (var s = 0, m = REDUCED ? 360 : 180; s < m; s++) step(1 / 30);
  }

  var raf = 0, last = 0, visible = true, paused = REDUCED;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (dt > 0) step(dt);
  }
  function run() {
    var go = visible && !paused && !document.hidden;
    if (go && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    else if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
  }
  function label() {
    if (!btn) return;
    btn.setAttribute("aria-pressed", paused ? "true" : "false");
    btn.innerHTML = paused
      ? '<span data-lang="ko">재생</span><span data-lang="en">Play</span>'
      : '<span data-lang="ko">일시정지</span><span data-lang="en">Pause</span>';
  }
  if (btn) btn.addEventListener("click", function () { paused = !paused; label(); run(); });
  label();
  size();
  if (window.ResizeObserver) new ResizeObserver(size).observe(canvas);
  else window.addEventListener("resize", size);
  if (window.IntersectionObserver) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; run(); }, { threshold: 0.05 }).observe(el);
  document.addEventListener("visibilitychange", run);
  run();
})();
