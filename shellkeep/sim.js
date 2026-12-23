// Shellkeep: the rules. No drawing and no page here, so the same file runs in the game and in the node tests.
// A giant beast walks on by itself with turrets on its back. Twin turrets join into a better one. Bugs come from the front and from behind.
const SIM = (() => {
'use strict';
const TAU = Math.PI * 2, H = Math.hypot, SHELL = 150, STEP = 58, FAR = 440, LAND = 10, HEAD = { x: 0, y: -192, r: 40 };

// ---------- the shell ---------- 19 plates in a honeycomb, from the middle outwards
const SLOTS = []; for (let ring = 0; ring < 3; ring++) for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === ring) SLOTS.push({ x: STEP * (q + r / 2), y: 50 * r, ring });
// the six corners of the shell are special: red hits harder, blue shoots faster, gold doubles the coins
{ const kinds = ['red', 'blue', 'gold']; let n = 0; SLOTS.filter(s => s.ring === 2 && H(s.x, s.y) > 112).sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x)).forEach(s => s.plate = kinds[n++ % 3]); }
const FREE = 7, OPEN = [3, 6, 9, 12, 16, 20, 25, 30, 36, 42, 50, 60]; // the stage that opens each outer plate
const ORDER = SLOTS.map((s, i) => i).filter(i => i >= FREE).sort((a, b) => !!SLOTS[a].plate - !!SLOTS[b].plate || Math.abs(SLOTS[a].y) - Math.abs(SLOTS[b].y) || a - b);
const opensAt = i => i < FREE ? 0 : OPEN[ORDER.indexOf(i)];

// ---------- turrets ---------- three families side by side, eight levels each: every row of three below is one level. Twins join into the next level of their own family.
// A plate holds one number: 3 * (level - 1) + family + 1. eff = how many bugs one shot usually reaches
const T = [
  { id: 'pebble', k: 'shot', cd: .8, v: 430 }, { id: 'dart', k: 'shot', cd: .45, v: 560 }, { id: 'twin', k: 'shot', cd: .95, v: 440, n: 2 }, { id: 'cannon', k: 'shot', cd: 1.35, v: 340, splash: 40, eff: 1.5 },
  { id: 'frost', k: 'shot', cd: .9, v: 420, splash: 26, slow: .5, eff: 1.25 }, { id: 'bolt', k: 'shot', cd: 1.05, v: 640, pierce: 3, eff: 1.1 }, { id: 'flame', k: 'cone', cd: .14, range: 225, wide: .42, eff: 2.2 }, { id: 'bees', k: 'home', cd: 1.3, v: 250, n: 3 },
  { id: 'shock', k: 'chain', cd: .9, hop: 3, eff: 2 }, { id: 'mortar', k: 'lob', cd: 1.9, splash: 62, eff: 2.3 }, { id: 'leaf', k: 'boom', cd: 1.5, v: 540, eff: 1.8 }, { id: 'honey', k: 'lob', cd: 2.2, splash: 58, pool: 2.4, slow: .45, eff: 1.8 },
  { id: 'gatling', k: 'shot', cd: .13, v: 620 }, { id: 'ice', k: 'nova', cd: 1.7, splash: 74, slow: .3, eff: 2.3 }, { id: 'rocket', k: 'home', cd: 1.25, v: 300, n: 2, splash: 44, eff: 1.8 }, { id: 'laser', k: 'beam', cd: .1, eff: 1.1 },
  { id: 'storm', k: 'chain', cd: .75, hop: 6, eff: 2.8 }, { id: 'meteor', k: 'lob', cd: 2.3, n: 3, splash: 60, sky: 1, eff: 2 }, { id: 'moon', k: 'shot', cd: .95, v: 480, pierce: 9, r: 16, eff: 1.2 }, { id: 'twister', k: 'wind', cd: 3, eff: 6 },
  { id: 'phoenix', k: 'home', cd: 1.35, v: 330, pierce: 5, r: 14, eff: 2.3 }, { id: 'star', k: 'home', cd: 1, v: 380, n: 5 }, { id: 'dragon', k: 'cone', cd: .12, range: 300, wide: .5, eff: 2.4 }, { id: 'sun', k: 'beam', cd: .1, n: 3, eff: 1.1 },
];
const TOP = T.length, GROW = 2.2, COST = 2.7, START = 5, level = t => Math.ceil(t / 3), family = t => (t - 1) % 3, make = (l, f) => 3 * (l - 1) + f + 1, power = t => 6 * GROW ** (level(t) - 1), kind = t => T[(t - 1) % TOP], metal = t => Math.floor((t - 1) / TOP); // after the last one the row starts again in a finer metal

