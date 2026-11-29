// SuperManager — moteur de jeu (Supabase Edge Function)
// Toute la logique à hasard (dés, tirages) et toutes les écritures passent ici (service role).
// Les clients ne font que LIRE les tables supermanager_* (RLS) et appeler cette fonction.
import { createClient } from "npm:@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const T = {
  games: "supermanager_games",
  gp: "supermanager_game_players",
  pl: "supermanager_players",
  ch: "supermanager_choices",
  ma: "supermanager_matches",
  log: "supermanager_log",
  pr: "supermanager_profiles",
};

// ---------- Constantes de règles ----------
const SQUAD_SIZE = 16; // effectif à l'issue de la draft
const POOL_SIZE = 16; // cartes par pool
const POOL_SPEC: Record<string, number> = { GK: 2, DEF: 5, MID: 5, ATT: 4 }; // composition de chaque pool (16 cartes)
const MINS: Record<string, number> = { GK: 1, DEF: 3, MID: 3, ATT: 3 }; // minimum obligatoire par poste
const MAX_BUILDS = 2; // améliorations possibles par intersaison (2 sur 4)
const MAX_SQUAD = 22;
const AUCTION_MS = 30000; // durée d'une enchère du mercato
const EXTEND_MS = 10000; // une enchère dans les 10 dernières secondes remet le chrono à 10 s
const FORMS: Record<string, number[]> = {
  "4-3-3": [4, 3, 3], "4-4-2": [4, 4, 2], "3-5-2": [3, 5, 2],
  "4-5-1": [4, 5, 1], "3-4-3": [3, 4, 3], "5-3-2": [5, 3, 2],
};
const PLACE_POINTS = [10, 6, 4, 2, 1, 0];
const PLACE_BONUS = [12, 9, 7, 5, 3, 2];
const ROUNDS_PER_SEASON = 5;
const MAX_SEASONS = 8;
const TACTICS: Record<string, { mid: number; att: number; def: number }> = {
  attack: { mid: 0, att: 2, def: -2 },
  defend: { mid: 0, att: -2, def: 2 },
  balance: { mid: 1, att: 0, def: 0 },
  control: { mid: 2, att: -1, def: -1 },
};
const CARDS = [
  { name: "Coup de génie", mods: { att: 2 } },
  { name: "Brouillard épais", mods: { att: -1, mid: -1 } },
  { name: "Tribune en feu", mods: { mid: 2 } },
  { name: "Mur infranchissable", mods: { def: 2 } },
  { name: "Gaffe du gardien", mods: { def: -2 } },
  { name: "Éclair tactique", mods: { mid: 1, att: 1, def: 1 } },
  { name: "Jambes lourdes", mods: { mid: -1, att: -1, def: -1 } },
  { name: "Match tranquille", mods: {} },
];
// Cartes « Staff » : proposées par le Coaching, achetées au moment d'un match, valables pour ce match seulement.
type Staff = { k: string; name: string; role: string; text: string; cost: number; mods: Record<string, number>; reroll?: number; tie?: boolean; noInjury?: boolean };
const STAFF: Staff[] = [
  { k: "coach_att", name: "Rémi Castaldi", role: "Coach offensif", text: "+3 en attaque", cost: 18, mods: { att: 3 } },
  { k: "coach_def", name: "Anselm Brecht", role: "Coach défensif", text: "+3 en défense", cost: 18, mods: { def: 3 } },
  { k: "coach_mid", name: "Dolores Vidal", role: "Coach du milieu", text: "+3 au milieu", cost: 18, mods: { mid: 3 } },
  { k: "psy", name: "Inès Marchetti", role: "Psychologue du sport", text: "+2 au milieu", cost: 12, mods: { mid: 2 } },
  { k: "prepa", name: "Gaspard Lunel", role: "Préparateur physique", text: "+1 à chaque confrontation", cost: 15, mods: { mid: 1, att: 1, def: 1 } },
  { k: "nutri", name: "Odile Brandão", role: "Nutritionniste", text: "+1 milieu, +1 défense", cost: 12, mods: { mid: 1, def: 1 } },
  { k: "video", name: "Tomasz Wirth", role: "Analyste vidéo", text: "+2 en attaque", cost: 12, mods: { att: 2 } },
  { k: "gkcoach", name: "Hanae Mizuno", role: "Entraîneur des gardiens", text: "+2 en défense", cost: 12, mods: { def: 2 } },
  { k: "kine", name: "Basile Ferrand", role: "Kinésithérapeute", text: "Aucune blessure à l'issue du match", cost: 10, mods: {}, noInjury: true },
  { k: "medecin", name: "Ilaria Costa", role: "Médecin du sport", text: "Aucune blessure, +1 au milieu", cost: 14, mods: { mid: 1 }, noInjury: true },
  { k: "tacticien", name: "Mikael Sorensen", role: "Tacticien", text: "Relance les dés d'une confrontation perdue", cost: 16, mods: {}, reroll: 1 },
  { k: "stratege", name: "Léonie Gauthier", role: "Stratège", text: "Relance les dés de deux confrontations perdues", cost: 28, mods: {}, reroll: 2 },
  { k: "delegue", name: "Hector Daval", role: "Délégué du club", text: "Tu gagnes les confrontations à égalité", cost: 12, mods: {}, tie: true },
  { k: "fou", name: "Dario Kessler", role: "Entraîneur fou", text: "+4 en attaque, −2 en défense", cost: 12, mods: { att: 4, def: -2 } },
  { k: "bunker", name: "Pavel Novak", role: "Maître du bunker", text: "+4 en défense, −2 en attaque", cost: 12, mods: { def: 4, att: -2 } },
  { k: "maestro", name: "Luca Verdi", role: "Maestro du milieu", text: "+4 au milieu, −1 en attaque", cost: 13, mods: { mid: 4, att: -1 } },
  { k: "dirsport", name: "Amara Diallo", role: "Directeur sportif", text: "+1 à chaque confrontation et 1 relance", cost: 30, mods: { mid: 1, att: 1, def: 1 }, reroll: 1 },
  { k: "ancien", name: "Joao Pessoa", role: "Ancien international", text: "+2 en attaque, +1 au milieu", cost: 18, mods: { att: 2, mid: 1 } },
  { k: "capitaine", name: "Stefan Holm", role: "Capitaine historique", text: "+2 en défense, +1 au milieu", cost: 16, mods: { def: 2, mid: 1 } },
  { k: "supporters", name: "Rosa Benítez", role: "Cheffe des supporters", text: "+3 au milieu, −1 en défense", cost: 10, mods: { mid: 3, def: -1 } },
];
const BUILDINGS: Record<string, string> = {
  stadium: "lvl_stadium", training: "lvl_training", scouting: "lvl_scouting", medical: "lvl_medical", // « medical » = Coaching (colonne conservée)
};
const FIRST = ["Luc", "Mattéo", "Ravi", "Téo", "Iker", "Nolan", "Bruno", "Dario", "Kofi", "Yann", "Joao", "Elias", "Marco", "Sven", "Idris", "Malo", "Hugo", "Zeno", "Omar", "Axel"];
const LAST = ["Valdès", "Morel", "Okafor", "Brandt", "Carvalho", "Lemoine", "Santoro", "Kovac", "Duarte", "Nakamura", "Haddad", "Petrov", "Lindqvist", "Moreau", "Bianchi", "Abara", "Fontaine", "Rossi", "Keller", "Varga"];
const CLUB_A = ["FC", "AS", "Sporting", "Olympique", "Athletic", "Real", "Union"];
const CLUB_B = ["Valmont", "Brumaire", "Kerdal", "Aurelia", "Montclair", "Solaris", "Port-Sainte", "Haute-Roche", "Ostrava Nova", "Belmare"];
// Couleurs de club (maillot / détail), choisies après le tirage de l'ordre
const SCHEMES: Record<string, { c1: string; c2: string }> = {
  ciel: { c1: "#7ec8f5", c2: "#ffffff" }, rouge: { c1: "#d62839", c2: "#ffffff" }, marine: { c1: "#1b2f7a", c2: "#e5484d" },
  orange: { c1: "#f57c00", c2: "#111111" }, jaune: { c1: "#f6d21b", c2: "#111111" }, blanc: { c1: "#f5f5f5", c2: "#111111" },
};
const COLORS = ["#e5484d", "#4f8cff", "#2fb344", "#f5a524", "#a855f7", "#14b8a6"];

