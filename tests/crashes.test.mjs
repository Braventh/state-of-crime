import test from 'node:test';
import assert from 'node:assert/strict';
import { Crashes } from '../src/crashes.ts';
import { fresh, interact, step, parkedOccupies } from '../src/sim.ts';
import { canAct, combatPose, freshCombat, stepCombat } from '../src/combat.ts';
import {
  burnSeconds,
  escapeSeconds,
  wrecked,
  createStreet,
  stepStreet,
  trafficOccupies,
} from '../src/street.ts';
import { toggleVehicle, vehiclePrompt } from '../src/vehicles.ts';
import { ledger, streetRoutes, walkable } from '../src/world.ts';

const dt = 1 / 60;
function setup() {
  const s = fresh(['ice']);
  const street = createStreet(streetRoutes);
  const donor = street.vehicles[0];
  const npc = street.people[0];
  street.vehicles = [];
  street.people = [];
  const world = { street, combat: freshCombat() };
  const crashes = new Crashes();
  assert.ok(toggleVehicle(s, world));
  const tick = (x = 0) => {
    const attempt = step(s, { x, y: 0, brake: false }, dt, (p, r) =>
      trafficOccupies(street, p, r),
    );
    stepCombat(world.combat, s, street.people, { attack: false }, dt);
    crashes.step(s, world, attempt);
  };
  return { s, street, donor, npc, world, crashes, tick };
}

test('an actual drive knocks a pedestrian down, costs health and allows recovery', () => {
  const { s, street, world, npc, tick } = setup();
  Object.assign(npc, { x: s.car.x + 70, y: s.car.y });
  street.people = [npc];
  for (let i = 0; i < 120 && !combatPose(world.combat, npc.id); i++) tick(1);
  const injury = world.combat.residents.get(npc.id);
  assert.equal(combatPose(world.combat, npc.id)?.action, 'down');
  assert.ok(injury.hp < 100 && injury.hp > 0);
  const hp = injury.hp,
    at = { x: npc.x, y: npc.y };
  for (let i = 0; i < 45; i++) tick(1);
  assert.equal(injury.hp, hp, 'one pass does not deal per-tick damage');
  assert.deepEqual({ x: npc.x, y: npc.y }, at);
  for (let i = 0; i < 60; i++) tick();
  assert.notEqual(combatPose(world.combat, npc.id)?.action, 'down');
});

test('a nonfatal follow-up hit does not end a road knockdown early', () => {
  const { s, street, world, npc, crashes } = setup();
  Object.assign(npc, { x: s.car.x + 12, y: s.car.y });
  street.people = [npc];
  s.car.v = 50;
  crashes.step(s, world);
  const f = world.combat.residents.get(npc.id);
  const down = f.motion,
    hp = f.hp;
  s.driving = false;
  s.person = { x: npc.x - 17, y: npc.y };
  for (let i = 0; i < 12; i++)
    stepCombat(
      world.combat,
      s,
      street.people,
      { attack: i === 0, aim: npc },
      dt,
    );
  assert.ok(f.hp < hp && f.hp > 0);
  assert.deepEqual(f.motion, down);
});

test('parked cars and slow contact do not knock down a passerby', () => {
  const { s, street, world, npc, crashes } = setup();
  Object.assign(npc, { x: s.car.x, y: s.car.y });
  street.people = [npc];
  for (const v of [0, 12, -12]) {
    s.car.v = v;
    crashes.step(s, world);
    assert.equal(combatPose(world.combat, npc.id), undefined);
  }
});

