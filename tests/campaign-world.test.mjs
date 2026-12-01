import test from 'node:test';
import assert from 'node:assert/strict';
import { beats } from '../src/campaign.ts';
import { journal, locations, atStop, waypoint } from '../src/storyView.ts';
import { start, walkable } from '../src/world.ts';

test('each story waypoint is usable only on foot nearby and while tracking', () => {
  for (const [stage, beat] of Object.entries(beats)) {
    const c = { stage };
    const dest = locations[beat.stop];
    assert.deepEqual(waypoint(c, true), dest);
    assert.ok(walkable(dest, 6), dest.name + ' is obstructed');
    assert.ok(atStop(c, true, dest, false));
    for (const [track, p, driving] of [
      [false, dest, false],
      [true, dest, true],
      [true, { x: dest.x + 42, y: dest.y }, false],
    ])
      assert.ok(!atStop(c, track, p, driving));
  }
  assert.ok(atStop({ stage: 'offer' }, true, start, false));
  assert.equal(waypoint({ stage: 'done', ending: 'chorus' }, true), undefined);
  assert.equal(waypoint({ stage: 'exchange' }, false), undefined);
});
test('both exterior recording positions have a continuous walkable forecourt', () => {
  const { sign, pool, strand } = locations;
  assert.ok(sign.x < strand.x && strand.x < pool.x);
  for (let i = 0; i <= 120; i++) {
    assert.ok(
      walkable({ x: sign.x + ((pool.x - sign.x) * i) / 120, y: strand.y }, 8),
    );
  }
});
test('the journal reflects completed sides and remembers the ending back in free roam', () => {
  assert.match(journal({ stage: 'offer' }), /◇ Small Change/);
  assert.match(
    journal({ stage: 'sign' }),
    /✓ Small Change.*▶ The Vacancy Choir/,
  );
  assert.match(
    journal({ stage: 'hall' }),
    /✓ The Vacancy Choir.*▶ Last Light Live/,
  );
  assert.match(
    journal({ stage: 'done', ending: 'names' }),
    /✓ Last Light Live.*Two Names in Lights/,
  );
});
