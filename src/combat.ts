import { buildings, walkable, type Box, type Point } from './world.ts';
import { emptyInventory, type Inventory } from './inventory.ts';

export type Weapon = 'fists' | 'club' | 'pistol';
export type CombatAction = 'punch' | 'swing' | 'shoot' | 'hurt' | 'down';
export type CombatPose = {
  action: CombatAction;
  phase: number;
  facing: number;
};
type Motion = Omit<CombatPose, 'phase'> & { start: number; end: number };
type Fighter = {
  hp: number;
  readyAt: number;
  motion?: Motion;
  strike?: { weapon: Weapon; facing: number; at: number };
};
type Reaction = 'fight' | 'flee' | 'chase';
type Engaged = Fighter & {
  reaction: Reaction;
  until: number;
  displaced?: boolean;
  roadInjury?: boolean;
};
export type CombatPerson = Point & {
  id: string;
  facing: number;
  speed: number;
  role: 'officer' | 'civilian';
  temperament: Reaction;
  hp?: number;
};
type Player = {
  person: Point;
  car: Point & { a: number; v: number };
  driving: boolean;
  facing: number;
  note?: string;
};
type Controls = { attack: boolean; aim?: Point };
type Ground = { cover: readonly Box[]; canStand: (p: Point) => boolean };
const ground: Ground = { cover: buildings, canStand: (p) => walkable(p, 5) };
type Effect = {
  kind: 'trace' | 'impact' | 'blast';
  from: Point;
  to: Point;
  life: number; // seconds remaining
};
export type Combat = {
  gameOver: boolean;
  time: number;
  weapon: Weapon;
  inventory: Inventory;
  drops: Drop[];
  player: Fighter & { safeUntil: number };
  residents: Map<string, Engaged>;
  effects: Effect[];
};
export type Drop = Point & { kind: 'cash' | 'pistol'; readyAt: number };
const fallSeconds = 0.2;
const bodySeconds = 1.65;
const cashDrop = 20;
const pistolRounds = 8;
const moves = {
  fists: {
    action: 'punch',
    reach: 27,
    damage: 26,
    windup: 0.1,
    duration: 0.29,
    cooldown: 0.37,
  },
  club: {
    action: 'swing',
    reach: 43,
    damage: 40,
    windup: 0.18,
    duration: 0.43,
    cooldown: 0.61,
  },
  pistol: {
    action: 'shoot',
    reach: 255,
    damage: 48,
    windup: 0,
    duration: 0.22,
    cooldown: 0.46,
  },
} as const;

export const freshCombat = (inventory = emptyInventory()): Combat => ({
  gameOver: false,
  time: 0,
  weapon: 'fists',
  inventory: { ...inventory },
  drops: [],
  player: { hp: 100, readyAt: 0, safeUntil: 0 },
  residents: new Map(),
  effects: [],
});
export const isEngaged = (c: Combat, id: string) => c.residents.has(id);
export function combatPose(c: Combat, id?: string): CombatPose | undefined {
  const m = (id === undefined ? c.player : c.residents.get(id))?.motion;
  if (!m || c.time >= m.end) return;
  return {
    action: m.action,
    phase: Math.min(
      1,
      (c.time - m.start) /
        (m.action === 'down' ? fallSeconds : m.end - m.start),
    ),
    facing: m.facing,
  };
}
function pose(
  f: Fighter,
  action: CombatAction,
  facing: number,
  now: number,
  duration: number,
) {
  f.motion = { action, facing, start: now, end: now + duration };
}
function swing(f: Fighter, weapon: Weapon, facing: number, now: number) {
  const move = moves[weapon];
  f.readyAt = now + move.cooldown;
  f.strike = { weapon, facing, at: now + move.windup };
  pose(f, move.action, facing, now, move.duration);
}
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const direction = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
const along = (p: Point, a: number, d: number): Point => ({
  x: p.x + d * Math.cos(a),
  y: p.y + d * Math.sin(a),
});

