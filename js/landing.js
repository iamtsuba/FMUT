// Page d'accueil publique (avant connexion) — bilingue FR / EN
const T = {
  fr: {
    nav: ["Le jeu", "Une saison", "Ton club", "Le match", "Mercato", "Salons"],
    login: "Se connecter",
    tag: "Jeu de gestion de football · 2 à 6 managers · tour par tour",
    h1: "Prends la tête d'un club et deviens le plus glorieux.",
    lead: "SuperManager est un jeu de gestion de club de football à jouer entre amis, dans ton navigateur : draft, entraînement, mercato, matchs en direct avec dés et cartes. Chaque saison compte, chaque choix se paie.",
    cta1: "Se connecter et jouer", cta2: "Découvrir le jeu",
    p_h: "Le principe",
    p: [
      ["👥", "2 à 6 managers", "Chacun dirige son club. Les phases se jouent en parallèle : tout le monde choisit, puis la phase se résout quand tous sont prêts. Joue en direct ou à ton rythme, la partie est sauvegardée."],
      ["🏆", "La gloire avant tout", "Chaque victoire rapporte 3 points, chaque nul 1. Les points de la saison s'ajoutent à ta gloire. Le premier à atteindre la gloire cible (40 par défaut) gagne la partie."],
      ["🎲", "Stratégie et chance", "Tu prépares ta composition en secret, mais le match se joue aux dés : attaques, défenses, blessures, cartons rouges, VAR… Une bonne équipe aide, la chance fait le reste."],
    ],
    s_h: "Une saison, en 10 étapes",
    s_sub: "Avant la première saison : tirage de l'ordre, choix des couleurs et draft. Ensuite, chaque saison enchaîne une intersaison et 5 journées.",
    steps: [
      ["🎲", "Tirage", "Un dé par manager pour fixer l'ordre : Joueur 1, 2, 3…"],
      ["🎨", "Couleurs", "Chacun choisit les couleurs de son club, dans l'ordre du tirage."],
      ["🃏", "Draft", "À tour de rôle, vous piochez 16 joueurs chacun dans des pools de cartes."],
      ["📊", "Bilan", "Revenus du stade, puis salaires. Impossible d'être dans le rouge : sinon, tu dois vendre."],
      ["🏋️", "Entraînement", "Deux dés par joueur entraîné : sa note peut monter… ou baisser."],
      ["🔭", "Recrutement", "Tes recruteurs te proposent des joueurs au hasard, à toi de choisir le poste."],
      ["🏗️", "Investissements", "Stade, centre d'entraînement, recruteurs, ou le Coaching et ses cartes Staff."],
      ["🤝", "Mercato", "Échanges, ventes et prêts entre managers, avec un coup de pouce pour le dernier."],
      ["⏱️", "Dernier jour du Mercato", "Enchères en direct de 30 secondes sur un joueur tiré au hasard."],
      ["⚽", "Saison", "5 journées de matchs en direct, puis les primes et la gloire gagnée."],
    ],
    c_h: "Gère ton club",
    c_sub: "Un effectif de 22 joueurs maximum, des finances à surveiller, des infrastructures à améliorer et un classement à grimper.",
    shots: [
      ["img/effectif.jpg", "Effectif", "Tes joueurs par poste, avec note, salaire et valeur marchande. Les prêts et les blessures se voient d'un coup d'œil."],
      ["img/budget.jpg", "Budget", "Toutes les recettes et dépenses du club, saison par saison : salaires, ventes, transferts, investissements."],
      ["img/classement.jpg", "Classement", "Le classement de la saison et le classement général de toutes les saisons."],
    ],
    m_h: "Le match en direct",
    m_sub: "Avant le coup d'envoi, tu choisis en secret ta formation, tes 11 joueurs, ta tactique et ton capitaine. Puis tout se joue au tour par tour.",
    m_img: "img/formation.jpg", m_cap: "L'écran de composition : formation, tactique, capitaine et compositions enregistrées.",
    m: [
      ["🗡️", "Attaque et défense", "À ton tour, tu engages jusqu'à 3 joueurs en attaque ; l'adversaire répond en défense. Plus de joueurs engagés, plus de dés, plus de risques de ne rien garder en réserve."],
      ["🎲", "Deux dés par match", "Le dé 1 peut déclencher blessure ou carton rouge (l'adversaire choisit le joueur touché). Le dé 2, jouable après le dé 1 adverse, offre bonus, carte VAR ou retour d'un joueur."],
      ["🔁", "Remplacements", "5 remplaçants au maximum, en 3 phases de jeu au plus (attaque ou défense). Un joueur déjà utilisé ne revient pas."],
      ["🧢", "Cartes Staff & tactiques", "Offensif, défensif, équilibré ou contrôle ; cartes d'entraîneurs achetées via le Coaching et jouées au bon moment."],
    ],
    k_h: "Le Mercato",
    k: [
      ["🔄", "Échanges et ventes", "Propose à un autre manager des joueurs et de l'argent, ou vends directement un joueur au club fantôme à 50 % de sa valeur."],
      ["🤝", "Prêts", "Prête ou emprunte un joueur avec option d'achat : 3 prêts maximum par saison et par manager, et un bonus de note pendant le prêt."],
      ["🆘", "Coup de pouce", "Le dernier du classement de la saison reçoit des joueurs à bas prix dans son marché des transferts."],
      ["🚪", "3 titres, 3 départs", "Quand un manager gagne 3 titres, trois de ses meilleurs joueurs demandent à partir et sont mis en vente à prix doublé."],
    ],
    r_h: "Des salons publics ou privés",
    r_p: "Crée un salon public, visible dans la liste, ou un salon privé protégé par un mot de passe. Envoie le lien d'invitation à tes amis en un clic : ils rejoignent la partie directement avec le code.",
    f_h: "Prêt à entrer sur le terrain ?",
    f_p: "Crée ton compte, lance un salon et invite tes amis.",
    rules: "Règles complètes",
    foot: "SuperManager · jeu de gestion de football · clubs et joueurs fictifs ou réels selon la partie.",
  },
  en: {
    nav: ["The game", "A season", "Your club", "The match", "Mercato", "Lobbies"],
    login: "Log in",
    tag: "Football management game · 2 to 6 managers · turn-based",
    h1: "Take charge of a club and become the most glorious.",
    lead: "SuperManager is a football club management game to play with friends in your browser: draft, training, transfer market, live matches with dice and cards. Every season counts, every choice has a price.",
    cta1: "Log in and play", cta2: "Discover the game",
    p_h: "How it works",
    p: [
      ["👥", "2 to 6 managers", "Everyone runs their own club. Phases are played in parallel: everybody chooses, and the phase resolves once all are ready. Play live or at your own pace, the game is saved."],
      ["🏆", "Glory above all", "Each win earns 3 points, each draw 1. Season points add up to your glory. The first to reach the glory target (40 by default) wins the game."],
      ["🎲", "Strategy and luck", "You prepare your line-up in secret, but the match is played with dice: attacks, defences, injuries, red cards, VAR… A good team helps, luck does the rest."],
    ],
    s_h: "A season in 10 steps",
    s_sub: "Before the first season: turn order draw, colour choice and draft. After that, each season is an off-season followed by 5 match days.",
    steps: [
      ["🎲", "Draw", "One die per manager to set the order: Player 1, 2, 3…"],
      ["🎨", "Colours", "Everyone picks their club colours, in draw order."],
      ["🃏", "Draft", "Take turns picking 16 players each from card pools."],
      ["📊", "Review", "Stadium income, then wages. You can't go into the red: otherwise you must sell."],
      ["🏋️", "Training", "Two dice per trained player: their rating can go up… or down."],
      ["🔭", "Scouting", "Your scouts offer random players, you choose the position."],
      ["🏗️", "Investments", "Stadium, training ground, scouts, or Coaching and its Staff cards."],
      ["🤝", "Mercato", "Swaps, sales and loans between managers, with a boost for the last in the table."],
      ["⏱️", "Deadline day", "Live 30-second auctions on a randomly drawn player."],
      ["⚽", "Season", "5 live match days, then prize money and the glory you earned."],
    ],
    c_h: "Run your club",
    c_sub: "A squad of up to 22 players, finances to watch, facilities to upgrade and a table to climb.",
    shots: [
      ["img/effectif.jpg", "Squad", "Your players by position, with rating, wage and market value. Loans and injuries are visible at a glance."],
      ["img/budget.jpg", "Budget", "Every income and expense of the club, season by season: wages, sales, transfers, investments."],
      ["img/classement.jpg", "Standings", "The season table and the overall table across all seasons."],
    ],
    m_h: "The live match",
    m_sub: "Before kick-off you secretly choose your formation, your 11 players, your tactic and your captain. Then everything is played turn by turn.",
    m_img: "img/formation.jpg", m_cap: "The line-up screen: formation, tactic, captain and saved line-ups.",
    m: [
      ["🗡️", "Attack and defence", "On your turn you commit up to 3 players to attack; your opponent answers in defence. The more players committed, the fewer you keep in reserve."],
      ["🎲", "Two dice per match", "Die 1 can trigger an injury or a red card (your opponent picks the player). Die 2, playable after the opponent's die 1, brings a bonus, a VAR card or a player's return."],
      ["🔁", "Substitutions", "Up to 5 substitutes, in at most 3 phases of play (attack or defence). A player who has already played can't come back."],
      ["🧢", "Staff cards & tactics", "Attacking, defensive, balanced or control; coach cards bought through Coaching and played at the right moment."],
    ],
    k_h: "The Mercato",
    k: [
      ["🔄", "Swaps and sales", "Offer another manager players and money, or sell a player straight to the ghost club for 50% of his value."],
      ["🤝", "Loans", "Lend or borrow a player with a buy option: 3 loans maximum per season and per manager, plus a rating bonus during the loan."],
      ["🆘", "Helping hand", "The season's last-placed club gets cheap players in its transfer market."],
      ["🚪", "3 titles, 3 departures", "When a manager wins 3 titles, three of his best players ask to leave and go on sale at double price."],
    ],
    r_h: "Public or private lobbies",
    r_p: "Create a public lobby, listed for everyone, or a private one protected by a password. Send the invitation link to your friends in one click: they join the game straight away with the code.",
    f_h: "Ready to step onto the pitch?",
    f_p: "Create your account, open a lobby and invite your friends.",
    rules: "Full rules",
    foot: "SuperManager · football management game · fictional or real clubs and players depending on the game.",
  },
};

