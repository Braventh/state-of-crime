import type Phaser from 'phaser';
import { CharacterView } from './characters.ts';
import {
  aboard,
  cargo,
  focus,
  walking,
  type Tide,
  type Soundings,
} from './tideRun.ts';
import type { Point } from './world.ts';
import { landforms, rescueIsland, skiffPiers } from './world.ts';

type Ink = Phaser.GameObjects.Graphics;
export function soundChart(c: CanvasRenderingContext2D, s: Tide, m: Soundings) {
  const w = c.canvas.width,
    h = c.canvas.height,
    right = rescueIsland.x + rescueIsland.w + 70,
    bottom = rescueIsland.y + rescueIsland.h + 36,
    sx = w / (right - 250),
    sy = h / (bottom - 460);
  const px = (p: Point) => (p.x - 250) * sx,
    py = (p: Point) => (p.y - 460) * sy;
  c.fillStyle = '#255259';
  c.fillRect(0, 0, w, h);
  for (const b of landforms) {
    if (b.x > right || b.x + b.w < 250 || b.y + b.h < 460 || b.y > bottom)
      continue;
    c.beginPath();
    b.coast.forEach((p, i) =>
      i ? c.lineTo(px(p), py(p)) : c.moveTo(px(p), py(p)),
    );
    c.closePath();
    c.fillStyle = '#809a79';
    c.fill();
  }
  c.fillStyle = '#d9bc88';
  for (const b of [skiffPiers.spool, skiffPiers.pelican])
    c.fillRect(px(b), py(b), Math.max(1, b.w * sx), Math.max(1, b.h * sy));
  const path = [
    m.launch,
    ...m.drops,
    m.meet,
    m.approach,
    m.moor,
    m.pier,
    m.pilot,
  ];
  c.beginPath();
  path.forEach((p, i) => (i ? c.lineTo(px(p), py(p)) : c.moveTo(px(p), py(p))));
  c.strokeStyle = '#86b6ae';
  c.setLineDash([2, 2]);
  c.stroke();
  c.setLineDash([]);
  const goal = focus(s, m);
  c.fillStyle = '#ffd07f';
  c.fillRect(px(goal) - 2, py(goal) - 2, 5, 5);
  c.save();
  c.translate(px(s), py(s));
  c.rotate(s.a);
  c.beginPath();
  c.moveTo(5, 0);
  c.lineTo(-3, -3);
  c.lineTo(-3, 3);
  c.closePath();
  c.fillStyle = '#fff5df';
  c.fill();
  c.restore();
}
const dark = 0x183535,
  ivory = 0xffe5b2,
  lime = 0x92f6cc,
  red = 0xe46f54,
  navy = 0x234c5c;
