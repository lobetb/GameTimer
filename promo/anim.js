/*
 * Game Timer — promo animation.
 * Everything is a pure function of time: renderAt(t) draws the frame at t seconds.
 * The same code plays live in a browser (synced to the soundtrack) and renders the video frame by frame.
 */
(() => {
  const W = 1920, H = 1080, DURATION = 39;

  // ---------- math & easing ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const prog = (t, a, b) => clamp((t - a) / (b - a));
  const E = {
    lin: (t) => t,
    out2: (t) => 1 - (1 - t) * (1 - t),
    out3: (t) => 1 - Math.pow(1 - t, 3),
    out4: (t) => 1 - Math.pow(1 - t, 4),
    out5: (t) => 1 - Math.pow(1 - t, 5),
    in2: (t) => t * t,
    in3: (t) => t * t * t,
    inOut3: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    inOut4: (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
    inOut5: (t) => (t < 0.5 ? 16 * Math.pow(t, 5) : 1 - Math.pow(-2 * t + 2, 5) / 2),
    outBack: (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
    outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
    outElastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3.2)) + 1),
  };

  /** Keyframe track: frames = [[time, value, easeIntoThisFrame?], ...]. Values may be numbers or objects of numbers. */
  function track(t, frames) {
    if (t <= frames[0][0]) return frames[0][1];
    for (let i = 1; i < frames.length; i++) {
      const [t1, v1, ease] = frames[i];
      if (t <= t1) {
        const [t0, v0] = frames[i - 1];
        const k = (ease || E.inOut3)(prog(t, t0, t1));
        if (typeof v0 === 'number') return lerp(v0, v1, k);
        const out = {};
        for (const key in v1) out[key] = lerp(v0[key] ?? v1[key], v1[key], k);
        return out;
      }
    }
    return frames[frames.length - 1][1];
  }

  function rng(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const fmt = (ms) => {
    const neg = ms < 0;
    const a = Math.abs(ms);
    const s = neg ? Math.floor(a / 1000) : Math.ceil(a / 1000);
    const body = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    return neg && s > 0 ? `-${body}` : body;
  };

  // ---------- DOM helpers ----------
  function el(tag, cls, parent, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  const icon = (name, size, color) =>
    `<span class="icon" style="font-size:${size}px;${color ? `color:${color}` : ''}"><svg viewBox="0 0 512 512">${(window.ICONS[name] || '').replace(/stroke-width="32px"/g, 'stroke-width="40px"')}</svg></span>`;
  const css = (e, s) => { for (const k in s) e.style[k] = s[k]; };
  const show = (e, o) => { e.style.opacity = o; e.style.visibility = o <= 0.001 ? 'hidden' : 'visible'; };
  /** Caches text writes: changing textContent every frame forces needless layout. */
  const setText = (e, s) => { if (e.__t !== s) { e.__t = s; e.textContent = s; } };
  const setHTML = (e, s) => { if (e.__h !== s) { e.__h = s; e.innerHTML = s; } };

  // ---------- palette & data ----------
  const C = { bg: '#0F1115', surface: '#191C23', surfaceAlt: '#232733', text: '#F4F5F7', dim: '#9AA1AE', faint: '#666D7A', accent: '#4F8CFF', danger: '#F0524F' };
  const P = { ana: '#2F6FEB', ben: '#D93B3B', cleo: '#1F9D55', dan: '#C77700', eve: '#8E44D6' };
  const PLAYERS = [
    { name: 'Ana', color: P.ana },
    { name: 'Ben', color: P.ben },
    { name: 'Cleo', color: P.cleo },
    { name: 'Dan', color: P.dan },
  ];
  const GAMES = [
    ['Azul', '1 min / turn · 2–4 players', 0], ['Backgammon', '30 s / turn · 2 players', 0], ['Carcassonne', '1 min / turn · 2–6 players', 0],
    ['Catan', '2 min / turn · 3–6 players', 0], ['Checkers / Draughts', '10 min each · 2 players', 1], ['Chess', '10 min each + 5 s · 2 players', 1],
    ['Cluedo / Clue', '1 min / turn · 3–6 players', 0], ['Dixit', '1 min / turn · 3–8 players', 0], ['Monopoly', '1 min / turn · 2–8 players', 0],
    ['Pandemic', '3 min / turn · 2–4 players', 0], ['Risk', '3 min / turn · 2–6 players', 0], ['Rummikub', '1 min / turn · 2–4 players', 0],
    ['Scrabble', '3 min / turn · 2–4 players', 0], ['Splendor', '45 s / turn · 2–4 players', 0], ['Terraforming Mars', '3 min / turn · 1–5 players', 0],
    ['Ticket to Ride', '1 min / turn · 2–5 players', 0], ['Trivial Pursuit', '1 min / turn · 2–6 players', 0], ['Uno', '15 s / turn · 2–10 players', 0],
    ['Wingspan', '1 min 30 s / turn · 1–5 players', 0], ['Yahtzee', '45 s / turn · 1–10 players', 0],
  ];

  // ---------- stage ----------
  const stage = document.getElementById('stage');
  const L = {};
  for (const name of ['bg', 'table', 'logo', 'cards', 'heads', 'phoneLayer', 'front', 'end', 'fx']) L[name] = el('div', 'layer', stage);
  L.phoneLayer.style.transformStyle = 'preserve-3d';
  L.cards.style.transformStyle = 'preserve-3d';

  // ---------- background: gradient + bokeh ----------
  const bgCanvas = el('canvas', 'abs', L.bg);
  bgCanvas.width = W; bgCanvas.height = H;
  const bgx = bgCanvas.getContext('2d');
  const bokeh = (() => {
    const r = rng(7), cols = ['79,140,255', '169,139,255', '47,111,235', '217,59,59', '31,157,85', '199,119,0'];
    return Array.from({ length: 28 }, () => ({
      x: r() * W, y: r() * H, r: 40 + r() * 170, a: 0.04 + r() * 0.1, c: cols[Math.floor(r() * cols.length)],
      vx: (r() - 0.5) * 18, vy: -6 - r() * 16, ph: r() * 6.28,
    }));
  })();
  function drawBg(t, glow) {
    const g = bgx.createRadialGradient(W * 0.5, H * 0.42, 50, W * 0.5, H * 0.5, W * 0.75);
    g.addColorStop(0, '#16203A'); g.addColorStop(0.55, '#0D1120'); g.addColorStop(1, '#07080C');
    bgx.fillStyle = g; bgx.fillRect(0, 0, W, H);
    if (glow.amount > 0) {
      const gg = bgx.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, glow.r);
      gg.addColorStop(0, `rgba(${glow.rgb},${0.55 * glow.amount})`); gg.addColorStop(1, `rgba(${glow.rgb},0)`);
      bgx.fillStyle = gg; bgx.fillRect(0, 0, W, H);
    }
    for (const b of bokeh) {
      const x = ((b.x + b.vx * t) % (W + 400) + W + 400) % (W + 400) - 200;
      const y = ((b.y + b.vy * t) % (H + 400) + H + 400) % (H + 400) - 200;
      const a = b.a * (0.75 + 0.25 * Math.sin(t * 0.8 + b.ph));
      const rg = bgx.createRadialGradient(x, y, 0, x, y, b.r);
      rg.addColorStop(0, `rgba(${b.c},${a})`); rg.addColorStop(0.6, `rgba(${b.c},${a * 0.5})`); rg.addColorStop(1, `rgba(${b.c},0)`);
      bgx.fillStyle = rg; bgx.beginPath(); bgx.arc(x, y, b.r, 0, Math.PI * 2); bgx.fill();
    }
  }

  // ---------- the table (scene 1 and 3) ----------
  const tableCam = el('div', 'abs', L.table);
  css(tableCam, { left: '-240px', top: '-160px', width: '2400px', height: '1400px', transformOrigin: '1200px 700px' });
  const wood = el('canvas', 'abs', tableCam);
  wood.width = 1200; wood.height = 700;
  css(wood, { left: 0, top: 0, width: '2400px', height: '1400px' });
  (function paintWood() {
    const x = wood.getContext('2d'), w = wood.width, h = wood.height, img = x.createImageData(w, h), r = rng(3);
    const planks = 5, ph = h / planks, base = Array.from({ length: planks }, () => [0.85 + r() * 0.25, r() * 100, r() * 100]);
    for (let y = 0; y < h; y++) {
      const pi = Math.floor(y / ph), [tone, s1, s2] = base[pi], yy = y - pi * ph;
      for (let xx = 0; xx < w; xx++) {
        const wave = yy * 0.9 + 6 * Math.sin(xx * 0.006 + s1) + 3 * Math.sin(xx * 0.021 + s2);
        let grain = 0.5 + 0.5 * Math.sin(wave * 0.55 + Math.sin(xx * 0.0025 + s2) * 4);
        grain = Math.pow(grain, 3);
        const knot = 0.05 * Math.sin(xx * 0.0013 + s1 * 3) * Math.sin(yy * 0.03);
        const edge = yy < 2 || yy > ph - 2 ? 0.45 : 1;
        const v = tone * (0.82 + 0.18 * (1 - grain) + knot) * edge;
        const i = (y * w + xx) * 4;
        img.data[i] = 112 * v; img.data[i + 1] = 70 * v; img.data[i + 2] = 40 * v; img.data[i + 3] = 255;
      }
    }
    x.putImageData(img, 0, 0);
  })();

  // Table pieces live in table coordinates (offset by the camera container).
  const piece = (html, x, y, rot, cls = 'abs') => {
    const e = el('div', cls, tableCam, html);
    css(e, { left: `${x + 240}px`, top: `${y + 160}px`, transform: `rotate(${rot}deg)` });
    return e;
  };
  const tile = (n, color, x, y, rot) =>
    piece(`<div style="width:74px;height:100px;border-radius:12px;background:linear-gradient(160deg,#FFF8E8,#EADFC6);box-shadow:0 10px 18px rgba(0,0,0,0.45), inset 0 -4px 0 rgba(0,0,0,0.08);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px">
      <div style="font:800 46px Jakarta;color:${color};line-height:1">${n}</div><div style="width:16px;height:16px;border-radius:8px;border:3px solid ${color};opacity:.55"></div></div>`, x, y, rot);
  const die = (pips, x, y, rot, size = 84) => {
    const pos = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] }[pips];
    const d = pos.map(([cx, cy]) => `<i style="position:absolute;left:${16 + cx * 22}%;top:${16 + cy * 22}%;width:20%;height:20%;margin:-0px;border-radius:50%;background:#1b1e26"></i>`).join('');
    return piece(`<div style="position:relative;width:${size}px;height:${size}px;border-radius:18px;background:linear-gradient(145deg,#ffffff,#dfe3ea);box-shadow:0 14px 22px rgba(0,0,0,0.5), inset 0 -5px 0 rgba(0,0,0,0.1)">${d}</div>`, x, y, rot);
  };
  const meeple = (color, x, y, rot, s = 1) =>
    piece(`<svg width="${86 * s}" height="${86 * s}" viewBox="0 0 100 100" style="filter:drop-shadow(0 10px 10px rgba(0,0,0,.5))"><path d="M50 6c9 0 15 7 15 15 0 6-3 10-6 13 10 2 30 6 34 14 3 6-6 9-16 8l-9-1 14 33c2 5-1 8-6 8H63L50 74 37 96H24c-5 0-8-3-6-8l14-33-9 1c-10 1-19-2-16-8 4-8 24-12 34-14-3-3-6-7-6-13 0-8 6-15 15-15z" fill="${color}"/><path d="M50 6c9 0 15 7 15 15 0 6-3 10-6 13" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3"/></svg>`, x, y, rot);
  const cardStack = (x, y, rot) =>
    piece(`<div style="position:relative;width:120px;height:168px">${[0, 1, 2].map((i) => `<div style="position:absolute;left:${i * 5}px;top:${-i * 4}px;width:120px;height:168px;border-radius:12px;background:#22306b;border:5px solid #f4f1ea;box-sizing:border-box;box-shadow:0 8px 16px rgba(0,0,0,0.45);background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.12) 0 6px,transparent 6px 14px)"></div>`).join('')}</div>`, x, y, rot);

  // A Rummikub run, a group, dice, meeples, cards.
  [[5, '#2563c9'], [6, '#2563c9'], [7, '#2563c9'], [8, '#2563c9']].forEach(([n, c], i) => tile(n, c, 690 + i * 80, 470, 0));
  [['#d93b3b', 11], ['#1c1f26', 11], ['#e08a00', 11]].forEach(([c, n], i) => tile(n, c, 760 + i * 80, 640, 0));
  tile(3, '#d93b3b', 1110, 520, 14); tile(12, '#e08a00', 600, 690, -12);
  die(5, 1210, 650, 18); die(3, 450, 760, -10, 74);
  meeple('#2F6FEB', 560, 470, -8); meeple('#1F9D55', 1250, 430, 10, 0.9); meeple('#C77700', 1000, 800, 4, 0.85);
  cardStack(1330, 560, 12);

  // Seats around the table (scene 1 only).
  const seats = [
    { ...PLAYERS[0], x: 330, y: 560, sleep: 0.2, noZ: true },
    { ...PLAYERS[2], x: 720, y: 850, sleep: 0.6 },
    { ...PLAYERS[3], x: 1180, y: 850, sleep: 0 },
    { ...PLAYERS[1], x: 1600, y: 640, slow: true },
  ].map((s) => {
    const e = el('div', 'abs', tableCam);
    css(e, { left: `${s.x + 240}px`, top: `${s.y + 160}px`, width: 0, height: 0 });
    const av = el('div', 'abs', e, `<div style="width:150px;height:150px;border-radius:75px;background:radial-gradient(circle at 35% 30%,${s.color}ee,${s.color} 60%,#0006);border:6px solid rgba(255,255,255,0.92);box-shadow:0 18px 40px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;font:800 64px Jakarta;color:#fff">${s.name[0]}</div><div style="margin-top:12px;text-align:center;font:800 30px Jakarta;color:#fff;text-shadow:0 4px 14px rgba(0,0,0,.7)">${s.name}</div>`);
    css(av, { left: '-81px', top: '-81px', width: '162px' });
    s.el = e; s.av = av;
    if (s.slow) {
      s.bubble = el('div', 'abs', e, `<div style="display:flex;gap:12px;padding:22px 30px;border-radius:40px;background:#fff;box-shadow:0 16px 40px rgba(0,0,0,.45)">${[0, 1, 2].map(() => '<i style="width:18px;height:18px;border-radius:9px;background:#2a2f3a;display:block"></i>').join('')}</div><div style="position:absolute;right:26px;bottom:-16px;width:26px;height:26px;border-radius:13px;background:#fff"></div><div style="position:absolute;right:8px;bottom:-34px;width:14px;height:14px;border-radius:7px;background:#fff"></div>`);
      css(s.bubble, { left: '-300px', top: '-190px' });
      s.dots = [...s.bubble.querySelectorAll('i')];
      s.watch = el('div', 'abs', e, `<div style="display:flex;align-items:center;gap:12px;padding:12px 22px;border-radius:999px;background:rgba(217,59,59,0.95);box-shadow:0 12px 30px rgba(217,59,59,.45);font:800 30px Inter;color:#fff;white-space:nowrap">${icon('stopwatch-outline', 34)}<span class="num">0:00</span></div>`);
      css(s.watch, { left: '-120px', top: '140px' });
      s.watchText = s.watch.querySelector('span.num');
    } else {
      s.z = el('div', 'abs', e, '<div style="font:800 44px Jakarta;color:#fff;text-shadow:0 4px 14px rgba(0,0,0,.6)">z<span style="font-size:34px">z</span><span style="font-size:26px">z</span></div>');
      css(s.z, { left: '50px', top: '-150px' });
    }
    return s;
  });

  const tableLight = el('div', 'layer', L.table);
  css(tableLight, { background: 'radial-gradient(ellipse 70% 65% at 50% 55%, rgba(255,214,150,0.10), rgba(0,0,0,0) 45%, rgba(0,0,0,0.72) 100%)' });
  const tableTopShade = el('div', 'layer', L.table);
  css(tableTopShade, { background: 'linear-gradient(180deg, rgba(5,6,9,0.9) 0%, rgba(5,6,9,0.55) 22%, rgba(5,6,9,0) 42%)' });

  // ---------- headlines ----------
  /** Animated multi-line headline. lines: [{ text, at, grad?, size? }]; out: exit time. */
  function headline(parent, { x, y, size = 96, lines, out, align = 'left', color = '#fff', width }) {
    const box = el('div', 'headline', parent);
    css(box, { left: `${x}px`, top: `${y}px`, fontSize: `${size}px`, color, textAlign: align });
    if (width) css(box, { width: `${width}px`, marginLeft: align === 'center' ? `${-width / 2}px` : 0 });
    const ls = lines.map((ln) => {
      const line = el('div', 'line', box);
      if (ln.size) line.style.fontSize = `${ln.size}px`;
      const words = ln.text.split(' ').map((w, i, arr) => {
        const s = el('span', `w${ln.grad ? ' grad' : ''}`, line);
        s.textContent = w;
        if (i < arr.length - 1) line.appendChild(document.createTextNode(' '));
        return s;
      });
      return { ...ln, words };
    });
    return {
      box,
      update(t) {
        let any = false;
        for (const ln of ls) {
          ln.words.forEach((w, i) => {
            const st = ln.at + i * (ln.stagger ?? 0.07);
            const e = E.out4(prog(t, st, st + 0.6));
            const o = out !== undefined ? E.in2(prog(t, out + i * 0.03, out + 0.35 + i * 0.03)) : 0;
            const op = e * (1 - o);
            if (op > 0.001) any = true;
            w.style.opacity = op;
            w.style.transform = `translateY(${(1 - e) * 0.55 * (ln.size || size) - o * 40}px) scale(${lerp(0.94, 1, e)})`;
            w.style.filter = e < 1 ? `blur(${(1 - e) * 14}px)` : 'none';
          });
        }
        box.style.visibility = any ? 'visible' : 'hidden';
      },
    };
  }
  function kicker(parent, { x, y, text, iconName, at, out, align = 'left' }) {
    const k = el('div', 'kicker', parent, `${iconName ? icon(iconName, 24) : ''}<span>${text}</span>`);
    css(k, { left: `${x}px`, top: `${y}px` });
    return {
      update(t) {
        const e = E.out4(prog(t, at, at + 0.5));
        const o = out !== undefined ? E.in2(prog(t, out, out + 0.3)) : 0;
        show(k, e * (1 - o));
        const dx = align === 'center' ? '-50%' : '0px';
        k.style.transform = `translate(${dx}, ${(1 - e) * 24 - o * 20}px)`;
      },
    };
  }

  // ---------- scene 1 copy ----------
  const s1a = headline(L.heads, { x: 960, y: 92, size: 104, align: 'center', width: 1700, out: 1.8,
    lines: [{ text: 'Game night.', at: 0.55 }, { text: 'Great friends.', at: 1.35, grad: true }] });
  const s1b = headline(L.heads, { x: 960, y: 92, size: 96, align: 'center', width: 1800, out: 4.3,
    lines: [{ text: 'And that one player…', at: 2.17 }, { text: 'who takes forever.', at: 3.1, grad: true }] });

  // ---------- scene 2: logo ----------
  const logoWrap = el('div', 'abs', L.logo);
  css(logoWrap, { left: 0, top: 0, width: `${W}px`, height: `${H}px` });
  const rays = el('div', 'abs', logoWrap);
  css(rays, { left: '460px', top: '-140px', width: '1000px', height: '1000px', borderRadius: '50%',
    background: 'repeating-conic-gradient(from 0deg, rgba(79,140,255,0.10) 0deg 6deg, rgba(79,140,255,0) 6deg 18deg)',
    maskImage: 'radial-gradient(circle, #000 0%, rgba(0,0,0,.6) 35%, transparent 70%)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, rgba(0,0,0,.6) 35%, transparent 70%)' });
  const logoSvgHTML = (id) => `<svg viewBox="0 0 100 100" width="100%" height="100%" style="overflow:visible">
    <defs>
      <linearGradient id="lg${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1F2A44"/><stop offset="1" stop-color="#0E1220"/></linearGradient>
      <linearGradient id="sw${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7FB0FF"/><stop offset="1" stop-color="#3D74F0"/></linearGradient>
    </defs>
    <rect class="lbg" x="0" y="0" width="100" height="100" rx="23" fill="url(#lg${id})" stroke="rgba(255,255,255,0.08)" stroke-width="0.6"/>
    <g transform="translate(50 50) scale(0.82) translate(-50 -52)">
      <g class="lbtn"><rect x="43" y="10" width="14" height="8" rx="3" fill="#F4F5F7"/><rect x="47" y="15" width="6" height="8" fill="#F4F5F7"/></g>
      <circle class="lring" cx="50" cy="56" r="31" fill="none" stroke="#F4F5F7" stroke-width="7" stroke-linecap="round" transform="rotate(-90 50 56)" pathLength="100" stroke-dasharray="100 100"/>
      <path class="lsweep" d="" fill="url(#sw${id})"/>
      <circle class="ldot" cx="50" cy="56" r="4.5" fill="#F4F5F7"/>
    </g></svg>`;
  function makeLogo(parent, id) {
    const box = el('div', 'abs', parent, logoSvgHTML(id));
    return { box, bg: box.querySelector('.lbg'), btn: box.querySelector('.lbtn'), ring: box.querySelector('.lring'), sweep: box.querySelector('.lsweep'), dot: box.querySelector('.ldot') };
  }
  /** Draws the dial's blue sector: from 12 o'clock clockwise by `frac` of 3/4 turn (as on the app icon). */
  function sweepPath(frac) {
    const a = (Math.PI * 2 * 0.75) * clamp(frac);
    if (a <= 0.001) return '';
    const r = 24, cx = 50, cy = 56, x = cx + r * Math.sin(a), y = cy - r * Math.cos(a);
    return `M${cx} ${cy} L${cx} ${cy - r} A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${x.toFixed(3)} ${y.toFixed(3)} Z`;
  }
  function animateLogo(lg, t, t0) {
    const ringP = E.inOut3(prog(t, t0, t0 + 0.55));
    lg.ring.setAttribute('stroke-dasharray', `${(ringP * 100).toFixed(2)} 100`);
    lg.ring.style.opacity = ringP > 0.002 ? 1 : 0; // a zero-length dash still draws a round cap
    lg.sweep.setAttribute('d', sweepPath(E.out3(prog(t, t0 + 0.3, t0 + 0.95))));
    const b = prog(t, t0 + 0.45, t0 + 0.95);
    lg.btn.style.transform = `translateY(${(1 - E.outBack(b, 2.4)) * -16}px)`;
    lg.btn.style.opacity = b > 0 ? 1 : 0;
    const d = E.outBack(prog(t, t0 + 0.8, t0 + 1.1), 3);
    lg.dot.setAttribute('r', (4.5 * d).toFixed(3));
    lg.bg.style.opacity = E.out3(prog(t, t0, t0 + 0.4));
  }
  const logo1 = makeLogo(logoWrap, 'a');
  css(logo1.box, { left: '780px', top: '120px', width: '360px', height: '360px', filter: 'drop-shadow(0 40px 80px rgba(79,140,255,0.35))' });
  const title1 = headline(logoWrap, { x: 960, y: 520, size: 170, align: 'center', width: 1600, out: 8.05,
    lines: [{ text: 'Game Timer', at: 5.2, stagger: 0.12 }] });
  const tag1 = headline(logoWrap, { x: 960, y: 730, size: 54, align: 'center', width: 1600, out: 8.0, color: '#B6C0D4',
    lines: [{ text: 'The turn timer for every board game.', at: 5.85, stagger: 0.13 }] });
  tag1.box.style.fontFamily = 'Inter'; tag1.box.style.fontWeight = '600'; tag1.box.style.letterSpacing = '-0.5px';

  // ---------- phone ----------
  const phoneShadow = el('div', 'abs', L.phoneLayer);
  css(phoneShadow, { left: 0, top: 0, width: '600px', height: '1000px', borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(0,0,0,0.65), rgba(0,0,0,0))' });
  const phone = el('div', 'phone', L.phoneLayer);
  el('div', 'phone-body', phone);
  [[-3, 190, 90], [-3, 300, 64], [416, 250, 110]].forEach(([x, y, hgt]) => css(el('div', 'phone-btn', phone), { left: `${x}px`, top: `${y}px`, height: `${hgt}px` }));
  el('div', 'phone-bezel', phone);
  const screen = el('div', 'phone-screen', phone);
  el('div', 'phone-island', screen);
  const gloss = el('div', 'phone-gloss', phone);
  const phoneGlow = el('div', 'abs', phone);
  css(phoneGlow, { inset: '-30px', borderRadius: '90px', pointerEvents: 'none', zIndex: -1 });

  // Status bar on every app screen.
  function statusBar(parent, dark) {
    const s = el('div', 'abs', parent, `<span style="font-weight:700;font-size:16px">9:41</span><span style="display:flex;gap:6px;align-items:center"><i style="width:18px;height:11px;border-radius:2px;border:1.5px solid currentColor;display:block;position:relative"><i style="position:absolute;left:1.5px;top:1.5px;width:11px;height:5px;background:currentColor;display:block;border-radius:1px"></i></i></span>`);
    css(s, { left: '34px', right: '32px', top: '22px', height: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: dark ? '#111' : '#fff', zIndex: 40 });
    return s;
  }

  // Timer face (one player's full-screen view). Two faces cross-wipe on a tap.
  function makeFace(parent) {
    const f = el('div', 'app', parent);
    statusBar(f);
    const blink = el('div', 'layer', f); css(blink, { background: 'rgba(0,0,0,0.35)' });
    const top = el('div', 'tf-top', f, `<div class="tf-ib">${icon('close', 26)}</div><div class="tf-title"><b>Rummikub</b><span>Round 1</span></div><div class="tf-ib">${icon('sync', 24)}</div><div class="tf-ib" style="opacity:.35">${icon('arrow-undo', 24)}</div><div class="pause-pill">${icon('pause', 20)}<span>Pause</span></div>`);
    const roundEl = top.querySelector('.tf-title span'); const undoEl = top.querySelectorAll('.tf-ib')[2];
    const main = el('div', 'tf-main', f);
    const name = el('div', 'tf-name', main);
    const clock = el('div', 'tf-clock num', main);
    const hint = el('div', 'tf-hint', main);
    el('div', 'tf-track', f);
    const bar = el('div', 'tf-progress', f);
    const queue = el('div', 'tf-queue', f);
    return {
      el: f,
      set(s) {
        f.style.background = s.overtime ? '#1C0909' : s.color;
        show(blink, s.blink ? 1 : 0);
        setText(name, s.name);
        setText(clock, fmt(s.ms));
        clock.style.color = s.overtime ? '#FF5A55' : '#fff';
        setText(hint, s.overtime ? 'Time is up! Tap when done' : 'Tap anywhere to end your turn');
        setText(roundEl, `Round ${s.round || 1}`);
        undoEl.style.opacity = s.undo ? 1 : 0.35;
        bar.style.width = `${clamp(s.progress) * 100}%`;
        setHTML(queue, s.queue.map((q, i) => `<div class="chip"><i style="background:${q.color}"></i><div><b>${i === 0 ? 'Next: ' : ''}${q.name}</b><span>${q.sub}</span></div></div>`).join(''));
      },
    };
  }
  const timerApp = el('div', 'app', screen);
  const faceA = makeFace(timerApp), faceB = makeFace(timerApp);

  // Game list (home screen).
  const listApp = el('div', 'app', screen);
  listApp.style.background = C.bg;
  statusBar(listApp);
  el('div', 'hdr', listApp, `<span>Game Timer</span><span class="sp"></span>${icon('add-circle-outline', 28)}<span style="width:14px"></span>${icon('settings-outline', 26)}`);
  const search = el('div', 'abs', listApp, `${icon('search', 18, C.faint)}<span style="margin-left:10px;color:${C.faint};font-size:16px">Search games</span>`);
  css(search, { left: '16px', right: '16px', top: '128px', height: '46px', borderRadius: '12px', background: C.surface, display: 'flex', alignItems: 'center', padding: '0 14px', boxSizing: 'border-box' });
  const listClip = el('div', 'abs', listApp); css(listClip, { left: 0, right: 0, top: '186px', bottom: 0, overflow: 'hidden' });
  const listInner = el('div', 'abs', listClip); css(listInner, { left: '16px', right: '16px', top: '0' });
  const rows = GAMES.map(([n, meta, bank]) => el('div', 'row-item', listInner, `<div class="bdg" style="background:${bank ? '#3A2F5C' : '#1E3557'}">${icon(bank ? 'stopwatch-outline' : 'hourglass-outline', 22)}</div><div style="flex:1"><b>${n}</b><span>${meta}</span></div>${icon('create-outline', 20, C.dim)}`));
  const ROW_H = 76;

  // Setup screen (Rummikub).
  const setupApp = el('div', 'app', screen);
  setupApp.style.background = C.bg;
  statusBar(setupApp);
  el('div', 'hdr', setupApp, `${icon('arrow-back', 26)}<span style="margin-left:14px">Rummikub</span><span class="sp"></span>${icon('create-outline', 24)}`);
  const setupClip = el('div', 'abs', setupApp); css(setupClip, { left: 0, right: 0, top: '124px', bottom: 0, overflow: 'hidden' });
  const setupScroll = el('div', 'abs', setupClip); css(setupScroll, { left: '16px', right: '16px', top: '4px' });
  setupScroll.innerHTML = `
    <div style="color:${C.dim};font-size:14px;margin:0 4px 14px">Official rule: 1 minute per turn</div>
    <div class="sec-title">Timer</div>
    <div class="card" style="padding:12px 16px 14px;margin-bottom:22px">
      <div class="seg"><div class="on">Time per turn</div><div>Chess clock</div></div>
      <div style="display:flex;align-items:center;margin:14px 0 10px"><b style="flex:1;font-size:16px;font-weight:600">Time per turn</b>
        <div class="stepper"><div class="sb">${icon('remove', 22)}</div><div class="sv" id="tval">1 min</div><div class="sb" id="tplus">${icon('add', 22)}</div></div></div>
      <div class="chips" id="tchips">${['15 s', '30 s', '45 s', '1 min', '1 min 30 s', '2 min', '3 min', '5 min'].map((c) => `<div class="pchip">${c}</div>`).join('')}</div>
    </div>
    <div class="sec-title"><span id="pcount">Players (4)</span><span style="color:${C.accent};letter-spacing:0;text-transform:none">${icon('shuffle', 16)} Shuffle order</span></div>
    <div class="card" style="padding:4px 16px" id="pcard">
      <div style="display:flex;align-items:center;height:64px"><b style="flex:1;font-size:16px;font-weight:600">Number of players</b>
        <div class="stepper"><div class="sb">${icon('remove', 22)}</div><div class="sv" id="pval">4</div><div class="sb" id="pplus">${icon('add', 22)}</div></div></div>
      ${[...PLAYERS, { name: 'Eve', color: P.eve }].map((p, i) => `<div class="prow" ${i === 4 ? 'id="evebox" style="overflow:hidden"' : ''}><span class="o">${i + 1}</span><span class="d" style="background:${p.color}"></span><span class="n">${p.name}</span><span class="a">${icon('chevron-up', 18)}</span><span class="a">${icon('chevron-down', 18)}</span></div>`).join('')}
    </div>`;
  const tval = setupApp.querySelector('#tval'), tplus = setupApp.querySelector('#tplus'), tchips = [...setupApp.querySelectorAll('#tchips .pchip')];
  const pval = setupApp.querySelector('#pval'), pplus = setupApp.querySelector('#pplus'), pcount = setupApp.querySelector('#pcount'), evebox = setupApp.querySelector('#evebox');
  const setupFooter = el('div', 'abs', setupApp, `<div style="height:52px;border-radius:12px;background:${C.accent};display:flex;align-items:center;justify-content:center;gap:10px;font-weight:700;font-size:16px">${icon('play', 18)} Start game</div>`);
  css(setupFooter, { left: 0, right: 0, bottom: 0, padding: '14px 16px 30px', background: C.bg, borderTop: '1px solid #2E3340' });

  // Chess clock split screen.
  const splitApp = el('div', 'app', screen);
  splitApp.style.background = C.bg;
  function half(rotated) {
    const hEl = el('div', 'abs', splitApp);
    css(hEl, { left: 0, right: 0, height: '50%', top: rotated ? 0 : '50%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', transform: rotated ? 'rotate(180deg)' : 'none', overflow: 'hidden' });
    const nm = el('div', '', hEl); css(nm, { fontSize: '28px', fontWeight: 800 });
    const ck = el('div', 'num', hEl); css(ck, { fontSize: '96px', fontWeight: 800, letterSpacing: '-2px', lineHeight: 1.05 });
    const ht = el('div', '', hEl); css(ht, { fontSize: '16px', fontWeight: 600, marginTop: '10px' });
    return { hEl, nm, ck, ht };
  }
  const hTop = half(true), hBot = half(false);
  const splitBar = el('div', 'abs', splitApp, `<div class="tf-ib" style="background:#0F1115;border-radius:24px;width:48px;height:48px">${icon('close', 24)}</div><div style="background:#0F1115;padding:6px 14px;border-radius:999px;font-weight:700;font-size:15px">Round 7</div><div class="tf-ib" style="background:#0F1115;border-radius:24px;width:48px;height:48px">${icon('arrow-undo', 22)}</div><div class="pause-pill" style="background:#0F1115">${icon('pause', 20)}<span>Pause</span></div>`);
  css(splitBar, { left: 0, right: 0, top: '50%', height: '52px', marginTop: '-26px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px' });

  // Summary screen.
  const sumApp = el('div', 'app', screen);
  sumApp.style.background = C.bg;
  statusBar(sumApp);
  el('div', 'hdr', sumApp, `${icon('arrow-back', 26)}<span style="margin-left:14px">Game summary</span>`);
  const SUM = [
    { ...PLAYERS[0], total: '9:48', turns: 9, avg: '1:05', ms: 588 },
    { ...PLAYERS[1], total: '18:31', turns: 9, avg: '2:03', ms: 1111 },
    { ...PLAYERS[2], total: '10:02', turns: 9, avg: '1:07', ms: 602 },
    { ...PLAYERS[3], total: '8:51', turns: 9, avg: '0:59', ms: 531 },
  ];
  const sumBody = el('div', 'abs', sumApp); css(sumBody, { left: '16px', right: '16px', top: '128px' });
  sumBody.innerHTML = `<div class="card" style="padding:16px;margin-bottom:12px;text-align:center"><div style="font-size:19px;font-weight:800;margin-bottom:10px">Rummikub</div>
    <div style="display:flex">${[['47:12', 'Duration'], ['9', 'Rounds'], ['36', 'Turns']].map(([v, l]) => `<div style="flex:1"><div class="num" style="font-size:22px;font-weight:800">${v}</div><div style="font-size:11px;color:${C.dim};letter-spacing:.6px;text-transform:uppercase;margin-top:2px">${l}</div></div>`).join('')}</div></div>
    ${SUM.map((p) => `<div class="card sumcard" style="padding:14px 16px;margin-bottom:10px"><div style="display:flex;align-items:center"><i style="width:16px;height:16px;border-radius:8px;background:${p.color};display:block;margin-right:8px"></i><b style="flex:1;font-size:17px">${p.name}</b><b class="num" style="font-size:17px">${p.total}</b></div>
      <div style="height:6px;border-radius:3px;background:${C.surfaceAlt};margin:12px 0;overflow:hidden"><div class="sbar" style="height:6px;border-radius:3px;background:${p.color};width:0"></div></div>
      <div style="display:flex;font-size:12px;color:${C.faint}"><div style="flex:1">Turns<div class="num" style="color:#fff;font-size:15px;font-weight:600;margin-top:2px">${p.turns}</div></div><div style="flex:1">Average<div class="num" style="color:#fff;font-size:15px;font-weight:600;margin-top:2px">${p.avg}</div></div><div style="flex:1">Longest<div class="num" style="color:#fff;font-size:15px;font-weight:600;margin-top:2px">${p.name === 'Ben' ? '4:12' : '1:58'}</div></div></div></div>`).join('')}`;
  const sbars = [...sumBody.querySelectorAll('.sbar')], sumCards = [...sumBody.querySelectorAll('.sumcard')];

  // Touch indicator.
  const touch = el('div', 'abs', screen);
  css(touch, { width: '64px', height: '64px', marginLeft: '-32px', marginTop: '-32px', borderRadius: '32px', background: 'rgba(255,255,255,0.55)', border: '3px solid rgba(255,255,255,0.95)', boxShadow: '0 8px 24px rgba(0,0,0,0.35)', zIndex: 70, boxSizing: 'border-box' });
  const ripple = el('div', 'abs', screen);
  css(ripple, { width: '64px', height: '64px', marginLeft: '-32px', marginTop: '-32px', borderRadius: '32px', border: '4px solid rgba(255,255,255,0.9)', zIndex: 69, boxSizing: 'border-box' });
  /** taps: [{ at, x, y }] in screen coordinates; the finger glides in, presses, and leaves. */
  function drawTouch(t, taps) {
    let shown = false;
    for (const tp of taps) {
      if (t < tp.at - 0.45 || t > tp.at + 0.55) continue;
      shown = true;
      const appear = E.out3(prog(t, tp.at - 0.45, tp.at - 0.15));
      const leave = E.in2(prog(t, tp.at + 0.2, tp.at + 0.5));
      const press = t < tp.at ? E.inOut3(prog(t, tp.at - 0.12, tp.at)) : 1 - E.out3(prog(t, tp.at, tp.at + 0.18));
      const fromX = tp.x + 70, fromY = tp.y + 120;
      css(touch, { left: `${lerp(fromX, tp.x, appear)}px`, top: `${lerp(fromY, tp.y, appear)}px`, transform: `scale(${1 - 0.22 * press})` });
      show(touch, appear * (1 - leave));
      const r = prog(t, tp.at, tp.at + 0.55);
      css(ripple, { left: `${tp.x}px`, top: `${tp.y}px`, transform: `scale(${1 + E.out3(r) * 3.2})` });
      show(ripple, r > 0 && r < 1 ? (1 - r) * 0.9 : 0);
    }
    if (!shown) { show(touch, 0); show(ripple, 0); }
  }

  // ---------- scene copy around the phone ----------
  const k3 = kicker(L.heads, { x: 170, y: 330, text: 'How it works', iconName: 'hand-left', at: 8.9, out: 14.75 });
  const h3a = headline(L.heads, { x: 170, y: 400, size: 104, out: 11.25, lines: [{ text: 'Phone on', at: 8.95 }, { text: 'the table.', at: 9.25, grad: true }] });
  const h3b = headline(L.heads, { x: 170, y: 400, size: 104, out: 14.75, lines: [{ text: 'One tap.', at: 11.62 }, { text: 'Next player.', at: 13.92, grad: true }] });
  const sub3 = headline(L.heads, { x: 172, y: 680, size: 34, out: 14.75, color: '#B6C0D4', lines: [{ text: 'The whole screen is the button.', at: 12.25, stagger: 0.05 }] });
  sub3.box.style.fontFamily = 'Inter'; sub3.box.style.fontWeight = '600'; sub3.box.style.letterSpacing = '0';

  const k4 = kicker(L.heads, { x: 1010, y: 190, text: 'Built in', iconName: 'trophy', at: 15.3, out: 20.75 });
  const h4 = headline(L.heads, { x: 1010, y: 262, size: 90, out: 20.75, lines: [{ text: '20 popular games.', at: 15.3 }, { text: 'Ready to play.', at: 16.25, grad: true }] });
  const count4 = h4.box.querySelector('.w');

  const h5 = headline(L.heads, { x: 170, y: 300, size: 110, out: 24.25, lines: [{ text: 'Your time.', at: 21.15 }, { text: 'Your players.', at: 21.98 }, { text: 'Your games.', at: 22.82, grad: true }] });

  const giant = el('div', 'abs', L.cards);
  css(giant, { left: '600px', top: '560px', font: "800 820px Jakarta", letterSpacing: '-30px', color: '#fff', transform: 'translate(-50%,-50%)', whiteSpace: 'nowrap', lineHeight: 1, textShadow: '0 30px 80px rgba(79,140,255,0.35)' });
  const giantRing = el('div', 'abs', L.cards);
  css(giantRing, { left: '600px', top: '540px', width: '640px', height: '640px', marginLeft: '-320px', marginTop: '-320px', borderRadius: '50%', border: '6px solid rgba(255,255,255,0.12)' });
  const timesUp = el('div', 'abs', L.cards, '<div>Time’s</div><div>up!</div>');
  css(timesUp, { left: '600px', top: '540px', font: "800 250px Jakarta", letterSpacing: '-8px', lineHeight: 0.92, textAlign: 'center', color: '#FF5A55', textShadow: '0 20px 80px rgba(255,60,50,0.55)', transform: 'translate(-50%,-50%)' });

  const k6 = kicker(L.heads, { x: 170, y: 360, text: '2 players', iconName: 'people', at: 28.15, out: 30.3 });
  const h6 = headline(L.heads, { x: 170, y: 432, size: 110, out: 30.3, lines: [{ text: 'Chess clock', at: 28.25 }, { text: 'mode.', at: 28.55, grad: true }] });
  const sub6 = headline(L.heads, { x: 172, y: 690, size: 34, out: 30.3, color: '#B6C0D4', lines: [{ text: 'Each player gets their own time bank.', at: 28.95, stagger: 0.05 }] });
  sub6.box.style.fontFamily = 'Inter'; sub6.box.style.fontWeight = '600'; sub6.box.style.letterSpacing = '0';

  const k7 = kicker(L.heads, { x: 1010, y: 250, text: 'After the game', iconName: 'time-outline', at: 30.75, out: 33.15 });
  const h7 = headline(L.heads, { x: 1010, y: 322, size: 104, out: 33.15, lines: [{ text: 'See who took', at: 30.8 }, { text: 'the longest.', at: 32.25, grad: true }] });

  // Floating game cards (scene 4).
  const CARD_DATA = [
    ['Rummikub', '1 min / turn', 0, 17.5, 1010, 560], ['Catan', '2 min / turn', 0, 18.4, 1380, 560],
    ['Chess', '10 min + 5 s / move', 1, 19.0, 1010, 680], ['Scrabble', '3 min / turn', 0, 19.35, 1380, 680],
    ['Uno', '15 s / turn', 0, 19.7, 1010, 800], ['Ticket to Ride', '1 min / turn', 0, 20.05, 1380, 800],
  ];
  const gcards = CARD_DATA.map(([n, m, bank, at, x, y]) => {
    const c = el('div', 'gcard', L.cards, `<div class="bdg" style="background:${bank ? '#3A2F5C' : '#1E3557'}">${icon(bank ? 'stopwatch-outline' : 'hourglass-outline', 26)}</div><div><b>${n}</b><span>${m}</span></div>`);
    return { c, at, x, y };
  });

  // "New game" card (scene 5).
  const newCard = el('div', 'abs', L.front, `
    <div style="display:flex;align-items:center;gap:12px;font:800 24px Inter;margin-bottom:16px">${icon('add-circle-outline', 28, C.accent)} New game</div>
    <div style="font:700 12px Inter;letter-spacing:.8px;color:${C.dim};margin-bottom:8px">NAME</div>
    <div style="background:${C.surfaceAlt};border-radius:10px;padding:12px 14px;font:500 18px Inter;margin-bottom:14px;border:2px solid ${C.accent}">Seven Wonders<span id="caret" style="display:inline-block;width:2px;height:20px;background:#fff;margin-left:2px;vertical-align:-3px"></span></div>
    <div style="display:flex;justify-content:space-between;align-items:center;font:600 17px Inter;padding:6px 0">Time per turn<b class="num" style="font-weight:800">1 min</b></div>
    <div style="display:flex;justify-content:space-between;align-items:center;font:600 17px Inter;padding:6px 0;color:#fff">Players<b class="num" style="font-weight:800">3–7</b></div>
    <div style="margin-top:14px;height:46px;border-radius:12px;background:${C.accent};display:flex;align-items:center;justify-content:center;gap:8px;font:700 16px Inter">${icon('checkmark', 18)} Create game</div>`);
  css(newCard, { left: '0px', top: '0px', width: '360px', padding: '22px', borderRadius: '24px', background: 'rgba(25,28,35,0.97)', border: '1.5px solid rgba(255,255,255,0.1)', boxShadow: '0 40px 80px rgba(0,0,0,0.55), 0 0 0 1px rgba(79,140,255,0.15)', boxSizing: 'border-box' });
  const caret = newCard.querySelector('#caret');

  // Callout (scene 7).
  const callout = el('div', 'abs', L.front, `
    <div style="display:flex;align-items:center;gap:18px">
      <div style="width:96px;height:96px;border-radius:48px;background:radial-gradient(circle at 35% 30%,#ff7a7a,${P.ben});border:5px solid #fff;display:flex;align-items:center;justify-content:center;font:800 44px Jakarta">B</div>
      <div><div style="font:700 18px Inter;letter-spacing:2px;color:#FFB4B2">🐢 LONGEST THINKER</div><div style="font:800 46px Jakarta;letter-spacing:-1px">Ben</div></div>
      <div class="num" style="margin-left:24px;font:800 64px Jakarta;letter-spacing:-2px;color:#fff">18:31</div>
    </div>`);
  css(callout, { left: '1010px', top: '640px', padding: '26px 34px', borderRadius: '30px', background: 'linear-gradient(135deg, rgba(217,59,59,0.28), rgba(25,28,35,0.95) 60%)', border: '1.5px solid rgba(255,120,120,0.35)', boxShadow: '0 40px 80px rgba(0,0,0,0.5)' });

  // ---------- end card ----------
  const endWrap = el('div', 'abs', L.end);
  css(endWrap, { left: 0, top: 0, width: `${W}px`, height: `${H}px` });
  const endRings = [0, 1, 2].map(() => {
    const r = el('div', 'abs', endWrap);
    css(r, { left: '960px', top: '300px', width: '300px', height: '300px', marginLeft: '-150px', marginTop: '-150px', borderRadius: '50%', border: '3px solid rgba(79,140,255,0.5)' });
    return r;
  });
  const logo2 = makeLogo(endWrap, 'b');
  css(logo2.box, { left: '825px', top: '165px', width: '270px', height: '270px', filter: 'drop-shadow(0 30px 70px rgba(79,140,255,0.45))' });
  const title2 = headline(endWrap, { x: 960, y: 470, size: 150, align: 'center', width: 1600, lines: [{ text: 'Game Timer', at: 33.75, stagger: 0.1 }] });
  const tag2 = headline(endWrap, { x: 960, y: 655, size: 52, align: 'center', width: 1600, out: 36.15, color: '#B6C0D4', lines: [{ text: 'The turn timer for board games.', at: 34.1, stagger: 0.06 }] });
  tag2.box.style.fontFamily = 'Inter'; tag2.box.style.fontWeight = '600'; tag2.box.style.letterSpacing = '-0.5px';
  const yourTurn = headline(endWrap, { x: 960, y: 640, size: 76, align: 'center', width: 1600, lines: [{ text: 'It’s your turn.', at: 36.38, grad: true, stagger: 0.1 }] });
  const pillsRow = el('div', 'abs', endWrap);
  css(pillsRow, { left: '960px', top: '800px', transform: 'translateX(-50%)', display: 'flex', gap: '18px' });
  const PILLS = [['Free', 'heart', 34.82], ['Offline', 'cloud-offline-outline', 35.38], ['No ads', 'ban-outline', 35.88], ['English · Français', 'language-outline', 36.2]];
  const pills = PILLS.map(([txt, ic, at]) => {
    const p = el('div', '', pillsRow, `${icon(ic, 26)}<span>${txt}</span>`);
    css(p, { display: 'flex', alignItems: 'center', gap: '12px', padding: '14px 26px', borderRadius: '999px', font: '700 28px Inter', background: 'rgba(255,255,255,0.06)', border: '1.5px solid rgba(255,255,255,0.16)', whiteSpace: 'nowrap' });
    return { p, at };
  });
  const getIt = el('div', 'abs', endWrap, `${icon('logo-github', 30)}<span>Free download for Android · <b style="color:#fff">github.com/lobetb/GameTimer</b></span>`);
  css(getIt, { left: '960px', top: '945px', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: '14px', font: '500 26px Inter', color: '#9AA1AE', whiteSpace: 'nowrap' });

  // ---------- fx overlay: flash, vignette, grain ----------
  const flash = el('div', 'layer', L.fx); css(flash, { background: '#fff' });
  const vignette = el('div', 'layer', L.fx); css(vignette, { background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)' });
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = grainCanvas.height = 256;
  (() => {
    const g = grainCanvas.getContext('2d'), d = g.createImageData(256, 256), r = rng(11);
    for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
  })();
  const grain = el('div', 'abs', L.fx);
  css(grain, { left: '-256px', top: '-256px', width: `${W + 512}px`, height: `${H + 512}px`, backgroundImage: `url(${grainCanvas.toDataURL()})`, opacity: 0.045, mixBlendMode: 'overlay' });
  const fade = el('div', 'layer', L.fx); css(fade, { background: '#000' });

  // ---------- phone choreography ----------
  // Pose: x, y (center on stage), s (scale), rx, ry, rz (degrees).
  const POSE = [
    [8.5, { x: 1250, y: 1650, s: 0.92, rx: 52, ry: 0, rz: -14 }],
    [9.45, { x: 1250, y: 575, s: 0.92, rx: 46, ry: 0, rz: -7 }, E.out4],
    [10.2, { x: 1250, y: 575, s: 0.92, rx: 46, ry: 0, rz: -7 }],
    [11.1, { x: 1240, y: 545, s: 1.0, rx: 10, ry: -8, rz: -1.5 }, E.inOut4],
    [14.7, { x: 1250, y: 545, s: 1.0, rx: 8, ry: -10, rz: -1 }],
    [15.55, { x: 560, y: 545, s: 1.0, rx: 0, ry: 16, rz: 0 }, E.inOut4],
    [20.6, { x: 590, y: 545, s: 1.0, rx: -2, ry: 12, rz: 0 }],
    [21.3, { x: 1310, y: 545, s: 1.0, rx: 0, ry: -16, rz: 0 }, E.inOut4],
    [24.1, { x: 1290, y: 545, s: 1.0, rx: 2, ry: -12, rz: 0 }],
    [24.75, { x: 1260, y: 545, s: 1.04, rx: 0, ry: -10, rz: 0 }, E.inOut4],
    [27.55, { x: 1250, y: 545, s: 1.05, rx: 0, ry: -8, rz: 0 }],
    [28.35, { x: 1310, y: 545, s: 1.02, rx: 0, ry: -14, rz: 0 }, E.inOut4],
    [30.0, { x: 1290, y: 545, s: 1.02, rx: 0, ry: -12, rz: 0 }],
    [30.75, { x: 590, y: 545, s: 1.0, rx: 0, ry: 14, rz: 0 }, E.inOut4],
    [33.2, { x: 610, y: 545, s: 1.0, rx: 0, ry: 10, rz: 0 }],
    [33.75, { x: 760, y: -700, s: 0.85, rx: -35, ry: 20, rz: 14 }, E.in3],
  ];

  const timeline = (t) => {
    // Which screen is in the phone.
    const flipT = 27.95;
    return t < 15.25 ? 'timer' : t < 21.0 ? 'list' : t < 24.6 ? 'setup' : t < flipT ? 'timer' : t < 30.6 ? 'split' : 'summary';
  };

  function poseAt(t) {
    const p = track(t, POSE);
    // Flip-swap into the chess clock: rotate out to the edge, swap screens, rotate back in.
    let extra = 0;
    if (t > 27.55 && t < 28.35) extra = t < 27.95 ? E.in3(prog(t, 27.55, 27.95)) * 90 : -90 + E.out4(prog(t, 27.95, 28.45)) * 90;
    // Idle float.
    const fl = Math.sin(t * 1.3) * 6, fr = Math.sin(t * 0.9) * 1.2;
    return { ...p, y: p.y + fl, ry: p.ry + extra + fr };
  }

  // ---------- renderAt ----------
  let lastT = -1;
  function renderAt(t) {
    t = clamp(t, 0, DURATION);
    lastT = t;

    // Background glow follows the action.
    const glow = { amount: 0, x: 960, y: 380, r: 900, rgb: '79,140,255' };
    glow.amount = Math.max(prog(t, 4.4, 5.0) * (1 - prog(t, 8.0, 8.6)), prog(t, 33.5, 34.2));
    if (t > 26.5 && t < 28.3) { glow.amount = 0.9 * (1 - prog(t, 27.6, 28.3)); glow.rgb = '240,70,60'; glow.y = 540; }
    drawBg(t, glow);

    // --- table (scene 1 + 3) ---
    const tableOn = t < 4.65 || (t > 8.35 && t < 15.4);
    show(L.table, tableOn ? (t < 4.65 ? 1 - prog(t, 4.45, 4.65) : prog(t, 8.35, 8.75) * (1 - prog(t, 15.0, 15.4))) : 0);
    if (tableOn) {
      let cam;
      if (t < 4.65) {
        cam = track(t, [[0, { s: 1.0, x: 0, y: 30, r: -2 }], [2.0, { s: 1.06, x: 0, y: 0, r: -1 }, E.inOut3], [4.5, { s: 1.24, x: -290, y: -40, r: 0.5 }, E.inOut3]]);
      } else {
        cam = track(t, [[8.35, { s: 1.25, x: 120, y: 0, r: 3 }], [10.5, { s: 1.12, x: 60, y: 0, r: 1 }, E.out3], [15.4, { s: 1.08, x: 40, y: 0, r: 0 }]]);
      }
      tableCam.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.s}) rotate(${cam.r}deg)`;
      const scene3 = t > 8;
      tableCam.style.filter = scene3 ? `blur(${lerp(9, 5, prog(t, 8.5, 10.5))}px) brightness(0.7)` : 'none';
      tableTopShade.style.opacity = scene3 ? 0.3 : 1;
      for (const s of seats) {
        const i = seats.indexOf(s);
        const a = scene3 ? 0 : E.outBack(prog(t, 1.35 + i * 0.12, 1.85 + i * 0.12), 2);
        s.el.style.transform = `scale(${a})`;
        s.el.style.visibility = a > 0.01 ? 'visible' : 'hidden';
        if (s.slow) {
          const focus = prog(t, 2.1, 2.5);
          s.av.style.filter = `drop-shadow(0 0 ${30 * focus}px rgba(255,90,85,${0.9 * focus}))`;
          const b = E.outBack(prog(t, 2.2, 2.6), 2.2);
          s.bubble.style.transform = `scale(${b})`; s.bubble.style.transformOrigin = '90% 100%';
          s.bubble.style.visibility = b > 0.01 ? 'visible' : 'hidden';
          s.dots.forEach((d, k) => { d.style.transform = `translateY(${-8 * Math.max(0, Math.sin(t * 7 - k * 0.9))}px)`; });
          const w = E.outBack(prog(t, 2.9, 3.25), 2);
          s.watch.style.transform = `scale(${w})`; s.watch.style.visibility = w > 0.01 ? 'visible' : 'hidden';
          // The "still thinking" stopwatch runs faster and faster.
          const secs = Math.floor(60 * 7 * Math.pow(prog(t, 2.9, 4.5), 1.6) + 47);
          setText(s.watchText, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`);
        } else {
          const z = s.noZ ? 0 : prog(t, 3.0 + s.sleep * 0.6, 4.4);
          s.z.style.opacity = z > 0 ? Math.min(1, z * 4) * (0.6 + 0.4 * Math.sin(t * 4)) : 0;
          s.z.style.transform = `translate(${z * 20}px, ${-z * 40}px)`;
          s.av.style.opacity = t > 2.1 ? lerp(1, 0.55, prog(t, 2.1, 2.6)) : 1;
        }
      }
    }
    s1a.update(t); s1b.update(t);

    // --- logo scene ---
    const logoOn = t > 4.4 && t < 8.7;
    show(L.logo, logoOn ? 1 - prog(t, 8.15, 8.6) : 0);
    if (logoOn) {
      animateLogo(logo1, t, 4.52);
      const pulse = 1 + 0.04 * E.out3(prog(t, 5.3, 5.6)) * (1 - prog(t, 5.6, 6.2));
      const exit = E.in3(prog(t, 8.05, 8.6));
      logo1.box.style.transform = `translateY(${E.out4(prog(t, 4.5, 5.2)) * 0 + (1 - E.out4(prog(t, 4.5, 5.1))) * 60}px) scale(${(0.6 + 0.4 * E.outBack(prog(t, 4.5, 5.1), 1.4)) * pulse * (1 + exit * 2.5)}) rotate(${(1 - E.out4(prog(t, 4.5, 5.2))) * -25}deg)`;
      logo1.box.style.opacity = 1 - exit;
      rays.style.transform = `rotate(${t * 9}deg) scale(${0.8 + 0.4 * E.out3(prog(t, 4.5, 6))})`;
      rays.style.opacity = E.out3(prog(t, 4.5, 5.2));
      logoWrap.style.transform = `scale(${1 + 0.035 * prog(t, 4.5, 8.2) + exit * 0.25})`;
      logoWrap.style.filter = exit > 0 ? `blur(${exit * 16}px)` : 'none';
    }
    title1.update(t); tag1.update(t);

    // --- phone ---
    const phoneOn = t > 8.45 && t < 33.8;
    show(L.phoneLayer, phoneOn ? 1 : 0);
    if (phoneOn) {
      const p = poseAt(t);
      const shake = t > 26.6 && t < 27.2 ? (1 - prog(t, 26.6, 27.2)) * 10 * Math.sin(t * 90) : 0;
      phone.style.transform = `translate(${p.x - 209 + shake}px, ${p.y - 436}px) rotateX(${p.rx}deg) rotateY(${p.ry}deg) rotateZ(${p.rz}deg) scale(${p.s})`;
      // Contact shadow on the table.
      const shadowA = t < 15.2 ? prog(t, 8.9, 9.45) * (1 - prog(t, 10.2, 11.1) * 0.6) * (1 - prog(t, 14.7, 15.2)) : 0;
      phoneShadow.style.opacity = shadowA;
      phoneShadow.style.transform = `translate(${p.x - 300 + 30}px, ${p.y - 500 + 40}px) rotateX(${p.rx}deg) rotateZ(${p.rz}deg) scale(${p.s * 1.05})`;
      gloss.style.background = `linear-gradient(${115 + p.ry * 0.8}deg, rgba(255,255,255,0) ${30 + p.ry}%, rgba(255,255,255,0.10) ${45 + p.ry}%, rgba(255,255,255,0) ${62 + p.ry}%)`;
      const redGlow = t > 26.6 && t < 28 ? (1 - prog(t, 27.3, 27.9)) : 0;
      phoneGlow.style.boxShadow = redGlow > 0 ? `0 0 ${120 * redGlow}px ${30 * redGlow}px rgba(240,70,60,${0.55 * redGlow})` : '0 0 120px 10px rgba(79,140,255,0.12)';

      const which = timeline(t);
      show(timerApp, which === 'timer' ? 1 : 0);
      show(listApp, which === 'list' ? 1 : 0);
      show(setupApp, which === 'setup' ? 1 : 0);
      show(splitApp, which === 'split' ? 1 : 0);
      show(sumApp, which === 'summary' ? 1 : 0);
      const taps = [];

      if (which === 'timer' && t < 20) {
        // Scene 3: Ana → Ben → Cleo.
        const tap1 = 11.6, tap2 = 13.92;
        const st = (i, since, startMs) => {
          const pl = PLAYERS[i], ms = startMs - (t - since) * 1000;
          const q = [1, 2, 3].map((k) => PLAYERS[(i + k) % 4]).map((x, k) => ({ ...x, sub: `${['0:13', '0:00', '0:00', '0:00'][(i + k + 1) % 4]} played` }));
          return { name: pl.name, color: pl.color, ms, progress: ms / 60000, queue: q, undo: i > 0 };
        };
        const a = t < tap2 ? st(0, 8.5, 47000) : st(1, tap1, 60000);
        const b = t < tap2 ? st(1, tap1, 60000) : st(2, tap2, 60000);
        const tapAt = t < tap2 ? tap1 : tap2;
        if (t < tap2) { a.ms = t < tap1 ? a.ms : 47000 - (tap1 - 8.5) * 1000; }
        else { a.ms = 60000 - (tap2 - tap1) * 1000; }
        faceA.set(a); faceB.set(b);
        const w = E.inOut3(prog(t, tapAt, tapAt + 0.5));
        const tx = tapAt === tap1 ? 200 : 185, ty = tapAt === tap1 ? 470 : 520;
        faceB.el.style.clipPath = `circle(${w * 1000}px at ${tx}px ${ty}px)`;
        show(faceB.el, t >= tapAt ? 1 : 0);
        if (t < tap1) show(faceB.el, 0);
        taps.push({ at: tap1, x: 200, y: 470 }, { at: tap2, x: 185, y: 520 });
      } else if (which === 'timer') {
        // Scene 6: the last seconds of Ana's turn.
        const zero = 26.6;
        const ms = 3000 - (t - (zero - 3)) * 1000;
        const over = ms <= 0;
        const sec = Math.ceil(ms / 1000);
        faceA.set({ name: 'Ana', color: P.ana, ms: Math.min(ms, 3999), progress: ms / 60000, overtime: over, blink: !over && sec % 2 === 0 && ms < 10000, round: 4, undo: true,
          queue: [{ ...PLAYERS[1], sub: '14:02 played' }, { ...PLAYERS[2], sub: '7:40 played' }, { ...PLAYERS[3], sub: '6:58 played' }] });
        show(faceB.el, 0);
        faceA.el.style.clipPath = 'none';
      }

      if (which === 'list') {
        const rowCenter = (i) => i * ROW_H + 34 - 300;
        const scroll = track(t, [[15.25, 0], [17.25, rowCenter(11), E.inOut4], [18.05, rowCenter(11)], [18.45, rowCenter(3), E.inOut4], [19.3, rowCenter(3)], [20.9, rowCenter(7), E.inOut3]]);
        listInner.style.transform = `translateY(${-Math.max(0, scroll)}px)`;
        rows.forEach((r, i) => {
          const hi = i === 11 ? prog(t, 17.3, 17.55) * (1 - prog(t, 18.05, 18.3)) : i === 3 ? prog(t, 18.3, 18.55) * (1 - prog(t, 19.3, 19.6)) : 0;
          r.style.transform = `scale(${1 + 0.05 * E.out3(hi)})`;
          r.style.boxShadow = hi > 0 ? `0 0 0 ${2.5 * hi}px ${C.accent}, 0 12px 30px rgba(79,140,255,${0.45 * hi})` : 'none';
          r.style.background = hi > 0 ? `rgba(35,45,70,${0.6 + 0.4 * hi})` : C.surface;
          r.style.position = 'relative'; r.style.zIndex = hi > 0 ? 2 : 1;
        });
        // The highlighted row is centred 300px below the top of the list.
        taps.push({ at: 17.45, x: 200, y: 186 + 300 });
      }

      if (which === 'setup') {
        const chipAt = 21.5, plusAt = 22.25;
        const timeVal = t < chipAt ? '1 min' : '1 min 30 s';
        setText(tval, timeVal);
        tchips.forEach((c, i) => c.classList.toggle('on', i === (t < chipAt ? 3 : 4)));
        const added = t >= plusAt;
        setText(pval, added ? '5' : '4'); setText(pcount, `Players (${added ? 5 : 4})`);
        const grow = E.out4(prog(t, plusAt, plusAt + 0.4));
        css(evebox, { height: `${56 * grow}px`, opacity: grow, borderTopWidth: grow > 0 ? '1px' : '0' });
        const sc = track(t, [[21.0, 0], [21.85, 0], [22.15, 105, E.inOut3]]);
        setupScroll.style.transform = `translateY(${-sc}px)`;
        const pop = (e, at) => { const k = prog(t, at - 0.02, at + 0.25); e.style.transform = `scale(${1 + 0.12 * Math.sin(k * Math.PI)})`; };
        pop(tval, chipAt); pop(pval, plusAt);
        tplus.style.background = '#232733';
        pplus.style.background = t > plusAt - 0.08 && t < plusAt + 0.2 ? C.accent : '#232733';
        // chip "1 min 30 s" sits at ~ (78, 362) in screen coords; players "+" at ~ (347, 485 - scroll)
        taps.push({ at: chipAt, x: 86, y: 128 + 216 + 44 }, { at: plusAt, x: 347, y: 128 + 300 + 32 + 4 - 105 });
      }

      if (which === 'split') {
        const tapAt = 29.35;
        const anaMs = t < tapAt ? 238000 - (t - 27.95) * 1000 : 238000 - (tapAt - 27.95) * 1000 + 5000;
        const benMs = t < tapAt ? 252000 : 252000 - (t - tapAt) * 1000;
        const topActive = t >= tapAt;
        const w = E.inOut3(prog(t, tapAt, tapAt + 0.4));
        hTop.hEl.style.background = topActive ? `color-mix(in srgb, ${P.ben} ${w * 100}%, ${C.surface})` : C.surface;
        hBot.hEl.style.background = topActive ? `color-mix(in srgb, ${P.ana} ${(1 - w) * 100}%, ${C.surface})` : P.ana;
        setText(hTop.nm, 'Ben'); setText(hBot.nm, 'Ana');
        setText(hTop.ck, fmt(benMs)); setText(hBot.ck, fmt(anaMs));
        const dim = '#9AA1AE';
        hTop.nm.style.color = hTop.ck.style.color = topActive ? '#fff' : dim;
        hBot.nm.style.color = hBot.ck.style.color = topActive ? dim : '#fff';
        setText(hTop.ht, topActive ? 'Tap when your turn is over' : 'Played 5:48');
        setText(hBot.ht, topActive ? 'Played 6:02' : 'Tap when your turn is over');
        hTop.ht.style.color = topActive ? 'rgba(255,255,255,.85)' : '#666D7A';
        hBot.ht.style.color = topActive ? '#666D7A' : 'rgba(255,255,255,.85)';
        taps.push({ at: tapAt, x: 200, y: 640 });
      }

      if (which === 'summary') {
        sbars.forEach((b, i) => { b.style.width = `${(SUM[i].ms / 1111) * 100 * E.out4(prog(t, 30.95 + i * 0.12, 31.75 + i * 0.12))}%`; });
        sumCards.forEach((c, i) => {
          const hi = i === 1 ? prog(t, 32.3, 32.6) : 0;
          c.style.boxShadow = hi > 0 ? `0 0 0 ${2.5 * hi}px ${P.ben}, 0 12px 30px rgba(217,59,59,${0.4 * hi})` : 'none';
          c.style.transform = `scale(${1 + 0.04 * E.out3(hi)})`;
          c.style.position = 'relative'; c.style.zIndex = hi > 0 ? 2 : 1;
        });
      }
      drawTouch(t, taps);
    }

    // --- copy around the phone ---
    k3.update(t); h3a.update(t); h3b.update(t); sub3.update(t);
    k4.update(t); h4.update(t);
    setText(count4, String(Math.round(20 * E.out3(prog(t, 15.3, 16.0)))));
    h5.update(t);
    k6.update(t); h6.update(t); sub6.update(t);
    k7.update(t); h7.update(t);

    // Game cards.
    for (const g of gcards) {
      const e = E.outBack(prog(t, g.at, g.at + 0.5), 1.6);
      const o = E.in2(prog(t, 20.55, 20.95));
      show(g.c, Math.min(1, prog(t, g.at, g.at + 0.25)) * (1 - o));
      const fl = Math.sin(t * 1.4 + g.x * 0.01) * 6;
      g.c.style.transform = `translate(${g.x}px, ${g.y + (1 - e) * 80 + fl - o * 40}px) rotateX(${(1 - e) * 40}deg) scale(${lerp(0.7, 1, e)})`;
    }

    // Giant countdown digits & TIME'S UP.
    if (t > 24.3 && t < 28.2) {
      const zero = 26.6, ms = 3000 - (t - (zero - 3)) * 1000;
      const sec = Math.ceil(ms / 1000);
      const inSec = 1 - (ms / 1000 - (sec - 1));
      const on = prog(t, 24.6, 24.7) * (ms > 0 ? 1 : 0);
      setText(giant, ms > 0 ? String(sec) : '');
      const pop = E.out4(clamp(inSec * 2.5));
      giant.style.opacity = on * (1 - 0.35 * inSec);
      giant.style.transform = `translate(-50%,-50%) scale(${1.35 - 0.35 * pop})`;
      giant.style.filter = pop < 1 ? `blur(${(1 - pop) * 12}px)` : 'none';
      giantRing.style.opacity = on * (1 - inSec) * 0.9;
      giantRing.style.transform = `scale(${0.8 + inSec * 0.5})`;
      const tu = E.outBack(prog(t, zero, zero + 0.35), 2.4) * (1 - prog(t, 27.6, 28.0));
      timesUp.style.opacity = clamp(tu);
      timesUp.style.transform = `translate(-50%,-50%) scale(${lerp(1.3, 1, clamp(tu))})`;
    } else { giant.style.opacity = 0; timesUp.style.opacity = 0; giantRing.style.opacity = 0; }

    // New game card.
    {
      const at = 22.82;
      const e = E.outBack(prog(t, at, at + 0.55), 1.5);
      const o = E.in2(prog(t, 24.15, 24.45));
      show(newCard, Math.min(1, prog(t, at, at + 0.2)) * (1 - o));
      newCard.style.transform = `translate(${lerp(1200, 870, E.out4(prog(t, at, at + 0.55)))}px, ${lerp(700, 560, e) + Math.sin(t * 1.5) * 5 - o * 30}px) rotate(${lerp(8, -3, e)}deg) scale(${lerp(0.6, 1, e)})`;
      caret.style.opacity = Math.sin(t * 9) > 0 ? 1 : 0;
    }

    // Callout.
    {
      const at = 32.4;
      const e = E.outBack(prog(t, at, at + 0.5), 1.8);
      const o = E.in2(prog(t, 33.1, 33.4));
      show(callout, Math.min(1, prog(t, at, at + 0.2)) * (1 - o));
      callout.style.transform = `translateY(${(1 - e) * 60 - o * 30}px) scale(${lerp(0.85, 1, e)})`;
    }

    // --- end card ---
    const endOn = t > 33.4;
    show(L.end, endOn ? 1 : 0);
    if (endOn) {
      animateLogo(logo2, t, 33.55);
      const s = 0.7 + 0.3 * E.outBack(prog(t, 33.5, 34.1), 1.6);
      const beat = 1 + 0.03 * Math.max(0, Math.sin((t - 34) * Math.PI * 2 / 1.0)) * prog(t, 34.2, 35);
      logo2.box.style.transform = `scale(${s * beat})`;
      endRings.forEach((r, i) => {
        const k = ((t - 33.6 - i * 0.6) % 1.8 + 1.8) % 1.8 / 1.8;
        const on = t > 33.6 + i * 0.6 ? 1 : 0;
        r.style.transform = `scale(${0.95 + k * 1.6})`;
        r.style.opacity = on * (1 - k) * 0.6;
      });
      pills.forEach(({ p, at }) => {
        const e = E.outBack(prog(t, at, at + 0.45), 2.2);
        show(p, Math.min(1, prog(t, at, at + 0.15)));
        p.style.transform = `translateY(${(1 - e) * 30}px) scale(${lerp(0.6, 1, e)})`;
        const lit = 1 - prog(t, at + 0.1, at + 0.8);
        p.style.background = `rgba(79,140,255,${0.06 + 0.25 * lit})`;
        p.style.borderColor = `rgba(79,140,255,${0.2 + 0.6 * lit})`;
      });
      const g = E.out3(prog(t, 36.6, 37.1));
      show(getIt, g); getIt.style.transform = `translate(-50%, ${(1 - g) * 20}px)`;
      endWrap.style.transform = `scale(${1 + 0.02 * prog(t, 33.5, 39)})`;
    }
    title2.update(t); tag2.update(t); yourTurn.update(t);

    // --- fx ---
    const fl = Math.max(
      0.55 * (1 - E.out3(prog(t, 4.5, 4.95))) * (t >= 4.5 ? 1 : 0),
      0.4 * (1 - E.out3(prog(t, 33.5, 34.0))) * (t >= 33.5 ? 1 : 0),
      0.25 * (1 - E.out3(prog(t, 26.6, 26.9))) * (t >= 26.6 ? 1 : 0),
    );
    flash.style.opacity = fl;
    flash.style.background = t > 26 && t < 27.5 ? '#ff6a5a' : '#CFE0FF';
    const f = Math.floor(t * 24);
    grain.style.transform = `translate(${(f * 73) % 256}px, ${(f * 151) % 256}px)`;
    fade.style.opacity = Math.max(1 - prog(t, 0, 0.45), prog(t, 38.3, 39));
  }

  // ---------- playback ----------
  window.DURATION = DURATION;
  window.renderAt = renderAt;

  function fit() {
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    stage.style.transform = `translate(${(window.innerWidth - W * s) / 2}px, ${(window.innerHeight - H * s) / 2}px) scale(${s})`;
  }
  const isRender = new URLSearchParams(location.search).has('render');
  if (isRender) {
    document.body.classList.add('render');
    stage.style.transform = 'none';
  } else {
    fit();
    window.addEventListener('resize', fit);
  }

  const audio = document.getElementById('soundtrack');
  const playBtn = document.getElementById('playBtn'), scrub = document.getElementById('scrub'), label = document.getElementById('timeLabel');
  let playing = false, clockStart = 0, clockOffset = 0;
  const now = () => (audio && !audio.paused && audio.readyState >= 2 ? audio.currentTime : clockOffset + (playing ? (performance.now() - clockStart) / 1000 : 0));
  function play(from) {
    clockOffset = from; clockStart = performance.now(); playing = true;
    if (audio) { try { audio.currentTime = from; audio.play().catch(() => {}); } catch (e) { /* no audio */ } }
    playBtn.textContent = 'Pause';
  }
  function pause() {
    clockOffset = now(); playing = false;
    if (audio) audio.pause();
    playBtn.textContent = 'Play';
  }
  if (!isRender) {
    document.getElementById('startOverlay').addEventListener('click', (e) => { e.currentTarget.remove(); play(0); });
    playBtn.addEventListener('click', () => (playing ? pause() : play(now() >= DURATION ? 0 : now())));
    scrub.addEventListener('input', () => { const v = +scrub.value; if (playing) play(v); else { clockOffset = v; renderAt(v); } });
    (function loop() {
      let t = now();
      if (playing && t >= DURATION) { pause(); t = DURATION; }
      if (t !== lastT) { renderAt(t); scrub.value = t; label.textContent = `${t.toFixed(1)} s`; }
      requestAnimationFrame(loop);
    })();
  }
  renderAt(0);
  document.fonts.ready.then(() => { window.READY = true; renderAt(lastT < 0 ? 0 : lastT); });
})();
