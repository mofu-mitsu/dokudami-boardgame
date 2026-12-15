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
    this.dataset = {};
    this.scrollTop = 0;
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
    // 動的生成モーダルの id 付き要素を登録して getElementById で引けるようにする
    if (this._registry) {
      for (const m of this._html.matchAll(/id="([^"]+)"/g)) {
        if (!this._registry.has(m[1])) { const e = new El(); e._registry = this._registry; this._registry.set(m[1], e); }
        this.children.push(this._registry.get(m[1]));
      }
    }
  }
  get firstChild() { return this.children[0] || null; }
  get childElementCount() { return this.children.length; }
  appendChild(c) { this.children.push(c); return c; }
  removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return c; }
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
  click() {
    const ev = { preventDefault() {}, stopPropagation() {}, target: this };
    (this.listeners.click || []).forEach((fn) => fn(ev));
    if (typeof this.onclick === "function") this.onclick(ev);
  }
}

function makeWorld(ids, sharedStore) {
  const registry = new Map();
  const el = (id) => { if (!registry.has(id)) { const e = new El(); e._registry = registry; registry.set(id, e); } return registry.get(id); };
  ids.forEach(el);
  const store = sharedStore || new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  const document = {
    getElementById: (id) => registry.get(id) || null,
    createElement: (tag) => { const e = new El(tag); e._registry = registry; return e; },
    createElementNS: (ns, tag) => { const e = new El(tag); e._registry = registry; return e; },
    createTextNode: (t) => { const e = new El("span"); e._text = String(t); return e; },
    querySelectorAll: () => [],
    addEventListener() {},
    body: (() => { const b = new El("body"); b._registry = registry; b.setAttribute("data-page-mode", "life"); return b; })()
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
    "startInsuranceJoinBtn", "startFinanceLaterBtn", "closeStartFinanceModal",
    "npcChatLog", "lifeRecentLog", "toggleRecentLogBtn"];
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
    await sleep(5600); // NPC手番（待機550+演出630+移動表示1350+セリフ1550、もう1回/休み分も含む）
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

// ---------- 履歴保持：保存と再開復元 ----------
{
  // 上の life 世界で履歴が保存されていることを、同じ store で開き直して確認する
  // （このブロックは直前のブロックの store を使えないため、専用に履歴入り store を作る）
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
    "startInsuranceJoinBtn", "startFinanceLaterBtn", "closeStartFinanceModal",
    "npcChatLog", "lifeRecentLog", "toggleRecentLogBtn"];
  const store = new Map();
  store.set("dokudamiNpcIds", JSON.stringify(["momoka"]));
  store.set("dokudamiPlayerName", "みつき");
  store.set("dokudamiLifeHistory:v1", JSON.stringify({
    chat: [
      { name: "ももか", img: "momoka", mine: false, line: "私が一番に決まってるじゃない！" },
      { name: "みつき", img: "", mine: true, line: "がんばろう" }
    ],
    recent: [
      { icon: "🔓", title: "建物が解放された", detail: "きらめきアトリエ（1,200G）がマイタウンで建築可能になった" },
      { icon: "💴", title: "給料日！", detail: "みつきに給料 +300G" }
    ]
  }));
  const w = makeWorld(ids, store);
  w.el("resultModal").hidden = true;
  w.el("lifeMissionModal").hidden = true;
  w.el("diceModal").hidden = true;
  w.el("npcStatusCard").hidden = true;
  w.el("startFinanceModal").hidden = true;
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
  assert.equal(w.el("npcChatLog").children.length, 2, "再開時にNPC CHAT履歴が復元される");
  const deepText = (e) => (e.textContent || "") + (e.children || []).map(deepText).join("");
  const firstRowText = deepText(w.el("npcChatLog").children[0]);
  assert.ok(firstRowText.includes("ももか"), "復元チャットの名前: " + firstRowText);
  assert.ok(w.el("lifeRecentLog").children.length >= 2, "再開時に最近の出来事が復元される");
  const recentText = w.el("lifeRecentLog").children.map(deepText).join(" / ");
  assert.ok(recentText.includes("建物が解放された"), "復元した出来事: " + recentText);
  console.log("ok - history restore on resume (chat + recent)");
}

