import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createStreet,
  inStreetView,
  stepStreet,
  trafficKinds,
  trafficOccupies,
} from '../src/street.ts';
import { streetRoutes } from '../src/world.ts';
import { trafficTexture, TrafficView } from '../src/trafficView.ts';

const pts = (...pairs) => pairs.map(([x, y]) => ({ x, y }));
const player = {
  person: { x: -500, y: -500 },
  driving: false,
  car: { x: -500, y: -520, a: 0 },
};
const routes = {
  lanes: [pts([0, 0], [500, 0], [500, 200], [0, 200])],
  walks: [pts([10, 28], [260, 28], [260, 150])],
};
const tick = (s, count, actor = player, busy) => {
  for (let i = 0; i < count; i++) stepStreet(s, 1 / 60, actor, busy);
};
const position = ({ x, y }) => ({ x, y });

test('residents, foot patrols and marked cars spawn deterministically on authored routes', () => {
  const s = createStreet(routes);
  assert.deepEqual(s, createStreet(routes));
  assert.deepEqual(
    new Set(s.vehicles.map((v) => v.kind)),
    new Set(['patrol', 'taxi']),
  );
  const ids = s.people.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(
    s.people.some((p) => p.role === 'officer' && p.temperament === 'fight'),
  );
  assert.ok(
    s.people.some((p) => p.role === 'civilian' && p.temperament === 'flee'),
  );
  assert.ok(
    s.people.some((p) => p.role === 'civilian' && p.temperament === 'fight'),
  );
  const before = [...s.people, ...s.vehicles].map(position);
  tick(s, 120);
  [...s.people, ...s.vehicles].forEach((actor, i) =>
    assert.notDeepEqual(position(actor), before[i]),
  );
  assert.deepEqual(
    s.people.map((p) => p.id),
    ids,
  );
});

test('regional circuits leave traffic gaps and mix silhouettes on the long routes', () => {
  const { vehicles } = createStreet(streetRoutes);
  const fleets = [...new Set(vehicles.map((car) => car.path))].map((path) =>
    vehicles.filter((car) => car.path === path),
  );
  assert.deepEqual(
    fleets.map((fleet) => fleet.length),
    [17, 11, 2, 1],
  );
  for (const fleet of fleets) {
    if (fleet.length >= trafficKinds.length)
      assert.deepEqual(
        new Set(fleet.map((car) => car.kind)),
        new Set(trafficKinds),
      );
    for (const [i, car] of fleet.entries()) {
      if (fleet.length === 1) continue;
      const next = fleet[(i + 1) % fleet.length];
      assert.notEqual(car.kind, next.kind);
      assert.ok(
        (next.along - car.along + car.path.length) % car.path.length >= 580,
      );
    }
  }
});

test('both ferry circuits clear a simultaneous arrival from outside the camera', () => {
  const s = createStreet({ ...streetRoutes, walks: [] });
  const isles = s.vehicles[0];
  const strand = s.vehicles.find((car) => car.path !== isles.path);
  s.vehicles = [isles, strand];
  const bend = isles.path.legs.find((leg) => leg.x > 4180 && leg.y === 919);
  const starts = [bend.start + 20, 20];
  for (const [i, car] of s.vehicles.entries()) {
    const along = starts[i];
    const leg = car.path.legs.findLast((leg) => leg.start <= along);
    Object.assign(car, {
      along,
      speed: car.cruise,
      facing: leg.a,
      x: leg.x + (along - leg.start) * leg.dx,
      y: leg.y + (along - leg.start) * leg.dy,
    });
  }
  tick(s, 360);
  for (const [i, car] of s.vehicles.entries())
    assert.ok(
      car.along - starts[i] > 250,
      car.id + ' stuck turning at the ferry',
    );
});

test('all driving models have unique textures with the full set of headings', () => {
  const registered = new Map();
  const ctx = new Proxy({}, { get: () => () => {} });
  const scene = {
    textures: {
      exists: (key) => registered.has(key),
      createCanvas(key) {
        const frames = [];
        registered.set(key, frames);
        return {
          context: ctx,
          refresh() {},
          add(frame) {
            frames.push(frame);
          },
        };
      },
    },
  };
  new TrafficView(scene);
  for (const kind of trafficKinds)
    assert.equal(new Set(registered.get(trafficTexture(kind))).size, 48);
  assert.equal(registered.size, trafficKinds.length);
});

test('pedestrians pause, turn around, and keep walking the same sidewalk', () => {
  const s = createStreet({ walks: [pts([20, 20], [60, 20])], lanes: [] });
  const p = s.people[0];
  const directions = new Set();
  for (let i = 0; i < 400; i++) {
    tick(s, 1);
    assert.ok(p.x >= 20 && p.x <= 60 && p.y === 20);
    directions.add(p.speed === 0 ? 'idle' : Math.round(Math.cos(p.facing)));
  }
  assert.deepEqual(directions, new Set([1, -1, 'idle']));
});

