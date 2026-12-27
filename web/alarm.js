// Despertadores dos eventos. São pessoais: ficam neste aparelho e não vão para as outras pessoas.
const Alarm = {
  options: [["", "Sem despertador"], ["0", "Na hora"], ["5", "5 minutos antes"], ["10", "10 minutos antes"], ["30", "30 minutos antes"], ["60", "1 hora antes"], ["1440", "1 dia antes"]],
  get native() { return typeof window.AndroidApp?.alarmes === "function"; },
  all() { return LS.get("despertadores") || {}; },
  get(cal, eid) { return this.all()[cal + "/" + eid] ?? ""; },
  set(cal, eid, v) { const a = this.all(), k = cal + "/" + eid; if (v === "" || v == null) delete a[k]; else a[k] = String(v); LS.set("despertadores", a); },
  // Próximos toques, em ordem. Evento de dia todo conta a partir das 8h.
  list(cals, now = Date.now(), days = 90) {
    const out = [], today = D.today();
    for (const [key, min] of Object.entries(this.all())) {
      const [cid, eid] = key.split("/"), c = cals.find(c => c.id === cid), ev = c?.events?.[eid];
      if (!ev) continue;
      for (let k = 0; k <= days; k++) {
        const s = D.add(today, k); if (!D.starts(ev, s)) continue;
        const [y, m, d] = s.split("-").map(Number), [h, i] = (ev.h || "08:00").split(":").map(Number);
        const at = new Date(y, m - 1, d, h, i).getTime() - min * 60000;
        if (at > now) out.push({ at, t: ev.t, b: `${s === today ? "Hoje" : D.br(s).slice(0, 5)}${ev.h ? " às " + ev.h : ", dia todo"}, ${c.name}` });
      }
    }
    return out.sort((a, b) => a.at - b.at).slice(0, 200);
  },
  sent: null, queue: [], snoozed: [],
  sync(cals, logged) { // chamado sempre que a tela ou os dados mudam
    this.queue = logged ? this.list(cals) : [];
    if (!this.native) return;
    const j = JSON.stringify(this.queue); if (j !== this.sent) { this.sent = j; window.AndroidApp.alarmes(j); }
  },
  tick() { // fora do Android, toca enquanto o app estiver aberto
    if (this.native) return;
    const now = Date.now(), due = [...this.queue, ...this.snoozed].filter(a => a.at <= now);
    if (!due.length) return;
    this.queue = this.queue.filter(a => a.at > now); this.snoozed = this.snoozed.filter(a => a.at > now);
    this.show(due[0]);
  },
  show(a) {
    const d = document.getElementById("alarm"), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
    this.stop();
    d.innerHTML = `<div class="in ring"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4s2-1.500 2-6.500ZM10 19.500a2.200 2.200 0 0 0 4 0"/></svg><h2>${esc(a.t)}</h2><p>${esc(a.b)}</p><div class="acts"><button class="sec" id="al-later">Soneca de 10 min</button><button class="pri" id="al-stop">Parar</button></div></div>`;
    if (!d.open) d.showModal();
    this.audio = new Audio("toque.wav"); this.audio.loop = true; this.audio.play().catch(() => {});
    this.off = setTimeout(() => this.audio?.pause(), 60000);
    d.oncancel = () => this.stop();
    document.getElementById("al-stop").onclick = () => { this.stop(); d.close(); };
    document.getElementById("al-later").onclick = () => { this.stop(); d.close(); this.snoozed.push({ ...a, at: Date.now() + 600000 }); };
  },
  stop() { clearTimeout(this.off); this.audio?.pause(); this.audio = null; },
  test() { if (this.native) window.AndroidApp.testar(); else this.show({ t: "Teste do despertador", b: "É assim que um evento vai avisar você." }); }
};
setInterval(() => Alarm.tick(), 5000);
