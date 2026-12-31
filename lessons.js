// Rattlewood, what the guided tour teaches: starting, the first run, the cards, what the coins are for. How a step works stands in tour.js.
// In the app the screen goes dark around each thing and the night stands still while there is something to read. On the web (QUICK, game.js) the first run has only a hand and a short line, and the night goes on.
'use strict';
TOUR = (() => {
  const HAND = '<svg viewBox="0 0 12 14" shape-rendering="crispEdges"><path fill="#1a1522" d="M3 0h3v1h1v3h2v1h2v1h1v5h-1v2h-1v1H4v-1H3v-1H2v-1H1V9H0V7h1V6h1V1h1z"/><path fill="#fff" d="M3 1h3v6h1V5h1v2h1V6h1v1h1v4h-1v2H4v-2H3v-1H2V9H1V7h1v1h1z"/></svg>';
  const touch = () => document.body.classList.contains('touch'), field = () => V.tall ? [innerWidth * .08, innerHeight * .4, innerWidth * .84, innerHeight * .42] : [innerWidth * .43, innerHeight * .2, innerWidth * .54, innerHeight * .74], play = () => mode === 'play' && !st.over && !st.won, home = () => mode === 'camp'; let x0 = 0, y0 = 0, gems = false;
  const line = (k, v) => { const [name, half] = k.split('/'), s = T(name, v), i = s.search(/[.。]/) + 1; return half === undefined ? s : half === '0' ? s.slice(0, i) : s.slice(i).trim(); }; // 'u_run/0' is the first sentence of u_run, 'u_run/1' the rest
  const low = () => V.tall ? [0, innerHeight - (touch() ? 230 : 130), innerWidth, touch() ? 90 : 110, true] : touch() ? [125, innerHeight * .64, innerWidth - 250, innerHeight * .34, true] : [0, innerHeight * .74, innerWidth, innerHeight * .2, true], high = () => { if (!V.tall) return low(); const y = $('#fast').getBoundingClientRect().bottom + 6; return [0, y, innerWidth, innerHeight * .44 - y]; }; // where a line may stand: below the hero, clear of the boot; on a tall screen the first one stands above, the hand needs the room below
  const glow = (s, wait) => { if (QUICK && !calm) $(s).animate?.([{ filter: 'none' }, { filter: 'brightness(1.9) drop-shadow(0 0 5px #ffd77a)' }], { duration: 420, delay: wait * 1000, iterations: 12, direction: 'alternate' }); }; // the thing a line talks about
  // seen.camp: the choice of language stands above the first line only, not again above the cards
  if (QUICK) document.fonts?.addEventListener?.('loadingdone', () => { if (TOUR?.on) dispatchEvent(new Event('resize')); }); // the letters of a language arrive late and are wider: put the line in its place again
  const lite = (s, more) => {
    if (!QUICK) return s; Object.assign(s, { soft: true, room: low }, more); if (!s.stay) return s;
    const set = s.set, long = (s.stay + s.wait) * 1000; let n = 0, was = 0; // only the time the line really stands there counts: a pause or a long look at the cards does not use it up
    return Object.assign(s, { stay: 1e6, set: () => { n = 0; set?.(); }, skip: () => { const t = performance.now(); n += Math.min(250, t - was); was = t; if (n <= long) return false; n = 0; return true; } });
  };
  const listed = () => $('#tour').classList.contains('list');
  if (QUICK && !save.runs) { save.tour.seen = {}; save.tour.at = {}; } // nobody has learned anything before the first run, however often the page was opened
  if (QUICK) addEventListener('keydown', e => { if (e.key !== 'Escape' || !TOUR?.soft || !TOUR.mine || listed()) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) pause(); }, true); // Esc is the pause key here, it does not end the lesson
  return Tour({ T: line, mem: save.tour, keep: persist, tongues: { all: () => Object.keys(LANG).map(k => [k, LANG[k].own]), now: () => save.lang, pick: k => { speak2(k); if (mode === 'camp') page(); } }, busy: () => !['camp', 'play', 'level'].includes(mode), tap: () => wake(), hand: () => HAND, lessons: {
    ...(QUICK ? {} : { camp: { here: () => home() && !save.runs, gone: () => save.runs > 0, steps: [{ k: 'u_start', at: '#play', wait: .4, done: () => mode !== 'camp' }] } }),
    run: { here: play, gone: () => save.runs > 2, steps: [
      lite({ k: () => (touch() ? 'u_run' : 'u_runkey') + (QUICK ? '/0' : ''), at: field, sway: true, wait: .7, set: () => { x0 = st.x; y0 = st.y; gems = false; }, hand: () => [innerWidth * (V.tall ? .5 : .7), innerHeight * .68], done: () => Math.hypot(st.x - x0, st.y - y0) > 45 }, { at: () => listed() ? null : field(), room: high, wait: .3, done: () => play() && Math.hypot(st.x - x0, st.y - y0) > 22 && (save.tour.seen.camp = 1), hand: () => [innerWidth * (V.tall ? .5 : .72), innerHeight * (V.tall ? .64 : .42)] }),
      ...(QUICK ? [lite({ k: 'u_run/1', wait: .5, stay: 4.5 })] : []),
      lite({ k: 'u_clock', at: '#clock', wait: 2.2, set: () => glow('#clock', 1) }, { wait: 1, stay: 5 }),
      lite({ k: 'u_gems', at: '#xp', here: () => play() && st.gems.length > 1, wait: .4, set: () => glow('#xp', .4) }, { stay: 6, here: () => play() && (gems = gems || st.gems.length > 1) }),
      lite({ k: () => touch() ? 'u_dash' : 'u_dashkey', at: () => touch() ? '#dash' : [innerWidth / 2 - innerHeight * .34, innerHeight * .15, innerHeight * .68, innerHeight * .6], get hand() { return touch() ? undefined : false; }, here: () => play() && st.dashCd <= 0 && st.t > 14, done: () => st.dashCd > 0 }, { done: () => play() && st.dashCd > 0, skip: () => st.t > 40 })] }, // a line nobody follows does not stay all night
    cards: { here: () => mode === 'level', gone: () => save.runs > 2, steps: [{ k: 'u_cards', at: '#cards', wait: .35, set: () => { if (QUICK) save.tour.seen.camp = 1; }, on: 'u_play', leave: true }] },
    back: { here: () => home() && save.runs > 0, gone: () => save.runs > 5, steps: [
      { k: 'u_shop', at: '.tabs [data-tab=shop]', wait: .5, done: () => tab === 'shop' },
      { k: 'u_book', at: '.tabs [data-tab=guide]' },
      { k: 'u_go', at: '#place, #play', leave: true }] },
  } });
})();
