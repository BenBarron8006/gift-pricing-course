export function rankCoverage(rng) {
  const n = [9, 19, 29, 39, 49, 99][Math.floor(rng() * 6)];
  const k = 1 + Math.floor(rng() * Math.min(5, (n - 1) / 2));
  const two = rng() < 0.6;
  const val = two ? (n + 1 - 2 * k) / (n + 1) : k / (n + 1);
  const prompt = two
    ? `You have **${n}** past sales. What is the probability the next sale lands between the ${k === 1 ? "smallest" : `${k}-th smallest`} and the ${k === 1 ? "largest" : `${k}-th largest`} of them? (Decimal.)`
    : `You have **${n}** past sales. What is the probability the next sale is **at or below the ${k === 1 ? "smallest" : `${k}-th smallest`}** of them? (Decimal.)`;
  const mis = two
    ? [{ value: (n - 2 * k) / n, tol: 0.0005, feedback: "Count the new sale too: there are $n+1$ equally likely ranks, not $n$." }]
    : [{ value: k / n, tol: 0.0005, feedback: "Count the new sale too: there are $n+1$ equally likely ranks, not $n$." }];
  return {
    type: "numeric", prompt,
    answer: { value: Math.round(val * 10000) / 10000, tol: 0.002, misconceptions: mis.filter((m) => Math.abs(m.value - val) > 0.003) },
    explanation: two ? `$(n + 1 - 2k)/(n + 1) = ${n + 1 - 2 * k}/${n + 1}$.` : `$k/(n+1) = ${k}/${n + 1}$.`,
  };
}
