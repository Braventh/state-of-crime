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
export type Car = Point & { a: number; v: number };
export type State = {
  person: Point;
  facing: number;
  car: Car;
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
export const fresh = (stamps: Stamp[] = []): State => ({
  person: { ...start },
  facing: 0,
  car: {
    ...pickup,
    a: 0,
    v: 0,
  },
  driving: false,
  stamps: [...stamps],
  note: '',
  mileage: 0,
});
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function fits(c: Car, occupied?: Occupied) {
  return [-11, 0, 11].every((d) => {
    const p = { x: c.x + Math.cos(c.a) * d, y: c.y + Math.sin(c.a) * d };
    return walkable(p, 7, false) && !occupied?.(p, 7);
  });
}
function exitPosition(c: Car, occupied?: Occupied) {
  for (const off of [-Math.PI / 2, Math.PI / 2, Math.PI, 0]) {
    const d = Math.abs(Math.cos(off)) > 0.8 ? 34 : 24;
    const p = {
      x: c.x + Math.cos(c.a + off) * d,
      y: c.y + Math.sin(c.a + off) * d,
    };
    if (walkable(p, 6) && !occupied?.(p, 6)) return p;
  }
}
const garage = (s: State) => !s.driving && dist(s.person, ledger) < 34;
const parkedInBay = () => ({ ...dropCenter, v: 0, a: 0 });
export function objective(s: State, occupied?: Occupied) {
  if (garage(s) && !fits(parkedInBay(), occupied))
    return 'The garage bay is blocked. Wait for traffic to clear.';
  return s.driving
    ? 'Open roads. Stop and press E to get out.'
    : 'Explore on foot or press E beside the coupe to drive.';
}
const nearbySight = (s: State) =>
  Math.abs(s.car.v) <= 19
    ? sights.find((b) => dist(s.driving ? s.car : s.person, b) < 40)
    : undefined;
export function prompt(s: State, occupied?: Occupied) {
  const site = nearbySight(s);
  if (site && !s.stamps.includes(site.id)) return 'Read field note';
  if (garage(s))
    return fits(parkedInBay(), occupied) ? 'Call car to the bay' : '';
  if (!s.driving) return dist(s.person, s.car) < 43 ? 'Enter Sunday Best' : '';
  if (Math.abs(s.car.v) > 19) return '';
  return 'Exit vehicle';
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
    Object.assign(s.car, parkedInBay());
    s.note = 'Gullwing Garage — Sunday Best is waiting in the striped bay.';
    return true;
  }
  if (s.driving) {
    const p = exitPosition(s.car, occupied);
    if (!p) return false;
    s.car.v = 0;
    s.person = p;
    s.facing = s.car.a;
    s.driving = false;
  } else {
    s.driving = true;
  }
  return true;
}
const brakeRate = 450;
const aimRadius = 12;
const retreat = 36;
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
export function step(s: State, i: Input, dt: number, occupied?: Occupied) {
  if (dt <= 0) return;
  if (!s.driving) {
    if (!i.x && !i.y) return;
    const len = Math.hypot(i.x, i.y),
      a = Math.atan2(i.y, i.x),
      speed = i.run ? 166 : 113;
    const x = s.person.x + (speed * dt * i.x) / len,
      y = s.person.y + (speed * dt * i.y) / len;
    const clear = (p: Point) =>
      walkable(p, 6) && dist(p, s.car) > 17 && !occupied?.(p, 6);
    if (clear({ x, y: s.person.y })) s.person.x = x;
    if (clear({ x: s.person.x, y })) s.person.y = y;
    s.facing = a;
    return;
  }
  const c = s.car;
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
  } else c.v = 0;
}
