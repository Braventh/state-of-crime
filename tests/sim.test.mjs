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

// Follow waypoints using the same steering and throttle commands as the keyboard.
function driveTo(s, goal) {
  for (let n = 0; n < 2600; n++) {
    if (dist(s.car, goal) < 14) return;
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
  test(
    'pickup, bridge at ' + y + ', parking and delivery with movement inputs',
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
        driveTo(s, p);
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
