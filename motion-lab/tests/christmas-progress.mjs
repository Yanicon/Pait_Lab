import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const path = fileURLToPath(new URL('../src/christmas/progress.ts', import.meta.url));
const { outputFiles } = await build({ entryPoints: [path], bundle: true, format: 'esm', write: false });
const html = new Map();
const localStorage = {
  getItem: key => html.get(key) ?? null,
  setItem: (key, value) => html.set(key, value),
  removeItem: key => html.delete(key),
};
globalThis.window = { localStorage };
const {
  AIRLINE_COSTS, FACTORY_COSTS, ACHIEVEMENTS, WORLD_STAR_MAX, DEFAULT_SETTINGS, GAME_IDS, LEVELS,
  buyUpgrade, commitGame, isUnlocked, loadProgress, localLeaderboard, registerPlayer, storeDraft,
  storeSettings, summarize, upgradePrice,
} = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));

const realNow = Date.now;
let now = 1_800_000_000_000;
Date.now = () => now;
const commit = (profile, game, runId, fields = {}) => commitGame(profile, game, { runId, ...fields });
const key = player => 'pait-lab-next:christmas-release/save/' + encodeURIComponent(player);
const star = (stage, stars, score = stars * 10) => ({ stage, stars, score });
const allStars = Array.from({ length: 10 }, (_, n) => star(n, 3));

