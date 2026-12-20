// Football Manager Ultimate Team (FMUT) — règles complètes du jeu (affichées dans la fenêtre « Règles »)
// Chaque section : { id, ico, title, html }. Les illustrations sont des SVG en ligne.

const C = { gold: "#f5c842", ok: "#2fb344", or: "#f5a524", blue: "#4f8cff", red: "#e5484d", mut: "#8fa0c8", txt: "#e8ecf8", pit: "#1f7a3d", pit2: "#1a6a35", card: "#0f1730", line: "#2a3a66" };
const svg = (w, h, inner, cap) => `<figure class="rfig"><svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" font-family="system-ui,sans-serif">${inner}</svg>${cap ? `<figcaption>${cap}</figcaption>` : ""}</figure>`;
const T = (x, y, t, o = {}) => `<text x="${x}" y="${y}" fill="${o.c || C.txt}" font-size="${o.s || 13}" font-weight="${o.w || 500}" text-anchor="${o.a || "middle"}">${t}</text>`;
const box = (x, y, w, h, fill, stroke, r = 10) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke || "none"}" stroke-width="2"/>`;
const arrow = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${C.mut}" stroke-width="2" marker-end="url(#ar)"/>`;
const defs = `<defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${C.mut}"/></marker></defs>`;

// --- Illustrations ---
const imgFlow = () => svg(860, 190, defs + [
  ["🎲", "Tirage", "ordre"], ["🎨", "Couleurs", "club"], ["📋", "Draft", "16 joueurs"],
].map((s, i) => box(10 + i * 112, 12, 100, 70, C.card, C.line) + T(60 + i * 112, 40, s[0], { s: 22 }) + T(60 + i * 112, 60, s[1], { w: 700 }) + T(60 + i * 112, 75, s[2], { c: C.mut, s: 11 })).join("") +
  box(350, 96, 500, 84, "#0b1a14", C.ok) + T(600, 114, "Puis, à chaque saison :", { c: C.ok, w: 700 }) +
  [["💶", "Bilan"], ["🏋️", "Entraîn."], ["🔎", "Recrut."], ["🏗️", "Invest."], ["⚡", "Mercato"]].map((s, i) => T(385 + i * 92, 142, s[0], { s: 22 }) + T(385 + i * 92, 162, s[1], { s: 11, c: C.mut })).join("") +
  box(350, 12, 500, 70, "#1a1530", C.gold) + T(600, 34, "Saison : matchs aller → Mini-Mercato → matchs retour", { c: C.gold, w: 700 }) +
  T(600, 58, "⚽ chaque match se joue en direct, tour par tour", { c: C.mut, s: 12 }) + T(600, 74, "puis classement, primes et points de gloire", { c: C.mut, s: 12 }) +
  arrow(340, 47, 349, 47) + arrow(600, 84, 600, 95), "Le déroulé d'une partie : on prépare l'équipe une fois, puis on enchaîne saisons et intersaisons.");

const imgCard = () => svg(560, 250, `
  <g transform="translate(20,10)">${box(0, 0, 150, 220, "#fff4f4", C.red, 14)}
  ${T(75, 28, "DUPONT", { c: C.red, s: 13, w: 800 })}${T(75, 78, "7", { c: C.red, s: 52, w: 900 })}
  <circle cx="38" cy="112" r="14" fill="#2a56c8"/><circle cx="112" cy="112" r="14" fill="#c8102e"/>
  ${T(75, 168, "MIL", { c: C.red, s: 14, w: 800 })}${T(36, 205, "💶 3M", { c: C.red, s: 12, w: 700 })}${T(114, 205, "💰 40M", { c: C.red, s: 12, w: 700 })}</g>
  ${[["Nom du joueur", 30, 28, 40], ["La note de 1 à 10 : sa force", 65, 66, 90], ["Pays (gauche) et club (droite)", 112, 112, 150], ["Son poste (GK, DEF, MIL ou ATT)", 168, 168, 200], ["Salaire par saison · valeur", 205, 205, 230]].map((l) => `<line x1="175" y1="${l[2]}" x2="215" y2="${l[3] - 0}" stroke="${C.mut}" stroke-dasharray="3 3"/>` + T(222, l[3] + 4, l[0], { a: "start", s: 13 })).join("")}`,
  "Une carte joueur : tout ce qu'il faut savoir d'un coup d'œil. La couleur de la carte dépend de la note.");

const pitchBase = (w, h) => box(0, 0, w, h, C.pit, "#0c3a20", 12) + `<rect x="${w / 2 - 1}" y="8" width="2" height="${h - 16}" fill="#ffffff55"/><circle cx="${w / 2}" cy="${h / 2}" r="${h * 0.18}" fill="none" stroke="#ffffff55" stroke-width="2"/>`;
const imgPitch = () => {
  const P = { G: [40, 130], D1: [110, 40], D2: [110, 100], D3: [110, 160], D4: [110, 220], M1: [200, 70], M2: [200, 130], M3: [200, 190], A1: [290, 50], A2: [290, 130], A3: [290, 210] };
  const L = [["G", "D2", 1], ["G", "D3", 1], ["D1", "D2", 0], ["D2", "D3", 0], ["D3", "D4", 0], ["M1", "M2", 2], ["M2", "M3", 1], ["A1", "A2", 1], ["A2", "A3", 0], ["M1", "A1", 1], ["M2", "A2", 2], ["M3", "A3", 0], ["D1", "M1", 0], ["D4", "M3", 1]];
  const col = (v) => (v === 2 ? C.ok : v === 1 ? C.or : "#ffffff44");
  return svg(340, 260, pitchBase(340, 260) + L.map(([a, b, v]) => `<line x1="${P[a][0]}" y1="${P[a][1]}" x2="${P[b][0]}" y2="${P[b][1]}" stroke="${col(v)}" stroke-width="${v ? 4 : 2}"/>`).join("") +
    Object.values(P).map(([x, y]) => `<rect x="${x - 14}" y="${y - 18}" width="28" height="36" rx="5" fill="#fff" stroke="#222"/>`).join("") +
    T(200, 253, "formation 4-3-3", { s: 11, c: "#ffffffcc" }),
    "Un 4-3-3 avec ses traits : trait <b style='color:#f5a524'>orange</b> = lien +1, trait <b style='color:#2fb344'>vert</b> = lien +2, trait pâle = aucun lien (joueurs sans point commun).");
};
const imgLinks = () => svg(560, 150, [["Même pays OU même club", C.or, "+1", "🇫🇷", "🇫🇷", "#2a56c8", "#c8102e"], ["Même pays ET même club", C.ok, "+2", "🇫🇷", "🇫🇷", "#2a56c8", "#2a56c8"], ["Rien en commun", "#ffffff44", "0", "🇫🇷", "🇧🇷", "#2a56c8", "#c8102e"]].map((r, i) => {
  const y = 12 + i * 46;
  return box(10, y, 540, 40, C.card, C.line, 8) + `<rect x="24" y="${y + 5}" width="22" height="30" rx="4" fill="#fff"/><rect x="150" y="${y + 5}" width="22" height="30" rx="4" fill="#fff"/><line x1="46" y1="${y + 20}" x2="150" y2="${y + 20}" stroke="${r[1]}" stroke-width="5"/>` +
    T(98, y + 16, r[2], { c: r[1] === "#ffffff44" ? C.mut : r[1], w: 900, s: 14 }) + T(34, y + 32, r[3], { s: 11 }) + T(161, y + 32, r[4], { s: 11 }) + `<circle cx="34" cy="${y + 12}" r="4" fill="${r[5]}"/><circle cx="161" cy="${y + 12}" r="4" fill="${r[6]}"/>` + T(190, y + 25, r[0], { a: "start", w: 600 });
}).join(""), "Un lien relie deux joueurs voisins sur le terrain. Ses points s'ajoutent au total quand les deux jouent ensemble.");

const imgDuel = () => svg(560, 190, box(10, 10, 255, 130, C.card, C.blue) + box(295, 10, 255, 130, C.card, C.red) +
  T(137, 34, "Équipe A", { c: C.blue, w: 800 }) + T(422, 34, "Équipe B", { c: C.red, w: 800 }) +
  [["Notes des milieux", "13", "16"], ["Liens", "+1", "+2"], ["Tactique", "+1", "+1"]].map((r, i) => T(24, 58 + i * 20, r[0], { a: "start", s: 12, c: C.mut }) + T(250, 58 + i * 20, r[1], { a: "end", w: 700 }) + T(309, 58 + i * 20, r[0], { a: "start", s: 12, c: C.mut }) + T(536, 58 + i * 20, r[2], { a: "end", w: 700 })).join("") +
  T(137, 134, "TOTAL 15", { w: 900, s: 16 }) + T(422, 134, "TOTAL 19 ✔", { w: 900, s: 16, c: C.gold }) +
  T(280, 168, "B gagne le duel : il attaque en premier et reçoit une carte Boost.", { s: 13 }), "Le duel des milieux : on additionne, le plus haut total gagne.");

const imgTurn = () => svg(600, 200, defs + box(10, 20, 270, 130, "#1b1020", C.red) + box(320, 20, 270, 130, "#0f1a2e", C.blue) +
  T(145, 44, "🗡️ ATTAQUE", { c: C.red, w: 800 }) + T(455, 44, "🛡️ DÉFENSE", { c: C.blue, w: 800 }) +
  T(145, 70, "1 à 3 joueurs", { w: 700 }) + T(145, 88, "milieux ou attaquants", { c: C.mut, s: 12 }) + T(145, 118, "total 14", { s: 22, w: 900, c: C.gold }) +
  T(455, 70, "1 à 3 joueurs", { w: 700 }) + T(455, 88, "gardien, défenseurs ou milieux", { c: C.mut, s: 12 }) + T(455, 118, "total 14", { s: 22, w: 900, c: C.gold }) +
  arrow(282, 85, 318, 85) + T(300, 70, "contre", { s: 11, c: C.mut }) +
  T(300, 176, "Attaque 14 = Défense 14 → égalité → la défense gagne, pas de but.", { s: 13 }) + T(300, 194, "But seulement si l'attaque est STRICTEMENT supérieure.", { s: 13, c: C.gold, w: 700 }), "Un tour de jeu : une attaque face à une défense.");

const die = (x, y, n, c = "#fff") => {
  const dots = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[n];
  return `<rect x="${x}" y="${y}" width="34" height="34" rx="7" fill="${c}" stroke="#222" stroke-width="1.5"/>` + dots.map(([dx, dy]) => `<circle cx="${x + 17 + dx * 8}" cy="${y + 17 + dy * 8}" r="3.2" fill="#222"/>`).join("");
};
const imgDice = () => svg(560, 120, [1, 2, 3, 4, 5, 6].map((n, i) => die(10 + i * 44, 14, n) + T(27 + i * 44, 66, { 1: "🩹", 2: "🚑", 3: "·", 4: "·", 5: "·", 6: "🟥" }[n], { s: 16 })).join("") +
  [1, 2, 3, 4, 5, 6].map((n, i) => die(300 + i * 40, 14, n, "#cfe3ff").replace(/width="34" height="34"/, 'width="30" height="30"')).join("") + T(137, 100, "Dé 1 — à tout moment", { w: 700 }) + T(415, 100, "Dé 2 — après le dé adverse", { w: 700 }), "Chaque manager a deux dés par match : il n'est jamais obligé de les lancer.");

const imgTimeline = () => svg(600, 120, defs + [["⚔️", "Duel des\nmilieux"], ["🗡️", "Attaque"], ["🛡️", "Défense"], ["⚽", "But ?"], ["🔁", "Tour\nsuivant"]].map((s, i) => box(8 + i * 118, 14, 104, 64, C.card, C.line) + T(60 + i * 118, 42, s[0], { s: 22 }) + s[1].split("\n").map((l, k) => T(60 + i * 118, 62 + k * 12, l, { s: 11, c: C.mut })).join("") + (i < 4 ? arrow(114 + i * 118, 46, 124 + i * 118, 46) : "")).join("") +
  T(300, 108, "Le défenseur devient l'attaquant du tour suivant, jusqu'à la fin du match.", { s: 12, c: C.mut }), "Le fil d'un match.");

// --- Cartes Staff : effet réel en match, selon que la carte est jouée sur une attaque ou sur une défense ---
const STAFF_ROWS = [
  ["Rémi Castaldi", "Coach offensif", 18, "+3", "—"], ["Anselm Brecht", "Coach défensif", 18, "—", "+3"], ["Tomasz Wirth", "Analyste vidéo", 12, "+2", "—"],
  ["Hanae Mizuno", "Entraîneur des gardiens", 12, "—", "+2"], ["Gaspard Lunel", "Préparateur physique", 15, "+1", "+1"], ["Odile Brandão", "Nutritionniste", 12, "—", "+1"],
  ["Mikael Sorensen", "Tacticien (relance)", 16, "+1", "+1"], ["Léonie Gauthier", "Stratège (2 relances)", 28, "+2", "+2"], ["Amara Diallo", "Directeur sportif", 30, "+2", "+2"],
  ["Joao Pessoa", "Ancien international", 18, "+2", "—"], ["Stefan Holm", "Capitaine historique", 16, "—", "+2"], ["Dario Kessler", "Entraîneur fou", 12, "+4", "−2"],
  ["Pavel Novak", "Maître du bunker", 12, "−2", "+4"], ["Luca Verdi", "Maestro du milieu", 13, "−1", "—"], ["Rosa Benítez", "Cheffe des supporters", 10, "—", "−1"],
  ["Hector Daval", "Délégué du club", 12, "égalité = but", "—"], ["Dolores Vidal", "Coach du milieu", 18, "—", "—"], ["Inès Marchetti", "Psychologue du sport", 12, "—", "—"],
];
const staffTable = () => `<table class="rtab"><tr><th>Carte</th><th>Coût</th><th>Jouée sur une attaque</th><th>Jouée sur une défense</th></tr>${STAFF_ROWS.map((r) => `<tr><td><b>${r[0]}</b><br><span class="muted small">${r[1]}</span></td><td>${r[2]} M€</td><td>${r[3]}</td><td>${r[4]}</td></tr>`).join("")}</table>
<p class="muted small">Les cartes dont le seul bonus concerne le milieu (Coach du milieu, Psychologue) n'ont pour l'instant aucun effet pendant les tours de jeu, et le bonus « milieu » des autres cartes n'est pas pris en compte non plus. Le Délégué ne joue qu'en attaque : à égalité, c'est but.</p>`;

export const RULES_SECTIONS = [
  { id: "intro", ico: "🎮", title: "Le jeu en 2 minutes", html: `<p><b>Football Manager Ultimate Team (FMUT)</b> est un jeu de gestion de club de football, de 2 à 6 managers. Tu recrutes, tu entraînes, tu gères ton budget, puis tu joues tes matchs en direct contre les autres.</p><p>L'essentiel en 5 points :</p><ul><li><b>Une partie</b> = plusieurs saisons. Chaque saison : une <b>intersaison</b> (bilan, entraînement, recrutement, investissements, Mercato) puis des <b>matchs</b>.</li><li><b>Les matchs</b> se jouent en direct, tour par tour : une attaque contre une défense, avec des dés.</li><li><b>Le classement</b> donne des points de <b>gloire</b> et de l'argent.</li><li><b>Le premier</b> à atteindre la gloire cible gagne la partie.</li><li>Le hasard : les <b>dés</b> (entraînement, matchs), les joueurs tirés au recrutement et les enchères.</li></ul><p>Astuce : utilise la barre de recherche pour retrouver une règle (par exemple « lien », « blessure », « salaire », « contre-offre »).</p>` },
  { id: "but", ico: "🏆", title: "But du jeu et fin de partie", html: `<p>Après chaque saison, tu gagnes autant de <b>points de gloire</b> que de points marqués au classement (3 par victoire, 1 par nul). La gloire s'additionne : 7 points en saison 1 puis 3 en saison 2 = 10 de gloire. Le 1er de la saison gagne aussi un <b>titre</b>.</p><p><b>La partie s'arrête</b> à la fin d'une saison dès qu'un manager atteint la <b>gloire cible</b> (40 par défaut, réglée par l'hôte entre 20 et 100). Sinon elle s'arrête après <b>8 saisons</b> : le vainqueur a le plus de gloire, puis le plus de titres, puis le plus gros budget.</p><p><b>Le prix du succès :</b> quand un manager remporte son 3e titre (puis son 6e…), 3 de ses joueurs au hasard (note de 6 à 10) demandent à partir. Ils sont mis en vente au Mercato à 2× le prix de leur carte (bandeau « Veut partir »). Leur manager peut aussi les proposer à un manager en <b>vente</b> ou en <b>prêt avec option / obligation d'achat</b> ; mais pas de vente directe au club fantôme, pas de prêt simple et pas d'échange initié par lui. Les autres managers peuvent lui faire des offres (achat, prêt avec option / obligation, échange), et les managers IA en font nettement plus pour ces joueurs. Les invendus restent au club mais ne jouent pas la saison suivante (ils sont à nouveau en vente au Mini-Mercato). S'ils sont encore là en fin de saison, leur note baisse de 2 et ils peuvent rejouer.</p><p><b>Quand un vainqueur est désigné</b>, tous les managers voient une animation des <b>10 records de la partie</b> (toutes saisons confondues : défense la plus perméable, meilleure attaque, plus gros dépensier, joueurs les plus différents, lancers du dé n°1, blessures, cartons rouges, joueur star le plus fidèle, plus gros prix payé, joueur le plus utilisé). Tu peux la revoir avec « 🎬 Revoir l'animation » ; les records restent affichés sur l'Accueil. La partie est ensuite <b>archivée</b> (filtre « 🗄 Archivé » sur la page d'accueil) : on peut l'ouvrir, mais pas lancer de nouvelle saison. Le créateur peut aussi <b>archiver</b> une partie à tout moment avec le bouton « 🗄 Archiver » de la liste « Mes parties » : plus personne ne peut y jouer et l'animation de fin de partie se débloque. Seul le créateur voit alors le bouton « ▶ Réactiver » (à côté de « Supprimer ») : la partie reprend exactement là où elle s'était arrêtée.</p><p><b>En solo</b>, après l'animation, un message propose de <b>continuer en doublant la gloire cible</b> (et 8 saisons de plus). Si tu acceptes, la partie reprend ; sinon elle est terminée et archivée.</p>` },
  { id: "cartes", ico: "🃏", title: "Les cartes joueurs", html: `${imgCard()}
    <ul><li><b>Note</b> : de 1 (faible) à 10 (immense). C'est la force du joueur dans le jeu. Elle peut évoluer à l'entraînement.</li>
    <li><b>Poste</b> : gardien (GK), défenseur (DEF), milieu (MIL) ou attaquant (ATT). Certains joueurs réels ont aussi un poste secondaire, avec sa propre note : la carte prend alors la couleur du poste occupé et son contour garde la couleur du poste principal.</li>
    <li><b>Pays et club</b> : ils servent aux <b>liens</b> (voir plus bas).</li>
    <li><b>Salaire</b> (💶) : ce que le joueur coûte chaque saison. <b>Valeur</b> (💰) : son prix de transfert.</li></ul>
    <table class="rtab"><tr><th>Note</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th><th>8</th><th>9</th><th>10</th></tr>
    <tr><td>Salaire (M€)</td><td>0,25</td><td>0,5</td><td>1</td><td>2</td><td>3</td><td>4</td><td>5</td><td>7,5</td><td>10</td><td>15</td></tr>
    <tr><td>Valeur (M€)</td><td>2,5</td><td>5</td><td>7,5</td><td>10</td><td>15</td><td>30</td><td>40</td><td>50</td><td>75</td><td>100</td></tr></table>
    <p><b>Jouer hors de son poste</b> : un joueur fictif perd 2 points de note (3 s'il est mis dans les buts). Un joueur réel ne peut jouer que sur ses postes (principal ou secondaire).</p>` },
  { id: "deroule", ico: "🗺️", title: "Déroulé d'une partie", html: `${imgFlow()}
    <p>Au début, on fait <b>une seule fois</b> le tirage de l'ordre, le choix des couleurs et la draft. Ensuite la partie alterne <b>intersaison</b> (7 étapes : bilan, entraînement, recrutement, centre de formation, investissements, Mercato, dernier jour du mercato) et <b>saison</b> (les matchs). Chaque étape (sauf le dernier jour du mercato) est <b>simultanée</b> : tout le monde fait ses choix en parallèle puis clique sur « Prêt ». Dès que tous sont prêts, l'étape se résout. L'hôte peut forcer la suite si quelqu'un tarde, et l'état est sauvegardé : on peut jouer chacun à son rythme.</p>` },
  { id: "tirage", ico: "🎲", title: "Tirage de l'ordre et couleurs", html: `
    <p>Chaque manager lance un dé, l'un après l'autre : le plus grand chiffre devient <b>Joueur 1</b>, le suivant <b>Joueur 2</b>, etc. En cas d'égalité, seuls les managers à égalité relancent, jusqu'à départage complet.</p>
    <p>Dans l'ordre du tirage, chacun choisit ensuite ses <b>couleurs</b> parmi 6 (chaque combinaison ne peut être prise qu'une fois). Elles habillent ton club sur le terrain.</p>
    <p>À chaque nouvelle saison, l'ordre <b>tourne d'un cran</b> : le Joueur 1 devient le dernier, le Joueur 2 devient Joueur 1, etc.</p>` },
  { id: "draft", ico: "📋", title: "La draft : composer son équipe de départ", html: `
    <p>Le budget de départ est de <b>120 M€</b> (réglable de 60 à 300). La draft se déroule en autant de <b>pools</b> que de managers. Un pool = <b>16 cartes</b> (2 gardiens, 5 défenseurs, 5 milieux, 4 attaquants), de notes 3 à 9 le plus souvent.</p>
    <ul><li>Dans chaque pool, on choisit une carte à tour de rôle jusqu'à épuisement.</li>
    <li>Le Joueur 1 ouvre le pool 1, le Joueur 2 ouvre le pool 2, etc. : chacun termine avec exactement <b>16 joueurs</b>.</li>
    <li>Tu dois finir avec au minimum <b>1 gardien, 3 défenseurs, 3 milieux et 3 attaquants</b>. Le jeu refuse un choix qui rendrait ces minimums impossibles.</li></ul>` },
  { id: "finance", ico: "💶", title: "Intersaison 1 — Bilan et salaires", html: `
    <p>Au début de chaque saison (sauf la première), le club encaisse les <b>revenus du stade</b> : 15 M€ × niveau du stade. Puis il paie les <b>salaires</b> de tout l'effectif.</p>
    <p><b>Il est impossible d'être dans le rouge.</b> Si tu ne peux pas payer, tu dois <b>vendre de 1 à 5 joueurs</b> (il t'en reste 11 au minimum). Ils sont proposés aux autres managers à <b>75 %</b> de leur valeur ; les invendus partent à un <b>club fantôme à 50 %</b>. Si le budget reste insuffisant, on recommence.</p>
    <p>Les primes de fin de saison sont versées juste avant (voir « Fin de saison »).</p>` },
  { id: "training", ico: "🏋️", title: "Intersaison 2 — Entraînement", html: `
    <p>Tu peux entraîner <b>1 joueur + 1 par niveau du centre d'entraînement</b>. Cela coûte <b>1,5 M€ × (note + 1)</b>, arrondi à l'entier supérieur. Pour chaque joueur, <b>2 dés</b> sont lancés :</p>
    <table class="rtab"><tr><th>Total des 2 dés</th><th>Résultat</th></tr><tr><td>inférieur ou égal à la note du joueur</td><td>+0 (aucun progrès)</td></tr><tr><td>au-dessus de sa note, jusqu'à 10</td><td><b>+1</b></td></tr><tr><td>11</td><td><b>−1</b> (il régresse)</td></tr><tr><td>12</td><td><b>+2</b></td></tr></table>
    <p>Tu paies <b>100 %</b> du coût si la note évolue (en plus ou en moins) et <b>50 %</b> si elle ne change pas. La note maximum est 10 : un joueur à 10 ne s'entraîne plus. Plus un joueur est fort, moins il progresse facilement.</p>` },
  { id: "scouting", ico: "🔎", title: "Intersaison 3 — Recrutement", html: `
    <p>Tes recruteurs te proposent des joueurs <b>au hasard</b>. Tu as <b>1 tirage + 1 par niveau des recruteurs</b>. Pour chaque tirage, tu choisis le <b>poste</b> (GK, DEF, MIL ou ATT), tu découvres le joueur, puis tu peux l'acheter à sa <b>valeur</b> ou le laisser. Chaque manager reçoit des joueurs différents.</p>
    <p>Tu peux aussi <b>vendre</b> des joueurs de ton effectif à <b>50 %</b> de leur valeur. L'effectif est limité à <b>22 joueurs</b>.</p>` },
  { id: "centre", ico: "🎓", title: "Intersaison 4 — Formation (centre de formation)", html: `
    <p>Le <b>Centre de formation</b> (mode optionnel, choisi à la création de la partie) s'améliore dans « Investissements » (comme le Stade, il compte dans la limite de 2 bâtiments par intersaison). Au début de l'étape <b>Formation</b>, des <b>jeunes te sont proposés</b> ; tu remplis les <b>places du centre</b> avec ceux que tu veux garder ou avec des joueurs de ton effectif.</p>
    <table class="rtab"><tr><th>Niveau</th><th>Jeunes proposés</th><th>Places du centre</th></tr>
    <tr><td>Gratuit</td><td>1 : note 1 à 2</td><td>Place 1 : <b>+1</b> en fin de saison · revente <b>70 %</b></td></tr>
    <tr><td>20 M€</td><td>2 : note 1 à 2 et note 2 à 3</td><td>Place 1 : <b>+1</b> · Place 2 : <b>+2</b> · revente <b>85 %</b></td></tr>
    <tr><td>35 M€</td><td>2 : note 2 à 3 et note 3 à 4</td><td>Place 1 : <b>+1</b> · Places 2 et 3 : <b>+2</b> · revente <b>100 %</b></td></tr>
    <tr><td>50 M€</td><td>2 : note 2 à 4 et note 3 à 5</td><td>Places 1 et 2 : <b>+2</b> · Place 3 : <b>+3</b> · revente <b>120 %</b></td></tr></table>
    <ul><li><b>Les jeunes proposés</b> sont de vrais joueurs (ou des cartes « JR » de retraités, voir plus bas) tirés parmi les cartes encore disponibles. Ceux que tu ne places pas sont <b>remis en jeu</b>.</li>
    <li><b>Seuls les joueurs de note 1 à 5</b> peuvent entrer au centre : les jeunes proposés ou des joueurs de ton effectif (hors prêtés et retraités). Un joueur déjà au centre peut y rester même si sa note dépasse ensuite 5.</li>
    <li><b>Au centre</b> : le joueur ne compte plus dans tes 22, ne joue pas, son salaire est payé, et il prend <b>le bonus de sa place</b> en fin de saison. Tu peux le laisser au centre d'une saison à l'autre ou le reprendre dans l'effectif.</li>
    <li><b>Revente</b> : un joueur placé au centre peut être revendu (bouton 💰) à un pourcentage de sa <b>valeur estimée</b> selon le niveau du centre (70 % à 120 %), pendant l'intersaison.</li>
    <li>Un joueur du centre ne peut être ni prêté, ni échangé. Il doit te rester au moins 11 joueurs dont un gardien, et pas plus de 22.</li></ul>` },
  { id: "retraites", ico: "👴", title: "Mode Retraités", html: `
    <p>Option choisie à la création de la partie. <b>À partir de la saison 3</b>, au début de chaque saison, <b>0, 1 ou 2 joueurs par équipe</b> (30 %, 60 % et 10 % de chances) jouent leur dernière saison avant la retraite. Seuls les joueurs de <b>note supérieure à 6</b> (7 et plus) peuvent être tirés au sort.</p>
    <ul><li><b>Dernière saison</b> : le joueur gagne <b>+2</b> et sa carte prend un <b>contour gris</b> (animation au début de l'entraînement).</li>
    <li><b>Intouchable</b> : il ne peut <b>en aucun cas être vendu</b> (ni au club fantôme, ni au recrutement, ni au Mercato, ni à un autre manager), ni <b>échangé</b>, ni <b>prêté</b> (simple, option ou obligation), ni envoyé au centre de formation. Il reste dans ton équipe jusqu'à sa retraite, en fin de saison.</li>
    <li><b>En fin de saison</b>, les retraités quittent leur équipe (un joueur retraité encore prêté est retiré du prêt). Leur carte est remise en jeu sous le nom « NOM <b>JR</b> » avec une note égale à <b>l'ancienne note ÷ 3, arrondie au plus bas</b> (minimum 1). Exemple : MALDINI (note 8) devient MALDINI JR (note 2).</li>
    <li>Les cartes « JR » ne sont accessibles que par le <b>Centre de formation</b>, pour tous les managers : elles sont proposées en priorité quand leur note correspond à celle d'un jeune proposé par le niveau du centre.</li>
    <li>Un joueur « JR » <b>ne prend jamais sa retraite</b>. Dès que sa note atteint <b>6</b>, il perd son « JR » et devient un joueur normal (sans le suffixe), mais il garde sa nouvelle note.</li></ul>` },
  { id: "invest", ico: "🏗️", title: "Intersaison 4 — Investissements et Coaching", html: `
    <p>Tu peux améliorer <b>2 bâtiments au maximum parmi Stade, Centre d'entraînement, Recruteurs et Centre de formation</b> à chaque intersaison, jusqu'au <b>niveau 3</b>, <b>ou bien choisir le Coaching seul</b>. Coût : <b>20 M€</b> (niveau 1), <b>35 M€</b> (niveau 2), <b>50 M€</b> (niveau 3).</p>
    <ul><li><b>Stade</b> : revenus de début de saison de +15 M€ (niv. 1), +30 M€ (niv. 2), +45 M€ (niv. 3).</li>
    <li><b>Centre d'entraînement</b> : +1 joueur entraîné par niveau.</li>
    <li><b>Recruteurs</b> : +1 tirage de joueur par niveau.</li>
    <li><b>Centre de formation</b> : des jeunes te sont proposés chaque saison et tu remplis les places du centre (voir « Formation »).</li>
    <li><b>Coaching</b> : pas de niveau. Le choisir est <b>gratuit mais définitif</b> et grise Stade, Entraînement, Recruteurs et Centre de formation pour cette intersaison. On te propose alors <b>2 cartes Staff</b> tirées au hasard ; tu peux en acheter <b>0 ou 1</b> et tu ne paies que la carte. La carte reste à toi jusqu'à ce que tu la joues dans un match. Voir « Cartes Staff ».</li></ul>
    <p>Tu ne peux jamais dépenser plus que ton budget.</p>` },
  { id: "encheres", ico: "⚡", title: "Intersaison 5 — Dernier jour du mercato (enchères)", html: `
    <p>Les enchères se jouent <b>en direct</b>. Chaque manager choisit à son tour un <b>poste</b> : un joueur de ce poste (note de <b>1 à 10</b>, au hasard) est alors mis aux enchères pendant <b>30 secondes</b>.</p>
    <ul><li>La <b>mise de départ</b> est la valeur du joueur (ex. note 9 = 75 M€ minimum).</li>
    <li>Une enchère dans les <b>10 dernières secondes</b> remet le chrono à 10 secondes.</li>
    <li>Le gagnant paie son offre. Sans enchère, le joueur repart sans club.</li>
    <li>Le bouton <b>« Pas intéressé »</b> : si tous les managers (hors meneur) le cliquent, l'enchère se termine aussitôt.</li>
    <li>L'ordre des tours est Joueur 1, 2, 3… puis <b>Joueur 1 rejoue</b> : lui seul a deux tours.</li></ul>` },
  { id: "avantmatch", ico: "📝", title: "Avant le match : formation, composition, tactique", html: `${imgPitch()}
    <p>Avant chaque match, tu prépares <b>en secret</b> (l'adversaire ne voit rien avant le coup d'envoi) :</p>
    <ul><li>une <b>formation</b> : 4-3-3, 4-4-2, 3-5-2, 4-5-1, 3-4-3 ou 5-3-2 (défenseurs-milieux-attaquants) ;</li>
    <li>une <b>composition</b> : 1 gardien et 10 joueurs de champ aux emplacements de la formation (clique un joueur puis un emplacement, ou glisse-dépose). Les autres joueurs de ton effectif sont tes <b>remplaçants</b> ;</li>
    <li>une <b>tactique</b> (tableau ci-dessous) ;</li>
    <li>ton <b>capitaine</b>, si tu as une carte Capitaine (voir « Fin de saison »).</li></ul>
    <table class="rtab"><tr><th>Tactique</th><th>Milieu</th><th>Quand tu attaques</th><th>Quand tu défends</th></tr>
    <tr><td>Offensif</td><td>0</td><td>+2</td><td>−2</td></tr><tr><td>Défensif</td><td>0</td><td>−2</td><td>+2</td></tr><tr><td>Équilibré</td><td>+1</td><td>0</td><td>0</td></tr><tr><td>Contrôle</td><td>+2</td><td>−1</td><td>−1</td></tr></table>
    <p><b>Rapport sur l'adversaire</b> : sur l'Accueil, avant chaque match, un rapport sur ton prochain adversaire montre sa <b>dernière formation</b> sur un terrain (avec les liens), ses <b>5 derniers résultats</b>, vos <b>5 dernières confrontations</b>, les cartes de ses <b>3 meilleurs joueurs</b>, son <b>classement de la saison</b> et son <b>classement général de gloire</b>. La formation affichée est celle de son dernier match : ce qu'il prépare pour ce match reste secret.</p><p><b>Mes compositions</b> : tu peux enregistrer une composition (formation, 11 joueurs, tactique, capitaine) sous un nom, la recharger plus tard, ou l'enregistrer <b>par-dessus</b> une composition existante avec le bouton 💾.</p><p>Chaque manager reçoit une carte <b>Game Changer</b> tirée au hasard parmi 20 : un bonus ou un malus sur un ou deux postes (défense, milieu, attaque), ou aucun effet. Elle est révélée après le duel des milieux. Le bouton de jeu de la carte est désactivé si elle ne peut aider aucun des joueurs sélectionnés (la carte n'est alors pas consommée).</p><p>Tu peux la jouer une seule fois, quand tu veux. Si tu ne la joues pas, elle se déclenche d'office à ton dernier appel du poste concerné (ou à ton dernier appel doublé, milieu + attaque ou milieu + défense, pour les cartes à deux postes). <i>L'ange s'est envolé</i> (+2 défense) et <i>Crucifié, crucifié..</i> (−2 défense) sont automatiques dès que ton gardien défend.</p>
    <ul>
      <li><b>Défense</b> : <i>La lumière est venue de Laurent Blanc</i> (+2), <i>I love this game</i> (+1), <i>On a bien défendu… sauf quand ils ont marqué</i> (−1), <i>Naaaaaan ! Oh non, pas ça</i> (−2).</li>
      <li><b>Milieu</b> : <i>Va y mon petit</i> (+2), <i>Muscle ton jeu, Robert</i> (+1), <i>I recup the ball</i> (−1), <i>Oh non Zinedine, pas ça...</i> (−2).</li>
      <li><b>Attaque</b> : <i>Vous êtes pas content ? Triplé</i> (+3), <i>Il va venir lui faire l'amour sans préliminaire</i> (+2), <i>Moi tu m'parles pas d'âge</i> (+1), <i>Il vient de vidanger une occasion</i> (−1), <i>Tu es le joueur le plus nul de la planète</i> (−2).</li>
      <li><b>Milieu + attaque</b> : <i>Le football il a changé</i> (+1 / +1), <i>La roue tourne va tourner</i> (−1 / −1).</li>
      <li><b>Milieu + défense</b> : <i>C'est le gâteau sur la cerise</i> (+1 / +1), <i>On a perdu car on n’a pas gagné</i> (−1 / −1).</li>
      <li><b>Sans effet</b> : <i>Inconsciemment, il faut pas s'endormir</i>.</li>
    </ul>` },
  { id: "liens", ico: "🔗", title: "Les liens entre joueurs", html: `${imgLinks()}
    <p>Sur le terrain, des traits relient les joueurs voisins de ta formation. Quand <b>deux joueurs reliés jouent ensemble</b> (dans le duel des milieux, ou dans la même attaque ou la même défense), ils ajoutent des points à ton total :</p>
    <ul><li><b>+1</b> (trait orange) s'ils ont le <b>même pays OU le même club</b> ;</li><li><b>+2</b> (trait vert) s'ils ont le <b>même pays ET le même club</b> ;</li><li>rien s'ils n'ont aucun point commun.</li></ul>
    <p>Les liens se recalculent tout de suite quand tu changes de formation ou que tu déplaces un joueur. Pense à placer côte à côte des joueurs qui se connaissent !</p>` },
  { id: "duel", ico: "⚔️", title: "Le match, étape 1 : le duel des milieux", html: `${imgDuel()}
    <p>Quand tous les managers ont validé, les matchs se jouent <b>en direct, tour par tour</b>. Chaque match commence par un duel automatique :</p>
    <p><b>Total d'une équipe = notes de ses milieux + liens entre milieux + bonus de tactique « milieu »</b> (le Game Changer ne compte pas dans ce duel). Le plus haut total gagne.</p>
    <p>En cas d'égalité parfaite : l'équipe avec <b>le plus de liens</b> gagne ; si les liens sont égaux, celle qui a la <b>meilleure somme de notes sans les liens</b> ; si c'est encore égal, <b>un dé</b> départage (on relance jusqu'à une différence).</p>
    <p>Le vainqueur <b>attaque en premier</b> et reçoit une <b>carte Boost</b> (voir plus bas).</p>` },
  { id: "boost", ico: "⚡", title: "La carte Boost", html: `
    <p>Le vainqueur du duel des milieux tire une carte Boost : <b>+1 (60 %), +2 (30 %), +3 (9 %), +4 (1 %)</b>.</p>
    <p>Tu la poses <b>à tout moment du match</b> sur un joueur de ton équipe : sa note augmente de la valeur de la carte <b>pour tout le match</b> (un éclair ⚡ apparaît sur sa carte). Clique sur le bouton Boost, puis sur le joueur.</p>` },
  { id: "gamechanger", ico: "🎴", title: "La carte Game Changer (toutes les possibilités)", html: `
    <p>Avant chaque match, chaque manager reçoit <b>une carte Game Changer tirée au hasard parmi 20</b>. Elle ajoute (ou retire) des points à ton total sur un ou deux postes : <b>défense, milieu, attaque</b>. Tu peux la jouer <b>une seule fois par match</b>. Elle est révélée après le duel des milieux.</p>
    <h4>Comment elle se déclenche</h4>
    <ul>
      <li><b>À la main</b> : sur ton tour, clique sur le bouton <b>Game Changer</b> pour l'armer, puis lance ton attaque ou ta défense : le bonus s'ajoute au total de <b>cette confrontation</b> (la ligne « GC » du panneau des notes). Tu peux la désarmer tant que tu n'as pas lancé l'action.</li>
      <li><b>D'office</b> : si tu ne l'as pas jouée, elle se déclenche toute seule à ton <b>dernier appel du poste concerné</b> (dernière attaque pour une carte d'attaque, dernière défense pour une carte de défense, dernier appel d'un milieu pour une carte de milieu). Pour une carte à deux postes (milieu + attaque ou milieu + défense), c'est au <b>dernier appel doublé</b>, sinon au dernier appel du poste. Elle est aussi déclenchée à ta toute dernière action du match.</li>
      <li><b>Cartes du gardien</b> (<i>L'ange s'est envolé</i> et <i>Crucifié, crucifié..</i>) : elles se déclenchent <b>d'office dès que ton gardien est engagé en défense</b>. Tu ne peux ni les armer ni les retenir.</li>
      <li><b>Carte inutile</b> : le bouton est grisé si la carte ne peut rien changer pour les joueurs engagés (par exemple une carte d'attaque sur une défense) : elle n'est alors pas consommée. Une carte sans effet n'est jamais imposée.</li>
      <li><b>Attaque annulée</b> (changement de décision, remplacement…) : si ton Game Changer avait été joué sur cette action, il <b>revient en main</b>.</li>
      <li>Une carte à malus peut aussi être jouée ou subie d'office : elle compte quand même (−1, −2…). Le Game Changer <b>ne compte pas dans le duel des milieux</b>.</li>
    </ul>
    <h4>Les 20 cartes</h4>
    <table class="rtab"><tr><th>Type</th><th>Carte</th><th>Effet</th></tr>
    <tr><td rowspan="2">Gardien (auto)</td><td>L'ange s'est envolé</td><td>+2 défense</td></tr><tr><td>Crucifié, crucifié..</td><td>−2 défense</td></tr>
    <tr><td rowspan="4">Défense</td><td>La lumière est venue de Laurent Blanc</td><td>+2</td></tr><tr><td>I love this game</td><td>+1</td></tr><tr><td>On a bien défendu… sauf quand ils ont marqué</td><td>−1</td></tr><tr><td>Naaaaaan ! Oh non, pas ça</td><td>−2</td></tr>
    <tr><td rowspan="4">Milieu</td><td>Va y mon petit</td><td>+2</td></tr><tr><td>Muscle ton jeu, Robert</td><td>+1</td></tr><tr><td>I recup the ball</td><td>−1</td></tr><tr><td>Oh non Zinedine, pas ça...</td><td>−2</td></tr>
    <tr><td rowspan="5">Attaque</td><td>Vous êtes pas content ? Triplé</td><td>+3</td></tr><tr><td>Il va venir lui faire l'amour sans préliminaire</td><td>+2</td></tr><tr><td>Moi tu m'parles pas d'âge</td><td>+1</td></tr><tr><td>Il vient de vidanger une occasion</td><td>−1</td></tr><tr><td>Tu es le joueur le plus nul de la planète</td><td>−2</td></tr>
    <tr><td rowspan="2">Milieu + attaque</td><td>Le football il a changé</td><td>+1 milieu / +1 attaque</td></tr><tr><td>La roue tourne va tourner</td><td>−1 milieu / −1 attaque</td></tr>
    <tr><td rowspan="2">Milieu + défense</td><td>C'est le gâteau sur la cerise</td><td>+1 milieu / +1 défense</td></tr><tr><td>On a perdu car on n’a pas gagné</td><td>−1 milieu / −1 défense</td></tr>
    <tr><td>Sans effet</td><td>Inconsciemment, il faut pas s'endormir</td><td>0</td></tr></table>
    <p>Pour une carte à deux postes, le bonus du milieu ne s'applique que si <b>au moins un milieu est engagé</b> dans l'action.</p>` },
  { id: "tours", ico: "🗡️", title: "Le match, étape 2 : attaques et défenses", html: `${imgTimeline()}${imgTurn()}
    <p>Le match est une suite de <b>tours</b>. Un tour = <b>une attaque</b> d'une équipe contre <b>une défense</b> de l'autre.</p>
    <ul><li><b>Attaque</b> : l'attaquant choisit <b>1 à 3 joueurs</b> non utilisés, uniquement des <b>milieux et des attaquants</b>.</li>
    <li><b>Défense</b> : le défenseur voit le total de l'attaque, puis choisit <b>1 à 3 joueurs</b> non utilisés parmi le <b>gardien, les défenseurs et les milieux</b>. Les attaquants ne défendent jamais.</li>
    <li><b>Minimum de défenseurs</b> : face à une attaque à <b>2 joueurs</b>, il faut au moins <b>1 défenseur</b> ; face à une attaque à <b>3 joueurs</b>, au moins <b>2 défenseurs</b> (si tu n'en as plus assez de disponibles, tu envoies tous ceux qui restent).</li>
    <li><b>Total</b> = somme des notes des joueurs engagés + liens entre eux + bonus de tactique (attaque ou défense) + Game Changer si tu le joues sur cette confrontation + carte Staff jouée.</li>
    <li><b>But</b> si le total d'attaque est <b>strictement supérieur</b> à celui de la défense. À égalité, la défense l'emporte.</li>
    <li>Après le tour, les joueurs engagés sont <b>utilisés</b> (grisés) : ils ne rejouent plus, sauf s'ils sont remplacés par un joueur du banc. Le <b>défenseur devient l'attaquant</b> du tour suivant, qu'il y ait eu but ou non.</li>
    <li>Une animation montre chaque attaque, chaque défense (cartes et liens) et chaque but.</li></ul>
    <p><b>Fin du match</b> : quand plus personne ne peut attaquer ni remplacer. Une équipe sans attaquant disponible <b>passe la main</b> ; deux passes de suite terminent le match. L'équipe fantôme (s'il y en a une) joue seule.</p>` },
  { id: "banc", ico: "🔁", title: "Remplacements, formation et déplacements en match", html: `
    <ul><li><b>Remplacements</b> : <b>5 remplaçants maximum par match, répartis sur 3 sessions au plus</b> (une session = une de tes phases d’attaque ou de défense : si tu remplaces pendant une attaque, puis une défense, puis une autre attaque, tu n’as plus le droit à aucun remplacement). Clique sur un remplaçant (bandeau sous le terrain), puis sur le joueur du terrain qu'il remplace. Un joueur déjà utilisé ne peut pas revenir (sauf avec le dé 2, résultat 6). Le banc des deux équipes est visible.</li>
    <li><b>Changer de système</b> : <b>une seule fois par match</b> (boutons « Système » en haut du terrain), avec les 11 joueurs déjà sur le terrain, replacés à leur poste naturel.</li>
    <li><b>Glisser-déposer</b> : tu peux faire glisser un joueur sur un autre pour échanger leurs places. Les liens et les totaux sont recalculés immédiatement. C'est gratuit et illimité.</li></ul>` },
  { id: "des", ico: "🎲", title: "Les dés du match, blessures et cartons", html: `${imgDice()}
    <p>Chaque manager dispose de <b>2 dés par match</b>. Il n'est jamais obligé de les lancer. Les dés sont la <b>seule source de blessures et d'expulsions</b> du jeu.</p>
    <table class="rtab"><tr><th>Dé 1 (à tout moment)</th><th>Effet</th></tr>
    <tr><td>1</td><td>🩹 <b>Blessure légère</b> : tu choisis un joueur adverse, il est écarté pour ce match seulement.</td></tr>
    <tr><td>2</td><td>🚑 <b>Blessure grave</b> : tu choisis un joueur adverse, absent <b>toute la saison</b>, et sa note <b>baisse de 1</b> définitivement (une animation montre la carte et la note qui tombe). Mais ça entraîne un <b>carton rouge pour toi</b> : l'adversaire choisit un de tes joueurs, absent ce match et le suivant.</td></tr>
    <tr><td>3, 4, 5</td><td>Il ne se passe rien.</td></tr>
    <tr><td>6</td><td>🟥 <b>Carton rouge</b> : l'adversaire choisit un de tes joueurs, absent ce match et le suivant.</td></tr></table>
    <table class="rtab"><tr><th>Dé 2 (après le dé 1 de l’adversaire)</th><th>Effet</th></tr>
    <tr><td>1</td><td>+1 pour <b>chaque joueur</b> de ton équipe, jusqu'à la fin du match.</td></tr>
    <tr><td>2, 4, 5</td><td>Il ne se passe rien.</td></tr>
    <tr><td>3</td><td>📺 <b>Carte VAR</b> (dans ton Staff, valable pour ce match) : elle <b>annule un but encaissé</b>. À jouer sur le dernier but encaissé, tant qu'aucun nouveau tour n'a été joué (même si la main est déjà passée à l'adversaire). Animation « BUT ANNULÉ ».</td></tr>
    <tr><td>6</td><td>Un de tes joueurs grisés <b>revient sur le terrain</b> : tu le choisis.</td></tr></table>
    <p>Un joueur écarté est grisé et marqué (🩹 / 🚑 / 🟥) ; seul un remplaçant peut prendre sa place. Quand un dé demande un choix à l'adversaire, le match attend sa décision.</p>
    <p><b>Absences</b> : blessure légère = ce match ; carton rouge = ce match et le suivant ; blessure grave = jusqu'à la fin de la saison, avec −1 à la note du joueur. Un joueur absent ne peut pas être aligné. Il n'existe aucune autre blessure dans le jeu.</p>` },
  { id: "staff", ico: "🧢", title: "Les cartes Staff", html: `
    <p>Une carte Staff s'achète via le <b>Coaching</b> (voir « Investissements »). Elle t'appartient jusqu'à ce que tu la joues. Pendant un match, <b>avant d'attaquer ou de défendre</b>, tu peux la jouer : elle ajoute son bonus (ou son malus) à ce tour-là, puis elle est consommée. Une seule carte par tour.</p>
    ${staffTable()}` },
  { id: "spectateur", ico: "👀", title: "Spectateur : offrir un bonus", html: `
    <p>Avec un nombre impair de managers, un manager ne joue pas la journée : il est <b>prêt d'office</b> et assiste au match en <b>spectateur</b>. S'il y a plusieurs matchs, des boutons permettent de choisir lequel regarder.</p>
    <p><b>Une fois par match</b>, le spectateur peut cliquer sur un <b>titulaire</b> d'une des deux équipes : ce joueur gagne <b>+1</b> pour le reste du match. Une fenêtre prévient tout le monde et nomme le spectateur. À son <b>prochain match</b>, ce même joueur aura <b>−1</b> (pour ce match seulement).</p>` },
  { id: "ia", ico: "🤖", title: "Les managers IA (mode solo)", html: `
    <p>En solo, tu affrontes 3 managers IA (Alexandre, Thomas et David). Le niveau choisi (Faible 25 %, Moyen 50 %, Fort 75 %, Légendaire 100 %) règle la probabilité qu'ils appliquent leur stratégie complète pendant les matchs ; partout ailleurs (draft, finances, mercato…) ils jouent au niveau maximal.</p>
    <ul><li><b>Liens</b> : les IA Fortes et Légendaires composent leur onze en cherchant le meilleur total « notes + liens » (même pays / même club entre voisins du schéma) ; en Légendaire, les liens pèsent davantage, aussi dans la draft et les achats.</li>
    <li><b>Brassard de capitaine</b> : le capitaine d'une IA est de préférence un milieu bien relié. Quand il a déjà joué (grisé), l'IA donne le brassard au joueur qui va s'engager ; en Légendaire elle vérifie même si le bonus lui permet de gagner une confrontation.</li>
    <li><b>Remplacements</b> : en Légendaire, un titulaire déjà engagé laisse sa place au remplaçant qui renforce le plus la prochaine attaque ou défense, liens compris.</li>
    <li>Les IA ne sont pas parfaites : elles ne voient pas ta composition avant le coup d'envoi et elles refusent une offre qui profite davantage à l'autre manager qu'à elles.</li></ul>` },
  { id: "attente", ico: "⏳", title: "Attendre les autres managers", html: `<p>Quand le jeu attend la validation des managers, une barre en haut de la page montre qui a validé et qui joue encore. L'hôte y trouve le bouton pour forcer la suite.</p><p>Tu peux cliquer sur « Modifier mes choix » tant que tout le monde n'a pas fini. Dès que tous les managers ont validé, la phase est traitée et les choix ne sont plus modifiables.</p><p>Les boutons verts qui font avancer la partie sont toujours fixés en bas de l'écran, au centre.</p>` },
  { id: "points", ico: "📊", title: "Points, classement et départage", html: `
    <p>Victoire = <b>3 points</b>, nul = <b>1</b>, défaite = <b>0</b>. Le classement de la saison se fait aux points, puis à la <b>différence de buts</b>, puis aux <b>buts marqués</b>.</p>
    <p><b>Calendrier</b> : chaque manager affronte chacun des autres <b>une fois à l'aller</b> et <b>une fois au retour</b>. Les matchs d'une même journée se jouent en parallèle. Entre l'aller et le retour, il y a le Mini-Mercato.</p>` },
  { id: "mercato", ico: "🤝", title: "Mercato et Mini-Mercato : acheter, vendre, échanger, prêter", html: `<p>Deux fois par saison, les managers peuvent <b>acheter, vendre, échanger et prêter</b> des joueurs entre eux. C'est le même écran :</p><ul><li><b>Le Mercato</b> (intersaison, après les investissements) : un joueur prêté gagne un bonus de note (voir « Les prêts de joueurs »).</li><li><b>Le Mini-Mercato</b> (entre les matchs aller et retour) : bonus de prêt différents (voir « Les prêts de joueurs »).</li></ul><p>Sur l'accueil, « Entrer dans le Mercato » (ou « Mini Mercato ») ouvre la grande fenêtre. « Terminer » te déclare prêt. La phase se termine quand tous les managers ont terminé. Le journal indique toujours s'il s'agit du Mercato ou du Mini-Mercato.</p><p><b>La fenêtre a 3 zones :</b></p><ul><li><b>À gauche</b> : le marché des transferts, avec les offres ouvertes à tous. Un clic sur le prix achète ou emprunte le joueur.</li><li><b>Au centre</b> : ton équipe en haut, les équipes adverses en bas. Clique sur les joueurs qui t'intéressent.</li><li><b>À droite</b> : ton offre (elle s'adapte à ta sélection), puis les offres reçues et envoyées.</li></ul><p><b>Les couleurs du marché :</b></p><ul><li><b>vert</b> = vente (achat définitif) ;</li><li><b>orange</b> = prêt avec obligation d'achat ;</li><li><b>jaune</b> = prêt avec option d'achat ;</li><li><b>bleu clair</b> = prêt simple.</li></ul><p><b>Information :</b> avant de faire une offre, tu peux sélectionner un ou plusieurs joueurs d'un autre manager (sans rien donner) et cliquer sur « ℹ️ Information ». Il reçoit ta demande dans « Reçu » et répond : prix de vente, prêt simple, prêt avec option (prix), prêt avec obligation (prix), ou invendable. Sa réponse n'engage à rien, elle apparaît dans « Faits ». Les managers IA répondent tout seuls.</p><p><b>Faire une offre :</b> tes joueurs seuls = vente ou prêt. Ses joueurs seuls = achat ou prêt, avec un prix. Des joueurs des deux côtés = échange, avec de l'argent dans un sens ou dans l'autre.</p><p><b>Répondre à une offre :</b> tu peux ✓ accepter, ✕ refuser, ou faire une <b>↔ contre-offre</b>. Exemple : on te propose 20 M€ pour Vieri. Tu cliques sur ↔, tu tapes 30, et l'autre manager reçoit « Vieri contre 30 M€ ». Son offre de départ disparaît.</p><p>La contre-offre existe quand l'argent n'est que d'un seul côté (pas pour les échanges avec argent des deux côtés, ni pour les offres ouvertes à tous).</p><p><b>Coup de pouce (Mini-Mercato) :</b> le dernier du classement trouve 1 à 3 joueurs libres (note de 2 à 7) qu'il peut acheter au prix de leur carte. Les autres managers ne les voient pas.</p><p><b>Après un accord :</b> chaque club garde entre 11 et 22 joueurs dont un gardien, et personne ne peut être dans le rouge. Un joueur prêté ne peut être ni vendu ni échangé.</p>` },
  { id: "prets", ico: "🔁", title: "Les prêts de joueurs", html: `<p><b>Limite :</b> 3 joueurs prêtés et 3 joueurs empruntés par saison et par manager (les deux sont comptés séparément). Un joueur qui joue sa dernière saison (mode Retraités) ne peut jamais être prêté.</p><p>Pendant le Mercato ou le Mini-Mercato, tu peux demander un joueur en prêt, ou proposer le tien. Trois formules :</p><ul><li><b>Prêt simple</b> : le joueur rentre en fin de saison.</li><li><b>Option d'achat</b> : en fin de saison, l'emprunteur choisit de le garder (il paie le prix fixé) ou de le rendre.</li><li><b>Obligation d'achat</b> : en fin de saison, le joueur est acheté automatiquement (si le budget ne suffit pas, il rentre).</li></ul><p><b>Salaires :</b> au bilan de la saison suivante, le salaire d'un joueur prêté est payé par le <b>club qui l'a eu en prêt</b> (à la note qu'il avait pendant le prêt), et non par son propriétaire. Si le joueur est acheté en fin de prêt, il compte normalement dans l'effectif de son nouveau club.</p><p><b>Bonus de note</b> (la note maximale reste 10). Ils ne sont <b>pas les mêmes</b> au Mercato et au Mini-Mercato :</p><table class="rtab"><tr><th>Formule</th><th>Mercato (intersaison)</th><th>Mini-Mercato</th></tr><tr><td>Prêt simple</td><td><b>+2</b> tout de suite, retour avec <b>+0</b></td><td><b>+1</b> tout de suite, retour avec <b>+0</b></td></tr><tr><td>Prêt avec option</td><td><b>+1</b> tout de suite ; option levée <b>+1</b>, sinon retour avec <b>+2</b></td><td><b>+1</b> tout de suite ; option levée <b>+0</b>, sinon retour avec <b>+1</b></td></tr><tr><td>Prêt avec obligation</td><td><b>+1</b> tout de suite, puis <b>+2</b> en fin de saison</td><td><b>+1</b> tout de suite, puis <b>+1</b> en fin de saison</td></tr></table><p class="muted small">« En fin de saison » : à l'achat, ou au retour si les fonds manquent pour l'obligation.</p><p>Le propriétaire doit garder au moins 11 joueurs dont un gardien ; l'emprunteur ne peut pas dépasser 22 joueurs. Le retour des prêts se fait en fin de saison, après l'écran de résumé du dernier match.</p><p><b>Exemple avec un joueur de note 2, prêté au Mercato.</b> Le prix de l'option ou de l'obligation est celui fixé dans l'offre.</p><table class="rtab"><tr><th>Formule</th><th>Pendant le prêt</th><th>En fin de saison</th><th>Chez qui</th><th>Note finale</th><th>Argent</th></tr><tr><td>Prêt simple</td><td>2 → 4 (+2)</td><td>retour +0</td><td>propriétaire</td><td>4</td><td>—</td></tr><tr><td>Option levée</td><td>2 → 3 (+1)</td><td>+1</td><td>emprunteur</td><td>4</td><td>l'emprunteur paie le prix</td></tr><tr><td>Option non levée</td><td>2 → 3 (+1)</td><td>retour +2</td><td>propriétaire</td><td>5</td><td>—</td></tr><tr><td>Obligation</td><td>2 → 3 (+1)</td><td>achat +2</td><td>emprunteur</td><td>5</td><td>l'emprunteur paie le prix</td></tr></table><p class="muted small">Au Mini-Mercato, le même joueur de note 2 : prêt simple 2 → 3 puis retour +0 (3) ; option levée 2 → 3 (+0) ; option non levée retour +1 (4) ; obligation 2 → 3 puis +1 (4).</p>` },
  { id: "effectif", ico: "👥", title: "Ton effectif et le parcours d'un joueur", html: `<p>Dans l'onglet <b>Effectif</b>, tes joueurs sont rangés par poste. Clique sur un joueur : son <b>parcours</b> s'affiche à droite, saison par saison.</p><ul><li><b>Club</b> : le club où il a joué.</li><li><b>Note</b> et <b>prix</b> : leur valeur à ce moment, avec la hausse ▲ ou la baisse ▼.</li><li><b>Événement</b> : entraînement, grave blessure, prêt, vente, échange, recrutement, draft…</li></ul><p>Les joueurs que tu as prêtés restent visibles avec la mention « Prêt à ». L'historique commence à partir du moment où la fonction a été ajoutée à la partie.</p>` },
  { id: "finsaison", ico: "🏁", title: "Fin de saison : primes, capitaine, gloire", html: `
    <p>À la fin de la saison :</p>
    <ul><li><b>Primes</b> : 1er +100 M€, 2e +90, 3e +80, 4e +70, 5e +60, 6e à 8e +50.</li>
    <li><b>Points de gloire</b> : les points de championnat de la saison (ajoutés à ta gloire), et un <b>titre</b> pour le 1er.</li>
    <li><b>Carte Capitaine</b> pour les 3 premiers (+3, +2, +1) : bonus à un joueur de ton choix pour toute la saison suivante, modifiable avant chaque match (par défaut ton meilleur titulaire).</li>
    <li>Tous les joueurs <b>absents</b> (blessure grave) sont de nouveau disponibles.</li>
    <li>L'ordre des joueurs tourne d'un cran, puis on repart sur l'intersaison.</li></ul>` },
  { id: "gloss", ico: "📖", title: "Petit lexique", html: `
    <table class="rtab"><tr><th>Mot</th><th>Signification</th></tr>
    <tr><td>Effectif</td><td>L'ensemble de tes joueurs (16 au départ, 22 maximum).</td></tr>
    <tr><td>Titulaire / remplaçant</td><td>Les 11 sur le terrain / ceux sur le banc.</td></tr>
    <tr><td>Utilisé, grisé</td><td>Un joueur qui a déjà joué une attaque ou une défense dans ce match.</td></tr>
    <tr><td>Lien</td><td>Bonus entre deux joueurs voisins qui ont le même pays et/ou club.</td></tr>
    <tr><td>Boost</td><td>Carte +1 à +4 posée sur un joueur pour le match, gagnée au duel des milieux.</td></tr>
    <tr><td>Staff</td><td>Cartes d'entraîneurs achetées via le Coaching, jouées pendant le match.</td></tr>
    <tr><td>Gloire</td><td>Les points qui désignent le vainqueur de la partie.</td></tr>
    <tr><td>Club fantôme</td><td>Un club géré par le jeu : il rachète les joueurs invendus à 50 %.</td></tr>
    <tr><td>Contre-offre</td><td>Réponse à une offre avec un autre montant d'argent.</td></tr><tr><td>Parcours</td><td>L'historique d'un joueur : clubs, notes, prix et événements, saison par saison.</td></tr><tr><td>Spectateur</td><td>Le manager qui ne joue pas la journée.</td></tr></table>` },
];
