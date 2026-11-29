import {
  WIDTH,
  HEIGHT,
  islands,
  bridges,
  roads,
  pads,
  spans,
  westX,
  eastX,
  drop,
  inBox,
  lotBlocks,
  wheelStops,
  signs,
  rng,
} from './world.ts';
import { scenery, paintProp, tile } from './scenery.ts';
type C = CanvasRenderingContext2D;
function fill(c: C, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function round(
  c: C,
  color: string | CanvasPattern,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function line(c: C, color: string, w: number, pts: number[][]) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}
function txt(
  c: C,
  s: string,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  c.font = 'bold ' + size + 'px monospace';
  c.fillStyle = color;
  c.textAlign = 'center';
  c.fillText(s, x, y);
}
export function paintWorld(c: C, atlas: CanvasImageSource) {
  const rand = rng(905);
  const water = tile(c, atlas, 'water'),
    sand = tile(c, atlas, 'sand'),
    grass = tile(c, atlas, 'grass');
  const asphalt = tile(c, atlas, 'asphalt'),
    concrete = tile(c, atlas, 'concrete');
  c.fillStyle = water;
  c.fillRect(0, 0, WIDTH, HEIGHT);
  for (const b of islands) {
    for (const [d, col] of [
      [20, '#7ab7af'],
      [12, '#d1e3bd'],
      [8, sand],
      [-6, grass],
    ] as const) {
      round(c, col, b.x - d, b.y - d, b.w + 2 * d, b.h + 2 * d, b.r + d);
    }
  }
  // Wooden docks are scenery, not drivable bridge decks.
  for (const [x, y] of [
    [107, 279],
    [90, 317],
    [103, 692],
    [1585, 756],
    [1627, 675],
  ]) {
    fill(c, '#648477', x - 38, y + 5, 68, 13);
    for (let i = 0; i < 14; i++)
      fill(c, i % 2 ? '#b69770' : '#c4a884', x - 39 + i * 5, y, 4, 13);
  }
  for (const b of roads) {
    fill(c, '#cbbd98', b.x - 8, b.y - 8, b.w + 16, b.h + 16);
    fill(c, '#868b79', b.x - 3, b.y - 3, b.w + 6, b.h + 6);
  }
  for (const p of pads) {
    fill(c, '#bbab8e', p.x - 3, p.y - 3, p.w + 6, p.h + 6);
    c.fillStyle = concrete;
    c.fillRect(p.x, p.y, p.w, p.h);
  }
  c.fillStyle = asphalt;
  for (const b of roads) c.fillRect(b.x, b.y, b.w, b.h);
  for (const y of spans) {
    for (let x = westX + 53; x < eastX - 46; x += 34)
      fill(c, '#d5caa4', x, y - 1, 16, 2);
  }
  for (const x of [westX, eastX])
    for (let y = 258; y < 824; y += 33)
      if (!spans.some((v) => Math.abs(y - v) < 41) && Math.abs(y - 550) > 45)
        fill(c, '#d4c59e', x - 1, y, 2, 15);
  for (let k = 0; k < 6300; k++) {
    const p = { x: rand() * WIDTH, y: rand() * HEIGHT };
    if (roads.some((b) => inBox(p, b, 1)) || pads.some((b) => inBox(p, b, 1)))
      fill(c, k % 2 ? '#405f651f' : '#f5dfb322', p.x, p.y, 2, 1);
  }
  for (const [i, b] of bridges.entries()) {
    for (const y of [b.y - 5, b.y + b.h]) {
      fill(c, '#415a58', b.x, y + 3, b.w, 5);
      fill(c, '#d4c7a2', b.x, y, b.w, 4);
      for (let x = b.x + 8; x < b.x + b.w; x += 21)
        fill(c, '#8a816f', x, y - 1, 3, 6);
    }
    for (const x of [b.x + 75, b.x + b.w - 76])
      fill(c, '#d0c8ac', x, b.y + 1, 2, b.h - 2);
    txt(c, i ? 'SOUTH SPAN' : 'NORTH SPAN', 875, b.y - 16, 10, '#e9ead2');
  }
  for (const x of [westX, eastX])
    for (const y of spans)
      for (let j = 0; j < 6; j++)
        fill(c, '#dfd8bd', x - 24 + j * 9, y + 31, 5, 9);
  // Parking bays, wheel stops and a painted delivery rectangle.
  for (const p of pads) {
    for (let x = p.x + 12; x < p.x + p.w - 18; x += 41) {
      fill(c, '#dfd6ad', x, p.y + 8, 2, 28);
    }
  }
  for (const b of wheelStops) {
    fill(c, '#626f65', b.x, b.y + 2, b.w, b.h);
    fill(c, '#cfc6a3', b.x, b.y, b.w, b.h - 1);
  }
  c.fillStyle = '#67b69966';
  c.fillRect(drop.x, drop.y, drop.w, drop.h);
  c.strokeStyle = '#eae8b4';
  c.lineWidth = 2;
  c.setLineDash([8, 5]);
  c.strokeRect(drop.x, drop.y, drop.w, drop.h);
  c.setLineDash([]);
  txt(c, 'DROP', drop.x + drop.w / 2, drop.y + 34, 13, '#fff1c8');
  txt(c, 'OFF', drop.x + drop.w / 2, drop.y + 49, 13, '#fff1c8');
  for (const b of scenery) {
    c.fillStyle = '#303a3745';
    if (b.frame === 'palm') {
      const footX = b.x + b.w * 0.88;
      c.save();
      c.translate(footX, b.base);
      c.transform(0.67, 0.06, -0.68, -0.33, 0, 0);
      c.beginPath();
      c.ellipse(
        -b.w * 0.29,
        -b.h * 0.72,
        b.w * 0.5,
        b.h * 0.23,
        0,
        0,
        Math.PI * 2,
      );
      c.fill();
      c.fillRect(-1, -b.h * 0.72, 3, b.h * 0.72);
      c.restore();
    } else {
      c.beginPath();
      c.moveTo(b.x, b.base);
      c.lineTo(b.x + b.w, b.base);
      c.lineTo(b.x + b.w, b.y + 8);
      c.lineTo(b.x + b.w + 12, b.y + 16);
      c.lineTo(b.x + b.w + 12, b.base + 8);
      c.lineTo(b.x + 12, b.base + 8);
      c.fill();
    }
    paintProp(c, atlas, b);
  }
  for (const b of signs) {
    round(c, '#294341', b.x, b.y, b.w, b.h, 3);
    c.strokeStyle = '#f7dfa9';
    c.lineWidth = 1.5;
    c.strokeRect(b.x + 3, b.y + 3, b.w - 6, b.h - 6);
    txt(c, b.top, b.x + b.w / 2, b.y + 17, 14, '#fff3cd');
    txt(c, b.bottom, b.x + b.w / 2, b.y + 33, 14, '#ffca86');
  }
  // A painted turn arrow reinforces the South Span approach sign at the junction.
  line(c, '#ede1bb', 3, [
    [eastX - 55, spans[1] + 12],
    [eastX - 21, spans[1] + 12],
    [eastX - 21, spans[1] - 6],
  ]);
  line(c, '#ede1bb', 3, [
    [eastX - 27, spans[1]],
    [eastX - 21, spans[1] - 6],
    [eastX - 15, spans[1]],
  ]);
  for (const b of lotBlocks) {
    fill(c, '#71826b', b.x + 2, b.y + 3, b.w + 1, b.h - 1);
    round(c, '#c3ab76', b.x, b.y, b.w, b.h, 2);
  }
  for (const [x, y] of [
    [820, 223],
    [915, 558],
    [850, 895],
  ]) {
    c.fillStyle = '#276f77';
    c.beginPath();
    c.ellipse(x + 2, y + 4, 6, 4, 0, 0, 7);
    c.fill();
    round(c, '#e89161', x - 3, y - 3, 6, 6, 2);
    fill(c, '#f2d89f', x - 1, y - 7, 2, 4);
  }
}