// ---------- bugs ---------- hp, bite and coins are shares of what the stage gives
const BUG = {
  ant: { hp: 1, v: 44, r: 12, d: 1 }, mite: { hp: .4, v: 74, r: 8, d: .5 }, beetle: { hp: 3.2, v: 27, r: 18, d: 2 }, wasp: { hp: 1.1, v: 62, r: 13, d: .7, fly: 1, ai: 'sting' }, hopper: { hp: 1.3, v: 50, r: 13, d: 1.1, ai: 'hop' },
  spider: { hp: 2, v: 38, r: 15, d: 1, ai: 'web' }, stink: { hp: 1.5, v: 36, r: 14, d: 1, ai: 'stink' }, cater: { hp: 4, v: 25, r: 16, d: 1.6, split: 3 }, moth: { hp: 1.7, v: 40, r: 15, d: .6, fly: 1, ai: 'heal' }, snail: { hp: 5.5, v: 17, r: 18, d: 2.4 }, fire: { hp: 1.2, v: 66, r: 12, d: 1.7 },
};
const BOSS = {
  stag: { v: 34, r: 40, ai: 'ram' }, queen: { v: 30, r: 40, ai: 'brood', kid: 'ant' }, hornet: { v: 70, r: 36, ai: 'orbit', fly: 1 }, widow: { v: 34, r: 38, ai: 'webs' },
  mantis: { v: 44, r: 38, ai: 'slash' }, scorpion: { v: 30, r: 42, ai: 'acid' }, centipede: { v: 80, r: 30, ai: 'coil' }, luna: { v: 46, r: 42, ai: 'dust', fly: 1, kid: 'moth' },
};
const RAGE = 40; // seconds before a boss loses its temper and bites harder and harder
const LANDS = [
  { id: 'meadow', bugs: ['ant', 'mite', 'beetle'], boss: 'stag' }, { id: 'beach', bugs: ['ant', 'hopper', 'beetle', 'wasp'], boss: 'queen' }, { id: 'mushroom', bugs: ['mite', 'stink', 'cater', 'wasp'], boss: 'hornet' }, { id: 'desert', bugs: ['fire', 'spider', 'beetle', 'hopper'], boss: 'scorpion' },
  { id: 'snow', bugs: ['snail', 'moth', 'mite', 'ant'], boss: 'widow' }, { id: 'lava', bugs: ['fire', 'beetle', 'wasp', 'stink'], boss: 'mantis' }, { id: 'swamp', bugs: ['cater', 'wasp', 'spider', 'hopper'], boss: 'centipede' }, { id: 'moon', bugs: ['moth', 'fire', 'snail', 'spider', 'mite'], boss: 'luna' },
];
const SWARM = 5, DEEP = 3, MORE = 1.05; // SWARM: how many small bugs stand in for one. DEEP: the shop sells this many tiers below the best. MORE: every purchase makes the next one dearer
const landOf = s => Math.floor((s - 1) / LAND) % LANDS.length, roundOf = s => Math.floor((s - 1) / LAND / LANDS.length);
const hpAt = s => 10 * 1.24 ** (Math.min(s, 20) - 1) * 1.285 ** Math.max(0, s - 20), coinAt = s => 2.2 * 1.165 ** (s - 1), biteAt = s => 2.2 * 1.018 ** (s - 1);

// ---------- beasts ----------
const BEASTS = {
  tortoise: { cost: 0 }, snail: { cost: 40, coin: .4, night: .5 }, crab: { cost: 90, fast: .2 }, ladybug: { cost: 160, crit: .12 }, armadillo: { cost: 260, hp: .8, thorn: 1 }, dragon: { cost: 450, might: .5, feed: 1 },
};

// ---------- upgrades ---------- bought with coins, gone on a new journey
const UP = {
  might: { cost: 40, grow: 1.6, max: 999 }, haste: { cost: 120, grow: 1.75, max: 25 }, shell: { cost: 30, grow: 1.5, max: 999 }, greed: { cost: 150, grow: 1.7, max: 60 }, crit: { cost: 400, grow: 1.9, max: 20 }, stomp: { cost: 250, grow: 1.8, max: 25 },
};
// the old tree: bought with leaves, kept for good
const TREE = { root: { cost: 2, grow: 1.6, max: 60 }, dew: { cost: 2, grow: 1.7, max: 60 }, seed: { cost: 4, grow: 2.1, max: 12 }, path: { cost: 3, grow: 1.9, max: 12 }, night: { cost: 3, grow: 1.8, max: 8 }, claw: { cost: 3, grow: 1.8, max: 6 } };
const NEW = 30; // the first stage that allows a new journey
const leaves = s => s < NEW ? 0 : Math.floor(6 * 1.05 ** (s - NEW));

const blank = () => ({ coins: 25, gems: 0, leaves: 0, stage: 1, top: 1, ever: 1, best: 1, seen: 1, known: { 1: 1 }, next: 1, slots: SLOTS.map((s, i) => i < 2 ? 1 : 0), bought: {}, up: {}, tree: {}, beast: 'tortoise', own: ['tortoise'], auto: false, trips: 0, felled: {}, rate: 0, count: { kill: 0, boss: 0, merge: 0, buy: 0, feed: 0 } });

