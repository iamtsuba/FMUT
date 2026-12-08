import { runGame } from "./lib.mjs";
let bad = 0;
for (const lv of ["weak", "strong", "legend"]) {
  const r = await runGame({ levels: [lv, lv, lv, lv], seasons: 2, cycle: 120000 });
  const flag = r.status !== "ok" || r.errs.length || r.matches < 20;
  if (flag) bad++;
  console.log(lv, r.status, "season", r.season, "matches", r.matches, "deals", r.deals, "offers", r.offers, "loans", r.loans + "/" + r.loanAsk, r.errs.slice(0, 2));
}
console.log("BAD cycle runs:", bad);
