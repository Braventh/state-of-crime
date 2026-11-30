import {
  keyBox,
  ledger,
  sights,
  pickup,
  drop,
  dropCenter,
  inBox,
  paved,
  walkable,
  type Point,
} from './world.ts';
import { anchors, type Stage, type Stamp } from './chapter.ts';
export type Car = Point & { a: number; v: number };
export type State = {
  person: Point;
  facing: number;
  car: Car;
  driving: boolean;
  stage: Stage;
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
};
export const fresh = (
  stage: Stage = 'briefing',
  stamps: Stamp[] = [],
): State => ({
  person: { ...anchors[stage] },
  facing: 0,
  car: {
    ...(stage === 'signoff' || stage === 'done' ? dropCenter : pickup),
    a: 0,
    v: 0,
  },
  driving: stage === 'delivery',
  stage,
  stamps: [...stamps],
  note: '',
  mileage: 0,
});
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function fits(c: Car) {
  return [-11, 0, 11].every((d) =>
    walkable(
      { x: c.x + Math.cos(c.a) * d, y: c.y + Math.sin(c.a) * d },
      7,
      false,
    ),
  );
}
function exitPosition(c: Car) {
  for (const off of [-Math.PI / 2, Math.PI / 2, Math.PI, 0]) {
    const d = Math.abs(Math.cos(off)) > 0.8 ? 34 : 24;
    const p = {
      x: c.x + Math.cos(c.a + off) * d,
      y: c.y + Math.sin(c.a + off) * d,
    };
    if (walkable(p, 6)) return p;
  }
}
function readyToDeliver(s: State) {
  return (
    s.driving &&
    s.stage === 'delivery' &&
    Math.abs(s.car.v) <= 19 &&
    inBox(s.car, drop)
  );
}
export function objective(s: State) {
  if (s.stage === 'briefing')
    return 'Collect Kit’s release slip at the foot of the stairs.';
  if (s.stage === 'signoff')
    return 'Walk to the yard office and sign the ledger.';
  if (s.stage === 'done')
    return `Garage unlocked. Explore the island chart · ${s.stamps.length}/3 field notes.`;
  if (!s.driving)
    return s.stage === 'pickup'
      ? 'Cross Widow’s Walk to Sunday Best at Pelican Service.'
      : 'Return to your coupe.';
  if (readyToDeliver(s)) return 'Press E to deliver Sunday Best.';
  if (inBox(s.car, drop)) return 'Brake to a stop inside the marked bay.';
  if (inBox(s.car, drop, -35)) return 'Move farther into the marked bay.';
  return 'Take either bridge to Gullwing Yard.';
}
const nearbySight = (s: State) =>
  s.stage === 'done' && Math.abs(s.car.v) <= 19
    ? sights.find((b) => dist(s.driving ? s.car : s.person, b) < 40)
    : undefined;
export function prompt(s: State) {
  if (s.stage === 'briefing')
    return dist(s.person, keyBox) < 42 ? 'Take release slip' : '';
  if (s.stage === 'signoff')
    return dist(s.person, ledger) < 34 ? 'Sign the yard ledger' : '';
  const site = nearbySight(s);
  if (site && !s.stamps.includes(site.id)) return 'Read field note';
  if (!s.driving && s.stage === 'done' && dist(s.person, ledger) < 34)
    return 'Call car to the bay';
  if (!s.driving) return dist(s.person, s.car) < 43 ? 'Enter Sunday Best' : '';
  if (Math.abs(s.car.v) > 19) return '';
  return readyToDeliver(s) ? 'Deliver car' : 'Exit vehicle';
}
export function interact(s: State): boolean {
  if (!prompt(s)) return false;
  if (s.stage === 'briefing') {
    s.stage = 'pickup';
    return true;
  }
  if (s.stage === 'signoff') {
    s.stage = 'done';
    return true;
  }
  const site = nearbySight(s);
  if (site && !s.stamps.includes(site.id)) {
    s.stamps.push(site.id);
    s.note = site.name + ' — ' + site.note;
    return true;
  }
  if (!s.driving && s.stage === 'done' && dist(s.person, ledger) < 34) {
    Object.assign(s.car, dropCenter, { v: 0, a: 0 });
    s.note = 'Gullwing Garage — Sunday Best is waiting in the striped bay.';
    return true;
  }
  if (s.driving) {
    const p = exitPosition(s.car);
    if (!p) return false;
    if (readyToDeliver(s)) s.stage = 'signoff';
    s.car.v = 0;
    s.person = p;
    s.facing = s.car.a;
    s.driving = false;
  } else {
    s.driving = true;
    if (s.stage === 'pickup') s.stage = 'delivery';
  }
  return true;
}
export function target(s: State): Point | undefined {
  if (s.stage === 'done') return;
  if (s.stage === 'briefing') return keyBox;
  if (s.stage === 'signoff') return ledger;
  return s.driving ? dropCenter : s.car;
}
export function targetName(s: State) {
  if (s.stage === 'briefing') return 'RELEASE SLIP';
  if (s.stage === 'signoff') return 'YARD OFFICE';
  return s.driving ? 'YARD' : 'SUNDAY BEST';
}
const brakeRate = 450;
const aimRadius = 12;
const retreat = 36;
function needsBackOut(c: Car, heading: number, maxTurn: number) {
  const delta = heading - c.a;
  const error = Math.atan2(Math.sin(delta), Math.cos(delta));
  // Only sweep the stationary part of the turn. Once facing forward the
  // car can pull clear; demanding a full pivot would reverse unnecessarily.
  const sweep = Math.max(0, Math.abs(error) - Math.PI / 2);
  for (let turn = maxTurn; turn <= sweep + maxTurn; turn += maxTurn) {
    if (fits({ ...c, a: c.a + Math.sign(error) * turn })) continue;
    // Don't start reversing into a second obstacle.
    for (let d = 1; d <= retreat; d++) {
      if (
        !fits({ ...c, x: c.x - d * Math.cos(c.a), y: c.y - d * Math.sin(c.a) })
      )
        return false;
    }
    return true;
  }
  return false;
}
function turnToward(c: Car, heading: number, maxTurn: number) {
  const delta = heading - c.a;
  const error = Math.atan2(Math.sin(delta), Math.cos(delta));
  const a = c.a + Math.max(-maxTurn, Math.min(maxTurn, error));
  if (fits({ ...c, a })) c.a = a;
  return error;
}
export function step(s: State, i: Input, dt: number) {
  if (dt <= 0) return;
  if (!s.driving) {
    if (!i.x && !i.y) return;
    const len = Math.hypot(i.x, i.y),
      a = Math.atan2(i.y, i.x),
      speed = 113;
    const x = s.person.x + (speed * dt * i.x) / len,
      y = s.person.y + (speed * dt * i.y) / len;
    const clear = (p: Point) => walkable(p, 6) && dist(p, s.car) > 17;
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
          needsBackOut(c, heading, maxTurn)
        ) {
          s.backOut = { heading, until: s.mileage + retreat };
          throttle = -1;
        } else {
          s.backOut = undefined;
          turnToward(c, heading, maxTurn);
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
      error = turnToward(c, Math.atan2(dy, dx), 5 * dt);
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
    if (fits({ ...c, a })) c.a = a;
  }
  const x = c.x + Math.cos(c.a) * c.v * dt,
    y = c.y + Math.sin(c.a) * c.v * dt;
  if (fits({ ...c, x, y })) {
    s.mileage += Math.hypot(x - c.x, y - c.y);
    c.x = x;
    c.y = y;
  } else c.v = 0;
}
