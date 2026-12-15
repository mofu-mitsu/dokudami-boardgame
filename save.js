// ドクダミすごろく 保存・再開クライアント（フロント側）
//
// job.html / life.html で app.js より先に読み込む。
// 役割：
//  - 名前＋参加コードのユーザー登録（GAS＋Sheets Webアプリ）
//  - 盤面の状態（コマ位置・1回休み）をサーバーへ保存／読み戻し
//  - サーバーに繋がらないときはこの端末（localStorage）だけに保存
//  - app.js からは window.DokudamiSave.onUpdate / .restore だけ使う
//  - 部屋（ルーム）機能： window.DokudamiRoom（このファイルの後半）。
//    部屋を作る／合言葉・招待URLで入る／手番を送る／10秒ポーリングで同期する
//
// サーバーの場所： ?api= で指定できる（例： job.html?api=http://localhost:4567）。
// 未指定なら localStorage の dokudamiApiBase、なければ http://localhost:4567。
(function () {
  "use strict";

  var USER_KEY = "dokudamiUser";
  var API_KEY = "dokudamiApiBase";
  var LOCAL_PREFIX = "dokudamiLocal:";

  function qs() {
    try { return new URLSearchParams(location.search); } catch (e) { return null; }
  }
  var params = qs();
  var apiOverride = params && params.get("api");
  if (apiOverride) {
    try { localStorage.setItem(API_KEY, apiOverride); } catch (e) {}
  }
  var GAS_URL = "https://script.google.com/macros/s/AKfycbwegNfZQgmYDSGrfPovdwkiKR0B0rOscUCxGhd0iKYNI-2u1bCaYm4BAQ9Sqx3h2QwRpA/exec";
  var API_BASE = apiOverride || (function () {
    try { return localStorage.getItem(API_KEY) || GAS_URL; } catch (e) { return GAS_URL; }
  })();
  API_BASE = API_BASE.replace(/\/$/, "");

  var user = null;
  try { user = JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch (e) { user = null; }

  var serverOk = null; // null=未確認 true=繋がる false=繋がらない
  var healthPromise = null;
  var restoreDone = false;
  var pendingSave = null; // {mode, state}
  var lastSavedJson = "";
  var saveTimer = null;
  var statusEl = null;

  function localKey(mode) {
    return LOCAL_PREFIX + mode + ":" + (user ? user.join_code : "guest");
  }
  function saveLocal(mode, state) {
    try { localStorage.setItem(localKey(mode), JSON.stringify({ state: state, savedAt: new Date().toISOString() })); } catch (e) {}
  }
  function loadLocal(mode) {
    try {
      var raw = localStorage.getItem(localKey(mode));
      if (!raw) {
        // ゲスト保存分があれば、登録済みユーザーへ引き継ぐ
        if (user) {
          var guest = localStorage.getItem(LOCAL_PREFIX + mode + ":guest");
          if (guest) return JSON.parse(guest).state;
        }
        return null;
      }
      return JSON.parse(raw).state;
    } catch (e) { return null; }
  }

  function fetchTimeout(url, options, ms) {
    var controller = null;
    var signal = null;
    try {
      controller = new AbortController();
      signal = controller.signal;
      setTimeout(function () { controller.abort(); }, ms || 2500);
    } catch (e) {}
    var opts = options || {};
    if (signal) opts.signal = signal;
    return fetch(url, opts);
  }

  function checkHealth() {
    if (healthPromise) return healthPromise;
    healthPromise = fetchTimeout(API_BASE + "?action=health", {}, 6000)
      .then(function (r) { return r.json(); })
      .then(function (d) { serverOk = !!(d && d.ok); return serverOk; })
      .catch(function () { serverOk = false; return false; });
    return healthPromise;
  }

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text;
    var el = document.getElementById("saveStatus");
    if (el) el.textContent = text;
  }
  function refreshStatus() {
    var who = user ? user.name + "さん（コード: " + user.join_code + "）" : "未登録";
    var where = serverOk === null ? "サーバー確認中……"
      : serverOk ? "保存先：サーバー＋この端末" : "保存先：この端末だけ（サーバーに繋がらないよ）";
    setStatus(who + " ／ " + where);
  }

  function doSave(mode, state) {
    var json = JSON.stringify(state);
    if (json === lastSavedJson && restoreDone) {
      // 同じ内容の連続保存はスキップ（ただし復元前は必ず通す）
      return Promise.resolve(false);
    }
    lastSavedJson = json;
    saveLocal(mode, state);
    if (!user) return Promise.resolve(true);
    return checkHealth().then(function (ok) {
      if (!ok) return true;
      return fetchTimeout(API_BASE, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "save", join_code: user.join_code, mode: mode, state: state })
      }, 8000).then(function (r) { return r.json(); })
        .then(function (d) { return !!(d && d.ok); })
        .catch(function () { return false; });
    });
  }

  function flushPending() {
    if (!pendingSave) return;
    var p = pendingSave;
    pendingSave = null;
    doSave(p.mode, p.state);
  }

  // app.js の updateJob / updateLife から呼ばれる（毎手番）。
  // 復元が終わるまで保存を保留し、読み込んだ続きを 0 で上書きしない。
  function onUpdate(mode, state) {
    pendingSave = { mode: mode, state: state };
    if (!restoreDone) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushPending, 400);
  }

  function load(mode) {
    if (!user) return Promise.resolve(loadLocal(mode));
    return checkHealth().then(function (ok) {
      if (!ok) return loadLocal(mode);
      return fetchTimeout(API_BASE + "?action=load&code=" + encodeURIComponent(user.join_code) + "&mode=" + encodeURIComponent(mode), {}, 8000)
        .then(function (r) { return r.json(); })
        .then(function (d) { return (d && d.ok) ? (d.state || null) : loadLocal(mode); })
        .catch(function () { return loadLocal(mode); });
    });
  }

  // app.js の末尾から呼ばれる。保存済みがあれば apply(state) で盤面へ戻す。
  function restore(mode, apply) {
    return load(mode).then(function (state) {
      restoreDone = true;
      if (state && typeof state.position === "number") {
        // 復元前に溜まった保存（起動時の 0 描画など）は破棄する。
        // apply() が盤面を描き直して onUpdate を呼ぶので、そちらが新しい保存になる。
        pendingSave = null;
        lastSavedJson = "";
        try { apply(state); } catch (e) {}
        setStatus("続きを読み込んだよ（マス " + state.position + " から）");
      } else {
        refreshStatus();
        flushPending();
      }
      return state;
    }).catch(function () {
      restoreDone = true;
      refreshStatus();
      flushPending();
      return null;
    });
  }

  function register(name) {
    name = (name || "").trim();
    if (!name) return Promise.reject(new Error("名前を入れてね"));
    return checkHealth().then(function (ok) {
      if (!ok) throw new Error("サーバーに繋がらないよ。サーバーを起動してから登録してね。");
      return fetchTimeout(API_BASE, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "register", name: name })
      }, 8000);
    }).then(function (r) { return r.json(); }).then(function (created) {
      if (!created || !created.ok) throw new Error("登録できなかったよ");
      // ゲスト時代のローカル保存分を、新しい参加コードへ引き継ぐ
      var modes = ["job", "life"];
      modes.forEach(function (m) {
        var guest = loadLocal(m);
        if (guest) {
          user = created;
          saveLocal(m, guest);
          doSave(m, guest);
        }
      });
      user = created;
      try { localStorage.setItem(USER_KEY, JSON.stringify(created)); } catch (e) {}
      lastSavedJson = "";
      refreshStatus();
      return created;
    });
  }

  function resume(code) {
    code = (code || "").trim().toUpperCase();
    if (!code) return Promise.reject(new Error("参加コードを入れてね"));
    return checkHealth().then(function (ok) {
      if (!ok) throw new Error("サーバーに繋がらないよ。サーバーを起動してから試してね。");
      return fetchTimeout(API_BASE, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "resume", join_code: code })
      }, 8000);
    }).then(function (r) { return r.json(); }).then(function (found) {
      if (!found || !found.ok) throw new Error("その参加コードは見つからなかったよ");
      user = found;
      try { localStorage.setItem(USER_KEY, JSON.stringify(found)); } catch (e) {}
      lastSavedJson = "";
      refreshStatus();
      return found;
    });
  }

  function saveNow(mode, state) {
    if (pendingSave) {
      var p = pendingSave;
      pendingSave = null;
      return doSave(p.mode, p.state).then(function () { setStatus("保存したよ ✓"); refreshStatus(); });
    }
    if (state) return doSave(mode, state).then(function () { refreshStatus(); });
    return Promise.resolve();
  }

  function currentMode() {
    if (document.getElementById("jobBoard")) return "job";
    if (document.getElementById("lifeBoard")) return "life";
    return null;
  }
  function currentState() {
    // app.js 側の盤面は onUpdate 経由で pendingSave に入っている
    return pendingSave ? pendingSave.state : null;
  }

  function bindUI() {
    statusEl = document.getElementById("saveStatus");
    refreshStatus();
    checkHealth().then(refreshStatus);
    var nameInput = document.getElementById("saveName");
    var regBtn = document.getElementById("saveRegisterBtn");
    var codeInput = document.getElementById("saveCode");
    var resumeBtn = document.getElementById("saveResumeBtn");
    var nowBtn = document.getElementById("saveNowBtn");
    if (codeInput && user) codeInput.value = user.join_code;
    if (regBtn) regBtn.addEventListener("click", function () {
      setStatus("登録中……");
      register(nameInput ? nameInput.value : "").then(function (u) {
        if (codeInput) codeInput.value = u.join_code;
        setStatus(u.name + "さん、登録できたよ！参加コードは " + u.join_code + " だよ");
        setTimeout(refreshStatus, 4000);
      }).catch(function (e) { setStatus(e.message || "登録できなかったよ"); });
    });
    if (resumeBtn) resumeBtn.addEventListener("click", function () {
      setStatus("続きを探してるよ……");
      resume(codeInput ? codeInput.value : "").then(function (u) {
        setStatus(u.name + "さん、おかえり！このページを読み込み直すと続きから遊べるよ");
        setTimeout(function () { location.reload(); }, 1200);
      }).catch(function (e) { setStatus(e.message || "続きが見つからなかったよ"); });
    });
    if (nowBtn) nowBtn.addEventListener("click", function () {
      var mode = currentMode();
      var state = currentState();
      if (!mode) { setStatus("このページでは保存できないよ"); return; }
      saveNow(mode, state).catch(function () { setStatus("保存できなかったよ"); });
    });
    // 復元を呼ばずに終わるページ用の保険：3秒後に保留を流す
    setTimeout(function () {
      if (!restoreDone) { restoreDone = true; flushPending(); }
    }, 3000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindUI);
  } else {
    bindUI();
  }

  window.DokudamiSave = {
    onUpdate: onUpdate,
    restore: restore,
    load: load,
    saveNow: saveNow,
    register: register,
    resume: resume,
    getUser: function () { return user; },
    getApiBase: function () { return API_BASE; },
    isServerOk: function () { return serverOk; }
  };
})();

