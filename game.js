// Rattlewood: drawing the night, input, sound, saving, menus. The rules live in sim.js, the pictures in art.js, the words in lang.js.
const $ = s => document.querySelector(s), TAU = Math.PI * 2, KEY = 'rattlewood1', DT = 1 / 60;
const { KIND, AREAS, MAPS, LEN, ALL, DIFFS, WEAPONS, DUOS, PASSIVES, HEROES, PERKS, LAST } = SIM;
const cv = $('#c'), out = cv.getContext('2d'), lo = document.createElement('canvas'), g = lo.getContext('2d', CPU), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
ART.build(); const S = ART.S, C = ART.PAL;

// ---------- saved progress ----------
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k); // Object.hasOwn is missing before iOS 15.4
const whole = (v, d, a, b) => Number.isFinite(v) ? Math.min(b, Math.max(a, Math.floor(v))) : d;
// Long goals: how much is asked at each step, and what each step pays.
const CUPS = { kill: [1000, 5000, 20000, 60000, 150000, 400000], win: [5, 20, 50, 100, 200, 400], boss: [10, 50, 150, 400, 1000], made: [3, 8, 14, 19, 24], hero: [2, 4, 8, 11, 14], day: [3, 7, 14, 28, 60], long: [5, 10, 15, 20] }, CUPPAY = [100, 250, 600, 1200, 2500, 5000];
const TASKS = { kill: [800, 2000, 3500], win: [1, 2, 3], boss: [1, 3, 6], coin: [200, 800, 1500], evo: [1, 3, 5], lv: [15, 30, 40] }, STARS = [500, 1500, 3500, 7000, 12000, 20000, 32000, 48000, 70000, 100000]; // monsters a hero has to defeat for each star
const some = (o, keys, max = 1e9) => Object.fromEntries(keys.map(k => [k, whole(o?.[k], 0, 0, max)]));
const save = (() => {
  let r = {}; try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && typeof v === 'object') r = v; } catch {}
  const perks = {}; for (const k in PERKS) perks[k] = whole(r.perks?.[k], 0, 0, PERKS[k].max);
  const own = ['bram', ...(Array.isArray(r.own) ? r.own : []).filter(k => typeof k === 'string' && has(HEROES, k) && k !== 'bram')], each = f => Object.fromEntries(Object.keys(DIFFS).map(d => [d, f(d)]));
  const prog = each(d => whole(r.prog?.[d], 0, 0, ALL)), wide = Math.min(AREAS.length - 1, Math.floor(Math.max(...Object.values(prog)) / MAPS)); // prog: how many maps are cleared
  const lang = has(LANG, r.lang) ? r.lang : (navigator.languages || [navigator.language || 'en']).map(l => String(l).slice(0, 2).toLowerCase()).find(l => has(LANG, l)) || 'en';
  let back = 0; for (let i = whole(r.perks?.reroll, 0, 0, 4); i > 0; i--) back += Math.round(20 * Math.pow(1.5, i - 1)) * 5; // an upgrade that no longer exists: the coins come back
  return { lang, coins: whole(r.coins, 0, 0, 1e9) + whole(r.bank, 0, 0, 1e6) + back, bank: 0, own: [...new Set(own)], hero: own.includes(r.hero) ? r.hero : 'bram', mode: r.mode === 'endless' ? 'endless' : 'map', diff: has(DIFFS, r.diff) ? r.diff : 'normal', prog, at: each(d => whole(r.at?.[d], 0, 0, Math.min(ALL - 1, prog[d]))), far: whole(r.far, 0, 0, wide), long: each(d => whole(r.long?.[d], 0, 0, 1e6)), made: (Array.isArray(r.made) ? [...new Set(r.made)] : []).filter(k => typeof k === 'string' && (has(WEAPONS, k) || has(DUOS, k))), perks, mute: r.mute === true, still: typeof r.still === 'boolean' ? r.still : r.mute === true, speed: whole(r.speed, 1, 1, 2), runs: whole(r.runs, 0, 0, 1e9), tour: Tour.read(r.tour), sum: some(r.sum, ['kill', 'boss', 'day']), cup: some(r.cup, Object.keys(CUPS), 6), xp: some(r.xp, Object.keys(HEROES)), train: some(r.train, Object.keys(WEAPONS), SIM.TRAIN), gift: some(r.gift, ['n', 'on']), day: some(r.day, ['on', 'tier', 'paid', 'night', ...Object.keys(TASKS)]), seen: r.seen && typeof r.seen === 'object' && !Array.isArray(r.seen) ? r.seen : {} };
})();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const mapNo = m => `${Math.floor(m / MAPS) + 1}-${m % MAPS + 1}`, reach = () => Math.min(AREAS.length - 1, Math.floor(Math.max(...Object.values(save.prog)) / MAPS)); // the furthest place seen on any difficulty
const spot = () => save.mode === 'endless' ? { mode: 'endless', area: save.far, map: 0, diff: save.diff } : { mode: 'map', area: Math.floor(save.at[save.diff] / MAPS), map: save.at[save.diff] % MAPS, diff: save.diff };

// ---------- goals ---------- a chest and three tasks a day, one map of the night, trophies, and stars for every hero
const dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), round10 = n => Math.round(n / 10) * 10;
function today() { const on = dayNo(); if (save.day.on === on) return; save.day = some({ on, tier: reach() < 2 ? 0 : reach() < 8 ? 1 : 2 }, Object.keys(save.day)); save.sum.day++; persist(); }
const giftPay = i => round10((40 + 10 * (i % 28)) * ((i + 1) % 7 ? 1 : 3) * (1 + reach() * .1)), giftDue = () => save.gift.on !== save.day.on;
const chores = () => { const k = Object.keys(TASKS), on = save.day.on, out = []; for (let i = 0; out.length < 3; i++) { const q = k[Math.floor(SIM.hash(on, i, 7) * k.length)]; if (!out.includes(q)) out.push(q); } return out.map((q, i) => ({ k: q, n: TASKS[q][save.day.tier], have: save.day[q], paid: !!(save.day.paid & 1 << i), pay: round10((60 + i * 20) * (1 + reach() * .15)) })); };
const cupHave = k => k === 'win' ? Object.values(save.prog).reduce((a, b) => a + b, 0) : k === 'made' ? save.made.length : k === 'hero' ? save.own.length : k === 'long' ? Math.floor(Math.max(...Object.values(save.long)) / 60) : save.sum[k];
const cups = () => Object.keys(CUPS).map(k => { const i = save.cup[k], full = i >= CUPS[k].length, n = CUPS[k][full ? i - 1 : i]; return { k, i, full, n, have: cupHave(k), pay: CUPPAY[i] }; });
const stars = k => STARS.filter(n => save.xp[k] >= n).length;
const tonight = () => { const on = save.day.on, d = save.diff, top = Math.min(ALL, save.prog[d]), m = Math.max(0, top - 1 - Math.floor(SIM.hash(on, 3, 9) * Math.min(top, 5))), area = Math.floor(m / MAPS), free = SIM.HAZ.filter(k => k !== AREAS[area].haz), a = Math.floor(SIM.hash(on, 4, 9) * free.length), b = (a + 1 + Math.floor(SIM.hash(on, 5, 9) * (free.length - 1))) % free.length; return { m, area, map: m % MAPS, diff: d, extra: [free[a], free[b]], pay: round10(150 + reach() * 30) }; };
const owed = () => giftDue() || chores().some(c => !c.paid && c.have >= c.n) || cups().some(c => !c.full && c.have >= c.n);

// ---------- game portal (only present in the portal build) ----------
const portal = { sdk: null, on: false };
const tell = what => { try { portal.sdk?.game[what](); } catch {} };
portal.ready = (async () => { try { const s = window.CrazyGames?.SDK; if (s) { await s.init(); portal.sdk = s.environment === 'disabled' ? null : s; if (portal.on) tell('gameplayStart'); } } catch {} })();
// Ads for an extra swap. data-ads on <html>: test = a stand-in, sdk = the portal's real video, off = no button at all.
const AD = document.documentElement.dataset.ads || 'off'; let adDead = false, adTimer = 0;
const hasAd = () => !adDead && (AD === 'test' || (AD === 'sdk' && !!portal.sdk)), canAd = () => st.ads > 0 && hasAd();
const playing = on => { if (on !== portal.on) { portal.on = on; tell(on ? 'gameplayStart' : 'gameplayStop'); } };

// ---------- sound ---------- everything is made on the spot from a few oscillators and one second of noise
let ac = null, bus = null, band = null, hiss = null; const loud = () => { if (band) band.gain.value = save.still ? 0 : .3; }; const last = {};
const wake = () => { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); bus = ac.createDynamicsCompressor(); bus.connect(ac.destination); band = ac.createGain(); loud(); band.connect(bus); hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state !== 'running') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } } catch {} };
const ready = () => ac && !save.mute && ac.state === 'running';
function tone(f, dur, vol, { to = f, type = 'square', wait = 0, when = 0 } = {}) { if (!ready()) return; const o = ac.createOscillator(), q = ac.createGain(), at = when || ac.currentTime + wait; o.type = type; o.frequency.setValueAtTime(f, at); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, at + dur); q.gain.setValueAtTime(.0001, at); q.gain.exponentialRampToValueAtTime(vol, at + .006); q.gain.exponentialRampToValueAtTime(.0001, at + dur); o.connect(q).connect(bus); o.start(at); o.stop(at + dur + .02); }
function noise(dur, vol, f, to = f, { wait = 0, when = 0, q = .8 } = {}) { if (!ready()) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(), at = when || ac.currentTime + wait; s.buffer = hiss; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, at); b.frequency.exponentialRampToValueAtTime(to, at + dur); v.gain.setValueAtTime(vol, at); v.gain.exponentialRampToValueAtTime(.0001, at + dur); s.connect(b).connect(v).connect(bus); s.start(at, Math.random() * .8); s.stop(at + dur + .02); }
const every = (k, ms) => { const n = performance.now(); if (n - (last[k] || 0) < ms) return false; last[k] = n; return true; };
let gemUp = 0, gemAt = 0;
const run = (f, d, v, gap, o = {}) => f.forEach((x, i) => tone(x, d, v, { wait: i * gap, ...o }));
const sfx = {
  hit() { if (every('h', 45)) noise(.05, .1, 1500, 500); }, crit() { if (every('c', 60)) { noise(.08, .16, 2600, 600); tone(520, .06, .05, { to: 180 }); } },
  die() { if (every('d', 40)) { tone(210 + Math.random() * 80, .09, .06, { to: 70 }); noise(.07, .08, 800, 200); } },
  xp() { if (!every('x', 34)) return; const n = performance.now(); gemUp = n - gemAt < 500 ? Math.min(gemUp + 1, 14) : 0; gemAt = n; tone(660 * Math.pow(2, gemUp / 12), .06, .045, { type: 'triangle' }); },
  coin() { tone(988, .06, .07); tone(1319, .16, .07, { wait: .06 }); }, ouch() { tone(190, .2, .2, { to: 60, type: 'sawtooth' }); noise(.14, .22, 500, 150); },
  swing() { if (every('sw', 60)) noise(.13, .13, 700, 2600); }, bolt() { if (every('bo', 60)) { tone(700, .07, .05, { to: 240 }); noise(.04, .06, 3000); } }, ring2() { tone(784, .7, .09, { type: 'sine' }); tone(1176, .5, .05, { type: 'sine' }); tone(392, .8, .06, { type: 'triangle' }); },
  tok() { if (every('t', 50)) tone(900 + Math.random() * 300, .035, .06, { type: 'triangle' }); }, honk() { if (every('ho', 90)) { tone(330, .16, .13, { to: 290, type: 'sawtooth' }); tone(415, .16, .09, { to: 360, type: 'sawtooth' }); } }, zap() { if (every('z', 60)) { noise(.16, .16, 5200, 700); tone(1400, .08, .04, { to: 90, type: 'sawtooth' }); } }, throw() {}, light() { if (every('li', 90)) noise(.3, .12, 900, 300); }, whirl() { if (every('w', 120)) noise(.22, .08, 500, 1500); },
  thrust() { if (every('th', 60)) noise(.09, .12, 1800, 3600); }, frost() { if (every('fr', 70)) { noise(.22, .1, 5200, 1500); tone(1500, .16, .04, { to: 900, type: 'triangle' }); } }, gust() { noise(1.2, .1, 300, 900); },
  dash() { noise(.2, .16, 400, 3200); }, spit() { if (every('sp', 90)) tone(300, .1, .05, { to: 160 }); }, boom() { if (every('bm', 60)) { tone(130, .35, .28, { to: 34, type: 'triangle' }); noise(.4, .32, 900, 90); } }, smash() { noise(.16, .2, 1800, 500); }, eat() { run([523, 659, 784], .1, .07, .06); }, pull() { tone(220, .5, .1, { to: 1760, type: 'triangle' }); },
  level() { run([523, 659, 784, 1047], .16, .075, .055); }, pick() { tone(784, .08, .08); tone(1175, .14, .08, { wait: .05 }); }, buy() { run([784, 988, 1319], .12, .07, .06); }, chest() { run([392, 523, 659, 784, 1047, 1319], .22, .07, .075); }, evo() { run([523, 659, 784, 1047, 1319, 1568, 2093], .4, .08, .07); noise(.8, .16, 2500, 6000); },
  doom() { tone(98, .9, .2, { type: 'triangle' }); tone(196, .7, .1, { type: 'sine' }); noise(.5, .2, 900, 120); }, join() { run([392, 523, 659, 784, 1047, 1319, 1568, 2093, 2637], .5, .09, .08); noise(1.4, .2, 1500, 7000); }, star() { run([659, 784, 988, 1319, 1568, 1976], .14, .07, .05); }, dawn() { run([392, 523, 659, 784, 1047], .5, .08, .1, { type: 'triangle' }); noise(1.2, .2, 1200, 5000); }, place() { run([330, 392, 494], .3, .07, .12, { type: 'triangle' }); },
  horde() { if (every('hr', 900)) { run([73, 73, 98], .3, .2, .2, { type: 'triangle' }); noise(.7, .14, 160, 80); } }, flock() { if (every('fl', 900)) for (let i = 0; i < 6; i++) noise(.07, .1, 1200 + i * 260, 2400 + i * 260, { wait: i * .07 }); }, lob() { if (every('lo', 120)) tone(240, .16, .05, { to: 520, type: 'triangle' }); },
  boss() { run([110, 104, 98, 82], .4, .17, .22, { type: 'sawtooth' }); noise(1, .16, 200, 90); }, wind() { if (every('wi', 200)) tone(160, .35, .08, { to: 420, type: 'sawtooth' }); }, felled() { run([262, 330, 392, 523, 659, 784, 1047], .4, .09, .08); noise(.9, .3, 1200, 90); }, dead() { run([392, 330, 262, 196, 131], .4, .11, .17, { type: 'triangle' }); }, won() { run([523, 523, 523, 659, 784, 659, 784, 1047], .3, .09, .13); }, revive() { run([262, 392, 523, 784], .3, .1, .08); },
};
const TUNE = [0, 2, -3, 4, -1, 3, -5], MUSIC = Music(SONGS, { ctx: () => ac, out: () => band, scene() { // songs.js, music.js
  if (save.still || document.hidden) return null; if (mode === 'camp') return { song: 'camp', voice: view }; if ((mode !== 'play' && mode !== 'level') || !st) return null;
  const star = st.star > 0, a = st.area; return { song: st.boss || star ? 'boss' : a % 2 ? 'deep' : 'hunt', up: TUNE[a % 7], voice: a, quick: star ? 1.1 : 1 };
} });

