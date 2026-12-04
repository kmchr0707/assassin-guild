// 暗殺ギルド — カードデータ（テキストブックの記載に基づく）
window.DATA = (function () {
  // 暗殺者の特殊役職（役職カード山札）
  const ROLES = {
    sniper: {
      name: '狙撃手', art: 'sniper', floor: 5,
      cond: '痕跡5以上で公開可',
      text: '痕跡7以下の間、ボディガードを無視して富豪を直接暗殺できる。',
      canReveal: (a) => a.trace >= 5,
    },
    apothecary: {
      name: '薬師', art: 'apothecary', floor: 0,
      cond: 'いつでも公開可（痕跡5超で能力停止）',
      text: '暗殺した相手を毒にする（ラウンド終了時に1ダメージ×2ラウンド）。痕跡が5を超えている間は使えない。',
      canReveal: () => true,
    },
    twinblade: {
      name: '双剣', art: 'twinblade', floor: 10,
      cond: '痕跡10で公開可・永続',
      text: '暗殺がボディガード全員に命中する。',
      canReveal: (a) => a.trace >= 10,
    },
    bomber: {
      name: '爆弾魔', art: 'bomber', floor: 0,
      cond: '捕縛（死亡）時のみ・一度きり',
      text: '捕縛されたとき、富豪側に3ダメージを与える。（自動発動）',
      canReveal: () => false,
    },
    needler: {
      name: '針使い', art: 'needler', floor: 8,
      cond: '痕跡8以上で発動可・一度きり',
      text: 'このラウンド、ボディガード1体の能力を無効にし、富豪のアクションを−1する。',
      canReveal: (a) => a.trace >= 8,
    },
    blackdoc: {
      name: '闇医者', art: 'blackdoc', floor: 10,
      cond: '痕跡10で公開可・永続',
      text: '暗殺者陣営が受けるダメージを1ラウンドに1回、1減らす。',
      canReveal: (a) => a.trace >= 10,
    },
    hitman: {
      name: 'ヒットマン', art: 'hitman', floor: 7,
      cond: '痕跡7以上で公開可・条件付永続',
      text: 'ボディガード1体を標的に選ぶ。撃破するまでその標的しか攻撃できないが、ATKが3になる。撃破後ATKは1に戻る。',
      canReveal: (a) => a.trace >= 7,
    },
    ninja: {
      name: '忍者', art: 'ninja', floor: 5,
      cond: '痕跡5以上で公開可・永続',
      text: '自分以外の暗殺者が富豪側からダメージを受けた場合、次のラウンド自分の痕跡は上昇しない。',
      canReveal: (a) => a.trace >= 5,
    },
    revenger: {
      name: 'リベンジャー', art: 'revenger', floor: 8,
      cond: '痕跡8以上で公開可・永続',
      text: '暗殺で使える武器カードが＋1枚（2枚まで）になる。',
      canReveal: (a) => a.trace >= 8,
    },
    hacker: {
      name: 'ハッカー', art: 'hacker', floor: 7,
      cond: '痕跡7以上で公開可・永続',
      text: '毎ラウンド自分のターン開始時、捨て札からランダムに武器カードを1枚得る。（改善案ルール：山札から1枚引く）',
      canReveal: (a) => a.trace >= 7,
    },
    trapper: {
      name: '罠士', art: 'trapper', floor: 5,
      cond: '痕跡5以上かつ暗殺者陣営の誰かが被弾済み・一度きり',
      text: '公開後、富豪側が暗殺者陣営にダメージを与えた際に自動発動。ボディガード1体を1ラウンド行動不能にし、ボディガード1体に暗殺を仕掛ける（武器カード使用可）。',
      canReveal: (a, g) => a.trace >= 5 && g.assassinWasHit,
    },
  };

  // 武器調達カード（15枚）
  const WEAPONS = {
    combatKnife: { name: 'コンバットナイフ', count: 2, kind: 'attack', text: '暗殺時に使用：攻撃力＋1' },
    poisonFang: { name: '毒牙ナイフ', count: 2, kind: 'attack', text: '暗殺時に使用：攻撃力＋1、ラウンド終了時に追加で1ダメージ（毒）' },
    lurk: { name: '潜伏', count: 2, kind: 'util', text: '次の富豪ターン終了まで、自分への攻撃を無効にする。' },
    cleanse: { name: '洗浄', count: 2, kind: 'util', text: '痕跡ポイントを2減らす。' },
    tonic: { name: '強壮剤', count: 2, kind: 'util', text: 'このターン、アクションを＋1回行える。' },
    insider: { name: '内通者', count: 2, kind: 'util', text: '富豪アクション山札の一番上を公開し、捨て札にさせる。（改善案ルールでは1枚のみ）' },
    bandage: { name: '包帯', count: 2, kind: 'util', text: 'HPを1回復する。' },
    betrayal: { name: '調達屋の裏切り', count: 1, kind: 'trap', text: '引いた瞬間に公開：痕跡＋5。手札をすべて山札に戻してシャッフル。このカードも山札に戻す。' },
  };

  // 富豪アクションカード（15枚）
  const RICHCARDS = {
    spy: { name: 'スパイ雇用', count: 4, text: '暗殺者全員の痕跡ポイントを＋2。' },
    reinforce: { name: '強化ボディガード', count: 2, text: '次の暗殺者フェイズ終了まで、ボディガードへの攻撃を無効化。' },
    launder: { name: '資金洗浄', count: 2, text: '捨て札の富豪アクションカードを1枚再利用する。捨て札が無い場合、指定した暗殺者の痕跡＋3。' },
    manipulate: { name: '情報操作', count: 2, text: '次の暗殺者フェイズ、暗殺時に武器カードを使えなくする。' },
    noble: { name: '貴族の威光', count: 1, text: '次の暗殺者フェイズ、暗殺者のアクション1種類を禁止する。（改善案ルール：全員のアクション数−1）' },
    vacation: { name: 'バカンス', count: 2, text: 'ボディガード全員のHPを2回復。' },
    tax: { name: '税収', count: 2, text: '指定した暗殺者の武器カードを1枚（ランダム）捨てさせる。' },
  };

  // ボディガード
  const GUARDS = {
    bodyguard: { name: 'ボディガード', hp: 8, art: 'bodyguard', text: '特に能力はないが、どのボディガードよりもHPが多い。' },
    hawkeye: { name: '鷹の目', hp: 6, art: 'hawkeye', text: '2ラウンドに1度、富豪ターンに使用可。次の情報収集による痕跡ポイントを倍にする。' },
    cyborg: { name: 'サイボーグ', hp: 7, art: 'cyborg', text: '毒の攻撃を無効化する。' },
    soldier: { name: '軍人', hp: 6, art: 'soldier', text: '富豪陣営の報復ダメージを＋2する。' },
    twins: { name: '双子', hp: 5, art: 'twins', text: 'ボディガードがやられた際、一度だけ「双子の片割れ（HP3）」を呼び出す。' },
    butler: { name: '忠実な執事', hp: 6, art: 'butler', text: '撃破後もそのラウンドの間は場に残り、富豪を守り続ける。' },
    robot: { name: '未来型ロボット', hp: 6, art: 'robot', text: '撃破時、暗殺者全員に1ダメージ、痕跡ポイント全員＋2。' },
    mercenary: { name: '傭兵', hp: 7, art: 'mercenary', text: '受ける攻撃ダメージを−1する。' },
    survivor: { name: 'サバイバー', hp: 6, art: 'survivor', text: 'ラウンド終了時、富豪陣営のカード1枚のHPを1回復。' },
    gambler: { name: 'ギャンブラー', hp: 7, art: 'gambler', text: '2ラウンドに1回、指定した暗殺者の武器カードを山札に戻させ同じ枚数引き直させる。戻した枚数分その暗殺者の痕跡を上げる。' },
  };
  const TWIN_SUMMON = { name: '双子の片割れ', hp: 3, art: 'twinSummon', text: '双子が呼び出した相棒。能力なし。' };

  const BASE_ASSASSIN = { name: '暗殺者', art: 'assassin', hp: 5, atk: 1, text: '基本役職。条件を満たすとカードを裏返し特殊役職へ進化できる。進化後は痕跡を下げる効果が無効になる。' };
  const RICH = { name: '富豪', art: 'rich', hp: 5, text: 'ボディガードが全滅するまで直接攻撃されない（狙撃手を除く）。' };

  return { ROLES, WEAPONS, RICHCARDS, GUARDS, TWIN_SUMMON, BASE_ASSASSIN, RICH };
})();
