import { walkable, type Point } from './world.ts';
import type { CombatPerson } from './combat.ts';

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
export const trafficKinds = [
  'patrol',
  'taxi',
  'pickup',
  'wagon',
  'van',
  'roadster',
] as const;
export type TrafficKind = (typeof trafficKinds)[number];
type Pose = Point & { facing: number };
export const escapeSeconds = 5;
export type Condition = { damage?: number; explodesAt?: number };
export const burning = (c: Condition) => c.explodesAt !== undefined;
export const wrecked = (c: Condition) => (c.damage ?? 0) >= 100 && !burning(c);
export type StreetVehicle = Walker &
  Condition & {
    kind: TrafficKind;
    lane: Pose[];
    room: number;
    junction?: number;
    hasPermit: boolean;
  };
type Crossing = Point & { queue: StreetVehicle[]; holder?: StreetVehicle };
export const burnSeconds = 6;
export type Wreck = Point & {
  kind: TrafficKind | 'coupe';
  a: number;
  life: number;
};
export type Street = {
  wrecks: Wreck[];
  people: (StreetPerson | CombatPerson)[];
  vehicles: StreetVehicle[];
  crossings: Crossing[];
};
export function removeTraffic(street: Street, car: StreetVehicle) {
  street.vehicles.splice(street.vehicles.indexOf(car), 1);
  for (const mark of street.crossings) {
    mark.queue = mark.queue.filter((queued) => queued !== car);
    if (mark.holder === car) mark.holder = undefined;
  }
}
type Player = {
  person: Point;
  car: Point & Condition & { a: number; v?: number };
  cars?: readonly (Point & Condition & { a: number })[];
  driving: boolean;
};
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

function sample(path: Path, along: number, out: Point) {
  const { legs } = path;
  let i = legs.length - 1;
  while (along < legs[i].start) i--;
  const leg = legs[i],
    d = along - leg.start;
  out.x = leg.x + leg.dx * d;
  out.y = leg.y + leg.dy * d;
  return leg.a;
}
const place = (actor: Walker) => sample(actor.path, actor.along, actor);

