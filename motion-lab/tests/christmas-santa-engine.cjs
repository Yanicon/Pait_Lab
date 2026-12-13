const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const cache = {};
const base = path.join(__dirname, '../src/christmas/santa');
function load(name) {
  if (cache[name]) return cache[name];
  const ex = cache[name] = {};
  const code = ts.transpileModule(fs.readFileSync(path.join(base, name + '.ts'), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInThisContext('(function(exports,require){' + code + '})')(ex, p => load(p.replace('./', '')));
  return ex;
}
const a = load('engine');
const d = load('events');
const catalogue = [...d.CAMPAIGN_EVENTS.flat(), ...d.COMMON, ...d.CRISES, ...Object.values(d.FOLLOW)];
assert.equal(d.CAMPAIGN_EVENTS.flat().length, 80);
assert.ok(catalogue.length > 100);
assert.equal(new Set(catalogue.map(x => x.id)).size, catalogue.length);
assert.ok(catalogue.every(x => x.choices.length === 3 || x.choices.length === 4));
assert.ok(catalogue.every(x => x.choices.every(c => c.delta.length === 5 && !!c.why)));

function viable(stage, seed, policy) {
  let s = a.start(stage, seed, 'santa-test-' + seed);
  const clicks = [];
  while (!s.end) {
    // Treatments aren't required by this test: each policy can win by tradeoffs alone.
    const options = a.currentCard(s).choices.map((_, n) => a.choose(s, n));
    const rate = state => {
      if (state.end) return state.end.stars * 10000 + state.end.score;
      const r = state.r;
      const weights = policy === 0 ? [1.32, 1.28, 1.04, 1.59] : [1.20, 1.18, 1.22, 1.91];
      return r.slice(0, 4).reduce((x, y, i) => x + weights[i] * Math.min(y, 79) + .57 * Math.min(y, 53), 0) - 1.3 * r[4];
    };
    const best = options.reduce((best, o, i) => rate(o) > rate(options[best]) ? i : best, 0);
    clicks.push(best);
    s = options[best];
  }
  return { s, clicks };
}
for (const stage of Array.from({ length: 10 }, (_, n) => n)) {
  const x = viable(stage, 55467 + stage * 327, 0);
  const y = viable(stage, 61234 + stage * 31, 1);
  assert.equal(x.s.end.stars, 3, 'strategy A stage ' + (stage + 1));
  assert.equal(y.s.end.stars, 3, 'strategy B stage ' + (stage + 1));
  assert.equal(new Set(x.s.seen).size, d.TURNS[stage]);
  assert.equal(x.s.log.length, d.TURNS[stage]);
  assert.equal(y.s.log.length, d.TURNS[stage]);
  console.log(stage + 1, d.NAMES[stage], x.s.r, y.s.r);
}

let run = a.start(0, 41, 'santa-tools-test');
const event = a.currentCard(run);
const run2 = a.start(0, 41, 'santa-another-id');
assert.deepEqual(a.currentCard(run2), event, 'deterministic event and choice order');
assert.equal(run.r[0], 70);
const afterResearch = a.spend(run, 'research');
assert.equal(afterResearch.available.research, 1);
assert.equal(afterResearch.r[0], 66);
assert.equal(afterResearch.active.length, 1);
assert.equal(afterResearch.active[0].due, 3);
assert.equal(a.spend(afterResearch, 'research'), afterResearch, 'same tool cannot be used twice in one day');
const afterReview = a.spend(afterResearch, 'review');
assert.equal(afterReview.r[4], 13);
assert.equal(a.spend(afterReview, 'analytics'), afterReview, 'two-tool limit');
const restored = a.restore(JSON.parse(JSON.stringify(afterResearch)));
assert.ok(restored);
assert.deepEqual(restored.active, afterResearch.active);
const neutral = s => a.currentCard(s).choices.findIndex(c => !c.chain);
run = a.choose(restored, neutral(restored));
assert.equal(run.active.length, 1);
run = a.choose(run, neutral(run));
assert.equal(run.day, 3);
assert.equal(run.card, 'follow-interviews');
assert.equal(run.active.length, 0);
assert.equal(run.inbox.length, 1);
run = a.choose(run, neutral(run));
assert.equal(run.inbox.length, 0);
assert.equal(run.seen.filter(id => id === 'follow-interviews').length, 1);
assert.equal(a.restore({ ...run, card: 'broken' }), null);
const best = viable(0, 55467, 0).s;
assert.ok(a.finishAwards(best).includes('santa_first_campaign'));
assert.ok(a.finishAwards(best).includes('santa_budget'));
const team = viable(2, 56121, 0).s;
assert.ok(a.finishAwards(team).includes('santa_team'));
assert.ok(a.finishAwards(viable(9, 58410, 0).s).includes('santa_final_three'));

const fail = a.start(1, 21, 'santa-fail-test');
const expensive = a.currentCard(fail).choices.findIndex(c => c.delta[0] < -1);
const loss = a.choose({ ...fail, r: [1, 40, 40, 45, 50] }, expensive);
assert.equal(loss.end.stars, 0);
assert.equal(loss.end.title, 'Банкротство');
console.log(catalogue.length + ' incidents; 20 gold walkthrough simulations; tool cap, seeded order, draft, one-shot effects and loss verified.');

// Exercise the real world progression storage, not merely the Santa award selector.
const local = new Map();
const world = {};
const progSrc = fs.readFileSync(path.join(base, '../progress.ts'), 'utf8');
vm.runInThisContext('(function(exports,require){' + ts.transpileModule(progSrc,
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText + '})')(world, p => {
  assert.equal(p, '../storage');
  return { storage: { getItem: k => local.get(k) ?? null, setItem: (k, v) => local.set(k, v) } };
});
const player = 'santa-proof';
for (let stage = 0; stage < 10; stage++) {
  const run = viable(stage, 55467 + stage * 327, 0).s;
  const result = { runId: run.run + '-finish', marks: [{ stage, stars: run.end.stars, score: run.end.score }], award: a.finishAwards(run) };
  world.commitGame(player, 'santa', result);
  world.commitGame(player, 'santa', result); // same transaction is ignored
}
for (const n of [1, 2, 3]) {
  let s = a.start(0, n, 'santa-research-' + n);
  for (const id of ['research','analytics','research','analytics','ab']) {
    s = a.spend(s, id);
    const item = s.spent.at(-1), commit = { runId: item.id, counters: { santa_tools: 1, santa_research_tools: 1 } };
    world.commitGame(player, 'santa', commit);
    world.commitGame(player, 'santa', commit);
    s = a.choose(s, 1);
  }
}
const payout = world.loadProgress(player);
assert.equal(payout.marks.santa.reduce((prev, mark) => prev + mark.stars, 0), 30);
assert.equal(payout.counters.santa_research_tools, 15);
assert.ok(payout.achievements.santa_research);
assert.ok(payout.achievements.santa_team);
assert.ok(payout.achievements.santa_budget);
assert.ok(payout.achievements.santa_first_campaign);
assert.ok(payout.achievements.santa_final_three);
assert.equal(Object.keys(world.loadProgress('santa-other').achievements).length, 0);
console.log('Real shared progress: 30 Santa stars, all five award IDs, 15 cumulative uses, replay deduplication and profile isolation.');
