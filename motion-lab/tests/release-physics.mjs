import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Both game modules have only type imports, so transpile without a build-time loader.
async function source(file) {
  const code = await readFile(new URL('../src/games/' + file, import.meta.url), 'utf8');
  const js = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
}
const { startFlight, advanceFlight, tryHop } = await source('ReleasePhysics.ts');
const { RELEASE_WORLDS } = await source('releaseWorlds.ts');
const base = { power: 0, speed: 0, slide: 0 };
const firstUpgrades = { power: 1, speed: 1, slide: 1 };
const flat = { distance: 3000, objects: [], drag: 1, wind: 0 };

function run(track, upgrades = base, quality = 1, hops = []) {
  const s = startFlight(upgrades, quality, track);
  let i = 0;
  for (let frame = 0; frame < 60 * 23 && !s.result; frame++) {
    if (i < hops.length && s.t >= hops[i]) { tryHop(s); i++; }
    advanceFlight(s, track, upgrades, 1 / 60);
  }
  assert.ok(s.result, 'Flight ends');
  return s.result;
}
const range = run(flat).distance;
for (const upgrade of Object.keys(base)) {
  assert.ok(run(flat, { ...base, [upgrade]: 2 }).distance > range, upgrade);
}
const item = kind => ({ ...flat, objects: [{ x: 85, y: 55, kind }] });
assert.ok(run(item('boost')).distance > range);
assert.ok(run(item('enemy')).distance < range);
assert.equal(run(item('coin')).coins, 1);
assert.ok(run({ ...flat, distance: 500, gateCount: 1, objects: [{ x: 300, y: 100, kind: 'gate' }] }).released);
assert.equal(run({ ...flat, distance: 500, gateCount: 1 }).released, false);

const clock = [.35, .59, .83, 1.07, 1.31, 1.55, 1.79, 2.03, 2.27, 2.51, 2.75, 2.99, 3.23, 3.47, 3.71];
const strategies = [[]];
for (const a of clock) {
  strategies.push([a]);
  for (const b of clock.filter(x => x - a >= .44)) {
    strategies.push([a, b]);
    for (const c of clock.filter(x => x - b >= .44)) strategies.push([a, b, c]);
  }
}
assert.equal(RELEASE_WORLDS.length, 4);
for (const world of RELEASE_WORLDS) {
  assert.equal(world.tracks.length, 3);
  for (const track of world.tracks) {
    const wins = [1, .9, .75].some(quality => strategies.some(hops => run(track, firstUpgrades, quality, hops).released));
    assert.ok(wins, track.id + ' should be reachable with early upgrades and timed jumps');
  }
}
console.log('Release physics: upgrades, pickups, gates and all 12 routes passed');
