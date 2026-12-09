// app.js 人生版 v2 の検証：ステータス効果（fx）／2択イベント／サイコロ条件イベント／
// 1回休み／もう1回振る／移動マスの非連鎖／60マス盤のゴール／結果モーダルの称号。
// 実行: node tests/app-life-v2-test.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert";

const APP_PATH = "/home/hatch/workspace/dokudami-boardgame/app.js";

// ---------- DOM スタブ（app-room-test.mjs を拡張） ----------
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
    this._attrs = {};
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
  setAttribute(k, v) { this._attrs[k] = String(v); }
  getAttribute(k) { return k in this._attrs ? this._attrs[k] : null; }
  click() { (this.listeners.click || []).forEach((fn) => fn({ preventDefault() {} })); }
}

const LIFE_IDS = [
  "lifeBoard", "boardGarden", "lifeDice", "modalDice", "lifeRollButton", "lifePositionText",
  "lifeProgressBar", "lifeEventTitle", "lifeEventText", "lifeMissionBarTitle", "lifeMissionBarText",
  "lifeTurnStatus", "lifeMissionModal", "lifeMissionTitle", "lifeMissionText", "closeLifeMission",
  "lifeMissionActions", "lifeModalDiceStage", "lifeModalDice",
  "lifeStatsPanel", "statG", "statHappy", "statSkill", "statLuck", "lifeSizePanel",
  "lifeResetButton", "diceFab", "diceModal", "closeDiceModal", "modalRollButton",
  "resultModal", "resultList", "confettiLayer", "closeResult"
];

function loadApp({ settings, myState, players }) {
  const registry = new Map();
  const el = (id) => { if (!registry.has(id)) registry.set(id, new El()); return registry.get(id); };
  LIFE_IDS.forEach(el);
  el("resultModal").hidden = true;
  el("lifeMissionModal").hidden = true;
  el("diceModal").hidden = true;
  el("lifeModalDiceStage").hidden = true;

  const sentMoves = [];
  let updateHandler = null;
  const view = {
    active: true, mode: "life", you_index: 0, turn_index: 0, turn_number: 0,
    game_over: false, settings, messages: [],
    players: players || [
      { name: "A", state: myState },
      { name: "B", state: { position: 0, rolls: 0 } }
    ]
  };
  const intervals = new Map();
  let iid = 0;
  let randVals = [];
  const storage = new Map();
  const sandbox = {
    console, setTimeout, clearTimeout,
    setInterval: (cb) => { const id = ++iid; intervals.set(id, cb); return id; },
    clearInterval: (id) => intervals.delete(id),
    URLSearchParams,
    Math: Object.create(Math),
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k)
    },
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
  sandbox.Math.random = () => (randVals.length ? randVals.shift() : 0.5);
  sandbox.window = sandbox;
  sandbox.DokudamiSave = { onUpdate() {}, restore() {}, getUser: () => null, getApiBase: () => "", isServerOk: () => true };
  sandbox.DokudamiRoom = {
    getView: () => view,
    isMyTurn: () => true,
    getSession: () => ({ room_code: "ROOM01" }),
    setUpdateHandler: (fn) => { updateHandler = fn; },
    move: (state) => { sentMoves.push(JSON.parse(JSON.stringify(state))); return Promise.resolve({ ok: true }); }
  };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(APP_PATH, "utf8"), sandbox, { filename: "app.js" });
  const pump = () => {
    for (let round = 0; round < 80 && intervals.size; round++) {
      [...intervals.entries()].forEach(([id, cb]) => { if (intervals.has(id)) cb(); });
    }
  };
  return {
    el, view, sentMoves, pump,
    setRand: (arr) => { randVals = arr.slice(); },
    sync: () => updateHandler(view),
    roll: (randArr) => { randVals = randArr.slice(); el("lifeRollButton").click(); pump(); }
  };
}

let passed = 0;
function ok(cond, label) { assert.ok(cond, label); passed++; console.log("  ✓ " + label); }

const S40 = { goal_rule: "exact", end_rule: "all", board_size: 40 };
console.log("app.js 人生版 v2");

// ---- fx マス：お宝発見で所持金+1000 ----
{
  const app = loadApp({ settings: S40, myState: { position: 4, rolls: 0 } });
  app.sync();
  ok(app.el("lifeStatsPanel").hidden === false, "v2盤面ではステータスパネルが出る");
  app.roll([0.0]); // 1が出る
  ok(app.el("statG").textContent.includes("2,000"), "マス5 お宝発見で所持金 1000→2000");
  ok(app.el("lifeMissionModal").hidden === false, "イベントモーダルが開く");
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 1 && app.sentMoves[0].position === 5, "move が位置5で送られる");
  ok(app.sentMoves[0].stats.g === 2000 && app.sentMoves[0].rolls === 1, "move に stats と rolls が含まれる");
}

// ---- 選択イベント：猫に全財産を貢ぐ ----
{
  const app = loadApp({ settings: S40, myState: { position: 9, rolls: 0 } });
  app.sync();
  app.roll([0.0]); // マス10（選択）
  const actions = app.el("lifeMissionActions");
  ok(actions.children.length === 2, "選択肢ボタンが2つ出る");
  ok(app.el("closeLifeMission").style.display === "none", "選択前は「すすむ」が隠れる");
  actions.children[0].click(); // 貢ぐ
  ok(app.el("statG").textContent.includes("0 G"), "貢ぐと所持金が0になる");
  ok(app.el("statHappy").textContent === "80", "幸福度 50→80（+30）");
  ok(app.el("closeLifeMission").style.display === "", "選択後は「すすむ」が戻る");
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 1 && app.sentMoves[0].stats.g === 0 && app.sentMoves[0].stats.happy === 80,
    "選択結果を含めた最終状態が move で送られる");
}

