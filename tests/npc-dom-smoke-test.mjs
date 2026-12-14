// NPCソロモード DOMスモーク：選択UI初期化と life.html 側のNPC初期化・1周進行
// 実行: node tests/npc-dom-smoke-test.mjs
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
    this.clientWidth = 0;
    this.scrollWidth = 0;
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
  get innerHTML() { return this._html; }
  set innerHTML(v) { this._html = String(v); this.children = []; this._text = ""; }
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
  click() { (this.listeners.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} })); }
}

function makeWorld(ids) {
  const registry = new Map();
  const el = (id) => { if (!registry.has(id)) registry.set(id, new El()); return registry.get(id); };
  ids.forEach(el);
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  const document = {
    getElementById: (id) => registry.get(id) || null,
    createElement: (tag) => new El(tag),
    createElementNS: (ns, tag) => new El(tag),
    createTextNode: (t) => { const e = new El("span"); e._text = String(t); return e; },
    querySelectorAll: () => [],
    addEventListener() {},
    body: { classList: { contains: () => false }, getAttribute: () => "life" }
  };
  return { registry, el, store, localStorage, document };
}

const rosterSrc = fs.readFileSync(new URL("../npc-roster.js", import.meta.url), "utf8");
const npcSrc = fs.readFileSync(new URL("../npc.js", import.meta.url), "utf8");
const appSrc = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");

// ---------- 選択UI ----------
{
  const ids = ["npcSelectPanel", "npcCharGrid", "npcClassTabs", "npcSearchInput", "npcTray",
    "npcSelectedCount", "npcSelectError", "npcProfilePreview", "npcStartBtn", "npcRandomBtn",
    "npcClearBtn", "npcSoloBtn", "npcBackBtn"];
  const w = makeWorld(ids);
  const ctx = { window: {}, document: w.document, localStorage: w.localStorage, console };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(rosterSrc, ctx);
  vm.runInContext(npcSrc, ctx);
  let started = null;
  const ui = ctx.NpcSolo.initNpcSelect({ onStart: (sel) => { started = sel; } });
  assert.ok(ui, "initNpcSelect returns api");
  assert.equal(w.el("npcStartBtn").disabled, true, "0人では開始不可");
  assert.ok(w.el("npcCharGrid").children.length > 250, "全員グリッド表示: " + w.el("npcCharGrid").children.length);
  w.el("npcRandomBtn").click();
  assert.equal(ui.getSelected().length, 3, "おまかせ3人");
  assert.equal(w.el("npcStartBtn").disabled, false);
  assert.equal(w.el("npcTray").children.length, 3, "トレイに3人");
  w.el("npcStartBtn").click();
  assert.equal(started.length, 3);
  assert.equal(JSON.parse(w.store.get("dokudamiNpcIds")).length, 3, "localStorageへ保存");
  assert.equal(w.store.get("dokudamiNpcFresh"), "1");
  console.log("ok - selection UI (0-blocked, random3, tray, persist)");
}