test('combat owns engaged actors; after release they retrace corners without snapping', () => {
  const s = createStreet(routes),
    p = s.people[0];
  const anchor = position(p);
  const engage = () => tick(s, 1, player, (id) => id === p.id);
  const first = { x: anchor.x, y: anchor.y + 50 };
  const second = { x: first.x + 24, y: first.y };
  Object.assign(p, first, { facing: 1.1, speed: 96 });
  engage();
  Object.assign(p, second);
  engage();
  assert.deepEqual(position(p), second);
  assert.equal(p.facing, 1.1);
  assert.equal(p.speed, 96);
  for (let i = 0; i < 300; i++) {
    const before = position(p);
    tick(s, 1);
    assert.ok(
      Math.hypot(p.x - before.x, p.y - before.y) <= p.cruise / 60 + 1e-6,
    );
    if (p.trail.length) assert.ok(p.y === first.y || p.x === anchor.x);
  }
  assert.equal(p.trail.length, 0);
  assert.ok(p.x > anchor.x && p.y === anchor.y);
});

test('a walker waits and turns back when the player blocks the sidewalk', () => {
  const s = createStreet({ walks: [pts([0, 0], [120, 0])], lanes: [] });
  const p = s.people[0],
    actor = { ...player, person: { x: p.x + 25, y: 0 } };
  let turned = false;
  for (let i = 0; i < 160; i++) {
    tick(s, 1, actor);
    assert.ok(actor.person.x - p.x >= 12);
    turned ||= p.speed > 0 && Math.cos(p.facing) < 0;
  }
  assert.ok(turned);
});

test('cars brake for a pedestrian and the parked player coupe, then pull away', () => {
  for (const obstruction of ['person', 'car']) {
    const s = createStreet(routes),
      car = s.vehicles[0];
    const x = car.x + 100;
    const actor = { ...player, [obstruction]: { x, y: 0, a: 0 } };
    tick(s, 300, actor);
    assert.ok(
      Math.abs(car.x - (x - (obstruction === 'person' ? 30 : 46))) < 0.01,
    );
    assert.equal(car.speed, 0);
    assert.equal(trafficOccupies(s, car, 5), true);
    assert.equal(trafficOccupies(s, { x: car.x, y: car.y + 18 }, 5), false);
    const stopped = car.x;
    tick(s, 90);
    assert.ok(car.x > stopped + 45);
  }
});

test('cars arriving together yield at a perpendicular crossing and both clear it', () => {
  const s = createStreet({
    walks: [],
    lanes: [
      pts([0, 0], [300, 0], [300, 80], [0, 80]),
      pts([150, -150], [150, 100], [400, 100], [400, -150]),
    ],
  });
  // Approach the crossing at the same speed from equal distances.
  const a = s.vehicles[0],
    b = s.vehicles.find((v) => v.path !== a.path);
  s.vehicles = [a, b];
  Object.assign(a, {
    along: 80,
    x: 80,
    y: 0,
    speed: 60,
    cruise: 60,
    facing: 0,
  });
  Object.assign(b, {
    along: 80,
    x: 150,
    y: -70,
    speed: 60,
    cruise: 60,
    facing: Math.PI / 2,
  });
  let didYield = false;
  for (let i = 0; i < 230; i++) {
    tick(s, 1);
    didYield ||= a.speed < 60 || b.speed < 60;
    assert.ok(Math.abs(a.x - b.x) >= 29 || Math.abs(a.y - b.y) >= 29);
  }
  assert.ok(didYield && a.x > 180 && b.y > 30);
});

test('merging lanes keep circulating through angled turns instead of locking noses', () => {
  const s = createStreet({
    walks: [],
    lanes: [
      pts(
        [0, 9],
        [9, 0],
        [295, 0],
        [304, 9],
        [304, 204],
        [295, 213],
        [9, 213],
        [0, 204],
      ),
      pts(
        [304, 421],
        [313, 430],
        [1036, 430],
        [1045, 421],
        [1045, -17],
        [1036, -26],
        [313, -26],
        [304, -17],
      ),
    ],
  });
  const waits = s.vehicles.map(() => 0);
  for (let i = 0; i < 7200; i++) {
    tick(s, 1);
    s.vehicles.forEach((car, j) => {
      waits[j] = car.speed < 2 ? waits[j] + 1 : 0;
      assert.ok(
        waits[j] < 600,
        'driver waited longer than ten seconds at an empty junction',
      );
    });
  }
});
test('a junction permit goes to the front car even if the rear car queued first', () => {
  const s = createStreet(routes);
  const [back, front] = s.vehicles;
  s.people = [];
  s.vehicles = [back, front];
  for (const [car, x] of [
    [back, 201],
    [front, 236],
  ])
    Object.assign(car, { along: x, x, y: 0, facing: 0, speed: 0, cruise: 65 });
  s.crossings = [{ x: 300, y: 0, queue: [back, front] }];
  tick(s, 360);
  assert.ok(back.x > 350 && front.x > 390, 'both cars must clear the crossing');
});

