// 暗殺ギルド — オンライン対戦（PeerJS / WebRTC）
// ホストの端末がゲームを進行し、各プレイヤーの端末へ「その人に見えてよい盤面」だけを送る。
(function () {
  const $ = (s) => document.querySelector(s);
  const PREFIX = 'assassin-guild-room-';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const MAX = 6;

  const NET = {
    isHost: false,
    isClient: false,
    peer: null,
    conns: new Map(), // peerId -> conn（ホスト側）
    host: null, // conn（ゲスト側）
    seats: [], // ロビーの席
    started: false,
    myPid: null,
    asks: new Map(),
    askSeq: 0,
    fxBuf: [],
    timer: null,
    retry: 0, // 自動再接続の回数（ゲスト側）
    retryTimer: null,
  };
  window.NET = NET;

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function peerOptions() {
    const q = new URLSearchParams(location.search);
    const o = { debug: 1 };
    if (q.get('peerhost')) {
      o.host = q.get('peerhost');
      o.port = +q.get('peerport') || 9000;
      o.path = q.get('peerpath') || '/';
      o.secure = q.get('peersecure') === '1';
    }
    return o;
  }
  // 圏外やブラウザの強制終了では PeerJS が close を出さないことがあるため、通信の失敗を見て自分で閉じる
  function closeOnFailure(conn) {
    const pc = conn.peerConnection;
    if (pc) pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed') conn.close(); });
  }
  function randomCode() {
    let s = '';
    for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return s;
  }
  // 席の合言葉：ホストが席ごとに発行し、その席のゲストにだけ渡す。復帰時の本人確認に使う
  function newToken() {
    return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const SEAT_KEY = 'ag-seat';
  const SEAT_TTL = 12 * 60 * 60 * 1000;
  // 同じブラウザの別タブと席が入れ替わらないよう、タブごとの保存（sessionStorage）を優先する
  function saveSeat(seat) {
    const v = JSON.stringify({ ...seat, at: Date.now() });
    for (const k of ['sessionStorage', 'localStorage']) try { window[k].setItem(SEAT_KEY, v); } catch (e) {}
  }
  function loadSeat() {
    for (const k of ['sessionStorage', 'localStorage']) {
      try {
        const s = JSON.parse(window[k].getItem(SEAT_KEY));
        if (s && s.code && s.token && Date.now() - s.at < SEAT_TTL) return s;
      } catch (e) {}
    }
    return null;
  }
  function clearSeat(token) {
    for (const k of ['sessionStorage', 'localStorage']) {
      try {
        const s = JSON.parse(window[k].getItem(SEAT_KEY));
        if (s && s.token === token) window[k].removeItem(SEAT_KEY);
      } catch (e) {}
    }
  }
  function status(msg, bad) {
    const el = $('#ol-status');
    el.textContent = msg;
    el.className = 'ol-status' + (bad ? ' bad' : '');
  }
  function myName() {
    return ($('#ol-name').value || '').trim().slice(0, 10) || 'ななし';
  }

  // =====================================================================
  //  ホスト
  // =====================================================================
  function createRoom(retry = 0) {
    if (typeof Peer === 'undefined') return status('通信ライブラリを読み込めませんでした。ネット接続を確認してください', true);
    const code = randomCode();
    status('部屋を作成中…');
    const peer = new Peer(PREFIX + code, peerOptions());
    NET.peer = peer;
    peer.on('open', () => {
      NET.isHost = true;
      NET.code = code;
      NET.seats = [{ name: myName(), kind: 'host' }];
      NET.rich = 0;
      showLobby();
      status('');
    });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id' && retry < 3) {
        peer.destroy();
        return createRoom(retry + 1);
      }
      status('通信エラー：' + (e.type || e.message), true);
    });
    peer.on('connection', (conn) => {
      // 名乗り（hello）が通るまでは NET.conns に入れず、何も送らない
      const timer = setTimeout(() => { if (NET.conns.get(conn.peer) !== conn) conn.close(); }, 15000);
      conn.on('open', () => closeOnFailure(conn));
      conn.on('data', (m) => onHostMessage(conn, m));
      conn.on('close', () => { clearTimeout(timer); onGuestLeft(conn); });
      conn.on('error', () => { onGuestLeft(conn); conn.close(); }); // 閉じればゲスト側が再接続を始める
    });
    peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
  }

  function onHostMessage(conn, m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') return onHello(conn, m);
    if (NET.conns.get(conn.peer) !== conn) return;
    if (m.t === 'action') {
      const G = AGI.G;
      const seat = pidOf(conn.peer);
      if (!G || seat == null || G.activePid !== seat || !G.pending) return;
      const p = G.pending;
      G.pending = null;
      p(m.ch);
      return;
    }
    if (m.t === 'chosen') {
      const a = NET.asks.get(m.id);
      if (!a || a.peer !== conn.peer) return;
      NET.asks.delete(m.id);
      a.resolve(m.v);
    }
  }

  function reject(conn, reason) {
    conn.send({ t: 'reject', reason });
    setTimeout(() => conn.close(), 500);
  }

  function onHello(conn, m) {
    if (NET.conns.get(conn.peer)) return;
    const pid = typeof m.token === 'string' ? NET.seats.findIndex((s) => s.kind === 'remote' && s.token === m.token) : -1;
    if (pid >= 0) return onRejoin(conn, pid);
    if (NET.started) return reject(conn, 'ゲームはすでに始まっています');
    if (NET.seats.length >= MAX) return reject(conn, '満員です（最大6人）');
    const token = newToken();
    NET.conns.set(conn.peer, conn);
    NET.seats.push({ name: String(m.name || 'ゲスト').slice(0, 10), kind: 'remote', peer: conn.peer, token });
    conn.send({ t: 'seat', token });
    renderLobby();
    broadcastLobby();
  }

  // 合言葉が一致したゲストを元の席に戻す
  function onRejoin(conn, pid) {
    const seat = NET.seats[pid];
    const oldPeer = seat.peer;
    const old = NET.conns.get(oldPeer);
    // 切断にまだ気づいていない古い接続や、別タブの接続は閉じて置き換える
    NET.conns.delete(oldPeer);
    if (old) {
      if (old.open) old.send({ t: 'replaced' });
      setTimeout(() => old.close(), 500);
    }
    seat.peer = conn.peer;
    NET.conns.set(conn.peer, conn);
    if (!NET.started) {
      broadcastLobby();
      return;
    }
    conn.send({ t: 'start', pid });
    AGI.restorePlayer(pid, conn.peer);
    NET.flush();
    // 回答待ちの選択が残っていれば、新しい接続に出し直す
    for (const [id, a] of NET.asks) {
      if (a.peer !== oldPeer) continue;
      a.peer = conn.peer;
      conn.send({ t: 'ask', id, kind: a.kind, spec: a.spec });
    }
    if (AGI.G.phase === 'over') conn.send({ t: 'over' });
  }

  function onGuestLeft(conn) {
    const peerId = conn.peer;
    if (NET.conns.get(peerId) !== conn) return; // 未確認の接続、または復帰で置き換え済み
    NET.conns.delete(peerId);
    if (!NET.started) {
      NET.seats = NET.seats.filter((s) => s.peer !== peerId);
      if (NET.rich >= NET.seats.length) NET.rich = 0;
      renderLobby();
      broadcastLobby();
      return;
    }
    // 対戦中：待っている選択を自動で埋め、本人が復帰するまでCPUが代行
    for (const [id, a] of NET.asks) {
      if (a.peer !== peerId) continue;
      NET.asks.delete(id);
      a.resolve(fallback(a.kind, a.spec));
    }
    const pid = pidOf(peerId);
    if (pid != null) AGI.dropToCpu(pid);
  }

  function fallback(kind, spec) {
    const ok = spec.options.filter((o) => !o.disabled).map((o) => o.value);
    if (kind === 'single') return spec.cancel ? null : ok[0];
    return ok.slice(0, spec.min || 0);
  }

  NET.fallback = fallback;

  function pidOf(peerId) {
    const G = AGI.G;
    if (!G) return null;
    const p = G.players.find((x) => x.remote === peerId);
    return p ? p.pid : null;
  }

  function sendTo(peerId, msg) {
    const c = NET.conns.get(peerId);
    if (c && c.open) c.send(msg);
  }
  NET.broadcast = (msg) => {
    for (const c of NET.conns.values()) if (c.open) c.send(msg);
  };
  function broadcastLobby() {
    NET.broadcast({ t: 'lobby', seats: NET.seats.map((s) => ({ name: s.name, kind: s.kind })), rich: NET.rich, settings: lobbySettings() });
  }

  NET.ask = (peerId, kind, spec) => new Promise((resolve) => {
    if (!NET.conns.get(peerId)) return resolve(fallback(kind, spec));
    const id = ++NET.askSeq;
    NET.asks.set(id, { resolve, peer: peerId, kind, spec });
    NET.flush();
    sendTo(peerId, { t: 'ask', id, kind, spec });
  });

  NET.queueState = (fx) => {
    NET.fxBuf.push(...fx);
    if (NET.timer) return;
    NET.timer = setTimeout(NET.flush, 40);
  };
  NET.flush = () => {
    clearTimeout(NET.timer);
    NET.timer = null;
    const G = AGI.G;
    if (!G) return;
    const fx = NET.fxBuf.splice(0);
    for (const p of G.players) {
      if (!p.remote) continue;
      sendTo(p.remote, { t: 'state', g: AGI.snapshotFor(p.pid), fx });
    }
  };
  NET.broadcastOver = () => {
    NET.flush();
    NET.broadcast({ t: 'over' });
  };

  function startOnline() {
    if (NET.seats.length < 3) return;
    NET.started = true;
    const players = NET.seats.map((s) => ({ name: s.name, cpu: s.kind === 'cpu', remote: s.kind === 'remote' ? s.peer : null }));
    const st = lobbySettings();
    const cfg = { players, richSeat: NET.rich, maxRounds: st.rounds, variant: st.variant, speed: st.speed, online: true, hostPid: 0 };
    NET.seats.forEach((s, i) => { if (s.kind === 'remote') sendTo(s.peer, { t: 'start', pid: i }); });
    AGI.startGame(cfg);
  }

  function lobbySettings() {
    return { rounds: +$('#ol-rounds').value, variant: $('#ol-variant').checked, speed: +$('#ol-speed').value };
  }

  // =====================================================================
  //  ゲスト
  // =====================================================================
  function joinRoom(code) {
    if (typeof Peer === 'undefined') return status('通信ライブラリを読み込めませんでした。ネット接続を確認してください', true);
    code = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(code)) return status('ルームコードは5文字です', true);
    status('接続中…');
    NET.retry = 0;
    connect(code);
  }

  function connect(code) {
    clearTimeout(NET.retryTimer);
    const prev = NET.peer;
    NET.host = null;
    const peer = new Peer(peerOptions());
    NET.peer = peer;
    if (prev) prev.destroy();
    let done = false;
    const fail = (msg) => {
      if (NET.peer !== peer || done) return;
      done = true;
      if (NET.started) lostConnection();
      else status(msg, true);
    };
    // 対戦中の再接続では、応答がなければ見切って次を試す
    if (NET.started) setTimeout(() => { if (!NET.host || !NET.host.open) fail(); }, 12000);
    peer.on('error', (e) => {
      if (NET.host && NET.host.open) return; // 対戦の通信はつながっている
      fail(e.type === 'peer-unavailable' ? 'その部屋は見つかりませんでした' : '通信エラー：' + (e.type || e.message));
    });
    peer.on('open', () => {
      if (NET.peer !== peer || NET.host) return;
      const conn = peer.connect(PREFIX + code, { reliable: true });
      NET.host = conn;
      conn.on('open', () => {
        if (NET.host !== conn) return;
        clearTimeout(NET.retryTimer);
        done = false;
        closeOnFailure(conn);
        NET.isClient = true;
        NET.code = code;
        const seat = loadSeat();
        conn.send({ t: 'hello', name: myName(), token: seat && seat.code === code ? seat.token : undefined });
      });
      conn.on('data', (m) => { if (NET.host === conn) onClientMessage(m); });
      conn.on('close', () => {
        if (NET.host !== conn || NET.closed) return;
        if (NET.started) return fail();
        status('ホストとの接続が切れました', true);
      });
    });
  }

  function gamePanel(html) {
    $('#modal').classList.remove('show');
    $('#panel').innerHTML = `<div class="panel-msg">${html}</div>`;
  }

  // 対戦中に切れたとき：しばらく自動でつなぎ直し、だめならボタンを出す
  const RETRY_MAX = 12;
  function lostConnection() {
    const G = AGI.G;
    if (G && G.phase === 'over') return;
    if (NET.retry === 0) AGI.toast('ホストとの接続が切れました');
    if (NET.retry < RETRY_MAX) {
      NET.retry++;
      gamePanel(`<div class="spinner"></div>接続が切れました。元の席に戻るため再接続しています…（${NET.retry}/${RETRY_MAX}）<br>その間はCPUが代わりに操作します。`);
      NET.retryTimer = setTimeout(() => connect(NET.code), Math.min(1000 * NET.retry, 5000));
      return;
    }
    gamePanel('ホストに接続できませんでした。<br><button class="btn" id="ol-retry">もう一度つなぐ</button>');
    $('#ol-retry').onclick = () => { NET.retry = 0; lostConnection(); };
  }

  async function onClientMessage(m) {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'reject':
        NET.closed = true;
        if (NET.started) gamePanel(`元の席に戻れませんでした。<br>${esc(m.reason)}`);
        else {
          status(m.reason, true);
          NET.host = null;
          NET.closed = false;
        }
        break;
      case 'replaced':
        NET.closed = true;
        gamePanel('この席は別の画面で開かれました。<br>そちらで続けてください。');
        status('この席は別の画面で開かれました', true);
        break;
      case 'seat':
        saveSeat({ code: NET.code, token: m.token });
        break;
      case 'lobby':
        NET.seats = m.seats;
        NET.rich = m.rich;
        NET.remoteSettings = m.settings;
        if ($('#ol-lobby').classList.contains('hide')) status('');
        showLobby();
        break;
      case 'start':
        NET.myPid = m.pid;
        NET.started = true;
        NET.retry = 0;
        $('#modal').classList.remove('show'); // 切断前の選択画面が残っていれば閉じる
        $('#title').classList.add('hide');
        $('#game-wrap').classList.remove('hide');
        break;
      case 'state':
        AGI.setClientState(m.g, m.fx);
        break;
      case 'ask': {
        const ui = m.kind === 'single' ? AGI.chooseUI : AGI.chooseMultiUI;
        const v = await ui(m.spec);
        if (NET.host && NET.host.open) NET.host.send({ t: 'chosen', id: m.id, v });
        break;
      }
      case 'toast':
        AGI.toast(m.text);
        break;
      case 'banner':
        AGI.banner(m.text);
        break;
      case 'flash':
        AGI.flash(m.card, m.ms);
        break;
      case 'over': {
        const seat = loadSeat();
        if (seat && seat.code === NET.code) clearSeat(seat.token);
        AGI.showGameOver();
        break;
      }
    }
  }
  NET.sendAction = (ch) => {
    if (NET.host && NET.host.open) NET.host.send({ t: 'action', ch });
  };

  // =====================================================================
  //  ロビー画面
  // =====================================================================
  function inviteURL() {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('room', NET.code);
    const q = new URLSearchParams(location.search);
    for (const k of ['peerhost', 'peerport', 'peerpath', 'peersecure']) if (q.get(k)) u.searchParams.set(k, q.get(k));
    return u.toString();
  }

  function showLobby() {
    $('#ol-entry').classList.add('hide');
    $('#ol-lobby').classList.remove('hide');
    $('#ol-code').textContent = NET.code;
    $('#ol-link').value = inviteURL();
    $('#ol-host-only').classList.toggle('hide', !NET.isHost);
    $('#ol-guest-wait').classList.toggle('hide', NET.isHost);
    renderLobby();
  }

  function renderLobby() {
    const box = $('#ol-seats');
    if (!box) return;
    box.innerHTML = NET.seats.map((s, i) => {
      const label = s.kind === 'host' ? 'ホスト' : s.kind === 'cpu' ? 'CPU' : 'オンライン';
      const isRich = i === NET.rich;
      const me = NET.isHost ? s.kind === 'host' : false;
      return `<div class="seat ${isRich ? 'is-rich' : ''}"><span class="no">${i + 1}</span>
        <span class="sname">${esc(s.name)}${me ? '（あなた）' : ''}</span><span class="skind ${s.kind}">${label}</span>
        ${NET.isHost ? `<label class="tog rich"><input type="radio" name="ol-rich" value="${i}" ${isRich ? 'checked' : ''}><span>👑 富豪</span></label>` : isRich ? '<span class="skind rich">👑 富豪</span>' : ''}
        ${NET.isHost && s.kind === 'cpu' ? `<button class="btn ghost sm" data-rm="${i}">✕</button>` : ''}</div>`;
    }).join('');
    const n = NET.seats.length;
    $('#ol-count').textContent = `${n} / ${MAX}人`;
    if (NET.isHost) {
      box.querySelectorAll('input[name=ol-rich]').forEach((r) => (r.onchange = () => { NET.rich = +r.value; renderLobby(); broadcastLobby(); }));
      box.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => {
        NET.seats.splice(+b.dataset.rm, 1);
        if (NET.rich >= NET.seats.length) NET.rich = 0;
        renderLobby();
        broadcastLobby();
      }));
      $('#ol-addcpu').disabled = n >= MAX;
      $('#ol-start').disabled = n < 3;
      $('#ol-start').textContent = n < 3 ? `あと${3 - n}人でゲーム開始（CPUも追加できます）` : 'この面子でゲーム開始';
    } else if (NET.remoteSettings) {
      const st = NET.remoteSettings;
      $('#ol-guest-settings').textContent = `生存ラウンド ${st.rounds} ／ 改善案ルール ${st.variant ? 'あり' : 'なし'}`;
    }
  }

  function setup() {
    const q = new URLSearchParams(location.search);
    const tabs = document.querySelectorAll('.mode-tab');
    const pick = (mode) => {
      tabs.forEach((t) => t.classList.toggle('on', t.dataset.mode === mode));
      $('#local-setup').classList.toggle('hide', mode !== 'local');
      $('#online-setup').classList.toggle('hide', mode !== 'online');
    };
    tabs.forEach((t) => (t.onclick = () => pick(t.dataset.mode)));
    try { $('#ol-name').value = localStorage.getItem('ag-name') || ''; } catch (e) {}
    $('#ol-name').onchange = () => { try { localStorage.setItem('ag-name', $('#ol-name').value); } catch (e) {} };
    $('#ol-create').onclick = () => { if (!$('#ol-name').value.trim()) return status('名前を入力してください', true); createRoom(); };
    $('#ol-join').onclick = () => { if (!$('#ol-name').value.trim()) return status('名前を入力してください', true); joinRoom($('#ol-joincode').value); };
    const seat = loadSeat();
    if (seat) {
      $('#ol-resume').classList.remove('hide');
      $('#ol-resume-code').textContent = seat.code;
      $('#ol-resume-btn').onclick = () => joinRoom(seat.code);
    }
    $('#ol-addcpu').onclick = () => {
      if (NET.seats.length >= MAX) return;
      const used = new Set(NET.seats.map((s) => s.name));
      const name = AGI.DEFAULT_NAMES.find((n) => !used.has(n)) || `CPU${NET.seats.length}`;
      NET.seats.push({ name, kind: 'cpu' });
      renderLobby();
      broadcastLobby();
    };
    ['#ol-rounds', '#ol-variant', '#ol-speed'].forEach((s) => ($(s).onchange = broadcastLobby));
    $('#ol-random').onclick = () => { NET.rich = Math.floor(Math.random() * NET.seats.length); renderLobby(); broadcastLobby(); };
    $('#ol-start').onclick = startOnline;
    $('#ol-copy').onclick = async () => {
      try { await navigator.clipboard.writeText($('#ol-link').value); AGI.toast('招待リンクをコピーしました'); }
      catch (e) { $('#ol-link').select(); }
    };
    if (q.get('room')) {
      pick('online');
      $('#ol-joincode').value = q.get('room').toUpperCase();
    }
  }

  window.addEventListener('DOMContentLoaded', setup);
})();
