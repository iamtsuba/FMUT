// FMUT — couche MOBILE : barre d'onglets en bas, tiroirs (club, journal, menu).
// Appelée à la fin de render(). Sur PC (> 900 px) elle retire tout : aucun effet.
const MQ = window.matchMedia("(max-width: 900px)");
let openGSet = null;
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
  if (k === "form") { sheet = null; paint(); clickQ(".ftile[data-act=openform]"); return; }
  if (k === "club" || k === "more" || k === "log") { setSheet(k); return; }
  if (k.startsWith("tab:")) { sheet = null; clickQ(`.tabs [data-tab="${k.slice(4)}"]`); paint(); return; }
  if (k === "chat") { sheet = null; paint(); clickQ(".chatbtn"); return; }
  if (k === "gset") { sheet = null; paint(); openGSet?.(); return; }
  if (k === "rules") { sheet = null; paint(); clickQ("#rulesbtn"); return; }
});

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
  document.body.dataset.mtab = o.tab || "play";
  const hasTabs = !!$(".tabs [data-tab=squad]"), hasForm = !!$(".ftile[data-act=openform]"), hasClub = !!$(".lside");
  const unread = $(".chatbadge") && !$(".chatbadge").hidden ? $(".chatbadge").textContent : "";
  const btn = (k, img, lab, dis, badge) => `<button data-m="${k}" ${dis ? "disabled" : ""}><img class="nv-${img}" src="img/nav-${img}.png" alt=""><span>${lab}</span>${badge ? `<u>${badge}</u>` : ""}</button>`;
  const html = btn("form", "formation", "Formation", !hasForm) + btn("squad", "effectif", "Effectif", !hasTabs) + btn("play", "accueil", "Accueil") + btn("club", "club", "Club", !hasClub) + btn("more", "plus", "Plus", false, unread);
  openGSet = o.openGSet || null;
  if (!bar) { bar = document.createElement("nav"); bar.id = "mbar"; document.body.appendChild(bar); }
  if (bar._h !== html) { bar.innerHTML = html; bar._h = html; }
  let back = document.getElementById("mback");
  if (!back) { back = document.createElement("div"); back.id = "mback"; document.body.appendChild(back); }
  let sh = document.getElementById("msheet");
  if (!sh) { sh = document.createElement("div"); sh.id = "msheet"; document.body.appendChild(sh); }
  const tb = (k, ico, lab, dis) => `<button data-m="${k}" ${dis ? "disabled" : ""}><i>${ico}</i><span>${lab}</span></button>`;
  const sHtml = `<div class="mgrip"></div><div class="mgrid">${tb("tab:budget", "💰", "Budget", !hasTabs)}${tb("tab:calendar", "📅", "Calendrier", !hasTabs)}${tb("tab:results", "📊", "Résultats", !hasTabs)}${tb("tab:rank", "🏆", "Classement", !hasTabs)}${tb("log", "📜", "Journal")}${tb("chat", "💬", "Chat")}${tb("rules", "📖", "Règles")}${tb("gset", "⚙️", "Paramètres")}</div>`;
  if (sh._h !== sHtml) { sh.innerHTML = sHtml; sh._h = sHtml; }
  // bandeau club dans l'en-tête
  let cl = document.getElementById("mclub");
  const top = $(".top");
  if (!cl && top) { cl = document.createElement("div"); cl.id = "mclub"; top.insertBefore(cl, document.getElementById("topright")); }
  if (cl) { const h = `<span class="dot" style="background:${o.color || "#888"}"></span><b>${o.club || ""}</b><em>${o.budget ?? ""} M€</em>`; if (cl._h !== h) { cl.innerHTML = h; cl._h = h; } }
  paint();
}
