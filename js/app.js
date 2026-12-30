import "./zoom.js?v=20261343";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";
import { RULES_SECTIONS } from "./rules.js";
import { landingView } from "./landing.js";
import { createChat } from "./chat.js";
import { mobileSync } from "./mobile.js";
import { tutoSync, tutoEnable, tutoRestart, tutoSeen, tutoSetOverrides, tutoDefaults } from "./tuto.js";
async function tutoLoadTexts() { try { const { data } = await sb.from("supermanager_tuto").select("k,title,body"); tutoSetOverrides(data || []); } catch {} }
import { initI18n, setLang, getLang, isEn, tr } from "./i18n.js";

const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const $app = document.getElementById("app");
const $viewer = document.getElementById("viewer");

// ======================================================================
//  Constantes (miroir des règles du moteur)
// ======================================================================
const FORMS = { "4-3-3": [4, 3, 3], "4-4-2": [4, 4, 2], "3-5-2": [3, 5, 2], "4-5-1": [4, 5, 1], "3-4-3": [3, 4, 3], "5-3-2": [5, 3, 2] };
const MINS = { GK: 1, DEF: 3, MID: 3, ATT: 3 };
const SQUAD_SIZE = 16;
const POS_ORDER = ["GK", "DEF", "MID", "ATT"];
const POS_LABEL = { GK: "Gardiens", DEF: "Défenseurs", MID: "Milieux", ATT: "Attaquants" };
const LINE_POS = { gk: "GK", def: "DEF", mid: "MID", att: "ATT" };
const TACTICS = {
  attack: { ico: "⚔️", name: "Offensif", fx: "+2 quand tu attaques, −2 quand tu défends", mod: { mid: 0, att: 2, def: -2 } },
  defend: { ico: "🛡️", name: "Défensif", fx: "+2 quand tu défends, −2 quand tu attaques", mod: { mid: 0, att: -2, def: 2 } },
  balance: { ico: "⚖️", name: "Équilibré", fx: "+1 au milieu de terrain", mod: { mid: 1, att: 0, def: 0 } },
  control: { ico: "🎯", name: "Contrôle", fx: "+2 au milieu, −1 en attaque et en défense", mod: { mid: 2, att: -1, def: -1 } },
};
const BUILD = {
  stadium: { ico: "🏟️", name: "Stade", desc: "Revenus en début de saison : +15 M€ au niveau 1, +30 M€ au niveau 2, +45 M€ au niveau 3." },
  training: { ico: "🏋️", name: "Centre d'entraînement", desc: "+1 joueur entraîné à chaque intersaison." },
  scouting: { ico: "🔭", name: "Recruteurs", desc: "+1 joueur proposé (tirage) à chaque intersaison." },
  academy: { ico: "🎓", name: "Centre de formation", desc: "Chaque saison, des jeunes te sont proposés (gratuit : 1 · 20 M€ : 2 · 35 M€ : 2 · 50 M€ : 2) et tu remplis les places du centre (1 · 2 · 3 · 3), avec des jeunes ou des joueurs de ton effectif (note 1 à 5). Chaque place donne un bonus de fin de saison (+1 à +3) et permet de revendre le joueur (70 % à 120 % de sa valeur estimée). Hors des 22, indisponibles pour les matchs." },
  medical: { ico: "🧢", name: "Coaching", desc: "Choix exclusif et définitif : 2 cartes Staff te sont proposées, tu peux en acheter 0 ou 1. Pas de niveau. La carte s'attache à un joueur du poste (onglet Effectif) : bonus de note jusqu'à la fin de la saison." },
};
const LINE_NAME = { mid: "milieu", att: "attaque", def: "défense" };
const SALARY = { 1: 0.25, 2: 0.5, 3: 1, 4: 2, 5: 3, 6: 4, 7: 5, 8: 7.5, 9: 10, 10: 15 };
const VALUE = { 1: 2.5, 2: 5, 3: 7.5, 4: 10, 5: 15, 6: 30, 7: 40, 8: 50, 9: 75, 10: 100 };
const cl10 = (r) => Math.max(1, Math.min(10, Math.round(r)));
const salary = (r) => SALARY[cl10(r)];
const value = (r) => VALUE[cl10(r)];
// Valeur marchande évolutive : le dernier prix payé entre managers devient l'estimation du joueur (le prix de base sert à la vente rapide)
const pvF = (p) => { const m = p?.id ? S?.G?.game?.state?.mv?.[p.id] : null, b = value(p.rating); return m ? Math.max(1, Math.round((m.v * b / value(m.r)) * 100) / 100) : b; };
const M = (x) => String(Math.round(Number(x) * 100) / 100);
const PRIZES = [100, 90, 80, 70, 60, 50, 50, 50];
const trainCost = (r) => Math.ceil((r + 1) * 1.5);
const buildCost = (lvl) => 5 + 15 * (lvl + 1);

const STEPS = [["order", "Tirage"], ["colors", "Couleurs"], ["draft", "Draft"], ["finance", "Bilan"], ["training", "Entraînement"], ["scouting", "Recrutement"], ["academy", "Formation"], ["invest", "Investissements"], ["mercato", "Mercato"], ["deadline", "Dernier jour du Mercato"], ["match", "Saison"]];

const GUIDE = {
  lobby: { ico: "🚪", title: "Le salon : on attend les managers", what: "Partage le code d'invitation. Chaque manager choisit son club. Quand tout le monde est là, l'hôte lance la partie.", todo: "Envoie le code (ou le lien) à tes amis, puis clique sur « Lancer la partie » (2 managers minimum).", more: ["Le jeu se joue de 2 à 6 managers.", "Une partie = plusieurs saisons. Le but est d'accumuler de la gloire ou de gagner 3 titres de champion.", "Tout est sauvegardé : vous pouvez jouer en direct ou chacun à votre rythme."] },
  order: { ico: "🎲", title: "Tirage de l'ordre : qui sera Joueur 1 ?", what: "Chaque manager lance un dé. Le plus grand chiffre devient Joueur 1, le deuxième Joueur 2, etc. En cas d'égalité, les managers à égalité relancent le dé.", todo: "Clique sur « Lancer mon dé ».", more: ["L'ordre détermine qui commence chaque pool de la draft.", "Les égalités sont départagées par de nouveaux lancers, uniquement entre les managers concernés."] },
  colors: { ico: "🎨", title: "Choisis les couleurs de ton club", what: "Dans l'ordre du tirage, chaque manager choisit une combinaison de couleurs parmi 6. Elle habille tes cartes de club. Chaque combinaison ne peut être prise qu'une fois.", todo: "Quand c'est ton tour, clique sur une combinaison libre.", more: [] },
  draft: { ico: "📋", title: "La draft : construis ton effectif de 16 joueurs", what: "La draft se joue en plusieurs pools de 16 cartes (un pool par manager). Dans le pool 1, Joueur 1 choisit en premier, puis Joueur 2, etc. Au pool 2, c'est Joueur 2 qui commence, puis Joueur 3…", todo: "Une fenêtre s'ouvre : le pool est à gauche, tes joueurs choisis par poste à droite. Clique une carte puis « Confirmer ».", more: ["Objectif : 16 joueurs chacun. Pas de limite par poste, mais au minimum 1 gardien, 3 défenseurs, 3 milieux et 3 attaquants.", "Le jeu t'empêche de te mettre dans l'impossibilité de remplir ces minimums.", "La note (de 3 à 9) mesure la force d'un joueur. Couleur de la carte selon le poste : gris = gardien, rouge = défenseur, jaune = milieu, vert = attaquant.", "Chaque pool contient 16 cartes qui sont toutes distribuées ; un nouveau pool de 16 cartes est ensuite généré."] },
  finance: { ico: "💶", title: "Bilan de la saison, primes et salaires", what: "La saison est finie. Le classement rapporte des points de gloire, une prime en argent (100, 90, 80, 70, 60, 50, 50, 50 M€) et, pour les 3 premiers, une carte Capitaine (+3, +2, +1). Puis chaque club encaisse les revenus de son stade et paie les salaires de ses joueurs.", todo: "Vérifie ton bilan. Si tu ne peux pas payer tes salaires, tu devras vendre 1 à 5 joueurs.", more: ["Salaire par saison selon la note : 1 → 0,25 M€ · 2 → 0,5 · 3 → 1 · 4 → 2 · 5 → 3 · 6 → 4 · 7 → 5 · 8 → 7,5 · 9 → 10 · 10 → 15 M€ (💶 sur la carte).", "Valeur marchande selon la note : 2,5 · 5 · 7,5 · 10 · 15 · 30 · 40 · 50 · 75 · 100 M€ (💰 sur la carte).", "Vente forcée : les joueurs sont proposés aux autres managers à 75 % de leur valeur, sinon un club fantôme les rachète à 50 %.", "Il est impossible d'être dans le rouge."] },
  training: { ico: "🏋️", title: "Intersaison · étape 2/7 — Entraînement", what: "Tes joueurs travaillent leurs points faibles. Pour chaque joueur entraîné, 2 dés sont lancés : le résultat décide s'il progresse, stagne ou régresse. La note maximale est 10.", todo: "Clique sur les cartes des joueurs à entraîner (dans la limite de tes places), puis valide. Les dés sont lancés quand tout le monde est prêt.", more: ["Total des 2 dés ≤ note du joueur : +0. Total au-dessus de sa note et jusqu'à 10 : +1.", "Total de 11 : −1 (le joueur se blesse à l'entraînement). Total de 12 : +2.", "Plus un joueur est fort, plus il est dur de le faire progresser (exemple : à 4, un total de 5 à 10 donne +1 ; à 9, seul un 10 donne +1).", "Coût : 1,5 M€ × nouvelle note, payé même si le joueur ne progresse pas.", "Le centre d'entraînement permet d'entraîner un joueur de plus par niveau."] },
  scouting: { ico: "🔎", title: "Intersaison · étape 3/7 — Recrutement", what: "Tes recruteurs te proposent des joueurs au hasard. Tu choisis le poste du joueur à tirer, tu découvres sa note, puis tu décides de l'acheter ou non. Chaque manager reçoit des joueurs différents.", todo: "Choisis un poste pour tirer un joueur, coche ceux que tu veux acheter, éventuellement vends des joueurs, puis valide.", more: ["Tu as 1 tirage, +1 par niveau de recruteurs.", "Un joueur proposé coûte sa valeur (note² ÷ 4 M€). Un joueur vendu rapporte la moitié de sa valeur.", "Effectif maximum : 22 joueurs.", "Les joueurs proposés que tu n'achètes pas disparaissent."] },
  academy: { ico: "🎓", title: "Intersaison · étape 4/7 — Formation", what: "Ton centre de formation te propose des jeunes (nombre et notes selon le niveau). Tu remplis les places du centre avec les jeunes de ton choix ou des joueurs de ton effectif (note 1 à 5) ; les jeunes non retenus sont remis en jeu. Au centre : hors des 22, indisponible pour les matchs, bonus de la place en fin de saison.", todo: "Clique (ou glisse-dépose) un joueur sur une place du centre, puis valide. Un joueur déjà au centre peut être revendu (💰).", more: ["Gratuit : 1 jeune (note 1-2), 1 place (+1, revente 70 %) · 20 M€ : 2 jeunes (1-2 et 2-3), 2 places (+1/+2, revente 85 %)", "35 M€ : 2 jeunes (2-3 et 3-4), 3 places (+1/+2/+2, revente 100 %) · 50 M€ : 2 jeunes (2-4 et 3-5), 3 places (+2/+2/+3, revente 120 %)"] },
  invest: { ico: "🏗️", title: "Intersaison · étape 5/7 — Investissements", what: "Améliore les infrastructures de ton club. Ce sont des gains durables : 2 bâtiments au maximum parmi Stade, Entraînement, Recruteurs et Centre de formation, ou bien le Coaching seul.", todo: "Coche au maximum 2 bâtiments à améliorer, ou choisis le Coaching (choix définitif qui bloque les autres), puis valide.", more: ["Coût : 20 M€ (niveau 1), 35 M€ (niveau 2), 50 M€ (niveau 3).", "Stade : +15 M€ de revenus par saison et par niveau (0, 15, 30, 45). Entraînement : plus de joueurs entraînés. Recruteurs : plus de tirages de joueurs.", "Coaching : sans niveau et sans coût d'amélioration. Le choisir est définitif et bloque Stade, Entraînement et Recruteurs pour cette intersaison. On te propose alors 2 cartes Staff : tu peux en acheter 0 ou 1 ; elle reste à toi tant que tu ne l'as pas jouée.", "Niveau maximum des autres bâtiments : 3."] },
  mercato: { ico: "🤝", title: "Intersaison · étape 6/7 — Mercato : acheter, vendre, échanger, prêter", what: "Avant le dernier jour du mercato, les managers se vendent des joueurs à prix fixe, s'échangent des joueurs (avec ou sans argent) et se prêtent des joueurs : un joueur prêté gagne un bonus de note (simple +2 ; option ou obligation +1 puis un bonus en fin de saison).", todo: "Clique sur « Entrer dans le Mercato » pour faire et recevoir des offres, puis sur « Terminer le Mercato » quand tu as fini.", more: [] },
  deadline: { ico: "⚡", title: "Intersaison · étape 7/7 — Dernier jour du mercato", what: "Chaque manager choisit à son tour un poste : un joueur (note de 1 à 10) est alors mis aux enchères en direct pendant 30 secondes. Celui qui propose le plus l'emporte et le paie.", todo: "Quand c'est ton tour, choisis un poste. Sur chaque enchère, tu peux surenchérir tant que le chrono tourne. Le bouton « Pas intéressé » te retire de l'enchère : si tous les managers (sauf celui qui mène) passent, elle se termine aussitôt.", more: ["Chaque manager joue un tour, dans l'ordre Joueur 1, 2, 3… puis le Joueur 1 rejoue : lui seul a 2 tours.", "Dans les 10 dernières secondes, chaque nouvelle enchère remet le chrono à 10 secondes, jusqu'à ce qu'il y ait un gagnant.", "Tu ne peux pas enchérir au-delà de ton budget, ni mener deux fois de suite contre toi-même.", "À chaque nouvelle saison, l'ordre tourne : le Joueur 1 devient le dernier, le Joueur 2 devient Joueur 1, etc.", "Si personne n'enchérit, le joueur repart sans club."] },
  match: { ico: "⚽", title: "La saison : prépare ton match", what: "Choisis ta formation, place tes 11 joueurs sur le terrain et choisis ta tactique. Tout est secret jusqu'au coup de sifflet, puis le match se joue en direct, tour par tour, en trois confrontations.", todo: "1) Choisis une formation. 2) Clique un joueur puis un emplacement (ou glisse-dépose). 3) Choisis une tactique. 4) Valide.", more: ["Trois confrontations : milieu contre milieu, ton attaque contre leur défense, leur attaque contre ta défense. L'équipe à domicile lance ses dés en premier.","Avant de lancer tes dés : 1 changement de système (modifiable ou annulable tant que tu n'as pas lancé tes dés) et 2 remplacements max par match (glisser-déposer ; réorganiser les titulaires est gratuit), et une carte Staff (si tu en as achetée).","Le vainqueur du milieu choisit qui lance en premier au duel suivant.", "Dans chacune : puissance de la ligne + bonus de tactique + bonus de Game Changer + 2 dés. Le plus haut total marque un but.", "Un joueur hors de son poste perd 2 points de note (3 dans les buts).", "Victoire = 3 points, nul = 1, défaite = 0. Une saison = des matchs aller (chacun affronte chaque autre manager), un Mini-Mercato, puis les matchs retour.", "Le manager qui ne joue pas une journée (nombre impair de joueurs) assiste au match en spectateur : une fois par match, il peut cliquer sur un titulaire pour lui donner +1. Ce joueur aura −1 à son prochain match.", "Les blessures et expulsions n'existent que par les dés du match (dé 1 et dé 2) : aucune blessure au hasard après un match."] },
  mini: { ico: "🤝", title: "Mini-Mercato : acheter, vendre, échanger, prêter", what: "Les matchs aller sont terminés. Avant les matchs retour, les managers se vendent des joueurs, s'échangent des joueurs et de l'argent, ou se prêtent des joueurs pour la saison (bonus de note : simple +1 ; option ou obligation +1 puis un bonus en fin de saison).", todo: "Clique sur « Entrer dans le Mini Mercato », fais tes offres et réponds à celles qu'on te fait, puis clique sur « Terminer le Mini Mercato ».", more: ["Dans la fenêtre du Mini-Mercato : à gauche le marché des transferts (propositions ouvertes à tous : vert = vente, orange = prêt avec obligation d'achat, jaune = prêt avec option d'achat, bleu clair = prêt simple ; un clic sur le bouton de prix achète ou emprunte).", "Au centre : en haut tes joueurs, en bas les équipes adverses (choisis un manager pour voir son effectif). Clique sur tes joueurs et/ou ceux d'un adversaire : l'offre à droite s'adapte (vente, achat, prêt avec option, prêt avec obligation, prêt simple, ou échange si tu choisis des joueurs des deux côtés).", "À droite : ton offre (type, destinataire, montants), puis les offres reçues (accepter, refuser) et faites (annuler).", "Après un accord, il doit rester à chaque club entre 11 et 22 joueurs dont au moins un gardien, et personne ne peut être dans le rouge.", "Un joueur prêté ne peut être ni vendu ni échangé. Les matchs retour commencent quand tous les managers ont terminé."] },
  finished: { ico: "🏆", title: "Partie terminée", what: "Un manager a atteint la gloire cible.", todo: "Tu peux revoir tous les matchs dans l'onglet Résultats.", more: [] },
};

// ======================================================================
//  Utilitaires
// ======================================================================
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const S = { session: null, home: null, G: null, view: { popup: null, tab: "play", filter: "ALL", draftSel: null }, ui: {}, ch: null, chId: null };
const V = { open: false, m: null, view: null, stage: 0, rolling: false, timers: [], faces: [1, 1, 1, 1] };
let refreshTimer = null;
const UID = () => S.session.user.id;

function toast(msg, bad = false) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.className = "toast" + (bad ? " bad" : ""); t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 4500);
}
async function api(body, retry = true) {
  // Jeton frais : s'il est expiré, on le renouvelle avant l'appel
  let { data: sd } = await sb.auth.getSession();
  const exp = sd.session?.expires_at ?? 0;
  if (sd.session && exp * 1000 - Date.now() < 60000) { const r = await sb.auth.refreshSession(); if (r.data?.session) sd = r.data; }
  const { data, error } = await sb.functions.invoke("supermanager-engine", { body, headers: sd.session ? { Authorization: "Bearer " + sd.session.access_token } : {} });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); msg = j.error || msg; } catch { /* ignore */ }
    if (/non connect/i.test(msg)) {
      if (retry) { const r = await sb.auth.refreshSession(); if (r.data?.session) return api(body, false); }
      await sb.auth.signOut().catch(() => {});
      throw new Error("Session expirée : reconnecte-toi.");
    }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}
// Efface les animations en cours, mais jamais une boîte de confirmation (sinon l'action en attente est perdue)
const clearFx = () => document.querySelectorAll("#dicefx:not(.askfx)").forEach((x) => x.remove());
const run = async (fn) => { try { await fn(); } catch (e) { toast(e.message, true); } };
const me = () => S.G.gps.find((g) => g.user_id === UID());
const gpOf = (uid) => S.G.gps.find((g) => g.user_id === uid);
const myRoster = () => S.G.pl.filter((p) => p.owner_id === UID());
const phaseKey = (g) => `${g.phase}:${g.season}:${g.round}`;
const sign = (n) => (n > 0 ? "+" + n : n < 0 ? "−" + Math.abs(n) : "0");
const surname = (n) => String(n).split(" ").slice(1).join(" ") || n;

// ======================================================================
//  Visuel : cartes joueurs, terrain
// ======================================================================
const HAIR = ["#2b1b10", "#5a3a1e", "#c9a35a", "#111", "#7b4a2b", "#d8d8d8"];
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function faceSvg(name, jersey) {
  const h = hash(name), skin = ["#f1c9a0", "#e0b084", "#c68e5f", "#8d5a3a"][h % 4], hair = HAIR[(h >>> 3) % HAIR.length];
  return `<svg viewBox="0 0 64 64"><path d="M10 64c0-15 10-24 22-24s22 9 22 24z" fill="${jersey}" stroke="#0007" stroke-width="2"/><path d="M26 40l6 9 6-9" fill="#fff" opacity=".85"/><circle cx="32" cy="23" r="11" fill="${skin}"/><path d="M20.5 22c0-9 7-12.5 11.5-12.5S43.500 13 43.5 22c-4-3.500-8-4.500-11.500-4.500S24.500 18.500 20.500 22z" fill="${hair}"/></svg>`;
}
const tier = (r) => (r >= 10 ? "t-star" : r >= 9 ? "t-elite" : r >= 7 ? "t-gold" : r >= 5 ? "t-silver" : "t-bronze");
const SIL = `<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 99C10 76 28 68 50 68s40 8 40 31"/><path d="M34 46C32 24 42 14 56 16c8 1 13 6 13 14 0 4-1 8-2 12 1 12-7 24-17 24s-18-12-18-20z"/><path d="M36 30c8 2 16 1 22-5 0 6 4 9 10 10M30 42c-3 0-5 3-4 6s4 4 7 3M70 42c3 0 5 3 4 6s-4 4-7 3"/></svg>`;
const HS = `<svg viewBox="0 0 24 24"><path d="M2 8l5-2 4 2 3-1 4 1 4 1v6l-3 1-5 4-3-1-3 1-3-3-3-1z"/><path d="M8 11l3 3 3-2 4 3M11 8l4 3"/></svg>`;
const BN = `<svg viewBox="0 0 24 24"><circle cx="6.5" cy="15.5" r="4"/><circle cx="17.5" cy="15.5" r="4"/><path d="M9 12l1-7h4l1 7M10.5 15.5h3"/></svg>`;
const COUNTRIES = ["fr", "es", "pt", "it", "de", "gb-eng", "nl", "be", "br", "ar", "uy", "co", "ma", "sn", "ci", "ng", "gh", "cm", "dz", "tn", "hr", "rs", "pl", "se", "dk", "ch", "jp", "kr", "us", "mx", "tr", "eg"];
// Clubs réels (écusson : logo_url s'il est renseigné, sinon pastille aux couleurs du club)
const REAL_CLUBS = {};
async function loadClubs() {
  if (REAL_CLUBS.__ok) return;
  const { data } = await sb.from("supermanager_real_clubs").select("*");
  if (data) { data.forEach((c) => { REAL_CLUBS[c.club_id] = c; }); REAL_CLUBS.__ok = true; }
}
// Écussons générés : chaque club a une combinaison forme × motif unique (jamais deux fonds identiques), aux couleurs du club.
const CREST_SHAPES = [ // formes en CSS clip-path (aucun identifiant SVG : les clones de cartes et les cartes masquées ne cassent rien)
  "circle(45% at 50% 50%)",
  "polygon(15% 10%,85% 10%,85% 50%,82% 64%,74% 76%,63% 86%,50% 98%,37% 86%,26% 76%,18% 64%,15% 50%)",
  "polygon(50% 5%,90% 27.5%,90% 72.5%,50% 95%,10% 72.5%,10% 27.5%)",
  "inset(10% round 20%)",
  "polygon(50% 5%,95% 50%,50% 95%,5% 50%)",
  "ellipse(45% 35% at 50% 50%)",
  "polygon(10% 10%,90% 10%,90% 67.5%,50% 95%,10% 67.5%)",
  "polygon(32.5% 7.5%,67.5% 7.5%,92.5% 32.5%,92.5% 67.5%,67.5% 92.5%,32.5% 92.5%,7.5% 67.5%,7.5% 32.5%)",
];
const CREST_PATTERNS = [
  (c) => `<circle cx="20" cy="20" r="13.5" fill="none" stroke="${c}" stroke-width="3"/>`,
  (c) => `<polygon points="0,0 40,0 0,40" fill="${c}"/>`,
  (c) => `<rect x="20" y="0" width="20" height="40" fill="${c}"/>`,
  (c) => `<rect x="0" y="14" width="40" height="12" fill="${c}"/>`,
  (c) => `<rect x="9" y="0" width="7" height="40" fill="${c}"/><rect x="24" y="0" width="7" height="40" fill="${c}"/>`,
  (c) => `<polygon points="0,22 20,8 40,22 40,32 20,18 0,32" fill="${c}"/>`,
  (c) => `<rect x="0" y="0" width="20" height="20" fill="${c}"/><rect x="20" y="20" width="20" height="20" fill="${c}"/>`,
  (c) => `<rect x="16" y="0" width="8" height="40" fill="${c}"/><rect x="0" y="16" width="40" height="8" fill="${c}"/>`,
];
// Attribution déterministe : on évite d'abord de réutiliser une forme ou un motif parmi les clubs de mêmes couleurs, puis toute combinaison déjà prise.
function assignCrests() {
  const ids = Object.keys(REAL_CLUBS).filter((k) => !k.startsWith("__") && REAL_CLUBS[k] && typeof REAL_CLUBS[k] === "object").sort(), used = new Set(), byCol = {};
  ids.forEach((id) => {
    const c = REAL_CLUBS[id], key = [c.color1, c.color2].sort().join("|"), mates = (byCol[key] ||= []);
    let best = null;
    for (let sh = 0; sh < CREST_SHAPES.length; sh++) for (let pt = 0; pt < CREST_PATTERNS.length; pt++) {
      if (used.has(sh * 10 + pt)) continue;
      const conf = mates.reduce((n, m) => n + (m.sh === sh ? 2 : 0) + (m.pt === pt ? 2 : 0), 0) + (used.size < 64 ? 0 : 0);
      const tie = (sh * 7 + pt * 3 + id.length) % 11; // départage stable
      if (!best || conf < best.conf || (conf === best.conf && tie < best.tie)) best = { sh, pt, conf, tie };
    }
    const pick = best || { sh: 0, pt: 0 };
    used.add(pick.sh * 10 + pick.pt); mates.push(pick); c._crest = pick;
  });
}
const realBadge = (name) => {
  const c = REAL_CLUBS[name];
  if (c?.logo_url) return `<img class="club logo" alt="" title="${esc(name)}" src="${esc(c.logo_url)}">`;
  if (!c) return `<span class="club" title="${esc(name)}">${esc(String(name).split(/[\s-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase())}</span>`;
  if (!c._crest) assignCrests();
  const { sh, pt } = c._crest || { sh: 0, pt: 0 }, t = String(c.short || ""), fs = t.length <= 2 ? 15 : t.length === 3 ? 12.5 : t.length === 4 ? 10.5 : 8.5;
  return `<span class="club crest" title="${esc(name)}"><span class="cr-in" style="clip-path:${CREST_SHAPES[sh]}"><svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="${esc(c.color1)}"/>${CREST_PATTERNS[pt](esc(c.color2))}<text x="20" y="${20 + fs * 0.36}" text-anchor="middle" font-size="${fs}" font-weight="800" font-family="system-ui,sans-serif" fill="#fff" stroke="#0b1020" stroke-width="2.2" paint-order="stroke" stroke-linejoin="round">${esc(t)}</text></svg></span></span>`;
};
const flagOf = (p) => countryOf(p);
const FCLUBS = [["Valmont", "#c8102e"], ["Brumaire", "#1d4ed8"], ["Kerdal", "#f59e0b"], ["Aurelia", "#16a34a"], ["Montclair", "#7c3aed"], ["Solaris", "#ea580c"], ["Port-Sainte", "#0891b2"], ["Haute-Roche", "#475569"], ["Ostrava Nova", "#be185d"], ["Belmare", "#0f766e"]];
const metaOf = (p) => (p && p.id && S.G?.pl?.find((x) => x.id === p.id)) || p || {};
const clubOf = (p) => { const m = metaOf(p), real = m.club; if (real) return { name: String(real), color: REAL_CLUBS[real]?.color1 || "#4f8cff" }; const f = FCLUBS[hash(String(p.name) + "#c") % FCLUBS.length]; return { name: f[0], color: f[1] }; };
const countryOf = (p) => { const m = metaOf(p), c = String(m.country || m.country_code || "").toLowerCase(); return c || COUNTRIES[hash(String(p.name) + "~") % COUNTRIES.length]; };
const clubBadge = (g) => `<span class="club" style="background:${esc(g.color)}" title="${esc(g.name)}">${esc(g.name.split(/[\s-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase())}</span>`;

// Matchs d'absence : 99 = blessure grave → matchs restants avant la fin de la saison
function seasonLeft() { const g = S.G?.game; if (!g) return 1; const len = g.state?.schedule?.length || 5; return ["match", "mini"].includes(g.phase) ? Math.max(1, len - (g.round || 1) + 1) : len; }
const isSer = (p) => p.injured > 30; // blessure grave : 99 au départ, puis −1 à chaque match
const injN = (p) => (isSer(p) ? seasonLeft() : p.injured);
const injTxt = (p) => { const n = injN(p); return `${n} match${n > 1 ? "s" : ""}`; };
function pcard(p, o = {}) {
  const owner = p.owner_id ? gpOf(p.owner_id) : null;
  const jersey = o.jersey || owner?.color || ["#4f8cff", "#e5484d", "#2fb344", "#f5a524"][hash(p.name) % 4];
  const r = (o.eff ?? p.rating) + (o.cap || 0); // brassard de capitaine : le bonus s'ajoute à la note affichée
  const attrs = Object.entries(o.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(" ");
  const ofs = o.slot && o.slot !== p.position && p.ratings?.[o.slot] > 0; // joué à son poste secondaire : fond du poste occupé, contour du poste principal
  return `<div class="pcard ${o.size || ""} ${tier(p.rating)} pos-${ofs ? o.slot : p.position} ${ofs ? "bd-" + p.position : ""} ${o.click ? "click" : ""} ${o.sel ? "sel" : ""} ${o.dim ? "dim" : ""} ${p.injured > 0 ? "inj" : ""} ${p.retiring ? "retiring" : ""} ${p.injured > 0 && p.suspended ? "susp" : ""} ${o.ghost ? "ghost" : ""} ${o.cap || o.capc ? "capt" : ""}" ${o.act ? `data-act="${o.act}"` : ""} ${attrs} data-main="${p.rating}" ${o.drag ? 'draggable="true"' : ""}>
    <div class="top1"><div class="rate rt-${ofs ? o.slot : p.position} ${ofs ? "rs-" + p.position : ""}">${o.ghost ? "?" : r}</div><span class="pp">${p.position}</span></div>
    ${!o.ghost && secPos(p) ? `<div class="rate2 sec-${secPos(p)}" title="Note au poste secondaire">${p.ratings[secPos(p)]}</div>` : ""}
    <div class="face">${o.ghost ? "" : `<img class="flag" alt="" src="https://flagcdn.com/w40/${flagOf(p)}.png" onerror="this.style.visibility='hidden'">`}${SIL}${o.ghost ? "" : p.club ? realBadge(p.club) : clubBadge(clubOf(p))}</div>
    <div class="nm">${esc(o.full ? p.name : surname(p.name))}</div>
    ${o.ghost ? "" : `<div class="fin" title="Valeur marchande · salaire par saison"><span>${HS}${M(pvF(p))}M</span><span>${BN}${M(salary(p.rating))}M</span></div>`}
    <div class="sub">${o.sub ?? ""}</div>
    ${!o.ghost && p.owner_id && staffOf(p) ? `<span class="stb" title="Carte Staff : ${esc(staffOf(p).name)} (+${staffOf(p).bonus} jusqu'à la fin de la saison)">🧢+${staffOf(p).bonus}</span>` : ""}
    ${p.retiring ? `<span class="retb" title="Dernière saison : retraite en fin de saison">👴</span>` : ""}
    ${o.tag ? `<span class="tag">${o.tag}</span>` : ""}
    ${p.injured > 0 ? `<div class="cross${p.suspended ? " susp" : ""}" title="${p.suspended ? `Suspendu (carton rouge) : ${injTxt(p)}` : isSer(p) ? `Blessure grave : ${injTxt(p)} avant la fin de la saison` : `Blessé : ${injTxt(p)}`}">${p.suspended ? `<span class="rcard"></span>` : isSer(p) ? "🚑" : "🩹"}<span class="crn">${injTxt(p)}</span></div>` : ""}
  </div>`;
}
function pitchLinesH() {
  return `<svg class="lines" viewBox="0 0 68 60" preserveAspectRatio="none" fill="none" stroke="#ffffff99" stroke-width=".4">
    <rect x="1" y="1" width="66" height="58"/><path d="M24.85 1 A9.15 9.15 0 0 0 43.15 1"/>
    <rect x="13.85" y="42.5" width="40.3" height="16.5"/><rect x="24.85" y="53.5" width="18.3" height="5.5"/><circle cx="34" cy="49" r=".6" fill="#fff"/></svg>`;
}
function pitchLines() {
  return `<svg class="lines" viewBox="0 0 105 68" preserveAspectRatio="none" fill="none" stroke="#ffffff99" stroke-width=".4">
    <rect x="1" y="1" width="103" height="66"/><line x1="52.5" y1="1" x2="52.5" y2="67"/><circle cx="52.5" cy="34" r="9.15"/><circle cx="52.5" cy="34" r=".6" fill="#fff"/>
    <rect x="1" y="13.85" width="16.5" height="40.3"/><rect x="1" y="24.85" width="5.5" height="18.3"/><circle cx="11" cy="34" r=".5" fill="#fff"/>
    <rect x="87.5" y="13.85" width="16.5" height="40.3"/><rect x="98.5" y="24.85" width="5.5" height="18.3"/><circle cx="94" cy="34" r=".5" fill="#fff"/></svg>`;
}
const LK = (line, i) => (line === "gk" ? "G" : { def: "D", mid: "M", att: "A" }[line] + (i + 1));
const LINKS = {
  "4-3-3": "A1-A2,A2-A3,A1-M1,A2-M1,A2-M2,A2-M3,A3-M3,M1-M2,M2-M3,M1-D1,M1-D2,M2-D2,M2-D3,M3-D3,M3-D4,D1-D2,D2-D3,D3-D4,D2-G,D3-G",
  "4-4-2": "A1-A2,A1-M1,A1-M2,A2-M3,A2-M4,M1-M2,M2-M3,M3-M4,M1-D1,M2-D2,M3-D3,M4-D4,D1-D2,D2-D3,D3-D4,D2-G,D3-G",
  "3-5-2": "A1-A2,A1-M1,A1-M2,A2-M1,A2-M5,M1-M3,M1-M4,M2-M3,M3-M4,M4-M5,M2-D1,M3-D1,M3-D2,M4-D2,M4-D3,M5-D3,D1-D2,D2-D3,D1-G,D2-G,D3-G",
  "4-5-1": "A1-M1,A1-M3,A1-M5,M1-M2,M1-M3,M2-M3,M3-M4,M3-M5,M4-M5,M1-D1,M2-D1,M2-D2,M4-D3,M5-D4,D1-D2,D2-D3,D3-D4,D2-G,D3-G",
  "3-4-3": "A1-A2,A2-A3,A1-M1,A1-M2,A2-M2,A2-M3,A3-M3,A3-M4,M1-M2,M2-M3,M3-M4,M1-D1,M2-D1,M2-D2,M3-D2,M3-D3,M4-D3,D1-D2,D2-D3,D1-G,D2-G,D3-G",
  "5-3-2": "A1-A2,A1-M1,A1-M2,A2-M2,A2-M3,M1-M2,M2-M3,M1-D1,M1-D2,M2-D3,M3-D4,M3-D5,D1-D2,D2-D3,D3-D4,D4-D5,D2-G,D3-G,D4-G",
};
// Liens entre cartes : vert = même pays et même club, orange = même pays OU même club, gris = rien en commun
function linksSvg(P, formation, xs, mirror, side = "E") {
  const at = (k) => { const t = k[0], i = +k.slice(1) - 1; if (t === "G") return P.gk ? { p: P.gk, ...slotXY("gk", 0, 1, xs) } : null; const line = { D: "def", M: "mid", A: "att" }[t], arr = P[line] || []; return arr[i] ? { p: arr[i], ...slotXY(line, i, arr.length, xs, formation) } : null; };
  const out = [];
  for (const pair of (LINKS[formation] || "").split(",").filter(Boolean)) {
    const [ka, kb] = pair.split("-"), a = at(ka), b = at(kb); if (!a || !b) continue;
    const sc = countryOf(a.p) === countryOf(b.p), sk = clubOf(a.p).name === clubOf(b.p).name;
    const col = sc && sk ? "#2fb344" : sc || sk ? "#f5a524" : "#8a93a8";
    const x1 = mirror ? 100 - a.x : a.x, x2 = mirror ? 100 - b.x : b.x;
    out.push(`<line data-a="${side}:${ka}" data-b="${side}:${kb}" x1="${x1}" y1="${a.y}" x2="${x2}" y2="${b.y}" stroke="${col}" ${col === "#8a93a8" ? 'stroke-opacity=".55"' : ""}/>`);
  }
  return `<svg class="links" viewBox="0 0 100 100" preserveAspectRatio="none">${out.join("")}</svg>`;
}
// 3-5-2 : un milieu offensif axial (M1, un peu plus haut) devant 4 milieux répartis sur la largeur
const slotXY = (line, i, n, xs, f) => {
  if (f === "3-5-2" && line === "mid" && n === 5) { const dx = (xs.att - xs.mid) * 0.36; return i === 0 ? { x: xs.mid + dx, y: 50 } : { x: xs.mid - dx * 0.3, y: i * 20 }; }
  return { x: xs[line], y: line === "gk" ? 50 : ((i + 1) / (n + 1)) * 100 };
};
const EDIT_X = { gk: 7, def: 26, mid: 50, att: 75 };
const VIEW_X = { gk: 6, def: 17.5, mid: 31, att: 44 };

// ======================================================================
//  Calculs côté client (aperçu des puissances — mêmes formules que le moteur)
// ======================================================================
// Note sur une ligne : note réelle du poste (principal ou secondaire) si le joueur le tient, sinon pénalité
const effR = (p, line) => (p.position === line ? p.rating : p.ratings ? (p.ratings[line] > 0 ? p.ratings[line] : 0) : Math.max(1, p.rating - (line === "GK" ? 3 : 2)));
const secPos = (p) => (p.ratings ? ["GK", "DEF", "MID", "ATT"].find((k) => k !== p.position && p.ratings[k] > 0) : null);
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
function previewPowers(L, cap) {
  const get = (id) => S.G.pl.find((p) => p.id === id);
  const cb = (id) => (cap && cap.id === id ? cap.bonus : 0);
  const arr = (ids, pos) => ids.filter(Boolean).map((id) => effR(get(id), pos) + cb(id));
  const m = arr(L.mid, "MID"), a = arr(L.att, "ATT"), d = arr(L.def, "DEF"), gk = L.gk ? effR(get(L.gk), "GK") + cb(L.gk) : 1;
  const sum = (x) => x.reduce((t, v) => t + v, 0);
  return { mid: sum(m), att: sum(a), def: sum(d) + gk };
}
function autoLineup(roster, f) {
  const F = FORMS[f], used = new Set(), healthy = roster.filter((p) => p.injured <= 0);
  const take = (pos, n) => {
    const c = healthy.filter((p) => !used.has(p.id)).sort((a, b) =>
      (a.position === pos ? 0 : 1) - (b.position === pos ? 0 : 1) ||
      (pos !== "GK" ? (a.position === "GK") - (b.position === "GK") : 0) || b.rating - a.rating).slice(0, n);
    c.forEach((p) => used.add(p.id));
    return c.map((p) => p.id);
  };
  const pad = (a, n) => [...a, ...Array(Math.max(0, n - a.length)).fill(null)];
  return { gk: take("GK", 1)[0] ?? null, def: pad(take("DEF", F[0]), F[0]), mid: pad(take("MID", F[1]), F[1]), att: pad(take("ATT", F[2]), F[2]) };
}

// ======================================================================
//  Chargement des données
// ======================================================================
async function loadHome() {
  const { data } = await sb.from("supermanager_game_players")
    .select("club_name, supermanager_games(id, code, host_id, status, phase, season, round, settings)").eq("user_id", UID());
  S.home = (data || []).filter((r) => r.supermanager_games);
  render();
}
async function loadGame(id) {
  tutoLoadTexts();
  loadClubs().then(() => { if (REAL_CLUBS.__ok && !REAL_CLUBS.__drawn) { REAL_CLUBS.__drawn = true; render(); } });
  const prevPhase = S.G?.game?.id === id ? S.G.game.phase : null;
  const [g, gps, pl, ma, lg, ld, pre, hi] = await Promise.all([
    sb.from("supermanager_games").select("*").eq("id", id).maybeSingle(),
    sb.from("supermanager_game_players").select("*").eq("game_id", id).order("seat"),
    sb.from("supermanager_players").select("*").eq("game_id", id),
    sb.from("supermanager_matches").select("*").eq("game_id", id).order("id"),
    sb.from("supermanager_log").select("*").eq("game_id", id).order("id", { ascending: false }).limit(80),
    sb.from("supermanager_ledger").select("*").eq("game_id", id).order("id", { ascending: false }).limit(1000),
    sb.from("supermanager_presets").select("*").eq("game_id", id).order("created_at"),
    sb.from("supermanager_pl_hist").select("*").eq("game_id", id).order("id").limit(5000),
  ]);
  if (!g.data) { toast("Partie introuvable.", true); location.hash = "#/"; return; }
  if (g.data?.phase === "deadline" && Date.now() - (S.skewAt || 0) > 60000) { const t0 = Date.now(); try { const r = await api({ action: "time" }); S.skew = r.now - (t0 + Date.now()) / 2; S.skewAt = Date.now(); } catch {} }
  S.G = { game: g.data, gps: gps.data || [], pl: (pl.data || []).map((p) => (p.banned ? { ...p, injured: Math.max(p.injured || 0, 99) } : p.academy ? (p.owner_id ? { ...p, ac: p.owner_id, owner_id: `academy:${p.owner_id}` } : { ...p, owner_id: "academy:pool" }) : p)), ma: ma.data || [], log: lg.data || [], led: ld.data || [], hist: hi?.data || [], pre: pre.data || [] };
  const k = phaseKey(S.G.game);
  if (S.ui.key !== k || S.ui.gameId !== id) { S.view.tab = "play"; await resetUi(k, id); }
  subscribe(id);
  // Changement de phase : on laisse finir les animations de dés avant d'afficher l'écran suivant
  // L'écran reste figé sur l'état précédent pendant les animations (dés, attaque, défense, but) :
  // le nouveau score / résultat n'est affiché qu'une fois tout joué.
  S.holdN = (S.holdN || 0) + 1; S.hold = true;
  try { await playDiceEvents(); } finally { S.holdN -= 1; if (S.holdN <= 0) { S.holdN = 0; S.hold = false; } }
  render();
  { const m = S.G.game.state?.mini; // partie ouverte au Mini-Mercato avant le « coup de pouce » : on le génère une fois
    if (S.G.game.phase === "mini" && m && m.help?.v !== 2 && !S.miniSyncing) { S.miniSyncing = true; api({ action: "mini_sync", gameId: id }).then(() => loadGame(id)).catch(() => {}).finally(() => { S.miniSyncing = false; }); } }
  maybeOpenReplay(); // l'écran de score final attend la fin de l'animation des dés (et du but)
}
// Brouillon de composition (hors match) : gardé dans le navigateur, repris au prochain match
const draftKey = () => `sm_form_${S.G.game.id}`;
function initLineupLocal() {
  let d = null; try { d = JSON.parse(localStorage.getItem(draftKey()) || "null"); } catch {}
  if (d?.lineup && FORMS[d.formation]) { S.ui.formation = d.formation; S.ui.tactic = d.tactic || "balance"; S.ui.captain = d.captain || null; S.ui.lineup = keepLineup(d.lineup, myRoster(), d.formation); }
  else S.ui.lineup = autoLineup(myRoster(), S.ui.formation);
}
function saveDraft() { if (S.G.game.phase !== "match" && S.ui.lineup) { try { localStorage.setItem(draftKey(), JSON.stringify({ formation: S.ui.formation, tactic: S.ui.tactic, captain: S.ui.captain || null, lineup: S.ui.lineup })); } catch {} } }
async function resetUi(key, gameId) {
  S.ui = { key, gameId, sel: new Set(), sign: new Set(), sell: new Set(), build: new Set(), bid: 0, staff: new Set(), lineup: null, formation: me()?.formation || "4-3-3", tactic: "balance", selSlot: null, selCard: null };
  S.view.draftSel = null; S.view.draftOpen = true;
  const { data } = await sb.from("supermanager_choices").select("payload").eq("game_id", gameId).eq("key", key).maybeSingle();
  const p = data?.payload, ph = S.G.game.phase;
  if (p) {
    if (ph === "training") S.ui.sel = new Set(p.ids);
    if (ph === "scouting") { S.ui.sign = new Set(p.sign); S.ui.sell = new Set(p.sell); }
    if (ph === "academy") S.ui.acad = Array.isArray(p.slots) ? [...p.slots] : null;
    if (ph === "invest") S.ui.build = new Set(p.build);
    if (ph === "match") { S.ui.formation = p.formation; S.ui.tactic = p.tactic; S.ui.lineup = p.lineup; S.ui.staff = new Set(p.staff || []); S.ui.captain = p.captain || null; }
  }
  if (ph === "match" && !S.ui.lineup) {
    // Pas encore de choix pour cette journée : on reprend la dernière composition validée (formation, tactique, capitaine)
    const { data: prev } = await sb.from("supermanager_choices").select("payload").eq("game_id", gameId).like("key", "match:%").neq("key", key).order("updated_at", { ascending: false }).limit(1).maybeSingle();
    let q = prev?.payload; try { const d = JSON.parse(localStorage.getItem(`sm_form_${gameId}`) || "null"); if (d?.lineup && FORMS[d.formation]) q = d; } catch {}
    if (q?.lineup && FORMS[q.formation]) {
      S.ui.formation = q.formation; S.ui.tactic = q.tactic || "balance"; S.ui.captain = q.captain || null;
      S.ui.lineup = keepLineup(q.lineup, myRoster(), q.formation);
      const ids = [S.ui.lineup.gk, ...S.ui.lineup.def, ...S.ui.lineup.mid, ...S.ui.lineup.att];
      if (!ids.includes(S.ui.captain)) S.ui.captain = null;
    } else S.ui.lineup = autoLineup(myRoster(), S.ui.formation);
  }
}
// Reprend une composition : garde les joueurs encore disponibles, remplace les blessés / partis par le meilleur dispo au poste
function keepLineup(prev, roster, f) {
  const ok = new Map(roster.filter((p) => p.injured <= 0).map((p) => [p.id, p]));
  const keep = (id) => (ok.has(id) ? id : null);
  const L = { gk: keep(prev.gk), def: (prev.def || []).map(keep), mid: (prev.mid || []).map(keep), att: (prev.att || []).map(keep) };
  const used = new Set([L.gk, ...L.def, ...L.mid, ...L.att].filter(Boolean));
  const best = (pos) => { const c = [...ok.values()].filter((p) => !used.has(p.id)).sort((a, b) => (a.position === pos ? 0 : 1) - (b.position === pos ? 0 : 1) || (pos !== "GK" && a.position === "GK") - (pos !== "GK" && b.position === "GK") || b.rating - a.rating)[0]; if (c) used.add(c.id); return c ? c.id : null; };
  if (!L.gk) L.gk = best("GK");
  for (const [line, pos] of [["def", "DEF"], ["mid", "MID"], ["att", "ATT"]]) L[line] = L[line].map((id) => id || best(pos));
  return L;
}
function subscribe(id) {
  if (S.ch && S.chId === id) return;
  unsubscribe();
  S.chId = id;
  const ch = sb.channel("sm-" + id);
  for (const [t, f] of [["supermanager_games", `id=eq.${id}`], ["supermanager_game_players", `game_id=eq.${id}`], ["supermanager_players", `game_id=eq.${id}`], ["supermanager_matches", `game_id=eq.${id}`], ["supermanager_log", `game_id=eq.${id}`], ["supermanager_ledger", `game_id=eq.${id}`]]) {
    ch.on("postgres_changes", { event: "*", schema: "public", table: t, filter: f }, scheduleRefresh);
  }
  ch.subscribe();
  S.ch = ch;
}
function unsubscribe() { if (S.ch) sb.removeChannel(S.ch); S.ch = null; S.chId = null; }
function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { if (S.chId && !V.open) loadGame(S.chId); }, 350);
}
let mClosing = false;
setInterval(() => {
  const G = S.G, m = G?.game.phase === "deadline" ? G.game.state.mercato : null;
  if (!m || m.status !== "auction" || !m.cur) return;
  const left = (m.cur.endsAt - mNow()) / 1000, el = document.getElementById("mtimer");
  if (el) { el.textContent = Math.max(0, Math.ceil(left)); el.className = "mtimer" + (left <= 10 ? " hot" : ""); }
  if (left <= -0.4 && !mClosing) { mClosing = true; new Promise((r) => setTimeout(r, Math.random() * 700)).then(() => api({ action: "mercato_close", gameId: G.game.id })).catch(() => {}).finally(() => setTimeout(async () => { mClosing = false; if (S.G) await loadGame(S.G.game.id); }, 700)); }
}, 250);
setInterval(() => { if (S.session?.user && document.visibilityState === "visible") api({ action: "ping" }).catch(() => {}); }, 60000);
setInterval(() => { if (S.chId && !V.open && document.visibilityState === "visible") loadGame(S.chId); }, 20000);
// Salon avec date de début : le bouton « Lancer » s'active dès que la date est atteinte
setInterval(() => { const g = S.G?.game; if (g && g.status === "lobby" && g.settings?.startAt && Date.now() >= g.settings.startAt && S._startShown !== g.id) { S._startShown = g.id; render(); } }, 5000);
// Partie solo : on invite régulièrement le moteur à faire jouer les managers IA
let botBusy = false;
setInterval(async () => {
  const G = S.G;
  if (botBusy || !G || !G.game.settings?.solo || G.game.status !== "active" || document.visibilityState !== "visible" || !/^#\/game\//.test(location.hash)) return;
  botBusy = true;
  try { const r = await api({ action: "bot_tick", gameId: G.game.id }); if (r.n > 0 && S.G && S.G.game.id === G.game.id) await loadGame(G.game.id); } catch {} finally { botBusy = false; }
}, 2500);

// ======================================================================
//  Vues principales
// ======================================================================
// ---- Notifications de but / VAR dans les autres matchs de la journée (jingle + score actualisé, 5 s) ----
const GOALN = { base: {} };
function goalWatch() {
  const g = S.G?.game, live = g?.state?.live;
  if (!g || g.phase !== "match" || !live?.pairs) { GOALN.base = {}; return; }
  const shown = liveMine() || liveWatch();
  const nm = (id) => { const gp = S.G.gps.find((x) => x.user_id === id); return gp ? gp.club_name || gp.display_name : "Équipe fantôme"; };
  live.pairs.forEach((P) => {
    const key = [g.id, g.season, g.round, P.ids.a, P.ids.b].join(":"), a = P.goals?.a ?? 0, b = P.goals?.b ?? 0, old = GOALN.base[key];
    GOALN.base[key] = { a, b };
    if (!old || P === shown || (old.a === a && old.b === b)) return;
    const up = a + b > old.a + old.b;
    goalNote(up ? "⚽ BUT !" : "📺 BUT ANNULÉ (VAR)", `${nm(P.ids.a)} ${a}-${b} ${nm(P.ids.b)}`, up);
  });
}
function placeGoalNote() {
  const box = document.getElementById("goalnote"), pt = document.querySelector(".livepitch");
  if (!box) return;
  if (!pt) { box.style.display = "none"; return; }
  const r = pt.getBoundingClientRect();
  box.style.display = "flex"; box.style.left = Math.round(r.left + r.width / 2) + "px"; box.style.top = Math.round(r.bottom - 12) + "px";
}
function goalNote(title, text, up) {
  let box = document.getElementById("goalnote");
  if (!box) { box = document.createElement("div"); box.id = "goalnote"; document.body.appendChild(box); }
  box.style.cssText += ";position:fixed;transform:translate(-50%,-100%);z-index:2000;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none";
  const el = document.createElement("div");
  el.className = "gn" + (up ? "" : " gnvar");
  el.style.cssText = `display:flex;flex-direction:column;align-items:center;gap:2px;min-width:260px;max-width:420px;padding:8px 18px;border-radius:10px;background:rgba(8,20,40,.96);border:2px solid ${up ? "#f6d21b" : "#e5484d"};color:#fff;text-align:center;box-shadow:0 6px 22px rgba(0,0,0,.5)`;
  el.innerHTML = `<b>${title}</b><span>${esc(text)}</span>`;
  box.appendChild(el);
  placeGoalNote();
  try { const au = new Audio("audio/but.mp3"); au.volume = 0.7; au.play().catch(() => {}); } catch {}
  setTimeout(() => el.remove(), 5000);
}
window.addEventListener("resize", () => placeGoalNote());
window.__fmutGoalNote = goalNote;
let DRAGGING = false, DRAG_PEND = false, NDRAG = false;
// Le glisser natif est annulé par les gestionnaires de $app / $viewer (le glisser est géré au pointeur) : dans ce cas aucun
// « drop » ni « dragend » ne suivra, donc on ne doit surtout pas marquer un glisser en cours (sinon render() reste bloqué jusqu'à F5)
document.addEventListener("dragstart", (e) => { if (e.defaultPrevented) return; NDRAG = true; DRAGGING = true; });
// Filet de sécurité : un relâchement de souris prouve qu'aucun glisser natif n'est en cours
document.addEventListener("pointerup", () => { NDRAG = false; }, true);
document.addEventListener("drop", () => { NDRAG = false; DRAGGING = false; }, true); // avant les gestionnaires de dépôt, qui re-dessinent
document.addEventListener("dragend", () => { NDRAG = false; DRAGGING = false; if (DRAG_PEND) { DRAG_PEND = false; render(); } });
// Un glisser réellement en cours (filet de sécurité : si un relâchement se perd, l'affichage ne reste pas figé)
const dragBusy = () => NDRAG || !!DP?.on || !!LP?.on || (!!LP?.kind && Date.now() - (LP.t || 0) < 2500); // bouton enfoncé sur une carte : pas de re-dessin sous la souris
function render() {
  if (S.hold) return;
  if (dragBusy()) { DRAG_PEND = true; return; } // pas de re-dessin pendant un glisser-déposer (il l'annulerait)
  try { goalWatch(); } catch {}
  setTimeout(placeGoalNote, 0);
  const user = S.session?.user;
  document.getElementById("topright").innerHTML = user ? `<a href="#/"><button class="iconbtn" title="Accueil">🏠</button></a><button class="iconbtn" data-act="setopen" title="Paramètres">⚙️</button>` : langToggle();
  const sp = document.getElementById("setpop");
  const spHtml = !user ? "" : S.pseudo === "" ? pseudoPop() : S.view.jp ? joinPop() : S.view.admin ? adminPop() : S.view.set ? settingsPop() : S.view.popup === "guide" && S.G && /^#\/game\//.test(location.hash) ? guidePop() : S.view.popup === "steps" && S.G && /^#\/game\//.test(location.hash) ? stepsPop() : S.view.popup === "stat" && S.G && /^#\/game\//.test(location.hash) ? statPop() : S.view.popup === "bud" && S.G && /^#\/game\//.test(location.hash) ? mpop("budp", "💰 Budget", budgetPanel()) : S.view.popup === "steps" && false ? "" : S.view.popup === "gset" && S.G && /^#\/game\//.test(location.hash) ? gsetPop() : S.view.popup === "rules" && S.G && /^#\/game\//.test(location.hash) ? `<div class="popback" data-act="popclose"><div class="pop rules" data-act="noop"><div class="row sp pophead"><h2>📖 Règles du jeu</h2><button class="ghost" data-act="popclose">✕ Fermer</button></div><div class="popbody">${rulesBody()}</div></div></div>` : "";
  if (sp._h !== spHtml) { sp.innerHTML = spHtml; sp._h = spHtml; if (spHtml && (S.pseudo === "" || S.view.jp)) setTimeout(() => document.getElementById(S.pseudo === "" ? "ps-in" : "jp-club")?.focus(), 0); }
  let rb = document.getElementById("rulesbtn");
  if (!rb) { rb = document.createElement("button"); rb.id = "rulesbtn"; rb.title = "Règles du jeu"; rb.textContent = "📖"; rb.dataset.act = "setrules"; rb.addEventListener("click", onClick); document.body.appendChild(rb); }
  rb.hidden = !(user && /^#\/game\//.test(location.hash) && S.G);
  const tm = document.getElementById("topmid"), inG = /^#\/game\//.test(location.hash) && S.G && S.G.game.phase !== "lobby";
  if (tm) tm.innerHTML = user && inG ? (window.matchMedia("(max-width: 900px)").matches ? mobTopBar() : waitBar()) : "";
  document.body.classList.toggle("withsteps", !!(user && inG));
  const gm0 = location.hash.match(/^#\/game\/(.+)$/);
  document.body.classList.toggle("ingame", !!(user && gm0));
  document.body.classList.toggle("onhome", !!(user && !gm0));
  try { fitDraftRight(); requestAnimationFrame(fitDraftRight); setTimeout(fitDraftRight, 300); } catch {}
  try { tutoSync(user && gm0 && S.G && S.G.game.id === gm0[1] && S.G.game.phase !== "lobby" ? { gid: gm0[1], phase: S.G.game.phase, guide: GUIDE } : {}); } catch {}
  chat.sync(user && gm0 && S.G && S.G.game.id === gm0[1] ? { id: gm0[1], gps: S.G.gps } : null);
  const landing = !user && !/^#\/(login|join\/)/.test(location.hash);
  document.body.classList.toggle("landing", landing);
  if (!user) { try { mobileSync({ inGame: false }); } catch {} $app.innerHTML = landing ? landingView() + (S.view.lpr ? landRulesPop() : "") : authView(); if (S.view.lpr && S.view.rq) setTimeout(rulesFilter, 0); return; }
  const ms0 = [...document.querySelectorAll(".mscroll")].map((e) => e.scrollTop), pb0 = document.querySelector(".popbody"), pst = pb0 ? pb0.scrollTop : 0, pq0 = document.activeElement?.id === "rulesq";
  const m = location.hash.match(/^#\/game\/(.+)$/);
  if (m && S.G && S.G.game.id === m[1]) $app.innerHTML = gameView();
  else if (m) $app.innerHTML = `<p class="muted">Chargement de la partie…</p>`;
  else $app.innerHTML = homeView() + (S.view.lpr ? landRulesPop() : "");
  renderDrafter();
  renderLive();
  centerActbar();
  if (!m) { try { mobileSync({ inGame: false }); } catch {} }
  try { const mg = m ? me?.() : null; mobileSync({ inGame: !!(m && S.G && S.G.game.id === m[1] && S.G.game.phase !== "lobby"), tab: S.view.tab, club: mg ? esc(mg.club_name) : "", color: mg?.color, budget: mg ? M(mg.budget) : "", openForm: () => A.openform(), openGSet: () => { S.view.popup = "gset"; render(); } }); } catch {}
  document.querySelectorAll(".mscroll").forEach((e, i) => { if (ms0[i]) e.scrollTop = ms0[i]; });
  if (pst) { const pb = document.querySelector(".popbody"); if (pb) pb.scrollTop = pst; }
  if (pq0) { const q = document.getElementById("rulesq"); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }
}

const langToggle = () => `<span class="lang"><button class="${getLang() === "fr" ? "on" : ""}" data-act="lplang" data-l="fr" title="Français"><img src="img/fr.svg" alt="FR"></button><button class="${getLang() === "en" ? "on" : ""}" data-act="lplang" data-l="en" title="English"><img src="img/gb.svg" alt="EN"></button></span>`;
const chat = createChat({ sb, esc, getUid: () => S.session?.user?.id });
const PSEUDO_RE = /^[\p{L}\p{N}_.\-]{3,20}$/u;
function pseudoPop() {
  return `<div class="popback"><div class="pop setpop" data-act="noop"><div class="row sp pophead"><h2>👤 Choisis ton pseudo</h2></div>
    <div class="popbody"><p class="muted small">Ce pseudo sera visible par tous les joueurs (salons et parties). Il est unique et ne pourra plus être modifié.</p>
      <input id="ps-in" maxlength="20" autocomplete="off" placeholder="3 à 20 caractères, sans espace">
      <p style="margin-top:12px"><button class="primary" data-act="savepseudo">Valider mon pseudo</button></p></div></div></div>`;
}
function joinPop() {
  const jp = S.view.jp;
  return `<div class="popback" data-act="jpclose"><div class="pop setpop" data-act="noop"><div class="row sp pophead"><h2>🌐 ${esc(jp.name)}</h2><button class="ghost" data-act="jpclose">✕ Fermer</button></div>
    <div class="popbody"><label>Nom de ton club (vide = au hasard)</label><input id="jp-club" maxlength="28" autocomplete="off">
      <p style="margin-top:12px"><button class="primary" data-act="jpgo">Rejoindre le salon</button></p></div></div></div>`;
}
function settingsPop() {
  const u = S.session.user;
  return `<div class="popback" data-act="setclose"><div class="pop setpop" data-act="noop"><div class="row sp pophead"><h2>⚙️ Paramètres</h2><button class="ghost" data-act="setclose">✕ Fermer</button></div>
    <div class="popbody"><p class="small"><b>👤 ${esc(S.pseudo || "")}</b></p><p class="muted small">${esc(u.email)}</p>
      <div class="setrow"><button data-act="setrules">📖 Règles du jeu</button></div>
      ${S.G && /^#\/game\//.test(location.hash) && !isMobile() ? `<div class="setrow"><button data-act="tutorestart">🎓 Revoir le tutoriel</button></div>` : ""}
      <div class="setrow"><span>🌐 Langue</span>${langToggle()}</div>
      <div class="setrow"><button data-act="adminopen">🛡️ Admin Mode</button></div>
      <div class="setrow"><button class="danger" data-act="logout">Déconnexion</button></div></div></div></div>`;
}
function adminPop() {
  const A = (S.admin ||= { pw: "", ok: false, tab: "users", users: null, err: "", busy: false });
  const tabs = [["users", "👥 Utilisateurs"], ["tuto", "🎓 Tutoriel"]];
  if (!A.ok) return `<div class="popback" data-act="adminclose"><div class="pop setpop" data-act="noop"><div class="row sp pophead"><h2>🛡️ Admin Mode</h2><button class="ghost" data-act="adminclose">✕ Fermer</button></div>
    <div class="popbody"><label>Mot de passe administrateur</label><input id="admin-pw" type="password" autocomplete="off" value="${esc(A.pw)}"><p class="bad small">${esc(A.err)}</p><p><button class="primary" data-act="adminlogin" ${A.busy ? "disabled" : ""}>${A.busy ? "Vérification…" : "Entrer"}</button></p></div></div></div>`;
  const fd = (d) => (d ? new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }) : "—");
  let body = "";
  if (A.tab === "tuto") {
    const defs = tutoDefaults(GUIDE); let grp = "";
    body = `<div class="row sp"><h2>🎓 Textes du tutoriel</h2><button class="primary" data-act="tutosave" ${A.busy ? "disabled" : ""}>${A.busy ? "Enregistrement…" : "💾 Enregistrer tout"}</button></div>
      <p class="muted small">Modifie les titres et les textes affichés dans le tutoriel (PC). Une ligne vide = paragraphe suivant. Le bouton ↺ remet le texte d'origine. ${A.msg ? `<b class="${A.msg.bad ? "bad" : "ok"}">${esc(A.msg.t)}</b>` : ""}</p>
      ${defs.map((d) => { const h = d.group !== grp ? `<h3 style="margin:22px 0 6px">${esc(grp = d.group)}</h3>` : ""; return h + `<div class="tutoed" data-k="${esc(d.k)}" data-dt="${esc(d.title)}" data-db="${esc(d.body)}"><div class="row sp"><label><code>${esc(d.k)}</code>${d.custom ? " · ✏️ modifié" : ""}</label><button class="ghost" data-act="tutoreset">↺ Valeur d'origine</button></div><input class="te-t" value="${esc(d.curTitle)}" style="width:100%"><textarea class="te-b" rows="${Math.min(10, Math.max(3, Math.ceil(d.curBody.length / 110) + (d.curBody.split("\n").length - 1)))}" style="width:100%;margin-top:6px">${esc(d.curBody)}</textarea></div>`; }).join("")}`;
  } else if (A.tab === "users") {
    const us = A.users;
    body = `<div class="row sp"><h2>👥 Utilisateurs${us ? ` (${us.length})` : ""}</h2><button data-act="adminrefresh">↻ Actualiser</button></div>
      <p class="muted small">En ligne = actif dans les 2 dernières minutes avec la page ouverte.</p>
      ${us ? `<table class="admtab"><tr><th></th><th>Pseudo</th><th>Email</th><th>Compte créé le</th><th>Dernière activité</th></tr>${us.map((u) => `<tr><td><span class="odot ${u.online ? "on" : "off"}" title="${u.online ? "En ligne" : "Hors ligne"}"></span></td><td>${esc(u.pseudo || "—")}${u.bot ? " 🤖" : ""}</td><td>${esc(u.email || "—")}</td><td>${fd(u.created_at)}</td><td>${fd(u.last_seen)}</td></tr>`).join("")}</table>` : `<p class="muted">Chargement…</p>`}`;
  }
  return `<div class="admfull"><div class="admside"><h3>🛡️ Admin</h3>${tabs.map(([k, l]) => `<button class="admtabbtn ${A.tab === k ? "on" : ""}" data-act="admintab" data-k="${k}">${l}</button>`).join("")}<div style="flex:1"></div><button class="ghost" data-act="adminclose">✕ Quitter</button></div><div class="admmain">${body}</div></div>`;
}
async function adminLoad() {
  const A = S.admin;
  try { const r = await api({ action: "admin_users", password: A.pw }); A.users = r.users; A.ok = true; A.err = ""; } catch (e) { A.ok = false; A.err = e.message; A.users = null; }
  A.busy = false; render();
}
function landRulesPop() {
  return `<div class="popback" data-act="lpclose"><div class="pop rules" data-act="noop"><div class="row sp pophead"><h2>📖 Règles du jeu</h2><button class="ghost" data-act="lpclose">✕ Fermer</button></div><div class="popbody">${rulesBody()}</div></div></div>`;
}
function centerActbar() {
  const mc = document.querySelector(".mainc");
  if (mc) { const r = mc.getBoundingClientRect(); document.documentElement.style.setProperty("--abx", Math.round(r.left + r.width / 2) + "px"); }
}
window.addEventListener("resize", centerActbar);

function authView() {
  return `<div class="card" style="max-width:480px;margin:60px auto">
    <p class="small" style="margin:0 0 8px"><a href="#/">← Accueil</a></p>
    <div class="authlogo"><img src="img/logo.svg" alt="FMUT"></div><h2 style="text-align:center">Football Manager Ultimate Team (FMUT)</h2>
    <p class="muted">Gère ton club de football et affronte 1 à 5 autres managers, tour par tour.</p>
    <label>Email</label><input id="email" type="email" autocomplete="email">
    <label>Mot de passe</label><input id="password" type="password" autocomplete="current-password">
    <label>Pseudo (unique, choisi à la création du compte)</label><input id="pseudo" maxlength="20" autocomplete="nickname" placeholder="3 à 20 caractères, sans espace">
    <div class="row" style="margin-top:16px"><button class="primary grow" data-act="login">Se connecter</button><button class="grow" data-act="signup">Créer un compte</button></div></div>`;
}

function homeView() {
  const joinCode = (location.hash.match(/^#\/join\/(.+)$/) || [])[1] || "";
  const name = esc(S.pseudo || S.session.user.email.split("@")[0]);
  const ht = joinCode ? "join" : S.view.ht || (S.home && !S.home.length ? "create" : "mine");
  const tabs = [["mine", "🎮 Mes parties"], ["rooms", "🌐 Salons publics"], ["create", "➕ Créer une partie"], ["join", "🔑 Rejoindre avec un code"], ["solo", "🤖 Jouer en solo"]];
  const P = (k, html) => `<div class="hpanel ${ht === k ? "" : "off"}" data-hp="${k}">${html}</div>`;
  return `<div class="card homebox"><div class="tabs">${tabs.map(([k, l]) => `<button data-act="htab" data-k="${k}" class="${ht === k ? "on" : ""}">${l}</button>`).join("")}</div>
    ${P("mine", `
      ${S.home === null ? `<p class="muted">Chargement…</p>` : `<div class="hseg"><button data-act="hfilter" data-k="active" class="${(S.homeFilter || "active") === "active" ? "on" : ""}">▶ En cours (${S.home.filter((r) => r.supermanager_games.status !== "finished").length})</button><button data-act="hfilter" data-k="archived" class="${S.homeFilter === "archived" ? "on" : ""}">🗄 Archivé (${S.home.filter((r) => r.supermanager_games.status === "finished").length})</button></div>`}
      ${S.home === null ? "" : S.home.filter((r) => (S.homeFilter === "archived") === (r.supermanager_games.status === "finished")).length ? `<table><tr><th>Code</th><th>Club</th><th>Mode</th><th>État</th><th></th></tr>
        ${S.home.filter((r) => (S.homeFilter === "archived") === (r.supermanager_games.status === "finished")).map((r) => { const g = r.supermanager_games; return `<tr><td><b>${esc(g.code)}</b></td><td>${esc(r.club_name)}</td><td><span class="pill ${g.settings?.solo ? "mode-solo" : "mode-multi"}">${g.settings?.solo ? "🤖 Solo" : "👥 Multi"}</span></td><td>${esc(GUIDE[g.phase]?.title.split(" — ")[0].split(" : ")[0] || g.phase)}${g.season ? ` · saison ${g.season}` : ""}</td><td class="right"><a href="#/game/${g.id}"><button>Ouvrir</button></a>${g.host_id === UID() && g.status !== "finished" ? ` <button data-act="archgame" data-id="${g.id}" data-code="${esc(g.code)}" title="Archiver la partie (créateur) : plus personne ne peut y jouer, l'animation de fin de partie se débloque">🗄 Archiver</button>` : ""}${g.host_id === UID() ? ` <button class="danger" data-act="delgame" data-id="${g.id}" data-code="${esc(g.code)}">🗑 Supprimer</button>` : ""}</td></tr>`; }).join("")}</table>` : `<p class="muted">${S.homeFilter === "archived" ? "Aucune partie archivée." : "Aucune partie en cours."}</p>`}
    `)}
    ${P("rooms", `
      <div class="row sp" style="margin-bottom:8px"><h2 style="margin:0">🌐 Salons publics</h2><button data-act="refreshrooms">↻ Actualiser</button></div>
        ${S.rooms === null || S.rooms === undefined ? `<p class="muted">Chargement…</p>` : S.rooms.length ? S.rooms.map((r) => `<div class="presetrow roomrow"><div class="grow"><b>${esc(r.name || r.host)}</b> <span class="muted small">· 👑 ${esc(r.host)} · ${r.n}/${r.max} managers · ${r.budget} M€ · gloire ${r.target} · ${r.real ? "joueurs réels" + (r.champ ? " (" + esc(r.champ) + ")" : "") : "fictifs"}${r.startAt ? " · 🕒 début " + fmtStart(r.startAt) : ""}</span></div><button class="ok" data-act="joinpub" data-code="${esc(r.code)}" data-name="${esc(r.name || r.host)}">Rejoindre</button></div>`).join("") : `<p class="muted small">Aucun salon public en attente. Crée le tien !</p>`}
        <p class="muted small">Clique sur « Rejoindre » : on te demandera le nom de ton club.</p>
    `)}
    ${P("create", `
        <div class="grid g2"><div><label>Nom du salon</label><input id="c-room" maxlength="30" placeholder="Salon de ${name}"></div><div><label>Nom de ton club (vide = au hasard)</label><input id="c-club" maxlength="28"></div></div>
        <div class="grid g3"><div><label>Joueurs max</label><select id="c-max">${[2, 3, 4, 5, 6].map((n) => `<option ${n === 6 ? "selected" : ""}>${n}</option>`).join("")}</select></div>
        <div><label>Budget de départ (M€)</label><input id="c-budget" type="number" value="120" min="60" max="300"></div>
        <div><label>Gloire à atteindre</label><input id="c-target" type="number" value="40" min="20" max="100"></div></div>
        <div class="grid g2" style="margin-top:10px"><div><label>Salon</label><select id="c-vis"><option value="public">🌐 Public (visible dans la liste)</option><option value="private">🔒 Privé (mot de passe)</option></select></div>
        <div id="c-pw-wrap" style="display:none"><label>Mot de passe du salon</label><input id="c-pw" maxlength="32" autocomplete="off"></div>
        <div id="c-start-wrap"><label>Début de la partie (facultatif)</label><input id="c-start" type="datetime-local"><div class="muted small">La partie ne pourra pas être lancée avant cette date.</div></div></div>
        <div style="margin-top:10px"><label>Mode de jeu</label><select id="c-real"><option value="0">Joueurs fictifs</option><option value="1">Joueurs réels</option></select></div>
        <div style="margin-top:10px"><label class="chk"><input type="checkbox" id="c-acad" checked> 🎓 Mode Centre de formation</label><br><label class="chk"><input type="checkbox" id="c-ret" checked> 👴 Mode Retraités</label></div>
        <div id="c-champ-wrap" style="margin-top:10px;display:none"><label>Championnats (un ou plusieurs)</label><div id="c-champ" class="champlist"><span class="muted small">Chargement…</span></div></div>
        <p style="margin-top:14px"><button class="primary" data-act="create">Créer le salon</button></p>
    `)}
    ${P("join", `
        <div class="grid g3"><div><label>Code d'invitation</label><input id="j-code" maxlength="5" value="${esc(joinCode)}" style="text-transform:uppercase"></div>
        <div><label>Nom de ton club</label><input id="j-club" maxlength="28"></div></div>
        <div style="margin-top:10px"><label>Mot de passe (salon privé uniquement)</label><input id="j-pw" maxlength="32" autocomplete="off"></div>
    `)}
    ${P("solo", `
        <h2 style="margin:0 0 4px">🤖 Jouer en solo</h2>
        <p class="muted small" style="margin-top:0">Tu affrontes 3 managers pilotés par l'IA : <b>Alexandre</b> (Football Champagne), <b>Thomas</b> (Les Manchots Empereurs) et <b>David</b> (Team OG). Ils draftent, s'entraînent, négocient au mini‑mercato et au mercato, enchérissent le dernier jour et jouent leurs matchs comme un vrai manager.</p>
        <div class="grid g2"><div><label>Niveau de l'IA</label><select id="s-ai">
          <option value="weak">🟢 Faible — 25 % des règles exploitées</option>
          <option value="medium" selected>🟡 Moyen — 50 % des règles exploitées</option>
          <option value="strong">🟠 Fort — 75 % des règles exploitées</option>
          <option value="legend">🔴 Légendaire — 100 % des règles (très difficile à battre)</option></select></div>
        <div><label>Nom de ton club (vide = au hasard)</label><input id="s-club" maxlength="28"></div></div>
        <div class="grid g2" style="margin-top:10px"><div><label>Budget de départ (M€)</label><input id="s-budget" type="number" value="120" min="60" max="300"></div>
        <div><label>Gloire à atteindre</label><input id="s-target" type="number" value="40" min="20" max="100"></div></div>
        <div style="margin-top:10px"><label>Mode de jeu</label><select id="s-real"><option value="0">Joueurs fictifs</option><option value="1">Joueurs réels</option></select></div>
        <div style="margin-top:10px"><label class="chk"><input type="checkbox" id="s-acad" checked> 🎓 Mode Centre de formation</label><br><label class="chk"><input type="checkbox" id="s-ret" checked> 👴 Mode Retraités</label><br><label class="chk"><input type="checkbox" id="s-tuto"${tutoSeen() ? "" : " checked"}> 🎓 Tutoriel activé (PC)</label></div>
        <div id="s-champ-wrap" style="margin-top:10px;display:none"><label>Championnats (un ou plusieurs)</label><div id="s-champ" class="champlist"><span class="muted small">Chargement…</span></div></div>
        <p class="muted small">Le niveau ne joue que sur les matchs (composition et jeu en direct : à chaque décision, l'IA applique sa stratégie complète avec une probabilité de 25 / 50 / 75 / 100 %). Partout ailleurs (draft, finances, entraînement, recrutement, offres, prêts, enchères…) les IA jouent toujours au meilleur de leurs moyens.</p>
        <p style="margin-top:14px"><button class="primary" data-act="solocreate">Lancer la partie solo</button></p>
    `)}</div>`;
}

function stepExtra(k, label) {
  const { game } = S.G;
  return k === "match" ? (game.phase === "match" ? `Saison ${game.season} · J${game.round}/${game.state.schedule?.length || 5}` : game.phase === "mini" ? `Saison ${game.season} · Mini-Mercato` : `Saison ${game.season || 1}`) : label;
}
function stepper() {
  const { game } = S.G;
  const idx = STEPS.findIndex(([k]) => k === (game.phase === "mini" ? "match" : game.phase));
  const finished = game.phase === "finished";
  return `<div class="stepper">${STEPS.map(([k, label], i) => {
    const skip = k === "finance" && game.season <= 1 && game.phase !== "finance";
    const cls = finished || i < idx || skip ? "done" : i === idx ? "cur" : "";
    const extra = stepExtra(k, label);
    return `<div class="st ${cls}"><b>${i + 1}</b>${esc(extra)}</div>`;
  }).join("")}</div>`;
}

function guideBox() {
  const { game } = S.G, g = GUIDE[game.phase];
  if (!g) return "";
  const gp = me();
  let todo = g.todo;
  if (game.phase === "training") todo = `Tu peux entraîner <b>${1 + gp.lvl_training}</b> joueur(s). ${g.todo}`;
  if (game.phase === "scouting") todo = `Tu as <b>${1 + gp.lvl_scouting}</b> tirage(s) de joueur. ${g.todo}`;
  return `<div class="guide"><div class="ico">${g.ico}</div><div>
    <h2>${esc(g.title)}</h2><p class="what">${g.what}</p>
    <div class="todo">👉 <b>À toi de jouer :</b> ${todo}</div>
    ${g.more.length ? `<details><summary>Comment ça marche ? (règles détaillées)</summary><ul>${g.more.map((m) => `<li>${m}</li>`).join("")}</ul></details>` : ""}</div></div>`;
}

function recapAvail() {
  const { game } = S.G, r = game.state?.recap;
  const next = { training: "scouting", scouting: "invest", academy: "invest", invest: "mercato", deadline: "match" };
  if (!r || (next[r.from] !== game.phase && !(r.from === "scouting" && game.phase === "academy")) || (game.phase === "match" && game.round > 1)) return null;
  return { lines: r.lines, lbl: { training: "l'entraînement", scouting: "le recrutement", academy: "le centre de formation", invest: "les investissements", deadline: "le dernier jour du mercato" }[r.from] };
}

function standings() {
  const { game, gps } = S.G;
  const inSeason = ["match", "mini"].includes(game.phase);
  const waiting = ["finance", "training", "scouting", "academy", "invest", "mercato", "mini", "match"].includes(game.phase);
  const club = (g) => `<td><span class="dot" style="background:${esc(g.color)}"></span><b>${esc(g.club_name)}</b> <span class="pill">${jLabel(g.user_id)}</span><br><span class="muted small">${esc(g.display_name)}</span></td>`;
  const rdy = (g) => (waiting ? `<td>${g.ready ? `<span class="pill ok">prêt</span>` : `<span class="pill wait">…</span>`}</td>` : "");
  const bySeason = [...gps].sort((a, b) => b.season_pts - a.season_pts || (b.season_gf - b.season_ga) - (a.season_gf - a.season_ga) || b.season_gf - a.season_gf);
  const byAll = [...gps].sort((a, b) => b.gloire - a.gloire || b.titles - a.titles || Number(b.budget) - Number(a.budget));
  const seasonT = inSeason ? `<div class="card"><h3>Classement de la saison ${game.season}</h3>
    <table><tr><th>#</th><th>Club</th><th>Pts</th><th>BP</th><th>BC</th><th>Diff</th>${waiting ? "<th></th>" : ""}</tr>
    ${bySeason.map((g, i) => `<tr class="${g.user_id === UID() ? "me" : ""}"><td>${i + 1}</td>${club(g)}<td><b>${g.season_pts}</b></td><td>${g.season_gf}</td><td>${g.season_ga}</td><td>${sign(g.season_gf - g.season_ga)}</td>${rdy(g)}</tr>`).join("")}</table></div>` : "";
  return `${seasonT}<div class="card"><h3>Classement général <span class="muted small">(toutes saisons)</span></h3>
    <table><tr><th>#</th><th>Club</th><th>Gloire</th><th>Titres</th><th>Budget</th>${inSeason ? "" : waiting ? "<th></th>" : ""}</tr>
    ${byAll.map((g, i) => `<tr class="${g.user_id === UID() ? "me" : ""}"><td>${i + 1}</td>${club(g)}<td><b>${g.gloire}</b></td><td>${g.titles}</td><td>${M(g.budget)} M€</td>${inSeason ? "" : rdy(g)}</tr>`).join("")}</table>
    <p class="muted small">Victoire : atteindre ${game.settings.targetGloire} points de gloire au total. La gloire s'additionne saison après saison.</p></div>`;
}
// Une ligne du journal : si une seule équipe est citée, on l'affiche en pastille à ses couleurs, suivie de l'action
function logLine(l) {
  const text = String(l.text), hits = S.G.gps.filter((g) => g.club_name && text.includes(g.club_name));
  if (hits.length !== 1 || text.indexOf(hits[0].club_name) > 30) return `<div class="${esc(l.kind)}"><span class="lt">${esc(text)}</span></div>`;
  const g = hits[0], i = text.indexOf(g.club_name), sc = schemeOf(g.user_id);
  const rest = (text.slice(0, i) + " " + text.slice(i + g.club_name.length)).replace(/\s+/g, " ").replace(/^\s*[:·\-–—]\s*/, "").replace(/\s+([,.;!])/g, "$1").trim();
  return `<div class="${esc(l.kind)}"><span class="lgb" style="background:${sc.c1};color:${sc.c2};border-color:${sc.c2}">${esc(g.club_name)}</span><span class="lt"> : ${esc(rest)}</span></div>`;
}
const logBox = () => `<div class="card logcard"><div class="loghead"><h3>📜 Journal <span class="logn">${S.G.log.length}</span></h3></div><div class="log">${S.G.log.map(logLine).join("")}</div></div>`;
const SCHEMES = {
  ciel: { n: "Bleu clair / blanc", c1: "#7ec8f5", c2: "#ffffff" }, rouge: { n: "Rouge / blanc", c1: "#d62839", c2: "#ffffff" }, marine: { n: "Bleu foncé / rouge", c1: "#1b2f7a", c2: "#e5484d" },
  orange: { n: "Orange / noir", c1: "#f57c00", c2: "#111111" }, jaune: { n: "Jaune / noir", c1: "#f6d21b", c2: "#111111" }, blanc: { n: "Blanc / noir", c1: "#f5f5f5", c2: "#111111" },
};
const schemeOf = (uid) => { const k = S.G.game.state?.colors?.chosen?.[uid]; return SCHEMES[k] || { c1: gpOf(uid)?.color || "#4f8cff", c2: "#ffffff" }; };
const LVL_NAMES = {
  stadium: ["Terrain communal", "Stade municipal", "Grand Stade", "Colisée"],
  training: ["Terrain vague", "Terrain d'entraînement", "Centre d'entraînement", "Complexe d'entraînement"],
  scouting: ["Réseau local", "Recruteurs régionaux", "Recruteurs nationaux", "Recruteurs internationaux"],
  academy: ["Centre Communal", "Centre Départemental", "Centre Régional", "Centre National"],
  medical: ["Staff réduit", "Staff de base", "Staff étoffé", "Staff d'élite"],
};
const LVL_FX = {
  stadium: (l) => `Revenus : +${15 * l} M€ / saison`,
  training: (l) => `Entraîne ${1 + l} joueur(s)`,
  scouting: (l) => `${1 + l} tirage(s) de joueur`,
  academy: (l) => ["1 jeune (note 1-2) · 1 place (+1, revente 70 %)", "2 jeunes (1-2, 2-3) · 2 places (+1/+2, revente 85 %)", "2 jeunes (2-3, 3-4) · 3 places (+1/+2/+2, revente 100 %)", "2 jeunes (2-4, 3-5) · 3 places (+2/+2/+3, revente 120 %)"][l],
  medical: (l) => (l ? `${l + 1} cartes Staff proposées par amélioration` : "Aucune carte Staff"),
};
function buildCard(k, g) {
  if (k === "medical") { const sc0 = schemeOf(g.user_id); return `<div class="bcard" style="--c1:${sc0.c1};--c2:${sc0.c2}"><div class="btag">COACHING</div><div class="bname">Staff</div><div class="bcost"><span class="cur">PAS DE NIVEAU</span></div><div class="bico">${BUILD[k].ico}</div><div class="bfx">2 cartes Staff proposées si tu choisis le Coaching</div></div>`; }
  const lvl = g["lvl_" + k], costs = [0, 1, 2, 3].map((n) => (n ? 5 + 15 * n : 0));
  const sc = schemeOf(g.user_id);
  return `<div class="bcard" style="--c1:${sc.c1};--c2:${sc.c2}"><div class="btag">${BUILD[k].name.toUpperCase()} · NIVEAU ${lvl}</div><div class="bname">${esc(LVL_NAMES[k][lvl])}</div>
    <div class="bcost">${costs.map((c, n) => `<span class="${n === lvl ? "cur" : ""}">${n === 0 ? "GRATUIT" : c + "M"}</span>`).join("")}</div>
    <div class="bico">${BUILD[k].ico}</div><div class="bfx">${LVL_FX[k](lvl)}</div></div>`;
}
const acadOn = () => S.G?.game?.settings?.academy !== false, retOn = () => S.G?.game?.settings?.retirees !== false;
function leftPanel() {
  const g = me();
  return `<div class="card clubcard"><div class="row sp"><b class="cname"><span class="dot" style="background:${esc(g.color)}"></span>${esc(g.club_name)}</b><span class="pill">${jLabel(g.user_id)}</span></div>
      <div class="cmoney">${M(g.budget)} M€</div></div>
    ${["stadium", "training", "scouting", ...(acadOn() ? ["academy"] : []), "medical"].map((k) => buildCard(k, g)).join("")}
    ${formationTile()}<div class="center mclose"><button class="ghost" data-m="club">Fermer</button></div>`;
}
function formationTile() {
  const sc = schemeOf(UID()), game = S.G.game, live = !!liveMine(), on = !live;
  const sub = live ? "Match en cours" : on ? (game.phase === "match" && !resting() && me().ready ? "Choix enregistrés 🔒" : S.ui.formation || me()?.formation || "") : "";
  return `<div class="ftile ${on ? "" : "off"}" data-act="openform" style="--c1:${sc.c1};--c2:${sc.c2}"><div class="fpitch">${pitchLines()}</div><div class="flab">FORMATION</div><div class="fsub">${esc(sub)}</div></div>`;
}
function topActs() {
  const r = recapAvail();
  return `<div class="hbtn">${r ? `<button class="hot" data-act="popup" data-p="recap">🧾 Résultat précédent</button>` : ""}</div>`;
}
function todoLine() {
  const { game } = S.G, g = GUIDE[game.phase], gp = me();
  if (!g || ["lobby", "draft", "deadline", "mini", "mercato"].includes(game.phase)) return "";
  if (gp?.ready && WAITING.includes(game.phase)) return "";
  let todo = g.todo;
  if (game.phase === "training") todo = `Tu peux entraîner <b>${1 + gp.lvl_training}</b> joueur(s). ${g.todo}`;
  if (game.phase === "scouting") todo = `Tu as <b>${1 + gp.lvl_scouting}</b> tirage(s) de joueur. ${g.todo}`;
  return `<div class="todoline"><span>${g.ico}</span><div><b>${esc(g.title)}</b> — 👉 ${todo}</div></div>`;
}
// Règles : recherche (le filtre est appliqué au rendu, puis en direct pendant la frappe)
const rnorm = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function rulesBody() {
  const q = rnorm(S.view.rq || "").trim(), g = S.G ? GUIDE[S.G.game.phase] : null;
  const secs = RULES_SECTIONS.map((r) => `<section class="rsec" id="r-${r.id}" data-t="${esc(rnorm(r.title + " " + r.html.replace(/<[^>]+>/g, " ")))}" ${q && !rnorm(r.title + " " + r.html.replace(/<[^>]+>/g, " ")).includes(q) ? 'hidden' : ""}><h3>${r.ico} ${r.title}</h3>${r.html}</section>`).join("");
  return `<div class="rsearch"><input id="rulesq" type="search" placeholder="🔎 Rechercher une règle (lien, blessure, VAR, salaire…)" value="${esc(S.view.rq || "")}" autocomplete="off"><span id="rcount" class="muted small"></span></div>
    <div class="rtoc">${RULES_SECTIONS.map((r) => `<span class="rchip" data-act="rgo" data-id="${r.id}">${r.ico} ${r.title.replace(/^(Intersaison \d — |Le match, étape \d : )/, "")}</span>`).join("")}</div>
    ${g ? `<div class="rnow"><b>Tu en es à : ${g.ico} ${g.title}</b><br><span class="muted small">${g.what}</span></div>` : ""}
    <div id="rsecs">${secs}</div><p id="rnone" class="muted" hidden>Aucune règle ne correspond à cette recherche.</p>`;
}
function rulesFilter() {
  const q = rnorm(S.view.rq || "").trim(); let n = 0;
  document.querySelectorAll("#rsecs .rsec").forEach((s) => { const ok = !q || (isEn() ? rnorm(s.textContent) : s.dataset.t).includes(q); s.hidden = !ok; if (ok) n++; });
  document.querySelectorAll(".rtoc .rchip").forEach((a) => (a.hidden = !!q && document.getElementById("r-" + a.dataset.id)?.hidden));
  const none = document.getElementById("rnone"); if (none) none.hidden = n > 0;
  const c = document.getElementById("rcount"); if (c) c.textContent = q ? `${n} section(s)` : "";
}
document.addEventListener("input", (e) => { if (e.target.id === "rulesq") { S.view.rq = e.target.value; rulesFilter(); } });
function confirmBox() {
  const c = S.view.cfm; if (!c) return "";
  const ps = c.pids.map((id) => S.G.pl.find((p) => p.id === id)).filter(Boolean);
  if (!ps.length) { S.view.cfm = null; return ""; }
  const tot = ps.reduce((t, p) => t + pvF(p) / 2, 0);
  return `<div class="popback cfmback" data-act="cfmno"><div class="pop cfm" data-act="noop"><h2>💸 Vente au club fantôme</h2>
    <div class="cfmcards">${ps.map((p) => pcard(p, { size: "tiny" })).join("")}</div>
    <p class="cfmtxt">${ps.length === 1 ? `<b>${esc(p0(ps))}</b> sera vendu` : `<b>${ps.length} joueurs</b> seront vendus`} à <b>50 %</b> de la valeur de leur carte.</p>
    <div class="cfmgain">+${M(tot)} M€</div>
    <p class="muted small">${ps.length > 1 ? "Ces joueurs quittent" : "Ce joueur quitte"} définitivement ton effectif. Cette action est irréversible.</p>
    <div class="row cfmbtns"><button data-act="cfmno">Annuler</button><button class="danger" data-act="cfmok">💸 Confirmer la vente</button></div></div></div>`;
}
const p0 = (ps) => `${ps[0].name} (${ps[0].position}, ${ps[0].rating})`;
function formBody() {
  return liveMine() ? `<p class="muted">Ton match est en cours : gère ta formation depuis l'écran du match.</p>` : (S.ui.lineup || initLineupLocal(), S.G.game.phase === "match" && me().ready && !resting() ? `<div class="lockform">${matchEditor(true)}</div>` : matchEditor());
}
const isMobile = () => window.matchMedia("(max-width: 900px)").matches;
function popupBox() {
  const F = S.G.game.phase === "finance" ? S.G.game.state.finance : null;
  if (F?.stage === "sell" && F.need.includes(UID()) && !F.sold[UID()]) return forcedSellBox();
  const k = S.view.popup;
  if (!k || k === "rules" || k === "steps" || k === "gset" || k === "guide") return "";
  let title = "", body = "";
  if (k === "rules") {
    title = "📖 Règles du jeu";
    body = rulesBody();
  } else if (k === "rank") { title = "🏆 Classement"; body = standings(); }
  else if (k === "formation") {
    title = "🏟️ Ma formation";
    body = formBody();
  }
  else if (k === "mini") { const ph = S.G.game.phase; if (ph !== "mini" && ph !== "mercato") { S.view.popup = null; return ""; } title = ph === "mercato" ? "🤝 Mercato" : "🤝 Mini-Mercato"; body = miniBoard(); }
  else if (k === "loans") { title = "🤝 Prêts de joueurs"; body = loanBox(); }
  else if (k === "recap") { const r = recapAvail(); title = r ? `🧾 Résultat de ${r.lbl}` : "Résultat"; body = r ? (r.lines.length ? r.lines.map((l) => `<div class="rl">• ${esc(l)}</div>`).join("") : `<div class="muted">Aucun changement.</div>`) : ""; }
  return `<div class="popback" data-act="popclose"><div class="pop ${k === "formation" ? "wide" : k === "rules" ? "rules" : k === "mini" ? "minipop" : ""}" data-act="noop"><div class="row sp pophead"><h2>${title}</h2><button class="ghost" data-act="popclose">✕ Fermer</button></div><div class="popbody">${body}</div>${k === "mini" ? `<div class="center popfoot"><button class="ghost" data-act="popclose">Fermer</button></div>` : ""}</div></div>`;
}

function gameView() {
  const { game } = S.G, tab = S.view.tab, early = ["lobby", "order", "colors", "draft"].includes(game.phase), lobby = game.phase === "lobby";
  const inMatch = game.phase === "match", tabEff = tab;
  const tabBody = tabEff === "form" && isMobile() ? formBody() : tabEff === "squad" ? squadPanel() : tabEff === "calendar" ? calendarPanel() : tabEff === "budget" ? budgetPanel() : tabEff === "results" ? resultsPanel() : tabEff === "rank" ? standings() : null;
  return `<div class="layout3 ${lobby ? "nolobby" : ""}">${lobby ? "" : `<div class="lside">${leftPanel()}</div>`}<div class="mainc">
    <div class="row sp" style="margin-bottom:10px"><div>${lobby ? "" : topActs()}</div><div>${game.host_id === UID() && game.status === "finished" ? `<button class="ok" data-act="reactgame" data-id="${game.id}" title="Réactiver la partie : elle reprend là où elle s'était arrêtée">▶ Réactiver</button> &nbsp; ` : ""}${game.host_id === UID() ? `<button class="danger" data-act="delgame" data-id="${game.id}" data-code="${esc(game.code)}">🗑 Supprimer la partie</button> &nbsp; ` : ""}<span class="muted">Code</span> <b style="font-size:18px;letter-spacing:.15em">${esc(game.code)}</b></div></div>
    ${lobby ? "" : stepper()}
    ${lobby || early ? "" : `<div class="tabs">${[["play", "🏠 Accueil"], ["squad", "🧑‍🤝‍🧑 Effectif"], ["budget", "💰 Budget"], ["calendar", "📅 Calendrier"], ["results", "📊 Résultats"], ["rank", "🏆 Classement"]].map(([k, l]) => `<button data-act="tab" data-tab="${k}" class="${tabEff === k ? "on" : ""}">${l}</button>`).join("")}</div>`}
    ${early ? todoLine() + phasePanel() : tabBody ?? (inMatch ? matchStatus() : todoLine() + phasePanel())}
  </div><div class="side">${logBox()}</div></div>${popupBox()}${confirmBox()}`;
}

// ======================================================================
//  Effectif / résultats
// ======================================================================
function squadBoard(roster, opts = {}) {
  return `<div class="squadboard">${POS_ORDER.map((pos) => {
    const list = roster.filter((p) => p.position === pos).sort((a, b) => b.rating - a.rating);
    const empties = 0;
    return `<div class="line"><div class="lbl">${POS_LABEL[pos]}<br><span style="color:#fff">${list.length}</span></div>
      <div class="cards">${list.map((p) => { const h = pcard(p, opts.card ? opts.card(p) : {}), b = opts.band?.(p); return b ? `<div class="lwrap ${b.lent ? "lent" : "borrowed"}">${h}<span class="loanband">${b.lent ? "Prêt à" : "Prêt de"}<br>${esc(b.club)}</span></div>` : h; }).join("")}${Array.from({ length: empties }, () => `<div class="empty">à choisir</div>`).join("")}</div></div>`;
  }).join("")}</div>`;
}
function playerHistory(p) {
  const rows = (S.G.hist || []).filter((h) => h.player_id === p.id);
  const seasons = [...new Set(rows.map((h) => h.season))].sort((a, b) => b - a);
  const body = seasons.map((se) => `<tr class="hs"><th colspan="4">Saison ${se}</th></tr>${rows.filter((h) => h.season === se).reverse().map((h) => {
    const d = h.prev_rating != null && h.rating != null ? h.rating - h.prev_rating : 0;
    const dp = d ? value(h.rating) - value(h.prev_rating) : 0;
    const chip = d ? `<span class="hd ${d > 0 ? "up" : "dn"}">${d > 0 ? "▲ +" : "▼ −"}${Math.abs(d)}</span>` : "";
    const first = h.note === "Début de l'historique";
    const mt = /^(Vente|Achat|Recrutement|Coup de pouce|Mercato|Option d'achat|Obligation d'achat)\b.*?(\d+(?:[.,]\d+)?) M€\)$/.exec(h.note || ""), txp = mt ? Number(mt[2].replace(",", ".")) : null;
    return `<tr><td class="hc">${esc(h.club_name || "Sans club")}</td><td class="hn"><b>${h.rating}</b> ${chip}</td><td class="hp">${txp != null ? `${M(txp)} M€` : `${M(value(h.rating))} M€`}${dp && txp == null ? ` <span class="hd ${dp > 0 ? "up" : "dn"}">${dp > 0 ? "+" : "−"}${M(Math.abs(dp))}</span>` : ""}</td><td class="he ${first ? "muted" : ""}">${esc(h.note || (h.phase === "training" ? (d ? "Entraînement" : "Entraînement") : d ? "Évolution de la note" : ""))}</td></tr>`;
  }).join("")}`).join("");
  return `<div class="hhead"><b>${esc(p.name)}</b> <span class="muted small">${p.position} · note ${p.rating}</span></div>${body ? `<table class="htab"><thead><tr><th>Club</th><th>Note</th><th>Prix</th><th>Événement</th></tr></thead><tbody>${body}</tbody></table>` : `<p class="muted small">Pas encore d'historique pour ce joueur.</p>`}`;
}
function squadPanel() {
  const r = myRoster(), loans = S.G.game.state?.loans || [];
  const lentOut = loans.filter((l) => l.owner === UID()).map((l) => S.G.pl.find((p) => p.id === l.pid)).filter(Boolean);
  const band = (p) => { const l = loans.find((x) => x.pid === p.id); return l ? (l.owner === UID() ? { lent: true, club: clubName(l.borrower) } : { lent: false, club: clubName(l.owner) }) : null; };
  const view = [...r, ...lentOut];
  const centre = S.G.pl.filter((p) => p.ac === UID()), sel = view.concat(centre).find((p) => p.id === S.ui.sqSel);
  const card = (p) => ({ click: true, sel: p.id === S.ui.sqSel, data: { act: "sqpick", id: p.id } });
  const stOn = Object.keys(S.G.game.state.staffAtt?.[UID()] || {}).length || (S.G.game.state.staffInv?.[UID()] || []).length;
  return (stOn ? staffBox(me()) : "") + `<div class="card"><h2>Mon effectif (${r.length} joueurs${lentOut.length ? `, ${lentOut.length} prêté${lentOut.length > 1 ? "s" : ""}` : ""})</h2><p class="muted small">Masse salariale : ${M(r.reduce((s, p) => s + (SALARY[Math.max(1, Math.min(10, Math.round(p.rating)))] || 0), 0))} M€ par saison.</p>
    <div class="sqwrap"><div><div class="sqfit" style="zoom:${squadZoom(view)}">${squadBoard(view, { band, card })}</div>${centre.length ? `<h3 style="margin:12px 0 6px">🎓 Au centre de formation <span class="muted small">(hors des 22 · +2 en fin de saison)</span></h3><div class="cards nozoom">${centre.map((p) => pcard(p, { size: "tiny", ...card(p) })).join("")}</div>` : ""}</div>
    <aside class="sqhist">${sel ? playerHistory(sel) : `<p class="muted small">Clique sur un joueur pour voir son parcours : clubs, notes et prix saison par saison.</p>`}</aside></div>${sel && window.matchMedia("(max-width: 900px)").matches ? `<div class="popback sqpopback" data-act="sqclose"><div class="pop sqpop" data-act="noop"><div class="pophead sqhead"><h2>${esc(sel.name)}</h2></div><div class="popbody"><div class="sqbig">${pcard(sel, {})}</div>${playerHistory(sel)}</div><div class="center sqfoot"><button class="ghost" data-act="sqclose">Fermer</button></div></div></div>` : ""}</div>`;
}
// Effectif sans scroll : réduit l'échelle des cartes pour que toutes les lignes tiennent dans la fenêtre
function squadZoom(r) {
  const W = Math.min(window.innerWidth, 1760) - 56 - 40 - 380, H = window.innerHeight - 400;
  const counts = POS_ORDER.map((pos) => r.filter((p) => p.position === pos).length);
  for (let z = 1; z >= 0.35; z -= 0.05) {
    const per = Math.max(1, Math.floor((W / z - 90) / 112));
    const rows = counts.reduce((s, n) => s + Math.max(1, Math.ceil(n / per)), 0);
    if (z * (rows * 152 + 4 * 14) <= H) return z.toFixed(2);
  }
  return "0.35";
}

const clubName = (uid, away) => (uid ? gpOf(uid)?.club_name ?? "?" : away ? "Équipe fantôme" : "—");
function resultsPanel() {
  const { ma } = S.G;
  const list = ma.slice().reverse();
  const mineOnly = (m) => m.home_id === UID() || m.away_id === UID();
  return `<div class="card"><h2>Résultats & replays</h2><p class="muted">Clique sur « Revoir » pour rejouer un match étape par étape.</p>
    ${list.length ? `<table><tr><th>Saison</th><th>Journée</th><th>Match</th><th></th></tr>${list.map((m) => `<tr class="${mineOnly(m) ? "me" : ""}"><td>S${m.season}</td><td>J${m.round}</td>
      <td><b>${esc(clubName(m.home_id))} ${m.goals_home} – ${m.goals_away} ${esc(clubName(m.away_id, true))}</b></td><td class="right"><button data-act="replay" data-id="${m.id}">▶ Revoir</button></td></tr>`).join("")}</table>` : `<p class="muted">Pas encore de match joué.</p>`}</div>`;
}

// ======================================================================
//  Panneaux de phase
// ======================================================================
function phasePanel() {
  const { game } = S.G;
  if (game.state?.dice) return dicePanel();
  return ({ lobby: lobbyPanel, order: orderPanel, colors: colorsPanel, draft: draftPanel, finance: financePanel, training: trainingPanel, scouting: scoutingPanel, academy: academyPanel, invest: investPanel, mercato: miniPanel, deadline: deadlinePanel, mini: miniPanel, match: matchStatus, finished: finishedPanel }[game.phase] || (() => ""))();
}
const hostForce = () => (S.G.game.host_id === UID() ? `<button data-act="force" title="Résout la phase avec les choix déjà enregistrés (composition auto pour les absents)">⏩ Forcer la suite (hôte)</button>` : "");
const WAITING = ["finance", "training", "scouting", "academy", "invest", "mercato", "mini", "match"];
// Les statuts « en attente des managers » sont regroupés en haut de page (plus de panneau dans le centre)
function waitBox() { return ""; }
function waitInfo() {
  const { game, gps } = S.G, ph = game.phase, g = me(), F = game.state.finance;
  if (!g || game.state.dice || game.state.live || !WAITING.includes(ph)) return null;
  let items, label;
  if (ph === "finance" && F?.stage === "sell") { items = F.need.map((u) => ({ u, ok: !!F.sold[u] })); label = "⚠️ Ventes forcées : en attente de"; }
  else if (ph === "finance" && F?.stage === "loan") { items = [...new Set((game.state.loans || []).map((l) => l.borrower))].map((u) => ({ u, ok: false })); label = "🤝 Décisions de prêt : en attente de"; }
  else if (ph === "finance" && !["paid", "market"].includes(F?.stage)) return null;
  else { items = gps.map((x) => ({ u: x.user_id, ok: x.ready })); label = g.ready ? "✅ Tes choix sont enregistrés — en attente des autres" : "⏳ Validation des managers"; }
  const canBack = g.ready && !(ph === "finance" && F?.stage !== "paid");
  return { items, label, canBack };
}
function waitBar() {
  const w = waitInfo();
  if (!w) return "";
  const { items, label, canBack } = w;
  return `<div class="waitbar"><span class="wlab">${label}</span>${items.map(({ u, ok }) => { const x = gpOf(u); return `<span class="pill ${ok ? "ok" : "wait"}"><span class="dot" style="background:${esc(x?.color)}"></span>${esc(x?.club_name)} ${ok ? "✓" : "…"}</span>`; }).join("")}<span class="grow"></span>${canBack ? `<button data-act="unready">✏️ Modifier mes choix</button>` : ""}${hostForce()}</div>`;
}
// Mobile : [numéro d'étape] [⏳ pastilles des managers] [⏩ forcer]
function stepIdx() { const { game } = S.G; return game.phase === "finished" ? STEPS.length - 1 : Math.max(0, STEPS.findIndex(([k]) => k === (game.phase === "mini" ? "match" : game.phase))); }
function mobTopBar() {
  const { game, gps } = S.G, w = waitInfo(), g = me();
  const items = w ? w.items : gps.map((x) => ({ u: x.user_id, ok: null }));
  const dots = items.map(({ u, ok }) => `<span class="mdot ${ok === true ? "ok" : ok === false ? "wait" : ""}" style="background:${esc(gpOf(u)?.color)}"></span>`).join("");
  return `<div class="mhead">
    <a class="mb" href="#/" title="Accueil">🏠</a>
    <div class="mlogo"><img src="img/icon.svg" alt="FMUT"></div>
    <button class="mb" data-act="setopen" title="Paramètres">⚙️</button>
    <div class="mrow2">
      <button class="mb mstep" data-act="stepspop" title="Étapes de la partie"><span>${stepIdx() + 1}</span></button>
      <button class="mb mbud" data-act="budpop" title="Budget">${g ? M(g.budget) : ""}<br>M€</button>
      <button class="mb mdots ${items.length > 4 ? "d3" : ""}" data-act="statpop" title="Managers">${dots}</button>
      <button class="mb" data-act="guidepop" title="Message de la phase">⚽</button>
      <button class="mb mchat" data-m="chat" title="Chat" aria-label="Chat">💬<b class="mchatb" hidden></b></button>
    </div>
  </div>`;
}
const mpop = (cls, title, body) => `<div class="popback" data-act="popclose"><div class="pop setpop mpop ${cls}" data-act="noop"><div class="row sp pophead"><h2>${title}</h2><button class="ghost" data-act="popclose">✕ Fermer</button></div><div class="popbody">${body}</div><div class="center popfoot"><button class="ghost" data-act="popclose">Fermer</button></div></div></div>`;
function statPop() {
  const { game } = S.G, w = waitInfo(), host = game.host_id === UID();
  const rows = S.G.gps.map((x) => { const it = w?.items.find((i) => i.u === x.user_id), ok = it ? it.ok : null;
    return `<div class="strow"><span class="mdot ${ok === true ? "ok" : ok === false ? "wait" : ""}" style="background:${esc(x.color)}"></span><b>${esc(x.club_name)}</b><span class="muted small">${ok === true ? "✅ prêt" : ok === false ? "⏳ en attente" : ""}</span></div>`; }).join("");
  return mpop("statpop", "👥 Managers", `${w ? `<p class="muted small" style="margin:0 0 8px">${esc(tr(w.label))}</p>` : ""}<div class="stlist">${rows}</div>${w?.canBack ? `<div class="center" style="margin-top:10px"><button data-act="unready">✏️ Modifier mes choix</button></div>` : ""}${w && host ? `<div class="center" style="margin-top:10px"><button class="ok" data-act="force">⏩ Forcer la suite (hôte)</button></div>` : ""}`);
}
function guidePop() {
  const { game } = S.G, g = GUIDE[game.phase];
  const body = game.phase === "match" ? `<h2 style="margin:0 0 8px">⚽ Journée ${game.round} : prépare ton match</h2><p class="muted" style="margin:0">Formation, composition, remplaçants et tactique se règlent dans la fenêtre « Formation » (panneau à gauche). Tout reste secret jusqu'au coup d'envoi.</p>` : g ? `<h2 style="margin:0 0 8px">${g.ico} ${esc(g.title)}</h2><p class="muted" style="margin:0 0 8px">${g.what}</p><p style="margin:0">👉 ${g.todo}</p>` : "";
  return mpop("guidep", "⚽ Info", `<div class="guidepop">${body}</div>`);
}
function stepsPop() {
  const { game } = S.G, idx = stepIdx(), fin = game.phase === "finished";
  return mpop("stepspop", "Étapes de la partie", `<div class="stplist">${STEPS.map(([k, label], i) => `<div class="stp ${fin || i < idx ? "done" : ""} ${!fin && i === idx ? "cur" : ""}"><b>${i + 1}</b><span>${esc(stepExtra(k, label))}</span></div>`).join("")}</div>`);
}
function gsetPop() {
  const { game } = S.G, host = game.host_id === UID();
  return `<div class="popback" data-act="popclose"><div class="pop setpop" data-act="noop"><div class="row sp pophead"><h2>⚙️ Paramètres de la partie</h2><button class="ghost" data-act="popclose">✕ Fermer</button></div>
    <div class="setrow"><span class="muted">Code de la partie</span> <b style="font-size:24px;letter-spacing:.2em">${esc(game.code)}</b></div>
    ${host && game.status === "finished" ? `<div class="setrow"><button class="ok" data-act="reactgame" data-id="${game.id}">▶ Réactiver la partie</button></div>` : ""}
    ${host ? `<div class="setrow"><button class="danger" data-act="delgame" data-id="${game.id}" data-code="${esc(game.code)}">🗑 Supprimer la partie</button></div>` : `<p class="muted small">Seul le créateur de la partie peut la supprimer.</p>`}</div></div>`;
}
const readyBtn = (label = "Valider et être prêt", dis = false) => `<button class="ok" data-act="submit" ${dis ? "disabled" : ""}>${label}</button>`;
function posFilter() {
  return `<div class="chips">${["ALL", ...POS_ORDER].map((p) => `<span class="chip ${S.view.filter === p ? "on" : ""}" data-act="filter" data-f="${p}">${p === "ALL" ? "Tous" : POS_LABEL[p]}</span>`).join("")}</div>`;
}

const fmtStart = (t) => new Date(t).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
const inviteLink = () => `${location.origin}${location.pathname}#/join/${S.G.game.code}`;
async function loadRooms() { try { S.rooms = (await api({ action: "list_public" })).rooms; } catch { S.rooms = []; } if (!S.G) render(); }
function lobbyPanel() {
  const { game, gps } = S.G, host = game.host_id === UID();
  return `<div class="card center"><p class="muted">Code d'invitation</p><div class="code">${esc(game.code)}</div>
    <p class="pill">${game.settings.visibility === "private" ? "🔒 Salon privé" : "🌐 Salon public"}</p>
    ${game.settings.startAt ? `<p class="${Date.now() < game.settings.startAt ? "muted" : "ok"} small">🕒 Début de la partie : <b>${fmtStart(game.settings.startAt)}</b>${Date.now() < game.settings.startAt ? " — la partie ne peut pas être lancée avant." : ""}</p>` : ""}
    <p class="muted small" style="word-break:break-all">${esc(inviteLink())}</p>
    <div class="row" style="justify-content:center"><button class="ok" data-act="copylink">📋 Copier le lien d'invitation</button><button data-act="sharelink">📤 Partager</button></div>
    ${game.settings.visibility === "private" ? `<p class="muted small">Le mot de passe est demandé à l'arrivée : communique-le séparément.</p>` : ""}</div>
    <div class="card"><h2>Managers (${gps.length}/${game.settings.maxPlayers})</h2>
      <table>${gps.map((g) => `<tr><td><span class="dot" style="background:${esc(g.color)}"></span><b>${esc(g.club_name)}</b></td><td>${esc(g.display_name)}</td><td>${g.user_id === game.host_id ? "👑 hôte" : ""}</td></tr>`).join("")}</table>
      ${game.settings.roomName ? `<p class="small"><b>🏷 ${esc(game.settings.roomName)}</b></p>` : ""}<p class="muted small">Budget de départ : ${game.settings.startBudget} M€ · gloire à atteindre : ${game.settings.targetGloire} · joueurs ${game.settings.realPlayers ? "réels" + (game.settings.championshipLabel ? " (" + esc(game.settings.championshipLabel) + ")" : "") : "fictifs"}. · ${game.settings.academy !== false ? "🎓 Centre de formation" : "centre de formation désactivé"} · ${game.settings.retirees !== false ? "👴 Retraités" : "retraités désactivés"}</p>
      ${host ? "" : `<div class="row"><span class="muted">En attente du lancement par l'hôte…</span><button data-act="leave">Quitter</button></div>`}</div>
    ${host ? `<div class="actbar"><button class="ok" data-act="start" ${gps.length < 2 || (game.settings.startAt && Date.now() < game.settings.startAt) ? "disabled" : ""}>${game.settings.startAt && Date.now() < game.settings.startAt ? "🕒 Lancement possible le " + fmtStart(game.settings.startAt) : "Lancer la partie"}</button></div>` : ""}`;
}

const jLabel = (uid) => { const o = S.G.game.state.seasonOrder || S.G.game.state.draft?.order || S.G.game.state.order?.final; const k = o ? o.indexOf(uid) : -1; return k >= 0 ? `J${k + 1}` : ""; };

function colorsPanel() {
  const c = S.G.game.state.colors, cur = c.order[c.pick], mine = cur === UID(), taken = Object.fromEntries(Object.entries(c.chosen).map(([u, k]) => [k, u]));
  const strip = c.order.map((u, i) => `<span class="${i === c.pick ? "cur" : i < c.pick ? "past" : ""}">${i + 1}. ${esc(gpOf(u)?.club_name)}</span>`).join("");
  return `<div class="card"><h2>🎨 ${mine ? "À toi : choisis tes couleurs" : `${esc(gpOf(cur)?.club_name)} choisit ses couleurs…`}</h2><div class="orderstrip">${strip}</div>
    <div class="swatches">${Object.entries(SCHEMES).map(([k, v]) => { const by = taken[k]; return `<div class="sw ${by ? "taken" : mine ? "free" : ""}" ${!by && mine ? `data-act="pickcolor" data-k="${k}"` : ""} style="--c1:${v.c1};--c2:${v.c2}"><div class="swb"><i></i></div><b>${v.n}</b>${by ? `<span class="small">${esc(gpOf(by)?.club_name)}</span>` : ""}</div>`; }).join("")}</div>
    ${hostForce() ? `<p class="muted small">Si un manager est absent : ${hostForce()}</p>` : ""}</div>`;
}
function orderPanel() {
  const { game, gps } = S.G, o = game.state.order, g = me();
  const pend = o.groups.filter((x) => x.length > 1).flat();
  const nextRoller = pend.find((u) => o.rolls[u] === undefined);
  const mustRoll = nextRoller === UID();
  const rows = [...o.groups].flatMap((grp, gi) => grp.map((u) => ({ u, gi })));
  const prev = o.history[o.history.length - 1];
  return `<div class="card"><h2>🎲 Qui sera Joueur 1 ?</h2>
    <table><tr><th>Rang</th><th>Club</th><th>Dé</th><th></th></tr>
    ${rows.map(({ u, gi }) => { const c = gpOf(u), tied = o.groups[gi].length > 1; const pos = o.groups.slice(0, gi).reduce((a, x) => a + x.length, 0) + 1;
      const r = o.rolls[u]; const pr = prev?.rolls?.[u];
      return `<tr class="${u === UID() ? "me" : ""}"><td><b>${tied ? `${pos}-${pos + o.groups[gi].length - 1}` : "J" + pos}</b></td><td><span class="dot" style="background:${esc(c?.color)}"></span>${esc(c?.club_name)}</td>
        <td style="font-size:30px">${tied ? (r ? DICE[r] : `<span class="muted small">à lancer…</span>`) : DICE[pr] || ""}</td><td>${tied ? "" : `<span class="pill ok">placé</span>`}${tied && prev ? ` <span class="muted small">égalité (précédent : ${pr ?? "-"})</span>` : ""}</td></tr>`; }).join("")}</table>
    ${mustRoll ? "" : `<div class="row" style="margin-top:12px"><span class="muted">${nextRoller ? `C'est à <b>${esc(gpOf(nextRoller)?.club_name)}</b> de lancer le dé…` : "En attente…"}</span></div>`}
    ${hostForce() ? `<p class="muted small" style="margin-top:12px">Si un manager est absent : ${hostForce()} (lance les dés manquants).</p>` : ""}</div>
    ${mustRoll ? `<div class="actbar"><button class="ok" data-act="roll">🎲 Lancer mon dé</button></div>` : ""}
    ${o.history.length ? `<div class="card"><h3>Tours précédents</h3>${o.history.map((h, i) => `<div class="small">Tour ${i + 1} : ${Object.entries(h.rolls).map(([u, v]) => `${esc(gpOf(u)?.club_name)} ${DICE[v]}`).join(" · ")}</div>`).join("")}</div>` : ""}`;
}

function draftPanel() {
  const { game } = S.G, d = game.state.draft, n = d.order.length, cur = d.order[(d.pool + d.pick) % n];
  return `<div class="card"><div class="row sp"><h2>Pool ${d.pool + 1}/${n} · choix ${d.pick + 1}/16</h2>
    <div>${cur === UID() ? `<b class="ok" style="font-size:20px">👉 À toi de choisir !</b>` : `Au tour de <b>${esc(gpOf(cur)?.club_name)}</b>`}</div></div>
    <p class="muted">La draft se déroule dans une fenêtre dédiée.</p>
    <div class="row"><button class="ok" data-act="draftopen">📋 Ouvrir la fenêtre de draft</button></div></div>`;
}

function renderDrafter() {
  const el = document.getElementById("drafter");
  const G = S.G;
  const m = location.hash.match(/^#\/game\/(.+)$/);
  if (!el) return;
  if (!G || !m || G.game.id !== m[1] || G.game.phase !== "draft" || !S.view.draftOpen || V.open) { el.className = ""; el.innerHTML = ""; return; }
  const { game, pl } = G, d = game.state.draft, n = d.order.length;
  const cur = d.order[(d.pool + d.pick) % n], myTurn = cur === UID();
  const mine = myRoster();
  const cnt = (pos) => mine.filter((x) => x.position === pos).length;
  const missing = Object.entries(MINS).reduce((a, [pos, k]) => a + Math.max(0, k - cnt(pos)), 0);
  const okCard = (c) => { const after = Object.entries(MINS).reduce((a, [pos, k]) => a + Math.max(0, k - (cnt(pos) + (c.position === pos ? 1 : 0))), 0); return after <= SQUAD_SIZE - (mine.length + 1); };
  const poolAll = pl.filter((p) => !p.owner_id && !p.is_star).sort((a, b) => b.rating - a.rating);
  const anyLegal = poolAll.some(okCard);
  const pool = poolAll.filter((p) => S.view.filter === "ALL" || p.position === S.view.filter);
  const selP = S.view.draftSel ? pl.find((p) => p.id === S.view.draftSel && !p.owner_id) : null;
  const starter = d.order[d.pool % n];
  const big = window.innerHeight >= 900 && window.innerWidth >= 1650, psize = big ? "mini" : "tiny";
  const strip = d.order.map((u, i) => `<span class="${u === cur ? "cur" : ""}" style="${u === starter ? "outline:1px dashed var(--gold)" : ""}" title="${u === starter ? "Commence ce pool" : ""}">J${i + 1} ${esc(gpOf(u)?.club_name)} <b>${pl.filter((x) => x.owner_id === u).length}/16</b></span>`).join("");
  const lastLogs = G.log.filter((l) => l.kind === "draft").slice(-4).reverse();
  el.className = "on";
  el.innerHTML = `<div class="mdl"><div class="mdl-head"><div><h2 style="margin:0">📋 Draft — Pool ${d.pool + 1}/${n} · choix ${d.pick + 1}/16</h2>
      <div class="orderstrip">${strip}</div></div>
      <div style="text-align:right">${myTurn ? `<b class="ok" style="font-size:22px">👉 À toi de choisir !</b>` : `Au tour de <b>${esc(gpOf(cur)?.club_name)}</b> (${jLabel(cur)})`}<br>
      <button class="ghost" data-act="draftclose">Réduire</button> ${hostForce() ? hostForce() : ""}</div></div>
    <div class="dtabs"><button data-act="dtab" data-t="pool" class="${S.view.dtab !== "squad" ? "on" : ""}">🃏 Pool</button><button data-act="dtab" data-t="squad" class="${S.view.dtab === "squad" ? "on" : ""}">👥 Mon effectif ${mine.length}/${SQUAD_SIZE}</button></div>
    <div class="mdl-body ${S.view.dtab === "squad" ? "dt-squad" : "dt-pool"}"><div class="mdl-left"><div class="row sp"><h3>Pool ${d.pool + 1} — ${poolAll.length} carte(s) restante(s)</h3>${posFilter()}</div>
      <div class="cards pool" style="margin-top:10px">${pool.map((p) => { const legal = okCard(p) || !anyLegal; return pcard(p, { size: psize, click: myTurn && legal, act: "pick", data: { id: p.id }, sel: S.view.draftSel === p.id, dim: !legal || !myTurn, sub: `${value(p.rating)} M€` }); }).join("") || `<p class="muted">Aucune carte.</p>`}</div></div>
      <div class="mdl-right"><h3 style="margin:0 0 4px">Mon effectif <span class="${mine.length >= SQUAD_SIZE ? "ok" : ""}">${mine.length}/${SQUAD_SIZE}</span></h3>
        <div class="mfit"><div class="mfin">
        ${missing ? `<p class="small" style="color:var(--gold)">Il te manque encore ${missing} joueur(s) pour respecter les minimums.</p>` : `<p class="small ok">Minimums respectés ✔</p>`}
        ${["GK", "DEF", "MID", "ATT"].map((pos) => { const list = mine.filter((x) => x.position === pos).sort((a, b) => b.rating - a.rating); const k = MINS[pos]; const cn = list.length + Math.max(0, k - list.length); const ov = cn > 4 ? Math.ceil((100 * cn - 440) / (cn - 1)) : 0; return `<div class="mline"><div class="lbl">${POS_LABEL[pos]} <span class="pill ${list.length >= k ? "ok" : "wait"}">${list.length} / min ${k}</span></div>
          <div class="cards stack" style="--ov:${ov}px">${list.map((p) => pcard(p, { size: isMobile() ? psize : "mini" })).join("")}${Array.from({ length: Math.max(0, k - list.length) }, () => `<div class="empty ${isMobile() ? psize : "mini"}">?</div>`).join("")}</div></div>`; }).join("")}
      </div></div></div></div>
    ${selP ? `<div class="confirm"><div style="display:flex;gap:16px;align-items:center">${pcard(selP, { size: "tiny" })}<div><b style="font-size:18px">${esc(selP.name)}</b><br><span class="muted">${POS_LABEL[selP.position].slice(0, -1)} · note ${selP.rating}</span></div></div>
      <div class="row"><button class="ghost" data-act="draftcancel">Annuler</button><button class="ok" data-act="pick" data-id="${selP.id}">Confirmer le choix</button></div></div>` : ""}</div>`;
}

// Draft (PC) : sur les écrans de petite hauteur, réduit « Mon effectif » pour que tous les joueurs restent visibles
function fitDraftRight() {
  const f = document.querySelector(".mdl-right .mfit"), i = f?.firstElementChild;
  if (!i || isMobile()) return;
  i.style.zoom = 1;
  const z = Math.max(0.4, Math.min(1, (f.clientHeight - 16) / i.scrollHeight));
  i.style.zoom = z < 1 ? z.toFixed(3) : 1;
}
window.addEventListener("resize", () => { try { fitDraftRight(); } catch {} });

function dicePanel() {
  const { game, gps } = S.G, dc = game.state.dice, uid = UID();
  const cl = (u) => (u ? gps.find((g) => g.user_id === u)?.club_name ?? "?" : "Équipe fantôme");
  const dot = (u) => `<span class="dot" style="background:${esc(gps.find((g) => g.user_id === u)?.color || "#888")}"></span>`;
  const sum = (r) => `${r[0]} + ${r[1]} = <b>${r[0] + r[1]}</b>`;
  let body = "", what = "";
  if (dc.kind === "match") {
    const steps = (p) => (p.b ? [p.a, p.b, p.a, p.b, p.a, p.b] : [p.a, p.a, p.a]);
    const labels = (p) => ["Milieu de terrain", `Attaque de ${cl(p.a)} contre défense de ${cl(p.b)}`, `Attaque de ${cl(p.b)} contre défense de ${cl(p.a)}`];
    const mine = dc.pairs.find((p) => p.a === uid || p.b === uid);
    what = "Chaque confrontation se joue avec 2 dés : l'équipe à domicile lance d'abord, son adversaire regarde, puis lance à son tour.";
    if (mine) {
      const st = steps(mine), n = mine.rolls.length, i = mine.b ? n >> 1 : n, nx = st[n], lb = labels(mine);
      body = `<div style="text-align:left;max-width:560px;margin:12px auto">${mine.rolls.map((r, k) => `<div class="small">${dot(st[k])}<b>${esc(cl(st[k]))}</b> · ${esc(lb[mine.b ? k >> 1 : k])} : 🎲 ${sum(r)}</div>`).join("")}</div>
        ${nx === uid ? `<p><b>Confrontation ${i + 1}/3 — ${esc(lb[i])}</b></p><div class="actbar"><button class="ok" data-act="rolldice">🎲 Lancer mes dés</button></div>`
          : nx ? `<p>Confrontation ${i + 1}/3 — ${esc(lb[i])}</p><p class="muted">C'est à <b>${esc(cl(nx))}</b> de lancer ses dés, tu verras le résultat…</p>`
          : `<p class="ok">Tous les dés de ton match sont lancés ✓ — en attente des autres matchs.</p>`}`;
    } else body = `<p class="muted">Tu n'as pas de match à jouer : en attente des autres managers.</p>`;
    body += `<div class="row" style="justify-content:center;margin-top:14px">${dc.pairs.map((p) => { const dn = !steps(p)[p.rolls.length]; return `<span class="pill ${dn ? "ok" : "wait"}">${esc(cl(p.a))} – ${esc(cl(p.b))} ${dn ? "✓" : `${p.rolls.length}/${steps(p).length}`}</span>`; }).join("")}</div>`;
  } else {
    const nx = dc.queue.find((u) => !dc.rolls[u]);
    what = "Entraînement : 2 dés pour chaque joueur entraîné. Les managers lancent à tour de rôle, chacun voit les lancers des autres.";
    body = `${dc.need[uid] ? (nx === uid ? `<div class="actbar"><button class="ok" data-act="rolldice">🎲 Lancer mes dés</button></div>` : dc.rolls[uid] ? `<p class="ok">Tes dés sont lancés ✓</p>` : `<p class="muted">C'est à <b>${esc(cl(nx))}</b> de lancer ses dés, puis ce sera ton tour.</p>`) : `<p class="muted">Tu n'as pas de dés à lancer : tu regardes les autres.</p>`}
      <div class="row" style="justify-content:center;margin-top:14px">${dc.queue.map((u) => `<span class="pill ${dc.rolls[u] ? "ok" : u === nx ? "wait" : ""}">${dot(u)}${esc(cl(u))} ${dc.rolls[u] ? "✓" : u === nx ? "… à lancer" : "en attente"}</span>`).join("")}</div>`;
  }
  return `<div class="card center"><h2>🎲 Place aux dés !</h2><p class="muted">${what}</p>${body}${hostForce() ? `<p class="muted small" style="margin-top:12px">Si un manager est absent : ${hostForce()}</p>` : ""}</div>`;
}

function forcedSellBox() {
  const g = me(), F = S.G.game.state.finance, per = F.per[UID()];
  const roster = [...myRoster()].sort((a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position) || b.rating - a.rating);
  const sel = S.ui.sell, chosen = roster.filter((p) => sel.has(p.id));
  const lp = F.loanPay || {}, wagesAfter = roster.filter((p) => !sel.has(p.id) && !(lp[p.id] && lp[p.id].borrower !== UID())).reduce((s, p) => s + salary(p.rating), 0) + (per.loanWages || 0);
  const ok = chosen.length >= 1 && chosen.length <= 5 && roster.length - chosen.length >= 11;
  return `<div class="popback"><div class="pop" style="max-width:1000px"><h2>⚠️ Tu ne peux pas payer tes salaires</h2>
    <p>Budget : <b>${M(g.budget)} M€</b> · salaires de la saison : <b>${M(per.wages)} M€</b> · il manque <b class="bad">${M(per.wages - Number(g.budget))} M€</b>.</p>
    <p class="muted">Choisis <b>1 à 5 joueurs</b> à vendre (il doit t'en rester au moins 11). Ils seront proposés aux autres managers à <b>75 %</b> de leur valeur ; les invendus partiront au club fantôme à <b>50 %</b>.</p>
    <div class="cards" style="margin:12px 0">${roster.map((p) => p.retiring ? pcard(p, { size: "tiny", dim: true, tag: "RETRAITE" }) : pcard(p, { size: "tiny", click: true, act: "toggle", data: { set: "sell", id: p.id, max: 5 }, sel: sel.has(p.id), tag: sel.has(p.id) ? "VENTE" : "" })).join("")}</div>
    <div class="row sp"><div>${chosen.length}/5 sélectionné(s) · salaires après vente : <b>${M(wagesAfter)} M€</b></div><button class="ok" data-act="forcedsell" ${ok ? "" : "disabled"}>Valider la vente</button></div></div></div>`;
}

function financePanel() {
  const { game, gps } = S.G, F = game.state.finance, ls = game.state.lastSeason, g = me();
  if (!F) return `<div class="card"><p class="muted">Bilan en préparation…</p></div>`;
  if (F.stage === "loan") {
    const all = game.state.loans || [], mineL = all.filter((l) => l.borrower === UID());
    return `<div class="card"><h2>🤝 Fin des prêts</h2><p class="muted">La saison est terminée : les joueurs prêtés avec option d'achat rentrent dans leur club, sauf si leur emprunteur lève l'option. Un joueur qui rentre gagne un bonus selon la formule (voir les règles).</p>
      ${mineL.length ? mineL.map((l) => { const can = Number(g.budget) >= l.price; const lp = S.G.pl.find((x) => x.id === l.pid); return `<div class="offer loanend"><div class="row lend-info">${lp ? pcard(lp, { full: true, size: "tiny" }) : ""}<div class="lend-txt"><b>${esc(l.name)}</b> (prêté par ${esc(clubName(l.owner))}) · option d'achat <b>${l.price} M€</b> · ton budget ${M(g.budget)} M€</div></div><div class="row"><button class="ok" data-act="loandecide" data-id="${l.id}" data-buy="1" ${can ? "" : "disabled"}>✓ Lever l'option</button><button data-act="loandecide" data-id="${l.id}" data-buy="0">↩ Rendre le joueur</button></div></div>`; }).join("") : `<p class="muted">Tu n'as pas de décision à prendre.</p>`}
      </div>`;
  }
  if (F.stage === "sell") {
    const mineDone = F.need.includes(UID()) ? F.sold[UID()] : true;
    return `<div class="card"><h2>⚠️ Salaires impayés</h2><p class="muted">${F.need.map((u) => esc(gpOf(u)?.club_name)).join(", ")} doi${F.need.length > 1 ? "vent" : "t"} vendre des joueurs pour pouvoir payer les salaires. Il est impossible d'être dans le rouge.</p>
      ${mineDone ? "" : `<p>Une fenêtre s'est ouverte pour sélectionner tes joueurs à vendre.</p>`}</div>`;
  }
  if (F.stage === "market") {
    const list = F.listings.filter((l) => l.seller !== UID());
    return `<div class="card"><div class="row sp"><h2>🏪 Marché des ventes forcées</h2><div class="muted small">Ton budget : <b>${M(g.budget)} M€</b></div></div>
      <p class="muted">Ces joueurs sont proposés à <b>75 %</b> de leur valeur. Les invendus iront au club fantôme à 50 %. Clique sur un joueur pour l'acheter, puis « J'ai terminé ».</p>
      <div class="cards">${list.map((l) => { const can = Number(g.budget) >= l.price && myRoster().length < 22; return pcard({ ...l, id: l.pid, owner_id: null, injured: 0 }, { full: true, click: can, dim: !can, act: can ? "marketbuy" : "", data: { id: l.id }, sub: `${l.price} M€ · ${esc(gpOf(l.seller)?.club_name)}` }); }).join("") || `<p class="muted">Plus aucun joueur sur le marché.</p>`}</div>
      </div>${g.ready ? "" : `<div class="actbar"><button class="ok" data-act="marketdone">✅ J'ai terminé</button></div>`}`;
  }
  if (g.ready) return waitBox();
  const rk = ls?.ranking || [], per = F.per?.[UID()];
  // Ventes / achats de joueurs de l'intersaison (journal des opérations), hors stade et salaires
  const ops = per ? (S.G.led || []).filter((x) => x.user_id === UID() && x.season === S.G.game.season && x.phase === "finance" && !/^(Recettes du stade|Salaires des joueurs)/.test(x.label)).map((x) => ({ label: x.label, amount: Number(x.amount) })).reverse() : [];
  if (per) { const rest = r2n(Number(per.after ?? me().budget) - per.before - per.prize - per.stadium + (per.paid ?? per.wages) - ops.reduce((t, o) => t + o.amount, 0)); if (Math.abs(rest) > 0.001) ops.push({ label: "Autres ventes / achats de joueurs", amount: rest }); }
  const opsTot = ops.reduce((t, o) => t + o.amount, 0);
  const loanN = per ? Object.values(F.loanPay || {}).filter((l) => l.borrower === UID()).length : 0, boughtN = per ? Object.entries(F.loanPay || {}).filter(([pid, l]) => l.borrower === UID() && S.G.pl.find((p) => p.id === pid)?.owner_id === UID()).length : 0; // boughtN : joueurs gardés en fin de prêt, comptés sur la ligne « prêtés »
  return `<div class="card"><h2>🏁 Classement final de la saison ${ls?.season ?? ""}</h2>
    <table><tr><th>#</th><th>Club</th><th>Points</th><th>Buts +/−</th><th>Gloire</th><th>Prime</th><th>Carte Staff</th></tr>
    ${rk.map((r) => { const c = gpOf(r.uid); return `<tr class="${r.uid === UID() ? "me" : ""}"><td><b>${r.rank}</b>${r.rank === 1 ? " 🏆" : ""}</td><td><span class="dot" style="background:${esc(c?.color)}"></span>${esc(c?.club_name)}</td><td>${r.pts}</td><td>${r.gf} / ${r.ga}</td><td><b class="ok">+${r.gloireGain}</b></td><td><b class="ok">+${r.prize ?? 0} M€</b></td><td>${r.captain ? `🎖️ Capitaine +${r.captain}` : "—"}</td></tr>`; }).join("")}</table></div>
    ${per ? `<div class="card"><h2>💶 Tes finances</h2><table style="max-width:560px">
      <tr><td>Budget avant la fin de saison</td><td class="right">${M(per.before)} M€</td></tr>
      <tr><td>+ Prime de classement</td><td class="right ok">+${M(per.prize)} M€</td></tr>
      <tr><td>+ Stade (niveau ${g.lvl_stadium})</td><td class="right ok">+${M(per.stadium)} M€</td></tr>
      <tr><td>− Salaires</td><td class="right bad">−${M(per.paid ?? per.wages)} M€</td></tr>
      <tr><td class="muted">&nbsp;&nbsp;• Joueurs (${per.squadSize - boughtN})</td><td class="right sub-bad">−${M((per.paid ?? per.wages) - (per.loanWages || 0))} M€</td></tr>
      <tr><td class="muted">&nbsp;&nbsp;• Joueurs prêtés la saison passée (${loanN})</td><td class="right ${per.loanWages ? "sub-bad" : "muted"}">${per.loanWages ? "−" : ""}${M(per.loanWages || 0)} M€</td></tr>
      ${ops.length ? `<tr><td>${opsTot > 0 ? "+" : "−"} Ventes et achats de joueurs</td><td class="right ${opsTot > 0 ? "ok" : "bad"}">${opsTot > 0 ? "+" : "−"}${M(Math.abs(opsTot))} M€</td></tr>${ops.map((o) => `<tr><td class="muted">&nbsp;&nbsp;• ${esc(o.label)}</td><td class="right ${o.amount > 0 ? "sub-ok" : "sub-bad"}">${o.amount > 0 ? "+" : "−"}${M(Math.abs(o.amount))} M€</td></tr>`).join("")}` : ""}
      <tr><td><b>Nouveau budget</b></td><td class="right"><b style="font-size:20px">${M(per.after)} M€</b></td></tr></table>
      ${per.captain ? `<p>🎖️ Tu as gagné une carte <b>Capitaine +${per.captain}</b> : elle donne +${per.captain} à un joueur de ton choix pour chaque match de la saison à venir.</p>` : ""}</div>` : ""}
    <div class="actbar">${readyBtn("Continuer vers l'intersaison")} ${hostForce()}</div>`;
}
const trainOdds = (r) => { let up = 0, dn = 0, tot = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) { const t = a + b; tot++; if (t > r && t <= 10) up++; else if (t === 11) dn++; else if (t === 12) up++; } return `${Math.round((up / tot) * 100)}% ↑${dn ? ` · ${Math.round((dn / tot) * 100)}% ↓` : ""}`; };
function trainingPanel() {
  const g = me(), slots = 1 + g.lvl_training;
  if (g.ready) return waitBox();
  const r = [...myRoster()].sort((a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position) || b.rating - a.rating);
  const total = [...S.ui.sel].reduce((s, id) => s + trainCost(r.find((p) => p.id === id)?.rating ?? 0), 0);
  const left$ = Number(g.budget) - total;
  return `<div class="card trainp"><div class="row sp"><h2>Choisis tes joueurs à entraîner</h2><div class="tinfo"><b>${S.ui.sel.size}/${slots}</b> sélectionné(s) · coût estimé <b>${total} M€</b> · budget <b>${M(g.budget)} M€</b></div></div>
    <div class="help">🎲 Pour chaque joueur entraîné, 2 dés sont lancés. Total ≤ sa note : +0 · au-dessus jusqu'à 10 : <b>+1</b> · 11 : <b>−1</b> · 12 : <b>+2</b>. Note maximale : 10.</div>
    <div class="cards nozoom" style="margin-top:14px">${r.map((p) => {
      const on = S.ui.sel.has(p.id), full = !on && (S.ui.sel.size >= slots || trainCost(p.rating) > left$), max = p.rating >= 10;
      return pcard(p, { click: !full && !max, act: "toggle", data: { set: "sel", id: p.id, max: slots }, sel: on, dim: full || max, sub: max ? "note max" : `${trainCost(p.rating)} M€ · ${trainOdds(p.rating)}`, tag: on ? "✓" : "" });
    }).join("")}</div><div class="actbar">${readyBtn()}</div></div>`;
}

function scoutingPanel() {
  const g = me(), draws = 1 + g.lvl_scouting;
  if (g.ready) return "";
  const offers = S.G.game.state.offers?.[UID()] || [];
  const onLoan = loanedSet();
  const r = [...myRoster()].sort((a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position) || a.rating - b.rating);
  const cost = [...S.ui.sign].reduce((s, id) => s + value(offers.find((o) => o.id === id)?.rating ?? 0), 0);
  const gain = [...S.ui.sell].reduce((s, id) => { const q = S.G.pl.find((p) => p.id === id); return s + (q ? pvF(q) : 0) / 2; }, 0);
  const left = draws - offers.length;
  return `<div class="card scoutp"><div class="row sp"><h2>🔎 Joueurs proposés par tes recruteurs</h2><div class="tinfo"><b>${offers.length}/${draws}</b> tirage(s) · achats <b>${cost} M€</b> · ventes <b>+${gain} M€</b> · budget <b>${M(g.budget)} M€</b></div></div>
    ${left > 0 ? `<div class="help">Il te reste <b>${left}</b> tirage(s). Choisis le poste du joueur que tes recruteurs vont chercher : sa note est aléatoire.</div>
      <div class="chips" style="margin:10px 0">${["GK", "DEF", "MID", "ATT"].map((pos) => `<span class="chip" data-act="scoutdraw" data-pos="${pos}">🎲 Tirer un ${POS_LABEL[pos].slice(0, -1).toLowerCase()}</span>`).join("")}</div>` : `<p class="muted">Tous tes tirages sont utilisés.</p>`}
    <div class="cards" style="margin-top:14px">${offers.map((o) => { const on = S.ui.sign.has(o.id), p = { ...o, owner_id: null, injured: 0 };
      const room = myRoster().length - S.ui.sell.size + S.ui.sign.size < 22, fund = value(o.rating) <= Number(g.budget) + gain - cost, can = on || (fund && room);
      return pcard(p, { click: can, dim: !can, act: "toggle", data: { set: "sign", id: o.id, max: 99 }, sel: on, sub: `${value(o.rating)} M€${can ? "" : !fund ? " · fonds insuffisants" : " · effectif complet"}`, tag: on ? "ACHAT" : "" }); }).join("") || `<p class="muted">Aucun joueur tiré pour l'instant.</p>`}</div></div>
    <div class="card scoutp"><h2>Mon effectif — joueurs à vendre <span class="muted small">(${r.length}/22)</span></h2><div class="cards">${r.map((p) => { const on = S.ui.sell.has(p.id);
      if (onLoan.has(p.id)) return pcard(p, { dim: true, sub: "en prêt", tag: "PRÊT" });
      if (p.retiring) return pcard(p, { dim: true, sub: "invendable", tag: "RETRAITE" });
      return pcard(p, { click: true, act: "toggle", data: { set: "sell", id: p.id, max: 99 }, sel: on, sub: `+${M(pvF(p) / 2)} M€`, tag: on ? "VENDU" : "" }); }).join("")}</div>
    <div class="actbar">${readyBtn()}</div></div>`;
}

// ---------- Centre de formation ----------
// Niveaux : offers = notes des jeunes proposés ; places = bonus de fin de saison (b) et revente (r, % de la valeur estimée)
const ACAD_UI = [
  { offers: [[1, 2]], places: [{ b: 1, r: 70 }] },
  { offers: [[1, 2], [2, 3]], places: [{ b: 1, r: 85 }, { b: 2, r: 85 }] },
  { offers: [[2, 3], [3, 4]], places: [{ b: 1, r: 100 }, { b: 2, r: 100 }, { b: 2, r: 100 }] },
  { offers: [[2, 4], [3, 5]], places: [{ b: 2, r: 120 }, { b: 2, r: 120 }, { b: 3, r: 120 }] },
];
const ACAD_MAXR = 5;
function acadSlots() {
  const A = ACAD_UI[me().lvl_academy || 0], uid = UID();
  if (!Array.isArray(S.ui.acad)) {
    const arr = A.places.map(() => null), inC0 = S.G.pl.filter((p) => p.ac === uid);
    inC0.filter((p) => p.academy_slot != null && p.academy_slot < arr.length).forEach((p) => (arr[p.academy_slot] = p.id));
    inC0.filter((p) => !arr.includes(p.id)).forEach((p) => { const i = arr.indexOf(null); if (i >= 0) arr[i] = p.id; });
    S.ui.acad = arr;
  }
  return S.ui.acad;
}
function acadPool() { // tous les joueurs que ce manager peut placer : jeunes proposés, effectif, joueurs déjà au centre
  const uid = UID(), cands = (S.G.game.state?.academy?.cands?.[uid] || []).map((c) => ({ ...c.p, id: c.id, cand: true, lo: c.lo, hi: c.hi, jr: c.jr }));
  return { cands, squad: myRoster(), centre: S.G.pl.filter((p) => p.ac === uid) };
}
function academyPanel() {
  const g = me(), lvl = g.lvl_academy || 0, A = ACAD_UI[lvl], uid = UID();
  if (g.ready) return waitBox();
  if (!S.G.game.state?.academy?.cands && !S.ui.acInit) { S.ui.acInit = true; api({ action: "acad_init", gameId: S.G.game.id }).then(() => loadGame(S.G.game.id)).catch(() => {}); } // partie déjà entrée dans la phase avec l'ancien système
  const sl = acadSlots(), { cands, squad, centre } = acadPool(), all = [...cands, ...squad, ...centre], byId = (id) => all.find((p) => p.id === id);
  const placed = new Set(sl.filter(Boolean)), loaned = loanedSet();
  const left = squad.filter((p) => !placed.has(p.id)).concat(centre.filter((p) => !placed.has(p.id)));
  const err = left.length > 22 ? `Ton effectif serait à ${left.length}/22 : vends un joueur ou laisse-en un au centre.` : left.length < 11 ? "Il doit te rester au moins 11 joueurs." : !left.some((p) => p.position === "GK") ? "Il doit te rester un gardien." : "";
  const sortP = (a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position) || b.rating - a.rating;
  const tile = (p, extra = {}) => `<div class="acpc ${extra.dim ? "dim" : ""}" draggable="true" data-acpid="${p.id}" data-act="acadtoggle" data-id="${p.id}">${pcard(p, { size: "tiny", sub: extra.sub || "" })}</div>`;
  const okSquad = (p) => p.rating <= ACAD_MAXR && !loaned.has(p.id) && !p.retiring;
  const slotBox = (i) => {
    const p = byId(sl[i]), pl = A.places[i], persisted = p && centre.some((c) => c.id === p.id);
    return `<div class="acslotbox" data-acslot="${i}"><div class="acslothd"><b>Place ${i + 1}</b> <span class="pill ok">+${pl.b} en fin de saison</span> <span class="pill">revente ${pl.r} %</span></div>
      ${p ? `${tile(p, { sub: p.cand ? "🎓 nouveau" : "" })}${persisted ? `<button class="small" data-act="acadsell" data-id="${p.id}" title="Revendre ce joueur du centre">💰 Revendre ${M(pvF(p) * pl.r / 100)} M€</button>` : ""}` : `<div class="acslot">place libre</div>`}</div>`;
  };
  return `<div class="card acpage"><div class="row sp"><h2>🎓 ${LVL_NAMES.academy[lvl]}</h2><div><b>${sl.filter(Boolean).length}/${A.places.length}</b> place(s) · effectif <b>${left.length}/22</b></div></div>
    <div class="help">Place les jeunes proposés (ou des joueurs de ton effectif, note ≤ <b>${ACAD_MAXR}</b>) sur les places du centre : clique ou glisse-dépose. Les jeunes non retenus sont remis en jeu. Au centre : hors des 22, indisponible, bonus de la place en fin de saison, salaire payé.</div>
    <div class="acgrid">
      <div class="aczone" data-aczone="avail"><h3>🧒 Jeunes disponibles</h3><div class="cards nozoom">${cands.map((p) => tile(p, { dim: placed.has(p.id), sub: `${p.lo}-${p.hi}${placed.has(p.id) ? " · placé" : ""}` })).join("") || `<p class="muted small">Aucun jeune cette saison.</p>`}</div>
        <h3 style="margin-top:10px">🎓 Places du centre</h3><div class="acslots">${A.places.map((_, i) => slotBox(i)).join("")}</div></div>
      <div class="aczone" data-aczone="squad"><h3>👥 Mon effectif (${left.length}/22)</h3><div class="cards nozoom acsq">${left.sort(sortP).map((p) => tile(p, { dim: !okSquad(p) && !centre.some((c) => c.id === p.id), sub: loaned.has(p.id) ? "prêté" : p.retiring ? "retraite" : p.rating > ACAD_MAXR ? `note > ${ACAD_MAXR}` : "" })).join("")}</div></div></div>
    ${err ? `<p class="bad small">${err}</p>` : ""}<div class="actbar">${readyBtn("Valider et être prêt", !!err)}</div></div>`;
}
function academyMove(id, to) { // to : "squad" (retirer du centre) ou un indice de place (ou "any" = première place libre)
  const g = me(), A = ACAD_UI[g.lvl_academy || 0], sl = acadSlots(), { cands, squad, centre } = acadPool(), p = [...cands, ...squad, ...centre].find((x) => x.id === id); if (!p) return;
  const at = sl.indexOf(id);
  if (to === "squad" || to === "avail") { if (at >= 0) sl[at] = null; return render(); }
  if (at >= 0 && to === "any") { sl[at] = null; return render(); }
  if (!p.cand && !centre.some((c) => c.id === id)) {
    if (p.rating > ACAD_MAXR) return toast(`${p.name} est trop fort pour le centre (note ${ACAD_MAXR} maximum).`, true);
    if (loanedSet().has(id) || p.retiring) return toast(p.retiring ? "Un joueur qui joue sa dernière saison ne peut pas aller au centre." : "Un joueur prêté ne peut pas aller au centre.", true);
  }
  let i = to === "any" ? sl.indexOf(null) : +to;
  if (i < 0 || i >= A.places.length) return toast("Plus de place au centre : retire d'abord un joueur.", true);
  if (at >= 0) sl[at] = null;
  sl[i] = id; render();
}
function investPanel() {
  const g = me();
  if (g.ready) return waitBox();
  const offers = S.G.game.state.coachOffers?.[UID()] || [], drawn = !!S.G.game.state.coachOffers?.[UID()];
  if (drawn && !S.ui.build.has("medical")) S.ui.build = new Set(["medical"]); // choix du Coaching définitif
  const coach = S.ui.build.has("medical"), pick = offers.find((c) => c.k === S.ui.coach);
  const baseOther = [...S.ui.build].filter((k) => k !== "medical").reduce((t, k) => t + buildCost(g["lvl_" + k]), 0);
  const total = baseOther + (pick ? pick.cost : 0);
  const afford = (k) => total + buildCost(g["lvl_" + k]) <= Number(g.budget);
  const nOther = [...S.ui.build].filter((k) => k !== "medical").length;
  return `<div class="card"><div class="row sp"><h2>Améliorer le club <span class="muted small">(2 bâtiments au choix, ou le Coaching seul)</span></h2><div>${coach ? `<b>Coaching</b>` : `<b>${nOther}/2</b>`} · coût estimé <b>${total} M€</b> · budget <b>${M(g.budget)} M€</b></div></div>
    <div class="grid g2" style="margin-top:14px">${Object.entries(BUILD).filter(([k]) => k !== "academy" || acadOn()).map(([k, b]) => {
      if (k === "medical") return `<div class="bld ${coach ? "on" : ""}" ${coach ? "" : `data-act="coachchoose"`}>
        <div class="row sp"><span class="big">${b.ico}</span><b style="font-size:20px">${coach ? "✓ Choisi" : "Gratuit"}</b></div>
        <h3 style="color:#fff;font-size:17px;text-transform:none;letter-spacing:0">${b.name}</h3>
        <div class="muted">${b.desc}</div><div class="small" style="margin-top:4px">${coach ? "Choix définitif pour cette intersaison" : "Bloque les autres améliorations"}</div></div>`;
      const lvl = g["lvl_" + k], max = lvl >= 3, on = S.ui.build.has(k), broke = !on && !max && !afford(k), lock = coach || (!on && (max || broke || nOther >= 2));
      return `<div class="bld ${on ? "on" : ""} ${lock ? "max" : ""}" ${lock ? "" : `data-act="toggle" data-set="build" data-id="${k}" data-max="2"`}>
        <div class="row sp"><span class="big">${b.ico}</span><b style="font-size:20px">${on ? "✓ " : ""}${max ? "Niveau max" : buildCost(lvl) + " M€"}</b></div>${broke ? `<div class="bad small">Fonds insuffisants</div>` : ""}
        <h3 style="color:#fff;font-size:17px;text-transform:none;letter-spacing:0">${b.name}</h3><div class="pips">${[0, 1, 2].map((i) => `<i class="${i < lvl ? "f" : i === lvl && on ? "n" : ""}"></i>`).join("")}</div>
        <div class="muted">${b.desc}</div><div class="small" style="margin-top:4px">Niveau ${lvl} ${max ? "" : `→ ${lvl + 1}`}</div></div>`; }).join("")}</div>
    ${coach ? `<div style="margin-top:16px"><h3 style="text-transform:none;letter-spacing:0;font-size:17px">🧢 Cartes Staff proposées <span class="muted small">(0 ou 1 à acheter · tu ne paies que la carte que tu choisis · tu l'attaches ensuite à un joueur du poste : bonus de note jusqu'à la fin de la saison, puis elle disparaît)</span></h3>
      ${offers.length ? `<div class="staffs">${offers.map((c) => `<div class="staff ${S.ui.coach === c.k ? "on" : ""} ${S.ui.coach !== c.k && c.cost > Number(g.budget) ? "dim" : ""}" data-act="coachpick" data-k="${c.k}">
        <div class="sn">${esc(c.name)}</div><div class="sr">${esc(c.role)}</div><div class="sx">${esc(c.text)}</div><div class="sp">${c.cost} M€</div>${S.ui.coach === c.k ? `<div class="stag">✓ ACHETÉE</div>` : ""}</div>`).join("")}</div>
        <p class="muted small">Ne rien choisir est possible : rien n'est alors facturé.</p>` : `<p class="muted small">Tirage des cartes en cours…</p>`}</div>` : ""}
    <div class="actbar">${readyBtn()}</div></div>`;
}

function mercatoTeam(cur) {
  const mine = myRoster(), avgOf = (l) => (l.length ? l.reduce((a, p) => a + p.rating, 0) / l.length : 0);
  const rows = POS_ORDER.map((pos) => {
    const list = mine.filter((p) => p.position === pos).sort((a, b) => b.rating - a.rating);
    const min = MINS[pos], need = Math.max(0, min - list.length);
    const rank = cur && cur.position === pos ? list.filter((p) => p.rating >= cur.rating).length + 1 : null;
    const up = rank && cur.rating > avgOf(list), note = rank ? `<div class="slotnote ${up ? "up" : "low"}" title="Ce joueur serait ton n°${rank} à ce poste"><span class="sn-top">Nouveau</span><b class="sn-rank">n°${rank}</b><span class="sn-note">note ${cur.rating}</span><span class="sn-avg">${up ? "▲ au-dessus" : "▼ sous"} ta moyenne (${avgOf(list).toFixed(1)})</span></div>` : "";
    return `<div class="line"><div class="lbl">${POS_LABEL[pos]}<br><b style="color:#fff">${list.length}</b><br><span class="small">moy. ${list.length ? avgOf(list).toFixed(1) : "—"}</span>${need ? `<br><span class="pill wait">il en manque ${need}</span>` : ""}</div>
      <div class="cards">${list.map((p) => p.retiring ? pcard(p, { size: "tiny", dim: true, tag: "RETRAITE", sub: "invendable" }) : loanedSet().has(p.id) ? pcard(p, { size: "tiny", sub: "" }) : pcard(p, { size: "tiny", sub: "", click: true, act: "dlsell", data: { id: p.id } })).join("") || `<span class="muted small">Aucun joueur à ce poste</span>`} ${note}</div></div>`;
  }).join("");
  return `<div class="card"><div class="row sp"><h3>👥 Mon équipe — clique sur un joueur pour le vendre (50 %)</h3><span class="muted small">${mine.length}/22 joueurs · budget ${M(me().budget)} M€</span></div><div class="squadboard">${rows}</div></div>`;
}
const mNow = () => Date.now() + (S.skew || 0);
function deadlinePanel() {
  const { game } = S.G, m = game.state.mercato, g = me();
  if (!m) return `<div class="card"><p class="muted">Mercato en préparation…</p></div>`;
  const cur = m.cur, turnUid = m.order[m.turn], myTurn = turnUid === UID();
  const strip = m.order.map((u, i) => `<span class="${i === m.turn && m.status !== "done" ? "cur" : i < m.turn ? "past" : ""}" style="${i === m.turn ? "" : `border-color:${esc(gpOf(u)?.color)}`}">${i + 1}. ${esc(gpOf(u)?.club_name)}${i === m.order.length - 1 ? " (2ᵉ tour)" : ""}</span>`).join("");
  let main;
  if (m.status === "choose") {
    main = myTurn
      ? `<h2>👉 C'est à toi : choisis un poste</h2><p class="muted">Un joueur de ce poste (note de 1 à 10, au hasard) sera mis aux enchères pendant 30 secondes.</p>
        <div class="tiles">${["GK", "DEF", "MID", "ATT"].map((pos) => `<div class="tile" data-act="dlpick" data-pos="${pos}"><div class="ti">${{ GK: "🧤", DEF: "🛡️", MID: "⚙️", ATT: "🎯" }[pos]}</div><b>${POS_LABEL[pos].slice(0, -1)}</b></div>`).join("")}</div>`
      : `<h2>⏳ ${esc(gpOf(turnUid)?.club_name)} choisit un poste…</h2><p class="muted">Tour ${m.turn + 1} sur ${m.order.length}.</p>`;
  } else if (m.status === "auction") {
    const lead = cur.leader ? gpOf(cur.leader) : null, min = cur.leader ? cur.bid + 1 : Math.ceil(value(cur.rating)), passed = (cur.pass || []).includes(UID()), canBid = !passed && cur.leader !== UID() && Number(g.budget) >= min;
    const secs = Math.max(0, (cur.endsAt - mNow()) / 1000);
    if (S.ui.bidKey !== m.turn || !(S.ui.bid >= min)) { S.ui.bid = min; S.ui.bidKey = m.turn; }
    if (S.ui.bidBase !== cur.bid) { if (S.ui.bidBase !== undefined) S.ui.bid = min; S.ui.bidBase = cur.bid; }
    main = `<div class="grid g2 aucg" style="align-items:center"><div class="center"><div class="aucard" style="zoom:1.35;display:inline-block;margin:6px 0">${pcard({ name: cur.name, position: cur.position, rating: cur.rating, country_code: cur.country_code, club: cur.club, owner_id: null, injured: 0 }, { full: true, sub: `valeur ${value(cur.rating)} M€` })}</div></div>
      <div><div class="mtimer ${secs <= 10 ? "hot" : ""}" id="mtimer">${Math.ceil(secs)}</div>
      <div class="mbest">${lead ? `<b style="color:${esc(lead.color)}">${esc(lead.club_name)}</b> mène avec <b>${cur.bid} M€</b>` : `<span class="muted">Aucune enchère pour l'instant</span>`}</div>
      <div class="row" style="margin:10px 0;gap:8px"><input id="bid" type="number" min="${min}" max="${M(g.budget)}" value="${S.ui.bid}" style="width:130px;font-size:22px" ${canBid ? "" : "disabled"}>
        <button class="ok" data-act="mbid" ${canBid ? "" : "disabled"}>Enchérir</button>
        <button class="ghost" data-act="mpass" ${cur.leader === UID() || (cur.pass || []).includes(UID()) ? "disabled" : ""}>${(cur.pass || []).includes(UID()) ? "Pas intéressé ✔" : "Pas intéressé"}</button>
        ${[1, 5, 10].map((n) => `<button class="ghost" data-act="mquick" data-n="${n}" ${canBid && (cur.leader ? cur.bid : min) + n <= Number(g.budget) ? "" : "disabled"}>+${n}</button>`).join("")}</div>
      <p class="muted small">Pas intéressés : <b>${(cur.pass || []).length}</b> / ${S.G.gps.length - (cur.leader ? 1 : 0)} · l'enchère s'arrête si tous passent.<br>Ton budget : <b>${M(g.budget)} M€</b>${cur.leader === UID() ? " · <b class=\"ok\">tu mènes l'enchère</b>" : ""}. Dans les 10 dernières secondes, une enchère remet le chrono à 10 s.</p>
      <div class="small">${cur.bids.map((b) => `<div>${esc(gpOf(b.uid)?.club_name)} : <b>${b.amount} M€</b></div>`).join("")}</div></div></div>`;
  } else main = `<h2>Mercato terminé</h2>`;
  return `<div class="card"><div class="row sp"><h2>⚡ Dernier jour du mercato</h2><div class="muted small">Tour ${Math.min(m.turn + 1, m.order.length)}/${m.order.length}</div></div><div class="orderstrip">${strip}</div></div>
    <div class="grid g2" style="align-items:start"><div class="card">${main}${hostForce() ? `<p class="muted small" style="margin-top:12px">Si un manager est absent : ${hostForce()}</p>` : ""}</div>${mercatoTeam(cur)}</div>`;
}

// ---------- Match : préparation ----------
function seasonTimeline() {
  const { game, ma } = S.G, sched = game.state.schedule || [], half = game.state.half || 0;
  return `<div class="tl">${sched.map((pairs, i) => {
    const r = i + 1, pair = pairs.find(([a, b]) => a === UID() || b === UID()), opp = pair ? (pair[0] === UID() ? pair[1] : pair[0]) : null;
    const m = ma.find((x) => x.season === game.season && x.round === r && (x.home_id === UID() || x.away_id === UID()));
    let res = "";
    if (m) { const home = m.home_id === UID(), f = home ? m.goals_home : m.goals_away, a = home ? m.goals_away : m.goals_home; res = `<div class="sc ${f > a ? "res-w" : f < a ? "res-l" : "res-d"}">${f}–${a}</div>`; }
    const tag = half ? (r <= half ? "Aller" : "Retour") : "";
    return `<div class="m ${r === game.round && game.phase === "match" ? "cur" : r < game.round ? "past" : ""}"><div class="muted small">Journée ${r}${tag ? " · " + tag : ""}</div><b>${pair ? esc(clubName(opp, true)) : "👀 Spectateur"}</b>${res || `<div class="sc muted">${r === game.round && game.phase === "match" ? "▶" : "·"}</div>`}</div>`;
  }).join("")}</div>`;
}
// ======================================================================
//  Mini-Mercato
// ======================================================================
const mini = () => (S.ui.mini ??= { to: "", give: new Set(), want: new Set(), gm: "", wm: "", tab: "make", type: "buy", dir: "lend", pid: null, price: "", view: "", selId: null, swap: false });
const fail0 = (m) => { throw new Error(m); };
function miniSync() { const u = mini(), v = (id) => document.getElementById(id)?.value; if (v("mgm") !== undefined) u.gm = v("mgm"); if (v("mwm") !== undefined) u.wm = v("mwm"); if (v("mlp") !== undefined) u.price = v("mlp"); }
const pchip = (p, act, on) => pcard(p, { size: "tiny", click: true, act, data: { id: p.id }, sel: on, dim: !!p.retiring });
const plist = (ids) => ids.length ? `<span class="mcards">${ids.map((id) => { const p = S.G.pl.find((x) => x.id === id); return p ? pcard(p, { size: "tiny" }) : "?"; }).join("")}</span>` : "";
function offerText(o) {
  const side = (x) => [plist(x.pids), x.money ? `<b>${M(x.money)} M€</b>` : ""].filter(Boolean).join(" + ") || "rien";
  return `<b>${esc(clubName(o.from))}</b> donne ${side(o.give)} <span class="muted">contre</span> ${side(o.want)}`;
}

// ======================================================================
//  Prêts de joueurs
// ======================================================================
const loanUi = () => (S.ui.loan ??= { to: "", pid: null, kind: "none", price: "" });
function loanSync() { const u = loanUi(), v = (id) => document.getElementById(id)?.value; if (v("lkind") !== undefined) u.kind = v("lkind"); if (v("lprice") !== undefined) u.price = v("lprice"); }
const loanKindText = (l) => (l.kind === "none" ? "sans option d'achat" : l.kind === "option" ? `option d'achat ${l.price} M€` : `obligation d'achat ${l.price} M€`);
const loanedSet = () => new Set((S.G.game.state.loans || []).map((l) => l.pid));
const loanInbox = () => (S.G.game.state.loanReqs || []).filter((r) => r.owner === UID() && r.from !== UID()).length;
function loanBtn() {
  const n = loanInbox();
  return `<button data-act="popup" data-p="loans">🤝 Prêts${n ? ` <span class="pill wait">${n} demande(s)</span>` : ""}</button>`;
}
function loanBox() {
  const { game, gps, pl } = S.G, ph = game.phase, u = loanUi(), g = me();
  if (ph !== "mercato" && ph !== "mini") {
    const act = (game.state.loans || []).filter((l) => l.owner === UID() || l.borrower === UID());
    return act.length ? loanActive(act) : `<p class="muted">Les prêts se demandent pendant le Mercato et le Mini-Mercato.</p>`;
  }
  const loaned = loanedSet(), others = gps.filter((x) => x.user_id !== UID());
  const partner = u.to ? pl.filter((p) => p.owner_id === u.to && !loaned.has(p.id) && !p.retiring).sort((a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position) || b.rating - a.rating) : [];
  const reqs = game.state.loanReqs || [], inc = reqs.filter((r) => r.owner === UID() && r.from !== UID()), out = reqs.filter((r) => r.from === UID() && r.from !== r.owner);
  const pn = (id) => pl.find((p) => p.id === id), who = (id) => esc(clubName(id));
  const row = (r) => { const p = pn(r.pid); return p ? `${esc(p.name)} (${POS_LABEL[p.position]?.slice(0, -1) || p.position}, note ${p.rating})` : "joueur"; };
  const form = `<div class="card"><h2>Demander un prêt</h2>
    <p class="muted small">Le joueur est prêté <b>pour la saison</b>. ${ph === "mini" ? "Mini-Mercato — bonus de note : <b>prêt simple +1</b> puis retour +0 · <b>option</b> +1 puis, en fin de saison, +0 si tu lèves l'option ou +1 s'il rentre · <b>obligation</b> +1 puis +1 en fin de saison." : "Mercato — bonus de note : <b>prêt simple +2</b> puis retour +0 · <b>option</b> +1 puis, en fin de saison, +1 si tu lèves l'option ou +2 s'il rentre · <b>obligation</b> +1 puis +2 en fin de saison."} En fin de saison : sans option, il rentre ; avec obligation, tu l'achètes ; avec option, tu choisis.</p>
    <div class="row" style="margin:8px 0"><span class="muted">Au manager :</span><select id="lto" data-act="noop"><option value="">— choisir —</option>${others.map((x) => `<option value="${x.user_id}" ${u.to === x.user_id ? "selected" : ""}>${esc(x.club_name)}</option>`).join("")}</select></div>
    ${u.to ? `<div class="small muted">Joueur demandé (clique) :</div><div class="cards mcards" style="margin:6px 0 10px">${partner.map((p) => pchip(p, "lpick", u.pid === p.id)).join("") || `<span class="muted">Aucun joueur disponible.</span>`}</div>
    <div class="row"><select id="lkind" data-act="noop"><option value="none" ${u.kind === "none" ? "selected" : ""}>Sans option d'achat</option><option value="option" ${u.kind === "option" ? "selected" : ""}>Avec option d'achat</option><option value="oblig" ${u.kind === "oblig" ? "selected" : ""}>Avec obligation d'achat</option></select>
      ${u.kind !== "none" ? `<label>Prix d'achat <input id="lprice" type="number" min="1" step="1" value="${esc(u.price)}" style="width:90px"> M€</label>` : ""}
      <button class="ok" data-act="loansend" ${g.ready || !u.pid ? "disabled" : ""}>📨 Envoyer la demande</button></div>` : ""}</div>`;
  const incB = `<div class="card"><h2>Demandes reçues (${inc.length})</h2>${inc.length ? inc.map((r) => `<div class="offer"><div>${who(r.from)} demande ${row(r)} en prêt, ${loanKindText(r)}.</div><div class="row"><button class="ok" data-act="loanaccept" data-id="${r.id}">✓ Accepter</button><button data-act="loancancel" data-id="${r.id}">✕ Refuser</button></div></div>`).join("") : `<p class="muted">Aucune demande.</p>`}</div>`;
  const outB = `<div class="card"><h2>Mes demandes (${out.length})</h2>${out.length ? out.map((r) => `<div class="offer"><div>${row(r)} · ${who(r.owner)} · ${loanKindText(r)}</div><button data-act="loancancel" data-id="${r.id}">Annuler</button></div>`).join("") : `<p class="muted">Aucune demande en cours.</p>`}</div>`;
  const act = (game.state.loans || []).filter((l) => l.owner === UID() || l.borrower === UID());
  return form + incB + outB + (act.length ? loanActive(act) : "");
}
function loanActive(list) {
  const tile = (l) => {
    const p = S.G.pl.find((x) => x.id === l.pid) || { id: l.pid, name: l.name, position: l.position, rating: "?" }, lent = l.owner === UID();
    const lbl = l.kind === "none" ? "Prêt" : `${l.kind === "option" ? "Option" : "Obligation"} ${l.price}M`;
    return `<div class="lnt ${lent ? "lent" : "borrowed"}"><div class="lwrap ${lent ? "lent" : "borrowed"}">${pcard(p, { size: "tiny" })}<span class="loanband">${lbl}</span></div><div class="lnclub">${lent ? "→ " + esc(clubName(l.borrower)) : "← " + esc(clubName(l.owner))}</div></div>`;
  };
  return `<div class="card lnact"><h2>Prêts en cours</h2><div class="lngrid">${list.map(tile).join("")}</div></div>`;
}
const MK = { sale: ["sale", "Vente"], option: ["option", "Prêt avec option"], oblig: ["oblig", "Prêt avec obligation"], none: ["simple", "Prêt simple"] };
const mkLabel = (k, price) => (k === "sale" ? `${M(price)} M€` : k === "option" ? `Prêt · option ${price} M€` : k === "oblig" ? `Prêt · obligation ${price} M€` : "Prêt simple");
const mkHelp = (k, price) => (k === "sale" ? `Acheter pour ${M(price)} M€` : k === "option" ? `Prêt d'une saison (+${S.G.game.phase === "mercato" ? 2 : 1} à la note), puis option d'achat à ${price} M€` : k === "oblig" ? `Prêt d'une saison (+${S.G.game.phase === "mercato" ? 2 : 1} à la note), puis achat obligatoire à ${price} M€` : `Prêt d'une saison (+${S.G.game.phase === "mercato" ? 2 : 1} à la note), le joueur rentre ensuite`);
function miniBoard() {
  const { game, gps, pl } = S.G, g = me(), M0 = game.state.mini || { offers: [] }, u = mini(), reqs = game.state.loanReqs || [];
  const byId = (id) => pl.find((p) => p.id === id);
  const loaned = loanedSet();
  const mine = myRoster().sort((a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position) || b.rating - a.rating);
  const others = gps.filter((x) => x.user_id !== UID());
  const sortP = (a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position) || b.rating - a.rating;
  const partner = u.to ? pl.filter((p) => p.owner_id === u.to).sort(sortP) : [];
  const full = myRoster().length >= 22;
  // ----- Marché : propositions ouvertes à tous (ventes et prêts proposés par les autres managers) -----
  const items = [];
  for (const o of M0.offers) if (!o.to) items.push({ k: "sale", act: "miniaccept", id: o.id, from: o.from, pids: o.give.pids, price: o.want.money, n: o.give.pids.length, exile: !!o.exile });
  for (const r of reqs) if (r.from === r.owner && !r.to) items.push({ k: r.kind, act: "loanaccept", id: r.id, from: r.from, pids: [r.pid], price: r.price, n: 1 });
  const tile = (it) => {
    const cost = it.k === "sale" ? Number(it.price) : 0, short = it.k === "sale" && Number(g.budget) < cost, sq = myRoster().length + it.n > 22;
    const own = it.from === UID(), dis = short || sq || own;
    return `<div class="mktile ${it.n > 1 ? "multi" : ""} ${own ? "own" : ""}">${own && !it.exile ? `<button class="mkx" data-act="${it.k === "sale" ? "minicancel" : "loancancel"}" data-id="${it.id}" title="Annuler mon offre">✕</button>` : ""}<div class="mkc">${it.pids.map((id) => { const p = byId(id); return p ? pcard(p, { full: true, size: "tiny" }) : ""; }).join("")}</div>
      <div class="mkfrom small muted">${it.exile ? `<b class="bad">Demande à partir</b> · ` : ""}${own ? "Mon offre" : esc(clubName(it.from))}</div>
      <button class="mkbtn ${MK[it.k][0]}" data-act="${it.act}" data-id="${it.id}" ${dis ? "disabled" : ""} title="${esc(own ? "Ton offre : annule-la avec la croix rouge" : short ? "Budget insuffisant" : sq ? "Effectif complet (22 joueurs)" : mkHelp(it.k, it.price))}">${mkLabel(it.k, it.price)}</button></div>`;
  };
  // ----- Offres reçues / faites -----
  const pn = (id) => { const p = byId(id); return p ? `${pcard(p, { size: "tiny" })}` : "?"; };
  const loanSide = (r) => `<span class="mcards">${pn(r.pid)}</span> <span class="pill mk-${MK[r.kind][0]}">${MK[r.kind][1]}${r.kind === "none" ? "" : " " + r.price + " M€"}</span>`;
  const recv = [
    ...M0.offers.filter((o) => o.to === UID()).map((o) => ({ ord: o.at, html: `<div>${offerText(o)}</div><div class="row"><button class="ok" data-act="miniaccept" data-id="${o.id}">✓ Accepter</button>${!o.exile && (+o.give.money > 0) !== (+o.want.money > 0) ? `<button data-act="minicounter" data-id="${o.id}">↔ Contre-offre</button>` : ""}<button data-act="minicancel" data-id="${o.id}">✕ Refuser</button></div>` })),
    ...reqs.filter((r) => (r.from === r.owner ? r.to === UID() : r.owner === UID())).map((r) => ({ ord: r.at, html: `<div><b>${esc(clubName(r.from))}</b> ${r.from === r.owner ? "te propose en prêt" : "te demande en prêt"} ${loanSide(r)}</div><div class="row"><button class="ok" data-act="loanaccept" data-id="${r.id}">✓ Accepter</button><button data-act="loancancel" data-id="${r.id}">✕ Refuser</button></div>` })),
  ].sort((a, b) => b.ord - a.ord);
  const sent = [
    ...M0.offers.filter((o) => o.from === UID()).map((o) => ({ ord: o.at, html: `<div>${offerText(o)} <span class="muted small">→ ${o.to ? esc(clubName(o.to)) : "tous"}</span></div><button data-act="minicancel" data-id="${o.id}">Annuler</button>` })),
    ...reqs.filter((r) => r.from === UID()).map((r) => ({ ord: r.at, html: `<div>${r.from === r.owner ? "Tu prêtes" : "Tu demandes en prêt"} ${loanSide(r)} <span class="muted small">→ ${r.from === r.owner ? (r.to ? esc(clubName(r.to)) : "tous") : esc(clubName(r.owner))}</span></div><button data-act="loancancel" data-id="${r.id}">Annuler</button>` })),
  ].sort((a, b) => b.ord - a.ord);
  const list = (arr, none) => arr.length ? arr.map((x) => `<div class="offer">${x.html}</div>`).join("") : `<p class="muted">${none}</p>`;
  const view = u.view && others.find((x) => x.user_id === u.view) ? u.view : others[0]?.user_id || "";
  const nG = u.give.size, nW = u.want.size, swap = nG > 0 && nW > 0, loanOk = nG + nW === 1;
  const exOf = (M0.offers || []).filter((o) => o.exile).flatMap((o) => o.give.pids), exGive = [...u.give].some((id) => exOf.includes(id)), exG = exGive || [...u.want].some((id) => exOf.includes(id)); // « Veut partir » : vente ou prêt avec option / obligation seulement
  const buyK = nG ? "Vente" : "Achat";
  const types = swap ? [] : [["buy", buyK, "sale"], ["option", "Prêt + option", "option"], ["oblig", "Prêt + obligation", "oblig"], ...(exG ? [] : [["none", "Prêt simple", "simple"]])];
  if (!swap && u.type !== "buy" && !types.some(([k]) => k === u.type)) u.type = "buy";
  const names = (set) => [...set].map((id) => byId(id)).filter(Boolean).map((p) => `<b>${esc(p.name)}</b> <span class="muted">(${p.position}, ${p.rating})</span>`).join(", ");
  const vn = view ? clubName(view) : "";
  let form;
  if (!nG && !nW) form = `<p class="muted">Clique sur des joueurs de ton équipe (en haut) et/ou d'une équipe adverse (en bas) pour composer une offre : vente, achat, prêt ou échange.</p>`;
  else {
    const needLoan = !swap && u.type !== "buy", retLoan = needLoan && [...u.give, ...u.want].some((id) => byId(id)?.retiring), bad = (needLoan && (!loanOk || retLoan)) || (exGive && swap);
    form = `${nG ? `<div class="small"><span class="muted">Je donne :</span> ${names(u.give)}</div>` : ""}${nW ? `<div class="small"><span class="muted">Je veux (${esc(vn)}) :</span> ${names(u.want)}</div>` : ""}
      ${swap ? `<div class="mdesc"><b>🔄 Échange avec ${esc(vn)}</b></div><div class="row"><label class="small">J'ajoute <input id="mgm" type="number" min="0" step="1" value="${esc(u.gm)}" style="width:70px"> M€</label><label class="small">Je demande <input id="mwm" type="number" min="0" step="1" value="${esc(u.wm)}" style="width:70px"> M€</label></div>`
      : `<div class="mktypes">${types.map(([k, l, c]) => `<button class="mkbtn ${c} ${u.type === k ? "on" : ""}" data-act="mtype" data-t="${k}">${l}</button>`).join("")}</div>
        ${nG ? `<div class="row"><span class="muted small">À :</span><select id="mto" data-act="noop"><option value="">Tout le monde (marché)</option>${others.map((x) => `<option value="${x.user_id}" ${u.to === x.user_id ? "selected" : ""}>${esc(x.club_name)}</option>`).join("")}</select></div>` : `<div class="small muted">À ${esc(vn)}</div>`}
        ${u.type !== "none" ? `<label class="small">${u.type === "buy" ? (nG ? "Prix demandé" : "Je propose") : u.type === "option" ? "Prix de l'option d'achat" : "Prix de l'obligation d'achat"} <input id="mlp" type="number" min="1" step="1" value="${esc(u.price)}" style="width:80px"> M€</label>` : ""}
        ${bad ? `<p class="small" style="color:var(--gold,#f5c542)">${exGive && swap ? "Un joueur qui veut partir ne peut pas être échangé : propose-le en vente ou en prêt avec option / obligation d'achat." : retLoan ? "Un joueur qui joue sa dernière saison (retraité) ne peut pas être prêté." : "Un prêt concerne un seul joueur."}</p>` : ""}`}
      <div class="row"><button class="ok" data-act="msend2" ${g.ready || bad ? "disabled" : ""}>📨 Envoyer l'offre</button><button data-act="mclear">Vider</button></div>${g.ready ? `<p class="small" style="color:var(--gold,#f5c542);margin:6px 0 0">⏳ Tu as déjà terminé le Mini-Mercato : tu ne peux plus envoyer d'offre. <button class="small" data-act="unready">✏️ Reprendre le Mini-Mercato</button></p>` : ""}
      ${nW && !nG ? `<div class="row"><button data-act="infoask" ${g.ready ? "disabled" : ""} title="Demande à ${esc(vn)} à quel prix ${nW > 1 ? "ces joueurs pourraient" : "ce joueur pourrait"} être vendu${nW > 1 ? "s" : ""} ou prêté${nW > 1 ? "s" : ""}, ou s'il est invendable">ℹ️ Information (prix ?)</button></div>` : ""}
      ${nG && !nW ? `<div class="row"><button class="danger" data-act="minisell" ${g.ready || exGive || [...u.give].some((id) => byId(id)?.retiring) ? "disabled" : ""} title="${exGive ? "Un joueur qui veut partir ne peut pas être vendu directement au club fantôme" : [...u.give].some((id) => byId(id)?.retiring) ? "Un joueur retraité est invendable en vente rapide" : "Vente immédiate au club fantôme, à 50 % du prix estimé de la carte"}">💸 Vendre tout de suite (${M([...u.give].reduce((t, id) => { const q = byId(id); return t + (q ? pvF(q) : 0) / 2; }, 0))} M€)</button></div>` : ""}`;
  }
  const act = (game.state.loans || []).filter((l) => l.owner === UID() || l.borrower === UID());
  const help = M0.help?.v === 2 ? (M0.help.by?.[UID()] ?? []) : [];
  const freeTile = (c) => { const short = Number(g.budget) < c.price, sq = myRoster().length >= 22; return `<div class="mktile"><div class="mkc">${pcard({ ...c, owner_id: null, injured: 0 }, { full: true, size: "tiny" })}</div><div class="mkfrom small muted">🆘 Joueur libre</div><button class="mkbtn sale" data-act="minibuyfree" data-id="${c.id}" ${short || sq || g.ready ? "disabled" : ""} title="${esc(short ? "Budget insuffisant" : sq ? "Effectif complet (22 joueurs)" : "Coup de pouce : acheter au prix de la carte")}">${M(c.price)} M€</button></div>`; };
  const market = `<div class="mcol"><div class="card" data-sec="market"><h2>🏪 Marché des transferts</h2>
    <div class="mklegend small"><span class="mkbtn sale">Vente</span><span class="mkbtn oblig">Prêt + oblig.</span><span class="mkbtn option">Prêt + option</span><span class="mkbtn simple">Prêt simple</span></div>
    <div class="mscroll"><div class="mkgrid">${help.map(freeTile).join("")}${items.map(tile).join("") || (help.length ? "" : `<p class="muted">Aucune proposition ouverte à tous pour le moment.</p>`)}</div></div></div></div>`;
  const theirs = view ? pl.filter((p) => p.owner_id === view && !loaned.has(p.id)).sort(sortP) : [];
  const theirB = view ? pl.filter((p) => p.owner_id === view && loaned.has(p.id)).sort(sortP) : [], theirL = view ? (S.G.game.state.loans || []).filter((l) => l.owner === view).map((l) => byId(l.pid)).filter(Boolean) : [];
  const loansOf2 = game.state.loans || [], lentOut = loansOf2.filter((l) => l.owner === UID()).map((l) => byId(l.pid)).filter(Boolean);
  const exSet = new Set((M0.offers || []).filter((o) => o.exile).flatMap((o) => o.give.pids));
  const loanTile = (p, lent, club) => `<div class="mktile loaned ${lent ? "lent" : "borrowed"}">${pcard(p, { size: "tiny" })}<span class="loanband">${lent ? "Prêt à" : "Prêt de"}<br>${esc(club)}</span></div>`;
  const mid = `<div class="mcol mmid"><div class="card" data-sec="team"><div class="row sp"><h2>🧑‍🤝‍🧑 Mon équipe</h2><span class="muted small"><b>${M(g.budget)} M€</b> · ${myRoster().length}/22</span></div>
      <div class="mscroll"><div class="mkgrid">${mine.map((p) => exSet.has(p.id) ? `<div class="mktile exw">${pchip(p, "mpick", u.give.has(p.id))}<span class="loanband">Veut<br>partir</span></div>` : loaned.has(p.id) ? loanTile(p, false, clubName(loansOf2.find((l) => l.pid === p.id)?.owner)) : `<div class="mktile">${pchip(p, "mpick", u.give.has(p.id))}</div>`).join("")}${lentOut.map((p) => loanTile(p, true, clubName(p.owner_id))).join("")}</div></div></div>
    <div class="card" data-sec="other"><h2>⚔️ Équipes adverses</h2><div class="chips">${others.map((x) => `<span class="chip ${view === x.user_id ? "on" : ""}" data-act="mview" data-id="${x.user_id}">${esc(x.club_name)}</span>`).join("")}</div>
      <div class="mscroll"><div class="mkgrid">${theirs.map((p) => exSet.has(p.id) ? `<div class="mktile exw">${pchip(p, "mpick", u.want.has(p.id))}<span class="loanband">Veut<br>partir</span></div>` : `<div class="mktile">${pchip(p, "mpick", u.want.has(p.id))}</div>`).join("")}${theirB.map((p) => loanTile(p, false, clubName(loansOf2.find((l) => l.pid === p.id)?.owner))).join("")}${theirL.map((p) => loanTile(p, true, clubName(p.owner_id))).join("")}</div></div></div></div>`;
  const nano = (id) => { const p = byId(id); return p ? pcard(p, { size: "nano" }) : ""; };
  const sideH = (x) => { const ids = x.pids || []; return `<span class="oside">${ids.map(nano).join("")}${x.money ? `<span class="omoney">${M(x.money)} M€</span>` : ""}${x.pill ? `<span class="pill mk-${MK[x.pill][0]}">${MK[x.pill][1]}${x.pill === "none" ? "" : " " + x.price + " M€"}</span>` : ""}${!ids.length && !x.money && !x.pill ? `<span class="muted">—</span>` : ""}</span>`; };
  const tagH = (uid) => `<span class="otag" title="${esc(clubName(uid))}"><span class="dot" style="background:${esc(gpOf(uid)?.color)}"></span>${esc(clubName(uid))}</span>`;
  const lineH = (who, give, get, btns, arr = "⇄") => `<div class="oline"><div class="ohead">${tagH(who)}<span class="obtn">${btns}</span></div><div class="obody">${sideH(give)}<span class="oarr">${arr}</span>${sideH(get)}</div></div>`;
  const okB = (act, id) => `<button class="ok" data-act="${act}" data-id="${id}" title="Accepter">✓</button>`, noB = (act, id, t) => `<button data-act="${act}" data-id="${id}" title="${t}">✕</button>`;
  const cntB = (o) => (!o.exile && (+o.give.money > 0) !== (+o.want.money > 0) ? `<button data-act="minicounter" data-id="${o.id}" title="Contre-offre : proposer un autre montant">↔</button>` : "");
  const infos = game.state.infoReqs || [];
  const infoAnsH = (a) => !a ? `<span class="muted small">⏳ En attente de réponse…</span>` : a.unsellable ? `<span class="pill" style="color:#e0262f">🚫 Invendable</span>` : [a.sale != null ? `<span class="pill mk-sale">Vente ${M(a.sale)} M€</span>` : "", a.none ? `<span class="pill mk-simple">Prêt simple</span>` : "", a.option != null ? `<span class="pill mk-option">Prêt + option ${M(a.option)} M€</span>` : "", a.oblig != null ? `<span class="pill mk-oblig">Prêt + obligation ${M(a.oblig)} M€</span>` : ""].join(" ");
  const inL = [
    ...M0.offers.filter((o) => o.to === UID()).map((o) => ({ ord: o.at, h: lineH(o.from, { pids: o.want.pids, money: o.want.money }, { pids: o.give.pids, money: o.give.money }, okB("miniaccept", o.id) + cntB(o) + noB("minicancel", o.id, "Refuser")) })),
    ...reqs.filter((r) => r.from === r.owner && r.to === UID()).map((r) => ({ ord: r.at, h: lineH(r.from, {}, { pids: [r.pid], pill: r.kind, price: r.price }, okB("loanaccept", r.id) + noB("loancancel", r.id, "Refuser"), "→") })),
    ...reqs.filter((r) => r.from !== r.owner && r.owner === UID()).map((r) => ({ ord: r.at, h: lineH(r.from, { pids: [r.pid], pill: r.kind, price: r.price }, {}, okB("loanaccept", r.id) + noB("loancancel", r.id, "Refuser"), "→") })),
    ...infos.filter((r) => r.to === UID() && !r.ans).map((r) => ({ ord: r.at, h: `<div class="oline"><div class="ohead">${tagH(r.from)}<span class="obtn"><button class="ok" data-act="infoanswer" data-id="${r.id}" title="Répondre">Répondre</button><button data-act="infodismiss" data-id="${r.id}" title="Ignorer">✕</button></span></div><div class="obody"><span class="oside">${nano(r.pid)}</span><span class="oarr">ℹ️</span><span class="oside muted small">Quel prix pour ce joueur ?</span></div></div>` })),
  ].sort((x, y) => y.ord - x.ord);
  const outL = [
    ...M0.offers.filter((o) => o.from === UID() && o.to).map((o) => ({ ord: o.at, h: lineH(o.to, { pids: o.give.pids, money: o.give.money }, { pids: o.want.pids, money: o.want.money }, noB("minicancel", o.id, "Annuler")) })),
    ...reqs.filter((r) => r.from === UID() && r.from === r.owner && r.to).map((r) => ({ ord: r.at, h: lineH(r.to, { pids: [r.pid], pill: r.kind, price: r.price }, {}, noB("loancancel", r.id, "Annuler"), "→") })),
    ...reqs.filter((r) => r.from === UID() && r.from !== r.owner).map((r) => ({ ord: r.at, h: lineH(r.owner, {}, { pids: [r.pid], pill: r.kind, price: r.price }, noB("loancancel", r.id, "Annuler"), "→") })),
    ...infos.filter((r) => r.from === UID()).map((r) => ({ ord: r.ans?.at || r.at, h: `<div class="oline ${r.ans ? "infoans" : ""}"><div class="ohead">${tagH(r.to)}<span class="obtn"><button data-act="infodismiss" data-id="${r.id}" title="${r.ans ? "Effacer" : "Annuler"}">✕</button></span></div><div class="obody"><span class="oside">${nano(r.pid)}</span><span class="oarr">ℹ️</span><span class="oside">${infoAnsH(r.ans)}</span></div></div>` })),
  ].sort((x, y) => y.ord - x.ord);
  const ot = u.otab === "out" ? "out" : "in", rows = ot === "in" ? inL : outL;
  const right = `<div class="mcol mright"><div class="card" data-sec="offer"><h2>📝 Mon offre <span class="pill" title="Maximum 3 joueurs prêtés et 3 joueurs empruntés par saison et par manager">Prêtés ${(() => { const L = S.G.game.state?.loanStats; return L && L.season === S.G.game.season ? (L.lent?.[UID()] ?? 0) : 0; })()}/3 · Empruntés ${(() => { const L = S.G.game.state?.loanStats; return L && L.season === S.G.game.season ? (L.bor?.[UID()] ?? 0) : 0; })()}/3</span></h2><div class="mform">${form}</div></div>
    <div class="card" data-sec="offer"><div class="tabs mtabs"><button data-act="motab" data-tab="in" class="${ot === "in" ? "on" : ""}">📥 Reçu (${inL.length})</button><button data-act="motab" data-tab="out" class="${ot === "out" ? "on" : ""}">📤 Faits (${outL.length})</button></div>
      <div class="olegend small muted">Je donne ⇄ je reçois${ot === "out" ? " · les offres ouvertes à tous sont sur le marché" : ""}</div>
      <div class="mscroll">${rows.map((x) => x.h).join("") || `<p class="muted">${ot === "in" ? "Aucune offre reçue." : "Aucune offre directe en cours."}</p>`}</div></div></div>`;
  const mt = ["market", "team", "other", "offer"].includes(u.mt) ? u.mt : "team", nSel = nG + nW;
  const mtab = (k, l, n) => `<button class="${mt === k ? "on" : ""}" data-act="mmtab" data-t="${k}">${l}${n ? `<em>${n}</em>` : ""}</button>`;
  return `<div class="mmtabs">${mtab("team", "👥 Mon équipe", nG)}${mtab("other", "⚔️ Adverses", nW)}${mtab("market", "🏪 Marché", items.length)}${mtab("offer", "📝 Offre", nSel || inL.length)}</div><div class="minigrid3" data-mt="${mt}">${market}${mid}${right}</div>`;
}
function miniPanel() {
  const { game } = S.G, g = me(), M0 = game.state.mini || { offers: [] }, reqs = game.state.loanReqs || [];
  const open = M0.offers.filter((o) => !o.to && o.from !== UID()).length + reqs.filter((r) => r.from === r.owner && !r.to && r.from !== UID()).length;
  const rec = M0.offers.filter((o) => o.to === UID()).length + reqs.filter((r) => (r.from === r.owner ? r.to === UID() : r.owner === UID())).length + (game.state.infoReqs || []).filter((r) => r.to === UID() && !r.ans).length;
  const out = M0.offers.filter((o) => o.from === UID()).length + reqs.filter((r) => r.from === UID()).length;
  const act = (game.state.loans || []).filter((l) => l.owner === UID() || l.borrower === UID());
  const MN = game.phase === "mercato" ? "Mercato" : "Mini Mercato";
  return `<div class="card"><h2>🤝 ${MN === "Mercato" ? "Mercato" : "Mini-Mercato"}</h2><p class="muted">${game.phase === "mercato" ? "L'intersaison touche à sa fin. Entre dans le Mercato pour acheter, vendre, échanger ou prêter des joueurs (bonus de note pendant un prêt), puis termine-le quand tu as fini." : "Les matchs aller sont terminés. Entre dans le Mini-Mercato pour acheter, vendre, échanger ou prêter des joueurs, puis termine-le quand tu as fini."}</p>
    <div class="row" style="gap:10px;flex-wrap:wrap"><span class="pill">🏪 ${open} proposition(s) sur le marché</span><span class="pill ${rec ? "wait" : ""}">📥 ${rec} offre(s) reçue(s)</span><span class="pill">📤 ${out} offre(s) faite(s)</span></div></div>
    ${act.length ? loanActive(act) : ""}
    <div class="actbar"><button class="mkbtn swapbtn" data-act="popup" data-p="mini">🤝 Entrer dans le ${MN}</button>${g.ready ? "" : `<button class="ok" data-act="minidone">✅ Terminer le ${MN}</button>`}</div>`;
}
const staffTotal = () => 0;
const staffOf = (p) => S.G?.game.state.staffAtt?.[p.owner_id]?.[p.id] || null;
function staffBox(g) {
  const st = S.G.game.state, inv = st.staffInv?.[UID()] || [], att = st.staffAtt?.[UID()] || {}, roster = (S.G.pl || []).filter((p) => p.owner_id === UID());
  const attached = Object.entries(att).map(([pid, c]) => ({ c, p: roster.find((x) => x.id === pid) })).filter((x) => x.p);
  if (!inv.length && !attached.length) return `<div class="card"><h2>🧢 Cartes Staff</h2><p class="muted small">Tu n'as aucune carte Staff. Choisis le <b>Coaching</b> pendant l'intersaison : on te propose alors 2 cartes, dont tu peux acheter une. Une carte s'attache à un joueur du poste concerné et lui donne son bonus de note <b>jusqu'à la fin de la saison</b>.</p></div>`;
  const sel = inv.find((c) => c.k === S.view.staffk), POS = { GK: "gardien", DEF: "défenseur", MID: "milieu", ATT: "attaquant" };
  return `<div class="card"><h2>🧢 Mes cartes Staff <span class="muted small">(attachée à un joueur du bon poste, elle agit à tous tes matchs jusqu'à la fin de la saison, puis disparaît)</span></h2>
    ${inv.length ? `<p class="small">À attacher (choix définitif) :</p><div class="staffs">${inv.map((c) => `<div class="staff ${sel?.k === c.k ? "on" : ""}" data-act="staffpick" data-k="${c.k}" style="cursor:pointer"><div class="sn">${esc(c.name)}</div><div class="sr">${esc(c.role)}</div><div class="sx">${esc(c.text)}</div></div>`).join("")}</div>` : ""}
    ${sel ? `<p class="small" style="margin-top:8px">Choisis le ${POS[sel.pos]} qui recevra <b>${esc(sel.name)}</b> (+${sel.bonus}) :</p><div class="staffs">${roster.filter((p) => p.position === sel.pos && !att[p.id]).sort((a, b) => b.rating - a.rating).map((p) => `<button class="lchip" data-act="staffattach" data-k="${sel.k}" data-id="${p.id}">${esc(p.name)} <small>${p.rating}</small></button>`).join("") || `<span class="muted small">Aucun ${POS[sel.pos]} disponible dans ton effectif.</span>`}</div>` : ""}
    ${attached.length ? `<p class="small" style="margin-top:10px">Déjà attachées (jusqu'à la fin de la saison) :</p><div class="staffs">${attached.map(({ c, p }) => `<div class="staff on"><div class="sn">${esc(c.name)}</div><div class="sr">${esc(c.role)}</div><div class="sx">+${c.bonus} → <b>${esc(p.name)}</b> (${p.rating} → ${p.rating + c.bonus})</div></div>`).join("")}</div>` : ""}</div>`;
}
const PH_LAB = { lobby: "Départ", order: "Ordre", draft: "Draft", finance: "Finances", training: "Entraînement", scouting: "Recrutement", academy: "Formation", invest: "Investissements", mercato: "Mercato", deadline: "Dernier jour", mini: "Mini-Mercato", match: "Saison" };
const r2n = (v) => Math.round(v * 100) / 100;
function budgetPanel() {
  const g = me(), rows = (S.G.led || []).filter((x) => x.user_id === UID());
  const seasons = [...new Set(rows.map((x) => x.season))].sort((a, b) => b - a);
  const fm = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${M(Math.abs(v))} M€`;
  const sum = (a) => a.reduce((t, x) => t + Number(x.amount), 0);
  const inc = sum(rows.filter((x) => x.amount > 0)), out = sum(rows.filter((x) => x.amount < 0));
  return `<div class="card"><h2>💰 Budget de ${esc(g?.club_name)}</h2>
    <div class="bstats"><div><span class="muted small">Budget actuel</span><b>${M(g?.budget)} M€</b></div><div><span class="muted small">Total des recettes</span><b class="pos">${fm(inc)}</b></div><div><span class="muted small">Total des dépenses</span><b class="neg">${fm(out)}</b></div></div>
    ${rows.length ? seasons.map((n) => { const a = rows.filter((x) => x.season === n), i = sum(a.filter((x) => x.amount > 0)), o = sum(a.filter((x) => x.amount < 0));
      return `<h3 class="bseas">Saison ${n} <span class="muted small">recettes <b class="pos">${fm(i)}</b> · dépenses <b class="neg">${fm(o)}</b> · solde <b class="${i + o >= 0 ? "pos" : "neg"}">${fm(i + o)}</b></span></h3>
      <table class="btab">${a.map((x) => `<tr><td class="muted small">${PH_LAB[x.phase] || ""}</td><td>${esc(x.label)}</td><td class="right ${x.amount >= 0 ? "pos" : "neg"}"><b>${fm(Number(x.amount))}</b></td></tr>`).join("")}</table>`; }).join("") : `<p class="muted">Aucun mouvement enregistré pour l'instant.</p>`}
    <p class="muted small">Seuls les mouvements postérieurs à l'ajout de cet onglet sont retracés.</p></div>`;
}
function calendarPanel() {
  const { game } = S.G;
  return `<div class="card"><h2>📅 Calendrier de la saison ${game.season}</h2>${game.state.schedule ? seasonTimeline() : `<p class="muted">Le calendrier sera publié au début de la saison.</p>`}</div>`;
}
// Rapport sur le prochain adversaire (Accueil, avant un match)
function nextOpp() {
  const { game } = S.G, pair = (game.state.schedule?.[game.round - 1] || []).find(([a, b]) => a === UID() || b === UID());
  return pair ? (pair[0] === UID() ? pair[1] : pair[0]) : null;
}
function scoutReport() {
  const { game, gps, ma, pl } = S.G, opp = nextOpp(), og = opp && gpOf(opp);
  if (!og) return "";
  const done = ma.filter((m) => !(m.season === game.season && m.round >= game.round)).sort((a, b) => b.id - a.id);
  const of = (m, u) => m.home_id === u || m.away_id === u;
  const nm = (u) => gpOf(u)?.club_name || "?";
  const res = (m, u) => { const h = m.home_id === u, f = h ? m.goals_home : m.goals_away, a = h ? m.goals_away : m.goals_home, o = h ? m.away_id : m.home_id; return { f, a, o, k: f > a ? "V" : f < a ? "D" : "N" }; };
  const KC = { V: "ok", N: "wait", D: "bad" };
  const row = (m, u, vs) => { const r = res(m, u); return `<div class="srrow"><span class="pill ${KC[r.k]}">${r.k}</span><b>${r.f} - ${r.a}</b><span class="muted small">${vs ? "S" + m.season + " J" + m.round : "vs " + esc(nm(r.o))} </span></div>`; };
  const last5 = done.filter((m) => of(m, opp)).slice(0, 5);
  const h2h = done.filter((m) => of(m, opp) && of(m, UID())).slice(0, 5);
  const lm = last5[0], side = lm && (lm.detail?.a?.uid === opp ? lm.detail.a : lm.detail?.b?.uid === opp ? lm.detail.b : null), lu = side?.lineup;
  const f = side?.formation, F = f && FORMS[f];
  let pitch = `<p class="muted small">Pas encore de match joué : formation inconnue.</p>`;
  if (lu && F) {
    const tok = (p, line, i, n) => { const { x, y } = slotXY(line, i, n, EDIT_X, f); return `<div class="tok" data-lk="E:${LK(line, i)}" style="left:${x}%;top:${y}%">${pcard(p, { size: "tiny", owner_id: opp, eff: p.eff })}</div>`; };
    pitch = `<div class="pitch srpitch">${pitchLines()}${linksSvg(lu, f, EDIT_X, false, "E")}${[tok(lu.gk, "gk", 0, 1), ...lu.def.map((p, i) => tok(p, "def", i, lu.def.length)), ...lu.mid.map((p, i) => tok(p, "mid", i, lu.mid.length)), ...lu.att.map((p, i) => tok(p, "att", i, lu.att.length))].join("")}</div><p class="muted small">Dernière composition (S${lm.season} J${lm.round}) : <b>${esc(f)}</b>${side.tactic && TACTICS[side.tactic] ? ` · ${TACTICS[side.tactic].ico} ${esc(TACTICS[side.tactic].name)}` : ""}</p>`;
  }
  const top3 = pl.filter((p) => p.owner_id === opp).sort((a, b) => b.rating - a.rating).slice(0, 3);
  const bs = [...gps].sort((a, b) => b.season_pts - a.season_pts || (b.season_gf - b.season_ga) - (a.season_gf - a.season_ga) || b.season_gf - a.season_gf), rs = bs.findIndex((g) => g.user_id === opp) + 1;
  const ba = [...gps].sort((a, b) => b.gloire - a.gloire || b.titles - a.titles || Number(b.budget) - Number(a.budget)), ra = ba.findIndex((g) => g.user_id === opp) + 1;
  const sup = (n) => (n === 1 ? "er" : "e");
  const c2 = `<h3>5 derniers résultats</h3>${last5.length ? last5.map((m) => row(m, opp)).join("") : `<p class="muted small">Aucun match.</p>`}
        <h3 style="margin-top:10px">5 dernières confrontations</h3>${h2h.length ? h2h.map((m) => { const r = res(m, UID()); return `<div class="srrow"><span class="pill ${KC[r.k]}">${r.k}</span><b>${r.f} - ${r.a}</b><span class="muted small">S${m.season} J${m.round} · ton côté</span></div>`; }).join("") : `<p class="muted small">Jamais affrontés.</p>`}`;
  const c3 = `<h3>Classements</h3>
        <div class="srrow"><span class="pill">${rs}${sup(rs)}</span><span class="small">Saison ${game.season} · <b>${og.season_pts}</b> pts · diff ${sign(og.season_gf - og.season_ga)}</span></div>
        <div class="srrow"><span class="pill">${ra}${sup(ra)}</span><span class="small">Gloire · <b>${og.gloire}</b> pts · ${og.titles} titre(s)</span></div>
        <h3 style="margin-top:10px">⭐ Ses 3 meilleurs joueurs</h3><div class="srtop">${top3.map((p) => pcard(p, { size: "tiny" })).join("")}</div>`;
  return `<div class="card scout"><h2>🕵️ Rapport : <span class="dot" style="background:${esc(og.color)}"></span>${esc(og.club_name)} <span class="muted small">${esc(og.display_name || "")}</span></h2>
    <div class="srgrid"><div class="srcol"><h3>Dernière formation</h3>${pitch}</div><div class="srcol">${c2}</div><div class="srcol">${c3}</div></div></div>`;
}
const resting = () => { const { game } = S.G; return game.phase === "match" && !(game.state.schedule?.[game.round - 1] || []).some(([a, b]) => a === UID() || b === UID()); };
function matchStatus() {
  const { game } = S.G, g = me();
  if (resting()) return `<div class="card center"><h2>👀 Tu ne joues pas cette journée</h2><p class="muted">Tu assistes au match en spectateur.</p>${!g.ready && !game.state.live ? `<button class="ok" data-act="specsubmit">✅ Valider mes choix (spectateur)</button>` : ""}${game.state.live ? `<button class="ok" data-act="livereturn">👀 Regarder le match</button>` : `<p class="muted small">En attente du coup d'envoi…</p>`}</div>`;
  if (liveMine()) return `<div class="card center"><h2>⚽ Match en cours</h2><p class="muted">${liveMine().stage === "done" ? "Ton match est terminé. En attente des autres matchs de la journée…" : "Ton match se joue en direct."}</p><button class="ok" data-act="livereturn">Revenir au match</button></div>`;
  if (g.ready) return waitBox() + scoutReport();
  return `<div class="card mguide"><h2>⚽ Journée ${game.round} : prépare ton match</h2><p class="muted">Formation, composition, remplaçants et tactique se règlent dans la fenêtre « Formation » (panneau à gauche). Tout reste secret jusqu'au coup d'envoi.</p></div>
    ${scoutReport()}<div class="actbar"><button class="ok" data-act="openform">🏟️ Ouvrir ma formation</button></div>`;
}
function presetBox() {
  const list = (S.G.pre || []).filter((p) => p.user_id === UID());
  return `<div class="card presets"><h2>💾 Mes compositions</h2>
    <div class="row presetnew"><input id="presetName" maxlength="24" placeholder="Nom (ex. ASSE)" value="${esc(S.ui.presetName || "")}"><button class="ok" data-act="presetsave">Enregistrer</button></div>
    <p class="muted small">Enregistre la formation, les 11 joueurs, la tactique et le capitaine actuels sous ce nom. Un nom déjà utilisé est remplacé.</p>
    ${list.length ? list.map((p) => `<div class="presetrow"><div class="grow"><b>${esc(p.name)}</b> <span class="pill">${esc(p.formation)}</span></div><button data-act="presetload" data-id="${p.id}">Charger</button><button data-act="presetover" data-id="${p.id}" title="Enregistrer la composition actuelle par-dessus « ${esc(p.name)} »">💾</button><button class="danger" data-act="presetdel" data-id="${p.id}" title="Supprimer">✕</button></div>`).join("") : `<p class="muted small">Aucune composition enregistrée.</p>`}</div>`;
}
function matchEditor(locked = false) {
  const { game } = S.G, g = me();
  saveDraft();
  const header = "";
  const roster = myRoster(), L = S.ui.lineup, F = FORMS[S.ui.formation], get = (id) => S.G.pl.find((p) => p.id === id);
  const filled = [L.gk, ...L.def, ...L.mid, ...L.att].filter(Boolean);
  const valid = filled.length === 11 && new Set(filled).size === 11;
  const placed = new Set(filled);
  const injured = roster.filter((p) => p.injured > 0);
  const capB = S.G.game.state.captains?.[UID()] || 0;
  const xi = filled.map(get).filter(Boolean);
  if (capB && !filled.includes(S.ui.captain)) S.ui.captain = [...xi].sort((a, b) => b.rating - a.rating)[0]?.id ?? null;
  const pw = previewPowers(L, capB ? { id: S.ui.captain, bonus: capB } : null), maxP = 24;
  const tok = (line, i, n) => {
    const id = line === "gk" ? L.gk : L[line][i], { x, y } = slotXY(line, i, n, EDIT_X, S.ui.formation), isSel = S.ui.selSlot && S.ui.selSlot.line === line && S.ui.selSlot.i === i;
    const p = id ? get(id) : null, pos = LINE_POS[line];
    const inner = p ? pcard(p, { size: "tiny", slot: pos, eff: effR(p, pos), cap: capB && p.id === S.ui.captain ? capB : 0, act: "slot", click: true, sel: isSel, data: { line, i, drag: `slot:${line}:${i}` } })
      : `<div class="slotempty ${isSel ? "sel" : ""}" data-act="slot" data-line="${line}" data-i="${i}" style="width:84px;height:116px"><div style="font-size:22px">＋</div>${pos}</div>`;
    const dp = p && p.position !== pos ? p.rating - effR(p, pos) : 0;
    const pen = p && p.position !== pos && !(p.ratings?.[pos] > 0) ? `<span class="pen">${p.ratings ? "hors poste : 0" : `hors poste −${dp}`}</span>` : "";
    const zz = "";
    const cb = capB && p && p.id === S.ui.captain ? `<span class="capb" data-drag="cap:0" title="Capitaine +${capB} : glisse le C sur un autre joueur du terrain pour changer de capitaine">C</span>` : "";
    return `<div class="tok" data-lk="E:${LK(line, i)}" data-drop="${line}:${i}" style="left:${x}%;top:${y}%${zz}">${cb}${pen}${inner}</div>`;
  };
  const toks = [tok("gk", 0, 1), ...L.def.map((_, i) => tok("def", i, F[0])), ...L.mid.map((_, i) => tok("mid", i, F[1])), ...L.att.map((_, i) => tok("att", i, F[2]))].join("");
  const list = roster.filter((p) => S.view.filter === "ALL" || p.position === S.view.filter).sort((a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position) || b.rating - a.rating);
  const bench = list.filter((p) => !placed.has(p.id));
  const tactic = `<div class="card"><h2>Tactique <span class="muted small">(secrète jusqu'au coup de sifflet)</span></h2>
      <div class="tiles">${Object.entries(TACTICS).map(([k, t]) => `<div class="tile ${k === S.ui.tactic ? "on" : ""}" data-act="tactic" data-k="${k}"><div class="ti">${t.ico}</div><b>${t.name}</b><span class="muted small">${t.fx}</span></div>`).join("")}</div>
      <p class="muted small" style="margin-top:6px">🎴 Au coup d'envoi, une carte Game Changer tirée au hasard.</p></div>`;
  const capP = capB ? get(S.ui.captain) : null;
  const capCard = capB ? `<div class="card capslot" data-drop="cap:0"><div class="caph">🎖️ Capitaine <span class="pill ok">+${capB}</span></div>${capP ? `<div class="capp"><b>${esc(surname(capP.name))}</b><span>${capP.position} · ${capP.rating} → <b class="gold">${capP.rating + capB}</b></span></div>` : `<div class="capp muted">—</div>`}<div class="muted small">Glisse ici un joueur du terrain pour le nommer capitaine.</div></div>` : "";
  return header + `<div class="fm3">
    <div class="fm-l">${tactic}${presetBox()}</div>
    <div class="fm-m"><div class="card"><div class="row sp"><h2>Formation et composition</h2><div class="row"><div class="chips">${Object.keys(FORMS).map((f) => `<span class="chip ${f === S.ui.formation ? "on" : ""}" data-act="formation" data-f="${f}">${f}</span>`).join("")}</div><button data-act="autolineup">✨ Composition auto</button></div></div>
      <div class="help">Formation : défenseurs-milieux-attaquants. Clique sur un emplacement puis sur un remplaçant (ou glisse-dépose). Clique sur deux joueurs placés pour les échanger. Hors de son poste : pénalité.</div>
      <div class="pitch" style="margin:10px 0">${pitchLines()}${linksSvg({ gk: get(L.gk), def: L.def.map(get), mid: L.mid.map(get), att: L.att.map(get) }, S.ui.formation, EDIT_X, false, "E")}${toks}</div>
      <div class="linebar">${["def", "mid", "att"].map((k) => `<div class="bar"><div class="muted small">Puissance ${LINE_NAME[k]}</div><div class="v">${pw[k].toFixed(1)}</div><div class="t"><i style="width:${Math.min(100, (pw[k] / maxP) * 100)}%"></i></div></div>`).join("")}</div>
      ${injured.length ? `<p class="bad small">${injured.some((p) => !p.suspended) ? `🩹 Blessés : ${injured.filter((p) => !p.suspended).map((p) => `${esc(p.name)} (${injTxt(p)}${isSer(p) ? " · fin de saison" : ""})`).join(", ")}` : ""}${injured.some((p) => p.suspended) ? `${injured.some((p) => !p.suspended) ? "<br>" : ""}🟥 Suspendus : ${injured.filter((p) => p.suspended).map((p) => `${esc(p.name)} (${injTxt(p)}${isSer(p) ? " · fin de saison" : ""})`).join(", ")}` : ""}</p>` : ""}</div></div>
    <div class="fm-r"><div class="card bench"><h3>Remplaçants (${bench.length})</h3>
        <div class="cards" style="margin-top:10px">${bench.map((p) => pcard(p, { size: "tiny", click: p.injured <= 0, act: "card", data: { id: p.id, drag: `card:${p.id}` }, sel: S.ui.selCard === p.id })).join("") || `<span class="muted small">Tous tes joueurs sont sur le terrain.</span>`}</div></div>
      ${staffBox(g)}</div></div>
    <div class="actbar">${locked ? `<span class="muted small">🔒 Choix validés : clique sur « Modifier mes choix » (en haut) pour les changer.</span>` : game.phase === "match" ? readyBtn("3 · Valider ma composition", !valid || staffTotal() > Number(g.budget)) : `<span class="muted small">Composition préparée : tu la valideras avant ton prochain match.</span>`} ${valid ? "" : `<span class="bad small"> Il faut 11 joueurs différents sur le terrain.</span>`}</div>`;
}

// ---------- Temps forts de fin de partie (animation plein écran, hors cycle de rendu) ----------
const HL = { list: null, loading: false, seen: {}, idx: 0, timer: null, raf: 0, key: "" };
const hlStamp = () => String(S.G?.game?.state?.endStamp || "");
const hlSeenGet = (gid) => { try { const v = localStorage.getItem("fmut-hl-" + gid); return v === "1" ? !hlStamp() : v === hlStamp() && !!v; } catch { return !!HL.seen[gid]; } };
const hlSeenSet = (gid) => { HL.seen[gid] = true; try { localStorage.setItem("fmut-hl-" + gid, hlStamp() || "1"); } catch {} };
async function hlLoad() {
  if (HL.key !== S.G.game.id) { HL.list = null; HL.key = S.G.game.id; }
  if (HL.list || HL.loading) return HL.list;
  HL.loading = true;
  try { HL.list = (await api({ action: "highlights", gameId: S.G.game.id })).highlights || []; if (!HL.list.length) HL.list = null; } catch (e) { HL.list = null; }
  HL.loading = false; return HL.list;
}
function hlAuto() {
  const gid = S.G?.game?.id;
  if (gid && S.G.game.phase !== "finished" && (HL.seen[gid] || HL.key === gid)) { delete HL.seen[gid]; HL.list = null; HL.key = null; } // partie réactivée : l'animation pourra se rejouer à la prochaine fin
  if (!gid || S.G.game.phase !== "finished" || document.getElementById("hlroot") || document.getElementById("contpop")) return;
  if (HL.seen[gid]) return;
  if (V.open || S.hold || document.querySelector(".popback,.mv")) { if (!HL.wait) { HL.wait = true; setTimeout(() => { HL.wait = false; hlAuto(); }, 1200); } return; } // un écran de match est encore ouvert : on attend qu'il soit fermé
  if (hlSeenGet(gid)) { HL.seen[gid] = true; contOpen(); return; } // animation déjà vue : seulement la question du solo, si elle est encore en attente
  HL.seen[gid] = true;
  hlOpen().then((ok) => { if (ok) hlSeenSet(gid); else HL.seen[gid] = false; });
}
// Solo : après l'animation, proposer de continuer en doublant l'objectif de gloire
function contOpen() {
  const g = S.G?.game;
  if (!g || !g.settings?.solo || !g.state?.pendingContinue || g.host_id !== UID() || document.getElementById("contpop")) return;
  const d = document.createElement("div"); d.id = "contpop";
  d.innerHTML = `<div class="hl-back"><div class="hl-card"><div class="hl-ico">🔁</div><h2>Continuer la partie ?</h2><p class="hl-sub">L'objectif de gloire passerait de <b>${g.settings.targetGloire ?? 40}</b> à <b>${(g.settings.targetGloire ?? 40) * 2}</b>. Sinon la partie est terminée et archivée.</p><div class="hl-nav"><button class="primary" data-c="yes">✅ Oui, doubler la gloire</button><button data-c="no">Non, terminer</button></div></div></div>`;
  d.addEventListener("click", async (e) => { const c = e.target.closest("[data-c]")?.dataset.c; if (!c) return; d.remove();
    try { await api({ action: c === "yes" ? "solo_continue" : "solo_end", gameId: g.id }); toast(c === "yes" ? "La partie continue : objectif de gloire doublé !" : "Partie terminée et archivée."); await loadGame(g.id); } catch (er) { toast(er.message, true); } });
  document.body.appendChild(d);
}
async function hlOpen() {
  HL.key = S.G.game.id; const list = await hlLoad();
  if (!list?.length) { toast("Pas encore de statistiques à afficher.", true); return false; }
  document.getElementById("hlroot")?.remove();
  const w = gpOf(S.G.game.state.winner);
  HL.slides = [{ intro: true }, ...list, { outro: true, w }];
  const root = document.createElement("div"); root.id = "hlroot"; document.body.appendChild(root);
  root.addEventListener("click", (e) => { const a = e.target.closest("[data-hl]")?.dataset.hl; if (a === "close") hlClose(); else if (a === "prev") hlShow(HL.idx - 1); else hlShow(HL.idx + 1); });
  hlShow(0); return true;
}
function hlClose() { clearTimeout(HL.timer); cancelAnimationFrame(HL.raf); document.getElementById("hlroot")?.remove(); contOpen(); }
function hlShow(i) {
  const root = document.getElementById("hlroot"); if (!root) return;
  clearTimeout(HL.timer); cancelAnimationFrame(HL.raf);
  if (i >= HL.slides.length) return hlClose();
  HL.idx = Math.max(0, i); const s = HL.slides[HL.idx], n = HL.slides.length, last = HL.idx === n - 1;
  const col = s.winner?.color || s.w?.color || "#4f8cff";
  let body;
  if (s.intro) body = `<div class="hl-ico">🎬</div><h1>Les grands moments de la partie</h1><p class="hl-sub">Toutes saisons confondues</p>`;
  else if (s.outro) body = `<div class="hl-ico">🏆</div><h1>Vainqueur : ${esc(s.w?.club || "")}</h1><p class="hl-sub">${esc(s.w?.display_name || "")} remporte la partie !</p>`;
  else body = `<div class="hl-ico">${s.ico}</div><h2>${esc(s.title)}</h2>
      <div class="hl-win" style="--c:${esc(col)}">${s.player ? `<div class="hl-pl">${esc(s.player)}</div>` : ""}<div class="hl-club">${esc(s.winner.club)}</div>${s.winner.manager ? `<div class="hl-mgr">${esc(s.winner.manager)}</div>` : ""}</div>
      <div class="hl-num"><span id="hlnum" data-to="${esc(s.value)}">0</span> <small>${esc(s.unit)}</small></div>
      <div class="hl-rank">${s.rank.map((r, k) => `<div class="hl-r" style="animation-delay:${1.4 + k * 0.35}s"><b>${k + 1}.</b> ${esc(r.player ? `${r.player} (${r.club})` : r.club)} <span>${esc(r.value)}</span></div>`).join("")}</div>`;
  root.innerHTML = `<div class="hl-back" style="--c:${esc(col)}"><div class="hl-bar"><i style="animation-duration:${s.intro || s.outro ? 4.5 : 8}s"></i></div>
    <div class="hl-top"><span>${HL.idx + 1} / ${n}</span><button data-hl="close">✕ Passer</button></div>
    <div class="hl-card" key="${HL.idx}">${body}</div>
    <div class="hl-nav"><button data-hl="prev" ${HL.idx ? "" : "disabled"}>◀</button><button class="primary" data-hl="${last ? "close" : "next"}">${last ? "Terminer" : "Suivant ▶"}</button></div></div>`;
  const el = document.getElementById("hlnum");
  if (el) { const to = parseFloat(el.dataset.to), dec = String(el.dataset.to).includes(".") ? 1 : 0, t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / 1200); el.textContent = (to * (1 - Math.pow(1 - k, 3))).toFixed(dec); if (k < 1) HL.raf = requestAnimationFrame(step); else el.textContent = el.dataset.to; }; HL.raf = requestAnimationFrame(step); }
  if (!last) HL.timer = setTimeout(() => hlShow(HL.idx + 1), (s.intro || s.outro ? 4.5 : 8) * 1000);
}

function hlGrid() {
  if (HL.key !== S.G.game.id) { HL.list = null; }
  if (!HL.list && !HL.loading) { hlLoad().then(() => render()); }
  if (!HL.list) return `<div class="card"><p class="muted">Chargement des records…</p></div>`;
  return `<div class="card"><h2>🏅 Les 10 records de la partie <span class="muted small">(toutes saisons confondues)</span></h2><div class="hlgrid">${HL.list.map((r) => `<div class="hlc" style="--c:${esc(r.winner.color || "#4f8cff")}"><div class="hlc-h">${r.ico} ${esc(r.title)}</div>${r.player ? `<div class="hlc-p">${esc(r.player)}</div>` : ""}<div class="hlc-w">${esc(r.winner.club)}${r.winner.manager ? ` <small>(${esc(r.winner.manager)})</small>` : ""}</div><div class="hlc-v">${esc(r.value)} <small>${esc(r.unit)}</small></div><div class="hlc-r">${r.rank.slice(1).map((x, k) => `${k + 2}. ${esc(x.player ? `${x.player} (${x.club})` : x.club)} — ${esc(x.value)}`).join("<br>")}</div></div>`).join("")}</div></div>`;
}
function finishedPanel() {
  const w = gpOf(S.G.game.state.winner);
  setTimeout(hlAuto, 600);
  return `<div class="card center"><h2 style="font-size:32px">🏆 ${esc(w?.club_name)}</h2><p style="font-size:20px">${esc(w?.display_name)} remporte Football Manager Ultimate Team (FMUT) !</p>
    <p class="muted">${w?.gloire} points de gloire · ${w?.titles} titre(s)</p><p><button class="primary" data-act="hlopen">🎬 Revoir l'animation</button></p></div>${hlGrid()}` + resultsPanel();
}

// ======================================================================
//  Match en direct : duel des milieux, puis attaques / défenses
// ======================================================================
const LIVE = { sheet: "", sel: [], key: "", boost: false, cap: false, sub: null, sync: {}, intro: false };
const liveOk = (P) => !!P && P.v === 2;
const waitPick = () => { const P = liveMine(), q = P?.pend?.[0]; return !!q && q.by !== UID(); };
// Remplacements : 5 remplaçants max, répartis sur 3 sessions (phase d'attaque ou de défense) au plus
const subInfo = (P, S2) => { const l = S2.subSess || [], cur = `${P.stage}:${P.n}`, xs = S2.xsub || 0, left = Math.max(0, 5 + xs - (S2.subs || 0)); return { left, sess: Math.max(0, 3 + xs - l.length), ok: left > 0 && (l.length < 3 + xs || l.includes(cur)) }; };
const myT = () => { const P = liveMine(); return !!P && P.turn === UID() && !waitPick(); };
const NOT_TURN = "Ce n'est pas votre tour.";
const notTurn = () => (waitPick() ? "En attente du choix de l'adversaire (blessure ou carton rouge)." : NOT_TURN);
function liveMine() {
  const g = S.G?.game;
  if (!g || g.phase !== "match" || !g.state?.live) return null;
  return g.state.live.pairs.find((p) => p.ids.a === UID() || p.ids.b === UID()) || null;
}
function liveWatch() {
  const g = S.G?.game;
  if (!g || g.phase !== "match" || !g.state?.live || liveMine()) return null;
  const pairs = g.state.live.pairs;
  return pairs[S.view.watch || 0] || pairs[0] || null;
}
const otherIdOf = (P, id) => (P.ids.a === id ? P.ids.b : P.ids.a);
const lcol = (id) => (id === "ghost" ? "#8b96b3" : gpOf(id)?.color || "#4f8cff");
const lineRoles = { att: ["mid", "att"], def: ["gk", "def", "mid"] };
// Joueurs encore utilisables pour un rôle (ids)
const liveElig = (S2, role, P) => {
  const free = (role === "att" ? [...S2.lineup.mid, ...S2.lineup.att] : [S2.lineup.gk, ...S2.lineup.def, ...S2.lineup.mid]).filter((id) => !S2.spent.includes(id));
  return !free.length && role === "att" && P && liveLast(P, S2) ? [S2.lineup.gk, ...S2.lineup.def].filter((id) => !S2.spent.includes(id)) : free;
};
// « Dernier corner, dernière chance » : plus de milieu ni d'attaquant, et l'adversaire n'a plus personne pour défendre
function liveLast(P, S2) {
  const O = P.side[otherIdOf(P, S2.uid || "ghost")];
  if (!O || [...S2.lineup.mid, ...S2.lineup.att].some((id) => !S2.spent.includes(id))) return false;
  if ([O.lineup.gk, ...O.lineup.def, ...O.lineup.mid].some((id) => !O.spent.includes(id))) return false;
  return [S2.lineup.gk, ...S2.lineup.def].some((id) => !S2.spent.includes(id));
}
const lineOk = (P, S2, role, line) => lineRoles[role].includes(line) || (role === "att" && (line === "gk" || line === "def") && liveLast(P, S2));
function liveSnapById(S2, id) { const sn = S2.snap; return [sn.gk, ...sn.def, ...sn.mid, ...sn.att].find((p) => p.id === id); }
function liveRole(P) { const me = UID(); if (P.turn !== me || P.stage === "done") return null; return P.stage === "attack" ? "att" : "def"; }
// Clé de poste d'un joueur dans la formation (G, D1.., M1.., A1..) et liens entre joueurs choisis
function liveKeys(S2) { const sn = S2.snap, m = { [sn.gk.id]: "G" }; sn.def.forEach((p, i) => (m[p.id] = "D" + (i + 1))); sn.mid.forEach((p, i) => (m[p.id] = "M" + (i + 1))); sn.att.forEach((p, i) => (m[p.id] = "A" + (i + 1))); return m; }
const liveLinkV = (a, b) => { const sc = a.cc === b.cc, sk = a.ck === b.ck; return sc && sk ? 2 : sc || sk ? 1 : 0; };
function liveSelLinks(S2, ids) {
  const km = liveKeys(S2), set = new Set((LINKS[S2.formation] || "").split(",").filter(Boolean)), out = [];
  for (let x = 0; x < ids.length; x++) for (let y = x + 1; y < ids.length; y++) {
    const ka = km[ids[x]], kb = km[ids[y]]; if (!ka || !kb || !(set.has(ka + "-" + kb) || set.has(kb + "-" + ka))) continue;
    const v = liveLinkV(liveSnapById(S2, ids[x]), liveSnapById(S2, ids[y])); if (v) out.push({ a: ids[x], b: ids[y], v });
  }
  return out;
}
// Game Changer : bonus du rôle joué + bonus « milieu » si au moins un milieu est engagé
function gcValue(S2, role, ids) {
  const m = S2.card?.mods || {}, midIn = (ids || []).some((id) => (S2.lineup?.mid || []).includes(id));
  return (m[role] ?? 0) + (midIn ? m.mid ?? 0 : 0);
}
// Le Game Changer se déclenche tout seul la 1re fois que TOUS les postes qu'il concerne sont engagés (même logique que le moteur)
function gcMatch(S2, role, ids) {
  const m = S2.card?.mods || {}, ks = Object.keys(m).filter((k) => m[k]), line = ks.find((k) => k !== "mid"), L = S2.lineup || {};
  const has = { att: (L.att || []).some((id) => (ids || []).includes(id)), def: (L.def || []).some((id) => (ids || []).includes(id)), mid: (L.mid || []).some((id) => (ids || []).includes(id)) };
  return !!ks.length && (!line || line === role) && ks.every((k) => has[k]);
}
const GC_POSTES = { att: "un attaquant", mid: "un milieu", def: "un défenseur" };
const gcWhen = (mods) => { const ks = Object.keys(mods || {}).filter((k) => mods[k]); return ks.length ? `dès que tu engages ${ks.map((k) => GC_POSTES[k]).join(" ET ")}` : ""; };
// Les cartes du gardien se déclenchent d'office dès que le gardien est engagé en défense
const gcTrig = (S2, role, ids) => S2.card?.trig === "gk" && role === "def" && (ids || []).includes(S2.lineup?.gk);
function liveEst(P, S2, role) {
  const sum = LIVE.sel.reduce((s, id) => s + (liveSnapById(S2, id)?.eff ?? 0), 0);
  const links = liveSelLinks(S2, LIVE.sel), lk = links.reduce((s, l) => s + l.v, 0);
  const tac = LIVE.sel.length ? TACTICS[S2.tactic].mod[role] : 0;
  const card = LIVE.sel.length && !S2.gcUsed && (gcTrig(S2, role, LIVE.sel) || (!S2.card?.trig && gcMatch(S2, role, LIVE.sel))) ? gcValue(S2, role, LIVE.sel) : 0;
  const st = 0;
  return { sum, links, lk, tac, card, st, total: Math.max(0, Math.round((sum + lk + tac + card + st) * 10) / 10) };
}
// Jeton d'un joueur sur le terrain
// Spectateur (manager qui ne joue pas la journée) : une fois par match, +1 à un titulaire de son choix
const specOk = (P) => !liveMine() && P.stage !== "done" && !(P.spec && P.spec[UID()]);
let LFLIP = false;
const lpos = (x, y) => (isMobile() ? { l: y, t: 87 - ((x - 6) * 68) / 38 } : { l: x, t: y }); // mobile : demi-terrain vertical, gardien en bas
function liveTok(P, S2, p, line, i, n, mirror, mine) {
  const used = S2.spent.includes(p.id), role = mine ? liveRole(P) : null, can = role && !used && lineOk(P, S2, role, line), sel = mine && LIVE.sel.includes(p.id);
  const pk = P.pend?.[0]?.by === UID() ? P.pend[0] : null, sid = S2.uid || "ghost", out = S2.out?.[p.id];
  const pickable = pk && sid === pk.of && (pk.kind === "return" ? used && !out : !out && (!used || !!P.cur?.atk?.ids?.includes(p.id)));
  const spec = !mine && !pickable && specOk(P) && !S2.out?.[p.id], tgt = (mine && (LIVE.boost || LIVE.sub) && !used) || (mine && LIVE.cap && out !== "red") || pickable;
  const xy = slotXY(line, i, n, VIEW_X, S2.formation), x = mirror && !isMobile() ? 100 - xy.x : xy.x, ps = lpos(x, xy.y);
  const cls = ["tok", "lt", used ? "used" : "", sel ? "sel" : "", can || tgt || spec ? "elig" : "", tgt ? "tgt" : "", p.adj > 0 ? "boosted" : ""].join(" ");
  const pen = p.eff < p.rating ? `<span class="pen">−${p.rating - p.eff}</span>` : p.eff > p.rating ? `<span class="pen up">+${p.eff - p.rating}</span>` : "";
  return `<div class="${cls}" ${pickable ? `data-act="livepick"` : mine ? `data-act="livecard"` : spec ? `data-act="livespec"` : ""} ${mine && P.stage !== "done" && (out !== "red" || line === "gk") ? `draggable="true"` : ""} data-pid="${p.id}" data-line="${line}" data-i="${i}" data-side="${mirror ? "b" : "a"}" style="left:${ps.l}%;top:${ps.t}%">${pen}${p.cap ? `<span class="capb" title="Capitaine +${p.cap}">C</span>` : ""}${pcard({ ...p, owner_id: null, injured: 0 }, { size: "nano", slot: { gk: "GK", def: "DEF", mid: "MID", att: "ATT" }[line], eff: p.eff, jersey: lcol(S2.uid || "ghost"), capc: p.cap > 0 })}${p.adj > 0 ? `<span class="bolt" title="Boost +${p.adj}">⚡</span>` : ""}${out ? `<span class="usedtag out">${out === "light" ? "🩹 1 match" : out === "serious" ? (() => { const n = Math.max(0, seasonLeft() - 1); return n ? `🚑 ${n} match${n > 1 ? "s" : ""}` : "🚑 saison finie"; })() : "🟥 2 matchs"}</span>` : used ? `<span class="usedtag">joué</span>` : ""}${sel ? `<span class="seltag">✓</span>` : ""}</div>`;
}
// Liens d'une équipe : tous les liens de la formation, ceux des joueurs engagés sont mis en valeur
function liveLinks(S2, mirror, hi) {
  const sn = S2.snap, at = (k) => { const t = k[0]; if (t === "G") return { p: sn.gk, ...slotXY("gk", 0, 1, VIEW_X) }; const line = { D: "def", M: "mid", A: "att" }[t], arr = sn[line], i = +k.slice(1) - 1; return arr[i] ? { p: arr[i], ...slotXY(line, i, arr.length, VIEW_X, S2.formation) } : null; };
  const lines = [], chips = [];
  for (const pair of (LINKS[S2.formation] || "").split(",").filter(Boolean)) {
    const [ka, kb] = pair.split("-"), a = at(ka), b = at(kb); if (!a || !b) continue;
    const v = liveLinkV(a.p, b.p), col = v === 2 ? "#2fb344" : v === 1 ? "#f5a524" : "#8a93a8", on = hi.has(a.p.id) && hi.has(b.p.id) && v > 0;
    const mir = mirror && !isMobile(), x1 = mir ? 100 - a.x : a.x, x2 = mir ? 100 - b.x : b.x;
    const q1 = lpos(x1, a.y), q2 = lpos(x2, b.y);
    lines.push(`<line class="${on ? "on" : ""}" x1="${q1.l}" y1="${q1.t}" x2="${q2.l}" y2="${q2.t}" stroke="${col}" ${v === 0 ? 'stroke-opacity=".4"' : ""}/>`);
    if (on) chips.push(`<span class="lkchip v${v}" style="left:${(q1.l + q2.l) / 2}%;top:${(q1.t + q2.t) / 2}%">+${v}</span>`);
  }
  return { svg: `<svg class="llk" viewBox="0 0 100 100" preserveAspectRatio="none">${lines.join("")}</svg>`, chips: chips.join("") };
}
// Coins du terrain : systèmes en haut, dés en bas (à gauche pour l'équipe de gauche, à droite pour l'autre)
function liveSysHtml(P, k, meId, cls) {
  const id = P.ids[k], S2 = P.side[id], mine = id === meId, over = P.stage === "done";
  return `<div class="lov ${cls}" title="${mine ? "1 changement de système par match ; glisse un joueur sur un autre pour les échanger" : ""}"><span class="lovl">Système${S2.formChanged ? " (changé)" : ""}</span>${Object.keys(FORMS).map((f) => `<button class="lchip ${f === S2.formation ? "on" : ""}" ${mine && !over && P.turn === meId && f !== S2.formation && !S2.formChanged ? `data-act="liveform" data-f="${f}"` : "disabled"}>${f}</button>`).join("")}</div>`;
}
function liveDiceBtns(P, k, meId, short) {
  const id = P.ids[k], S2 = P.side[id], mine = id === meId, left = k === "a", pq = P.pend?.[0], over = P.stage === "done";
  const opp = P.side[left ? P.ids.b : P.ids.a], d1 = S2.dice?.d1, d2 = S2.dice?.d2, oppPlayed = !!opp?.dice?.d1 || (left ? P.ids.b : P.ids.a) === "ghost";
  const die = (w, d, ok, wait) => `<button class="lchip" ${mine && !over && !d && !pq && ok ? `data-act="liveroll" data-w="${w}"` : "disabled"} title="${w === 2 ? "Possible après le dé de l'adversaire" : "Utilisable à tout moment"}">${short ? `<i>🎲</i><span>Dé ${w}</span><small>${d ? "→ " + d.v : ok ? "dispo" : "après adv."}</small>` : `🎲 Dé ${w} ${d ? "→ " + d.v : mine ? (ok ? "· dispo" : wait) : "· en réserve"}`}</button>`;
  return [die(1, d1, true, ""), die(2, d2, oppPlayed, "· après le dé 1 adverse")];
}
function liveCorner(P, k, meId) {
  const id = P.ids[k], S2 = P.side[id], left = k === "a";
  if (!S2 || id === "ghost") return "";
  const [d1b, d2b] = liveDiceBtns(P, k, meId, false);
  return liveSysHtml(P, k, meId, left ? "tl" : "tr") + `<div class="lov ${left ? "bl" : "br"}">${d1b}${d2b}</div>`;
}
function liveHalf(P, meId, k) {
  const id = P.ids[k], S2 = P.side[id], sn = S2.snap, mine = id === meId, mirror = k === "b";
  const hi = new Set(mine && LIVE.sel.length ? LIVE.sel : P.stage === "defense" && P.attacker === id ? P.cur.atk.ids : []);
  const L = liveLinks(S2, mirror, hi);
  const toks = liveTok(P, S2, sn.gk, "gk", 0, 1, mirror, mine) + ["def", "mid", "att"].map((line) => sn[line].map((p, i) => liveTok(P, S2, p, line, i, sn[line].length, mirror, mine)).join("")).join("");
  return `<div class="pitch livepitch vert half">${pitchLinesH()}${L.svg}${L.chips}${toks}<span class="hpname" style="border-color:${esc(lcol(id))}">${esc(S2.name)}</span></div>`;
}
function livePitch(P, meId) {
  LFLIP = !!meId && P.ids.b === meId;
  const hiFor = (id) => new Set(id === meId && LIVE.sel.length ? LIVE.sel : P.stage === "defense" && P.attacker === id ? P.cur.atk.ids : []);
  let svgs = "", chips = "", toks = "";
  [["a", false], ["b", true]].forEach(([k, mirror]) => {
    const id = P.ids[k], S2 = P.side[id], sn = S2.snap, mine = id === meId, L = liveLinks(S2, mirror, hiFor(id));
    svgs += L.svg; chips += L.chips;
    toks += liveTok(P, S2, sn.gk, "gk", 0, 1, mirror, mine) + ["def", "mid", "att"].map((line) => sn[line].map((p, i) => liveTok(P, S2, p, line, i, sn[line].length, mirror, mine)).join("")).join("");
  });
  return `<div class="pitch livepitch">${pitchLines()}${svgs}${chips}${toks}${liveCorner(P, "a", meId)}${liveCorner(P, "b", meId)}</div>`;
}
// Panneau d'une équipe : calcul de l'attaque ou de la défense
function livePanel(P, id, meId) {
  const S2 = P.side[id], t = TACTICS[S2.tactic], k = P.ids.a === id ? "a" : "b", acting = P.turn === id && P.stage !== "done", mine = id === meId;
  let e = null, lab = "";
  if (acting && mine) { e = liveEst(P, S2, P.stage === "attack" ? "att" : "def"); lab = LIVE.sel.length ? "" : "Choisis 1 à 3 joueurs"; }
  else if (P.stage === "defense" && P.attacker === id) { const a = P.cur.atk; e = { sum: a.sum, lk: a.linkSum || 0, tac: a.tactic, card: a.card, st: a.staff, total: a.total }; }
  else if (acting) lab = "⏳ en train de jouer…";
  const row = (n, v) => `<tr><td>${n}</td><td class="n">${e ? v : "—"}</td></tr>`;
  const MODLAB = { att: "attaque", mid: "milieu", def: "défense" };
  // chaque bonus de la carte se consomme une fois : vert tant qu'il reste à venir, rouge une fois joué
  // (le bonus « milieu » est joué au duel des milieux, donc déjà consommé dès le coup d'envoi)
  const cardEff = S2.card ? Object.entries(S2.card.mods || {}).map(([k, v]) => `${sign(v)} en ${MODLAB[k] || k}`).join(", ") : "";
  const cardCls = S2.gcUsed ? "bad" : "ok"; // vert : encore en main · rouge : déjà jouée
  const cardLab = `Game Changer 🎴${S2.card ? `<br><span style="font-weight:400" class="${cardCls}" title="${S2.gcUsed ? "Carte déjà jouée" : "Carte encore en main"}">${esc(S2.card.name)}${cardEff ? ` · ${cardEff}` : " · sans effet"}${S2.gcUsed ? " · jouée" : ""}</span>` : ""}`;
  const role = P.stage === "attack" ? "🗡️ Attaque" : P.stage === "defense" ? (P.attacker === id ? "🗡️ Attaque" : "🛡️ Défense") : "";
  const bo = S2.boost ? `<div class="small" style="margin-top:6px">${S2.boost.used ? `⚡ Boost +${S2.boost.value} posé` : `⚡ Boost +${S2.boost.value} en main`}</div>` : "";
  return `<div class="lpan ${acting ? "turn" : ""}" style="border-color:${acting ? "var(--ok)" : esc(lcol(id))}"><h4>${esc(S2.name)} <span class="lbg">${P.goals[k]}</span></h4>
    <div class="small muted" style="margin-bottom:4px">${esc(S2.formation)} · ${t.ico} ${t.name}${P.attacker === id && P.stage !== "done" ? " · ⚽ possession" : ""}</div>
    <table class="calc">${row("Notes", e?.sum ?? 0)}${row("Liens 🔗", e ? sign(e.lk) : "")}${row("Tactique " + t.ico, e ? sign(e.tac) : "")}${row(cardLab, e ? sign(e.card) : "")}${row("Staff 🧢", e ? sign(e.st) : "")}
    <tr class="tot"><td>${role || "TOTAL"}</td><td class="n">${e ? e.total : "—"}</td></tr></table>
    ${lab ? `<div class="muted small center" style="margin-top:6px">${lab}</div>` : ""}${bo}</div>`;
}
// Nouvelle répartition des 11 joueurs du terrain pour un autre système (chacun à son poste naturel quand c'est possible)
function liveReform(S2, f) {
  const F = FORMS[f], sn = S2.snap, cap = { def: F[0], mid: F[1], att: F[2] }, key = { DEF: "def", MID: "mid", ATT: "att" }, out = { def: [], mid: [], att: [] }, rest = [];
  for (const p of [...sn.def, ...sn.mid, ...sn.att].sort((a, b) => b.rating - a.rating)) { const k = key[p.position]; if (k && out[k].length < cap[k]) out[k].push(p); else rest.push(p); }
  for (const p of rest) out[["def", "mid", "att"].find((k) => out[k].length < cap[k])].push(p);
  return { gk: sn.gk.id, def: out.def.map((p) => p.id), mid: out.mid.map((p) => p.id), att: out.att.map((p) => p.id) };
}
function liveBanner(P) {
  const nm = (u) => esc(P.side[u].name), last = P.turns[P.turns.length - 1];
  const names = (e) => e.parts.map((x) => esc(x.name)).join(", ") || "personne";
  let main;
  if (P.stage === "done") main = `<h2>🏁 Coup de sifflet final : ${nm(P.ids.a)} ${P.goals.a} – ${P.goals.b} ${nm(P.ids.b)}</h2><p class="muted">En attente de la fin des autres matchs…</p>`;
  else if (P.stage === "attack") main = `<h3>🗡️ Phase d'attaque — <b>${nm(P.attacker)}</b> attaque</h3><p class="muted small">1 à 3 joueurs parmi les milieux et attaquants non utilisés.</p>`;
  else main = `<h3>🛡️ Phase de défense — <b>${nm(P.turn)}</b> défend</h3><p>${nm(P.attacker)} attaque avec <b>${names(P.cur.atk)}</b> : total <b class="gold">${P.cur.atk.total}</b>. Il faut un total <b>strictement supérieur</b> pour marquer : à égalité, la défense l'emporte.</p>`;
  const lt = last ? `<div class="lastt ${last.goal ? "g" : ""}">Dernier tour : ${nm(last.att)} ${names(last.a)} (${last.a.total}) contre ${nm(last.def)} ${names(last.d)} (${last.d.total}) → ${last.goal ? "⚽ BUT !" : "arrêt, pas de but"}</div>` : "";
  return `<div class="lbanner">${main}${lt}</div>`;
}
function liveCtl(P, split) {
  const me = UID(), S2 = P.side[me], role = liveRole(P), done = P.stage === "done";
  if (done && split) return { main: `<p class="muted small">Ton match est terminé.</p><button class="ok" data-act="livequit">Quitter le match</button>`, sec: "" };
  if (done) return `<div class="lctl"><p class="muted small">Ton match est terminé.</p><div class="center" style="margin-top:8px"><button class="ok" data-act="livequit">Quitter le match</button></div></div>`;
  const parts = [];
  if (role === "att") {
    const e = liveEst(P, S2, "att"), n = liveElig(S2, "att", P).length, lastc = liveLast(P, S2);
    parts.push(n ? `<p>${lastc ? `<b>⏱️ Dernier corner, dernière chance !</b> L'adversaire n'a plus personne pour défendre : clique sur 1 à 3 de tes joueurs restants (gardien, défenseurs) pour monter marquer.` : `<b>À toi d'attaquer !</b> Clique sur 1 à 3 de tes joueurs (milieux ou attaquants).`}</p>
      <p class="small">Sélection : <b>${LIVE.sel.length}/3</b> · notes ${e.sum} · liens ${sign(e.lk)} · tactique ${sign(e.tac)} · Game Changer ${sign(e.card)} · Staff ${sign(e.st)} → total <b class="gold">${e.total}</b></p>
      <button class="ok" data-act="liveattack" ${LIVE.sel.length ? "" : "disabled"}>🗡️ Lancer l'attaque</button>`
      : `<p><b>Tu n'as plus d'attaquant disponible.</b> Fais entrer un remplaçant, ou passe la main.</p><button data-act="livepass">Passer la main</button>`);
  } else if (role === "def") {
    const e = liveEst(P, S2, "def"), n = liveElig(S2, "def").length;
    parts.push(n ? `<p><b>À toi de défendre !</b> Attaque adverse : <b class="gold">${P.cur.atk.total}</b>. Clique sur ${Math.min(Math.max(1, P.cur.atk.ids.length - 1), n)} à 3 de tes joueurs (gardien, défenseurs ou milieux) : <b>${P.cur.atk.ids.length} attaquant(s) → au moins ${Math.min(Math.max(1, P.cur.atk.ids.length - 1), n)} défenseur(s)</b>.</p>
      <p class="small">Sélection : <b>${LIVE.sel.length}/3</b> · notes ${e.sum} · liens ${sign(e.lk)} · tactique ${sign(e.tac)} · Game Changer ${sign(e.card)} · Staff ${sign(e.st)} → total <b class="${e.total > P.cur.atk.total ? "ok" : "bad"}">${e.total}</b> ${e.total > P.cur.atk.total ? "(but encaissé)" : "(arrêt)"}</p>
      <button class="ok" data-act="livedefend" ${LIVE.sel.length >= Math.min(Math.max(1, P.cur.atk.ids.length - 1), n) ? "" : "disabled"}>🛡️ Défendre</button>`
      : `<p><b>Plus aucun défenseur disponible.</b> Fais entrer un remplaçant, ou laisse passer l'attaque.</p><button data-act="livedefend">Laisser passer</button>`);
  } else parts.push(`<p class="muted">⏳ ${esc(P.side[P.turn].name)} est en train de jouer. Tu peux seulement lancer tes dés : remplacements, changements de poste ou de système, carte Boost et Staff attendent ton tour.</p>`);
  const nMain = parts.length;
  // Choix en attente (dés) et dés du match
  const pq = P.pend?.[0];
  if (pq) {
    const KT = { light: "blesser légèrement (ce match)", serious: "blesser gravement (toute la saison)", red: "expulser (ce match et le suivant)", return: "faire revenir sur le terrain", double: "doubler la note (jusqu'à la fin du match)" };
    const nx = P.pend.length > 1 ? ` <span class="muted small">Ensuite : ${esc(P.side[P.pend[1].by]?.name || "l'adversaire")} choisira à son tour.</span>` : "";
    parts.unshift(pq.by === me ? `<div class="lsec dicepick"><b>🎲 Clique sur le joueur à ${KT[pq.kind]}</b>${pq.kind === "return" ? " (un de tes joueurs grisés)" : pq.kind === "double" ? " (un de tes joueurs encore disponibles)" : pq.of === me ? " (un de tes joueurs)" : " (un joueur adverse)"}.${nx}</div>` : `<div class="lsec muted small">⏳ ${esc(P.side[pq.by]?.name || "L'adversaire")} doit choisir un joueur (dé).${nx}</div>`);
  }
  if (S2.staff.some((c) => c.k === "var")) {
    const t = P.turns[P.turns.length - 1], can = t && t.goal && t.def === me && !t.var && P.stage !== "done";
    parts.push(`<div class="lsec"><button class="lchip boostbtn" data-act="livevar" ${can ? "" : "disabled"}>📺 Carte VAR ${can ? "— annuler le but encaissé" : "(sur le dernier but encaissé)"}</button></div>`);
  }
  // Carte Boost
  { const cp = [S2.snap.gk, ...S2.snap.def, ...S2.snap.mid, ...S2.snap.att].find((x) => x.cap); if (cp) { const cok = S2.spent.includes(cp.id) || S2.out?.[cp.id]; parts.push(`<div class="lsec"><button class="lchip boostbtn ${LIVE.cap ? "on" : ""}" data-act="livecapmode" ${cok ? "" : "disabled"} title="${cok ? "" : "Le brassard ne peut bouger que si ton capitaine a déjà joué (grisé)"}">🎖️ Capitaine +${cp.cap} : ${esc(cp.name)} ${cok ? (LIVE.cap ? "— clique sur le joueur qui reçoit le brassard" : "(déplacer le brassard)") : "(pas encore joué : brassard bloqué)"}</button></div>`); } }
  if (S2.boost && !S2.boost.used) parts.push(`<div class="lsec"><button class="lchip boostbtn ${LIVE.boost ? "on" : ""}" data-act="liveboostmode">⚡ Carte Boost +${S2.boost.value} ${LIVE.boost ? "— clique sur un de tes joueurs" : "(à poser sur un joueur)"}</button></div>`);
  else if (S2.boost) parts.push(`<div class="lsec muted small">⚡ Boost +${S2.boost.value} posé sur ${esc(liveSnapById(S2, S2.boost.target)?.name || "un joueur")}.</div>`);
  // Game Changer : automatique (plus de bouton)
  if (S2.card && Object.keys(S2.card.mods || {}).length) {
    const role = P.stage === "attack" ? "att" : "def", on = !S2.gcUsed && (gcTrig(S2, role, LIVE.sel) || (!S2.card.trig && gcMatch(S2, role, LIVE.sel)));
    const eff2 = Object.entries(S2.card.mods).map(([k, x]) => `${sign(x)} ${{ att: "att", mid: "mil", def: "déf" }[k] || k}`).join(" · ");
    parts.push(S2.gcUsed
      ? `<div class="lsec muted small">🎴 Game Changer « ${esc(S2.card.name)} » (${esc(eff2)}) déjà déclenché.</div>`
      : `<div class="lsec"><div class="lchip boostbtn ${on ? "on" : ""}" style="cursor:default">🎴 Game Changer — ${esc(S2.card.name)} <small>${esc(eff2)}</small>${on ? " — se déclenche avec cette sélection" : ""}</div><div class="small muted">Automatique : ${S2.card.trig === "gk" ? "il se déclenche dès que tu engages ton gardien en défense." : `il se déclenche ${esc(gcWhen(S2.card.mods))}.`}</div></div>`);
  }
  let ctl = parts.join("");
  // Un choix lié à un dé est en attente : attaque / défense / passe sont bloquées jusqu'à sa résolution (tour par tour)
  const blk = (h) => (pq ? h.replace(/<button class="ok" data-act="live(attack|defend)"/g, '<button class="ok" data-act="live$1" disabled').replace('data-act="livepass"', 'data-act="livepass" disabled') : h);
  if (split) { const k = nMain + (pq ? 1 : 0); return { main: blk(parts.slice(0, k).join("")), sec: parts.slice(k).join("") }; }
  if (pq) ctl = blk(ctl);
  return `<div class="lctl mine">${ctl}</div>`;
}
// Remplaçants : bandeau sous le terrain, un banc de chaque côté (le tien est cliquable)
function liveBench(P, only) {
  if (P.stage === "done") return "";
  const me = UID(), mob = !!only, one = (k) => {
    const id = P.ids[k], S2 = P.side[id];
    if (!S2 || id === "ghost") return `<div class="lbside"><div class="small muted lbl">${esc(S2?.name || "Équipe fantôme")} — pas de remplaçants</div></div>`;
    const mine = id === me, inL = new Set([S2.lineup.gk, ...S2.lineup.def, ...S2.lineup.mid, ...S2.lineup.att]);
    const bench = S.G.pl.filter((p) => p.owner_id === id && p.injured <= 0 && !inL.has(p.id) && !S2.spent.includes(p.id)).sort((a, b) => POS_ORDER.indexOf(a.position) - POS_ORDER.indexOf(b.position) || b.rating - a.rating);
    const si = subInfo(P, S2), left = si.left, can = mine && si.ok && P.turn === me;
    if (mob) return `<div class="lbside mine"><div class="small muted lbl">${mine ? `Remplaçants · ${left > 0 ? `${left} possible(s)` : "aucun possible"}${LIVE.sub ? " — touche le joueur à remplacer" : ""}` : esc(S2.name) + " — remplaçants"}</div><div class="benchrow">${bench.length ? bench.map((p) => `<div data-side="${k}" class="lc benchc ${mine && LIVE.sub === p.id ? "sel" : ""} ${can ? "elig" : "used"}" ${can ? `data-act="livebench" data-pid="${p.id}" draggable="true"` : ""}>${pcard(p, { size: "tiny", eff: p.rating })}</div>`).join("") : `<span class="muted small">Aucun remplaçant.</span>`}</div></div>`;
    return `<div class="lbside ${k === "b" ? "away" : ""} ${mine ? "mine" : ""}"><div class="small muted lbl">${esc(S2.name)} — remplaçants · ${left > 0 ? `${left} remplaçant(s) possible(s) · ${si.sess} session(s) restante(s)${mine ? " : glisse un remplaçant sur le joueur du terrain qu'il remplace (ou clique sur l'un puis sur l'autre)" : ""}` : "plus de remplacement possible"}</div>
      <div class="benchrow">${bench.length ? bench.map((p) => `<div data-side="${k}" class="lc benchc ${mine && LIVE.sub === p.id ? "sel" : ""} ${can ? "elig" : "used"}" ${can ? `data-act="livebench" data-pid="${p.id}" draggable="true"` : ""}>${pcard(p, { size: "tiny", eff: p.rating })}</div>`).join("") : `<span class="muted small">Aucun remplaçant disponible.</span>`}</div></div>`;
  };
  if (only) return `<div class="lbench">${one(only)}</div>`;
  return `<div class="lbench">${one("a")}${one("b")}</div>`;
}
// ---- Mobile : tuiles de cartes bonus, calcul visuel, bouton d'action ----
function liveMobBits(P) {
  const me = UID(), S2 = P.side[me], role = liveRole(P), over = P.stage === "done", pq = P.pend?.[0];
  const tile = (cls, ico, t, sub, act, on, dis) => `<button class="bt ${cls} ${on ? "on" : ""}" ${act} ${dis ? "disabled" : ""}><i>${ico}</i><b>${t}</b><small>${sub}</small></button>`;
  const tiles = [];
  if (S2.staff.some((c) => c.k === "var")) { const t = P.turns[P.turns.length - 1], can = t && t.goal && t.def === me && !t.var && !over; tiles.push(tile("", "📺", "VAR", can ? "annuler le but" : "dernier but encaissé", 'data-act="livevar"', false, !can)); }
  { const cp = [S2.snap.gk, ...S2.snap.def, ...S2.snap.mid, ...S2.snap.att].find((x) => x.cap); if (cp) { const cok = S2.spent.includes(cp.id) || S2.out?.[cp.id]; tiles.push(tile("", "🎖️", `Capitaine +${cp.cap}`, cok ? (LIVE.cap ? "touche le receveur" : esc(cp.name)) : "brassard bloqué", 'data-act="livecapmode"', LIVE.cap, !cok)); } }
  if (S2.boost) tiles.push(S2.boost.used ? tile("used", "⚡", `Boost +${S2.boost.value}`, "posé", "", false, true) : tile("", "⚡", `Boost +${S2.boost.value}`, LIVE.boost ? "touche un joueur" : "à poser", 'data-act="liveboostmode"', LIVE.boost, false));
  if (S2.card && Object.keys(S2.card.mods || {}).length) {
    const r = P.stage === "attack" ? "att" : "def", v = gcValue(S2, r, LIVE.sel), eff = Object.entries(S2.card.mods).map(([k, x]) => `${sign(x)} ${{ att: "att", mid: "mil", def: "déf" }[k] || k}`).join(" ");
    if (S2.gcUsed) tiles.push(tile("used", "🎴", "Game Changer", "déclenché", "", false, true));
    else tiles.push(tile("", "🎴", "Game Changer", `auto · ${esc(eff)}`, "", !S2.card.trig ? gcMatch(S2, r, LIVE.sel) : gcTrig(S2, r, LIVE.sel), true));
  }
  const sq = (l, v, cls = "") => `<div class="sq ${cls}"><small>${l}</small><b>${v}</b></div>`;
  let calc = "", btn = "";
  if (over) { calc = `<div class="calcwait">🏁 Match terminé</div>`; btn = `<button class="ok" data-act="livequit">Quitter le match</button>`; }
  else if (pq && pq.by === me) {
    const KT = { light: "blesser légèrement", serious: "blesser gravement", red: "expulser", return: "faire revenir", double: "doubler" };
    calc = `<div class="calcwait pick">🎲 Touche le joueur à ${KT[pq.kind]}${pq.of === me ? "" : " (équipe adverse)"}</div>`;
    btn = `<button class="ok" disabled>⏳ Choisis un joueur</button>`;
  } else if (role === "att" || role === "def") {
    const att = role === "att", e = liveEst(P, S2, att ? "att" : "def"), n = liveElig(S2, att ? "att" : "def", P).length;
    const need = att ? 1 : Math.min(Math.max(1, P.cur.atk.ids.length - 1), n), vs = att ? "" : `<small class="vs">vs ${P.cur.atk.total}</small>`;
    const tot = !att ? (e.total > P.cur.atk.total ? "bad" : "ok") : "";
    calc = `<div class="calc"><div class="sq role ${att ? "a" : "d"}"><i>${att ? "🗡️" : "🛡️"}</i><small>${LIVE.sel.length}/3</small></div>${sq("Notes", e.sum)}${sq("Liens", sign(e.lk))}${sq("Tact.", sign(e.tac))}${sq("GC", sign(e.card))}${sq("Staff", sign(e.st))}${sq("Total", e.total, "tot " + tot)}${att ? "" : sq("Att. adv.", P.cur.atk.total, "adv")}</div>`;
    if (pq) btn = `<button class="ok" disabled>⏳ Choix de l'adversaire…</button>`;
    else if (n) btn = att ? `<button class="ok" data-act="liveattack" ${LIVE.sel.length ? "" : "disabled"}>🗡️ Lancer l'attaque</button>` : `<button class="ok" data-act="livedefend" ${LIVE.sel.length >= need ? "" : "disabled"}>🛡️ Défendre</button>`;
    else btn = att ? `<button data-act="livepass">Passer la main</button>` : `<button data-act="livedefend">Laisser passer</button>`;
  } else { calc = `<div class="calcwait">⏳ ${esc(P.side[P.turn].name)} est en train de jouer…</div>`; btn = `<button class="ok" disabled>⏳ Tour adverse</button>`; }
  return { tiles: tiles.join(""), calc, btn };
}
function liveHtmlMob(P, watching, mineKey) {
  const me = UID(), over = P.stage === "done", SH = LIVE.sheet, pq = P.pend?.[0];
  let sk;
  if (over) sk = mineKey || "a"; else if (pq && pq.by === me) sk = P.ids.a === pq.of ? "a" : "b"; else sk = P.ids.a === P.turn ? "a" : "b";
  const ok = sk === "a" ? "b" : "a", last = P.turns[P.turns.length - 1];
  const bits = !watching && P.side[me] ? liveMobBits(P) : { tiles: "", calc: "", btn: "" };
  const k0 = mineKey || "a", dice = !watching && P.side[me] ? liveDiceBtns(P, k0, me, true) : ["", ""];
  const sys = !watching && P.side[me] ? liveSysHtml(P, k0, me, "") : "";
  const team = (k) => `<div class="tm ${k === "b" ? "r" : ""}" style="border-color:${esc(lcol(P.ids[k]))}"><div class="nm">${esc(P.side[P.ids[k]].name)}</div></div>`;
  const wbar = watching ? `<div class="mwatch">👀 Spectateur${over ? "" : P.spec?.[me] ? " · bonus offert" : " · touche un titulaire pour lui offrir +1"} <button class="ghost" data-act="livequit">Quitter</button></div>` : "";
  const btn = (s, ico, t) => `<button class="mub ${SH === s ? "on" : ""}" data-act="livesheet" data-s="${s}"><i>${ico}</i><span>${t}</span></button>`;
  const lt = last ? `<div class="lastt ${last.goal ? "g" : ""}">Dernier tour : ${esc(P.side[last.att].name)} (${last.a.total}) contre ${esc(P.side[last.def].name)} (${last.d.total}) → ${last.goal ? "⚽ BUT !" : "arrêt"}</div>` : "";
  const sheets = { sys: `<h4>⚙️ Système</h4>${sys}`, det: `<h4>📊 Détails</h4><button class="ghost" data-act="livemid">⚔️ Revoir le duel des milieux</button>${lt}${livePanel(P, P.ids.a, watching ? null : me)}${livePanel(P, P.ids.b, watching ? null : me)}`, opp: `<h4>👁 ${esc(P.side[P.ids[ok]].name)}</h4>${liveHalf(P, watching ? null : me, ok)}${liveBench(P, ok)}` };
  const sheet = SH && sheets[SH] ? `<div class="msback" data-act="livesheet" data-s=""></div><div class="mlsheet ${SH}">${sheets[SH]}<button class="ghost" data-act="livesheet" data-s="">Fermer</button></div>` : "";
  return `<div class="mv live mlive">${wbar}
    <div class="mlscore">${team("a")}<div class="big">${P.goals.a} – ${P.goals.b}</div>${team("b")}</div>
    ${bits.calc}
    ${liveHalf(P, watching ? null : me, sk)}
    ${over ? "" : liveBench(P, sk)}
    ${bits.tiles ? `<div class="mltiles">${bits.tiles}</div>` : ""}
    <div class="mlmain">${bits.btn}</div>
    <div class="mlutil">${dice[0]}${dice[1]}${btn("sys", "⚙️", "Système")}${btn("det", "📊", "Détails")}${btn("opp", "👁", "Adverse")}</div>${sheet}</div>`;
}
function liveHtml(P) {
  if (isMobile() && S.G.game.state.live.pairs) { const me0 = UID(); return liveHtmlMob(P, P.ids.a !== me0 && P.ids.b !== me0, P.ids.a === me0 ? "a" : P.ids.b === me0 ? "b" : null); }
  const me = UID(), mineKey = P.ids.a === me ? "a" : P.ids.b === me ? "b" : null, watching = mineKey === null;
  const myId = watching ? P.ids.a : me, oppId = P.ids[mineKey === "a" || watching ? "b" : "a"];
  const pairs = S.G.game.state.live.pairs;
  const bar = watching ? `<div class="watchbar">👀 <b>Tu es spectateur.</b> ${pairs.length > 1 ? pairs.map((q, k) => `<button class="${q === P ? "ok" : "ghost"}" data-act="watchpair" data-k="${k}">${esc(q.side[q.ids.a].name)} – ${esc(q.side[q.ids.b].name)}</button>`).join(" ") : ""}<button class="${P.stage === "done" ? "ok" : "ghost"}" data-act="livequit">Quitter le match</button>${P.stage === "done" ? "" : P.spec?.[me] ? ` <span class="muted small">✅ Bonus offert pour ce match.</span>` : ` <span class="small">🎁 Clique sur un titulaire pour lui offrir <b>+1</b> (une fois par match ; il aura −1 à son prochain match).</span>`}</div>` : "";
  return `<div class="mv live">${bar}
    <div class="row sp" style="margin-bottom:8px"><b>⚽ Journée ${S.G.game.round} · Saison ${S.G.game.season} — match en direct</b><button class="ghost" data-act="livemid">⚔️ Revoir le duel des milieux</button></div>
    <div class="score"><div class="tm" style="border-color:${esc(lcol(P.ids.a))}"><span class="dot" style="background:${esc(lcol(P.ids.a))};width:18px;height:18px"></span><div><div class="nm">${esc(P.side[P.ids.a].name)}</div><div class="muted small">${esc(P.side[P.ids.a].formation)} · à domicile</div></div></div>
      <div class="big"><span>${P.goals.a} – ${P.goals.b}</span></div>
      <div class="tm r" style="border-color:${esc(lcol(P.ids.b))}"><span class="dot" style="background:${esc(lcol(P.ids.b))};width:18px;height:18px"></span><div><div class="nm">${esc(P.side[P.ids.b].name)}</div><div class="muted small">${esc(P.side[P.ids.b].formation)} · à l'extérieur</div></div></div></div>
    <div class="lgrid">
      <div class="lcol">${livePanel(P, P.ids.a, watching ? null : me)}${!watching && P.ids.a === me ? liveCtl(P) : ""}</div>
      <div>${liveBanner(P)}${livePitch(P, watching ? null : me)}${liveBench(P)}</div>
      <div class="lcol">${livePanel(P, P.ids.b, watching ? null : me)}${!watching && P.ids.b === me ? liveCtl(P) : ""}</div>
    </div></div>`;
}

// ---- Animation : duel des milieux + carte Boost ----
const MLK = { "4-3-3": "1-2,2-3", "4-4-2": "1-2,2-3,3-4", "3-5-2": "1-3,1-4,2-3,3-4,4-5", "4-5-1": "1-2,1-3,2-3,3-4,3-5,4-5", "3-4-3": "1-2,2-3,3-4", "5-3-2": "1-2,2-3" };
function midSide(P, key, base, linkStart) {
  const id = P.ids[key], S2 = P.side[id], m = P.mid[key], n = S2.snap.mid.length, col = lcol(id), win = P.mid.winner === id;
  const cards = S2.snap.mid.map((p) => `<div class="lc">${pcard({ ...p, owner_id: null, injured: 0 }, { size: "tiny", eff: p.eff, jersey: col })}</div>`).join("");
  const links = m.links.map((l, k) => {
    const x1 = ((l.i + 0.5) / n) * 100, x2 = ((l.j + 0.5) / n) * 100, span = Math.abs(l.j - l.i), cy = 40 - 22 * Math.min(span, 3), ay = 20 + cy / 2, d = linkStart + k * 0.55;
    const c = l.v === 2 ? "#2fb344" : "#f5a524";
    return { svg: `<path d="M${x1} 40 Q${(x1 + x2) / 2} ${cy} ${x2} 40" pathLength="1" stroke="${c}" style="animation-delay:${d}s"/>`, chip: `<span class="mlchip v${l.v}" style="left:${(x1 + x2) / 2}%;top:${(ay / 40) * 100}%;animation-delay:${d + 0.35}s">+${l.v}</span>` };
  });
  const tEnd = linkStart + m.links.length * 0.55 + 0.5;
  return { html: `<div class="mdside ${win ? "win" : ""}" style="--tc:${esc(col)};--wd:${tEnd + 1.2}s"><div class="mdname"><b>${esc(S2.name)}</b> <span class="muted small">${esc(S2.formation)}</span></div>
    <div class="mdrow"><svg class="mdlinks" viewBox="0 0 100 40" preserveAspectRatio="none">${links.map((l) => l.svg).join("")}</svg>${links.map((l) => l.chip).join("")}<div class="mdcards">${cards}</div></div>
    <div class="mdcalc fxin" style="--d:${tEnd}s"><span>Notes <b>${m.base}</b></span><span class="o">Liens <b>+${m.bonus}</b></span><span>Tactique <b>${sign(m.tactic)}</b></span></div>
    <div class="mdtot fxin" style="--d:${tEnd + 0.7}s">${m.total}</div></div>`, tEnd };
}
// ---- Révélation des cartes Game Changer (juste après le duel des milieux) ----
const GC_LAB = { att: "attaque", mid: "milieu", def: "défense" };
const gcEff = (c) => Object.entries(c?.mods || {}).map(([k, v]) => `${sign(v)} en ${GC_LAB[k] || k}`).join(" · ") || "aucun effet";
const gcTone = (c) => { const s = Object.values(c?.mods || {}).reduce((a, b) => a + b, 0); return s > 0 ? "good" : s < 0 ? "bad" : ""; };
function gcSide(P, key, meId, delay) {
  const id = P.ids[key], S2 = P.side[id], c = S2.card;
  return `<div class="gcside"><div class="gcwho" style="color:${esc(lcol(id))}">${esc(S2.name)}${id === meId ? `<span class="gctag">toi</span>` : ""}</div>
    <div class="gcard ${gcTone(c)}" style="--fd:${delay}s"><div class="gcard-back">🎴</div>
      <div class="gcard-front"><small>GAME CHANGER</small><b class="${(c?.name || "").length > 26 ? "long" : ""}">${esc(c?.name || "—")}</b><span class="gceff">${esc(gcEff(c))}</span></div></div></div>`;
}
function gcStageHtml(P) {
  const me = UID();
  return `<div class="gcbox"><div class="mdtitle">🎴 Les cartes Game Changer</div>
    <p class="gcsub">Une carte est tirée au hasard pour chaque équipe. Tu la joues <b>une fois dans le match</b>, sur l'attaque ou la défense de ton choix : tu gagnes le bonus du rôle joué, plus le bonus « milieu » si tu engages un milieu. Non jouée, elle se déclenche d'office à ton dernier appel du poste concerné (attaque, défense ou milieu), ou à ton dernier appel doublé (milieu + attaque / milieu + défense) pour les cartes qui touchent deux postes. Les cartes du gardien se déclenchent d'office dès que ton gardien défend.</p>
    <div class="gcwrap">${gcSide(P, "a", me, 0.5)}<div class="gcvs fxin" style="--d:1.1s">VS</div>${gcSide(P, "b", me, 1.1)}</div>
    <div class="mdgo fxin" style="--d:2.1s"><button class="ok">Coup d'envoi ➜</button></div></div>`;
}
function showMidDuel(P) {
  return new Promise((resolve) => {
    clearFx();
    const A = midSide(P, "a", 0, 1.3), B = midSide(P, "b", 0, 1.3), tEnd = Math.max(A.tEnd, B.tEnd) + 0.7, wId = P.mid.winner, wS = P.side[wId], bv = wS.boost?.value ?? 1;
    const rare = ["", "r1", "r2", "r3", "r4"][bv];
    const el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid midfx";
    el.innerHTML = `<div class="mdbox"><div class="mdtitle">⚔️ Duel des milieux de terrain</div>${A.html}<div class="mdvs fxin" style="--d:${tEnd + 0.4}s">VS</div>${B.html}
      <div class="mdfoot"><div class="mdres fxin" style="--d:${tEnd + 0.9}s">${P.mid.tie ? { links: "Égalité parfaite : le plus de liens l'emporte — ", notes: "Égalité parfaite et mêmes liens : meilleures notes sans lien — ", dice: `Égalité parfaite : lancer de dé ${P.mid.dice?.a ?? ""}–${P.mid.dice?.b ?? ""} — ` }[P.mid.tb] || "Égalité parfaite — " : ""}<b>${esc(wS.name)}</b> remporte le milieu de terrain et <b>attaque en premier</b> !</div>
      <div class="mdboost fxin" style="--d:${tEnd + 1.8}s"><div class="boostc ${rare}" style="--fd:${tEnd + 2.4}s"><div class="boostc-back">⚡</div><div class="boostc-front"><small>CARTE BOOST</small><b>+${bv}</b></div></div>
      <div class="boostc-note fxin" style="--d:${tEnd + 3.2}s">${esc(wS.name)} pourra l'utiliser sur un joueur à tout moment du match.</div></div>
      </div><div class="mdgo fxin" style="--d:${tEnd + 3.4}s"><button class="ok">Coup d'envoi ➜</button></div></div>`;
    document.body.appendChild(el);
    let done = false, stage = 1;
    const close = () => { if (done) return; done = true; el.classList.add("out"); setTimeout(() => { el.remove(); resolve(); }, 250); };
    const next = () => { // étape 1 : duel des milieux → étape 2 : les deux cartes Game Changer
      if (stage === 2) return close();
      stage = 2; el.innerHTML = gcStageHtml(P);
      el.querySelector(".mdgo button").addEventListener("click", close);
    };
    el.querySelector(".mdgo button").addEventListener("click", next);
    el.addEventListener("click", (e) => { if (e.target === el) next(); });
  });
}
const midKey = (P) => `sm_mid_${S.G.game.id}_${S.G.game.season}_${S.G.game.round}_${P.ids.a}`;
function maybeIntro(P) {
  if (!liveOk(P) || LIVE.intro || P.n > 0 || P.stage === "done") return;
  const k = midKey(P);
  try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, "1"); } catch {}
  LIVE.intro = true;
  showMidDuel(P).finally(() => { LIVE.intro = false; });
}

function renderLive() {
  if (dragBusy()) { DRAG_PEND = true; return; }
  const P = liveMine() || liveWatch();
  // Match terminé côté serveur mais animation de fin pas encore jouée : on garde l'écran du match (pas de retour à la formation / fin de saison avant la fin de l'animation)
  if (!P && GS.last && V.live && !V.open && !V.liveHide) { if (!GS.hold) GS.hold = setTimeout(() => { GS.hold = null; GS.last = null; renderLive(); }, 90000); return; }
  if (!P) { V.liveHide = false; V.liveCache = ""; if (V.live) { V.live = false; if (!V.open) { $viewer.classList.remove("on"); $viewer.innerHTML = ""; } } return; }
  if (V.open) return;
  if (V.liveHide) { if (V.live) { V.live = false; $viewer.classList.remove("on"); $viewer.innerHTML = ""; V.liveCache = ""; } return; }
  V.live = true;
  if (!liveOk(P)) {
    const k = S.G.game.id + ":" + S.G.game.round;
    if (!LIVE.sync[k]) { LIVE.sync[k] = true; api({ action: "live_sync", gameId: S.G.game.id }).then(() => loadGame(S.G.game.id)).catch(() => {}); }
    $viewer.classList.add("on"); $viewer.innerHTML = `<div class="mv"><div class="card center"><h2>⚽ Mise à jour du match…</h2><p class="muted">Le système de match a changé : ton match redémarre avec le nouveau mode.</p></div></div>`;
    return;
  }
  const key = `${S.G.game.round}:${P.n}:${P.stage}:${P.turn}`;
  if (key !== LIVE.key) { LIVE.key = key; LIVE.sel = []; LIVE.boost = false; LIVE.cap = false; LIVE.sub = null; }
  { const mS = P.side[UID()]; if (mS) LIVE.sel = LIVE.sel.filter((id) => !mS.spent.includes(id)); }
  const html = liveHtml(P);
  if (html === V.liveCache && $viewer.classList.contains("on")) return;
  V.liveCache = html;
  const y = $viewer.scrollTop;
  $viewer.classList.add("on");
  $viewer.innerHTML = html;
  $viewer.scrollTop = y;
  maybeIntro(P);
}
// Buts : animation quand un tour se termine par un but
// Dernier tour du match : le match est déjà terminé côté serveur, on rejoue ses buts restants AVANT le score et le résumé
const GS = {}, AS = {}, DS = {};
// Joue les animations de match (attaque → défense → but) une à une, en relisant toujours l'état le plus récent :
// l'écran de résumé ne s'ouvre qu'une fois tout joué.
async function playGoals() {
  for (let guard = 0; guard < 300; guard++) if (!(await playGoalStep())) break;
  if (!S.G?.game?.state?.live) { GS.last = null; if (GS.hold) { clearTimeout(GS.hold); GS.hold = null; } renderLive(); }
}
async function playGoalStep() {
  const G = S.G, st = G?.game?.state;
  if (!G) return false;
  if (!st?.live) return playLastStep();
  const P = liveMine() || liveWatch() || st.live.pairs[0]; if (!liveOk(P)) return false;
  const key = `${G.game.id}:${G.game.season}:${G.game.round}:${P.ids.a}`;
  GS.last = { key, id: G.game.id, season: G.game.season, round: G.game.round, a: P.ids.a };
  if (GS[key] === undefined) { GS[key] = P.turns.length; DS[key] = P.turns.length; AS[key] = P.turns.length + (P.cur ? 1 : 0); return false; }
  AS[key] ??= GS[key]; DS[key] ??= GS[key];
  const brk = (e) => `notes ${e.sum} · liens ${sign(e.linkSum || 0)} · tactique ${sign(e.tactic)} · Game Changer ${sign(e.card)} · Staff ${sign(e.staff)}`;
  for (;;) {
    const total = P.turns.length + (P.cur ? 1 : 0);
    if (AS[key] <= GS[key] && AS[key] < total) {
      const j = AS[key]++, e = j < P.turns.length ? P.turns[j].a : P.cur.atk, att = j < P.turns.length ? P.turns[j].att : P.attacker, S2 = P.side[att];
      while (LIVE.intro) await new Promise((r) => setTimeout(r, 300));
      await showAttack({ team: S2.name, col: lcol(S2.uid || "ghost"), cards: e.ids.map((id) => liveSnapById(S2, id)).filter(Boolean), links: e.links || [], total: e.total, bd: brk(e), last: e.last });
      return true;
    }
    if (DS[key] < P.turns.length && DS[key] < AS[key]) {
      const t = P.turns[DS[key]++], e = t.d, S2 = P.side[t.def];
      while (LIVE.intro) await new Promise((r) => setTimeout(r, 300));
      await showAttack({ def: true, team: S2.name, col: lcol(S2.uid || "ghost"), cards: e.ids.map((id) => liveSnapById(S2, id)).filter(Boolean), links: e.links || [], total: e.total, vs: t.a.total, bd: e.ids.length ? brk(e) : "" });
      return true;
    }
    if (GS[key] < P.turns.length && GS[key] < DS[key]) {
      const i = GS[key]++, t = P.turns[i]; if (!t.goal) continue;
      const ga = P.turns.slice(0, i + 1).filter((x) => x.goal && x.att === P.ids.a).length, gb = P.turns.slice(0, i + 1).filter((x) => x.goal && x.att === P.ids.b).length;
      while (LIVE.intro) await new Promise((r) => setTimeout(r, 300));
      await showGoal(P.side[t.att].name, P.side[P.ids.a].name, P.side[P.ids.b].name, ga, gb);
      return true;
    }
    return false;
  }
}
// Match terminé côté serveur : on rejoue les tours restants depuis l'enregistrement du match
async function playLastStep() {
  const L = GS.last, G = S.G;
  if (!L || !G || L.id !== G.game.id || GS[L.key] === undefined) return false;
  const m = G.ma.find((x) => x.season === L.season && x.round === L.round && x.home_id === L.a);
  if (!m?.detail?.turns) return false;
  const T = m.detail.turns, A = m.detail.a, B = m.detail.b;
  AS[L.key] ??= GS[L.key]; DS[L.key] ??= GS[L.key];
  const find = (S2, names) => { const sn = S2.lineup, all = sn ? [sn.gk, ...sn.def, ...sn.mid, ...sn.att] : []; return names.map((n) => all.find((x) => x.name === n)).filter(Boolean); };
  const lk = (S2, cards) => (S2.lineup ? liveSelLinks({ snap: S2.lineup, formation: S2.formation }, cards.map((x) => x.id)) : []);
  for (;;) {
    if (AS[L.key] <= GS[L.key] && AS[L.key] < T.length) {
      const t = T[AS[L.key]++], S2 = t.att === "a" ? A : B, cards = find(S2, t.a.names);
      await showAttack({ team: S2.name, col: lcol((t.att === "a" ? m.home_id : m.away_id) || "ghost"), cards, links: lk(S2, cards), total: t.a.total, last: t.a.last });
      return true;
    }
    if (DS[L.key] < T.length && DS[L.key] < AS[L.key]) {
      const t = T[DS[L.key]++], S2 = t.att === "a" ? B : A, cards = find(S2, t.d.names);
      await showAttack({ def: true, team: S2.name, col: lcol((t.att === "a" ? m.away_id : m.home_id) || "ghost"), cards, links: lk(S2, cards), total: t.d.total, vs: t.a.total });
      return true;
    }
    if (GS[L.key] < T.length && GS[L.key] < DS[L.key]) {
      const i = GS[L.key]++, t = T[i]; if (!t.goal) continue;
      const ga = T.slice(0, i + 1).filter((x) => x.goal && x.att === "a").length, gb = T.slice(0, i + 1).filter((x) => x.goal && x.att === "b").length;
      await showGoal(t.att === "a" ? A.name : B.name, A.name, B.name, ga, gb);
      return true;
    }
    GS.last = null;
    return false;
  }
}
// Animation « Attaque lancée ! » : les cartes qui attaquent et leurs liens
function showAttack(o) {
  return new Promise((resolve) => {
    clearFx();
    const el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid atkfx" + (o.def ? " deffx" : "") + (o.last ? " lastfx" : "");
    el.innerHTML = `<div class="dbox"><div class="atkt">${o.def ? "🛡️ Défense en place !" : o.last ? "⏱️ Dernier corner, dernière chance !" : "🗡️ Attaque lancée !"}</div><div class="gwho atkwho">${esc(o.team)}</div>
      <div class="atkrow">${o.cards.length ? "" : `<div class="muted" style="padding:30px 0 0">Aucun défenseur disponible…</div>`}${o.cards.map((p, i) => `<div class="lc atkc" data-id="${esc(p.id)}" style="animation-delay:${0.25 + i * 0.18}s">${pcard({ ...p, owner_id: null, injured: 0 }, { size: "tiny", eff: p.eff, jersey: o.col })}</div>`).join("")}<svg class="atklk"></svg></div>
      <div class="atkbd">${o.bd ? esc(o.bd) + " → " : ""}total <b class="gold">${o.total}</b>${o.vs !== undefined ? ` <span class="muted">contre ${o.vs} à l'attaque</span>` : ""}</div></div>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => setTimeout(() => {
      const row = el.querySelector(".atkrow"), svg = el.querySelector(".atklk"); if (!row || !svg) return;
      const r = row.getBoundingClientRect(), pos = {};
      row.querySelectorAll(".atkc").forEach((c) => { const q = c.getBoundingClientRect(); pos[c.dataset.id] = { x: q.left + q.width / 2 - r.left, y: q.bottom - r.top - 6, i: [...row.children].indexOf(c) }; });
      svg.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
      let h = "", hc = "";
      for (const l of o.links || []) {
        const a = pos[l.a], b = pos[l.b]; if (!a || !b) continue;
        const dep = 24 + Math.abs(a.i - b.i) * 14, mx = (a.x + b.x) / 2, my = a.y + dep, col = l.v === 2 ? "#2fb344" : "#f5a524";
        h += `<path class="lkp" d="M${a.x},${a.y} Q${mx},${a.y + dep * 2} ${b.x},${b.y}" stroke="${col}"/>`;
        hc += `<g class="lkc"><rect x="${mx - 16}" y="${my - 11}" width="32" height="22" rx="11" fill="${col}"/><text x="${mx}" y="${my + 5}" text-anchor="middle" font-size="14" font-weight="900" fill="#10131f">+${l.v}</text></g>`;
      }
      svg.innerHTML = h + hc; // les pastilles passent au-dessus de tous les traits
    }, 60));
    let done = false;
    const close = () => { if (done) return; done = true; el.classList.add("out"); setTimeout(() => { el.remove(); resolve(); }, 250); };
    setTimeout(close, 3400);
    el.addEventListener("click", close);
  });
}

// ---- Résumé d'un match terminé (nouveau système) ----
function openSummary(m) {
  clearTimers();
  const d = m.detail, flip = m.away_id === UID(), A = d.a, B = d.b, me = flip ? B : A, op = flip ? A : B, mk = flip ? "b" : "a";
  const gl = flip ? m.goals_away : m.goals_home, gr = flip ? m.goals_home : m.goals_away;
  const md = d.mid, win = md?.winner;
  const nmOf = (k) => esc(k === "a" ? A.name : B.name);
  const turns = (d.turns || []).map((t) => `<tr><td>${t.n}</td><td>${nmOf(t.att)} : ${t.a.names.map(esc).join(", ")} <b>${t.a.total}</b></td><td>${t.att === "a" ? nmOf("b") : nmOf("a")} : ${t.d.names.map(esc).join(", ") || "personne"} <b>${t.d.total}</b></td><td class="right">${t.goal ? "⚽ " + nmOf(t.att) : "arrêt"}</td></tr>`).join("");
  const inj = (S2) => S2.injury ? `<div class="bad">🩹 ${esc(S2.injury.name)} (${esc(S2.name)}) est blessé pour ${S2.injury.duration} match(s).</div>` : "";
  const res = gl > gr ? "🏆 Victoire !" : gl < gr ? "😞 Défaite" : "🤝 Match nul";
  const others = S.G.ma.filter((x) => x.season === m.season && x.round === m.round && x.id !== m.id);
  V.m = m; V.open = true;
  $viewer.classList.add("on");
  $viewer.innerHTML = `<div class="mv"><div class="row sp" style="margin-bottom:8px"><b>⚽ Journée ${m.round} · Saison ${m.season}</b><button class="ghost" data-act="vclose">✕ Fermer</button></div>
    <div class="score"><div class="tm"><div><div class="nm">${esc(me.name)}</div></div></div><div class="big"><span class="goal">${gl} – ${gr}</span></div><div class="tm r"><div><div class="nm">${esc(op.name)}</div></div></div></div>
    <div class="card"><h2>${res}</h2><p>Tu gagnes <b>${me.points} point(s)</b> au classement de la saison.</p>
      ${md ? `<h3>⚔️ Duel des milieux</h3><p>${esc(A.name)} <b>${md.a.total}</b> (notes ${md.a.base}, liens +${md.a.bonus}, tactique ${sign(md.a.tactic)}) — ${esc(B.name)} <b>${md.b.total}</b> (notes ${md.b.base}, liens +${md.b.bonus}, tactique ${sign(md.b.tactic)}).<br>${nmOf(win === A.uid ? "a" : "b")} attaque en premier.${A.boost ? ` ⚡ Boost +${A.boost.value} pour ${esc(A.name)}.` : ""}${B.boost ? ` ⚡ Boost +${B.boost.value} pour ${esc(B.name)}.` : ""}</p>` : ""}
      <h3>Tours de jeu</h3><table class="calc"><tr><td>#</td><td>Attaque</td><td>Défense</td><td class="right">Résultat</td></tr>${turns || `<tr><td colspan="4" class="muted">Aucun tour joué.</td></tr>`}</table>
      ${inj(me)}${inj(op)}
      ${others.length ? `<h3 style="margin-top:14px">Autres matchs de la journée</h3>${others.map((x) => `<div>${esc(clubName(x.home_id))} <b>${x.goals_home} – ${x.goals_away}</b> ${esc(clubName(x.away_id, true))}</div>`).join("")}` : ""}</div></div>`;
  void mk;
}

// ======================================================================
//  Replay d'un match, étape par étape
// ======================================================================
function freshMatches() {
  if (!S.G) return [];
  const seen = +(localStorage.getItem(`sm_seen_${S.G.game.id}`) || 0);
  const mine = S.G.ma.filter((m) => m.home_id === UID() || m.away_id === UID());
  const gm = S.G.game, liveNow = gm.phase === "match" && gm.state?.live;
  return mine.filter((m) => m.id > seen && !(liveNow && m.season === gm.season && m.round === gm.round));
}
function maybeOpenReplay() {
  if (V.open || !S.G) return;
  const seen = +(localStorage.getItem(`sm_seen_${S.G.game.id}`) || 0);
  const fresh = freshMatches();
  if (!fresh.length) return;
  if (seen === 0 && fresh.length > 1) { /* première ouverture sur ce navigateur : on ne rejoue que le dernier match */ }
  GS.last = null; // le résumé s'ouvre : les animations du match ne doivent plus jamais être rejouées
  openViewer(fresh[fresh.length - 1], true, fresh[fresh.length - 1].detail?.live ? 8 : 0);
}
// Les matchs joués avec l'ancienne version du moteur n'ont pas tous les champs : on les complète.
function normalizeDetail(m) {
  const d = m.detail, T = d.thirds.map((t) => ({ ...t, a: { ...t.a }, b: { ...t.b } }));
  const lineMap = [{ a: ["mid", "mid"], b: ["mid", "mid"] }, { a: ["att", "att"], b: ["def", "def"] }, { a: ["def", "def"], b: ["att", "att"] }];
  const snapOne = (id) => { const p = S.G.pl.find((x) => x.id === id); return p ? { id, name: p.name, position: p.position, rating: p.rating, eff: p.rating } : { id, name: "?", position: "MID", rating: 5, eff: 5 }; };
  const side = (key) => {
    const o = { ...d[key] }, uid = key === "a" ? m.home_id : m.away_id;
    o.uid = o.uid ?? uid ?? null; o.sim = o.sim ?? !o.uid;
    o.tactic = TACTICS[o.tactic] ? o.tactic : "balance";
    if (typeof o.card === "string") o.card = { name: o.card, mods: {} };
    if (!o.power) o.power = { mid: T[0]?.[key]?.power ?? 0, att: key === "a" ? T[1]?.a?.power ?? 0 : T[2]?.b?.power ?? 0, def: key === "a" ? T[2]?.a?.power ?? 0 : T[1]?.b?.power ?? 0 };
    if (o.lineup && typeof o.lineup.gk === "string") o.lineup = { gk: snapOne(o.lineup.gk), def: o.lineup.def.map(snapOne), mid: o.lineup.mid.map(snapOne), att: o.lineup.att.map(snapOne) };
    const gf = key === "a" ? m.goals_home : m.goals_away, ga = key === "a" ? m.goals_away : m.goals_home;
    o.points = o.points ?? (gf > ga ? 3 : gf === ga ? 1 : 0);
    T.forEach((t, i) => {
      const x = t[key], role = lineMap[i][key][1], tm = TACTICS[o.tactic].mod[role] ?? 0;
      x.power = x.power ?? 0; x.roll = x.roll ?? 0; x.total = x.total ?? 0;
      if (x.tactic === undefined) { x.tactic = tm; x.card = (x.mod ?? 0) - tm; }
    });
    return o;
  };
  const a = side("a"), b = side("b");
  return { thirds: T, a, b };
}
function orient(m) {
  const d = normalizeDetail(m), flip = m.away_id === UID();
  const L = flip ? d.b : d.a, R = flip ? d.a : d.b;
  const thirds = d.thirds.map((t, i) => {
    const l = flip ? t.b : t.a, r = flip ? t.a : t.b;
    const att = i === 0 ? null : i === 1 ? (flip ? "R" : "L") : (flip ? "L" : "R");
    const winner = t.winner ? ((t.winner === "A") !== flip ? "L" : "R") : null;
    const lineL = i === 0 ? "mid" : att === "L" ? "att" : "def", lineR = i === 0 ? "mid" : att === "R" ? "att" : "def";
    return { i, l, r, att, winner, lineL, lineR };
  });
  return { m, L, R, thirds, goalsL: flip ? m.goals_away : m.goals_home, goalsR: flip ? m.goals_home : m.goals_away, color: { L: gpOf(L.uid)?.color || "#4f8cff", R: gpOf(R.uid)?.color || "#8b96b3" } };
}
function openViewer(m, _auto, startStage = 0) {
  if (m.detail?.v === 2) return openSummary(m);
  clearTimers();
  try {
    V.m = m; V.view = orient(m); V.stage = startStage; V.rolling = false; V.open = true;
    $viewer.classList.add("on");
    renderViewer();
  } catch (e) {
    console.error(e);
    V.open = false; $viewer.classList.remove("on"); $viewer.innerHTML = "";
    if (S.G && (m.home_id === UID() || m.away_id === UID())) localStorage.setItem(`sm_seen_${S.G.game.id}`, String(m.id));
    toast("Impossible d'afficher le replay de ce match.", true);
  }
}
function closeViewer() {
  clearTimers(); V.open = false; $viewer.classList.remove("on"); $viewer.innerHTML = "";
  if (S.G && V.m && (V.m.home_id === UID() || V.m.away_id === UID())) {
    const key = `sm_seen_${S.G.game.id}`;
    localStorage.setItem(key, String(Math.max(+(localStorage.getItem(key) || 0), V.m.id)));
  }
  if (S.chId) loadGame(S.chId);
}
function clearTimers() { V.timers.forEach((t) => clearInterval(t) || clearTimeout(t)); V.timers = []; }
const DICE = ["", "⚀", "⚁", "⚂", "⚃", "⚄", "⚅"];
function gotoStage(n) {
  clearTimers(); V.stage = n; V.rolling = false;
  if (n >= 3 && n <= 7 && n % 2 === 1) {
    V.rolling = true;
    V.timers.push(setInterval(() => { V.faces = V.faces.map(() => 1 + Math.floor(Math.random() * 6)); const el = document.getElementById("dicezone"); if (el) el.innerHTML = diceHtml(V.faces[0], V.faces[1], V.faces[2], V.faces[3], true); }, 90));
    V.timers.push(setTimeout(() => { clearTimers(); V.rolling = false; renderViewer(); }, 1500));
  }
  renderViewer();
}
const diceHtml = (a, b, c, d, roll) => `<div class="vs"><div class="dice ${roll ? "roll" : ""}"><span>${DICE[a]}</span><span>${DICE[b]}</span></div><div class="dice ${roll ? "roll" : ""}"><span>${DICE[c]}</span><span>${DICE[d]}</span></div></div>`;

function viewerPitch(view, hlThird, showHl) {
  const side = (X, key) => {
    const S2 = view[key], lines = S2.lineup, mirror = key === "R", F = FORMS[S2.formation] || [4, 4, 2];
    const t = hlThird !== null ? view.thirds[hlThird] : null;
    const myLine = t ? (key === "L" ? t.lineL : t.lineR) : null;
    const gen = (line, i, n, p, isGhost) => {
      const xy = slotXY(line, i, n, VIEW_X, S2.formation), x = mirror ? 100 - xy.x : xy.x;
      const on = showHl && t && (line === myLine || (line === "gk" && myLine === "def"));
      const dimmed = showHl && t && !on;
      const cls = `tok ${on ? "hl" + (myLine === "def" ? " defl" : "") : ""} ${dimmed ? "dim" : ""}`;
      const card = isGhost ? pcard({ name: "Fantôme", position: LINE_POS[line], rating: 0, injured: 0 }, { size: "nano", ghost: true, jersey: "#6b7490" })
        : pcard({ ...p, owner_id: null, injured: 0 }, { size: "nano", eff: p.eff, jersey: view.color[key] });
      const pen = !isGhost && p.eff < p.rating ? `<span class="pen">−${p.rating - p.eff}</span>` : !isGhost && p.eff > p.rating ? `<span class="pen up">+${p.eff - p.rating}</span>` : "";
      const dr = view.drag === key && !isGhost && p, bo = view.boost && !isGhost && p;
      return `<div class="${cls}${dr ? " slot" : ""}${bo ? " boostable" : ""}" data-lk="${key}:${LK(line, i)}" style="left:${x}%;top:${xy.y}%" ${dr ? `draggable="true" data-pid="${p.id}" data-line="${line}" data-i="${i}"` : ""} ${bo ? `data-act="boost" data-pid="${p.id}" data-pname="${esc(p.name)}"` : ""}>${pen}${card}</div>`;
    };
    if (!lines) return [gen("gk", 0, 1, null, true), ...Array.from({ length: F[0] }, (_, i) => gen("def", i, F[0], null, true)), ...Array.from({ length: F[1] }, (_, i) => gen("mid", i, F[1], null, true)), ...Array.from({ length: F[2] }, (_, i) => gen("att", i, F[2], null, true))].join("");
    return [gen("gk", 0, 1, lines.gk), ...lines.def.map((p, i) => gen("def", i, lines.def.length, p)), ...lines.mid.map((p, i) => gen("mid", i, lines.mid.length, p)), ...lines.att.map((p, i) => gen("att", i, lines.att.length, p))].join("");
  };
  const lk = (key) => { const S2 = view[key], ln = S2.lineup; return ln ? linksSvg({ gk: ln.gk, def: ln.def, mid: ln.mid, att: ln.att }, S2.formation, VIEW_X, key === "R", key) : ""; };
  return `<div class="pitch">${pitchLines()}${lk("L")}${lk("R")}${side(VIEW_X, "L")}${side(VIEW_X, "R")}</div>`;
}

function renderViewer() {
  const v = V.view, st = V.stage, uidMine = (u) => u === UID();
  const stageThird = st >= 2 && st <= 7 ? Math.floor((st - 2) / 2) : null;
  const isResult = st >= 2 && st <= 7 && st % 2 === 1;
  // buts révélés
  let gl = 0, gr = 0;
  v.thirds.forEach((t, i) => { const rs = 3 + 2 * i; if (st > rs || (st === rs && !V.rolling)) { if (t.winner === "L") gl++; if (t.winner === "R") gr++; } });
  if (st >= 8) { gl = v.goalsL; gr = v.goalsR; }
  const nm = (side) => `${esc(side.name)}${side.sim ? "" : ""}`;
  const tcard = (S2, key) => `<div class="tm ${key === "R" ? "r" : ""}" style="border-color:${esc(v.color[key])}"><span class="dot" style="background:${esc(v.color[key])};width:18px;height:18px"></span><div><div class="nm">${nm(S2)}</div><div class="muted small">${esc(S2.formation)} · ${S2.sim ? "niveau fantôme" : "manager"}</div></div></div>`;

  let narr = "", panel = "";
  if (st === 0) {
    narr = `<div class="stp">Étape 1 / 9 · Coup d'envoi</div><h2>Les compositions sont dévoilées</h2><p>Les deux managers viennent de révéler leur formation et leurs 11 joueurs. Le chiffre sur chaque carte est la <b>note effective</b> du joueur (un joueur hors de son poste perd des points).</p>`;
    const pw = (S2) => `<table><tr><td>Puissance milieu</td><td class="n">${S2.power.mid}</td></tr><tr><td>Puissance attaque</td><td class="n">${S2.power.att}</td></tr><tr><td>Puissance défense</td><td class="n">${S2.power.def}</td></tr></table>`;
    panel = `<div class="vs"><div class="vsbox"><h3>${nm(v.L)}</h3>${pw(v.L)}</div><div class="vsbox"><h3>${nm(v.R)}</h3>${pw(v.R)}</div></div>
      <p class="muted small" style="margin-top:10px">La puissance d'une ligne est l'addition des notes de ses joueurs (la défense compte aussi ton gardien).</p>`;
  } else if (st === 1) {
    narr = `<div class="stp">Étape 2 / 9 · Tactiques et Game Changer</div><h2>Tactiques et cartes Game Changer dévoilées</h2><p>Chaque manager avait choisi sa tactique en secret, et une carte Game Changer a été tirée au hasard pour chacun. Ces bonus et malus s'ajoutent aux trois confrontations.</p>`;
    const box = (S2) => { const t = TACTICS[S2.tactic]; return `<div class="vsbox flip"><h3>${nm(S2)}</h3><p><span style="font-size:26px">${t.ico}</span> <b>${t.name}</b><br><span class="muted small">${t.fx}</span></p>
      <p>${(S2.staff || []).length ? `🧢 ${S2.staff.map((c) => `<b>${esc(c.name)}</b> <span class="muted small">(${esc(c.role)} : ${esc(c.text)})</span>`).join("<br>🧢 ")}` : `<span class="muted small">Aucune carte Staff</span>`}</p>
      <p>${S2.card ? `🎴 <b>${esc(S2.card.name)}</b><br><span class="muted small">${Object.entries(S2.card.mods).map(([k, x]) => `${sign(x)} ${LINE_NAME[k]}`).join(", ") || "aucun effet"}</span>` : `<span class="muted">Pas de carte (équipe fantôme)</span>`}</p></div>`; };
    panel = `<div class="vs">${box(v.L)}${box(v.R)}</div>`;
  } else if (st >= 2 && st <= 7) {
    const t = v.thirds[stageThird], label = t.att === null ? "Milieu contre milieu" : `Attaque de ${esc(t.att === "L" ? v.L.name : v.R.name)} contre défense de ${esc(t.att === "L" ? v.R.name : v.L.name)}`;
    const why = t.att === null ? "Les deux milieux se disputent le ballon. La tactique « Contrôle » et la carte « Tribune en feu » y comptent beaucoup." : "Une équipe attaque, l'autre défend. Ce sont l'attaque (notes des attaquants) contre la défense (défenseurs + gardien). Un but est marqué si l'attaquant l'emporte… ou si le défenseur contre-attaque en gagnant : chaque confrontation gagnée donne un but à son vainqueur.";
    narr = `<div class="stp">Étape ${st + 1} / 9 · Confrontation ${stageThird + 1} sur 3</div><h2>${label}</h2><p>${why}</p><p class="muted small">Chaque camp additionne : <b>puissance de la ligne + bonus de tactique + bonus de Game Changer + 2 dés</b>. Le plus haut total gagne la confrontation et marque un but (égalité : pas de but).</p>`;
    const rows = (x, S2, line) => `<table class="calc"><tr><td>Puissance ${LINE_NAME[line]}</td><td class="n">${x.power}</td></tr>
      <tr><td>Tactique ${TACTICS[S2.tactic].ico}</td><td class="n">${sign(x.tactic)}</td></tr><tr><td>Game Changer 🎴</td><td class="n">${sign(x.card)}</td></tr>${x.staff ? `<tr><td>Staff 🧢</td><td class="n">${sign(x.staff)}</td></tr>` : ""}
      <tr><td>2 dés 🎲${x.reroll ? ` <span class="small muted">(relancés, avant : ${x.reroll.old})</span>` : ""}</td><td class="n">${isResult && !V.rolling ? x.roll : "?"}</td></tr><tr class="tot"><td>TOTAL</td><td class="n">${isResult && !V.rolling ? x.total : "…"}</td></tr></table>`;
    const done = isResult && !V.rolling;
    const dd = (x) => x.dice || [Math.ceil(x.roll / 2), Math.floor(x.roll / 2)];
    const [dl, dr] = [dd(t.l), dd(t.r)];
    const dz = isResult ? (V.rolling ? diceHtml(...V.faces, true) : diceHtml(dl[0], dl[1], dr[0], dr[1], false)) : `<div class="vs"><div class="dice"><span style="opacity:.3">⚀</span><span style="opacity:.3">⚀</span></div><div class="dice"><span style="opacity:.3">⚀</span><span style="opacity:.3">⚀</span></div></div>`;
    panel = `<div class="vs"><div class="vsbox ${done && t.winner === "L" ? "win" : ""}"><h3>${nm(v.L)}</h3>${rows(t.l, v.L, t.lineL)}</div><div class="vsbox ${done && t.winner === "R" ? "win" : ""}"><h3>${nm(v.R)}</h3>${rows(t.r, v.R, t.lineR)}</div></div>
      <div id="dicezone">${dz}</div>
      ${done ? `<h2 class="center flip" style="margin:6px 0">${t.winner ? `⚽ BUT pour ${esc(t.winner === "L" ? v.L.name : v.R.name)} !` : "🤝 Égalité : pas de but"}</h2>` : ""}`;
  } else {
    const myPts = uidMine(v.L.uid) || !v.R.uid ? v.L.points : v.L.points;
    const res = v.goalsL > v.goalsR ? "🏆 Victoire !" : v.goalsL < v.goalsR ? "😞 Défaite" : "🤝 Match nul";
    narr = `<div class="stp">Étape 9 / 9 · Coup de sifflet final</div><h2>${res}</h2><p>Score final : <b>${esc(v.L.name)} ${v.goalsL} – ${v.goalsR} ${esc(v.R.name)}</b>. Tu gagnes <b>${myPts} point(s)</b> au classement de la saison.</p>`;
    const inj = (S2) => S2.injury ? `<div class="bad">🩹 ${esc(S2.injury.name)} (${esc(S2.name)}) est blessé pour ${S2.injury.duration} match(s).</div>` : "";
    const others = S.G.ma.filter((x) => x.season === V.m.season && x.round === V.m.round && x.id !== V.m.id);
    panel = `<table class="calc">${v.thirds.map((t, i) => `<tr><td>${["Milieu", "Confrontation 2", "Confrontation 3"][i]}</td><td>${t.l.total} – ${t.r.total}</td><td class="right">${t.winner ? "⚽ " + esc(t.winner === "L" ? v.L.name : v.R.name) : "égalité"}</td></tr>`).join("")}</table>
      ${inj(v.L)}${inj(v.R)}
      ${others.length ? `<h3 style="margin-top:14px">Autres matchs de la journée</h3>${others.map((x) => `<div>${esc(clubName(x.home_id))} <b>${x.goals_home} – ${x.goals_away}</b> ${esc(clubName(x.away_id, true))}</div>`).join("")}` : ""}`;
  }

  const labelNext = st === 8 ? "Continuer ➜" : st >= 2 && st <= 6 && st % 2 === 0 ? "🎲 Lancer les dés" : "Suivant ➜";
  $viewer.innerHTML = `<div class="mv">
    <div class="row sp" style="margin-bottom:8px"><b>⚽ Journée ${V.m.round} · Saison ${V.m.season}</b><button class="ghost" data-act="vclose">✕ ${st === 8 ? "Fermer" : "Quitter le replay"}</button></div>
    <div class="score">${tcard(v.L, "L")}<div class="big">${st >= 2 ? `<span class="goal" key="${gl}-${gr}">${gl} – ${gr}</span>` : "– : –"}</div>${tcard(v.R, "R")}</div>
    <div class="stage"><div>${viewerPitch(v, stageThird, st >= 2 && st <= 7)}</div>
      <div><div class="narr">${narr}</div><div class="card">${panel}</div></div></div>
    <div class="mvfoot"><span class="muted">Chaque étape explique ce qui se passe. Prends ton temps !</span>
      <div class="row">${st < 8 ? `<button class="ghost" data-act="vskip">⏭ Passer au score final</button>` : ""}<button class="ok" data-act="vnext" ${V.rolling ? "disabled" : ""}>${labelNext}</button></div></div></div>`;
}

// ======================================================================
//  Actions
// ======================================================================
const val = (id) => document.getElementById(id)?.value ?? "";
function setSlot(line, i, id) { if (line === "gk") S.ui.lineup.gk = id; else S.ui.lineup[line][i] = id; }
const getSlot = (line, i) => (line === "gk" ? S.ui.lineup.gk : S.ui.lineup[line][i]);
function place(id, line, i) {
  const L = S.ui.lineup;
  let from = null;
  for (const [l, arr] of [["gk", [L.gk]], ["def", L.def], ["mid", L.mid], ["att", L.att]]) arr.forEach((x, j) => { if (x === id) from = { l, j }; });
  const prev = getSlot(line, i);
  setSlot(line, i, id);
  if (from && !(from.l === line && from.j === i)) setSlot(from.l, from.j, prev ?? null);
  S.ui.selSlot = null; S.ui.selCard = null;
}
const DQ = { seen: {}, queue: [], busy: false };
async function playDiceEvents() {
  const G = S.G; if (!G) return;
  const id = G.game.id, L = G.game.state?.diceLog || [], max = L.length ? L[L.length - 1].n : 0;
  if (DQ.seen[id] === undefined) { DQ.seen[id] = max; await playGoals(); return; }
  const all = L.filter((e) => e.n > DQ.seen[id] && (!e.to || e.to.includes(UID())));
  // Retours de prêt et progression du centre de formation (fin de saison) : on attend que le résumé du dernier match soit fermé (au moment du bilan)
  const isLoan = (e) => e.card && /prêt|centre de formation/i.test(e.title || "");
  const hold = !!V.open || freshMatches().length > 0;
  DQ.held ??= [];
  let todo;
  if (hold) { DQ.held.push(...all.filter(isLoan)); todo = all.filter((e) => !isLoan(e)); } else todo = [...DQ.held.splice(0), ...all];
  DQ.seen[id] = Math.max(DQ.seen[id], max);
  DQ.queue.push(...todo);
  if (DQ.busy) return DQ.p;
  DQ.busy = true;
  let done; DQ.p = new Promise((r) => (done = r));
  try { await retireIntro(); for (;;) { while (DQ.queue.length) { const e = DQ.queue.shift(); if (e.varfx) await showVar(e.varfx); else if (e.card) { if (e.card.after !== e.card.before) await showTrain(e.card); } else if (e.notice) { const bc = e.notice.text.startsWith("🎯") ? boostCard(e.notice.text) : null; if (bc) await showTrain(bc); else await showNotice(e.notice.text); } else await showDice(e.groups, e.title, e.hand ? 1500 : 1100, !!e.hand); } await playGoals(); if (!DQ.queue.length) break; } } finally { DQ.busy = false; done(); }
}

// Début de saison (à partir de la saison 3, mode Retraités actif) : explication affichée avant l'animation d'arrivée des retraités
async function retireIntro() {
  const G = S.G; if (!G) return;
  const { game } = G, key = `fmut_retintro_${game.id}_${game.season}`;
  if (game.phase !== "training" || (game.season || 1) < 3 || game.settings?.retirees === false) return;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch {}
  const mineRet = (G.pl || []).filter((p) => p.owner_id === UID() && p.retiring);
  await new Promise((resolve) => {
    clearFx();
    const el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid askfx retfx";
    el.innerHTML = `<div class="dbox ntc" style="cursor:default;text-align:left;max-width:460px"><h2 style="margin:0 0 8px;text-align:center">👴 Les retraités arrivent !</h2>
      <div class="ntcb" style="font-size:14px;line-height:1.45">
        <p style="margin:0 0 8px">Depuis la saison 3, chaque manager peut voir <b>0, 1 ou 2</b> de ses joueurs (note &gt; 6) jouer <b>leur dernière saison</b>.</p>
        <p style="margin:0 0 4px">🔥 <b>+2 à la note</b> pendant toute la saison (badge 👴 et contour gris sur la carte).</p>
        <p style="margin:0 0 4px">🚫 Ils sont <b>invendables, non échangeables et non prêtables</b>.</p>
        <p style="margin:0 0 4px">🎓 En fin de saison, ils <b>prennent leur retraite</b> : ils quittent ton club et leur carte revient en jeu sous le nom « NOM JR » (note ÷ 3), accessible uniquement par le centre de formation.</p>
        <p style="margin:8px 0 0;text-align:center"><b>${mineRet.length ? "Tu vas découvrir tes retraités de la saison…" : "Aucun de tes joueurs ne part à la retraite cette saison."}</b></p></div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="ok" data-y="1">${mineRet.length ? "Voir mes retraités" : "Compris"}</button></div></div>`;
    document.body.appendChild(el);
    el.addEventListener("click", (e) => { if (e.target.closest("button")) { el.remove(); resolve(); } });
  });
}
function showVar(v) {
  return new Promise((resolve) => {
    clearFx();
    const el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid varfx";
    el.innerHTML = `<div class="dbox"><div class="vartv"><div class="vscreen"><span class="vtag">VAR</span><div class="vref">🧑‍⚖️</div><div class="vwhistle">📣</div></div><div class="vstand"></div></div><div class="vbut">${esc(v.text)}</div><div class="gwho">${esc(v.who)}</div></div>`;
    document.body.appendChild(el);
    let done = false;
    const close = () => { if (done) return; done = true; el.classList.add("out"); setTimeout(() => { el.remove(); resolve(); }, 250); };
    setTimeout(close, 3800);
    el.addEventListener("click", close);
  });
}
function showGoal(scorer, nmA, nmB, ga, gb) {
  return new Promise((resolve) => {
    clearFx();
    const el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid goalfx";
    el.innerHTML = `<div class="dbox"><div class="goalscene"><div class="gnet"></div><div class="gpost l"></div><div class="gpost r"></div><div class="gbar"></div><div class="gball">⚽</div></div><div class="gbut">BUT !</div><div class="gwho">${esc(scorer)}</div><div class="gscore"><span>${esc(nmA)}</span> <b>${ga}</b> – <b>${gb}</b> <span>${esc(nmB)}</span></div></div>`;
    document.body.appendChild(el);
    let done = false;
    const close = () => { if (done) return; done = true; el.classList.add("out"); setTimeout(() => { el.remove(); resolve(); }, 250); };
    setTimeout(close, 3600);
    el.addEventListener("click", close);
  });
}
// Réponse à une demande d'information : vente, prêts (simple / option / obligation) ou invendable
function askInfoAnswer(p, club) {
  return new Promise((resolve) => {
    document.querySelectorAll("#dicefx.askfx").forEach((x) => x.remove());
    const v = pvF(p), el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid askfx";
    const row = (k, label, def) => `<label class="row" style="gap:8px;justify-content:flex-start;margin:6px 0"><input type="checkbox" data-k="${k}"> <span style="min-width:150px;text-align:left">${label}</span>${def == null ? "" : `<input type="number" min="1" step="0.5" data-p="${k}" value="${def}" style="width:90px"> <span>M€</span>`}</label>`;
    el.innerHTML = `<div class="dbox ntc" style="cursor:default;text-align:left"><div class="ntcb" style="text-align:center">${esc(club)} demande ce qu'il peut faire pour <b>${esc(p.name)}</b> (${p.position}, note ${p.rating}, estimé ${M(v)} M€). Ta réponse n'engage à rien.</div>
      <div style="margin-top:10px">${row("sale", "Vente à", Math.round(v * 1.2))}${row("none", "Prêt simple", null)}${row("option", "Prêt + option d'achat à", Math.round(v * 1.3))}${row("oblig", "Prêt + obligation d'achat à", Math.round(v * 1.15))}${row("unsellable", "🚫 Invendable", null)}</div>
      <div class="row" style="justify-content:center;margin-top:12px"><button data-y="0">Annuler</button><button class="ok" data-y="1">Répondre</button></div></div>`;
    document.body.appendChild(el);
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.y === "0") { el.remove(); return resolve(null); }
      const on = (k) => !!el.querySelector(`[data-k="${k}"]`)?.checked, num = (k) => +el.querySelector(`[data-p="${k}"]`)?.value || 0;
      const a = on("unsellable") ? { unsellable: true } : { sale: on("sale") ? num("sale") : null, none: on("none"), option: on("option") ? num("option") : null, oblig: on("oblig") ? num("oblig") : null };
      if (!a.unsellable && a.sale == null && !a.none && a.option == null && a.oblig == null) return toast("Coche au moins une réponse (ou « Invendable »).", true);
      el.remove(); resolve(a);
    });
  });
}
function askAmount(text, def, yes = "Envoyer") {
  return new Promise((resolve) => {
    document.querySelectorAll("#dicefx.askfx").forEach((x) => x.remove());
    const el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid askfx";
    el.innerHTML = `<div class="dbox ntc" style="cursor:default"><div class="ntcb">${esc(text)}</div><div class="row" style="justify-content:center;margin-top:12px"><input id="askamt" type="number" min="0" step="0.5" value="${esc(def)}" style="width:110px;text-align:center"> <span>M€</span></div><div class="row" style="justify-content:center;gap:10px;margin-top:18px"><button class="ok" data-y="1">${esc(yes)}</button><button class="ghost" data-y="0">Annuler</button></div></div>`;
    document.body.appendChild(el);
    const inp = el.querySelector("#askamt"); inp.focus(); inp.select();
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { el.remove(); resolve(+inp.value || 0); } });
    el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const v = +inp.value || 0; el.remove(); resolve(b.dataset.y === "1" ? v : null); });
  });
}
function askConfirm(text, yes = "Confirmer") {
  return new Promise((resolve) => {
    document.querySelectorAll("#dicefx.askfx").forEach((x) => x.remove());
    const el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid askfx";
    el.innerHTML = `<div class="dbox ntc" style="cursor:default"><div class="ntcb">${esc(text)}</div><div class="row" style="justify-content:center;gap:10px;margin-top:18px"><button class="ok" data-y="1">${esc(yes)}</button><button class="ghost" data-y="0">Annuler</button></div></div>`;
    document.body.appendChild(el);
    el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; el.remove(); resolve(b.dataset.y === "1"); });
  });
}
const BS = new Set();
function boostCard(text) {
  const bo = S.G?.game?.state?.live?.boosts || {};
  const k = Object.keys(bo).find((u) => !BS.has(S.G.game.round + u + bo[u].pid) && text.includes((S.G.pl.find((p) => p.id === bo[u].pid) || {}).name || "\u0000"));
  if (!k) return null;
  BS.add(S.G.game.round + k + bo[k].pid);
  const p = S.G.pl.find((x) => x.id === bo[k].pid);
  return { title: "🎯 Coup de pouce", name: p.name, position: p.position, before: p.rating, after: p.rating + 1, fxText: "▲ +1 ce match", note: text.replace(/^🎯\s*/, "") };
}
function showNotice(text) {
  return new Promise((resolve) => {
    clearFx();
    const el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid";
    el.innerHTML = `<div class="dbox ntc"><div class="ntcb">${esc(text)}</div><div class="dhint muted small">Clique pour continuer</div></div>`;
    document.body.appendChild(el);
    let done = false;
    const close = () => { if (done) return; done = true; el.classList.add("out"); setTimeout(() => { el.remove(); resolve(); }, 250); };
    setTimeout(close, 7000);
    el.addEventListener("click", close);
  });
}
function showTrain(c) {
  return new Promise((resolve) => {
    clearFx();
    const el = document.createElement("div");
    el.id = "dicefx"; el.className = "solid";
    const real = (S.G?.pl || []).find((x) => x.name === c.name), mk = (r) => pcard({ id: real?.id, name: c.name, position: c.position, rating: r, owner_id: UID(), injured: 0, country_code: real?.country_code, club: real?.club, ratings: real?.ratings }, { full: true });
    const up = c.after > c.before, down = c.after < c.before, d = c.after - c.before;
    el.innerHTML = `<div class="dbox"><div class="dtitle">${c.title || "🏋️ Entraînement"}</div><div class="trainwrap"><div class="trainc">${mk(c.before)}</div><div class="trainfx"></div></div><div class="trainres"></div><div class="dhint muted small">Clique pour continuer</div></div>`;
    document.body.appendChild(el);
    const box = el.querySelector(".trainc"), fx = el.querySelector(".trainfx"), res = el.querySelector(".trainres");
    let done = false;
    const close = () => { if (done) return; done = true; el.classList.add("out"); setTimeout(() => { el.remove(); resolve(); }, 250); };
    setTimeout(() => {
      box.innerHTML = mk(c.after);
      box.classList.add(up ? "up" : down ? "down" : "same");
      fx.textContent = c.fxText || (up ? `▲ +${d}` : down ? `▼ ${d}` : "= Aucun progrès");
      fx.className = "trainfx show " + (up ? "up" : down ? "down" : "same");
      if (c.note) res.innerHTML = esc(c.note); else res.innerHTML = `${esc(c.name)} : note <b>${c.before}</b> → <b>${c.after}</b><br><span class="paid">−${c.paid} M€</span> <span class="muted">${c.worked ? "(entraînement facturé à 100 %)" : `(entraînement raté : facturé à 50 % de ${c.full} M€)`}</span>`;
    }, 900);
    setTimeout(close, 5200);
    el.addEventListener("click", () => { if (box.classList.contains("up") || box.classList.contains("down") || box.classList.contains("same")) close(); });
  });
}
function showDice(groups, title, hold = 1800, hand = false) {
  return new Promise((resolve) => {
    clearFx();
    const el = document.createElement("div");
    el.id = "dicefx";
    el.innerHTML = `<div class="dbox">${hand ? `<div class="handfx">✊</div>` : ""}<div class="dtitle">${esc(title || "🎲")}</div><div class="dgrps">${groups.map((g) => `<div class="dgrp"><div class="dlbl">${esc(g.label)}</div><div class="drow">${g.dice.map((d) => `<div class="die f${d.f} roll" data-f="${d.f}" data-v="${d.v}"><b>?</b></div>`).join("")}</div><div class="dsum"></div></div>`).join("")}</div><div class="dhint muted small">Clique pour continuer</div></div>`;
    if (hand) el.classList.add("solid");
    document.body.appendChild(el);
    const dice = [...el.querySelectorAll(".die")];
    const tick = setInterval(() => dice.forEach((d) => { d.firstChild.textContent = 1 + Math.floor(Math.random() * +d.dataset.f); }), 70);
    let done = false;
    const close = () => { if (done) return; done = true; clearInterval(tick); el.classList.add("out"); setTimeout(() => { el.remove(); resolve(); }, 250); };
    setTimeout(() => {
      clearInterval(tick);
      dice.forEach((d) => { d.classList.remove("roll"); d.classList.add("land"); d.firstChild.textContent = d.dataset.v; });
      const hd = el.querySelector(".handfx"); if (hd) { hd.textContent = "🖐️"; hd.classList.add("open"); }
      el.querySelectorAll(".dgrp").forEach((g) => { g.classList.add("shown"); const ds = [...g.querySelectorAll(".die")]; if (ds.length === 2) g.querySelector(".dsum").textContent = "= " + ds.reduce((a, d) => a + +d.dataset.v, 0); });
    }, 1300);
    setTimeout(close, 1300 + hold + groups.length * 250);
    el.addEventListener("click", () => { if (el.querySelector(".roll")) return; close(); });
  });
}

const A = {
  login: () => run(async () => { const { error } = await sb.auth.signInWithPassword({ email: val("email").trim(), password: val("password") }); if (error) throw new Error(error.message); }),
  signup: () => run(async () => {
    const email = val("email").trim(), password = val("password"), pseudo = val("pseudo").trim();
    if (!PSEUDO_RE.test(pseudo)) throw new Error("Pseudo invalide : 3 à 20 caractères (lettres, chiffres, _ . -), sans espace.");
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) throw new Error(error.message);
    if (!data.session) { const r = await sb.auth.signInWithPassword({ email, password }); if (r.error) throw new Error("Compte créé. Vérifie ta boîte mail pour confirmer l'adresse, puis connecte-toi."); }
    try { await api({ action: "set_pseudo", pseudo }); S.pseudo = pseudo; render(); } catch (e) { S.pseudo = ""; render(); toast(e.message, true); }
  }),
  savepseudo: () => run(async () => {
    const pseudo = val("ps-in").trim();
    if (!PSEUDO_RE.test(pseudo)) throw new Error("Pseudo invalide : 3 à 20 caractères (lettres, chiffres, _ . -), sans espace.");
    await api({ action: "set_pseudo", pseudo }); S.pseudo = pseudo; render();
  }),
  jpclose: () => { S.view.jp = null; render(); },
  jpgo: () => run(async () => {
    const jp = S.view.jp; if (!jp) return;
    const r = await api({ action: "join_game", code: jp.code, clubName: val("jp-club") });
    S.view.jp = null; location.hash = "#/game/" + r.gameId; render();
  }),
  hlopen: () => hlOpen(),
  hfilter: (el) => { S.homeFilter = el.dataset.k; render(); },
  adminopen: () => { S.view.set = false; S.view.admin = true; S.admin ||= { pw: "", ok: false, tab: "users", users: null, err: "", busy: false }; render(); },
  adminclose: () => { S.view.admin = false; if (S.admin) { S.admin.pw = ""; S.admin.ok = false; S.admin.users = null; } render(); },
  adminlogin: () => { const A = S.admin; A.pw = document.getElementById("admin-pw")?.value || ""; A.busy = true; A.err = ""; render(); adminLoad(); },
  adminrefresh: () => { S.admin.users = null; render(); adminLoad(); },
  tutoreset: (el) => { const b = el.closest(".tutoed"); b.querySelector(".te-t").value = b.dataset.dt; b.querySelector(".te-b").value = b.dataset.db; },
  tutosave: async () => {
    const A = S.admin;
    const items = [...document.querySelectorAll(".tutoed")].map((b) => { const t = b.querySelector(".te-t").value.trim(), x = b.querySelector(".te-b").value.trim(); return t === b.dataset.dt && x === b.dataset.db.trim() ? { k: b.dataset.k, title: "", body: "" } : { k: b.dataset.k, title: t, body: x }; });
    A.busy = true; A.msg = null; render();
    const { error } = await sb.rpc("supermanager_tuto_save", { p: A.pw, items });
    if (error) A.msg = { bad: true, t: error.message }; else { await tutoLoadTexts(); A.msg = { t: "✓ Enregistré" }; }
    A.busy = false; render();
  },
  admintab: (el) => { S.admin.tab = el.dataset.k; render(); },
  setopen: () => { S.view.set = true; render(); },
  setclose: () => { S.view.set = false; render(); },
  setrules: () => { S.view.set = false; if (S.G && /^#\/game\//.test(location.hash)) S.view.popup = "rules"; else S.view.lpr = true; render(); },
  logout: async () => { S.view.set = false; try { await sb.auth.signOut(); } catch {} S.session = null; S.pseudo = undefined; S.G = null; S.chId = null; location.hash = "#/"; route(); },
  create: () => run(async () => {
    const r = await api({ action: "create_game", clubName: val("c-club"), settings: { roomName: val("c-room").trim(), visibility: val("c-vis"), password: val("c-pw"), startAt: val("c-vis") === "public" && val("c-start") ? new Date(val("c-start")).getTime() : null, maxPlayers: +val("c-max"), startBudget: +val("c-budget"), targetGloire: +val("c-target"), academy: document.getElementById("c-acad")?.checked !== false, retirees: document.getElementById("c-ret")?.checked !== false, realPlayers: val("c-real") === "1", championships: val("c-real") === "1" ? [...document.querySelectorAll("#c-champ input:checked")].map((i) => i.value) : [] } });
    location.hash = "#/game/" + r.gameId;
  }),
  solocreate: () => run(async () => {
    const real = val("s-real") === "1";
    const r = await api({ action: "create_game", clubName: val("s-club"), settings: { solo: true, ai: val("s-ai"), startBudget: +val("s-budget"), targetGloire: +val("s-target"), academy: document.getElementById("s-acad")?.checked !== false, retirees: document.getElementById("s-ret")?.checked !== false, realPlayers: real, championships: real ? [...document.querySelectorAll("#s-champ input:checked")].map((i) => i.value) : [] } });
    if (document.getElementById("s-tuto")?.checked) tutoEnable(r.gameId);
    location.hash = "#/game/" + r.gameId;
  }),
  tutorestart: () => { const g = S.G?.game; if (!g) return; S.view.set = false; tutoRestart(g.id); render(); },
  refreshrooms: () => loadRooms(),
  joinpub: (el) => { S.view.jp = { code: el.dataset.code, name: el.dataset.name || "" }; render(); },
  copylink: () => { const u = inviteLink(); (navigator.clipboard?.writeText(u) || Promise.reject()).then(() => toast("Lien d'invitation copié ✓"), () => prompt(tr("Copie ce lien :"), u)); },
  sharelink: () => { const u = inviteLink(); if (navigator.share) navigator.share({ title: "Football Manager Ultimate Team (FMUT)", text: "Rejoins mon salon Football Manager Ultimate Team (FMUT) !", url: u }).catch(() => {}); else A.copylink(); },
  join: () => run(async () => { const r = await api({ action: "join_game", code: val("j-code"), password: val("j-pw"), clubName: val("j-club") }); location.hash = "#/game/" + r.gameId; }),
  archgame: (el) => run(async () => {
    if (!(await askConfirm(`Archiver la partie ${el.dataset.code} ? Plus personne ne pourra y jouer et l'animation de fin de partie se débloque pour tous les managers. Tu pourras la réactiver depuis la partie.`, "Archiver"))) return;
    await api({ action: "game_archive", gameId: el.dataset.id });
    toast("Partie archivée.");
    await route();
  }),
  reactgame: (el) => run(async () => {
    if (!(await askConfirm("Réactiver la partie ? Elle reprendra là où elle s'était arrêtée.", "Réactiver"))) return;
    await api({ action: "game_reactivate", gameId: el.dataset.id });
    toast("Partie réactivée.");
    await loadGame(el.dataset.id);
  }),
  delgame: (el) => run(async () => {
    if (!confirm(tr(`Supprimer définitivement la partie ${el.dataset.code} ? Les clubs, joueurs, matchs et le journal seront effacés pour tous les managers. Cette action est irréversible.`))) return;
    const { data, error } = await sb.from("supermanager_games").delete().eq("id", el.dataset.id).select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error("Suppression refusée : seul le créateur de la partie peut la supprimer.");
    if (S.G?.game.id === el.dataset.id) { unsubscribe(); S.G = null; }
    toast("Partie supprimée.");
    location.hash = "#/";
    await route();
  }),
  dlpick: (el) => run(async () => { await api({ action: "mercato_pick", gameId: S.G.game.id, position: el.dataset.pos }); await loadGame(S.G.game.id); }),
  mpass: () => run(async () => {
    const c = S.G.game.state.mercato?.cur, ps = new Set(c?.pass || []); ps.add(UID());
    // Dernier à passer : l'enchère se termine aussitôt, plus aucune offre possible pour ce joueur
    if (c && S.G.gps.every((x) => x.user_id === c.leader || ps.has(x.user_id)) && !(await askConfirm("Tous les autres managers ont déjà passé : si tu passes aussi, l'enchère se termine tout de suite et plus personne ne pourra enchérir sur ce joueur.", "Passer quand même"))) return;
    try { await api({ action: "mercato_pass", gameId: S.G.game.id }); } finally { await loadGame(S.G.game.id); }
  }),
  mbid: () => run(async () => { const v = +val("bid"); S.ui.bid = v; try { await api({ action: "mercato_bid", gameId: S.G.game.id, amount: v }); } finally { await loadGame(S.G.game.id); } }),
  mquick: (el) => { { const c = S.G.game.state.mercato?.cur; S.ui.bid = (c?.leader ? c.bid : Math.ceil(value(c?.rating))) + +el.dataset.n; } run(async () => { await api({ action: "mercato_bid", gameId: S.G.game.id, amount: S.ui.bid }); await loadGame(S.G.game.id); }); },
  scoutdraw: (el) => run(async () => { await api({ action: "scout_draw", gameId: S.G.game.id, position: el.dataset.pos }); await loadGame(S.G.game.id); }),
  start: () => run(async () => { await api({ action: "start_game", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  leave: () => run(async () => { await api({ action: "leave_lobby", gameId: S.G.game.id }); location.hash = "#/"; }),
  openform: () => {
    const ph = S.G.game.phase;
    if (liveMine()) return toast("Ton match est en cours : gère ta formation depuis l'écran du match.");
    if (!S.ui.lineup) initLineupLocal();
    if (isMobile()) { S.view.popup = null; S.view.tab = "form"; render(); window.scrollTo(0, 0); return; }
    S.view.popup = "formation"; render();
  },
  popup: (el) => { S.view.popup = el.dataset.p; render(); },
  guidepop: () => { S.view.popup = "guide"; render(); },
  stepspop: () => { S.view.popup = "steps"; render(); },
  statpop: () => { S.view.popup = "stat"; render(); },
  budpop: () => { S.view.popup = "bud"; render(); },
  popclose: () => { S.view.popup = null; render(); },
  noop: () => {},
  tab: (el) => { S.view.tab = el.dataset.tab; render(); },
  htab: (el) => { S.view.ht = el.dataset.k; document.querySelectorAll(".homebox .tabs button").forEach((b) => b.classList.toggle("on", b === el)); document.querySelectorAll(".homebox .hpanel").forEach((x) => x.classList.toggle("off", x.dataset.hp !== el.dataset.k)); },
  filter: (el) => { S.view.filter = el.dataset.f; render(); },
  pickcolor: (el) => run(async () => { await api({ action: "pick_color", gameId: S.G.game.id, key: el.dataset.k }); await loadGame(S.G.game.id); }),
  roll: () => run(async () => { await api({ action: "roll_order", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  watchpair: (el) => { S.view.watch = +el.dataset.k; V.liveCache = ""; renderLive(); },
  minidone: () => run(async () => { await api({ action: "mini_done", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  mmtab: (el) => { miniSync(); mini().mt = el.dataset.t; render(); const b = document.querySelector(".minipop .popbody"); if (b) b.scrollTop = 0; },
  motab: (el) => { miniSync(); mini().otab = el.dataset.tab; render(); },
  minibuyfree: (el) => run(async () => { await api({ action: "mini_buy_free", gameId: S.G.game.id, id: el.dataset.id }); toast("Joueur recruté ✓"); await loadGame(S.G.game.id); }),
  minisell: () => { const u = mini(); if ([...u.give].some((id) => S.G.pl.find((p) => p.id === id)?.retiring)) return toast("Un joueur retraité est invendable en vente rapide.", true); if (u.give.size) { S.view.cfm = { pids: [...u.give], clear: true }; render(); } },
  dlsell: (el) => { if (S.G.pl.find((x) => x.id === el.dataset.id)?.retiring) return toast("Un joueur retraité ne peut en aucun cas être vendu.", true); if (S.G.pl.find((x) => x.id === el.dataset.id)) { S.view.cfm = { pids: [el.dataset.id] }; render(); } },
  cfmno: () => { S.view.cfm = null; render(); },
  cfmok: () => run(async () => { const c = S.view.cfm, gid = S.G.game.id; if (!c) return; const tot = c.pids.reduce((t, id) => { const q = S.G.pl.find((p) => p.id === id); return t + (q ? pvF(q) : 0) / 2; }, 0); S.view.cfm = null; await api({ action: "mini_sell", gameId: gid, pids: c.pids }); if (c.clear) mini().give.clear(); toast(`Vente effectuée : +${M(tot)} M€ ✓`); await loadGame(gid); }),
  mclear: () => { const u = mini(); u.give.clear(); u.want.clear(); render(); },
  infoask: () => run(async () => {
    miniSync(); const u = mini(), gid = S.G.game.id, w = [...u.want], view = u.view || S.G.gps.find((x) => x.user_id !== UID())?.user_id;
    if (!w.length || !view) return;
    await api({ action: "info_ask", gameId: gid, to: view, pids: w }); u.want.clear(); u.otab = "out"; toast("Demande d'information envoyée ✓"); await loadGame(gid);
  }),
  infoanswer: async (el) => {
    const r = (S.G.game.state?.infoReqs || []).find((x) => x.id === el.dataset.id), p = r && S.G.pl.find((x) => x.id === r.pid); if (!r || !p) return;
    const a = await askInfoAnswer(p, clubName(r.from)); if (!a) return;
    run(async () => { await api({ action: "info_answer", gameId: S.G.game.id, id: r.id, ...a }); await loadGame(S.G.game.id); });
  },
  infodismiss: (el) => run(async () => { await api({ action: "info_dismiss", gameId: S.G.game.id, id: el.dataset.id }); await loadGame(S.G.game.id); }),
  acadtoggle: (el) => { academyMove(el.dataset.id, "any"); },
  acadsell: (el) => { const p = S.G.pl.find((x) => x.id === el.dataset.id); if (!p) return; const pl = ACAD_UI[me().lvl_academy || 0].places[p.academy_slot ?? 0] || ACAD_UI[0].places[0], price = M(pvF(p) * pl.r / 100);
    askConfirm(`Revendre ${p.name} (note ${p.rating}) du centre pour ${price} M€ ?`, "Revendre").then((ok) => { if (!ok) return; run(async () => { await api({ action: "acad_sell", gameId: S.G.game.id, pid: p.id }); S.ui.acad = null; toast(`${p.name} revendu : +${price} M€ ✓`); await loadGame(S.G.game.id); }); }); },
  msend2: () => run(async () => {
    miniSync(); const u = mini(), gid = S.G.game.id, g = [...u.give], w = [...u.want], price = +u.price || 0, view = u.view || S.G.gps.find((x) => x.user_id !== UID())?.user_id;
    if (g.length && w.length) await api({ action: "mini_offer", gameId: gid, to: view, give: { pids: g, money: +u.gm || 0 }, want: { pids: w, money: +u.wm || 0 } });
    else if (u.type === "buy") await api({ action: "mini_offer", gameId: gid, to: g.length ? u.to || null : view, give: g.length ? { pids: g, money: 0 } : { pids: [], money: price }, want: g.length ? { pids: [], money: price } : { pids: w, money: 0 } });
    else await api({ action: "loan_request", gameId: gid, pid: (g[0] || w[0]), kind: u.type, price, dir: g.length ? "lend" : "borrow", to: g.length ? u.to || null : null });
    u.give.clear(); u.want.clear(); u.price = ""; u.gm = ""; u.wm = ""; toast("Offre envoyée ✓"); await loadGame(gid);
  }),
  mview: (el) => { miniSync(); const u = mini(); u.view = el.dataset.id || ""; u.selId = null; u.want.clear(); render(); },
  mswap: () => { miniSync(); const u = mini(); u.swap = !u.swap; u.selId = null; u.give.clear(); u.want.clear(); render(); },
  mswapsend: () => run(async () => { miniSync(); const u = mini(), gid = S.G.game.id; if (!u.view) throw new Error("Choisis un manager."); await api({ action: "mini_offer", gameId: gid, to: u.view, give: { pids: [...u.give], money: +u.gm || 0 }, want: { pids: [...u.want], money: +u.wm || 0 } }); u.swap = false; u.give.clear(); u.want.clear(); u.gm = ""; u.wm = ""; toast("Offre d'échange envoyée ✓"); await loadGame(gid); }),
  mpick: (el) => { miniSync(); const u = mini(), p = S.G.pl.find((x) => x.id === el.dataset.id); if (!p) return; if (p.retiring) return toast("Un joueur qui joue sa dernière saison (retraité) ne peut être ni vendu, ni échangé, ni prêté.", true); const set = p.owner_id === UID() ? u.give : u.want; set.has(p.id) ? set.delete(p.id) : set.add(p.id); render(); },
  msend: () => run(async () => {
    miniSync(); const u = mini(), p = S.G.pl.find((x) => x.id === u.selId) ?? fail0("Choisis un joueur."), mineP = p.owner_id === UID(), price = +u.price || 0, gid = S.G.game.id;
    if (u.type === "buy") await api({ action: "mini_offer", gameId: gid, to: mineP ? u.to || null : p.owner_id, give: mineP ? { pids: [p.id], money: 0 } : { pids: [], money: price }, want: mineP ? { pids: [], money: price } : { pids: [p.id], money: 0 } });
    else await api({ action: "loan_request", gameId: gid, pid: p.id, kind: u.type, price, dir: mineP ? "lend" : "borrow", to: mineP ? u.to || null : null });
    u.selId = null; u.price = ""; toast("Offre envoyée ✓"); await loadGame(gid);
  }),
  mtab: (el) => { miniSync(); mini().tab = el.dataset.tab; render(); },
  mtype: (el) => { miniSync(); const u = mini(); u.type = el.dataset.t; u.pid = null; render(); },
  mdir: (el) => { miniSync(); const u = mini(); u.dir = el.dataset.d; u.pid = null; render(); },
  mlpick: (el) => { miniSync(); const u = mini(); u.pid = u.pid === el.dataset.id ? null : el.dataset.id; render(); },
  miniloansend: () => run(async () => { miniSync(); const u = mini(), dir = u.to ? u.dir : "lend"; await api({ action: "loan_request", gameId: S.G.game.id, pid: u.pid, kind: u.type, price: +u.price || 0, dir, to: u.to || null }); u.pid = null; u.price = ""; u.tab = "out"; toast(dir === "lend" ? "Proposition envoyée ✓" : "Demande envoyée ✓"); await loadGame(S.G.game.id); }),
  lpick: (el) => { loanSync(); const u = loanUi(); u.pid = u.pid === el.dataset.id ? null : el.dataset.id; render(); },
  loansend: () => run(async () => { loanSync(); const u = loanUi(); await api({ action: "loan_request", gameId: S.G.game.id, pid: u.pid, kind: u.kind, price: +u.price || 0 }); S.ui.loan = null; toast("Demande envoyée ✓"); await loadGame(S.G.game.id); }),
  loanaccept: (el) => run(async () => { await api({ action: "loan_accept", gameId: S.G.game.id, id: el.dataset.id }); toast("Prêt conclu ✓"); await loadGame(S.G.game.id); }),
  loancancel: (el) => run(async () => { await api({ action: "loan_cancel", gameId: S.G.game.id, id: el.dataset.id }); await loadGame(S.G.game.id); }),
  loandecide: (el) => run(async () => { await api({ action: "loan_decide", gameId: S.G.game.id, id: el.dataset.id, buy: el.dataset.buy === "1" }); await loadGame(S.G.game.id); }),
  mgive: (el) => { miniSync(); const u = mini(); u.give.has(el.dataset.id) ? u.give.delete(el.dataset.id) : u.give.add(el.dataset.id); render(); },
  mwant: (el) => { miniSync(); const u = mini(); u.want.has(el.dataset.id) ? u.want.delete(el.dataset.id) : u.want.add(el.dataset.id); render(); },
  miniofferbtn: () => run(async () => { miniSync(); const u = mini(); await api({ action: "mini_offer", gameId: S.G.game.id, to: u.to || null, give: { pids: [...u.give], money: u.to ? +u.gm || 0 : 0 }, want: { pids: u.to ? [...u.want] : [], money: +u.wm || 0 } }); S.ui.mini = null; mini().tab = "out"; toast("Offre envoyée ✓"); await loadGame(S.G.game.id); }),
  miniaccept: (el) => run(async () => { await api({ action: "mini_accept", gameId: S.G.game.id, offerId: el.dataset.id }); toast("Accord conclu ✓"); await loadGame(S.G.game.id); }),
  minicounter: (el) => { const o = (S.G.game.state?.mini?.offers || []).find((x) => x.id === el.dataset.id); if (!o) return; const cur = +o.give.money > 0 ? +o.give.money : +o.want.money;
    askAmount(+o.give.money > 0 ? `${clubName(o.from)} te propose ${cur} M€. Quel montant demandes-tu en retour ?` : `${clubName(o.from)} demande ${cur} M€. Quel montant proposes-tu à la place ?`, cur).then((v) => { if (v == null) return; run(async () => { await api({ action: "mini_counter", gameId: S.G.game.id, offerId: o.id, money: v }); toast("Contre-offre envoyée ✓"); await loadGame(S.G.game.id); }); }); },
  minicancel: (el) => run(async () => { await api({ action: "mini_cancel", gameId: S.G.game.id, offerId: el.dataset.id }); await loadGame(S.G.game.id); }),
  livequit: () => { V.liveHide = true; renderLive(); render(); },
  livereturn: () => { V.liveHide = false; renderLive(); },
  livesheet: (el) => { LIVE.sheet = el?.dataset?.s || ""; V.liveCache = ""; renderLive(); },
  livemid: () => { const P = liveMine() || liveWatch(); if (liveOk(P)) showMidDuel(P); },
  livecard: (el) => {
    const P = liveMine(); if (!liveOk(P) || P.stage === "done") return;
    const S2 = P.side[UID()], pid = el.dataset.pid, line = el.dataset.line, idx = +el.dataset.i, p = liveSnapById(S2, pid);
    if (LIVE.cap && S2.spent.includes(pid)) return toast("Ce joueur a déjà joué : le brassard ne lui servirait plus.", true);
    if (LIVE.cap) { LIVE.cap = false; V.liveCache = ""; run(async () => { await api({ action: "live_captain", gameId: S.G.game.id, playerId: pid }); await loadGame(S.G.game.id); }); return; }
    if (LIVE.boost) { askConfirm(`Poser ta carte Boost +${S2.boost.value} sur ${p.name} ?`, "Poser le Boost").then((ok) => { if (!ok) return; LIVE.boost = false; run(async () => { await api({ action: "live_boost", gameId: S.G.game.id, playerId: pid }); await loadGame(S.G.game.id); }); }); return; }
    if (LIVE.sub && S2.out?.[pid] === "red") { LIVE.sub = null; renderLive(); return toast("Un joueur expulsé ne peut pas être remplacé.", true); }
    if (LIVE.sub) { const nb = S.G.pl.find((x) => x.id === LIVE.sub); askConfirm(`Remplacer ${p.name} par ${nb?.name} ? (${subInfo(P, S2).left} remplaçant(s) · ${subInfo(P, S2).sess} session(s) restante(s))`, "Remplacer").then((ok) => { const sp = LIVE.sub; LIVE.sub = null; if (!ok) return renderLive(); run(async () => { await api({ action: "live_sub", gameId: S.G.game.id, line, index: idx, playerId: sp }); await loadGame(S.G.game.id); }); }); return; }
    const role = liveRole(P); if (!role) return;
    if (S2.spent.includes(pid) || !lineOk(P, S2, role, line)) return toast(S2.spent.includes(pid) ? "Ce joueur a déjà joué : il est grisé." : role === "att" ? "Seuls les milieux et attaquants peuvent attaquer." : "Seuls le gardien, les défenseurs et les milieux peuvent défendre.", true);
    const k = LIVE.sel.indexOf(pid);
    if (k >= 0) LIVE.sel.splice(k, 1); else if (LIVE.sel.length < 3) LIVE.sel.push(pid); else return toast("3 joueurs au maximum.", true);
    V.liveCache = ""; renderLive();
  },
  liveform: (el) => {
    const P = liveMine(); if (!liveOk(P) || P.stage === "done") return; if (!myT()) return toast(notTurn(), true); const S2 = P.side[UID()], f = el.dataset.f;
    askConfirm(`Passer en ${f} ? Un seul changement de système par match.`, "Changer").then((ok) => { if (!ok) return; run(async () => { await api({ action: "live_form", gameId: S.G.game.id, formation: f, lineup: liveReform(S2, f) }); await loadGame(S.G.game.id); }); });
  },
  livespec: (el) => {
    const P = liveWatch(); if (!P || !liveOk(P) || !specOk(P)) return;
    const S2 = P.side[el.dataset.side === "b" ? P.ids.b : P.ids.a], p = liveSnapById(S2, el.dataset.pid); if (!p) return;
    askConfirm(`Offrir +1 à ${p.name} (${S2.name}) pour la fin du match ? Il aura −1 à son prochain match. Tu ne peux le faire qu'une fois par match.`, "Offrir +1").then((ok) => { if (!ok) return; run(async () => { await api({ action: "live_spec", gameId: S.G.game.id, k: S.G.game.state.live.pairs.indexOf(P), playerId: el.dataset.pid }); await loadGame(S.G.game.id); }); });
  },
  livebench: (el) => { if (!myT()) { LIVE.sub = null; return toast(notTurn(), true); } LIVE.sub = LIVE.sub === el.dataset.pid ? null : el.dataset.pid; LIVE.boost = false; V.liveCache = ""; renderLive(); },
  livecapmode: () => { if (!myT()) return toast(notTurn(), true); LIVE.cap = !LIVE.cap; LIVE.boost = false; LIVE.sub = null; V.liveCache = ""; renderLive(); },
  liveboostmode: () => { if (!myT()) return toast(notTurn(), true); LIVE.boost = !LIVE.boost; LIVE.cap = false; LIVE.sub = null; V.liveCache = ""; renderLive(); },
  liveattack: () => run(async () => { await api({ action: "live_attack", gameId: S.G.game.id, ids: [...LIVE.sel] }); LIVE.sel = []; await loadGame(S.G.game.id); }),
  livedefend: () => run(async () => { await api({ action: "live_defend", gameId: S.G.game.id, ids: [...LIVE.sel] }); LIVE.sel = []; await loadGame(S.G.game.id); }),
  livepass: () => run(async () => { await api({ action: "live_pass", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  liveroll: (el) => run(async () => { await api({ action: "live_die", gameId: S.G.game.id, which: +el.dataset.w }); await loadGame(S.G.game.id); }),
  livepick: (el) => run(async () => { await api({ action: "live_pick", gameId: S.G.game.id, playerId: el.dataset.pid }); await loadGame(S.G.game.id); }),
  livevar: () => run(async () => { await api({ action: "live_var", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  staffpick: (el) => { S.view.staffk = S.view.staffk === el.dataset.k ? null : el.dataset.k; render(); },
  staffattach: (el) => run(async () => { await api({ action: "staff_attach", gameId: S.G.game.id, key: el.dataset.k, playerId: el.dataset.id }); S.view.staffk = null; await loadGame(S.G.game.id); }),
  livegc: () => !myT() ? toast(notTurn(), true) : run(async () => { const S2 = liveMine()?.side[UID()]; await api({ action: "live_gc", gameId: S.G.game.id, on: !S2?.gcArm }); await loadGame(S.G.game.id); }),
  livestaff: (el) => !myT() ? toast(notTurn(), true) : run(async () => { const P = liveMine(), cur = P?.side[UID()]?.playing; await api({ action: "live_staff", gameId: S.G.game.id, key: cur?.k === el.dataset.k ? null : el.dataset.k }); await loadGame(S.G.game.id); }),
  rolldice: () => run(async () => { await api({ action: "roll_dice", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  forcedsell: () => run(async () => { await api({ action: "forced_sell", gameId: S.G.game.id, ids: [...S.ui.sell] }); toast("Joueurs mis sur le marché ✓"); await loadGame(S.G.game.id); }),
  marketbuy: (el) => run(async () => { await api({ action: "market_buy", gameId: S.G.game.id, listingId: el.dataset.id }); toast("Achat effectué ✓"); await loadGame(S.G.game.id); }),
  marketdone: () => run(async () => { await api({ action: "market_done", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  captain: (el) => { S.ui.captain = el.dataset.id; render(); },
  dtab: (el) => { S.view.dtab = el.dataset.t; render(); },
  draftopen: () => { S.view.draftOpen = true; render(); },
  draftclose: () => { S.view.draftOpen = false; render(); },
  draftsel: (el) => { S.view.draftSel = el.dataset.id; render(); },
  draftcancel: () => { S.view.draftSel = null; render(); },
  pick: (el) => run(async () => { S.view.draftSel = null; await api({ action: "draft_pick", gameId: S.G.game.id, playerId: el.dataset.id }); await loadGame(S.G.game.id); }),
  toggle: (el) => {
    const set = S.ui[el.dataset.set], id = el.dataset.id, ds = el.dataset.set;
    if (ds === "sell" && S.G.pl.find((p) => p.id === id)?.retiring) return toast("Un joueur retraité est invendable en vente rapide.", true);
    if (set.has(id)) {
      if (ds === "sell" && myRoster().length - (S.ui.sell.size - 1) + S.ui.sign.size > 22) return toast("Si tu ne vends pas ce joueur, ton effectif dépasserait 22 joueurs : décoche d'abord un achat.", true);
      set.delete(id);
    } else if (ds === "sign" && myRoster().length - S.ui.sell.size + S.ui.sign.size >= 22) return toast("Effectif complet (22 joueurs) : sélectionne un joueur à vendre pour pouvoir en recruter un autre.", true);
    else if (set.size < +el.dataset.max) set.add(id);
    if (el.dataset.set === "build" && !set.has("medical")) S.ui.coach = null;
    render();
    if (el.dataset.set === "build" && set.has("medical") && !S.G.game.state.coachOffers?.[UID()]) run(async () => { await api({ action: "coach_draw", gameId: S.G.game.id }); await loadGame(S.G.game.id); });
  },
  presetsave: () => run(async () => {
    const name = (S.ui.presetName || "").trim(); if (!name) return toast("Donne un nom à ta composition.", true);
    const L = S.ui.lineup, row = { game_id: S.G.game.id, user_id: UID(), name, formation: S.ui.formation, tactic: S.ui.tactic || "balance", captain: S.ui.captain || null, lineup: { gk: L.gk, def: [...L.def], mid: [...L.mid], att: [...L.att] } };
    const { data, error } = await sb.from("supermanager_presets").upsert(row, { onConflict: "game_id,user_id,name" }).select().single();
    if (error) return toast("Enregistrement impossible : " + error.message, true);
    S.G.pre = [...(S.G.pre || []).filter((p) => p.id !== data.id), data]; S.ui.presetName = ""; toast(`Composition « ${name} » enregistrée ✓`); render();
  }),
  presetover: (el) => { const p = (S.G.pre || []).find((x) => x.id === el.dataset.id); if (!p) return; askConfirm(`Remplacer la composition « ${p.name} » par la composition actuelle ?`, "Remplacer").then((ok) => { if (!ok) return; run(async () => {
    const L = S.ui.lineup, row = { game_id: S.G.game.id, user_id: UID(), name: p.name, formation: S.ui.formation, tactic: S.ui.tactic || "balance", captain: S.ui.captain || null, lineup: { gk: L.gk, def: [...L.def], mid: [...L.mid], att: [...L.att] } };
    const { data, error } = await sb.from("supermanager_presets").upsert(row, { onConflict: "game_id,user_id,name" }).select().single();
    if (error) return toast("Enregistrement impossible : " + error.message, true);
    S.G.pre = [...(S.G.pre || []).filter((x) => x.id !== data.id), data]; toast(`Composition « ${p.name} » mise à jour ✓`); render();
  }); }); },
  presetload: (el) => { const p = (S.G.pre || []).find((x) => x.id === el.dataset.id); if (!p || !FORMS[p.formation]) return; S.ui.formation = p.formation; S.ui.tactic = p.tactic || "balance"; S.ui.captain = p.captain || null; S.ui.lineup = keepLineup(p.lineup, myRoster(), p.formation); S.ui.selSlot = S.ui.selCard = null; toast(`Composition « ${p.name} » chargée (joueurs indisponibles remplacés).`); render(); },
  sqclose: () => { S.ui.sqSel = null; render(); },
  sqpick: (el) => { S.ui.sqSel = S.ui.sqSel === el.dataset.id ? null : el.dataset.id; render(); },
  presetdel: (el) => { const p = (S.G.pre || []).find((x) => x.id === el.dataset.id); if (!p) return; askConfirm(`Supprimer la composition « ${p.name} » ?`, "Supprimer").then((ok) => { if (!ok) return; run(async () => { await sb.from("supermanager_presets").delete().eq("id", p.id); S.G.pre = S.G.pre.filter((x) => x.id !== p.id); render(); }); }); },
  coachchoose: () => {
    if ([...S.ui.build].some((k) => k !== "medical")) return toast("Le Coaching exclut les autres améliorations : décoche-les d'abord.", true);
    askConfirm("Choisir le Coaching ? Stade, Entraînement et Recruteurs seront bloqués pour cette intersaison. Ce choix est définitif. On te proposera 2 cartes Staff, à acheter ou non.", "Choisir le Coaching").then((ok) => {
      if (!ok) return;
      S.ui.build = new Set(["medical"]); render();
      run(async () => { await api({ action: "coach_draw", gameId: S.G.game.id }); await loadGame(S.G.game.id); });
    });
  },
  coachpick: (el) => { S.ui.coach = S.ui.coach === el.dataset.k ? null : el.dataset.k; render(); },
  formation: (el) => { S.ui.formation = el.dataset.f; S.ui.lineup = autoLineup(myRoster(), el.dataset.f); S.ui.selSlot = S.ui.selCard = null; render(); },
  tactic: (el) => { S.ui.tactic = el.dataset.k; render(); },
  autolineup: () => { S.ui.lineup = autoLineup(myRoster(), S.ui.formation); S.ui.selSlot = S.ui.selCard = null; render(); },
  slot: (el) => {
    const line = el.dataset.line, i = +el.dataset.i;
    if (S.ui.selCard) return void (place(S.ui.selCard, line, i), render());
    const sel = S.ui.selSlot;
    if (sel && !(sel.line === line && sel.i === i)) {
      const a = getSlot(sel.line, sel.i), b = getSlot(line, i);
      setSlot(sel.line, sel.i, b ?? null); setSlot(line, i, a ?? null); S.ui.selSlot = null; return render();
    }
    S.ui.selSlot = sel && sel.line === line && sel.i === i ? null : { line, i }; render();
  },
  card: (el) => {
    const id = el.dataset.id;
    if (S.ui.selSlot) return void (place(id, S.ui.selSlot.line, S.ui.selSlot.i), render());
    S.ui.selCard = S.ui.selCard === id ? null : id; render();
  },
  specsubmit: () => { if (!S.ui.lineup) initLineupLocal(); return A.submit(); },
  unready: () => run(async () => { await api({ action: "unready", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  force: () => run(async () => { await api({ action: "force_advance", gameId: S.G.game.id }); await loadGame(S.G.game.id); }),
  submit: () => run(async () => {
    const ph = S.G.game.phase, u = S.ui;
    const payload = ({ finance: {}, training: { ids: [...u.sel] }, scouting: { sign: [...u.sign], sell: [...u.sell] }, academy: { slots: [...(u.acad || [])] }, invest: { build: [...u.build], coach: u.build.has("medical") ? u.coach || null : null }, match: { formation: u.formation, tactic: u.tactic, lineup: u.lineup, staff: [...u.staff], captain: u.captain } })[ph];
    await api({ action: "submit", gameId: S.G.game.id, payload });
    toast("Choix enregistrés ✓");
    if (ph === "match") S.view.popup = null;
    await loadGame(S.G.game.id);
  }),
  replay: (el) => { const m = S.G.ma.find((x) => x.id === +el.dataset.id); if (m) openViewer(m); },
  vnext: () => { if (V.rolling) return; if (V.stage >= 8) return closeViewer(); gotoStage(V.stage + 1); },
  vskip: () => gotoStage(8),
  vclose: () => closeViewer(),
  lplang: (el) => { setLang(el.dataset.l); render(); setTimeout(() => { if (S.view.rq) rulesFilter(); }, 0); },
  lprules: () => { S.view.lpr = true; render(); },
  lpclose: () => { S.view.lpr = false; render(); },
  lpgo: (el) => { document.getElementById(el.dataset.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); },
  rgo: (el) => { document.getElementById("r-" + el.dataset.id)?.scrollIntoView({ behavior: "smooth", block: "start" }); },
};
function onClick(e) {
  const el = e.target.closest("[data-act]");
  if (!el || el.tagName === "INPUT") return;
  if (el.tagName === "A") e.preventDefault();
  if (LIVE.sheet && /^live/.test(el.dataset.act) && el.dataset.act !== "livesheet" && el.dataset.act !== "livemid") LIVE.sheet = "";
  A[el.dataset.act]?.(el);
}
$app.addEventListener("click", onClick);
$viewer.addEventListener("click", onClick);
document.getElementById("drafter").addEventListener("click", onClick);
document.getElementById("topright").addEventListener("click", onClick);
document.getElementById("setpop").addEventListener("click", onClick);
document.getElementById("topmid").addEventListener("click", onClick);
$app.addEventListener("change", (e) => { if (e.target.dataset.act === "toggle") A.toggle(e.target); });
$app.addEventListener("change", (e) => { if (e.target.id === "lto") { loanSync(); const u = loanUi(); u.to = e.target.value; u.pid = null; render(); } else if (e.target.id === "lkind") { loanSync(); render(); } });
$app.addEventListener("change", (e) => { if (e.target.id === "mto") { miniSync(); const u = mini(); u.to = e.target.value; u.want.clear(); u.pid = null; if (!u.to) u.dir = "lend"; render(); } });
$app.addEventListener("change", async (e) => {
  if (e.target.id !== "c-real" && e.target.id !== "s-real") return;
  const px = e.target.id === "s-real" ? "s" : "c";
  const wrap = document.getElementById(px + "-champ-wrap"), sel = document.getElementById(px + "-champ");
  const real = e.target.value === "1";
  wrap.style.display = real ? "" : "none";
  if (!real || sel.dataset.loaded) return;
  const { data, error } = await sb.from("supermanager_championships").select("id,label").eq("active", true).order("sort_order");
  if (error || !data?.length) { sel.innerHTML = `<span class="muted small">Aucun championnat disponible</span>`; return; }
  sel.innerHTML = data.map((c, i) => `<label class="champopt"><input type="checkbox" value="${esc(c.id)}"${i === 0 ? " checked" : ""}> ${esc(c.label)}</label>`).join("");
  sel.dataset.loaded = "1";
});
$app.addEventListener("change", (e) => { if (e.target.id === "c-vis") { const w = document.getElementById("c-pw-wrap"); if (w) w.style.display = e.target.value === "private" ? "" : "none"; const sw = document.getElementById("c-start-wrap"); if (sw) sw.style.display = e.target.value === "private" ? "none" : ""; } });
$app.addEventListener("input", (e) => { if (e.target.id === "bid") S.ui.bid = +e.target.value || 0; if (e.target.id === "presetName") S.ui.presetName = e.target.value; });
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "ps-in") { A.savepseudo(); return; }
  if (e.key === "Enter" && e.target.id === "jp-club") { A.jpgo(); return; }
  if (!V.open) return;
  if (e.key === "Escape") A.vclose();
  else if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); A.vnext(); }
});
// Glisser-déposer pour la composition
// Centre de formation : glisser-déposer natif entre l'effectif et le centre
$app.addEventListener("dragstart", (e) => { const t = e.target.closest?.("[data-acpid]"); if (!t) return; e.dataTransfer.setData("text/plain", t.dataset.acpid); e.dataTransfer.effectAllowed = "move"; });
$app.addEventListener("dragover", (e) => { if (e.target.closest?.("[data-aczone],[data-acslot]")) e.preventDefault(); });
$app.addEventListener("drop", (e) => { const sb2 = e.target.closest?.("[data-acslot]"), z = sb2 || e.target.closest?.("[data-aczone]"); if (!z) return; e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); if (id) academyMove(id, sb2 ? sb2.dataset.acslot : z.dataset.aczone); });
// Centre de formation, mobile : glisser-déposer au doigt (appui long puis glisse vers une place / une zone)
(() => {
  let t = null, g = null, timer = null, sx = 0, sy = 0;
  const mob = () => window.matchMedia("(max-width: 900px)").matches;
  const end = () => { clearTimeout(timer); timer = null; g?.remove(); g = null; t = null; document.querySelectorAll(".acover").forEach((e) => e.classList.remove("acover")); };
  $app.addEventListener("dragstart", (e) => { if (mob() && e.target.closest?.("[data-acpid]")) e.preventDefault(); }, true);
  $app.addEventListener("touchstart", (e) => {
    if (!mob() || e.touches.length !== 1) return;
    const el = e.target.closest?.("[data-acpid]"); if (!el) return;
    end(); sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    timer = setTimeout(() => {
      t = el; const r = el.getBoundingClientRect();
      g = el.cloneNode(true); g.removeAttribute("data-act"); g.removeAttribute("data-acpid"); g.id = "acghost";
      g.style.cssText = `position:fixed;z-index:500;pointer-events:none;width:${r.width}px;height:${r.height}px;left:${sx - r.width / 2}px;top:${sy - r.height / 2}px;opacity:.9;transform:scale(1.15);box-shadow:0 8px 24px #000a;`;
      document.body.appendChild(g); try { navigator.vibrate?.(15); } catch {}
    }, 280);
  }, { passive: true });
  $app.addEventListener("touchmove", (e) => {
    const x = e.touches[0].clientX, y = e.touches[0].clientY;
    if (!g) { if (timer && Math.hypot(x - sx, y - sy) > 10) { clearTimeout(timer); timer = null; } return; }
    e.preventDefault();
    g.style.left = `${x - g.offsetWidth / 2}px`; g.style.top = `${y - g.offsetHeight / 2}px`;
    document.querySelectorAll(".acover").forEach((q) => q.classList.remove("acover"));
    const under = document.elementFromPoint(x, y)?.closest?.("[data-acslot],[data-aczone]"); under?.classList.add("acover");
  }, { passive: false });
  const fin = (e) => {
    if (!g || !t) { end(); return; }
    const ct = e.changedTouches?.[0], under = ct ? document.elementFromPoint(ct.clientX, ct.clientY)?.closest?.("[data-acslot],[data-aczone]") : null, id = t.dataset.acpid;
    end(); window.__acDragAt = Date.now();
    if (under && e.type === "touchend") academyMove(id, under.dataset.acslot != null ? under.dataset.acslot : under.dataset.aczone);
  };
  $app.addEventListener("touchend", fin); $app.addEventListener("touchcancel", fin);
  $app.addEventListener("click", (e) => { if (Date.now() - (window.__acDragAt || 0) < 500) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
$app.addEventListener("dragstart", (e) => { if (e.target.closest?.("[data-drag]")) e.preventDefault(); }); // le glisser est géré au pointeur (voir plus bas)
$app.addEventListener("dragover", (e) => { const t = e.target.closest("[data-drop]"); if (t) { e.preventDefault(); if (t.classList.contains("capslot")) t.classList.add("over"); } });
$app.addEventListener("dragleave", (e) => e.target.closest?.(".capslot")?.classList.remove("over"));
$app.addEventListener("drop", (e) => {
  const t = e.target.closest("[data-drop]");
  if (!t) return;
  e.preventDefault();
  doDrop(e.dataTransfer.getData("text/plain"), t.dataset.drop);
});
// Dépose une carte (« card:id ») ou un joueur placé (« slot:ligne:i ») sur un poste (« ligne:i ») ou sur la case capitaine (« cap:0 »)
function doDrop(srcStr, dropStr) {
  const [line, i] = dropStr.split(":"), src = srcStr.split(":");
  if (line === "cap") {
    if (src[0] === "slot") { const id = getSlot(src[1], +src[2]); if (id) S.ui.captain = id; }
    else toast("Le capitaine doit être un joueur du terrain : glisse une carte placée sur le terrain.", true);
    render(); return;
  }
  if (src[0] === "cap") { const id = getSlot(line, +i); if (id) S.ui.captain = id; }
  else if (src[0] === "card") place(src[1], line, +i);
  else if (src[0] === "slot") { const a = getSlot(src[1], +src[2]), b = getSlot(line, +i); setSlot(src[1], +src[2], b ?? null); setSlot(line, +i, a ?? null); }
  render();
}
// Glisser-déposer « au pointeur » (souris et tactile) pour la composition : plus fiable que le glisser natif du navigateur
const DP = { src: null, el: null, on: false, ghost: null, sx: 0, sy: 0, over: null, sup: false };
$app.addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || e.target.closest?.(".lockform")) return;
  const el = e.target.closest?.("[data-drag]");
  if (!el) return;
  DP.src = el.dataset.drag; DP.el = el; DP.sx = e.clientX; DP.sy = e.clientY; DP.on = false;
});
document.addEventListener("pointermove", (e) => {
  if (!DP.src) return;
  if (!DP.on) {
    if (Math.hypot(e.clientX - DP.sx, e.clientY - DP.sy) < 6) return;
    DP.on = true; DRAGGING = true; czHide();
    const r = DP.el.getBoundingClientRect(), g = DP.el.cloneNode(true);
    g.removeAttribute("data-act"); g.removeAttribute("data-drag"); g.classList.add("lpghost");
    g.style.cssText = `position:fixed;left:0;top:0;width:${r.width}px;height:${r.height}px;margin:0;pointer-events:none;opacity:.88;z-index:3000;transform-origin:center;box-shadow:0 10px 30px #000a`;
    g._w = r.width; g._h = r.height; document.body.appendChild(g); DP.ghost = g; DP.el.style.opacity = ".35";
  }
  const g = DP.ghost; g.style.transform = `translate(${e.clientX - g._w / 2}px,${e.clientY - g._h / 2}px) scale(1.05)`;
  const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-drop]");
  if (DP.over !== t) { DP.over?.classList.remove("over"); t?.classList.add("over"); DP.over = t; }
  e.preventDefault();
}, { passive: false });
function dpEnd(e, cancel) {
  if (!DP.src) return;
  const was = DP.on, src = DP.src;
  let drop = null;
  if (was) {
    DP.ghost?.remove(); DP.ghost = null; DP.over?.classList.remove("over"); DP.el.style.opacity = "";
    const t = cancel ? null : document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-drop]");
    // relâché sur sa propre case : ce n'était pas un déplacement mais un clic — on le laisse passer
    const same = !!t && src === `slot:${t.dataset.drop}`;
    if (t && !same) { drop = t.dataset.drop; DP.sup = true; setTimeout(() => (DP.sup = false), 0); }
  }
  // l'état de glisser doit être remis à zéro AVANT le dépôt, sinon le re-dessin qu'il déclenche est ignoré
  DP.src = null; DP.el = null; DP.on = false; DP.over = null;
  if (was) {
    DRAGGING = false;
    if (drop) { DRAG_PEND = false; doDrop(src, drop); }
    else if (DRAG_PEND) { DRAG_PEND = false; setTimeout(render, 0); } // pas de dépôt : on laisse d'abord passer le clic
  }
}
document.addEventListener("pointerup", (e) => dpEnd(e, false));
document.addEventListener("pointercancel", (e) => dpEnd(e, true));
document.addEventListener("click", (e) => { if (DP.sup) { e.stopPropagation(); e.preventDefault(); } }, true);

// ======================================================================
//  Routage / session
// ======================================================================
async function loadProfile() {
  if (!S.session || S.pseudo !== undefined || S.pseudoLoading) return;
  S.pseudoLoading = true;
  try { S.pseudo = (await api({ action: "get_profile" })).pseudo || ""; } catch {} finally { S.pseudoLoading = false; }
  render();
}
async function route() {
  if (!S.session) { S.pseudo = undefined; return render(); }
  loadProfile();
  const m = location.hash.match(/^#\/game\/(.+)$/);
  if (m) { if (!S.G || S.G.game.id !== m[1]) S.view.tab = "play"; await loadGame(m[1]); }
  else { S.view.tab = "play"; unsubscribe(); S.G = null; S.home = null; render(); await loadHome(); loadRooms(); }
}
window.addEventListener("hashchange", route);
initI18n();
sb.auth.onAuthStateChange((_ev, session) => { S.session = session; route(); });
sb.auth.getSession().then(({ data }) => { S.session = data.session; route(); });

// Survol d'une carte : aperçu agrandi au centre de l'écran
const CZ = { cur: null, t: null };
function czHide() { clearTimeout(CZ.t); CZ.cur = null; document.getElementById("cardzoom")?.remove(); document.querySelectorAll(".zblur").forEach((x) => x.classList.remove("zblur")); }
document.addEventListener("mouseover", (e) => {
  if (LP.on || DP?.on) return;
  const c = e.target.closest?.(".pcard");
  if (!c || c.closest("#cardzoom") || c.closest("#dicefx") || (c.closest(".cards.pool") && !c.closest(".mdl")) || c.closest(".nozoom") || c.classList.contains("ghost")) { if (CZ.cur) czHide(); return; }
  if (CZ.cur === c) return;
  czHide(); CZ.cur = c;
  CZ.t = setTimeout(() => {
    if (CZ.cur !== c || !document.body.contains(c)) return;
    const z = document.createElement("div"); z.id = "cardzoom";
    z.innerHTML = c.outerHTML;
    const tk = c.closest(".livepitch .tok.lt, .benchc[data-side]"); // match : la carte s'affiche sur le bloc de l'équipe, sans assombrir le reste
    if (tk) {
      const cols = document.querySelectorAll(".mv.live .lgrid > .lcol"), col = tk.dataset.side === "b" ? cols[cols.length - 1] : cols[0], r = col?.getBoundingClientRect();
      const w = r?.width || 240, left = r ? r.left : tk.dataset.side === "b" ? window.innerWidth - w - 12 : 12, h = Math.min(w * 1.4, window.innerHeight * 0.62);
      z.className = "pz"; z.style.cssText = `left:${left}px;top:${window.innerHeight - h - 12}px;width:${w}px;height:${h}px;font-size:${Math.min(w * 0.075, h / 18.7)}px`;
    }
    const fm = !tk && c.closest(".fm3 .fm-m, .fm3 .fm-r") && document.querySelector(".fm3 .fm-l > .card"); // composition : carte agrandie à la place du bloc « Tactique » (colonne de gauche)
    if (fm) {
      const r = fm.getBoundingClientRect(), w = Math.min(r.width, r.height / 1.4), h = w * 1.4;
      fm.classList.add("zblur");
      z.className = "pz"; z.style.cssText = `left:${r.left + (r.width - w) / 2}px;top:${r.top + (r.height - h) / 2}px;width:${w}px;height:${h}px;font-size:${Math.min(w * 0.075, h / 18.7)}px`;
    }
    const mm = !tk && !fm && c.closest(".minipop") && document.querySelector(".minipop .minigrid3 .mcol"); // Mini-Mercato : carte agrandie dans la colonne de gauche, à la place des bâtiments
    if (mm) { // Mini-Mercato : carte agrandie dans la colonne de gauche (marché), 
      const r = mm.getBoundingClientRect(), w = Math.min(r.width - 16, 340), h = Math.min(w * 1.4, r.height - 16);
      z.className = "pz"; z.style.cssText = `left:${r.left + (r.width - w) / 2}px;top:${r.top + (r.height - h) / 2}px;width:${w}px;height:${h}px;font-size:${Math.min(w * 0.075, h / 18.7)}px`;
      mm.classList.add("zblur");
    }
    const dr = !tk && !fm && !mm && c.closest(".mdl") && document.querySelector(".mdl-right"); // Draft : carte agrandie par-dessus « Mon effectif » (pool comme effectif déjà constitué), sans flouter l'arrière-plan
    if (dr) {
      const r = dr.getBoundingClientRect(), top = Math.max(r.top, 8), bot = Math.min(r.bottom, window.innerHeight - 8), w = Math.min(r.width, (bot - top) / 1.4) * 0.8, h = Math.min(w * 1.4, bot - top);
      dr.classList.add("zblur");
      z.className = "pz"; z.style.cssText = `left:${r.left + (r.width - w) / 2}px;top:${top + (bot - top - h) / 2}px;width:${w}px;height:${h}px;font-size:${Math.min(w * 0.075, h / 18.7)}px`;
    }
    const rp = !tk && !fm && !mm && !dr && c.closest(".scout") && document.querySelector(".scout .srcol:nth-child(2)"); // Rapport adversaire : carte agrandie dans la colonne du milieu (résultats), sans flou
    if (rp) {
      const r = rp.getBoundingClientRect(), sr = document.querySelector(".scout").getBoundingClientRect(), top = sr.top + 8, hh = sr.height - 16, w = Math.min(r.width, hh / 1.4), h = w * 1.4;
      z.className = "pz"; z.style.cssText = `left:${r.left + (r.width - w) / 2}px;top:${top + (hh - h) / 2}px;width:${w}px;height:${h}px;font-size:${Math.min(w * 0.075, h / 18.7)}px`;
    }
    const sc = !tk && !fm && !mm && !dr && !rp && (S.G?.game.phase === "scouting" || S.G?.game.phase === "deadline" || S.view.tab === "squad") && !c.closest(".pop") && document.querySelector(".lside .clubcard"); // Recrutement : carte agrandie dans la colonne de gauche, à la place des bâtiments
    if (sc) {
      const cr = sc.getBoundingClientRect(), bc = [...document.querySelectorAll(".lside .bcard")], w = cr.width;
      const top = bc.length ? bc[0].getBoundingClientRect().top : cr.bottom + 10, h = bc.length ? bc[bc.length - 1].getBoundingClientRect().bottom - top : Math.min(w * 1.4, 420);
      z.className = "pz"; z.style.cssText = `left:${cr.left}px;top:${top}px;width:${w}px;height:${h}px;font-size:${Math.min(w * 0.075, h / 18.7)}px`;
    }
    const k = z.firstElementChild; k.className = k.className.replace(/\b(tiny|mini|nano|click|sel|dim)\b/g, "") + " big"; ["data-act", "draggable"].forEach((a) => k.removeAttribute(a));
    if (k.querySelector(".rate2") && k.dataset.main) k.querySelector(".rate").textContent = k.dataset.main;
    document.body.appendChild(z);
  }, 180);
});
document.addEventListener("dragstart", czHide);
document.addEventListener("mousedown", czHide);

// Les liens suivent la position réelle des cartes (décalages en quinconce, tailles variables)
function fixLinks() {
  document.querySelectorAll("svg.links").forEach((svg) => {
    const pitch = svg.parentElement, r = pitch.getBoundingClientRect();
    if (!r.width) return;
    svg.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
    svg.querySelectorAll("line").forEach((ln) => {
      const a = pitch.querySelector(`[data-lk="${ln.dataset.a}"]`), b = pitch.querySelector(`[data-lk="${ln.dataset.b}"]`);
      if (!a || !b) return;
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      ln.setAttribute("x1", ra.left + ra.width / 2 - r.left); ln.setAttribute("y1", ra.top + ra.height / 2 - r.top);
      ln.setAttribute("x2", rb.left + rb.width / 2 - r.left); ln.setAttribute("y2", rb.top + rb.height / 2 - r.top);
    });
  });
}
const _fixLater = () => { requestAnimationFrame(fixLinks); setTimeout(fixLinks, 480); };
new MutationObserver(_fixLater).observe(document.body, { childList: true, subtree: true });
window.addEventListener("resize", _fixLater);

// Match : glisser un joueur sur un autre pour échanger leurs postes (les liens se recalculent)
const TOKSEL = '.livepitch .tok.lt[draggable="true"]';
// Remplacement par glisser : un remplaçant sur un titulaire du terrain
function liveBenchDrop(sp, t) {
  const P = liveMine(); if (!liveOk(P) || P.stage === "done") return;
  if (!myT()) return toast(notTurn(), true);
  const S2 = P.side[UID()], p = liveSnapById(S2, t.dataset.pid), nb = S.G.pl.find((x) => x.id === sp), line = t.dataset.line, idx = +t.dataset.i;
  if (S2.out?.[t.dataset.pid] === "red") return toast("Un joueur expulsé ne peut pas être remplacé.", true);
  if (!subInfo(P, S2).ok) return toast(subInfo(P, S2).left <= 0 ? "Tu as déjà fait entrer tes 5 remplaçants." : "Tu as déjà utilisé tes 3 sessions de remplacements.", true);
  askConfirm(`Remplacer ${p?.name} par ${nb?.name} ? (${subInfo(P, S2).left} remplaçant(s) · ${subInfo(P, S2).sess} session(s) restante(s))`, "Remplacer").then((ok) => { if (!ok) return; run(async () => { await api({ action: "live_sub", gameId: S.G.game.id, line, index: idx, playerId: sp }); await loadGame(S.G.game.id); }); });
}
// Échange de postes par glisser : un titulaire sur un autre
function liveSwapDrop(a, t, src) {
  const b = { line: t.dataset.line, i: +t.dataset.i };
  if (a.line === b.line && a.i === b.i) return;
  { const P0 = liveMine(), S0 = P0?.side[UID()], L0 = S0?.lineup, at = (l, i) => (l === "gk" ? L0?.gk : L0?.[l]?.[i]), ia = at(a.line, a.i), ib = at(b.line, b.i);
    if (S0?.out && (S0.out[ia] === "red" || S0.out[ib] === "red")) { // seul cas permis : gardien expulsé dans la cage ↔ gardien entré sur le terrain
      const redId = S0.out[ia] === "red" ? ia : ib, oId = redId === ia ? ib : ia, o = liveSnapById(S0, oId);
      if (!(L0.gk === redId && S0.out[oId] !== "red" && o && (o.position === "GK" || (o.ratings?.GK ?? 0) > 0))) return toast("Un joueur expulsé ne peut pas être déplacé (sauf un gardien expulsé, remplacé par un gardien).", true);
    } }
  if (!myT()) return toast(notTurn(), true);
  // Les deux cartes glissent aussitôt à leur nouvelle place (transition CSS des .tok) ; le serveur confirme puis l'écran se redessine
  const ea = src?.isConnected ? src : document.querySelector(`${TOKSEL}[data-line="${a.line}"][data-i="${a.i}"]`); // jamais une carte de l'adversaire (mêmes data-line / data-i)
  if (ea && t.isConnected && ea !== t) {
    const pa = [ea.style.left, ea.style.top], pb = [t.style.left, t.style.top];
    [ea.style.left, ea.style.top] = pb; [t.style.left, t.style.top] = pa;
    ea.dataset.line = b.line; ea.dataset.i = b.i; t.dataset.line = a.line; t.dataset.i = a.i;
  }
  run(async () => {
    try { await api({ action: "live_swap", gameId: S.G.game.id, line: a.line, index: a.i, line2: b.line, index2: b.i }); await loadGame(S.G.game.id); }
    catch (e) { V.liveCache = ""; renderLive(); throw e; } // refus du serveur : on remet les cartes à leur place
  });
}
// Glisser « au pointeur » (souris et tactile) pendant le match
const LP = { kind: null, bench: null, tok: null, el: null, on: false, ghost: null, sx: 0, sy: 0, over: null };
$viewer.addEventListener("dragstart", (e) => { if (e.target.closest?.('.benchc[draggable="true"], .livepitch .tok.lt[draggable="true"]')) e.preventDefault(); });
$viewer.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  const b = e.target.closest?.('.benchc[draggable="true"]'), t = !b && e.target.closest?.(TOKSEL);
  if (!b && !t) return;
  LP.kind = b ? "bench" : "tok"; LP.el = b || t; LP.on = false; LP.sx = e.clientX; LP.sy = e.clientY; LP.t = Date.now();
  if (b) LP.bench = b.dataset.pid; else LP.tok = { line: t.dataset.line, i: +t.dataset.i };
});
document.addEventListener("pointermove", (e) => {
  if (!LP.kind) return;
  if (!LP.on) {
    if (Math.hypot(e.clientX - LP.sx, e.clientY - LP.sy) < 6) return;
    if (!LP.el.isConnected) { const q = LP.kind === "bench" ? `.benchc[data-pid="${LP.bench}"]` : `${TOKSEL}[data-line="${LP.tok.line}"][data-i="${LP.tok.i}"]`; const n = document.querySelector(q); if (!n) return; LP.el = n; }
    LP.on = true; DRAGGING = true; czHide();
    if (LP.kind === "bench") LIVE.sub = null;
    document.body.classList.add("benchdrag"); // mêmes repères (cibles en pointillés) pour remplaçant → titulaire et titulaire ↔ titulaire
    const r = LP.el.getBoundingClientRect(), g = LP.el.cloneNode(true);
    g.removeAttribute("data-act"); g.removeAttribute("draggable"); g.classList.add("lpghost");
    g.style.cssText = `position:fixed;left:0;top:0;width:${r.width}px;height:${r.height}px;margin:0;pointer-events:none;opacity:.88;z-index:3000;box-shadow:0 10px 30px #000a`;
    g._w = r.width; g._h = r.height; document.body.appendChild(g); LP.ghost = g; LP.el.style.opacity = ".35";
  }
  const g = LP.ghost; g.style.transform = `translate(${e.clientX - g._w / 2}px,${e.clientY - g._h / 2}px) scale(1.05)`;
  const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(TOKSEL);
  if (LP.over !== t) { LP.over?.classList.remove("over"); t?.classList.add("over"); LP.over = t; }
  e.preventDefault();
}, { passive: false });
function lpEnd(e, cancel) {
  if (!LP.kind) return;
  const was = LP.on, kind = LP.kind, bench = LP.bench, tok = LP.tok, srcEl = LP.el;
  let target = null, same = false;
  if (was) {
    LP.ghost?.remove(); LP.ghost = null; LP.over?.classList.remove("over"); LP.el.style.opacity = ""; document.body.classList.remove("benchdrag");
    const t = cancel ? null : document.elementFromPoint(e.clientX, e.clientY)?.closest?.(TOKSEL);
    // relâché sur le joueur de départ : c'est un clic (sélection), pas un échange
    same = kind === "tok" && !!t && t.dataset.line === tok.line && +t.dataset.i === tok.i;
    if (t && !same) { target = t; DP.sup = true; setTimeout(() => (DP.sup = false), 0); }
  }
  // l'état de glisser doit être remis à zéro AVANT le dépôt, sinon le re-dessin qu'il déclenche est ignoré
  LP.kind = null; LP.el = null; LP.on = false; LP.over = null;
  if (was) {
    DRAGGING = false;
    if (target) { if (kind === "bench") liveBenchDrop(bench, target); else liveSwapDrop(tok, target, srcEl); }
  }
  if (DRAG_PEND) { DRAG_PEND = false; if (target) render(); else setTimeout(render, 60); } // sans dépôt, on laisse d'abord passer le clic
}
document.addEventListener("pointerup", (e) => lpEnd(e, false));
document.addEventListener("pointercancel", (e) => lpEnd(e, true));

// Effectif : ajustement fin après affichage (mesure réelle de la place disponible)
const _fitSquad = () => requestAnimationFrame(() => {
  const el = document.querySelector(".sqfit"); if (!el) return;
  const z = parseFloat(el.style.zoom) || 1, top = el.getBoundingClientRect().top, h = el.getBoundingClientRect().height;
  const room = window.innerHeight - top - 24;
  if (h > room + 2 && room > 80) el.style.zoom = Math.max(0.3, z * room / h).toFixed(3);
});
new MutationObserver(_fitSquad).observe(document.body, { childList: true, subtree: true });
window.addEventListener("resize", _fitSquad);
