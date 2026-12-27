{
const $ = (s, r = document) => r.querySelector(s), dlg = $("#dlg");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const COLORS = ["#1f5fbf", "#c4122f", "#c77700", "#2e7d32", "#7b3fa0", "#00798c", "#8a5a3b"];
const col = c => /^#[0-9a-f]{6}$/i.test(c) ? c : COLORS[0];
const cfg = window.CONFIG || {}, store = cfg.apiKey && cfg.databaseURL ? new Cloud(cfg) : new Demo();
let cals = store.cached(), sel = D.today(), month = sel.slice(0, 7), hidden = new Set(LS.get("ocultas") || []);
let offline = false, invite = cleanCode(new URLSearchParams(location.search).get("codigo") || "");

const mine = c => c.owner === store.me.uid, canEdit = c => mine(c) || c.edit === true;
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
  if (/Android/.test(navigator.userAgent)) return `<p class="note"><a href="folhinha.apk">Baixar o app para Android</a></p>`;
  return "";
}
function render() {
  if (!store.me) return login();
  const [y, m] = month.split("-").map(Number), first = D.ymd(y, m - 1, 1), from = D.add(first, -D.dow(first)), today = D.today();
  const weeks = Math.ceil((D.dow(first) + new Date(Date.UTC(y, m, 0)).getUTCDate()) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => {
    const s = D.add(from, i), evs = eventsOn(s), hol = D.holiday(s);
    const cls = ["day", (i % 7 === 0 || hol) && s !== sel && "red", s.slice(0, 7) !== month && "out", s === today && "today", s === sel && "sel"].filter(Boolean).join(" ");
    const marks = [...new Set(evs.map(e => col(e.c.color)))].slice(0, 4);
    return `<button class="${cls}" data-a="day" data-v="${s}" aria-label="${+s.slice(8)} de ${D.months[+s.slice(5, 7) - 1]}${hol ? ", " + hol : ""}, ${evs.length} evento(s)"${s === sel ? ' aria-current="date"' : ""}><span>${+s.slice(8)}</span><div class="marks">${marks.map(c => `<i style="--c:${c}"></i>`).join("")}</div></button>`;
  }).join("");
  const evs = eventsOn(sel), hol = D.holiday(sel), wd = D.days[D.dow(sel)];
  $("#app").innerHTML = `<div class="sheet">
  <header class="head"><button data-a="mon" data-v="-1" aria-label="Mês anterior">‹</button><h1>${D.months[m - 1]}<small>${y}</small></h1><button data-a="mon" data-v="1" aria-label="Próximo mês">›</button></header>
  ${installNote()}${offline ? `<p class="note">Sem conexão. Mostrando a última cópia salva neste aparelho.</p>` : ""}
  <main class="main"><section class="grid" aria-label="Dias do mês">${["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"].map((d, i) => `<div class="wd${i ? "" : " red"}">${d}</div>`).join("")}${cells}</section>
  <section class="tear" aria-label="Eventos do dia"><div class="big${D.dow(sel) === 0 || hol ? " red" : ""}">${+sel.slice(8)}</div><div><p class="when">${wd[0].toUpperCase() + wd.slice(1)},<br>${D.months[+sel.slice(5, 7) - 1].toLowerCase()} de ${sel.slice(0, 4)}</p>${hol ? `<p class="hol">${hol}</p>` : ""}</div>
  <div class="list">${evs.map(({ c, eid, ev, first }) => `<button class="ev" style="--c:${col(c.color)}" data-a="event" data-c="${esc(c.id)}" data-v="${esc(eid)}"><i></i><time>${ev.h && first ? esc(ev.h) : ev.h ? "segue" : "dia todo"}</time><span><b>${esc(ev.t)}</b><span class="sub">${esc(c.name)}${ev.loc ? "<br>" + esc(ev.loc) : ""}</span></span></button>`).join("")
    || `<p class="empty">${cals.length ? "Nada marcado neste dia." : "Crie sua primeira agenda ou entre em uma com o código que você recebeu. Os dois ficam em Agendas."}</p>`}</div></section></main></div>
  <nav class="bar"><div><button data-a="today">Hoje</button><button class="pri" data-a="new">Novo evento</button><button data-a="cals">Agendas</button></div></nav>`;
}
function login(up = !!invite) {
  $("#app").innerHTML = `<div class="login"><header><h1>Folhinha</h1><p>Sua agenda, compartilhada por código.</p></header>${installNote()}
  <form class="in" data-f="${up ? "up" : "in"}">${invite ? `<p>Você recebeu um convite. ${up ? "Crie sua conta" : "Entre"} para ver a agenda ${esc(showCode(invite))}.</p>` : ""}
  ${up ? `<label>Seu nome<input name="name" id="f-name" required maxlength="40" autocomplete="name"></label>` : ""}
  <label>E-mail<input name="email" id="f-email" type="email" required autocomplete="email"></label>
  <label>Senha<input name="pass" type="password" required minlength="6" autocomplete="${up ? "new-password" : "current-password"}"></label>
  <p class="err" role="alert"></p><button class="pri">${up ? "Criar conta" : "Entrar"}</button>
  <button type="button" class="lnk" data-a="${up ? "tologin" : "toup"}">${up ? "Já tenho conta" : "Criar uma conta"}</button>
  ${up ? "" : `<button type="button" class="lnk" data-a="reset">Esqueci a senha</button>`}</form></div>`;
}
const open = (title, body, form) => {
  const tag = form ? `form data-f="${form}"` : "div";
  dlg.innerHTML = `<${tag} class="in"><div class="top"><h2>${esc(title)}</h2><button type="button" data-a="close">Fechar</button></div>${body}</${form ? "form" : "div"}>`;
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
};
const colorPick = v => `<fieldset class="cols"><legend class="sub">Cor</legend>${COLORS.map((c, i) => `<label style="--c:${c}"><input type="radio" name="color" value="${c}" aria-label="Cor ${i + 1}"${c === v ? " checked" : ""}></label>`).join("")}</fieldset>`;

