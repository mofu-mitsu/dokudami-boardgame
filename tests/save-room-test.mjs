// save.js の部屋ロジックを DOM/localStorage/fetch スタブで検証する。
// 対象：turn_number による turnSpent リセット（項目1の回帰テスト）、
//       同一手番の二重送信ガード、チャットの楽観表示と失敗表示（項目6）。
// 実行: node tests/save-room-test.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert";

const SAVE_PATH = "/home/hatch/workspace/dokudami-boardgame/save.js";

// ---------- DOM スタブ ----------
class El {
  constructor(tag = "div") {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this._text = "";
    this.value = "";
    this.hidden = false;
    this.disabled = false;
    this.className = "";
    this.listeners = {};
    this.style = { setProperty() {} };
    const self = this;
    this.classList = {
      toggle(cls, force) { const set = new Set(self.className.split(/\s+/).filter(Boolean)); force ? set.add(cls) : set.delete(cls); self.className = [...set].join(" "); },
      add(cls) { this.toggle(cls, true); },
      remove(cls) { this.toggle(cls, false); },
      contains(cls) { return self.className.split(/\s+/).includes(cls); }
    };
  }
  get textContent() { return this._text; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get innerHTML() { return ""; }
  set innerHTML(_v) { this.children = []; this._text = ""; }
  appendChild(c) { this.children.push(c); return c; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  setAttribute() {}
  getAttribute() { return null; }
  select() {}
}

const registry = new Map();
function el(id) { if (!registry.has(id)) registry.set(id, new El()); return registry.get(id); }
el("lifeBoard"); // 人生版ページとして扱う
["roomCard", "roomPanel", "roomCodeText", "roomCountText", "roomInviteUrl", "roomPlayers",
 "roomTurnText", "roomSettingsText", "chatLog", "chatInput", "chatSendBtn",
 "roomName", "roomPassword", "roomCreateBtn", "roomCode", "roomJoinPassword", "roomJoinBtn",
 "roomCopyBtn", "roomLeaveBtn"].forEach(el);

const storage = new Map();
const localStorageStub = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => storage.set(k, String(v)),
  removeItem: (k) => storage.delete(k)
};

// ---------- フェイクサーバー（新しいGASの挙動を再現） ----------
const server = {
  room: null,
  failChat: false,
  movePosts: 0,
  reset() {
    this.room = {
      mode: "life",
      settings: { goal_rule: "exact", end_rule: "all" },
      turn_index: 0, turn_number: 0, game_over: false,
      players: [{ name: "A", join_code: "AAAAAA", state: { position: 0 } }],
      messages: []
    };
    this.movePosts = 0;
  },
  stateFor(joinCode) {
    const r = this.room;
    return {
      ok: true, mode: r.mode, room_code: "ROOM01",
      players: r.players.map((p) => ({ name: p.name, state: p.state })),
      turn_index: r.turn_index,
      you_index: r.players.findIndex((p) => p.join_code === joinCode),
      turn_number: r.turn_number, game_over: r.game_over,
      settings: r.settings, messages: r.messages.slice(-30)
    };
  },
  post(body) {
    const r = this.room;
    if (body.action === "create_room") {
      this.reset();
      return { ok: true, room_code: "ROOM01", invite_token: "TOK", join_code: "AAAAAA", player_index: 0, settings: r.settings, turn_number: 0, game_over: false };
    }
    if (body.action === "room_move") {
      this.movePosts++;
      const idx = r.players.findIndex((p) => p.join_code === body.join_code);
      if (idx < 0) return { ok: false, error: "auth" };
      if (r.turn_index !== idx) return { ok: false, error: "not_your_turn" };
      r.turn_number++;
      r.players[idx].state = body.state;
      // サーバー側 advanceTurn_：ゴール済みは飛ばす
      for (let i = 0; i < r.players.length; i++) {
        const n = (r.turn_index + 1) % r.players.length;
        if (r.players[n].state.position >= 9 && n !== idx) { r.turn_index = n; continue; }
        r.turn_index = n; break;
      }
      return { ok: true, turn_index: r.turn_index, turn_number: r.turn_number, game_over: r.game_over };
    }
    if (body.action === "room_chat") {
      if (this.failChat) return { ok: false, error: "boom" };
      const p = r.players.find((x) => x.join_code === body.join_code);
      if (!p) return { ok: false, error: "auth" };
      const msg = { name: p.name, body: String(body.body).slice(0, 300), at: Date.now() };
      r.messages.push(msg);
      return { ok: true, message: msg };
    }
    return { ok: false, error: "unknown" };
  },
  get(params) {
    if (params.action === "health") return { ok: true };
    if (params.action === "room") return this.stateFor(params.join_code);
    return { ok: false };
  }
};
server.reset();

async function fetchStub(url, opts = {}) {
  let data;
  if (opts.method === "POST") data = server.post(JSON.parse(opts.body));
  else {
    const u = new URL(url);
    data = server.get(Object.fromEntries(u.searchParams.entries()));
  }
  return { json: async () => data };
}

// ---------- save.js を読み込む ----------
const sandbox = {
  console, setTimeout, clearTimeout, setInterval, clearInterval,
  URLSearchParams, AbortController, Date, JSON, Math, Promise,
  localStorage: localStorageStub,
  fetch: fetchStub,
  navigator: {},
  location: { search: "", origin: "http://test", pathname: "/life.html", href: "http://test/life.html" },
  document: {
    readyState: "complete",
    getElementById: (id) => registry.get(id) || null,
    createElement: (tag) => new El(tag),
    querySelectorAll: () => [],
    addEventListener() {}
  },
  addEventListener() {}
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(SAVE_PATH, "utf8"), sandbox, { filename: "save.js" });
const Room = sandbox.DokudamiRoom;
assert.ok(Room, "DokudamiRoom が公開されている");

let passed = 0;
function ok(cond, label) { assert.ok(cond, label); passed++; console.log("  ✓ " + label); }

const tick = () => new Promise((r) => setTimeout(r, 10));

console.log("save.js 部屋ロジック");
await Room.create("A", "pw", "life");
ok(Room.isMyTurn() === true, "作成直後は自分の番");

// ---- 項目1の回帰テスト：相手が全員ゴール済みで turn_index が戻らないケース ----
server.room.players.push({ name: "B", join_code: "BBBBBB", state: { position: 9 } }); // Bはゴール済み
await Room.fetchState();
await Room.move({ position: 5, rolls: 1 });
ok(server.room.turn_number === 1, "move でサーバーの turn_number が増えた");
ok(server.room.turn_index === 0, "サーバー側では自分の番のまま（ゴール済みのBは飛ばされる）");
ok(Room.isMyTurn() === true, "★ turnSpent がリセットされ、自分の番として扱える（バグ修正）");

// ---- 通常の手番交代 ----
server.room.players[1].state = { position: 4 }; // Bが未ゴールに戻った想定
await Room.move({ position: 6, rolls: 2 });
ok(Room.isMyTurn() === false, "相手が未ゴールなら手番は相手へ移る");
// 相手が打ったことにする
server.room.turn_number++;
server.room.turn_index = 0;
server.room.players[1].state = { position: 7 };
await Room.fetchState();
ok(Room.isMyTurn() === true, "相手の move（turn_number 増加）で自分の番に戻る");

// ---- 二重送信ガード ----
const before = server.movePosts;
await Promise.all([Room.move({ position: 8, rolls: 3 }), Room.move({ position: 8, rolls: 3 })]);
ok(server.movePosts === before + 1, "同一 state の二重送信は1回だけ");

// ---- チャット（項目6） ----
const log = el("chatLog");
const sendPromise = Room.sendChat("やっほー");
ok(log.children.length >= 1, "送信直後に楽観表示される");
ok(log.children[log.children.length - 1].children.some((c) => c.textContent === "やっほー"), "楽観表示に本文が入る");
await sendPromise;
await tick();
const rows = log.children;
ok(rows.length === 1, "サーバー確定後は楽観分と二重表示にならない");
ok(rows[0].children.some((c) => c.textContent === "やっほー"), "確定メッセージが描画される");

server.failChat = true;
await Room.sendChat("届かないはず").catch(() => {});
const lastRow = log.children[log.children.length - 1];
ok(lastRow.children.some((c) => c.className === "chat-fail"), "送信失敗時は失敗表示が出る");
server.failChat = false;

Room.stopPolling();
console.log(`\nsave.js room tests: ${passed} passed`);
process.exit(0);