// ---- サイコロ条件イベント：大金持ちになるチャンス ----
{
  const app = loadApp({ settings: S40, myState: { position: 16, rolls: 0 } });
  app.sync();
  app.roll([0.0]); // マス17
  const actions = app.el("lifeMissionActions");
  ok(actions.children.length === 1, "条件サイコロのボタンが出る");
  app.setRand([0.6]); // 追加サイコロで4 → 勝ち
  actions.children[0].click();
  app.pump();
  ok(app.el("statG").textContent.includes("3,000"), "4以上で所持金 +2000（1000→3000）");
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 1 && app.sentMoves[0].rolls === 1, "追加サイコロは手数に数えない（rolls=1）");
  ok(app.sentMoves[0].stats.g === 3000, "条件イベントの結果が move に含まれる");
}

// ---- 1回休み：止まると次ターンを消費する ----
{
  const app = loadApp({ settings: S40, myState: { position: 28, rolls: 0 } });
  app.sync();
  app.roll([0.0]); // マス29 ドクダミ畑（1回休み）
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 1 && app.sentMoves[0].skip === true, "休みマスでは skip=true で送られる");
  app.roll([0.99]); // 次ターン：休み消費（サイコロは振らない）
  ok(app.el("lifeMissionTitle").textContent === "1回休み", "次のターンは1回休みのモーダルになる");
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 2 && app.sentMoves[1].position === 29 && app.sentMoves[1].rolls === 1 && app.sentMoves[1].skip === false,
    "休み消費の手番は位置・手数が変わらず skip が戻る");
}

// ---- もう1回振る：閉じても手番は終わらない ----
{
  const app = loadApp({ settings: S40, myState: { position: 8, rolls: 0 } });
  app.sync();
  app.roll([0.0]); // マス9 運試し（もう1回）
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 0, "もう1回マスでは move が送られない（手番継続）");
  ok(app.el("lifeRollButton").disabled === false, "サイコロボタンが押せる状態に戻る");
  app.roll([0.2]); // 2が出る → マス11（運+10）
  ok(app.el("statLuck").textContent === "20", "マス11で運 10→20");
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 1 && app.sentMoves[0].position === 11 && app.sentMoves[0].rolls === 2,
    "2回振ってから手番が送られる");
}

// ---- 移動マス：着地先の効果は連鎖しない ----
{
  const app = loadApp({ settings: S40, myState: { position: 14, rolls: 0 } });
  app.sync();
  app.roll([0.0]); // マス15 宇宙人（+3）→ マス18
  ok(app.el("lifePositionText").textContent.includes("18"), "移動マスで3マス進んでマス18");
  ok(app.el("statG").textContent.includes("1,000"), "マス18（お宝+800）の効果は連鎖しない");
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 1 && app.sentMoves[0].position === 18, "移動後の位置で move が送られる");
}

// ---- 60マス盤＋easy：行き過ぎてもゴール ----
{
  const app = loadApp({ settings: { goal_rule: "easy", end_rule: "all", board_size: 60 }, myState: { position: 58, rolls: 0 } });
  app.sync();
  const cells = app.el("lifeBoard").children.filter((c) => c.className.includes("board-cell"));
  ok(cells.length === 60, "60マス盤が描画される");
  ok(app.el("lifeBoard").className.includes("wave"), "くねくねレイアウト（wave）が付く");
  app.roll([0.99]); // 6が出る
  ok(app.el("lifePositionText").textContent.includes("GOAL / 59"), "easy では 58+6 でもゴール（59）");
  app.el("closeLifeMission").click();
  ok(app.sentMoves.length === 1 && app.sentMoves[0].position === 59, "ゴール位置59で move が送られる");
}

// ---- 結果モーダル：ステータスと称号 ----
{
  const app = loadApp({
    settings: { goal_rule: "exact", end_rule: "first", board_size: 40 },
    myState: { position: 0, rolls: 0 },
    players: [
      { name: "A", state: { position: 39, rolls: 12, goal_turn: 5, stats: { g: 500, happy: 90, skill: 10, luck: 10 } } },
      { name: "B", state: { position: 20, rolls: 9, stats: { g: 9000, happy: 30, skill: 40, luck: 10 } } }
    ]
  });
  app.sync();
  app.view.game_over = true;
  app.sync(); // game_over な view で再通知して結果モーダルを開く
  ok(app.el("resultModal").hidden === false, "game_over で結果モーダルが開く");
  const rows = app.el("resultList").children;
  const texts = rows.map((r) => r.children.map((c) => c.textContent).join(" "));
  ok(texts[0].includes("A") && texts[0].includes("最幸の人生"), "幸福度1位のAに「最幸の人生」");
  ok(texts[0].includes("❤90"), "Aのステータスが表示される");
  ok(texts[1].includes("B") && texts[1].includes("大富豪"), "所持金1位のBに「大富豪」");
  ok(texts[1].includes("9,000G"), "Bの所持金がカンマ区切りで表示される");
}

console.log(`\napp.js life v2 tests: ${passed} passed`);
