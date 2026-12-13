import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const path = fileURLToPath(new URL('../src/games/releaseProgress.ts', import.meta.url));
const { outputFiles } = await build({ entryPoints: [path], bundle: true, format: 'esm', write: false });
const mem = new Map();
globalThis.window = { localStorage: {
  getItem: key => mem.get(key) ?? null,
  setItem: (key, value) => mem.set(key, value),
} };
const { buyUpgrade, earnMilestone, gameProgress, loadRelease, mapProgress, trackUnlocked, saveFlight } =
  await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64'));

assert.deepEqual(mapProgress(loadRelease('pasha')), { percent: 0, finished: 0 });
assert.equal(earnMilestone('pasha', 'santa-startup', 'day-20', 3, 10).coins, 0, 'Cannot skip milestones');
assert.equal(earnMilestone('pasha', 'santa-startup', 'day-10', 1, 3).coins, 3);
assert.equal(earnMilestone('pasha', 'santa-startup', 'day-10', 1, 3).coins, 3, 'Replay need not print money');
assert.equal(earnMilestone('pasha', 'santa-startup', 'day-10', 3, 7).coins, 10, 'Can improve results');
assert.equal(earnMilestone('pasha', 'ux-express', 'level-1', 2, 4).coins, 14);
assert.equal(earnMilestone('pasha', 'design-factory', 'shift-1', 2, 4).coins, 18);
assert.equal(loadRelease('other').coins, 0, 'Other profiles do not share progress');
assert.deepEqual(buyUpgrade('pasha', 'power').data.upgrades, { power: 1, slide: 0, speed: 0 });
assert.equal(loadRelease('pasha').coins, 10, 'Coins earned in other games buy flight upgrades');
assert.equal(trackUnlocked(loadRelease('pasha'), 1), false);
assert.equal(saveFlight('pasha', 0, { released: false, distance: 620, coins: 3, gates: 0 }).coins, 13);
assert.equal(saveFlight('pasha', 0, { released: true, distance: 1340, coins: 2, gates: 1 }).coins, 20);
assert.equal(trackUnlocked(loadRelease('pasha'), 1), true);
assert.equal(saveFlight('pasha', 0, { released: true, distance: 1340, coins: 2, gates: 1 }).coins, 22, 'First-release bonus awarded once');
assert.deepEqual(gameProgress(loadRelease('pasha'), 'release-rush'), { complete: 1, total: 3 });
assert.deepEqual(mapProgress(loadRelease('pasha')), { finished: 0, percent: 25 });
console.log('Winter map: profile isolation, combined wallet, milestones, anti-duplicate rewards and track unlocks passed');