function create(g, seed = 1) { const st = { g, seed: seed >>> 0 || 1, t: 0, foes: [], shots: [], pools: [], winds: [], queue: [], ev: [], cd: SLOTS.map(() => .3), jam: SLOTS.map(() => 0), aim: SLOTS.map(() => -Math.PI / 2), stompCd: 0, down: 0, hold: 0, id: 1, act: 0, boost: 0, fury: 0, far: FAR, walk: 0, earned: 0, clock: 0 }; derive(st); st.hp = st.max; begin(st); return st; }
const rnd = st => { let x = st.seed; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; st.seed = x >>> 0; return st.seed / 4294967296; };
const ev = (st, o) => { if (st.ev.length < 400) st.ev.push(o); };
function derive(st) {
  const g = st.g, u = k => g.up[k] || 0, w = k => g.tree[k] || 0, B = BEASTS[g.beast];
  st.might = 1.12 ** u('might') * 1.5 ** w('root') * (1 + (B.might || 0)); st.haste = (1 + u('haste') * .04) * (1 + (B.fast || 0)); st.crit = .04 + u('crit') * .02 + (B.crit || 0);
  const was = st.max; st.max = 100 * 1.13 ** u('shell') * (1 + (B.hp || 0)); if (st.hp !== undefined && was) st.hp *= st.max / was;
  st.greed = (1 + u('greed') * .15) * 1.45 ** w('dew') * (1 + (B.coin || 0)); st.thorn = B.thorn || 0; st.feedUp = 1 + (B.feed || 0); st.stompUp = 1 + u('stomp') * .2; st.pace = 1.1 / (1 + w('claw') * .35);
}
const upCost = (g, k) => Math.ceil(UP[k].cost * UP[k].grow ** (g.up[k] || 0)), treeCost = (g, k) => Math.ceil(TREE[k].cost * TREE[k].grow ** (g.tree[k] || 0));
function upgrade(st, k) { const g = st.g, c = upCost(g, k); if (g.coins < c || (g.up[k] || 0) >= UP[k].max) return false; g.coins -= c; g.up[k] = (g.up[k] || 0) + 1; derive(st); return true; }
function plant(st, k) { const g = st.g, c = treeCost(g, k); if (g.leaves < c || (g.tree[k] || 0) >= TREE[k].max) return false; g.leaves -= c; g.tree[k] = (g.tree[k] || 0) + 1; derive(st); return true; }

// ---------- the board ----------
const open = (g, i) => i < FREE || g.top >= opensAt(i), spare = g => { for (let i = 0; i < SLOTS.length; i++) if (!g.slots[i] && open(g, i)) return i; return -1; };
const sells = g => Math.max(1 + (g.tree.seed || 0), g.best - DEEP), offer = g => make(sells(g), g.next || 0), price = g => { const t = sells(g); return Math.ceil(START * COST ** (t - 1) * MORE ** (g.bought[t] || 0)); };
function put(st, t, i = spare(st.g)) { if (i < 0) return -1; st.g.slots[i] = t; st.cd[i] = .2; st.jam[i] = 0; grown(st, t); return i; }
function grown(st, t) { const g = st.g; g.best = Math.max(g.best, level(t)); if (!g.known[t]) { g.known[t] = 1; g.seen = Object.keys(g.known).length; ev(st, { e: 'new', t }); } }
function buy(st) { const g = st.g, c = price(g), i = spare(g); if (i < 0 || g.coins < c) return -1; const l = sells(g), t = offer(g); g.coins -= c; g.bought[l] = (g.bought[l] || 0) + 1; g.count.buy++; g.next = ((g.next || 0) + 1 + (rnd(st) < .3 ? 1 : 0)) % 3; put(st, t, i); ev(st, { e: 'buy', i, t }); return i; }
function move(st, a, b) { // drag plate a onto plate b
  const S = st.g.slots; if (a === b || !S[a] || !open(st.g, b)) return null;
  if (S[a] === S[b]) { const t = S[a] + 3; S[a] = 0; S[b] = t; st.jam[b] = 0; st.cd[b] = .15; st.g.count.merge++; ev(st, { e: 'merge', i: b, a, t }); grown(st, t); return 'merge'; }
  [S[a], S[b]] = [S[b], S[a]]; [st.jam[a], st.jam[b]] = [st.jam[b], st.jam[a]]; return 'move';
}
const twin = (g, i) => { if (!g.slots[i]) return -1; for (let j = 0; j < SLOTS.length; j++) if (j !== i && g.slots[j] === g.slots[i]) return j; return -1; };
function feed(st, i) { // the beast eats a turret, heals, and burps
  const t = st.g.slots[i]; if (!t || st.g.slots.filter(Boolean).length < 2 || st.down) return false; st.g.slots[i] = 0; st.g.count.feed++; st.hp = Math.min(st.max, st.hp + st.max * .25); const d = power(t) * st.might * 14 * st.feedUp;
  ev(st, { e: 'burp', t }); for (const f of st.foes) { hurt(st, f, d, -1); push(f, 90); } return true;
}
const force = st => { let d = 0; st.g.slots.forEach((t, i) => { if (t && !st.jam[i]) d += power(t) * (SLOTS[i].plate === 'red' ? 1.6 : SLOTS[i].plate === 'blue' ? 1.4 : 1); }); return d * st.might * st.haste; };
function stomp(st) { if (st.stompCd > 0 || st.down) return false; st.stompCd = 14; const d = force(st) * 2.2 * st.stompUp; ev(st, { e: 'stomp' }); for (const f of st.foes) if (H(f.x, f.y) < 330) { hurt(st, f, d * (f.boss ? 1.5 : 1), -1); f.stun = Math.max(f.stun, f.boss ? .3 : .9); push(f, 46); } st.jam.fill(0); return true; }
function push(f, n) { if (f.boss) n *= .15; const q = H(f.x, f.y) || 1; f.x += f.x / q * n; f.y += f.y / q * n; }

