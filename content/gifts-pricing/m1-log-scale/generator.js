// Seeded variants: mean price from a log-normal, and log difference -> percent.
const r2 = (x) => Math.round(x * 100) / 100;

export function lognormalMean(rng) {
  const med = [6, 8, 12, 15, 25, 40, 90][Math.floor(rng() * 7)];
  const sigma = [0.3, 0.4, 0.5, 0.6, 0.8][Math.floor(rng() * 5)];
  const mean = med * Math.exp((sigma * sigma) / 2);
  return {
    type: "numeric",
    prompt: `Log-prices for a model are normal with median price **${med} Gram** and $\\sigma = ${sigma}$ (in logs). What is the **mean** price, in Gram?`,
    answer: {
      value: r2(mean), tol: Math.max(0.05, mean * 0.01),
      misconceptions: [
        { value: med, tol: 0.01, feedback: `That's the median, $e^{\\mu}$. The mean adds $\\sigma^2/2$ in the exponent.` },
        { value: r2(med * Math.exp(sigma)), tol: 0.05, feedback: "You added $\\sigma$, not $\\sigma^2/2$." },
        { value: r2(med * Math.exp(sigma * sigma)), tol: 0.05, feedback: "Close: it's $\\sigma^2/2$, not $\\sigma^2$." },
      ],
    },
    unit: "Gram",
    explanation: `Mean $= e^{\\mu + \\sigma^2/2} = ${med} \\times e^{${r2((sigma * sigma) / 2)}} = ${r2(mean)}$.`,
  };
}

export function logToPercent(rng) {
  const d = [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.7, -0.2, -0.3][Math.floor(rng() * 9)];
  const pct = (Math.exp(d) - 1) * 100;
  return {
    type: "numeric",
    prompt: `A gift's log-price is **${d}** above the reference (natural log). By what percent is its price higher? (Negative if lower.)`,
    answer: {
      value: Math.round(pct * 10) / 10, tol: 0.6,
      misconceptions: Math.abs(d) >= 0.2 ? [{ value: d * 100, tol: 0.4, feedback: "The log ≈ percent shortcut fails for big differences. Use $e^{d} - 1$." }] : [],
    },
    unit: "%",
    explanation: `$e^{${d}} - 1 = ${(Math.exp(d) - 1).toFixed(3)}$, so ${pct.toFixed(1)}%.`,
  };
}
