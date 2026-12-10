/* Kafka to Pub/Sub: events flow through Kafka, then the 7 services switch
   to Pub/Sub one by one; cache invalidation rebuilt as 26 event types.
   Service names are placeholders. */
(function (D) {
  var NS = 7, SX = 462, SW = 84;
  function sy(i) { return 16 + i * 32; }
  function route(i, via) {
    var by = via === 'k' ? 62 : 190, cy = sy(i) + 12;
    return 'M86 126 C140 126 140 ' + by + ' 196 ' + by + ' L300 ' + by + ' C390 ' + by + ' 380 ' + cy + ' ' + SX + ' ' + cy;
  }

  function markup(fin) {
    var s = '<svg viewBox="0 0 560 250" role="img" aria-label="Seven services move from Kafka to Pub/Sub one by one; Kafka is removed.">';
    for (var i = 0; i < NS; i++) {
      s += '<path class="kp-r' + (fin ? '' : ' on') + '" data-v="k" data-i="' + i + '" d="' + route(i, 'k') + '"/>';
      s += '<path class="kp-r' + (fin ? ' on' : '') + '" data-v="p" data-i="' + i + '" d="' + route(i, 'p') + '"/>';
    }
    s += '<rect class="kp-src" x="14" y="106" width="72" height="40" rx="8"/><text class="kp-t" x="50" y="131" text-anchor="middle">events</text>';
    s += '<g class="kp-kafka' + (fin ? ' gone' : '') + '"><rect class="kp-box" x="196" y="38" width="104" height="48" rx="8"/>' +
      '<text class="kp-t kp-bl" x="248" y="67" text-anchor="middle">Kafka</text>' +
      '<line class="kp-strike" x1="222" y1="63" x2="274" y2="63"/></g>';
    s += '<g class="kp-pubsub"><rect class="kp-box kp-ps" x="196" y="166" width="104" height="48" rx="8"/>' +
      '<text class="kp-t kp-bl" x="248" y="195" text-anchor="middle">Pub/Sub</text></g>';
    for (var j = 0; j < NS; j++) {
      s += '<g class="kp-svc' + (fin ? ' moved' : '') + '" data-i="' + j + '"><rect x="' + SX + '" y="' + sy(j) + '" width="' + SW + '" height="24" rx="6"/>' +
        '<text class="kp-t" x="' + (SX + SW / 2) + '" y="' + (sy(j) + 16) + '" text-anchor="middle">service ' + (j + 1) + '</text></g>';
    }
    s += '<g class="kp-dots"></g></svg>';
    return s;
  }

  D['kafka-pubsub'] = function (el, opt) {
    var stage = el.querySelector('.kp-stage');
    var nEl = el.querySelector('.kp-n'), eEl = el.querySelector('.kp-e'), btn = el.querySelector('.kp-replay');
    if (opt.reduced) { stage.innerHTML = markup(true); nEl.textContent = '7'; eEl.textContent = '26'; return; }
    var svg, dotsG, kafka, paths, svcs, via, dots, s, prev, raf = null, visible = true, last = 0;
    var NSVG = 'http://www.w3.org/2000/svg';

    function reset() {
      stage.innerHTML = markup(false);
      svg = stage.firstChild; dotsG = svg.querySelector('.kp-dots'); kafka = svg.querySelector('.kp-kafka');
      paths = { k: [], p: [] }; svcs = svg.querySelectorAll('.kp-svc');
      Array.prototype.forEach.call(svg.querySelectorAll('.kp-r'), function (p) {
        paths[p.getAttribute('data-v')][+p.getAttribute('data-i')] = { el: p, len: p.getTotalLength() };
      });
      via = []; for (var i = 0; i < NS; i++) via.push('k');
      dots = []; s = 0; prev = null; last = 0;
      nEl.textContent = '0'; eEl.textContent = '0';
      if (btn) btn.hidden = true;
    }

    function spawn(i, now) {
      var c = document.createElementNS(NSVG, 'circle');
      c.setAttribute('r', '3.2'); c.setAttribute('class', 'kp-dot ' + via[i]);
      dotsG.appendChild(c);
      dots.push({ c: c, p: paths[via[i]][i], t: now });
    }

    function frame(now) {
      raf = null;
      if (!visible || document.hidden) { prev = null; return; }
      s += prev === null ? 0 : Math.min(now - prev, 50) / 1000;
      prev = now;
      var moved = Math.max(0, Math.min(NS, Math.floor((s - 2) / 1.1) + 1));
      for (var i = 0; i < NS; i++) {
        var want = i < moved ? 'p' : 'k';
        if (via[i] !== want) {
          via[i] = want;
          paths.k[i].el.classList.toggle('on', want === 'k');
          paths.p[i].el.classList.toggle('on', want === 'p');
          svcs[i].classList.add('moved');
        }
      }
      nEl.textContent = moved;
      eEl.textContent = Math.round(26 * Math.max(0, Math.min(1, (s - 2) / (1.1 * NS))));
      if (s > 2 + 1.1 * NS + 0.6) { kafka.classList.add('gone'); if (btn) btn.hidden = false; }
      if (now - last > 260) { last = now; spawn(Math.floor(Math.random() * NS), now); }
      dots = dots.filter(function (d) {
        var f = (now - d.t) / 1500;
        if (f >= 1) { d.c.remove(); return false; }
        var pt = d.p.el.getPointAtLength(d.p.len * f);
        d.c.setAttribute('cx', pt.x.toFixed(1)); d.c.setAttribute('cy', pt.y.toFixed(1));
        return true;
      });
      raf = setTimeout(function () { frame(Date.now()); }, 16);
    }
    function go() { if (raf === null && visible && !document.hidden) raf = setTimeout(function () { frame(Date.now()); }, 16); }

    reset(); go();
    if (btn) btn.addEventListener('click', function () { reset(); go(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible) go();
      }).observe(el);
    }
    document.addEventListener('visibilitychange', go);
  };
  D['kafka-pubsub'].markup = markup;
})(window.Demos = window.Demos || {});
