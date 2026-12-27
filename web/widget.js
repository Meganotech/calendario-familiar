// Dados dos widgets da tela inicial do Android: eventos já calculados, por dia, com as cores da paleta.
const Widget = {
  key: "",
  get native() { return typeof window.AndroidApp?.widget === "function"; },
  build(cals, logged, today = D.today()) {
    const css = getComputedStyle(document.documentElement), cor = {}, dias = {}, fer = [];
    for (const k of ["paper", "ink", "soft", "line", "pri", "red"]) cor[k] = css.getPropertyValue("--" + k).trim();
    cor.paper = cor.paper.length === 4 ? "#ffffff" : cor.paper;
    if (!logged) return { logado: false, cor, dias, fer };
    const [y, m] = today.split("-").map(Number), from = D.ymd(y, m - 3, 1), to = D.ymd(y, m + 6, 0);
    const evs = cals.flatMap(c => Object.values(c.events || {}).map(ev => ({ ev, c })));
    for (let s = from; s <= to; s = D.add(s, 1)) {
      if (D.holiday(s)) fer.push(s);
      const l = [];
      for (const { ev, c } of evs) {
        if (ev.d > s || (!ev.rep && (ev.e || ev.d) < s)) continue;
        const a = D.on(ev, s); if (a) l.push([ev.t, ev.h && a === s ? ev.h : "", /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : "#1f5fbf", c.name]);
      }
      if (l.length) dias[s] = l.sort((a, b) => a[1].localeCompare(b[1])).slice(0, 20);
    }
    return { logado: true, cor, dias, fer };
  },
  sync(cals, logged) { // só refaz a conta quando algo muda
    if (!this.native) return;
    const k = JSON.stringify([D.today(), logged, cals.map(c => [c.id, c.name, c.color, c.events]), Theme.saved, matchMedia("(prefers-color-scheme: dark)").matches]);
    if (k !== this.key) { this.key = k; window.AndroidApp.widget(JSON.stringify(this.build(cals, logged))); }
  }
};
