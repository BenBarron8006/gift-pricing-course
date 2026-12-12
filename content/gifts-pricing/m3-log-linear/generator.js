export function dummyPercent(rng) {
  const b = [0.08, 0.15, 0.25, 0.3, 0.45, 0.6, -0.2][Math.floor(rng() * 7)];
  const v = (Math.exp(b) - 1) * 100;
  return {
    type: "numeric",
    prompt: `In a log-price regression, the dummy for a backdrop has coefficient **${b}**. By what percent do items with that backdrop sell above the reference backdrop, all else equal?`,
    answer: { value: Math.round(v * 10) / 10, tol: 0.6, misconceptions: Math.abs(b) >= 0.15 ? [{ value: b * 100, tol: 0.4, feedback: "That's the coefficient read as a percent. On the log scale, the effect is $e^{b} - 1$." }] : [] },
    unit: "%",
    explanation: `$e^{${b}} - 1 = ${(v / 100).toFixed(3)}$.`,
  };
}

export function elasticity(rng) {
  const b = [-0.25, -0.3, -0.35, -0.4, -0.5][Math.floor(rng() * 5)];
  const f = [2, 3, 4][Math.floor(rng() * 3)];
  const v = (Math.exp(-b * Math.log(f)) - 1) * 100;
  return {
    type: "numeric",
    prompt: `$\\log(\\text{price}) = \\beta_0 + ${b}\\,\\log(\\text{rarity})$. A model is **${f}× rarer** than another (its ‰ is 1/${f} as large). How much pricier is it, in %?`,
    answer: { value: Math.round(v * 10) / 10, tol: 0.8, misconceptions: [{ value: -b * 100, tol: 0.5, feedback: "That's the effect of a 1-unit change in log-rarity treated as a percent. Being $f$× rarer changes log-rarity by $-\\log f$." }] },
    unit: "%",
    explanation: `$\\Delta y = ${b} \\times \\log(1/${f}) = ${(-b * Math.log(f)).toFixed(3)}$, so $e^{\\Delta y} - 1 = ${(v / 100).toFixed(3)}$.`,
  };
}
