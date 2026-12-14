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
  led: "supermanager_ledger",
  sec: "supermanager_game_secrets",
};
const sha = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)))).map((x) => x.toString(16).padStart(2, "0")).join("");

// ---------- Constantes de règles ----------
const SQUAD_SIZE = 16; // effectif à l'issue de la draft
const POOL_SIZE = 16; // cartes par pool
const POOL_SPEC: Record<string, number> = { GK: 2, DEF: 5, MID: 5, ATT: 4 }; // composition de chaque pool (16 cartes)
const MINS: Record<string, number> = { GK: 1, DEF: 3, MID: 3, ATT: 3 }; // minimum obligatoire par poste
const MAX_BUILDS = 2; // améliorations possibles par intersaison (2 sur 4)
const MAX_SQUAD = 22;
// Centre de formation : 4 niveaux (gratuit, 20, 35, 50 M€). À chaque intersaison, des jeunes sont proposés (offers = fourchette de note de chacun) ;
// le manager remplit les places du centre (jeunes proposés ou joueurs de son effectif de note 1 à 5). Chaque place a son bonus de fin de saison (b)
// et son taux de revente (r = part de la valeur estimée). Hors des 22, indisponibles pour les matchs. Les jeunes non retenus sont remis en jeu.
const ACAD = [
  { name: "Centre Communal", offers: [[1, 2]], places: [{ b: 1, r: 0.7 }] },
  { name: "Centre Départemental", offers: [[1, 2], [2, 3]], places: [{ b: 1, r: 0.85 }, { b: 2, r: 0.85 }] },
  { name: "Centre Régional", offers: [[2, 3], [3, 4]], places: [{ b: 1, r: 1 }, { b: 2, r: 1 }, { b: 2, r: 1 }] },
  { name: "Centre National", offers: [[2, 4], [3, 5]], places: [{ b: 2, r: 1.2 }, { b: 2, r: 1.2 }, { b: 3, r: 1.2 }] },
];
const ACAD_MAXR = 5; // note maximale pour entrer au centre
// Modes optionnels (activés par défaut pour les parties créées avant leur introduction)
const acadOn = (game: any) => game?.settings?.academy !== false;
const retOn = (game: any) => game?.settings?.retirees !== false;
const acadOf = (g: any) => ACAD[Math.max(0, Math.min(3, g?.lvl_academy ?? 0))];
const AUCTION_MS = 30000; // durée d'une enchère du mercato
const EXTEND_MS = 10000; // une enchère dans les 10 dernières secondes remet le chrono à 10 s
const FORMS: Record<string, number[]> = {
  "4-3-3": [4, 3, 3], "4-4-2": [4, 4, 2], "3-5-2": [3, 5, 2],
  "4-5-1": [4, 5, 1], "3-4-3": [3, 4, 3], "5-3-2": [5, 3, 2],
};
const PLACE_POINTS = [10, 6, 4, 2, 1, 0];
const PLACE_BONUS = [12, 9, 7, 5, 3, 2];
const ROUNDS_PER_SEASON = 5; // ancien calendrier (parties déjà commencées)
const MAX_SEASONS = 8;
const TACTICS: Record<string, { mid: number; att: number; def: number }> = {
  attack: { mid: 0, att: 2, def: -2 },
  defend: { mid: 0, att: -2, def: 2 },
  balance: { mid: 1, att: 0, def: 0 },
  control: { mid: 2, att: -1, def: -1 },
};
// Cartes Game Changer (20, tirées au hasard). Toutes se déclenchent à la main, sauf celles du gardien (trig « gk » : d'office dès que le
// gardien est engagé en défense). Une carte non jouée se déclenche d'office au dernier appel du poste qu'elle touche
// (attaque, défense ou milieu) ou, pour une carte « milieu + attaque / défense », au dernier appel doublé (voir engage()).
const CARDS = [
  // Gardien / défense
  { name: "L'ange s'est envolé", mods: { def: 2 }, trig: "gk" },
  { name: "Crucifié, crucifié..", mods: { def: -2 }, trig: "gk" },
  { name: "La lumière est venue de Laurent Blanc", mods: { def: 2 } },
  { name: "I love this game", mods: { def: 1 } },
  { name: "On a bien défendu… sauf quand ils ont marqué", mods: { def: -1 } },
  { name: "Naaaaaan ! Oh non, pas ça", mods: { def: -2 } },
  // Milieu
  { name: "Oh non Zinedine, pas ça...", mods: { mid: -2 } },
  { name: "I recup the ball", mods: { mid: -1 } },
  { name: "Muscle ton jeu, Robert", mods: { mid: 1 } },
  { name: "Va y mon petit", mods: { mid: 2 } },
  // Attaque
  { name: "Il vient de vidanger une occasion", mods: { att: -1 } },
  { name: "Tu es le joueur le plus nul de la planète", mods: { att: -2 } },
  { name: "Moi tu m'parles pas d'âge", mods: { att: 1 } },
  { name: "Il va venir lui faire l'amour sans préliminaire", mods: { att: 2 } },
  { name: "Vous êtes pas content ? Triplé", mods: { att: 3 } },
  // Doublés milieu + attaque
  { name: "Le football il a changé", mods: { mid: 1, att: 1 } },
  { name: "La roue tourne va tourner", mods: { mid: -1, att: -1 } },
  // Doublés milieu + défense
  { name: "C'est le gâteau sur la cerise", mods: { mid: 1, def: 1 } },
  { name: "On a perdu car on n’a pas gagné", mods: { mid: -1, def: -1 } },
  // Sans effet
  { name: "Inconsciemment, il faut pas s'endormir", mods: {} },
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
  stadium: "lvl_stadium", training: "lvl_training", scouting: "lvl_scouting", academy: "lvl_academy", medical: "lvl_medical", // « medical » = Coaching (colonne conservée)
};
const FIRST = ["Luc", "Mattéo", "Ravi", "Téo", "Iker", "Nolan", "Bruno", "Dario", "Kofi", "Yann", "Joao", "Elias", "Marco", "Sven", "Idris", "Malo", "Hugo", "Zeno", "Omar", "Axel", "Adrien", "Alban", "Alexis", "Amaury", "Anas", "Andoni", "Anton", "Arno", "Aurel", "Baptiste", "Basile", "Bastien", "Benoit", "Brice", "Cédric", "Célian", "Charles", "Clément", "Corentin", "Cyril", "Damien", "Daniel", "David", "Diego", "Dylan", "Edgar", "Emilio", "Enzo", "Eric", "Étienne", "Fabien", "Félix", "Florian", "Gabin", "Gaël", "Gaspard", "Gaston", "Gianni", "Gilles", "Gustave", "Hakim", "Hector", "Henri", "Ilyes", "Ismaël", "Jacob", "Jules", "Julien", "Karim", "Kevin", "Kylian", "Lazare", "Léo", "Léon", "Loïc", "Lorenzo", "Louis", "Lucas", "Mathis", "Maxime", "Mehdi", "Milan", "Mohamed", "Nabil", "Nathan", "Nils", "Noé", "Oscar", "Pablo", "Pascal", "Paulo", "Pierre", "Quentin", "Rafael", "Rayan", "Rémi", "Romain", "Samir", "Sacha", "Santiago", "Selim", "Simon", "Soren", "Stefan", "Tariq", "Théo", "Thibault", "Timéo", "Tomás", "Valentin", "Victor", "Vladimir", "Xavier", "Yanis", "Youssef", "Zacharie"];
const LAST = ["Valdès", "Morel", "Okafor", "Brandt", "Carvalho", "Lemoine", "Santoro", "Kovac", "Duarte", "Nakamura", "Haddad", "Petrov", "Lindqvist", "Moreau", "Bianchi", "Abara", "Fontaine", "Rossi", "Keller", "Varga", "Almeida", "Andersen", "Baptista", "Barbier", "Bastos", "Benali", "Berger", "Blanc", "Bonnet", "Bouchard", "Bourgeois", "Brun", "Caron", "Castillo", "Chevalier", "Costa", "Dubois", "Dumont", "Durand", "Eriksen", "Esposito", "Faure", "Fernandez", "Fischer", "Fournier", "Garnier", "Gauthier", "Gomez", "Gonzalez", "Grimaldi", "Guerin", "Hansen", "Hoffmann", "Ibrahim", "Ivanov", "Jovanovic", "Kaya", "Klein", "Kowalski", "Lacroix", "Lambert", "Laurent", "Lefebvre", "Leroy", "Lopes", "Lucas", "Mancini", "Marchand", "Martin", "Mercier", "Meyer", "Moulin", "Muller", "Navarro", "Neumann", "Nielsen", "Novak", "Olsen", "Ortega", "Pavlov", "Pereira", "Perrin", "Petit", "Picard", "Pinto", "Ramos", "Renard", "Ricci", "Rivera", "Robin", "Rodrigues", "Roussel", "Salvi", "Schmidt", "Silva", "Simon", "Sokolov", "Sousa", "Tessier", "Thomas", "Torres", "Vasseur", "Vidal", "Vincent", "Weber", "Yilmaz", "Zanetti", "Zielinski"];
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
const r2 = (x: number) => Math.round(x * 100) / 100;
const SALARY: Record<number, number> = { 1: 0.25, 2: 0.5, 3: 1, 4: 2, 5: 3, 6: 4, 7: 5, 8: 7.5, 9: 10, 10: 15 };
const VALUE: Record<number, number> = { 1: 2.5, 2: 5, 3: 7.5, 4: 10, 5: 15, 6: 30, 7: 40, 8: 50, 9: 75, 10: 100 };
const cl10 = (r: number) => Math.max(1, Math.min(10, Math.round(r)));
const salary = (r: number) => SALARY[cl10(r)];
const value = (r: number) => VALUE[cl10(r)];
// Valeur marchande évolutive d'un joueur : le dernier prix payé entre managers (offre, enchère, option d'achat) devient son estimation.
// Le prix de base (selon la note) reste utilisé pour la vente rapide, le recrutement et les enchères de départ.
let MVMAP: Record<string, { v: number; r: number }> = {};
const pv = (p: any): number => { const m = p?.id ? MVMAP[p.id] : null, b = value(p.rating); return m ? Math.max(1, r2(m.v * b / value(m.r))) : b; };
function setMv(game: any, p: any, price: number) {
  const base = value(p.rating);
  (game.state.mv ??= {})[p.id] = { v: Math.min(base * 3, Math.max(base * 0.3, price)), r: p.rating };
  MVMAP = game.state.mv;
}
const PRIZES = [100, 90, 80, 70, 60, 50, 50, 50]; // prime de fin de saison selon le classement
const CAPTAIN = [3, 2, 1]; // carte Staff « Capitaine » pour les 3 premiers
const MIN_SQUAD = 11; // effectif minimum après des ventes forcées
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
// Journal des finances : une ligne par mouvement d'argent (montant signé, + = recette, − = dépense)
const led = async (game: any, g: any, amount: number, label: string) => {
  if (!amount) return;
  await admin.from(T.led).insert({ game_id: game.id, user_id: g.user_id, season: game.season, phase: game.phase, label, amount: r2(amount) });
};
const getGps = async (id: string): Promise<any[]> =>
  await must(admin.from(T.gp).select("*").eq("game_id", id).order("seat"));
const getPlayers = async (id: string): Promise<any[]> =>
  ((await must(admin.from(T.pl).select("*").eq("game_id", id))) as any[]).map((p) => (p.banned ? { ...p, injured: Math.max(p.injured ?? 0, 99) } : p.academy ? (p.owner_id ? { ...p, ac: p.owner_id, owner_id: `academy:${p.owner_id}` } : { ...p, owner_id: "academy:pool" }) : p)); // joueur « demande à partir » : indisponible toute la saison ; joueur au centre de formation : hors effectif (owner « academy:… », p.ac = vrai propriétaire)
const saveGame = async (g: any) => {
  await must(admin.from(T.games).update({
    status: g.status, phase: g.phase, season: g.season, round: g.round, state: g.state,
    ...(g.settingsDirty ? { settings: g.settings } : {}),
    updated_at: new Date().toISOString(),
  }).eq("id", g.id));
};
const saveGp = async (g: any) => {
  await must(admin.from(T.gp).update({
    budget: g.budget, gloire: g.gloire, titles: g.titles, season_pts: g.season_pts,
    season_gf: g.season_gf, season_ga: g.season_ga, ready: g.ready, formation: g.formation,
    lvl_stadium: g.lvl_stadium, lvl_training: g.lvl_training, lvl_scouting: g.lvl_scouting, lvl_academy: g.lvl_academy ?? 0, lvl_medical: g.lvl_medical,
  }).eq("game_id", g.game_id).eq("user_id", g.user_id));
};

