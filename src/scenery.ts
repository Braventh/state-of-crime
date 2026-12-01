import { buildings, palms, type Box, type Point, type Front } from './world.ts';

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
  front?: Front;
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
      front: b.front,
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
  if (b.front) paintFront(c, b, b.front);
}
export function paintFront(c: C, b: Box, kind: Front) {
  c.save();
  c.translate(b.x, b.y);
  c.scale(b.w / 112, b.h / 88);
  const rect = (x: number, y: number, w: number, h: number, k: string) => {
    c.fillStyle = k;
    c.fillRect(x, y, w, h);
  };
  const panel = (
    text: string,
    x: number,
    y: number,
    w: number,
    col: string,
  ) => {
    rect(x - 1, y - 1, w + 2, 13, '#243536');
    rect(x, y, w, 10, col);
    c.fillStyle = '#fff0c7';
    c.font = 'bold 8px monospace';
    c.textAlign = 'center';
    c.fillText(text, x + w / 2, y + 8);
  };
  if (kind === 'flats') {
    rect(5, 59, 101, 3, '#283d42');
    rect(7, 56, 99, 2, '#eee0bd');
    for (let x = 8; x < 105; x += 9) rect(x, 49, 2, 9, '#d0c4a8');
    rect(6, 48, 98, 2, '#f3d5af');
    for (let i = 0; i < 10; i++)
      rect(64 + i * 3, 61 + i * 2, 17, 2, i % 2 ? '#5d6863' : '#cbbaa1');
    panel('FLATS / 02', 8, 70, 52, '#854e43');
  } else if (kind === 'ice') {
    for (let x = 15; x < 90; x += 24) {
      rect(x, 52, 21, 35, '#304c51');
      for (let y = 54; y < 85; y += 4) rect(x + 1, y, 19, 2, '#8daab1');
    }
    panel('CRACKED ICE WORKS', 12, 34, 89, '#345e68');
  } else if (kind === 'ferry') {
    for (let i = 0; i < 10; i++)
      rect(5 + i * 10, 54, 10, 7, i % 2 ? '#e9c8a6' : '#a65648');
    panel('FERRY TICKETS', 17, 38, 77, '#325c5a');
    rect(22, 64, 28, 13, '#253d3e');
    rect(20, 77, 33, 3, '#bdad8a');
  } else if (kind === 'canteen') {
    rect(5, 51, 102, 14, '#da9870');
    for (let x = 7; x < 103; x += 16) rect(x, 51, 8, 15, '#f3dca4');
    rect(9, 65, 2, 21, '#e4c594');
    rect(103, 65, 2, 21, '#e4c594');
    panel('GLASSFIN CANTEEN', 12, 35, 88, '#347777');
  } else if (kind === 'motel') {
    rect(0, 11, 112, 73, '#c98875');
    rect(0, 6, 112, 10, '#e8c49a');
    for (const y of [24, 57]) {
      for (let x = 6; x < 104; x += 20) {
        rect(x, y, 8, 19, '#45686a');
        rect(x + 10, y + 1, 8, 9, '#9ebcb5');
      }
      rect(0, y + 20, 112, 4, '#f3dbad');
    }
    panel('SUNDOWN MOTOR COURT', 9, 44, 96, '#835740');
  } else if (kind === 'exchange' || kind === 'hotel') {
    const exchange = kind === 'exchange';
    rect(0, 5, 112, 80, exchange ? '#cbb99c' : '#ab7979');
    rect(3, 1, 106, 7, exchange ? '#556b6a' : '#70595f');
    for (let y = 15; y < 58; y += 14) {
      for (let x = 6; x < 104; x += 12) {
        rect(x, y, 9, 10, '#314f57');
        rect(x + 1, y + 1, 6, 3, '#94b7b0');
      }
    }
    rect(12, 69, 88, 14, '#3e595b');
    for (let x = 7; x < 110; x += 23) rect(x, 66, 5, 19, '#e6d3ac');
    panel(exchange ? 'PEARL EXCHANGE' : 'HOTEL ESTUARY', 10, 56, 92, '#40676b');
  } else if (kind === 'hall') {
    rect(0, 17, 112, 65, '#8d6358');
    for (let i = 0; i < 4; i++)
      rect(5 + i * 10, 16 - i * 4, 102 - i * 20, 5, '#e0ba87');
    for (let x = 7; x < 110; x += 19) {
      rect(x, 25, 13, 48, '#553e40');
      rect(x + 1, 28, 11, 15, '#e7bc79');
    }
    panel('LANTERN HALL', 10, 46, 92, '#864f42');
    for (let i = 0; i < 3; i++)
      rect(9 - i * 3, 76 + i * 3, 94 + i * 6, 3, i % 2 ? '#958476' : '#cab5a1');
  } else if (kind === 'depot' || kind === 'arcade') {
    const depot = kind === 'depot';
    rect(1, 10, 110, 74, depot ? '#acb0a4' : '#d9ab96');
    rect(0, 4, 112, 7, depot ? '#627472' : '#af7c69');
    for (let x = 6; x < 110; x += 22) {
      rect(x, 42, 16, 39, '#40595b');
      if (depot)
        for (let y = 44; y < 78; y += 4) rect(x + 1, y, 14, 2, '#8fa096');
      else rect(x + 1, 45, 14, 13, '#8db4ae');
    }
    panel(depot ? 'SOUND FREIGHT' : 'GLASS ARCADE', 13, 24, 86, '#566e63');
  } else if (kind === 'motorpool' || kind === 'boarded') {
    const yard = kind === 'motorpool';
    rect(1, 22, 110, 62, yard ? '#89938d' : '#b09284');
    rect(0, 17, 112, 7, '#62736b');
    for (let x = 7; x < 105; x += 24) {
      rect(x, 44, 19, 36, '#3d5152');
      if (yard)
        for (let y = 45; y < 78; y += 4) rect(x + 1, y, 17, 2, '#8e9f95');
      else
        for (let n = 0; n < 4; n++)
          rect(x + 1 + n * 3, 51 + n * 3, 8, 4, '#b29875');
    }
    if (yard) {
      rect(6, 12, 4, 26, '#d9a957');
      rect(6, 10, 32, 4, '#f2c270');
      rect(35, 14, 2, 11, '#485959');
    }
    panel(
      yard ? 'BRINEHOOK IMPOUND' : 'PIER STAR / CLOSED',
      11,
      29,
      90,
      yard ? '#546951' : '#895e55',
    );
  } else if (kind === 'sugar' || kind === 'sluice') {
    const mill = kind === 'sugar';
    rect(1, 36, 110, 49, '#a0a298');
    for (let x = 4; x < 102; x += 26) {
      rect(x, 17, 23, 34, mill ? '#c1b69d' : '#77918b');
      rect(x + 2, 11, 19, 6, '#677e77');
      rect(x + 3, 22, 4, 27, '#cdcaba');
      rect(x + 2, 51, 2, 25, '#536761');
    }
    panel(mill ? 'KETTLE CANE' : 'CINDER SLUICE', 12, 65, 88, '#586a54');
  } else if (kind === 'winch') {
    rect(1, 25, 110, 57, '#a27d70');
    for (let x = 3; x < 110; x += 10) rect(x, 27, 3, 52, '#c49c81');
    rect(0, 18, 112, 10, '#636e64');
    rect(75, 47, 29, 35, '#475c5b');
    for (let y = 50; y < 78; y += 4) rect(77, y, 25, 2, '#9bada3');
    rect(15, 13, 5, 20, '#4e5550');
    rect(10, 11, 15, 5, '#efbd6f');
    panel('WINCH HALL', 7, 43, 64, '#654f55');
  } else if (kind === 'ranger' || kind === 'beachclub') {
    const pine = kind === 'ranger';
    rect(2, 35, 108, 50, pine ? '#8d7156' : '#dfa18b');
    for (let x = 7; x < 108; x += 21)
      rect(x, 50, 14, 23, pine ? '#48675b' : '#589195');
    for (let i = 0; i < 6; i++)
      rect(
        2 + i * 7,
        32 - i * 4,
        108 - i * 14,
        5,
        pine ? '#495f50' : '#e8cb94',
      );
    panel(
      pine ? 'PINEGLASS' : 'FOAMLINE PAVILION',
      10,
      71,
      92,
      pine ? '#52654d' : '#497975',
    );
  } else {
    rect(57, 9, 17, 38, '#c6c0a1');
    rect(57, 20, 17, 8, '#c26f51');
    rect(55, 8, 22, 3, '#524844');
    rect(59, 3, 14, 6, '#ffce75');
    rect(56, 1, 20, 3, '#474c47');
    panel('SQUALL WATCH', 17, 63, 77, '#566c56');
  }
  c.restore();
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
