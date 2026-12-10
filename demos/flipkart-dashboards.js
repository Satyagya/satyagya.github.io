/* Flipkart dashboard migration: old OpenTSDB line vs new Prometheus line.
   ILLUSTRATIVE data (seeded, generated here), not Flipkart metrics. It shows
   the acceptance bar the migration was held to: within about 5%. */
(function (D) {
  var W = 560, H = 230, X0 = 44, X1 = 548, Y0 = 18, Y1 = 196, N = 120;

  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  var DATA = (function () {
    var r = rng(7), old = [], neu = [], maxGap = 0;
    for (var i = 0; i < N; i++) {
      var t = i / (N - 1);
      var v = 1000 + 430 * Math.sin(2 * Math.PI * (t - 0.32)) + 110 * Math.sin(6 * Math.PI * t + 1) + (r() - 0.5) * 70;
      if (i > 72 && i < 78) v += 260 * Math.sin((i - 72) / 6 * Math.PI);
      var e = 0.022 * Math.sin(t * 17) + (r() - 0.5) * 0.024;
      e = Math.max(-0.045, Math.min(0.045, e));
      old.push(v); neu.push(v * (1 + e));
      maxGap = Math.max(maxGap, Math.abs(e));
    }
    return { old: old, neu: neu, maxGap: maxGap };
  })();

  var YMAX = 2000;
  function x(i) { return X0 + (X1 - X0) * i / (N - 1); }
  function y(v) { return Y1 - (Y1 - Y0) * v / YMAX; }
  function path(a) { return a.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(''); }
  function band() {
    var up = DATA.old.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v * 1.05).toFixed(1); }).join('');
    var dn = DATA.old.slice().reverse().map(function (v, k) { var i = N - 1 - k; return 'L' + x(i).toFixed(1) + ' ' + y(v * 0.95).toFixed(1); }).join('');
    return up + dn + 'Z';
  }

  function markup() {
    var g = '';
    [0, 500, 1000, 1500, 2000].forEach(function (v) {
      g += '<line class="c-grid" x1="' + X0 + '" x2="' + X1 + '" y1="' + y(v) + '" y2="' + y(v) + '"/>' +
        '<text class="c-ax" x="' + (X0 - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + (v ? v / 1000 + 'k' : '0') + '</text>';
    });
    ['00:00', '06:00', '12:00', '18:00', '24:00'].forEach(function (s, k) {
      g += '<text class="c-ax" x="' + (X0 + (X1 - X0) * k / 4) + '" y="' + (Y1 + 18) + '" text-anchor="' + (k === 4 ? 'end' : k ? 'middle' : 'start') + '">' + s + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Illustrative chart: the old OpenTSDB line and the new Prometheus line overlap, staying within about 5 percent of each other.">' +
      g + '<path class="c-band" d="' + band() + '"/>' +
      '<path class="c-old" d="' + path(DATA.old) + '"/>' +
      '<path class="c-new" d="' + path(DATA.neu) + '"/>' +
      '<g class="c-hover" visibility="hidden"><line class="c-cross" y1="' + Y0 + '" y2="' + Y1 + '"/>' +
      '<circle class="c-dot-old" r="3.5"/><circle class="c-dot-new" r="3.5"/></g>' +
      '<rect class="c-hit" x="' + X0 + '" y="' + Y0 + '" width="' + (X1 - X0) + '" height="' + (Y1 - Y0) + '" fill="transparent"/>' +
      '</svg>';
  }

  D['flipkart-dashboards'] = function (el, opt) {
    var plot = el.querySelector('.chart-plot');
    var read = el.querySelector('.chart-read');
    plot.innerHTML = markup();
    var svg = plot.firstChild;
    var lines = [svg.querySelector('.c-old'), svg.querySelector('.c-new')];
    var bandEl = svg.querySelector('.c-band');
    var def = 'Max gap in this sample: ' + (DATA.maxGap * 100).toFixed(1) + '% (bar: within ~5%). Hover or drag to compare.';
    read.textContent = def;
    if (!opt.reduced) {
      var lens = lines.map(function (p) { var l = p.getTotalLength(); p.style.strokeDasharray = l; p.style.strokeDashoffset = l; return l; });
      bandEl.style.opacity = 0;
      var t0 = Date.now();
      (function step() {
        var s = (Date.now() - t0) / 1000;
        lines.forEach(function (p, k) {
          var f = Math.max(0, Math.min(1, (s - k * 0.5) / 1.6)); f = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
          p.style.strokeDashoffset = lens[k] * (1 - f);
        });
        bandEl.style.opacity = Math.max(0, Math.min(1, (s - 2) / 0.6));
        if (s < 2.7) setTimeout(step, 16); else { bandEl.style.opacity = ''; lines.forEach(function (p) { p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }); }
      })();
    }
    var hov = svg.querySelector('.c-hover'), cross = svg.querySelector('.c-cross');
    var dO = svg.querySelector('.c-dot-old'), dN = svg.querySelector('.c-dot-new');
    function at(ev) {
      var b = svg.getBoundingClientRect();
      var px = (ev.clientX - b.left) * W / b.width;
      var i = Math.round((px - X0) / (X1 - X0) * (N - 1));
      i = Math.max(0, Math.min(N - 1, i));
      var o = DATA.old[i], n = DATA.neu[i];
      hov.setAttribute('visibility', 'visible');
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
      dO.setAttribute('cx', x(i)); dO.setAttribute('cy', y(o));
      dN.setAttribute('cx', x(i)); dN.setAttribute('cy', y(n));
      var h = i * 24 / (N - 1), hh = Math.floor(h), mm = Math.round((h - hh) * 60);
      if (mm === 60) { hh++; mm = 0; }
      read.textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm +
        '  OpenTSDB ' + Math.round(o) + '  Prometheus ' + Math.round(n) + '  gap ' + (Math.abs(n - o) / o * 100).toFixed(1) + '%';
    }
    var hit = svg.querySelector('.c-hit');
    hit.addEventListener('pointermove', at);
    hit.addEventListener('pointerdown', at);
    hit.addEventListener('pointerleave', function () { hov.setAttribute('visibility', 'hidden'); read.textContent = def; });
  };
  D['flipkart-dashboards'].markup = markup;
  D['flipkart-dashboards'].data = DATA;
})(window.Demos = window.Demos || {});
