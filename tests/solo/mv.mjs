import { runGame, DB } from "./lib.mjs";
for (const lv of ["weak", "strong", "legend"]) {
  const r = await runGame({ levels: [lv, lv, lv, lv], seasons: 3 });
  const mv = DB.supermanager_games[0].state.mv ?? {};
  const ent = Object.entries(mv).map(([id, m]) => { const p = DB.supermanager_players.find((x) => x.id === id); return p ? `${p.rating}:${m.v}` : null; }).filter(Boolean);
  console.log(lv, r.status, "errs", r.errs.length, r.errs.slice(0,2), "deals", r.deals, "mv", ent.length, ent.slice(0, 8).join(" "));
}
