import type { Point } from './world.ts';

export type StreetRoutes = {
  lanes: readonly (readonly Point[])[];
  walks: readonly (readonly Point[])[];
};
type Leg = Point & { dx: number; dy: number; start: number; a: number };
type Path = { legs: Leg[]; length: number };
type Walker = Point & {
  id: string;
  facing: number;
  speed: number;
  cruise: number;
  path: Path;
  along: number;
};
export type StreetPerson = Walker & {
  role: 'civilian' | 'officer';
  temperament: 'flee' | 'fight';
  dir: number;
  wait: number;
  blockedFor: number;
  trail: Point[];
  busy: boolean;
};
export type TrafficKind = 'wagon' | 'taxi' | 'patrol';
export type StreetVehicle = Walker & { kind: TrafficKind };
export type Street = { people: StreetPerson[]; vehicles: StreetVehicle[] };
type Player = { person: Point; car: Point & { a: number }; driving: boolean };
export type Viewport = Point & { width: number; height: number };
export function inStreetView(p: Point, view: Viewport, pad = 40) {
  return (
    p.x >= view.x - pad &&
    p.x <= view.x + view.width + pad &&
    p.y >= view.y - pad &&
    p.y <= view.y + view.height + pad
  );
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function compile(points: readonly Point[], closed: boolean): Path {
  let length = 0;
  const legs: Leg[] = [];
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) {
    const from = points[i],
      to = points[(i + 1) % points.length];
    const len = distance(from, to);
    if (!len) continue;
    const dx = (to.x - from.x) / len,
      dy = (to.y - from.y) / len;
    legs.push({ ...from, dx, dy, a: Math.atan2(dy, dx), start: length });
    length += len;
  }
  return { legs, length };
}

function place(actor: Walker) {
  const { legs } = actor.path;
  let i = legs.length - 1;
  while (actor.along < legs[i].start) i--;
  const leg = legs[i],
    d = actor.along - leg.start;
  actor.x = leg.x + leg.dx * d;
  actor.y = leg.y + leg.dy * d;
  return leg.a;
}

export function createStreet(routes: StreetRoutes): Street {
  const people: StreetPerson[] = [],
    vehicles: StreetVehicle[] = [];
  routes.walks.forEach((points, row) => {
    const path = compile(points, false);
    if (!path.length) return;
    const count = Math.max(1, Math.ceil(path.length / 160));
    for (let n = 0; n < count; n++) {
      const officer = (row + n) % 5 === 1;
      const dir = (row + n) % 2 ? -1 : 1;
      const p: StreetPerson = {
        id: `walk-${row}-${n}`,
        role: officer ? 'officer' : 'civilian',
        temperament: officer || (row + n) % 3 === 2 ? 'fight' : 'flee',
        path,
        along: (path.length * (n + 0.31)) / count,
        dir,
        x: 0,
        y: 0,
        facing: 0,
        wait: 0,
        blockedFor: 0,
        speed: 0,
        cruise: officer ? 28 : 22 + ((row * 3 + n * 7) % 17),
        trail: [],
        busy: false,
      };
      p.facing = place(p) + (dir < 0 ? Math.PI : 0);
      people.push(p);
    }
  });
  routes.lanes.forEach((points, row) => {
    const path = compile(points, true);
    if (!path.length) return;
    const count = Math.max(1, Math.floor(path.length / 290));
    for (let n = 0; n < count; n++) {
      const kind =
        (row + n) % 5 === 0 ? 'patrol' : (row + n) % 3 === 1 ? 'taxi' : 'wagon';
      const car: StreetVehicle = {
        id: `lane-${row}-${n}`,
        kind,
        path,
        along: (path.length * (n + 0.31 + (row % 3) * 0.14)) / count,
        cruise: 65 + (row % 4) * 7,
        x: 0,
        y: 0,
        facing: 0,
        speed: 0,
      };
      car.facing = place(car);
      vehicles.push(car);
    }
  });
  return { people, vehicles };
}

// Record the route actually taken in combat; walking it in reverse also
// works around corners, railings and water without a navmesh or a teleport.
function remember(p: StreetPerson) {
  const trail = p.trail;
  const last = trail[trail.length - 1];
  if (last && last.x === p.x && last.y === p.y) return;
  const prev = trail[trail.length - 2];
  if (prev) {
    const ax = last.x - prev.x,
      ay = last.y - prev.y;
    const bx = p.x - last.x,
      by = p.y - last.y;
    if (ax * bx + ay * by > 0 && Math.abs(ax * by - ay * bx) < 0.00001) {
      last.x = p.x;
      last.y = p.y;
      return;
    }
  }
  trail.push({ x: p.x, y: p.y });
}

function vehicleDistance(x: number, y: number, car: Point, facing: number) {
  const dx = x - car.x,
    dy = y - car.y;
  const cs = Math.cos(facing),
    sn = Math.sin(facing);
  const end = Math.max(0, Math.abs(dx * cs + dy * sn) - 15);
  const side = dy * cs - dx * sn;
  return end * end + side * side;
}

function stepBlocked(
  p: StreetPerson,
  x: number,
  y: number,
  player: Player,
  street: Street,
) {
  if (!player.driving) {
    const d = distance(p, player.person);
    if (d < 12 && d < Math.hypot(x - player.person.x, y - player.person.y))
      return true;
  }
  function hits(car: Point, a: number) {
    if (Math.abs(p.x - car.x) > 30 || Math.abs(p.y - car.y) > 30) return false;
    const d = vehicleDistance(p.x, p.y, car, a);
    return d < 14 ** 2 && d < vehicleDistance(x, y, car, a);
  }
  return (
    hits(player.car, player.car.a) ||
    street.vehicles.some((car) => hits(car, car.facing))
  );
}

