import { DB, E } from "./lib.mjs";
const u = { id: "11111111-1111-4111-8111-111111111111", email: "t@x.fr" };
for (const k of Object.keys(DB)) delete DB[k];
DB.supermanager_profiles = [{ user_id: u.id, display_name: "T" }];
const t = (m) => console.log(m);
try { await E.handle(u, { action: "create_game", clubName: "A", settings: { visibility: "public", startAt: Date.now() - 3600000 } }); t("FAIL passé accepté"); } catch (e) { t("passé refusé: " + e.message); }
const r = await E.handle(u, { action: "create_game", clubName: "A", settings: { visibility: "public", startAt: Date.now() + 3600000 } });
t("créé " + r.code + " startAt=" + DB.supermanager_games[0].settings.startAt);
// 2e joueur
const v = { id: "22222222-2222-4222-8222-222222222222", email: "v@x.fr" };
DB.supermanager_profiles.push({ user_id: v.id, display_name: "V" });
await E.handle(v, { action: "join_game", code: r.code, clubName: "B" });
try { await E.handle(u, { action: "start_game", gameId: r.gameId }); t("FAIL lancement avant date"); } catch (e) { t("lancement bloqué: " + e.message); }
DB.supermanager_games[0].settings.startAt = Date.now() - 1000;
await E.handle(u, { action: "start_game", gameId: r.gameId }); t("lancement après date: " + DB.supermanager_games[0].status + "/" + DB.supermanager_games[0].phase);
