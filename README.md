# GBM and Ornstein–Uhlenbeck · Poisson limit of the multinomial · Markov and Chebyshev

Static page for GitHub Pages: open `index.html`. Everything is computed in the browser.

1. **Processes** – the random walk of the previous homeworks, modified to generate a geometric Brownian motion and a mean-reverting Ornstein–Uhlenbeck process driven by the same noise. Trajectories, variance over time and final distributions are compared with theory. Parameters and seed are adjustable.
2. **Poisson limit** – proof that multinomial counts with `n·p_i = λ_i` fixed converge to independent Poisson variables as n → ∞, with a numerical check.
3. **Inequalities** – proofs of Markov's and Chebyshev's inequalities for discrete, continuous and general distributions, compared with the simulated tail probabilities of part 1.

`index.html` contains its own CSS and JavaScript; only KaTeX (formulas) is loaded from a CDN.
