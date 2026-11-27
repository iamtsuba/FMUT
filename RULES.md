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
Draft  →  [ Intersaison → Saison ] × N
```

Chaque phase est **simultanée** : tout le monde fait ses choix en parallèle, puis clique sur « Prêt ». Dès que tous les managers sont prêts, la phase est résolue. On peut jouer en direct ou chacun à son rythme (l'état est sauvegardé) ; l'hôte peut forcer la suite si quelqu'un tarde.

### 1. Draft

- Le pool contient 16 × (nombre de managers) + 8 joueurs fictifs, notés de 3 à 9.
- Draft « en serpent » : l'ordre s'inverse à chaque tour.
- Chaque manager constitue un effectif de **16 joueurs : 2 gardiens, 5 défenseurs, 5 milieux, 4 attaquants**.
- Budget de départ : 120 M€ (réglable de 60 à 300).

### 2. Intersaison (5 étapes)

1. **Bilan et finances** (un écran récapitulatif, sauf avant la saison 1 ; il affiche le classement de la saison et le détail de tes comptes) : revenus = 20 M€ + 5 M€ par niveau de stade + prime de classement (12 / 9 / 7 / 5 / 3 / 2 M€) ; salaires = somme des notes de l'effectif ÷ 5.
2. **Entraînement** : fais progresser de +1 un nombre de joueurs égal à 1 + niveau du centre d'entraînement. Coût : 1,5 M€ × nouvelle note. Note max : 10.
3. **Recrutement** : signe jusqu'à 1 + niveau des recruteurs agents libres, au prix de leur valeur (note² ÷ 4 M€). Tu peux aussi vendre des joueurs (moitié de leur valeur). Effectif max : 22. Les managers les moins bien classés la saison précédente sont servis en premier.
4. **Investissements** : une amélioration par bâtiment (niveau 3 max) — coût 20, 35 puis 50 M€.
   - *Stade* : +5 M€ de revenus par niveau.
   - *Centre d'entraînement* : +1 joueur entraîné.
   - *Recruteurs* : +1 signature.
   - *Centre médical* : moins de blessures.
5. **Deadline day** : un joueur exceptionnel (note 9 ou 10) est mis aux enchères. Offres secrètes, la plus haute gagne ; en cas d'égalité, le moins bien classé l'emporte.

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
