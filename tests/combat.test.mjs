import test from 'node:test';
import assert from 'node:assert/strict';
import {
  freshCombat,
  stepCombat,
  isEngaged,
  combatPose,
} from '../src/combat.ts';

const openStreet = { cover: [], canStand: () => true };
const resident = (id, x, y = 0, temperament = 'flee', role = 'civilian') => ({
  id,
  x,
  y,
  facing: 0,
  speed: 35,
  role,
  temperament,
});
function street(people, map = openStreet) {
  const c = freshCombat(),
    s = { person: { x: 0, y: 0 }, driving: false, facing: 0 };
  const tick = (n = 1, input = { attack: false }) => {
    for (let i = 0; i < n; i++) stepCombat(c, s, people, input, 1 / 60, map);
  };
  const attack = (weapon, aim) => {
    c.weapon = weapon;
    tick(1, { attack: true, aim });
  };
  return { c, s, tick, attack };
}

test('punch has a windup, hits the nearest person in its forward arc once', () => {
  const { c, tick, attack } = street([
    resident('other', 22, 3),
    resident('target', 17),
    resident('behind', -4),
  ]);
  attack('fists');
  assert.deepEqual(combatPose(c), { action: 'punch', facing: 0, phase: 0 });
  assert.equal(c.residents.size, 0);
  tick(10);
  assert.equal(c.residents.get('target').hp, 74);
  assert.equal(combatPose(c, 'target').action, 'hurt');
  assert.equal(c.residents.get('behind').hp, 100);
  assert.equal(c.residents.get('other').hp, 100);
  tick(10, { attack: true });
  assert.equal(
    c.residents.get('target').hp,
    74,
    'held attack respects cooldown',
  );
});

test('club reaches beyond fists; switching gear mid-swing does not change the committed move', () => {
  const { c, tick, attack } = street([resident('target', 36)]);
  attack('fists');
  tick(24);
  assert.equal(c.residents.size, 0);
  attack('club');
  c.weapon = 'pistol';
  assert.equal(combatPose(c).action, 'swing');
  tick(15, { attack: true });
  assert.equal(c.residents.get('target').hp, 60);
  assert.ok(!c.effects.some((e) => e.kind === 'trace'));
});

test('aimed shot chooses first hit along the ray and exposes a short-lived trace', () => {
  const { c, s, attack, tick } = street([
    resident('far', 0, 106),
    resident('off-axis', 13, 22),
    resident('near', 0, 58),
  ]);
  attack('pistol', { x: 0, y: 200 });
  assert.equal(s.facing, Math.PI / 2);
  assert.equal(combatPose(c).action, 'shoot');
  assert.equal(c.residents.get('near').hp, 52);
  assert.equal(c.residents.get('far').hp, 100);
  assert.equal(c.residents.get('off-axis').hp, 100);
  const trace = c.effects.find((e) => e.kind === 'trace');
  assert.deepEqual(trace.from, s.person);
  assert.equal(trace.to.y, 50);
  s.person.y = -20;
  assert.equal(trace.from.y, 0);
  tick(12);
  assert.equal(c.effects.length, 0);
});

test('a shot starting inside a resident hits them before anyone farther down the ray', () => {
  const { c, attack } = street([
    resident('far', 60),
    resident('behind', -9),
    resident('overlap', -4),
  ]);
  attack('pistol');
  assert.equal(c.residents.get('overlap').hp, 52);
  assert.equal(c.residents.get('behind').hp, 100);
  assert.equal(c.residents.get('far').hp, 100);
});

test('punches, swings, shots and witness sight lines respect a strip of cover', () => {
  for (const weapon of ['fists', 'club', 'pistol']) {
    const { c, tick, attack } = street([resident('hidden', 0, -24)], {
      ...openStreet,
      cover: [{ x: -20, y: -13, w: 40, h: 1 }],
    });
    attack(weapon, { x: 0, y: -100 });
    if (weapon === 'pistol') assert.equal(c.effects[0].to.y, -12);
    tick(20);
    assert.equal(c.residents.size, 0, weapon);
  }
});

test('fleeing respects walkability and releases route control without moving the resident home', () => {
  const npc = resident('walker', 19),
    bystander = resident('distant', 0, 400);
  const { c, attack, tick } = street([npc, bystander], {
    cover: [],
    canStand: (p) => p.x < 45,
  });
  attack('fists');
  tick(55);
  assert.equal(c.residents.get('walker').reaction, 'flee');
  assert.ok(npc.x > 20 && npc.x < 45);
  assert.ok(Math.abs(npc.y) > 1, 'turns at an obstruction');
  assert.deepEqual(bystander, resident('distant', 0, 400));
  tick(185);
  assert.equal(isEngaged(c, 'walker'), false);
  assert.ok(npc.x !== 19 || npc.y !== 0);
});

test('a bold resident fights back; a visible patrol officer responds and a witness runs', () => {
  const { c, attack, tick } = street([
    resident('bold', 20, 0, 'fight'),
    resident('witness', -12),
    resident('patrol', 45, 0, 'fight', 'officer'),
    resident('elsewhere', 320),
  ]);
  attack('fists');
  tick(12);
  assert.equal(c.residents.get('bold').reaction, 'fight');
  assert.equal(c.residents.get('patrol').reaction, 'fight');
  assert.equal(c.residents.get('witness').reaction, 'flee');
  assert.equal(isEngaged(c, 'elsewhere'), false);
  tick(60);
  assert.ok(c.player.hp < 100 && c.player.hp > 0);
});

test('NPCs telegraph a counter that the player can dodge', () => {
  const { c, s, tick, attack } = street([resident('fighter', 23, 0, 'fight')]);
  attack('fists');
  tick(15);
  for (let n = 0; n < 60 && combatPose(c, 'fighter')?.action !== 'punch'; n++)
    tick();
  assert.equal(combatPose(c, 'fighter').action, 'punch');
  s.person.y = 48;
  tick(20);
  assert.equal(c.player.hp, 100);
});

test('knockdown prevents more hits or movement, then releases the resident for the street sim', () => {
  const npc = resident('fighter', 20, 0, 'fight');
  const { c, tick, attack } = street([npc]);
  for (let n = 0; n < 3; n++) {
    attack('pistol', npc);
    tick(28);
  }
  assert.equal(combatPose(c, npc.id).action, 'down');
  const resting = { ...npc };
  tick(35, { attack: true });
  assert.deepEqual(resting, npc);
  assert.equal(c.residents.get(npc.id).hp, 0);
  tick(240);
  assert.equal(isEngaged(c, npc.id), false);
});

test('player can lose an encounter and get back up; nearby fighters break off', () => {
  const { c, tick, attack } = street([
    resident('officer', 18, 0, 'fight', 'officer'),
  ]);
  attack('fists');
  for (let i = 0; i < 480 && c.player.hp; i++) tick();
  assert.equal(c.player.hp, 0);
  assert.equal(combatPose(c).action, 'down');
  tick(80, { attack: true });
  assert.equal(combatPose(c).action, 'down');
  assert.equal(c.residents.size, 0);
  tick(100);
  assert.equal(c.player.hp, 100);
  assert.equal(combatPose(c), undefined);
});

test('entering the car cancels pending contact and never attacks while driving', () => {
  const { c, s, tick, attack } = street([resident('walker', 19)]);
  attack('club');
  s.driving = true;
  c.weapon = 'pistol';
  tick(120, { attack: true });
  assert.equal(c.residents.size, 0);
  assert.equal(c.effects.length, 0);
  assert.equal(combatPose(c), undefined);
});
