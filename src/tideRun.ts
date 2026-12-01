import { skiffStops, skiffDrops, rescueYard, type Point } from './world.ts';
import {
  yard,
  remaining,
  closestRat,
  tickYard,
  fire,
  type Duel,
} from './spoolYard.ts';

export type Soundings = {
  launch: Point;
  drops: readonly Point[];
  meet: Point;
  approach: Point;
  moor: Point;
  pier: Point;
  pilot: Point;
  guards: readonly Point[];
  homeWater: Point;
  homeLand: Point;
};
export const legs = [
  'splash1',
  'splash2',
  'splash3',
  'meeting',
  'inlet',
  'berth',
  'yard',
  'release',
  'escort',
  'flight',
  'complete',
] as const;
export const sound: Soundings = {
  launch: skiffStops.launch,
  drops: skiffDrops,
  meet: skiffStops.meet,
  approach: skiffStops.approach,
  moor: skiffStops.moor,
  pier: skiffStops.land,
  pilot: skiffStops.rescue,
  guards: rescueYard.positions,
  homeWater: skiffStops.launch,
  homeLand: skiffStops.home,
};
export type Leg = (typeof legs)[number];
export type Logbook = { leg: Leg; ashore: boolean };
export const seaSlot = 'sold-as-is:glass-tide:v2';
const first = (): Logbook => ({ leg: 'splash1', ashore: false });
export function loadSea(store: Pick<Storage, 'getItem'>): Logbook {
  try {
    const v = JSON.parse(store.getItem(seaSlot) ?? 'null');
    if (v?.v === 2 && legs.includes(v.leg))
      return { leg: v.leg, ashore: v.leg === 'complete' || v.ashore === true };
  } catch {
    /* local storage is optional */
  }
  return first();
}
export function saveSea(
  store: Pick<Storage, 'getItem' | 'setItem'>,
  next: Logbook,
) {
  const prev = loadSea(store);
  if (legs.indexOf(prev.leg) > legs.indexOf(next.leg)) return;
  store.setItem(seaSlot, JSON.stringify({ v: 2, ...next }));
}
export const walking = (leg: Leg) =>
  leg === 'yard' || leg === 'release' || leg === 'escort';
