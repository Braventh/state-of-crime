import type Phaser from 'phaser';
import { CELL, carFrame } from './coupe.ts';
import {
  burnSeconds,
  inStreetView,
  type Wreck,
  type Viewport,
} from './street.ts';
import type { Point } from './world.ts';

type Graphics = Phaser.GameObjects.Graphics;

// Sample a staggered plume on the scene clock; no per-particle timers or objects to retire.
export function drawSmoke(
  g: Graphics,
  at: Point,
  time: number,
  heavy: boolean,
  driftX = 0,
  driftY = 0,
) {
  const count = heavy ? 5 : 4;
  for (let i = count - 1; i >= 0; i--) {
    const u = (time * 0.8 + i / count) % 1;
    const x = at.x + u * (7 + driftX) + u * Math.sin(u * 7 + i * 2) * 3;
    const y = at.y - u * ((heavy ? 30 : 21) - driftY);
    const r = 2 + u * (heavy ? 6 : 4);
    g.fillStyle(
      heavy ? 0x41424a : 0x777e80,
      0.75 * Math.sin(Math.PI * u),
    ).fillCircle(Math.round(x), Math.round(y), r);
  }
}

export function drawFire(
  g: Graphics,
  at: Point,
  angle: number,
  time: number,
  strength = 1,
) {
  const cs = Math.cos(angle),
    sn = Math.sin(angle);
  for (const d of [-8, 2, 13]) {
    const x = at.x + cs * d,
      y = at.y + sn * d * 0.88 - 5;
    const wave = Math.sin(time * 8 + d);
    const h = (11 + 4 * wave) * strength;
    g.fillStyle(0xc9502d, 0.94).fillTriangle(
      x - 6,
      y,
      x + 5,
      y + 1,
      x + 2 * wave,
      y - h - 3,
    );
    g.fillStyle(0xffa546).fillTriangle(
      x - 4,
      y,
      x + 4,
      y,
      x - 1 - wave,
      y - h * 0.72,
    );
    g.fillStyle(0xffdc82).fillTriangle(x - 2, y, x + 2, y, x + 1, y - h * 0.35);
  }
  drawSmoke(g, { x: at.x + 3 * cs, y: at.y - 13 }, time, true);
}

type Remains = {
  body: Phaser.GameObjects.Image;
  fire: Graphics;
  texture: string;
};
export class WreckView {
  private active = new Map<Wreck, Remains>();
  private serial = 0;
  private scene: Phaser.Scene;
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private create(w: Wreck): Remains {
    const scene = this.scene,
      texture = 'burnt:' + this.serial++;
    const sheet = scene.textures.createCanvas(texture, CELL, CELL)!;
    sheet.drawFrame(
      w.kind === 'coupe' ? 'coupe' : 'traffic:' + w.kind,
      carFrame(w.a),
      0,
      0,
      false,
    );
    const ctx = sheet.context,
      pixels = ctx.getImageData(0, 0, CELL, CELL);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const p = pixels.data;
      if (!p[i + 3]) continue;
      const ash = Math.round(
        13 + 0.43 * (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]),
      );
      p[i] = ash + 6;
      p[i + 1] = ash;
      p[i + 2] = ash - 2;
    }
    ctx.putImageData(pixels, 0, 0);
    sheet.refresh();
    return {
      texture,
      body: scene.add.image(w.x, w.y, texture).setDepth(w.y),
      fire: scene.add
        .graphics()
        .setPosition(w.x, w.y)
        .setDepth(w.y + 0.1),
    };
  }

  private remove(w: Wreck, v: Remains) {
    v.body.destroy();
    v.fire.destroy();
    this.scene.textures.remove(v.texture);
    this.active.delete(w);
  }
  draw(wrecks: Wreck[], view: Viewport, reduced: boolean) {
    for (const [w, v] of this.active)
      if (!wrecks.includes(w)) this.remove(w, v);
    for (const w of wrecks) {
      const visible = inStreetView(w, view, 64);
      let v = this.active.get(w);
      if (!v) {
        if (!visible) continue;
        v = this.create(w);
        this.active.set(w, v);
      }
      v.body.setVisible(visible);
      v.fire.setVisible(visible);
      if (!visible) continue;
      const alpha = Math.min(1, w.life / 0.65);
      v.body.setAlpha(alpha);
      v.fire.clear().setAlpha(alpha);
      const age = reduced ? 0.45 : Math.floor((burnSeconds - w.life) * 12) / 12;
      drawFire(
        v.fire,
        { x: 0, y: 0 },
        w.a,
        age + Math.abs(w.x % 1),
        Math.min(1, 0.25 + w.life / 1.5),
      );
    }
  }
  destroy() {
    for (const [w, v] of this.active) this.remove(w, v);
  }
}
