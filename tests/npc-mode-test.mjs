// NPCソロモードのロジックテスト（node tests/npc-mode-test.mjs）
import assert from "node:assert";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Npc = require("../npc.js");

// ロスター読み込み
const rosterSrc = fs.readFileSync(new URL("../npc-roster.js", import.meta.url), "utf8");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(rosterSrc, ctx);
const roster = ctx.window.NPC_ROSTER;

let passed = 0;
function ok(name, fn) { fn(); passed++; console.log("ok -", name); }
const rngSeq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };
const baseNpc = (params) => ({
  position: 0, rolls: 0, skip: false, treasures: [], buildings: [],
  stats: { g: 1000, happy: 50, skill: 10, luck: 10 },
  params: params || { emotion: 50, logic: 50, aggressiveness: 50 }
});

ok("roster sanity", () => {
  assert.ok(roster.length > 250, "roster size " + roster.length);
  const classes = new Set(roster.map((c) => c.class));
  ["1-1", "1-2", "1-3", "1-4", "2-1", "2-2", "3-1", "3-2"].forEach((c) => assert.ok(classes.has(c), c));
  roster.forEach((c) => {
    assert.ok(c.id && c.name && c.img, JSON.stringify(c));
    ["emotion", "logic", "aggressiveness"].forEach((k) => assert.equal(typeof c.params[k], "number"));
  });
  assert.equal(new Set(roster.map((c) => c.id)).size, roster.length, "unique ids");
});

ok("selection max5 / 0-start blocked / toggle off", () => {
  let sel = [];
  assert.equal(Npc.canStartNpc(sel), false);
  for (let i = 0; i < 5; i++) sel = Npc.toggleSelection(sel, "c" + i).selected;
  assert.equal(sel.length, 5);
  assert.equal(Npc.canStartNpc(sel), true);
  const over = Npc.toggleSelection(sel, "c5");
  assert.equal(over.selected.length, 5);
  assert.ok(over.error.includes("最大5人"));
  sel = Npc.toggleSelection(sel, "c0").selected;
  assert.equal(sel.length, 4);
  assert.equal(Npc.canStartNpc(sel), true);
});

ok("randomSelection 3 unique", () => {
  const sel = Npc.randomSelection(roster, 3, rngSeq([0.1, 0.5, 0.9, 0.3]));
  assert.equal(sel.length, 3);
  assert.equal(new Set(sel).size, 3);
});

ok("choice by personality (cat give-all vs keep)", () => {
  const choices = [
    { label: "貢ぐ", fx: { gSet: 0, happy: 30 } },
    { label: "やめておく", fx: {} }
  ];
  const bold = { emotion: 95, logic: 10, aggressiveness: 95 };
  const calm = { emotion: 10, logic: 95, aggressiveness: 10 };
  assert.equal(Npc.chooseChoiceIndex(choices, bold, 1000, () => 0.5), 0);
  assert.equal(Npc.chooseChoiceIndex(choices, calm, 1000, () => 0.5), 1);
  // 堅実な金策は logic 高が選ぶ
  const money = [
    { label: "勝負", fx: { g: -800, happy: 20 } },
    { label: "貯金", fx: { g: 200 } }
  ];
  assert.equal(Npc.chooseChoiceIndex(money, calm, 1000, () => 0.5), 1);
});

ok("resolve fx / rest / again / dice event", () => {
  const npc = baseNpc();
  let r = Npc.resolveNpcSpace(npc, { name: "x", fx: { g: 500, happy: 5 } }, { last: 39 });
  assert.equal(npc.stats.g, 1500);
  assert.equal(npc.stats.happy, 55);
  r = Npc.resolveNpcSpace(npc, { name: "休み", rest: true }, { last: 39 });
  assert.equal(npc.skip, true);
  assert.equal(r.speechKind, "rest");
  npc.skip = false;
  r = Npc.resolveNpcSpace(npc, { name: "運試し", again: true }, { last: 39 });
  assert.equal(r.again, true);
  const diceSpace = { name: "一攫千金", dice: { threshold: 4, winFx: { g: 2000 }, loseFx: { g: -500 }, winText: "大成功", loseText: "失敗" } };
  r = Npc.resolveNpcSpace(npc, diceSpace, { last: 39, rng: () => 0.99 }); // 6
  assert.equal(r.diceRoll, 6);
  assert.equal(npc.stats.g, 3500);
  r = Npc.resolveNpcSpace(npc, diceSpace, { last: 39, rng: () => 0 }); // 1
  assert.equal(r.diceRoll, 1);
  assert.equal(npc.stats.g, 3000);
});