export function landingLang() {
  let l = null; try { l = localStorage.getItem("sm_lang"); } catch {}
  if (l === "fr" || l === "en") return l;
  return (navigator.language || "fr").toLowerCase().startsWith("fr") ? "fr" : "en";
}
export function setLandingLang(l) { try { localStorage.setItem("sm_lang", l); } catch {} document.documentElement.lang = l; }

export function landingView() {
  const lang = landingLang(), t = T[lang], ids = ["jeu", "saison", "club", "match", "mercato", "salons"];
  const feat = (a) => a.map(([i, h, p]) => `<div class="lp-card"><div class="lp-ico">${i}</div><h3>${h}</h3><p>${p}</p></div>`).join("");
  return `<div class="lp">
    <nav class="lp-nav"><a class="lp-brand" href="#/">⚽ SuperManager</a>
      <div class="lp-links">${t.nav.map((n, i) => `<a href="#" data-act="lpgo" data-id="lp-${ids[i]}">${n}</a>`).join("")}</div>
      <div class="lp-right"><div class="lp-lang"><button class="${lang === "fr" ? "on" : ""}" data-act="lplang" data-l="fr">FR</button><button class="${lang === "en" ? "on" : ""}" data-act="lplang" data-l="en">EN</button></div>
      <a href="#/login"><button class="primary">${t.login}</button></a></div></nav>
    <header class="lp-hero" id="lp-top"><div class="lp-hero-txt"><span class="lp-tag">${t.tag}</span><h1>${t.h1}</h1><p>${t.lead}</p>
      <div class="lp-cta"><a href="#/login"><button class="primary big">${t.cta1}</button></a><a href="#" data-act="lpgo" data-id="lp-jeu"><button class="big">${t.cta2}</button></a></div></div>
      <div class="lp-hero-img"><img src="img/formation.jpg" alt="SuperManager" loading="eager"></div></header>
    <section id="lp-jeu"><h2>${t.p_h}</h2><div class="lp-grid3">${feat(t.p)}</div></section>
    <section id="lp-saison"><h2>${t.s_h}</h2><p class="lp-sub">${t.s_sub}</p>
      <div class="lp-steps">${t.steps.map(([i, h, p], k) => `<div class="lp-step"><span class="lp-n">${k + 1}</span><div class="lp-ico">${i}</div><h3>${h}</h3><p>${p}</p></div>`).join("")}</div></section>
    <section id="lp-club"><h2>${t.c_h}</h2><p class="lp-sub">${t.c_sub}</p>
      <div class="lp-shots">${t.shots.map(([src, h, p]) => `<figure><img src="${src}" alt="${h}" loading="lazy"><figcaption><b>${h}</b><span>${p}</span></figcaption></figure>`).join("")}</div></section>
    <section id="lp-match"><h2>${t.m_h}</h2><p class="lp-sub">${t.m_sub}</p>
      <div class="lp-split"><figure><img src="${t.m_img}" alt="" loading="lazy"><figcaption><span>${t.m_cap}</span></figcaption></figure><div class="lp-list">${feat(t.m)}</div></div></section>
    <section id="lp-mercato"><h2>${t.k_h}</h2><div class="lp-grid4">${feat(t.k)}</div></section>
    <section id="lp-salons" class="lp-room"><h2>${t.r_h}</h2><p class="lp-sub">${t.r_p}</p></section>
    <section class="lp-final"><h2>${t.f_h}</h2><p class="lp-sub">${t.f_p}</p><a href="#/login"><button class="primary big">${t.login}</button></a>
      <p class="lp-small"><a href="https://github.com/iamtsuba/SuperManager/blob/main/RULES.md" target="_blank" rel="noopener">${t.rules}</a></p></section>
    <footer class="lp-foot">${t.foot}</footer></div>`;
}
