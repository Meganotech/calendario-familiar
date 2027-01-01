{
const $ = (s, r = document) => r.querySelector(s), dlg = $("#dlg");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const COLORS = ["#1f5fbf", "#c4122f", "#c77700", "#2e7d32", "#7b3fa0", "#00798c", "#8a5a3b"];
const col = c => /^#[0-9a-f]{6}$/i.test(c) ? c : COLORS[0];
const cfg = window.CONFIG || {}, store = cfg.apiKey && cfg.databaseURL ? new Cloud(cfg) : new Demo();
let cals = store.cached(), sel = D.today(), month = sel.slice(0, 7), hidden = new Set(LS.get("ocultas") || []);
let offline = false, invite = cleanCode(new URLSearchParams(location.search).get("codigo") || "");

const mine = c => c.owner === store.me.uid, canEdit = c => mine(c) || c.edit === true;
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const initial = n => esc([...String(n || "?").trim()][0]?.toUpperCase());
let slide = "", panel = "", drag = null; // panel: "" fechado, "new" abrindo, "on" aberto
let tt; const toast = m => { const t = $("#toast"); t.textContent = m; try { t.hidePopover(); t.showPopover(); } catch {} t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3200); };

function eventsOn(day) {
  const out = [];
  for (const c of cals) if (!hidden.has(c.id)) for (const [eid, ev] of Object.entries(c.events || {})) {
    const s = D.on(ev, day); if (s) out.push({ c, eid, ev, first: s === day });
  }
  return out.sort((a, b) => (a.ev.h && a.first ? a.ev.h : "").localeCompare(b.ev.h && b.first ? b.ev.h : "") || a.ev.t.localeCompare(b.ev.t));
}