// ---------- Utilitaires ----------
const rnd = (n: number) => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return a[0] % n;
};
const d = (n: number) => 1 + rnd(n);
const shuffle = <A>(arr: A[]): A[] => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const pickOne = <A>(arr: A[]): A => arr[rnd(arr.length)];
const value = (r: number) => Math.round((r * r) / 4);
const avg = (a: number[]) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const fail = (msg: string): never => { throw new Error(msg); };

async function must<X>(p: PromiseLike<{ data: X; error: any }>): Promise<X> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data;
}
async function addLog(gameId: string, text: string, kind = "info") {
  await admin.from(T.log).insert({ game_id: gameId, text, kind });
}
const getGps = async (id: string): Promise<any[]> =>
  await must(admin.from(T.gp).select("*").eq("game_id", id).order("seat"));
const getPlayers = async (id: string): Promise<any[]> =>
  await must(admin.from(T.pl).select("*").eq("game_id", id));
const saveGame = async (g: any) => {
  await must(admin.from(T.games).update({
    status: g.status, phase: g.phase, season: g.season, round: g.round, state: g.state,
    updated_at: new Date().toISOString(),
  }).eq("id", g.id));
};
const saveGp = async (g: any) => {
  await must(admin.from(T.gp).update({
    budget: g.budget, gloire: g.gloire, titles: g.titles, season_pts: g.season_pts,
    season_gf: g.season_gf, season_ga: g.season_ga, ready: g.ready, formation: g.formation,
    lvl_stadium: g.lvl_stadium, lvl_training: g.lvl_training, lvl_scouting: g.lvl_scouting, lvl_medical: g.lvl_medical,
  }).eq("game_id", g.game_id).eq("user_id", g.user_id));
};

// Verrou optimiste : une seule action à la fois par partie.
async function claim(id: string): Promise<any> {
  for (let i = 0; i < 4; i++) {
    const cur = await must(admin.from(T.games).select("*").eq("id", id).maybeSingle());
    if (!cur) fail("Partie introuvable.");
    const { data } = await admin.from(T.games)
      .update({ version: (cur as any).version + 1, updated_at: new Date().toISOString() })
      .eq("id", id).eq("version", (cur as any).version).select().maybeSingle();
    if (data) return data;
    await new Promise((r) => setTimeout(r, 120));
  }
  return fail("Une autre action est en cours, réessaie dans un instant.");
}

function genName(used: Set<string>): string {
  for (let i = 0; i < 200; i++) {
    const n = `${pickOne(FIRST)} ${pickOne(LAST)}`;
    if (!used.has(n)) { used.add(n); return n; }
  }
  const n = `${pickOne(FIRST)} ${pickOne(LAST)} ${d(99)}`;
  used.add(n);
  return n;
}
const genPlayer = (gameId: string, position: string, used: Set<string>, rating?: number, star = false) => ({
  game_id: gameId, owner_id: null, name: genName(used), position,
  rating: rating ?? (d(4) + d(4) + 1), injured: 0, is_star: star,
});
// Un pool = 16 nouvelles cartes, créées au moment où le pool s'ouvre.
async function makePool(gameId: string) {
  const existing = await getPlayers(gameId);
  const used = new Set<string>(existing.map((p) => p.name));
  const out: any[] = [];
  for (const [pos, c] of Object.entries(POOL_SPEC)) for (let i = 0; i < c; i++) out.push(genPlayer(gameId, pos, used));
  await must(admin.from(T.pl).insert(out));
}

// ---------- Ordre de passage (les moins bien classés passent d'abord) ----------
function orderGps(game: any, gps: any[]): any[] {
  const lr = game.state?.lastRanks;
  if (!lr) return [...gps].sort((a, b) => a.seat - b.seat);
  return [...gps].sort((a, b) => (lr[b.user_id] ?? 0) - (lr[a.user_id] ?? 0) || a.seat - b.seat);
}

// ---------- Composition et puissance ----------
const eff = (p: any, line: string) =>
  Math.max(1, p.rating - (p.position === line ? 0 : line === "GK" ? 3 : 2));

function buildLineup(roster: any[], formation: string, pick?: any) {
  const F = FORMS[formation] ?? fail("Formation inconnue.");
  const healthy = roster.filter((p) => p.injured <= 0);
  const res: any = { gk: null, def: [], mid: [], att: [] };
  if (pick) {
    const ids: string[] = [pick.gk, ...(pick.def || []), ...(pick.mid || []), ...(pick.att || [])];
    if (new Set(ids).size !== 11) fail("La composition doit compter 11 joueurs différents.");
    if ((pick.def || []).length !== F[0] || (pick.mid || []).length !== F[1] || (pick.att || []).length !== F[2]) {
      fail("La composition ne respecte pas la formation.");
    }
    const find = (id: string) => healthy.find((p) => p.id === id) ?? fail("Joueur indisponible ou inconnu.");
    res.gk = find(pick.gk);
    res.def = pick.def.map(find); res.mid = pick.mid.map(find); res.att = pick.att.map(find);
    return res;
  }
  const used = new Set<string>();
  const take = (pos: string, n: number) => {
    const c = healthy.filter((p) => !used.has(p.id)).sort((a, b) =>
      (a.position === pos ? 0 : 1) - (b.position === pos ? 0 : 1) ||
      (pos !== "GK" ? (a.position === "GK" ? 1 : 0) - (b.position === "GK" ? 1 : 0) : 0) ||
      b.rating - a.rating
    ).slice(0, n);
    c.forEach((p) => used.add(p.id));
    return c;
  };
  res.gk = take("GK", 1)[0] ?? null;
  res.def = take("DEF", F[0]); res.mid = take("MID", F[1]); res.att = take("ATT", F[2]);
  if (!res.gk) fail("Aucun gardien disponible.");
  return res;
}
function powers(L: any) {
  const m = L.mid.map((p: any) => eff(p, "MID")), a = L.att.map((p: any) => eff(p, "ATT")), df = L.def.map((p: any) => eff(p, "DEF"));
  const gk = eff(L.gk, "GK");
  return {
    mid: avg(m) * 2 + (L.mid.length - 3),
    att: avg(a) * 2 + (L.att.length - 3),
    def: avg(df) * 1.5 + gk * 0.5 + (L.def.length - 3),
  };
}

