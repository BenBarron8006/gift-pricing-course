export function standardError(rng) {
  const sigma = [0.2, 0.25, 0.3, 0.4, 0.5, 0.6][Math.floor(rng() * 6)];
  const n = [4, 9, 16, 25, 36, 49, 64, 100][Math.floor(rng() * 8)];
  const se = sigma / Math.sqrt(n);
  return {
    type: "numeric",
    prompt: `Log-prices of single sales have $\\sigma = ${sigma}$. What is the standard error of the average of **${n}** sales?`,
    answer: {
      value: Math.round(se * 10000) / 10000, tol: 0.0015,
      misconceptions: [
        { value: sigma / n, tol: 0.0005, feedback: "You divided by $n$. The variance divides by $n$; the standard deviation divides by $\\sqrt n$." },
        { value: sigma, tol: 0.0005, feedback: "That's the spread of one sale. Averaging shrinks it." },
      ],
    },
    explanation: `$\\sigma/\\sqrt n = ${sigma}/${Math.sqrt(n)} = ${se.toFixed(4)}$.`,
  };
}
