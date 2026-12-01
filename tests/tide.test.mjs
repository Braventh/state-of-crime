import test from 'node:test';
import assert from 'node:assert/strict';
import {
  legs,
  loadSea,
  saveSea,
  seaSlot,
  openTide,
  sail,
  sound,
  brief,
  focus,
  target,
  contextUse,
  useTide,
  walking,
} from '../src/tideRun.ts';
import { openWater, walkable, WIDTH, NORTH, SOUTH } from '../src/world.ts';
import { starterPockets } from '../src/inventory.ts';
import { fire, remaining, tickYard, yard } from '../src/spoolYard.ts';
const terrain = {
  water: openWater,
  foot: walkable,
  sky: (p) => p.x > 0 && p.y > NORTH && p.x < WIDTH && p.y < SOUTH,
};
const still = { x: 0, y: 0, brake: true, run: false };
const tick = (s, i = still) => sail(s, i, 1 / 60, sound, terrain);
test('Reel Store stops both pistol flashes and incoming sparks', () => {
  const romy = { x: 2210, y: 1071 },
    rival = { x: 2210, y: 1117 };
  const f = yard([rival]);
  fire(f, romy, Math.PI / 2, rival);
  assert.equal(f.rats[0].hp, 2);
  assert.equal(f.flash.to.y, 1078);
  f.pops.push({ ...rival, vx: 0, vy: -54, life: 2.5 });
  for (let i = 0; i < 60; i++)
    tickYard(f, romy, 1 / 60, i / 60, true, () => false);
  assert.equal(f.hearts, 3);
  assert.equal(f.pops.length, 0);
});
const store = (seed = {}) => ({
  data: { ...seed },
  getItem(key) {
    return this.data[key] ?? null;
  },
  setItem(key, value) {
    this.data[key] = value;
  },
});
test('A fresh profile opens at the helm. Existing progress and the completed ending survive stale tabs', () => {
  const fresh = store();
  assert.deepEqual(loadSea(fresh), { leg: 'splash1', ashore: false });
  for (const suffix of [
    'chapter-one:v1',
    'chapter-one:v1:backup',
    'pockets:v1',
    'field-notes:v1',
    'borrowed-hour:v1',
    'glass-tide:v1',
  ]) {
    const key = 'sold-as-is:' + suffix,
      old = store({ [key]: 'existing data' });
    assert.deepEqual(loadSea(old), { leg: 'splash1', ashore: false });
    for (const leg of legs) saveSea(old, { leg, ashore: leg === 'complete' });
    saveSea(old, { leg: 'release', ashore: false });
    assert.deepEqual(loadSea(old), { leg: 'complete', ashore: true });
    assert.equal(old.data[key], 'existing data');
    assert.deepEqual(Object.keys(old.data), [key, seaSlot]);
  }
  assert.deepEqual(loadSea(store({ [seaSlot]: 'broken' })), loadSea(fresh));
});
test('Frames of directional input can finish the full route on actual water and walkable terrain', () => {
  const s = openTide('splash1', sound),
    visited = [s.leg];
  for (let n = 0; n < 14000 && s.leg !== 'complete'; n++) {
    const old = s.leg,
      p = focus(s, sound),
      dx = p.x - s.x,
      dy = p.y - s.y,
      d = Math.hypot(dx, dy);
    const slow = d < (walking(old) ? 13 : 26);
    const input = slow
      ? still
      : {
          x: Math.abs(dx) > 4 ? Math.sign(dx) : 0,
          y:
            Math.abs(dy) > 4 && Math.abs(dy) > Math.abs(dx) * 0.36
              ? Math.sign(dy)
              : 0,
          brake: false,
          run: false,
        };
    tick(s, old === 'yard' ? { ...input, shoot: true, aim: p } : input);
    if (contextUse(s, sound)) useTide(s, sound);
    if (old !== s.leg) visited.push(s.leg);
    if (walking(s.leg)) assert.ok(walkable(s, 6));
    else if (s.leg !== 'complete' && s.leg !== 'flight')
      assert.ok(openWater(s, 20));
  }
  assert.deepEqual(
    visited,
    legs,
    'Last state ' + s.leg + ' at ' + s.x + ',' + s.y,
  );
  assert.equal(s.x, sound.homeLand.x);
  assert.equal(s.y, sound.homeLand.y);
  assert.ok(walkable(s, 7));
});
test('The crew needs a slow pass inside the splash; fast passes and remote use do not count', () => {
  const s = openTide('splash1', sound);
  for (let i = 0; i < 200; i++) tick(s);
  assert.ok(s.dropped);
  assert.equal(s.leg, 'splash1');
  Object.assign(s, sound.drops[0], { speed: 144 });
  for (let i = 0; i < 24; i++) tick(s, { ...still, brake: false, x: 1 });
  assert.equal(s.leg, 'splash1');
  assert.equal(s.work, 0);
});
test('The island rescue cannot proceed with any Reel Rat standing; hits, misses and reload are playable', () => {
  const s = openTide('yard', sound);
  assert.equal(s.duel.rats.length, 4);
  Object.assign(s, sound.pilot);
  useTide(s, sound);
  assert.equal(contextUse(s, sound), '');
  assert.equal(s.leg, 'yard');
  fire(s.duel, s, 0, { x: s.x + 60, y: s.y });
  assert.equal(remaining(s.duel), 4);
  assert.equal(s.duel.shots, 5);
  for (let i = 0; i < 6 * 20; i++)
    tick(s, { ...still, shoot: true, aim: { x: s.x + 60, y: s.y } });
  assert.equal(remaining(s.duel), 4);
  assert.ok(s.duel.reload > 0 || s.duel.shots > 0);
  const last = s.duel.rats.at(-1);
  for (const r of s.duel.rats) if (r !== last) r.hp = 0;
  useTide(s, sound);
  assert.equal(s.leg, 'yard');
  s.duel.hearts = 0;
  tick(s);
  assert.equal(remaining(s.duel), 4);
  assert.equal(s.duel.hearts, 3);
  assert.equal(s.duel.retries, 1);
  assert.equal(s.x, sound.pier.x);
});
test('Starter pistol is added exactly once and does not replace existing cash or rounds', () => {
  const before = { cash: 80, rounds: 0, hasPistol: false };
  const p = starterPockets(before);
  assert.deepEqual(p, { cash: 80, rounds: 12, hasPistol: true });
  assert.deepEqual(starterPockets({ ...p, rounds: 3 }), { ...p, rounds: 3 });
  assert.equal(before.hasPistol, false);
  const s = openTide('splash1', sound);
  tick(s, { ...still, shoot: true });
  assert.ok(s.duel.flash);
  assert.equal(s.duel.shots, 5);
});
test('Checkpoint resume puts the right operator on navigable terrain, never skips rescue', () => {
  for (const leg of legs) {
    const s = openTide(leg, sound);
    assert.ok(brief(s)[2]);
    assert.ok(
      (walking(leg) || leg === 'complete' ? walkable : openWater)(
        s,
        walking(leg) || leg === 'complete' ? 6 : 20,
      ),
    );
  }
  const idle = openTide('release', sound);
  useTide(idle, sound);
  assert.equal(idle.working, false);
  Object.assign(idle, sound.pilot);
  useTide(idle, sound);
  tick(idle);
  Object.assign(idle, sound.pier);
  tick(idle);
  assert.equal(idle.working, false);
  assert.equal(idle.leg, 'release');
  const escort = openTide('escort', sound);
  Object.assign(escort, sound.pier);
  useTide(escort, sound);
  assert.equal(escort.leg, 'escort', 'Marl must reach the plane too');
  const flight = openTide('flight', sound);
  useTide(flight, sound);
  assert.equal(flight.leg, 'flight');
  Object.assign(flight, sound.homeWater, { speed: 180 });
  useTide(flight, sound);
  assert.equal(flight.leg, 'flight');
});