// ---------- Telas ----------
function installNote() {
  if (store.demo) return `<p class="note">Demonstração com dados de exemplo. Para testar a entrada por código, use CORA-LDEM.</p>`;
  if (window.AndroidApp || matchMedia("(display-mode: standalone)").matches || navigator.standalone) return "";
  if (/iPhone|iPad/.test(navigator.userAgent)) return `<p class="note">Para instalar no iPhone: abra no Safari, toque em Compartilhar e em “Adicionar à Tela de Início”.</p>`;
  if (/Android/.test(navigator.userAgent)) return `<p class="note"><a href="calendario-familiar.apk">Baixar o app para Android</a></p>`;
  return "";
}
const alarmPick = v => Alarm.options.map(([k, n]) => `<option value="${k}"${k === String(v) ? " selected" : ""}>${n}</option>`).join("");
const syncWidget = () => Widget.sync(cals.filter(c => !hidden.has(c.id)), !!store.me);
function render() {
  Alarm.sync(cals, !!store.me); syncWidget();
  if (pinch) { pinch.late = true; return; }
  if (drag) return; // não redesenha no meio do arrasto
  if (!store.me) return login();
  const [y, m] = month.split("-").map(Number), first = D.ymd(y, m - 1, 1), from = D.add(first, -D.dow(first)), today = D.today();
  const weeks = Math.ceil((D.dow(first) + new Date(Date.UTC(y, m, 0)).getUTCDate()) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const s = D.add(from, i), evs = eventsOn(s), sp = D.specials(s), hol = [...D.holidays(s), ...sp].join(", "), all = [...sp.map(n => `<i class="esp"><em>${n}</em></i>`), ...evs.map(e => `<i style="--c:${col(e.c.color)}"><em>${esc(e.ev.t)}</em></i>`)];
    const cls = ["day", (i % 7 === 0 || D.holidays(s).length) && "red", s.slice(0, 7) !== month && "out", s === today && "today", panel && s === sel && "sel"].filter(Boolean).join(" ");
    // No celular cada evento vira um ponto; em tela larga, uma etiqueta com o título.
    const marks = all.slice(0, 3).join("") + (all.length > 2 ? `<u>mais ${all.length - 2}</u>` : "");
    return `<button class="${cls}" data-a="day" data-v="${s}" aria-label="${+s.slice(8)} de ${D.months[+s.slice(5, 7) - 1]}${hol ? ", " + hol : ""}, ${evs.length} evento(s)"${s === today ? ' aria-current="date"' : ""}${panel && s === sel ? ' aria-expanded="true"' : ""}><span>${+s.slice(8)}</span><div class="marks">${marks}</div></button>`;
  }).join("");
  const keep = panel === "on" ? $("#roll")?.scrollTop || 0 : 0;
  const total = cals.reduce((n, c) => n + unread(c.id), 0);
  const evs = eventsOn(sel), hols = D.holidays(sel), sps = D.specials(sel), wd = D.days[D.dow(sel)], soon = [];
  for (let k = 1; k <= 30 && soon.length < 4; k++) { const d = D.add(sel, k); for (const e of eventsOn(d)) if (e.first && soon.length < 4) soon.push({ ...e, d }); }
  const line = (e, time) => `<button class="ev" style="--c:${col(e.c.color)}" data-a="event" data-c="${esc(e.c.id)}" data-v="${esc(e.eid)}"><time>${time}</time><i></i><span><b>${esc(e.ev.t)}${Alarm.get(e.c.id, e.eid) !== "" ? icon("M6 9.5a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4s2-1.500 2-6.500ZM10 19.500a2.200 2.200 0 0 0 4 0") : ""}</b><span class="sub">${esc(e.c.name)}${e.ev.loc ? "<br>" + esc(e.ev.loc) : ""}</span></span></button>`;
  $("#app").innerHTML = `<div class="sheet${panel ? " open" : ""}">
  <header class="head"><h1>${D.months[m - 1]}<small>${y}</small></h1><button data-a="look" aria-label="Aparência">${icon("M12 3.500a8.500 8.500 0 1 0 0 17c1.300 0 1.900-.900 1.900-1.800 0-1.300-1-1.500-1-2.600 0-.900.700-1.600 1.700-1.600h2.200c2 0 3.700-1.600 3.700-3.900 0-4-3.800-7.100-8.500-7.100ZM7.500 12v.01M9.500 8v.01M14 7.500v.01M17 10.500v.01")}</button><button data-a="mon" data-v="-1" aria-label="Mês anterior">${icon("M14.5 5.5 8 12l6.5 6.5")}</button><button data-a="mon" data-v="1" aria-label="Próximo mês">${icon("M9.5 5.5 16 12l-6.5 6.5")}</button></header>
  ${installNote()}${offline ? `<p class="note">Sem conexão. Mostrando a última cópia salva neste aparelho.</p>` : ""}
  <main class="main"><section class="grid ${slide}" style="--w:${weeks}" aria-label="Dias do mês">${["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map((d, i) => `<div class="wd${i ? "" : " red"}">${d}</div>`).join("")}${cells}</section>
  ${panel ? `<section class="side${panel === "new" ? " enter" : ""}" id="side" aria-label="Eventos do dia"><header class="grab" id="grab"><button class="pull" data-a="hide" aria-label="Ocultar eventos"></button><div><h2>${sel === today ? "Hoje, " : wd[0].toUpperCase() + wd.slice(1) + ", "}${+sel.slice(8)} de ${D.months[+sel.slice(5, 7) - 1].toLowerCase()}</h2></div></header><div class="roll" id="roll">
  ${hols.length ? `<h3>${hols.length > 1 ? "Feriados" : "Feriado"}</h3><div class="tab">${hols.map(h => `<p class="hol">${h}</p>`).join("")}</div>` : ""}
  ${sps.length ? `<h3>${sps.length > 1 ? "Datas especiais" : "Data especial"}</h3><div class="tab">${sps.map(h => `<p class="hol sp">${h}</p>`).join("")}</div>` : ""}
  <h3>Eventos</h3><div class="tab">${evs.map(e => line(e, e.ev.h && e.first ? esc(e.ev.h) + (e.ev.hf ? `<small>${esc(e.ev.hf)}</small>` : "") : e.ev.h ? "segue" : "Dia todo")).join("")
    || `<p class="empty">Nada marcado neste dia.</p>`}</div>
  ${soon.length ? `<h3>A seguir</h3><div class="tab">${soon.map(e => line(e, `${+e.d.slice(8)} ${D.months[+e.d.slice(5, 7) - 1].slice(0, 3).toLowerCase()}<small>${esc(e.ev.h || D.days[D.dow(e.d)].slice(0, 3))}</small>`)).join("")}</div>` : ""}</div></section>` : ""}</main>${cals.length ? "" : `<div class="first"><p>Crie sua primeira agenda ou entre em uma com o código que você recebeu.</p><div class="acts"><button class="pri" data-a="newcal">Criar agenda</button><button class="sec" data-a="join">Entrar com código</button></div></div>`}</div>
  <nav class="bar"><div><button data-a="today">${icon("M4 9.5h16M8 3.5v3M16 3.5v3M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z")}Hoje</button><button data-a="chats">${icon("M4.500 5h15A1.500 1.500 0 0 1 21 6.500v9a1.500 1.500 0 0 1-1.500 1.500H11l-4.500 3.500V17h-2A1.500 1.500 0 0 1 3 15.500v-9A1.500 1.500 0 0 1 4.500 5Z")}Conversas${total ? `<em class="bdg">${total > 20 ? "20+" : total}</em>` : ""}</button><button class="pri" data-a="new" aria-label="Novo evento">${icon("M12 5v14M5 12h14")}<span>Novo evento</span></button><button data-a="cals">${icon("M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 19.5c0-3.3 2.9-5.5 6.5-5.5s6.5 2.200 6.500 5.500M16 4.800a3.500 3.500 0 0 1 0 6.400M18 14.500c2.100.700 3.500 2.500 3.500 5")}Agendas</button><button data-a="me">${icon("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20c.600-3.600 3.700-5.500 7.500-5.500s6.900 1.900 7.500 5.500")}Perfil</button></div></nav>`;
  slide = ""; if (panel) { panel = "on"; $("#roll").scrollTop = keep; }
}
// Por enquanto o login com Google existe só no app Android; no site ele ainda precisa ser liberado.
const googleOk = () => store.demo || (cfg.googleClientId && typeof window.AndroidApp?.google === "function");
let googleWait = null;
window.googleToken = (t, err) => { const w = googleWait; googleWait = null; if (w) t ? w[0](t) : w[1](Error(err || "Login cancelado.")); };
const SCENE = `<svg class="hills" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true"><path class="h1" d="M0 122C70 60 150 80 214 104S340 124 400 70V300H0Z"/><path class="h2" d="M0 186C80 132 170 152 236 170S350 186 400 150V300H0Z"/></svg>
  <div class="art" aria-hidden="true"><svg viewBox="84 62 232 208"><defs><linearGradient id="roof" x2="0" y2="1"><stop stop-color="#ffd257"/><stop offset="1" stop-color="#ffa62b"/></linearGradient></defs><g class="home"><path d="M118 152H282V244Q282 264 262 264H138Q118 264 118 244Z" fill="#fffdfb"/><path d="M118 172H282V179H118Z" fill="#33051f" opacity=".12"/><path d="M200 78 304 162H96Z" fill="url(#roof)" stroke="url(#roof)" stroke-width="18" stroke-linejoin="round"/><path d="M200 148C176 132 186 115 200 126C214 115 224 132 200 148Z" fill="#fff"/><rect x="152" y="146" width="15" height="34" rx="7.500" fill="#7a1244"/><rect x="233" y="146" width="15" height="34" rx="7.500" fill="#7a1244"/>
  <g class="dots"><circle cx="153" cy="201" r="13.500" fill="#ff7a59"/><circle cx="200" cy="201" r="13.500" fill="#2f8fe6"/><circle cx="247" cy="201" r="13.500" fill="#ffb52e"/><circle cx="153" cy="239" r="13.500" fill="#23a878"/><path d="M200 255C171 236 182 217 200 231C218 217 229 236 200 255Z" fill="#e0325f"/><circle cx="247" cy="239" r="13.500" fill="#8a5be0"/></g></g></svg><span class="tag t1"><i style="--c:#ff7a59"></i>Almoço, 12h30</span><span class="tag t2"><i style="--c:#23a878"></i>Futebol, quinta</span><span class="tag t3"><i style="--c:#8a5be0"></i>Aniversário da vó</span></div>`;
