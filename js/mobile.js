// FMUT — couche MOBILE : barre d'onglets en bas, tiroirs (club, journal, menu).
// Appelée à la fin de render(). Sur PC (> 900 px) elle retire tout : aucun effet.
const MQ = window.matchMedia("(max-width: 900px)");
let openGSet = null, openForm = null;
let sheet = null; // null | "club" | "log" | "more"
const $ = (s) => document.querySelector(s);
const clickQ = (s) => { const e = $(s); if (e) e.click(); };

function setSheet(s) {
  sheet = sheet === s ? null : s;
  paint();
}
function paint() {
  document.body.classList.toggle("msh-club", sheet === "club");
  document.body.classList.toggle("msh-log", sheet === "log");
  document.body.classList.toggle("msh-more", sheet === "more");
  document.querySelectorAll("#mbar [data-m]").forEach((b) => {
    const k = b.dataset.m;
    b.classList.toggle("on", sheet ? k === sheet || (k === "more" && sheet === "log") : k === (document.body.dataset.mtab || "play"));
  });
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-m]");
  if (!b) { if (e.target.id === "mback") { sheet = null; paint(); } return; }
  const k = b.dataset.m;
  if (k === "play" || k === "squad") { sheet = null; clickQ(`.tabs [data-tab="${k}"]`); paint(); return; }
  if (k === "form") { sheet = null; paint(); openForm ? openForm() : clickQ(".ftile[data-act=openform]"); return; }
  if (k === "club" || k === "more" || k === "log") { setSheet(k); return; }
  if (k.startsWith("tab:")) { sheet = null; clickQ(`.tabs [data-tab="${k.slice(4)}"]`); paint(); return; }
  if (k === "chat") { sheet = null; paint(); clickQ(".chatbtn"); return; }
  if (k === "gset") { sheet = null; paint(); openGSet?.(); return; }
  if (k === "rules") { sheet = null; paint(); clickQ("#rulesbtn"); return; }
});

// Pastille rouge du bouton chat de l'en-tête : recopie le compteur de messages non lus du chat
let badgeObs = null, badgeEl = null;
function syncChatBadge() {
  const src = document.querySelector(".chatbadge"), dst = document.querySelector(".mchatb");
  if (!dst) return;
  const n = src && !src.hidden ? src.textContent.trim() : "";
  dst.hidden = !n; dst.textContent = n;
}
function watchChatBadge() {
  const src = document.querySelector(".chatbadge");
  if (src && src !== badgeEl) { badgeObs?.disconnect(); badgeEl = src; badgeObs = new MutationObserver(syncChatBadge); badgeObs.observe(src, { childList: true, characterData: true, subtree: true, attributes: true }); }
  syncChatBadge();
}
export function mobileSync(o) {
  let bar = document.getElementById("mbar");
  if (!MQ.matches || !o?.inGame) {
    if (bar) bar.remove();
    document.getElementById("mback")?.remove();
    document.getElementById("msheet")?.remove();
    document.body.classList.remove("mob", "msh-club", "msh-log", "msh-more");
    sheet = null;
    return;
  }
  document.body.classList.add("mob");
  watchChatBadge();
  document.body.dataset.mtab = o.tab || "play";
  const hasTabs = !!$(".tabs [data-tab=squad]"), hasForm = !!$(".ftile[data-act=openform]"), hasClub = !!$(".lside");
  const unread = $(".chatbadge") && !$(".chatbadge").hidden ? $(".chatbadge").textContent : "";
  const btn = (k, img, lab, dis, badge) => `<button data-m="${k}" ${dis ? "disabled" : ""}><img class="nv-${img}" src="img/nav-${img}.png" alt=""><span>${lab}</span>${badge ? `<u>${badge}</u>` : ""}</button>`;
  const html = btn("form", "formation", "Formation", !hasForm) + btn("squad", "effectif", "Effectif", !hasTabs) + btn("play", "accueil", "Accueil") + btn("club", "club", "Club", !hasClub) + btn("more", "plus", "Plus", false, unread);
  openGSet = o.openGSet || null; openForm = o.openForm || null;
  if (!bar) { bar = document.createElement("nav"); bar.id = "mbar"; document.body.appendChild(bar); }
  if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }
  let back = document.getElementById("mback");
  if (!back) { back = document.createElement("div"); back.id = "mback"; document.body.appendChild(back); }
  let sh = document.getElementById("msheet");
  if (!sh) { sh = document.createElement("div"); sh.id = "msheet"; document.body.appendChild(sh); }
  const tb = (k, ico, lab, dis) => `<button data-m="${k}" ${dis ? "disabled" : ""}><i>${ico}</i><span>${lab}</span></button>`;
  const sHtml = `<div class="mgrip"></div><div class="mgrid">${tb("tab:budget", "💰", "Budget", !hasTabs)}${tb("tab:calendar", "📅", "Calendrier", !hasTabs)}${tb("tab:results", "📊", "Résultats", !hasTabs)}${tb("tab:rank", "🏆", "Classement", !hasTabs)}${tb("log", "📜", "Journal")}${tb("chat", "💬", "Chat")}${tb("rules", "📖", "Règles")}${tb("gset", "⚙️", "Paramètres")}</div>`;
  if (sh._h !== sHtml) { sh.innerHTML = sHtml; sh._h = sHtml; }
  paint();
}

// Draft mobile : appui long sur une carte (Pool / Mon effectif) = joueur affiché en grand, plein écran
(() => {
  let timer = null, zoomed = false, lastLong = 0, sx = 0, sy = 0;
  const zoomable = (t) => { const c = t.closest?.(".pcard"); return c && !c.closest(".mlive, .livepitch, .acpc, #pzoom") ? c : null; };
  const hide = () => { document.getElementById("pzoom")?.remove(); zoomed = false; };
  const cancel = () => { clearTimeout(timer); timer = null; };
  document.addEventListener("touchstart", (e) => {
    if (!MQ.matches) return;
    const c = zoomable(e.target);
    if (!c || e.touches.length !== 1) return;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    cancel();
    timer = setTimeout(() => {
      timer = null; zoomed = true; lastLong = Date.now();
      const w = Math.min(window.innerWidth * 0.8, (window.innerHeight * 0.8) * 0.72, 380);
      const el = document.createElement("div");
      el.id = "pzoom";
      const cl = c.cloneNode(true);
      cl.removeAttribute("data-act"); cl.classList.remove("sel", "dim");
      cl.style.cssText = `width:${w}px;height:${w / 0.72}px;font-size:${w * 0.1}px;margin:0;transform:none;`;
      el.appendChild(cl);
      document.body.appendChild(el);
      try { navigator.vibrate?.(15); } catch {}
    }, 420);
  }, { passive: true });
  document.addEventListener("touchmove", (e) => { if (timer && Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 10) cancel(); }, { passive: true });
  for (const t of ["touchend", "touchcancel"]) document.addEventListener(t, () => { cancel(); if (zoomed) setTimeout(hide, 60); }, { passive: true });
  document.addEventListener("click", (e) => { if (Date.now() - lastLong < 500) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener("contextmenu", (e) => { if (MQ.matches && zoomable(e.target)) e.preventDefault(); });
})();