// ---------- Calendrier ----------
function makeSchedule(uids: string[]) {
  const ids: (string | null)[] = shuffle(uids);
  if (ids.length % 2) ids.push(null);
  const m = ids.length;
  const base: any[] = [];
  let arr = [...ids];
  for (let r = 0; r < m - 1; r++) {
    const pairs: any[] = [];
    for (let i = 0; i < m / 2; i++) {
      let a = arr[i], b = arr[m - 1 - i];
      if (a === null) [a, b] = [b, a];
      pairs.push([a, b]);
    }
    base.push(pairs);
    arr = [arr[0], arr[m - 1], ...arr.slice(1, m - 1)];
  }
  return Array.from({ length: ROUNDS_PER_SEASON }, (_, k) => base[k % base.length]);
}

// ---------- Transitions de phase ----------
// Ordre des managers pour la saison (Joueur 1, 2, 3…) : tourne d'un cran à chaque saison.
function seasonOrderOf(game: any, gps: any[]): string[] {
  const base: string[] = game.state.seasonOrder ?? game.state.draft?.order ?? gps.map((g) => g.user_id);
  const ids = new Set(gps.map((g) => g.user_id));
  return [...base.filter((u) => ids.has(u)), ...gps.map((g) => g.user_id).filter((u) => !base.includes(u))];
}
async function resetReady(gameId: string) {
  await must(admin.from(T.gp).update({ ready: false }).eq("game_id", gameId));
}
async function enterPhase(game: any, phase: string) {
  game.phase = phase;
  if (["finance", "training", "scouting", "invest", "deadline"].includes(phase)) game.round = 0;
  if (phase === "scouting") game.state.offers = {};
  if (phase === "deadline") {
    const gps = await getGps(game.id), so = seasonOrderOf(game, gps);
    game.state.mercato = { order: [...so, so[0]], turn: 0, status: "choose", cur: null, history: [] };
    await addLog(game.id, `Dernier jour du mercato ! Chaque manager choisit à son tour un poste, un joueur (note de 1 à 10) est mis aux enchères. ${clubOf(gps, so[0])} (Joueur 1) joue deux fois.`, "phase");
  }
  await resetReady(game.id);
  await saveGame(game);
}

async function doFinance(game: any) {
  const gps = await getGps(game.id), pl = await getPlayers(game.id);
  const lr = game.state.lastRanks ?? {};
  game.state.finance = {};
  for (const g of gps) {
    const squad = pl.filter((p) => p.owner_id === g.user_id);
    const wages = Math.round(squad.reduce((s, p) => s + p.rating, 0) / 5);
    const rank = lr[g.user_id];
    const bonus = rank ? PLACE_BONUS[Math.min(rank - 1, PLACE_BONUS.length - 1)] : 0;
    const income = 20 + 5 * g.lvl_stadium + bonus;
    const before = Number(g.budget);
    g.budget = before + income - wages;
    game.state.finance[g.user_id] = { before, base: 20, stadium: 5 * g.lvl_stadium, placement: bonus, wages, squadSize: squad.length, after: g.budget };
    await saveGp(g);
    await addLog(game.id, `Finances ${g.club_name} : +${income} M€ (billetterie/primes) − ${wages} M€ (salaires) → ${g.budget} M€`, "finance");
  }
}

async function dealStaff(game: any) {
  const gps = await getGps(game.id);
  game.state.staffOffers = {};
  for (const g of gps) if (g.lvl_medical > 0) game.state.staffOffers[g.user_id] = shuffle(STAFF).slice(0, g.lvl_medical + 1);
}
async function startSeason(game: any) {
  const gps = await getGps(game.id);
  game.state.schedule = makeSchedule(gps.map((g) => g.user_id));
  game.round = 1;
  for (const g of gps) { g.season_pts = 0; g.season_gf = 0; g.season_ga = 0; g.ready = false; await saveGp(g); }
  await must(admin.from(T.pl).update({ injured: 0 }).eq("game_id", game.id));
  game.phase = "match";
  await dealStaff(game);
  await saveGame(game);
  await addLog(game.id, `Saison ${game.season} : coup d'envoi ! ${ROUNDS_PER_SEASON} matchs au programme.`, "phase");
}

async function endSeason(game: any) {
  const gps = await getGps(game.id);
  const ranked = shuffle(gps).sort((a, b) =>
    b.season_pts - a.season_pts || (b.season_gf - b.season_ga) - (a.season_gf - a.season_ga) || b.season_gf - a.season_gf
  );
  game.state.lastRanks = {};
  game.state.lastSeason = { season: game.season, ranking: [] as any[] };
  for (let i = 0; i < ranked.length; i++) {
    const g = ranked[i];
    game.state.lastRanks[g.user_id] = i + 1;
    const gain = PLACE_POINTS[Math.min(i, PLACE_POINTS.length - 1)];
    game.state.lastSeason.ranking.push({ uid: g.user_id, rank: i + 1, pts: g.season_pts, gf: g.season_gf, ga: g.season_ga, gloireGain: gain });
    g.gloire += gain;
    if (i === 0) g.titles += 1;
    g.ready = false;
    await saveGp(g);
  }
  await addLog(game.id, `Fin de saison ${game.season} — classement : ${ranked.map((g, i) => `${i + 1}. ${g.club_name} (${g.season_pts} pts)`).join(" · ")}`, "season");
  await addLog(game.id, `🏆 ${ranked[0].club_name} remporte la saison ${game.season} !`, "season");

  const target = game.settings.targetGloire ?? 40;
  const done = ranked.filter((g) => g.titles >= 3 || g.gloire >= target);
  if (done.length || game.season >= MAX_SEASONS) {
    const w = [...gps].sort((a, b) => b.gloire - a.gloire || b.titles - a.titles || Number(b.budget) - Number(a.budget))[0];
    game.status = "finished"; game.phase = "finished"; game.state.winner = w.user_id;
    await saveGame(game);
    await addLog(game.id, `🎉 ${w.club_name} (${w.display_name}) gagne la partie avec ${w.gloire} points de gloire et ${w.titles} titre(s) !`, "end");
    return;
  }
  const so = seasonOrderOf(game, gps);
  game.state.seasonOrder = [...so.slice(1), so[0]];
  await addLog(game.id, `Nouvel ordre : ${game.state.seasonOrder.map((u: string, i: number) => `Joueur ${i + 1} = ${clubOf(gps, u)}`).join(" · ")}`, "phase");
  game.season += 1; game.round = 0;
  await must(admin.from(T.pl).update({ injured: 0 }).eq("game_id", game.id));
  await doFinance(game);
  await enterPhase(game, "finance");
}

