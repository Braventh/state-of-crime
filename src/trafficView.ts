import type Phaser from 'phaser';
import { carFrame, CELL, COLS, HEADINGS, paintCoupeSheet } from './coupe.ts';
import {
  inStreetView,
  type Street,
  type TrafficKind,
  type Viewport,
} from './street.ts';

const textureKeys: Record<TrafficKind, string> = {
  wagon: 'traffic:wagon',
  taxi: 'traffic:taxi',
  patrol: 'traffic:patrol',
};

export class TrafficView {
  private scene: Phaser.Scene;
  private sprites: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    for (const kind of ['wagon', 'taxi', 'patrol'] as const) {
      const key = textureKeys[kind];
      if (scene.textures.exists(key)) continue;
      const sheet = scene.textures.createCanvas(
        key,
        COLS * CELL,
        Math.ceil(HEADINGS / COLS) * CELL,
      )!;
      paintCoupeSheet(sheet.context, kind);
      sheet.refresh();
      for (let n = 0; n < HEADINGS; n++) {
        sheet.add(
          n,
          0,
          (n % COLS) * CELL,
          Math.floor(n / COLS) * CELL,
          CELL,
          CELL,
        );
      }
    }
  }

  draw(street: Street, viewport: Viewport) {
    let count = 0;
    for (const car of street.vehicles) {
      if (!inStreetView(car, viewport)) continue;
      const key = textureKeys[car.kind],
        frame = carFrame(car.facing);
      const sprite =
        this.sprites[count] ??
        (this.sprites[count] = this.scene.add.image(0, 0, key, frame));
      if (sprite.texture.key !== key) sprite.setTexture(key, frame);
      else sprite.setFrame(frame);
      sprite.setPosition(car.x, car.y).setDepth(car.y).setVisible(true);
      count++;
    }
    for (; count < this.sprites.length; count++)
      this.sprites[count].setVisible(false);
  }

  destroy() {
    for (const sprite of this.sprites) sprite.destroy();
    this.sprites.length = 0;
  }
}
