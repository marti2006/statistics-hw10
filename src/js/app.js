/* Page logic: reads the controls, runs the simulation, fills charts and tables. */
(function () {
  "use strict";
  const C = window.Core, $ = id => document.getElementById(id);
  const f = (v, d = 4) => v !== 0 && Math.abs(v) < 1e-3 ? v.toExponential(2) : v.toFixed(d);
  const num = (id, lo, hi) => { const e = $(id), v = Math.min(hi, Math.max(lo, +e.value || 0)); e.value = v; return v; };
  const rows = (id, data) => { $(id).innerHTML = data.map(r => "<tr>" + r.map((c, i) => `<td${i ? ' class="num"' : ""}>${c}</td>`).join("") + "</tr>").join(""); };

  function histogram(data, lo, hi, bins) {
    const w = (hi - lo) / bins, y = new Array(bins).fill(0);
    data.forEach(v => { const i = Math.floor((v - lo) / w); if (i >= 0 && i < bins) y[i] += 1 / (data.length * w); });
    return { x: y.map((_, i) => lo + (i + .5) * w), y, w };
  }
  const grid = (lo, hi, n = 200) => Array.from({ length: n + 1 }, (_, i) => lo + (hi - lo) * i / n);

  /* ---------- Exercise 1 ---------- */
  function runProcesses() {
    const q = { x0: 1, T: 10, n: 1000, keep: 20,
      mu: num("mu", -0.5, 0.5), sigma: num("sigma", 0.05, 0.8), theta: num("theta", 0.05, 10),
      level: num("level", -5, 5), sigmaOU: num("sigmaOU", 0.05, 2), m: Math.round(num("m", 100, 10000)), seed: Math.round(num("seed", 1, 1e9)) };
    const r = C.simulate(q), t = r.t, T = q.T;
    const gm = t.map(s => C.gbmMean(s, q)), om = t.map(s => C.ouMean(s, q));
    const a = q.mu - q.sigma ** 2 / 2;
    const gq = z => t.map(s => q.x0 * Math.exp(a * s + z * q.sigma * Math.sqrt(s)));
    const oq = z => t.map((s, i) => om[i] + z * Math.sqrt(C.ouVar(s, q)));
    const paths = (p, color) => p.paths.map(y => ({ type: "line", x: t, y, color, alpha: .45, width: 1 }));
    const extent = (...arrs) => { let lo = Infinity, hi = -Infinity; arrs.flat().forEach(v => { if (v < lo) lo = v; if (v > hi) hi = v; }); const p = (hi - lo) * .05; return [lo - p, hi + p]; };
    const panel = (id, p, color, mean, lo, hi, title) => chart(id, {
      title, x: [0, T], y: extent(lo, hi, ...p.paths), xLabel: "t", height: 320,
      legend: [{ color, label: "paths" }, { color: "--ink", dash: true, label: "mean" }, { color, alpha: .25, block: true, label: "95% band" }],
      layers: [{ type: "band", x: t, lo, hi, color, alpha: .15 }, ...paths(p, color), { type: "line", x: t, y: mean, color: "--ink", dash: true }] });
    panel("fig-gbm", r.gbm, "--series-1", gm, gq(-1.96), gq(1.96), "Geometric Brownian motion");
    panel("fig-ou", r.ou, "--series-2", om, oq(-1.96), oq(1.96), "Ornstein–Uhlenbeck");

    chart("fig-same", { title: "One path of each, same noise", x: [0, T], y: extent(r.gbm.paths[0], r.ou.paths[0]), xLabel: "t", height: 300,
      legend: [{ color: "--series-1", label: "GBM" }, { color: "--series-2", label: "OU" }, { color: "--axis", dash: true, label: "OU level m" }],
      layers: [{ type: "line", x: [0, T], y: [q.level, q.level], color: "--axis", dash: true, width: 1.5 },
        { type: "line", x: t, y: r.gbm.paths[0], color: "--series-1", width: 1.5 }, { type: "line", x: t, y: r.ou.paths[0], color: "--series-2", width: 1.5 }] });

    const vt = t.slice(5), gv = vt.map(s => C.gbmVar(s, q)), ov = vt.map(s => C.ouVar(s, q));
    const vmax = Math.max(...gv, ...ov) * 2, vmin = Math.min(...gv, ...ov) / 1.5;
    chart("fig-var", { title: "Variance over time (log scale)", x: [0, T], y: [vmin, vmax], log: true, xLabel: "t", height: 300,
      legend: [{ color: "--series-1", label: "GBM" }, { color: "--series-2", label: "OU" }, { color: "--ink", dash: true, label: "theory" }],
      layers: [{ type: "line", x: vt, y: r.gbm.variance.slice(5), color: "--series-1" }, { type: "line", x: vt, y: r.ou.variance.slice(5), color: "--series-2" },
        { type: "line", x: vt, y: gv, color: "--ink", dash: true, width: 1.2 }, { type: "line", x: vt, y: ov, color: "--ink", dash: true, width: 1.2 }] });

    const la = Math.log(q.x0) + a * T, ls = q.sigma * Math.sqrt(T), os = Math.sqrt(C.ouVar(T, q)), omT = C.ouMean(T, q);
    const hist = (id, data, lo, hi, pdf, color, title) => {
      const h = histogram(data, lo, hi, 40), gx = grid(lo, hi), gy = gx.map(pdf);
      chart(id, { title, x: [lo, hi], y: [0, 1.1 * Math.max(...h.y, ...gy)], xLabel: "value at T", height: 270,
        legend: [{ color, alpha: .55, block: true, label: "simulated" }, { color: "--ink", label: "theoretical density" }],
        layers: [{ type: "bars", x: h.x, y: h.y, w: h.w, color, alpha: .55 }, { type: "line", x: gx, y: gy, color: "--ink", width: 1.8 }] });
    };
    hist("fig-hg", r.gbm.end, 0, Math.exp(la + 2.2 * ls), x => C.lognPdf(x, la, ls), "--series-1", "GBM at T: log-normal");
    hist("fig-ho", r.ou.end, omT - 4 * os, omT + 4 * os, x => C.normPdf(x, omT, os), "--series-2", "OU at T: normal");

    const n = q.n;
    rows("tab-mom", [
      ["GBM, mean", f(r.gbm.mean[n]), f(gm[n])], ["GBM, variance", f(r.gbm.variance[n]), f(C.gbmVar(T, q))],
      ["OU, mean", f(r.ou.mean[n]), f(om[n])], ["OU, variance", f(r.ou.variance[n]), f(C.ouVar(T, q))]]);

    /* Exercise 3: the two inequalities checked on the values simulated above */
    const freq = (d, test) => d.reduce((s, v) => s + (test(v) ? 1 : 0), 0) / d.length;
    const bound = [];
    [2, 3, 5].forEach(c => { const lim = c * gm[n];
      bound.push([`Markov: P(S<sub>T</sub> ≥ ${c}·E[S<sub>T</sub>])`, f(freq(r.gbm.end, v => v >= lim)), f(C.normSf((Math.log(lim) - la) / ls)), f(1 / c)]); });
    [1.5, 2, 3].forEach(k => bound.push([`Chebyshev: P(|X<sub>T</sub> − E[X<sub>T</sub>]| ≥ ${k}σ)`,
      f(freq(r.ou.end, v => Math.abs(v - omT) >= k * os)), f(2 * C.normSf(k)), f(1 / (k * k))]));
    rows("tab-bound", bound);
  }

  /* ---------- Exercise 2 ---------- */
  function runPoisson() {
    const lam = num("lam", 0.2, 9), n = +$("n").value, K = Math.ceil(lam + 4 * Math.sqrt(lam) + 3);
    const k = Array.from({ length: K + 1 }, (_, i) => i), b = C.binomPmf(n, lam / n, K), p = C.poisPmf(lam, K);
    chart("fig-pois", { title: `Count of one category, n = ${n}, p = λ/n = ${+(lam / n).toPrecision(3)}`, x: [-.6, K + .6], y: [0, 1.1 * Math.max(...b, ...p)], xLabel: "k", height: 290,
      legend: [{ color: "--series-1", alpha: .55, block: true, label: "Binomial(n, λ/n)" }, { color: "--series-2", dot: true, label: "Poisson(λ)" }],
      layers: [{ type: "bars", x: k, y: b, w: .8, color: "--series-1", alpha: .55 }, { type: "dots", x: k, y: p, color: "--series-2" }] });
  }
  rows("tab-tv", [10, 30, 100, 1000, 10000].map(n => {
    const [l1, l2, l3] = [0.5, 1.5, 2], L = l1 + l2 + l3, a = l2 / n, b = l3 / n;
    return [n, f(1 - L / n), f(-Math.sqrt(a * b / ((1 - a) * (1 - b)))), f(C.tvDistance(n, L), 5), f(Math.min(1, L * L / n))];
  }));

  ["mu", "sigma", "theta", "level", "sigmaOU", "m", "seed"].forEach(id => $(id).addEventListener("change", runProcesses));
  $("new").addEventListener("click", () => { $("seed").value = 1 + Math.floor(Math.random() * 99999); runProcesses(); });
  ["lam", "n"].forEach(id => $(id).addEventListener("change", runPoisson));
  runProcesses(); runPoisson();
})();