// ---------- Résolution des phases ----------
async function resolveMatchRound(game: any, chs: Record<string, any>) {
  const gps = await getGps(game.id), pl = await getPlayers(game.id);
  const byUid = (u: string) => gps.find((g) => g.user_id === u)!;
  const pairs: any[] = game.state.schedule[game.round - 1];
  const injuredNow: string[] = [];
  // Achat des cartes Staff choisies (payées maintenant, valables pour ce match)
  const staffBy: Record<string, Staff[]> = {};
  for (const g of gps) {
    const offered: Staff[] = game.state.staffOffers?.[g.user_id] ?? [];
    staffBy[g.user_id] = [];
    for (const k of (chs[g.user_id]?.staff ?? []) as string[]) {
      const c = offered.find((x) => x.k === k);
      if (!c || staffBy[g.user_id].some((x) => x.k === k) || Number(g.budget) < c.cost) continue;
      g.budget = Number(g.budget) - c.cost;
      staffBy[g.user_id].push(c);
      await addLog(game.id, `🧢 ${g.club_name} recrute ${c.name} (${c.role}) pour ce match : −${c.cost} M€.`, "match");
    }
  }
  const staffMods = (list: Staff[]) => list.reduce((m: any, c) => { for (const [l, v] of Object.entries(c.mods)) m[l] = (m[l] ?? 0) + v; return m; }, { mid: 0, att: 0, def: 0 });

  const sideOf = (uid: string | null) => {
    if (!uid) {
      const base = 12 + (game.season - 1);
      return { sim: true, name: "Équipe fantôme", formation: "4-4-2", tactic: pickOne(Object.keys(TACTICS)), pow: { mid: base, att: base, def: base }, card: null as any, lineup: null as any, staff: [] as Staff[], sm: { mid: 0, att: 0, def: 0 } as any, tie: false, rr: 0, noInj: false };
    }
    const g = byUid(uid);
    const roster = pl.filter((p) => p.owner_id === uid);
    const c = chs[uid] ?? {};
    const formation = FORMS[c.formation] ? c.formation : g.formation;
    let L: any;
    try { L = buildLineup(roster, formation, c.lineup); } catch { L = buildLineup(roster, formation); }
    const card = pickOne(CARDS);
    const staff = staffBy[uid] ?? [];
    return { sim: false, name: g.club_name, uid, formation, tactic: TACTICS[c.tactic] ? c.tactic : "balance", pow: powers(L), card, lineup: L, staff, sm: staffMods(staff), tie: staff.some((x) => x.tie), rr: staff.reduce((n, x) => n + (x.reroll ?? 0), 0), noInj: staff.some((x) => x.noInjury) };
  };
  const roll = (S: any, line: "mid" | "att" | "def", role: "mid" | "att" | "def") => {
    const tm = TACTICS[S.tactic][role], cm = (S.card?.mods?.[line] ?? 0), sm = (S.sm?.[line] ?? 0), d1 = d(6), d2 = d(6), r = d1 + d2;
    return { power: Math.round(S.pow[line] * 10) / 10, tactic: tm, card: cm, staff: sm, mod: tm + cm + sm, roll: r, dice: [d1, d2], total: Math.round((S.pow[line] + tm + cm + sm + r) * 10) / 10 };
  };

  for (const [ua, ub] of pairs) {
    const A = sideOf(ua), B = sideOf(ub);
    const defs: any[] = [
      { label: "Milieu de terrain", la: ["mid", "mid"], lb: ["mid", "mid"] },
      { label: `Attaque ${A.name} contre défense ${B.name}`, la: ["att", "att"], lb: ["def", "def"] },
      { label: `Attaque ${B.name} contre défense ${A.name}`, la: ["def", "def"], lb: ["att", "att"] },
    ];
    for (const t of defs) { t.a = roll(A, t.la[0], t.la[1]); t.b = roll(B, t.lb[0], t.lb[1]); }
    const decide = (t: any) => t.a.total > t.b.total ? "A" : t.a.total < t.b.total ? "B" : A.tie && !B.tie ? "A" : B.tie && !A.tie ? "B" : null;
    // Relances (cartes Staff) : sur la confrontation perdue avec le plus petit écart
    for (const [S, me, other] of [[A, "a", "b"], [B, "b", "a"]] as any[]) {
      let left = S.rr ?? 0;
      while (left > 0) {
        const lost = defs.filter((t) => !t[me].reroll && decide(t) === (me === "a" ? "B" : "A"));
        const t = lost.sort((x, y) => Math.abs(x[me].total - x[other].total) - Math.abs(y[me].total - y[other].total))[0];
        if (!t) break;
        const old = t[me].roll;
        const line = me === "a" ? t.la : t.lb;
        t[me] = { ...roll(S, line[0], line[1]), reroll: { old } };
        left--;
      }
    }
    let ga = 0, gb = 0;
    const thirds = defs.map((t) => {
      const w = decide(t);
      if (w === "A") ga++; if (w === "B") gb++;
      return { label: t.label, a: t.a, b: t.b, winner: w };
    });
    const sp = (p: any, line: string) => ({ id: p.id, name: p.name, position: p.position, rating: p.rating, eff: eff(p, line) });
    const snap = (L: any) => L ? { gk: sp(L.gk, "GK"), def: L.def.map((p: any) => sp(p, "DEF")), mid: L.mid.map((p: any) => sp(p, "MID")), att: L.att.map((p: any) => sp(p, "ATT")) } : null;
    const injuries: any[] = [null, null];
    const pts: number[] = [0, 0];
    for (const [i, S, uid, gf, gaa] of [[0, A, ua, ga, gb], [1, B, ub, gb, ga]] as any[]) {
      pts[i] = gf > gaa ? 3 : gf === gaa ? 1 : 0;
      if (!uid) continue;
      const g = byUid(uid);
      g.season_pts += pts[i];
      g.season_gf += gf; g.season_ga += gaa;
      // Blessure éventuelle (roulée après le match ; un kiné/médecin Staff l'empêche)
      if (!S.noInj && d(12) <= 3 && S.lineup) {
        const starters = [S.lineup.gk, ...S.lineup.def, ...S.lineup.mid, ...S.lineup.att];
        const v = pickOne(starters), dur = d(3);
        injuredNow.push(v.id);
        injuries[i] = { id: v.id, name: v.name, duration: dur };
        await must(admin.from(T.pl).update({ injured: dur }).eq("id", v.id));
        await addLog(game.id, `🩹 ${v.name} (${S.name}) se blesse pour ${dur} match(s).`, "injury");
      }
    }
    const side = (S: any, uid: string | null, i: number) => ({
      name: S.name, uid: uid ?? null, sim: !!S.sim, formation: S.formation, tactic: S.tactic,
      card: S.card ? { name: S.card.name, mods: S.card.mods } : null, staff: (S.staff ?? []).map((c: Staff) => ({ name: c.name, role: c.role, text: c.text, cost: c.cost })), lineup: snap(S.lineup),
      power: { mid: Math.round(S.pow.mid * 10) / 10, att: Math.round(S.pow.att * 10) / 10, def: Math.round(S.pow.def * 10) / 10 },
      points: pts[i], injury: injuries[i],
    });
    const detail = { thirds, a: side(A, ua, 0), b: side(B, ub, 1) };
    await must(admin.from(T.ma).insert({ game_id: game.id, season: game.season, round: game.round, home_id: ua, away_id: ub, goals_home: ga, goals_away: gb, detail }));
    await addLog(game.id, `Journée ${game.round} : ${A.name} ${ga}-${gb} ${B.name}${A.card || B.card ? ` (cartes : ${A.card?.name ?? "—"} / ${B.card?.name ?? "—"})` : ""}`, "match");
  }
  // Décrément des blessures existantes (hors nouvelles)
  for (const p of pl) if (p.injured > 0 && !injuredNow.includes(p.id)) {
    await must(admin.from(T.pl).update({ injured: p.injured - 1 }).eq("id", p.id));
  }
  for (const g of gps) { g.ready = false; await saveGp(g); }
  game.round += 1;
  if (game.round > ROUNDS_PER_SEASON) { await endSeason(game); return; }
  await dealStaff(game);
  await saveGame(game);
}

