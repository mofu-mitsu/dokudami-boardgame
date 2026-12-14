// 人生バグってます。NPCソロモード
// - 純ロジック（選択・性格判定・マス解決・順位・セリフ）は Node でも読める形で公開する
// - 選択UIは index.html の #npcSelectPanel に対して初期化する
(function (global) {
  "use strict";

  var NPC_MAX = 5;
  var NPC_RECOMMENDED = 3;
  var NPC_IMG_BASE = "https://mofu-mitsu.github.io/Torinooka-Werewolf/img/";
  var NPC_IDS_KEY = "dokudamiNpcIds";
  var NPC_FRESH_KEY = "dokudamiNpcFresh";
  var NPC_STATE_KEY = "dokudamiNpcState";

  function npcImgUrl(img) { return NPC_IMG_BASE + img + ".png"; }

  // ---- 選択ロジック ----
  function toggleSelection(selected, id) {
    var list = (selected || []).slice();
    var at = list.indexOf(id);
    if (at >= 0) {
      list.splice(at, 1);
      return { selected: list, error: "" };
    }
    if (list.length >= NPC_MAX) {
      return { selected: list, error: "NPCは最大" + NPC_MAX + "人までだよ" };
    }
    list.push(id);
    return { selected: list, error: "" };
  }
  function canStartNpc(selected) {
    return Array.isArray(selected) && selected.length >= 1 && selected.length <= NPC_MAX;
  }
  function randomSelection(roster, n, rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    var pool = (roster || []).slice();
    var out = [];
    var want = Math.min(n || NPC_RECOMMENDED, NPC_MAX, pool.length);
    while (out.length < want && pool.length) {
      var i = Math.floor(rand() * pool.length);
      out.push(pool.splice(i, 1)[0].id);
    }
    return out;
  }

  // ---- ステータス ----
  function clampStats(s) {
    var src = s && typeof s === "object" ? s : {};
    function num(v) { return (typeof v === "number" && isFinite(v)) ? Math.floor(v) : 0; }
    function c999(v) { return Math.max(0, Math.min(999, num(v))); }
    return { g: Math.max(0, num(src.g)), happy: c999(src.happy), skill: c999(src.skill), luck: c999(src.luck) };
  }
  function applyFxTo(stats, fx) {
    var notes = [];
    if (!fx) return notes;
    var st = { g: stats.g, happy: stats.happy, skill: stats.skill, luck: stats.luck };
    if (typeof fx.gSet === "number") { st.g = fx.gSet; notes.push("所持金が0になった！"); }
    var names = { g: "所持金", happy: "幸福度", skill: "スキル", luck: "運" };
    ["g", "happy", "skill", "luck"].forEach(function (k) {
      if (typeof fx[k] === "number" && fx[k] !== 0) {
        st[k] += fx[k];
        notes.push(names[k] + (fx[k] > 0 ? "+" : "") + (k === "g" ? fx[k].toLocaleString("ja-JP") + "G" : String(fx[k])));
      }
    });
    var clamped = clampStats(st);
    stats.g = clamped.g; stats.happy = clamped.happy; stats.skill = clamped.skill; stats.luck = clamped.luck;
    return notes;
  }
  function landedPosition(raw, last, goalRule) {
    if (raw <= last) return Math.max(0, raw);
    if (goalRule === "easy") return last;
    var bounced = last - (raw - last);
    return Math.max(0, bounced);
  }

  // ---- 性格判定（サイコロの目自体は操作しない。効くのは選択とセリフだけ） ----
  function fxScore(fx, params, currentG) {
    var p = params || {};
    var emotion = p.emotion || 0, logic = p.logic || 0, agg = p.aggressiveness || 0;
    if (!fx) return 0;
    var score = 0;
    if (typeof fx.gSet === "number") {
      // 全財産を手放す系：攻撃性・感情が高いほど抵抗が小さい
      score += -((currentG || 0) / 60) * Math.max(0.15, 1.1 - agg / 200 - emotion / 300);
    } else if (typeof fx.g === "number") {
      score += (fx.g / 120) * (0.6 + logic / 100);
    }
    if (typeof fx.happy === "number") score += fx.happy * (0.25 + emotion / 200);
    if (typeof fx.skill === "number") score += fx.skill * (0.35 + logic / 150);
    if (typeof fx.luck === "number") score += fx.luck * (0.25 + emotion / 200);
    // 出費して見返りがある勝負系は攻撃性が高いほど好む
    var spends = (typeof fx.g === "number" && fx.g < 0) || typeof fx.gSet === "number";
    var gains = (fx.happy || 0) + (fx.skill || 0) + (fx.luck || 0);
    if (spends && gains > 0) score += agg / 25;
    return score;
  }
  function chooseChoiceIndex(choices, params, currentG, rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    var p = params || {};
    var noiseScale = ((p.emotion || 0) / 18) * Math.max(0.2, 1.2 - (p.logic || 0) / 150);
    var best = 0, bestScore = -Infinity;
    (choices || []).forEach(function (ch, i) {
      var s = fxScore(ch && ch.fx, p, currentG) + (rand() * 2 - 1) * noiseScale;
      if (ch && ch.land) s += ch.land * (4 + (p.logic || 0) / 20); // 土地は資産になる
      if (ch && ch.job) s += (ch.job.salary || 0) / 60; // 給料の高い職は魅力
      if (s > bestScore) { bestScore = s; best = i; }
    });
    return best;
  }
  // ---- 建物の解放制 ----
  // 特定のマスに止まると建物が解放され、以降いつでも買える（プレイヤー/NPC共通）。
  // ランダム盤面でもマス名で判定する。城は解放マスが少なく難しめ。
  var BUILDING_UNLOCK_SPACES = {
    cottage: ["森でのんびり", "実家に帰る", "一生のんびりスローライフ", "散歩で四つ葉", "魔法の森でアイテムゲット"],
    cafe: ["カフェでまったり", "猫カフェで癒やされる"],
    atelier: ["創作活動でバズる！", "手作り市で売れる", "副業が当たる", "副業拡大", "お店を開く"],
    catland: ["猫カフェで癒やされる", "野良猫がついてくる", "猫に全財産を貢いだ！", "猫に起こされる"],
    castle: ["ゴールまであと少し…！", "星空キャンプ", "小さな奇跡"]
  };
  var BUILDING_UNLOCK_HINT = {
    cottage: "森や実家など、のんびり系のマス",
    cafe: "カフェ系のマス",
    atelier: "創作・副業系のマス",
    catland: "猫系のマス",
    castle: "夢や星空など、終盤の特別なマス"
  };
  function buildingUnlocksForSpace(spaceName) {
    var out = [];
    Object.keys(BUILDING_UNLOCK_SPACES).forEach(function (id) {
      if (BUILDING_UNLOCK_SPACES[id].indexOf(spaceName) >= 0) out.push(id);
    });
    return out;
  }
  // entity.unlockedBuildings に解放を反映し、新しく解放された建物IDを返す
  function unlockBuildingsForSpace(entity, spaceName) {
    if (!entity) return [];
    if (!Array.isArray(entity.unlockedBuildings)) entity.unlockedBuildings = [];
    var fresh = [];
    buildingUnlocksForSpace(spaceName).forEach(function (id) {
      if (entity.unlockedBuildings.indexOf(id) < 0) {
        entity.unlockedBuildings.push(id);
        fresh.push(id);
      }
    });
    return fresh;
  }
  function shouldBuyBuilding(params, stats, building, rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    var p = params || {};
    var agg = p.aggressiveness || 0, logic = p.logic || 0, emotion = p.emotion || 0;
    if (!building || !stats) return false;
    // NPCが買いすぎて強くならないよう、購入後も現金を残す判断を入れる。
    // 残したい額は論理派ほど多く、攻撃的な子ほど少ない（最低でも300Gは残す）。
    var reserve = Math.max(300, 500 + logic * 4 - agg * 3);
    if (stats.g < building.cost + reserve) return false;
    // 感情派は気分で見送ることがある
    if (emotion > 70 && rand() < 0.3) return false;
    // 購入確率も従来より低く（攻撃性が高くても4割弱）
    if (rand() > 0.1 + agg / 350) return false;
    return true;
  }

  // ---- 給料・運・土地 ----
  var LAND_VALUE = 1500; // 土地1区画の資産価値
  var SALARY_EVERY = 5; // 何回振るごとに給料日か
  function salaryAmount(stats, job) {
    var skill = stats && typeof stats.skill === "number" ? stats.skill : 0;
    var bonus = job && typeof job.salary === "number" ? job.salary : 0;
    return 200 + skill * 10 + bonus;
  }
  function isSalaryRoll(rolls) { return rolls > 0 && rolls % SALARY_EVERY === 0; }
  // 運が高いと成功しやすく、低いと成功しにくい（閾値±1）
  function luckThreshold(base, luck) {
    var t = base || 4;
    if ((luck || 0) >= 35) t -= 1;
    else if ((luck || 0) < 5) t += 1;
    return Math.max(2, Math.min(6, t));
  }
  // 移動後の小さな運イベント。運が高いほど良いことが、低いほど悪いことが起きやすい
  function luckEvent(luck, rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    var l = typeof luck === "number" ? luck : 10;
    if (l > 20) {
      var goodChance = Math.min(0.2, (l - 20) / 150);
      if (rand() < goodChance) {
        return rand() < 0.5
          ? { kind: "good", fx: { g: 200 }, text: "🍀 運が味方して臨時収入！" }
          : { kind: "good", fx: { happy: 5 }, text: "🍀 運が味方して嬉しい出来事！" };
      }
    } else if (l < 10) {
      var badChance = Math.min(0.18, (10 - l) / 60);
      if (rand() < badChance) {
        return rand() < 0.5
          ? { kind: "bad", fx: { g: -150 }, text: "☁️ 運が悪くて小さい出費…" }
          : { kind: "bad", fx: { happy: -5 }, text: "☁️ 運が悪くてちょっとへこんだ…" };
      }
    }
    return null;
  }
  function assetValue(stats, buildings, treasures, land, buildingMap, treasureMap, stocks, stockPrice) {
    var total = stats && typeof stats.g === "number" ? stats.g : 0;
    (buildings || []).forEach(function (id) { if (buildingMap && buildingMap[id]) total += buildingMap[id].value; });
    (treasures || []).forEach(function (id) { if (treasureMap && treasureMap[id]) total += treasureMap[id].value; });
    total += (land || 0) * LAND_VALUE;
    total += (stocks || 0) * (typeof stockPrice === "number" ? stockPrice : STOCK_INIT_PRICE);
    return total;
  }

  // ---- 株・保険（本家人生ゲーム風） ----
  var STOCK_INIT_PRICE = 500;
  var STOCK_MIN_PRICE = 100;
  var STOCK_MAX_PRICE = 2000;
  var INSURANCE_PREMIUM = 300; // 保険料
  var INSURANCE_PAYOUT = 500;  // 保険金
  function clampStockPrice(price) {
    var v = typeof price === "number" && isFinite(price) ? price : STOCK_INIT_PRICE;
    v = Math.round(v / 10) * 10;
    return Math.max(STOCK_MIN_PRICE, Math.min(STOCK_MAX_PRICE, v));
  }
  // 株価ランダムウォーク（±30%目安、10G刻み、上下限あり）
  function nextStockPrice(price, rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    var cur = clampStockPrice(price);
    var change = (rand() * 2 - 1) * 0.3;
    // 安いときは上がりやすく、高いときは下がりやすい（平均回帰）
    change += (STOCK_INIT_PRICE - cur) / STOCK_INIT_PRICE * 0.08;
    return clampStockPrice(cur * (1 + change));
  }
  // 急騰/暴落マス用（factor倍、上下限あり）
  function shockStockPrice(price, factor) {
    return clampStockPrice(clampStockPrice(price) * (factor || 1));
  }
  function stockDividend(shares, price) {
    if (!shares || shares <= 0) return 0;
    return Math.floor(shares * clampStockPrice(price) * 0.2);
  }
  // 保険加入（entity: {stats, insured}）。加入できたら true
  function joinInsurance(entity) {
    if (!entity || entity.insured || !entity.stats || entity.stats.g < INSURANCE_PREMIUM) return false;
    entity.stats.g -= INSURANCE_PREMIUM;
    entity.insured = true;
    return true;
  }
  // 悪いイベントで保険金が下りる（下りたら保険は切れる）。下りた額を返す
  function claimInsurance(entity) {
    if (!entity || !entity.insured || !entity.stats) return 0;
    entity.insured = false;
    entity.stats.g += INSURANCE_PAYOUT;
    return INSURANCE_PAYOUT;
  }
  // NPCの株・保険判断（性格で決める。毎ターン必ずではない）
  // 戻り値: {type:"buyStock"|"sellStock"|"joinInsurance", shares, amount, note, speechKind} or null
  function npcFinanceAction(npc, stockPrice, rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    if (!npc || !npc.stats) return null;
    var p = npc.params || {};
    var logic = p.logic || 0, agg = p.aggressiveness || 0, emotion = p.emotion || 0;
    var price = clampStockPrice(stockPrice);
    var g = npc.stats.g;
    var shares = npc.stocks || 0;
    // 保険：論理派ほど入りたがる（手元に余裕があるとき）
    if (!npc.insured && g >= INSURANCE_PREMIUM + 300) {
      var joinChance = Math.max(0, (logic - 40) / 200) + (agg < 40 ? 0.08 : 0);
      if (rand() < joinChance) {
        if (joinInsurance(npc)) {
          return { type: "joinInsurance", shares: 0, amount: INSURANCE_PREMIUM,
            note: "🛡️ 保険に加入した（保険料-" + INSURANCE_PREMIUM + "G）", speechKind: "spend" };
        }
      }
    }
    // 売却：高値圏では利確しやすい（論理派ほど）
    if (shares > 0 && price >= 800) {
      var sellChance = 0.25 + (price - 800) / 2400 + logic / 400;
      if (rand() < sellChance) {
        var sellShares = price >= 1200 ? shares : Math.max(1, Math.ceil(shares / 2));
        var proceeds = sellShares * price;
        npc.stocks = shares - sellShares;
        npc.stats.g += proceeds;
        return { type: "sellStock", shares: sellShares, amount: proceeds,
          note: "📈 株を" + sellShares + "株売った（+" + proceeds.toLocaleString("ja-JP") + "G／株価" + price.toLocaleString("ja-JP") + "G）",
          speechKind: "moneyUp" };
      }
      return null;
    }
    // 購入：安いとき・攻撃性が高いとき・余裕資金があるとき
    var reserve = logic > 70 ? 500 : 200;
    var budget = g - reserve;
    if (budget >= price) {
      var buyChance = 0.12 + agg / 300 + (price <= 350 ? 0.25 : 0) + (emotion > 70 ? 0.05 : 0);
      if (rand() < buyChance) {
        var maxShares = Math.floor(budget / price);
        var want = agg >= 75 ? 3 : (agg >= 50 ? 2 : 1);
        if (price <= 300) want += 1;
        var buyShares = Math.min(maxShares, want);
        if (buyShares > 0) {
          var cost = buyShares * price;
          npc.stocks = shares + buyShares;
          npc.stats.g -= cost;
          return { type: "buyStock", shares: buyShares, amount: cost,
            note: "📈 株を" + buyShares + "株買った（-" + cost.toLocaleString("ja-JP") + "G／株価" + price.toLocaleString("ja-JP") + "G）",
            speechKind: "spend" };
        }
      }
    }
    return null;
  }

  // ---- NPCのマス解決（app.js の resolveLifeSpace と同じ効果順序） ----
  // npc: {position, stats, skip, treasures:[], buildings:[], params}
  // opts: {last, goalRule, rng, treasureMap, buildings}
  function resolveNpcSpace(npc, space, opts) {
    var o = opts || {};
    var last = o.last;
    var rand = typeof o.rng === "function" ? o.rng : Math.random;
    var notes = [];
    var result = { notes: notes, again: false, goaled: false, choiceLabel: "", diceRoll: null, bought: null, speechKind: "idle", salary: 0, luckEvent: null, insurancePayout: 0, stockShock: 0, dividend: 0, unlocked: [] };
    var badEvent = false; // 保険が下りる悪いイベントか
    if (!space) return result;
    if (npc.position >= last) { result.goaled = true; result.speechKind = "goal"; return result; }

    // 建物の解放：特定のマスに止まると解放され、以降いつでも買える
    if (o.unlockSystem !== false) {
      result.unlocked = unlockBuildingsForSpace(npc, space.name);
      result.unlocked.forEach(function (id) {
        var b = (o.buildings || []).filter(function (x) { return x.id === id; })[0];
        notes.push("🔓 「" + (b ? b.name : id) + "」が解放された！マイタウンで建てられるよ");
      });
    }

    if (isSalaryRoll(npc.rolls || 0)) {
      result.salary = salaryAmount(npc.stats, npc.job);
      notes.push.apply(notes, applyFxTo(npc.stats, { g: result.salary }));
      notes.push("💴 給料日！（" + (npc.job && npc.job.name ? npc.job.name + "の給料 " : "") + "+" + result.salary.toLocaleString("ja-JP") + "G）");
    }
    if (space.fx) {
      notes.push.apply(notes, applyFxTo(npc.stats, space.fx));
      if ((space.fx.g || 0) <= -400 || typeof space.fx.gSet === "number") badEvent = true;
      if (typeof space.fx.gSet === "number") result.speechKind = "spend";
    }
    if (space.bad) badEvent = true;
    if (space.job) {
      npc.job = { name: space.job.name, salary: space.job.salary || 0 };
      notes.push("💼 職業は「" + npc.job.name + "」になった（給料日+" + npc.job.salary + "G）");
    }
    if (space.salary) {
      var bonusPay = salaryAmount(npc.stats, npc.job);
      notes.push.apply(notes, applyFxTo(npc.stats, { g: bonusPay }));
      notes.push("💴 給料＆ボーナス！（+" + bonusPay.toLocaleString("ja-JP") + "G）");
      if (result.speechKind === "idle") result.speechKind = "moneyUp";
    }
    if (space.rent) {
      var rentAmt = ((npc.buildings || []).length * 150) + ((npc.land || 0) * 100);
      if (rentAmt > 0) {
        notes.push.apply(notes, applyFxTo(npc.stats, { g: rentAmt }));
        notes.push("🏠 家賃・土地収入！（+" + rentAmt.toLocaleString("ja-JP") + "G）");
        if (result.speechKind === "idle") result.speechKind = "moneyUp";
      } else {
        notes.push.apply(notes, applyFxTo(npc.stats, { happy: 3 }));
        notes.push("🏠 建物や土地があると家賃収入が入るよ");
      }
    }
    if (space.dividend) {
      var div = stockDividend(npc.stocks || 0, o.stockPrice);
      if (div > 0) {
        result.dividend = div;
        notes.push.apply(notes, applyFxTo(npc.stats, { g: div }));
        notes.push("💹 株式の配当金！（" + (npc.stocks || 0) + "株×株価" + clampStockPrice(o.stockPrice).toLocaleString("ja-JP") + "Gの20%＝+" + div.toLocaleString("ja-JP") + "G）");
      } else {
        notes.push.apply(notes, applyFxTo(npc.stats, { g: 200 }));
        notes.push("💹 株を持っていないので配当は少額（+200G）。マイタウンで株が買えるよ");
      }
      if (result.speechKind === "idle") result.speechKind = "moneyUp";
    }
    if (typeof space.stockShock === "number" && space.stockShock !== 1) {
      result.stockShock = space.stockShock;
      var beforePrice = clampStockPrice(o.stockPrice);
      var afterPrice = shockStockPrice(beforePrice, space.stockShock);
      notes.push((space.stockShock > 1 ? "📈 株価が急騰！" : "📉 株価が暴落！") +
        "（" + beforePrice.toLocaleString("ja-JP") + "G → " + afterPrice.toLocaleString("ja-JP") + "G）");
      if (result.speechKind === "idle") {
        result.speechKind = space.stockShock > 1 ? "moneyUp" : "spend";
      }
    }
    if (space.treasure && o.treasureMap && o.treasureMap[space.treasure]) {
      var tr = o.treasureMap[space.treasure];
      if (!Array.isArray(npc.treasures)) npc.treasures = [];
      if (npc.treasures.indexOf(space.treasure) >= 0) {
        notes.push.apply(notes, applyFxTo(npc.stats, { g: 300 }));
        notes.push("お宝「" + tr.name + "」は持っていたのでボーナス");
      } else {
        npc.treasures.push(space.treasure);
        notes.push("お宝「" + tr.name + "」をゲット！");
        notes.push.apply(notes, applyFxTo(npc.stats, tr.fx));
        result.speechKind = "treasure";
      }
    }
    if (space.synergy && Array.isArray(npc.buildings) && npc.buildings.indexOf(space.synergy.building) >= 0) {
      notes.push(space.synergy.note);
      notes.push.apply(notes, applyFxTo(npc.stats, space.synergy.fx));
      if (result.speechKind === "idle") result.speechKind = "synergy";
    }
    if (typeof space.move === "number") {
      npc.position = landedPosition(npc.position + space.move, last, o.goalRule);
      notes.push(space.move > 0 ? space.move + "マス進んだ！" : (-space.move) + "マス戻った……");
      result.speechKind = space.move > 0 ? "moveForward" : "moveBack";
      if (space.move < 0) badEvent = true;
    }
    if (space.rest) { npc.skip = true; notes.push("次のターンは1回休み"); result.speechKind = "rest"; }
    if (space.choice && space.choice.length) {
      var idx = chooseChoiceIndex(space.choice, npc.params, npc.stats.g, rand);
      var ch = space.choice[idx];
      result.choiceLabel = ch.label || "";
      if (ch.result) notes.push(ch.result);
      notes.push.apply(notes, applyFxTo(npc.stats, ch.fx));
      if (ch.fx && (ch.fx.g || 0) <= -400) badEvent = true;
      if (ch.land) {
        npc.land = (npc.land || 0) + ch.land;
        notes.push("🏡 土地を手に入れた！（資産+" + (ch.land * LAND_VALUE).toLocaleString("ja-JP") + "G）");
      }
      if (ch.job) {
        npc.job = { name: ch.job.name, salary: ch.job.salary || 0 };
        notes.push("💼 職業は「" + npc.job.name + "」になった（給料日+" + npc.job.salary + "G）");
      }
      result.speechKind = "choice";
    }
    if (space.dice) {
      var n = Math.floor(rand() * 6) + 1;
      result.diceRoll = n;
      var threshold = luckThreshold(space.dice.threshold || 4, npc.stats.luck);
      var win = n >= threshold;
      notes.push((win ? space.dice.winText : space.dice.loseText) + "（" + n + "が出た／" + threshold + "以上で成功" +
        (threshold !== (space.dice.threshold || 4) ? "・運の影響" : "") + "）");
      notes.push.apply(notes, applyFxTo(npc.stats, win ? space.dice.winFx : space.dice.loseFx));
      result.speechKind = win ? "gambleWin" : "gambleLose";
      if (!win) badEvent = true;
    }
    if (space.again) { result.again = true; result.speechKind = "again"; }

    if (npc.position >= last) {
      result.goaled = true;
      result.speechKind = "goal";
      return result;
    }

    // 建物購入：解放済み・未所有の中で一番高いものを1つだけ検討する（判定は1回だけ）
    if (Array.isArray(o.buildings)) {
      if (!Array.isArray(npc.buildings)) npc.buildings = [];
      var unlockedIds = o.unlockSystem === false ? null : (npc.unlockedBuildings || []);
      var candidates = o.buildings.filter(function (b) {
        return npc.buildings.indexOf(b.id) < 0 && (!unlockedIds || unlockedIds.indexOf(b.id) >= 0);
      }).sort(function (a, b) { return b.cost - a.cost; });
      var target = candidates[0];
      if (target && shouldBuyBuilding(npc.params, npc.stats, target, rand)) {
        npc.stats.g = Math.max(0, npc.stats.g - target.cost);
        npc.buildings.push(target.id);
        notes.push("「" + target.name + "」を建てた！（-" + target.cost.toLocaleString("ja-JP") + "G）");
        notes.push.apply(notes, applyFxTo(npc.stats, target.fx));
        result.bought = target.id;
        if (result.speechKind === "idle") result.speechKind = "buyBuilding";
      }
    }
    var le = luckEvent(npc.stats.luck, rand);
    if (le) {
      result.luckEvent = le;
      notes.push(le.text);
      notes.push.apply(notes, applyFxTo(npc.stats, le.fx));
      if (le.kind === "bad") badEvent = true;
      if (result.speechKind === "idle") result.speechKind = le.kind === "good" ? "luckUp" : "spend";
    }
    // 保険：悪いイベントで保険金が下りる（下りたら切れる）
    if (badEvent) {
      var payout = claimInsurance(npc);
      if (payout > 0) {
        result.insurancePayout = payout;
        notes.push("🛡️ 保険金が下りた！（+" + payout.toLocaleString("ja-JP") + "G／保険はここで終了）");
      }
    }
    if (result.salary > 0 && (result.speechKind === "idle" || result.speechKind === "choice")) {
      result.speechKind = "moneyUp";
    }
    if (result.speechKind === "idle" && space.fx) {
      var fx = space.fx;
      if ((fx.g || 0) >= 300) result.speechKind = "moneyUp";
      else if ((fx.happy || 0) >= 10) result.speechKind = "happyUp";
      else if ((fx.skill || 0) >= 10) result.speechKind = "skillUp";
      else if ((fx.luck || 0) >= 10) result.speechKind = "luckUp";
      else if ((fx.g || 0) < 0 && (fx.happy || 0) > 0) result.speechKind = "spend";
      else if ((fx.g || 0) > 0) result.speechKind = "moneyUp";
      else if ((fx.happy || 0) > 0) result.speechKind = "happyUp";
      else if ((fx.skill || 0) > 0) result.speechKind = "skillUp";
      else if ((fx.luck || 0) > 0) result.speechKind = "luckUp";
      else if ((fx.g || 0) < 0 || (fx.happy || 0) < 0) result.speechKind = "spend";
    }
    return result;
  }

  // ---- 順位 ----
  function rankingRows(participants) {
    var rows = (participants || []).map(function (p, idx) {
      return {
        idx: typeof p.idx === "number" ? p.idx : idx,
        name: p.name || "",
        img: p.img || "",
        isPlayer: !!p.isPlayer,
        position: p.position || 0,
        rolls: p.rolls || 0,
        stats: p.stats || null,
        asset: typeof p.asset === "number" ? p.asset : (p.stats ? p.stats.g : 0),
        goaled: !!p.goaled,
        goalTurn: typeof p.goalTurn === "number" ? p.goalTurn : null,
        buildings: p.buildings || [],
        treasures: p.treasures || [],
        land: p.land || 0,
        stocks: p.stocks || 0,
        insured: !!p.insured
      };
    });
    // 本家人生ゲーム式に「最終資産」が主役。ただし幸福度・スキル・運も人生の成果として加点し、
    // 到着順はボーナスとして効かせる（1着2000/2着1000/3着500/4着以降200、未ゴールは進んだ分だけ加点）
    var goalOrder = rows.filter(function (r) { return r.goaled; })
      .sort(function (a, b) {
        var ga = a.goalTurn === null ? Infinity : a.goalTurn;
        var gb = b.goalTurn === null ? Infinity : b.goalTurn;
        return ga - gb || a.idx - b.idx;
      });
    var bonusByIdx = {};
    goalOrder.forEach(function (r, i) {
      bonusByIdx[r.idx] = [2000, 1000, 500][i] || 200;
      r.arrivalRank = i + 1;
    });
    rows.forEach(function (r) {
      var st = r.stats || {};
      r.arrivalBonus = r.goaled ? (bonusByIdx[r.idx] || 0) : 0;
      r.score = r.asset + (st.happy || 0) * 20 + (st.skill || 0) * 15 + (st.luck || 0) * 15 +
        r.arrivalBonus + (r.goaled ? 0 : r.position * 30);
    });
    rows.sort(function (a, b) {
      if (a.score !== b.score) return b.score - a.score;
      if (a.asset !== b.asset) return b.asset - a.asset;
      return a.idx - b.idx;
    });
    return rows;
  }

  // ---- セリフ（短い一言。説教・予防線なし） ----
  var SPEECH = {
    start: ["いくよー！", "よーし、勝負だ！", "のんびり行こうっと", "どんな人生になるかな", "サイコロの神様、頼むよ", "今日はツイてる気がする", "負けないからね", "わくわくしてきた"],
    good: ["やった！", "いい流れ来てる！", "ふふん、悪くない", "この調子！", "ラッキー！", "人生、悪くないじゃん", "もらった！", "うれしい〜"],
    bad: ["うわぁ……", "まあ、そういう日もある", "くっ、次で取り返す", "人生バグってるなあ", "ええ〜……", "これはひどい", "ドンマイ、私", "次、次！"],
    rest: ["ひとやすみ……", "眠い、寝る", "休憩も大事だよね", "zzz……", "ちょっと休むね", "お昼寝タイム", "動けない〜"],
    again: ["もう1回！", "止まらないよ！", "まだまだ行く！", "連続ターン！", "勢いが止まらない"],
    choice: ["こっちにする！", "決めた、これ！", "直感でいく！", "計算通り……のはず", "悩んだけどこれ！", "えいやっ"],
    buy: ["建てちゃった！", "いい買い物した！", "ここが私の城！", "資産が増えた！", "夢のマイホーム！"],
    goal: ["ゴール！やったー！", "着いた！楽しかった！", "私の人生、悪くなかった！", "ゴールイン！", "やっと着いた〜"],
    overtake: ["抜かした！", "お先に失礼〜", "追いついたよ！", "ここは譲れない"],
    react: ["おお〜", "すごいじゃん", "やるねえ", "負けてられない", "ほほう"],
    chatReply: ["わかる〜", "それな", "ふふ、いいね", "ほんとそれ", "がんばろ〜", "うんうん", "笑った", "たしかに"],
    default: ["ふーん", "なるほどね", "次いこ次", "へえ〜", "まあまあかな", "ぼちぼち行こう"]
  };
  var SPEECH_BOLD = {
    good: ["当然の結果！", "見た？これが実力！"],
    bad: ["は？納得いかない！", "次で倍返しする！"],
    choice: ["迷う理由がない！", "一番強い選択肢でしょ"],
    goal: ["1位は私！文句なし！"],
    overtake: ["どけどけ〜！", "先に行くよ！"]
  };
  var SPEECH_CALM = {
    good: ["想定の範囲内", "順調だね"],
    bad: ["誤差だよ、誤差", "冷静にいこう"],
    choice: ["期待値で選んだ", "無難にこれで"],
    goal: ["到達。計画通り"],
    overtake: ["一歩先へ", "ペース配分通り"]
  };
  // 方言の語尾（キャラDBの「方言」から。代表的なものだけ軽く効かせる）
  var DIALECT_ENDING = [
    [/大阪|関西|京都|近江|和歌山/, ["やん", "やで"]],
    [/博多|北九州|佐賀|長崎|熊本|宮崎/, ["ばい", "たい"]],
    [/広島/, ["じゃけん", "じゃ"]],
    [/出雲|島根/, ["だがん", "だに"]],
    [/金沢|富山/, ["やちゃ", "なが"]],
    [/新潟|長野/, ["だの", "ずら"]],
    [/阿波|伊予|四国/, ["じゃ", "やけん"]],
    [/静岡|岐阜|三重/, ["やん", "やに"]]
  ];
  function dialectEnding(dialect, rand) {
    if (!dialect) return "";
    for (var i = 0; i < DIALECT_ENDING.length; i++) {
      if (DIALECT_ENDING[i][0].test(dialect)) {
        var list = DIALECT_ENDING[i][1];
        return list[Math.floor(rand() * list.length)];
      }
    }
    return "";
  }
  // キャラ固有セリフ：決め台詞（キャラDBの口調・決め台詞）を要所で出し、
  // 一人称・方言・性格パラメータで通常セリフをその子らしく寄せる
  function speechLine(kind, params, rng, char) {
    var rand = typeof rng === "function" ? rng : Math.random;
    var p = params || {};
    var c = char || {};
    // キャラ固有セリフ（npc-speech.js）があればそれを使う
    var own = (typeof window !== "undefined" && window.NPC_SPEECH && c.id) ? window.NPC_SPEECH[c.id] : null;
    if (own && Array.isArray(own[kind]) && own[kind].length) {
      return own[kind][Math.floor(rand() * own[kind].length)];
    }
    // 旧kind名へのフォールバック対応
    var KIND_ALIAS = { moneyUp: "good", happyUp: "good", skillUp: "good", luckUp: "good",
      treasure: "good", moveForward: "good", gambleWin: "good", synergy: "good",
      spend: "bad", moveBack: "bad", gambleLose: "bad", buyBuilding: "buy", idle: "default" };
    if (KIND_ALIAS[kind]) kind = KIND_ALIAS[kind];
    // 決め台詞：開始・良い・ゴール・追い越しでたまに出る
    if (c.catchphrase && (kind === "start" || kind === "good" || kind === "goal" || kind === "overtake")) {
      var catchChance = kind === "start" ? 0.45 : 0.3;
      if (rand() < catchChance) return c.catchphrase;
    }
    var pool = (SPEECH[kind] || SPEECH.default).slice();
    if ((p.aggressiveness || 0) >= 75 && SPEECH_BOLD[kind]) pool = pool.concat(SPEECH_BOLD[kind]);
    if ((p.logic || 0) >= 75 && SPEECH_CALM[kind]) pool = pool.concat(SPEECH_CALM[kind]);
    if ((p.emotion || 0) >= 75 && SPEECH[kind]) pool = pool.concat(SPEECH[kind].slice(0, 2));
    var line = pool[Math.floor(rand() * pool.length)];
    // 一人称を効かせる（「私の城」系と、文頭に一人称を添える形）
    var fp = c.firstPerson || "";
    // 男子キャラに「私」は使わない（一人称未設定なら性格で僕/俺）
    if (c.gender === "male" && (!fp || fp === "私")) {
      fp = (p.aggressiveness || 0) >= 70 ? "俺" : "僕";
    }
    if (fp && fp !== "私") line = line.replace(/私/g, fp);
    if (fp && (kind === "good" || kind === "bad" || kind === "goal") && rand() < 0.25 &&
        line.indexOf(fp) !== 0) {
      line = fp + "、" + line;
    }
    // 方言の語尾（感嘆・断定系の短いセリフにだけ付ける）
    var ending = dialectEnding(c.dialect, rand);
    if (ending && rand() < 0.5 && /[！。]$/.test(line) && line.length <= 14) {
      line = line.replace(/[！。]$/, "") + ending + "！";
    }
    return line;
  }

  // 終了判定："lastOne"=最後の1人を残して終了／"all"=全員ゴールまで
  function shouldFinish(goaledCount, total, rule) {
    if (!total || total < 2) return goaledCount >= (total || 1);
    return rule === "all" ? goaledCount >= total : goaledCount >= total - 1;
  }

  // プレイヤーのサイコロ可否：NPCがゴール済みかどうかは一切関係ない
  function playerCanRoll(state) {
    var st = state || {};
    return !st.finished && st.phase === "player" && !st.busy && !st.playerGoaled;
  }

  var api = {
    NPC_MAX: NPC_MAX,
    NPC_RECOMMENDED: NPC_RECOMMENDED,
    NPC_IMG_BASE: NPC_IMG_BASE,
    NPC_IDS_KEY: NPC_IDS_KEY,
    NPC_FRESH_KEY: NPC_FRESH_KEY,
    NPC_STATE_KEY: NPC_STATE_KEY,
    npcImgUrl: npcImgUrl,
    toggleSelection: toggleSelection,
    canStartNpc: canStartNpc,
    randomSelection: randomSelection,
    clampStats: clampStats,
    applyFxTo: applyFxTo,
    landedPosition: landedPosition,
    fxScore: fxScore,
    chooseChoiceIndex: chooseChoiceIndex,
    shouldBuyBuilding: shouldBuyBuilding,
    BUILDING_UNLOCK_SPACES: BUILDING_UNLOCK_SPACES,
    BUILDING_UNLOCK_HINT: BUILDING_UNLOCK_HINT,
    buildingUnlocksForSpace: buildingUnlocksForSpace,
    unlockBuildingsForSpace: unlockBuildingsForSpace,
    resolveNpcSpace: resolveNpcSpace,
    rankingRows: rankingRows,
    playerCanRoll: playerCanRoll,
    speechLine: speechLine,
    LAND_VALUE: LAND_VALUE,
    SALARY_EVERY: SALARY_EVERY,
    salaryAmount: salaryAmount,
    isSalaryRoll: isSalaryRoll,
    luckThreshold: luckThreshold,
    luckEvent: luckEvent,
    assetValue: assetValue,
    shouldFinish: shouldFinish,
    STOCK_INIT_PRICE: STOCK_INIT_PRICE,
    STOCK_MIN_PRICE: STOCK_MIN_PRICE,
    STOCK_MAX_PRICE: STOCK_MAX_PRICE,
    INSURANCE_PREMIUM: INSURANCE_PREMIUM,
    INSURANCE_PAYOUT: INSURANCE_PAYOUT,
    clampStockPrice: clampStockPrice,
    nextStockPrice: nextStockPrice,
    shockStockPrice: shockStockPrice,
    stockDividend: stockDividend,
    joinInsurance: joinInsurance,
    claimInsurance: claimInsurance,
    npcFinanceAction: npcFinanceAction
  };

  // ---- 選択UI（index.html） ----
  function initNpcSelect(opts) {
    var o = opts || {};
    var roster = o.roster || global.NPC_ROSTER || [];
    var panel = document.getElementById("npcSelectPanel");
    if (!panel || !roster.length) return null;
    var grid = document.getElementById("npcCharGrid");
    var tabsBox = document.getElementById("npcClassTabs");
    var searchInput = document.getElementById("npcSearchInput");
    var tray = document.getElementById("npcTray");
    var countEl = document.getElementById("npcSelectedCount");
    var errorEl = document.getElementById("npcSelectError");
    var profileEl = document.getElementById("npcProfilePreview");
    var startBtn = document.getElementById("npcStartBtn");
    var randomBtn = document.getElementById("npcRandomBtn");
    var clearBtn = document.getElementById("npcClearBtn");
    var soloBtn = document.getElementById("npcSoloBtn");
    var backBtn = document.getElementById("npcBackBtn");
    var byId = {};
    roster.forEach(function (c) { byId[c.id] = c; });

    var selected = [];
    try {
      var saved = JSON.parse(localStorage.getItem(NPC_IDS_KEY) || "[]");
      if (Array.isArray(saved)) selected = saved.filter(function (id) { return byId[id]; }).slice(0, NPC_MAX);
    } catch (e) { selected = []; }
    var activeClass = "all";
    var query = "";

    var classes = [];
    roster.forEach(function (c) { if (classes.indexOf(c.class) < 0) classes.push(c.class); });

    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
      });
    }
    function showProfile(c) {
      if (!profileEl || !c) return;
      profileEl.hidden = false;
      profileEl.innerHTML =
        '<img class="npc-profile-img" src="' + esc(npcImgUrl(c.img)) + '" alt="">' +
        '<div class="npc-profile-body"><strong>' + esc(c.fullName || c.name) + "</strong>" +
        '<span class="npc-profile-meta">' + esc(c.class) + (c.mbti ? " ／ " + esc(c.mbti) : "") + "</span>" +
        '<span class="npc-profile-text">' + esc(c.profile || "") + "</span></div>";
    }
    function renderTabs() {
      if (!tabsBox) return;
      tabsBox.innerHTML = "";
      ["all"].concat(classes).forEach(function (cls) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "npc-class-tab" + (activeClass === cls ? " selected" : "");
        b.textContent = cls === "all" ? "全員" : cls;
        b.setAttribute("aria-pressed", activeClass === cls ? "true" : "false");
        b.addEventListener("click", function () { activeClass = cls; renderTabs(); renderGrid(); });
        tabsBox.appendChild(b);
      });
    }
    function visibleChars() {
      var q = query.trim().toLowerCase();
      return roster.filter(function (c) {
        if (activeClass !== "all" && c.class !== activeClass) return false;
        if (!q) return true;
        return (c.name + " " + (c.fullName || "") + " " + (c.mbti || "")).toLowerCase().indexOf(q) >= 0;
      });
    }
    function renderGrid() {
      if (!grid) return;
      grid.innerHTML = "";
      var list = visibleChars();
      if (!list.length) {
        grid.innerHTML = '<p class="npc-grid-empty">見つからなかった……</p>';
        return;
      }
      list.forEach(function (c) {
        var card = document.createElement("button");
        card.type = "button";
        var isSel = selected.indexOf(c.id) >= 0;
        card.className = "npc-char-card" + (isSel ? " selected" : "");
        card.setAttribute("aria-pressed", isSel ? "true" : "false");
        card.innerHTML =
          '<img class="npc-char-img" loading="lazy" src="' + esc(npcImgUrl(c.img)) + '" alt="">' +
          '<span class="npc-char-name">' + esc(c.name) + "</span>" +
          '<span class="npc-char-class">' + esc(c.class) + "</span>" +
          (isSel ? '<span class="npc-char-check" aria-hidden="true">✓</span>' : "");
        card.addEventListener("click", function () {
          var r = toggleSelection(selected, c.id);
          selected = r.selected;
          if (errorEl) errorEl.textContent = r.error || "";
          showProfile(c);
          renderGrid();
          renderTray();
        });
        grid.appendChild(card);
      });
    }
    function renderTray() {
      if (countEl) {
        countEl.textContent = selected.length + "人選択中（おすすめ" + NPC_RECOMMENDED + "人・最大" + NPC_MAX + "人）";
      }
      if (startBtn) startBtn.disabled = !canStartNpc(selected);
      if (!tray) return;
      tray.innerHTML = "";
      if (!selected.length) {
        tray.innerHTML = '<span class="npc-tray-empty">一緒に遊ぶ子を選んでね</span>';
        return;
      }
      selected.forEach(function (id) {
        var c = byId[id];
        if (!c) return;
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "npc-tray-chip";
        chip.title = c.name + "を外す";
        chip.innerHTML = '<img src="' + esc(npcImgUrl(c.img)) + '" alt=""><span>' + esc(c.name) + "</span><span aria-hidden=\"true\">×</span>";
        chip.addEventListener("click", function () {
          selected = toggleSelection(selected, id).selected;
          if (errorEl) errorEl.textContent = "";
          renderGrid();
          renderTray();
        });
        tray.appendChild(chip);
      });
    }
    if (searchInput) {
      searchInput.addEventListener("input", function () { query = searchInput.value || ""; renderGrid(); });
    }
    if (randomBtn) {
      randomBtn.addEventListener("click", function () {
        selected = randomSelection(roster, NPC_RECOMMENDED);
        if (errorEl) errorEl.textContent = "";
        renderGrid();
        renderTray();
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        selected = [];
        if (errorEl) errorEl.textContent = "";
        renderGrid();
        renderTray();
      });
    }
    if (startBtn) {
      startBtn.addEventListener("click", function () {
        if (!canStartNpc(selected)) {
          if (errorEl) errorEl.textContent = "NPCを1人以上選んでね";
          return;
        }
        try {
          localStorage.setItem(NPC_IDS_KEY, JSON.stringify(selected));
          localStorage.setItem(NPC_FRESH_KEY, "1");
          localStorage.removeItem(NPC_STATE_KEY);
        } catch (e) {}
        if (typeof o.onStart === "function") o.onStart(selected.slice());
      });
    }
    if (soloBtn) {
      soloBtn.addEventListener("click", function () {
        try {
          localStorage.removeItem(NPC_IDS_KEY);
          localStorage.removeItem(NPC_FRESH_KEY);
          localStorage.removeItem(NPC_STATE_KEY);
        } catch (e) {}
        if (typeof o.onSolo === "function") o.onSolo();
      });
    }
    if (backBtn && typeof o.onBack === "function") {
      backBtn.addEventListener("click", function () { o.onBack(); });
    }
    renderTabs();
    renderGrid();
    renderTray();
    return {
      getSelected: function () { return selected.slice(); },
      refresh: function () { renderTabs(); renderGrid(); renderTray(); }
    };
  }
  api.initNpcSelect = initNpcSelect;

  global.NpcSolo = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
