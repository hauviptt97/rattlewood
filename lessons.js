// Rattlewood, what the guided tour teaches: starting, the first run, the cards, what the coins are for. The night stands still while there is something to read. How a step works stands in tour.js.
'use strict';
TOUR = (() => {
  const HAND = '<svg viewBox="0 0 12 14" shape-rendering="crispEdges"><path fill="#1a1522" d="M3 0h3v1h1v3h2v1h2v1h1v5h-1v2h-1v1H4v-1H3v-1H2v-1H1V9H0V7h1V6h1V1h1z"/><path fill="#fff" d="M3 1h3v6h1V5h1v2h1V6h1v1h1v4h-1v2H4v-2H3v-1H2V9H1V7h1v1h1z"/></svg>';
  const touch = () => document.body.classList.contains('touch'), field = () => V.tall ? [innerWidth * .08, innerHeight * .4, innerWidth * .84, innerHeight * .42] : [innerWidth * .43, innerHeight * .2, innerWidth * .54, innerHeight * .74], play = () => mode === 'play' && !st.over && !st.won, home = () => mode === 'camp'; let x0 = 0, y0 = 0;
  return Tour({ T, mem: save.tour, keep: persist, tongues: { all: () => Object.keys(LANG).map(k => [k, LANG[k].own]), now: () => save.lang, pick: k => { speak2(k); if (mode === 'camp') page(); } }, busy: () => !['camp', 'play', 'level'].includes(mode), tap: () => wake(), hand: () => HAND, lessons: {
    camp: { here: () => home() && !save.runs, gone: () => save.runs > 0, steps: [{ k: 'u_start', at: '#play', wait: .4, done: () => mode !== 'camp' }] },
    run: { here: play, gone: () => save.runs > 2, steps: [
      { k: () => touch() ? 'u_run' : 'u_runkey', at: field, sway: true, wait: .7, set: () => { x0 = st.x; y0 = st.y; }, hand: () => [innerWidth * (V.tall ? .5 : .7), innerHeight * .68], done: () => Math.hypot(st.x - x0, st.y - y0) > 45 },
      { k: 'u_clock', at: '#clock', wait: 2.2 },
      { k: 'u_gems', at: '#xp', here: () => play() && st.gems.length > 1, wait: .4 },
      { k: () => touch() ? 'u_dash' : 'u_dashkey', at: () => touch() ? '#dash' : [innerWidth / 2 - innerHeight * .34, innerHeight * .15, innerHeight * .68, innerHeight * .6], get hand() { return touch() ? undefined : false; }, here: () => play() && st.dashCd <= 0 && st.t > 14, done: () => st.dashCd > 0 }] },
    cards: { here: () => mode === 'level', gone: () => save.runs > 2, steps: [{ k: 'u_cards', at: '#cards', wait: .35, on: 'u_play', leave: true }] },
    back: { here: () => home() && save.runs > 0, gone: () => save.runs > 5, steps: [
      { k: 'u_shop', at: '.tabs [data-tab=shop]', wait: .5, done: () => tab === 'shop' },
      { k: 'u_book', at: '.tabs [data-tab=guide]' },
      { k: 'u_go', at: '#place, #play', on: 'u_play', leave: true }] },
  } });
})();
