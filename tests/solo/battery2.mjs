import { runGame } from "./lib.mjs";
const LV = ["legend", "strong", "medium", "weak"], agg = Object.fromEntries(LV.map((l) => [l, { pts: 0, gloire: 0, titles: 0, rankSum: 0 }]));
let bad = 0, N = 20;
for (let i = 0; i < N; i++) {
  const rot = LV.map((_, k) => LV[(k + i) % 4]); // rotation des places pour neutraliser l'ordre
  const r = await runGame({ levels: rot, seasons: 4 });
  if (r.status !== "ok" || r.errs.length) { bad++; console.log("run", i, r.status, r.errs.slice(0, 2)); }
  const sorted = Object.entries(r.stats).sort((a, b) => b[1].pts - a[1].pts);
  sorted.forEach(([l], k) => (agg[l].rankSum += k + 1));
  for (const [l, s] of Object.entries(r.stats)) { agg[l].pts += s.pts; agg[l].gloire += s.gloire; agg[l].titles += s.titles; }
}
console.log("games", N, "bad", bad);
for (const l of LV) console.log(l.padEnd(7), "pts/jeu", (agg[l].pts / N).toFixed(1), "gloire", (agg[l].gloire / N).toFixed(1), "rang moyen", (agg[l].rankSum / N).toFixed(2));
