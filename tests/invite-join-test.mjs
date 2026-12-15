// 招待URL入室のDOMスモーク：名前入力モーダルが必ず出ること
// 実行: node tests/invite-join-test.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert";

class El {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this._text = "";
    this._html = "";
    this.value = "";
    this.hidden = false;
    this.disabled = false;
    this.className = "";
    this.listeners = {};
    this._attrs = {};
    this.dataset = {};
    this.scrollTop = 0;
    this.scrollHeight = 0;
    this._registry = null;
    this.style = { setProperty() {} };
    const self = this;
    this.classList = {
      toggle(cls, force) { const set = new Set(self.className.split(/\s+/).filter(Boolean)); (force === undefined ? !set.has(cls) : force) ? set.add(cls) : set.delete(cls); self.className = [...set].join(" "); },
      add(cls) { this.toggle(cls, true); },
      remove(cls) { this.toggle(cls, false); },
      contains(cls) { return self.className.split(/\s+/).includes(cls); }
    };
  }
  get id() { return this._id || ""; }
  set id(v) { this._id = String(v); if (this._registry) this._registry.set(this._id, this); }
  get textContent() { return this._text; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get innerHTML() { return this._html; }
  set innerHTML(v) {
    this._html = String(v); this.children = []; this._text = "";
    if (this._registry) {
      for (const m of this._html.matchAll(/id="([^"]+)"/g)) {
        if (!this._registry.has(m[1])) { const e = new El(); e._registry = this._registry; this._registry.set(m[1], e); }
        this.children.push(this._registry.get(m[1]));
      }
    }
  }
  get firstChild() { return this.children[0] || null; }
  appendChild(c) { this.children.push(c); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  setAttribute(k, v) { this._attrs[k] = String(v); }
  getAttribute(k) { return k in this._attrs ? this._attrs[k] : null; }
  focus() {}
  click() {
    const ev = { preventDefault() {}, stopPropagation() {}, target: this };
    (this.listeners.click || []).forEach((fn) => fn(ev));
    if (typeof this.onclick === "function") this.onclick(ev);
  }
}