// ---------- stages ----------
function begin(st) {
  const g = st.g, s = g.stage, L = LANDS[landOf(s)], at = (s - 1) % LAND + 1; st.queue = []; st.clock = 0; st.boss = null; st.kind = at === LAND ? 'boss' : at === 5 ? 'elite' : '';
  const bugs = L.bugs.slice(0, 1 + Math.min(L.bugs.length - 1, Math.ceil(at / 2) + (roundOf(s) ? 9 : 0))), waves = st.kind === 'boss' ? 2 : 4, size = (3.4 + Math.min(4, s * .07)) * SWARM; let t = .6;
  for (let w = 0; w < waves; w++) {
    let left = size * (.85 + w * .12); const back = s > 2 && rnd(st) < .38, mid = (rnd(st) - .5) * 1.3; const k = bugs[Math.floor(rnd(st) * bugs.length)], k2 = bugs[Math.floor(rnd(st) * bugs.length)];
    for (let i = 0; left > 0 && i < 14 * SWARM; i++) { const q = i % 3 === 2 ? k2 : k; left -= BUG[q].hp ** .75; st.queue.push({ t: t + i * (q === 'mite' ? .16 : .34) / SWARM ** .7, k: q, a: (back ? Math.PI / 2 : -Math.PI / 2) + mid + (rnd(st) - .5) * .7 }); }
    t += 4.2;
  }
  if (st.kind === 'elite') st.queue.push({ t: t - 3, k: bugs[bugs.length - 1], a: -Math.PI / 2, elite: 1 }); if (st.kind === 'boss') st.queue.push({ t: 1.2, k: L.boss, a: -Math.PI / 2, boss: 1 });
  st.queue.sort((a, b) => a.t - b.t); ev(st, { e: 'stage', s, kind: st.kind });
}
function spawn(st, k, x, y, o = {}) {
  const D = o.boss ? BOSS[k] : BUG[k], s = st.g.stage, big = o.boss ? 110 : o.elite ? 9 * D.hp ** .5 : D.hp, few = o.boss || o.elite ? 1 : 1 / SWARM, hp = hpAt(s) * big * few;
  const f = { id: st.id++, k, x, y, hp, max: hp, r: D.r * (o.elite ? 1.9 : 1), v: D.v * (o.elite ? .7 : 1) * (.92 + rnd(st) * .16), d: biteAt(s) * (o.boss ? 5 : (o.elite ? 3 : few) * D.d), fly: D.fly, ai: D.ai, slow: 0, stun: 0, t: rnd(st) * 2, m: 0, n: 0, hit: 0, a: Math.atan2(-y, -x), boss: o.boss, elite: o.elite, worth: coinAt(s) * (o.boss ? 26 : o.elite ? 9 : few * D.hp ** .8) };
  st.foes.push(f); if (o.boss) { st.boss = f; st.rage = -RAGE; ev(st, { e: 'boss', k }); } return f;
}
const cur = st => st.foes.length;

function hurt(st, f, d, i) {
  if (f.dead) return; const c = i >= 0 && rnd(st) < st.crit; if (c) d *= 3; f.hp -= d; f.hit = .1; st.dealt = (st.dealt || 0) + d; if (i >= 0 && (c || (st.t - (f.shown || -1)) > .28)) { f.shown = st.t; ev(st, { e: 'hit', x: f.x, y: f.y - f.r, d, c }); }
  if (f.hp <= 0) { f.dead = true; const g = st.g, gold = i >= 0 && SLOTS[i].plate === 'gold' ? 2 : 1, n = f.worth * st.greed * gold * (st.boost > 0 ? 2 : 1); g.coins += n; st.earned += n; g.count.kill++; ev(st, { e: 'die', x: f.x, y: f.y, k: f.k, n, r: f.r, boss: f.boss, elite: f.elite });
    if (f.boss) { g.count.boss++; const first = g.stage > (g.felled.s || 0); if (first) { g.felled.s = g.stage; const w = 3 + Math.floor(g.stage / 20); g.gems += w; ev(st, { e: 'gems', n: w }); } g.felled[f.k] = (g.felled[f.k] || 0) + 1; for (const o of st.foes) if (o !== f && !o.dead) hurt(st, o, o.hp + 1, -1); }
    const D = BUG[f.k]; if (!f.boss && D.split && !f.kid) for (let j = 0; j < D.split; j++) { const q = spawn(st, 'mite', f.x + (rnd(st) - .5) * 26, f.y + (rnd(st) - .5) * 26); q.kid = 1; } }
}
const area = (st, x, y, r, fn) => { for (const f of st.foes) if (!f.dead && (f.x - x) ** 2 + (f.y - y) ** 2 < (r + f.r) ** 2) fn(f); };
function chill(f, q, t) { if (f.boss) { q = 1 - (1 - q) * .35; } if (!f.slow || q <= f.cold) f.cold = q; f.slow = Math.max(f.slow, t); }

function near(st, x, y, range, skip) { let b = null, m = range * range; for (const f of st.foes) { if (f.dead || (skip && skip.includes(f.id))) continue; const q = (f.x - x) ** 2 + (f.y - y) ** 2 - f.r * f.r; if (q < m) { m = q; b = f; } } return b; }