// ---------- 建物解放モーダル ----------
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
    "startInsuranceJoinBtn", "startFinanceLaterBtn", "closeStartFinanceModal",
    "npcChatLog", "lifeRecentLog", "toggleRecentLogBtn", "townModal"];
  const w = makeWorld(ids);
  w.el("resultModal").hidden = true;
  w.el("lifeMissionModal").hidden = true;
  w.el("diceModal").hidden = true;
  w.el("npcStatusCard").hidden = true;
  w.el("startFinanceModal").hidden = true;
  w.el("townModal").hidden = true;
  w.store.set("dokudamiNpcIds", JSON.stringify(["momoka"]));
  w.store.set("dokudamiNpcFresh", "1");
  w.store.set("dokudamiLifeFresh", "1");
  w.store.set("dokudamiRandomBoard", "off"); // 固定盤面：1マス目「実家に帰る」でコテージ解放
  const mathStub = Object.assign(Object.create(Math), { random: () => 0 }); // サイコロ1固定
  const ctx = {
    window: {}, document: w.document, localStorage: w.localStorage, console,
    location: { search: "", href: "" },
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: (fn) => fn(),
    URLSearchParams, Image: class { },
    navigator: {}, Math: mathStub
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  ctx.window.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(rosterSrc, ctx);
  vm.runInContext(npcSrc, ctx);
  vm.runInContext(appSrc, ctx);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await sleep(1700); // 挨拶→開始モーダル
  assert.equal(w.el("startFinanceModal").hidden, false, "開始モーダルが開く");
  w.el("startFinanceLaterBtn").click();
  w.el("lifeQuickRollBtn").click();
  await sleep(1700); // サイコロ演出→イベントモーダル
  assert.equal(w.el("lifeMissionModal").hidden, false, "イベントモーダル表示中");
  assert.ok(!w.registry.has("unlockBuildingModal") || w.el("unlockBuildingModal").hidden !== false,
    "解放モーダルはイベントモーダルの後に出る（重ねない）");
  w.el("closeLifeMission").click();
  assert.equal(w.el("unlockBuildingModal").hidden, false, "イベントを閉じたら解放モーダル");
  assert.ok(w.el("unlockBuildingTitle").textContent.includes("こもれびコテージが解放されたよ"),
    "解放タイトル: " + w.el("unlockBuildingTitle").textContent);
  assert.ok(w.el("unlockBuildingMeta").textContent.includes("価格 600G"), "価格表示: " + w.el("unlockBuildingMeta").textContent);
  assert.ok(w.el("unlockBuildingMeta").textContent.includes("資産価値 950G"), "資産価値表示");
  assert.ok(w.el("unlockBuildingMeta").textContent.includes("残り 700G"), "買った後の残り: " + w.el("unlockBuildingMeta").textContent);
  assert.equal(w.el("unlockBuildingBuyBtn").disabled, false, "買える時は有効");
  assert.ok(w.el("unlockBuildingBuyBtn").textContent.includes("今すぐ建てる（600G）"), "購入ボタン文言");
  assert.ok(appSrc.includes("あとでコレクション（マイタウン）からいつでも購入できるよ"), "あとで表記がある");
  w.el("unlockBuildingBuyBtn").click();
  assert.equal(w.el("unlockBuildingModal").hidden, true, "建てたら閉じる");
  const hist = JSON.parse(w.store.get("dokudamiLifeHistory:v1") || "null");
  assert.ok(hist && hist.recent.some((e) => e.title === "建物を建てた"), "購入が履歴に残る");
  assert.ok(hist.chat.length >= 1, "NPC CHATが履歴に保存される");
  await sleep(5600); // NPC手番が回って戻る（待機550+演出630+移動表示1350+セリフ1550）
  assert.equal(w.el("lifeQuickRollBtn").disabled, false, "解放モーダル後も手番が進む");
  console.log("ok - building unlock modal (after event, buy now, history saved)");
}