// Verrou réel par partie (bail de 45 s) : une seule action à la fois, les autres attendent.
const LOCK_MS = 45000;
async function claim(id: string, held?: string[]): Promise<any> {
  for (let i = 0; i < 60; i++) {
    const cur: any = await must(admin.from(T.games).select("*").eq("id", id).maybeSingle());
    if (!cur) fail("Partie introuvable.");
    const busy = cur.lock_until && new Date(cur.lock_until).getTime() > Date.now();
    if (!busy) {
      const { data } = await admin.from(T.games)
        .update({ version: cur.version + 1, updated_at: new Date().toISOString(), lock_until: new Date(Date.now() + LOCK_MS).toISOString() })
        .eq("id", id).eq("version", cur.version).select().maybeSingle();
      if (data) { held?.push(id); MVMAP = (data as any).state?.mv ?? {}; return data; }
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return fail("Une autre action est en cours, réessaie dans un instant.");
}
async function unlock(id: string) {
  try { await admin.from(T.games).update({ lock_until: null }).eq("id", id); } catch { /* le bail expirera seul */ }
}

function genName(used: Set<string>): string {
  // Aucun doublon : on tire au hasard, puis on parcourt toutes les combinaisons restantes
  for (let i = 0; i < 300; i++) {
    const n = `${pickOne(FIRST)} ${pickOne(LAST)}`;
    if (!used.has(n)) { used.add(n); return n; }
  }
  const start = rnd(FIRST.length * LAST.length);
  for (let k = 0; k < FIRST.length * LAST.length; k++) {
    const j = (start + k) % (FIRST.length * LAST.length);
    const n = `${FIRST[Math.floor(j / LAST.length)]} ${LAST[j % LAST.length]}`;
    if (!used.has(n)) { used.add(n); return n; }
  }
  for (let m = 2; ; m++) { const n = `${pickOne(FIRST)} ${pickOne(LAST)} ${["II", "III", "IV", "V", "VI"][m - 2] ?? m}`; if (!used.has(n)) { used.add(n); return n; } }
}
// Répartition des notes : la plupart des joueurs sont moyens, les très bons sont rares.
// Draft : 17 % de 1-2, 80 % de 3-6, 3 % de 7-8. Autres phases : 13 % de 1-2, 80 % de 3-6, 5 % de 7-8, 1,5 % de 9, 0,5 % de 10.
function rollRating(draft: boolean): number {
  const x = rnd(1000);
  const lo = draft ? 170 : 130, hi = draft ? 970 : 930;
  if (x < lo) return 1 + rnd(2);
  if (x < hi) return 3 + rnd(4);
  if (draft || x < 980) return 7 + rnd(2);
  return x < 995 ? 9 : 10;
}
const genPlayer = (gameId: string, position: string, used: Set<string>, rating?: number, star = false) => ({
  game_id: gameId, owner_id: null, name: genName(used), position,
  rating: rating ?? rollRating(false), injured: 0, is_star: star,
});
// ---------- Joueurs réels (championnats) ----------
// Table supermanager_real_players : G/DEF/MIL/ATT → codes du moteur GK/DEF/MID/ATT.
const REAL_NOTE: Record<string, string> = { GK: "note_gardien", DEF: "note_defense", MID: "note_milieu", ATT: "note_attaque" };
const REAL_POS: Record<string, string> = { GK: "G", DEF: "DEF", MID: "MIL", ATT: "ATT" };
const realCache = new Map<string, { at: number; rows: any[] }>();
// Une partie peut mélanger plusieurs championnats : on charge l'union de leurs joueurs.
async function loadReal(champs: string[]): Promise<any[]> {
  const key = [...champs].sort().join("|");
  const c = realCache.get(key);
  if (c && Date.now() - c.at < 10 * 60_000) return c.rows;
  const { data } = await admin.from("supermanager_real_players").select("*").in("championship_id", champs);
  const rows = data ?? [];
  realCache.set(key, { at: Date.now(), rows });
  return rows;
}
const realRatings = (r: any) => Object.fromEntries(Object.entries(REAL_NOTE).filter(([, col]) => r[col] > 0).map(([pos, col]) => [pos, r[col]]));
// Une carte « JR » garde le nom du joueur retraité : la carte d'origine ne doit jamais revenir dans le jeu
const nameBase = (n: any) => String(n).replace(/ JR$/, "");
const realName = (r: any) => `${r.firstname ? r.firstname + " " : ""}${r.surname_}`.trim();
// Carte pour une partie : joueur réel du championnat choisi (sans doublon), sinon joueur fictif.
async function genCard(game: any, position: string, used: Set<string>, rating?: number, star = false): Promise<any> {
  const champ: string[] = game.settings?.championships?.length ? game.settings.championships : game.settings?.championship ? [game.settings.championship] : [];
  if (game.settings?.realPlayers && champ.length) {
    const code = REAL_POS[position], col = REAL_NOTE[position];
    const cands = (await loadReal(champ)).filter((r) =>
      (r.poste_principal === code || r.poste_secondaire === code) && r[col] > 0 && !used.has(realName(r)));
    if (cands.length) {
      const r = pickOne(cands);
      const name = realName(r); used.add(name);
      return { game_id: game.id, owner_id: null, name, position, rating: r[col], injured: 0, is_star: star, country_code: r.country_code, club: r.club_id, ratings: realRatings(r) };
    }
  }
  return genPlayer(game.id, position, used, rating, star);
}
// Un pool = 16 nouvelles cartes, créées au moment où le pool s'ouvre.
async function makePool(game: any) {
  const existing = await getPlayers(game.id);
  const used = new Set<string>(existing.map((p) => nameBase(p.name)));
  const out: any[] = [];
  for (const [pos, c] of Object.entries(POOL_SPEC)) for (let i = 0; i < c; i++) out.push(await genCard(game, pos, used, rollRating(true)));
  await must(admin.from(T.pl).insert(out));
}

// ---------- Ordre de passage (les moins bien classés passent d'abord) ----------
function orderGps(game: any, gps: any[]): any[] {
  const lr = game.state?.lastRanks;
  if (!lr) return [...gps].sort((a, b) => a.seat - b.seat);
  return [...gps].sort((a, b) => (lr[b.user_id] ?? 0) - (lr[a.user_id] ?? 0) || a.seat - b.seat);
}

// ---------- Composition et puissance ----------
// Note effective sur une ligne : note du poste si le joueur le tient (principal ou secondaire). Joueur réel hors de ses postes : 0 ; joueur fictif : pénalité.
const eff = (p: any, line: string) =>
  p.position === line ? p.rating : p.ratings ? (p.ratings[line] > 0 ? p.ratings[line] : 0) : Math.max(1, p.rating - (line === "GK" ? 3 : 2));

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
    // Un seul gardien sur le terrain (sauf si l'effectif disponible ne permet pas de faire autrement)
    if ([...res.def, ...res.mid, ...res.att].some((p: any) => p.position === "GK") &&
        healthy.filter((p) => p.position !== "GK").length >= F[0] + F[1] + F[2]) {
      fail("Tu ne peux pas aligner deux gardiens : un seul gardien sur le terrain.");
    }
    return res;
  }
  const used = new Set<string>();
  const take = (pos: string, n: number) => {
    const pool = healthy.filter((p) => !used.has(p.id));
    const field = pos === "GK" ? pool : pool.filter((p) => p.position !== "GK"); // un seul gardien sur le terrain
    const c = (field.length >= n ? field : pool).sort((a, b) =>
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
const effC = (p: any, line: string, cap?: any, adj?: any) => Math.max(p.ratings ? 0 : 1, eff(p, line) + (cap && cap.id === p.id ? cap.bonus : 0) + (adj?.[p.id] ?? 0));
function capFor(game: any, uid: string, chosen: string | undefined, L: any) {
  const b = game.state.captains?.[uid];
  if (!b) return null;
  const starters = [L.gk, ...L.def, ...L.mid, ...L.att];
  const pick = starters.find((p: any) => p.id === chosen) ?? [...starters].sort((x: any, y: any) => y.rating - x.rating)[0];
  return { id: pick.id, bonus: b };
}
function powers(L: any, cap?: any, adj?: any) {
  const m = L.mid.map((p: any) => effC(p, "MID", cap, adj)), a = L.att.map((p: any) => effC(p, "ATT", cap, adj)), df = L.def.map((p: any) => effC(p, "DEF", cap, adj));
  const gk = effC(L.gk, "GK", cap, adj);
  return {
    // Puissance = addition des notes effectives (la défense compte aussi le gardien)
    mid: m.reduce((s: number, x: number) => s + x, 0),
    att: a.reduce((s: number, x: number) => s + x, 0),
    def: df.reduce((s: number, x: number) => s + x, 0) + gk,
  };
}

// ---------- Calendrier ----------
// Calendrier aller-retour : chaque manager affronte chacun des autres une fois à l'aller, une fois au retour (sans équipe fantôme).
// Avec un nombre impair de managers, celui qui ne joue pas la journée assiste au match en spectateur.
function makeSchedule(order: string[]) {
  const ids: (string | null)[] = [...order];
  if (ids.length % 2) ids.push(null);
  const m = ids.length, idx = (u: string) => order.indexOf(u);
  const rounds: string[][][] = [];
  let arr = [...ids];
  for (let r = 0; r < m - 1; r++) {
    const pairs: string[][] = [];
    for (let i = 0; i < m / 2; i++) {
      const a = arr[i], b = arr[m - 1 - i];
      if (a === null || b === null) continue;
      pairs.push(idx(a) < idx(b) ? [a, b] : [b, a]);
    }
    pairs.sort((x, y) => idx(x[0]) - idx(y[0]) || idx(x[1]) - idx(y[1]));
    rounds.push(pairs);
    arr = [arr[0], arr[m - 1], ...arr.slice(1, m - 1)];
  }
  // J1-J2, J1-J3, J2-J3… : les journées sont classées par leur premier affrontement
  rounds.sort((x, y) => idx(x[0][0]) - idx(y[0][0]) || idx(x[0][1]) - idx(y[0][1]));
  const back = rounds.map((r) => r.map(([a, b]) => [b, a]));
  return { schedule: [...rounds, ...back], half: rounds.length };
}
// Les managers qui ne jouent pas la journée (spectateurs) n'ont rien à préparer : ils sont prêts d'office.
async function restReady(game: any) {
  const play = new Set<string>(((game.state.schedule?.[game.round - 1] ?? []) as any[]).flat().filter(Boolean));
  for (const g of await getGps(game.id)) if (!play.has(g.user_id)) await must(admin.from(T.gp).update({ ready: true }).eq("game_id", game.id).eq("user_id", g.user_id));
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
// Une carte « JR » qui atteint la note 6 perd son « JR » (elle devient un joueur normal)
const isJr = (p: any) => / JR$/.test(String(p.name));
async function jrGraduate(game: any) {
  const pl = (await getPlayers(game.id)).filter((p) => isJr(p) && p.rating >= 6);
  for (const p of pl) {
    const name = String(p.name).replace(/ JR$/, "");
    await must(admin.from(T.pl).update({ name, why: `🎓 ${p.name} atteint la note ${p.rating} : il perd son « JR » et devient ${name}` }).eq("id", p.id));
    await addLog(game.id, `🎓 ${p.name} atteint la note ${p.rating} : il perd son « JR » et devient ${name}.`, "phase");
  }
}
async function enterPhase(game: any, phase: string) {
  game.phase = phase;
  await jrGraduate(game);
  if (["finance", "training", "scouting", "academy", "invest", "mercato", "deadline"].includes(phase)) game.round = 0;
  if (phase === "academy") await academyStart(game);
  if (phase === "training") await retireMark(game);
  if (phase === "mercato") {
    game.state.mini = { offers: await exileOffers(game, (game.state.exile?.pids ?? []) as string[]), help: { v: 2, uids: [], by: {} } }; game.state.loanReqs = []; game.state.infoReqs = [];
    await addLog(game.id, "🤝 Mercato ! Avant le dernier jour, proposez des joueurs à prix fixe, des échanges (joueurs + argent) ou des prêts (+2 à la note pendant le prêt) aux autres managers. Le dernier jour du mercato commence quand tout le monde a terminé.", "phase");
  }
  if (phase === "scouting") game.state.offers = {};
  if (phase === "invest") game.state.coachOffers = {};
  if (phase === "deadline") {
    const gps = await getGps(game.id), so = seasonOrderOf(game, gps);
    game.state.mercato = { order: [...so, so[0]], turn: 0, status: "choose", cur: null, history: [] };
    await addLog(game.id, `Dernier jour du mercato ! Chaque manager choisit à son tour un poste, un joueur (note de 1 à 10) est mis aux enchères. ${clubOf(gps, so[0])} (Joueur 1) joue deux fois.`, "phase");
  }
  await resetReady(game.id);
  await saveGame(game);
}

// Bilan de début de saison (sauf la 1re) : revenus du stade, puis salaires. Impossible d'être dans le rouge :
// un manager sans fonds suffisants doit vendre 1 à 5 joueurs (proposés aux autres à 75 %, sinon club fantôme à 50 %).
// Les joueurs prêtés la saison passée sont payés par l'emprunteur (salaire à la note qu'ils avaient pendant le prêt), pas par leur propriétaire.
// F.loanPay (figé au début du bilan, avant la fin des prêts) : pid → { owner, borrower, sal }. Un joueur acheté en fin de prêt (option levée / obligation) est payé par l'acheteur sur la ligne « prêtés la saison passée », à la note qu'il avait pendant le prêt, et non dans la masse salariale normale.
const loanWagesOf = (pl: any[], uid: string, F?: any) => r2(Object.entries(F?.loanPay ?? {}).filter(([pid, l]: any) => l.borrower === uid).reduce((s, [, l]: any) => s + l.sal, 0));
const wagesOf = (pl: any[], uid: string, F?: any) => r2(pl.filter((p) => p.ac === uid).reduce((s, p) => s + salary(p.rating), 0) + pl.filter((p) => p.owner_id === uid && !F?.loanPay?.[p.id]).reduce((s, p) => s + salary(p.rating), 0) + loanWagesOf(pl, uid, F));
// ---------- Centre de formation ----------
async function genYouth(game: any, lo: number, hi: number, used: Set<string>): Promise<any> {
  const champ: string[] = game.settings?.championships?.length ? game.settings.championships : game.settings?.championship ? [game.settings.championship] : [];
  const poss = shuffle(["GK", "DEF", "DEF", "DEF", "MID", "MID", "MID", "ATT", "ATT", "ATT", "DEF", "MID"]);
  if (game.settings?.realPlayers && champ.length) {
    const all = await loadReal(champ);
    for (const position of poss) {
      const code = REAL_POS[position], col = REAL_NOTE[position];
      const cands = all.filter((r) => (r.poste_principal === code || r.poste_secondaire === code) && r[col] >= lo && r[col] <= hi && !used.has(realName(r)));
      if (cands.length) { const r = pickOne(cands), name = realName(r); used.add(name); return { game_id: game.id, owner_id: null, name, position, rating: r[col], injured: 0, is_star: false, country_code: r.country_code, club: r.club_id, ratings: realRatings(r) }; }
    }
  }
  return genPlayer(game.id, pickOne(poss), used, lo + rnd(hi - lo + 1), false);
}
// ---------- Temps forts de la partie (fin de partie) ----------
async function computeHighlights(gameId: string) {
  const gps = (await must(admin.from(T.gp).select("user_id,club_name,display_name,color").eq("game_id", gameId))) as any[];
  const byUid = new Map(gps.map((g) => [g.user_id, g])), byClub = new Map(gps.map((g) => [g.club_name, g]));
  const who = (g: any) => (g ? { club: g.club_name, manager: g.display_name, color: g.color } : { club: "—", manager: "" });
  const matches = (await must(admin.from(T.ma).select("season,home_id,away_id,goals_home,goals_away,detail").eq("game_id", gameId))) as any[];
  const logs = (await must(admin.from(T.log).select("text").eq("game_id", gameId).in("kind", ["match", "phase"]).limit(20000))) as any[];
  const led = (await must(admin.from(T.led).select("user_id,label,amount").eq("game_id", gameId))) as any[];
  const hist = (await must(admin.from("supermanager_pl_hist").select("player_id,owner_id").eq("game_id", gameId).limit(50000))) as any[];
  const pls = (await must(admin.from(T.pl).select("id,name,is_star,owner_id").eq("game_id", gameId))) as any[];
  const plById = new Map(pls.map((p) => [p.id, p]));
  const tops = (m: Map<string, number>, n = 3) => [...m.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, n);
  const inc = (m: Map<string, number>, k: string, v = 1) => m.set(k, (m.get(k) ?? 0) + v);
  const gf = new Map<string, number>(), ga = new Map<string, number>();
  for (const m of matches) { if (!byUid.has(m.home_id) || !byUid.has(m.away_id)) continue; inc(gf, m.home_id, m.goals_home); inc(gf, m.away_id, m.goals_away); inc(ga, m.home_id, m.goals_away); inc(ga, m.away_id, m.goals_home); }
  const spent = new Map<string, number>();
  for (const l of led) if (Number(l.amount) < 0 && byUid.has(l.user_id)) inc(spent, l.user_id, -Number(l.amount));
  const owners = new Map<string, Set<string>>();
  for (const h of hist) if (h.owner_id && byUid.has(h.owner_id)) { if (!owners.has(h.owner_id)) owners.set(h.owner_id, new Set()); owners.get(h.owner_id)!.add(h.player_id); }
  const nPl = new Map<string, number>([...owners.entries()].map(([k, v]) => [k, v.size]));
  const d1 = new Map<string, number>(), inj = new Map<string, number>(), red = new Map<string, number>();
  for (const l of logs) {
    const t = String(l.text);
    let m = /^🎲 (.+) \(dé 1\) :/.exec(t); if (m && byClub.has(m[1])) inc(d1, byClub.get(m[1]).user_id);
    m = /^(?:🩹 blessure légère|🚑 blessure grave[^:]*) : .+ \((.+)\) quitte la partie/.exec(t); if (m && byClub.has(m[1])) inc(inj, byClub.get(m[1]).user_id);
    m = /^🟥 carton rouge[^:]*: .+ \((.+)\) quitte la partie/.exec(t); if (m && byClub.has(m[1])) inc(red, byClub.get(m[1]).user_id);
  }
  const played = new Map<string, number>(), seasonsOf = new Map<string, Set<number>>(), lastClub = new Map<string, string>();
  for (const m of [...matches].sort((a, b) => a.season - b.season)) {
    for (const side of ["a", "b"]) {
      const S = m.detail?.[side]; if (!S?.lineup) continue;
      const lu = S.lineup, ids = [lu.gk, ...(lu.def ?? []), ...(lu.mid ?? []), ...(lu.att ?? [])].filter(Boolean).map((x: any) => x.id);
      for (const id of new Set<string>(ids)) { inc(played, id); if (!seasonsOf.has(id)) seasonsOf.set(id, new Set()); seasonsOf.get(id)!.add(m.season); lastClub.set(id, S.name); }
    }
  }
  const starSeasons = new Map<string, number>(), starOf = [...seasonsOf.entries()].filter(([id]) => plById.get(id)?.is_star);
  for (const [id, set] of starOf) starSeasons.set(id, set.size);
  const priceM = new Map<string, { v: number; uid: string; name: string }>();
  for (const l of led) {
    const a = Number(l.amount); if (a >= 0 || !byUid.has(l.user_id)) continue;
    const lab = String(l.label); if (lab.includes(" / ") || /Entraînement|Salaires|Investissement|Staff/.test(lab)) continue;
    const m = /(?:reçoit |levée : |Recrutement[^:]*: |Dernier jour[^:]*: |Coup de pouce[^:]*: )(.+?)\s*(?:\(\d+\))?\s*$/.exec(lab); if (!m) continue;
    const nm = m[1].trim(), cur = priceM.get(nm);
    if (!cur || -a > cur.v) priceM.set(nm, { v: -a, uid: l.user_id, name: nm });
  }
  const mgr = (m: Map<string, number>, key: string, ico: string, title: string, unit: string, fmt?: (v: number) => string) => {
    const t = tops(m); if (!t.length) return null;
    return { key, ico, title, unit, winner: who(byUid.get(t[0][0])), value: fmt ? fmt(t[0][1]) : String(t[0][1]), rank: t.map(([id, v]) => ({ ...who(byUid.get(id)), value: fmt ? fmt(v) : String(v) })) };
  };
  const out: any[] = [
    mgr(ga, "ga", "🥅", "La défense passoire", "buts encaissés"),
    mgr(gf, "gf", "⚽", "La meilleure attaque", "buts marqués"),
    mgr(spent, "spent", "💸", "Le plus dépensier", "M€ dépensés", (v) => String(Math.round(v * 10) / 10)),
    mgr(nPl, "players", "👥", "Le plus de joueurs différents", "joueurs"),
    mgr(d1, "d1", "🎲", "Le roi du dé n°1", "lancers"),
    mgr(inj, "inj", "🚑", "L'infirmerie pleine", "blessures (légères + graves)"),
    mgr(red, "red", "🟥", "Le plus de cartons rouges", "cartons rouges"),
  ];
  const pl = (key: string, ico: string, title: string, unit: string, m: Map<string, number>, extra?: (id: string) => string) => {
    const t = tops(m); if (!t.length) return null;
    const row = (id: string, v: number) => ({ club: lastClub.get(id) ?? "—", manager: "", player: plById.get(id)?.name ?? "?", value: String(v), extra: extra?.(id) ?? "" });
    const w = row(t[0][0], t[0][1]);
    return { key, ico, title, unit, winner: { club: w.club, manager: "", color: byClub.get(w.club)?.color }, player: w.player, value: w.value, extra: w.extra, rank: t.map(([id, v]) => row(id, v)) };
  };
  out.push(pl("star", "⭐", "Le joueur star le plus fidèle", "saisons jouées", starSeasons));
  const pt = [...priceM.values()].sort((a, b) => b.v - a.v).slice(0, 3);
  out.push(pt.length ? { key: "price", ico: "💰", title: "Le joueur bankroll", unit: "M€", winner: who(byUid.get(pt[0].uid)), player: pt[0].name, value: String(pt[0].v), rank: pt.map((x) => ({ ...who(byUid.get(x.uid)), player: x.name, value: String(x.v) })) } : null);
  out.push(pl("matches", "🏟️", "Le joueur qui a le plus joué", "matchs joués", played));
  return out.filter(Boolean);
}
// ---------- Mode Retraités ----------
// À partir de la saison 3 : 0 (30 %), 1 (60 %) ou 2 (10 %) joueurs de note > 6 par équipe jouent leur dernière saison (+2, contour gris, invendables au club fantôme)
async function retireMark(game: any) {
  if (!retOn(game) || game.season < 3) return;
  const gps = await getGps(game.id), pl = await getPlayers(game.id), loaned = loanedIds(game);
  for (const g of gps) {
    const mine = pl.filter((p) => p.owner_id === g.user_id), already = mine.filter((p) => p.retiring).length;
    const roll = rnd(100), want = roll < 30 ? 0 : roll < 90 ? 1 : 2; // 30 % aucun, 60 % un, 10 % deux
    const n = Math.min(want, Math.max(0, mine.length - BOT_MIN - 1 - already));
    const gks = mine.filter((p) => p.position === "GK").length;
    const cands = shuffle(mine.filter((p) => !p.retiring && !isJr(p) && p.rating > 6 && !loaned.has(p.id) && !(p.position === "GK" && gks <= 2)));
    for (const p of cands.slice(0, n)) {
      const before = p.rating;
      await loanRate(game, p, 2, "👴 Dernière saison", `${p.name} joue sa dernière saison : note ${before} → ${Math.min(10, before + 2)} (+2). Il prendra sa retraite en fin de saison ; il est invendable au club fantôme.`, [g.user_id], { retiring: true, why: "Dernière saison (+2) — retraite en fin de saison" });
      await addLog(game.id, `👴 ${g.club_name} : ${p.name} (${p.position}) joue sa dernière saison, note ${before} → ${p.rating}.`, "phase");
    }
  }
}
// Fin de saison : les retraités quittent leur club ; leur carte revient en jeu (« NOM JR », note ÷ 3 arrondie au plus bas), accessible seulement via le centre de formation
async function retireOut(game: any) {
  const pl = (await getPlayers(game.id)).filter((p) => p.retiring);
  if (!pl.length) return;
  const gps = await getGps(game.id);
  game.state.loans = loansOf(game).filter((l: any) => !pl.some((p) => p.id === l.pid));
  game.state.loanReqs = (game.state.loanReqs ?? []).filter((r: any) => !pl.some((p) => p.id === r.pid));
  for (const p of pl) {
    const nr = Math.max(1, Math.floor(p.rating / 3)), name = String(p.name).endsWith(" JR") ? p.name : `${p.name} JR`;
    const ratings = p.ratings ? Object.fromEntries(Object.entries(p.ratings).map(([k, v]: any) => [k, v > 0 ? Math.max(1, Math.floor(v / 3)) : v])) : null;
    await must(admin.from(T.pl).update({ owner_id: null, academy: true, retiring: false, name, rating: nr, ratings, injured: 0, suspended: false, banned: false, why: `👴 ${p.name} prend sa retraite (note ${p.rating}) et devient la carte « ${name} » (note ${nr}) : remise en jeu, uniquement via le centre de formation` }).eq("id", p.id));
    const ow = gps.find((g) => g.user_id === p.owner_id);
    await addLog(game.id, `👴 Retraite : ${p.name} (${p.position}, ${p.rating}) quitte ${ow?.club_name ?? "son club"} et devient « ${name} » (note ${nr}) : sa carte est remise en jeu, uniquement via le centre de formation.`, "phase");
  }
}
// Début de la phase « Centre de formation » : chaque centre fait sortir un jeune (s'il reste une place), qui arrive dans le centre.
async function academyStart(game: any) {
  const gps = await getGps(game.id), pl = await getPlayers(game.id), used = new Set<string>(pl.map((p) => nameBase(p.name))), reserved = new Set<string>();
  game.state.academy = { cands: {} };
  for (const g of gps) {
    const A = acadOf(g), list: any[] = [];
    for (const [lo, hi] of A.offers) {
      const jrs = pl.filter((p) => p.owner_id === "academy:pool" && !reserved.has(p.id) && p.rating >= lo && p.rating <= hi);
      if (jrs.length) { const jr = pickOne(jrs); reserved.add(jr.id); list.push({ id: jr.id, jr: true, lo, hi, p: jr }); } // un retraité « JR » remis en jeu : accessible uniquement par le centre
      else { const card = await genYouth(game, lo, hi, used); used.add(card.name); list.push({ id: `new-${g.user_id.slice(0, 8)}-${list.length}-${rnd(1000000)}`, jr: false, lo, hi, p: card }); }
    }
    game.state.academy.cands[g.user_id] = list;
    await addLog(game.id, `🎓 ${g.club_name} : ${list.length} jeune(s) disponible(s) au ${A.name} (${A.places.length} place(s)).`, "phase");
  }
}
const needsAcademy = (gps: any[], pl: any[], game?: any) => !!game && acadOn(game);
// Fin de saison : chaque joueur du centre prend le bonus de sa place
async function academyBoost(game: any) {
  if (!acadOn(game)) return;
  const gps = await getGps(game.id), pl = (await getPlayers(game.id)).filter((p) => p.ac);
  for (const p of pl) {
    if (p.rating >= 10) continue;
    const A = acadOf(gps.find((g) => g.user_id === p.ac)), b = A.places[p.academy_slot ?? 0]?.b ?? 1;
    await loanRate(game, p, b, "🎓 Centre de formation", `${p.name} a progressé au centre de formation : note ${p.rating} → ${Math.min(10, p.rating + b)} (+${b}).`, [p.ac], { why: `Centre de formation (+${b} en fin de saison)` });
    await addLog(game.id, `🎓 ${p.name} progresse au centre de formation (+${b}).`, "finance");
  }
}
// Revente d'un joueur du centre à un pourcentage de sa valeur estimée (selon sa place)
async function acadSell(game: any, uid: string, pid: string) {
  if (!["academy", "invest", "mercato"].includes(game.phase)) fail("La revente depuis le centre se fait pendant l'intersaison.");
  const gps = await getGps(game.id), pl = await getPlayers(game.id), me = gps.find((g) => g.user_id === uid)!;
  const p = pl.find((x) => x.id === pid && x.ac === uid) ?? fail("Ce joueur n'est pas dans ton centre de formation.");
  const A = acadOf(me), pct = A.places[p.academy_slot ?? 0]?.r ?? A.places[0].r, price = r2(pv(p) * pct);
  const jr = / JR$/.test(p.name); // les cartes « JR » ne repartent que dans le centre
  const moved = await must(admin.from(T.pl).update({ owner_id: null, academy: jr, academy_slot: null, why: `Vente depuis le centre de formation (${price} M€)` }).eq("id", p.id).eq("owner_id", uid).select()) as any[];
  if (!moved.length) fail("Vente impossible.");
  me.budget = r2(Number(me.budget) + price);
  await led(game, me, price, `Vente de ${p.name} (${p.rating}) du centre de formation (${Math.round(pct * 100)} %)`);
  await addLog(game.id, `💸 ${me.club_name} revend ${p.name} (${p.position}, ${p.rating}) du centre de formation pour ${price} M€.`, "finance");
  await saveGp(me);
}
async function startFinance(game: any) {
  await academyBoost(game);
  await retireOut(game);
  const gps = await getGps(game.id);
  const prizes: Record<string, any> = Object.fromEntries((game.state.lastSeason?.ranking ?? []).map((r: any) => [r.uid, r]));
  game.state.finance = { stage: "sell", per: {}, need: [], sold: {}, listings: [] };
  { const pl0 = await getPlayers(game.id); game.state.finance.loanPay = Object.fromEntries(loansOf(game).map((l: any) => [l.pid, { owner: l.owner, borrower: l.borrower, sal: salary(pl0.find((p: any) => p.id === l.pid)?.rating ?? 0) }])); }
  for (const g of gps) {
    const income = 15 * g.lvl_stadium, before = r2(Number(g.budget) - (prizes[g.user_id]?.prize ?? 0));
    g.budget = r2(Number(g.budget) + income); await led(game, g, income, "Recettes du stade");
    game.state.finance.per[g.user_id] = { before, prize: prizes[g.user_id]?.prize ?? 0, captain: prizes[g.user_id]?.captain ?? 0, stadium: income, wages: 0, squadSize: 0, after: 0 };
    await saveGp(g);
  }
  if (await resolveLoans(game)) return;
  await checkFinance(game);
}
async function checkFinance(game: any) {
  const gps = await getGps(game.id), pl = await getPlayers(game.id), F = game.state.finance;
  F.need = []; F.sold = {}; F.listings = [];
  for (const g of gps) {
    const w = wagesOf(pl, g.user_id, F), size = pl.filter((p) => p.owner_id === g.user_id).length;
    F.per[g.user_id].loanWages = loanWagesOf(pl, g.user_id, F);
    F.per[g.user_id].wages = w; F.per[g.user_id].squadSize = size;
    if (Number(g.budget) < w && size > MIN_SQUAD) F.need.push(g.user_id);
  }
  if (F.need.length) {
    F.stage = "sell";
    await resetReady(game.id);
    await saveGame(game);
    await addLog(game.id, `Salaires : ${F.need.map((u: string) => clubOf(gps, u)).join(", ")} ne peu${F.need.length > 1 ? "vent" : "t"} pas payer les salaires et doi${F.need.length > 1 ? "vent" : "t"} vendre 1 à 5 joueurs.`, "finance");
  } else await payWages(game);
}
async function payWages(game: any) {
  const gps = await getGps(game.id), pl = await getPlayers(game.id), F = game.state.finance;
  for (const g of gps) {
    const w = wagesOf(pl, g.user_id, F), paid = Math.min(w, Number(g.budget));
    g.budget = r2(Number(g.budget) - paid); await led(game, g, -paid, "Salaires des joueurs");
    { const q = F.per[g.user_id]; q.other = r2(Number(g.budget) - q.before - q.prize - q.stadium); } // ventes après prêt, options/obligations, ventes forcées…
    Object.assign(F.per[g.user_id], { wages: w, loanWages: loanWagesOf(pl, g.user_id, F), paid, after: g.budget, squadSize: pl.filter((p) => p.owner_id === g.user_id).length });
    await saveGp(g);
    await addLog(game.id, `Finances ${g.club_name} : salaires −${paid} M€${paid < w ? " (plafonnés par le budget)" : ""} → budget ${g.budget} M€`, "finance");
  }
  F.stage = "paid"; F.need = []; F.listings = [];
  await resetReady(game.id);
  await saveGame(game);
}
async function forcedSell(game: any, uid: string, ids: string[]) {
  const F = game.state.finance;
  if (game.phase !== "finance" || !F || F.stage !== "sell") fail("Aucune vente forcée en cours.");
  if (!F.need.includes(uid)) fail("Tu n'as pas à vendre de joueurs.");
  if (F.sold[uid]) fail("Tu as déjà choisi tes joueurs à vendre.");
  const pl = await getPlayers(game.id), mine = pl.filter((p) => p.owner_id === uid);
  const list = [...new Set(ids)];
  if (list.length < 1 || list.length > 5) fail("Choisis entre 1 et 5 joueurs à vendre.");
  if (list.some((id) => !mine.find((p) => p.id === id))) fail("Joueur inconnu.");
  if (list.some((id) => loanedIds(game).has(id))) fail("Un joueur prêté ne peut pas être vendu.");
  if (list.some((id) => mine.find((p) => p.id === id)?.retiring)) fail("Un joueur qui joue sa dernière saison (retraité) ne peut en aucun cas être vendu, échangé ni prêté.");
  if (mine.length - list.length < MIN_SQUAD) fail(`Il doit te rester au moins ${MIN_SQUAD} joueurs.`);
  const gps = await getGps(game.id);
  for (const id of list) {
    const p = mine.find((x) => x.id === id)!;
    F.listings.push({ id: crypto.randomUUID(), pid: p.id, seller: uid, name: p.name, position: p.position, rating: p.rating, country_code: p.country_code ?? null, club: p.club ?? null, price: r2(value(p.rating) * 0.75) });
  }
  F.sold[uid] = true;
  await addLog(game.id, `Vente forcée : ${clubOf(gps, uid)} met ${list.length} joueur(s) sur le marché (75 % de leur valeur).`, "finance");
  if (F.need.every((u: string) => F.sold[u])) {
    F.stage = "market";
    await resetReady(game.id);
    for (const u of F.need) await must(admin.from(T.gp).update({ ready: true }).eq("game_id", game.id).eq("user_id", u));
    await addLog(game.id, "Marché des ventes forcées ouvert : les autres managers peuvent acheter ces joueurs à 75 % ; les invendus iront au club fantôme à 50 %.", "finance");
  }
  await saveGame(game);
}
async function marketBuy(game: any, uid: string, listingId: string) {
  const F = game.state.finance;
  if (game.phase !== "finance" || !F || F.stage !== "market") fail("Le marché n'est pas ouvert.");
  const l = F.listings.find((x: any) => x.id === listingId) ?? fail("Ce joueur n'est plus disponible.");
  if (l.seller === uid) fail("Tu ne peux pas racheter ton propre joueur.");
  const gps = await getGps(game.id), buyer = gps.find((g) => g.user_id === uid)!, seller = gps.find((g) => g.user_id === l.seller)!;
  if (Number(buyer.budget) < l.price) fail("Ton budget ne permet pas cet achat.");
  const size = (await getPlayers(game.id)).filter((p) => p.owner_id === uid).length;
  if (size >= MAX_SQUAD) fail("Ton effectif est complet (22 joueurs).");
  const moved = await must(admin.from(T.pl).update({ owner_id: uid, why: `Achat (Marché, ${l.price} M€)` }).eq("id", l.pid).eq("owner_id", l.seller).select()) as any[];
  if (!moved.length) fail("Ce joueur n'est plus disponible.");
  buyer.budget = r2(Number(buyer.budget) - l.price); seller.budget = r2(Number(seller.budget) + l.price);
  await saveGp(buyer); await saveGp(seller);
  await led(game, buyer, -l.price, `Achat de ${l.name} (${l.rating}) à ${seller.club_name}`); await led(game, seller, l.price, `Vente de ${l.name} (${l.rating}) à ${buyer.club_name}`);
  F.listings = F.listings.filter((x: any) => x.id !== listingId);
  await saveGame(game);
  await addLog(game.id, `Marché : ${buyer.club_name} achète ${l.name} (${l.position}, ${l.rating}) à ${seller.club_name} pour ${l.price} M€.`, "finance");
}
async function resolveMarket(game: any) {
  const F = game.state.finance, gps = await getGps(game.id);
  for (const l of F.listings) {
    const seller = gps.find((g) => g.user_id === l.seller)!, p50 = r2(value(l.rating) * 0.5);
    const moved = await must(admin.from(T.pl).update({ owner_id: null, why: `Vente (Club fantôme, ${p50} M€)` }).eq("id", l.pid).eq("owner_id", l.seller).select()) as any[];
    if (!moved.length) continue;
    seller.budget = r2(Number(seller.budget) + p50); await saveGp(seller); await led(game, seller, p50, `Vente de ${l.name} (${l.rating}) au club fantôme`);
    await addLog(game.id, `Club fantôme : rachète ${l.name} (${l.position}, ${l.rating}) à ${seller.club_name} pour ${p50} M€ (50 %).`, "finance");
  }
  F.listings = [];
  await checkFinance(game);
}
async function autoForcedSell(game: any) {
  const F = game.state.finance;
  for (const u of [...F.need]) {
    if (F.sold[u]) continue;
    const mine = (await getPlayers(game.id)).filter((p) => p.owner_id === u && !p.retiring).sort((a, b) => a.rating - b.rating);
    await forcedSell(game, u, mine.slice(0, Math.max(1, Math.min(3, mine.length - MIN_SQUAD))).map((p) => p.id));
  }
}

async function startSeason(game: any) {
  const gps = await getGps(game.id);
  const sch = makeSchedule(seasonOrderOf(game, gps));
  game.state.schedule = sch.schedule; game.state.half = sch.half; game.state.penalties = {};
  game.round = 1;
  for (const g of gps) { g.season_pts = 0; g.season_gf = 0; g.season_ga = 0; g.ready = false; await saveGp(g); }
  await must(admin.from(T.pl).update({ injured: 0, suspended: false }).eq("game_id", game.id));
  game.phase = "match";
  await saveGame(game);
  await restReady(game);
  await addLog(game.id, `Saison ${game.season} : coup d'envoi ! ${sch.schedule.length} journées au programme (matchs aller, mini-mercato, puis matchs retour).`, "phase");
}

async function endSeason(game: any) {
  const gps = await getGps(game.id);
  const ranked = shuffle(gps).sort((a, b) =>
    b.season_pts - a.season_pts || (b.season_gf - b.season_ga) - (a.season_gf - a.season_ga) || b.season_gf - a.season_gf
  );
  game.state.lastRanks = {};
  game.state.captains = {};
  game.state.lastSeason = { season: game.season, ranking: [] as any[] };
  for (let i = 0; i < ranked.length; i++) {
    const g = ranked[i];
    game.state.lastRanks[g.user_id] = i + 1;
    const gain = g.season_pts; // la gloire gagnée = les points de championnat de la saison
    const prize = PRIZES[Math.min(i, PRIZES.length - 1)], capb = i < CAPTAIN.length ? CAPTAIN[i] : 0;
    g.budget = r2(Number(g.budget) + prize); await led(game, g, prize, `Prime de classement (${i + 1}${i === 0 ? "er" : "e"})`);
    if (capb) game.state.captains[g.user_id] = capb;
    game.state.lastSeason.ranking.push({ uid: g.user_id, rank: i + 1, pts: g.season_pts, gf: g.season_gf, ga: g.season_ga, gloireGain: gain, prize, captain: capb });
    g.gloire += gain;
    if (i === 0) g.titles += 1;
    g.ready = false;
    await saveGp(g);
  }
  await addLog(game.id, `Fin de saison ${game.season} — classement : ${ranked.map((g, i) => `${i + 1}. ${g.club_name} (${g.season_pts} pts)`).join(" · ")}`, "season");
  await addLog(game.id, `🏆 ${ranked[0].club_name} remporte la saison ${game.season} !`, "season");
  await addLog(game.id, `💰 Primes de fin de saison : ${ranked.map((g, i) => `${g.club_name} +${PRIZES[Math.min(i, PRIZES.length - 1)]} M€${i < CAPTAIN.length ? ` et carte Capitaine +${CAPTAIN[i]}` : ""}`).join(" · ")}`, "season");

  const target = game.settings.targetGloire ?? 40;
  const done = ranked.filter((g) => g.gloire >= target);
  if (done.length || game.season >= (game.settings?.maxSeasons ?? MAX_SEASONS)) {
    const w = [...gps].sort((a, b) => b.gloire - a.gloire || b.titles - a.titles || Number(b.budget) - Number(a.budget))[0];
    game.status = "finished"; game.phase = "finished"; game.state.winner = w.user_id; game.state.endStamp = Date.now(); game.state.archive = null;
    game.state.pendingContinue = !!game.settings?.solo; game.state.champUid = ranked[0].user_id; // solo : on propose de continuer en doublant la gloire
    await saveGame(game);
    await addLog(game.id, `🎉 ${w.club_name} (${w.display_name}) gagne la partie avec ${w.gloire} points de gloire et ${w.titles} titre(s) !`, "end");
    return;
  }
  await seasonTail(game, gps, ranked);
}
// Suite de la fin de saison (aussi utilisée quand un solo continue après la victoire)
async function seasonTail(game: any, gps: any[], ranked: any[]) {
  // Les joueurs « qui demandaient à partir » et invendus perdent 2 points, puis peuvent rejouer
  const bn = await must(admin.from(T.pl).select("*").eq("game_id", game.id).eq("banned", true)) as any[];
  for (const p of bn) {
    const nr = Math.max(1, p.rating - 2), upd: any = { rating: nr, banned: false, why: "Invendu au Mercato" };
    if (p.ratings) upd.ratings = shiftRatings(p, nr, p.rating);
    await must(admin.from(T.pl).update(upd).eq("id", p.id));
    await addLog(game.id, `📉 ${p.name} (${p.position}) n'a pas été vendu : sa note passe de ${p.rating} à ${nr}, il pourra rejouer.`, "season");
  }
  // 3 titres de champion : 3 joueurs (note 6 à 10) demandent à partir et seront mis en vente au Mercato à 2× le prix de leur carte
  game.state.exile = null;
  const champ = ranked[0];
  if (champ.titles > 0 && champ.titles % 3 === 0) {
    const mine = (await getPlayers(game.id)).filter((p) => p.owner_id === champ.user_id && p.rating >= 6 && p.rating <= 10 && !loanedIds(game).has(p.id) && !p.retiring);
    const pick = shuffle(mine).slice(0, 3);
    if (pick.length) {
      game.state.exile = { uid: champ.user_id, pids: pick.map((p: any) => p.id) };
      await addLog(game.id, `🏆 ${champ.club_name} compte ${champ.titles} titres ! ${pick.map((p: any) => `${p.name} (${p.position}, ${p.rating})`).join(", ")} demande${pick.length > 1 ? "nt" : ""} à partir : mis en vente au Mercato à 2× le prix de la carte.`, "season");
    }
  }
  const so = seasonOrderOf(game, gps);
  game.state.seasonOrder = [...so.slice(1), so[0]];
  await addLog(game.id, `Nouvel ordre : ${game.state.seasonOrder.map((u: string, i: number) => `Joueur ${i + 1} = ${clubOf(gps, u)}`).join(" · ")}`, "phase");
  game.season += 1; game.round = 0;
  await must(admin.from(T.pl).update({ injured: 0, suspended: false }).eq("game_id", game.id));
  game.phase = "finance"; game.round = 0;
  await startFinance(game);
  await enterPhase(game, "finance");
}

// ---------- Résolution des phases ----------
// ---------- Match en direct : duel des milieux, puis phases d'attaque / de défense ----------
// state.live.pairs[] : un match par paire (v:2). Le match démarre par un duel automatique des milieux (liens +1 / +2) ;
// le vainqueur gagne une carte Boost (1 à 4) puis attaque. Un tour = une attaque (1 à 3 joueurs MIL/ATT) contre une défense (1 à 3 joueurs GK/DEF/MIL).
// But si attaque > défense (égalité : la défense gagne). Les joueurs engagés sont « utilisés » (grisés) : seul un remplaçant du banc peut les relayer.
// Le défenseur devient attaquant au tour suivant. Fin du match quand plus personne ne peut attaquer ni remplacer. L'équipe fantôme joue seule.
const GHOST = "ghost";
const MAX_SUBS = 5, MAX_SUB_SESSIONS = 3, MAX_ENGAGE = 3, MAX_TURNS = 60;
const isGhost = (id: string | null | undefined) => !id || id === GHOST;
const idsOfLineup = (L: any) => ({ gk: L.gk.id, def: L.def.map((p: any) => p.id), mid: L.mid.map((p: any) => p.id), att: L.att.map((p: any) => p.id) });
const spOf = (p: any, line: string, cap?: any, adj?: any) => ({ id: p.id, name: p.name, position: p.position, rating: p.rating, country_code: p.country_code ?? undefined, club: p.club ?? undefined, cc: countryOfP(p), ck: clubOfP(p), ratings: p.ratings ?? undefined, eff: effC(p, line, cap, adj), cap: cap && cap.id === p.id ? cap.bonus : undefined, adj: adj?.[p.id] || undefined });
const snapOf = (L: any, cap?: any, adj?: any) => ({ gk: spOf(L.gk, "GK", cap, adj), def: L.def.map((p: any) => spOf(p, "DEF", cap, adj)), mid: L.mid.map((p: any) => spOf(p, "MID", cap, adj)), att: L.att.map((p: any) => spOf(p, "ATT", cap, adj)) });
const NOT_TURN = "Ce n'est pas votre tour.";
const needTurn = (P: any, uid: string) => { if (P.pend?.length && P.pend[0].by !== uid) fail("En attente du choix de l'adversaire (blessure ou carton rouge)."); if (P.turn !== uid) fail(NOT_TURN); };
const livePair = (game: any, uid: string) => (game.state.live?.pairs ?? []).find((p: any) => p.ids.a === uid || p.ids.b === uid);
const keyOf = (P: any, id: string): "a" | "b" => (P.ids.a === id ? "a" : "b");
const otherId = (P: any, id: string) => (P.ids.a === id ? P.ids.b : P.ids.a);
const round1 = (x: number) => Math.round(x * 10) / 10;

// Liens entre milieux (mêmes schémas que l'écran) : orange (même pays OU même club) +1, vert (même pays ET même club) +2
const MLINKS: Record<string, string> = { "4-3-3": "1-2,2-3", "4-4-2": "1-2,2-3,3-4", "3-5-2": "1-3,1-4,2-3,3-4,4-5", "4-5-1": "1-2,1-3,2-3,3-4,3-5,4-5", "3-4-3": "1-2,2-3,3-4", "5-3-2": "1-2,2-3" };
const hashS = (s: string) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const COUNTRY_LIST = ["fr", "es", "pt", "it", "de", "gb-eng", "nl", "be", "br", "ar", "uy", "co", "ma", "sn", "ci", "ng", "gh", "cm", "dz", "tn", "hr", "rs", "pl", "se", "dk", "ch", "jp", "kr", "us", "mx", "tr", "eg"];
const FCLUB_LIST = ["Valmont", "Brumaire", "Kerdal", "Aurelia", "Montclair", "Solaris", "Port-Sainte", "Haute-Roche", "Ostrava Nova", "Belmare"];
const countryOfP = (p: any) => String(p.country_code || "").toLowerCase() || COUNTRY_LIST[hashS(String(p.name) + "~") % COUNTRY_LIST.length];
const clubOfP = (p: any) => (p.club ? String(p.club) : FCLUB_LIST[hashS(String(p.name) + "#c") % FCLUB_LIST.length]);
function midLinks(L: any, formation: string) {
  const links: { i: number; j: number; v: number }[] = [];
  for (const pair of (MLINKS[formation] || "").split(",").filter(Boolean)) {
    const [i, j] = pair.split("-").map((x) => +x - 1), a = L.mid[i], b = L.mid[j];
    if (!a || !b) continue;
    const sc = countryOfP(a) === countryOfP(b), sk = clubOfP(a) === clubOfP(b);
    const v = sc && sk ? 2 : sc || sk ? 1 : 0;
    if (v) links.push({ i, j, v });
  }
  return links;
}
// Liens complets entre joueurs d'une formation (mêmes schémas que l'écran de composition)
const FLINKS: Record<string, string> = {
  "4-3-3": "A1-A2,A2-A3,A1-M1,A2-M1,A2-M2,A2-M3,A3-M3,M1-M2,M2-M3,M1-D1,M1-D2,M2-D2,M2-D3,M3-D3,M3-D4,D1-D2,D2-D3,D3-D4,D2-G,D3-G",
  "4-4-2": "A1-A2,A1-M1,A1-M2,A2-M3,A2-M4,M1-M2,M2-M3,M3-M4,M1-D1,M2-D2,M3-D3,M4-D4,D1-D2,D2-D3,D3-D4,D2-G,D3-G",
  "3-5-2": "A1-A2,A1-M1,A1-M2,A2-M1,A2-M5,M1-M3,M1-M4,M2-M3,M3-M4,M4-M5,M2-D1,M3-D1,M3-D2,M4-D2,M4-D3,M5-D3,D1-D2,D2-D3,D1-G,D2-G,D3-G",
  "4-5-1": "A1-M1,A1-M3,A1-M5,M1-M2,M1-M3,M2-M3,M3-M4,M3-M5,M4-M5,M1-D1,M2-D1,M2-D2,M4-D3,M5-D4,D1-D2,D2-D3,D3-D4,D2-G,D3-G",
  "3-4-3": "A1-A2,A2-A3,A1-M1,A1-M2,A2-M2,A2-M3,A3-M3,A3-M4,M1-M2,M2-M3,M3-M4,M1-D1,M2-D1,M2-D2,M3-D2,M3-D3,M4-D3,D1-D2,D2-D3,D1-G,D2-G,D3-G",
  "5-3-2": "A1-A2,A1-M1,A1-M2,A2-M2,A2-M3,M1-M2,M2-M3,M1-D1,M1-D2,M2-D3,M3-D4,M3-D5,D1-D2,D2-D3,D3-D4,D4-D5,D2-G,D3-G,D4-G",
};
function pairLinks(formation: string, L: any, ids: string[]) {
  const key = new Map<string, string>([[L.gk.id, "G"]]);
  L.def.forEach((p: any, i: number) => key.set(p.id, "D" + (i + 1))); L.mid.forEach((p: any, i: number) => key.set(p.id, "M" + (i + 1))); L.att.forEach((p: any, i: number) => key.set(p.id, "A" + (i + 1)));
  const all = [L.gk, ...L.def, ...L.mid, ...L.att], by = new Map<string, any>(all.map((p: any) => [p.id, p]));
  const set = new Set((FLINKS[formation] || "").split(",").filter(Boolean)), out: { a: string; b: string; v: number }[] = [];
  for (let x = 0; x < ids.length; x++) for (let y = x + 1; y < ids.length; y++) {
    const ka = key.get(ids[x]), kb = key.get(ids[y]); if (!ka || !kb || !(set.has(ka + "-" + kb) || set.has(kb + "-" + ka))) continue;
    const a = by.get(ids[x]), b = by.get(ids[y]), sc = countryOfP(a) === countryOfP(b), sk = clubOfP(a) === clubOfP(b), v = sc && sk ? 2 : sc || sk ? 1 : 0;
    if (v) out.push({ a: ids[x], b: ids[y], v });
  }
  return out;
}
// Carte Boost : 60 % +1, 30 % +2, 9 % +3, 1 % +4
const drawBoost = () => { const x = rnd(100); return x < 60 ? 1 : x < 90 ? 2 : x < 99 ? 3 : 4; };

function ghostRoster(base: number) {
  const mk = (i: number, position: string) => ({ id: `ghost-${i}`, name: `Fantôme ${i + 1}`, position, rating: Math.max(1, Math.min(10, base + rnd(3) - 1)), owner_id: GHOST, injured: 0 });
  return [mk(0, "GK"), ...[1, 2, 3, 4].map((i) => mk(i, "DEF")), ...[5, 6, 7, 8].map((i) => mk(i, "MID")), ...[9, 10].map((i) => mk(i, "ATT"))];
}
const rosterOf = (P: any, uid: string, pl: any[]) => (isGhost(uid) ? P.ghost : pl.filter((p) => p.owner_id === uid));
function lineupOf(game: any, P: any, uid: string, pl: any[]) {
  const S = P.side[uid], roster = rosterOf(P, uid, pl), byId = new Map<string, any>(roster.map((p: any) => [p.id, p]));
  const g = (id: string) => byId.get(id) ?? fail("Joueur inconnu.");
  const L = { gk: g(S.lineup.gk), def: S.lineup.def.map(g), mid: S.lineup.mid.map(g), att: S.lineup.att.map(g) };
  return { L, cap: isGhost(uid) ? null : capFor(game, uid, S.captain, L), roster };
}
// Recalcule puissances et composition affichée
function liveRefresh(game: any, P: any, pl: any[]) {
  for (const k of ["a", "b"] as const) {
    const uid = P.ids[k], S = P.side[uid], { L, cap } = lineupOf(game, P, uid, pl);
    S.pow = powers(L, cap, P.adj);
    S.snap = snapOf(L, cap, P.adj);
  }
}
const elig = (P: any, uid: string, role: "att" | "def", spent?: string[]) => {
  const S = P.side[uid], ids: string[] = role === "att" ? [...S.lineup.mid, ...S.lineup.att] : [S.lineup.gk, ...S.lineup.def, ...S.lineup.mid], sp = spent ?? S.spent;
  const free = ids.filter((id) => !sp.includes(id));
  // « Dernier corner, dernière chance » : plus aucun milieu ni attaquant, et l'adversaire n'a plus personne pour défendre
  // → le gardien ou les défenseurs restants peuvent monter marquer.
  if (role === "att" && !free.length) {
    const O = P.side[otherId(P, uid)];
    if (O && ![O.lineup.gk, ...O.lineup.def, ...O.lineup.mid].some((id: string) => !O.spent.includes(id))) return [S.lineup.gk, ...S.lineup.def].filter((id: string) => !sp.includes(id));
  }
  return free;
};
// Une « session » = une phase d'attaque ou de défense. 5 remplaçants maximum, répartis sur 3 sessions au plus.
const sessId = (P: any) => `${P.stage}:${P.n}`;
const subLeft = (P: any, S: any) => S.subs < MAX_SUBS && ((S.subSess ??= []).length < MAX_SUB_SESSIONS || S.subSess.includes(sessId(P)));
function canSub(P: any, uid: string, pl: any[]) {
  if (isGhost(uid)) return false;
  const S = P.side[uid];
  if (!subLeft(P, S)) return false;
  const inL = new Set<string>([S.lineup.gk, ...S.lineup.def, ...S.lineup.mid, ...S.lineup.att]);
  return pl.some((p) => p.owner_id === uid && p.injured <= 0 && !inL.has(p.id) && !S.spent.includes(p.id));
}

async function startLive(game: any, chsIn?: Record<string, any>) {
  let chs = chsIn;
  if (!chs) {
    const rows: any[] = await must(admin.from(T.ch).select("*").eq("game_id", game.id).eq("key", `${game.phase}:${game.season}:${game.round}`));
    chs = Object.fromEntries(rows.map((r) => [r.user_id, r.payload]));
  }
  const gps = await getGps(game.id), pl = await getPlayers(game.id);
  const mk = (uid: string | null, name: string, formation: string, tactic: string, lineup: any, captain: any, staff: Staff[]) => {
    const card = pickOne(CARDS);
    return { uid, name, sim: !uid, formation, tactic, lineup, captain, card: { name: card.name, mods: card.mods, trig: (card as any).trig ?? null }, gcArm: false, gcUsed: false, staff, playing: null, used: [] as any[], spent: [] as string[], subs: 0, subSess: [] as string[], boost: null as any, pow: null as any, snap: null as any };
  };
  const real = async (uid: string) => {
    const g = gps.find((x) => x.user_id === uid)!, c = chs![uid] ?? {}, roster = pl.filter((p) => p.owner_id === uid);
    const formation = FORMS[c.formation] ? c.formation : g.formation;
    let L: any;
    try { L = buildLineup(roster, formation, c.lineup); } catch { L = buildLineup(roster, formation); }
    const staff: Staff[] = ((game.state.staffInv?.[uid] ?? []) as Staff[]).map((x) => ({ ...x })); // cartes Staff possédées, non utilisées
    return mk(uid, g.club_name, formation, TACTICS[c.tactic] ? c.tactic : "balance", idsOfLineup(L), c.captain ?? null, staff);
  };
  const pairs: any[] = [];
  for (const [a, b] of game.state.schedule[game.round - 1] as any[]) {
    const P: any = { v: 2, ids: { a, b: b ?? GHOST }, stage: "attack", turn: null, attacker: null, n: 0, passes: 0, goals: { a: 0, b: 0 }, turns: [], cur: null, adj: {}, mid: null, pend: [], side: {} };
    P.side[a] = await real(a);
    if (b) P.side[b] = await real(b);
    else {
      const base = 6 + (game.season - 1); // note moyenne du club fantôme
      P.ghost = ghostRoster(Math.min(10, base));
      P.side[GHOST] = mk(null, "Équipe fantôme", "4-4-2", pickOne(Object.keys(TACTICS)), idsOfLineup(buildLineup(P.ghost, "4-4-2")), null, []);
    }
    // Joueurs bonifiés par un spectateur lors d'un match précédent : −1 pour ce match seulement
    const pen = (game.state.specPen ??= {});
    for (const u of [P.ids.a, P.ids.b]) if (!isGhost(u)) for (const p of rosterOf(P, u, pl)) if (pen[p.id]) { P.adj[p.id] = (P.adj[p.id] ?? 0) - 1; delete pen[p.id]; }
    liveRefresh(game, P, pl);
    // Duel des milieux (sans dés)
    const duel: any = {};
    for (const k of ["a", "b"] as const) {
      const uid = P.ids[k], S = P.side[uid], { L, cap } = lineupOf(game, P, uid, pl);
      const base = L.mid.reduce((s: number, p: any) => s + effC(p, "MID", cap, P.adj), 0), links = midLinks(L, S.formation);
      const bonus = links.reduce((s, l) => s + l.v, 0), tactic = (TACTICS[S.tactic] as any).mid, card = 0; // le Game Changer ne joue plus au duel : il se joue pendant le match
      duel[k] = { base: round1(base), links, bonus, tactic, card, total: round1(base + bonus + tactic + card) };
    }
    // Égalité parfaite : le plus de liens, puis la meilleure note sans lien, puis un lancer de dé
    let win: "a" | "b", tb: string | null = null;
    if (duel.a.total !== duel.b.total) win = duel.a.total > duel.b.total ? "a" : "b";
    else if (duel.a.bonus !== duel.b.bonus) { win = duel.a.bonus > duel.b.bonus ? "a" : "b"; tb = "links"; }
    else if (duel.a.base !== duel.b.base) { win = duel.a.base > duel.b.base ? "a" : "b"; tb = "notes"; }
    else { let da = 0, db = 0; while (da === db) { da = d(6); db = d(6); } win = da > db ? "a" : "b"; tb = "dice"; duel.dice = { a: da, b: db }; }
    duel.winner = P.ids[win]; duel.tie = duel.a.total === duel.b.total; duel.tb = tb;
    P.mid = duel;
    P.side[P.ids[win]].boost = { value: drawBoost(), used: false, target: null };
    P.attacker = P.ids[win]; P.turn = P.ids[win];
    await addLog(game.id, `⚔️ Duel des milieux : ${P.side[P.ids.a].name} ${duel.a.total} – ${duel.b.total} ${P.side[P.ids.b].name} ${tb ? ` (égalité : ${tb === "links" ? "plus de liens" : tb === "notes" ? "meilleures notes sans lien" : `dé ${duel.dice.a}–${duel.dice.b}`})` : ""} → ${P.side[P.ids[win]].name} attaque en premier (carte Boost +${P.side[P.ids[win]].boost.value}).`, "match");
    pairs.push(P);
  }
  for (const g of gps) { g.ready = false; await saveGp(g); }
  game.state.live = { pairs };
  for (const P of pairs) { await liveAdvance(game, P, pl); liveRefresh(game, P, pl); }
  await saveGame(game);
  await addLog(game.id, "⚽ Coup d'envoi ! Duel des milieux, puis phases d'attaque et de défense à tour de rôle.", "phase");
}

// Matchs commencés avec l'ancien système : on relance proprement avec le nouveau
async function liveGuard(game: any) {
  if (game.phase !== "match" || !game.state.live) fail("Aucun match en cours.");
  if (game.state.live.pairs.some((P: any) => P.v !== 2)) { game.state.live = null; await startLive(game); }
}

async function liveAfter(game: any) {
  const pl = await getPlayers(game.id);
  for (const P of game.state.live.pairs) { await settlePend(game, P); await pendAuto(game, P, pl, false); await liveAdvance(game, P, pl); liveRefresh(game, P, pl); }
  if (game.state.live.pairs.every((P: any) => P.stage === "done")) await finishLive(game);
  else await saveGame(game);
}

// Choix automatique (équipe fantôme, ou hôte qui force la suite)
function autoPick(game: any, P: any, uid: string, role: "att" | "def", pl: any[], against?: number): string[] {
  const S = P.side[uid], { L, cap } = lineupOf(game, P, uid, pl);
  const line: Record<string, string> = { [L.gk.id]: "GK" };
  L.def.forEach((p: any) => (line[p.id] = "DEF")); L.mid.forEach((p: any) => (line[p.id] = "MID")); L.att.forEach((p: any) => (line[p.id] = "ATT"));
  const all = [L.gk, ...L.def, ...L.mid, ...L.att];
  const c = elig(P, uid, role).map((id) => { const p = all.find((x: any) => x.id === id); return { id, v: effC(p, line[id], cap, P.adj) }; }).sort((x, y) => y.v - x.v);
  if (!c.length) return [];
  if (role === "att") return c.slice(0, Math.min(c.length, 2 + rnd(2))).map((x) => x.id);
  const tac = (TACTICS[S.tactic] as any).def;
  const kmin = Math.min(Math.max(1, (P.cur?.atk?.ids?.length ?? 1) - 1), c.length);
  for (let k = kmin; k <= Math.min(3, c.length); k++) if (c.slice(0, k).reduce((s, x) => s + x.v, 0) + tac >= (against ?? 0)) return c.slice(0, k).map((x) => x.id);
  return c.slice(-kmin).map((x) => x.id); // attaque trop forte : on sacrifie les plus faibles
}

// Calcule un engagement (attaque ou défense) sans rien modifier
function engage(game: any, P: any, uid: string, ids: string[], role: "att" | "def", pl: any[]) {
  const S = P.side[uid], { L, cap } = lineupOf(game, P, uid, pl);
  const line: Record<string, string> = { [L.gk.id]: "GK" };
  L.def.forEach((p: any) => (line[p.id] = "DEF")); L.mid.forEach((p: any) => (line[p.id] = "MID")); L.att.forEach((p: any) => (line[p.id] = "ATT"));
  const lastChance = role === "att" && !L.mid.concat(L.att).some((p: any) => !S.spent.includes(p.id)) && elig(P, uid, "att").length > 0;
  const allowed = role === "att" ? [...L.mid, ...L.att, ...(lastChance ? [L.gk, ...L.def] : [])] : [L.gk, ...L.def, ...L.mid];
  const uniq = [...new Set(ids)];
  if (uniq.length > MAX_ENGAGE || (uniq.length < 1 && !(role === "def" && !elig(P, uid, "def").length))) fail(`Choisis de 1 à ${MAX_ENGAGE} joueurs.`);
  if (role === "def") {
    // Règle : attaque à 2 joueurs → au moins 1 défenseur ; attaque à 3 → au moins 2 (dans la limite des joueurs disponibles)
    const need = Math.min(Math.max(1, (P.cur?.atk?.ids?.length ?? 1) - 1), elig(P, uid, "def").length);
    if (uniq.length < need) fail(`Face à une attaque à ${P.cur.atk.ids.length} joueurs, il faut au moins ${need} défenseur(s).`);
  }
  const chosen = uniq.map((id) => allowed.find((p: any) => p.id === id) ?? fail(role === "att" ? "Seuls les milieux et les attaquants peuvent attaquer." : "Seuls le gardien, les défenseurs et les milieux peuvent défendre."));
  if (chosen.some((p: any) => S.spent.includes(p.id))) fail("Ce joueur a déjà joué : il est grisé.");
  const parts = chosen.map((p: any) => ({ id: p.id, name: p.name, v: effC(p, line[p.id], cap, P.adj) }));
  const sum = parts.reduce((s: number, x: any) => s + x.v, 0);
  const links = pairLinks(S.formation, L, uniq), linkSum = links.reduce((s, l) => s + l.v, 0);
  const tactic = uniq.length ? (TACTICS[S.tactic] as any)[role] : 0;
  // Game Changer : le manager le joue à la main sur la confrontation de son choix (sauf les cartes du gardien, d'office dès que le gardien défend).
  // S'il ne l'a pas joué, il se déclenche d'office au dernier appel du poste qu'il touche (attaque, défense ou milieu) ou, pour une carte
  // « milieu + attaque » / « milieu + défense », au dernier appel doublé ; au pire sur la dernière action du match.
  // Valeur = bonus du rôle (attaque ou défense) + bonus « milieu » si au moins un milieu est engagé.
  const gcMods: Record<string, number> = S.card?.mods ?? {};
  const aft = [...S.spent, ...uniq]; // joueurs déjà utilisés, cet appel compris
  const free = (ids: string[]) => ids.some((id: string) => !aft.includes(id) && !S.out?.[id]); // il reste quelqu'un d'appelable parmi ces joueurs
  // Les remplacements ne comptent pas (facultatifs) : « dernier appel » = dernier appel avec les joueurs de la composition.
  // Y aura-t-il encore un appel de ce type après celui-ci ? (un match s'arrête quand plus personne ne peut attaquer : des défenseurs peuvent rester intacts)
  const opp = otherId(P, uid), oppCanAtt = elig(P, opp, "att").length > 0 || swapAtt(P, opp);
  const futureAtt = elig(P, uid, "att", aft).length > 0 || swapAtt(P, uid, aft);
  const futureDef = oppCanAtt && elig(P, uid, "def", aft).length > 0;
  const futureOf = (r: string) => (r === "att" ? futureAtt : futureDef);
  const lastAction = !futureAtt && !futureDef;
  const gcTrig = S.card?.trig === "gk" && role === "def" && uniq.includes(S.lineup.gk); // cartes du gardien : dès que le gardien défend
  const midIn = uniq.some((id) => line[id] === "MID");
  const gcRaw = (gcMods[role] ?? 0) + (midIn ? gcMods.mid ?? 0 : 0);
  const gcKeys = Object.keys(gcMods).filter((k) => gcMods[k]), gcLine = gcKeys.find((k) => k !== "mid"); // poste « attaque » ou « défense » de la carte
  const midLeft = free(S.lineup.mid); // un milieu de la composition pourra encore être appelé
  let gcAuto = false;
  if (!S.card?.trig && gcKeys.length) {
    if (!gcKeys.includes("mid")) gcAuto = role === gcLine && !futureOf(role); // attaque seule / défense seule : dernier appel de ce poste
    else if (!gcLine) gcAuto = midIn && !midLeft; // milieu seul : dernier appel d'un milieu
    else gcAuto = role === gcLine && !(futureOf(role) && midLeft); // doublé : dernier appel doublé (milieu + attaque / défense), sinon dernier appel du poste
  }
  // imposée seulement si elle y change quelque chose
  const gcOn = !!uniq.length && !S.gcUsed && ((!!S.gcArm && gcRaw !== 0) || gcTrig || ((gcAuto || lastAction) && gcRaw !== 0));
  const card = gcOn ? gcRaw : 0;
  const staff = uniq.length ? (S.playing?.mods?.[role] ?? 0) + (S.playing?.reroll ?? 0) : 0;
  return { ids: uniq, parts, sum, links, linkSum, tactic, card, gcOn, gcForced: gcOn && !S.gcArm, staff, total: Math.max(0, round1(sum + linkSum + tactic + card + staff)), tie: !!S.playing?.tie, last: lastChance || undefined };
}
function commit(P: any, uid: string, role: "att" | "def", e: any) {
  const S = P.side[uid];
  S.spent.push(...e.ids);
  if (e.gcOn) { S.gcUsed = true; S.gcArm = false; }
  if (S.playing && e.ids.length) { S.used.push({ ...S.playing, turn: P.n + 1 }); S.staff = S.staff.filter((c: Staff) => c.k !== S.playing.k); S.playing = null; }
}
function ghostBoost(P: any, uid: string, ids: string[]) {
  const S = P.side[uid];
  if (S.boost && !S.boost.used && ids.length) { P.adj[ids[0]] = (P.adj[ids[0]] ?? 0) + S.boost.value; S.boost.used = true; S.boost.target = ids[0]; }
}
async function doAttack(game: any, P: any, uid: string, ids: string[], pl: any[]) {
  if (isGhost(uid)) ghostBoost(P, uid, ids);
  const e = engage(game, P, uid, ids, "att", pl);
  commit(P, uid, "att", e);
  P.cur = { atk: e }; P.stage = "defense"; P.turn = otherId(P, uid); P.passes = 0;
  if (e.last) await addLog(game.id, `⏱️ Dernier corner, dernière chance ! ${P.side[uid].name} lance ses derniers joueurs à l'attaque.`, "match");
  if (e.gcOn) await addLog(game.id, `🎴 ${P.side[uid].name} ${e.gcForced ? "subit" : "joue"} son Game Changer « ${P.side[uid].card?.name} » (${e.card >= 0 ? "+" : ""}${e.card}).`, "match");
  await addLog(game.id, `🗡️ ${P.side[uid].name} attaque avec ${e.parts.map((x: any) => x.name).join(", ")} : total ${e.total}.`, "match");
}
async function doDefend(game: any, P: any, uid: string, ids: string[], pl: any[]) {
  if (isGhost(uid)) ghostBoost(P, uid, ids);
  const e = engage(game, P, uid, ids, "def", pl), atk = P.cur.atk, att = P.attacker;
  commit(P, uid, "def", e);
  if (e.gcOn) await addLog(game.id, `🎴 ${P.side[uid].name} ${e.gcForced ? "subit" : "joue"} son Game Changer « ${P.side[uid].card?.name} » (${e.card >= 0 ? "+" : ""}${e.card}).`, "match");
  const goal = atk.total > e.total || (atk.total === e.total && atk.tie);
  P.n += 1;
  P.turns.push({ n: P.n, att, def: uid, a: atk, d: e, goal });
  if (goal) P.goals[keyOf(P, att)] += 1;
  const nmA = P.side[att].name, nmD = P.side[uid].name;
  await addLog(game.id, `🛡️ ${nmD} défend avec ${e.parts.map((x: any) => x.name).join(", ") || "personne"} : ${e.total} contre ${atk.total} → ${goal ? `BUT pour ${nmA} !` : "arrêt, pas de but."}`, "match");
  P.cur = null; P.attacker = uid; P.turn = uid; P.stage = "attack";
}
// Fait avancer le match tant que personne n'a de décision à prendre
// Un défenseur encore disponible qui possède un poste secondaire (milieu / attaquant) peut être déplacé pour attaquer.
// Un défenseur sans poste secondaire (ou le gardien) ne peut plus rien apporter en attaque.
function swapAtt(P: any, uid: string, spent?: string[]) {
  if (isGhost(uid)) return false;
  const S = P.side[uid], sn = S.snap ?? {}, all = [sn.gk, ...(sn.def ?? []), ...(sn.mid ?? []), ...(sn.att ?? [])].filter(Boolean), sp = spent ?? S.spent;
  return [S.lineup.gk, ...S.lineup.def].some((id: string) => !sp.includes(id) && !S.out?.[id] && (() => { const r = all.find((x: any) => x.id === id)?.ratings ?? {}; return r.MID != null || r.ATT != null; })());
}
async function liveAdvance(game: any, P: any, pl: any[]) {
  for (let i = 0; i < 60 && P.stage !== "done"; i++) {
    if (P.pend?.length) return;
    const A = P.attacker as string, D = otherId(P, A);
    if (P.stage === "attack") {
      const aAtt = elig(P, A, "att"), dAtt = elig(P, D, "att");
      if ((!aAtt.length && !dAtt.length && !canSub(P, A, pl) && !canSub(P, D, pl) && !swapAtt(P, A) && !swapAtt(P, D)) || P.passes >= 2 || P.n >= MAX_TURNS) { P.stage = "done"; P.turn = null; break; }
      if (!aAtt.length && !canSub(P, A, pl) && !swapAtt(P, A)) { P.passes += 1; P.attacker = D; P.turn = D; await addLog(game.id, `${P.side[A].name} n'a plus d'attaquant : la main passe.`, "match"); continue; }
      if (isGhost(A)) { await doAttack(game, P, A, autoPick(game, P, A, "att", pl), pl); continue; }
      return;
    }
    const dDef = elig(P, D, "def");
    if (!dDef.length && !canSub(P, D, pl)) { await doDefend(game, P, D, [], pl); continue; }
    if (isGhost(D)) { await doDefend(game, P, D, autoPick(game, P, D, "def", pl, P.cur.atk.total), pl); continue; }
    return;
  }
  if (P.stage !== "done" && (P.n >= MAX_TURNS)) { P.stage = "done"; P.turn = null; }
}

function liveActor(game: any, uid: string, stage: string) {
  if (game.phase !== "match" || !game.state.live) fail("Aucun match en cours.");
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match.");
  if (P.stage === "done") fail("Ton match est terminé.");
  if (P.pend?.length) fail("Un choix lié à un dé est en attente : il doit être fait avant de continuer.");
  if (P.turn !== uid || P.stage !== stage) fail(stage === "attack" ? "Ce n'est pas à toi d'attaquer." : "Ce n'est pas à toi de défendre.");
  return P;
}
async function liveAttack(game: any, uid: string, ids: string[]) {
  await liveGuard(game);
  const P = liveActor(game, uid, "attack"), pl = await getPlayers(game.id);
  await doAttack(game, P, uid, ids, pl);
  await liveAfter(game);
}
async function liveDefend(game: any, uid: string, ids: string[]) {
  await liveGuard(game);
  const P = liveActor(game, uid, "defense"), pl = await getPlayers(game.id);
  await doDefend(game, P, uid, ids, pl);
  await liveAfter(game);
}
async function livePass(game: any, uid: string) {
  await liveGuard(game);
  const P = liveActor(game, uid, "attack"), pl = await getPlayers(game.id);
  if (elig(P, uid, "att").length) fail("Tu peux encore attaquer.");
  P.passes += 1; P.attacker = otherId(P, uid); P.turn = P.attacker;
  await addLog(game.id, `${P.side[uid].name} passe la main.`, "match");
  await liveAfter(game);
  void pl;
}
async function liveSub(game: any, uid: string, line: string, index: number, playerId: string) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match.");
  if (P.stage === "done") fail("Ton match est terminé.");
  needTurn(P, uid);
  const S = P.side[uid], pl = await getPlayers(game.id), L = S.lineup;
  if (!["gk", "def", "mid", "att"].includes(line) || (line === "gk" ? index !== 0 : !(index >= 0 && index < L[line].length))) fail("Poste inconnu.");
  const np = pl.find((p) => p.id === playerId && p.owner_id === uid) ?? fail("Joueur inconnu.");
  if (np.injured > 0) fail("Ce joueur est blessé.");
  if ([L.gk, ...L.def, ...L.mid, ...L.att].includes(playerId)) fail("Ce joueur est déjà sur le terrain.");
  if (S.spent.includes(playerId)) fail("Ce joueur a déjà joué : il ne peut plus rentrer.");
  if (S.subs >= MAX_SUBS) fail(`Tu as déjà fait entrer tes ${MAX_SUBS} remplaçants.`);
  if (!subLeft(P, S)) fail(`Tu as déjà utilisé tes ${MAX_SUB_SESSIONS} sessions de remplacements (une session = une phase d'attaque ou de défense).`);
  if (S.out?.[line === "gk" ? L.gk : L[line][index]] === "red") fail("Un joueur expulsé ne peut pas être remplacé.");
  // Un seul gardien sur le terrain : un gardien ne peut entrer à un poste de champ que si la cage est tenue par un expulsé/blessé
  if (line !== "gk" && np.position === "GK" && !S.out?.[L.gk]) fail("Tu ne peux pas avoir deux gardiens sur le terrain.");
  if (P.cur?.atk?.ids.includes(line === "gk" ? L.gk : L[line][index]) && P.turn !== uid) { /* joueur engagé : le remplacer reste possible */ }
  if (line === "gk") L.gk = playerId; else L[line][index] = playerId;
  S.subs += 1; if (!S.subSess.includes(sessId(P))) S.subSess.push(sessId(P));
  await addLog(game.id, `🔁 ${S.name} effectue un remplacement (${S.subs}/${MAX_SUBS} remplaçants · session ${S.subSess.length}/${MAX_SUB_SESSIONS}).`, "match");
  await liveAfter(game);
}
// Déplacement d'un joueur sur le terrain : échange de deux postes (les liens sont recalculés)
async function liveSwap(game: any, uid: string, la: string, ia: number, lb: string, ib: number) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match.");
  if (P.stage === "done") fail("Ton match est terminé.");
  needTurn(P, uid);
  const L = P.side[uid].lineup;
  const chk = (l: string, i: number) => { if (!["gk", "def", "mid", "att"].includes(l) || (l === "gk" ? i !== 0 : !(i >= 0 && i < L[l].length))) fail("Poste inconnu."); };
  chk(la, ia); chk(lb, ib);
  const get = (l: string, i: number) => (l === "gk" ? L.gk : L[l][i]), set = (l: string, i: number, v: string) => { if (l === "gk") L.gk = v; else L[l][i] = v; };
  const a = get(la, ia), b = get(lb, ib);
  const sOut = P.side[uid].out ?? {};
  if (sOut[a] === "red" || sOut[b] === "red") {
    // Exception : un gardien expulsé laisse sa cage à un gardien (entré à la place d'un joueur de champ) ; l'expulsé passe à l'autre poste
    const redId = sOut[a] === "red" ? a : b, otherId = redId === a ? b : a, redInGoal = L.gk === redId;
    const o = (await getPlayers(game.id)).find((x: any) => x.id === otherId);
    const nat = !!o && (o.position === "GK" || (o.ratings?.GK ?? 0) > 0);
    if (!(redInGoal && nat && sOut[otherId] !== "red")) fail("Un joueur expulsé ne peut pas être déplacé.");
  }
  set(la, ia, b); set(lb, ib, a);
  await liveAfter(game);
}
// Changement de système : une seule fois par match, avec les 11 joueurs déjà sur le terrain
async function liveForm(game: any, uid: string, formation: string, lineup: any) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match."), S = P.side[uid];
  if (P.stage === "done") fail("Ton match est terminé.");
  needTurn(P, uid);
  if (S.formChanged) fail("Tu as déjà changé de système pendant ce match.");
  const F = FORMS[formation] ?? fail("Formation inconnue.");
  if (formation === S.formation) fail("C'est déjà ton système.");
  const cur = [S.lineup.gk, ...S.lineup.def, ...S.lineup.mid, ...S.lineup.att] as string[];
  const ids = [lineup?.gk, ...(lineup?.def || []), ...(lineup?.mid || []), ...(lineup?.att || [])];
  if (ids.length !== 11 || new Set(ids).size !== 11 || ids.some((id) => !cur.includes(id))) fail("La composition doit réutiliser tes 11 joueurs du terrain.");
  if (lineup.def.length !== F[0] || lineup.mid.length !== F[1] || lineup.att.length !== F[2]) fail("La composition ne respecte pas la formation.");
  S.lineup = { gk: lineup.gk, def: [...lineup.def], mid: [...lineup.mid], att: [...lineup.att] };
  S.formation = formation; S.formChanged = true;
  await addLog(game.id, `🔄 ${S.name} passe en ${formation}.`, "match");
  await liveAfter(game);
}
// ---------- Dés du match ----------
// Dé 1 (à tout moment) : 1 blessure légère (match) · 2 blessure grave (saison) + carton rouge subi · 6 carton rouge subi (ce match et le suivant)
// Dé 2 (après le dé adverse) : 1 +1 à toute l'équipe · 3 carte VAR · 6 un joueur grisé revient
const fieldIds = (S: any) => [S.lineup.gk, ...S.lineup.def, ...S.lineup.mid, ...S.lineup.att] as string[];
const VAR_CARD: Staff = { k: "var", name: "VAR", role: "Arbitrage vidéo", text: "Annule un but encaissé (ce match)", cost: 0, mods: {} };
const OUT_RANK: Record<string, number> = { light: 1, red: 2, serious: 3 };
function applyOut(P: any, of: string, id: string, kind: string) {
  const S = P.side[of]; S.out ??= {};
  if (!S.out[id] || OUT_RANK[kind] > OUT_RANK[S.out[id]]) S.out[id] = kind;
  if (!S.spent.includes(id)) S.spent.push(id);
}
async function pendDo(game: any, P: any, pl: any[], by: string, of: string, kind: string, id: string) {
  const S = P.side[of], nm = rosterOf(P, of, pl).find((x: any) => x.id === id)?.name ?? "un joueur";
  if (kind === "return") {
    S.spent = S.spent.filter((x: string) => x !== id);
    await addLog(game.id, `🔄 ${S.name} : ${nm} revient sur le terrain.`, "match");
    return;
  }
  applyOut(P, of, id, kind);
  const atk = P.cur?.atk;
  if (P.stage === "defense" && atk && P.attacker === of && atk.ids.includes(id)) await cancelAttack(game, P, of, id, nm, kind, atk);
  const t = kind === "light" ? "🩹 blessure légère" : kind === "serious" ? "🚑 blessure grave (absent toute la saison)" : "🟥 carton rouge (absent ce match et le suivant)";
  await addLog(game.id, `${t} : ${nm} (${S.name}) quitte la partie.`, "match");
  // Blessure grave : le joueur perd 1 point de note (animation côté client)
  if (kind === "serious" && !isGhost(of)) {
    const p = pl.find((x: any) => x.id === id);
    if (p) {
      const before = p.rating, after = Math.max(1, before - 1);
      if (after !== before) {
        p.rating = after;
        const upd: any = { rating: after, why: "Grave blessure" };
        if (p.ratings) { p.ratings = shiftRatings(p, after, before); upd.ratings = p.ratings; }
        await must(admin.from(T.pl).update(upd).eq("id", p.id));
        await addLog(game.id, `🚑 ${nm} sort gravement blessé : sa note passe de ${before} à ${after}.`, "match");
        pushEvent(game, of, "🚑 Blessure grave", [], [P.ids.a, P.ids.b]);
        game.state.diceLog[game.state.diceLog.length - 1].card = {
          name: p.name, position: p.position, before, after,
          title: "🚑 Blessure grave", fxText: "▼ −1",
          note: `${p.name} (${S.name}) est absent jusqu'à la fin de la saison : sa note passe de <b>${before}</b> à <b>${after}</b>.`,
          worked: true, paid: 0, full: 0,
        };
      }
    }
  }
  const ev = P.ev ??= []; ev.push({ at: Date.now(), text: `${t} : ${nm} (${S.name})` }); if (ev.length > 8) ev.shift();
}
// Un attaquant engagé est blessé ou expulsé avant la défense : l'attaque est annulée (les autres attaquants redeviennent disponibles).
// L'attaquant rejoue ; s'il n'a plus personne, liveAdvance donne la main à l'adversaire.
async function cancelAttack(game: any, P: any, of: string, id: string, nm: string, kind: string, atk: any) {
  const S = P.side[of];
  S.spent = S.spent.filter((x: string) => !atk.ids.includes(x) || x === id || S.out?.[x]);
  if (atk.gcOn) { S.gcUsed = false; S.gcArm = true; } // attaque annulée : le Game Changer joué revient en main
  const last = S.used[S.used.length - 1];
  if (last && last.turn === P.n + 1) { S.used.pop(); delete last.turn; S.staff.push(last); }
  P.cur = null; P.stage = "attack"; P.turn = of; P.attacker = of;
  const text = `🚫 Attaque annulée ! ${nm} (${S.name}) ${kind === "red" ? "est expulsé" : "se blesse"} en pleine action. ${S.name} peut relancer une attaque.`;
  pushEvent(game, of, "🚫 Attaque annulée", [], [P.ids.a, P.ids.b]);
  game.state.diceLog[game.state.diceLog.length - 1].notice = { text };
  await addLog(game.id, text, "match");
}
// Choix automatiques : le fantôme choisit au hasard ; l'hôte qui force la suite les fait tous
// Joueur « actif » : sur le terrain, ni grisé ni écarté (un attaquant engagé dans l'attaque en cours reste ciblable).
const activeIds = (P: any, uid: string) => { const S = P.side[uid], eng: string[] = P.cur?.atk && P.attacker === uid ? P.cur.atk.ids : []; return fieldIds(S).filter((id) => !S.out?.[id] && (!S.spent.includes(id) || eng.includes(id))); };
// Carton rouge / blessure : uniquement sur un joueur actif. S'il n'y en a plus, l'effet attend qu'un remplaçant entre sur le terrain.
async function settlePend(game: any, P: any) {
  P.wait ??= [];
  const keep: any[] = [];
  for (const q of P.pend ?? []) {
    if (q.kind !== "return" && !activeIds(P, q.of).length) { P.wait.push(q); await addLog(game.id, `⏳ ${P.side[q.of].name} n'a plus aucun joueur actif : l'effet attend l'entrée d'un remplaçant.`, "match"); }
    else keep.push(q);
  }
  P.pend = keep;
  const still: any[] = [];
  for (const q of P.wait) { if (activeIds(P, q.of).length) P.pend.push(q); else still.push(q); }
  P.wait = still;
}
async function pendAuto(game: any, P: any, pl: any[], all: boolean) {
  while (P.pend?.length) {
    const q = P.pend[0];
    if (!all && !isGhost(q.by)) return;
    const S = P.side[q.of];
    const c = q.kind === "return" ? fieldIds(S).filter((id) => S.spent.includes(id) && !S.out?.[id]) : activeIds(P, q.of);
    P.pend.shift();
    if (c.length) await pendDo(game, P, pl, q.by, q.of, q.kind, pickOne(c));
  }
}
async function livePick(game: any, uid: string, id: string) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match."), q = P.pend?.[0];
  if (!q) fail("Aucun choix en attente.");
  if (q.by !== uid) fail("Ce n'est pas à toi de choisir.");
  const S = P.side[q.of], pl = await getPlayers(game.id);
  if (!fieldIds(S).includes(id)) fail("Choisis un joueur présent sur le terrain : un remplaçant ne peut pas être ciblé.");
  if (q.kind !== "return" && !activeIds(P, q.of).includes(id)) fail("Choisis un joueur actif (ni grisé, ni déjà écarté).");
  if (q.kind === "return" ? !S.spent.includes(id) || S.out?.[id] : S.out?.[id]) fail(q.kind === "return" ? "Choisis un de tes joueurs grisés (hors blessés et expulsés)." : "Ce joueur est déjà écarté.");
  P.pend.shift();
  await pendDo(game, P, pl, uid, q.of, q.kind, id);
  await liveAfter(game);
}
async function liveDie(game: any, uid: string, which: number) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match.");
  if (P.stage === "done") fail("Ton match est terminé.");
  if (P.pend?.length) fail("Un choix lié à un dé est en attente.");
  const S = P.side[uid], opp = otherId(P, uid), O = P.side[opp], key = which === 2 ? "d2" : "d1";
  if (which !== 1 && which !== 2) fail("Dé inconnu.");
  S.dice ??= {};
  if (S.dice[key]) fail("Ce dé est déjà joué.");
  if (which === 2 && !isGhost(opp) && !O.dice?.d1) fail("Le dé 2 ne se joue qu'après que l'adversaire a joué son dé 1.");
  const v = d(6); S.dice[key] = { v };
  const pend: any[] = (P.pend ??= []);
  let txt = "il ne se passe rien";
  if (which === 1) {
    if (v === 1) { pend.push({ by: uid, of: opp, kind: "light" }); txt = "blessure légère : choisis un joueur adverse"; }
    else if (v === 2) { pend.push({ by: uid, of: opp, kind: "serious" }, { by: opp, of: uid, kind: "red" }); txt = "blessure grave pour un adversaire… mais carton rouge pour toi !"; }
    else if (v === 6) { pend.push({ by: opp, of: uid, kind: "red" }); txt = "carton rouge ! l'adversaire choisit le joueur expulsé"; }
  } else {
    if (v === 1) { for (const id of fieldIds(S)) P.adj[id] = (P.adj[id] ?? 0) + 1; txt = "+1 pour chaque joueur de l'équipe"; }
    else if (v === 3) { S.staff.push({ ...VAR_CARD }); txt = "carte VAR gagnée (annule un but encaissé)"; }
    else if (v === 6) {
      if (fieldIds(S).some((id) => S.spent.includes(id) && !S.out?.[id])) { pend.push({ by: uid, of: uid, kind: "return" }); txt = "un joueur grisé revient : choisis-le"; } else txt = "personne à faire revenir";
    }
  }
  pushEvent(game, uid, `🎲 ${S.name} lance son dé ${which}`, [{ label: txt, dice: [{ f: 6, v }] }], [P.ids.a, P.ids.b]); // visible seulement par les deux équipes du match
  await addLog(game.id, `🎲 ${S.name} (dé ${which}) : ${v} → ${txt}.`, "match");
  await liveAfter(game);
}
async function liveVar(game: any, uid: string) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match."), S = P.side[uid];
  if (P.stage === "done") fail("Ton match est terminé.");
  if (!S.staff.some((c: Staff) => c.k === "var")) fail("Tu n'as pas de carte VAR.");
  const t = P.turns[P.turns.length - 1];
  if (!t || !t.goal || t.def !== uid || t.var) fail("La VAR s'utilise sur le dernier but encaissé, tant qu'aucun nouveau tour n'a été joué.");
  t.goal = false; t.var = true; P.goals[keyOf(P, t.att)] -= 1;
  S.staff = S.staff.filter((c: Staff) => c.k !== "var");
  pushEvent(game, uid, "📺 VAR", [], livePair(game, uid) ? [livePair(game, uid).ids.a, livePair(game, uid).ids.b] : null);
  const L = game.state.diceLog; L[L.length - 1].varfx = { text: "BUT ANNULÉ", who: S.name };
  await addLog(game.id, `📺 VAR ! ${S.name} fait annuler le but encaissé : BUT ANNULÉ.`, "match");
  await liveAfter(game);
}
// Spectateur : une fois par match, +1 à un titulaire d'une des deux équipes (ce joueur aura −1 à son prochain match)
async function liveSpec(game: any, uid: string, k: number, pid: string) {
  await liveGuard(game);
  const pairs = game.state.live.pairs;
  if (pairs.some((P: any) => P.ids.a === uid || P.ids.b === uid)) fail("Tu joues ce match : seul un spectateur peut offrir ce bonus.");
  const P = pairs[k] ?? pairs[0];
  if (P.stage === "done") fail("Ce match est terminé.");
  P.spec ??= {};
  if (P.spec[uid]) fail("Tu as déjà offert ton bonus pour ce match.");
  const owner = [P.ids.a, P.ids.b].find((u: string) => fieldIds(P.side[u]).includes(pid)) ?? fail("Choisis un titulaire d'une des deux équipes.");
  if (P.side[owner].out?.[pid]) fail("Ce joueur est écarté du match.");
  const pl = await getPlayers(game.id), gps = await getGps(game.id), p = rosterOf(P, owner, pl).find((x: any) => x.id === pid);
  P.adj[pid] = (P.adj[pid] ?? 0) + 1; P.spec[uid] = pid;
  if (!isGhost(owner)) (game.state.specPen ??= {})[pid] = true;
  const text = `👀 ${clubOf(gps, uid)} (spectateur) offre +1 à ${p?.name ?? "un joueur"} (${P.side[owner].name}) pour la fin du match. Il aura −1 à son prochain match.`;
  pushEvent(game, uid, "👀 Bonus du spectateur", [], [P.ids.a, P.ids.b, uid]);
  game.state.diceLog[game.state.diceLog.length - 1].notice = { text };
  await addLog(game.id, text, "match");
  await liveAfter(game);
}
async function liveStaff(game: any, uid: string, key: string | null) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match."), S = P.side[uid];
  if (P.stage === "done") fail("Ton match est terminé.");
  needTurn(P, uid);
  if (key) { S.playing = S.staff.find((c: Staff) => c.k === key) ?? fail("Tu ne possèdes pas cette carte Staff."); } else S.playing = null;
  await saveGame(game);
}
// Game Changer : le manager l'arme pour sa confrontation en cours (une seule fois par match)
async function liveGc(game: any, uid: string, on: boolean) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match."), S = P.side[uid];
  if (P.stage === "done") fail("Ton match est terminé.");
  needTurn(P, uid);
  if (S.gcUsed) fail("Ta carte Game Changer a déjà été jouée.");
  if (S.card?.trig === "gk") fail("Cette carte se déclenche d'office dès que ton gardien est engagé en défense.");
  S.gcArm = !!on;
  await saveGame(game);
}
// Carte Boost : posée à tout moment sur un joueur de sa composition
async function liveBoost(game: any, uid: string, pid: string) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match."), S = P.side[uid];
  if (P.stage === "done") fail("Ton match est terminé.");
  needTurn(P, uid);
  if (!S.boost) fail("Tu n'as pas de carte Boost : elle revient au vainqueur du duel des milieux.");
  if (S.boost.used) fail("Ta carte Boost est déjà utilisée.");
  const L = S.lineup;
  if (![L.gk, ...L.def, ...L.mid, ...L.att].includes(pid)) fail("Ce joueur n'est pas sur le terrain.");
  P.adj[pid] = (P.adj[pid] ?? 0) + S.boost.value; S.boost.used = true; S.boost.target = pid;
  const pl = await getPlayers(game.id), p = rosterOf(P, uid, pl).find((x: any) => x.id === pid);
  await addLog(game.id, `⚡ ${S.name} pose sa carte Boost +${S.boost.value} sur ${p?.name ?? "un joueur"}.`, "match");
  await liveAfter(game);
}
// Brassard de capitaine : déplaçable quand c'est ton tour, seulement si le capitaine actuel a déjà joué (le bonus suit le brassard)
async function liveCaptain(game: any, uid: string, pid: string) {
  await liveGuard(game);
  const P = livePair(game, uid) ?? fail("Tu ne joues pas ce match."), S = P.side[uid];
  if (P.stage === "done") fail("Ton match est terminé.");
  if (!game.state.captains?.[uid]) fail("Tu n'as pas de carte Capitaine cette saison.");
  needTurn(P, uid);
  const L = S.lineup;
  if (![L.gk, ...L.def, ...L.mid, ...L.att].includes(pid)) fail("Ce joueur n'est pas sur le terrain.");
  if (S.out?.[pid] === "red") fail("Un joueur expulsé ne peut pas être capitaine.");
  if (S.captain === pid) return;
  const pl = await getPlayers(game.id), cur = lineupOf(game, P, uid, pl).cap;
  // Le brassard ne change de bras que si le capitaine actuel a déjà joué (grisé) ou n'est plus en état de jouer
  if (cur && !S.spent.includes(cur.id) && !S.out?.[cur.id]) fail("Ton capitaine n'a pas encore joué : tu ne peux déplacer le brassard que s'il est sur un joueur déjà utilisé.");
  if (S.spent.includes(pid)) fail("Ce joueur a déjà joué : le brassard ne lui servirait plus.");
  S.captain = pid;
  const p = rosterOf(P, uid, pl).find((x: any) => x.id === pid);
  await addLog(game.id, `🎖️ ${S.name} donne le brassard de capitaine à ${p?.name ?? "un joueur"} (+${game.state.captains[uid]}).`, "match");
  await liveAfter(game);
}
// L'hôte force la suite : les choix manquants sont joués automatiquement
async function liveForce(game: any) {
  await liveGuard(game);
  const pl = await getPlayers(game.id);
  for (const P of game.state.live.pairs) {
    await settlePend(game, P); await pendAuto(game, P, pl, true);
    for (let i = 0; i < 120 && P.stage !== "done"; i++) {
      const u = P.turn as string;
      if (P.stage === "attack") { const ids = autoPick(game, P, u, "att", pl); if (!ids.length) { P.passes += 1; P.attacker = otherId(P, u); P.turn = P.attacker; } else await doAttack(game, P, u, ids, pl); }
      else await doDefend(game, P, u, autoPick(game, P, u, "def", pl, P.cur.atk.total), pl);
      await liveAdvance(game, P, pl);
    }
    P.stage = "done"; P.turn = null;
    liveRefresh(game, P, pl);
  }
  await finishLive(game);
}

