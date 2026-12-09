// app.js の部屋連携を DOM スタブで検証する。
// 対象：goal_rule=easy の行き過ぎゴール／exact の跳ね返り（項目3）、
//       手数 rolls の送信（項目4）、game_over 時の結果モーダルと順位（項目4）。
// 実行: node tests/app-room-test.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert";

const APP_PATH = "/home/hatch/workspace/dokudami-boardgame/app.js";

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
    this.clientWidth = 0;
    this.scrollTop = 0;
    this.scrollHeight = 0;
    this.listeners = {};
    this.style = { setProperty() {} };
    const self = this;
    this.classList = {
      toggle(cls, force) { const set = new Set(self.className.split(/\s+/).filter(Boolean)); (force === undefined ? !set.has(cls) : force) ? set.add(cls) : set.delete(cls); self.className = [...set].join(" "); },
      add(cls) { this.toggle(cls, true); },
      remove(cls) { this.toggle(cls, false); },
      contains(cls) { return self.className.split(/\s+/).includes(cls); }
    };
  }
  get textContent() { return this._text; }
  set textContent(v) { this._text = String(v); this.children = []; }
  get innerHTML() { return ""; }
  set innerHTML(_v) { this.children = []; this._text = ""; }
  get firstChild() { return this.children[0] || null; }
  get childElementCount() { return this.children.length; }
  appendChild(c) { this.children.push(c); return c; }
  insertBefore(c) { this.children.unshift(c); return c; }
  querySelector() { return null; }
  querySelectorAll(sel) {
    if (sel.includes("board-cell")) return this.children.filter((c) => c.className.includes("board-cell") && !c.className.includes("flower-cell"));
    return [];
  }
  getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  removeEventListener() {}
  setAttribute() {}
  getAttribute() { return null; }
  click() { (this.listeners.click || []).forEach((fn) => fn({ preventDefault() {} })); }
}

const LIFE_IDS = [
  "lifeBoard", "boardGarden", "lifeDice", "modalDice", "lifeRollButton", "lifePositionText",
  "lifeProgressBar", "lifeEventTitle", "lifeEventText", "lifeMissionBarTitle", "lifeMissionBarText",
  "lifeTurnStatus", "lifeMissionModal", "lifeMissionTitle", "lifeMissionText", "closeLifeMission",
  "lifeResetButton", "diceFab", "diceModal", "closeDiceModal", "modalRollButton",
  "resultModal", "resultList", "confettiLayer", "closeResult"
];

// シナリオごとに新しい app.js インスタンスを作る
function loadApp(settings) {
  const registry = new Map();
  const el = (id) => { if (!registry.has(id)) registry.set(id, new El()); return registry.get(id); };
  LIFE_IDS.forEach(el);
  el("resultModal").hidden = true;
  el("lifeMissionModal").hidden = true;
  el("diceModal").hidden = true;

  const sentMoves = [];
  let updateHandler = null;
  const view = {
    active: true, mode: "life", you_index: 0, turn_index: 0, turn_number: 0,
    game_over: false, settings, messages: [],
    players: [
      { name: "A", state: { position: 7, rolls: 0 } },
      { name: "B", state: { position: 0, rolls: 0 } }
    ]
  };
  // インターバルを同期的に回すフェイクタイマー
  const intervals = new Map();
  let iid = 0;
  const sandbox = {
    console, setTimeout, clearTimeout,
    setInterval: (cb) => { const id = ++iid; intervals.set(id, cb); return id; },
    clearInterval: (id) => intervals.delete(id),
    URLSearchParams,
    Math: Object.create(Math),
    location: { search: "", origin: "http://test", pathname: "/life.html" },
    requestAnimationFrame: () => {},
    document: {
      readyState: "complete",
      body: new El("body"),
      getElementById: (id) => registry.get(id) || null,
      createElement: (tag) => new El(tag),
      createElementNS: (_ns, tag) => new El(tag),
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {}
    },
    addEventListener() {}
  };
  sandbox.Math.random = () => 0.99; // サイコロは常に6
  sandbox.window = sandbox;
  sandbox.DokudamiSave = { onUpdate() {}, restore() {}, getUser: () => null, getApiBase: () => "", isServerOk: () => true };
  sandbox.DokudamiRoom = {
    getView: () => view,
    isMyTurn: () => true,
    getSession: () => ({ room_code: "ROOM01" }),
    setUpdateHandler: (fn) => { updateHandler = fn; },
    move: (state) => { sentMoves.push(state); return Promise.resolve({ ok: true }); }
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(APP_PATH, "utf8"), sandbox, { filename: "app.js" });
  const pump = () => {
    for (let round = 0; round < 60 && intervals.size; round++) {
      [...intervals.entries()].forEach(([id, cb]) => { if (intervals.has(id)) cb(); });
    }
  };
  return { el, view, sentMoves, pump, updateHandler: (d) => updateHandler(d) };
}

