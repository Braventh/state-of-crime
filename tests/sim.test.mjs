import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fresh,
  step,
  prompt,
  interact,
  dist,
  fits,
  objective,
} from '../src/sim.ts';
import {
  dropCenter,
  drop,
  westX,
  eastX,
  spans,
  walkable,
  lotBlocks,
  wheelStops,
  palms,
} from '../src/world.ts';

const idle = { x: 0, y: 0, brake: false };
const tick = (s, i = idle) => step(s, i, 1 / 60);

function collect() {
  const s = fresh();
  assert.equal(interact(s), false);
  for (let n = 0; n < 22; n++) tick(s, { ...idle, x: 1 });
  assert.equal(prompt(s), 'Enter Sunday Best');
  assert.ok(interact(s));
  assert.equal(s.stage, 'delivery');
  return s;
}

function driveTo(s, goal, cursor) {
  for (let n = 0; n < 2600; n++) {
    if (dist(s.car, goal) < 14) return;
    if (cursor) {
      tick(s, { ...idle, y: -1, aim: goal });
      assert.ok(fits(s.car));
      continue;
    }
    const wanted = Math.atan2(goal.y - s.car.y, goal.x - s.car.x);
    const delta = Math.atan2(
      Math.sin(wanted - s.car.a),
      Math.cos(wanted - s.car.a),
    );
    const cruise = Math.abs(delta) > 0.65 ? 46 : 97;
    tick(s, {
      x: Math.abs(delta) < 0.03 ? 0 : Math.sign(delta),
      y: s.car.v < cruise ? -1 : 0,
      brake: false,
    });
    assert.ok(fits(s.car));
  }
  assert.fail(
    'Could not reach ' +
      JSON.stringify(goal) +
      ' from ' +
      JSON.stringify(s.car),
  );
}

