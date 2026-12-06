// Draws the home-page Skew-T log-p diagram from window.SOUNDING
// (ERA5 profile + most-unstable parcel, see tools/extract_sounding.py).
(function () {
  var S = window.SOUNDING;
  var svg = document.getElementById("skewt");
  if (!S || !svg) return;
  var NS = "http://www.w3.org/2000/svg";
  var PTOP = 100, PBOT = 1050;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var drawn = false;

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(e);
    return e;
  }
  function es(t) { return 6.112 * Math.exp(17.67 * t / (t + 243.5)); }
  function moistStep(t, p, dp) {
    var tk = t + 273.15, r = 0.622 * es(t) / (p - es(t));
    var num = (287.04 * tk + 2.501e6 * r) / p;
    var den = 1005.7 + (2.501e6 * 2.501e6 * r * 0.622) / (287.04 * tk * tk);
    return t - num / den * dp;
  }
  function interpEnv(p, key) {
    var e = S.env;
    for (var i = 0; i < e.length - 1; i++) {
      if (p <= e[i].p && p >= e[i + 1].p) {
        var f = Math.log(e[i].p / p) / Math.log(e[i].p / e[i + 1].p);
        return e[i][key] + f * (e[i + 1][key] - e[i][key]);
      }
    }
    return null;
  }

  function draw() {
    var W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);

    var narrow = W < 560;
    var padL = narrow ? 34 : 46, padB = 22, barbW = narrow ? 34 : 56;
    var plotW = W - padL - barbW, plotH = H - padB - 6;
    // Centre the sounding: 30 degC at the ground sits at 62% of the width,
    // -65 degC at 100 hPa at 30%.
    var s = plotW * 0.6 / 95;                          // px per degC
    var k = 0.28 * plotW / plotH;                      // skew
    var TLO = 30 - 0.62 * plotW / s;
    var lnSpan = Math.log(PBOT / PTOP);

    function h(p) { return Math.log(PBOT / p) / lnSpan * plotH; }
    function X(t, p) { return padL + (t - TLO) * s + k * h(p); }
    function Y(p) { return 6 + plotH - h(p); }
    function path(pts) {
      return pts.map(function (q, i) { return (i ? "L" : "M") + q[0].toFixed(1) + " " + q[1].toFixed(1); }).join("");
    }

    var clip = el("clipPath", { id: "plot" }, el("defs", {}));
    el("rect", { x: padL, y: 6, width: plotW, height: plotH }, clip);
    var grid = el("g", { "clip-path": "url(#plot)", class: "sk-grid" });

    // isotherms every 10 degC
    for (var t = -140; t <= 50; t += 10) {
      el("line", { x1: X(t, PBOT), y1: Y(PBOT), x2: X(t, PTOP), y2: Y(PTOP),
        class: t === 0 ? "sk-iso sk-zero" : "sk-iso" }, grid);
    }
    // dry adiabats
    for (var th = -60; th <= 220; th += 10) {
      var pts = [];
      for (var p = PBOT; p >= PTOP; p -= 10) pts.push([X((th + 273.15) * Math.pow(p / 1000, 0.2857) - 273.15, p), Y(p)]);
      el("path", { d: path(pts), class: "sk-dry" }, grid);
    }
    // moist adiabats
    for (var t0 = -25; t0 <= 40; t0 += 5) {
      var tt = t0, mp = [];
      for (var pm = 1000; pm >= 200; pm -= 5) { mp.push([X(tt, pm), Y(pm)]); tt = moistStep(tt, pm, 5); }
      el("path", { d: path(mp), class: "sk-moist" }, grid);
    }
    // isobars and labels
    [1000, 850, 700, 500, 400, 300, 200, 100].forEach(function (pb) {
      if (narrow && (pb === 400 || pb === 200)) return;
      el("line", { x1: padL, x2: padL + plotW, y1: Y(pb), y2: Y(pb), class: "sk-bar" });
      var lab = el("text", { x: padL - 6, y: Y(pb) + 4, class: "sk-lab", "text-anchor": "end" });
      lab.textContent = pb;
    });
    // temperature labels along the bottom
    for (var tl = -60; tl <= 50; tl += narrow ? 20 : 10) {
      var xl = X(tl, PBOT);
      if (xl < padL + 8 || xl > padL + plotW - 8) continue;
      var tx = el("text", { x: xl, y: H - 6, class: "sk-lab", "text-anchor": "middle" });
      tx.textContent = tl + "°";
    }

    // CAPE: where the parcel is warmer than the environment
    var par = S.parcel, warm = [];
    par.forEach(function (q) {
      var te = interpEnv(q[0], "t");
      if (te !== null && q[1] > te) warm.push([q[0], q[1], te]);
    });
    var cape = null;
    if (warm.length > 2) {
      var up = warm.map(function (w) { return [X(w[1], w[0]), Y(w[0])]; });
      var down = warm.slice().reverse().map(function (w) { return [X(w[2], w[0]), Y(w[0])]; });
      cape = el("path", { d: path(up.concat(down)) + "Z", class: "sk-cape", "clip-path": "url(#plot)" });
    }

    var data = el("g", { "clip-path": "url(#plot)" });
    var parcel = el("path", { d: path(par.map(function (q) { return [X(q[1], q[0]), Y(q[0])]; })), class: "sk-parcel" }, data);
    var td = el("path", { d: path(S.env.map(function (e) { return [X(e.td, e.p), Y(e.p)]; })), class: "sk-td" }, data);
    var tc = el("path", { d: path(S.env.map(function (e) { return [X(e.t, e.p), Y(e.p)]; })), class: "sk-t" }, data);

    // hodograph inset, top right of the diagram: 0-10 km, coloured by height band
    var es_ = document.documentElement.lang === "es";
    var HS = narrow ? Math.min(124, plotW * 0.4) : Math.max(150, Math.min(270, plotH * 0.46));
    var hx = padL + plotW - HS - (narrow ? 6 : 16), hy = 6 + (narrow ? 6 : 16);
    var hodo = el("g", { class: "sk-hodo" });
    el("rect", { x: hx, y: hy, width: HS, height: HS, rx: 3, class: "sk-hodo-bg" }, hodo);
    var prof = S.env.filter(function (e) { return e.z <= 10000; });
    var top10 = S.env.filter(function (e) { return e.z > 10000; })[0];
    function lerpZ(a, b, z) { var f = (z - a.z) / (b.z - a.z); return { z: z, u: a.u + f * (b.u - a.u), v: a.v + f * (b.v - a.v) }; }
    if (top10) prof.push(lerpZ(prof[prof.length - 1], top10, 10000));
    // frame the trace (plus origin and storm motion), not the whole circle
    var rmx = S.bunkers ? S.bunkers.rm : null;
    var us = prof.map(function (e) { return e.u; }).concat([0]), vs = prof.map(function (e) { return e.v; }).concat([0]);
    if (rmx) { us.push(rmx[0]); vs.push(rmx[1]); }
    var u0 = Math.min.apply(null, us), u1 = Math.max.apply(null, us);
    var v0 = Math.min.apply(null, vs), v1 = Math.max.apply(null, vs);
    var pad = narrow ? 14 : 24, span = Math.max(u1 - u0, v1 - v0, 10);
    var sc = (HS - 2 * pad) / span;
    var cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    function HX(u) { return hx + HS / 2 + (u - cu) * sc; }
    function HY(v) { return hy + HS / 2 + 6 - (v - cv) * sc; }
    var hclip = el("clipPath", { id: "hodoclip" }, svg.querySelector("defs"));
    el("rect", { x: hx, y: hy, width: HS, height: HS, rx: 3 }, hclip);
    var rings = el("g", { "clip-path": "url(#hodoclip)" }, hodo);
    el("line", { x1: hx, x2: hx + HS, y1: HY(0), y2: HY(0), class: "sk-haxis" }, rings);
    el("line", { y1: hy, y2: hy + HS, x1: HX(0), x2: HX(0), class: "sk-haxis" }, rings);
    var farthest = Math.sqrt(Math.pow(Math.max(Math.abs(u0), Math.abs(u1)), 2) + Math.pow(Math.max(Math.abs(v0), Math.abs(v1)), 2));
    var step = farthest > 45 ? 20 : 10;
    for (var r = step; r <= farthest + step; r += step) {
      el("circle", { cx: HX(0), cy: HY(0), r: r * sc, class: "sk-ring" }, rings);
      var lx = HX(0) + 3, ly = HY(-r) - 3;           // along the southward axis, clear of the trace
      if (ly < hy + HS - 18 && ly > hy + 22 && lx < hx + HS - 12) {
        var rl = el("text", { x: lx, y: ly, class: "sk-hlab" }, rings);
        rl.textContent = r;
      }
    }
    var unit = el("text", { x: hx + HS - 8, y: hy + HS - 8, class: "sk-hlab", "text-anchor": "end" }, hodo);
    unit.textContent = "m/s";
    var title = el("text", { x: hx + 8, y: hy + 15, class: "sk-htitle" }, hodo);
    title.textContent = es_ ? "Hodógrafa" : "Hodograph";
    // split the trace at 1, 3 and 6 km so each band is one continuous path
    var bands = [[0, 1000, "sk-h1"], [1000, 3000, "sk-h2"], [3000, 6000, "sk-h3"], [6000, 10000, "sk-h4"]];
    var hodoPaths = [];
    bands.forEach(function (b) {
      var pts = [];
      for (var i = 0; i < prof.length; i++) {
        var e = prof[i];
        if (i > 0 && prof[i - 1].z < b[0] && e.z > b[0]) pts.push(lerpZ(prof[i - 1], e, b[0]));
        if (e.z >= b[0] && e.z <= b[1]) pts.push(e);
        if (i > 0 && prof[i - 1].z < b[1] && e.z > b[1]) { pts.push(lerpZ(prof[i - 1], e, b[1])); break; }
      }
      if (pts.length < 2) return;
      hodoPaths.push(el("path", { d: path(pts.map(function (q) { return [HX(q.u), HY(q.v)]; })), class: "sk-htrace " + b[2] }, hodo));
      var end = pts[pts.length - 1];
      if (!narrow || b[1] === 10000) {
        var lxk = HX(end.u), fits = lxk + 34 < hx + HS;
        var tl_ = el("text", { x: fits ? lxk + 5 : lxk - 4, y: HY(end.v) - (fits ? 5 : 9), "text-anchor": fits ? "start" : "end", class: "sk-hlab sk-hkm" }, hodo);
        tl_.textContent = (b[1] / 1000) + (b[1] === 10000 ? " km" : "");
      }
    });
    if (rmx) {
      el("circle", { cx: HX(rmx[0]), cy: HY(rmx[1]), r: 4.5, class: "sk-rm" }, hodo);
      var rmt = el("text", { x: HX(rmx[0]) + 7, y: HY(rmx[1]) + 4, class: "sk-hlab sk-rmlab" }, hodo);
      rmt.textContent = narrow ? "RM" : (es_ ? "Bunkers RM" : "Bunkers RM");
    }

    // wind barbs, about every 50 hPa
    var bx = padL + plotW + barbW / 2, lastY = 1e9, L = narrow ? 20 : 26;
    el("line", { x1: bx, x2: bx, y1: Y(PTOP), y2: Y(PBOT), class: "sk-barbaxis" });
    S.env.forEach(function (e) {
      if (lastY - Y(e.p) < (narrow ? 26 : 30) || e.p < PTOP + 8) return;
      lastY = Y(e.p);
      var spd = Math.sqrt(e.u * e.u + e.v * e.v) * 1.94384;
      var y = Y(e.p);
      if (spd < 2.5) { el("circle", { cx: bx, cy: y, r: 3, class: "sk-calm" }); return; }
      var ang = Math.atan2(-e.u, -e.v);                  // direction the wind comes from
      var dx = Math.sin(ang), dy = -Math.cos(ang);
      var g = el("g", { class: "sk-barb" });
      var tipx = bx + dx * L, tipy = y + dy * L;
      el("line", { x1: bx, y1: y, x2: tipx, y2: tipy }, g);
      var px = -dy, py = dx, n = Math.round(spd / 5) * 5, pos = 0, step = L / 7, fl = L * 0.45;
      function at(d) { return [tipx - dx * d, tipy - dy * d]; }
      while (n >= 50) {
        var a = at(pos), b = at(pos + step * 1.4);
        el("path", { d: "M" + a[0] + " " + a[1] + "L" + (a[0] + px * fl) + " " + (a[1] + py * fl) + "L" + b[0] + " " + b[1] + "Z", class: "sk-flag" }, g);
        pos += step * 1.8; n -= 50;
      }
      while (n >= 10) {
        var c = at(pos);
        el("line", { x1: c[0], y1: c[1], x2: c[0] + px * fl + dx * 4, y2: c[1] + py * fl + dy * 4 }, g);
        pos += step; n -= 10;
      }
      if (n >= 5) {
        if (pos === 0) pos = step;
        var d5 = at(pos);
        el("line", { x1: d5[0], y1: d5[1], x2: d5[0] + px * fl / 2 + dx * 2, y2: d5[1] + py * fl / 2 + dy * 2 }, g);
      }
    });

    // one orchestrated reveal on first draw: the curves rise like the balloon
    if (!drawn && !reduce) {
      [tc, td, parcel].forEach(function (pth, i) {
        var len = pth.getTotalLength();
        pth.style.strokeDasharray = len;
        pth.style.strokeDashoffset = len;
        pth.getBoundingClientRect();
        pth.style.transition = "stroke-dashoffset 1.8s cubic-bezier(.3,.1,.2,1) " + (i * 0.25) + "s";
        pth.style.strokeDashoffset = 0;
      });
      hodoPaths.forEach(function (pth, i) {
        var len = pth.getTotalLength();
        pth.style.strokeDasharray = len;
        pth.style.strokeDashoffset = len;
        pth.getBoundingClientRect();
        pth.style.transition = "stroke-dashoffset 0.5s linear " + (0.8 + i * 0.5) + "s";
        pth.style.strokeDashoffset = 0;
      });
      if (cape) {
        cape.style.opacity = 0;
        cape.getBoundingClientRect();
        cape.style.transition = "opacity 0.9s ease 1.9s";
        cape.style.opacity = 1;
      }
    }
    drawn = true;
  }

  var ro = new ResizeObserver(draw);
  ro.observe(svg);
})();