function calsDlg() {
  open("Agendas", `<div>${cals.map(c => `<div class="row" style="--c:${col(c.color)}"><label class="chk"><input type="checkbox" data-a="vis" data-v="${esc(c.id)}" aria-label="Mostrar ${esc(c.name)}"${hidden.has(c.id) ? "" : " checked"}></label><button data-a="cal" data-v="${esc(c.id)}"><b>${esc(c.name)}</b><br><span class="sub">${mine(c) ? `Sua, com ${Object.keys(c.members || {}).length} pessoa(s)` : "De " + esc(c.ownerName)}</span></button><button class="lnk" data-a="cal" data-v="${esc(c.id)}">${mine(c) ? "Compartilhar" : "Detalhes"}</button></div>`).join("") || `<p class="empty">Você ainda não tem agendas.</p>`}</div>
  <div class="acts"><button class="pri" data-a="newcal">Criar agenda</button><button class="sec" data-a="join">Entrar com código</button></div>
  <div class="top"><span class="sub">${esc(store.me.name)}<br>${esc(store.me.email)}</span><button class="lnk" data-a="out">${store.demo ? "Recomeçar demonstração" : "Sair"}</button></div>`);
}
function calDlg(id) {
  const c = cals.find(c => c.id === id); if (!c) return calsDlg();
  const mem = Object.entries(c.members || {});
  if (!mine(c)) return open(c.name, `<p>Agenda de ${esc(c.ownerName)}. ${c.edit ? "Você pode ver e editar os eventos." : "Você pode ver os eventos."}</p><button class="dan" data-a="leave" data-v="${esc(id)}" data-sure="Toque de novo para sair">Sair desta agenda</button>`);
  open(c.name, `<p>Quem digitar este código no app passa a acompanhar a agenda.</p><div class="code">${esc(showCode(c.code))}</div>
  <div class="acts"><button class="pri" data-a="share" data-v="${esc(id)}">Enviar convite</button><button class="sec" data-a="copy" data-v="${esc(id)}">Copiar código</button></div>
  <label class="chk"><input type="checkbox" data-a="edit" data-v="${esc(id)}"${c.edit ? " checked" : ""}>Quem tem o código também pode editar eventos</label>
  <div><b>Pessoas nesta agenda</b>${mem.map(([u, x]) => `<div class="row"><i style="--c:${col(c.color)}"></i><span>${esc(x.name)}</span><button class="dan" data-a="kick" data-c="${esc(id)}" data-v="${esc(u)}" data-sure="Confirmar">Remover</button></div>`).join("") || `<p class="sub">Ninguém entrou ainda.</p>`}</div>
  <p class="sub">Remover alguém também troca o código, para a pessoa não conseguir voltar.</p>
  <div class="acts"><button class="sec" data-a="editcal" data-v="${esc(id)}">Mudar nome e cor</button><button class="sec" data-a="recode" data-v="${esc(id)}" data-sure="Toque de novo para trocar">Trocar código</button></div>
  <button class="dan" data-a="delcal" data-v="${esc(id)}" data-sure="Toque de novo: apaga para todos">Excluir agenda</button>`);
}
const calForm = c => open(c ? "Mudar agenda" : "Criar agenda", `<input type="hidden" name="id" value="${esc(c?.id)}"><label>Nome<input name="name" required maxlength="40" placeholder="Família, trabalho, time…" value="${esc(c?.name)}"></label>${colorPick(col(c?.color))}<p class="err" role="alert"></p><button class="pri">${c ? "Salvar agenda" : "Criar agenda"}</button>`, "cal");
const joinForm = () => open("Entrar com código", `<label>Código da agenda<input name="code" required autocapitalize="characters" autocomplete="off" placeholder="ABCD-2345" value="${invite ? esc(showCode(invite)) : ""}"></label><p class="err" role="alert"></p><button class="pri">Entrar na agenda</button>`, "join");

