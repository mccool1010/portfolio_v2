/* HK gets out. A tiny platformer played on the page itself: the cards, headings, chips and
   buttons are the level. Loaded by egg.js only after the secret is entered; costs nothing before.
   Esc or the ✕ puts HK back and leaves the page exactly as it was. */
(function () {
  if (window.HKGame) return;

  // ---- tuning -----------------------------------------------------------------
  const STEP = 1 / 120;            // fixed physics step
  const G = 2300, MAXFALL = 1150;  // gravity, terminal speed (px/s)
  const RUN = 250, ACC_G = 2600, ACC_A = 1600;
  const JUMP = 720, BOUNCE = 980, COYOTE = 0.1, BUFFER = 0.12;
  const AIR_JUMPS = 2, AIR_JUMP = 700; // two more jumps in mid-air: a triple jump
  const PAD_GAP = 300;                 // a climb taller than this gets a jump pad
  const LEG = 9, ARM = 7, BODY = 12, HW = 7; // limb lengths, body height, half foot-span
  const SC = 1.8; // out of the nav HK stretches to this size (it was squeezed in there)
  const FONT = '600 14px "Geist Mono", ui-monospace, monospace';
  const BUBBLE_FONT = '500 12px Geist, ui-sans-serif, system-ui, sans-serif';
  const BEST_KEY = 'hk-egg-best';
  const ITEM_FONT_CHIP = '400 12px "Geist Mono", ui-monospace, monospace';
  const ITEM_FONT_BTN = '500 13px Geist, ui-sans-serif, system-ui, sans-serif';
  const BUG = 1.25; // bug drawing scale
  const STOMP_LINES = ['Squashed.', 'Patched. With my feet.', 'Fixed with a stomp.', 'Closed as fixed.', 'Resolved. Won\'t reopen.'];
  const DOOR_SEL = '.link-grid a, .repo'; // cards that are secretly doors: ↓ goes in, out of another one
  const DOOR_LINES = ['Wormhole. Don\'t tell physics.', 'Shortcut!', 'Teleporting is just a fancy link.', 'Same page, different door.'];
  const EDIT_LINES = ['Better.', 'Fixed the copy.', 'Hari won\'t notice.', 'Much more honest.', 'Shipped to production.'];
  const INFLATE_LINES = ['Rounded up. Slightly.', 'Recruiters love big numbers.', 'Accounting says that\'s fine.', 'Source: trust me.'];
  // HK's edits to the page copy, by the text they replace. Anything else gets the generic treatment.
  const REWRITES = {
    'builds things that think.': ['breaks things that work.', 'builds things. HK breaks them.', 'builds things that jump.'],
    'Hari Krishna': ['Hari & HK', 'HK\'s human', 'Hari "HK" Krishna'],
    'Systems, not demos.': ['Demos, not systems.', 'Systems, not bugs. Mostly.'],
    'Fresh from the repo.': ['Fresh from the oven.', 'Fresh from Stack Overflow.'],
    "What I've been doing lately.": ["What HK's been doing lately.", 'Mostly jumping on this page.'],
    "Where I've worked and what I've won.": ["Where I've worked and what HK broke.", "Where I've lurked and what I've won."],
    "Code in other people's projects.": ["Bugs in other people's projects.", "Fixes in other people's projects. They said thanks."],
    "Let's build something": ["Let's break something", "Let's jump on something"],
    'real.': ['unreal.', 'weird.', 'with HK.'],
    'Software Engineer · AI/ML': ['Senior Jump Engineer', 'Software Engineer · HK\'s ride'],
  };
  const LOREM = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua'.split(' ');
  const OUCH_LINES = ['Ow! It\'s a feature, not a bug.', 'It bit me. Filing a ticket.', 'Ouch. Works on my machine.', 'Hey! Stack trace!'];

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touchUI = matchMedia('(pointer: coarse)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

  let S = null; // all state for one session; null when HK is home

  // ---- styles (injected once, only when the game is opened) ------------------------
  function injectStyles() {
    if ($('#hk-egg-css')) return;
    const st = document.createElement('style');
    st.id = 'hk-egg-css';
    st.textContent = `
.egg-canvas { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 150; }
.egg-ui { position: fixed; z-index: 160; font: 500 12px var(--mono); color: var(--text); }
.egg-hud { top: 72px; right: 16px; display: flex; align-items: center; gap: 12px; padding: 5px 5px 5px 14px; border: 1px solid var(--line-2); border-radius: 999px; background: rgba(var(--bg-rgb), .82); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); animation: egg-in .3s var(--ease-out) both; }
.egg-hud .egg-got { color: var(--amber); }
.egg-hud .egg-bugs { color: var(--coral); }
.egg-x { width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--line-2); background: none; color: var(--text); font: 500 13px var(--sans); cursor: pointer; }
.egg-x:hover { border-color: var(--muted); }
.egg-end { left: 50%; top: 84px; transform: translateX(-50%); width: min(92vw, 380px); padding: 18px; border: 1px solid var(--line-2); border-radius: 18px; background: var(--bg-2); box-shadow: 0 20px 60px rgba(0,0,0,.35); display: flex; flex-direction: column; gap: 14px; animation: egg-up .4s var(--ease-out) both; }
.egg-end p { margin: 0; font: 400 14px/1.55 var(--sans); color: var(--soft); }
.egg-end p b { color: var(--text); font-weight: 600; }
.egg-end .egg-new { color: var(--amber); }
.egg-row { display: flex; flex-wrap: wrap; gap: 8px; }
.egg-btn { font: 500 13px var(--sans); padding: 9px 15px; border-radius: 999px; border: 1px solid var(--line-2); background: none; color: var(--text); cursor: pointer; text-decoration: none; }
.egg-btn:hover { border-color: var(--muted); }
.egg-btn.primary { background: var(--text); color: var(--on-text); border-color: var(--text); }
.egg-toast { left: 50%; top: 76px; transform: translateX(-50%); padding: 9px 16px; border: 1px solid var(--line-2); border-radius: 999px; background: var(--bg-2); font: 400 13px var(--sans); color: var(--soft); animation: egg-in .3s var(--ease-out) both; max-width: 92vw; text-align: center; }
@keyframes egg-in { from { opacity: 0; } }
@keyframes egg-up { from { opacity: 0; transform: translate(-50%, -12px); } }
.egg-act { right: 22px; bottom: 150px; width: 70px; height: 70px; border-radius: 50%; border: 1px solid var(--line-2); background: rgba(var(--bg-rgb), .85); color: var(--amber); font: 600 13px var(--mono); opacity: 0; transform: scale(.8); transition: opacity .15s ease, transform .15s ease; pointer-events: none; touch-action: none; -webkit-tap-highlight-color: transparent; }
.egg-act.on { opacity: 1; transform: none; pointer-events: auto; }
.egg-act:active { transform: scale(.92); }
@media (max-width: 900px) { .egg-hud { top: 66px; right: 10px; } .egg-end { top: 74px; } }`;
    document.head.appendChild(st);
  }

  function toast(text, ms = 3200) {
    injectStyles();
    const t = document.createElement('div');
    t.className = 'egg-ui egg-toast'; t.setAttribute('role', 'status'); t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

  // ---- theme colours for the canvas -------------------------------------------------
  function readColors() {
    const cs = getComputedStyle(document.documentElement), v = (n) => cs.getPropertyValue(n).trim();
    S.col = { bg: v('--bg'), amber: v('--amber'), text: v('--text'), bg2: v('--bg-2'), line: v('--line-2'), muted: v('--muted'), coral: v('--coral') };
  }

  // ---- the level: measured from whatever page and layout the visitor has -------------
  function currentPage() { return $('.page[aria-hidden="false"]') || $('.page'); }

  // one platform per rendered line of text, so HK can stand on a heading's words
  function lineRects(el) {
    const r = document.createRange(); r.selectNodeContents(el);
    const lines = [];
    for (const b of r.getClientRects()) {
      if (b.width < 6 || b.height < 4) continue;
      const l = lines.find((x) => Math.abs(x.top - b.top) < 4);
      if (l) { l.left = Math.min(l.left, b.left); l.right = Math.max(l.right, b.right); l.bottom = Math.max(l.bottom, b.bottom); }
      else lines.push({ left: b.left, right: b.right, top: b.top, bottom: b.bottom });
    }
    return lines;
  }

  function build() {
    const page = currentPage(), sx = scrollX, sy = scrollY, W = document.documentElement.clientWidth;
    const plats = [];
    const add = (r, kind, el) => {
      if (r.right - r.left < 10 || r.right < 0 || r.left > W) return;
      plats.push({ x1: r.left + sx, x2: r.right + sx, y: r.top + sy, y2: r.bottom + sy, lt: (r.lt ?? r.top) + sy, kind, el, off: !!(el && el.style.visibility === 'hidden'), door: kind === 'card' && !!el && el.matches(DOOR_SEL) });
    };
    page.querySelectorAll('h1, h2, .lede, .big, .section-head p, .case h3, .one, .result').forEach((el) => {
      for (const l of lineRects(el)) add({ left: l.left, right: l.right, top: l.top + (l.bottom - l.top) * 0.17, bottom: l.bottom, lt: l.top }, 'text', el);
    });
    const each = (sel, kind) => page.querySelectorAll(sel).forEach((el) => add(el.getBoundingClientRect(), kind, el));
    each('.case, .repo, .go-card, .panel, .link-grid a', 'card');
    each('.case-visual, .facts li, .timeline li, .ach li, .feed li, .points li, .contact-row, .contact-meta > div, .edu, .pr-block', 'solid');
    each('.btn', 'btn');
    each('.chips li, .pill, .badge', 'chip');
    const foot = $('.footer');
    if (foot) add(foot.getBoundingClientRect(), 'goal', foot);
    const docH = document.documentElement.scrollHeight;
    plats.push({ x1: -1e4, x2: 1e4, y: docH - 2, y2: docH + 50, kind: 'goal', el: null, off: false });
    S.plats = plats; S.W = W; S.docH = docH;

    // jump pads: wherever the nearest ledge above is out of triple-jump reach, a spring on the
    // platform below launches HK up to it (and shows where the way up is)
    S.pads = [];
    const solid = plats.filter((p) => p.kind !== 'goal' && p.x2 - p.x1 > 40);
    for (const p of solid) {
      let gap = 1e9, above = null;
      for (const q of solid) {
        if (q.y >= p.y - 4 || q.kind === 'btn') continue; // aim for somewhere HK can stand, not a bouncy button
        const dx = Math.max(0, q.x1 - p.x2, p.x1 - q.x2);
        if (dx <= 260 && p.y - q.y < gap) { gap = p.y - q.y; above = q; }
      }
      if (!above || gap < PAD_GAP || gap > 900) continue;
      const x = clamp((Math.max(p.x1, above.x1) + Math.min(p.x2, above.x2)) / 2 || (above.x1 + above.x2) / 2, p.x1 + 16, p.x2 - 16);
      if (S.pads.some((d) => Math.abs(d.x - x) < 140 && Math.abs(d.p.y - p.y) < 80)) continue;
      const v = Math.sqrt(2 * G * (gap + 46)), tx = clamp(x, above.x1 + 24, above.x2 - 24);
      S.pads.push({ p, x, v, vx: (tx - x) / (v / G), t: 0 }); // vx: drifts onto a ledge that's off to the side
    }

    // collectibles: one per case study on this page, with a line about it
    const old = S.items || [];
    S.items = [...page.querySelectorAll('.case')].map((el, i) => {
      const r = el.getBoundingClientRect();
      const title = (el.querySelector('h3')?.textContent || '').trim();
      const res = (el.querySelector('.result')?.textContent || '').trim().replace(/\s+/g, ' ');
      const merged = el.querySelector('.badge.merged') ? 'Merged upstream.' : '';
      return { x: r.right + sx - 34, y: r.top + sy - 18, got: old[i]?.got || false, fact: `${title}. ${res ? res.charAt(0).toUpperCase() + res.slice(1) + '.' : merged}`.trim() };
    });

    // things to play with: the hero terrain ripples, the language bar holds paint, the heatmap lights up
    const hero = page.querySelector('#hero-scene'), hr = hero && hero.getBoundingClientRect();
    S.hero = hr && hr.width ? { x1: hr.left + sx, y1: hr.top + sy, x2: hr.right + sx, y2: hr.bottom + sy } : null;
    const lb = page.querySelector('#langbar'), lr = lb && lb.getBoundingClientRect();
    S.paintSpot = lr && lr.width ? { x: lr.left + lr.width * 0.5 + sx, y: lr.top + sy - 18 } : null;
    S.heatEl = page.querySelector('#heatmap');
    for (const e of S.edits.values()) layoutEdit(e);

    // the headline gag: "think" can lose its h
    S.think = null;
    const em = page.querySelector('h1 em');
    if (em && !S.stink && !S.edits.has(em)) {
      const node = [...em.childNodes].find((n) => n.nodeType === 3 && n.data.includes('think'));
      if (node) {
        const i = node.data.indexOf('think'), rg = document.createRange();
        rg.setStart(node, i); rg.setEnd(node, i + 5); const w = rg.getBoundingClientRect();
        rg.setStart(node, i + 1); rg.setEnd(node, i + 2); const h = rg.getBoundingClientRect();
        S.think = { em, x1: w.left + sx, x2: w.right + sx, y2: w.bottom + sy - w.height * 0.15, h: { x: h.left + h.width / 2 + sx, top: h.top + sy, height: h.height, width: h.width } };
      }
    }
    if (S.c.ground && !plats.includes(S.c.ground)) S.c.ground = null;
    // after a resize: crawlers move to their platform's new position, glitched text is re-placed
    for (const b of S.bugs || []) {
      if (b.type !== 'crawl') continue;
      let np = null, d = 1e9;
      for (const q of plats) if (q.el === b.p.el && Math.abs(q.y - b.p.y) < d) { d = Math.abs(q.y - b.p.y); np = q; }
      if (np && np !== b.p) { b.x = np.x1 + (b.x - b.p.x1) * ((np.x2 - np.x1) / Math.max(1, b.p.x2 - b.p.x1)); b.sMin = 1e9; b.sMax = -1e9; b.p = np; }
    }
    (S.glitches || []).forEach(placeGlitch);
  }

  // ---- speech -------------------------------------------------------------------------
  function say(text, dur = 2.8, urgent = false) {
    if (!S) return;
    if (urgent || !S.bubble) { S.bubble = { text, t: 0, dur }; if (urgent) S.queue = []; }
    else if (S.queue.length < 3 && S.bubble.text !== text) S.queue.push({ text, t: 0, dur });
  }
  const once = (key, text, dur) => { if (!S.said[key]) { S.said[key] = 1; say(text, dur); } };

  function clockLine() {
    const h = new Date().getHours();
    if (h < 5) return `It's ${h === 0 ? 12 : h}am where you are. Hire him and go to sleep.`;
    if (h < 12) return 'Morning. Let\'s have a look around.';
    if (h < 18) return 'Afternoon stroll through the portfolio?';
    return 'Evening. Perfect time to snoop around.';
  }

  // ---- start / stop ---------------------------------------------------------------------
  function start() {
    if (S || window.__hkGameOn) return;
    if (reduced) { toast('HK would love to come out, but your system asks for less motion.'); return; }
    window.__hkGameOn = true;
    injectStyles();
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();

    const canvas = document.createElement('canvas');
    canvas.className = 'egg-canvas'; canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);

    S = {
      canvas, ctx: canvas.getContext('2d'), raf: 0, last: 0, acc: 0, t: 0, phase: 'intro', pt: 0,
      c: { sc: 1, vis: 1, air: 0, spin: 0, padT: 0, x: 0, y: 0, vx: 0, vy: 0, face: 1, ground: null, L: 0, squash: 0, walk: 0, pose: '', poseT: 0, coyote: 0, buffer: 0, ignore: null, ignoreT: 0, frozen: false, tremble: 0 },
      keys: { left: false, right: false, jump: false, down: false }, touchDir: 0, touches: new Map(),
      bubble: null, queue: [], said: {}, items: [], plats: [], parts: [], glyphs: [], knocked: [],
      time: 0, got: 0, idle: 0, stink: false, hidden: false, cleanup: [],
      edits: new Map(), cyc: new WeakMap(), editN: 0, editT: null, editKey: '', stillT: 0, sel: [], prints: [], paint: null, paintCD: 0, paintSpot: null,
      anims: [], timers: [], door: null, cord: { a: 0, va: 0, cd: 0, pull: 0 }, navR: null, navT: 0, bonks: new Map(), hero: null, heatEl: null,
      pads: [], bugs: [], fixed: 0, glitches: [], held: null, proj: [], returns: [], swing: null, near: null, hurtT: 0, act: null,
      nav: $('#nav'), mark: $('.mark'),
    };
    readColors();
    document.querySelectorAll('.js .case:not(.in)').forEach((el) => el.classList.add('in')); // settle their reveal offset first

    // where HK comes from: the logo itself, or (on phones, where it's hidden) from under the nav bar
    const navWasHidden = S.nav.classList.contains('hide');
    S.nav.classList.remove('hide');
    setTimeout(() => {
      if (!S) return;
      // the nav's resting position from layout (offset*), not getBoundingClientRect(): the nav may
      // still be sliding back in, and a transform mid-flight would put HK's home in the wrong place
      const m = S.mark, n = S.nav, showing = m && getComputedStyle(m).display !== 'none';
      const nr = { left: n.offsetLeft - n.offsetWidth / 2, top: n.offsetTop, bottom: n.offsetTop + n.offsetHeight };
      if (showing) {
        const r = { left: nr.left + m.offsetLeft, top: nr.top + m.offsetTop, width: m.offsetWidth, height: m.offsetHeight };
        S.home = { mode: 'mark', x: r.left + r.width / 2, base: r.top + r.height / 2 + 5, r };
        m.style.visibility = 'hidden';
      } else {
        S.home = { mode: 'under', x: nr.left + 34, base: nr.bottom + 14, clip: nr.bottom };
      }
      S.c.x = S.home.x + scrollX;
      S.c.y = (S.home.mode === 'mark' ? S.home.base + 1 : S.home.clip - 1) + scrollY;
      build();
      listen();
      S.last = performance.now();
      S.raf = requestAnimationFrame(tick);
    }, navWasHidden ? 360 : 0);

    S.hud = document.createElement('div');
    S.hud.className = 'egg-ui egg-hud';
    S.hud.innerHTML = '<span class="egg-time">0:00.0</span><span class="egg-got"></span><span class="egg-bugs"></span><button class="egg-x" type="button" aria-label="Put HK back">✕</button>';
    S.hud.querySelector('.egg-x').addEventListener('click', stop);
    if (touchUI) {
      S.act = document.createElement('button');
      S.act.className = 'egg-ui egg-act'; S.act.type = 'button'; S.act.setAttribute('aria-label', 'Grab, throw or swing');
      S.act.addEventListener('pointerdown', (e) => { e.preventDefault(); action(); });
    }
  }

  function stop() {
    if (!S || S.phase === 'outro') return;
    if (S.phase === 'intro' || !S.home) { cleanup(); return; }
    S.end?.remove(); S.end = null;
    S.hud.remove(); S.act?.remove();
    S.nav.classList.remove('hide');
    S.phase = 'outro'; S.pt = 0;
    S.from = { x: S.c.x - scrollX, y: S.c.y - scrollY };
    S.bubble = null; S.queue = [];
  }

  function cleanup() {
    if (!S) return;
    cancelAnimationFrame(S.raf);
    S.cleanup.forEach((f) => f());
    S.canvas.remove(); S.hud?.remove(); S.end?.remove();
    if (S.mark) S.mark.style.visibility = '';
    if (S.stink) unstink();
    S.knocked.forEach((k) => { k.anim.cancel(); clearTimeout(k.timer); });
    resetItems(); [...S.glitches].forEach(unglitch); S.act?.remove();
    resetToys();
    if (S.hidden) restoreTab();
    S = null;
    window.__hkGameOn = false;
  }

  // ---- input ------------------------------------------------------------------------------
  function on(target, type, fn, opts) { target.addEventListener(type, fn, opts); S.cleanup.push(() => target.removeEventListener(type, fn, opts)); }

  const KEYMAP = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump', ArrowDown: 'down', s: 'down', S: 'down' };
  const isPageControl = (el) => el && el.closest && el.closest('.egg-ui, .nav a, .nav button, .footer button, .footer a');

  function press(k) {
    S.idle = 0;
    if (k === 'jump' && !S.keys.jump) S.c.buffer = BUFFER;
    if (k === 'down' && !S.keys.down) dropThrough(true);
    S.keys[k] = true;
  }

  function listen() {
    on(window, 'keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); stop(); return; }
      if (S.phase === 'finish') return; // let Tab / Enter reach the end panel
      if (/^[eExX]$/.test(e.key)) { e.preventDefault(); if (!e.repeat) action(); return; }
      const k = KEYMAP[e.key];
      if (!k) return;
      e.preventDefault();
      if (!e.repeat) press(k);
    });
    on(window, 'keyup', (e) => { const k = KEYMAP[e.key]; if (k) S.keys[k] = false; });
    on(window, 'blur', () => { S.keys = { left: false, right: false, jump: false, down: false }; });
    on(window, 'wheel', (e) => { if (S.phase !== 'outro') e.preventDefault(); }, { passive: false });

    // phones: left half is a floating thumbstick, right half jumps (hold for a higher jump)
    on(window, 'touchstart', (e) => {
      if (S.phase === 'finish' || isPageControl(e.target)) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth / 2) { S.touches.set(t.identifier, { role: 'move', ox: t.clientX, oy: t.clientY, dropped: false }); }
        else { S.touches.set(t.identifier, { role: 'jump' }); press('jump'); }
      }
    }, { passive: false });
    on(window, 'touchmove', (e) => {
      if (S.phase !== 'outro' && !isPageControl(e.target)) e.preventDefault();
      for (const t of e.changedTouches) {
        const r = S.touches.get(t.identifier); if (!r || r.role !== 'move') continue;
        let dx = t.clientX - r.ox;
        if (Math.abs(dx) > 50) { r.ox = t.clientX - Math.sign(dx) * 50; dx = Math.sign(dx) * 50; }
        S.touchDir = dx > 14 ? 1 : dx < -14 ? -1 : 0;
        if (t.clientY - r.oy > 40 && !r.dropped) { r.dropped = true; dropThrough(); }
        if (t.clientY - r.oy < 10) r.dropped = false;
        S.idle = 0;
      }
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        const r = S.touches.get(t.identifier); if (!r) continue;
        if (r.role === 'move') S.touchDir = 0; else S.keys.jump = false;
        S.touches.delete(t.identifier);
      }
    };
    on(window, 'touchend', end); on(window, 'touchcancel', end);

    // the page talking back
    on(document, 'themechange', () => {
      readColors();
      const light = document.documentElement.dataset.theme === 'light';
      S.c.pose = light ? 'shield' : ''; S.c.poseT = 1.4;
      S.pulls = (S.t - (S.pullT || -9) < 2.5 ? S.pulls || 0 : 0) + 1; S.pullT = S.t;
      say(S.pulls >= 4 ? 'Disco mode. My eyes.' : light ? 'Light mode?? Really?' : 'Ahh. Much better.', 2.4, true);
    });
    const mb = $('#motion-btn');
    if (mb) on(mb, 'click', () => setTimeout(() => {
      if (!S || !window.Scenes) return;
      S.c.frozen = Scenes.paused;
      say(Scenes.paused ? '...rude.' : 'Thank you.', 2.2, true);
    }, 0));
    let lastW = innerWidth, rt = 0;
    on(window, 'resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        if (!S || S.phase === 'intro') return;
        build();
        if (innerWidth !== lastW) { lastW = innerWidth; say('Hey, you just moved my floor.', 2.4, true); S.c.ground = null; }
      }, 220);
    });
    on(document, 'visibilitychange', () => {
      if (document.hidden) escapeToTab();
      else if (S.hidden) { restoreTab(); say('You left me. I counted the pixels.', 2.6, true); }
    });
    // switching tabs mid-run changes the level
    on(document, 'click', (e) => { if (e.target.closest('[data-go]')) setTimeout(() => { if (S) { build(); S.c.ground = null; } }, 480); });
  }

  function dropThrough(key) {
    const c = S.c;
    if (!c.ground || c.ground.kind === 'goal' || S.phase !== 'play' || S.door) return;
    if (key && c.ground.door && !S.doorHold) { S.doorHold = { p: c.ground, t: 0 }; return; } // tap ↓ drops, hold ↓ goes in
    c.ignore = c.ground; c.ignoreT = 0.25; c.ground = null; c.vy = 60;
  }

  // ---- escaping into the browser tab ---------------------------------------------------------
  function escapeToTab() {
    if (!S || S.hidden) return;
    S.hidden = { title: document.title, icon: $('link[rel="icon"]')?.href };
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = '#0a0b0d'; g.beginPath(); g.roundRect(0, 0, 64, 64, 16); g.fill();
    g.fillStyle = g.strokeStyle = '#ffb547'; g.font = '700 24px ui-monospace, monospace'; g.textAlign = 'center';
    g.fillText('HK', 32, 33);
    g.lineWidth = 3.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(26, 38); g.lineTo(22, 46); g.lineTo(24, 54); g.moveTo(38, 38); g.lineTo(43, 46); g.lineTo(41, 54); g.stroke();
    g.beginPath(); g.moveTo(14, 24); g.lineTo(6, 14); g.moveTo(50, 24); g.lineTo(58, 14); g.stroke();
    const link = $('link[rel="icon"]'); if (link) link.href = cv.toDataURL();
    document.title = 'come back… · HK';
  }
  function restoreTab() {
    const link = $('link[rel="icon"]');
    if (link && S.hidden.icon) link.href = S.hidden.icon;
    document.title = S.hidden.title;
    S.hidden = false;
  }

  // ---- the page reacting ------------------------------------------------------------------------
  function dip(el, px = 4) {
    el.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${px}px)` }, { transform: 'translateY(0)' }], { duration: 340, easing: 'cubic-bezier(.3, 1.5, .5, 1)', composite: 'add' });
  }

  function knock(p) {
    p.off = true;
    const dir = S.c.face || 1, rot = (8 + Math.random() * 18) * dir;
    const anim = p.el.animate([
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dir * 10}px, -26px) rotate(${rot}deg)`, opacity: 1, offset: 0.3 },
      { transform: `translate(${dir * 26}px, 140px) rotate(${rot * 3}deg)`, opacity: 0 },
    ], { duration: 900, easing: 'cubic-bezier(.3, .6, .5, 1)', fill: 'forwards', composite: 'add' });
    const k = { anim, el: p.el };
    k.timer = setTimeout(() => {
      anim.cancel();
      p.el.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 300, easing: 'cubic-bezier(.2, 1.4, .5, 1)' });
      p.off = false;
      if (S) S.knocked = S.knocked.filter((x) => x !== k);
    }, 6000);
    S.knocked.push(k);
    if (p.el.matches('.chips li')) {
      // the rest of the list goes down in reading order, the way HK is facing (wrapping rows too)
      const sibs = [...p.el.parentElement.children], at = sibs.indexOf(p.el);
      let order = dir > 0 ? sibs.slice(at + 1) : sibs.slice(0, at).reverse();
      if (!order.length) order = dir > 0 ? sibs.slice(0, at).reverse() : sibs.slice(at + 1);
      const row = order.map((el) => S.plats.find((q) => q.el === el && q.kind === 'chip' && !q.off)).filter(Boolean).slice(0, 14);
      row.forEach((q, i) => topple(q, q.x1 > p.x1 ? 1 : q.x1 < p.x1 ? -1 : dir, 140 + i * 90));
      if (row.length >= 2) { S.said.chip = 1; once('domino', 'Dominoes!', 1.8); }
    }
    if (!S.said.chip) { S.said.chip = 1; say('Oops. It grows back.', 2.2); }
  }

  function stinkify() {
    const th = S.think; if (!th || S.stink) return;
    const em = th.em, cs = getComputedStyle(em), font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    S.glyphs.push({ ch: 'h', x: th.h.x, y: th.h.top + th.h.height * 0.8, vx: S.c.face * 60 + 40, vy: -260, rot: 0, vr: 7 * S.c.face, font });
    // The text itself never changes: a new string would re-balance the headline's line breaks and
    // shift the whole page. Instead "th" turns invisible in place and the canvas draws "st" over it.
    const text = em.textContent;
    const node = [...em.childNodes].find((n) => n.nodeType === 3 && n.data.includes('think'));
    const i = node.data.indexOf('think'), rg = document.createRange();
    rg.setStart(node, i); rg.setEnd(node, i + 2);
    const span = document.createElement('span'); span.style.color = 'transparent';
    rg.surroundContents(span);
    const r = span.getBoundingClientRect();
    S.ctx.font = font;
    const m = S.ctx.measureText('st'), asc = m.fontBoundingBoxAscent || r.height * 0.8;
    // set flush against the "i", so any spare width becomes word space rather than "st ink"
    S.stink = { em, text, x: r.right - m.width + scrollX, base: r.top + scrollY + asc, font, color: cs.color };
    S.think = null;
    say('...builds things that stink? I\'ll fix that.', 2.8, true);
    S.stinkTimer = setTimeout(() => { if (S && S.stink) { unstink(); build(); say('There. Nobody saw that.', 2.4); } }, 5200);
  }
  function unstink() { clearTimeout(S.stinkTimer); S.stink.em.textContent = S.stink.text; S.stink = false; }

  function collect(it) {
    it.got = true; S.got++;
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; S.parts.push({ x: it.x, y: it.y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120 - 40, life: 0.55 }); }
    say(it.fact, 3.4, true);
  }

  function land(p, v) {
    const c = S.c;
    c.ground = p; c.y = p.y; c.vy = 0; c.air = AIR_JUMPS;
    c.squash = Math.min(0.5, v / 1700);
    const pad = S.pads.find((d) => d.p === p && Math.abs(d.x - c.x) < 16);
    if (pad && S.phase === 'play' && !S.keys.down) { launch(pad); return; }
    if (S.phase === 'airintro') beginPlay();
    if (v > 300 && S.hero && c.x > S.hero.x1 && c.x < S.hero.x2 && c.y > S.hero.y1 && c.y < S.hero.y2) {
      window.Scenes?.hk?.poke(c.x - S.hero.x1, c.y - S.hero.y1, Math.min(1.6, v / 700));
      if (S.phase === 'play') once('ripple', 'Did you feel that?', 1.8);
    }
    if (v > 250 && S.heatEl && p.el && p.el.contains(S.heatEl)) flashHeat(c.x);
    if (S.paint && v > 200) for (let i = 0; i < 7; i++) S.prints.push({ x: c.x + (i - 3) * 4 + (Math.random() - 0.5) * 6, y: p.y, r: 2 + Math.random() * 2.5, col: S.col.amber, life: 5 });
    if (p.kind === 'card' && v > 260 && p.el) dip(p.el, Math.min(6, v / 160));
    if (p.kind === 'btn' && p.el && !S.keys.down) {
      c.vy = -BOUNCE; c.ground = null; c.squash = 0.6;
      p.el.animate([{ transform: 'scale(1, 1)' }, { transform: 'scale(1.08, .82)' }, { transform: 'scale(1, 1)' }], { duration: 320, easing: 'cubic-bezier(.3, 1.6, .5, 1)', composite: 'add' });
      if (p.el.matches('[data-link="email"]')) once('email', 'Recruiters: this one. The Resume is up top, too.', 3);
      else once('btn', 'Boing.', 1.6);
    }
    if (p.el && p.el.matches && p.el.matches('.link-grid a') && /resume/i.test(p.el.getAttribute('href') || '')) once('resume', 'Psst. Recruiters click this one.', 3);
    if (p.kind === 'goal' && S.phase === 'play') finish();
  }

  function launch(pad) {
    const c = S.c;
    c.vy = -pad.v; c.vx = pad.vx; c.ground = null; c.padT = pad.v / G; c.squash = -0.4; pad.t = 0.3;
    once('pad', 'Wheee!', 1.4);
  }

  function beginPlay() {
    S.phase = 'play'; S.time = 0;
    document.body.appendChild(S.hud);
    S.hudTime = S.hud.querySelector('.egg-time'); S.hudGot = S.hud.querySelector('.egg-got');
    S.hudBugs = S.hud.querySelector('.egg-bugs');
    if (S.act) document.body.appendChild(S.act);
    spawnBugs();
    say(touchUI ? 'I\'m out! Left thumb runs, right thumb jumps. Tap again in mid-air!' : 'I\'m out! ← → run, Space jumps (again in mid-air, twice), ↓ drops.', 3.6);
    if (S.bugs.length) say(touchUI ? 'Bugs in the code! Grab a chip or a button (tap grab) and fix them.' : 'Bugs in the code! Grab a chip or a button with E and fix them.', 3.8);
    say(S.items.length ? 'Bonus ◆ on every project. Production is at the very bottom.' : 'Production is at the very bottom.', 3.2);
    say(clockLine(), 3);
  }

  function finish() {
    S.phase = 'finish';
    const c = S.c; c.vx = 0; c.pose = 'point'; c.poseT = 1e9;
    let best = null; try { best = parseFloat(localStorage.getItem(BEST_KEY)); } catch {}
    const isBest = !(best > 0) || S.time < best;
    if (isBest) { try { localStorage.setItem(BEST_KEY, String(S.time)); } catch {} }
    const nb = S.bugs.length, left = S.bugs.filter((b) => b.alive).length;
    say(!nb ? 'You found me.' : left ? `Shipped with ${left} bug${left > 1 ? 's' : ''}. Classic.` : '0 bugs in production. Hire this man.', 99, true);
    S.hud.remove(); S.act?.remove(); // the panel shows the time
    if (S.held) { sendHome(S.held, c.x, c.y - 20); S.held = null; }
    const mail = $('a[data-link="email"]')?.getAttribute('href');
    const total = S.items.length;
    const bugLine = nb ? ` · ${nb - left}/${nb} bugs fixed` : '';
    const body = `Found HK in ${fmt(S.time)}${total ? ` with ${S.got}/${total} ◆` : ''}${nb ? `, ${nb - left}/${nb} bugs fixed` : ''}.\nMy local time: ${new Date().toLocaleString()}`;
    S.end = document.createElement('div');
    S.end.className = 'egg-ui egg-end'; S.end.setAttribute('role', 'dialog'); S.end.setAttribute('aria-label', 'You found HK');
    S.end.innerHTML = `<p><b>Found in ${fmt(S.time)}</b>${total ? ` · ◆ ${S.got}/${total}` : ''}${bugLine} · ${isBest ? '<span class="egg-new">new best</span>' : `best ${fmt(best)}`}<br>${nb && !left ? 'Clean release. Not many people manage that.' : 'Not many people get this far.'} Tell him you did?</p>
      <div class="egg-row">
        ${mail ? `<a class="egg-btn primary" href="${mail}?subject=${encodeURIComponent('I found HK 👾')}&body=${encodeURIComponent(body)}">Tell Hari ✉</a>` : ''}
        <button class="egg-btn" type="button" data-a="again">Run again</button>
        <button class="egg-btn" type="button" data-a="home">Put HK back</button>
      </div>`;
    S.end.querySelector('[data-a="again"]').addEventListener('click', again);
    S.end.querySelector('[data-a="home"]').addEventListener('click', stop);
    setTimeout(() => { if (S && S.end) { document.body.appendChild(S.end); S.end.querySelector('a, button').focus({ preventScroll: true }); } }, 700);
  }

  function again() {
    S.end?.remove(); S.end = null;
    resetToys();
    S.items.forEach((it) => (it.got = false)); S.got = 0; S.said = {};
    scrollTo({ top: 0, behavior: 'instant' });
    build();
    const c = S.c;
    Object.assign(c, { sc: SC, x: S.W * 0.5, y: 40, vx: 0, vy: 0, ground: null, pose: '', poseT: 0, frozen: false });
    S.phase = 'play'; S.time = 0; S.bubble = null; S.queue = [];
    document.body.appendChild(S.hud);
    if (S.act) document.body.appendChild(S.act);
    resetItems(); spawnBugs();
    say('Again! Faster this time.', 2.2);
  }


  // ---- bugs: they crawl the page and break it; HK fixes them with the page itself -------------
  // Glitched text is drawn on the canvas over the element, whose own text only turns transparent:
  // nothing reflows, and putting the colour back restores it exactly.
  function placeGlitch(g) {
    const r = g.el.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(g.el);
    const lr = rg.getClientRects()[0] || r;
    S.ctx.font = g.font;
    const asc = S.ctx.measureText(g.text).fontBoundingBoxAscent || lr.height * 0.8;
    g.x = lr.left + scrollX; g.base = lr.top + scrollY + asc;
  }
  function glitch(el, text) {
    if (!el || S.glitches.some((g) => g.el === el) || !el.getBoundingClientRect().width) return null;
    const cs = getComputedStyle(el);
    const g = { el, text, font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, prev: el.style.color, x: 0, base: 0 };
    placeGlitch(g);
    el.style.color = 'transparent';
    S.glitches.push(g);
    return g;
  }
  function unglitch(g) { if (!g) return; g.el.style.color = g.prev; if (!g.el.getAttribute('style')) g.el.removeAttribute('style'); S.glitches = S.glitches.filter((x) => x !== g); }

  function spawnBugs() {
    [...S.glitches].forEach(unglitch);
    S.bugs = []; S.fixed = 0;
    const page = currentPage(), taken = new Set();
    const crawl = (p, el, text) => {
      taken.add(p);
      const span = Math.max(1, p.x2 - p.x1 - 40);
      S.bugs.push({ type: 'crawl', p, x: p.x1 + 20 + Math.random() * span, y: p.y, dir: Math.random() < 0.5 ? -1 : 1, sp: 26 + Math.random() * 18, t: Math.random() * 9, alive: true, dead: 0, sMin: 1e9, sMax: -1e9, glitch: el ? glitch(el, text) : null });
    };
    // a number in the stats row becomes NaN
    const fact = [...page.querySelectorAll('.facts li')].find((li) => /\d/.test(li.querySelector('b')?.textContent || ''));
    const fp = fact && S.plats.find((q) => q.el === fact);
    if (fp) crawl(fp, fact.querySelector('b'), 'NaN');
    // case studies lose their names
    S.plats.filter((q) => q.kind === 'card' && q.el.matches('.case')).filter((_, i) => i % 2 === 0).slice(0, 2)
      .forEach((p) => crawl(p, p.el.querySelector('h3'), 'undefined'));
    // the rest spread evenly down the page
    const pool = S.plats.filter((p) => !p.off && p.el && p.x2 - p.x1 >= 90 && p.y > 200 && ['card', 'text', 'solid'].includes(p.kind) && !taken.has(p)).sort((a, b) => a.y - b.y);
    const want = Math.max(0, 5 - S.bugs.length);
    for (let i = 0; i < want && pool.length; i++) { const p = pool[Math.floor(((i + 0.5) / want) * pool.length)]; if (!taken.has(p)) crawl(p); }
    // and moths, like the first computer bug ever logged (a real one, in 1947)
    if (S.docH > innerHeight * 1.5) for (let i = 0; i < 2; i++) S.bugs.push({ type: 'moth', hx: S.W * (i ? 0.3 : 0.7), hy: S.docH * (0.28 + i * 0.32), x: 0, y: 0, t: Math.random() * 9, alive: true, dead: 0 });
  }

  function squash(b, line, vx) {
    b.alive = false; b.dead = 0; b.vx = vx * 0.4; b.vy = -260;
    unglitch(b.glitch); b.glitch = null;
    S.fixed++;
    for (let i = 0; i < 9; i++) { const a = Math.random() * 6.28; S.parts.push({ x: b.x, y: b.y - 5, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150 - 60, life: 0.5, coral: true }); }
    const left = S.bugs.filter((x) => x.alive).length;
    say(left ? line : `${line} That was the last one. Ship it!`, left ? 2 : 3.2, true);
  }

  function resetItems() {
    for (const it of [S.held, ...S.proj.map((p) => p.item), ...S.returns.map((r) => r.item)]) if (it) { it.el.style.visibility = ''; it.p.off = false; }
    S.held = null; S.proj = []; S.returns = []; S.swing = null;
  }
  function sendHome(it, x, y) { S.returns.push({ item: it, x, y, t: 0, dur: 0.45 }); }

  function pickUp(p) {
    const el = p.el, r = el.getBoundingClientRect(), kind = p.kind === 'btn' ? 'btn' : 'chip';
    const label = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18) || '???';
    S.ctx.font = kind === 'chip' ? ITEM_FONT_CHIP : ITEM_FONT_BTN;
    S.held = { el, p, kind, label, w: S.ctx.measureText(label).width + (kind === 'chip' ? 20 : 28), h: kind === 'chip' ? 24 : 30, hx: r.left + r.width / 2 + scrollX, hy: r.top + r.height / 2 + scrollY, primary: el.classList.contains('btn-primary'), uses: 4 };
    el.style.visibility = 'hidden'; p.off = true; // keeps its space: nothing on the page moves
    const k = 'grab-' + kind;
    if (!S.said[k]) {
      S.said[k] = 1;
      say(kind === 'chip' ? `${label}! ${touchUI ? 'Tap throw' : 'E throws it'} at a bug.` : `A ${label} racket. ${touchUI ? 'Tap swing' : 'E swings'}. Moths hate this.`, 2.8, true);
    }
  }

  function action() {
    if (!S || S.phase !== 'play' || S.c.frozen) return;
    S.idle = 0;
    const c = S.c, it = S.held;
    if (it && it.kind === 'chip') {
      S.held = null;
      const x = c.x + c.face * 10, y = c.y - (c.L + 6) * c.sc, vx = c.face * 660;
      // a gentle aim: lob it at the nearest bug ahead, so a throw in roughly the right direction lands
      let vy = -90, best = 1e9;
      for (const b of S.bugs) {
        const dx = (b.x - x) * c.face, dy = b.y - 5 - y;
        if (!b.alive || dx < 10 || dx > 420 || Math.abs(dy) > 170 || dx + Math.abs(dy) > best) continue;
        best = dx + Math.abs(dy);
        const t = dx / Math.abs(vx);
        vy = clamp((dy - 0.5 * 900 * t * t) / t, -520, 260);
      }
      S.proj.push({ item: it, x, y, vx, vy, rot: 0, vr: c.face * 14, t: 0 });
      c.pose = 'throw'; c.poseT = 0.22;
    } else if (it) { if (!S.swing) S.swing = { t: 0, hits: new Set() }; }
    else if (S.near && S.near === c.ground) pickUp(S.near);
    else if (touchUI && c.ground && c.ground.door) enterDoor(c.ground);
    else { S.editKey = ''; updateEditT(); if (S.editT) doEdit(S.editT); else if (S.near) pickUp(S.near); }
  }

  function bugStep(dt, py, vyPre) {
    const c = S.c, sc = c.sc;
    const hx1 = c.x - 9 * sc, hx2 = c.x + 9 * sc, hy1 = c.y - (c.L + BODY) * sc, hy2 = c.y;
    S.hurtT = Math.max(0, S.hurtT - dt);
    for (const b of S.bugs) {
      b.t += dt;
      if (!b.alive) { b.dead += dt; b.vy += 900 * dt; b.y += b.vy * dt; b.x += b.vx * dt; continue; }
      if (b.type === 'crawl') {
        const p = b.p;
        b.x += b.dir * b.sp * dt;
        if (b.x < p.x1 + 6) { b.x = p.x1 + 6; b.dir = 1; } else if (b.x > p.x2 - 6) { b.x = p.x2 - 6; b.dir = -1; }
        b.y = p.y; b.sMin = Math.min(b.sMin, b.x); b.sMax = Math.max(b.sMax, b.x);
      } else {
        // moths drift, and veer away when HK gets close
        const fx = b.x - c.x, fy = b.y - (c.y - 20), d = Math.hypot(fx, fy) || 1, push = d < 110 ? (110 - d) * 0.5 : 0;
        b.ox = (b.ox || 0) + ((fx / d) * push - (b.ox || 0)) * Math.min(1, dt * 3);
        b.oy = (b.oy || 0) + ((fy / d) * push - (b.oy || 0)) * Math.min(1, dt * 3);
        b.x = b.hx + Math.sin(b.t * 0.9) * 80 + Math.sin(b.t * 2.3) * 14 + b.ox;
        b.y = b.hy + Math.sin(b.t * 1.3) * 34 + Math.cos(b.t * 3.1) * 8 + b.oy;
      }
      if (S.phase !== 'play' || c.frozen) continue;
      const crawler = b.type === 'crawl';
      const bx1 = b.x - 9 * BUG, bx2 = b.x + 9 * BUG, by1 = b.y - (crawler ? 10 : 7) * BUG, by2 = b.y + (crawler ? 0 : 6) * BUG;
      if (hx2 < bx1 || hx1 > bx2 || hy2 < by1 || hy1 > by2) continue;
      if (vyPre > 100 && py <= by1 + 8) { squash(b, STOMP_LINES[S.fixed % STOMP_LINES.length], 0); c.vy = -540; c.ground = null; c.squash = -0.2; continue; }
      if (S.hurtT <= 0) {
        S.hurtT = 0.9;
        const away = c.x < b.x ? -1 : 1;
        c.vx = away * 340; c.vy = -330; c.ground = null; c.squash = 0.4;
        say(crawler ? OUCH_LINES[Math.floor(Math.random() * OUCH_LINES.length)] : 'Shoo! Get it off me!', 2.2, true);
      }
    }

    // thrown chips
    for (const pr of S.proj) {
      pr.t += dt; pr.vy += 900 * dt; pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.rot += pr.vr * dt;
      if (!pr.hit) for (const b of S.bugs) {
        if (b.alive && Math.abs(b.x - pr.x) < 16 + pr.item.w / 3 && Math.abs(b.y - 5 - pr.y) < 24) { pr.hit = true; pr.vx *= -0.3; pr.vy = -220; squash(b, `Fixed with ${pr.item.label}.`, pr.vx * -2); break; }
      }
      if (pr.t > (pr.hit ? 0.35 : 0.9) || pr.y > scrollY + innerHeight + 60) { pr.done = true; sendHome(pr.item, pr.x, pr.y); }
    }
    S.proj = S.proj.filter((p) => !p.done);
    for (const r of S.returns) if ((r.t += dt) >= r.dur) { r.item.el.style.visibility = ''; r.item.p.off = false; r.done = true; }
    S.returns = S.returns.filter((r) => !r.done);

    // the racket
    if (S.swing) {
      const sw = S.swing; sw.t += dt;
      if (sw.t > 0.05 && sw.t < 0.22 && S.held) for (const b of S.bugs) {
        if (!b.alive || sw.hits.has(b)) continue;
        const dx = (b.x - c.x) * c.face, dy = b.y - 5 - (c.y - (c.L + 6) * sc);
        if (dx > -12 && dx < 26 + S.held.w && Math.abs(dy) < 50) { sw.hits.add(b); squash(b, `Fixed with ${S.held.label}.`, c.face * 460); }
      }
      if (sw.t > 0.3) {
        S.swing = null;
        if (S.held && --S.held.uses <= 0) { const it = S.held; S.held = null; say(`${it.label} needs a rest.`, 1.8); sendHome(it, c.x + c.face * 14, c.y - 20); }
      }
    }

    // what HK could pick up right now
    S.near = null;
    const pickable = (p) => p && !p.off && p.el && ((p.kind === 'chip' && p.el.matches('.chips li')) || p.kind === 'btn');
    if (!S.held && S.phase === 'play' && pickable(c.ground)) S.near = c.ground; // what HK stands on comes first
    else if (!S.held && S.phase === 'play') {
      const cx = c.x, cy = c.y - (c.L + 6) * sc;
      let bd = 30;
      for (const p of S.plats) {
        if (!pickable(p)) continue;
        const dx = cx < p.x1 ? p.x1 - cx : cx > p.x2 ? cx - p.x2 : 0, dy = cy < p.y ? p.y - cy : cy > p.y2 ? cy - p.y2 : 0;
        const d = Math.hypot(dx, dy);
        if (d < bd) { bd = d; S.near = p; }
      }
    }
    if (S.act) {
      const l = S.held ? (S.held.kind === 'chip' ? 'throw' : 'swing') : S.near && S.near === c.ground ? 'grab' : c.ground && c.ground.door ? 'enter' : S.editT ? (S.editT.kind === 'inflate' ? 'boost' : 'edit') : S.near ? 'grab' : '';
      if (S.act.dataset.l !== l) { S.act.dataset.l = l; if (l) S.act.textContent = l; S.act.classList.toggle('on', !!l); }
    }
  }

  function drawBeetle(ctx, b) {
    const col = S.col, d = b.dir, st = Math.sin(b.t * 18);
    ctx.strokeStyle = col.coral; ctx.fillStyle = col.coral; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = -1; i <= 1; i++) { const lx = i * 3.6, sw = (i === 0 ? -st : st) * 1.6; ctx.moveTo(lx, -4); ctx.lineTo(lx + sw, 0); }
    ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -5.6, 6.5, 4.3, 0, 0, 6.28); ctx.fill();
    ctx.beginPath(); ctx.arc(d * 6.6, -6.2, 2.6, 0, 6.28); ctx.fill();
    ctx.strokeStyle = col.bg2; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-1, -9.6); ctx.lineTo(-1, -1.8); ctx.stroke();
    ctx.strokeStyle = col.coral; ctx.beginPath(); ctx.moveTo(d * 7.6, -8); ctx.lineTo(d * 10.6, -11.5 + st); ctx.moveTo(d * 6.6, -8.4); ctx.lineTo(d * 8, -12.6 - st); ctx.stroke();
  }
  function drawMoth(ctx, b) {
    const col = S.col, f = Math.abs(Math.sin(b.t * 22));
    ctx.fillStyle = col.muted;
    for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -1); ctx.lineTo(sgn * 9.5, -2 - 7 * f); ctx.lineTo(sgn * 7.5, 3.5); ctx.closePath(); ctx.fill(); }
    ctx.fillStyle = col.text; ctx.beginPath(); ctx.ellipse(0, 0, 1.9, 4.6, 0, 0, 6.28); ctx.fill();
    ctx.strokeStyle = col.text; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-1, -4); ctx.lineTo(-3.2, -7.6); ctx.moveTo(1, -4); ctx.lineTo(3.2, -7.6); ctx.stroke();
  }

  function drawBugs(ctx, ox, oy, w, h) {
    const col = S.col;
    // red squiggles wherever a crawler has walked, like a compiler error
    ctx.strokeStyle = col.coral; ctx.lineWidth = 1.2;
    for (const b of S.bugs) {
      if (b.type !== 'crawl' || b.sMax <= b.sMin) continue;
      const a = b.alive ? 0.85 : 0.85 - b.dead * 2;
      const y = (b.p.kind === 'text' ? b.p.y2 - 2 : b.p.y + 3) - oy;
      if (a <= 0 || y < -10 || y > h + 10) continue;
      ctx.globalAlpha = a; ctx.beginPath();
      for (let x = b.sMin, k = 0; x <= b.sMax; x += 3, k++) { const yy = y + (k % 2 ? 1.6 : -1.6); k ? ctx.lineTo(x - ox, yy) : ctx.moveTo(x - ox, yy); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // undefined, NaN: drawn where the real text was
    for (const g of S.glitches) {
      const j = Math.random() < 0.06 ? (Math.random() - 0.5) * 4 : 0;
      ctx.font = g.font; ctx.fillStyle = col.coral; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(g.text, g.x - ox + j, g.base - oy);
    }
    for (const b of S.bugs) {
      if (!b.alive && b.dead > 1) continue;
      const x = b.x - ox, y = b.y - oy;
      if (y < -40 || y > h + 40 || x < -40 || x > w + 40) continue;
      ctx.save(); ctx.translate(x, y); ctx.scale(BUG, BUG);
      if (!b.alive) { ctx.globalAlpha = Math.max(0, 1 - b.dead); ctx.rotate(b.dead * 9); }
      b.type === 'crawl' ? drawBeetle(ctx, b) : drawMoth(ctx, b);
      ctx.restore();
    }
  }

  function drawPill(ctx, x, y, it, rot) {
    const col = S.col;
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    ctx.beginPath(); ctx.roundRect(-it.w / 2, -it.h / 2, it.w, it.h, it.h / 2);
    ctx.fillStyle = it.primary ? col.text : col.bg2; ctx.fill();
    ctx.strokeStyle = it.primary ? col.text : col.line; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = it.primary ? col.bg2 : col.text;
    ctx.font = it.kind === 'chip' ? ITEM_FONT_CHIP : ITEM_FONT_BTN; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(it.label, 0, 1);
    ctx.restore();
  }

  function drawItems(ctx, ox, oy) {
    const c = S.c, col = S.col;
    for (const pr of S.proj) drawPill(ctx, pr.x - ox, pr.y - oy, pr.item, pr.rot);
    for (const r of S.returns) {
      const u = r.t / r.dur, e = u * u * (3 - 2 * u);
      drawPill(ctx, r.x + (r.item.hx - r.x) * e - ox, r.y + (r.item.hy - r.y) * e - 60 * 4 * u * (1 - u) - oy, r.item, (1 - e) * 4);
    }
    const it = S.held;
    if (it && it.kind === 'chip') drawPill(ctx, c.x - ox, c.y - oy - (c.L + BODY) * c.sc - it.h / 2 - 4, it, 0);
    else if (it) {
      const sw = S.swing ? Math.min(1, S.swing.t / 0.22) : 0, ease = 1 - Math.pow(1 - sw, 3);
      const ang = c.face * (-0.9 + ease * 2.4); // wind-up to follow-through
      const gx = c.x - ox + c.face * 9 * c.sc, gy = c.y - oy - (c.L + 6) * c.sc;
      if (S.swing && S.swing.t < 0.28) {
        const base = c.face > 0 ? 0 : Math.PI;
        ctx.save(); ctx.globalAlpha = 0.35 * (1 - S.swing.t / 0.28); ctx.strokeStyle = col.amber; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(gx, gy, it.w * 0.9, base + c.face * -0.9, base + ang, c.face < 0); ctx.stroke(); ctx.restore();
      }
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(ang); drawPill(ctx, (c.face * it.w) / 2, 0, it, 0); ctx.restore();
    }
    // desktop hint: the key that picks this up
    const editHint = !S.held && !(S.near && S.near === c.ground) && S.editT && S.editT.kind !== 'bug' && S.stillT > 0.35;
    if (!touchUI && S.phase === 'play' && (S.near || editHint)) {
      const p = S.near;
      const x = editHint ? c.x - ox + 20 * c.sc : (p.x1 + p.x2) / 2 - ox, y = (editHint ? c.y - (c.L + BODY) * c.sc - 4 : p.y - 14) - oy + Math.sin(S.t * 5) * 1.5;
      ctx.save(); ctx.strokeStyle = col.amber; ctx.fillStyle = col.bg2; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x - 8, y - 8, 16, 16, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col.amber; ctx.font = '600 10px "Geist Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('E', x, y + 0.5);
      ctx.restore();
    }
  }

  // ---- toys: the page is a playground. Every change here is temporary and undone by resetToys() ----

  // HK rewrites whatever he stands on. Like the glitches, the element's own text only turns
  // transparent (nothing reflows) and the new copy is drawn on the canvas in the same font.
  const norm = (s) => (s || '').replace(/\s+/g, ' ').replace(/[\u2018\u2019]/g, "'").trim();
  function textLeaf(el) {
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) return el;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.data.trim() ? 1 : 3) });
    const n = w.nextNode();
    return n ? n.parentElement : null;
  }
  function findEdit() {
    const c = S.c, p = c.ground;
    if (!p || !p.el || p.off || p.kind === 'btn' || p.kind === 'goal' || p.el.matches('.chips li')) return null;
    if (p.el.matches('.facts li')) {
      const b = p.el.querySelector('b');
      if (b && /\d/.test(b.textContent)) return { el: p.el, kind: 'inflate' };
    }
    const hit = document.elementFromPoint(clamp(c.x - scrollX, 1, innerWidth - 1), clamp(p.y - scrollY + 6, 1, innerHeight - 1));
    let base = hit && hit !== p.el && p.el.contains(hit) ? hit : p.el;
    if (base === p.el && p.kind !== 'text') base = p.el.querySelector('h3, h4, b, strong, p') || p.el;
    const el = textLeaf(base);
    if (!el || el.closest('.egg-ui, .nav, .btn, button') || !norm(el.textContent) || norm(el.textContent).length > 320) return null;
    if (S.glitches.some((g) => g.el === el || g.el.contains(el) || el.contains(g.el))) return { el, kind: 'bug' };
    if (S.stink && el.contains(S.stink.em)) return null;
    return { el, kind: 'text' };
  }
  function updateEditT() {
    const c = S.c, key = c.ground ? S.plats.indexOf(c.ground) + ':' + Math.round(c.x / 12) + ':' + S.edits.size : '';
    if (key === S.editKey) return;
    S.editKey = key;
    S.editT = key && S.phase === 'play' ? findEdit() : null;
  }

  function fontOf(e, k) { return `${e.fs.style} ${e.fs.weight} ${e.fs.size * k}px ${e.fs.family}`; }
  function makeEdit(el) {
    const cs = getComputedStyle(el);
    const e = { el, saved: [], lines: [], text: '', t0: S.t, k: 1, color: cs.color, inline: cs.display.startsWith('inline'),
      fs: { style: cs.fontStyle, weight: cs.fontWeight, size: parseFloat(cs.fontSize), family: cs.fontFamily, ls: parseFloat(cs.letterSpacing) || 0, lh: parseFloat(cs.lineHeight) } };
    for (const x of [el, ...el.querySelectorAll('*')]) { e.saved.push([x, x.style.color]); x.style.color = 'transparent'; }
    S.edits.set(el, e);
    return e;
  }
  function dropEdit(e) {
    e.saved.forEach(([x, col]) => { x.style.color = col; if (!x.getAttribute('style')) x.removeAttribute('style'); });
    S.edits.delete(e.el); S.editKey = '';
  }
  function layoutEdit(e) {
    const ctx = S.ctx, ls = lineRects(e.el);
    if (!ls.length) { e.lines = []; return; }
    let blk = e.el;
    while (blk.parentElement && getComputedStyle(blk).display.startsWith('inline')) blk = blk.parentElement;
    const bcs = getComputedStyle(blk), br = blk.getBoundingClientRect();
    const L = br.left + parseFloat(bcs.paddingLeft), R = br.right - parseFloat(bcs.paddingRight);
    const center = bcs.textAlign === 'center' && !e.inline;
    const one = e.inline && ls.length === 1; // a word inside a sentence: stay on its line, shrink to fit
    const maxRows = one ? 1 : Math.max(ls.length, 1);
    const lh = ls.length > 1 ? ls[1].top - ls[0].top : e.fs.lh || e.fs.size * 1.2;
    const avail = (i) => (one ? Math.max(40, (ls[0].right - ls[0].left) * 1.2) : center || i ? R - L : R - ls[0].left);
    let k = 1, rows = [];
    for (;;) {
      ctx.font = fontOf(e, k); if ('letterSpacing' in ctx) ctx.letterSpacing = e.fs.ls * k + 'px';
      rows = []; let line = '';
      for (const wd of e.text.split(' ')) {
        const t = line ? line + ' ' + wd : wd;
        if (line && ctx.measureText(t).width > avail(rows.length)) { rows.push(line); line = wd; } else line = t;
      }
      rows.push(line);
      const wide = one && ctx.measureText(rows[0]).width > avail(0);
      if ((rows.length <= maxRows && !wide) || k < 0.55) break;
      k *= 0.9;
    }
    const asc = ctx.measureText('Hg').fontBoundingBoxAscent || e.fs.size * k * 0.8;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    e.k = k; e.center = center;
    e.lines = rows.map((t, i) => ({ t, x: (center ? (L + R) / 2 : i ? L : ls[0].left) + scrollX, base: ls[0].top + scrollY + asc + i * lh * k }));
  }

  function generic(orig) {
    const out = [];
    const hk = orig.replace(/\bI'm\b/g, 'HK is').replace(/\bI've\b/g, 'HK has').replace(/\bI\b/g, 'HK').replace(/\bmy\b/g, "HK's").replace(/\bMy\b/g, "HK's").replace(/\bme\b/g, 'HK').replace(/Hari Krishna|Hari/g, 'HK');
    if (hk !== orig) out.push({ t: hk, say: 'Fixed the credits.' });
    let lo = [];
    for (let i = 0; lo.join(' ').length < orig.length - 3; i++) lo.push(LOREM[i % LOREM.length]);
    lo = lo.join(' ') || 'lorem';
    out.push({ t: lo.charAt(0).toUpperCase() + lo.slice(1) + (/[.!?]$/.test(orig) ? '.' : ''), say: 'Lorem ipsum. Way more professional.' });
    out.push({ t: orig.replace(/[^\s]+/g, (w) => '█'.repeat(Math.min(w.length, 9))), say: 'Classified. Hari can neither confirm nor deny.' });
    out.push({ t: [...orig].reverse().join(''), say: '?siht daer uoy naC' });
    if (orig.toUpperCase() !== orig) out.push({ t: orig.toUpperCase(), say: 'NOW IT\'S IMPORTANT.' });
    return out;
  }
  function rewrite(el) {
    if (S.edits.get(el)?.live) { say('Hang on, still counting.', 1.4, true); return; }
    let cy = S.cyc.get(el);
    if (!cy) {
      const orig = norm(el.textContent), mine = REWRITES[orig];
      const opts = mine ? mine.map((t, i) => ({ t, say: EDIT_LINES[(S.editN + i) % EDIT_LINES.length] })) : generic(orig);
      S.cyc.set(el, (cy = { opts, i: 0 }));
    }
    const c = S.c;
    c.pose = 'point'; c.poseT = 0.3;
    for (let i = 0; i < 7; i++) S.parts.push({ x: c.x + (Math.random() - 0.5) * 30, y: c.y - 4, vx: (Math.random() - 0.5) * 90, vy: -80 - Math.random() * 120, life: 0.45 });
    if (cy.i >= cy.opts.length) {
      cy.i = 0;
      const e = S.edits.get(el); if (e) dropEdit(e);
      say('Fine. Put it back how he had it.', 2, true);
      return;
    }
    const o = cy.opts[cy.i++];
    const e = S.edits.get(el) || makeEdit(el);
    e.text = o.t; e.t0 = S.t; layoutEdit(e);
    S.editN++; S.editKey = '';
    say(o.say, 2.2, true);
    if (S.editN === 3) say('Every bit of text on this page is mine now.', 2.4);
  }
  // a stat line (li) whose number (b) spins up; the whole line is redrawn so the label makes room
  function inflate(li) {
    if (S.edits.get(li)) { say('Hang on, still counting.', 1.4, true); return; }
    const b = li.querySelector('b'), orig = b.textContent.trim(), m = orig.match(/\d+(?:\.\d+)?/);
    const n = parseFloat(m[0]), top = /top/i.test(orig) && /%/.test(orig), to = top ? 0.01 : Math.max(1000, n * 1000);
    const bs = getComputedStyle(b), bfont = `${bs.fontStyle} ${bs.fontWeight} ${bs.fontSize} ${bs.fontFamily}`, bcolor = bs.color; // read before the text is hidden
    const pre = norm([...li.childNodes].slice(0, [...li.childNodes].indexOf(b)).map((x) => x.textContent).join(''));
    const post = [...li.childNodes].slice([...li.childNodes].indexOf(b) + 1).map((x) => x.textContent).join('').replace(/\s+/g, ' ');
    const e = makeEdit(li);
    e.text = norm(li.textContent); layoutEdit(e);
    e.bfont = bfont; e.bcolor = bcolor; e.pre = pre ? pre + ' ' : ''; e.post = post;
    e.live = (u) => {
      const k = u < 0.9 ? 1 - Math.pow(1 - u / 0.9, 3) : u < 2.7 ? 1 : Math.max(0, 1 - (u - 2.7) / 0.6);
      const v = n + (to - n) * k;
      return orig.replace(m[0], top ? (v < 1 ? v.toFixed(2) : v < 10 ? v.toFixed(1) : String(Math.round(v))) : Math.round(v).toLocaleString('en-US'));
    };
    S.c.pose = 'point'; S.c.poseT = 0.3;
    say(top ? 'Top 0.01%. I double-checked.' : INFLATE_LINES[S.editN++ % INFLATE_LINES.length], 2.4, true);
  }
  function doEdit(t) {
    if (t.kind === 'bug') say('Squash the bug first. Then we talk copy.', 2, true);
    else if (t.kind === 'inflate') inflate(t.el);
    else rewrite(t.el);
  }

  function drawEdits(ctx, ox, oy, h) {
    const col = S.col;
    for (const e of S.edits.values()) {
      if (!e.lines.length) continue;
      ctx.font = fontOf(e, e.k); ctx.textBaseline = 'alphabetic';
      if ('letterSpacing' in ctx) ctx.letterSpacing = e.fs.ls * e.k + 'px';
      if (e.live) {
        const l = e.lines[0], y = l.base - oy, num = e.live(S.t - e.t0);
        let x = l.x - ox;
        ctx.textAlign = 'left'; ctx.fillStyle = e.color;
        if (e.pre) { ctx.fillText(e.pre, x, y); x += ctx.measureText(e.pre).width; }
        ctx.font = e.bfont; ctx.fillStyle = e.bcolor; ctx.fillText(num, x, y); x += ctx.measureText(num).width;
        ctx.font = fontOf(e, 1); ctx.fillStyle = e.color; ctx.fillText(e.post, x, y);
        continue;
      }
      // typed in, like someone is editing the page live
      let left = Math.floor((S.t - e.t0) * 70);
      ctx.fillStyle = e.color; ctx.textAlign = e.center ? 'center' : 'left';
      for (const l of e.lines) {
        if (left <= 0) break;
        const y = l.base - oy;
        const t = left >= l.t.length ? l.t : l.t.slice(0, left);
        left -= l.t.length + 1;
        if (y < -80 || y > h + 80) continue;
        ctx.fillText(t, l.x - ox, y);
        if (left < 0 && !e.center) { ctx.fillStyle = col.amber; ctx.fillRect(l.x - ox + ctx.measureText(t).width + 2, y - e.fs.size * e.k * 0.75, 2, e.fs.size * e.k * 0.85); ctx.fillStyle = e.color; }
      }
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }

  // paint: grab the blob on the language bar and the site's colours run while it's wet
  const hsl2rgb = (h, s, l) => {
    s /= 100; l /= 100;
    const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return [f(0), f(8), f(4)];
  };
  const VARS = ['--amber', '--cyan', '--mint', '--violet'];
  function startPaint() {
    S.paint = { t: 0, dur: 9, last: -1 };
    say('Wet paint! Everything is my colour now.', 2.6, true);
  }
  function paintFrame() {
    const p = S.paint; if (!p || S.t - p.last < 1 / 30) return;
    p.last = S.t;
    const light = document.documentElement.dataset.theme === 'light', L = light ? 38 : 66, hue = (S.t * 80) % 360;
    const rgb = [0, 130, 220, 290].map((o) => hsl2rgb((hue + o) % 360, 88, L));
    const hex = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
    const root = document.documentElement.style;
    VARS.forEach((v, i) => root.setProperty(v, hex(rgb[i])));
    S.col.amber = hex(rgb[0]);
    window.Scenes?.hk?.tint({ amber: rgb[0], cyan: rgb[1], mint: rgb[2], violet: rgb[3] });
  }
  function endPaint(quiet) {
    if (!S.paint) return;
    S.paint = null; S.paintCD = 6;
    VARS.forEach((v) => document.documentElement.style.removeProperty(v));
    if (!document.documentElement.getAttribute('style')) document.documentElement.removeAttribute('style');
    window.Scenes?.hk?.tint(null);
    readColors();
    if (!quiet) say('Paint dried. Back to amber.', 2.2);
  }

  // card doors
  function enterDoor(p) {
    const repo = p.el.matches('.repo');
    const others = S.plats.filter((q) => q.door && q !== p && !q.off && q.el.matches('.repo') === repo);
    if (!others.length) { say('Locked. It\'s the only door.', 1.8, true); return; }
    const far = others.filter((q) => Math.hypot(q.x1 - p.x1, q.y - p.y) > 150);
    const pool = far.length ? far : others, to = pool[Math.floor(Math.random() * pool.length)];
    S.door = { t: 0, from: p, to, moved: false };
    S.c.vx = 0; dip(p.el, 6);
  }
  function doorStep(dt) {
    const d = S.door, c = S.c;
    d.t += dt;
    if (d.t < 0.28) c.vis = 1 - d.t / 0.28;
    else if (!d.moved) {
      d.moved = true;
      c.x = clamp(c.x - d.from.x1 + d.to.x1, d.to.x1 + 14, d.to.x2 - 14); c.y = d.to.y; c.ground = d.to; c.vis = 0;
      dip(d.to.el, 6);
    } else if (d.t < 0.62) c.vis = Math.min(1, (d.t - 0.28) / 0.25);
    else {
      S.door = null; c.vis = 1; c.vy = -430; c.ground = null; c.squash = -0.3;
      say(DOOR_LINES[Math.floor(Math.random() * DOOR_LINES.length)], 2, true);
    }
  }

  // chips fall like dominoes when one is knocked
  function topple(q, dir, delay) {
    const o = dir > 0 ? '100% 100%' : '0% 100%';
    S.anims.push(q.el.animate([
      { transform: 'rotate(0deg)', transformOrigin: o },
      { transform: `rotate(${dir * 72}deg)`, transformOrigin: o, offset: 0.12 },
      { transform: `rotate(${dir * 72}deg)`, transformOrigin: o, offset: 0.78 },
      { transform: `rotate(${-dir * 6}deg)`, transformOrigin: o, offset: 0.9 },
      { transform: 'rotate(0deg)', transformOrigin: o },
    ], { duration: 2800, delay, easing: 'ease-in-out' }));
    S.timers.push(setTimeout(() => (q.off = true), delay + 120));
    S.timers.push(setTimeout(() => (q.off = false), delay + 2600));
  }

  // the heatmap lights up in a wave from where HK lands
  function flashHeat(x) {
    const cells = S.heatEl ? [...S.heatEl.children] : [];
    let n = 0;
    for (const cell of cells) {
      if (cell.style.visibility === 'hidden') continue;
      const r = cell.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 + scrollX - x);
      if (d > 320) continue;
      n++;
      S.anims.push(cell.animate([{ backgroundColor: S.col.amber, transform: 'scale(1.6)', offset: 0 }], { duration: 650, delay: d * 1.6, easing: 'ease-out' }));
    }
    if (n) once('heat', 'Look, I\'m contributing!', 2);
  }

  // the nav: tabs are a ceiling to bonk, the theme toggle grows a light-switch cord, the logo leaves a seat
  function navUp() { return S.nav && !S.nav.classList.contains('hide'); }
  function measureNav() {
    const r = (el) => el && el.getBoundingClientRect();
    S.navR = { tabs: [...document.querySelectorAll('#tabs a')].map((el) => ({ el, r: r(el) })), theme: r($('#theme-btn')) };
  }
  function bonkTab(t) {
    const el = t.el, n = (S.bonks.get(el) || 0) + 1;
    S.bonks.set(el, n);
    S.anims.push(el.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(16deg)' }, { transform: 'rotate(-10deg)' }, { transform: 'rotate(5deg)' }, { transform: 'rotate(0)' }], { duration: 800, easing: 'ease-out', composite: 'add' }));
    if (el.classList.contains('on')) say('Ow. We\'re already here.', 1.8, true);
    else if (n >= 2) { S.bonks.set(el, 0); say('Fine, I\'ll go.', 1.8, true); el.click(); }
    else say('Ow. Low ceiling. Again and I\'m going in.', 2.2, true);
  }
  function cordPos() {
    const t = S.navR && S.navR.theme; if (!t || !t.width) return null;
    const cd = S.cord, len = 34 + cd.pull * 14;
    const x0 = t.left + t.width / 2, y0 = t.bottom;
    return { x0, y0, x: x0 + Math.sin(cd.a) * len, y: y0 + Math.cos(cd.a) * len };
  }
  function navStep(dt) {
    const cd = S.cord;
    cd.va += (-cd.a * 40 - cd.va * 2.5) * dt; cd.a += cd.va * dt;
    cd.pull = Math.max(0, cd.pull - dt * 3); cd.cd -= dt;
    if (S.phase !== 'play' || !navUp()) return;
    if ((S.navT -= dt) <= 0) { S.navT = 0.5; measureNav(); }
    const c = S.c, b = cordPos();
    if (b) {
      const bx = b.x + scrollX, by = b.y + scrollY;
      if (Math.abs(bx - c.x) < 9 * c.sc + 6 && by > c.y - (c.L + BODY) * c.sc - 6 && by < c.y + 4) {
        cd.va += (c.vx / 120 || c.face) * 0.6;
        if (cd.cd <= 0) { cd.cd = 1; cd.pull = 1; window.__toggleTheme?.(); }
      }
    }
    if (S.home && S.home.mode === 'mark') {
      const r = S.home.r;
      if (Math.hypot(r.left + r.width / 2 + scrollX - c.x, r.top + r.height / 2 + scrollY - (c.y - 12)) < 50) once('seat', 'My parking spot. Nobody take it.', 2.2);
    }
  }
  function drawNav(ctx) {
    if ((S.phase !== 'play' && S.phase !== 'finish') || !navUp()) return;
    const col = S.col;
    if (S.home && S.home.mode === 'mark') {
      const r = S.home.r;
      ctx.save(); ctx.globalAlpha = 0.6; ctx.strokeStyle = col.amber; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.roundRect(r.left - 3, r.top - 1, r.width + 6, r.height + 2, 6); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = col.amber; ctx.font = '500 9px "Geist Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('brb', r.left + r.width / 2, r.top + r.height / 2 + 0.5); ctx.restore();
    }
    const b = cordPos();
    if (b) {
      ctx.save(); ctx.strokeStyle = col.muted; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = col.amber; ctx.beginPath(); ctx.ellipse(b.x, b.y + 3, 3.4, 5, S.cord.a, 0, 6.28); ctx.fill();
      ctx.restore();
    }
  }

  function resetToys() {
    S.anims.forEach((a) => a.cancel()); S.anims = [];
    S.timers.forEach(clearTimeout); S.timers = [];
    for (const p of S.plats) if (p.kind === 'chip' && p.off && !S.knocked.some((k) => k.el === p.el) && p.el && p.el.style.visibility !== 'hidden') p.off = false;
    [...S.edits.values()].forEach(dropEdit); S.cyc = new WeakMap();
    endPaint(true); S.paintCD = 0;
    S.sel = []; S.prints = []; S.door = null; S.c.vis = 1; S.bonks.clear();
  }

  function toyStep(dt) {
    const c = S.c;
    if (S.doorHold) {
      const d = S.doorHold;
      if (c.ground !== d.p || S.door) S.doorHold = null;
      else if (S.keys.down) { if ((d.t += dt) > 0.32) { S.doorHold = null; enterDoor(d.p); } }
      else { S.doorHold = null; dropThrough(); }
    }
    // live edits that finished counting go away
    for (const e of [...S.edits.values()]) if (e.live && S.t - e.t0 > 3.3) dropEdit(e);
    // running along text selects it
    if (c.ground && c.ground.kind === 'text' && Math.abs(c.vx) > 150) {
      let s = S.sel.find((q) => q.p === c.ground && q.live > 0);
      if (!s) S.sel.push((s = { p: c.ground, x1: c.x, x2: c.x, life: 1.6, live: 0 }));
      s.x1 = Math.max(c.ground.x1, Math.min(s.x1, c.x - 6)); s.x2 = Math.min(c.ground.x2, Math.max(s.x2, c.x + 6));
      s.life = 1.6; s.live = 0.15;
      if (s.x2 - s.x1 > 160) once('sel', touchUI ? 'Select all, but with feet.' : 'Ctrl+A, but with feet.', 2);
    }
    for (const q of S.sel) if ((q.live -= dt) <= 0) q.life -= dt;
    S.sel = S.sel.filter((q) => q.life > 0);
    // paint
    S.paintCD -= dt;
    const sp = S.paintSpot;
    if (sp && !S.paint && S.paintCD <= 0 && S.phase === 'play' && Math.hypot(sp.x - c.x, sp.y - (c.y - (c.L + 6) * c.sc)) < 24) startPaint();
    if (S.paint && (S.paint.t += dt) > S.paint.dur) endPaint();
    if (S.paint && c.ground && Math.abs(c.vx) > 20 && Math.abs(c.walk - (S.paint.w || 0)) > 1.4) {
      S.paint.w = c.walk;
      S.prints.push({ x: c.x - c.face * 3, y: c.ground.y, r: 2.4, col: S.col.amber, life: 5 });
    }
    S.prints = S.prints.filter((p) => (p.life -= dt) > 0);
    if (S.prints.length > 260) S.prints.splice(0, S.prints.length - 260);
    // what E would edit here, and a nudge the first time HK stands still on some text
    updateEditT();
    S.stillT = c.ground && Math.abs(c.vx) < 20 && S.editT ? S.stillT + dt : 0;
    if (S.stillT > 1.2 && S.editT.kind !== 'bug') once('edithint', touchUI ? 'Psst. Tap edit and I\'ll rewrite whatever I\'m standing on.' : 'Psst. Press E and I\'ll rewrite whatever I\'m standing on.', 3.2);
    if (c.ground && c.ground.door && S.phase === 'play') once('door', touchUI ? 'This card is a door. Tap enter to go in.' : 'This card is a door. Hold ↓ to go in.', 2.6);
  }

  // ---- simulation -----------------------------------------------------------------------------
  function step(dt) {
    const c = S.c;
    S.t += dt; S.pt += dt;
    if (S.bubble) { S.bubble.t += dt; if (S.bubble.t > S.bubble.dur) S.bubble = S.queue.shift() || null; }
    if (c.poseT > 0 && (c.poseT -= dt) <= 0) c.pose = '';
    S.parts = S.parts.filter((p) => (p.life -= dt) > 0 && ((p.x += p.vx * dt), (p.y += p.vy * dt), (p.vy += 500 * dt), true));
    S.glyphs = S.glyphs.filter((g) => ((g.vy += G * 0.8 * dt), (g.x += g.vx * dt), (g.y += g.vy * dt), (g.rot += g.vr * dt), g.y < scrollY + innerHeight + 200));

    if (S.phase === 'intro') return introStep();
    if (S.phase === 'outro') return outroStep();
    c.sc = Math.min(SC, c.sc + dt * 2.6);
    if (c.frozen) return;
    if (S.phase === 'play') { S.time += dt; S.idle += dt; }
    if (S.door) { doorStep(dt); return; }
    navStep(dt);
    if (S.idle > 9 && S.phase === 'play' && c.ground) { S.idle = -20; say(touchUI ? 'Hello? Slide your left thumb.' : 'Hello? Arrow keys.', 2.4); }

    // run
    const control = S.phase === 'play' && S.hurtT < 0.55;
    const dir = control ? (S.touchDir || (S.keys.right ? 1 : 0) - (S.keys.left ? 1 : 0)) : 0;
    const a = (c.ground ? ACC_G : ACC_A) * dt;
    if (!(c.padT > 0 && !dir)) c.vx += clamp(dir * RUN - c.vx, -a, a); // a pad's sideways drift holds unless you steer
    if (dir) c.face = dir;

    // jump: coyote time and a buffered press make it forgiving
    c.coyote = c.ground ? COYOTE : c.coyote - dt;
    c.buffer -= dt;
    if (c.ground) c.air = AIR_JUMPS;
    if (control && c.buffer > 0 && c.coyote > 0) { c.vy = -JUMP; c.ground = null; c.coyote = 0; c.buffer = 0; c.squash = -0.25; }
    else if (control && c.buffer > 0 && !c.ground && c.air > 0) {
      c.air--; c.vy = -AIR_JUMP; c.buffer = 0; c.squash = -0.3; c.spin = 1;
      for (let i = 0; i < 6; i++) S.parts.push({ x: c.x + (i - 2.5) * 3, y: c.y, vx: (i - 2.5) * 40, vy: 60 + Math.random() * 40, life: 0.35 });
      if (!S.said.air) { S.said.air = 1; if (c.air === 0) say('Triple jump. I\'ve been practising.', 2); }
    }
    if (c.spin > 0) c.spin = Math.max(0, c.spin - dt / 0.34);
    if (c.padT > 0 && (c.padT -= dt) <= 0 && !dir) c.vx = 0; // at the top of a pad launch: drop straight onto the ledge
    if (c.ignoreT > 0 && (c.ignoreT -= dt) <= 0) c.ignore = null;
    if (!c.ground) c.vy = Math.min(MAXFALL, c.vy + G * (c.vy < 0 && !S.keys.jump && S.phase !== 'airintro' && c.padT <= 0 ? 2.3 : 1) * dt);

    const px = c.x, py = c.y;
    c.x += c.vx * dt; c.y += c.vy * dt;
    const vyPre = c.vy;
    const hw = 12 * c.sc;
    if (c.x < hw) { c.x = hw; c.vx = 0; } else if (c.x > S.W - hw) { c.x = S.W - hw; c.vx = 0; }

    if (c.ground) {
      const g = c.ground;
      if (g.off || c.x < g.x1 - HW || c.x > g.x2 + HW) c.ground = null; // walked off the edge
      else {
        c.y = g.y;
        const pad = S.phase === 'play' && !S.keys.down && S.pads.find((d) => d.p === g && Math.abs(d.x - c.x) < 10);
        if (pad) launch(pad);
      }
    } else if (c.vy >= 0) {
      let best = null;
      for (const p of S.plats) {
        if (p.off || p === c.ignore) continue;
        if (py <= p.y + 0.5 && c.y >= p.y && c.x >= p.x1 - HW && c.x <= p.x2 + HW && (!best || p.y < best.y)) best = p;
      }
      if (best) land(best, c.vy);
    } else {
      // moving up: heads knock chips loose and the headline's h out of "think"
      const head = c.y - (c.L + BODY) * c.sc, phead = py - (c.L + BODY) * c.sc;
      for (const p of S.plats) {
        if (p.kind !== 'chip' || p.off || !p.el || c.padT > 0) continue; // a pad launch flies past chips
        if (phead >= p.y2 && head < p.y2 && c.x > p.x1 && c.x < p.x2) { knock(p); c.vy = 80; break; }
      }
      if (S.phase === 'play' && navUp() && S.navR) for (const t of S.navR.tabs) {
        const by = t.r.bottom + scrollY;
        if (phead >= by && head < by && c.x > t.r.left + scrollX && c.x < t.r.right + scrollX) { bonkTab(t); c.vy = 120; break; }
      }
      const th = S.think;
      if (th && phead >= th.y2 && head < th.y2 && c.x > th.x1 - 4 && c.x < th.x2 + 4) stinkify();
    }

    for (const it of S.items) if (!it.got && Math.hypot(it.x - c.x, it.y - (c.y - (c.L + 6) * c.sc)) < 22) collect(it);
    toyStep(dt);
    bugStep(dt, py, vyPre);

    if (c.ground && Math.abs(c.vx) > 20) c.walk += Math.abs(c.vx) * dt * 0.085;
    c.squash += (0 - c.squash) * Math.min(1, dt * 14);
  }

  // the logo grows legs and hops out
  function introStep() {
    const c = S.c, h = S.home, t = S.pt;
    if (h.mode === 'mark') {
      c.tremble = t < 0.55 ? 1 : 0;
      c.L = clamp((t - 0.55) / 0.45, 0, 1) * LEG;
      c.y = h.base + 1 + c.L + scrollY;
      c.squash = t > 1.0 ? Math.min(0.45, (t - 1.0) * 2.4) : 0;
      if (t > 1.2) hop();
    } else {
      const peek = clamp(t / 0.5, 0, 1);
      c.tremble = t > 0.5 && t < 0.8 ? 1 : 0;
      c.L = clamp((t - 0.6) / 0.4, 0, 1) * LEG;
      c.y = (h.clip - 1) + peek * (h.base - h.clip + 1) + c.L + scrollY;
      c.squash = t > 1.0 ? Math.min(0.45, (t - 1.0) * 2.4) : 0;
      if (t > 1.2) hop();
    }
  }
  function hop() {
    const c = S.c;
    c.tremble = 0; c.squash = -0.3;
    c.face = c.x - scrollX < innerWidth / 2 ? 1 : -1;
    c.vx = 170 * c.face; c.vy = -560;
    S.phase = 'airintro';
  }

  // back home: an arc to the nav, legs fold away
  function outroStep() {
    const c = S.c, h = S.home, t = S.pt, T = 0.75;
    const tx = h.x, ty = (h.mode === 'mark' ? h.base + 1 : h.base) + LEG;
    if (t < T) {
      const u = t / T, e = u * u * (3 - 2 * u);
      const peak = Math.min(S.from.y, ty) - 70;
      c.x = S.from.x + (tx - S.from.x) * e + scrollX;
      const lin = S.from.y + (ty - S.from.y) * e;
      c.y = lin - 4 * (Math.max(0, Math.min(S.from.y, ty) - peak)) * u * (1 - u) + scrollY;
      c.L = LEG; c.face = tx > S.from.x ? 1 : -1;
      c.sc = SC + (1 - SC) * e;
    } else {
      const u = clamp((t - T) / 0.35, 0, 1);
      c.L = LEG * (1 - u);
      c.x = tx + scrollX;
      if (h.mode === 'mark') c.y = h.base + 1 + c.L + scrollY;
      else {
        const sink = clamp((t - T - 0.35) / 0.35, 0, 1);
        c.y = h.base + c.L - sink * (h.base - h.clip + 1) + scrollY;
      }
      if (t > T + (h.mode === 'mark' ? 0.4 : 0.75)) cleanup();
    }
  }

  // ---- camera -----------------------------------------------------------------------------------
  function camera(dt) {
    if (S.phase !== 'play' && S.phase !== 'airintro' && S.phase !== 'finish') return;
    const maxY = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const target = clamp(S.c.y - innerHeight * 0.55, 0, maxY);
    const y = scrollY + (target - scrollY) * (1 - Math.exp(-dt * 6));
    if (Math.abs(y - scrollY) > 0.5) scrollTo({ top: Math.round(y), behavior: 'instant' });
  }

  // ---- drawing ----------------------------------------------------------------------------------
  function tick(now) {
    if (!S) return;
    const dt = Math.min(0.05, (now - S.last) / 1000); S.last = now;
    S.acc += dt;
    while (S && S.acc >= STEP) { step(STEP); if (S) S.acc -= STEP; }
    if (!S) return;
    camera(dt);
    paintFrame();
    draw();
    if (S.hudTime) { S.hudTime.textContent = fmt(S.time); S.hudGot.textContent = S.items.length ? `◆ ${S.got}/${S.items.length}` : ''; if (S.hudBugs) S.hudBugs.textContent = S.bugs.length ? `bugs ${S.fixed}/${S.bugs.length}` : ''; }
    S.raf = requestAnimationFrame(tick);
  }

  function draw() {
    const { canvas, ctx, col } = S;
    const dpr = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const ox = scrollX, oy = scrollY;

    // collectibles
    if (S.phase === 'play' || S.phase === 'finish') {
      S.items.forEach((it, i) => {
        if (it.got) return;
        const x = it.x - ox, y = it.y - oy + Math.sin(S.t * 3 + i) * 2.5;
        if (y < -20 || y > h + 20) return;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(S.t * 4 + i); ctx.fillStyle = col.amber; ctx.fillRect(-7, -7, 14, 14);
        ctx.globalAlpha = 1; ctx.fillRect(-4, -4, 8, 8);
        ctx.restore();
      });
    }
    for (const p of S.parts) { ctx.fillStyle = p.coral ? col.coral : col.amber; ctx.globalAlpha = p.life / 0.55; ctx.fillRect(p.x - ox - 1.5, p.y - oy - 1.5, 3, 3); }
    ctx.globalAlpha = 1;
    for (const g of S.glyphs) {
      ctx.save(); ctx.translate(g.x - ox, g.y - oy); ctx.rotate(g.rot);
      ctx.font = g.font; ctx.fillStyle = col.amber; ctx.textAlign = 'center'; ctx.fillText(g.ch, 0, 0); ctx.restore();
    }

    for (const q of S.sel) {
      const y = q.p.lt - oy; if (y < -60 || y > h + 60) continue;
      ctx.globalAlpha = 0.3 * Math.min(1, q.life / 0.6); ctx.fillStyle = col.amber;
      ctx.fillRect(q.x1 - ox, y, q.x2 - q.x1, q.p.y2 - q.p.lt);
    }
    for (const p of S.prints) { ctx.globalAlpha = Math.min(1, p.life / 1.5) * 0.85; ctx.fillStyle = p.col; ctx.beginPath(); ctx.ellipse(p.x - ox, p.y - oy - 1, p.r, p.r * 0.55, 0, 0, 6.28); ctx.fill(); }
    ctx.globalAlpha = 1;
    drawEdits(ctx, ox, oy, h);
    if (S.paintSpot && !S.paint && S.paintCD <= 0 && S.phase === 'play') {
      const x = S.paintSpot.x - ox, y = S.paintSpot.y - oy + Math.sin(S.t * 3) * 2;
      if (y > -20 && y < h + 20) {
        ctx.save(); ctx.translate(x, y);
        const g = ctx.createLinearGradient(-6, -8, 6, 8);
        for (let i = 0; i < 4; i++) g.addColorStop(i / 3, `hsl(${(S.t * 120 + i * 90) % 360} 85% 62%)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -10); ctx.bezierCurveTo(7, -2, 7, 7, 0, 7); ctx.bezierCurveTo(-7, 7, -7, -2, 0, -10); ctx.fill();
        ctx.restore();
      }
    }
    drawNav(ctx);
    if (S.stink) { const k = S.stink; ctx.font = k.font; ctx.fillStyle = k.color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('st', k.x - ox, k.base - oy); }
    if (S.phase === 'play' || S.phase === 'finish') for (const d of S.pads) {
      const x = d.x - ox, y = d.p.y - oy;
      if (y < -30 || y > h + 30) continue;
      d.t = Math.max(0, d.t - 1 / 60);
      const k = d.t > 0 ? 1.8 : 1 + Math.sin(S.t * 4 + d.x) * 0.06; // springs stretch when used, breathe otherwise
      ctx.save(); ctx.strokeStyle = col.amber; ctx.fillStyle = col.amber; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 7, y);
      for (let i = 1; i <= 4; i++) ctx.lineTo(x + (i % 2 ? 7 : -7), y - i * 2.2 * k);
      ctx.stroke();
      ctx.beginPath(); ctx.roundRect(x - 10, y - 4 * 2.2 * k - 3, 20, 3, 1.5); ctx.fill();
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(S.t * 5 + d.x); ctx.font = '600 9px "Geist Mono", monospace'; ctx.textAlign = 'center';
      ctx.fillText('▲', x, y - 4 * 2.2 * k - 7);
      ctx.restore();
    }
    drawBugs(ctx, ox, oy, w, h);
    drawHK(ctx, S.c.x - ox, S.c.y - oy);
    drawItems(ctx, ox, oy);
    if (S.bubble) drawBubble(ctx, S.c.x - ox, S.c.y - oy - (S.c.L + BODY) * S.c.sc - 6 - (S.held && S.held.kind === 'chip' ? S.held.h + 6 : 0));
    if (touchUI && S.phase === 'play' && S.time < 5) drawThumbs(ctx, w, h, 1 - Math.max(0, S.time - 3.5) / 1.5);
  }

  function drawHK(ctx, x, y) {
    const c = S.c, col = S.col;
    ctx.save();
    if (S.home && S.home.mode === 'under' && (S.phase === 'intro' || (S.phase === 'outro' && S.pt > 0.75))) {
      ctx.beginPath(); ctx.rect(0, S.home.clip, innerWidth, innerHeight); ctx.clip(); // peeking out from under the nav
    }
    if (c.tremble) x += (Math.random() - 0.5) * 1.8;
    ctx.translate(x, y);
    if (c.vis < 1) { if (c.vis <= 0.02) { ctx.restore(); return; } ctx.globalAlpha = c.vis; }
    const sq = c.squash, vs = 0.4 + 0.6 * c.vis; ctx.scale(c.sc * vs * (1 + sq * 0.35), c.sc * vs * (1 - sq * 0.35));
    if (c.spin > 0) { const my = -(c.L + BODY / 2); ctx.translate(0, my); ctx.rotate((1 - c.spin) * Math.PI * 2 * c.face); ctx.translate(0, -my); }
    ctx.font = FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const tw = ctx.measureText('HK').width + 1;
    const L = c.L, k = L / LEG, hipY = -L, top = hipY - BODY, shY = hipY - 6;
    ctx.strokeStyle = col.amber; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // legs
    if (L > 0.3) {
      const air = !c.ground && S.phase !== 'intro' && S.phase !== 'outro';
      const moving = c.ground && Math.abs(c.vx) > 20;
      for (const i of [-1, 1]) {
        const hx = i * 3.5;
        let fx, fy;
        if (air) { fx = hx * 1.5 + (c.vy < 0 ? -c.face : c.face * 1.5); fy = c.vy < 0 ? -LEG * 0.35 : 0; }
        else if (moving) { const p = c.walk + (i < 0 ? 0 : Math.PI); fx = hx + Math.sin(p) * 5 * c.face; fy = -Math.max(0, -Math.cos(p)) * 3; }
        else { fx = hx * 1.25; fy = 0; }
        const footX = hx + (fx - hx) * k, footY = hipY + (fy - hipY) * k;
        const kneeX = (hx + footX) / 2 + c.face * 1.8 * k, kneeY = (hipY + footY) / 2;
        ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();
      }
    }
    // arms
    if (L > 0.3) {
      const A = ARM * k;
      for (const i of [-1, 1]) {
        const sx = i * (tw / 2 + 0.5);
        let hx, hy, ex, ey;
        if (S.held && S.held.kind === 'chip') { ex = sx + i * 2.5; ey = top - 2; hx = i * 3; hy = top - 6; }
        else if (S.held && i === c.face) { ex = sx + i * 3; ey = shY - 1; hx = sx + i * 5; hy = shY - 1; }
        else if (c.pose === 'shield') { ex = sx + i * 3; ey = top - 1; hx = i * 2; hy = top - 4; }
        else if ((c.pose === 'point' || c.pose === 'throw') && i === c.face) { ex = sx + i * A * 0.6; ey = shY - 2; hx = sx + i * A * 1.3; hy = shY - 5; }
        else if (!c.ground && S.phase !== 'intro' && S.phase !== 'outro' && c.vy < 0) { ex = sx + i * 3; ey = shY - 3; hx = sx + i * 4; hy = shY - A; }
        else {
          const sw = c.ground && Math.abs(c.vx) > 20 ? Math.sin(c.walk + (i < 0 ? Math.PI : 0)) * 0.8 : Math.sin(S.t * 2 + i) * 0.12;
          const ang = i * 0.45 + sw * c.face;
          hx = sx + Math.sin(ang) * A; hy = shY + Math.cos(ang) * A; ex = (sx + hx) / 2 + i; ey = (shY + hy) / 2;
        }
        ctx.beginPath(); ctx.moveTo(sx, shY); ctx.lineTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
      }
    }
    // body: the logo itself
    ctx.fillStyle = col.amber;
    ctx.fillText('HK', 0, hipY - 1);
    ctx.restore();
  }

  function drawBubble(ctx, x, headY) {
    const b = S.bubble, col = S.col;
    const fade = Math.min(1, b.t / 0.12, (b.dur - b.t) / 0.2);
    if (fade <= 0) return;
    ctx.save(); ctx.globalAlpha = fade;
    ctx.font = BUBBLE_FONT;
    const maxW = Math.min(210, innerWidth - 40), words = b.text.split(' '), lines = [];
    let line = '';
    for (const wd of words) { const tl = line ? line + ' ' + wd : wd; if (ctx.measureText(tl).width > maxW && line) { lines.push(line); line = wd; } else line = tl; }
    lines.push(line);
    const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18, bh = lines.length * 16 + 12;
    let below = headY - bh - 12 < 60;
    const bx = clamp(x - bw / 2, 8, innerWidth - bw - 8);
    const by = below ? S.c.y - scrollY + 12 : headY - bh - 8;
    ctx.fillStyle = col.bg2; ctx.strokeStyle = col.line; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 9); ctx.fill(); ctx.stroke();
    const tx = clamp(x, bx + 12, bx + bw - 12);
    ctx.beginPath();
    if (below) { ctx.moveTo(tx - 5, by + 0.5); ctx.lineTo(tx, by - 5); ctx.lineTo(tx + 5, by + 0.5); }
    else { ctx.moveTo(tx - 5, by + bh - 0.5); ctx.lineTo(tx, by + bh + 5); ctx.lineTo(tx + 5, by + bh - 0.5); }
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = col.text; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, bx + 9, by + 7 + i * 16));
    ctx.restore();
  }

  function drawThumbs(ctx, w, h, a) {
    ctx.save(); ctx.globalAlpha = Math.max(0, a) * 0.5;
    ctx.strokeStyle = S.col.muted; ctx.fillStyle = S.col.muted; ctx.lineWidth = 1.5;
    ctx.font = '500 11px "Geist Mono", monospace'; ctx.textAlign = 'center';
    [[w * 0.22, '← run →'], [w * 0.78, 'jump']].forEach(([x, label]) => {
      ctx.beginPath(); ctx.arc(x, h - 90, 30, 0, 6.28); ctx.stroke();
      ctx.fillText(label, x, h - 44);
    });
    ctx.restore();
  }

  window.HKGame = { start, stop };
})();
