# SuperManager — règles du jeu

SuperManager est un jeu de gestion de club de football, de 2 à 6 managers, joué tour par tour.
Il s'inspire du genre « football manager de table » (alternance intersaison / saison, dés, cartes d'événements) avec des règles, des noms et des contenus **originaux** : tous les clubs et joueurs sont fictifs et générés à chaque partie.

## But du jeu

Faire de ton club le plus glorieux. Après chaque saison, les clubs gagnent des **points de gloire** selon leur classement (10 / 6 / 4 / 2 / 1 / 0). La partie s'arrête quand un manager :

- atteint la **gloire cible** (40 par défaut, réglable de 20 à 100), ou
- remporte **3 titres** de champion.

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

### 2. Intersaison (5 étapes)

1. **Bilan et finances** (un écran récapitulatif, sauf avant la saison 1 ; il affiche le classement de la saison et le détail de tes comptes) : revenus = 20 M€ + 5 M€ par niveau de stade + prime de classement (12 / 9 / 7 / 5 / 3 / 2 M€) ; salaires = somme des notes de l'effectif ÷ 5.
2. **Entraînement** : tu entraînes 1 + niveau du centre d'entraînement joueurs (coût : 1,5 M€ × nouvelle note, payé quoi qu'il arrive). Pour chaque joueur, **2 dés** sont lancés : total ≤ note du joueur → **+0** ; total au-dessus de sa note et jusqu'à 10 → **+1** ; total de 11 → **−1** ; total de 12 → **+2**. Note max : 10.
3. **Recrutement** : tes recruteurs te proposent des joueurs **aléatoires** : tu as 1 tirage + 1 par niveau de recruteurs. Pour chaque tirage, tu **choisis le poste** (GK, DEF, MID ou ATT), tu découvres la note, puis tu peux l'acheter (note² ÷ 4 M€) ou non. Chaque manager reçoit des joueurs différents. Tu peux aussi vendre des joueurs (moitié de leur valeur). Effectif max : 22.
4. **Investissements** : **2 améliorations au maximum parmi 4** par intersaison (niveau 3 max) — coût 20, 35 puis 50 M€.
   - *Stade* : +5 M€ de revenus par niveau.
   - *Centre d'entraînement* : +1 joueur entraîné.
   - *Recruteurs* : +1 tirage de joueur.
   - *Coaching* : avant chaque match, tu te vois proposer des **cartes Staff** (2 au niveau 1, 3 au niveau 2, 4 au niveau 3).
5. **Dernier jour du mercato** : enchères en direct. Chaque manager choisit à son tour un poste ; un joueur de ce poste (note de **1 à 10**, au hasard) est mis aux enchères pendant **30 secondes**. Dans les 10 dernières secondes, chaque nouvelle enchère remet le chrono à 10 secondes, jusqu'à ce qu'il y ait un gagnant, qui paie son offre. Sans enchère, le joueur repart sans club. L'ordre des tours est Joueur 1, 2, 3… puis **Joueur 1 rejoue** : lui seul a 2 tours. À chaque nouvelle saison, l'ordre tourne (le Joueur 1 devient le dernier, le Joueur 2 devient Joueur 1…).

### 3. Saison

5 journées. Chaque journée, les managers sont appariés (calendrier en rotation). Avec un nombre impair de managers, l'un d'eux affronte une **équipe fantôme** dont le niveau augmente de 1 chaque saison.

Avant chaque match, chaque manager choisit **en secret** :

- une **formation** : 4-3-3, 4-4-2, 3-5-2, 4-5-1, 3-4-3 ou 5-3-2 ;
- une **composition** de 11 joueurs (gardien + lignes). Un joueur hors de son poste perd 2 points de note (3 dans les buts) ;
- une **tactique**.

| Tactique | Milieu | Quand tu attaques | Quand tu défends |
|---|---|---|---|
| Offensif | 0 | +2 | −2 |
| Défensif | 0 | −2 | +2 |
| Équilibré | +1 | 0 | 0 |
| Contrôle | +2 | −1 | −1 |

Chaque manager tire aussi une **carte événement** (bonus ou malus sur une ligne : « Coup de génie », « Gaffe du gardien », etc.).

### Le match : trois tiers (rejoué étape par étape)

Une fois que tous les managers ont validé, chacun voit un **replay** du match en 9 étapes : compositions sur le terrain, tactiques et cartes dévoilées, puis chaque confrontation en deux temps (calcul, puis lancer des dés), et enfin le score, les blessures et les autres matchs de la journée. Les matchs restent consultables ensuite dans l'onglet « Résultats & replays ».

Un match se joue en trois confrontations. Dans chacune, chaque camp obtient :

> **puissance de la ligne + tactique + carte + 2 dés à six faces**

Le plus haut total gagne la confrontation et marque **un but** (égalité : pas de but).

1. **Milieu contre milieu** ;
2. **Attaque de A contre défense de B** ;
3. **Attaque de B contre défense de A**.

Puissance des lignes (notes effectives) : milieu = moyenne × 2, attaque = moyenne × 2, défense = moyenne des défenseurs × 1,5 + note du gardien × 0,5. Chaque joueur au-delà de 3 sur une ligne ajoute 1 (la formation compte donc).

Victoire = 3 points, nul = 1, défaite = 0. Départage : différence de buts, puis buts marqués.

### Blessures

Après chaque match, un dé à 12 faces : sur un résultat ≤ 4 − niveau médical, un titulaire au hasard se blesse pour 1 à 3 matchs. Les blessures guérissent entre les saisons.

## Notes pour les développeurs

- Toute la logique à hasard et toutes les écritures sont dans la fonction Edge `supermanager-engine` (le client ne peut pas tricher avec les dés).
- Les tactiques et compositions restent privées jusqu'à la résolution (table `supermanager_choices`, lisible uniquement par son auteur).


### Cartes Staff (Coaching)

Avant chaque match, un manager qui a investi dans le Coaching voit des cartes Staff tirées au hasard parmi 20. Il peut en **acheter** (coût payé au moment du match, de 10 à 30 M€) : leur effet ne vaut que pour ce match. Effets : bonus/malus sur le milieu, l'attaque ou la défense (de +1 à +4), relance d'une ou deux confrontations perdues, victoire en cas d'égalité, ou aucune blessure après le match. Les blessures arrivent désormais sur un 1-3 d'un dé à 12 (25 %) pour tout le monde.