function eventDlg(cid, eid) {
  const c = cals.find(c => c.id === cid), ev = c?.events?.[eid]; if (!ev) return;
  const rep = { day: "Repete todo dia", week: "Repete toda semana", month: "Repete todo mês", year: "Repete todo ano" }[ev.rep];
  open(ev.t, `<p><b>${D.br(ev.d)}${ev.e && ev.e !== ev.d ? " até " + D.br(ev.e) : ""}</b><br>${ev.h ? esc(ev.h) + (ev.hf ? " às " + esc(ev.hf) : "") : "Dia todo"}${rep ? `<br>${rep}${ev.until ? " até " + D.br(ev.until) : ""}` : ""}</p>${ev.loc ? `<p>${esc(ev.loc)}</p>` : ""}${ev.notes ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(ev.notes)}</p>` : ""}<p class="sub">${esc(c.name)}. Marcado por ${esc(ev.by)}.</p>
  ${canEdit(c) ? `<div class="acts"><button class="pri" data-a="editev" data-c="${esc(cid)}" data-v="${esc(eid)}">Editar</button><button class="sec" data-a="delev" data-c="${esc(cid)}" data-v="${esc(eid)}" data-sure="${ev.rep ? "Apagar toda a série?" : "Toque de novo"}">Excluir</button></div>` : ""}`);
}
function eventForm(cid, eid) {
  const list = cals.filter(canEdit);
  if (!list.length) { calForm(); return toast("Crie uma agenda para marcar eventos."); }
  const ev = eid ? cals.find(c => c.id === cid).events[eid] : { d: sel };
  open(eid ? "Editar evento" : "Novo evento", `<input type="hidden" name="eid" value="${esc(eid)}"><input type="hidden" name="old" value="${esc(cid)}">
  <label>Título<input name="t" required maxlength="120" value="${esc(ev.t)}"></label>
  <label>Agenda<select name="cal">${list.map(c => `<option value="${esc(c.id)}"${c.id === cid ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
  <div class="two"><label>Começa em<input name="d" type="date" required value="${esc(ev.d)}"></label><label>Termina em<input name="e" type="date" value="${esc(ev.e || ev.d)}"></label></div>
  <div class="two"><label>Hora<input name="h" type="time" value="${esc(ev.h)}"></label><label>Até<input name="hf" type="time" value="${esc(ev.hf)}"></label></div><p class="sub">Sem hora, o evento vale o dia todo.</p>
  <div class="two"><label>Repetir<select name="rep">${[["", "Não repete"], ["day", "Todo dia"], ["week", "Toda semana"], ["month", "Todo mês"], ["year", "Todo ano"]].map(([v, n]) => `<option value="${v}"${(ev.rep || "") === v ? " selected" : ""}>${n}</option>`).join("")}</select></label><label>Repetir até<input name="until" type="date" value="${esc(ev.until)}"></label></div>
  <label>Local<input name="loc" maxlength="200" value="${esc(ev.loc)}"></label><label>Observações<textarea name="notes" maxlength="2000">${esc(ev.notes)}</textarea></label>
  <p class="err" role="alert"></p><button class="pri">Salvar evento</button>`, "event");
}

// ---------- Ações ----------
async function sync() {
  if (!store.me) return;
  const was = JSON.stringify([cals, offline]);
  try { cals = await store.load(); offline = false; } catch (e) { offline = true; }
  if (store.me && was !== JSON.stringify([cals, offline])) render(); // só redesenha se algo mudou
}
async function copy(t) { try { await navigator.clipboard.writeText(t); toast("Copiado."); } catch { toast("Não deu para copiar. Segure o dedo no código para selecionar."); } }
const find = id => cals.find(c => c.id === id);
const act = {
  day: v => { sel = v; month = v.slice(0, 7); render(); },
  mon: v => { const [y, m] = month.split("-").map(Number); month = D.ymd(y, m - 1 + +v, 1).slice(0, 7); const t = D.today(); sel = t.startsWith(month) ? t : month + "-01"; render(); },
  today: () => act.day(D.today()), new: () => eventForm(), cals: calsDlg, cal: calDlg, newcal: () => calForm(), join: joinForm, close: () => dlg.close(),
  vis: (v, c, el) => { el.checked ? hidden.delete(v) : hidden.add(v); LS.set("ocultas", [...hidden]); render(); },
  event: (v, c) => eventDlg(c, v), editev: (v, c) => eventForm(c, v), editcal: v => calForm(find(v)),
  delev: async (v, c) => { await store.delEvent(c, v); dlg.close(); await sync(); toast("Evento excluído."); },
  edit: async (v, c, el) => { try { await store.updateCal(v, { edit: el.checked }); await sync(); } catch (e) { el.checked = !el.checked; throw e; } },
  recode: async v => { await store.newCode(find(v)); await sync(); calDlg(v); toast("Código trocado. Quem já entrou continua."); },
  kick: async (v, c) => { await store.removeMember(find(c), v); await sync(); calDlg(c); toast("Pessoa removida e código trocado."); },
  delcal: async v => { await store.delCal(find(v)); await sync(); calsDlg(); toast("Agenda excluída."); },
  leave: async v => { await store.leave(find(v)); await sync(); calsDlg(); toast("Você saiu da agenda."); },
  copy: v => copy(showCode(find(v).code)),
  share: async v => {
    const c = find(v), site = cfg.siteURL || (/^https/.test(location.href) && !window.AndroidApp && !store.demo ? location.origin + location.pathname : "");
    const text = `Acompanhe a agenda “${c.name}” no app Folhinha. Código: ${showCode(c.code)}${site ? `\n${site}?codigo=${c.code}` : ""}`;
    if (window.AndroidApp) return window.AndroidApp.share(text);
    try { await navigator.share({ text }); } catch (e) { if (e.name !== "AbortError") copy(text); }
  },
  out: () => { store.signOut(); location.reload(); }, toup: () => login(true), tologin: () => login(false),
  reset: async () => { const e = $("#f-email"); if (!e.reportValidity()) return; await store.reset(e.value.trim()); toast("Se houver conta com este e-mail, o link para criar outra senha chega em instantes."); }
};
document.addEventListener("click", async e => {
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
  join: async f => { const code = cleanCode(f.code); if (code.length !== 8) throw Error("O código tem 8 letras e números."); await store.join(code); invite = ""; await sync(); dlg.close(); toast("Pronto. A agenda já aparece no seu calendário."); },
  event: async f => {
    const e = f.e || f.d;
    if (e < f.d) throw Error("A data final vem antes da inicial.");
    if (D.num(e) - D.num(f.d) > 366) throw Error("O evento pode durar no máximo um ano.");
    if (f.hf && !f.h) throw Error("Informe a hora de início.");
    if (f.hf && e === f.d && f.hf < f.h) throw Error("A hora final vem antes da inicial.");
    if (f.rep && f.until && f.until < f.d) throw Error("A repetição termina antes de começar.");
    const ev = { t: f.t.trim(), d: f.d, by: store.me.name };
    if (!ev.t) throw Error("Dê um título ao evento.");
    if (e !== f.d) ev.e = e;
    for (const k of ["h", "hf", "rep", "loc", "notes"]) if (f[k].trim()) ev[k] = f[k].trim();
    if (ev.rep && f.until) ev.until = f.until;
    const eid = f.eid || rnd(12), before = f.eid && find(f.old)?.events[f.eid]; if (before) ev.by = before.by;
    await store.saveEvent(f.cal, eid, ev);
    if (f.eid && f.old !== f.cal) await store.delEvent(f.old, eid);
    sel = f.d; month = sel.slice(0, 7); await sync(); dlg.close(); toast("Evento salvo.");
  }
};
document.addEventListener("submit", async e => {
  e.preventDefault(); const b = $("button.pri", e.target), er = $(".err", e.target); b.disabled = true; er.textContent = "";
  try { await send[e.target.dataset.f](Object.fromEntries(new FormData(e.target))); } catch (x) { er.textContent = x.message; } finally { b.disabled = false; }
});
async function enter() { render(); await sync(); if (invite) joinForm(); }
// O botão Voltar do Android fecha a janela aberta antes de sair do app.
window.voltar = () => { if (dlg.open) { dlg.close(); return true; } return false; };

render(); if (store.me) enter();
if (!store.demo) {
  setInterval(() => { if (!document.hidden) sync(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); });
  if (!window.AndroidApp) navigator.serviceWorker?.register("sw.js").catch(() => {});
}
}