// Clip the ray to the first building. Walking restrictions (e.g. water)
// are not cover, and a thin wall between fixed ticks is still solid.
export function clearLength(
  p: Point,
  angle: number,
  length: number,
  cover: readonly Box[],
) {
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  for (const b of cover) {
    if (Math.abs(dx) < 1e-9 && (p.x < b.x || p.x > b.x + b.w)) continue;
    if (Math.abs(dy) < 1e-9 && (p.y < b.y || p.y > b.y + b.h)) continue;
    let near = 0,
      far = length;
    if (Math.abs(dx) >= 1e-9) {
      const a = (b.x - p.x) / dx,
        z = (b.x + b.w - p.x) / dx;
      near = Math.max(near, Math.min(a, z));
      far = Math.min(far, Math.max(a, z));
    }
    if (Math.abs(dy) >= 1e-9) {
      const a = (b.y - p.y) / dy,
        z = (b.y + b.h - p.y) / dy;
      near = Math.max(near, Math.min(a, z));
      far = Math.min(far, Math.max(a, z));
    }
    if (near <= far) length = near;
  }
  return length;
}
function inArc(
  p: Point,
  facing: number,
  t: Point,
  reach: number,
  cover: readonly Box[],
) {
  const d = distance(p, t);
  if (d > reach) return false;
  const angle = direction(p, t);
  return (
    (d < 2 || Math.cos(angle - facing) >= 0.45) &&
    clearLength(p, angle, d, cover) >= d
  );
}
function engage(c: Combat, npc: CombatPerson, reaction: Reaction) {
  let f = c.residents.get(npc.id);
  if (!f) {
    f = { hp: npc.hp ?? 100, readyAt: c.time + 0.38, reaction, until: 0 };
    c.residents.set(npc.id, f);
  }
  if (f.hp > 0) {
    f.reaction = reaction;
    f.until = c.time + (reaction === 'flee' ? 3 : 8);
  }
  return f;
}
export function displaceDriver(
  c: Combat,
  vehicle: { id: string; kind: string },
  at: Point,
  car: Point,
) {
  let hash = 0;
  for (const letter of vehicle.id)
    hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  const officer = vehicle.kind === 'patrol';
  const reaction = officer
    ? 'fight'
    : (['flee', 'chase', 'fight'] as const)[hash % 3];
  const driver: CombatPerson = {
    id: 'driver:' + vehicle.id,
    ...at,
    speed: 0,
    facing: direction(at, car),
    role: officer ? 'officer' : 'civilian',
    temperament: reaction === 'fight' ? 'fight' : 'flee',
  };
  const f = engage(c, driver, reaction);
  f.displaced = true;
  pose(f, 'hurt', driver.facing, c.time, 0.24);
  const line =
    reaction === 'fight'
      ? 'The driver fights back!'
      : reaction === 'chase'
        ? 'The driver gives chase!'
        : 'The driver runs away!';
  return { driver, line };
}
function wound(
  c: Combat,
  f: Fighter,
  damage: number,
  at: Point,
  facing: number,
  downTime: number,
) {
  f.hp = Math.max(0, f.hp - damage);
  f.strike = undefined;
  if (!f.hp) {
    const down = f.motion;
    if (down?.action === 'down' && c.time < down.end)
      down.end = c.time + downTime;
    else pose(f, 'down', facing, c.time, downTime);
  } else if (f.motion?.action !== 'down' || c.time >= f.motion.end)
    pose(f, 'hurt', facing, c.time, 0.19);
  f.readyAt = Math.max(f.readyAt, c.time + 0.26);
  const point = { x: at.x, y: at.y };
  c.effects.push({ kind: 'impact', from: point, to: point, life: 0.15 });
}
export const canAct = (c: Combat) =>
  c.player.hp > 0 &&
  !(c.player.motion?.action === 'down' && c.time < c.player.motion.end);