try {
  assert.equal(ACHIEVEMENTS.length, 24);
  assert.equal(new Set(ACHIEVEMENTS.map(x => x.id)).size, 24);
  assert.equal(WORLD_STAR_MAX, 120);
  assert.equal(LEVELS.length, 10);
  assert.deepEqual(localLeaderboard('all'), [], 'Never invent competitors');
  assert.deepEqual(summarize(loadProgress('empty')), {
    stars: 0, xp: 0, level: 1, title: 'Junior Elf', nextXP: 100,
    completed: 0, completedGames: 0, percent: 0, perfect: false, finale: false, stage: 0,
  });

  registerPlayer('designer', 'Паша');
  const before = loadProgress('designer');
  assert.equal(before.playerId, 'designer');
  assert.deepEqual(before.settings, DEFAULT_SETTINGS);
  assert.equal(before.schemaVersion, 1);
  assert.equal(isUnlocked(before, 'santa', 0), true);
  assert.equal(isUnlocked(before, 'santa', 1), false);
  assert.equal(isUnlocked(before, 'santa', 1.5), false);
  assert.deepEqual(commit('designer', 'santa', 'not-open', {
    marks: [star(-1, 3), star(1, 3), star(10, 3)],
    award: ['world_holiday', 'ux_first_three'],
  }).marks.santa, before.marks.santa);
  const started = commit('designer', 'santa', 'first', {
    marks: [star(0, 2, 65)], counters: { santa_research_tools: 9, ux_undo: 20 },
    award: ['santa_budget', '__proto__', 'airlines_perfect'], coins: 100, gears: 100,
  });
  assert.equal(started.achievements.santa_first_campaign, new Date(now).toISOString());
  assert.equal(started.achievements.santa_budget, started.achievements.santa_first_campaign);
  assert.deepEqual(Object.keys(started.achievements).sort(), ['santa_budget','santa_first_campaign']);
  assert.equal(started.counters.santa_research_tools, 9);
  assert.equal(started.counters.ux_undo, undefined);
  assert.equal(started.coins, 0);
  assert.equal(started.gears, 0);
  assert.equal(summarize(started).xp, 140);
  assert.equal(summarize(started).level, 2);
  assert.equal(isUnlocked(started, 'santa', 1), true);

  now += 60_000;
  // Same run reopened after logout/refresh or an accidental repeated submit.
  const dupe = commit('designer', 'santa', 'first', { marks: [star(0, 3, 500)], counters: { santa_research_tools: 100 } });
  assert.deepEqual(dupe.marks, started.marks);
  assert.deepEqual(dupe.achievements, started.achievements);
  assert.equal(dupe.counters.santa_research_tools, 9);
  const improved = commit('designer', 'santa', 'second', { marks: [star(0, 3, 68), star(1, 1, 20)], counters: { santa_research_tools: 1 } });
  assert.equal(improved.achievements.santa_research, new Date(now).toISOString());
  assert.deepEqual(improved.marks.santa.slice(0,2), [{ stars: 3, score: 68 },{ stars: 1, score: 20 }]);
  assert.equal(summarize(improved).xp, 230);
  const failed = commit('designer', 'santa', 'failed', { marks: [star(0, 0, 2)] });
  assert.equal(summarize(failed).xp, 230, 'Worse replay cannot remove stars or XP');
  assert.equal(failed.marks.santa[0].score, 68);
  assert.equal(loadProgress('other-profile').marks.santa[0].stars, 0, 'Progress is isolated by authenticated profile ID');

  const sourceDraft = { id: 'm-game', nested: [1, { left: 7 }] };
  const draft = storeDraft('designer', 'ux', sourceDraft);
  sourceDraft.nested[1].left = 999;
  assert.equal(draft.drafts.ux.nested[1].left, 7, 'Draft is copied and not mutated by game engine');
  assert.equal(loadProgress('designer').drafts.ux.nested[1].left, 7, 'Draft survives disk roundtrip');
  assert.equal(loadProgress('other-profile').drafts.ux, undefined);
  assert.equal(storeDraft('designer', 'ux', null).drafts.ux, undefined);
  const custom = storeSettings('designer', { motion: false, music: true, quality: 'low' });
  assert.deepEqual(loadProgress('designer').settings, custom.settings);
  assert.deepEqual(loadProgress('other-profile').settings, DEFAULT_SETTINGS);
  const balanced = commit('designer', 'factory', 'earn-gears', { gears: 1000, coins: 900, award: ['factory_pixel'] });
  assert.equal(balanced.coins, 0);
  assert.equal(balanced.gears, 1000);
  const lost = commit('designer', 'airlines', 'practice-air', {
    coins: 20000, gears: 500, marks: [star(0, 1, 900)], bestDistance: 900,
  });
  assert.equal(lost.coins, 20000);
  assert.equal(lost.gears, 1000);
  assert.equal(commit('designer', 'airlines', 'practice-air', { coins: 1000 }).coins, 20000);
  assert.equal(buyUpgrade('other-profile', 'airlines', 'power').bought, false);
  assert.equal(buyUpgrade('designer', 'santa', 'power').bought, false);
  assert.equal(buyUpgrade('designer', 'airlines', 'layout').bought, false);
  assert.equal(upgradePrice('airlines', 'power', 1), 50);
  assert.equal(upgradePrice('airlines', 'power', 10), null);
  assert.equal(upgradePrice('factory', 'layout', 0), 20);
  assert.equal(upgradePrice('factory', 'layout', 3), null);
  for (const id of ['power', 'speed', 'sliding']) {
    assert.equal(loadProgress('designer').upgrades.airlines[id], 1);
    for (let i = 0; i < AIRLINE_COSTS.length; i++) {
      now += 500;
      const previous = loadProgress('designer').coins;
      const { progress, bought } = buyUpgrade('designer', 'airlines', id, i + 1);
      assert.equal(bought, true);
      assert.equal(progress.upgrades.airlines[id], i + 2);
      assert.equal(progress.coins, previous - AIRLINE_COSTS[i]);
      assert.equal(progress.gears, 1000);
      assert.equal(buyUpgrade('designer', 'airlines', id, i + 1).bought, false, 'Stale/double click does not buy next tier');
      assert.equal(buyUpgrade('designer', 'airlines', id, i + 2).bought, false, 'Rerender inside click interval is protected');
    }
    assert.equal(buyUpgrade('designer', 'airlines', id, 10).bought, false);
  }
  assert.ok(loadProgress('designer').achievements.airlines_max);
  for (let i = 0; i < FACTORY_COSTS.length; i++) {
    now += 500;
    const previous = loadProgress('designer').gears;
    const { progress, bought } = buyUpgrade('designer','factory','layout',i);
    assert.equal(bought, true);
    assert.equal(progress.gears, previous - FACTORY_COSTS[i]);
    assert.equal(progress.coins, 20000 - AIRLINE_COSTS.reduce((a,b) => a+b, 0) * 3);
  }
  assert.equal(buyUpgrade('designer','factory','layout',3).bought, false);
  assert.equal(commit('designer','airlines','counter-launches',{ counters: { airlines_launches: 28, airlines_fraud: -100 } }).counters.airlines_fraud, 0);
  assert.ok(loadProgress('designer').achievements.airlines_launches);
  assert.ok(commit('designer','ux','undo-twenty',{ counters: { ux_undos: 20 } }).achievements.ux_undo);

  let finalAwardsDate;
  for (const game of GAME_IDS) {
    now += 1000;
    const p = commit('designer', game, 'ten-real-results', { marks: [...allStars].reverse() });
    assert.equal(p.marks[game][9].stars, 3, 'Sorted sequential marks allow Airlines mission chaining');
    if (game === 'airlines') {
      finalAwardsDate = new Date(now).toISOString();
      assert.equal(p.achievements.world_holiday, finalAwardsDate);
      assert.equal(p.achievements.world_perfect, finalAwardsDate);
    } else assert.equal(p.achievements.world_holiday, undefined);
  }
  now += 1000;
  let p = loadProgress('designer');
  assert.equal(p.achievements.world_perfect, finalAwardsDate, 'Date stays stable on reload');
  assert.deepEqual(summarize(p), {
    stars: 120, xp: 2400 + 50 * Object.keys(p.achievements).length,
    level: 9, title: 'Christmas Design Director', nextXP: 3200,
    completed: 40, completedGames: 4, percent: 100, perfect: true, finale: true, stage: 4,
  });
  for (const game of GAME_IDS) {
    p = commit('designer', game, 'all-specific-conditions', { award: ACHIEVEMENTS.filter(a => a.game === game).map(a => a.id) });
  }
  assert.equal(summarize(p).xp, 3600);
  assert.equal(summarize(p).level, 10);

  registerPlayer('lookup-winter', 'Снежинка');
  const old = 'pait-lab-next:pait-release-map-v1/lookup-winter';
  const older = 'pait-lab-next:pait-winter-progress-v1/lookup-winter';
  const prev = '{"coins":99,"runs":{"release-rush-2":{"best":400,"released":true},"santa-1":{"best":800,"released":true}},"games":{"ux-express":{"level-1":3}}}';
  html.set(old, prev);
  html.set(older, '{"penguin":[{"medal":1}]}');
  const historical = loadProgress('lookup-winter');
  assert.deepEqual(historical.legacy, { version: 1, nominalCoins: 99, airlinesBest: 400, awardedStages: 4 });
  assert.equal(historical.coins, 0, 'Legacy shared wallet cannot finance local improvements');
  assert.equal(summarize(historical).stars, 0, 'Incomparable legacy milestones not new stars');
  storeSettings('lookup-winter', { sound: false });
  assert.equal(html.get(old), prev, 'Legacy source was never overwritten');
  assert.deepEqual(loadProgress('lookup-winter').legacy, historical.legacy);

  html.set(key('corrupt'), '{malformed');
  assert.equal(summarize(loadProgress('corrupt')).stars, 0);
  assert.equal(commit('corrupt', 'santa', 'play-safe', { marks: [star(0, 1)] }).marks.santa[0].stars, 1);
  const future = '{"schemaVersion":8,"playerId":"future","coins":2500}';
  html.set(key('future'), future);
  storeSettings('future', { music: true });
  assert.equal(commit('future', 'factory', 'cannot-overwrite', { gears: 3 }).gears, 0);
  assert.equal(html.get(key('future')), future, 'Unknown future schema is not overwritten');
  html.set(key('different'), JSON.stringify({ playerId: 'designer', schemaVersion: 1, coins: 17 }));
  assert.equal(loadProgress('different').coins, 0, 'Wrong owner ID never exposes another profile save');

  registerPlayer('a-local', 'Анна');
  registerPlayer('z-local', 'Женя');
  commit('a-local','airlines','tied',{ bestDistance: 800, marks: [star(0,1)] });
  commit('z-local','airlines','tied',{ bestDistance: 800, marks: [star(0,1)] });
  commit('designer','airlines','endless',{ endlessDistance: 5100 });
  assert.deepEqual(localLeaderboard('airlines').map(x => [x.profileId,x.rank,x.mode,x.score]), [
    ['designer',1,'endless',5100],['a-local',1,'campaign',800],['z-local',2,'campaign',800],
  ]);
  assert.equal(localLeaderboard('all')[0].name, 'Паша');
  assert.deepEqual(localLeaderboard('ux').map(x => x.profileId), ['designer']);
  assert.equal(localLeaderboard('all').some(x => x.profileId === 'lookup-winter'), false);

  window.localStorage = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  assert.equal(commit('offline','factory','memory-only',{ gears: 15 }).gears, 15);
  assert.equal(loadProgress('offline').gears, 15, 'Private mode fallback is safe in the current tab');
  assert.equal(commit('offline','factory','memory-only',{ gears: 15 }).gears, 15);
  console.log('Christmas progress: all 24 achievement slots, 120-star/3600-XP cap, storage isolation, legacy archive, resume, replay, upgrade tiers, scoreboards, and private storage passed.');
} finally {
  Date.now = realNow;
}
