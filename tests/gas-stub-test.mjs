// GAS（Code.gs）を node 上の SpreadsheetApp スタブで動かす往復テスト。
// 実行: node tests/gas-stub-test.mjs
import fs from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";
import assert from "node:assert";

const GAS_PATH = process.env.GAS_PATH ||
  "/home/hatch/workspace/proactivity/dokudami-sugoroku-gas/Code.gs";

// ---------- Spreadsheet スタブ ----------
class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  appendRow(row) { this.rows.push(row.slice()); }
  getLastRow() { return this.rows.length; }
  getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }
  getRange(row, col, numRows = 1, numCols = 1) {
    const self = this;
    return {
      getValues() {
        const out = [];
        for (let r = 0; r < numRows; r++) {
          const src = self.rows[row - 1 + r] || [];
          const line = [];
          for (let c = 0; c < numCols; c++) line.push(src[col - 1 + c] === undefined ? "" : src[col - 1 + c]);
          out.push(line);
        }
        return out;
      },
      setValues(values) {
        for (let r = 0; r < values.length; r++) {
          while (self.rows.length < row + r) self.rows.push([]);
          const target = self.rows[row - 1 + r];
          for (let c = 0; c < values[r].length; c++) target[col - 1 + c] = values[r][c];
        }
      },
      getValue() { return this.getValues()[0][0]; },
      setValue(v) { this.setValues([[v]]); }
    };
  }
}

function makeSpreadsheet() {
  const sheets = new Map();
  return {
    _sheets: sheets,
    getSheetByName(name) { return sheets.get(name) || null; },
    insertSheet(name) { const s = new Sheet(name); sheets.set(name, s); return s; }
  };
}

const ss = makeSpreadsheet();
const sandbox = {
  console,
  SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss },
  Utilities: {
    DigestAlgorithm: { SHA_256: "SHA_256" },
    Charset: { UTF_8: "UTF_8" },
    computeDigest(_algo, str) {
      return Array.from(crypto.createHash("sha256").update(String(str), "utf8").digest());
    },
    base64Encode(bytes) {
      if (Array.isArray(bytes)) return Buffer.from(bytes.map((b) => b & 0xff)).toString("base64");
      return Buffer.from(String(bytes), "utf8").toString("base64");
    }
  },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: {
    MimeType: { JSON: "JSON" },
    createTextOutput(text) { return { __text: text, setMimeType() { return this; } }; }
  }
};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(GAS_PATH, "utf8"), sandbox, { filename: "Code.gs" });

const post = (obj) => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify(obj) } }).__text);
const get = (params) => JSON.parse(sandbox.doGet({ parameter: params }).__text);

let passed = 0;
function ok(cond, label) { assert.ok(cond, label); passed++; console.log("  ✓ " + label); }

// ---------- A. 既存（旧形式）部屋の後方互換 ----------
console.log("A. 旧形式の部屋行でも壊れない");
{
  // 列追加前の rooms シート（8列見出し＋旧 players JSON）を再現
  const rooms = ss.insertSheet("rooms");
  rooms.appendRow(["部屋コード", "モード", "合言葉ハッシュ", "招待トークン", "参加者JSON", "ターン番号", "作成日時", "更新日時"]);
  const players = [
    { name: "旧A", join_code: "OLD001", state: { position: 3 } },
    { name: "旧B", join_code: "OLD002", state: { position: 9 } } // 人生版でゴール済み
  ];
  rooms.appendRow(["LEGACY", "life", "hash", "TOKEN", JSON.stringify(players), 0, new Date(), new Date()]);

  const st = get({ action: "room", code: "LEGACY", join_code: "OLD001" });
  ok(st.ok === true, "旧部屋の状態が取得できる");
  ok(st.settings.goal_rule === "exact" && st.settings.end_rule === "all", "設定なしは exact/all として扱う");
  ok(st.turn_number === 0, "turn_number は 0 から");
  ok(st.game_over === false, "end_rule=all では1人ゴールでも終了しない");
  ok(Array.isArray(st.messages) && st.messages.length === 0, "messages は空配列で返る");

  // Aが動くと、ゴール済みのBは飛ばされてAの番が続く（バグ再現シナリオのサーバー側）
  const mv = post({ action: "room_move", room_code: "LEGACY", join_code: "OLD001", state: { position: 5, rolls: 1 } });
  ok(mv.ok === true, "旧部屋でも move できる");
  ok(mv.turn_number === 1, "move で turn_number が 1 増える");
  ok(mv.turn_index === 0, "ゴール済みの相手は飛ばされ、自分の番が続く");
  const st2 = get({ action: "room", code: "LEGACY", join_code: "OLD001" });
  ok(st2.turn_number === 1 && st2.turn_index === 0, "状態取得でも turn_number / turn_index が一致");
  ok(st2.players[0].state.rolls === 1, "rolls が保存される");
  // 見出しが I〜K 列まで補完されている
  ok(rooms.getLastColumn() >= 11, "rooms シートに見出しが補完される（11列）");
}

