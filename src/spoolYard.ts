import { buildings, type Point } from './world.ts';
import { clearLength } from './combat.ts';

export type Rat = Point & {
  origin: Point;
  hp: number;
  swing: number;
  hit: number;
  next: number;
};
type Pop = Point & { vx: number; vy: number; life: number };
export type Duel = {
  rats: Rat[];
  shots: number;
  reload: number;
  ready: number;
  hearts: number;
  safe: number;
  retries: number;
  flash?: { from: Point; to: Point; t: number };
  pops: Pop[];
};
export const magazine = 6;
export const remaining = (f: Duel) => f.rats.filter((g) => g.hp > 0).length;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function yard(positions: readonly Point[]): Duel {
  return {
    rats: positions.map((p, i) => ({
      ...p,
      origin: { ...p },
      hp: 2,
      swing: i * 1.7,
      hit: 0,
      next: 1.5 + i * 0.55,
    })),
    shots: magazine,
    reload: 0,
    ready: 0,
    hearts: 3,
    safe: 0,
    retries: 0,
    pops: [],
  };
}
export function closestRat(f: Duel, p: Point) {
  return f.rats
    .filter((r) => r.hp > 0)
    .sort((a, b) => distance(a, p) - distance(b, p))[0];
}
export function fire(
  f: Duel,
  p: Point,
  facing: number,
  aim?: Point,
  engaged = true,
) {
  if (f.ready > 0 || f.reload > 0 || !f.shots) return;
  f.shots--;
  f.ready = 0.26;
  if (!f.shots) f.reload = 1.15;
  // Pointer coordinates cover the sprite; movement and hit tests use its feet.
  const tapped =
    aim && engaged
      ? f.rats.find(
          (r) =>
            r.hp &&
            Math.abs(aim.x - r.x) <= 13 &&
            aim.y >= r.y - 36 &&
            aim.y <= r.y + 3,
        )
      : undefined;
  const toward = tapped ?? aim;
  const a = toward ? Math.atan2(toward.y - p.y, toward.x - p.x) : facing;
  const dir = { x: Math.cos(a), y: Math.sin(a) };
  const hits = engaged
    ? f.rats.filter((r) => {
        if (!r.hp) return false;
        const dx = r.x - p.x,
          dy = r.y - p.y;
        const d = distance(r, p),
          forward = dx * dir.x + dy * dir.y,
          across = Math.abs(dx * dir.y - dy * dir.x);
        return (
          forward >= -4 &&
          d <= 155 &&
          across <= (aim ? 14 : 20 + forward * 0.36) &&
          clearLength(p, Math.atan2(dy, dx), d, buildings) >= d
        );
      })
    : [];
  hits.sort((r, s) => distance(r, aim ?? p) - distance(s, aim ?? p));
  const foe = hits[0];
  const reach = foe ? 0 : clearLength(p, a, 147, buildings);
  const to = foe
    ? { x: foe.x, y: foe.y }
    : { x: p.x + dir.x * reach, y: p.y + dir.y * reach };
  f.flash = { from: { x: p.x, y: p.y }, to, t: 0.16 };
  if (foe) {
    foe.hp--;
    foe.hit = 0.35;
  }
}
export function tickYard(
  f: Duel,
  p: Point,
  dt: number,
  time: number,
  engaged: boolean,
  canStand: (p: Point) => boolean,
) {
  f.ready = Math.max(0, f.ready - dt);
  if (f.reload > 0) {
    f.reload = Math.max(0, f.reload - dt);
    if (!f.reload) f.shots = magazine;
  }
  if (f.flash && (f.flash.t -= dt) <= 0) f.flash = undefined;
  if (!engaged) return;
  f.safe = Math.max(0, f.safe - dt);
  for (const r of f.rats) {
    r.hit = Math.max(0, r.hit - dt);
    if (!r.hp) continue;
    const q = {
      x: r.origin.x + 9 * Math.cos(1.5 * time + r.swing),
      y: r.origin.y + 8 * Math.sin(time + r.swing),
    };
    if (canStand(q)) Object.assign(r, q);
    if (distance(r, p) > 132) continue;
    if ((r.next -= dt) > 0) continue;
    r.next = 2.4 + r.swing * 0.09;
    const angle = Math.atan2(p.y - r.y, p.x - r.x);
    f.pops.push({
      x: r.x,
      y: r.y,
      vx: 54 * Math.cos(angle),
      vy: 54 * Math.sin(angle),
      life: 2.5,
    });
  }
  for (const pop of f.pops) {
    const step = Math.hypot(pop.vx, pop.vy) * dt;
    if (clearLength(pop, Math.atan2(pop.vy, pop.vx), step, buildings) < step) {
      pop.life = 0;
      continue;
    }
    pop.x += pop.vx * dt;
    pop.y += pop.vy * dt;
    pop.life -= dt;
    if (distance(pop, p) < 9) {
      pop.life = 0;
      if (!f.safe) {
        f.hearts--;
        f.safe = 1.3;
      }
    }
  }
  f.pops = f.pops.filter((b) => b.life > 0);
}