function poly(g: Ink, color: number, xy: number[]) {
  g.fillStyle(color).beginPath().moveTo(xy[0], xy[1]);
  for (let i = 2; i < xy.length; i += 2) g.lineTo(xy[i], xy[i + 1]);
  g.closePath().fillPath();
}
function head(g: Ink, x: number, y: number, coat: number) {
  g.fillStyle(dark)
    .fillEllipse(x - 1, y + 1, 9, 8)
    .fillStyle(coat)
    .fillRect(x - 4, y - 3, 6, 7)
    .fillStyle(0xb77c58)
    .fillCircle(x + 1, y - 1, 3)
    .fillStyle(dark)
    .fillRect(x - 2, y - 4, 4, 3);
}
function hull(
  g: Ink,
  p: Point,
  a: number,
  v: number,
  t: number,
  deck = true,
  cans = 0,
) {
  g.save().translateCanvas(p.x, p.y).rotateCanvas(a);
  if (v > 4) {
    const len = Math.min(50, v * 0.32);
    for (const side of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const z = (t * 1.8 + j / 4) % 1;
        g.lineStyle(2, 0xd0efd6, (1 - z) * 0.7).lineBetween(
          -18 - z * len,
          side * (7 + z * 10),
          -23 - z * len,
          side * (8 + z * 11),
        );
      }
  }
  poly(g, dark, [-21, -10, 8, -11, 22, -4, 26, 0, 22, 5, 8, 11, -21, 10]);
  poly(g, deck ? 0xe6b887 : 0x7d8c8d, [-19, -8, 8, -9, 23, 0, 8, 9, -19, 8]);
  poly(g, deck ? 0x995e46 : 0x514f5a, [-16, -6, 8, -7, 17, 0, 8, 7, -16, 6]);
  g.fillStyle(dark)
    .fillRect(-23, -4, 6, 9)
    .fillStyle(ivory)
    .fillRect(-23, -3, 3, 6);
  g.fillStyle(navy)
    .fillRect(3, -7, 3, 14)
    .fillStyle(0xb8ded2)
    .fillRect(4, -5, 2, 10);
  head(g, 0, -3, red);
  if (deck) {
    head(g, -9, 3, lime);
    for (let i = 0; i < cans; i++)
      g.fillStyle(0xf6bf65).fillRect(-15 + i * 4, -6, 3, 5);
  }
  g.restore();
}
function plane(g: Ink, p: Point, a: number, height: number, t: number) {
  g.fillStyle(0x183c45, 0.25).fillEllipse(
    p.x + 4 + height * 0.4,
    p.y + 4,
    34,
    18,
  );
  g.save()
    .translateCanvas(p.x, p.y - height)
    .rotateCanvas(a);
  g.fillStyle(dark)
    .fillRoundedRect(-13, -11, 30, 5, 2)
    .fillRoundedRect(-13, 6, 30, 5, 2)
    .fillStyle(0xe8b67c)
    .fillRect(-11, -10, 24, 2)
    .fillRect(-11, 7, 24, 2);
  poly(
    g,
    navy,
    [
      -20, -2, -17, -13, -13, -13, -12, -3, 0, -4, -4, -24, 2, -27, 10, -4, 19,
      -4, 24, 0, 18, 5, 10, 4, 2, 27, -4, 24, 0, 4, -13, 3, -17, 13, -20, 12,
      -18, 2,
    ],
  );
  poly(
    g,
    ivory,
    [
      -16, -2, 3, -3, -1, -23, 2, -24, 9, -3, 18, -3, 22, 0, 17, 3, 9, 3, 2, 24,
      -1, 23, 3, 3, -16, 2,
    ],
  );
  g.fillStyle(red)
    .fillRect(-2, -21, 5, 4)
    .fillRect(-2, 18, 5, 4)
    .fillRect(-18, -3, 6, 6);
  g.fillStyle(navy)
    .fillRect(8, -3, 5, 6)
    .lineStyle(2, ivory)
    .lineBetween(22, -8 * Math.cos(t * 26), 22, 8 * Math.cos(t * 26));
  g.restore();
}
function crate(g: Ink, p: Point, t: number) {
  const y = p.y + 2 * Math.sin(t * 3);
  g.lineStyle(1, ivory, 0.7).strokeEllipse(
    p.x,
    p.y + 2,
    23 + 3 * Math.sin(t * 3),
    9,
  );
  g.fillStyle(dark)
    .fillRect(p.x - 7, y - 7, 15, 10)
    .fillStyle(0xfcaa4f)
    .fillRect(p.x - 6, y - 6, 12, 7)
    .fillStyle(ivory)
    .fillRect(p.x - 1, y - 6, 3, 7);
}
export class TideView {
  g: Ink;
  skipper: CharacterView;
  pilot: CharacterView;
  label: Phaser.GameObjects.Text;
  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(12000);
    this.skipper = new CharacterView(scene, 'player');
    this.pilot = new CharacterView(scene, 'courier');
    this.label = scene.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#fff1d0',
        backgroundColor: '#143237',
        padding: { x: 4, y: 2 },
      })
      .setOrigin(0.5, 1)
      .setDepth(12002);
  }
  hide() {
    this.g.clear();
    this.skipper.hide();
    this.pilot.hide();
    this.label.setVisible(false);
  }
  draw(s: Tide, m: Soundings, reduced: boolean) {
    const g = this.g.clear(),
      goal = focus(s, m),
      t = reduced ? 0 : s.clock;
    if (!walking(s.leg)) this.skipper.hide();
    if (!walking(s.leg) && s.leg !== 'berth') this.pilot.hide();
    const d = Math.hypot(goal.x - s.x, goal.y - s.y),
      angle = Math.atan2(goal.y - s.y, goal.x - s.x);
    const progress =
      (s.leg === 'release' && s.working) ||
      (s.leg.startsWith('splash') && s.work > 0);
    const color = walking(s.leg) ? lime : 0xffcc70;
    const r =
      s.leg === 'flight'
        ? 51
        : s.leg === 'meeting' || s.leg === 'berth'
          ? 42
          : walking(s.leg)
            ? 19
            : 26;
    g.lineStyle(3, dark, 0.8)
      .strokeEllipse(goal.x, goal.y, 2 * r, r)
      .lineStyle(2, color)
      .strokeEllipse(goal.x, goal.y, 2 * r - 3, r - 3);
    if (d > 92) {
      g.save()
        .translateCanvas(s.x + Math.cos(angle) * 66, s.y + Math.sin(angle) * 66)
        .rotateCanvas(angle);
      poly(g, dark, [-7, -8, 10, 0, -7, 8, -3, 0]);
      poly(g, color, [-4, -5, 7, 0, -4, 5, 0, 0]);
      g.restore();
    }
    if (s.leg.startsWith('splash')) {
      plane(g, s.plane, s.airA, 13, t);
      if (s.dropped)
        crate(g, { x: goal.x, y: goal.y - Math.max(0, 0.3 - s.age) * 30 }, t);
    } else if (s.leg === 'meeting') {
      plane(g, s.plane, s.airA, 2, t);
      hull(g, { x: m.meet.x + 25, y: m.meet.y + 19 }, 0.2, 0, t, false);
    } else if (s.leg === 'inlet' && s.age < 5) {
      const z = Math.min(1, s.age / 4);
      hull(
        g,
        { x: m.meet.x + 25 + z * 193, y: m.meet.y + 19 + z * 84 },
        0.4,
        105,
        t,
        false,
      );
      plane(
        g,
        {
          x: m.meet.x + z * (m.moor.x - m.meet.x),
          y: m.meet.y + z * (m.moor.y - m.meet.y),
        },
        -0.55,
        8,
        t,
      );
    }
    if (
      s.leg === 'meeting' ||
      s.leg === 'inlet' ||
      s.leg === 'berth' ||
      walking(s.leg)
    ) {
      const drift =
        s.leg === 'meeting'
          ? 0
          : s.leg === 'inlet'
            ? Math.min(1, s.age / 3)
            : 1;
      const bx = m.meet.x + 44 + (m.moor.x - 20 - m.meet.x) * drift,
        by = m.meet.y - 22 + (m.moor.y - 7 - m.meet.y) * drift;
      g.save()
        .translateCanvas(bx, by)
        .rotateCanvas(-0.25 - drift * 0.5);
      g.fillStyle(dark)
        .fillRoundedRect(-21, -9, 43, 18, 4)
        .fillStyle(0x748786)
        .fillRect(-18, -7, 36, 14);
      for (const x of [-13, -3, 7])
        g.fillStyle(0xb3d3d0)
          .fillRect(x, -5, 8, 10)
          .fillStyle(ivory)
          .fillRect(x, -5, 7, 2);
      g.restore();
    }
    if (walking(s.leg) || s.leg === 'berth') {
      plane(g, { x: m.moor.x + 5, y: m.moor.y - 15 }, Math.PI, 0, t);
      const p = s.leg === 'escort' ? s.pilot : m.pilot;
      this.pilot.draw(p.x, p.y, Math.atan2(s.y - p.y, s.x - p.x));
      if (s.leg !== 'escort') {
        const h = s.working ? Math.min(1, s.work / 1.35) : 0;
        g.fillStyle(dark)
          .fillRect(p.x - 13, p.y - 19 - h * 15, 27, 7)
          .lineStyle(2, red)
          .lineBetween(
            p.x - 14,
            p.y - 16 - h * 15,
            p.x + 14,
            p.y - 16 - h * 15,
          );
      }
    }
    if (s.leg === 'flight')
      plane(g, s, s.a, 8 + Math.min(15, s.speed * 0.09), t);
    else if (aboard(s.leg)) hull(g, s, s.a, s.speed, t, true, cargo(s.leg));
    else if (walking(s.leg)) {
      hull(g, { x: m.moor.x, y: m.moor.y + 14 }, -0.3, 0, t);
      const tracer = s.duel.flash;
      const face = tracer
        ? Math.atan2(tracer.to.y - s.y, tracer.to.x - s.x)
        : s.a;
      this.skipper.draw(
        s.x,
        s.y,
        face,
        tracer ? { action: 'shoot', phase: 1 - tracer.t / 0.16 } : undefined,
        s.speed > 100,
      );
    }
    if (s.leg === 'yard') {
      for (const [i, rat] of s.duel.rats.entries()) {
        const { x, y } = rat;
        if (!rat.hp) {
          if (rat.hit)
            g.lineStyle(3, ivory, rat.hit / 0.35).strokeCircle(
              x,
              y - 8,
              18 - 20 * rat.hit,
            );
          continue;
        }
        const bob = reduced ? 0 : Math.sin(t * 6 + i) * 1.5;
        g.fillStyle(dark, 0.35).fillEllipse(x, y, 20, 7);
        g.fillStyle(dark)
          .fillRect(x - 6, y - 11, 5, 12)
          .fillRect(x + 2, y - 11, 5, 12);
        g.fillStyle(rat.hit ? ivory : 0xb54f56).fillRoundedRect(
          x - 9,
          y - 22 + bob,
          19,
          15,
          4,
        );
        g.fillStyle(0xd98b69)
          .fillCircle(x, y - 23 + bob, 8)
          .fillStyle(dark)
          .fillRect(x - 7, y - 26 + bob, 15, 5);
        g.fillStyle(0xffe491)
          .fillRect(x - 4, y - 25 + bob, 3, 2)
          .fillRect(x + 2, y - 25 + bob, 3, 2);
        g.fillStyle(0x34434a)
          .fillTriangle(
            x - 7,
            y - 27 + bob,
            x - 9,
            y - 35 + bob,
            x - 1,
            y - 29 + bob,
          )
          .fillTriangle(
            x + 8,
            y - 27 + bob,
            x + 9,
            y - 35 + bob,
            x + 1,
            y - 29 + bob,
          );
        g.fillStyle(dark)
          .fillRect(x - 9, y - 41, 19, 4)
          .fillStyle(0xff8d77)
          .fillRect(x - 8, y - 40, rat.hp * 8, 2);
      }
      for (const b of s.duel.pops)
        g.lineStyle(2, 0xff8d88)
          .strokeCircle(b.x, b.y - 6, 5)
          .fillStyle(ivory)
          .fillCircle(b.x, b.y - 6, 2);
      if (s.duel.safe > 0)
        g.lineStyle(2, red, 0.65).strokeEllipse(s.x, s.y, 24, 13);
    }
    const f = s.duel.flash;
    if (f)
      g.lineStyle(2, 0xffefaa, Math.min(1, f.t * 9))
        .lineBetween(f.from.x, f.from.y - 9, f.to.x, f.to.y - 9)
        .fillStyle(ivory)
        .fillCircle(f.to.x, f.to.y - 9, 3);
    if (progress) {
      const pct = Math.min(1, s.work / (walking(s.leg) ? 1.35 : 0.65));
      g.fillStyle(dark)
        .fillRect(goal.x - 16, goal.y - 29, 32, 5)
        .fillStyle(lime)
        .fillRect(goal.x - 15, goal.y - 28, 30 * pct, 3);
    }
    const caption = s.leg.startsWith('splash')
      ? s.dropped
        ? 'SLOW · KIT ON DECK'
        : 'AIR DROP'
      : s.leg === 'meeting'
        ? 'TIN BELL BUYER'
        : s.leg === 'yard'
          ? 'REEL RAT'
          : s.leg === 'release'
            ? 'MARL · SHUTTER'
            : s.leg === 'escort'
              ? 'FLOATPLANE'
              : s.leg === 'flight'
                ? 'PELICAN · LAND'
                : s.leg === 'berth'
                  ? 'SPOOL DOCK'
                  : 'CHANNEL';
    this.label
      .setText(caption)
      .setPosition(goal.x, goal.y - r / 2 - 9)
      .setVisible(true);
  }
  destroy() {
    this.g.destroy();
    this.label.destroy();
    this.skipper.destroy();
    this.pilot.destroy();
  }
}
