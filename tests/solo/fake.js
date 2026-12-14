const DEFAULTS = {
  supermanager_games: () => ({ id: crypto.randomUUID(), status: "lobby", phase: "lobby", season: 0, round: 0, settings: {}, state: {}, version: 0, created_at: new Date().toISOString(), updated_at: new Date().toISOString() }),
  supermanager_game_players: () => ({ color: "#4f8cff", budget: 0, gloire: 0, titles: 0, season_pts: 0, season_gf: 0, season_ga: 0, ready: false, lvl_stadium: 0, lvl_training: 0, lvl_scouting: 0, lvl_academy: 0, lvl_medical: 0, formation: "4-3-3" }),
  supermanager_players: () => ({ id: crypto.randomUUID(), injured: 0, is_star: false, banned: false, academy: false, retiring: false, academy_slot: null }),
  supermanager_choices: () => ({ payload: {} }),
  supermanager_matches: () => ({ id: ++DEFAULTS._m, goals_home: 0, goals_away: 0, detail: {} }),
};
DEFAULTS._m = 0;
const db = (globalThis.__FDB ??= {});
const tbl = (n) => (db[n] ??= []);
const get = (row, col) => (col.includes("->>") ? col.split("->>").reduce((o, k, i) => (i === 0 ? row[k] : o?.[k]), null) : row[col]);
class Q {
  constructor(t) { this.t = t; this.op = null; this.f = []; this.ret = false; this.ord = null; this.lim = null; this.mode = null; }
  select() { if (!this.op) this.op = "select"; else this.ret = true; return this; }
  insert(r) { this.op = "insert"; this.p = r; return this; }
  update(p) { this.op = "update"; this.p = p; return this; }
  delete() { this.op = "delete"; return this; }
  upsert(r, o) { this.op = "upsert"; this.p = r; this.o = o || {}; return this; }
  eq(c, v) { this.f.push((r) => get(r, c) === v); return this; }
  in(c, a) { this.f.push((r) => a.includes(get(r, c))); return this; }
  order(c, o) { this.ord = [c, o?.ascending !== false]; return this; }
  limit(n) { this.lim = n; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }
  single() { this.mode = "single"; return this; }
  then(res, rej) { return Promise.resolve().then(() => this.run()).then(res, rej); }
  run() {
    const rows = tbl(this.t), def = DEFAULTS[this.t] || (() => ({}));
    let out = [];
    const match = (r) => this.f.every((f) => f(r));
    if (this.op === "select") out = rows.filter(match);
    else if (this.op === "insert") { for (const p of [].concat(this.p)) { const r = { ...def(), ...structuredClone(p) }; rows.push(r); out.push(r); } }
    else if (this.op === "update") { for (const r of rows.filter(match)) { Object.assign(r, structuredClone(this.p)); out.push(r); } }
    else if (this.op === "delete") { for (const r of rows.filter(match)) { rows.splice(rows.indexOf(r), 1); out.push(r); } }
    else if (this.op === "upsert") {
      const keys = this.t === "supermanager_choices" ? ["game_id", "user_id", "key"] : ["id"];
      for (const p of [].concat(this.p)) {
        const ex = rows.find((r) => keys.every((k) => r[k] === p[k]));
        if (ex) { if (!this.o.ignoreDuplicates) { Object.assign(ex, structuredClone(p)); out.push(ex); } }
        else { const r = { ...def(), ...structuredClone(p) }; rows.push(r); out.push(r); }
      }
    }
    if (this.ord) { const [c, asc] = this.ord; out = [...out].sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1)); }
    if (this.lim != null) out = out.slice(0, this.lim);
    out = structuredClone(out);
    if (this.op !== "select" && !this.ret) return { data: null, error: null };
    if (this.mode === "maybe") return { data: out[0] ?? null, error: null };
    if (this.mode === "single") return out[0] ? { data: out[0], error: null } : { data: null, error: { message: "no rows" } };
    return { data: out, error: null };
  }
}
export const createClient = () => ({ from: (t) => new Q(t), auth: { getUser: async () => ({ data: { user: null }, error: {} }) } });
export const __db = db;
