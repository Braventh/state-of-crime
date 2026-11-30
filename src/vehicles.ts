import {
  carName,
  dist,
  exitPosition,
  parkedOccupies,
  type State,
  type IslandCar,
} from './sim.ts';
import {
  trafficOccupies,
  vehicleOccupies,
  type Street,
  type StreetVehicle,
} from './street.ts';
import { displaceDriver, type Combat } from './combat.ts';
import { walkable, type Point } from './world.ts';

function nearest(s: State, street?: Street) {
  let best: IslandCar | StreetVehicle | undefined;
  let range = 43;
  function consider(car: IslandCar | StreetVehicle) {
    const d = dist(s.person, car);
    if (d >= range) return;
    // Don't reach a door through a wall or across a water gap.
    for (let at = 4; at < d; at += 4) {
      const t = at / d;
      if (
        !walkable(
          {
            x: s.person.x + (car.x - s.person.x) * t,
            y: s.person.y + (car.y - s.person.y) * t,
          },
          3,
        )
      )
        return;
    }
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
    const seat = exitPosition(car, blocked, donor && s.person);
    if (seat) return seat;
    if (
      donor &&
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
      s.note = 'No room to get out here. Find a clear spot.';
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
      };
      const p = landing(car, target);
      if (!p) {
        s.note = 'The door is blocked. Try the other side.';
        return false;
      }
      const { driver, line } = displaceDriver(world.combat, target, p, car);
      world.street.people.push(driver);
      world.street.vehicles.splice(world.street.vehicles.indexOf(target), 1);
      for (const mark of world.street.crossings) {
        mark.queue = mark.queue.filter((queued) => queued !== target);
        if (mark.holder === target) mark.holder = undefined;
      }
      s.car = car;
      s.cars.push(car);
      s.note = carName(car.kind) + ' taken. ' + line;
    } else s.car = target;
    s.driving = true;
  }
  s.backOut = undefined;
  return true;
}
