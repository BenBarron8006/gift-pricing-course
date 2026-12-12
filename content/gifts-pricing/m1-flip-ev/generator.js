const r2 = (x) => Math.round(x * 100) / 100;

export function breakEven(rng) {
  const B = [8, 12, 20, 35, 60, 150][Math.floor(rng() * 6)];
  const f = [0.02, 0.05, 0.1][Math.floor(rng() * 3)];
  const S = B / (1 - f);
  return {
    type: "numeric",
    prompt: `You buy a gift for **${B} Gram**. The seller pays a **${f * 100}%** fee on the sale price. What sale price breaks even, in Gram?`,
    answer: {
      value: r2(S), tol: 0.02,
      misconceptions: [{ value: r2(B * (1 + f)), tol: 0.011, feedback: `Close but not exact: the fee is a share of the *sale* price, so you need $S(1-f) = B$, i.e. $S = B/(1-f)$, which is a bit more than $B(1+f)$.` }],
    },
    unit: "Gram",
    explanation: `$S = ${B}/(1 - ${f}) = ${r2(S)}$.`,
  };
}

export function dollarPnl(rng) {
  const B = [10, 20, 50][Math.floor(rng() * 3)];
  const up = [1.1, 1.2, 1.3][Math.floor(rng() * 3)];
  const S = r2(B * up);
  const g0 = [2.0, 2.5, 3.0][Math.floor(rng() * 3)];
  const g1 = r2(g0 * [0.7, 0.8, 0.9, 1.1][Math.floor(rng() * 4)]);
  const pnl = S * 0.98 * g1 - B * g0;
  return {
    type: "numeric",
    prompt: `You buy a gift for **${B} Gram** when Gram = **\\$${g0.toFixed(2)}**, and sell it for **${S} Gram** (2% seller fee) when Gram = **\\$${g1.toFixed(2)}**. What is your profit in **dollars**? (Negative for a loss.)`,
    answer: {
      value: r2(pnl), tol: 0.05,
      misconceptions: [
        { value: r2((S * 0.98 - B) * g1), tol: 0.05, feedback: "You converted the Gram profit at the *sale* rate. The cost was paid at the *buy* rate." },
        { value: r2(S * g1 - B * g0), tol: 0.05, feedback: "You forgot the 2% fee on the sale." },
      ],
    },
    unit: "$",
    explanation: `Received $${S} \\times 0.98 \\times ${g1} = ${r2(S * 0.98 * g1)}$, paid $${B} \\times ${g0} = ${r2(B * g0)}$.`,
  };
}
