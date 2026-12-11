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
  { id: "intro", ico: "🎮", title: "Le jeu en 2 minutes", html: `
    <p><b>Football Manager Ultimate Team (FMUT)</b> est un jeu de gestion de club de football, de 2 à 6 managers, qui se joue tour par tour. Tu recrutes des joueurs, tu les entraînes, tu gères ton budget, puis tu disputes des matchs en direct contre les autres managers. À la fin de chaque saison, le classement te rapporte des <b>points de gloire</b>. Le premier à atteindre la gloire cible (ou à gagner 3 titres) remporte la partie.</p>
    <p>Les clubs et les joueurs sont <b>fictifs</b> (ou, si l'hôte l'a choisi, de vrais joueurs d'un championnat). Rien n'est caché derrière un hasard obscur : les seuls moments de chance sont les <b>dés</b> (entraînement, ordre de passage, dés du match), les cartes tirées et les enchères.</p>
    <p>Dans cette page : utilise la barre de recherche pour retrouver une règle (par exemple « lien », « blessure », « VAR », « salaire »).</p>` },
  { id: "but", ico: "🏆", title: "But du jeu et fin de partie", html: `
    <p>Après chaque saison, chaque club gagne autant de <b>points de gloire</b> que de <b>points marqués au classement de la saison</b> (3 par victoire, 1 par nul). La gloire s'additionne d'une saison à l'autre : 7 points en saison 1 puis 3 en saison 2, c'est 10 de gloire. Le 1er de la saison gagne aussi un <b>titre</b>.</p>
    <p>La partie s'arrête à la fin d'une saison dès qu'un manager :</p>
    <ul><li>atteint la <b>gloire cible</b> au total (40 par défaut, réglée par l'hôte entre 20 et 100).</li></ul>
    <p><b>3 titres de champion</b> ne font plus gagner la partie, mais le club doit payer son succès : à chaque fois qu'un manager remporte son 3e (puis 6e…) titre, <b>3 de ses joueurs au hasard (note de 6 à 10) demandent à partir</b>. Ils sont obligatoirement mis en vente au <b>Mercato</b>, au marché des transferts, à <b>2× le prix de leur carte</b>, et ne peuvent être ni prêtés ni échangés. S'ils ne trouvent pas preneur, ils restent dans l'équipe mais <b>ne peuvent pas jouer la saison suivante</b> ; ils sont de nouveau en vente au <b>Mini-Mercato</b>. Si à la fin de la saison ils sont toujours là, leur note baisse de <b>2</b> et ils peuvent rejouer.</p>
    <p>Si personne n'y arrive, la partie s'arrête après <b>8 saisons</b>. Le vainqueur est celui qui a le plus de gloire, puis le plus de titres, puis le plus gros budget.</p>` },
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
    <p>Au début, on fait <b>une seule fois</b> le tirage de l'ordre, le choix des couleurs et la draft. Ensuite la partie alterne <b>intersaison</b> (5 étapes pour préparer l'équipe) et <b>saison</b> (les matchs). Chaque étape est <b>simultanée</b> : tout le monde fait ses choix en parallèle puis clique sur « Prêt ». Dès que tous sont prêts, l'étape se résout. L'hôte peut forcer la suite si quelqu'un tarde, et l'état est sauvegardé : on peut jouer chacun à son rythme.</p>` },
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
  { id: "invest", ico: "🏗️", title: "Intersaison 4 — Investissements et Coaching", html: `
    <p>Tu peux améliorer <b>2 bâtiments au maximum parmi Stade, Centre d'entraînement et Recruteurs</b> à chaque intersaison, jusqu'au <b>niveau 3</b>, <b>ou bien choisir le Coaching seul</b>. Coût : <b>20 M€</b> (niveau 1), <b>35 M€</b> (niveau 2), <b>50 M€</b> (niveau 3).</p>
    <ul><li><b>Stade</b> : revenus de début de saison de +15 M€ (niv. 1), +30 M€ (niv. 2), +45 M€ (niv. 3).</li>
    <li><b>Centre d'entraînement</b> : +1 joueur entraîné par niveau.</li>
    <li><b>Recruteurs</b> : +1 tirage de joueur par niveau.</li>
    <li><b>Coaching</b> : pas de niveau. Le choisir est <b>gratuit mais définitif</b> et grise Stade, Entraînement et Recruteurs pour cette intersaison. On te propose alors <b>2 cartes Staff</b> tirées au hasard ; tu peux en acheter <b>0 ou 1</b> et tu ne paies que la carte. La carte reste à toi jusqu'à ce que tu la joues dans un match. Voir « Cartes Staff ».</li></ul>
    <p>Tu ne peux jamais dépenser plus que ton budget.</p>` },
  { id: "mercato", ico: "⚡", title: "Intersaison 5 — Dernier jour du mercato (enchères)", html: `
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
    <p>Chaque manager tire aussi une carte <b>Game Changer</b> au hasard parmi 20, qui donne un bonus ou un malus à un ou deux postes (défense, milieu, attaque) ou n'a aucun effet. Elle est révélée aux deux managers après le duel des milieux, et se joue <b>une seule fois dans le match</b>, quand tu veux : tu gagnes le bonus du rôle joué (attaque ou défense), plus le bonus « milieu » si tu engages un milieu. Non jouée, elle se déclenche <b>d'office à ton dernier appel du poste concerné</b> (attaque, défense ou milieu), ou à ton <b>dernier appel doublé</b> (milieu + attaque ou milieu + défense) pour les cartes qui touchent deux postes. <i>L'ange s'est envolé</i> (+2 défense) et <i>Crucifié, crucifié..</i> (−2 défense) font exception : elles se déclenchent automatiquement dès que tu engages ton gardien en défense, et ne se jouent pas à la main.</p>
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
  { id: "attente", ico: "⏳", title: "Attendre les autres managers", html: `
    <p>Chaque fois que le jeu attend la validation des managers (finances, entraînement, recrutement, investissements, Mini-Mercato, formation), une <b>barre d'état en haut de la page</b> montre qui a validé et qui est encore en train de jouer. Tu peux y cliquer sur « <b>Modifier mes choix</b> » tant que tout le monde n'a pas fini ; l'hôte y trouve aussi le bouton pour <b>forcer la suite</b>.</p>
    <p>Les <b>boutons verts qui font avancer la partie</b> (lancer la partie, lancer un dé, « J'ai terminé », « Ouvrir ma formation »…) sont toujours <b>fixés en bas de l'écran, au centre</b>.</p>` },
  { id: "points", ico: "📊", title: "Points, classement et départage", html: `
    <p>Victoire = <b>3 points</b>, nul = <b>1</b>, défaite = <b>0</b>. Le classement de la saison se fait aux points, puis à la <b>différence de buts</b>, puis aux <b>buts marqués</b>.</p>
    <p><b>Calendrier</b> : chaque manager affronte chacun des autres <b>une fois à l'aller</b> et <b>une fois au retour</b>. Les matchs d'une même journée se jouent en parallèle. Entre l'aller et le retour, il y a le Mini-Mercato.</p>` },
  { id: "mercato", ico: "🤝", title: "Le Mercato (intersaison)", html: `
    <p>Entre les <b>Investissements</b> et le <b>Dernier jour du mercato</b>, une phase <b>Mercato</b> reprend exactement l'écran du Mini-Mercato : vendre à prix fixe, échanger des joueurs (avec ou sans argent) et prêter des joueurs. La seule différence : un joueur prêté gagne <b>+2</b> à sa note pendant le prêt (au lieu de +1).</p>
    <p>Sur l'accueil, <b>« Entrer dans le Mercato »</b> ouvre la grande fenêtre, <b>« Terminer le Mercato »</b> te déclare prêt. La phase se termine quand tous les managers ont terminé. La limite de <b>3 prêts donnés et 3 prêts reçus par saison</b> s'applique aussi ici.</p>` },
  { id: "mini", ico: "🤝", title: "Le Mini-Mercato (entre l'aller et le retour)", html: `
    <p>L'écran est coupé en deux. <b>À gauche</b>, le <b>marché des transferts</b> : les cartes des joueurs proposés à tout le monde, avec un bouton de prix. Un clic = tu achètes ou tu prends le joueur. La couleur du bouton indique le type d'offre :</p>
    <ul><li><b>vert</b> : vente (achat définitif) ;</li>
    <li><b>orange</b> : prêt avec <b>obligation</b> d'achat ;</li>
    <li><b>jaune</b> : prêt avec <b>option</b> d'achat ;</li>
    <li><b>bleu clair</b> : prêt simple, sans option.</li></ul>
    <p><b>Coup de pouce</b> : au début du Mini-Mercato, le <b>dernier du classement</b> trouve <b>1 à 3 joueurs libres au hasard</b> (note de 2 à 7) sur son marché. Il peut les acheter au <b>prix de leur carte</b> ; les autres managers ne les voient pas.</p>
    <p>Sur l'accueil, deux boutons fixés en bas : <b>« Entrer dans le Mini Mercato »</b> ouvre une grande fenêtre, <b>« Terminer le Mini Mercato »</b> te déclare prêt (les matchs retour commencent quand tous ont terminé).</p>
    <p>La fenêtre est en trois zones :</p>
    <ul><li><b>À gauche (1/4)</b> : le <b>marché des transferts</b>, les propositions ouvertes à tous. Le bouton de prix de chaque carte achète ou emprunte le joueur (vert = vente, orange = prêt avec obligation d'achat, jaune = prêt avec option d'achat, bleu clair = prêt simple) ;</li>
    <li><b>Au centre (2/4)</b> : en haut <b>ton équipe</b>, en bas les <b>équipes adverses</b> (choisis un manager pour voir son effectif). Clique sur les joueurs qui t'intéressent ;</li>
    <li><b>À droite (1/4)</b> : <b>ton offre</b>, qui s'adapte à ta sélection. Tes joueurs seuls : vente ou prêt (à tout le monde ou à un manager). Ses joueurs seuls : achat ou prêt, avec un prix. Des joueurs des deux côtés : <b>échange</b> avec de l'argent dans un sens ou dans l'autre. En dessous, les offres reçues (accepter ou refuser) et faites (annuler).</li></ul>
    <p>Après un accord, chaque club doit garder entre <b>11 et 22 joueurs</b> dont un gardien, et personne ne peut être dans le rouge. Les matchs retour commencent quand tous les managers ont cliqué sur « J'ai terminé ».</p>` },
  { id: "prets", ico: "🔁", title: "Les prêts de joueurs", html: `
    <p><b>Limite : 3 joueurs prêtés et 3 joueurs empruntés par saison et par manager</b> (les deux sont comptés séparément). Pendant le <b>Mini-Mercato</b>, un manager peut demander en <b>prêt</b> un joueur d'un autre manager (bouton « Prêts »), <b>sans option d'achat</b>, avec une <b>option d'achat</b> ou avec une <b>obligation d'achat</b> à un prix qu'il propose. Le propriétaire accepte ou refuse. Pendant le Mini-Mercato, le propriétaire peut aussi <b>proposer son joueur en prêt</b> à un manager précis ou à tout le marché (bouton coloré sur la carte : orange = obligation, jaune = option, bleu clair = prêt simple).</p>
    <ul><li>Le joueur est prêté <b>pour la saison</b> et gagne <b>+2</b> à sa note (<b>+1</b> si le prêt a lieu pendant le Mini-Mercato), avec l'animation d'évolution de note.</li>
    <li>En fin de saison : sans option, le joueur rentre ; avec <b>obligation</b>, il est acheté automatiquement (si le budget ne suffit pas, il rentre) ; avec <b>option</b>, l'emprunteur choisit de le garder (il paie le prix, la note +2 reste) ou de le rendre.</li>
    <li>Quand un joueur rentre dans son club, il gagne <b>encore +2</b> (+1 pour un prêt du Mini-Mercato), avec animation.</li>
    <li>Un joueur prêté ne peut être ni vendu ni échangé. Le propriétaire doit garder 11 joueurs dont un gardien ; l'emprunteur 22 joueurs au maximum. Note maximale : 10.</li></ul>` },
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
    <tr><td>Spectateur</td><td>Le manager qui ne joue pas la journée.</td></tr></table>` },
];