// ---------- 建物解放モーダル（買えない場合） ----------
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
    "startInsuranceJoinBtn", "startFinanceLaterBtn", "closeStartFinanceModal",
    "npcChatLog", "lifeRecentLog", "toggleRecentLogBtn", "townModal"];
  const w = makeWorld(ids);
  w.el("resultModal").hidden = true;
  w.el("lifeMissionModal").hidden = true;
  w.el("diceModal").hidden = true;
  w.el("npcStatusCard").hidden = true;
  w.el("startFinanceModal").hidden = true;
  w.el("townModal").hidden = true;
  w.store.set("dokudamiNpcIds", JSON.stringify(["momoka"]));
  w.store.set("dokudamiNpcFresh", "1");
  w.store.set("dokudamiLifeFresh", "1");
  w.store.set("dokudamiRandomBoard", "off"); // 固定盤面：1マス目「実家に帰る」でコテージ解放
  const mathStub = Object.assign(Object.create(Math), { random: () => 0 }); // サイコロ1固定
  const ctx = {
    window: {}, document: w.document, localStorage: w.localStorage, console,
    location: { search: "", href: "" },
    setTimeout, clearTimeout, setInterval, clearInterval,
    requestAnimationFrame: (fn) => fn(),
    URLSearchParams, Image: class { },
    navigator: {}, Math: mathStub
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  ctx.window.addEventListener = () => {};
  vm.createContext(ctx);
  vm.runInContext(rosterSrc, ctx);
  vm.runInContext(npcSrc, ctx);
  vm.runInContext(appSrc, ctx);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  await sleep(1700); // 挨拶→開始モーダル
  assert.equal(w.el("startFinanceModal").hidden, false, "開始モーダルが開く");
  w.el("startStockBuy1Btn").click();
  w.el("startStockBuy1Btn").click(); // 所持金0G
  w.el("startFinanceLaterBtn").click();
  w.el("lifeQuickRollBtn").click();
  await sleep(1700); // サイコロ演出→イベントモーダル
  assert.equal(w.el("lifeMissionModal").hidden, false, "イベントモーダル表示中");
  assert.ok(!w.registry.has("unlockBuildingModal") || w.el("unlockBuildingModal").hidden !== false,
    "解放モーダルはイベントモーダルの後に出る（重ねない）");
  w.el("closeLifeMission").click();
  assert.equal(w.el("unlockBuildingModal").hidden, false, "イベントを閉じたら解放モーダル");
  assert.ok(w.el("unlockBuildingTitle").textContent.includes("こもれびコテージが解放されたよ"),
    "解放タイトル: " + w.el("unlockBuildingTitle").textContent);
  assert.ok(w.el("unlockBuildingMeta").textContent.includes("価格 600G"), "価格表示: " + w.el("unlockBuildingMeta").textContent);
  assert.ok(w.el("unlockBuildingMeta").textContent.includes("資産価値 950G"), "資産価値表示");
  assert.ok(w.el("unlockBuildingMeta").textContent.includes("あと 300G 必要"), "不足額表示: " + w.el("unlockBuildingMeta").textContent);
  assert.equal(w.el("unlockBuildingBuyBtn").disabled, true, "買えない時は無効");
  assert.ok(w.el("unlockBuildingBuyBtn").textContent.includes("あと 300G"), "購入ボタンに不足額");
  assert.ok(appSrc.includes("あとでコレクション（マイタウン）からいつでも購入できるよ"), "あとで表記がある");
  w.el("unlockBuildingLaterBtn").click();
  assert.equal(w.el("unlockBuildingModal").hidden, true, "あとで閉じる");
  const hist = JSON.parse(w.store.get("dokudamiLifeHistory:v1") || "null");
  assert.ok(hist && hist.recent.some((e) => e.title === "建物が解放された"), "解放が履歴に残る");
  assert.ok(hist.chat.length >= 1, "NPC CHATが履歴に保存される");
  await sleep(5600); // NPC手番が回って戻る（待機550+演出630+移動表示1350+セリフ1550）
  assert.equal(w.el("lifeQuickRollBtn").disabled, false, "解放モーダル後も手番が進む");
  console.log("ok - building unlock modal (cannot afford, later)");
}