ok("move bounce exact / easy goal", () => {
  const npc = baseNpc(); npc.position = 37;
  Npc.resolveNpcSpace(npc, { name: "ワープ", move: 3 }, { last: 39, goalRule: "exact" });
  assert.equal(npc.position, 38); // 40 -> 跳ね返り 38
  const npc2 = baseNpc(); npc2.position = 37;
  const r = Npc.resolveNpcSpace(npc2, { name: "ワープ", move: 3 }, { last: 39, goalRule: "easy" });
  assert.equal(npc2.position, 39);
  assert.equal(r.goaled, true);
  const npc3 = baseNpc(); npc3.position = 2;
  Npc.resolveNpcSpace(npc3, { name: "戻る", move: -3 }, { last: 39, goalRule: "exact" });
  assert.equal(npc3.position, 0);
});

ok("treasure duplicate + synergy + building purchase", () => {
  const treasureMap = { cat_bell: { name: "招き白猫のすず", fx: { happy: 10, luck: 5 } } };
  const buildings = [
    { id: "cottage", name: "こもれびコテージ", cost: 600, value: 950, fx: { happy: 10 } },
    { id: "castle", name: "ドリーミーキャッスル", cost: 2500, value: 4200, fx: { happy: 18 } }
  ];
  const npc = baseNpc({ emotion: 50, logic: 50, aggressiveness: 80 });
  npc.stats.g = 4000;
  npc.unlockedBuildings = ["cottage", "castle"];
  let r = Npc.resolveNpcSpace(npc, { name: "出会い", treasure: "cat_bell" },
    { last: 39, treasureMap, buildings, rng: () => 0.3 });
  assert.deepEqual(npc.treasures, ["cat_bell"]);
  assert.equal(r.bought, "castle"); // 解放済みで買える中で一番高い建物
  assert.equal(npc.stats.g, 1500);
  const gBefore = npc.stats.g;
  r = Npc.resolveNpcSpace(npc, { name: "出会い", treasure: "cat_bell" },
    { last: 39, treasureMap, buildings, rng: () => 0.3 });
  assert.equal(r.bought, "cottage"); // 重複お宝ボーナス+300
  assert.equal(npc.stats.g, gBefore + 300 - 600);
  // 論理派は手元資金を残す
  const logicNpc = baseNpc({ emotion: 10, logic: 95, aggressiveness: 10 });
  logicNpc.stats.g = 700;
  assert.equal(Npc.shouldBuyBuilding(logicNpc.params, logicNpc.stats, buildings[0], () => 0.1), false);
  const aggNpc = baseNpc({ emotion: 50, logic: 50, aggressiveness: 95 });
  aggNpc.stats.g = 550; // 購入後に現金が残らないので買わない（弱体化）
  assert.equal(Npc.shouldBuyBuilding(aggNpc.params, aggNpc.stats, buildings[0], () => 0.1), false);
  aggNpc.stats.g = 1200; // 余裕があれば攻撃的な子は買う
  assert.equal(Npc.shouldBuyBuilding(aggNpc.params, aggNpc.stats, buildings[0], () => 0.3), true);
  // 確率は従来より低い：rng 0.5 では買わない
  assert.equal(Npc.shouldBuyBuilding(aggNpc.params, aggNpc.stats, buildings[0], () => 0.5), false);
});

ok("playerCanRoll ignores NPC goal (Dec 9 regression)", () => {
  assert.equal(Npc.playerCanRoll({ finished: false, phase: "player", busy: false, playerGoaled: false }), true);
  assert.equal(Npc.playerCanRoll({ finished: false, phase: "npc", busy: false, playerGoaled: false }), false);
  assert.equal(Npc.playerCanRoll({ finished: false, phase: "player", busy: false, playerGoaled: true }), false);
  assert.equal(Npc.playerCanRoll({ finished: true, phase: "player", busy: false, playerGoaled: false }), false);
});

