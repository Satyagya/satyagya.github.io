const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, params = new URLSearchParams(location.search);

// Project demos start when they come into view.
const startDemo = el => { const f = window.Demos && window.Demos[el.dataset.demo]; if (!f || el.dataset.started) return; el.dataset.started = 1; try { f(el, { reduced }); } catch (e) { console.error(el.dataset.demo, e); } };
if (params.get('demos') === 'all') $$('[data-demo]').forEach(startDemo);
else { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); startDemo(e.target); } }), { threshold: .25 }); $$('[data-demo]').forEach(e => io.observe(e)); }

const hasGL = () => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } };
if (!reduced && hasGL()) ride().catch(e => { console.error(e); document.body.classList.remove('live'); });

async function ride() {
  await Promise.race([document.fonts.load('800 40px Overpass'), new Promise(r => setTimeout(r, 1500))]);
  const { start, H, END } = await import('./world.js');
  const stones = [[18, 'START', '0'], [88, 'ENGATI', '2021'], [94, 'FLIPKART', '2023'], [100, 'NTUC', '2025'], [106, 'LEAD', '2026'], [114, 'MySQL', '1'], [326, 'Grafana', '2'], [506, 'Pub/Sub', '3'], [690, 'MCP', '4'], [806, 'Agents', '5'], [918, 'Go', '6'], [996, 'JARVIS', '7'], [1230, 'HOME', '0']];
  const w = start($('#world'), { stones, onThin: () => { $('.qn').textContent = 'There were 288,202 queries. Your device is drawing 60,000 of them.'; } }); window.ride = w;
  document.body.classList.add('live');

  // The route map is the same height function as the road.
  const path = to => { let s = ''; for (let d = 0; d <= to; d += 6) s += (s ? 'L' : 'M') + d + ' ' + (50 - H(d) * 1.25).toFixed(1); return s; };
  $('.rt').setAttribute('d', path(END)); const done = $('.rd'), dot = $('.me-dot'), links = $$('.route a');

  const secs = $$('[data-from]'); let knots = [];
  const measure = () => { const vh = innerHeight; knots = []; secs.forEach(s => { const b = (s.querySelector('.board') || s).getBoundingClientRect(), top = b.top + scrollY, f = +s.dataset.from, t = +s.dataset.to;
    const first = s.id === 'top'; knots.push([first ? 0 : top - vh * .55, f, s], [first ? vh * .35 : Math.max(top - vh * .5, top + b.height - vh * .55), t, s]); }); const max = document.documentElement.scrollHeight - vh; knots.at(-1)[0] = max; knots.at(-2)[0] = Math.min(knots.at(-2)[0], max - 1); };
  let side = 1;
  const onScroll = () => { const y = scrollY; let i = 0; while (i < knots.length - 2 && y > knots[i + 1][0]) i++; const [a, b] = [knots[i], knots[i + 1]], k = Math.max(0, Math.min(1, (y - a[0]) / Math.max(1, b[0] - a[0]))), d = a[1] + (b[1] - a[1]) * k;
    w.go(d); const s = (k < .5 ? a : b)[2]; side = s.classList.contains('r') ? -1 : 1; w.side(side);
    done.setAttribute('d', path(d)); dot.style.left = d / END * 100 + '%'; dot.style.top = (innerWidth <= 980 ? (50 - H(d) * 1.25) / 2 : (50 - H(d) * 1.25) / 1.5) + 'px';
    band(); let on = 0; links.forEach((l, n) => { const e = document.getElementById(l.hash.slice(1)); if (e && e.getBoundingClientRect().top < innerHeight * .5) on = n; }); links.forEach((l, n) => l.classList.toggle('on', n === on)); };
  // Phones: the top of the screen is the windshield. Boards fade out before they reach it, so the rider stays in view.
  const boards = $$('.stop .board');
  const band = () => { const narrow = innerWidth <= 980 && innerHeight > innerWidth * 1.15, cut = innerHeight * .4;
    boards.forEach(b => { const r = b.getBoundingClientRect(); let m = '';
      if (narrow && r.bottom > 0 && r.top < cut + 40) { const c = cut - r.top; m = 'linear-gradient(to bottom, transparent ' + (c - 10) + 'px, #000 ' + (c + 40) + 'px)'; }
      if (b.dataset.m !== m) { b.dataset.m = m; b.style.maskImage = b.style.webkitMaskImage = m; } }); };
  const again = () => { measure(); onScroll(); };
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', again); new ResizeObserver(again).observe(document.querySelector('main')); again();
  document.addEventListener('visibilitychange', () => w.pause(document.hidden));
  document.addEventListener('click', e => { if (e.target.closest('.al-approve')) w.approve(true); if (e.target.closest('.al-again')) w.approve(false); });

  // Look around: drag to turn the camera around the nearest model (or the rider), wheel or pinch to zoom.
  const lb = $('.look-btn'), tip = $('.look-tip'), cv = $('#world'), pts = new Map(); let pinch = 0;
  const looking = () => document.body.classList.contains('looking');
  const setLook = on => { document.body.classList.toggle('looking', on); lb.setAttribute('aria-pressed', on); lb.textContent = on ? 'Back to the page' : 'Look around'; w.look(on);
    tip.textContent = on ? (matchMedia('(pointer: coarse)').matches ? 'Drag to turn. Pinch to zoom.' : 'Drag to turn. Scroll to zoom.') : ''; if (on) setTimeout(() => { if (looking()) tip.textContent = ''; }, 3500); };
  lb.addEventListener('click', () => setLook(!looking()));
  document.addEventListener('click', e => { if (e.target.closest('.look-go')) setLook(true); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && looking()) setLook(false); });
  cv.addEventListener('pointerdown', e => { if (!looking()) return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); });
  cv.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 1) w.orbit(e.clientX - p[0], e.clientY - p[1]);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) { const [a, b] = [...pts.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) w.zoom(pinch / g); pinch = g; } });
  const up = e => { pts.delete(e.pointerId); pinch = 0; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { if (!looking()) return; e.preventDefault(); w.zoom(Math.exp(e.deltaY * .0015)); }, { passive: false });
}