function fire(st, i, t) {
  const S = SLOTS[i], W = kind(t), D = power(t) * st.might * (S.plate === 'red' ? 1.6 : 1), dmg = D * W.cd / ((W.n || 1) * (W.eff || 1)), range = W.range || 335; const f = near(st, S.x, S.y, range); if (!f || H(f.x, f.y) > st.far - 14) return false;
  const a = Math.atan2(f.y - S.y, f.x - S.x), n = W.n || 1; st.aim[i] = a; const x = S.x + Math.cos(a) * 20, y = S.y + Math.sin(a) * 20;
  if (W.k === 'shot') for (let j = 0; j < n; j++) { const b = a + (n > 1 ? (j - (n - 1) / 2) * .13 : 0), q = H(f.x - x, f.y - y) / W.v, lead = f.stun > 0 ? 0 : f.v * q * .5, b2 = n > 1 ? b : Math.atan2(f.y - Math.sin(Math.atan2(f.y, f.x)) * lead - y, f.x - Math.cos(Math.atan2(f.y, f.x)) * lead - x); st.shots.push({ k: W.id, i, x, y, vx: Math.cos(b2) * W.v, vy: Math.sin(b2) * W.v, r: W.r || 6, d: dmg, p: W.pierce || 1, splash: W.splash, slow: W.slow, life: 1.4, seen: [] }); }
  else if (W.k === 'home') for (let j = 0; j < n; j++) { const b = a + (j - (n - 1) / 2) * .7; st.shots.push({ k: W.id, i, x, y, vx: Math.cos(b) * W.v, vy: Math.sin(b) * W.v, v: W.v, home: 1, r: W.r || 7, d: dmg, p: W.pierce || 1, splash: W.splash, life: 2.6, seen: [] }); }
  else if (W.k === 'boom') st.shots.push({ k: W.id, i, x, y, vx: Math.cos(a) * W.v, vy: Math.sin(a) * W.v, r: 15, d: dmg, p: 99, boom: .75, life: 1.6, seen: [] });
  else if (W.k === 'lob') for (let j = 0; j < n; j++) { const g = j ? near(st, f.x + (rnd(st) - .5) * 160, f.y + (rnd(st) - .5) * 160, 200) || f : f, w = .55 + (W.sky ? j * .16 : 0), e = Math.min(1, w * g.v / (H(g.x, g.y) || 1)); st.shots.push({ k: W.id, i, x, y, x0: x, y0: y, tx: g.x - g.x * e * .8, ty: g.y - g.y * e * .8, lob: w, t: 0, sky: W.sky, d: dmg, splash: W.splash, pool: W.pool, slow: W.slow, life: 9 }); }
  else if (W.k === 'nova') { ev(st, { e: 'nova', x: f.x, y: f.y, r: W.splash, i }); area(st, f.x, f.y, W.splash, o => { hurt(st, o, dmg, i); chill(o, W.slow, 1.2); }); }
  else if (W.k === 'chain') { let o = f, px = x, py = y; const seen = [], pts = [[x, y]]; for (let j = 0; j < W.hop && o; j++) { pts.push([o.x, o.y]); seen.push(o.id); px = o.x; py = o.y; hurt(st, o, dmg * 1.18 * .94 ** j, i); o = near(st, px, py, 120, seen); } ev(st, { e: 'chain', pts, big: W.hop > 4, i }); }
  else if (W.k === 'cone') { ev(st, { e: 'cone', i, a, r: range, id: W.id }); for (const o of st.foes) { if (o.dead) continue; const dx = o.x - S.x, dy = o.y - S.y, q = H(dx, dy); if (q < range + o.r && Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - a), Math.cos(Math.atan2(dy, dx) - a))) < W.wide + o.r / Math.max(q, 1)) hurt(st, o, dmg, i); } }
  else if (W.k === 'beam') { const list = [f]; for (let j = 1; j < n; j++) { const o = near(st, S.x, S.y, range, list.map(q => q.id)); if (o) list.push(o); } list.forEach((o, j) => { const b = Math.atan2(o.y - S.y, o.x - S.x), c = Math.cos(b), s = Math.sin(b); ev(st, { e: 'beam', i, j, a: b, r: range, id: W.id }); for (const q of st.foes) { if (q.dead) continue; const dx = q.x - S.x, dy = q.y - S.y, along = dx * c + dy * s; if (along > 0 && along < range + 20 && Math.abs(dx * s - dy * c) < q.r + 6) hurt(st, q, dmg * (n > 1 && list.length < n ? n / list.length : 1), i); } }); }
  else if (W.k === 'wind') st.winds.push({ i, x, y, a, v: 95, r: 46, d: dmg * .3, life: 3, tick: 0 });
  ev(st, { e: 'fire', i, t, a, k: W.id }); return true;
}