ok("building unlock system", () => {
  const buildings = [
    { id: "cottage", name: "こもれびコテージ", cost: 600, value: 950, fx: { happy: 10 } },
    { id: "cafe", name: "森のほっとカフェ", cost: 900, value: 1450, fx: {} },
    { id: "atelier", name: "きらめきアトリエ", cost: 1200, value: 1950, fx: {} },
    { id: "catland", name: "ねこねこランド", cost: 1800, value: 2900, fx: {} },
    { id: "castle", name: "ドリーミーキャッスル", cost: 2500, value: 4200, fx: {} }
  ];
  // マス名→解放の対応
  assert.deepEqual(Npc.buildingUnlocksForSpace("森でのんびり"), ["cottage"]);
  assert.deepEqual(Npc.buildingUnlocksForSpace("実家に帰る"), ["cottage"]);
  assert.deepEqual(Npc.buildingUnlocksForSpace("カフェでまったり"), ["cafe"]);
  assert.deepEqual(Npc.buildingUnlocksForSpace("創作活動でバズる！"), ["atelier"]);
  assert.deepEqual(Npc.buildingUnlocksForSpace("野良猫がついてくる"), ["catland"]);
  assert.deepEqual(Npc.buildingUnlocksForSpace("猫に全財産を貢いだ！"), ["catland"]);
  assert.deepEqual(Npc.buildingUnlocksForSpace("ゴールまであと少し…！"), ["castle"]);
  assert.deepEqual(Npc.buildingUnlocksForSpace("星空キャンプ"), ["castle"]);
  assert.ok(Npc.buildingUnlocksForSpace("猫カフェで癒やされる").includes("cafe"));
  assert.ok(Npc.buildingUnlocksForSpace("猫カフェで癒やされる").includes("catland"));
  assert.deepEqual(Npc.buildingUnlocksForSpace("税金の支払い"), []);
  // 未解放ではお金があっても買えない
  const rich = baseNpc({ emotion: 50, logic: 50, aggressiveness: 95 });
  rich.stats.g = 9999; rich.unlockedBuildings = [];
  let r = Npc.resolveNpcSpace(rich, { name: "税金の支払い", fx: { g: -100 } },
    { last: 39, buildings, rng: () => 0.01 });
  assert.equal(r.bought, null);
  assert.deepEqual(rich.buildings, []);
  // 解放マスに止まると解放され、その場で買えることもある
  r = Npc.resolveNpcSpace(rich, { name: "森でのんびり", fx: { happy: 10 } },
    { last: 39, buildings, rng: () => 0.01 });
  assert.deepEqual(r.unlocked, ["cottage"]);
  assert.ok(rich.unlockedBuildings.includes("cottage"));
  assert.equal(r.bought, "cottage");
  // 解放は重複しない
  assert.deepEqual(Npc.unlockBuildingsForSpace(rich, "実家に帰る"), []);
  // unlockSystem:false（部屋想定）では従来通り買える
  const roomNpc = baseNpc({ emotion: 50, logic: 50, aggressiveness: 95 });
  roomNpc.stats.g = 9999;
  r = Npc.resolveNpcSpace(roomNpc, { name: "税金の支払い", fx: { g: -100 } },
    { last: 39, buildings, rng: () => 0.01, unlockSystem: false });
  assert.equal(r.bought, "castle");
});

ok("ranking order", () => {
  const rows = Npc.rankingRows([
    { idx: 0, name: "あなた", isPlayer: true, position: 39, rolls: 12, goaled: true, goalTurn: 30, stats: { g: 500 }, asset: 500 },
    { idx: 1, name: "先ゴール", position: 39, rolls: 9, goaled: true, goalTurn: 20, stats: { g: 100 }, asset: 100 },
    { idx: 2, name: "未ゴール遠い", position: 30, rolls: 12, goaled: false, goalTurn: null, stats: { g: 9999 }, asset: 9999 },
    { idx: 3, name: "未ゴール近い", position: 35, rolls: 12, goaled: false, goalTurn: null, stats: { g: 0 }, asset: 0 }
  ]);
  // スコア順: 未ゴールでも資産9999+位置加点が勝つ（本家式に最終資産が主役）
  assert.deepEqual(rows.map((r) => r.name), ["未ゴール遠い", "先ゴール", "あなた", "未ゴール近い"]);
  assert.equal(rows[1].arrivalBonus, 2000);
  assert.ok(rows.every((r) => typeof r.score === "number"));
});

