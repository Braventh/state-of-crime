import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fresh,
  interact,
  prompt,
  step,
  dist,
  exitPosition,
  parkedOccupies,
} from '../src/sim.ts';
import { createStreet, stepStreet, trafficOccupies } from '../src/street.ts';
import { freshCombat, stepCombat, isEngaged } from '../src/combat.ts';
import { vehiclePrompt, toggleVehicle } from '../src/vehicles.ts';
import {
  streetRoutes,
  sights,
  ledger,
  dropCenter,
  walkable,
} from '../src/world.ts';

const dt = 1 / 60;
test('Romy can walk normally away from Sunday Best on the first tick', () => {
  const s = fresh();
  assert.ok(!parkedOccupies(s, s.person, 6));
  const x = s.person.x;
  step(s, { x: 1, y: 0, brake: false }, dt);
  assert.ok(s.person.x > x);
});
function setup() {
  return {
    s: fresh(),
    street: createStreet(streetRoutes),
    combat: freshCombat(),
  };
}

test('a barrier along the first exit path does not separate Romy from the door', () => {
  const s = fresh();
  Object.assign(s.car, { x: 416, y: 492, a: 0 });
  s.driving = true;
  assert.ok(toggleVehicle(s));
  assert.notDeepEqual(s.person, { x: 416, y: 468 });
  assert.equal(vehiclePrompt(s), 'Enter Sunday Best');
  assert.ok(toggleVehicle(s) && s.driving);
});

test('each spawned traffic model transfers its actual id, pose and driver, then parks and re-enters empty', () => {
  const fleet = new Map(
    createStreet(streetRoutes).vehicles.map((v) => [v.kind, v.id]),
  );
  for (const [kind, id] of fleet) {
    const w = setup(),
      { s, street } = w;
    const donor = street.vehicles.find((v) => v.id === id);
    street.vehicles = [donor];
    donor.speed = 55;
    const coupe = { ...s.car },
      before = street.people.length;
    s.person = exitPosition({ ...donor, a: donor.facing });
    const mark = { ...s.person, holder: donor, queue: [donor] };
    street.crossings.push(mark);
    assert.match(vehiclePrompt(s, street), /^Take /);
    assert.ok(toggleVehicle(s, w), kind);
    assert.equal(s.driving, true);
    assert.deepEqual(s.car, {
      id,
      kind,
      x: donor.x,
      y: donor.y,
      a: donor.facing,
      v: 0,
    });
    assert.deepEqual(s.cars[0], coupe);
    assert.ok(
      !street.vehicles.includes(donor) && !mark.holder && !mark.queue.length,
    );
    assert.equal(street.people.length, before + 1);
    const driver = street.people.at(-1);
    assert.ok(walkable(driver, 6) && !parkedOccupies(s, driver, 6));
    assert.ok(isEngaged(w.combat, driver.id));
    const acquired = s.car;
    s.car.v = 30;
    assert.equal(toggleVehicle(s, w), false);
    s.car.v = 0;
    assert.ok(toggleVehicle(s, w));
    assert.ok(
      !s.driving &&
        !parkedOccupies(s, s.person, 6) &&
        dist(s.person, driver) > 10,
    );
    for (let n = 0; n < 10; n++)
      stepStreet(street, dt, s, (id) => isEngaged(w.combat, id));
    assert.equal(s.car.x, donor.x);
    assert.match(vehiclePrompt(s, street), /^Enter /);
    assert.ok(toggleVehicle(s, w));
    assert.equal(s.car, acquired);
    assert.equal(street.people.length, before + 1);
    assert.equal(s.cars.length, 2);
  }
});

test('F and E are independent at landmarks; recall only moves Sunday Best and respects other parked cars', () => {
  const w = setup(),
    { s } = w;
  assert.equal(interact(s), false);
  assert.ok(!s.driving);
  const { x, y } = sights[0];
  Object.assign(s.car, { x, y });
  s.person = exitPosition(s.car);
  assert.match(prompt(s), /field note/);
  assert.ok(toggleVehicle(s, w));
  assert.deepEqual(s.stamps, []);
  assert.ok(interact(s) && s.driving);
  assert.ok(toggleVehicle(s, w));
  Object.assign(s.person, ledger);
  const taken = { ...dropCenter, id: 'other', kind: 'taxi', a: 0, v: 0 };
  s.cars.push(taken);
  s.car = taken;
  assert.equal(interact(s), false);
  taken.x += 80;
  assert.ok(interact(s));
  assert.equal(s.car, s.cars[0]);
  assert.equal(s.car.x, dropCenter.x);
  assert.equal(taken.x, dropCenter.x + 80);
});