// ---------- ポータル動線（静的確認） ----------
{
  const indexSrc = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const links = indexSrc.match(/https:\/\/mofu-mitsu\.github\.io\/Torinooka_portal\//g) || [];
  assert.equal(links.length, 2, "タイトルとキャラ選択にポータルリンク");
  assert.ok(indexSrc.includes("とりの丘ポータルでキャラを見る"), "ポータルリンク文言");
  console.log("ok - torinooka portal links");
}

// ---------- ミッションモーダルからチャット投稿（静的確認） ----------
{
  const jobSrc = fs.readFileSync(new URL("../job.html", import.meta.url), "utf8");
  for (const id of ["missionChatOpenBtn", "missionChatModal", "missionChatLog", "missionChatInput", "missionChatSendBtn", "missionChatStatus", "missionChatBackBtn"]) {
    assert.ok(jobSrc.includes(`id="${id}"`), "job.htmlに" + id);
  }
  assert.ok(!jobSrc.includes('id="missionChatOpenBtn" type="button" hidden'), "投稿ボタンはソロでも常時表示");
  assert.ok(jobSrc.includes('id="missionChatModal" hidden'), "チャットモーダル初期は非表示");
  assert.ok(appSrc.includes("openMissionChatModal"), "ボタンでチャットモーダルを開く");
  assert.ok(appSrc.includes("mirrorMissionChatLog"), "下部チャットログをミラー");
  assert.ok(appSrc.includes("dokudamiJobSoloChatLog:v1"), "ソロはローカルログに保存");
  assert.ok(appSrc.includes("ひと言をメモしておこう"), "ソロ時のモーダル文言");
  assert.ok(appSrc.includes("clearSoloChatLog();"), "リセットでソロログをクリア");
  assert.ok(appSrc.includes('missionChatTitle+"："'), "マス名を前置きして投稿");
  assert.ok(appSrc.includes("window.DokudamiRoom.sendChat(body)"), "下部チャットと同じsendChat経路");
  assert.ok(appSrc.includes("投稿したよ ✓"), "投稿後表示");
  console.log("ok - mission modal chat post");
}

// ---------- ひと言メモ履歴（静的確認） ----------
{
  const jobSrc = fs.readFileSync(new URL("../job.html", import.meta.url), "utf8");
  const cssSrc = fs.readFileSync(new URL("../style.css", import.meta.url), "utf8");
  for (const id of ["memoHistoryBtn", "memoHistoryModal", "memoHistoryLog", "closeMemoHistory", "memoHistoryCloseBtn"]) {
    assert.ok(jobSrc.includes(`id="${id}"`), "job.htmlに" + id);
  }
  assert.ok(jobSrc.includes("✏️ ひと言メモ履歴"), "履歴ボタン文言");
  assert.ok(jobSrc.includes('id="memoHistoryModal" hidden'), "履歴モーダル初期は非表示");
  assert.ok(appSrc.includes("openMemoHistoryModal"), "ボタンで履歴モーダルを開く");
  assert.ok(appSrc.includes("renderMemoHistory"), "履歴を描画");
  assert.ok(appSrc.includes("まだメモはないよ"), "空のときの表示");
  assert.ok(appSrc.includes("💬 チャット履歴"), "部屋対戦中はチャット履歴表示");
  assert.ok(cssSrc.includes(".memo-history-log{max-height:min(60dvh,520px);overflow-y:auto"), "履歴ログはスクロール付き");
  assert.ok(cssSrc.includes(".memo-history-modal{text-align:left;max-height:min(92dvh,92vh);overflow-y:auto}"), "履歴モーダルもスクロール可能");
  console.log("ok - memo history modal");
}

// ---------- 「タイトルへ」確認モーダル（静的確認） ----------
{
  const jobSrc = fs.readFileSync(new URL("../job.html", import.meta.url), "utf8");
  const lifeSrc = fs.readFileSync(new URL("../life.html", import.meta.url), "utf8");
  const cssSrc = fs.readFileSync(new URL("../style.css", import.meta.url), "utf8");
  assert.ok(jobSrc.includes('class="back-link door-link title-back-link" href="job-title.html"'), "job.htmlのタイトルへが確認対象");
  assert.ok(lifeSrc.includes('class="back-link door-link title-back-link" href="index.html"'), "life.htmlのタイトルへが確認対象");
  assert.ok(lifeSrc.includes('<a class="title-back-link" href="index.html">人生バグってます。</a>'), "パンくずのタイトルリンクも確認対象");
  assert.ok(appSrc.includes("bindTitleBackConfirm"), "確認モーダルをバインド");
  assert.ok(appSrc.includes("タイトルに戻る？"), "確認モーダル文言");
  assert.ok(appSrc.includes("部屋からは退出しないよ"), "部屋対戦中の注記");
  assert.ok(cssSrc.includes(".title-back-backdrop{z-index:40}"), "トーストより上のz-index");
  console.log("ok - title back confirm modal");
}

console.log("\ndom smoke passed");
