(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var INK = '#29251f', HOT = [229, 83, 28];

  /* ---------- nav ---------- */
  var nav = $('#nav');
  function onScroll() { nav.classList.toggle('solid', window.scrollY > 20); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- pixel name, typed in ---------- */
  var pix = $('.pix');
  pix.innerHTML = pix.textContent.split('').map(function (c) { return '<span class="c">' + c + '</span>'; }).join('');
  $$('.c', pix).forEach(function (c, i) {
    if (reduce) c.classList.add('on'); else setTimeout(function () { c.classList.add('on'); }, 500 + i * 110);
  });

  /* ---------- canvas helper ---------- */
  function fit(cv) {
    var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    var ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: r.width, h: r.height };
  }
  function watch(el, cb) {
    new IntersectionObserver(function (es) { cb(es[0].isIntersecting); }, { rootMargin: '100px' }).observe(el);
  }

  /* ---------- halftone portrait ---------- */
  (function () {
    var cv = $('#portrait'); if (!cv) return;
    var img = new Image(), S, dots = [], cell, mouse = { x: -1e4, y: -1e4 }, t0 = 0, vis = true, raf = 0;
    img.onload = build; img.src = 'images/portrait.webp';
    function build() {
      S = fit(cv); if (!S.w) return;
      cell = S.w < 380 ? 5 : 6;
      var cols = Math.floor(S.w / cell), rows = Math.floor(S.h / cell);
      var o = document.createElement('canvas'); o.width = cols; o.height = rows;
      var oc = o.getContext('2d', { willReadFrequently: true });
      oc.fillStyle = '#fff'; oc.fillRect(0, 0, cols, rows); oc.drawImage(img, 0, 0, cols, rows);
      var d = oc.getImageData(0, 0, cols, rows).data; dots = [];
      for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
        var k = (y * cols + x) * 4, R = d[k], G = d[k + 1], B = d[k + 2];
        if (Math.min(R, G, B) > 228) continue;
        var dark = 1 - (0.2126 * R + 0.7152 * G + 0.0722 * B) / 255;
        var fade = Math.min(1, (rows - y) / (rows * 0.1));
        var v = (0.12 + 0.88 * Math.pow(dark, 0.9)) * fade;
        if (v < 0.06) continue;
        var a = Math.random() * 6.283, far = 120 + Math.random() * 380;
        dots.push({ x: x * cell + cell / 2, y: y * cell + cell / 2, v: v, sx: Math.cos(a) * far, sy: Math.sin(a) * far, dl: Math.random() * 500 + y * 2 });
      }
      t0 = performance.now();
      if (!raf) raf = requestAnimationFrame(draw);
    }
    function draw(t) {
      raf = 0;
      if (!vis) return;
      var c = S.ctx, settled = true;
      c.clearRect(0, 0, S.w, S.h); c.fillStyle = INK;
      for (var i = 0; i < dots.length; i++) {
        var p = dots[i], e = reduce ? 1 : Math.min(1, Math.max(0, (t - t0 - p.dl) / 1100));
        if (e < 1) settled = false;
        e = 1 - Math.pow(1 - e, 3);
        var x = p.x + p.sx * (1 - e), y = p.y + p.sy * (1 - e);
        var dx = x - mouse.x, dy = y - mouse.y, dd = dx * dx + dy * dy, r = p.v * cell * 0.56;
        if (dd < 6400) { var dist = Math.sqrt(dd) || 1, f = 1 - dist / 80; x += dx / dist * f * f * 16; y += dy / dist * f * f * 16; r *= 1 - f * 0.5; }
        c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill();
      }
      if (!settled || mouse.x > -1e3) raf = requestAnimationFrame(draw);
    }
    function kick() { if (!raf && dots.length) raf = requestAnimationFrame(draw); }
    cv.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; kick(); });
    cv.addEventListener('pointerleave', function () { mouse.x = mouse.y = -1e4; kick(); });
    watch(cv, function (v) { vis = v; if (v) kick(); });
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { if (img.naturalWidth) build(); }, 200); });
  })();

  /* ---------- pixel-dot scenes ---------- */
  var scenes = {
    /* doom-style fire for BurntStack; pointer stokes it */
    fire: function (cols, rows) {
      var heat = new Float32Array(cols * rows), MAX = 36, cx = cols / 2, stoke = null;
      return {
        point: function (x, y) { stoke = x == null ? null : [Math.floor(x * cols), Math.floor(y * rows)]; },
        step: function (out) {
          for (var x = 0; x < cols; x++) {
            var dx = Math.abs(x - cx) / (cols * 0.26);
            heat[(rows - 1) * cols + x] = dx < 1 ? MAX * (1 - dx * dx * 0.4) : 0;
          }
          if (stoke) for (var j = -3; j <= 3; j++) for (var i = -3; i <= 3; i++) {
            var sx = stoke[0] + i, sy = stoke[1] + j;
            if (sx >= 0 && sx < cols && sy >= 0 && sy < rows - 1) heat[sy * cols + sx] = Math.max(heat[sy * cols + sx], MAX * 0.8);
          }
          for (var y = 1; y < rows; y++) for (var x2 = 0; x2 < cols; x2++) {
            var src = y * cols + x2, rnd = (Math.random() * 3) | 0, dst = src - rnd + 1 - cols;
            if (dst >= 0) heat[dst] = Math.max(0, heat[src] - (rnd & 1) * (0.6 + Math.random() * 0.9));
          }
          for (var k = 0; k < out.length; k++) out[k] = heat[k] / MAX;
        }
      };
    },
    /* forecast chart that draws itself, then predicts ahead */
    chart: function (cols, rows) {
      var o = document.createElement('canvas'); o.width = cols; o.height = rows;
      var c = o.getContext('2d', { willReadFrequently: true }), pts = [], N = 34, t = 0;
      for (var i = 0; i < N; i++) pts.push(0.82 - i / N * 0.6 + Math.sin(i * 1.7) * 0.05 + (Math.random() - 0.5) * 0.06);
      return {
        point: function () {},
        step: function (out) {
          t += 1; var p = Math.min(1, (t % 360) / 240), cut = Math.max(2, Math.floor(p * N));
          c.fillStyle = '#000'; c.fillRect(0, 0, cols, rows);
          for (var g = 1; g < 5; g++) { c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(0, Math.round(rows * g / 5), cols, 1); }
          var X = function (i) { return 4 + i / (N - 1) * (cols - 8); }, Y = function (v) { return v * rows; };
          var real = Math.floor(N * 0.72), end = Math.min(cut, real);
          c.beginPath(); c.moveTo(X(0), rows);
          for (var a = 0; a < end; a++) c.lineTo(X(a), Y(pts[a]));
          c.lineTo(X(end - 1), rows); c.closePath();
          c.fillStyle = 'rgba(255,255,255,.28)'; c.fill();
          c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.setLineDash([]);
          c.beginPath(); for (var j = 0; j < end; j++) { if (j) c.lineTo(X(j), Y(pts[j])); else c.moveTo(X(j), Y(pts[j])); } c.stroke();
          if (cut > real) {
            c.setLineDash([3, 3]); c.beginPath(); c.moveTo(X(real - 1), Y(pts[real - 1]));
            for (var k = real; k < cut; k++) c.lineTo(X(k), Y(pts[k]));
            c.stroke(); c.setLineDash([]);
            c.fillStyle = '#fff'; c.beginPath(); c.arc(X(cut - 1), Y(pts[cut - 1]), 2.6, 0, 6.283); c.fill();
          }
          var d = c.getImageData(0, 0, cols, rows).data;
          for (var q = 0; q < out.length; q++) out[q] = d[q * 4] / 255;
        }
      };
    },
    /* paper plane (cold messages) with a fading trail */
    plane: function (cols, rows) {
      var o = document.createElement('canvas'); o.width = cols; o.height = rows;
      var c = o.getContext('2d', { willReadFrequently: true }), t = 0, env = [];
      for (var e = 0; e < 5; e++) env.push({ x: Math.random() * cols, y: rows * (0.55 + Math.random() * 0.4), s: 0.15 + Math.random() * 0.25 });
      c.fillStyle = '#000'; c.fillRect(0, 0, cols, rows);
      return {
        point: function () {},
        step: function (out) {
          t += 1;
          c.fillStyle = 'rgba(0,0,0,.09)'; c.fillRect(0, 0, cols, rows);
          env.forEach(function (n) {
            n.x += n.s; if (n.x > cols + 6) n.x = -6;
            c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.8;
            c.strokeRect(Math.round(n.x), Math.round(n.y), 6, 4);
            c.beginPath(); c.moveTo(n.x, n.y); c.lineTo(n.x + 3, n.y + 2.2); c.lineTo(n.x + 6, n.y); c.stroke();
          });
          var px = (t * 0.32) % (cols + 40) - 20, py = rows * 0.36 + Math.sin(t * 0.03) * rows * 0.16;
          var ang = Math.atan2(Math.cos(t * 0.03) * rows * 0.16 * 0.03, 0.32);
          c.save(); c.translate(px, py); c.rotate(ang); c.fillStyle = '#fff';
          c.beginPath(); c.moveTo(11, 0); c.lineTo(-9, -6); c.lineTo(-4, 0); c.lineTo(-9, 6); c.closePath(); c.fill();
          c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(11, 0); c.lineTo(-4, 0); c.lineTo(-6, 4); c.closePath(); c.fill();
          c.restore();
          var d = c.getImageData(0, 0, cols, rows).data;
          for (var q = 0; q < out.length; q++) out[q] = d[q * 4] / 255;
        }
      };
    }
  };

  $$('canvas.dots').forEach(function (cv) {
    var S, cols, rows, cell, sim, vals, vis = false, raf = 0, last = 0;
    function build() {
      S = fit(cv); if (!S.w) return;
      cols = S.w < 420 ? 84 : 120; cell = S.w / cols; rows = Math.floor(S.h / cell);
      sim = scenes[cv.dataset.scene](cols, rows); vals = new Float32Array(cols * rows);
      if (reduce) { for (var i = 0; i < 260; i++) sim.step(vals); paint(); }
    }
    function paint() {
      var c = S.ctx; c.clearRect(0, 0, S.w, S.h);
      for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
        var v = vals[y * cols + x]; if (v < 0.07) continue;
        var s = Math.max(1, cell * (0.3 + v * 0.62));
        c.fillStyle = 'rgba(' + HOT[0] + ',' + Math.round(HOT[1] + (1 - v) * 90) + ',' + Math.round(HOT[2] + (1 - v) * 60) + ',' + (0.35 + v * 0.65).toFixed(2) + ')';
        c.fillRect(x * cell + (cell - s) / 2, y * cell + (cell - s) / 2, s, s);
      }
    }
    function loop(t) {
      raf = 0; if (!vis || reduce) return;
      if (t - last > 33) { last = t; sim.step(vals); paint(); }
      raf = requestAnimationFrame(loop);
    }
    cv.addEventListener('pointermove', function (e) { var r = cv.getBoundingClientRect(); if (sim) sim.point((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
    cv.addEventListener('pointerleave', function () { if (sim) sim.point(null); });
    build();
    watch(cv, function (v) { vis = v; if (v && !raf && !reduce) raf = requestAnimationFrame(loop); });
    var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(build, 200); });
  });

  /* ---------- windows + agent logs ---------- */
  var wio = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); wio.unobserve(e.target); } });
  }, { threshold: 0.25 });
  $$('.window').forEach(function (w) { wio.observe(w); });

  function runLog(log) {
    var items = $$('li', log), status = document.createElement('p');
    status.className = 'log-status';
    status.innerHTML = '<span class="shim">' + log.dataset.status + '</span>';
    log.appendChild(status);
    log.classList.add('run');
    if (reduce) {
      items.forEach(function (li) { li.classList.add('show', 'done'); li.dataset.t = li.dataset.ms + 'ms'; });
      status.classList.add('on'); return;
    }
    var at = 300;
    items.forEach(function (li) {
      var ms = +li.dataset.ms;
      setTimeout(function () { li.classList.add('show'); }, at);
      at += Math.min(ms, 900) + 350;
      setTimeout(function () { li.classList.add('done'); li.dataset.t = ms + 'ms'; }, at);
      at += 120;
    });
    setTimeout(function () { status.classList.add('on'); }, at + 200);
  }
  var lio = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { lio.unobserve(e.target); runLog(e.target); } });
  }, { threshold: 0.5 });
  $$('.log').forEach(function (l) { lio.observe(l); });
})();
