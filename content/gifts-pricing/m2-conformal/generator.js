export function conformalRank(rng) {
  const n = [19, 49, 99, 199, 499][Math.floor(rng() * 5)];
  const alpha = [0.1, 0.2, 0.05][Math.floor(rng() * 3)];
  const k = Math.ceil((n + 1) * (1 - alpha));
  return {
    type: "numeric",
    prompt: `You have **${n}** calibration scores and want a **${Math.round((1 - alpha) * 100)}%** split-conformal interval. Which order statistic is $q$? (Give $k$ for "the $k$-th smallest score".)`,
    answer: {
      value: k, tol: 0,
      misconceptions: [{ value: Math.ceil(n * (1 - alpha)), tol: 0, feedback: "Use $(n+1)(1-\\alpha)$, not $n(1-\\alpha)$: the new point is the $(n+1)$-th." }].filter((m) => m.value !== k),
    },
    explanation: `$\\lceil (${n} + 1)(1 - ${alpha}) \\rceil = ${k}$.`,
  };
}
