# Football Manager Ultimate Team (FMUT) — règles du jeu

Football Manager Ultimate Team (FMUT) est un jeu de gestion de club de football, de 2 à 6 managers, joué tour par tour.
Il s'inspire du genre « football manager de table » (alternance intersaison / saison, dés, cartes d'événements) avec des règles, des noms et des contenus **originaux** : tous les clubs et joueurs sont fictifs et générés à chaque partie.

## But du jeu

Faire de ton club le plus glorieux. Après chaque saison, chaque club gagne autant de **points de gloire** que de points marqués au classement de la saison (3 par victoire, 1 par nul), et la gloire s'additionne d'une saison à l'autre. La partie s'arrête quand un manager :

- atteint la **gloire cible** au total (40 par défaut, réglable de 20 à 100).

**3 titres** : au 3e (puis 6e…) titre d'un manager, 3 de ses joueurs au hasard (note 6 à 10) demandent à partir : mis en vente au Mercato à 2× le prix de la carte (bandeau « Veut partir »). Leur manager peut les proposer à un manager en vente ou en prêt avec option / obligation d'achat ; ni vente directe au club fantôme, ni prêt simple, ni échange. Invendus : indisponibles la saison suivante, de nouveau en vente au Mini-Mercato, puis −2 à la note en fin de saison.

Si personne n'y arrive, la partie s'arrête après 8 saisons. Le plus de gloire gagne (puis les titres, puis le budget).

## Déroulé

```
Tirage → Draft  →  [ Intersaison → Saison ] × N
```

