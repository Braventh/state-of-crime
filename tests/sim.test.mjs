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
  westX,
  eastX,
  spans,
  walkable,
  lotBlocks,
  wheelStops,
  palms,
  ledger,
  sights,
  bridges,
} from '../src/world.ts';
import { toggleVehicle, vehiclePrompt } from '../src/vehicles.ts';
import { loadNotes, storeNotes } from '../src/exploration.ts';

const idle = { x: 0, y: 0, brake: false };
const tick = (s, i = idle) => step(s, i, 1 / 60);

test('on-foot field notes do not depend on speed stored on a parked car', () => {
  const s = fresh();
  s.person = { ...sights[0] };
  s.car.v = 160;
  assert.equal(prompt(s), 'Read field note');
  assert.ok(interact(s));
});

function walkTo(s, p, near = 3) {
  for (let n = 0; n < 1800; n++) {
    const dx = p.x - s.person.x,
      dy = p.y - s.person.y;
    if (Math.hypot(dx, dy) < near) return;
    tick(s, {
      ...idle,
      x: Math.abs(dx) > 1 ? Math.sign(dx) : 0,
      y: Math.abs(dy) > 1 ? Math.sign(dy) : 0,
    });
  }
  assert.fail(
    'Blocked pedestrian at ' +
      JSON.stringify(s.person) +
      ' en route to ' +
      JSON.stringify(p),
  );
}
function collect() {
  const s = fresh();
  assert.equal(vehiclePrompt(s), 'Enter Sunday Best');
  assert.ok(toggleVehicle(s));
  assert.ok(s.driving);
  return s;
}