// ---------- B. 設定あり部屋（easy / first）＋チャット ----------
console.log("B. goal_rule=easy / end_rule=first の部屋");
let roomB, p1, p2;
{
  const created = post({ action: "create_room", name: "P1", mode: "life", password: "pw", goal_rule: "easy", end_rule: "first" });
  ok(created.ok === true, "部屋が作れる");
  ok(created.settings.goal_rule === "easy" && created.settings.end_rule === "first", "設定が保存される");
  roomB = created.room_code; p1 = created.join_code;

  const joined = post({ action: "join_room", room_code: roomB, name: "P2", password: "pw" });
  ok(joined.ok === true && joined.player_index === 1, "2人目が参加できる");
  p2 = joined.join_code;

  let st = get({ action: "room", code: roomB, join_code: p1 });
  ok(st.settings.goal_rule === "easy" && st.settings.end_rule === "first", "状態取得でも設定が返る");
  ok(st.turn_number === 0 && st.game_over === false, "初期状態が正しい");

  const m1 = post({ action: "room_move", room_code: roomB, join_code: p1, state: { position: 3, rolls: 1 } });
  ok(m1.ok && m1.turn_index === 1 && m1.turn_number === 1 && m1.game_over === false, "P1の手番がP2へ回る");

  const m2 = post({ action: "room_move", room_code: roomB, join_code: p2, state: { position: 9, rolls: 1 } });
  ok(m2.ok && m2.game_over === true, "end_rule=first では先着ゴールで対戦終了");
  ok(m2.turn_index === 1, "終了時はターンを進めない");

  st = get({ action: "room", code: roomB, join_code: p1 });
  ok(st.game_over === true, "状態取得でも game_over が立つ");
  ok(st.players[1].state.goal_turn === 2, "ゴール到達時の turn_number が goal_turn に記録される");

  const m3 = post({ action: "room_move", room_code: roomB, join_code: p1, state: { position: 4, rolls: 2 } });
  ok(m3.ok === false && m3.error === "game_over", "終了後の move は game_over で弾く");

  // チャット
  const c1 = post({ action: "room_chat", room_code: roomB, join_code: p1, body: "こんにちは！" });
  ok(c1.ok === true && c1.message.name === "P1", "チャットが送れる");
  const longBody = "あ".repeat(350);
  const c2 = post({ action: "room_chat", room_code: roomB, join_code: p2, body: longBody });
  ok(c2.ok === true && c2.message.body.length === 300, "本文は300文字で切り詰められる");
  st = get({ action: "room", code: roomB, join_code: p1 });
  ok(st.messages.length === 2, "状態取得に直近メッセージが含まれる");
  ok(st.messages[0].body === "こんにちは！" && st.messages[1].name === "P2", "メッセージの中身が正しい");
  ok(!("join_code" in st.messages[0]) && !("pass_hash" in st), "秘密情報は含まれない");
  const cBad = post({ action: "room_chat", room_code: roomB, join_code: "XXXXXX", body: "なりすまし" });
  ok(cBad.ok === false, "参加者以外はチャットできない");
}

// ---------- C. 既定設定（all）で全員ゴールまで続く ----------
console.log("C. 既定設定の部屋（設定パラメータなし）");
{
  const created = post({ action: "create_room", name: "Q1", mode: "life", password: "pw" });
  ok(created.settings.goal_rule === "exact" && created.settings.end_rule === "all", "設定なしは exact/all");
  const rc = created.room_code, q1 = created.join_code;
  const joined = post({ action: "join_room", room_code: rc, name: "Q2", password: "pw" });
  const q2 = joined.join_code;

  let m = post({ action: "room_move", room_code: rc, join_code: q1, state: { position: 5, rolls: 1 } });
  ok(m.ok && m.turn_index === 1, "Q1→Q2へ");
  m = post({ action: "room_move", room_code: rc, join_code: q2, state: { position: 4, rolls: 1 } });
  ok(m.ok && m.turn_index === 0, "Q2→Q1へ");
  m = post({ action: "room_move", room_code: rc, join_code: q1, state: { position: 9, rolls: 5 } });
  ok(m.ok && m.game_over === false && m.turn_index === 1, "1人ゴールでは終わらず、相手の番になる");
  ok(m.turn_number === 3, "turn_number は単調増加");
  // 手数の巻き戻し防止：小さい rolls を送っても保持される
  m = post({ action: "room_move", room_code: rc, join_code: q2, state: { position: 9, rolls: 1 } });
  ok(m.ok && m.game_over === true, "全員ゴールで対戦終了");
  const st = get({ action: "room", code: rc, join_code: q1 });
  ok(st.players[0].state.goal_turn === 3 && st.players[1].state.goal_turn === 4, "到達順が goal_turn で判定できる");
  ok(st.messages.length === 0, "別の部屋のチャットは混ざらない");
}

console.log(`\nGAS stub tests: ${passed} passed`);