// ---------- state ----------
let TOUR = null; // the guided tour, lessons.js
const QUICK = !window.Shell; // on the web a newcomer lands in the first night at once and nothing goes dark there. The Android app still opens on the heroes
let mode = 'camp', st = null, acc = 0, slow = 0, shake = 0, clock = 0, red = 0, white = 0, sayFor = 0, openAt = 0, hot = -1, look = save.hero, tab = 'heroes', view = spot().area, endIn = 0, bankAt = 0, pace = 1, speed = 1;
const V = { W: 0, H: 0, d: 1, s: 3, w: 0, h: 0, ox: 0, oy: 0, dark: null, tall: false }, fx = { bits: [], nums: [], marks: [], trail: [], weather: [] };
const keys = new Set(), hand = { id: null, x0: 0, y0: 0, x: 0, y: 0, on: false, mouse: false }; let wantDash = false;
const arms = () => { const open = [...SIM.FIRST, ...save.own.map(h => HEROES[h].gun)]; return Object.keys(WEAPONS).filter(k => open.includes(k) || open.includes(SIM.other(k))); }; // every weapon that can turn up in a run
const fresh = (hero, at) => SIM.create({ seed: Math.floor(Math.random() * 1e9), hero, ...at, perks: { ...save.perks, master: stars(hero) }, open: save.own.map(h => HEROES[h].gun), train: { ...save.train }, vw: V.w, vh: V.h });
const hz = k => AREAS[st.area].haz === k || st.extra.includes(k), hazards = () => [AREAS[st.area].haz, ...st.extra].filter(Boolean);
function demo() { const s = fresh(look, { ...spot(), ...(tab === 'where' ? { area: view } : {}) }); s.guns = { [HEROES[look].gun]: 3 }; s.t = 32; for (const [k, l] of [['e', s.plan.elite], ['r', s.plan.ring], ['f', s.plan.flock], ['h', s.plan.rush]]) for (const t of l) s.did[k + t] = 1; s.demo = true; return s; }

