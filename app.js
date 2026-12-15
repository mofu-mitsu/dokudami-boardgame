(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const dokudamiSvg = () => `<svg class="dokudami-svg" viewBox="0 0 100 130" aria-hidden="true"><path d="M50 128 C47 102 53 80 50 54" stroke="#3e7d3a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M51 106 C39 90 22 94 24 109 C26 122 43 127 51 118 C59 127 76 122 78 109 C80 94 63 90 51 106 Z" fill="#57a047"/><ellipse cx="50" cy="42" rx="13" ry="6" fill="#ffffff" stroke="#cfd8c8"/><ellipse cx="33" cy="47" rx="13" ry="6" transform="rotate(-28 33 47)" fill="#ffffff" stroke="#cfd8c8"/><ellipse cx="67" cy="47" rx="13" ry="6" transform="rotate(28 67 47)" fill="#ffffff" stroke="#cfd8c8"/><ellipse cx="50" cy="55" rx="16" ry="7" fill="#ffffff" stroke="#cfd8c8"/><rect x="45" y="8" width="10" height="34" rx="5" fill="#ecc94b"/><circle cx="50" cy="16" r="1.6" fill="#c9a227"/><circle cx="48" cy="24" r="1.6" fill="#c9a227"/><circle cx="52" cy="31" r="1.6" fill="#c9a227"/></svg>`;
  const garden = $("garden");
  if (garden) {
    const isBugTitle = document.body && document.body.classList && document.body.classList.contains("life-home-page");
    if (isBugTitle) {
      const bugTokens = [
        { txt: "👾", cls: "bug-tok-icon" },
        { txt: "⚠️", cls: "bug-tok-warn" },
        { txt: "BUG!", cls: "bug-tok-chip" },
        { txt: "404", cls: "bug-tok-chip" },
        { txt: "🩷", cls: "bug-tok-icon" },
        { txt: "🪙", cls: "bug-tok-icon" },
        { txt: "🐱", cls: "bug-tok-icon" },
        { txt: "✨", cls: "bug-tok-icon" }
      ];
      for (let i = 0; i < 24; i++) {
        const tok = bugTokens[i % bugTokens.length];
        const el = document.createElement("div");
        el.className = "garden-leaf bug-float " + tok.cls;
        el.textContent = tok.txt;
        el.style.left = (Math.random() * 96) + "%";
        el.style.top = (Math.random() * 94) + "%";
        el.style.animationDelay = (-Math.random() * 5) + "s";
        el.style.transform = "scale(" + (0.75 + Math.random() * 0.55) + ")";
        garden.appendChild(el);
      }
    } else {
      for (let i=0;i<26;i++) {
        const el=document.createElement("div");
        el.className="garden-leaf";
        el.innerHTML=dokudamiSvg();
        el.style.left=(Math.random()*100)+"%";
        el.style.top=(Math.random()*100)+"%";
        el.style.animationDelay=(-Math.random()*5)+"s";
        el.style.transform="scale("+(0.45+Math.random()*0.85)+")";
        garden.appendChild(el);
      }
    }
  }

  const diceTransforms = ["rotateX(0deg) rotateY(0deg)","rotateX(0deg) rotateY(-90deg)","rotateX(-90deg) rotateY(0deg)","rotateX(90deg) rotateY(0deg)","rotateX(0deg) rotateY(90deg)","rotateX(0deg) rotateY(180deg)"];
  function buildDice(el) {
    if(!el) return;
    const patterns = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};
    el.innerHTML="";
    [1,2,3,4,5,6].forEach((v)=>{
      const f=document.createElement("div");
      f.className="dface fv"+v;
      for(let i=0;i<9;i++){const c=document.createElement("span");if(patterns[v].indexOf(i)>=0)c.className="pip";f.appendChild(c);}
      el.appendChild(f);
    });
    el.style.transform=diceTransforms[0];
  }
  function tumbleDice(el, finalN, done, onLanded, holdTicks = 0) {
    if(!el){if(onLanded)onLanded(finalN);done(finalN);return;}
    el.classList.add("tumbling");
    let ticks=0;
    let landed=false;
    const timer=setInterval(()=>{
      if(!landed){
        el.style.transform=diceTransforms[Math.floor(Math.random()*6)];
        ticks++;
        if(ticks>=9){
          landed=true;
          ticks=0;
          el.classList.remove("tumbling");
          el.style.transform=diceTransforms[finalN-1];
          if(onLanded)onLanded(finalN);
          if(holdTicks<=0){clearInterval(timer);done(finalN);}
        }
      }else{
        ticks++;
        if(ticks>=holdTicks){clearInterval(timer);done(finalN);}
      }
    },70);
  }
  function currentPlayMode() {
    if ($("jobBoard")) return "job";
    if ($("lifeBoard")) return "life";
    const m = document.body && document.body.getAttribute ? document.body.getAttribute("data-page-mode") : null;
    return (m === "job" || m === "life") ? m : "life";
  }
  function soloGoalRule(modeOpt) {
    const m = modeOpt || currentPlayMode();
    // life版・job版ともデフォルトは「行き過ぎてもOK」。
    // 明示的に exact を選んで保存した時だけぴったり止まる
    try {
      const v = localStorage.getItem("dokudamiGoalRule:" + m);
      return v === "exact" ? "exact" : "easy";
    } catch (e) { return "easy"; }
  }
  function setSoloGoalRule(rule, modeOpt) {
    const m = modeOpt || currentPlayMode();
    const val = rule === "easy" ? "easy" : "exact";
    try { localStorage.setItem("dokudamiGoalRule:" + m, val); } catch (e) {}
    return val;
  }
  // ソロ設定：プレイヤー名／NPC対戦の終わり方／ランダム盤面（localStorage保存）
  function playerName() {
    try {
      const v = (localStorage.getItem("dokudamiPlayerName") || "").trim().slice(0, 20);
      return v || "あなた";
    } catch (e) { return "あなた"; }
  }
  function setPlayerName(v) {
    const name = String(v || "").trim().slice(0, 20);
    try {
      if (name) localStorage.setItem("dokudamiPlayerName", name);
      else localStorage.removeItem("dokudamiPlayerName");
    } catch (e) {}
    return name || "あなた";
  }
  // 終了条件："lastOne"=最後の1人を残して終了（デフォルト）／"all"=全員ゴールまで
  function npcEndRule() {
    try { return localStorage.getItem("dokudamiNpcEndRule") === "all" ? "all" : "lastOne"; }
    catch (e) { return "lastOne"; }
  }
  function setNpcEndRule(rule) {
    const val = rule === "all" ? "all" : "lastOne";
    try { localStorage.setItem("dokudamiNpcEndRule", val); } catch (e) {}
    return val;
  }
  function randomBoardEnabled() {
    try { return localStorage.getItem("dokudamiRandomBoard") !== "off"; }
    catch (e) { return true; }
  }
  function setRandomBoardEnabled(on) {
    try { localStorage.setItem("dokudamiRandomBoard", on ? "on" : "off"); } catch (e) {}
    return !!on;
  }
  // ドクダミすごろく（job版）用ランダム盤面設定（life版とは別キー、デフォルトON）
  function jobRandomBoardEnabled() {
    try { return localStorage.getItem("dokudamiJobRandomBoard") !== "off"; }
    catch (e) { return true; }
  }
  function setJobRandomBoardEnabled(on) {
    try { localStorage.setItem("dokudamiJobRandomBoard", on ? "on" : "off"); } catch (e) {}
    return !!on;
  }
  // ==== URL固定（部屋コード／ソロ盤面seed）====
  // リロードやURL共有で盤面が変わって見えないよう、盤面を決める情報はURLに載せる。
  // 部屋: ?room=CODE（招待keyは参加後にURLから消す）。ソロのランダム盤面: ?seed=xxxx。
  function urlParams() {
    try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(); }
  }
  // updates: {name: value|null}。null で削除。他のパラメータ（mode=dokudami 等）は保持する
  function setUrlParams(updates) {
    try {
      const p = urlParams();
      let changed = false;
      Object.keys(updates).forEach((k) => {
        const v = updates[k];
        if (v === null || v === undefined || v === "") {
          if (p.has(k)) { p.delete(k); changed = true; }
        } else if (p.get(k) !== String(v)) {
          p.set(k, String(v)); changed = true;
        }
      });
      if (!changed) return;
      const qs = p.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    } catch (e) {}
  }
  function urlRoomCode() {
    const c = urlParams().get("room");
    return c ? c.trim().toUpperCase() : "";
  }
  function sessionRoomCode(mode) {
    try {
      const s = window.DokudamiRoom && window.DokudamiRoom.getSession &&
        window.DokudamiRoom.getSession(mode || currentPlayMode());
      if (s && s.room_code) return String(s.room_code).toUpperCase();
    } catch (e) {}
    return "";
  }
  // 部屋参加中はURLに ?room=CODE を残し、招待keyとソロ用seedは消す。
  // 参加前（招待モーダル表示中など）はkeyが要るので触らない。
  // 退出でセッションが消えたら、自分が付けた room パラメータも外す。
  let lastSyncedRoomCode = "";
  function syncRoomUrl() {
    if (!$("jobBoard") && !$("lifeBoard")) return;
    // 別部屋への招待URL（room+key）を開いた直後は触らない。
    // 前の部屋のセッションでURLを上書きして招待keyを消すと、
    // 名前入力モーダルが出ず前の部屋の画面になってしまう。
    if (urlParams().get("key") && urlRoomCode() && urlRoomCode() !== sessionRoomCode()) return;
    const code = sessionRoomCode();
    if (code) {
      lastSyncedRoomCode = code;
      setUrlParams({ room: code, key: null, seed: null });
    } else if (lastSyncedRoomCode && urlRoomCode() === lastSyncedRoomCode) {
      lastSyncedRoomCode = "";
      setUrlParams({ room: null, key: null });
    } else if (urlRoomCode() && !urlParams().get("key")) {
      // セッションも招待keyも無い room パラメータは参加できない残留物なので外す
      // （退出後のリロードや、roomだけのURLを共有された場合に盤面が部屋用に固定されるのを防ぐ）
      setUrlParams({ room: null });
    }
  }
  // ソロ盤面seed（URLの ?seed=xxxx）。不正な値は無視する
  function urlBoardSeed() {
    const s = urlParams().get("seed") || "";
    return /^[a-z0-9]{4,16}$/i.test(s) ? s.toLowerCase() : "";
  }
  function newBoardSeed() {
    let s = "";
    try {
      const buf = new Uint8Array(6);
      (window.crypto || crypto).getRandomValues(buf);
      s = Array.from(buf, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 8);
    } catch (e) {
      s = Math.random().toString(36).slice(2, 10);
    }
    return s;
  }
  // seed文字列から決定的な乱数列（FNV-1a + mulberry32）。同じseedなら全員同じ盤面
  function seededRng(seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
    let a = h >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function bounceBack(pos, last) { return pos>last ? last-(pos-last) : pos; }
  // ゴール着地計算。部屋モードでは部屋設定（goal_rule）に従い、
  // ソロプレイでは保存された soloGoalRule（既定は "easy"）に従う。
  function landedPosition(raw, last) {
    if (raw <= last) return raw;
    const v = (window.DokudamiRoom && window.DokudamiRoom.getView) ? window.DokudamiRoom.getView() : null;
    if (v && v.active) {
      if (v.settings && v.settings.goal_rule === "easy") return last;
      return bounceBack(raw, last);
    }
    if (soloGoalRule() === "easy") return last;
    return bounceBack(raw, last);
  }
  function sproutDokudami() {
    const layer=$("boardGarden");
    if(!layer) return;
    if(layer.childElementCount>=30) return;
    const el=document.createElement("div");
    el.className="board-sprout";
    el.innerHTML=dokudamiSvg();
    el.style.left=(Math.random()*93)+"%";
    el.style.top=(Math.random()*90)+"%";
    el.style.setProperty("--s",(0.3+Math.random()*0.5).toFixed(2));
    layer.appendChild(el);
  }
  function seedDokudami() {
    const layer=$("boardGarden");
    if(!layer) return;
    const spots=[[1,3],[90,2],[2,88],[91,86],[44,1],[58,93],[96,45],[0,50]];
    spots.forEach((sp)=>{
      const el=document.createElement("div");
      el.className="board-sprout seed";
      el.innerHTML=dokudamiSvg();
      el.style.left=sp[0]+"%";
      el.style.top=sp[1]+"%";
      el.style.setProperty("--s",(0.4+Math.random()*0.35).toFixed(2));
      layer.appendChild(el);
    });
  }
  function drawRoute(board) {
    if(!board) return;
    const cells=board.querySelectorAll(".board-cell:not(.flower-cell)");
    if(cells.length<2) return;
    let svg=board.querySelector(".route-svg");
    if(!svg){
      svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("class","route-svg");
      svg.setAttribute("aria-hidden","true");
      board.insertBefore(svg, board.firstChild);
    }
    const br=board.getBoundingClientRect();
    if(board.clientWidth===0) return;
    svg.setAttribute("viewBox",`0 0 ${board.clientWidth} ${board.clientHeight}`);
    const pts=[];
    cells.forEach((c)=>{ const r=c.getBoundingClientRect(); pts.push([r.left-br.left+r.width/2, r.top-br.top+r.height/2]); });
    let d=`M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for(let i=1;i<pts.length-1;i++){
      const mx=(pts[i][0]+pts[i+1][0])/2, my=(pts[i][1]+pts[i+1][1])/2;
      d+=` Q ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    d+=` L ${pts[pts.length-1][0].toFixed(1)} ${pts[pts.length-1][1].toFixed(1)}`;
    if (board.id === "lifeBoard" && board.classList.contains("wave")) {
      const sw = Math.max(20, Math.min(38, board.clientWidth * 0.038));
      svg.innerHTML=`<defs><linearGradient id="lifeRoadGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ffd4e5"/><stop offset="25%" stop-color="#ffeec2"/><stop offset="50%" stop-color="#d4f3dd"/><stop offset="75%" stop-color="#d4ecff"/><stop offset="100%" stop-color="#eadbff"/></linearGradient></defs><path d="${d}" fill="none" stroke="#c08ca8" stroke-width="${(sw+12).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.24"/><path d="${d}" fill="none" stroke="#ffffff" stroke-width="${(sw+6).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.96"/><path d="${d}" fill="none" stroke="url(#lifeRoadGrad)" stroke-width="${sw.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#ffffff" stroke-width="${Math.max(2.4, sw*0.12).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.92" stroke-dasharray="3 12"/>`;
    } else {
      svg.innerHTML=`<path d="${d}" fill="none" stroke="#5f8a52" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" opacity="0.35"/><path d="${d}" fill="none" stroke="#fffdf7" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" stroke-dasharray="0.1 17"/>`;
    }
  }

  const jobSpaces = [
    ["START","🌱","就活スタート",""],
    ["自己分析","🪞","自分の好きなこと・得意なこと・大切にしたいことを発表してみよう",""],
    ["価値観","💎","仕事で大切にしたいことを5つ挙げてみよう",""],
    ["過去の経験","📖","頑張ったこと・失敗したことから、自分の強みを見つけよう",""],
    ["周りの人に聞く","👂","自分はどんな人か、意外な発見があるかも？",""],
    ["志望動機","🎯","志望動機を、自分の言葉で説明してみよう",""],
    ["身だしなみ","👔","今日の身だしなみを緊急チェック！",""],
    ["求人票","🔎","一番重視したいポイントは？ 理由を言えたら1マスすすむ","plusChoice"],
    ["ハプニング","💥","応募書類で書き間違い！ 1回休み","skip"],
    ["自己PR","🎤","15秒間で「自己PR」を言ってみよう",""],
    ["逆質問","❓","面接の最後に「何か質問はありますか？」と聞かれたら、何を聞いてみたい？",""],
    ["緊張対策","🌿","面接で緊張したとき、自分を落ち着かせる方法は？",""],
    ["ニュース","📰","「最近気になったニュースは？」と聞かれたら、何と答える？",""],
    ["スーツ準備","👕","面接に着ていくスーツやオフィスカジュアル、準備できてる？","suitChoice"],
    ["ひとやすみ","🍰","就活の息抜きに食べたい「ご褒美スイーツ」は？",""],
    ["相談ボーナス","🌼","支援員さんに相談して悩みがスッキリ！","roulette"],
    ["気持ちの切り替え","🔄","もし不採用の通知が来ても大丈夫。どうやって気持ちを切り替える？",""],
    ["内定の報告","📞","内定をもらったら、一番最初に誰に報告したい？",""],
    ["初給料","💴","働き始めて「最初のお給料」をもらったら、何に使いたい？",""],
    ["応援の言葉","💌","今日一緒にすごろくをやったメンバーに、応援の言葉を一言！",""],
    ["優しい言葉","🕊️","落ち込んだとき、自分にかけたい「優しい言葉」は？",""],
    ["憧れの人","⭐","将来「こんな人になりたいな」という憧れの人はいる？",""],
    ["GOAL","🏁","ゴール！",""]
  ];
  const uraMode = new URLSearchParams(location.search).get("mode")==="dokudami";
  // 招待リンク（?room=CODE&key=TOKEN）で開いた直後は、部屋の状態が届くまで
  // ソロ盤面（40/60マス）を出すと「盤面が縮んだ」ように見えるため、接続待ちを判定する
  const hasRoomLink = (()=>{ try { const p=new URLSearchParams(location.search); return !!(p.get("room")&&p.get("key")); } catch(e){ return false; } })();
  const roomLinkStart = Date.now();
  const jobSpacesUra = [
    ["START","🌱","通所開始。じゃんけんの前に『まず自己紹介から★』と30分の近況確認が始まる",""],
    ["自己分析","🪞","発表したら『干渉されたくないくせに』と勝手にラベリングされる",""],
    ["価値観","💎","5つ発表したら、1つが『社会人としての義務』にすり替えられている",""],
    ["過去の経験","📖","失敗談を話したら説教の材料にされる。次回から報告義務が発生",""],
    ["周りの人に聞く","👂","聞いてもないのに『お母様に共有しました😊』",""],
    ["志望動機","🎯","深堀したら『何のために練習するんだっけ？理解したー？』の詰問ラッシュ",""],
    ["身だしなみ","👔","5分遅刻でグチグチ言われる。なお愛用PCは先客に奪われている",""],
    ["求人票","🔎","答えたら『タイピングスコアも報告しろ😊』と追加クエスト発生","plusChoice"],
    ["ハプニング","💥","応募書類ではなく、通所記録の1文字ミスを30分確認される。1回休み","skip"],
    ["自己PR","🎤","言い終わったら『どこで話変わっちゃったんですかー？』。計測からやり直し",""],
    ["逆質問","❓","質問したら『逃げているように思えます』と人格否定が返ってくる",""],
    ["緊張対策","🌿","落ち着く方法を答えたら『祝日も来い😊』の一言で緊張が戻る",""],
    ["ニュース","📰","答えたら『長期就労サポート😊』の綺麗な言葉で午前通所を勧められる",""],
    ["スーツ準備","👕","『はい』と答えたら『じゃあ明日も来られるね😊』で休みが消える","suitChoice"],
    ["ひとやすみ","🍰","ご褒美スイーツを答えたら『体力課題改善😊』と息抜き自体が課題化される",""],
    ["相談ボーナス","🌼","支援員に相談してみた。結果はルーレットしだい","roulette"],
    ["気持ちの切り替え","🔄","答えたら『振替通所しろ😊』。切り替える暇がない",""],
    ["内定の報告","📞","答えたら、母親へのチクりLINEが先に送信されている",""],
    ["初給料","💴","使い道を答えたら『年金事務所15時なら午前中通所しろ』と迫られる",""],
    ["応援の言葉","💌","言ったら『素敵な社会人になれますように』と薄い言葉で返される",""],
    ["優しい言葉","🕊️","かけたら『だれもしたくありません』と被害者ムーブ発動",""],
    ["憧れの人","⭐","答えたら『いる間しか支援できません』と卒業を急かされる",""],
    ["GOAL","🏁","真のゴール",""]
  ];
  const jobBoardSpaces = uraMode ? jobSpacesUra : jobSpaces;
  // ==== job版ランダム盤面 ====
  // 中間マス（START/GOAL除く21マス）の並びだけシャッフルする。
  // 効果は全て相対移動（+1/-1/+2/-3/1回休み）で絶対位置参照がないため、並び替えで壊れない。
  // 盤面はURLで固定する（リロード・共有で同じ並び）:
  //   部屋: ?room=CODE をシードに決定的シャッフル（全クライアントで同じ盤面）。
  //         設定をサーバー同期できないため部屋は常にランダム。
  //   ソロ: ?seed=xxxx をシードに決定的シャッフル。新規開始/リセットでseedを引き直す。
  //         固定盤面設定時はseedを無視する。
  function jobSeededShuffle(arr, seedStr) {
    const rand = seededRng(seedStr);
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }
  function jobRoomCode() {
    // URLの room を最優先（初期描画でソロ盤面→接続後に部屋盤面へ切り替わるのを防ぐ）。
    // ただし参加中セッションと食い違う古いURLは、実際の参加部屋を優先する
    const fromUrl = urlRoomCode();
    const fromSession = sessionRoomCode("job");
    if (fromUrl && (!fromSession || fromSession === fromUrl)) return fromUrl;
    if (fromSession) return fromSession;
    try {
      const v = (typeof roomView === "function") ? roomView() : null;
      if (v && v.active && v.room_code) return String(v.room_code).toUpperCase();
    } catch (e) {}
    return fromUrl;
  }
  function jobRandomBoardKey() { return "dokudamiJobRandomBoardOrder:" + (uraMode ? "ura" : "normal"); }
  // 新しいseedを生成してURLに載せる（新規開始/リセット時）
  function newJobRandomBoard() {
    const seed = newBoardSeed();
    setUrlParams({ seed: seed });
    jobSpacesCache = null;
    // 旧方式（localStorageの並び順）しか見ない経路が残っても食い違わないよう併記する
    try {
      const mid = jobSeededShuffle(jobBoardSpaces.slice(1, -1), "job-solo:" + (uraMode ? "ura:" : "") + seed)
        .map((s) => s[0]);
      localStorage.setItem(jobRandomBoardKey(), JSON.stringify(mid));
    } catch (e) {}
    return seed;
  }
  let jobSpacesCache = null;
  function jobSpacesNow() {
    const code = jobRoomCode();
    let seed = "";
    if (!code && jobRandomBoardEnabled()) {
      seed = urlBoardSeed();
      if (!seed) seed = newJobRandomBoard(); // seed無しで開いたら発行してURLに固定する
    }
    const key = code ? "room:" + code
      : seed ? "solo-random:" + seed + (uraMode ? ":ura" : "") : "fixed";
    if (jobSpacesCache && jobSpacesCache.key === key) return jobSpacesCache.spaces;
    let spaces;
    if (code) {
      const mid = jobSeededShuffle(jobBoardSpaces.slice(1, -1), "job:" + (uraMode ? "ura:" : "") + code);
      spaces = [jobBoardSpaces[0]].concat(mid, [jobBoardSpaces[jobBoardSpaces.length - 1]]);
    } else if (seed) {
      const mid = jobSeededShuffle(jobBoardSpaces.slice(1, -1), "job-solo:" + (uraMode ? "ura:" : "") + seed);
      spaces = [jobBoardSpaces[0]].concat(mid, [jobBoardSpaces[jobBoardSpaces.length - 1]]);
    } else {
      spaces = jobBoardSpaces;
    }
    jobSpacesCache = { key: key, spaces: spaces };
    return spaces;
  }
  const lifeSpaces = [
    ["START","🌱","人生スタート"],["趣味","🎨","好きな趣味を満喫"],["おこづかい","🪙","臨時収入ゲット"],["お買い物","🛍️","欲しかったものを購入"],["休日","🌷","のんびり休息"],["新しい出会い","🐾","素敵な出会い"],["ラッキー","🍀","思いがけない幸運"],["お仕事","💼","新しいことに挑戦"],["ごほうび","🍰","自分にごほうび"],["GOAL","🏁","自分らしい人生！"]
  ];
  const jobPath = [[1,1],[1,2],[1,3],[1,4],[2,4],[3,4],[3,3],[3,2],[3,1],[4,1],[5,1],[5,2],[5,3],[5,4],[6,4],[7,4],[7,3],[7,2],[7,1],[8,1],[8,2],[8,3],[8,4]];
  const lifePath = [[1,1],[1,2],[1,3],[1,4],[1,5],[2,5],[2,4],[2,3],[2,2],[2,1]];

  // ==== マイタウン建築＆お宝コレクション ====
  const LIFE_BUILDINGS = [
    { id: "cottage", name: "こもれびコテージ", icon: "🏡", cost: 600, value: 950, fx: { happy: 10 }, desc: "木のぬくもりあふれる小さなおうち。マップ左下に建つよ" },
    { id: "cafe", name: "森のほっとカフェ", icon: "☕", cost: 900, value: 1450, fx: { happy: 12, skill: 6 }, desc: "カフェマスで追加ボーナス！マップ右に可愛いカフェが建つよ" },
    { id: "atelier", name: "きらめきアトリエ", icon: "🎨", cost: 1200, value: 1950, fx: { skill: 15, happy: 10 }, desc: "創作・副業マスで追加収入！マップ左上にアトリエが建つよ" },
    { id: "catland", name: "ねこねこランド", icon: "🐾", cost: 1800, value: 2900, fx: { happy: 25, luck: 12 }, desc: "白猫たちが集まる幸せの広場！マップ中央の島がにぎやかに" },
    { id: "castle", name: "ドリーミーキャッスル", icon: "🏰", cost: 2500, value: 4200, fx: { happy: 18, skill: 15, luck: 15 }, desc: "みんなの憧れのお城！マップ頂上に豪華なお城が完成するよ" }
  ];
  const LIFE_TREASURES = [
    { id: "clover_charm", name: "虹色四つ葉のしおり", icon: "🍀", cost: 400, value: 650, fx: { luck: 10 }, desc: "幸運を呼ぶ押し花のしおり" },
    { id: "cat_bell", name: "招き白猫のすず", icon: "🔔", cost: 550, value: 900, fx: { happy: 10, luck: 5 }, desc: "チリンと鳴るたび嬉しい出会いがあるかも" },
    { id: "dokudami_tea", name: "伝説のドクダミ茶器", icon: "🍵", cost: 700, value: 1150, fx: { happy: 8, skill: 8 }, desc: "意外とクセになるまろやかな香りの茶器" },
    { id: "star_orb", name: "星詠みのオーブ", icon: "🔮", cost: 800, value: 1300, fx: { skill: 12, luck: 8 }, desc: "夜空の星を閉じ込めた不思議なガラス玉" },
    { id: "whale_shell", name: "クジラの歌う貝殻", icon: "🐚", cost: 950, value: 1550, fx: { happy: 15, luck: 10 }, desc: "耳を当てると優しい波の音が聞こえるよ" },
    { id: "dream_key", name: "お城のひみつの鍵", icon: "🗝️", cost: 1100, value: 1850, fx: { luck: 18 }, desc: "夢の扉を開くキラキラの鍵" },
    { id: "crown", name: "黄金のミニ王冠", icon: "👑", cost: 1500, value: 2500, fx: { happy: 15, skill: 10, luck: 10 }, desc: "きらめく小さな王冠" },
    { id: "rainbow_gem", name: "虹色クリスタル", icon: "💎", cost: 2000, value: 3300, fx: { happy: 15, skill: 15, luck: 15 }, desc: "七色に輝く奇跡のクリスタル" }
  ];
  const LIFE_BUILDING_MAP = Object.fromEntries(LIFE_BUILDINGS.map((b) => [b.id, b]));
  const LIFE_TREASURE_MAP = Object.fromEntries(LIFE_TREASURES.map((t) => [t.id, t]));

  // ==== 人生版 v2 の盤面データ（40マス／60マス） ====
  // マス定義はデータ駆動：fx={g,happy,skill,luck,gSet} のステータス増減、
  // move=前後移動（着地先の効果は連鎖しない）、rest=1回休み、again=もう1回振る、
  // choice=[{label,fx,result}] の2択、dice={threshold,winFx,loseFx,winText,loseText}
  // のサイコロ条件イベント（追加のサイコロは手数 rolls に数えない）。
  // treasure=お宝ID付与、synergy={building,fx,note} 建物シナジー、theme=パステル色、badge=タイル表示。
  const LIFE_STATS0 = { g: 1000, happy: 50, skill: 10, luck: 10 };
  const LIFE_BASE = [
    { name: "START", icon: "🌱", text: "人生スタート", theme: "pink", badge: "出発！", anim: "heart" },
    { name: "実家に帰る", icon: "🏠", text: "実家に帰ってのんびり。おこづかいももらっちゃった", fx: { happy: 5, g: 300 }, theme: "mint", badge: "❤️+5 / +300G", anim: "heart" },
    { name: "森でのんびり", icon: "🌳", text: "森の中で深呼吸。心がほどけて元気が出た", fx: { happy: 10 }, theme: "mint", badge: "❤️+10", anim: "heart" },
    { name: "ゲーム三昧", icon: "🎮", text: "新作ゲームに夢中！どう遊ぶ？", choice: [
      { label: "課金してガチ攻略（-200G / ⭐+10）", fx: { g: -200, skill: 10, happy: 5 }, result: "ランキング上位に入った！腕がぐんと上がった" },
      { label: "まったり無課金プレイ（⭐+5）", fx: { skill: 5, happy: 5 }, result: "のんびり楽しんでリフレッシュ！" }
    ], theme: "lavender", badge: "2択", anim: "skill" },
    { name: "研究する", icon: "🧪", text: "ひらめきが降りてきた！新しい発見をしたよ", fx: { skill: 10 }, theme: "sky", badge: "⭐+10", anim: "skill" },
    { name: "お宝発見！", icon: "💰", text: "庭を掘ったらキラキラのお宝が出てきた！", fx: { g: 1000 }, theme: "sunny", badge: "+1,000G", anim: "coin" },
    { name: "推し活で幸せ", icon: "💖", text: "推しの笑顔で元気いっぱい！グッズも買っちゃった", fx: { happy: 15, g: -300 }, theme: "pink", badge: "❤️+15", anim: "heart" },
    { name: "創作活動でバズる！", icon: "🎨", text: "作品がバズって収入と評判がアップ", fx: { g: 500, skill: 5 }, synergy: { building: "atelier", fx: { g: 500 }, note: "アトリエ効果でさらに +500G！" }, theme: "mint", badge: "+500G / ⭐+5", anim: "skill" },
    { name: "カフェでまったり", icon: "☕", text: "焼きたてスコーンと紅茶でゆったり過ごした", fx: { happy: 8 }, synergy: { building: "cafe", fx: { g: 400, happy: 7 }, note: "カフェ経営ボーナス +400G＆❤️+7！" }, theme: "sunny", badge: "❤️+8", anim: "heart" },
    { name: "運試し！", icon: "🎲", text: "きらめく星の運試しマスだ！", again: true, theme: "pink", badge: "もう1回！", anim: "dice" },
    { name: "猫に全財産を貢いだ！", icon: "🐱", text: "猫がじっとこちらを見ている。気づいたら全財産を貢いでいた。猫は満足そうに去っていった。心は満たされた", fx: { gSet: 0, happy: 30 }, bad: true, theme: "pink", badge: "全財産没収／❤️+30", anim: "spend" },
    { name: "魔法の森でアイテムゲット", icon: "🪄", text: "魔法の森で不思議なアイテムを拾った", fx: { luck: 10 }, theme: "sky", badge: "🍀+10", anim: "luck" },
    { name: "突然のトラブル…", icon: "⚠️", text: "お気に入りの傘が風に飛ばされた！どうする？", choice: [
      { label: "新しい可愛い傘を買う（-400G / ❤️+5）", fx: { g: -400, happy: 5 }, result: "お気に入りの傘が見つかって逆にハッピー！" },
      { label: "レインコートで乗り切る（-150G）", fx: { g: -150 }, result: "出費を最小限におさえた！" }
    ], theme: "lavender", badge: "2択ハプニング", anim: "spend" },
    { name: "ゲームで生きていく", icon: "🕹️", text: "ゲームの腕が認められて配信が大人気に！", fx: { skill: 10, happy: 5, g: 400 }, job: { name: "人気配信者", salary: 250 }, theme: "sky", badge: "⭐+10 / +400G", anim: "skill" },
    { name: "世界一周の旅に出る", icon: "✈️", text: "世界を回って見聞と感動が広がった", fx: { g: -800, happy: 20 }, theme: "pink", badge: "❤️+20", anim: "heart" },
    { name: "宇宙人にスカウトされる！", icon: "👽", text: "UFOに乗せてもらって一気にワープ！", move: 3, theme: "sky", badge: "3マス進む！", anim: "warp" },
    { name: "運命の出会い…♡", icon: "💘", text: "忘れられない素敵な出会いと小さなお守りをもらった", fx: { happy: 20 }, treasure: "cat_bell", theme: "pink", badge: "お宝＆❤️+20", anim: "treasure" },
    { name: "大金持ちになるチャンス！", icon: "🎰", text: "一攫千金ルーレット！ サイコロで4以上なら大成功", dice: { threshold: 4, winFx: { g: 2000 }, loseFx: { g: -500 }, winText: "大成功！ お金がざっくざく", loseText: "失敗…手数料を取られた" }, theme: "sunny", badge: "4以上で+2,000G", anim: "dice" },
    { name: "謎の遺跡でお宝発見", icon: "🏺", text: "遺跡の奥で古代の財宝を見つけた", fx: { g: 800 }, theme: "sunny", badge: "+800G", anim: "coin" },
    { name: "心のメンテナンス", icon: "🛀", text: "ゆっくりお風呂に入ってリフレッシュ。いい香りの茶器もゲット", fx: { happy: 10 }, treasure: "dokudami_tea", theme: "mint", badge: "お宝＆❤️+10", anim: "treasure" },
    { name: "ドクダミの呪い…", icon: "🌿", text: "ドクダミの強烈な香りに包まれて道に迷った！", move: -3, theme: "lavender", badge: "3マス戻る", anim: "curse" },
    { name: "未来を占う", icon: "🔮", text: "占い師が未来をのぞいている。予言を信じる？", choice: [
      { label: "いい予言を信じる", fx: { luck: 15 }, result: "「大吉」の言葉で運が開けた気がする" },
      { label: "信じない", fx: { skill: 5 }, result: "自分の力で切り開くことにした" }
    ], theme: "lavender", badge: "2択", anim: "choice" },
    { name: "一生のんびりスローライフ", icon: "🦥", text: "森のベンチでお昼寝。四つ葉のしおりを見つけたよ", fx: { happy: 10, skill: -5 }, treasure: "clover_charm", theme: "mint", badge: "お宝＆❤️+10", anim: "treasure" },
    { name: "幽霊屋敷で肝試し…！", icon: "👻", text: "怖かったけど、度胸と笑い話が手に入った", fx: { luck: -10, happy: 10 }, theme: "lavender", badge: "❤️+10 / 🍀-10", anim: "curse" },
    { name: "別荘地セール！", icon: "🏡", text: "すてきな土地のセールを発見。投資してみる？", choice: [
      { label: "思い切って購入する（-1,000G / ❤️+20／土地が資産に）", fx: { g: -1000, happy: 20, luck: 5 }, land: 1, result: "理想の暮らしに一歩近づいた！土地は資産になるよ" },
      { label: "今回は見送って貯金する（+200G）", fx: { g: 200 }, result: "堅実に資金をキープした！" }
    ], theme: "mint", badge: "2択", anim: "choice" },
    { name: "海外旅行へ！", icon: "🧳", text: "南の島の風に吹かれて心もピカピカ", fx: { g: -600, happy: 15 }, theme: "sky", badge: "❤️+15", anim: "heart" },
    { name: "推しに認知される", icon: "🌟", text: "推しに名前を覚えてもらえた！奇跡の瞬間！", fx: { happy: 25, g: -200 }, theme: "pink", badge: "❤️+25", anim: "heart" },
    { name: "資格を取る", icon: "📜", text: "コツコツ勉強の成果で難関資格ゲット！", fx: { skill: 15, g: -300 }, theme: "sky", badge: "⭐+15", anim: "skill" },
    { name: "宝くじが当たる！", icon: "🎫", text: "なんと宝くじが大当たり！", fx: { g: 1500, luck: -5 }, theme: "sunny", badge: "+1,500G", anim: "coin" },
    { name: "ドクダミ畑に迷い込む", icon: "🌿", text: "白い花が咲き誇るドクダミ畑で一休み", rest: true, theme: "lavender", badge: "1回休み", anim: "rest" },
    { name: "転職する", icon: "💼", text: "新しいキャリアのチャンス！どちらを選ぶ？", choice: [
      { label: "ベンチャー企業（+1,000G / ❤️-10／給料日+400G）", fx: { g: 1000, happy: -10 }, job: { name: "ベンチャー企業", salary: 400 }, result: "忙しいけど収入大幅アップ！給料日が楽しみ" },
      { label: "のんびり企業（❤️+10 / +300G／給料日+100G）", fx: { happy: 10, g: 300 }, job: { name: "のんびり企業", salary: 100 }, result: "穏やかな毎日が始まった。給料は控えめ" }
    ], theme: "sky", badge: "キャリア2択", anim: "choice" },
    { name: "猫カフェで癒やされる", icon: "🐈", text: "もふもふの猫たちに囲まれて至福の時間", fx: { happy: 10, g: -200 }, synergy: { building: "catland", fx: { happy: 10, luck: 5 }, note: "ねこねこランド連携で ❤️+10＆🍀+5！" }, theme: "pink", badge: "❤️+10", anim: "heart" },
    { name: "副業が当たる", icon: "💻", text: "副業の仕事がうまく回り始めた！", fx: { g: 700, skill: 5 }, synergy: { building: "atelier", fx: { g: 600 }, note: "アトリエ連携でさらに +600G！" }, theme: "sunny", badge: "+700G / ⭐+5", anim: "coin" },
    { name: "台風で足止め", icon: "🌀", text: "台風が過ぎるまでお家でホットココア", rest: true, theme: "lavender", badge: "1回休み", anim: "rest" },
    { name: "恩師と再会", icon: "🎓", text: "恩師の言葉で背中を押された。星詠みのオーブを譲ってもらった！", fx: { skill: 10, happy: 5 }, treasure: "star_orb", theme: "sky", badge: "お宝＆⭐+10", anim: "treasure" },
    { name: "クジラのいる海辺へ", icon: "🐳", text: "青いクジラが歌う貝殻を届けてくれた！", fx: { luck: 10, happy: 10 }, treasure: "whale_shell", theme: "sky", badge: "お宝＆🍀+10", anim: "treasure" },
    { name: "衝動買い！", icon: "🛍️", text: "キラキラの限定品に一目惚れ！", fx: { g: -500, happy: 12 }, theme: "pink", badge: "❤️+12", anim: "spend" },
    { name: "星空キャンプ", icon: "⛺", text: "満天の星空の下、焚き火を囲んで語った", fx: { happy: 12, luck: 5 }, theme: "mint", badge: "❤️+12 / 🍀+5", anim: "luck" },
    { name: "ゴールまであと少し…！", icon: "✨", text: "お城の鐘が聞こえる！ひみつの鍵を手に入れた", fx: { luck: 8, g: 400 }, treasure: "dream_key", theme: "sunny", badge: "お宝＆+400G", anim: "treasure" },
    { name: "GOAL", icon: "🏁", text: "あなただけの素敵な人生ゴール！", theme: "pink", badge: "エンディング", anim: "goal" }
  ];
  // 60マス版の拡張マス（40マス列の途中に2個ずつ差し込む）
  const LIFE_EXTRA = [
    { name: "占いが大当たり", icon: "🔯", text: "占いの結果がことごとく当たった", fx: { luck: 15 }, theme: "lavender", badge: "🍀+15", anim: "luck" },
    { name: "推しのライブ最前列", icon: "🎤", text: "最前列で推しを見られた！神席すぎ！", fx: { happy: 20, g: -400 }, theme: "pink", badge: "❤️+20", anim: "heart" },
    { name: "引っ越し", icon: "📦", text: "新しい部屋で気分一新", fx: { happy: 5, g: -300 }, theme: "mint", badge: "❤️+5", anim: "spend" },
    { name: "懐かしのゲームにハマる", icon: "👾", text: "昔のゲームを遊び直して腕と笑顔が戻った", fx: { skill: 5, happy: 5 }, theme: "sky", badge: "⭐+5 / ❤️+5", anim: "skill" },
    { name: "野良猫がついてくる", icon: "🐈", text: "帰り道、可愛い白猫がついてきた", fx: { happy: 10 }, theme: "pink", badge: "❤️+10", anim: "heart" },
    { name: "臨時収入", icon: "💴", text: "思いがけない臨時収入ゲット！", fx: { g: 600 }, theme: "sunny", badge: "+600G", anim: "coin" },
    { name: "スマホを落とす", icon: "📱", text: "画面がバキバキに…修理代が痛い", fx: { g: -350 }, theme: "lavender", badge: "-350G", anim: "spend" },
    { name: "星に願いを", icon: "🌠", text: "流れ星に願いをかけた", fx: { luck: 10 }, theme: "sky", badge: "🍀+10", anim: "luck" },
    { name: "手作り市で売れる", icon: "🧶", text: "手作りの品が飛ぶように売れた！", fx: { g: 400, skill: 5 }, theme: "mint", badge: "+400G / ⭐+5", anim: "coin" },
    { name: "ドクダミ茶を飲まされる", icon: "🍵", text: "健康にはいいらしいけど…クセがつよい", fx: { happy: -10 }, theme: "lavender", badge: "❤️-10", anim: "curse" },
    { name: "散歩で四つ葉", icon: "🍀", text: "四つ葉のクローバーを見つけた", fx: { luck: 10, happy: 5 }, theme: "mint", badge: "🍀+10", anim: "luck" },
    { name: "昔の友達から連絡", icon: "💌", text: "懐かしい友達から嬉しい便りが届いた", fx: { happy: 10 }, theme: "pink", badge: "❤️+10", anim: "heart" },
    { name: "棚ぼた", icon: "🎁", text: "棚からぼたもち、臨時のおすそ分け", fx: { g: 300 }, theme: "sunny", badge: "+300G", anim: "coin" },
    { name: "読書の秋", icon: "📚", text: "本の世界に没頭して知識が増えた", fx: { skill: 10 }, theme: "sky", badge: "⭐+10", anim: "skill" },
    { name: "猫に起こされる", icon: "🐱", text: "朝5時に猫に起こされて二度寝できない（幸せ）", rest: true, theme: "pink", badge: "1回休み", anim: "rest" },
    { name: "謎の手紙", icon: "✉️", text: "手紙の地図をたどったら近道だった！", move: 3, theme: "sky", badge: "3マス進む", anim: "warp" },
    { name: "物置からお宝", icon: "🗝️", text: "物置の奥から黄金の王冠が出てきた！", fx: { g: 500 }, treasure: "crown", theme: "sunny", badge: "お宝＆+500G", anim: "treasure" },
    { name: "健康診断オールA", icon: "🩺", text: "健康そのもの！と太鼓判を押された", fx: { happy: 10 }, theme: "mint", badge: "❤️+10", anim: "heart" },
    { name: "推し活遠征", icon: "🚄", text: "遠征先で最高のライブだった！", fx: { g: -700, happy: 20 }, theme: "pink", badge: "❤️+20", anim: "heart" },
    { name: "小さな奇跡", icon: "🌈", text: "雨上がりに二重の虹！虹色クリスタルを拾った", fx: { luck: 15, happy: 5 }, treasure: "rainbow_gem", theme: "sunny", badge: "お宝＆🍀+15", anim: "treasure" }
  ];
  // 60マス版：この base インデックスの直後に拡張マスを2個ずつ差し込む（計+20）
  const LIFE_INSERT_AFTER = [3, 7, 11, 15, 19, 23, 27, 31, 35, 38];
  function buildLifeSpaces(size) {
    if (size !== 60) return LIFE_BASE;
    const out = [];
    let e = 0;
    LIFE_BASE.forEach((s, i) => {
      out.push(s);
      if (LIFE_INSERT_AFTER.indexOf(i) >= 0) { out.push(LIFE_EXTRA[e]); out.push(LIFE_EXTRA[e + 1]); e += 2; }
    });
    return out;
  }
  // ランダム盤面の抽選プールに入る新マス（お金を使う/増やすメリット系）
  const LIFE_NEW_SPACES = [
    { name: "給料日ボーナス", icon: "💴", text: "待ちに待った給料日！ボーナスも付いた", salary: true, theme: "sunny", badge: "給料ゲット", anim: "coin" },
    { name: "投資チャレンジ", icon: "📈", text: "余ったお金を投資してみる？", choice: [
      { label: "思い切って投資（-600G）", fx: { g: -600, luck: 5 }, result: "投資先が伸びて資産の勉強にもなった" },
      { label: "貯金に回す（+200G）", fx: { g: 200 }, result: "堅実に貯金した" }
    ], theme: "sky", badge: "2択", anim: "choice" },
    { name: "家賃収入", icon: "🏠", text: "建てた建物や土地から家賃が入ってきた", rent: true, theme: "mint", badge: "家賃収入", anim: "coin" },
    { name: "副業拡大", icon: "🚀", text: "副業が軌道に乗ってきた。どう広げる？", choice: [
      { label: "事業化する（-500G／給料日+300G）", fx: { g: -500, skill: 5 }, job: { name: "副業経営者", salary: 300 }, result: "副業が本業級の収入になった！" },
      { label: "今のペースで続ける（+400G）", fx: { g: 400, happy: 5 }, result: "無理なく副収入が続いている" }
    ], theme: "sky", badge: "2択", anim: "choice" },
    { name: "引っ越しアップグレード", icon: "🏡", text: "住み心地のいい部屋へ引っ越した", fx: { g: -400, happy: 15 }, theme: "mint", badge: "❤️+15", anim: "heart" },
    { name: "資格更新＆昇給", icon: "📜", text: "資格を更新したら給料に反映された", fx: { skill: 8, g: 300 }, theme: "sky", badge: "⭐+8 / +300G", anim: "skill" },
    { name: "株式の配当金", icon: "💹", text: "持っていた株から配当金が振り込まれた", dividend: true, theme: "sunny", badge: "配当金", anim: "coin" },
    { name: "株が急騰！", icon: "🚀", text: "保有銘柄が話題になって株価が跳ね上がった！", stockShock: 1.6, theme: "sunny", badge: "株価↑↑", anim: "coin" },
    { name: "株が暴落！", icon: "📉", text: "市場が荒れて株価が急落した…", stockShock: 0.55, bad: true, theme: "lavender", badge: "株価↓↓", anim: "curse" },
    { name: "フリマで売れる", icon: "🛒", text: "不用品をフリマに出したら飛ぶように売れた", fx: { g: 450, happy: 5 }, theme: "sunny", badge: "+450G", anim: "coin" },
    { name: "スキル講座を受講", icon: "🎓", text: "気になっていた講座を受けてみた", choice: [
      { label: "本気で学ぶ（-400G / ⭐+15）", fx: { g: -400, skill: 15 }, result: "スキルがぐんと伸びて給料にも効きそう" },
      { label: "無料動画で済ます（⭐+5）", fx: { skill: 5 }, result: "ゆるく学んでリフレッシュ" }
    ], theme: "lavender", badge: "2択", anim: "choice" },
    { name: "土地セール再び", icon: "🌄", text: "値上がりしそうな土地のセール情報が来た", choice: [
      { label: "土地を買う（-800G／土地が資産に）", fx: { g: -800, luck: 5 }, land: 1, result: "土地オーナーになった！資産が増えた" },
      { label: "見送る（❤️+5）", fx: { happy: 5 }, result: "今回は様子見にした" }
    ], theme: "mint", badge: "2択", anim: "choice" },
    { name: "ボーナス支給", icon: "🎁", text: "頑張りが認められてボーナスが出た！", fx: { g: 900, happy: 10 }, theme: "sunny", badge: "+900G", anim: "coin" },
    { name: "お店を開く", icon: "🏪", text: "小さなお店を開くチャンスが来た", choice: [
      { label: "開業する（-700G／給料日+350G）", fx: { g: -700, happy: 10 }, job: { name: "お店のオーナー", salary: 350 }, result: "自分のお店がオープンした！" },
      { label: "まだ早いと見送る（+200G）", fx: { g: 200 }, result: "資金を温存した" }
    ], theme: "pink", badge: "2択", anim: "choice" },
    // ---- 悪いマス（本家らしく良いマスと交互くらいに。保険が効く） ----
    { name: "家電が壊れる", icon: "🔌", text: "洗濯機が突然止まった。修理代が痛い…", fx: { g: -450, happy: -5 }, bad: true, theme: "lavender", badge: "-450G", anim: "spend" },
    { name: "風邪を引く", icon: "🤒", text: "熱が出て寝込んだ。薬代もかかる…", fx: { g: -200, happy: -10 }, rest: true, bad: true, theme: "lavender", badge: "1回休み", anim: "rest" },
    { name: "財布を落とす", icon: "👛", text: "財布を落としてしまった。中身が…", fx: { g: -600, happy: -8 }, bad: true, theme: "lavender", badge: "-600G", anim: "curse" },
    { name: "寝坊して遅刻", icon: "⏰", text: "寝坊して大事な予定に遅刻した…", move: -2, fx: { happy: -5 }, bad: true, theme: "lavender", badge: "2マス戻る", anim: "curse" },
    { name: "推しの炎上", icon: "🔥", text: "推しが炎上して心がざわつく…", fx: { happy: -15 }, bad: true, theme: "lavender", badge: "❤️-15", anim: "curse" },
    { name: "スマホ水没", icon: "📱", text: "スマホを水に落とした。修理か買い替えか…", fx: { g: -500, happy: -5 }, bad: true, theme: "lavender", badge: "-500G", anim: "spend" },
    { name: "税金の支払い", icon: "🧾", text: "税金の納付書が届いた。払うしかない…", fx: { g: -700 }, bad: true, theme: "lavender", badge: "-700G", anim: "spend" },
    { name: "車検の時期", icon: "🚗", text: "車検と整備でまとまった出費になった", fx: { g: -550, happy: -3 }, bad: true, theme: "lavender", badge: "-550G", anim: "spend" },
    { name: "ドクダミ増殖", icon: "🌿", text: "庭のドクダミが大増殖して道をふさいだ！", move: -3, fx: { happy: -5 }, bad: true, theme: "lavender", badge: "3マス戻る", anim: "curse" },
    { name: "引っ越し費用", icon: "📦", text: "急な引っ越しで初期費用がかさんだ", fx: { g: -650, happy: -5 }, bad: true, theme: "lavender", badge: "-650G", anim: "spend" }
  ];
  // 悪いマス判定（ランダム盤面のバランス用）
  function isBadLifeSpace(sp) {
    if (!sp) return false;
    if (sp.bad) return true;
    if (typeof sp.move === "number" && sp.move < 0) return true;
    if (sp.rest) return true;
    if (sp.fx && (typeof sp.fx.gSet === "number" || (sp.fx.g || 0) <= -400 || (sp.fx.happy || 0) <= -10)) return true;
    return false;
  }
  // ランダム盤面：中間マスをプールから抽選する（START/GOAL固定）。
  // ソロはURLの ?seed=xxxx で固定する（同じseedなら同じ抽選結果。リロード・共有で不変）。
  // seedが無い既存の保存盤面はそのまま使い、新規開始/リセットでseedを発行する。
  function randomBoardKey(size) { return "dokudamiLifeRandomBoard:" + size; }
  function shuffleArr(arr, rng) {
    const rand = rng || Math.random;
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function generateRandomBoardNames(size, rng) {
    const need = size - 2;
    const all = LIFE_BASE.slice(1, -1).concat(LIFE_EXTRA, LIFE_NEW_SPACES);
    const badPool = shuffleArr(all.filter(isBadLifeSpace), rng);
    const goodPool = shuffleArr(all.filter((sp) => !isBadLifeSpace(sp)), rng);
    // 本家らしく悪いマスは全体の2〜3割（40マスなら約10マス、60マスなら約15マス）
    const badTarget = Math.min(badPool.length, Math.round(need * 0.26));
    const caps = { rest: 4, moveBack: 3, again: 2, dice: 3, choice: 10 };
    const counts = { rest: 0, moveBack: 0, again: 0, dice: 0, choice: 0 };
    const picked = [];
    const kindOf = (sp) => sp.rest ? "rest" : (typeof sp.move === "number" && sp.move < 0) ? "moveBack"
      : sp.again ? "again" : sp.dice ? "dice" : sp.choice ? "choice" : "";
    const tryPick = (sp, force) => {
      if (picked.length >= need || picked.indexOf(sp.name) >= 0) return false;
      const k = kindOf(sp);
      if (!force && k && counts[k] >= caps[k]) return false;
      if (k) counts[k]++;
      picked.push(sp.name);
      return true;
    };
    // 建物の解放マスを各建物1つずつ保証（解放できない建物が出ないように）
    const unlockMap = (window.NpcSolo && window.NpcSolo.BUILDING_UNLOCK_SPACES) || {};
    Object.keys(unlockMap).forEach((id) => {
      if (picked.some((n) => unlockMap[id].indexOf(n) >= 0)) return;
      const cands = shuffleArr(all.filter((sp) => unlockMap[id].indexOf(sp.name) >= 0), rng);
      if (cands.length) tryPick(cands[0], true);
    });
    // まず悪いマスを目標数まで（上限を守りつつ、足りなければ上限緩和）
    badPool.forEach((sp) => { if (picked.length < badTarget) tryPick(sp, false); });
    badPool.forEach((sp) => { if (picked.length < badTarget) tryPick(sp, true); });
    // 残りは良いマスで埋める
    goodPool.forEach((sp) => tryPick(sp, false));
    goodPool.forEach((sp) => tryPick(sp, true));
    badPool.forEach((sp) => tryPick(sp, true));
    return shuffleArr(picked, rng).slice(0, need);
  }
  // 新しいseedを発行してURLに載せ、そのseedで盤面を抽選する（新規開始/リセット時）
  function newRandomBoard(size) {
    const sz = size || soloLifeSize();
    const seed = newBoardSeed();
    setUrlParams({ seed: seed });
    try {
      localStorage.setItem(randomBoardKey(sz),
        JSON.stringify(generateRandomBoardNames(sz, seededRng("life-solo:" + sz + ":" + seed))));
    } catch (e) {}
    Object.keys(lifeSpacesCache).forEach((k) => { delete lifeSpacesCache[k]; });
  }
  function randomBoardSpaces(size) {
    let names = null;
    const seed = urlBoardSeed();
    if (seed) {
      // URLのseedが正。同じseed＋同じマス数なら誰が開いても同じ盤面
      names = generateRandomBoardNames(size, seededRng("life-solo:" + size + ":" + seed));
      try { localStorage.setItem(randomBoardKey(size), JSON.stringify(names)); } catch (e) {}
    } else {
      try { names = JSON.parse(localStorage.getItem(randomBoardKey(size)) || "null"); } catch (e) { names = null; }
      if (!Array.isArray(names) || names.length !== size - 2) {
        // 保存盤面もseedも無い初回だけseedを発行してURLに固定する。
        // 既存の保存盤面がある間はseedを付けない（付けると盤面が変わってしまうため）
        const s = newBoardSeed();
        setUrlParams({ seed: s });
        names = generateRandomBoardNames(size, seededRng("life-solo:" + size + ":" + s));
        try { localStorage.setItem(randomBoardKey(size), JSON.stringify(names)); } catch (e) {}
      }
    }
    const byName = {};
    LIFE_BASE.concat(LIFE_EXTRA, LIFE_NEW_SPACES).forEach((sp) => { byName[sp.name] = sp; });
    const mid = names.map((n) => byName[n]).filter(Boolean);
    if (mid.length !== size - 2) return buildLifeSpaces(size);
    return [LIFE_BASE[0]].concat(mid, [LIFE_BASE[LIFE_BASE.length - 1]]);
  }
  // 旧盤面（10マス）は従来の lifeSpaces をそのままオブジェクト化して使う
  const LIFE_LEGACY = lifeSpaces.map((s) => ({ name: s[0], icon: s[1], text: s[2] }));
  const lifeSpacesCache = {};
  function lifeSpacesNow() {
    const size = lifeBoardSize();
    let inRoom = false;
    // セッション復帰前（初期描画）でも部屋盤面になるよう、保存セッションとURLも見る
    try {
      inRoom = roomActive() || roomLinkPending() ||
        !!sessionRoomCode("life") || !!urlRoomCode();
    } catch (e) { inRoom = false; }
    const useRandom = size !== 10 && !inRoom && randomBoardEnabled();
    const key = size + (useRandom ? ":random:" + (urlBoardSeed() || "saved") : ":fixed");
    if (!lifeSpacesCache[key]) {
      lifeSpacesCache[key] = size === 10 ? LIFE_LEGACY
        : useRandom ? randomBoardSpaces(size) : buildLifeSpaces(size);
    }
    return lifeSpacesCache[key];
  }
  // くねくね一本道の座標生成（6列グリッド互換用＋自由曲線座標用）
  const LIFE_WAVE_SPANS = [[1, 6], [6, 2], [2, 6], [6, 1], [1, 5], [5, 1]];
  function lifeWavePath(count) {
    const path = [];
    let row = 0;
    while (path.length < count) {
      const span = LIFE_WAVE_SPANS[row % LIFE_WAVE_SPANS.length];
      const step = span[1] >= span[0] ? 1 : -1;
      for (let c = span[0]; ; c += step) {
        path.push([row + 1, c]);
        if (path.length >= count || c === span[1]) break;
      }
      row++;
    }
    return path;
  }
  const LIFE_CURVE_40 = [
    [9, 17], [22, 13], [36, 17], [51, 13], [66, 17], [81, 14], [91, 21],
    [91, 35], [81, 47], [67, 51], [52, 47], [37, 51], [22, 47], [11, 53],
    [10, 67], [19, 81], [34, 85], [49, 81], [64, 85], [79, 81], [90, 86]
  ];
  const LIFE_CURVE_60 = [
    [9, 11], [23, 8], [38, 12], [53, 8], [68, 12], [83, 9], [91, 16],
    [89, 28], [76, 35], [61, 31], [46, 35], [31, 31], [17, 35], [9, 43],
    [11, 54], [26, 61], [41, 57], [56, 61], [71, 57], [85, 61], [91, 70],
    [85, 81], [70, 86], [55, 82], [40, 86], [25, 82], [11, 88]
  ];
  const lifeCurveCache = {};
  function lifeFreePath(count) {
    if (lifeCurveCache[count]) return lifeCurveCache[count];
    const is60 = count > 45;
    const waypoints = is60 ? LIFE_CURVE_60 : LIFE_CURVE_40;
    const yScale = is60 ? 1.18 : 0.98;
    const catmull = (p0, p1, p2, p3, t) => {
      const t2 = t * t, t3 = t2 * t;
      return [
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      ];
    };
    const dense = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const p0 = waypoints[Math.max(0, i - 1)];
      const p1 = waypoints[i];
      const p2 = waypoints[i + 1];
      const p3 = waypoints[Math.min(waypoints.length - 1, i + 2)];
      for (let s = 0; s < 24; s++) dense.push(catmull(p0, p1, p2, p3, s / 24));
    }
    dense.push(waypoints[waypoints.length - 1]);
    const cum = [0];
    for (let i = 1; i < dense.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], (dense[i][1] - dense[i - 1][1]) * yScale));
    }
    const total = cum[cum.length - 1];
    const out = [];
    for (let k = 0; k < count; k++) {
      const target = count > 1 ? (k / (count - 1)) * total : 0;
      let idx = cum.findIndex((c) => c >= target);
      if (idx <= 0) idx = 1;
      const prev = cum[idx - 1], next = cum[idx];
      const r = next === prev ? 0 : (target - prev) / (next - prev);
      out.push({
        x: dense[idx - 1][0] + (dense[idx][0] - dense[idx - 1][0]) * r,
        y: dense[idx - 1][1] + (dense[idx][1] - dense[idx - 1][1]) * r
      });
    }
    lifeCurveCache[count] = out;
    return out;
  }
  function soloLifeSize() {
    try { return localStorage.getItem("dokudamiLifeSize") === "60" ? 60 : 40; } catch (e) { return 40; }
  }
  // 現在の人生版の盤面サイズ。部屋モードでは部屋設定が優先される。
  // 部屋設定に board_size が無い部屋は v2 より前の旧盤面（10マス）として扱う
  // （サーバー側のゴール判定と揃えるための後方互換）。
  function lifeBoardSize() {
    const v = roomView();
    if (v && v.active) {
      const bs = v.settings && v.settings.board_size;
      if (bs === 60) return 60;
      if (bs === 40) return 40;
      return 10;
    }
    return soloLifeSize();
  }
  function lifeLast() { return lifeSpacesNow().length - 1; }
  function lifeLastFromSettings(settings) {
    const bs = settings && settings.board_size;
    if (bs === 60) return 59;
    if (bs === 40) return 39;
    return 9;
  }
  function fmtNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  // ステータスの範囲クランプ（Gは0以上、幸福度・スキル・運は0〜999）
  function clampLifeStats(s) {
    const src = s && typeof s === "object" ? s : {};
    const num = (v) => (typeof v === "number" && isFinite(v)) ? Math.floor(v) : 0;
    const c999 = (v) => Math.max(0, Math.min(999, num(v)));
    return { g: Math.max(0, num(src.g)), happy: c999(src.happy), skill: c999(src.skill), luck: c999(src.luck) };
  }
  const LIFE_LAND_VALUE = 1500;
  // 株・保険（ソロ/NPCのみ。部屋では使わない）
  let lifeStockPrice = 500;
  let lifeStockPrevPrice = 500;
  function stockPriceNow() {
    return (window.NpcSolo && window.NpcSolo.clampStockPrice)
      ? window.NpcSolo.clampStockPrice(lifeStockPrice) : Math.max(100, Math.min(2000, lifeStockPrice || 500));
  }
  function setStockPrice(price) {
    lifeStockPrevPrice = stockPriceNow();
    lifeStockPrice = (window.NpcSolo && window.NpcSolo.clampStockPrice)
      ? window.NpcSolo.clampStockPrice(price) : Math.max(100, Math.min(2000, Math.round((price || 500) / 10) * 10));
    return lifeStockPrice;
  }
  // プレイヤーの手番ごとに株価が動く
  function walkStockPrice() {
    if (roomActive()) return;
    const before = stockPriceNow();
    const after = (window.NpcSolo && window.NpcSolo.nextStockPrice)
      ? window.NpcSolo.nextStockPrice(before) : before;
    setStockPrice(after);
    if (after !== before && ((life.stocks || 0) > 0 || npcGame.npcs.some((n) => (n.stocks || 0) > 0))) {
      pushLifeRecentEvent(after > before ? "📈" : "📉", "株価が動いた",
        fmtNum(before) + "G → " + fmtNum(after) + "G");
    }
    updateStockUI();
  }
  function calcLifeAsset(stats, buildings, treasures, land, stocks) {
    let total = (stats && typeof stats.g === "number") ? stats.g : 0;
    (buildings || []).forEach((id) => { if (LIFE_BUILDING_MAP[id]) total += LIFE_BUILDING_MAP[id].value; });
    (treasures || []).forEach((id) => { if (LIFE_TREASURE_MAP[id]) total += LIFE_TREASURE_MAP[id].value; });
    total += (land || 0) * LIFE_LAND_VALUE;
    total += (stocks || 0) * stockPriceNow();
    return total;
  }
  // 保険金チェック（プレイヤー用）。下りたら notes に足す
  function claimLifeInsurance(notes, bad) {
    if (!bad || roomActive() || !life.insured) return 0;
    const payout = (window.NpcSolo && window.NpcSolo.claimInsurance)
      ? window.NpcSolo.claimInsurance(life) : 0;
    if (payout > 0 && notes) notes.push("🛡️ 保険金が下りた！（+" + fmtNum(payout) + "G／保険はここで終了）");
    return payout;
  }
  // 建物の解放（ソロ/NPCのみ。部屋では従来通り最初から買える）
  function buildingUnlocked(id) {
    if (roomActive()) return true;
    return (life.buildings || []).includes(id) || (life.unlockedBuildings || []).includes(id);
  }
  // 解放モーダルのキュー。イベントモーダルを閉じた後に出す（重ねない）。
  // 複数同時解放は順番に1つずつ。NPCの解放ではここを通らないので出ない。
  const unlockModalQueue = [];
  function checkBuildingUnlock(space, notes) {
    if (!space || roomActive() || !window.NpcSolo || !window.NpcSolo.unlockBuildingsForSpace) return [];
    const fresh = window.NpcSolo.unlockBuildingsForSpace(life, space.name);
    fresh.forEach((id) => {
      const b = LIFE_BUILDING_MAP[id];
      if (!b) return;
      const line = "🔓 「" + b.name + "」が解放されたよ！コレクション（マイタウン）からいつでも建てられるよ（" + fmtNum(b.cost) + "G）";
      if (notes) notes.push(line);
      pushLifeRecentEvent("🔓", "建物が解放された", b.name + "（" + fmtNum(b.cost) + "G）がマイタウンで建築可能になった");
      // 解放モーダルで案内するので、ガイドトーストは出さない（二重通知防止）。
      // 「建てられるようになった」案内も一旦止め、買えないまま後回しにしたら再開する。
      if (typeof buildingHintNotified !== "undefined") buildingHintNotified.add(id);
      if (!(life.buildings || []).includes(id) && !unlockModalQueue.includes(id)) unlockModalQueue.push(id);
    });
    return fresh;
  }
  function showNextUnlockModal(onDone) {
    const done = typeof onDone === "function" ? onDone : () => {};
    while (unlockModalQueue.length && (life.buildings || []).includes(unlockModalQueue[0])) unlockModalQueue.shift();
    if (!unlockModalQueue.length || roomActive() || !document.body || typeof document.body.appendChild !== "function") {
      unlockModalQueue.length = 0;
      done();
      return;
    }
    const id = unlockModalQueue.shift();
    const b = LIFE_BUILDING_MAP[id];
    if (!b) { showNextUnlockModal(done); return; }
    let modal = $("unlockBuildingModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "unlockBuildingModal";
      modal.className = "modal-backdrop unlock-building-backdrop";
      modal.innerHTML =
        '<section class="roulette-modal unlock-building-modal" role="dialog" aria-modal="true" aria-labelledby="unlockBuildingTitle">' +
        '<button class="modal-close" type="button" id="unlockBuildingClose" aria-label="閉じる">×</button>' +
        '<p class="eyebrow">BUILDING UNLOCKED</p>' +
        '<div class="unlock-building-icon" id="unlockBuildingIcon" aria-hidden="true"></div>' +
        '<h2 id="unlockBuildingTitle"></h2>' +
        '<p id="unlockBuildingDesc"></p>' +
        '<div class="unlock-building-meta" id="unlockBuildingMeta"></div>' +
        '<button class="primary-button" type="button" id="unlockBuildingBuyBtn"></button>' +
        '<button class="ghost-button" type="button" id="unlockBuildingLaterBtn">あとで</button>' +
        '<p class="unlock-building-note">あとでコレクション（マイタウン）からいつでも購入できるよ</p>' +
        '</section>';
      document.body.appendChild(modal);
    }
    const afford = life.stats.g >= b.cost;
    const after = life.stats.g - b.cost;
    if ($("unlockBuildingIcon")) $("unlockBuildingIcon").textContent = b.icon;
    if ($("unlockBuildingTitle")) $("unlockBuildingTitle").textContent = "🔓 " + b.name + "が解放されたよ！";
    if ($("unlockBuildingDesc")) $("unlockBuildingDesc").textContent = b.desc || "";
    if ($("unlockBuildingMeta")) {
      $("unlockBuildingMeta").textContent =
        "価格 " + fmtNum(b.cost) + "G ／ 資産価値 " + fmtNum(b.value) + "G" +
        (fxSummaryText(b.fx) ? " ／ " + fxSummaryText(b.fx) : "") +
        " ／ 所持金 " + fmtNum(life.stats.g) + "G" +
        (afford ? "（建てたら残り " + fmtNum(after) + "G）" : "（あと " + fmtNum(b.cost - life.stats.g) + "G 必要）");
    }
    const buyBtn = $("unlockBuildingBuyBtn");
    if (buyBtn) {
      buyBtn.disabled = !afford;
      buyBtn.textContent = afford
        ? "今すぐ建てる（" + fmtNum(b.cost) + "G）"
        : "今すぐ建てる（あと " + fmtNum(b.cost - life.stats.g) + "G）";
      buyBtn.onclick = () => {
        modal.hidden = true;
        buyTownItem("building", id);
        showNextUnlockModal(done);
      };
    }
    const later = () => {
      modal.hidden = true;
      // 買えないまま後回しにしたら、貯まった時に「建てられるよ」案内を出す
      if (life.stats.g < b.cost && typeof buildingHintNotified !== "undefined") buildingHintNotified.delete(id);
      showNextUnlockModal(done);
    };
    if ($("unlockBuildingLaterBtn")) $("unlockBuildingLaterBtn").onclick = later;
    if ($("unlockBuildingClose")) $("unlockBuildingClose").onclick = later;
    modal.onclick = (e) => { if (e.target === modal) later(); };
    modal.hidden = false;
  }
  function lifeSalaryAmount(stats, job) {
    if (window.NpcSolo && window.NpcSolo.salaryAmount) return window.NpcSolo.salaryAmount(stats, job);
    return 200 + ((stats && stats.skill) || 0) * 10 + ((job && job.salary) || 0);
  }
  function lifeLuckThreshold(base, luck) {
    if (window.NpcSolo && window.NpcSolo.luckThreshold) return window.NpcSolo.luckThreshold(base, luck);
    let t = base || 4;
    if ((luck || 0) >= 35) t -= 1; else if ((luck || 0) < 5) t += 1;
    return Math.max(2, Math.min(6, t));
  }
  function lifeLuckEvent(luck) {
    if (window.NpcSolo && window.NpcSolo.luckEvent) return window.NpcSolo.luckEvent(luck);
    return null;
  }
  // マス効果（fx）を自分のステータスへ反映し、変化の説明リストを返す
  function applyLifeFx(fx) {
    if (!fx) return [];
    const notes = [];
    const st = { g: life.stats.g, happy: life.stats.happy, skill: life.stats.skill, luck: life.stats.luck };
    if (typeof fx.gSet === "number") { st.g = fx.gSet; notes.push("所持金が0になった！"); }
    const names = { g: "所持金", happy: "幸福度", skill: "スキル", luck: "運" };
    ["g", "happy", "skill", "luck"].forEach((k) => {
      if (typeof fx[k] === "number" && fx[k] !== 0) {
        st[k] += fx[k];
        notes.push(names[k] + " " + (fx[k] > 0 ? "+" : "") + (k === "g" ? fmtNum(fx[k]) + "G" : String(fx[k])));
      }
    });
    life.stats = clampLifeStats(st);
    return notes;
  }

  function lifeBuildingSpots(is60) {
    if (is60) {
      return {
        cottage: { x: 195, y: 228 },
        castle: { x: 468, y: 225 },
        atelier: { x: 240, y: 505 },
        cafe: { x: 410, y: 510 },
        catland: { x: 520, y: 790 }
      };
    }
    return {
      cottage: { x: 190, y: 278 },
      castle: { x: 468, y: 268 },
      atelier: { x: 230, y: 600 },
      cafe: { x: 355, y: 605 },
      catland: { x: 500, y: 595 }
    };
  }
  function lifeBuildingPercentPos(id) {
    const is60 = lifeBoardSize() > 45;
    const h = is60 ? 1180 : 980;
    const spot = lifeBuildingSpots(is60)[id] || { x: 500, y: h * 0.45 };
    return {
      xPct: ((spot.x + 32) / 1000) * 100,
      yPct: ((spot.y + 28) / h) * 100
    };
  }

  // エリア別の背景ワールド（広大なS字バンドの谷間に風景＋川と木の橋＋建築スポットを配置）
  let recentBuiltId = "";
  const buildingImgState = {}; // 建物イラストの読み込み状態（ok/ng/loading）
  const areaImgState = {}; // エリア風景イラストの読み込み状態（ok/ng/loading）
  function renderLifeScenery(justBuiltId) {
    const sc = $("lifeScenery");
    if (!sc) return;
    if (justBuiltId) recentBuiltId = justBuiltId;
    const is60 = lifeBoardSize() > 45;
    const vbH = is60 ? 1180 : 980;
    const spots = lifeBuildingSpots(is60);
    // 所有者：プレイヤー＋NPC（NPCが建てた建物もマップに出す）
    const buildingOwners = (id) => {
      const owners = [];
      if ((life.buildings || []).includes(id)) owners.push({ name: playerName(), img: "", isPlayer: true });
      try {
        if (npcGame.active && !roomActive()) {
          npcGame.npcs.forEach((n) => {
            if ((n.buildings || []).includes(id)) owners.push({ name: n.name, img: n.img, isPlayer: false });
          });
        }
      } catch (e) {}
      return owners;
    };
    const ownerFacesSvg = (owners) => {
      if (!owners.length) return "";
      const startX = 82 - owners.length * 19;
      const faces = owners.map((o, i) => {
        const x = startX + i * 19;
        const title = `<title>${String(o.name).replace(/[&<>"]/g, "")}の建物</title>`;
        if (o.isPlayer || !o.img || !window.NpcSolo) {
          return `<g transform="translate(${x},-58)">${title}<circle cx="9" cy="9" r="10" fill="#fff" stroke="#e6bfd2" stroke-width="1.6"/><text x="9" y="13.5" text-anchor="middle" font-size="11">🐱</text></g>`;
        }
        return `<g transform="translate(${x},-58)">${title}<circle cx="9" cy="9" r="10" fill="#fff" stroke="#e6bfd2" stroke-width="1.6"/><image href="${window.NpcSolo.npcImgUrl(o.img)}" x="-1" y="-1" width="20" height="20" preserveAspectRatio="xMidYMid slice"/></g>`;
      }).join("");
      return `<g class="scenery-owners">${faces}</g>`;
    };
    const lotOr = (id, label, svgBody) => {
      const sp = spots[id];
      const animCls = recentBuiltId === id ? " just-built" : "";
      const owners = buildingOwners(id);
      if (owners.length) {
        // 注意: CSSアニメーションのtransformはSVGのtransform属性を上書きするので、
        // 位置決めのtranslateは外側g、アニメーションは内側gに分ける（建物が原点に飛ぶバグ防止）
        const bName = (LIFE_BUILDING_MAP[id] && LIFE_BUILDING_MAP[id].name) || label;
        const labelW = Math.max(64, bName.length * 11 + 20);
        const backdrop = `<rect x="-26" y="-62" width="116" height="118" rx="18" fill="#ffffffd9" stroke="#e6bfd2" stroke-width="2"/>` +
          `<ellipse cx="32" cy="50" rx="42" ry="7" fill="#6b3d5422"/>`;
        const nameLabel = `<g><rect x="${32 - labelW / 2}" y="36" width="${labelW}" height="17" rx="8.5" fill="#fffaf2" stroke="#d99b66" stroke-width="1.6"/>` +
          `<text x="32" y="48" text-anchor="middle" font-size="10" font-weight="800" fill="#6b3e56">${bName}</text></g>`;
        if (buildingImgState[id] === "ok") {
          return `<g transform="translate(${sp.x},${sp.y})"><g class="scenery-building${animCls}">${backdrop}<image href="buildings/building-${id}.png" x="-18" y="-56" width="100" height="95" preserveAspectRatio="xMidYMax meet"/>${nameLabel}${ownerFacesSvg(owners)}</g></g>`;
        }
        if (!buildingImgState[id]) {
          buildingImgState[id] = "loading";
          const probe = new Image();
          probe.onload = () => { buildingImgState[id] = "ok"; renderLifeScenery(); };
          probe.onerror = () => { buildingImgState[id] = "ng"; };
          probe.src = `buildings/building-${id}.png`;
        }
        return `<g transform="translate(${sp.x},${sp.y})"><g class="scenery-building${animCls}">${backdrop}<g transform="translate(-10,-30) scale(1.6)">${svgBody}</g>${nameLabel}${ownerFacesSvg(owners)}</g></g>`;
      }
      return `<g class="scenery-lot" transform="translate(${sp.x},${sp.y})" opacity="0.72"><ellipse cx="32" cy="40" rx="40" ry="10" fill="#ffffffd8" stroke="#d1a6bd" stroke-dasharray="4 3" stroke-width="1.5"/><text x="32" y="43" text-anchor="middle" font-size="10" fill="#6b3e56" font-weight="800">🌱 ${label}</text></g>`;
    };
    const areaLayer = [];
    const areaBg = (id, cx, cy, w, h, fallback) => {
      if (areaImgState[id] === "ok") {
        areaLayer.push(`<image class="scenery-area-img" href="areas/area-${id}.png" x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet" opacity="0.92"/>`);
        return "";
      }
      if (!areaImgState[id]) {
        areaImgState[id] = "loading";
        const probe = new Image();
        probe.onload = () => { areaImgState[id] = "ok"; renderLifeScenery(); };
        probe.onerror = () => { areaImgState[id] = "ng"; };
        probe.src = `areas/area-${id}.png`;
      }
      areaLayer.push(fallback);
      return "";
    };
    const signBoard = (x, y, text, accent) => `
      <g transform="translate(${x},${y})">
        <rect x="-62" y="-12" width="124" height="23" rx="9" fill="#fffaf2" stroke="${accent || '#c49368'}" stroke-width="2"/>
        <text x="0" y="3.5" text-anchor="middle" font-size="10.5" font-weight="800" fill="#4f2f40">${text}</text>
      </g>`;
    const castleSvg = lotOr("castle", "魔法のお城", `
      <rect x="6" y="22" width="56" height="30" rx="6" fill="#fff6fb" stroke="#d89ab8" stroke-width="2"/>
      <polygon points="8,22 18,3 28,22" fill="#f39ec0"/><polygon points="24,22 34,-2 44,22" fill="#a8c9f7"/><polygon points="40,22 50,5 60,22" fill="#f7c873"/>
      <rect x="28" y="34" width="12" height="18" rx="6" fill="#d89ab8"/><circle cx="34" cy="14" r="3.5" fill="#ffe169"/>
    `);
    const atelierSvg = lotOr("atelier", "アトリエ", `
      <rect x="6" y="18" width="48" height="26" rx="5" fill="#fffaf0" stroke="#d9b26f" stroke-width="2"/>
      <polygon points="2,20 30,2 58,20" fill="#a8d5ba" stroke="#6aa583" stroke-width="2"/>
      <circle cx="30" cy="31" r="6.5" fill="#ffd166"/><rect x="12" y="25" width="9" height="10" rx="2" fill="#9dd6f5"/>
    `);
    const cafeSvg = lotOr("cafe", "カフェ", `
      <rect x="6" y="18" width="48" height="26" rx="5" fill="#fff7ed" stroke="#d48c70" stroke-width="2"/>
      <path d="M2,20 L30,4 L58,20 Z" fill="#f08080" stroke="#c85a5a" stroke-width="2"/>
      <rect x="11" y="15" width="38" height="7" rx="2" fill="#ffe0b2"/><rect x="24" y="26" width="12" height="18" rx="3" fill="#b56549"/>
    `);
    const cottageSvg = lotOr("cottage", "コテージ", `
      <rect x="8" y="20" width="46" height="24" rx="5" fill="#fffdf6" stroke="#b68d65" stroke-width="2"/>
      <polygon points="4,21 31,4 58,21" fill="#9cd3a7" stroke="#68a774" stroke-width="2"/>
      <rect x="25" y="28" width="12" height="16" rx="2" fill="#b68d65"/><rect x="41" y="6" width="7" height="12" fill="#e29578"/>
    `);
    const catlandSvg = lotOr("catland", "ねこ広場", `
      <ellipse cx="32" cy="38" rx="30" ry="13" fill="#ffe4ef" stroke="#eb9ec0" stroke-width="2"/>
      <circle cx="32" cy="24" r="12" fill="#fff" stroke="#e494b6" stroke-width="2"/>
      <polygon points="21,17 25,7 30,15" fill="#fff" stroke="#e494b6" stroke-width="1.6"/>
      <polygon points="43,17 39,7 34,15" fill="#fff" stroke="#e494b6" stroke-width="1.6"/>
      <circle cx="28" cy="23" r="1.7" fill="#5b3a4a"/><circle cx="36" cy="23" r="1.7" fill="#5b3a4a"/>
      <path d="M29 28 Q32 30 35 28" stroke="#e46b94" stroke-width="1.6" fill="none"/>
    `);

    const layout40 = !is60 ? `
        <!-- 木の看板「ようこそ！人生の大冒険へ！」（左上の空白） -->
        <g transform="translate(88,308)">
          <rect x="-4" y="20" width="10" height="36" rx="4" fill="#b78257"/>
          <rect x="-58" y="-20" width="116" height="46" rx="10" fill="#f2cf9f" stroke="#a66f44" stroke-width="2.5" transform="rotate(-3)"/>
          <text x="0" y="-2" text-anchor="middle" font-size="10.5" font-weight="900" fill="#53301c" transform="rotate(-3)">ようこそ！</text>
          <text x="0" y="13" text-anchor="middle" font-size="10.5" font-weight="900" fill="#53301c" transform="rotate(-3)">人生の大冒険へ！🐾</text>
        </g>

        <!-- 上段バンド y~305：のんびり森の生活 / 魔法の国 / 宇宙のバグ領域 -->
        ${areaBg("forest", 245, 300, 250, 165, `<ellipse cx="236" cy="312" rx="112" ry="56" fill="#d3f0cc" opacity="0.72"/><circle cx="195" cy="282" r="22" fill="#9cd394" opacity="0.8"/><circle cx="222" cy="272" r="20" fill="#b5e3ab" opacity="0.85"/><circle cx="286" cy="288" r="22" fill="#9cd394" opacity="0.75"/>`)}
        ${cottageSvg}
        ${signBoard(236, 344, "🌲 のんびり森の生活", "#8ab982")}

        ${areaBg("magic", 500, 296, 260, 170, `<ellipse cx="500" cy="306" rx="125" ry="54" fill="#ffe6f2" opacity="0.7"/>`)}
        ${castleSvg}
        ${signBoard(500, 336, "🏰 魔法の国", "#d89ab8")}

        ${areaBg("cosmos", 770, 300, 270, 175, `<ellipse cx="755" cy="312" rx="142" ry="68" fill="url(#cosmosGrad)"/><g class="scenery-ufo" transform="translate(778,250)"><polygon points="18,26 42,26 52,58 8,58" fill="#b8f2e6" opacity="0.35"/><path d="M18 18 Q30 2 42 18 Z" fill="#a8e6ff" stroke="#5d9cec" stroke-width="2"/><ellipse cx="30" cy="21" rx="22" ry="8" fill="#e0bbf9" stroke="#8e6bb8" stroke-width="2"/></g><g transform="translate(674,258)"><circle cx="18" cy="18" r="14" fill="#ffd6a5" stroke="#e09f5a" stroke-width="1.5"/><ellipse cx="18" cy="18" rx="24" ry="6" fill="none" stroke="#b9a6f7" stroke-width="2.5" transform="rotate(-16 18 18)"/></g>`)}
        <g class="scenery-glitch-tag" opacity="0.88">
          <rect x="656" y="220" width="44" height="15" rx="4" fill="#3a2234" stroke="#ff7aa8" stroke-width="1.2"/>
          <text x="678" y="231" text-anchor="middle" font-size="8.5" font-weight="900" font-family="monospace" fill="#ffeaf4">ERR_404</text>
          <rect x="822" y="232" width="40" height="15" rx="4" fill="#fff" stroke="#4cc9f0" stroke-width="1.4"/>
          <text x="842" y="243" text-anchor="middle" font-size="8.5" font-weight="900" font-family="monospace" fill="#5b2d44">BUG?</text>
          <rect x="734" y="210" width="7" height="7" fill="#ff5c9c" opacity="0.7"/>
          <rect x="743" y="214" width="5" height="5" fill="#4cc9f0" opacity="0.75"/>
        </g>
        ${signBoard(752, 338, "🛸 宇宙のバグ領域", "#8e7cd6")}

        <!-- 下段バンド y~645：キラキラ商店街 / 川＆橋＆夢の島 / 海のリゾート・伝説の洞窟・屋敷 -->
        ${areaBg("shopping", 285, 636, 300, 195, `<ellipse cx="290" cy="648" rx="145" ry="68" fill="#fff0d9" opacity="0.68"/><g transform="translate(278,616)"><rect x="0" y="16" width="32" height="24" rx="4" fill="#ffe3ef" stroke="#df99b9" stroke-width="1.5"/><polygon points="-2,16 16,3 34,16" fill="#f7a8c6"/><rect x="36" y="10" width="34" height="30" rx="4" fill="#e1f2ff" stroke="#8fbce6" stroke-width="1.5"/><polygon points="34,10 53,0 72,10" fill="#89c4f4"/></g>`)}
        ${atelierSvg}
        ${cafeSvg}
        ${signBoard(306, 682, "🛍️ キラキラ商店街", "#d99b66")}

        ${areaBg("dream", 550, 633, 240, 175, `<ellipse cx="545" cy="645" rx="135" ry="66" fill="#cdeeff" opacity="0.78"/><path d="M435 654 Q545 620 658 654" fill="none" stroke="#c89260" stroke-width="12" stroke-linecap="round"/><path d="M435 650 Q545 616 658 650" fill="none" stroke="#f0c797" stroke-width="4" stroke-dasharray="10 7"/><g class="scenery-whale" transform="translate(566,592)"><path d="M8 22 Q20 6 32 22 L20 18 Z" fill="#5aa8e8"/><path d="M18 6 Q14 -2 9 1 M22 6 Q26 -2 31 1" stroke="#dff4ff" stroke-width="2" fill="none" stroke-linecap="round"/></g>`)}
        ${catlandSvg}
        ${signBoard(545, 680, "🌳 夢の島", "#5b9bd5")}

        ${areaBg("sea", 730, 633, 140, 150, `<ellipse cx="786" cy="645" rx="135" ry="68" fill="url(#seaGrad)"/><g class="scenery-boat" transform="translate(734,606)"><path d="M2 18 L34 18 L28 26 L8 26 Z" fill="#e59866"/><polygon points="18,2 18,17 31,17" fill="#fffdf7"/><polygon points="17,6 17,17 6,17" fill="#ffd1dc"/></g>`)}
        ${areaBg("haunted", 875, 633, 150, 150, `<g transform="translate(796,592)"><rect x="10" y="18" width="54" height="28" rx="4" fill="#7c639c" stroke="#533d73" stroke-width="1.8"/><polygon points="8,18 20,3 32,18" fill="#5e4682"/><polygon points="30,18 40,0 50,18" fill="#4f3970"/><polygon points="48,18 58,3 68,18" fill="#5e4682"/><rect x="31" y="29" width="12" height="17" rx="6" fill="#ffd97d"/></g>`)}
        ${signBoard(800, 680, "🏝️ 海＆👻 屋敷", "#5b9bd5")}

        <!-- 下辺中央ポケット y~930：伝説の洞窟 -->
        ${areaBg("cave", 520, 918, 260, 130, `<ellipse cx="520" cy="935" rx="150" ry="38" fill="#e2d8f8" opacity="0.72"/>`)}
        ${signBoard(520, 938, "💎 伝説の洞窟へ続く道", "#7c639c")}
    ` : `
        <!-- 60マス版：広大な4段ポケット配置 -->
        ${areaBg("forest", 240, 248, 250, 165, `<ellipse cx="232" cy="260" rx="115" ry="52" fill="#d3f0cc" opacity="0.72"/>`)}
        ${cottageSvg}
        ${signBoard(236, 294, "🌲 のんびり森の生活", "#8ab982")}

        ${areaBg("magic", 500, 242, 260, 170, `<ellipse cx="500" cy="252" rx="125" ry="50" fill="#ffe6f2" opacity="0.7"/>`)}
        ${castleSvg}
        ${signBoard(500, 286, "🏰 魔法の国", "#d89ab8")}

        ${areaBg("cosmos", 765, 246, 270, 175, `<ellipse cx="766" cy="258" rx="135" ry="62" fill="url(#cosmosGrad)"/><g class="scenery-ufo" transform="translate(790,196)"><path d="M18 18 Q30 2 42 18 Z" fill="#a8e6ff" stroke="#5d9cec" stroke-width="2"/><ellipse cx="30" cy="21" rx="22" ry="8" fill="#e0bbf9" stroke="#8e6bb8" stroke-width="2"/></g>`)}
        ${signBoard(766, 286, "🛸 宇宙のバグ領域", "#8e7cd6")}

        ${areaBg("shopping", 315, 530, 300, 195, `<ellipse cx="320" cy="542" rx="152" ry="56" fill="#fff0d9" opacity="0.68"/>`)}
        ${atelierSvg}
        ${cafeSvg}
        ${signBoard(340, 578, "🛍️ キラキラ商店街", "#d99b66")}

        ${areaBg("dream", 675, 530, 300, 195, `<ellipse cx="670" cy="542" rx="145" ry="56" fill="#cdeeff" opacity="0.78"/><path d="M565 546 Q670 512 775 546" fill="none" stroke="#c89260" stroke-width="11" stroke-linecap="round"/>`)}
        ${signBoard(670, 572, "🌉 星降る橋", "#5b9bd5")}

        ${areaBg("sea", 315, 820, 300, 195, `<ellipse cx="320" cy="832" rx="145" ry="56" fill="url(#seaGrad)"/>`)}
        ${signBoard(320, 850, "🏝️ 海のリゾート", "#5b9bd5")}

        ${areaBg("dream", 565, 820, 240, 170, `<ellipse cx="552" cy="832" rx="125" ry="56" fill="#d9f5eb" opacity="0.78"/>`)}
        ${catlandSvg}
        ${signBoard(552, 862, "🌳 夢の島", "#68b092")}

        ${areaBg("haunted", 800, 820, 240, 170, `<ellipse cx="770" cy="832" rx="120" ry="54" fill="#e4d6f5" opacity="0.74"/>`)}
        ${signBoard(770, 850, "👻 呪われた屋敷", "#7c639c")}
    `;

    sc.innerHTML = `
      <svg class="life-scenery-svg" viewBox="0 0 1000 ${vbH}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="worldSky" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#e3f2ff"/>
            <stop offset="45%" stop-color="#fef1f7"/>
            <stop offset="75%" stop-color="#efe8ff"/>
            <stop offset="100%" stop-color="#e7f7ea"/>
          </linearGradient>
          <radialGradient id="cosmosGrad" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stop-color="#6979d6" stop-opacity="0.45"/>
            <stop offset="65%" stop-color="#a594f9" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="#a594f9" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#8cd3ff" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#bfeaff" stop-opacity="0.65"/>
          </linearGradient>
        </defs>
        <rect width="1000" height="${vbH}" fill="url(#worldSky)"/>

        <!-- 大きなパステル虹 -->
        <path d="M270 165 Q502 -12 734 165" fill="none" stroke="#ffb3c6" stroke-width="14" opacity="0.34"/>
        <path d="M282 172 Q502 4 722 172" fill="none" stroke="#ffe599" stroke-width="12" opacity="0.36"/>
        <path d="M294 179 Q502 20 710 179" fill="none" stroke="#b5ead7" stroke-width="12" opacity="0.34"/>

        ${areaLayer.join("")}
        ${layout40}

        <!-- 雲とキラキラ -->
        <g class="scenery-cloud">
          <path d="M84 44 Q94 28 112 32 Q128 20 144 34 Q158 34 160 48 L80 48 Z" fill="#fff" opacity="0.88"/>
          <path d="M610 42 Q620 26 638 30 Q654 18 670 32 Q684 32 686 46 L606 46 Z" fill="#fff" opacity="0.85"/>
        </g>
        <g class="scenery-sparkle" fill="#ffd166">
          <circle cx="368" cy="48" r="3.5"/><circle cx="710" cy="68" r="3"/><circle cx="944" cy="140" r="3.5"/>
          <circle cx="104" cy="400" r="3"/><circle cx="640" cy="430" r="3.5"/><circle cx="870" cy="545" r="3.2"/>
        </g>
      </svg>
    `;
  }

  function lifeTileSizeClass(i, last, meta) {
    if (i === 0 || i === last) return "size-hero";
    if (!meta) return "size-sm";
    if (meta.choice || meta.dice || meta.treasure || meta.again || meta.synergy) return "size-lg";
    if (typeof meta.move === "number" || meta.rest || (meta.fx && ((meta.fx.g || 0) >= 800 || (meta.fx.happy || 0) >= 15 || (meta.fx.skill || 0) >= 15))) return "size-md";
    return "size-sm";
  }

  function openSpaceDetail(idx) {
    const pop = $("spaceDetailPopover");
    if (!pop) return;
    const sp = lifeSpacesNow()[idx];
    if (!sp) return;
    if ($("spaceDetailEmoji")) $("spaceDetailEmoji").textContent = sp.icon || "✨";
    if ($("spaceDetailNum")) $("spaceDetailNum").textContent = idx === 0 ? "START / 00" : `マス ${String(idx).padStart(2, "0")}`;
    if ($("spaceDetailTitle")) $("spaceDetailTitle").textContent = sp.name || "";
    if ($("spaceDetailDesc")) $("spaceDetailDesc").textContent = sp.text || "";
    const badgeEl = $("spaceDetailBadge");
    if (badgeEl) {
      badgeEl.hidden = !sp.badge;
      if (sp.badge) badgeEl.textContent = sp.badge;
    }
    pop.hidden = false;
  }
  function closeSpaceDetail() {
    const pop = $("spaceDetailPopover");
    if (pop) pop.hidden = true;
  }

  function renderBoard(id, spaces, position, path) {
    const board=$(id); if(!board)return;
    board.innerHTML="";
    const isLifeWave = id==="lifeBoard" && spaces.length > 10;
    const freePts = isLifeWave ? lifeFreePath(spaces.length) : null;
    if (isLifeWave) {
      board.classList.toggle("size-60", spaces.length > 45);
      renderLifeScenery();
    }
    spaces.forEach((space,i)=>{
      const cell=document.createElement("div");
      const meta = isLifeWave ? lifeSpacesNow()[i] : null;
      const themeCls = meta && meta.theme ? (" cell-theme-" + meta.theme) : "";
      const sizeCls = isLifeWave ? (" " + lifeTileSizeClass(i, spaces.length - 1, meta)) : "";
      const badgeHtml = meta && meta.badge ? `<span class="cell-badge">${meta.badge}</span>` : "";
      cell.className="board-cell"+themeCls+sizeCls+(i===0?" start-cell":"")+(i===spaces.length-1?" goal-cell":"")+(i===position?" current-cell":"")+(space[3]?" event-cell":"");
      cell.innerHTML=`<span class="cell-num">${String(i).padStart(2,"0")}</span><span class="cell-emoji">${space[1]}</span><span class="cell-name">${space[0]}</span>${badgeHtml}`;
      cell.title=space[2];
      cell.style.setProperty("--tilt",(((i%2===0)?1:-1)*(0.7+(i%3)*0.35)).toFixed(2)+"deg");
      if (isLifeWave && freePts && freePts[i]) {
        cell.style.left = freePts[i].x.toFixed(2) + "%";
        cell.style.top = freePts[i].y.toFixed(2) + "%";
        cell.setAttribute("role", "button");
        cell.setAttribute("tabindex", "0");
        cell.setAttribute("aria-label", `${space[0]}（${space[2]}）`);
        if (typeof cell.addEventListener === "function") {
          cell.addEventListener("click", (e) => {
            if (e && e.stopPropagation) e.stopPropagation();
            openSpaceDetail(i);
          });
          cell.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              if (e.preventDefault) e.preventDefault();
              openSpaceDetail(i);
            }
          });
        }
      }
      if(path&&path[i]){cell.style.gridRowStart=path[i][0];cell.style.gridColumnStart=path[i][1];}
      board.appendChild(cell);
    });
    if(id==="jobBoard"&&path){
      const occupied={};
      path.forEach((p)=>{occupied[p[0]+","+p[1]]=true;});
      const maxRow=Math.max.apply(null,path.map((p)=>p[0]));
      const maxCol=Math.max.apply(null,path.map((p)=>p[1]));
      for(let r=1;r<=maxRow;r++){
        for(let c=1;c<=maxCol;c++){
          if(occupied[r+","+c])continue;
          const patch=document.createElement("div");
          patch.className="board-cell flower-cell";
          patch.style.gridRowStart=r;patch.style.gridColumnStart=c;
          patch.style.setProperty("--tilt",(Math.random()*16-8).toFixed(1)+"deg");
          patch.style.setProperty("--fw",(46+Math.random()*26).toFixed(0)+"px");
          patch.innerHTML=dokudamiSvg();
          board.appendChild(patch);
        }
      }
    }
    // 部屋モード中は全プレイヤーのコマをマスに重ねて表示する
    const view=(window.DokudamiRoom&&window.DokudamiRoom.getView)?window.DokudamiRoom.getView():null;
    if(view&&view.active&&view.players&&view.players.length){
      const cells2=board.querySelectorAll(".board-cell:not(.flower-cell)");
      const byPos={};
      view.players.forEach((p,idx)=>{
        let pos=(p.state&&typeof p.state.position==="number")?p.state.position:0;
        // 自分のコマだけはサーバー状態を待たず、ローカルの現在位置で即時表示する
        // （相手のコマはポーリングで同期されるサーバー状態のまま）
        if(idx===view.you_index){
          const lp=localBoardPos(id);
          if(lp!==null)pos=lp;
        }
        if(!byPos[pos])byPos[pos]=[];
        byPos[pos].push(idx);
      });
      Object.keys(byPos).forEach((posKey)=>{
        const cell=cells2[Number(posKey)];
        if(!cell)return;
        const wrap=document.createElement("span");
        wrap.className="cell-pieces";
        byPos[posKey].forEach((idx)=>{
          const p=view.players[idx];
          const m=document.createElement("span");
          m.className="piece-marker piece-"+(idx%6)+(idx===view.turn_index?" turn":"")+(idx===view.you_index?" me":"");
          m.textContent=["🐱","🐶","🐰","🦊","🐻","🐼"][idx%6];
          m.title=p.name||"";
          wrap.appendChild(m);
        });
        cell.appendChild(wrap);
      });
    }
    // NPCソロモード中はプレイヤー＋NPCのコマをマスに重ねて表示する
    if(id==="lifeBoard"&&!(view&&view.active)&&npcGame.active){
      const cells3=board.querySelectorAll(".board-cell:not(.flower-cell)");
      const byPosNpc={};
      const addPiece=(pos,node)=>{ if(!byPosNpc[pos])byPosNpc[pos]=[]; byPosNpc[pos].push(node); };
      const you=document.createElement("span");
      you.className="piece-marker piece-0 me"+(npcGame.phase==="player"&&!npcGame.finished?" turn":"");
      you.textContent="🐱";
      you.title=playerName();
      addPiece(life.position,you);
      npcGame.npcs.forEach((n,i)=>{
        const m=document.createElement("span");
        m.className="piece-marker npc-piece piece-"+((i+1)%6)+(npcGame.phase==="npc"&&npcGame.currentIdx===i?" turn":"");
        m.title=n.name;
        const im=document.createElement("img");
        im.src=window.NpcSolo.npcImgUrl(n.img);
        im.alt=n.name;
        m.appendChild(im);
        const nm=document.createElement("span");
        nm.className="npc-piece-name";
        nm.textContent=n.name;
        m.appendChild(nm);
        addPiece(n.position,m);
      });
      Object.keys(byPosNpc).forEach((posKey)=>{
        const cell=cells3[Number(posKey)];
        if(!cell)return;
        const wrap=document.createElement("span");
        wrap.className="cell-pieces npc-cell-pieces";
        byPosNpc[posKey].forEach((node)=>wrap.appendChild(node));
        cell.appendChild(wrap);
      });
    }
    requestAnimationFrame(()=>drawRoute(board));
  }
  const job = {position:0,busy:false,skip:false,rolls:0,lastDice:0};
  const life = {position:0,busy:false,rolls:0,skip:false,lastDice:0,treasures:[],buildings:[],unlockedBuildings:[],land:0,job:null,stocks:0,insured:false,stats:{g:LIFE_STATS0.g,happy:LIFE_STATS0.happy,skill:LIFE_STATS0.skill,luck:LIFE_STATS0.luck}};
  // ==== 履歴保持（NPC CHAT・最近の出来事）====
  // ブラウザを誤って閉じても続きから再開した時に残るよう localStorage へ保存する。
  // ソロ/NPCのみ（部屋プレイでは保存も復元もしない）。新規開始/リセットでクリア。
  const LIFE_HISTORY_KEY = "dokudamiLifeHistory:v1";
  const LIFE_CHAT_HISTORY_MAX = 60;
  const LIFE_RECENT_HISTORY_MAX = 20;
  const lifeChatHistory = [];   // {name, img, mine, line} 古い順
  const lifeRecentEvents = [];  // {icon, title, detail} 新しい順
  function lifeHistoryEnabled() {
    try { return !!$("lifeBoard") && !hasRoomLink && !roomActive(); } catch (e) { return false; }
  }
  function saveLifeHistory() {
    if (!lifeHistoryEnabled()) return;
    try {
      localStorage.setItem(LIFE_HISTORY_KEY, JSON.stringify({
        chat: lifeChatHistory.slice(-LIFE_CHAT_HISTORY_MAX),
        recent: lifeRecentEvents.slice(0, LIFE_RECENT_HISTORY_MAX)
      }));
    } catch (e) {}
  }
  function clearLifeHistory() {
    unlockModalQueue.length = 0;
    const unlockModal = $("unlockBuildingModal");
    if (unlockModal) unlockModal.hidden = true;
    lifeChatHistory.length = 0;
    lifeRecentEvents.length = 0;
    try { localStorage.removeItem(LIFE_HISTORY_KEY); } catch (e) {}
    const log = $("npcChatLog");
    if (log) log.innerHTML = "";
    if (typeof renderLifeRecentEvents === "function") renderLifeRecentEvents();
  }
  function restoreLifeHistory() {
    if (!lifeHistoryEnabled()) return;
    let data = null;
    try { data = JSON.parse(localStorage.getItem(LIFE_HISTORY_KEY) || "null"); } catch (e) { data = null; }
    if (!data || typeof data !== "object") return;
    if (Array.isArray(data.recent)) {
      lifeRecentEvents.length = 0;
      data.recent.slice(0, LIFE_RECENT_HISTORY_MAX).forEach((ev) => {
        if (ev && typeof ev === "object") {
          lifeRecentEvents.push({
            icon: String(ev.icon || "✨").slice(0, 8),
            title: String(ev.title || "").slice(0, 120),
            detail: String(ev.detail || "").slice(0, 400)
          });
        }
      });
    }
    if (Array.isArray(data.chat)) {
      lifeChatHistory.length = 0;
      data.chat.slice(-LIFE_CHAT_HISTORY_MAX).forEach((m) => {
        if (m && typeof m === "object" && typeof m.line === "string") {
          lifeChatHistory.push({
            name: String(m.name || "NPC").slice(0, 40),
            img: typeof m.img === "string" ? m.img.slice(0, 200) : "",
            mine: !!m.mine,
            line: m.line.slice(0, 500)
          });
        }
      });
      renderNpcChatHistory();
    }
    if (typeof renderLifeRecentEvents === "function") renderLifeRecentEvents();
  }
  // ==== NPCソロモード（人生バグってます。のみ。ドクダミすごろく側は対象外） ====
  // 選択したNPCは localStorage の dokudamiNpcIds で index -> life へ引き継ぐ。
  // NPCが先にゴールしてもプレイヤーのサイコロは止めない（12/9の部屋バグ再発防止）。
  const npcGame = {
    active: false, npcs: [], phase: "player", currentIdx: -1,
    turnSeq: 0, playerGoalTurn: null, finished: false, freshPending: false, timer: null
  };
  function npcActive() { return npcGame.active && !roomActive(); }
  function npcRosterById() {
    const map = {};
    (window.NPC_ROSTER || []).forEach((c) => { map[c.id] = c; });
    return map;
  }
  function npcNewState(c) {
    return {
      id: c.id, name: c.name, fullName: c.fullName || c.name, img: c.img,
      class: c.class, mbti: c.mbti || "", params: c.params || {},
      gender: c.gender || "", catchphrase: c.catchphrase || "", dialect: c.dialect || "",
      firstPerson: c.firstPerson || "", socionics: c.socionics || "",
      enneagram: c.enneagram || "", personality: c.personality || "",
      position: 0, rolls: 0, skip: false, treasures: [], buildings: [], unlockedBuildings: [], land: 0, job: null, stocks: 0, insured: false,
      stats: { g: LIFE_STATS0.g, happy: LIFE_STATS0.happy, skill: LIFE_STATS0.skill, luck: LIFE_STATS0.luck },
      goalTurn: null
    };
  }
  function npcSaveState() {
    if (!npcGame.active) return;
    try {
      localStorage.setItem(window.NpcSolo.NPC_STATE_KEY, JSON.stringify({
        ids: npcGame.npcs.map((n) => n.id),
        size: lifeBoardSize(),
        turnSeq: npcGame.turnSeq,
        playerGoalTurn: npcGame.playerGoalTurn,
        finished: npcGame.finished,
        stockPrice: stockPriceNow(),
        npcs: npcGame.npcs.map((n) => ({
          id: n.id, position: n.position, rolls: n.rolls, skip: n.skip,
          treasures: n.treasures, buildings: n.buildings, unlockedBuildings: n.unlockedBuildings || [], land: n.land || 0, job: n.job || null,
          stocks: n.stocks || 0, insured: !!n.insured,
          stats: n.stats, goalTurn: n.goalTurn
        }))
      }));
    } catch (e) {}
  }
  function npcInitLife() {
    if (!$("lifeBoard") || !window.NpcSolo || !window.NPC_ROSTER) return;
    if (hasRoomLink) return;
    try {
      if (window.DokudamiRoom && window.DokudamiRoom.getSession && window.DokudamiRoom.getSession("life")) return;
    } catch (e) {}
    let ids = [];
    try { ids = JSON.parse(localStorage.getItem(window.NpcSolo.NPC_IDS_KEY) || "[]"); } catch (e) { ids = []; }
    if (!Array.isArray(ids) || !ids.length) return;
    const byId = npcRosterById();
    const chars = ids.filter((id) => byId[id]).slice(0, window.NpcSolo.NPC_MAX).map((id) => byId[id]);
    if (!chars.length) return;
    if (lifeBoardSize() === 10) return; // 旧10マス盤面ではNPCなしの従来ソロ
    npcGame.npcs = chars.map(npcNewState);
    npcGame.active = true;
    npcGame.phase = "player";
    npcGame.currentIdx = -1;
    npcGame.turnSeq = 0;
    npcGame.playerGoalTurn = null;
    npcGame.finished = false;
    let fresh = false;
    try { fresh = localStorage.getItem(window.NpcSolo.NPC_FRESH_KEY) === "1"; } catch (e) {}
    npcGame.freshPending = fresh;
    if (fresh) {
      // 選択画面から来た直後は全員STARTから。保存済みソロ状態の復元は下で抑止する
      if (randomBoardEnabled()) newRandomBoard(lifeBoardSize());
      life.position = 0; life.rolls = 0; life.skip = false;
      life.treasures = []; life.buildings = []; life.unlockedBuildings = []; life.land = 0; life.job = null; life.stocks = 0; life.insured = false; setStockPrice(500);
      life.stats = { g: LIFE_STATS0.g, happy: LIFE_STATS0.happy, skill: LIFE_STATS0.skill, luck: LIFE_STATS0.luck };
      try { localStorage.removeItem(window.NpcSolo.NPC_FRESH_KEY); } catch (e) {}
    } else {
      // 直接life.htmlを開いた場合：保存済みNPC状態があれば続きから、なければNPCはSTARTから
      try {
        const saved = JSON.parse(localStorage.getItem(window.NpcSolo.NPC_STATE_KEY) || "null");
        if (saved && saved.size === lifeBoardSize() && Array.isArray(saved.npcs) &&
            saved.ids && saved.ids.join(",") === npcGame.npcs.map((n) => n.id).join(",")) {
          saved.npcs.forEach((sn, i) => {
            const n = npcGame.npcs[i];
            if (!n || sn.id !== n.id) return;
            n.position = Math.max(0, Math.min(lifeLast(), sn.position | 0));
            n.rolls = sn.rolls | 0;
            n.skip = !!sn.skip;
            n.treasures = Array.isArray(sn.treasures) ? sn.treasures.slice() : [];
            n.buildings = Array.isArray(sn.buildings) ? sn.buildings.slice() : [];
            n.unlockedBuildings = Array.isArray(sn.unlockedBuildings) ? sn.unlockedBuildings.slice() : n.buildings.slice();
            n.land = sn.land | 0;
            n.stocks = Math.max(0, sn.stocks | 0);
            n.insured = !!sn.insured;
            n.job = sn.job && sn.job.name ? { name: sn.job.name, salary: sn.job.salary | 0 } : null;
            if (sn.stats) n.stats = clampLifeStats(Object.assign({}, LIFE_STATS0, sn.stats));
            n.goalTurn = typeof sn.goalTurn === "number" ? sn.goalTurn : null;
          });
          if (typeof saved.stockPrice === "number") setStockPrice(saved.stockPrice);
          npcGame.turnSeq = saved.turnSeq | 0;
          npcGame.playerGoalTurn = typeof saved.playerGoalTurn === "number" ? saved.playerGoalTurn : null;
          npcGame.finished = !!saved.finished;
        }
      } catch (e) {}
    }
    const card = $("npcStatusCard");
    if (card) card.hidden = false;
    npcBindChat();
    if (fresh) {
      resetGuideHints();
      npcGame.npcs.forEach((n, i) => {
        setTimeout(() => { if (npcGame.active) npcSpeech(n, "start", { noToast: i > 0 }); }, 400 + i * 650);
      });
      setTimeout(() => { if (npcGame.active) showStartGuide(); }, 600 + npcGame.npcs.length * 650);
    }
    npcRenderStatus();
    npcUpdateBanner();
    npcSyncRollButtons();
    updateLife();
  }
  function npcResetAll() {
    if (!npcGame.active) return;
    if (npcGame.timer) { clearTimeout(npcGame.timer); npcGame.timer = null; }
    const byId = npcRosterById();
    npcGame.npcs = npcGame.npcs.map((n) => npcNewState(byId[n.id] || n));
    npcGame.phase = "player";
    npcGame.currentIdx = -1;
    npcGame.turnSeq = 0;
    npcGame.playerGoalTurn = null;
    npcGame.finished = false;
    npcSaveState();
    npcRenderStatus();
    npcUpdateBanner();
    npcSyncRollButtons();
  }
  function npcPlayerGoaled() { return life.position >= lifeLast(); }
  function npcAllGoaled() {
    return npcPlayerGoaled() && npcGame.npcs.every((n) => n.position >= lifeLast());
  }
  // 終了判定：デフォルトは最後の1人を残して終了（未ゴールは位置→資産で順位付け）
  function npcShouldFinish() {
    const total = 1 + npcGame.npcs.length;
    if (total < 2) return npcAllGoaled();
    const last = lifeLast();
    const goaled = (npcPlayerGoaled() ? 1 : 0) + npcGame.npcs.filter((n) => n.position >= last).length;
    if (window.NpcSolo && window.NpcSolo.shouldFinish) return window.NpcSolo.shouldFinish(goaled, total, npcEndRule());
    return npcEndRule() === "all" ? goaled >= total : goaled >= total - 1;
  }
  // プレイヤーのサイコロ可否は「自分のゴール」と「NPCの手番中」だけで決める。
  // NPCがゴール済みでも絶対にグレーアウトしない。
  function npcSyncRollButtons() {
    if (!npcActive()) return;
    const disabled = !window.NpcSolo.playerCanRoll({
      finished: npcGame.finished, phase: npcGame.phase, busy: life.busy, playerGoaled: npcPlayerGoaled()
    });
    syncLifeRollButtons(disabled);
    const modalBtn = $("modalRollButton");
    if (modalBtn) modalBtn.disabled = disabled;
  }
  function npcChatRowEl(entry) {
    const row = document.createElement("div");
    row.className = "chat-row npc-chat-row" + (entry.mine ? " mine" : "");
    const head = document.createElement("span");
    head.className = "chat-name npc-chat-name";
    if (!entry.mine && entry.img && window.NpcSolo && window.NpcSolo.npcImgUrl) {
      const face = document.createElement("img");
      face.className = "npc-chat-face";
      face.src = window.NpcSolo.npcImgUrl(entry.img);
      face.alt = "";
      head.appendChild(face);
    }
    head.appendChild(document.createTextNode(entry.mine ? playerName() : (entry.name || "NPC")));
    const text = document.createElement("span");
    text.className = "chat-body";
    text.textContent = entry.line;
    row.appendChild(head);
    row.appendChild(text);
    return row;
  }
  function renderNpcChatHistory() {
    const log = $("npcChatLog");
    if (!log) return;
    log.innerHTML = "";
    lifeChatHistory.slice(-LIFE_CHAT_HISTORY_MAX).forEach((entry) => log.appendChild(npcChatRowEl(entry)));
    log.scrollTop = log.scrollHeight;
  }
  function npcChatSay(npc, line, opts) {
    const o = opts || {};
    const entry = {
      name: o.mine ? playerName() : (npc ? npc.name : "NPC"),
      img: (!o.mine && npc && npc.img) ? npc.img : "",
      mine: !!o.mine,
      line: String(line == null ? "" : line)
    };
    lifeChatHistory.push(entry);
    while (lifeChatHistory.length > LIFE_CHAT_HISTORY_MAX) lifeChatHistory.shift();
    const log = $("npcChatLog");
    if (log) {
      log.appendChild(npcChatRowEl(entry));
      while (log.children.length > LIFE_CHAT_HISTORY_MAX) log.removeChild(log.firstChild);
      log.scrollTop = log.scrollHeight;
    }
    saveLifeHistory();
    if (!o.noToast && !o.mine) npcShowToast(npc, line);
  }
  function npcShowToast(npc, line) {
    if (!document.body || typeof document.body.appendChild !== "function") return;
    let wrap = $("chatToastContainer");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "chatToastContainer";
      wrap.className = "chat-toast-container";
      wrap.setAttribute("aria-live", "polite");
      document.body.appendChild(wrap);
    }
    const isGuide = !!(npc && typeof npc.name === "string" && npc.name.indexOf("ガイド") === 0);
    // トーストは1つだけ（最新に切り替え）。ガイド表示中はNPCセリフで上書きしない
    if (!isGuide && wrap.dataset.guideUntil && Date.now() < Number(wrap.dataset.guideUntil)) return;
    if (isGuide) wrap.dataset.guideUntil = String(Date.now() + 5000);
    while (wrap.children.length >= 1) wrap.removeChild(wrap.firstChild);
    const toast = document.createElement("div");
    toast.className = "chat-toast npc-toast";
    const head = document.createElement("div");
    head.className = "chat-toast-head npc-toast-head";
    if (npc && npc.img) {
      const face = document.createElement("img");
      face.className = "npc-toast-face";
      face.src = window.NpcSolo.npcImgUrl(npc.img);
      face.alt = "";
      head.appendChild(face);
    } else {
      const face = document.createElement("span");
      face.className = "npc-toast-face npc-toast-face-you";
      face.textContent = "🐱";
      head.appendChild(face);
    }
    const who = document.createElement("span");
    who.textContent = npc ? npc.name : "NPC";
    head.appendChild(who);
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "chat-toast-close";
    closeBtn.setAttribute("aria-label", "閉じる");
    closeBtn.textContent = "×";
    head.appendChild(closeBtn);
    const body = document.createElement("div");
    body.className = "chat-toast-body";
    body.textContent = line;
    toast.appendChild(head);
    toast.appendChild(body);
    wrap.appendChild(toast);
    let removed = false;
    const dismiss = () => {
      if (removed) return;
      removed = true;
      toast.classList.add("leaving");
      setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 220);
    };
    closeBtn.addEventListener("click", dismiss);
    setTimeout(dismiss, isGuide ? 5000 : 3400);
  }
  function npcSpeech(npc, kind, opts) {
    const line = window.NpcSolo.speechLine(kind, npc.params, null, npc);
    const el = $("npcSpeech");
    if (el) el.textContent = npc.name + "「" + line + "」";
    npcChatSay(npc, line, opts);
    return line;
  }
  let npcChatBound = false;
  function npcBindChat() {
    if (npcChatBound) return;
    const input = $("npcChatInput"), btn = $("npcChatSendBtn");
    if (!input || !btn) return;
    npcChatBound = true;
    const send = () => {
      const body = (input.value || "").trim().slice(0, 300);
      if (!body || !npcGame.active) return;
      input.value = "";
      npcChatSay(null, body, { mine: true });
      const candidates = npcGame.npcs.filter((n) => n.position < lifeLast());
      const pool = candidates.length ? candidates : npcGame.npcs;
      if (!pool.length) return;
      const npc = pool[Math.floor(Math.random() * pool.length)];
      setTimeout(() => { if (npcGame.active) npcSpeech(npc, "chatReply"); }, 700 + Math.random() * 800);
    };
    btn.addEventListener("click", send);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
    });
  }
  function npcRenderStatus() {
    const list = $("npcStatusList");
    if (!list || !npcGame.active) return;
    const last = lifeLast();
    list.innerHTML = "";
    const rows = [{
      name: playerName(), img: "", position: life.position, stats: life.stats,
      stocks: life.stocks || 0, insured: !!life.insured,
      goaled: npcPlayerGoaled(), isPlayer: true, current: npcGame.phase === "player" && !npcGame.finished
    }].concat(npcGame.npcs.map((n, i) => ({
      name: n.name, img: n.img, position: n.position, stats: n.stats,
      stocks: n.stocks || 0, insured: !!n.insured,
      goaled: n.position >= last, isPlayer: false,
      current: npcGame.phase === "npc" && npcGame.currentIdx === i
    })));
    rows.forEach((r) => {
      const li = document.createElement("li");
      li.className = "npc-status-row" + (r.current ? " is-current" : "") + (r.goaled ? " is-goaled" : "");
      const face = r.img
        ? `<img class="npc-status-face" src="${window.NpcSolo.npcImgUrl(r.img)}" alt="">`
        : `<span class="npc-status-face npc-status-face-you" aria-hidden="true">🐱</span>`;
      const escName = String(r.name).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
      li.innerHTML = face +
        `<span class="npc-status-name">${escName}${r.goaled ? " 🏁" : ""}</span>` +
        `<span class="npc-status-meta">${r.goaled ? "GOAL" : "マス " + r.position + " / " + last}・${fmtNum(r.stats.g)}G${r.stocks ? "・📈" + r.stocks + "株" : ""}${r.insured ? "・🛡️" : ""}</span>`;
      list.appendChild(li);
    });
  }
  function npcUpdateBanner() {
    if (!npcActive()) return;
    const banner = $("turnSpotlightBanner");
    if (!banner) return;
    banner.hidden = false;
    const mine = npcGame.phase === "player" && !npcGame.finished;
    const cur = npcGame.phase === "npc" ? npcGame.npcs[npcGame.currentIdx] : null;
    banner.classList.toggle("is-my-turn", mine);
    banner.classList.toggle("is-other-turn", !mine && !npcGame.finished);
    banner.classList.toggle("is-game-over", npcGame.finished);
    if ($("turnSpotlightIcon")) $("turnSpotlightIcon").textContent = npcGame.finished ? "🏁" : (mine ? "🎲" : "👥");
    if ($("turnSpotlightTitle")) {
      $("turnSpotlightTitle").textContent = npcGame.finished
        ? "対戦終了！結果発表だよ"
        : (mine ? playerName() + "のターン！" : (cur ? cur.name + "のターン" : "NPCのターン"));
    }
    if ($("turnSpotlightSub")) {
      $("turnSpotlightSub").textContent = npcGame.finished
        ? "順位表をチェックしよう"
        : (mine
          ? (npcGame.npcs.some((n) => n.position >= lifeLast())
            ? "先にゴールした子がいるけど、あなたのサイコロはまだ振れるよ"
            : "サイコロを振って冒険を進めよう✨")
          : "NPCがサイコロを振っています…");
    }
    if ($("turnSpotlightBadge")) {
      $("turnSpotlightBadge").textContent = npcGame.finished ? "FINISH" : (mine ? "YOUR TURN" : "NPC TURN");
    }
  }
  function npcPace(base) {
    // NPCが多いほど1人あたりの待ち時間を短くして、1周が間延びしないようにする。
    // ただし移動→セリフを読み切れるよう下限を設ける
    const n = npcGame.npcs.length;
    const scaled = n >= 4 ? Math.round(base * 0.55) : (n === 3 ? Math.round(base * 0.75) : base);
    return Math.max(Math.min(base, 650), scaled);
  }
  // まず移動（出目・到達マス）トーストを出し、少し置いてからセリフトーストに切り替える。
  // トーストは1つ切り替え方式のまま（ガイド優先も npcShowToast 側で維持）。
  function npcAnnounceMoveThenSpeech(npc, moveLine, speechKind, afterSpeech) {
    npcShowToast(npc, moveLine);
    npcGame.timer = setTimeout(() => {
      if (!npcActive() || npcGame.finished) return;
      const line = npcSpeech(npc, speechKind);
      if (afterSpeech) afterSpeech(line);
    }, npcPace(1350));
  }
  function npcAfterPlayerTurn() {
    if (!npcActive()) return;
    walkStockPrice();
    npcGame.turnSeq++;
    if (npcPlayerGoaled() && npcGame.playerGoalTurn === null) {
      npcGame.playerGoalTurn = npcGame.turnSeq;
    }
    npcSaveState();
    if (npcShouldFinish()) { npcFinishGame(); return; }
    npcGame.phase = "npc";
    npcSyncRollButtons();
    npcRenderStatus();
    npcUpdateBanner();
    npcGame.timer = setTimeout(() => npcRunTurns(0), 550);
  }
  function npcRunTurns(idx) {
    if (!npcActive() || npcGame.finished) return;
    if (npcShouldFinish()) { npcFinishGame(); return; }
    const last = lifeLast();
    // ゴール済みNPCは飛ばす。プレイヤーがゴール済みでもNPC全員が終わるまで回す
    while (idx < npcGame.npcs.length && npcGame.npcs[idx].position >= last) idx++;
    if (idx >= npcGame.npcs.length) {
      npcGame.currentIdx = -1;
      if (npcShouldFinish()) { npcFinishGame(); return; }
      if (npcPlayerGoaled()) {
        // プレイヤーはゴール済み、NPCがまだ残っている：次の周もNPCだけ進める
        npcGame.timer = setTimeout(() => npcRunTurns(0), 550);
        return;
      }
      npcGame.phase = "player";
      npcSaveState();
      npcRenderStatus();
      npcUpdateBanner();
      npcSyncRollButtons();
      if ($("lifeTurnStatus")) $("lifeTurnStatus").textContent = "あなたのターン！サイコロを振ろう";
      if ($("lifeGuideText")) $("lifeGuideText").textContent = "あなたの番だよ。サイコロを振って進もう♪";
      return;
    }
    const npc = npcGame.npcs[idx];
    npcGame.currentIdx = idx;
    npcRenderStatus();
    npcUpdateBanner();
    updateLife();
    if (npc.skip) {
      npc.skip = false;
      npcGame.turnSeq++;
      const restLine = "💤 " + npc.name + "は1回休み";
      npcChatSay(npc, restLine, { noToast: true });
      if ($("lifeTurnStatus")) $("lifeTurnStatus").textContent = npc.name + "は1回休みでやり過ごした";
      npcSaveState();
      npcAnnounceMoveThenSpeech(npc, restLine, "rest", (line) => {
        pushLifeRecentEvent("💤", npc.name + "は1回休み", "「" + line + "」");
        npcGame.timer = setTimeout(() => npcRunTurns(idx + 1), npcPace(1500));
      });
      return;
    }
    npc.rolls++;
    npcGame.turnSeq++;
    const n = Math.floor(Math.random() * 6) + 1; // 目は性格で操作しない
    const posBefore = npc.position;
    if ($("lifeTurnStatus")) $("lifeTurnStatus").textContent = npc.name + "がサイコロを振っています…";
    tumbleDice($("lifeDice"), n, () => {
      const raw = npc.position + n;
      const landed = window.NpcSolo.landedPosition(raw, last, soloGoalRule());
      const bounced = landed !== raw && landed < last;
      npc.position = landed;
      updateLife();
      const space = lifeSpacesNow()[npc.position];
      let detail = "🎲" + n + " → マス" + landed + (bounced ? "（行き過ぎて戻った）" : "");
      const moveLine = "🎲" + n + " → マス" + landed +
        (npc.position >= last ? " 🏁ゴール！" : (space ? "『" + space.name + "』" : "")) +
        (bounced ? "（行き過ぎて戻った）" : "");
      let speechKind = "default";
      if (npc.position >= last) {
        if (npc.goalTurn === null) npc.goalTurn = npcGame.turnSeq;
        detail += " 🏁ゴール！";
        if (window.NpcSolo.isSalaryRoll && window.NpcSolo.isSalaryRoll(npc.rolls)) {
          const pay = window.NpcSolo.salaryAmount(npc.stats, npc.job);
          npc.stats.g += pay;
          detail += " 💴給料日+" + fmtNum(pay) + "G";
        }
        speechKind = "goal";
      } else if (space) {
        const res = window.NpcSolo.resolveNpcSpace(npc, space, {
          last: last, goalRule: soloGoalRule(),
          treasureMap: LIFE_TREASURE_MAP, buildings: LIFE_BUILDINGS,
          stockPrice: stockPriceNow()
        });
        if (res.stockShock && window.NpcSolo.shockStockPrice) {
          setStockPrice(window.NpcSolo.shockStockPrice(stockPriceNow(), res.stockShock));
        }
        speechKind = res.speechKind;
        detail += "「" + space.name + "」" + (res.notes.length ? "（" + res.notes.join("／") + "）" : "");
        // NPCの株・保険判断（性格で、毎ターン必ずではない）
        if (npc.position < last && window.NpcSolo.npcFinanceAction) {
          const fin = window.NpcSolo.npcFinanceAction(npc, stockPriceNow());
          if (fin) {
            detail += "／" + fin.note;
            if (speechKind === "idle") speechKind = fin.speechKind;
          }
        }
        if (res.goaled && npc.goalTurn === null) npc.goalTurn = npcGame.turnSeq;
        if (res.again && npc.position < last) {
          npcChatSay(npc, detail, { noToast: true });
          if ($("lifeTurnStatus")) $("lifeTurnStatus").textContent = npc.name + "：" + detail;
          npcSaveState();
          npcRenderStatus();
          updateLife();
          npcAnnounceMoveThenSpeech(npc, moveLine, "again", (line) => {
            pushLifeRecentEvent(space.icon || "🎲", npc.name + "：" + space.name, detail + "「" + line + "」");
            npcGame.timer = setTimeout(() => npcRunTurns(idx), npcPace(1400));
          });
          return;
        }
      }
      if ((speechKind === "idle" || speechKind === "moneyUp" || speechKind === "happyUp") &&
          posBefore <= life.position && npc.position > life.position && npc.position < last) {
        speechKind = "overtake";
      }
      npcChatSay(npc, detail, { noToast: true });
      if ($("lifeTurnStatus")) $("lifeTurnStatus").textContent = npc.name + "：" + detail;
      npcSaveState();
      npcRenderStatus();
      updateLife();
      npcAnnounceMoveThenSpeech(npc, moveLine, speechKind, (line) => {
        pushLifeRecentEvent(space ? (space.icon || "✨") : "🏁", npc.name + "：" + (space ? space.name : "GOAL"), detail + "「" + line + "」");
        if ($("lifeGuideText")) $("lifeGuideText").textContent = npc.name + "「" + line + "」";
        npcGame.timer = setTimeout(() => npcRunTurns(idx + 1), npcPace(1550));
      });
    });
  }
  function npcFinishGame() {
    npcGame.finished = true;
    npcGame.phase = "done";
    npcGame.currentIdx = -1;
    npcSaveState();
    npcRenderStatus();
    npcUpdateBanner();
    npcSyncRollButtons();
    const last = lifeLast();
    const participants = [{
      idx: 0, name: playerName(), img: "", isPlayer: true,
      position: life.position, rolls: life.rolls, stats: life.stats,
      asset: calcLifeAsset(life.stats, life.buildings, life.treasures, life.land, life.stocks),
      goaled: npcPlayerGoaled(), goalTurn: npcGame.playerGoalTurn,
      buildings: life.buildings, treasures: life.treasures, land: life.land || 0,
      stocks: life.stocks || 0, insured: !!life.insured
    }].concat(npcGame.npcs.map((n, i) => ({
      idx: i + 1, name: n.name, img: n.img, isPlayer: false,
      position: n.position, rolls: n.rolls, stats: n.stats,
      asset: calcLifeAsset(n.stats, n.buildings, n.treasures, n.land, n.stocks),
      goaled: n.position >= last, goalTurn: n.goalTurn,
      buildings: n.buildings, treasures: n.treasures, land: n.land || 0,
      stocks: n.stocks || 0, insured: !!n.insured
    })));
    const rows = window.NpcSolo.rankingRows(participants);
    const titles = {};
    [["happy", "👑 最幸の人生"], ["asset", "💰 大富豪"], ["skill", "⭐ 天才肌"], ["luck", "🍀 強運の持ち主"]].forEach((pair) => {
      let best = -1, bestIdx = -1;
      rows.forEach((r) => {
        const val = pair[0] === "asset" ? r.asset : (r.stats ? r.stats[pair[0]] : -1);
        if (r.stats && val > best) { best = val; bestIdx = r.idx; }
      });
      if (bestIdx >= 0) titles[bestIdx] = titles[bestIdx] ? titles[bestIdx] + " ・ " + pair[1] : pair[1];
    });
    // 豪華ゴール画面: 勝者バナー＋表彰台
    const winnerEl = $("resultWinner");
    if (winnerEl && rows.length) {
      const w = rows[0];
      winnerEl.innerHTML = "";
      const crown = document.createElement("div");
      crown.className = "result-crown";
      crown.textContent = "👑";
      winnerEl.appendChild(crown);
      if (w.img) {
        const im = document.createElement("img");
        im.className = "result-winner-face";
        im.src = window.NpcSolo.npcImgUrl(w.img);
        im.alt = "";
        winnerEl.appendChild(im);
      } else {
        const cat = document.createElement("div");
        cat.className = "result-winner-face result-winner-cat";
        cat.textContent = "🐱";
        winnerEl.appendChild(cat);
      }
      const wname = document.createElement("div");
      wname.className = "result-winner-name";
      wname.textContent = w.name + (w.isPlayer && w.name !== "あなた" ? "（あなた）" : "") + " の優勝！";
      winnerEl.appendChild(wname);
      const wscore = document.createElement("div");
      wscore.className = "result-winner-score";
      wscore.textContent = "総合スコア " + fmtNum(w.score) + " 点";
      winnerEl.appendChild(wscore);
    }
    const podiumEl = $("resultPodium");
    if (podiumEl) {
      podiumEl.innerHTML = "";
      const order = [1, 0, 2].filter((i) => rows[i]);
      order.forEach((i) => {
        const r = rows[i];
        const col = document.createElement("div");
        col.className = "podium-col podium-" + (i + 1);
        const face = document.createElement(r.img ? "img" : "div");
        face.className = "podium-face";
        if (r.img) { face.src = window.NpcSolo.npcImgUrl(r.img); face.alt = ""; }
        else face.textContent = "🐱";
        const nm = document.createElement("div");
        nm.className = "podium-name";
        nm.textContent = r.name;
        const bar = document.createElement("div");
        bar.className = "podium-bar";
        bar.textContent = ["🥇 1位", "🥈 2位", "🥉 3位"][i];
        col.appendChild(face); col.appendChild(nm); col.appendChild(bar);
        podiumEl.appendChild(col);
      });
    }
    const list = $("resultList");
    if (list) {
      list.innerHTML = "";
      const medals = ["🥇", "🥈", "🥉"];
      rows.forEach((r, i) => {
        const li = document.createElement("li");
        li.className = "result-row" + (i === 0 ? " first" : "");
        const name = document.createElement("span");
        name.className = "result-name";
        if (r.img) {
          const im = document.createElement("img");
          im.className = "result-face";
          im.src = window.NpcSolo.npcImgUrl(r.img);
          im.alt = "";
          name.appendChild(im);
        }
        name.appendChild(document.createTextNode(
          (medals[i] || ((i + 1) + "位")) + " " + (r.isPlayer ? "🐱 " : "") + r.name + (r.isPlayer && r.name !== "あなた" ? "（あなた）" : "")));
        const detail = document.createElement("span");
        detail.className = "result-detail";
        detail.textContent = (r.goaled ? `🏁${r.arrivalRank}着ゴール！ サイコロ ${r.rolls} 回` : `マス ${r.position} ・ サイコロ ${r.rolls} 回`) +
          ` ／ 総合スコア ${fmtNum(r.score)}点（資産${fmtNum(r.asset)}＋到着ボーナス${fmtNum(r.arrivalBonus)}）`;
        li.appendChild(name);
        li.appendChild(detail);
        if (r.stats) {
          const statsLine = document.createElement("span");
          statsLine.className = "result-detail";
          const colInfo = ` ／ 🏛️${r.buildings.length} 💎${r.treasures.length}` +
            ((r.land || 0) ? ` 🏡土地${r.land}` : "") +
            ((r.stocks || 0) ? ` 📈株${r.stocks}（時価${fmtNum(r.stocks * stockPriceNow())}G）` : "") +
            (r.insured ? " 🛡️保険" : "") + `（総資産 ${fmtNum(r.asset)}G）`;
          statsLine.textContent = `💰${fmtNum(r.stats.g)}G ❤${r.stats.happy} ⭐${r.stats.skill} 🍀${r.stats.luck}` + colInfo + (titles[r.idx] ? ` ／ ${titles[r.idx]}` : "");
          li.appendChild(statsLine);
        }
        list.appendChild(li);
      });
    }
    const modal = $("resultModal");
    if (modal) modal.hidden = false;
    launchConfetti();
  }
  const jobLast = () => jobBoardSpaces.length-1;
  // renderBoard から自分のローカル位置を参照するためのヘルパー（初期化順に依存しないよう try で守る）
  function localBoardPos(id) {
    try { return id==="jobBoard" ? job.position : (id==="lifeBoard" ? life.position : null); }
    catch (e) { return null; }
  }
  // ==== 部屋（ルーム）連携 ====
  // 部屋モード中は、自分の手番が終わるタイミング（ミッションを閉じたとき）に
  // DokudamiRoom.move で最終状態を送る。途中の状態変化（イベントでの前後移動など）は
  // 送らず、1手番＝1回の move にまとめる。
  const roomView = () => (window.DokudamiRoom&&window.DokudamiRoom.getView)?window.DokudamiRoom.getView():null;
  const roomActive = () => { const v=roomView(); return !!(v&&v.active); };
  const roomLinkPending = () => hasRoomLink && !roomActive();
  const roomMyTurn = () => !!(window.DokudamiRoom&&window.DokudamiRoom.isMyTurn&&window.DokudamiRoom.isMyTurn());
  let roomSyncedKey = ""; // 同期済みの部屋＋参加コード。新規入室のたびに部屋側状態へ合わせ直す
  function endJobRoomTurn(){
    const v=roomView();
    if(!roomActive()||(v&&v.game_over))return;
    if(roomMyTurn())window.DokudamiRoom.move({position:job.position,skip:job.skip,rolls:job.rolls,lastDice:job.lastDice||0}).catch(()=>{});
  }
  function endLifeRoomTurn(){
    const v=roomView();
    if(!roomActive()||(v&&v.game_over))return;
    if(roomMyTurn())window.DokudamiRoom.move({position:life.position,rolls:life.rolls,skip:life.skip,lastDice:life.lastDice||0,stats:life.stats,treasures:life.treasures,buildings:life.buildings,unlockedBuildings:life.unlockedBuildings||[],land:life.land||0,job:life.job||null}).catch(()=>{});
  }
  let lastTurnBannerKey = "";
  let turnPopTimer = null;
  function updateTurnSpotlight(view) {
    const banner = $("turnSpotlightBanner");
    if (!banner) return;
    if (!view || !view.active) {
      banner.hidden = true;
      lastTurnBannerKey = "";
      return;
    }
    const icons = ["🐱", "🐶", "🐰", "🦊", "🐻", "🐼"];
    const players = view.players || [];
    const curIdx = typeof view.turn_index === "number" ? view.turn_index : 0;
    const curP = players[curIdx] || null;
    const icon = icons[curIdx % icons.length];
    const over = !!view.game_over;
    const mine = !over && roomMyTurn();
    banner.hidden = false;
    banner.classList.toggle("is-my-turn", mine);
    banner.classList.toggle("is-other-turn", !over && !mine);
    banner.classList.toggle("is-game-over", over);

    if ($("turnSpotlightIcon")) $("turnSpotlightIcon").textContent = over ? "🏁" : (mine ? "🎲" : icon);
    if ($("turnSpotlightTitle")) {
      $("turnSpotlightTitle").textContent = over
        ? "対戦が終了しました！"
        : (mine ? "あなたのターン！" : `${icon} ${curP ? curP.name : "メンバー"}さんのターン`);
    }
    if ($("turnSpotlightSub")) {
      $("turnSpotlightSub").textContent = over
        ? "結果発表をチェックしよう"
        : (mine ? "サイコロを振って冒険を進めよう✨" : "相手がサイコロを振っています…");
    }
    if ($("turnSpotlightBadge")) {
      $("turnSpotlightBadge").textContent = over ? "FINISH" : (mine ? "YOUR TURN" : "WAITING");
    }

    const key = `${curIdx}:${view.turn_number || 0}:${mine ? "1" : "0"}`;
    const pop = $("turnChangePop");
    if (pop && !over && key !== lastTurnBannerKey) {
      const hadPrev = lastTurnBannerKey !== "";
      lastTurnBannerKey = key;
      if (hadPrev || mine) {
        if ($("turnChangeIcon")) $("turnChangeIcon").textContent = mine ? "🎲" : icon;
        if ($("turnChangeLabel")) {
          $("turnChangeLabel").textContent = mine
            ? "あなたのターン！"
            : `${curP ? curP.name : "メンバー"}さんのターン！`;
        }
        pop.classList.toggle("is-mine", mine);
        pop.hidden = false;
        if (turnPopTimer) clearTimeout(turnPopTimer);
        turnPopTimer = setTimeout(() => { pop.hidden = true; }, 2400);
      }
    }
  }
  function refreshRoomGate(){
    const v=roomView();
    updateTurnSpotlight(v);
    if(!roomActive())return;
    const over=!!(v&&v.game_over);
    const mine=!over&&roomMyTurn();
    // 自分のサイコロ演出・移動の最中は、ポーリング由来のゲート更新で
    // ボタンを奪わない（自分の操作はサーバー往復で止めない）
    if($("rollButton")&&!job.busy)$("rollButton").disabled=!mine||job.position>=jobLast();
    if($("lifeRollButton")&&!life.busy)$("lifeRollButton").disabled=!mine||life.position>=lifeLast();
    if($("lifeQuickRollBtn")&&!life.busy)$("lifeQuickRollBtn").disabled=!mine||life.position>=lifeLast();
    if($("modalRollButton"))$("modalRollButton").disabled=!mine;
  }
  // 相手の出目・移動表示用：前回同期時の各プレイヤー位置
  let prevRoomPositions = null;
  function announceRoomMoves(d, mode){
    const players = d.players || [];
    const cur = {};
    players.forEach((p, idx) => {
      cur[idx] = (p.state && typeof p.state.position === "number") ? p.state.position : 0;
    });
    if (prevRoomPositions) {
      players.forEach((p, idx) => {
        if (idx === d.you_index) return;
        if (!(idx in prevRoomPositions)) return; // 入室直後は表示しない
        const from = prevRoomPositions[idx], to = cur[idx];
        if (from === to) return;
        const name = p.name || ("プレイヤー" + (idx + 1));
        const dice = p.state && typeof p.state.lastDice === "number" ? p.state.lastDice : 0;
        let line;
        if (dice >= 1 && dice <= 6) {
          line = `🎲 ${name}さんは${dice}を出して ${from}→${to}マスへ${to > from ? "進んだ" : "移動した"}`;
        } else {
          const diff = to - from;
          line = `🎲 ${name}さんは${Math.abs(diff)}マス${diff > 0 ? "進んだ" : "戻った"}（${from}→${to}マス）`;
        }
        if (typeof npcShowToast === "function") npcShowToast({ name: name + "さん", img: "" }, line);
        if (mode === "life" && typeof pushLifeRecentEvent === "function") {
          pushLifeRecentEvent("🎲", name + "さんの手番", line.replace(/^🎲 /, ""));
          if (typeof renderLifeRecentEvents === "function") renderLifeRecentEvents();
        }
      });
    }
    prevRoomPositions = cur;
  }
  function applyRoomState(d){
    if(!d)return;
    const mode=$("jobBoard")?"job":($("lifeBoard")?"life":null);
    if(!mode)return;
    syncRoomUrl(); // 参加確定したらURLを ?room=CODE に固定し招待keyを消す
    const me=d.players&&d.players[d.you_index];
    // 入室（新規参加・別部屋への入り直し）のたびに、部屋側の自分の状態へ
    // 盤面を合わせ直す。ソロの保存位置や前の部屋の状態を引き継がない
    // （新規参加なら部屋側 state は空＝マス0から）。
    const _view=roomView();
    const _sess=(window.DokudamiRoom&&window.DokudamiRoom.getSession)?window.DokudamiRoom.getSession(mode):null;
    const syncKey=((_view&&_view.room_code)||"")+"#"+((_sess&&_sess.join_code)||"")+"#"+(typeof d.you_index==="number"?d.you_index:"");
    const isNewRoomSync=!!me&&syncKey!==roomSyncedKey;
    if(isNewRoomSync)prevRoomPositions=null; // 前の部屋との位置差分を誤って通知しない
    announceRoomMoves(d, mode);
    if(isNewRoomSync){
      roomSyncedKey=syncKey;
      const st=me.state||{};
      if(mode==="job"){
        job.position=Math.max(0,Math.min(jobLast(),st.position|0));
        job.skip=!!st.skip;
        job.rolls=(typeof st.rolls==="number")?st.rolls:0;
        job.lastDice=0;job.busy=false;
        updateJob();
      }
      else{
        life.position=Math.max(0,Math.min(lifeLastFromSettings(d.settings),st.position|0));
        life.rolls=(typeof st.rolls==="number")?st.rolls:0;
        life.skip=!!st.skip;
        life.treasures=Array.isArray(st.treasures)?st.treasures.slice():[];
        life.buildings=Array.isArray(st.buildings)?st.buildings.slice():[];
        life.unlockedBuildings=Array.isArray(st.unlockedBuildings)?st.unlockedBuildings.slice():life.buildings.slice();
        life.land=st.land|0;
        life.job=st.job&&st.job.name?{name:st.job.name,salary:st.job.salary|0}:null;
        life.stats=clampLifeStats(Object.assign({},LIFE_STATS0,st.stats||{}));
        life.stocks=Math.max(0,st.stocks|0);
        life.insured=!!st.insured;
        life.lastDice=0;life.busy=false;
        setStockPrice(500);
        updateLife();
      }
    }else{
      // 自分の盤面はローカルが正。他プレイヤーのコマ表示だけ更新する
      if(me&&me.state&&typeof me.state.rolls==="number"){
        if(mode==="job")job.rolls=Math.max(job.rolls,me.state.rolls);
        else life.rolls=Math.max(life.rolls,me.state.rolls);
      }
      if(mode==="job")updateJob();else updateLife();
    }
    refreshRoomGate();
    maybeShowResult(d);
  }
  if(window.DokudamiRoom&&window.DokudamiRoom.setUpdateHandler)window.DokudamiRoom.setUpdateHandler(applyRoomState);
  // ==== 対戦結果（ランキング＋紙吹雪） ====
  // 順位：ゴールした人が先（到達した通しターン番号 goal_turn の小さい順）。
  // 未ゴールの人はゴールに近い（位置が大きい）順。同条件は参加順で安定させる。
  function computeRanking(view) {
    const last = view.mode === "job" ? jobLast() : lifeLastFromSettings(view.settings);
    const rows = (view.players || []).map((p, idx) => {
      const st = p.state || {};
      const pos = typeof st.position === "number" ? st.position : 0;
      const stats = (view.mode === "life" && st.stats && typeof st.stats === "object")
        ? clampLifeStats(Object.assign({}, LIFE_STATS0, st.stats)) : null;
      const buildings = Array.isArray(st.buildings) ? st.buildings : [];
      const treasures = Array.isArray(st.treasures) ? st.treasures : [];
      return {
        idx: idx,
        name: p.name || ("プレイヤー" + (idx + 1)),
        pos: pos,
        rolls: typeof st.rolls === "number" ? st.rolls : 0,
        stats: stats,
        buildings: buildings,
        treasures: treasures,
        asset: stats ? calcLifeAsset(stats, buildings, treasures, st.land|0) : 0,
        land: st.land|0,
        goaled: pos >= last,
        goalTurn: typeof st.goal_turn === "number" ? st.goal_turn : null
      };
    });
    rows.sort((a, b) => {
      if (a.goaled !== b.goaled) return a.goaled ? -1 : 1;
      if (a.goaled && b.goaled) {
        const ga = a.goalTurn === null ? Infinity : a.goalTurn;
        const gb = b.goalTurn === null ? Infinity : b.goalTurn;
        if (ga !== gb) return ga - gb;
      }
      if (!a.goaled && !b.goaled && a.pos !== b.pos) return b.pos - a.pos;
      return a.idx - b.idx;
    });
    return rows;
  }
  function launchConfetti() {
    const layer = $("confettiLayer");
    if (!layer) return;
    layer.innerHTML = "";
    const colors = ["#57a047", "#d5a94b", "#e58bb1", "#7fb069", "#f2d16b", "#bd829a"];
    for (let i = 0; i < 42; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      const size = 6 + Math.random() * 8;
      piece.style.left = (Math.random() * 100) + "%";
      piece.style.setProperty("--drift", ((Math.random() * 120) - 60).toFixed(0) + "px");
      piece.style.animationDuration = (2.2 + Math.random() * 1.8).toFixed(2) + "s";
      piece.style.animationDelay = (Math.random() * 0.7).toFixed(2) + "s";
      if (i % 3 === 0) {
        // 花びら型はインラインSVG（外部ライブラリなし）
        piece.innerHTML = `<svg viewBox="0 0 20 20" width="${(size + 4).toFixed(0)}" height="${(size + 4).toFixed(0)}" aria-hidden="true"><path d="M10 1 C15 6 15 13 10 19 C5 13 5 6 10 1 Z" fill="${colors[i % colors.length]}"/></svg>`;
      } else {
        piece.style.width = size + "px";
        piece.style.height = (size * 0.62) + "px";
        piece.style.background = colors[i % colors.length];
        piece.style.borderRadius = i % 2 ? "50%" : "2px";
      }
      layer.appendChild(piece);
    }
  }
  let resultShown = false;
  function maybeShowResult(view) {
    if (!view || !view.game_over) { resultShown = false; return; }
    if (resultShown) return;
    resultShown = true;
    const modal = $("resultModal");
    if (!modal) return;
    const list = $("resultList");
    if (list) {
      list.innerHTML = "";
      const icons = ["🐱", "🐶", "🐰", "🦊", "🐻", "🐼"];
      const medals = ["🥇", "🥈", "🥉"];
      const rows = computeRanking(view);
      // 人生版の称号：各ステータスの1位に付ける（同点は参加順で先の人）
      const titles = {};
      if (view.mode === "life") {
        [["happy", "👑 最幸の人生"], ["asset", "💰 大富豪"], ["skill", "⭐ 天才肌"], ["luck", "🍀 強運の持ち主"]].forEach((pair) => {
          let best = -1;
          let bestIdx = -1;
          rows.forEach((r) => {
            const val = pair[0] === "asset" ? r.asset : (r.stats ? r.stats[pair[0]] : -1);
            if (r.stats && val > best) { best = val; bestIdx = r.idx; }
          });
          if (bestIdx >= 0) titles[bestIdx] = titles[bestIdx] ? titles[bestIdx] + " ・ " + pair[1] : pair[1];
        });
      }
      rows.forEach((r, i) => {
        const li = document.createElement("li");
        li.className = "result-row" + (i === 0 ? " first" : "");
        const name = document.createElement("span");
        name.className = "result-name";
        name.textContent = (medals[i] || ((i + 1) + "位")) + " " + icons[r.idx % 6] + " " + r.name + (r.idx === view.you_index ? "（あなた）" : "");
        const detail = document.createElement("span");
        detail.className = "result-detail";
        detail.textContent = r.goaled ? `ゴール！ サイコロ ${r.rolls} 回` : `マス ${r.pos} ・ サイコロ ${r.rolls} 回`;
        li.appendChild(name);
        li.appendChild(detail);
        if (r.stats) {
          const statsLine = document.createElement("span");
          statsLine.className = "result-detail";
          const colInfo = ` ／ 🏛️${r.buildings.length} 💎${r.treasures.length}` +
            ((r.land||0) ? ` 🏡土地${r.land}` : "") + `（総資産 ${fmtNum(r.asset)}G）`;
          statsLine.textContent = `💰${fmtNum(r.stats.g)}G ❤${r.stats.happy} ⭐${r.stats.skill} 🍀${r.stats.luck}` + colInfo + (titles[r.idx] ? ` ／ ${titles[r.idx]}` : "");
          li.appendChild(statsLine);
        }
        list.appendChild(li);
      });
    }
    modal.hidden = false;
    launchConfetti();
  }
  if ($("closeResult")) $("closeResult").addEventListener("click", () => { if ($("resultModal")) $("resultModal").hidden = true; });

  // ==== マス演出用 SVG アニメーション ====
  function renderEventAnim(el, kind) {
    if (!el) return;
    const k = kind || "default";
    const svgs = {
      coin: `<svg class="fx-svg fx-coin" viewBox="0 0 120 90"><ellipse cx="60" cy="78" rx="34" ry="7" fill="#e9dfc7"/><rect x="34" y="42" width="52" height="32" rx="7" fill="#d48c46" stroke="#8c5422" stroke-width="2.5"/><path d="M32 45 Q60 22 88 45 Z" fill="#f0a85b" stroke="#8c5422" stroke-width="2.5"/><rect x="55" y="42" width="10" height="12" rx="3" fill="#ffe169" stroke="#8c5422" stroke-width="1.5"/><g class="fx-pop-1"><circle cx="42" cy="24" r="9" fill="#ffd166" stroke="#c9931c" stroke-width="2"/><text x="42" y="28" text-anchor="middle" font-size="10" font-weight="900" fill="#9a6b07">G</text></g><g class="fx-pop-2"><circle cx="62" cy="14" r="10" fill="#ffe169" stroke="#c9931c" stroke-width="2"/><text x="62" y="18" text-anchor="middle" font-size="11" font-weight="900" fill="#9a6b07">G</text></g><g class="fx-pop-3"><circle cx="80" cy="26" r="8" fill="#ffd166" stroke="#c9931c" stroke-width="2"/><text x="80" y="30" text-anchor="middle" font-size="9" font-weight="900" fill="#9a6b07">G</text></g></svg>`,
      spend: `<svg class="fx-svg fx-spend" viewBox="0 0 120 90"><circle cx="60" cy="48" r="24" fill="#f3ebf8" stroke="#c7b2d6" stroke-width="2"/><path d="M22 42 Q34 28 44 42" fill="none" stroke="#a6b9d9" stroke-width="3" stroke-linecap="round"/><path d="M76 42 Q86 28 98 42" fill="none" stroke="#a6b9d9" stroke-width="3" stroke-linecap="round"/><g class="fx-float"><circle cx="60" cy="48" r="14" fill="#ffe169" stroke="#c9931c" stroke-width="2"/><text x="60" y="53" text-anchor="middle" font-size="14" font-weight="900" fill="#9a6b07">G</text></g><path d="M60 18 L60 8 M48 22 L42 13 M72 22 L78 13" stroke="#d58aa6" stroke-width="2.5" stroke-linecap="round"/></svg>`,
      heart: `<svg class="fx-svg fx-heart" viewBox="0 0 120 90"><g class="fx-pulse"><path d="M60 72 C34 56 26 36 37 25 C46 16 57 22 60 30 C63 22 74 16 83 25 C94 36 86 56 60 72 Z" fill="#ff8fab" stroke="#d85c80" stroke-width="2.5"/></g><g class="fx-float"><path d="M26 32 C20 28 19 21 23 18 C26 16 29 19 30 22 C31 19 34 16 37 18 C41 21 40 28 34 32 Z" fill="#ffb3c6"/><circle cx="92" cy="24" r="4" fill="#ffe169"/><circle cx="96" cy="56" r="3" fill="#ffb3c6"/></g></svg>`,
      skill: `<svg class="fx-svg fx-skill" viewBox="0 0 120 90"><g class="fx-spin-slow" style="transform-origin:60px 42px"><circle cx="60" cy="42" r="28" fill="none" stroke="#9dd6f5" stroke-width="2.5" stroke-dasharray="6 6"/></g><path d="M60 18 C46 18 38 28 40 40 C41 48 48 52 49 60 L71 60 C72 52 79 48 80 40 C82 28 74 18 60 18 Z" fill="#fff3b0" stroke="#e0a92b" stroke-width="2.5"/><rect x="50" y="61" width="20" height="7" rx="3" fill="#90a4ae"/><rect x="53" y="69" width="14" height="5" rx="2.5" fill="#78909c"/><polygon class="fx-pop-2" points="28,26 31,32 37,33 32,37 33,43 28,40 23,43 24,37 19,33 25,32" fill="#ffd166"/><polygon class="fx-pop-3" points="94,24 96,29 101,30 97,33 98,38 94,35 90,38 91,33 87,30 92,29" fill="#7ecbf7"/></svg>`,
      luck: `<svg class="fx-svg fx-luck" viewBox="0 0 120 90"><g class="fx-sway" style="transform-origin:60px 76px"><path d="M60 76 Q58 58 60 44" stroke="#4f9d57" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="50" cy="36" r="12" fill="#81c784" stroke="#4f9d57" stroke-width="2"/><circle cx="70" cy="36" r="12" fill="#81c784" stroke="#4f9d57" stroke-width="2"/><circle cx="50" cy="54" r="12" fill="#66bb6a" stroke="#4f9d57" stroke-width="2"/><circle cx="70" cy="54" r="12" fill="#66bb6a" stroke="#4f9d57" stroke-width="2"/></g><circle class="fx-pop-1" cx="28" cy="24" r="4" fill="#ffe169"/><circle class="fx-pop-2" cx="94" cy="26" r="5" fill="#ffd1dc"/><circle class="fx-pop-3" cx="88" cy="64" r="3.5" fill="#9dd6f5"/></svg>`,
      warp: `<svg class="fx-svg fx-warp" viewBox="0 0 120 90"><ellipse cx="60" cy="72" rx="32" ry="7" fill="#cbe8ff" opacity="0.7"/><g class="fx-ufo"><polygon points="44,44 76,44 88,72 32,72" fill="#b8f2e6" opacity="0.45"/><path d="M44 34 Q60 12 76 34 Z" fill="#a8e6ff" stroke="#5d9cec" stroke-width="2"/><ellipse cx="60" cy="38" rx="28" ry="10" fill="#e0bbf9" stroke="#8e6bb8" stroke-width="2.2"/><circle cx="44" cy="38" r="3" fill="#ffe169"/><circle cx="60" cy="40" r="3" fill="#ffe169"/><circle cx="76" cy="38" r="3" fill="#ffe169"/></g></svg>`,
      curse: `<svg class="fx-svg fx-curse" viewBox="0 0 120 90"><circle class="fx-pulse" cx="60" cy="46" r="32" fill="#eadbf5" opacity="0.65"/><g class="fx-sway" style="transform-origin:60px 76px"><path d="M60 76 C58 60 62 46 60 32" stroke="#4e7a48" stroke-width="3.5" fill="none"/><ellipse cx="60" cy="34" rx="14" ry="7" fill="#fff" stroke="#b6a0c9"/><ellipse cx="45" cy="42" rx="13" ry="6" transform="rotate(-24 45 42)" fill="#fff" stroke="#b6a0c9"/><ellipse cx="75" cy="42" rx="13" ry="6" transform="rotate(24 75 42)" fill="#fff" stroke="#b6a0c9"/><rect x="56" y="14" width="8" height="20" rx="4" fill="#d9b26f"/></g><path class="fx-float" d="M28 28 Q34 20 40 28 T52 28" fill="none" stroke="#9b72cf" stroke-width="2.5" stroke-linecap="round"/><path class="fx-float" d="M74 22 Q80 14 86 22 T98 22" fill="none" stroke="#9b72cf" stroke-width="2.5" stroke-linecap="round"/></svg>`,
      rest: `<svg class="fx-svg fx-rest" viewBox="0 0 120 90"><g class="fx-float"><path d="M30 58 Q30 42 46 42 Q54 28 70 34 Q86 32 90 48 Q98 50 96 60 L30 60 Z" fill="#e8f4fc" stroke="#8fb8d6" stroke-width="2.2"/><circle cx="52" cy="50" r="2" fill="#5e7e99"/><circle cx="70" cy="50" r="2" fill="#5e7e99"/><path d="M58 55 Q61 57 64 55" stroke="#5e7e99" stroke-width="2" fill="none" stroke-linecap="round"/></g><text class="fx-pop-1" x="80" y="28" font-size="14" font-weight="900" fill="#7b9eb8">Z</text><text class="fx-pop-2" x="92" y="18" font-size="11" font-weight="900" fill="#9fb9ce">z</text></svg>`,
      dice: `<svg class="fx-svg fx-dice" viewBox="0 0 120 90"><g class="fx-pop-2" style="transform-origin:60px 46px"><rect x="36" y="22" width="48" height="48" rx="12" fill="#fffdf7" stroke="#bd829a" stroke-width="3" transform="rotate(-10 60 46)"/><circle cx="48" cy="36" r="4" fill="#bd829a"/><circle cx="60" cy="46" r="4.5" fill="#e0566b"/><circle cx="72" cy="56" r="4" fill="#bd829a"/></g><circle class="fx-pop-1" cx="24" cy="24" r="4" fill="#ffe169"/><circle class="fx-pop-3" cx="96" cy="26" r="4.5" fill="#9dd6f5"/></svg>`,
      treasure: `<svg class="fx-svg fx-treasure" viewBox="0 0 120 90"><g class="fx-pulse"><polygon points="60,12 86,34 60,72 34,34" fill="#a8e6ff" stroke="#5a9bd4" stroke-width="2.5"/><polygon points="60,12 72,34 60,72 48,34" fill="#dff5ff"/><line x1="34" y1="34" x2="86" y2="34" stroke="#5a9bd4" stroke-width="2"/></g><circle class="fx-pop-1" cx="26" cy="28" r="4" fill="#ffe169"/><circle class="fx-pop-2" cx="94" cy="24" r="5" fill="#ffb3c6"/><circle class="fx-pop-3" cx="90" cy="62" r="4" fill="#b5ead7"/></svg>`,
      choice: `<svg class="fx-svg fx-choice" viewBox="0 0 120 90"><g class="fx-tilt-l"><rect x="24" y="20" width="32" height="48" rx="7" fill="#ffd9e6" stroke="#c97296" stroke-width="2.2"/><text x="40" y="50" text-anchor="middle" font-size="18" font-weight="900" fill="#9c4569">A</text></g><g class="fx-tilt-r"><rect x="64" y="20" width="32" height="48" rx="7" fill="#d9f2ff" stroke="#6aa3c9" stroke-width="2.2"/><text x="80" y="50" text-anchor="middle" font-size="18" font-weight="900" fill="#3a6c8f">B</text></g></svg>`,
      goal: `<svg class="fx-svg fx-goal" viewBox="0 0 120 90"><path d="M16 68 Q60 10 104 68" fill="none" stroke="#ffb3c6" stroke-width="8" opacity="0.7"/><path d="M22 68 Q60 18 98 68" fill="none" stroke="#ffe599" stroke-width="7" opacity="0.75"/><path d="M28 68 Q60 26 92 68" fill="none" stroke="#b5ead7" stroke-width="7" opacity="0.75"/><rect x="38" y="42" width="44" height="32" rx="4" fill="#fffdf7" stroke="#c97296" stroke-width="2"/><polygon points="40,42 48,26 56,42" fill="#f39ec0"/><polygon points="52,42 60,20 68,42" fill="#9dd6f5"/><polygon points="64,42 72,26 80,42" fill="#ffe169"/><rect x="54" y="54" width="12" height="20" rx="6" fill="#d89ab8"/></svg>`,
      default: `<svg class="fx-svg fx-default" viewBox="0 0 120 90"><g class="fx-sway" style="transform-origin:60px 76px">${dokudamiSvg().replace('<svg class="dokudami-svg" viewBox="0 0 100 130" aria-hidden="true">', '<g transform="translate(30,8) scale(0.6)">').replace('</svg>', '</g>')}</g><circle class="fx-pop-1" cx="28" cy="24" r="3.5" fill="#ffe169"/><circle class="fx-pop-2" cx="92" cy="28" r="4" fill="#b5ead7"/></svg>`
    };
    el.innerHTML = svgs[k] || svgs.default;
  }

  function setJobEvent(title,text,actions="") {
    if($("eventTitle"))$("eventTitle").textContent=title;
    if($("eventText"))$("eventText").textContent=text;
    if($("eventActions"))$("eventActions").innerHTML=actions;
    if($("missionBarTitle"))$("missionBarTitle").textContent=title;
    if($("missionBarText"))$("missionBarText").textContent=text;
  }
  const missionModal=$("missionModal");
  // ミッションモーダルから「マス名：ひと言」を投稿する。
  // 部屋対戦中は部屋チャットへ、ソロではローカルログ（localStorage）にメモする。
  let missionChatTitle="";
  let missionChatSending=false;
  const SOLO_CHAT_KEY="dokudamiJobSoloChatLog:v1";
  const SOLO_CHAT_MAX=50;
  function missionChatIsRoom() {
    return roomActive()&&window.DokudamiRoom&&typeof window.DokudamiRoom.sendChat==="function";
  }
  function loadSoloChatLog() {
    try {
      const arr=JSON.parse(localStorage.getItem(SOLO_CHAT_KEY)||"[]");
      return Array.isArray(arr)?arr.filter((m)=>m&&typeof m.body==="string").slice(-SOLO_CHAT_MAX):[];
    } catch (e) { return []; }
  }
  function saveSoloChatLog(items) {
    try { localStorage.setItem(SOLO_CHAT_KEY,JSON.stringify(items.slice(-SOLO_CHAT_MAX))); } catch (e) {}
  }
  function clearSoloChatLog() {
    try { localStorage.removeItem(SOLO_CHAT_KEY); } catch (e) {}
  }
  function missionChatPlaceholder(title) {
    const t=String(title||"").trim();
    if(!t)return "ひと言を投稿";
    if(/[！!？?]$/.test(t)||t==="1回休み")return `「${t}」の感想をひと言`;
    return `${t}をひと言`;
  }
  function setupMissionChat(title) {
    missionChatTitle=String(title||"").trim();
    closeMissionChatModal();
    const openBtn=$("missionChatOpenBtn");
    if(!openBtn)return;
    openBtn.hidden=false;
    openBtn.innerHTML=missionChatIsRoom()
      ? '<i class="fa-solid fa-comments" aria-hidden="true"></i> チャットに投稿'
      : '<i class="fa-solid fa-pen" aria-hidden="true"></i> ひと言をメモ';
  }
  function renderSoloMissionChatLog(dst) {
    dst.innerHTML="";
    const items=loadSoloChatLog();
    if(!items.length){
      const row=document.createElement("div");
      row.className="chat-row mission-chat-empty";
      row.textContent="まだメモはないよ";
      dst.appendChild(row);
    } else {
      items.forEach((m)=>{
        const row=document.createElement("div");
        row.className="chat-row mine";
        const head=document.createElement("span");
        head.className="chat-name";
        let time="";
        if(m.at){
          const dt=new Date(m.at);
          if(!isNaN(dt))time=" "+(dt.getMonth()+1)+"/"+dt.getDate()+" "+("0"+dt.getHours()).slice(-2)+":"+("0"+dt.getMinutes()).slice(-2);
        }
        head.textContent=(m.name||"あなた")+time;
        const text=document.createElement("span");
        text.className="chat-body";
        text.textContent=m.body||"";
        row.appendChild(head);
        row.appendChild(text);
        dst.appendChild(row);
      });
    }
    dst.scrollTop=dst.scrollHeight;
  }
  // チャットモーダルのログ：部屋は下部chatLogをミラー（ポーリング描画に追随）、ソロはローカルログ
  function mirrorMissionChatLog() {
    const dst=$("missionChatLog");
    if(!dst)return;
    if(!missionChatIsRoom()){renderSoloMissionChatLog(dst);return;}
    const src=$("chatLog");
    dst.innerHTML=src?src.innerHTML:"";
    if(!dst.children||!dst.children.length){
      const row=document.createElement("div");
      row.className="chat-row mission-chat-empty";
      row.textContent="まだメッセージはないよ";
      dst.appendChild(row);
    }
    dst.scrollTop=dst.scrollHeight;
  }
  let missionChatMirrorBound=false;
  function bindMissionChatMirror() {
    if(missionChatMirrorBound)return;
    const src=$("chatLog");
    if(!src||typeof MutationObserver!=="function")return;
    missionChatMirrorBound=true;
    new MutationObserver(()=>{
      const m=$("missionChatModal");if(m&&!m.hidden)mirrorMissionChatLog();
      const h=$("memoHistoryModal");if(h&&!h.hidden)renderMemoHistory();
    }).observe(src,{childList:true,subtree:true,characterData:true});
  }
  function openMissionChatModal() {
    const modal=$("missionChatModal");
    if(!modal)return;
    bindMissionChatMirror();
    const inRoom=missionChatIsRoom();
    const eyebrow=$("missionChatEyebrow");
    if(eyebrow)eyebrow.textContent=inRoom?"ROOM CHAT":"SOLO MEMO";
    const heading=$("missionChatModalTitle");
    if(heading)heading.textContent=inRoom?"チャットに投稿":"ひと言メモ";
    const lead=$("missionChatLead");
    if(lead)lead.textContent=inRoom
      ? (missionChatTitle?`「${missionChatTitle}」のひと言をみんなのチャットに投稿できるよ`:"みんなのチャットに投稿できるよ")
      : (missionChatTitle?`「${missionChatTitle}」のひと言をメモしておこう`:"ひと言をメモしておこう");
    const input=$("missionChatInput");
    if(input){input.value="";input.placeholder=missionChatPlaceholder(missionChatTitle);input.disabled=false;}
    const btn=$("missionChatSendBtn");
    if(btn){btn.disabled=false;btn.innerHTML=inRoom
      ? '<i class="fa-solid fa-paper-plane" aria-hidden="true"></i> 投稿'
      : '<i class="fa-solid fa-pen" aria-hidden="true"></i> メモ';}
    const status=$("missionChatStatus");
    if(status){status.textContent="";status.classList.remove("is-error");}
    mirrorMissionChatLog();
    modal.hidden=false;
    if(input&&typeof input.focus==="function")input.focus();
  }
  function closeMissionChatModal() {
    const modal=$("missionChatModal");
    if(modal)modal.hidden=true;
  }
  // ひと言メモ履歴：ソロはローカルログ全件（古い順）、部屋は下部chatLogをミラー
  function renderMemoHistory() {
    const dst=$("memoHistoryLog");
    if(!dst)return;
    const inRoom=missionChatIsRoom();
    const eyebrow=$("memoHistoryEyebrow");
    if(eyebrow)eyebrow.textContent=inRoom?"ROOM CHAT":"SOLO MEMO";
    const heading=$("memoHistoryTitle");
    if(heading)heading.textContent=inRoom?"💬 チャット履歴":"✏️ ひと言メモ履歴";
    const lead=$("memoHistoryLead");
    if(!inRoom){
      const count=loadSoloChatLog().length;
      if(lead)lead.textContent=count?`これまでのひと言メモ ${count}件（古い順）`:"";
      renderSoloMissionChatLog(dst);
      return;
    }
    if(lead)lead.textContent="部屋のみんなのチャット履歴だよ（古い順）";
    const src=$("chatLog");
    dst.innerHTML=src?src.innerHTML:"";
    if(!dst.children||!dst.children.length){
      const row=document.createElement("div");
      row.className="chat-row mission-chat-empty";
      row.textContent="まだメッセージはないよ";
      dst.appendChild(row);
    }
    dst.scrollTop=dst.scrollHeight;
  }
  function openMemoHistoryModal() {
    const modal=$("memoHistoryModal");
    if(!modal)return;
    bindMissionChatMirror();
    renderMemoHistory();
    modal.hidden=false;
    // 表示後に最新（最下部）へスクロール
    const dst=$("memoHistoryLog");
    if(dst)dst.scrollTop=dst.scrollHeight;
  }
  function closeMemoHistoryModal() {
    const modal=$("memoHistoryModal");
    if(modal)modal.hidden=true;
  }
  function postMissionChat() {
    if(missionChatSending)return;
    const input=$("missionChatInput"),btn=$("missionChatSendBtn"),status=$("missionChatStatus");
    if(!input)return;
    const text=input.value.trim();
    if(!text){
      if(status){status.textContent="ひと言入れてね";status.classList.add("is-error");}
      if(typeof input.focus==="function")input.focus();
      return;
    }
    const body=(missionChatTitle?missionChatTitle+"：":"")+text;
    if(!missionChatIsRoom()){
      const items=loadSoloChatLog();
      items.push({name:playerName(),body:body,at:Date.now()});
      saveSoloChatLog(items);
      input.value="";
      mirrorMissionChatLog();
      if(status){status.textContent="メモしたよ ✓";status.classList.remove("is-error");}
      return;
    }
    missionChatSending=true;
    if(btn){btn.disabled=true;btn.textContent="投稿中…";}
    if(status){status.textContent="";status.classList.remove("is-error");}
    window.DokudamiRoom.sendChat(body).then(()=>{
      input.value="";
      mirrorMissionChatLog();
      if(status){status.textContent="投稿したよ ✓";status.classList.remove("is-error");}
    }).catch(()=>{
      if(status){status.textContent="投稿できなかった…もう一度試してね";status.classList.add("is-error");}
    }).finally(()=>{
      missionChatSending=false;
      if(btn){btn.disabled=false;btn.innerHTML='<i class="fa-solid fa-paper-plane" aria-hidden="true"></i> 投稿';}
    });
  }
  function openMission(title,text,actionsHtml,animKind) {
    if(!missionModal){return;}
    if($("missionTitle"))$("missionTitle").textContent=title;
    if($("missionText"))$("missionText").textContent=text;
    renderEventAnim($("jobEventAnim"), animKind || "default");
    const box=$("missionActions");
    if(box){box.innerHTML=actionsHtml||"";bindJobActions(box);}
    setupMissionChat(title);
    missionModal.hidden=false;
  }
  function closeMissionModal() {
    if(missionModal)missionModal.hidden=true;
    if($("rollButton")&&job.position<jobLast())$("rollButton").disabled=false;
    endJobRoomTurn();
    refreshRoomGate();
  }
  function bindJobActions(box) {
    if(!box)return;
    box.querySelectorAll("button[data-move]").forEach((btn)=>{
      btn.addEventListener("click",()=>{
        const d=parseInt(btn.getAttribute("data-move"),10)||0;
        if(missionModal)missionModal.hidden=true;
        job.position=Math.max(0,Math.min(jobLast(),job.position+d));
        updateJob();
        if($("turnStatus"))$("turnStatus").textContent=d>0?`イベントで ${d}マス進んだ！`:`イベントで ${-d}マス戻った……`;
        finishJobSpace();
      });
    });
  }
  function updateJob() {
    syncRoomUrl();
    renderBoard("jobBoard",jobSpacesNow(),job.position,jobPath);
    const last=jobLast();
    if($("positionText"))$("positionText").textContent=job.position===0?"START / 0":job.position===last?`GOAL / ${last}`:`マス ${job.position} / ${last}`;
    if($("progressBar"))$("progressBar").style.width=(job.position/last*100)+"%";
    updateSoloRulePanel();
    // 部屋対戦中の状態でソロの続きを上書きしない
    if(window.DokudamiSave&&!roomActive())window.DokudamiSave.onUpdate("job",{position:job.position,skip:job.skip});
  }
  const roulette=$("rouletteModal");
  // ルーレット状態: idle=未スピン / spinning=判定中 / done=結果表示済み（ボタンが「すすむ」になる）
  let rouletteState="idle";
  let rouletteTurnEnded=false;
  function showRoulette(){
    if(!roulette)return;
    rouletteState="idle";
    rouletteTurnEnded=false;
    roulette.hidden=false;
    $("rouletteResult").textContent="";
    $("rouletteResult").className="roulette-result";
    const wheel=$("rouletteWheel");
    if(wheel){wheel.classList.remove("spinning");wheel.style.transition="none";wheel.style.transform="rotate(0deg)";void wheel.offsetWidth;wheel.style.transition="";}
    const sb=$("spinButton");
    if(sb){sb.textContent="ルーレットを回す";sb.disabled=false;}
  }
  function closeRouletteModal(){
    if(!roulette||roulette.hidden)return;
    if(rouletteState==="spinning")return; // 判定中（900ms）は閉じさせない
    roulette.hidden=true;
    if(rouletteTurnEnded)return; // ターン終了処理は1回だけ
    rouletteTurnEnded=true;
    if(job.position<jobLast()&&rollButton)rollButton.disabled=false;
    endJobRoomTurn();
    refreshRoomGate();
  }
  function goalTexts() {
    return uraMode?["ゴール！（裏）","ドクダミ畑を卒業！ 真のゴールは内定先に入社すること。お疲れ様でした！"]:["ゴール！","お疲れ様でした！ 素敵な社会人になれますように！"];
  }
  function goalJobEvent() {
    const g=goalTexts();
    setJobEvent(g[0],g[1]);
    if($("rollButton"))$("rollButton").disabled=true;
  }
  function finishJobSpace() {
    const s=jobSpacesNow()[job.position];
    const eff=s[3];
    if(job.position===jobLast()){goalJobEvent();const g=goalTexts();openMission(g[0],g[1],"","goal");return;}
    if(eff==="roulette"){setJobEvent(s[0],s[2]);showRoulette();return;}
    if(eff==="skip"){job.skip=true;setJobEvent(s[0],s[2]);if($("turnStatus"))$("turnStatus").textContent="ハプニング！ 次のターンは1回休み";openMission(s[0],s[2],"","rest");return;}
    if(eff==="plusChoice"){setJobEvent(s[0],s[2]);openMission(s[0],s[2],`<button class="action-button" data-move="1" type="button">理由を言えた！ 1マスすすむ</button>`,"choice");return;}
    if(eff==="suitChoice"){setJobEvent(s[0],s[2]);openMission(s[0],s[2],`<button class="action-button" data-move="1" type="button">はい（+1マス）</button><button class="action-button sub" data-move="-1" type="button">いいえ（-1マス）</button>`,"choice");return;}
    setJobEvent(s[0],s[2]);
    openMission(s[0],s[2],"","default");
  }
  const rollButton=$("rollButton");
  buildDice($("dice"));
  buildDice($("modalDice"));
  function rollJobWith(diceEl, after) {
    if(roomLinkPending()){if($("turnStatus"))$("turnStatus").textContent="部屋に接続中… 少し待ってから振ってね";return;}
    if(roomActive()&&!roomMyTurn()){if($("turnStatus"))$("turnStatus").textContent="相手のターンだよ";return;}
    if(job.busy||job.position>=jobLast())return;
    if(job.skip){
      job.skip=false;job.lastDice=0;
      sproutDokudami();
      if(after)after();
      const t="1回休み";
      const x=uraMode?"休んでいる間にもドクダミは育つ。次のターンから再開。":"ハプニングの余波で、このターンはお休み。次のターンから再開！";
      setJobEvent(t,x);
      if($("turnStatus"))$("turnStatus").textContent="1回休みでやり過ごした";
      openMission(t,x,"","rest");
      return;
    }
    job.busy=true;if(rollButton)rollButton.disabled=true;
    job.rolls++;
    const n=Math.floor(Math.random()*6)+1;
    job.lastDice=n;
    const isModalDice = diceEl === $("modalDice");
    const modalRes = $("modalDiceResult");
    if (isModalDice && modalRes) {
      modalRes.textContent = "🎲 サイコロを振っています…";
      modalRes.classList.remove("is-landed");
      modalRes.hidden = false;
    }
    tumbleDice(diceEl,n,()=>{
      const raw=job.position+n;
      const landed=landedPosition(raw,jobLast());
      const bounced=landed!==raw&&landed<jobLast();
      job.position=landed;
      updateJob();
      sproutDokudami();
      if($("turnStatus"))$("turnStatus").textContent=bounced?`${n}が出た！ ゴールを行き過ぎて ${raw-landed}マス戻った`:`${n}が出た！ ${n}マス進んだ！`;
      if(after)after();
      finishJobSpace();
      job.busy=false;
      if(job.position<jobLast()&&rollButton)rollButton.disabled=false;
    }, (rolled) => {
      if (isModalDice && modalRes) {
        const raw = job.position + rolled;
        const landed = landedPosition(raw, jobLast());
        const bounced = landed !== raw && landed < jobLast();
        modalRes.textContent = bounced
          ? `🎲 ${rolled} が出た！ 行き過ぎて ${raw - landed}マス戻る！`
          : (landed === jobLast() ? `🎲 ${rolled} が出た！ ゴール！🏁` : `🎲 ${rolled} が出た！ → ${rolled}マスすすむ！`);
        modalRes.classList.add("is-landed");
        modalRes.hidden = false;
      }
    }, isModalDice ? 10 : 0);
  }
  if(rollButton)rollButton.addEventListener("click",()=>rollJobWith($("dice"),null));
  const spinButton=$("spinButton");
  if(spinButton)spinButton.addEventListener("click",()=>{
    if(rouletteState==="done"){closeRouletteModal();return;} // 結果表示後は「すすむ」ボタン
    if(rouletteState!=="idle")return; // スピンは1回だけ
    rouletteState="spinning";
    spinButton.disabled=true;
    const good=Math.random()<0.5;
    // 針（上）が結果の半分を指すよう回転させる。当たり=右半分→-90°、ハズレ=左半分→+90°（±50°の揺らぎ）
    const wheel=$("rouletteWheel");
    if(wheel){
      const jitter=Math.floor(Math.random()*101)-50;
      wheel.style.transform="rotate("+(720+(good?-90:90)+jitter)+"deg)";
    }
    $("rouletteResult").textContent="運命を判定中……";
    setTimeout(()=>{
      $("rouletteResult").className="roulette-result "+(good?"good":"bad");
      $("rouletteResult").textContent=good?(uraMode?"✨ スッキリした（気がする）！ 2マスすすむ":"✨ 悩みがスッキリ！ 2マスすすむ"):(uraMode?"💥 ストレス倍増！ 怪文書が届いて3マス戻る":"💥 ストレス倍増！ 3マス戻る");
      if(good){job.position=Math.min(jobLast(),job.position+2);}else{job.position=Math.max(0,job.position-3);}
      updateJob();
      if(job.position===jobLast()){goalJobEvent();}
      else{
        if(uraMode){setJobEvent(good?"相談してスッキリ…？":"相談してストレス倍増！",good?"気持ちが軽くなった（気がする）。2マスすすもう。ただし帰り際に講座の勧誘つき。":"『お母様に共有しました😊』の連絡つき。3マス戻ろう。");}
        else{setJobEvent(good?"相談してスッキリ！":"相談してストレス倍増！",good?"気持ちが軽くなった！ 2マスすすもう。":"おっと、ストレスが増えてしまった……3マス戻ろう。");}
      }
      if($("turnStatus"))$("turnStatus").textContent=good?"相談イベント：ラッキー！":"相談イベント：ドクダミ注意報！";
      $("closeRoulette").textContent="×";
      rouletteState="done";
      spinButton.textContent="すすむ";
      spinButton.disabled=false;
    },900);
  });
  if($("closeRoulette"))$("closeRoulette").addEventListener("click",closeRouletteModal);
  if(roulette)roulette.addEventListener("click",(e)=>{if(e.target===roulette)closeRouletteModal();});
  if($("missionChatOpenBtn"))$("missionChatOpenBtn").addEventListener("click",openMissionChatModal);
  if($("closeMissionChat"))$("closeMissionChat").addEventListener("click",closeMissionChatModal);
  if($("missionChatBackBtn"))$("missionChatBackBtn").addEventListener("click",closeMissionChatModal);
  if($("missionChatModal"))$("missionChatModal").addEventListener("click",(e)=>{if(e.target===$("missionChatModal"))closeMissionChatModal();});
  if($("missionChatSendBtn"))$("missionChatSendBtn").addEventListener("click",postMissionChat);
  if($("missionChatInput"))$("missionChatInput").addEventListener("keydown",(e)=>{
    if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();postMissionChat();}
  });
  if($("memoHistoryBtn"))$("memoHistoryBtn").addEventListener("click",openMemoHistoryModal);
  if($("closeMemoHistory"))$("closeMemoHistory").addEventListener("click",closeMemoHistoryModal);
  if($("memoHistoryCloseBtn"))$("memoHistoryCloseBtn").addEventListener("click",closeMemoHistoryModal);
  if($("memoHistoryModal"))$("memoHistoryModal").addEventListener("click",(e)=>{if(e.target===$("memoHistoryModal"))closeMemoHistoryModal();});
  if($("closeMission"))$("closeMission").addEventListener("click",closeMissionModal);
  if(missionModal)missionModal.addEventListener("click",(e)=>{if(e.target===missionModal)closeMissionModal();});
  if(uraMode&&$("jobBoard")){
    document.body.classList.add("ura-mode");
    if($("rouletteTitle"))$("rouletteTitle").textContent="支援員に相談してみた！（裏）";
    if($("rouletteLead"))$("rouletteLead").textContent="さて、現実は……？ ルーレットを回そう。";
    const stamp=document.querySelector(".board-stamp");if(stamp)stamp.textContent="🌿 DOKUDAMI REALITY";
    const pc=document.querySelector(".player-count");if(pc)pc.innerHTML="<span class=\"leaf-dot\"></span> ドクダミ満開";
    setJobEvent("スタート！（裏）","ここは現実のドクダミ畑。サイコロを振って進もう。");
  }
  function performJobReset() {
    if(roomActive()){if($("turnStatus"))$("turnStatus").textContent="部屋モード中は最初からにはできないよ";return;}
    if(job.busy)return;
    if(jobRandomBoardEnabled())newJobRandomBoard();
    clearSoloChatLog();
    closeMissionChatModal();
    job.position=0;job.skip=false;job.rolls=0;updateJob();
    const d=$("dice");if(d)d.style.transform=diceTransforms[0];
    if($("turnStatus"))$("turnStatus").textContent="スタート地点から出発！";
    const g=$("boardGarden");if(g){g.innerHTML="";seedDokudami();}
    if(missionModal)missionModal.hidden=true;
    if(uraMode){setJobEvent("スタート！（裏）","ここは現実のドクダミ畑。サイコロを振って進もう。");}
    else{setJobEvent("スタート！","サイコロを振って、ドクダミロードを進もう。");}
    if(rollButton)rollButton.disabled=false;
    if(roulette)roulette.hidden=true;
  }
  const resetButton=$("resetButton");
  if(resetButton)resetButton.addEventListener("click",()=>{
    if(roomActive()){if($("turnStatus"))$("turnStatus").textContent="部屋モード中は最初からにはできないよ";return;}
    if(job.busy)return;
    const rc=$("resetConfirmModal");
    if(rc){ pendingResetKind="job"; rc.hidden=false; }
    else performJobReset();
  });
  if ($("jobBoard")) updateJob();

  const lifeButton=$("lifeRollButton");
  const lifeQuickRollBtn=$("lifeQuickRollBtn");
  buildDice($("lifeDice"));
  buildDice($("lifeModalDice"));
  const lifeModal=$("lifeMissionModal");
  // モーダルの状態："info"（閉じるだけ）／"choice"（2択待ち）／"dice"（条件サイコロ待ち）
  // ／"again"（もう1回振れるマス。閉じても手番は終わらない）
  let lifeModalMode="info";
  function syncLifeRollButtons(disabled) {
    if(lifeButton)lifeButton.disabled=disabled;
    if(lifeQuickRollBtn)lifeQuickRollBtn.disabled=disabled;
  }
  function inferLifeAnimKind(space) {
    if(!space)return "default";
    if(space.anim)return space.anim;
    if(space.treasure)return "treasure";
    if(space.choice)return "choice";
    if(space.dice||space.again)return "dice";
    if(space.rest)return "rest";
    if(typeof space.move==="number")return space.move>0?"warp":"curse";
    if(space.fx){
      if(space.fx.g>0)return "coin";
      if(space.fx.g<0||typeof space.fx.gSet==="number")return "spend";
      if(space.fx.happy>0)return "heart";
      if(space.fx.skill>0)return "skill";
      if(space.fx.luck>0)return "luck";
    }
    return "default";
  }
  function grantTreasure(id) {
    const tr=LIFE_TREASURE_MAP[id];
    if(!tr)return "";
    if(!Array.isArray(life.treasures))life.treasures=[];
    if(life.treasures.includes(id)){
      const bonus=applyLifeFx({g:300});
      return `お宝「${tr.icon} ${tr.name}」は持っていたためボーナス（${bonus.join("／")}）`;
    }
    life.treasures.push(id);
    const fxNotes=applyLifeFx(tr.fx);
    return `お宝「${tr.icon} ${tr.name}」を手に入れた！`+(fxNotes.length?`（${fxNotes.join("／")}）`:"");
  }
  let lastLifeRollSummary = "";
  let pendingResetKind = "";
  let screenGlitchTimer = null;
  const BUG_SPACE_TITLES = ["猫に全財産を貢いだ！", "突然のトラブル…", "スマホを落とす", "懐かしのゲームにハマる", "ゲームで生きていく"];
  const SPARKLE_SPACE_TITLES = ["推しに認知される", "推しのライブ最前列", "推し活で幸せ", "未来を占う"];
  const RANDOM_BUG_QUIPS = [
    "⚠️ 人生が少しバグりました（仕様です）",
    "👾 GLITCH! 猫が裏で世界線を調整中…",
    "💾 進行データは安全です…たぶん！",
    "🌀 バグ予報：このあと予想外の展開があるかも？"
  ];
  function inferSpaceFxTheme(space, pos, last) {
    if (!space) return "default";
    if (typeof pos === "number" && typeof last === "number" && pos === last) return "goal";
    const fx = space.fx || {};
    // 悪いマスはバグ感演出（グリッチ）。猫の全財産没収・暴落・出費・幸福減を含む
    if (space.bad || typeof fx.gSet === "number" ||
        (typeof space.stockShock === "number" && space.stockShock < 1) ||
        ((fx.g || 0) < 0 && (fx.happy || 0) <= 0) || (fx.happy || 0) <= -10) return "bug";
    if (typeof space.move === "number") return space.move > 0 ? "warp" : "curse";
    if (space.anim === "curse" || space.name === "幽霊屋敷で肝試し…！" || space.name === "ドクダミ茶を飲まされる") return "curse";
    if (BUG_SPACE_TITLES.includes(space.name)) return "bug";
    // 良いマスはキラキラ（大金・お宝はjackpot、それ以外はsparkle）
    if (space.treasure || space.name === "お宝発見！" || space.name === "宝くじが当たる！" || space.name === "大金持ちになるチャンス！" || space.name === "謎の遺跡でお宝発見" ||
        (fx.g || 0) >= 800 || (typeof space.stockShock === "number" && space.stockShock > 1)) return "jackpot";
    if (space.again || SPARKLE_SPACE_TITLES.includes(space.name) ||
        space.salary || space.rent || space.dividend || (space.choice && space.anim !== "spend") ||
        (fx.g || 0) >= 300 || (fx.happy || 0) >= 8 || (fx.skill || 0) >= 5 || (fx.luck || 0) >= 8) return "sparkle";
    if (space.rest) return "rest";
    return "default";
  }
  function prefersReducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
    catch (e) { return false; }
  }
  function playEventSound(theme) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const seq = theme === "jackpot" || theme === "goal"
        ? [[523.25, 0, "triangle", 0.08], [659.25, 0.07, "triangle", 0.08], [783.99, 0.14, "triangle", 0.09], [1046.5, 0.21, "triangle", 0.1], [1318.5, 0.29, "triangle", 0.08]]
        : theme === "warp"
          ? [[330, 0, "sine", 0.07], [494, 0.06, "sine", 0.08], [740, 0.12, "sine", 0.09], [1108, 0.18, "sine", 0.08]]
          : theme === "bug"
            ? [[620, 0, "square", 0.04], [310, 0.05, "square", 0.04], [780, 0.1, "square", 0.04], [420, 0.15, "square", 0.04]]
            : theme === "curse"
              ? [[392, 0, "sawtooth", 0.04], [349, 0.08, "sawtooth", 0.04], [293, 0.16, "sawtooth", 0.04], [246, 0.24, "sawtooth", 0.035]]
              : theme === "sparkle"
                ? [[587.33, 0, "sine", 0.07], [783.99, 0.07, "sine", 0.07], [987.77, 0.14, "sine", 0.08]]
                : [];
      seq.forEach((n) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = n[2];
        osc.frequency.value = n[0];
        const t0 = ctx.currentTime + n[1];
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.exponentialRampToValueAtTime(n[3], t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.24);
      });
    } catch (e) {}
  }
  function triggerScreenGlitch(bannerText, tone) {
    if (prefersReducedMotion()) return;
    const world = $("lifeWorldPanel");
    const overlay = $("lifeGlitchOverlay");
    const banner = $("lifeGlitchBanner");
    if (world && world.classList) {
      world.classList.remove("is-glitching");
      if (typeof world.offsetWidth === "number") void world.offsetWidth;
      world.classList.add("is-glitching");
    }
    if (overlay) {
      if (overlay.setAttribute) overlay.setAttribute("data-tone", tone || "bug");
      if (banner) banner.textContent = bannerText || "⚠️ SYSTEM BUG DETECTED!";
      overlay.hidden = false;
    }
    if (screenGlitchTimer) clearTimeout(screenGlitchTimer);
    screenGlitchTimer = setTimeout(() => {
      if (world && world.classList) world.classList.remove("is-glitching");
      if (overlay) overlay.hidden = true;
    }, 950);
  }
  function triggerSpaceLandingFx(pos, space, theme) {
    if (prefersReducedMotion()) return;
    const layer = $("lifeBuildFxLayer");
    const spaces = lifeSpacesNow();
    if (!layer || !spaces || spaces.length <= 10 || !theme || theme === "default" || theme === "rest") return;
    const pts = lifeFreePath(spaces.length);
    const pt = pts[Math.max(0, Math.min(pts.length - 1, pos))];
    if (!pt) return;
    const iconsByTheme = {
      bug: ["👾", "⚠️", "⚡", "💥"],
      warp: ["🛸", "✨", "🌀", "⭐"],
      curse: ["🌿", "👻", "💨", "⚡"],
      jackpot: ["💎", "🪙", "✨", "🎉"],
      goal: ["🏁", "👑", "🌈", "🎉"],
      sparkle: ["💖", "⭐", "✨", "🎲"]
    };
    const labelByTheme = {
      bug: "⚠️ BUG発生！",
      warp: "🛸 宇宙ワープ！",
      curse: "🌿 ドクダミ注意報！",
      jackpot: space && space.treasure ? "💎 お宝GET！" : "💰 大当たり！",
      goal: "🏁 祝・ゴール！",
      sparkle: "✨ 運命の瞬間！"
    };
    const icons = iconsByTheme[theme] || iconsByTheme.sparkle;
    const fx = document.createElement("div");
    fx.className = "space-fx-burst theme-" + theme;
    fx.style.left = pt.x.toFixed(2) + "%";
    fx.style.top = pt.y.toFixed(2) + "%";
    const particlesHtml = icons.map((ic, idx) => {
      const angle = (idx / icons.length) * Math.PI * 2 - Math.PI / 4;
      const dx = Math.round(Math.cos(angle) * 58);
      const dy = Math.round(Math.sin(angle) * 48 - 10);
      return `<span class="space-fx-particle" style="--dx:${dx}px;--dy:${dy}px" aria-hidden="true">${ic}</span>`;
    }).join("");
    fx.innerHTML = `<span class="space-fx-ring theme-${theme}"></span>${particlesHtml}<span class="space-fx-label theme-${theme}">${labelByTheme[theme] || "✨ EVENT!"}</span>`;
    layer.appendChild(fx);
    setTimeout(() => {
      if (fx.parentNode) fx.parentNode.removeChild(fx);
    }, 1800);
  }
  function launchMissionFxParticles(theme) {
    if (prefersReducedMotion()) return;
    const layer = $("lifeMissionFxLayer");
    if (!layer) return;
    layer.innerHTML = "";
    if (!theme || theme === "default" || theme === "rest") return;
    const palette = theme === "bug"
      ? ["👾", "⚠️", "0", "1", "⚡"]
      : theme === "warp"
        ? ["🛸", "✨", "⭐", "🪐", "🌀"]
        : theme === "curse"
          ? ["🌿", "👻", "💨", "🔮"]
          : theme === "jackpot" || theme === "goal"
            ? ["💎", "🪙", "✨", "👑", "🎉"]
            : ["💖", "⭐", "✨", "🎲"];
    const count = theme === "goal" || theme === "jackpot" ? 16 : 12;
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      p.className = "mission-fx-particle theme-" + theme;
      p.textContent = palette[i % palette.length];
      p.style.left = (8 + (i * 84) / count + (i % 3) * 2).toFixed(1) + "%";
      p.style.setProperty("--mx", ((i % 2 === 0 ? 1 : -1) * (18 + (i % 4) * 14)) + "px");
      p.style.animationDelay = ((i % 5) * 0.06).toFixed(2) + "s";
      layer.appendChild(p);
    }
  }
  function openLifeMission(title,text,animKind,fxTheme) {
    if(!lifeModal)return;
    const theme = fxTheme || "default";
    const card = $("lifeMissionCard") || (lifeModal.querySelector ? lifeModal.querySelector(".mission-modal") : null);
    if (card) {
      if (card.setAttribute) card.setAttribute("data-fx-theme", theme);
      if (card.classList) {
        card.classList.remove("is-dramatic");
        if (theme !== "default" && theme !== "rest") {
          if (typeof card.offsetWidth === "number") void card.offsetWidth;
          card.classList.add("is-dramatic");
        }
      }
    }
    const tagMap = {
      bug: "⚠️ LIFE BUG EVENT!",
      warp: "🛸 SPACE WARP EVENT!",
      curse: "🌿 CURSE HAPPENING!",
      jackpot: "💎 JACKPOT & TREASURE!",
      goal: "🏁 GRAND GOAL!!",
      sparkle: "✨ SPECIAL MOMENT!"
    };
    const tagEl = $("lifeMissionFxTag");
    if (tagEl) {
      const label = tagMap[theme] || "";
      tagEl.hidden = !label;
      if (label) tagEl.textContent = label;
    }
    const sumEl = $("lifeMissionRollSummary");
    if (sumEl) {
      sumEl.hidden = !lastLifeRollSummary;
      if (lastLifeRollSummary) sumEl.textContent = lastLifeRollSummary;
    }
    if($("lifeMissionTitle"))$("lifeMissionTitle").textContent=title;
    if($("lifeMissionText"))$("lifeMissionText").textContent=text;
    renderEventAnim($("lifeEventAnim"), animKind||"default");
    launchMissionFxParticles(theme);
    if (theme !== "default" && theme !== "rest") playEventSound(theme);
    lifeModal.hidden=false;
  }
  function setLifeActionsEmpty(){const box=$("lifeMissionActions");if(box)box.innerHTML="";}
  function showLifeClose(show){const b=$("closeLifeMission");if(b)b.style.display=show?"":"none";}
  function hideLifeModalDice(){const st=$("lifeModalDiceStage");if(st)st.hidden=true;}
  let recentLogExpanded = false;
  function pushLifeRecentEvent(icon, title, detail) {
    lifeRecentEvents.unshift({ icon: icon || "✨", title: title || "", detail: detail || "" });
    if (lifeRecentEvents.length > LIFE_RECENT_HISTORY_MAX) lifeRecentEvents.length = LIFE_RECENT_HISTORY_MAX;
    renderLifeRecentEvents();
    saveLifeHistory();
  }
  function renderLifeRecentEvents() {
    const list = $("lifeRecentLog");
    if (!list) return;
    list.innerHTML = "";
    const toggleBtn = $("toggleRecentLogBtn");
    if (toggleBtn) {
      toggleBtn.hidden = lifeRecentEvents.length <= 2;
      toggleBtn.textContent = recentLogExpanded ? "とじる" : "もっと見る >";
    }
    if (!lifeRecentEvents.length) {
      const li = document.createElement("li");
      li.className = "recent-log-empty";
      li.textContent = "サイコロを振るとここに出来事がたまるよ";
      list.appendChild(li);
      return;
    }
    const visible = recentLogExpanded ? lifeRecentEvents : lifeRecentEvents.slice(0, 2);
    visible.forEach((ev) => {
      const li = document.createElement("li");
      li.className = "recent-log-item";
      const ic = document.createElement("span");
      ic.className = "recent-log-icon";
      ic.textContent = ev.icon;
      const body = document.createElement("div");
      body.className = "recent-log-body";
      const st = document.createElement("strong");
      st.textContent = ev.title;
      const p = document.createElement("span");
      p.textContent = ev.detail;
      body.appendChild(st);
      if (ev.detail) body.appendChild(p);
      li.appendChild(ic);
      li.appendChild(body);
      list.appendChild(li);
    });
  }
  function setLifeEvent(title,text,iconOpt){
    if($("lifeEventTitle"))$("lifeEventTitle").textContent=title;
    if($("lifeEventText"))$("lifeEventText").textContent=text;
    if($("lifeMissionBarTitle"))$("lifeMissionBarTitle").textContent=title;
    if($("lifeMissionBarText"))$("lifeMissionBarText").textContent=text;
    if(iconOpt!==false){
      const sp=lifeSpacesNow()[life.position];
      pushLifeRecentEvent(typeof iconOpt==="string"?iconOpt:(sp?sp.icon:"✨"), title, text);
    }
  }
  function closeLifeMissionModal() {
    // 選択・条件サイコロが未解決の間は閉じない（結果が確定してから手番を終える）
    if(lifeModalMode==="choice"||lifeModalMode==="dice")return;
    if(lifeModal)lifeModal.hidden=true;
    hideLifeModalDice();
    // 建物が解放されていたら、イベントモーダルの後に解放モーダルを出してから手番を終える
    if(unlockModalQueue.length&&!roomActive()){
      const mode=lifeModalMode;
      showNextUnlockModal(()=>finishCloseLifeMission(mode));
      return;
    }
    finishCloseLifeMission(lifeModalMode);
  }
  function finishCloseLifeMission(mode) {
    if(mode==="again"){
      // 「もう1回振る」マスでは手番は終わらないので move は送らず、ボタンを戻すだけ
      lifeModalMode="info";
      syncLifeRollButtons(life.position>=lifeLast());
      refreshRoomGate();
      return;
    }
    if(npcActive()){ npcAfterPlayerTurn(); return; }
    if(!roomActive())walkStockPrice();
    syncLifeRollButtons(life.position>=lifeLast());
    endLifeRoomTurn();
    refreshRoomGate();
  }
  // v2盤面：止まったマスの効果を解決する（選択・条件サイコロはモーダルで続きを行う）
  function resolveLifeSpace() {
    const last=lifeLast();
    const space=lifeSpacesNow()[life.position];
    if(!space)return;
    const fxTheme=inferSpaceFxTheme(space, life.position, last);
    if(life.position===last){
      if(life.rolls>0&&life.rolls%5===0&&!roomActive()){
        const pay=lifeSalaryAmount(life.stats,life.job);
        applyLifeFx({g:pay});
        pushLifeRecentEvent("💴","給料日！",playerName()+"に給料 +"+fmtNum(pay)+"G");
      }
      const bCount=(life.buildings||[]).length;
      const tCount=(life.treasures||[]).length;
      const asset=calcLifeAsset(life.stats,life.buildings,life.treasures,life.land,life.stocks);
      const extra=`（総資産 ${fmtNum(asset)}G ／ 🏛️建物${bCount}・💎お宝${tCount}`+((life.land||0)?`・🏡土地${life.land}`:"")+"）";
      const t="ゴール！自分らしい人生を楽しもう！"+extra;
      setLifeEvent(space.name,t);
      if($("lifeGuideText"))$("lifeGuideText").textContent="ゴールおめでとう！これまでの歩みとマイタウンを振り返ろう✨";
      triggerSpaceLandingFx(life.position, space, "goal");
      lifeModalMode="info";setLifeActionsEmpty();showLifeClose(true);
      openLifeMission(space.name,t,"goal","goal");
      return;
    }
    const notes=[];
    checkBuildingUnlock(space, notes);
    // 給料日：5回振るごと（職種とスキルで金額が変わる）
    if(life.rolls>0&&life.rolls%5===0&&!roomActive()){
      const pay=lifeSalaryAmount(life.stats,life.job);
      notes.push.apply(notes,applyLifeFx({g:pay}));
      notes.push("💴 給料日！"+(life.job?"（"+life.job.name+"の給料）":"")+" +"+fmtNum(pay)+"G");
      pushLifeRecentEvent("💴","給料日！",playerName()+"に給料 +"+fmtNum(pay)+"G"+(life.job?"（"+life.job.name+"）":""));
      if(npcActive()){ npcChatSay(null,"💴 給料日！ +"+fmtNum(pay)+"G",{mine:true}); npcShowToast({name:playerName(),img:""},"💴 給料日！ +"+fmtNum(pay)+"G"); }
    }
    let badEvent=false;
    if(space.fx){notes.push.apply(notes,applyLifeFx(space.fx)); if((space.fx.g||0)<=-400||typeof space.fx.gSet==="number")badEvent=true;}
    if(space.bad)badEvent=true;
    if(space.dividend&&!roomActive()){
      const div=(window.NpcSolo&&window.NpcSolo.stockDividend)?window.NpcSolo.stockDividend(life.stocks||0,stockPriceNow()):0;
      if(div>0){
        notes.push.apply(notes,applyLifeFx({g:div}));
        notes.push("💹 株式の配当金！（"+(life.stocks||0)+"株×株価"+fmtNum(stockPriceNow())+"Gの20%＝+"+fmtNum(div)+"G）");
      }else{
        notes.push.apply(notes,applyLifeFx({g:200}));
        notes.push("💹 株を持っていないので配当は少額（+200G）。マイタウンで株が買えるよ");
      }
    }
    if(typeof space.stockShock==="number"&&space.stockShock!==1&&!roomActive()){
      const before=stockPriceNow();
      const after=(window.NpcSolo&&window.NpcSolo.shockStockPrice)?window.NpcSolo.shockStockPrice(before,space.stockShock):before;
      setStockPrice(after);
      notes.push((space.stockShock>1?"📈 株価が急騰！":"📉 株価が暴落！")+"（"+fmtNum(before)+"G → "+fmtNum(after)+"G）"+
        ((life.stocks||0)>0?"／保有"+(life.stocks||0)+"株の時価 "+fmtNum((life.stocks||0)*after)+"G":""));
      pushLifeRecentEvent(space.stockShock>1?"📈":"📉",space.name,fmtNum(before)+"G → "+fmtNum(after)+"G");
    }
    if(space.job){
      life.job={name:space.job.name,salary:space.job.salary||0};
      notes.push("💼 職業は「"+life.job.name+"」になった（給料日+"+life.job.salary+"G）");
    }
    if(space.salary){
      const bonusPay=lifeSalaryAmount(life.stats,life.job);
      notes.push.apply(notes,applyLifeFx({g:bonusPay}));
      notes.push("💴 給料＆ボーナス！ +"+fmtNum(bonusPay)+"G");
    }
    if(space.rent){
      const rentAmt=(life.buildings||[]).length*150+(life.land||0)*100;
      if(rentAmt>0){
        notes.push.apply(notes,applyLifeFx({g:rentAmt}));
        notes.push("🏠 家賃・土地収入！ +"+fmtNum(rentAmt)+"G");
      }else{
        notes.push.apply(notes,applyLifeFx({happy:3}));
        notes.push("🏠 建物や土地があると家賃収入が入るよ");
      }
    }
    if(space.treasure){
      const trNote=grantTreasure(space.treasure);
      if(trNote)notes.push(trNote);
    }
    if(space.synergy&&Array.isArray(life.buildings)&&life.buildings.includes(space.synergy.building)){
      const synNotes=applyLifeFx(space.synergy.fx);
      notes.push(space.synergy.note+(synNotes.length?"（"+synNotes.join("／")+"）":""));
    }
    if(typeof space.move==="number"){
      // 移動先のマスの効果は連鎖しない（効果は止まったマス1回だけ）
      life.position=Math.max(0,landedPosition(life.position+space.move,last));
      notes.push(space.move>0?space.move+"マス進んだ！":(-space.move)+"マス戻った……");
      if(space.move<0)badEvent=true;
      if(life.position===last)notes.push("ゴールにたどり着いた！");
    }
    if(space.rest){life.skip=true;notes.push("次のターンは1回休み");}
    if(!roomActive()){
      const le=lifeLuckEvent(life.stats.luck);
      if(le){ notes.push(le.text); notes.push.apply(notes,applyLifeFx(le.fx)); if(le.kind==="bad")badEvent=true; }
    }
    claimLifeInsurance(notes,badEvent);
    let text=space.text;
    if(notes.length)text=text+"（"+notes.join("／")+"）";
    setLifeEvent(space.name,text);
    const shouldRandomGlitch = fxTheme==="default" && Math.random() < 0.22;
    if($("lifeGuideText")){
      $("lifeGuideText").textContent = shouldRandomGlitch
        ? "🐱「おや？ 今のちょっとバグったかも…？（仕様です✨）」"
        : `「${space.name}」に到着！ ${notes.length?notes[0]:"どんな展開になるかな？"}`;
    }
    updateLife();
    triggerSpaceLandingFx(life.position, space, fxTheme);
    if (fxTheme==="bug" || fxTheme==="warp" || fxTheme==="curse") {
      const glitchBanner = space.fx && typeof space.fx.gSet === "number"
        ? "🐱💸 BUG! 所持金がすべて猫に吸われた！"
        : fxTheme==="warp"
        ? `🛸 WARP BUG! ${space.name}`
        : (fxTheme==="curse" ? `🌿 GLITCH! ${space.name}` : `⚠️ SYSTEM BUG! ${space.name}`);
      triggerScreenGlitch(glitchBanner, fxTheme);
    } else if (shouldRandomGlitch) {
      triggerScreenGlitch(RANDOM_BUG_QUIPS[Math.floor(Math.random() * RANDOM_BUG_QUIPS.length)], "bug");
    }
    const animKind=inferLifeAnimKind(space);
    const modalTheme=life.position===last?"goal":fxTheme;
    if(space.choice){openLifeChoice(space,animKind,modalTheme);return;}
    if(space.dice){openLifeDiceEvent(space,animKind,modalTheme);return;}
    if(space.again){
      lifeModalMode="again";setLifeActionsEmpty();showLifeClose(true);
      openLifeMission(space.name,text+" もう1回サイコロを振れるよ！",animKind,modalTheme);
      return;
    }
    lifeModalMode="info";setLifeActionsEmpty();showLifeClose(true);
    openLifeMission(space.name,text,life.position===last?"goal":animKind,modalTheme);
  }
  function openLifeChoice(space,animKind,fxTheme) {
    lifeModalMode="choice";
    setLifeActionsEmpty();
    openLifeMission(space.name,space.text,animKind||inferLifeAnimKind(space),fxTheme||inferSpaceFxTheme(space));
    showLifeClose(false);
    const box=$("lifeMissionActions");
    if(!box)return;
    space.choice.forEach((ch)=>{
      const btn=document.createElement("button");
      btn.className="action-button";
      btn.type="button";
      btn.textContent=ch.label;
      btn.addEventListener("click",()=>{
        const notes=applyLifeFx(ch.fx);
        claimLifeInsurance(notes,!!(ch.fx&&(ch.fx.g||0)<=-400));
        if(ch.land){
          life.land=(life.land||0)+ch.land;
          notes.push("🏡 土地を手に入れた！（資産+"+fmtNum(ch.land*LIFE_LAND_VALUE)+"G）");
        }
        if(ch.job){
          life.job={name:ch.job.name,salary:ch.job.salary||0};
          notes.push("💼 職業は「"+life.job.name+"」になった（給料日+"+life.job.salary+"G）");
        }
        updateLife();
        const t=(ch.result||"")+(notes.length?"（"+notes.join("／")+"）":"");
        setLifeEvent(space.name,t);
        if($("lifeMissionText"))$("lifeMissionText").textContent=t;
        if($("lifeGuideText"))$("lifeGuideText").textContent=t;
        const fx=ch.fx||{};
        renderEventAnim($("lifeEventAnim"),fx.g>0?"coin":(fx.gSet===0||fx.g<0?"spend":(fx.happy>0?"heart":(fx.skill>0?"skill":(fx.luck>0?"luck":"default")))));
        if(fx.gSet===0){
          launchMissionFxParticles("bug");
          triggerScreenGlitch("🐱💸 BUG! 所持金がすべて猫に吸われた！", "bug");
          playEventSound("bug");
        }else if((fx.happy||0)>=15||(fx.luck||0)>=15||(fx.g||0)>=800){
          launchMissionFxParticles("jackpot");
          playEventSound("jackpot");
        }
        setLifeActionsEmpty();
        showLifeClose(true);
        lifeModalMode="info";
      });
      box.appendChild(btn);
    });
  }
  function openLifeDiceEvent(space,animKind,fxTheme) {
    lifeModalMode="dice";
    setLifeActionsEmpty();
    openLifeMission(space.name,space.text,animKind||inferLifeAnimKind(space),fxTheme||inferSpaceFxTheme(space));
    showLifeClose(false);
    const stage=$("lifeModalDiceStage");
    if(stage)stage.hidden=false;
    buildDice($("lifeModalDice"));
    const box=$("lifeMissionActions");
    if(!box)return;
    const btn=document.createElement("button");
    btn.className="action-button";
    btn.type="button";
    btn.textContent="🎲 サイコロを振る";
    btn.addEventListener("click",()=>{
      btn.disabled=true;
      const n=Math.floor(Math.random()*6)+1; // 追加のサイコロは手数 rolls に数えない
      tumbleDice($("lifeModalDice"),n,()=>{
        const threshold=roomActive()?(space.dice.threshold||4):lifeLuckThreshold(space.dice.threshold||4,life.stats.luck);
        const win=n>=threshold;
        const notes=applyLifeFx(win?space.dice.winFx:space.dice.loseFx);
        claimLifeInsurance(notes,!win);
        updateLife();
        const t=(win?space.dice.winText:space.dice.loseText)+"（"+n+"が出た／"+threshold+"以上で成功"+(threshold!==(space.dice.threshold||4)?"・運の影響":"")+(notes.length?"／"+notes.join("／"):"")+"）";
        setLifeEvent(space.name,t);
        if($("lifeMissionText"))$("lifeMissionText").textContent=t;
        if($("lifeGuideText"))$("lifeGuideText").textContent=t;
        renderEventAnim($("lifeEventAnim"),win?"coin":"spend");
        launchMissionFxParticles(win?"jackpot":"bug");
        playEventSound(win?"jackpot":"curse");
        setLifeActionsEmpty();
        showLifeClose(true);
        lifeModalMode="info";
      });
    });
    box.appendChild(btn);
  }
  if($("closeLifeMission"))$("closeLifeMission").addEventListener("click",closeLifeMissionModal);
  if(lifeModal)lifeModal.addEventListener("click",(e)=>{if(e.target===lifeModal)closeLifeMissionModal();});
  function lifeRenderSpaces(){
    return lifeSpacesNow().map((s)=>[s.name,s.icon,s.text,(s.fx||s.choice||s.dice||s.treasure||typeof s.move==="number"||s.rest||s.again)?"fx":""]);
  }
  function updateLifeStatsPanel(){
    const panel=$("lifeStatsPanel");
    const show=lifeBoardSize()!==10;
    if(panel)panel.hidden=!show;
    if(!show)return;
    if($("statG"))$("statG").textContent=fmtNum(life.stats.g)+" G";
    if($("statHappy"))$("statHappy").textContent=life.stats.happy;
    if($("statSkill"))$("statSkill").textContent=life.stats.skill;
    if($("statLuck"))$("statLuck").textContent=life.stats.luck;
    if($("sideStatG"))$("sideStatG").textContent=fmtNum(life.stats.g)+" G";
    if($("sideStatHappy"))$("sideStatHappy").textContent=life.stats.happy;
    if($("sideStatSkill"))$("sideStatSkill").textContent=life.stats.skill;
    if($("sideStatLuck"))$("sideStatLuck").textContent=life.stats.luck;
  }
  function canShopLifeNow(){
    const v=roomView();
    return !life.busy&&(!roomActive()||roomMyTurn())&&!(v&&v.game_over);
  }
  function fxSummaryText(fx){
    if(!fx)return "";
    const parts=[];
    if(fx.happy)parts.push(`❤️+${fx.happy}`);
    if(fx.skill)parts.push(`⭐+${fx.skill}`);
    if(fx.luck)parts.push(`🍀+${fx.luck}`);
    if(fx.g)parts.push(`💰${fx.g>0?"+":""}${fmtNum(fx.g)}G`);
    return parts.join(" / ");
  }
  function updateCollectionUI(){
    const bList=Array.isArray(life.buildings)?life.buildings:[];
    const tList=Array.isArray(life.treasures)?life.treasures:[];
    const total=bList.length+tList.length;
    const maxItems=LIFE_BUILDINGS.length+LIFE_TREASURES.length;
    if($("collectionCountBadge"))$("collectionCountBadge").textContent=String(total);
    if($("lifeAssetText"))$("lifeAssetText").textContent="総資産 "+fmtNum(calcLifeAsset(life.stats,bList,tList,life.land,life.stocks))+" G";
    if($("colBuildingCount"))$("colBuildingCount").textContent=`${bList.length}/${LIFE_BUILDINGS.length}`;
    if($("colTreasureCount"))$("colTreasureCount").textContent=`${tList.length}/${LIFE_TREASURES.length}`;
    if($("colTotalCount"))$("colTotalCount").textContent=`${total}個`;
    if($("colProgressPct"))$("colProgressPct").textContent=`${Math.round((total/maxItems)*100)}%`;
    const sum=$("collectionSummary");
    if(sum){
      if(total===0&&!life.stocks&&!life.insured&&!life.land&&!life.job){
        sum.textContent="まだお宝や建物はないよ。貯まったお金で建ててみよう！";
      }else{
        const bIcons=bList.map((id)=>LIFE_BUILDING_MAP[id]?LIFE_BUILDING_MAP[id].icon:"").join(" ");
        const tIcons=tList.map((id)=>LIFE_TREASURE_MAP[id]?LIFE_TREASURE_MAP[id].icon:"").join(" ");
        const pieces=[];
        if(bList.length)pieces.push(`🏛️ 建物 ${bList.length}/${LIFE_BUILDINGS.length}（${bIcons}）`);
        if(tList.length)pieces.push(`💎 お宝 ${tList.length}/${LIFE_TREASURES.length}（${tIcons}）`);
        if(life.land)pieces.push(`🏡 土地 ${life.land}区画（資産 ${fmtNum(life.land*LIFE_LAND_VALUE)}G）`);
        if(life.job)pieces.push(`💼 ${life.job.name}（給料日+${life.job.salary}G）`);
        if(life.stocks)pieces.push(`📈 株 ${life.stocks}株（時価 ${fmtNum(life.stocks*stockPriceNow())}G／株価 ${fmtNum(stockPriceNow())}G）`);
        if(life.insured)pieces.push("🛡️ 保険加入中");
        sum.textContent=pieces.join(" ・ ");
      }
    }
  }
  function playBuildChime() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        const t0 = ctx.currentTime + i * 0.08;
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.exponentialRampToValueAtTime(0.09, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.3);
      });
    } catch (e) {}
  }
  function triggerBuildingConstructionFx(item) {
    const pos = lifeBuildingPercentPos(item.id);
    const world = $("lifeWorldPanel");
    if (world && typeof world.scrollIntoView === "function") {
      world.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    const vp = $("lifeMapViewport");
    if (vp && typeof vp.scrollTo === "function" && vp.scrollWidth > vp.clientWidth) {
      const tx = Math.max(0, (pos.xPct / 100) * vp.scrollWidth - vp.clientWidth / 2);
      const ty = Math.max(0, (pos.yPct / 100) * vp.scrollHeight - vp.clientHeight / 2);
      vp.scrollTo({ left: tx, top: ty, behavior: "smooth" });
    }
    const layer = $("lifeBuildFxLayer");
    if (!layer) return;
    layer.innerHTML = "";
    const fx = document.createElement("div");
    fx.className = "build-fx-burst";
    fx.style.left = pos.xPct.toFixed(2) + "%";
    fx.style.top = pos.yPct.toFixed(2) + "%";
    fx.innerHTML = `<span class="build-fx-ring"></span><span class="build-fx-hammer" aria-hidden="true">🔨</span><span class="build-fx-icon" aria-hidden="true">${item.icon}</span><span class="build-fx-label">✨ ${item.name} 完成！</span>`;
    layer.appendChild(fx);
    playBuildChime();
    setTimeout(() => {
      if (fx.parentNode) fx.parentNode.removeChild(fx);
    }, 2400);
  }
  function updateStockUI(){
    const price=stockPriceNow();
    if(typeof renderStartFinanceModal==="function")renderStartFinanceModal();
    const arrow=price>lifeStockPrevPrice?" ↑":(price<lifeStockPrevPrice?" ↓":"");
    if($("sideStockPrice"))$("sideStockPrice").textContent=fmtNum(price)+" G"+arrow;
    if($("sideStockHold"))$("sideStockHold").textContent=(life.stocks||0)+"株・"+(life.insured?"🛡️加入中":"未加入");
    if($("townStockPrice"))$("townStockPrice").textContent="株価 "+fmtNum(price)+" G"+arrow+"／保有 "+(life.stocks||0)+"株（時価 "+fmtNum((life.stocks||0)*price)+"G）";
    const note=$("townFinanceNote");
    if(note)note.textContent=roomActive()
      ? "株と保険は1人プレイ／NPC対戦で使えるよ。"
      : "株価は手番ごとに動くよ。配当マスでは保有株×株価の20%。保険は悪いイベントで500G下りて終了（保険料300G）。"+
        (life.insured?" 現在🛡️加入中。":"");
    const canShop=canShopLifeNow()&&!roomActive();
    const setBtn=(id,disabled)=>{const b=$(id); if(b)b.disabled=!!disabled;};
    setBtn("stockBuy1Btn",!canShop||life.stats.g<price);
    setBtn("stockBuy5Btn",!canShop||life.stats.g<price*5);
    setBtn("stockSell1Btn",!canShop||(life.stocks||0)<1);
    setBtn("stockSellAllBtn",!canShop||(life.stocks||0)<1);
    setBtn("insuranceJoinBtn",!canShop||life.insured||life.stats.g<300);
    const joinBtn=$("insuranceJoinBtn");
    if(joinBtn)joinBtn.textContent=life.insured?"🛡️ 保険加入中":"🛡️ 保険に入る（300G）";
  }
  function tradeStock(delta){
    if(!canShopLifeNow()||roomActive())return;
    const price=stockPriceNow();
    if(delta>0){
      const cost=price*delta;
      if(life.stats.g<cost)return;
      life.stats=clampLifeStats(Object.assign({},life.stats,{g:life.stats.g-cost}));
      life.stocks=(life.stocks||0)+delta;
      pushLifeRecentEvent("📈","株を買った",delta+"株×"+fmtNum(price)+"G＝"+fmtNum(cost)+"G（保有"+life.stocks+"株）");
    }else{
      const sell=Math.min(life.stocks||0,-delta);
      if(sell<=0)return;
      const proceeds=price*sell;
      life.stocks=(life.stocks||0)-sell;
      life.stats=clampLifeStats(Object.assign({},life.stats,{g:life.stats.g+proceeds}));
      pushLifeRecentEvent("📈","株を売った",sell+"株×"+fmtNum(price)+"G＝+"+fmtNum(proceeds)+"G（保有"+life.stocks+"株）");
    }
    updateLife(); renderTownModal();
  }
  function joinLifeInsurance(){
    if(!canShopLifeNow()||roomActive()||life.insured)return;
    const ok=(window.NpcSolo&&window.NpcSolo.joinInsurance)?window.NpcSolo.joinInsurance(life):false;
    if(!ok)return;
    pushLifeRecentEvent("🛡️","保険に加入","保険料300G。悪いイベントで500G下りるよ");
    if($("lifeGuideText"))$("lifeGuideText").textContent="🛡️ 保険に加入した！悪いイベントで500G下りるよ";
    updateLife(); renderTownModal();
  }
  function renderTownModal(){
    const gEl=$("townModalG");
    const aEl=$("townModalAsset");
    const bList=Array.isArray(life.buildings)?life.buildings:[];
    const tList=Array.isArray(life.treasures)?life.treasures:[];
    updateStockUI();
    if(gEl)gEl.textContent=fmtNum(life.stats.g)+" G";
    if(aEl)aEl.textContent=fmtNum(calcLifeAsset(life.stats,bList,tList,life.land,life.stocks))+" G";
    const canShop=canShopLifeNow();
    const buildPanel=$("townBuildPanel");
    if(buildPanel){
      buildPanel.innerHTML=LIFE_BUILDINGS.map((b)=>{
        const owned=bList.includes(b.id);
        const unlocked=buildingUnlocked(b.id);
        if(!owned&&!unlocked){
          const hint=(window.NpcSolo&&window.NpcSolo.BUILDING_UNLOCK_HINT&&window.NpcSolo.BUILDING_UNLOCK_HINT[b.id])||"特定のマス";
          return `<article class="town-item-card locked"><div class="town-item-icon">❓</div><div class="town-item-body"><h3>？？？</h3><p>特定のマスで解放（ヒント：${hint}に止まると解放）</p><div class="town-item-meta"><span>🔒 未解放</span></div></div><div class="town-item-act"><button class="action-button" type="button" disabled>未解放</button></div></article>`;
        }
        const afford=life.stats.g>=b.cost;
        const action=owned
          ? `<span class="town-owned-badge">建築済み ✓</span>`
          : `<button class="action-button town-buy-btn" type="button" data-town-kind="building" data-town-id="${b.id}" ${(!canShop||!afford)?"disabled":""}>${fmtNum(b.cost)} G で建てる</button>`;
        return `<article class="town-item-card${owned?" owned":""}"><div class="town-item-icon">${b.icon}</div><div class="town-item-body"><h3>${b.name}</h3><p>${b.desc}</p><div class="town-item-meta"><span>${fxSummaryText(b.fx)}</span><span>資産価値 ${fmtNum(b.value)}G</span></div></div><div class="town-item-act">${action}</div></article>`;
      }).join("");
    }
    const trPanel=$("townTreasurePanel");
    if(trPanel){
      trPanel.innerHTML=LIFE_TREASURES.map((tr)=>{
        const owned=tList.includes(tr.id);
        const afford=life.stats.g>=tr.cost;
        const action=owned
          ? `<span class="town-owned-badge">獲得済み ✓</span>`
          : `<button class="action-button town-buy-btn" type="button" data-town-kind="treasure" data-town-id="${tr.id}" ${(!canShop||!afford)?"disabled":""}>${fmtNum(tr.cost)} G で手に入れる</button>`;
        return `<article class="town-item-card${owned?" owned":""}"><div class="town-item-icon">${tr.icon}</div><div class="town-item-body"><h3>${tr.name}</h3><p>${tr.desc}</p><div class="town-item-meta"><span>${fxSummaryText(tr.fx)}</span><span>資産価値 ${fmtNum(tr.value)}G</span></div></div><div class="town-item-act">${action}</div></article>`;
      }).join("");
    }
    document.querySelectorAll(".town-buy-btn").forEach((btn)=>{
      btn.addEventListener("click",()=>{
        confirmBuyTownItem(btn.getAttribute("data-town-kind"),btn.getAttribute("data-town-id"));
      });
    });
  }
  function confirmBuyTownItem(kind,id){
    const isB=kind==="building";
    const item=isB?LIFE_BUILDING_MAP[id]:LIFE_TREASURE_MAP[id];
    if(!item||!canShopLifeNow())return;
    let modal=$("townConfirmModal");
    if(!modal){
      modal=document.createElement("div");
      modal.id="townConfirmModal";
      modal.className="modal-backdrop town-confirm-backdrop";
      modal.innerHTML='<div class="roulette-modal town-confirm-modal" role="dialog" aria-modal="true"><button class="modal-close" type="button" id="townConfirmClose" aria-label="閉じる">×</button><p class="eyebrow">CONFIRM</p><h2 id="townConfirmTitle"></h2><p id="townConfirmBody"></p><button class="primary-button" type="button" id="townConfirmYes"></button><button class="ghost-button" type="button" id="townConfirmNo">やめておく</button></div>';
      document.body.appendChild(modal);
      modal.addEventListener("click",(e)=>{if(e.target===modal)modal.hidden=true;});
    }
    const after=life.stats.g-item.cost;
    $("townConfirmTitle").textContent=item.icon+" "+item.name;
    $("townConfirmBody").textContent=(isB?"建てる？":"手に入れる？")+" "+fmtNum(item.cost)+"G（所持金 "+fmtNum(life.stats.g)+"G → "+fmtNum(after)+"G）／資産価値 "+fmtNum(item.value)+"G／"+fxSummaryText(item.fx);
    $("townConfirmYes").textContent=isB?"建てる！":"手に入れる！";
    $("townConfirmYes").onclick=()=>{modal.hidden=true;buyTownItem(kind,id);};
    $("townConfirmNo").onclick=()=>{modal.hidden=true;};
    $("townConfirmClose").onclick=()=>{modal.hidden=true;};
    modal.hidden=false;
  }
  function buyTownItem(kind,id){
    if(!canShopLifeNow())return;
    const isB=kind==="building";
    const item=isB?LIFE_BUILDING_MAP[id]:LIFE_TREASURE_MAP[id];
    if(!item)return;
    const arr=isB?(life.buildings=Array.isArray(life.buildings)?life.buildings:[]):(life.treasures=Array.isArray(life.treasures)?life.treasures:[]);
    if(arr.includes(id)||life.stats.g<item.cost)return;
    if(isB&&!buildingUnlocked(id))return;
    life.stats=clampLifeStats(Object.assign({},life.stats,{g:life.stats.g-item.cost}));
    arr.push(id);
    applyLifeFx(item.fx);
    if(isB)recentBuiltId=id;
    updateLife();
    renderTownModal();
    const msg=`「${item.icon} ${item.name}」を手に入れた！`+(isB?"マップに建物が建ったよ✨":"図鑑に登録されたよ✨");
    pushLifeRecentEvent(item.icon, isB ? "建物を建てた" : "お宝を手に入れた", item.name + "（" + fmtNum(item.cost) + "G）");
    if($("lifeGuideText"))$("lifeGuideText").textContent=msg;
    if($("lifeTurnStatus"))$("lifeTurnStatus").textContent=msg;
    if(isB){
      const tm=$("townModal");
      if(tm)tm.hidden=true;
      renderLifeScenery(id);
      triggerBuildingConstructionFx(item);
    }
  }
  (function initTownModal(){
    if($("startStockBuy1Btn"))$("startStockBuy1Btn").addEventListener("click",()=>{tradeStock(1);renderStartFinanceModal();});
    if($("startStockBuy5Btn"))$("startStockBuy5Btn").addEventListener("click",()=>{tradeStock(5);renderStartFinanceModal();});
    if($("startInsuranceJoinBtn"))$("startInsuranceJoinBtn").addEventListener("click",()=>{joinLifeInsurance();renderStartFinanceModal();});
    if($("startFinanceLaterBtn"))$("startFinanceLaterBtn").addEventListener("click",closeStartFinanceModal);
    if($("closeStartFinanceModal"))$("closeStartFinanceModal").addEventListener("click",closeStartFinanceModal);
    const sfm=$("startFinanceModal");
    if(sfm)sfm.addEventListener("click",(e)=>{if(e.target===sfm)closeStartFinanceModal();});
    const tm=$("townModal");
    if(!tm)return;
    const openFn=()=>{
      renderTownModal();
      tm.hidden=false;
    };
    const closeFn=()=>{tm.hidden=true;};
    if($("stockBuy1Btn"))$("stockBuy1Btn").addEventListener("click",()=>tradeStock(1));
    if($("stockBuy5Btn"))$("stockBuy5Btn").addEventListener("click",()=>tradeStock(5));
    if($("stockSell1Btn"))$("stockSell1Btn").addEventListener("click",()=>tradeStock(-1));
    if($("stockSellAllBtn"))$("stockSellAllBtn").addEventListener("click",()=>tradeStock(-(life.stocks||0)));
    if($("insuranceJoinBtn"))$("insuranceJoinBtn").addEventListener("click",joinLifeInsurance);
    if($("openTownBtn"))$("openTownBtn").addEventListener("click",openFn);
    if($("openTownSideBtn"))$("openTownSideBtn").addEventListener("click",openFn);
    if($("closeTownModal"))$("closeTownModal").addEventListener("click",closeFn);
    tm.addEventListener("click",(e)=>{if(e.target===tm)closeFn();});
    document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&!tm.hidden)closeFn();});
    document.querySelectorAll(".town-tab-btn").forEach((b)=>{
      b.addEventListener("click",()=>{
        const isTr=b.getAttribute("data-town-tab")==="treasure";
        if($("townBuildPanel"))$("townBuildPanel").hidden=isTr;
        if($("townTreasurePanel"))$("townTreasurePanel").hidden=!isTr;
        document.querySelectorAll(".town-tab-btn").forEach((tb)=>{
          const on=tb===b;
          tb.classList.toggle("selected",on);
          tb.setAttribute("aria-selected",on?"true":"false");
        });
      });
    });
  })();
  function scrollLifeCurrentIntoView(forceFollow){
    const viewport=$("lifeMapViewport");
    const board=$("lifeBoard");
    if(!viewport||!board)return;
    if(forceFollow && !viewport.classList.contains("is-zoomed")){
      viewport.classList.add("is-zoomed");
      const zoomBtn=$("lifeMapZoomBtn");
      if(zoomBtn){
        zoomBtn.setAttribute("aria-pressed","true");
        const span=zoomBtn.querySelector?zoomBtn.querySelector("span"):null;
        if(span)span.textContent="全体を見る";
      }
      if(typeof drawRoute==="function")drawRoute(board);
    }
    if(!viewport.classList.contains("is-zoomed"))return;
    const spaces=lifeSpacesNow();
    const isLifeWave=spaces.length>10;
    if(isLifeWave && typeof viewport.scrollTo==="function" && viewport.scrollWidth>viewport.clientWidth){
      const pts=lifeFreePath(spaces.length);
      const pt=pts[Math.max(0,Math.min(pts.length-1,life.position))];
      if(pt){
        const tx=Math.max(0,(pt.x/100)*viewport.scrollWidth - viewport.clientWidth/2);
        const ty=Math.max(0,(pt.y/100)*viewport.scrollHeight - viewport.clientHeight/2);
        viewport.scrollTo({left:tx,top:ty,behavior:"smooth"});
        return;
      }
    }
    const curCell=board.querySelector?board.querySelector(".current-cell"):null;
    if(curCell&&typeof curCell.scrollIntoView==="function"){
      curCell.scrollIntoView({behavior:"smooth",block:"center",inline:"center"});
    }
  }
  (function initLifeWorldControls(){
    const zoomBtn=$("lifeMapZoomBtn");
    const centerBtn=$("lifeCenterMeBtn");
    const viewport=$("lifeMapViewport");
    if(zoomBtn&&viewport){
      zoomBtn.addEventListener("click",()=>{
        const on=viewport.classList.toggle("is-zoomed");
        zoomBtn.setAttribute("aria-pressed",on?"true":"false");
        const span=zoomBtn.querySelector?zoomBtn.querySelector("span"):null;
        if(span)span.textContent=on?"全体を見る":"追従サイズに戻す";
        requestAnimationFrame(()=>{
          drawRoute($("lifeBoard"));
          if(on)scrollLifeCurrentIntoView();
        });
      });
    }
    if(centerBtn){
      centerBtn.addEventListener("click",()=>scrollLifeCurrentIntoView(true));
    }
    if(viewport){
      let dragging=false, moved=false, sx=0, sy=0, sl=0, st=0;
      viewport.addEventListener("mousedown",(e)=>{
        if(!viewport.classList.contains("is-zoomed"))return;
        if(e.target&&e.target.closest&&e.target.closest(".board-cell,.space-detail-popover"))return;
        dragging=true; moved=false; sx=e.clientX||0; sy=e.clientY||0; sl=viewport.scrollLeft||0; st=viewport.scrollTop||0;
        if(viewport.classList)viewport.classList.add("is-panning");
      });
      if(typeof window!=="undefined"&&window.addEventListener){
        window.addEventListener("mousemove",(e)=>{
          if(!dragging)return;
          const dx=(e.clientX||0)-sx, dy=(e.clientY||0)-sy;
          if(Math.abs(dx)>4||Math.abs(dy)>4)moved=true;
          viewport.scrollLeft=sl-dx;
          viewport.scrollTop=st-dy;
        });
        window.addEventListener("mouseup",()=>{
          if(!dragging)return;
          dragging=false;
          if(viewport.classList)viewport.classList.remove("is-panning");
          if(moved)setTimeout(()=>{moved=false;},40);
        });
      }
      viewport.addEventListener("click",(e)=>{
        if(moved)return;
        const pop=$("spaceDetailPopover");
        if(pop&&!pop.hidden&&e.target&&!(pop.contains&&pop.contains(e.target))){
          closeSpaceDetail();
        }
      });
    }
    const statusBtn=$("navStatusBtn");
    const statusCard=$("lifeSideStatusCard");
    const panel=$("lifeControlPanel");
    if(statusBtn&&(statusCard||panel)){
      statusBtn.addEventListener("click",()=>{
        const target=statusCard||panel;
        if(target&&target.scrollIntoView)target.scrollIntoView({behavior:"smooth",block:"start"});
      });
    }
    const mapBtn=$("navMapBtn");
    const world=$("lifeWorldPanel");
    if(mapBtn&&world){
      mapBtn.addEventListener("click",()=>{
        if(world.scrollIntoView)world.scrollIntoView({behavior:"smooth",block:"start"});
      });
    }
    const toggleRecentBtn=$("toggleRecentLogBtn");
    if(toggleRecentBtn){
      toggleRecentBtn.addEventListener("click",()=>{
        recentLogExpanded=!recentLogExpanded;
        renderLifeRecentEvents();
      });
    }
    if($("closeSpaceDetail"))$("closeSpaceDetail").addEventListener("click",closeSpaceDetail);
    const settingsModal=$("lifeSettingsModal");
    if($("navSettingsBtn")&&settingsModal){
      $("navSettingsBtn").addEventListener("click",()=>{
        updateLifeSizePanel();
        updateSoloRulePanel();
        if($("lifeSettingsRoomNote"))$("lifeSettingsRoomNote").hidden=!roomActive();
        if($("settingsResetBtn"))$("settingsResetBtn").hidden=roomActive();
        settingsModal.hidden=false;
      });
    }
    if($("closeLifeSettings")&&settingsModal)$("closeLifeSettings").addEventListener("click",()=>{settingsModal.hidden=true;});
    if(settingsModal)settingsModal.addEventListener("click",(e)=>{if(e.target===settingsModal)settingsModal.hidden=true;});
    if($("settingsResetBtn")){
      $("settingsResetBtn").addEventListener("click",()=>{
        if(settingsModal)settingsModal.hidden=true;
        if($("lifeResetButton"))$("lifeResetButton").click();
      });
    }
    document.addEventListener("keydown",(e)=>{
      if(e.key==="Escape"){
        closeSpaceDetail();
        if(settingsModal&&!settingsModal.hidden)settingsModal.hidden=true;
      }
    });
  })();
  function updateLifeSizePanel(){
    const panel=$("lifeSizePanel");
    if(!panel)return;
    // 部屋モードでは部屋設定の盤面が優先されるので、ソロ用切替は隠す
    panel.hidden=roomActive();
    document.querySelectorAll(".life-size-btn").forEach((b)=>{
      const on=Number(b.getAttribute("data-size"))===soloLifeSize();
      b.classList.toggle("selected",on);
      b.setAttribute("aria-pressed",on?"true":"false");
    });
  }
  function updateSoloRulePanel(){
    const goal=soloGoalRule();
    const panel=$("soloRulePanel");
    if(panel)panel.hidden=roomActive();
    document.querySelectorAll(".solo-goal-btn").forEach((b)=>{
      const on=b.getAttribute("data-solo-goal")===goal;
      b.classList.toggle("selected",on);
      b.setAttribute("aria-pressed",on?"true":"false");
    });
    ["soloNamePanel","soloEndPanel","soloRandomPanel"].forEach((id)=>{
      const el=$(id); if(el)el.hidden=roomActive();
    });
    document.querySelectorAll(".solo-end-btn").forEach((b)=>{
      const on=b.getAttribute("data-solo-end")===npcEndRule();
      b.classList.toggle("selected",on);
      b.setAttribute("aria-pressed",on?"true":"false");
    });
    document.querySelectorAll(".solo-random-btn").forEach((b)=>{
      const enabled=currentPlayMode()==="job"?jobRandomBoardEnabled():randomBoardEnabled();
      const on=(b.getAttribute("data-solo-random")==="on")===enabled;
      b.classList.toggle("selected",on);
      b.setAttribute("aria-pressed",on?"true":"false");
    });
    const nameInput=$("soloPlayerName");
    if(nameInput&&document.activeElement!==nameInput){
      const saved=playerName();
      nameInput.value=saved==="あなた"?"":saved;
    }
  }
  function updateNextGoalText(last){
    const el=$("lifeNextGoalText");
    if(!el)return;
    const pos=life.position;
    if(pos>=last){
      el.textContent="🎉 ゴール達成！マイタウンやお宝コレクションもチェックしよう！";
      return;
    }
    const pct=pos/last;
    if(pct<0.22)el.textContent="まずは「のんびり森の生活」＆「魔法の国」を目指そう！";
    else if(pct<0.45)el.textContent="宇宙のバグ領域を抜けて、キラキラ商店街を目指そう！";
    else if(pct<0.72)el.textContent="夢の島から海のリゾートへ！お宝や建物も集めよう";
    else el.textContent=`伝説の洞窟を通って GOAL まであと ${last-pos} マス！`;
  }
  // ---- 開始案内＆建物が建てられる案内 ----
  let startGuideShown = false;
  const buildingHintNotified = new Set();
  let buildingHintInitialized = false;
  function showGuideToast(line) {
    if (typeof npcShowToast === "function") npcShowToast({ name: "ガイド🐱", img: "" }, line);
  }
  function showStartGuide() {
    if (startGuideShown || roomActive() || roomLinkPending()) return;
    startGuideShown = true;
    const line = "🏙️ スタート！株と保険は今ここでも、マイタウンでもいつでも買えるよ。建物は特定のマスで解放されるよ。";
    if ($("lifeGuideText")) $("lifeGuideText").textContent = line;
    pushLifeRecentEvent("🏙️", "マイタウン案内", "保険300G・株は開始モーダルとマイタウンで買えるよ。建物は特定のマスで解放されるよ");
    renderLifeRecentEvents();
    openStartFinanceModal();
  }
  // ---- 開始時モーダル（株・保険をその場で買える） ----
  function renderStartFinanceModal() {
    const modal = $("startFinanceModal");
    if (!modal) return;
    const price = stockPriceNow();
    const canShop = canShopLifeNow() && !roomActive();
    if ($("startFinanceG")) $("startFinanceG").textContent = fmtNum(life.stats.g) + " G";
    if ($("startStockPrice")) $("startStockPrice").textContent = fmtNum(price) + " G";
    if ($("startStockHold")) $("startStockHold").textContent = (life.stocks || 0) + "株（評価額 " + fmtNum((life.stocks || 0) * price) + "G）";
    if ($("startInsuranceState")) $("startInsuranceState").textContent = life.insured ? "加入中 ✓" : "未加入";
    const b1 = $("startStockBuy1Btn"), b5 = $("startStockBuy5Btn"), ins = $("startInsuranceJoinBtn");
    if (b1) b1.disabled = !canShop || life.stats.g < price;
    if (b5) b5.disabled = !canShop || life.stats.g < price * 5;
    if (ins) { ins.disabled = !canShop || !!life.insured || life.stats.g < 300; ins.textContent = life.insured ? "保険 加入済み ✓" : "保険に加入（300G）"; }
  }
  function openStartFinanceModal() {
    const modal = $("startFinanceModal");
    if (!modal || roomActive()) return;
    modal.hidden = false;
    renderStartFinanceModal();
  }
  function closeStartFinanceModal() {
    const modal = $("startFinanceModal");
    if (modal) modal.hidden = true;
  }
  function resetGuideHints() {
    startGuideShown = false;
    buildingHintNotified.clear();
    buildingHintInitialized = false;
  }
  function checkBuildingAffordHint() {
    if (roomActive() || roomLinkPending() || life.busy) return;
    if (npcGame.active && (npcGame.finished || npcGame.phase !== "player")) return;
    if (life.position >= lifeLast()) return;
    const affordable = LIFE_BUILDINGS.filter((b) => !(life.buildings || []).includes(b.id) && buildingUnlocked(b.id) && life.stats.g >= b.cost);
    if (!buildingHintInitialized) {
      // 解放済みで買える分は開始案内・解放案内に含めるので、ここでは通知済みにしておく
      buildingHintInitialized = true;
      affordable.forEach((b) => buildingHintNotified.add(b.id));
      return;
    }
    const fresh = affordable.filter((b) => !buildingHintNotified.has(b.id));
    if (!fresh.length) return;
    fresh.forEach((b) => buildingHintNotified.add(b.id));
    const b = fresh[fresh.length - 1];
    const line = "🏠 「" + b.name + "」が建てられるようになったよ（" + fmtNum(b.cost) + "G）。マイタウンからどうぞ！";
    if ($("lifeGuideText")) $("lifeGuideText").textContent = line;
    pushLifeRecentEvent("🏠", "建物が建てられるよ", b.name + "（" + fmtNum(b.cost) + "G）がマイタウンで建築可能になった");
    showGuideToast(line);
    renderLifeRecentEvents();
  }
  function updateLife(){
    syncRoomUrl();
    const size=lifeBoardSize();
    const spaces=lifeRenderSpaces();
    const board=$("lifeBoard");
    // 招待リンクで開いて部屋の状態がまだ届いていない間は、ソロ盤面を見せない
    // （届いた瞬間に部屋の盤面へ切り替わって「縮んだ」ように見えるのを防ぐ）
    if(board)board.style.visibility=(roomLinkPending()&&(Date.now()-roomLinkStart<8000))?"hidden":"";
    if(roomLinkPending()&&(Date.now()-roomLinkStart<8000)&&$("lifeTurnStatus"))$("lifeTurnStatus").textContent="部屋に接続中…";
    if(board)board.classList.toggle("wave",size!==10);
    renderBoard("lifeBoard",spaces,life.position,size===10?lifePath:lifeWavePath(spaces.length));
    const last=lifeLast();
    if($("lifePositionText"))$("lifePositionText").textContent=life.position===0?"START / 0":life.position===last?`GOAL / ${last}`:`マス ${life.position} / ${last}`;
    if($("lifeProgressBar"))$("lifeProgressBar").style.width=(life.position/last*100)+"%";
    const cur=lifeSpacesNow()[life.position];
    if($("lifeCurrentIcon")&&cur)$("lifeCurrentIcon").textContent=cur.icon||"🌱";
    if($("lifeCurrentName")&&cur)$("lifeCurrentName").textContent=cur.name||"START";
    if(!roomActive()){
      if(npcGame.active)npcSyncRollButtons();
      else syncLifeRollButtons(life.busy||life.position>=last);
    }
    updateLifeStatsPanel();
    updateStockUI();
    updateCollectionUI();
    updateLifeSizePanel();
    updateSoloRulePanel();
    updateNextGoalText(last);
    renderLifeRecentEvents();
    updateTurnSpotlight(roomView());
    if(npcGame.active&&!roomActive()){npcRenderStatus();npcUpdateBanner();}
    checkBuildingAffordHint();
    scrollLifeCurrentIntoView();
    // 部屋対戦中の状態でソロの続きを上書きしない
    if(window.DokudamiSave&&!roomActive())window.DokudamiSave.onUpdate("life",{position:life.position,rolls:life.rolls,skip:life.skip,stats:life.stats,treasures:life.treasures,buildings:life.buildings,land:life.land||0,job:life.job||null,stocks:life.stocks||0,insured:!!life.insured,stockPrice:stockPriceNow()});
  }
  function rollLifeWith(diceEl, after) {
    if(roomLinkPending()){if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="部屋に接続中… 少し待ってから振ってね";return;}
    if(roomActive()&&!roomMyTurn()){if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="相手のターンだよ";return;}
    if(npcActive()&&(npcGame.finished||npcGame.phase!=="player")){if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="NPCのターンだよ。少し待ってね";return;}
    const last=lifeLast();
    if(life.busy||life.position>=last)return;
    if(life.skip){
      // 1回休み：サイコロは振らず手番だけ終える（手数は増えない）
      life.skip=false;life.lastDice=0;
      lastLifeRollSummary="";
      if(after)after();
      const t="1回休み";
      const x="このターンはお休み。次のターンから再開！";
      setLifeEvent(t,x,"💤");
      if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="1回休みでやり過ごした";
      if($("lifeGuideText"))$("lifeGuideText").textContent="ひとやすみ中のターン。ゆっくり深呼吸しよう☕";
      lifeModalMode="info";setLifeActionsEmpty();showLifeClose(true);hideLifeModalDice();
      openLifeMission(t,x,"rest");
      return;
    }
    life.busy=true;syncLifeRollButtons(true);
    life.rolls++;
    const fromPos=life.position;
    const n=Math.floor(Math.random()*6)+1;
    life.lastDice=n;
    const dm=$("diceModal");
    const bigDice=$("modalDice");
    const modalBtn=$("modalRollButton");
    const modalRes=$("modalDiceResult");
    const useBigDice=!!bigDice;
    const targetDice=useBigDice?bigDice:diceEl;
    if(useBigDice&&dm){
      dm.hidden=false;
      if(modalBtn)modalBtn.hidden=true;
      if(modalRes){
        modalRes.textContent="🎲 サイコロを振っています…";
        modalRes.classList.remove("is-landed");
        modalRes.hidden=false;
      }
    }
    tumbleDice(targetDice,n,()=>{
      const raw=fromPos+n;
      const landed=landedPosition(raw,last);
      const bounced=landed!==raw&&landed<last;
      if(dm)dm.hidden=true;
      if(modalBtn)modalBtn.hidden=false;
      if($("lifeDice"))$("lifeDice").style.transform=diceTransforms[n-1];
      life.position=landed;
      updateLife();
      sproutDokudami();
      const statusMsg=bounced
        ? `🎲 ${n} が出た！ ゴールを行き過ぎて ${raw-landed}マス戻った（現在 ${landed}マス）`
        : (landed===last ? `🎲 ${n} が出た！ ゴールに到達！🏁` : `🎲 ${n} が出た！ ${n}マス進んで ${landed}マスへ！`);
      lastLifeRollSummary=statusMsg;
      if($("lifeTurnStatus"))$("lifeTurnStatus").textContent=statusMsg;
      if($("lifeGuideText"))$("lifeGuideText").textContent=statusMsg;
      life.busy=false;syncLifeRollButtons(true);
      if(after)after();
      if(lifeBoardSize()===10){
        // 旧盤面は従来どおりのシンプルなイベント表示
        const s=lifeSpaces[life.position];
        const evText=life.position===last?"ゴール！自分らしい人生を楽しもう！":s[2]+"！";
        setLifeEvent(s[0],evText,s[1]);
        lifeModalMode="info";setLifeActionsEmpty();showLifeClose(true);hideLifeModalDice();
        openLifeMission(s[0],evText,life.position===last?"goal":"default");
        return;
      }
      resolveLifeSpace();
    },(rolled)=>{
      const raw=fromPos+rolled;
      const landed=landedPosition(raw,last);
      const bounced=landed!==raw&&landed<last;
      if(modalRes){
        modalRes.textContent=bounced
          ? `🎲 ${rolled} が出た！ 行き過ぎて ${raw-landed}マス戻る！`
          : (landed===last ? `🎲 ${rolled} が出た！ ゴール！🏁` : `🎲 ${rolled} が出た！ → ${rolled}マスすすむ！`);
        modalRes.classList.add("is-landed");
        modalRes.hidden=false;
      }
      playBuildChime();
    }, useBigDice ? 10 : 0);
  }
  if(lifeButton)lifeButton.addEventListener("click",()=>rollLifeWith($("modalDice")||$("lifeDice"),null));
  if(lifeQuickRollBtn)lifeQuickRollBtn.addEventListener("click",()=>rollLifeWith($("modalDice")||$("lifeDice"),null));
  function performLifeReset() {
    if(roomActive()){if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="部屋モード中は最初からにはできないよ";return;}
    if(life.busy)return;
    lastLifeRollSummary="";
    if(randomBoardEnabled())newRandomBoard(lifeBoardSize());
    life.position=0;life.rolls=0;life.skip=false;life.treasures=[];life.buildings=[];life.unlockedBuildings=[];life.land=0;life.job=null;life.stocks=0;life.insured=false;setStockPrice(500);clearLifeHistory();life.stats={g:LIFE_STATS0.g,happy:LIFE_STATS0.happy,skill:LIFE_STATS0.skill,luck:LIFE_STATS0.luck};updateLife();
    const d=$("lifeDice");if(d)d.style.transform=diceTransforms[0];
    if($("lifeEventTitle"))$("lifeEventTitle").textContent="新しい人生のスタート！";
    if($("lifeEventText"))$("lifeEventText").textContent="サイコロを振って、いろんなイベントに出会おう。";
    if($("lifeMissionBarTitle"))$("lifeMissionBarTitle").textContent="新しい人生のスタート！";
    if($("lifeMissionBarText"))$("lifeMissionBarText").textContent="サイコロを振って、いろんなイベントに出会おう。";
    if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="人生は運しだい、のんびり行こう。";
    if($("lifeGuideText"))$("lifeGuideText").textContent="さあ、サイコロを振って新しい人生をはじめましょう♪";
    const g=$("boardGarden");if(g){g.innerHTML="";seedDokudami();}
    if(lifeModal)lifeModal.hidden=true;
    resetGuideHints();
    setTimeout(showStartGuide, 600);
    if(npcGame.active)npcResetAll();
    else syncLifeRollButtons(false);
  }
  const lifeResetButton=$("lifeResetButton");
  if(lifeResetButton)lifeResetButton.addEventListener("click",()=>{
    if(roomActive()){if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="部屋モード中は最初からにはできないよ";return;}
    if(life.busy)return;
    const rc=$("resetConfirmModal");
    if(rc){ pendingResetKind="life"; rc.hidden=false; }
    else performLifeReset();
  });
  (function initResetConfirmModal(){
    const rc=$("resetConfirmModal");
    if(!rc)return;
    const closeFn=()=>{rc.hidden=true;pendingResetKind="";};
    if($("cancelResetBtn"))$("cancelResetBtn").addEventListener("click",closeFn);
    if($("confirmResetBtn"))$("confirmResetBtn").addEventListener("click",()=>{
      const k=pendingResetKind;
      closeFn();
      if(k==="job")performJobReset();
      else performLifeReset();
    });
    rc.addEventListener("click",(e)=>{if(e.target===rc)closeFn();});
    document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&!rc.hidden)closeFn();});
  })();
  // ソロプレイ用：盤面の長さ（40/60）の切替。localStorage に保存し、切替時は最初から。
  // 部屋モードでは部屋設定が優先されるため、このボタンは隠れる（updateLifeSizePanel）。
  document.querySelectorAll(".life-size-btn").forEach((btn)=>{
    btn.addEventListener("click",()=>{
      if(roomActive()||roomLinkPending())return;
      const size=Number(btn.getAttribute("data-size"))===60?60:40;
      try{localStorage.setItem("dokudamiLifeSize",String(size));}catch(e){}
      if(randomBoardEnabled())newRandomBoard(size);
      life.position=0;life.rolls=0;life.skip=false;life.treasures=[];life.buildings=[];life.unlockedBuildings=[];life.land=0;life.job=null;life.stocks=0;life.insured=false;setStockPrice(500);life.stats={g:LIFE_STATS0.g,happy:LIFE_STATS0.happy,skill:LIFE_STATS0.skill,luck:LIFE_STATS0.luck};
      clearLifeHistory();
      if(npcGame.active)npcResetAll();
      updateLife();
      setLifeEvent("新しい人生のスタート！","サイコロを振って、いろんなイベントに出会おう。");
      if($("lifeTurnStatus"))$("lifeTurnStatus").textContent=size+"マスの人生でスタート！";
      resetGuideHints();
      const sm=$("lifeSettingsModal"); if(sm)sm.hidden=true;
      setTimeout(showStartGuide,600);
    });
  });
  if ($("lifeBoard")) updateLife();
  // ゲーム画面のソロプレイ用：ゴールのルール（ぴったり／行き過ぎOK）の切替
  if ($("jobBoard") || $("lifeBoard")) {
    document.querySelectorAll(".solo-goal-btn").forEach((btn)=>{
      btn.addEventListener("click",()=>{
        if(roomActive()||roomLinkPending())return;
        const val=setSoloGoalRule(btn.getAttribute("data-solo-goal"));
        updateSoloRulePanel();
        if($("jobBoard")&&$("turnStatus"))$("turnStatus").textContent="ゴールのルール：「"+(val==="easy"?"行き過ぎてもOK":"ぴったり止まる")+"」にしたよ";
        if($("lifeBoard")&&$("lifeTurnStatus"))$("lifeTurnStatus").textContent="ゴールのルール：「"+(val==="easy"?"行き過ぎてもOK":"ぴったり止まる")+"」にしたよ";
      });
    });
  }
  updateSoloRulePanel();
  // ソロ設定：名前／終了条件／ランダム盤面（タイトル・ゲーム画面共通）
  document.querySelectorAll(".solo-end-btn").forEach((btn)=>{
    btn.addEventListener("click",()=>{
      if(roomActive()||roomLinkPending())return;
      setNpcEndRule(btn.getAttribute("data-solo-end"));
      updateSoloRulePanel();
    });
  });
  document.querySelectorAll(".solo-random-btn").forEach((btn)=>{
    btn.addEventListener("click",()=>{
      if(roomActive()||roomLinkPending())return;
      const on=btn.getAttribute("data-solo-random")==="on";
      if(currentPlayMode()==="job"){
        if(on===jobRandomBoardEnabled()){updateSoloRulePanel();return;}
        setJobRandomBoardEnabled(on);
        updateSoloRulePanel();
        if($("jobBoard"))performJobReset();
        return;
      }
      if(on===randomBoardEnabled()){updateSoloRulePanel();return;}
      setRandomBoardEnabled(on);
      updateSoloRulePanel();
      // ゲーム画面では盤面が変わるので最初から（タイトルでは次回開始時に反映）
      if($("lifeBoard"))performLifeReset();
    });
  });
  if($("soloPlayerName")){
    $("soloPlayerName").addEventListener("input",()=>{
      setPlayerName($("soloPlayerName").value);
      if(npcGame.active){npcRenderStatus();npcUpdateBanner();}
    });
  }
  // タイトルページ用：プレイ設定＋ルーム参加モーダル
  (function initTitlePlayModal(){
    const modal=$("playModal");
    if(!modal)return;
    const mode=currentPlayMode();
    let selBoard=soloLifeSize();
    let selGoal=soloGoalRule(mode);
    const soloPanel=$("soloTabPanel");
    const roomPanel=$("roomTabPanel");
    const createPanel=$("roomCreatePanel");
    const joinPanel=$("roomJoinPanel");

    function paintSoloBoard(){
      document.querySelectorAll(".solo-board-btn").forEach((b)=>{
        const on=Number(b.getAttribute("data-solo-board"))===selBoard;
        b.classList.toggle("selected",on);
        b.setAttribute("aria-pressed",on?"true":"false");
      });
    }
    function paintSoloGoal(){
      document.querySelectorAll(".solo-goal-btn").forEach((b)=>{
        const on=b.getAttribute("data-solo-goal")===selGoal;
        b.classList.toggle("selected",on);
        b.setAttribute("aria-pressed",on?"true":"false");
      });
    }
    const npcPanel=$("npcSelectPanel");
    function setPlayTab(tab){
      const isRoom=tab==="room";
      if(npcPanel)npcPanel.hidden=true;
      if(soloPanel)soloPanel.hidden=isRoom;
      if(roomPanel)roomPanel.hidden=!isRoom;
      document.querySelectorAll(".play-tab-btn").forEach((b)=>{
        const on=b.getAttribute("data-play-tab")===(isRoom?"room":"solo");
        b.classList.toggle("selected",on);
        b.setAttribute("aria-selected",on?"true":"false");
      });
    }
    function setRoomSubtab(sub){
      const isJoin=sub==="join";
      if(createPanel)createPanel.hidden=isJoin;
      if(joinPanel)joinPanel.hidden=!isJoin;
      document.querySelectorAll(".room-subtab-btn").forEach((b)=>{
        const on=b.getAttribute("data-room-subtab")===(isJoin?"join":"create");
        b.classList.toggle("selected",on);
        b.setAttribute("aria-selected",on?"true":"false");
      });
    }
    function openPlayModal(tab, subtab){
      paintSoloBoard();
      paintSoloGoal();
      updateSoloRulePanel();
      setPlayTab(tab||"solo");
      if(subtab)setRoomSubtab(subtab);
      modal.hidden=false;
    }
    function closePlayModal(){ modal.hidden=true; }

    if($("openSoloBtn"))$("openSoloBtn").addEventListener("click",()=>openPlayModal("solo"));
    if($("openRoomBtn"))$("openRoomBtn").addEventListener("click",()=>openPlayModal("room","create"));
    if($("closePlayModal"))$("closePlayModal").addEventListener("click",closePlayModal);
    modal.addEventListener("click",(e)=>{if(e.target===modal)closePlayModal();});
    document.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&!modal.hidden)closePlayModal();});
    document.addEventListener("dokudami:open-room-modal",(e)=>{
      openPlayModal("room",(e&&e.detail&&e.detail.subtab)||"join");
    });

    document.querySelectorAll(".play-tab-btn").forEach((b)=>{
      b.addEventListener("click",()=>setPlayTab(b.getAttribute("data-play-tab")));
    });
    document.querySelectorAll(".room-subtab-btn").forEach((b)=>{
      b.addEventListener("click",()=>setRoomSubtab(b.getAttribute("data-room-subtab")));
    });
    document.querySelectorAll(".solo-board-btn").forEach((b)=>{
      b.addEventListener("click",()=>{
        selBoard=Number(b.getAttribute("data-solo-board"))===60?60:40;
        try{localStorage.setItem("dokudamiLifeSize",String(selBoard));}catch(e){}
        paintSoloBoard();
      });
    });
    document.querySelectorAll(".solo-goal-btn").forEach((b)=>{
      b.addEventListener("click",()=>{
        selGoal=setSoloGoalRule(b.getAttribute("data-solo-goal"),mode);
        paintSoloGoal();
      });
    });
    if($("soloStartBtn"))$("soloStartBtn").addEventListener("click",()=>{
      if(mode==="life"){
        try{localStorage.setItem("dokudamiLifeSize",String(selBoard));}catch(e){}
        setPlayerName($("soloPlayerName")?$("soloPlayerName").value:"");
        try{localStorage.setItem("dokudamiLifeFresh","1");}catch(e){}
      }
      if(mode==="job"){ try{localStorage.setItem("dokudamiJobFresh","1");}catch(e){} }
      setSoloGoalRule(selGoal,mode);
      if(mode==="life"&&npcPanel&&window.NpcSolo&&window.NPC_ROSTER){
        if(soloPanel)soloPanel.hidden=true;
        if(roomPanel)roomPanel.hidden=true;
        npcPanel.hidden=false;
        return;
      }
      location.href=mode==="job"?"job.html":"life.html";
    });
    if(mode==="life"&&npcPanel&&window.NpcSolo){
      window.NpcSolo.initNpcSelect({
        onStart:()=>{ try{localStorage.setItem("dokudamiLifeFresh","1");}catch(e){} location.href="life.html"; },
        onSolo:()=>{ try{localStorage.setItem("dokudamiLifeFresh","1");}catch(e){} location.href="life.html"; },
        onBack:()=>setPlayTab("solo")
      });
    }
    paintSoloBoard();
    paintSoloGoal();
    // 招待URLで開かれていた場合はモーダルを部屋参加タブで開いておく
    try{
      const qp=new URLSearchParams(location.search);
      if(qp.get("room")&&qp.get("key"))openPlayModal("room","join");
    }catch(e){}
  })();
  // 招待リンクで接続できなかった場合の保険：8.5秒後に一度描き直してソロ盤面を出す
  if(hasRoomLink)setTimeout(()=>{ if(roomLinkPending()&&$("lifeTurnStatus"))$("lifeTurnStatus").textContent="部屋に入れたら盤面が切り替わるよ"; updateLife(); },8500);
  const diceModal=$("diceModal");
  function openDiceModal(){
    if(!diceModal)return;
    if($("modalRollButton"))$("modalRollButton").hidden=false;
    if($("modalDiceResult"))$("modalDiceResult").hidden=true;
    diceModal.hidden=false;
  }
  function closeDiceModalFn(){if(diceModal)diceModal.hidden=true;}
  if($("diceFab"))$("diceFab").addEventListener("click",openDiceModal);
  if($("closeDiceModal"))$("closeDiceModal").addEventListener("click",closeDiceModalFn);
  if(diceModal)diceModal.addEventListener("click",(e)=>{if(e.target===diceModal&&!life.busy&&!job.busy)closeDiceModalFn();});
  if($("modalRollButton"))$("modalRollButton").addEventListener("click",()=>{
    if($("rollButton"))rollJobWith($("modalDice"),closeDiceModalFn);
    else if($("lifeRollButton"))rollLifeWith($("modalDice"),closeDiceModalFn);
  });
  // 保存済み状態の復元（save.js があれば）。復元完了まで save.js 側で保存を保留し、
  // 読み込んだ続きを 0 で上書きしない。
  let soloFreshPending=false;
  if($("lifeBoard")){
    let lifeFresh=false;
    try{lifeFresh=localStorage.getItem("dokudamiLifeFresh")==="1";localStorage.removeItem("dokudamiLifeFresh");}catch(e){}
    if(lifeFresh&&!hasRoomLink){
      soloFreshPending=true;
      life.position=0;life.rolls=0;life.skip=false;life.treasures=[];life.buildings=[];life.unlockedBuildings=[];life.land=0;life.job=null;life.stocks=0;life.insured=false;setStockPrice(500);
      life.stats={g:LIFE_STATS0.g,happy:LIFE_STATS0.happy,skill:LIFE_STATS0.skill,luck:LIFE_STATS0.luck};
      // NPCありの場合は npcInitLife 側で盤面を作り直す。ソロのみはここで作る
      let hasNpcIds=false;
      try{hasNpcIds=(JSON.parse(localStorage.getItem("dokudamiNpcIds")||"[]")||[]).length>0;}catch(e){}
      if(!hasNpcIds&&randomBoardEnabled())newRandomBoard(lifeBoardSize());
    }
  }
  if($("lifeBoard")&&!hasRoomLink){
    let inRoomSession=false;
    try{inRoomSession=!!(window.DokudamiRoom&&window.DokudamiRoom.getSession&&window.DokudamiRoom.getSession("life"));}catch(e){}
    if(!inRoomSession){
      let npcFreshFlag=false;
      try{npcFreshFlag=localStorage.getItem("dokudamiNpcFresh")==="1";}catch(e){}
      if(soloFreshPending||npcFreshFlag)clearLifeHistory();
      else restoreLifeHistory();
    }
  }
  npcInitLife();
  if(window.DokudamiSave){
    const _mode=$("jobBoard")?"job":($("lifeBoard")?"life":null);
    if(_mode){
      // 部屋セッションがあるときは単独の続きからは始めない
      // （自分の位置は部屋の状態から applyRoomState が初回同期する）。
      const inRoom=window.DokudamiRoom&&window.DokudamiRoom.getSession&&window.DokudamiRoom.getSession(_mode);
      let jobFresh=false;
      if(_mode==="job"&&!inRoom&&!hasRoomLink){
        try{jobFresh=localStorage.getItem("dokudamiJobFresh")==="1";localStorage.removeItem("dokudamiJobFresh");}catch(e){}
        if(jobFresh){
          if(jobRandomBoardEnabled())newJobRandomBoard();
          job.position=0;job.skip=false;job.rolls=0;updateJob();
        }
      }
      if(!inRoom&&!hasRoomLink&&!jobFresh){
        window.DokudamiSave.restore(_mode,(st)=>{
          if(_mode==="job"){job.position=Math.max(0,Math.min(jobLast(),st.position|0));job.skip=!!st.skip;updateJob();}
          else if(npcGame.freshPending||soloFreshPending){
            // 新規ゲーム開始直後：保存済みソロ状態では上書きしない
            const wasSoloFresh = soloFreshPending && !npcGame.active;
            npcGame.freshPending=false;
            soloFreshPending=false;
            updateLife();
            if(wasSoloFresh){ resetGuideHints(); setTimeout(showStartGuide, 600); }
          }
          else{
            life.position=Math.max(0,Math.min(lifeLast(),st.position|0));
            if(typeof st.rolls==="number")life.rolls=st.rolls;
            life.skip=!!st.skip;
            if(Array.isArray(st.treasures))life.treasures=st.treasures.slice();
            if(Array.isArray(st.buildings))life.buildings=st.buildings.slice();
            life.unlockedBuildings=Array.isArray(st.unlockedBuildings)?st.unlockedBuildings.slice():(life.buildings||[]).slice();
            life.land=st.land|0;
            life.stocks=Math.max(0,st.stocks|0);
            life.insured=!!st.insured;
            if(typeof st.stockPrice==="number"&&!npcGame.active)setStockPrice(st.stockPrice);
            life.job=st.job&&st.job.name?{name:st.job.name,salary:st.job.salary|0}:null;
            if(st.stats)life.stats=clampLifeStats(Object.assign({},LIFE_STATS0,st.stats));
            updateLife();
          }
        });
      }
    }
  }
  // ---- ルール説明（タイトル画面・ゲーム画面共通） ----
  (function initRulesModal(){
    const btn=$("openRulesBtn");
    if(!btn||!document.body||typeof document.body.appendChild!=="function")return;
    const backdrop=document.createElement("div");
    backdrop.className="modal-backdrop";
    backdrop.id="rulesModal";
    backdrop.hidden=true;
    backdrop.innerHTML=`
      <section class="roulette-modal rules-modal" role="dialog" aria-modal="true" aria-labelledby="rulesTitle">
        <button class="modal-close" id="closeRulesModal" type="button" aria-label="閉じる">×</button>
        <p class="eyebrow">HOW TO PLAY</p>
        <h2 id="rulesTitle">📖 ルール説明</h2>
        <div class="rules-body">
          <h3>🏁 ゴールと勝敗</h3>
          <p>サイコロを振ってGOALを目指す人生すごろく。勝敗は到着順じゃなく<b>総合スコア</b>で決まるよ。主役は<b>総資産</b>（所持金＋建物・お宝・土地・株の評価額）で、到着順ボーナス（1位2,000点〜）や幸福・スキル・運も少し加わる。早く着くより、資産を育てる方が強いこともあるよ。</p>
          <h3>💴 給料日と職業</h3>
          <p>サイコロを5回振るごとに給料日。金額はスキルと職業で変わる。転職マスや副業マスで職業が付くと給料が増えるよ。</p>
          <h3>📈 株</h3>
          <p>株価は毎ターン上下する（100〜2,000G）。開始時やマイタウンでいつでも買えて、売ることもできる。配当マス・急騰マス・暴落マスもあるよ。保有株は時価で総資産に入る。</p>
          <h3>🛡️ 保険</h3>
          <p>300Gで加入。悪いマスや大きな出費で500Gが支払われて保険は終了する。猫に全財産を持っていかれた時も対象だよ。</p>
          <h3>🏠 建物（解放制）</h3>
          <p>建物は最初から買えない。<b>特定のマスに止まると解放</b>されて、以降いつでもマイタウンから建てられる。コテージは森・実家系、カフェはカフェ系、アトリエは創作系、ねこねこランドは猫系、キャッスルは夢・星空など終盤の特別なマスがヒント。建てると資産価値が上がって家賃収入マスでも儲かる。</p>
          <h3>🌱 土地</h3>
          <p>土地セールで買った土地は1区画1,500Gの資産になる。家賃収入マスでも収入になるよ。</p>
          <h3>💥 悪いマスとグリッチ</h3>
          <p>盤面の約4分の1は悪いマス。出費・後退・1回休みなどが起きて、画面がバグったようにグリッチする。猫に全財産を貢ぐマスは強制だよ（保険があれば500G戻る）。</p>
          <h3>🍀 運の影響</h3>
          <p>運が高いと賭け事に勝ちやすく、たまに臨時収入。運が低いと賭けに弱く、小さな出費が起きやすい。</p>
          <h3>🎲 ランダム盤面</h3>
          <p>マスの並びは毎回ランダム（設定で固定盤面にもできる）。40マス／60マス、ゴールルールや終了ルールも選べる。</p>
          <h3>🐱 NPCと遊べる</h3>
          <p>1人プレイでは、とりの丘のキャラ一覧から最大5人のNPCを選んで一緒に遊べる。性格で選択やセリフが変わって、チャットやトーストでも喋るよ。部屋プレイでは友だちとオンライン対戦もできる。</p>
        </div>
        <button class="primary-button" id="rulesOkBtn" type="button">わかった！</button>
      </section>`;
    document.body.appendChild(backdrop);
    if(currentPlayMode()==="job"){
      const body=backdrop.querySelector(".rules-body");
      if(body)body.innerHTML=`
          <h3>🏁 ゴール</h3>
          <p>全23マスの就活すごろく風。サイコロを振って出た目の数だけ進み、GOALを目指すよ。ゴールのルールは「行き過ぎてもOK」と「ぴったり止まる」から選べる（初期設定は行き過ぎてもOK）。</p>
          <h3>🎲 進み方</h3>
          <p>自分のターンに「サイコロを振る」を押すだけ。止まったマスでミッションが出たら、内容を読んで「すすむ」を押してね。進む・戻る・1回休みなどの効果は自動で反映されるよ。</p>
          <h3>🌼 相談ルーレット</h3>
          <p>「相談ボーナス」などのマスでは運命の相談ルーレットが回せる。結果しだいで進んだり、ストレスがたまって戻されたりするよ。</p>
          <h3>👥 部屋で一緒に遊ぶ</h3>
          <p>タイトルで「部屋で一緒に遊ぶ」から部屋を作ると招待URLが出るので、それを送れば相手は名前を入れて参加できる。順番にサイコロを振って、全員ゴールか最初のゴールかは部屋を作る時の設定しだい。部屋チャットでひと言も送れるよ。</p>
          <h3>💾 保存</h3>
          <p>1人プレイの進行は自動で保存されるので、タイトルに戻っても続きから遊べるよ。</p>`;
    }
    const close=()=>{backdrop.hidden=true;};
    btn.addEventListener("click",()=>{backdrop.hidden=false;});
    const c=backdrop.querySelector("#closeRulesModal");
    if(c)c.addEventListener("click",close);
    const ok=backdrop.querySelector("#rulesOkBtn");
    if(ok)ok.addEventListener("click",close);
    backdrop.addEventListener("click",(e)=>{if(e.target===backdrop)close();});
  })();
  // 部屋を出たらURLの room を外してソロ盤面に戻す（save.js の退出処理の後に走らせる）
  document.addEventListener("click",(e)=>{
    if(e.target&&e.target.id==="roomLeaveYesBtn"){
      setTimeout(()=>{
        syncRoomUrl();
        if($("jobBoard"))updateJob();
        if($("lifeBoard"))updateLife();
        updateSoloRulePanel();
      },0);
    }
  });
  // ==== 「タイトルへ」確認モーダル ====
  // 誤タップで即遷移しないよう、タイトルへ戻る前に確認する。
  // パンくずのタイトルリンク（life.html）も同じ対象（class="title-back-link"）。
  (function bindTitleBackConfirm(){
    const links=document.querySelectorAll("a.title-back-link");
    if(!links||!links.length)return;
    let modal=null;
    let pendingHref="";
    function ensureModal(){
      if(modal)return modal;
      modal=document.createElement("div");
      modal.id="titleBackConfirmModal";
      modal.className="modal-backdrop title-back-backdrop";
      modal.hidden=true;
      modal.innerHTML='<div class="roulette-modal title-back-modal" role="dialog" aria-modal="true" aria-labelledby="titleBackTitle"><button class="modal-close" type="button" id="titleBackClose" aria-label="閉じる">×</button><p class="eyebrow">CONFIRM</p><h2 id="titleBackTitle">タイトルに戻る？</h2><p id="titleBackBody"></p><button class="primary-button" type="button" id="titleBackYes">タイトルに戻る</button><button class="ghost-button" type="button" id="titleBackNo">やめる</button></div>';
      document.body.appendChild(modal);
      modal.addEventListener("click",(e)=>{if(e.target===modal)modal.hidden=true;});
      $("titleBackNo").onclick=()=>{modal.hidden=true;};
      $("titleBackClose").onclick=()=>{modal.hidden=true;};
      $("titleBackYes").onclick=()=>{modal.hidden=true;if(pendingHref)location.href=pendingHref;};
      return modal;
    }
    links.forEach((link)=>{
      link.addEventListener("click",(e)=>{
        // 修飾キー付きクリック（別タブで開く等）は通常のリンク動作に任せる
        if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
        e.preventDefault();
        pendingHref=link.getAttribute("href")||"";
        ensureModal();
        $("titleBackBody").textContent=roomActive()
          ?"部屋からは退出しないよ。タイトルからまた部屋に戻れるよ。"
          :"進行は保存されてるから、また続きから遊べるよ。";
        modal.hidden=false;
      });
    });
  })();
  seedDokudami();
  window.addEventListener("resize",()=>{
    drawRoute($("jobBoard"));
    drawRoute($("lifeBoard"));
  });
  window.addEventListener("load",()=>{
    drawRoute($("jobBoard"));
    drawRoute($("lifeBoard"));
  });
})();