// ドクダミすごろく 部屋（ルーム）クライアント
//
// DokudamiSave と同じ GAS Webアプリに、部屋の作成・参加・同期を足す。
//  - create(name, password, modeOpt, settingsOpt) … 部屋を作り、作成者が player 0 になる（modeOpt は盤面のないタイトルページ用、settingsOpt は {goal_rule, end_rule, board_size}）
//  - join(roomCode, name, {password | inviteToken}) … 合言葉か招待トークンで参加
//  - fetchState() … 部屋の全員の状態を取得（GET ?action=room。turn_number / game_over / settings / messages を含む）
//  - move(state) … 自分の手番の結果を送り、ターンを次へ回す（room_move）。UIは完了を待たない楽観方式で、失敗時は1回だけ裏で再送する
//  - sendChat(body) … 部屋チャットへ送信（room_chat）。楽観表示し、失敗したらその行に印を付ける
//  - startPolling(cb) / stopPolling() … 10秒ごとに fetchState して cb に渡す
//  - 招待URLは ?room=CODE&key=TOKEN 。開くと名前入力モーダルが出て、参加ボタンで入る
// セッション（部屋コード＋自分の参加コード）は localStorage に残し、
// ページを読み直しても同じ部屋に戻れるようにする。
(function () {
  "use strict";

  var ROOM_KEY_PREFIX = "dokudamiRoom:";
  var session = null; // {room_code, join_code, player_index, mode, name?, invite_token?}
  var joinInFlight = {};  // room_code -> 実行中の join Promise（連打で join_room を複数送らない）
  var createInFlight = null; // 実行中の create Promise（連打ガード）
  var room = null;    // 最後に取得した {mode, players, turn_index, you_index}
  var pollTimer = null;
  var extraCb = null;      // startPolling(cb) の cb
  var updateHandler = null; // app.js が setUpdateHandler で登録する描画用コールバック
  var turnSpent = false;   // move 送信直後〜交代確認まで「自分のターン」と扱わない
  var spentBaseTurn = null; // move 送信時点の turn_number（サーバーの通しターン番号）
  var lastSentJson = "";   // 直近に送った（送信中の）state の JSON。二重送信防止用
  var chatLocal = [];      // チャットの楽観表示分 {name, body, at, failed}
  var pendingInvite = null; // {room_code, invite_token}
  var inviteJoinModalShown = false; // 招待モーダル表示済みか（フォールバックの二重表示防止）
  // 招待パラメータはスクリプト読み込み時点で捕捉する。app.js の初期化
  // （syncRoomUrl 等）が先にURLを書き換えても、招待keyを見失わないため。
  var inviteFromUrl = (function () {
    try {
      var p = new URLSearchParams(location.search);
      var r = p.get("room"), k = p.get("key");
      if (r && k) return { room_code: r.trim().toUpperCase(), invite_token: k };
    } catch (e) {}
    return null;
  })();
  var seenChatKeys = {};   // トースト通知済みのチャットキー
  var chatBaselineReady = false;

  function pageMode() {
    if (document.getElementById("jobBoard")) return "job";
    if (document.getElementById("lifeBoard")) return "life";
    return null;
  }
  function apiBase() {
    return window.DokudamiSave ? window.DokudamiSave.getApiBase() : "";
  }
  function fetchTimeout(url, options, ms) {
    var controller = null;
    var signal = null;
    try {
      controller = new AbortController();
      signal = controller.signal;
      setTimeout(function () { controller.abort(); }, ms || 2500);
    } catch (e) {}
    var opts = options || {};
    if (signal) opts.signal = signal;
    return fetch(url, opts);
  }
  function post(obj) {
    return fetchTimeout(apiBase(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(obj)
    }, 8000).then(function (r) { return r.json(); });
  }

  function loadSession(mode) {
    try { return JSON.parse(localStorage.getItem(ROOM_KEY_PREFIX + mode) || "null"); }
    catch (e) { return null; }
  }
  function storeSession() {
    if (!session || !session.mode) return; // モード未確定の間は書かない（確定後に fetchState が保存する）
    try { localStorage.setItem(ROOM_KEY_PREFIX + session.mode, JSON.stringify(session)); } catch (e) {}
  }
  function clearSession() {
    if (session) {
      try { localStorage.removeItem(ROOM_KEY_PREFIX + session.mode); } catch (e) {}
    }
    session = null;
    room = null;
    turnSpent = false;
    spentBaseTurn = null;
    lastSentJson = "";
    chatLocal = [];
    seenChatKeys = {};
    chatBaselineReady = false;
  }

  function setRoomStatus(text) {
    var el = document.getElementById("roomStatus");
    if (el) el.textContent = text;
  }

  function notify(d) {
    if (extraCb) { try { extraCb(d); } catch (e) {} }
    if (updateHandler) { try { updateHandler(d); } catch (e) {} }
  }

  function fetchState() {
    if (!session) return Promise.reject(new Error("部屋に入っていないよ"));
    var url = apiBase() + "?action=room&code=" + encodeURIComponent(session.room_code) +
      "&join_code=" + encodeURIComponent(session.join_code);
    return fetchTimeout(url, {}, 8000)
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.error) || "部屋の状態を取れなかったよ");
        room = d;
        if (!session.mode && d.mode) session.mode = d.mode;
        session.player_index = d.you_index;
        if (d.turn_index !== d.you_index) turnSpent = false;
        // 通しターン番号が自分の move 送信時点より進んでいたら、自分の手番が
        // ひと巡りした（または全員ゴール済みで自分の番に戻った）とみなして
        // turnSpent を解除する。turn_index だけでは、ゴール済みプレイヤーが
        // 飛ばされて自分の番が続くケースを検出できないための対策。
        if (turnSpent && spentBaseTurn !== null &&
            typeof d.turn_number === "number" && d.turn_number > spentBaseTurn) {
          turnSpent = false;
        }
        pruneChatLocal(d);
        notifyIncomingChat(d);
        storeSession();
        renderPanel();
        notify(d);
        return d;
      });
  }

  // 同じ部屋の既存セッション（メモリ内 or localStorage）を探す。
  // あれば join_room を送り直さず同一人物として復帰する（連打・再入室での重複登録防止）。
  // ※サーバー(GAS)側で同名プレイヤーを同一人物と判定する処理は別途GAS変更が必要。
  function findExistingSession(roomCode) {
    if (session && session.room_code === roomCode && session.join_code) return session;
    var found = null;
    ["life", "job"].forEach(function (m) {
      if (found) return;
      var sv = loadSession(m);
      if (sv && sv.room_code === roomCode && sv.join_code) {
        if (!sv.mode) sv.mode = m;
        found = sv;
      }
    });
    return found;
  }

  function create(name, password, modeOpt, settingsOpt) {
    if (createInFlight) return createInFlight;
    name = (name || "").trim();
    if (!name) return Promise.reject(new Error("名前を入れてね"));
    if (!password) return Promise.reject(new Error("合言葉を決めてね"));
    // ゲームページでは盤面からモードが決まる。タイトルページでは modeOpt で選ぶ
    var mode = modeOpt || pageMode();
    if (mode !== "job" && mode !== "life") return Promise.reject(new Error("このページでは部屋を作れないよ"));
    var body = { action: "create_room", name: name, mode: mode, password: password };
    // 部屋の設定（任意）：goal_rule "exact"|"easy"、end_rule "all"|"first"、
    // board_size 40|60（人生版 v2 の盤面マス数。送った場合だけサーバーが保存する）
    if (settingsOpt) {
      if (settingsOpt.goal_rule) body.goal_rule = settingsOpt.goal_rule;
      if (settingsOpt.end_rule) body.end_rule = settingsOpt.end_rule;
      if (settingsOpt.board_size) body.board_size = Number(settingsOpt.board_size) || 40;
    }
    createInFlight = post(body)
      .then(function (d) {
        if (!d || !d.ok) throw new Error("部屋を作れなかったよ");
        session = {
          room_code: d.room_code, join_code: d.join_code,
          player_index: d.player_index, mode: mode, name: name, invite_token: d.invite_token,
          settings: d.settings || null
        };
        storeSession();
        return fetchState().then(function (state) {
          startPolling();
          return state;
        });
      });
    var clearCreate = function () { createInFlight = null; };
    createInFlight.then(clearCreate, clearCreate);
    return createInFlight;
  }

  function join(roomCode, name, opts) {
    opts = opts || {};
    roomCode = (roomCode || "").trim().toUpperCase();
    name = (name || "").trim();
    if (!roomCode) return Promise.reject(new Error("部屋コードを入れてね"));
    if (!name) return Promise.reject(new Error("名前を入れてね"));
    // 連打ガード: 同じ部屋への join が進行中なら同じ Promise を返す
    if (joinInFlight[roomCode]) return joinInFlight[roomCode];
    var promise = joinOnce(roomCode, name, opts);
    joinInFlight[roomCode] = promise;
    var clearJoin = function () { delete joinInFlight[roomCode]; };
    promise.then(clearJoin, clearJoin);
    return promise;
  }

  function joinOnce(roomCode, name, opts) {
    // 既に同じ部屋のセッションがあれば同一人物として復帰し、join_room は送らない
    var existing = findExistingSession(roomCode);
    if (existing) {
      session = existing;
      if (!session.name) session.name = name;
      return fetchState().then(function (state) {
        startPolling();
        return state;
      }).catch(function (e) {
        // セッションが無効（部屋が消えた等）なら破棄して新規参加に切り替える。
        // 通信エラーでは切り替えない（重複登録を避けるため、そのまま失敗させる）
        if (e && /auth|room not found/.test(e.message || "")) {
          clearSession();
          return joinFresh(roomCode, name, opts);
        }
        throw e;
      });
    }
    return joinFresh(roomCode, name, opts);
  }

  function joinFresh(roomCode, name, opts) {
    // モードは参加リクエストには要らない。分からない場合（タイトルページから等）は
    // null のまま参加し、直後の fetchState でサーバーが返す部屋のモードに確定させる
    var mode = opts.mode || pageMode() || null;
    var body = { action: "join_room", room_code: roomCode, name: name };
    if (opts.inviteToken) body.invite_token = opts.inviteToken;
    if (opts.password) body.password = opts.password;
    return post(body).then(function (d) {
      if (!d || !d.ok) {
        throw new Error(d && d.error === "auth" ? "合言葉が違うみたい" :
          d && d.error === "room not found" ? "その部屋は見つからなかったよ" : "部屋に入れなかったよ");
      }
      session = {
        room_code: roomCode, join_code: d.join_code,
        player_index: d.player_index, mode: mode, name: name,
        invite_token: opts.inviteToken || null
      };
      storeSession();
      return fetchState().then(function (state) {
        startPolling();
        return state;
      });
    });
  }

  // 自分の手番の結果を送る。サーバー側でターンが次へ進む。
  // UI 側はこの完了を待たずに進んでよい（楽観的UI）。送信は裏で確実に届ける：
  //  - 同じ state の二重送信はしない（モーダルを閉じる経路が複数あるため）
  //  - 通信失敗時は2秒後に1回だけ再送する
  //  - not_your_turn / game_over のようなサーバー判断のエラーは再送しない
  function move(state) {
    if (!session) return Promise.reject(new Error("部屋に入っていないよ"));
    var json = JSON.stringify(state);
    if (json === lastSentJson) return Promise.resolve(room || { ok: true, duplicate: true });
    lastSentJson = json;
    turnSpent = true;
    spentBaseTurn = (room && typeof room.turn_number === "number") ? room.turn_number : null;
    var payload = {
      action: "room_move", room_code: session.room_code,
      join_code: session.join_code, state: state
    };
    var retriesLeft = 1;
    var terminal = false; // サーバー判断のエラー（再送しても無駄）
    function waitRetry() {
      retriesLeft--;
      return new Promise(function (resolve) { setTimeout(resolve, 2000); })
        .then(attempt);
    }
    function attempt() {
      return post(payload).then(function (d) {
        if (!d || !d.ok) {
          var err = (d && d.error) || "";
          if (err === "not_your_turn" || err === "game_over" || err === "auth") terminal = true;
          if (!terminal && retriesLeft > 0) return waitRetry();
          lastSentJson = "";
          turnSpent = false;
          throw new Error(err === "not_your_turn" ? "まだ自分のターンじゃないよ" : "手番を送れなかったよ");
        }
        return fetchState().catch(function () { return d; });
      }).catch(function (e) {
        if (!terminal && retriesLeft > 0) return waitRetry();
        lastSentJson = "";
        turnSpent = false;
        throw e;
      });
    }
    return attempt();
  }

  function isActive() { return !!session; }
  function isMyTurn() {
    return !!(session && room && !turnSpent && room.turn_index === room.you_index);
  }
  function getView() {
    if (!session) return null;
    return {
      active: true,
      mode: session.mode,
      room_code: session.room_code,
      players: room ? room.players : [],
      turn_index: room ? room.turn_index : 0,
      you_index: room ? room.you_index : session.player_index,
      turn_number: room && typeof room.turn_number === "number" ? room.turn_number : 0,
      game_over: !!(room && room.game_over),
      settings: (room && room.settings) || session.settings ||
        { goal_rule: "exact", end_rule: "all" },
      messages: room && room.messages ? room.messages : []
    };
  }

  // ==== 部屋チャット ====
  // 送信は楽観表示（chatLocal）し、サーバー分は room.messages（ポーリングで取得）を使う。
  // 描画は必ず textContent 経由（XSS対策）。

  function myName() {
    if (room && room.players && room.players[room.you_index]) {
      return room.players[room.you_index].name || "";
    }
    var u = window.DokudamiSave && window.DokudamiSave.getUser();
    return (u && u.name) || "";
  }

  // サーバー側に届いた楽観分は捨てる（同じ名前・本文で時刻が近いものを同一視）
  function pruneChatLocal(d) {
    if (!chatLocal.length) return;
    var server = (d && d.messages) || [];
    chatLocal = chatLocal.filter(function (c) {
      if (c.failed) return true; // 失敗分は残してユーザーに見せる
      return !server.some(function (m) {
        return m.name === c.name && m.body === c.body && Math.abs((m.at || 0) - c.at) < 300000;
      });
    });
  }

  function sendChat(body) {
    body = (body || "").trim().slice(0, 300);
    if (!session) return Promise.reject(new Error("部屋に入っていないよ"));
    if (!body) return Promise.reject(new Error("メッセージを入れてね"));
    var entry = { name: myName(), body: body, at: Date.now(), failed: false };
    chatLocal.push(entry);
    renderChat();
    return post({
      action: "room_chat", room_code: session.room_code,
      join_code: session.join_code, body: body
    }).then(function (d) {
      if (!d || !d.ok) throw new Error("送信できなかったよ");
      // サーバーの一覧に載るまでは楽観分を残し、ポーリングで prune する
      return fetchState().catch(function () { return d; });
    }).catch(function (e) {
      entry.failed = true;
      renderChat();
      throw e;
    });
  }

  function chatMsgKey(m) {
    return (m && m.name ? m.name : "") + "|" + (m && m.at ? m.at : "") + "|" + (m && m.body ? m.body : "");
  }

  function showChatToast(m, senderIdx) {
    if (typeof document === "undefined" || !document.body) return;
    var wrap = document.getElementById("chatToastContainer");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "chatToastContainer";
      wrap.className = "chat-toast-container";
      wrap.setAttribute("aria-live", "polite");
      document.body.appendChild(wrap);
    }
    // トーストは1つだけ（最新に切り替え）。ガイド表示中は上書きしない
    if (wrap.dataset && wrap.dataset.guideUntil && Date.now() < Number(wrap.dataset.guideUntil)) return;
    while (wrap.children && wrap.children.length) {
      wrap.removeChild(wrap.firstChild);
    }
    var toast = document.createElement("div");
    toast.className = "chat-toast";
    var head = document.createElement("div");
    head.className = "chat-toast-head";
    var who = document.createElement("span");
    var icon = senderIdx >= 0 ? PIECE_ICONS[senderIdx % PIECE_ICONS.length] + " " : "💬 ";
    who.textContent = icon + (m.name || "メンバー");
    var closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "chat-toast-close";
    closeBtn.setAttribute("aria-label", "閉じる");
    closeBtn.textContent = "×";
    head.appendChild(who);
    head.appendChild(closeBtn);
    var body = document.createElement("div");
    body.className = "chat-toast-body";
    body.textContent = m.body || "";
    toast.appendChild(head);
    toast.appendChild(body);
    wrap.appendChild(toast);

    var removed = false;
    function dismiss() {
      if (removed) return;
      removed = true;
      toast.classList.add("leaving");
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 220);
    }
    closeBtn.addEventListener("click", dismiss);
    setTimeout(dismiss, 5500);
  }

  function notifyIncomingChat(d) {
    var msgs = (d && d.messages) || [];
    var mine = myName();
    var players = (d && d.players) || [];
    if (!chatBaselineReady) {
      msgs.forEach(function (m) { seenChatKeys[chatMsgKey(m)] = true; });
      chatBaselineReady = true;
      return;
    }
    var latest = null;
    msgs.forEach(function (m) {
      var key = chatMsgKey(m);
      if (seenChatKeys[key]) return;
      seenChatKeys[key] = true;
      if (mine && m.name === mine) return;
      latest = m; // 複数同時新着は最新1件だけ通知
    });
    if (latest) {
      var senderIdx = players.findIndex(function (p) { return p && p.name === latest.name; });
      showChatToast(latest, senderIdx);
    }
  }

  function renderChat() {
    var log = document.getElementById("chatLog");
    if (!log) return;
    log.innerHTML = "";
    var server = (room && room.messages) || [];
    var mine = myName();
    var items = server.map(function (m) {
      return { name: m.name, body: m.body, at: m.at, mine: !!mine && m.name === mine, failed: false };
    });
    chatLocal.forEach(function (c) {
      items.push({ name: c.name, body: c.body, at: c.at, mine: true, failed: c.failed, pending: !c.failed });
    });
    items.slice(-100).forEach(function (m) {
      var row = document.createElement("div");
      row.className = "chat-row" + (m.mine ? " mine" : "");
      var head = document.createElement("span");
      head.className = "chat-name";
      var time = "";
      if (m.at) {
        var dt = new Date(m.at);
        time = " " + ("0" + dt.getHours()).slice(-2) + ":" + ("0" + dt.getMinutes()).slice(-2);
      }
      head.textContent = (m.name || "名無し") + time;
      var text = document.createElement("span");
      text.className = "chat-body";
      text.textContent = m.body || "";
      row.appendChild(head);
      row.appendChild(text);
      if (m.failed) {
        var fail = document.createElement("span");
        fail.className = "chat-fail";
        fail.textContent = "（送信できなかったよ）";
        row.appendChild(fail);
      }
      log.appendChild(row);
    });
    log.scrollTop = log.scrollHeight;
  }
  function getSession(mode) { return loadSession(mode); }

  // 招待URL（部屋コード＋招待トークン）。送った相手は合言葉なしで入れる。
  function buildInviteUrl(roomCode, token) {
    return location.origin + location.pathname +
      "?room=" + encodeURIComponent(roomCode) + "&key=" + encodeURIComponent(token);
  }
  function inviteUrl() {
    if (!session || !session.invite_token) return "";
    return buildInviteUrl(session.room_code, session.invite_token);
  }

  function startPolling(cb, intervalMs) {
    if (typeof cb === "function") extraCb = cb;
    stopPolling();
    if (!session) return;
    pollTimer = setInterval(function () {
      fetchState().catch(function () {});
    }, intervalMs || 10000);
  }
  function stopPolling() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  }

  function leave() {
    stopPolling();
    clearSession();
    renderPanel();
    setRoomStatus("部屋を出たよ");
  }

  function setUpdateHandler(fn) {
    updateHandler = fn;
    if (room) { try { fn(room); } catch (e) {} }
  }

  // ==== 部屋カードのUI ====

  var PIECE_ICONS = ["🐱", "🐶", "🐰", "🦊", "🐻", "🐼"];

  function renderPanel() {
    var card = document.getElementById("roomCard");
    if (card && pageMode()) card.hidden = !session;
    var panel = document.getElementById("roomPanel");
    if (!panel) return;
    if (!session) { panel.hidden = true; return; }
    panel.hidden = false;
    var codeEl = document.getElementById("roomCodeText");
    if (codeEl) codeEl.textContent = session.room_code;
    var countEl = document.getElementById("roomCountText");
    if (countEl) countEl.textContent = room ? String(room.players.length) : "-";
    var urlEl = document.getElementById("roomInviteUrl");
    if (urlEl) urlEl.value = inviteUrl();
    var list = document.getElementById("roomPlayers");
    if (list && room) {
      list.innerHTML = "";
      room.players.forEach(function (p, i) {
        var li = document.createElement("li");
        if (i === room.turn_index) li.className = "turn";
        var left = document.createElement("span");
        left.textContent = PIECE_ICONS[i % PIECE_ICONS.length] + " " + (i === room.you_index ? "⭐ " : "") + (p.name || ("プレイヤー" + (i + 1))) +
          (i === room.turn_index ? "（ターン中）" : "");
        var right = document.createElement("span");
        right.className = "rp-pos";
        var posText = "マス " + ((p.state && typeof p.state.position === "number") ? p.state.position : 0);
        // 人生版 v2 では各プレイヤーのステータスも小さく添える
        var pst = p.state && p.state.stats;
        if (room.mode === "life" && pst && typeof pst === "object") {
          posText += " 💰" + (pst.g || 0) + " ❤" + (pst.happy || 0) + " ⭐" + (pst.skill || 0) + " 🍀" + (pst.luck || 0);
        }
        right.textContent = posText;
        li.appendChild(left);
        li.appendChild(right);
        list.appendChild(li);
      });
    }
    var turnEl = document.getElementById("roomTurnText");
    if (turnEl && room) {
      var isMineNow = !room.game_over && room.turn_index === room.you_index;
      if (turnEl.classList && turnEl.classList.toggle) {
        turnEl.classList.toggle("turn-mine", isMineNow);
        turnEl.classList.toggle("turn-other", !room.game_over && !isMineNow);
      }
      if (room.game_over) {
        turnEl.textContent = "🏁 対戦は終了しました！";
      } else if (isMineNow) {
        turnEl.textContent = "🎲 あなたのターンです！";
      } else {
        var cur = room.players[room.turn_index];
        turnEl.textContent = (cur ? PIECE_ICONS[room.turn_index % PIECE_ICONS.length] + " " : "") + (cur ? cur.name : "相手") + "さんのターンです";
      }
    }
    var settingsEl = document.getElementById("roomSettingsText");
    if (settingsEl) {
      var st = (room && room.settings) || session.settings || null;
      var boardText = "";
      if (room && room.mode === "life") {
        var bs = st && st.board_size;
        boardText = " ／ 盤面 " + (bs === 60 ? "60マス" : bs === 40 ? "40マス" : "旧盤面（10マス）");
      }
      if (st) {
        settingsEl.textContent = "設定：ゴールは " +
          (st.goal_rule === "easy" ? "行き過ぎてもOK" : "ぴったり止まる") +
          " ／ 終了は " + (st.end_rule === "first" ? "先着で終了" : "全員ゴールまで") + boardText;
      } else {
        settingsEl.textContent = "設定：ゴールは ぴったり止まる ／ 終了は 全員ゴールまで" + boardText;
      }
    }
    renderChat();
  }

  // 入室/作成ボタンの連打防止: 処理が終わるまでボタンを disabled にする
  function withBusyButtons(btns, promise) {
    var list = btns.filter(function (b) { return !!b; });
    list.forEach(function (b) { b.disabled = true; });
    var done = function () { list.forEach(function (b) { b.disabled = false; }); };
    promise.then(done, done);
    return promise;
  }

  // 招待URL参加モーダル: 登録済みでも必ず名前を確認してから参加する
  // （勝手に自動参加して「もう始まってる」画面にならないように）。
  // initialName は保存済みの名前（プリフィル用、変更可）。
  function showInviteJoinModal(invite, onSuccess, initialName) {
    inviteJoinModalShown = true;
    var modal = document.getElementById("inviteJoinModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "inviteJoinModal";
      modal.className = "modal-backdrop invite-join-backdrop";
      modal.innerHTML =
        '<div class="roulette-modal invite-join-modal" role="dialog" aria-modal="true" aria-labelledby="inviteJoinTitle">' +
        '<button class="modal-close" type="button" id="inviteJoinClose" aria-label="閉じる">×</button>' +
        '<p class="eyebrow">ROOM INVITE</p>' +
        '<h2 id="inviteJoinTitle">🎲 部屋に招待されてるよ</h2>' +
        '<p>名前を入れて「参加する」を押すだけで入れるよ（合言葉はいらないよ）</p>' +
        '<label class="invite-join-label" for="inviteJoinName">あなたの名前</label>' +
        '<input class="invite-join-input" id="inviteJoinName" type="text" maxlength="20" placeholder="名前を入れてね" autocomplete="nickname">' +
        '<p class="invite-join-error" id="inviteJoinError" hidden></p>' +
        '<button class="primary-button" type="button" id="inviteJoinBtn">参加する</button>' +
        "</div>";
      document.body.appendChild(modal);
    }
    var input = document.getElementById("inviteJoinName");
    var btn = document.getElementById("inviteJoinBtn");
    var err = document.getElementById("inviteJoinError");
    var closeBtn = document.getElementById("inviteJoinClose");
    // 保存済みの名前をプリフィルする（毎回入れ直す。変更して参加も可）
    var prefill = (initialName || "").trim();
    if (!prefill) {
      try { prefill = (localStorage.getItem("dokudamiPlayerName") || "").trim(); } catch (e) {}
    }
    if (!prefill) {
      var roomNameEl = document.getElementById("roomName");
      if (roomNameEl && roomNameEl.value) prefill = roomNameEl.value.trim();
    }
    if (!prefill) {
      var su = window.DokudamiSave && window.DokudamiSave.getUser();
      if (su && su.name) prefill = su.name;
    }
    input.value = prefill;
    err.hidden = true;
    btn.disabled = false;
    btn.textContent = "参加する";
    modal.hidden = false;
    function close() { if (!btn.disabled) modal.hidden = true; }
    closeBtn.onclick = close;
    modal.onclick = function (e) { if (e.target === modal) close(); };
    function submit() {
      if (btn.disabled) return;
      var name = (input.value || "").trim();
      if (!name) {
        err.textContent = "名前を入れてね。名前がないと参加できないよ";
        err.hidden = false;
        if (input.focus) input.focus();
        return;
      }
      err.hidden = true;
      btn.disabled = true;
      btn.textContent = "参加中……";
      join(invite.room_code, name, { inviteToken: invite.invite_token })
        .then(function (state) {
          try { localStorage.setItem("dokudamiPlayerName", name); } catch (e) {}
          var roomName = document.getElementById("roomName");
          if (roomName) roomName.value = name;
          modal.hidden = true;
          btn.disabled = false;
          btn.textContent = "参加する";
          if (onSuccess) onSuccess(state);
        })
        .catch(function (e) {
          btn.disabled = false;
          btn.textContent = "参加する";
          err.textContent = (e && e.message) || "招待で入れなかったよ。もう一度試してね";
          err.hidden = false;
        });
    }
    btn.onclick = submit;
    input.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } };
    if (input.focus) input.focus();
  }

  // 退出確認モーダル: 誤タップで部屋を出てしまわないように
  function showLeaveConfirmModal() {
    var modal = document.getElementById("roomLeaveConfirmModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "roomLeaveConfirmModal";
      modal.className = "modal-backdrop room-leave-backdrop";
      modal.innerHTML =
        '<div class="roulette-modal room-leave-modal" role="dialog" aria-modal="true" aria-labelledby="roomLeaveTitle">' +
        '<button class="modal-close" type="button" id="roomLeaveClose" aria-label="閉じる">×</button>' +
        '<p class="eyebrow">LEAVE ROOM</p>' +
        '<h2 id="roomLeaveTitle">部屋を出る？</h2>' +
        '<p>出るとこの部屋の対戦には戻れないよ（招待URLや合言葉があれば入り直せるけど、コマは最初からになるかも）</p>' +
        '<button class="primary-button" type="button" id="roomLeaveYesBtn">部屋を出る</button>' +
        '<button class="ghost-button" type="button" id="roomLeaveNoBtn">やめる</button>' +
        "</div>";
      document.body.appendChild(modal);
    }
    modal.hidden = false;
    function close() { modal.hidden = true; }
    document.getElementById("roomLeaveClose").onclick = close;
    document.getElementById("roomLeaveNoBtn").onclick = close;
    modal.onclick = function (e) { if (e.target === modal) close(); };
    document.getElementById("roomLeaveYesBtn").onclick = function () {
      close();
      leave();
    };
  }
  function bindLeaveButton() {
    var leaveBtn = document.getElementById("roomLeaveBtn");
    if (leaveBtn && !leaveBtn.dataset.leaveBound) {
      leaveBtn.dataset.leaveBound = "1";
      leaveBtn.addEventListener("click", function () { showLeaveConfirmModal(); });
    }
  }

  function bindRoomUI() {
    var mode = pageMode();
    if (!mode || !document.getElementById("roomCard")) return;
    var nameInput = document.getElementById("roomName");
    var passInput = document.getElementById("roomPassword");
    var createBtn = document.getElementById("roomCreateBtn");
    var codeInput = document.getElementById("roomCode");
    var joinPassInput = document.getElementById("roomJoinPassword");
    var joinBtn = document.getElementById("roomJoinBtn");
    var copyBtn = document.getElementById("roomCopyBtn");
    var leaveBtn = document.getElementById("roomLeaveBtn");

    var savedUser = window.DokudamiSave && window.DokudamiSave.getUser();

    if (createBtn) createBtn.addEventListener("click", function () {
      if (createBtn.disabled) return;
      setRoomStatus("部屋を作ってるよ……");
      withBusyButtons([createBtn, joinBtn],
        create(nameInput ? nameInput.value : "", passInput ? passInput.value : ""))
        .then(function () {
          setRoomStatus("部屋ができたよ！部屋コードと招待URLを一緒に遊ぶ人に送ってね");
          renderPanel();
        })
        .catch(function (e) { setRoomStatus(e.message || "部屋を作れなかったよ"); });
    });
    if (joinBtn) joinBtn.addEventListener("click", function () {
      if (joinBtn.disabled) return;
      var code = codeInput ? codeInput.value : "";
      var pw = joinPassInput ? joinPassInput.value : "";
      var opts = {};
      if (pw) opts.password = pw;
      else if (pendingInvite && pendingInvite.room_code === (code || "").trim().toUpperCase()) {
        opts.inviteToken = pendingInvite.invite_token;
      }
      setRoomStatus("部屋を探してるよ……");
      withBusyButtons([joinBtn, createBtn],
        join(code, nameInput ? nameInput.value : "", opts))
        .then(function () {
          setRoomStatus("部屋に入れたよ！");
          renderPanel();
        })
        .catch(function (e) { setRoomStatus(e.message || "部屋に入れなかったよ"); });
    });
    if (copyBtn) copyBtn.addEventListener("click", function () {
      var urlEl = document.getElementById("roomInviteUrl");
      if (!urlEl || !urlEl.value) { setRoomStatus("招待URLは部屋を作った人の画面にだけ出るよ"); return; }
      try { urlEl.select(); } catch (e) {}
      var done = function () { setRoomStatus("招待URLをコピーしたよ"); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(urlEl.value).then(done).catch(function () {
          try { document.execCommand("copy"); } catch (e) {}
          done();
        });
      } else {
        try { document.execCommand("copy"); } catch (e) {}
        done();
      }
    });
    bindLeaveButton();

    var chatInput = document.getElementById("chatInput");
    var chatSendBtn = document.getElementById("chatSendBtn");
    function doSendChat() {
      if (!chatInput) return;
      var body = chatInput.value;
      if (!body.trim()) return;
      chatInput.value = "";
      sendChat(body).catch(function () { /* 失敗表示は renderChat 側で出す */ });
    }
    if (chatSendBtn) chatSendBtn.addEventListener("click", doSendChat);
    if (chatInput) chatInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); doSendChat(); }
    });

    // 招待URL（?room=CODE&key=TOKEN）を開いたら参加フローに入る。
    // パラメータは読み込み時点で捕捉済み（URLが書き換わっていても見失わない）。
    var saved = loadSession(mode);
    if (inviteFromUrl && !(saved && saved.room_code === inviteFromUrl.room_code)) {
      pendingInvite = inviteFromUrl;
      if (codeInput) codeInput.value = pendingInvite.room_code;
      // 登録済みでも自動参加はしない。名前入力モーダルを必ず出し、
      // 「参加する」を押してから入室する（名前は保存値でプリフィル）。
      // ※同じ部屋のセッションがある場合は上の条件で除外され、モーダルなしで復帰する。
      showInviteJoinModal(pendingInvite, function () {
        var card = document.getElementById("roomCard");
        if (card) card.hidden = false;
        setRoomStatus("招待から部屋に入ったよ！");
        renderPanel();
      }, savedUser && savedUser.name);
      return;
    }

    // 前回の部屋が残っていれば復帰する
    if (saved) {
      session = saved;
      fetchState()
        .then(function () { startPolling(); renderPanel(); })
        .catch(function (e) {
          if (e && /auth|room not found/.test(e.message || "")) {
            clearSession();
            renderPanel();
          }
        });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindRoomUI);
  } else {
    bindRoomUI();
  }

  // ==== タイトルページ（index.html）の部屋カード ====
  // 盤面のないページ用。モードを選んで部屋を作る／入ると、セッションを
  // localStorage に保存したうえで、そのモードのゲームページへ移動する。
  // 移動先のゲームページは既存のセッション復帰処理でそのまま部屋に入る。
  function gamePageFor(mode) { return mode === "job" ? "job.html" : "life.html"; }

  function bindTitleRoomUI() {
    if (pageMode()) return; // ゲームページでは bindRoomUI が担当
    if (!document.getElementById("roomCard")) return;
    var nameInput = document.getElementById("roomName");
    var passInput = document.getElementById("roomPassword");
    var createBtn = document.getElementById("roomCreateBtn");
    var codeInput = document.getElementById("roomCode");
    var joinPassInput = document.getElementById("roomJoinPassword");
    var joinBtn = document.getElementById("roomJoinBtn");
    var savedUser = window.DokudamiSave && window.DokudamiSave.getUser();
    bindLeaveButton();

    var pageDefaultMode = (document.body && document.body.getAttribute("data-page-mode")) || "life";
    var selMode = (pageDefaultMode === "job" || pageDefaultMode === "life") ? pageDefaultMode : "life";
    if (nameInput && !nameInput.value && savedUser && savedUser.name) {
      nameInput.value = savedUser.name;
    }
    // 設定トグル（.room-goal-btn / .room-end-btn）も .room-mode-btn を共用するため、
    // モード切替ボタンは data-mode を持つものだけに絞る
    var modeBtns = document.querySelectorAll(".room-mode-btn[data-mode]");
    function paintMode() {
      modeBtns.forEach(function (b) {
        var on = b.getAttribute("data-mode") === selMode;
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.classList.toggle("selected", on);
      });
    }
    modeBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        selMode = b.getAttribute("data-mode") || pageDefaultMode;
        paintMode();
      });
    });
    paintMode();

    // 部屋の設定トグル（ゴール方式・終了方式・盤面の長さ）。ボタンが無いページでは既定値のまま。
    var selGoal = "easy";
    var selEnd = "all";
    var selBoard = 40; // 人生版 v2 の盤面マス数（40/60）
    function bindRuleBtns(selector, attr, apply) {
      var btns = document.querySelectorAll(selector);
      function paint() {
        btns.forEach(function (b) {
          var on = b.getAttribute(attr) === apply.get();
          b.setAttribute("aria-pressed", on ? "true" : "false");
          b.classList.toggle("selected", on);
        });
      }
      btns.forEach(function (b) {
        b.addEventListener("click", function () {
          apply.set(b.getAttribute(attr));
          paint();
        });
      });
      paint();
    }
    bindRuleBtns(".room-goal-btn", "data-goal", {
      get: function () { return selGoal; },
      set: function (v) { if (v === "easy" || v === "exact") selGoal = v; }
    });
    bindRuleBtns(".room-end-btn", "data-end", {
      get: function () { return selEnd; },
      set: function (v) { if (v === "first" || v === "all") selEnd = v; }
    });
    bindRuleBtns(".room-board-btn", "data-board", {
      get: function () { return String(selBoard); },
      set: function (v) { var n = Number(v); if (n === 40 || n === 60) selBoard = n; }
    });

    function goRoom(state) {
      var m = (state && state.mode) || selMode;
      location.href = gamePageFor(m);
    }

    if (createBtn) createBtn.addEventListener("click", function () {
      if (createBtn.disabled) return;
      setRoomStatus("部屋を作ってるよ……");
      withBusyButtons([createBtn, joinBtn],
        create(nameInput ? nameInput.value : "", passInput ? passInput.value : "", selMode,
          { goal_rule: selGoal, end_rule: selEnd, board_size: selBoard }))
        .then(function (state) {
          setRoomStatus("部屋ができたよ！ゲームページへ移動するね");
          goRoom(state);
        })
        .catch(function (e) { setRoomStatus(e.message || "部屋を作れなかったよ"); });
    });
    if (joinBtn) joinBtn.addEventListener("click", function () {
      if (joinBtn.disabled) return;
      var code = codeInput ? codeInput.value : "";
      var pw = joinPassInput ? joinPassInput.value : "";
      var opts = {};
      if (pw) opts.password = pw;
      else if (pendingInvite && pendingInvite.room_code === (code || "").trim().toUpperCase()) {
        opts.inviteToken = pendingInvite.invite_token;
      }
      // モードは opts に入れない。参加後の状態取得でサーバーが部屋のモードを返すので、
      // 選んだモードと部屋の実モードが食い違っても正しいページへ移動できる
      setRoomStatus("部屋を探してるよ……");
      withBusyButtons([joinBtn, createBtn],
        join(code, nameInput ? nameInput.value : "", opts))
        .then(function (state) {
          setRoomStatus("部屋に入れたよ！ゲームページへ移動するね");
          goRoom(state);
        })
        .catch(function (e) { setRoomStatus(e.message || "部屋に入れなかったよ"); });
    });

    // 招待URL（?room=CODE&key=TOKEN）でタイトルページを開いた場合。
    // 部屋のモードは参加してみるまで分からない（join_room はモードを返さない）が、
    // 参加直後の状態取得（GET room）でサーバーが教えてくれるので、
    // そのモードのゲームページへそのまま案内できる。
    if (inviteFromUrl) {
      pendingInvite = inviteFromUrl;
      if (codeInput) codeInput.value = pendingInvite.room_code;
      // 参加済みの部屋なら、保存先キーからモードが分かるのでそのまま移動する
      var joinedMode = null;
      ["life", "job"].forEach(function (m) {
        var sv = loadSession(m);
        if (sv && sv.room_code === pendingInvite.room_code) joinedMode = m;
      });
      if (joinedMode) {
        setRoomStatus("参加済みの部屋だよ。ゲームページへ移動するね");
        location.href = gamePageFor(joinedMode);
        return;
      }
      // 登録済みでも自動参加はしない。名前入力モーダルを必ず出し、
      // 「参加する」を押してから入室→ゲームページへ（名前は保存値でプリフィル）。
      // ※参加済みの部屋は上で joinedMode としてモーダルなしで移動する。
      showInviteJoinModal(pendingInvite, function (state) {
        setRoomStatus("部屋に入れたよ！ゲームページへ移動するね");
        goRoom(state);
      }, savedUser && savedUser.name);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindTitleRoomUI);
  } else {
    bindTitleRoomUI();
  }

  // 招待モーダルの安全網: bindRoomUI / bindTitleRoomUI が要素不足で早期return
  // したり例外で止まったりしても、招待URLなら必ず名前入力モーダルを出す。
  // 同じ部屋のセッションがある場合（リロード復帰・参加済み）は出さない。
  function inviteFallback() {
    if (!inviteFromUrl || inviteJoinModalShown) return;
    if (findExistingSession(inviteFromUrl.room_code)) return;
    if (!document.body) return;
    pendingInvite = inviteFromUrl;
    var su = window.DokudamiSave && window.DokudamiSave.getUser();
    showInviteJoinModal(pendingInvite, function (state) {
      if (pageMode()) {
        var card = document.getElementById("roomCard");
        if (card) card.hidden = false;
        setRoomStatus("招待から部屋に入ったよ！");
        renderPanel();
      } else {
        var m = (state && state.mode) ||
          (document.body && document.body.getAttribute("data-page-mode")) || "life";
        location.href = gamePageFor(m === "job" ? "job" : "life");
      }
    }, su && su.name);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inviteFallback);
  } else {
    inviteFallback();
  }
  // DOMContentLoaded 前に何かあっても、少し遅れて再確認する
  setTimeout(inviteFallback, 1200);

  window.DokudamiRoom = {
    create: create,
    join: join,
    fetchState: fetchState,
    move: move,
    sendChat: sendChat,
    startPolling: startPolling,
    stopPolling: stopPolling,
    leave: leave,
    isActive: isActive,
    isMyTurn: isMyTurn,
    getView: getView,
    getSession: getSession,
    inviteUrl: inviteUrl,
    buildInviteUrl: buildInviteUrl,
    setUpdateHandler: setUpdateHandler
  };
})();
