import test from 'node:test';
import assert from 'node:assert/strict';
import { fits } from '../src/sim.ts';
import {
  roads,
  inBox,
  walkable,
  paved,
  openWater,
  placeName,
  backwaters,
  onIsland,
  portBays,
  portGates,
  portCircuit,
  regionalStops,
  serviceStops,
  skiffPiers,
  rescueIsland,
  rescueYard,
  allDecks,
  skiffRoute,
  skiffStops,
  skiffDrops,
} from '../src/world.ts';
import {
  northRoad,
  levee,
  ridgeRoad,
  caneHighway,
  newDecks,
} from '../src/regions.ts';

const xy = (p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : p);
function traverse(path, check) {
  path = path.map(xy);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      angle = Math.atan2(b.y - a.y, b.x - a.x);
    const n = Math.max(1, Math.ceil(Math.hypot(a.x - b.x, a.y - b.y) / 3));
    for (let j = 0; j <= n; j++) {
      const p = {
        x: a.x + ((b.x - a.x) * j) / n,
        y: a.y + ((b.y - a.y) * j) / n,
      };
      assert.ok(check(p, angle), JSON.stringify(p));
    }
  }
}
const car = (p, a) => paved(p) && fits({ ...p, a, v: 0 });
const onFoot = (p) => walkable(p, 7);
const boat = (p) => openWater(p, 20);

test('a skiff has a hull-wide channel to collect cargo and tie up on Old Spool Cay', () => {
  assert.equal(skiffDrops.length, 3);
  traverse(skiffRoute, boat);
  for (let i = 1; i < skiffDrops.length; i++)
    assert.ok(
      Math.hypot(
        skiffDrops[i].x - skiffDrops[i - 1].x,
        skiffDrops[i].y - skiffDrops[i - 1].y,
      ) > 180,
    );
  for (const [water, land, deck] of [
    [skiffStops.moor, skiffStops.land, skiffPiers.spool],
    [skiffStops.launch, skiffStops.home, skiffPiers.pelican],
  ]) {
    assert.ok(Math.hypot(water.x - land.x, water.y - land.y) < 50);
    assert.ok(
      inBox(land, deck, 7) && !openWater(land) && !walkable(land, 7, false),
    );
    assert.ok(!walkable(water, 7));
  }
  traverse([skiffStops.land, skiffStops.rescue, skiffStops.land], onFoot);
  assert.equal(placeName(skiffStops.land), skiffStops.moor.name);
  assert.equal(placeName(skiffStops.home), skiffStops.launch.name);
  traverse([[720, 984], skiffStops.launch], boat);
  traverse([skiffStops.home, [458, 775]], onFoot);
});

test('the rescue yard is on a detached cay; all four arcade stations connect to the pilot and pier', () => {
  assert.equal(placeName(skiffStops.rescue), 'Old Spool Cay');
  assert.ok(onIsland(skiffStops.rescue, rescueIsland, 12));
  assert.equal(rescueYard.positions.length, 4);
  for (const p of rescueYard.positions)
    assert.ok(
      walkable(p, 12) &&
        inBox(p, rescueYard.floor) &&
        onIsland(p, rescueIsland, 12),
    );
  traverse(
    [
      skiffStops.land,
      ...rescueYard.positions,
      skiffStops.rescue,
      skiffStops.land,
    ],
    onFoot,
  );
  for (const b of allDecks)
    assert.ok(
      b.x + b.w < rescueIsland.x ||
        b.x > rescueIsland.x + rescueIsland.w ||
        b.y + b.h < rescueIsland.y ||
        b.y > rescueIsland.y + rescueIsland.h,
    );
  traverse(
    [
      [1980, 1006],
      [2490, 1006],
    ],
    (p) => !walkable(p, 6),
  );
  assert.ok(!walkable(skiffStops.moor, 6) && boat(skiffStops.moor));
});

test('the Brinehook impound has four wide gates, three pull-offs and a separate van stand', () => {
  traverse([...northRoad, ...portCircuit], car);
  assert.deepEqual(portCircuit[0], portCircuit.at(-1));
  for (const [i, p] of portGates.entries()) {
    for (const off of [-15, 0, 15]) {
      assert.ok(
        car(
          { x: p.x + (i % 2 ? off : 0), y: p.y + (i % 2 ? 0 : off) },
          i % 2 ? Math.PI / 2 : 0,
        ),
      );
    }
  }
  for (const [a, b] of [
    [portGates[0], portBays.ticket],
    [portGates[1], portBays.ramp],
    [[4200, -425], portBays.pickup],
    [[4280, -425], serviceStops.van],
  ])
    traverse([a, b], car);
  assert.equal(placeName(portBays.pickup), 'Brinehook Port');
});

test('the inland route crosses marsh, cane flats and pine switchbacks and rejoins the city', () => {
  for (const x of [4845, 4851, 4889, 4895])
    traverse(
      [
        [x, -845],
        [x, -220],
      ],
      car,
    );
  traverse(
    [portCircuit[0], [4510, -220], ...levee, ...ridgeRoad, regionalStops.ridge],
    car,
  );
  traverse([[4870, -220], regionalStops.marsh], car);
  traverse([[4920, -1120], regionalStops.mill], car);
  traverse([...caneHighway, [6490, 700]], car);
  for (const [id, label] of [
    ['marsh', 'Cinder Marsh'],
    ['mill', 'Kettle Cane Flats'],
    ['ridge', 'Pineglass Ridge'],
  ])
    assert.equal(placeName(regionalStops[id]), label);
  for (const lagoon of backwaters) {
    const p = { x: lagoon.x + lagoon.w / 2, y: lagoon.y + lagoon.h / 2 };
    assert.ok(onIsland(p, lagoon, 20) && openWater(p, 10) && !walkable(p, 7));
  }
  for (const b of newDecks) {
    const p = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    assert.ok(paved(p) && !openWater(p, 20));
  }
});

test('Pearl Exchange to the barrier beach, quay van and city return are paved', () => {
  traverse(
    [
      [6170, 649],
      [6170, 700],
      [7840, 700],
      regionalStops.beach,
      serviceStops.locals,
      regionalStops.beach,
      [7910, 510],
      [7910, 947],
      [7020, 947],
      regionalStops.port,
      [7020, 947],
      [6980, 947],
      serviceStops.berthVan,
      [6980, 947],
      [6100, 947],
      [6100, 700],
      [6230, 700],
      serviceStops.buyer,
    ],
    car,
  );
  traverse([serviceStops.berthVan, serviceStops.kiosk], onFoot);
  for (const p of [
    serviceStops.van,
    serviceStops.berthVan,
    serviceStops.buyer,
    serviceStops.locals,
  ]) {
    assert.ok(
      walkable(p, 22, false) &&
        paved(p) &&
        !roads.some((b) => inBox(p, b, -16)),
      p.name,
    );
  }
});