test('permit holders on separate lanes can clear neighboring junctions', () => {
  const s = createStreet({
    walks: [],
    lanes: [
      pts([-200, 0], [300, 0], [300, -200], [-200, -200]),
      pts([300, 26], [-200, 26], [-200, 226], [300, 226]),
    ],
  });
  const east = s.vehicles[0],
    west = s.vehicles.find((v) => v.path !== east.path);
  s.vehicles = [east, west];
  Object.assign(east, { along: 200, x: 0, y: 0, facing: 0 });
  Object.assign(west, { along: 200, x: 100, y: 26, facing: Math.PI });
  s.crossings = [
    { x: 0, y: 13, queue: [east], holder: east },
    { x: 100, y: 13, queue: [west], holder: west },
  ];
  tick(s, 300);
  assert.ok(east.x > 110 && west.x < -10);
});

test('turning cars yield when a stopped vehicle overhangs the bend', () => {
  const s = createStreet({
    walks: [],
    lanes: [
      pts([0, 0], [100, 0], [100, 140], [0, 140]),
      pts([124, 20], [300, 20], [300, 140], [124, 140]),
    ],
  });
  const a = s.vehicles[0],
    b = s.vehicles.find((v) => v.path !== a.path);
  s.vehicles = [a, b];
  Object.assign(a, { x: 60, y: 0, facing: 0, along: 60 });
  Object.assign(b, { x: 124, y: 20, facing: 0, along: 0 });
  const actor = { ...player, person: { x: 154, y: 20 } };
  for (let i = 0; i < 180; i++) {
    tick(s, 1, actor);
    assert.equal(b.speed, 0);
    assert.ok(
      a.y < 20,
      'turning car drove through the stationary rear quarter',
    );
  }
  tick(s, 180);
  assert.ok(a.y > 75, 'turn resumes once the tail clears the lane');
});

test('cross traffic leaves the moving player room to enter a turn', () => {
  for (const x of [20, 40, 45, 55, 65]) {
    const s = createStreet({
      walks: [],
      lanes: [pts([300, 0], [-300, 0], [-300, -180], [300, -180])],
    });
    const car = s.vehicles[0];
    s.vehicles = [car];
    Object.assign(car, { x, y: 0, along: 300 - x, facing: Math.PI, speed: 65 });
    const actor = {
      ...player,
      driving: true,
      car: { x: 0, y: 100, a: -Math.PI / 2, v: 120 },
    };
    for (let frame = 0; frame < 160 && actor.car.y > 20; frame++) {
      const y = actor.car.y - 2;
      if ([-11, 0, 11].every((d) => !trafficOccupies(s, { x: 0, y: y + d }, 7)))
        actor.car.y = y;
      tick(s, 1, actor);
    }
    assert.equal(actor.car.y, 20, 'player should reach their eastbound turn');
    // The player has stopped short of cross traffic; its lane must reopen.
    actor.car.v = 0;
    actor.car.a = 0;
    tick(s, 120, actor);
    assert.ok(car.x < -30, 'a parked driver must not keep the exit reserved');
  }
});

test('distant traffic keeps circulating towards the camera without creating sprites', () => {
  const s = createStreet(routes),
    car = s.vehicles[0],
    was = position(car);
  const viewport = { x: -400, y: -400, width: 60, height: 60 };
  assert.equal(inStreetView(car, viewport), false);
  for (let i = 0; i < 120; i++)
    stepStreet(s, 1 / 60, player, undefined, viewport);
  assert.notDeepEqual(position(car), was);
});

test('renderer pools only visible cars and hides sprites on camera changes', () => {
  const s = createStreet(routes),
    sprites = [];
  const scene = {
    textures: { exists: () => true },
    add: {
      image: (_x, _y, key) => {
        const sprite = {
          texture: { key },
          setTexture(key) {
            this.texture.key = key;
            return this;
          },
          setFrame() {
            return this;
          },
          setPosition() {
            return this;
          },
          setDepth() {
            return this;
          },
          setVisible(visible) {
            this.visible = visible;
            return this;
          },
          destroy() {
            this.destroyed = true;
          },
        };
        sprites.push(sprite);
        return sprite;
      },
    },
  };
  const pool = new TrafficView(scene);
  const first = { ...position(s.vehicles[0]), width: 10, height: 10 };
  pool.draw(s, first);
  assert.equal(sprites.length, 1);
  pool.draw(s, { ...first, x: -400, y: -400 });
  assert.equal(sprites[0].visible, false);
  pool.draw(s, { ...first, ...position(s.vehicles[1]) });
  assert.equal(sprites.length, 1);
  assert.ok(sprites[0].visible);
  assert.equal(sprites[0].texture.key, 'traffic:taxi');
  pool.destroy();
  assert.ok(sprites[0].destroyed);
});
