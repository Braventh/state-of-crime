import { knockDown, type Combat } from './combat.ts';
import { carName, type Car, type IslandCar, type State } from './sim.ts';
import {
  burnSeconds,
  inStreetView,
  removeTraffic,
  vehicleOccupies,
  wrecked,
  type Street,
  type StreetVehicle,
  type Viewport,
} from './street.ts';
import { toggleVehicle } from './vehicles.ts';
import type { Point } from './world.ts';

type Vehicle = IslandCar | StreetVehicle;
type Body = { vehicle: Vehicle; pose: Car };
type World = { street: Street; combat: Combat };

function contact(a: Car, b: Car) {
  return [-11, 0, 11].some((d) =>
    vehicleOccupies(
      b,
      b.a,
      { x: a.x + Math.cos(a.a) * d, y: a.y + Math.sin(a.a) * d },
      7,
    ),
  );
}

export class Crashes {
  private contacts = new Set<string>();
  private next = new Set<string>();

  private first(a: string, b: string) {
    const key = a < b ? a + '/' + b : b + '/' + a;
    this.next.add(key);
    return !this.contacts.has(key);
  }

  step(s: State, world: World, attempted?: Car, view?: Viewport) {
    const { street, combat } = world;
    const bodies: Body[] = [];
    for (const c of s.cars) {
      if (!wrecked(c) && (c === s.car || !view || inStreetView(c, view, 60)))
        bodies.push({
          vehicle: c,
          pose: c === s.car && attempted ? attempted : { ...c },
        });
    }
    for (const c of street.vehicles) {
      if (!view || inStreetView(c, view, 60))
        bodies.push({
          vehicle: c,
          pose: { x: c.x, y: c.y, a: c.facing, v: c.speed },
        });
    }
    for (let i = 0; i < bodies.length; i++) {
      const { vehicle, pose: p } = bodies[i];
      if (Math.abs(p.v) >= 32 && !wrecked(vehicle)) {
        const hit = (at: Point) => vehicleOccupies(vehicle, p.a, at, 5);
        for (const npc of street.people) {
          if (!hit(npc) || !this.first(vehicle.id, npc.id)) continue;
          if (
            knockDown(combat, npc, Math.abs(p.v), p.a, npc) &&
            s.driving &&
            vehicle === s.car
          )
            s.note = 'Road impact — a pedestrian is down.';
        }
        if (!s.driving && hit(s.person) && this.first(vehicle.id, 'romy'))
          knockDown(combat, s.person, Math.abs(p.v), p.a);
      }
      for (let j = i + 1; j < bodies.length; j++) {
        const { vehicle: other, pose: q } = bodies[j];
        if (
          wrecked(vehicle) ||
          wrecked(other) ||
          Math.abs(p.x - q.x) > 48 ||
          Math.abs(p.y - q.y) > 48 ||
          !(contact(p, q) || contact(q, p)) ||
          !this.first(vehicle.id, other.id)
        )
          continue;
        const dx = q.x - p.x,
          dy = q.y - p.y;
        const approach =
          ((p.v * Math.cos(p.a) - q.v * Math.cos(q.a)) * dx +
            (p.v * Math.sin(p.a) - q.v * Math.sin(q.a)) * dy) /
          Math.max(1, Math.hypot(dx, dy));
        if (approach < 24) continue;
        const amount = Math.min(70, Math.round(approach * 0.32));
        const at = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
        combat.effects.push({ kind: 'impact', from: at, to: at, life: 0.15 });
        if (s.driving && (vehicle === s.car || other === s.car))
          s.note = 'Collision — both vehicles took damage.';
        for (const c of [vehicle, other]) {
          c.damage = Math.min(100, (c.damage ?? 0) + amount);
          if ('path' in c) c.speed = 0;
          else c.v = 0;
          if (!wrecked(c)) continue;
          const point = { x: c.x, y: c.y };
          street.wrecks.push({
            ...point,
            kind: c.kind,
            a: 'path' in c ? c.facing : c.a,
            life: burnSeconds,
          });
          combat.effects.push({
            kind: 'blast',
            from: point,
            to: point,
            life: 0.7,
          });
          if ('path' in c) removeTraffic(street, c);
          s.note = carName(c.kind) + ' exploded. Find another ride.';
        }
      }
    }
    if (s.driving && wrecked(s.car)) {
      toggleVehicle(s, world);
      s.note = carName(s.car.kind) + ' exploded. Find another ride.';
    }
    [this.contacts, this.next] = [this.next, this.contacts];
    this.next.clear();
  }
}
