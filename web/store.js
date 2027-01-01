// Onde os dados ficam. Duas versões com os mesmos métodos: nuvem (Firebase) e demonstração.
const LS = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sem I, L, O, 0 e 1, que se confundem
function rnd(n) { let o = ""; while (o.length < n) for (const b of crypto.getRandomValues(new Uint8Array(n))) if (b < 248 && o.length < n) o += ABC[b % 31]; return o; }
const cleanCode = s => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
const showCode = c => c.slice(0, 4) + "-" + c.slice(4);

const msgKey = () => Date.now().toString(36).padStart(9, "0") + rnd(6); // a ordem das chaves é a ordem do tempo
const sortMsgs = o => Object.entries(o || {}).map(([k, x]) => ({ ...x, k })).sort((a, b) => a.t - b.t);

class Cloud {
  constructor(c) { this.key = c.apiKey; this.db = c.databaseURL.replace(/\/+$/, ""); this.s = LS.get("sessao"); }
  get me() { return this.s && { uid: this.s.uid, name: this.s.name, email: this.s.email }; }
  async id(path, body) {
    let r;
    try { r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${path}?key=${this.key}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
    catch { throw Error("Sem conexão. Confira a internet e tente de novo."); }
    const j = await r.json();
    if (r.ok) return j;
    const m = j.error?.message || "";
    throw Error(/EMAIL_EXISTS/.test(m) ? "Este e-mail já tem conta. Use Entrar."
      : /INVALID_LOGIN|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(m) ? "E-mail ou senha incorretos."
      : /WEAK_PASSWORD/.test(m) ? "Use uma senha com pelo menos 6 caracteres."
      : /INVALID_EMAIL/.test(m) ? "Confira o e-mail digitado."
      : /TOO_MANY/.test(m) ? "Muitas tentativas. Espere alguns minutos."
      : "O servidor recusou o acesso: " + m);
  }
  start(j, name) { this.s = { uid: j.localId, name: name || j.displayName || j.email, email: j.email, rt: j.refreshToken, t: j.idToken, x: Date.now() + j.expiresIn * 1000 }; LS.set("sessao", this.s); }
  async signUp(name, email, password) {
    const j = await this.id("signUp", { email, password, returnSecureToken: true });
    this.start(j, name);
    await this.id("update", { idToken: j.idToken, displayName: name });
  }
  async signIn(email, password) { this.start(await this.id("signInWithPassword", { email, password, returnSecureToken: true })); }
  // Troca a confirmação do Google por uma sessão do app. Mesmo e-mail continua sendo a mesma conta.
  async signInGoogle(idToken) {
    const j = await this.id("signInWithIdp", { postBody: "id_token=" + encodeURIComponent(idToken) + "&providerId=google.com", requestUri: "http://localhost", returnSecureToken: true, returnIdpCredential: true });
    if (!j.idToken) throw Error(j.needConfirmation ? "Este e-mail já tem conta com senha. Entre com e-mail e senha." : "O Google não confirmou o acesso. Tente de novo.");
    this.start(j);
  }
  reset(email) { return this.id("sendOobCode", { requestType: "PASSWORD_RESET", email }); }
  signOut() { this.s = null; LS.set("sessao", null); LS.set("copia", null); LS.set("vistos", null); }
  async token() {
    if (Date.now() < this.s.x - 120000) return this.s.t;
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${this.key}`, { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: this.s.rt }) });
    const j = await r.json();
    if (!r.ok) { if (r.status === 400) { this.signOut(); location.reload(); } throw Error("Não foi possível renovar o acesso."); }
    Object.assign(this.s, { t: j.id_token, rt: j.refresh_token, x: Date.now() + j.expires_in * 1000 }); LS.set("sessao", this.s);
    return this.s.t;
  }
  async req(method, path, body, query = "") {
    let r; path = path.split("/").map(encodeURIComponent).join("/");
    try { r = await fetch(`${this.db}/${path}.json?auth=${await this.token()}${query}`, { method, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch (e) { throw e instanceof TypeError ? Error("Sem conexão. Confira a internet e tente de novo.") : e; }
    const j = await r.json().catch(() => null);
    if (!r.ok) { const e = Error(/denied/i.test(j?.error) ? "Você não tem permissão para fazer isso." : "Erro no servidor: " + (j?.error || r.status)); e.denied = /denied/i.test(j?.error); throw e; }
    return j;
  }
  async load() {
    const u = this.me.uid, ids = Object.keys(await this.req("GET", `users/${u}/cals`) || {});
    const all = await Promise.all(ids.map(async id => {
      let c = null;
      try { c = await this.req("GET", "cals/" + id); } catch (e) { if (!e.denied) throw e; }
      if (!c) { this.req("DELETE", `users/${u}/cals/${id}`).catch(() => {}); return null; } // excluída ou acesso retirado
      return { events: {}, members: {}, ...c, id };
    }));
    const out = all.filter(Boolean); LS.set("copia", out); return out;
  }
  cached() { return LS.get("copia") || []; }
  async createCal(name, color) {
    const { uid, name: ownerName } = this.me, id = rnd(16), code = rnd(8);
    await this.req("PUT", "cals/" + id, { name, color, owner: uid, ownerName, code, edit: false });
    await this.req("PUT", "codes/" + code, id);
    await this.req("PUT", `users/${uid}/cals/${id}`, true);
    return id;
  }
  updateCal(id, p) { return this.req("PATCH", "cals/" + id, p); }
  async delCal(c) { await this.req("DELETE", "chats/" + c.id); await this.req("DELETE", "codes/" + c.code); await this.req("DELETE", "cals/" + c.id); await this.req("DELETE", `users/${this.me.uid}/cals/${c.id}`); }
  async newCode(c) { const code = rnd(8); await this.req("PUT", "codes/" + code, c.id); await this.req("PATCH", "cals/" + c.id, { code }); await this.req("DELETE", "codes/" + c.code); }
  async join(code) {
    const id = await this.req("GET", "codes/" + code), { uid, name } = this.me;
    if (!id) throw Error("Nenhuma agenda com este código. Confira com quem enviou.");
    if (await this.req("GET", `users/${uid}/cals/${id}`)) throw Error("Você já tem esta agenda.");
    await this.req("PUT", `cals/${id}/members/${uid}`, { name, code });
    await this.req("PUT", `users/${uid}/cals/${id}`, true);
    return id;
  }
  async leave(c) { const u = this.me.uid; await this.req("DELETE", `cals/${c.id}/members/${u}`); await this.req("DELETE", `users/${u}/cals/${c.id}`); }
  // Quem é removido conhece o código antigo, por isso ele é trocado junto.
  async removeMember(c, uid) { await this.newCode(c); await this.req("DELETE", `cals/${c.id}/members/${uid}`); }
  saveEvent(cal, eid, ev) { return this.req("PUT", `cals/${cal}/events/${eid}`, ev); }
  delEvent(cal, eid) { return this.req("DELETE", `cals/${cal}/events/${eid}`); }
  // Conversa da agenda: as últimas n mensagens, da mais antiga para a mais nova.
  async messages(cal, n) { return sortMsgs(await this.req("GET", "chats/" + cal, undefined, `&orderBy=%22%24key%22&limitToLast=${n}`)); }
  sendMsg(cal, m) { return this.req("PUT", `chats/${cal}/${msgKey()}`, { u: this.me.uid, n: this.me.name.slice(0, 80), m, t: { ".sv": "timestamp" } }); }
  delMsg(cal, k) { return this.req("DELETE", `chats/${cal}/${k}`); }
}

class Demo {
  constructor() {
    this.demo = true; this.me = { uid: "eu", name: "Você", email: "demonstração" };
    const t = D.today(), a = n => D.add(t, n), ev = (t, d, x) => ({ t, d, by: "Você", ...x });
    this.data = LS.get("demo") || {
      cals: {
        fam: { name: "Família", color: "#1f5fbf", owner: "eu", ownerName: "Você", code: "FAMK7QP3", edit: true, members: { b: { name: "Bia" }, c: { name: "Caio" } }, events: {
          e1: ev("Almoço na casa da vó", t, { h: "12:30", hf: "15:00", loc: "Rua das Acácias, 40" }),
          e2: ev("Dentista do Caio", a(2), { h: "09:00", hf: "09:40", by: "Bia" }),
          e3: ev("Viagem para a praia", a(5), { e: a(8), notes: "Sair cedo para fugir do trânsito." }),
          e4: ev("Tirar o lixo reciclável", a(-20), { rep: "week", h: "19:00", by: "Caio" }) } },
        fut: { name: "Futebol de quinta", color: "#c77700", owner: "z", ownerName: "Rafa", code: "", edit: false, members: { eu: { name: "Você" } }, events: {
          e5: ev("Pelada no society", a((4 - D.dow(t) + 7) % 7 - 28), { rep: "week", h: "20:30", hf: "22:00", loc: "Quadra 2", by: "Rafa" }) } }
      },
      others: { "CORALDEM": { id: "cor", name: "Ensaios do coral", color: "#7b3fa0", owner: "y", ownerName: "Lúcia", code: "", edit: false, members: { eu: { name: "Você" } }, events: { e6: ev("Ensaio geral", a(1), { h: "18:00", hf: "20:00", loc: "Salão paroquial", by: "Lúcia" }) } } }
    };
    const min = n => Date.now() - n * 60000;
    this.data.chats ||= {
      fam: { a1: { u: "b", n: "Bia", m: "Quem leva a sobremesa no almoço?", t: min(1500) }, a2: { u: "eu", n: "Você", m: "Eu levo um pudim.", t: min(1490) }, a3: { u: "c", n: "Caio", m: "Vou chegar umas 12h40, podem começar sem mim.", t: min(42) }, a4: { u: "b", n: "Bia", m: "Tranquilo, a gente espera.", t: min(38) } },
      fut: { b1: { u: "z", n: "Rafa", m: "Quinta tem jogo, confirmem até quarta!", t: min(300) } }
    };
  }
  save() { LS.set("demo", this.data); }
  cached() { return []; }
  async load() { return structuredClone(Object.entries(this.data.cals).map(([id, c]) => ({ ...c, id }))); }
  async createCal(name, color) { const id = rnd(8); this.data.cals[id] = { name, color, owner: "eu", ownerName: "Você", code: rnd(8), edit: false, members: {}, events: {} }; this.save(); return id; }
  async updateCal(id, p) { Object.assign(this.data.cals[id], p); this.save(); }
  async delCal(c) { delete this.data.cals[c.id]; this.save(); }
  async newCode(c) { await this.updateCal(c.id, { code: rnd(8) }); }
  async join(code) {
    const o = this.data.others[code]; if (!o) throw Error("Nesta demonstração, só o código CORA-LDEM funciona.");
    if (this.data.cals[o.id]) throw Error("Você já tem esta agenda.");
    this.data.cals[o.id] = structuredClone(o); this.save(); return o.id;
  }
  leave(c) { return this.delCal(c); }
  async removeMember(c, uid) { delete this.data.cals[c.id].members[uid]; await this.newCode(c); }
  async saveEvent(cal, eid, ev) { this.data.cals[cal].events[eid] = ev; this.save(); }
  async delEvent(cal, eid) { delete this.data.cals[cal].events[eid]; this.save(); }
  async messages(cal, n) { return sortMsgs(this.data.chats[cal]).slice(-n); }
  async sendMsg(cal, m) {
    const c = this.data.chats[cal] ||= {}, x = this.data.cals[cal];
    c[msgKey()] = { u: "eu", n: "Você", m, t: Date.now() }; this.save();
    const who = x.owner !== "eu" ? [x.owner, x.ownerName] : Object.entries(x.members || {}).map(([u, p]) => [u, p.name])[0];
    if (who) setTimeout(() => { c[msgKey()] = { u: who[0], n: who[1], m: "Recebi! (resposta automática da demonstração)", t: Date.now() }; this.save(); }, 3000);
  }
  async delMsg(cal, k) { delete this.data.chats[cal][k]; this.save(); }
  signOut() { LS.set("demo", null); }
  async signUp() {}
  async signIn() {}
  async reset() {}
}
