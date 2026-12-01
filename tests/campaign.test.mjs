import test from 'node:test';
import assert from 'node:assert/strict';
import {
  freshCampaign,
  transition,
  loadCampaign,
  saveCampaign,
  playKey,
  endings,
} from '../src/campaign.ts';
import { loadNotes } from '../src/exploration.ts';
import {
  loadInventory,
  storeInventory,
  emptyInventory,
} from '../src/inventory.ts';

function memory(entries = []) {
  const data = new Map(entries);
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}
const moves = [
  'accept',
  'jingle',
  'borrow',
  'record-sign',
  'record-pool',
  'press',
];
const stages = ['canteen', 'court', 'sign', 'pool', 'exchange', 'hall'];
const key = 'sold-as-is:borrowed-hour:v1';

for (const end of Object.keys(endings))
  test('a complete opt-in run: ' + end, () => {
    const s = memory();
    const start = loadCampaign(s);
    assert.deepEqual(start, freshCampaign());
    assert.equal(s.data.size, 0);
    assert.strictEqual(transition(start, 'press'), start);
    let c = start;
    for (const [i, move] of moves.entries()) {
      assert.strictEqual(transition(c, end), c);
      c = saveCampaign(s, transition(c, move));
      assert.equal(c.stage, stages[i]);
      assert.deepEqual(loadCampaign(s), c);
    }
    const result = saveCampaign(s, transition(c, end));
    assert.deepEqual(result, { stage: 'done', ending: end });
    assert.strictEqual(transition(result, 'accept'), result);
    assert.deepEqual(
      saveCampaign(s, start),
      result,
      'old tab cannot undo completion',
    );
    const other = end === 'names' ? 'chorus' : 'names';
    assert.deepEqual(
      saveCampaign(s, transition(c, other)),
      result,
      'old tab cannot replace the chosen credit',
    );
  });
test('story saves preserve original chapter, discoveries and wallet bit for bit', () => {
  const old = 'sold-as-is:chapter-one:v1';
  const oldSave = JSON.stringify({ v: 1, stage: 'signoff', stamps: ['ferry'] });
  const s = memory([[old, oldSave]]);
  storeInventory(s, emptyInventory(), { cash: 40, rounds: 7, hasPistol: true });
  const before = [...s.data];
  assert.deepEqual(loadNotes(s), ['ferry']);
  assert.deepEqual(loadCampaign(s), freshCampaign());
  saveCampaign(s, transition(loadCampaign(s), 'accept'));
  for (const [k, v] of before) assert.equal(s.getItem(k), v);
  assert.equal(s.data.size, before.length + 1);
  assert.deepEqual(loadNotes(s), ['ferry']);
  assert.deepEqual(loadInventory(s), { cash: 40, rounds: 7, hasPistol: true });
});
test('a broken, foreign or unknown campaign is not auto-started', () => {
  for (const bad of [
    '{',
    'null',
    '{"v":2,"stage":"hall"}',
    '{"v":1,"stage":"delivery"}',
    '{"v":1,"stage":"done","ending":"x"}',
  ])
    assert.deepEqual(loadCampaign(memory([[key, bad]])), freshCampaign());
  assert.deepEqual(
    loadCampaign({
      getItem() {
        throw Error('blocked');
      },
    }),
    freshCampaign(),
  );
});
test('a missed counter key restarts the verse instead of completing the mission', () => {
  assert.equal(playKey(0, 'Glass'), 0);
  assert.equal(playKey(playKey(0, 'Quarter'), 'Glass'), 0);
  assert.equal(['Quarter', 'Spoon', 'Glass'].reduce(playKey, 0), 3);
});
