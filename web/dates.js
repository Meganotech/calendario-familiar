// Datas como texto AAAA-MM-DD; contas em UTC para não sofrer com fuso.
const D = {
  pad: n => String(n).padStart(2, "0"),
  ymd: (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10), // m começa em 0
  num: s => Date.parse(s + "T00:00:00Z") / 864e5,
  add: (s, n) => new Date((D.num(s) + n) * 864e5).toISOString().slice(0, 10),
  today() { const t = new Date(); return `${t.getFullYear()}-${D.pad(t.getMonth() + 1)}-${D.pad(t.getDate())}`; },
  dow: s => new Date(s + "T00:00:00Z").getUTCDay(),
  months: ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"],
  days: ["domingo","segunda-feira","terça-feira","quarta-feira","quinta-feira","sexta-feira","sábado"],
  br: s => s.split("-").reverse().join("/"),

  // Um início da série cai nesse dia?
  starts(ev, s) {
    if (s < ev.d || (ev.until && s > ev.until)) return false;
    if (s === ev.d) return true;
    const [y, m, d] = ev.d.split("-").map(Number), [y2, m2, d2] = s.split("-").map(Number);
    const last = new Date(Date.UTC(y2, m2, 0)).getUTCDate(); // mês curto: usa o último dia
    switch (ev.rep) {
      case "day": return true;
      case "week": return (D.num(s) - D.num(ev.d)) % 7 === 0;
      case "month": return d2 === Math.min(d, last);
      case "year": return m2 === m && d2 === Math.min(d, last);
    }
    return false;
  },
  // Devolve a data de início da ocorrência que cobre o dia, ou null.
  on(ev, s) {
    const len = Math.min(366, Math.max(0, ev.e ? D.num(ev.e) - D.num(ev.d) : 0));
    for (let k = 0; k <= len; k++) { const a = D.add(s, -k); if (a < ev.d) break; if (D.starts(ev, a)) return a; }
    return null;
  },
  // Domingo de Páscoa do ano da data
  easter(s) {
    const y = +s.slice(0, 4), a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const h = (19*a + b - (b>>2) - Math.floor((b - Math.floor((b+8)/25) + 1)/3) + 15) % 30;
    const l = (32 + 2*(b%4) + 2*(c>>2) - h - c%4) % 7, m = Math.floor((a + 11*h + 22*l) / 451);
    const n = h + l - 7*m + 114;
    return D.ymd(y, Math.floor(n/31) - 1, n % 31 + 1);
  },
  // Feriados nacionais do dia, em lista: Tiradentes e Sexta-feira Santa podem cair juntos.
  holidays(s) {
    const easter = D.easter(s), f = { "01-01":"Confraternização Universal","04-21":"Tiradentes","05-01":"Dia do Trabalho","09-07":"Independência do Brasil","10-12":"Nossa Senhora Aparecida","11-02":"Finados","11-15":"Proclamação da República","11-20":"Consciência Negra","12-25":"Natal" };
    return [f[s.slice(5)], s === D.add(easter, -2) && "Sexta-feira Santa"].filter(Boolean);
  },
  holiday: s => D.holidays(s).join(", "),
  // Datas conhecidas que não são feriado nacional.
  specials(s) {
    const n = D.num(s) - D.num(D.easter(s)), md = s.slice(5), sunday2 = D.dow(s) === 0 && +s.slice(8) >= 8 && +s.slice(8) <= 14;
    return [(n === -48 || n === -47) && "Carnaval", n === 0 && "Páscoa", n === 60 && "Corpus Christi",
      sunday2 && md.startsWith("05") && "Dia das Mães", sunday2 && md.startsWith("08") && "Dia dos Pais"].filter(Boolean);
  }
};
