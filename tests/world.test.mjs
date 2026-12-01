import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fits } from '../src/sim.ts';
import { paintChart } from '../src/chart.ts';
import {
  WIDTH,
  HEIGHT,
  NORTH,
  SOUTH,
  landforms,
  rescueIsland,
  islands,
  rattlechainKeys,
  strand,
  ward,
  roads,
  inBox,
  campaignStops,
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
const landAt = (p) => landforms.find((key) => onIsland(p, key));
const mid = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

test('drive from Pelican to the civic hall, then return through the freight district', () => {
  const shared = [
    [pickup.x, pickup.y],
    [525, 550],
    [525, 775],
    [1240, 775],
    [1240, 550],
    [2180, 550],
    [2180, 795],
    [3140, 795],
    [3140, 900],
    [3340, 900],
    [4180, 900],
    [5080, 900],
    [5230, 900],
    [5230, 700],
    [6100, 700],
  ];
  const city = [
    [6170, 700],
    [6490, 700],
    [6490, 440],
    [6945, 440],
    [7100, 440],
    [7100, 947],
    [6100, 947],
  ];
  const path = [...shared, ...city, ...shared.toReversed()].map(([x, y]) => ({
    x,
    y,
  }));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    for (const p of samples(a, b))
      assert.ok(
        paved(p) && fits({ ...p, a: angle, v: 0 }),
        'car blocked at ' + JSON.stringify(p),
      );
  }
  for (const b of bridges.slice(-2)) {
    const p = { x: mid(b).x, y: b.y + b.h + 50 };
    assert.ok(openWater(p, 8) && !paved(p) && !walkable(p, 6));
  }
  assert.ok(!walkable({ x: WIDTH + 5, y: 700 }, 6));
});

test('all five mission stops have clear walk-ups from the road', () => {
  const curbs = {
    pelican: { x: 420, y: 555 },
    isles: { x: 3340, y: 900 },
    strand: { x: 5080, y: 900 },
    city: { x: 6170, y: 700 },
    finale: { x: 6945, y: 440 },
  };
  assert.deepEqual(
    Object.keys(campaignStops).sort(),
    Object.keys(curbs).sort(),
  );
  for (const [id, stop] of Object.entries(campaignStops)) {
    const curb = curbs[id];
    assert.ok(paved(curb) && fits({ ...curb, a: 0, v: 0 }));
    for (const p of samples(curb, stop)) assert.ok(walkable(p, 6), stop.name);
  }
  for (const p of samples({ x: 5020, y: 846 }, { x: 5140, y: 846 }))
    assert.ok(
      walkable(p, 8) && !roads.some((r) => inBox(p, r, -12)),
      'mic forecourt',
    );
});

test('regional charts draw the city return loop and project the final stop inside the atlas', () => {
  for (const detail of [false, true]) {
    const width = detail ? 560 : 190,
      height = Math.round((width * HEIGHT) / WIDTH);
    const rects = [],
      labels = [],
      arcs = [],
      scales = [];
    const c = new Proxy(
      {
        canvas: { width, height },
        fillRect: (...v) => rects.push(v),
        scale: (...v) => scales.push(v),
        fillText: (...v) => labels.push(v),
        measureText: (s) => ({ width: s.length * 6 }),
        arc: (...v) => arcs.push(v),
      },
      { get: (o, k) => o[k] ?? (() => {}) },
    );
    paintChart(c, detail, campaignStops.finale);
    assert.deepEqual(scales, [[width / WIDTH, height / HEIGHT]]);
    for (const point of [
      { x: 4550, y: 900 },
      { x: 5610, y: 700 },
      { x: 7090, y: 948 },
      { x: 6120, y: 894 },
    ])
      assert.ok(
        rects.some(([x, y, w, h]) => w < WIDTH && inBox(point, { x, y, w, h })),
      );
    if (detail) {
      for (const label of [
        'LAST EXIT STRAND',
        'GILTWATER CITY',
        'OLD SPOOL CAY',
        'Sundown Motor Court',
        'Pearl Exchange',
        'Lantern Hall',
        'BRINEHOOK PORT',
        'CINDER MARSH',
        'KETTLE CANE FLATS',
        'PINEGLASS RIDGE',
        'BERTH NINE',
        'FOAMLINE BEACH',
      ])
        assert.ok(
          labels.some(
            ([s, x, y]) =>
              s === label && x > 0 && x < width && y > 0 && y < height,
          ),
          label,
        );
      const [x, y, r] = arcs.at(-1);
      assert.ok(
        Math.abs(x - (campaignStops.finale.x * width) / WIDTH) < 1e-8 &&
          Math.abs(y - ((campaignStops.finale.y - NORTH) * height) / HEIGHT) <
            1e-8 &&
          r > 0,
      );
    }
  }
});

test('keys form an elongated chain of separate, road-connected shores', () => {
  const keysWidth =
    rattlechainKeys.at(-1).x + rattlechainKeys.at(-1).w - rattlechainKeys[0].x;
  assert.ok(keysWidth / SOUTH > 3);
  assert.equal(rattlechainKeys.length, 5);
  assert.deepEqual(islands, [...rattlechainKeys, strand, ward]);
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
  assert.deepEqual(
    visited,
    new Set(landforms.filter((b) => b !== rescueIsland)),
  );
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
    const endOnLand = (
      pier.w > pier.h
        ? [pier.x, pier.x + pier.w].map((x) => ({ x, y: mid(pier).y }))
        : [pier.y, pier.y + pier.h].map((y) => ({ x: mid(pier).x, y }))
    ).map((p) => !!landAt(p));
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