// ---------- Mini-Mercato (entre les matchs aller et retour) ----------
async function enterMini(game: any) {
  game.phase = "mini";
  const banned = (await getPlayers(game.id)).filter((p) => p.banned);
  game.state.mini = { offers: await exileOffers(game, banned.map((p) => p.id)), help: await miniHelp(game) };
  await resetReady(game.id);
  await saveGame(game);
  await addLog(game.id, "🤝 Mini-Mercato ! Les matchs aller sont terminés : proposez des joueurs à prix fixe ou des échanges (joueurs + argent) aux autres managers. Les matchs retour commencent quand tout le monde a terminé.", "phase");
}
// Coup de pouce : le dernier du classement de la saison (tous les ex æquo en dernière position) trouve 1 à 3 joueurs (note 2 à 7) sur son marché, au prix de leur carte.
async function miniHelp(game: any) {
  const gps = await getGps(game.id);
  if (gps.length < 2) return { v: 2, uids: [], by: {} };
  const key = (g: any) => `${g.season_pts}|${g.season_gf - g.season_ga}|${g.season_gf}`;
  const ranked = [...gps].sort((a, b) => b.season_pts - a.season_pts || (b.season_gf - b.season_ga) - (a.season_gf - a.season_ga) || b.season_gf - a.season_gf);
  const lastKey = key(ranked[ranked.length - 1]), lasts = ranked.filter((g) => key(g) === lastKey);
  const used = new Set<string>((await getPlayers(game.id)).map((p) => nameBase(p.name))), by: Record<string, any[]> = {};
  for (const m of lasts) {
    const cards: any[] = [], n = 1 + rnd(3);
    for (let i = 0; i < n; i++) {
      const pos = pickOne(Object.keys(POOL_SPEC)), want = 2 + rnd(6);
      let c: any = null;
      for (let t = 0; t < 12 && !c; t++) { const x = await genCard(game, pos, used, want); if (x.rating >= 2 && x.rating <= 7) c = x; else used.delete(x.name); }
      if (!c) c = genPlayer(game.id, pos, used, want);
      cards.push({ id: crypto.randomUUID(), name: c.name, position: c.position, rating: c.rating, country_code: c.country_code ?? null, club: c.club ?? null, ratings: c.ratings ?? null, price: value(c.rating) });
    }
    by[m.user_id] = cards;
    await addLog(game.id, `🆘 Coup de pouce : ${m.club_name}, dernier du classement${lasts.length > 1 ? " (ex æquo)" : ""}, trouve ${n} joueur(s) libre(s) sur son marché, au prix de leur carte.`, "phase");
  }
  return { v: 2, uids: lasts.map((g) => g.user_id), by };
}
async function miniBuyFree(game: any, uid: string, id: string) {
  const M = game.state.mini;
  if (game.phase !== "mini" || !M?.help) fail("Les joueurs du coup de pouce ne sont plus disponibles.");
  const mine: any[] = M.help.by?.[uid] ?? fail("Ces joueurs ne te sont pas destinés.");
  const c = mine.find((x: any) => x.id === id) ?? fail("Ce joueur n'est plus disponible.");
  const gps = await getGps(game.id), me = gps.find((g) => g.user_id === uid)!;
  if (me.ready) fail("Tu as déjà terminé ton Mini-Mercato (clique sur « Modifier mes choix » pour continuer).");
  if (Number(me.budget) < c.price) fail("Ton budget ne permet pas cet achat.");
  if ((await getPlayers(game.id)).filter((p) => p.owner_id === uid).length >= MAX_SQUAD) fail("Ton effectif est complet (22 joueurs).");
  await must(admin.from(T.pl).insert({ game_id: game.id, owner_id: uid, why: `Coup de pouce (${c.price} M€)`, name: c.name, position: c.position, rating: c.rating, injured: 0, is_star: false, country_code: c.country_code ?? null, club: c.club ?? null, ratings: c.ratings ?? null }));
  me.budget = r2(Number(me.budget) - c.price); await saveGp(me); await led(game, me, -c.price, `Coup de pouce : ${c.name} (${c.rating})`);
  M.help.by[uid] = mine.filter((x: any) => x.id !== id);
  await saveGame(game);
  await addLog(game.id, `🆘 ${me.club_name} recrute ${c.name} (${c.position}, ${c.rating}) pour ${c.price} M€.`, "phase");
}
// Offres « demande à partir » : vente à tous au double du prix de la carte, non annulables, non prêtables
async function exileOffers(game: any, pids: string[]) {
  if (!pids.length) return [];
  const pl = await getPlayers(game.id);
  return pids.map((id) => pl.find((p) => p.id === id)).filter(Boolean).map((p: any) => ({ id: crypto.randomUUID(), from: p.owner_id, to: null, give: { pids: [p.id], money: 0 }, want: { pids: [], money: value(p.rating) * 2 }, at: Date.now(), exile: true }));
}
async function endMercato(game: any) {
  // Invendus : ils restent dans leur équipe mais ne pourront pas jouer pendant la saison qui vient
  for (const o of (game.state.mini?.offers ?? []).filter((x: any) => x.exile)) {
    await must(admin.from(T.pl).update({ banned: true }).eq("id", o.give.pids[0]));
    await addLog(game.id, `🚫 ${nameOfPid(await getPlayers(game.id), o.give.pids[0])} n'a pas trouvé preneur : il reste dans son équipe mais ne jouera pas cette saison.`, "phase");
  }
  game.state.exile = null;
  game.state.mini = null; game.state.loanReqs = []; game.state.infoReqs = [];
  await addLog(game.id, "Fin du Mercato : place au dernier jour du mercato !", "phase");
  await enterPhase(game, "deadline");
}
async function endMini(game: any) {
  game.state.mini = null; game.state.loanReqs = []; game.state.infoReqs = [];
  game.phase = "match";
  await resetReady(game.id);
  await saveGame(game);
  await restReady(game);
  await addLog(game.id, "Fin du Mini-Mercato : place aux matchs retour !", "phase");
}
const nameOfPid = (pl: any[], id: string) => pl.find((p) => p.id === id)?.name ?? "Le joueur";
const inMini = (g: any) => g.phase === "mini" || g.phase === "mercato"; // même écran : Mini-Mercato (+1 au prêt) et Mercato d'intersaison (+2)
const exileIds = (game: any) => new Set<string>((game.state.mini?.offers ?? []).filter((o: any) => o.exile).flatMap((o: any) => o.give.pids));
const moneyOf = (x: any) => Math.max(0, r2(Number(x) || 0));
async function miniOffer(game: any, uid: string, b: any) {
  const M = game.state.mini;
  if (!inMini(game) || !M) fail("Le Mercato n'est pas ouvert.");
  const gps = await getGps(game.id), pl = await getPlayers(game.id), me = gps.find((g) => g.user_id === uid)!;
  if (me.ready) fail("Tu as déjà terminé ton Mini-Mercato (clique sur « Reprendre » pour continuer).");
  const to: string | null = b.to ? String(b.to) : null;
  if (to && (to === uid || !gps.find((g) => g.user_id === to))) fail("Manager inconnu.");
  const gp = [...new Set<string>(Array.isArray(b.give?.pids) ? b.give.pids : [])], wp = [...new Set<string>(Array.isArray(b.want?.pids) ? b.want.pids : [])];
  const gm = moneyOf(b.give?.money), wm = moneyOf(b.want?.money);
  if (gp.some((id) => !pl.find((p) => p.id === id && p.owner_id === uid))) fail("Un des joueurs proposés n'est pas à toi.");
  if ([...gp, ...wp].some((id) => pl.find((p) => p.id === id)?.retiring)) fail("Un joueur qui joue sa dernière saison (retraité) ne peut en aucun cas être vendu, échangé ni prêté.");
  if ([...gp, ...wp].some((id) => loanedIds(game).has(id))) fail("Un joueur prêté ne peut pas être échangé ni vendu.");
  if (gp.some((id) => exileIds(game).has(id)) && wp.length) fail("Un joueur qui veut partir ne peut pas être échangé : propose-le en vente ou en prêt avec option / obligation d'achat.");
  if (wp.length && !to) fail("Pour demander des joueurs en échange, choisis un manager.");
  if (wp.some((id) => !pl.find((p) => p.id === id && p.owner_id === to))) fail("Un des joueurs demandés n'appartient pas à ce manager.");
  if (!to && (!gp.length || gm > 0 || wm <= 0)) fail("Une vente ouverte à tous propose au moins un joueur contre un prix fixe.");
  if (!gp.length && !gm) fail("Propose au moins un joueur ou de l'argent.");
  if (!wp.length && !wm) fail("Demande au moins un joueur ou de l'argent.");
  if (gm > Number(me.budget)) fail("Ton budget ne permet pas cette offre.");
  if (M.offers.filter((o: any) => o.from === uid).length >= 8) fail("Tu as déjà 8 offres en cours : annule-en une.");
  M.offers.push({ id: crypto.randomUUID(), from: uid, to, give: { pids: gp, money: gm }, want: { pids: wp, money: wm }, at: Date.now() });
  await saveGame(game);
  const nm = (u: string | null) => (u ? clubOf(gps, u) : "tous les managers");
  await addLog(game.id, `🤝 ${MN_OF(game)} : ${clubOf(gps, uid)} fait une offre à ${nm(to)}.`, "phase");
}
// Contre-offre : le destinataire d'une offre propose un autre montant. Son offre inverse part vers l'expéditeur et remplace l'offre reçue.
async function miniCounter(game: any, uid: string, offerId: string, money: number) {
  const M = game.state.mini;
  if (!inMini(game) || !M) fail("Le Mercato n'est pas ouvert.");
  const o = M.offers.find((x: any) => x.id === offerId) ?? fail("Cette offre n'existe plus.");
  if (o.exile) fail("Une demande de départ ne se négocie pas.");
  if (o.to !== uid) fail("Cette offre ne t'est pas destinée.");
  const gm = moneyOf(o.give.money), wm = moneyOf(o.want.money), nm = moneyOf(money);
  if ((gm > 0) === (wm > 0)) fail("Cette offre ne se négocie pas : il faut de l'argent d'un seul côté.");
  if (nm <= 0) fail("Indique un montant.");
  if (nm === (gm > 0 ? gm : wm)) fail("C'est déjà le montant proposé.");
  // gm > 0 : l'expéditeur paie, je réclame un autre prix ; wm > 0 : l'expéditeur veut de l'argent, je lui en offre un autre montant
  const counter = gm > 0
    ? { to: o.from, give: { pids: o.want.pids, money: wm }, want: { pids: o.give.pids, money: nm } }
    : { to: o.from, give: { pids: o.want.pids, money: nm }, want: { pids: o.give.pids, money: 0 } };
  M.offers = M.offers.filter((x: any) => x.id !== o.id); // retirée avant de créer la contre-offre (limite de 8 offres, joueurs déjà engagés)
  try { await miniOffer(game, uid, counter); }
  catch (e) { M.offers.push(o); throw e; }
  const gps = await getGps(game.id);
  await addLog(game.id, `🤝 ${MN_OF(game)} : ${clubOf(gps, uid)} répond à ${clubOf(gps, o.from)} par une contre-offre de ${nm} M€.`, "phase");
}
// Vente directe au club fantôme : 50 % de la valeur de la carte
async function miniSell(game: any, uid: string, pids: string[]) {
  const M = game.state.mini, dl = game.phase === "deadline";
  if (!dl && (!inMini(game) || !M)) fail("Le Mercato n'est pas ouvert.");
  const ids = [...new Set<string>(Array.isArray(pids) ? pids : [])];
  if (!ids.length) fail("Choisis au moins un joueur.");
  const gps = await getGps(game.id), pl = await getPlayers(game.id), me = gps.find((g) => g.user_id === uid)!;
  if (!dl && me.ready) fail("Tu as déjà terminé ton Mini-Mercato (clique sur « Modifier mes choix » pour continuer).");
  const sold = ids.map((id) => pl.find((p) => p.id === id && p.owner_id === uid) ?? fail("Un des joueurs n'est pas à toi."));
  if (sold.some((p) => p.retiring)) fail("Un joueur qui joue sa dernière saison (retraité) ne peut en aucun cas être vendu, échangé ni prêté.");
  if (ids.some((id) => loanedIds(game).has(id))) fail("Un joueur prêté ne peut pas être vendu.");
  if (ids.some((id) => exileIds(game).has(id))) fail("Un joueur qui veut partir ne peut pas être vendu directement au club fantôme : propose-le à un manager (vente ou prêt avec option / obligation).");
  const left = pl.filter((p) => p.owner_id === uid && !ids.includes(p.id));
  if (left.length < MIN_SQUAD) fail(`Tu dois garder au moins ${MIN_SQUAD} joueurs.`);
  if (!left.some((p) => p.position === "GK")) fail("Tu dois garder au moins un gardien.");
  let total = 0;
  for (const p of sold) {
    const price = r2(pv(p) / 2), moved = await must(admin.from(T.pl).update({ owner_id: null, why: `Vente (${MN_OF(game)}, ${price} M€)` }).eq("id", p.id).eq("owner_id", uid).select()) as any[];
    if (!moved.length) continue;
    total = r2(total + price); me.budget = r2(Number(me.budget) + price);
    await led(game, me, price, `Vente de ${p.name} (${p.rating}) au club fantôme`);
    await addLog(game.id, `💸 ${MN_OF(game)} : ${me.club_name} vend ${p.name} (${p.position}, ${p.rating}) au club fantôme pour ${price} M€.`, "finance");
  }
  await saveGp(me);
  if (M?.offers) M.offers = M.offers.filter((o: any) => ![...o.give.pids, ...o.want.pids].some((id: string) => ids.includes(id)));
  game.state.loanReqs = (game.state.loanReqs ?? []).filter((x: any) => !ids.includes(x.pid)); game.state.infoReqs = (game.state.infoReqs ?? []).filter((x: any) => !ids.includes(x.pid));
  await saveGame(game);
}
const MN_OF = (game: any) => (game.phase === "deadline" ? "Dernier jour du Mercato" : game.phase === "mercato" ? "Mercato" : "Mini-Mercato");
async function miniAccept(game: any, uid: string, offerId: string) {
  const M = game.state.mini;
  if (!inMini(game) || !M) fail("Le Mercato n'est pas ouvert.");
  const o = M.offers.find((x: any) => x.id === offerId) ?? fail("Cette offre n'existe plus.");
  if (o.from === uid) fail("Tu ne peux pas accepter ta propre offre.");
  if (o.to && o.to !== uid) fail("Cette offre ne t'est pas destinée.");
  const gps = await getGps(game.id), pl = await getPlayers(game.id), A = gps.find((g) => g.user_id === o.from)!, B = gps.find((g) => g.user_id === uid)!;
  const aHas = (id: string) => pl.find((p) => p.id === id && p.owner_id === A.user_id), bHas = (id: string) => pl.find((p) => p.id === id && p.owner_id === B.user_id);
  if ([...o.give.pids, ...o.want.pids].some((id: string) => loanedIds(game).has(id))) fail("Un des joueurs est prêté : l'offre n'est plus valable.");
  if ([...o.give.pids, ...o.want.pids].some((id: string) => pl.find((p) => p.id === id)?.retiring)) fail("Un joueur qui joue sa dernière saison (retraité) ne peut en aucun cas être vendu, échangé ni prêté.");
  if (o.give.pids.some((id: string) => !aHas(id)) || o.want.pids.some((id: string) => !bHas(id))) fail("Un des joueurs a déjà changé de club : l'offre n'est plus valable.");
  const netA = r2(o.want.money - o.give.money); // gain d'argent de l'émetteur
  if (Number(A.budget) + netA < 0) fail("L'émetteur n'a plus les fonds nécessaires.");
  if (Number(B.budget) - netA < 0) fail("Ton budget ne permet pas cet accord.");
  const check = (u: string, out: string[], inn: string[], who: string) => {
    const mine = pl.filter((p) => p.owner_id === u && !out.includes(p.id)).concat(pl.filter((p) => inn.includes(p.id)));
    if (mine.length < MIN_SQUAD || mine.length > MAX_SQUAD) fail(`${who} doit garder entre ${MIN_SQUAD} et ${MAX_SQUAD} joueurs.`);
    if (!mine.some((p) => p.position === "GK")) fail(`${who} doit garder au moins un gardien.`);
  };
  if (!o.exile) check(A.user_id, o.give.pids, o.want.pids, A.club_name);
  check(B.user_id, o.want.pids, o.give.pids, B.club_name);
  const xmn = game.phase === "mercato" ? "Mercato" : "Mini-Mercato", sale = o.give.pids.length + o.want.pids.length === 1 && (o.give.money > 0) !== (o.want.money > 0);
  const xw = sale ? `Vente (${xmn}, ${o.give.money > 0 ? o.give.money : o.want.money} M€)` : `Échange (${xmn})`;
  for (const id of o.give.pids) await must(admin.from(T.pl).update({ owner_id: B.user_id, banned: false, why: xw }).eq("id", id));
  for (const id of o.want.pids) await must(admin.from(T.pl).update({ owner_id: A.user_id, banned: false, why: xw }).eq("id", id));
  A.budget = r2(Number(A.budget) + netA); B.budget = r2(Number(B.budget) - netA);
  await saveGp(A); await saveGp(B);
  { const MN = game.phase === "mercato" ? "Mercato" : "Mini-Mercato", gv = o.give.pids.map((id: string) => nameOfPid(pl, id)).filter(Boolean), wt = o.want.pids.map((id: string) => nameOfPid(pl, id)).filter(Boolean);
    const lab = (mine: string[], other: string[], who: string) => `${MN} avec ${who}${mine.length || other.length ? " : " : ""}${mine.length ? "cède " + mine.join(", ") : ""}${mine.length && other.length ? " / " : ""}${other.length ? "reçoit " + other.join(", ") : ""}`;
    await led(game, A, netA, lab(gv, wt, B.club_name)); await led(game, B, -netA, lab(wt, gv, A.club_name)); }
  { const ps = [...o.give.pids, ...o.want.pids], pm = o.give.pids.length ? o.give.money + o.want.money : o.want.money + o.give.money; // vente sèche d'un seul joueur contre de l'argent : son prix devient sa valeur
    if (ps.length === 1 && ((o.give.pids.length === 1 && o.give.money === 0 && o.want.money > 0) || (o.want.pids.length === 1 && o.want.money === 0 && o.give.money > 0))) { const p0 = pl.find((x) => x.id === ps[0]); if (p0) setMv(game, p0, pm); } }
  const moved = new Set<string>([...o.give.pids, ...o.want.pids]);
  M.offers = M.offers.filter((x: any) => x.id !== o.id && ![...x.give.pids, ...x.want.pids].some((id: string) => moved.has(id)));
  game.state.loanReqs = (game.state.loanReqs ?? []).filter((x: any) => !moved.has(x.pid)); game.state.infoReqs = (game.state.infoReqs ?? []).filter((x: any) => !moved.has(x.pid));
  await saveGame(game);
  const names = (ids: string[]) => ids.map((id) => pl.find((p) => p.id === id)!).map((p) => `${p.name} (${p.position}, ${p.rating})`).join(", ") || "—";
  await addLog(game.id, `🤝 Accord (${MN_OF(game)}) ! ${A.club_name} cède ${names(o.give.pids)}${o.give.money ? ` + ${o.give.money} M€` : ""} à ${B.club_name} contre ${names(o.want.pids)}${o.want.money ? ` + ${o.want.money} M€` : ""}.`, "phase");
}
async function miniCancel(game: any, uid: string, offerId: string) {
  const M = game.state.mini;
  if (!inMini(game) || !M) fail("Le Mercato n'est pas ouvert.");
  const o = M.offers.find((x: any) => x.id === offerId) ?? fail("Cette offre n'existe plus.");
  if (o.exile) fail("Ce joueur a demandé à partir : l'offre ne peut pas être retirée.");
  if (o.from !== uid && o.to !== uid) fail("Cette offre ne te concerne pas.");
  if (o.to === uid && o.from !== uid) (M.refused ??= []).push({ from: o.from, pids: [...o.give.pids, ...o.want.pids], at: Date.now() }); // refus : l'émetteur ne la redemande pas
  M.offers = M.offers.filter((x: any) => x.id !== offerId);
  await saveGame(game);
}
// ---------- Demandes d'information (Mercato et Mini-Mercato) ----------
// Un manager demande à un autre à quel prix un de ses joueurs pourrait être vendu, prêté (sans option / option / obligation) ou s'il est invendable.
// La réponse n'engage à rien : c'est une indication. Elle est visible par le demandeur jusqu'à ce qu'il l'efface.
const infoNum = (x: any): number | null => { const n = Number(x); return Number.isFinite(n) && n > 0 ? r2(Math.min(n, 999)) : null; };
async function infoAsk(game: any, uid: string, b: any) {
  if (!inMini(game) || !game.state.mini) fail("Le Mercato n'est pas ouvert.");
  const gps = await getGps(game.id), pl = await getPlayers(game.id), me = gps.find((g) => g.user_id === uid)!;
  if (me.ready) fail("Tu as déjà terminé ton Mercato (clique sur « Reprendre » pour continuer).");
  const to = String(b.to ?? "");
  if (!to || to === uid || !gps.find((g) => g.user_id === to)) fail("Manager inconnu.");
  const pids = [...new Set<string>(Array.isArray(b.pids) ? b.pids.map(String) : [])].slice(0, 5);
  if (!pids.length) fail("Choisis au moins un joueur.");
  if (pids.some((id) => !pl.find((p) => p.id === id && p.owner_id === to))) fail("Un des joueurs n'appartient pas à ce manager.");
  const R: any[] = (game.state.infoReqs ??= []);
  const fresh = pids.filter((id) => !R.some((r: any) => r.from === uid && r.pid === id));
  if (!fresh.length) fail("Tu as déjà demandé une information sur ce joueur.");
  if (R.filter((r: any) => r.from === uid).length + fresh.length > 10) fail("Tu as déjà 10 demandes d'information : efface-en quelques-unes.");
  for (const pid of fresh) R.push({ id: crypto.randomUUID(), from: uid, to, pid, at: Date.now(), ans: null });
  await saveGame(game);
  await addLog(game.id, `ℹ️ ${MN_OF(game)} : ${clubOf(gps, uid)} demande une information sur ${fresh.length > 1 ? fresh.length + " joueurs" : "un joueur"} à ${clubOf(gps, to)}.`, "phase");
}
async function infoAnswer(game: any, uid: string, b: any) {
  if (!inMini(game) || !game.state.mini) fail("Le Mercato n'est pas ouvert.");
  const r = ((game.state.infoReqs ?? []) as any[]).find((x) => x.id === String(b.id)) ?? fail("Cette demande n'existe plus.");
  if (r.to !== uid) fail("Cette demande ne te concerne pas.");
  if (r.ans) fail("Tu as déjà répondu.");
  const ans: any = b.unsellable ? { unsellable: true } : { sale: infoNum(b.sale), none: !!b.none, option: infoNum(b.option), oblig: infoNum(b.oblig) };
  if (!ans.unsellable && ans.sale == null && !ans.none && ans.option == null && ans.oblig == null) fail("Choisis au moins une réponse (avec un prix) ou « Invendable ».");
  ans.at = Date.now(); r.ans = ans;
  await saveGame(game);
  const gps = await getGps(game.id);
  await addLog(game.id, `ℹ️ ${MN_OF(game)} : ${clubOf(gps, uid)} répond à ${clubOf(gps, r.from)}.`, "phase");
}
async function infoDismiss(game: any, uid: string, id: string) {
  const r = ((game.state.infoReqs ?? []) as any[]).find((x) => x.id === id);
  if (!r) return;
  if (r.from !== uid && r.to !== uid) fail("Cette demande ne te concerne pas.");
  game.state.infoReqs = (game.state.infoReqs as any[]).filter((x) => x.id !== id);
  await saveGame(game);
}
// ---------- Prêts de joueurs (Recrutement et Mini-Mercato) ----------
// Un manager demande à prêter un joueur d'un autre manager (sans option, avec option d'achat ou avec obligation d'achat, prix fixé par le demandeur).
// Si le propriétaire accepte : le joueur rejoint l'emprunteur pour la saison et gagne +2 (+1 pendant le Mini-Mercato).
// En fin de saison : sans option → retour ; obligation → achat automatique ; option → l'emprunteur choisit. Un retour rend le joueur à son club avec le même bonus.
const loansOf = (game: any): any[] => (game.state.loans ??= []);
// Par saison et par manager : 3 prêts donnés (prêteur) ET 3 prêts reçus (emprunteur), comptés séparément
const MAX_LOANS = 3;
type LoanRole = "lend" | "borrow";
const loanCount = (game: any, uid: string, role: LoanRole): number => { const L = game.state.loanStats; return L && L.season === game.season ? ((role === "lend" ? L.lent : L.bor)?.[uid] ?? 0) : 0; };
const loanBump = (game: any, uid: string, role: LoanRole) => {
  let L = game.state.loanStats; if (!L || L.season !== game.season) L = game.state.loanStats = { season: game.season, lent: {}, bor: {} };
  const m = role === "lend" ? (L.lent ??= {}) : (L.bor ??= {}); m[uid] = (m[uid] ?? 0) + 1;
};
const loanedIds = (game: any) => new Set<string>(loansOf(game).map((l: any) => l.pid));
// Quand la note principale change (prêt, centre de formation, blessure, invendu…), les postes secondaires évoluent de la même variation (entre 1 et 10), comme à l'entraînement
const shiftRatings = (p: any, nr: number, before: number): Record<string, number> => {
  const nrs: Record<string, number> = { ...p.ratings, [p.position]: nr };
  if (nr !== before) for (const k of Object.keys(nrs)) if (k !== p.position && nrs[k] > 0) nrs[k] = Math.min(10, Math.max(1, nrs[k] + (nr - before)));
  return nrs;
};
async function loanRate(game: any, p: any, delta: number, title: string, note: string, to: string[], extra: any = {}) {
  const before = p.rating, nr = Math.min(10, Math.max(1, before + delta));
  p.rating = nr;
  const upd: any = { rating: nr, ...extra };
  if (p.ratings) { p.ratings = shiftRatings(p, nr, before); upd.ratings = p.ratings; }
  if (isJr(p) && nr >= 6) { upd.name = String(p.name).replace(/ JR$/, ""); p.name = upd.name; } // perd son « JR »
  await must(admin.from(T.pl).update(upd).eq("id", p.id));
  pushEvent(game, to[0], title, [], to);
  game.state.diceLog[game.state.diceLog.length - 1].card = { name: p.name, position: p.position, before, after: nr, title, note, worked: true, paid: 0, full: 0 };
  return nr;
}
async function loanRequest(game: any, uid: string, b: any) {
  if (!inMini(game)) fail("Les prêts se demandent pendant le Mercato ou le Mini-Mercato.");
  const gps = await getGps(game.id), me = gps.find((g) => g.user_id === uid)!;
  if (me.ready) fail("Tu as déjà validé ta phase : clique sur « Modifier mes choix » pour continuer.");
  const p = (await getPlayers(game.id)).find((x) => x.id === String(b.pid)) ?? fail("Joueur inconnu.");
  const lend = b.dir === "lend"; // le propriétaire propose son joueur (à un manager précis ou à tous, Mini-Mercato)
  if (lend) {
    if (p.owner_id !== uid) fail("Tu ne peux prêter que tes propres joueurs.");
    if (!inMini(game)) fail("Les propositions de prêt se font pendant le Mercato ou le Mini-Mercato.");
  } else if (!p.owner_id || p.owner_id === uid) fail("Choisis un joueur d'un autre manager.");
  else if (String(p.owner_id).startsWith("academy:")) fail("Ce joueur est au centre de formation.");
  const to: string | null = lend && b.to ? String(b.to) : null;
  if (to && (to === uid || !gps.find((g) => g.user_id === to))) fail("Manager inconnu.");
  if (loanedIds(game).has(p.id)) fail("Ce joueur est déjà prêté.");
  if (p.retiring) fail("Un joueur qui joue sa dernière saison ne peut pas être prêté (ni avec option, ni avec obligation).");
  const wantsOut = exileIds(game).has(p.id); // « Veut partir » : prêt possible avec option / obligation seulement (dans les deux sens)
  if (p.banned) fail("Ce joueur est indisponible cette saison : il ne peut pas être prêté.");
  if (loanCount(game, uid, lend ? "lend" : "borrow") >= MAX_LOANS) fail(lend ? `Tu as déjà prêté tes ${MAX_LOANS} joueurs de la saison.` : `Tu as déjà emprunté tes ${MAX_LOANS} joueurs de la saison.`);
  const kind = ["none", "option", "oblig"].includes(b.kind) ? String(b.kind) : fail("Type de prêt inconnu.");
  const price = kind === "none" ? 0 : Math.floor(Number(b.price));
  if (wantsOut && kind === "none") fail("Un joueur qui veut partir ne peut être prêté qu'avec une option ou une obligation d'achat (pas de prêt simple).");
  if (kind !== "none" && !(price >= 1 && price <= 500)) fail("Indique un prix d'achat en M€ (de 1 à 500).");
  const R: any[] = (game.state.loanReqs ??= []);
  if (R.some((r) => r.from === uid && r.pid === p.id)) fail(lend ? "Tu as déjà proposé ce joueur en prêt." : "Tu as déjà fait une demande pour ce joueur.");
  if (R.filter((r) => r.from === uid).length >= 6) fail("Tu as déjà 6 demandes en cours : annule-en une.");
  R.push({ id: crypto.randomUUID(), from: uid, owner: p.owner_id, to: lend ? to : p.owner_id, pid: p.id, kind, price, at: Date.now() });
  await saveGame(game);
  if (lend) { await addLog(game.id, `🤝 Prêt (${MN_OF(game)}) : ${clubOf(gps, uid)} propose ${p.name} (${p.position}, ${p.rating}) en prêt à ${to ? clubOf(gps, to) : "tous les managers"}${kind === "none" ? " (sans option d'achat)" : kind === "option" ? ` (option d'achat ${price} M€)` : ` (obligation d'achat ${price} M€)`}.`, "phase"); return; }
  await addLog(game.id, `🤝 Prêt (${MN_OF(game)}) : ${clubOf(gps, uid)} demande ${p.name} (${p.position}, ${p.rating}) à ${clubOf(gps, p.owner_id)}${kind === "none" ? " (sans option d'achat)" : kind === "option" ? ` (option d'achat ${price} M€)` : ` (obligation d'achat ${price} M€)`}.`, "phase");
}
async function loanAccept(game: any, uid: string, id: string) {
  if (!inMini(game)) fail("Les prêts se concluent pendant le Mercato ou le Mini-Mercato.");
  const R: any[] = (game.state.loanReqs ??= []);
  const r = R.find((x) => x.id === id) ?? fail("Cette demande n'existe plus.");
  const lend = r.from === r.owner; // proposition du propriétaire : c'est l'emprunteur qui accepte
  if (lend) { if (uid === r.from) fail("Tu ne peux pas accepter ta propre proposition."); if (r.to && r.to !== uid) fail("Cette proposition ne t'est pas destinée."); }
  else if (r.owner !== uid) fail("Cette demande ne te concerne pas.");
  const borrower: string = lend ? uid : r.from;
  const pl = await getPlayers(game.id), p = pl.find((x) => x.id === r.pid && x.owner_id === r.owner) ?? fail("Ce joueur a changé de club : la proposition n'est plus valable.");
  if (loanedIds(game).has(p.id)) fail("Ce joueur est déjà prêté.");
  if (p.retiring) fail("Un joueur qui joue sa dernière saison ne peut pas être prêté.");
  if (loanCount(game, r.owner, "lend") >= MAX_LOANS) fail(r.owner === uid ? `Tu as déjà prêté tes ${MAX_LOANS} joueurs de la saison.` : `Le prêteur a déjà prêté ses ${MAX_LOANS} joueurs de la saison.`);
  if (loanCount(game, borrower, "borrow") >= MAX_LOANS) fail(borrower === uid ? `Tu as déjà emprunté tes ${MAX_LOANS} joueurs de la saison.` : `L'emprunteur a déjà emprunté ses ${MAX_LOANS} joueurs de la saison.`);
  const keep = pl.filter((x) => x.owner_id === r.owner && x.id !== p.id);
  if (keep.length < MIN_SQUAD) fail(`Il doit te rester au moins ${MIN_SQUAD} joueurs.`);
  if (!keep.some((x) => x.position === "GK")) fail("Il doit te rester au moins un gardien.");
  if (pl.filter((x) => x.owner_id === borrower).length >= MAX_SQUAD) fail(lend ? "Ton effectif est complet (22 joueurs)." : "L'effectif du demandeur est complet (22 joueurs).");
  const gps = await getGps(game.id), bonus = loanDuring(r.kind, game.phase === "mini"), before = p.rating;
  p.owner_id = borrower;
  const kl = r.kind === "none" ? "sans option" : r.kind === "option" ? `Option : ${r.price} M€` : `Obligation : ${r.price} M€`;
  await loanRate(game, p, bonus, "🤝 Prêt", `${p.name} est prêté à ${clubOf(gps, borrower)} : note ${before} → ${Math.min(10, before + bonus)} (+${bonus} pendant le prêt).`, [r.owner, borrower], { owner_id: borrower, why: `Prêt (${game.phase === "mini" ? "Mini-Mercato" : "Mercato"}, ${kl})` });
  loansOf(game).push({ id: r.id, pid: p.id, name: p.name, position: p.position, owner: r.owner, borrower, kind: r.kind, price: r.price, bonus, season: game.season, mini: game.phase === "mini", mercato: game.phase === "mercato" });
  loanBump(game, r.owner, "lend"); loanBump(game, borrower, "borrow");
  game.state.loanReqs = R.filter((x) => x.pid !== p.id); game.state.infoReqs = (game.state.infoReqs ?? []).filter((x: any) => x.pid !== p.id);
  if (game.state.mini?.offers) game.state.mini.offers = game.state.mini.offers.filter((o: any) => ![...o.give.pids, ...o.want.pids].includes(p.id));
  await saveGame(game);
  await addLog(game.id, `🤝 Prêt conclu (${MN_OF(game)}) : ${p.name} (${p.position}) part de ${clubOf(gps, r.owner)} à ${clubOf(gps, borrower)} pour la saison, note ${before} → ${p.rating}${r.kind === "none" ? "" : r.kind === "option" ? ` · option d'achat ${r.price} M€` : ` · obligation d'achat ${r.price} M€`}.`, "phase");
}
async function loanCancel(game: any, uid: string, id: string) {
  const R: any[] = (game.state.loanReqs ??= []);
  const r = R.find((x) => x.id === id) ?? fail("Cette demande n'existe plus.");
  if (r.from !== uid && r.owner !== uid && r.to !== uid) fail("Cette demande ne te concerne pas.");
  if (r.from !== uid && game.state.mini) (game.state.mini.refused ??= []).push({ from: r.from, pids: [r.pid], loan: true, at: Date.now() });
  game.state.loanReqs = R.filter((x) => x.id !== id);
  await saveGame(game);
}
// Fin de prêt : achat (le joueur reste) ou retour (le joueur rentre avec son bonus)
async function loanEnd(game: any, l: any, buy: boolean, why = "") {
  const gps = await getGps(game.id), p = (await must(admin.from(T.pl).select("*").eq("id", l.pid).maybeSingle())) as any;
  game.state.loans = loansOf(game).filter((x: any) => x.id !== l.id);
  if (!p) return;
  if (buy) {
    const B = gps.find((g) => g.user_id === l.borrower)!, O = gps.find((g) => g.user_id === l.owner)!;
    B.budget = r2(Number(B.budget) - l.price); O.budget = r2(Number(O.budget) + l.price);
    await saveGp(B); await saveGp(O);
    await led(game, B, -l.price, `Option d'achat levée : ${p.name} (${p.rating})`); await led(game, O, l.price, `Vente de ${p.name} (${p.rating}) après prêt`);
    setMv(game, p, l.price);
    { const eb = loanAtEnd(l.kind, true, !!l.mini), b0 = p.rating; if (eb > 0) await loanRate(game, p, eb, "🤝 Achat après prêt", `${p.name} reste à ${B.club_name} : note ${b0} → ${Math.min(10, b0 + eb)} (+${eb} à la levée).`, [l.borrower, l.owner], {}); }
    await must(admin.from(T.pl).update({ why: l.kind === "oblig" ? `Obligation d'achat (${l.price} M€)` : `Option d'achat levée (${l.price} M€)` }).eq("id", p.id));
    await addLog(game.id, `🤝 Fin de prêt : ${B.club_name} lève l'option et garde ${p.name} (${p.position}, ${p.rating}) pour ${l.price} M€.`, "finance");
    return;
  }
  const before = p.rating, rb = loanAtEnd(l.kind, false, !!l.mini);
  await loanRate(game, p, rb, "🤝 Retour de prêt", `${p.name} rentre à ${clubOf(gps, l.owner)} : note ${before} → ${Math.min(10, before + rb)} (+${rb} au retour).`, [l.owner, l.borrower], { owner_id: l.owner, why: `Fin de prêt${why ? ` (${why})` : " (retour)"}` });
  await addLog(game.id, `🤝 Fin de prêt : ${p.name} (${p.position}) retourne à ${clubOf(gps, l.owner)}${why ? ` (${why})` : ""}, note ${before} → ${p.rating}.`, "finance");
}
// Appelé au bilan de fin de saison. Renvoie true s'il reste des options à décider par les emprunteurs.
async function resolveLoans(game: any): Promise<boolean> {
  const F = game.state.finance;
  for (const l of [...loansOf(game)]) {
    if (l.kind === "none") await loanEnd(game, l, false);
    else if (l.kind === "oblig") {
      const B = (await getGps(game.id)).find((g) => g.user_id === l.borrower)!;
      if (Number(B.budget) >= l.price) await loanEnd(game, l, true); else await loanEnd(game, l, false, "fonds insuffisants pour l'obligation d'achat");
    }
  }
  if (!loansOf(game).length) return false;
  F.stage = "loan";
  await resetReady(game.id);
  await saveGame(game);
  await addLog(game.id, "🤝 Fin des prêts : les managers qui ont une option d'achat choisissent de garder ou de rendre leur joueur prêté.", "finance");
  return true;
}
async function loanDecide(game: any, uid: string, id: string, buy: boolean) {
  const F = game.state.finance;
  if (game.phase !== "finance" || !F || F.stage !== "loan") fail("Aucune décision de prêt en cours.");
  const l = loansOf(game).find((x: any) => x.id === id) ?? fail("Ce prêt n'existe plus.");
  if (l.borrower !== uid) fail("Ce prêt ne te concerne pas.");
  if (buy && Number((await getGps(game.id)).find((g) => g.user_id === uid)!.budget) < l.price) fail("Ton budget ne permet pas de lever l'option.");
  await loanEnd(game, l, buy);
  if (!loansOf(game).length) await checkFinance(game); else await saveGame(game);
}
async function loanAuto(game: any) {
  for (const l of [...loansOf(game)]) {
    const B = (await getGps(game.id)).find((g) => g.user_id === l.borrower)!;
    await loanEnd(game, l, Number(B.budget) >= l.price);
  }
  await checkFinance(game);
}
async function finishLive(game: any) {
  const gps = await getGps(game.id), pl = await getPlayers(game.id);
  const byUid = (u: string) => gps.find((g) => g.user_id === u)!;
  const injuredNow: string[] = [];
  for (const P of game.state.live.pairs) {
    const ua = P.ids.a, ub = isGhost(P.ids.b) ? null : P.ids.b, A = P.side[P.ids.a], B = P.side[P.ids.b];
    const ga = P.goals.a, gb = P.goals.b;
    const injuries: any[] = [null, null], pts = [0, 0];
    for (const [i, S, uid, gf, gaa] of [[0, A, ua, ga, gb], [1, B, ub, gb, ga]] as any[]) {
      pts[i] = gf > gaa ? 3 : gf === gaa ? 1 : 0;
      if (!uid) continue;
      const g = byUid(uid);
      g.season_pts += pts[i]; g.season_gf += gf; g.season_ga += gaa;
      if (S.used.length) game.state.staffInv[uid] = (game.state.staffInv?.[uid] ?? []).filter((x: Staff) => !S.used.some((u: any) => u.k === x.k));
      // Les blessures n'existent que par le dé 1 / dé 2 du match (voir S.out) : aucune blessure aléatoire.
    }
    for (const [S, uid] of [[A, ua], [B, ub]] as any[]) {
      if (!uid) continue;
      for (const [pid, kind] of Object.entries(S.out ?? {}) as [string, string][]) {
        if (kind === "light") continue;
        const cur = pl.find((p) => p.id === pid), inj = Math.max(kind === "serious" ? 99 : 1, injuredNow.includes(pid) ? (cur?.injured ?? 0) : 0);
        if (!injuredNow.includes(pid)) injuredNow.push(pid);
        // carton rouge = suspension (🟥 sur la carte), blessure = 🩹
        const susp = kind === "red" ? true : cur?.suspended && inj === (cur?.injured ?? 0) ? true : false;
        if (cur) { cur.injured = inj; cur.suspended = susp; }
        await must(admin.from(T.pl).update({ injured: inj, suspended: susp }).eq("id", pid));
      }
    }
    const side = (S: any, uid: string | null, i: number) => ({
      name: S.name, uid, sim: !!S.sim, formation: S.formation, tactic: S.tactic,
      card: S.card, staff: S.used.map((c: any) => ({ name: c.name, role: c.role, text: c.text, cost: c.cost })), lineup: S.snap,
      boost: S.boost ? { value: S.boost.value, target: S.boost.target } : null, subs: S.subs,
      power: S.pow ? { mid: round1(S.pow.mid), att: round1(S.pow.att), def: round1(S.pow.def) } : { mid: 0, att: 0, def: 0 },
      points: pts[i], injury: injuries[i],
    });
    const turns = P.turns.map((t: any) => ({ n: t.n, att: t.att === P.ids.a ? "a" : "b", a: { names: t.a.parts.map((x: any) => x.name), total: t.a.total, last: !!t.a.last }, d: { names: t.d.parts.map((x: any) => x.name), total: t.d.total }, goal: t.goal, var: !!t.var }));
    await must(admin.from(T.ma).upsert({ game_id: game.id, season: game.season, round: game.round, home_id: ua, away_id: ub, goals_home: ga, goals_away: gb, detail: { v: 2, live: true, mid: P.mid, turns, a: side(A, ua, 0), b: side(B, ub, 1) } }, { onConflict: "game_id,season,round,home_id,away_id", ignoreDuplicates: true }));
    await addLog(game.id, `Journée ${game.round} : ${A.name} ${ga}-${gb} ${B.name}`, "match");
  }
  game.state.live = null;
  for (const p of pl) if (p.injured > 0 && !p.banned && !injuredNow.includes(p.id)) {
    const n = p.injured - 1;
    await must(admin.from(T.pl).update({ injured: n, suspended: n > 0 ? !!p.suspended : false }).eq("id", p.id));
  }
  for (const g of gps) { g.ready = false; await saveGp(g); }
  game.round += 1;
  if (game.round > (game.state.schedule?.length ?? ROUNDS_PER_SEASON)) { await endSeason(game); return; }
  if (game.state.half && game.round === game.state.half + 1) { await enterMini(game); return; }
  await saveGame(game);
  await restReady(game);
}