function driveTo(s, goal, cursor) {
  for (let n = 0; n < 2600; n++) {
    if (dist(s.car, goal) < 14) return;
    if (cursor) {
      tick(s, { ...idle, mode: 'cursor', y: -1, aim: goal });
      assert.ok(fits(s.car));
      continue;
    }
    const wanted = Math.atan2(goal.y - s.car.y, goal.x - s.car.x);
    const heading = Math.round(wanted / (Math.PI / 4)) * (Math.PI / 4);
    tick(
      s,
      s.car.v > 78
        ? idle
        : {
            ...idle,
            x: Math.round(Math.cos(heading)),
            y: Math.round(Math.sin(heading)),
          },
    );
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
    test(`bridge at ${y}: free drive with ${cursor ? 'cursor + Up' : 'screen directions'}`, () => {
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
      assert.equal(toggleVehicle(s), false, 'cannot exit a moving car');
      for (let i = 0; i < 60; i++) tick(s, { ...idle, brake: true });
      assert.equal(vehiclePrompt(s), 'Exit vehicle');
      assert.ok(toggleVehicle(s));
      assert.equal(s.driving, false);
      assert.ok(walkable(s.person, 6));
    });
  }
}
test('pointing alone does not move the coupe; holding Up turns toward the cursor', () => {
  const s = collect();
  const parked = { ...s.car };
  const aim = { x: s.car.x - 45, y: s.car.y };
  for (let n = 0; n < 10; n++) tick(s, { ...idle, mode: 'cursor', aim });
  assert.deepEqual(s.car, parked);
  for (let n = 0; n < 240; n++)
    tick(s, { ...idle, mode: 'cursor', y: -1, aim });
  assert.ok(s.car.x < parked.x - 30);
  assert.ok(dist(s.car, aim) <= 12);
  assert.equal(s.car.v, 0, 'no circling once the cursor is under the car');
});
test('cursor steering takes the short turn across ±π', () => {
  const s = collect();
  s.car.a = Math.PI - 0.02;
  tick(s, {
    ...idle,
    mode: 'cursor',
    y: -1,
    aim: { x: s.car.x - 100, y: s.car.y - 2 },
  });
  assert.ok(s.car.a > Math.PI && s.car.a < Math.PI + 0.03);
});
test('releasing Up lets the coupe coast straight while the cursor moves', () => {
  const s = collect();
  const ahead = { x: s.car.x + 100, y: s.car.y };
  for (let n = 0; n < 24; n++)
    tick(s, { ...idle, mode: 'cursor', y: -1, aim: ahead });
  const rolling = { ...s.car };
  const turn = { x: s.car.x, y: s.car.y - 80 };
  tick(s, { ...idle, mode: 'cursor', aim: turn });
  assert.equal(s.car.a, rolling.a);
  assert.ok(s.car.x > rolling.x && s.car.v < rolling.v);
  tick(s, { ...idle, mode: 'cursor', y: -1, aim: turn });
  assert.ok(s.car.a < rolling.a);
});
test('reverse backs away from the cursor; Space stops with the cursor active', () => {
  const s = collect();
  const startX = s.car.x;
  const aim = { x: startX + 80, y: s.car.y };
  for (let n = 0; n < 24; n++) tick(s, { ...idle, mode: 'cursor', y: 1, aim });
  assert.ok(s.car.v < 0 && s.car.x < startX);
  for (let n = 0; n < 24; n++)
    tick(s, { ...idle, mode: 'cursor', y: -1, brake: true, aim });
  assert.equal(s.car.v, 0);
});
test('the yard bay and office are ordinary free-roam stops', () => {
  const s = collect();
  Object.assign(s.car, dropCenter, { v: 30 });
  assert.equal(vehiclePrompt(s), '');
  s.car.v = 0;
  assert.equal(vehiclePrompt(s), 'Exit vehicle');
  assert.ok(toggleVehicle(s));
  Object.assign(s.person, ledger);
  assert.equal(prompt(s), 'Call car to the bay');
  assert.ok(interact(s));
  assert.ok(!s.driving && s.car.x === dropCenter.x);
  assert.doesNotMatch(objective(s), /mission|deliver|ledger/i);
});
test('the garage waits for the whole coupe footprint to clear before recalling', () => {
  const s = fresh();
  Object.assign(s.person, ledger);
  const before = { ...s.car };
  const blocked = (p) => p.x > dropCenter.x + 10;
  assert.equal(prompt(s, blocked), '');
  assert.match(objective(s, blocked), /bay is blocked/);
  assert.equal(interact(s, blocked), false);
  assert.deepEqual(s.car, before);
  assert.ok(interact(s, () => false));
  assert.equal(s.car.x, dropCenter.x);
});
test('recalling the coupe never overlaps the player anywhere in ledger range', () => {
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 16) {
    const s = fresh();
    s.person = {
      x: ledger.x + 33.9 * Math.cos(a),
      y: ledger.y + 33.9 * Math.sin(a),
    };
    assert.ok(interact(s));
    assert.ok(dist(s.person, s.car) > 17);
  }
});
test('foot and vehicle cannot drive through the service building or water', () => {
  const s = fresh();
  s.person.x = 326; // Approach the wall through the gap between wheel stops.
  for (let n = 0; n < 240; n++) tick(s, { ...idle, y: -1 });
  assert.ok(s.person.y >= 486 && s.person.y < 490);
  assert.equal(walkable({ x: 860, y: 540 }, 6), false);
  const c = collect();
  for (let n = 0; n < 240; n++) tick(c, { ...idle, y: -1 });
  assert.ok(c.car.x < 775);
  assert.ok(fits(c.car));
});
test('keys are joined by real crossings; Widow’s Walk is pedestrian only', () => {
  assert.ok(walkable({ x: 898, y: 561 }, 6));
  assert.ok(!fits({ x: 898, y: 561, a: 0, v: 0 }));
  for (const b of bridges)
    assert.ok(walkable({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, 7, false));
  for (const p of sights) assert.ok(walkable(p, 6));
  for (const y of [551, 561, 572]) {
    for (let x = 400; x <= 1072; x++)
      assert.ok(walkable({ x, y }, 6), `Pedestrian exit at ${x},${y}`);
  }
});
test('optional field notes can be found without a story unlock', () => {
  const s = fresh();
  for (const p of sights) {
    Object.assign(s.person, p);
    assert.equal(prompt(s), 'Read field note');
    assert.ok(interact(s));
    assert.equal(interact(s), false);
  }
  assert.deepEqual(
    s.stamps,
    sights.map((p) => p.id),
  );
});
test('screen controls coast straight; Space stops without reversing', () => {
  const s = collect();
  for (let n = 0; n < 24; n++) tick(s, { ...idle, x: 1 });
  const moving = { ...s.car };
  tick(s);
  assert.equal(s.car.a, moving.a);
  assert.ok(s.car.x > moving.x && s.car.v < moving.v);
  for (let n = 0; n < 90; n++) tick(s, { ...idle, brake: true });
  assert.equal(s.car.v, 0);
});
test('screen directions select eight absolute headings, at equal speed when aligned', () => {
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1]) {
      if (!x && !y) continue;
      const s = collect();
      const angle = Math.atan2(y, x);
      s.car.a = angle + Math.PI / 2;
      for (let n = 0; n < 34; n++) tick(s, { ...idle, x, y });
      assert.ok(
        Math.abs(Math.sin(s.car.a - angle)) < 1e-6 &&
          Math.cos(s.car.a - angle) > 0.99,
      );
      s.car.a = angle;
      s.car.v = 0;
      const initial = { ...s.car };
      for (let n = 0; n < 12; n++) tick(s, { ...idle, x, y });
      assert.ok(Math.abs(s.car.v - 32.8) < 1e-6);
      assert.ok(Math.abs(dist(s.car, initial) - 3.55333333) < 1e-5);
    }
});
test('an opposite screen direction turns within the car footprint even at top speed', () => {
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [1, -1]]) {
    const s = collect();
    const heading = Math.atan2(y, x);
    const start = { ...s.car };
    s.car.a = Math.atan2(-y, -x);
    s.car.v = 246;
    const input = { ...idle, x, y };
    for (let n = 0; n < 60; n++) {
      tick(s, input);
      assert.ok(fits(s.car));
      assert.ok(dist(s.car, start) < 4, 'pivot inside the original footprint');
      if (n === 0) assert.ok(Math.cos(s.car.a - heading) < 0, 'no instant flip');
      if (Math.cos(s.car.a - heading) > 0.999999) break;
    }
    assert.ok(Math.cos(s.car.a - heading) > 0.999999 && s.car.v > 0);
    const lateral = -(s.car.x - start.x) * Math.sin(heading)
      + (s.car.y - start.y) * Math.cos(heading);
    assert.ok(Math.abs(lateral) < 1, 'leave on the same line');
  }
});
test('an ordinary 135° screen turn keeps its momentum', () => {
  const s = collect();
  s.car.a = 0;
  s.car.v = 170;
  tick(s, { ...idle, x: -1, y: 1 });
  assert.ok(s.car.v > 160 && s.car.a > 0);
});
test('a tight U-turn beside a lot block keeps rolling until it can clear the block', () => {
  const s = collect();
  const block = lotBlocks[0];
  Object.assign(s.car, { x: block.x - 11, y: block.y - 17, a: Math.PI, v: 150 });
  for (let n = 0; n < 90; n++) {
    tick(s, { ...idle, x: 1 });
    assert.ok(fits(s.car));
  }
  assert.ok(s.car.x > block.x && s.car.v > 0 && Math.cos(s.car.a) > 0.999);
});
test('turning is gradual and slower at speed; default ignores a pointer on the hood', () => {
  const slow = collect(),
    fast = collect();
  fast.car.v = 170;
  const straight = structuredClone(fast);
  tick(slow, { ...idle, y: -1 });
  tick(fast, { ...idle, y: -1 });
  assert.ok(slow.car.a < fast.car.a && fast.car.a < 0 && slow.car.a > -0.2);
  const withPointer = structuredClone(straight);
  for (let n = 0; n < 15; n++) {
    tick(withPointer, {
      ...idle,
      x: 1,
      aim: { x: withPointer.car.x, y: withPointer.car.y },
    });
    tick(straight, { ...idle, x: 1 });
  }
  assert.deepEqual(withPointer.car, straight.car);
  assert.ok(straight.car.v > 170);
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
  for (let n = 0; n < 90; n++) tick(s, { ...idle, y: 1 });
  assert.ok(s.car.y > b.y - 25 && s.car.y < b.y);
  assert.equal(s.car.v, 0);
  assert.ok(fits(s.car));
});
for (const x of [-1, 1])
  test(`back out of the Pelican wheel stops after a diagonal approach (x=${x})`, () => {
    const s = collect();
    for (let n = 0; n < 180; n++) tick(s, { ...idle, x, y: -1 });
    assert.equal(s.car.v, 0);
    const stuck = { ...s.car };
    let reversed = false;
    for (let n = 0; n < 110; n++) {
      tick(s, { ...idle, x: -x, y: 1 });
      reversed ||= s.car.v < 0;
      assert.ok(fits(s.car));
    }
    assert.ok(reversed && dist(s.car, stuck) > 40 && s.car.v > 0);
    assert.ok(
      Math.cos(s.car.a - Math.atan2(1, -x)) > 0.999,
      'faces requested direction once free',
    );
  });