// Tela de entrada: primeiro as opções; o formulário só aparece para quem usa e-mail.
function login(view = "start") {
  const up = view === "up", g = googleOk();
  const note = invite ? `<p class="note">Você recebeu um convite para a agenda ${esc(showCode(invite))}. Entre ou crie sua conta para participar.</p>` : "";
  const start = `<div class="in">${note}${g ? `<button class="pri" data-a="google">Continuar com Google</button><button class="sec" data-a="tologin">Entrar com e-mail</button>` : `<button class="pri" data-a="tologin">Entrar</button><button class="sec" data-a="toup">Criar conta</button>`}
    <p class="err" role="alert"></p>${g ? `<p class="new">Primeira vez aqui? <button class="lnk" data-a="toup">Criar conta com e-mail</button></p>` : ""}</div>`;
  const form = `<form class="in" data-f="${up ? "up" : "in"}"><div class="top"><h2>${up ? "Criar conta" : "Entrar"}</h2><button type="button" class="x" data-a="tostart" aria-label="Voltar">${icon("M6 6l12 12M18 6 6 18")}</button></div>
    ${up ? `<label>Seu nome<input name="name" id="f-name" required maxlength="40" autocomplete="name"></label>` : ""}
    <label>E-mail<input name="email" id="f-email" type="email" required autocomplete="email"></label>
    <label>Senha<input name="pass" type="password" required minlength="${up ? 8 : 6}" autocomplete="${up ? "new-password" : "current-password"}"></label>
    <p class="err" role="alert"></p><button class="pri">${up ? "Criar conta" : "Entrar"}</button>
    <div class="alt">${up ? `<button type="button" class="lnk" data-a="tologin">Já tenho conta</button>` : `<button type="button" class="lnk" data-a="reset">Esqueci a senha</button><button type="button" class="lnk" data-a="toup">Criar conta</button>`}</div></form>`;
  const first = !$(".login");
  $("#app").innerHTML = `<div class="login ${view === "start" ? "" : "small"}${first ? " first-in" : ""}"><header>${SCENE}<div class="hello"><h1>Calendário Familiar</h1><p>A agenda de todo mundo em um só lugar.</p></div></header><div class="card">${installNote()}${view === "start" ? start : form}</div></div>`;
}
const open = (title, body, form) => {
  const tag = form ? `form data-f="${form}"` : "div";
  dlg.innerHTML = `<${tag} class="in"><div class="top"><h2>${esc(title)}</h2><button type="button" class="x" data-a="close" aria-label="Fechar">${icon("M6 6l12 12M18 6 6 18")}</button></div>${body}</${form ? "form" : "div"}>`;
  dlg.classList.remove("full"); chatId = null;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
};
const colorPick = v => `<fieldset class="cols"><legend class="sub">Cor</legend>${COLORS.map((c, i) => `<label style="--c:${c}"><input type="radio" name="color" value="${c}" aria-label="Cor ${i + 1}"${c === v ? " checked" : ""}></label>`).join("")}</fieldset>`;

