(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const dokudamiSvg = () => `<svg class="dokudami-svg" viewBox="0 0 100 130" aria-hidden="true"><path d="M50 128 C47 102 53 80 50 54" stroke="#3e7d3a" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M51 106 C39 90 22 94 24 109 C26 122 43 127 51 118 C59 127 76 122 78 109 C80 94 63 90 51 106 Z" fill="#57a047"/><ellipse cx="50" cy="42" rx="13" ry="6" fill="#ffffff" stroke="#cfd8c8"/><ellipse cx="33" cy="47" rx="13" ry="6" transform="rotate(-28 33 47)" fill="#ffffff" stroke="#cfd8c8"/><ellipse cx="67" cy="47" rx="13" ry="6" transform="rotate(28 67 47)" fill="#ffffff" stroke="#cfd8c8"/><ellipse cx="50" cy="55" rx="16" ry="7" fill="#ffffff" stroke="#cfd8c8"/><rect x="45" y="8" width="10" height="34" rx="5" fill="#ecc94b"/><circle cx="50" cy="16" r="1.6" fill="#c9a227"/><circle cx="48" cy="24" r="1.6" fill="#c9a227"/><circle cx="52" cy="31" r="1.6" fill="#c9a227"/></svg>`;
  const garden = $("garden");
  if (garden) {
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
  function tumbleDice(el, finalN, done) {
    if(!el){done(finalN);return;}
    el.classList.add("tumbling");
    let ticks=0;
    const timer=setInterval(()=>{
      el.style.transform=diceTransforms[Math.floor(Math.random()*6)];
      ticks++;
      if(ticks>=9){clearInterval(timer);el.classList.remove("tumbling");el.style.transform=diceTransforms[finalN-1];done(finalN);}
    },70);
  }
  function bounceBack(pos, last) { return pos>last ? last-(pos-last) : pos; }
  // 部屋の設定（goal_rule）に従う着地計算。部屋でないソロプレイは従来どおり
  // 「ぴったり止まらないと行き過ぎた分戻る」。
  // "easy" の部屋では行き過ぎてもゴールに止まる。
  function landedPosition(raw, last) {
    if (raw <= last) return raw;
    const v = (window.DokudamiRoom && window.DokudamiRoom.getView) ? window.DokudamiRoom.getView() : null;
    if (v && v.active && v.settings && v.settings.goal_rule === "easy") return last;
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
    svg.innerHTML=`<path d="${d}" fill="none" stroke="#5f8a52" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" opacity="0.35"/><path d="${d}" fill="none" stroke="#fffdf7" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" stroke-dasharray="0.1 17"/>`;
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
  const lifeSpaces = [
    ["START","🌱","人生スタート"],["趣味","🎨","好きな趣味を満喫"],["おこづかい","🪙","臨時収入ゲット"],["お買い物","🛍️","欲しかったものを購入"],["休日","🌷","のんびり休息"],["新しい出会い","🐾","素敵な出会い"],["ラッキー","🍀","思いがけない幸運"],["お仕事","💼","新しいことに挑戦"],["ごほうび","🍰","自分にごほうび"],["GOAL","🏁","自分らしい人生！"]
  ];
  const jobPath = [[1,1],[1,2],[1,3],[1,4],[2,4],[3,4],[3,3],[3,2],[3,1],[4,1],[5,1],[5,2],[5,3],[5,4],[6,4],[7,4],[7,3],[7,2],[7,1],[8,1],[8,2],[8,3],[8,4]];
  const lifePath = [[1,1],[1,2],[1,3],[1,4],[1,5],[2,5],[2,4],[2,3],[2,2],[2,1]];
  // ==== 人生版 v2 の盤面データ（40マス／60マス） ====
  // マス定義はデータ駆動：fx={g,happy,skill,luck,gSet} のステータス増減、
  // move=前後移動（着地先の効果は連鎖しない）、rest=1回休み、again=もう1回振る、
  // choice=[{label,fx,result}] の2択、dice={threshold,winFx,loseFx,winText,loseText}
  // のサイコロ条件イベント（追加のサイコロは手数 rolls に数えない）。
  const LIFE_STATS0 = { g: 1000, happy: 50, skill: 10, luck: 10 };
  const LIFE_BASE = [
    { name: "START", icon: "🌱", text: "人生スタート" },
    { name: "実家に帰る", icon: "🏠", text: "実家に帰ってのんびり休んだ", fx: { happy: 5 } },
    { name: "森でのんびり", icon: "🌳", text: "森の中で深呼吸。心がほどけた", fx: { happy: 10 } },
    { name: "ゲーム三昧", icon: "🎮", text: "ゲームに没頭して腕が上がった（課金もした）", fx: { skill: 5, g: -100 } },
    { name: "研究する", icon: "🧪", text: "ひらめきが降りてきた！", fx: { skill: 10 } },
    { name: "お宝発見！", icon: "💰", text: "庭を掘ったらお宝が出てきた！", fx: { g: 1000 } },
    { name: "推し活で幸せ", icon: "💖", text: "推しの笑顔で元気いっぱい", fx: { happy: 15, g: -300 } },
    { name: "創作活動でバズる！", icon: "🎨", text: "作品がバズって収入と評判がアップ", fx: { g: 500, skill: 5 } },
    { name: "カフェでまったり", icon: "☕", text: "カフェでゆったり過ごした", fx: { happy: 5 } },
    { name: "運試し！", icon: "🎲", text: "運試しのマスだ", again: true },
    { name: "猫に全財産を貢ぐ…？", icon: "🐱", text: "猫がじっとこちらを見ている。全財産を貢ぐ…？", choice: [
      { label: "貢ぐ", fx: { gSet: 0, happy: 30 }, result: "猫は満足そうに去っていった。心は満たされた" },
      { label: "やめておく", fx: {}, result: "猫は不満そうに去っていった" }
    ] },
    { name: "魔法の森でアイテムゲット", icon: "🪄", text: "魔法の森で不思議なアイテムを拾った", fx: { luck: 10 } },
    { name: "突然のトラブル…", icon: "⚠️", text: "思わぬ出費がかさんだ", fx: { g: -400 } },
    { name: "ゲームで生きていく", icon: "🕹️", text: "ゲームの腕だけで生活できるようになった", fx: { skill: 10, happy: 5 } },
    { name: "世界一周の旅に出る", icon: "✈️", text: "世界を回って見聞が広がった", fx: { g: -800, happy: 20 } },
    { name: "宇宙人にスカウトされる！", icon: "👽", text: "宇宙船に乗せてもらって一気にワープ！", move: 3 },
    { name: "運命の人と出会う…♡", icon: "💘", text: "忘れられない出会いがあった", fx: { happy: 20 } },
    { name: "大金持ちになるチャンス！", icon: "🎰", text: "一攫千金ルーレット！ サイコロで4以上なら大成功", dice: { threshold: 4, winFx: { g: 2000 }, loseFx: { g: -500 }, winText: "大成功！ お金がざっくざく", loseText: "失敗…手数料を取られた" } },
    { name: "謎の遺跡でお宝発見", icon: "🏺", text: "遺跡の奥で古代のお宝を見つけた", fx: { g: 800 } },
    { name: "心のメンテナンス", icon: "🛀", text: "ゆっくりお風呂に入って回復した", fx: { happy: 10 } },
    { name: "ドクダミの呪い…", icon: "🌿", text: "ドクダミの香りに包まれて道に迷った", move: -3 },
    { name: "未来を占う", icon: "🔮", text: "占い師が未来をのぞいている。予言を信じる？", choice: [
      { label: "いい予言を信じる", fx: { luck: 15 }, result: "「大吉」の言葉で運が開けた気がする" },
      { label: "信じない", fx: { skill: 5 }, result: "自分の力で切り開くことにした" }
    ] },
    { name: "一生のんびりスローライフ", icon: "🦥", text: "何もしない贅沢を満喫（腕は少しなまった）", fx: { happy: 10, skill: -5 } },
    { name: "幽霊屋敷で肝試し…！", icon: "👻", text: "怖かったけど、度胸と笑い話が手に入った", fx: { luck: -10, happy: 10 } },
    { name: "マイホームを買う！", icon: "🏡", text: "ついに自分の家を手に入れた", fx: { g: -1500, happy: 15 } },
    { name: "海外旅行へ！", icon: "🧳", text: "海外の空気でリフレッシュ", fx: { g: -600, happy: 15 } },
    { name: "推しに認知される", icon: "🌟", text: "推しに名前を覚えてもらえた！", fx: { happy: 25, g: -200 } },
    { name: "資格を取る", icon: "📜", text: "勉強の成果で資格ゲット", fx: { skill: 15, g: -300 } },
    { name: "宝くじが当たる！", icon: "🎫", text: "宝くじが当たった！（運は少し使い果たした）", fx: { g: 1500, luck: -5 } },
    { name: "ドクダミ畑に迷い込む", icon: "🌿", text: "ドクダミ畑で一休み", rest: true },
    { name: "転職する", icon: "💼", text: "転職のチャンス。どちらの会社に行く？", choice: [
      { label: "ベンチャー企業", fx: { g: 1000, happy: -10 }, result: "忙しいけど収入アップ！" },
      { label: "のんびり企業", fx: { happy: 10, g: 300 }, result: "穏やかな毎日が始まった" }
    ] },
    { name: "猫カフェで癒やされる", icon: "🐈", text: "猫たちに囲まれて至福の時間", fx: { happy: 10, g: -200 } },
    { name: "副業が当たる", icon: "💻", text: "副業の仕事がうまく回り始めた", fx: { g: 700, skill: 5 } },
    { name: "台風で足止め", icon: "🌀", text: "台風で外に出られない", rest: true },
    { name: "恩師と再会", icon: "🎓", text: "恩師の言葉で背中を押された", fx: { skill: 10, happy: 5 } },
    { name: "小さな親切が返ってくる", icon: "🍀", text: "昔の親切が巡り巡って返ってきた", fx: { luck: 10, happy: 5 } },
    { name: "衝動買い！", icon: "🛍️", text: "一目惚れして買ってしまった", fx: { g: -500, happy: 10 } },
    { name: "星空キャンプ", icon: "⛺", text: "満天の星空の下で眠った", fx: { happy: 10 } },
    { name: "ゴールまであと少し…！", icon: "✨", text: "ゴールが見えてきた。風が追い風になった", fx: { luck: 5 } },
    { name: "GOAL", icon: "🏁", text: "自分らしい人生！" }
  ];
  // 60マス版の拡張マス（40マス列の途中に2個ずつ差し込む）
  const LIFE_EXTRA = [
    { name: "占いが大当たり", icon: "🔯", text: "占いの結果がことごとく当たった", fx: { luck: 15 } },
    { name: "推しのライブ最前列", icon: "🎤", text: "最前列で推しを見られた！", fx: { happy: 20, g: -400 } },
    { name: "引っ越し", icon: "📦", text: "新しい部屋で気分一新", fx: { happy: 5, g: -300 } },
    { name: "懐かしのゲームにハマる", icon: "👾", text: "昔のゲームを遊び直して腕と笑顔が戻った", fx: { skill: 5, happy: 5 } },
    { name: "野良猫がついてくる", icon: "🐈", text: "帰り道、野良猫がついてきた", fx: { happy: 10 } },
    { name: "臨時収入", icon: "💴", text: "思いがけない臨時収入", fx: { g: 600 } },
    { name: "スマホを落とす", icon: "📱", text: "画面がバキバキに…修理代が痛い", fx: { g: -350 } },
    { name: "星に願いを", icon: "🌠", text: "流れ星に願いをかけた", fx: { luck: 10 } },
    { name: "手作り市で売れる", icon: "🧶", text: "手作りの品が飛ぶように売れた", fx: { g: 400, skill: 5 } },
    { name: "ドクダミ茶を飲まされる", icon: "🍵", text: "健康にはいいらしいけど…うーん", fx: { happy: -10 } },
    { name: "散歩で四つ葉", icon: "🍀", text: "四つ葉のクローバーを見つけた", fx: { luck: 10, happy: 5 } },
    { name: "昔の友達から連絡", icon: "💌", text: "懐かしい友達から便りが届いた", fx: { happy: 10 } },
    { name: "棚ぼた", icon: "🎁", text: "棚からぼたもち、臨時のおすそ分け", fx: { g: 300 } },
    { name: "読書の秋", icon: "📚", text: "本の世界に没頭して知識が増えた", fx: { skill: 10 } },
    { name: "猫に起こされる", icon: "🐱", text: "猫に起こされて二度寝できない（幸せ）", rest: true },
    { name: "謎の手紙", icon: "✉️", text: "手紙の地図をたどったら近道だった", move: 3 },
    { name: "物置からお宝", icon: "🗝️", text: "物置の奥から昔のお宝が出てきた", fx: { g: 500 } },
    { name: "健康診断オールA", icon: "🩺", text: "健康そのもの！と太鼓判を押された", fx: { happy: 10 } },
    { name: "推し活遠征", icon: "🚄", text: "遠征先で最高のライブだった", fx: { g: -700, happy: 20 } },
    { name: "小さな奇跡", icon: "🌈", text: "雨上がりに二重の虹が見えた", fx: { luck: 15, happy: 5 } }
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
  // 旧盤面（10マス）は従来の lifeSpaces をそのままオブジェクト化して使う
  const LIFE_LEGACY = lifeSpaces.map((s) => ({ name: s[0], icon: s[1], text: s[2] }));
  const lifeSpacesCache = {};
  function lifeSpacesNow() {
    const size = lifeBoardSize();
    if (!lifeSpacesCache[size]) {
      lifeSpacesCache[size] = size === 10 ? LIFE_LEGACY : buildLifeSpaces(size);
    }
    return lifeSpacesCache[size];
  }
  // くねくね一本道の座標生成（6列グリッド用）。
  // 行ごとに [開始列, 終了列] を繰り返し、前行の終了列＝次行の開始列にすることで、
  // 隣接マス同士が必ず上下左右で隣り合う蛇行レイアウトになる。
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
  function renderBoard(id, spaces, position, path) {
    const board=$(id); if(!board)return;
    board.innerHTML="";
    spaces.forEach((space,i)=>{
      const cell=document.createElement("div");
      cell.className="board-cell"+(i===0?" start-cell":"")+(i===spaces.length-1?" goal-cell":"")+(i===position?" current-cell":"")+(space[3]?" event-cell":"");
      cell.innerHTML=`<span class="cell-num">${String(i).padStart(2,"0")}</span><span class="cell-emoji">${space[1]}</span><span class="cell-name">${space[0]}</span>`;
      cell.title=space[2];
      cell.style.setProperty("--tilt",(((i%2===0)?1:-1)*(0.7+(i%3)*0.35)).toFixed(2)+"deg");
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
    requestAnimationFrame(()=>drawRoute(board));
  }
  const job = {position:0,busy:false,skip:false,rolls:0};
  const life = {position:0,busy:false,rolls:0,skip:false,stats:{g:LIFE_STATS0.g,happy:LIFE_STATS0.happy,skill:LIFE_STATS0.skill,luck:LIFE_STATS0.luck}};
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
  let roomSynced = false;
  function endJobRoomTurn(){
    const v=roomView();
    if(!roomActive()||(v&&v.game_over))return;
    if(roomMyTurn())window.DokudamiRoom.move({position:job.position,skip:job.skip,rolls:job.rolls}).catch(()=>{});
  }
  function endLifeRoomTurn(){
    const v=roomView();
    if(!roomActive()||(v&&v.game_over))return;
    if(roomMyTurn())window.DokudamiRoom.move({position:life.position,rolls:life.rolls,skip:life.skip,stats:life.stats}).catch(()=>{});
  }
  function refreshRoomGate(){
    if(!roomActive())return;
    const v=roomView();
    const over=!!(v&&v.game_over);
    const mine=!over&&roomMyTurn();
    // 自分のサイコロ演出・移動の最中は、ポーリング由来のゲート更新で
    // ボタンを奪わない（自分の操作はサーバー往復で止めない）
    if($("rollButton")&&!job.busy)$("rollButton").disabled=!mine||job.position>=jobLast();
    if($("lifeRollButton")&&!life.busy)$("lifeRollButton").disabled=!mine||life.position>=lifeLast();
    if($("modalRollButton"))$("modalRollButton").disabled=!mine;
  }
  function applyRoomState(d){
    if(!d)return;
    const mode=$("jobBoard")?"job":($("lifeBoard")?"life":null);
    if(!mode)return;
    const me=d.players&&d.players[d.you_index];
    if(me&&me.state&&!roomSynced){
      // 初回だけ、自分のコマ位置を部屋側の状態に合わせる
      roomSynced=true;
      if(mode==="job"){job.position=Math.max(0,Math.min(jobLast(),me.state.position|0));job.skip=!!me.state.skip;if(typeof me.state.rolls==="number")job.rolls=me.state.rolls;updateJob();}
      else{life.position=Math.max(0,Math.min(lifeLastFromSettings(d.settings),me.state.position|0));if(typeof me.state.rolls==="number")life.rolls=me.state.rolls;life.skip=!!me.state.skip;if(me.state.stats)life.stats=clampLifeStats(Object.assign({},LIFE_STATS0,me.state.stats));updateLife();}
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
      return {
        idx: idx,
        name: p.name || ("プレイヤー" + (idx + 1)),
        pos: pos,
        rolls: typeof st.rolls === "number" ? st.rolls : 0,
        stats: (view.mode === "life" && st.stats && typeof st.stats === "object")
          ? clampLifeStats(Object.assign({}, LIFE_STATS0, st.stats)) : null,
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
        [["happy", "👑 最幸の人生"], ["g", "💰 大富豪"], ["skill", "⭐ 天才肌"], ["luck", "🍀 強運の持ち主"]].forEach((pair) => {
          let best = -1;
          let bestIdx = -1;
          rows.forEach((r) => {
            if (r.stats && r.stats[pair[0]] > best) { best = r.stats[pair[0]]; bestIdx = r.idx; }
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
          statsLine.textContent = `💰${fmtNum(r.stats.g)}G ❤${r.stats.happy} ⭐${r.stats.skill} 🍀${r.stats.luck}` + (titles[r.idx] ? ` ／ ${titles[r.idx]}` : "");
          li.appendChild(statsLine);
        }
        list.appendChild(li);
      });
    }
    modal.hidden = false;
    launchConfetti();
  }
  if ($("closeResult")) $("closeResult").addEventListener("click", () => { if ($("resultModal")) $("resultModal").hidden = true; });
  function setJobEvent(title,text,actions="") {
    if($("eventTitle"))$("eventTitle").textContent=title;
    if($("eventText"))$("eventText").textContent=text;
    if($("eventActions"))$("eventActions").innerHTML=actions;
    if($("missionBarTitle"))$("missionBarTitle").textContent=title;
    if($("missionBarText"))$("missionBarText").textContent=text;
  }
  const missionModal=$("missionModal");
  function openMission(title,text,actionsHtml) {
    if(!missionModal){return;}
    if($("missionTitle"))$("missionTitle").textContent=title;
    if($("missionText"))$("missionText").textContent=text;
    const box=$("missionActions");
    if(box){box.innerHTML=actionsHtml||"";bindJobActions(box);}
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
    renderBoard("jobBoard",jobBoardSpaces,job.position,jobPath);
    const last=jobLast();
    if($("positionText"))$("positionText").textContent=job.position===0?"START / 0":job.position===last?`GOAL / ${last}`:`マス ${job.position} / ${last}`;
    if($("progressBar"))$("progressBar").style.width=(job.position/last*100)+"%";
    if(window.DokudamiSave)window.DokudamiSave.onUpdate("job",{position:job.position,skip:job.skip});
  }
  const roulette=$("rouletteModal");
  function showRoulette(){if(roulette){roulette.hidden=false;$("rouletteResult").textContent="";$("rouletteResult").className="roulette-result";$("spinButton").disabled=false;}}
  function goalTexts() {
    return uraMode?["ゴール！（裏）","ドクダミ畑を卒業！ 真のゴールは内定先に入社すること。お疲れ様でした！"]:["ゴール！","お疲れ様でした！ 素敵な社会人になれますように！"];
  }
  function goalJobEvent() {
    const g=goalTexts();
    setJobEvent(g[0],g[1]);
    if($("rollButton"))$("rollButton").disabled=true;
  }
  function finishJobSpace() {
    const s=jobBoardSpaces[job.position];
    const eff=s[3];
    if(job.position===jobLast()){goalJobEvent();const g=goalTexts();openMission(g[0],g[1]);return;}
    if(eff==="roulette"){setJobEvent(s[0],s[2]);showRoulette();return;}
    if(eff==="skip"){job.skip=true;setJobEvent(s[0],s[2]);if($("turnStatus"))$("turnStatus").textContent="ハプニング！ 次のターンは1回休み";openMission(s[0],s[2]);return;}
    if(eff==="plusChoice"){setJobEvent(s[0],s[2]);openMission(s[0],s[2],`<button class="action-button" data-move="1" type="button">理由を言えた！ 1マスすすむ</button>`);return;}
    if(eff==="suitChoice"){setJobEvent(s[0],s[2]);openMission(s[0],s[2],`<button class="action-button" data-move="1" type="button">はい（+1マス）</button><button class="action-button sub" data-move="-1" type="button">いいえ（-1マス）</button>`);return;}
    setJobEvent(s[0],s[2]);
    openMission(s[0],s[2]);
  }
  const rollButton=$("rollButton");
  buildDice($("dice"));
  buildDice($("modalDice"));
  function rollJobWith(diceEl, after) {
    if(roomLinkPending()){if($("turnStatus"))$("turnStatus").textContent="部屋に接続中… 少し待ってから振ってね";return;}
    if(roomActive()&&!roomMyTurn()){if($("turnStatus"))$("turnStatus").textContent="相手のターンだよ";return;}
    if(job.busy||job.position>=jobLast())return;
    if(job.skip){
      job.skip=false;
      sproutDokudami();
      if(after)after();
      const t="1回休み";
      const x=uraMode?"休んでいる間にもドクダミは育つ。次のターンから再開。":"ハプニングの余波で、このターンはお休み。次のターンから再開！";
      setJobEvent(t,x);
      if($("turnStatus"))$("turnStatus").textContent="1回休みでやり過ごした";
      openMission(t,x);
      return;
    }
    job.busy=true;if(rollButton)rollButton.disabled=true;
    job.rolls++;
    const n=Math.floor(Math.random()*6)+1;
    tumbleDice(diceEl,n,()=>{
      const raw=job.position+n;
      const landed=landedPosition(raw,jobLast());
      const bounced=landed!==raw&&landed<jobLast();
      job.position=landed;
      updateJob();
      sproutDokudami();
      if($("turnStatus"))$("turnStatus").textContent=bounced?`${n}が出た！ ゴールを行き過ぎて ${raw-landed}マス戻った`:`${n}マス進んだ！`;
      if(after)after();
      finishJobSpace();
      job.busy=false;
      if(job.position<jobLast()&&rollButton)rollButton.disabled=false;
    });
  }
  if(rollButton)rollButton.addEventListener("click",()=>rollJobWith($("dice"),null));
  const spinButton=$("spinButton");
  if(spinButton)spinButton.addEventListener("click",()=>{
    spinButton.disabled=true;
    const wheel=$("rouletteWheel");wheel.classList.remove("spinning");void wheel.offsetWidth;wheel.classList.add("spinning");
    $("rouletteResult").textContent="運命を判定中……";
    setTimeout(()=>{
      const good=Math.random()<0.5;
      $("rouletteResult").className="roulette-result "+(good?"good":"bad");
      $("rouletteResult").textContent=good?(uraMode?"✨ スッキリした（気がする）！ 2マスすすむ":"✨ 悩みがスッキリ！ 2マスすすむ"):(uraMode?"💥 ストレス倍増！ 怪文書が届いて3マス戻る":"💥 ストレス倍増！ 3マス戻る");
      if(good){job.position=Math.min(jobLast(),job.position+2);}else{job.position=Math.max(0,job.position-3);}
      updateJob();
      if(job.position===jobLast()){goalJobEvent();}
      else{
        if(uraMode){setJobEvent(good?"相談してスッキリ…？":"相談してストレス倍増！",good?"気持ちが軽くなった（気がする）。2マスすすもう。ただし帰り際に講座の勧誘つき。":"『お母様に共有しました😊』の連絡つき。3マス戻ろう。");}
        else{setJobEvent(good?"相談してスッキリ！":"相談してストレス倍増！",good?"気持ちが軽くなった！ 2マスすすもう。":"おっと、ストレスが増えてしまった……3マス戻ろう。");}
        $("rollButton").disabled=false;
      }
      if($("turnStatus"))$("turnStatus").textContent=good?"相談イベント：ラッキー！":"相談イベント：ドクダミ注意報！";
      $("closeRoulette").textContent="×";
      spinButton.disabled=false;
    },900);
  });
  if($("closeRoulette"))$("closeRoulette").addEventListener("click",()=>{roulette.hidden=true;if(job.position<jobLast()&&rollButton)rollButton.disabled=false;endJobRoomTurn();refreshRoomGate();});
  if(roulette)roulette.addEventListener("click",(e)=>{if(e.target===roulette){roulette.hidden=true;if(job.position<jobLast()&&rollButton)rollButton.disabled=false;endJobRoomTurn();refreshRoomGate();}});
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
  const resetButton=$("resetButton");
  if(resetButton)resetButton.addEventListener("click",()=>{
    if(roomActive()){if($("turnStatus"))$("turnStatus").textContent="部屋モード中は最初からにはできないよ";return;}
    if(job.busy)return;
    job.position=0;job.skip=false;job.rolls=0;updateJob();
    const d=$("dice");if(d)d.style.transform=diceTransforms[0];
    if($("turnStatus"))$("turnStatus").textContent="スタート地点から出発！";
    const g=$("boardGarden");if(g){g.innerHTML="";seedDokudami();}
    if(missionModal)missionModal.hidden=true;
    if(uraMode){setJobEvent("スタート！（裏）","ここは現実のドクダミ畑。サイコロを振って進もう。");}
    else{setJobEvent("スタート！","サイコロを振って、ドクダミロードを進もう。");}
    if(rollButton)rollButton.disabled=false;
    if(roulette)roulette.hidden=true;
  });
  updateJob();

  const lifeButton=$("lifeRollButton");
  buildDice($("lifeDice"));
  buildDice($("lifeModalDice"));
  const lifeModal=$("lifeMissionModal");
  // モーダルの状態："info"（閉じるだけ）／"choice"（2択待ち）／"dice"（条件サイコロ待ち）
  // ／"again"（もう1回振れるマス。閉じても手番は終わらない）
  let lifeModalMode="info";
  function openLifeMission(title,text) {
    if(!lifeModal)return;
    if($("lifeMissionTitle"))$("lifeMissionTitle").textContent=title;
    if($("lifeMissionText"))$("lifeMissionText").textContent=text;
    lifeModal.hidden=false;
  }
  function setLifeActionsEmpty(){const box=$("lifeMissionActions");if(box)box.innerHTML="";}
  function showLifeClose(show){const b=$("closeLifeMission");if(b)b.style.display=show?"":"none";}
  function hideLifeModalDice(){const st=$("lifeModalDiceStage");if(st)st.hidden=true;}
  function setLifeEvent(title,text){
    if($("lifeEventTitle"))$("lifeEventTitle").textContent=title;
    if($("lifeEventText"))$("lifeEventText").textContent=text;
    if($("lifeMissionBarTitle"))$("lifeMissionBarTitle").textContent=title;
    if($("lifeMissionBarText"))$("lifeMissionBarText").textContent=text;
  }
  function closeLifeMissionModal() {
    // 選択・条件サイコロが未解決の間は閉じない（結果が確定してから手番を終える）
    if(lifeModalMode==="choice"||lifeModalMode==="dice")return;
    if(lifeModal)lifeModal.hidden=true;
    hideLifeModalDice();
    if(lifeModalMode==="again"){
      // 「もう1回振る」マスでは手番は終わらないので move は送らず、ボタンを戻すだけ
      lifeModalMode="info";
      if(lifeButton)lifeButton.disabled=life.position>=lifeLast();
      refreshRoomGate();
      return;
    }
    if(lifeButton)lifeButton.disabled=life.position>=lifeLast();
    endLifeRoomTurn();
    refreshRoomGate();
  }
  // v2盤面：止まったマスの効果を解決する（選択・条件サイコロはモーダルで続きを行う）
  function resolveLifeSpace() {
    const last=lifeLast();
    const space=lifeSpacesNow()[life.position];
    if(!space)return;
    if(life.position===last){
      const t="ゴール！自分らしい人生を楽しもう！";
      setLifeEvent(space.name,t);
      lifeModalMode="info";setLifeActionsEmpty();showLifeClose(true);
      openLifeMission(space.name,t);
      return;
    }
    const notes=[];
    if(space.fx)notes.push.apply(notes,applyLifeFx(space.fx));
    if(typeof space.move==="number"){
      // 移動先のマスの効果は連鎖しない（効果は止まったマス1回だけ）
      life.position=Math.max(0,landedPosition(life.position+space.move,last));
      notes.push(space.move>0?space.move+"マス進んだ！":(-space.move)+"マス戻った……");
      if(life.position===last)notes.push("ゴールにたどり着いた！");
    }
    if(space.rest){life.skip=true;notes.push("次のターンは1回休み");}
    let text=space.text;
    if(notes.length)text=text+"（"+notes.join("／")+"）";
    setLifeEvent(space.name,text);
    updateLife();
    if(space.choice){openLifeChoice(space);return;}
    if(space.dice){openLifeDiceEvent(space);return;}
    if(space.again){
      lifeModalMode="again";setLifeActionsEmpty();showLifeClose(true);
      openLifeMission(space.name,text+" もう1回サイコロを振れるよ！");
      return;
    }
    lifeModalMode="info";setLifeActionsEmpty();showLifeClose(true);
    openLifeMission(space.name,text);
  }
  function openLifeChoice(space) {
    lifeModalMode="choice";
    setLifeActionsEmpty();
    openLifeMission(space.name,space.text);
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
        updateLife();
        const t=(ch.result||"")+(notes.length?"（"+notes.join("／")+"）":"");
        setLifeEvent(space.name,t);
        if($("lifeMissionText"))$("lifeMissionText").textContent=t;
        setLifeActionsEmpty();
        showLifeClose(true);
        lifeModalMode="info";
      });
      box.appendChild(btn);
    });
  }
  function openLifeDiceEvent(space) {
    lifeModalMode="dice";
    setLifeActionsEmpty();
    openLifeMission(space.name,space.text);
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
        const win=n>=(space.dice.threshold||4);
        const notes=applyLifeFx(win?space.dice.winFx:space.dice.loseFx);
        updateLife();
        const t=(win?space.dice.winText:space.dice.loseText)+"（"+n+"が出た"+(notes.length?"／"+notes.join("／"):"")+"）";
        setLifeEvent(space.name,t);
        if($("lifeMissionText"))$("lifeMissionText").textContent=t;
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
    return lifeSpacesNow().map((s)=>[s.name,s.icon,s.text,(s.fx||s.choice||s.dice||typeof s.move==="number"||s.rest||s.again)?"fx":""]);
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
  }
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
  function updateLife(){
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
    updateLifeStatsPanel();
    updateLifeSizePanel();
    if(window.DokudamiSave)window.DokudamiSave.onUpdate("life",{position:life.position,rolls:life.rolls,skip:life.skip,stats:life.stats});
  }
  function rollLifeWith(diceEl, after) {
    if(roomLinkPending()){if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="部屋に接続中… 少し待ってから振ってね";return;}
    if(roomActive()&&!roomMyTurn()){if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="相手のターンだよ";return;}
    const last=lifeLast();
    if(life.busy||life.position>=last)return;
    if(life.skip){
      // 1回休み：サイコロは振らず手番だけ終える（手数は増えない）
      life.skip=false;
      if(after)after();
      const t="1回休み";
      const x="このターンはお休み。次のターンから再開！";
      setLifeEvent(t,x);
      if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="1回休みでやり過ごした";
      lifeModalMode="info";setLifeActionsEmpty();showLifeClose(true);hideLifeModalDice();
      openLifeMission(t,x);
      return;
    }
    life.busy=true;if(lifeButton)lifeButton.disabled=true;
    life.rolls++;
    const n=Math.floor(Math.random()*6)+1;
    tumbleDice(diceEl,n,()=>{
      const raw=life.position+n;
      const landed=landedPosition(raw,last);
      const bounced=landed!==raw&&landed<last;
      life.position=landed;
      updateLife();
      sproutDokudami();
      if($("lifeTurnStatus"))$("lifeTurnStatus").textContent=bounced?`${n}が出た！ ゴールを行き過ぎて ${raw-landed}マス戻った`:`${n}マス進んだ！`;
      life.busy=false;if(lifeButton)lifeButton.disabled=true;
      if(after)after();
      if(lifeBoardSize()===10){
        // 旧盤面は従来どおりのシンプルなイベント表示
        const s=lifeSpaces[life.position];
        const evText=life.position===last?"ゴール！自分らしい人生を楽しもう！":s[2]+"！";
        setLifeEvent(s[0],evText);
        lifeModalMode="info";setLifeActionsEmpty();showLifeClose(true);hideLifeModalDice();
        openLifeMission(s[0],evText);
        return;
      }
      resolveLifeSpace();
    });
  }
  if(lifeButton)lifeButton.addEventListener("click",()=>rollLifeWith($("lifeDice"),null));
  const lifeResetButton=$("lifeResetButton");
  if(lifeResetButton)lifeResetButton.addEventListener("click",()=>{
    if(roomActive()){if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="部屋モード中は最初からにはできないよ";return;}
    if(life.busy)return;
    life.position=0;life.rolls=0;life.skip=false;life.stats={g:LIFE_STATS0.g,happy:LIFE_STATS0.happy,skill:LIFE_STATS0.skill,luck:LIFE_STATS0.luck};updateLife();
    const d=$("lifeDice");if(d)d.style.transform=diceTransforms[0];
    if($("lifeEventTitle"))$("lifeEventTitle").textContent="新しい人生のスタート！";
    if($("lifeEventText"))$("lifeEventText").textContent="サイコロを振って、いろんなイベントに出会おう。";
    if($("lifeMissionBarTitle"))$("lifeMissionBarTitle").textContent="新しい人生のスタート！";
    if($("lifeMissionBarText"))$("lifeMissionBarText").textContent="サイコロを振って、いろんなイベントに出会おう。";
    if($("lifeTurnStatus"))$("lifeTurnStatus").textContent="人生は運しだい、のんびり行こう。";
    const g=$("boardGarden");if(g){g.innerHTML="";seedDokudami();}
    if(lifeModal)lifeModal.hidden=true;
    if(lifeButton)lifeButton.disabled=false;
  });
  // ソロプレイ用：盤面の長さ（40/60）の切替。localStorage に保存し、切替時は最初から。
  // 部屋モードでは部屋設定が優先されるため、このボタンは隠れる（updateLifeSizePanel）。
  document.querySelectorAll(".life-size-btn").forEach((btn)=>{
    btn.addEventListener("click",()=>{
      if(roomActive()||roomLinkPending())return;
      const size=Number(btn.getAttribute("data-size"))===60?60:40;
      try{localStorage.setItem("dokudamiLifeSize",String(size));}catch(e){}
      life.position=0;life.rolls=0;life.skip=false;life.stats={g:LIFE_STATS0.g,happy:LIFE_STATS0.happy,skill:LIFE_STATS0.skill,luck:LIFE_STATS0.luck};
      updateLife();
      setLifeEvent("新しい人生のスタート！","サイコロを振って、いろんなイベントに出会おう。");
      if($("lifeTurnStatus"))$("lifeTurnStatus").textContent=size+"マスの人生でスタート！";
    });
  });
  updateLife();
  // 招待リンクで接続できなかった場合の保険：8.5秒後に一度描き直してソロ盤面を出す
  if(hasRoomLink)setTimeout(()=>{ if(roomLinkPending()&&$("lifeTurnStatus"))$("lifeTurnStatus").textContent="部屋に入れたら盤面が切り替わるよ"; updateLife(); },8500);
  const diceModal=$("diceModal");
  function openDiceModal(){if(diceModal)diceModal.hidden=false;}
  function closeDiceModalFn(){if(diceModal)diceModal.hidden=true;}
  if($("diceFab"))$("diceFab").addEventListener("click",openDiceModal);
  if($("closeDiceModal"))$("closeDiceModal").addEventListener("click",closeDiceModalFn);
  if(diceModal)diceModal.addEventListener("click",(e)=>{if(e.target===diceModal)closeDiceModalFn();});
  if($("modalRollButton"))$("modalRollButton").addEventListener("click",()=>{
    if($("rollButton"))rollJobWith($("modalDice"),closeDiceModalFn);
    else if($("lifeRollButton"))rollLifeWith($("modalDice"),closeDiceModalFn);
  });
  // 保存済み状態の復元（save.js があれば）。復元完了まで save.js 側で保存を保留し、
  // 読み込んだ続きを 0 で上書きしない。
  if(window.DokudamiSave){
    const _mode=$("jobBoard")?"job":($("lifeBoard")?"life":null);
    if(_mode){
      // 部屋セッションがあるときは単独の続きからは始めない
      // （自分の位置は部屋の状態から applyRoomState が初回同期する）。
      const inRoom=window.DokudamiRoom&&window.DokudamiRoom.getSession&&window.DokudamiRoom.getSession(_mode);
      if(!inRoom&&!hasRoomLink){
        window.DokudamiSave.restore(_mode,(st)=>{
          if(_mode==="job"){job.position=Math.max(0,Math.min(jobLast(),st.position|0));job.skip=!!st.skip;updateJob();}
          else{life.position=Math.max(0,Math.min(lifeLast(),st.position|0));if(typeof st.rolls==="number")life.rolls=st.rolls;life.skip=!!st.skip;if(st.stats)life.stats=clampLifeStats(Object.assign({},LIFE_STATS0,st.stats));updateLife();}
        });
      }
    }
  }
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