async function resolvePhase(game: any) {
  const key = `${game.phase}:${game.season}:${game.round}`;
  const rows: any[] = await must(admin.from(T.ch).select("*").eq("game_id", game.id).eq("key", key));
  const ch: Record<string, any> = Object.fromEntries(rows.map((r) => [r.user_id, r.payload]));
  if (game.phase === "match") return await resolveMatchRound(game, ch);
  if (game.phase === "finance") { game.state.recap = null; return await enterPhase(game, "training"); }

  const gps = await getGps(game.id), pl = await getPlayers(game.id);
  const ordered = orderGps(game, gps);
  const recap: string[] = [];
  const log = (t: string) => { recap.push(t); return addLog(game.id, t, "phase"); };
  const done = () => { game.state.recap = { from: game.phase, lines: recap }; };

  if (game.phase === "training") {
    for (const g of ordered) {
      for (const id of (ch[g.user_id]?.ids ?? []).slice(0, 1 + g.lvl_training)) {
        const p = pl.find((x) => x.id === id && x.owner_id === g.user_id);
        if (!p || p.rating >= 10) continue;
        const cost = Math.ceil((p.rating + 1) * 1.5);
        if (Number(g.budget) < cost) continue;
        g.budget = Number(g.budget) - cost;
        // 2 dés : total ≤ note → +0 ; au-dessus jusqu'à 10 → +1 ; 11 → −1 ; 12 → +2
        const d1 = d(6), d2 = d(6), t = d1 + d2;
        const delta = t <= p.rating ? 0 : t <= 10 ? 1 : t === 11 ? -1 : 2;
        const nr = Math.min(10, Math.max(1, p.rating + delta));
        const before = p.rating; p.rating = nr;
        await must(admin.from(T.pl).update({ rating: nr }).eq("id", p.id));
        await log(`Entraînement : ${p.name} (${g.club_name}) 🎲 ${d1}+${d2} = ${t} → ${delta === 0 ? "aucun progrès" : (delta > 0 ? "+" : "") + delta} (note ${before} → ${nr}, −${cost} M€).`);
      }
      await saveGp(g);
    }
    done(); return await enterPhase(game, "scouting");
  }
  if (game.phase === "scouting") {
    for (const g of ordered) {
      const c = ch[g.user_id] ?? {};
      for (const id of c.sell ?? []) {
        const p = pl.find((x) => x.id === id && x.owner_id === g.user_id);
        if (!p) continue;
        const price = Math.floor(value(p.rating) / 2);
        g.budget = Number(g.budget) + price; p.owner_id = null;
        await must(admin.from(T.pl).update({ owner_id: null }).eq("id", p.id));
        await log(`Vente : ${g.club_name} cède ${p.name} (+${price} M€).`);
      }
      const offers: any[] = game.state.offers?.[g.user_id] ?? [];
      for (const id of (c.sign ?? []) as string[]) {
        const o = offers.find((x) => x.id === id);
        const size = pl.filter((x) => x.owner_id === g.user_id).length;
        if (!o || size >= MAX_SQUAD || Number(g.budget) < value(o.rating)) continue;
        g.budget = Number(g.budget) - value(o.rating);
        const ins = await must(admin.from(T.pl).insert({ game_id: game.id, owner_id: g.user_id, name: o.name, position: o.position, rating: o.rating, injured: 0, is_star: false }).select().single()) as any;
        pl.push(ins);
        await log(`Recrutement : ${g.club_name} signe ${o.name} (${o.position}, ${o.rating}) pour ${value(o.rating)} M€.`);
      }
      await saveGp(g);
    }
    game.state.offers = {};
    done(); return await enterPhase(game, "invest");
  }
  if (game.phase === "invest") {
    for (const g of ordered) {
      for (const b of [...new Set<string>(ch[g.user_id]?.build ?? [])].slice(0, MAX_BUILDS)) {
        const col = BUILDINGS[b]; if (!col) continue;
        const lvl = g[col]; if (lvl >= 3) continue;
        const cost = 5 + 15 * (lvl + 1);
        if (Number(g.budget) < cost) continue;
        g.budget = Number(g.budget) - cost; g[col] = lvl + 1;
        await log(`Investissement : ${g.club_name} améliore ${b === "medical" ? "coaching" : b} au niveau ${lvl + 1} (−${cost} M€).`);
      }
      await saveGp(g);
    }
    done(); return await enterPhase(game, "deadline");
  }
  fail("Phase non résoluble.");
}

// ---------- Tirage de l'ordre ----------
const pendingRollers = (o: any): string[] => o.groups.filter((g: string[]) => g.length > 1).flat();
const clubOf = (gps: any[], uid: string) => gps.find((g) => g.user_id === uid)?.club_name ?? "?";

async function rollOrder(game: any, uid: string) {
  const o = game.state.order;
  if (game.phase !== "order") fail("Le tirage de l'ordre est terminé.");
  if (!pendingRollers(o).includes(uid)) fail("Tu n'as pas à lancer le dé maintenant.");
  if (o.rolls[uid] !== undefined) fail("Tu as déjà lancé ton dé.");
  o.rolls[uid] = d(6);
  const gps = await getGps(game.id);
  await addLog(game.id, `🎲 ${clubOf(gps, uid)} lance le dé : ${o.rolls[uid]}`, "phase");
  if (pendingRollers(o).every((u) => o.rolls[u] !== undefined)) await resolveOrder(game, gps);
  else await saveGame(game);
}
async function resolveOrder(game: any, gps: any[]) {
  const o = game.state.order, next: string[][] = [];
  for (const g of o.groups as string[][]) {
    if (g.length === 1) { next.push(g); continue; }
    const sorted = [...g].sort((a, b) => o.rolls[b] - o.rolls[a]);
    let i = 0;
    while (i < sorted.length) {
      let j = i;
      while (j < sorted.length && o.rolls[sorted[j]] === o.rolls[sorted[i]]) j++;
      next.push(sorted.slice(i, j));
      i = j;
    }
  }
  o.history.push({ rolls: { ...o.rolls } });
  o.rolls = {};
  o.groups = next;
  if (next.every((g) => g.length === 1)) {
    o.final = next.flat();
    await addLog(game.id, `Ordre de la draft : ${o.final.map((u: string, i: number) => `Joueur ${i + 1} = ${clubOf(gps, u)}`).join(" · ")}`, "phase");
    await startColors(game, o.final);
  } else {
    const tied = next.filter((g) => g.length > 1).map((g) => g.map((u) => clubOf(gps, u)).join(" et "));
    await addLog(game.id, `Égalité ! ${tied.join(" ; ")} relancent le dé.`, "phase");
    await saveGame(game);
  }
}

