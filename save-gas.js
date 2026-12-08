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
//  - create(name, password, modeOpt) … 部屋を作り、作成者が player 0 になる（modeOpt は盤面のないタイトルページ用）
//  - join(roomCode, name, {password | inviteToken}) … 合言葉か招待トークンで参加
//  - fetchState() … 部屋の全員の状態を取得（GET ?action=room）
//  - move(state) … 自分の手番の結果を送り、ターンを次へ回す（room_move）
//  - startPolling(cb) / stopPolling() … 10秒ごとに fetchState して cb に渡す
//  - 招待URLは ?room=CODE&key=TOKEN 。開くと参加フローに自動で入る
// セッション（部屋コード＋自分の参加コード）は localStorage に残し、
// ページを読み直しても同じ部屋に戻れるようにする。
(function () {
  "use strict";

  var ROOM_KEY_PREFIX = "dokudamiRoom:";
  var session = null; // {room_code, join_code, player_index, mode, invite_token?}
  var room = null;    // 最後に取得した {mode, players, turn_index, you_index}
  var pollTimer = null;
  var extraCb = null;      // startPolling(cb) の cb
  var updateHandler = null; // app.js が setUpdateHandler で登録する描画用コールバック
  var turnSpent = false;   // move 送信直後〜交代確認まで「自分のターン」と扱わない
  var pendingInvite = null; // {room_code, invite_token}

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
        storeSession();
        renderPanel();
        notify(d);
        return d;
      });
  }

  function create(name, password, modeOpt) {
    name = (name || "").trim();
    if (!name) return Promise.reject(new Error("名前を入れてね"));
    if (!password) return Promise.reject(new Error("合言葉を決めてね"));
    // ゲームページでは盤面からモードが決まる。タイトルページでは modeOpt で選ぶ
    var mode = modeOpt || pageMode();
    if (mode !== "job" && mode !== "life") return Promise.reject(new Error("このページでは部屋を作れないよ"));
    return post({ action: "create_room", name: name, mode: mode, password: password })
      .then(function (d) {
        if (!d || !d.ok) throw new Error("部屋を作れなかったよ");
        session = {
          room_code: d.room_code, join_code: d.join_code,
          player_index: d.player_index, mode: mode, invite_token: d.invite_token
        };
        storeSession();
        return fetchState().then(function (state) {
          startPolling();
          return state;
        });
      });
  }

  function join(roomCode, name, opts) {
    opts = opts || {};
    roomCode = (roomCode || "").trim().toUpperCase();
    name = (name || "").trim();
    if (!roomCode) return Promise.reject(new Error("部屋コードを入れてね"));
    if (!name) return Promise.reject(new Error("名前を入れてね"));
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
        player_index: d.player_index, mode: mode,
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
  function move(state) {
    if (!session) return Promise.reject(new Error("部屋に入っていないよ"));
    turnSpent = true;
    return post({
      action: "room_move", room_code: session.room_code,
      join_code: session.join_code, state: state
    }).then(function (d) {
      if (!d || !d.ok) {
        turnSpent = false;
        throw new Error(d && d.error === "not_your_turn" ? "まだ自分のターンじゃないよ" : "手番を送れなかったよ");
      }
      return fetchState().catch(function () { return d; });
    });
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
      you_index: room ? room.you_index : session.player_index
    };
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
        right.textContent = "マス " + ((p.state && typeof p.state.position === "number") ? p.state.position : 0);
        li.appendChild(left);
        li.appendChild(right);
        list.appendChild(li);
      });
    }
    var turnEl = document.getElementById("roomTurnText");
    if (turnEl && room) {
      if (room.turn_index === room.you_index) {
        turnEl.textContent = "🎲 あなたのターンです！";
      } else {
        var cur = room.players[room.turn_index];
        turnEl.textContent = (cur ? PIECE_ICONS[room.turn_index % PIECE_ICONS.length] + " " : "") + (cur ? cur.name : "相手") + "さんのターンです";
      }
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
      setRoomStatus("部屋を作ってるよ……");
      create(nameInput ? nameInput.value : "", passInput ? passInput.value : "")
        .then(function () {
          setRoomStatus("部屋ができたよ！部屋コードと招待URLを一緒に遊ぶ人に送ってね");
          renderPanel();
        })
        .catch(function (e) { setRoomStatus(e.message || "部屋を作れなかったよ"); });
    });
    if (joinBtn) joinBtn.addEventListener("click", function () {
      var code = codeInput ? codeInput.value : "";
      var pw = joinPassInput ? joinPassInput.value : "";
      var opts = {};
      if (pw) opts.password = pw;
      else if (pendingInvite && pendingInvite.room_code === (code || "").trim().toUpperCase()) {
        opts.inviteToken = pendingInvite.invite_token;
      }
      setRoomStatus("部屋を探してるよ……");
      join(code, nameInput ? nameInput.value : "", opts)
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
    if (leaveBtn) leaveBtn.addEventListener("click", function () { leave(); });

    // 招待URL（?room=CODE&key=TOKEN）を開いたら参加フローに入る
    var params = null;
    try { params = new URLSearchParams(location.search); } catch (e) {}
    var invRoom = params && params.get("room");
    var invKey = params && params.get("key");
    var saved = loadSession(mode);
    if (invRoom && invKey && !(saved && saved.room_code === invRoom.toUpperCase())) {
      pendingInvite = { room_code: invRoom.toUpperCase(), invite_token: invKey };
      if (codeInput) codeInput.value = pendingInvite.room_code;
      if (savedUser && savedUser.name) {
        join(pendingInvite.room_code, savedUser.name, { inviteToken: invKey })
          .then(function () { setRoomStatus("招待から部屋に入ったよ！"); renderPanel(); })
          .catch(function () { setRoomStatus("招待で入れなかったよ。合言葉で試してみてね"); });
      } else {
        setRoomStatus("招待が届いてるよ。名前を入れて「部屋に入る」を押してね");
      }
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

    var selMode = "life"; // 既定は人生ゲーム
    var modeBtns = document.querySelectorAll(".room-mode-btn");
    function paintMode() {
      modeBtns.forEach(function (b) {
        var on = b.getAttribute("data-mode") === selMode;
        b.setAttribute("aria-pressed", on ? "true" : "false");
        b.classList.toggle("selected", on);
      });
    }
    modeBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        selMode = b.getAttribute("data-mode") || "life";
        paintMode();
      });
    });
    paintMode();

    function goRoom(state) {
      var m = (state && state.mode) || selMode;
      location.href = gamePageFor(m);
    }

    if (createBtn) createBtn.addEventListener("click", function () {
      setRoomStatus("部屋を作ってるよ……");
      create(nameInput ? nameInput.value : "", passInput ? passInput.value : "", selMode)
        .then(function (state) {
          setRoomStatus("部屋ができたよ！ゲームページへ移動するね");
          goRoom(state);
        })
        .catch(function (e) { setRoomStatus(e.message || "部屋を作れなかったよ"); });
    });
    if (joinBtn) joinBtn.addEventListener("click", function () {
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
      join(code, nameInput ? nameInput.value : "", opts)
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
    var params = null;
    try { params = new URLSearchParams(location.search); } catch (e) {}
    var invRoom = params && params.get("room");
    var invKey = params && params.get("key");
    if (invRoom && invKey) {
      pendingInvite = { room_code: invRoom.toUpperCase(), invite_token: invKey };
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
      if (savedUser && savedUser.name) {
        setRoomStatus("招待から部屋に入ってるよ……");
        join(pendingInvite.room_code, savedUser.name, { inviteToken: invKey })
          .then(function (state) { goRoom(state); })
          .catch(function () { setRoomStatus("招待で入れなかったよ。合言葉で試してみてね"); });
      } else {
        setRoomStatus("招待が届いてるよ。名前を入れて「部屋に入る」を押してね");
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindTitleRoomUI);
  } else {
    bindTitleRoomUI();
  }

  window.DokudamiRoom = {
    create: create,
    join: join,
    fetchState: fetchState,
    move: move,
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