function crossings(paths: Path[]) {
  const marks: Crossing[] = [];
  const segments = paths.flatMap((path) =>
    path.legs.map((leg, i) => ({
      leg,
      path,
      i,
      length: (path.legs[i + 1]?.start ?? path.length) - leg.start,
    })),
  );
  for (let i = 0; i < segments.length; i++)
    for (let j = 0; j < i; j++) {
      const a = segments[i],
        b = segments[j];
      if (
        a.path !== b.path ||
        a.i - b.i <= 1 ||
        a.i - b.i === a.path.legs.length - 1
      )
        continue;
      const det = a.leg.dx * b.leg.dy - a.leg.dy * b.leg.dx;
      if (Math.abs(det) < 0.01) continue;
      const x = b.leg.x - a.leg.x,
        y = b.leg.y - a.leg.y;
      const da = (x * b.leg.dy - y * b.leg.dx) / det,
        db = (x * a.leg.dy - y * a.leg.dx) / det;
      if (da < 0 || db < 0 || da > a.length || db > b.length) continue;
      const p = { x: a.leg.x + da * a.leg.dx, y: a.leg.y + da * a.leg.dy };
      if (!marks.some((m) => distance(p, m) < 45))
        marks.push({ ...p, queue: [] });
    }
  return marks;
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
    const samples = Math.ceil(path.length / 10);
    const lane = Array.from({ length: samples }, (_, i) => {
      const p = { x: 0, y: 0, facing: 0 };
      p.facing = sample(path, (i * path.length) / samples, p);
      return p;
    });
    const count = Math.max(1, Math.floor(path.length / 580));
    for (let n = 0; n < count; n++) {
      const kind = trafficKinds[(row + n) % trafficKinds.length];
      const car: StreetVehicle = {
        id: `lane-${row}-${n}`,
        kind,
        path,
        lane,
        room: Infinity,
        hasPermit: false,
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
  return {
    wrecks: [],
    people,
    vehicles,
    crossings: crossings([...new Set(vehicles.map((v) => v.path))]),
  };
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
  function hits(car: Point & Condition, a: number) {
    if (wrecked(car)) return false;
    if (Math.abs(p.x - car.x) > 30 || Math.abs(p.y - car.y) > 30) return false;
    const d = vehicleDistance(p.x, p.y, car, a);
    return d < 14 ** 2 && d < vehicleDistance(x, y, car, a);
  }
  return (
    hits(player.car, player.car.a) ||
    player.cars?.some((car) => car !== player.car && hits(car, car.a)) ||
    street.wrecks.some((w) => hits(w, w.a)) ||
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

function turn(angle: number, heading: number, move: number) {
  const diff = Math.atan2(Math.sin(heading - angle), Math.cos(heading - angle));
  return angle + Math.sign(diff) * Math.min(Math.abs(diff), move * 0.14);
}

// A displaced driver has no sidewalk route to resume when their reaction ends.
function yieldToLane(
  p: CombatPerson,
  street: Street,
  player: Player,
  dt: number,
) {
  p.speed = 0;
  for (const car of street.vehicles) {
    const x = p.x - car.x,
      y = p.y - car.y;
    if (Math.abs(x) > 104 || Math.abs(y) > 104) continue;
    const dx = Math.cos(car.facing),
      dy = Math.sin(car.facing);
    const ahead = x * dx + y * dy,
      side = y * dx - x * dy;
    if (ahead <= 0 || ahead > 100 || Math.abs(side) > 15) continue;
    const preferred = side < 0 ? -1 : 1;
    for (const sign of [preferred, -preferred]) {
      const room = 17 - sign * side;
      const at = (d: number) => ({
        x: p.x - dy * sign * d,
        y: p.y + dx * sign * d,
      });
      const clear = (q: Point) =>
        walkable(q, 5) &&
        !trafficOccupies(street, q, 5) &&
        (player.driving || distance(player.person, q) >= 10) &&
        !(player.cars ?? [player.car]).some((v) =>
          vehicleOccupies(v, v.a, q, 5),
        );
      // Check the whole short sidestep before choosing a side at bridge rails.
      if (!clear(at(room))) continue;
      const d = Math.min(room, 44 * dt);
      if (!clear(at(d))) continue;
      let blocked = false;
      for (let probe = d + 4; probe < room; probe += 4)
        if (!clear(at(probe))) {
          blocked = true;
          break;
        }
      if (blocked) continue;
      Object.assign(p, at(d), {
        facing: car.facing + (sign * Math.PI) / 2,
        speed: d / dt,
      });
      return;
    }
  }
}

// Use the same three circles as the player's fit check. Reserve the
// driver's exit ahead of the hood, but let crossing traffic already
// inside that space continue out instead of stopping beside the hood.
function playerRoom(car: StreetVehicle, p: Player['car'], driving: boolean) {
  if (Math.abs(car.x - p.x) > 160 || Math.abs(car.y - p.y) > 160)
    return Infinity;
  const cs = Math.cos(p.a),
    sn = Math.sin(p.a);
  const at = (pose: Pose, d: number) =>
    vehicleDistance(p.x + cs * d, p.y + sn * d, pose, pose.facing);
  const footprint = (pose: Pose) =>
    Math.min(at(pose, -11), at(pose, 0), at(pose, 11));
  function blocksExit(pose: Pose) {
    for (let d = 25; d <= 100; d += 15) if (at(pose, d) < 16 ** 2) return true;
    return false;
  }
  let gap = footprint(car);
  const across = Math.abs((car.x - p.x) * sn - (car.y - p.y) * cs);
  const reserve =
    driving &&
    (p.v ?? 0) > 0 &&
    across > 16 + 15 * Math.abs(Math.sin(p.a - car.facing)) &&
    gap > 16 ** 2;
  const pose = { x: car.x, y: car.y, facing: car.facing };
  const stride = 4;
  for (let d = stride; d <= 96; d += stride) {
    const heading = sample(car.path, (car.along + d) % car.path.length, pose);
    pose.facing = turn(pose.facing, heading, stride);
    const next = footprint(pose);
    if ((next < 15.5 ** 2 && next < gap) || (reserve && blocksExit(pose)))
      return d - stride;
    gap = next;
  }
  return Infinity;
}

function freeRoad(car: StreetVehicle, player: Player, street: Street) {
  const dx = Math.cos(car.facing),
    dy = Math.sin(car.facing);
  let room = wrecked(player.car)
    ? Infinity
    : playerRoom(car, player.car, player.driving);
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
  if (!player.driving && !wrecked(player.car))
    yieldTo(player.car, player.car.a);
  for (const parked of player.cars ?? []) {
    if (parked === player.car || wrecked(parked)) continue;
    yieldTo(parked, parked.a);
    room = Math.min(room, playerRoom(car, parked, false));
  }
  for (const w of street.wrecks) {
    yieldTo(w, w.a);
    room = Math.min(room, playerRoom(car, w, false));
  }
  if (!player.driving) yieldTo(player.person);
  for (const person of street.people) yieldTo(person);
  return room;
}

// Look along both authored lanes rather than rays from the cars' noses:
// even opposite lanes can point at each other halfway through a bend.
function reserveCrossing(a: StreetVehicle, b: StreetVehicle) {
  if (Math.abs(a.x - b.x) > 180 || Math.abs(a.y - b.y) > 180) return;
  // A follower on the same route always yields to the car in front,
  // even when they came into view already touching.
  if (a.path === b.path) {
    const loop = a.path.length;
    const forward = (b.along - a.along + loop) % loop;
    const gap = Math.min(forward, loop - forward);
    if (gap < 100) {
      const follower = forward < loop / 2 ? a : b;
      follower.room = Math.min(follower.room, Math.max(0, gap - 46));
      return;
    }
  }
  if (
    a.junction !== undefined &&
    a.junction === b.junction &&
    (a.hasPermit || b.hasPermit)
  ) {
    // Outside cars already wait at the junction line. Only keep the
    // following distance if they share a lane with the permit holder.
    const dot = Math.cos(a.facing - b.facing);
    const side = Math.abs(
      (b.y - a.y) * Math.cos(a.facing) - (b.x - a.x) * Math.sin(a.facing),
    );
    if (dot < 0.85 || side > 15) return;
  }
  const as = a.path.length / a.lane.length,
    bs = b.path.length / b.lane.length;
  const ai = Math.floor(a.along / as) - 2,
    bi = Math.floor(b.along / bs) - 2;
  let best = Infinity,
    da = 0,
    db = 0;
  for (let i = ai; i <= ai + 11; i++) {
    const p = a.lane[(i + a.lane.length * 2) % a.lane.length];
    const sa = i * as - a.along;
    for (let j = bi; j <= bi + 11; j++) {
      const q = b.lane[(j + b.lane.length * 2) % b.lane.length];
      const dx = p.x - q.x,
        dy = p.y - q.y;
      if (dx * dx + dy * dy > 17 ** 2) continue;
      const sb = j * bs - b.along,
        score = Math.max(sa, sb);
      if (score < 0 || score >= best) continue;
      best = score;
      da = sa;
      db = sb;
    }
  }
  if (!Number.isFinite(best)) return;
  const gap = da / a.cruise - db / b.cruise;
  // A driver already occupying the other's swept path clears first.
  const ab = distanceToBody(a, b),
    ba = distanceToBody(b, a);
  const aWaits =
    ab < ba - 8
      ? true
      : ba < ab - 8
        ? false
        : Math.abs(gap) < 0.13
          ? a.id > b.id
          : gap > 0;
  const waiting = aWaits ? a : b;
  const stop = safeStop(waiting, aWaits ? b : a, (aWaits ? da : db) - 25);
  waiting.room = Math.min(waiting.room, Math.max(0, stop));
}

function distanceToBody(from: StreetVehicle, to: StreetVehicle) {
  const ds = from.path.length / from.lane.length,
    start = Math.ceil(from.along / ds);
  for (let k = start; k < start + 6; k++) {
    const p = from.lane[k % from.lane.length];
    if (nearBody(p, to) && bodyGap(p.x, p.y, p.facing, to) < 2)
      return k * ds - from.along;
  }
  return Infinity;
}

function safeStop(waiting: StreetVehicle, lead: StreetVehicle, stop: number) {
  const ws = waiting.path.length / waiting.lane.length,
    ls = lead.path.length / lead.lane.length;
  const wi = Math.ceil(waiting.along / ws),
    li = Math.floor(lead.along / ls);
  for (let k = wi; k < wi + 12 && k * ws - waiting.along < stop + ws; k++) {
    const w = waiting.lane[k % waiting.lane.length];
    for (let h = li; h < li + 13; h++) {
      const l = h === li ? lead : lead.lane[h % lead.lane.length];
      if (nearBody(w, l) && bodyGap(w.x, w.y, w.facing, l) <= 0)
        return Math.min(stop, k * ws - waiting.along - ws);
    }
  }
  return stop;
}

// At a self-intersection the same loop arrives from two approaches. Use
// a single queue so traffic from a third lane can't create a wait cycle.
function runCrossing(
  mark: Crossing,
  indexOfMark: number,
  cars: StreetVehicle[],
) {
  const size = 56;
  const approaches: { car: StreetVehicle; room: number }[] = [];
  for (const car of cars) {
    if (car.hasPermit && car.junction !== indexOfMark) continue;
    const d = distance(mark, car);
    if (d > size + 65) continue;
    const step = car.path.length / car.lane.length,
      index = Math.ceil(car.along / step);
    let room = Infinity;
    if (d <= size) room = 0;
    else
      for (let i = index; i < index + 7; i++) {
        if (distance(mark, car.lane[i % car.lane.length]) <= size) {
          room = Math.max(0, i * step - car.along - step);
          break;
        }
      }
    if (!Number.isFinite(room)) continue;
    car.junction = indexOfMark;
    approaches.push({ car, room });
  }
  mark.queue = mark.queue.filter((c) => approaches.some((a) => a.car === c));
  for (const { car } of approaches.sort((a, b) => a.room - b.room))
    if (!mark.queue.includes(car)) mark.queue.push(car);
  // FIFO across approaches, but never give a follower permission to pass
  // through the car ahead of it on the same stretch of lane.
  const first = mark.queue.find(
    (waiting) =>
      !mark.queue.some((other) => {
        if (other === waiting || Math.cos(other.facing - waiting.facing) < 0.85)
          return false;
        const dx = other.x - waiting.x,
          dy = other.y - waiting.y;
        const cos = Math.cos(waiting.facing),
          sin = Math.sin(waiting.facing);
        const ahead = dx * cos + dy * sin;
        return ahead > 0 && ahead < 100 && Math.abs(dy * cos - dx * sin) < 15;
      }),
  );
  if (
    mark.holder &&
    mark.holder !== first &&
    mark.holder.junction === indexOfMark
  )
    mark.holder.hasPermit = false;
  mark.holder = first;
  if (first) first.hasPermit = true;
  for (const { car, room } of approaches)
    if (car !== first && distance(car, mark) > size)
      car.room = Math.min(car.room, room);
}

// For player movement: test on-foot clearance, or the same front/middle/
// rear circles used by the player's vehicle fit check.
export function vehicleOccupies(
  car: Point & Condition,
  angle: number,
  p: Point,
  radius: number,
) {
  if (wrecked(car)) return false;
  const x = p.x - car.x,
    y = p.y - car.y;
  if (Math.abs(x) > 24 + radius || Math.abs(y) > 24 + radius) return false;
  return vehicleDistance(p.x, p.y, car, angle) < (8 + radius) ** 2;
}
export function trafficOccupies(
  street: Street,
  p: Point,
  radius: number,
  except?: StreetVehicle,
) {
  return (
    street.vehicles.some(
      (car) => car !== except && vehicleOccupies(car, car.facing, p, radius),
    ) || street.wrecks.some((w) => vehicleOccupies(w, w.a, p, radius))
  );
}

const neverBusy = () => false;
// Signed clearance between the two oriented car bodies. Sampled lane
// reservations can't see a stopped vehicle's overhang on a sharp turn.
const nearBody = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) <= 47 && Math.abs(a.y - b.y) <= 47;
function bodyGap(x: number, y: number, angle: number, b: Pose) {
  const dx = x - b.x,
    dy = y - b.y;
  const cs = Math.cos(angle),
    sn = Math.sin(angle),
    u = Math.cos(b.facing),
    v = Math.sin(b.facing);
  const parallel = Math.abs(cs * u + sn * v),
    cross = Math.abs(cs * v - sn * u);
  return Math.max(
    Math.abs(dx * cs + dy * sn) - 21 - 21 * parallel - 8 * cross,
    Math.abs(dy * cs - dx * sn) - 8 - 8 * parallel - 21 * cross,
    Math.abs(dx * u + dy * v) - 21 - 21 * parallel - 8 * cross,
    Math.abs(dy * u - dx * v) - 8 - 8 * parallel - 21 * cross,
  );
}
export function stepStreet(
  street: Street,
  dt: number,
  player: Player,
  isBusy: (id: string) => boolean = neverBusy,
  view?: Viewport,
) {
  if (!(dt > 0)) return;
  for (let i = street.wrecks.length - 1; i >= 0; i--) {
    if ((street.wrecks[i].life -= dt) <= 0) street.wrecks.splice(i, 1);
  }
  for (let n = street.people.length - 1; n >= 0; n--) {
    const person = street.people[n];
    const near = !view || inStreetView(person, view, 180);
    if (!('path' in person)) {
      if (!isBusy(person.id)) {
        if (!near) street.people.splice(n, 1);
        else yieldToLane(person, street, player, dt);
      }
      continue;
    }
    walk(person, dt, isBusy(person.id), player, near ? street : undefined);
  }
  for (const car of street.vehicles) {
    car.room = Infinity;
    car.junction = undefined;
    car.hasPermit = false;
  }
  // Carry a permit across ticks so another nearby queue cannot strand
  // its holder halfway through the junction it is already clearing.
  street.crossings.forEach((mark, i) => {
    const holder = mark.holder;
    if (holder && (!view || inStreetView(mark, view, 220))) {
      holder.hasPermit = true;
      holder.junction = i;
    }
  });
  street.crossings.forEach((mark, i) => {
    if (!view || inStreetView(mark, view, 220))
      runCrossing(mark, i, street.vehicles);
  });
  for (let i = 0; i < street.vehicles.length; i++) {
    const car = street.vehicles[i];
    if (view && !inStreetView(car, view, 180)) continue;
    car.room = Math.min(car.room, freeRoad(car, player, street));
    for (let j = 0; j < street.vehicles.length; j++) {
      if (
        j === i ||
        (j < i && (!view || inStreetView(street.vehicles[j], view, 180)))
      )
        continue;
      reserveCrossing(car, street.vehicles[j]);
    }
  }
  for (const car of street.vehicles) {
    const room = car.room;
    const target = Math.min(car.cruise, Math.sqrt(220 * room));
    const speed =
      target < car.speed ? target : Math.min(target, car.speed + 48 * dt);
    const move = Math.min(speed * dt, room);
    car.speed = move / dt;
    if (!move) continue;
    const { x, y, facing, along } = car;
    car.along = (car.along + move) % car.path.length;
    const heading = place(car);
    car.facing = turn(car.facing, heading, move);
    if (!view || inStreetView(car, view, 180)) {
      for (const other of street.vehicles) {
        if (other === car || other.room > 0.01 || !nearBody(car, other))
          continue;
        const gap = bodyGap(car.x, car.y, car.facing, other);
        if (gap < 0 && gap < bodyGap(x, y, facing, other) - 1e-6) {
          Object.assign(car, { x, y, facing, along, speed: 0 });
          break;
        }
      }
    }
  }
}
