// The tunes of Rattlewood, read by music.js. Numbers are steps of the scale, ' an octave up, - holds, . rests, | bar.
const SONGS = {
  camp: { // the camp fire
    bpm: 86, key: 57, scale: 'minor', sing: 12, lead: ['flute', 'pluck', 'keys'], form: ['I', 'A', 'B', 'A+', 'B'],
    parts: {
      I: { ch: '1 6', mel: '. . . . . . . . | . . . . . . . .' },
      A: { ch: '1 6 3 7 1 4 V 1', mel: "5 - - 3 1 - 3 - | 6 - - 3 1 - 3 - | 5 - 7 - 5 - 3 - | 4 - - 2 7, - 2 - | 3 - 5 - 1' - 5 - | 6 - - 4 1 - 4 - | 5 - 2 - 7#, - 2 - | 1 - - - - - . ." },
      B: { ch: '6 7 1 1 4 1 V 1', mel: "1' - - 6 3 - 6 - | 2' - - 7 4 - 7 - | 3' - 1' - 5 - 1' - | 5 - - - 3 - 5 - | 6 - 4 - 1' - 6 - | 5 - 3 - 1' - 5 - | 2' - 7# - 5 - 7# - | 1' - - - . . . ." },
    },
    comp: { ins: 'pluck', pat: '0 1 2 1 3 1 2 1', oct: 0, v: .055, len: 1.8 }, pad: { ins: 'warm', v: .012 }, bass: { pat: '0 . . . . . 5 .', v: .2, len: 3, oct: -12 },
    drums: { kick: 'o...............', brush: '....o.......o...' },
  },
  hunt: { // the first woods: run
    bpm: 128, key: 57, scale: 'minor', sing: 12, lead: ['pulse', 'square', 'reed'], form: ['I', 'A', 'A+', 'B', 'A', 'B+'],
    parts: {
      I: { ch: '1 V', mel: '. . . . . . . . | . . . . . . . .' },
      A: { ch: '1 1 6 7 1 1 4 V', mel: "1 1 . 3 . 5 . 3 | 1' - 5 - 3 - 5 - | 6 6 . 3 . 1 . 3 | 4 - 7 - 2' - 7 - | 1' 1' . 5 . 3 . 5 | 3' - 1' - 5 - 3 - | 4 4 . 6 . 1' . 6 | 5 - 7# - 2' - - -" },
      B: { ch: '3 7 1 6 3 7 4 V', mel: "5 - - 3 7 - 5 - | 4 - - 2 7 - 4 - | 3 - - 1 5 - 3 - | 3 - 6 - 1' - 6 - | 7 - - 5 3' - 7 - | 2' - - 7 4' - 2' - | 1' - 6 - 4 - 6 - | 5 5 7# 7# 2' - - -" },
    },
    comp: { ins: 'thin', pat: '0 1 2 1 0 1 2 3', oct: 0, v: .022, len: .7 }, bass: { ins: 'square', pat: '0 0 . 0 5 . 0 .', v: .045, len: .9, oct: -12 }, pad: { ins: 'warm', v: .008 },
    drums: { kick: 'x...x...x..xx...', snare: '..x...x...x...x.', hat: 'xoxoxoxoxoxoxoxo' },
  },
  deep: { // further in: caves, frost, ruins
    bpm: 114, key: 55, scale: 'dorian', sing: 12, lead: ['reed', 'pulse', 'bell'], form: ['I', 'A', 'B', 'A+', 'B'],
    parts: {
      I: { ch: '1 4', mel: '. . . . . . . . | . . . . . . . .' },
      A: { ch: '1 4 1 4 7 4 1 1', mel: "1 . 5 . 3 - 1 - | 4 . 1' . 6 - 4 - | 5 . 1' . 3' - 1' - | 6 . 4 . 1 - 4 - | 2 . 4 . 7 - 4 - | 6 . 1' . 4' - 1' - | 5 . 3 . 5 - 1' - | 5 - - - . . . ." },
      B: { ch: '3 4 3 4 7 7 1 1', mel: "5 - 7 - 3' - 7 - | 6 - 1' - 4' - 1' - | 7 - 5 - 3 - 5 - | 6 - - - 4 - 1 - | 2 - 4 - 7 - 2' - | 4' - 2' - 7 - 4 - | 5 - 3 - 1 - 3 - | 1 - - - . . . ." },
    },
    comp: { ins: 'pluck', pat: '0 . 2 1 . 2 3 .', oct: 0, v: .045, len: 1.4 }, pad: { ins: 'warm', v: .012 }, bass: { pat: '0 . 0 . . 0 5 .', v: .2, len: 1.4, oct: -12 },
    drums: { kick: 'x..x....x..x....', snare: '....x.......x..o', hat: 'x.x.x.x.x.x.x.xo', block: '......o.........' },
  },
  boss: { // the bell tolls
    bpm: 148, key: 52, scale: 'minor', sing: 12, lead: ['square', 'pulse'], form: ['A', 'A+', 'B', 'A', 'B+'],
    parts: {
      A: { ch: '1 1 6 V 1 1 4 V', mel: "1 1 1 3 . 1 5 . | 1' . 5 3 . 5 1 . | 6 6 6 1' . 6 3 . | 5 . 7# 2' . 7# 5 . | 1' 1' 1' 3' . 1' 5 . | 3' . 1' 5 . 1' 3 . | 4 4 4 6 . 1' 6 . | 7# . 2' 5' . 2' 7# ." },
      B: { ch: '6 7 1 1 6 7 V V', mel: "3' - - 1' 6 - 1' - | 4' - - 2' 7 - 2' - | 5' - 3' - 1' - 3' - | 5 - - - 1' - 5 - | 1' - 3' - 6 - 3' - | 2' - 4' - 7 - 4' - | 5' 5' 2' 2' 7# 7# 5 5 | 7# - 2' - 5' - - -" },
    },
    comp: { ins: 'thin', pat: '0 0 2 0 1 0 2 1', oct: 12, v: .03, len: .6 }, bass: { ins: 'square', pat: '0 0 0 0 0 0 5 0', v: .045, len: .8, oct: -12 }, pad: { ins: 'warm', v: .01 },
    drums: { kick: 'x...o...x...o.oo', snare: '..x...x...x...x.', hat: 'xoxoxoxoxoxoxoxo', tom: '.............xxx' },
  },
};