async function resolvePhase(game: any) {
  const key = `${game.phase}:${game.season}:${game.round}`;
  const rows: any[] = await must(admin.from(T.ch).select("*").eq("game_id", game.id).eq("key", key));
  const ch: Record<string, any> = Object.fromEntries(rows.map((r) => [r.user_id, r.payload]));
  if (game.phase === "mini") return await endMini(game);
  if (game.phase === "mercato") return await endMercato(game);
  if (game.phase === "match") return await startLive(game, ch);
  if (game.phase === "finance") { game.state.recap = null; return await enterPhase(game, "training"); }

  const gps = await getGps(game.id), pl = await getPlayers(game.id);
  const ordered = orderGps(game, gps);
  const recap: string[] = [];
  const log = (t: string) => { recap.push(t); return addLog(game.id, t, "phase"); };
  const done = () => { game.state.recap = { from: game.phase, lines: recap }; };

  if (game.phase === "training") {
    const TD: Record<string, any> = game.state.dice?.kind === "training" ? game.state.dice.rolls : {};
    game.state.dice = null;
    for (const g of ordered) {
      for (const id of [...new Set<string>(ch[g.user_id]?.ids ?? [])].slice(0, 1 + g.lvl_training)) {
        const p = pl.find((x) => x.id === id && x.owner_id === g.user_id);
        if (!p || p.rating >= 10) continue;
        const cost = Math.ceil((p.rating + 1) * 1.5);
        if (Number(g.budget) < cost) continue;
        // 2 dés : total ≤ note → +0 ; au-dessus jusqu'à 10 → +1 ; 11 → −1 ; 12 → +2
        const pre = TD[g.user_id]?.byPlayer?.[p.id];
        const d1 = pre ? pre[0] : d(6), d2 = pre ? pre[1] : d(6), t = d1 + d2;
        const delta = t <= p.rating ? 0 : t <= 10 ? 1 : t === 11 ? -1 : 2;
        const nr = Math.min(10, Math.max(1, p.rating + delta));
        const before = p.rating; p.rating = nr;
        // Facturé à 100 % si la note évolue, à 50 % sinon
        const worked = nr !== before, paid = worked ? cost : r2(cost / 2);
        g.budget = r2(Number(g.budget) - paid); await led(game, g, -paid, `Entraînement de ${p.name}${worked ? "" : " (sans progrès, 50 %)"}`);
        const upd: any = { rating: nr, why: nr === before ? "Entraînement (sans progrès)" : "Entraînement" };
        if (p.ratings) { p.ratings = shiftRatings(p, nr, before); upd.ratings = p.ratings; } // le poste secondaire progresse avec le principal
        await must(admin.from(T.pl).update(upd).eq("id", p.id));
        await log(`Entraînement : ${p.name} (${g.club_name}) \ud83c\udfb2 ${d1}+${d2} = ${t} \u2192 ${!worked ? "aucun progrès" : (nr > before ? "+" : "") + (nr - before)} (note ${before} \u2192 ${nr}, \u2212${paid} M\u20ac${worked ? "" : " · 50 %"}).`);
        pushEvent(game, g.user_id, "Entraînement", [], [g.user_id]);
        game.state.diceLog[game.state.diceLog.length - 1].card = { name: p.name, position: p.position, before, after: nr, paid, full: cost, worked };
      }
      await saveGp(g);
    }
    done(); return await enterPhase(game, "scouting");
  }
  if (game.phase === "scouting") {
    for (const g of ordered) {
      const c = ch[g.user_id] ?? {};
      for (const id of new Set<string>(c.sell ?? [])) {
        const p = pl.find((x) => x.id === id && x.owner_id === g.user_id);
        if (!p || loanedIds(game).has(p.id) || p.retiring) continue;
        const price = r2(pv(p) / 2);
        g.budget = Number(g.budget) + price; p.owner_id = null; await led(game, g, price, `Vente de ${p.name} (${p.rating})`);
        await must(admin.from(T.pl).update({ owner_id: null, why: `Vente (Recrutement, ${price} M€)` }).eq("id", p.id));
        await log(`Vente : ${g.club_name} cède ${p.name} (+${price} M€).`);
      }
      const offers: any[] = game.state.offers?.[g.user_id] ?? [];
      for (const id of new Set<string>((c.sign ?? []) as string[])) {
        const o = offers.find((x) => x.id === id);
        const size = pl.filter((x) => x.owner_id === g.user_id).length;
        if (!o || size >= MAX_SQUAD || Number(g.budget) < value(o.rating)) continue;
        const ins = await must(admin.from(T.pl).insert({ game_id: game.id, owner_id: g.user_id, why: `Recrutement (${value(o.rating)} M€)`, name: o.name, position: o.position, rating: o.rating, injured: 0, is_star: false, country_code: o.country_code ?? null, club: o.club ?? null, ratings: o.ratings ?? null }).select().single()) as any;
        g.budget = Number(g.budget) - value(o.rating); await led(game, g, -value(o.rating), `Recrutement de ${o.name} (${o.rating})`); // on débite seulement une fois le joueur bien enregistré
        pl.push(ins);
        await log(`Recrutement : ${g.club_name} signe ${o.name} (${o.position}, ${o.rating}) pour ${value(o.rating)} M€.`);
      }
      await saveGp(g);
    }
    game.state.offers = {}; game.state.loanReqs = []; game.state.infoReqs = [];
    done(); return await enterPhase(game, needsAcademy(await getGps(game.id), await getPlayers(game.id), game) ? "academy" : "invest");
  }
  if (game.phase === "academy") {
    for (const g of ordered) {
      const c = ch[g.user_id]; if (!c) continue;
      const cur = (await getPlayers(game.id)), A = acadOf(g), slots: (string | null)[] = A.places.map((_, i) => (Array.isArray(c.slots) ? c.slots[i] ?? null : null));
      const cands = new Map<string, any>((game.state.academy?.cands?.[g.user_id] ?? []).map((x: any) => [x.id, x]));
      const nowC = cur.filter((p) => p.ac === g.user_id), squad = cur.filter((p) => p.owner_id === g.user_id), placed = new Set(slots.filter(Boolean) as string[]);
      const outs = nowC.filter((p) => !placed.has(p.id)), goes = squad.filter((p) => placed.has(p.id)), rest = squad.filter((p) => !placed.has(p.id)).concat(outs);
      if (rest.length > MAX_SQUAD || rest.length < MIN_SQUAD || !rest.some((p) => p.position === "GK")) { await log(`Centre de formation : choix de ${g.club_name} refusé (effectif), rien ne change.`); continue; }
      for (const p of outs) { await must(admin.from(T.pl).update({ academy: false, academy_slot: null, why: "Centre de formation (retour dans l'effectif)" }).eq("id", p.id)); await log(`🎓 ${g.club_name} reprend ${p.name} (${p.position}, ${p.rating}) dans l'effectif.`); }
      for (let i = 0; i < slots.length; i++) {
        const id = slots[i]; if (!id) continue;
        const cd = cands.get(id);
        if (cd?.jr) await must(admin.from(T.pl).update({ owner_id: g.user_id, academy: true, academy_slot: i, why: "Centre de formation (jeune retenu)" }).eq("id", id));
        else if (cd) { const { id: _i, ...card } = cd.p; await must(admin.from(T.pl).insert({ ...card, owner_id: g.user_id, academy: true, academy_slot: i, why: "Centre de formation (jeune retenu)" })); }
        else await must(admin.from(T.pl).update({ academy: true, academy_slot: i, why: "Centre de formation (place " + (i + 1) + ")" }).eq("id", id));
        const nm = cd?.p?.name ?? cur.find((p) => p.id === id)?.name, rt = cd?.p?.rating ?? cur.find((p) => p.id === id)?.rating;
        if (cd || goes.some((p) => p.id === id)) await log(`🎓 ${g.club_name} place ${nm} (note ${rt}) à la place ${i + 1} du centre de formation.`);
      }
    }
    game.state.academy = null;
    done(); return await enterPhase(game, "invest");
  }
  if (game.phase === "invest") {
    for (const g of ordered) {
      for (const b of [...new Set<string>(ch[g.user_id]?.build ?? [])].slice(0, MAX_BUILDS)) {
        const col = BUILDINGS[b]; if (!col) continue;
        if (b === "medical") {
          // Coaching : pas de niveau, pas de coût d'amélioration. On ne paie que la carte Staff choisie.
          const card = (game.state.coachOffers?.[g.user_id] ?? []).find((c: Staff) => c.k === ch[g.user_id]?.coach);
          if (!card) { await log(`Coaching : ${g.club_name} n'achète aucune carte Staff, rien n'est facturé.`); continue; }
          if (Number(g.budget) >= card.cost) {
            g.budget = r2(Number(g.budget) - card.cost); await led(game, g, -card.cost, `Staff : ${card.name} (${card.role})`);
            ((game.state.staffInv ??= {})[g.user_id] ??= []).push(card);
            await log(`Staff : ${g.club_name} recrute ${card.name} (${card.role}) pour ${card.cost} M€. La carte reste disponible jusqu'à son utilisation.`);
          }
          continue;
        }
        const lvl = g[col]; if (lvl >= 3) continue;
        const cost = 5 + 15 * (lvl + 1);
        if (Number(g.budget) < cost) continue;
        g.budget = Number(g.budget) - cost; g[col] = lvl + 1; await led(game, g, -cost, `Investissement : ${({ stadium: "stade", training: "terrain d'entraînement", scouting: "recrutement", academy: "centre de formation" } as any)[b] ?? b} niveau ${lvl + 1}`);
        await log(`Investissement : ${g.club_name} améliore ${b} au niveau ${lvl + 1} (−${cost} M€).`);
      }
      await saveGp(g);
    }
    game.state.coachOffers = {};
    done(); return await enterPhase(game, "mercato");
  }
  fail("Phase non résoluble.");
}

