import {
  ledger,
  sights,
  pickup,
  start,
  dropCenter,
  paved,
  walkable,
  type Point,
} from './world.ts';
import type { Stamp } from './exploration.ts';
import {
  vehicleOccupies,
  wrecked,
  burning,
  type Condition,
  type TrafficKind,
} from './street.ts';
export type Car = Point & { a: number; v: number };
export type IslandCar = Car &
  Condition & { id: string; kind: 'coupe' | TrafficKind };
export type State = {
  person: Point;
  facing: number;
  car: IslandCar;
  cars: IslandCar[];
  driving: boolean;
  stamps: Stamp[];
  note: string;
  mileage: number;
  backOut?: { heading: number; until: number };
};
export type DriveMode = 'screen' | 'cursor';
export type Input = {
  x: number;
  y: number;
  brake: boolean;
  mode?: DriveMode;
  aim?: Point;
  run?: boolean;
};
type Occupied = (p: Point, radius: number) => boolean;
export function fresh(stamps: Stamp[] = []): State {
  const coupe: IslandCar = {
    ...pickup,
    a: 0,
    v: 0,
    id: 'sunday-best',
    kind: 'coupe',
  };
  return {
    person: { ...start },
    facing: 0,
    car: coupe,
    cars: [coupe],
    driving: false,
    stamps: [...stamps],
    note: '',
    mileage: 0,
  };
}
export const carName = (kind: IslandCar['kind']) =>
  kind === 'coupe' ? 'Sunday Best' : kind[0].toUpperCase() + kind.slice(1);
export const parkedOccupies = (
  s: State,
  p: Point,
  r: number,
  except?: IslandCar,
) => s.cars.some((car) => car !== except && vehicleOccupies(car, car.a, p, r));
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function clearDoorPath(from: Point, car: Point, d = dist(from, car)) {
  for (let at = 4; at < d; at += 4) {
    const t = at / d;
    if (
      !walkable(
        { x: from.x + (car.x - from.x) * t, y: from.y + (car.y - from.y) * t },
        3,
      )
    )
      return false;
  }
  return true;
}
export function fits(c: Car, occupied?: Occupied) {
  return [-11, 0, 11].every((d) => {
    const p = { x: c.x + Math.cos(c.a) * d, y: c.y + Math.sin(c.a) * d };
    return walkable(p, 7, false) && !occupied?.(p, 7);
  });
}
export function exitPosition(c: Car, occupied?: Occupied, from?: Point) {
  const side =
    from && (from.y - c.y) * Math.cos(c.a) - (from.x - c.x) * Math.sin(c.a) > 0
      ? Math.PI / 2
      : -Math.PI / 2;
  for (const off of [side, -side, Math.PI, 0]) {
    const d = Math.abs(Math.cos(off)) > 0.8 ? 34 : 24;
    const p = {
      x: c.x + Math.cos(c.a + off) * d,
      y: c.y + Math.sin(c.a + off) * d,
    };
    if (walkable(p, 6) && !occupied?.(p, 6) && clearDoorPath(p, c)) return p;
  }
}
const garage = (s: State) => !s.driving && dist(s.person, ledger) < 34;
const parkedInBay = () => ({ ...dropCenter, v: 0, a: 0 });
const bayClear = (s: State, occupied?: Occupied) =>
  fits(
    parkedInBay(),
    (p, r) => parkedOccupies(s, p, r, s.cars[0]) || !!occupied?.(p, r),
  );
export function objective(s: State, occupied?: Occupied) {
  if (garage(s) && burning(s.cars[0]))
    return 'The garage cannot recall a burning car.';
  if (garage(s) && !bayClear(s, occupied))
    return 'The garage bay is blocked. Wait for traffic to clear.';
  return s.driving
    ? 'Open roads. Stop and press F to get out.'
    : 'Explore on foot or press F beside any vehicle to drive.';
}
const nearbySight = (s: State) =>
  !s.driving || Math.abs(s.car.v) <= 19
    ? sights.find((b) => dist(s.driving ? s.car : s.person, b) < 40)
    : undefined;
