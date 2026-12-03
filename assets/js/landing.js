/* 첫 화면 맨 앞의 표지 '성좌'
 * 연구 키워드가 별이 되어 떠 있고, 디지털인문학 · 정신분석 · 미국문학 · 영화의 네 별자리가 차례로
 * 선을 그으며 이름을 드러냈다가 희미해집니다. 마지막에는 '서사–연결망', '응시–영화'처럼
 * 주제와 주제를 잇는 긴 선이 지나갑니다. 사진 없이 캔버스로 그리고, 별 이름은 연보의 키워드입니다.
 * - 빠르기는 실제 시간 기준입니다. 별자리 하나가 STEP초마다 차례로 켜지고(한 바퀴 STEP × 5초),
 *   별은 아주 조금씩 떠다닙니다.
 * - 넓은 화면에서는 왼쪽 아래 이름을 피해 오른쪽과 위에 놓고, 세로로 긴 휴대폰에서는 별자리마다
 *   화면 위쪽의 자리(PBOX)를 따로 정해 이름끼리 겹치지 않게 합니다.
 * - 영어 보기에서는 별 이름도 영어로 바뀝니다.
 * - 표지가 화면에 보이고 탭이 열려 있을 때만 움직이고, 오른쪽 위 단추로 멈출 수 있습니다.
 *   '움직임 줄이기'를 켠 기기에서는 멈춘 그림 한 장만 그립니다. */
