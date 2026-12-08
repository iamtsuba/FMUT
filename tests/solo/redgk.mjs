import { runGame, E, DB } from "./lib.mjs";
let done = false;
const isGk = (p) => p && (p.position === "GK" || (p.ratings?.GK ?? 0) > 0);
globalThis.__hook = async (G) => {
  const live = G.state.live; if (!live || done) return;
  for (const P of live.pairs) for (const u of [P.ids.a, P.ids.b]) {
    const S = P.side[u]; if (!S || S.sim || P.stage === "done" || done) continue;
    if (!(P.turns.length >= 1 && P.turn === u && (P.stage === "attack" || P.stage === "defense"))) continue;
    const pl = DB.supermanager_players, mine = pl.filter((p) => p.owner_id === u);
    // il faut un gardien sur le banc et aucun autre gardien sur le terrain
    const inL = new Set([S.lineup.gk, ...S.lineup.def, ...S.lineup.mid, ...S.lineup.att]);
    const benchGk = mine.find((p) => isGk(p) && !inL.has(p.id) && !S.spent.includes(p.id) && p.injured <= 0);
    const fieldGk = ["def", "mid", "att"].some((l) => S.lineup[l].some((id) => isGk(mine.find((p) => p.id === id))));
    if (fieldGk) { // on retire le gardien du terrain de champ pour le mettre sur le banc
      let slot = null; for (const l of ["def","mid","att"]) S.lineup[l].forEach((id, i) => { if (isGk(mine.find((p) => p.id === id))) slot = { l, i, id }; });
      const sub = mine.find((p) => !isGk(p) && !inL.has(p.id) && !S.spent.includes(p.id) && p.injured <= 0 && p.position === (slot.l === "def" ? "DEF" : slot.l === "mid" ? "MID" : "ATT"));
      if (!sub) continue; S.lineup[slot.l][slot.i] = sub.id; continue;
    }
    if (!benchGk) continue;
    done = true;
    S.out ??= {}; S.out[S.lineup.gk] = "red"; S.subs = 0; S.subSess = [];
    const red = S.lineup.gk, bench = benchGk.id;
    for (let step = 1; step <= 4; step++) {
      const GG = DB.supermanager_games[0], PP = GG.state.live.pairs.find((x) => x.ids.a === P.ids.a), SS = PP.side[u];
      if (PP.turn !== u) { console.log("tour passé à l'adversaire à l'étape", step); break; }
      const acts = E.botLivePlan(GG, DB.supermanager_players).filter((a) => a.bot === u);
      const bodies = acts[0]?.bodies ?? [];
      console.log("étape", step, JSON.stringify(bodies.map((b) => b.action + (b.line ? ":" + b.line + (b.line2 ? "↔" + b.line2 : "") : ""))));
      for (const b of bodies) { try { await E.handle({ id: u, email: u + "@bots.fmut.invalid" }, { ...b, gameId: G.id }); } catch (e) { console.log("ERREUR", b.action, e.message); } }
      const S2 = DB.supermanager_games[0].state.live.pairs.find((x) => x.ids.a === P.ids.a).side[u];
      if (S2.lineup.gk === bench) { console.log("OK : le gardien du banc est dans la cage ; expulsé placé hors cage:", S2.lineup.gk !== red); break; }
    }
  }
};
await runGame({ levels: ["legend","legend","legend","legend"], seasons: 1, maxIt: 400 }).catch((e) => console.log("x", e.message));
if (!done) console.log("scénario non rencontré");
