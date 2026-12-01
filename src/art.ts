import {
  islands,
  strand,
  ward,
  bridges,
  walks,
  footbridge,
  sights,
  docks,
  traceCoast,
  roads,
  pads,
  forecourts,
  spans,
  westX,
  eastX,
  lotBlocks,
  wheelStops,
  signs,
  type Box,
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
export function paintWorld(c: C, atlas: CanvasImageSource, chunk: Box) {
  c.translate(-chunk.x, -chunk.y);
  const near = (b: Box) =>
    b.x + b.w + 60 >= chunk.x &&
    b.x - 60 <= chunk.x + chunk.w &&
    b.y + b.h + 60 >= chunk.y &&
    b.y - 60 <= chunk.y + chunk.h;
  const water = tile(c, atlas, 'water'),
    sand = tile(c, atlas, 'sand'),
    grass = tile(c, atlas, 'grass');
  const asphalt = tile(c, atlas, 'asphalt'),
    concrete = tile(c, atlas, 'concrete');
  c.fillStyle = water;
  c.fillRect(chunk.x, chunk.y, chunk.w, chunk.h);
  fill(c, '#377f8773', chunk.x, chunk.y, chunk.w, chunk.h);
  for (const b of islands.filter(near)) {
    traceCoast(c, b);
    c.lineJoin = 'round';
    for (const [width, color] of [
      [40, '#74aea5'],
      [27, '#a0c9b4'],
      [18, '#d4dbb4'],
    ] as const) {
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    }
    c.fillStyle = b === ward ? concrete : b === strand ? sand : grass;
    c.fill();
    if (b === strand || b === ward) {
      c.fillStyle = b === ward ? '#83918b88' : '#bbaa7666';
      c.fill();
    }
    c.lineWidth = b === strand ? 20 : 12;
    c.strokeStyle = sand;
    c.stroke();
  }
  // Wooden docks are scenery, not drivable bridge decks.
  for (const b of docks.filter(near)) {
    fill(c, '#648477', b.x, b.y + 4, b.w, b.h);
    for (let i = 0; i < b.w; i += 5)
      fill(c, i % 2 ? '#b69770' : '#c4a884', b.x + i, b.y, 4, b.h);
  }
  for (const b of walks) {
    c.fillStyle = concrete;
    c.fillRect(b.x, b.y, b.w, b.h);
  }
  for (const b of roads.filter(near)) {
    fill(c, '#cbbd98', b.x - 8, b.y - 8, b.w + 16, b.h + 16);
    fill(c, '#868b79', b.x - 3, b.y - 3, b.w + 6, b.h + 6);
  }
  for (const p of [...pads, ...forecourts].filter(near)) {
    fill(c, '#bbab8e', p.x - 3, p.y - 3, p.w + 6, p.h + 6);
    c.fillStyle = concrete;
    c.fillRect(p.x, p.y, p.w, p.h);
  }
  for (const p of forecourts.filter(near)) {
    fill(c, '#cbb293', p.x + 3, p.y + 4, p.w - 6, 3);
    for (let x = p.x + 10; x < p.x + p.w - 10; x += 12)
      fill(c, '#71847b', x, p.y + 4, 4, 3);
  }
  c.fillStyle = asphalt;
  for (const b of roads.filter(near)) c.fillRect(b.x, b.y, b.w, b.h);
  // Weathered boards and a continuous handrail distinguish the pedestrian link.
  const f = footbridge;
  if (near(f)) {
    fill(c, '#554e43', f.x, f.y, f.w, f.h);
    for (let x = f.x; x < f.x + f.w; x += 7)
      fill(c, x % 3 ? '#bca181' : '#a98d70', x, f.y, 6, f.h);
    for (const y of [f.y - 2, f.y + f.h]) {
      fill(c, '#52625a', f.x, y, f.w, 3);
      for (let x = f.x; x < f.x + f.w; x += 27)
        fill(c, '#e1d4aa', x, y - 3, 4, 6);
    }
    txt(
      c,
      'WIDOW’S WALK  /  FOOT TRAFFIC',
      f.x + f.w / 2,
      f.y - 10,
      10,
      '#ffebc1',
    );
  }
  for (const b of roads.filter(near)) {
    const horizontal = b.w > b.h;
    const length = horizontal ? b.w : b.h;
    for (let t = 55; t < length - 55; t += 40) {
      const x = b.x + (horizontal ? t : b.w / 2),
        y = b.y + (horizontal ? b.h / 2 : t);
      // Leave junctions unstriped.
      if (
        roads.some(
          (r) =>
            r.w > r.h !== horizontal &&
            x >= r.x &&
            x <= r.x + r.w &&
            y >= r.y &&
            y <= r.y + r.h,
        )
      )
        continue;
      fill(c, '#d4bf91', x, y, horizontal ? 17 : 2, horizontal ? 2 : 17);
    }
  }
  for (const b of bridges.filter(near)) {
    for (const y of [b.y - 5, b.y + b.h]) {
      fill(c, '#415a58', b.x, y + 3, b.w, 5);
      fill(c, '#d4c7a2', b.x, y, b.w, 4);
      for (let x = b.x + 8; x < b.x + b.w; x += 21)
        fill(c, '#8a816f', x, y - 1, 3, 6);
    }
    for (const x of [b.x + 75, b.x + b.w - 76])
      fill(c, '#d0c8ac', x, b.y + 1, 2, b.h - 2);
    txt(c, b.name.toUpperCase(), b.x + b.w / 2, b.y - 12, 10, '#e9ead2');
  }
  for (const x of [westX, eastX])
    for (const y of spans)
      for (let j = 0; j < 6; j++)
        fill(c, '#dfd8bd', x - 24 + j * 9, y + 31, 5, 9);
  for (const [x, y] of [
    [5910, 700],
    [6100, 700],
    [6490, 700],
    [6490, 440],
    [7100, 440],
    [6490, 947],
  ]) {
    for (let i = 0; i < 7; i++) {
      fill(c, '#ecdfbc', x - 27 + i * 8, y + 37, 4, 12);
      fill(c, '#ecdfbc', x + 37, y - 27 + i * 8, 12, 4);
    }
  }
  // Parking bays and raised wheel stops.
  for (const p of pads) {
    for (let x = p.x + 12; x < p.x + p.w - 18; x += 41) {
      fill(c, '#dfd6ad', x, p.y + 8, 2, 28);
    }
  }
  for (const b of wheelStops) {
    fill(c, '#626f65', b.x, b.y + 2, b.w, b.h);
    fill(c, '#cfc6a3', b.x, b.y, b.w, b.h - 1);
  }
  for (const b of scenery.filter(near)) {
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
  for (const p of sights) {
    const title = p.name.toUpperCase(),
      w = title.length * 6 + 12;
    fill(c, '#203f3c', p.x - w / 2, p.y - 17, w, 13);
    txt(c, title, p.x, p.y - 7, 9, '#f6ddaa');
  }
  fill(c, '#345754', 358, 498, 111, 14);
  txt(c, 'PELICAN DISPATCH', 414, 509, 10, '#f6ddaa');
  for (const [x, y, word] of [
    [700, 561, '← PELICAN'],
    [1152, 561, 'FLATS ←'],
    [1590, 565, 'LOWHOOK →'],
    [2405, 808, 'GLASSFIN →'],
    [3725, 914, 'FERRY →'],
    [4758, 914, 'MOTOR COURT →'],
    [5374, 711, 'SALT GATE →'],
    [6066, 712, '← KEYS'],
    [7003, 453, 'HALL ↑'],
  ] as const)
    txt(c, word, x, y + 3, 10, '#ecdec1');
  for (const b of lotBlocks) {
    fill(c, '#71826b', b.x + 2, b.y + 3, b.w + 1, b.h - 1);
    round(c, '#c3ab76', b.x, b.y, b.w, b.h, 2);
  }
}
