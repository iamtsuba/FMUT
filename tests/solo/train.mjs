import { runGame, DB } from "./lib.mjs";
const r = await runGame({ levels: ["legend","legend","legend","legend"], seasons: 2 });
const t = (DB.supermanager_log || []).filter((l) => /Entraînement :/.test(l.text)).length;
const withSec = DB.supermanager_players.filter((p) => p.ratings && Object.values(p.ratings).filter((v) => v > 0).length > 1).length;
console.log(r.status, "errs", r.errs.length, "entraînements", t, "joueurs à poste secondaire", withSec);
