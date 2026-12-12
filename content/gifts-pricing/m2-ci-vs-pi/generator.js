export function piHalfWidth(rng) {
  const s = [0.25, 0.3, 0.35, 0.4, 0.5][Math.floor(rng() * 5)];
  const n = [16, 25, 49, 100, 400][Math.floor(rng() * 5)];
  const pi = 1.645 * s * Math.sqrt(1 + 1 / n);
  const ci = (1.645 * s) / Math.sqrt(n);
  return {
    type: "numeric",
    prompt: `From **${n}** sales, log-price sd is $s = ${s}$. What is the half-width (in logs) of the **90% prediction interval** for the next sale? Use $z = 1.645$.`,
    answer: {
      value: Math.round(pi * 1000) / 1000, tol: 0.003,
      misconceptions: [{ value: ci, tol: 0.002, feedback: "That's the confidence interval for the average. The next single sale also has its own noise: multiply by $s\\sqrt{1 + 1/n}$, not $s/\\sqrt n$." }],
    },
    explanation: `$1.645 \\times ${s} \\times \\sqrt{1 + 1/${n}} = ${pi.toFixed(3)}$. The CI would be only ${ci.toFixed(3)}.`,
  };
}
