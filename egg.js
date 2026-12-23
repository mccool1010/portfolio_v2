/* Something lives in the nav. This file only listens; the rest loads when it's asked to.
   The ways in are stored as SHA-256 hashes, so reading this won't tell you what they are. */
(function () {
  console.log('%cLooking for the combo? It\'s hashed. Read the README.', 'font: 12px ui-monospace, monospace; color: #ffb547');

  var LOCKS = [
    { n: 6, hash: '714bc501561ae3b94599aaf6261afd9b6f751618199929aa96bb878f01bb1f93', buf: [], last: 0 }, // keys
    { n: 5, hash: 'eb1f79bd5de95ad8e96dcf2e06131a249cb04a723a812806eb0cca33ed51be43', buf: [], last: 0 }, // taps
  ];
  var GAP = 4000; // ms between inputs before the sequence starts over
  var busy = false;

  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }

  function feed(lock, token) {
    if (busy || window.__hkGameOn || !(window.crypto && crypto.subtle)) return;
    var now = Date.now();
    if (now - lock.last > GAP) lock.buf = [];
    lock.last = now;
    lock.buf.push(token);
    if (lock.buf.length > lock.n) lock.buf.shift();
    if (lock.buf.length < lock.n) return;
    var attempt = lock.buf.join(' ');
    crypto.subtle.digest('SHA-256', new TextEncoder().encode('hk-egg:' + attempt)).then(function (d) {
      if (hex(d) === lock.hash) { lock.buf = []; wake(); }
    });
  }

  function wake() {
    if (busy || window.__hkGameOn) return;
    if (window.HKGame) { window.HKGame.start(); return; }
    busy = true;
    var s = document.createElement('script');
    s.src = 'game.js';
    s.onload = function () { busy = false; if (window.HKGame) window.HKGame.start(); };
    s.onerror = function () { busy = false; };
    document.head.appendChild(s);
  }

  addEventListener('keydown', function (e) {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    feed(LOCKS[0], e.key.length === 1 ? e.key.toLowerCase() : e.key);
  });

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('#tabs a[data-go]');
    if (a) feed(LOCKS[1], a.dataset.go);
  }, true);
})();
