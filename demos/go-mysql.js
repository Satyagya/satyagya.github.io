/* go-mysql-driver-boundaries: pick a driver version, a send mode and a
   time.Time value; see the bytes the driver sends and what MySQL stores.
   Wire strings are copied from drivers/<version>/testdata/offline.golden
   (fake-server runs, Dec 2026). The stored value applies MySQL's rule of
   rounding to 6 fractional digits, which the Sep 2026 real MySQL 8.0 runs
   confirmed (v1.9.3 default spilled; v1.4.1 default and timeTruncate=1us
   did not). */
(function (D) {
  var CASES = [
    { id: 'eom', go: '2024-11-30 23:59:59.999999999', label: 'EndOfMonth(Nov): 23:59:59.999999999' },
    { id: 'eom1s', go: '2024-11-30 23:59:58.999999999', label: 'EndOfMonth minus 1s: 23:59:58.999999999' },
    { id: 'n499', go: '2024-08-18 23:59:59.999999499', label: 'Aug 18 23:59:59.999999499' },
    { id: 'n500', go: '2024-08-18 23:59:59.9999995', label: 'Aug 18 23:59:59.999999500' }
  ];
  var MODES = [
    { id: 'prep', label: 'prepared (default)' },
    { id: 'interp', label: 'interpolateParams=true' },
    { id: 'us', label: 'timeTruncate=1us' },
    { id: 's', label: 'timeTruncate=1s' }
  ];
  var OLD = {
    prep: ['2024-11-30 23:59:59.999999', '2024-11-30 23:59:58.999999', '2024-08-18 23:59:59.999999', '2024-08-18 23:59:59.999999'],
    interp: ['2024-12-01 00:00:00', '2024-11-30 23:59:59', '2024-08-18 23:59:59.999999', '2024-08-19 00:00:00']
  };
  var NEW = {
    prep: ['2024-11-30 23:59:59.999999999', '2024-11-30 23:59:58.999999999', '2024-08-18 23:59:59.999999499', '2024-08-18 23:59:59.9999995'],
    interp: ['2024-11-30 23:59:59.999999999', '2024-11-30 23:59:58.999999999', '2024-08-18 23:59:59.999999499', '2024-08-18 23:59:59.9999995'],
    us: ['2024-11-30 23:59:59.999999', '2024-11-30 23:59:58.999999', '2024-08-18 23:59:59.999999', '2024-08-18 23:59:59.999999'],
    s: ['2024-11-30 23:59:59', '2024-11-30 23:59:58', '2024-08-18 23:59:59', '2024-08-18 23:59:59']
  };
  var V = {
    'v1.4.1': OLD, 'v1.5.0': OLD,
    'v1.6.0': { prep: NEW.prep, interp: NEW.interp }, 'v1.7.1': { prep: NEW.prep, interp: NEW.interp },
    'v1.8.1': NEW, 'v1.9.3': NEW
  };

  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  // MySQL DATETIME(6): keep 6 fractional digits, rounding the rest half up.
  function stored(wire) {
    var m = /^(\d{4})-(\d\d)-(\d\d)(?: (\d\d):(\d\d):(\d\d)(?:\.(\d+))?)?$/.exec(wire);
    var frac = (m[7] || '').slice(0, 9); while (frac.length < 9) frac += '0';
    var us = Math.floor((+frac + 500) / 1000);
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    if (us >= 1e6) { us -= 1e6; t += 1000; }
    var d = new Date(t);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1, 2) + '-' + pad(d.getUTCDate(), 2) + ' ' +
      pad(d.getUTCHours(), 2) + ':' + pad(d.getUTCMinutes(), 2) + ':' + pad(d.getUTCSeconds(), 2) + '.' + pad(us, 6);
  }

  function opts(list, sel, dis) {
    return list.map(function (o) {
      var id = o.id || o, lab = o.label || o;
      return '<option value="' + id + '"' + (id === sel ? ' selected' : '') + (dis && dis(id) ? ' disabled' : '') + '>' + lab + '</option>';
    }).join('');
  }

  D['go-mysql'] = function (el) {
    var box = el.querySelector('.gm');
    var st = { v: 'v1.9.3', m: 'prep', c: 0 };
    box.innerHTML =
      '<div class="gm-ctl">' +
      '<label>Driver<select class="gm-v">' + opts(Object.keys(V), st.v) + '</select></label>' +
      '<label>Send mode<select class="gm-m"></select></label>' +
      '<label class="gm-wide">Go time.Time (UTC)<select class="gm-c">' + CASES.map(function (c, i) { return '<option value="' + i + '">' + c.label + '</option>'; }).join('') + '</select></label>' +
      '</div>' +
      '<dl class="gm-out">' +
      '<div><dt>Go value</dt><dd class="gm-go"></dd></div>' +
      '<div><dt>Bytes on the wire</dt><dd class="gm-wire"></dd></div>' +
      '<div><dt>MySQL DATETIME(6) stores</dt><dd class="gm-st"></dd></div>' +
      '</dl>' +
      '<p class="gm-verdict" aria-live="polite"></p>';
    var sv = box.querySelector('.gm-v'), sm = box.querySelector('.gm-m'), sc = box.querySelector('.gm-c');
    function render() {
      var modes = V[st.v];
      if (!modes[st.m]) st.m = 'prep';
      sm.innerHTML = opts(MODES, st.m, function (id) { return !modes[id]; });
      var c = CASES[st.c], wire = modes[st.m][st.c], s = stored(wire);
      var want = c.go.slice(0, 10), got = s.slice(0, 10), spill = want !== got;
      box.querySelector('.gm-go').textContent = c.go;
      box.querySelector('.gm-wire').textContent = '"' + wire + '"';
      var stEl = box.querySelector('.gm-st'); stEl.textContent = s; stEl.className = 'gm-st ' + (spill ? 'is-bad' : 'is-ok');
      var v = box.querySelector('.gm-verdict');
      v.className = 'gm-verdict ' + (spill ? 'is-bad' : 'is-ok');
      var shifted = !spill && s.slice(11, 19) !== c.go.slice(11, 19);
      v.textContent = spill ?
        'Spills into ' + got + '. "WHERE starts_at <= ?" also picks up rows at midnight on ' + got + '.' :
        shifted ? 'Same day, but rounded to ' + s.slice(11) + ', not the time the code meant.' :
        'Stays on ' + want + '. The query returns the same rows as before.';
      if (shifted) v.className = 'gm-verdict is-warn';
    }
    sv.addEventListener('change', function () { st.v = sv.value; render(); });
    sm.addEventListener('change', function () { st.m = sm.value; render(); });
    sc.addEventListener('change', function () { st.c = +sc.value; render(); });
    render();
  };
  D['go-mysql'].stored = stored;
  D['go-mysql'].V = V;
})(window.Demos = window.Demos || {});
