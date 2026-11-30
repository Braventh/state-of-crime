import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carFrame, HEADINGS } from '../src/coupe.ts';
import { scenery, covers } from '../src/scenery.ts';
import { buildings } from '../src/world.ts';
import { drawSmoke } from '../src/vehicleEffects.ts';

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

test('damage smoke rises, spreads and changes opacity on the shared animation clock', () => {
  function puffs(time, heavy = false) {
    const points = [];
    const g = {
      fillStyle(_color, alpha) {
        this.alpha = alpha;
        return this;
      },
      fillCircle(x, y, r) {
        points.push({ x, y, r, alpha: this.alpha });
      },
    };
    drawSmoke(g, { x: 100, y: 100 }, time, heavy);
    return points;
  }
  const a = puffs(0.1),
    b = puffs(0.3);
  assert.equal(a.length, 4);
  assert.ok(
    a.every((p, i) => b[i].y < p.y && b[i].r > p.r && b[i].alpha !== p.alpha),
  );
  assert.deepEqual(a, puffs(0.1), 'same paused clock, same rendering');
  assert.equal(puffs(0.1, true).length, 5);
});
