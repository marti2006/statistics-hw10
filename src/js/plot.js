/* Small canvas chart: bands, bars, lines, dots, linear or log y axis. */
(function () {
  "use strict";
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const charts = new Map();

  function ticks(lo, hi, count) {
    const raw = (hi - lo) / count, mag = 10 ** Math.floor(Math.log10(raw)), e = raw / mag;
    const step = (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1) * mag, out = [];
    for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toPrecision(10));
    return out;
  }

  /* o: { x:[lo,hi], y:[lo,hi], log, title, xLabel, height, legend:[{color,label,dash,dot}],
          layers:[{type:"band"|"line"|"bars"|"dots", ...}] } */
  function draw(el, o) {
    let cv = el.querySelector("canvas");
    if (!cv) { cv = document.createElement("canvas"); cv.setAttribute("role", "img"); el.append(cv); }
    cv.setAttribute("aria-label", o.title);
    const W = el.clientWidth, H = o.height || 280, d = window.devicePixelRatio || 1;
    cv.width = W * d; cv.height = H * d; cv.style.width = W + "px"; cv.style.height = H + "px";
    const g = cv.getContext("2d"); g.scale(d, d);
    const ui = css("--font-ui"), m = { l: 44, r: 10, t: 48, b: 38 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
    const ly = v => o.log ? Math.log10(v) : v, [y0, y1] = o.y.map(ly), [x0, x1] = o.x;
    const X = v => m.l + (v - x0) / (x1 - x0) * pw, Y = v => m.t + ph - (ly(v) - y0) / (y1 - y0) * ph;

    g.font = "600 13px " + ui; g.fillStyle = css("--ink"); g.textBaseline = "middle"; g.fillText(o.title, 4, 10);
    g.font = "11px " + ui; g.lineWidth = 1;
    g.textAlign = "right";
    const yt = o.log ? Array.from({ length: Math.floor(y1) - Math.ceil(y0) + 1 }, (_, i) => +(10 ** (Math.ceil(y0) + i)).toPrecision(3)) : ticks(o.y[0], o.y[1], 5);
    yt.forEach(v => {
      const y = Math.round(Y(v)) + .5;
      g.strokeStyle = css("--grid"); g.beginPath(); g.moveTo(m.l, y); g.lineTo(m.l + pw, y); g.stroke();
      g.fillStyle = css("--ink-2"); g.fillText(String(v), m.l - 6, y);
    });
    g.textAlign = "center";
    ticks(x0, x1, Math.max(3, Math.floor(pw / 60))).forEach(v => g.fillText(String(v), X(v), m.t + ph + 11));
    g.fillText(o.xLabel || "", m.l + pw / 2, H - 8);

    g.save(); g.beginPath(); g.rect(m.l, m.t, pw, ph); g.clip();
    o.layers.forEach(L => {
      const c = css(L.color); g.globalAlpha = L.alpha || 1; g.strokeStyle = g.fillStyle = c;
      if (L.type === "band") {
        g.beginPath(); L.x.forEach((v, i) => g.lineTo(X(v), Y(L.hi[i])));
        for (let i = L.x.length - 1; i >= 0; i--) g.lineTo(X(L.x[i]), Y(L.lo[i]));
        g.fill();
      } else if (L.type === "line") {
        g.lineWidth = L.width || 2; g.setLineDash(L.dash ? [6, 4] : []); g.lineJoin = "round";
        g.beginPath(); L.x.forEach((v, i) => { if (!o.log || L.y[i] > 0) g.lineTo(X(v), Y(L.y[i])); }); g.stroke(); g.setLineDash([]);
      } else if (L.type === "bars") {
        L.x.forEach((v, i) => { const a = X(v - L.w / 2), b = X(v + L.w / 2), y = Y(L.y[i]); g.fillRect(a + .5, y, Math.max(1, b - a - 1), m.t + ph - y); });
      } else {
        L.x.forEach((v, i) => { g.beginPath(); g.arc(X(v), Y(L.y[i]), 4, 0, 7); g.fill(); });
      }
      g.globalAlpha = 1;
    });
    g.restore();
    g.strokeStyle = css("--axis"); g.lineWidth = 1; g.beginPath(); g.moveTo(m.l, m.t + ph + .5); g.lineTo(m.l + pw, m.t + ph + .5); g.stroke();

    g.textAlign = "left"; g.font = "12px " + ui; let lx = 4;
    (o.legend || []).forEach(s => {
      g.strokeStyle = g.fillStyle = css(s.color); g.globalAlpha = s.alpha || 1;
      if (s.dot) { g.beginPath(); g.arc(lx + 7, 31, 4, 0, 7); g.fill(); }
      else if (s.block) g.fillRect(lx, 26, 14, 10);
      else { g.lineWidth = 2; g.setLineDash(s.dash ? [4, 3] : []); g.beginPath(); g.moveTo(lx, 31); g.lineTo(lx + 14, 31); g.stroke(); g.setLineDash([]); }
      g.globalAlpha = 1; g.fillStyle = css("--ink"); g.fillText(s.label, lx + 19, 31); lx += g.measureText(s.label).width + 33;
    });
  }

  const ro = new ResizeObserver(es => es.forEach(e => charts.has(e.target) && draw(e.target, charts.get(e.target))));
  window.chart = (id, o) => { const el = document.getElementById(id); charts.set(el, o); draw(el, o); ro.observe(el); };
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => charts.forEach((o, el) => draw(el, o)));
})();