// ---------- life画面：NPC初期化と1周 ----------
{
  const ids = ["lifeBoard", "boardGarden", "lifeDice", "modalDice", "lifeRollButton", "lifeQuickRollBtn",
    "lifePositionText", "lifeProgressBar", "lifeEventTitle", "lifeEventText", "lifeMissionBarTitle",
    "lifeMissionBarText", "lifeTurnStatus", "lifeMissionModal", "lifeMissionTitle", "lifeMissionText",
    "closeLifeMission", "lifeMissionActions", "lifeModalDiceStage", "lifeModalDice", "lifeStatsPanel",
    "statG", "statHappy", "statSkill", "statLuck", "lifeSizePanel", "lifeResetButton", "diceFab",
    "diceModal", "closeDiceModal", "modalRollButton", "resultModal", "resultList", "confettiLayer",
    "closeResult", "npcStatusCard", "npcStatusList", "npcSpeech", "turnSpotlightBanner",
    "turnSpotlightIcon", "turnSpotlightTitle", "turnSpotlightSub", "turnSpotlightBadge",
    "turnChangePop", "lifeGuideText", "lifeScenery", "lifeMapViewport", "garden",
    "startFinanceModal", "startFinanceG", "startStockPrice", "startStockHold",
    "startInsuranceState", "startStockBuy1Btn", "startStockBuy5Btn",
    "startInsuranceJoinBtn", "startFinanceLaterBtn", "closeStartFinanceModal"];
  const w = makeWorld(ids);
  w.el("resultModal").hidden = true;
  w.el("lifeMissionModal").hidden = true;
  w.el("diceModal").hidden = true;
  w.el("npcStatusCard").hidden = true;
  w.el("startFinanceModal").hidden = true;
  w.store.set("dokudamiNpcIds", JSON.stringify(["momoka"]));
  w.store.set("dokudamiNpcFresh", "1");
  w.store.set("dokudamiPlayerName", "みつき");
  const ctx = {
    window: {}, document: w.document, localStorage: w.localStorage, console,
    location: { search: "", href: "" },
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: (fn) => fn(),
    URLSearchParams, Image: class { },
    navigator: {}
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  ctx.window.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(rosterSrc, ctx);
  vm.runInContext(npcSrc, ctx);
  vm.runInContext(appSrc, ctx);

  assert.equal(w.el("npcStatusCard").hidden, false, "NPCステータスカード表示");
  assert.equal(w.el("npcStatusList").children.length, 2, "あなた＋NPC1人");
  assert.ok(w.el("npcStatusList").children[0].innerHTML.includes("みつき"), "プレイヤー名がステータスに反映");
  const randomNames = JSON.parse(w.store.get("dokudamiLifeRandomBoard:40") || "null");
  assert.ok(Array.isArray(randomNames) && randomNames.length === 38, "ランダム盤面が保存される: " + (randomNames && randomNames.length));
  assert.equal(w.el("lifeBoard").children.filter((c) => c.className.includes("board-cell")).length, 40, "40マス描画");
  assert.equal(w.el("lifeQuickRollBtn").disabled, false, "最初はプレイヤーが振れる");
  assert.ok(w.el("turnSpotlightTitle").textContent.includes("みつきのターン"), "名前入りターン表示: " + w.el("turnSpotlightTitle").textContent);

  // 開始モーダル：新規開始で出て、株・保険をその場で買えて「あとで」で閉じる
  const sleep0 = (ms) => new Promise((r) => setTimeout(r, ms));
  await sleep0(1700); // NPC挨拶→開始モーダル
  assert.equal(w.el("startFinanceModal").hidden, false, "開始モーダルが開く");
  assert.ok(w.el("startStockPrice").textContent.includes("500"), "株価表示: " + w.el("startStockPrice").textContent);
  w.el("startStockBuy1Btn").click();
  assert.ok(w.el("startStockHold").textContent.includes("1株"), "1株購入が反映: " + w.el("startStockHold").textContent);
  assert.ok(w.el("startFinanceG").textContent.includes("500"), "所持金500G: " + w.el("startFinanceG").textContent);
  w.el("startInsuranceJoinBtn").click();
  assert.ok(w.el("startInsuranceState").textContent.includes("加入中"), "保険加入が反映");
  assert.ok(w.el("startFinanceG").textContent.includes("200"), "所持金200G: " + w.el("startFinanceG").textContent);
  assert.equal(w.el("startStockBuy5Btn").disabled, true, "5株は買えない");
  w.el("startFinanceLaterBtn").click();
  assert.equal(w.el("startFinanceModal").hidden, true, "あとで閉じる");
  console.log("ok - start finance modal (buy stock/insurance, later)");

  // プレイヤーが振る → ミッションを閉じる → NPCの番が自動で回って戻ってくる
  // ランダム盤面なので、選択/条件サイコロ/もう1回/休み等を解決しながら手番が戻るまで回す
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let npcRolled = false;
  for (let attempt = 0; attempt < 6 && !npcRolled; attempt++) {
    if (w.el("lifeQuickRollBtn").disabled === false) {
      w.el("lifeQuickRollBtn").click();
      await sleep(1600); // サイコロ演出 70ms*19ticks
    }
    const actions = w.el("lifeMissionActions").children;
    if (actions.length) {
      actions[0].click();
      await sleep(900);
    }
    w.el("closeLifeMission").click();
    await sleep(3400); // NPC手番（待機550+演出630+待機1050、もう1回/休み分も含む）
    const savedNow = JSON.parse(w.store.get("dokudamiNpcState") || "null");
    npcRolled = !!(savedNow && savedNow.npcs[0].rolls >= 1) &&
      w.el("lifeQuickRollBtn").disabled === false;
  }
  assert.ok(npcRolled, "NPCが振って手番が戻る");
  assert.ok(w.el("npcSpeech").textContent.includes("ももか"), "NPCセリフ表示: " + w.el("npcSpeech").textContent);
  assert.equal(w.el("lifeQuickRollBtn").disabled, false, "NPCの番の後はプレイヤーが振れる");
  const saved = JSON.parse(w.store.get("dokudamiNpcState") || "null");
  assert.ok(saved && saved.npcs[0].rolls >= 1, "NPC状態が保存される");
  assert.equal(typeof saved.stockPrice, "number", "株価が保存される");
  assert.ok(saved.stockPrice >= 100 && saved.stockPrice <= 2000, "株価は上下限内: " + saved.stockPrice);
  assert.equal(typeof saved.npcs[0].stocks, "number", "NPC保有株が保存される");
  assert.equal(typeof saved.npcs[0].insured, "boolean", "NPC保険状態が保存される");
  assert.ok(Array.isArray(saved.npcs[0].unlockedBuildings), "NPC解放状態が保存される");
  console.log("ok - life NPC init + one round (speech:", w.el("npcSpeech").textContent, ")");
}

console.log("\ndom smoke passed");
