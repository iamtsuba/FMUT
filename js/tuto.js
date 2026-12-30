// Tutoriel guidé (PC uniquement) : bulles explicatives avec projecteur sur les éléments de l'écran.
// Actif sur la 1re partie solo, puis à la demande (case « Tutoriel activé » à la création d'une partie solo, ou « Revoir le tutoriel » dans les Paramètres).
const KEY = (gid) => `fmut_tuto_${gid}`;
const isPC = () => !window.matchMedia("(max-width: 900px)").matches;
const load = (gid) => { try { return JSON.parse(localStorage.getItem(KEY(gid)) || "null"); } catch { return null; } };
const save = (gid, st) => { try { localStorage.setItem(KEY(gid), JSON.stringify(st)); } catch {} };

export const tutoSeen = () => { try { return !!localStorage.getItem("fmut_tuto_seen"); } catch { return true; } };
export function tutoEnable(gid) { try { localStorage.setItem("fmut_tuto_seen", "1"); } catch {} save(gid, { on: true, intro: false, phases: {}, live: false }); }
export function tutoRestart(gid) { tutoEnable(gid); run = null; hide(); }

// ---- Étapes -------------------------------------------------------------------------------------------------------------
const MAIN = ".mainc > :not(.row):not(.tabs):not(.stepper):not(.actbar):not(.mclose)";
const INTRO = [
  { k: "intro_0", t: "👋 Bienvenue dans FMUT !", x: "Je vais te présenter chaque zone de l'écran, de gauche à droite, puis le bouton pour lancer le dé. Tu peux m'arrêter quand tu veux avec « Passer le tutoriel » et me relancer dans ⚙️ Paramètres." },
  { k: "intro_1", sel: ".stepper", side: "right", t: "🗺️ La saison, étape par étape", x: "Ce panneau à gauche montre où en est la partie : tirage de l'ordre, couleurs, draft, puis chaque intersaison (bilan, entraînement, recrutement, formation, investissements, mercato) et enfin les matchs de la saison. L'étape en cours est en surbrillance." },
  { k: "intro_2", sel: ".lside .clubcard", side: "right", t: "🏟️ Ton club", x: "Le nom de ton club, ta couleur, ton numéro de joueur (J1, J2…) et ton budget en M€. L'argent sert à acheter des joueurs, payer les salaires et améliorer tes infrastructures." },
  { k: "intro_3", sel: ".lside .bcard", side: "right", t: "🏗️ Tes infrastructures", x: "Stade, centre d'entraînement, recruteurs, centre de formation et coaching. Tu les améliores à l'étape « Investissements » : ce sont des gains durables (revenus, entraînements, tirages de joueurs, jeunes…)." },
  { k: "intro_4", sel: ".lside .ftile", side: "right", t: "📋 Ta formation", x: "Ta formation du moment (ici 4-3-3). Tu la modifies avant chaque match : formation, 11 joueurs sur le terrain et tactique." },
  { k: "intro_5", sel: "#topmid", side: "bottom", t: "⏳ Qui a validé ?", x: "Les pastilles de couleur sont les managers. Le jeu avance quand tout le monde a validé son étape. En solo, les IA jouent toutes seules. L'hôte peut aussi forcer la suite." },
  { k: "intro_6", sel: MAIN, side: "bottom", t: "🎯 Le panneau central : ce que tu dois faire", x: "C'est ici que tout se joue. Le bandeau en haut résume l'étape en cours et ce qu'il faut faire ; en dessous, tu trouves l'écran de l'étape (ici le tirage de l'ordre). Les onglets Accueil, Effectif, Budget, Calendrier, Résultats et Classement apparaissent plus tard dans la partie." },
  { k: "intro_7", sel: ".logcard", side: "left", t: "📜 Le journal", x: "À droite, tout ce qui se passe dans la partie : actions des managers, résultats, offres, blessures… C'est la mémoire de la saison." },
  { k: "intro_8", sel: "#rulesbtn, #chat-btn", side: "left", t: "📖 Règles et 💬 chat", x: "En bas à droite : le livre ouvre les règles complètes du jeu, et la bulle ouvre le chat avec les autres managers." },
  { k: "intro_9", sel: ".actbar", side: "top", t: "🎲 Lance ton dé !", x: "Et voilà le bouton d'action de l'étape : chaque manager lance un dé, le plus grand chiffre devient Joueur 1 et commence la draft. En cas d'égalité, les managers à égalité relancent. À toi de jouer : clique sur « Lancer mon dé » !" },
];
const TIPS = {
  draft: "Il te faut au minimum 1 gardien, 3 défenseurs, 3 milieux et 3 attaquants dans ton effectif de 16. Appuie longtemps sur une carte (ou survole-la) pour la voir en grand.",
  finance: "Rien à faire ici sauf lire le bilan : primes, salaires et revenus du stade. Si ton budget est négatif, tu devras vendre des joueurs.",
  training: "Choisis tes joueurs à entraîner : chaque entraînement coûte de l'argent et lance 2 dés. Les joueurs de faible note progressent plus facilement.",
  scouting: "Tire des joueurs au hasard par poste, regarde leur note puis décide d'acheter ou de passer. Tu peux aussi vendre des joueurs de ton effectif.",
  academy: "Place des jeunes (ou des joueurs de note 1 à 5) sur les places du centre de formation : ils y prennent de la valeur et rapportent un bonus en fin de saison.",
  invest: "Améliore au maximum 2 bâtiments, ou prends le Coaching seul pour acheter une carte Staff : tu l'attaches ensuite à un joueur de l'onglet Effectif et il gagne son bonus de note jusqu'à la fin de la saison. Réfléchis à ton budget avant de valider.",
  mercato: "Achète, vends, échange ou prête des joueurs aux autres managers. En solo, les IA te font des offres : tu peux les accepter ou refuser.",
  deadline: "Dernier jour du mercato : à ton tour, choisis un poste, un joueur est mis aux enchères en direct pendant 30 secondes. Le plus offrant l'emporte.",
  match: "Avant chaque match : ouvre ta formation, place 11 joueurs (1 gardien + 10), choisis ta tactique, puis valide. Tout reste secret jusqu'au coup de sifflet.",
  mini: "Comme le mercato, mais à mi-saison : c'est le moment de corriger ton équipe avant les matchs retour (blessés, suspendus, besoin d'un poste).",
};
const PHASE_SEL = { draft: ".mdl", match: ".ftile" };
const LIVE = [
  { k: "live_0", sel: ".mv.live", t: "⚽ Le match en direct", x: "Chaque match commence par un duel des milieux, puis les managers jouent tour par tour : une attaque, une défense… Le score évolue à chaque action." },
  { k: "live_1", t: "🎲 Attaquer et défendre", x: "À ton tour, lance les dés pour attaquer : ton total (notes + liens + tactique + bonus) est comparé à celui de la défense adverse. Ton Game Changer se déclenche tout seul quand les postes concernés sont engagés ; tu peux aussi poser ta carte Boost." },
  { k: "live_2", t: "🔁 Remplacements", x: "Tu peux remplacer un joueur en glissant un remplaçant sur le terrain. Un joueur blessé ou expulsé ne peut plus jouer. Bon match !" },
];