const saveSrc = fs.readFileSync(new URL("../save.js", import.meta.url), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ゲームページ（job）相当のワールドを作って save.js を読み込む
function makeWorld({ ids, store, search }) {
  const registry = new Map();
  const el = (id) => { if (!registry.has(id)) { const e = new El(); e._registry = registry; registry.set(id, e); } return registry.get(id); };
  ids.forEach(el);
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  const docListeners = {};
  const document = {
    readyState: "complete",
    getElementById: (id) => registry.get(id) || null,
    createElement: (tag) => { const e = new El(tag); e._registry = registry; return e; },
    querySelectorAll: () => [],
    addEventListener(type, fn) { (docListeners[type] ||= []).push(fn); },
    body: (() => { const b = new El("body"); b._registry = registry; return b; })()
  };
  const fetchCalls = [];
  const fetch = (url, opts) => {
    fetchCalls.push({ url: String(url), body: opts && opts.body ? JSON.parse(opts.body) : null });
    const body = opts && opts.body ? JSON.parse(opts.body) : null;
    let data = { ok: true };
    if (body && body.action === "join_room") data = { ok: true, join_code: "JOIN1234", player_index: 1 };
    else if (String(url).includes("action=room")) {
      data = { ok: true, mode: "job", you_index: 1, turn_index: 0, turn_number: 0,
        players: [{ name: "余白", state: { position: 0 } }, { name: "みつき", state: null }],
        settings: { goal_rule: "easy", end_rule: "all" }, messages: [] };
    }
    return Promise.resolve({ json: () => Promise.resolve(data) });
  };
  const ctx = {
    document, localStorage, console, fetch,
    location: { search, href: "", origin: "https://example.test", pathname: "/job.html" },
    navigator: {}, URLSearchParams, AbortController,
    setTimeout, clearTimeout, setInterval, clearInterval
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  return { registry, el, store, ctx, fetchCalls };
}

const GAME_IDS = ["jobBoard", "roomCard", "roomPanel", "roomStatus", "chatLog", "roomLeaveBtn"];

// 1) 登録なし＋招待URL → 名前入力モーダルが出る（自動参加しない）
{
  const w = makeWorld({ ids: GAME_IDS, store: new Map(), search: "?room=C8J655&key=TOKEN1" });
  vm.runInContext(saveSrc, w.ctx);
  const modal = w.registry.get("inviteJoinModal");
  assert.ok(modal, "招待モーダルが生成される");
  assert.equal(modal.hidden, false, "招待モーダルが表示される");
  assert.equal(w.el("inviteJoinName").value, "", "登録なしでは名前は空");
  assert.equal(w.fetchCalls.filter((c) => c.body && c.body.action === "join_room").length, 0, "自動参加しない");
  // 名前を入れて参加 → join_room が送られる
  w.el("inviteJoinName").value = "みつき";
  w.el("inviteJoinBtn").click();
  await sleep(50);
  const joins = w.fetchCalls.filter((c) => c.body && c.body.action === "join_room");
  assert.equal(joins.length, 1, "参加ボタンで join_room");
  assert.equal(joins[0].body.name, "みつき");
  assert.equal(joins[0].body.invite_token, "TOKEN1");
  assert.equal(modal.hidden, true, "参加後にモーダルが閉じる");
  console.log("ok - invite modal (no saved user), join on button");
}

// 2) 登録済み＋招待URL → それでもモーダル表示、名前プリフィル、自動参加しない
{
  const store = new Map([["dokudamiUser", JSON.stringify({ name: "みつき", join_code: "ABCD1234" })]]);
  const w = makeWorld({ ids: GAME_IDS, store, search: "?room=C8J655&key=TOKEN1" });
  vm.runInContext(saveSrc, w.ctx);
  const modal = w.registry.get("inviteJoinModal");
  assert.ok(modal && modal.hidden === false, "登録済みでもモーダル表示");
  assert.equal(w.el("inviteJoinName").value, "みつき", "保存名でプリフィル");
  assert.equal(w.fetchCalls.filter((c) => c.body && c.body.action === "join_room").length, 0, "登録済みでも自動参加しない");
  console.log("ok - invite modal (saved user, prefilled, no auto-join)");
}

// 3) roomCard が無い（要素不足で bindRoomUI 早期return）→ フォールバックでモーダル表示
{
  const w = makeWorld({ ids: ["jobBoard"], store: new Map(), search: "?room=C8J655&key=TOKEN1" });
  vm.runInContext(saveSrc, w.ctx);
  const modal = w.registry.get("inviteJoinModal");
  assert.ok(modal && modal.hidden === false, "roomCardなしでもフォールバックでモーダル表示");
  console.log("ok - invite modal fallback (no roomCard)");
}

// 4) 同じ部屋のセッションあり（リロード復帰）→ モーダルなしで復帰
{
  const store = new Map([["dokudamiRoom:job",
    JSON.stringify({ room_code: "C8J655", join_code: "JOIN1234", player_index: 1, mode: "job", name: "みつき" })]]);
  const w = makeWorld({ ids: GAME_IDS, store, search: "?room=C8J655&key=TOKEN1" });
  vm.runInContext(saveSrc, w.ctx);
  await sleep(50);
  assert.ok(!w.registry.get("inviteJoinModal"), "同部屋セッションではモーダルなし");
  assert.equal(w.fetchCalls.filter((c) => c.body && c.body.action === "join_room").length, 0, "再参加しない");
  console.log("ok - same-room session resumes without modal");
}

// 5) 別部屋のセッションあり＋招待URL、かつURLが書き換え済みでも
//    読み込み時点の捕捉でモーダルが出る（app.js syncRoomUrl との競合対策）
{
  const store = new Map([["dokudamiRoom:job",
    JSON.stringify({ room_code: "OLD123", join_code: "OLDJOIN1", player_index: 0, mode: "job", name: "みつき" })]]);
  const w = makeWorld({ ids: GAME_IDS, store, search: "?room=C8J655&key=TOKEN1" });
  vm.runInContext(saveSrc, w.ctx);
  // app.js がURLを書き換えた想定（捕捉済みなので影響しない）
  w.ctx.location.search = "?room=OLD123";
  const modal = w.registry.get("inviteJoinModal");
  assert.ok(modal && modal.hidden === false, "別部屋セッションがあっても招待モーダル表示");
  console.log("ok - invite modal despite other-room session");
}

console.log("\ninvite join tests passed");
process.exit(0); // 部屋ポーリングの setInterval で終わらなくなるのを防ぐ
