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
  ledger,
  sights,
  bridges,
} from '../src/world.ts';
import { readProgress, saveProgress, stages } from '../src/chapter.ts';

const idle = { x: 0, y: 0, brake: false };
const tick = (s, i = idle) => step(s, i, 1 / 60);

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
  assert.equal(prompt(s), 'Take release slip');
  assert.ok(interact(s));
  walkTo(s, { x: 1096, y: 561 });
  walkTo(s, { x: 413, y: 561 });
  assert.equal(prompt(s), 'Enter Sunday Best');
  assert.ok(interact(s));
  assert.equal(s.stage, 'delivery');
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
    test(`bridge at ${y}: pickup and delivery with ${cursor ? 'cursor + Up' : 'screen directions'}`, () => {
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
      assert.equal(s.stage, 'signoff');
      assert.equal(s.driving, false);
      assert.ok(walkable(s.person, 6));
      walkTo(s, { x: 1399, y: s.person.y });
      walkTo(s, ledger, 22);
      assert.equal(prompt(s), 'Sign the yard ledger');
      assert.ok(interact(s));
      assert.equal(s.stage, 'done');
      assert.ok(interact(s));
      assert.equal(s.stage, 'done', 'garage recall does not reopen mission');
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
  assert.equal(s.stage, 'signoff');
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
test('four keys are joined by real crossings; Widow’s Walk is pedestrian only', () => {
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
test('chapter checkpoints restore valid actors and completion; notes count only once', () => {
  const data = new Map();
  const storage = {
    setItem: (k, v) => data.set(k, v),
    getItem: (k) => data.get(k),
  };
  for (const stage of stages) {
    const s = fresh(stage);
    saveProgress(storage, s);
    const stored = readProgress(storage);
    assert.equal(stored.stage, stage);
    assert.ok(walkable(s.person, 6));
    assert.ok(fits(s.car));
  }
  const s = fresh('done');
  for (const p of sights) {
    Object.assign(s.person, p);
    assert.equal(prompt(s), 'Read field note');
    assert.ok(interact(s));
    assert.equal(interact(s), false);
  }
  saveProgress(storage, s);
  assert.deepEqual(
    readProgress(storage).stamps,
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
      const s = fresh('delivery');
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
test('turning is gradual and slower at speed; default ignores a pointer on the hood', () => {
  const slow = fresh('delivery'),
    fast = fresh('delivery');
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
    const s = fresh('delivery');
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
  const s = fresh('delivery');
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
  const s = fresh('delivery');
  Object.assign(s.car, { x: 557, y: 548, a: (11 * Math.PI) / 12 });
  for (let n = 0; n < 90; n++) {
    tick(s, { ...idle, y: -1 });
    assert.ok(fits(s.car) && s.car.v >= 0);
  }
  assert.ok(s.car.y < 495 && s.car.v > 0);
});

test('a clear U-turn at Widow’s Walk does not reverse into the route sign', () => {
  const s = fresh('delivery');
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
  const s = fresh('delivery');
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

test('stale tabs cannot erase a later chapter, stamps or a deliberate restart', () => {
  const data = new Map(),
    storage = {
      getItem: (k) => data.get(k),
      setItem: (k, v) => data.set(k, v),
    };
  saveProgress(storage, fresh('done', ['ice']));
  saveProgress(storage, fresh('delivery'));
  saveProgress(storage, fresh('done', ['ferry']));
  assert.deepEqual(readProgress(storage), {
    run: 'first',
    stage: 'done',
    stamps: ['ice', 'ferry'],
  });
  saveProgress(storage, fresh(), 'replay', 'first');
  assert.equal(saveProgress(storage, fresh('done', ['weather'])), false);
  assert.deepEqual(readProgress(storage), {
    run: 'replay',
    stage: 'briefing',
    stamps: [],
  });
});

test('a failed restart can checkpoint after storage recovers but not across another restart', () => {
  const data = new Map();
  let writable = true;
  const storage = {
    getItem: (k) => data.get(k),
    setItem(k, v) {
      if (!writable) throw Error('Storage unavailable');
      data.set(k, v);
    },
  };
  saveProgress(storage, fresh('done', ['ice']));
  writable = false;
  assert.throws(() => saveProgress(storage, fresh(), 'replay', 'first'));
  writable = true;
  assert.ok(saveProgress(storage, fresh('pickup'), 'replay', 'first'));
  assert.deepEqual(readProgress(storage), {
    run: 'replay',
    stage: 'pickup',
    stamps: [],
  });
  assert.equal(
    saveProgress(storage, fresh('delivery'), 'late-retry', 'first'),
    false,
  );
});
