const r3 = (x) => Math.round(x * 1000) / 1000;

export function normalUpdate(rng) {
  const n = [1, 2, 3, 5, 8, 20][Math.floor(rng() * 6)];
  const rbar = [0.2, 0.3, 0.4, 0.5, -0.3][Math.floor(rng() * 5)];
  const sigma = [0.2, 0.25, 0.3][Math.floor(rng() * 3)];
  const tau = [0.15, 0.2, 0.3][Math.floor(rng() * 3)];
  const w = n / (n + (sigma * sigma) / (tau * tau));
  return {
    type: "numeric",
    prompt: `Prior on a backdrop premium: $N(0, ${tau}^2)$. Its **${n}** sales have average residual **${rbar}**, noise sd $\\sigma = ${sigma}$. What is the posterior mean of the premium?`,
    answer: {
      value: r3(w * rbar), tol: 0.004,
      misconceptions: [
        { value: rbar, tol: 0.002, feedback: "That ignores the prior. The posterior is a precision-weighted average of 0 and the data." },
        { value: r3((1 - w) * rbar), tol: 0.002, feedback: "You swapped the weights: the data's weight is $n/(n + \\sigma^2/\\tau^2)$." },
      ].filter((m) => Math.abs(m.value - w * rbar) > 0.005),
    },
    explanation: `Weight on data $= ${n}/(${n} + ${sigma}^2/${tau}^2) = ${r3(w)}$, so $${r3(w)} \\times ${rbar} = ${r3(w * rbar)}$.`,
  };
}

export function betaUpdate(rng) {
  const a = [1, 2, 3][Math.floor(rng() * 3)];
  const b = [1, 2, 3][Math.floor(rng() * 3)];
  const n = [5, 10, 20][Math.floor(rng() * 3)];
  const k = Math.floor(rng() * (n + 1));
  const m = (a + k) / (a + b + n);
  return {
    type: "numeric",
    prompt: `Prior on a 24-hour sell-through rate: $\\text{Beta}(${a}, ${b})$. You list ${n} items and **${k}** sell within 24 hours. Posterior mean of the rate? (Decimal.)`,
    answer: {
      value: r3(m), tol: 0.003,
      misconceptions: [{ value: r3(k / n), tol: 0.002, feedback: "That's the MLE $k/n$. The prior adds $a$ pseudo-successes and $b$ pseudo-failures." }].filter((x) => Math.abs(x.value - m) > 0.004),
    },
    explanation: `Posterior $\\text{Beta}(${a + k}, ${b + n - k})$, mean $${a + k}/${a + b + n} = ${r3(m)}$.`,
  };
}
