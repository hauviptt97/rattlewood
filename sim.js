// Rattlewood: the rules. No drawing, no clock, no Math.random: the same seed and the same input give the same night.
// One unit is one pixel of the art. The player stands in an endless field; everything else comes to them.
const SIM = (() => {
  const TAU = Math.PI * 2, H = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  // ---------- monsters ----------
  const KIND = {
    zombie:   { hp: 9, v: 24, d: 7, r: 6, xp: 1 },
    bat:      { hp: 5, v: 40, d: 5, r: 5, xp: 1, ai: 'flit', fly: 1 },
    skel:     { hp: 16, v: 26, d: 8, r: 6, xp: 2 },
    ghost:    { hp: 14, v: 31, d: 8, r: 6, xp: 2, fly: 1 },
    slime:    { hp: 28, v: 18, d: 8, r: 7, xp: 2, split: 'slimelet' },
    slimelet: { hp: 8, v: 27, d: 5, r: 4, xp: 1 },
    archer:   { hp: 12, v: 25, d: 6, r: 6, xp: 3, ai: 'shoot', shot: 'arrow' },
    knight:   { hp: 70, v: 17, d: 13, r: 7, xp: 6, heavy: 1 },
    spider:   { hp: 13, v: 43, d: 7, r: 6, xp: 2, ai: 'burst' },
    pumpkin:  { hp: 20, v: 37, d: 20, r: 7, xp: 3, ai: 'fuse' },
    shroom:   { hp: 32, v: 14, d: 8, r: 7, xp: 3, spore: 1 },
    wolf:     { hp: 23, v: 33, d: 10, r: 7, xp: 3, ai: 'lunge' },
    frost:    { hp: 24, v: 28, d: 10, r: 6, xp: 2 },
    wisp:     { hp: 17, v: 26, d: 9, r: 5, xp: 3, ai: 'shoot', shot: 'ice', fly: 1 },
    yeti:     { hp: 115, v: 19, d: 16, r: 9, xp: 8, heavy: 1 },
    mummy:    { hp: 30, v: 21, d: 9, r: 6, xp: 3 },
    scarab:   { hp: 11, v: 42, d: 6, r: 5, xp: 1, ai: 'burst' },
    imp:      { hp: 16, v: 29, d: 8, r: 6, xp: 3, ai: 'shoot', shot: 'ember' },
    crab:     { hp: 36, v: 27, d: 10, r: 7, xp: 3, ai: 'side' },
    // the ones that shoot: n bolts, arc between them, bv how fast they fly, cd between shots; lob lands where you stand
    slinger:  { hp: 11, v: 28, d: 6, r: 6, xp: 3, ai: 'shoot', shot: 'rock', bv: 86, cd: 3.2 },
    toad:     { hp: 26, v: 21, d: 9, r: 7, xp: 4, ai: 'shoot', lob: 18, cd: 3.4 },
    witch:    { hp: 19, v: 25, d: 7, r: 6, xp: 4, ai: 'shoot', shot: 'hex', n: 3, arc: .32, bv: 72, cd: 3.8 },
    gazer:    { hp: 24, v: 23, d: 7, r: 7, xp: 4, ai: 'shoot', shot: 'tear', n: 7, arc: Math.PI * 2 / 7, bv: 54, cd: 4.4, fly: 1 },
    // beyond the wood
    raven:    { hp: 26, v: 34, d: 10, r: 6, xp: 3, ai: 'lunge', fly: 1 },
    golem:    { hp: 165, v: 15, d: 19, r: 9, xp: 10, heavy: 1 },
    jelly:    { hp: 30, v: 26, d: 10, r: 6, xp: 3, ai: 'flit', fly: 1 },
    moth:     { hp: 14, v: 42, d: 7, r: 5, xp: 2, ai: 'flit', fly: 1 },
    boar:     { hp: 44, v: 28, d: 10, r: 7, xp: 5, ai: 'lunge' },
    puppet:   { hp: 30, v: 39, d: 9, r: 6, xp: 3, ai: 'burst' },
    seer:     { hp: 26, v: 24, d: 6, r: 6, xp: 4, ai: 'shoot', shot: 'rune', n: 5, arc: .22, bv: 76, cd: 4 },
    mole:     { hp: 34, v: 20, d: 11, r: 7, xp: 4, ai: 'shoot', lob: 25, cd: 3.4 },
  };
  // hp is a share of what a boss arriving at that moment should have. The second row wears another coat and fights another way.
  const BOSS = {
    mort:     { hp: 1, v: 24, d: 15, r: 15, atk: ['charge', 'slam', 'summon'], call: 'zombie', bolt: 'bone' },
    choir:    { hp: .9, v: 18, d: 14, r: 13, atk: ['ring', 'summon', 'fan'], call: 'skel', bolt: 'bone' },
    nan:      { hp: .95, v: 28, d: 15, r: 13, atk: ['blink', 'spiral', 'rain', 'summon'], call: 'ghost', bolt: 'soul', fly: 1 },
    rind:     { hp: 1, v: 24, d: 16, r: 16, atk: ['leap', 'bombs', 'ring'], call: 'pumpkin', bolt: 'seed' },
    weaver:   { hp: .95, v: 30, d: 15, r: 15, atk: ['web', 'charge', 'summon', 'fan'], call: 'spider', bolt: 'venom' },
    oak:      { hp: 1.15, v: 15, d: 18, r: 17, atk: ['roots', 'spiral', 'rain', 'summon'], call: 'shroom', bolt: 'leaf' },
    grumble:  { hp: 1.05, v: 25, d: 17, r: 16, atk: ['charge', 'leap', 'fan'], call: 'frost', bolt: 'snow' },
    warden:   { hp: 1.1, v: 22, d: 18, r: 14, atk: ['lines', 'charge', 'ring'], call: 'skel', bolt: 'ember' },
    king:     { hp: 1.1, v: 24, d: 18, r: 15, atk: ['lines', 'spiral', 'blink', 'rain', 'summon', 'ring'], call: 'frost', bolt: 'ice', fly: 1 },
    mort2:    { hp: 1.05, v: 25, d: 16, r: 15, atk: ['slam', 'web', 'charge', 'summon'], call: 'slime', bolt: 'venom' },
    choir2:   { hp: .95, v: 20, d: 15, r: 13, atk: ['spiral', 'ring', 'rain', 'summon'], call: 'ghost', bolt: 'soul' },
    nan2:     { hp: 1, v: 29, d: 16, r: 13, atk: ['blink', 'bombs', 'fan', 'summon'], call: 'spider', bolt: 'seed', fly: 1 },
    rind2:    { hp: 1.05, v: 25, d: 17, r: 16, atk: ['leap', 'web', 'bombs', 'spiral'], call: 'slime', bolt: 'venom' },
    weaver2:  { hp: 1, v: 31, d: 16, r: 15, atk: ['charge', 'lines', 'web', 'ring'], call: 'spider', bolt: 'ice' },
    oak2:     { hp: 1.15, v: 16, d: 18, r: 17, atk: ['roots', 'bombs', 'ring', 'summon'], call: 'shroom', bolt: 'seed' },
    grumble2: { hp: 1.1, v: 26, d: 18, r: 16, atk: ['leap', 'bombs', 'charge', 'fan'], call: 'imp', bolt: 'ember' },
    warden2:  { hp: 1.15, v: 23, d: 18, r: 14, atk: ['charge', 'lines', 'rain', 'ring'], call: 'mummy', bolt: 'bone' },
    king2:    { hp: 1.15, v: 25, d: 19, r: 15, atk: ['lines', 'ring', 'blink', 'spiral', 'bombs'], call: 'wisp', bolt: 'ice', fly: 1 },
    heart:    { hp: 1.35, v: 17, d: 20, r: 17, atk: ['roots', 'spiral', 'bombs', 'web', 'rain', 'summon', 'lines'], call: 'ghost', bolt: 'soul' },
    tick:     { hp: 1.1, v: 23, d: 18, r: 15, atk: ['slam', 'lines', 'charge', 'ring'], call: 'puppet', bolt: 'cog' },
    kraken:   { hp: 1.15, v: 17, d: 18, r: 17, atk: ['roots', 'rain', 'spiral', 'summon'], call: 'jelly', bolt: 'ink' },
    crow:     { hp: 1, v: 26, d: 15, r: 15, atk: ['fan', 'charge', 'leap', 'summon'], call: 'raven', bolt: 'plume', fly: 1 },
    tick2:    { hp: 1.2, v: 25, d: 19, r: 15, atk: ['charge', 'bombs', 'slam', 'lines'], call: 'puppet', bolt: 'ember' },
    kraken2:  { hp: 1.2, v: 18, d: 19, r: 17, atk: ['web', 'spiral', 'roots', 'ring'], call: 'jelly', bolt: 'ice' },
    crow2:    { hp: 1.05, v: 27, d: 16, r: 15, atk: ['blink', 'fan', 'rain', 'charge', 'summon'], call: 'raven', bolt: 'soul', fly: 1 },
    moon:     { hp: 1.4, v: 17, d: 20, r: 18, atk: ['lines', 'spiral', 'rain', 'blink', 'bombs', 'ring', 'summon'], call: 'moth', bolt: 'spark', fly: 1 },
  };

  // who shoots in each place; the first two maps of a place only use the first name
  const GUNNERS = ['slinger archer', 'slinger toad', 'wisp slinger', 'archer gazer', 'toad witch', 'toad wisp', 'archer gazer', 'slinger witch', 'gazer wisp', 'imp witch', 'witch archer', 'toad archer', 'toad gazer', 'imp archer', 'witch toad', 'wisp gazer', 'gazer imp', 'witch slinger', 'gazer wisp witch', 'witch gazer imp',
    'archer seer', 'seer slinger', 'mole wisp', 'archer mole', 'seer witch', 'wisp seer', 'seer gazer', 'imp mole', 'mole seer', 'seer witch', 'gazer seer', 'toad mole', 'imp seer', 'archer seer', 'wisp gazer', 'imp mole', 'seer mole', 'wisp mole', 'seer gazer', 'seer mole gazer'];
  // two bosses at once: one that runs at you, one that shoots from far off
  const NEARS = ['mort', 'rind', 'weaver', 'grumble', 'warden', 'mort2', 'rind2', 'weaver2', 'grumble2', 'warden2', 'tick', 'crow', 'tick2'], FARS = ['choir', 'nan', 'oak', 'king', 'choir2', 'nan2', 'oak2', 'king2', 'kraken', 'kraken2', 'crow2', 'moon'];
  const CLOSE = ['charge', 'slam', 'leap', 'web'], AWAY = ['fan', 'ring', 'spiral', 'rain', 'bombs', 'lines'];

  // ---------- places ---------- who: from the most common to the nastiest; the first maps of a place only use the front of the list
  const AREAS = [
    { who: 'zombie bat skel slime ghost knight', mid: 'mort', last: 'choir', props: 'grave5 cross4 grave5 tomb10 deadtree5 stone6' },
    { who: 'zombie spider bat wolf shroom pumpkin', mid: 'rind', last: 'weaver', props: 'redtree6 redtree6 oaktree6 stump6 stone6 bush7' },
    { who: 'frost bat wolf wisp ghost yeti', mid: 'grumble', last: 'king', props: 'pine6 pine6 snowstone7 snowstump6 icerock6 pine6' },
    { who: 'mummy scarab skel crab archer knight', mid: 'mort2', last: 'warden2', props: 'cactus5 cactus5 pillar6 stone6 tomb10 cactus5', flock: 'scarab' },
    { who: 'shroom slime bat spider ghost wisp', mid: 'rind2', last: 'oak2', props: 'bigshroom6 bigshroom6 stump6 crystal6 bigshroom6 bush7' },
    { who: 'zombie slime bat crab wisp ghost', mid: 'mort2', last: 'nan', props: 'deadtree5 stump6 bush7 deadtree5 stone6 bigshroom6' },
    { who: 'skel bat archer slime knight ghost', mid: 'choir', last: 'warden', props: 'pillar6 stone6 tomb10 pillar6 stone6 grave5' },
    { who: 'zombie bat pumpkin wolf spider slime', mid: 'nan2', last: 'rind', props: 'gourd6 hay7 gourd6 hay7 oaktree6 stump6' },
    { who: 'spider bat wisp skel knight ghost', mid: 'warden', last: 'weaver2', props: 'crystal6 crystal6 icerock6 stone6 crystal6 pillar6' },
    { who: 'imp skel slime bat knight pumpkin', mid: 'warden2', last: 'grumble2', props: 'lavarock7 lavarock7 stone6 deadtree5 lavarock7 pillar6', flock: 'imp' },
    { who: 'ghost skel bat archer zombie knight', mid: 'choir', last: 'choir2', props: 'grave5 tomb10 cross4 darktree5 pillar6 grave5' },
    { who: 'wolf bat spider ghost archer shroom', mid: 'weaver', last: 'nan2', props: 'pinktree6 pinktree6 bamboo6 bamboo6 stone6 pinktree6' },
    { who: 'crab scarab slime bat skel wisp', mid: 'grumble', last: 'mort2', props: 'coral6 stone6 coral6 pillar6 cactus5 coral6', flock: 'scarab' },
    { who: 'imp knight skel scarab archer ghost', mid: 'mort', last: 'warden', props: 'pillar6 lavarock7 hay7 stone6 pillar6 stump6', flock: 'scarab' },
    { who: 'zombie shroom spider slime pumpkin ghost', mid: 'oak', last: 'rind2', props: 'deadtree5 bigshroom6 stump6 bush7 oaktree6 deadtree5' },
    { who: 'wolf wisp bat frost ghost yeti', mid: 'grumble', last: 'king2', props: 'icerock6 pine6 stone6 pillar6 icerock6 darktree5' },
    { who: 'mummy imp scarab wisp crab knight', mid: 'choir2', last: 'weaver2', props: 'cactus5 crystal6 pillar6 crystal6 lavarock7 cactus5', flock: 'scarab' },
    { who: 'zombie wolf bat pumpkin ghost knight', mid: 'rind', last: 'oak', props: 'redtree6 hay7 redtree6 gourd6 grave5 redtree6' },
    { who: 'ghost skel wisp bat yeti knight', mid: 'nan', last: 'king', props: 'darktree5 stone6 tomb10 darktree5 crystal6 pillar6' },
    { who: 'zombie ghost wolf imp yeti knight', mid: 'king2', last: 'heart', props: 'darktree5 grave5 darktree5 bigshroom6 tomb10 darktree5' },
    // beyond the wood: every place has weather of its own (haz)
    { who: 'zombie bat moth skel boar knight', mid: 'crow', last: 'tick', props: 'lamppost4 stone6 lamppost4 hay7 tomb10 deadtree5', haz: 'fog' },
    { who: 'puppet skel moth slime knight golem', mid: 'warden', last: 'tick', props: 'gear7 gear7 pillar6 stone6 lavarock7 gear7', haz: 'haste' },
    { who: 'slime jelly crab scarab ghost golem', mid: 'mort2', last: 'kraken', props: 'kelp5 coral6 kelp5 stone6 coral6 anchor6', haz: 'mire', flock: 'jelly' },
    { who: 'bat raven wolf skel boar ghost', mid: 'grumble', last: 'crow', props: 'deadtree5 stone6 icerock6 cross4 deadtree5 pillar6', haz: 'wind', flock: 'raven' },
    { who: 'moth puppet bat ghost wisp spider', mid: 'nan2', last: 'crow2', props: 'bamboo6 bamboo6 stump6 pinktree6 bamboo6 stone6', haz: 'crowd', flock: 'moth' },
    { who: 'skel frost jelly wisp ghost golem', mid: 'choir2', last: 'kraken2', props: 'snowstone7 crystal6 icerock6 pillar6 snowstone7 anchor6', haz: 'wind' },
    { who: 'ghost jelly moth puppet knight wisp', mid: 'kraken', last: 'nan', props: 'pillar6 tomb10 kelp5 pillar6 statue5 statue5', haz: 'fog' },
    { who: 'wolf bat boar wisp raven golem', mid: 'king2', last: 'grumble2', props: 'stone6 hay7 lamppost4 deadtree5 stone6 icerock6', haz: 'meteor', flock: 'raven' },
    { who: 'puppet slime pumpkin bat moth golem', mid: 'rind', last: 'tick2', props: 'gear7 gourd6 hay7 lamppost4 gear7 stump6', haz: 'giants' },
    { who: 'bat ghost moth raven skel knight', mid: 'crow', last: 'choir2', props: 'darktree5 lamppost4 statue5 tomb10 darktree5 grave5', haz: 'fog', flock: 'moth' },
    { who: 'moth jelly bat wisp raven ghost', mid: 'oak', last: 'king', props: 'crystal6 snowstone7 statue5 crystal6 pinktree6 snowstone7', haz: 'wind', flock: 'moth' },
    { who: 'crab jelly skel slime puppet golem', mid: 'warden2', last: 'kraken', props: 'anchor6 anchor6 lamppost4 stone6 gear7 kelp5', haz: 'mire', flock: 'jelly' },
    { who: 'imp wisp frost ghost raven golem', mid: 'choir', last: 'weaver2', props: 'lavarock7 crystal6 darktree5 lavarock7 icerock6 stone6', haz: 'meteor', flock: 'imp' },
    { who: 'skel zombie knight moth boar ghost', mid: 'oak2', last: 'warden2', props: 'deadtree5 tomb10 grave5 darktree5 cross4 statue5', haz: 'crowd' },
    { who: 'jelly frost ghost moth wisp yeti', mid: 'king', last: 'crow2', props: 'icerock6 kelp5 pinktree6 crystal6 icerock6 stone6', haz: 'haste', flock: 'jelly' },
    { who: 'zombie imp pumpkin boar puppet golem', mid: 'tick2', last: 'oak2', props: 'lavarock7 deadtree5 gourd6 lavarock7 statue5 stump6', haz: 'meteor', flock: 'imp' },
    { who: 'spider moth skel wisp knight golem', mid: 'weaver', last: 'tick', props: 'crystal6 gear7 stone6 crystal6 pillar6 crystal6', haz: 'giants' },
    { who: 'frost wolf raven ghost boar yeti', mid: 'king2', last: 'grumble', props: 'pine6 snowstone7 redtree6 pine6 icerock6 redtree6', haz: 'wind', flock: 'raven' },
    { who: 'ghost puppet skel knight raven golem', mid: 'choir2', last: 'choir', props: 'statue5 cross4 pillar6 statue5 lamppost4 tomb10', haz: 'haste' },
    { who: 'moth puppet raven jelly boar golem', mid: 'kraken2', last: 'moon', props: 'statue5 crystal6 darktree5 gear7 statue5 crystal6', haz: 'meteor', flock: 'moth' },
  ].map((A, i) => ({ ...A, gun: GUNNERS[i].split(' '), who: A.who.split(' '), props: A.props.split(' ').map(p => [p.replace(/\d+$/, ''), +p.match(/\d+$/)[0]]) }));
  const HAZ = ['fog', 'wind', 'mire', 'meteor', 'crowd', 'giants', 'haste'], hz = (st, k) => AREAS[st.area].haz === k || st.extra.includes(k); // weather: from the place, or added to one special night
  const MAPS = 5, LEN = 180, OLD = 100, ALL = AREAS.length * MAPS; // five maps to a place, three minutes to a map
  const PACE = 300 / LEN, age = st => st.t * PACE; // the night was written for five minutes: everything that grows with time runs this much faster
  const DIFFS = {
    easy:   { hp: .85, d: .78, n: .88, v: .94, coin: .8 },
    normal: { hp: 1.28, d: 1.25, n: 1.14, v: 1.05, coin: 1, push: .7 },
    hard:   { hp: 2.05, d: 1.95, n: 1.2, v: 1.09, coin: 1.3, mid: .3, push: .45 },
    hell:   { hp: 2.65, d: 2.1, n: 1.25, v: 1.13, coin: 1.7, mid: .65, push: .2 },
  };
  const every30 = [22, 34, 46, 58, 66, 78, 90, 102, 116, 130];
  const MIX = ['0001', '0012', '0112', '0023', '0132', '00123', '002413', '01234', '0001342', '0012453'];
  const steps = (a, b, by) => { const o = []; for (let t = a; t <= b; t += by) o.push(t); return o; };
  // Each of the five maps in a place has its own trouble: a plain one, flocks, two bosses at once, big ones, and the boss. On top of that a pack of big ones comes every thirty seconds.
  const TROUBLE = [
    { elite: [42, 118], ring: [84, 142], flock: [22, 52, 108, 164], boss: [[100, 'mid']] },
    { elite: [50, 126], ring: [82], flock: steps(18, 172, 12), boss: [[106, 'mid']] },
    { elite: [48, 126], ring: [38, 76, 142], flock: [22, 68, 134, 164], boss: [[100, 'pair']] },
    { elite: steps(24, 172, 20), ring: [78, 142], flock: [18, 52, 100, 160], boss: [[106, 'mid']] },
    { elite: [36, 104], ring: [48, 98], flock: [18, 42, 82, 112], boss: [[64, 'mid'], [134, 'last']] },
  ];
  const FAR = .24;
  function plan({ mode, area, map, diff }) {
    const D = DIFFS[diff], m0 = mode === 'endless' ? area * 2 : area * MAPS + map, m = m0 < OLD ? m0 : OLD * .88 + (m0 - OLD) * FAR; // how far along the road this is; the second hundred starts a little lower and climbs slower, because the weather does its share
    const hump = (D.mid || 0) * Math.sin(Math.PI * Math.min(m0, OLD) / OLD) ** 2; // by the middle of the road the upgrades are bought: Hard and Hell push back there
    const push = 1 + (D.push || 0) * Math.min(1, m / 9); // evolving by card makes the hero strong early, so the places after the first few maps push back
    const P = { hp: D.hp * push * (1 + hump) * (1 + m * .05 + m * m * .0009), d: D.d * (1 + (push - 1) * .6) * (1 + hump / 2) * (1 + m * .034), n: D.n * (1 + m * .0012), v: D.v, coin: D.coin * (1 + m * .005) };
    if (mode === 'endless') return { ...P, elite: steps(38, 7200, 30), ring: steps(50, 7200, 36), flock: steps(18, 7200, 23), rush: steps(30, 7200, 30), boss: steps(74, 7200, 70).map((t, i) => [t, i % 3 === 2 ? 'pair' : i % 2 ? 'last' : 'mid']) };
    return { ...P, ...TROUBLE[map], rush: steps(30, 172, 30), boss: TROUBLE[map].boss.map(([t, b]) => [t, b === 'last' && area % 5 === 4 ? 'last2' : b]), kinds: Math.min(AREAS[area].who.length, 3 + Math.ceil(map * .75)) };
  }

  // ---------- weapons ---------- seven columns: levels 1-6, then the evolved form
  const WEAPONS = {
    shovel:   { pair: 'stew', dmg: [14, 18, 20, 26, 32, 40, 62], cd: [1.05, 1, .95, .9, .85, .8, .6], n: [1, 1, 2, 2, 2, 2, 1], size: [32, 34, 36, 39, 42, 46, 60] },
    crossbow: { pair: 'whet', dmg: [11, 14, 16, 20, 24, 30, 48], cd: [.85, .8, .74, .68, .62, .56, .4], n: [1, 1, 2, 2, 3, 3, 4], pierce: [1, 2, 2, 3, 3, 4, 99] },
    bees:     { pair: 'honey', dmg: [5, 6, 7, 9, 11, 13, 20], cd: [3, 3, 2.9, 2.8, 2.7, 2.6, 2], n: [3, 4, 5, 6, 7, 8, 12] },
    fire:     { pair: 'lamp', dmg: [6, 7, 9, 11, 13, 16, 24], cd: [2, 1.95, 1.9, 1.85, 1.8, 1.7, 1.4], n: [1, 2, 2, 3, 3, 4, 5], size: [20, 23, 25, 28, 31, 34, 46] },
    hammer:   { pair: 'lode', dmg: [11, 13, 17, 21, 26, 32, 48], cd: [2.4, 2.3, 2.1, 1.9, 1.7, 1.5, 0], n: [2, 2, 3, 3, 4, 4, 6], size: [32, 34, 36, 38, 41, 44, 52] },
    bell:     { pair: 'pot', dmg: [8, 11, 14, 18, 23, 29, 46], cd: [2.1, 2, 1.9, 1.75, 1.6, 1.45, 1.1], n: [1, 1, 1, 1, 1, 1, 1], size: [46, 52, 58, 65, 73, 82, 125] },
    bones:    { pair: 'clover', dmg: [10, 12, 15, 18, 23, 28, 42], cd: [1.1, 1.05, 1, .95, .88, .8, .6], n: [1, 1, 2, 2, 3, 3, 5], pierce: [2, 3, 3, 4, 5, 6, 10] },
    honk:     { pair: 'feather', dmg: [12, 15, 19, 24, 31, 38, 58], cd: [1.5, 1.42, 1.34, 1.25, 1.15, 1.05, .8], n: [1, 1, 1, 2, 2, 2, 1], size: [58, 64, 70, 76, 84, 92, 112] },
    storm:    { pair: 'glass', dmg: [20, 24, 29, 36, 44, 54, 82], cd: [1.9, 1.8, 1.7, 1.55, 1.4, 1.25, .9], n: [1, 2, 2, 3, 4, 5, 8], size: [15, 16, 17, 18, 20, 22, 28] },
    sickle:   { pair: 'boots', dmg: [9, 12, 15, 19, 24, 30, 46], cd: [1.7, 1.6, 1.5, 1.4, 1.3, 1.2, 1], n: [1, 1, 2, 2, 3, 3, 4], size: [9, 10, 11, 12, 13, 14, 22] },
    spear:    { pair: 'whet', dmg: [16, 19, 23, 28, 34, 41, 52], cd: [.95, .9, .86, .82, .77, .72, .62], n: [1, 2, 2, 2, 3, 3, 8], size: [74, 78, 83, 89, 96, 104, 122] },
    dice:     { pair: 'clover', dmg: [11, 13, 15, 18, 22, 27, 34], cd: [1, .95, .9, .85, .8, .74, .62], n: [2, 2, 3, 3, 4, 4, 6], pierce: [1, 2, 2, 3, 3, 4, 7] },
    snow:     { pair: 'boots', dmg: [14, 17, 21, 25, 31, 38, 56], cd: [1.55, 1.5, 1.45, 1.4, 1.3, 1.2, 1], n: [1, 1, 2, 2, 3, 3, 5], size: [27, 30, 32, 35, 38, 42, 56] },
    turret:   { pair: 'pot', dmg: [10, 12, 15, 18, 23, 28, 44], cd: [3.6, 3.5, 3.4, 3.2, 3, 2.8, 2.4], n: [1, 1, 2, 2, 3, 3, 4], pierce: [1, 2, 2, 3, 3, 4, 9] },
    thorn:    { pair: 'honey', dmg: [5, 6, 8, 10, 13, 16, 25], cd: [.5, .48, .46, .44, .42, .4, .34], n: [1, 1, 1, 1, 1, 1, 1], size: [33, 36, 39, 43, 47, 51, 72] },
    cat:      { pair: 'feather', dmg: [10, 12, 15, 19, 24, 30, 46], cd: [1, 1, 1, 1, 1, 1, 1], n: [1, 1, 2, 2, 3, 3, 5], size: [8, 9, 9, 10, 10, 11, 14] },
  };
  const FIRST = Object.keys(WEAPONS).slice(0, 10); // on the cards from the start; the others join once somebody who uses them is in the village
  const LAST = 6; // levels before evolving
  // Second tier: two evolved weapons joined into one. It takes a single slot, and its two halves are not offered again.
  const DUOS = {
    grave: { of: ['shovel', 'bones'], dmg: 140, cd: .62, size: 66, n: 4, pierce: 10 },
    bolt:  { of: ['crossbow', 'storm'], dmg: 140, cd: .42, size: 27, n: 5 },
    hive:  { of: ['bees', 'fire'], dmg: 68, cd: 1.9, size: 30, n: 14 },
    moon:  { of: ['hammer', 'sickle'], dmg: 125, size: 48, n: 6, far: 92, m: 5 },
    doom:  { of: ['bell', 'honk'], dmg: 120, cd: .95, size: 150 },
    fate:  { of: ['spear', 'dice'], dmg: 92, cd: .6, size: 128, n: 8 },
    fort:  { of: ['snow', 'turret'], dmg: 84, cd: 2.1, size: 30, n: 5, pierce: 4 },
    wild:  { of: ['thorn', 'cat'], dmg: 88, cd: .34, size: 82, n: 6 },
  };
  const other = k => { for (const d in DUOS) { const i = DUOS[d].of.indexOf(k); if (i >= 0) return DUOS[d].of[1 - i]; } }; // the weapon it can be joined with

  const PASSIVES = {
    stew:    { max: 5 },
    whet:    { max: 5 },
    honey:   { max: 5 },
    lamp:    { max: 5 },
    lode:    { max: 5 },
    pot:     { max: 5 },
    clover:  { max: 5 },
    feather: { max: 2 },
    glass:   { max: 5 },
    boots:   { max: 5 },
  };

  const HEROES = {
    bram:    { gun: 'shovel', cost: 0, hp: 110, plus: { armor: 1 } },
    pip:     { gun: 'bees', cost: 150, hp: 80, plus: { speed: .18, magnet: .3 } },
    odile:   { gun: 'fire', cost: 350, hp: 110, plus: { area: .25, might: .2 } },
    hob:     { gun: 'hammer', cost: 600, hp: 160, plus: { armor: 2, might: .15, speed: -.1 } },
    fenn:    { gun: 'crossbow', cost: 900, hp: 100, plus: { crit: .25, speed: .1 } },
    maud:    { gun: 'bell', cost: 1300, hp: 105, plus: { regen: .8, cd: .1 } },
    marrow:  { gun: 'bones', cost: 2000, hp: 95, plus: { amount: 1 } },
    duchess: { gun: 'honk', cost: 3500, hp: 100, plus: { speed: .25, might: .2, crit: .1 } },
    tamsin:  { gun: 'spear', cost: 5000, hp: 145, plus: { might: .25, speed: .12 } },
    jo:      { gun: 'dice', cost: 7000, hp: 125, plus: { crit: .3, luck: .5, greed: .25 } },
    ivo:     { gun: 'snow', cost: 9000, hp: 160, plus: { armor: 2, area: .25 } },
    gretel:  { gun: 'turret', cost: 12000, hp: 95, plus: { cd: .15, magnet: .4 } },
    moss:    { gun: 'thorn', cost: 16000, hp: 210, plus: { armor: 3, regen: 1.2, speed: -.18 } },
    nyx:     { gun: 'cat', cost: 20000, hp: 90, plus: { amount: 1, speed: .15 } },
    vesper:  { star: 1, gun: 'storm', hp: 110, plus: { might: .15, speed: .12, greed: .25 } }, // sold in the shop of the app only: a look of his own, not more power than the others
  };

  // Bought with coins between runs, kept for good.
  const PERKS = {
    might:  { max: 12, cost: 60 },
    hp:     { max: 12, cost: 50 },
    armor:  { max: 5, cost: 120 },
    haste:  { max: 8, cost: 90 },
    speed:  { max: 5, cost: 60 },
    magnet: { max: 5, cost: 40 },
    growth: { max: 8, cost: 80 },
    greed:  { max: 8, cost: 70 },
    luck:   { max: 5, cost: 90 },
    extra:  { max: 1, cost: 2500 },
    revive: { max: 2, cost: 500 },
  };
  const GEAR = { slot: { cost: 100 } }, ADS = 3; // GEAR is bought for one run only; ADS: how many swaps a run can be earned by watching ads
  const fare = (k, m) => Math.round(GEAR[k].cost * (1 + m * .05) / 10) * 10; // dearer further along the road, where a run also pays more
  const gift = (m, diff) => Math.round((40 + m * 5) * DIFFS[diff].coin); // coins for clearing a map the first time
  const TRAIN = 10, forge = lv => 500 + lv * 250; // weapon training: ten levels each, 2% damage a level. The place for coins once every upgrade is bought
  const price = (k, lv) => Math.round(PERKS[k].cost * Math.pow(1.5, lv) / 5) * 5;

  // ---------- helpers ----------
  function rnd(st) { st.rs = (st.rs * 1664525 + 1013904223) >>> 0; return st.rs / 4294967296; }
  const pickOf = (st, a) => a[Math.floor(rnd(st) * a.length)];
  const need = l => Math.round(3 + (l - 1) * 3.4 + Math.pow(l - 1, 1.9) * .35);
  const ev = (st, o) => { if (st.ev.length < 500) st.ev.push(o); };

  // Solid scenery: at most one thing per cell, decided by the cell's own number, so the field never has to be stored.
  const CELL = 92;
  function hash(i, j, s) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 982451653); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  function propAt(st, i, j) {
    const s = st.area * 7 + 1; if (hash(i, j, s) > .4) return null;
    const x = (i + .22 + hash(i, j, s + 1) * .56) * CELL, y = (j + .22 + hash(i, j, s + 2) * .56) * CELL;
    if (H(x, y) < 70) return null;
    const [kind, r] = AREAS[st.area].props[Math.floor(hash(i, j, s + 3) * 6)];
    return { x, y, kind, r };
  }
  const cache = new Map();
  function prop(st, x, y) { // the solid thing in this cell, if there is one
    const i = Math.floor(x / CELL), j = Math.floor(y / CELL), k = st.area + ',' + i + ',' + j;
    let p = cache.get(k); if (p === undefined) { if (cache.size > 4000) cache.clear(); p = propAt(st, i, j); cache.set(k, p); }
    return p;
  }
  function solid(st, o, r) { const p = prop(st, o.x, o.y); if (!p) return; const dx = o.x - p.x, dy = o.y - p.y, m = p.r + r * .7, d = H(dx, dy); if (d < m) { const k = d > .01 ? m / d : 0; o.x = p.x + (k ? dx * k : m); o.y = p.y + dy * k; } }

  // Neighbour grid around the player, rebuilt every step.
  const GS = 18, GN = 80, head = new Int32Array(GN * GN); let next = new Int32Array(2048), ox = 0, oy = 0;
  function grid(st) {
    head.fill(-1); if (next.length < st.foes.length) next = new Int32Array(st.foes.length * 2);
    ox = st.x - GN * GS / 2; oy = st.y - GN * GS / 2;
    for (let i = 0; i < st.foes.length; i++) { const e = st.foes[i], a = Math.floor((e.x - ox) / GS), b = Math.floor((e.y - oy) / GS); if (a < 0 || b < 0 || a >= GN || b >= GN) { next[i] = -1; continue; } const c = b * GN + a; next[i] = head[c]; head[c] = i; }
  }
  function near(st, x, y, r, fn) { // every living monster whose body touches the circle
    const R = r + 18, a0 = clamp(Math.floor((x - R - ox) / GS), 0, GN - 1), a1 = clamp(Math.floor((x + R - ox) / GS), 0, GN - 1), b0 = clamp(Math.floor((y - R - oy) / GS), 0, GN - 1), b1 = clamp(Math.floor((y + R - oy) / GS), 0, GN - 1);
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) for (let i = head[b * GN + a]; i >= 0; i = next[i]) { const e = st.foes[i]; if (e.hp > 0 && H(e.x - x, e.y - y) < r + e.r) if (fn(e) === false) return; }
  }
  function nearest(st, x, y, r, skip) { let best = null, bd = r; near(st, x, y, r, e => { const d = H(e.x - x, e.y - y) - e.r; if (d < bd && !(skip && skip.includes(e.id))) { bd = d; best = e; } }); return best; }

  // ---------- a new night ----------
  function derive(st) {
    const h = HEROES[st.hero].plus, p = k => st.perks[k] || 0, q = k => st.pas[k] || 0, w = k => h[k] || 0;
    st.s = {
      might: 1 + w('might') + p('might') * .06 + p('master') * .015 + q('whet') * .12, area: 1 + w('area') + q('lamp') * .12, cd: Math.max(.4, 1 - w('cd') - p('haste') * .04 - q('glass') * .08),
      amount: w('amount') + p('extra') + q('feather'), speed: 60 * (1 + w('speed') + p('speed') * .04 + q('boots') * .1), magnet: 42 * (1 + w('magnet') + p('magnet') * .2 + q('lode') * .35),
      armor: w('armor') + p('armor') + q('pot') * 1.5, regen: w('regen') + q('honey') * .4, crit: .05 + w('crit') + q('clover') * .08, luck: 1 + w('luck') + p('luck') * .15, growth: 1 + p('growth') * .06, greed: 1 + w('greed') + p('greed') * .12,
    };
    const T = k => 1 + .02 * (st.train[k] || 0); st.skill = {}; for (const k in WEAPONS) st.skill[k] = T(k); for (const k in DUOS) st.skill[k] = (T(DUOS[k].of[0]) + T(DUOS[k].of[1])) / 2; // a joined weapon has the average of its two
    const max = Math.round(HEROES[st.hero].hp * (1 + p('hp') * .1 + p('master') * .015 + q('stew') * .2));
    if (st.max) st.hp = Math.min(max, st.hp + Math.max(0, max - st.max)); st.max = max;
  }
  // Ten weapons can turn up in one run: the hero's own, the one it joins with, and four more pairs out of those that are open.
  function pack(st, open) { const pairs = Object.values(DUOS).map(d => d.of), mine = pairs.find(p => p.includes(HEROES[st.hero].gun)), rest = pairs.filter(p => p !== mine && p.some(k => FIRST.includes(k) || open.includes(k))); while (rest.length > 4) rest.splice(Math.floor(rnd(st) * rest.length), 1); return [...mine, ...rest.flat()]; }
  function create({ seed = 1, hero = 'bram', mode = 'map', area = 0, map = 0, diff = 'normal', perks = {}, gear = {}, open = [], train = {}, extra = [], vw = 440, vh = 250 } = {}) {
    const st = { rs: (seed * 2654435761 + 12345) >>> 0, seed, hero, mode, area, from: area, map, diff, plan: plan({ mode, area, map, diff }), perks, gear, train, extra, vw, vh, t: 0, star: 0, dropAt: 11, x: 0, y: 0, fx: 1, face: 0, inv: 0, dash: 0, dashCd: 0, dx: 1, dy: 0, slow: 0, move: 0,
      guns: { [HEROES[hero].gun]: 1 }, cds: {}, pas: {}, lv: 1, xp: 0, kills: 0, coins: 0, id: 1, foes: [], shots: [], bolts: [], zones: [], fires: [], gems: [], items: [], later: [], ev: [],
      rolls: [], ads: ADS, lives: perks.revive || 0, boss: 0, spawn: 0, potAt: 5, did: {}, choice: null, chest: null, over: false, won: false, endless: mode === 'endless', felled: 0, dealt: {}, spin: 0 };
    st.bag = pack(st, open); st.towers = []; derive(st); st.hp = st.max; st.need = need(1);
    const who = AREAS[area].who[0]; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + rnd(st) * .4, r = 80 + rnd(st) * 90; foe(st, who, Math.cos(a) * r, Math.sin(a) * r); }
    return st;
  }

  // ---------- hurting ----------
  function hurt(st, e, dmg, src, kx = 0, ky = 0) {
    if (e.hp <= 0) return;
    const crit = rnd(st) < st.s.crit; let d = dmg * st.s.might * (st.skill[src] || 1) * (crit ? 2 : 1) * (.9 + rnd(st) * .2); if (e.gone > 0) d = 0; if (d <= 0) return;
    e.hp -= d; if (!e.boss) e.hit = .1; else if (st.t > (e.fl || 0)) { e.fl = st.t + .3; e.hit = .06; } st.dealt[src] = (st.dealt[src] || 0) + d;
    const k = e.boss ? 0 : e.elite || e.big || KIND[e.k].heavy ? .35 : 1; e.kx += kx * k; e.ky += ky * k;
    ev(st, { e: 'hit', x: e.x, y: e.y - e.r, d: Math.max(1, Math.round(d)), c: crit });
    if (e.hp <= 0) die(st, e, src);
  }
  function die(st, e, src) {
    st.kills++; const K = KIND[e.k];
    ev(st, { e: 'die', x: e.x, y: e.y, k: e.k, big: !!(e.boss || e.elite), mid: e.big });
    if (src === 'grave' || (src === 'shovel' && st.guns.shovel > LAST)) { st.sip = (st.sip || 0) + 1; if (st.sip % 8 === 0) heal(st, 1); }
    if (e.boss) {
      st.felled++; st.bolts = []; st.zones = []; for (let i = 0; i < 14; i++) gem(st, e.x + (rnd(st) - .5) * 60, e.y + (rnd(st) - .5) * 60, 4 + st.felled * 3);
      for (let i = 0; i < 6; i++) st.items.push({ k: 'coin', x: e.x + (rnd(st) - .5) * 70, y: e.y + (rnd(st) - .5) * 70, v: Math.round(6 * st.plan.coin) });
      st.items.push({ k: 'chest', x: e.x, y: e.y, n: e.role ? 2 : 3 }, { k: 'food', x: e.x + 22, y: e.y + 8 }); ev(st, { e: 'felled', x: e.x, y: e.y, b: e.k });
      return;
    }
    if (e.elite) { st.items.push({ k: 'chest', x: e.x, y: e.y, n: 1 }, { k: 'food', x: e.x + 18, y: e.y + 6 }); gem(st, e.x, e.y, 12); return; }
    gem(st, e.x, e.y, e.big ? K.xp * 4 : K.xp);
    if (rnd(st) < .001) st.items.push({ k: treat(st), x: e.x, y: e.y });
    if (rnd(st) < (e.big ? .4 : .085)) st.items.push({ k: 'coin', x: e.x + 5, y: e.y, v: Math.round((1 + rnd(st) * 2) * st.plan.coin) });
    if (K.split) for (let i = 0; i < 2; i++) { const f = foe(st, K.split, e.x + (i ? 6 : -6), e.y); f.kx = (i ? 60 : -60); }
    if (K.spore) st.zones.push({ kind: 'spore', x: e.x, y: e.y, r: 20, wait: .5, life: 2.6, d: 5 * st.plan.d, tick: 0 });
  }
  // what turns up on the ground: a drumstick when it is needed, a magnet when there is much to pull in, now and then a star
  const ROUND = ['magnet', 'food', 'star', 'magnet', 'food', 'bomb', 'magnet', 'star']; // what is laid out for the player, in this order and on time. The lucky star is bought with coins, so it only makes the next one come sooner: nothing in it is left to chance
  function treat(st) { const w = { food: st.hp < st.max * .6 ? 6 : 2, magnet: st.gems.length > 60 ? 5 : 2.6, star: 1.9, bomb: 1.3 }; let r = rnd(st) * (w.food + w.magnet + w.star + w.bomb); for (const k in w) if ((r -= w[k]) <= 0) return k; return 'food'; }
  const TREATS = { food: 1, magnet: 1, star: 1, bomb: 1 };
  function gem(st, x, y, v) {
    if (st.gems.length > 260) { // enough lying about: the two furthest become one, so there is always a new gem where the monster fell
      let a = null, b = null, da = -1, db = -1; for (const g of st.gems) { if (g.go) continue; const d = H(g.x - st.x, g.y - st.y); if (d > da) { b = a; db = da; a = g; da = d; } else if (d > db) { b = g; db = d; } }
      if (b) { b.v += a.v; a.x = x; a.y = y; a.v = v; return; }
    }
    st.gems.push({ x, y, v, go: 0 });
  }
  const heal = (st, n) => { const b = st.hp; st.hp = Math.min(st.max, st.hp + n); if (st.hp - b >= 1) ev(st, { e: 'heal', x: st.x, y: st.y - 14, d: Math.round(st.hp - b) }); };
  function ouch(st, d, why) {
    if (st.inv > 0 || st.star > 0 || st.over || st.won) return;
    d = Math.max(1, d * st.plan.d * (st.endless ? 1 + Math.max(0, age(st) / 60 - 4) * .12 : 1) - st.s.armor); st.hp -= d; st.inv = .38; st.why = why; ev(st, { e: 'ouch', x: st.x, y: st.y, d });
    if (st.hp > 0) return;
    if (st.lives > 0) { st.lives--; raise(st); return; }
    st.hp = 0; st.over = true; ev(st, { e: 'dead', x: st.x, y: st.y });
  }

  function raise(st) { st.over = false; st.hp = Math.round(st.max * .6); st.inv = 2; ev(st, { e: 'revive', x: st.x, y: st.y }); for (const e of st.foes) { const a = Math.atan2(e.y - st.y, e.x - st.x), n = H(e.x - st.x, e.y - st.y); if (n < 170 && !e.boss) { e.kx += Math.cos(a) * 320; e.ky += Math.sin(a) * 320; } } st.bolts = []; } // back on their feet, with room to breathe

  // ---------- monsters arrive ----------
  const grow = st => { const m = age(st) / 60; return Math.pow(st.plan.hp, .3 + .7 * Math.min(1, m / 2.5)) * (1 + m * .3 + m * m * .055) * (st.endless ? Math.pow(1.14, Math.max(0, m - 5)) : 1); };
  function foe(st, k, x, y, more) {
    const K = KIND[k], hp = K.hp * grow(st) * (hz(st, 'crowd') ? .66 : hz(st, 'giants') ? 1.2 : 1), e = { id: st.id++, k, x, y, hp, max: hp, r: K.r, v: K.v * st.plan.v * (hz(st, 'haste') ? 1.12 : 1) * (.92 + rnd(st) * .16), d: K.d * (1 + age(st) / 900), kx: 0, ky: 0, hit: 0, slow: 0, stun: 0, t: rnd(st) * 9, m: 0, fx: 1, ...more };
    st.foes.push(e); return e;
  }
  function edge(st, pad = 18) { // a point just outside what the player can see
    const w = st.vw / 2 + pad, h = st.vh / 2 + pad;
    if (st.moving && rnd(st) < .55) { const a = st.face + (rnd(st) - .5) * 1.9, c = Math.cos(a), s = Math.sin(a), k = Math.min(w / Math.abs(c || 1e-6), h / Math.abs(s || 1e-6)); return [st.x + c * k, st.y + s * k]; }
    const s = rnd(st) * (w + h) * 2;
    return s < w * 2 ? [st.x - w + s, st.y + (rnd(st) < .5 ? -h : h)] : [st.x + (rnd(st) < .5 ? -w : w), st.y - h + (s - w * 2)];
  }
  function arrive(st, dt) {
    const S = st.plan, t = st.t, T = age(st), i = Math.floor(T / 30);
    if (st.endless) { const a = (st.from + Math.floor(t / LEN)) % AREAS.length; if (a !== st.area) { st.area = a; ev(st, { e: 'place', a }); } } // the road goes on: a new place every three minutes
    const A = AREAS[st.area], cap = (S.kinds || A.who.length) - 1, mix = MIX[st.endless && i > 9 ? 5 + i % 5 : Math.min(9, i)], one = () => A.who[Math.min(cap, +mix[Math.floor(rnd(st) * mix.length)])];
    let want = st.endless && i > 9 ? 130 + (i - 9) * 5 : every30[Math.min(9, i)]; want *= (T < 60 ? 1.7 : T < 120 ? 1.5 : 1.35) * S.n; if (st.boss) want *= .5; want = Math.min(250, want * (hz(st, 'crowd') ? 1.3 : hz(st, 'giants') ? .75 : 1));
    let alive = 0, far = 0; for (const e of st.foes) { if (e.boss) continue; alive++; if (KIND[e.k].ai === 'shoot') far++; }
    want *= clamp(Math.sqrt(st.vw * st.vh / 110000), .8, 1.15);
    const calm = !st.endless && t >= LEN; // over time: only the boss is left to beat
    if (alive < want && !calm) { st.spawn += dt * (3 + (want - alive) * .5); while (st.spawn > 1) { st.spawn--; const [x, y] = edge(st); let k = one(); if (KIND[k].ai === 'shoot' && ++far > 9) k = A.who.find(q => KIND[q].ai !== 'shoot'); const e = foe(st, k, x, y); if (hz(st, 'giants') && t > 15 && rnd(st) < .05) swell(st, e); } }
    const once = (list, name, fn) => { for (const s of list) { if (s > t) break; if (!st.did[name + s]) { st.did[name + s] = 1; if (!calm) fn(); } } };
    once(S.elite, 'e', () => bring(st, one()));
    once(S.ring, 'r', () => { const k = A.who.find(q => q !== A.who[0] && !KIND[q].ai) || A.who[0], n = Math.round((20 + Math.min(T, 600) / 16) * Math.min(1.25, S.n)), R = Math.min(st.vw, st.vh) * .5 + 34; for (let i = 0; i < n; i++) { const a = i / n * TAU; foe(st, k, st.x + Math.cos(a) * R, st.y + Math.sin(a) * R); } ev(st, { e: 'ring' }); });
    // shooters keep to their own count, so there are always a few and never a wall of them
    const guns = st.demo || t < 12 ? 0 : Math.min(11, Math.round((1.4 + (t - 12) / 30 + st.map * .3 + st.area * .1) * S.n));
    if (!calm && far < guns && (st.gunAt = (st.gunAt || 0) - dt) <= 0) { st.gunAt = 1.3; const n = st.map > 1 || st.endless ? A.gun.length : 1, [x, y] = edge(st); foe(st, A.gun[Math.floor(rnd(st) * n)], x, y); }
    once(S.flock, 'f', () => flock(st, A));
    once(S.rush, 'h', () => horde(st, A, Math.round(t / 30)));
    for (const [s, b] of S.boss) if (t >= s && !st.did['b' + s]) {
      st.did['b' + s] = 1; const last = (b === 'last' || b === 'last2') && !st.endless, any = st.endless && s > 360;
      if (b !== 'pair' && b !== 'last2') { boss(st, any ? pickOf(st, Object.keys(BOSS)) : A[b], last); continue; }
      const one = any ? pickOf(st, NEARS) : [A.mid, A.last].find(k => NEARS.includes(k)) || NEARS[st.area % NEARS.length], two = any ? pickOf(st, FARS) : [A.last, A.mid].find(k => FARS.includes(k)) || FARS[st.area % FARS.length];
      const e = boss(st, one, last, 'near'), f = boss(st, two, last, 'far', [st.x * 2 - e.x, st.y * 2 - e.y]); st.ev = st.ev.filter(q => q.e !== 'boss'); ev(st, { e: 'boss', b: e.k, c: f.k, last });
    }
    if (calm && t > LEN + 12) for (const e of st.foes) if (e.boss) { e.hp -= e.max * dt / 45; if (e.hp <= 0) die(st, e, 'dawn'); } // morning is coming: a boss that outlives the clock fades within a minute
    if (!st.endless && t >= LEN && !st.foes.some(e => e.last && e.hp > 0)) { st.won = true; st.wonAt = t; st.bolts = []; st.zones = []; for (const f of st.foes) if (f.hp > 0) { f.hp = 0; ev(st, { e: 'die', x: f.x, y: f.y, k: f.k }); } for (const g of st.gems) g.go = g.go || 90; ev(st, { e: 'dawn' }); return; }
    if (st.boss <= 0) st.potAt -= dt; if (st.potAt <= 0) { st.potAt = 9 + rnd(st) * 4; const a = rnd(st) * TAU, r = 90 + rnd(st) * 70; st.items.push({ k: 'pot', x: st.x + Math.cos(a) * r, y: st.y + Math.sin(a) * r }); }
    if ((st.dropAt -= dt) <= 0) { st.dropAt = 20.5 / st.s.luck; if (st.items.filter(o => TREATS[o.k]).length < 6) { const a = st.face + (rnd(st) - .5) * 2.4, r = 95 + rnd(st) * 70, n = st.laid = (st.laid || 0) + 1; st.items.push({ k: n % 2 && st.hp < st.max * .6 ? 'food' : ROUND[(n - 1) % 8], x: st.x + Math.cos(a) * r, y: st.y + Math.sin(a) * r }); } }
  }
  // Small quick ones that cross the screen and are gone: one broad line, a long stream, or two lines that cross.
  function flock(st, A) {
    const a = rnd(st) * TAU, T = age(st), kind = Math.floor(rnd(st) * 3), small = [A.flock || 'bat', 'bat', ...A.who.filter(k => ['spider', 'scarab', 'wolf', 'ghost'].includes(k))], k = small[Math.floor(rnd(st) * small.length)], v = 128 + Math.min(20, st.area) * 1.5, n = Math.round((12 + Math.min(T, 600) / 20) * Math.min(1.3, st.plan.n));
    const line = (a, n, deep) => { const R = Math.max(st.vw, st.vh) / 2 + 110, w = Math.ceil(n / deep); for (let i = 0; i < n; i++) { const o = (i % w - (w - 1) / 2) * 11 + rnd(st) * 7, b = R + Math.floor(i / w) * 20 + rnd(st) * 16, e = foe(st, k, st.x - Math.cos(a) * b - Math.sin(a) * o, st.y - Math.sin(a) * b + Math.cos(a) * o); e.line = [Math.cos(a) * v, Math.sin(a) * v, 9]; } ev(st, { e: 'flock', a }); };
    if (kind === 0) line(a, n, 2); else if (kind === 1) line(a, Math.round(n * 1.3), Math.ceil(n * 1.3 / 5)); else { line(a, Math.round(n * .7), 2); line(a + Math.PI / 2, Math.round(n * .7), 2); }
  }
  function swell(st, e) { e.big = 1; e.hp = e.max = Math.max(42, KIND[e.k].hp * 4.2) * grow(st); e.r = Math.round(e.r * 1.5); e.v = Math.max(e.v, 25) * 1.12; e.d *= 1.35; }
  // Weather: a push from the wind, rocks from the sky, sticky ground. Fog is only in the picture; the rest is in how many come and how fast.
  function weather(st, dt) {
    if (st.demo || st.t < 5 || st.won) return;
    if (hz(st, 'wind')) { if ((st.gustAt = (st.gustAt || 0) - dt) <= 0) { st.gustAt = 7 + rnd(st) * 4; st.wind = rnd(st) * TAU; ev(st, { e: 'gust' }); } if (st.dash <= 0) { st.x += Math.cos(st.wind) * 15 * dt; st.y += Math.sin(st.wind) * 15 * dt; } }
    if (hz(st, 'meteor') && (st.rockAt = (st.rockAt ?? 1) - dt) <= 0) { st.rockAt = 2.5 - st.map * .16; for (let i = 0; i < (st.map > 2 ? 3 : 2); i++) st.zones.push({ kind: 'bomb', x: st.x + st.mx * 26 + (i ? (rnd(st) - .5) * 190 : (rnd(st) - .5) * 40), y: st.y + st.my * 26 + (i ? (rnd(st) - .5) * 150 : (rnd(st) - .5) * 40), r: 23, wait: 1.1 + i * .16, life: .22, d: 11, by: 'sky' }); }
    if (hz(st, 'mire') && (st.mudAt = (st.mudAt ?? 1) - dt) <= 0) { st.mudAt = 3.1 - st.map * .2; const a = st.face + (rnd(st) - .5) * 2.2, r = 45 + rnd(st) * 70; st.zones.push({ kind: 'web', x: st.x + Math.cos(a) * r, y: st.y + Math.sin(a) * r, r: 27, wait: .8, life: 8, d: 0, mud: 1 }); }
  }
  // Every thirty seconds a pack of big ones pushes in from one side, later from two.
  function horde(st, A, i) {
    const S = st.plan, walk = A.who.filter(k => !['shoot', 'fuse', 'flit'].includes(KIND[k].ai)), k = walk[Math.min(walk.length - 1, st.endless ? i % walk.length : Math.floor((i + st.map) / 2))], n = Math.round(clamp(2.4 + i * .9 + st.map * .3 + st.area * .13, 3, 12) * Math.min(1.35, S.n)), a = rnd(st) * TAU, R = H(st.vw, st.vh) / 2;
    for (let j = 0; j < n; j++) { const side = i > 2 && j % 2 ? Math.PI : 0, b = a + side + (j - (n - 1) / 2) * .17, c = Math.cos(b), z = Math.sin(b), r = Math.min((st.vw / 2 + 26) / Math.abs(c || 1e-6), (st.vh / 2 + 26) / Math.abs(z || 1e-6), R + 30) + rnd(st) * 16, e = foe(st, k, st.x + c * r, st.y + z * r); swell(st, e); }
    ev(st, { e: 'horde' });
  }
  function bring(st, k) { const [x, y] = edge(st, 24), e = foe(st, k, x, y); e.elite = 1; e.hp = e.max = Math.max(150, KIND[k].hp * 9) * grow(st); e.r = Math.round(e.r * 1.8); e.v *= .95; e.d *= 1.4; ev(st, { e: 'elite', k }); } // a big one with a chest
  function boss(st, k, last, role, at) { // role: one of a pair, 'near' or 'far'
    const B = BOSS[k], [x, y] = at || edge(st, 26), t = age(st), hp = 1500 * Math.pow(t / 120, 2.3) * B.hp * st.plan.hp * (last ? 1.35 : 1) * (role ? .62 : 1) * (st.endless ? Math.pow(1.14, Math.max(0, t / 60 - 5)) : 1);
    const e = { id: st.id++, k, x, y, hp, max: hp, r: B.r, v: B.v * st.plan.v, d: B.d, kx: 0, ky: 0, hit: 0, slow: 0, stun: 0, t: 0, m: 0, fx: 1, boss: 1, last, mode: 'walk', wait: (role === 'far' ? 3.6 : 2.4) + (st.area > 19 ? .8 : 0), n: 0 };
    if (role) { const own = B.atk.filter(q => (role === 'near' ? CLOSE : AWAY).includes(q)); e.role = role; e.atk = own.length > 1 ? own : role === 'near' ? ['charge', 'slam'] : ['fan', 'ring']; }
    st.foes.push(e);
    if (last) for (const f of st.foes) if (!f.boss && f.hp > 0) { f.hp = 0; gem(st, f.x, f.y, KIND[f.k].xp); ev(st, { e: 'die', x: f.x, y: f.y, k: f.k }); }
    ev(st, { e: 'boss', b: k, last }); return e;
  }

  // ---------- monsters move ----------
  function moveFoes(st, dt) {
    const F = st.foes, odd = Math.floor(st.t * 60) & 1;
    for (let i = 0; i < F.length; i++) {
      const e = F[i]; if (e.hp <= 0) continue;
      e.t += dt; if (e.hit > 0) e.hit -= dt; if (e.slow > 0) e.slow -= dt;
      const dx = st.x - e.x, dy = st.y - e.y, d = H(dx, dy) || 1, ux = dx / d, uy = dy / d;
      e.x += e.kx * dt; e.y += e.ky * dt; const f = Math.max(0, 1 - 7 * dt); e.kx *= f; e.ky *= f;
      if (e.boss) { brain(st, e, dt, ux, uy, d); continue; }
      if (e.line) { e.x += e.line[0] * dt; e.y += e.line[1] * dt; e.fx = e.line[0] < 0 ? -1 : 1; if ((e.line[2] -= dt) <= 0) { e.hp = 0; e.left = 1; } touch(st, e, d); continue; }
      if (e.stun > 0) { e.stun -= dt; touch(st, e, d); continue; }
      let v = e.v * (e.slow > 0 ? .5 : 1), mx = ux, my = uy; const K = KIND[e.k];
      if (K.ai === 'flit') { const w = Math.sin(e.t * 5) * .8; mx = ux - uy * w; my = uy + ux * w; }
      else if (K.ai === 'side') { const w = Math.sin(e.t * 1.7) * 1.3; mx = ux * .8 - uy * w; my = uy * .8 + ux * w; }
      else if (K.ai === 'burst') v *= (e.t % 1.5) < .9 ? 1.25 : .12;
      else if (K.ai === 'shoot') {
        if (d < 72) v = 0;
        if (d < 180 && Math.abs(dx) < st.vw / 2 + 4 && Math.abs(dy) < st.vh / 2 + 4 && (e.m += dt) > (K.cd || 4.2)) {
          e.m = 0; if (K.lob) { const x = st.x + st.mx * 16, y = st.y + st.my * 16; st.zones.push({ kind: 'acid', x, y, r: K.lob, wait: .95, life: .22, d: e.d, by: e.k }); ev(st, { e: 'lob', x: e.x, y: e.y - 6, x1: x, y1: y, t: .95 }); }
          else { const a = Math.atan2(dy, dx), n = K.n || 1, v = K.bv || 66; if (st.bolts.length < 130) for (let j = 0; j < n; j++) { const b = a + (j - (n - 1) / 2) * (K.arc || 0); st.bolts.push({ kind: K.shot, x: e.x, y: e.y - 3, vx: Math.cos(b) * v, vy: Math.sin(b) * v, r: 3, d: e.d, t: 4, by: e.k }); } ev(st, { e: 'spit' }); }
        }
      } else if (K.ai === 'fuse') {
        if (e.m > 0) { v = 0; if ((e.m -= dt) <= 0) { e.hp = 0; e.left = 1; st.kills++; ev(st, { e: 'boom', x: e.x, y: e.y, r: 30 }); if (d < 30 + 4) ouch(st, e.d, e.k); near(st, e.x, e.y, 30, o => { if (o !== e && !o.boss) hurt(st, o, 30, 'pumpkin'); }); gem(st, e.x, e.y, K.xp); continue; } }
        else if (d < 24) { e.m = .8; st.zones.push({ kind: 'fuse', x: e.x, y: e.y, r: 30, wait: .8, life: 0, d: 0 }); }
      } else if (K.ai === 'lunge') {
        if (e.m > 0) { e.m -= dt; if (e.m > .55) v = 0; else { mx = e.ax; my = e.ay; v = 150; } if (e.m <= 0) e.m = -1.6; }
        else { if (e.m < 0) e.m = Math.min(0, e.m + dt); if (e.m === 0 && d < 78) { e.m = 1; e.ax = ux; e.ay = uy; } }
      }
      e.x += mx * v * dt; e.y += my * v * dt; if (Math.abs(ux) > .12) e.fx = ux < 0 ? -1 : 1;
      if (!K.fly) solid(st, e, e.r);
      if (Math.abs(dx) > st.vw / 2 + 60 || Math.abs(dy) > st.vh / 2 + 60) { const [x, y] = edge(st); e.x = x; e.y = y; }
      touch(st, e, d);
    }
    // keep them from standing inside each other; half of them each step is enough
    for (let i = odd; i < F.length; i += 2) {
      const e = F[i]; if (e.hp <= 0 || e.boss || e.line || e.k === 'ghost') continue;
      let n = 0; near(st, e.x, e.y, e.r * .55, o => { if (o === e || o.line) return; const dx = e.x - o.x, dy = e.y - o.y, d = H(dx, dy) || .1, m = (e.r + o.r) * .8 - d; if (m > 0) { const k = m * (o.boss ? .8 : .4) / d; e.x += (dx || .1) * k; e.y += dy * k; } return ++n < 5; });
    }
  }
  function touch(st, e, d) { if (st.star > 0) { if (d < e.r + 9 && !(e.burnt > st.t)) { e.burnt = st.t + .25; const k = 1 / (d || 1); hurt(st, e, 30 + st.lv * 6, 'star', (e.x - st.x) * k * 210, (e.y - st.y) * k * 210); } } else if (d < e.r * .8 + 4 && st.dash <= 0) ouch(st, e.d, e.k); }

  // ---------- bosses ---------- walk, warn, act. Every attack shows where it will land before it does.
  function bolt(st, e, a, v, more) { st.bolts.push({ kind: BOSS[e.k].bolt, x: e.x, y: e.y - 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4, d: e.d * .7, t: 5, by: e.k, ...more }); }
  function brain(st, e, dt, ux, uy, d) {
    const B = BOSS[e.k], mad = e.hp < e.max * .5, q = mad ? .78 : 1; if (e.gone > 0) e.gone -= dt; if (Math.abs(ux) > .1 && e.mode !== 'rush') e.fx = ux < 0 ? -1 : 1;
    const zone = (kind, x, y, r, wait, more) => st.zones.push({ kind, x, y, r, wait, life: .22, d: e.d, by: e.k, ...more });
    if (mad && !e.mad) { e.mad = 1; ev(st, { e: 'mad', x: e.x, y: e.y }); }
    e.wait -= dt;
    if (e.mode === 'walk') {
      const far = e.role === 'far', v = e.v * (d > 200 ? 3.2 : d > 130 ? 1.5 : 1) * (mad ? 1.2 : 1) * (e.role === 'near' ? 1.15 : 1), k = !far || d > 165 ? 1 : d < 115 ? -1.25 : 0, w = far && k <= 0 ? .8 : 0; e.x += (ux * k - uy * w) * v * dt; e.y += (uy * k + ux * w) * v * dt;
      if (e.wait <= 0 && d < 220) {
        const list = e.atk || B.atk; e.act = list[e.n++ % list.length]; e.mode = 'wind'; e.k2 = 0;
        const a = Math.atan2(uy, ux); e.a = a;
        if (e.act === 'charge') { e.wait = .8 * q; zone('line', e.x, e.y, 0, e.wait, { a, len: 190, w: e.r * 1.7, d: 0 }); }
        else if (e.act === 'slam') { e.wait = .95 * q; zone('blast', e.x, e.y, 56, e.wait); }
        else if (e.act === 'leap') { e.wait = .35; }
        else if (e.act === 'lines' || e.act === 'roots') {
          e.wait = 1 * q; const n = mad ? 7 : 5, kind = e.act === 'roots' ? 'root' : 'beam';
          for (let i = 0; i < n; i++) e.act === 'roots' ? zone(kind, e.x, e.y, 0, e.wait + i * .06, { a: a + (i - (n - 1) / 2) * .36, len: 230, w: 15 })
            : zone(kind, st.x - Math.cos(i * TAU / n / 2 + a) * 210, st.y - Math.sin(i * TAU / n / 2 + a) * 210, 0, e.wait + i * .22, { a: i * TAU / n / 2 + a, len: 420, w: 13 });
        } else if (e.act === 'rain' || e.act === 'bombs') {
          const n = (e.act === 'rain' ? 9 : 5) + (mad ? 4 : 0), r = e.act === 'rain' ? 20 : 29; e.wait = .5;
          for (let i = 0; i < n; i++) { const b = rnd(st) * TAU, g = i % 3 ? rnd(st) * 85 : 0; zone(e.act === 'rain' ? 'rain' : 'bomb', st.x + st.mx * 22 + Math.cos(b) * g, st.y + st.my * 22 + Math.sin(b) * g, r, .95 + i * .13); }
        } else if (e.act === 'web') { e.wait = .5; for (let i = 0; i < 5; i++) { const b = i * TAU / 5 + rnd(st), g = i ? 62 : 0; st.zones.push({ kind: 'web', x: st.x + Math.cos(b) * g, y: st.y + Math.sin(b) * g, r: 25, wait: .8, life: 6, d: 0 }); } }
        else if (e.act === 'blink') { e.wait = .45; e.gone = .45; ev(st, { e: 'puff', x: e.x, y: e.y }); }
        else e.wait = .6 * q;
        ev(st, { e: 'wind', x: e.x, y: e.y, a: e.act });
      }
    } else if (e.mode === 'wind') {
      if (e.wait > 0) return;
      const rest = s => { e.mode = 'walk'; e.wait = s * q; };
      if (e.act === 'charge') { e.mode = 'rush'; e.wait = .62; ev(st, { e: 'rush' }); }
      else if (e.act === 'slam') { const n = mad ? 14 : 8; for (let i = 0; i < n; i++) bolt(st, e, i / n * TAU, 62); rest(1.9); }
      else if (e.act === 'leap') { e.mode = 'air'; e.wait = e.air = .85; e.x0 = e.x; e.y0 = e.y; e.x1 = st.x + st.mx * 14; e.y1 = st.y + st.my * 14; zone('blast', e.x1, e.y1, 38, .85); }
      else if (e.act === 'ring' || e.act === 'spiral' || e.act === 'fan') { e.mode = 'fire'; e.wait = 0; e.k2 = 0; }
      else if (e.act === 'summon') { const n = mad ? 11 : 7; for (let i = 0; i < n; i++) { const b = i / n * TAU; foe(st, B.call, e.x + Math.cos(b) * 34, e.y + Math.sin(b) * 34); } ev(st, { e: 'puff', x: e.x, y: e.y }); rest(2.2); }
      else if (e.act === 'blink') { const b = rnd(st) * TAU; e.x = st.x + Math.cos(b) * 92; e.y = st.y + Math.sin(b) * 92; ev(st, { e: 'puff', x: e.x, y: e.y }); const n = mad ? 14 : 10; for (let i = 0; i < n; i++) bolt(st, e, i / n * TAU, 54); rest(1.7); }
      else rest(e.act === 'web' ? 1 : 2);
    } else if (e.mode === 'rush') {
      e.x += Math.cos(e.a) * 300 * dt; e.y += Math.sin(e.a) * 300 * dt;
      if (e.wait <= 0) { if (e.k2++ < (mad ? 2 : 1)) { e.a = Math.atan2(uy, ux); e.act = 'charge'; e.mode = 'wind'; e.wait = .5 * q; zone('line', e.x, e.y, 0, e.wait, { a: e.a, len: 190, w: e.r * 1.7, d: 0 }); } else { e.mode = 'walk'; e.wait = 2 * q; } }
    } else if (e.mode === 'air') {
      const k = 1 - Math.max(0, e.wait) / e.air; e.x = e.x0 + (e.x1 - e.x0) * k; e.y = e.y0 + (e.y1 - e.y0) * k; e.z = Math.sin(k * Math.PI) * 46;
      if (e.wait <= 0) { e.z = 0; ev(st, { e: 'land', x: e.x, y: e.y }); for (let i = 0; i < 8; i++) bolt(st, e, i / 8 * TAU + .2, 58); if (e.k2++ < (mad ? 2 : 0)) { e.mode = 'wind'; e.act = 'leap'; e.wait = .3; } else { e.mode = 'walk'; e.wait = 1.8 * q; } }
      return;
    } else if (e.mode === 'fire' && e.wait <= 0) {
      const k = e.k2++, a = Math.atan2(uy, ux);
      if (e.act === 'ring') { const n = mad ? 18 : 14; for (let i = 0; i < n; i++) bolt(st, e, (i + (k % 2) * .5) / n * TAU, 60); e.wait = .5; if (k >= (mad ? 2 : 1)) { e.mode = 'walk'; e.wait = 1.9 * q; } }
      else if (e.act === 'fan') { const n = mad ? 7 : 5; for (let i = 0; i < n; i++) bolt(st, e, a + (i - (n - 1) / 2) * .2, 88); e.wait = .42; if (k >= 2) { e.mode = 'walk'; e.wait = 1.8 * q; } }
      else { const arms = mad ? 3 : 2; for (let i = 0; i < arms; i++) bolt(st, e, e.a + k * .27 + i * TAU / arms, 56); e.wait = .11; if (k >= 24) { e.mode = 'walk'; e.wait = 1.8 * q; } }
      ev(st, { e: 'spit' });
    }
    if (e.gone > 0) return;
    touch(st, e, d);
  }

  // ---------- warnings on the ground ----------
  function inside(z, x, y, pad) { if (!z.len) return H(z.x - x, z.y - y) < z.r + pad; const c = Math.cos(z.a), s = Math.sin(z.a), dx = x - z.x, dy = y - z.y, u = dx * c + dy * s, v = Math.abs(dy * c - dx * s); return u > 0 && u < z.len && v < z.w / 2 + pad; }
  function runZones(st, dt) {
    st.webbed = 0;
    for (const z of st.zones) {
      if (z.wait > 0) { z.wait -= dt; if (z.wait <= 0 && z.kind !== 'line' && z.kind !== 'web' && z.kind !== 'spore' && z.kind !== 'fuse') { ev(st, { e: 'burst', x: z.x, y: z.y, r: z.r, z: z.kind, a: z.a, len: z.len }); if (z.d && inside(z, st.x, st.y, 2) && st.dash <= 0) ouch(st, z.d, z.by || z.kind); } continue; }
      z.life -= dt;
      if (z.kind === 'web' && inside(z, st.x, st.y, 0)) st.webbed = 1;
      if (z.kind === 'spore' && inside(z, st.x, st.y, 0) && st.dash <= 0) ouch(st, z.d, 'shroom');
    }
    if (st.zones.some(z => z.wait <= 0 && z.life <= 0)) st.zones = st.zones.filter(z => z.wait > 0 || z.life > 0);
  }

  // ---------- weapons ----------
  const col = (st, k) => Math.min(st.guns[k], LAST + 1) - 1;
  function shoot(st, dt) {
    for (const k in st.guns) {
      if (DUOS[k]) { joined(st, k, dt); continue; }
      const W = WEAPONS[k], i = col(st, k), evo = i === LAST, S = st.s;
      if (k === 'hammer') { hammers(st, W, i, evo, dt); continue; }
      if (k === 'cat') { cats(st, W.n[i] + S.amount, W.dmg[i], W.size[i] * Math.sqrt(S.area), evo); continue; }
      if ((st.cds[k] = (st.cds[k] ?? .3) - dt) > 0) continue;
      const dmg = W.dmg[i], n = W.n[i], size = (W.size ? W.size[i] : 0) * S.area; let ok = true;
      if (k === 'shovel') {
        const e = nearest(st, st.x, st.y, size + 6), a = e ? Math.atan2(e.y - st.y, e.x - st.x) : st.face, N = evo ? 1 + Math.min(1, S.amount) : Math.min(4, n + S.amount);
        for (let j = 0; j < N; j++) st.later.push({ t: j * .13, k: 'swing', a: a + (evo ? 0 : j * (N > 2 ? TAU / N : Math.PI)), size, dmg, evo });
      } else if (k === 'crossbow') {
        const e = nearest(st, st.x, st.y, 190); if (!e) ok = false; else { const a = Math.atan2(e.y - st.y, e.x - st.x), N = n + S.amount; for (let j = 0; j < N; j++) shot(st, k, a + (j - (N - 1) / 2) * .13, 240, { r: evo ? 6 : 4, p: W.pierce[i], dmg, t: 1.1, evo }); ev(st, { e: 'bolt' }); }
      } else if (k === 'bees') { for (let j = 0; j < n + S.amount; j++) shot(st, k, rnd(st) * TAU, 90, { r: 4, p: 99, dmg, t: evo ? 4.2 : 2.7 + rnd(st) * .4, evo, again: .32 }); }
      else if (k === 'fire') { for (let j = 0; j < n + S.amount; j++) { const e = (j ? null : nearest(st, st.x, st.y, 120)) || randomFoe(st, 130), a = rnd(st) * TAU; st.later.push({ t: j * .1, k: 'throw', x: e ? e.x : st.x + Math.cos(a) * 60, y: e ? e.y : st.y + Math.sin(a) * 60, size, dmg, evo }); } }
      else if (k === 'bell') { ev(st, { e: 'ring2', x: st.x, y: st.y, r: size, evo }); near(st, st.x, st.y, size, e => { const a = Math.atan2(e.y - st.y, e.x - st.x); if (evo) e.slow = 1.2; hurt(st, e, dmg, k, Math.cos(a) * 170, Math.sin(a) * 170); }); }
      else if (k === 'bones') { const e = nearest(st, st.x, st.y, 170); if (!e) ok = false; else { const a = Math.atan2(e.y - st.y, e.x - st.x); for (let j = 0; j < n + S.amount; j++) shot(st, k, a + (j ? (rnd(st) - .5) * 1.6 : 0), 170, { r: evo ? 6 : 4, p: W.pierce[i], dmg, t: 2.4, evo, seen: [] }); } }
      else if (k === 'honk') {
        const e = nearest(st, st.x, st.y, size), a = e ? Math.atan2(e.y - st.y, e.x - st.x) : st.face, N = evo ? 1 : Math.min(4, n + S.amount);
        for (let j = 0; j < N; j++) st.later.push({ t: j * .16, k: 'honk', a: a + (N > 1 ? j * TAU / N : 0), size, dmg, evo });
      } else if (k === 'storm') { for (let j = 0; j < n + S.amount; j++) st.later.push({ t: j * .07, k: 'zap', size, dmg, evo }); }
      else if (k === 'sickle') { const N = n + S.amount, e = nearest(st, st.x, st.y, 170), a = e ? Math.atan2(e.y - st.y, e.x - st.x) : st.face; for (let j = 0; j < N; j++) shot(st, k, a + j * TAU / N, 165, { r: size, p: 999, dmg, t: evo ? 2.6 : 1.5, evo, again: .4, back: 1 }); ev(st, { e: 'whirl' }); }
      else if (k === 'spear') { const e = nearest(st, st.x, st.y, size), a = e ? Math.atan2(e.y - st.y, e.x - st.x) : st.face, N = evo ? 8 : Math.min(7, n + S.amount); for (let j = 0; j < N; j++) st.later.push({ t: evo ? 0 : j * .09, k: 'thrust', a: a + (evo ? j * TAU / 8 : Math.ceil(j / 2) * (j % 2 ? .55 : -.55)), size, dmg, evo }); }
      else if (k === 'dice') { const e = nearest(st, st.x, st.y, 185); if (!e) ok = false; else for (let j = 0; j < n + S.amount; j++) { const o = (j && randomFoe(st, 170)) || e, roll = evo ? 6 : 1 + Math.floor(rnd(st) * 6); shot(st, k, Math.atan2(o.y - st.y, o.x - st.x) + (rnd(st) - .5) * .12, 185, { r: evo ? 7 : 5, p: W.pierce[i], dmg: dmg * roll / 3, roll, t: 1.5, evo, ...(evo ? { seen: [] } : {}) }); } if (ok) ev(st, { e: 'tok' }); }
      else if (k === 'snow') { for (let j = 0; j < n + S.amount; j++) st.later.push({ t: j * .12, k: 'frost', first: !j, size, dmg, evo }); }
      else if (k === 'turret') build(st, n + S.amount, { dmg, p: W.pierce[i], evo, src: k });
      else if (k === 'thorn') bramble(st, size, dmg, k, evo);
      st.cds[k] = ok ? W.cd[i] * S.cd : .1;
    }
    if (st.shots.some(s => s.k === 'cat') && !st.guns.cat && !st.guns.wild) st.shots = st.shots.filter(s => s.k !== 'cat');
    for (const T of st.towers) { T.t -= dt; if ((T.cd -= dt) > 0) continue; const e = nearest(st, T.x, T.y, 150); if (!e) { T.cd = .15; continue; } T.cd = (T.evo ? .34 : .6) * S0(st); T.a = Math.atan2(e.y - T.y + 6, e.x - T.x); st.shots.push({ k: 'shell', x: T.x, y: T.y - 7, a: T.a, vx: Math.cos(T.a) * 220, vy: Math.sin(T.a) * 220, v: 220, age: 0, hits: {}, r: T.evo ? 5 : 4, p: T.p, dmg: T.dmg, t: .9, evo: T.evo, src: T.src, ice: T.ice }); ev(st, { e: 'bolt' }); }
    if (st.towers.some(T => T.t <= 0)) st.towers = st.towers.filter(T => T.t > 0);
    if (st.later.length) { for (const o of st.later) if ((o.t -= dt) <= 0) act(st, o); st.later = st.later.filter(o => o.t > 0); }
  }
  const S0 = st => .5 + st.s.cd / 2;
  function build(st, most, o) { while (st.towers.filter(T => T.t > .3).length >= most) st.towers.filter(T => T.t > .3)[0].t = .3; st.towers.push({ x: st.x, y: st.y + 2, t: 10, cd: .2, a: st.face, ...o }); ev(st, { e: 'smash', x: st.x, y: st.y + 4 }); } // a small cannon where you stand; the oldest makes room
  function bramble(st, size, dmg, src, evo) { st.brier = size; near(st, st.x, st.y, size, e => { const a = Math.atan2(e.y - st.y, e.x - st.x); if (evo) e.slow = Math.max(e.slow, .4); hurt(st, e, dmg, src, Math.cos(a) * 34, Math.sin(a) * 34); }); }
  function cats(st, n, dmg, r, evo, src) { let c = 0; for (const s of st.shots) if (s.k === 'cat') { c++; s.dmg = dmg; s.r = r; s.evo = evo; s.src = src || 'cat'; } while (c++ < n) shot(st, 'cat', rnd(st) * TAU, 60, { r, p: 1e9, dmg, t: 1e9, evo, again: .45, src: src || 'cat' }); }
  function joined(st, k, dt) {
    const D = DUOS[k], S = st.s, size = D.size * S.area;
    if (k === 'moon') { // hammers close by, blades further out, turning against each other
      const m = st.moon || (st.moon = { a: 0, hits: {} }); m.a += dt * 3.9; m.n = D.n + S.amount; m.r = size; m.m = D.m + S.amount; m.far = D.far * S.area; m.big = Math.round(12 * S.area);
      orbit(st, m.hits, m.n, m.r, m.a, 8 * Math.sqrt(S.area), D.dmg, .4, 'a'); orbit(st, m.hits, m.m, m.far, -m.a * .72, m.big, D.dmg, .4, 'b');
      if ((m.clean = (m.clean || 0) + dt) > 5) { m.clean = 0; for (const h in m.hits) if (m.hits[h] < st.t) delete m.hits[h]; } return;
    }
    if (k === 'wild') cats(st, D.n + S.amount, D.dmg, 14 * Math.sqrt(S.area), true, k);
    if ((st.cds[k] = (st.cds[k] ?? .2) - dt) > 0) return; let ok = true;
    if (k === 'grave') { st.later.push({ t: 0, k: 'swing', a: st.face, size, dmg: D.dmg, evo: 1, src: k }); const N = D.n + S.amount, a = rnd(st) * TAU; for (let j = 0; j < N; j++) shot(st, 'bones', a + j * TAU / N, 175, { r: 6, p: D.pierce, dmg: D.dmg * .55, t: 2.4, evo: 1, seen: [], src: k }); }
    else if (k === 'bolt') { const e = nearest(st, st.x, st.y, 210); if (!e) ok = false; else { const a = Math.atan2(e.y - st.y, e.x - st.x), N = D.n + S.amount; for (let j = 0; j < N; j++) shot(st, 'crossbow', a + (j - (N - 1) / 2) * .15, 260, { r: 7, p: 99, dmg: D.dmg, t: 1.1, evo: 1, src: k, zap: size }); ev(st, { e: 'bolt' }); } }
    else if (k === 'hive') { for (let j = 0; j < D.n + S.amount; j++) shot(st, 'bees', rnd(st) * TAU, 90, { r: 5, p: 99, dmg: D.dmg, t: 3.6, evo: 1, again: .3, src: k, burn: size }); }
    else if (k === 'doom') { ev(st, { e: 'doom', x: st.x, y: st.y, r: size }); near(st, st.x, st.y, size, e => { const a = Math.atan2(e.y - st.y, e.x - st.x); e.slow = 1.2; if (!e.boss) e.stun = Math.max(e.stun, .4); hurt(st, e, D.dmg, k, Math.cos(a) * 210, Math.sin(a) * 210); }); st.bolts = st.bolts.filter(b => H(b.x - st.x, b.y - st.y) > size); }
    else if (k === 'fate') { const a = rnd(st) * TAU; for (let j = 0; j < D.n; j++) st.later.push({ t: 0, k: 'thrust', a: a + j * TAU / D.n, size, dmg: D.dmg, evo: 1, src: k }); }
    else if (k === 'fort') build(st, D.n + S.amount, { dmg: D.dmg, p: D.pierce, evo: 1, src: k, ice: size });
    else if (k === 'wild') bramble(st, size, D.dmg * .5, k, 1);
    st.cds[k] = ok ? D.cd * S.cd : .1;
  }
  function orbit(st, hits, n, r, turnBy, reach, dmg, rest, tag) { for (let j = 0; j < n; j++) { const a = turnBy + j / n * TAU; near(st, st.x + Math.cos(a) * r, st.y - 3 + Math.sin(a) * r, reach, e => { const id = tag + e.id; if ((hits[id] || 0) > st.t) return; hits[id] = st.t + rest; const b = Math.atan2(e.y - st.y, e.x - st.x); hurt(st, e, dmg, 'moon', Math.cos(b) * 150, Math.sin(b) * 150); }); } }
  function randomFoe(st, r) { let pick = null, n = 0; for (const e of st.foes) if (e.hp > 0 && !(e.gone > 0) && Math.abs(e.x - st.x) < Math.min(r, st.vw / 2) && Math.abs(e.y - st.y) < Math.min(r, st.vh / 2)) { n += e.boss ? 4 : 1; if (rnd(st) * n < (e.boss ? 4 : 1)) pick = e; } return pick; }
  function shot(st, k, a, v, more) { st.shots.push({ k, x: st.x, y: st.y - 5, a, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v, age: 0, hits: {}, ...more }); }
  function act(st, o) {
    if (o.k === 'swing') { ev(st, { e: 'swing', a: o.a, r: o.size, evo: o.evo, duo: o.src }); near(st, st.x, st.y, o.size, e => { const a = Math.atan2(e.y - st.y, e.x - st.x); if (o.evo || Math.abs(turn(a, o.a)) < 1.15 || H(e.x - st.x, e.y - st.y) < 11) hurt(st, e, o.dmg, o.src || 'shovel', Math.cos(a) * 130, Math.sin(a) * 130); }); }
    else if (o.k === 'throw') { ev(st, { e: 'throw', x: o.x, y: o.y, t: .35 }); st.fires.push({ x: o.x, y: o.y, r: o.size, dmg: o.dmg, wait: .35, life: 3, tick: 0, evo: o.evo }); }
    else if (o.k === 'honk') { ev(st, { e: 'honk', a: o.a, r: o.size, evo: o.evo }); near(st, st.x, st.y, o.size, e => { const a = Math.atan2(e.y - st.y, e.x - st.x); if (o.evo || Math.abs(turn(a, o.a)) < .62) { if (!e.boss) e.stun = Math.max(e.stun, .45); hurt(st, e, o.dmg, 'honk', Math.cos(a) * 190, Math.sin(a) * 190); } }); }
    else if (o.k === 'thrust') { const c = Math.cos(o.a), z = Math.sin(o.a), w = o.evo ? 7 : 6; ev(st, { e: 'thrust', a: o.a, r: o.size, evo: o.evo, duo: o.src }); near(st, st.x + c * o.size / 2, st.y + z * o.size / 2, o.size / 2 + 6, e => { const dx = e.x - st.x, dy = e.y - st.y, u = dx * c + dy * z; if (u > -5 && u < o.size + e.r && Math.abs(dy * c - dx * z) < w + e.r) hurt(st, e, o.src ? o.dmg * (1 + Math.floor(rnd(st) * 6)) / 3 : o.dmg, o.src || 'spear', c * 120, z * 120); }); }
    else if (o.k === 'frost') { const t = o.src ? o : (o.first && nearest(st, st.x, st.y, 150)) || randomFoe(st, 200); if (!t) return; const x = t.x, y = t.y; ev(st, { e: 'frost', x, y, r: o.size, evo: o.evo }); near(st, x, y, o.size, e => { e.slow = Math.max(e.slow, 1.6); if (!e.boss && (o.evo || rnd(st) < .25)) e.stun = Math.max(e.stun, o.evo ? .7 : .4); hurt(st, e, o.dmg, o.src || 'snow'); }); }
    else if (o.k === 'zap') { const t = o.src ? o : randomFoe(st, 230); if (!t) return; ev(st, { e: 'zap', x: t.x, y: t.y, r: o.size }); near(st, t.x, t.y, o.size, e => hurt(st, e, o.dmg, o.src || 'storm')); }
  }
  const turn = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  function hammers(st, W, i, evo, dt) {
    const h = st.ham || (st.ham = { t: 3.6, a: 0, on: true, hits: {} }); h.t -= dt;
    if (!evo && h.t <= 0) { h.on = !h.on; h.t = h.on ? 3.6 : W.cd[i] * st.s.cd; } if (evo) h.on = true;
    h.n = 0; if (!h.on) return;
    h.a += dt * (evo ? 4.6 : 3.7); h.n = W.n[i] + st.s.amount; h.r = W.size[i] * st.s.area;
    for (let j = 0; j < h.n; j++) { const a = h.a + j / h.n * TAU, x = st.x + Math.cos(a) * h.r, y = st.y - 3 + Math.sin(a) * h.r; near(st, x, y, 7 * Math.sqrt(st.s.area), e => { if ((h.hits[e.id] || 0) > st.t) return; h.hits[e.id] = st.t + .42; const b = Math.atan2(e.y - st.y, e.x - st.x); hurt(st, e, W.dmg[i], 'hammer', Math.cos(b) * 150, Math.sin(b) * 150); }); }
    if ((h.clean = (h.clean || 0) + dt) > 5) { h.clean = 0; for (const k in h.hits) if (h.hits[k] < st.t) delete h.hits[k]; }
  }
  function runShots(st, dt) {
    for (const s of st.shots) {
      s.age += dt; s.t -= dt;
      if (s.k === 'bees') {
        if (!s.to || s.to.hp <= 0 || (s.look = (s.look || 0) - dt) <= 0) { s.look = .5; s.to = nearest(st, s.x, s.y, 120) || null; }
        const T = s.to || { x: st.x + Math.cos(s.age * 4 + s.a) * 26, y: st.y - 6 + Math.sin(s.age * 4 + s.a) * 26 }, a = Math.atan2(T.y - s.y, T.x - s.x), k = Math.min(1, 7 * dt); s.vx += (Math.cos(a) * 135 - s.vx) * k; s.vy += (Math.sin(a) * 135 - s.vy) * k;
      } else if (s.back) { const life = s.evo ? 2.6 : 1.5, k = s.age / life; if (s.evo && k > .28 && k < .72) { s.vx *= 1 - 9 * dt; s.vy *= 1 - 9 * dt; } else if (k > (s.evo ? .72 : .42)) { const a = Math.atan2(st.y - 5 - s.y, st.x - s.x), v = s.v * 1.45; s.vx += (Math.cos(a) * v - s.vx) * Math.min(1, 7 * dt); s.vy += (Math.sin(a) * v - s.vy) * Math.min(1, 7 * dt); if (H(st.x - s.x, st.y - 5 - s.y) < 10) s.t = 0; } }
      else if (s.k === 'cat') { // hunts near you, comes back when there is nothing to hunt
        if (!s.to || s.to.hp <= 0 || (s.look = (s.look || 0) - dt) <= 0) { s.look = .45; const e = nearest(st, s.x, s.y, 95); s.to = e && H(e.x - st.x, e.y - st.y) < 135 ? e : null; s.hits = Object.fromEntries(Object.entries(s.hits).filter(([, t]) => t > s.age)); }
        const T = s.to || { x: st.x + Math.cos(s.a + s.age * .7) * 24, y: st.y + Math.sin(s.a + s.age * .7) * 20 }, d = H(T.x - s.x, T.y - s.y) || 1, v = Math.min(s.evo ? 190 : 150, s.to ? 999 : d * 5), k = Math.min(1, 9 * dt); s.vx += ((T.x - s.x) / d * v - s.vx) * k; s.vy += ((T.y - s.y) / d * v - s.vy) * k; if (H(s.x - st.x, s.y - st.y) > 260) { s.x = st.x; s.y = st.y; }
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      near(st, s.x, s.y, s.r, e => {
        if (s.p <= 0 || (e.gone > 0)) return; const h = s.hits[e.id];
        if (h !== undefined && (!s.again || h > s.age)) return; s.hits[e.id] = s.again ? s.age + s.again : 1;
        const v = H(s.vx, s.vy) || 1; hurt(st, e, s.dmg, s.src || s.k, s.vx / v * (s.k === 'bees' ? 12 : 60), s.vy / v * (s.k === 'bees' ? 12 : 60)); s.p--;
        if (s.zap && st.later.length < 30 && rnd(st) < .3) st.later.push({ t: .02, k: 'zap', x: e.x, y: e.y, size: s.zap, dmg: s.dmg * .8, src: s.src });
        if (s.burn && st.fires.length < 14 && rnd(st) < .12) st.fires.push({ x: e.x, y: e.y, r: s.burn, dmg: s.dmg * .8, wait: .01, life: 2, tick: 0, src: s.src });
        if (s.ice && st.later.length < 30) st.later.push({ t: .01, k: 'frost', x: e.x, y: e.y, size: s.ice, dmg: s.dmg * .5, src: s.src });
        if (s.seen && s.p > 0) { s.seen.push(e.id); if (s.seen.length > 3) s.seen.shift(); s.hits = {}; const o = nearest(st, s.x, s.y, 95, s.seen), a = o ? Math.atan2(o.y - s.y, o.x - s.x) : rnd(st) * TAU; s.vx = Math.cos(a) * s.v; s.vy = Math.sin(a) * s.v; s.hits[e.id] = 1; ev(st, { e: 'tok' }); return false; }
        if (s.p <= 0) { s.t = 0; return false; }
      });
    }
    if (st.shots.some(s => s.t <= 0)) st.shots = st.shots.filter(s => s.t > 0);
    for (const f of st.fires) {
      if (f.wait > 0) { if ((f.wait -= dt) <= 0) ev(st, { e: 'light', x: f.x, y: f.y, r: f.r }); continue; }
      f.life -= dt; if (f.evo) { const e = nearest(st, f.x, f.y, 90); if (e) { const a = Math.atan2(e.y - f.y, e.x - f.x); f.x += Math.cos(a) * 34 * dt; f.y += Math.sin(a) * 34 * dt; } }
      if ((f.tick -= dt) <= 0) { f.tick = .32; near(st, f.x, f.y, f.r, e => hurt(st, e, f.dmg, f.src || 'fire')); }
    }
    if (st.fires.some(f => f.life <= 0)) st.fires = st.fires.filter(f => f.life > 0);
    for (const b of st.bolts) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; if (H(b.x - st.x, b.y - (st.y - 4)) < b.r + 4 && st.dash <= 0) { if (st.inv <= 0) { ouch(st, b.d, b.by || b.kind); b.t = 0; } } }
    if (st.bolts.some(b => b.t <= 0)) st.bolts = st.bolts.filter(b => b.t > 0);
  }

  // ---------- picking things up ----------
  function collect(st, dt) {
    const R = st.s.magnet; let got = 0;
    for (const g of st.gems) {
      const dx = st.x - g.x, dy = st.y - 3 - g.y, d = H(dx, dy);
      if (!g.go && d < R) g.go = 60; if (!g.go) continue;
      g.go += 420 * dt; const s = g.go * dt; if (d < s + 6) { g.v2 = 1; got += g.v; } else { g.x += dx / d * s; g.y += dy / d * s; }
    }
    if (got) { st.gems = st.gems.filter(g => !g.v2); st.xp += got * st.s.growth * PACE; ev(st, { e: 'xp' }); }
    for (const o of st.items) {
      const d = H(st.x - o.x, st.y - 3 - o.y);
      if (o.k === 'coin' || TREATS[o.k]) { if (d < R && !o.go) o.go = 60; if (o.go) { o.go += 420 * dt; const s = o.go * dt; if (d > s + 6) { o.x += (st.x - o.x) / d * s; o.y += (st.y - 3 - o.y) / d * s; continue; } } }
      if (d > (o.k === 'pot' || o.k === 'chest' ? 13 : 9)) continue;
      o.got = 1;
      if (o.k === 'coin') { const v = o.v * st.s.greed; st.coins += v; ev(st, { e: 'coin', x: o.x, y: o.y, v }); }
      else if (o.k === 'food') { heal(st, st.max * .35); ev(st, { e: 'eat' }); }
      else if (o.k === 'star') { st.star = 7; ev(st, { e: 'star' }); }
      else if (o.k === 'magnet') { for (const g of st.gems) if (!g.go) g.go = 90; for (const c of st.items) if (c.k === 'coin' && !c.go) c.go = 90; ev(st, { e: 'pull' }); }
      else if (o.k === 'bomb') { ev(st, { e: 'boom', x: st.x, y: st.y, r: 200 }); for (const e of st.foes) if (e.hp > 0 && Math.abs(e.x - st.x) < st.vw / 2 + 20 && Math.abs(e.y - st.y) < st.vh / 2 + 20) hurt(st, e, e.boss ? 60 + e.max * .03 : 400, 'bomb'); st.bolts = []; }
      else if (o.k === 'pot') { const r = rnd(st), k = r < .5 ? 'coin' : treat(st); ev(st, { e: 'smash', x: o.x, y: o.y }); st.fresh = st.fresh || []; st.fresh.push({ k, x: o.x, y: o.y - 4, v: Math.round((8 + rnd(st) * 8) * st.plan.coin) }); }
      else if (o.k === 'chest') { st.chest = openChest(st, o.n); ev(st, { e: 'chest' }); }
    }
    if (st.items.some(o => o.got)) st.items = st.items.filter(o => !o.got);
    if (st.fresh) { st.items.push(...st.fresh); st.fresh = null; }
  }
  const ripe = st => Object.keys(st.guns).filter(k => st.guns[k] === LAST && st.pas[WEAPONS[k].pair]);
  const twins = st => Object.keys(DUOS).filter(d => DUOS[d].of.every(k => st.guns[k] > LAST)); // both halves evolved
  function join(st, k) { for (const h of DUOS[k].of) { delete st.guns[h]; delete st.cds[h]; } st.ham = null; st.guns[k] = LAST + 2; derive(st); }
  function evolve(st, k) { st.guns[k] = LAST + 1; derive(st); }
  function openChest(st, n) {
    const got = [], coins = Math.round((12 + rnd(st) * 14) * n * .7 * st.plan.coin * st.s.greed);
    for (let i = 0; i < n; i++) {
      const w = twins(st); if (w.length && !got.some(g => g.duo)) { const k = pickOf(st, w); join(st, k); got.push({ k, duo: 1 }); continue; }
      const r = ripe(st); if (r.length && !got.some(g => g.evo)) { const k = pickOf(st, r); evolve(st, k); got.push({ k, evo: 1 }); continue; }
      const can = [...Object.keys(st.guns).filter(k => st.guns[k] < LAST), ...Object.keys(st.pas).filter(k => st.pas[k] < PASSIVES[k].max)];
      if (!can.length) break; const k = pickOf(st, can); gain(st, k); got.push({ k, lv: st.guns[k] || st.pas[k] });
    }
    st.coins += coins; derive(st);
    return { got, coins };
  }

  // ---------- levelling up ----------
  const SLOTS = 4;
  function gain(st, k) { if (WEAPONS[k]) st.guns[k] = (st.guns[k] || 0) + 1; else st.pas[k] = (st.pas[k] || 0) + 1; derive(st); }
  function pool(st, skip = []) { // everything that could be on a card now, with its weight
    const g = Object.keys(st.guns), p = Object.keys(st.pas), out = [], spent = g.flatMap(k => DUOS[k]?.of || []);
    for (const k in WEAPONS) if (!st.bag.includes(k) && !st.guns[k]) continue; else if (st.guns[k] ? st.guns[k] < LAST : g.length < SLOTS && !spent.includes(k)) out.push([k, st.guns[k] ? 2.1 : st.guns[other(k)] ? 1.8 : 1]);
    for (const k in PASSIVES) if (st.pas[k] ? st.pas[k] < PASSIVES[k].max : p.length < SLOTS) out.push([k, (st.pas[k] ? 1.3 : .8) * (g.some(w => WEAPONS[w]?.pair === k) && !st.pas[k] ? 1.9 : 1)]);
    return out.filter(o => !skip.includes(o[0]));
  }
  function draw(st, from) { let s = 0; for (const o of from) s += o[1]; let r = rnd(st) * s, i = 0; while (i < from.length - 1 && (r -= from[i][1]) > 0) i++; return from.splice(i, 1)[0][0]; }
  const special = k => k[0] === '+' || !!DUOS[k]; // a card that evolves a weapon ('+shovel') or joins two ('grave')
  function deal(st) { // the cards of one level: three, or four with the extra card bought before the run; whatever is ready to evolve is always among them
    const from = pool(st), out = [...twins(st), ...ripe(st).map(k => '+' + k)].slice(0, 2), up = out.length, n = 3 + (st.gear.slot ? 1 : 0); while (out.length < n && from.length) out.push(draw(st, from));
    if (st.lv <= 3 && !out.some(k => WEAPONS[k])) out[0] = Object.keys(st.guns)[0]; // the first picks always include a weapon
    if (out.length === up) out.push('feast', 'purse');
    st.choice = out; st.rolls = out.map(() => 1); st.shown = [...out]; st.nx = [];
  }
  const spare = st => st.choice ? pool(st, st.choice).length : 0; // cards that could still replace one on the table
  function reroll(st, i) { // one free swap for each card of each level, and never back to a card already refused if there is another
    if (!st.choice?.[i] || special(st.choice[i]) || !(st.rolls[i] > 0) || !spare(st)) return false; st.rolls[i]--;
    const fresh = pool(st, st.shown), k = draw(st, fresh.length ? fresh : pool(st, st.choice)); st.choice[i] = k; st.shown.push(k); return true;
  }
  function coming(st, i) { // the card an ad would put in place of this one: chosen once, shown before the ad
    if (!st.choice?.[i] || special(st.choice[i]) || !spare(st)) return null; st.nx = st.nx || [];
    if (!st.nx[i] || st.choice.includes(st.nx[i])) { const fresh = pool(st, st.shown || st.choice); st.nx[i] = draw(st, fresh.length ? fresh : pool(st, st.choice)); } return st.nx[i];
  }
  function gift2(st, i) { const k = st.ads > 0 && coming(st, i); if (!k) return false; st.ads--; st.choice[i] = k; st.nx[i] = null; st.shown.push(k); return true; } // the swap earned by watching an ad
  function pick(st, i) { const k = st.choice?.[i]; if (!k) return; st.choice = null; if (k === 'feast') heal(st, st.max * .4); else if (k === 'purse') st.coins += Math.round(20 * st.plan.coin); else if (DUOS[k]) join(st, k); else if (k[0] === '+') evolve(st, k.slice(1)); else gain(st, k); }

  // ---------- one step ----------
  function step(st, dt, inp) {
    if (st.over || st.choice || st.chest) return;
    st.t += dt; let mx = inp?.x || 0, my = inp?.y || 0; const m = H(mx, my); if (m > 1) { mx /= m; my /= m; }
    if (st.inv > 0) st.inv -= dt; if (st.star > 0 && (st.star -= dt) <= 0) { st.star = 0; st.inv = Math.max(st.inv, .8); } if (st.dashCd > 0) st.dashCd -= dt;
    if (m > .15) { st.face = Math.atan2(my, mx); if (Math.abs(mx) > .2) st.fx = mx < 0 ? -1 : 1; st.dx = mx / Math.min(1, m); st.dy = my / Math.min(1, m); st.move += dt * Math.min(1, m); } st.moving = m > .15; st.mx = mx; st.my = my;
    if (inp?.dash && st.dashCd <= 0 && !st.won) { st.dash = .2; st.dashCd = 2.4; st.inv = Math.max(st.inv, .32); ev(st, { e: 'dash' }); }
    if (st.dash > 0) { st.dash -= dt; st.x += st.dx * 270 * dt; st.y += st.dy * 270 * dt; } else { const v = st.s.speed * (st.star > 0 ? 1.3 : st.webbed ? .5 : 1) * (hz(st, 'haste') ? 1.12 : 1); st.x += mx * v * dt; st.y += my * v * dt; }
    weather(st, dt); solid(st, st, 5);
    if (st.s.regen && st.hp < st.max) st.hp = Math.min(st.max, st.hp + st.s.regen * dt);
    if (!st.won) arrive(st, dt);
    grid(st); shoot(st, dt); runShots(st, dt); moveFoes(st, dt); runZones(st, dt); collect(st, dt);
    if (st.foes.some(e => e.hp <= 0)) st.foes = st.foes.filter(e => e.hp > 0);
    st.boss = 0; for (const e of st.foes) if (e.boss) st.boss = e.id;
    if (st.over) return;
    if (st.gap > 0) st.gap -= dt; else if (st.xp >= st.need && !st.hush) { st.xp -= st.need; st.lv++; st.need = need(st.lv); deal(st); ev(st, { e: 'level' }); }
  }

  // ---------- a player who knows what they are doing ---------- used on the title screen and by the balance test
  function bot(st, skill = .5, quick = true) {
    let bx = 0, by = 0, bv = -1e9, danger = 0;
    const foes = st.foes.filter(e => H(e.x - st.x, e.y - st.y) < 95 + e.r), gems = st.gems.filter(g => H(g.x - st.x, g.y - st.y) < 230).slice(-60), items = st.items.filter(o => H(o.x - st.x, o.y - st.y) < 330), bolts = st.bolts.filter(b => H(b.x - st.x, b.y - st.y) < 80);
    const greed = Math.min(2.6, 1 + st.gems.length / 90); let cgx = 0, cgy = 0; for (const g of gems) { cgx += g.x / gems.length; cgy += g.y / gems.length; }
    for (let i = 0; i <= 16; i++) {
      const a = i / 16 * TAU, ux = i < 16 ? Math.cos(a) : 0, uy = i < 16 ? Math.sin(a) : 0; let v = i < 16 && turn(a, st.face) ** 2 < .5 ? .35 / greed : 0;
      for (const s of [14, 34]) {
        const x = st.x + ux * s, y = st.y + uy * s;
        for (const e of foes) { const d = H(e.x - x, e.y - y) - e.r; v -= (e.boss ? 5 : 1.5) * skill * (d < 9 ? 6 : d < 26 ? 1.7 : d < 50 ? .4 : .06); }
        for (const b of bolts) { const d = H(b.x + b.vx * s / 60 - x, b.y + b.vy * s / 60 - y); if (d < 15) v -= 16 * skill; }
        for (const z of st.zones) if (inside(z, x, y, 5)) v -= (z.kind === 'web' ? 3 : 14) * skill;
        const p = prop(st, x, y); if (p && H(p.x - x, p.y - y) < p.r + 7) v -= 6;
      }
      const x = st.x + ux * 30, y = st.y + uy * 30; if (gems.length > 5) v += (H(cgx - st.x, cgy - st.y) - H(cgx - x, cgy - y)) * .02 * Math.min(6, gems.length / 8) * greed;
      for (const g of gems) v += (H(g.x - st.x, g.y - st.y) - H(g.x - x, g.y - y)) * .016 * greed * Math.min(5, g.v + 1) * 40 / (30 + H(g.x - st.x, g.y - st.y));
      for (const o of items) v += (H(o.x - st.x, o.y - st.y) - H(o.x - x, o.y - y)) * (o.k === 'chest' ? .12 : o.k === 'star' || o.k === 'magnet' ? .1 : o.k === 'food' ? (st.hp < st.max * .6 ? .14 : .01) : .045);
      if (v > bv) { bv = v; bx = ux; by = uy; }
    }
    for (const e of foes) if (H(e.x - st.x, e.y - st.y) < 20 + e.r) danger++;
    return { x: bx, y: by, dash: quick && (danger > 5 || (danger > 0 && st.hp < st.max * .35) || st.zones.some(z => z.wait > 0 && z.wait < .25 && z.d && inside(z, st.x, st.y, 3))) };
  }

  return { create, step, raise, HAZ, FIRST, pick, reroll, coming, gift2, spare, special, ripe, twins, other, bot, price, fare, gift, derive, plan, prop, hash, CELL, KIND, BOSS, AREAS, MAPS, LEN, ALL, DIFFS, TREATS, WEAPONS, DUOS, PASSIVES, HEROES, PERKS, TRAIN, forge, GEAR, ADS, LAST, SLOTS, NEARS, FARS };
})();
if (typeof module !== 'undefined') module.exports = SIM;
