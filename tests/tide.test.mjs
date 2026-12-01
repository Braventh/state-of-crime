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
  target,
  contextUse,
  useTide,
  walking,
} from '../src/tideRun.ts';
import { openWater, walkable, WIDTH, NORTH, SOUTH } from '../src/world.ts';
const terrain = {
  water: openWater,
  foot: walkable,
  sky: (p) => p.x > 0 && p.y > NORTH && p.x < WIDTH && p.y < SOUTH,
};
const still = { x: 0, y: 0, brake: true, run: false };
const tick = (s, i = still) => sail(s, i, 1 / 60, sound, terrain);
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
  ]) {
    const key = 'sold-as-is:' + suffix,
      old = store({ [key]: 'existing data' });
    assert.deepEqual(loadSea(old), { leg: 'splash1', ashore: true });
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
      p = target(old, sound),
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
    tick(s, input);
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