ok("full game simulation: NPC goals first, player keeps rolling", () => {
  const last = 39;
  const spaces = Array.from({ length: 40 }, (_, i) => {
    if (i === 9) return { name: "運試し", again: true };
    if (i === 20) return { name: "休み", rest: true };
    if (i % 7 === 3) return { name: "選択", choice: [{ label: "A", fx: { g: 300 } }, { label: "B", fx: { happy: 15 } }] };
    return { name: "マス" + i, fx: { g: 100 } };
  });
  const buildings = [{ id: "cottage", name: "コテージ", cost: 600, value: 950, fx: { happy: 10 } }];
  const rng = rngSeq([0.13, 0.57, 0.91, 0.34, 0.72, 0.05, 0.48, 0.86, 0.26, 0.63]);
  const npcs = roster.slice(0, 5).map((c) => ({ ...baseNpc(c.params), name: c.name, goalTurn: null }));
  const player = { position: 0, rolls: 0, skip: false, goalTurn: null };
  let turnSeq = 0, playerRollsAfterNpcGoal = 0, guard = 0;
  const rollDie = () => Math.floor(rng() * 6) + 1;
  // プレイヤーは出目が小さい前提にして、NPC先行ゴールを確実に作る
  const playerRng = rngSeq([0.1, 0.9, 0.2, 0.8, 0.3, 0.7]);
  const playerRollDie = () => Math.floor(playerRng() * 2) + 1;
  while (guard++ < 500) {
    const allGoaled = player.position >= last && npcs.every((n) => n.position >= last);
    if (allGoaled) break;
    // プレイヤーの番（NPCゴール済みでも振れることを毎回確認）
    if (player.position < last) {
      assert.equal(Npc.playerCanRoll({ finished: false, phase: "player", busy: false, playerGoaled: false }), true);
      turnSeq++;
      if (player.skip) { player.skip = false; }
      else {
        player.rolls++;
        if (npcs.some((n) => n.position >= last)) playerRollsAfterNpcGoal++;
        player.position = Npc.landedPosition(player.position + playerRollDie(), last, "easy");
        const sp = spaces[player.position];
        if (sp && sp.rest) player.skip = true;
        if (player.position >= last && player.goalTurn === null) player.goalTurn = turnSeq;
      }
    }
    // NPCの番
    for (const npc of npcs) {
      if (npc.position >= last) continue;
      turnSeq++;
      if (npc.skip) { npc.skip = false; continue; }
      let again = true, againGuard = 0;
      while (again && againGuard++ < 10 && npc.position < last) {
        npc.rolls++;
        npc.position = Npc.landedPosition(npc.position + rollDie(), last, "easy");
        if (npc.position >= last) { npc.goalTurn = turnSeq; break; }
        const r = Npc.resolveNpcSpace(npc, spaces[npc.position],
          { last, goalRule: "easy", rng, buildings, treasureMap: {} });
        again = r.again;
        if (r.goaled && npc.goalTurn === null) npc.goalTurn = turnSeq;
      }
    }
  }
  assert.ok(guard < 500, "game terminates");
  assert.equal(player.position, last);
  npcs.forEach((n) => assert.equal(n.position, last));
  assert.ok(playerRollsAfterNpcGoal > 0, "player rolled after an NPC goaled: " + playerRollsAfterNpcGoal);
  const rows = Npc.rankingRows([
    { idx: 0, name: "あなた", isPlayer: true, position: player.position, rolls: player.rolls, goaled: true, goalTurn: player.goalTurn, stats: { g: 1000 }, asset: 1000 },
    ...npcs.map((n, i) => ({ idx: i + 1, name: n.name, position: n.position, rolls: n.rolls, goaled: true, goalTurn: n.goalTurn, stats: n.stats, asset: n.stats.g }))
  ]);
  assert.equal(rows.length, 6);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i - 1].score >= rows[i].score);
  console.log("   sim: player rolls=" + player.rolls + " afterNpcGoal=" + playerRollsAfterNpcGoal +
    " winner=" + rows[0].name);
});


