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
  const LEG = 9, ARM = 7, BODY = 12, HW = 7; // limb lengths, body height, half foot-span
  const SC = 1.8; // out of the nav HK stretches to this size (it was squeezed in there)
  const FONT = '600 14px "Geist Mono", ui-monospace, monospace';
  const BUBBLE_FONT = '500 12px Geist, ui-sans-serif, system-ui, sans-serif';
  const BEST_KEY = 'hk-egg-best';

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
    S.col = { amber: v('--amber'), text: v('--text'), bg2: v('--bg-2'), line: v('--line-2'), muted: v('--muted') };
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
      plats.push({ x1: r.left + sx, x2: r.right + sx, y: r.top + sy, y2: r.bottom + sy, kind, el, off: false });
    };
    page.querySelectorAll('h1, h2, .lede, .big, .section-head p, .case h3, .one, .result').forEach((el) => {
      for (const l of lineRects(el)) add({ left: l.left, right: l.right, top: l.top + (l.bottom - l.top) * 0.17, bottom: l.bottom }, 'text', el);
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

    // collectibles: one per case study on this page, with a line about it
    const old = S.items || [];
    S.items = [...page.querySelectorAll('.case')].map((el, i) => {
      const r = el.getBoundingClientRect();
      const title = (el.querySelector('h3')?.textContent || '').trim();
      const res = (el.querySelector('.result')?.textContent || '').trim().replace(/\s+/g, ' ');
      const merged = el.querySelector('.badge.merged') ? 'Merged upstream.' : '';
      return { x: r.right + sx - 34, y: r.top + sy - 18, got: old[i]?.got || false, fact: `${title}. ${res ? res.charAt(0).toUpperCase() + res.slice(1) + '.' : merged}`.trim() };
    });

    // the headline gag: "think" can lose its h
    S.think = null;
    const em = page.querySelector('h1 em');
    if (em && !S.stink) {
      const node = [...em.childNodes].find((n) => n.nodeType === 3 && n.data.includes('think'));
      if (node) {
        const i = node.data.indexOf('think'), rg = document.createRange();
        rg.setStart(node, i); rg.setEnd(node, i + 5); const w = rg.getBoundingClientRect();
        rg.setStart(node, i + 1); rg.setEnd(node, i + 2); const h = rg.getBoundingClientRect();
        S.think = { em, x1: w.left + sx, x2: w.right + sx, y2: w.bottom + sy - w.height * 0.15, h: { x: h.left + h.width / 2 + sx, top: h.top + sy, height: h.height, width: h.width } };
      }
    }
    if (S.c.ground && !plats.includes(S.c.ground)) S.c.ground = null;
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
      c: { sc: 1, x: 0, y: 0, vx: 0, vy: 0, face: 1, ground: null, L: 0, squash: 0, walk: 0, pose: '', poseT: 0, coyote: 0, buffer: 0, ignore: null, ignoreT: 0, frozen: false, tremble: 0 },
      keys: { left: false, right: false, jump: false, down: false }, touchDir: 0, touches: new Map(),
      bubble: null, queue: [], said: {}, items: [], plats: [], parts: [], glyphs: [], knocked: [],
      time: 0, got: 0, idle: 0, stink: false, hidden: false, cleanup: [],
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
        S.home = { mode: 'mark', x: r.left + r.width / 2, base: r.top + r.height / 2 + 5 };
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
    S.hud.innerHTML = '<span class="egg-time">0:00.0</span><span class="egg-got"></span><button class="egg-x" type="button" aria-label="Put HK back">✕</button>';
    S.hud.querySelector('.egg-x').addEventListener('click', stop);
  }

  function stop() {
    if (!S || S.phase === 'outro') return;
    if (S.phase === 'intro' || !S.home) { cleanup(); return; }
    S.end?.remove(); S.end = null;
    S.hud.remove();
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
    if (k === 'down' && !S.keys.down) dropThrough();
    S.keys[k] = true;
  }

  function listen() {
    on(window, 'keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); stop(); return; }
      if (S.phase === 'finish') return; // let Tab / Enter reach the end panel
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
      say(light ? 'Light mode?? Really?' : 'Ahh. Much better.', 2.4, true);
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

  function dropThrough() {
    const c = S.c;
    if (!c.ground || c.ground.kind === 'goal' || S.phase !== 'play') return;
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
    c.ground = p; c.y = p.y; c.vy = 0;
    c.squash = Math.min(0.5, v / 1700);
    if (S.phase === 'airintro') beginPlay();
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

  function beginPlay() {
    S.phase = 'play'; S.time = 0;
    document.body.appendChild(S.hud);
    S.hudTime = S.hud.querySelector('.egg-time'); S.hudGot = S.hud.querySelector('.egg-got');
    say(touchUI ? 'I\'m out! Left thumb runs, right thumb jumps.' : 'I\'m out! ← → to run, Space to jump, ↓ to drop.', 3.4);
    say(clockLine(), 3.2);
    if (S.items.length) say(`Grab the ◆ on each project. Then find the bottom.`, 3.2);
    else say('Find the bottom of the page.', 2.6);
  }

  function finish() {
    S.phase = 'finish';
    const c = S.c; c.vx = 0; c.pose = 'point'; c.poseT = 1e9;
    let best = null; try { best = parseFloat(localStorage.getItem(BEST_KEY)); } catch {}
    const isBest = !(best > 0) || S.time < best;
    if (isBest) { try { localStorage.setItem(BEST_KEY, String(S.time)); } catch {} }
    say('You found me.', 99, true);
    S.hud.remove(); // the panel shows the time
    const mail = $('a[data-link="email"]')?.getAttribute('href');
    const total = S.items.length;
    const body = `Found HK in ${fmt(S.time)}${total ? ` with ${S.got}/${total} ◆` : ''}.\nMy local time: ${new Date().toLocaleString()}`;
    S.end = document.createElement('div');
    S.end.className = 'egg-ui egg-end'; S.end.setAttribute('role', 'dialog'); S.end.setAttribute('aria-label', 'You found HK');
    S.end.innerHTML = `<p><b>Found in ${fmt(S.time)}</b>${total ? ` · ◆ ${S.got}/${total}` : ''} · ${isBest ? '<span class="egg-new">new best</span>' : `best ${fmt(best)}`}<br>Not many people get this far. Tell him you did?</p>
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
    S.items.forEach((it) => (it.got = false)); S.got = 0; S.said = {};
    scrollTo({ top: 0, behavior: 'instant' });
    build();
    const c = S.c;
    Object.assign(c, { sc: SC, x: S.W * 0.5, y: 40, vx: 0, vy: 0, ground: null, pose: '', poseT: 0, frozen: false });
    S.phase = 'play'; S.time = 0; S.bubble = null; S.queue = [];
    document.body.appendChild(S.hud);
    say('Again! Faster this time.', 2.2);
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
    if (S.idle > 9 && S.phase === 'play' && c.ground) { S.idle = -20; say(touchUI ? 'Hello? Slide your left thumb.' : 'Hello? Arrow keys.', 2.4); }

    // run
    const control = S.phase === 'play';
    const dir = control ? (S.touchDir || (S.keys.right ? 1 : 0) - (S.keys.left ? 1 : 0)) : 0;
    const a = (c.ground ? ACC_G : ACC_A) * dt;
    c.vx += clamp(dir * RUN - c.vx, -a, a);
    if (dir) c.face = dir;

    // jump: coyote time and a buffered press make it forgiving
    c.coyote = c.ground ? COYOTE : c.coyote - dt;
    c.buffer -= dt;
    if (control && c.buffer > 0 && c.coyote > 0) { c.vy = -JUMP; c.ground = null; c.coyote = 0; c.buffer = 0; c.squash = -0.25; }
    if (c.ignoreT > 0 && (c.ignoreT -= dt) <= 0) c.ignore = null;
    if (!c.ground) c.vy = Math.min(MAXFALL, c.vy + G * (c.vy < 0 && !S.keys.jump && S.phase !== 'airintro' ? 2.3 : 1) * dt);

    const px = c.x, py = c.y;
    c.x += c.vx * dt; c.y += c.vy * dt;
    const hw = 12 * c.sc;
    if (c.x < hw) { c.x = hw; c.vx = 0; } else if (c.x > S.W - hw) { c.x = S.W - hw; c.vx = 0; }

    if (c.ground) {
      const g = c.ground;
      if (g.off || c.x < g.x1 - HW || c.x > g.x2 + HW) c.ground = null; // walked off the edge
      else c.y = g.y;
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
        if (p.kind !== 'chip' || p.off || !p.el) continue;
        if (phead >= p.y2 && head < p.y2 && c.x > p.x1 && c.x < p.x2) { knock(p); c.vy = 80; break; }
      }
      const th = S.think;
      if (th && phead >= th.y2 && head < th.y2 && c.x > th.x1 - 4 && c.x < th.x2 + 4) stinkify();
    }

    for (const it of S.items) if (!it.got && Math.hypot(it.x - c.x, it.y - (c.y - (c.L + 6) * c.sc)) < 22) collect(it);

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
    draw();
    if (S.hudTime) { S.hudTime.textContent = fmt(S.time); S.hudGot.textContent = S.items.length ? `◆ ${S.got}/${S.items.length}` : ''; }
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
    ctx.fillStyle = col.amber;
    for (const p of S.parts) { ctx.globalAlpha = p.life / 0.55; ctx.fillRect(p.x - ox - 1.5, p.y - oy - 1.5, 3, 3); }
    ctx.globalAlpha = 1;
    for (const g of S.glyphs) {
      ctx.save(); ctx.translate(g.x - ox, g.y - oy); ctx.rotate(g.rot);
      ctx.font = g.font; ctx.fillStyle = col.amber; ctx.textAlign = 'center'; ctx.fillText(g.ch, 0, 0); ctx.restore();
    }

    if (S.stink) { const k = S.stink; ctx.font = k.font; ctx.fillStyle = k.color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText('st', k.x - ox, k.base - oy); }
    drawHK(ctx, S.c.x - ox, S.c.y - oy);
    if (S.bubble) drawBubble(ctx, S.c.x - ox, S.c.y - oy - (S.c.L + BODY) * S.c.sc - 6);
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
    const sq = c.squash; ctx.scale(c.sc * (1 + sq * 0.35), c.sc * (1 - sq * 0.35));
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
        if (c.pose === 'shield') { ex = sx + i * 3; ey = top - 1; hx = i * 2; hy = top - 4; }
        else if (c.pose === 'point' && i === c.face) { ex = sx + i * A * 0.6; ey = shY - 2; hx = sx + i * A * 1.3; hy = shY - 5; }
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
