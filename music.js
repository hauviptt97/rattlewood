// The band. The same file in all five games: edit pigmelon/music.js, then copy it. songs.js holds the tunes of each game.
// Nothing is downloaded: every instrument is worked out once from a few decaying waves, then played back like a sample.
const Music = (SONGS, { ctx, out, scene }) => {
  const SR = 22050, TAU = Math.PI * 2, SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] }, hz = m => 440 * 2 ** ((m - 69) / 12);

  // ---------- instruments ---------- [times the pitch, loudness, seconds until it has faded]
  const PARTS = {
    kalimba: f => [[1, 1, .75], [2, .1, .4], [5.4, .2, .1], [8.9, .08, .05]], marimba: f => [[1, 1, .4], [3.95, .28, .11], [9.2, .1, .04]],
    bell: f => [[1, 1, 1.2], [2.01, .3, .8], [3, .16, .5], [4.1, .18, .35], [6.8, .07, .16]], keys: f => [[1, 1, 1.1], [2, .26, .7], [3, .1, .35], [4, .05, .2], [7, .06, .07]],
    pluck: f => Array.from({ length: 12 }, (_, i) => [i + 1, Math.abs(Math.sin((i + 1) * .72)) / (i + 1) ** 1.35, 1 / (1 + i * .42) * (260 / f) ** .35]), pizz: f => Array.from({ length: 9 }, (_, i) => [i + 1, Math.abs(Math.sin((i + 1) * .9)) / (i + 1) ** 1.2, .24 / (1 + i * .3)]),
    bass: f => [[1, 1, .7], [2, .5, .4], [3, .22, .22], [4, .08, .12]],
  }, HIT = { kalimba: .1, marimba: .16, pluck: .06, pizz: .1, bell: .03, keys: .02, bass: .05 }, LONG = { kalimba: 1.6, marimba: .9, bell: 2.2, keys: 2, pluck: 1.6, pizz: .5, bass: 1.2 };
  const bank = new Map(), buffer = (c, k, make) => { let b = bank.get(k); if (!b) { const a = make(); b = c.createBuffer(1, a.length, SR); b.getChannelData(0).set(a); bank.set(k, b); } return b; };
  function struck(name, m) {
    const f = hz(m), n = Math.floor(SR * LONG[name]), a = new Float32Array(n); let top = 0;
    for (const [r, v, d] of PARTS[name](f)) { const w = TAU * f * r / SR; if (w > 2.8) continue; const e = Math.exp(-1 / (d * SR * .45)), c = 2 * Math.cos(w) * e, k = e * e; let p = 0, q = v * e * Math.sin(w); for (let i = 1; i < n; i++) { a[i] += q; const z = c * q - k * p; p = q; q = z; } }
    for (let i = 0, h = HIT[name]; i < 400; i++) a[i] += (Math.random() * 2 - 1) * h * Math.exp(-i / 70); // the stick, the thumb, the nail
    for (let i = 0; i < 44; i++) a[i] *= i / 44; for (let i = 0; i < 900; i++) a[n - 1 - i] *= i / 900; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(a[i])); for (let i = 0; i < n; i++) a[i] /= top; return a;
  }
  const DRUM = {
    kick: [.24, (t, r) => Math.sin(TAU * (46 * t + 5.2 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 15)], tom: [.3, t => Math.sin(TAU * (95 * t + 3 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 12)],
    snare: [.2, (t, r) => r * .62 * Math.exp(-t * 24) + Math.sin(TAU * 188 * t) * .5 * Math.exp(-t * 34)], brush: [.16, (t, r) => r * .5 * Math.exp(-((t - .03) ** 2) * 900)], hat: [.06, (t, r) => r * Math.exp(-t * 90), 1], open: [.24, (t, r) => r * Math.exp(-t * 17), 1], shake: [.09, (t, r) => r * Math.min(1, t * 60) * Math.exp(-t * 46), 1],
    block: [.09, t => (Math.sin(TAU * 830 * t) + .5 * Math.sin(TAU * 1270 * t)) * Math.exp(-t * 62)], clap: [.18, (t, r) => r * (Math.exp(-t * 26) * .5 + (t < .03 ? Math.exp(-(t % .01) * 260) : 0))], crash: [1.3, (t, r) => r * Math.exp(-t * 3.6), 1],
  };
  function drum(name) { const [d, f, thin] = DRUM[name], n = Math.floor(SR * d), a = new Float32Array(n); let was = 0; for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1, s = thin ? (r - was) * .6 : r; was = r; a[i] = f(i / SR, s) * Math.min(1, (n - i) / 200); } return a; }
  const WAVES = { flute: [0, 1, .22, .1, .03], reed: [0, 1, .06, .42, .05, .18, .03, .07], warm: [0, 1, .5, .3, .18, .11, .06, .03], soft: [0, 1, .3, .12, .04], pulse: 4, thin: 8, square: 2 }, waves = new Map();
  const wave = (c, k) => { let w = waves.get(k); if (!w) { const q = WAVES[k], im = new Float32Array(typeof q === 'number' ? 24 : q.length); if (typeof q === 'number') for (let i = 1; i < 24; i++) im[i] = 2 / (i * Math.PI) * Math.sin(Math.PI * i / q) * (1 - i / 30); else im.set(q); waves.set(k, w = c.createPeriodicWave(new Float32Array(im.length), im)); } return w; };

  // ---------- reading the tunes ---------- numbers are steps of the scale, ' up and , down an octave, # half a step up, - holds, . rests, | bar
  const pitch = (S, t) => { const m = /^([1-7])(#?)([',]*)$/.exec(t); if (!m) throw new Error('note ' + t); let o = 0; for (const c of m[3]) o += c === "'" ? 12 : -12; return S[m[1] - 1] + (m[2] ? 1 : 0) + o; };
  const third = (S, t) => { const d = +t[0] - 1 - 2, up = (t.match(/'/g) || []).length - (t.match(/,/g) || []).length; return S[(d + 7) % 7] + 12 * (up + (d < 0 ? -1 : 0)); }; // the second voice walks a third below
  const chord = (S, c) => { const hard = c === 'V', d = hard ? 4 : +c[0] - 1, at = k => S[(d + k) % 7] + 12 * Math.floor((d + k) / 7), a = [at(0), hard ? at(0) + 4 : at(2), at(4)]; if (c[1] === '7') a.push(at(6)); return a; };
  const words = s => s.trim().split(/\s+/);
  function read(song) {
    const S = SCALES[song.scale || 'major'], N = song.steps || 8, parts = {};
    for (const k in song.parts) {
      const p = song.parts[k], from = p.like && song.parts[p.like]; let ch = words((from || p).ch), mel = (from || p).mel.split('|');
      if (from) { const e = p.mel.split('|'), c = words(p.ch); ch = [...ch.slice(0, -c.length), ...c]; mel = [...mel.slice(0, -e.length), ...e]; }
      if (ch.length !== mel.length) throw new Error(`${k}: ${ch.length} chords, ${mel.length} bars`);
      parts[k] = ch.map((c, b) => { const t = words(mel[b]); if (t.length !== N) throw new Error(`${k} bar ${b + 1}: ${t.length} steps`); const notes = []; t.forEach((q, i) => { if (q === '.' || q === '-') return; let n = 1; while (t[i + n] === '-') n++; notes[i] = { m: pitch(S, q), low: third(S, q), n }; }); return { chord: chord(S, c), notes }; });
    }
    const bars = []; song.form.forEach((k, i) => { const quiet = k.startsWith('-'), two = k.endsWith('+'); parts[k.replace(/[-+]/g, '')].forEach((b, j) => bars.push({ ...b, quiet, two, fresh: j === 0, turn: i })); });
    const pat = s => s && words(s); return { bars, N, comp: song.comp && { ...song.comp, pat: pat(song.comp.pat) }, bass: song.bass && { ...song.bass, pat: pat(song.bass.pat) }, arp: song.arp && { ...song.arp, pat: pat(song.arp.pat) }, drums: Object.entries(song.drums || {}).map(([k, s]) => [k, s.replace(/ /g, '')]) };
  }
  const book = {}; for (const k in SONGS) book[k] = read(SONGS[k]);

  // ---------- playing ----------
  let desk = null; const PAN = { lead: -.08, low: .3, comp: .22, arp: -.34, pad: 0, bass: 0, drum: 0 }, WET = { lead: .32, low: .34, comp: .18, arp: .3, pad: .1, bass: 0, drum: .04 };
  function mixer(c, to) { // one fader for each player, and a soft echo that wanders from left to right
    const bus = c.createGain(), wet = c.createGain(), a = c.createDelay(1), b = c.createDelay(1), dull = c.createBiquadFilter(), back = c.createGain(), ch = {}; dull.type = 'lowpass'; dull.frequency.value = 2600; back.gain.value = .34; a.delayTime.value = .27; b.delayTime.value = .4;
    const side = (n, x) => { if (!c.createStereoPanner) return n; const p = c.createStereoPanner(); p.pan.value = x; n.connect(p); return p; }; wet.connect(a); a.connect(dull).connect(b); b.connect(back).connect(a); side(a, -.5).connect(bus); side(b, .5).connect(bus); bus.connect(to);
    for (const k in PAN) { const g = c.createGain(); side(g, PAN[k]).connect(bus); if (WET[k]) { const s = c.createGain(); s.gain.value = WET[k]; g.connect(s).connect(wet); } ch[k] = g; } return { c, to, bus, ch, a, b };
  }
  function voice(D, who, ins, m, at, len, v) {
    const c = D.c, g = c.createGain(), p = g.gain; let s;
    if (PARTS[ins]) { const b = Math.round(m / 3) * 3; s = c.createBufferSource(); s.buffer = buffer(c, ins + b, () => struck(ins, b)); s.playbackRate.value = 2 ** ((m - b) / 12); p.setValueAtTime(v, at); const hold = at + Math.max(len, .12); p.setTargetAtTime(0, hold, ins === 'bell' || ins === 'kalimba' ? .35 : .09); s.connect(g).connect(D.ch[who]); s.start(at); s.stop(hold + (ins === 'bell' || ins === 'kalimba' ? 1.4 : .5)); return; }
    s = c.createOscillator(); s.setPeriodicWave(wave(c, ins)); s.frequency.value = hz(m); const chip = typeof WAVES[ins] === 'number', rise = who === 'pad' ? .35 : chip ? .004 : .035, end = at + len;
    p.setValueAtTime(0, at); p.linearRampToValueAtTime(v, at + rise); if (chip) p.setTargetAtTime(v * .45, at + rise, .11); p.setTargetAtTime(0, Math.max(at + rise, end - .03), who === 'pad' ? .3 : .045);
    if (who === 'lead' && len > .3) { s.detune.setValueAtTime(0, at + .16); for (let i = 1, t = at + .16; (t += .09) < end; i++) s.detune.linearRampToValueAtTime(i % 2 ? 11 : -11, t); } s.connect(g).connect(D.ch[who]); s.start(at); s.stop(end + (who === 'pad' ? 1.5 : .3));
  }
  const hit = (D, k, at, v) => { const s = D.c.createBufferSource(), g = D.c.createGain(); s.buffer = buffer(D.c, k, () => drum(k)); g.gain.value = v; s.connect(g).connect(D.ch.drum); s.start(at); };
  const LOUD = { kick: .34, tom: .26, snare: .17, brush: .1, hat: .055, open: .05, shake: .07, block: .06, clap: .1, crash: .07 };
  // one step of a song; h: { name, bar, step, next, up, voice, heat, quick }
  function play(D, h) {
    const song = SONGS[h.name], B = book[h.name], b = B.bars[h.bar % B.bars.length], len = 60 / (song.bpm * h.quick) * (song.beats || 4) / B.N, i = h.step, at = h.next + (i % 2 ? len * (song.swing || 0) : 0), key = song.key + h.up, lap = Math.floor(h.bar / B.bars.length), dur = len * B.N;
    const lead = song.lead[(h.voice + b.turn + lap) % song.lead.length], n = b.notes[i], struckLead = !!PARTS[lead];
    if (n && !b.quiet) { const v = (struckLead ? .17 : typeof WAVES[lead] === 'number' ? .11 : .1) * (i % (B.N / 2) === 0 ? 1.12 : 1), l = n.n * len * (struckLead ? 1 : .94); voice(D, 'lead', lead, key + n.m + (song.sing || 0), at, l, v); if (b.two || lap % 2) voice(D, 'low', struckLead ? lead : 'soft', key + n.low + (song.sing || 0), at, l, v * .5); }
    const tone = (q, o) => { const k = +q; return key + b.chord[k % b.chord.length] + 12 * Math.floor(k / b.chord.length) + (o || 0); };
    for (const who of ['comp', 'arp']) { const w = B[who]; if (!w || h.heat < (w.from || 0)) continue; const q = w.pat[i % w.pat.length]; if (q === '.') continue; for (const k of q === 'x' ? [0, 1, 2] : [q]) voice(D, who, w.ins, tone(k, w.oct), at + (q === 'x' ? k * .012 : 0), len * (w.len || 1), w.v || .06); }
    if (song.pad && i === 0) for (const m of b.chord.slice(0, 3)) voice(D, 'pad', song.pad.ins || 'warm', key + m + (song.pad.oct || 0), at, dur * .98, song.pad.v || .016);
    if (B.bass && (h.heat > 0 || !song.bass.from)) { const q = B.bass.pat[i % B.bass.pat.length]; if (q !== '.') voice(D, 'bass', B.bass.ins || 'bass', key + b.chord[0] + (q === '5' ? b.chord[2] - b.chord[0] : q === '8' ? 12 : 0) + (B.bass.oct ?? -24), at, len * (B.bass.len || 1.6), B.bass.v || .2); }
    if (h.heat > 0) { for (const [k, s] of B.drums) { const m = B.N * 2, g = s[(h.bar % 2 * B.N + i) % s.length]; if (g === 'x' || g === 'o') hit(D, k, at, LOUD[k] * (g === 'o' ? .5 : 1) * Math.min(1, h.heat)); } if (b.fresh && i === 0 && h.bar && song.drums?.kick) hit(D, 'crash', at, LOUD.crash); }
    h.next += len; if (++h.step >= B.N) { h.step = 0; h.bar++; }
  }
  const heads = {}; let cur = null, start = 0; // every song remembers where it stopped
  function tick() {
    const c = ctx(), w = c && c.state === 'running' ? scene() : null; if (!w || !SONGS[w.song]) { if (cur && c) { if (desk) desk.bus.gain.setTargetAtTime(0, c.currentTime, .12); cur = null; } return; }
    if (!desk || desk.c !== c) { desk = mixer(c, out()); cur = null; } const now = c.currentTime;
    if (cur !== w.song) { const was = cur; cur = w.song; const h = heads[cur] ||= { name: cur, bar: 0, step: 0 }; h.step = 0; const g = desk.bus.gain; g.cancelScheduledValues(now); if (was) g.setTargetAtTime(0, now, .1); start = now + (was ? .45 : .08); g.setTargetAtTime(1, start - .03, .02); h.next = start; }
    const h = heads[cur]; h.voice = w.voice || 0; h.heat = w.heat ?? 1; h.quick = w.quick || 1; if (h.step === 0) h.up = w.up || 0; if (h.next < now) h.next = now + .05; // the tab slept
    for (let i = 0; h.next < now + .32 && i < 16; i++) play(desk, h);
  }
  setInterval(tick, 90);
  return { tick, book, get now() { return cur && { ...heads[cur] }; }, bounce(c, song, sec, w = {}) { const D = mixer(c, c.destination), h = { name: song, bar: w.bar || 0, step: 0, next: .05, up: w.up || 0, voice: w.voice || 0, heat: w.heat ?? 1, quick: w.quick || 1 }; while (h.next < sec) play(D, h); } }; // bounce: a whole song at once, for listening tests
};
Music.icon = on => { const n = 'M22 9l27-6v28a8 7 0 1 1-6-7V14l-15 3.4V37a8 7 0 1 1-6-7z', s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 50"><path d="${n}" fill="none" stroke="#4a3a45" stroke-width="7" stroke-linejoin="round"/><path d="${n}" fill="#fff"/>${on ? '' : '<g stroke-linecap="round"><path d="M43 27l16 16m0-16L43 43" stroke="#2a1620" stroke-width="11"/><path d="M43 27l16 16m0-16L43 43" stroke="#5a3f4b" stroke-width="6"/></g>'}</svg>`; return `<img src="data:image/svg+xml,${encodeURIComponent(s)}" alt="">`; };
