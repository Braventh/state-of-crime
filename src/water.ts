import type Phaser from 'phaser';
import type { Point } from './world.ts';

const texture = 'water:crests';
const frames = 16,
  width = 48,
  height = 16;
const clearance = Math.ceil(Math.hypot(width / 2, height / 2));
const stepMs = 125;

function bakeCrests(textures: Phaser.Textures.TextureManager) {
  if (textures.exists(texture)) return;
  const sheet = textures.createCanvas(texture, frames * width, 2 * height)!;
  const c = sheet.context;
  for (let kind = 0; kind < 2; kind++) {
    for (let frame = 0; frame < frames; frame++) {
      const phase = (frame + 0.5) / frames;
      const swell = Math.sin(Math.PI * phase);
      const span = Math.round((kind ? 10 : 16) * swell + 4);
      const cx = frame * width + width / 2 + Math.round((phase - 0.5) * 5);
      const cy = kind * height + 10 - Math.round(phase * 6);
      // A dark trough rolls ahead of the crest; the lip breaks into flecks.
      c.globalAlpha = swell * swell;
      for (let x = -span; x <= span; x++) {
        const u = x / span;
        const y = cy + Math.round(2 * u * u + Math.sin(4 * u + kind));
        c.fillStyle = '#306f7680';
        c.fillRect(cx + x, y + 2, 1, 1);
        c.fillStyle = '#9bd8c6c0';
        c.fillRect(cx + x, y, 1, 1);
        if (swell > 0.65 && Math.abs(u + 0.2) < 0.55 && (x + span) % 9 < 6) {
          c.fillStyle = '#e2ecd0d0';
          c.fillRect(cx + x, y - 1, 1, 1);
        }
        if (kind && u > -0.7 && u < 0.4) {
          c.fillStyle = '#a6dfc984';
          c.fillRect(cx + x + 5, y + 4, 1, 1);
        }
      }
      sheet.add(
        kind * frames + frame,
        0,
        frame * width,
        kind * height,
        width,
        height,
      );
    }
  }
  c.globalAlpha = 1;
  sheet.refresh();
}

function cellSeed(col: number, row: number) {
  const n = Math.imul(col, 1597334677) ^ Math.imul(row, 3812015801);
  return Math.imul(n ^ (n >>> 16), 2246822507) >>> 0;
}

/** Call the returned updater on the scene clock; water never wakes the game. */
export function createWaterOverlay(
  scene: Phaser.Scene,
  openWater: (center: Point, clearance: number) => boolean,
  depth = 0.5,
) {
  bakeCrests(scene.textures);
  const pool: { image: Phaser.GameObjects.Image; seed: number }[] = [];
  let count = 0,
    lastTick = -1;
  let left = 0,
    top = 0,
    right = -1,
    bottom = -1,
    stride = 0;
  let lastX = NaN,
    lastY = NaN,
    lastWidth = 0,
    lastHeight = 0;
  return (time: number, reducedMotion = false) => {
    const view = scene.cameras.main.worldView;
    const tick = reducedMotion ? 0 : Math.floor(time / stepMs);
    const animate = tick !== lastTick;
    if (
      !animate &&
      view.x === lastX &&
      view.y === lastY &&
      view.width === lastWidth &&
      view.height === lastHeight
    )
      return;
    lastTick = tick;
    lastX = view.x;
    lastY = view.y;
    lastWidth = view.width;
    lastHeight = view.height;
    // Even a zoomed-out camera intersects at most 8 columns by 6 rows.
    const scale =
      2 **
      Math.ceil(
        Math.log2(Math.max(1, view.width / (7 * 128), view.height / (5 * 96))),
      );
    const dx = scale * 128,
      dy = scale * 96;
    const x0 = Math.floor(view.x / dx),
      x1 = Math.ceil(view.right / dx) - 1;
    const y0 = Math.floor(view.y / dy),
      y1 = Math.ceil(view.bottom / dy) - 1;
    const changed =
      left !== x0 ||
      right !== x1 ||
      top !== y0 ||
      bottom !== y1 ||
      stride !== scale;
    if (changed) {
      left = x0;
      right = x1;
      top = y0;
      bottom = y1;
      stride = scale;
      count = 0;
      for (let row = top; row <= bottom; row++) {
        for (let col = left; col <= right; col++) {
          const seed = cellSeed(col, row);
          const x = Math.round((col + 0.25 + (seed & 255) / 510) * dx);
          const y = Math.round((row + 0.25 + ((seed >>> 8) & 255) / 510) * dy);
          if (!openWater({ x, y }, clearance)) continue;
          const slot = (pool[count] ??= {
            image: scene.add.image(x, y, texture, 0).setDepth(depth),
            seed,
          });
          slot.seed = seed;
          slot.image.setPosition(x, y).setFlipX(!!(seed & 0x100000));
          count++;
        }
      }
      for (let i = count; i < pool.length; i++) pool[i].image.setVisible(false);
    }
    for (let i = 0; i < count; i++) {
      const { image, seed } = pool[i];
      const visible =
        image.x + width / 2 > view.x &&
        image.x - width / 2 < view.right &&
        image.y + height / 2 > view.y &&
        image.y - height / 2 < view.bottom;
      const wasVisible = image.visible;
      if (visible !== wasVisible) image.setVisible(visible);
      if (visible && (animate || changed || !wasVisible)) {
        const kind = seed >>> 31;
        image.setFrame(
          kind * frames + ((tick + (seed >>> 24)) % frames),
          false,
          false,
        );
      }
    }
  };
}
