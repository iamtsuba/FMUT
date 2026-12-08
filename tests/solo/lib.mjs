const _now = Date.now; Date.now = () => globalThis.__now ?? _now();
globalThis.Deno = { env: { get: () => "x" }, serve: () => {} };
export const DB = (globalThis.__FDB ??= {});
export const E = await import("./out.mjs");
const human = { id: "11111111-1111-4111-8111-111111111111", email: "t@x.fr" };
export const BENIGN = /dépasser l.offre|n.est pas ouvert|n.existe plus|autre action|plus valable|déjà changé|plus disponible|se concluent pendant|plus les fonds|doit garder|déjà utilisé ses|déjà utilisé tes|autre manager|déjà prêté|déjà proposé|effectif du demandeur|prêté|propres joueurs/;
export async function runGame({ levels, base = "medium", seasons = 3, maxIt = 3000, cycle = 0 }) {
  for (const k of Object.keys(DB)) delete DB[k];
  E.BOTS.length = 3;
  DB.supermanager_profiles = [{ user_id: human.id, display_name: "Tester" }];
  const r = await E.handle(human, { action: "create_game", clubName: "Testeurs", settings: { solo: true, ai: base, startBudget: 120, targetGloire: 60, aiCycleMs: cycle } });
  E.BOTS.push({ id: human.id, name: "Tester", club: "Testeurs", color: "ciel" });
  const ids = [human.id, ...E.BOTS.slice(0, 3).map((b) => b.id)];
  DB.supermanager_games[0].settings.aiLv = Object.fromEntries(ids.map((id, i) => [id, levels[i] ?? base]));
  const errs = [];
  globalThis.__botErr = (k, e) => { if (!BENIGN.test(e.message)) errs.push(k + " :: " + e.message); };
  const g = () => DB.supermanager_games[0];
  let stuck = 0, sig0 = "", status = "ok";
  for (let i = 0; i < maxIt; i++) {
    if (cycle > 0) globalThis.__now = (globalThis.__now ?? Date.now()) + 3000;
    await globalThis.__hook?.(g());
    await E.botRun(r.gameId);
    if (g().status !== "active" || g().season > seasons) break;
    const sig = JSON.stringify([g().phase, g().round, g().state.live?.pairs?.map((p) => p.n + p.stage), g().state.mercato?.turn, g().state.draft?.pick, g().state.loanReqs?.length, g().version]);
    stuck = sig === sig0 ? stuck + 1 : 0; sig0 = sig;
    if (stuck > 8) { status = "STUCK " + g().phase + " " + JSON.stringify(g().state.mercato ?? g().state.finance ?? "").slice(0, 300); break; }
  }
  const logs = DB.supermanager_log || [], c = (re) => logs.filter((l) => re.test(l.text)).length;
  const stats = Object.fromEntries(ids.map((id, k) => { const p = DB.supermanager_game_players.find((x) => x.user_id === id); return [levels[k] ?? base, { pts: 0, gloire: p.gloire, titles: p.titles, budget: p.budget }]; }));
  // points cumulés via la table des matchs
  const pts = {}; for (const m of DB.supermanager_matches) { const [a, b] = m.goals_home > m.goals_away ? [3, 0] : m.goals_home < m.goals_away ? [0, 3] : [1, 1]; pts[m.home_id] = (pts[m.home_id] || 0) + a; pts[m.away_id] = (pts[m.away_id] || 0) + b; }
  ids.forEach((id, k) => (stats[levels[k] ?? base].pts = pts[id] || 0));
  return { status, errs, stats, season: g().season, matches: DB.supermanager_matches.length, deals: c(/Accord/), offers: c(/fait une offre/), refus: c(/refuse/), loans: c(/Prêt conclu/), loanAsk: c(/Prêt : .* (propose|demande)/), loanEnd: c(/Fin de prêt/) };
}
