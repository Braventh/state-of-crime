import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carFrame, HEADINGS } from '../src/coupe.ts';
import { scenery, covers } from '../src/scenery.ts';
import { buildings } from '../src/world.ts';

test('orientation frames cover a full turn and wrap in reverse', () => {
  for (let i = 0; i < HEADINGS; i++) {
    const a = (i * Math.PI * 2) / HEADINGS;
    assert.equal(carFrame(a), i);
    assert.equal(carFrame(a - Math.PI * 4), i);
  }
});
test('garage wall stays on its collision footprint and hides actors only behind it', () => {
  const b = scenery.find((b) => b.frame === 'garage'),
    wall = buildings[0];
  assert.equal(b.base, wall.y + wall.h);
  assert.equal(b.y + b.h, b.base);
  assert.ok(covers(b, { x: b.x + 20, y: wall.y - 6 }, 6, 24));
  assert.ok(!covers(b, { x: b.x + 20, y: b.base + 6 }, 6, 24));
});
