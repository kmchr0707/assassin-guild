// 暗殺ギルド — イラスト生成（SVG）
// 中世ロンドンの街並みを背景に、役職に合わせた衣装をまとった動物キャラクターを描く。
(function () {
  let uid = 0;
  const nid = (p) => `${p}${++uid}`;

  // ---------- 背景 ----------
  const THEMES = {
    assassin: { sky1: '#1b1533', sky2: '#3a2a5c', moon: '#f3e6b3', house: '#120d22', win: '#f5c25b' },
    rich: { sky1: '#3b1414', sky2: '#7a3a1c', moon: '#ffe8a3', house: '#2a0d0d', win: '#ffd36b' },
    guard: { sky1: '#13222f', sky2: '#2d4a5c', moon: '#e2eef2', house: '#0b161f', win: '#ffd88a' },
    item: { sky1: '#2a2117', sky2: '#4a3a26', moon: '#f6e2a8', house: '#1c150d', win: '#f0b85a' },
    richItem: { sky1: '#2e1a10', sky2: '#6b4120', moon: '#ffe39a', house: '#21110a', win: '#ffd36b' },
  };

  function backdrop(theme, opts = {}) {
    const t = THEMES[theme] || THEMES.assassin;
    const g = nid('sky');
    const fog = nid('fog');
    return `
    <defs>
      <linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${t.sky1}"/><stop offset="1" stop-color="${t.sky2}"/>
      </linearGradient>
      <linearGradient id="${fog}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" fill="url(#${g})"/>
    <circle cx="${opts.moonX || 158}" cy="40" r="20" fill="${t.moon}" opacity=".9"/>
    <circle cx="${(opts.moonX || 158) + 7}" cy="35" r="17" fill="${t.sky1}" opacity="${opts.full ? 0 : 0.0}"/>
    <g fill="${t.house}">
      <!-- 中世ロンドンの木組みの家並みと尖塔 -->
      <path d="M0 150 L0 112 L14 98 L28 112 L28 150 Z"/>
      <path d="M26 150 L26 104 L42 86 L58 104 L58 150 Z"/>
      <rect x="56" y="80" width="8" height="70"/><path d="M54 80 L60 46 L66 80 Z"/>
      <path d="M64 150 L64 118 L78 106 L92 118 L92 150 Z"/>
      <path d="M140 150 L140 110 L154 96 L168 110 L168 150 Z"/>
      <path d="M166 150 L166 100 L184 82 L200 98 L200 150 Z"/>
      <rect x="124" y="90" width="12" height="60"/><path d="M122 90 L130 70 L138 90 Z"/>
    </g>
    <g fill="${t.win}" opacity=".85">
      <rect x="8" y="118" width="5" height="7"/><rect x="36" y="110" width="5" height="7"/><rect x="45" y="124" width="5" height="7"/>
      <rect x="72" y="124" width="5" height="7"/><rect x="148" y="116" width="5" height="7"/><rect x="176" y="108" width="5" height="7"/>
      <rect x="185" y="124" width="5" height="7"/>
    </g>
    <rect y="120" width="200" height="80" fill="url(#${fog})"/>`;
  }

  // ---------- 体・衣装 ----------
  function body(o) {
    const c = o.cloth || '#2b2b3a';
    const c2 = o.cloth2 || shade(c, -25);
    let s = `<path d="M30 200 C34 160 60 142 100 142 C140 142 166 160 170 200 Z" fill="${c}"/>`;
    s += `<path d="M100 142 L86 200 M100 142 L114 200" stroke="${c2}" stroke-width="3" fill="none"/>`;
    if (o.collar === 'cape') s += `<path d="M58 152 Q100 176 142 152 L148 162 Q100 190 52 162 Z" fill="${c2}"/>`;
    if (o.collar === 'suit') {
      s += `<path d="M86 144 L100 176 L114 144 Z" fill="#f4efe4"/>`;
      s += `<path d="M84 144 L98 178 L80 200 L62 200 Z M116 144 L102 178 L120 200 L138 200 Z" fill="${c2}"/>`;
    }
    if (o.collar === 'armor') {
      s += `<path d="M44 190 C48 160 70 148 100 148 C130 148 152 160 156 190 Z" fill="#9aa6b2" stroke="#5c6670" stroke-width="2"/>`;
      s += `<path d="M100 150 L100 196" stroke="#5c6670" stroke-width="2"/><circle cx="76" cy="168" r="3" fill="#5c6670"/><circle cx="124" cy="168" r="3" fill="#5c6670"/>`;
    }
    if (o.collar === 'apron') s += `<path d="M76 150 L124 150 L130 200 L70 200 Z" fill="#e9dfc7" opacity=".9"/>`;
    if (o.collar === 'belt') s += `<rect x="44" y="178" width="112" height="8" fill="#3a2414"/><rect x="94" y="176" width="12" height="12" fill="#c9a24a"/>`;
    if (o.collar === 'scarf') s += `<path d="M66 144 Q100 160 134 144 L136 154 Q100 172 64 154 Z" fill="${o.scarf || '#a33'}"/><path d="M118 154 L128 186 L116 184 Z" fill="${o.scarf || '#a33'}"/>`;
    if (o.bowtie) s += `<path d="M90 146 L100 151 L110 146 L110 158 L100 153 L90 158 Z" fill="${o.bowtie}"/>`;
    return s;
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // ---------- 頭（哺乳類） ----------
  function ears(o) {
    const f = o.fur, inn = o.inner || '#e8a7a0';
    switch (o.ear) {
      case 'pointy':
        return `<path d="M64 82 L64 34 L94 60 Z" fill="${f}"/><path d="M70 72 L70 46 L86 60 Z" fill="${inn}"/>
                <path d="M136 82 L136 34 L106 60 Z" fill="${f}"/><path d="M130 72 L130 46 L114 60 Z" fill="${inn}"/>`;
      case 'tall':
        return `<path d="M62 80 L58 22 L92 58 Z" fill="${f}"/><path d="M68 70 L66 36 L84 58 Z" fill="${inn}"/>
                <path d="M138 80 L142 22 L108 58 Z" fill="${f}"/><path d="M132 70 L134 36 L116 58 Z" fill="${inn}"/>`;
      case 'round':
        return `<circle cx="66" cy="58" r="15" fill="${f}"/><circle cx="66" cy="58" r="8" fill="${inn}"/>
                <circle cx="134" cy="58" r="15" fill="${f}"/><circle cx="134" cy="58" r="8" fill="${inn}"/>`;
      case 'big':
        return `<circle cx="58" cy="60" r="22" fill="${f}"/><circle cx="58" cy="60" r="14" fill="${inn}"/>
                <circle cx="142" cy="60" r="22" fill="${f}"/><circle cx="142" cy="60" r="14" fill="${inn}"/>`;
      case 'long':
        return `<ellipse cx="82" cy="34" rx="10" ry="32" fill="${f}" transform="rotate(-10 82 34)"/><ellipse cx="82" cy="36" rx="5" ry="24" fill="${inn}" transform="rotate(-10 82 36)"/>
                <ellipse cx="118" cy="34" rx="10" ry="32" fill="${f}" transform="rotate(14 118 34)"/><ellipse cx="118" cy="36" rx="5" ry="24" fill="${inn}" transform="rotate(14 118 36)"/>`;
      case 'floppy':
        return `<ellipse cx="60" cy="96" rx="13" ry="28" fill="${o.fur2d || shade(f, -40)}" transform="rotate(18 60 96)"/>
                <ellipse cx="140" cy="96" rx="13" ry="28" fill="${o.fur2d || shade(f, -40)}" transform="rotate(-18 140 96)"/>`;
      case 'small':
        return `<circle cx="70" cy="62" r="9" fill="${f}"/><circle cx="130" cy="62" r="9" fill="${f}"/>`;
      case 'pig':
        return `<path d="M64 74 L62 42 L90 58 Z" fill="${f}"/><path d="M136 74 L138 42 L110 58 Z" fill="${f}"/>`;
      default:
        return '';
    }
  }

  function eyes(o) {
    const iris = o.iris || '#2a1a0a';
    const y = o.eyeY || 88;
    let s = '';
    if (o.eyeType === 'cat') {
      s += `<ellipse cx="84" cy="${y}" rx="8" ry="7" fill="${o.irisColor || '#f2c84b'}"/><ellipse cx="116" cy="${y}" rx="8" ry="7" fill="${o.irisColor || '#f2c84b'}"/>
            <ellipse cx="84" cy="${y}" rx="2" ry="6" fill="#111"/><ellipse cx="116" cy="${y}" rx="2" ry="6" fill="#111"/>`;
    } else if (o.eyeType === 'narrow') {
      s += `<path d="M76 ${y} Q84 ${y - 6} 92 ${y} Q84 ${y + 3} 76 ${y} Z" fill="#fff"/><path d="M108 ${y} Q116 ${y - 6} 124 ${y} Q116 ${y + 3} 108 ${y} Z" fill="#fff"/>
            <circle cx="85" cy="${y - 1}" r="2.6" fill="${iris}"/><circle cx="115" cy="${y - 1}" r="2.6" fill="${iris}"/>`;
    } else if (o.eyeType === 'glow') {
      s += `<ellipse cx="84" cy="${y}" rx="7" ry="5" fill="${o.irisColor || '#7ff'}"/><ellipse cx="116" cy="${y}" rx="7" ry="5" fill="${o.irisColor || '#7ff'}"/>`;
    } else if (o.eyeType === 'dot') {
      s += `<circle cx="84" cy="${y}" r="4" fill="#111"/><circle cx="116" cy="${y}" r="4" fill="#111"/>
            <circle cx="85.5" cy="${y - 1.5}" r="1.3" fill="#fff"/><circle cx="117.5" cy="${y - 1.5}" r="1.3" fill="#fff"/>`;
    } else {
      s += `<ellipse cx="84" cy="${y}" rx="7" ry="7.5" fill="#fff"/><ellipse cx="116" cy="${y}" rx="7" ry="7.5" fill="#fff"/>
            <circle cx="85" cy="${y + 1}" r="4" fill="${iris}"/><circle cx="115" cy="${y + 1}" r="4" fill="${iris}"/>
            <circle cx="86.5" cy="${y - 0.5}" r="1.4" fill="#fff"/><circle cx="116.5" cy="${y - 0.5}" r="1.4" fill="#fff"/>`;
    }
    if (o.brow === 'angry') s += `<path d="M74 ${y - 12} L94 ${y - 6}" stroke="#111" stroke-width="3" stroke-linecap="round"/><path d="M126 ${y - 12} L106 ${y - 6}" stroke="#111" stroke-width="3" stroke-linecap="round"/>`;
    if (o.brow === 'calm') s += `<path d="M76 ${y - 12} Q84 ${y - 15} 92 ${y - 12}" stroke="#111" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M108 ${y - 12} Q116 ${y - 15} 124 ${y - 12}" stroke="#111" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
    return s;
  }

  function snout(o) {
    const m = o.fur2 || '#f3e6d0';
    const nose = o.nose || '#2a1a1a';
    switch (o.snout) {
      case 'long':
        return `<path d="M80 100 Q100 92 120 100 L108 126 Q100 132 92 126 Z" fill="${m}"/>
                <ellipse cx="100" cy="124" rx="6" ry="4.5" fill="${nose}"/>
                <path d="M100 128 L100 132 M94 134 Q100 137 106 134" stroke="#2a1a1a" stroke-width="1.6" fill="none"/>`;
      case 'pig':
        return `<ellipse cx="100" cy="110" rx="17" ry="12" fill="${o.snoutColor || '#f2a3ae'}" stroke="${shade(o.snoutColor || '#f2a3ae', -40)}" stroke-width="1.5"/>
                <ellipse cx="94" cy="110" rx="3" ry="4.5" fill="#7b3a44"/><ellipse cx="106" cy="110" rx="3" ry="4.5" fill="#7b3a44"/>
                <path d="M90 126 Q100 130 110 126" stroke="#5a2a30" stroke-width="2" fill="none"/>`;
      case 'flat':
        return `<ellipse cx="100" cy="112" rx="26" ry="16" fill="${m}"/>
                <ellipse cx="100" cy="104" rx="9" ry="6" fill="${nose}"/>
                <path d="M100 110 L100 116 M84 118 Q100 126 116 118" stroke="#2a1a1a" stroke-width="2" fill="none"/>
                <path d="M86 120 L88 126 L91 120 M109 120 L112 126 L114 120" fill="#fff"/>`;
      case 'bird':
        return '';
      case 'tusk':
        return `<ellipse cx="100" cy="112" rx="18" ry="13" fill="${o.snoutColor || '#c99a85'}"/>
                <ellipse cx="94" cy="112" rx="3" ry="4" fill="#3a2016"/><ellipse cx="106" cy="112" rx="3" ry="4" fill="#3a2016"/>
                <path d="M84 120 Q78 110 80 102 Q84 112 90 118 Z M116 120 Q122 110 120 102 Q116 112 110 118 Z" fill="#f6f0dc"/>`;
      default:
        return `<ellipse cx="100" cy="108" rx="18" ry="13" fill="${m}"/>
                <path d="M94 101 L106 101 L100 108 Z" fill="${nose}"/>
                <path d="M100 108 L100 112 M93 114 Q96.5 117 100 112 Q103.5 117 107 114" stroke="#2a1a1a" stroke-width="1.6" fill="none"/>`;
    }
  }

  function marks(o) {
    const d = o.markColor || '#222';
    switch (o.marks) {
      case 'mask':
        return `<path d="M64 84 Q84 74 98 88 Q84 100 68 96 Z M136 84 Q116 74 102 88 Q116 100 132 96 Z" fill="${d}"/>`;
      case 'stripe':
        return `<path d="M94 56 Q100 52 106 56 L104 96 L96 96 Z" fill="${d}"/>`;
      case 'badger':
        return `<path d="M80 58 Q86 54 92 58 L90 104 L84 104 Z M108 58 Q114 54 120 58 L116 104 L110 104 Z" fill="${d}"/>`;
      case 'tiger':
        return `<path d="M98 58 L100 70 L102 58 Z M66 84 L78 88 L66 92 Z M134 84 L122 88 L134 92 Z M84 62 L90 72 L80 68 Z M116 62 L110 72 L120 68 Z" fill="${d}"/>`;
      case 'cheek':
        return `<ellipse cx="74" cy="104" rx="7" ry="4" fill="#f08a9a" opacity=".55"/><ellipse cx="126" cy="104" rx="7" ry="4" fill="#f08a9a" opacity=".55"/>`;
      default:
        return '';
    }
  }

  function whiskers(o) {
    if (!o.whiskers) return '';
    return `<g stroke="${o.whiskers}" stroke-width="1.2" opacity=".8">
      <path d="M80 108 L56 104 M80 112 L56 114 M120 108 L144 104 M120 112 L144 114"/></g>`;
  }

  function mammal(o) {
    const f = o.fur;
    let s = '';
    if (o.mane) s += `<circle cx="100" cy="94" r="56" fill="${o.mane}"/>` + Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2, x = 100 + Math.cos(a) * 54, y = 94 + Math.sin(a) * 54;
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="12" fill="${o.mane}"/>`;
    }).join('');
    if (o.spikes) s += Array.from({ length: 16 }, (_, i) => {
      const a = Math.PI + (i / 15) * Math.PI * 1.0 - 0.15;
      const x1 = 100 + Math.cos(a - 0.12) * 40, y1 = 92 + Math.sin(a - 0.12) * 38;
      const x2 = 100 + Math.cos(a) * 66, y2 = 92 + Math.sin(a) * 62;
      const x3 = 100 + Math.cos(a + 0.12) * 40, y3 = 92 + Math.sin(a + 0.12) * 38;
      return `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} L${x3.toFixed(1)} ${y3.toFixed(1)} Z" fill="${o.spikes}"/>`;
    }).join('');
    if (o.antlers) s += `<g stroke="${o.antlers}" stroke-width="5" stroke-linecap="round" fill="none">
      <path d="M78 60 L62 24 M68 38 L50 32 M64 28 L70 12"/><path d="M122 60 L138 24 M132 38 L150 32 M136 28 L130 12"/></g>`;
    if (!o.hood) s += ears(o);
    s += `<ellipse cx="100" cy="92" rx="${o.headRx || 40}" ry="${o.headRy || 37}" fill="${f}"/>`;
    if (o.ear === 'floppy' && !o.hood) s += ears({ ...o, ear: 'floppy' });
    s += marks(o) + eyes(o) + snout(o) + whiskers(o);
    return s;
  }

  // ---------- 頭（鳥） ----------
  function bird(o) {
    const f = o.fur, beak = o.beak || '#e0a030';
    let s = '';
    if (o.crest) s += `<path d="M90 58 L84 30 L98 50 L100 24 L106 52 L118 32 L110 60 Z" fill="${o.crest}"/>`;
    if (o.ear === 'tuft') s += `<path d="M66 70 L60 38 L86 60 Z M134 70 L140 38 L114 60 Z" fill="${f}"/>`;
    s += `<ellipse cx="100" cy="94" rx="40" ry="38" fill="${f}"/>`;
    if (o.face) s += `<path d="M66 92 Q66 66 100 72 Q134 66 134 92 Q134 118 100 120 Q66 118 66 92 Z" fill="${o.face}"/>`;
    if (o.owl) {
      s += `<circle cx="84" cy="90" r="12" fill="#fff8e0"/><circle cx="116" cy="90" r="12" fill="#fff8e0"/>
            <circle cx="84" cy="90" r="7" fill="${o.irisColor || '#f0a020'}"/><circle cx="116" cy="90" r="7" fill="${o.irisColor || '#f0a020'}"/>
            <circle cx="84" cy="90" r="3.6" fill="#111"/><circle cx="116" cy="90" r="3.6" fill="#111"/>`;
    } else {
      s += eyes({ ...o, eyeType: o.eyeType || 'dot' });
    }
    if (o.hooked) s += `<path d="M88 100 Q100 94 112 100 Q110 120 98 124 Q102 112 88 100 Z" fill="${beak}"/>`;
    else if (o.longBeak) s += `<path d="M86 100 L114 100 L100 134 Z" fill="${beak}"/><path d="M86 100 L114 100 L100 108 Z" fill="${shade(beak, -30)}"/>`;
    else s += `<path d="M90 100 L110 100 L100 116 Z" fill="${beak}"/>`;
    return s;
  }

  // ---------- 帽子・装飾 ----------
  function hoodBack(o) {
    return `<path d="M50 140 C40 90 56 44 100 40 C144 44 160 90 150 140 Z" fill="${o.hood}"/>`;
  }
  function hoodFront(o) {
    return `<path d="M50 140 C44 96 58 46 100 42 C142 46 156 96 150 140 L140 140 C142 98 130 62 100 60 C70 62 58 98 60 140 Z" fill="${o.hood}"/>
            <path d="M100 42 C130 46 146 70 148 110" stroke="${shade(o.hood, 30)}" stroke-width="2" fill="none" opacity=".6"/>`;
  }
  const HATS = {
    tophat: (c = '#1a1a1a') => `<ellipse cx="100" cy="60" rx="46" ry="9" fill="${c}"/><rect x="72" y="14" width="56" height="46" rx="4" fill="${c}"/><rect x="72" y="46" width="56" height="8" fill="#8b1c1c"/>`,
    tricorn: (c = '#2a1c14') => `<path d="M46 64 Q100 30 154 64 Q130 54 100 58 Q70 54 46 64 Z" fill="${c}"/><path d="M60 60 Q100 14 140 60 Z" fill="${c}"/><path d="M62 60 Q100 50 138 60" stroke="#c9a24a" stroke-width="2.5" fill="none"/>`,
    helmet: (c = '#a7b1bb') => `<path d="M56 84 Q56 40 100 38 Q144 40 144 84 L134 84 Q132 58 100 56 Q68 58 66 84 Z" fill="${c}" stroke="#5c6670" stroke-width="2"/><rect x="96" y="30" width="8" height="12" fill="#b23"/><path d="M96 56 L104 56 L102 100 L98 100 Z" fill="${c}" stroke="#5c6670" stroke-width="1.5"/>`,
    crown: () => `<path d="M68 62 L68 34 L82 48 L100 28 L118 48 L132 34 L132 62 Z" fill="#f0c03a" stroke="#a8781a" stroke-width="2"/><circle cx="100" cy="46" r="4" fill="#c0203a"/><circle cx="80" cy="54" r="3" fill="#2a6ad0"/><circle cx="120" cy="54" r="3" fill="#2a6ad0"/>`,
    bandana: (c = '#7a1f1f') => `<path d="M58 74 Q100 46 142 74 L142 64 Q100 38 58 64 Z" fill="${c}"/><path d="M140 68 L160 60 L154 76 Z M140 70 L162 82 L148 84 Z" fill="${c}"/>`,
    beret: (c = '#3a2a4a') => `<ellipse cx="96" cy="56" rx="40" ry="14" fill="${c}"/><circle cx="96" cy="42" r="4" fill="${c}"/>`,
    cap: (c = '#3b4a2a') => `<path d="M60 70 Q62 40 100 38 Q138 40 140 70 Z" fill="${c}"/><path d="M60 70 L150 70 L146 76 L60 76 Z" fill="${shade(c, -20)}"/>`,
    visor: (c = '#2a6a3a') => `<path d="M58 66 Q100 56 142 66 L150 80 Q100 70 50 80 Z" fill="${c}" opacity=".85"/><rect x="58" y="62" width="84" height="5" fill="#1a1a1a"/>`,
  };
  function accessories(o) {
    let s = '';
    if (o.scar) s += `<path d="M110 72 L124 104" stroke="#8a2020" stroke-width="3"/><path d="M112 82 L120 80 M114 90 L122 88 M117 98 L125 96" stroke="#8a2020" stroke-width="2"/>`;
    if (o.eyepatch) s += `<path d="M60 74 L140 98" stroke="#111" stroke-width="3"/><ellipse cx="116" cy="88" rx="11" ry="10" fill="#151515"/>`;
    if (o.ironJaw) s += `<path d="M76 110 Q100 140 124 110 L124 120 Q100 146 76 120 Z" fill="#8d98a4" stroke="#4a545e" stroke-width="2"/><circle cx="82" cy="118" r="2" fill="#4a545e"/><circle cx="118" cy="118" r="2" fill="#4a545e"/><path d="M104 80 L130 80 L130 96 L104 96 Z" fill="none" stroke="#4a545e" stroke-width="2"/><circle cx="116" cy="88" r="5" fill="#ff4a3a"/>`;
    if (o.monocle) s += `<circle cx="116" cy="88" r="11" fill="#bfe8ff" fill-opacity=".25" stroke="#d8b13a" stroke-width="2.5"/><path d="M126 94 Q134 120 124 140" stroke="#d8b13a" stroke-width="1.5" fill="none"/>`;
    if (o.goggles) s += `<rect x="62" y="82" width="76" height="6" fill="#3a2414"/><circle cx="84" cy="86" r="12" fill="#5ad0e8" fill-opacity=".5" stroke="#b08a3a" stroke-width="4"/><circle cx="116" cy="86" r="12" fill="#5ad0e8" fill-opacity=".5" stroke="#b08a3a" stroke-width="4"/>`;
    if (o.spectacles) s += `<circle cx="84" cy="90" r="13" fill="none" stroke="#c9a24a" stroke-width="2.5"/><circle cx="116" cy="90" r="13" fill="none" stroke="#c9a24a" stroke-width="2.5"/><path d="M97 90 L103 90" stroke="#c9a24a" stroke-width="2.5"/>`;
    if (o.faceCloth) s += `<path d="M62 98 Q100 92 138 98 L134 122 Q100 138 66 122 Z" fill="${o.faceCloth}"/><path d="M70 104 Q100 98 130 104" stroke="${shade(o.faceCloth, 30)}" stroke-width="1.5" fill="none"/>`;
    if (o.headband) s += `<rect x="60" y="66" width="80" height="9" fill="${o.headband}"/><rect x="92" y="65" width="16" height="11" fill="#b8c0c8"/><path d="M138 70 L156 62 L152 78 Z" fill="${o.headband}"/>`;
    if (o.plague) s += `<path d="M66 78 Q100 64 134 78 Q136 96 118 102 L100 140 L82 102 Q64 96 66 78 Z" fill="#e8dcc0" stroke="#7a6a4a" stroke-width="2"/>
            <circle cx="84" cy="86" r="8" fill="#1a1a1a" stroke="#b08a3a" stroke-width="2.5"/><circle cx="116" cy="86" r="8" fill="#1a1a1a" stroke="#b08a3a" stroke-width="2.5"/>
            <circle cx="84" cy="86" r="3" fill="#c33"/><circle cx="116" cy="86" r="3" fill="#c33"/><path d="M92 108 L108 108 M95 118 L105 118" stroke="#7a6a4a" stroke-width="1.5"/>`;
    if (o.hat) s += HATS[o.hat](o.hatColor);
    return s;
  }

  // ---------- アイテム ----------
  const ITEMS = {
    knife: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 -46 L7 -8 L-7 -8 Z" fill="#d6dde4" stroke="#7a8590" stroke-width="1.5"/><path d="M0 -44 L0 -10" stroke="#fff" stroke-width="1" opacity=".7"/><rect x="-12" y="-9" width="24" height="5" rx="2" fill="#b08a3a"/><rect x="-3.5" y="-4" width="7" height="22" rx="2" fill="#4a2a14"/><circle cy="20" r="4" fill="#b08a3a"/></g>`,
    poisonKnife: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 -48 Q10 -30 6 -8 L-6 -8 Q-10 -30 0 -48 Z" fill="#9fd88a" stroke="#3a7a2a" stroke-width="1.5"/><path d="M4 -20 Q6 -12 4 -6" stroke="#5ae03a" stroke-width="3" fill="none"/><circle cx="6" cy="-2" r="3" fill="#5ae03a"/><rect x="-12" y="-9" width="24" height="5" rx="2" fill="#4a6a2a"/><rect x="-3.5" y="-4" width="7" height="22" rx="2" fill="#2a1a10"/><path d="M-6 18 L0 26 L6 18 Z" fill="#4a6a2a"/></g>`,
    sword: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 -70 L6 -60 L6 -8 L-6 -8 L-6 -60 Z" fill="#dfe6ec" stroke="#6a7580" stroke-width="1.5"/><path d="M0 -64 L0 -10" stroke="#8a95a0" stroke-width="1"/><rect x="-16" y="-9" width="32" height="6" rx="3" fill="#c9a24a"/><rect x="-3.5" y="-3" width="7" height="20" fill="#5a3014"/><circle cy="20" r="5" fill="#c9a24a"/></g>`,
    crossbow: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-40 -6 Q0 -30 40 -6" stroke="#6a4020" stroke-width="6" fill="none"/><path d="M-40 -6 L0 4 L40 -6" stroke="#ddd" stroke-width="1.2" fill="none"/><rect x="-4" y="-24" width="8" height="64" rx="2" fill="#7a4a22"/><path d="M0 -40 L5 -26 L-5 -26 Z" fill="#c8d0d8"/><rect x="-1" y="-30" width="2" height="34" fill="#c8d0d8"/></g>`,
    potion: (x = 0, y = 0, r = 0, s = 1, c = '#d04ad8') => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-5" y="-30" width="10" height="12" fill="#cfe8f0" stroke="#6a8a90"/><rect x="-6" y="-36" width="12" height="7" rx="2" fill="#8a5a2a"/><path d="M-5 -18 Q-22 -6 -18 10 Q-12 24 0 24 Q12 24 18 10 Q22 -6 5 -18 Z" fill="#cfe8f0" fill-opacity=".7" stroke="#6a8a90" stroke-width="1.5"/><path d="M-17 4 Q0 -2 17 4 Q14 22 0 22 Q-14 22 -17 4 Z" fill="${c}"/><circle cx="-6" cy="10" r="2.5" fill="#fff" opacity=".7"/><circle cx="5" cy="14" r="1.5" fill="#fff" opacity=".7"/></g>`,
    bomb: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><circle r="22" fill="#26262e"/><circle cx="-8" cy="-8" r="6" fill="#fff" opacity=".2"/><rect x="-7" y="-28" width="14" height="8" fill="#4a4a54"/><path d="M0 -28 Q6 -40 16 -40" stroke="#c9a24a" stroke-width="2.5" fill="none"/><path d="M16 -40 L22 -48 L20 -38 L28 -42 L20 -34 Z" fill="#ffb02a"/><circle cx="18" cy="-40" r="3" fill="#fff6a0"/></g>`,
    needles: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})" stroke-linecap="round">${[-12, -4, 4, 12].map((d, i) => `<path d="M${d} 20 L${d + i - 1.5} -34" stroke="#e8eef2" stroke-width="2.2"/><circle cx="${d}" cy="20" r="2.6" fill="none" stroke="#c9a24a" stroke-width="1.5"/>`).join('')}</g>`,
    scalpel: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 -34 Q8 -24 3 -14 L-3 -14 Z" fill="#e0e6ec" stroke="#6a7580"/><rect x="-3" y="-14" width="6" height="40" rx="2" fill="#a8b2bc" stroke="#6a7580"/><path d="M-3 -2 L3 -2 M-3 4 L3 4 M-3 10 L3 10" stroke="#6a7580"/></g>`,
    kunai: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 -44 L9 -14 L0 -8 L-9 -14 Z" fill="#7c8894" stroke="#3a444e" stroke-width="1.5"/><rect x="-3" y="-8" width="6" height="22" fill="#2a2a2a"/><path d="M-3 -4 L3 0 M-3 4 L3 8" stroke="#a33" stroke-width="2"/><circle cy="20" r="6" fill="none" stroke="#7c8894" stroke-width="3"/></g>`,
    axe: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-3.5" y="-40" width="7" height="76" rx="3" fill="#6a3c18"/><path d="M2 -40 Q30 -44 34 -20 Q30 -2 2 -8 Z" fill="#c4ccd4" stroke="#5c6670" stroke-width="2"/><path d="M30 -38 Q36 -20 30 -4" stroke="#fff" stroke-width="1.5" fill="none" opacity=".7"/></g>`,
    gear: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-26" y="-20" width="52" height="40" rx="5" fill="#8a5a24" stroke="#4a2c10" stroke-width="2"/><rect x="-20" y="-14" width="40" height="22" rx="3" fill="#1a3a3a"/><path d="M-16 -4 L-8 -4 L-4 -10 L2 4 L6 -4 L16 -4" stroke="#5affd0" stroke-width="2" fill="none"/>${gearPath(18, 20, 9, '#d8b13a')}${gearPath(-16, 22, 6, '#c9a24a')}</g>`,
    trap: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><ellipse cy="10" rx="34" ry="9" fill="#5c6670"/><path d="M-30 8 ${Array.from({ length: 7 }, (_, i) => `L${-26 + i * 9} -14 L${-22 + i * 9} 8`).join(' ')}" fill="#b4bcc4" stroke="#5c6670" stroke-width="1.5"/><rect x="-6" y="6" width="12" height="6" fill="#3a444e"/><path d="M34 10 L46 14 M46 14 L44 20" stroke="#5c6670" stroke-width="3" fill="none"/></g>`,
    coin: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><circle r="16" fill="#f0c03a" stroke="#a8781a" stroke-width="2.5"/><circle r="11" fill="none" stroke="#a8781a" stroke-width="1.2"/><text y="6" text-anchor="middle" font-size="16" font-weight="bold" fill="#a8781a" font-family="serif">£</text></g>`,
    coins: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${[0, 1, 2, 3, 4].map((i) => `<ellipse cx="0" cy="${16 - i * 7}" rx="20" ry="7" fill="#f0c03a" stroke="#a8781a" stroke-width="2"/>`).join('')}${ITEMS.coin(22, 8, 0, 0.8)}</g>`,
    spyglass: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-6" y="-40" width="12" height="26" fill="#b08a3a" stroke="#6a4a1a"/><rect x="-8" y="-16" width="16" height="22" fill="#6a3c18" stroke="#3a2008"/><rect x="-10" y="4" width="20" height="26" fill="#b08a3a" stroke="#6a4a1a"/><ellipse cy="30" rx="10" ry="3" fill="#9fe0ff"/></g>`,
    shield: (x = 0, y = 0, r = 0, s = 1, c = '#2a4a8a') => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-28 -30 L28 -30 L28 0 Q28 26 0 38 Q-28 26 -28 0 Z" fill="${c}" stroke="#c9a24a" stroke-width="4"/><path d="M0 -24 L0 30 M-22 -4 L22 -4" stroke="#c9a24a" stroke-width="5"/></g>`,
    dice: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-16" y="-16" width="32" height="32" rx="6" fill="#f6f0e0" stroke="#6a5a3a" stroke-width="2"/>${[[-8, -8], [8, 8], [0, 0], [8, -8], [-8, 8]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="3" fill="#a3202a"/>`).join('')}</g>`,
    card: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-16" y="-22" width="32" height="44" rx="4" fill="#fff" stroke="#333" stroke-width="1.5"/><path d="M0 -10 Q-10 -2 0 10 Q10 -2 0 -10 Z" fill="#c02030"/><text x="-11" y="-12" font-size="9" fill="#c02030" font-family="serif">A</text></g>`,
    cloak: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 -40 Q30 -38 36 0 Q40 30 30 44 L-30 44 Q-40 30 -36 0 Q-30 -38 0 -40 Z" fill="#26203a"/><path d="M-16 -10 Q0 -26 16 -10 Q16 10 0 14 Q-16 10 -16 -10 Z" fill="#0a0812"/><circle cx="-6" cy="-4" r="2.4" fill="#f2c84b"/><circle cx="6" cy="-4" r="2.4" fill="#f2c84b"/><path d="M-36 30 Q0 20 36 30" stroke="#3a3256" stroke-width="3" fill="none"/></g>`,
    basin: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-34 -4 L34 -4 Q30 26 0 28 Q-30 26 -34 -4 Z" fill="#8a5a24" stroke="#4a2c10" stroke-width="2"/><ellipse cy="-4" rx="34" ry="8" fill="#6ac0e8"/><circle cx="-10" cy="-22" r="5" fill="#bfeaff"/><circle cx="8" cy="-30" r="7" fill="#bfeaff" opacity=".8"/><circle cx="20" cy="-18" r="4" fill="#bfeaff"/></g>`,
    letter: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-30" y="-20" width="60" height="40" fill="#efe2c0" stroke="#8a7a50" stroke-width="2"/><path d="M-30 -20 L0 6 L30 -20" stroke="#8a7a50" stroke-width="2" fill="none"/><circle cy="6" r="8" fill="#a3202a"/><path d="M-3 3 L3 9 M3 3 L-3 9" stroke="#e8a0a0" stroke-width="1.5"/></g>`,
    bandage: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><circle r="20" fill="#f6f0e4" stroke="#b8b0a0" stroke-width="2"/><circle r="8" fill="#d8d0c0" stroke="#b8b0a0"/><path d="M14 14 Q30 24 40 20 L42 30 Q28 34 10 20 Z" fill="#f6f0e4" stroke="#b8b0a0" stroke-width="1.5"/><path d="M-6 -2 L6 -2 M0 -8 L0 4" stroke="#c02030" stroke-width="3"/></g>`,
    betrayal: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-26 -10 Q-30 30 0 32 Q30 30 26 -10 Q20 -22 10 -24 L-10 -24 Q-20 -22 -26 -10 Z" fill="#8a6a3a" stroke="#4a3418" stroke-width="2"/><path d="M-12 -24 Q0 -34 12 -24" stroke="#4a3418" stroke-width="3" fill="none"/><path d="M-4 -14 L6 0 L-4 10 L4 26" stroke="#1a0a0a" stroke-width="3" fill="none"/>${ITEMS.coin(-24, 30, -20, 0.5)}${ITEMS.coin(26, 26, 20, 0.5)}</g>`,
    eye: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-34 0 Q0 -30 34 0 Q0 30 -34 0 Z" fill="#f6f0e0" stroke="#3a2a1a" stroke-width="2.5"/><circle r="12" fill="#2a6a8a"/><circle r="6" fill="#111"/><circle cx="4" cy="-4" r="2.5" fill="#fff"/></g>`,
    mask: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M-36 -8 Q-20 -22 0 -10 Q20 -22 36 -8 Q34 14 16 12 Q6 10 0 2 Q-6 10 -16 12 Q-34 14 -36 -8 Z" fill="#1a1a2a" stroke="#c9a24a" stroke-width="2"/><ellipse cx="-16" cy="-2" rx="8" ry="5" fill="#f2c84b" opacity=".85"/><ellipse cx="16" cy="-2" rx="8" ry="5" fill="#f2c84b" opacity=".85"/></g>`,
    scroll: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-26" y="-30" width="52" height="60" fill="#efe2c0" stroke="#8a7a50" stroke-width="2"/><rect x="-30" y="-36" width="60" height="10" rx="5" fill="#c8b080" stroke="#8a7a50"/><rect x="-30" y="26" width="60" height="10" rx="5" fill="#c8b080" stroke="#8a7a50"/><path d="M-18 -16 L18 -16 M-18 -6 L12 -6 M-18 4 L18 4 M-18 14 L8 14" stroke="#6a5a3a" stroke-width="2"/><path d="M-22 -20 L22 20 M22 -20 L-22 20" stroke="#a3202a" stroke-width="4" opacity=".75"/></g>`,
    teacup: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><ellipse cy="20" rx="34" ry="8" fill="#f6f0e4" stroke="#b8a070" stroke-width="2"/><path d="M-22 -10 L22 -10 Q22 18 0 18 Q-22 18 -22 -10 Z" fill="#f6f0e4" stroke="#b8a070" stroke-width="2"/><ellipse cy="-10" rx="22" ry="5" fill="#a86a2a"/><path d="M22 -4 Q34 -4 32 6 Q30 14 20 12" stroke="#b8a070" stroke-width="3" fill="none"/><path d="M-8 -18 Q-12 -26 -6 -32 M4 -18 Q0 -28 8 -34" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/><path d="M-14 0 L14 0" stroke="#3a6ad0" stroke-width="2"/></g>`,
    scales: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-2.5" y="-36" width="5" height="64" fill="#c9a24a"/><rect x="-18" y="26" width="36" height="7" rx="3" fill="#a8781a"/><path d="M-34 -28 L34 -28" stroke="#c9a24a" stroke-width="4"/><path d="M-34 -28 L-44 0 L-24 0 Z M34 -28 L24 -6 L44 -6 Z" fill="none" stroke="#a8781a" stroke-width="1.5"/><path d="M-46 0 Q-34 12 -22 0 Z M22 -6 Q34 6 46 -6 Z" fill="#c9a24a"/>${ITEMS.coin(34, -14, 0, 0.45)}</g>`,
    lantern: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 -40 L0 -30" stroke="#3a2a1a" stroke-width="3"/><path d="M-14 -30 L14 -30 L18 -24 L-18 -24 Z" fill="#3a2a1a"/><rect x="-14" y="-24" width="28" height="36" fill="#ffd36b" fill-opacity=".85" stroke="#3a2a1a" stroke-width="3"/><path d="M0 -24 L0 12" stroke="#3a2a1a" stroke-width="2"/><path d="M-18 12 L18 12 L14 18 L-14 18 Z" fill="#3a2a1a"/></g>`,
    hammer: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-3" y="-30" width="6" height="64" fill="#6a3c18"/><rect x="-18" y="-40" width="36" height="16" rx="3" fill="#8d98a4" stroke="#4a545e" stroke-width="2"/></g>`,
    wrench: (x = 0, y = 0, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-4" y="-20" width="8" height="52" rx="3" fill="#8d98a4" stroke="#4a545e"/><path d="M-14 -34 Q-16 -18 0 -18 Q16 -18 14 -34 L6 -34 L6 -26 L-6 -26 L-6 -34 Z" fill="#8d98a4" stroke="#4a545e" stroke-width="1.5"/></g>`,
  };
  function gearPath(cx, cy, r, c) {
    const teeth = 8;
    let d = '';
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const rr = i % 2 ? r : r * 1.35;
      d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)} `;
    }
    return `<path d="${d}Z" fill="${c}" stroke="#6a4a1a"/><circle cx="${cx}" cy="${cy}" r="${r * 0.35}" fill="#4a2c10"/>`;
  }

  // ---------- キャラクター定義 ----------
  const CHAR = {
    // 暗殺者陣営
    assassin: { theme: 'assassin', kind: 'mammal', fur: '#2a2a33', fur2: '#3a3a46', inner: '#a06070', ear: 'pointy', eyeType: 'cat', snout: 'short', nose: '#d08090', whiskers: '#bbb', hood: '#3a2f5a', cloth: '#3a2f5a', collar: 'cape', brow: 'angry', item: ['knife', 150, 160, 25, 1.1] },
    sniper: { theme: 'assassin', kind: 'bird', fur: '#22222c', beak: '#3a3a44', hooked: true, eyeType: 'dot', cloth: '#3b3a2a', collar: 'scarf', scarf: '#5a4a2a', hat: 'beret', hatColor: '#2a3a2a', item: ['crossbow', 140, 168, -28, 1.05] },
    apothecary: { theme: 'assassin', kind: 'mammal', fur: '#e8e2d6', fur2: '#fff8ee', inner: '#f0b0b8', ear: 'long', eyeType: 'normal', iris: '#a3202a', snout: 'short', nose: '#e08a9a', marks: 'cheek', cloth: '#3a5a3a', collar: 'apron', item: ['potion', 150, 165, 12, 1.15, '#7ae05a'] },
    twinblade: { theme: 'assassin', kind: 'mammal', fur: '#6a7480', fur2: '#d8dde2', inner: '#8a6a70', ear: 'tall', eyeType: 'narrow', iris: '#d0a020', snout: 'long', brow: 'angry', cloth: '#2a2a3a', collar: 'belt', items: [['sword', 44, 170, -30, 0.95], ['sword', 156, 170, 30, 0.95]] },
    bomber: { theme: 'assassin', kind: 'mammal', fur: '#8a8078', fur2: '#c8bcb0', inner: '#e8a0a8', ear: 'big', eyeType: 'dot', snout: 'short', nose: '#e08a9a', whiskers: '#555', cloth: '#5a3a24', collar: 'scarf', scarf: '#c04a1a', goggles: true, item: ['bomb', 150, 168, 0, 1.0] },
    needler: { theme: 'assassin', kind: 'mammal', fur: '#d8c0a0', fur2: '#f2e4cc', ear: 'small', spikes: '#5a4030', eyeType: 'dot', snout: 'short', nose: '#2a1a1a', marks: 'cheek', cloth: '#4a2a4a', collar: 'cape', item: ['needles', 150, 168, 18, 1.1] },
    blackdoc: { theme: 'assassin', kind: 'mammal', fur: '#3a3a3a', fur2: '#ddd', ear: 'small', snout: 'short', plague: true, hat: 'tophat', hatColor: '#141414', cloth: '#1a1a1a', collar: 'cape', item: ['scalpel', 152, 165, 20, 1.2] },
    hitman: { theme: 'assassin', kind: 'mammal', fur: '#d0682a', fur2: '#fbf1e4', inner: '#3a1a10', ear: 'pointy', eyeType: 'narrow', iris: '#3a8a2a', snout: 'long', brow: 'angry', hat: 'tricorn', cloth: '#2a1c14', collar: 'cape', item: ['knife', 152, 164, 35, 1.15] },
    ninja: { theme: 'assassin', kind: 'mammal', fur: '#8a8a8a', fur2: '#e8e8e8', inner: '#555', ear: 'pointy', marks: 'mask', markColor: '#222', eyeType: 'normal', iris: '#111', snout: 'short', faceCloth: '#20202a', headband: '#7a1f1f', cloth: '#20202a', collar: 'belt', item: ['kunai', 150, 166, 35, 1.15] },
    revenger: { theme: 'assassin', kind: 'mammal', fur: '#5a3a24', fur2: '#a8805a', inner: '#3a2414', ear: 'round', eyeType: 'narrow', iris: '#a3202a', snout: 'short', nose: '#1a0a0a', brow: 'angry', scar: true, cloth: '#3a2a1a', collar: 'scarf', scarf: '#5a1a1a', item: ['axe', 150, 162, 18, 1.1] },
    hacker: { theme: 'assassin', kind: 'bird', owl: true, fur: '#8a6a4a', face: '#d8c4a4', beak: '#3a2a1a', hooked: true, ear: 'tuft', spectacles: true, cloth: '#2a3a4a', collar: 'cape', item: ['gear', 148, 170, -8, 1.0] },
    trapper: { theme: 'assassin', kind: 'mammal', fur: '#4a4048', fur2: '#c8a0a8', ear: 'small', eyeType: 'dot', snout: 'pig', snoutColor: '#e8a0b0', goggles: true, hat: 'cap', hatColor: '#4a3a24', cloth: '#4a3a24', collar: 'belt', item: ['trap', 146, 176, 0, 0.9] },
    // 富豪陣営
    rich: { theme: 'rich', kind: 'mammal', fur: '#f2b8b8', fur2: '#f2b8b8', inner: '#d88a8a', ear: 'pig', eyeType: 'narrow', iris: '#2a1a1a', snout: 'pig', snoutColor: '#e898a0', monocle: true, hat: 'tophat', cloth: '#5a1a2a', collar: 'suit', bowtie: '#c9a24a', item: ['coins', 150, 168, 0, 0.9] },
    bodyguard: { theme: 'guard', kind: 'mammal', fur: '#c8a070', fur2: '#f0e0c8', ear: 'floppy', fur2d: '#6a4a2a', eyeType: 'normal', snout: 'flat', brow: 'angry', cloth: '#2a2a2a', collar: 'suit', bowtie: '#111', item: ['shield', 150, 164, 0, 0.75] },
    hawkeye: { theme: 'guard', kind: 'bird', fur: '#6a4a2a', face: '#f6f0e4', beak: '#f0b020', hooked: true, eyeType: 'normal', iris: '#d08a10', brow: 'angry', cloth: '#2a3a4a', collar: 'cape', item: ['spyglass', 150, 165, 30, 1.0] },
    cyborg: { theme: 'guard', kind: 'mammal', fur: '#e08a2a', fur2: '#fbf1e4', inner: '#3a1a10', ear: 'round', marks: 'tiger', markColor: '#2a1a10', eyeType: 'cat', irisColor: '#8ad04a', snout: 'short', ironJaw: true, cloth: '#5c6670', collar: 'armor', item: ['wrench', 152, 168, 25, 1.0] },
    soldier: { theme: 'guard', kind: 'mammal', fur: '#d8a850', fur2: '#f4e0b4', mane: '#9a5a1a', ear: 'round', eyeType: 'narrow', iris: '#6a3a10', snout: 'short', brow: 'angry', hat: 'helmet', cloth: '#8a1a1a', collar: 'armor', item: ['sword', 152, 176, 20, 0.85] },
    twins: { theme: 'guard', kind: 'twins', cloth: '#3a5a7a' },
    butler: { theme: 'guard', kind: 'mammal', fur: '#e8e8ea', fur2: '#fff', ear: 'floppy', fur2d: '#b8b8c0', eyeType: 'normal', snout: 'short', nose: '#2a2a2a', brow: 'calm', monocle: true, cloth: '#1a1a1a', collar: 'suit', bowtie: '#1a1a1a', item: ['teacup', 152, 178, 0, 0.6] },
    robot: { theme: 'guard', kind: 'robot', cloth: '#7a5a2a' },
    mercenary: { theme: 'guard', kind: 'mammal', fur: '#5a4030', fur2: '#8a6a50', inner: '#3a2414', ear: 'pig', eyeType: 'narrow', iris: '#a3202a', snout: 'tusk', snoutColor: '#a07a62', brow: 'angry', eyepatch: true, cloth: '#4a4030', collar: 'armor', item: ['hammer', 152, 168, 20, 1.0] },
    survivor: { theme: 'guard', kind: 'mammal', fur: '#a8784a', fur2: '#f0dcc0', inner: '#6a4a2a', ear: 'pointy', antlers: '#e8d8b8', eyeType: 'normal', snout: 'short', nose: '#2a1a1a', hat: 'bandana', hatColor: '#3a5a2a', cloth: '#4a5a3a', collar: 'belt', item: ['lantern', 152, 168, 10, 1.0] },
    gambler: { theme: 'guard', kind: 'mammal', fur: '#f4f2ee', fur2: '#fff', inner: '#f0b0b8', ear: 'pointy', eyeType: 'cat', irisColor: '#3ab0e0', snout: 'short', nose: '#f08a9a', whiskers: '#999', hat: 'visor', cloth: '#5a1a3a', collar: 'suit', bowtie: '#c02030', items: [['dice', 152, 172, 18, 0.9], ['card', 48, 172, -15, 0.9]] },
    twinSummon: { theme: 'guard', kind: 'mammal', fur: '#b8865a', fur2: '#f0dcc0', inner: '#e8a0a8', ear: 'round', eyeType: 'dot', snout: 'short', marks: 'cheek', hat: 'cap', hatColor: '#3a5a7a', cloth: '#3a5a7a', collar: 'belt', item: ['shield', 150, 170, 0, 0.6, '#3a5a7a'] },
  };

  function twins(o) {
    const one = (dx, hat) => `<g transform="translate(${dx} 46) scale(.62)">${mammal({ fur: '#b8865a', fur2: '#f0dcc0', inner: '#e8a0a8', ear: 'round', eyeType: 'dot', snout: 'short', marks: 'cheek' })}${HATS.cap(hat)}</g>`;
    return `<path d="M20 200 C24 166 44 150 70 150 C90 150 100 160 100 170 C100 160 110 150 130 150 C156 150 176 166 180 200 Z" fill="${o.cloth}"/>
      ${one(3, '#3a5a7a')}${one(73, '#7a3a3a')}`;
  }

  function robot() {
    return `<path d="M30 200 C34 164 60 146 100 146 C140 146 166 164 170 200 Z" fill="#8a6a3a" stroke="#4a3418" stroke-width="2"/>
      ${gearPath(70, 176, 12, '#c9a24a')}${gearPath(128, 180, 9, '#d8b13a')}
      <rect x="96" y="128" width="8" height="20" fill="#6a5a4a"/>
      <rect x="58" y="52" width="84" height="78" rx="12" fill="#b08a4a" stroke="#4a3418" stroke-width="3"/>
      <rect x="66" y="62" width="68" height="40" rx="6" fill="#2a2018"/>
      <circle cx="84" cy="82" r="9" fill="#5affd0"/><circle cx="116" cy="82" r="9" fill="#5affd0"/>
      <circle cx="84" cy="82" r="4" fill="#fff"/><circle cx="116" cy="82" r="4" fill="#fff"/>
      <rect x="76" y="108" width="48" height="12" rx="3" fill="#2a2018"/><path d="M84 108 L84 120 M92 108 L92 120 M100 108 L100 120 M108 108 L108 120 M116 108 L116 120" stroke="#b08a4a" stroke-width="2"/>
      <path d="M100 52 L100 30" stroke="#4a3418" stroke-width="3"/><circle cx="100" cy="28" r="6" fill="#ff4a3a"/>
      <circle cx="58" cy="90" r="8" fill="#8a6a3a" stroke="#4a3418" stroke-width="2"/><circle cx="142" cy="90" r="8" fill="#8a6a3a" stroke="#4a3418" stroke-width="2"/>
      <circle cx="66" cy="58" r="2.5" fill="#4a3418"/><circle cx="134" cy="58" r="2.5" fill="#4a3418"/><circle cx="66" cy="124" r="2.5" fill="#4a3418"/><circle cx="134" cy="124" r="2.5" fill="#4a3418"/>`;
  }

  function drawItem(spec) {
    const [name, ...args] = spec;
    return ITEMS[name](...args);
  }

  function character(key) {
    const o = CHAR[key];
    if (!o) return '';
    let s = backdrop(o.theme);
    if (o.kind === 'twins') return svgWrap(s + twins(o));
    if (o.kind === 'robot') return svgWrap(s + robot());
    if (o.hood) s += hoodBack(o);
    s += body(o);
    s += o.kind === 'bird' ? bird(o) : mammal(o);
    if (o.hood) s += hoodFront(o);
    s += accessories(o);
    if (o.item) s += drawItem(o.item);
    if (o.items) s += o.items.map(drawItem).join('');
    return svgWrap(s);
  }

  // ---------- アイテムカード ----------
  const ITEMART = {
    combatKnife: { theme: 'item', items: [['knife', 100, 110, 35, 1.7]] },
    poisonFang: { theme: 'item', items: [['poisonKnife', 100, 108, -30, 1.7]], drip: true },
    lurk: { theme: 'item', items: [['cloak', 100, 110, 0, 1.6]] },
    cleanse: { theme: 'item', items: [['basin', 100, 120, 0, 1.6]] },
    tonic: { theme: 'item', items: [['potion', 100, 110, 0, 1.8, '#ff6a3a']] },
    insider: { theme: 'item', items: [['letter', 100, 108, -8, 1.5], ['eye', 150, 50, 0, 0.6]] },
    bandage: { theme: 'item', items: [['bandage', 96, 106, 0, 1.6]] },
    betrayal: { theme: 'item', items: [['betrayal', 100, 106, 0, 1.6]], red: true },
    spy: { theme: 'richItem', items: [['mask', 100, 100, 0, 1.6], ['eye', 100, 154, 0, 0.6]] },
    reinforce: { theme: 'richItem', items: [['shield', 100, 104, 0, 1.6, '#7a1a2a']] },
    launder: { theme: 'richItem', items: [['coins', 90, 110, 0, 1.4], ['basin', 150, 160, 0, 0.6]] },
    manipulate: { theme: 'richItem', items: [['scroll', 100, 104, 0, 1.5]] },
    noble: { theme: 'richItem', items: [['crown', 0]] },
    vacation: { theme: 'richItem', items: [['teacup', 100, 112, 0, 1.5]] },
    tax: { theme: 'richItem', items: [['scales', 100, 108, 0, 1.4]] },
  };

  function item(key) {
    const o = ITEMART[key];
    if (!o) return '';
    let s = backdrop(o.theme);
    s += `<circle cx="100" cy="104" r="62" fill="#fff" opacity=".06"/><circle cx="100" cy="104" r="46" fill="#fff" opacity=".05"/>`;
    s += o.items.map((it) => (it[0] === 'crown' ? `<g transform="translate(-50 30) scale(1.5)">${HATS.crown()}</g><path d="M40 150 Q100 130 160 150 L160 168 L40 168 Z" fill="#8a1a2a"/><path d="M40 150 Q100 130 160 150" stroke="#c9a24a" stroke-width="3" fill="none"/>` : drawItem(it))).join('');
    if (o.red) s += `<rect width="200" height="200" fill="#c00" opacity=".12"/>`;
    return svgWrap(s);
  }

  // カード裏面
  function cardBack(kind) {
    const isRich = kind === 'rich';
    const c1 = isRich ? '#5a1a1a' : '#1e1838', c2 = isRich ? '#c9a24a' : '#8a7ac8';
    return svgWrap(`<rect width="200" height="200" fill="${c1}"/>
      <rect x="10" y="10" width="180" height="180" fill="none" stroke="${c2}" stroke-width="3"/>
      <rect x="18" y="18" width="164" height="164" fill="none" stroke="${c2}" stroke-width="1" stroke-dasharray="4 4"/>
      <g transform="translate(100 100)">${isRich ? `<g transform="translate(-100 -45)">${HATS.crown()}</g>` : ITEMS.knife(0, 10, 0, 1.3) + ITEMS.knife(0, 10, 90, 1.3)}</g>
      <circle cx="100" cy="100" r="58" fill="none" stroke="${c2}" stroke-width="2"/>`);
  }

  function svgWrap(inner) {
    return `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">${inner}</svg>`;
  }

  // タイトル用ロゴ背景（大きいロンドン夜景）
  function skyline() {
    const g = nid('sk');
    let houses = '';
    let x = 0;
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    while (x < 1600) {
      const w = 40 + rnd() * 60, h = 80 + rnd() * 120, roof = 20 + rnd() * 30;
      houses += `<path d="M${x} 400 L${x} ${400 - h} L${x + w / 2} ${400 - h - roof} L${x + w} ${400 - h} L${x + w} 400 Z"/>`;
      for (let i = 0; i < 3; i++) if (rnd() > 0.45) houses += `<rect x="${x + 8 + i * (w / 3.2)}" y="${400 - h + 16 + rnd() * (h - 40)}" width="7" height="10" fill="#f5c25b" opacity="${0.5 + rnd() * 0.5}"/>`;
      if (rnd() > 0.85) houses += `<rect x="${x + w / 2 - 6}" y="${400 - h - roof - 120}" width="12" height="130"/><path d="M${x + w / 2 - 10} ${400 - h - roof - 120} L${x + w / 2} ${400 - h - roof - 200} L${x + w / 2 + 10} ${400 - h - roof - 120} Z"/>`;
      x += w - 4;
    }
    return `<svg viewBox="0 0 1600 400" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#cfc6e8" stop-opacity=".22"/></linearGradient></defs>
      <g fill="#0b0816">${houses}</g><rect y="250" width="1600" height="150" fill="url(#${g})"/></svg>`;
  }

  window.ART = { character, item, cardBack, skyline, CHAR, ITEMART };
})();