test('vehicle injuries persist after a resident resumes their route; a fatal second impact drops once', () => {
  const { s, street, world, npc, crashes } = setup();
  const c = world.combat;
  const runOver = () => {
    s.car.x = npc.x;
    s.car.y = npc.y;
    s.car.v = 180;
    crashes.step(s, world);
    crashes.step(s, world);
    s.car.x -= 100;
    crashes.step(s, world);
  };
  street.people = [npc];
  runOver();
  for (let i = 0; i < 240; i++)
    stepCombat(c, s, street.people, { attack: false }, dt);
  assert.ok(!c.residents.has(npc.id) && npc.hp > 0 && npc.hp < 50);
  assert.equal(c.drops.length, 0);
  runOver();
  assert.equal(npc.hp, 0);
  for (let i = 0; i < 180; i++)
    stepCombat(c, s, street.people, { attack: false }, dt);
  assert.equal(street.people.length, 0);
  assert.equal(c.drops.length, 1);
  assert.equal(c.inventory.cash, 0, 'no pickup from inside a car');
});

test('a traffic impact on Romy blocks movement and attacks until she stands again', () => {
  const { s, street, world, donor, crashes } = setup();
  assert.ok(toggleVehicle(s, world));
  Object.assign(donor, { ...s.person, facing: 0, speed: 55 });
  street.vehicles = [donor];
  crashes.step(s, world);
  const hp = world.combat.player.hp;
  assert.ok(!canAct(world.combat) && hp < 100);
  for (let i = 0; i < 60; i++) {
    stepCombat(world.combat, s, [], { attack: true }, dt);
    crashes.step(s, world);
    assert.equal(combatPose(world.combat)?.action, 'down');
    assert.equal(world.combat.player.hp, hp);
  }
  for (let i = 0; i < 30; i++)
    stepCombat(world.combat, s, [], { attack: false }, dt);
  assert.ok(canAct(world.combat));
});

test('fresh impacts damage both vehicles, a held bumper does not, and wrecks clear once', () => {
  const { s, street, world, donor, crashes, tick } = setup();
  const start = { ...s.car };
  Object.assign(donor, { x: start.x + 104, y: start.y, facing: 0, speed: 0 });
  street.vehicles = [donor];
  const mark = { x: donor.x, y: donor.y, holder: donor, queue: [donor] };
  street.crossings.push(mark);
  for (let i = 0; i < 120 && !donor.damage; i++) tick(1);
  const first = s.car.damage;
  assert.ok(first > 0 && first < 100 && donor.damage === first);
  for (let i = 0; i < 120; i++) tick(1);
  assert.equal(s.car.damage, first);
  for (let attempt = 0; attempt < 12 && !s.car.explodesAt; attempt++) {
    Object.assign(s.car, { x: start.x, y: start.y, v: 0, a: 0 });
    for (let i = 0; i < 90 && !s.car.explodesAt; i++) tick(1);
  }
  assert.equal(s.car.damage, 100);
  assert.equal(donor.damage, 100);
  assert.ok(s.driving && !wrecked(s.car) && !wrecked(donor));
  assert.equal(street.wrecks.length, 0);
  assert.equal(s.car.explodesAt, world.combat.time + escapeSeconds);
  assert.equal(vehiclePrompt(s, street), 'Bail out');
  // Drive away from the impact, then bail before the deadline without braking.
  const hit = { ...s.car };
  for (let i = 0; i < 50; i++) tick(-1);
  assert.ok(Math.abs(s.car.x - hit.x) > 10 && Math.abs(s.car.v) > 19);
  assert.equal(s.car.explodesAt, hit.explodesAt);
  assert.ok(toggleVehicle(s, world));
  assert.equal(toggleVehicle(s, world), false, 'cannot board a burning car');
  assert.ok(!world.combat.gameOver);
  const outside = { x: -500, y: -500, width: 20, height: 20 };
  world.combat.time = hit.explodesAt - dt;
  crashes.step(s, world, undefined, outside);
  assert.equal(street.wrecks.length, 0);
  world.combat.time += dt;
  crashes.step(s, world, undefined, outside);
  assert.ok(!world.combat.gameOver && canAct(world.combat));
  assert.ok(
    !s.driving && walkable(s.person, 6) && !parkedOccupies(s, s.person, 6),
  );
  assert.deepEqual(s.stamps, ['ice']);
  assert.equal(vehiclePrompt(s, street), '');
  assert.ok(!street.vehicles.length && !mark.holder && !mark.queue.length);
  assert.equal(
    world.combat.effects.filter((e) => e.kind === 'blast').length,
    2,
  );
  crashes.step(s, world);
  assert.equal(
    world.combat.effects.filter((e) => e.kind === 'blast').length,
    2,
  );
  assert.deepEqual(
    street.wrecks.map((w) => [w.kind, w.x, w.y, w.a]),
    [
      [s.car.kind, s.car.x, s.car.y, s.car.a],
      [donor.kind, donor.x, donor.y, donor.facing],
    ],
  );
  assert.ok(
    !trafficOccupies(street, s.person, 6),
    'driver exits outside the flames',
  );
  for (let i = 0; i < (burnSeconds - 1) / dt; i++)
    stepStreet(street, dt, s, undefined, outside);
  assert.equal(street.wrecks.length, 2);
  assert.ok(
    trafficOccupies(street, donor, 6) && trafficOccupies(street, s.car, 6),
  );
  assert.equal(vehiclePrompt(s, street), '');
  for (let i = 0; i < 1 / dt + 1; i++)
    stepStreet(street, dt, s, undefined, outside);
  assert.equal(street.wrecks.length, 0);
  assert.ok(
    !trafficOccupies(street, donor, 6) && !trafficOccupies(street, s.car, 6),
  );
  Object.assign(s.person, ledger);
  assert.ok(interact(s) && !s.car.damage);
});

