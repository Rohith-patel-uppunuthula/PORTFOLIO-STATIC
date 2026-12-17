/* Rohith's notebook: everything is drawn by the scroll position. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var NS = 'http://www.w3.org/2000/svg';
  var vh = window.innerHeight;

  /* ---------- 13 stick figures for the failed agency ---------- */
  var people = $('#people');
  if (people) {
    for (var i = 0; i < 13; i++) {
      var x = 18 + i * 32, d = 'M' + x + ' 42 V70 M' + (x - 12) + ' 52 L' + x + ' 46 L' + (x + 12) + ' 52 M' + x + ' 70 L' + (x - 10) + ' 94 M' + x + ' 70 L' + (x + 10) + ' 94';
      var head = document.createElementNS(NS, 'circle');
      head.setAttribute('class', 'ink'); head.setAttribute('cx', x); head.setAttribute('cy', 32); head.setAttribute('r', 9);
      var body = document.createElementNS(NS, 'path');
      body.setAttribute('class', 'ink'); body.setAttribute('d', d);
      people.appendChild(head); people.appendChild(body);
    }
  }

  /* ---------- prepare every doodle stroke ---------- */
  var groups = $$('svg.doodle').map(function (svg) {
    var strokes = $$('.ink, .hl-stroke', svg).map(function (el) {
      var len = el.getTotalLength ? el.getTotalLength() : 0;
      el.style.strokeDasharray = len + ' ' + len;
      el.style.strokeDashoffset = reduce ? 0 : len;
      return { el: el, len: len };
    });
    var planes = $$('.plane', svg).map(function (g) { return { g: g, route: svg.querySelector('#' + g.dataset.route) }; });
    var stage = svg.closest('.stage, .cover-text, figure') || svg.parentNode;
    return { svg: svg, strokes: strokes, planes: planes, notes: $$('.note', stage).filter(function (n) { return !n.contains(svg); }), flame: svg.classList.contains('flame') };
  });

  function drawGroup(g, p) {
    var n = g.strokes.length;
    for (var i = 0; i < n; i++) {
      var s = g.strokes[i], local = clamp((p - i / n) * n * 1.6);
      s.el.style.strokeDashoffset = s.len * (1 - local);
    }
    g.planes.forEach(function (pl, k) {
      var t = clamp(p * 1.25 - k * 0.15), L = pl.route.getTotalLength();
      var a = pl.route.getPointAtLength(L * t), b = pl.route.getPointAtLength(Math.min(L, L * t + 2));
      var ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      pl.g.setAttribute('transform', 'translate(' + a.x + ' ' + a.y + ') rotate(' + ang + ')');
      pl.g.style.opacity = t > 0 && t < 1 ? 1 : t >= 1 ? 1 : 0;
    });
    g.notes.forEach(function (nt) { nt.style.opacity = clamp(p * 2.2 - 1.1); });
    if (g.flame) g.svg.classList.toggle('lit', p > 0.88);
  }

  /* ---------- cover: the pen sketch scribbles itself in ---------- */
  var scrib = $('#scribble');
  if (scrib) {
    var d = 'M-40 -20', y = -20, left = true;
    while (y < 680) { y += 30; d += ' L' + (left ? 660 : -40) + ' ' + (y + (Math.random() * 10 - 5)); left = !left; }
    scrib.setAttribute('d', d);
    var sl = scrib.getTotalLength();
    scrib.style.strokeDasharray = sl + ' ' + sl;
    if (reduce) scrib.style.strokeDashoffset = 0;
    else {
      scrib.style.strokeDashoffset = sl;
      var t0 = null;
      requestAnimationFrame(function step(t) {
        if (!t0) t0 = t;
        var k = clamp((t - t0 - 300) / 2600), e = 1 - Math.pow(1 - k, 2);
        scrib.style.strokeDashoffset = sl * (1 - e);
        if (k < 1) requestAnimationFrame(step);
      });
    }
  }

  /* ---------- the long pen line between pages ---------- */
  var main = $('#main'), thread = $('#thread'), tpath = $('#thread-path'), pen = $('#pen');
  var samples = [], total = 0, mainTop = 0;

  function wiggle(x, y0, y1) {
    var s = '', y = y0, k = 0;
    while (y < y1 - 1) {
      var ny = Math.min(y1, y + 140), off = (k++ % 2 ? 7 : -7);
      s += ' Q' + (x + off) + ' ' + ((y + ny) / 2) + ' ' + x + ' ' + ny; y = ny;
    }
    return s;
  }
  function buildThread() {
    vh = window.innerHeight;
    var W = main.clientWidth, H = main.scrollHeight, mob = W < 860;
    mainTop = main.getBoundingClientRect().top + window.scrollY;
    thread.setAttribute('width', W); thread.setAttribute('height', H);
    thread.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    thread.style.height = H + 'px';
    var pages = $$('.page', main).map(function (pg) { var r = pg.getBoundingClientRect(); return { top: r.top + window.scrollY - mainTop, bot: r.bottom + window.scrollY - mainTop }; });
    var hint = $('.scroll-hint').getBoundingClientRect();
    var sx = hint.left + hint.width / 2, sy = hint.bottom + window.scrollY - mainTop + 6;
    var L = mob ? 22 : 54, R = mob ? W - 14 : Math.min(W - 40, (W + 1180) / 2 + 10);
    var d = 'M' + sx + ' ' + sy, px = sx, py = sy;
    for (var i = 1; i < pages.length; i++) {
      var side = i % 2 ? L : R, top = pages[i].top + vh * 0.12, bot = pages[i].bot - vh * 0.1;
      var mx = (px + side) / 2, my = (py + top) / 2, dir = side > px ? 1 : -1, g = top - py;
      if (mob) { d += ' C' + px + ' ' + (py + g * 0.6) + ' ' + side + ' ' + (top - g * 0.6) + ' ' + side + ' ' + top; }
      else {
        d += ' C' + px + ' ' + (py + g * 0.5) + ' ' + (mx - dir * 120) + ' ' + my + ' ' + mx + ' ' + my;
        var sz = [1, 0.7, 1.25, 0.85, 1.1, 0.75, 1.2][i % 7], up = i % 3 === 1 ? -1 : 1, h = 80 * sz * up;
        d += ' C' + (mx + dir * 70 * sz) + ' ' + my + ' ' + (mx + dir * 70 * sz) + ' ' + (my - h) + ' ' + (mx + dir * 20 * sz) + ' ' + (my - h);
        d += ' C' + (mx - dir * 30 * sz) + ' ' + (my - h) + ' ' + (mx - dir * 30 * sz) + ' ' + my + ' ' + (mx + dir * 30 * sz) + ' ' + my;
        d += ' C' + (mx + dir * 140) + ' ' + my + ' ' + side + ' ' + (top - g * 0.5) + ' ' + side + ' ' + top;
      }
      d += wiggle(side, top, bot);
      px = side; py = bot;
    }
    tpath.setAttribute('d', d);
    total = tpath.getTotalLength();
    tpath.style.strokeDasharray = total + ' ' + total;
    samples = [];
    var N = Math.ceil(total / 12);
    for (var k = 0; k <= N; k++) { var l = total * k / N; samples.push({ l: l, y: tpath.getPointAtLength(l).y }); }
    update();
  }
  function threadAt(scrollY) {
    if (!samples.length) return 0;
    var target = scrollY + vh * 0.62 - mainTop;
    if (reduce) return total;
    var best = 0;
    for (var i = 0; i < samples.length; i++) { if (samples[i].y <= target) best = samples[i].l; else if (samples[i].y > target + 200) break; }
    return best;
  }

  /* ---------- per-frame update ---------- */
  var pg = $('#pg'), heads = $$('.write'), marks = $$('mark.hl'), pageEls = $$('.page');
  var ticking = false;
  function update() {
    ticking = false;
    var sy = window.scrollY;
    groups.forEach(function (g) {
      if (g.svg.closest('.cover-text') || g.svg.closest('.n-sketch')) { drawGroup(g, reduce ? 1 : clamp((performance.now() - start) / 2400)); return; }
      var r = g.svg.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) { if (r.top > vh + 200) drawGroup(g, 0); else drawGroup(g, 1); return; }
      drawGroup(g, reduce ? 1 : clamp((vh * 0.88 - r.top) / (vh * 0.5 + r.height * 0.35)));
    });
    heads.forEach(function (h) {
      if (h.classList.contains('title')) return;
      var r = h.getBoundingClientRect();
      h.style.setProperty('--w', reduce ? 1 : clamp((vh * 0.92 - r.top) / (vh * 0.3)));
    });
    marks.forEach(function (m) {
      var r = m.getBoundingClientRect();
      m.style.setProperty('--p', reduce ? 1 : clamp((vh * 0.8 - r.top) / (vh * 0.2)));
    });
    if (total) {
      var L = threadAt(sy);
      tpath.style.strokeDashoffset = total - L;
      if (L > 2 && L < total - 2 && !reduce) {
        var a = tpath.getPointAtLength(L), b = tpath.getPointAtLength(Math.max(0, L - 6));
        var ang = Math.atan2(a.y - b.y, a.x - b.x) * 180 / Math.PI;
        pen.setAttribute('transform', 'translate(' + a.x + ' ' + a.y + ') rotate(' + (-24 + (ang - 90) * 0.22) + ')');
        pen.style.opacity = 1;
      } else pen.style.opacity = 0;
    }
    for (var i = pageEls.length - 1; i >= 0; i--) {
      if (pageEls[i].getBoundingClientRect().top < vh * 0.5) { pg.textContent = pageEls[i].dataset.page; break; }
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

  var start = performance.now();
  (function intro() { update(); if (performance.now() - start < 2600) requestAnimationFrame(intro); })();
  window.addEventListener('scroll', onScroll, { passive: true });

  var rz;
  function rebuild() { clearTimeout(rz); rz = setTimeout(buildThread, 120); }
  window.addEventListener('resize', rebuild);
  window.addEventListener('load', rebuild);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);
  if (window.ResizeObserver) new ResizeObserver(rebuild).observe(main);
  buildThread();

  /* ---------- boiling lines: change the noise seed like stop-motion ---------- */
  var noise = $('#boil-noise');
  if (noise && !reduce) {
    var seed = 1;
    setInterval(function () {
      if (document.hidden) return;
      seed = seed % 5 + 1; noise.setAttribute('seed', seed);
    }, 140);
  }
})();
