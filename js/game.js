// 暗殺ギルド — ゲームエンジン & UI
(function () {
  const { ROLES, WEAPONS, RICHCARDS, GUARDS, TWIN_SUMMON, BASE_ASSASSIN, RICH } = window.DATA;
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const GAMEOVER = Symbol('gameover');
  let uidSeq = 0;

  let G = null;

  // =====================================================================
  //  セットアップ
  // =====================================================================
  function newGame(cfg) {
    const players = cfg.players.map((p, i) => ({ pid: i, name: p.name, cpu: p.cpu, remote: p.remote || null }));
    const richPid = cfg.richSeat;
    const v = cfg.variant;
    const hpMul = v ? 1.5 : 1;
    G = {
      cfg,
      players,
      variant: v,
      hpMul,
      round: 1,
      phase: 'setup',
      activePid: null,
      viewer: null,
      over: null,
      log: [],
      fxQueue: [],
      speed: cfg.speed,
      rich: { pid: richPid, name: players[richPid].name, cpu: players[richPid].cpu, hp: RICH.hp, maxHp: RICH.hp, poison: [], actionsLeft: 0 },
      guards: [],
      fallen: [],
      assassins: players.filter((p) => p.pid !== richPid).map((p) => ({
        pid: p.pid, name: p.name, cpu: p.cpu, hp: BASE_ASSASSIN.hp, maxHp: BASE_ASSASSIN.hp, atk: 1, trace: 0,
        role: null, revealed: false, roleUsed: false, hand: [], alive: true, lurkRound: -1, hitmanTarget: null,
        ninjaRound: -1, actionsLeft: 0,
      })),
      wDeck: [], wDiscard: [], rDeck: [], rDiscard: [],
      fx: { reinforceRound: -1, manipulateRound: -1, nobleRound: -1, nobleForbid: null, needleRound: -1, needleGuard: null, blackdocRound: -1, twinsSummoned: false, hawkArmed: false },
      assassinWasHit: false,
      pending: null,
    };
    for (const [k, c] of Object.entries(WEAPONS)) {
      let n = c.count;
      if (k === 'insider' && v) n = 1;
      for (let i = 0; i < n; i++) G.wDeck.push(k);
    }
    for (const [k, c] of Object.entries(RICHCARDS)) for (let i = 0; i < c.count; i++) G.rDeck.push(k);
    shuffle(G.wDeck);
    shuffle(G.rDeck);
    const humans = players.filter((p) => !p.cpu);
    G.humanCount = humans.length;
    G.viewer = humans.length === 0 ? 'all' : humans.length === 1 ? humans[0].pid : null;
    if (cfg.online) {
      G.online = true;
      G.viewer = cfg.hostPid;
    }
  }

  const isHuman = (pid) => !G.players[pid].cpu;
  const canSee = (pid) => G.viewer === 'all' || G.viewer === pid;
  const nameOf = (pid) => G.players[pid].name;
  const aliveAssassins = () => G.assassins.filter((a) => a.alive);
  const livingGuards = () => G.guards.filter((g) => g.hp > 0 && !g.dying);
  const guardsBlocking = () => G.guards.length > 0;
  const guardByUid = (uid) => G.guards.find((g) => g.uid === uid);
  const roleOf = (a) => (a.role ? ROLES[a.role] : null);
  const hasRole = (a, key) => a.alive && a.revealed && a.role === key;

  function guardActive(key) {
    return G.guards.find((g) => g.key === key && g.hp > 0 && !g.dying && !isNulled(g)) || null;
  }
  function isNulled(g) {
    return (G.fx.needleRound === G.round && G.fx.needleGuard === g.uid) || g.stunUntil >= G.round;
  }
  function makeGuard(key, def) {
    const d = def || GUARDS[key];
    const hp = Math.ceil(d.hp * G.hpMul);
    return { uid: ++uidSeq, key, name: d.name, art: d.art, hp, maxHp: hp, dying: false, poison: [], stunUntil: -1, lastAbility: -9 };
  }

  // =====================================================================
  //  ログ & 演出
  // =====================================================================
  function log(html, cls = '') {
    G.log.push({ html, cls, round: G.round });
    if (G.log.length > 300) G.log.shift();
  }
  function fx(target, text, kind = 'dmg') {
    G.fxQueue.push({ target, text, kind });
  }
  function checkWin() {
    if (G.over) throw GAMEOVER;
    if (G.rich.hp <= 0) {
      G.over = { winner: 'assassin', reason: '富豪の暗殺に成功した！' };
    } else {
      const total = G.assassins.length;
      const captured = G.assassins.filter((a) => !a.alive).length;
      if (captured * 2 > total) G.over = { winner: 'rich', reason: `暗殺者の過半数（${captured}/${total}人）を捕縛した！` };
    }
    if (G.over) throw GAMEOVER;
  }

  // =====================================================================
  //  痕跡ポイント
  // =====================================================================
  function addTrace(a, n, why = '') {
    if (!a.alive || n <= 0) return;
    if (hasRole(a, 'ninja') && a.ninjaRound === G.round) {
      log(`🥷 ${esc(a.name)}は忍者の能力で痕跡の上昇を受けない${why ? `（${why}）` : ''}`, 'info');
      return;
    }
    const before = a.trace;
    a.trace = Math.min(10, a.trace + n);
    if (a.trace !== before) fx(`as-${a.pid}`, `痕跡+${a.trace - before}`, 'trace');
    if (a.trace === 10 && before < 10) log(`👁 ${esc(a.name)}の痕跡が10に到達！富豪の報復対象になった`, 'warn');
  }
  function traceFloor(a) {
    if (!a.revealed) return 0;
    return G.variant ? roleOf(a).floor : a.trace; // 進化後は下がらない（改善案：条件値が下限）
  }
  function canReduceTrace(a) {
    return a.trace > traceFloor(a);
  }
  function reduceTrace(a, n) {
    const floor = traceFloor(a);
    const before = a.trace;
    a.trace = Math.max(floor, a.trace - n);
    if (before !== a.trace) fx(`as-${a.pid}`, `痕跡−${before - a.trace}`, 'heal');
    return before - a.trace;
  }

  // =====================================================================
  //  山札
  // =====================================================================
  function drawWeaponRaw() {
    if (G.wDeck.length === 0) {
      if (G.wDiscard.length === 0) return null;
      G.wDeck = shuffle(G.wDiscard);
      G.wDiscard = [];
      log('武器調達の捨て札をシャッフルして山札にした', 'sys');
    }
    return G.wDeck.pop();
  }
  function drawWeapon(a, quiet = false) {
    const c = drawWeaponRaw();
    if (!c) {
      log(`${esc(a.name)}は武器を調達しようとしたが、山札が尽きている`, 'sys');
      return null;
    }
    if (c === 'betrayal') {
      log(`💥 <b>調達屋の裏切り！</b> ${esc(a.name)}の痕跡+5、手札がすべて山札へ戻された`, 'warn');
      G.wDeck.push(...a.hand, c);
      a.hand = [];
      shuffle(G.wDeck);
      addTrace(a, 5, '裏切り');
      toast(`調達屋の裏切り！ ${a.name} の痕跡+5`);
      return 'betrayal';
    }
    a.hand.push(c);
    if (!quiet) log(`${esc(a.name)}は武器カードを1枚調達した（手札${a.hand.length}枚）`);
    return c;
  }
  function drawRichCard() {
    if (G.rDeck.length === 0) {
      if (G.rDiscard.length === 0) return null;
      G.rDeck = shuffle(G.rDiscard);
      G.rDiscard = [];
      log('富豪アクションの捨て札をシャッフルして山札にした', 'sys');
    }
    return G.rDeck.pop();
  }

  // =====================================================================
  //  ダメージ処理
  // =====================================================================
  async function damageGuard(g, dmg, opts = {}) {
    if (!g || g.hp <= 0 || g.dying) return 0;
    if (G.fx.reinforceRound === G.round && G.phase === 'assassin' && !opts.ignoreReinforce) {
      log(`🛡 強化ボディガードの効果で${esc(g.name)}への攻撃は無効化された`, 'info');
      fx(`bg-${g.uid}`, '無効', 'block');
      return 0;
    }
    if (g.key === 'mercenary' && !isNulled(g)) dmg = Math.max(0, dmg - 1);
    g.hp = Math.max(0, g.hp - dmg);
    fx(`bg-${g.uid}`, `−${dmg}`, 'dmg');
    if (opts.poison && g.hp > 0) {
      if (g.key === 'cyborg' && !isNulled(g)) log(`🤖 サイボーグは毒を無効化した`, 'info');
      else g.poison.push({ rounds: opts.poison });
    }
    if (g.hp <= 0) await guardDefeated(g, opts.by);
    return dmg;
  }

  async function damageRich(dmg, opts = {}) {
    G.rich.hp = Math.max(0, G.rich.hp - dmg);
    fx('rich', `−${dmg}`, 'dmg');
    if (opts.poison && G.rich.hp > 0) G.rich.poison.push({ rounds: opts.poison });
    checkWin();
  }

  async function guardDefeated(g, by) {
    if (g.key === 'butler' && !g.dying) {
      g.dying = true;
      log(`🫖 ${esc(g.name)}は倒れたが、このラウンドの間は場に残り富豪を守る`, 'info');
    } else {
      G.guards = G.guards.filter((x) => x !== g);
      G.fallen.push(g);
      log(`⚔ ボディガード「${esc(g.name)}」を撃破！`, 'good');
    }
    for (const a of G.assassins) {
      if (a.hitmanTarget === g.uid) {
        a.hitmanTarget = null;
        a.atk = 1;
        log(`🎯 ${esc(a.name)}（ヒットマン）は標的を仕留めた。ATKが1に戻り、他の標的を選べるようになった`, 'info');
      }
    }
    if (g.key === 'robot') {
      log(`🤖💥 未来型ロボットが爆発！暗殺者全員に1ダメージ、痕跡+2`, 'warn');
      for (const a of aliveAssassins()) addTrace(a, 2, 'ロボット');
      for (const a of aliveAssassins()) await damageAssassin(a, 1, { kind: 'blast' });
    }
    const twins = G.guards.find((x) => x.key === 'twins' && x.hp > 0 && !x.dying);
    if (twins && !G.fx.twinsSummoned) {
      G.fx.twinsSummoned = true;
      const t = makeGuard('twinSummon', TWIN_SUMMON);
      G.guards.push(t);
      log(`👬 双子が片割れ（HP${t.hp}）を呼び出した！`, 'warn');
      fx(`bg-${t.uid}`, '参上', 'heal');
    }
    render();
  }

  async function damageAssassin(a, dmg, opts = {}) {
    if (!a.alive) return 0;
    if (opts.kind === 'attack' && a.lurkRound === G.round) {
      log(`🌫 ${esc(a.name)}は潜伏中！攻撃は無効化された`, 'info');
      fx(`as-${a.pid}`, '回避', 'block');
      return 0;
    }
    const doc = G.assassins.find((x) => hasRole(x, 'blackdoc'));
    if (doc && dmg > 0 && G.fx.blackdocRound !== G.round) {
      G.fx.blackdocRound = G.round;
      dmg -= 1;
      log(`🩺 闇医者（${esc(doc.name)}）の処置でダメージを1軽減`, 'info');
    }
    if (dmg <= 0) return 0;
    a.hp = Math.max(0, a.hp - dmg);
    fx(`as-${a.pid}`, `−${dmg}`, 'dmg');
    log(`${esc(a.name)}は${dmg}ダメージを受けた（HP ${a.hp}/${a.maxHp}）`, 'bad');
    G.assassinWasHit = true;
    for (const n of G.assassins) if (n !== a && hasRole(n, 'ninja')) n.ninjaRound = G.round + 1;
    if (a.hp <= 0) await captureAssassin(a);
    await trapperTrigger();
    checkWin();
    return dmg;
  }

  async function captureAssassin(a) {
    a.alive = false;
    G.wDiscard.push(...a.hand);
    a.hand = [];
    log(`⛓ ${esc(a.name)}は捕縛された！`, 'bad');
    if (a.role === 'bomber' && !a.roleUsed) {
      a.revealed = true;
      a.roleUsed = true;
      toast(`爆弾魔 ${a.name} が最期に自爆！`);
      const gs = livingGuards();
      if (G.guards.length === 0) {
        log(`💣 爆弾魔の自爆！富豪に3ダメージ`, 'good');
        await damageRich(3);
      } else if (gs.length) {
        const t = gs.slice().sort((x, y) => x.hp - y.hp)[0];
        log(`💣 爆弾魔の自爆！${esc(t.name)}に3ダメージ`, 'good');
        await damageGuard(t, 3, { ignoreReinforce: false });
      }
    }
    render();
  }

  async function trapperTrigger() {
    const t = G.assassins.find((x) => x.alive && x.revealed && x.role === 'trapper' && !x.roleUsed);
    if (!t || G.phase !== 'rich') return;
    t.roleUsed = true;
    const gs = livingGuards();
    if (!gs.length) return;
    toast(`罠士 ${t.name} の罠が発動！`);
    const stun = gs.slice().sort((x, y) => guardPriority(y) - guardPriority(x))[0];
    stun.stunUntil = G.round + 1;
    log(`🪤 罠士（${esc(t.name)}）の罠が作動！${esc(stun.name)}は1ラウンド行動不能`, 'good');
    const target = gs.slice().sort((x, y) => x.hp - y.hp)[0];
    const cards = pickAttackCardsAI(t, target, true);
    await performAttack(t, { kind: 'guard', uid: target.uid }, cards, { free: true });
  }

  // =====================================================================
  //  暗殺（攻撃）
  // =====================================================================
  function attackTargets(a) {
    const out = [];
    const gs = livingGuards();
    if (hasRole(a, 'twinblade') && gs.length) {
      out.push({ kind: 'allGuards' });
    } else if (a.hitmanTarget && guardByUid(a.hitmanTarget)) {
      out.push({ kind: 'guard', uid: a.hitmanTarget });
    } else {
      for (const g of gs) out.push({ kind: 'guard', uid: g.uid });
    }
    if (!guardsBlocking()) out.push({ kind: 'rich' });
    else if (hasRole(a, 'sniper') && a.trace <= 7) out.push({ kind: 'rich', snipe: true });
    return out;
  }
  function maxAttackCards(a) {
    if (G.fx.manipulateRound === G.round) return 0;
    return hasRole(a, 'revenger') ? 2 : 1;
  }
  function attackDamage(a, target, cards) {
    let dmg = a.atk;
    if (a.hitmanTarget && target.kind === 'guard' && target.uid === a.hitmanTarget) dmg = 3;
    dmg += cards.length;
    return dmg;
  }

  async function performAttack(a, target, cards, opts = {}) {
    for (const c of cards) {
      const i = a.hand.indexOf(c);
      if (i >= 0) a.hand.splice(i, 1);
      G.wDiscard.push(c);
    }
    const dmg = attackDamage(a, target, cards);
    let poison = 0;
    if (cards.includes('poisonFang')) poison = Math.max(poison, 1);
    if (hasRole(a, 'apothecary') && a.trace <= 5) poison = Math.max(poison, 2);
    const cardTxt = cards.length ? `（${cards.map((c) => WEAPONS[c].name).join('・')}使用）` : '';
    if (target.kind === 'rich') {
      log(`🗡 ${esc(a.name)}が富豪を${target.snipe ? '狙撃' : '暗殺'}！${cardTxt} ${dmg}ダメージ`, 'good');
      if (!opts.free) addTrace(a, 1, '暗殺');
      render();
      await damageRich(dmg, { poison });
    } else if (target.kind === 'allGuards') {
      log(`⚔ ${esc(a.name)}の双剣がボディガード全員を斬りつける！${cardTxt} 各${dmg}ダメージ`, 'good');
      if (!opts.free) addTrace(a, 1, '暗殺');
      for (const g of livingGuards()) await damageGuard(g, dmg, { poison, by: a });
    } else {
      const g = guardByUid(target.uid);
      log(`🗡 ${esc(a.name)}が${esc(g.name)}を襲撃！${cardTxt} ${dmg}ダメージ`, 'good');
      if (!opts.free) addTrace(a, 1, '暗殺');
      await damageGuard(g, dmg, { poison, by: a });
    }
    if (poison) log(`☠ 毒を付与（ラウンド終了時1ダメージ×${poison}ラウンド）`, 'info');
    render();
  }

  // =====================================================================
  //  暗殺者のアクション
  // =====================================================================
  function assassinOptions(a) {
    const forbid = G.fx.nobleRound === G.round ? G.fx.nobleForbid : null;
    const r = roleOf(a);
    return {
      attack: attackTargets(a).length > 0 && forbid !== 'attack',
      draw: forbid !== 'draw',
      conceal: a.hand.length > 0 && canReduceTrace(a) && forbid !== 'conceal',
      reveal: !a.revealed && r && r.canReveal(a, G),
      needle: a.revealed && a.role === 'needler' && !a.roleUsed && livingGuards().length > 0,
      forbid,
    };
  }

  async function doAssassinChoice(a, ch) {
    switch (ch.t) {
      case 'attack': {
        let target = ch.target, cards = ch.cards;
        if (!target) {
          const ts = attackTargets(a);
          target = await choose({
            title: '暗殺の標的を選択',
            options: ts.map((t) => ({ value: t, ...targetOption(a, t) })),
            cancel: true,
          });
          if (!target) return;
        }
        if (!cards) {
          const max = maxAttackCards(a);
          const atkCards = a.hand.filter((c) => WEAPONS[c].kind === 'attack');
          cards = [];
          if (max > 0 && atkCards.length) {
            const picked = await chooseMulti({
              title: `武器カードを併用（最大${max}枚）`,
              desc: '使わない場合はそのまま「決定」',
              options: a.hand.map((c, i) => ({ value: i, card: c, disabled: WEAPONS[c].kind !== 'attack' })),
              max,
            });
            if (picked === null) return;
            cards = picked.map((i) => a.hand[i]);
          } else if (G.fx.manipulateRound === G.round && atkCards.length) {
            toast('情報操作により、暗殺時に武器カードは使えない');
          }
        }
        a.actionsLeft--;
        await performAttack(a, target, cards);
        return;
      }
      case 'draw':
        a.actionsLeft--;
        drawWeapon(a);
        return;
      case 'conceal': {
        let idxs = ch.idxs;
        if (!idxs) {
          idxs = await chooseMulti({
            title: '隠蔽：山札に戻す武器カードを選択',
            desc: `戻した枚数だけ痕跡が下がる（現在 ${a.trace}${a.revealed && G.variant ? `、下限 ${traceFloor(a)}` : ''}）`,
            options: a.hand.map((c, i) => ({ value: i, card: c })),
            max: a.hand.length,
            min: 1,
          });
          if (!idxs || !idxs.length) return;
        }
        const cards = idxs.map((i) => a.hand[i]);
        a.hand = a.hand.filter((_, i) => !idxs.includes(i));
        G.wDeck.push(...cards);
        shuffle(G.wDeck);
        const d = reduceTrace(a, cards.length);
        a.actionsLeft--;
        log(`🧹 ${esc(a.name)}は武器カード${cards.length}枚を山札に戻して痕跡を隠蔽（痕跡−${d}）`);
        return;
      }
      case 'reveal':
        await revealRole(a, ch);
        return;
      case 'needle':
        await useNeedle(a, ch.uid);
        return;
      case 'use':
        await useUtility(a, ch.idx);
        return;
      case 'cpu':
        await doAssassinChoice(a, await cpuAssassinStep(a));
        return;
    }
  }

  function targetOption(a, t) {
    if (t.kind === 'rich') {
      return { label: `富豪 ${t.snipe ? '（狙撃）' : ''}`, art: 'rich', note: `HP ${G.rich.hp} / 与ダメ ${a.atk}+武器` };
    }
    if (t.kind === 'allGuards') return { label: 'ボディガード全員（双剣）', art: 'twinblade', note: `${livingGuards().length}体に同時攻撃` };
    const g = guardByUid(t.uid);
    return { label: g.name, art: g.art, note: `HP ${g.hp}/${g.maxHp}${a.hitmanTarget === g.uid ? '・ヒットマン標的(ATK3)' : ''}` };
  }

  async function revealRole(a, ch = {}) {
    const r = roleOf(a);
    a.revealed = true;
    toast(`${a.name} の正体は「${r.name}」！`);
    log(`🎭 ${esc(a.name)}が役職カードを公開！正体は<b>「${r.name}」</b>`, 'warn');
    fx(`as-${a.pid}`, r.name, 'reveal');
    if (a.role === 'hitman') {
      const gs = livingGuards();
      if (gs.length) {
        let uid = ch.uid;
        if (!uid) {
          uid = await choose({ title: 'ヒットマン：標的のボディガードを選ぶ', options: gs.map((g) => ({ value: g.uid, label: g.name, art: g.art, note: `HP ${g.hp}/${g.maxHp}` })) });
        }
        a.hitmanTarget = uid;
        log(`🎯 ヒットマンの標的は「${esc(guardByUid(uid).name)}」。撃破までATK3`, 'info');
      }
    }
    if (a.role === 'needler') await useNeedle(a, ch.uid);
    render();
  }

  async function useNeedle(a, uid) {
    const gs = livingGuards();
    if (!gs.length || a.roleUsed) return;
    if (!uid) uid = await choose({ title: '針使い：能力を封じるボディガードを選ぶ', options: gs.map((g) => ({ value: g.uid, label: g.name, art: g.art, note: GUARDS[g.key] ? GUARDS[g.key].text : '' })) });
    if (!uid) return;
    a.roleUsed = true;
    G.fx.needleRound = G.round;
    G.fx.needleGuard = uid;
    log(`🪡 針使いが${esc(guardByUid(uid).name)}の能力を封じた！このラウンド富豪のアクション−1`, 'good');
    render();
  }

  async function useUtility(a, idx) {
    const c = a.hand[idx];
    const w = WEAPONS[c];
    if (!w || w.kind !== 'util') return;
    if (c === 'cleanse' && !canReduceTrace(a)) {
      toast('進化後は痕跡を下げられない');
      return;
    }
    a.hand.splice(idx, 1);
    G.wDiscard.push(c);
    switch (c) {
      case 'lurk':
        a.lurkRound = G.round;
        log(`🌫 ${esc(a.name)}は「潜伏」を使った。次の富豪ターン終了まで攻撃を受けない`, 'info');
        break;
      case 'cleanse': {
        const d = reduceTrace(a, 2);
        log(`💧 ${esc(a.name)}は「洗浄」で痕跡を${d}減らした`, 'info');
        break;
      }
      case 'tonic':
        a.actionsLeft++;
        log(`🧪 ${esc(a.name)}は「強壮剤」を飲んだ。アクション＋1`, 'info');
        fx(`as-${a.pid}`, '行動+1', 'heal');
        break;
      case 'insider': {
        const rc = drawRichCard();
        if (rc) {
          G.rDiscard.push(rc);
          log(`✉ ${esc(a.name)}の「内通者」が富豪の手を暴いた：「${RICHCARDS[rc].name}」を捨てさせた`, 'good');
          toast(`内通者：「${RICHCARDS[rc].name}」を捨てさせた`);
        } else log('内通者を使ったが、富豪アクション山札は空だった', 'sys');
        break;
      }
      case 'bandage':
        if (a.hp < a.maxHp) {
          a.hp++;
          fx(`as-${a.pid}`, '+1', 'heal');
        }
        log(`🩹 ${esc(a.name)}は「包帯」でHPを回復（HP ${a.hp}）`, 'info');
        break;
    }
    render();
  }

  // =====================================================================
  //  富豪のアクション
  // =====================================================================
  function retaliationCount() {
    let n = livingGuards().filter((g) => !isNulled(g)).length;
    if (n === 0 && G.variant) n = 1;
    return n;
  }
  function retaliationDamage() {
    return 1 + (guardActive('soldier') ? 2 : 0);
  }
  const targetsForRetaliation = () => aliveAssassins().filter((a) => a.trace >= 10);

  function abilityReady(key) {
    const g = guardActive(key);
    return g && g.lastAbility <= G.round - 2 ? g : null;
  }

  function richOptions() {
    return {
      intel: aliveAssassins().some((a) => a.trace < 10),
      deal: G.rDeck.length + G.rDiscard.length > 0,
      retaliate: targetsForRetaliation().length > 0 && retaliationCount() > 0,
      hawk: !!abilityReady('hawkeye') && !G.fx.hawkArmed,
      gambler: !!abilityReady('gambler') && aliveAssassins().some((a) => a.hand.length > 0),
    };
  }

  async function doRichChoice(ch) {
    const R = G.rich;
    switch (ch.t) {
      case 'intel': {
        let pid = ch.pid;
        if (pid == null) {
          pid = await choose({
            title: '情報収集：調べる暗殺者を選択',
            desc: G.fx.hawkArmed ? '鷹の目が構えている：痕跡+6' : '痕跡+3',
            options: aliveAssassins().map((a) => ({ value: a.pid, label: a.name, art: a.revealed ? roleOf(a).art : 'assassin', note: `痕跡 ${a.trace}/10`, disabled: a.trace >= 10 })),
            cancel: true,
          });
          if (pid == null) return;
        }
        const a = G.assassins.find((x) => x.pid === pid);
        let n = 3;
        if (G.fx.hawkArmed) {
          n *= 2;
          G.fx.hawkArmed = false;
          log('🦅 鷹の目の効果で情報収集が倍に！', 'info');
        }
        R.actionsLeft--;
        log(`🔍 富豪は情報収集で${esc(a.name)}の足取りを追った（痕跡+${n}）`, 'warn');
        addTrace(a, n, '情報収集');
        return;
      }
      case 'deal': {
        const c = drawRichCard();
        R.actionsLeft--;
        if (!c) return;
        await resolveRichCard(c, ch);
        return;
      }
      case 'retaliate': {
        const n = retaliationCount();
        const dmg = retaliationDamage();
        R.actionsLeft--;
        log(`⚔ 富豪の報復！ボディガードが${n}回攻撃する（1撃${dmg}ダメージ）`, 'warn');
        for (let i = 0; i < n; i++) {
          const ts = targetsForRetaliation();
          if (!ts.length) break;
          let pid;
          if (ch.plan) pid = ch.plan(ts);
          else pid = await choose({ title: `報復 ${i + 1}/${n}撃目：攻撃する暗殺者`, options: ts.map((a) => ({ value: a.pid, label: a.name, art: a.revealed ? roleOf(a).art : 'assassin', note: `HP ${a.hp}${a.lurkRound === G.round ? '・潜伏中' : ''}` })) });
          const a = G.assassins.find((x) => x.pid === pid);
          await damageAssassin(a, dmg, { kind: 'attack' });
          render();
          if (G.rich.cpu) await sleep(G.speed / 2);
        }
        return;
      }
      case 'hawk': {
        const g = abilityReady('hawkeye');
        g.lastAbility = G.round;
        G.fx.hawkArmed = true;
        log('🦅 鷹の目が見張りについた（次の情報収集が倍）', 'info');
        fx(`bg-${g.uid}`, '発動', 'reveal');
        return;
      }
      case 'cpu':
        await doRichChoice(await cpuRichStep());
        return;
      case 'gambler': {
        const g = abilityReady('gambler');
        let pid = ch.pid;
        if (pid == null) {
          pid = await choose({
            title: 'ギャンブラー：武器を引き直させる暗殺者',
            options: aliveAssassins().map((a) => ({ value: a.pid, label: a.name, art: 'gambler', note: `手札${a.hand.length}枚 → 痕跡+${a.hand.length}`, disabled: a.hand.length === 0 })),
            cancel: true,
          });
          if (pid == null) return;
        }
        g.lastAbility = G.round;
        const a = G.assassins.find((x) => x.pid === pid);
        const n = a.hand.length;
        G.wDeck.push(...a.hand);
        a.hand = [];
        shuffle(G.wDeck);
        log(`🎲 ギャンブラーの賭け！${esc(a.name)}は武器カード${n}枚を引き直し、痕跡+${n}`, 'warn');
        for (let i = 0; i < n; i++) if (drawWeapon(a, true) === 'betrayal') break;
        addTrace(a, n, 'ギャンブラー');
        fx(`bg-${g.uid}`, '発動', 'reveal');
        return;
      }
    }
  }

  async function resolveRichCard(c, ch = {}) {
    const name = RICHCARDS[c].name;
    log(`🃏 闇取引：「<b>${name}</b>」`, 'warn');
    await showCardFlash(c);
    let discard = true;
    switch (c) {
      case 'spy':
        for (const a of aliveAssassins()) addTrace(a, 2, 'スパイ');
        log('🕵 スパイが街に放たれた。暗殺者全員の痕跡+2', 'warn');
        break;
      case 'reinforce':
        G.fx.reinforceRound = G.round + 1;
        log('🛡 次の暗殺者フェイズ、ボディガードへの攻撃は無効', 'warn');
        break;
      case 'manipulate':
        G.fx.manipulateRound = G.round + 1;
        log('📜 次の暗殺者フェイズ、暗殺時に武器カードを使えない', 'warn');
        break;
      case 'noble': {
        G.fx.nobleRound = G.round + 1;
        if (G.variant) {
          G.fx.nobleForbid = null;
          log('👑 貴族の威光！次の暗殺者フェイズ、暗殺者全員のアクション数−1', 'warn');
        } else {
          let f = ch.forbid;
          if (!f) {
            f = G.rich.cpu ? 'attack' : await choose({
              title: '貴族の威光：次の暗殺者フェイズで禁止するアクション',
              options: [
                { value: 'attack', label: '暗殺', icon: '🗡' },
                { value: 'draw', label: '武器調達', icon: '🃏' },
                { value: 'conceal', label: '隠蔽', icon: '🧹' },
              ],
            });
          }
          G.fx.nobleForbid = f;
          log(`👑 貴族の威光！次の暗殺者フェイズ「${{ attack: '暗殺', draw: '武器調達', conceal: '隠蔽' }[f]}」が禁止`, 'warn');
        }
        break;
      }
      case 'vacation':
        for (const g of G.guards) if (!g.dying && g.hp > 0) {
          const before = g.hp;
          g.hp = Math.min(g.maxHp, g.hp + 2);
          if (g.hp > before) fx(`bg-${g.uid}`, `+${g.hp - before}`, 'heal');
        }
        log('🏖 バカンスでボディガード全員がHP2回復', 'info');
        break;
      case 'tax': {
        const cand = aliveAssassins().filter((a) => a.hand.length > 0);
        if (!cand.length) {
          log('💰 税収：取り立てる相手がいなかった', 'sys');
          break;
        }
        let pid = ch.pid;
        if (pid == null) {
          pid = G.rich.cpu
            ? cand.sort((x, y) => y.hand.length - x.hand.length)[0].pid
            : await choose({ title: '税収：武器カードを捨てさせる暗殺者', options: cand.map((a) => ({ value: a.pid, label: a.name, art: 'tax', note: `手札${a.hand.length}枚` })) });
        }
        const a = G.assassins.find((x) => x.pid === pid);
        const i = Math.floor(Math.random() * a.hand.length);
        const lost = a.hand.splice(i, 1)[0];
        G.wDiscard.push(lost);
        log(`💰 税収！${esc(a.name)}は「${WEAPONS[lost].name}」を没収された`, 'warn');
        break;
      }
      case 'launder': {
        const pool = G.rDiscard.filter((x) => x !== 'launder');
        if (pool.length) {
          let pick = ch.reuse;
          if (!pick) {
            const uniq = [...new Set(pool)];
            pick = G.rich.cpu
              ? (['spy', 'reinforce', 'noble', 'manipulate', 'vacation', 'tax'].find((k) => uniq.includes(k)) || uniq[0])
              : await choose({ title: '資金洗浄：再利用する富豪アクションカード', options: uniq.map((k) => ({ value: k, label: RICHCARDS[k].name, richCard: k, note: RICHCARDS[k].text })) });
          }
          G.rDiscard.splice(G.rDiscard.indexOf(pick), 1);
          G.rDiscard.push('launder');
          discard = false;
          log(`💸 資金洗浄で「${RICHCARDS[pick].name}」を回収して再使用`, 'warn');
          await resolveRichCard(pick, {});
        } else {
          const cand = aliveAssassins();
          let pid = ch.pid;
          if (pid == null) {
            pid = G.rich.cpu
              ? cand.filter((a) => a.trace < 10).sort((x, y) => y.trace - x.trace)[0]?.pid ?? cand[0].pid
              : await choose({ title: '資金洗浄：痕跡+3する暗殺者を指定', options: cand.map((a) => ({ value: a.pid, label: a.name, art: 'launder', note: `痕跡 ${a.trace}` })) });
          }
          const a = G.assassins.find((x) => x.pid === pid);
          log(`💸 捨て札が無いため、${esc(a.name)}の痕跡+3`, 'warn');
          addTrace(a, 3, '資金洗浄');
        }
        break;
      }
    }
    if (discard) G.rDiscard.push(c);
    render();
  }

  // =====================================================================
  //  ラウンド進行
  // =====================================================================
  async function runGame() {
    try {
      await setupPhase();
      while (true) {
        await assassinPhase();
        await richPhase();
        await endRound();
      }
    } catch (e) {
      if (e !== GAMEOVER) {
        console.error(e);
        toast('エラーが発生しました: ' + e.message);
        return;
      }
      G.phase = 'over';
      G.viewer = 'all';
      render();
      showGameOver();
    }
  }

  async function focusPlayer(pid) {
    G.activePid = pid;
    if (G.online || G.humanCount <= 1) {
      render();
      return;
    }
    if (!isHuman(pid)) {
      G.viewer = null;
      render();
      return;
    }
    if (G.viewer !== pid) {
      G.viewer = null;
      render();
      await passScreen(pid);
      G.viewer = pid;
    }
    render();
  }

  async function setupPhase() {
    G.phase = 'setup';
    log('━━ 暗殺ギルド 開幕 ━━', 'sys');
    // 役職：各暗殺者が役職山札から2枚引き1枚選ぶ
    const roleDeck = shuffle(Object.keys(ROLES));
    for (const a of G.assassins) {
      const opts = [roleDeck.pop(), roleDeck.pop()];
      await focusPlayer(a.pid);
      if (a.cpu) {
        const pref = ['revenger', 'hitman', 'sniper', 'twinblade', 'blackdoc', 'ninja', 'apothecary', 'bomber', 'hacker', 'trapper', 'needler'];
        a.role = opts.sort((x, y) => pref.indexOf(x) - pref.indexOf(y))[0];
      } else {
        a.role = await choose({
          title: `${a.name}：秘密の役職を選ぶ`,
          desc: '役職カードを2枚引いた。1枚を選んで伏せておこう（他のプレイヤーには秘密）',
          options: opts.map((k) => ({ value: k, label: ROLES[k].name, art: ROLES[k].art, note: `【条件】${ROLES[k].cond}<br>${ROLES[k].text}`, big: true })),
          wide: true,
        });
      }
      // 武器：3枚引いて2枚選ぶ
      const drawn = [];
      while (drawn.length < 3) {
        const c = drawWeaponRaw();
        if (c === 'betrayal') {
          G.wDeck.unshift(c);
          continue;
        }
        drawn.push(c);
      }
      let keep;
      if (a.cpu) {
        const pref = ['combatKnife', 'poisonFang', 'tonic', 'lurk', 'cleanse', 'bandage', 'insider'];
        keep = drawn.map((c, i) => i).sort((x, y) => pref.indexOf(drawn[x]) - pref.indexOf(drawn[y])).slice(0, 2);
      } else {
        keep = await chooseMulti({ title: `${a.name}：武器カードを3枚引いた。2枚選ぶ`, options: drawn.map((c, i) => ({ value: i, card: c })), max: 2, min: 2, noCancel: true });
      }
      drawn.forEach((c, i) => (keep.includes(i) ? a.hand.push(c) : G.wDeck.unshift(c)));
      shuffle(G.wDeck);
      log(`${esc(a.name)}は役職を選び、武器カード2枚を手にした`);
    }
    // 富豪：ボディガードを雇う
    const nA = G.assassins.length;
    let hire = G.players.length >= 5 ? 3 : 2;
    let draw = G.players.length >= 5 ? 5 : 4;
    if (G.variant) {
      hire = nA;
      draw = nA + 2;
    }
    const gDeck = shuffle(Object.keys(GUARDS));
    const cands = gDeck.slice(0, draw);
    await focusPlayer(G.rich.pid);
    let picks;
    if (G.rich.cpu) {
      picks = cands.slice().sort((x, y) => guardPrefIdx(x) - guardPrefIdx(y)).slice(0, hire);
    } else {
      picks = (await chooseMulti({
        title: `${G.rich.name}（富豪）：ボディガードを${hire}人雇う`,
        desc: `候補${draw}人から${hire}人を選ぶ`,
        options: cands.map((k) => ({ value: k, label: GUARDS[k].name, art: GUARDS[k].art, note: `HP ${Math.ceil(GUARDS[k].hp * G.hpMul)}<br>${GUARDS[k].text}` })),
        max: hire, min: hire, noCancel: true, wide: true,
      }));
    }
    for (const k of picks) G.guards.push(makeGuard(k));
    log(`💰 富豪は ${picks.map((k) => GUARDS[k].name).join('・')} を雇った`, 'warn');
    render();
  }

  function guardPrefIdx(k) {
    return ['soldier', 'bodyguard', 'mercenary', 'hawkeye', 'robot', 'survivor', 'butler', 'cyborg', 'twins', 'gambler'].indexOf(k);
  }
  function guardPriority(g) {
    return { soldier: 9, hawkeye: 8, gambler: 7, survivor: 6, mercenary: 5, twins: 5, cyborg: 4, butler: 3, robot: 2, bodyguard: 1 }[g.key] || 0;
  }

  async function assassinPhase() {
    G.phase = 'assassin';
    banner(`第${G.round}ラウンド　暗殺者フェイズ`);
    log(`━━ 第${G.round}ラウンド：暗殺者フェイズ ━━`, 'sys');
    for (const a of G.assassins) {
      if (!a.alive) continue;
      await assassinTurn(a);
    }
  }

  async function assassinTurn(a) {
    await focusPlayer(a.pid);
    log(`▶ ${esc(a.name)}のターン`, 'turn');
    if (hasRole(a, 'hacker')) {
      let c = null;
      if (G.variant) {
        c = drawWeapon(a, true);
        if (c && c !== 'betrayal') log(`💻 ハッカーが山札から武器カードを1枚入手`, 'info');
      } else if (G.wDiscard.length) {
        const i = Math.floor(Math.random() * G.wDiscard.length);
        c = G.wDiscard.splice(i, 1)[0];
        a.hand.push(c);
        log(`💻 ハッカーが捨て札から武器カードを1枚入手`, 'info');
      }
    }
    a.actionsLeft = 2;
    if (G.variant && G.fx.nobleRound === G.round) a.actionsLeft = 1;
    while (a.actionsLeft > 0 && a.alive) {
      render();
      const ch = a.cpu ? await cpuAssassinStep(a) : await waitHuman();
      await doAssassinChoice(a, ch);
      render();
      if (a.cpu) await sleep(G.speed);
    }
    render();
  }

  async function richPhase() {
    G.phase = 'rich';
    const R = G.rich;
    banner(`第${G.round}ラウンド　富豪フェイズ`);
    log(`━━ 第${G.round}ラウンド：富豪フェイズ ━━`, 'sys');
    await focusPlayer(R.pid);
    R.actionsLeft = G.players.length >= 5 ? 3 : 2;
    if (G.fx.needleRound === G.round) R.actionsLeft -= 1;
    while (R.actionsLeft > 0) {
      render();
      const ch = R.cpu ? await cpuRichStep() : await waitHuman();
      await doRichChoice(ch);
      render();
      if (R.cpu) await sleep(G.speed);
    }
    G.fx.hawkArmed = false;
  }

  async function endRound() {
    G.phase = 'end';
    // 毒
    for (const g of G.guards.slice()) {
      if (g.poison.length && g.hp > 0 && !g.dying) {
        const n = g.poison.length;
        g.poison = g.poison.map((p) => ({ rounds: p.rounds - 1 })).filter((p) => p.rounds > 0);
        log(`☠ 毒が${esc(g.name)}を蝕む（${n}ダメージ）`, 'good');
        g.hp = Math.max(0, g.hp - n);
        fx(`bg-${g.uid}`, `毒−${n}`, 'dmg');
        if (g.hp <= 0) await guardDefeated(g);
      }
    }
    if (G.rich.poison.length) {
      const n = G.rich.poison.length;
      G.rich.poison = G.rich.poison.map((p) => ({ rounds: p.rounds - 1 })).filter((p) => p.rounds > 0);
      log(`☠ 毒が富豪を蝕む（${n}ダメージ）`, 'good');
      await damageRich(n);
    }
    // 忠実な執事の退場
    for (const g of G.guards.filter((x) => x.dying)) {
      log(`🫖 ${esc(g.name)}は務めを果たし、場を去った`, 'info');
      G.guards = G.guards.filter((x) => x !== g);
      G.fallen.push(g);
    }
    // サバイバー
    if (guardActive('survivor')) {
      const pool = [{ t: 'rich', miss: G.rich.maxHp - G.rich.hp }, ...livingGuards().map((g) => ({ t: g, miss: g.maxHp - g.hp }))].filter((x) => x.miss > 0);
      if (pool.length) {
        pool.sort((x, y) => (x.t === 'rich' ? -1 : 0) || y.miss - x.miss);
        const t = pool[0].t;
        if (t === 'rich') {
          G.rich.hp++;
          fx('rich', '+1', 'heal');
          log('🏕 サバイバーが富豪の傷を手当て（HP+1）', 'info');
        } else {
          t.hp++;
          fx(`bg-${t.uid}`, '+1', 'heal');
          log(`🏕 サバイバーが${esc(t.name)}を手当て（HP+1）`, 'info');
        }
      }
    }
    render();
    if (G.round >= G.cfg.maxRounds) {
      G.over = { winner: 'rich', reason: `${G.cfg.maxRounds}ラウンドを生き延びた！` };
      throw GAMEOVER;
    }
    G.round++;
    await sleep(300);
  }

  // =====================================================================
  //  CPU 思考
  // =====================================================================
  function pickAttackCardsAI(a, target, free = false) {
    const max = maxAttackCards(a);
    if (!max) return [];
    const g = target && target.kind === 'guard' ? guardByUid(target.uid) : null;
    const fang = !(g && g.key === 'cyborg');
    const cards = a.hand.filter((c) => WEAPONS[c].kind === 'attack').sort((x, y) => (fang ? (x === 'poisonFang' ? -1 : 1) : (x === 'combatKnife' ? -1 : 1)));
    return cards.slice(0, max);
  }

  async function cpuAssassinStep(a) {
    await sleep(G.speed / 2);
    const o = assassinOptions(a);
    // 役職公開
    if (o.reveal && a.role !== 'apothecary') {
      if (a.role === 'hitman') {
        const gs = livingGuards().sort((x, y) => x.hp - y.hp);
        if (gs.length) return { t: 'reveal', uid: gs[0].uid };
      } else if (a.role === 'needler') {
        const gs = livingGuards().sort((x, y) => guardPriority(y) - guardPriority(x));
        if (gs.length) return { t: 'reveal', uid: gs[0].uid };
      } else return { t: 'reveal' };
    }
    if (o.reveal && a.role === 'apothecary' && a.trace <= 4) return { t: 'reveal' };
    // 補助カード
    const idx = (k) => a.hand.indexOf(k);
    if (idx('tonic') >= 0) return { t: 'use', idx: idx('tonic') };
    if (idx('insider') >= 0) return { t: 'use', idx: idx('insider') };
    if (idx('bandage') >= 0 && a.hp < a.maxHp) return { t: 'use', idx: idx('bandage') };
    if (idx('cleanse') >= 0 && a.trace >= 4 && canReduceTrace(a)) return { t: 'use', idx: idx('cleanse') };
    if (idx('lurk') >= 0 && a.trace >= 9 && a.lurkRound !== G.round && a.actionsLeft === 1) return { t: 'use', idx: idx('lurk') };
    // 隠蔽
    if (o.conceal && a.trace >= 8 && a.hand.length) {
      const order = a.hand.map((c, i) => i).sort((x, y) => (WEAPONS[a.hand[x]].kind === 'attack') - (WEAPONS[a.hand[y]].kind === 'attack'));
      const n = Math.min(a.hand.length, a.trace - 6);
      return { t: 'conceal', idxs: order.slice(0, Math.max(1, n)) };
    }
    // 暗殺
    if (o.attack) {
      const ts = attackTargets(a);
      const reinforced = G.fx.reinforceRound === G.round;
      let target = ts.find((t) => t.kind === 'rich') || ts.find((t) => t.kind === 'allGuards');
      if (!target) {
        const gs = ts.map((t) => ({ t, g: guardByUid(t.uid) })).sort((x, y) => x.g.hp - y.g.hp || guardPriority(y.g) - guardPriority(x.g));
        target = gs[0] && gs[0].t;
      }
      const hasAtk = a.hand.some((c) => WEAPONS[c].kind === 'attack');
      const wantDraw = o.draw && !hasAtk && a.hand.length < 2 && Math.random() < 0.45 && a.trace < 9;
      if (target && !(reinforced && target.kind !== 'rich') && !wantDraw) {
        return { t: 'attack', target, cards: pickAttackCardsAI(a, target) };
      }
    }
    if (o.draw) return { t: 'draw' };
    if (o.conceal) return { t: 'conceal', idxs: [0] };
    if (o.attack) {
      const t = attackTargets(a)[0];
      return { t: 'attack', target: t, cards: [] };
    }
    return { t: 'draw' };
  }

  async function cpuRichStep() {
    await sleep(G.speed / 2);
    const o = richOptions();
    if (o.retaliate) {
      return { t: 'retaliate', plan: (ts) => ts.slice().sort((x, y) => (x.lurkRound === G.round) - (y.lurkRound === G.round) || x.hp - y.hp)[0].pid };
    }
    if (o.gambler) {
      const t = aliveAssassins().filter((a) => a.hand.length >= 2).sort((x, y) => y.hand.length - x.hand.length)[0];
      if (t) return { t: 'gambler', pid: t.pid };
    }
    const cands = aliveAssassins().filter((a) => a.trace < 10).sort((x, y) => y.trace - x.trace);
    if (o.hawk && cands.length && retaliationCount() > 0) return { t: 'hawk' };
    if (o.intel && cands.length && (cands[0].trace >= 4 || Math.random() < 0.55 || !o.deal)) {
      return { t: 'intel', pid: cands[0].pid };
    }
    if (o.deal) return { t: 'deal' };
    if (o.intel) return { t: 'intel', pid: cands[0].pid };
    return { t: 'deal' };
  }

  // =====================================================================
  //  UI：描画
  // =====================================================================
  function hpPips(hp, max, cls = '') {
    let s = `<div class="hp ${cls}" title="HP ${hp}/${max}">`;
    if (max <= 12) {
      for (let i = 0; i < max; i++) s += `<i class="${i < hp ? 'on' : ''}"></i>`;
    }
    s += `<span>${hp}/${max}</span></div>`;
    return s;
  }
  function traceMeter(t) {
    let s = `<div class="trace" title="痕跡 ${t}/10"><label>痕跡</label><div class="bar">`;
    for (let i = 1; i <= 10; i++) s += `<i class="${i <= t ? (t >= 10 ? 'max' : t >= 7 ? 'hi' : 'on') : ''}"></i>`;
    s += `</div><b>${t}</b></div>`;
    return s;
  }

  function richCardHTML() {
    const R = G.rich;
    const exposed = !guardsBlocking();
    const badges = [];
    if (R.poison.length) badges.push(`<span class="badge poison">毒×${R.poison.length}</span>`);
    if (exposed) badges.push('<span class="badge danger">無防備</span>');
    else badges.push('<span class="badge guard">護衛中</span>');
    const active = G.phase === 'rich';
    return `<div class="card char rich ${active ? 'active' : ''}" data-fx="rich">
      <div class="art">${ART.character('rich')}</div>
      <div class="cbody">
        <div class="cname"><span class="tag gold">富豪</span>${esc(R.name)}${R.cpu ? ' <small>CPU</small>' : ''}</div>
        ${hpPips(R.hp, R.maxHp, 'gold')}
        <div class="badges">${badges.join('')}</div>
      </div></div>`;
  }

  function guardCardHTML(g) {
    const d = GUARDS[g.key] || TWIN_SUMMON;
    const badges = [];
    if (g.dying) badges.push('<span class="badge danger">瀕死（ラウンド終了まで残留）</span>');
    if (isNulled(g)) badges.push(`<span class="badge null">${g.stunUntil >= G.round ? '行動不能' : '能力封印'}</span>`);
    if (g.poison.length) badges.push(`<span class="badge poison">毒×${g.poison.length}</span>`);
    if (['hawkeye', 'gambler'].includes(g.key)) badges.push(g.lastAbility <= G.round - 2 ? '<span class="badge ok">能力使用可</span>' : '<span class="badge">能力待機中</span>');
    if (G.assassins.some((a) => a.alive && a.hitmanTarget === g.uid)) badges.push('<span class="badge danger">🎯 標的</span>');
    if (G.fx.reinforceRound === G.round || (G.fx.reinforceRound === G.round + 1 && G.phase === 'rich')) badges.push('<span class="badge guard">強化</span>');
    return `<div class="card char guard ${g.dying ? 'dying' : ''}" data-fx="bg-${g.uid}">
      <div class="art">${ART.character(g.art)}</div>
      <div class="cbody">
        <div class="cname">${esc(g.name)}</div>
        ${hpPips(g.hp, g.maxHp)}
        <div class="ctext">${esc(d.text)}</div>
        <div class="badges">${badges.join('')}</div>
      </div></div>`;
  }

  function assassinCardHTML(a) {
    const mine = canSee(a.pid);
    const r = roleOf(a);
    const showRole = a.revealed || (mine && r) || G.phase === 'over';
    const art = a.revealed || G.phase === 'over' ? r.art : 'assassin';
    const badges = [];
    if (!a.alive) badges.push('<span class="badge danger">捕縛</span>');
    if (a.revealed) badges.push(`<span class="badge reveal">${r.name}</span>`);
    else if (mine && r) badges.push(`<span class="badge secret">秘：${r.name}</span>`);
    else badges.push('<span class="badge">役職 ？</span>');
    if (a.lurkRound === G.round) badges.push('<span class="badge guard">潜伏</span>');
    if (a.trace >= 10 && a.alive) badges.push('<span class="badge danger">報復対象</span>');
    if (a.hitmanTarget) badges.push(`<span class="badge">ATK3→${esc(guardByUid(a.hitmanTarget)?.name || '')}</span>`);
    if (hasRole(a, 'ninja') && a.ninjaRound === G.round) badges.push('<span class="badge ok">痕跡無効</span>');
    const active = G.activePid === a.pid && G.phase === 'assassin';
    return `<div class="card char assassin ${active ? 'active' : ''} ${a.alive ? '' : 'dead'}" data-fx="as-${a.pid}">
      <div class="art">${ART.character(art)}${a.alive ? '' : '<div class="chain">捕縛</div>'}</div>
      <div class="cbody">
        <div class="cname">${esc(a.name)}${a.cpu ? ' <small>CPU</small>' : ''}</div>
        ${hpPips(a.hp, a.maxHp)}
        ${traceMeter(a.trace)}
        <div class="handcount">🃏 武器 ${a.hand.length}枚${active ? ` ・ 残り行動 ${a.actionsLeft}` : ''}</div>
        <div class="badges">${badges.join('')}</div>
        ${showRole && !a.revealed && mine && G.phase !== 'over' ? `<div class="ctext dim">${esc(r.cond)}</div>` : ''}
      </div></div>`;
  }

  function weaponCardHTML(c, opts = {}) {
    const w = WEAPONS[c];
    return `<div class="card item ${w.kind} ${opts.cls || ''}" ${opts.attr || ''}>
      <div class="art">${ART.item(c)}</div>
      <div class="cbody"><div class="cname">${w.name}</div><div class="ctext">${w.text}</div></div></div>`;
  }
  function richItemHTML(c, opts = {}) {
    const w = RICHCARDS[c];
    return `<div class="card item richcard ${opts.cls || ''}">
      <div class="art">${ART.item(c)}</div>
      <div class="cbody"><div class="cname">${w.name}</div><div class="ctext">${w.text}</div></div></div>`;
  }

  function effectsHTML() {
    const e = [];
    const r = G.round, ph = G.phase;
    const nextOrNow = (x) => x === r || (x === r + 1 && ph === 'rich');
    if (nextOrNow(G.fx.reinforceRound)) e.push(['🛡', '強化ボディガード', G.fx.reinforceRound === r && ph === 'assassin' ? 'ボディガードへの攻撃無効（発動中）' : '次の暗殺者フェイズ、ボディガードへの攻撃無効']);
    if (nextOrNow(G.fx.manipulateRound)) e.push(['📜', '情報操作', '暗殺時に武器カード使用不可' + (G.fx.manipulateRound === r && ph === 'assassin' ? '（発動中）' : '（次フェイズ）')]);
    if (nextOrNow(G.fx.nobleRound)) e.push(['👑', '貴族の威光', G.variant ? '暗殺者全員の行動数−1' : `「${{ attack: '暗殺', draw: '武器調達', conceal: '隠蔽' }[G.fx.nobleForbid]}」禁止`]);
    if (G.fx.needleRound === r) e.push(['🪡', '針使い', `${esc(guardByUid(G.fx.needleGuard)?.name || '')}の能力封印・富豪行動−1`]);
    if (G.fx.hawkArmed) e.push(['🦅', '鷹の目', '次の情報収集が倍']);
    if (!e.length) return '';
    return `<div class="effects">${e.map(([i, n, d]) => `<div class="eff"><b>${i} ${n}</b><span>${d}</span></div>`).join('')}</div>`;
  }

  function panelHTML() {
    if (G.phase === 'setup') return `<div class="panel-msg">準備中…</div>`;
    if (G.phase === 'over') return `<div class="panel-msg">ゲーム終了</div>`;
    if (G.phase === 'assassin') {
      const a = G.assassins.find((x) => x.pid === G.activePid);
      if (!a) return '';
      if (a.cpu || !canSee(a.pid)) return `<div class="panel-msg"><div class="spinner"></div>${esc(a.name)} が行動中…</div>`;
      const o = assassinOptions(a);
      const forbidMsg = o.forbid ? `<div class="note warn">👑 貴族の威光：「${{ attack: '暗殺', draw: '武器調達', conceal: '隠蔽' }[o.forbid]}」は禁止</div>` : '';
      const targets = attackTargets(a);
      const r = roleOf(a);
      return `<div class="panel-head">🗡 ${esc(a.name)} のターン <span class="pill">残り行動 ${a.actionsLeft}</span></div>
        ${forbidMsg}
        <div class="acts">
          <button class="act" data-act="attack" ${o.attack ? '' : 'disabled'}><b>暗殺</b><small>${targets.length ? (guardsBlocking() && !targets.some((t) => t.kind === 'rich') ? 'ボディガードを攻撃' : '富豪を攻撃可能！') : '標的なし'}・痕跡+1</small></button>
          <button class="act" data-act="draw" ${o.draw ? '' : 'disabled'}><b>武器調達</b><small>武器カードを1枚引く</small></button>
          <button class="act" data-act="conceal" ${o.conceal ? '' : 'disabled'}><b>隠蔽</b><small>${a.revealed && !G.variant ? '進化後は使用不可' : 'カードを山札に戻し、戻した分痕跡−'}</small></button>
        </div>
        <div class="role-box">
          <div class="role-art">${ART.character(r.art)}</div>
          <div><div class="rname">${a.revealed ? '公開中' : '秘密の役職'}：<b>${r.name}</b></div>
          <div class="rtext">【条件】${esc(r.cond)}<br>${esc(r.text)}</div>
          ${o.reveal ? `<button class="act small reveal" data-act="reveal">役職を公開して進化する</button>` : ''}
          ${o.needle ? `<button class="act small reveal" data-act="needle">針使いの能力を使う</button>` : ''}
          ${!a.revealed && !o.reveal ? '<div class="note">まだ公開条件を満たしていない</div>' : ''}
          </div>
        </div>
        <div class="hand-title">手札（補助カードはクリックで使用・行動を消費しない）</div>
        <div class="hand">${a.hand.map((c, i) => weaponCardHTML(c, { cls: WEAPONS[c].kind === 'util' ? 'usable' : '', attr: WEAPONS[c].kind === 'util' ? `data-use="${i}"` : '' })).join('') || '<div class="note">手札なし</div>'}</div>`;
    }
    if (G.phase === 'rich') {
      const R = G.rich;
      if (R.cpu || !canSee(R.pid)) return `<div class="panel-msg"><div class="spinner"></div>富豪 ${esc(R.name)} が思案中…</div>`;
      const o = richOptions();
      const n = retaliationCount();
      return `<div class="panel-head">👑 富豪 ${esc(R.name)} のターン <span class="pill">残り行動 ${R.actionsLeft}</span></div>
        <div class="acts">
          <button class="act" data-ract="intel" ${o.intel ? '' : 'disabled'}><b>情報収集</b><small>暗殺者1人の痕跡+${G.fx.hawkArmed ? 6 : 3}</small></button>
          <button class="act" data-ract="deal" ${o.deal ? '' : 'disabled'}><b>闇取引</b><small>富豪アクションカードを引いて即使用</small></button>
          <button class="act" data-ract="retaliate" ${o.retaliate ? '' : 'disabled'}><b>報復</b><small>${n}回攻撃（1撃${retaliationDamage()}）／痕跡10の暗殺者のみ</small></button>
        </div>
        <div class="hand-title">ボディガード能力（行動を消費しない）</div>
        <div class="acts">
          ${G.guards.some((g) => g.key === 'hawkeye') ? `<button class="act small" data-ract="hawk" ${o.hawk ? '' : 'disabled'}><b>🦅 鷹の目</b><small>次の情報収集を倍に（2ラウンドに1回）</small></button>` : ''}
          ${G.guards.some((g) => g.key === 'gambler') ? `<button class="act small" data-ract="gambler" ${o.gambler ? '' : 'disabled'}><b>🎲 ギャンブラー</b><small>武器を引き直させ痕跡+（2ラウンドに1回）</small></button>` : ''}
          ${!G.guards.some((g) => ['hawkeye', 'gambler'].includes(g.key)) ? '<div class="note">起動型の能力を持つボディガードはいない</div>' : ''}
        </div>
        <div class="note">山札 ${G.rDeck.length}枚 ／ 捨て札 ${G.rDiscard.length}枚</div>`;
    }
    return '';
  }

  function render() {
    if (!G) return;
    const root = $('#game');
    const phaseName = { setup: '準備', assassin: '暗殺者フェイズ', rich: '富豪フェイズ', end: 'ラウンド終了', over: 'ゲーム終了' }[G.phase];
    $('#hud-round').textContent = `ラウンド ${G.round} / ${G.cfg.maxRounds}`;
    $('#hud-phase').textContent = phaseName;
    $('#hud-phase').className = `phase ${G.phase}`;
    $('#rich-zone').innerHTML = `
      <div class="zone-title"><span>👑 富豪陣営</span><span class="deckinfo">闇取引 山札 ${G.rDeck.length} / 捨て札 ${G.rDiscard.length}</span></div>
      <div class="row">${richCardHTML()}<div class="guards">${G.guards.map(guardCardHTML).join('') || '<div class="empty">ボディガード全滅 — 富豪は無防備！</div>'}</div></div>`;
    $('#effects').innerHTML = effectsHTML();
    $('#assassin-zone').innerHTML = `
      <div class="zone-title"><span>🗡 暗殺ギルド</span><span class="deckinfo">武器 山札 ${G.wDeck.length} / 捨て札 ${G.wDiscard.length}</span></div>
      <div class="row assassins">${G.assassins.map(assassinCardHTML).join('')}</div>`;
    $('#panel').innerHTML = panelHTML();
    $('#log').innerHTML = G.log.slice(-120).map((l) => `<div class="l ${l.cls}">${l.html}</div>`).join('');
    $('#log').scrollTop = 1e9;
    bindPanel();
    // 演出
    const q = G.fxQueue.splice(0);
    if (G.online && window.NET && NET.isHost) NET.queueState(q);
    for (const f of q) {
      const el = root.querySelector(`[data-fx="${f.target}"]`);
      if (!el) continue;
      const s = document.createElement('div');
      s.className = `float ${f.kind}`;
      s.textContent = f.text;
      el.appendChild(s);
      if (f.kind === 'dmg') {
        el.classList.remove('shake');
        void el.offsetWidth;
        el.classList.add('shake');
      }
      setTimeout(() => s.remove(), 1600);
    }
  }

  function bindPanel() {
    document.querySelectorAll('#panel [data-act]').forEach((b) => (b.onclick = () => resolveHuman({ t: b.dataset.act })));
    document.querySelectorAll('#panel [data-use]').forEach((b) => (b.onclick = () => resolveHuman({ t: 'use', idx: +b.dataset.use })));
    document.querySelectorAll('#panel [data-ract]').forEach((b) => (b.onclick = () => resolveHuman({ t: b.dataset.ract })));
  }

  function waitHuman() {
    return new Promise((res) => (G.pending = res));
  }
  function resolveHuman(ch) {
    if (window.NET && NET.isClient) {
      if (G._sent) return;
      G._sent = true;
      $('#panel').innerHTML = '<div class="panel-msg"><div class="spinner"></div>送信中…</div>';
      NET.sendAction(ch);
      return;
    }
    if (!G.pending) return;
    const p = G.pending;
    G.pending = null;
    p(ch);
  }

  // =====================================================================
  //  UI：モーダル類
  // =====================================================================
  function optionHTML(o, i) {
    let art = '';
    if (o.card) return `<div class="opt card-opt ${o.disabled ? 'disabled' : ''}" data-i="${i}">${weaponCardHTML(o.card)}</div>`;
    if (o.richCard) return `<div class="opt card-opt ${o.disabled ? 'disabled' : ''}" data-i="${i}">${richItemHTML(o.richCard)}</div>`;
    if (o.art) art = `<div class="oart">${ART.CHAR[o.art] ? ART.character(o.art) : ART.item(o.art)}</div>`;
    else if (o.icon) art = `<div class="oicon">${o.icon}</div>`;
    return `<div class="opt ${o.big ? 'big' : ''} ${o.disabled ? 'disabled' : ''}" data-i="${i}">${art}<div class="olabel"><b>${esc(o.label)}</b>${o.note ? `<small>${o.note}</small>` : ''}</div></div>`;
  }

  // 選択の振り分け：オンラインでは手番プレイヤーの端末に問い合わせる
  function remoteOf(pid) {
    const p = G.players[pid];
    return G.online && p && p.remote && !p.cpu ? p.remote : null;
  }
  const indexed = (spec) => ({ ...spec, options: spec.options.map((o, i) => ({ ...o, value: i })) });
  // 選択の途中で切断した席の続きは自動で埋める（ホストの画面に他人の選択肢を出さない）
  const isAbsent = (pid) => G.online && pid !== G.cfg.hostPid && !remoteOf(pid);
  async function askActive(kind, spec) {
    return isAbsent(G.activePid) ? NET.fallback(kind, indexed(spec)) : NET.ask(remoteOf(G.activePid), kind, indexed(spec));
  }
  async function choose(spec) {
    if (!remoteOf(G.activePid) && !isAbsent(G.activePid)) return chooseUI(spec);
    const v = await askActive('single', spec);
    return v == null ? null : spec.options[v].value;
  }
  async function chooseMulti(spec) {
    if (!remoteOf(G.activePid) && !isAbsent(G.activePid)) return chooseMultiUI(spec);
    const v = await askActive('multi', spec);
    return v == null ? null : v.map((i) => spec.options[i].value);
  }

  function chooseUI({ title, desc, options, cancel, wide }) {
    return new Promise((res) => {
      const m = $('#modal');
      m.innerHTML = `<div class="mbox ${wide ? 'wide' : ''}"><h3>${esc(title)}</h3>${desc ? `<p>${esc(desc)}</p>` : ''}
        <div class="opts">${options.map(optionHTML).join('')}</div>
        ${cancel ? '<div class="mfoot"><button class="btn ghost" data-cancel>キャンセル</button></div>' : ''}</div>`;
      m.classList.add('show');
      m.querySelectorAll('.opt').forEach((el) => {
        el.onclick = () => {
          const o = options[+el.dataset.i];
          if (o.disabled) return;
          m.classList.remove('show');
          res(o.value);
        };
      });
      const c = m.querySelector('[data-cancel]');
      if (c) c.onclick = () => { m.classList.remove('show'); res(null); };
    });
  }

  function chooseMultiUI({ title, desc, options, max, min = 0, noCancel, wide }) {
    return new Promise((res) => {
      const m = $('#modal');
      const sel = new Set();
      m.innerHTML = `<div class="mbox ${wide ? 'wide' : ''}"><h3>${esc(title)}</h3>${desc ? `<p>${esc(desc)}</p>` : ''}
        <div class="opts">${options.map(optionHTML).join('')}</div>
        <div class="mfoot">${noCancel ? '' : '<button class="btn ghost" data-cancel>キャンセル</button>'}<button class="btn" data-ok>決定 (<span>0</span>/${max})</button></div></div>`;
      m.classList.add('show');
      const ok = m.querySelector('[data-ok]');
      const upd = () => {
        ok.querySelector('span').textContent = sel.size;
        ok.disabled = sel.size < min;
      };
      upd();
      m.querySelectorAll('.opt').forEach((el) => {
        el.onclick = () => {
          const i = +el.dataset.i;
          if (options[i].disabled) return;
          if (sel.has(i)) sel.delete(i);
          else {
            if (sel.size >= max) {
              if (max === 1) { sel.clear(); m.querySelectorAll('.opt.sel').forEach((x) => x.classList.remove('sel')); }
              else return;
            }
            sel.add(i);
          }
          el.classList.toggle('sel', sel.has(i));
          upd();
        };
      });
      ok.onclick = () => {
        if (sel.size < min) return;
        m.classList.remove('show');
        res([...sel].map((i) => options[i].value));
      };
      const c = m.querySelector('[data-cancel]');
      if (c) c.onclick = () => { m.classList.remove('show'); res(null); };
    });
  }

  function passScreen(pid) {
    return new Promise((res) => {
      const p = G.players[pid];
      const isRich = pid === G.rich.pid;
      const m = $('#pass');
      m.innerHTML = `<div class="pbox"><div class="part">${ART.cardBack(isRich ? 'rich' : 'assassin')}</div>
        <h2>次は <b>${esc(p.name)}</b> の番</h2><p>${isRich ? '富豪' : '暗殺者'}のプレイヤーに端末を渡してください。<br>ほかのプレイヤーは画面を見ないように。</p>
        <button class="btn big">${esc(p.name)} です — 開始</button></div>`;
      m.classList.add('show');
      m.querySelector('button').onclick = () => { m.classList.remove('show'); res(); };
    });
  }

  function showCardFlash(c, ms) {
    if (G.online && window.NET && NET.isHost) NET.broadcast({ t: 'flash', card: c, ms: G.rich.cpu ? Math.max(900, G.speed * 1.6) : 1100 });
    return new Promise((res) => {
      const m = $('#flash');
      m.innerHTML = `<div class="flashcard">${richItemHTML(c)}</div>`;
      m.classList.add('show');
      setTimeout(() => { m.classList.remove('show'); res(); }, ms || (G.rich.cpu ? Math.max(900, G.speed * 1.6) : 1100));
    });
  }

  function banner(text) {
    if (G && G.online && window.NET && NET.isHost) NET.broadcast({ t: 'banner', text });
    const b = $('#banner');
    b.textContent = text;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
  }

  function toast(text, local) {
    if (!local && G && G.online && window.NET && NET.isHost) NET.broadcast({ t: 'toast', text });
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    $('#toasts').appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  function showGameOver() {
    if (G.online && window.NET && NET.isHost) NET.broadcastOver();
    const o = G.over;
    const m = $('#modal');
    const winA = o.winner === 'assassin';
    m.innerHTML = `<div class="mbox wide over ${winA ? 'win-a' : 'win-r'}">
      <div class="over-art">${winA ? G.assassins.map((a) => `<div>${ART.character(roleOf(a).art)}</div>`).join('') : `<div>${ART.character('rich')}</div>`}</div>
      <h2>${winA ? '暗殺者陣営の勝利' : '富豪陣営の勝利'}</h2><p>${esc(o.reason)}</p>
      <div class="reveal-list">${G.assassins.map((a) => `<div><b>${esc(a.name)}</b>：${roleOf(a).name}${a.alive ? '' : '（捕縛）'}</div>`).join('')}</div>
      <div class="mfoot"><button class="btn ghost" data-close>盤面を見る</button><button class="btn" data-again>タイトルへ</button></div></div>`;
    m.classList.add('show');
    m.querySelector('[data-close]').onclick = () => m.classList.remove('show');
    m.querySelector('[data-again]').onclick = () => location.reload();
  }

  // =====================================================================
  //  タイトル画面・設定
  // =====================================================================
  const DEFAULT_NAMES = ['ルーク', 'アイリス', 'ギルバート', 'マーゴット', 'エドガー', 'ロザリンド'];
  function setupTitle() {
    $('#skyline').innerHTML = ART.skyline();
    $('#title-cast').innerHTML = ['hitman', 'assassin', 'rich', 'soldier', 'ninja'].map((k) => `<div class="tc">${ART.character(k)}</div>`).join('');
    const nSel = $('#cfg-n');
    const renderSeats = () => {
      const n = +nSel.value;
      const prev = [...document.querySelectorAll('.seat')].map((s) => ({ name: s.querySelector('input[type=text]').value, cpu: s.querySelector('.cpu').checked }));
      let richSel = +($('input[name=richseat]:checked')?.value ?? 1);
      if (richSel >= n) richSel = 0;
      $('#seats').innerHTML = Array.from({ length: n }, (_, i) => {
        const p = prev[i] || { name: DEFAULT_NAMES[i], cpu: i > 0 };
        return `<div class="seat"><span class="no">${i + 1}</span><input type="text" value="${esc(p.name)}" maxlength="10">
          <label class="tog"><input type="checkbox" class="cpu" ${p.cpu ? 'checked' : ''}><span>CPU</span></label>
          <label class="tog rich"><input type="radio" name="richseat" value="${i}" ${i === richSel ? 'checked' : ''}><span>👑 富豪</span></label></div>`;
      }).join('');
    };
    nSel.onchange = renderSeats;
    renderSeats();
    $('#btn-random-rich').onclick = () => {
      const n = +nSel.value;
      const r = Math.floor(Math.random() * n);
      document.querySelectorAll('input[name=richseat]')[r].checked = true;
    };
    $('#btn-start').onclick = () => {
      const players = [...document.querySelectorAll('.seat')].map((s, i) => ({ name: s.querySelector('input[type=text]').value.trim() || DEFAULT_NAMES[i], cpu: s.querySelector('.cpu').checked }));
      const cfg = {
        players,
        richSeat: +$('input[name=richseat]:checked').value,
        maxRounds: +$('#cfg-rounds').value,
        variant: $('#cfg-variant').checked,
        speed: +$('#cfg-speed').value,
      };
      $('#title').classList.add('hide');
      $('#game-wrap').classList.remove('hide');
      newGame(cfg);
      render();
      runGame();
    };
    document.querySelectorAll('[data-open]').forEach((b) => (b.onclick = () => openInfo(b.dataset.open)));
  }

  function openInfo(which) {
    const m = $('#info');
    if (which === 'rules') m.querySelector('.ibody').innerHTML = $('#rules-tpl').innerHTML;
    else m.querySelector('.ibody').innerHTML = galleryHTML();
    m.classList.add('show');
    m.querySelector('.iclose').onclick = () => m.classList.remove('show');
    m.onclick = (e) => { if (e.target === m) m.classList.remove('show'); };
  }

  function galleryHTML() {
    const sec = (t, items) => `<h3>${t}</h3><div class="gal">${items.join('')}</div>`;
    const ch = (art, name, sub, text) => `<div class="card char gcard"><div class="art">${ART.character(art)}</div><div class="cbody"><div class="cname">${name}</div>${sub ? `<div class="sub">${sub}</div>` : ''}<div class="ctext">${text}</div></div></div>`;
    return sec('暗殺者陣営', [ch('assassin', BASE_ASSASSIN.name, 'HP5 / ATK1', BASE_ASSASSIN.text), ...Object.values(ROLES).map((r) => ch(r.art, r.name, r.cond, r.text))])
      + sec('富豪陣営', [ch('rich', RICH.name, 'HP5', RICH.text), ...Object.values(GUARDS).map((g) => ch(g.art, g.name, `HP${g.hp}`, g.text)), ch('twinSummon', TWIN_SUMMON.name, 'HP3', TWIN_SUMMON.text)])
      + sec('武器調達カード（15枚）', Object.entries(WEAPONS).map(([k, w]) => weaponCardHTML(k).replace('<div class="cname">', `<div class="cname"><span class="cnt">×${w.count}</span>`)))
      + sec('富豪アクションカード（15枚）', Object.entries(RICHCARDS).map(([k, w]) => richItemHTML(k).replace('<div class="cname">', `<div class="cname"><span class="cnt">×${w.count}</span>`)));
  }

  window.addEventListener('DOMContentLoaded', () => {
    setupTitle();
    $('#btn-rules').onclick = () => openInfo('rules');
    $('#btn-gallery').onclick = () => openInfo('gallery');
  });

  // テスト用
  // オンライン対戦用の窓口
  function startGame(cfg) {
    $('#title').classList.add('hide');
    $('#game-wrap').classList.remove('hide');
    newGame(cfg);
    render();
    runGame();
  }
  function setClientState(s, fxq) {
    const prevActive = G && G.activePid;
    const prevPhase = G && G.phase;
    G = s;
    G.fxQueue = fxq || [];
    $('#title').classList.add('hide');
    $('#game-wrap').classList.remove('hide');
    render();
    const mine = G.activePid === G.viewer && (G.phase === 'assassin' || G.phase === 'rich');
    if (mine && (prevActive !== G.activePid || prevPhase !== G.phase)) {
      toast('あなたの番です', true);
      if (navigator.vibrate) try { navigator.vibrate(120); } catch (e) {}
    }
  }
  function setCpu(pid, cpu) {
    G.players[pid].cpu = cpu;
    const a = G.assassins.find((x) => x.pid === pid);
    if (a) a.cpu = cpu;
    if (G.rich.pid === pid) G.rich.cpu = cpu;
  }
  // 復帰したゲストに席を返す。CPUが行動中なら、その行動が終わった次から本人の操作になる
  function restorePlayer(pid, remote) {
    const p = G.players[pid];
    const wasCpu = p.cpu;
    p.remote = remote;
    if (G.over || !wasCpu) return;
    setCpu(pid, false);
    log(`📡 ${esc(p.name)}が復帰しました`, 'sys');
    toast(`${p.name} が復帰しました`);
    render();
  }
  function dropToCpu(pid) {
    if (!G || G.over) return;
    const p = G.players[pid];
    if (!p || p.cpu) return;
    p.remote = null;
    setCpu(pid, true);
    log(`📡 ${esc(p.name)}の接続が切れたため、CPUが代わりに操作します`, 'sys');
    toast(`${p.name} の接続が切れました（CPUが代行）`);
    if (G.pending && G.activePid === pid) resolveHuman({ t: 'cpu' });
    render();
  }
  function snapshotFor(pid) {
    const s = JSON.parse(JSON.stringify({ ...G, pending: null, fxQueue: [], log: G.log.slice(-120) }));
    s.viewer = pid;
    for (const p of [...s.players, ...s.cfg.players]) p.remote = null; // 接続先IDは他人に知らせない
    s.wDeck = s.wDeck.map(() => 0);
    s.rDeck = s.rDeck.map(() => 0);
    if (G.phase !== 'over') {
      for (const a of s.assassins) {
        if (a.pid === pid) continue;
        a.hand = a.hand.map(() => 'x');
        if (!a.revealed) a.role = null;
      }
    }
    return s;
  }
  window.AGI = {
    startGame, setClientState, dropToCpu, restorePlayer, snapshotFor, chooseUI, chooseMultiUI, showGameOver,
    toast: (t) => toast(t, true), banner: (t) => { const b = $('#banner'); b.textContent = t; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); },
    flash: (c, ms) => showCardFlash(c, ms), esc, get G() { return G; }, DEFAULT_NAMES,
  };
  window.__AG = { get G() { return G; } };
})();