// Textes modifiables depuis l'Admin Mode (table supermanager_tuto) : { clé: { title, body } }
let OV = {};
export const tutoSetOverrides = (rows) => { OV = {}; for (const r of rows || []) OV[r.k] = { title: r.title, body: r.body }; };
const ov = (st) => { const o = st.k && OV[st.k]; return o ? { ...st, t: o.title || st.t, x: o.body || st.x } : st; };
const phaseBody = (g) => `${g.what}${g.todo ? `\n\n👉 ${g.todo}` : ""}`;
// Liste de tous les textes (valeurs d'origine) pour l'écran d'édition
export function tutoDefaults(guide) {
  const out = [];
  INTRO.forEach((st) => out.push({ k: st.k, group: "Présentation de l'écran", title: st.t, body: st.x }));
  for (const [ph, g] of Object.entries(guide || {})) {
    if (ph === "finished" || ph === "lobby") continue;
    out.push({ k: "ph_" + ph, group: "Phases de jeu", title: `${g.ico} ${g.title}`, body: phaseBody(g) });
    if (TIPS[ph]) out.push({ k: "tip_" + ph, group: "Conseils par phase", title: "💡 Conseil", body: TIPS[ph] });
  }
  LIVE.forEach((st) => out.push({ k: st.k, group: "Match en direct", title: st.t, body: st.x }));
  return out.map((d) => ({ ...d, custom: !!OV[d.k], curTitle: OV[d.k]?.title ?? d.title, curBody: OV[d.k]?.body ?? d.body }));
}

// ---- Moteur -------------------------------------------------------------------------------------------------------------
let run = null; // { gid, key, steps, i, done: fn }
let root = null;

function hide() { root?.remove(); root = null; }

function stepsFor(gid, phase, guide, st) {
  if (!st.intro) return { key: "intro", steps: INTRO.map(ov), done: (s) => { s.intro = true; if (phase === "order") s.phases.order = true; } };
  if (!st.live && document.querySelector(".mv.live")) return { key: "live", steps: LIVE.map(ov), done: (s) => { s.live = true; } };
  const g = guide?.[phase];
  if (g && !st.phases[phase] && phase !== "finished" && !document.querySelector(".mv.live")) {
    const steps = [ov({ k: "ph_" + phase, sel: PHASE_SEL[phase], side: "right", t: `${g.ico} ${g.title}`, x: phaseBody(g) })];
    if (TIPS[phase]) steps.push(ov({ k: "tip_" + phase, t: "💡 Conseil", x: TIPS[phase] }));
    return { key: "ph_" + phase, steps, done: (s) => { s.phases[phase] = true; } };
  }
  return null;
}