// ---- 追加仕様: 給料・運・土地・職種・終了条件 ----
ok("salary every 5 rolls with job bonus", () => {
  assert.equal(Npc.isSalaryRoll(5), true);
  assert.equal(Npc.isSalaryRoll(4), false);
  assert.equal(Npc.isSalaryRoll(0), false);
  assert.equal(Npc.salaryAmount({ skill: 10 }, null), 300);
  assert.equal(Npc.salaryAmount({ skill: 20 }, { name: "ベンチャー企業", salary: 400 }), 800);
  const npc = baseNpc(); npc.rolls = 5; npc.job = { name: "ベンチャー企業", salary: 400 };
  const r = Npc.resolveNpcSpace(npc, { name: "x", fx: { g: 100 } }, { last: 39, rng: () => 0.99 });
  assert.equal(r.salary, 700); // 200 + skill10*10 + 400
  assert.equal(npc.stats.g, 1000 + 700 + 100);
  assert.equal(r.speechKind, "moneyUp");
});

ok("luck threshold and luck event", () => {
  assert.equal(Npc.luckThreshold(4, 40), 3);
  assert.equal(Npc.luckThreshold(4, 10), 4);
  assert.equal(Npc.luckThreshold(4, 0), 5);
  assert.equal(Npc.luckThreshold(2, 99), 2);
  assert.equal(Npc.luckEvent(10, () => 0), null);
  const good = Npc.luckEvent(90, () => 0);
  assert.equal(good.kind, "good");
  const bad = Npc.luckEvent(0, () => 0);
  assert.equal(bad.kind, "bad");
  // 運が高いと dice 成功しやすい
  const npc = baseNpc(); npc.stats.luck = 40;
  const diceSpace = { name: "一攫千金", dice: { threshold: 4, winFx: { g: 2000 }, loseFx: { g: -500 }, winText: "大成功", loseText: "失敗" } };
  const r = Npc.resolveNpcSpace(npc, diceSpace, { last: 39, rng: () => 0.4 }); // 3が出る
  assert.equal(r.diceRoll, 3);
  assert.equal(r.speechKind, "gambleWin");
});

ok("land purchase becomes asset + job choice + rent", () => {
  const npc = baseNpc({ emotion: 50, logic: 80, aggressiveness: 50 });
  npc.stats.g = 2000;
  const landSpace = { name: "別荘地セール！", choice: [
    { label: "買う", fx: { g: -1000, happy: 20, luck: 5 }, land: 1, result: "買った" },
    { label: "見送る", fx: { g: 200 }, result: "見送った" }
  ] };
  Npc.resolveNpcSpace(npc, landSpace, { last: 39, rng: () => 0.5 });
  assert.equal(npc.land, 1);
  assert.equal(Npc.assetValue(npc.stats, [], [], npc.land, {}, {}), npc.stats.g + 1500);
  const jobSpace = { name: "転職する", choice: [
    { label: "ベンチャー", fx: { g: 1000, happy: -10 }, job: { name: "ベンチャー企業", salary: 400 }, result: "転職" },
    { label: "のんびり", fx: { happy: 10, g: 300 }, job: { name: "のんびり企業", salary: 100 }, result: "転職" }
  ] };
  const npc2 = baseNpc({ emotion: 10, logic: 90, aggressiveness: 50 });
  Npc.resolveNpcSpace(npc2, jobSpace, { last: 39, rng: () => 0.5 });
  assert.ok(npc2.job && npc2.job.salary >= 100, "job set: " + JSON.stringify(npc2.job));
  // 家賃収入：建物1＋土地1 = 250G
  const npc3 = baseNpc(); npc3.buildings = ["cottage"]; npc3.land = 1;
  const g0 = npc3.stats.g;
  const r3 = Npc.resolveNpcSpace(npc3, { name: "家賃収入", rent: true }, { last: 39, rng: () => 0.99 });
  assert.equal(npc3.stats.g, g0 + 250);
  assert.equal(r3.speechKind, "moneyUp");
});