function land(st, s) { // a shot arrives where it was going
  if (s.splash) { ev(st, { e: 'boom', x: s.x, y: s.y, r: s.splash, k: s.k }); if (s.pool) st.pools.push({ x: s.x, y: s.y, r: s.splash, d: s.d / (s.pool / .25), slow: s.slow, life: s.pool, tick: 0, i: s.i }); else area(st, s.x, s.y, s.splash, f => { hurt(st, f, s.d, s.i); if (s.slow) chill(f, s.slow, 1.3); }); }
}
function shots(st, dt) {
  for (const s of st.shots) {
    s.life -= dt; if (s.lob) { s.t += dt; const q = Math.min(1, s.t / s.lob); s.x = s.x0 + (s.tx - s.x0) * q; s.y = s.y0 + (s.ty - s.y0) * q; s.q = q; if (q >= 1) { land(st, s); s.life = 0; } continue; }
    if (s.home) { const f = near(st, s.x, s.y, 260, s.seen); if (f) { const w = Math.atan2(f.y - s.y, f.x - s.x), a = Math.atan2(s.vy, s.vx), t = Math.atan2(Math.sin(w - a), Math.cos(w - a)), b = a + Math.max(-7 * dt, Math.min(7 * dt, t)); s.vx = Math.cos(b) * s.v; s.vy = Math.sin(b) * s.v; } }
    if (s.boom) { s.back = (s.back || 0) + dt; if (s.back > s.boom) { const S = SLOTS[s.i], q = H(S.x - s.x, S.y - s.y); if (!s.home2) { s.home2 = 1; s.seen = []; } if (q < 14) { s.life = 0; continue; } s.vx = (S.x - s.x) / q * 360; s.vy = (S.y - s.y) / q * 360; } else { const k = 1 - dt * 1.1; s.vx *= k; s.vy *= k; } }
    s.x += s.vx * dt; s.y += s.vy * dt; if (H(s.x, s.y) > st.far + 60) { s.life = 0; continue; }
    for (const f of st.foes) { if (f.dead || s.seen.includes(f.id) || (f.x - s.x) ** 2 + (f.y - s.y) ** 2 > (f.r + s.r) ** 2) continue; s.seen.push(f.id); if (s.splash) land(st, s); else hurt(st, f, s.d, s.i); if (--s.p <= 0) { s.life = 0; ev(st, { e: 'spark', x: s.x, y: s.y, k: s.k }); break; } }
  }
  st.shots = st.shots.filter(s => s.life > 0);
  for (const p of st.pools) { p.life -= dt; if ((p.tick -= dt) <= 0) { p.tick = .25; area(st, p.x, p.y, p.r, f => { if (f.fly) return; hurt(st, f, p.d, p.i); chill(f, p.slow, .4); }); } } st.pools = st.pools.filter(p => p.life > 0);
  for (const w of st.winds) { w.life -= dt; const f = near(st, w.x, w.y, 300); if (f) { const b = Math.atan2(f.y - w.y, f.x - w.x); w.x += Math.cos(b) * w.v * dt; w.y += Math.sin(b) * w.v * dt; } if ((w.tick -= dt) <= 0) { w.tick = .15; area(st, w.x, w.y, w.r, o => { hurt(st, o, w.d, w.i); if (!o.boss) { o.x += (w.x - o.x) * .12; o.y += (w.y - o.y) * .12; } }); } } st.winds = st.winds.filter(w => w.life > 0);
}