export function knockDown(
  c: Combat,
  point: Point,
  speed: number,
  facing: number,
  npc?: CombatPerson,
) {
  if (!npc && (!canAct(c) || c.time < c.player.safeUntil)) return false;
  const resident = npc ? engage(c, npc, 'flee') : undefined;
  const f = resident ?? c.player;
  if (!f.hp || (f.motion?.action === 'down' && c.time < f.motion.end))
    return false;
  if (resident) resident.roadInjury = true;
  const hurt = Math.min(80, Math.round(speed * 0.36));
  wound(c, f, hurt, point, facing, npc ? bodySeconds : 3);
  if (npc) npc.hp = f.hp;
  if (f.hp) pose(f, 'down', facing, c.time, 1.4);
  if (!npc) c.player.safeUntil = c.time + 1.8;
  return true;
}
function playerContact(
  c: Combat,
  player: Point,
  weapon: Weapon,
  facing: number,
  people: readonly CombatPerson[],
  map: Ground,
) {
  const { reach, damage } = moves[weapon];
  let nearest =
    weapon === 'pistol'
      ? clearLength(player, facing, reach, map.cover)
      : Infinity;
  let hit: CombatPerson | undefined;
  const ux = Math.cos(facing),
    uy = Math.sin(facing);
  for (const npc of people) {
    if (c.residents.get(npc.id)?.hp === 0) continue;
    if (weapon === 'pistol') {
      const dx = npc.x - player.x,
        dy = npc.y - player.y;
      const ahead = dx * ux + dy * uy,
        side = Math.abs(dx * uy - dy * ux);
      if (side > 8) continue;
      const halfChord = Math.sqrt(64 - side * side);
      if (ahead + halfChord < 0) continue;
      const entry = Math.max(0, ahead - halfChord);
      if (entry >= nearest) continue;
      nearest = entry;
    } else {
      const d = distance(player, npc);
      if (d >= nearest || !inArc(player, facing, npc, reach, map.cover))
        continue;
      nearest = d;
    }
    hit = npc;
  }
  if (weapon === 'pistol')
    c.effects.push({
      kind: 'trace',
      from: { ...player },
      to: along(player, facing, nearest),
      life: 0.12,
    });
  if (hit) {
    const f = engage(c, hit, hit.temperament);
    wound(c, f, damage, hit, hit.facing, bodySeconds);
    hit.hp = f.hp;
  }
  if (!hit && weapon !== 'pistol') return;
  for (const npc of people) {
    if (npc === hit || c.residents.has(npc.id)) continue;
    const d = distance(player, npc);
    if (d > (weapon === 'pistol' ? 145 : 67)) continue;
    if (clearLength(player, direction(player, npc), d, map.cover) < d) continue;
    engage(c, npc, npc.role === 'officer' ? 'fight' : 'flee');
  }
}

function moveResident(
  npc: CombatPerson,
  facing: number,
  speed: number,
  dt: number,
  map: Ground,
) {
  // A glancing obstruction should make a resident turn, not step into water.
  const side = Math.sin(npc.facing - facing) >= 0 ? 1 : -1;
  for (const turn of [0, 0.52, -0.52, 1.05, -1.05, 1.57, -1.57]) {
    const a = facing + side * turn;
    const to = along(npc, a, speed * dt);
    if (!map.canStand(to)) continue;
    npc.x = to.x;
    npc.y = to.y;
    npc.speed = speed;
    npc.facing = a;
    return;
  }
}
function stepResident(
  c: Combat,
  s: Player,
  npc: CombatPerson,
  f: Engaged,
  dt: number,
  map: Ground,
) {
  npc.speed = 0;
  if (!f.hp) return;
  if (f.motion?.action === 'down' && c.time < f.motion.end) return;
  if (
    (s.driving && !f.displaced && !f.roadInjury) ||
    !c.player.hp ||
    c.time >= f.until
  ) {
    c.residents.delete(npc.id);
    return;
  }
  let target = s.person;
  if (s.driving) {
    const { x, y, a } = s.car;
    const projection = (npc.x - x) * Math.cos(a) + (npc.y - y) * Math.sin(a);
    target = along(s.car, a, Math.max(-11, Math.min(11, projection)));
  }
  if (distance(target, npc) > 270) {
    c.residents.delete(npc.id);
    return;
  }
  if (f.strike && c.time >= f.strike.at) {
    if (
      c.time >= c.player.safeUntil &&
      inArc(npc, f.strike.facing, target, moves.fists.reach, map.cover)
    ) {
      wound(c, c.player, 15, target, s.facing, 2);
      if (s.driving && !c.player.hp) s.car.v = 0;
      c.player.safeUntil = c.time + 0.64;
    }
    f.strike = undefined;
  }
  if (f.motion && c.time < f.motion.end) return;
  const facing = direction(npc, target);
  if (f.reaction === 'flee') {
    moveResident(npc, facing + Math.PI, f.roadInjury ? 46 : 99, dt, map);
  } else if (!inArc(npc, facing, target, 22, map.cover)) {
    moveResident(npc, facing, 84, dt, map);
  } else {
    npc.facing = facing;
    if (f.reaction === 'chase' || c.time < f.readyAt) return;
    // A defender commits to a direction; walking away before contact dodges it.
    pose(f, 'punch', facing, c.time, 0.5);
    f.strike = { at: c.time + 0.22, weapon: 'fists', facing };
    f.readyAt = c.time + 1;
  }
}