function walk(
  p: StreetPerson,
  dt: number,
  busy: boolean,
  player: Player,
  nearby?: Street,
) {
  if (busy) {
    if (!p.busy && !p.trail.length) {
      const anchor = { ...p };
      place(anchor);
      p.trail.push({ x: anchor.x, y: anchor.y });
    }
    p.busy = true;
    remember(p);
    return;
  }
  p.busy = false;
  if (p.trail.length) {
    let room = p.cruise * dt;
    while (p.trail.length && room > 0) {
      const end = p.trail[p.trail.length - 1];
      const d = distance(p, end),
        step = Math.min(room, d);
      if (d > 0) {
        p.facing = Math.atan2(end.y - p.y, end.x - p.x);
        p.x += ((end.x - p.x) * step) / d;
        p.y += ((end.y - p.y) * step) / d;
        room -= step;
      }
      if (step === d) p.trail.pop();
    }
    p.speed = (p.cruise * dt - room) / dt;
    return;
  }
  if (p.wait > 0) {
    p.wait -= dt;
    p.speed = 0;
    return;
  }
  const before = p.along,
    x = p.x,
    y = p.y;
  p.along = Math.max(
    0,
    Math.min(p.path.length, before + p.dir * p.cruise * dt),
  );
  p.facing = place(p) + (p.dir < 0 ? Math.PI : 0);
  if (nearby && stepBlocked(p, x, y, player, nearby)) {
    p.along = before;
    p.x = x;
    p.y = y;
    p.speed = 0;
    p.blockedFor += dt;
    if (p.blockedFor > 1.2) {
      p.dir *= -1;
      p.blockedFor = 0;
    }
    return;
  }
  p.blockedFor = 0;
  p.speed = Math.abs(p.along - before) / dt;
  if (p.along === 0 || p.along === p.path.length) {
    p.dir *= -1;
    p.wait = p.role === 'officer' ? 1.6 : 0.7;
  }
}

function freeRoad(car: StreetVehicle, player: Player, street: Street) {
  const dx = Math.cos(car.facing),
    dy = Math.sin(car.facing);
  let room = Infinity;
  function yieldTo(p: Point, angle?: number) {
    const x = p.x - car.x,
      y = p.y - car.y;
    const ahead = x * dx + y * dy;
    if (ahead <= 0 || ahead > 100) return;
    const sideways = Math.abs(y * dx - x * dy);
    const yaw = angle === undefined ? 0 : angle - car.facing;
    const long = Math.abs(Math.cos(yaw)),
      cross = Math.abs(Math.sin(yaw));
    const width = angle === undefined ? 5 : 8 * long + 21 * cross;
    if (sideways > 9 + width) return;
    const length = angle === undefined ? 5 : 21 * long + 8 * cross;
    room = Math.min(room, Math.max(0, ahead - 25 - length));
  }
  yieldTo(player.car, player.car.a);
  if (!player.driving) yieldTo(player.person);
  for (const other of street.vehicles) {
    if (other === car) continue;
    const x = other.x - car.x,
      y = other.y - car.y;
    if (Math.abs(x) > 120 || Math.abs(y) > 120) continue;
    yieldTo(other, other.facing);
    // Give the earlier arrival room to clear a crossing. A stable ID
    // breaks a tie before both drivers reach each other's stopping boxes.
    const u = Math.cos(other.facing),
      v = Math.sin(other.facing);
    const det = dx * v - dy * u;
    if (Math.abs(det) < 0.7) continue;
    const ourDist = (x * v - y * u) / det,
      theirDist = (x * dy - y * dx) / det;
    if (ourDist < 0 || theirDist < 0 || theirDist > 80) continue;
    const timeGap = ourDist / car.cruise - theirDist / other.cruise;
    if (timeGap > 0.08 || (Math.abs(timeGap) <= 0.08 && other.id < car.id))
      room = Math.min(room, Math.max(0, ourDist - 38));
  }
  for (const person of street.people) yieldTo(person);
  return room;
}

// For player movement: test on-foot clearance, or the same front/middle/
// rear circles used by the player's vehicle fit check.
export function trafficOccupies(street: Street, p: Point, radius: number) {
  return street.vehicles.some((car) => {
    const x = p.x - car.x,
      y = p.y - car.y;
    if (Math.abs(x) > 24 + radius || Math.abs(y) > 24 + radius) return false;
    return vehicleDistance(p.x, p.y, car, car.facing) < (8 + radius) ** 2;
  });
}

const neverBusy = () => false;
export function stepStreet(
  street: Street,
  dt: number,
  player: Player,
  isBusy: (id: string) => boolean = neverBusy,
  view?: Viewport,
) {
  if (!(dt > 0)) return;
  for (const person of street.people) {
    const near = !view || inStreetView(person, view, 180);
    walk(person, dt, isBusy(person.id), player, near ? street : undefined);
  }
  for (const car of street.vehicles) {
    // Keep distant traffic circulating into view, but only sense nearby
    // actors inside the camera's padded simulation area.
    const room =
      !view || inStreetView(car, view, 180)
        ? freeRoad(car, player, street)
        : Infinity;
    const target = Math.min(car.cruise, Math.sqrt(220 * room));
    const speed =
      target < car.speed ? target : Math.min(target, car.speed + 48 * dt);
    const move = Math.min(speed * dt, room);
    car.speed = move / dt;
    if (!move) continue;
    car.along = (car.along + move) % car.path.length;
    const heading = place(car);
    const diff = Math.atan2(
      Math.sin(heading - car.facing),
      Math.cos(heading - car.facing),
    );
    car.facing += Math.sign(diff) * Math.min(Math.abs(diff), move * 0.14);
  }
}
