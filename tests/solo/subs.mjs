import { runGame, DB } from "./lib.mjs";
for (const lv of ["weak", "medium", "strong", "legend"]) {
  const r = await runGame({ levels: [lv, lv, lv, lv], seasons: 2 });
  const n = (DB.supermanager_log || []).filter((l) => /effectue un remplacement/.test(l.text)).length;
  console.log(lv, r.status, "errs", r.errs.length, r.errs.slice(0,2), "remplacements", n, "matchs", r.matches);
}