test('a blocked turn waits for a stop; a new direction cancels the back-out', () => {
  const s = collect();
  for (let n = 0; n < 180; n++) tick(s, { ...idle, x: -1, y: -1 });
  s.car.v = 1;
  const opposite = { ...idle, x: 1, y: 1 };
  tick(s, opposite);
  assert.equal(s.car.v, 0, 'finish coasting before shifting into reverse');
  for (let n = 0; n < 25; n++) tick(s, opposite);
  const reversing = { ...s.car };
  assert.ok(reversing.v < 0);
  tick(s, { ...idle, x: 1 });
  assert.ok(s.car.v > reversing.v && s.car.a > reversing.a);
  for (let n = 0; n < 90; n++) tick(s, { ...idle, x: 1 });
  assert.equal(s.car.a, 0);
  assert.ok(s.car.v > 0 && s.car.x > reversing.x + 60);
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

test('Up steers north past the route sign instead of reversing into it', () => {
  const s = collect();
  Object.assign(s.car, { x: 557, y: 548, a: (11 * Math.PI) / 12 });
  for (let n = 0; n < 90; n++) {
    tick(s, { ...idle, y: -1 });
    assert.ok(fits(s.car) && s.car.v >= 0);
  }
  assert.ok(s.car.y < 495 && s.car.v > 0);
});

test('a clear U-turn at Widow’s Walk does not reverse into the route sign', () => {
  const s = collect();
  Object.assign(s.car, { x: 705, y: 550 });
  for (let n = 0; n < 180; n++) tick(s, { ...idle, x: 1 });
  assert.equal(s.car.v, 0);
  for (let n = 0; n < 150; n++) {
    tick(s, { ...idle, x: -1 });
    assert.ok(fits(s.car) && s.car.v >= 0);
  }
  assert.ok(s.car.x < 564);
});

test('braking short of the wheel stops still leaves a way out', () => {
  const s = collect();
  for (let n = 0; n < 61; n++) tick(s, { ...idle, x: -1, y: -1 });
  for (let n = 0; n < 60; n++) tick(s, { ...idle, brake: true });
  const stopped = { ...s.car };
  assert.equal(stopped.v, 0);
  for (let n = 0; n < 120; n++) {
    tick(s, { ...idle, x: 1 });
    assert.ok(fits(s.car));
  }
  assert.ok(s.car.x > stopped.x + 60 && s.car.v > 0);
});

test('every old chapter stage and backup opens in free roam, preserving notes only', () => {
  const slot = 'sold-as-is:chapter-one:v1';
  for (const suffix of ['', ':backup']) {
    for (const stage of ['briefing', 'pickup', 'delivery', 'signoff', 'done']) {
      const old = JSON.stringify({ v: 1, stage, stamps: ['ice', 'unknown'] });
      const data = new Map([[slot + suffix, old]]);
      const storage = {
        getItem: (k) => data.get(k) ?? null,
        setItem: (k, v) => data.set(k, v),
      };
      const s = fresh(loadNotes(storage));
      assert.deepEqual(s, fresh(['ice']));
      assert.equal(vehiclePrompt(s), 'Enter Sunday Best');
      assert.equal('stage' in s, false);
      assert.ok(walkable(s.person, 6) && fits(s.car));
      storeNotes(storage, ['ferry']);
      assert.equal(data.get(slot + suffix), old);
      assert.deepEqual(loadNotes(storage).sort(), ['ferry', 'ice']);
    }
  }
});
test('absent or damaged storage is not a blocker to free roam', () => {
  for (const raw of [
    null,
    'broken',
    JSON.stringify({ v: 77, stage: 'done' }),
  ]) {
    const s = fresh(loadNotes({ getItem: () => raw }));
    assert.deepEqual(s.stamps, []);
    assert.equal(vehiclePrompt(s), 'Enter Sunday Best');
  }
});
test('an invalid legacy stage does not mask field notes in its valid backup', () => {
  const data = new Map([
    [
      'sold-as-is:chapter-one:v1',
      JSON.stringify({ v: 1, stage: '?', stamps: [] }),
    ],
    [
      'sold-as-is:chapter-one:v1:backup',
      JSON.stringify({ v: 1, stage: 'delivery', stamps: ['ice'] }),
    ],
  ]);
  assert.deepEqual(loadNotes({ getItem: (k) => data.get(k) ?? null }), ['ice']);
});
