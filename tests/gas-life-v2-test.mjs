// GAS（Code.gs）人生版 v2 の往復テスト：
// board_size（40/60）の保存とゴール判定、旧部屋（設定なし）のゴール=9 互換、
// stats のクランプと初期値補完、skip の保持。
// 実行: node tests/gas-life-v2-test.mjs
import fs from "node:fs";
import vm from "node:vm";
import crypto from "node:crypto";
import assert from "node:assert";

const GAS_PATH = process.env.GAS_PATH ||
  "/home/hatch/workspace/proactivity/dokudami-sugoroku-gas/Code.gs";

// ---------- Spreadsheet スタブ（gas-stub-test.mjs と同じ） ----------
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

// ---------- A. board_size=60 の部屋：ゴールは 59 ----------
console.log("A. board_size=60 の部屋");
{
  const created = post({ action: "create_room", name: "P1", mode: "life", password: "pw", board_size: 60 });
  ok(created.ok === true && created.settings.board_size === 60, "作成応答に board_size=60 が返る");
  const rc = created.room_code, p1 = created.join_code;
  const joined = post({ action: "join_room", room_code: rc, name: "P2", password: "pw" });
  const p2 = joined.join_code;

  let st = get({ action: "room", code: rc, join_code: p1 });
  ok(st.settings.board_size === 60, "状態取得でも board_size=60 が返る");
  ok(st.players[0].state.stats && st.players[0].state.stats.g === 1000, "新規プレイヤーは初期ステータスで始まる");

  let m = post({ action: "room_move", room_code: rc, join_code: p1, state: { position: 39, rolls: 12 } });
  ok(m.ok && m.game_over === false && m.turn_index === 1, "60マス盤では 39 はゴールではない（手番が相手へ）");
  m = post({ action: "room_move", room_code: rc, join_code: p2, state: { position: 10, rolls: 4 } });
  ok(m.ok && m.turn_index === 0, "P2→P1へ");
  m = post({ action: "room_move", room_code: rc, join_code: p1, state: { position: 59, rolls: 20 } });
  ok(m.ok && m.game_over === false, "59 到達はゴール（ただし all なので対戦は続く）");
  st = get({ action: "room", code: rc, join_code: p1 });
  ok(typeof st.players[0].state.goal_turn === "number", "59到達で goal_turn が記録される");
  m = post({ action: "room_move", room_code: rc, join_code: p2, state: { position: 59, rolls: 21 } });
  ok(m.ok && m.game_over === true, "全員が 59 に着くと対戦終了");
}

// ---------- B. board_size=40 の部屋：ゴールは 39、位置クランプも 39 ----------
console.log("B. board_size=40 の部屋");
{
  const created = post({ action: "create_room", name: "Q1", mode: "life", password: "pw", board_size: 40, end_rule: "first" });
  ok(created.settings.board_size === 40, "board_size=40 が保存される");
  const rc = created.room_code, q1 = created.join_code;
  const m = post({ action: "room_move", room_code: rc, join_code: q1, state: { position: 45, rolls: 9 } });
  ok(m.ok && m.game_over === true, "40マス盤では 39 超過はクランプされ、先着終了になる");
  const st = get({ action: "room", code: rc, join_code: q1 });
  ok(st.players[0].state.position === 39, "保存位置は 39 にクランプされる");
}

// ---------- C. board_size の不正値と stats の扱い ----------
console.log("C. 不正値フォールバックと stats");
{
  const created = post({ action: "create_room", name: "R1", mode: "life", password: "pw", board_size: 45 });
  ok(created.settings.board_size === 40, "board_size=45 のような不正値は 40 に落とす");
  const rc = created.room_code, r1 = created.join_code;

  let m = post({
    action: "room_move", room_code: rc, join_code: r1,
    state: { position: 5, rolls: 1, skip: true, stats: { g: -100, happy: 1500, skill: -5, luck: 42 } }
  });
  ok(m.ok, "stats 付き move が通る");
  let st = get({ action: "room", code: rc, join_code: r1 });
  const s = st.players[0].state;
  ok(s.stats.g === 0 && s.stats.happy === 999 && s.stats.skill === 0 && s.stats.luck === 42,
    "stats がクランプされる（G:0以上、他:0〜999）");
  ok(s.skip === true, "人生版でも skip が保持される");

  // 1人部屋なので続けて打てる。stats 無しで送ると初期値で補完される
  m = post({ action: "room_move", room_code: rc, join_code: r1, state: { position: 6, rolls: 2 } });
  ok(m.ok, "stats 無しの move も通る");
  st = get({ action: "room", code: rc, join_code: r1 });
  const s2 = st.players[0].state;
  ok(s2.stats.g === 1000 && s2.stats.happy === 50 && s2.stats.skill === 10 && s2.stats.luck === 10,
    "stats が無い state は初期値で補完される");
  ok(s2.skip === false, "skip 未指定は false になる");
}

// ---------- D. 旧部屋（設定JSONなし）はゴール 9 のまま ----------
console.log("D. 旧部屋の後方互換（ゴール=9）");
{
  const rooms = ss._sheets.get("rooms") || ss.insertSheet("rooms");
  if (rooms.getLastRow() === 0) {
    rooms.appendRow(["部屋コード", "モード", "合言葉ハッシュ", "招待トークン", "参加者JSON", "ターン番号", "作成日時", "更新日時"]);
  }
  const players = [
    { name: "旧A", join_code: "OLD101", state: { position: 4 } },
    { name: "旧B", join_code: "OLD102", state: { position: 9 } } // 旧盤面でゴール済み
  ];
  rooms.appendRow(["LEGACY2", "life", "hash", "TOKEN", JSON.stringify(players), 0, new Date(), new Date()]);

  const st = get({ action: "room", code: "LEGACY2", join_code: "OLD101" });
  ok(st.ok === true, "旧部屋の状態が取得できる");
  ok(st.settings.board_size === 10, "設定のない部屋は board_size=10（旧盤面）として返る");
  ok(st.game_over === false, "all ルールでは1人ゴールでも終了しない");

  const mv = post({ action: "room_move", room_code: "LEGACY2", join_code: "OLD101", state: { position: 9, rolls: 3 } });
  ok(mv.ok === true && mv.game_over === true, "旧部屋では 9 到達がゴールで、全員ゴールなら終了");
  const st2 = get({ action: "room", code: "LEGACY2", join_code: "OLD101" });
  ok(typeof st2.players[0].state.goal_turn === "number", "旧部屋でも goal_turn が記録される");
}

// ---------- E. 就活版に board_size を送ってもゴールは 22 ----------
console.log("E. 就活版は board_size の影響を受けない");
{
  const created = post({ action: "create_room", name: "J1", mode: "job", password: "pw", board_size: 60, end_rule: "first" });
  const rc = created.room_code, j1 = created.join_code;
  let m = post({ action: "room_move", room_code: rc, join_code: j1, state: { position: 21, rolls: 5 } });
  ok(m.ok && m.game_over === false, "就活版は 21 ではゴールにならない");
  m = post({ action: "room_move", room_code: rc, join_code: j1, state: { position: 22, rolls: 6 } });
  ok(m.ok && m.game_over === true, "就活版のゴールは従来どおり 22");
}

console.log(`\nGAS life v2 tests: ${passed} passed`);
