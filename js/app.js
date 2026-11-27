import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const $app = document.getElementById("app");

// ---------- Constantes (miroir des règles du moteur) ----------
const FORMS = { "4-3-3": [4, 3, 3], "4-4-2": [4, 4, 2], "3-5-2": [3, 5, 2], "4-5-1": [4, 5, 1], "3-4-3": [3, 4, 3], "5-3-2": [5, 3, 2] };
const QUOTA = { GK: 2, DEF: 5, MID: 5, ATT: 4 };
const POS_LABEL = { GK: "Gardien", DEF: "Défenseur", MID: "Milieu", ATT: "Attaquant" };
const TACTICS = {
  attack: "Offensif (+2 attaque, −2 défense)",
  defend: "Défensif (+2 défense, −2 attaque)",
  balance: "Équilibré (+1 milieu)",
  control: "Contrôle (+2 milieu, −1 attaque et défense)",
};
const PHASES = {
  lobby: "Salon", draft: "Draft", training: "Intersaison · Entraînement", scouting: "Intersaison · Recrutement",
  invest: "Intersaison · Investissements", deadline: "Intersaison · Deadline day", match: "Saison · Match", finished: "Partie terminée",
};
const BUILD = {
  stadium: ["Stade", "+5 M€ de revenus par saison et par niveau"],
  training: ["Centre d'entraînement", "+1 joueur entraîné par intersaison"],
  scouting: ["Recruteurs", "+1 signature d'agent libre par intersaison"],
  medical: ["Centre médical", "Réduit le risque de blessure après chaque match"],
};
const value = (r) => Math.round((r * r) / 4);
const trainCost = (r) => Math.ceil((r + 1) * 1.5);

// ---------- Utilitaires ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const S = { session: null, home: null, G: null, view: { tab: "play", openMatch: null, filter: "ALL" }, ui: {}, ch: null, chId: null };
let refreshTimer = null;