function bite(st, d, f) { if (st.down || st.god) return; if (st.boss && st.rage > 0) d *= 2 ** (st.rage / 8); st.hp -= d; ev(st, { e: 'bite', d, x: f ? f.x : 0, y: f ? f.y : 0 }); if (f && st.thorn && !f.dead) hurt(st, f, force(st) * .25, -1); if (st.hp <= 0) fall(st); }
function jam(st, n, t, x, y) { const all = SLOTS.map((s, i) => i).filter(i => st.g.slots[i]), full = all.filter(i => !st.jam[i]); n = Math.min(n, Math.floor(all.length / 3) - (all.length - full.length)); /* never more than a third of the board at once */ for (let j = 0; j < n && full.length > 1; j++) { const i = full.splice(Math.floor(rnd(st) * full.length), 1)[0]; st.jam[i] = t; ev(st, { e: 'web', i, x, y }); } }
function fall(st) { const g = st.g; st.hp = 0; st.down = 2.6; st.failed = g.stage; ev(st, { e: 'down', s: g.stage }); st.queue = []; st.boss = null; for (const f of st.foes) f.flee = 1; }
function rise(st) { // stand up in the same fight (after an ad)
  if (!st.failed) return false; st.g.stage = st.failed; st.failed = 0; st.hold = 0; st.down = 0; st.hp = st.max; st.fury = 12; st.foes = []; begin(st); return true;
}
function crawl(st, f, dt) {
  const q = H(f.x, f.y) || 1, slow = f.slow > 0 ? f.cold : 1, D = f.boss ? BOSS[f.k] : BUG[f.k]; f.t += dt; f.hit = Math.max(0, f.hit - dt); if (f.slow > 0) f.slow -= dt;
  if (f.flee) { f.x += f.x / q * 260 * dt; f.y += f.y / q * 260 * dt; f.a = Math.atan2(f.y, f.x); if (q > st.far + 40) f.dead = true; return; }
  if (f.stun > 0) { f.stun -= dt; return; }
  const edge = SHELL + f.r * .7, go = (tx, ty, v) => { const d = H(tx - f.x, ty - f.y) || 1, w = Math.min(v * slow * dt, d); f.x += (tx - f.x) / d * w; f.y += (ty - f.y) / d * w; const a = Math.atan2(ty - f.y, tx - f.x); if (d > 2) f.a += Math.atan2(Math.sin(a - f.a), Math.cos(a - f.a)) * Math.min(1, dt * 8); };
  const face = () => { const a = Math.atan2(-f.y, -f.x); f.a += Math.atan2(Math.sin(a - f.a), Math.cos(a - f.a)) * Math.min(1, dt * 6); };
  const chew = every => { face(); if ((f.m -= dt * slow) <= 0) { f.m = every; f.lunge = .18; bite(st, f.d, f); } }; if (f.lunge > 0) f.lunge -= dt;
  switch (f.ai) {
    case 'sting': if (q > 235) go(0, 0, f.v); else { face(); if ((f.m -= dt * slow) <= 0) { f.m = 1.7; ev(st, { e: 'sting', x: f.x, y: f.y }); bite(st, f.d); } } return;
    case 'hop': if (q <= edge) return chew(1.1); f.m -= dt; if (f.m <= 0) { f.m = .95; f.leap = .4; } if (f.leap > 0) { f.leap -= dt; go(0, 0, f.v * 3); } else face(); return;
    case 'web': if (q > 262) go(0, 0, f.v); else { if ((f.n -= dt * slow) <= 0) { f.n = 6.5; jam(st, 1, 5, f.x, f.y); } if (q > edge) go(0, 0, f.v * .55); else chew(1.2); } return;
    case 'stink': if (q > edge) return go(0, 0, f.v); ev(st, { e: 'stink', x: f.x, y: f.y }); jam(st, 2, 4, f.x, f.y); bite(st, f.d * 2, f); f.dead = true; return;
    case 'heal': if ((f.n -= dt) <= 0) { f.n = 1; area(st, f.x, f.y, 90, o => { if (o !== f && o.hp < o.max && !o.boss) o.hp = Math.min(o.max, o.hp + o.max * .1 / SWARM); }); ev(st, { e: 'heal', x: f.x, y: f.y }); } if (q > 200) go(0, 0, f.v); else if ((f.m -= dt) <= 0) { f.m = 1.5; bite(st, f.d); } return;
    case 'ram': if (f.ram > 0) { f.ram -= dt; go(0, 0, 330); if (H(f.x, f.y) <= edge) { f.ram = 0; f.n = 3.4; bite(st, f.d * 1.6, f); ev(st, { e: 'ram', x: f.x, y: f.y }); push(f, 700); } return; } if (f.wind > 0) { face(); if ((f.wind -= dt) <= 0) f.ram = 1.2; return; } if (q > 300) go(0, 0, f.v * 1.6); else { face(); if ((f.n -= dt * slow) <= 0) { f.wind = .8; ev(st, { e: 'warn', x: f.x, y: f.y }); } } return;
    case 'brood': if (q > 285) go(0, 0, f.v * 1.5); else { face(); if ((f.n -= dt * slow) <= 0) { f.n = 3.2; for (let j = 0; j < 4; j++) spawn(st, 'ant', f.x + (rnd(st) - .5) * 70, f.y + (rnd(st) - .5) * 70).kid = 1; ev(st, { e: 'lay', x: f.x, y: f.y }); } if ((f.m -= dt) <= 0) { f.m = 2; ev(st, { e: 'sting', x: f.x, y: f.y }); bite(st, f.d * .4); } } return;
    case 'orbit': { const a = Math.atan2(f.y, f.x) + dt * .55 * slow; if (q > 268) go(0, 0, f.v * 1.4); else { f.x += (Math.cos(a) * 262 - f.x) * Math.min(1, dt * 2); f.y += (Math.sin(a) * 262 - f.y) * Math.min(1, dt * 2); face(); if ((f.m -= dt * slow) <= 0) { f.m = 1.1; ev(st, { e: 'sting', x: f.x, y: f.y }); bite(st, f.d * .42); } } return; }
    case 'webs': if (q > 270) go(0, 0, f.v * 1.5); else { if ((f.n -= dt * slow) <= 0) { f.n = 5; jam(st, 4, 4, f.x, f.y); } if (q > edge) go(0, 0, f.v * .35); else chew(1.1); } return;
    case 'slash': if (f.ram > 0) { f.ram -= dt; go(0, 0, 420); if (H(f.x, f.y) <= edge) { bite(st, f.d * .7, f); ev(st, { e: 'slash', x: f.x, y: f.y }); if (--f.k3 <= 0) { f.ram = 0; f.n = 2.6; push(f, 800); } else { push(f, 260); } } return; } if (q > 300) go(0, 0, f.v * 1.6); else { face(); if ((f.n -= dt * slow) <= 0) { f.k3 = 3; f.ram = 2; ev(st, { e: 'warn', x: f.x, y: f.y }); } } return;
    case 'acid': if (q > 275) go(0, 0, f.v * 1.5); else { if (q > edge) go(0, 0, f.v * .3); else face(); if ((f.n -= dt * slow) <= 0) { f.n = 3.6; jam(st, 2, 3, f.x, f.y); ev(st, { e: 'spit', x: f.x, y: f.y }); bite(st, f.d * .8); } } return;
    case 'coil': { const a = Math.atan2(f.y, f.x), r = Math.max(edge + 6, q - dt * 26); if (q > 300) return go(0, 0, f.v * 1.4); const b = a + dt * .75 * slow; const nx = Math.cos(b) * r, ny = Math.sin(b) * r; f.a = Math.atan2(ny - f.y, nx - f.x); f.x = nx; f.y = ny; if (r <= edge + 8 && (f.m -= dt * slow) <= 0) { f.m = .8; bite(st, f.d * .45, f); } (f.trail ||= []).unshift([f.x, f.y]); if (f.trail.length > 90) f.trail.pop(); return; }
    case 'dust': if (q > 265) go(0, 0, f.v * 1.5); else { face(); f.x += Math.cos(f.t * .9) * 26 * dt; f.y += Math.sin(f.t * 1.3) * 26 * dt; if ((f.n -= dt * slow) <= 0) { f.n = 5; jam(st, 3, 3, f.x, f.y); spawn(st, 'moth', f.x + 50, f.y).kid = 1; spawn(st, 'moth', f.x - 50, f.y).kid = 1; ev(st, { e: 'dust', x: f.x, y: f.y }); } if ((f.m -= dt) <= 0) { f.m = 1.6; bite(st, f.d * .5); } } return;
    default: if (q > edge) go(0, 0, f.v); else chew(1);
  }
}

