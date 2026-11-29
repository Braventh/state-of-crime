import { buildings, palms, type Box, type Point } from './world.ts';

export const frames = {
  garage: [0, 0, 216, 120],
  bungalow: [220, 0, 116, 96],
  shop: [340, 0, 156, 96],
  yard: [340, 124, 156, 96],
  palm: [0, 124, 60, 88],
  romy: [64, 124, 15, 34],
  asphalt: [90, 124, 48, 48],
  grass: [142, 124, 48, 48],
  concrete: [194, 124, 48, 48],
  water: [246, 124, 48, 48],
  sand: [298, 124, 24, 24],
} as const;
export type Prop = Box & {
  frame: 'garage' | 'bungalow' | 'shop' | 'yard' | 'palm';
  base: number;
};
export const scenery: Prop[] = [
  ...buildings.map((b, i): Prop => {
    const frame =
      i === 0 ? 'garage' : b.label ? 'yard' : i % 3 === 0 ? 'shop' : 'bungalow';
    const rise = frame === 'garage' ? 27 : Math.round(b.h * 0.24);
    return {
      x: b.x,
      y: b.y - rise,
      w: b.w,
      h: b.h + rise,
      base: b.y + b.h,
      frame,
    };
  }),
  ...palms.map((p): Prop => {
    const w = Math.round(39 * p.scale),
      h = Math.round(57 * p.scale);
    const base = p.y + 6 * p.scale;
    return {
      x: p.x + 2 * p.scale - w * 0.88,
      y: base - h,
      w,
      h,
      base,
      frame: 'palm',
    };
  }),
].sort((a, b) => a.base - b.base);

// Occlusion is needed only where a moving sprite overlaps a nearer static prop.
export function covers(b: Prop, p: Point, radius: number, height: number) {
  return (
    p.y < b.base &&
    p.y + radius > b.y &&
    p.y - height < b.y + b.h &&
    p.x + radius > b.x &&
    p.x - radius < b.x + b.w
  );
}
type C = CanvasRenderingContext2D;
export function paintProp(c: C, atlas: CanvasImageSource, b: Prop) {
  const [sx, sy, sw, sh] = frames[b.frame];
  c.drawImage(atlas, sx, sy, sw, sh, b.x, b.y, b.w, b.h);
}
export function tile(
  c: C,
  atlas: CanvasImageSource,
  key: 'asphalt' | 'grass' | 'concrete' | 'water' | 'sand',
) {
  const canvas = document.createElement('canvas'),
    size = key === 'water' ? 32 : 24;
  canvas.width = canvas.height = size * 2;
  const t = canvas.getContext('2d')!;
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      t.setTransform(
        i ? -1 : 1,
        0,
        0,
        j ? -1 : 1,
        i ? size * 2 : 0,
        j ? size * 2 : 0,
      );
      const [sx, sy, sw, sh] = frames[key];
      t.drawImage(atlas, sx, sy, sw, sh, 0, 0, size, size);
    }
  return c.createPattern(canvas, 'repeat')!;
}