for (const y of spans) {
  for (const cursor of [false, true]) {
    test(
      `bridge at ${y}: pickup and delivery with ${cursor ? 'cursor + Up' : 'keyboard steering'}`,
      () => {
        const s = collect();
        for (const p of [
          { x: westX, y: 555 },
          { x: westX, y },
          { x: westX + 85, y },
          { x: eastX - 85, y },
          { x: eastX, y },
          { x: eastX, y: 545 },
          dropCenter,
        ])
          driveTo(s, p, cursor);
        assert.equal(interact(s), false, 'cannot hand over a moving car');
        for (let i = 0; i < 60; i++) tick(s, { ...idle, brake: true });
        assert.equal(prompt(s), 'Deliver car');
        assert.ok(interact(s));
        assert.equal(s.stage, 'done');
        assert.equal(s.driving, false);
        assert.ok(walkable(s.person, 6));
        assert.ok(interact(s));
        assert.equal(s.stage, 'done', 'free roam does not reopen mission');
      },
    );
  }
}
test('pointing alone does not move the coupe; holding Up turns toward the cursor', () => {
  const s = collect();
  const parked = { ...s.car };
  const aim = { x: s.car.x - 45, y: s.car.y };
  for (let n = 0; n < 10; n++) tick(s, { ...idle, aim });
  assert.deepEqual(s.car, parked);
  for (let n = 0; n < 240; n++) tick(s, { ...idle, y: -1, aim });
  assert.ok(s.car.x < parked.x - 30);
  assert.ok(dist(s.car, aim) <= 12);
  assert.equal(s.car.v, 0, 'no circling once the cursor is under the car');
});
test('cursor steering takes the short turn across ±π', () => {
  const s = collect();
  s.car.a = Math.PI - 0.02;
  tick(s, { ...idle, y: -1, aim: { x: s.car.x - 100, y: s.car.y - 2 } });
  assert.ok(s.car.a > Math.PI && s.car.a < Math.PI + 0.03);
});
test('releasing Up lets the coupe coast straight while the cursor moves', () => {
  const s = collect();
  const ahead = { x: s.car.x + 100, y: s.car.y };
  for (let n = 0; n < 24; n++) tick(s, { ...idle, y: -1, aim: ahead });
  const rolling = { ...s.car };
  const turn = { x: s.car.x, y: s.car.y - 80 };
  tick(s, { ...idle, aim: turn });
  assert.equal(s.car.a, rolling.a);
  assert.ok(s.car.x > rolling.x && s.car.v < rolling.v);
  tick(s, { ...idle, y: -1, aim: turn });
  assert.ok(s.car.a < rolling.a);
});
test('reverse backs away from the cursor; Space stops with the cursor active', () => {
  const s = collect();
  const startX = s.car.x;
  const aim = { x: startX + 80, y: s.car.y };
  for (let n = 0; n < 24; n++) tick(s, { ...idle, y: 1, aim });
  assert.ok(s.car.v < 0 && s.car.x < startX);
  for (let n = 0; n < 24; n++) tick(s, { ...idle, y: -1, brake: true, aim });
  assert.equal(s.car.v, 0);
});
test('leaving the coupe before delivery keeps the job active', () => {
  const s = collect();
  assert.equal(prompt(s), 'Exit vehicle');
  assert.ok(interact(s));
  assert.equal(s.stage, 'delivery');
  assert.equal(s.driving, false);
  assert.ok(walkable(s.person, 6));
  assert.ok(interact(s));
});
test('edge, rolling and parked HUD instructions agree with the interaction', () => {
  const s = collect();
  Object.assign(s.car, { x: drop.x - 1, y: dropCenter.y, v: 0 });
  assert.equal(objective(s), 'Move farther into the marked bay.');
  assert.equal(prompt(s), 'Exit vehicle');
  assert.ok(interact(s));
  assert.equal(s.stage, 'delivery');
  assert.ok(interact(s));
  Object.assign(s.car, { x: drop.x + 2, v: 35 });
  assert.equal(objective(s), 'Brake to a stop inside the marked bay.');
  assert.equal(prompt(s), '');
  assert.equal(interact(s), false);
  s.car.v = 0;
  assert.equal(objective(s), 'Press E to deliver Sunday Best.');
  assert.equal(prompt(s), 'Deliver car');
  assert.ok(interact(s));
  assert.equal(s.stage, 'done');
});
test('foot and vehicle cannot drive through the service building or water', () => {
  const s = fresh();
  s.person.x = 326; // Approach the wall through the gap between wheel stops.
  for (let n = 0; n < 240; n++) tick(s, { ...idle, y: -1 });
  assert.ok(s.person.y >= 486 && s.person.y < 490);
  assert.equal(walkable({ x: 860, y: 540 }, 6), false);
  const c = collect();
  for (let n = 0; n < 240; n++) tick(c, { ...idle, y: -1 });
  assert.ok(c.car.x < 755);
  assert.ok(fits(c.car));
});
test('braking stops without reversing; downward throttle reverses', () => {
  const s = collect();
  for (let n = 0; n < 50; n++) tick(s, { ...idle, y: -1 });
  for (let n = 0; n < 90; n++) tick(s, { ...idle, brake: true });
  assert.equal(s.car.v, 0);
  tick(s, { ...idle, y: 1 });
  assert.ok(s.car.v < 0);
});
test('the coupe stops at the raised Pelican Service lot block at 27 mph', () => {
  const s = collect(),
    b = lotBlocks[0];
  Object.assign(s.car, {
    x: b.x + b.w / 2,
    y: b.y - 40,
    a: Math.PI / 2,
    v: 117,
  });
  for (let n = 0; n < 90; n++) tick(s, { ...idle, y: -1 });
  assert.ok(s.car.y > b.y - 25 && s.car.y < b.y);
  assert.equal(s.car.v, 0);
  assert.ok(fits(s.car));
});
test('wheel stops, lot blocks and palm trunks are solid under their artwork', () => {
  for (const b of [...wheelStops, ...lotBlocks])
    assert.equal(walkable({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, 0), false);
  for (const p of palms)
    assert.equal(
      walkable({ x: p.x + 2 * p.scale, y: p.y + 6 * p.scale }, 0),
      false,
    );
});
