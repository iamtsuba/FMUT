// Traduction FR -> EN à la volée : le jeu est écrit en français ; en mode anglais, chaque texte affiché
// est traduit grâce au dictionnaire (js/i18n_en.js). Les textes dynamiques utilisent des motifs « {} ».
import { EN } from "./i18n_en.js";

export function getLang() {
  let l = null; try { l = localStorage.getItem("sm_lang"); } catch {}
  if (l === "fr" || l === "en") return l;
  return (navigator.language || "fr").toLowerCase().startsWith("fr") ? "fr" : "en";
}
export const isEn = () => getLang() === "en";

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ENL = new Map(), PATS = [];
for (const [k, v] of Object.entries(EN)) {
  ENL.set(k.toLowerCase(), v);
  if (!k.includes("{}")) continue;
  const lits = k.split("{}").filter((x) => x.trim().length >= 2);
  if (!lits.length) continue;
  const lit = lits.sort((a, b) => b.length - a.length)[0];
  PATS.push({ short: k.replace(/\{\}/g, "").length < 14, lit, re: new RegExp("^" + k.split("{}").map(esc).join("(.*?)") + "$"), en: v, w: k.replace(/\{\}/g, "").length });
}
PATS.sort((a, b) => b.w - a.w);

const caseLike = (src, out) => (src === src.toUpperCase() && /[A-ZÀ-Ý]/.test(src) ? out.toUpperCase() : /^[A-ZÀ-Ý]/.test(src) ? out.charAt(0).toUpperCase() + out.slice(1) : out);

function tr1(core, depth) {
  let o = EN[core];
  if (o !== undefined) return o;
  o = ENL.get(core.toLowerCase());
  if (o !== undefined) return caseLike(core, o);
  for (const p of PATS) {
    if (!core.includes(p.lit)) continue;
    const m = p.re.exec(core);
    if (!m) continue;
    if (p.short && m.slice(1).some((c) => /\p{L}{3,}\s+\p{L}{3,}/u.test(c))) continue;
    let i = 0;
    return p.en.replace(/\{(\d*)\}/g, (_, d) => { const c = m[d ? +d : ++i] ?? ""; return depth < 4 ? tr1(c, depth + 1) : c; });
  }
  if (depth < 3) {
    for (const [sep, join] of [[/(?<=[.!?…])\s+/, " "], [/ · /, " · "], [/ — /, " — "], [/\s*\n\s*/, " "]]) {
      const parts = core.split(sep);
      if (parts.length > 1) { const t = parts.map((x) => tr1(x, depth + 1)); if (t.some((x, i) => x !== parts[i])) return t.join(join); }
    }
    const m3 = /^([^\p{L}\p{N}{]+)(.+)$/u.exec(core); // préfixe emoji / symbole
    if (m3) { const t = tr1(m3[2], depth + 1); if (t !== m3[2]) return m3[1] + t; }
    const m2 = /^(.*?)([\s:…!?.]+)$/.exec(core); // ponctuation finale
    if (m2 && m2[1]) { const t = tr1(m2[1], depth + 1); if (t !== m2[1]) return t + m2[2]; }
  }
  return core;
}

const cache = new Map();
export function tr(s) {
  if (!isEn() || typeof s !== "string") return s;
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), core = m[2].replace(/\s+/g, " ");
  if (!/[A-Za-zÀ-ÿ]/.test(core) && !/\d,\d/.test(core)) return s;
  let out = cache.get(core);
  if (out === undefined) { out = tr1(core, 0).replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2").replace(/\b(\d+)(?:er|ère|e|ème)\b/g, (_, n) => n + (/1[123]$/.test(n) ? "th" : { 1: "st", 2: "nd", 3: "rd" }[n.slice(-1)] || "th")); cache.set(core, out); }
  return out === core ? s : m[1] + out + m[3];
}

// ---- Application au DOM ----
const origT = new WeakMap(), lastT = new WeakMap(); // nœud texte -> texte FR / dernière sortie
function doText(n) {
  const cur = n.data;
  if (isEn()) {
    if (origT.has(n) && lastT.get(n) === cur) return;
    const out = tr(cur);
    if (out !== cur) { origT.set(n, cur); lastT.set(n, out); n.data = out; }
  } else if (origT.has(n) && lastT.get(n) === cur) { n.data = origT.get(n); origT.delete(n); }
}
const ATTRS = ["placeholder", "title", "aria-label", "alt"];
function doAttrs(el) {
  if (!el.getAttribute) return;
  const st = el.__tr || (el.__tr = {});
  for (const a of ATTRS) {
    const cur = el.getAttribute(a);
    if (cur == null) continue;
    const s = st[a];
    if (isEn()) {
      if (s && s.out === cur) continue;
      const out = tr(cur);
      if (out !== cur) { st[a] = { fr: cur, out }; el.setAttribute(a, out); }
    } else if (s && s.out === cur) { el.setAttribute(a, s.fr); delete st[a]; }
  }
}
const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA"]);
function walk(root) {
  if (root.nodeType === 3) return doText(root);
  if (root.nodeType !== 1 || SKIP.has(root.tagName)) return;
  doAttrs(root);
  for (let c = root.firstChild; c; c = c.nextSibling) walk(c);
}
let obs = null;
function run(fn) { fn(); obs?.takeRecords(); }
export function retranslateAll() { run(() => walk(document.body)); }
export function setLang(l) {
  try { localStorage.setItem("sm_lang", l); } catch {}
  document.documentElement.lang = l;
  retranslateAll();
}
export function initI18n() {
  document.documentElement.lang = getLang();
  obs = new MutationObserver((recs) => {
    run(() => {
      for (const r of recs) {
        if (r.type === "childList") r.addedNodes.forEach(walk);
        else if (r.type === "characterData") doText(r.target);
        else if (r.type === "attributes") doAttrs(r.target);
      }
    });
  });
  obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  retranslateAll();
}
