import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dist, fresh, step } from '../src/sim.ts';
import { toggleVehicle } from '../src/vehicles.ts';
import { createStreet, trafficOccupies, stepStreet } from '../src/street.ts';
import {
  combatPose,
  freshCombat,
  isEngaged,
  stepCombat,
} from '../src/combat.ts';
import {
  dropCenter,
  spans,
  streetRoutes,
  walkable,
  westX,
} from '../src/world.ts';

const dt = 1 / 60;
const forward = { x: 1, y: 0, brake: false };
for (const center of spans) {
  test(`drive from the parked coupe across the bridge at ${center} with live traffic`, () => {
    const s = fresh(),
      street = createStreet(streetRoutes);
    const occupied = (p, r) => trafficOccupies(street, p, r);
    const y = center + 10;
    assert.ok(toggleVehicle(s, { street, combat: freshCombat() }));
    for (const p of [
      { x: westX, y: 555 },
      { x: westX, y },
      { x: 640, y },
      { x: 1070, y },
    ]) {
      for (let n = 0; n < 1000 && dist(s.car, p) >= 12; n++) {
        const a =
          Math.round(Math.atan2(p.y - s.car.y, p.x - s.car.x) / (Math.PI / 4)) *
          (Math.PI / 4);
        const coast = s.car.v > 72;
        step(
          s,
          {
            x: coast ? 0 : Math.round(Math.cos(a)),
            y: coast ? 0 : Math.round(Math.sin(a)),
            brake: false,
          },
          dt,
          occupied,
        );
        stepStreet(street, dt, s, undefined, {
          x: s.car.x - 380,
          y: s.car.y - 260,
          width: 760,
          height: 520,
        });
      }
      assert.ok(dist(s.car, p) < 12, 'could not reach ' + JSON.stringify(p));
    }
  });
}
test('the striped recall bay is clear of every passing traffic lane', () => {
  const lanes = new Set(createStreet(streetRoutes).vehicles.map((v) => v.lane));
  for (const lane of lanes)
    for (const p of lane)
      assert.ok(Math.hypot(p.x - dropCenter.x, p.y - dropCenter.y) > 50);
});
test('Glassfin traffic clears after a pedestrian leaves the bend', () => {
  const s = fresh();
  s.person = { x: 3153, y: 919 };
  const street = createStreet(streetRoutes);
  const view = {
    x: s.person.x - 320,
    y: s.person.y - 220,
    width: 640,
    height: 440,
  };
  for (let n = 0; n < 4500; n++) {
    if (n === 2100) s.person = { ...s.car };
    stepStreet(street, dt, s, undefined, view);
  }
  const nearby = street.vehicles.filter(
    (v) => Math.abs(v.x - 3153) < 320 && Math.abs(v.y - 919) < 220,
  );
  assert.ok(nearby.length && nearby.every((v) => v.speed > 1));
});
test('a displaced driver steps aside rather than blocking traffic on North Span', () => {
  const s = fresh(),
    street = createStreet(streetRoutes);
  const car = street.vehicles[0];
  const start = car.lane.findIndex(
    (p) => p.x > 910 && p.x < 930 && p.y === 326 && Math.cos(p.facing) < -0.99,
  );
  assert.notEqual(start, -1);
  Object.assign(car, car.lane[start], {
    along: (start * car.path.length) / car.lane.length,
  });
  const driver = {
    x: 850,
    y: car.y,
    id: 'driver:pickup',
    role: 'civilian',
    facing: 0,
    speed: 0,
  };
  street.vehicles = [car];
  street.people = [driver];
  for (let n = 0; n < 360; n++) {
    stepStreet(street, dt, s);
    assert.ok(walkable(driver, 5) && !trafficOccupies(street, driver, 5));
  }
  assert.ok(
    car.x < 775,
    'westbound lane should drain while the driver remains in view',
  );
});
test('a driver can take both Glassfin bends as cross traffic arrives', () => {
  for (const delay of [0, 150, 300, 450, 600, 750]) {
    const s = fresh(),
      street = createStreet(streetRoutes);
    Object.assign(s.car, { x: 2935, y: 805 });
    s.driving = true;
    const view = { x: 2840, y: 620, width: 760, height: 520 };
    const occupied = (p, r) => trafficOccupies(street, p, r);
    for (const x of [-11, 0, 11])
      assert.ok(!occupied({ x: s.car.x + x, y: s.car.y }, 7));
    const tick = (x, y, brake = false) => {
      step(s, { x, y, brake }, dt, occupied);
      stepStreet(street, dt, s, undefined, view);
    };
    for (let n = 0; n < delay; n++) tick(0, 0);
    for (const [axis, goal] of [
      ['x', 3121],
      ['y', 900],
      ['x', 3240],
    ]) {
      for (let n = 0; n < 450 && s.car[axis] < goal; n++) {
        const throttle = Number(s.car.v < 62);
        tick(axis === 'x' ? throttle : 0, axis === 'y' ? throttle : 0);
      }
      assert.ok(
        s.car[axis] >= goal,
        `stuck before ${axis}=${goal} after ${delay} ticks`,
      );
      for (let n = 0; n < 60 && s.car.v > 1; n++) tick(0, 0, true);
    }
  }
});
test('the coupe stops behind a stationary street vehicle on the Pelican lot', () => {
  const s = fresh();
  const street = {
    people: [],
    crossings: [],
    wrecks: [],
    vehicles: [{ x: s.car.x + 82, y: s.car.y, facing: 0 }],
  };
  const occupied = (p, r) => trafficOccupies(street, p, r);
  assert.ok(toggleVehicle(s, { street, combat: freshCombat() }));
  for (let i = 0; i < 180; i++) step(s, forward, dt, occupied);
  assert.ok(
    s.car.x > street.vehicles[0].x - 65 && s.car.x < street.vehicles[0].x - 32,
  );
  assert.equal(s.car.v, 0);
  assert.ok(toggleVehicle(s, { street, combat: freshCombat() }));
  assert.ok(walkable(s.person, 6) && !occupied(s.person, 6));
});

test('combat gives an island resident control, then returns them to their patrol', () => {
  const s = fresh(),
    street = createStreet(streetRoutes),
    c = freshCombat();
  const nearest = street.people.reduce((a, b) =>
    Math.hypot(a.x - s.person.x, a.y - s.person.y) <
    Math.hypot(b.x - s.person.x, b.y - s.person.y)
      ? a
      : b,
  );
  const busy = (id) => isEngaged(c, id);
  const tick = (attack) => {
    stepCombat(c, s, street.people, { attack, aim: nearest }, dt);
    stepStreet(street, dt, s, busy);
  };
  c.weapon = 'pistol';
  c.inventory.hasPistol = true;
  c.inventory.rounds = 1;
  tick(true);
  assert.equal(combatPose(c)?.action, 'shoot');
  assert.ok(isEngaged(c, nearest.id) && nearest.busy);
  const atHit = { x: nearest.x, y: nearest.y };
  for (let i = 0; i < 60; i++) tick(false);
  assert.ok(Math.hypot(nearest.x - atHit.x, nearest.y - atHit.y) > 5);
  assert.ok(toggleVehicle(s, { street, combat: c }));
  tick(false);
  assert.equal(nearest.busy, false);
  assert.ok(walkable(nearest, 5));
});