export const aboard = (leg: Leg) => !walking(leg) && leg !== 'complete';
export const cargo = (leg: Leg) => Math.min(3, legs.indexOf(leg));
export const targetNames: Record<Leg, string> = {
  splash1: 'Amber float 01',
  splash2: 'Amber float 02',
  splash3: 'Amber float 03',
  meeting: 'Tin Bell Anchorage',
  inlet: 'Old Spool channel',
  berth: 'Old Spool dock',
  yard: 'Reel Rat yard',
  release: 'Marl · Winch Hall',
  escort: 'Marl’s floatplane',
  flight: 'Pelican home buoy',
  complete: 'Pelican Key',
};
export function target(leg: Leg, m: Soundings): Point {
  switch (leg) {
    case 'splash1':
    case 'splash2':
    case 'splash3':
      return m.drops[cargo(leg)];
    case 'meeting':
      return m.meet;
    case 'inlet':
      return m.approach;
    case 'berth':
      return m.moor;
    case 'yard':
      return m.guards[0];
    case 'release':
      return m.pilot;
    case 'escort':
      return m.pier;
    case 'flight':
      return m.homeWater;
    case 'complete':
      return m.homeLand;
  }
}
export type Tide = Point & {
  duel: Duel;
  leg: Leg;
  a: number;
  speed: number;
  clock: number;
  age: number;
  work: number;
  working: boolean;
  plane: Point;
  airA: number;
  dropped: boolean;
  pilot: Point;
  trail: Point[];
};
export function openTide(leg: Leg, m: Soundings): Tide {
  const from =
    leg === 'splash1'
      ? m.launch
      : leg === 'splash2'
        ? m.drops[0]
        : leg === 'splash3'
          ? m.drops[1]
          : leg === 'meeting'
            ? m.drops[2]
            : leg === 'inlet'
              ? m.meet
              : leg === 'berth'
                ? m.approach
                : leg === 'yard' || leg === 'release'
                  ? m.pier
                  : leg === 'escort'
                    ? m.pilot
                    : leg === 'flight'
                      ? m.moor
                      : m.homeLand;
  return {
    ...from,
    duel: yard(m.guards),
    leg,
    a: leg === 'flight' ? Math.PI : 0,
    speed: 0,
    clock: 0,
    age: 0,
    work: 0,
    working: false,
    plane: { x: from.x + 32, y: from.y - 12 },
    airA: 0,
    dropped: false,
    pilot: { ...m.pilot },
    trail: [],
  };
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function move(s: Tide, next: Leg) {
  s.leg = next;
  s.age = 0;
  s.work = 0;
  s.working = false;
  s.dropped = false;
}
export function contextUse(s: Tide, m: Soundings) {
  const d = distance(s, target(s.leg, m));
  switch (s.leg) {
    case 'berth':
      return d <= 50 && s.speed < 30 ? 'Tie up · go ashore' : '';
    case 'release':
      return d <= 29 && !s.working ? 'Lift the fallen shutter' : '';
    case 'escort':
      return d <= 32 && distance(s.pilot, m.pier) <= 47
        ? 'Board with Marl'
        : '';
    case 'flight':
      return d <= 58 && s.speed < 42 ? 'Land at Pelican' : '';
    default:
      return '';
  }
}
export function useTide(s: Tide, m: Soundings) {
  if (!contextUse(s, m)) return;
  if (s.leg === 'berth') {
    move(s, 'yard');
    s.x = m.pier.x;
    s.y = m.pier.y;
    s.speed = 0;
    s.a = 0;
  } else if (s.leg === 'release') {
    s.working = true;
  } else if (s.leg === 'escort') {
    move(s, 'flight');
    s.x = m.moor.x;
    s.y = m.moor.y;
    s.a = Math.PI;
    s.speed = 0;
  } else if (s.leg === 'flight') {
    move(s, 'complete');
    s.x = m.homeLand.x;
    s.y = m.homeLand.y;
    s.speed = 0;
  }
}
type Input = {
  x: number;
  y: number;
  brake: boolean;
  run: boolean;
  shoot?: boolean;
  aim?: Point;
};
type Terrain = {
  water: (p: Point, r: number) => boolean;
  foot: (p: Point, r: number) => boolean;
  sky: (p: Point) => boolean;
};
export function sail(
  s: Tide,
  i: Input,
  dt: number,
  m: Soundings,
  terrain: Terrain,
) {
  if (s.leg === 'complete') return;
  s.clock += dt;
  s.age += dt;
  const engaged = s.leg === 'yard';
  tickYard(s.duel, s, dt, s.clock, engaged, (p) => terrain.foot(p, 6));
  if (i.shoot && s.leg !== 'flight') fire(s.duel, s, s.a, i.aim, engaged);
  if (engaged) {
    if (!s.duel.hearts) {
      const retries = s.duel.retries + 1;
      Object.assign(s, openTide('yard', m));
      s.duel.retries = retries;
      return;
    }
    if (!remaining(s.duel)) {
      move(s, 'release');
      s.duel.pops = [];
    }
  }
  const goal = target(s.leg, m);
  const norm = Math.hypot(i.x, i.y),
    foot = walking(s.leg),
    flight = s.leg === 'flight';
  const top = foot ? (i.run ? 144 : 90) : flight ? 222 : 144;
  // At rest, arrows turn the helm without driving it through the bank.
  if (norm) {
    const a = Math.atan2(i.y, i.x),
      error = Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a));
    s.a +=
      Math.sign(error) *
      Math.min(Math.abs(error), dt * (foot ? 30 : flight ? 3.9 : 4.8));
  }
  const want = norm && (!i.brake || foot) ? top : 0;
  const acceleration = foot ? 1800 : i.brake ? 510 : norm ? 115 : 80;
  s.speed +=
    Math.sign(want - s.speed) *
    Math.min(Math.abs(want - s.speed), acceleration * dt);
  const free = (p: Point) =>
    foot ? terrain.foot(p, 6) : flight ? terrain.sky(p) : terrain.water(p, 20);
  const nx = s.x + Math.cos(s.a) * s.speed * dt,
    ny = s.y + Math.sin(s.a) * s.speed * dt;
  const ox = s.x,
    oy = s.y;
  if (nx !== s.x && free({ x: nx, y: s.y })) s.x = nx;
  if (ny !== s.y && free({ x: s.x, y: ny })) s.y = ny;
  if (Math.hypot(s.x - ox, s.y - oy) < s.speed * dt * 0.08) s.speed = 0;
  const d = distance(s, goal);
  if (s.leg.startsWith('splash')) {
    const a = Math.atan2(goal.y - s.plane.y, goal.x - s.plane.x);
    s.airA = a;
    if (!s.dropped) {
      const f = Math.min(
        1,
        (205 * dt) / Math.max(0.01, distance(s.plane, goal)),
      );
      s.plane.x += (goal.x - s.plane.x) * f;
      s.plane.y += (goal.y - s.plane.y) * f;
      if (distance(s.plane, goal) < 2) {
        s.dropped = true;
        s.age = 0;
      }
    } else {
      const next = cargo(s.leg) < 2 ? m.drops[cargo(s.leg) + 1] : m.meet;
      const loiter = {
        x: goal.x + 100 + 24 * Math.cos(s.clock * 1.5),
        y: goal.y - 25 + 22 * Math.sin(s.clock * 1.5),
      };
      const heading = Math.atan2(loiter.y - s.plane.y, loiter.x - s.plane.x);
      s.airA = heading;
      s.plane.x +=
        Math.cos(heading) * Math.min(80 * dt, distance(s.plane, loiter));
      s.plane.y +=
        Math.sin(heading) * Math.min(80 * dt, distance(s.plane, loiter));
      if (d < 36 && s.speed <= 39) {
        s.work += dt;
        if (s.work >= 0.65) {
          s.airA = Math.atan2(next.y - s.plane.y, next.x - s.plane.x);
          move(s, legs[cargo(s.leg) + 1]);
        }
      } else s.work = 0;
    }
  } else if (s.leg === 'meeting') {
    const a = Math.atan2(m.meet.y - s.plane.y, m.meet.x - s.plane.x);
    s.airA = a;
    const step = Math.min(distance(s.plane, m.meet), 160 * dt);
    s.plane.x += Math.cos(a) * step;
    s.plane.y += Math.sin(a) * step;
    if (d < 62 && distance(s.plane, m.meet) < 3) move(s, 'inlet');
  } else if (s.leg === 'inlet' && d < 46) move(s, 'berth');
  else if (s.leg === 'release' && s.working) {
    if (d > 32) {
      s.work = 0;
      s.working = false;
    } else if ((s.work += dt) >= 1.35) {
      move(s, 'escort');
      s.trail = [{ x: s.x, y: s.y }];
    }
  } else if (s.leg === 'escort') {
    const end = s.trail.at(-1) ?? s.pilot;
    if (distance(end, s) > 3) s.trail.push({ x: s.x, y: s.y });
    let budget = 112 * dt;
    while (budget > 0 && s.trail.length) {
      const to = s.trail[0],
        len = distance(to, s.pilot);
      if (distance(s, s.pilot) < 14 && s.trail.length < 5) break;
      const f = len === 0 ? 1 : Math.min(1, budget / len);
      s.pilot.x += (to.x - s.pilot.x) * f;
      s.pilot.y += (to.y - s.pilot.y) * f;
      budget -= len * f;
      if (f === 1) s.trail.shift();
    }
  }
}
export function focus(s: Tide, m: Soundings) {
  return s.leg === 'yard'
    ? (closestRat(s.duel, s) ?? m.pilot)
    : target(s.leg, m);
}
export function brief(s: Tide) {
  switch (s.leg) {
    case 'splash1':
    case 'splash2':
    case 'splash3':
      return [
        '01 / THE PICKUP',
        'Glass Tide',
        'Follow the floatplane. Slow beside amber float ' +
          (cargo(s.leg) + 1) +
          ' / 3 so Kit can lift the case.',
        'KIT / DECK',
        [
          'Three missing Rialto film reels. One Tin Bell buyer. Sell them and the yard makes rent.',
          'That’s one. I hope nobody at the Rialto bought a ticket for tonight.',
          'Two in the hold. See the blue launch? Our buyer’s early.',
        ][cargo(s.leg)],
      ];
    case 'meeting':
      return [
        '01 / THE PICKUP',
        'A Quiet Buyer',
        'Take the cases to the meeting at Tin Bell Anchorage.',
        'MARL / FLOATPLANE',
        'Buyer brought a second launch. Funny. He only paid for three cans.',
      ];
    case 'inlet':
    case 'berth':
      return [
        '02 / THE DOUBLE-CROSS',
        'Deal called off',
        s.leg === 'inlet'
          ? 'Marl is stranded. Follow the channel to Old Spool Cay.'
          : 'Slow beside the island dock. Press E / Use to go ashore.',
        'KIT / DECK',
        'Buyer took off! His Reel Rats have Marl boxed in at Winch Hall. Forget the tins. Get him off that island.',
      ];
    case 'yard':
      return [
        '02 / THE DOUBLE-CROSS',
        'Reel Rats',
        'Defeat the Reel Rats on Old Spool Cay: ' +
          (s.duel.rats.length - remaining(s.duel)) +
          ' / ' +
          s.duel.rats.length +
          '. G / Attack fires ahead; click or tap a rival to aim.',
        'MARL / WINCH HALL',
        s.duel.retries
          ? 'Back on the dock. Your spare mag is full. I’m still here!'
          : 'I can hear those tin helmets rattling outside. Romy, I could use a hand.',
      ];
    case 'release':
      return [
        '02 / THE DOUBLE-CROSS',
        'Feet on the boards',
        s.working
          ? 'Keep the shutter raised. Stay beside Marl.'
          : 'The yard is clear. Find Marl at Winch Hall and lift the shutter with E / Use.',
        'MARL / WINCH HALL',
        'Here! They dropped the shutter. Get it off the track and we can take my plane.',
      ];
    case 'escort':
      return [
        '03 / THE RETURN',
        'Three seats home',
        'Lead Marl back to the floatplane on foot. Wait for him, then E / Use to board.',
        'ROMY / OLD SPOOL CAY',
        'Kit’s got the skiff. Stay behind me, Marl. Nobody gets left with the bill.',
      ];
    case 'flight':
      return [
        '03 / THE RETURN',
        'Take the floats',
        'Fly west to Pelican. Slow inside the gold landing ring, then E / Use to set down.',
        'MARL / PASSENGER',
        'Your controls, Romy. Kit’s taking the skiff back. The yard can wait till we’re all dry.',
      ];
    case 'complete':
      return [
        'MISSION PASSED',
        'Glass Tide',
        'Back on land. The coast is open.',
        'KIT / PELICAN',
        'No money, one bent boat, three people home. I can live with that.',
      ];
  }
}