// ---------- Dés manuels, au tour par tour (ordre, entraînement, match) ----------
// Chaque lancer est publié dans state.diceLog : tous les clients concernés voient l'animation du lancer.
function pushEvent(game: any, uid: string, title: string, groups: any[], to: string[] | null = null, hand = false) {
  const L: any[] = (game.state.diceLog ??= []);
  const n = (L.length ? L[L.length - 1].n : 0) + 1;
  L.push({ n, uid, title, groups, to, hand, at: Date.now() });
  if (L.length > 40) L.splice(0, L.length - 40);
}
function nextRollers(game: any): string[] {
  const dc = game.state.dice;
  if (!dc) return [];
  const u = (dc.queue as string[]).find((x) => !dc.rolls[x]);
  return u ? [u] : [];
}
async function startDice(game: any) {
  const key = `${game.phase}:${game.season}:${game.round}`;
  const gps = await getGps(game.id), pl = await getPlayers(game.id);
  const rows: any[] = await must(admin.from(T.ch).select("*").eq("game_id", game.id).eq("key", key));
  const ch: Record<string, any> = Object.fromEntries(rows.map((r) => [r.user_id, r.payload]));
  const need: Record<string, any> = {};
  for (const g of orderGps(game, gps)) {
    const ids = ((ch[g.user_id]?.ids ?? []) as string[]).slice(0, 1 + g.lvl_training).filter((id) => { const p = pl.find((x) => x.id === id && x.owner_id === g.user_id); return p && p.rating < 10; });
    if (ids.length) need[g.user_id] = { ids };
  }
  if (!Object.keys(need).length) return await resolvePhase(game);
  game.state.dice = { kind: "training", need, queue: Object.keys(need), rolls: {} };
  await saveGame(game);
  await addLog(game.id, "🎲 Place aux dés d'entraînement ! Les managers lancent leurs dés chacun à son tour.", "phase");
}
async function rollDice(game: any, uid: string, auto = false) {
  const dc = game.state.dice;
  if (!dc) fail("Aucun lancer de dés en cours.");
  const gps = await getGps(game.id), club = clubOf(gps, uid);
  if (!dc.need[uid]) fail("Tu n'as pas de dés à lancer.");
  if (dc.rolls[uid]) fail("Tu as déjà lancé tes dés.");
  if (nextRollers(game)[0] !== uid) fail("Ce n'est pas ton tour de lancer : attends les managers précédents.");
  const pl = await getPlayers(game.id), byPlayer: Record<string, number[]> = {};
  for (const id of dc.need[uid].ids as string[]) byPlayer[id] = [d(6), d(6)];
  dc.rolls[uid] = { byPlayer };
  pushEvent(game, uid, `🎲 ${club} lance ses dés d'entraînement${auto ? " (auto)" : ""}`, Object.entries(byPlayer).map(([id, t]) => ({ label: `Entraînement : ${pl.find((x) => x.id === id)?.name ?? ""}`, dice: t.map((x) => ({ f: 6, v: x })) })));
  await addLog(game.id, `🎲 ${club} lance ses dés : ${Object.values(byPlayer).map((t) => `${t[0]}+${t[1]}`).join(" · ")}`, "phase");
  if (Object.keys(dc.need).every((u) => dc.rolls[u])) await resolvePhase(game);
  else await saveGame(game);
}

// ---------- Tirage de l'ordre ----------
const pendingRollers = (o: any): string[] => o.groups.filter((g: string[]) => g.length > 1).flat();
const clubOf = (gps: any[], uid: string) => gps.find((g) => g.user_id === uid)?.club_name ?? "?";

