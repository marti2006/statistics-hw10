/* Numerical core: random numbers, process simulation, distributions. No DOM. */
(function (root) {
  "use strict";

  // Seeded uniform generator (sfc32), same as in the previous homework
  function rng(seed) {
    let a = seed >>> 0, b = 0x9E3779B9, c = 0x243F6A88, d = 1;
    const next = () => {
      const t = (((a + b) | 0) + d) | 0;
      d = (d + 1) | 0;
      a = b ^ (b >>> 9);
      b = (c + (c << 3)) | 0;
      c = (c << 21) | (c >>> 11);
      c = (c + t) | 0;
      return (t >>> 0) / 4294967296;
    };
    for (let i = 0; i < 15; i++) next();
    return next;
  }

  // Standard normal generator (Box-Muller)
  function gaussian(rand) {
    let spare = null;
    return () => {
      if (spare !== null) { const z = spare; spare = null; return z; }
      const R = Math.sqrt(-2 * Math.log(1 - rand())), a = 2 * Math.PI * rand();
      spare = R * Math.sin(a);
      return R * Math.cos(a);
    };
  }

  /* Simulate m trajectories of both processes on n steps of [0, T].
     The same noise xi drives GBM and OU. Both updates are exact in law.
     Returns the first `keep` paths, and mean/variance over the m paths at each step. */
  function simulate({ x0, mu, sigma, theta, level, sigmaOU, T, n, m, seed, keep }) {
    const dt = T / n, xi = gaussian(rng(seed));
    const drift = (mu - sigma * sigma / 2) * dt, vol = sigma * Math.sqrt(dt);
    const decay = Math.exp(-theta * dt);
    const sd = sigmaOU * Math.sqrt((1 - decay * decay) / (2 * theta));
    const make = () => ({ paths: [], end: new Float64Array(m), s1: new Float64Array(n + 1), s2: new Float64Array(n + 1) });
    const gbm = make(), ou = make();
    for (let j = 0; j < m; j++) {
      let s = x0, x = x0;
      const ps = j < keep ? [s] : null, px = j < keep ? [x] : null;
      for (let k = 1; k <= n; k++) {
        const z = xi();
        s *= Math.exp(drift + vol * z);                 // geometric Brownian motion
        x = level + (x - level) * decay + sd * z;       // Ornstein-Uhlenbeck
        gbm.s1[k] += s; gbm.s2[k] += s * s;
        ou.s1[k] += x; ou.s2[k] += x * x;
        if (ps) { ps.push(s); px.push(x); }
      }
      gbm.end[j] = s; ou.end[j] = x;
      if (ps) { gbm.paths.push(ps); ou.paths.push(px); }
    }
    for (const p of [gbm, ou]) {
      p.mean = Array.from(p.s1, v => v / m);
      p.variance = Array.from(p.s2, (v, k) => Math.max(0, (v - p.s1[k] * p.s1[k] / m) / (m - 1)));
      p.mean[0] = x0; p.variance[0] = 0;
    }
    return { gbm, ou, t: Array.from({ length: n + 1 }, (_, k) => k * dt) };
  }

  // Theoretical moments
  const gbmMean = (t, q) => q.x0 * Math.exp(q.mu * t);
  const gbmVar = (t, q) => q.x0 ** 2 * Math.exp(2 * q.mu * t) * Math.expm1(q.sigma ** 2 * t);
  const ouMean = (t, q) => q.level + (q.x0 - q.level) * Math.exp(-q.theta * t);
  const ouVar = (t, q) => q.sigmaOU ** 2 * -Math.expm1(-2 * q.theta * t) / (2 * q.theta);

  const normPdf = (x, mu, s) => Math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
  const lognPdf = (x, mu, s) => x <= 0 ? 0 : normPdf(Math.log(x), mu, s) / x;

  // Upper normal tail P(Z > x): series for |x| < 3, continued fraction beyond
  function normSf(x) {
    if (x < 0) return 1 - normSf(-x);
    const phi = normPdf(x, 0, 1);
    if (x < 3) {
      let term = x, sum = x;
      for (let k = 3; Math.abs(term) > 1e-17 && k < 300; k += 2) { term *= x * x / k; sum += term; }
      return 0.5 - phi * sum;
    }
    let f = x;
    for (let k = 120; k >= 1; k--) f = x + k / f;
    return phi / f;
  }

  // Binomial(n, lambda/n) and Poisson(lambda) probabilities for k = 0..K, by recurrence
  function binomPmf(n, p, K) {
    const out = [p < 1 ? Math.exp(n * Math.log1p(-p)) : (n === 0 ? 1 : 0)];
    for (let k = 1; k <= K; k++) out.push(k > n ? 0 : out[k - 1] * (n - k + 1) / k * p / (1 - p));
    return out;
  }
  function poisPmf(lam, K) {
    const out = [Math.exp(-lam)];
    for (let k = 1; k <= K; k++) out.push(out[k - 1] * lam / k);
    return out;
  }
  // Total variation distance between Binomial(n, lam/n) and Poisson(lam)
  function tvDistance(n, lam) {
    const K = Math.ceil(lam + 12 * Math.sqrt(lam) + 30);
    const b = binomPmf(n, lam / n, K), q = poisPmf(lam, K);
    return 0.5 * b.reduce((s, v, k) => s + Math.abs(v - q[k]), 0);
  }

  root.Core = { rng, gaussian, simulate, gbmMean, gbmVar, ouMean, ouVar, normPdf, lognPdf, normSf, binomPmf, poisPmf, tvDistance };
})(typeof window !== "undefined" ? window : globalThis);