function place(spot, bub, el, side, els, dim) {
  bub.style.width = Math.min(380, window.innerWidth - 24) + "px";
  const W = window.innerWidth, H = window.innerHeight, bw = bub.offsetWidth, bh = bub.offsetHeight, m = 14;
  if (!el) { dim.style.clipPath = "none"; spot.style.cssText = "left:50%;top:50%;width:0;height:0;box-shadow:0 0 0 9999px rgba(2,6,16,.78);border:0"; bub.style.left = `${(W - bw) / 2}px`; bub.style.top = `${(H - bh) / 2}px`; return; }
  el.scrollIntoView?.({ block: "nearest" });
  const rs = els.map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0);
  const r = rs.length > 1 ? { left: Math.min(...rs.map((q) => q.left)), top: Math.min(...rs.map((q) => q.top)), right: Math.max(...rs.map((q) => q.right)), bottom: Math.max(...rs.map((q) => q.bottom)) } : el.getBoundingClientRect(), pad = 6;
  r.width = r.right - r.left; r.height = r.bottom - r.top;
  { const l = r.left - pad, t = r.top - pad, rr = r.right + pad, bb = r.bottom + pad, W2 = window.innerWidth, H2 = window.innerHeight;
    dim.style.clipPath = `polygon(evenodd, 0 0, ${W2}px 0, ${W2}px ${H2}px, 0 ${H2}px, 0 0, ${l}px ${t}px, ${l}px ${bb}px, ${rr}px ${bb}px, ${rr}px ${t}px, ${l}px ${t}px)`; }
  spot.style.cssText = `left:${r.left - pad}px;top:${r.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
  const tryPos = { right: [r.right + m + pad, r.top], left: [r.left - bw - m - pad, r.top], bottom: [r.left, r.bottom + m + pad], top: [r.left, r.top - bh - m - pad] };
  let [x, y] = tryPos[side || "bottom"];
  const fits = (px, py) => px >= 8 && py >= 8 && px + bw <= W - 8 && py + bh <= H - 8;
  if (!fits(x, y)) { let ok = false; for (const s of ["right", "left", "bottom", "top"]) { const [px, py] = tryPos[s]; if (fits(px, py)) { x = px; y = py; ok = true; break; } } if (!ok) { x = r.left + (r.width - bw) / 2; y = r.top + Math.min(40, Math.max(0, r.height - bh - 8)); } }
  bub.style.left = `${Math.max(8, Math.min(W - bw - 8, x))}px`; bub.style.top = `${Math.max(8, Math.min(H - bh - 8, y))}px`;
}

const e = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function paint(dir = 1) {
  if (!run) return hide();
  while (run.steps[run.i]?.sel && !document.querySelector(run.steps[run.i].sel) && run.i > 0 && run.i < run.steps.length - 1) run.i += dir;
  const s = run.steps[run.i], last = run.i === run.steps.length - 1;
  if (!root) { root = document.createElement("div"); root.id = "tuto"; document.body.appendChild(root); root.addEventListener("click", onClick); }
  const html = `<div class="tdim"></div><div class="tspot"></div><div class="tbub"><div class="tcount">${run.i + 1} / ${run.steps.length}</div><h3>${e(s.t)}</h3><p>${e(s.x).replace(/\n\n/g, "</p><p>")}</p>
    <div class="trow"><button class="ghost" data-t="skip">Passer le tutoriel</button><span class="tsp"></span>${run.i > 0 ? `<button class="ghost" data-t="prev">← Précédent</button>` : ""}<button class="primary" data-t="next">${last ? "Compris ✓" : "Suivant →"}</button></div></div>`;
  if (root._k !== run.key + run.i) { root.innerHTML = html; root._k = run.key + run.i; }
  const spot = root.querySelector(".tspot"), bub = root.querySelector(".tbub"), el = s.sel ? document.querySelector(s.sel) : null, els = s.sel ? [...document.querySelectorAll(s.sel)] : [];
  place(spot, bub, el, s.side, els, root.querySelector(".tdim"));
}

function onClick(e) {
  const b = e.target.closest("[data-t]"); if (!b || !run) return;
  const st = load(run.gid) || { on: true, intro: false, phases: {} };
  if (b.dataset.t === "skip") { st.on = false; save(run.gid, st); run = null; hide(); return; }
  if (b.dataset.t === "prev") { run.i = Math.max(0, run.i - 1); paint(-1); return; }
  if (run.i < run.steps.length - 1) { run.i++; paint(); return; }
  run.done(st); save(run.gid, st); run = null; hide(); setTimeout(() => window.dispatchEvent(new Event("tuto-next")), 300);
}

// Appelée à la fin de chaque render()
let last = {};
export function tutoSync(a) {
  last = a || {}; const { gid, phase, guide } = last;
  if (!isPC() || !gid) { if (run || root) { run = null; hide(); } return; }
  const st = load(gid);
  if (!st || !st.on) { if (run || root) { run = null; hide(); } return; }
  if (document.getElementById("dicefx")) return; // animation en cours : on attend
  if (!run) {
    const nx = stepsFor(gid, phase, guide, st); if (!nx || !nx.steps.length) return hide();
    run = { gid, key: nx.key, steps: nx.steps, i: 0, done: nx.done };
  }
  paint();
}
window.addEventListener("resize", () => { if (run) paint(); });
window.addEventListener("tuto-next", () => tutoSync(last));
