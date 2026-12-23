// Soakybara: the rules. No drawing, no clock: a level is a handful of lists, so a bot can play thousands of them.
const SIM = (() => {
'use strict';
const KINDS = 9, CAP = 6, BASE = 600; // CAP: how many fruits may drift about with nobody wanting them
const FRUIT = ['tangerine', 'melon', 'grape', 'lemon', 'berry', 'blue', 'peach', 'coco', 'egg'];
// a new idea every few levels; the level that brings it is an easy one
const NEWS = { 6: 'leaf', 11: 'size', 17: 'ice', 26: 'lock', 36: 'picky', 48: 'duck' }, has = (n, k) => { for (const q in NEWS) if (NEWS[q] === k) return n >= +q; };
const TANGLE = [1.5, 3, 5, 7, 9.5, 12, 15, 19, 24, 30, 40, 60];
const LOOKS = 24, lookAt = i => i < 3 ? 1 : 3 + (i - 2) * 6; // guests turn up one after another, look i from this level on

const random = seed => { let x = (seed * 2654435761 ^ 0x9e3779b9) >>> 0 || 1; const f = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; for (let i = 0; i < 5; i++) f(); return f; };
const hardOf = n => n >= 20 && n % 10 === 0 ? 2 : n >= 10 && n % 5 === 0 ? 1 : 0;
const step = (n, list) => { let v = 0; for (const [a, b] of list) if (n >= a) v = b; return v; };
function plan(n) { // the shape of a level; how tangled it is comes from the table below
  const wave = [0, 1, -1, 2, 0, 1, -1, 1, 0, 2][n % 10], h = hardOf(n), fresh = !!NEWS[n];
  if (n <= 5) return { n, kinds: [0, 2, 3, 3, 4, 4][n], tubes: [0, 2, 3, 3, 3, 4][n], guests: [0, 3, 5, 6, 7, 8][n], seats: n === 1 ? 2 : 3, h: 0, fresh };
  const seats = n > 60 && n % 3 === 0 ? 4 : 3, kinds = step(n, [[6, 4], [10, 5], [16, 6], [28, 7], [45, 8], [70, 9]]) + (h && n < 70 ? 1 : 0) - (n % 10 === 1 || n % 10 === 6 ? 1 : 0);
  return { n, kinds: fresh ? 4 : kinds, tubes: n < 28 ? 4 : n > 50 && n % 4 === 0 ? 6 : 5, guests: fresh ? 8 : Math.min(18, 8 + Math.floor(n / 7)) + wave + (seats > 3 ? 3 : 0), seats, h, fresh };
}

// ---------- building ---------- code = seed and tangle; the fruits are dealt in the order they are needed, then jostled
function build(n, code, o) {
  const p = { ...plan(n), ...o }, rnd = random(n * 7919 + code * 104729 + 17), tangle = TANGLE[code % 12], pick = a => a[Math.floor(rnd() * a.length)], guests = []; let lastK = -1;
  const looks = []; for (let i = 0; i < LOOKS; i++) if (lookAt(i) <= n) looks.push(i); const newest = looks[looks.length - 1], newLook = lookAt(newest) === n && n > 1;
  const share = Array.from({ length: p.kinds }, (_, i) => i); // every kind turns up at least once
  for (let i = 0; i < p.guests; i++) {
    let k; do k = i < share.length ? share[i] : Math.floor(rnd() * p.kinds); while (k === lastK && p.kinds > 2 && i >= share.length); lastK = k; let want = [k, k, k], q = rnd();
    if (NEWS[n] === 'size' ? i % 2 : has(n, 'size') && q < .3 && !(NEWS[n] === 'picky' && i % 3 === 1)) want = Array(rnd() < .5 ? 2 : 5).fill(k); else if (NEWS[n] === 'picky' ? i % 3 === 1 : has(n, 'picky') && q > .84) { const a = share.slice().sort(() => rnd() - .5); want = [a[0], a[1], a[2 % a.length]]; }
    guests.push({ want, look: newLook && i === 2 ? newest : pick(looks) });
  }
  if (p.guests > 5) for (let i = p.guests - 1; i > 0; i--) { const j = Math.max(0, i - Math.floor(rnd() * 4)); [guests[i], guests[j]] = [guests[j], guests[i]]; }
  if (looks.length > 2) guests.forEach((g, i) => { const near = [guests[i - 1]?.look, guests[i - 2]?.look]; if (newLook && g.look === newest) return; for (let q = 0; q < looks.length && near.includes(g.look); q++) g.look = looks[(looks.indexOf(g.look) + 1) % looks.length]; }); // neighbours never look the same
  const all = []; let t = 0; for (const g of guests) for (const k of g.want) { all.push({ k, t: t + (rnd() + rnd() - 1) * tangle }); t++; } all.sort((a, b) => a.t - b.t);
  const tubes = Array.from({ length: p.tubes }, () => []), count = Math.ceil(all.length / p.tubes); let at = 0;
  for (let i = 0; i < all.length;) { let j = Math.floor(rnd() * p.tubes), z = 0; while (tubes[j].length >= count + 1 && z++ < 20) j = (j + 1) % p.tubes; const run = Math.min(all.length - i, 1 + Math.floor(rnd() * 2.4)); for (let q = 0; q < run; q++) tubes[j].push({ k: all[i++].k }); }
  for (let i = 0; i < p.tubes; i++) if (!tubes[i].length) tubes[i].push(tubes.reduce((a, b) => b.length > a.length ? b : a).pop());
  const cells = f => tubes.flatMap((q, i) => q.map((c, j) => ({ c, i, j }))).filter(f), some = (list, m) => { for (let i = 0; i < m && list.length; i++) { const q = list.splice(Math.floor(rnd() * list.length), 1)[0]; if (q) yieldTo(q); } }; let yieldTo;
  if (has(n, 'leaf') && (NEWS[n] === 'leaf' || n % 4 !== 2)) { yieldTo = q => { q.c.leaf = 1; }; some(cells(q => q.j > 0), Math.round(all.length * (NEWS[n] === 'leaf' ? .3 : .12 + .14 * rnd()))); }
  if (has(n, 'ice') && (NEWS[n] === 'ice' || n % 3 === 1 || p.h)) { yieldTo = q => { if (!q.c.leaf) q.c.ice = Math.max(3, q.j * 2 + 2 + Math.floor(rnd() * 5)); }; some(cells(q => q.j > 0 && q.j < 7), NEWS[n] === 'ice' ? 3 : 2 + Math.floor(rnd() * 3)); }
  const locks = tubes.map(() => 0); if (has(n, 'lock') && (NEWS[n] === 'lock' || n % 4 === 0 || p.h === 2)) { const a = Math.floor(rnd() * p.tubes), b = (a + 1 + Math.floor(rnd() * (p.tubes - 1))) % p.tubes; locks[a] = 1; tubes[b].splice(Math.min(tubes[b].length, 2 + Math.floor(rnd() * 3)), 0, { k: -1, key: 1 }); }
  const ducks = has(n, 'duck') && (NEWS[n] === 'duck' || n % 6 === 1 || n % 10 === 0) ? 1 : 0;
  return { ...p, code, guests, tubes, locks, ducks, cap: CAP };
}

// ---------- playing ----------
let ids = 1;
function open(level) {
  const st = { level, tubes: level.tubes.map(q => q.map(c => ({ ...c, id: ids++ }))), locks: level.locks.slice(), basket: [], stream: [], seats: Array(level.seats).fill(-1), next: 0, guests: level.guests.map((g, i) => ({ i, want: g.want.slice(), got: g.want.map(() => 0), look: g.look, left: g.want.length })), served: 0, cap: level.cap, ducks: level.ducks ? [6, 11].slice(0, level.ducks) : [], over: '', moves: 0, extra: 0, ev: [] };
  for (let i = 0; i < st.seats.length; i++) sit(st, i); front(st); return st;
}
const ev = (st, o) => { st.ev.push(o); };
function sit(st, i) { st.seats[i] = st.next < st.guests.length ? st.next++ : -1; if (st.seats[i] >= 0) ev(st, { e: 'sit', seat: i, g: st.seats[i] }); }
// who takes a fruit of this kind: whoever is closest to done
function taker(st, k) { let b = -1; for (let i = 0; i < st.seats.length; i++) { const g = st.guests[st.seats[i]]; if (!g || !g.want.some((w, j) => w === k && !g.got[j])) continue; if (b < 0 || g.left < st.guests[st.seats[b]].left) b = i; } return b; }
function give(st, seat, c) { const g = st.guests[st.seats[seat]], j = g.want.findIndex((w, q) => w === c.k && !g.got[q]); g.got[j] = 1; g.left--; ev(st, { e: 'give', seat, g: g.i, j, id: c.id, k: c.k }); if (g.left) return; st.served++; ev(st, { e: 'full', seat, g: g.i }); st.ducks = st.ducks.filter(d => { if (st.served < d) return true; ev(st, { e: 'duck' }); return false; }); sit(st, seat); recheck(st); }
function recheck(st) { for (let i = 0; i < st.stream.length; i++) { const s = taker(st, st.stream[i].k); if (s >= 0) { const c = st.stream.splice(i, 1)[0]; give(st, s, c); return recheck(st); } } }
const load = st => st.stream.length + st.ducks.length;
function front(st) { // what has just come to the mouth of a tube shows itself; a key flies to its lock
  for (let i = 0; i < st.tubes.length; i++) { const q = st.tubes[i]; if (st.locks[i]) continue; if (q[0]?.leaf) { q[0].leaf = 0; ev(st, { e: 'show', id: q[0].id }); } if (q[0]?.key) { const c = q.shift(), l = st.locks.findIndex(Boolean); ev(st, { e: 'key', id: c.id, from: i, to: l }); if (l >= 0) st.locks[l] = 0; return front(st); } }
}
const ready = (st, i) => { const q = i < 0 ? st.basket : st.tubes[i]; return !st.over && q.length > 0 && !(i >= 0 && st.locks[i]) && !(q[0].ice > 0); };
const bunch = (st, i) => { const q = i < 0 ? st.basket : st.tubes[i]; let n = 1; while (n < q.length && q[n].k === q[0].k && !q[n].leaf && !(q[n].ice > 0) && !q[n].key) n++; return n; };
function drop(st, i) { // tube i lets go of everything alike at its mouth; -1 is the basket
  if (!ready(st, i)) return 0; const q = i < 0 ? st.basket : st.tubes[i], n = bunch(st, i); let done = 0; st.moves++;
  for (; done < n && load(st) < st.cap; done++) { const c = q.shift(), s = taker(st, c.k); ev(st, { e: 'drop', id: c.id, k: c.k, tube: i }); if (s >= 0) give(st, s, c); else st.stream.push(c); }
  for (let j = 0; j < st.tubes.length; j++) for (const c of st.tubes[j]) if (c.ice > 0 && --c.ice === 0) ev(st, { e: 'thaw', id: c.id });
  front(st); judge(st); return done;
}
function judge(st) {
  if (st.served === st.guests.length) { st.over = 'win'; ev(st, { e: 'win' }); } else if (load(st) >= st.cap) { st.over = 'full'; ev(st, { e: 'fullup' }); }
  else if (!st.tubes.some((q, i) => ready(st, i)) && !ready(st, -1)) { for (const q of st.tubes) if (q[0]?.ice > 0) { q[0].ice = 0; ev(st, { e: 'thaw', id: q[0].id }); } } // nothing left to tap but ice: it melts
}
// ---------- helpers ----------
const need = (st, k) => { for (let i = 0; i < st.guests.length; i++) { const g = st.guests[i]; if (g.left && g.want.some((w, j) => w === k && !g.got[j])) return i; } return 999; };
function net(st) { if (!st.stream.length || st.over === 'win') return false; const c = st.stream.splice(0, 5); st.basket.push(...c); st.basket.sort((a, b) => need(st, a.k) - need(st, b.k) || a.k - b.k); st.over = ''; ev(st, { e: 'net', ids: c.map(q => q.id) }); return true; }
function breeze(st) { // the fruits in the tubes change places so that what is wanted soon lies in front
  if (st.over) return false; const cells = [], bag = []; st.tubes.forEach((q, i) => q.forEach((c, j) => { if (!c.key && !(c.ice > 0)) { cells.push([i, j]); bag.push(c); } })); if (bag.length < 2) return false;
  const left = {}; for (const c of st.stream.concat(st.basket)) left[c.k] = (left[c.k] || 0) + 1; const order = []; for (const g of st.guests) g.want.forEach((k, j) => { if (g.got[j]) return; if (left[k] > 0) { left[k]--; return; } const b = bag.findIndex(c => c.k === k); if (b >= 0) order.push(bag.splice(b, 1)[0]); }); order.push(...bag);
  cells.sort((a, b) => (st.locks[a[0]] - st.locks[b[0]]) || a[1] - b[1] || a[0] - b[0]); cells.forEach(([i, j], n) => { const c = order[n]; c.leaf = 0; st.tubes[i][j] = c; }); front(st); ev(st, { e: 'breeze' }); return true;
}
function stool(st) { if (st.over || st.extra) return false; st.extra = 1; st.seats.push(-1); sit(st, st.seats.length - 1); recheck(st); judge(st); ev(st, { e: 'stool' }); return true; }

// ---------- a player made of dice ---------- care 1 = always the best looking tube
const copy = st => ({ ...st, tubes: st.tubes.map(q => q.map(c => ({ ...c }))), locks: st.locks.slice(), basket: st.basket.map(c => ({ ...c })), stream: st.stream.slice(), seats: st.seats.slice(), guests: st.guests.map(g => ({ ...g, got: g.got.slice() })), ducks: st.ducks.slice(), ev: [] });
function look(st, i) { // how good dropping tube i seems to somebody who sees the seats and the next three in line
  const a = copy(st), before = load(st); drop(a, i); if (a.over === 'win') return 1e3; if (a.over) return -1e3; const w = load(a); let v = (a.served - st.served) * 3 + (before - w) * 2.2 - (w > 4 ? (w - 4) * 2.5 : 0);
  for (const c of a.stream) { const q = need(a, c.k); if (q >= a.next && q < a.next + 3) v += .8; else if (q >= a.next + 3) v -= .5; } for (let j = 0; j < a.tubes.length; j++) if (ready(a, j) && taker(a, a.tubes[j][0].k) >= 0) v += .7 + .3 * bunch(a, j); return v;
}
function choose(st, rnd, care = .9) { const list = []; for (let i = -1; i < st.tubes.length; i++) if (ready(st, i)) list.push([look(st, i) + (1 - care) * 14 * (rnd() - .5), i]); if (!list.length) return null; list.sort((a, b) => b[0] - a[0]); return list[0][1]; }
function trial(level, rnd, care) { const st = open(level); for (let i = 0; i < 400 && !st.over; i++) { const t = choose(st, rnd, care); if (t === null) return { st, stuck: true }; drop(st, t); } return { st }; }
const rate = (level, runs, care = .82, seed = 1) => { const rnd = random(seed); let w = 0; for (let i = 0; i < runs; i++) if (trial(level, rnd, care).st.over === 'win') w++; return w / runs; };

// ---------- the table ---------- one code per level, found by test/make.js; past the end the codes are found on the spot
const TABLE = typeof LEVELS === 'string' ? LEVELS : ''; const cache = {};
function level(n) { if (cache[n]) return cache[n]; const m = n <= BASE ? n : BASE - 200 + ((n - 1) % 200) + 1; let code = n <= BASE ? parseInt(TABLE.slice(n * 2 - 2, n * 2), 36) : NaN; if (!Number.isFinite(code)) { for (let i = 0; i < 40; i++) { code = 5 + i + (n * 31) % 700; const l = build(n, code); if (rate(l, 8, .95, 3) >= .25) break; } } return cache[n] = build(n, code); }

return { KINDS, CAP, BASE, FRUIT, NEWS, LOOKS, lookAt, has, hardOf, plan, build, level, open, drop, ready, bunch, load, taker, need, net, breeze, stool, copy, choose, trial, rate, random };
})();
if (typeof module !== 'undefined') module.exports = SIM;