async function rollOrder(game: any, uid: string) {
  const o = game.state.order;
  if (game.phase !== "order") fail("Le tirage de l'ordre est terminé.");
  if (!pendingRollers(o).includes(uid)) fail("Tu n'as pas à lancer le dé maintenant.");
  if (o.rolls[uid] !== undefined) fail("Tu as déjà lancé ton dé.");
  const nextU = pendingRollers(o).find((x) => o.rolls[x] === undefined);
  if (nextU !== uid) fail("Ce n'est pas ton tour de lancer le dé : attends les managers précédents.");
  o.rolls[uid] = d(6);
  const val = o.rolls[uid];
  const gps = await getGps(game.id);
  pushEvent(game, uid, `🎲 ${clubOf(gps, uid)} lance le dé pour l'ordre`, [{ label: "Tirage de l'ordre", dice: [{ f: 6, v: val }] }]);
  await addLog(game.id, `🎲 ${clubOf(gps, uid)} lance le dé : ${o.rolls[uid]}`, "phase");
  if (pendingRollers(o).every((u) => o.rolls[u] !== undefined)) await resolveOrder(game, gps);
  else await saveGame(game);
  return val;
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
  await makePool(game);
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
  const used = new Set<string>(pl.map((p) => nameBase(p.name)));
  for (const g of gps) {
    let mine = pl.filter((p) => p.owner_id === g.user_id);
    for (const [pos, min] of Object.entries(MINS)) {
      while (mine.filter((p) => p.position === pos).length < min) {
        const surplus = mine.filter((p) => mine.filter((x) => x.position === p.position).length > MINS[p.position]).sort((a, b) => a.rating - b.rating)[0];
        if (!surplus) break;
        await must(admin.from(T.pl).update({ owner_id: null }).eq("id", surplus.id));
        mine = mine.filter((p) => p.id !== surplus.id);
        const card = { ...(await genCard(game, pos, used, rollRating(true))), owner_id: g.user_id };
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
  await must(admin.from(T.pl).update({ owner_id: cur, why: "Draft" }).eq("id", p.id));
  const gp = (await getGps(game.id)).find((g) => g.user_id === cur)!;
  await addLog(game.id, `Pool ${dr.pool + 1} · choix ${dr.pick + 1} : ${gp.club_name} prend ${p.name} (${p.position}, ${p.rating}).`, "draft");
  dr.pick += 1;
  if (dr.pick >= POOL_SIZE) {
    dr.pool += 1; dr.pick = 0;
    if (dr.pool >= n) { await saveGame(game); await endDraft(game); return; }
    await makePool(game);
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
  const used = new Set<string>((await getPlayers(game.id)).map((p) => nameBase(p.name)));
  const p = await genCard(game, position, used, rollRating(false));
  const now = Date.now();
  m.status = "auction";
  m.cur = { name: p.name, position, rating: p.rating, country_code: p.country_code ?? null, club: p.club ?? null, ratings: p.ratings ?? null, bid: 0, leader: null, bids: [], by: m.order[m.turn], pass: [], startedAt: now, endsAt: now + AUCTION_MS };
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
  const start = Math.ceil(value(m.cur.rating)); // mise de départ = valeur du joueur
  if (!m.cur.leader && amt < start) fail(`La mise de départ est la valeur du joueur : ${start} M€ minimum.`);
  if (amt <= m.cur.bid) fail(`Il faut dépasser l'offre actuelle (${m.cur.bid} M€).`);
  if (amt > Number(gp.budget)) fail("Ton budget ne permet pas cette offre.");
  if (m.cur.leader === uid) fail("Tu mènes déjà cette enchère.");
  if ((m.cur.pass ?? []).includes(uid)) fail("Tu as indiqué ne pas être intéressé par ce joueur.");
  const size = (await getPlayers(game.id)).filter((p) => p.owner_id === uid).length;
  if (size >= MAX_SQUAD) fail("Ton effectif est complet (22 joueurs).");
  m.cur.bid = amt; m.cur.leader = uid;
  m.cur.pass = (m.cur.pass ?? []).filter((u: string) => u !== uid);
  m.cur.bids.unshift({ uid, amount: amt });
  m.cur.bids = m.cur.bids.slice(0, 8);
  if (m.cur.endsAt - now <= EXTEND_MS) m.cur.endsAt = now + EXTEND_MS;
  await saveGame(game);
}
// « Pas intéressé » : si tous les managers (hors meneur) passent, l'enchère se termine aussitôt.
async function mercatoPass(game: any, uid: string) {
  const m = game.state.mercato;
  if (game.phase !== "deadline" || !m || m.status !== "auction") fail("Aucune enchère en cours.");
  if (Date.now() >= m.cur.endsAt) { await mercatoClose(game, false); return; }
  if (m.cur.leader === uid) fail("Tu mènes l'enchère : tu ne peux pas te désintéresser.");
  const pass: string[] = (m.cur.pass ??= []);
  if (!pass.includes(uid)) pass.push(uid);
  const gps = await getGps(game.id);
  if (gps.every((g) => g.user_id === m.cur.leader || pass.includes(g.user_id))) {
    await addLog(game.id, "Mercato : tout le monde est passé, l'enchère se termine.", "phase");
    await mercatoClose(game, true);
  } else await saveGame(game);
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
    const ins = await must(admin.from(T.pl).upsert({ id: pid, game_id: game.id, owner_id: w.user_id, why: `Mercato (${c.bid} M€)`, name: c.name, position: c.position, rating: c.rating, injured: 0, is_star: false, country_code: c.country_code ?? null, club: c.club ?? null, ratings: c.ratings ?? null }, { onConflict: "id", ignoreDuplicates: true }).select()) as any[];
    if (!ins.length) return;
    const fresh = (await getGps(game.id)).find((g) => g.user_id === c.leader)!;
    fresh.budget = Number(fresh.budget) - c.bid;
    await saveGp(fresh); await led(game, fresh, -c.bid, `Dernier jour du Mercato : ${c.name} (${c.rating})`);
    setMv(game, { id: pid, rating: c.rating }, c.bid);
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
    case "finance": {
      const st = game.state.finance?.stage;
      if (st && st !== "paid") fail("Les salaires ne sont pas encore réglés.");
      return {};
    }
    case "training": {
      const raw = payload?.ids ?? [];
      if (!Array.isArray(raw)) fail("Choix d'entraînement invalide.");
      const ids: string[] = [...new Set<string>(raw.map(String))]; // un même joueur ne peut être entraîné qu'une fois
      if (ids.length > 1 + g.lvl_training) fail(`Tu peux entraîner ${1 + g.lvl_training} joueur(s) au maximum.`);
      if (ids.some((i: string) => !mine.find((p) => p.id === i))) fail("Joueur inconnu.");
      const tc = ids.reduce((s: number, i: string) => s + Math.ceil((mine.find((p) => p.id === i)!.rating + 1) * 1.5), 0);
      if (tc > Number(g.budget)) fail("Fonds insuffisants pour cet entraînement.");
      return { ids };
    }
    case "scouting": {
      const rs = payload?.sign ?? [], rl = payload?.sell ?? [];
      if (!Array.isArray(rs) || !Array.isArray(rl)) fail("Choix de recrutement invalide.");
      const sign: string[] = [...new Set<string>(rs.map(String))], sell: string[] = [...new Set<string>(rl.map(String))]; // pas de doublon : un joueur ne se signe ni ne se vend deux fois
      const offers: any[] = game.state.offers?.[g.user_id] ?? [];
      if (sell.some((i: string) => !mine.find((p) => p.id === i))) fail("Joueur à vendre inconnu.");
      if (sell.some((i: string) => loanedIds(game).has(i))) fail("Un joueur prêté ne peut pas être vendu.");
      if (sell.some((i: string) => mine.find((p) => p.id === i)?.retiring)) fail("Un joueur qui joue sa dernière saison (retraité) ne peut en aucun cas être vendu, échangé ni prêté.");
      if (sign.some((i: string) => !offers.find((o) => o.id === i))) fail("Joueur proposé inconnu.");
      const spend = sign.reduce((s: number, i: string) => s + value(offers.find((o) => o.id === i)!.rating), 0);
      const gain = sell.reduce((s: number, i: string) => s + pv(mine.find((p) => p.id === i)!) / 2, 0);
      if (spend > Number(g.budget) + gain) fail("Fonds insuffisants pour ces recrutements.");
      if (mine.length - new Set(sell).size + new Set(sign).size > MAX_SQUAD) fail(`Effectif limité à ${MAX_SQUAD} joueurs : vends un joueur pour en recruter un autre.`);
      return { sign, sell };
    }
    case "academy": {
      const raw = payload?.slots ?? [];
      if (!Array.isArray(raw)) fail("Choix du centre de formation invalide.");
      const A = acadOf(g), loaned = loanedIds(game), exiled = exileIds(game), cands = new Map<string, any>((game.state.academy?.cands?.[g.user_id] ?? []).map((x: any) => [x.id, x]));
      const slots: (string | null)[] = A.places.map((_, i) => (raw[i] ? String(raw[i]) : null));
      const ids = slots.filter(Boolean) as string[];
      if (raw.length > A.places.length) fail(`Ton centre n'a que ${A.places.length} place(s).`);
      if (new Set(ids).size !== ids.length) fail("Un joueur ne peut occuper qu'une place.");
      const nowC = pl.filter((p) => p.ac === g.user_id), squad = pl.filter((p) => p.owner_id === g.user_id);
      for (const id of ids) {
        if (cands.has(id) || nowC.some((p) => p.id === id)) continue;
        const p = squad.find((x) => x.id === id) ?? fail("Joueur inconnu ou indisponible.");
        if (loaned.has(id)) fail("Un joueur prêté ne peut pas aller au centre de formation.");
        if (exiled.has(id) || p.banned || p.retiring) fail(`${p.name} ne peut pas aller au centre de formation.`);
        if (p.rating > ACAD_MAXR) fail(`${p.name} est trop fort pour le centre de formation (note ${ACAD_MAXR} maximum).`);
      }
      const left = squad.filter((p) => !ids.includes(p.id)).concat(nowC.filter((p) => !ids.includes(p.id)));
      if (left.length > MAX_SQUAD) fail(`Ton effectif ne peut pas dépasser ${MAX_SQUAD} joueurs : vends un joueur ou laisse-en un au centre.`);
      if (left.length < MIN_SQUAD || !left.some((p) => p.position === "GK")) fail(`Il doit te rester au moins ${MIN_SQUAD} joueurs dont un gardien.`);
      return { slots };
    }
    case "invest": {
      const build = [...new Set<string>((payload?.build ?? []).filter((b: string) => BUILDINGS[b]))];
      if (build.includes("academy") && !acadOn(game)) fail("Le Centre de formation n'est pas activé dans cette partie.");
      if (build.length > MAX_BUILDS) fail(`Tu ne peux améliorer que ${MAX_BUILDS} bâtiments par intersaison.`);
      if (build.includes("medical") && build.length > 1) fail("Le Coaching est exclusif : il bloque les autres améliorations.");
      if (game.state.coachOffers?.[g.user_id] && !build.includes("medical")) fail("Tu as choisi le Coaching : ce choix est définitif pour cette intersaison.");
      const bc = build.reduce((s: number, b: string) => s + (b === "medical" ? 0 : g[BUILDINGS[b]] >= 3 ? 0 : 5 + 15 * (g[BUILDINGS[b]] + 1)), 0);
      let coach: string | null = null, cc = 0;
      if (payload?.coach) {
        if (!build.includes("medical")) fail("Une carte Staff ne s'achète qu'avec l'amélioration du Coaching.");
        const card = (game.state.coachOffers?.[g.user_id] ?? []).find((c: Staff) => c.k === payload.coach) ?? fail("Carte Staff non proposée.");
        coach = card.k; cc = card.cost;
      }
      if (bc + cc > Number(g.budget)) fail("Fonds insuffisants : impossible d'être dans le rouge.");
      return { build, coach };
    }
    case "match": {
      const formation = payload?.formation;
      if (!FORMS[formation]) fail("Formation inconnue.");
      if (!TACTICS[payload?.tactic]) fail("Tactique inconnue.");
      buildLineup(mine, formation, payload.lineup); // lève une erreur si invalide
      const ids = [payload.lineup.gk, ...(payload.lineup.def || []), ...(payload.lineup.mid || []), ...(payload.lineup.att || [])];
      const captain = game.state.captains?.[g.user_id] ? (ids.includes(payload.captain) ? payload.captain : null) : null;
      return { formation, tactic: payload.tactic, lineup: payload.lineup, staff: [], captain };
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

// Pseudo unique du compte (3 à 20 caractères), utilisé dans les salons et les parties.
const PSEUDO_RE = /^[\p{L}\p{N}_.\-]{3,20}$/u;
async function myPseudo(uid: string): Promise<string | null> {
  const { data } = await admin.from(T.pr).select("display_name").eq("user_id", uid).maybeSingle();
  return data?.display_name ?? null;
}
const cleanRoom = (n: any) => String(n ?? "").replace(/\s+/g, " ").trim().slice(0, 30);

// ---------- Mode solo : managers IA ----------
// 3 managers pilotés par le moteur (comptes techniques sans connexion possible). Le niveau règle la part des règles réellement
// exploitées : à chaque décision, l'IA applique sa stratégie « intelligente » avec une probabilité de 25 % (Faible), 50 % (Moyen),
// 75 % (Fort) ou 100 % (Légendaire) ; sinon elle joue de façon basique (au hasard / au plus simple).
const BOTS = [
  { id: "b07a1e00-0000-4000-8000-000000000001", name: "Alexandre", club: "Football Champagne", color: "jaune" },
  { id: "b07a1e00-0000-4000-8000-000000000002", name: "Thomas", club: "Les Manchots Empereurs", color: "marine" },
  { id: "b07a1e00-0000-4000-8000-000000000003", name: "David", club: "Team OG", color: "rouge" },
];
const AI_LEVELS: Record<string, number> = { weak: 0.25, medium: 0.5, strong: 0.75, legend: 1 };
const AI_LABEL: Record<string, string> = { weak: "Faible", medium: "Moyen", strong: "Fort", legend: "Légendaire" };
const isBot = (id: string | null | undefined) => !!id && BOTS.some((b) => b.id === id);
const botUser = (id: string) => ({ id, email: `${id}@bots.fmut.invalid` });
const AI_TIER: Record<string, number> = { weak: 0, medium: 1, strong: 2, legend: 3 };
const useLv = (game: any, uid: string) => { game.__lv = game.settings?.aiLv?.[uid] ?? game.settings?.ai; }; // niveau du manager qui décide (aiLv : surcharge pour les tests)
// Le niveau de l'IA n'agit que sur les MATCHS (composition et jeu en direct, phase « match ») : partout ailleurs (draft, finances, entraînement, recrutement, mercato, prêts, enchères…) l'IA joue au niveau maximal, comme un humain très à l'aise.
const lvOf = (game: any) => (game.phase === "match" ? game.__lv ?? game.settings?.ai : "legend");
const aiP = (game: any) => AI_LEVELS[lvOf(game)] ?? 0.5;
const tier = (game: any) => AI_TIER[lvOf(game)] ?? 1; // 0 Faible · 1 Moyen · 2 Fort · 3 Légendaire
const sm = (game: any) => rnd(1000) < aiP(game) * 1000; // décision « intelligente » ?
const smKey = (game: any, key: string) => hashS(game.id + key) % 1000 < aiP(game) * 1000; // même décision à chaque évaluation
const BOT_MIN = 13; // effectif plancher des IA pour leurs échanges volontaires (garde de quoi composer un onze malgré les blessés)
const K_PT = 10; // M€ par point de composition (un point de note dans le onze ≈ l'écart de valeur entre deux notes voisines)
const BOT_MEM = new Map<string, any>();
const memOf = (key: string) => { let m = BOT_MEM.get(key); if (!m) { m = {}; BOT_MEM.set(key, m); if (BOT_MEM.size > 400) BOT_MEM.delete(BOT_MEM.keys().next().value as string); } return m; };

// Réordonne les joueurs de chaque ligne (échanges deux à deux) pour maximiser les liens du schéma ; modifie les tableaux en place
function arrangeXI(f: string, def: any[], mid: any[], att: any[], gk: any) {
  const pairs = lkPairs(f), nd = def.length, nm = mid.length, xi = [gk, ...def, ...mid, ...att], n = xi.length;
  const cc = xi.map(countryOfP), ck = xi.map(clubOfP);
  const lk = (a: number, b: number) => { const sc = cc[a] === cc[b], sk = ck[a] === ck[b]; return sc && sk ? 2 : sc || sk ? 1 : 0; };
  const val = () => { let s = 0; for (const [a, b] of pairs) s += lk(a, b); return s; };
  const swap = (i: number, j: number) => { [xi[i], xi[j]] = [xi[j], xi[i]]; [cc[i], cc[j]] = [cc[j], cc[i]]; [ck[i], ck[j]] = [ck[j], ck[i]]; };
  const ranges: [number, number][] = [[1, nd], [nd + 1, nd + nm], [nd + nm + 1, n - 1]];
  let cur = val();
  for (let pass = 0; pass < 3; pass++) {
    let imp = false;
    for (const [lo, hi] of ranges) for (let i = lo; i <= hi; i++) for (let j = i + 1; j <= hi; j++) { swap(i, j); const v = val(); if (v > cur) { cur = v; imp = true; } else swap(i, j); }
    if (!imp) break;
  }
  def.splice(0, nd, ...xi.slice(1, 1 + nd)); mid.splice(0, nm, ...xi.slice(1 + nd, 1 + nd + nm)); att.splice(0, att.length, ...xi.slice(1 + nd + nm));
}
// Meilleur onze d'un effectif (toutes formations) : somme des notes effectives + liens
function bestXI(roster: any[], only?: string): any {
  const ok = roster.filter((p) => p.injured <= 0);
  let best: any = null;
  for (const f of only ? [only] : Object.keys(FORMS)) {
    const [nd, nm, na] = FORMS[f], used = new Set<string>();
    const take = (line: string, n: number) => {
      // un seul gardien sur le terrain : les gardiens ne jouent à un poste de champ que si l'effectif ne laisse pas le choix
      const pool = ok.filter((p) => !used.has(p.id) && eff(p, line) > 0);
      const field = pool.filter((p) => p.position !== "GK");
      const c = (field.length >= n ? field : pool).sort((a, b) => eff(b, line) - eff(a, line) || b.rating - a.rating).slice(0, n);
      c.forEach((p) => used.add(p.id));
      return c;
    };
    const natGK = ok.filter((p) => p.position === "GK" || (p.ratings && p.ratings.GK > 0));
    const gk = natGK.length ? natGK.sort((a, b) => eff(b, "GK") - eff(a, "GK"))[0] : null;
    if (!gk) continue;
    used.add(gk.id);
    const att = take("ATT", na), mid = take("MID", nm), def = take("DEF", nd);
    if (att.length < na || mid.length < nm || def.length < nd) continue;
    arrangeXI(f, def, mid, att, gk); // mêmes joueurs, placés pour maximiser les liens (valeur stable pour les achats / échanges)
    const L = { gk, def, mid, att }, ids = [gk, ...def, ...mid, ...att].map((p: any) => p.id);
    const base = eff(gk, "GK") + def.reduce((s, p) => s + eff(p, "DEF"), 0) + mid.reduce((s, p) => s + eff(p, "MID"), 0) + att.reduce((s, p) => s + eff(p, "ATT"), 0);
    const links = pairLinks(f, L, ids).reduce((s, l) => s + l.v, 0);
    if (!best || base + links > best.score) best = { f, L, ids, base, links, score: base + links };
  }
  return best;
}
const xiScore = (roster: any[]) => bestXI(roster)?.score ?? 0;
// Valeur (M€) d'une transaction pour un manager : gain de composition + valeur du banc (35 %) + argent
// Équilibre de l'effectif par poste : cibles minimales (2 GK, 4 DEF, 4 MID, 3 ATT) et plafonds (3 GK, 8 DEF, 8 MID, 6 ATT). Une transaction ne doit pas l'aggraver.
const SQ_MIN: Record<string, number> = { GK: 2, DEF: 4, MID: 4, ATT: 3 }, SQ_MAX: Record<string, number> = { GK: 3, DEF: 8, MID: 8, ATT: 6 };
function sqBad(r: any[]) { let b = 0; for (const k of Object.keys(SQ_MIN)) { const n = r.filter((p) => p.position === k).length; b += Math.max(0, SQ_MIN[k] - n) + Math.max(0, n - SQ_MAX[k]); } return b; }
const balWorse = (roster: any[], out: string[], inn: any[]) => sqBad(roster.filter((p) => !out.includes(p.id)).concat(inn)) > sqBad(roster);
function dealGain(roster: any[], out: string[], inn: any[], money: number, smart: boolean) {
  const after = roster.filter((p) => !out.includes(p.id)).concat(inn);
  if (sqBad(after) > sqBad(roster)) return -1e9;
  if (after.length < BOT_MIN || after.length > MAX_SQUAD || !after.some((p) => p.position === "GK")) return -1e9;
  if (!smart) return inn.reduce((s, p) => s + pv(p), 0) - roster.filter((p) => out.includes(p.id)).reduce((s, p) => s + pv(p), 0) + money;
  const b0 = bestXI(roster), b1 = bestXI(after);
  if (!b1) return -1e9;
  const bench = (r: any[], b: any) => r.filter((p) => !(b?.ids ?? []).includes(p.id)).reduce((s, p) => s + pv(p), 0);
  return (b1.score - (b0?.score ?? 0)) * K_PT + 0.35 * (bench(after, b1) - bench(roster, b0)) + money;
}
const reserveOf = (pl: any[], uid: string, smart: boolean) => (smart ? r2(Math.max(5, wagesOf(pl, uid) * 0.35)) : 0);
const asCard = (c: any, uid: string) => ({ id: c.id ?? `card-${c.name}`, name: c.name, position: c.position, rating: c.rating, ratings: c.ratings ?? null, country_code: c.country_code ?? null, club: c.club ?? null, owner_id: uid, injured: 0 });

// ----- Draft -----
function botDraftPick(game: any, pl: any[], uid: string) {
  useLv(game, uid);
  const mine = pl.filter((p) => p.owner_id === uid), avail = pl.filter((x) => !x.owner_id && !x.is_star);
  const legal = avail.filter((c) => canTake(mine, c)), pool = legal.length ? legal : avail;
  if (!pool.length) return null;
  if (!sm(game)) return pickOne(pool);
  const target: Record<string, number> = { GK: 2, DEF: 5, MID: 5, ATT: 4 };
  const score = (c: any) => {
    const n = mine.filter((p) => p.position === c.position).length;
    let s = Math.pow(c.rating, 1.25);
    s += n < MINS[c.position] ? 2.5 : n < target[c.position] ? 1 : -1.5;
    const sameClub = mine.filter((p) => clubOfP(p) === clubOfP(c)).length, sameCountry = mine.filter((p) => countryOfP(p) === countryOfP(c)).length;
    s += tier(game) >= 3 ? Math.min(2.4, sameClub * 0.45 + sameCountry * 0.25) : Math.min(1.2, sameClub * 0.25 + sameCountry * 0.15); // Légendaire : les liens comptent beaucoup
    return s + (tier(game) >= 3 ? 0 : Math.random() * 0.3);
  };
  return [...pool].sort((a, b) => score(b) - score(a))[0];
}

// ----- Finances -----
function botForcedSell(game: any, pl: any[], g: any) {
  useLv(game, g.user_id);
  const uid = g.user_id, mine = pl.filter((p) => p.owner_id === uid), loaned = loanedIds(game), F = game.state.finance;
  const need = Math.max(0, wagesOf(pl, uid, F) - Number(F?.per?.[uid]?.before ?? 0));
  const b = bestXI(mine), xi = new Set<string>(b?.ids ?? []);
  const gks = mine.filter((p) => p.position === "GK").length;
  const free = mine.filter((p) => !loaned.has(p.id) && !p.retiring && !(p.position === "GK" && gks <= 1));
  const order = sm(game)
    ? [...free].sort((a, c) => (xi.has(a.id) ? 1 : 0) - (xi.has(c.id) ? 1 : 0) || value(a.rating) - value(c.rating)) // d'abord le banc, du moins cher au plus cher
    : [...free].sort((a, c) => a.rating - c.rating);
  const pick: string[] = [];
  let got = 0; const budget = Number(g.budget);
  for (const p of order) {
    if (pick.length >= 5 || mine.length - pick.length <= MIN_SQUAD) break;
    pick.push(p.id); got += value(p.rating) * 0.6;
    if (sm(game) && budget + got >= need + 2 && pick.length >= 1) break;
    if (!sm(game) && pick.length >= 2) break;
  }
  if (!pick.length && order[0]) pick.push(order[0].id);
  return pick;
}
function botMarketBuy(game: any, gp: any, pl: any[]) {
  useLv(game, gp.user_id);
  if (!sm(game)) return null;
  const F = game.state.finance, mine = pl.filter((p) => p.owner_id === gp.user_id), rsv = reserveOf(pl, gp.user_id, true);
  if (mine.length >= MAX_SQUAD) return null;
  let best: any = null, bg = 2;
  for (const l of F.listings as any[]) {
    if (l.seller === gp.user_id || Number(gp.budget) - l.price < rsv) continue;
    const g = dealGain(mine, [], [asCard({ ...l, id: l.pid }, gp.user_id)], -l.price, true);
    if (g > bg) { bg = g; best = l; }
  }
  return best;
}

// ----- Intersaison -----
function botTraining(game: any, g: any, pl: any[]) {
  useLv(game, g.user_id);
  const mine = pl.filter((p) => p.owner_id === g.user_id && p.rating < 10 && !p.banned), slots = 1 + g.lvl_training;
  const b = bestXI(mine), xi = new Set<string>(b?.ids ?? []);
  const budget = Number(g.budget), rsv = reserveOf(pl, g.user_id, sm(game));
  const ev = (p: any) => { // espérance de progression / coût
    let up = 0;
    for (let a = 1; a <= 6; a++) for (let c = 1; c <= 6; c++) { const t = a + c; up += t <= p.rating ? 0 : t <= 10 ? 1 : t === 11 ? -1 : 2; }
    return up / 36;
  };
  const cost = (p: any) => Math.ceil((p.rating + 1) * 1.5);
  if (!sm(game)) { const p = pickOne(mine); return p && cost(p) <= budget && rnd(2) ? [p.id] : []; }
  const ranked = mine.map((p) => ({ p, s: (ev(p) * (xi.has(p.id) ? 1.4 : 0.6) * 30) / cost(p) })).filter((x) => x.s > 0.5).sort((a, c) => c.s - a.s);
  const ids: string[] = []; let left = budget - rsv;
  for (const x of ranked) { if (ids.length >= slots) break; if (cost(x.p) <= left) { ids.push(x.p.id); left -= cost(x.p); } }
  return ids;
}
function botScoutPos(game: any, g: any, pl: any[]) {
  useLv(game, g.user_id);
  const mine = pl.filter((p) => p.owner_id === g.user_id);
  if (!sm(game)) return pickOne(["GK", "DEF", "MID", "ATT"]);
  const b = bestXI(mine);
  if (!b) return pickOne(["DEF", "MID", "ATT"]);
  const avgs: [string, number][] = [["GK", eff(b.L.gk, "GK")], ["DEF", avg(b.L.def.map((p: any) => eff(p, "DEF")))], ["MID", avg(b.L.mid.map((p: any) => eff(p, "MID")))], ["ATT", avg(b.L.att.map((p: any) => eff(p, "ATT")))]];
  avgs.sort((x, y) => x[1] - y[1]);
  return avgs[rnd(2)][0];
}
function botScoutDecision(game: any, g: any, pl: any[]) {
  useLv(game, g.user_id);
  const offers: any[] = game.state.offers?.[g.user_id] ?? [], mine = pl.filter((p) => p.owner_id === g.user_id), smart = sm(game);
  const rsv = reserveOf(pl, g.user_id, smart);
  let budget = Number(g.budget), roster = [...mine];
  const sign: string[] = [], sell: string[] = [];
  const ranked = offers.map((o) => ({ o, g: dealGain(roster, [], [asCard(o, g.user_id)], -value(o.rating), smart) })).sort((a, c) => c.g - a.g);
  for (const { o, g: gain } of ranked) {
    const cost = value(o.rating);
    if (smart ? gain < 3 : !(o.rating >= 7 && rnd(2))) continue;
    if (budget - cost < rsv) continue;
    if (roster.length >= MAX_SQUAD) {
      // libère une place : vend le joueur le moins utile
      const b = bestXI(roster), xi = new Set<string>(b?.ids ?? []);
      const cand = roster.filter((p) => !xi.has(p.id) && !loanedIds(game).has(p.id) && !p.retiring && p.position !== "GK").sort((a, c) => a.rating - c.rating)[0];
      if (!cand || cand.rating >= o.rating) continue;
      sell.push(cand.id); roster = roster.filter((p) => p.id !== cand.id); budget += pv(cand) / 2;
    }
    sign.push(o.id); roster.push(asCard(o, g.user_id)); budget -= cost;
  }
  while (mine.length - sell.length + sign.length > MAX_SQUAD && sign.length) sign.pop();
  return { sign, sell };
}
// IA : reprend les joueurs du centre dont la note dépasse le plafond (si elle a la place), y laisse ses moins bons joueurs hors du onze tant qu'il reste des places.
function botAcademy(game: any, g: any, pl: any[]) {
  const uid = g.user_id, A = acadOf(g), loaned = loanedIds(game);
  const nowC = pl.filter((p) => p.ac === uid), squad = pl.filter((p) => p.owner_id === uid);
  const slots: (string | null)[] = A.places.map(() => null);
  // les joueurs déjà au centre gardent leur place
  nowC.slice(0, slots.length).forEach((p, i) => (slots[i] = p.id));
  // places libres : meilleur jeune proposé, sinon un remplaçant de note ≤ 5 hors du onze
  const offered = [...(game.state.academy?.cands?.[uid] ?? [])].sort((a: any, b: any) => b.p.rating - a.p.rating);
  const xi = new Set<string>((bestXI(squad)?.ids ?? []) as string[]);
  const bench = squad.filter((p) => !xi.has(p.id) && p.rating <= ACAD_MAXR && !loaned.has(p.id) && !p.retiring && p.position !== "GK").sort((a, b) => a.rating - b.rating);
  let left = squad.length;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i]) continue;
    const o = offered.shift();
    if (o) { slots[i] = o.id; continue; }
    const b = bench.shift(); if (b && left - 1 >= BOT_MIN) { slots[i] = b.id; left--; }
  }
  return { slots };
}
function botInvest(game: any, g: any, pl: any[]) {
  useLv(game, g.user_id);
  const uid = g.user_id, budget = Number(g.budget), smart = sm(game), rsv = reserveOf(pl, uid, smart);
  const lvl: Record<string, number> = { stadium: g.lvl_stadium, training: g.lvl_training, scouting: g.lvl_scouting, academy: g.lvl_academy ?? 0 };
  const cost = (b: string) => (lvl[b] >= 3 ? Infinity : 5 + 15 * (lvl[b] + 1));
  if (!smart) {
    const opts = Object.keys(lvl).filter((b) => cost(b) <= budget);
    return { build: opts.length && rnd(3) ? [pickOne(opts)] : [], coaching: false };
  }
  if (!acadOn(game)) delete lvl.academy;
  const score: Record<string, number> = { stadium: lvl.stadium < 2 ? 3 : 1.2, training: lvl.training < 2 ? 2 : 0.8, scouting: lvl.scouting < 2 ? 1.5 : 0.6, ...(acadOn(game) ? { academy: lvl.academy < 1 ? 1.4 : 0.7 } : {}) };
  const order = Object.keys(score).filter((b) => cost(b) !== Infinity).sort((a, c) => score[c] - score[a] + (tier(game) >= 3 ? 0 : (Math.random() - 0.5) * 0.4));
  const build: string[] = []; let left = budget - rsv;
  for (const b of order) { if (build.length >= MAX_BUILDS) break; if (cost(b) <= left) { build.push(b); left -= cost(b); } }
  // Coaching (carte Staff) : exclusif, intéressant quand le stade est déjà bien amélioré et que le budget le permet
  const coaching = (!build.length && budget - rsv >= 20) || (g.lvl_stadium >= 2 && budget - rsv >= 45 && rnd(3) === 0);
  return { build: coaching ? ["medical"] : build, coaching };
}
function botCoachPick(game: any, g: any) {
  const offers: Staff[] = game.state.coachOffers?.[g.user_id] ?? [], budget = Number(g.budget);
  const val = (c: Staff) => Object.values(c.mods).reduce((s, x) => s + x, 0) + (c.reroll ?? 0) * 2 + (c.tie ? 2 : 0);
  return offers.filter((c) => c.cost <= budget).sort((a, c) => val(c) / c.cost - val(a) / a.cost)[0]?.k ?? null;
}

// ----- Mini-Mercato / Mercato : évaluation et propositions -----
function evalOffer(game: any, o: any, uid: string, gps: any[], pl: any[]) {
  useLv(game, uid);
  const A = gps.find((g) => g.user_id === o.from), B = gps.find((g) => g.user_id === uid);
  if (!A || !B) return { ok: false, why: "inconnu" };
  const smart = smKey(game, o.id), loaned = loanedIds(game);
  const rA = pl.filter((p) => p.owner_id === A.user_id), rB = pl.filter((p) => p.owner_id === uid);
  if ([...o.give.pids, ...o.want.pids].some((id: string) => loaned.has(id) || pl.find((p) => p.id === id)?.retiring)) return { ok: false, why: "prêt / dernière saison" };
  if (o.give.pids.some((id: string) => !rA.find((p) => p.id === id)) || o.want.pids.some((id: string) => !rB.find((p) => p.id === id))) return { ok: false, why: "obsolète" };
  const netA = r2(o.want.money - o.give.money);
  const rsv = reserveOf(pl, uid, smart);
  if (Number(A.budget) + netA < 0 || Number(B.budget) - netA < Math.max(0, rsv)) return { ok: false, why: "finances" };
  const gMe = dealGain(rB, o.want.pids, rA.filter((p) => o.give.pids.includes(p.id)), -netA, smart);
  const gThem = o.exile ? -1e9 : dealGain(rA, o.give.pids, rB.filter((p) => o.want.pids.includes(p.id)), netA, smart);
  // Accepte si c'est intéressant pour elle, mais refuse si l'autre y gagne davantage qu'elle (même si c'est très intéressant pour elle)
  const eager = o.want.pids.some((id: string) => exileIds(game).has(id)); // un de ses joueurs veut partir : elle cède plus facilement
  const ok = gMe >= (eager ? 0.5 : smart ? 1.5 : 1) && (eager || gMe >= gThem);
  return { ok, why: ok ? "ok" : gMe < 1 ? "pas intéressant" : "trop favorable à l'autre", gMe, gThem };
}
function botProposals(game: any, g: any, gps: any[], pl: any[], M: any, quota: number) {
  useLv(game, g.user_id);
  const uid = g.user_id, mine = pl.filter((p) => p.owner_id === uid), loaned = loanedIds(game), exiled = exileIds(game);
  const tradable = (p: any) => !loaned.has(p.id) && !exiled.has(p.id) && !p.retiring;
  const out: any[] = [], others = gps.filter((x) => x.user_id !== uid);
  const used = new Set<string>((M.offers as any[]).filter((o: any) => !o.exile).flatMap((o: any) => [...o.give.pids, ...o.want.pids]));
  const wantable = (p: any) => !loaned.has(p.id) && !p.retiring; // les joueurs « Veut partir » des autres managers sont des cibles prioritaires
  const budget = Number(g.budget);
  const refused = new Set<string>(((M.refused ?? []) as any[]).filter((r) => r.from === uid && !r.loan).flatMap((r) => r.pids));
  for (const id of refused) used.add(id);
  const smartAll = sm(game);
  if (smartAll) {
    const base = xiScore(mine), rsv = reserveOf(pl, uid, true);
    const cands: any[] = [];
    for (const o of others) for (const p of pl.filter((x) => x.owner_id === o.user_id && wantable(x) && x.injured <= 0 && !used.has(x.id))) {
      const g1 = xiScore(mine.concat([p])) - base, ex = exiled.has(p.id);
      if (g1 >= (ex ? 0.25 : 0.5)) cands.push({ p, owner: o, g1, eff: g1 * K_PT - pv(p) + (ex ? 8 + pv(p) * 0.35 : 0) });
    }
    cands.sort((a, c) => c.eff - a.eff);
    const tried = new Set<string>();
    for (const c of cands.slice(0, 6 + 4 * tier(game))) {
      if (out.length >= quota) break;
      if (tried.has(c.owner.user_id) && out.length) continue;
      const rO = pl.filter((x) => x.owner_id === c.owner.user_id);
      // si l'effectif est plein, on propose un échange avec le joueur le moins utile
      let give: string[] = [], offset = 0;
      if (mine.length >= MAX_SQUAD) {
        const xi = new Set<string>(bestXI(mine)?.ids ?? []);
        const s = mine.filter((p) => !xi.has(p.id) && tradable(p) && !used.has(p.id) && p.position !== "GK").sort((a, b) => a.rating - b.rating)[0];
        if (!s) continue;
        give = [s.id]; offset = pv(s);
      }
      for (const prem of [1, 1.1, 1.2, 1.35, 1.5]) {
        const price = Math.max(0, Math.ceil(pv(c.p) * prem - offset * 0.9));
        if (price > budget - rsv) break;
        const gm = dealGain(mine, give, [c.p], -price, true), gt = dealGain(rO, [c.p.id], mine.filter((x) => give.includes(x.id)), price, true);
        if (gm < 1.5) break;
        if (gt >= gm || prem === 1.5) {
          if (gt < gm * 0.8 && prem === 1.5) break;
          out.push({ to: c.owner.user_id, give: { pids: give, money: price }, want: { pids: [c.p.id], money: 0 } });
          tried.add(c.owner.user_id); used.add(c.p.id); give.forEach((x) => used.add(x));
          break;
        }
      }
    }
    // Vente à tous d'un joueur qui ne sert à rien à l'effectif : mieux vaut le céder à prix réduit que le garder ou le brader au club fantôme (50 % du prix de base)
    if (out.length < quota && (mine.length >= BOT_MIN + 3 || budget < rsv) && !(M.offers as any[]).some((o: any) => o.from === uid && !o.to)) {
      const xi = new Set<string>(bestXI(mine)?.ids ?? []), b0 = xiScore(mine);
      const c = mine.filter((p) => !xi.has(p.id) && tradable(p) && !used.has(p.id) && p.position !== "GK" && p.rating >= 3 && !balWorse(mine, [p.id], []))
        .map((p) => ({ p, loss: b0 - xiScore(mine.filter((x) => x.id !== p.id)) })).sort((a, b) => a.loss - b.loss || pv(b.p) - pv(a.p))[0];
      if (c) out.push({ to: null, give: { pids: [c.p.id], money: 0 }, want: { pids: [], money: Math.max(1, Math.ceil(pv(c.p) * (c.loss < 0.3 ? 0.6 : 1.1))) } });
    }
  } else {
    // Mode basique : une offre au prix de la carte pour un joueur pris au hasard (sans analyse du onze ni des finances)
    for (let i = 0; i < quota; i++) {
      const o = pickOne(others), pool = pl.filter((x) => x.owner_id === o.user_id && wantable(x) && !used.has(x.id) && x.rating >= 5), p = pickOne(pool.some((x) => exiled.has(x.id)) && rnd(100) < 70 ? pool.filter((x) => exiled.has(x.id)) : pool);
      if (!p || mine.length >= MAX_SQUAD || balWorse(mine, [], [p])) continue;
      const price = Math.ceil(pv(p) * 1.1);
      if (price > budget) continue;
      out.push({ to: o.user_id, give: { pids: [], money: price }, want: { pids: [p.id], money: 0 } }); used.add(p.id);
    }
  }
  return out;
}

// ----- Prêts -----
// Prêt. Mercato : pendant le prêt simple +2, option/obligation +1 ; en fin de saison simple +0 ; option +1 si levée, +2 si rendu ; obligation +2.
// Mini-Mercato : pendant le prêt +1 ; en fin de saison simple +0 ; option +0 si levée, +1 si rendu ; obligation +1.
const loanDuring = (kind: string, mini = false) => (kind === "none" && !mini ? 2 : 1);
const loanAtEnd = (kind: string, buy: boolean, mini = false) => (kind === "none" ? 0 : kind === "option" ? (buy ? (mini ? 0 : 1) : (mini ? 1 : 2)) : (mini ? 1 : 2));
const boosted = (p: any, b: number) => { const nr = Math.min(10, p.rating + b); return { ...p, rating: nr, ratings: p.ratings ? shiftRatings(p, nr, p.rating) : p.ratings }; }; // les postes secondaires suivent
// Valeur d'un prêt pour le propriétaire (gO) et pour l'emprunteur (gB), en M€. Le joueur gagne +bonus pendant le prêt et le propriétaire le retrouve avec +bonus.
function loanGains(p: any, kind: string, price: number, rO: any[], rB: any[], bonus: number, smart: boolean, mini = false) {
  const pb = boosted(p, bonus), vAfter = pv(boosted(p, bonus + loanAtEnd(kind, true, mini))), keep = rO.filter((x) => x.id !== p.id);
  const retBonus = pv(boosted(p, loanAtEnd(kind, false, mini))) - pv(p);
  if (!smart) { // basique : valeur de marché uniquement
    return { gB: kind === "oblig" ? vAfter - price : 2, gO: kind === "oblig" ? price - pv(p) : kind === "option" ? retBonus * 0.6 + 1 : retBonus };
  }
  const gB = (xiScore(rB.concat([pb])) - xiScore(rB)) * K_PT * 0.9 + (kind === "oblig" ? vAfter - price : kind === "option" ? 0.15 * Math.max(0, vAfter - price) : 0);
  const loss = (xiScore(rO) - xiScore(keep)) * K_PT;
  const gO = kind === "oblig" ? price - pv(p) - loss : kind === "option" ? 0.6 * retBonus + 0.4 * Math.max(0, price - pv(p)) - loss * 0.9 : retBonus - loss * 0.9;
  return { gB, gO };
}
function loanEval(game: any, r: any, uid: string, gps: any[], pl: any[]) {
  useLv(game, uid);
  const lend = r.from === r.owner, borrower = lend ? uid : r.from, owner = r.owner;
  if (borrower === owner) return { ok: false, why: "invalide" };
  const p = pl.find((x) => x.id === r.pid && x.owner_id === owner);
  if (!p || p.banned) return { ok: false, why: "obsolète" };
  if (loanedIds(game).has(p.id)) return { ok: false, why: "joueur indisponible" };
  const wantsOut = exileIds(game).has(p.id);
  if (wantsOut && r.kind === "none") return { ok: false, why: "prêt simple impossible" };
  if (loanCount(game, owner, "lend") >= MAX_LOANS || loanCount(game, borrower, "borrow") >= MAX_LOANS) return { ok: false, why: "quota de prêts atteint" };
  const rO = pl.filter((x) => x.owner_id === owner), rB = pl.filter((x) => x.owner_id === borrower), keep = rO.filter((x) => x.id !== p.id);
  if (keep.length < BOT_MIN || !keep.some((x) => x.position === "GK") || rB.length >= MAX_SQUAD) return { ok: false, why: "effectif" };
  const smart = smKey(game, r.id), bonus = loanDuring(r.kind, game.phase === "mini"), price = Number(r.price) || 0;
  if (uid === borrower ? balWorse(rB, [], [p]) : balWorse(rO, [p.id], [])) return { ok: false, why: "équilibre de l'effectif" };
  const Bg = gps.find((g) => g.user_id === borrower);
  if (uid === borrower && r.kind === "oblig" && Number(Bg.budget) - price < reserveOf(pl, uid, smart)) return { ok: false, why: "finances" };
  const { gB, gO } = loanGains(p, r.kind, price, rO, rB, bonus, smart, game.phase === "mini");
  const gMe = uid === borrower ? gB : gO, gThem = uid === borrower ? gO : gB;
  const eager = wantsOut; // le joueur veut partir : son club cède plus facilement, et un emprunteur se montre plus intéressé
  const ok = gMe >= (eager ? 0.5 : smart ? 1.5 : 1) && (eager || gMe >= gThem);
  return { ok, why: ok ? "ok" : gMe < 1 ? "pas intéressant" : "trop favorable à l'autre", gMe, gThem };
}
function botLoanProposals(game: any, g: any, gps: any[], pl: any[], quota: number) {
  useLv(game, g.user_id);
  const uid = g.user_id, mine = pl.filter((p) => p.owner_id === uid), bonus = game.phase === "mini" ? 1 : 2, out: any[] = [];
  const loaned = loanedIds(game), exiled = exileIds(game), reqs: any[] = game.state.loanReqs ?? [];
  const used = new Set<string>(reqs.filter((r) => r.from === uid).map((r) => r.pid).concat(((game.state.mini?.refused ?? []) as any[]).filter((r) => r.from === uid && r.loan).flatMap((r) => r.pids)));
  const ok = (p: any) => !loaned.has(p.id) && !p.banned && !p.retiring && !used.has(p.id);
  const kinds = (v: number, ex = false): [string, number][] => [...(ex ? [] : [["none", 0] as [string, number]]), ["option", Math.ceil(v * 1.3)], ["oblig", Math.ceil(v * 1.15)], ["oblig", Math.ceil(v * 1.4)]]; // « Veut partir » : jamais de prêt simple
  const rsv = reserveOf(pl, uid, true);
  const tryDeal = (p: any, rO: any[], rB: any[], lend: boolean) => {
    for (const [kind, price] of kinds(pv(boosted(p, 1)), exiled.has(p.id))) {
      if (!lend && kind === "oblig" && Number(g.budget) - price < rsv) continue;
      if (lend ? balWorse(rO, [p.id], []) : balWorse(rB, [], [p])) return null;
      const { gB, gO } = loanGains(p, kind, price, rO, rB, loanDuring(kind, game.phase === "mini"), true, game.phase === "mini"), gMe = lend ? gO : gB, gThem = lend ? gB : gO;
      if (gMe >= 1.5 && gThem >= gMe) return { kind, price };
    }
    return null;
  };
  const others = gps.filter((x) => x.user_id !== uid);
  // 1. Emprunter un joueur qui améliore le onze
  const base = xiScore(mine), cands: any[] = [];
  if (mine.length < MAX_SQUAD && loanCount(game, uid, "borrow") < MAX_LOANS) for (const o of others) {
    if (loanCount(game, o.user_id, "lend") >= MAX_LOANS) continue;
    const rO = pl.filter((x) => x.owner_id === o.user_id);
    if (rO.length <= BOT_MIN) continue;
    for (const p of rO.filter(ok)) { const ex = exiled.has(p.id), d = xiScore(mine.concat([boosted(p, bonus)])) - base; if (d >= (ex ? 0.4 : 0.8)) cands.push({ p, rO, d: ex ? d + 1 : d }); }
  }
  cands.sort((a, b) => b.d - a.d);
  for (const c of cands.slice(0, 8)) {
    if (out.length >= quota) break;
    const deal = tryDeal(c.p, c.rO, mine, false);
    if (deal) { out.push({ action: "loan_request", dir: "borrow", pid: c.p.id, kind: deal.kind, price: deal.price }); used.add(c.p.id); }
  }
  // 2. Prêter un joueur du banc à un manager qui en profite
  if (out.length < quota && mine.length > BOT_MIN + 1 && loanCount(game, uid, "lend") < MAX_LOANS) {
    const xi = new Set<string>(bestXI(mine)?.ids ?? []);
    for (const p of mine.filter((x) => ok(x) && !xi.has(x.id) && x.rating >= 4 && x.position !== "GK").sort((a, b) => b.rating - a.rating).slice(0, 4)) {
      if (out.length >= quota) break;
      let best: any = null;
      for (const o of others) {
        const rB = pl.filter((x) => x.owner_id === o.user_id);
        if (rB.length >= MAX_SQUAD || loanCount(game, o.user_id, "borrow") >= MAX_LOANS) continue;
        const deal = tryDeal(p, mine, rB, true);
        const gain = xiScore(rB.concat([boosted(p, bonus)])) - xiScore(rB);
        if (deal && gain > (best?.gain ?? 0.5)) best = { o, deal, gain };
      }
      if (best) { out.push({ action: "loan_request", dir: "lend", to: best.o.user_id, pid: p.id, kind: best.deal.kind, price: best.deal.price }); used.add(p.id); }
      else if (tier(game) >= 2 && !exiled.has(p.id) && !reqs.some((r: any) => r.from === uid && r.owner === uid && !r.to)) { out.push({ action: "loan_request", dir: "lend", pid: p.id, kind: "none", price: 0 }); used.add(p.id); } // offre de prêt ouverte à tous
    }
  }
  return out;
}
// Réponse d'un bot à une demande d'information : plus petit prix de vente qu'il accepterait, formules de prêt acceptables, sinon invendable.
function botInfoAnswer(game: any, uid: string, r: any, gps: any[], pl: any[]) {
  useLv(game, uid);
  const gpsF = gps.map((g) => (g.user_id === r.from ? { ...g, budget: 1e6 } : g));
  const p = pl.find((x) => x.id === r.pid && x.owner_id === uid);
  if (!p || p.banned || p.retiring || loanedIds(game).has(p.id) || exileIds(game).has(p.id)) return { unsellable: true };
  const v = pv(p), step = Math.max(1, Math.ceil(v * 0.1));
  let sale: number | null = null;
  for (let m = Math.max(1, Math.ceil(v * 0.8)); m <= Math.ceil(v * 3); m += step) {
    const o = { id: `info:${r.id}`, from: r.from, to: uid, give: { pids: [], money: m }, want: { pids: [p.id], money: 0 }, at: 0 };
    if (evalOffer(game, o, uid, gpsF, pl).ok) { sale = m; break; }
  }
  const vb = pv(boosted(p, game.phase === "mini" ? 1 : 2));
  const loan = (kind: string, prices: number[]) => { for (const f of prices) { const price = kind === "none" ? 0 : Math.max(1, Math.ceil(vb * f)); if (loanEval(game, { id: `info:${r.id}:${kind}`, from: r.from, owner: uid, to: uid, pid: p.id, kind, price, at: 0 }, uid, gpsF, pl).ok) return price; } return null; };
  const none = loan("none", [0]) !== null, option = loan("option", [1, 1.2, 1.5, 2]), oblig = loan("oblig", [1, 1.2, 1.5, 2]);
  if (sale == null && !none && option == null && oblig == null) return { unsellable: true };
  return { sale, none, option, oblig };
}
function botMiniPlan(game: any, gps: any[], pl: any[], humansReady: boolean): any[] {
  const M = game.state.mini, acts: any[] = [];
  if (!M) return acts;
  for (const g of gps.filter((x) => isBot(x.user_id))) {
    const uid = g.user_id, key = `${game.id}:${game.season}:${game.phase}:${game.round}:${uid}`, mem = memOf(key);
    useLv(game, uid);
    // Demandes d'information : le bot répond tout de suite (réponse indicative)
    for (const r of (game.state.infoReqs ?? []) as any[]) if (r.to === uid && !r.ans) acts.push({ bot: uid, bodies: [{ action: "info_answer", id: r.id, ...botInfoAnswer(game, uid, r, gps, pl) }] });
    // Cadence : toutes les ~2 minutes (réglable via settings.aiCycleMs, 0 = en continu), l'IA consulte le marché, répond aux offres/prêts et en poste de nouveaux.
    // Elle enchaîne ses actions tant qu'elle en trouve, puis se rendort jusqu'au prochain cycle. Quand les humains ont fini, elle ne se fait plus attendre.
    const cyc = Number(game.settings?.aiCycleMs ?? 120000), now = Date.now(), wait = cyc > 0 && !humansReady;
    if (wait && mem.next && now < mem.next) continue;
    if (cyc > 0 && mem.next && !mem.open) { mem.open = true; mem.n = (mem.n ?? 0) + 1; const calm = mem.n % 3 !== 0; mem.proposed = calm; mem.loans = calm; } // nouvelles propositions seulement 1 cycle sur 3 (calme)
    const sleep = () => { if (wait) { mem.next = now + Math.round(cyc * (0.8 + 0.4 * Math.random())); mem.open = false; } };
    // 1. répondre aux offres (dirigées vers elle ou ouvertes à tous)
    let acted = false;
    for (const o of M.offers as any[]) {
      if (o.from === uid || (o.to && o.to !== uid)) continue;
      const ev = evalOffer(game, o, uid, gps, pl);
      if (ev.ok) { acts.push({ bot: uid, bodies: [{ action: "mini_accept", offerId: o.id }] }); acted = true; break; }
      if (o.to === uid && !o.exile) { acts.push({ bot: uid, bodies: [{ action: "mini_cancel", offerId: o.id }], note: `${g.club_name} refuse l'offre de ${clubOf(gps, o.from)} (${ev.why}).` }); acted = true; break; }
    }
    if (!acted) for (const r of (game.state.loanReqs ?? []) as any[]) {
      if (r.from === uid) continue;
      const lend = r.from === r.owner;
      if (lend ? (r.to && r.to !== uid) : r.owner !== uid) continue;
      const ev = loanEval(game, r, uid, gps, pl);
      if (ev.ok) { acts.push({ bot: uid, bodies: [{ action: "loan_accept", id: r.id }] }); acted = true; break; }
      if (r.to === uid) { acts.push({ bot: uid, bodies: [{ action: "loan_cancel", id: r.id }], note: `${g.club_name} refuse la demande de prêt de ${clubOf(gps, r.from)} (${ev.why}).` }); acted = true; break; }
    }
    if (acted) continue;
    if (g.ready) { sleep(); continue; }
    // 2. coup de pouce (dernier du classement)
    const help: any[] = M.help?.by?.[uid] ?? [];
    if (help.length && sm(game)) {
      const mine = pl.filter((p) => p.owner_id === uid), rsv = reserveOf(pl, uid, true);
      const c = help.find((x) => Number(g.budget) - x.price >= rsv && mine.length < MAX_SQUAD && dealGain(mine, [], [asCard(x, uid)], -x.price, true) >= 2);
      if (c) { acts.push({ bot: uid, bodies: [{ action: "mini_buy_free", id: c.id }] }); continue; }
    }
    // 3. propositions (une seule fois par phase)
    if (!mem.proposed) {
      mem.proposed = true;
      const p = aiP(game), nEx = (M.offers as any[]).filter((o: any) => o.exile && o.from !== uid).length, exBonus = nEx ? 1 + (nEx > 2 ? 1 : 0) : 0; // des joueurs « Veut partir » chez les autres : plus d'offres
      const quota = Math.min(cyc > 0 ? 1 + (exBonus ? 1 : 0) : 9, Math.max(0, Math.round(4 * p) - (rnd(100) < 40 ? 1 : 0)) + exBonus - (M.offers as any[]).filter((o: any) => o.from === uid && !o.exile).length);
      const props = quota > 0 ? botProposals(game, g, gps, pl, M, quota) : [];
      const pend = (u: string) => (M.offers as any[]).filter((o: any) => o.to === u && isBot(o.from)).length + ((game.state.loanReqs ?? []) as any[]).filter((r: any) => r.to === u && isBot(r.from)).length;
      const okProps = props.filter((x: any) => !x.to || isBot(x.to) || pend(x.to) < 2);
      if (okProps.length) { acts.push({ bot: uid, bodies: okProps.map((x) => ({ action: "mini_offer", ...x })) }); continue; }
    }
    if (!mem.loans) {
      mem.loans = true;
      const q = Math.min(cyc > 0 ? 1 : 9, [1, 1, 2, 3][tier(game)] - Math.max(loanCount(game, uid, "lend"), loanCount(game, uid, "borrow")));
      const props = q > 0 && sm(game) ? botLoanProposals(game, g, gps, pl, q) : [];
      const pendL = (u: string) => (M.offers as any[]).filter((o: any) => o.to === u && isBot(o.from)).length + ((game.state.loanReqs ?? []) as any[]).filter((r: any) => r.to === u && isBot(r.from)).length;
      const okL = props.filter((x: any) => !x.to || isBot(x.to) || x.dir === "borrow" && isBot(pl.find((p: any) => p.id === x.pid)?.owner_id) || x.dir === "borrow" && pendL(pl.find((p: any) => p.id === x.pid)?.owner_id) < 2 || x.dir === "lend" && pendL(x.to) < 2);
      if (okL.length) { acts.push({ bot: uid, bodies: okL }); continue; }
    }
    // 4. trésorerie : vend au club fantôme si le budget est sous la réserve (stratégie avancée)
    const rsv = reserveOf(pl, uid, true);
    if (!mem.sold && sm(game) && Number(g.budget) < rsv && game.phase === "mercato") {
      mem.sold = true;
      const mine = pl.filter((p) => p.owner_id === uid), xi = new Set<string>(bestXI(mine)?.ids ?? []);
      const s = mine.filter((p) => !xi.has(p.id) && !loanedIds(game).has(p.id) && !p.retiring && p.position !== "GK").sort((a, b) => a.rating - b.rating)[0];
      if (s && mine.length > BOT_MIN) { acts.push({ bot: uid, bodies: [{ action: "mini_sell", pids: [s.id] }] }); continue; }
    }
    // 5. terminé : seulement quand les humains ont fini (pour pouvoir répondre à leurs dernières offres)
    sleep();
    if (humansReady) acts.push({ bot: uid, bodies: [{ action: "mini_done" }] });
  }
  return acts;
}

// ----- Dernier jour du mercato : enchères -----
function botMaxBid(game: any, g: any, pl: any[], c: any) {
  useLv(game, g.user_id);
  const mine = pl.filter((p) => p.owner_id === g.user_id), card = asCard(c, g.user_id);
  if (mine.length >= MAX_SQUAD) return 0;
  const budget = Number(g.budget);
  if (!sm(game)) return c.rating >= 6 && budget > value(c.rating) ? Math.floor(value(c.rating) * 0.9) : 0;
  const rsv = reserveOf(pl, g.user_id, true);
  const gain = dealGain(mine, [], [card], 0, true);
  const worth = Math.max(0, gain) + value(c.rating) * (mine.length < 15 ? 0.7 : 0.4) * 0.35 * 2;
  const cap = budget - rsv;
  return Math.max(0, Math.min(cap, Math.floor(worth * (0.75 + 0.25 * aiP(game)))));
}
function botAuctionPos(game: any, g: any, pl: any[]) { return botScoutPos(game, g, pl); }
function botAuctionPlan(game: any, gps: any[], pl: any[]): any[] {
  const m = game.state.mercato, acts: any[] = [];
  if (!m) return acts;
  const bots = gps.filter((x) => isBot(x.user_id));
  if (m.status === "choose") {
    const cur = m.order[m.turn], g = bots.find((x) => x.user_id === cur);
    if (g) acts.push({ bot: cur, bodies: [{ action: "mercato_pick", position: botAuctionPos(game, g, pl) }] });
    return acts;
  }
  if (m.status !== "auction" || !m.cur) return acts;
  const c = m.cur;
  // Tout le monde (hors meneur) a déjà passé : un « pas intéressé » d'une IA déclenche la clôture immédiate
  if (c.leader && gps.every((x) => x.user_id === c.leader || (c.pass ?? []).includes(x.user_id))) {
    const bp = bots.find((x) => x.user_id !== c.leader);
    if (bp) { acts.push({ bot: bp.user_id, bodies: [{ action: "mercato_pass" }] }); return acts; }
  }
  if (Date.now() >= c.endsAt) { if (bots[0]) acts.push({ bot: bots[0].user_id, bodies: [{ action: "mercato_close" }] }); return acts; }
  for (const g of bots) {
    const uid = g.user_id;
    if (c.leader === uid || (c.pass ?? []).includes(uid)) continue;
    const min = c.leader ? c.bid + Math.max(1, Math.round(c.bid * 0.08)) : Math.ceil(value(c.rating));
    const max = botMaxBid(game, g, pl, c);
    if (min <= max && min <= Number(g.budget) && rnd(100) < 85) acts.push({ bot: uid, bodies: [{ action: "mercato_bid", amount: min }] });
    else if (min > max) acts.push({ bot: uid, bodies: [{ action: "mercato_pass" }] });
  }
  return acts;
}

// ----- Match -----
function botLineup(game: any, g: any, pl: any[], oppUid: string | null) {
  useLv(game, g.user_id);
  const roster = pl.filter((p) => p.owner_id === g.user_id), smart = sm(game);
  const ok = roster.filter((p) => p.injured <= 0);
  const wl = tier(game) >= 3 ? 1.4 : tier(game) >= 2 ? 1 : 0; // poids des liens dans le choix du onze
  let best = smart ? (wl ? bestXILinks(roster, wl) ?? bestXI(roster) : bestXI(roster)) : bestXI(roster, ["4-4-2", "4-3-3", "3-5-2", "4-5-1"][rnd(4)]) ?? bestXI(roster);
  let formation = best?.f, lineup: any;
  if (best) lineup = { gk: best.L.gk.id, def: best.L.def.map((p: any) => p.id), mid: best.L.mid.map((p: any) => p.id), att: best.L.att.map((p: any) => p.id) };
  else { formation = "4-4-2"; lineup = idsOfLineup(buildLineup(ok, formation)); best = null; }
  // tactique : compare les milieux et la défense / l'attaque adverse
  let tactic = pickOne(Object.keys(TACTICS));
  if (smart) {
    tactic = "balance";
    const oppRoster = oppUid ? pl.filter((p) => p.owner_id === oppUid) : [], ob = oppUid ? bestXI(oppRoster) : null;
    if (best && ob) {
      const mine = powers(best.L), theirs = powers(ob.L), dm = mine.mid - theirs.mid;
      if (Math.abs(dm) <= 2) tactic = "control";
      else if (dm > 2) tactic = mine.att > theirs.def ? "attack" : "balance";
      else tactic = theirs.att > mine.def ? "defend" : "balance";
    }
  }
  const starters = [lineup.gk, ...lineup.def, ...lineup.mid, ...lineup.att].map((id: string) => ok.find((p) => p.id === id)).filter(Boolean) as any[];
  let captain = [...starters].sort((a, b) => b.rating - a.rating)[0]?.id ?? null;
  if (smart && wl && best) {
    // Brassard : de préférence un milieu (il compte dans le duel des milieux et dans une confrontation) bien relié à ses voisins
    const xi: any[] = [best.L.gk, ...best.L.def, ...best.L.mid, ...best.L.att], pr = lkPairs(best.f), mids = new Set<string>(best.L.mid.map((p: any) => p.id));
    const sc = (p: any, i: number) => (mids.has(p.id) ? 2 : 0) + 0.5 * p.rating + pr.reduce((s, [a, b]) => s + (a === i || b === i ? lkVal(xi[a], xi[b]) : 0), 0);
    captain = xi.map((p, i) => ({ id: p.id, v: i === 0 ? -9 : sc(p, i) })).sort((a, b) => b.v - a.v)[0]?.id ?? captain;
  }
  return { formation, tactic, lineup, captain };
}
const subsOf = <A>(arr: A[], kmin: number, kmax: number): A[][] => {
  const res: A[][] = [];
  const rec = (start: number, cur: A[]) => { if (cur.length >= kmin) res.push([...cur]); if (cur.length >= kmax) return; for (let i = start; i < arr.length; i++) { cur.push(arr[i]); rec(i + 1, cur); cur.pop(); } };
  rec(0, []);
  return res;
};
// ----- Liens : composition et jeu en direct des IA (Fort : poids 1, Légendaire : poids 1,4) -----
// Les liens (même pays / même club entre deux joueurs voisins du schéma) s'ajoutent au total d'une attaque ou d'une défense
// quand les deux joueurs sont engagés ensemble : une IA qui les ignore perd des points à chaque confrontation.
const LK_ORDER = (f: string) => { const [nd, nm, na] = FORMS[f]; return ["G", ...Array.from({ length: nd }, (_, i) => "D" + (i + 1)), ...Array.from({ length: nm }, (_, i) => "M" + (i + 1)), ...Array.from({ length: na }, (_, i) => "A" + (i + 1))]; };
const LK_PAIRS = new Map<string, [number, number][]>();
const lkPairs = (f: string) => {
  let r = LK_PAIRS.get(f);
  if (!r) { const names = LK_ORDER(f), ix = new Map(names.map((n, i) => [n, i] as [string, number])); r = (FLINKS[f] || "").split(",").filter(Boolean).map((s) => s.split("-")).filter(([a, b]) => ix.has(a) && ix.has(b)).map(([a, b]) => [ix.get(a)!, ix.get(b)!] as [number, number]); LK_PAIRS.set(f, r); }
  return r;
};
const lkVal = (a: any, b: any) => { const sc = countryOfP(a) === countryOfP(b), sk = clubOfP(a) === clubOfP(b); return sc && sk ? 2 : sc || sk ? 1 : 0; };
const isGkP = (p: any) => p.position === "GK" || (p.ratings?.GK ?? 0) > 0;
// Meilleur onze « liens compris » : part du meilleur onze par poste, puis améliore par échanges de postes et remplacements tant que (notes + liens) augmente
function bestXILinks(roster: any[], wl: number) {
  const ok = roster.filter((p) => p.injured <= 0);
  if (!ok.some(isGkP) || ok.filter((p) => p.position !== "GK").length < 10) return null;
  let best: any = null;
  for (const f of Object.keys(FORMS)) {
    const [nd, nm, na] = FORMS[f], pairs = lkPairs(f), lines = ["GK", ...Array(nd).fill("DEF"), ...Array(nm).fill("MID"), ...Array(na).fill("ATT")];
    const fits = (p: any, i: number) => (i === 0 ? isGkP(p) : p.position !== "GK" && eff(p, lines[i]) > 0);
    const seed = bestXI(roster, f); if (!seed) continue;
    const xi: any[] = [seed.L.gk, ...seed.L.def, ...seed.L.mid, ...seed.L.att];
    if (xi.some((p, i) => !fits(p, i))) continue;
    const val = () => { let v = 0, lk = 0; for (let i = 0; i < 11; i++) v += eff(xi[i], lines[i]); for (const [a, b] of pairs) lk += lkVal(xi[a], xi[b]) * (a === 0 || b === 0 ? 0.5 : 1); return { v: v + wl * lk, base: v, lk }; };
    let cur = val();
    for (let pass = 0; pass < 8; pass++) {
      let improved = false;
      for (let i = 0; i < 11; i++) {
        const inXI = new Set(xi.map((p) => p.id));
        for (const b of ok) {
          if (inXI.has(b.id) || !fits(b, i)) continue;
          const old = xi[i]; xi[i] = b; const n = val();
          if (n.v > cur.v + 1e-9) { cur = n; improved = true; inXI.delete(old.id); inXI.add(b.id); } else xi[i] = old;
        }
        for (let j = i + 1; j < 11; j++) {
          if (!fits(xi[j], i) || !fits(xi[i], j)) continue;
          [xi[i], xi[j]] = [xi[j], xi[i]]; const n = val();
          if (n.v > cur.v + 1e-9) { cur = n; improved = true; } else [xi[i], xi[j]] = [xi[j], xi[i]];
        }
      }
      if (!improved) break;
    }
    if (!best || cur.v > best.score) best = { f, L: { gk: xi[0], def: xi.slice(1, 1 + nd), mid: xi.slice(1 + nd, 1 + nd + nm), att: xi.slice(1 + nd + nm) }, ids: xi.map((p) => p.id), base: cur.base, links: cur.lk, score: cur.v };
  }
  return best;
}
// Valeur d'un ensemble de joueurs engagés : notes effectives + liens entre eux
function setVal(formation: string, L: any, line: Record<string, string>, ids: string[]) {
  const by = new Map<string, any>([L.gk, ...L.def, ...L.mid, ...L.att].map((p: any) => [p.id, p]));
  return ids.reduce((s, id) => s + eff(by.get(id), line[id]), 0) + pairLinks(formation, L, ids).reduce((s, l) => s + l.v, 0);
}
// Meilleur ensemble (1 à 3 joueurs encore disponibles) pour attaquer ou défendre, liens compris
function freshBest(S: any, byId: Map<string, any>, role: "att" | "def", lineup: any = S.lineup) {
  const L = { gk: byId.get(lineup.gk), def: lineup.def.map((id: string) => byId.get(id)), mid: lineup.mid.map((id: string) => byId.get(id)), att: lineup.att.map((id: string) => byId.get(id)) };
  if (!L.gk || [...L.def, ...L.mid, ...L.att].some((p: any) => !p)) return 0;
  const line: Record<string, string> = { [L.gk.id]: "GK" };
  L.def.forEach((p: any) => (line[p.id] = "DEF")); L.mid.forEach((p: any) => (line[p.id] = "MID")); L.att.forEach((p: any) => (line[p.id] = "ATT"));
  const ids = (role === "att" ? [...L.mid, ...L.att] : [L.gk, ...L.def, ...L.mid]).map((p: any) => p.id).filter((id: string) => !S.spent.includes(id) && !S.out?.[id]);
  ids.sort((a: string, b: string) => eff(byId.get(b), line[b]) - eff(byId.get(a), line[a]));
  let best = 0;
  for (const set of subsOf(ids.slice(0, 7), 1, 3)) best = Math.max(best, setVal(S.formation, L, line, set));
  return best;
}
// Choix d'engagement (attaque ou défense) de l'IA : l'ensemble le moins coûteux qui gagne ; sinon on économise ses joueurs
function botChoose(game: any, P: any, uid: string, role: "att" | "def", pl: any[], smart: boolean): { ids: string[]; card: string | null; w?: boolean } {
  const S = P.side[uid], opp = otherId(P, uid), elg = elig(P, uid, role);
  if (!elg.length) return { ids: [], card: null };
  const auto = () => ({ ids: autoPick(game, P, uid, role, pl, role === "def" ? P.cur.atk.total : undefined), card: null as string | null });
  if (!smart) return auto();
  const byId = new Map<string, any>(rosterOf(P, uid, pl).map((p: any) => [p.id, p]));
  const rating = (id: string) => byId.get(id)?.rating ?? 5;
  const pool = [...elg].sort((a, b) => rating(b) - rating(a)).slice(0, tier(game) >= 3 ? 8 : 6);
  const atk = role === "def" ? P.cur.atk : null;
  const kmin = role === "def" ? Math.min(Math.max(1, (atk?.ids?.length ?? 1) - 1), elg.length) : 1;
  const sets = subsOf(pool, Math.min(kmin, pool.length), Math.min(MAX_ENGAGE, pool.length));
  const cost = (set: string[]) => set.reduce((s, id) => s + Math.pow(rating(id), 1.6), 0);
  const ev = (set: string[]) => { try { return engage(game, P, uid, set, role, pl); } catch { return null; } };
  // seuil à battre
  let need = -1;
  if (role === "def") need = atk.total;
  else {
    const O = P.side[opp], od = [...elig(P, opp, "def")];
    const oroster = new Map<string, any>(rosterOf(P, opp, pl).map((p: any) => [p.id, p]));
    const top = od.sort((a, b) => (oroster.get(b)?.rating ?? 0) - (oroster.get(a)?.rating ?? 0)).slice(0, 5);
    let m = 0;
    for (const set of subsOf(top, 1, MAX_ENGAGE)) { const e = (() => { try { return engage(game, P, opp, set, "def", pl); } catch { return null; } })(); if (e) m = Math.max(m, e.total); }
    need = m + (O.playing ? 1 : 0);
  }
  const wins = (e: any) => (role === "def" ? !(atk.total > e.total || (atk.total === e.total && atk.tie)) : e.total > need || (e.total === need && e.tie));
  const best = (cands: string[][]) => {
    const good = cands.map((s) => ({ s, e: ev(s) })).filter((x) => x.e && wins(x.e));
    return good.sort((a, b) => cost(a.s) - cost(b.s))[0]?.s ?? null;
  };
  let pick = best(sets);
  if (pick) return { ids: pick, card: S.playing?.k ?? null, w: true };
  // essaie avec une carte Staff
  for (const c of (tier(game) >= 1 ? [...S.staff] : []).filter((x: Staff) => x.k !== "var").sort((a: Staff, b: Staff) => a.cost - b.cost)) {
    const prev = S.playing; S.playing = c;
    pick = best(sets);
    S.playing = prev;
    if (pick) return { ids: pick, card: c.k, w: true };
  }
  if (role === "def") return auto(); // attaque trop forte : on sacrifie les plus faibles
  // attaque impossible à passer à coup sûr : on met la pression avec des joueurs peu coûteux
  const ranked = sets.map((s) => ({ s, e: ev(s) })).filter((x) => x.e && (x.e as any).total >= need * 0.85).sort((a, b) => cost(a.s) - cost(b.s));
  return { ids: ranked[0]?.s ?? autoPick(game, P, uid, role, pl), card: null };
}
function botLivePlan(game: any, pl: any[]): any[] {
  const acts: any[] = [], pairs = game.state.live?.pairs ?? [];
  // Partie solo : le match entre deux IA avance au rythme du match de l'humain (jamais plus loin que lui)
  const prog = (P: any) => P.turns.length * 2 + (P.stage === "defense" ? 1 : 0);
  const hpair = game.settings?.solo ? pairs.find((P: any) => P.stage !== "done" && [P.ids.a, P.ids.b].some((u: string) => !isBot(u) && !isGhost(u))) : null;
  pairs.forEach((P: any, pi: number) => {
    if (P.stage === "done") return;
    if (hpair && P !== hpair && ![P.ids.a, P.ids.b].some((u: string) => !isBot(u) && !isGhost(u)) && prog(P) > prog(hpair)) return;
    for (const uid of [P.ids.a, P.ids.b]) {
      if (!isBot(uid)) continue;
      useLv(game, uid);
      const S = P.side[uid], opp = otherId(P, uid), O = P.side[opp], hp = !isBot(opp) && !isGhost(opp), smart = smKey(game, `${game.round}:${pi}:${P.n}:${uid}`);
      const entry = (...bodies: any[]) => acts.push({ bot: uid, bodies, pair: pi, hp });
      const roster = rosterOf(P, uid, pl), byId = new Map<string, any>(roster.map((p: any) => [p.id, p]));
      // choix liés aux dés (blessure / carton / retour)
      if (P.pend?.length) {
        const q = P.pend[0];
        if (q.by !== uid) continue;
        const T2 = P.side[q.of];
        const cands = q.kind === "return" ? fieldIds(T2).filter((id) => T2.spent.includes(id) && !T2.out?.[id]) : activeIds(P, q.of);
        if (!cands.length) continue;
        const rr = new Map<string, any>(rosterOf(P, q.of, pl).map((p: any) => [p.id, p]));
        const id = smart ? [...cands].sort((a, b) => (rr.get(b)?.rating ?? 0) - (rr.get(a)?.rating ?? 0))[0] : pickOne(cands);
        entry({ action: "live_pick", playerId: id });
        continue;
      }
      if (P.turn !== uid || (P.stage !== "attack" && P.stage !== "defense")) continue;
      const role: "att" | "def" = P.stage === "attack" ? "att" : "def", seq: any[] = [];
      // VAR sur le dernier but encaissé
      const lt = P.turns[P.turns.length - 1];
      if (smart && tier(game) >= 1 && role === "att" && S.staff.some((c: Staff) => c.k === "var") && lt?.goal && lt.def === uid && !lt.var) seq.push({ action: "live_var" });
      // remplacement d'un joueur blessé (hors carton rouge)
      if (smart && tier(game) >= 2 && canSub(P, uid, pl)) {
        for (const line of ["def", "mid", "att"] as const) {
          const i = S.lineup[line].findIndex((id: string) => S.out?.[id] && S.out[id] !== "red");
          if (i < 0) continue;
          const inL = new Set<string>(fieldIds(S));
          const bench = roster.filter((p: any) => p.injured <= 0 && !inL.has(p.id) && !S.spent.includes(p.id) && !(p.position === "GK" && !S.out?.[S.lineup.gk])).sort((a: any, b: any) => eff(b, line.toUpperCase()) - eff(a, line.toUpperCase()))[0];
          if (bench && eff(bench, line.toUpperCase()) > 0) { seq.push({ action: "live_sub", line, index: i, playerId: bench.id }); break; }
        }
      }
      // gardien absent (expulsé ou blessé) : il faut un gardien dans la cage
      if (!seq.length && S.out?.[S.lineup.gk]) {
        const isGk = (p: any) => p && (p.position === "GK" || (p.ratings?.GK ?? 0) > 0);
        const fieldGk = (["def", "mid", "att"] as const).flatMap((line) => S.lineup[line].map((id: string, i: number) => ({ line, i, id }))).find((x) => !S.out?.[x.id] && isGk(byId.get(x.id)));
        if (fieldGk) seq.push({ action: "live_swap", line: "gk", index: 0, line2: fieldGk.line, index2: fieldGk.i }); // un gardien déjà sur le terrain prend la cage
        else if (canSub(P, uid, pl)) {
          const inL = new Set<string>(fieldIds(S));
          const bg = roster.filter((p: any) => p.injured <= 0 && !inL.has(p.id) && !S.spent.includes(p.id) && isGk(p)).sort((a: any, b: any) => eff(b, "GK") - eff(a, "GK"))[0];
          if (bg) {
            if (S.out[S.lineup.gk] !== "red") seq.push({ action: "live_sub", line: "gk", index: 0, playerId: bg.id }); // blessé : remplacement direct
            else { // expulsé (non remplaçable) : le gardien entre à la place du joueur de champ le moins utile, puis prend la cage
              const cand = (["def", "mid", "att"] as const).flatMap((line) => S.lineup[line].map((id: string, i: number) => ({ line, i, id, r: byId.get(id) }))).filter((x) => x.r && !S.out?.[x.id])
                .sort((a, b) => (S.spent.includes(b.id) ? 1 : 0) - (S.spent.includes(a.id) ? 1 : 0) || a.r.rating - b.r.rating)[0];
              if (cand) seq.push({ action: "live_sub", line: cand.line, index: cand.i, playerId: bg.id });
            }
          }
        }
      }
      // Légendaire : un titulaire grisé cède sa place (donc ses voisins de liens) à un remplaçant qui renforce le mieux la prochaine attaque ou défense, liens compris
      if (!seq.length && smart && tier(game) >= 3 && S.subs < MAX_SUBS && canSub(P, uid, pl)) {
        const inL = new Set<string>(fieldIds(S)), bench = roster.filter((p: any) => p.injured <= 0 && !inL.has(p.id) && !S.spent.includes(p.id) && p.position !== "GK");
        const byAll = new Map<string, any>(roster.map((p: any) => [p.id, p]));
        const base = freshBest(S, byAll, "att") + freshBest(S, byAll, "def");
        let bs: any = null;
        for (const line of ["def", "mid", "att"] as const) S.lineup[line].forEach((id: string, i: number) => {
          if (!S.spent.includes(id) || S.out?.[id]) return;
          for (const b of bench) {
            if (eff(b, line.toUpperCase()) <= 0) continue;
            const lu = { gk: S.lineup.gk, def: [...S.lineup.def], mid: [...S.lineup.mid], att: [...S.lineup.att] }; lu[line][i] = b.id;
            const gain = freshBest(S, byAll, "att", lu) + freshBest(S, byAll, "def", lu) - base;
            if (gain >= 1.5 && (!bs || gain > bs.gain)) bs = { line, i, id: b.id, gain };
          }
        });
        if (bs) seq.push({ action: "live_sub", line: bs.line, index: bs.i, playerId: bs.id });
      }
      // remplacement tactique : un titulaire déjà engagé (grisé) cède sa place à un remplaçant frais, s'il apporte quelque chose à ce poste
      if (!seq.length && S.subs < (smart ? MAX_SUBS : 2) && (smart || rnd(3) === 0) && canSub(P, uid, pl)) {
        const inL = new Set<string>(fieldIds(S));
        let best: any = null;
        for (const line of ["def", "mid", "att"] as const) S.lineup[line].forEach((id: string, i: number) => {
          if (!S.spent.includes(id) || S.out?.[id]) return;
          const bench = roster.filter((p: any) => p.injured <= 0 && !inL.has(p.id) && !S.spent.includes(p.id) && !(p.position === "GK" && !S.out?.[S.lineup.gk])).sort((a: any, b: any) => eff(b, line.toUpperCase()) - eff(a, line.toUpperCase()))[0];
          const e = bench ? eff(bench, line.toUpperCase()) : 0;
          if (bench && e > 0 && (!best || e > best.e)) best = { line, i, id: bench.id, e };
        });
        if (best) seq.push({ action: "live_sub", line: best.line, index: best.i, playerId: best.id });
      }
      // carte Boost : sur le meilleur joueur encore disponible
      if (S.boost && !S.boost.used && (smart || (tier(game) >= 1 && rnd(3) === 0))) {
        const free = fieldIds(S).filter((id) => !S.spent.includes(id) && !S.out?.[id]).map((id) => byId.get(id)).filter(Boolean).sort((a: any, b: any) => b.rating - a.rating)[0];
        if (free) seq.push({ action: "live_boost", playerId: free.id });
      }
      if (seq.length) { entry(...seq); continue; } // l'état change : on rejoue au tour suivant
      // dés : le dé 2 est sans risque ; le dé 1 seulement quand on est mené
      const trailing = P.goals[keyOf(P, opp)] > P.goals[keyOf(P, uid)];
      S.dice ??= {};
      if (tier(game) >= 1 && !S.dice.d2 && (isGhost(opp) || O.dice?.d1) && (smart || rnd(2) === 0)) { entry({ action: "live_die", which: 2 }); continue; }
      if (tier(game) >= 1 && !S.dice.d1 && smart && trailing && aiP(game) >= 0.5) { entry({ action: "live_die", which: 1 }); continue; }
      let ch = botChoose(game, P, uid, role, pl, smart);
      const bodies: any[] = [];
      // Brassard : quand le capitaine a déjà joué (grisé), il passe au joueur qui va s'engager (le bonus suit le brassard)
      if (smart && tier(game) >= 2 && game.state.captains?.[uid]) {
        let cur: string | null = null; try { cur = lineupOf(game, P, uid, pl).cap?.id ?? null; } catch { cur = null; }
        const grey = !cur || S.spent.includes(cur) || !!S.out?.[cur];
        if (grey) {
          let target: string | null = null;
          const rank = (ids: string[]) => [...ids].filter((id) => !S.out?.[id] && !S.spent.includes(id)).sort((a, b) => (byId.get(b)?.rating ?? 0) - (byId.get(a)?.rating ?? 0));
          if (ch.ids.length && ch.w) target = rank(ch.ids)[0] ?? null;
          else if (tier(game) >= 3) {
            // pas d'ensemble gagnant : le bonus du brassard peut-il changer l'issue ?
            const orig = S.captain;
            try { for (const cand of rank(elig(P, uid, role)).slice(0, 4)) { S.captain = cand; const r = botChoose(game, P, uid, role, pl, smart); if (r.w && r.ids.length) { ch = r; target = cand; break; } } } finally { S.captain = orig; }
          }
          if (!target && ch.ids.length) target = rank(ch.ids)[0] ?? null;
          if (target && S.captain !== target) bodies.push({ action: "live_captain", playerId: target });
        }
      }
      if (ch.card && S.playing?.k !== ch.card) bodies.push({ action: "live_staff", key: ch.card });
      // Game Changer : joué dès qu'il rapporte quelque chose sur cette confrontation (sinon il sera imposé sur la dernière action)
      if (!S.gcUsed && !S.card?.trig && tier(game) >= 1 && ch.ids.length) {
        const gm: Record<string, number> = S.card?.mods ?? {};
        const midIn = ch.ids.some((id: string) => S.lineup.mid.includes(id));
        const v = (gm[role] ?? 0) + (midIn ? gm.mid ?? 0 : 0);
        if (v > 0 !== !!S.gcArm) bodies.push({ action: "live_gc", on: v > 0 });
      }
      if (!ch.ids.length) {
        if (role === "att") bodies.push({ action: "live_pass" });
        else bodies.push({ action: "live_defend", ids: [] });
      } else bodies.push({ action: role === "att" ? "live_attack" : "live_defend", ids: ch.ids });
      entry(...bodies);
    }
  });
  return acts;
}

// ----- Planificateur -----
async function botPlan(game: any): Promise<any[]> {
  const gps = await getGps(game.id), pl = await getPlayers(game.id), st = game.state ?? {}, bots = gps.filter((g) => isBot(g.user_id));
  const humansReady = gps.filter((g) => !isBot(g.user_id)).every((g) => g.ready);
  const acts: any[] = [], add = (bot: string, ...bodies: any[]) => acts.push({ bot, bodies });
  switch (game.phase) {
    case "order": {
      const o = st.order, nx = o && pendingRollers(o).find((u: string) => o.rolls[u] === undefined);
      if (nx && isBot(nx)) add(nx, { action: "roll_order" });
      break;
    }
    case "colors": {
      const c = st.colors, cur = c?.order?.[c.pick];
      if (cur && isBot(cur)) {
        const taken = new Set(Object.values(c.chosen)), b = BOTS.find((x) => x.id === cur)!;
        add(cur, { action: "pick_color", key: !taken.has(b.color) ? b.color : Object.keys(SCHEMES).find((k) => !taken.has(k)) });
      }
      break;
    }
    case "draft": {
      const dr = st.draft, cur = dr && dr.order[(dr.pool + dr.pick) % dr.order.length];
      if (cur && isBot(cur)) { const p = botDraftPick(game, pl, cur); if (p) add(cur, { action: "draft_pick", playerId: p.id }); }
      break;
    }
    case "finance": {
      const F = st.finance;
      if (!F) break;
      if (F.stage === "sell") for (const g of bots) if ((F.need ?? []).includes(g.user_id) && !F.sold?.[g.user_id]) add(g.user_id, { action: "forced_sell", ids: botForcedSell(game, pl, g) });
      if (F.stage === "market" && humansReady) for (const g of bots.filter((x) => !x.ready)) {
        const l = botMarketBuy(game, g, pl);
        if (l) add(g.user_id, { action: "market_buy", listingId: l.id }); else add(g.user_id, { action: "market_done" });
      }
      if (F.stage === "loan") for (const l of loansOf(game).filter((x: any) => isBot(x.borrower) && x.kind === "option")) {
        const g = gps.find((x) => x.user_id === l.borrower)!;
        useLv(game, g.user_id);
        const mine = pl.filter((p) => p.owner_id === g.user_id), p = mine.find((x) => x.id === l.pid);
        const buy = !!p && Number(g.budget) - l.price >= reserveOf(pl, g.user_id, sm(game)) && (sm(game) ? (xiScore(mine) - xiScore(mine.filter((x) => x.id !== p.id))) * K_PT + 0.35 * value(p.rating) - l.price >= 0 : l.price <= value(p.rating) * 0.8);
        add(g.user_id, { action: "loan_decide", id: l.id, buy });
      }
      if (F.stage === "paid") for (const g of bots.filter((x) => !x.ready)) add(g.user_id, { action: "submit", payload: {} });
      break;
    }
    case "training": {
      if (st.dice) { const u = nextRollers(game)[0]; if (u && isBot(u)) add(u, { action: "roll_dice" }); break; }
      for (const g of bots.filter((x) => !x.ready)) add(g.user_id, { action: "submit", payload: { ids: botTraining(game, g, pl) } });
      break;
    }
    case "scouting": {
      for (const g of bots.filter((x) => !x.ready)) {
        const offers: any[] = st.offers?.[g.user_id] ?? [], draws = Math.max(1, Math.ceil(aiP(game) * (1 + g.lvl_scouting)));
        if (offers.length < Math.min(draws, 1 + g.lvl_scouting)) add(g.user_id, { action: "scout_draw", position: botScoutPos(game, g, pl) });
        else add(g.user_id, { action: "submit", payload: botScoutDecision(game, g, pl) });
      }
      break;
    }
    case "academy": {
      for (const g of bots.filter((x) => !x.ready)) add(g.user_id, { action: "submit", payload: botAcademy(game, g, pl) });
      break;
    }
    case "invest": {
      for (const g of bots.filter((x) => !x.ready)) {
        const uid = g.user_id, owned = st.coachOffers?.[uid];
        if (owned) { add(uid, { action: "submit", payload: { build: ["medical"], coach: botCoachPick(game, g) } }); continue; }
        const dec = botInvest(game, g, pl);
        if (dec.build.includes("medical")) add(uid, { action: "coach_draw" });
        else add(uid, { action: "submit", payload: { build: dec.build } });
      }
      break;
    }
    case "mercato": case "mini": acts.push(...botMiniPlan(game, gps, pl, humansReady)); break;
    case "deadline": acts.push(...botAuctionPlan(game, gps, pl)); break;
    case "match": {
      if (st.live) { acts.push(...botLivePlan(game, pl)); break; }
      const pairs: any[] = st.schedule?.[game.round - 1] ?? [];
      for (const g of bots.filter((x) => !x.ready)) {
        const pr = pairs.find((p: any) => p.includes(g.user_id));
        if (!pr) continue;
        add(g.user_id, { action: "submit", payload: botLineup(game, g, pl, pr.find((u: string) => u && u !== g.user_id) ?? null) });
      }
      break;
    }
  }
  return acts;
}
// Exécute les actions des IA (au plus ~9 s) en rappelant le moteur comme le ferait un joueur
async function botRun(gameId: string): Promise<number> {
  const t0 = Date.now(), tick = new Set<number>(), fails = new Map<string, number>();
  let n = 0;
  for (let it = 0; it < 30 && Date.now() - t0 < 9000; it++) {
    const game: any = await must(admin.from(T.games).select("*").eq("id", gameId).maybeSingle());
    if (!game || game.status !== "active" || !game.settings?.solo) return n;
    const acts = (await botPlan(game)).filter((a) => !(a.hp && tick.has(a.pair)));
    let did = 0;
    for (const a of acts) {
      if (a.hp) { if (tick.has(a.pair)) continue; tick.add(a.pair); }
      for (const body of a.bodies) {
        try {
          await handle(botUser(a.bot), { ...body, gameId });
          did++; n++;
          if (a.note) { await addLog(gameId, `🤖 ${a.note}`, "phase"); a.note = null; }
        } catch (e) {
          const k = `${a.bot}:${body.action}`;
          (globalThis as any).__botErr?.(k, e, body);
          fails.set(k, (fails.get(k) ?? 0) + 1);
          // dernier recours pour ne jamais bloquer la partie : choix automatique du moteur
          if (body.action === "live_attack" || body.action === "live_defend") {
            const held2: string[] = [];
            try {
              const g2: any = await must(admin.from(T.games).select("*").eq("id", gameId).maybeSingle()), c2 = await claim(gameId, held2);
              void g2; const pl = await getPlayers(gameId), P = livePair(c2, a.bot);
              if (P && P.turn === a.bot) { const role = P.stage === "attack" ? "att" : "def", ids = autoPick(c2, P, a.bot, role as any, pl, role === "def" ? P.cur.atk.total : undefined); if (role === "att") await liveAttack(c2, a.bot, ids); else await liveDefend(c2, a.bot, ids); did++; n++; }
            } catch { /* tant pis : nouvel essai au prochain tick */ }
            finally { for (const id of held2) await unlock(id); }
          }
          break;
        }
      }
    }
    if (!did) return n;
  }
  return n;
}

async function launchGame(game: any) {
  const gps = await getGps(game.id);
  for (const g of gps) { g.budget = game.settings.startBudget; await saveGp(g); await led({ id: game.id, season: 1, phase: "lobby" }, g, Number(game.settings.startBudget), "Budget de départ"); }
  game.status = "active"; game.phase = "order"; game.season = 1; game.round = 0;
  game.state = { order: { groups: [gps.map((g) => g.user_id)], rolls: {}, history: [], final: null }, draft: null, lastRanks: null };
  await saveGame(game);
  await addLog(game.id, "La partie commence ! Chaque manager lance un dé pour déterminer l'ordre (Joueur 1, Joueur 2…).", "phase");
}

async function handle(user: any, b: any) {
  const held: string[] = [];
  try { return await handleInner(user, b, held); }
  finally { for (const id of held) await unlock(id); }
}

async function handleInner(user: any, b: any, held: string[]) {
  const fallbackName = (user.email ?? "Manager").split("@")[0];
  switch (b.action) {
    case "time": return { now: Date.now() };
    case "get_profile": return { pseudo: await myPseudo(user.id) };
    case "highlights": {
      const gid = String(b.gameId ?? "");
      const { data: me } = await admin.from(T.gp).select("user_id").eq("game_id", gid).eq("user_id", user.id).maybeSingle();
      if (!me) fail("Tu ne participes pas à cette partie.");
      return { highlights: await computeHighlights(gid) };
    }
    case "ping": { await admin.from("supermanager_presence").upsert({ user_id: user.id, last_seen: new Date().toISOString() }); return { ok: true }; }
    case "admin_users": { // Admin Mode : mot de passe vérifié côté base (hash bcrypt), jamais stocké en clair
      const { data: ok } = await admin.rpc("supermanager_admin_check", { p: String(b.password ?? "") });
      if (ok !== true) fail("Mot de passe administrateur incorrect (ou trop de tentatives : réessaie dans quelques minutes).");
      const { data: users, error: ue } = await admin.rpc("supermanager_admin_list_users");
      if (ue) throw ue;
      const prof = (await must(admin.from(T.pr).select("user_id,display_name"))) as any[];
      const pres = (await must(admin.from("supermanager_presence").select("user_id,last_seen"))) as any[];
      const pn = new Map(prof.map((x) => [x.user_id, x.display_name])), ls = new Map(pres.map((x) => [x.user_id, x.last_seen]));
      const inGame = new Set<string>(((await must(admin.from(T.gp).select("user_id"))) as any[]).map((x) => x.user_id));
      const botName = (e: string | null) => { const m = /^bot\.([a-z]+)@bots\./i.exec(e ?? ""); return m ? m[1][0].toUpperCase() + m[1].slice(1) : null; };
      const now = Date.now();
      return { users: (users as any[]).filter((u: any) => pn.has(u.id) || inGame.has(u.id)).map((u: any) => ({ id: u.id, email: u.email ?? null, created_at: u.created_at, pseudo: pn.get(u.id) ?? botName(u.email), bot: !!botName(u.email), last_seen: ls.get(u.id) ?? null, online: !!ls.get(u.id) && now - new Date(ls.get(u.id)).getTime() < 150000 })).sort((x: any, y: any) => +new Date(y.created_at) - +new Date(x.created_at)) };
    }
    case "set_pseudo": {
      const p = String(b.pseudo ?? "").trim();
      if (!PSEUDO_RE.test(p)) fail("Pseudo invalide : 3 à 20 caractères (lettres, chiffres, _ . -), sans espace.");
      if (await myPseudo(user.id)) fail("Ton pseudo est déjà choisi.");
      const { error } = await admin.from(T.pr).insert({ user_id: user.id, display_name: p });
      if (error) { if ((error as any).code === "23505") fail("Ce pseudo est déjà pris."); throw error; }
      return { pseudo: p };
    }
    case "create_game": {
      const s = b.settings ?? {};
      const settings = {
        maxPlayers: Math.min(6, Math.max(2, Number(s.maxPlayers) || 6)),
        startBudget: Math.min(300, Math.max(60, Number(s.startBudget) || 120)),
        targetGloire: Math.min(100, Math.max(20, Number(s.targetGloire) || 40)),
        realPlayers: false as boolean, // « Joueurs réels » : tirés de supermanager_real_players pour le championnat choisi
        championship: null as string | null, // premier championnat (compatibilité)
        championships: [] as string[],
        championshipLabel: null as string | null,
        visibility: (s.visibility === "private" ? "private" : "public") as string,
        roomName: "" as string,
        startAt: null as number | null, // salon public : date de début programmée (ms) — la partie ne peut pas être lancée avant
        academy: s.academy !== false, // mode « Centre de formation »
        retirees: s.retirees !== false, // mode « Retraités »
        solo: false as boolean, // partie solo : 1 humain contre 3 managers IA
        ai: null as string | null, // niveau de l'IA : weak | medium | strong | legend
      };
      if (s.solo) {
        settings.solo = true; settings.ai = AI_LEVELS[String(s.ai)] ? String(s.ai) : "medium";
        settings.maxPlayers = 4; settings.visibility = "solo";
      }
      const pseudo = (await myPseudo(user.id)) ?? fail("Choisis d'abord ton pseudo.");
      if (!settings.solo && settings.visibility === "public" && s.startAt) {
        const t = Number(s.startAt);
        if (!Number.isFinite(t) || t < Date.now() - 60000) fail("La date de début doit être dans le futur.");
        if (t > Date.now() + 90 * 86400000) fail("La date de début ne peut pas dépasser 90 jours.");
        settings.startAt = Math.round(t);
      }
      settings.roomName = cleanRoom(s.roomName) || (settings.solo ? `Solo · IA ${AI_LABEL[settings.ai!]}` : `Salon de ${pseudo}`);
      const pw = String(s.password ?? "");
      if (settings.visibility === "private" && (pw.length < 3 || pw.length > 32)) fail("Un salon privé demande un mot de passe de 3 à 32 caractères.");
      if (s.realPlayers) {
        const ids: string[] = [...new Set<string>((Array.isArray(s.championships) ? s.championships : [s.championship]).map((x: any) => String(x ?? "")).filter(Boolean))].slice(0, 10);
        const { data: chs } = ids.length ? await admin.from("supermanager_championships").select("id,label,sort_order").in("id", ids).eq("active", true).order("sort_order") : { data: [] as any[] };
        if (!chs?.length || chs.length !== ids.length) fail("Championnat inconnu : choisis au moins un championnat pour jouer avec des joueurs réels.");
        settings.realPlayers = true; settings.championships = chs.map((c: any) => c.id); settings.championship = chs[0].id; settings.championshipLabel = chs.map((c: any) => c.label).join(" + ");
      }
      { const mine = (await must(admin.from(T.games).select("status").eq("host_id", user.id))) as any[];
        if (mine.filter((x) => x.status === "lobby").length >= 3) fail("Tu as déjà 3 salons ouverts : lance-en un ou supprime-en un avant d'en créer un autre.");
        if (mine.filter((x) => x.status !== "finished").length >= 15) fail("Tu as trop de parties en cours : supprime les anciennes avant d'en créer une nouvelle."); }
      let game: any = null;
      for (let i = 0; i < 6 && !game; i++) {
        const { data } = await admin.from(T.games).insert({ code: newCode(), host_id: user.id, settings }).select().maybeSingle();
        game = data;
      }
      if (!game) fail("Impossible de créer la partie, réessaie.");
      if (settings.visibility === "private") { const salt = crypto.randomUUID(); await must(admin.from(T.sec).insert({ game_id: game.id, pw_salt: salt, pw_hash: await sha(salt + pw) })); }
      await must(admin.from(T.gp).insert({
        game_id: game.id, user_id: user.id, seat: 0, display_name: pseudo,
        club_name: clubName(b.clubName), color: COLORS[0],
      }));
      if (settings.solo) {
        for (let i = 0; i < BOTS.length; i++) {
          const bt = BOTS[i];
          await must(admin.from(T.gp).insert({ game_id: game.id, user_id: bt.id, seat: i + 1, display_name: bt.name, club_name: bt.club, color: COLORS[i + 1] }));
        }
        await addLog(game.id, `🤖 Partie solo : tu affrontes Alexandre (${BOTS[0].club}), Thomas (${BOTS[1].club}) et David (${BOTS[2].club}). Niveau de l'IA : ${AI_LABEL[settings.ai!]} (${Math.round(AI_LEVELS[settings.ai!] * 100)} % des règles exploitées).`, "info");
        await launchGame(game);
        return { gameId: game.id, code: game.code };
      }
      await addLog(game.id, `Salon créé. Code d'invitation : ${game.code}`, "info");
      return { gameId: game.id, code: game.code };
    }
    case "list_public": {
      const { data } = await admin.from(T.games).select("id,code,host_id,settings,status,created_at").eq("status", "lobby").eq("settings->>visibility", "public").order("created_at", { ascending: false }).limit(30);
      const out: any[] = [];
      for (const g of (data ?? []) as any[]) {
        const gps = await getGps(g.id);
        if (gps.length >= g.settings.maxPlayers || gps.some((x) => x.user_id === user.id)) continue;
        out.push({ code: g.code, name: g.settings.roomName ?? null, host: gps.find((x) => x.user_id === g.host_id)?.display_name ?? "?", n: gps.length, max: g.settings.maxPlayers, budget: g.settings.startBudget, target: g.settings.targetGloire, real: !!g.settings.realPlayers, champ: g.settings.championshipLabel ?? null, startAt: g.settings.startAt ?? null });
      }
      return { rooms: out };
    }
    case "join_game": {
      const game0 = await must(admin.from(T.games).select("id").eq("code", String(b.code || "").toUpperCase().trim()).maybeSingle()) as any;
      if (!game0) fail("Aucune partie avec ce code.");
      const game = await claim(game0.id, held); // verrou : deux arrivées simultanées ne dépassent pas le nombre de places
      const gps = await getGps(game.id);
      if (gps.find((g) => g.user_id === user.id)) return { gameId: game.id };
      if (game.settings?.solo) fail("Cette partie est une partie solo.");
      if (game.status !== "lobby") fail("Cette partie a déjà commencé.");
      if (gps.length >= game.settings.maxPlayers) fail("La partie est complète.");
      if (game.settings.visibility === "private") {
        const sec = await must(admin.from(T.sec).select("*").eq("game_id", game.id).maybeSingle()) as any;
        const tr = ((game.state.pw ??= {})[user.id] ??= { n: 0, until: 0 });
        if (tr.until > Date.now()) fail("Trop d'essais : réessaie dans quelques minutes.");
        if (!sec || (await sha(sec.pw_salt + String(b.password ?? ""))) !== sec.pw_hash) {
          tr.n += 1; if (tr.n >= 5) { tr.n = 0; tr.until = Date.now() + 10 * 60000; }
          await saveGame(game);
          fail("Ce salon est privé : mot de passe incorrect.");
        }
        delete game.state.pw[user.id];
      }
      const seat = [0, 1, 2, 3, 4, 5].find((s) => !gps.some((g) => g.seat === s))!;
      const pseudo = (await myPseudo(user.id)) ?? fail("Choisis d'abord ton pseudo.");
      await must(admin.from(T.gp).insert({
        game_id: game.id, user_id: user.id, seat, display_name: pseudo,
        club_name: clubName(b.clubName), color: COLORS[seat],
      }));
      await addLog(game.id, `${pseudo} rejoint le salon.`, "info");
      return { gameId: game.id };
    }
  }

  // Actions sur une partie existante
  const gameId = b.gameId ?? fail("gameId manquant.");
  const me = (await getGps(gameId)).find((g) => g.user_id === user.id) ?? fail("Tu ne fais pas partie de cette partie.");
  if (b.action === "bot_tick") { // le client sonde régulièrement : les managers IA jouent leurs coups en attente
    const g0: any = await must(admin.from(T.games).select("settings,status").eq("id", gameId).maybeSingle());
    if (!g0?.settings?.solo || g0.status !== "active") return { ok: true, n: 0 };
    return { ok: true, n: await botRun(gameId) };
  }
  let game = await claim(gameId, held);

  switch (b.action) {
    case "leave_lobby": {
      if (game.status !== "lobby") fail("La partie a commencé.");
      if (game.host_id === user.id) fail("L'hôte ne peut pas quitter le salon.");
      await must(admin.from(T.gp).delete().eq("game_id", gameId).eq("user_id", user.id));
      return { ok: true };
    }
    case "update_club": {
      if (game.status !== "lobby") fail("La partie a commencé.");
      await must(admin.from(T.gp).update({ club_name: clubName(b.clubName) }).eq("game_id", gameId).eq("user_id", user.id));
      return { ok: true };
    }
    case "start_game": {
      if (game.host_id !== user.id) fail("Seul l'hôte peut lancer la partie.");
      if (game.status !== "lobby") fail("La partie a déjà commencé.");
      const gps = await getGps(gameId);
      if (gps.length < 2) fail("Il faut au moins 2 joueurs.");
      if (game.settings?.startAt && Date.now() < game.settings.startAt) fail(`La partie ne peut pas démarrer avant le ${new Date(game.settings.startAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })}.`);
      await launchGame(game);
      return { ok: true };
    }
    case "roll_order": {
      const value = await rollOrder(game, user.id);
      return { ok: true, value };
    }
    case "solo_continue": {
      if (!game.settings?.solo || game.phase !== "finished" || !game.state.pendingContinue) fail("Cette partie ne peut pas être prolongée.");
      if (game.host_id !== user.id) fail("Seul le créateur de la partie peut la prolonger.");
      const gps = await getGps(game.id), champ = gps.find((g: any) => g.user_id === game.state.champUid) ?? gps[0];
      game.settings.targetGloire = (game.settings.targetGloire ?? 40) * 2;
      game.settings.maxSeasons = (game.settings.maxSeasons ?? MAX_SEASONS) + MAX_SEASONS;
      game.settingsDirty = true;
      game.status = "active"; game.state.winner = null; game.state.pendingContinue = false;
      await addLog(game.id, `🔁 La partie continue : objectif de gloire doublé (${game.settings.targetGloire}).`, "phase");
      await seasonTail(game, gps, [champ]);
      return { ok: true };
    }
    case "game_archive": {
      if (game.host_id !== user.id) fail("Seul le créateur de la partie peut l'archiver.");
      if (game.status !== "active") fail("Seule une partie en cours peut être archivée.");
      const gps = await getGps(game.id), w = [...gps].sort((a, c) => c.gloire - a.gloire || c.titles - a.titles || Number(c.budget) - Number(a.budget))[0];
      game.state.archive = { phase: game.phase, at: Date.now() }; // pour pouvoir réactiver la partie exactement où elle en était
      game.status = "finished"; game.phase = "finished"; game.state.winner = w.user_id; game.state.champUid = w.user_id; game.state.pendingContinue = false; game.state.endStamp = Date.now();
      await saveGame(game);
      await addLog(game.id, `🗄 Partie archivée par son créateur. ${w.club_name} (${w.display_name}) est en tête avec ${w.gloire} points de gloire et ${w.titles} titre(s).`, "end");
      return { ok: true };
    }
    case "game_reactivate": {
      if (game.host_id !== user.id) fail("Seul le créateur de la partie peut la réactiver.");
      if (game.status !== "finished") fail("Cette partie n'est pas archivée.");
      const arc = game.state.archive;
      if (arc?.phase) { // archivage manuel : retour exactement à l'étape où la partie s'était arrêtée
        game.status = "active"; game.phase = arc.phase; game.state.winner = null; game.state.pendingContinue = false; game.state.archive = null;
        await saveGame(game);
        await addLog(game.id, "▶ Partie réactivée par son créateur.", "phase");
        return { ok: true };
      }
      // partie terminée normalement (objectif atteint) : elle reprend en doublant l'objectif de gloire, comme la prolongation du mode solo
      const gps = await getGps(game.id), champ = gps.find((g: any) => g.user_id === game.state.champUid) ?? gps[0];
      game.settings.targetGloire = (game.settings.targetGloire ?? 40) * 2;
      game.settings.maxSeasons = (game.settings.maxSeasons ?? MAX_SEASONS) + MAX_SEASONS;
      game.settingsDirty = true;
      game.status = "active"; game.state.winner = null; game.state.pendingContinue = false;
      await addLog(game.id, `▶ Partie réactivée par son créateur : objectif de gloire doublé (${game.settings.targetGloire}).`, "phase");
      await seasonTail(game, gps, [champ]);
      return { ok: true };
    }
    case "solo_end": {
      if (game.phase === "finished" && game.state.pendingContinue) { game.state.pendingContinue = false; await saveGame(game); }
      return { ok: true };
    }
    case "roll_dice": {
      await rollDice(game, user.id);
      return { ok: true };
    }
    case "live_captain": { await liveCaptain(game, user.id, String(b.playerId ?? "")); return { ok: true }; }
    case "live_attack": { await liveAttack(game, user.id, Array.isArray(b.ids) ? b.ids.map(String) : []); return { ok: true }; }
    case "live_defend": { await liveDefend(game, user.id, Array.isArray(b.ids) ? b.ids.map(String) : []); return { ok: true }; }
    case "live_pass": { await livePass(game, user.id); return { ok: true }; }
    case "live_sync": { await liveGuard(game); await saveGame(game); return { ok: true }; }
    case "live_sub": { await liveSub(game, user.id, String(b.line), Number(b.index), String(b.playerId)); return { ok: true }; }
    case "live_die": { await liveDie(game, user.id, Number(b.which)); return { ok: true }; }
    case "live_pick": { await livePick(game, user.id, String(b.playerId)); return { ok: true }; }
    case "live_var": { await liveVar(game, user.id); return { ok: true }; }
    case "live_spec": { await liveSpec(game, user.id, Number(b.k) || 0, String(b.playerId)); return { ok: true }; }
    case "live_boost": { await liveBoost(game, user.id, String(b.playerId)); return { ok: true }; }
    case "loan_request": { await loanRequest(game, user.id, b); return { ok: true }; }
    case "loan_accept": { await loanAccept(game, user.id, String(b.id)); return { ok: true }; }
    case "loan_cancel": { await loanCancel(game, user.id, String(b.id)); return { ok: true }; }
    case "loan_decide": { await loanDecide(game, user.id, String(b.id), !!b.buy); return { ok: true }; }
    case "mini_offer": { await miniOffer(game, user.id, b); return { ok: true }; }
    case "mini_counter": { await miniCounter(game, user.id, String(b.offerId), Number(b.money)); return { ok: true }; }
    case "mini_accept": { await miniAccept(game, user.id, String(b.offerId)); return { ok: true }; }
    case "mini_sync": {
      if (game.phase === "mini" && game.state.mini && game.state.mini.help?.v !== 2) { game.state.mini.help = await miniHelp(game); await saveGame(game); }
      return { ok: true };
    }
    case "mini_buy_free": { await miniBuyFree(game, user.id, String(b.id)); return { ok: true }; }
    case "acad_init": { if (game.phase === "academy" && acadOn(game) && !game.state.academy?.cands) { await academyStart(game); await saveGame(game); } return { ok: true }; } // partie entrée dans la phase avant le nouveau système
    case "acad_sell": { await acadSell(game, user.id, String(b.pid)); return { ok: true }; }
    case "mini_sell": { await miniSell(game, user.id, b.pids); return { ok: true }; }
    case "info_ask": { await infoAsk(game, user.id, b); return { ok: true }; }
    case "info_answer": { await infoAnswer(game, user.id, b); return { ok: true }; }
    case "info_dismiss": { await infoDismiss(game, user.id, String(b.id)); return { ok: true }; }
    case "mini_cancel": { await miniCancel(game, user.id, String(b.offerId)); return { ok: true }; }
    case "mini_done": {
      if (!inMini(game)) fail("Le Mercato n'est pas ouvert.");
      await must(admin.from(T.gp).update({ ready: true }).eq("game_id", gameId).eq("user_id", user.id));
      if ((await getGps(gameId)).every((g) => g.ready)) await (game.phase === "mercato" ? endMercato(game) : endMini(game));
      return { ok: true };
    }
    case "live_swap": { await liveSwap(game, user.id, String(b.line), Number(b.index), String(b.line2), Number(b.index2)); return { ok: true }; }
    case "live_form": { await liveForm(game, user.id, String(b.formation), b.lineup); return { ok: true }; }
    case "live_staff": { await liveStaff(game, user.id, b.key ? String(b.key) : null); return { ok: true }; }
    case "live_gc": { await liveGc(game, user.id, !!b.on); return { ok: true }; }
    case "forced_sell": {
      await forcedSell(game, user.id, Array.isArray(b.ids) ? b.ids : []);
      return { ok: true };
    }
    case "market_buy": {
      await marketBuy(game, user.id, String(b.listingId));
      return { ok: true };
    }
    case "market_done": {
      const F = game.state.finance;
      if (game.phase !== "finance" || !F || F.stage !== "market") fail("Le marché n'est pas ouvert.");
      await must(admin.from(T.gp).update({ ready: true }).eq("game_id", gameId).eq("user_id", user.id));
      if ((await getGps(gameId)).every((g) => g.ready)) await resolveMarket(game);
      return { ok: true };
    }
    case "scout_draw": {
      if (game.phase !== "scouting") fail("Ce n'est pas la phase de recrutement.");
      const gp = (await getGps(gameId)).find((g) => g.user_id === user.id)!;
      if (gp.ready) fail("Tu as déjà validé ta phase.");
      if (!POOL_SPEC[b.position]) fail("Poste inconnu.");
      const offers: any[] = (game.state.offers ??= {})[user.id] ??= [];
      if (offers.length >= 1 + gp.lvl_scouting) fail("Tu as utilisé tous tes tirages de recruteurs.");
      const used = new Set<string>([...(await getPlayers(gameId)).map((p) => nameBase(p.name)), ...Object.values(game.state.offers).flat().map((o: any) => o.name)]);
      const pl0 = await genCard(game, b.position, used);
      offers.push({ id: crypto.randomUUID(), name: pl0.name, position: pl0.position, rating: pl0.rating, country_code: pl0.country_code ?? null, club: pl0.club ?? null, ratings: pl0.ratings ?? null });
      await saveGame(game);
      return { ok: true };
    }
    case "coach_draw": {
      if (game.phase !== "invest") fail("Ce n'est pas la phase d'investissement.");
      const gp = (await getGps(gameId)).find((g) => g.user_id === user.id)!;
      if (gp.ready) fail("Tu as déjà validé ta phase.");
      const co = (game.state.coachOffers ??= {});
      if (!co[user.id]) {
        const owned = ((game.state.staffInv?.[user.id] ?? []) as Staff[]).map((c) => c.k);
        co[user.id] = shuffle(STAFF.filter((c) => !owned.includes(c.k))).slice(0, 2);
        await saveGame(game);
      }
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
    case "mercato_pass": {
      await mercatoPass(game, user.id);
      return { ok: true };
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
      if (!["finance", "training", "scouting", "academy", "invest", "match"].includes(game.phase)) fail("Rien à soumettre maintenant.");
      if (game.state.dice || game.state.live) fail("Les choix sont verrouillés : place aux dés.");
      const pl = await getPlayers(gameId);
      const payload = validate(game, me, pl, b.payload);
      const key = `${game.phase}:${game.season}:${game.round}`;
      await must(admin.from(T.ch).upsert({ game_id: gameId, user_id: user.id, key, payload, updated_at: new Date().toISOString() }));
      if (game.phase === "match") await must(admin.from(T.gp).update({ formation: payload.formation, ready: true }).eq("game_id", gameId).eq("user_id", user.id));
      else await must(admin.from(T.gp).update({ ready: true }).eq("game_id", gameId).eq("user_id", user.id));
      const fresh = await getGps(gameId);
      if (fresh.every((g) => g.ready)) {
        if (game.phase === "training") await startDice(game);
        else await resolvePhase(game);
      }
      return { ok: true };
    }
    case "unready": {
      if (game.state.dice || game.state.live) fail("Les choix sont verrouillés : place aux dés.");
      if (game.phase === "finance" && game.state.finance?.stage !== "paid") fail("Action impossible pendant le règlement des salaires.");
      { const all = await getGps(gameId); if (all.length > 1 && all.every((g) => g.ready)) fail("Tous les managers ont validé : la phase est en cours de traitement, tes choix ne peuvent plus être modifiés."); }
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
      if (game.phase === "match") {
        if (game.state.live) await liveForce(game); else await startLive(game);
        return { ok: true };
      }
      if (game.state.dice) {
        for (let i = 0; i < 60 && game.state.dice; i++) {
          const u = nextRollers(game)[0];
          if (!u) break;
          await rollDice(game, u, true);
        }
        return { ok: true };
      }
      if (game.phase === "finance" && game.state.finance?.stage === "loan") { await loanAuto(game); return { ok: true }; }
      if (game.phase === "finance" && game.state.finance?.stage === "sell") { await autoForcedSell(game); return { ok: true }; }
      if (game.phase === "finance" && game.state.finance?.stage === "market") { await resolveMarket(game); return { ok: true }; }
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
