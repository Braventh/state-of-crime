import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  WIDTH,
  HEIGHT,
  islands,
  bridges,
  footbridge,
  openWater,
  docks,
  buildings,
  streetRoutes,
  start,
  pickup,
  ledger,
  dropCenter,
  sights,
  onIsland,
  walkable,
  paved,
  placeName,
} from '../src/world.ts';

function* samples(a, b) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
  for (let i = 0; i <= steps; i++)
    yield {
      x: a.x + ((b.x - a.x) * i) / steps,
      y: a.y + ((b.y - a.y) * i) / steps,
    };
}
const landAt = (p) => islands.find((key) => onIsland(p, key));
const mid = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

test('keys form an elongated chain of separate, road-connected shores', () => {
  assert.ok(WIDTH / HEIGHT > 3);
  assert.equal(islands.length, 5);
  const links = [];
  for (const span of bridges) {
    const m = mid(span),
      a = { x: span.x + 8, y: m.y },
      b = { x: span.x + span.w - 8, y: m.y };
    assert.equal(landAt(m), undefined, span.name);
    assert.equal(placeName(m), span.name);
    assert.ok(!openWater(m));
    assert.ok(openWater({ x: m.x, y: span.y - 44 }, 4));
    const from = landAt(a),
      to = landAt(b);
    assert.ok(from && to && from !== to, span.name);
    links.push([from, to]);
    for (const p of samples(a, b))
      assert.ok(paved(p) && walkable(p, 9, false), span.name);
  }
  for (const [i, key] of islands.slice(0, -1).entries())
    assert.ok(
      links.some(([from, to]) => from === key && to === islands[i + 1]),
    );
  assert.ok(
    walkable(mid(footbridge), 6) && !walkable(mid(footbridge), 6, false),
  );
});

test('both the painted sidewalks and traffic lanes have continuous clearance', () => {
  const visited = new Set();
  for (const [kind, routes] of Object.entries(streetRoutes)) {
    for (const route of routes) {
      const car = kind === 'lanes',
        path = car ? [...route, route[0]] : route;
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1],
          b = path[i];
        for (const p of samples(a, b)) {
          assert.ok(
            walkable(p, car ? 14 : 7, !car),
            kind + ' blocked at ' + JSON.stringify(p),
          );
          if (car) {
            assert.ok(paved(p));
            const key = landAt(p);
            if (key) visited.add(key);
          }
        }
      }
    }
  }
  assert.equal(visited.size, islands.length);
});

test('water clearance includes sand, bridge rails and docks', () => {
  assert.ok(openWater({ x: 2000, y: 1300 }, 12));
  assert.ok(!openWater({ x: 2, y: 420 }, 9));
  for (const key of islands) {
    const p = key.coast[0];
    assert.ok(!openWater(p, 8));
    assert.ok(!onIsland(p, key, 5));
    assert.ok(onIsland(p, key, -5));
  }
  for (const pier of docks) {
    assert.ok(!openWater(mid(pier), 7));
    const endOnLand = [pier.x, pier.x + pier.w].map(
      (x) => !!landAt({ x, y: mid(pier).y }),
    );
    assert.notEqual(endOnLand[0], endOnLand[1], 'dock must meet shore');
  }
});

test('residents, service lots and landmarks sit on their own keys', () => {
  for (const b of buildings)
    for (const x of [b.x, b.x + b.w])
      for (const y of [b.y, b.y + b.h])
        assert.ok(landAt({ x, y }), 'floating building ' + JSON.stringify(b));
  assert.ok(Math.hypot(start.x - pickup.x, start.y - pickup.y) < 40);
  for (const p of [start, pickup, ledger, dropCenter, ...sights])
    assert.ok(walkable(p, 6));
  for (const p of sights) assert.equal(placeName(p), p.district);
});
