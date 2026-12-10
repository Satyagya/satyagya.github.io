/* agentloop: animation of the loop's stages with a made-up run.
   The feature request is the README's example. Approve is just animation. */
(function (D) {
  var STEPS = ['code', 'test', 'qa', 'fix', 'pr', 'approve'];
  var LOG = [
    { s: 'code', t: 'round 1  code   coder edited 3 files, commit 4f2c1e0' },
    { s: 'test', t: 'round 1  test   42 passed' },
    { s: 'qa', t: 'round 1  qa     staging browser: 1 console error on /reports', bad: 1 },
    { s: 'fix', t: 'round 2  fix    error fed back to the coder, commit 9b7d3a2' },
    { s: 'test', t: 'round 2  test   43 passed' },
    { s: 'qa', t: 'round 2  qa     staging browser: clean' },
    { s: 'pr', t: 'pr       opened, staging link printed' },
    { s: 'approve', t: 'status   awaiting_approval (nothing runs until a person says yes)', wait: 1 }
  ];
  var CMD = '$ agentloop run "add CSV export to the reports page"';

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function chips(active, done, bad) {
    return STEPS.map(function (s) {
      var c = 'al-chip' + (s === active ? ' act' : '') + (done.indexOf(s) >= 0 ? ' done' : '') + (s === bad ? ' bad' : '');
      return '<span class="' + c + '" data-s="' + s + '">' + (s === 'qa' ? 'QA' : s === 'pr' ? 'PR' : s) + '</span>';
    }).join('<span class="al-arrow" aria-hidden="true"></span>');
  }

  D.agentloop = function (el, opt) {
    var chipsEl = el.querySelector('.al-steps'), logEl = el.querySelector('.al-log'), gate = el.querySelector('.al-gate');
    var timer = null, run = 0;
    logEl.style.minHeight = logEl.offsetHeight + 'px';

    function showGate() {
      gate.innerHTML = '<span class="al-wait"><i></i>waiting for approve</span>' +
        '<button type="button" class="btn btn-sm al-approve">Approve</button>';
      gate.querySelector('.al-approve').addEventListener('click', function () {
        logEl.insertAdjacentHTML('beforeend', '<div class="al-cmd">$ agentloop approve run-7c1</div>' +
          '<div class="al-ok">approval recorded: deploy hook and smoke checks would run now</div>');
        chipsEl.innerHTML = chips('', STEPS, '');
        gate.innerHTML = '<span class="al-done">Approved by you. (Just an animation.)</span>' +
          '<button type="button" class="btn btn-sm btn-ghost al-again">Run again</button>';
        gate.querySelector('.al-again').addEventListener('click', play);
      });
    }

    function play() {
      var my = ++run;
      clearTimeout(timer);
      gate.innerHTML = '';
      logEl.innerHTML = '<div class="al-cmd">' + esc(CMD) + '</div>';
      var done = [];
      if (opt.reduced) {
        logEl.innerHTML += LOG.map(function (l) { return '<div class="' + (l.bad ? 'al-bad' : '') + '">' + esc(l.t) + '</div>'; }).join('');
        chipsEl.innerHTML = chips('approve', ['code', 'test', 'qa', 'fix', 'pr'], '');
        showGate(); return;
      }
      var i = 0;
      chipsEl.innerHTML = chips('', done, '');
      (function next() {
        if (my !== run) return;
        if (i >= LOG.length) { showGate(); return; }
        var l = LOG[i++];
        chipsEl.innerHTML = chips(l.s, done, l.bad ? l.s : '');
        logEl.insertAdjacentHTML('beforeend', '<div class="al-in' + (l.bad ? ' al-bad' : '') + '">' + esc(l.t) + '</div>');
        if (!l.bad && done.indexOf(l.s) < 0 && l.s !== 'approve') done.push(l.s);
        timer = setTimeout(next, l.bad ? 1300 : 850);
      })();
    }
    play();
  };
})(window.Demos = window.Demos || {});
