// Paletas do calendário. Cada uma parte de uma cor (k) misturada ao fundo e de uma cor de destaque (pri).
const Theme = {
  list: [
    { id: "branco", name: "Branco", pri: "#8a1538" },
    { id: "rosa", name: "Rosa", k: "#ee6f9d", pri: "#b02a5c" },
    { id: "pessego", name: "Pêssego", k: "#f58a5b", pri: "#a3431b" },
    { id: "amarelo", name: "Amarelo", k: "#f2c230", pri: "#7a5800" },
    { id: "verde", name: "Verde", k: "#5fb37c", pri: "#2b6b45" },
    { id: "azul", name: "Azul", k: "#5a9fe0", pri: "#1f5594" },
    { id: "lavanda", name: "Lavanda", k: "#9b7fe0", pri: "#5f3f9e" },
    { id: "cinza", name: "Cinza", k: "#77828e", pri: "#3d4650" }
  ],
  mix(a, b, t) { // t = quanto de "a" entra em "b"
    const n = (c, i) => parseInt(c.slice(i, i + 2), 16);
    return "#" + [1, 3, 5].map(i => Math.round(n(a, i) * t + n(b, i) * (1 - t)).toString(16).padStart(2, "0")).join("");
  },
  get saved() { const s = LS.get("aparencia") || {}; return { id: this.list.some(p => p.id === s.id) ? s.id : "branco", mode: ["light", "dark"].includes(s.mode) ? s.mode : "auto" }; },
  colors(p, dark) {
    const m = this.mix, w = "#ffffff", b = "#161316";
    if (!p.k) return dark ? { paper: "#1c171b", pri: "#b5375f" } : { paper: w, pri: p.pri };
    return dark
      ? { paper: m(p.k, b, .17), wall: m(p.k, b, .07), field: m(p.k, b, .27), line: m(p.k, b, .33), tint: m(p.k, b, .38), soft: m(p.k, "#c4bfc3", .15), pri: m(p.pri, w, .88), lnk: m(p.k, w, .6) }
      : { paper: m(p.k, w, .2), wall: m(p.k, w, .36), field: m(p.k, w, .06), line: m(p.k, w, .42), tint: m(p.k, w, .38), soft: m(p.pri, "#4f494d", .2), pri: p.pri, lnk: p.pri };
  },
  apply() {
    const { id, mode } = this.saved, root = document.documentElement, given = !this.forced && root.dataset.theme,
      dark = mode === "auto" ? (given ? given === "dark" : matchMedia("(prefers-color-scheme: dark)").matches) : mode === "dark";
    if (mode !== "auto") root.dataset.theme = mode; else if (this.forced) delete root.dataset.theme;
    this.forced = mode !== "auto";
    const p = this.list.find(p => p.id === id), c = this.colors(p, dark);
    for (const k of ["paper", "wall", "field", "line", "tint", "soft", "pri", "lnk"]) p.k ? root.style.setProperty("--" + k, c[k]) : root.style.removeProperty("--" + k);
    // céu e colinas da tela de entrada seguem a paleta
    root.style.setProperty("--h1", p.k ? this.mix(p.k, "#ffffff", .8) : "#ff8a5c"); root.style.setProperty("--h2", p.k ? this.mix(p.k, p.pri, .45) : "#d8295f"); root.style.setProperty("--h3", this.mix(p.pri, "#1d0716", .62));
    document.querySelector("meta[name=theme-color]").content = c.paper;
    try { window.AndroidApp?.barra?.(c.paper, dark); } catch {}
    return dark;
  },
  save(patch) { LS.set("aparencia", { ...this.saved, ...patch }); return this.apply(); }
};
Theme.apply();
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => Theme.apply());