function calsDlg() {
  open("Agendas", `<div>${cals.map(c => `<div class="row" style="--c:${col(c.color)}"><label class="chk"><input type="checkbox" data-a="vis" data-v="${esc(c.id)}" aria-label="Mostrar ${esc(c.name)}"${hidden.has(c.id) ? "" : " checked"}></label><button data-a="cal" data-v="${esc(c.id)}"><b>${esc(c.name)}</b><br><span class="sub">${mine(c) ? `Sua, com ${Object.keys(c.members || {}).length} pessoa(s)` : "De " + esc(c.ownerName)}</span></button><button class="lnk" data-a="cal" data-v="${esc(c.id)}">${mine(c) ? "Compartilhar" : "Detalhes"}</button></div>`).join("") || `<p class="empty">Você ainda não tem agendas.</p>`}</div>
  <div class="acts"><button class="pri" data-a="newcal">Criar agenda</button><button class="sec" data-a="join">Entrar com código</button></div>`);
}
function meDlg() {
  const group = (title, list) => list.length ? `<div><h3 class="grp">${title}</h3>${list.map(c => {
    const n = Object.keys(c.members || {}).length;
    const what = mine(c) ? (n ? `Compartilhada com ${n} ${n === 1 ? "pessoa" : "pessoas"}` : "Só você, ainda não compartilhada") : `De ${esc(c.ownerName)}. ${c.edit ? "Você vê e edita" : "Você só vê"}`;
    return `<button class="conn" style="--c:${col(c.color)}" data-a="cal" data-v="${esc(c.id)}"><i></i><span><b>${esc(c.name)}</b><br><span class="sub">${what}</span></span>${icon("M9.5 5.5 16 12l-6.5 6.5")}</button>`;
  }).join("")}</div>` : "";
  open("Seu perfil", `<div class="who"><span class="av" aria-hidden="true">${initial(store.me.name)}</span><span><b>${esc(store.me.name)}</b><br><span class="sub">${esc(store.me.email)}</span></span></div>
  ${group("Suas agendas", cals.filter(mine))}${group("Agendas de outras pessoas", cals.filter(c => !mine(c)))}${cals.length ? "" : `<p class="sub">Você ainda não está em nenhuma agenda.</p>`}
  ${store.demo || Widget.native ? `<button class="sec" data-a="widgets">Widgets para a tela inicial</button>` : ""}
  ${store.demo || typeof window.AndroidApp?.pedirAvisos === "function" ? `<label class="chk sw">Avisar quando alguém mudar a agenda ou mandar mensagem<input type="checkbox" data-a="news"${News.on ? " checked" : ""}></label>` : ""}
  <button class="sec" data-a="guide">Como usar o app</button>
  <button class="sec" data-a="ring">Testar o despertador</button>${Alarm.native && !window.AndroidApp.podeAvisar() ? `<button class="lnk" data-a="perm">Liberar notificações no Android</button>` : ""}
  ${store.demo ? `<div class="acts"><button class="sec" data-a="entry">Ver a tela de entrada</button><button class="sec" data-a="out">Recomeçar</button></div>` : `<p class="sub">Suas agendas ficam guardadas na conta e voltam quando você entrar de novo.</p><button class="sec" data-a="out" data-sure="Toque de novo para sair">Sair da conta</button>`}`);
}
// ---------- Conversas ----------
let chats = {}, chatId = null;
const seen = LS.get("lidas") || {};
const unread = id => (chats[id] || []).filter(x => x.t > (seen[id] || 0) && x.u !== store.me.uid).length;
const hour = t => { const d = new Date(t); return D.pad(d.getHours()) + ":" + D.pad(d.getMinutes()); };
const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${D.pad(d.getMonth() + 1)}-${D.pad(d.getDate())}`; };
const dayName = s => s === D.today() ? "Hoje" : s === D.add(D.today(), -1) ? "Ontem" : D.br(s);
const pullChats = () => Promise.all(cals.map(async c => { if (c.id !== chatId) try { chats[c.id] = await store.messages(c.id, 21); } catch {} }));

function chatsDlg() {
  open("Conversas", cals.length ? `<div>${cals.map(c => {
    const l = (chats[c.id] || []).at(-1), n = unread(c.id);
    return `<button class="conn" style="--c:${col(c.color)}" data-a="chat" data-v="${esc(c.id)}"><i></i><span><b>${esc(c.name)}</b><br><span class="sub one">${l ? `${l.u === store.me.uid ? "Você" : esc(l.n)}: ${esc(l.m)}` : "Nenhuma mensagem ainda"}</span></span>${n ? `<em class="bdg">${n > 20 ? "20+" : n}</em>` : `<span class="sub">${l ? (dayOf(l.t) === D.today() ? hour(l.t) : dayName(dayOf(l.t)).slice(0, 5)) : ""}</span>`}</button>`;
  }).join("")}</div>` : `<p class="empty">As conversas aparecem aqui quando você cria uma agenda ou entra em uma.</p>`);
}
function chatDlg(id) {
  const c = find(id); if (!c) return chatsDlg();
  const people = [c.ownerName, ...Object.values(c.members || {}).map(m => m.name)];
  open(c.name, `<p class="sub one">${esc(people.join(", "))}</p><div class="msgs" id="msgs" tabindex="0" aria-label="Mensagens" aria-live="polite"></div>
  <p class="err" role="alert"></p><div class="say"><input name="m" id="say" maxlength="1000" autocomplete="off" required placeholder="Mensagem" aria-label="Mensagem"><button class="pri" aria-label="Enviar">${icon("M5 12h14M13 6l6 6-6 6")}</button></div>`, "msg");
  dlg.classList.add("full"); chatId = id; drawMsgs(true); pullChat(true);
}
function drawMsgs(end) {
  const box = $("#msgs"), c = find(chatId); if (!box || !c) return;
  const list = chats[chatId] || [], low = end || box.scrollHeight - box.scrollTop - box.clientHeight < 60; let day = "", who = "";
  box.innerHTML = list.map(x => {
    const d = dayOf(x.t), me = x.u === store.me.uid, sep = d !== day ? `<p class="dsep">${dayName(d)}</p>` : "";
    if (sep) who = ""; day = d; const name = !me && x.u !== who ? `<b>${esc(x.n)}</b>` : ""; who = x.u;
    const del = me || mine(c);
    return `${sep}<div class="msg${me ? " me" : ""}"><div class="bub"${del ? ' data-a="pick" role="button" tabindex="0"' : ""}>${name}<span>${esc(x.m)}</span><time>${hour(x.t)}</time></div>${del ? `<button class="dan" hidden data-a="delmsg" data-v="${esc(x.k)}" data-sure="Toque de novo">Apagar</button>` : ""}</div>`;
  }).join("") || `<p class="empty">Nenhuma mensagem ainda. Quem está nesta agenda vê o que você escrever aqui.</p>`;
  if (low) box.scrollTop = box.scrollHeight;
  const last = list.at(-1)?.t || 0; if (last > (seen[chatId] || 0)) { seen[chatId] = last; LS.set("lidas", seen); }
}
async function pullChat(end) {
  const id = chatId; if (!id || !dlg.open) return;
  try {
    const l = await store.messages(id, 100); if (id !== chatId) return;
    const news = JSON.stringify(l) !== JSON.stringify(chats[id]); chats[id] = l; if (news || end) drawMsgs(end);
  } catch (e) { const er = $(".err", dlg); if (id === chatId && er) er.textContent = e.message; }
}
setInterval(() => { if (!document.hidden) pullChat(); }, 4000);
dlg.addEventListener("close", () => { if (chatId) { chatId = null; render(); } });

// Amostras dos widgets, feitas com os mesmos dados que vão para o Android.
function widgetsDlg() {
  const today = D.today(), w = Widget.build(cals.filter(c => !hidden.has(c.id)), true), [y, m] = today.split("-").map(Number);
  const first = D.ymd(y, m - 1, 1), from = D.add(first, -D.dow(first)), n = Math.ceil((D.dow(first) + new Date(Date.UTC(y, m, 0)).getUTCDate()) / 7) * 7;
  const mes = `<div class="wg"><p><b>${D.months[m - 1]}</b><span>${y}</span></p><div class="wgm">${["D","S","T","Q","Q","S","S"].map(d => `<em>${d}</em>`).join("")}${Array.from({ length: n }, (_, i) => { const s = D.add(from, i); return `<div class="${s.slice(0, 7) !== today.slice(0, 7) ? "out " : ""}${s === today ? "now " : ""}${i % 7 === 0 || w.fer.includes(s) ? "red" : ""}"><span>${+s.slice(8)}</span>${(w.dias[s] || []).slice(0, 2).map(e => `<i style="--c:${e[2]}">${esc(e[0])}</i>`).join("")}</div>`; }).join("")}</div></div>`;
  const next = Object.entries(w.dias).filter(([s]) => s >= today).flatMap(([s, l]) => l.map((e, i) => [s, e, i])).slice(0, 4);
  const lista = `<div class="wg"><p><b>Próximos eventos</b></p>${next.map(([s, e, i]) => `<div class="wgl"><strong>${i ? "" : +s.slice(8)}<small>${i ? "" : D.days[D.dow(s)].slice(0, 3)}</small></strong><i style="--c:${e[2]}"></i><span><b>${esc(e[0])}</b><small>${e[1] ? esc(e[1]) : "Dia todo"}, ${esc(e[3])}</small></span></div>`).join("") || `<p class="sub">Nada marcado.</p>`}</div>`;
  open("Widgets", `<p class="sub">Veja a agenda na tela inicial do celular, sem abrir o app. Quem olhar a tela do seu celular também vê os eventos.</p>
  ${mes}<button class="pri" data-a="pin" data-v="mes">Adicionar o mês</button>${lista}<button class="pri" data-a="pin" data-v="lista">Adicionar os próximos eventos</button>`);
}
// ---------- Instruções ----------
// Abrem sozinhas na primeira vez neste aparelho e, depois, pelo Perfil.
const fig = s => `<svg class="fig" viewBox="0 0 260 130" aria-hidden="true">${s}</svg>`;
const GUIDE = [
  ["Veja o seu dia", "Toque em um dia para ver os feriados e os eventos dele.", "Para fechar, arraste a janelinha para baixo.",
    fig(`<rect class="p" x="50" y="8" width="160" height="114" rx="16"/><g class="s"><circle cx="78" cy="30" r="5"/><circle cx="104" cy="30" r="5"/><circle cx="130" cy="30" r="5"/><circle cx="182" cy="30" r="5"/></g><circle class="k" cx="156" cy="30" r="11"/><path class="f" d="M50 58H210V106a16 16 0 0 1-16 16H66a16 16 0 0 1-16-16Z"/><path class="ls" d="M118 66H142"/><path class="lr" d="M66 82H132"/><path class="lk" d="M66 98V110"/><path class="li" d="M78 100H168"/><path class="ls" d="M78 109H130"/>`)],
  ["Mude o mês e o tamanho", "Deslize um dedo para o lado para trocar de mês.", "Abra ou feche dois dedos sobre os dias para aumentar ou diminuir os números.",
    fig(`<rect class="p" x="14" y="18" width="106" height="94" rx="16"/><circle class="k" cx="67" cy="65" r="11"/><path class="lk" d="M48 65H28M35 58l-7 7 7 7M86 65H106M99 58l7 7-7 7"/><rect class="p" x="140" y="18" width="106" height="94" rx="16"/><circle class="k" cx="179" cy="79" r="10"/><circle class="k" cx="207" cy="51" r="10"/><path class="lk" d="M167 91l-10 10M157 92v9h9M219 39l10-10M220 29h9v9"/>`)],
  ["Marque seus eventos", "Em Agendas, crie a sua primeira agenda, como Família ou Trabalho.", "Depois toque no botão + para marcar um evento. Ele pode se repetir e ter despertador.",
    fig(`<rect class="p" x="34" y="14" width="192" height="42" rx="12"/><path class="l1" d="M50 26V44"/><path class="li" d="M62 30H142"/><path class="ls" d="M62 41H112"/><rect class="p" x="34" y="64" width="192" height="42" rx="12"/><path class="l2" d="M50 76V94"/><path class="li" d="M62 80H126"/><path class="ls" d="M62 91H104"/><circle class="k" cx="204" cy="98" r="23"/><path class="lo" d="M204 88V108M194 98H214"/>`)],
  ["Compartilhe com um código", "Em Agendas, abra a sua agenda e toque em Enviar convite. Quem usar o código passa a acompanhar os eventos.", "Recebeu um código? Toque em Agendas e em Entrar com código.",
    fig(`<path class="ls" d="M74 65H98M162 65H186"/><circle class="k" cx="48" cy="52" r="13"/><path class="k" d="M24 96a24 24 0 0 1 48 0Z"/><circle class="k" cx="212" cy="52" r="13"/><path class="k" d="M188 96a24 24 0 0 1 48 0Z"/><rect class="p" x="92" y="42" width="76" height="46" rx="12"/><text x="130" y="71" text-anchor="middle">ABCD</text>`)],
  ["Deixe do seu jeito", "Em Conversas, fale com quem está na mesma agenda.", "Na paleta, no alto da tela, escolha as cores e o modo claro ou escuro.",
    fig(`<path class="p" d="M36 22H124a12 12 0 0 1 12 12V62a12 12 0 0 1-12 12H62L46 88V74H36A12 12 0 0 1 24 62V34A12 12 0 0 1 36 22Z"/><path class="li" d="M42 41H112"/><path class="ls" d="M42 55H90"/><circle cx="176" cy="46" r="17" fill="#ee6f9d"/><circle cx="216" cy="46" r="17" fill="#f2c230"/><circle cx="176" cy="86" r="17" fill="#5fb37c"/><circle cx="216" cy="86" r="17" fill="#5a9fe0"/>`)]
];
let guide = null; // { n: passo, first: abriu sozinha }
function guideDlg(n = 0, first = false) {
  const [title, a, b, art] = GUIDE[n], last = n === GUIDE.length - 1;
  open(title, `<div class="how">${art}<p>${a}</p><p>${b}</p>${last ? `<p class="sub">Para rever estas instruções, toque em Perfil e em Como usar o app.</p>` : ""}</div>
  <div class="steps" role="img" aria-label="Passo ${n + 1} de ${GUIDE.length}">${GUIDE.map((_, i) => `<i${i === n ? ' class="on"' : ""}></i>`).join("")}</div>
  <div class="acts">${n ? `<button class="sec" data-a="guide" data-v="${n - 1}">Voltar</button>` : `<button class="sec" data-a="close">Pular</button>`}<button class="pri" data-a="${last ? "close" : "guide"}" data-v="${n + 1}">${last ? "Começar" : "Próximo"}</button></div>`);
  if (last) LS.set("instrucoes", 1);
  guide = { n, first }; $(".pri", dlg).focus({ preventScroll: true });
}
dlg.addEventListener("close", () => { // pular, concluir ou voltar: já conta como vista
  if (!guide) return; const { first } = guide; guide = null; LS.set("instrucoes", 1);
  if (first && invite && store.me) joinForm();
});
function lookDlg() {
  const { id, mode } = Theme.saved, dark = Theme.apply();
  open("Aparência", `<fieldset class="pals" aria-label="Cor do fundo">${Theme.list.map(p => { const c = Theme.colors(p, dark); return `<label><input type="radio" name="pal" value="${p.id}" data-look="id"${p.id === id ? " checked" : ""}><i style="--p:${c.paper};--d:${c.pri}"></i>${p.name}</label>`; }).join("")}</fieldset>
  <fieldset class="seg" aria-label="Claro ou escuro">${[["auto", "Automático"], ["light", "Claro"], ["dark", "Escuro"]].map(([v, n]) => `<label><input type="radio" name="mode" value="${v}" data-look="mode"${v === mode ? " checked" : ""}><span>${n}</span></label>`).join("")}</fieldset>
  <p class="sub">A escolha vale só neste aparelho. As outras pessoas continuam com as cores delas.</p>`);
}
const chatBtn = id => `<button class="sec" data-a="chat" data-v="${esc(id)}">Abrir conversa</button>`;
function calDlg(id) {
  const c = cals.find(c => c.id === id); if (!c) return calsDlg();
  const mem = Object.entries(c.members || {});
  if (!mine(c)) return open(c.name, `<p>Agenda de ${esc(c.ownerName)}. ${c.edit ? "Você pode ver e editar os eventos." : "Você pode ver os eventos."}</p>${chatBtn(id)}<button class="dan" data-a="leave" data-v="${esc(id)}" data-sure="Toque de novo para sair">Sair desta agenda</button>`);
  open(c.name, `<p>Quem digitar este código no app passa a acompanhar a agenda.</p><div class="code">${esc(showCode(c.code))}</div>
  ${chatBtn(id)}
  <div class="acts"><button class="pri" data-a="share" data-v="${esc(id)}">Enviar convite</button><button class="sec" data-a="copy" data-v="${esc(id)}">Copiar código</button></div>
  <label class="chk sw">Quem tem o código também pode editar eventos<input type="checkbox" data-a="edit" data-v="${esc(id)}"${c.edit ? " checked" : ""}></label>
  <div><b>Pessoas nesta agenda</b>${mem.map(([u, x]) => `<div class="row"><span class="av" aria-hidden="true">${initial(x.name)}</span><span>${esc(x.name)}</span><button class="dan" data-a="kick" data-c="${esc(id)}" data-v="${esc(u)}" data-sure="Confirmar">Remover</button></div>`).join("") || `<p class="sub">Ninguém entrou ainda.</p>`}</div>
  <p class="sub">Remover alguém também troca o código, para a pessoa não conseguir voltar.</p>
  <div class="acts"><button class="sec" data-a="editcal" data-v="${esc(id)}">Nome e cor</button><button class="sec" data-a="recode" data-v="${esc(id)}" data-sure="Toque de novo para trocar">Trocar código</button></div>
  <button class="dan" data-a="delcal" data-v="${esc(id)}" data-sure="Toque de novo: apaga para todos">Excluir agenda</button>`);
}
const calForm = c => open(c ? "Mudar agenda" : "Criar agenda", `<input type="hidden" name="id" value="${esc(c?.id)}"><label>Nome<input name="name" required maxlength="40" placeholder="Família, trabalho, time…" value="${esc(c?.name)}"></label>${colorPick(col(c?.color))}<p class="err" role="alert"></p><button class="pri">${c ? "Salvar agenda" : "Criar agenda"}</button>`, "cal");
const joinForm = () => open("Entrar com código", `<label>Código da agenda<input name="code" required autocapitalize="characters" autocomplete="off" placeholder="ABCD-2345" value="${invite ? esc(showCode(invite)) : ""}"></label><p class="err" role="alert"></p><button class="pri">Entrar na agenda</button>`, "join");

function alarmHint(ev) {
  const where = Alarm.native ? "Toca só neste celular, mesmo com o app fechado." : store.demo ? "No Android, toca mesmo com o app fechado. Nesta demonstração, só com a página aberta." : "Neste aparelho, toca só com o app aberto na tela.";
  return `<p class="sub">${ev && !ev.h ? "Em evento de dia todo, conta a partir das 8h. " : ""}${where}</p>`;
}
function eventDlg(cid, eid) {
  const c = cals.find(c => c.id === cid), ev = c?.events?.[eid]; if (!ev) return;
  const rep = { day: "Repete todo dia", week: "Repete toda semana", month: "Repete todo mês", year: "Repete todo ano" }[ev.rep];
  open(ev.t, `<div class="det" style="--c:${col(c.color)}"><p><b>${D.br(ev.d)}${ev.e && ev.e !== ev.d ? " até " + D.br(ev.e) : ""}</b><br>${ev.h ? esc(ev.h) + (ev.hf ? " às " + esc(ev.hf) : "") : "Dia todo"}${rep ? `<br>${rep}${ev.until ? " até " + D.br(ev.until) : ""}` : ""}</p>${ev.loc ? `<p>${esc(ev.loc)}</p>` : ""}${ev.notes ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(ev.notes)}</p>` : ""}<p class="sub">${esc(c.name)}. Marcado por ${esc(ev.by)}.</p></div>
  <label>Despertador<select data-alarm="${esc(cid)}/${esc(eid)}">${alarmPick(Alarm.get(cid, eid))}</select></label>
  ${alarmHint(ev)}
  ${canEdit(c) ? `<div class="acts"><button class="pri" data-a="editev" data-c="${esc(cid)}" data-v="${esc(eid)}">Editar</button><button class="sec" data-a="delev" data-c="${esc(cid)}" data-v="${esc(eid)}" data-sure="${ev.rep ? "Apagar toda a série?" : "Toque de novo"}">Excluir</button></div>` : ""}`);
}
function eventForm(cid, eid) {
  const list = cals.filter(canEdit);
  if (!list.length) { calForm(); return toast("Crie uma agenda para marcar eventos."); }
  const ev = eid ? cals.find(c => c.id === cid).events[eid] : { d: sel, h: sel === D.today() ? D.pad(Math.min(23, new Date().getHours() + 1)) + ":00" : "09:00" };
  if (!eid && ev.h < "23") ev.hf = D.pad(+ev.h.slice(0, 2) + 1) + ":00";
  open(eid ? "Editar evento" : "Novo evento", `<input type="hidden" name="eid" value="${esc(eid)}"><input type="hidden" name="old" value="${esc(cid)}">
  <label>Título<input name="t" required maxlength="120" value="${esc(ev.t)}"></label>
  <label>Agenda<select name="cal">${list.map(c => `<option value="${esc(c.id)}"${c.id === cid ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
  <div class="two"><label>Começa em<input name="d" type="date" required value="${esc(ev.d)}"></label><label>Termina em<input name="e" type="date" value="${esc(ev.e || ev.d)}"></label></div>
  <label class="chk sw">Dia todo<input type="checkbox" name="all" data-t="times"${ev.h ? "" : " checked"}></label>
  <div class="two" id="times"${ev.h ? "" : " hidden"}><label>Hora<input name="h" type="time" value="${esc(ev.h)}"></label><label>Até<input name="hf" type="time" value="${esc(ev.hf)}"></label></div>
  <div class="two"><label>Repetir<select name="rep" data-t="until">${[["", "Não repete"], ["day", "Todo dia"], ["week", "Toda semana"], ["month", "Todo mês"], ["year", "Todo ano"]].map(([v, n]) => `<option value="${v}"${(ev.rep || "") === v ? " selected" : ""}>${n}</option>`).join("")}</select></label><label id="until"${ev.rep ? "" : " hidden"}>Repetir até<input name="until" type="date" value="${esc(ev.until)}"></label></div>
  <label>Despertador<select name="al">${alarmPick(eid ? Alarm.get(cid, eid) : "")}</select></label>
  <label>Local<input name="loc" maxlength="200" value="${esc(ev.loc)}"></label><label>Observações<textarea name="notes" maxlength="2000">${esc(ev.notes)}</textarea></label>
  <p class="err" role="alert"></p><button class="pri">Salvar evento</button>`, "event");
}

// Sem a permissão de notificações o Android não deixa o despertador aparecer.
function askNotify() { setTimeout(() => { if (Alarm.native && Alarm.queue.length && !window.AndroidApp.podeAvisar()) toast("Libere as notificações do Calendário Familiar para o despertador tocar. O atalho está no seu perfil."); }, 6000); }
// ---------- Ações ----------
// Em segundo plano vira notificação; com o app aberto, só um recado rápido.
function tell() {
  if (!News.native && document.hidden) return; // app fora da tela: quem avisa é a atualização em segundo plano
  const l = News.check(cals, chats, store.me, hidden, seen);
  if (News.native) { if (News.on && l.length) window.AndroidApp.novidades(JSON.stringify(News.few(l))); return; }
  const evs = l.filter(x => x.dia); if (evs.length) toast(evs.length > 1 ? `${evs.length} novidades nas suas agendas.` : `${evs[0].t}: ${evs[0].b}`);
  // Só pede a permissão quando já existe alguém na agenda para avisar.
  if (News.on && !dlg.open && LS.get("instrucoes") && !LS.get("pediuAvisos") && typeof window.AndroidApp?.pedirAvisos === "function" && cals.some(c => !mine(c) || Object.keys(c.members || {}).length)) { LS.set("pediuAvisos", 1); window.AndroidApp.pedirAvisos(); }
}
async function sync() {
  if (!store.me) return;
  const snap = () => JSON.stringify([cals, offline, cals.map(c => unread(c.id))]), was = snap();
  try { cals = await store.load(); offline = false; await pullChats(); tell(); } catch (e) { offline = true; }
  if (store.me && was !== snap()) render(); // só redesenha se algo mudou
  if (!offline) window.AndroidApp?.pronto?.(); // avisa a atualização em segundo plano
}
async function copy(t) { try { await navigator.clipboard.writeText(t); toast("Copiado."); } catch { toast("Não deu para copiar. Segure o dedo no código para selecionar."); } }
const find = id => cals.find(c => c.id === id);
const act = {
  day: v => { // tocar de novo no mesmo dia oculta os eventos
    if (panel && v === sel) return act.hide();
    panel = panel ? "on" : "new"; if (v !== sel && $("#roll")) $("#roll").scrollTop = 0; sel = v; month = v.slice(0, 7); render(); $("#side").scrollIntoView({ block: "end" });
  },
  hide: () => { const p = $("#side"); if (!p) return; p.classList.remove("enter"); p.style.transition = "transform .2s ease-in, opacity .2s"; p.style.transform = "translateY(100%)"; p.style.opacity = 0; panel = ""; setTimeout(render, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 200); },
  mon: v => { const [y, m] = month.split("-").map(Number); month = D.ymd(y, m - 1 + +v, 1).slice(0, 7); slide = +v > 0 ? "next" : "prev"; const t = D.today(); sel = t.startsWith(month) ? t : month + "-01"; panel = ""; render(); },
  today: () => { sel = D.today(); month = sel.slice(0, 7); render(); }, new: () => eventForm(), cals: calsDlg, look: lookDlg, me: meDlg, guide: v => guideDlg(+v || 0, !!guide?.first), widgets: widgetsDlg,
  pin: v => {
    if (store.demo) return toast("No app Android, este botão coloca o widget na tela inicial.");
    if (!window.AndroidApp.fixar(v)) toast("Segure o dedo na tela inicial do celular, toque em Widgets e procure Calendário Familiar.");
  },
  chats: chatsDlg, chat: chatDlg,
  pick: (v, c, el) => { const b = el.nextElementSibling; b.hidden = !b.hidden; },
  delmsg: async v => { await store.delMsg(chatId, v); await pullChat(true); }, ring: () => { Alarm.test(); if (Alarm.native) toast("Vai tocar em 10 segundos. Bloqueie a tela para ver como aparece."); }, perm: () => window.AndroidApp.abrirAjustes(), cal: calDlg, newcal: () => calForm(), join: joinForm, close: () => dlg.close(),
  vis: (v, c, el) => { el.checked ? hidden.delete(v) : hidden.add(v); LS.set("ocultas", [...hidden]); render(); },
  event: (v, c) => eventDlg(c, v), editev: (v, c) => eventForm(c, v), editcal: v => calForm(find(v)),
  news: (v, c, el) => { LS.set("avisos", el.checked); if (el.checked) window.AndroidApp?.pedirAvisos?.(); toast(el.checked ? "Avisos ligados." : "Avisos desligados."); },
  delev: async (v, c) => { News.mine(c, v); await store.delEvent(c, v); Alarm.set(c, v, ""); dlg.close(); await sync(); toast("Evento excluído."); },
  edit: async (v, c, el) => { try { await store.updateCal(v, { edit: el.checked }); await sync(); } catch (e) { el.checked = !el.checked; throw e; } },
  recode: async v => { await store.newCode(find(v)); await sync(); calDlg(v); toast("Código trocado. Quem já entrou continua."); },
  kick: async (v, c) => { await store.removeMember(find(c), v); await sync(); calDlg(c); toast("Pessoa removida e código trocado."); },
  delcal: async v => { await store.delCal(find(v)); await sync(); calsDlg(); toast("Agenda excluída."); },
  leave: async v => { await store.leave(find(v)); await sync(); calsDlg(); toast("Você saiu da agenda."); },
  copy: v => copy(showCode(find(v).code)),
  share: async v => {
    const c = find(v), site = cfg.siteURL || (/^https/.test(location.href) && !window.AndroidApp && !store.demo ? location.origin + location.pathname : "");
    const text = `Acompanhe a agenda “${c.name}” no app Calendário Familiar. Código: ${showCode(c.code)}${site ? `\n${site}?codigo=${c.code}` : ""}`;
    if (window.AndroidApp) return window.AndroidApp.share(text);
    try { await navigator.share({ text }); } catch (e) { if (e.name !== "AbortError") copy(text); }
  },
  out: () => { store.signOut(); location.reload(); }, google: async () => {
    if (!store.demo) await store.signInGoogle(await new Promise((ok, no) => { googleWait = [ok, no]; window.AndroidApp.google(cfg.googleClientId); }));
    await enter();
  },
  entry: () => { dlg.close(); login(); }, tostart: () => login(), toup: () => login("up"), tologin: () => login("in"),
  reset: async () => { const e = $("#f-email"); if (!e.reportValidity()) return; await store.reset(e.value.trim()); toast("Se houver conta com este e-mail, o link para criar outra senha chega em instantes."); }
};
document.addEventListener("click", async e => {
  if (e.target.closest(".pull") && e.detail) return; // com dedo ou mouse, quem fecha é o gesto
  const el = e.target.closest("[data-a]"); if (!el) { if (e.target === dlg) dlg.close(); return; }
  if (el.dataset.sure && !el.dataset.armed) { // excluir e afins pedem um segundo toque
    const old = el.textContent; el.dataset.armed = 1; el.textContent = el.dataset.sure;
    setTimeout(() => { delete el.dataset.armed; el.textContent = old; }, 4000); return;
  }
  const btn = el.tagName === "BUTTON"; if (btn) el.disabled = true;
  try { await act[el.dataset.a](el.dataset.v, el.dataset.c, el); } catch (x) { toast(x.message); } finally { if (btn) el.disabled = false; }
});
const send = {
  in: f => store.signIn(f.email.trim(), f.pass).then(enter), up: f => store.signUp(f.name.trim(), f.email.trim(), f.pass).then(enter),
  cal: async f => { const id = f.id || await store.createCal(f.name.trim(), f.color); if (f.id) await store.updateCal(id, { name: f.name.trim(), color: f.color }); await sync(); calDlg(id); },
  msg: async f => { const m = f.m.trim(); if (!m) return; await store.sendMsg(chatId, m); const i = $("#say"); if (i) { i.value = ""; i.focus(); } await pullChat(true); },
  join: async f => { const code = cleanCode(f.code); if (code.length !== 8) throw Error("O código tem 8 letras e números."); await store.join(code); invite = ""; await sync(); dlg.close(); toast("Pronto. A agenda já aparece no seu calendário."); },
  event: async f => {
    const e = f.e || f.d;
    if (e < f.d) throw Error("A data final vem antes da inicial.");
    if (D.num(e) - D.num(f.d) > 366) throw Error("O evento pode durar no máximo um ano.");
    if (f.all) f.h = f.hf = "";
    else if (!f.h) throw Error("Informe a hora de início ou marque Dia todo.");
    if (f.hf && e === f.d && f.hf < f.h) throw Error("A hora final vem antes da inicial.");
    if (f.rep && f.until && f.until < f.d) throw Error("A repetição termina antes de começar.");
    const ev = { t: f.t.trim(), d: f.d, by: store.me.name, u: store.me.uid, un: store.me.name }; // u e un: quem mudou por último
    if (!ev.t) throw Error("Dê um título ao evento.");
    if (e !== f.d) ev.e = e;
    for (const k of ["h", "hf", "rep", "loc", "notes"]) if (f[k].trim()) ev[k] = f[k].trim();
    if (ev.rep && f.until) ev.until = f.until;
    const eid = f.eid || rnd(12), before = f.eid && find(f.old)?.events[f.eid]; if (before) ev.by = before.by;
    News.mine(f.cal, eid); await store.saveEvent(f.cal, eid, ev);
    if (f.eid && f.old !== f.cal) { News.mine(f.old, eid); await store.delEvent(f.old, eid); Alarm.set(f.old, eid, ""); }
    Alarm.set(f.cal, eid, f.al);
    sel = f.d; month = sel.slice(0, 7); panel ||= "new"; await sync(); render(); dlg.close(); askNotify(); toast("Evento salvo.");
  }
};
// Mostra só os campos que fazem sentido no formulário de evento.
document.addEventListener("change", e => {
  if (e.target.dataset.alarm) { Alarm.set(...e.target.dataset.alarm.split("/"), e.target.value); render(); toast(e.target.value === "" ? "Despertador desligado." : "Despertador ligado."); return askNotify(); }
  const look = e.target.dataset.look;
  if (look) { // aplica na hora; as amostras acompanham o claro e o escuro
    const dark = Theme.save({ [look]: e.target.value }); syncWidget();
    if (look === "mode") document.querySelectorAll(".pals i").forEach((el, n) => { const c = Theme.colors(Theme.list[n], dark); el.style.cssText = `--p:${c.paper};--d:${c.pri}`; });
    return;
  }
  const t = e.target.dataset.t; if (!t) return;
  $("#" + t).hidden = t === "times" ? e.target.checked : !e.target.value;
  if (t === "times" && !e.target.checked && !$("[name=h]").value) $("[name=h]").value = "09:00";
});
// Arrastar o painel para baixo oculta os eventos do dia.
const pull = {
  start(y) { const p = $("#side"); if (p) { drag = { y, t: Date.now(), d: 0 }; p.classList.remove("enter"); p.style.transition = "none"; } },
  move(y) { drag.d = Math.max(0, y - drag.y); $("#side").style.transform = `translateY(${drag.d}px)`; },
  end() {
    const { d, t } = drag, p = $("#side"); drag = null;
    if (d > 70 || (d > 24 && d / (Date.now() - t) > .5)) return act.hide();
    p.style.transition = "transform .18s ease-out"; p.style.transform = ""; if (d > 6) p.dataset.moved = 1; setTimeout(() => delete p.dataset.moved, 50);
  }
};
document.addEventListener("pointerdown", e => { const g = e.target.closest("#grab"); if (g && e.isPrimary && matchMedia("(max-width: 759px)").matches) { pull.start(e.clientY); try { g.setPointerCapture(e.pointerId); } catch {} } });
document.addEventListener("pointermove", e => { if (drag && !drag.list) pull.move(e.clientY); });
for (const n of ["pointerup", "pointercancel"]) document.addEventListener(n, () => {
  if (!drag || drag.list) return;
  if (drag.d < 6 && n === "pointerup") { drag = null; if (tapPull) act.hide(); else $("#side").style.transform = ""; } else pull.end();
});
let tapPull = false; document.addEventListener("pointerdown", e => { tapPull = !!e.target.closest(".pull"); }, true);
// Na lista, o arrasto só vale quando ela já está no começo; senão o dedo rola os eventos.
let roll0 = null;
document.addEventListener("touchstart", e => { const r = e.target.closest("#roll"); roll0 = r && r.scrollTop <= 0 && e.touches.length === 1 && innerWidth < 760 ? e.touches[0].clientY : null; }, { passive: true });
document.addEventListener("touchmove", e => {
  if (roll0 == null) return; const y = e.touches[0].clientY;
  if (!drag) { if (y - roll0 > 8) { pull.start(roll0); drag.list = true; } else { if (y < roll0) roll0 = null; return; } }
  if (e.cancelable) e.preventDefault(); pull.move(y);
}, { passive: false });
for (const n of ["touchend", "touchcancel"]) document.addEventListener(n, () => { roll0 = null; if (drag?.list) pull.end(); });
// Pinça sobre o mês aumenta ou diminui os números; o tamanho fica salvo neste aparelho.
let pinch = null, zoom = 1;
const setZoom = z => { zoom = Math.min(1.6, Math.max(.8, +z || 1)); if (Math.abs(zoom - 1) < .04) zoom = 1; document.documentElement.style.setProperty("--z", zoom.toFixed(3)); };
const gap = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
setZoom(LS.get("zoom"));
document.addEventListener("touchstart", e => { const t = e.touches; if (!pinch && t.length === 2 && [...t].every(x => x.target.closest?.(".grid"))) pinch = { d: Math.max(30, gap(t)), z: zoom }; }, { passive: true });
document.addEventListener("touchmove", e => { if (!pinch) return; if (e.cancelable) e.preventDefault(); if (e.touches.length > 1) setZoom(pinch.z * gap(e.touches) / pinch.d); }, { passive: false });
for (const n of ["touchend", "touchcancel"]) document.addEventListener(n, e => {
  if (!pinch || e.touches.length > 1) return; const { z, late } = pinch; pinch = null;
  if (z !== zoom) { LS.set("zoom", zoom); toast(`Números em ${Math.round(zoom * 100)}%`); }
  if (late) render();
});
// Deslizar o dedo sobre o mês passa para o anterior ou o próximo.
let sw = null;
document.addEventListener("touchstart", e => { const t = e.touches[0]; sw = e.touches.length === 1 && e.target.closest(".grid") ? [t.clientX, t.clientY] : null; }, { passive: true });
document.addEventListener("touchend", e => {
  if (!sw) return; const t = e.changedTouches[0], dx = t.clientX - sw[0], dy = t.clientY - sw[1]; sw = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(dy)) act.mon(dx < 0 ? 1 : -1);
}, { passive: true });
document.addEventListener("submit", async e => {
  e.preventDefault(); const b = $("button.pri", e.target), er = $(".err", e.target); b.disabled = true; er.textContent = "";
  try { await send[e.target.dataset.f](Object.fromEntries(new FormData(e.target))); } catch (x) { er.textContent = x.message; } finally { b.disabled = false; }
});
async function enter() { render(); await sync(); if (!LS.get("instrucoes") && !dlg.open) guideDlg(0, true); else if (invite) joinForm(); }
// O botão Voltar do Android fecha a janela aberta antes de sair do app.
window.voltar = () => { if ($("#alarm").open) { Alarm.stop(); $("#alarm").close(); return true; } if (!dlg.open && $(".login form")) { login(); return true; } if (!dlg.open && panel) { act.hide(); return true; } if (dlg.open) { dlg.close(); return true; } return false; };

// Toques nos widgets do Android.
window.abrirDia = d => { if (!store.me || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return; dlg.close(); sel = d; month = d.slice(0, 7); panel = "new"; render(); };
window.abrirConversa = id => { if (!store.me || !find(id)) return; dlg.close(); chatDlg(id); };
window.novoEvento = () => { if (!store.me) return; dlg.close(); sel = D.today(); eventForm(); };

render(); if (store.me) enter();
if (!store.demo) {
  setInterval(() => { if (!document.hidden) sync(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); });
  if (!window.AndroidApp) navigator.serviceWorker?.register("sw.js").catch(() => {});
}
}