export function prompt(s: State, occupied?: Occupied) {
  const site = nearbySight(s);
  if (site && !s.stamps.includes(site.id)) return 'Read field note';
  if (garage(s) && !burning(s.cars[0]))
    return bayClear(s, occupied) ? 'Call car to the bay' : '';
  return '';
}
export function interact(s: State, occupied?: Occupied): boolean {
  if (!prompt(s, occupied)) return false;
  const site = nearbySight(s);
  if (site && !s.stamps.includes(site.id)) {
    s.stamps.push(site.id);
    s.note = site.name + ' — ' + site.note;
    return true;
  }
  if (garage(s)) {
    s.car = s.cars[0];
    Object.assign(s.car, parkedInBay());
    delete s.car.damage;
    s.note = 'Gullwing Garage — Sunday Best is waiting in the striped bay.';
    return true;
  }
  return false;
}
const brakeRate = 450;
const aimRadius = 12;
const retreat = 36;
// Half a keyboard octant distinguishes a U-turn from a 135° corner.
const oppositeHeading = -Math.cos(Math.PI / 8);
const pivotClearance = 11 + 7 + 4; // Bumper offset, collision radius, pull-away room.
function needsBackOut(
  c: Car,
  heading: number,
  maxTurn: number,
  occupied?: Occupied,
) {
  const delta = heading - c.a;
  const error = Math.atan2(Math.sin(delta), Math.cos(delta));
  // Only sweep the stationary part of the turn. Once facing forward the
  // car can pull clear; demanding a full pivot would reverse unnecessarily.
  const sweep = Math.max(0, Math.abs(error) - Math.PI / 2);
  for (let turn = maxTurn; turn <= sweep + maxTurn; turn += maxTurn) {
    if (fits({ ...c, a: c.a + Math.sign(error) * turn }, occupied)) continue;
    // Don't start reversing into a second obstacle.
    for (let d = 1; d <= retreat; d++) {
      if (
        !fits(
          { ...c, x: c.x - d * Math.cos(c.a), y: c.y - d * Math.sin(c.a) },
          occupied,
        )
      )
        return false;
    }
    return true;
  }
  return false;
}
function turnToward(
  c: Car,
  heading: number,
  maxTurn: number,
  occupied?: Occupied,
) {
  const delta = heading - c.a;
  const error = Math.atan2(Math.sin(delta), Math.cos(delta));
  const a = c.a + Math.max(-maxTurn, Math.min(maxTurn, error));
  if (fits({ ...c, a }, occupied)) c.a = a;
  return error;
}
export function step(s: State, i: Input, dt: number, traffic?: Occupied) {
  if (dt <= 0) return;
  const occupied = (p: Point, r: number) =>
    !!traffic?.(p, r) || parkedOccupies(s, p, r, s.driving ? s.car : undefined);
  if (!s.driving) {
    if (!i.x && !i.y) return;
    const len = Math.hypot(i.x, i.y),
      a = Math.atan2(i.y, i.x),
      speed = i.run ? 166 : 113;
    const x = s.person.x + (speed * dt * i.x) / len,
      y = s.person.y + (speed * dt * i.y) / len;
    const clear = (p: Point) => walkable(p, 6) && !occupied(p, 6);
    if (clear({ x, y: s.person.y })) s.person.x = x;
    if (clear({ x: s.person.x, y })) s.person.y = y;
    s.facing = a;
    return;
  }
  const c = s.car;
  if (wrecked(c)) return;
  let throttle = -i.y;
  let brake = i.brake;
  if (i.mode !== 'cursor') {
    throttle = 0;
    if ((i.x || i.y) && !brake) {
      const heading = Math.atan2(i.y, i.x);
      const alignment = Math.cos(heading - c.a);
      if (
        s.backOut?.heading === heading &&
        c.v < 0 &&
        s.mileage < s.backOut.until
      )
        throttle = -1;
      else {
        const speed = Math.min(1, Math.abs(c.v) / 246);
        const maxTurn = (6 - 3.3 * speed) * dt;
        if (
          c.v === 0 &&
          alignment < -0.01 &&
          needsBackOut(c, heading, maxTurn, occupied)
        ) {
          s.backOut = { heading, until: s.mileage + retreat };
          throttle = -1;
        } else {
          s.backOut = undefined;
          if (
            alignment <= oppositeHeading &&
            c.v > 0 &&
            walkable(c, pivotClearance, false) &&
            !occupied(c, pivotClearance)
          ) c.v = 0;
          turnToward(c, heading, maxTurn, occupied);
          throttle = Math.max(0, alignment);
        }
      }
    } else s.backOut = undefined;
  } else if (i.aim && !i.x && !brake && throttle) {
    const dx = i.aim.x - c.x,
      dy = i.aim.y - c.y;
    const room = Math.hypot(dx, dy) - aimRadius;
    let error = 0;
    if (room > 0) {
      error = turnToward(c, Math.atan2(dy, dx), 5 * dt, occupied);
    }
    // Turn before pulling away; slow down in time for a nearby pointer.
    const stoppingDistance = Math.max(c.v, 0) ** 2 / (2 * brakeRate);
    if (
      throttle > 0 &&
      (Math.abs(error) > Math.PI / 2 || room <= stoppingDistance)
    ) {
      throttle = 0;
      brake = true;
    }
  }
  if (!throttle || brake) {
    const drag = (brake ? brakeRate : 110) * dt;
    c.v = Math.abs(c.v) <= drag ? 0 : c.v - Math.sign(c.v) * drag;
  } else {
    c.v += throttle * (throttle * c.v < 0 ? 270 : 164) * dt;
  }
  const limit = paved(c) ? 246 : 117;
  c.v = Math.max(-86, Math.min(limit, c.v));
  if (i.mode === 'cursor' && i.x) {
    const a =
      c.a +
      i.x *
        Math.sign(c.v) *
        Math.min(1, Math.abs(c.v) / 65) *
        (i.brake ? 2.8 : 2.0) *
        dt;
    if (fits({ ...c, a }, occupied)) c.a = a;
  }
  const x = c.x + Math.cos(c.a) * c.v * dt,
    y = c.y + Math.sin(c.a) * c.v * dt;
  if (fits({ ...c, x, y }, occupied)) {
    s.mileage += Math.hypot(x - c.x, y - c.y);
    c.x = x;
    c.y = y;
  } else {
    const blocked = { x, y, a: c.a, v: c.v };
    c.v = 0;
    return blocked;
  }
}