// ---------- Choix des couleurs (dans l'ordre du tirage) ----------
async function startColors(game: any, order: string[]) {
  game.state.colors = { order, pick: 0, chosen: {} };
  game.phase = "colors";
  await saveGame(game);
  const gps = await getGps(game.id);
  await addLog(game.id, `Couleurs : chaque manager choisit ses couleurs dans l'ordre. ${clubOf(gps, order[0])} (Joueur 1) commence.`, "phase");
}
async function colorPick(game: any, uid: string, key: string | null, auto = false) {
  const c = game.state.colors;
  if (game.phase !== "colors" || !c) fail("Le choix des couleurs n'est pas en cours.");
  const cur: string = c.order[c.pick];
  if (!auto && cur !== uid) fail("Ce n'est pas ton tour de choisir tes couleurs.");
  const taken = new Set(Object.values(c.chosen));
  let k = key;
  if (!k || !SCHEMES[k]) { if (!auto) fail("Couleurs inconnues."); k = Object.keys(SCHEMES).find((x) => !taken.has(x))!; }
  if (taken.has(k)) fail("Ces couleurs sont déjà prises.");
  c.chosen[cur] = k;
  await must(admin.from(T.gp).update({ color: SCHEMES[k].c1 }).eq("game_id", game.id).eq("user_id", cur));
  const gps = await getGps(game.id);
  await addLog(game.id, `🎨 ${clubOf(gps, cur)} choisit ses couleurs : ${k}.`, "phase");
  c.pick += 1;
  if (c.pick >= c.order.length) { await startDraft(game, c.order); return; }
  await saveGame(game);
}

// ---------- Draft par pools ----------
async function startDraft(game: any, order: string[]) {
  game.state.draft = { order, pool: 0, pick: 0 };
  game.phase = "draft";
  await makePool(game.id);
  await saveGame(game);
  await addLog(game.id, `Draft — pool 1/${order.length} : ${POOL_SIZE} cartes, Joueur 1 commence. Chacun doit finir avec ${SQUAD_SIZE} joueurs (minimum 1 gardien, 3 défenseurs, 3 milieux, 3 attaquants).`, "phase");
}
const missingCount = (mine: any[]) =>
  Object.entries(MINS).reduce((s, [pos, m]) => s + Math.max(0, m - mine.filter((x) => x.position === pos).length), 0);
// Un choix est légal s'il laisse assez de choix pour remplir les minimums.
const canTake = (mine: any[], card: any) => missingCount([...mine, card]) <= SQUAD_SIZE - (mine.length + 1);

async function repairSquads(game: any) {
  const gps = await getGps(game.id);
  const pl = await getPlayers(game.id);
  const used = new Set<string>(pl.map((p) => p.name));
  for (const g of gps) {
    let mine = pl.filter((p) => p.owner_id === g.user_id);
    for (const [pos, min] of Object.entries(MINS)) {
      while (mine.filter((p) => p.position === pos).length < min) {
        const surplus = mine.filter((p) => mine.filter((x) => x.position === p.position).length > MINS[p.position]).sort((a, b) => a.rating - b.rating)[0];
        if (!surplus) break;
        await must(admin.from(T.pl).update({ owner_id: null }).eq("id", surplus.id));
        mine = mine.filter((p) => p.id !== surplus.id);
        const card = { ...genPlayer(game.id, pos, used), owner_id: g.user_id };
        const ins = await must(admin.from(T.pl).insert(card).select().single()) as any;
        mine.push(ins); pl.push(ins);
        await addLog(game.id, `Ajustement : ${g.club_name} reçoit ${ins.name} (${pos}) à la place de ${surplus.name} pour respecter les postes minimum.`, "draft");
      }
    }
  }
}
async function endDraft(game: any) {
  game.state.seasonOrder = [...game.state.draft.order];
  await repairSquads(game);
  await addLog(game.id, "La draft est terminée : chaque club a 16 joueurs. Place à l'intersaison (saison 1) !", "phase");
  await enterPhase(game, "training");
}
async function draftPick(game: any, uid: string, playerId: string | null, auto = false) {
  const dr = game.state.draft, n = dr.order.length;
  const cur: string = dr.order[(dr.pool + dr.pick) % n];
  if (!auto && cur !== uid) fail("Ce n'est pas ton tour de choisir.");
  const pl = await getPlayers(game.id);
  const mine = pl.filter((p) => p.owner_id === cur);
  const avail = pl.filter((x) => !x.owner_id && !x.is_star);
  const legal = avail.filter((c) => canTake(mine, c));
  let p = playerId ? avail.find((x) => x.id === playerId) : null;
  if (!p) {
    if (!auto) fail("Ce joueur n'est plus disponible.");
    p = [...(legal.length ? legal : avail)].sort((a, b) => b.rating - a.rating)[0];
  }
  if (!p) fail("Plus aucun joueur disponible dans ce pool.");
  if (legal.length && !canTake(mine, p)) {
    fail("Il te reste peu de choix : tu dois encore prendre des postes obligatoires (minimum 1 gardien, 3 défenseurs, 3 milieux, 3 attaquants).");
  }
  await must(admin.from(T.pl).update({ owner_id: cur }).eq("id", p.id));
  const gp = (await getGps(game.id)).find((g) => g.user_id === cur)!;
  await addLog(game.id, `Pool ${dr.pool + 1} · choix ${dr.pick + 1} : ${gp.club_name} prend ${p.name} (${p.position}, ${p.rating}).`, "draft");
  dr.pick += 1;
  if (dr.pick >= POOL_SIZE) {
    dr.pool += 1; dr.pick = 0;
    if (dr.pool >= n) { await saveGame(game); await endDraft(game); return; }
    await makePool(game.id);
    const starter = (await getGps(game.id)).find((g) => g.user_id === dr.order[dr.pool % n])!;
    await addLog(game.id, `Pool ${dr.pool + 1}/${n} : ${POOL_SIZE} nouvelles cartes. Joueur ${(dr.pool % n) + 1} (${starter.club_name}) commence.`, "phase");
  }
  await saveGame(game);
}

// UUID déterministe (SHA-1) pour rendre certaines écritures idempotentes
async function detId(seed: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(seed))).slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x50; h[8] = (h[8] & 0x3f) | 0x80;
  const x = [...h].map((v) => v.toString(16).padStart(2, "0")).join("");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}

