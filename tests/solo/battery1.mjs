import { runGame } from "./lib.mjs";
let bad = 0;
for (const lv of ["weak", "medium", "strong", "legend"]) {
  for (let i = 0; i < 4; i++) {
    const r = await runGame({ levels: [lv, lv, lv, lv], seasons: 3 });
    const flag = r.status !== "ok" || r.errs.length || r.matches < 30;
    if (flag) bad++;
    console.log(lv, i, r.status, "season", r.season, "matches", r.matches, "deals", r.deals, "offers", r.offers, "loans", r.loans + "/" + r.loanAsk, "loanEnd", r.loanEnd, r.errs.length ? "ERR " + [...new Set(r.errs)].slice(0, 3).join(" | ") : "");
  }
}
console.log("BAD runs:", bad);
