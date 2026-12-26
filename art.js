// Rattlewood: every picture in the game, painted here pixel by pixel. Small things are typed out as grids, big ones are built from shaded shapes.
const CPU = { willReadFrequently: true }; // keeps the many small pictures out of the graphics chip: 40 to 55 frames a second on a cheap tablet
const ART = (() => {
  const TAU = Math.PI * 2;
  const INK = '#1a1522';
  const PAL = {
    0: INK, a: '#f6eedb', b: '#cfba92', c: '#8d745a', d: '#f3c9a0', e: '#cf8f62', f: '#a5653f', g: '#6b3f36', h: '#41283a',
    i: '#fbdc6a', j: '#f2a33f', l: '#e0603a', m: '#b0303f', n: '#6c1f3a', o: '#cde56a', p: '#86ba4c', q: '#4c8544', r: '#2c5746',
    s: '#def3f4', t: '#8dcbe8', u: '#4a86c8', v: '#2c4d8a', w: '#bcc4d0', x: '#828b9f', y: '#525770', z: '#33344e',
    A: '#efa9c6', B: '#b863bb', C: '#743f96', D: '#432767', E: '#5fc8aa', F: '#2e807f', W: '#ffffff',
  };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ---------- painter ----------
  class Pix {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
    set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c && (PAL[c] || c); return this; }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : null; }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); return this; }
    el(cx, cy, rx, ry, ramp) { // an ellipse lit from the top left; ramp is light, middle, dark
      const R = typeof ramp === 'string' ? ramp.split('') : ramp, n = R.length;
      for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
        const u = (x - cx) / rx, v = (y - cy) / ry; if (u * u + v * v > 1.02) continue;
        const l = -u * .5 - v * .8; this.set(x, y, n === 1 ? R[0] : n === 2 ? R[l > -.25 ? 0 : 1] : R[l > .42 ? 0 : l > -.38 ? 1 : 2]);
      }
      return this;
    }
    line(x0, y0, x1, y1, w, c) { const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) * 2 || 1, r = w / 2; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (w <= 1) this.set(x, y, c); else for (let a = -r + .5; a <= r - .5; a++) for (let b = -r + .5; b <= r - .5; b++) this.set(x + a, y + b, c); } return this; }
    poly(pts, c) { const ys = pts.map(p => p[1]); for (let y = Math.ceil(Math.min(...ys)); y <= Math.max(...ys); y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= y) !== (by <= y)) xs.push(ax + (y - ay) / (by - ay) * (bx - ax)); } xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i]); x <= xs[i + 1]; x++) this.set(x, y, c); } return this; }
    stamp(rows, x, y, swap) { rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.' && ch !== ' ') this.set(x + i, y + j, swap && swap[ch] || ch); })); return this; }
    mirror() { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w / 2; x++) this.d[y * this.w + this.w - 1 - x] = this.d[y * this.w + x]; return this; }
    outline(c = INK) { const o = this.d.slice(); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!this.d[y * this.w + x] && (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1))) o[y * this.w + x] = PAL[c] || c; this.d = o; return this; }
    twice() { // grows a small sprite to double size without blocky steps, so big monsters keep the same pixel size as everything else
      const q = new Pix(this.w * 2, this.h * 2);
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        const P = this.get(x, y), A = this.get(x, y - 1), B = this.get(x + 1, y), C = this.get(x - 1, y), D = this.get(x, y + 1);
        q.d[(y * 2) * q.w + x * 2] = C === A && C !== D && A !== B ? A : P; q.d[(y * 2) * q.w + x * 2 + 1] = A === B && A !== C && B !== D ? B : P;
        q.d[(y * 2 + 1) * q.w + x * 2] = D === C && D !== B && C !== A ? C : P; q.d[(y * 2 + 1) * q.w + x * 2 + 1] = B === D && B !== A && D !== C ? D : P;
      }
      return q;
    }
    canvas(flip, flat) {
      const c = mk(this.w, this.h), g = c.getContext('2d', CPU), im = g.createImageData(this.w, this.h);
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { let v = this.d[y * this.w + (flip ? this.w - 1 - x : x)]; if (!v) continue; if (flat) v = flat; const i = (y * this.w + x) * 4; im.data[i] = parseInt(v.slice(1, 3), 16); im.data[i + 1] = parseInt(v.slice(3, 5), 16); im.data[i + 2] = parseInt(v.slice(5, 7), 16); im.data[i + 3] = 255; }
      g.putImageData(im, 0, 0); return c;
    }
  }
  const fromRows = (rows, pad = 1, swap) => { const w = Math.max(...rows.map(r => r.length)); return new Pix(w + pad * 2, rows.length + pad * 2).stamp(rows, pad, pad, swap); };

  // ---------- heroes ---------- body without legs, then the legs' columns and colour
  const HERO = {
    bram: { legs: [4, 8, 'h'], rows: ['...fffff....', '..fffffff...', '..ggggggg...', '.gggggggggg.', '..eddddddd..', '..edd0dd0d..', '..wdddddddw.', '..wwwwwwww..', '...wwwwww...', '..FFwwwwFF..', '.FFFFwwFFFF.', '.dFFFggFFFd.', '..rFFFFFFr..'] },
    pip: { legs: [4, 7, 'c'], rows: ['....iiii....', '...iiiiii...', '..jjjjjjjj..', '.iiiiiiiiii.', '..wddddddw..', '..wd0dd0dw..', '..wddddddw..', '...wwwwww...', '...aaaaaa...', '..aajjjjaa..', '..daaaaaad..', '...bbbbbb...'] },
    odile: { legs: [4, 7, 'h'], rows: ['..mm........', '.mmllllll...', '..llllllll..', '..lllddddl..', '..lld0dd0d..', '..lldddddd..', '..ll.dddd...', '..lvvvvvv...', '..vvviivvv..', '..dvvvvvvdy.', '..vvvvvvv.i.', '..vvvvvvvjij', '..uvvvvvv.y.'] },
    hob: { legs: [3, 8, 'z'], rows: ['....dddd....', '...dddddd...', '..edd0dd0...', '..edddddd...', '..hhhddhh...', '..hhhhhhh...', '.mmhhhhhmm..', 'mmmchhhcmmm.', 'mmccccccmmm.', 'ddcccccccdd.', 'eeccccccceex', '..cccccccwww', '..gcccccgxxx'] },
    fenn: { legs: [4, 7, 'g'], rows: ['....pp......', '...qqqqq....', '..qqqqqqq...', '..qqrrrrqq..', '..qrdddddq..', '..qrd0dd0...', '..qqddddd...', '..oqqddqqo..', '.qqqqqqqqqf.', '.dqqqqqqqdf.', '..gggiggg.f.', '..qqqqqqq.f.'] },
    maud: { legs: [4, 7, 'h'], rows: ['...zzzzzz...', '..zzzzzzzz..', '..zaaaaaaz..', '..zaddddda..', '..zad0dd0a..', '..zaddddda..', '..zzaaaaaz..', '.zzzzaazzz..', '.zzzziizzzz.', '.dzzziizzzd.', '..zzzzzzzz..', '.zzzzzzzzzz.', '.yzzzzzzzzy.'] },
    marrow: { legs: [4, 7, 'b'], rows: ['...CCCCCC...', '...CCCCCC...', '...AAAAAA...', '.CCCCCCCCCC.', '..aaaaaaaa..', '..aa00a00a..', '..aa00a00a..', '..baaa0aab..', '...a0a0a0...', '..mmmmmmmm..', '..b.abab.mm.', '..b.aaaa.bm.', '....baba....'] },
    duchess: { legs: [4, 7, 'j'], rows: ['.......i.i.i', '.......iiiii', '........aaa.', '.......aaaaa', '.......aa0aa', '.......aaajjj', '.......aaajj', '.......aaa..', 'aa....aaaa..', '.aaaaaaaaa..', '.aabbbbaaa..', '..aabbbaaa..', '...waaaaw...'] },
    tamsin: { legs: [4, 7, 'y'], rows: ['.....mm.....', '....wwww....', '...wwwwww...', '..mwxxxxxw..', '..mmdddddd..', '..mmd0dd0d..', '..mmdddddd..', '..mm.dddd...', '..EEEEEEEE..', '.EEEwwwwEEE.', '.dEEwwwwEEd.', '...EEEEEE...', '..FEEEEEEF..'] },
    jo: { legs: [4, 7, 'z'], rows: ['...rrrrrr...', '..rrrrrrrr..', '.oooooooooo.', '..gddddddg..', '..gd0dd0dg..', '..edddddde..', '...dggggd...', '..aammmmaa..', '.aammiimmaa.', '.daammmmaad.', '...mmmmmm...', '...hhhhhh...'] },
    ivo: { legs: [4, 7, 'v'], rows: ['...ssssss...', '..ssuuuuss..', '..suuuuuus..', '..sudddddd..', '..sud0dd0d..', '..sudddddd..', '..sswwwwss..', '.uuuwwwwuuu.', '.uuuuwwuuuu.', '.duuuuuuuud.', '..uuuiiuuu..', '..vuuuuuuv..'] },
    gretel: { legs: [4, 7, 'h'], rows: ['.....ii.....', '...iiiiii...', '..iiiiiiii..', '..yyyyyyyy..', '..yttyytty..', '..iddddddi..', '..id0dd0di..', '..eddddddi..', '..aaffffaa..', '.aaffffffaa.', '.daffiiffad.', '...ffffff...', '...gggggg...'] },
    moss: { legs: [4, 8, 'p'], rows: ['......pppp..', '.....pppppp.', '.....pp0pp0.', '.....pppppp.', '..ggg.oooo..', '.gffcgoooop.', 'gfccffgooopp', 'gfcffcgooop.', 'gffcffgooop.', '.gfffgpooop.', '..ggg.pppp..'] },
    nyx: { legs: [4, 7, 'z'], rows: ['..C......C..', '..CC....CC..', '..CCCCCCCC..', '..CCCCCCCC..', '..CddddddC..', '..Cd0dd0dC..', '..CddddddC..', '..CCddddCC..', '..BBCCCCBB..', '.BBBBiiBBBB.', '.dBBBBBBBBd.', '..BBBBBBBB..', '..CBBBBBBC..'] },
    vesper: { legs: [4, 7, 'g'], rows: ['...i.ii.i...', '.l.iiiiii.l.', '.lljjjjjjll.', '.ljjjjjjjjl.', '..jjjjjjjj..', '..jjj0jj0j..', '..jWWWWWWj..', '...WWWW0WW..', '..aaCiiCaa..', '.CCCCiiCCCCj', '.jCCCCCCCCjj', '..CCCCCCCCjW', '..DCiiiiCDW.'] },
  };
  // ---------- monsters ----------
  const MON = {
    zombie: { legs: [3, 7, 'z'], rows: ['...hhhhh....', '..hhpppph...', '..hppppppp..', '..pp0pp0pp..', '..pppppppp..', '..qpp000pq..', '...uuuuuu...', '..uuuuuupppp', '..uvuuuuuuu.', '..uuuuuvpppp', '..vuuuuuv...'] },
    skel: { legs: [4, 7, 'b'], rows: ['...aaaaaa...', '..aaaaaaaa..', '..aa00aa00..', '..aa0laa0l..', '..baaa0aab..', '...a0a0a0...', '....bbbb....', '..baaaaaab..', '..b.bbbb.b..', '..b.aaaa.b..', '....bbbb....'] },
    ghost: { fly: 1, frames: [['....ssss....', '..ssssssss..', '..sssssssss.', '.ssss0ss0ss.', '.ssss0ss0ss.', '.ssssssssss.', '.sssss000ss.', '.sssss000ss.', '.tsssssssst.', '.ttssssssst.', '..t.tss.tt..', '.....t...t..'], ['....ssss....', '..ssssssss..', '..sssssssss.', '.ssss0ss0ss.', '.ssss0ss0ss.', '.ssssssssss.', '.ssssss00ss.', '.sssssssssss', '.tsssssssst.', '.ttssssssst.', '.tt.sst.tt..', '..t...t.....']] },
    bat: { fly: 1, frames: [['C..........C', 'CC........CC', 'CCC.C..C.CCC', 'CCCBCCCCBCCC', '.CCBiCCiBCC.', '..CCCCCCCC..', '...C.aa.C...'], ['....C..C....', '...BCCCCB...', '.CCBiCCiBCC.', 'CCCCCCCCCCCC', 'CCC.CaaC.CCC', 'CC........CC', 'C..........C']] },
    archer: { legs: [4, 7, 'b'], rows: ['...mmmmm....', '..mmmmmmm...', '..mmaaaaaa..', '..mm00aa00..', '..mmaa0aab..', '..mma0a0a.f.', '...mmbbb.f.w', '..mmaaaabaaw', '..mm.bbb.f.w', '..n..aaa..f.', '.....bbb....'] },
    knight: { legs: [4, 8, 'y'], rows: ['.....m......', '....mmm.....', '...wwwwww...', '..wwwwwwww..', '..wx000000..', '..wxl00l0x..', '..xwwwwwwx..', '.xxxxxxxxxx.', '.wwxwwwwxww.', '.wxyxwwxyxww', '.xx.wwww.xii', '....xxxx..w.'] },
    spider: { fly: 1, frames: [['.y........y.', 'y.y.yyyy.y.y', '...yxxxxy...', 'yyyxxxxxxy..', '..yxxmmxxxyy', 'yyyxxmmxxxy.', '..yxxxxxxxyy', 'yy.yyiiyiy..', 'y...yyyyy.yy', '.y........y.'], ['y..........y', '.yy.yyyy.yy.', '...yxxxxy...', '.yyxxxxxxy..', 'y.yxxmmxxxyy', '.yyxxmmxxxy.', 'y.yxxxxxxxyy', '.yyyyiiyiy..', 'y...yyyyy.y.', 'y........y.y']] },
    pumpkin: { legs: [4, 7, 'r'], rows: ['.....qq.....', '....qq......', '..jjljjljj..', '.jjljjjjljj.', 'jjiijjjjiijj', 'jjiiijjiiijj', 'ljjjjjjjjjjl', 'ljijijijijjl', '.ljiiiiiijl.', '..llljjlll..'] },
    shroom: { legs: [4, 7, 'c'], rows: ['....llll....', '..llaallll..', '.lllaallllll', 'mlllllllaall', 'maallllllaal', 'mmmlllllllmm', '.nnnnnnnnnn.', '...bbbbbb...', '...bb0bb0...', '...cbbbbb...', '...ccbbbb...'] },
    wolf: { fly: 1, frames: [['.........y.y', '........yyyy', 'y.......yyiyy', 'yy.yyyyyyyyyz', '.yyyyyyyyyaa', '..yyyyyyyya.', '..zyyyyyyy..', '..zz.zz.yy..', '.zz..z...yy.', '.z..z.....y.'], ['............', '.........y.y', '........yyyy', 'yyyyyyyyyyiyy', 'yyyyyyyyyyyyz', '..yyyyyyyyaa', '..zyyyyyyy..', '...zz.zyy...', '...zz..yy...', '...z...y....']] },
    frost: { legs: [4, 7, 't'], rows: ['..s..s..s...', '...ssssss...', '..ssssssss..', '..ss00ss00..', '..ss0iss0i..', '..tsss0sst..', '...s0s0s0...', '....tttt....', '..tsssssst..', '..t.tttt.t..', '..t.ssss.t..', '....tttt....'] },
    wisp: { fly: 1, frames: [['.....u......', '....uu..u...', '...uutu.....', '..uuttuu.u..', '..utttttu...', '.uuttssttu..', '.utss0s0tu..', '.utsssssttu.', '..uttsstuu..', '...uuuuu....'], ['......u.....', '...u..uu....', '.....utuu...', '.u..uuttuu..', '...utttttu..', '..uttssttuu.', '..uts0s0stu.', '.uttsssssu..', '..uuttsstu..', '....uuuuu...']] },
    yeti: { legs: [4, 11, 't'], rows: ['.....ssssss.....', '...ssssssssss...', '..sssuuuuuusss..', '..ssuu0uuu0uss..', '..ssuuuuuuuuss..', '..sssua0a0auss..', '.sssssuuuusssss.', 'sssssssssssssss.', 'ssstsssssssstsss', 'sst.ssssssss.tss', 'sst.tsssssst.tss', 'uu..tsssssst..uu', '....ttssss tt...'] },
    mummy: { legs: [4, 7, 'b'], rows: ['...aaaaa....', '..aabbaaa...', '..baaaaabb..', '..aa000000..', '..aa0oa0oa..', '..abbaaaaa..', '..aaaabbba..', '...aaaaaa...', '..babaaabaaa', '..aaabbaaabb', '..abaaabbaaa', '..aabbaaa...'] },
    scarab: { fly: 1, frames: [['...z....z...', '....FFFF....', '..zFEEFFFz..', '..FEEF0FFF..', '.zFEFF0FFFz.', '..FFFF0FFF..', '.zFFFF0FFFz.', '..iFFF0FFi..', '...iiiiii...', '....0ii0....', '...z....z...'], ['....z..z....', '....FFFF....', '...FEEFFF...', '.zFEEF0FFFz.', '..FEFF0FFF..', '.zFFFF0FFFz.', '..FFFF0FFF..', '.ziFFF0FFiz.', '...iiiiii...', '....0ii0....', '....z..z....']] },
    imp: { legs: [4, 7, 'n'], rows: ['.a.......a..', '.aa.mmm.aa..', '..mmllmmmm..', '..mllmmmmm..', '..mi0mmi0m..', '..mmmmmmmm..', '..mm0a0a0m..', 'n..mmmmmm...', 'nn.mllmmm.n.', 'n.mmllmmmnn.', '..mmmmmmm.n.', '...mmmmm....'] },
    crab: { fly: 1, frames: [['.ll......ll.', 'll.l....l.ll', 'l..l....l..l', '.ll.a..a.ll.', '..l.0..0.l..', '..llllllll..', '.ljjllllllm.', '.ljlll00llm.', '.lllllllmmm.', '..mmmmmmmm..', '.m.m.mm.m.m.', 'm..m....m..m'], ['............', '.ll......ll.', 'lll.....llll', 'l.ll.aa..l.l', '..ll.00.ll..', '..llllllll..', '.ljjllllllm.', '.ljlll00llm.', '.lllllllmmm.', '..mmmmmmmm..', '..mm.mm.mm..', '.m..m..m..m.']] },
    slinger: { legs: [4, 7, 'g'], rows: ['...fffff....', '..fffffff...', '.EffEEEEEE.E', '..fEE0EE0E..', '..fEEEEEEE..', '...EE0a0E...', '..gffffff.f.', '.gffffffff.f', '.EgfiiffgEf.', '.E.gffffg.xx', '...gffffg.xx'] },
    toad: { fly: 1, frames: [['............', '..pp....pp..', '.pi0p..pi0p.', '.pppppppppp.', 'pppppppppppp', 'pq00000000qp', 'pqqmmmmmmqqp', '.paaaaaaaap.', 'qqpaaaaaapqq', 'qqq.pppp.qqq'], ['............', '............', '..pp....pp..', '.pi0p..pi0p.', 'pppppppppppp', 'pppppppppppp', 'pq00000000qp', 'ppaaaaaaaapp', 'qpaaaaaaaapq', 'qqqpppppqqqq']] },
    witch: { legs: [4, 7, 'h'], rows: ['.....CC.....', '....CCC.....', '...CCCCC....', '..iiiiiii...', 'CCCCCCCCCCC.', '..hppppppp..', '..hpp0pp0p..', '..hhppppppp.', '...hpp00p.B.', '..DDDDDDD.f.', '.DDDDDDDDpf.', '.pDDiiDDD.f.', '..DDDDDDD.f.'] },
    gazer: { fly: 1, frames: [['...mmmmmm...', '..mmaaaamm..', '.mmaaaaaamm.', '.maaajjjaam.', 'mmaajj0jjamm', 'mmaaj000jamm', '.maajj0jjam.', '.mmaajjjamm.', '..mmmmmmmm..', '..n.m..m.n..', '.n..n..n..n.'], ['...mmmmmm...', '..mmmmmmmm..', '.mmmmmmmmmm.', '.maaajjjaam.', 'mmaajj0jjamm', 'mmaaj000jamm', '.maajj0jjam.', '.mmmmmmmmmm.', '..mmmmmmmm..', '..m.n..n.m..', '...n.nn.n...']] },
    raven: { fly: 1, frames: [['..yy........', '..yyy...yyy.', '...yyy.yyiyj', '....yyyyyyjj', 'zyyyyyyyyy..', '.zyyyyyyy...', '...zzyyy....', '....j.j.....'], ['........yyy.', '.......yyiyj', 'zyyyyyyyyyjj', '.zyyyyyyyy..', '...yyyyyyy..', '..yyyyzz....', '..yyy.j.....', '..yy........']] },
    golem: { legs: [5, 9, 'y'], rows: ['.....wwwwww.....', '....wwwwwwxx....', '....wEExxEEx....', '....xxxxxxxx....', '..wwwwxxxxxxyy..', '.wwwwwxxxxxxyyy.', 'wwwxxxxxxxxxxyyy', 'wwx.xxxEExxx.xyy', 'wwx.xxxEExxy.xyy', 'xxx.xxxxxxyy.yyy', 'xxx..xxxxyy..yyy', '.....yyyyyy.....'] },
    jelly: { fly: 1, frames: [['...AAAAAA...', '..AAaaAAAA..', '.AAaAAAAAAB.', '.AAA0AA0AAB.', '.AAAAAAAABB.', '.BAAAAAABBB.', '..B.A..B.A..', '..A.B..A.B..', '.A..A.B..A..', '....B.A.....'], ['............', '...AAAAAA...', '.AAAaaAAAAB.', 'AAAaAAAAAAAB', 'AAAA0AA0AABB', 'BAAAAAAAABBB', '.B.A.B.A.B..', '..A.B..A.B..', '..B..A..B...', '............']] },
    moth: { fly: 1, frames: [['bb........bb', 'bbbb.00.bbbb', 'bjbbbccbbbjb', 'bjbbbccbbbjb', '.bbbbccbbbb.', '..bb.cc.bb..', '.....cc.....'], ['.....00.....', '..bb.cc.bb..', '..bbbccbbb..', '..bjbccbjb..', '..bbbccbbb..', '...bbccbb...', '.....cc.....']] },
    boar: { fly: 1, frames: [['...g.gg......', '.gggggggggg..', 'gfffffffffgg.', 'fffffffffff0f', 'gffffffffffee', 'gfffffffffeea', '.gffffffff.a.', '..gg.gg.gg...', '..g...g..g...'], ['.............', '...g.gg......', '.gggggggggg..', 'gfffffffffgg.', 'fffffffffff0f', 'gffffffffffee', 'gfffffffffeea', '..gg.gg.gg.a.', '.g..g..g..g..']] },
    puppet: { legs: [4, 7, 'b'], rows: ['...mmmmmm...', '...mmmmmm...', '..bbbbbbbb..', '..bb0bb0bb..', '..bbbeebbb..', '..cb0000bc..', '...bbbbbb...', '..uuuiiuuu..', '.b.uuuuuu.b.', 'b..uuuuuu..b', '...uuuuuu...'] },
    seer: { legs: [4, 7, 'h'], rows: ['....FFFF....', '...FFFFFF...', '..FFFFFFFF..', '..FF0000FF..', '..F00ii00F..', '..FF0000FF..', '..FFFFFFFF..', '.FFFFFFFFFi.', '.FFFFiiFFFf.', '.pFFFFFFFpf.', '..FFFFFFF.f.', '..FFFFFFF.f.'] },
    mole: { fly: 1, frames: [['...ffffff...', '..ffffffff..', '.fff0ff0fff.', '.ffffAAffff.', '.fffaaaafff.', 'aafffffffaa.', 'aaffffffffaa', '.gfffffffgg.', 'gggggggggggg'], ['............', '...ffffff...', '..ffffffff..', '.fff0ff0fff.', '.ffffAAffff.', 'aafaaaafffaa', 'aaffffffffaa', '.gfffffffgg.', 'gggggggggggg']] },
  };
  function limbs(rows, legs, frame) { // two short legs; whichever foot is up is one pixel higher and one pixel forward
    const w = Math.max(...rows.map(r => r.length)), p = new Pix(w + 2, rows.length + 5), bob = frame === 0 ? 1 : 0, [a, b, c] = legs, y = 1 + rows.length + bob;
    p.stamp(rows, 1, 1 + bob); const foot = c === 'j' ? 'j' : INK;
    if (frame === 0) { p.rect(1 + a, y, 2, 2 - bob + 1, c); p.rect(1 + b, y, 2, 2 - bob + 1, c); }
    else if (frame === 1) { p.rect(1 + a, y, 2, 3, c); p.rect(2 + b, y, 2, 1, c); p.rect(3 + b, y, 1, 1, foot); }
    else { p.rect(1 + a - 1, y, 2, 1, c); p.rect(1 + b, y, 2, 3, c); p.rect(1 + a - 1, y + 1, 1, 1, foot); }
    return p;
  }
  const slime = (f, big) => { const w = big ? 16 : 10, p = new Pix(w + 2, w); const rx = (big ? 6.6 : 4) + (f ? .9 : 0), ry = (big ? 5.2 : 3.4) - (f ? .9 : 0), cy = w - 2 - ry; p.el(w / 2 + .5, cy, rx, ry, 'opq'); p.rect(w / 2 + .5 - rx + 1, w - 3, rx * 2 - 2, 1, 'q'); const e = w / 2 + 1; p.rect(e - (big ? 2 : 1), cy - 1, 1, big ? 2 : 1, 0); p.rect(e + (big ? 3 : 2), cy - 1, 1, big ? 2 : 1, 0); if (big) p.rect(e, cy + 2, 2, 1, 0).set(w / 2 - 3, cy - 3, 'W').set(w / 2 - 4, cy - 2, 'W'); return p; };

  // ---------- bosses ---------- f: 0 and 1 are the walk, 2 is the wind-up
  const BOSSES = {
    mort(f) { // a very large, very dead farmer
      const p = new Pix(46, 46), b = f === 1 ? 1 : 0, up = f === 2;
      p.rect(14, 37 - (f === 1 ? 1 : 0), 7, 7, 'z').rect(26, 37 - (f === 0 ? 1 : 0), 7, 7, 'z').rect(14, 43, 8, 2, 'h').rect(26, 43, 9, 2, 'h');
      p.el(23, 29 + b, 14, 11, 'uuv').el(25, 32 + b, 9, 6, 'ppq').rect(24, 31 + b, 2, 1, 'q').line(20, 29 + b, 23, 34 + b, 1, 'q');
      p.rect(13, 22 + b, 3, 14, 'g').rect(30, 22 + b, 3, 14, 'g').set(14, 27 + b, 'i').set(31, 27 + b, 'i');
      if (up) { p.line(10, 25, 6, 9, 6, 'p').line(35, 25, 40, 9, 6, 'p').el(6, 8, 4, 4, 'opq').el(40, 8, 4, 4, 'opq'); } else { p.line(9, 24 + b, 7, 35 + b, 6, 'p').line(36, 24 + b, 41, 32 - b, 6, 'p').el(7, 37 + b, 4, 3.5, 'opq').el(42, 34 - b, 3.5, 3.5, 'opq'); }
      p.el(24, 13 + b, 10, 9, 'opq').rect(15, 5 + b, 17, 3, 'f').el(23, 4 + b, 7, 4, 'jfg').rect(13, 7 + b, 22, 2, 'g');
      p.rect(20, 12 + b, 4, 4, 'a').rect(28, 12 + b, 4, 3, 'a').rect(22, 13 + b, 2, 2, 0).rect(30, 13 + b, 2, 2, 0).rect(21, 18 + b, 10, up ? 4 : 2, 'n').set(23, 18 + b, 'a').set(27, 18 + b, 'a').set(29, 18 + b, 'a').line(15, 11 + b, 18, 16 + b, 1, 'r').set(15, 14 + b, 'r').set(18, 12 + b, 'r');
      return p.outline();
    },
    choir(f) { // a tall skeleton in a red robe, conducting with a thigh bone
      const p = new Pix(46, 48), b = f === 1 ? 1 : 0, up = f === 2;
      p.poly([[17, 20], [29, 20], [35, 45], [11, 45]], 'm').poly([[17, 20], [21, 20], [18, 45], [11, 45]], 'n').rect(21, 21, 4, 24, 'n').rect(22, 21, 2, 24, 'i').rect(11, 44, 24, 2, 'i');
      if (up) { p.line(15, 23, 5, 12, 5, 'm').line(31, 23, 40, 11, 5, 'm').rect(3, 8, 4, 4, 'a').rect(39, 7, 4, 4, 'a').line(41, 8, 36, 0, 2, 'a'); } else { p.line(15, 23, 7, 33 - b, 5, 'm').line(31, 23, 39, 26 + b * 2, 5, 'm').rect(4, 34 - b, 4, 4, 'a').rect(39, 26 + b * 2, 4, 4, 'a').line(41, 26 + b * 2, 45, 16 + b * 2, 2, 'a'); }
      p.poly([[14, 18], [32, 18], [30, 25], [16, 25]], 'a').rect(16, 24, 14, 1, 'b');
      p.el(23, 11 + b, 9, 8.5, 'aab').rect(18, 16 + b, 11, 4, 'a').rect(19, 9 + b, 4, 5, 0).rect(26, 9 + b, 4, 5, 0).rect(21, 11 + b, 2, 2, 'l').rect(28, 11 + b, 2, 2, 'l').rect(24, 14 + b, 1, 2, 0);
      for (let i = 0; i < 5; i++) p.rect(19 + i * 2, 17 + b, 1, up ? 4 : 2, 0);
      p.rect(14, 3 + b, 18, 2, 'm').poly([[16, 3 + b], [23, -2 + b], [31, 3 + b]], 'm').rect(14, 5 + b, 18, 1, 'i');
      return p.outline();
    },
    nan(f) { // an old ghost in a bonnet, hair everywhere
      const p = new Pix(48, 48), b = f === 1 ? 1 : 0, up = f === 2;
      for (let i = 0; i < 5; i++) p.poly([[12 + i * 5, 32], [17 + i * 5, 32], [13 + i * 5 + (i % 2 ? 2 : 0) + (b ? 2 : 0), 45 - (i % 2) * 4]], i % 2 ? 'E' : 'F');
      p.el(24, 27 + b, 13, 11, ['s', 'E', 'F']); p.poly([[14, 25 + b], [34, 25 + b], [38, 37], [10, 37]], 'E').poly([[14, 25 + b], [18, 25 + b], [14, 37], [10, 37]], 'F');
      if (up) p.line(13, 24, 5, 13, 4, 'E').line(35, 24, 43, 13, 4, 'E').el(5, 11, 3, 3, 's').el(43, 11, 3, 3, 's'); else p.line(13, 25 + b, 6, 30 + b, 4, 'E').line(35, 25 + b, 42, 27 - b, 4, 'E').el(5, 31 + b, 3, 3, 's').el(43, 27 - b, 3, 3, 's');
      p.el(24, 13 + b, 12, 11, ['w', 'x', 'y']).el(24, 14 + b, 8.5, 8, ['s', 's', 't']); p.el(24, 4 + b, 9, 4, ['A', 'B', 'C']).rect(14, 6 + b, 20, 2, 'A');
      p.rect(19, 12 + b, 4, 5, 0).rect(27, 12 + b, 4, 5, 0).set(21, 14 + b, 'i').set(29, 14 + b, 'i').rect(21, 19 + b, 8, up ? 4 : 1, 0).line(17, 10 + b, 22, 11 + b, 1, 'x').line(32, 10 + b, 28, 11 + b, 1, 'x');
      return p.outline();
    },
    rind(f) { // a giant pumpkin that got up
      const p = new Pix(48, 44), b = f === 1 ? 1 : 0, sq = f === 2 ? 3 : 0;
      p.rect(14, 37 - b, 6, 6, 'r').rect(28, 37 - (f === 0 ? 1 : 0), 6, 6, 'r').rect(13, 41, 8, 2, 'q').rect(28, 41, 9, 2, 'q');
      p.el(11, 25 + b + sq, 9, 12 - sq, ['j', 'j', 'l']).el(37, 25 + b + sq, 9, 12 - sq, ['j', 'l', 'l']).el(18, 24 + b + sq, 9, 14 - sq, ['i', 'j', 'l']).el(31, 24 + b + sq, 9, 14 - sq, ['j', 'j', 'l']).el(24.5, 24 + b + sq, 8, 14.5 - sq, ['i', 'j', 'j']);
      p.poly([[21, 11 + b + sq], [28, 11 + b + sq], [31, 1 + b + sq], [25, 3 + b + sq]], 'q').line(28, 5 + b + sq, 36, 3 + b + sq, 2, 'p').el(38, 5 + b + sq, 4, 2.4, 'opq');
      p.poly([[12, 24 + b + sq], [21, 24 + b + sq], [17, 16 + b + sq]], 'n').poly([[28, 24 + b + sq], [38, 24 + b + sq], [33, 16 + b + sq]], 'n').poly([[14, 24 + b + sq], [20, 24 + b + sq], [17, 19 + b + sq]], 'i').poly([[30, 24 + b + sq], [36, 24 + b + sq], [33, 19 + b + sq]], 'i');
      p.poly([[11, 28 + b + sq], [39, 28 + b + sq], [33, 36 + b + sq], [17, 36 + b + sq]], 'n').poly([[14, 30 + b + sq], [36, 30 + b + sq], [31, 35 + b + sq], [19, 35 + b + sq]], 'i').rect(18, 28 + b + sq, 3, 4, 'j').rect(29, 28 + b + sq, 3, 4, 'j').rect(23, 33 + b + sq, 4, 4, 'j');
      return p.outline();
    },
    weaver(f) { // a spider the size of a cart
      const p = new Pix(58, 42), b = f === 1 ? 2 : 0, up = f === 2 ? 5 : 0;
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const x = 29 + s * 7, y = 20 + i * 3, k = (i % 2 ? b : -b), kx = 29 + s * (20 + (i === 1 || i === 2 ? 3 : 0)), ky = 9 + i * 6 + k - up; p.line(x, y, kx, ky, 3, 'h').line(kx, ky, 29 + s * (25 + (i === 1 || i === 2 ? 2 : -3)), 25 + i * 5 - (i < 2 ? up : 0), 2, 'g'); }
      p.el(29, 13, 13, 12, 'Bch'.replace('c', 'C').replace('h', 'D').split('')).el(29, 9, 4, 3, 'A').poly([[25, 14], [34, 14], [29, 19]], 'A').rect(28, 11, 3, 4, 'D');
      p.el(29, 28, 10, 8, ['C', 'C', 'D']); for (const [x, y, r] of [[24, 27, 2.3], [34, 27, 2.3], [29, 24, 1.6], [21, 24, 1.1], [37, 24, 1.1]]) p.el(x, y, r, r, 'i').set(x, y, 0);
      p.poly([[24, 33], [28, 33], [25, 39 - up * .4]], 'a').poly([[31, 33], [35, 33], [34, 39 - up * .4]], 'a').rect(26, 32, 7, 1, 'D');
      return p.outline();
    },
    oak(f) { // a hollow tree with a fire inside
      const p = new Pix(60, 60), b = f === 1 ? 1 : 0, up = f === 2 ? 5 : 0;
      p.rect(20, 14, 21, 14, 'h').poly([[20, 26], [40, 26], [44, 52], [50, 58], [36, 56], [30, 59], [23, 56], [10, 58], [17, 51]], 'g').poly([[20, 26], [25, 26], [23, 54], [10, 58], [17, 51]], 'h').line(33, 30, 36, 52, 2, 'f').line(40, 34, 41, 48, 1, 'f').line(27, 46, 26, 55, 1, 'h');
      p.line(20, 32, 7, 27 - up, 5, 'g').line(7, 27 - up, 3, 18 - up * 2, 3, 'g').line(8, 28 - up, 1, 31 - up, 2, 'g').line(41, 32, 53, 28 - up, 5, 'g').line(53, 28 - up, 57, 18 - up * 2, 3, 'g').line(53, 29 - up, 59, 33 - up, 2, 'g');
      for (const [x, y, r] of [[14, 15, 10], [46, 15, 10], [22, 9, 9], [39, 9, 9], [30, 12, 11]]) p.el(x, y + b, r, r * .82, ['j', 'l', 'm']); for (const [x, y] of [[12, 11], [24, 5], [38, 6], [47, 12], [31, 11], [20, 15], [42, 17]]) p.rect(x, y + b, 3, 1, 'i').set(x + 1, y + 1 + b, 'j');
      p.poly([[21, 31], [29, 34], [27, 38], [22, 37]], 0).poly([[40, 31], [32, 34], [34, 38], [39, 37]], 0).rect(24, 34, 3, 3, 'i').rect(35, 34, 3, 3, 'i'); p.el(30.5, 45, 7, up ? 7 : 5, 0).el(30.5, 47, 5, up ? 5 : 3, ['j', 'j', 'l']).el(30.5, 48, 2.6, 2, 'i');
      return p.outline();
    },
    grumble(f) { // a yeti with a bad tooth
      const p = new Pix(52, 48), b = f === 1 ? 1 : 0, up = f === 2;
      p.rect(15, 39 - b, 8, 7, 't').rect(29, 39 - (f === 0 ? 1 : 0), 8, 7, 't').rect(14, 44, 10, 2, 'u').rect(29, 44, 10, 2, 'u');
      p.el(26, 30 + b, 16, 13, ['W', 's', 't']).el(27, 33 + b, 9, 8, ['W', 's', 's']);
      if (up) p.line(11, 27, 6, 10, 8, 's').line(41, 27, 46, 10, 8, 's').el(6, 8, 5, 5, ['t', 'u', 'v']).el(46, 8, 5, 5, ['t', 'u', 'v']); else p.line(11, 25 + b, 6, 38 + b, 8, 's').line(41, 25 + b, 46, 37 - b, 8, 's').el(6, 41 + b, 4.5, 4, ['t', 'u', 'v']).el(46, 40 - b, 4.5, 4, ['t', 'u', 'v']);
      p.el(26, 14 + b, 13, 11, ['W', 's', 't']).el(28, 16 + b, 9, 7, ['u', 'u', 'v']).poly([[13, 7 + b], [17, 9 + b], [11, -1 + b]], 'b').poly([[39, 7 + b], [35, 9 + b], [42, -1 + b]], 'b');
      p.rect(22, 13 + b, 5, 4, 'W').rect(31, 13 + b, 5, 4, 'W').rect(25, 14 + b, 2, 3, 0).rect(34, 14 + b, 2, 3, 0).line(21, 11 + b, 27, 13 + b, 2, 's').line(37, 11 + b, 31, 13 + b, 2, 's').rect(23, 19 + b, 12, up ? 5 : 3, 0).rect(24, 19 + b, 2, 2, 'W').rect(28, 19 + b, 2, 2, 'i').rect(32, 19 + b, 2, 2, 'W');
      return p.outline();
    },
    warden(f) { // black iron, red eyes, a sword as tall as it is
      const q = new Pix(54, 58), b = f === 1 ? 1 : 0, up = f === 2, p = { rect: (x, y, w, h, c) => (q.rect(x, y + 6, w, h, c), p), poly: (a, c) => (q.poly(a.map(([x, y]) => [x, y + 6]), c), p), el: (x, y, a, b, c) => (q.el(x, y + 6, a, b, c), p), line: (x, y, a, b, w, c) => (q.line(x, y + 6, a, b + 6, w, c), p), set: (x, y, c) => (q.set(x, y + 6, c), p), outline: () => q.outline() };
      p.rect(17, 40 - b, 7, 9, 'y').rect(29, 40 - (f === 0 ? 1 : 0), 7, 9, 'y').rect(15, 47, 10, 3, 'z').rect(29, 47, 10, 3, 'z');
      p.poly([[15, 20], [8, 46], [19, 42], [34, 42], [44, 46], [37, 20]], 'n').poly([[15, 20], [8, 46], [14, 44], [19, 22]], 'h');
      p.el(26, 30 + b, 11, 11, ['x', 'y', 'z']).rect(25, 22 + b, 2, 17, 'x').rect(17, 37 + b, 19, 3, 'g').rect(24, 37 + b, 4, 3, 'i').el(13, 22 + b, 6.5, 5.5, ['w', 'x', 'y']).el(39, 22 + b, 6.5, 5.5, ['x', 'y', 'z']);
      if (up) p.line(41, 24, 44, 14, 5, 'y').line(44, 12, 30, -4, 4, 'w').line(45, 12, 31, -5, 1, 'W').line(40, 15, 48, 9, 2, 'i').line(11, 25, 7, 34, 5, 'y'); else p.line(41, 26 + b, 45, 34, 5, 'y').line(47, 34, 47, 4, 4, 'w').line(46, 34, 46, 5, 1, 'W').line(42, 34, 52, 34, 2, 'i').rect(46, 35, 2, 5, 'g').line(11, 25 + b, 8, 35 + b, 5, 'y');
      p.el(26, 12 + b, 9, 9, ['x', 'y', 'z']).rect(18, 12 + b, 17, 6, 'y').rect(20, 12 + b, 15, 4, 0).rect(23, 13 + b, 4, 2, 'l').rect(30, 13 + b, 4, 2, 'l').set(24, 13 + b, 'i').set(31, 13 + b, 'i').rect(27, 16 + b, 1, 5, 0).rect(31, 17 + b, 1, 4, 0).poly([[17, 8 + b], [20, 5 + b], [10, 0 + b]], 'w').poly([[35, 8 + b], [32, 5 + b], [42, 0 + b]], 'w');
      return p.outline();
    },
    king(f) { // crown of ice, no legs, very disappointed
      const p = new Pix(56, 58), b = f === 1 ? 1 : 0, up = f === 2;
      for (let i = 0; i < 6; i++) p.poly([[11 + i * 6, 42], [18 + i * 6, 42], [14 + i * 6 + (b ? 1 : -1), 55 - (i % 2) * 5]], i % 2 ? 'u' : 'v');
      p.poly([[19, 24], [38, 24], [48, 46], [8, 46]], 'v').poly([[19, 24], [24, 24], [16, 46], [8, 46]], 'D').poly([[25, 24], [33, 24], [36, 46], [22, 46]], 'u').rect(28, 26, 2, 20, 's').rect(8, 45, 40, 2, 's');
      p.el(18, 25 + b, 8, 5.5, ['W', 's', 't']).el(39, 25 + b, 8, 5.5, ['W', 's', 't']);
      if (up) p.line(14, 28, 6, 14, 5, 'v').line(43, 28, 50, 14, 5, 'v').el(6, 12, 3, 3, 't').el(50, 12, 3, 3, 't').el(6, 6, 2.5, 4, ['W', 's', 't']).el(50, 6, 2.5, 4, ['W', 's', 't']); else p.line(14, 29 + b, 9, 38, 5, 'v').line(43, 29 + b, 48, 34, 5, 'v').el(9, 40, 3, 3, 't').el(49, 35, 3, 3, 't').line(50, 50, 50, 14, 2, 't').poly([[47, 14], [54, 14], [50, 4]], 's');
      p.el(28.5, 16 + b, 9.5, 9, ['s', 't', 'u']).poly([[21, 20 + b], [37, 20 + b], [32, 33 + b], [27, 33 + b]], 'W').poly([[21, 20 + b], [25, 20 + b], [28, 33 + b]], 's').rect(23, 14 + b, 4, 4, 0).rect(31, 14 + b, 4, 4, 0).rect(25, 15 + b, 2, 2, 'i').rect(33, 15 + b, 2, 2, 'i').line(21, 12 + b, 27, 14 + b, 1, 'W').line(37, 12 + b, 31, 14 + b, 1, 'W').rect(26, 21 + b, 6, up ? 3 : 1, 0);
      p.rect(18, 7 + b, 22, 4, 't').rect(18, 10 + b, 22, 1, 'u'); for (const [x, h] of [[19, 5], [24, 7], [29, 10], [34, 7], [38, 5]]) p.poly([[x - 2, 7 + b], [x + 2.5, 7 + b], [x, 8 + b - h]], 's'); p.rect(28, 8 + b, 2, 2, 'l');
      return p.outline();
    },
  };

  Object.assign(BOSSES, {
    tick(f) { // a grandfather clock that has had enough of waiting
      const p = new Pix(50, 56), b = f === 1 ? 1 : 0, up = f === 2;
      p.rect(15, 45 - b, 6, 8, 'y').rect(29, 45 - (f === 0 ? 1 : 0), 6, 8, 'y').rect(13, 52, 10, 3, 'z').rect(28, 52, 10, 3, 'z');
      p.rect(13, 15 + b, 24, 32, 'f').rect(13, 15 + b, 3, 32, 'e').rect(34, 15 + b, 3, 32, 'g').rect(18, 31 + b, 14, 13, 'h').rect(12, 45 + b, 26, 2, 'g');
      const w = up ? 0 : f === 1 ? 4 : -4; p.line(25, 31 + b, 25 + w, 39 + b, 1, 'j').el(25 + w, 40 + b, 2.6, 2.6, 'iij');
      p.poly([[9, 15 + b], [41, 15 + b], [25, 3 + b]], 'g').rect(9, 14 + b, 32, 2, 'f').el(25, 5 + b, 3, 3, 'iij');
      p.el(25, 21 + b, 9.5, 8.5, ['a', 'a', 'b']).rect(19, 17 + b, 4, 5, 0).rect(28, 17 + b, 4, 5, 0).rect(21, 19 + b, 2, 2, 'l').rect(30, 19 + b, 2, 2, 'l').line(18, 15 + b, 23, 17 + b, 1, 'h').line(33, 15 + b, 28, 17 + b, 1, 'h');
      if (up) p.rect(20, 24 + b, 11, 4, 0).rect(21, 24 + b, 2, 1, 'a').rect(25, 24 + b, 2, 1, 'a').rect(28, 24 + b, 2, 1, 'a'); else p.rect(21, 25 + b, 9, 2, 0).set(23, 25 + b, 'a').set(27, 25 + b, 'a');
      if (up) p.line(12, 26, 5, 11, 4, 'y').line(38, 26, 45, 11, 4, 'y').el(5, 9, 4, 4, 'wxy').el(45, 9, 4, 4, 'wxy'); else p.line(12, 26 + b, 5, 36 + b, 4, 'y').line(38, 26 + b, 45, 34 - b, 4, 'y').el(5, 38 + b, 4, 4, 'wxy').el(45, 36 - b, 4, 4, 'wxy');
      return p.outline();
    },
    kraken(f) { // more arms than it needs
      const p = new Pix(66, 54), b = f === 1 ? 1 : 0, up = f === 2;
      for (let i = 0; i < 6; i++) { const q = i < 3 ? -1 : 1, j = i % 3, x = 33 + q * (5 + j * 5), kx = 33 + q * (13 + j * 7), ky = up ? 25 - j * 2 : 46 - j * 4 + (i % 2 ? b * 2 : -b), ex = 33 + q * (15 + j * 8 - (up ? 2 : 0)), ey = up ? 5 + j * 6 : 38 - j * 6 + (i % 2 ? 0 : b * 2); p.line(x, 36, kx, ky, 5, 'C').line(kx, ky, ex, ey, 3, 'B').el(ex, ey, 2, 2, 'A'); }
      p.el(33, 19 + b, 15, 17, ['A', 'B', 'C']).el(33, 34 + b, 14, 8, ['B', 'C', 'D']).el(25, 9 + b, 3, 2, 'a').el(41, 15 + b, 2, 1.6, 'A').el(37, 6 + b, 1.6, 1.4, 'A');
      p.el(26, 25 + b, 5, 5, 'i').el(41, 25 + b, 5, 5, 'i').rect(26, 23 + b, 3, 6, 0).rect(41, 23 + b, 3, 6, 0).line(20, 20 + b, 30, 22 + b, 2, 'C').line(47, 20 + b, 37, 22 + b, 2, 'C').el(33.5, 36 + b, 5, up ? 4.5 : 2, 0).rect(31, 34 + b - (up ? 2 : 0), 2, 2, 'a').rect(35, 34 + b - (up ? 2 : 0), 2, 2, 'a');
      return p.outline();
    },
    crow(f) { // she keeps every crown she finds
      const p = new Pix(68, 52), up = f === 2, w = up ? -9 : f === 1 ? 7 : 0;
      for (const q of [-1, 1]) { const X = v => 34 + q * v; p.poly([[X(6), 20], [X(20), 13 + w * .6], [X(32), 12 + w], [X(29), 22 + w], [X(26), 21 + w], [X(23), 31 + w * .6], [X(19), 29 + w * .5], [X(14), 38], [X(6), 36]], 'z').poly([[X(6), 20], [X(20), 13 + w * .6], [X(31), 12 + w], [X(20), 21 + w * .6], [X(8), 29]], 'y'); }
      p.line(30, 40, 28, 48, 2, 'j').line(38, 40, 40, 48, 2, 'j').rect(25, 48, 6, 2, 'j').rect(38, 48, 6, 2, 'j').poly([[28, 38], [40, 38], [34, 50]], 'z');
      p.el(34, 30, 10, 12, ['x', 'y', 'z']).el(34, 16, 9.5, 9, ['x', 'y', 'z']);
      p.poly([[29, 18], [40, 18], [35, up ? 30 : 27]], 'j').poly([[29, 18], [34, 18], [35, 26]], 'i').rect(26, 13, 5, 4, 'l').rect(37, 13, 5, 4, 'l').rect(28, 14, 2, 2, 0).rect(39, 14, 2, 2, 0).line(25, 11, 31, 13, 1, 'z').line(43, 11, 37, 13, 1, 'z'); if (up) p.poly([[31, 19], [38, 19], [35, 24]], 'n');
      p.rect(26, 6, 17, 3, 'i').rect(26, 8, 17, 1, 'j'); for (const x of [27, 34, 41]) p.poly([[x - 2, 6], [x + 2.5, 6], [x, 0]], 'i'); p.rect(34, 6, 2, 2, 'm');
      return p.outline();
    },
    moon(f) { // it came down to see who was making all the noise
      const p = new Pix(60, 58), b = f === 1 ? 1 : 0, up = f === 2;
      p.el(30, 30 + b, 23, 23, ['a', 'b', 'c']).el(19, 14 + b, 4, 3, 'c').el(43, 19 + b, 3.5, 3, 'c').el(15, 38 + b, 3, 3.5, 'c').el(39, 47 + b, 4, 2.5, 'g').el(29, 12 + b, 2, 1.5, 'c');
      p.el(21, 28 + b, 5.5, 6, 0).el(38, 28 + b, 5.5, 6, 0).el(22, 29 + b, 2.6, up ? 3.4 : 2.4, 'l').el(38, 29 + b, 2.6, up ? 3.4 : 2.4, 'l').set(22, 28 + b, 'i').set(38, 28 + b, 'i').line(14, 20 + b, 26, 25 + b, 3, 'c').line(46, 20 + b, 33, 25 + b, 3, 'c');
      p.poly([[27, 34 + b], [33, 34 + b], [30, 39 + b]], 'c'); if (up) p.el(30, 45 + b, 9, 6, 0).rect(23, 41 + b, 3, 3, 'a').rect(29, 40 + b, 3, 3, 'a').rect(35, 41 + b, 3, 3, 'a'); else p.line(20, 43 + b, 40, 43 + b, 3, 0).rect(23, 42 + b, 3, 2, 'a').rect(29, 42 + b, 3, 2, 'a').rect(35, 42 + b, 3, 2, 'a');
      for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + (f === 0 ? 0 : f === 1 ? .35 : .7), x = 30 + Math.cos(a) * 27, y = 29 + Math.sin(a) * 26; p.rect(x - 1, y, 3, 1, 'i').rect(x, y - 1, 1, 3, 'i'); }
      return p.outline();
    },
  });

  // ---------- things on the ground ----------
  const THING = {
    grave: ['..xxxxx..', '.xwwwwxx.', 'xwwwwwwxx', 'xwyyyywxx', 'xwwwwwwxx', 'xwyyywwxx', 'xwwwwwwxy', 'xwwwwwxxy', 'qwwwwwxyq', 'qqqwwqqqq'],
    cross: ['...ff....', '...ff....', '.ffffff..', '.gfffgg..', '...ff....', '...ff....', '...fg....', '...fg....', '..qfgq...', '.qqqqqq..'],
    tomb: ['...xxxxxxxxxxxx...', '..xwwwwwwwwwwwxx..', '..xwwwwwwwwwwwxx..', '.xxxxxxxxxxxxxxxx.', '.yxxxxxxxxxxxxxyy.', '..xwyyyyyyyyyxxy..', '..xwwwxxxwwwxxxy..', '..xwwxiixxwwxxxy..', '..xwwwxxxwwwxxxy..', '.qxxxxxxxxxxxxyyq.', 'qqqqqqqqqqqqqqqqqq'],
    stone: ['...wwww...', '..wwwxxxx.', '.wwxxxxxxy', '.wxxxxxyyy', 'xxxxxxyyyy', 'qxxxyyyyyq', 'qqqqqqqqqq'],
    stump: ['..fffffff..', '.fjjeeejjf.', '.fjefffejf.', '.gfjeeejfg.', '.ggfffffgg.', '..gfgffgh..', '..gfgfgg h.', '.ggfgfggghh', 'gg..gg...hh'],
    bush: ['....jjj.....', '..jjjjlll...', '.jjljjjjlll.', '.jjjjjljjllm', 'jljjjjjjlllm', 'jjjjljjjllmm', '.ljjjjlllmm.', '..mmmmmmmm..'],
    icerock: ['....ss....', '...ssst...', '..sssstt..', '..ssstttt.', '.ssssttttu', '.ssstttuuu', 'sssttttuuu', 'ssttttuuuu', '.tttuuuuu.'],
    snowstone: ['...WWWWWW...', '.WWWWWWsss..', '.WWWWsssssx.', 'xxwwxxxxxxy.', 'xwwxxxxxyyyy', 'xxxxxxxyyyyy', '.xxxxyyyyyy.'],
    snowstump: ['..WWWWWWW..', '.WWWWWWWWs.', '.sWWWWWsss.', '.gfsssssfg.', '.ggfffffgg.', '..gfgffgh..', '..gfgfggh..', '.ggfgfggghh'],
    pot: ['..eeeee..', '..ggggg..', '..feeef..', '.feeeeff.', 'feejjjefg', 'fejeeejfg', 'feejjjefg', '.feeeffg.', '..ffggg..'],
    chest: ['.ffffffffff.', 'fjjjjjjjjjjf', 'fjfffffffjjf', 'giiiiiiiiiig', 'gfffiaaifffg', 'gfffiaaifffg', 'giffiiiiffig', 'gifffffffffg', 'giiiiiiiiiig', '.gggggggggg.'],
    coin: ['..iii..', '.iWijj.', 'iWijijj', 'iijiijj', 'iijiijj', '.jjijl.', '..jjj..'],
    food: ['..........aa.', '.........aaaa', '.........aba.', '...eee..ab...', '.eejeeeeb....', '.ejjeeeef....', 'eejeeeeeff...', 'eeeeeeeeff...', 'eeeeeeefff...', '.eeeeefff....', '..ffffff.....'],
    magnet: ['..mmmmmmm..', '.mlllllmmm.', 'mllmmmmmmmm', 'mlmm...mmmm', 'mlm.....mmm', 'mlm.....mmm', 'mlm.....mmm', 'mlm.....mmm', 'aab.....aab', 'aab.....aab'],
    star: ['......i......', '.....iWi.....', '.....iWi.....', '....iWiij....', 'iiiiiWiiijjjj', '.iWWWiiiiijj.', '..iWi0i0ijj..', '...ii0i0ij...', '...iiiiijj...', '..iiijjjijj..', '..iij...jjj..', '.ii.......jj.'],
    bomb: ['.......ji.', '......f.i.', '.....f....', '..yyyyy...', '.ywwyyyy..', 'yywyyyyyz.', 'yyyyyyyyz.', 'yyyyyyyzz.', '.yyyyyzz..', '..zzzzz...'],
    cactus: ['.....pp.....', '....poqq....', '....poqq....', '.p..poqq....', 'po..poqq..p.', 'pq..poqq.poq', 'pq..poqq.pqq', 'pqppoqqq.pqq', '.qqqpoqqppq.', '....poqqqq..', '....poqq....', '....poqq....', '....poqq....', '....poqq....', '..bbbbbbbb..'],
    crystal: ['.....A......', '....ABB.....', '....ABB..A..', '.A..ABBC.AB.', 'AB..ABBC.ABC', 'ABC.ABBC.ABC', 'ABC.ABBCCABC', 'ABCCABBCCABC', '.BCCBBCCCBC.', '..CCCCDCCC..', '.DDDDDDDDDD.'],
    pillar: ['...ww..w....', '..wwwxxw.y..', '..wwxwxyyy..', '..wwxwxyyy..', '..wwxwxyyy..', '..wwxwxyyy..', '..wwxxxyyy..', '..wwxwxyyy..', '..wwxwxyyy..', '..wwxwxyyy..', '..wwxwxyyy..', '..wwxwxyyy..', '.wwwwwxxyyy.', 'xwwwwwwxxxyy', 'yyyyyyyyyyyy'],
    lavarock: ['....zz.......', '...zyyz..zz..', '..zyyyzzzyyz.', '.zyylyyyyyyzz', '.zylljyyylyyz', 'zyyyljyylljyz', 'zyyyyllljlyyz', 'zzyyyyljyyyzz', '.zzzzzzzzzzz.'],
    gourd: ['.....q......', '....qq......', '..jjljjljj..', '.jjljjjjljj.', '.jiljjjjljl.', '.jjljjjjljl.', '..jlljjllj..', '.qqllllllqq.'],
    hay: ['..iiiiiiiii..', '.ijiijiijiij.', 'ijijijijijijj', 'iijiijiijiijj', 'jijijijijijjj', 'ggggggggggggg', 'iijiijiijiijj', 'jijijijijijjj', '.jjjjjjjjjjj.'],
    coral: ['.A....A.....', '.AA..AA..A..', '..A..A..AA..', 'A.AA.A.AA...', 'AA.A.AAA..A.', '.AAAAAA..AA.', '...BAABAAA..', '....BAAB....', '....BBAB....', '...BBBBBB...'],
    gem1: ['..E..', '.sEE.', 'sEEEF', '.EFF.', '..F..'], gem2: ['...u...', '..stu..', '.sttuu.', 'sttuuuv', '.tuuvv.', '..uvv..', '...v...'], gem3: ['...l...', '..Ajl..', '.Ajllm.', 'Ajlllmm', '.jllmm.', '..lmm..', '...m...'],
    tower: ['...yy...', '..ywwy..', '..yyyy..', '.yyyyyy.', '..ffff..', '.ff..ff.', 'gg....gg'], ftower: ['...uu...', '..uWWu..', '..uttu..', '.uuuuuu.', '..ssss..', '.ss..ss.', 'tt....tt'],
  };
  const tree = {
    lamppost: p => { p.rect(15, 14, 2, 23, 'z').rect(15, 14, 1, 23, 'y').rect(12, 36, 8, 2, 'z').rect(11, 5, 10, 9, 'z').rect(12, 6, 8, 7, 'j').rect(13, 7, 6, 5, 'i').rect(14, 8, 3, 3, 'W').poly([[10, 5], [22, 5], [16, 0]], 'z'); },
    gear: p => { const c = [16, 27]; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2; p.line(c[0], c[1], c[0] + Math.cos(a) * 12, c[1] + Math.sin(a) * 10, 4, 'x'); } p.el(16, 27, 10, 8.5, 'wxy').el(16, 27, 5, 4, 'y').el(16, 27, 3, 2.4, 'z').rect(6, 36, 21, 2, 'y'); },
    kelp: p => { for (const [x, h, q] of [[9, 24, 1], [15, 31, -1], [22, 27, 1]]) for (let i = 0; i < h; i++) { const o = Math.sin(i * .38) * 2 * q; p.rect(x + o, 38 - i, 2, 1, i % 7 < 4 ? 'q' : 'p'); if (i % 6 === 3) p.rect(x + o + (i % 12 === 3 ? 2 : -3), 38 - i, 3, 2, 'o'); } },
    anchor: p => { p.line(16, 12, 16, 35, 3, 'y').rect(10, 14, 13, 3, 'y').el(16, 9, 4, 4, 'xyy').el(16, 9, 1.6, 1.6, 0).line(16, 36, 6, 29, 3, 'y').line(16, 36, 26, 29, 3, 'y').poly([[3, 31], [9, 30], [5, 24]], 'x').poly([[23, 30], [29, 31], [27, 24]], 'y').line(15, 13, 15, 34, 1, 'w').line(21, 9, 28, 14, 1, 'f').line(28, 14, 25, 22, 1, 'f'); },
    statue: p => { p.rect(8, 33, 16, 5, 'x').rect(8, 33, 16, 1, 'w').rect(8, 37, 16, 1, 'y').poly([[11, 14], [21, 14], [23, 33], [9, 33]], 'x').poly([[11, 14], [14, 14], [12, 33], [9, 33]], 'w').poly([[19, 14], [21, 14], [23, 33], [20, 33]], 'y').el(16, 9, 5.5, 6, 'wxy').rect(13, 8, 6, 5, 'z').rect(14, 9, 1, 1, 'E').rect(17, 9, 1, 1, 'E').rect(13, 19, 6, 3, 'w').rect(15, 17, 2, 9, 'y'); },
    bigshroom: p => { p.rect(13, 22, 7, 16, 'a').rect(18, 22, 2, 16, 'b').rect(12, 36, 9, 2, 'b').el(16, 17, 13, 10, 'lmn').rect(2, 21, 29, 7, null).poly([[4, 21], [28, 21], [24, 25], [8, 25]], 'b').el(11, 13, 3, 2, 'a').el(20, 11, 2.5, 2, 'a').el(24, 17, 2, 1.6, 'a').el(8, 18, 1.8, 1.4, 'a'); },
    bamboo: p => { for (const [x, y, h] of [[8, 8, 30], [15, 3, 35], [22, 11, 27]]) { p.rect(x, y, 3, h, 'p').rect(x + 2, y, 1, h, 'q'); for (let k = y + 5; k < y + h; k += 7) p.rect(x, k, 3, 1, 'r'); } for (const [x, y] of [[3, 12], [18, 7], [25, 16], [11, 20], [4, 25]]) p.poly([[x, y], [x + 6, y - 2], [x + 5, y + 2]], 'o'); },
    deadtree: p => { p.poly([[13, 20], [18, 20], [20, 37], [11, 37]], 'g').line(13, 20, 12, 36, 1, 'f').line(15, 22, 15, 9, 3, 'g').line(15, 15, 6, 7, 2, 'g').line(8, 9, 4, 11, 1, 'g').line(15, 12, 24, 4, 2, 'g').line(21, 7, 27, 9, 1, 'g').line(15, 9, 12, 2, 2, 'g').line(17, 19, 25, 15, 2, 'g'); },
    redtree: p => { p.rect(14, 26, 5, 12, 'g').rect(14, 26, 2, 12, 'f').el(10, 17, 8, 7, 'jlm').el(22, 17, 8, 7, 'jlm').el(16, 21, 9, 6, 'llm').el(16, 10, 9, 8, 'jlm').rect(12, 6, 3, 1, 'i').rect(20, 14, 3, 1, 'j').rect(8, 14, 2, 1, 'i'); },
    oaktree: p => { p.rect(14, 26, 5, 12, 'h').rect(14, 26, 2, 12, 'g').el(10, 17, 8, 7, 'ijf').el(22, 17, 8, 7, 'ijf').el(16, 21, 9, 6, 'jff').el(16, 10, 9, 8, 'ijf').rect(12, 6, 3, 1, 'a').rect(20, 15, 3, 1, 'i'); },
    pine: p => { p.rect(14, 32, 4, 6, 'g'); for (const [y, w] of [[33, 13], [25, 11], [17, 8]]) { p.poly([[16 - w, y], [16 + w, y], [16, y - 14]], 'r').poly([[16 - w, y], [16 - w * .3, y], [16, y - 14]], 'F').poly([[16 - w * .62, y - 5], [16 + w * .5, y - 6], [16, y - 14]], 's'); } },
  };

  // ---------- weapon and item pictures for cards (14 by 14) ----------
  const ICON = {
    shovel: ['..........ff..', '.........ffff.', '..........ffg.', '.........fg...', '........fg....', '.......fg.....', '......fg......', '.....fg.......', '..wwfg........', '.wwwxx........', 'wwwwxx........', 'wwwxxy........', 'wwxxy.........', '.xxy..........'],
    crossbow: ['..ff......ww..', '.f.wff...ww...', 'f...w.ffww....', 'f....w.xff....', 'f.....xw..f...', '.f...fg.w..f..', '.f..fg...w.f..', '..ffg.....w.f.', '..fgff.....wf.', '.fg...ff....f.', 'ffg.....ffff..', 'fg............'],
    bees: ['....ss.ss.....', '...ssss.ss....', '....sss.ss....', '...00ii00i....', '..i00ii00ii...', '.0i00ii00i0i..', '..i00ii00ii...', '...00ii00i....', '..........ss.s', '.......s.sss..', '......i0i0i...', '.....0i0i0i0..', '......i0i0i...'],
    fire: ['.....a........', '....aa........', '....ff........', '....ww........', '....ww........', '...wwww.......', '..wsjjww......', '.wsjjjjww..i..', '.wjjljjjw.ij..', '.wjlljjjw.jji.', '.wjllljjwijlj.', '..wjjjjw.jllj.', '...wwww...jl..'],
    hammer: ['....xxxxxx....', '...xwwwwwxx...', '...xwwwwxxy...', '...xxxxxxyy...', '....yygfyy....', '......gf......', '......gf......', '......gf......', '......gf......', '......gf......', '......gf......', '.....gjjf.....', '.....gfff.....'],
    bell: ['......jj......', '.....j..j.....', '......jj......', '....iiijj.....', '...iWiijjj....', '...iWiijjj....', '...iWiijjj....', '..iiWiijjjl...', '..iiiiijjjl...', '.iiiiiijjjjl..', '.jjjjjjjjlll..', '......ff......', '......gg......'],
    bones: ['.........aa...', '........aaaaa.', '........aaaab.', '.......aaabb..', '......aab.....', '.....aab......', '....aab.......', '...aab........', '.aaaab........', 'aaaab.........', 'aaabb.........', '.aab..........', '..b...........'],
    honk: ['..aaa.........', '.aaaaa....i...', 'aaaaaa..i..i..', 'aa0aajjj.i..i.', 'aaaajjj..i..i.', 'aaaajj...i..i.', '.aaaajjj.i..i.', '.aaaa...i..i..', '.waaa.....i...', '..aaaa........', '..waaaa.......'],
    storm: ['.....gggg.....', '.....ffff.....', '....w....w....', '...w..i...w...', '..w..ii....w..', '..w.iii....w..', '..w.iiiii..w..', '..w...iii..w..', '..w..ii....w..', '..w..i.....w..', '..wuuuuuuuuw..', '...wuuuuuuw...', '....wwwwww....'],
    sickle: ['....wwwww.....', '..wwwwwwwww...', '.wwx....xwww..', '.wx.......ww..', 'wx.........ww.', 'w..........wx.', '...........wx.', '..........wx..', '.........wx...', '........ff....', '.......fg.....', '......fg......', '.....fg.......'],
    stew: ['...w..w..w....', '....w..w..w...', '...w..w..w....', '..............', '.ggllljjjlllg.', '.gfljjoljjlfg.', '..gffffffffg..', '..gffffffffg..', '...gffffffg...', '....gggggg....'],
    whet: ['..........ww..', '.........wwx..', '........wwx...', '.......wwx....', '......wwx.....', '.....wwx......', '.f..wwx.......', '..fwwx........', '..gfx.........', 'xxxxxxxxxxxx..', 'xwwwwwwwwwyy..', 'yyyyyyyyyyyy..'],
    honey: ['....gggggg....', '...ggffffgg...', '....iiiiii....', '...iWiiiijj...', '..iWiiiiijjj..', '..iWaaaaajjj..', '..iiajjjajjj..', '..iiaaaaajjj..', '..iiiiiijjjj..', '...iiiijjjj...', '....jjjjjj....'],
    lamp: ['.....yyyy.....', '....y....y....', '....yyyyyy....', '...y.jjjj.y...', '...yjjiijjy...', '...yjiWWijy...', '...yjiWWijy...', '...yjjiijjy...', '...y.jjjj.y...', '...yyyyyyyy...', '..yyyyyyyyyy..'],
    lode: ['..mmm....mmm..', '.mllm....mllm.', '.mllm....mllm.', '.mllm....mllm.', '.mllm....mllm.', '.mllmm..mmllm.', '..mllmmmmllm..', '..mmllllllmm..', '....mmmmmm....'].reverse(),
    pot: ['.....yyyy.....', '......yy......', '..xxxxxxxxxx..', '.xwwxxxxxxyyy.', 'yywxxxxxxxyyyy', 'y.xwxxxxxyy.y.', 'y.xwxxxxxyy.y.', '..xxxxxxxyy...', '...xxxxyyy....', '...z....z.....'],
    clover: ['...pp...pp....', '..poop.poop...', '..pooopooop...', '...pooooop....', '..ppooooopp...', '.poooopoooop..', '.pooop.pooop..', '..ppp.q.ppp...', '......q.......', '.......q......', '.......qq.....'],
    feather: ['..........ss..', '........sssst.', '.......ssstst.', '......sstssst.', '.....sstsstt..', '....sstssttt..', '...sstssttt...', '...ststttt....', '..stttt.......', '..b...........', '.b............', 'b.............'],
    glass: ['..ffffffffff..', '...gaaaaaag...', '...waiiiiaw...', '....wiiiiw....', '.....wiiw.....', '......iw......', '.....waiw.....', '....waiaaw....', '...waaiiaaw...', '...waiiiiaw...', '...giiiiiig...', '..ffffffffff..'],
    boots: ['...ff.........', '..ffffff......', '..feeefg......', '...feefg......', '...feefg......', '...feefg......', '...feeffg.....', '...feeeeffg...', '...feeeeeeffg.', '...ffffffffff.', '...hhhhhhhhhh.'],
    might: ['...ddd........', '..ddddd.......', '..ddddde......', '..eddde..dd...', '...ddd.dddddd.', '...ddddddddde.', '...ddddddddee.', '....ddddddee..', '....eddddee...', '....mmmmm.....', '....mmmmm.....'],
    hp: ['..mmm...mmm...', '.mlllm.mlllm..', 'mlAAllmlllllm.', 'mlAlllllllllm.', 'mlllllllllllm.', '.mlllllllllm..', '..mlllllllm...', '...mlllllm....', '....mlllm.....', '.....mlm......', '......m.......'],
    armor: ['.gg.ggggg.gg..', 'gfffgfffgfffg.', 'gfffffjfffffg.', 'gggffffffffgg.', '..gfffjffffg..', '..gffffffffg..', '..gfffjffffg..', '..gffffffffg..', '..gfffjffffg..', '..ggggggggg...'],
    haste: ['.......i......', '......ii......', '.....iii......', '....iiii......', '...iiiiiiii...', '..iiiiiiii....', '......iii.....', '.....iii......', '.....ii.......', '....ii........', '....i.........'],
    growth: ['..............', '.uuuuu.uuuuu..', 'uaaaaauaaaaau.', 'uayyyauayyyau.', 'uaaaaauaaaaau.', 'uayyyauayyyau.', 'uaaaaauaaaaau.', 'uayyaauayyaau.', 'uaaaaauaaaaau.', '.uuuuuuuuuuu..'],
    greed: ['.....ff.......', '....ffff......', '.....gg.......', '....ffff......', '...ffffff.....', '..fffiifff....', '.fffijjifff...', '.fffijjifff.i.', '.ffffiiffffijj', '..fffffffff.jj', '...ggggggg....'],
    reroll: ['...EEEEE......', '..EE...EE..E..', '.EE.....EEEE..', '.E.......EEE..', '........EEEE..', '..............', '.EEEE.........', '.EEE.......E..', '.EEEE.....EE..', '.E..EE...EE...', '.....EEEEE....'],
    revive: ['.....iiii.....', '....i....i....', '.....iiii.....', '......aa......', '.ss..aaaa..ss.', 'ssss.aaaa.ssss', 'sssssaaaasssss', '.ssssaaaassss.', '..tssaaaasst..', '.....aaaa.....', '....aaaaaa....'],
    spear: ['...........ww.', '..........wwW.', '.........wwWw.', '........xwww..', '.......mxx....', '......fmm.....', '.....fg.m.....', '....fg........', '...fg.........', '..fg..........', '.fg...........', 'fg............'],
    dice: ['...aaaaaaaa...', '..aaaaaaaaab..', '..a00aaa00ab..', '..a00aaa00ab..', '..aaaaaaaaab..', '..aaaammaaab..', '..aaaammaaab..', '..aaaaaaaaab..', '..a00aaa00ab..', '..a00aaa00ab..', '..aaaaaaaaab..', '...bbbbbbbb...'],
    snow: ['....ssssss....', '..sstttttss...', '.sttttWttttss.', '.sttWtttttWts.', '.stttrrttttts.', '.sttrrrrtWtts.', '.sWrrrrrrttts.', '.stttggtttts..', '..WWWWWWWWWW..', '...ffffffff...', '..gffffffffg..', '..gggggggggg..'],
    turret: ['..........yy..', '.......yyyww..', '.....yyyyyww..', '...yyyyyyyyy..', '..yywwyyyyy...', '..yywyyyy.....', '..yyyyyy......', '...fggf.......', '..ffggff......', '.gff..ffg.....', '.gg....gg.....'],
    thorn: ['....pp.p......', '..qqpppqqp....', '.pq.....qqp...', 'pqq......qq.p.', '.q........qpp.', 'pq...ll...qq..', '.q..lAAl..q...', 'pqp..ll...qp..', '.qq......qq...', '..qqp..qqqp...', '.p.qqqqqp.....', '....p..p......'],
    cat: ['.y......y.....', '.yy....yy.....', '.yyyyyyyy.....', '.yyyyyyyy.....', '.yo0yy0oy...y.', '.yyyyyyyy..yy.', '.yyyAAyyy...y.', '..yyyyyy...yy.', '..yyyyyyyyyy..', '.yyyyyyyyyyy..', '.yyyyyyyyyy...', '.wwy.wwyyww...'],
    speed: null, magnet: null, feast: null, purse: null, crit: null,
  };
  ICON.luck = THING.star; ICON.extra = ['......ww......', '......www.....', 'ffffffwwww....', '......www.....', '......ww......', '..........ii..', '......ww..ii..', '......wwwiiii.', 'ffffffwwwiiii.', '......www.ii..', '......ww..ii..'];
  ICON.speed = ICON.boots; ICON.magnet = ICON.lode; ICON.feast = ICON.stew; ICON.purse = ICON.greed;

  const SHOT = {
    crossbow: ['f........', 'fgggggwwW', 'f........'], ballista: ['l..........w.', 'llgggggggwwwW', 'llgfffffgwwwW', 'l..........w.'], arrow: ['a......', 'affffww', 'a......'],
    bone: ['aa...aa', 'aaaaaab', 'bb...bb'], bones: ['aa....aa', 'aaaaaaab', 'aabbbbab', 'bb....bb'],
    skull: ['..aaaaa..', '.aaaaaaa.', '.a00a00a.', '.a00a00a.', '.baa0aab.', '..a0a0a..', '..bbbbb..'],
    bee: ['..ss.', '.ss..', 'i0i0i', 'i0i0i'], sickle: null,
    flame: ['..i..', '.ii..', '.iji.', 'jjijj', 'jljlj', '.lll.'], flame2: ['...i.', '..ii.', '.iij.', '.jijj', 'jjjlj', '.lll.'],
    soul: ['..E..', '.EsE.', 'EsWsE', '.EsE.', '..E..'], seed: ['.jj.', 'jiij', 'ljjl', '.ll.'], venom: ['.oo.', 'oWop', 'oopp', '.pp.'], leaf: ['..jj.', '.jllj', 'jllj.', 'jjl..'], snow: ['.WWW.', 'WWWWs', 'WWWss', 'WWsst', '.sst.'], ember: ['.ll.', 'ljjl', 'ljil', '.ll.'], ice: ['..s..', '.sWt.', 'sWWtt', '.ttt.', '..t..'], rock: ['.ww.', 'wWwx', 'wwxx', '.xx.'], hex: ['..B..', '.BAB.', 'BAWAB', '.BAB.', '..B..'], tear: ['.jj.', 'jWij', 'jiij', '.jj.'],
    hammer: ['.xxxxxx.', 'xwwwwwxy', 'xwwwxxyy', 'xxxxxyyy', '..gf....', '..gf....', '..gf....'], shell: ['.yy.', 'ywyy', 'yyyz', '.zz.'], barrel: ['yyyyxw', 'xwwwwW', 'yyyyxw'], dice: ['aaaaaa', 'a0aa0a', 'aaaaaa', 'a0aa0a', 'bbbbbb'], rune: ['.EE.', 'EiiE', 'EiiE', '.EE.'], cog: ['.w.w.', 'wwwww', '.w0w.', 'wwwww', '.w.w.'], ink: ['.CC.', 'CBCC', 'CCCD', '.DD.'], plume: ['..yy.', '.yxy.', 'yxy..', 'yy...'], spark: ['..i..', '.iWi.', 'iWWWi', '.iWi.', '..i..'],
    bottle: ['..aa..', '..ww..', '.wjjw.', 'wjjjjw', 'wjlljw', '.wwww.'],
  };

  // The same picture in another coat of paint: { from: to } in palette letters.
  const recolour = (p, map) => { const q = clone(p), m = {}; for (const k in map) m[PAL[k]] = PAL[map[k]]; q.d = q.d.map(v => m[v] || v); return q; };
  const COAT = {
    mort2: ['mort', { o: 's', p: 't', q: 'u', u: 'q', v: 'r', f: 'y', j: 'x', g: 'z' }], choir2: ['choir', { m: 'v', n: 'D', i: 's', a: 's', b: 't', l: 'i' }], nan2: ['nan', { E: 'l', F: 'm', B: 'y', A: 'x', C: 'z' }],
    rind2: ['rind', { j: 'p', l: 'q', i: 'o', f: 'r', n: 'h' }], weaver2: ['weaver', { B: 's', C: 't', D: 'u', A: 'W', h: 'v', g: 'v' }], oak2: ['oak', { j: 'A', l: 'B', i: 'a', m: 'C', f: 'x', g: 'y', h: 'z' }],
    grumble2: ['grumble', { W: 'i', s: 'j', t: 'l', u: 'h', v: 'n' }], warden2: ['warden', { x: 'b', y: 'c', z: 'g', w: 'a', n: 'F', h: 'r' }], king2: ['king', { s: 'A', t: 'B', u: 'C', v: 'D', D: 'h' }],
    tick2: ['tick', { f: 'x', e: 'w', g: 'y', h: 'n', a: 't', b: 'u', y: 'm', z: 'n' }], kraken2: ['kraken', { A: 's', B: 't', C: 'u', D: 'v', i: 'l' }], crow2: ['crow', { x: 'W', y: 'w', z: 'x', i: 'A', j: 'l', l: 'u' }],
    heart: ['oak', { j: 'E', l: 'F', i: 's', m: 'v', f: 'y', g: 'z', h: '0' }],
  };
  const EVO = { shovel: { w: 'i', x: 'j', y: 'l', f: 'm', g: 'n' }, crossbow: { f: 'm', g: 'n', w: 'i' }, bees: { i: 'l', s: 'A' }, fire: { i: 's', j: 't', l: 'u' }, hammer: { w: 'i', x: 'j', y: 'l', f: 'm', g: 'n' }, bell: { i: 's', j: 't', l: 'u', f: 'v' }, honk: { a: 'i', w: 'j', i: 'l' }, storm: { u: 'C', w: 'B', f: 'y', g: 'z' }, sickle: { w: 'i', x: 'j', f: 'C', g: 'D' }, spear: { w: 'i', W: 'a', x: 'j', m: 'l', f: 'm', g: 'n' }, dice: { a: 'i', b: 'j', m: 'l' }, snow: { s: 'A', t: 'B', r: 'C', f: 'y', g: 'z' }, turret: { y: 'l', w: 'i', f: 'y', g: 'z' }, thorn: { p: 'l', q: 'm', l: 'i', A: 'a' }, cat: { y: 'C', w: 'B', o: 'i' } };
  const SKULLS = ['....aaaaaa....', '...aaaaaaaa...', '..aaaaaaaaaa..', '..aa00aa00aa..', '..aa0laa0laa..', '..aaaaaaaaaa..', '..baaa00aaab..', '...aaaaaaaa...', '...a0a0a0a0...', '....bababa....', '.i....i.....i.', '..j..ij...ij..'];

  // The second tier: two weapons in one picture.
  const DUO = {
    grave: ['..i...ii...i..', '..ii.iiii.ii..', '..iiiimmiiii..', '..jjjjmmjjjj..', '...aaaaaaaa...', '..aaaaaaaaaa..', '..aa0EaaE0aa..', '..aa00aa00aa..', '..baaa00aaab..', '...aaaaaaaa...', '...a0a0a0a0...', '....bababa....'],
    bolt: ['.........iiii.', '........iiii..', '.......iiii...', 's.....iiii....', 'ss...iiiiiii..', '.ss.iiiiiii...', '..ssjjjiii....', '..gsssiii.....', '.gf.sssi......', 'gf...sss......', '......sss.....', '.......sssss..', '........sWWs..', '........ssss..'],
    hive: ['......i...i...', '...i.ii..ii...', '...iijii.iji..', '..iijljjijli..', '..jllllllllj..', '.jjiiiiiiiijj.', '.lffffffffffl.', '.liiiiiiiiiil.', '.lfff0000fffl.', '.liii0000iiil.', '..lff0000ffl..', '..liiiiiiiil..', '...llffffll...'],
    moon: ['....WWWWW.....', '..WWWWss......', '.WWWss........', '.WWs...xxxxx..', 'WWs...xwwwwxy.', 'WWs...xxxxxyy.', 'WWs.....gf....', 'WWs.....gf....', 'WWWs....gf....', '.WWs....gf..W.', '.WWWss..gfWWW.', '..WWWWWWWWWW..', '....WWWWWW....'],
    doom: ['.l....ii....l.', 'l....i..i....l', 'l..l.iiii.l..l', 'l.l.iWiijj.l.l', 'l.l.iWiijj.l.l', 'l.l.iWiijj.l.l', 'l.l.iWiijj.l.l', 'l..iiWiijjj..l', 'l..iiiiijjj..l', '.liiiiiijjjjl.', '..jjjjjjjjjj..', '......mm......', '.....mmmm.....', '......mm......'],
    fate: ['......WW......', '..i..iWWi..i..', '...i.iwwi.i...', '....iiwwii....', '.ii.aaaaaa.ii.', 'WWwiaammaaiwWW', 'WWwiaammaaiwWW', '.ii.aaaaaa.ii.', '....iiwwii....', '...i.iwwi.i...', '..i..iWWi..i..', '......WW......'],
    fort: ['...s......s...', '..sWs....yyyy.', '...s...yyyyWW.', '.....yyyyyyWW.', '...uuuuuuyyy..', '..uttttttuu...', '..utWttttuu...', '..uttttttuu.s.', '..uuuuuuuu.sWs', '...fggggf...s.', '..ff....ff....', '.gg......gg...'],
    wild: ['..p.qqqqqq.p..', '.qqq......qqq.', 'pq..C....C..qp', 'q...CC..CC...q', 'qp..CCCCCC..pq', 'q...CiCCiC...q', 'qp..CCCCCC..pq', 'q....CAAC....q', 'pq..CCCCCC..qp', '.qqqCCCCCCqqq.', '..p.qqqqqq.p..'],
  };
  const CATS = [['y.......y.y', 'y......yyyy', '.yyyyyyyoyo', '..yyyyyyyyy', '..yyyyyyy..', '.y.y..y.y..', 'y...y.y..y.'], ['........y.y', 'yy.....yyyy', '..yyyyyyoyo', '..yyyyyyyyy', '..yyyyyyy..', '...yy.yy...', '...y...y...']];
  ICON.slot = ['....aaaaaaaa..', '....abbbbbba..', '.uuuuuuuub.a..', '.ussssssua.a..', '.usssissua.a..', '.usssissua.a..', '.usiiiiiua.a..', '.usssissua.a..', '.usssissua.a..', '.ussssssuaaa..', '.uuuuuuuu.....'];

  // ---------- build everything once ----------
  const S = {}; // name -> { w, h, f: [frames], fl: [flipped], hit: [white], hitl }
  function add(name, frames, { line = true } = {}) {
    const F = frames.map(p => line ? p.outline() : p);
    S[name] = { w: F[0].w, h: F[0].h, f: F.map(p => p.canvas()), fl: F.map(p => p.canvas(true)), hit: F.map(p => p.canvas(false, '#ffffff')), hitl: F.map(p => p.canvas(true, '#ffffff')) };
  }
  const raw = {};
  const clone = p => { const q = new Pix(p.w, p.h); q.d = p.d.slice(); return q; };
  function build() {
    for (const k in HERO) add('h_' + k, [0, 1, 0, 2].map(f => limbs(HERO[k].rows, HERO[k].legs, f)));
    for (const k in MON) { raw[k] = MON[k].frames ? MON[k].frames.map(r => fromRows(r)) : [1, 2].map(f => limbs(MON[k].rows, MON[k].legs, f)); }
    for (const [n, m] of [['1', { u: 'm', v: 'n' }], ['2', { u: 'f', v: 'g' }]]) add('m_zombie' + n, [1, 2].map(f => limbs(MON.zombie.rows.map(r => r.replace(/[uv]/g, c => m[c])), MON.zombie.legs, f)));
    raw.slime = [slime(0, true), slime(1, true)]; raw.slimelet = [slime(0), slime(1)];
    for (const k in raw) { const big = raw[k].map(p => { const q = clone(p).outline().twice(); const r = new Pix(q.w + 2, q.h + 2); q.d.forEach((v, i) => { if (v) r.d[(Math.floor(i / q.w) + 1) * r.w + i % q.w + 1] = v; }); return r; }); add('m_' + k, raw[k]); add('l_' + k, big, { line: false }); add('e_' + k, big.map(p => p.outline('i')), { line: false }); }
    for (const k in BOSSES) add('b_' + k, [0, 1, 2].map(f => BOSSES[k](f)), { line: false });
    for (const k in COAT) add('b_' + k, [0, 1, 2].map(f => recolour(BOSSES[COAT[k][0]](f), COAT[k][1])), { line: false });
    for (const k in ICON) if (ICON[k] && EVO[k]) add('evo_' + k, [recolour(fromRows(ICON[k]), EVO[k])]); add('evo_bones', [fromRows(SKULLS)]); for (const k in DUO) add('duo_' + k, [fromRows(DUO[k])]);
    for (const k in THING) add(k, [fromRows(THING[k])]);
    for (const k in tree) { const p = new Pix(32, 40); tree[k](p); add(k, [p]); raw[k] = p; }
    add('pinktree', [recolour(raw.redtree, { j: 's', l: 'A', m: 'B', i: 'W' })]); add('darktree', [recolour(raw.deadtree, { g: 'z', f: 'y' })]);
    add('s_cat', CATS.map(r => fromRows(r))); add('s_wcat', CATS.map(r => recolour(fromRows(r), { y: 'C', o: 'i' })));
    S.it_magnet = S.magnet; S.it_pot = S.pot; // the shop has pictures of the same name
    add('star', [fromRows(THING.star), recolour(fromRows(THING.star), { i: 'A', j: 'B' }), recolour(fromRows(THING.star), { i: 's', j: 't' })]);
    for (const k in SHOT) if (SHOT[k]) add('s_' + k, [fromRows(SHOT[k])]);
    for (const [n, k, m] of [['gskull', 'skull', { a: 'i', b: 'j' }], ['tbolt', 'ballista', { l: 'i', g: 's', f: 't', w: 'W' }], ['fbee', 'bee', { i: 'l', s: 'i' }], ['gdice', 'dice', { a: 'i', b: 'j' }], ['ishell', 'shell', { y: 't', w: 'W', z: 'u' }]]) add('s_' + n, [recolour(fromRows(SHOT[k]), m)]); // shots of the second tier
  }
  // Pixel-true rotation: 24 fixed angles, nearest pixel, drawn once and kept.
  const spun = new Map();
  function spin(name, a, scale = 1) {
    const i = ((Math.round(a / TAU * 24) % 24) + 24) % 24, k = name + i + '_' + scale; let c = spun.get(k); if (c) return c;
    const s = S[name] ? S[name].f[0] : sickle(name), n = Math.ceil(Math.hypot(s.width, s.height) * scale) + 2; c = mk(n, n); const g = c.getContext('2d', CPU), src = s.getContext('2d', CPU).getImageData(0, 0, s.width, s.height), out = g.createImageData(n, n), co = Math.cos(-i / 24 * TAU), si = Math.sin(-i / 24 * TAU);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (x - n / 2 + .5) / scale, dy = (y - n / 2 + .5) / scale, u = Math.floor(dx * co - dy * si + s.width / 2), v = Math.floor(dx * si + dy * co + s.height / 2); if (u < 0 || v < 0 || u >= s.width || v >= s.height) continue; const p = (v * s.width + u) * 4, q = (y * n + x) * 4; for (let z = 0; z < 4; z++) out.data[q + z] = src.data[p + z]; }
    g.putImageData(out, 0, 0); spun.set(k, c); return c;
  }
  const blades = {};
  function sickle(name) { if (blades[name]) return blades[name]; const r = +name.slice(6), p = new Pix(r * 2 + 6, r * 2 + 6), c = r + 2.5; p.el(c, c, r, r, ['W', 'w', 'x']); for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (Math.hypot(x - c - r * .38, y - c - r * .12) < r * .8) p.d[y * p.w + x] = null; return blades[name] = p.outline().canvas(); }

  // ---------- small numbers over monsters ----------
  const DIG = ['####.##.##.####', '.#.##..#..#.###', '###..####.#####'.replace(/x/g, ''), '###..####..####', '#.##.####..#..#', '####..###..####', '####..####.####', '###..#..#..#..#', '####.#####.####', '####.####..####'];
  DIG[2] = '###..#####..###'; DIG[3] = '###..####..####'; DIG[9] = '####.####..####';
  const nums = new Map();
  function number(n, colour) {
    const k = n + colour; let c = nums.get(k); if (c) return c; if (nums.size > 900) nums.clear();
    const t = String(n), p = new Pix(t.length * 4 + 1, 7); [...t].forEach((ch, i) => { const m = ch === '+' ? '....#.###.#....' : DIG[+ch]; for (let q = 0; q < 15; q++) if (m[q] === '#') p.set(1 + i * 4 + q % 3, 1 + Math.floor(q / 3), colour); });
    c = p.outline().canvas(); nums.set(k, c); return c;
  }

  // ---------- ground ----------
  // One row for each place in sim.js. air: what drifts by, and its colours.
  const LAND = [
    { base: '#2f5650', lite: '#386459', dark: '#284a47', blade: '#4d8268', speck: ['#6f9c74', '#cfba92', '#4d8268'], edge: '#0d1a24', air: ['fly', '#cde56a'] },
    { base: '#6a4a38', lite: '#785640', dark: '#5b3f33', blade: '#8d6a43', speck: ['#d9722f', '#eba743', '#a63c33', '#c9602e'], edge: '#1d1018', air: ['leaf', '#f2a33f', '#d9722f'] },
    { base: '#7fa3ba', lite: '#93b5c8', dark: '#7094ad', blade: '#a9c8d6', speck: ['#c9e0e8', '#dff0f3', '#5f84a0'], edge: '#142338', air: ['snow', '#ffffff'] },
    { base: '#bd9156', lite: '#c99d61', dark: '#ae844c', blade: '#9a7340', speck: ['#e6c98a', '#8f6a3e', '#f0dca6'], edge: '#2a1a14', air: ['dust', '#f0dca6', '#e6c98a'] },
    { base: '#43395a', lite: '#4d4367', dark: '#3a314f', blade: '#6b5a8c', speck: ['#efa9c6', '#b863bb', '#cde56a'], edge: '#120d20', air: ['fly', '#efa9c6'] },
    { base: '#35503a', lite: '#3e5c40', dark: '#2c4637', blade: '#5f7f45', speck: ['#86ba4c', '#8d745a', '#5fc8aa'], edge: '#0b1712', air: ['fly', '#5fc8aa'] },
    { base: '#5d6470', lite: '#676e7b', dark: '#535965', blade: '#7c8591', speck: ['#8f98a5', '#474c59', '#a5adb8'], edge: '#12141d', air: ['dust', '#a5adb8'] },
    { base: '#6f5a2c', lite: '#7c6632', dark: '#624f27', blade: '#9a8a3c', speck: ['#f2a33f', '#cde56a', '#4c3c22'], edge: '#1a1208', air: ['leaf', '#fbdc6a', '#f2a33f'] },
    { base: '#3a3a66', lite: '#444476', dark: '#32325a', blade: '#5f62a8', speck: ['#8dcbe8', '#efa9c6', '#b863bb'], edge: '#0c0c22', air: ['fly', '#8dcbe8'] },
    { base: '#4a2f33', lite: '#563639', dark: '#3f292e', blade: '#7a3f34', speck: ['#e0603a', '#f2a33f', '#2b1c22'], edge: '#170a0e', air: ['ember', '#f2a33f', '#e0603a'] },
    { base: '#33476b', lite: '#3b5178', dark: '#2c3e5f', blade: '#5672a0', speck: ['#bcc4d0', '#8dcbe8', '#cfba92'], edge: '#0a1022', air: ['fly', '#def3f4'] },
    { base: '#6b9559', lite: '#77a264', dark: '#5f874f', blade: '#94c07a', speck: ['#efa9c6', '#f8d0e0', '#ffffff'], edge: '#15241c', air: ['leaf', '#f8d0e0', '#efa9c6'] },
    { base: '#cbb27f', lite: '#d8c190', dark: '#6fa9b0', blade: '#b0955f', speck: ['#efa9c6', '#ffffff', '#a5834f'], edge: '#14303a', air: ['dust', '#ffffff'] },
    { base: '#4b443f', lite: '#565049', dark: '#413a37', blade: '#6e655c', speck: ['#a5653f', '#828b9f', '#f2a33f'], edge: '#110e0e', air: ['ember', '#e0603a', '#a5653f'] },
    { base: '#4c5230', lite: '#575e37', dark: '#41472a', blade: '#737c42', speck: ['#8d745a', '#e0603a', '#cfba92'], edge: '#12140a', air: ['leaf', '#737c42', '#cfba92'] },
    { base: '#4a5f73', lite: '#556b80', dark: '#405365', blade: '#7b93a8', speck: ['#9db4c6', '#fbdc6a', '#33424f'], edge: '#0d1520', air: ['rain', '#9db4c6'] },
    { base: '#9c5f5a', lite: '#a86b63', dark: '#8c5454', blade: '#c58a74', speck: ['#f6c08a', '#efa9c6', '#743f96'], edge: '#200f1a', air: ['dust', '#f6c08a', '#efa9c6'] },
    { base: '#5a2c38', lite: '#663440', dark: '#4d2632', blade: '#8a4450', speck: ['#b0303f', '#e0603a', '#cde56a'], edge: '#16080e', air: ['leaf', '#b0303f', '#e0603a'] },
    { base: '#858898', lite: '#9294a4', dark: '#777a8a', blade: '#a5a8b5', speck: ['#c5c8d2', '#666978', '#f6eedb'], edge: '#08080f', air: ['fly', '#ffffff'] },
    { base: '#24303a', lite: '#2b3944', dark: '#1e2831', blade: '#3f6b5c', speck: ['#5fc8aa', '#b0303f', '#cfba92'], edge: '#05080c', air: ['ember', '#5fc8aa', '#b863bb'] },
    { base: '#4a4356', lite: '#544d61', dark: '#403a4b', blade: '#6f6480', speck: ['#fbdc6a', '#8d745a', '#cfba92'], edge: '#0c0a14', air: ['fly', '#fbdc6a'] },
    { base: '#6d5a44', lite: '#79664e', dark: '#604f3c', blade: '#93795a', speck: ['#bcc4d0', '#f2a33f', '#4b3f33'], edge: '#17110c', air: ['dust', '#cfba92'] },
    { base: '#2d6a72', lite: '#35777f', dark: '#265c65', blade: '#4c9a94', speck: ['#5fc8aa', '#efa9c6', '#def3f4'], edge: '#06202a', air: ['snow', '#8dcbe8'] },
    { base: '#6e737f', lite: '#7a7f8b', dark: '#616672', blade: '#8f9666', speck: ['#33344e', '#a5adb8', '#8f9666'], edge: '#10131c', air: ['leaf', '#33344e', '#525770'] },
    { base: '#c4b48f', lite: '#d0c19d', dark: '#b4a480', blade: '#978761', speck: ['#f6eedb', '#8d745a', '#e0603a'], edge: '#251c14', air: ['leaf', '#f6eedb', '#ffffff'] },
    { base: '#b9b6c4', lite: '#c6c4d0', dark: '#a9a6b6', blade: '#d9d8e2', speck: ['#ffffff', '#8dcbe8', '#8b889b'], edge: '#1c1c30', air: ['dust', '#ffffff'] },
    { base: '#34505c', lite: '#3c5b68', dark: '#2d4651', blade: '#6b8a74', speck: ['#cfba92', '#f6eedb', '#5fc8aa'], edge: '#081319', air: ['snow', '#5fc8aa'] },
    { base: '#7b7a3e', lite: '#878648', dark: '#6c6b36', blade: '#a5a352', speck: ['#fbdc6a', '#55542c', '#c9c56e'], edge: '#141309', air: ['rain', '#c9c56e'] },
    { base: '#8a5f7c', lite: '#966a88', dark: '#7b546f', blade: '#b0809e', speck: ['#fbdc6a', '#5fc8aa', '#e0603a', '#8dcbe8'], edge: '#1d0f1c', air: ['fly', '#fbdc6a'] },
    { base: '#1f2740', lite: '#262f4b', dark: '#192036', blade: '#3d4c78', speck: ['#8dcbe8', '#525770', '#b863bb'], edge: '#03040c', air: ['fly', '#8dcbe8'] },
    { base: '#8fb4d8', lite: '#a3c4e2', dark: '#7ea4ca', blade: '#c4dcef', speck: ['#ffffff', '#f8d0e0', '#def3f4'], edge: '#1f3357', air: ['leaf', '#ffffff', '#f8d0e0'] },
    { base: '#7a4a35', lite: '#87543d', dark: '#6b402e', blade: '#a5653f', speck: ['#4a86c8', '#cf8f62', '#3d2a26'], edge: '#160c0a', air: ['rain', '#8d9db0'] },
    { base: '#273a55', lite: '#2f4462', dark: '#203149', blade: '#4a86c8', speck: ['#8dcbe8', '#4a86c8', '#131c2c'], edge: '#060b16', air: ['ember', '#8dcbe8', '#4a86c8'] },
    { base: '#77704f', lite: '#837c5a', dark: '#696245', blade: '#9c9468', speck: ['#f6eedb', '#cfba92', '#b0303f'], edge: '#14120a', air: ['leaf', '#cfba92', '#f6eedb'] },
    { base: '#5b7f9e', lite: '#678cab', dark: '#50728f', blade: '#8dcbe8', speck: ['#def3f4', '#efa9c6', '#ffffff'], edge: '#0d1b2c', air: ['fly', '#ffffff'] },
    { base: '#4e4a4e', lite: '#595559', dark: '#444044', blade: '#7d4b43', speck: ['#e0603a', '#2a272a', '#9a949a'], edge: '#0d0a0c', air: ['snow', '#9a949a'] },
    { base: '#46407a', lite: '#514b88', dark: '#3c366b', blade: '#7a6fc0', speck: ['#fbdc6a', '#ffffff', '#8dcbe8'], edge: '#0b0820', air: ['fly', '#fbdc6a'] },
    { base: '#b46a72', lite: '#c07780', dark: '#a35d66', blade: '#dba0a4', speck: ['#ffffff', '#6c1f3a', '#f6d3d5'], edge: '#250a14', air: ['snow', '#f6d3d5', '#ffffff'] },
    { base: '#4f6664', lite: '#5a7270', dark: '#455a58', blade: '#7d9891', speck: ['#fbdc6a', '#33424f', '#bcc4d0'], edge: '#0a1213', air: ['dust', '#bcc4d0'] },
    { base: '#3b2f52', lite: '#45385f', dark: '#322746', blade: '#7a5a9a', speck: ['#f6eedb', '#fbdc6a', '#b863bb'], edge: '#07040f', air: ['ember', '#fbdc6a', '#f6eedb'] },
  ];
  const BONES = { 0: 1, 3: 1, 6: 1, 10: 1, 13: 1, 18: 1, 19: 1, 25: 1, 29: 1, 33: 1, 38: 1 }; // places with old bones lying about
  const smooth = t => t * t * (3 - 2 * t);
  function noise(x, y, s, seed) { const i = Math.floor(x / s), j = Math.floor(y / s), u = smooth(x / s - i), v = smooth(y / s - j), h = SIM.hash; return (h(i, j, seed) * (1 - u) + h(i + 1, j, seed) * u) * (1 - v) + (h(i, j + 1, seed) * (1 - u) + h(i + 1, j + 1, seed) * u) * v; }
  const CH = 96, chunks = new Map(), rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function chunk(stage, i, j) {
    const k = stage + ',' + i + ',' + j; let c = chunks.get(k); if (c) return c; if (chunks.size > 90) chunks.delete(chunks.keys().next().value);
    const L = LAND[stage], B = rgb(L.base), T = rgb(L.lite), D = rgb(L.dark); c = mk(CH, CH); const g = c.getContext('2d', CPU), im = g.createImageData(CH, CH);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) { const X = i * CH + x, Y = j * CH + y, n = noise(X, Y, 44, 3 + stage) * .7 + noise(X, Y, 13, 9 + stage) * .3 + (((X + Y) & 1) ? .012 : -.012), q = n > .59 ? T : n < .4 ? D : B, p = (y * CH + x) * 4; im.data[p] = q[0]; im.data[p + 1] = q[1]; im.data[p + 2] = q[2]; im.data[p + 3] = 255; }
    g.putImageData(im, 0, 0);
    for (let n = 0; n < 26; n++) {
      const r = q => SIM.hash(i * 31 + n, j * 17 + q, 77 + stage), x = 3 + Math.floor(r(1) * (CH - 8)), y = 4 + Math.floor(r(2) * (CH - 8)), kind = r(3);
      if (kind < .62) { g.fillStyle = L.blade; g.fillRect(x, y, 1, 3); g.fillRect(x + 2, y - 1, 1, 4); g.fillRect(x + 4, y + 1, 1, 2); }
      else if (kind < .93) { g.fillStyle = L.speck[Math.floor(r(4) * L.speck.length)]; g.fillRect(x, y, 2, 1); if (r(5) > .5) g.fillRect(x + 1, y + 1, 2, 1); }
      else if (BONES[stage]) { g.fillStyle = '#cfba92'; g.fillRect(x, y, 5, 1); g.fillRect(x - 1, y - 1, 1, 1); g.fillRect(x - 1, y + 1, 1, 1); g.fillRect(x + 5, y - 1, 1, 1); g.fillRect(x + 5, y + 1, 1, 1); }
      else { g.fillStyle = L.dark; g.fillRect(x, y, 5, 3); g.fillStyle = L.lite; g.fillRect(x + 1, y, 2, 1); }
    }
    chunks.set(k, c); return c;
  }

  // Picture for the page (cards, buttons): the same pixels, as a data URL. The size in CSS pixels is up to the page.
  const urls = {};
  function url(name) { if (urls[name]) return urls[name]; const src = ICON[name] ? fromRows(ICON[name]).outline().canvas() : S[name].f[0]; return urls[name] = src.toDataURL(); }
  const size = name => ICON[name] ? [Math.max(...ICON[name].map(r => r.length)) + 2, ICON[name].length + 2] : [S[name].w, S[name].h];

  return { PAL, S, Pix, build, spin, number, chunk, CH, LAND, url, size, INK, mk, TAU };
})();
