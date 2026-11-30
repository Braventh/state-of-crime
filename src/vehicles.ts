import {
  carName,
  clearDoorPath,
  dist,
  exitPosition,
  parkedOccupies,
  type State,
  type IslandCar,
} from './sim.ts';
import {
  removeTraffic,
  trafficOccupies,
  wrecked,
  vehicleOccupies,
  type Street,
  type StreetVehicle,
} from './street.ts';
import { displaceDriver, type Combat } from './combat.ts';
import { HEIGHT, WIDTH, placeName, walkable, type Point } from './world.ts';

function nearest(s: State, street?: Street) {
  let best: IslandCar | StreetVehicle | undefined;
  let range = 43;
  function consider(car: IslandCar | StreetVehicle) {
    if (wrecked(car)) return;
    const d = dist(s.person, car);
    if (d >= range || !clearDoorPath(s.person, car, d)) return;
    best = car;
    range = d;
  }
  s.cars.forEach(consider);
  street?.vehicles.forEach(consider);
  return best;
}

export function vehiclePrompt(s: State, street?: Street) {
  if (s.driving) return Math.abs(s.car.v) <= 19 ? 'Exit vehicle' : '';
  const car = nearest(s, street);
  return car ? ('path' in car ? 'Take ' : 'Enter ') + carName(car.kind) : '';
}

function recoverExit(s: State, blocked: (p: Point, radius: number) => boolean) {
  // Require a little walking room, not just a point between two bumpers.
  const safe = (p: Point) =>
    walkable(p, 9) && !blocked(p, 9) && !vehicleOccupies(s.car, s.car.a, p, 9);
  const region = placeName(s.car);
  let nearby: Point | undefined;
  for (let radius = 20; radius <= 140; radius += 8) {
    const samples = Math.ceil((2 * Math.PI * radius) / 10);
    for (let n = 0; n < samples; n++) {
      const a = s.car.a - Math.PI / 2 + (2 * Math.PI * n) / samples;
      const p = {
        x: s.car.x + radius * Math.cos(a),
        y: s.car.y + radius * Math.sin(a),
      };
      if (!safe(p)) continue;
      if (clearDoorPath(p, s.car, radius)) return p;
      if (!nearby && placeName(p) === region) nearby = p;
    }
  }
  // A car embedded in scenery may have no clear line to *any* door.
  if (nearby) return nearby;
  // While driving, person still holds the last actual boarding position.
  if (safe(s.person)) return { ...s.person };
  if (wrecked(s.car)) {
    // No vehicle remains to wait in. Extend the search only for this forced exit.
    const limit = Math.hypot(WIDTH, HEIGHT);
    for (let r = 144; r < limit; r += 16) {
      const n = Math.ceil((2 * Math.PI * r) / 16);
      for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n;
        const p = {
          x: s.car.x + r * Math.cos(a),
          y: s.car.y + r * Math.sin(a),
        };
        if (safe(p)) return p;
      }
    }
  }
}

export function toggleVehicle(
  s: State,
  world?: { street: Street; combat: Combat },
) {
  const street = world?.street;
  const landing = (car: IslandCar, donor?: StreetVehicle) => {
    const blocked = (p: Point, r: number) =>
      parkedOccupies(s, p, r, car) ||
      (!!street &&
        (trafficOccupies(street, p, r, donor) ||
          street.people.some((npc) => dist(p, npc) < r + 5)));
    if (wrecked(car) && walkable(car, 6) && !blocked(car, 6))
      return { x: car.x, y: car.y };
    const seat = exitPosition(car, blocked, donor && s.person);
    if (seat) return seat;
    if (!donor) {
      const recovered = recoverExit(s, blocked);
      if (recovered)
        s.note =
          'Blocked doors — Romy got out on clear ground. The vehicle is still parked.';
      return recovered;
    }
    if (
      walkable(s.person, 6) &&
      !blocked(s.person, 6) &&
      !vehicleOccupies(car, car.a, s.person, 6)
    )
      return { ...s.person };
  };
  if (s.driving) {
    if (Math.abs(s.car.v) > 19) return false;
    const p = landing(s.car);
    if (!p) {
      s.note = 'No safe footing yet. Try F again when the traffic clears.';
      return false;
    }
    s.person = p;
    s.facing = s.car.a;
    s.car.v = 0;
    s.driving = false;
  } else {
    const target = nearest(s, street);
    if (!target) return false;
    if ('path' in target) {
      if (!world) return false;
      const car = {
        id: target.id,
        kind: target.kind,
        x: target.x,
        y: target.y,
        a: target.facing,
        v: 0,
        ...(target.damage ? { damage: target.damage } : {}),
      };
      const p = landing(car, target);
      if (!p) {
        s.note = 'The door is blocked. Try the other side.';
        return false;
      }
      const { driver, line } = displaceDriver(world.combat, target, p, car);
      world.street.people.push(driver);
      removeTraffic(world.street, target);
      s.car = car;
      s.cars.push(car);
      s.note = carName(car.kind) + ' taken. ' + line;
    } else s.car = target;
    s.driving = true;
  }
  s.backOut = undefined;
  return true;
}
