(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- boot sequence (once per tab) ---------- */
  var boot = $('#boot');
  function endBoot() { boot.classList.add('done'); document.body.style.overflow = ''; }
  if (reduce || sessionStorage.getItem('booted')) {
    boot.style.display = 'none';
  } else {
    document.body.style.overflow = 'hidden';
    var lines = [
      '> booting rohith.os v2026',
      '> mounting burntstack ........ ok',
      '> loading client builds ...... 4 found',
      '> warming up ml models ....... ok',
      '> status: taking projects'
    ];
    var out = $('#bootlog'), i = 0, timer;
    (function next() {
      if (i >= lines.length) { timer = setTimeout(done, 350); return; }
      out.textContent += lines[i++] + '\n';
      timer = setTimeout(next, 260);
    })();
    function done() { clearTimeout(timer); sessionStorage.setItem('booted', '1'); endBoot(); }
    $('#bootskip').addEventListener('click', done);
  }

  /* ---------- scroll progress + reveal ---------- */
  var bar = $('#progress');
  function onScroll() {
    var h = document.documentElement;
    bar.style.transform = 'scaleX(' + (h.scrollTop / (h.scrollHeight - h.clientHeight || 1)) + ')';
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: .15 });
  $$('.reveal').forEach(function (el) { io.observe(el); });

  /* ---------- counters ---------- */
  var cio = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      cio.unobserve(e.target);
      var el = e.target, end = +el.dataset.count, suf = el.dataset.suffix || '', t0 = null;
      if (reduce) { el.textContent = end.toLocaleString('en-IN') + suf; return; }
      (function step(t) {
        if (!t0) t0 = t;
        var p = Math.min((t - t0) / 1400, 1), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
        el.textContent = v.toLocaleString('en-IN') + (p === 1 ? suf : '');
        if (p < 1) requestAnimationFrame(step);
      })(performance.now());
    });
  }, { threshold: .6 });
  $$('[data-count]').forEach(function (el) { cio.observe(el); });

  /* ---------- name scramble ---------- */
  var h1 = $('#name');
  if (!reduce) {
    var final = ['Rohith', 'Uppunuthula'], glyph = 'ABCDEFGHJKLMNPQRSTUVWXYZ01234567#/<>_';
    var frame = 0, total = 28;
    var iv = setInterval(function () {
      frame++;
      h1.innerHTML = final.map(function (w) {
        return w.split('').map(function (c, k) {
          return frame > total * (k + 3) / (w.length + 3) ? c : glyph[Math.floor(Math.random() * glyph.length)];
        }).join('');
      }).join('<br>');
      if (frame >= total + 4) { clearInterval(iv); h1.innerHTML = 'Rohith<br>Uppunuthula'; }
    }, 40);
  }

  /* ---------- local clock ---------- */
  var clock = $('#clock');
  function tick() {
    clock.textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) + ' IST';
  }
  tick(); setInterval(tick, 30000);

  /* ---------- halftone portrait ---------- */
  var cv = $('#portrait'), ctx = cv.getContext('2d');
  var grid = null, W = 0, H = 0, dpr = 1, cell = 7, mouse = { x: -999, y: -999, on: false }, running = false, scan = 0, visible = true;
  var img = new Image();
  img.onload = build;
  img.onerror = function () { grid = null; };
  img.src = 'images/portrait.webp';

  function build() {
    var r = cv.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr;
    cell = W < 360 ? 5 : 7;
    var cols = Math.floor(W / cell), rows = Math.floor(H / cell);
    var o = document.createElement('canvas'); o.width = cols; o.height = rows;
    var oc = o.getContext('2d', { willReadFrequently: true });
    oc.fillStyle = '#fff'; oc.fillRect(0, 0, cols, rows);
    oc.drawImage(img, 0, 0, cols, rows);
    var d = oc.getImageData(0, 0, cols, rows).data;
    grid = { cols: cols, rows: rows, v: new Float32Array(cols * rows) };
    for (var k = 0; k < cols * rows; k++) {
      var R = d[k * 4], G = d[k * 4 + 1], B = d[k * 4 + 2];
      var lum = (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255;
      var white = Math.min(R, G, B) > 232;           /* white studio background */
      var row = Math.floor(k / cols), fade = Math.min(1, (rows - row) / (rows * 0.14));
      grid.v[k] = white ? 0 : (0.1 + 0.9 * Math.pow(lum, 0.55)) * fade;
    }
    if (!running) { running = true; requestAnimationFrame(draw); }
  }

  function draw(t) {
    if (!grid) { running = false; return; }
    if (visible || reduce) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var cols = grid.cols, rows = grid.rows, R = 90;
      scan = (t / 14) % (H + 160);
      for (var y = 0; y < rows; y++) {
        for (var x = 0; x < cols; x++) {
          var v = grid.v[y * cols + x];
          if (v <= 0.02) continue;
          var px = x * cell + cell / 2, py = y * cell + cell / 2;
          var dx = px - mouse.x, dy = py - mouse.y, dist = Math.sqrt(dx * dx + dy * dy), push = 0, heat = 0;
          if (mouse.on && dist < R) { var f = 1 - dist / R; push = f * f * 22; heat = f; px += dx / (dist || 1) * push; py += dy / (dist || 1) * push; }
          var band = Math.max(0, 1 - Math.abs(py - scan) / 40);
          var rad = v * cell * 0.5 * (1 + heat * 0.7 + band * 0.5);
          var g = Math.round(236 - heat * 120 - band * 90), b = Math.round(227 - heat * 190 - band * 160);
          ctx.fillStyle = 'rgb(' + (heat + band > 0.05 ? 255 : 239) + ',' + g + ',' + b + ')';
          ctx.beginPath(); ctx.arc(px, py, Math.max(rad, 0.4), 0, 6.2832); ctx.fill();
        }
      }
    }
    if (reduce) { running = false; return; }
    requestAnimationFrame(draw);
  }
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(cv);
  function setMouse(e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = true; }
  cv.addEventListener('pointermove', setMouse);
  cv.addEventListener('pointerdown', setMouse);
  cv.addEventListener('pointerleave', function () { mouse.on = false; });
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (img.complete && img.naturalWidth) build(); }, 150); });

  /* ---------- draggable windows ---------- */
  var z = 5;
  $$('.win').forEach(function (w) {
    var bar = $('.bar', w), sx, sy, ox, oy, dragging = false;
    bar.addEventListener('pointerdown', function (e) {
      if (window.innerWidth <= 980) return;
      dragging = true; sx = e.clientX; sy = e.clientY; ox = w.offsetLeft; oy = w.offsetTop;
      w.classList.add('drag'); w.style.zIndex = ++z; bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var p = w.parentElement, nx = ox + e.clientX - sx, ny = oy + e.clientY - sy;
      nx = Math.max(0, Math.min(nx, p.clientWidth - w.offsetWidth));
      ny = Math.max(0, Math.min(ny, p.clientHeight - w.offsetHeight));
      w.style.left = nx + 'px'; w.style.top = ny + 'px';
    });
    function up() { dragging = false; w.classList.remove('drag'); }
    bar.addEventListener('pointerup', up); bar.addEventListener('pointercancel', up);
    w.addEventListener('pointerdown', function () { w.style.zIndex = ++z; });
  });

  /* ---------- custom cursor ---------- */
  var cur = $('#cursor');
  if (window.matchMedia('(hover:hover) and (pointer:fine)').matches && !reduce) {
    var cx = 0, cy = 0, tx = 0, ty = 0;
    window.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; cur.classList.add('on'); });
    document.addEventListener('pointerleave', function () { cur.classList.remove('on'); });
    (function loop() { cx += (tx - cx) * .22; cy += (ty - cy) * .22; cur.style.transform = 'translate(' + (cx - 7) + 'px,' + (cy - 7) + 'px)'; requestAnimationFrame(loop); })();
    document.addEventListener('pointerover', function (e) { cur.classList.toggle('big', !!e.target.closest('a,button,.bar,.card')); });
  }

  /* ---------- copy email ---------- */
  function copyMail() {
    var m = 'rohith@burntstack.com', b = $('#copymail');
    (navigator.clipboard ? navigator.clipboard.writeText(m) : Promise.reject()).then(function () {
      b.textContent = 'Copied \u2713'; setTimeout(function () { b.textContent = 'Copy email'; }, 1800);
    }, function () { location.href = 'mailto:' + m; });
  }
  $('#copymail').addEventListener('click', copyMail);

  /* ---------- command palette ---------- */
  var pal = $('#pal'), q = $('#palq'), list = $('#pallist'), sel = 0, shown = [];
  var go = function (id) { return function () { var el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); }; };
  var open = function (u) { return function () { window.open(u, '_blank', 'noopener'); }; };
  var cmds = [
    ['Go to top', 'section', go('top')],
    ['Go to BurntStack', 'section', go('ventures')],
    ['Go to process', 'section', go('process')],
    ['Go to ship log', 'section', go('log')],
    ['Go to lab', 'section', go('lab')],
    ['Go to contact', 'section', go('contact')],
    ['Book a free call', 'cal.com', open('https://cal.com/burntstack/30min')],
    ['Copy email', 'action', copyMail],
    ['Open BurntStack site', 'link', open('https://www.burntstack.com')],
    ['Open LinkedIn', 'link', open('https://linkedin.com/in/rohith-uppunuthula')],
    ['Open YouTube', 'link', open('https://www.youtube.com/@uppunuthulaRohith')],
    ['Open GitHub', 'link', open('https://github.com/U-ROHITH')],
    ['Open X', 'link', open('https://x.com/RohithPatelOff')],
    ['Download resume', 'pdf', function () { location.href = 'resume/RESUME_ROHITH_UPPUNUTHULA.pdf'; }]
  ];
  function render() {
    var s = q.value.toLowerCase();
    shown = cmds.filter(function (c) { return c[0].toLowerCase().indexOf(s) > -1; });
    sel = Math.min(sel, Math.max(shown.length - 1, 0));
    list.innerHTML = shown.map(function (c, i) { return '<li role="option"' + (i === sel ? ' class="sel"' : '') + ' data-i="' + i + '">' + c[0] + '<small>' + c[1] + '</small></li>'; }).join('') || '<li>No match</li>';
  }
  function openPal() { pal.hidden = false; q.value = ''; sel = 0; render(); q.focus(); }
  function closePal() { pal.hidden = true; }
  function run() { var c = shown[sel]; if (c) { closePal(); c[2](); } }
  $('#openpal').addEventListener('click', openPal);
  pal.addEventListener('click', function (e) { if (e.target === pal) closePal(); });
  list.addEventListener('click', function (e) { var li = e.target.closest('li[data-i]'); if (li) { sel = +li.dataset.i; run(); } });
  q.addEventListener('input', function () { sel = 0; render(); });
  document.addEventListener('keydown', function (e) {
    var typing = /input|textarea/i.test(document.activeElement.tagName);
    if (pal.hidden) {
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey || !typing)) { e.preventDefault(); openPal(); }
      return;
    }
    if (e.key === 'Escape') closePal();
    else if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % (shown.length || 1); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + shown.length) % (shown.length || 1); render(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(); }
  });
})();