test('the nearest vehicle wins; other cars remain solid while driving the acquired one', () => {
  const w = setup(),
    { s, street } = w;
  const donor = street.vehicles[0];
  Object.assign(donor, { x: 438, y: 550, facing: Math.PI });
  street.vehicles = [donor];
  s.person = { x: 418, y: 560 };
  assert.ok(toggleVehicle(s, w));
  assert.equal(s.car.id, donor.id);
  for (let i = 0; i < 180; i++)
    step(s, { x: -1, y: 0, brake: false }, dt, (p, r) =>
      trafficOccupies(street, p, r),
    );
  assert.ok(s.car.x < donor.x && s.car.x > s.cars[0].x + 30);
  assert.equal(s.car.v, 0);
});

test('drivers fight, pursue without striking, or flee relative to the vehicle, not the stale on-foot position', () => {
  const outcomes = new Set();
  for (let n = 0; n < 3; n++) {
    const w = setup(),
      { s, street, combat } = w;
    const donor = street.vehicles[n];
    Object.assign(donor, {
      id: 'lane-0-' + n,
      kind: 'wagon',
      x: 500,
      y: 555,
      facing: 0,
    });
    street.vehicles = [donor];
    street.people = [];
    s.person = { x: 500, y: 531 };
    assert.ok(toggleVehicle(s, w));
    const npc = street.people[0];
    const reaction = combat.residents.get(npc.id).reaction;
    outcomes.add(reaction);
    s.person = { x: 9000, y: 0 };
    s.car.y += 40;
    const d = dist(s.car, npc);
    for (let i = 0; i < 105; i++) {
      stepCombat(combat, s, street.people, { attack: false }, dt);
      stepStreet(street, dt, s, (id) => isEngaged(combat, id));
    }
    if (reaction === 'flee') assert.ok(dist(s.car, npc) > d + 30);
    else assert.ok(dist(s.car, npc) < d - 25);
    assert.equal(combat.player.hp < 100, reaction === 'fight');
  }
  assert.equal(outcomes.size, 3);
});

test('F finds a walkable gap when residents cover all four normal doors', () => {
  const w = setup(),
    { s, street } = w;
  assert.ok(toggleVehicle(s, w));
  const { x, y } = s.car;
  street.people = [
    [0, 24],
    [0, -24],
    [34, 0],
    [-34, 0],
  ].map(([dx, dy]) => ({ x: x + dx, y: y + dy }));
  assert.ok(toggleVehicle(s, w) && !s.driving && walkable(s.person, 6));
  assert.ok(!parkedOccupies(s, s.person, 6));
  assert.ok(street.people.every((p) => dist(p, s.person) >= 11));
  assert.ok(dist(s.car, s.person) < 43);
  assert.ok(toggleVehicle(s, w) && s.driving);
});

test('one F press frees a stationary boxed-in driver without moving anything else or resetting progress', () => {
  const w = setup(),
    { s, street } = w;
  assert.ok(toggleVehicle(s, w));
  s.stamps.push('ice');
  s.mileage = 912;
  const { x, y } = s.car;
  street.vehicles = [
    [-41, 0],
    [41, 0],
    [0, 22],
    [0, -22],
  ].map(([dx, dy], i) => ({
    ...street.vehicles[i],
    x: x + dx,
    y: y + dy,
    facing: 0,
    speed: 0,
  }));
  const occupied = (p, r) => trafficOccupies(street, p, r);
  for (let i = 0; i < 60; i++)
    step(s, { x: 1, y: 0, brake: false }, dt, occupied);
  assert.equal(s.car.x, x);
  assert.equal(s.car.v, 0);
  assert.equal(exitPosition(s.car, occupied), undefined);
  const vehicles = structuredClone(s.cars);
  const traffic = street.vehicles.map(({ id, x, y }) => ({ id, x, y }));
  assert.ok(toggleVehicle(s, w));
  assert.ok(!s.driving && walkable(s.person, 6) && !occupied(s.person, 6));
  assert.ok(!parkedOccupies(s, s.person, 6) && dist(s.person, s.car) < 100);
  assert.deepEqual(s.cars, vehicles);
  assert.deepEqual(
    street.vehicles.map(({ id, x, y }) => ({ id, x, y })),
    traffic,
  );
  assert.equal(s.mileage, 912);
  assert.deepEqual(s.stamps, ['ice']);
  const at = { ...s.person };
  step(s, { x: 1, y: 0, brake: false }, dt, occupied);
  assert.ok(dist(at, s.person) > 0);
});

test('a car embedded in scenery recovers to nearby ground, not the previous island', () => {
  const w = setup(),
    { s } = w;
  Object.assign(s.car, { x: 1400, y: 410 });
  s.driving = true;
  const car = { ...s.car };
  assert.ok(!walkable(car, 6) && dist(car, s.person) > 500);
  assert.ok(toggleVehicle(s, w));
  assert.ok(walkable(s.person, 6) && dist(s.person, car) < 140);
  assert.deepEqual(s.car, car);
});
