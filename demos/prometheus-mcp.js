/* prometheus-mcp: terminal replay.
   Tool calls and results come from a real stdio session: the repo's
   bin/prometheus-mcp binary answering JSON-RPC tools/call requests against the
   alert and target fixture in internal/server/server_test.go (10 Dec 2026).
   Results are trimmed for width. The assistant's closing wording is written
   for the replay. */
(function (D) {
  var LINES = [
    { k: 'user', p: 'you', t: "what's firing?" },
    { k: 'call', p: 'tool', t: 'list_alerts {"state":"firing"}' },
    { k: 'res', p: '', t: '{"firing":1,"pending":1,"alerts":[{"name":"TargetDown","state":"firing","since":"2026-12-03T09:00:00Z","labels":{"job":"broken-app"},"annotations":{"summary":"broken-app is down"}}]}' },
    { k: 'call', p: 'tool', t: 'list_targets {"health":"down"}' },
    { k: 'res', p: '', t: '{"up":1,"down":1,"targets":[{"job":"broken-app","instance":"broken-app:8080","health":"down","last_error":"dial tcp: lookup broken-app: no such host"}]}' },
    { k: 'ai', p: 'claude', t: 'One alert is firing: TargetDown on broken-app, since 09:00 UTC. Its target broken-app:8080 is down and the last scrape failed with "no such host", so the service is not running or its DNS name is wrong. HighLatency is pending, not firing yet.' }
  ];

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function lineHTML(l, text) {
    var pre = l.k === 'res' ? '<span class="t-p">  &#8627;</span>' :
      '<span class="t-p">' + l.p + (l.k === 'call' ? ' &#8594;' : ' &#8250;') + '</span>';
    return '<div class="t-l t-' + l.k + '">' + pre + ' <span class="t-x">' + esc(text) + '</span></div>';
  }

  function markup() { return LINES.map(function (l) { return lineHTML(l, l.t); }).join(''); }

  D['prometheus-mcp'] = function (el, opt) {
    var body = el.querySelector('.term-body');
    var btn = el.querySelector('.term-replay');
    var timer = null, run = 0;
    body.style.minHeight = body.offsetHeight + 'px';

    function play() {
      var my = ++run;
      clearTimeout(timer);
      body.innerHTML = '';
      if (btn) btn.hidden = true;
      if (opt.reduced) { body.innerHTML = markup(); if (btn) btn.hidden = false; return; }
      var i = 0;
      function next() {
        if (my !== run) return;
        if (i >= LINES.length) { if (btn) btn.hidden = false; return; }
        var l = LINES[i++];
        body.insertAdjacentHTML('beforeend', lineHTML(l, ''));
        var x = body.lastChild.querySelector('.t-x');
        if (l.k === 'res') {
          x.innerHTML = '<span class="t-spin">running</span>';
          timer = setTimeout(function () { x.textContent = l.t; timer = setTimeout(next, 450); }, 550);
          return;
        }
        var parts = l.k === 'ai' ? l.t.split(/(\s+)/) : l.t.split('');
        var j = 0, step = l.k === 'ai' ? 38 : (l.k === 'user' ? 55 : 14);
        (function type() {
          if (my !== run) return;
          if (j < parts.length) { x.textContent += parts[j++]; timer = setTimeout(type, step); return; }
          timer = setTimeout(next, l.k === 'user' ? 500 : 250);
        })();
      }
      timer = setTimeout(next, 300);
    }
    if (btn) btn.addEventListener('click', play);
    play();
  };
  D['prometheus-mcp'].markup = markup;
})(window.Demos = window.Demos || {});
