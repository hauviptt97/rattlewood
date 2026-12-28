// The guided tour: the screen goes dark around the one thing that matters, with a few words beside it. The player taps "Next" or does the thing itself; "Skip" ends it for good.
// This file is the same in all the games (test/shell.py compares them). What is taught stands in lessons.js.
'use strict';
const Tour = o => { // o: T words, mem what has been seen { off, again, seen, at }, keep saves, tongues the languages { all, now, pick }, busy hides everything, tap a sound, left called after a skip, hand a picture, lessons { name: { here, gone, steps } }
  // a step: k word or function, at selector(s) or function giving [x, y, w, h]; can + done: the player does it, otherwise there is a "Next"; skip, set, pic, on (word on the button), hand, sway, drag (from, to), wait, open (the lit part can be touched), leave (it can be touched, and a touch there ends the step), under (words below it if they fit)
  // soft: nothing goes dark and the game goes on, there is only a hand and a line of words. Words to read leave by themselves (stay, seconds) or, with leave, at the next touch. room: function giving the box [x, y, w, h] the line may stand in; a fifth value, true: a line taller than the box grows upwards
  // after "Skip" the hand still points at the soft things to do of the first lesson, without words
  const el = document.createElement('div'), pos = {}, begin = {}, met = {}, shown = {}; let cur = '', step = null, does = false, since = 0, born = 0, look = '', live = false, then = 0, list = false;
  el.id = 'tour'; el.hidden = true; el.innerHTML = '<i></i><i></i><i></i><i></i><u></u><b></b><div class="say" role="dialog"><button class="globe"></button><div class="tongues"></div><p></p><div class="pic"></div><div class="feet"><button class="skip"></button><span></span><button class="on"></button></div></div>'; document.body.append(el);
  const dark = [...el.querySelectorAll('i')], ring = el.querySelector('u'), hand = el.querySelector('b'), say = el.querySelector('.say'), [globe, names, words, pic, feet] = say.children, [skip, count, on] = feet.children, px = (e, x, y, w, h) => { e.style.left = x + 'px'; e.style.top = y + 'px'; if (w !== undefined) { e.style.width = Math.max(0, w) + 'px'; e.style.height = Math.max(0, h) + 'px'; } };
  // the app was closed in the middle of a lesson: go on where it stopped. What was only to be read has been read; what was to be done is shown twice, then left alone
  for (const n in o.lessons) { const a = o.mem.at[n], S = o.lessons[n].steps; if (!a || o.mem.seen[n]) continue; if (!S[a[0]]?.done) pos[n] = begin[n] = a[0] + 1; else if (a[1] > 1) o.mem.seen[n] = 1; else pos[n] = begin[n] = a[0]; }
  const first = Object.keys(o.lessons)[0], mute = () => o.mem.off; // mute: skipped, only the hand is left
  const off = () => { if (live) { live = false; el.hidden = true; } return false; }, acts = s => !!s.done && (!s.can || s.can());
  function find() { // the first lesson that is not over and whose place is on the screen
    const shut = mute(); if (shut && o.mem.seen[first] || o.busy() || document.querySelector('.shopx:not([hidden])')) return null; // .shopx: the shop of the Android build
    for (const n in o.lessons) {
      if (shut && n !== first) return null; if (o.mem.seen[n]) continue; const L = o.lessons[n], S = L.steps; let i = pos[n] || 0; if ((!i || !met[n]) && !o.mem.again && L.gone?.()) { o.mem.seen[n] = 1; continue; }
      const here = s => (s.here || L.here)(); while (i < S.length && (shut && !(S[i].soft && acts(S[i])) || (cur === n + '.' + i ? does : acts(S[i])) && S[i].done() || here(S[i]) && S[i].skip?.())) i++; pos[n] = i; if (i >= S.length) { over(n); continue; } if (here(S[i])) return [n, i];
    }
    return null;
  }
  const over = n => { o.mem.seen[n] = 1; delete o.mem.at[n]; pos[n] = 0; if (Object.keys(o.lessons).every(k => o.mem.seen[k])) o.mem.again = false; o.keep(); };
  function lit(t) { // what is to be seen, as one box on the screen
    if (typeof t === 'function') t = t(); if (!t) return null; let b = t; if (typeof t === 'string') { b = null; for (const e of document.querySelectorAll(t)) { const r = e.getBoundingClientRect(); if (!r.width) continue; b = b ? [Math.min(b[0], r.left), Math.min(b[1], r.top), Math.max(b[2], r.right), Math.max(b[3], r.bottom)] : [r.left, r.top, r.right, r.bottom]; } if (!b) return null; b = [b[0], b[1], b[2] - b[0], b[3] - b[1]]; }
    const x = Math.max(0, b[0] - 5), y = Math.max(0, b[1] - 5); return [x, y, Math.min(innerWidth, b[0] + b[2] + 5) - x, Math.min(innerHeight, b[1] + b[3] + 5) - y].map(Math.round);
  }
  function place() {
    const W = innerWidth, H = innerHeight, r = lit(step.at), at = [r, W, H, look, step.room?.(), mute()].join(); if (at === place.at) return; place.at = at; const em = parseFloat(getComputedStyle(say).fontSize), full = Math.min(W - em, 23 * em); say.hidden = mute(); say.classList.remove('flat'); say.style.width = full + 'px'; let h = say.offsetHeight, x = (W - full) / 2, y = (H - h) / 2;
    if (step.soft && !list) { // a line of words where it is not in the way
      const q = step.room?.() || [0, H * .6, W, H * .4], u = Math.min(full, q[2] - em * .6); ring.hidden = true; for (const e of dark) px(e, 0, 0, 0, 0); say.style.width = 'max-content'; say.style.maxWidth = u + 'px'; h = say.offsetHeight; x = q[0] + (q[2] - say.offsetWidth) / 2; y = q[4] && h > q[3] ? q[1] + q[3] - h : q[1] + (q[3] - h) / 2;
    } else { say.style.maxWidth = ''; ring.hidden = !r; if (!r) { px(dark[0], 0, 0, W, H); for (const e of dark.slice(1)) px(e, 0, 0, 0, 0); } else {
      const [a, b, w, k] = r, low = H - b - k, side = Math.max(a, W - a - w), z = em * .7; px(dark[0], 0, 0, W, b); px(dark[1], 0, b + k, W, low); px(dark[2], 0, b, a, k); px(dark[3], a + w, b, W - a - w, k); px(ring, a, b, w, k);
      if (Math.max(low, b) >= h + z * 1.5) { y = step.under && low >= h + z * 1.5 || low >= b || b < h + z * 1.5 ? b + k + z : b - h - z; x = Math.min(W - full - em / 2, Math.max(em / 2, a + w / 2 - full / 2)); }
      else if (list) y = (H - h) / 2; // eleven names need the whole width
      else if (side >= 13 * em) { const u = Math.min(full, side - em * 1.2); say.style.width = u + 'px'; h = say.offsetHeight; x = a > W - a - w ? a - u - z : a + w + z; y = b + k / 2 - h / 2; } else {
        if (W > H && globe.hidden) { const u = Math.min(W - em, 52 * em); say.classList.add('flat'); say.style.width = u + 'px'; h = say.offsetHeight; x = (W - u) / 2; } // a phone on its side: a low strip, the buttons beside the words
        y = low >= b ? H - h - em * .5 : em * .5;
      }
    } }
    px(say, Math.round(step.soft && !list ? Math.max(em * .3, Math.min(W - say.offsetWidth - em * .3, x)) : x), Math.round(Math.max(em * .3, Math.min(H - h - em * .5, y)))); hand.hidden = !does || step.hand === false || !r; if (!hand.hidden) { const [q, to] = step.drag ? step.drag() : [typeof step.hand === 'function' ? step.hand() : [r[0] + r[2] / 2, r[1] + r[3] * .55]]; hand.className = step.drag ? 'drag' : step.sway ? 'sway' : ''; if (to) { hand.style.setProperty('--x', to[0] - q[0] + 'px'); hand.style.setProperty('--y', to[1] - q[1] + 'px'); } px(hand, q[0] - 8, q[1]); }
  }
  const GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c-6 6-6 13 0 19M12 2.5c6 6 6 13 0 19"/></svg>';
  function tongue(n, i) { // the first words of all may stand in a language the player cannot read: a globe above them changes it
    globe.hidden = !o.tongues || i !== (begin[n] || 0) || Object.keys(o.mem.seen).length > 0; if (globe.hidden) list = false; names.hidden = !list; el.classList.toggle('list', list); if (globe.hidden) return;
    const all = o.tongues.all(), now = o.tongues.now(); globe.innerHTML = GLOBE; globe.append(all.find(x => x[0] === now)[1]); globe.setAttribute('aria-expanded', list); if (list) names.innerHTML = all.map(([k, w]) => `<button class="plain${k === now ? ' now' : ''}" data-tongue="${k}" lang="${k}">${w}</button>`).join('');
  }
  function fill(n, i) {
    tongue(n, i); const s = step, S = o.lessons[n].steps, k = typeof s.k === 'function' ? s.k(does) : s.k; el.classList.toggle('does', does || !!s.open || !!s.leave); el.classList.toggle('soft', !!s.soft); el.classList.toggle('first', !globe.hidden); words.textContent = o.T(k, s.with?.()); pic.innerHTML = s.pic ? s.pic() : ''; pic.hidden = !s.pic; skip.textContent = o.T('skipAll'); on.textContent = o.T(s.on || 'u_next'); on.hidden = does || !!s.soft; count.textContent = S.length > 1 && !s.soft ? i + 1 + '/' + S.length : ''; if (!hand.innerHTML) hand.innerHTML = o.hand();
  }
  function tick(now) { // many times a second; true while a step is on the screen
    if (now - then < 70) return live; then = now; const f = find(); if (!f) return off(); const key = f.join('.');
    if (key !== cur) { const s = o.lessons[f[0]].steps[f[1]]; cur = key; step = s; does = acts(s); since = now; look = ''; list = false; s.set?.(does); if (s.wait) off(); }
    if (now - since < (step.wait || 0) * 1000) return off(); const l = key + does + list + o.T('skipAll'); if (look !== l) { if (!look) born = now; look = l; fill(...f); met[f[0]] = 1; if (!shown[key]) { shown[key] = 1; const a = o.mem.at[f[0]]; o.mem.at[f[0]] = [f[1], a && a[0] === f[1] ? a[1] + 1 : 1]; o.keep(); } el.hidden = false; if (typeof step.at === 'string') document.querySelector(step.at)?.scrollIntoView?.({ block: 'nearest' }); say.style.animation = 'none'; void say.offsetWidth; say.style.animation = ''; } live = true; el.hidden = false; place(); if (step.soft && !does && !list && now - born > (step.stay || 7) * 1000) next(); return true;
  }
  const next = () => { if (!live || does) return; const [n, i] = cur.split('.'); pos[n] = +i + 1; if (pos[n] >= o.lessons[n].steps.length) over(n); then = 0; }, quit = () => { o.mem.off = true; o.mem.again = false; off(); o.keep(); o.left?.(); };
  const again = names => { const all = Object.keys(o.lessons); for (const n of all) if (!names || names.includes(n)) { delete o.mem.seen[n]; delete o.mem.at[n]; pos[n] = begin[n] = 0; } else if (o.mem.off) o.mem.seen[n] = 1; o.mem.off = false; o.mem.again = true; for (const k in shown) delete shown[k]; cur = ''; then = 0; o.keep(); }; // to read it once more
  globe.addEventListener('click', () => { o.tap(); list = !list; then = 0; }); names.addEventListener('click', e => { const k = e.target.closest('[data-tongue]')?.dataset.tongue; if (!k) return; o.tap(); list = false; o.tongues.pick(k); look = ''; then = 0; });
  addEventListener('click', e => { if (live && step.leave && !el.contains(e.target) && !(step.soft && (does || performance.now() - born < 1500))) next(); }, true); on.addEventListener('click', () => { o.tap(); next(); }); skip.addEventListener('click', () => { o.tap(); quit(); });
  for (const k of ['pointerdown', 'pointerup', 'click', 'contextmenu']) el.addEventListener(k, e => { if (k !== 'pointerup') e.stopPropagation(); }); addEventListener('resize', () => { place.at = ''; });
  addEventListener('keydown', e => { if (!live || mute()) return; const k = e.key, at = document.activeElement; if (k === 'Tab' || (k === 'Enter' || k === ' ') && (at === globe || names.contains(at))) return; if (list) { if (k === 'Escape') { list = false; then = 0; } } else if (k === 'Escape') { if (!e.repeat) quit(); } else if (does) return; else if (step.soft) { if (step.leave && performance.now() - born > 1500) next(); return; } else if (step.leave && /^[1-9]$/.test(k)) return next(); else if ((k === 'Enter' || k === ' ') && !e.repeat) { o.tap(); next(); } e.preventDefault(); e.stopImmediatePropagation(); }, true);
  return { tick, next, quit, again, get on() { return live; }, get still() { return live && (list || !does && !step.soft); }, get soft() { return live && !!step.soft; }, get now() { return live && !mute() ? cur : ''; }, get does() { return does; } }; // still: the game waits while there is something to read
};
Tour.read = r => ({ off: r?.off === true, again: false, seen: Object.fromEntries(Object.keys(Object(r?.seen)).filter(k => /^[a-z]{1,12}$/.test(k)).map(k => [k, 1])), at: Object.fromEntries(Object.entries(Object(r?.at)).filter(([k, v]) => /^[a-z]{1,12}$/.test(k) && Array.isArray(v) && v.length === 2 && v.every(n => Number.isInteger(n) && n >= 0 && n < 99))) }); // from a saved game, whatever it may hold