// ---------- Dernier jour du mercato (enchères en direct) ----------
async function mercatoPick(game: any, uid: string, position: string, auto = false) {
  const m = game.state.mercato;
  if (game.phase !== "deadline" || !m || m.status !== "choose") fail("Aucun poste à choisir maintenant.");
  if (!auto && m.order[m.turn] !== uid) fail("Ce n'est pas ton tour de choisir un poste.");
  if (!POOL_SPEC[position]) fail("Poste inconnu.");
  const used = new Set<string>((await getPlayers(game.id)).map((p) => p.name));
  const p = genPlayer(game.id, position, used, d(10));
  const now = Date.now();
  m.status = "auction";
  m.cur = { name: p.name, position, rating: p.rating, bid: 0, leader: null, bids: [], by: m.order[m.turn], startedAt: now, endsAt: now + AUCTION_MS };
  await saveGame(game);
  const gps = await getGps(game.id);
  await addLog(game.id, `Mercato — tour ${m.turn + 1}/${m.order.length} : ${clubOf(gps, m.order[m.turn])} choisit un ${position}. ${p.name} (note ${p.rating}) est aux enchères pendant 30 s !`, "phase");
}
async function mercatoBid(game: any, uid: string, amount: number) {
  const m = game.state.mercato, now = Date.now();
  if (game.phase !== "deadline" || !m || m.status !== "auction") fail("Aucune enchère en cours.");
  if (now >= m.cur.endsAt) { await mercatoClose(game, false); fail("Trop tard : l'enchère est terminée."); }
  const gp = (await getGps(game.id)).find((g) => g.user_id === uid)!;
  const amt = Math.floor(Number(amount));
  if (!(amt >= 1)) fail("Offre invalide.");
  if (amt <= m.cur.bid) fail(`Il faut dépasser l'offre actuelle (${m.cur.bid} M€).`);
  if (amt > Number(gp.budget)) fail("Ton budget ne permet pas cette offre.");
  if (m.cur.leader === uid) fail("Tu mènes déjà cette enchère.");
  const size = (await getPlayers(game.id)).filter((p) => p.owner_id === uid).length;
  if (size >= MAX_SQUAD) fail("Ton effectif est complet (22 joueurs).");
  m.cur.bid = amt; m.cur.leader = uid;
  m.cur.bids.unshift({ uid, amount: amt });
  m.cur.bids = m.cur.bids.slice(0, 8);
  if (m.cur.endsAt - now <= EXTEND_MS) m.cur.endsAt = now + EXTEND_MS;
  await saveGame(game);
}
async function mercatoClose(game: any, force: boolean) {
  const m = game.state.mercato;
  if (game.phase !== "deadline" || !m || m.status !== "auction") return;
  if (!force && Date.now() < m.cur.endsAt) return;
  const gps = await getGps(game.id), c = m.cur;
  let line: string;
  if (c.leader) {
    const w = gps.find((g) => g.user_id === c.leader)!;
    // Porte d'idempotence : id déterministe, donc une seule requête parmi celles qui clôturent en parallèle crée le joueur
    const pid = await detId(`${game.id}:${game.season}:mercato:${m.turn}`);
    const ins = await must(admin.from(T.pl).upsert({ id: pid, game_id: game.id, owner_id: w.user_id, name: c.name, position: c.position, rating: c.rating, injured: 0, is_star: false }, { onConflict: "id", ignoreDuplicates: true }).select()) as any[];
    if (!ins.length) return;
    const fresh = (await getGps(game.id)).find((g) => g.user_id === c.leader)!;
    fresh.budget = Number(fresh.budget) - c.bid;
    await saveGp(fresh);
    line = `Mercato : ${w.club_name} remporte ${c.name} (${c.position}, ${c.rating}) pour ${c.bid} M€.`;
  } else {
    line = `Mercato : personne n'enchérit, ${c.name} (${c.position}, ${c.rating}) repart sans club.`;
  }
  await addLog(game.id, line, "phase");
  m.history.push({ turn: m.turn, by: c.by, name: c.name, position: c.position, rating: c.rating, winner: c.leader, price: c.leader ? c.bid : 0 });
  m.cur = null;
  m.turn += 1;
  if (m.turn >= m.order.length) {
    m.status = "done";
    game.state.recap = { from: "deadline", lines: m.history.map((h: any) => h.winner ? `${h.name} (${h.position}, ${h.rating}) → ${clubOf(gps, h.winner)} pour ${h.price} M€` : `${h.name} (${h.position}, ${h.rating}) → sans club`) };
    await startSeason(game);
  } else {
    m.status = "choose";
    await saveGame(game);
  }
}

// ---------- Validation des soumissions ----------
function validate(game: any, g: any, pl: any[], payload: any) {
  const mine = pl.filter((p) => p.owner_id === g.user_id);
  switch (game.phase) {
    case "finance": return {};
    case "training": {
      const ids = payload?.ids ?? [];
      if (!Array.isArray(ids) || ids.length > 1 + g.lvl_training) fail(`Tu peux entraîner ${1 + g.lvl_training} joueur(s) au maximum.`);
      if (ids.some((i: string) => !mine.find((p) => p.id === i))) fail("Joueur inconnu.");
      return { ids };
    }
    case "scouting": {
      const sign = payload?.sign ?? [], sell = payload?.sell ?? [];
      const offers: any[] = game.state.offers?.[g.user_id] ?? [];
      if (sell.some((i: string) => !mine.find((p) => p.id === i))) fail("Joueur à vendre inconnu.");
      if (sign.some((i: string) => !offers.find((o) => o.id === i))) fail("Joueur proposé inconnu.");
      return { sign, sell };
    }
    case "invest": {
      const build = [...new Set<string>((payload?.build ?? []).filter((b: string) => BUILDINGS[b]))];
      if (build.length > MAX_BUILDS) fail(`Tu ne peux améliorer que ${MAX_BUILDS} bâtiments par intersaison.`);
      return { build };
    }
    case "match": {
      const formation = payload?.formation;
      if (!FORMS[formation]) fail("Formation inconnue.");
      if (!TACTICS[payload?.tactic]) fail("Tactique inconnue.");
      buildLineup(mine, formation, payload.lineup); // lève une erreur si invalide
      const offered: Staff[] = game.state.staffOffers?.[g.user_id] ?? [];
      const staff = [...new Set<string>(payload?.staff ?? [])];
      const cards = staff.map((k) => offered.find((c) => c.k === k) ?? fail("Carte Staff non proposée."));
      if (cards.reduce((n, c) => n + c.cost, 0) > Number(g.budget)) fail("Ton budget ne permet pas d'acheter ces cartes Staff.");
      return { formation, tactic: payload.tactic, lineup: payload.lineup, staff };
    }
  }
  return fail("Aucune action à faire dans cette phase.");
}

// ---------- Actions ----------
function newCode() {
  const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 5 }, () => A[rnd(A.length)]).join("");
}
const clubName = (n?: string) => (n && n.trim() ? n.trim().slice(0, 28) : `${pickOne(CLUB_A)} ${pickOne(CLUB_B)}`);
const cleanName = (n: any, fb: string) => String(n || fb).trim().slice(0, 24) || fb;

