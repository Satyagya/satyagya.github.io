/* NTUC database: three real numbers from the case study.
   151 ms to 0.02 ms (one composite index), 288,202 queries from one pod
   (N+1), read replicas 16 to 10 vCPU (6+6+4 to 4+4+2). */
(function (D) {
  var CELLS = 240, Q = 288202;
  var REP = [[6, 4], [6, 4], [4, 2]];

  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }

  function markup(fin) {
    var cells = '';
    for (var i = 0; i < CELLS; i++) cells += '<i' + (fin ? ' class="on"' : '') + '></i>';
    var reps = REP.map(function (r, k) {
      var sq = '';
      for (var i = 0; i < r[0]; i++) sq += '<i' + (fin && i >= r[1] ? ' class="cut"' : '') + '></i>';
      return '<div class="db-rep"><span class="db-rl">replica ' + (k + 1) + '</span><span class="db-sq">' + sq + '</span>' +
        '<span class="db-rv">' + (fin ? r[1] : r[0]) + ' vCPU</span></div>';
    }).join('');
    return '' +
      '<div class="db-row">' +
      '<div class="db-h"><b>One composite index</b><span class="db-big db-ms">' + (fin ? '0.02' : '151') + ' ms</span></div>' +
      '<div class="db-bar"><span class="db-lab">before</span><span class="db-track"><span class="db-fill db-before" style="width:100%"></span></span><span class="db-v">151 ms</span></div>' +
      '<div class="db-bar"><span class="db-lab">after</span><span class="db-track"><span class="db-fill db-after" style="width:' + (fin ? '0.4%' : '100%') + '"></span></span><span class="db-v db-after-v">' + (fin ? '0.02 ms' : '151 ms') + '</span></div>' +
      '<p class="db-note">Rows scanned per run: 92,926 to 0.</p></div>' +
      '<div class="db-row">' +
      '<div class="db-h"><b>N+1 burst from one pod</b><span class="db-big db-q">' + (fin ? fmt(Q) : '0') + '</span></div>' +
      '<div class="db-grid" aria-hidden="true">' + cells + '</div>' +
      '<p class="db-note">Load a list, then one query per item. A read replica sat at 100% CPU for 18 minutes. Each cell is about 1,200 queries.</p></div>' +
      '<div class="db-row">' +
      '<div class="db-h"><b>Read replicas right-sized</b><span class="db-big db-tot">' + (fin ? '10' : '16') + ' vCPU</span></div>' +
      reps +
      '<p class="db-note">Two deeper cuts rejected: on failover the survivor would run at about 108% and 111% CPU.</p></div>';
  }

  D['ntuc-database'] = function (el, opt) {
    var box = el.querySelector('.db');
    if (opt.reduced) { box.innerHTML = markup(true); return; }
    box.innerHTML = markup(false);
    var t0 = null;
    function tick(f) { setTimeout(function () { f(Date.now()); }, 16); }
    var ms = box.querySelector('.db-ms'), after = box.querySelector('.db-after'), afterV = box.querySelector('.db-after-v');
    var q = box.querySelector('.db-q'), cells = box.querySelectorAll('.db-grid i');
    var sqs = box.querySelectorAll('.db-rep'), tot = box.querySelector('.db-tot');
    function ease(t) { return t < 0 ? 0 : t > 1 ? 1 : 1 - Math.pow(1 - t, 3); }
    function frame(ts) {
      if (t0 === null) t0 = ts;
      var s = (ts - t0) / 1000;
      // 1) 151 ms to 0.02 ms on a log scale, 0.3s to 2.1s
      var a = ease((s - 0.3) / 1.8);
      var v = Math.exp(Math.log(151) + (Math.log(0.02) - Math.log(151)) * a);
      var txt = v >= 10 ? Math.round(v) : v >= 1 ? v.toFixed(1) : v.toFixed(2);
      ms.textContent = txt + ' ms'; afterV.textContent = txt + ' ms';
      after.style.width = Math.max(0.4, v / 151 * 100) + '%';
      // 2) burst, 1.2s to 3.6s, fast start
      var b = ease((s - 1.2) / 2.4);
      q.textContent = fmt(Q * b);
      var on = Math.round(CELLS * b);
      for (var i = 0; i < CELLS; i++) cells[i].className = i < on ? 'on' : '';
      // 3) replicas, 3.4s to 4.6s, square by square
      var c = Math.max(0, Math.min(1, (s - 3.4) / 1.2)), cut = Math.round(6 * c), total = 0;
      REP.forEach(function (r, k) {
        var is = sqs[k].querySelectorAll('.db-sq i'), drop = Math.max(0, Math.min(cut - 2 * k, r[0] - r[1]));
        for (var i = 0; i < is.length; i++) is[i].className = i >= r[0] - drop ? 'cut' : '';
        sqs[k].querySelector('.db-rv').textContent = (r[0] - drop) + ' vCPU';
        total += r[0] - drop;
      });
      tot.textContent = total + ' vCPU';
      if (s < 4.8) tick(frame);
    }
    tick(frame);
  };
  D['ntuc-database'].markup = markup;
})(window.Demos = window.Demos || {});