/** Run on a fixed sim tick before ambient routes. Engaged residents are moved here. */
export function stepCombat(
  c: Combat,
  s: Player,
  people: CombatPerson[],
  input: Controls,
  dt: number,
  map: Ground = ground,
) {
  if (dt <= 0) return;
  c.time += dt;
  for (let i = c.effects.length - 1; i >= 0; i--) {
    c.effects[i].life -= dt;
    if (c.effects[i].life <= 0) c.effects.splice(i, 1);
  }

  if (c.gameOver) return;
  const f = c.player;
  if (!f.hp && c.time >= f.motion!.end) {
    f.hp = 100;
    f.motion = undefined;
    f.readyAt = f.safeUntil = c.time + 0.65;
  }
  if (s.driving) {
    f.strike = undefined;
    if (f.hp) f.motion = undefined;
  } else if (canAct(c)) {
    if (input.attack && c.time >= f.readyAt) {
      if (input.aim && distance(s.person, input.aim) > 1)
        s.facing = direction(s.person, input.aim);
      if (
        c.weapon !== 'pistol' ||
        (c.inventory.hasPistol && c.inventory.rounds > 0)
      ) {
        if (c.weapon === 'pistol') c.inventory.rounds--;
        swing(f, c.weapon, s.facing, c.time);
      } else
        s.note =
          'No rounds. Collect a police pistol or switch to fists or club.';
    }
    if (f.motion && c.time < f.motion.end) s.facing = f.motion.facing;
    if (f.strike && c.time >= f.strike.at) {
      playerContact(c, s.person, f.strike.weapon, f.strike.facing, people, map);
      f.strike = undefined;
    }
  }
  for (const [id, resident] of c.residents) {
    const index = people.findIndex((p) => p.id === id);
    const npc = people[index];
    if (npc && !resident.hp && c.time >= resident.motion!.end) {
      c.drops.push({
        x: npc.x,
        y: npc.y,
        kind: npc.role === 'officer' ? 'pistol' : 'cash',
        readyAt: c.time + 0.35,
      });
      people.splice(index, 1);
      c.residents.delete(id);
    } else if (npc) stepResident(c, s, npc, resident, dt, map);
    else c.residents.delete(id);
  }
  if (s.driving || !canAct(c)) return;
  for (let i = c.drops.length - 1; i >= 0; i--) {
    const drop = c.drops[i];
    const d = distance(s.person, drop);
    if (c.time < drop.readyAt || d > 19) continue;
    if (clearLength(s.person, direction(s.person, drop), d, map.cover) < d)
      continue;
    if (drop.kind === 'cash') {
      c.inventory.cash += cashDrop;
      s.note = 'Picked up $' + cashDrop + '.';
    } else {
      const first = !c.inventory.hasPistol;
      if (first) c.weapon = 'pistol';
      c.inventory.hasPistol = true;
      c.inventory.rounds += pistolRounds;
      s.note = first
        ? 'Pistol equipped · ' +
          pistolRounds +
          ' rounds. Press G or click to fire.'
        : 'Pistol pickup · +' + pistolRounds + ' rounds.';
    }
    c.drops.splice(i, 1);
  }
}
