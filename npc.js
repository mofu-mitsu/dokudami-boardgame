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
  function shouldBuyBuilding(params, stats, building, rng) {
    var rand = typeof rng === "function" ? rng : Math.random;
    var p = params || {};
    var agg = p.aggressiveness || 0, logic = p.logic || 0, emotion = p.emotion || 0;
    if (!building || !stats) return false;
    // 攻撃性が高い子は少し足りなくても踏み切る（不足分は所持金0で頭打ち）
    var threshold = building.cost * (1 - Math.max(0, agg - 60) / 200);
    if (stats.g < threshold) return false;
    // 論理派は手元資金を残したがる（攻撃性が高ければ例外）
    if (logic > 70 && agg < 70 && stats.g - building.cost < 300) return false;
    // 感情派は気分で見送ることがある
    if (emotion > 70 && rand() < 0.25) return false;
    // 全員が毎ターン即買いしないよう、攻撃性に応じた購入確率にする
    if (rand() > 0.25 + agg / 160) return false;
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
  function assetValue(stats, buildings, treasures, land, buildingMap, treasureMap) {
    var total = stats && typeof stats.g === "number" ? stats.g : 0;
    (buildings || []).forEach(function (id) { if (buildingMap && buildingMap[id]) total += buildingMap[id].value; });
    (treasures || []).forEach(function (id) { if (treasureMap && treasureMap[id]) total += treasureMap[id].value; });
    total += (land || 0) * LAND_VALUE;
    return total;
  }

  // ---- NPCのマス解決（app.js の resolveLifeSpace と同じ効果順序） ----
  // npc: {position, stats, skip, treasures:[], buildings:[], params}
  // opts: {last, goalRule, rng, treasureMap, buildings}
  function resolveNpcSpace(npc, space, opts) {
    var o = opts || {};
    var last = o.last;
    var rand = typeof o.rng === "function" ? o.rng : Math.random;
    var notes = [];
    var result = { notes: notes, again: false, goaled: false, choiceLabel: "", diceRoll: null, bought: null, speechKind: "idle", salary: 0, luckEvent: null };
    if (!space) return result;
    if (npc.position >= last) { result.goaled = true; result.speechKind = "goal"; return result; }

    if (isSalaryRoll(npc.rolls || 0)) {
      result.salary = salaryAmount(npc.stats, npc.job);
      notes.push.apply(notes, applyFxTo(npc.stats, { g: result.salary }));
      notes.push("💴 給料日！（" + (npc.job && npc.job.name ? npc.job.name + "の給料 " : "") + "+" + result.salary.toLocaleString("ja-JP") + "G）");
    }
    if (space.fx) notes.push.apply(notes, applyFxTo(npc.stats, space.fx));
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
    }
    if (space.rest) { npc.skip = true; notes.push("次のターンは1回休み"); result.speechKind = "rest"; }
    if (space.choice && space.choice.length) {
      var idx = chooseChoiceIndex(space.choice, npc.params, npc.stats.g, rand);
      var ch = space.choice[idx];
      result.choiceLabel = ch.label || "";
      if (ch.result) notes.push(ch.result);
      notes.push.apply(notes, applyFxTo(npc.stats, ch.fx));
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
    }
    if (space.again) { result.again = true; result.speechKind = "again"; }

    if (npc.position >= last) {
      result.goaled = true;
      result.speechKind = "goal";
      return result;
    }

    // 建物購入：買える中で一番高い未所有の建物を1つだけ検討する
    if (Array.isArray(o.buildings)) {
      if (!Array.isArray(npc.buildings)) npc.buildings = [];
      var candidates = o.buildings.filter(function (b) { return npc.buildings.indexOf(b.id) < 0; })
        .sort(function (a, b) { return b.cost - a.cost; });
      for (var i = 0; i < candidates.length; i++) {
        if (shouldBuyBuilding(npc.params, npc.stats, candidates[i], rand)) {
          var b = candidates[i];
          npc.stats.g = Math.max(0, npc.stats.g - b.cost);
          npc.buildings.push(b.id);
          notes.push("「" + b.name + "」を建てた！（-" + b.cost.toLocaleString("ja-JP") + "G）");
          notes.push.apply(notes, applyFxTo(npc.stats, b.fx));
          result.bought = b.id;
          if (result.speechKind === "idle") result.speechKind = "buyBuilding";
          break;
        }
      }
    }
    var le = luckEvent(npc.stats.luck, rand);
    if (le) {
      result.luckEvent = le;
      notes.push(le.text);
      notes.push.apply(notes, applyFxTo(npc.stats, le.fx));
      if (result.speechKind === "idle") result.speechKind = le.kind === "good" ? "luckUp" : "spend";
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
        land: p.land || 0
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
    shouldFinish: shouldFinish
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
