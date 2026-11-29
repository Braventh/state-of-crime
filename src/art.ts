import {
  WIDTH,
  HEIGHT,
  islands,
  bridges,
  roads,
  pads,
  buildings,
  spans,
  westX,
  eastX,
  drop,
  inBox,
  onIsland,
  palms,
  lotBlocks,
  wheelStops,
  signs,
  rng,
} from './world.ts';
type C = CanvasRenderingContext2D;
function fill(c: C, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function round(
  c: C,
  color: string,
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
function palm(c: C, x: number, y: number, s: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = '#525f4e44';
  c.beginPath();
  c.ellipse(10, 11, 18, 7, 0.6, 0, 7);
  c.fill();
  line(c, '#826e46', 4, [
    [2, 6],
    [0, -3],
    [-3, -8],
  ]);
  for (let j = 0; j < 8; j++) {
    c.save();
    c.translate(-3, -8);
    c.rotate(j * 0.786 + (x % 3));
    c.fillStyle = ['#305e54', '#457962', '#60916b', '#3c735f'][j % 4];
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(6, -8, 19, -1);
    c.lineTo(13, -1);
    c.lineTo(14, 1);
    c.lineTo(10, 0);
    c.lineTo(10, 2);
    c.quadraticCurveTo(4, 2, 0, 0);
    c.fill();
    c.restore();
  }
  c.restore();
}
export function paintWorld(c: C) {
  const rand = rng(905);
  fill(c, '#488d94', 0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 6800; i++) {
    const x = rand() * WIDTH,
      y = rand() * HEIGHT;
    line(c, i % 4 ? '#71aba744' : '#b9cdb866', 1, [
      [x, y],
      [x + 3, y + 1],
      [x + 7 + rand() * 7, y],
    ]);
  }
  for (const b of islands) {
    for (const [d, col] of [
      [23, '#78b6ae'],
      [14, '#acd0b5'],
      [6, '#dfd7b1'],
      [0, '#d8c497'],
      [-12, '#afbb89'],
    ] as const)
      round(c, col, b.x - d, b.y - d, b.w + d * 2, b.h + d * 2, b.r + d);
  }
  for (let k = 0; k < 8100; k++) {
    const p = { x: rand() * WIDTH, y: rand() * HEIGHT };
    if (islands.some((b) => onIsland(p, b, 13)))
      fill(c, k % 3 ? '#89996d50' : '#d2cf9b', p.x, p.y, 1 + rand() * 3, 1);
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
    fill(c, '#979b8c', p.x, p.y, p.w, p.h);
  }
  for (const b of roads) fill(c, '#626f70', b.x, b.y, b.w, b.h);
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
  for (const [i, b] of buildings.entries()) {
    fill(c, '#344f4e55', b.x + 8, b.y + 12, b.w, b.h);
    fill(c, '#686c5e', b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    fill(c, '#9f8a72', b.x, b.y + 5, b.w, b.h - 5);
    fill(c, b.color, b.x, b.y, b.w, b.h - 8);
    c.strokeStyle = '#ecddbd99';
    c.lineWidth = 2;
    c.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 16);
    for (let y = b.y + 11; y < b.y + b.h - 14; y += 5)
      fill(c, '#5e685b22', b.x + 6, y, b.w - 12, 1);
    const u = b.x + b.w - 30;
    fill(c, '#666f68', u + 2, b.y + 11, 18, 13);
    fill(c, '#d1c6a8', u, b.y + 8, 18, 13);
    for (let j = 0; j < 4; j++)
      fill(c, '#858e80', u + 3, b.y + 10 + j * 2, 12, 1);
    const aw = b.w * 0.62;
    fill(c, '#546c60', b.x + 8, b.y + b.h - 8, aw, 11);
    for (let j = 0; j < aw; j += 8)
      fill(c, i % 2 ? '#ddba8c' : '#e6ceb0', b.x + 8 + j, b.y + b.h - 8, 4, 10);
    if (b.label) {
      round(c, '#32474a', b.x + 12, b.y + 25, b.w - 24, 21, 2);
      txt(c, b.label, b.x + b.w / 2, b.y + 40, 13, '#fff0c7');
    }
  }
  for (const p of palms) palm(c, p.x, p.y, p.scale);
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
export function paintCar(c: C) {
  c.translate(29, 19);
  round(c, '#30484866', -20, -8, 47, 23, 6);
  for (const x of [-16, 9])
    for (const y of [-11, 7]) round(c, '#263b3c', x, y, 9, 5, 2);
  round(c, '#593e38', -23, -10, 47, 20, 5);
  round(c, '#e57c46', -22, -9, 45, 17, 4);
  fill(c, '#f2a566', 6, -8, 13, 15);
  fill(c, '#f5c49a', 9, -7, 8, 2);
  round(c, '#38585a', -12, -8, 19, 15, 3);
  fill(c, '#8bb2b0', 1, -7, 5, 13);
  round(c, '#e7ca9b', -10, -7, 10, 13, 2);
  fill(c, '#f7deae', -10, -7, 10, 2);
  for (const y of [-7, 4]) {
    fill(c, '#fff2ae', 20, y, 3, 3);
    fill(c, '#b24133', -22, y, 2, 3);
  }
  fill(c, '#dfd5b2', 22, -5, 2, 10);
  fill(c, '#bbbba6', -23, -5, 2, 10);
}
export function paintPerson(c: C) {
  c.translate(12, 12);
  round(c, '#33474b66', -4, -4, 13, 11, 5);
  round(c, '#334448', -5, -5, 8, 10, 2);
  round(c, '#ce7453', -3, -6, 7, 12, 3);
  round(c, '#e9bc95', -1, -4, 7, 8, 3);
  round(c, '#503b32', -2, -4, 5, 8, 2);
}
