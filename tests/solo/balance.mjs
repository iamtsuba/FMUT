import { runGame, DB } from "./lib.mjs";
for (const lv of ["weak", "strong", "legend"]) {
  const r = await runGame({ levels: [lv, lv, lv, lv], seasons: 2 });
  const out = DB.supermanager_game_players.map((g) => { const c = { GK: 0, DEF: 0, MID: 0, ATT: 0 }; DB.supermanager_players.filter((p) => p.owner_id === g.user_id).forEach((p) => c[p.position]++); return `${c.GK}/${c.DEF}/${c.MID}/${c.ATT}`; });
  console.log(lv, r.status, r.errs.length, "GK/DEF/MID/ATT par club:", out.join("  "));
}
