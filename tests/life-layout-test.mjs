// 人生版 v2 くねくねレイアウトの「実測」：
// app.js をソロモードで読み、実際に描画された各セルのグリッド座標（行・列）を取り出し、
// 隣り合うマス同士が上下左右で隣接している（＝連続した一本道である）ことを機械検証する。
// 40マス分の座標表も出力する。
// 実行: node tests/life-layout-test.mjs
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert";

const APP_PATH = "/home/hatch/workspace/dokudami-boardgame/app.js";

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

const IDS = [
  "lifeBoard", "boardGarden", "lifeDice", "modalDice", "lifeRollButton", "lifePositionText",
  "lifeProgressBar", "lifeEventTitle", "lifeEventText", "lifeMissionBarTitle", "lifeMissionBarText",
  "lifeTurnStatus", "lifeMissionModal", "lifeMissionTitle", "lifeMissionText", "closeLifeMission",
  "lifeMissionActions", "lifeModalDiceStage", "lifeModalDice",
  "lifeStatsPanel", "statG", "statHappy", "statSkill", "statLuck", "lifeSizePanel",
  "lifeResetButton", "diceFab", "diceModal", "closeDiceModal", "modalRollButton",
  "resultModal", "resultList", "confettiLayer", "closeResult"
];

function measure(size) {
  const registry = new Map();
  const el = (id) => { if (!registry.has(id)) registry.set(id, new El()); return registry.get(id); };
  IDS.forEach(el);
  el("lifeMissionModal").hidden = true;
  el("diceModal").hidden = true;
  el("resultModal").hidden = true;
  const storage = new Map([["dokudamiLifeSize", String(size)]]);
  const sandbox = {
    console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
    URLSearchParams,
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
  sandbox.window = sandbox;
  sandbox.DokudamiSave = { onUpdate() {}, restore() {}, getUser: () => null, getApiBase: () => "", isServerOk: () => true };
  // DokudamiRoom は付けない＝ソロモード
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(APP_PATH, "utf8"), sandbox, { filename: "app.js" });
  const board = el("lifeBoard");
  const cells = board.children.filter((c) => c.className.includes("board-cell"));
  return cells.map((c) => ({
    row: Number(c.style.gridRowStart),
    col: Number(c.style.gridColumnStart)
  }));
}

let passed = 0;
function ok(cond, label) { assert.ok(cond, label); passed++; console.log("  ✓ " + label); }

function verify(coords, size, label) {
  console.log(`${label}（${size}マス）`);
  ok(coords.length === size, `セル数が ${size}`);
  const maxRow = Math.max(...coords.map((c) => c.row));
  ok(coords.every((c) => c.row >= 1 && c.col >= 1 && c.col <= 6), `全セルが 6 列グリッドの範囲内（使用行数 ${maxRow}）`);
  const keys = new Set(coords.map((c) => c.row + "," + c.col));
  ok(keys.size === size, "座標の重なりがない");
  let adjacent = true;
  for (let i = 1; i < coords.length; i++) {
    const d = Math.abs(coords[i].row - coords[i - 1].row) + Math.abs(coords[i].col - coords[i - 1].col);
    if (d !== 1) { adjacent = false; console.log(`    ✗ マス ${i - 1}→${i} が隣接していない (距離 ${d})`); }
  }
  ok(adjacent, "連続マスがすべて上下左右で隣接（一本道）");
  const startCols = [];
  for (let i = 0; i < coords.length; i += 6) startCols.push(coords[i].col);
  ok(new Set(startCols).size > 1, `行ごとの開始列がずれている（くねくね）: ${startCols.join(",")}`);
  return coords;
}

const c40 = verify(measure(40), 40, "40マス盤");
const c60 = verify(measure(60), 60, "60マス盤");

console.log("\n40マス盤 座標表（マス: 行,列）");
for (let r = 0; r < 5; r++) {
  const line = [];
  for (let i = r * 8; i < Math.min(40, r * 8 + 8); i++) line.push(`${i}: ${c40[i].row},${c40[i].col}`);
  console.log("  " + line.join("  |  "));
}
console.log("\n60マス盤 座標表（マス: 行,列）");
for (let r = 0; r < 8; r++) {
  const line = [];
  for (let i = r * 8; i < Math.min(60, r * 8 + 8); i++) line.push(`${i}: ${c60[i].row},${c60[i].col}`);
  console.log("  " + line.join("  |  "));
}

console.log(`\nlife layout tests: ${passed} passed`);