async function handle(user: any, b: any) {
  const fallbackName = (user.email ?? "Manager").split("@")[0];
  switch (b.action) {
    case "time": return { now: Date.now() };
    case "create_game": {
      const s = b.settings ?? {};
      const settings = {
        maxPlayers: Math.min(6, Math.max(2, Number(s.maxPlayers) || 6)),
        startBudget: Math.min(300, Math.max(60, Number(s.startBudget) || 120)),
        targetGloire: Math.min(100, Math.max(20, Number(s.targetGloire) || 40)),
      };
      let game: any = null;
      for (let i = 0; i < 6 && !game; i++) {
        const { data } = await admin.from(T.games).insert({ code: newCode(), host_id: user.id, settings }).select().maybeSingle();
        game = data;
      }
      if (!game) fail("Impossible de créer la partie, réessaie.");
      await must(admin.from(T.gp).insert({
        game_id: game.id, user_id: user.id, seat: 0, display_name: cleanName(b.displayName, fallbackName),
        club_name: clubName(b.clubName), color: COLORS[0],
      }));
      await addLog(game.id, `Salon créé. Code d'invitation : ${game.code}`, "info");
      return { gameId: game.id, code: game.code };
    }
    case "join_game": {
      const game = await must(admin.from(T.games).select("*").eq("code", String(b.code || "").toUpperCase().trim()).maybeSingle()) as any;
      if (!game) fail("Aucune partie avec ce code.");
      const gps = await getGps(game.id);
      if (gps.find((g) => g.user_id === user.id)) return { gameId: game.id };
      if (game.status !== "lobby") fail("Cette partie a déjà commencé.");
      if (gps.length >= game.settings.maxPlayers) fail("La partie est complète.");
      const seat = [0, 1, 2, 3, 4, 5].find((s) => !gps.some((g) => g.seat === s))!;
      await must(admin.from(T.gp).insert({
        game_id: game.id, user_id: user.id, seat, display_name: cleanName(b.displayName, fallbackName),
        club_name: clubName(b.clubName), color: COLORS[seat],
      }));
      await addLog(game.id, `${cleanName(b.displayName, fallbackName)} rejoint le salon.`, "info");
      return { gameId: game.id };
    }
  }

  // Actions sur une partie existante
  const gameId = b.gameId ?? fail("gameId manquant.");
  const me = (await getGps(gameId)).find((g) => g.user_id === user.id) ?? fail("Tu ne fais pas partie de cette partie.");
  let game = await claim(gameId);

  switch (b.action) {
    case "leave_lobby": {
      if (game.status !== "lobby") fail("La partie a commencé.");
      if (game.host_id === user.id) fail("L'hôte ne peut pas quitter le salon.");
      await must(admin.from(T.gp).delete().eq("game_id", gameId).eq("user_id", user.id));
      return { ok: true };
    }
    case "update_club": {
      if (game.status !== "lobby") fail("La partie a commencé.");
      await must(admin.from(T.gp).update({ club_name: clubName(b.clubName), display_name: cleanName(b.displayName, me.display_name) }).eq("game_id", gameId).eq("user_id", user.id));
      return { ok: true };
    }
    case "start_game": {
      if (game.host_id !== user.id) fail("Seul l'hôte peut lancer la partie.");
      if (game.status !== "lobby") fail("La partie a déjà commencé.");
      const gps = await getGps(gameId);
      if (gps.length < 2) fail("Il faut au moins 2 joueurs.");
      for (const g of gps) { g.budget = game.settings.startBudget; await saveGp(g); }
      game.status = "active"; game.phase = "order"; game.season = 1; game.round = 0;
      game.state = { order: { groups: [gps.map((g) => g.user_id)], rolls: {}, history: [], final: null }, draft: null, lastRanks: null };
      await saveGame(game);
      await addLog(gameId, "La partie commence ! Chaque manager lance un dé pour déterminer l'ordre (Joueur 1, Joueur 2…).", "phase");
      return { ok: true };
    }
    case "roll_order": {
      await rollOrder(game, user.id);
      return { ok: true };
    }
    case "scout_draw": {
      if (game.phase !== "scouting") fail("Ce n'est pas la phase de recrutement.");
      const gp = (await getGps(gameId)).find((g) => g.user_id === user.id)!;
      if (gp.ready) fail("Tu as déjà validé ta phase.");
      if (!POOL_SPEC[b.position]) fail("Poste inconnu.");
      const offers: any[] = (game.state.offers ??= {})[user.id] ??= [];
      if (offers.length >= 1 + gp.lvl_scouting) fail("Tu as utilisé tous tes tirages de recruteurs.");
      const used = new Set<string>([...(await getPlayers(gameId)).map((p) => p.name), ...Object.values(game.state.offers).flat().map((o: any) => o.name)]);
      const pl0 = genPlayer(gameId, b.position, used);
      offers.push({ id: crypto.randomUUID(), name: pl0.name, position: pl0.position, rating: pl0.rating });
      await saveGame(game);
      return { ok: true };
    }
    case "mercato_pick": {
      await mercatoPick(game, user.id, String(b.position));
      return { ok: true };
    }
    case "mercato_bid": {
      await mercatoBid(game, user.id, b.amount);
      return { ok: true, now: Date.now() };
    }
    case "mercato_close": {
      await mercatoClose(game, false);
      return { ok: true };
    }
    case "pick_color": {
      await colorPick(game, user.id, String(b.key));
      return { ok: true };
    }
    case "draft_pick": {
      if (game.phase !== "draft") fail("La draft n'est pas en cours.");
      await draftPick(game, user.id, b.playerId);
      return { ok: true };
    }
    case "submit": {
      if (!["finance", "training", "scouting", "invest", "match"].includes(game.phase)) fail("Rien à soumettre maintenant.");
      const pl = await getPlayers(gameId);
      const payload = validate(game, me, pl, b.payload);
      const key = `${game.phase}:${game.season}:${game.round}`;
      await must(admin.from(T.ch).upsert({ game_id: gameId, user_id: user.id, key, payload, updated_at: new Date().toISOString() }));
      if (game.phase === "match") await must(admin.from(T.gp).update({ formation: payload.formation, ready: true }).eq("game_id", gameId).eq("user_id", user.id));
      else await must(admin.from(T.gp).update({ ready: true }).eq("game_id", gameId).eq("user_id", user.id));
      const fresh = await getGps(gameId);
      if (fresh.every((g) => g.ready)) await resolvePhase(game);
      return { ok: true };
    }
    case "unready": {
      await must(admin.from(T.gp).update({ ready: false }).eq("game_id", gameId).eq("user_id", user.id));
      return { ok: true };
    }
    case "force_advance": {
      if (game.host_id !== user.id) fail("Seul l'hôte peut forcer la suite.");
      if (game.phase === "order") {
        for (let i = 0; i < 60 && game.phase === "order"; i++) {
          const u = pendingRollers(game.state.order).find((x) => game.state.order.rolls[x] === undefined);
          if (!u) break;
          await rollOrder(game, u);
        }
        return { ok: true };
      }
      if (game.phase === "colors") { await colorPick(game, user.id, null, true); return { ok: true }; }
      if (game.phase === "draft") { await draftPick(game, user.id, null, true); return { ok: true }; }
      if (game.phase === "deadline") {
        const m = game.state.mercato;
        if (m?.status === "auction") await mercatoClose(game, true);
        else if (m?.status === "choose") await mercatoPick(game, user.id, pickOne(["GK", "DEF", "MID", "ATT"]), true);
        return { ok: true };
      }
      if (game.status !== "active") fail("Rien à faire avancer.");
      await resolvePhase(game);
      return { ok: true };
    }
  }
  return fail("Action inconnue.");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    const { data: { user }, error } = await admin.auth.getUser(jwt);
    if (error || !user) return new Response(JSON.stringify({ error: "Non connecté." }), { status: 401, headers: { ...CORS, "Content-Type": "application/json" } });
    const body = await req.json();
    const out = await handle(user, body);
    return new Response(JSON.stringify({ ok: true, ...out }), { headers: { ...CORS, "Content-Type": "application/json" } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 400, headers: { ...CORS, "Content-Type": "application/json" } });
  }
});