function next(st) { // the stage is clear
  const g = st.g, s = g.stage; st.hp = Math.min(st.max, st.hp + st.max * .35); if (st.hold) { if (--st.hold.n <= 0) { g.stage = st.hold.s; st.hold = 0; st.hp = st.max; } } else { g.stage = s + 1; if (g.stage > g.top) { g.top = g.stage; const i = ORDER.findIndex(j => opensAt(j) === g.top); if (i >= 0) ev(st, { e: 'open', i: ORDER[i] }); } g.ever = Math.max(g.ever, g.top); }
  ev(st, { e: 'clear', s }); begin(st);
}
const push2 = st => { if (st.hold) { st.g.stage = st.hold.s; st.hold = 0; st.hp = st.max; st.foes = []; begin(st); } }; // "I'm ready": back to the stage that was lost

function helper(st) { // the small crab that buys and joins while nobody looks
  const g = st.g; for (let i = 0; i < SLOTS.length; i++) { if (!g.slots[i]) continue; const j = twin(g, i); if (j >= 0) { const [a, b] = SLOTS[i].plate || (!SLOTS[j].plate && SLOTS[i].ring <= SLOTS[j].ring) ? [j, i] : [i, j]; move(st, a, b); return; } }
  if (spare(g) >= 0) { if (g.coins >= price(g)) buy(st); return; }
  let w = -1; for (let i = 0; i < SLOTS.length; i++) if (g.slots[i] && (w < 0 || level(g.slots[i]) < level(g.slots[w]))) w = i; if (w >= 0) g.slots[w] = 0, ev(st, { e: 'toss', i: w }); // the weakest one makes room
}

function step(st, dt) {
  const g = st.g; st.t += dt; st.clock += dt; if (st.boost > 0) st.boost -= dt; if (st.fury > 0) st.fury -= dt; if (st.stompCd > 0) st.stompCd -= dt; st.walk = st.boss || st.down ? Math.max(0, st.walk - dt * 2) : Math.min(1, st.walk + dt * 1.4);
  if (st.down > 0) { st.down -= dt; for (const f of st.foes) crawl(st, f, dt); st.foes = st.foes.filter(f => !f.dead); if (st.down <= 0) { st.down = 0; st.hp = st.max; st.foes = []; g.stage = Math.max(1, st.failed - 1); if ((g.stage - 1) % LAND === LAND - 1) g.stage = st.failed; st.hold = g.stage < st.failed ? { s: st.failed, n: 3 } : 0; begin(st); } return; }
  while (st.queue.length && st.queue[0].t <= st.clock) { const o = st.queue.shift(); spawn(st, o.k, Math.cos(o.a) * st.far * (Math.abs(Math.cos(o.a)) > .8 ? .8 : 1), Math.sin(o.a) * st.far, o); }
  if (st.boss) { const was = st.rage; st.rage += dt; if (was <= 0 && st.rage > 0) ev(st, { e: 'rage' }); }
  for (const f of st.foes) if (!f.dead) crawl(st, f, dt);
  const q = st.haste * (st.fury > 0 ? 2 : 1); for (let i = 0; i < SLOTS.length; i++) { const t = g.slots[i]; if (st.jam[i] > 0) { st.jam[i] = Math.max(0, st.jam[i] - dt); continue; } if (!t) continue; st.cd[i] -= dt * q * (SLOTS[i].plate === 'blue' ? 1.4 : 1); if (st.cd[i] <= 0) st.cd[i] = fire(st, i, t) ? kind(t).cd + Math.max(-dt, st.cd[i]) : .08; }
  shots(st, dt); st.foes = st.foes.filter(f => !f.dead);
  if (!st.queue.length && !st.down && (st.kind ? !st.foes.length : st.foes.length < 2)) next(st);
  if (st.lull === undefined || st.t - st.lull >= 20) { if (st.lull !== undefined) { const r = st.earned / (st.t - st.lull); g.rate = g.rate ? g.rate * .6 + r * .4 : r; } st.earned = 0; st.lull = st.t; }
  if (g.auto && (st.act -= dt) <= 0) { st.act = st.pace; helper(st); if (st.foes.length > 5 && st.stompCd <= 0 && rnd(st) < .3) stomp(st); }
}

// ---------- between journeys ----------
function journey(st) { const g = st.g, n = leaves(g.top); if (!n) return 0; g.leaves += n; g.trips++; Object.assign(g, { coins: 25, stage: 1 + (g.tree.path || 0) * 5, bought: {}, up: {}, rate: 0 }); const t = 1 + (g.tree.seed || 0); g.top = g.stage; g.best = t; g.next = 1; g.slots = SLOTS.map((s, i) => i < 2 ? make(t, 0) : 0); grown(st, make(t, 0)); g.coins = 25 * COST ** (t - 1); Object.assign(st, { foes: [], shots: [], pools: [], winds: [], hold: 0, down: 0, failed: 0 }); derive(st); st.hp = st.max; begin(st); return n; }
const nightCap = g => 4 + (g.tree.night || 0) * 2, night = (g, hours) => Math.floor(g.rate * 3600 * Math.min(hours, nightCap(g)) * .22 * (1 + (g.tree.night || 0) * .25) * (1 + (BEASTS[g.beast].night || 0)));

return { TAU, SHELL, FAR, LAND, HEAD, SLOTS, FREE, T, TOP, BUG, BOSS, LANDS, BEASTS, UP, TREE, NEW, blank, create, step, derive, upCost, treeCost, upgrade, plant, open, opensAt, spare, sells, offer, level, family, make, price, put, buy, move, twin, feed, stomp, force, power, kind, metal, landOf, roundOf, hpAt, coinAt, leaves, journey, night, nightCap, rise, ready: push2, begin, spawn, jam, hurt, helper, cur };
})();
if (typeof module !== 'undefined') module.exports = SIM;