ok("finish rule lastOne / all", () => {
  assert.equal(Npc.shouldFinish(3, 4, "lastOne"), true);
  assert.equal(Npc.shouldFinish(2, 4, "lastOne"), false);
  assert.equal(Npc.shouldFinish(3, 4, "all"), false);
  assert.equal(Npc.shouldFinish(4, 4, "all"), true);
  assert.equal(Npc.shouldFinish(1, 2, "lastOne"), true);
  // 最後の1人（未ゴール）でも資産が多ければスコアで勝てる（本家式）
  const rows = Npc.rankingRows([
    { idx: 0, name: "ゴール済み", position: 39, goaled: true, goalTurn: 10, stats: { g: 0 }, asset: 0 },
    { idx: 1, name: "最後の1人", position: 30, goaled: false, goalTurn: null, stats: { g: 5000 }, asset: 6500, land: 1 }
  ]);
  assert.deepEqual(rows.map((r) => r.name), ["最後の1人", "ゴール済み"]);
  assert.equal(rows[0].land, 1);
});

ok("stock price walk / dividend / shock", () => {
  assert.equal(Npc.clampStockPrice(50), 100);
  assert.equal(Npc.clampStockPrice(9999), 2000);
  assert.equal(Npc.clampStockPrice(undefined), 500);
  const up = Npc.nextStockPrice(500, () => 1);
  const down = Npc.nextStockPrice(500, () => 0);
  assert.ok(up > 500 && up <= 2000, "up " + up);
  assert.ok(down < 500 && down >= 100, "down " + down);
  assert.equal(Npc.shockStockPrice(500, 1.6), 800);
  assert.equal(Npc.shockStockPrice(500, 0.55), 280);
  assert.equal(Npc.stockDividend(3, 500), 300);
  assert.equal(Npc.stockDividend(0, 500), 0);
  // 配当マス: 保有あり/なし
  const holder = baseNpc(); holder.stocks = 4;
  const r1 = Npc.resolveNpcSpace(holder, { name: "株式の配当金", dividend: true }, { last: 39, stockPrice: 500, rng: () => 0.99 });
  assert.equal(r1.dividend, 400);
  assert.equal(holder.stats.g, 1400);
  const none = baseNpc();
  const r2 = Npc.resolveNpcSpace(none, { name: "株式の配当金", dividend: true }, { last: 39, stockPrice: 500, rng: () => 0.99 });
  assert.equal(none.stats.g, 1200);
  assert.ok(r2.notes.join("").includes("株を持っていない"));
  // 暴落マスは stockShock を返す
  const crash = baseNpc(); crash.stocks = 2;
  const r3 = Npc.resolveNpcSpace(crash, { name: "株が暴落！", stockShock: 0.55, bad: true }, { last: 39, stockPrice: 1000, rng: () => 0.99 });
  assert.equal(r3.stockShock, 0.55);
  assert.ok(r3.notes.join("").includes("暴落"));
});