function toast(msg, bad = false) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.className = "toast" + (bad ? " bad" : ""); t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 4200);
}
async function api(body) {
  const { data, error } = await sb.functions.invoke("supermanager-engine", { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); msg = j.error || msg; } catch { /* ignore */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}
const run = async (fn) => { try { await fn(); } catch (e) { toast(e.message, true); } };

const rBadge = (r) => `<span class="badge ${r >= 8 ? "r-hi" : r >= 6 ? "r-mid" : "r-lo"}">${r}</span>`;
const pBadge = (p) => `<span class="pos ${p}">${p}</span>`;
const me = () => S.G.gps.find((g) => g.user_id === S.session.user.id);
const gpOf = (uid) => S.G.gps.find((g) => g.user_id === uid);
const myRoster = () => S.G.pl.filter((p) => p.owner_id === S.session.user.id);
const phaseKey = (g) => `${g.phase}:${g.season}:${g.round}`;

// ---------- Composition automatique (même logique que le serveur) ----------
function autoLineup(roster, f) {
  const F = FORMS[f], used = new Set(), healthy = roster.filter((p) => p.injured <= 0);
  const take = (pos, n) => {
    const c = healthy.filter((p) => !used.has(p.id)).sort((a, b) =>
      (a.position === pos ? 0 : 1) - (b.position === pos ? 0 : 1) ||
      (pos !== "GK" ? (a.position === "GK") - (b.position === "GK") : 0) || b.rating - a.rating).slice(0, n);
    c.forEach((p) => used.add(p.id));
    return c.map((p) => p.id);
  };
  return { gk: take("GK", 1)[0] ?? null, def: take("DEF", F[0]), mid: take("MID", F[1]), att: take("ATT", F[2]) };
}

// ---------- Chargement ----------
async function loadHome() {
  const { data } = await sb.from("supermanager_game_players")
    .select("club_name, supermanager_games(id, code, status, phase, season, round, settings)")
    .eq("user_id", S.session.user.id);
  S.home = (data || []).filter((r) => r.supermanager_games);
  render();
}
async function loadGame(id) {
  const [g, gps, pl, ma, lg] = await Promise.all([
    sb.from("supermanager_games").select("*").eq("id", id).maybeSingle(),
    sb.from("supermanager_game_players").select("*").eq("game_id", id).order("seat"),
    sb.from("supermanager_players").select("*").eq("game_id", id),
    sb.from("supermanager_matches").select("*").eq("game_id", id).order("id"),
    sb.from("supermanager_log").select("*").eq("game_id", id).order("id", { ascending: false }).limit(80),
  ]);
  if (!g.data) { toast("Partie introuvable.", true); location.hash = "#/"; return; }
  S.G = { game: g.data, gps: gps.data || [], pl: pl.data || [], ma: ma.data || [], log: lg.data || [] };
  const k = phaseKey(S.G.game);
  if (S.ui.key !== k || S.ui.gameId !== id) await resetUi(k, id);
  subscribe(id);
  render();
}
async function resetUi(key, gameId) {
  S.ui = { key, gameId, sel: new Set(), sign: new Set(), sell: new Set(), build: new Set(), bid: 0, lineup: null, formation: me()?.formation || "4-3-3", tactic: "balance" };
  const { data } = await sb.from("supermanager_choices").select("payload").eq("game_id", gameId).eq("key", key).maybeSingle();
  const p = data?.payload, ph = S.G.game.phase;
  if (p) {
    if (ph === "training") S.ui.sel = new Set(p.ids);
    if (ph === "scouting") { S.ui.sign = new Set(p.sign); S.ui.sell = new Set(p.sell); }
    if (ph === "invest") S.ui.build = new Set(p.build);
    if (ph === "deadline") S.ui.bid = p.bid;
    if (ph === "match") { S.ui.formation = p.formation; S.ui.tactic = p.tactic; S.ui.lineup = p.lineup; }
  }
  if (ph === "match" && !S.ui.lineup) S.ui.lineup = autoLineup(myRoster(), S.ui.formation);
}
function subscribe(id) {
  if (S.ch && S.chId === id) return;
  unsubscribe();
  S.chId = id;
  const ch = sb.channel("sm-" + id);
  for (const [t, f] of [["supermanager_games", `id=eq.${id}`], ["supermanager_game_players", `game_id=eq.${id}`], ["supermanager_players", `game_id=eq.${id}`], ["supermanager_matches", `game_id=eq.${id}`], ["supermanager_log", `game_id=eq.${id}`]]) {
    ch.on("postgres_changes", { event: "*", schema: "public", table: t, filter: f }, scheduleRefresh);
  }
  ch.subscribe();
  S.ch = ch;
}
function unsubscribe() { if (S.ch) sb.removeChannel(S.ch); S.ch = null; S.chId = null; }
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { if (S.chId) loadGame(S.chId); }, 300);
}
setInterval(() => { if (S.chId && document.visibilityState === "visible") loadGame(S.chId); }, 20000);

