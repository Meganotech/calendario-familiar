// Novidades: compara os eventos e as mensagens com a última vez e diz o que outra pessoa mudou.
// O que já foi avisado fica neste aparelho ("vistos"), dividido entre o app aberto e a atualização em segundo plano.
const News = {
  get native() { return typeof window.AndroidApp?.novidades === "function"; }, // só existe em segundo plano
  get on() { return LS.get("avisos") !== false; },
  own: new Set(), // o que esta pessoa acabou de mudar aqui não é novidade
  mine(cal, eid) { this.own.add(cal + "/" + eid); },
  pack: ev => [ev.t, ev.d, ev.e || "", ev.h || "", ev.hf || "", ev.rep || "", ev.until || "", ev.loc || "", ev.notes || ""],
  // Próximo dia do evento a partir de hoje, ou null se já passou.
  next(ev, today = D.today()) {
    if (D.on(ev, today)) return today;
    if (ev.d > today) return ev.d;
    if (ev.rep) for (let k = 1; k <= 366; k++) { const s = D.add(today, k); if (D.starts(ev, s)) return s; }
    return null;
  },
  when(ev, s) { const t = D.today(); return (s === t ? "hoje" : s === D.add(t, 1) ? "amanhã" : D.br(s).slice(0, 5)) + (ev.h ? " às " + ev.h : ""); },
  // Devolve a lista de novidades e já guarda tudo como visto.
  check(cals, chats, me, hidden = new Set(), seen = {}) {
    const old = LS.get("vistos"), was = old?.u === me.uid ? old : { ev: {}, msg: {} }, now = { u: me.uid, ev: {}, msg: {} }, out = [];
    const alive = new Set(cals.flatMap(c => Object.keys(c.events || {})));
    for (const c of cals) {
      const evs = now.ev[c.id] = {}, before = was.ev[c.id], show = !hidden.has(c.id);
      for (const [eid, ev] of Object.entries(c.events || {})) {
        const p = evs[eid] = this.pack(ev), b = before?.[eid];
        if (!before || JSON.stringify(b) === JSON.stringify(p)) continue; // agenda recém-chegada não gera avisos
        const mine = this.own.delete(c.id + "/" + eid) || (ev.u ? ev.u === me.uid : !b && ev.by === me.name), day = this.next(ev);
        if (mine || !show || !day) continue;
        const who = ev.u ? ev.un : b ? "" : ev.by, moved = b && [1, 2, 3, 4, 5, 6].some(i => b[i] !== p[i]), w = this.when(ev, day);
        out.push({ k: c.id + "/" + eid, t: ev.t, dia: day, b: !b ? `${who || "Alguém"} marcou para ${w}, em ${c.name}`
          : moved ? `${who || "Alguém"} mudou para ${w}, em ${c.name}` : `${who || "Alguém"} mudou os detalhes (${w}, em ${c.name})` });
      }
      for (const [eid, b] of Object.entries(before || {})) if (!evs[eid]) {
        const ev = { t: b[0], d: b[1], e: b[2], h: b[3], rep: b[5], until: b[6] }, day = this.next(ev);
        if (this.own.delete(c.id + "/" + eid) || alive.has(eid) || !show || !day) continue; // alive: só trocou de agenda
        out.push({ k: c.id + "/" + eid, t: "Excluído: " + b[0], dia: day, b: `Era ${this.when(ev, day)}, em ${c.name}` });
      }
      const list = chats[c.id], t0 = was.msg[c.id];
      now.msg[c.id] = Math.max(t0 || 0, list?.at(-1)?.t || 0);
      if (!list) { if (t0 === undefined) delete now.msg[c.id]; continue; } // conversa não carregou
      const fresh = t0 === undefined || !show ? [] : list.filter(x => x.u !== me.uid && x.t > Math.max(t0, seen[c.id] || 0)), l = fresh.at(-1);
      if (l) out.push({ k: "chat/" + c.id, t: c.name, chat: c.id, b: `${l.n}: ${l.m.slice(0, 200)}${fresh.length > 1 ? ` (e mais ${fresh.length - 1})` : ""}` });
    }
    LS.set("vistos", now);
    return out;
  },
  // Muitas de uma vez viram um aviso só no fim, para não encher o celular.
  few(l, max = 5) { return l.length <= max ? l : [...l.slice(0, max - 1), { k: "mais", t: "Calendário Familiar", b: `E mais ${l.length - max + 1} novidades nas suas agendas` }]; }
};