Chaque phase est **simultanée** : tout le monde fait ses choix en parallèle, puis clique sur « Prêt ». Dès que tous les managers sont prêts, la phase est résolue. On peut jouer en direct ou chacun à son rythme (l'état est sauvegardé) ; l'hôte peut forcer la suite si quelqu'un tarde.

### 1. Tirage de l'ordre puis draft

- **Tirage** : chaque manager lance un dé. Le plus grand chiffre devient **Joueur 1**, le deuxième **Joueur 2**, etc. En cas d'égalité, seuls les managers à égalité relancent le dé, jusqu'à départage complet.
- **Pools** : la draft est découpée en **autant de pools que de managers**, chacun de **16 cartes** (2 GK, 5 DEF, 5 MID, 4 ATT), notées de 3 à 9. On pioche à tour de rôle jusqu'à épuisement du pool.
- **Qui commence** : Joueur 1 ouvre le pool 1, Joueur 2 ouvre le pool 2, Joueur 3 le pool 3, etc. ; chaque pool se joue dans l'ordre Joueur 1 → 2 → 3… à partir du joueur qui l'ouvre. Chacun obtient ainsi exactement **16 joueurs**.
- **Postes** : aucune limite par poste, mais au minimum **1 gardien, 3 défenseurs, 3 milieux et 3 attaquants**. Le jeu refuse les choix qui rendraient ces minimums impossibles à atteindre.
- La draft se joue dans une **fenêtre** : le pool à gauche, tes joueurs choisis par poste à droite.
- À la fin, 8 agents libres sont créés pour l'intersaison.
- Budget de départ : 120 M€ (réglable de 60 à 300).

### 2. Intersaison (6 étapes)

1. **Bilan et finances** (sauf avant la saison 1) : revenus du stade (+5 M€ par niveau) puis **salaires** de tout l'effectif. Salaire par note (1 à 10) : 0,25 / 0,5 / 1 / 2 / 3 / 4 / 5 / 7,5 / 10 / 15 M€ (💶 sous le nom, à gauche de la carte). Valeur marchande par note : 2,5 / 5 / 7,5 / 10 / 15 / 30 / 40 / 50 / 75 / 100 M€ (💰 sous le nom, à droite).
   - **Impossible d'être dans le rouge.** Un manager qui ne peut pas payer ses salaires doit **vendre 1 à 5 joueurs** (il lui en reste 11 minimum). Ils sont proposés aux autres managers à **75 %** de leur valeur ; les invendus partent à un **club fantôme à 50 %**. Si le budget reste insuffisant, la procédure recommence.
2. **Entraînement** : tu entraînes 1 + niveau du centre d'entraînement joueurs (coût : 1,5 M€ × nouvelle note, **facturé à 100 % si la note évolue (en plus ou en moins), à 50 % si elle ne change pas** ; une animation de la carte te montre le résultat et le montant payé ; sélection impossible si les fonds manquent). Pour chaque joueur, **2 dés** sont lancés : total ≤ note du joueur → **+0** ; total au-dessus de sa note et jusqu'à 10 → **+1** ; total de 11 → **−1** ; total de 12 → **+2**. Note max : 10.
3. **Recrutement** : tes recruteurs te proposent des joueurs **aléatoires** : tu as 1 tirage + 1 par niveau de recruteurs. Pour chaque tirage, tu **choisis le poste** (GK, DEF, MID ou ATT), tu découvres la note, puis tu peux l'acheter (à sa valeur marchande) ou non. Chaque manager reçoit des joueurs différents. Tu peux aussi vendre des joueurs (50 % de leur valeur). Effectif max : 22.
4. **Investissements** : **2 améliorations au maximum parmi 4** par intersaison (niveau 3 max) — coût 20, 35 puis 50 M€.
   - *Stade* : revenus en début de saison de +15 M€ (niveau 1), +30 M€ (niveau 2), +45 M€ (niveau 3).
   - *Centre d'entraînement* : +1 joueur entraîné.
   - *Recruteurs* : +1 tirage de joueur.
   - *Coaching* (sans niveau, exclusif des autres améliorations, choix définitif) : on te propose **2 cartes Staff**, dont tu peux acheter 0 ou 1 ; elle reste à toi jusqu'à son utilisation.
5. **Dernier jour du mercato** : enchères en direct. Chaque manager choisit à son tour un poste ; un joueur de ce poste (note de **1 à 10**, au hasard) est mis aux enchères pendant **30 secondes**. Dans les 10 dernières secondes, chaque nouvelle enchère remet le chrono à 10 secondes, jusqu'à ce qu'il y ait un gagnant, qui paie son offre. **La mise de départ est la valeur du joueur** (ex. note 9 = 75 M€ minimum). Sans enchère, le joueur repart sans club. L'ordre des tours est Joueur 1, 2, 3… puis **Joueur 1 rejoue** : lui seul a 2 tours. À chaque nouvelle saison, l'ordre tourne (le Joueur 1 devient le dernier, le Joueur 2 devient Joueur 1…). Le bouton **« Pas intéressé »** permet de se désintéresser : si tous les managers (hors meneur) cliquent dessus, l'enchère se termine aussitôt (sans offre, le joueur repart sans club).

### 2 bis. Primes, capitaine, dés
- **Fin de saison** : 1er +100 M€, 2e +90, 3e +80, 4e +70, 5e +60, 6e à 8e +50. Les 3 premiers reçoivent une carte Staff **Capitaine** (+3 / +2 / +1) : bonus à un joueur de ton choix pour la saison suivante, modifiable avant chaque match (par défaut : ton meilleur titulaire).
- **Dés manuels, tour par tour** : un manager lance, tous les autres voient l'animation (une main qui lance les dés) au centre de l'écran, puis le suivant lance. Tirage de l'ordre et entraînement : dans l'ordre des managers. Les matchs sont joués en direct (voir « Match en direct »).
- **Couleurs** : après le tirage de l'ordre, chacun choisit ses couleurs (6 possibles) dans l'ordre du tirage.

### 3. Saison

5 journées. Chaque journée, les managers sont appariés (calendrier en rotation). Avec un nombre impair de managers, l'un d'eux affronte une **équipe fantôme** dont le niveau augmente de 1 chaque saison.

Avant chaque match, chaque manager choisit **en secret** :

- une **formation** : 4-3-3, 4-4-2, 3-5-2, 4-5-1, 3-4-3 ou 5-3-2 ;
- une **composition** de 11 joueurs (gardien + lignes). Un joueur hors de son poste perd 2 points de note (3 dans les buts). **Un seul gardien sur le terrain** : un deuxième gardien ne peut pas occuper un poste de champ ;
- une **tactique**.

| Tactique | Milieu | Quand tu attaques | Quand tu défends |
|---|---|---|---|
| Offensif | 0 | +2 | −2 |
| Défensif | 0 | −2 | +2 |
| Équilibré | +1 | 0 | 0 |
| Contrôle | +2 | −1 | −1 |

Chaque manager tire aussi une carte **Game Changer** parmi 20 (bonus ou malus : « Va y mon petit », « Vous êtes pas content ? Triplé », « L'ange s'est envolé », etc.). Elle se joue **une seule fois dans le match**, sur l'attaque ou la défense de ton choix.

### Le match : duel des milieux, puis attaques et défenses (sans dés)

Une fois que tous les managers ont validé, les matchs se jouent **en direct, tour par tour**.

1. **Duel des milieux (automatique)** : chaque camp additionne les notes de ses milieux, plus **+1 par lien orange** (même pays OU même club) et **+2 par lien vert** (même pays ET même club) entre deux milieux, plus la tactique (le Game Changer ne compte pas dans ce duel). Le plus haut total gagne (égalité : liens, puis notes sans lien, puis dé). Une animation montre les cartes, les liens et les totaux.
2. **Carte Game Changer** : chaque manager en a une, révélée aux deux camps juste après le duel des milieux. Il la joue **quand il veut, une seule fois dans le match**, sur une de ses attaques ou de ses défenses : il gagne alors le bonus correspondant au rôle joué, **plus le bonus « milieu » s'il engage au moins un milieu**. S'il ne l'a pas jouée, elle se déclenche **d'office à son dernier appel du poste concerné** (attaque, défense ou milieu) ou, pour une carte qui touche deux postes, **à son dernier appel doublé** (milieu + attaque ou milieu + défense) — ce qui compte surtout pour les cartes malus. Exception : **« L'ange s'est envolé » (+2 défense) et « Crucifié, crucifié.. » (−2 défense) se déclenchent automatiquement dès que le gardien est engagé en défense** et ne se jouent pas à la main.
   | Poste | Cartes |
   |---|---|
   | Défense | La lumière est venue de Laurent Blanc (+2) · I love this game (+1) · On a bien défendu… sauf quand ils ont marqué (−1) · Naaaaaan ! Oh non, pas ça (−2) |
   | Gardien (d'office) | L'ange s'est envolé (+2 défense) · Crucifié, crucifié.. (−2 défense) |
   | Milieu | Va y mon petit (+2) · Muscle ton jeu, Robert (+1) · I recup the ball (−1) · Oh non Zinedine, pas ça... (−2) |
   | Attaque | Vous êtes pas content ? Triplé (+3) · Il va venir lui faire l'amour sans préliminaire (+2) · Moi tu m'parles pas d'âge (+1) · Il vient de vidanger une occasion (−1) · Tu es le joueur le plus nul de la planète (−2) |
   | Milieu + attaque | Le football il a changé (+1/+1) · La roue tourne va tourner (−1/−1) |
   | Milieu + défense | C'est le gâteau sur la cerise (+1/+1) · On a perdu car on n’a pas gagné (−1/−1) |
   | Sans effet | Inconsciemment, il faut pas s'endormir |
3. **Carte Boost** : le vainqueur du milieu tire une carte Boost : **+1 (60 %), +2 (30 %), +3 (9 %), +4 (1 %)**. Il peut la poser **à tout moment du match** sur un de ses joueurs : sa note est augmentée de la valeur de la carte pour tout le match (⚡ en haut à droite de sa carte).
4. **Tours de jeu** : le vainqueur du milieu attaque en premier. Un tour = une attaque d'un camp contre une défense de l'autre :
   - **Attaque** : l'attaquant choisit **1 à 3 joueurs non utilisés**, uniquement des **milieux et attaquants** (MIL/ATT).
   - **Défense** : le défenseur voit le total d'attaque, puis choisit **1 à 3 joueurs non utilisés** parmi **gardien, défenseurs et milieux**. Les attaquants ne défendent jamais. **Minimum de défenseurs** : attaque à 2 joueurs → au moins 1 défenseur ; attaque à 3 joueurs → au moins 2 (dans la limite des joueurs disponibles).
   - **Résolution** : **but si l'attaque est strictement supérieure à la défense** ; à égalité, la défense l'emporte. Total = somme des notes effectives des joueurs engagés + **liens** entre eux + bonus de tactique (attaque ou défense) + Game Changer si tu le joues sur cette confrontation + carte Staff jouée.
   - **Après le tour** : tous les joueurs engagés sont **utilisés** (grisés) et ne rejouent plus, sauf s'ils sont remplacés par un joueur du banc (**5 remplaçants max par match, en 3 sessions maximum** (une session = une phase d’attaque ou de défense), un joueur déjà utilisé ne peut pas revenir). Le défenseur devient l'attaquant du tour suivant (qu'il y ait eu but ou non).
   - **Liens** : si deux joueurs engagés sont reliés sur le terrain (traits de la formation), ils ajoutent **+1** (même pays OU même club, trait orange) ou **+2** (même pays ET même club, trait vert) au total.
   - **Formation en cours de match** : tu peux changer de système **une seule fois par match** (puces « Système »), avec les 11 joueurs déjà sur le terrain. Tu peux aussi **glisser-déposer un joueur sur un autre** pour échanger leurs postes ; les liens et les totaux sont recalculés immédiatement.
   - **Dés du match** (facultatifs, chaque dé une seule fois par manager) :
     - **Dé 1** (à tout moment) : 1 = blessure légère (un joueur adverse de ton choix est écarté pour ce match) · 2 = blessure grave (joueur adverse écarté toute la saison **et −1 à sa note**, avec une animation de la carte) **et** carton rouge pour toi (l'adversaire choisit un de tes joueurs, absent ce match et le suivant) · 3, 4, 5 = rien · 6 = carton rouge (l'adversaire choisit un de tes joueurs, absent ce match et le suivant).
     - **Dé 2** (seulement après que l’adversaire a joué son dé 1) : 1 = +1 à chaque joueur de ton équipe · 3 = carte **VAR** (annule un but encaissé, à jouer sur le dernier but encaissé tant qu'aucun nouveau tour n'est joué, animation « BUT ANNULÉ ») · 6 = un de tes joueurs grisés revient · 2, 4, 5 = rien.
     - Les joueurs écartés sont grisés ; seul un remplaçant du banc peut les relayer.
5. **Fin du match** : quand plus personne ne peut attaquer ni remplacer : il ne reste à chaque manager que le gardien ou des défenseurs sans poste secondaire (milieu/attaquant), et plus de remplacement possible. Un défenseur avec un poste secondaire peut encore être déplacé pour attaquer. Un camp sans attaquant disponible passe la main. L'équipe fantôme (nombre impair de managers) joue seule. Carton rouge et blessure ne se posent que sur un joueur actif du terrain (jamais sur un remplaçant ni un joueur grisé) ; s’il n’y en a plus, l’effet attend l’entrée d’un remplaçant.

Le système de jeu ne change plus en cours de match ; les cartes Staff se jouent avant une attaque ou une défense (les cartes « relance » donnent désormais +1 par relance).

Victoire = 3 points, nul = 1, défaite = 0. Départage : différence de buts, puis buts marqués.

### Blessures

Les blessures et les expulsions n'existent **que par les dés du match** (dé 1 : blessure légère = ce match, blessure grave = toute la saison **et −1 à la note du joueur**, carton rouge = ce match et le suivant). Il n'y a **aucune blessure aléatoire** en fin de match. Les cartes Staff « Kinésithérapeute » et « Médecin du sport » ont été supprimées.

## Notes pour les développeurs

- Toute la logique à hasard et toutes les écritures sont dans la fonction Edge `supermanager-engine` (le client ne peut pas tricher avec les dés).
- Les tactiques et compositions restent privées jusqu'à la résolution (table `supermanager_choices`, lisible uniquement par son auteur).


### Cartes Staff (Coaching)

Quand un manager choisit le Coaching pendant l'investissement (choix **gratuit, définitif et exclusif** : il grise les autres améliorations), on lui propose **2 cartes Staff** tirées au hasard parmi 20. Il peut en **acheter 0 ou 1** (de 10 à 30 M€) et ne paie **que la carte choisie** ; sans carte, rien n'est facturé. La carte reste à lui **tant qu'il ne l'a pas jouée** : elle se **joue pendant le match en direct**, avant son lancer de dés, une par confrontation. Effets : bonus/malus sur le milieu, l'attaque ou la défense (de +1 à +4), relance d'une ou deux confrontations perdues, victoire en cas d'égalité, ou victoire en cas d'égalité en attaque.


## Saison aller-retour, spectateur et Mini-Mercato

- **Calendrier** : chaque manager affronte chacun des autres **une fois à l'aller**, puis **une fois au retour** (plus d'équipe fantôme). À 3 joueurs : aller J1-J2, J1-J3, J2-J3, puis retour dans le même ordre. Les matchs d'une même journée se jouent en parallèle.
- **Spectateur** (nombre impair de managers) : le manager qui ne joue pas la journée est prêt d'office et assiste au match. **Une fois par match**, il clique sur un titulaire d'une des deux équipes : ce joueur gagne **+1** pour le reste de ce match (une fenêtre prévient tout le monde et nomme le manager). À son **prochain match**, ce même joueur aura **−1** (uniquement pour ce match).
- **Mini-Mercato** (entre l'aller et le retour) : chaque manager peut proposer un joueur à **prix fixe** à tout le monde (le premier qui accepte l'achète) ou faire une offre d'**échange** à un manager précis : un ou plusieurs joueurs + de l'argent contre un ou plusieurs joueurs + de l'argent (acceptée ou refusée par le destinataire). Après un accord, chaque club garde 11 à 22 joueurs dont un gardien, et personne n'est dans le rouge. Les matchs retour commencent quand tous les managers ont cliqué sur « J'ai terminé ». Sur l'accueil, deux boutons fixes : **Entrer dans le Mini Mercato** (ouvre une grande fenêtre) et **Terminer le Mini Mercato**. La fenêtre : à gauche (1/4) le marché des transferts (bouton coloré = vert vente, orange prêt + obligation, jaune prêt + option, bleu clair prêt simple) ; au centre (2/4) mon équipe en haut et les équipes adverses en bas ; à droite (1/4) l'offre construite selon la sélection (vente, achat, prêt, échange) puis les offres reçues et faites.
- **Mercato** (intersaison, étape 8) : même écran que le Mini-Mercato (ventes, échanges, prêts), avec les mêmes bonus de prêt qu'au Mini-Mercato. Il précède le **Dernier jour du mercato** (étape 9) puis la **Saison** (étape 10).
- **Prêts** (Mini-Mercato, **3 joueurs prêtés et 3 joueurs empruntés au maximum par saison et par manager**, comptés séparément) : un manager demande un joueur d'un autre en prêt pour la saison (au Mini-Mercato, le propriétaire peut aussi proposer son joueur en prêt à un manager ou à tout le marché), sans option, avec option ou avec obligation d'achat (prix proposé par le demandeur). Si le propriétaire accepte, le joueur gagne **+2** (prêt simple, Mercato) ou **+1** (prêt simple au Mini-Mercato ; option / obligation). En fin de saison : sans option il rentre ; obligation = achat automatique (sinon retour) ; option = l'emprunteur choisit. En fin de saison — Mercato : simple **+0** ; option levée **+1**, rendue **+2** ; obligation **+2**. Mini-Mercato : simple **+0** ; option levée **+0**, rendue **+1** ; obligation **+1**. Un joueur prêté ne peut être ni vendu ni échangé. Note max 10.


## Page « Règles » dans le jeu

Le bouton « 📖 Règles » ouvre les règles complètes (`js/rules.js`) : sommaire, illustrations et **champ de recherche**. Le bouton « Classement » du bandeau a été supprimé (le classement reste dans l'onglet du même nom).

## Spectateur en match en direct

Le manager qui ne joue pas la journée regarde le match ; **une fois par match** il clique sur un titulaire d'une des deux équipes pour lui donner **+1** (action `live_spec`). Ce joueur aura **−1** à son prochain match (`state.specPen`).

## Interface : attente des managers et boutons d'action

- Partout où le jeu attend la validation des managers (finances, entraînement, recrutement, investissements, Mini-Mercato, formation), l'état de chacun est affiché dans une **barre en haut de page** (« Modifier mes choix » pour reprendre, bouton de forçage pour l'hôte). Les anciens panneaux d'attente ont été supprimés.
- Les **boutons verts qui font avancer la partie** sont fixés **en bas, au centre** de la zone principale (`.actbar`).
- Mini-Mercato : l'onglet « Faire offre » propose **achat / prêt avec option / prêt avec obligation / prêt simple** ; une offre ciblée sur un manager apparaît dans « Offres reçues », une offre ouverte à tous sur le marché.
- **Coup de pouce (Mini-Mercato)** : à l'ouverture, le dernier du classement (points, puis différence de buts, puis buts marqués ; tirage au sort en cas d'égalité parfaite) reçoit sur son marché 1 à 3 joueurs libres aléatoires de note 2 à 7, achetables au prix de leur carte (`state.mini.help`, action `mini_buy_free`). Les autres managers ne les voient pas.


## Mode solo : 1 humain contre 3 managers IA
- Onglet « 🤖 Jouer en solo » (après « Rejoindre avec un code ») : on choisit le niveau de l'IA — **Faible (25 %)**, **Moyen (50 %)**, **Fort (75 %)**, **Légendaire (100 %)** —, son club, le budget, la gloire et le mode (joueurs fictifs/réels, un ou plusieurs championnats). La partie démarre aussitôt.
- Les 3 managers IA sont toujours : **Alexandre** (Football Champagne), **Thomas** (Les Manchots Empereurs) et **David** (Team OG).
- Le niveau ne joue **que sur les matchs** (composition et jeu en direct) : à chaque décision, l'IA applique sa stratégie complète avec une probabilité de 25 / 50 / 75 / 100 % ; sinon elle joue de façon basique. Partout ailleurs (draft, finances, entraînement, recrutement, investissements, offres, prêts, enchères, remplacements en match exceptés), elle joue au niveau maximal, aussi efficace et détaillée qu'un humain.
- Stratégie complète : draft selon les besoins de postes et les liens (club / pays) ; couleurs ; dés ; entraînement au meilleur rapport gain / coût ; recrutement ; investissements (stade d'abord) ou Coaching ; **réserve de trésorerie** calculée sur la masse salariale (ventes forcées maîtrisées, achats sur le marché des invendus) ; **Mini-Mercato et Mercato** : propositions ciblées pour renforcer le onze et les liens (achats, échanges avec prime, ventes du banc) ; **dernier jour du mercato** : enchères plafonnées par l'apport au onze et le budget ; **match** : meilleur onze/formation, tactique, capitaine, choix d'attaque/défense (l'ensemble le moins coûteux qui gagne), cartes Staff, Boost, dés, VAR, remplacement des blessés.
- Règle des offres : l'IA **accepte** une offre si elle est intéressante pour elle, mais la **refuse** si elle profite davantage à l'autre manager qu'à elle‑même — même si elle est très intéressante pour l'IA. Les offres refusées sont retirées et signalées dans le journal ; l'IA répond aux dernières offres du joueur avant de clôturer le Mini-Mercato.
- Technique : les IA sont des comptes techniques (`b07a1e00-…`), leurs coups passent par le même moteur que ceux d'un joueur (`bot_tick`, appelé toutes les 2,5 s par le client) ; elles ne prêtent ni n'empruntent.

- Prêts : les IA demandent, proposent, acceptent et refusent des prêts (même règle que les offres : gain pour elle ET pas plus avantageux pour l'autre), décident des options d'achat en fin de saison. Niveaux : Faible = stratégie basique (pas de cartes Staff/dés/VAR), Moyen +cartes/dés/VAR, Fort +remplacements, Légendaire = recherche plus large et aucun hasard.

### Rythme des IA sur le marché des transferts
Pendant le Mercato / Mini-Mercato, chaque IA consulte le marché environ toutes les 2 minutes : elle répond aux offres (dirigées ou ouvertes à tous) et aux prêts qui l'intéressent selon l'apport à son onze et ses finances, et poste de nouvelles offres (achats, ventes ouvertes, prêts ouverts). Dès que les humains ont terminé, elles ne se font plus attendre.

### Valeur marchande évolutive
Le prix de base d'un joueur dépend de sa note. Mais dès qu'un joueur est vendu seul contre de l'argent (offre acceptée), remporté aux enchères du Mercato ou acheté à la fin d'un prêt, **le prix payé devient sa nouvelle valeur marchande** (affichée sur sa carte, bornée entre 30 % et 300 % du prix de base). C'est une estimation : on peut proposer moins, et une IA qui juge qu'un joueur ne lui apporte rien (ni onze, ni liens, ni équilibre) accepte de le céder à prix réduit, ou le propose à tous à environ 60 % de sa valeur. La vente rapide au club fantôme (50 %) et le recrutement restent basés sur le prix de base.

### Date de début d'un salon public
À la création d'un salon public, l'hôte peut programmer une **date de début** (facultative, au plus 90 jours). Elle apparaît dans la liste des salons et dans le salon ; l'hôte ne peut pas lancer la partie avant cette date (le bouton s'active dès qu'elle est atteinte).

## Nouveautés (mise à jour des règles)

- **Prêts** : 3 joueurs prêtés et 3 empruntés maximum par saison et par manager (comptés séparément). Bonus de note — Mercato : simple +2 puis +0 ; option +1 puis +1 (levée) ou +2 (rendu) ; obligation +1 puis +2. Mini-Mercato : simple +1 puis +0 ; option +1 puis +0 (levée) ou +1 (rendu) ; obligation +1 puis +1.
- **Mercato / Mini-Mercato** : même écran (vente, échange, prêt). Le journal distingue toujours les deux.
- **Contre-offre** (bouton ↔) : sur une offre reçue où l'argent n'est que d'un seul côté, on peut proposer un autre montant ; elle remplace l'offre d'origine.
- **Game Changer** : 20 cartes. Jouable une fois ; sinon déclenchée d'office au dernier appel du poste concerné (ou dernier appel doublé). Les cartes du gardien se déclenchent dès que le gardien défend.
- **Parcours du joueur** : dans Effectif, un clic sur un joueur affiche son historique par saison (club, note, prix, événement).
- **Hors de son poste** : la note prend la couleur du poste occupé, entourée de la couleur du poste d'origine.
- **« Modifier mes choix »** n'est plus possible une fois que tous les managers ont validé.
- **Fin de partie** : animation des 10 records (toutes saisons confondues), rejouable (« 🎬 Revoir l'animation »), records affichés sur l'Accueil. La partie est archivée (filtre En cours / Archivé) : consultable mais sans nouvelle saison. En solo, après l'animation : continuer en doublant la gloire cible (+8 saisons) ou terminer.
- **Rapport sur l'adversaire** (Accueil, avant un match) : dernière formation avec liens, 5 derniers résultats, 5 dernières confrontations, 3 meilleurs joueurs, classement saison et gloire.
- **Compositions** : bouton 💾 pour enregistrer par-dessus une composition existante.
- **IA Fort / Légendaire** : onze optimisé « notes + liens », brassard de capitaine déplacé quand le capitaine est grisé, remplacements ciblés liens (Légendaire), draft qui valorise davantage les liens.
- **Game Changer** : bouton désactivé (carte non consommée) si elle ne profite à aucun joueur sélectionné.
- **Salons** : 3 salons ouverts et 15 parties non terminées max par hôte ; 5 mots de passe erronés = blocage 10 min ; chat limité à 500 caractères.


## Modes optionnels (choisis à la création)
- **Centre de formation (étape « Formation »)** : voir la section dédiée (investissement à 4 niveaux, phase entre Recrutement et Investissements).
- **Retraités** : (les cartes « JR » ne prennent jamais leur retraite et perdent leur « JR » dès qu'elles atteignent la note 6) à partir de la saison 3, 0 (30 %), 1 (60 %) ou 2 (10 %) joueurs par équipe, de note supérieure à 6, jouent leur dernière saison (+2, contour gris, **intouchables : ni vendus (club fantôme ou manager), ni échangés, ni prêtés, ni acceptés au centre de formation**). En fin de saison ils quittent leur club ; la carte revient en jeu « NOM JR » avec note ÷ 3 (arrondie au plus bas), accessible uniquement via le centre de formation.
- Les parties déjà en cours ont les deux modes activés.

- **Archiver / Réactiver** : le créateur peut archiver une partie depuis « Mes parties » (🗄) : plus personne ne peut jouer, l'animation de fin de partie se débloque. Bouton « ▶ Réactiver » (créateur seulement, à côté de Supprimer) : la partie reprend là où elle s'était arrêtée.

### Centre de formation (détail)
Étape « Formation » entre Recrutement et Investissements. Au début de l'étape, des jeunes sont proposés ; le manager remplit les places du centre avec des jeunes proposés ou des joueurs de son effectif de note 1 à 5 (hors prêtés et retraités). Les jeunes non retenus sont remis en jeu. Hors des 22, indisponibles pour les matchs, salaire payé. Bonus de note en fin de saison selon la place ; revente possible (💰) à un pourcentage de la valeur estimée, pendant l'intersaison.

| Niveau | Jeunes proposés | Places (bonus fin de saison) | Revente |
|---|---|---|---|
| Gratuit | 1 : note 1-2 | P1 +1 | 70 % |
| 20 M€ | 2 : notes 1-2 et 2-3 | P1 +1, P2 +2 | 85 % |
| 35 M€ | 2 : notes 2-3 et 3-4 | P1 +1, P2 +2, P3 +2 | 100 % |
| 50 M€ | 2 : notes 2-4 et 3-5 | P1 +2, P2 +2, P3 +3 | 120 % |