// ---------- pictures for the page ----------
const px = (name, k = 3, cls = '') => { const [w, h] = ART.size(name); return `<img class="${cls}" src="${ART.url(name)}" width="${w * k}" height="${h * k}" alt="">`; };
const svg = d => `<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
const SVG = { note: svg('M2 0h6v6H5V4h2V2H3v6H0V6h2z'), rest: svg('M2 0h2v5H3v1H0V4h2zM5 3h1v1h1V3h1v1H7v1h1v1H7V5H6v1H5V5h1V4H5z'), left: svg('M5 0h1v8H5V7H4V6H3V5H2V3h1V2h1V1h1z'), right: svg('M2 0h1v1h1v1h1v1h1v2H5v1H4v1H3v1H2z'), pause: svg('M1 1h2v6H1zM5 1h2v6H5z'), loud: svg('M0 3h1V2h1V1h1v6H2V6H1V5H0zM5 2h1v4H5zM7 1h1v6H7z'), quiet: svg('M0 3h1V2h1V1h1v6H2V6H1V5H0zM5 3h1v1h1V3h1v1H7v1h1v1H7V5H6v1H5V5h1V4H5z'), roll: svg('M2 0h4v1h1v1h1v2H5V3h1V2H2v1H1V1h1zM0 4h3v1H2v1h4V5h1v2H6v1H2V7H1V6H0z'), film: svg('M0 1h8v6H0zM3 2v4h1V5h1V4H5V3H4V2z'), lock: svg('M2 1h1V0h2v1h1v2h1v5H1V3h1zM3 1v2h2V1z'), done: svg('M7 1h1v2H7v1H6v1H5v1H4v1H3V6H2V5H1V3h1v1h1v1h1V4h1V3h1V2h1z') };
const about = k => TX.guns[k] || TX.duos[k] || TX.items[k] || TX.perks[k], pic = (k, lv) => DUOS[k] ? 'duo_' + k : WEAPONS[k] && lv > LAST ? 'evo_' + k : k, called = (k, lv) => DUOS[k] ? TX.duos[k].name : WEAPONS[k] && lv > LAST ? TX.guns[k].evo : about(k).name; // picture and name at this level
const time = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

// ---------- screen ----------
function layout() {
  const d = V.d = Math.min(window.devicePixelRatio || 1, 3); V.W = innerWidth || 1; V.H = innerHeight || 1; const W = Math.round(V.W * d), H = Math.round(V.H * d);
  V.s = Math.max(1, Math.round(Math.sqrt(W * H / 104000))); V.w = Math.ceil(W / V.s); V.h = Math.ceil(H / V.s); V.tall = H > W;
  cv.width = lo.width = V.w; cv.height = lo.height = V.h; cv.style.transform = `scale(${V.s / d})`; // the browser scales it up: a full-size canvas halves the frame rate on slow devices, and width/height get rounded
  out.imageSmoothingEnabled = g.imageSmoothingEnabled = false;
  const u = V.s / d; document.documentElement.style.setProperty('--u', Math.max(2, Math.round(u)) + 'px'); document.documentElement.style.setProperty('--k', V.kit = Math.max(1.5, Math.min(2.5, u * .75)));
  if (st) { st.vw = V.w; st.vh = V.h; } V.dark = null; fx.weather = Array.from({ length: 34 }, () => ({ x: Math.random() * V.w, y: Math.random() * V.h, v: .5 + Math.random() }));
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function shade() { // darker towards the edges, in four dithered steps
  const c = ART.mk(V.w, V.h), q = c.getContext('2d', CPU), im = q.createImageData(V.w, V.h), e = ART.LAND[st.area].edge, R = parseInt(e.slice(1, 3), 16), G = parseInt(e.slice(3, 5), 16), B = parseInt(e.slice(5, 7), 16), m = Math.min(V.w, V.h) * .5, ox = Math.round(V.w / 2 + V.ox), oy = Math.round(V.h / 2 + V.oy);
  const fog = hz('fog') && !st.demo, wx = fog ? m * .62 : m * .45 + V.w * .275, wy = fog ? m * .62 : m * .45 + V.h * .275; // in the dark the light only reaches a short way
  for (let y = 0; y < V.h; y++) for (let x = 0; x < V.w; x++) { const dx = (x - ox) / wx, dy = (y - oy) / wy, r = Math.hypot(dx, dy), k = Math.max(0, Math.min(.999, (r - .62) / .75)) * 4, a = Math.min(4, Math.floor(k) + (k % 1 > BAYER[(y & 3) * 4 + (x & 3)] / 16 ? 1 : 0)), i = (y * V.w + x) * 4; im.data[i] = R; im.data[i + 1] = G; im.data[i + 2] = B; im.data[i + 3] = (fog ? [0, 70, 130, 185, 222] : [0, 38, 78, 118, 152])[a]; }
  q.putImageData(im, 0, 0); V.dark = c; V.darkFor = st.area;
}

// Flat shapes with hard pixel edges: discs, rings, arcs and beams.
const shapes = new Map();
function shape(key, r, test) { let c = shapes.get(key); if (c) return c; if (shapes.size > 1400) shapes.clear(); const n = r * 2 + 1; c = ART.mk(n, n); const q = c.getContext('2d', CPU), im = q.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = test(x - r, y - r); if (!v) continue; const i = (y * n + x) * 4; im.data[i] = parseInt(v.slice(1, 3), 16); im.data[i + 1] = parseInt(v.slice(3, 5), 16); im.data[i + 2] = parseInt(v.slice(5, 7), 16); im.data[i + 3] = 255; } q.putImageData(im, 0, 0); shapes.set(key, c); return c; }
const put = (c, x, y) => g.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2));
function disc(x, y, r, col, a = 1) { r = Math.round(r); if (r < 1) return; g.globalAlpha = a; put(shape('d' + r + col, r, (u, v) => u * u + v * v <= r * r + r * .4 && col), x, y); g.globalAlpha = 1; }
function ring(x, y, r, col, w = 1, a = 1) { r = Math.round(r); if (r < 1) return; g.globalAlpha = a; put(shape('r' + r + col + w, r, (u, v) => { const d = u * u + v * v; return d <= r * r + r * .4 && d > (r - w) * (r - w) + (r - w) * .4 && col; }), x, y); g.globalAlpha = 1; }
function arc(x, y, r, a, half, w, col, tip) { r = Math.round(r); const i = ((Math.round(a / TAU * 24) % 24) + 24) % 24, A = i / 24 * TAU; put(shape('a' + [r, i, half, w, col, tip], r, (u, v) => { const d = Math.hypot(u, v); if (d > r + .4) return; let t = Math.abs(Math.atan2(v, u) - A) % TAU; if (t > Math.PI) t = TAU - t; if (t > half) return; const k = tip ? w * (1 - (t / half) ** 2) : w; return d > r - k && (tip && d > r - k * .45 ? '#ffffff' : col); }), x, y); }
function beam(x, y, a, len, w, col, al) { const c = Math.cos(a), s = Math.sin(a), h = w / 2, p = [[x - s * h, y + c * h], [x + s * h, y - c * h], [x + c * len + s * h, y + s * len - c * h], [x + c * len - s * h, y + s * len + c * h]]; g.globalAlpha = al; g.fillStyle = col; const y0 = Math.max(0, Math.ceil(Math.min(...p.map(q => q[1])))), y1 = Math.min(V.h, Math.max(...p.map(q => q[1]))); for (let j = y0; j <= y1; j++) { let l = 1e9, r = -1e9; for (let i = 0; i < 4; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % 4]; if ((ay <= j) !== (by <= j)) { const q = ax + (j - ay) / (by - ay) * (bx - ax); if (q < l) l = q; if (q > r) r = q; } } if (r >= l) g.fillRect(Math.round(l), j, Math.max(1, Math.round(r) - Math.round(l)), 1); } g.globalAlpha = 1; }

// ---------- effects ----------
const DUST = { zombie: 'pqu', bat: 'BCD', skel: 'abw', ghost: 'stE', slime: 'opq', slimelet: 'opq', archer: 'amb', knight: 'wxy', spider: 'xyz', pumpkin: 'jil', shroom: 'lab', wolf: 'xyz', frost: 'stu', wisp: 'stu', yeti: 'Wst', mummy: 'abw', scarab: 'FEi', imp: 'lmn', crab: 'lma', slinger: 'Efg', toad: 'opq', witch: 'CDi', gazer: 'mja', raven: 'xyz', golem: 'wxE', jelly: 'ABC', moth: 'bcj', boar: 'fgh', puppet: 'bmu', seer: 'FEi', mole: 'fga' };
function burst(x, y, cols, n, v = 60) { if (calm) n = Math.ceil(n / 3); if (fx.bits.length > 360) return; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = v * (.3 + Math.random()); fx.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 14, t: .25 + Math.random() * .3, c: C[cols[Math.floor(Math.random() * cols.length)]] || cols, s: Math.random() < .5 ? 2 : 1 }); } }
const mark = (kind, x, y, t, more) => fx.marks.push({ kind, x, y, t, T: t, ...more });
let tagFor = 0, newest = ''; function tag(k, lv, sec) { // the name of a weapon or an item, right under the slots
  const e = $('#tag'), top = !!DUOS[k] || (!!WEAPONS[k] && lv > LAST); e.textContent = top ? called(k, lv) : T('gotLv', { a: about(k).name, n: lv }); e.classList.toggle('evo', top); e.hidden = false; tagFor = sec; hang();
}
const hang = () => { const low = q => $(q).getBoundingClientRect().bottom; $('#tag').style.top = Math.max(low('#fast'), low('#boss')) + 8 - $('#hud').getBoundingClientRect().top + 'px'; }; // below the bar of a boss too
function say(text, sec = 3, loud = false) { const p = $('#say'); p.textContent = text; p.classList.add('on'); p.classList.toggle('loud', loud); sayFor = sec; }
function once(k, text, sec) { if (save.seen[k]) return; save.seen[k] = 1; persist(); say(text, sec); }

// a crowd around the hero must not bury them in numbers: none on top of the hero, and one for each spot unless it is a big one
const room = e => e.c || !(Math.abs(e.x - st.x) < 17 && Math.abs(e.y - st.y + 6) < 20) && !fx.nums.some(o => o.t > .22 && Math.abs(o.x - e.x) < 13 && Math.abs(o.y - e.y + 6) < 10);
function drain() { // everything the rules said happened since the last picture
  const loud = !st.demo;
  for (const e of st.ev) {
    if (loud && sfx[e.e] && e.e !== 'hit') sfx[e.e](e);
    switch (e.e) {
      case 'hit': if (loud) sfx[e.c ? 'crit' : 'hit'](); if (fx.nums.length < (e.c ? 55 : 38) && room(e)) fx.nums.push({ x: e.x + (Math.random() - .5) * 8, y: e.y - 4, t: .55, n: e.d, c: e.c ? '#fbdc6a' : '#ffffff' }); break;
      case 'die': burst(e.x, e.y, DUST[e.k] || 'stE', e.big ? 40 : e.mid ? 16 : 6, e.big ? 130 : e.mid ? 95 : 60); mark('pop', e.x, e.y, .18, { r: e.big ? 26 : e.mid ? 16 : 9 }); break;
      case 'ouch': if (loud) { shake = Math.max(shake, 4); red = 1; burst(e.x, e.y - 4, 'mla', 8, 80); } break;
      case 'heal': fx.nums.push({ x: e.x, y: e.y - 6, t: .8, n: '+' + e.d, c: '#cde56a' }); break;
      case 'swing': mark('swing', 0, 0, .16, { a: e.a, r: e.r, evo: e.evo, duo: e.duo }); break;
      case 'thrust': mark('thrust', 0, 0, .16, { a: e.a, r: e.r, evo: e.evo, duo: e.duo }); break;
      case 'frost': mark('frost', e.x, e.y, .4, { r: e.r }); burst(e.x, e.y, 'Wst', e.evo ? 10 : 6, 80); break;
      case 'doom': mark('doom', e.x, e.y, .42, { r: e.r }); burst(e.x, e.y, 'ijW', 14, 190); if (loud) shake = Math.max(shake, 3); break;
      case 'honk': mark('honk', 0, 0, .28, { a: e.a, r: e.r, evo: e.evo }); break;
      case 'ring2': mark('bell', 0, 0, .32, { r: e.r, evo: e.evo }); break;
      case 'zap': mark('zap', e.x, e.y, .2, { r: e.r, j: Array.from({ length: 9 }, () => Math.random() - .5) }); burst(e.x, e.y, 'iWt', 5, 90); break;
      case 'throw': mark('throw', e.x, e.y, e.t, { x0: st.x, y0: st.y - 8 }); break;
      case 'lob': mark('throw', e.x1, e.y1, e.t, { x0: e.x, y0: e.y, s: 's_venom' }); break;
      case 'light': burst(e.x, e.y, 'ijl', 10, 70); break;
      case 'boom': mark('boom', e.x, e.y, .3, { r: e.r }); burst(e.x, e.y, 'ijly', 22, 140); if (loud) shake = Math.max(shake, e.r > 100 ? 7 : 3); if (e.r > 100) white = .7; break;
      case 'burst': if (e.len) mark('beam', e.x, e.y, .2, { a: e.a, len: e.len, z: e.z }); else if (e.z === 'acid') { mark('pop', e.x, e.y, .2, { r: e.r }); burst(e.x, e.y, 'opq', 10, 80); break; } else { mark('boom', e.x, e.y, .24, { r: e.r }); burst(e.x, e.y, 'laj', 12, 110); } if (loud) shake = Math.max(shake, 3); break;
      case 'land': if (loud) { shake = 7; sfx.boom(); } burst(e.x, e.y + 8, 'abc', 20, 120); break;
      case 'puff': burst(e.x, e.y, 'wsx', 20, 90); mark('pop', e.x, e.y, .2, { r: 18 }); break;
      case 'smash': burst(e.x, e.y, 'efg', 12, 90); break;
      case 'coin': fx.nums.push({ x: e.x, y: e.y - 8, t: .7, n: '+' + Math.max(1, Math.round(e.v)), c: '#f2a33f' }); break;
      case 'level': mark('up', 0, 0, .4); break;
      case 'eat': mark('up', 0, 0, .3); break;
      case 'mad': if (loud) { sfx.boss(); shake = 5; } burst(e.x, e.y, 'lmj', 26, 130); break;
      case 'revive': white = 1; if (loud) say(T('revive'), 2, true); break;
      case 'boss': if (loud) { say(e.c ? T(e.last ? 'pairLast' : 'pairHere') : T(e.last ? 'bossLast' : 'bossHere', { n: TX.bosses[e.b] }), e.last || e.c ? 3.4 : 2.6, true); shake = 6; } break;
      case 'horde': if (loud) { say(T('horde'), 2, true); shake = Math.max(shake, 3); } break;
      case 'flock': if (loud && (st.birds = (st.birds || 0) + 1) < 3) say(T('flock'), 1.8, true); break;
      case 'elite': if (loud) say(T('big'), 2.6); break;
      case 'ring': if (loud) say(T('ring'), 2, true); break;
      case 'felled': if (loud) { st.downs = (st.downs || 0) + 1; slow = .7; shake = 10; white = .8; say(T('bossDown', { n: TX.bosses[e.b] }), 2.4, true); } burst(e.x, e.y, 'ijalW', 60, 190); break;
      case 'star': white = .5; mark('up', 0, 0, .4); if (loud) say(T('star'), 2.4, true); break;
      case 'pull': mark('up', 0, 0, .4); if (loud) say(T('pull'), 2); break;
      case 'place': V.dark = null; white = .6; if (loud) say(TX.areas[e.a], 2.6, true); break;
      case 'dawn': white = 1; if (loud) say(T('dawn'), 2, true); break;
      
    }
  }
  st.ev.length = 0;
}

// ---------- drawing ----------
const sprite = (s, f, flip, x, y, hit) => g.drawImage((hit ? flip ? s.hitl : s.hit : flip ? s.fl : s.f)[f % s.f.length], Math.round(x - s.w / 2), Math.round(y - s.h));
const shadow = (x, y, w) => { g.globalAlpha = .3; g.fillStyle = '#0a0c18'; w = Math.round(w); x = Math.round(x); y = Math.round(y); g.fillRect(x - w, y - 1, w * 2, 2); g.fillRect(x - w + 2, y - 2, w * 2 - 4, 4); g.globalAlpha = 1; };
const glows = new Map(); // the hero in the four colours of the star
function glow(img, i) { let l = glows.get(img); if (!l) { l = ['#fbdc6a', '#efa9c6', '#8dcbe8', '#cde56a'].map(col => { const c = ART.mk(img.width, img.height), q = c.getContext('2d', CPU); q.drawImage(img, 0, 0); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .55; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); return c; }); glows.set(img, l); } return l[i]; }
function air() { // what drifts by in each place: leaves, snow, fireflies, dust, embers or rain
  const [kind, ...cols] = ART.LAND[st.area].air, ox = Math.round(st.x) * .9, oy = Math.round(st.y) * .9, wrap = (v, m) => ((v % m) + m) % m; if (kind === 'fly' && calm) return;
  const [vx, vy] = { fly: [0, 0], leaf: [14, 20], snow: [14, 30], dust: [38, 4], ember: [5, -22], rain: [-60, 260] }[kind];
  fx.weather.forEach((w, i) => {
    const x = Math.round(wrap(w.x - ox + (kind === 'fly' ? Math.sin(clock * w.v + w.y) * 14 : clock * vx * w.v), V.w)), y = Math.round(wrap(w.y - oy + (kind === 'fly' ? Math.cos(clock * .7 * w.v + w.x) * 10 : clock * vy * w.v), V.h)); g.fillStyle = cols[i % cols.length];
    if (kind === 'fly') { if (w.v > .9 && Math.sin(clock * 2 * w.v + w.x) > .2) g.fillRect(x, y, 1, 1); } else if (kind === 'leaf') { if (w.v > .9) g.fillRect(Math.round(x + Math.sin(clock * 2 + w.y) * 6), y, Math.sin(clock * 5 + w.x) > 0 ? 3 : 2, 1); } else if (kind === 'snow') { const z = w.v > 1.1 ? 2 : 1; g.fillRect(x, y, z, z); } else if (kind === 'dust') { if (w.v > 1) g.fillRect(x, y, w.v > 1.25 ? 3 : 2, 1); } else if (kind === 'ember') { if (w.v > .9 && Math.sin(clock * 6 + w.x) > -.6) g.fillRect(Math.round(x + Math.sin(clock * 3 + w.y) * 4), y, 1, 1); } else { g.globalAlpha = .5; g.fillRect(x, y, 1, 6); g.globalAlpha = 1; }
  });
}
function draw() {
  const shx = calm ? 0 : Math.round((Math.random() - .5) * shake), shy = calm ? 0 : Math.round((Math.random() - .5) * shake), camX = Math.round(st.x) - Math.round(V.w / 2 + V.ox) + shx, camY = Math.round(st.y) - Math.round(V.h / 2 + V.oy) + shy, X = x => x - camX, Y = y => y - camY, on = (x, y, m) => x > camX - m && x < camX + V.w + m && y > camY - m && y < camY + V.h + m;
  const c0 = Math.floor(camX / ART.CH), c1 = Math.floor((camX + V.w) / ART.CH), r0 = Math.floor(camY / ART.CH), r1 = Math.floor((camY + V.h) / ART.CH);
  for (let j = r0; j <= r1; j++) for (let i = c0; i <= c1; i++) g.drawImage(ART.chunk(st.area, i, j), i * ART.CH - camX, j * ART.CH - camY);

  // on the ground
  for (const f of st.fires) if (f.wait <= 0 && on(f.x, f.y, f.r)) { const k = Math.min(1, f.life * 3), r = f.r * k; disc(X(f.x), Y(f.y), r, '#41283a', .34); disc(X(f.x), Y(f.y), r * .82, '#a5653f', .34); disc(X(f.x), Y(f.y), r * .5, '#f2a33f', .28); const n = Math.round(4 + f.r / 5); for (let i = 0; i < n; i++) { const a = i * 2.4, q = r * .85 * Math.sqrt((i + .5) / n), s = S[(Math.floor(clock * 9) + i) % 2 ? 's_flame' : 's_flame2']; sprite(s, 0, i & 1, X(f.x) + Math.cos(a) * q, Y(f.y) + Math.sin(a) * q * .8 + 3); } }
  const rocks = []; if (st.brier && (st.guns.thorn || st.guns.wild)) { const n = Math.round(st.brier / 2.6), x = X(st.x), y = Y(st.y) + 2, w = st.guns.wild || st.guns.thorn > LAST; disc(x, y, st.brier, '#4c8544', .13); for (let i = 0; i < n; i++) { const a = i / n * TAU + clock * .35, r = st.brier + Math.sin(i * 2.4 + clock * 3) * 1.6, u = Math.round(x + Math.cos(a) * r), v = Math.round(y + Math.sin(a) * r); g.fillStyle = i % 2 ? '#86ba4c' : '#4c8544'; g.fillRect(u - 1, v - 1, 3, 3); g.fillStyle = w && i % 4 === 0 ? '#e0603a' : '#cde56a'; g.fillRect(Math.round(u + Math.cos(a) * 2), Math.round(v + Math.sin(a) * 2), i % 4 ? 1 : 2, i % 4 ? 1 : 2); } }
  for (const z of st.zones) {
    const x = X(z.x), y = Y(z.y), warm = z.wait > 0, k = warm ? 1 - Math.min(1, z.wait / 1) : 1, blink = warm && z.wait < .25 && Math.floor(clock * 24) & 1;
    if (z.mud) { disc(x, y, z.r, '#2a1d18', warm ? .18 : .5 * Math.min(1, z.life)); if (!warm) { disc(x - 3, y - 2, z.r * .72, '#5c4030', .5 * Math.min(1, z.life)); for (let i = 0; i < 3; i++) { const a = z.x + i * 2.1, q = z.r * .5, v = (clock * .7 + i * .37) % 1; ring(x + Math.cos(a) * q, y + Math.sin(a) * q * .8, 1 + v * 4, '#93795a', 1, .7 * (1 - v)); } } continue; }
    if (z.kind === 'web') { ring(x, y, z.r, '#def3f4', 1, warm ? .4 : .85); if (!warm) { disc(x, y, z.r, '#def3f4', .16); for (let i = 0; i < 4; i++) beam(x - Math.cos(i * TAU / 8) * z.r, y - Math.sin(i * TAU / 8) * z.r, i * TAU / 8, z.r * 2, 1, '#def3f4', .6); ring(x, y, z.r * .6, '#def3f4', 1, .6); } continue; }
    if (z.kind === 'spore') { if (!warm) { disc(x, y, z.r + Math.sin(clock * 6) * 1.5, '#cde56a', .3 * Math.min(1, z.life * 2)); ring(x, y, z.r, '#86ba4c', 1, .8 * Math.min(1, z.life * 2)); } continue; }
    if (!warm) continue;
    if (z.len) { beam(x, y, z.a, z.len, z.w, '#ff3b5c', blink ? .8 : .34); beam(x, y, z.a, z.len * k, z.w * (z.kind === 'line' ? 1 : k), '#f6eedb', .25); }
    else { if (z.by === 'sky') rocks.push([x, y, z.wait]); disc(x, y, z.r, '#ff3b5c', blink ? .75 : .3); disc(x, y, z.r * k, '#ff3b5c', .3); ring(x, y, z.r, '#ffe3e6', 1, .95); }
  }
  for (const q of st.gems) if (on(q.x, q.y, 6)) sprite(S[q.v < 3 ? 'gem1' : q.v < 10 ? 'gem2' : 'gem3'], 0, 0, X(q.x), Y(q.y) + 3 + (q.go ? 0 : Math.round(Math.sin(clock * 4 + q.x) * .7)));
  for (const o of st.items) if (o.k !== 'pot' && o.k !== 'chest' && on(o.x, o.y, 10)) { const coin = o.k === 'coin', hop = coin ? 0 : Math.round(Math.abs(Math.sin(clock * 3.4 + o.x)) * 3); if (!coin) { shadow(X(o.x), Y(o.y) + 6, 6); ring(X(o.x), Y(o.y), 12 + Math.sin(clock * 5) * 1.5, o.k === 'star' ? ['#fbdc6a', '#efa9c6', '#8dcbe8'][Math.floor(clock * 8) % 3] : '#fbdc6a', 1, .8); } if (o.k === 'star') for (let i = 0; i < 4; i++) { const a = clock * 2.2 + i * TAU / 4, r = 10 + Math.sin(clock * 7 + i * 2) * 4; g.fillStyle = i & 1 ? '#ffffff' : '#fbdc6a'; g.fillRect(Math.round(X(o.x) + Math.cos(a) * r), Math.round(Y(o.y) + Math.sin(a) * r * .8), 2, 2); } sprite(S[o.k], o.k === 'star' ? Math.floor(clock * 9) : 0, 0, X(o.x), Y(o.y) + (coin ? 4 : 5) - hop); }

  const body = (x, y) => { if (!(st.inv > 0 && st.dash <= 0 && !st.over && Math.floor(clock * 18) & 1)) sprite(S['h_' + st.hero], st.moving ? Math.floor(st.move * 9) % 4 : 0, st.fx < 0, x, y, red > .8); };
  const bar = (x, y) => { const w = 18, a = Math.round(x - w / 2), b = Math.round(y + 3); g.fillStyle = ART.INK; g.fillRect(a - 1, b - 1, w + 2, 5); g.fillStyle = '#6c1f3a'; g.fillRect(a, b, w, 2); g.fillStyle = st.hp < st.max * .3 ? '#ff7a5a' : '#86ba4c'; g.fillRect(a, b, Math.ceil(w * st.hp / st.max), 2); g.fillStyle = st.dashCd > 0 ? '#525770' : '#8dcbe8'; g.fillRect(a, b + 2, Math.round(w * (1 - Math.max(0, st.dashCd) / 2.4)), 1); if (st.star > 0) { g.fillStyle = ART.INK; g.fillRect(a - 1, b + 4, w + 2, 4); g.fillStyle = '#fbdc6a'; g.fillRect(a, b + 5, Math.ceil(w * st.star / 7), 2); } };

  // standing up, back to front
  const list = [];
  for (let j = Math.floor(camY / SIM.CELL) - 1; j <= Math.floor((camY + V.h + 44) / SIM.CELL); j++) for (let i = Math.floor((camX - 20) / SIM.CELL); i <= Math.floor((camX + V.w + 20) / SIM.CELL); i++) { const p = SIM.prop(st, (i + .5) * SIM.CELL, (j + .5) * SIM.CELL); if (p) list.push([p.y + 3, 0, p]); }
  for (const o of st.items) if (o.k === 'pot' || o.k === 'chest') list.push([o.y + 4, 1, o]);
  for (const e of st.foes) if (on(e.x, e.y, 40)) list.push([e.y + (e.z ? 60 : 0), 2, e]);
  for (const o of st.towers) if (on(o.x, o.y, 20)) list.push([o.y, 4, o]);
  if (!st.over || mode === 'play') list.push([st.y, 3]);
  list.sort((a, b) => a[0] - b[0]);
  for (const t of fx.trail) { g.globalAlpha = t.t * 2.4; sprite(S['h_' + st.hero], 1, t.f, X(t.x), Y(t.y) + 7, 1); g.globalAlpha = 1; }
  for (const [, kind, o] of list) {
    if (kind === 0) { const s = S[o.kind]; shadow(X(o.x), Y(o.y) + 3, s.w * (s.h > 30 ? .26 : .42)); if (st.y < o.y && st.y > o.y - s.h + 2 && Math.abs(st.x - o.x) < s.w / 2 + 4) g.globalAlpha = .4; sprite(s, 0, 0, X(o.x), Y(o.y) + 4); g.globalAlpha = 1; }
    else if (kind === 1) { shadow(X(o.x), Y(o.y) + 4, 7); sprite(S[o.k], 0, 0, X(o.x), Y(o.y) + 5 - (o.k === 'chest' ? Math.round(Math.abs(Math.sin(clock * 4)) * 2) : 0)); }
    else if (kind === 4) { if (o.t < 1 && Math.floor(clock * 12) & 1) continue; const x = X(o.x), y = Y(o.y) + 5; shadow(x, y, 6); sprite(S[o.ice ? 'ftower' : 'tower'], 0, 0, x, y); put(ART.spin('s_barrel', o.a, o.evo ? 1.7 : 1.3), x + Math.cos(o.a) * 3, y - 8 + Math.sin(o.a) * 2); }
    else if (kind === 2) {
      const e = o, big = e.boss, s = S[(big ? 'b_' : e.elite ? 'e_' : e.big ? 'l_' : 'm_') + e.k + (e.k === 'zombie' && !e.elite && !e.big ? ['', '1', '2'][e.id % 3] : '')], foot = e.y + (big ? e.r : e.elite || e.big ? 11 : 7), fly = KIND[e.k]?.fly, up = (e.z || 0) + (fly && !big ? 3 + Math.sin(e.t * 6) * 1.5 : 0), f = big ? (e.mode === 'wind' || e.mode === 'fire' || e.mode === 'air' ? 2 : Math.floor(e.t * (e.mode === 'rush' ? 12 : 4)) % 2) : Math.floor(e.t * (3 + e.v * .11)) % 2;
      if (e.gone > 0) { g.globalAlpha = .25; } else shadow(X(e.x), Y(foot), big ? e.r * 1.05 : e.elite || e.big ? 10 : e.r * .95);
      if (e.k === 'ghost') g.globalAlpha = .82;
      const tremble = (big && e.mode === 'wind') || (e.k === 'pumpkin' && e.m > 0) || (KIND[e.k]?.ai === 'lunge' && e.m > .55) ? Math.round(Math.sin(clock * 60)) : 0;
      sprite(s, f, e.fx < 0, X(e.x) + tremble, Y(foot) - up, e.hit > 0 || (e.k === 'pumpkin' && e.m > 0 && Math.floor(clock * 14) & 1)); g.globalAlpha = 1;
      if (e.stun > 0) for (let i = 0; i < 2; i++) { g.fillStyle = C.i; g.fillRect(Math.round(X(e.x) + Math.cos(clock * 9 + i * 3.14) * 6), Math.round(Y(foot) - s.h - 1 + Math.sin(clock * 9 + i * 3.14) * 2), 2, 2); }
      if (e.elite) { const w = 22, x = Math.round(X(e.x) - w / 2), y = Math.round(Y(foot) + 3); g.fillStyle = ART.INK; g.fillRect(x - 1, y - 1, w + 2, 4); g.fillStyle = C.l; g.fillRect(x, y, Math.ceil(w * e.hp / e.max), 2); }
    } else {
      const x = X(st.x), y = Y(st.y) + 7, star = st.star > 0 && (st.star > 1.6 || Math.floor(clock * 12) & 1); shadow(x, y, 6); if (star) { disc(x, y - 9, 15 + Math.sin(clock * 16) * 2, '#fbdc6a', .3); for (let i = 0; i < 6; i++) { const a = clock * 5 + i * TAU / 6, r = 14 + Math.sin(clock * 11 + i) * 3; g.fillStyle = ['#fbdc6a', '#ffffff', '#efa9c6'][i % 3]; g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y - 9 + Math.sin(a) * r * .8), 2, 2); } }
      body(x, y); if (star) { const h = S['h_' + st.hero]; g.drawImage(glow((st.fx < 0 ? h.fl : h.f)[st.moving ? Math.floor(st.move * 9) % 4 : 0], Math.floor(clock * 14) % 4), Math.round(x - h.w / 2), Math.round(y - h.h)); }
      if (!st.demo) bar(x, y);
    }
  }

  // in the air
  if (!st.over && !st.demo) { // buried under a crowd the hero shows through it: nobody should lose sight of themselves
    let n = 0; for (const e of st.foes) if (!(e.gone > 0) && e.y > st.y && e.y < st.y + 26 && Math.abs(e.x - st.x) < (e.elite || e.big || e.boss ? 18 : 12)) n++;
    if (n > 1) { const x = X(st.x), y = Y(st.y) + 7; disc(x, y - 8, 11, '#fff6e0', .3); g.globalAlpha = .88; sprite(S['h_' + st.hero], st.moving ? Math.floor(st.move * 9) % 4 : 0, st.fx < 0, x, y, red > .8); g.globalAlpha = 1; }
  }
  const px0 = X(st.x), py0 = Y(st.y);
  if (st.ham?.on) for (let j = 0; j < st.ham.n; j++) { const a = st.ham.a + j / st.ham.n * TAU; put(ART.spin('s_hammer', a + 1.57 + clock * 7, st.guns.hammer > LAST ? 1.6 : 1.15), px0 + Math.cos(a) * st.ham.r, py0 - 3 + Math.sin(a) * st.ham.r); }
  if (st.guns.moon && st.moon) { const m = st.moon; for (let j = 0; j < m.n; j++) { const a = m.a + j / m.n * TAU; put(ART.spin('s_hammer', a + 1.57 + clock * 7, 1.6), px0 + Math.cos(a) * m.r, py0 - 3 + Math.sin(a) * m.r); } g.globalAlpha = .8; for (let j = 0; j < m.m; j++) { const a = -m.a * .72 + j / m.m * TAU; put(ART.spin('sickle' + m.big, -clock * 12), px0 + Math.cos(a) * m.far, py0 - 3 + Math.sin(a) * m.far); } g.globalAlpha = 1; }
  for (const s of st.shots) {
    if (!on(s.x, s.y, 20)) continue; const x = X(s.x), y = Y(s.y), a = Math.atan2(s.vy, s.vx);
    if (s.k === 'cat') { sprite(S[s.evo ? 's_wcat' : 's_cat'], Math.floor(clock * 9 + s.a * 3), s.vx < 0, x, y + 4); continue; } if (s.k === 'dice') { put(ART.spin(s.evo ? 's_gdice' : 's_dice', clock * 11 + s.a, s.evo ? 1.4 : 1.15), x, y); continue; } if (s.k === 'shell') { put(ART.spin(s.ice ? 's_ishell' : 's_shell', a, s.evo ? 1.5 : 1.2), x, y); continue; }
    if (s.k === 'bees') sprite(s.src ? S.s_fbee : S.s_bee, 0, s.vx < 0, x, y + 3 + (Math.floor(clock * 20 + s.a * 9) & 1)); else if (s.k === 'sickle') { if (s.evo && st.shots.length > 9) g.globalAlpha = .34; put(ART.spin('sickle' + Math.round(s.r), clock * 14 + s.a), x, y); g.globalAlpha = 1; } else if (s.k === 'bones') put(ART.spin(s.src ? 's_gskull' : s.evo ? 's_skull' : 's_bones', clock * 12 + s.a), x, y); else put(ART.spin(s.src ? 's_tbolt' : s.evo ? 's_ballista' : 's_crossbow', a), x, y);
  }
  for (const b of st.bolts) if (on(b.x, b.y, 8)) { const x = X(b.x), y = Y(b.y); disc(x, y, 5, '#6c1f3a', .55); put(ART.spin('s_' + b.kind, b.kind === 'arrow' || b.kind === 'plume' ? Math.atan2(b.vy, b.vx) : clock * 5), x, y); }
  for (const m of fx.marks) {
    const k = 1 - m.t / m.T, x = X(m.x), y = Y(m.y);
    if (m.kind === 'swing') { const r = m.r * (.8 + k * .2); if (m.evo) { arc(px0, py0, r, m.a + k * 5, 2.4, m.duo ? 16 : 13, m.duo ? '#fbdc6a' : '#cfba92', true); } else arc(px0, py0, r, m.a + (k - .5) * .9, 1.15, Math.round(12 - k * 6), '#bcc4d0', true); }
    else if (m.kind === 'thrust') { const r = m.r * Math.min(1, .45 + k * 1.1), c = Math.cos(m.a), z = Math.sin(m.a), al = k > .6 ? (1 - k) * 2.2 : 1; beam(px0 + c * 6, py0 - 3 + z * 6, m.a, r * .72, 2, '#a5653f', al); beam(px0 + c * r * .7, py0 - 3 + z * r * .7, m.a, r * .3, m.evo ? 5 : 4, m.duo ? '#fbdc6a' : m.evo ? '#efa9c6' : '#bcc4d0', al); beam(px0 + c * r * .8, py0 - 3 + z * r * .8, m.a, r * .22, 2, '#ffffff', al); }
    else if (m.kind === 'frost') { const r = m.r * Math.min(1, .55 + k * .9); disc(x, y, r, '#8dcbe8', .34 * (1 - k)); ring(x, y, r, '#def3f4', 2, 1 - k); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + m.x, q = r * (.35 + k * .5); g.globalAlpha = 1 - k; g.fillStyle = i & 1 ? '#ffffff' : '#8dcbe8'; g.fillRect(Math.round(x + Math.cos(a) * q) - 1, Math.round(y + Math.sin(a) * q) - 1, 3, 3); g.globalAlpha = 1; } }
    else if (m.kind === 'honk') for (let i = 0; i < 3; i++) { const r = m.r * Math.min(1, k * 1.15 - i * .14); if (r > 8) m.evo ? ring(px0, py0 - 4, r, i ? '#f2a33f' : '#fbdc6a', 2) : arc(px0, py0 - 4, r, m.a, .6, 2, i ? '#f2a33f' : '#fbdc6a'); }
    else if (m.kind === 'doom') { const r = m.r * Math.sqrt(k); disc(x, y, r, '#fbdc6a', .2 * (1 - k)); ring(x, y, r, '#fbdc6a', 3, 1 - k * .7); ring(x, y, r * .8, '#e0603a', 2, .8 - k * .7); ring(x, y, r * .6, '#ffffff', 1, .6 - k * .5); }
    else if (m.kind === 'bell') { ring(px0, py0, m.r * Math.sqrt(k), '#fbdc6a', 2, 1 - k * .6); ring(px0, py0, m.r * Math.sqrt(k) * .86, '#f6eedb', 1, .6 - k * .5); }
    else if (m.kind === 'zap') { if (k < .75) { let u = x + m.j[0] * 30; const top = Math.min(y, Math.max(-4, y - 150)); for (let i = 0; i < 8; i++) { const v = i === 7 ? x : x + m.j[i + 1] * 22, ya = top + (y - top) * i / 8, yb = top + (y - top) * (i + 1) / 8; for (let q = 0; q <= 8; q++) { g.fillStyle = q & 1 ? '#fbdc6a' : '#ffffff'; g.fillRect(Math.round(u + (v - u) * q / 8) - 1, Math.round(ya + (yb - ya) * q / 8), 2, Math.ceil((y - top) / 64) + 1); } u = v; } } ring(x, y, m.r * (.5 + k * .5), '#ffffff', 2, 1 - k); }
    else if (m.kind === 'throw') { const u = X(m.x0) + (x - X(m.x0)) * k, v = Y(m.y0) + (y - Y(m.y0)) * k - Math.sin(k * Math.PI) * 26; put(ART.spin(m.s || 's_bottle', clock * 16), u, v); }
    else if (m.kind === 'boom') { disc(x, y, m.r * (.6 + k * .4), k < .4 ? '#ffffff' : '#fbdc6a', (1 - k) * .85); ring(x, y, m.r * (.7 + k * .35), '#e0603a', 2, 1 - k); }
    else if (m.kind === 'beam') beam(x, y, m.a, m.len, (m.z === 'root' ? 15 : 13) * (1 - k * .8), m.z === 'root' ? '#8d745a' : '#ffffff', 1 - k * .3);
    else if (m.kind === 'pop') { disc(x, y, m.r * (1 - k * .4), '#ffffff', .8 - k * .8); ring(x, y, m.r * (.8 + k * .8), '#f6eedb', 1, 1 - k); }
    else if (m.kind === 'up') { ring(px0, py0, 10 + k * 34, '#fbdc6a', 2, 1 - k); ring(px0, py0, 4 + k * 24, '#ffffff', 1, 1 - k); }
  }
  for (const b of fx.bits) { g.fillStyle = b.c; g.fillRect(Math.round(X(b.x)), Math.round(Y(b.y)), b.s, b.s); }
  if (!st.over && !st.demo) { // the same goes for the hero's own weapons: late in a run they lie over each other and hide everything in the middle
    const near = (x, y, r) => Math.hypot(x - st.x, y - st.y) < r + 9; if (st.shots.some(s => near(s.x, s.y, s.r || 6)) || fx.marks.some(m => m.kind === 'beam' || m.r && m.x !== undefined && near(m.x, m.y, m.r)) || fx.marks.length > 2) { const x = X(st.x), y = Y(st.y) + 7; body(x, y); bar(x, y); }
  }
  for (const [x, y, w] of rocks) { const h = Math.max(0, w) * 150, s = S.stone; if (h < 170) sprite(s, 0, 0, x + h * .22, y - h + 5); }
  air(); if (hz('wind') && !st.demo && st.wind !== undefined) { const c = Math.cos(st.wind), z = Math.sin(st.wind); fx.weather.forEach((w, i) => { if (i % 2) return; const q = clock * 190 * w.v, u = ((w.x + c * q - st.x) % V.w + V.w) % V.w, v = ((w.y + z * q - st.y) % V.h + V.h) % V.h; beam(u, v, st.wind, 10 + w.v * 12, 1, '#f6eedb', .3); }); }
  if (!V.dark || V.darkFor !== st.area) shade(); g.drawImage(V.dark, 0, 0);
  for (const n of fx.nums) { const c = ART.number(n.n, n.c); g.globalAlpha = Math.min(1, n.t * 5); g.drawImage(c, Math.round(X(n.x) - c.width / 2), Math.round(Y(n.y))); g.globalAlpha = 1; }
  if (mode !== 'camp') for (const o of [...st.items.filter(o => o.k === 'chest' || o.k === 'star' || o.k === 'magnet' || (o.k === 'food' && st.hp < st.max * .6)), ...st.foes.filter(e => e.boss)]) { // where the good things and the bad things are
    const x = X(o.x), y = Y(o.y); if (x > 6 && x < V.w - 6 && y > 16 && y < V.h - 6) continue; const a = Math.atan2(o.y - st.y, o.x - st.x), k = Math.min((V.w / 2 - 14) / Math.abs(Math.cos(a) || 1e-6), (V.h / 2 - 24) / Math.abs(Math.sin(a) || 1e-6)), u = Math.round(V.w / 2 + Math.cos(a) * k), v = Math.round(V.h / 2 + Math.sin(a) * k + 4);
    if (S[o.k]) sprite(S[o.k], 0, 0, u, v + 6); else { disc(u, v, 7, ART.INK); disc(u, v, 6, '#e0603a'); g.fillStyle = '#fff'; g.fillRect(u - 1, v - 4, 2, 5); g.fillRect(u - 1, v + 2, 2, 2); } g.fillStyle = C.i; g.fillRect(Math.round(u + Math.cos(a) * 10) - 1, Math.round(v + Math.sin(a) * 10) - 1, 3, 3);
  }
  if (red > 0) { g.globalAlpha = red * .28; g.fillStyle = '#b0303f'; g.fillRect(0, 0, V.w, V.h); } if (white > 0) { g.globalAlpha = white * .5; g.fillStyle = '#fff6e0'; g.fillRect(0, 0, V.w, V.h); } g.globalAlpha = 1;
  out.drawImage(lo, 0, 0);
}

// ---------- on-screen numbers ----------
let shown = '';
function kit() { // weapons on the first row, items on the second
  const key = JSON.stringify([st.guns, st.pas]) + V.kit; if (key === shown) return; shown = key; const cell = (k, lv) => k ? `<span class="${DUOS[k] ? 'duo' : WEAPONS[k] && lv > LAST ? 'evo' : ''}">${px(pic(k, lv), V.kit * .85)}<em>${WEAPONS[k] && lv > LAST || DUOS[k] ? '' : lv}</em></span>` : '<span></span>';
  const a = Object.entries(st.guns), b = Object.entries(st.pas); $('#kit').innerHTML = [0, 1, 2, 3].map(i => cell(a[i]?.[0], a[i]?.[1])).join('') + [0, 1, 2, 3].map(i => cell(b[i]?.[0], b[i]?.[1])).join('');
}
const set = (sel, html) => { const e = $(sel); if (e.dataset.v !== html) { e.dataset.v = html; e.innerHTML = html; } };
function hud() {
  $('#xp i').style.transform = `scaleX(${Math.min(1, st.xp / st.need)})`; set('#xp b', T('level', { n: st.lv })); set('#clock', st.endless ? time(st.t) : `<small>${mapNo(st.from * MAPS + st.map)}</small>${time(Math.max(0, Math.ceil(LEN - st.t)))}`); $('#clock').classList.toggle('late', !st.endless && st.t > LEN - 10); set('#purse', px('coin', V.kit) + Math.floor(st.coins)); set('#kills', px('s_skull', V.kit * .8) + st.kills); kit();
  const B = st.foes.filter(e => e.boss && e.hp > 0).slice(0, 2), box = $('#boss'); box.hidden = !B.length; box.classList.toggle('two', B.length > 1);
  if (B.length) { [...box.children].forEach((d, i) => { const e = B[i]; d.hidden = !e; if (!e) return; const n = d.firstElementChild, v = TX.bosses[e.k]; if (n.textContent !== v) n.textContent = v; d.querySelector('i').style.transform = `scaleX(${Math.max(0, e.hp / e.max)})`; }); const late = B.filter(e => e.last); if (!st.endless && st.t >= LEN && late.length && !st.late) { st.late = true; say(T('overtime', { n: late.map(e => TX.bosses[e.k]).join(' + ') }), 4, true); } }
  $('#dash i').style.transform = `scaleY(${Math.max(0, st.dashCd) / 2.4})`; if (!$('#tag').hidden) hang();
}
const drawSound = () => { for (const [c, k, on, off] of [['.sound', 'mute', 'loud', 'quiet'], ['.tune', 'still', 'note', 'rest']]) for (const b of document.querySelectorAll(c)) { b.innerHTML = SVG[save[k] ? off : on]; b.classList.toggle('dim', save[k]); b.setAttribute('aria-label', T(k === 'mute' ? 'effects' : 'music')); b.setAttribute('aria-pressed', !save[k]); } };

// ---------- pages ----------
function show(id) { document.body.dataset.page = id || 'play'; if (id) { $('#say').classList.remove('on'); sayFor = 0; $('#tag').hidden = true; } for (const k of ['camp', 'level', 'ad', 'boost', 'rise', 'chest', 'rest', 'end']) $('#' + k).hidden = k !== id; $('#title').hidden = id !== 'camp'; $('#hud').hidden = id === 'camp' || id === 'end'; openAt = performance.now(); if (id === 'level' || id === 'chest') pin(); hot = -1; hand.on = false; hand.id = null; $('#stick').hidden = true; }
function camp() {
  mode = 'camp'; playing(false); st = demo(); fx.nums = []; fx.marks = []; fx.bits = []; fx.trail = []; red = white = shake = slow = 0; V.dark = null; show('camp'); page();
  const r = $('#camp').getBoundingClientRect(), u = V.s / V.d; if (V.tall) { V.ox = 0; V.oy = ((r.top + V.H * .13) / 2 - V.H / 2) / u + 8; } else { V.ox = (r.left / 2 - V.W / 2) / u; V.oy = V.h * .16; } V.dark = null;
}
const forSale = () => window.SHOPX?.goods.find(q => q.id === 'star'), seen = k => !HEROES[k].star || save.own.includes(k) || !!forSale(); // the hero of the shop: only the Android app has one
const BAD = /^-/, tick2 = (n, max) => Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
function trim() { const names = [...document.querySelectorAll('#grid small')], w = names.map(e => e.offsetWidth), room = $('#grid button').clientWidth - 4; names.forEach((e, i) => { if (w[i] > room && room > 0) e.style.fontSize = (Math.max(.5, room / w[i]) * parseFloat(getComputedStyle(e).fontSize)).toFixed(1) + 'px'; }); } // long hero names shrink to fit their button
function page() {
  set('#bank', px('coin', 3) + save.coins); for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', b.dataset.tab === tab);
  $('#heroes').classList.toggle('off', tab !== 'heroes'); for (const k of ['shop', 'guide', 'where', 'goals']) $('#' + k).hidden = tab !== k; today(); $('#flag').classList.toggle('due', owed()); const H = HEROES[look], X = TX.heroes[look], own = save.own.includes(look), W = TX.guns[H.gun], big = V.tall ? (V.H < 700 ? 1.8 : V.W < 500 || V.H < 1000 ? 2.4 : 3.5) : V.H < 430 ? 1.8 : V.H < 560 ? 2.5 : V.H < 660 ? 3 : Math.min(5, V.H / 180);
  $('#grid').innerHTML = Object.entries(HEROES).filter(([k]) => seen(k)).map(([k, h]) => `<button data-hero="${k}" aria-pressed="${k === look}" class="${save.own.includes(k) ? '' : 'away'}${h.star ? ' star' : ''}" aria-label="${TX.heroes[k].name}">${px('h_' + k, big)}<small>${save.own.includes(k) ? TX.heroes[k].name.replace(/・|[ァ-ー](?=[ぁ-ん])/, '$&<wbr>') : h.star ? px('star', 1.6) : px('coin', 1.2) + (h.cost < 1000 ? h.cost : h.cost / 1000 + 'k')}</small></button>`).join('');
  $('#who').innerHTML = `<div><b>${X.name}</b> <em>${X.job}</em>${stars(look) ? ` <span class="rank">${px('star', 1)}${stars(look)}</span>` : ''}</div><p class="q">${X.say}</p><ul>${X.tags.map(t => `<li class="${BAD.test(t) ? 'bad' : ''}">${t.replace(BAD, '')}</li>`).join('')}</ul><div class="stats">${[['health', H.hp / 32], ['speed', 3 + (H.plus.speed || 0) * 9], ['damage', 3 + (H.plus.might || 0) * 8]].map(([n, v]) => `<span>${T(n)}</span><span class="dots">${tick2(Math.round(v), 5)}</span>`).join('')}</div><div id="gun">${px(H.gun, 2)}<span><b>${W.name}</b><br>${W.say}</span></div>`;
  $('#shop').innerHTML = Object.entries(PERKS).map(([k, p]) => { const lv = save.perks[k], full = lv >= p.max, c = SIM.price(k, lv); return `<button data-perk="${k}" ${full || save.coins < c ? 'disabled' : ''}>${px(k, 2)}<span class="txt"><b>${TX.perks[k].name}</b><small>${TX.perks[k].say}</small><span class="dots">${tick2(lv, p.max)}</span></span><span class="cost">${full ? T('full') : px('coin', 2) + c}</span></button>`; }).join('') + `<div class="train"><h3>${T('train')}</h3><p>${T('trainSay')}</p></div>` + arms().map(k => { const lv = save.train[k] || 0, full = lv >= SIM.TRAIN, c = SIM.forge(lv); return `<button data-train="${k}" ${full || save.coins < c ? 'disabled' : ''}>${px(k, 2)}<span class="txt"><b>${TX.guns[k].name}</b><small>+${lv * 2}%${full ? '' : ` → +${lv * 2 + 2}%`}</small><span class="dots">${tick2(lv, SIM.TRAIN)}</span></span><span class="cost">${full ? T('full') : px('coin', 2) + c}</span></button>`; }).join('');
  if (tab === 'guide') $('#guide').innerHTML = book(); if (tab === 'where') where(); if (tab === 'goals') goals();
  const s = spot(); $('#place').innerHTML = `<b>${s.mode === 'endless' ? T('endless') : mapNo(save.at[s.diff])} <span>${TX.areas[s.area]}</span></b><small><i class="${s.diff}">${TX.diffs[s.diff]}</i> ${s.mode === 'endless' ? (save.long[s.diff] ? T('best', { t: time(save.long[s.diff]) }) : T('none')) : save.at[s.diff] < save.prog[s.diff] ? T('cleared') : what(s.area, s.map)}</small><em>${T('change')}</em>`; $('#place').setAttribute('aria-expanded', tab === 'where');
  gears(); const p = $('#play'); p.disabled = !own && !H.star && save.coins < H.cost; p.textContent = own ? T('play') : H.star ? T('buy', { n: X.name }) + ' · ' + (forSale()?.price || '') : save.coins >= H.cost ? T('buy', { n: X.name }) : T('short', { n: H.cost - save.coins }); p.classList.toggle('long', !own); $('#go').classList.toggle('buying', !own);
  if (tab === 'heroes') trim();
}
let pack = false; // the fourth card, chosen for the next run only and paid when that run starts
const fareNow = () => { const s = spot(); return SIM.fare('slot', s.area * MAPS + s.map); };
function gears() { const c = fareNow(); if (save.coins < c) pack = false; for (const b of document.querySelectorAll('.gear')) { b.disabled = save.coins < c; b.setAttribute('aria-pressed', pack); b.title = T('slotSay'); b.innerHTML = `${px('slot', 2)}<span><b>${T('slot')}</b><small>${pack ? SVG.done + T('slotOn') : px('coin', 1.6) + c}</small></span>`; } $('#tip').textContent = T('slot') + (/zh|ja/.test(TX.code) ? ':' : ': ') + T('slotSay'); $('#tip').hidden = !pack || tab !== 'heroes'; }
function start(hero) { let gear = {}; if (pack && save.coins >= fareNow()) { save.coins -= fareNow(); gear = { slot: 1 }; } pack = false; save.runs++; persist(); begin(fresh(hero, { ...spot(), gear })); }
function where() { // which way to play, how hard, and where
  const d = save.diff, endless = save.mode === 'endless', open = endless ? view <= reach() : view * MAPS <= save.prog[d], A = AREAS[view];
  $('#ways').innerHTML = [['map', 'byMap'], ['endless', 'endless']].map(([k, t]) => `<button data-way="${k}" aria-pressed="${save.mode === k}">${T(t)}</button>`).join('');
  $('#hard').innerHTML = Object.keys(DIFFS).map(k => `<button data-diff="${k}" class="${k}" aria-pressed="${d === k}">${TX.diffs[k]}<small>${px('coin', 1.4)}x${DIFFS[k].coin}</small></button>`).join('');
  $('#less').disabled = view === 0; $('#more').disabled = view === AREAS.length - 1; $('#area b').textContent = `${view + 1}. ${TX.areas[view]}`; $('#area').classList.toggle('shut', !open);
  $('#maps').innerHTML = endless ? '' : Array.from({ length: MAPS }, (_, i) => { const m = view * MAPS + i, shut = m > save.prog[d]; return `<button data-map="${m}" ${shut ? 'disabled' : ''} aria-pressed="${m === save.at[d]}" aria-label="${mapNo(m)} ${what(view, i)}"><b>${mapNo(m)}</b><span>${shut ? SVG.lock : m < save.prog[d] ? SVG.done : i === MAPS - 1 ? px('s_skull', 1.6) : ''}</span></button>`; }).join('');
  const on = Math.floor(save.at[d] / MAPS) === view ? save.at[d] % MAPS : -1; const stop = TX.code === 'zh' || TX.code === 'ja' ? '。' : '. '; $('#info').textContent = !open ? T('locked') : endless ? T('noEnd') : (on >= 0 ? what(view, on) + stop : '') + (A.haz ? TX.haz[A.haz].name + stop : '') + T('survive');
  const c = $('#area canvas'), r = $('#area').getBoundingClientRect(), k = Math.max(1, Math.round(V.kit)), w = c.width = Math.max(60, Math.ceil(r.width / k)), h = c.height = Math.max(20, Math.ceil(r.height / k)), q = c.getContext('2d', CPU); c.style.width = w * k + 'px'; c.style.height = h * k + 'px';
  for (let i = 0; i * ART.CH < w; i++) for (let j = 0; j * ART.CH < h; j++) q.drawImage(ART.chunk(view, i, j), i * ART.CH, j * ART.CH);
  const at = (n, x, y, f = 0, flip) => { const o = S[n]; if (o) q.drawImage((flip ? o.fl : o.f)[f], Math.round(x - o.w / 2), Math.round(y - o.h)); }, low = h - 4, props = [...new Set(A.props.map(p => p[0]))];
  props.slice(0, 4).forEach((p, i) => at(p, w * [.06, .94, .3, .72][i], Math.min(low, h * .62 + (i & 1) * 4))); at('b_' + A.mid, w * .27, low); at('b_' + A.last, w * .73, low, 2, true); [...A.who.slice(0, 3), A.gun[0]].forEach((m, i) => at('m_' + m, w * (.4 + i * .068), low - (i & 1) * 5));
}
const what = (a, m) => TX.trouble[m === MAPS - 1 && a % 5 === 4 ? 2 : m]; // every fifth place ends with two bosses at once
const card2 = (img, name, text, cls = '') => `<div class="row2 ${cls}">${img}<span><b>${name}</b><br>${text}</span></div>`;
function book() { // what joins with what; the result stays ??? until the player has made it once
  const done = t => save.made.filter(k => t[k]).length, sum = (a, b, c, ok, say) => `<div class="${ok ? 'ok' : ''}"><span class="sum"><i>${a}</i><em>+</em><i>${b}</i><em>=</em><i class="${ok ? 'got' : 'no'}">${ok ? c : '<b>???</b>'}</i></span>${ok ? `<small>${say}</small>` : ''}</div>`;
  const half = k => save.made.includes(k) ? px('evo_' + k, 2) + TX.guns[k].evo : px(k, 2) + `<span>${TX.guns[k].name} <u>${T('tier', { n: 1 })}</u></span>`;
  return `<button class="plain" data-teach="1">${T('howTo')}</button><h3>${T('gEvo')} <small>${T('gDone', { n: done(WEAPONS), m: Object.keys(WEAPONS).length })}</small></h3><p>${T('gEvoSay')}</p><div class="mix">` + Object.entries(WEAPONS).map(([k, w]) => sum(px(k, 2) + TX.guns[k].name, px(w.pair, 2) + TX.items[w.pair].name, px('evo_' + k, 2) + TX.guns[k].evo, save.made.includes(k), TX.guns[k].evoSay)).join('')
    + `</div><h3>${T('gDuo')} <small>${T('gDone', { n: done(DUOS), m: Object.keys(DUOS).length })}</small></h3><p>${T('gDuoSay')}</p><div class="mix">` + Object.entries(DUOS).map(([k, d]) => sum(half(d.of[0]), half(d.of[1]), px('duo_' + k, 2) + TX.duos[k].name, save.made.includes(k), TX.duos[k].say)).join('')
    + `</div><h3>${T('gItems')}</h3><div class="mix">` + ['gem2', 'coin', 'food', 'magnet', 'star', 'bomb', 'pot', 'chest'].map((k, i) => card2(px(k === 'magnet' ? 'it_magnet' : k === 'pot' ? 'it_pot' : k, 2), ...TX.ground[i])).join('') + card2(px('slot', 2), T('slot'), T('slotSay')) + '</div>';
}
const paying = n => px('coin', 1.6) + n;
function aim(text, have, need, pay, claim, done) { const ok = have >= need && !done; return `<div class="aim ${done ? 'done' : ok ? 'ok' : ''}"><span><b>${text}</b><span class="line"><i style="width:${Math.min(100, have / need * 100)}%"></i><em>${Math.min(have, need)}/${need}</em></span></span>${done ? SVG.done : `<button class="plain" data-claim="${claim}" ${ok ? '' : 'disabled'}>${ok ? T('claim') + ' ' : ''}${paying(pay)}</button>`}</div>`; }
const NAMES = { kill: 'aKill', win: 'aWin', boss: 'aBoss', coin: 'aCoin', evo: 'aEvo', lv: 'aLv', made: 'cMade', hero: 'cHero', day: 'cDay', long: 'cLong' };
function goals() {
  const due = giftDue(), n = save.gift.n, w = Math.floor((due ? n : n - 1) / 7) * 7, t = tonight(), join = TX.code === 'zh' || TX.code === 'ja' ? '、' : ', ', old = $('#goals').scrollTop;
  $('#goals').innerHTML = `<h3>${T('gift')} <small>${T('giftDay', { n: due ? n + 1 : n })}</small></h3><div class="week">${Array.from({ length: 7 }, (_, i) => `<span class="${w + i < n ? 'got' : due && w + i === n ? 'now' : ''}"><small>${w + i + 1}</small>${w + i < n ? SVG.done : px(i === 6 ? 'chest' : 'coin', i === 6 ? 1.5 : 2)}<b>${giftPay(w + i)}</b></span>`).join('')}</div>`
    + (due ? `<div class="pair2"><button class="main" data-claim="gift">${T('claim')}</button>${hasAd() ? `<button class="roll plain film" data-claim="gift2">${SVG.film}<span>${T('twice')}</span></button>` : ''}</div>` : `<p>${T('tomorrow')}</p>`)
    + `<h3>${T('tasks')}</h3><div class="mix">${chores().map((c, i) => aim(T(NAMES[c.k], { n: c.n }), c.have, c.n, c.pay, 'task' + i, c.paid)).join('')}</div>`
    + `<h3>${T('night')}</h3><p>${T('nightSay')}</p><div class="mix"><div class="aim ${save.day.night ? 'done' : 'ok'}"><span><b>${mapNo(t.m)} ${TX.areas[t.area]}</b><small>${t.extra.map(k => TX.haz[k].name).join(join)}</small></span><button class="plain" data-claim="night">${T('play')} ${save.day.night ? '' : paying(t.pay)}</button></div></div>`
    + `<h3>${T('cups')}</h3><div class="mix">${cups().map(c => aim(T(NAMES[c.k], { n: c.n }), c.have, c.n, c.pay, 'cup' + c.k, c.full)).join('')}</div>`
    + `<h3>${T('ranks')}</h3><p>${T('rankSay')}</p><div class="mix">${save.own.map(k => { const s = stars(k), full = s >= STARS.length, a = s ? STARS[s - 1] : 0, b = STARS[Math.min(s, STARS.length - 1)]; return `<div class="aim face">${px('h_' + k, 1.6)}<span><b>${TX.heroes[k].name}</b><span class="line"><i style="width:${full ? 100 : (save.xp[k] - a) / (b - a) * 100}%"></i><em>${full ? save.xp[k] : save.xp[k] + '/' + b}</em></span></span><span class="rank">${px('star', 1.4)}${s}</span></div>`; }).join('')}</div>`;
  $('#goals').scrollTop = old;
}
function earn(n) { save.coins += n; persist(); sfx.coin(); page(); }
function claim(k) {
  const day = save.day.on; today(); if (save.day.on !== day) return page(); /* a new day began while the page was open */ const i = +k.slice(4), c = k.startsWith('task') && chores()[i], u = k.startsWith('cup') && cups().find(q => q.k === k.slice(3)), take = x => { if (!giftDue()) return; const n = giftPay(save.gift.n) * x; save.gift.n++; save.gift.on = save.day.on; earn(n); };
  if (k === 'gift') take(1); else if (k === 'gift2') { if (giftDue() && hasAd()) video(paid => { camp(); if (paid) take(2); }, 'back'); }
  else if (c && !c.paid && c.have >= c.n) { save.day.paid |= 1 << i; earn(c.pay); } else if (u && !u.full && u.have >= u.n) { save.cup[u.k]++; earn(u.pay); }
  else if (k === 'night') { const t = tonight(); save.runs++; save.hero = save.own.includes(look) ? look : save.hero; persist(); begin(fresh(save.hero, { mode: 'map', area: t.area, map: t.map, diff: t.diff, extra: t.extra })); st.night = t; }
}
function go() {
  wake(); if (!save.own.includes(look)) { if (HEROES[look].star) { window.SHOPX?.open(); return; } const c = HEROES[look].cost; if (save.coins < c) return; save.coins -= c; save.own.push(look); save.hero = look; persist(); sfx.buy(); white = .6; page(); return; }
  save.hero = look; start(look);
}
function begin(s) { st = s; V.ox = V.oy = 0; V.dark = null; fx.nums = []; fx.marks = []; fx.bits = []; fx.trail = []; shown = ''; acc = 0; beat = 0; speed = save.speed; drawSpeed(); mode = 'play'; show(null); hud(); playing(true); sayFor = 0; $('#say').classList.remove('on'); $('#tag').hidden = true; newest = ''; }

const change = (k, i) => { // what the next level of a weapon really changes
  const W = WEAPONS[k], out = [T('upDmg', { n: Math.round((W.dmg[i] / W.dmg[i - 1] - 1) * 100) })]; if (W.n[i] > W.n[i - 1]) out.push(k === 'shovel' ? T('upBoth') : T('upMore', { n: W.n[i] - W.n[i - 1] })); if (W.pierce && W.pierce[i] > W.pierce[i - 1]) out.push(T(k === 'bones' ? 'upBounce' : 'upThrough')); if (W.size && W.size[i] > W.size[i - 1]) out.push(T('upBig')); if (W.cd[i] < W.cd[i - 1]) out.push(T('upFast')); return out.slice(0, 3).join(TX.code === 'zh' || TX.code === 'ja' ? '、' : ', ');
};
function card(k, i) {
  if (k === 'feast') return `<button class="card" data-i="${i}">${px('stew', 4, 'pic')}<b>${T('feast')}</b><small>${T('now')}</small><p>${T('feastSay')}</p></button>`;
  if (k === 'purse') return `<button class="card" data-i="${i}">${px('greed', 4, 'pic')}<b>${T('purse')}</b><small>${T('now')}</small><p>${T('purseSay', { n: Math.round(20 * st.plan.coin) })}</p></button>`;
  if (SIM.special(k)) { // ready to evolve: a gold card, or a purple one when two weapons join
    const d = DUOS[k], g = d ? k : k.slice(1), X = d ? TX.duos[k] : TX.guns[g], [a, b] = d ? d.of.map(h => px('evo_' + h, 2)) : [px(g, 2), px(WEAPONS[g].pair, 2)];
    return `<button class="card evo ${d ? 'duo' : ''}" data-i="${i}">${px((d ? 'duo_' : 'evo_') + g, V.tall ? 3 : 4, 'pic')}<b>${d ? X.name : X.evo}</b><small>${T('tier', { n: d ? 2 : 1 })}</small><p>${d ? X.say : X.evoSay}</p><span class="hints"><span class="pair ok">${a}<em>+</em>${b}</span></span></button>`;
  }
  const W = WEAPONS[k], I = about(k), lv = W ? st.guns[k] || 0 : st.pas[k] || 0, mate = W && SIM.other(k); let pair = '';
  if (W) pair = `<span class="pair ${st.pas[W.pair] ? 'ok' : ''}">${px(W.pair, 1.5)}<span>${st.pas[W.pair] ? T('evoAfter', { n: LAST }) : T('evoNeeds', { n: TX.items[W.pair].name })}</span></span>${st.guns[mate] ? `<span class="pair two">${px(pic(mate, st.guns[mate]), 1.5)}<span>${T('duoLets', { n: called(mate, st.guns[mate]) })}</span></span>` : ''}`;
  else { const w = Object.keys(st.guns).find(w => WEAPONS[w]?.pair === k && st.guns[w] <= LAST); if (w) pair = `<span class="pair ok">${px(w, 1.5)}<span>${T('evoLets', { n: TX.guns[w].name })}</span></span>`; }
  return `<button class="card" data-i="${i}">${px(k, V.tall ? 3 : 4, 'pic')}<b>${I.name}</b><small class="${lv ? '' : 'new'}">${lv ? T('level', { n: lv + 1 }) : T(W ? 'newGun' : 'newItem')}</small><p>${W && lv ? change(k, lv) : I.say}</p><span class="hints">${pair}</span></button>`;
}
function offer(only) { // only: the one card that was just swapped; the others stay where they are
  mode = 'level'; const more = SIM.spare(st) > 0, ad = more && canAd(); for (const q of ['#cards', '#level']) $(q).classList.toggle('four', st.choice.length > 3);
  $('#cards').innerHTML = st.choice.map((k, i) => `<div class="slot ${only === undefined || only === i ? '' : 'still'}">${card(k, i)}${SIM.special(k) ? '' : more && st.rolls[i] > 0 ? `<button class="roll plain" data-roll="${i}" aria-label="${T('reroll')} ${about(k).name}">${SVG.roll}<span>${T('reroll')}</span></button>` : ad ? `<button class="roll plain film" data-ad="${i}" aria-label="${T('swapAd')}: ${about(SIM.coming(st, i)).name}"><span class="gets">${SVG.film}<i></i>${px(SIM.coming(st, i), 1.5)}</span><span>${T('swapAd')}</span></button>` : more ? `<button class="roll plain" data-roll="${i}" disabled aria-label="${T('reroll')}">${SVG.roll}<span>${T('reroll')}</span></button>` : ''}</div>`).join(''); // no advert to offer: the used button stays, greyed, so the cards keep one width
  const note = $('#adnote'); note.hidden = !(ad && st.rolls.some((n, i) => n <= 0 && !SIM.special(st.choice[i]))); note.textContent = T('adNote', { n: st.ads }); show('level');
}
const settled = ms => performance.now() - openAt > ms;
function take(i) { if (mode !== 'level' || !settled(260) || !st.choice?.[i]) return; const k = st.choice[i]; st.gap = .9 * speed; /* two levels at once: the cards close and the fight goes on for a moment before the next ones */ if (!SIM.special(k)) { sfx.pick(); SIM.pick(st, i); resume(); return; }
  const d = DUOS[k], g = d ? k : k.slice(1); sfx[d ? 'join' : 'evo'](); SIM.pick(st, i); learn(g); resume(); white = .8; mark('up', 0, 0, .6); if (mode === 'play') say(d ? TX.duos[g].name + '!' : T('nowIs', { a: TX.guns[g].name, b: TX.guns[g].evo }), 2.6, true);
}
const learn = k => { newest = k; st.evos = (st.evos || 0) + 1; if (!save.made.includes(k)) { save.made.push(k); persist(); } }; // the guide shows what has been made once
function reroll(i) { if (mode === 'level' && settled(180) && SIM.reroll(st, i)) { sfx.whirl(); offer(i); } }
function watch(i) { // an ad for one more swap of this card
  if (mode !== 'level' || !settled(180) || !canAd() || !SIM.spare(st)) return;
  video((paid, why) => { if (paid) { SIM.gift2(st, i); sfx.whirl(); } offer(paid ? i : -1); if (why) { $('#adnote').hidden = false; $('#adnote').textContent = why; } }, 'adSkip');
}
function video(after, shut) { // one rewarded ad; after(paid, why) runs once, when it is over
  mode = 'ad'; show('ad'); $('#adskip').textContent = T(shut);
  const over = (paid, why) => { if (mode !== 'ad') return; clearInterval(adTimer); if (ac && AD === 'sdk') ac.resume(); after(paid, why); };
  $('#ad h2').textContent = AD === 'test' ? T('adT') : ''; $('#adsay').textContent = AD === 'test' ? T('adSay') : ''; $('#adskip').hidden = AD !== 'test'; watch.stop = () => over(false);
  if (AD === 'test') { const t0 = performance.now(), len = 5; const step = () => { const t = (performance.now() - t0) / 1000; $('#adleft').textContent = T('adWait', { n: Math.max(1, Math.ceil(len - t)) }); $('#adbar i').style.transform = `scaleX(${Math.min(1, t / len)})`; if (t >= len) over(true); }; step(); adTimer = setInterval(step, 100); return; }
  $('#adleft').textContent = '...'; try { portal.sdk.ad.requestAd('rewarded', { adStarted: () => ac?.suspend?.(), adFinished: () => over(true), adError: e => { if (e?.code === 'adsDisabled' || e?.code === 'adblock') adDead = true; over(false, T('adNone')); } }); } catch { over(false, T('adNone')); }
}
// Fallen: one ad per run puts the hero back on their feet, right where they were.
function rise(why) { mode = 'rise'; playing(false); $('#risesay').textContent = why || T('riseSay'); $('#riseon').innerHTML = `${SVG.film}<span>${T('swapAd')}</span>`; $('#riseon').hidden = !hasAd(); show('rise'); }
function riseUp() { if (mode === 'rise' && settled(400) && hasAd()) video((paid, why) => { if (!paid) return rise(why); st.risen = true; SIM.raise(st); drain(); mode = 'play'; show(null); hud(); playing(true); }, 'riseNo'); }
function twice() { if (mode === 'end' && settled(400) && hasAd() && st.last && !st.twice) video((paid, why) => { mode = 'end'; if (paid) { st.twice = true; save.coins += st.last; persist(); sfx.coin(); $('#gain').textContent = '+' + st.last * 2; $('#twice').hidden = true; $('#best').textContent = T('twiceOn'); gears(); } else if (why) $('#best').textContent = why; show('end'); }, 'back'); }
function resume() { drain(); if (st.choice) return offer(); if (st.chest) return loot(); mode = 'play'; show(null); hud(); if (st.guns[newest]) tag(newest, st.guns[newest], 6); newest = ''; st.inv = Math.max(st.inv, .5); }
function loot() {
  mode = 'chest'; const { got, coins } = st.chest, evo = got.find(q => q.evo), duo = got.find(q => q.duo); $('#chest img').outerHTML = px('chest', 5); $('#chest h2').textContent = T(duo ? 'joined' : evo ? 'evolved' : got.length > 1 ? 'chest3' : 'chest1');
  for (const q of [evo, duo]) if (q) learn(q.k);
  const line = q => { if (q.duo) { const [a, b] = DUOS[q.k].of; return `${px('evo_' + a, 2)}<em>+</em>${px('evo_' + b, 2)}<em>=</em>${px('duo_' + q.k, 3)}<span><b>${TX.duos[q.k].name}</b><br>${TX.duos[q.k].say}</span>`; } if (q.evo) return `${px(q.k, 2)}<em>+</em>${px(WEAPONS[q.k].pair, 2)}<em>=</em>${px('evo_' + q.k, 3)}<span><b>${T('nowIs', { a: TX.guns[q.k].name, b: TX.guns[q.k].evo })}</b><br>${TX.guns[q.k].evoSay}</span>`; return `${px(q.k, 2)}<span>${T('gotLv', { a: about(q.k).name, n: q.lv })}</span>`; };
  $('#loot').innerHTML = got.map((q, i) => `<div class="${q.duo ? 'evo duo' : q.evo ? 'evo' : ''}" style="animation-delay:${i * .12}s">${line(q)}</div>`).join('') + `<div style="animation-delay:${got.length * .12}s">${px('coin', 3)}<span>${T('coinsN', { n: coins })}</span></div>`;
  show('chest'); sfx[duo ? 'join' : evo ? 'evo' : 'chest']();
}
function shut() { if (mode !== 'chest' || !settled(350)) return; st.chest = null; resume(); }
// ---------- speed ---------- x1 and x2 are free. x3 costs one ad and lasts until the run ends; a build without ads has no x3.
function drawSpeed() { const b = $('#fast'); b.textContent = 'x' + speed; b.dataset.v = speed; b.setAttribute('aria-label', T('pace') + ' x' + speed); }
function race(n) { speed = n; if (n < 3 && save.speed !== n) { save.speed = n; persist(); } drawSpeed(); }
function faster() { if (mode !== 'play') return; sfx.tok(); if (speed === 1) race(2); else if (speed === 3) race(1); else if (st.x3) race(3); else if (hasAd()) boost(); else race(1); }
function boost(why) { mode = 'boost'; playing(false); $('#boostsay').textContent = why || T('x3Say'); $('#x3').innerHTML = `${SVG.film}<span>x3: ${T('swapAd')}</span>`; $('#x3').hidden = !hasAd(); show('boost'); }
function ride(n) { race(n); mode = 'play'; show(null); playing(true); }
function buyFast() { if (mode === 'boost' && settled(180) && hasAd()) video((paid, why) => { if (!paid) return boost(why); st.x3 = true; ride(3); }, 'adShut'); }

let under = 'play'; // what the pause menu covers: the fight, or the cards or the chest that wait for an answer
function pause(asked) { if (mode !== 'play' && !(asked && (mode === 'level' || mode === 'chest') && settled(180))) return; under = mode; mode = 'rest'; playing(false); $('#have').innerHTML = [...Object.entries(st.guns), ...Object.entries(st.pas)].map(([k, lv]) => DUOS[k] || (WEAPONS[k] && lv > LAST) ? `<span>${px(pic(k, lv), 2)}<small>${called(k, lv)}</small></span>` : `<span>${px(k, 2)}<small>${T('level', { n: lv })}</small></span>`).join(''); leaf(false); show('rest'); keep(); }
function leaf(on) { $('#rest .box').classList.toggle('reading', on); $('#notes').innerHTML = on ? book() : ''; $('#notes').scrollTop = 0; $('#book').textContent = T(on ? 'back' : 'guide'); }
function unpause() { if (mode !== 'rest') return; mode = under; show(under === 'play' ? null : under); playing(true); }
function pin() { const at = $('#pause').getBoundingClientRect(); for (const b of document.querySelectorAll('.hold')) { Object.assign(b.style, { left: at.left + 'px', top: at.top + 'px', width: at.width + 'px', height: at.height + 'px' }); b.hidden = [...b.parentNode.querySelectorAll('.slot, .box')].some(e => { const r = e.getBoundingClientRect(); return r.width && r.right > at.left - 4 && r.left < at.right + 4 && r.top < at.bottom + 4 && r.bottom > at.top - 4; }); } } // the same button in the same place, above the veil
function keep() { if (st && !st.demo && !st.paid) save.bank = Math.round(st.coins); persist(); } // coins survive a closed tab
function finish(gaveUp) {
  const d = st.diff, m = st.from * MAPS + st.map, win = st.won, first = win && !st.night && save.prog[d] === m; today(); const prize = win && st.night && !save.day.night ? st.night.pay : 0, gift = (first ? SIM.gift(m, d) : 0) + prize, coins = Math.round(st.coins) + gift, was = stars(st.hero); playing(false); if (prize) save.day.night = 1;
  if (!st.paid) { save.coins += coins; const D = save.day; save.sum.kill += st.kills; save.sum.boss += st.downs || 0; save.xp[st.hero] += st.kills; D.kill += st.kills; D.boss += st.downs || 0; D.win += win ? 1 : 0; D.coin += Math.round(st.coins); D.evo += st.evos || 0; D.lv = Math.max(D.lv, st.lv); } st.paid = true; st.last = coins; save.bank = 0;
  const record = st.endless && st.t > save.long[d]; if (record) save.long[d] = Math.floor(st.t); if (first) { save.prog[d] = m + 1; } if (win && !st.night) save.at[d] = Math.min(ALL - 1, m + 1); persist();
  if (win) tell('happytime'); mode = 'end'; const killer = st.why && (TX.bosses[st.why] || TX.foes[st.why] || T('magic')), by = killer ? T('by', { n: killer }) : '';
  $('#end h2').innerHTML = win ? T('winT', { m: mapNo(m) }).replace(/\S*\d-\d\S*/, '<span>$&</span>') : gaveUp ? T('quitT') : T(st.endless ? 'nightT' : 'loseT');
  $('#why').textContent = win ? (first ? (m + 1 < ALL ? T('winOpen', { m: mapNo(m + 1) }) : T('winAll', { n: ALL })) : T('winAgain')) : gaveUp ? T('quitSay') : by; $('#best').textContent = record ? T('record') : st.endless ? T('best', { t: time(save.long[d]) }) : `${st.night ? T('night') + ': ' : ''}${mapNo(m)} ${TX.areas[st.from]}, ${TX.diffs[d]}`;
  $('#twice').hidden = !(hasAd() && coins >= 20); $('#twice').innerHTML = `${SVG.film}<span>${T('twice')}</span>`;
  $('#score').innerHTML = [[time(Math.min(st.t, st.endless ? 1e9 : Math.max(st.t, 0))), 'sTime'], [st.lv, 'sLevel'], [st.kills, 'sKills'], ['+' + coins, 'sCoins']].map(([a, b]) => `<div><b ${b === 'sCoins' ? 'id="gain"' : ''}>${a}</b><br><span>${T(b)}</span></div>`).join('');
  const h = Object.keys(HEROES).find(k => !save.own.includes(k) && !HEROES[k].star); const now = stars(st.hero); $('#next').textContent = now > was ? T('rankUp', { n: TX.heroes[st.hero].name, l: now }) : !h ? '' : save.coins >= HEROES[h].cost ? T('heroCan', { n: TX.heroes[h].name }) : T('heroMore', { c: HEROES[h].cost - save.coins, n: TX.heroes[h].name });
  $('#again').textContent = T(st.night ? 'play' : win && m + 1 < ALL ? 'next' : 'again'); gears(); show('end'); if (win) sfx.won();
}
function again() { if (mode !== 'end' || !settled(350)) return; start(save.hero); }
function speak2(code) { save.lang = code; persist(); speak(code); document.documentElement.lang = code; for (const e of document.querySelectorAll('[data-t]')) e.textContent = T(e.dataset.t); for (const e of document.querySelectorAll('[data-l]')) e.setAttribute('aria-label', T(e.dataset.l)); $('#tongue').textContent = LANG[code].own; $('#tongue').dataset.code = code.toUpperCase(); drawSound(); drawSpeed(); shown = ''; }
const tight = () => { const t = $('#tools'), b = $('#bank').getBoundingClientRect(); if (!b.width) return; t.classList.remove('short'); t.classList.toggle('short', innerHeight > innerWidth && b.right > t.getBoundingClientRect().left - 4); }; // on a narrow screen the name of the language makes room for a full purse
if (window.ResizeObserver) { const o = new ResizeObserver(() => requestAnimationFrame(tight)); o.observe($('#bank')); o.observe($('#tools')); }
function tongues(on) { $('#langs').hidden = !on; if (on) $('#langs').innerHTML = Object.keys(LANG).map(k => `<button data-lang="${k}" lang="${k}" aria-pressed="${k === save.lang}">${LANG[k].own}</button>`).join(''); }

// ---------- input ----------
const MOVE = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };
function wanted() {
  let x = 0, y = 0; for (const k of keys) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; }
  if (!x && !y && hand.on) { if (hand.mouse) { const u = V.s / V.d; x = hand.x - V.W / 2; y = hand.y - V.H / 2; const d = Math.hypot(x, y) / u; if (d < 7) x = y = 0; else { x /= d * u; y /= d * u; } } else { x = (hand.x - hand.x0) / 40; y = (hand.y - hand.y0) / 40; } }
  const dash = wantDash; wantDash = false; return { x, y, dash };
}
addEventListener('keydown', e => {
  wake(); const k = e.code || e.key; if (MOVE[k] || k === 'Space') e.preventDefault(); if (e.repeat) return; if (MOVE[k]) keys.add(k);
  if (k === 'KeyM') return toggle();
  if (mode === 'play') { if (k === 'Space' || k.startsWith('Shift')) wantDash = true; if (k === 'Escape' || k === 'KeyP') pause(); if (k === 'KeyF') faster(); }
  else if (mode === 'boost') { if (e.key === '1' || e.key === '2') ride(+e.key); else if (k === 'Escape' || k === 'KeyF') ride(2); else if (e.key === '3') buyFast(); }
  else if (mode === 'rise') { if (k === 'Escape' && settled(400)) finish(false); }
  else if (mode === 'rest') { if ((k === 'Escape' || k === 'KeyP') && $('#rest .reading')) leaf(false); else if (k === 'Escape' || k === 'KeyP' || (k === 'Enter' && !$('#rest .reading'))) { e.preventDefault(); unpause(); } }
  else if (mode === 'level') {
    if (k === 'Escape' || k === 'KeyP') return pause(true);
    const n = '1234'.indexOf(e.key); if (n >= 0 && e.key.length === 1) return take(n); const c = document.querySelectorAll('.card'), d = MOVE[k]; if (d && settled(260)) { hot = (hot + (hot < 0 ? (d[0] + d[1] < 0 ? 0 : 1) : d[0] + d[1]) + c.length) % c.length; c.forEach((q, i) => q.classList.toggle('hot', i === hot)); }
    if ((k === 'Enter' || k === 'Space') && hot >= 0) { e.preventDefault(); take(hot); } if (k === 'KeyR') { const i = hot >= 0 ? hot : st.rolls.findIndex(n => n > 0); if (i >= 0) { if (st.rolls[i] > 0) reroll(i); else watch(i); } }
  } else if (mode === 'ad') { if (k === 'Escape' && AD === 'test') watch.stop?.(); }
  else if (mode === 'chest') { if (k === 'Enter' || k === 'Space' || k === 'Escape') { e.preventDefault(); shut(); } }
  else if (mode === 'end') { if (k === 'Enter') { e.preventDefault(); again(); } if (k === 'Escape') camp(); }
  else if (mode === 'camp') { if (k === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) { e.preventDefault(); go(); } if (k === 'Escape') { if (!$('#langs').hidden) tongues(false); else if (tab !== 'heroes') turn('heroes'); } if (tab === 'where' && (k === 'ArrowLeft' || k === 'ArrowRight')) roam(k === 'ArrowLeft' ? -1 : 1); else if (tab === 'heroes' && (k === 'ArrowLeft' || k === 'ArrowRight')) { const a = Object.keys(HEROES).filter(seen), i = a.indexOf(look) + (k === 'ArrowLeft' ? -1 : 1); if (a[i]) choose(a[i]); } }
});
addEventListener('keyup', e => keys.delete(e.code || e.key));
function nameSlot(e) { // a touch on one of the eight slots tells what it holds
  const r = $('#kit').getBoundingClientRect(), x = (e.clientX - r.left + 4) / (r.width + 8), y = (e.clientY - r.top + 4) / (r.height + 8); if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return false;
  const q = Object.entries(y < .5 ? st.guns : st.pas)[Math.floor(x * 4)]; if (!q) return false; tag(...q, 3); return true;
}
cv.addEventListener('pointerdown', e => {
  wake(); if (e.pointerType !== 'mouse') document.body.classList.add('touch'); if (mode !== 'play') return; e.preventDefault(); const named = nameSlot(e); if (named && hand.id !== null) return; // the second finger did not mean to dash
  if (hand.id !== null && hand.id !== e.pointerId) { wantDash = true; return; } if (e.button === 2) { wantDash = true; return; }
  Object.assign(hand, { id: e.pointerId, on: true, mouse: e.pointerType === 'mouse', x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }); if (!hand.mouse) { const s = $('#stick'); s.hidden = false; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.firstChild.style.transform = ''; }
});
addEventListener('pointermove', e => {
  if (e.pointerId !== hand.id) return; hand.x = e.clientX; hand.y = e.clientY; if (hand.mouse) return;
  let dx = hand.x - hand.x0, dy = hand.y - hand.y0; const d = Math.hypot(dx, dy); if (d > 74) { hand.x0 += dx * (1 - 74 / d); hand.y0 += dy * (1 - 74 / d); const s = $('#stick'); s.style.left = hand.x0 + 'px'; s.style.top = hand.y0 + 'px'; } if (d > 44) { dx *= 44 / d; dy *= 44 / d; } $('#stick i').style.transform = `translate(${dx}px,${dy}px)`;
});
const lift = e => { if (e.pointerId !== hand.id) return; hand.id = null; hand.on = false; $('#stick').hidden = true; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift); addEventListener('contextmenu', e => e.preventDefault());
$('#dash').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); wake(); if (mode === 'play') wantDash = true; });
function toggle(k) { if (k) save[k] = !save[k]; else save.mute = save.still = !(save.mute && save.still); loud(); persist(); drawSound(); }
function choose(k) { look = k; if (save.own.includes(k)) { save.hero = k; persist(); } st = demo(); fx.marks = []; V.dark = null; page(); }
const click = (sel, fn) => $(sel).addEventListener('click', e => { wake(); fn(e); e.currentTarget?.blur?.(); });
for (const b of document.querySelectorAll('.sound, .tune')) b.addEventListener('click', () => { wake(); toggle(b.classList.contains('tune') ? 'still' : 'mute'); b.blur(); }); click('#pause', pause); for (const b of document.querySelectorAll('.hold')) b.addEventListener('click', () => { wake(); pause(true); }); click('#fast', faster); click('#x3', buyFast); click('#boost .row', e => { const n = +e.target.dataset.pace; if (n && mode === 'boost') ride(n); }); click('#play', go); click('#riseon', riseUp); click('#riseno', () => { if (mode === 'rise' && settled(400)) finish(false); }); click('#twice', twice); $('#goals').addEventListener('click', e => { const b = e.target.closest('[data-claim]'); if (b && !b.disabled) { wake(); claim(b.dataset.claim); } }); click('#back', unpause); click('#quit', () => { if (mode === 'rest') finish(true); }); click('#again', again); click('#home', () => { if (settled(350)) { look = save.hero; view = spot().area; camp(); } }); click('#adskip', () => watch.stop?.()); for (const b of document.querySelectorAll('.gear')) b.addEventListener('click', () => { wake(); pack = !pack; sfx.tok(); gears(); b.blur(); });
click('#chest', e => { if (e.target.closest('.main')) shut(); });
click('#book', () => leaf(!$('#rest .reading'))); click('#tongue', () => tongues($('#langs').hidden)); click('#langs', e => { const b = e.target.closest('button'); if (b) { speak2(b.dataset.lang); tongues(false); page(); } });
function turn(to) { tab = to; if (to === 'where') { view = spot().area; V.dark = null; } page(); }
function roam(by) { const v = Math.min(AREAS.length - 1, Math.max(0, view + by)); if (v === view) return; view = v; if (save.mode === 'endless' && v <= reach()) { save.far = v; persist(); } st = demo(); fx.marks = []; V.dark = null; page(); }
click('#less', () => roam(-1)); click('#more', () => roam(1)); click('#place', () => turn(tab === 'where' ? 'heroes' : 'where'));
click('#where', e => { // way to play, difficulty, map
  const b = e.target.closest('button'), q = b?.dataset; if (!b || !(q.way || q.diff || q.map)) return; sfx.tok(); if (q.way) save.mode = q.way; if (q.diff) save.diff = q.diff; if (q.map) save.at[save.diff] = +q.map; else view = spot().area; persist(); st = demo(); fx.marks = []; V.dark = null; page();
});
click('#cards', e => { const r = e.target.closest('.roll'), c = e.target.closest('.card'); if (r) r.dataset.roll ? reroll(+r.dataset.roll) : watch(+r.dataset.ad); else if (c) take(+c.dataset.i); });
click('#grid', e => { const b = e.target.closest('button'); if (b) { sfx.tok(); choose(b.dataset.hero); } });
click('#shop', e => { const b = e.target.closest('button'); if (!b) return; const w = b.dataset.train; if (w) { const lv = save.train[w] || 0, c = SIM.forge(lv); if (lv >= SIM.TRAIN || save.coins < c) return; save.coins -= c; save.train[w] = lv + 1; persist(); sfx.buy(); page(); return; } const k = b.dataset.perk, c = SIM.price(k, save.perks[k]); if (save.perks[k] >= PERKS[k].max || save.coins < c) return; save.coins -= c; save.perks[k]++; persist(); sfx.buy(); page(); });
for (const k of ['#guide', '#notes']) $(k).addEventListener('click', e => { if (e.target.closest('[data-teach]')) { wake(); if (mode === 'rest') { leaf(false); unpause(); } else turn('heroes'); TOUR.again(); } }); // read the first steps once more
for (const b of document.querySelectorAll('.tabs button')) b.addEventListener('click', () => { wake(); turn(b.dataset.tab); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); keep(); ac?.suspend?.(); } else if (ac) ac.resume(); }); addEventListener('blur', () => { keys.clear(); pause(); }); addEventListener('pagehide', keep);
let resizeAt = 0; addEventListener('resize', () => { clearTimeout(resizeAt); resizeAt = setTimeout(() => { layout(); if (mode === 'camp') camp(); else { shown = ''; hud(); pin(); } }, 80); });

function coach() { // short hints during a run, each shown once ever; the first steps are in lessons.js
  if (sayFor > 0) return; // never talks over something that just happened
  const t = st.t; if (t < .5) return; const two = SIM.twins(st)[0], ripe = SIM.ripe(st)[0]; if (two && !st.told?.[two]) { (st.told = st.told || {})[two] = 1; const [a, b] = DUOS[two].of; say(T('hDuo', { a: TX.guns[a].evo, b: TX.guns[b].evo }), 4.5); } else if (ripe && !st.told?.[ripe]) { (st.told = st.told || {})[ripe] = 1; say(T('hReady', { n: TX.guns[ripe].name }), 4); }
  if (t > 2.4 && !st.warned && hazards().length) { st.warned = 1; const l = hazards(), fresh = l.find(k => !save.seen['hz_' + k]); if (fresh) once('hz_' + fresh, TX.haz[fresh].say, 4); else say(l.map(k => TX.haz[k].name).join(' + '), 2); return; }
  if (t > 14 && st.items.some(o => o.k === 'pot')) { if (t > 30) once('pot', T('hPot'), 4); }
}

// ---------- loop ----------
let then = performance.now();
function tick(now) {
  requestAnimationFrame(tick); // first, so one bad frame cannot stop the game for good
  const rawDt = Math.min(.05, Math.max(0, (now - then) / 1000)); then = now; if (mode !== 'rest') clock += rawDt; if (TOUR?.tick(now) && TOUR.now && !(TOUR.soft && $('#say').classList.contains('loud'))) { $('#say').classList.remove('on'); sayFor = 0; } if (st.hush) { st.hp = st.max; st.xp = Math.min(st.xp, st.need - 1); if (keys.size || hand.on || wantDash) { st.hush = false; save.runs++; persist(); } }
  if (mode === 'play' && !TOUR?.still) {
    acc += rawDt * (slow > 0 ? .3 : 1) * (st.hush && st.t > 1.6 ? .12 : 1) * pace * speed; slow = Math.max(0, slow - rawDt);
    const t0 = performance.now(), fast = speed > 1 && pace === 1; let n = 0; // a slow device drops the extra speed instead of the frame rate
    while (acc >= DT) { if (fast && ++n > 3 && performance.now() - t0 > 14) { acc = 0; break; } acc -= DT; SIM.step(st, DT, wanted()); if (st.dash > 0 && Math.floor(st.t * 60) % 2 === 0) fx.trail.push({ x: st.x, y: st.y, f: st.fx < 0, t: .22 }); if (st.choice || st.chest || st.over) { acc = 0; break; } }
    drain(); hud(); coach(); if ((bankAt -= rawDt) <= 0) { bankAt = 4; keep(); }
    if (st.over || st.won) { mode = 'ending'; endIn = st.won ? 2.2 : 1.4; hand.on = false; if (st.over) { burst(st.x, st.y, 'mla', 40, 120); shake = 9; } }
    else if (st.choice) offer(); else if (st.chest) loot();
  } else if (mode === 'ending') { if (st.won) { st.inv = 1; SIM.step(st, DT, wanted()); st.choice = null; if (st.chest) { st.chest = null; } drain(); } if ((endIn -= rawDt) <= 0) { if (st.over && !st.risen && st.t > 20 && hasAd()) rise(); else finish(false); } }
  else if (mode === 'camp') { if (st.t > 80 || st.over) st = demo(); st.hp = st.max; acc += rawDt; let n = 0; while (acc >= DT && n++ < 4) { acc -= DT; if (Math.floor(st.t * 60) % 8 === 0) st.auto = { ...SIM.bot(st), dash: false }; SIM.step(st, DT, st.auto); st.choice = st.chest = null; } drain(); }
  if (mode !== 'rest' && mode !== 'level' && mode !== 'chest' && mode !== 'ad') {
    for (const b of fx.bits) { b.t -= rawDt; b.x += b.vx * rawDt; b.y += b.vy * rawDt; b.vx *= 1 - 3 * rawDt; b.vy += 120 * rawDt; } for (const n of fx.nums) { n.t -= rawDt; n.y -= 22 * rawDt; } for (const m of fx.marks) m.t -= rawDt; for (const t of fx.trail) t.t -= rawDt;
    for (const k of ['bits', 'nums', 'marks', 'trail']) if (fx[k].some(o => o.t <= 0)) fx[k] = fx[k].filter(o => o.t > 0);
    shake = shake < .3 ? 0 : shake * (1 - Math.min(1, 8 * rawDt)); red = Math.max(0, red - rawDt * 3); white = Math.max(0, white - rawDt * 2);
  }
  if (sayFor > 0 && (sayFor -= rawDt) <= 0) $('#say').classList.remove('on'); if (tagFor > 0 && (tagFor -= rawDt) <= 0) $('#tag').hidden = true;
  draw();
}
for (const b of document.querySelectorAll('#pause, .hold')) b.innerHTML = SVG.pause; $('#flag').innerHTML = px('star', 1.6); $('#less').innerHTML = SVG.left; $('#more').innerHTML = SVG.right; $('#dash img').outerHTML = px('boots', 4); speak2(save.lang);
document.body.classList.toggle('touch', matchMedia('(pointer: coarse)').matches);
layout(); if (QUICK && !save.runs) { begin(fresh(save.hero, { ...spot(), gear: {} })); st.hush = true; } else camp(); // hush: until the player moves that first night crawls, does not count as a run, and neither hurts nor levels up
document.fonts?.ready.then(() => { if (mode === 'camp') camp(); }); requestAnimationFrame(tick);
window.rattle = { get TOUR() { return TOUR; }, get st() { return st; }, set st(v) { st = v; }, get mode() { return mode; }, set pace(v) { pace = v; }, get speed() { return speed; }, save, V, fx, portal, begin, fresh, finish, camp, wanted, turn, today, claim, tonight, rise, roam, page, get pack() { return pack; }, speak: c => { speak2(c); if (mode === 'camp') page(); }, spot }; // used by the test scripts
