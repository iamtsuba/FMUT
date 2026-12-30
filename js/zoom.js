// Petits écrans PC (ex. 1366×768, ou Windows à 125 %) : toute l'interface est réduite pour garder la mise en page prévue pour ~1500×800.
// On corrige aussi les coordonnées (getBoundingClientRect, souris, innerWidth…) pour que tout le code reste cohérent.
const REF_W = 1500, REF_H = 800, MIN_Z = 0.55;
const desc = (o, k) => Object.getOwnPropertyDescriptor(o, k);
const iw = desc(window, "innerWidth").get, ih = desc(window, "innerHeight").get;
export let Z = 1;
const calc = () => {
  const w = iw.call(window), h = ih.call(window);
  if (w <= 900) return 1; // mobile : jamais
  const z = Math.max(MIN_Z, Math.min(1, w / REF_W, h / REF_H));
  return z > 0.92 ? 1 : +z.toFixed(3);
};
function apply() {
  Z = calc();
  const r = document.documentElement;
  r.style.zoom = Z === 1 ? "" : String(Z);
  r.style.setProperty("--vh", Z === 1 ? "1vh" : `${(1 / Z).toFixed(4)}vh`);
  r.style.setProperty("--vw", Z === 1 ? "1vw" : `${(1 / Z).toFixed(4)}vw`);
  r.classList.toggle("pczoom", Z !== 1);
}
Object.defineProperty(window, "innerWidth", { get: () => iw.call(window) / Z, configurable: true });
Object.defineProperty(window, "innerHeight", { get: () => ih.call(window) / Z, configurable: true });
const gbr = Element.prototype.getBoundingClientRect;
Element.prototype.getBoundingClientRect = function () {
  const r = gbr.call(this);
  return Z === 1 ? r : new DOMRect(r.x / Z, r.y / Z, r.width / Z, r.height / Z);
};
for (const k of ["clientX", "clientY", "pageX", "pageY", "x", "y", "offsetX", "offsetY"]) {
  const d = desc(MouseEvent.prototype, k);
  if (d?.get) Object.defineProperty(MouseEvent.prototype, k, { get() { const v = d.get.call(this); return Z === 1 ? v : v / Z; }, configurable: true });
}
const efp = document.elementFromPoint.bind(document);
document.elementFromPoint = (x, y) => efp(x * Z, y * Z);
apply();
window.addEventListener("resize", apply);