ok("insurance join / payout on bad events", () => {
  const npc = baseNpc(); npc.stats.g = 1000;
  assert.equal(Npc.joinInsurance(npc), true);
  assert.equal(npc.stats.g, 700);
  assert.equal(npc.insured, true);
  assert.equal(Npc.joinInsurance(npc), false, "二重加入不可");
  // 大きな出費マスで保険金
  const r = Npc.resolveNpcSpace(npc, { name: "税金の支払い", fx: { g: -700 }, bad: true }, { last: 39, rng: () => 0.99 });
  assert.equal(r.insurancePayout, 500);
  assert.equal(npc.insured, false, "下りたら切れる");
  assert.equal(npc.stats.g, 700 - 700 + 500);
  // 戻されるマスでも下りる
  const npc2 = baseNpc(); npc2.position = 10; npc2.insured = true;
  const r2 = Npc.resolveNpcSpace(npc2, { name: "ドクダミ増殖", move: -3, bad: true }, { last: 39, rng: () => 0.99 });
  assert.equal(r2.insurancePayout, 500);
  assert.equal(npc2.position, 7);
  // 良いマスでは下りない
  const npc3 = baseNpc(); npc3.insured = true;
  const r3 = Npc.resolveNpcSpace(npc3, { name: "お宝発見！", fx: { g: 1000 } }, { last: 39, rng: () => 0.99 });
  assert.equal(r3.insurancePayout, 0);
  assert.equal(npc3.insured, true);
  // 運試し失敗でも下りる
  const npc4 = baseNpc(); npc4.insured = true; npc4.stats.luck = 10;
  const r4 = Npc.resolveNpcSpace(npc4, { name: "一攫千金", dice: { threshold: 4, winFx: { g: 2000 }, loseFx: { g: -500 }, winText: "成功", loseText: "失敗" } }, { last: 39, rng: () => 0 });
  assert.equal(r4.speechKind, "gambleLose");
  assert.equal(r4.insurancePayout, 500);
});

ok("npc finance action by personality", () => {
  // 論理派は保険に入る
  const calm = baseNpc({ emotion: 20, logic: 95, aggressiveness: 20 });
  calm.stats.g = 2000;
  const a1 = Npc.npcFinanceAction(calm, 500, () => 0);
  assert.equal(a1.type, "joinInsurance");
  assert.equal(calm.insured, true);
  // 攻撃派は株を買う（安値）
  const bold = baseNpc({ emotion: 50, logic: 30, aggressiveness: 95 });
  bold.stats.g = 3000; bold.insured = true;
  const a2 = Npc.npcFinanceAction(bold, 300, () => 0);
  assert.equal(a2.type, "buyStock");
  assert.ok(bold.stocks >= 3, "stocks " + bold.stocks);
  // 高値では利確
  const holder = baseNpc({ emotion: 20, logic: 90, aggressiveness: 30 });
  holder.stocks = 4; holder.insured = true; holder.stats.g = 100;
  const a3 = Npc.npcFinanceAction(holder, 1500, () => 0);
  assert.equal(a3.type, "sellStock");
  assert.equal(holder.stocks, 0);
  assert.equal(holder.stats.g, 100 + 4 * 1500);
  // 資産に時価が入る
  assert.equal(Npc.assetValue({ g: 100 }, [], [], 0, {}, {}, 3, 500), 1600);
  // 順位行に株・保険が残る
  const rows = Npc.rankingRows([
    { idx: 0, name: "株持ち", position: 39, goaled: true, goalTurn: 10, stats: { g: 0 }, asset: 3000, stocks: 3, insured: true }
  ]);
  assert.equal(rows[0].stocks, 3);
  assert.equal(rows[0].insured, true);
});

ok("cat forced confiscation + insurance + spend speech", () => {
  const cat = { name: "猫に全財産を貢いだ！", fx: { gSet: 0, happy: 30 }, bad: true };
  const npc = baseNpc(); npc.stats.g = 3000; npc.stats.happy = 50; npc.insured = true;
  const r = Npc.resolveNpcSpace(npc, cat, { last: 39, rng: () => 0.99 });
  assert.equal(r.speechKind, "spend");
  assert.equal(r.insurancePayout, 500, "強制イベントでも保険金が下りる");
  assert.equal(npc.stats.g, 500, "全財産没収後に保険金500G");
  assert.equal(npc.stats.happy, 80);
  assert.equal(npc.insured, false);
  // 未加入なら0Gのまま
  const npc2 = baseNpc(); npc2.stats.g = 2000;
  const r2 = Npc.resolveNpcSpace(npc2, cat, { last: 39, rng: () => 0.99 });
  assert.equal(r2.insurancePayout, 0);
  assert.equal(npc2.stats.g, 0);
  // badマス（幸福減のみ）でも保険金
  const npc3 = baseNpc(); npc3.insured = true;
  const r3 = Npc.resolveNpcSpace(npc3, { name: "推しの炎上", fx: { happy: -15 }, bad: true }, { last: 39, rng: () => 0.99 });
  assert.equal(r3.insurancePayout, 500);
});

console.log("\n" + passed + " tests passed");