(function () {
  "use strict";
  var el = document.getElementById("cover");
  if (!el) return;
  var canvas = el.querySelector("canvas"), btn = el.querySelector(".cover-pp");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var root = document.documentElement;
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SANS = '"IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(e0, e1, x) { var t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }

  /* 별자리: 색(주제), 별 [한국어, 영어, x, y, 크기] — x · y는 가로로 넓은 화면 기준 0~1, 선은 별 번호 쌍 */
  var GROUPS = [
    { c: "108, 224, 240", nodes: [["디지털인문학", "Digital Humanities", .57, .53, 1.25], ["연결망", "Networks", .67, .62, 1], ["의미연결망", "Semantic networks", .77, .54, .9], ["지형도", "Topography", .87, .63, .9], ["데이터", "Data", .62, .75, .8], ["AI", "AI", .78, .76, .8], ["교육", "Education", .93, .50, .75]],
      edges: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [5, 3], [2, 6]] },
    { c: "179, 161, 240", nodes: [["라캉", "Lacan", .71, .19, 1.15], ["정신분석", "Psychoanalysis", .79, .28, 1], ["욕망", "Desire", .66, .32, 1], ["응시", "The Gaze", .85, .14, .85], ["실재", "The Real", .90, .34, .8], ["윤리", "Ethics", .75, .41, .75]],
      edges: [[0, 1], [1, 2], [0, 3], [1, 4], [2, 5], [4, 5]] },
    { c: "227, 196, 138", nodes: [["포크너", "Faulkner", .45, .15, 1.05], ["서사", "Narrative", .53, .28, 1.1], ["영미문학", "English Studies", .38, .27, .9], ["인종", "Race", .47, .39, .75]],
      edges: [[0, 1], [0, 2], [1, 3], [2, 3]] },
    { c: "229, 154, 174", nodes: [["영화", "Film", .17, .13, 1], ["폭력", "Violence", .26, .22, .8], ["봉준호", "Bong Joon-ho", .10, .24, .75]],
      edges: [[0, 1], [0, 2], [2, 1]] }
  ];
  /* 세로 화면(휴대폰)에서 별자리마다 차지할 자리 [x0, x1, y0, y1] — 순서는 GROUPS와 같음 */
  var PBOX = [[0.10, 0.84, 0.47, 0.64], [0.12, 0.80, 0.27, 0.42], [0.56, 0.86, 0.07, 0.22], [0.08, 0.36, 0.08, 0.18]];
  var BOX = GROUPS.map(function (g) {
    var us = g.nodes.map(function (n) { return n[2]; }), vs = g.nodes.map(function (n) { return n[3]; });
    return [Math.min.apply(null, us), Math.max.apply(null, us), Math.min.apply(null, vs), Math.max.apply(null, vs)];
  });
  /* 주제를 건너는 선: 서사–연결망, 응시–영화, 욕망–서사, 포크너–정신분석 */
  var CROSS = [[[2, 1], [0, 1]], [[1, 3], [3, 0]], [[1, 2], [2, 1]], [[2, 0], [1, 1]]];
  var STEP = 7, CYCLE = STEP * 5, START = 4.5;

  var rnd = mulberry32(7);
  var PH = GROUPS.map(function (g) { return g.nodes.map(function () { return [rnd() * 6.283, rnd() * 6.283]; }); });
  var w = 0, h = 0, portrait = false, dust = [], t = START;

  function env(k) {
    var l = ((t - k * STEP) % CYCLE + CYCLE) % CYCLE;
    return { draw: smooth(0, 3.2, l), glow: l < 7.5 ? smooth(0, 1.5, l) : 1 - smooth(7.5, 11, l), on: l < 11 };
  }
  function pos(gi, ni) {
    var n = GROUPS[gi].nodes[ni], ph = PH[gi][ni];
    var u = n[2] + 0.006 * Math.sin(t * 0.11 + ph[0]) + 0.008 * Math.sin(t * 0.018);
    var v = n[3] + 0.006 * Math.cos(t * 0.09 + ph[1]) + 0.004 * Math.cos(t * 0.014);
    if (portrait) {   /* 휴대폰: 별자리를 제 자리 상자 안으로 옮겨 늘이고 줄임 */
      var b = BOX[gi], pb = PBOX[gi];
      u = pb[0] + (u - b[0]) / (b[1] - b[0]) * (pb[1] - pb[0]);
      v = pb[2] + (v - b[2]) / (b[3] - b[2]) * (pb[3] - pb[2]);
    }
    return [u * w, v * h];
  }
  function line(p, q, col, a, frac, lw) {
    ctx.strokeStyle = "rgba(" + col + "," + a.toFixed(3) + ")";
    ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    ctx.lineTo(p[0] + (q[0] - p[0]) * frac, p[1] + (q[1] - p[1]) * frac);
    ctx.stroke();
  }

  function draw() {
    var scale = Math.min(w, 1600) / 1100, i;
    /* 밤하늘 */
    ctx.fillStyle = "#0A0F1E"; ctx.fillRect(0, 0, w, h);
    var R = Math.max(w, h);
    var g1 = ctx.createRadialGradient(w * 0.74, h * 0.28, 0, w * 0.74, h * 0.28, R * 0.7);
    g1.addColorStop(0, "rgba(28, 40, 84, 0.85)"); g1.addColorStop(1, "rgba(10, 15, 30, 0)");
    ctx.fillStyle = g1; ctx.fillRect(0, 0, w, h);
    var g2 = ctx.createRadialGradient(w * 0.15, h * 1.05, 0, w * 0.15, h * 1.05, R * 0.5);
    g2.addColorStop(0, "rgba(90, 70, 150, 0.22)"); g2.addColorStop(1, "rgba(10, 15, 30, 0)");
    ctx.fillStyle = g2; ctx.fillRect(0, 0, w, h);
    /* 잔별: 아주 천천히 왼쪽으로 흐르며 반짝임 */
    for (i = 0; i < dust.length; i++) {
      var d = dust[i];
      var x = ((d.x - t * 0.0012 * d.d) % 1 + 1) % 1 * w, y = d.y * h;
      var a = d.a * (0.55 + 0.45 * Math.sin(t * d.f + d.p));
      ctx.fillStyle = "rgba(220, 230, 255," + a.toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(x, y, (d.big ? 1.3 : 0.7) * d.d * (scale + 0.3), 0, 6.283); ctx.fill();
    }
    /* 별자리 선: 늘 옅게 보이고, 차례가 오면 밝은 선이 별에서 별로 그어짐 */
    GROUPS.forEach(function (g, gi) {
      var e = env(gi);
      g.edges.forEach(function (ed, k) {
        var p = pos(gi, ed[0]), q = pos(gi, ed[1]);
        line(p, q, g.c, 0.10, 1, Math.max(0.6, 0.8 * scale));
        if (e.on) {
          var f = clamp(e.draw * g.edges.length - k * 0.55, 0, 1);
          if (f > 0) line(p, q, g.c, 0.62 * e.glow, f, Math.max(0.8, 1.1 * scale));
        }
      });
    });
    var ce = env(4);
    CROSS.forEach(function (cr, k) {
      var p = pos(cr[0][0], cr[0][1]), q = pos(cr[1][0], cr[1][1]);
      line(p, q, "227, 196, 138", 0.05, 1, Math.max(0.5, 0.7 * scale));
      if (ce.on) {
        var f = clamp(ce.draw * 2.2 - k * 0.35, 0, 1);
        if (f > 0) line(p, q, "236, 224, 196", 0.5 * ce.glow, f, Math.max(0.7, 0.9 * scale));
      }
    });
    /* 별과 이름 */
    var en = root.getAttribute("lang") === "en";
    var fs = clamp(Math.round(10 + w / 220), 11, 15);
    ctx.font = "400 " + fs + "px " + SANS; ctx.textBaseline = "middle";
    GROUPS.forEach(function (g, gi) {
      var e = env(gi), lab = e.on ? e.glow : 0;
      g.nodes.forEach(function (n, ni) {
        var p = pos(gi, ni), r = (1.6 + 1.6 * n[4]) * (scale * 0.8 + 0.3);
        var tw = 0.78 + 0.22 * Math.sin(t * 0.8 + PH[gi][ni][0]);
        var glow = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 7);
        glow.addColorStop(0, "rgba(" + g.c + "," + ((0.30 + 0.35 * lab) * tw).toFixed(3) + ")");
        glow.addColorStop(1, "rgba(" + g.c + ",0)");
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(p[0], p[1], r * 7, 0, 6.283); ctx.fill();
        ctx.fillStyle = "rgba(245, 248, 255," + (0.75 + 0.25 * tw).toFixed(3) + ")";
        ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.283); ctx.fill();
        if (lab > 0.01) {
          var name = en ? n[1] : n[0], gap = r * 2.6, tw2 = ctx.measureText(name).width;
          var left = p[0] + gap + tw2 > w - 12;   /* 오른쪽 끝에 닿으면 이름을 별 왼쪽에 */
          ctx.textAlign = left ? "right" : "left";
          ctx.fillStyle = "rgba(230, 236, 248," + (0.85 * lab).toFixed(3) + ")";
          ctx.fillText(name, left ? p[0] - gap : p[0] + gap, p[1] - r * 0.2);
        }
      });
    });
    ctx.textAlign = "left";
  }

  function size() {
    var r = canvas.getBoundingClientRect();
    var nw = Math.max(1, Math.round(r.width)), nh = Math.max(1, Math.round(r.height));
    if (nw === w && nh === h) return;
    w = nw; h = nh; portrait = w < h * 0.9;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var dr = mulberry32(11), n = Math.round(w * h / 1400);
    dust = [];
    for (var i = 0; i < n; i++) dust.push({ x: dr(), y: dr(), d: 0.25 + dr() * 0.75, a: 0.15 + dr() * 0.55, f: 0.3 + dr() * 1.2, p: dr() * 6.28, big: dr() < 0.05 });
    draw();
  }

  var raf = 0, last = 0, visible = true, paused = REDUCED;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; t += dt; draw();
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
  /* 멈춘 그림일 때도 글꼴이 늦게 오거나 언어를 바꾸면 다시 그림 */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!raf) draw(); });
  new MutationObserver(function () { if (!raf) draw(); }).observe(root, { attributes: true, attributeFilter: ["lang"] });
  run();
})();