let passed = 0;
function ok(cond, label) { assert.ok(cond, label); passed++; console.log("  ✓ " + label); }

console.log("app.js 部屋連携");

// ---- goal_rule=easy：行き過ぎてもゴール ----
{
  const app = loadApp({ goal_rule: "easy", end_rule: "all" });
  app.updateHandler(app.view); // 初回同期で自分の位置=7
  ok(app.el("lifePositionText").textContent.includes("7"), "初回同期でマス7に配置");
  app.el("lifeRollButton").click();
  app.pump();
  ok(app.el("lifePositionText").textContent.includes("GOAL"), "easy では 7+6=13 でもゴールになる");
  ok(app.el("lifeMissionModal").hidden === false, "イベントモーダルが開く");
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 1 && app.sentMoves[0].position === 9, "ゴール位置で move が送られる");
  ok(app.sentMoves[0].rolls === 1, "手数 rolls=1 が move に含まれる");
}

// ---- goal_rule=exact：行き過ぎたら跳ね返る（従来仕様） ----
{
  const app = loadApp({ goal_rule: "exact", end_rule: "all" });
  app.updateHandler(app.view);
  app.el("lifeRollButton").click();
  app.pump();
  ok(app.el("lifePositionText").textContent.includes("マス 5"), "exact では 7+6=13 → 4マス戻ってマス5");
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 1 && app.sentMoves[0].position === 5, "跳ね返り位置で move が送られる");
}

// ---- 結果モーダル：順位と手数、game_over 中は move しない ----
{
  const app = loadApp({ goal_rule: "exact", end_rule: "first" });
  app.updateHandler(app.view);
  const over = {
    ...app.view, game_over: true, turn_number: 9,
    players: [
      { name: "A", state: { position: 5, rolls: 4 } },
      { name: "B", state: { position: 9, rolls: 3, goal_turn: 8 } },
      { name: "C", state: { position: 8, rolls: 5 } }
    ]
  };
  app.updateHandler(over);
  ok(app.el("resultModal").hidden === false, "game_over で結果モーダルが開く");
  const rows = app.el("resultList").children;
  ok(rows.length === 3, "全員分の順位行が出る");
  const firstText = rows[0].children.map((c) => c.textContent).join(" ");
  ok(firstText.includes("B") && firstText.includes("ゴール") && firstText.includes("3 回"), "1位はゴールしたB（手数つき）");
  const secondText = rows[1].children.map((c) => c.textContent).join(" ");
  ok(secondText.includes("C") && secondText.includes("マス 8"), "未ゴール者は位置の近い順（C→A）");
  ok(app.el("confettiLayer").children.length > 0, "紙吹雪が生成される");
  app.updateHandler(over); // 再ポーリングでも二重に開かない（フラグ確認は hidden のまま維持で代用）
  ok(app.el("resultModal").hidden === false, "再受信でもモーダルは開いたまま");
}

console.log(`\napp.js room tests: ${passed} passed`);
