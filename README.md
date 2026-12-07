# Football Manager Ultimate Team (FMUT)

Jeu web de gestion de club de football, **2 à 6 joueurs**, tour par tour (asynchrone, avec mise à jour en direct quand tout le monde est en ligne). Règles : voir [RULES.md](RULES.md).

## Architecture

| Couche | Détail |
|---|---|
| Front | HTML / CSS / JS statique (aucun build), conçu pour grand écran (PC) — cartes de joueurs, terrain, replay de match |
| Base | Supabase (projet TsubaGames), tables préfixées `supermanager_` |
| Moteur | Fonction Edge `supabase/functions/supermanager-engine/index.ts` (dés, tirages, résolution des phases) |
| Sécurité | RLS : les clients lisent leur partie, aucune écriture directe ; tactiques secrètes |
| Temps réel | Supabase Realtime sur parties, joueurs, effectifs, matchs et journal |

### Tables

`supermanager_profiles`, `supermanager_games`, `supermanager_game_players`, `supermanager_players`, `supermanager_choices` (choix secrets), `supermanager_matches`, `supermanager_log`.

## Lancer en local

```bash
python3 -m http.server 8000   # puis http://localhost:8000
```

La config Supabase (clé publishable) est dans `js/config.js`.

## Déployer

- **Site** : n'importe quel hébergeur statique (GitHub Pages, Cloudflare Pages…).
- **Moteur** : `supabase functions deploy supermanager-engine` (ou via le tableau de bord / MCP Supabase).