// ---------- Vues ----------
function render() {
  const user = S.session?.user;
  document.getElementById("topright").innerHTML = user
    ? `<span class="muted small">${esc(user.email)}</span> <button data-act="logout">Déconnexion</button>` : "";
  if (!user) return void ($app.innerHTML = authView());
  const m = location.hash.match(/^#\/game\/(.+)$/);
  if (m && S.G && S.G.game.id === m[1]) $app.innerHTML = gameView();
  else if (m) $app.innerHTML = `<p class="muted">Chargement de la partie…</p>`;
  else $app.innerHTML = homeView();
}

function authView() {
  return `<div class="card" style="max-width:420px;margin:30px auto">
    <h2>SuperManager</h2>
    <p class="muted">Gère ton club de football et affronte 1 à 5 autres managers, tour par tour.</p>
    <label>Email</label><input id="email" type="email" autocomplete="email">
    <label>Mot de passe</label><input id="password" type="password" autocomplete="current-password">
    <div class="row" style="margin-top:12px">
      <button class="primary grow" data-act="login">Se connecter</button>
      <button class="grow" data-act="signup">Créer un compte</button>
    </div></div>`;
}

function homeView() {
  const joinCode = (location.hash.match(/^#\/join\/(.+)$/) || [])[1] || "";
  const games = (S.home || []).map((r) => r.supermanager_games);
  return `<div class="grid g2">
    <div class="card"><h2>Mes parties</h2>
      ${S.home === null ? `<p class="muted">Chargement…</p>` : games.length ? `<table><tr><th>Code</th><th>Club</th><th>État</th><th></th></tr>
        ${S.home.map((r) => { const g = r.supermanager_games; return `<tr><td><b>${esc(g.code)}</b></td><td>${esc(r.club_name)}</td>
          <td>${esc(PHASES[g.phase] || g.phase)}${g.season ? ` · S${g.season}` : ""}</td><td class="right"><a href="#/game/${g.id}"><button>Ouvrir</button></a></td></tr>`; }).join("")}</table>`
        : `<p class="muted">Aucune partie pour l'instant.</p>`}
    </div>
    <div>
      <div class="card"><h2>Créer une partie</h2>
        <label>Ton nom de manager</label><input id="c-name" maxlength="24" value="${esc(S.session.user.email.split("@")[0])}">
        <label>Nom de ton club (vide = au hasard)</label><input id="c-club" maxlength="28">
        <div class="row"><div class="grow"><label>Joueurs max</label><select id="c-max">${[2, 3, 4, 5, 6].map((n) => `<option ${n === 6 ? "selected" : ""}>${n}</option>`).join("")}</select></div>
        <div class="grow"><label>Budget de départ (M€)</label><input id="c-budget" type="number" value="120" min="60" max="300"></div>
        <div class="grow"><label>Gloire à atteindre</label><input id="c-target" type="number" value="40" min="20" max="100"></div></div>
        <p style="margin-top:12px"><button class="primary" data-act="create">Créer le salon</button></p></div>
      <div class="card"><h2>Rejoindre avec un code</h2>
        <label>Code d'invitation</label><input id="j-code" maxlength="5" value="${esc(joinCode)}" style="text-transform:uppercase">
        <label>Ton nom de manager</label><input id="j-name" maxlength="24" value="${esc(S.session.user.email.split("@")[0])}">
        <label>Nom de ton club (vide = au hasard)</label><input id="j-club" maxlength="28">
        <p style="margin-top:12px"><button class="primary" data-act="join">Rejoindre</button></p></div>
    </div></div>`;
}

function standings() {
  const { game, gps } = S.G;
  const inSeason = game.phase === "match";
  const sorted = [...gps].sort((a, b) => inSeason
    ? b.season_pts - a.season_pts || (b.season_gf - b.season_ga) - (a.season_gf - a.season_ga) || b.season_gf - a.season_gf
    : b.gloire - a.gloire || b.titles - a.titles);
  const mine = S.session.user.id;
  return `<div class="card"><h3>${inSeason ? `Classement saison ${game.season}` : "Classement général"}</h3>
    <table><tr><th>Club</th>${inSeason ? "<th>Pts</th><th>Diff</th>" : ""}<th>Gloire</th><th>Titres</th><th>Budget</th><th></th></tr>
    ${sorted.map((g) => `<tr class="${g.user_id === mine ? "me" : ""}"><td><span class="dot" style="background:${esc(g.color)}"></span>${esc(g.club_name)}<br><span class="muted small">${esc(g.display_name)}</span></td>
      ${inSeason ? `<td><b>${g.season_pts}</b></td><td>${g.season_gf - g.season_ga}</td>` : ""}
      <td>${g.gloire}</td><td>${g.titles}</td><td>${Number(g.budget)} M€</td>
      <td>${["training", "scouting", "invest", "deadline", "match"].includes(game.phase) ? (g.ready ? `<span class="pill ok">prêt</span>` : `<span class="pill wait">…</span>`) : ""}</td></tr>`).join("")}</table>
    <p class="muted small">Victoire : ${game.settings.targetGloire} points de gloire ou 3 titres.</p></div>`;
}
const logView = () => `<div class="card"><h3>Journal</h3><div class="log">${S.G.log.map((l) => `<div class="${esc(l.kind)}">${esc(l.text)}</div>`).join("")}</div></div>`;

function gameView() {
  const { game } = S.G, g = me();
  const tab = S.view.tab;
  return `<div class="row" style="justify-content:space-between;margin-bottom:10px">
      <div><a href="#/">← Mes parties</a> · <b>${esc(PHASES[game.phase] || game.phase)}</b>${game.season ? ` · Saison ${game.season}${game.phase === "match" ? ` · Journée ${game.round}/5` : ""}` : ""}</div>
      <div><span class="muted">Code</span> <b>${esc(game.code)}</b> · <b>${Number(g.budget)} M€</b></div></div>
    <div class="layout"><div>
      ${["lobby", "draft", "finished"].includes(game.phase) ? "" : `<div class="tabs"><button data-act="tab" data-tab="play" class="${tab === "play" ? "on" : ""}">Jouer</button><button data-act="tab" data-tab="squad" class="${tab === "squad" ? "on" : ""}">Mon effectif</button><button data-act="tab" data-tab="results" class="${tab === "results" ? "on" : ""}">Résultats</button></div>`}
      ${tab === "squad" && !["lobby", "draft"].includes(game.phase) ? squadPanel() : tab === "results" && !["lobby", "draft"].includes(game.phase) ? resultsPanel() : phasePanel()}
    </div><div>${standings()}${logView()}</div></div>`;
}

function squadPanel() {
  const g = me(), r = [...myRoster()].sort((a, b) => ["GK", "DEF", "MID", "ATT"].indexOf(a.position) - ["GK", "DEF", "MID", "ATT"].indexOf(b.position) || b.rating - a.rating);
  return `<div class="card"><h2>Mon effectif (${r.length})</h2>
    <p class="muted small">Stade ${g.lvl_stadium} · Entraînement ${g.lvl_training} · Recruteurs ${g.lvl_scouting} · Médical ${g.lvl_medical}</p>
    <table><tr><th>Poste</th><th>Joueur</th><th>Note</th><th></th></tr>${r.map((p) => `<tr><td>${pBadge(p.position)}</td><td>${esc(p.name)}</td><td>${rBadge(p.rating)}</td><td>${p.injured > 0 ? `<span class="inj">🩹 ${p.injured} match(s)</span>` : ""}</td></tr>`).join("")}</table></div>`;
}

function matchDetail(m) {
  const d = m.detail, A = d.a, B = d.b;
  const t = (x) => `${x.total} <span class="muted">(${x.power}${x.mod >= 0 ? "+" : ""}${x.mod} +🎲${x.roll})</span>`;
  return `<div class="third muted small">${esc(A.name)} : ${esc(A.formation)}, ${esc(TACTICS[A.tactic]?.split(" (")[0] || A.tactic)}${A.card ? ` · carte « ${esc(A.card)} »` : ""}<br>
    ${esc(B.name)} : ${esc(B.formation)}, ${esc(TACTICS[B.tactic]?.split(" (")[0] || B.tactic)}${B.card ? ` · carte « ${esc(B.card)} »` : ""}</div>
    ${d.thirds.map((x) => `<div class="third"><b>${esc(x.label)}</b><br>${t(x.a)} contre ${t(x.b)} → ${x.winner === "A" ? "but " + esc(A.name) : x.winner === "B" ? "but " + esc(B.name) : "égalité"}</div>`).join("")}`;
}
function resultsPanel() {
  const { game, ma } = S.G;
  const name = (uid, side) => (uid ? gpOf(uid)?.club_name : side === "away" ? "Équipe fantôme" : "—");
  const list = ma.filter((m) => m.season === game.season || game.phase !== "match").slice().reverse();
  return `<div class="card"><h2>Résultats</h2>${list.length ? list.map((m) => `
    <div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:6px 0;cursor:pointer" data-act="openmatch" data-id="${m.id}">
      <span class="muted">S${m.season} · J${m.round}</span><b>${esc(name(m.home_id))} ${m.goals_home}–${m.goals_away} ${esc(name(m.away_id, "away"))}</b><span class="muted">détail ▾</span></div>
    ${S.view.openMatch === m.id ? matchDetail(m) : ""}`).join("") : `<p class="muted">Pas encore de match.</p>`}</div>`;
}

// ---------- Panneaux de phase ----------
function waitBox(extra = "") {
  const wait = S.G.gps.filter((g) => !g.ready).map((g) => g.club_name);
  return `<div class="card"><p>✅ Tes choix sont enregistrés. ${wait.length ? `En attente de : <b>${wait.map(esc).join(", ")}</b>.` : "Résolution en cours…"}</p>
    ${extra}<div class="row"><button data-act="unready">Modifier mes choix</button>${hostForce()}</div></div>`;
}
const hostForce = () => (S.G.game.host_id === S.session.user.id ? `<button data-act="force" title="Résout la phase avec les choix actuels (composition auto pour les absents)">Forcer la suite (hôte)</button>` : "");

function phasePanel() {
  const { game } = S.G;
  return ({ lobby: lobbyPanel, draft: draftPanel, training: trainingPanel, scouting: scoutingPanel, invest: investPanel, deadline: deadlinePanel, match: matchPanel, finished: finishedPanel }[game.phase] || (() => ""))();
}

function lobbyPanel() {
  const { game, gps } = S.G, host = game.host_id === S.session.user.id;
  return `<div class="card center"><p class="muted">Code d'invitation</p><div class="code">${esc(game.code)}</div>
    <p class="muted small">Lien : ${esc(location.origin + location.pathname)}#/join/${esc(game.code)}</p></div>
    <div class="card"><h2>Managers (${gps.length}/${game.settings.maxPlayers})</h2>
      <table>${gps.map((g) => `<tr><td><span class="dot" style="background:${esc(g.color)}"></span><b>${esc(g.club_name)}</b></td><td>${esc(g.display_name)}</td><td>${g.user_id === game.host_id ? "hôte" : ""}</td></tr>`).join("")}</table>
      <p class="muted small">Budget de départ ${game.settings.startBudget} M€ · gloire à atteindre ${game.settings.targetGloire}.</p>
      <div class="row">${host ? `<button class="primary" data-act="start" ${gps.length < 2 ? "disabled" : ""}>Lancer la partie</button>` : `<span class="muted">En attente du lancement par l'hôte…</span><button data-act="leave">Quitter</button>`}</div></div>`;
}

function posFilter() {
  return `<div class="row">${["ALL", "GK", "DEF", "MID", "ATT"].map((p) => `<button data-act="filter" data-f="${p}" class="${S.view.filter === p ? "primary" : ""}">${p === "ALL" ? "Tous" : p}</button>`).join("")}</div>`;
}
function draftPanel() {
  const { game, pl } = S.G, d = game.state.draft, uid = S.session.user.id;
  const cur = d.order[d.pick], myTurn = cur === uid, mine = myRoster();
  const cnt = (p) => mine.filter((x) => x.position === p).length;
  const pool = pl.filter((p) => !p.owner_id && !p.is_star && (S.view.filter === "ALL" || p.position === S.view.filter)).sort((a, b) => b.rating - a.rating);
  return `<div class="card"><h2>Draft — choix ${d.pick + 1}/${d.order.length}</h2>
    <p>${myTurn ? `<b class="ok">👉 À toi de choisir !</b>` : `Au tour de <b>${esc(gpOf(cur)?.club_name)}</b>`} <span class="muted small">· ensuite : ${d.order.slice(d.pick + 1, d.pick + 5).map((u) => esc(gpOf(u)?.club_name)).join(", ")}</span></p>
    <p class="small">Ton effectif : ${["GK", "DEF", "MID", "ATT"].map((p) => `${pBadge(p)} ${cnt(p)}/${QUOTA[p]}`).join(" &nbsp; ")}</p>
    ${posFilter()}<table style="margin-top:8px"><tr><th>Poste</th><th>Joueur</th><th>Note</th><th></th></tr>
    ${pool.map((p) => `<tr><td>${pBadge(p.position)}</td><td>${esc(p.name)}</td><td>${rBadge(p.rating)}</td><td class="right"><button data-act="pick" data-id="${p.id}" ${myTurn && cnt(p.position) < QUOTA[p.position] ? "" : "disabled"}>Choisir</button></td></tr>`).join("")}</table>
    <p>${hostForce()}</p></div>`;
}

function trainingPanel() {
  const g = me(), slots = 1 + g.lvl_training;
  if (g.ready) return waitBox();
  const r = [...myRoster()].sort((a, b) => b.rating - a.rating);
  const total = [...S.ui.sel].reduce((s, id) => s + trainCost(r.find((p) => p.id === id)?.rating ?? 0), 0);
  return `<div class="card"><h2>Entraînement</h2><p class="muted">Choisis jusqu'à <b>${slots}</b> joueur(s) à faire progresser de +1 (coût ≈ 1,5 M€ × nouvelle note). Estimation : <b>${total} M€</b> sur ${Number(g.budget)} M€.</p>
    <table>${r.map((p) => `<tr><td><input type="checkbox" data-act="toggle" data-set="sel" data-id="${p.id}" data-max="${slots}" ${S.ui.sel.has(p.id) ? "checked" : ""} ${p.rating >= 10 || (!S.ui.sel.has(p.id) && S.ui.sel.size >= slots) ? "disabled" : ""}></td><td>${pBadge(p.position)}</td><td>${esc(p.name)}</td><td>${rBadge(p.rating)} → ${Math.min(10, p.rating + 1)}</td><td class="right muted">${p.rating >= 10 ? "max" : trainCost(p.rating) + " M€"}</td></tr>`).join("")}</table>
    <p><button class="ok" data-act="submit">Valider et être prêt</button></p></div>`;
}

function scoutingPanel() {
  const g = me(), slots = 1 + g.lvl_scouting;
  if (g.ready) return waitBox();
  const free = S.G.pl.filter((p) => !p.owner_id && !p.is_star && (S.view.filter === "ALL" || p.position === S.view.filter)).sort((a, b) => b.rating - a.rating);
  const r = [...myRoster()].sort((a, b) => a.rating - b.rating);
  return `<div class="card"><h2>Recrutement</h2><p class="muted">Signe jusqu'à <b>${slots}</b> agent(s) libre(s) au prix de leur valeur, et/ou vends des joueurs (moitié du prix). Les moins bien classés de la saison passée sont servis en premier. Effectif max : 22.</p>
    <h3>Agents libres</h3>${posFilter()}
    <table style="margin-top:8px">${free.map((p) => `<tr><td><input type="checkbox" data-act="toggle" data-set="sign" data-id="${p.id}" data-max="${slots}" ${S.ui.sign.has(p.id) ? "checked" : ""} ${!S.ui.sign.has(p.id) && S.ui.sign.size >= slots ? "disabled" : ""}></td><td>${pBadge(p.position)}</td><td>${esc(p.name)}</td><td>${rBadge(p.rating)}</td><td class="right">${value(p.rating)} M€</td></tr>`).join("") || `<tr><td class="muted">Aucun agent libre.</td></tr>`}</table>
    <h3>Mon effectif — à vendre</h3>
    <table>${r.map((p) => `<tr><td><input type="checkbox" data-act="toggle" data-set="sell" data-id="${p.id}" data-max="99" ${S.ui.sell.has(p.id) ? "checked" : ""}></td><td>${pBadge(p.position)}</td><td>${esc(p.name)}</td><td>${rBadge(p.rating)}</td><td class="right">+${Math.floor(value(p.rating) / 2)} M€</td></tr>`).join("")}</table>
    <p><button class="ok" data-act="submit">Valider et être prêt</button></p></div>`;
}

function investPanel() {
  const g = me();
  if (g.ready) return waitBox();
  return `<div class="card"><h2>Investissements</h2><p class="muted">Une amélioration par bâtiment et par intersaison (niveau max 3). Coût : 20, 35 puis 50 M€.</p>
    <table>${Object.entries(BUILD).map(([k, [label, desc]]) => { const lvl = g["lvl_" + k]; return `<tr><td><input type="checkbox" data-act="toggle" data-set="build" data-id="${k}" data-max="99" ${S.ui.build.has(k) ? "checked" : ""} ${lvl >= 3 ? "disabled" : ""}></td>
      <td><b>${label}</b> <span class="muted">niveau ${lvl}/3</span><br><span class="muted small">${desc}</span></td><td class="right">${lvl >= 3 ? "max" : 5 + 15 * (lvl + 1) + " M€"}</td></tr>`; }).join("")}</table>
    <p><button class="ok" data-act="submit">Valider et être prêt</button></p></div>`;
}

function deadlinePanel() {
  const g = me(), star = S.G.pl.find((p) => p.is_star);
  if (g.ready) return waitBox(`<p class="muted">Ton offre : ${S.ui.bid} M€</p>`);
  return `<div class="card"><h2>Deadline day</h2>${star ? `<p>Un joueur exceptionnel est sur le marché :</p>
    <p style="font-size:18px">${pBadge(star.position)} <b>${esc(star.name)}</b> ${rBadge(star.rating)}</p>
    <p class="muted">Enchère à l'aveugle : la plus haute offre l'emporte (en cas d'égalité, le moins bien classé gagne). Offre de 0 = tu passes. Budget : ${Number(g.budget)} M€.</p>
    <label>Ton offre (M€)</label><input id="bid" type="number" min="0" max="${Number(g.budget)}" value="${S.ui.bid}" style="max-width:160px">`
    : `<p class="muted">Pas de joueur à enchérir.</p>`}
    <p><button class="ok" data-act="submit">Valider et être prêt</button></p></div>`;
}

function matchPanel() {
  const { game } = S.G, g = me(), uid = S.session.user.id;
  const pair = game.state.schedule[game.round - 1].find(([a, b]) => a === uid || b === uid);
  const opp = pair ? (pair[0] === uid ? pair[1] : pair[0]) : null;
  const header = `<div class="card"><h2>Journée ${game.round}/5</h2><p>Adversaire : <b>${opp ? esc(gpOf(opp)?.club_name) : "Équipe fantôme"}</b> ${opp ? "" : `<span class="muted small">(niveau ${12 + game.season - 1})</span>`}</p></div>`;
  if (g.ready) return header + waitBox();
  const roster = myRoster(), healthy = roster.filter((p) => p.injured <= 0).sort((a, b) => ["GK", "DEF", "MID", "ATT"].indexOf(a.position) - ["GK", "DEF", "MID", "ATT"].indexOf(b.position) || b.rating - a.rating);
  const L = S.ui.lineup, F = FORMS[S.ui.formation];
  const all = [L.gk, ...L.def, ...L.mid, ...L.att].filter(Boolean);
  const dup = (id) => all.filter((x) => x === id).length > 1;
  const sel = (line, i, cur) => `<select data-bind="slot" data-line="${line}" data-i="${i}" class="${cur && dup(cur) ? "dup" : ""}">
    <option value="">— choisir —</option>${healthy.map((p) => `<option value="${p.id}" ${p.id === cur ? "selected" : ""}>${p.position} ${p.rating} · ${esc(p.name)}</option>`).join("")}</select>`;
  const slots = (label, line, n) => Array.from({ length: n }, (_, i) => `<div class="slot"><span class="muted small">${label}${n > 1 ? " " + (i + 1) : ""}</span>${sel(line, i, line === "gk" ? L.gk : L[line][i])}</div>`).join("");
  const injured = roster.filter((p) => p.injured > 0);
  return header + `<div class="card"><div class="grid g2">
      <div><label>Formation</label><select data-bind="formation">${Object.keys(FORMS).map((f) => `<option ${f === S.ui.formation ? "selected" : ""}>${f}</option>`).join("")}</select></div>
      <div><label>Tactique (secrète jusqu'au coup de sifflet)</label><select data-bind="tactic">${Object.entries(TACTICS).map(([k, v]) => `<option value="${k}" ${k === S.ui.tactic ? "selected" : ""}>${v}</option>`).join("")}</select></div></div>
    <h3 style="margin-top:14px">Composition</h3>
    ${slots("Gardien", "gk", 1)}${slots("Déf.", "def", F[0])}${slots("Mil.", "mid", F[1])}${slots("Att.", "att", F[2])}
    ${injured.length ? `<p class="inj">Blessés : ${injured.map((p) => `${esc(p.name)} (${p.injured})`).join(", ")}</p>` : ""}
    <p class="muted small">Un joueur hors de son poste perd 2 points de note (3 dans les buts).</p>
    <div class="row"><button data-act="autolineup">Composition auto</button><button class="ok" data-act="submit" ${all.length !== 11 || new Set(all).size !== 11 ? "disabled" : ""}>Valider et être prêt</button></div></div>`;
}

function finishedPanel() {
  const w = gpOf(S.G.game.state.winner);
  return `<div class="card center"><h2>🎉 Partie terminée</h2><p style="font-size:20px"><b>${esc(w?.club_name)}</b> (${esc(w?.display_name)}) remporte SuperManager !</p>
    <p class="muted">${w?.gloire} points de gloire · ${w?.titles} titre(s)</p></div>` + resultsPanel();
}

// ---------- Actions ----------
const val = (id) => document.getElementById(id)?.value ?? "";
const A = {
  login: () => run(async () => {
    const { error } = await sb.auth.signInWithPassword({ email: val("email").trim(), password: val("password") });
    if (error) throw new Error(error.message);
  }),
  signup: () => run(async () => {
    const email = val("email").trim(), password = val("password");
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) throw new Error(error.message);
    if (!data.session) {
      const r = await sb.auth.signInWithPassword({ email, password });
      if (r.error) throw new Error("Compte créé. Vérifie ta boîte mail pour confirmer l'adresse, puis connecte-toi.");
    }
  }),
  logout: () => sb.auth.signOut(),
  create: () => run(async () => {
    const r = await api({ action: "create_game", displayName: val("c-name"), clubName: val("c-club"),
      settings: { maxPlayers: +val("c-max"), startBudget: +val("c-budget"), targetGloire: +val("c-target") } });
    location.hash = "#/game/" + r.gameId;
  }),
  join: () => run(async () => {
    const r = await api({ action: "join_game", code: val("j-code"), displayName: val("j-name"), clubName: val("j-club") });
    location.hash = "#/game/" + r.gameId;
  }),
  start: () => run(async () => { await api({ action: "start_game", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  leave: () => run(async () => { await api({ action: "leave_lobby", gameId: S.G.game.id }); location.hash = "#/"; }),
  tab: (el) => { S.view.tab = el.dataset.tab; render(); },
  filter: (el) => { S.view.filter = el.dataset.f; render(); },
  openmatch: (el) => { const id = +el.dataset.id; S.view.openMatch = S.view.openMatch === id ? null : id; render(); },
  pick: (el) => run(async () => { await api({ action: "draft_pick", gameId: S.G.game.id, playerId: el.dataset.id }); await loadGame(S.G.game.id); }),
  toggle: (el) => {
    const set = S.ui[el.dataset.set], id = el.dataset.id;
    if (set.has(id)) set.delete(id); else if (set.size < +el.dataset.max) set.add(id);
    render();
  },
  autolineup: () => { S.ui.lineup = autoLineup(myRoster(), S.ui.formation); render(); },
  unready: () => run(async () => { await api({ action: "unready", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  force: () => run(async () => { await api({ action: "force_advance", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  submit: () => run(async () => {
    const ph = S.G.game.phase, u = S.ui;
    const payload = ({
      training: { ids: [...u.sel] }, scouting: { sign: [...u.sign], sell: [...u.sell] }, invest: { build: [...u.build] },
      deadline: { bid: +(val("bid") || 0) }, match: { formation: u.formation, tactic: u.tactic, lineup: u.lineup },
    })[ph];
    if (ph === "deadline") u.bid = payload.bid;
    await api({ action: "submit", gameId: S.G.game.id, payload });
    toast("Choix enregistrés ✓");
    await loadGame(S.G.game.id);
  }),
};
$app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.tagName === "INPUT") return;
  A[el.dataset.act]?.(el);
});
$app.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.act === "toggle") return A.toggle(el);
  const b = el.dataset.bind;
  if (!b) return;
  if (b === "formation") { S.ui.formation = el.value; S.ui.lineup = autoLineup(myRoster(), el.value); }
  if (b === "tactic") S.ui.tactic = el.value;
  if (b === "slot") {
    const { line, i } = el.dataset;
    if (line === "gk") S.ui.lineup.gk = el.value || null; else S.ui.lineup[line][+i] = el.value || null;
  }
  render();
});

// ---------- Routage / session ----------
async function route() {
  if (!S.session) return render();
  const m = location.hash.match(/^#\/game\/(.+)$/);
  if (m) await loadGame(m[1]);
  else { unsubscribe(); S.G = null; S.home = null; render(); await loadHome(); }
}
window.addEventListener("hashchange", route);
sb.auth.onAuthStateChange((_ev, session) => { S.session = session; route(); });
sb.auth.getSession().then(({ data }) => { S.session = data.session; route(); });
