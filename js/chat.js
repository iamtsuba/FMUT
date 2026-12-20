// Chat de partie : fenêtre flottante (déplaçable, réductible, agrandissable), salon général + conversations privées,
// pastilles en ligne (vert) / hors ligne (rouge) via Supabase Realtime Presence.
const KEY = "fmut_chat_ui";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch {} };

export function createChat({ sb, esc, getUid }) {
  const root = document.getElementById("chat");
  const ui = Object.assign({ open: false, big: false, x: null, y: null }, load());
  const C = { gid: null, gps: [], msgs: [], seen: new Set(), conv: "all", unread: {}, online: new Set(), ch: null, ready: false };
  let built = false, elWin, elBtn, elChips, elThread, elInput, elTitle;

  const W = () => (ui.big ? 560 : 360), H = () => (ui.big ? 640 : 440);
  const clamp = () => {
    const w = elWin.offsetWidth || W(), h = elWin.offsetHeight || H();
    if (ui.x == null) { ui.x = window.innerWidth - w - 20; ui.y = window.innerHeight - h - (window.innerWidth > 900 ? 100 : 20); }
    ui.x = Math.max(0, Math.min(ui.x, window.innerWidth - Math.min(w, 120)));
    ui.y = Math.max(0, Math.min(ui.y, window.innerHeight - 44));
    elWin.style.left = ui.x + "px"; elWin.style.top = ui.y + "px";
  };
  const applyUi = () => {
    if (!built) return;
    elWin.hidden = !ui.open; elBtn.hidden = ui.open;
    elWin.classList.toggle("big", ui.big);
    if (ui.open) { elWin.style.width = (ui.w || W()) + "px"; elWin.style.height = (ui.h || H()) + "px"; clamp(); scrollDown(true); }
    save({ open: ui.open, big: ui.big, x: ui.x, y: ui.y, w: ui.w, h: ui.h });
  };

  function build() {
    root.innerHTML = `<button class="chatbtn" id="chat-btn" title="Chat" hidden>💬<span class="chatbadge" hidden></span></button>
    <div class="chatwin" id="chat-win" hidden>
      <div class="chathead" id="chat-head"><b id="chat-title">💬 Chat</b><span class="chatbtns"><button data-c="size" title="Agrandir ou rétrécir le chat">⤢</button><button data-c="min" title="Réduire le chat">—</button></span></div>
      <div class="chatchips" id="chat-chips"></div>
      <div class="chatthread" id="chat-thread"></div>
      <form class="chatform" id="chat-form"><input id="chat-input" maxlength="500" autocomplete="off" placeholder="Écris un message…"><button class="primary" type="submit">Envoyer</button></form>
    </div>`;
    elWin = root.querySelector("#chat-win"); elBtn = root.querySelector("#chat-btn"); elChips = root.querySelector("#chat-chips");
    elThread = root.querySelector("#chat-thread"); elInput = root.querySelector("#chat-input"); elTitle = root.querySelector("#chat-title");
    built = true;
    elBtn.addEventListener("click", () => { ui.open = true; elThread.dataset.conv = ""; markRead(C.conv); applyUi(); render(); elInput.focus(); });
    elWin.addEventListener("click", (e) => {
      const b = e.target.closest("[data-c]"); if (b) {
        if (b.dataset.c === "min") ui.open = false;
        if (b.dataset.c === "size") { ui.big = !ui.big; ui.w = ui.h = null; }
        applyUi(); render(); return;
      }
      const chip = e.target.closest("[data-conv]"); if (chip) { C.conv = chip.dataset.conv; markRead(C.conv); render(); elInput.focus(); }
    });
    root.querySelector("#chat-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const text = elInput.value.trim(); if (!text || !C.gid) return;
      elInput.value = "";
      const row = { game_id: C.gid, user_id: getUid(), to_user_id: C.conv === "all" ? null : C.conv, text };
      const { data, error } = await sb.from("supermanager_chat").insert(row).select().single();
      if (error) { elInput.value = text; return; }
      add(data); render();
    });
    // déplacement (souris / tactile)
    const head = root.querySelector("#chat-head");
    head.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button")) return;
      const sx = e.clientX, sy = e.clientY, ox = ui.x, oy = ui.y;
      head.setPointerCapture(e.pointerId); elWin.classList.add("drag");
      const mv = (ev) => { ui.x = ox + ev.clientX - sx; ui.y = oy + ev.clientY - sy; clamp(); };
      const up = () => { head.removeEventListener("pointermove", mv); head.removeEventListener("pointerup", up); elWin.classList.remove("drag"); applyUi(); };
      head.addEventListener("pointermove", mv); head.addEventListener("pointerup", up);
    });
    // redimensionnement manuel (poignée CSS resize) : on mémorise la taille
    new ResizeObserver(() => { if (ui.open && elWin.offsetWidth) { ui.w = elWin.offsetWidth; ui.h = elWin.offsetHeight; save({ ...ui }); } }).observe(elWin);
    window.addEventListener("resize", () => { if (ui.open) clamp(); });
  }

  const me = () => getUid();
  const nameOf = (uid) => { const g = C.gps.find((x) => x.user_id === uid); return g ? g.club_name || g.display_name || "?" : "?"; };
  const convOf = (m) => (m.to_user_id == null ? "all" : m.user_id === me() ? m.to_user_id : m.user_id);
  function add(m) {
    if (C.seen.has(m.id)) return false;
    C.seen.add(m.id); C.msgs.push(m);
    if (m.user_id !== me()) {
      const k = convOf(m);
      if (!ui.open || C.conv !== k) C.unread[k] = (C.unread[k] || 0) + 1; else queueMicrotask(() => markRead(k));
    }
    return true;
  }
  function markRead(k) {
    delete C.unread[k];
    const mx = C.msgs.reduce((a, m) => (convOf(m) === k ? Math.max(a, m.id) : a), 0);
    if (mx && C.rk) { C.read[k] = mx; try { localStorage.setItem(C.rk, JSON.stringify(C.read)); } catch {} }
    try { if (C.gid) localStorage.setItem("fmut_chat_conv_" + C.gid, C.conv); } catch {}
  }
  const totalUnread = () => Object.values(C.unread).reduce((a, b) => a + b, 0);
  const hhmm = (t) => { const d = new Date(t); return d.getHours().toString().padStart(2, "0") + ":" + d.getMinutes().toString().padStart(2, "0"); };
  function scrollDown(force) {
    if (!elThread) return;
    if (force || elThread.scrollHeight - elThread.scrollTop - elThread.clientHeight < 80) elThread.scrollTop = elThread.scrollHeight;
  }
  const dot = (uid) => `<i class="cdot ${C.online.has(uid) ? "on" : "off"}" title="${C.online.has(uid) ? "En ligne" : "Hors ligne"}"></i>`;

  function render() {
    if (!built || !C.gid) return;
    const others = C.gps.filter((g) => g.user_id !== me());
    if (C.conv !== "all" && !others.some((g) => g.user_id === C.conv)) C.conv = "all";
    const tot = totalUnread(), badge = elBtn.querySelector(".chatbadge");
    badge.hidden = !tot; badge.textContent = tot > 9 ? "9+" : tot;
    const chip = (k, label, extra = "") => `<button class="cchip ${C.conv === k ? "on" : ""}" data-conv="${k}">${extra}${label}${C.unread[k] ? `<span class="cun">${C.unread[k]}</span>` : ""}</button>`;
    elChips.innerHTML = chip("all", "# Général") + others.map((g) => chip(g.user_id, esc(g.club_name || g.display_name), dot(g.user_id))).join("");
    elTitle.innerHTML = C.conv === "all" ? "💬 Chat" : `${dot(C.conv)} ${esc(nameOf(C.conv))} <span class="muted small">· privé</span>`;
    if (!ui.open) return;
    const list = C.msgs.filter((m) => convOf(m) === C.conv);
    const last = list[list.length - 1], wasBottom = elThread.scrollHeight - elThread.scrollTop - elThread.clientHeight < 80 || elThread.dataset.conv !== String(C.conv) || !!(last && last.user_id === me() && String(last.id) !== elThread.dataset.last);
    elThread.dataset.conv = C.conv; elThread.dataset.last = last ? String(last.id) : "";
    elThread.innerHTML = list.length ? list.map((m) => {
      const mine = m.user_id === me();
      return `<div class="cmsg ${mine ? "mine" : ""}"><div class="cwho">${mine ? "" : `<b>${esc(nameOf(m.user_id))}</b> `}<span>${hhmm(m.created_at)}</span></div><div class="ctxt">${esc(m.text)}</div></div>`;
    }).join("") : `<p class="muted small cempty">Aucun message pour l'instant.</p>`;
    if (wasBottom) { scrollDown(true); requestAnimationFrame(() => scrollDown(true)); setTimeout(() => scrollDown(true), 120); }
  }

  function leave() {
    if (C.ch) sb.removeChannel(C.ch);
    C.ch = null; C.gid = null; C.msgs = []; C.seen = new Set(); C.unread = {}; C.online = new Set(); C.conv = "all";
    if (built) { elWin.hidden = true; elBtn.hidden = true; }
  }

  async function join(gid) {
    C.gid = gid; C.ready = false;
    const { data } = await sb.from("supermanager_chat").select("*").eq("game_id", gid).order("id", { ascending: false }).limit(300);
    if (C.gid !== gid) return;
    const rk = "fmut_chat_read_" + gid; let rd = null; try { rd = JSON.parse(localStorage.getItem(rk)); } catch {}
    C.rk = rk; C.read = rd || {};
    (data || []).reverse().forEach((m) => { if (!C.seen.has(m.id)) { C.seen.add(m.id); C.msgs.push(m); } });
    if (rd) C.msgs.forEach((m) => { if (m.user_id !== me() && m.id > (C.read[convOf(m)] || 0)) C.unread[convOf(m)] = (C.unread[convOf(m)] || 0) + 1; });
    else C.msgs.forEach((m) => { const k = convOf(m); C.read[k] = Math.max(C.read[k] || 0, m.id); });
    try { C.conv = localStorage.getItem("fmut_chat_conv_" + gid) || "all"; } catch {}
    const ch = sb.channel("fmut-chat-" + gid, { config: { presence: { key: me() } } });
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "supermanager_chat", filter: `game_id=eq.${gid}` }, (p) => { if (add(p.new)) render(); });
    ch.on("presence", { event: "sync" }, () => { C.online = new Set(Object.keys(ch.presenceState())); render(); });
    ch.subscribe((st) => { if (st === "SUBSCRIBED") ch.track({ at: Date.now() }); });
    C.ch = ch; C.ready = true;
    if (ui.open) markRead(C.conv);
    applyUi(); render();
  }

  return {
    // appelé à chaque rendu : game = { id, gps } ou null hors partie
    sync(game) {
      if (!root) return;
      if (!game) { if (C.gid) leave(); return; }
      if (!built) build();
      C.gps = game.gps || [];
      if (C.gid !== game.id) { if (C.gid) leave(); join(game.id); applyUi(); return; }
      if (elWin.hidden && elBtn.hidden) applyUi();
      render();
    },
  };
}