test('remaining inside a burning car ends the run and combat cannot revive Romy', () => {
  const { s, street, world, donor, crashes, tick } = setup();
  Object.assign(donor, { x: s.car.x + 104, y: s.car.y, speed: 0, facing: 0 });
  street.vehicles = [donor];
  s.car.damage = 95;
  for (let i = 0; i < 120 && !s.car.explodesAt; i++) tick(1);
  const deadline = s.car.explodesAt;
  assert.equal(deadline, world.combat.time + escapeSeconds);
  world.combat.time = deadline - dt;
  crashes.step(s, world);
  assert.ok(s.driving && canAct(world.combat));
  world.combat.time = deadline;
  crashes.step(s, world);
  assert.ok(world.combat.gameOver && wrecked(s.car));
  assert.equal(world.combat.player.hp, 0);
  assert.equal(street.wrecks.length, 1);
  stepCombat(world.combat, s, [], { attack: true }, 20);
  assert.ok(!canAct(world.combat) && world.combat.gameOver);
  assert.equal(world.combat.player.hp, 0);
  assert.equal(freshCombat().gameOver, false);
});

test('a damaged traffic vehicle retains its condition through takeover and boxed-in F exit', () => {
  const { s, street, world, donor } = setup();
  assert.ok(toggleVehicle(s, world));
  Object.assign(donor, { x: 500, y: 555, facing: 0, speed: 0, damage: 65 });
  street.vehicles = [donor];
  s.person = { x: 500, y: 531 };
  assert.ok(toggleVehicle(s, world));
  assert.equal(s.car.id, donor.id);
  assert.equal(s.car.damage, 65);
  assert.equal(street.people.length, 1);
  for (const [n, [dx, dy]] of [
    [-41, 0],
    [41, 0],
    [0, 22],
    [0, -22],
  ].entries())
    s.cars.push({
      ...s.car,
      id: 'parked-' + n,
      x: s.car.x + dx,
      y: s.car.y + dy,
    });
  const before = structuredClone(s.cars);
  assert.ok(toggleVehicle(s, world));
  assert.ok(
    !s.driving && walkable(s.person, 6) && !parkedOccupies(s, s.person, 6),
  );
  assert.deepEqual(s.cars, before);
  assert.deepEqual(s.stamps, ['ice']);
});
