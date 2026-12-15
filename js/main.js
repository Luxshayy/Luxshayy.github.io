/* ==========================================================================
   Lakshay Khandelwal · portfolio scripts (vanilla, no dependencies)
   Every feature is optional: the page is fully readable without this file.

   Modules (in order):
     1. helpers & feature flags
     2. theme toggle
     3. boot intro
     4. hero glyph field (canvas)
     5. kinetic hero name (variable font width)
     6. rotating titles (typewriter)
     7. scroll engine: progress bar, pinned project track, timeline rail
     8. reveals, counters, active nav
     9. pointer effects: cursor, magnetic buttons, spotlight, portrait tilt
    10. copy email, toast, mailto form
    11. command palette / shell
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- 1. Helpers & feature flags ---------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  // The email address lives in one place: the contact link in index.html
  var emailLink = $('.email');
  var EMAIL = emailLink ? emailLink.textContent.trim() : '';

  if (!finePointer) root.classList.add('no-hover');
  // Show the right modifier key in the "Commands" button
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) {
    $$('.mod-key').forEach(function (el) { el.textContent = '⌘'; });
  }

  function store(kind, key, val) {
    try {
      var s = kind === 'local' ? localStorage : sessionStorage;
      if (val === undefined) return s.getItem(key);
      s.setItem(key, val);
    } catch (e) { return null; }
  }

  /* ---------- 2. Theme toggle ---------- */
  var field = { rebuild: function () {} }; // replaced by the hero field below
  var themeBtn = $('#themeToggle');
  function syncThemeButton() {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    themeBtn.setAttribute('aria-label', 'Switch to ' + next + ' theme');
  }
  function toggleTheme() {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store('local', 'lk-theme', root.dataset.theme);
    syncThemeButton();
    field.rebuild();
    return root.dataset.theme;
  }
  themeBtn.addEventListener('click', toggleTheme);
  syncThemeButton();

  /* ---------- 3. Boot intro (plays once per session; skippable) ---------- */
  var heroReady = false;
  var onHeroReady = [];
  function heroIsReady() { heroReady = true; onHeroReady.forEach(function (fn) { fn(); }); }

  (function boot() {
    var el = $('#boot');
    if (!root.classList.contains('booting')) { if (el) el.remove(); heroIsReady(); return; }

    var log = $('#bootLog');
    var lines = [
      ['dim', 'LK-BIOS 2026.12  ·  x86_64'],
      ['', 'Memory check ............ ok'],
      ['', 'Detecting drives ........ /dev/portfolio'],
      ['ok', '[ ok ] Mounting /home/lakshay'],
      ['ok', '[ ok ] Loading projects: mindspace fintrack remoteshiksha tunexury rose voxora kairox*'],
      ['ok', '[ ok ] Loading research: icicc-2026'],
      ['ok', '[ ok ] Starting display'],
      ['', ''],
      ['', 'Welcome.']
    ];
    var i = 0, done = false, timer;
    var skipEvents = ['keydown', 'pointerdown', 'wheel', 'touchstart'];

    function next() {
      if (done) return;
      if (i >= lines.length) { timer = setTimeout(finish, 380); return; }
      var span = document.createElement('span');
      if (lines[i][0]) span.className = lines[i][0];
      span.textContent = lines[i][1] + '\n';
      log.appendChild(span);
      i++;
      timer = setTimeout(next, 100 + Math.random() * 110);
    }
    function finish() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      store('session', 'lk-booted', '1');
      el.classList.add('is-leaving');
      // Reveal the name as the curtain lifts
      setTimeout(function () { root.classList.remove('booting'); heroIsReady(); }, 250);
      setTimeout(function () { el.remove(); }, 900);
      skipEvents.forEach(function (t) { window.removeEventListener(t, finish); });
    }
    skipEvents.forEach(function (t) { window.addEventListener(t, finish, { passive: true }); });
    setTimeout(next, 120);
  })();

  /* ---------- 4. Hero glyph field ----------
     A grid of dim hex glyphs. Around the pointer (or an autopilot point on
     touch devices) cells heat up, turn amber and flicker into letters.
     Static glyphs are drawn once to an offscreen canvas; each frame only
     the warm cells are drawn on top. Paused when the hero is offscreen.   */
  field = (function () {
    var canvas = $('#field');
    if (!canvas || !canvas.getContext) return field;
    var ctx = canvas.getContext('2d');
    var base = document.createElement('canvas');
    var bctx = base.getContext('2d');
    var HEX = '0123456789ABCDEF';
    var WORD = 'LAKSHAYKHANDELWAL';
    var dpr = 1, W = 0, H = 0, cell = 20, cols = 0, rows = 0;
    var glyphs = [], heat = new Float32Array(0), baseAlpha;
    var colBase = '138,145,165', colHot = '255,176,0';
    var px = -9999, py = -9999, tx = -9999, ty = -9999;
    var lastMove = 0, visible = true, running = false, t0 = performance.now();

    function readColors() {
      var cs = getComputedStyle(root);
      colBase = cs.getPropertyValue('--field-base').trim() || colBase;
      colHot = cs.getPropertyValue('--field-hot').trim() || colHot;
    }
    function font() { return (cell * 0.55) + 'px "Martian Mono", ui-monospace, monospace'; }

    function setup() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      W = r.width; H = r.height;
      cell = W < 600 ? 18 : 22;
      cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
      canvas.width = base.width = Math.round(W * dpr);
      canvas.height = base.height = Math.round(H * dpr);
      var n = cols * rows;
      glyphs = new Array(n); heat = new Float32Array(n); baseAlpha = new Float32Array(n);
      for (var k = 0; k < n; k++) {
        glyphs[k] = HEX[(Math.random() * 16) | 0];
        // ~45% of cells stay empty; the rest get a faint random alpha
        baseAlpha[k] = Math.random() < 0.45 ? 0 : 0.05 + Math.random() * 0.13;
      }
      rebuild();
    }

    function rebuild() {
      readColors();
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.clearRect(0, 0, W, H);
      bctx.font = font();
      bctx.textAlign = 'center'; bctx.textBaseline = 'middle';
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var k = y * cols + x;
          if (!baseAlpha[k]) continue;
          bctx.fillStyle = 'rgba(' + colBase + ',' + baseAlpha[k] + ')';
          bctx.fillText(glyphs[k], x * cell + cell / 2, y * cell + cell / 2);
        }
      }
      draw(performance.now());
    }

    function draw(now) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(base, 0, 0);
      if (reduceMotion) return;

      // Autopilot: when the pointer has been idle (or on touch), a point drifts on a slow Lissajous path
      if (now - lastMove > 2500) {
        var t = (now - t0) / 1000;
        tx = W * (0.62 + 0.26 * Math.sin(t * 0.31));
        ty = H * (0.45 + 0.3 * Math.sin(t * 0.47 + 1));
        if (px < -1000) { px = tx; py = ty; }
      }
      px += (tx - px) * 0.12; py += (ty - py) * 0.12;

      var R = Math.min(220, Math.max(140, W * 0.13));
      var cx0 = Math.max(0, ((px - R) / cell) | 0), cx1 = Math.min(cols - 1, ((px + R) / cell) | 0);
      var cy0 = Math.max(0, ((py - R) / cell) | 0), cy1 = Math.min(rows - 1, ((py + R) / cell) | 0);
      for (var y = cy0; y <= cy1; y++) {
        for (var x = cx0; x <= cx1; x++) {
          var dx = x * cell + cell / 2 - px, dy = y * cell + cell / 2 - py;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < R) { var k = y * cols + x; var v = 1 - d / R; v *= v; if (v > heat[k]) heat[k] = v; }
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = font();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (var i = 0, n = heat.length; i < n; i++) {
        var h = heat[i];
        if (h < 0.02) { heat[i] = 0; continue; }
        heat[i] = h * 0.94; // decay leaves a short comet trail
        if (Math.random() < h * 0.08) {
          glyphs[i] = h > 0.55 ? WORD[(Math.random() * WORD.length) | 0] : HEX[(Math.random() * 16) | 0];
        }
        var gx = (i % cols) * cell + cell / 2, gy = ((i / cols) | 0) * cell + cell / 2;
        ctx.fillStyle = 'rgba(' + colHot + ',' + Math.min(1, h * 1.1 + 0.05) + ')';
        ctx.fillText(glyphs[i], gx, gy);
      }
    }

    function loop(now) {
      if (!visible || document.hidden) { running = false; return; }
      draw(now);
      requestAnimationFrame(loop);
    }
    function start() { if (!running && !reduceMotion) { running = true; requestAnimationFrame(loop); } }

    var hero = $('.hero');
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      var r = canvas.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top; lastMove = performance.now();
    }, { passive: true });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting; if (visible) start();
      }).observe(hero);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });

    var lastW = window.innerWidth, rt;
    window.addEventListener('resize', function () {
      // Ignore height-only resizes (mobile URL bar showing/hiding) unless large
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (window.innerWidth !== lastW || Math.abs(canvas.getBoundingClientRect().height - H) > 120) { lastW = window.innerWidth; setup(); }
      }, 150);
    });
    setup();
    // Redraw once the mono font is available so glyphs use it
    if (document.fonts && document.fonts.load) document.fonts.load('12px "Martian Mono"').then(rebuild, function () {});
    start();
    return { rebuild: rebuild };
  })();

  /* ---------- 5. Kinetic hero name ----------
     Letters near the pointer widen (variable font "wdth" axis) and glow;
     far letters condense. Only runs on fine pointers with motion allowed.
     The name box uses `contain: layout` so this re-layout stays local.    */
  (function kinetic() {
    var lines = $$('[data-kinetic]');
    var letters = [];
    lines.forEach(function (line) {
      var text = line.textContent;
      line.textContent = '';
      var wrap = document.createElement('span');
      text.split('').forEach(function (c) {
        var s = document.createElement('span');
        s.className = 'ch'; s.textContent = c;
        wrap.appendChild(s); letters.push(s);
      });
      line.appendChild(wrap);
    });
    if (reduceMotion || !finePointer) return;

    var centers = [], hero = $('.hero'), raf = 0, mx = 0, my = 0, active = false;
    function measure() {
      letters.forEach(function (l) { l.style.removeProperty('--w'); });
      centers = letters.map(function (l) {
        var r = l.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 + window.scrollY };
      });
    }
    function update() {
      raf = 0;
      var sigma = Math.max(110, window.innerWidth * 0.08);
      letters.forEach(function (l, i) {
        var c = centers[i];
        if (!c) return;
        var dx = mx - c.x, dy = (my + window.scrollY) - c.y;
        var g = active ? Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma)) : 0;
        // Distant letters condense slightly, the nearest letter stretches wide
        l.style.setProperty('--w', (84 + 46 * g).toFixed(1));
        l.classList.toggle('is-hot', g > 0.8);
      });
    }
    hero.addEventListener('pointermove', function (e) {
      if (!heroReady) return;
      mx = e.clientX; my = e.clientY; active = true;
      if (!raf) raf = requestAnimationFrame(update);
    }, { passive: true });
    hero.addEventListener('pointerleave', function () {
      active = false;
      letters.forEach(function (l) { l.style.removeProperty('--w'); l.classList.remove('is-hot'); });
    });
    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(measure, 200); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure); else measure();
    onHeroReady.push(function () { setTimeout(measure, 1300); });
  })();

  /* ---------- 6. Rotating titles ---------- */
  (function typer() {
    var el = $('#typer');
    if (!el) return;
    var titles = ['Aspiring Software Developer', 'Software Engineer', 'Full-Stack Developer'];
    var t = 0;
    if (reduceMotion) {
      // No typing animation; just swap the title every few seconds
      setInterval(function () { t = (t + 1) % titles.length; el.textContent = titles[t]; }, 3500);
      return;
    }
    var text = titles[0], deleting = true, hold = 2200;
    function tick() {
      if (document.hidden) { setTimeout(tick, 500); return; }
      if (deleting) {
        text = text.slice(0, -1);
        el.textContent = text;
        if (!text) { deleting = false; t = (t + 1) % titles.length; }
        setTimeout(tick, 28);
      } else {
        var full = titles[t];
        text = full.slice(0, text.length + 1);
        el.textContent = text;
        if (text === full) { deleting = true; setTimeout(tick, hold); }
        else setTimeout(tick, 55 + Math.random() * 45);
      }
    }
    setTimeout(tick, hold + 800);
  })();

  /* ---------- 7. Scroll engine (one rAF-throttled handler) ---------- */
  var bar = $('#scrollBar');
  var track = $('#track'), rail = $('#rail');
  var timeline = $('#timeline'), tlItems = $$('.tl');
  var mqWide = window.matchMedia('(min-width: 1024px) and (min-height: 640px)');
  var horiz = { on: false, top: 0, dist: 0 };

  // Pinned horizontal project track: vertical scroll drives translateX
  function setupTrack() {
    var want = mqWide.matches && !reduceMotion;
    track.classList.toggle('is-horizontal', want);
    rail.style.transform = '';
    if (!want) { track.style.height = ''; horiz.on = false; return; }
    horiz.dist = Math.max(0, rail.scrollWidth - window.innerWidth);
    track.style.height = (horiz.dist + window.innerHeight) + 'px';
    horiz.top = track.getBoundingClientRect().top + window.scrollY;
    horiz.on = true;
  }
  // Keyboard users: tabbing into an offscreen card scrolls the page so that card is in view
  rail.addEventListener('focusin', function (e) {
    if (!horiz.on) return;
    var card = e.target.closest('.proj');
    if (!card) return;
    var pad = parseFloat(getComputedStyle(rail).paddingLeft) || 0;
    var x = clamp(card.offsetLeft - pad, 0, horiz.dist);
    // 'instant' because 'auto' would defer to the CSS smooth scrolling
    window.scrollTo({ top: horiz.top + x, behavior: 'instant' });
    $('.track__sticky', track).scrollLeft = 0;
    onScroll();
  });

  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY, vh = window.innerHeight;
    var max = document.documentElement.scrollHeight - vh;
    bar.style.transform = 'scaleX(' + (max > 0 ? y / max : 0).toFixed(4) + ')';

    if (horiz.on) {
      var p = clamp((y - horiz.top) / (horiz.dist || 1), 0, 1);
      rail.style.transform = 'translate3d(' + (-p * horiz.dist).toFixed(1) + 'px,0,0)';
    }

    if (timeline) {
      var r = timeline.getBoundingClientRect();
      var line = vh * 0.6;
      timeline.style.setProperty('--fill', clamp((line - r.top) / r.height, 0, 1).toFixed(3));
      tlItems.forEach(function (li) { li.classList.toggle('is-lit', li.getBoundingClientRect().top < line); });
    }
  }
  function requestScroll() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }
  window.addEventListener('scroll', requestScroll, { passive: true });

  var rt2, lastWidth = window.innerWidth;
  function relayout() { setupTrack(); onScroll(); }
  window.addEventListener('resize', function () {
    clearTimeout(rt2);
    rt2 = setTimeout(function () {
      // Skip height-only changes on touch (URL bar) to avoid scroll jumps
      if (!finePointer && window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth; relayout();
    }, 150);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  window.addEventListener('load', relayout);
  relayout();

  /* ---------- 8. Reveals, counters, active nav ---------- */
  var hasIO = 'IntersectionObserver' in window;
  var reveals = $$('[data-reveal]');
  if (!hasIO || reduceMotion) {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var rio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (el) { rio.observe(el); });
  }

  // Project cards: mark as seen (starts the small preview animations)
  if (hasIO) {
    var pio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle('is-seen', e.isIntersecting); });
    }, { threshold: 0.25 });
    $$('.proj').forEach(function (el) { pio.observe(el); });
  } else {
    $$('.proj').forEach(function (el) { el.classList.add('is-seen'); });
  }

  // Counters: count up once when visible. The HTML already holds the real value for no-JS.
  if (hasIO && !reduceMotion) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        cio.unobserve(e.target);
        var el = e.target, end = +el.dataset.count, start = performance.now(), dur = 1400;
        (function step(now) {
          var p = Math.min(1, (now - start) / dur);
          el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4)));
          if (p < 1) requestAnimationFrame(step);
        })(start);
      });
    }, { threshold: 0.6 });
    $$('[data-count]').forEach(function (el) { el.textContent = '0'; cio.observe(el); });
  }

  // Active section in the nav
  var navLinks = $$('.nav a');
  if (hasIO) {
    var nio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        navLinks.forEach(function (a) {
          var on = a.getAttribute('href') === '#' + e.target.id;
          a.classList.toggle('is-active', on);
          if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main > section').forEach(function (s) { nio.observe(s); });
  }

  /* ---------- 9. Pointer effects ---------- */
  // Portrait fallback: monogram if the photo is missing
  var portrait = $('.portrait'), pImg = $('#portraitImg');
  if (pImg) {
    var fail = function () { portrait.classList.add('no-photo'); };
    pImg.addEventListener('error', fail);
    if (pImg.complete && pImg.naturalWidth === 0 && pImg.currentSrc) fail();
  }
  // Touch: tap the portrait to reveal colour
  if (!finePointer && portrait) {
    var capHint = $('.portrait__cap span:last-child'); if (capHint) capHint.textContent = 'tap for colour';
    portrait.addEventListener('click', function () { portrait.classList.toggle('is-color'); });
  }

  if (finePointer && !reduceMotion) {
    // Ring cursor that eases after the pointer (the native cursor stays visible)
    var cur = $('#cursor'), cx = -100, cy = -100, kx = -100, ky = -100, cRaf = 0;
    root.classList.add('has-cursor');
    var moveCursor = function () {
      kx += (cx - kx) * 0.22; ky += (cy - ky) * 0.22;
      cur.style.transform = 'translate3d(' + kx.toFixed(1) + 'px,' + ky.toFixed(1) + 'px,0)';
      cRaf = (Math.abs(cx - kx) + Math.abs(cy - ky) > 0.3) ? requestAnimationFrame(moveCursor) : 0;
    };
    window.addEventListener('pointermove', function (e) {
      cx = e.clientX; cy = e.clientY;
      cur.classList.remove('is-hidden');
      if (!cRaf) cRaf = requestAnimationFrame(moveCursor);
    }, { passive: true });
    document.addEventListener('pointerover', function (e) {
      cur.classList.toggle('is-link', !!e.target.closest('a, button, [role="option"], input, textarea, label'));
    });
    root.addEventListener('pointerleave', function () { cur.classList.add('is-hidden'); });

    // Magnetic buttons
    $$('[data-magnetic]').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty('--mx', ((e.clientX - r.left - r.width / 2) * 0.25).toFixed(1) + 'px');
        b.style.setProperty('--my', ((e.clientY - r.top - r.height / 2) * 0.35).toFixed(1) + 'px');
      });
      b.addEventListener('pointerleave', function () { b.style.setProperty('--mx', '0px'); b.style.setProperty('--my', '0px'); });
    });

    // Spotlight glow following the pointer inside project cards
    $$('[data-spot]').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--sx', (e.clientX - r.left + 32) + 'px');
        card.style.setProperty('--sy', (e.clientY - r.top + 32) + 'px');
      });
    });

    // Portrait tilt
    var frame = $('.portrait__frame');
    if (portrait && frame) {
      portrait.addEventListener('pointermove', function (e) {
        var r = frame.getBoundingClientRect();
        var nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5;
        frame.style.setProperty('--ry', (nx * 10).toFixed(2) + 'deg');
        frame.style.setProperty('--rx', (-ny * 10).toFixed(2) + 'deg');
      });
      portrait.addEventListener('pointerleave', function () {
        frame.style.setProperty('--rx', '0deg'); frame.style.setProperty('--ry', '0deg');
      });
    }
  }

  /* ---------- 10. Copy email, toast, mailto form ---------- */
  var toastEl = $('#toast'), toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2400);
  }
  function copyEmail() {
    function legacy() {
      var ta = document.createElement('textarea');
      ta.value = EMAIL; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      toast(ok ? 'Email copied' : 'Couldn’t copy. Select the address and copy it manually.');
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(EMAIL).then(function () { toast('Email copied'); }, legacy);
    } else legacy();
  }
  $$('[data-copy-email]').forEach(function (b) { b.addEventListener('click', copyEmail); });

  var form = $('#mailForm');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nameEl = form.elements.name, msgEl = form.elements.message, err = $('#formError');
      var name = nameEl.value.trim(), msg = msgEl.value.trim();
      nameEl.setAttribute('aria-invalid', String(!name));
      msgEl.setAttribute('aria-invalid', String(!msg));
      if (!name || !msg) {
        err.textContent = !name && !msg ? 'Add your name and a message.' : !name ? 'Add your name.' : 'Add a message.';
        (!name ? nameEl : msgEl).focus();
        return;
      }
      err.textContent = '';
      var href = emailLink.getAttribute('href') + '?subject=' + encodeURIComponent('Hello from ' + name) +
                 '&body=' + encodeURIComponent(msg + '\n\n- ' + name);
      window.location.href = href;
      toast('Opening your email app');
    });
  }

  /* ---------- 11. Command palette / shell ----------
     Ctrl/Cmd+K opens it as a command palette; ` (backtick) opens it as a shell.
     Typing filters the list; Enter runs the highlighted command, or the
     typed text as a shell command if nothing matches.                      */
  (function palette() {
    var dlg = $('#palette');
    if (!dlg || typeof dlg.showModal !== 'function') {
      // Very old browsers: hide the button rather than show something broken
      var ob = $('#openPalette'); if (ob) ob.hidden = true;
      return;
    }
    var input = $('#paletteInput'), list = $('#paletteList'), out = $('#paletteOut');
    var sel = 0, shown = [];

    function close() { if (dlg.open) dlg.close(); }
    function go(id) {
      return function () {
        close();
        var t = document.getElementById(id);
        if (!t) return;
        t.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
        t.setAttribute('tabindex', '-1');
        t.focus({ preventScroll: true });
      };
    }
    function open(url) { return function () { close(); window.open(url, '_blank', 'noopener'); }; }
    function print(html) { var d = document.createElement('div'); d.innerHTML = html; out.appendChild(d); out.scrollTop = out.scrollHeight; }

    var cmds = [
      { id: 'about', label: 'Go to About', run: go('about') },
      { id: 'projects', label: 'Go to Projects', run: go('projects') },
      { id: 'experience', label: 'Go to Research & Experience', alias: ['research', 'journey'], run: go('journey') },
      { id: 'skills', label: 'Go to Skills', run: go('skills') },
      { id: 'contact', label: 'Go to Contact', run: go('contact') },
      { id: 'email', label: 'Copy email address', run: function () { copyEmail(); print('copied <span class="hl">' + EMAIL + '</span>'); } },
      { id: 'resume', label: 'Download résumé (PDF)', alias: ['cv'], run: function () {
        close();
        var a = document.createElement('a'); a.href = 'assets/resume.pdf'; a.download = '';
        document.body.appendChild(a); a.click(); a.remove();
      } },
      { id: 'github', label: 'Open GitHub', run: open('https://github.com/Luxshayy') },
      { id: 'linkedin', label: 'Open LinkedIn', run: open('https://www.linkedin.com/in/lakshay-khandelwal-5208a3279/') },
      { id: 'theme', label: 'Toggle light / dark theme', run: function () { print('theme set to <span class="hl">' + toggleTheme() + '</span>'); } },
      { id: 'help', label: 'List shell commands', run: function () {
        print('available commands:\n' + cmds.filter(function (c) { return !c.hidden; }).map(function (c) {
          return '  <span class="hl">' + (c.id + '           ').slice(0, 11) + '</span>' + c.label;
        }).join('\n'));
      } },
      { id: 'whoami', label: 'Who is this?', run: function () { print('Lakshay Khandelwal. B.Tech IT (BPIT, 2026). Builds web apps in JS and Node, solves problems in C++, and is planning an OS in C and x86-64 Assembly.'); } },
      { id: 'ls', label: 'List projects', run: function () { print('mindspace/  fintrack/  remoteshiksha/  tunexury/  language-of-a-rose/  voxora/  kairox*/\nsnake-game/  tic-tac-toe/  solar-system-animation/'); } },
      { id: 'kairox', label: 'About KairoxOS*', run: function () { print('KairoxOS* is a hobby x86-64 OS in C and Assembly, tested in QEMU.\nstatus: <span class="hl">in planning</span>. This shell is a website pretending.\n*working name, subject to change'); } },
      { id: 'clear', label: 'Clear the shell output', run: function () { out.innerHTML = ''; } },
      { id: 'exit', label: 'Close', run: close },
      { id: 'sudo', hidden: true, label: '', run: function () { print('lakshay is not in the sudoers file. This incident will be reported.'); } }
    ];

    function render() {
      var q = input.value.trim().toLowerCase();
      shown = cmds.filter(function (c) {
        if (c.hidden) return false;
        if (!q) return true;
        return c.id.indexOf(q) === 0 || c.label.toLowerCase().indexOf(q) !== -1 ||
               (c.alias || []).some(function (a) { return a.indexOf(q) === 0; });
      });
      sel = clamp(sel, 0, Math.max(0, shown.length - 1));
      list.innerHTML = '';
      shown.forEach(function (c, i) {
        var li = document.createElement('li');
        li.id = 'pal-' + c.id; li.setAttribute('role', 'option');
        li.innerHTML = '<b>' + c.id + '</b><span>' + c.label + '</span>';
        li.addEventListener('click', function () { exec(c); });
        li.addEventListener('pointermove', function () { if (sel !== i) { sel = i; mark(); } });
        list.appendChild(li);
      });
      mark();
    }
    function mark() {
      $$('li', list).forEach(function (li, i) { li.setAttribute('aria-selected', i === sel ? 'true' : 'false'); });
      var cur = shown[sel];
      if (cur) {
        input.setAttribute('aria-activedescendant', 'pal-' + cur.id);
        var li = document.getElementById('pal-' + cur.id); if (li) li.scrollIntoView({ block: 'nearest' });
      } else input.removeAttribute('aria-activedescendant');
    }
    function exec(c) {
      print('<span class="cmd">$ ' + c.id + '</span>');
      input.value = ''; sel = 0;
      c.run();
      if (dlg.open) { render(); input.focus(); }
    }
    function runTyped() {
      var raw = input.value.trim();
      var word = raw.split(/\s+/)[0].toLowerCase();
      var exact = cmds.filter(function (c) { return c.id === word || (c.alias || []).indexOf(word) !== -1; })[0];
      if (exact) return exec(exact);
      if (shown[sel]) return exec(shown[sel]);
      if (!raw) return;
      var safe = raw.replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; });
      print('<span class="cmd">$ ' + safe + '</span>\ncommand not found: ' + safe + '. Type <span class="hl">help</span> to see commands.');
      input.value = ''; render();
    }

    function show(asShell) {
      if (dlg.open) return;
      input.value = ''; sel = 0; render();
      if (asShell && !out.childNodes.length) print('KairoxOS* shell, website edition. Type <span class="hl">help</span>.');
      dlg.showModal();
      input.focus();
    }

    input.addEventListener('input', function () { sel = 0; render(); });
    input.addEventListener('keydown', function (e) {
      var n = Math.max(1, shown.length);
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % n; mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + n) % n; mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); runTyped(); }
    });
    $('#paletteForm').addEventListener('submit', function (e) { e.preventDefault(); });
    $('#paletteClose').addEventListener('click', close);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); }); // backdrop click
    $('#openPalette').addEventListener('click', function () { show(false); });

    document.addEventListener('keydown', function (e) {
      var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (dlg.open) close(); else show(false); }
      else if (e.key === '`' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); show(true); }
    });
  })();

  /* ---------- misc ---------- */
  var yr = $('#year'); if (yr) yr.textContent = new Date().getFullYear();
})();
