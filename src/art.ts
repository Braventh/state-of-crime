import {
  landforms,
  rescueIsland,
  rescueYard,
  mainland,
  beach,
  backwaters,
  onIsland,
  regionalStops,
  portBays,
  skiffPiers,
  allDecks,
  strand,
  ward,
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
import { fieldPlots, serviceStops } from './regions.ts';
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
  for (const b of landforms.filter(near)) {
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
    c.fillStyle =
      b === ward ? concrete : b === strand || b === beach ? sand : grass;
    c.fill();
    if (b === strand || b === ward) {
      c.fillStyle = b === ward ? '#83918b88' : '#bbaa7666';
      c.fill();
    }
    c.lineWidth = b === strand ? 20 : 12;
    c.strokeStyle = sand;
    c.stroke();
  }
  if (near(mainland)) {
    c.save();
    traceCoast(c, mainland);
    c.clip();
    fill(
      c,
      '#57745666',
      mainland.x,
      mainland.y,
      mainland.w,
      -1410 - mainland.y,
    );
    for (const f of fieldPlots.filter(near)) {
      fill(c, '#8e8156', f.x, f.y, f.w, f.h);
      for (let x = f.x + 5; x < f.x + f.w - 4; x += 9) {
        fill(c, '#536e47', x, f.y + 3, 4, f.h - 6);
        for (let y = f.y + 7; y < f.y + f.h - 5; y += 14)
          fill(c, '#a4a164', x - 1, y, 6, 4);
      }
    }
    // Anchor each grove to a world-space grid so trees match across chunks.
    for (
      let y = Math.floor((chunk.y - 30) / 39) * 39;
      y < chunk.y + chunk.h + 40;
      y += 39
    )
      for (
        let x = Math.floor((chunk.x - 30) / 44) * 44;
        x < chunk.x + chunk.w + 44;
        x += 44
      ) {
        const hash = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
        const px = x + (hash % 23),
          py = y + ((hash >>> 5) % 21);
        if (py < -1410 && hash % 6 !== 0) {
          fill(c, '#475a4766', px - 9, py, 23, 5);
          fill(c, '#695c42', px - 2, py - 5, 4, 11);
          for (let i = 0; i < 4; i++) {
            fill(
              c,
              i % 2 ? '#45694e' : '#3d6049',
              px - 11 + i * 2,
              py - 7 - i * 4,
              22 - i * 4,
              6,
            );
            fill(c, '#71916a', px - 10 + i * 2, py - 9 - i * 4, 9 - i, 3);
          }
        } else if (py >= -780 && px > 4590 && hash % 4 === 0) {
          for (let i = 0; i < 6; i++)
            fill(
              c,
              i % 2 ? '#78945f' : '#657e53',
              px + i * 3,
              py - ((hash >>> i) % 8),
              2,
              10,
            );
        }
      }
    c.restore();
  }
  if (near(rescueIsland)) {
    const f = rescueYard.floor;
    fill(c, '#a28d74', f.x - 4, f.y - 4, f.w + 8, f.h + 8);
    c.fillStyle = concrete;
    c.fillRect(f.x, f.y, f.w, f.h);
    for (let x = f.x + 4; x < f.x + f.w - 8; x += 16) {
      fill(c, '#ceab84', x, f.y + 4, 8, 3);
      fill(c, '#677d79', x, f.y + f.h - 7, 8, 3);
    }
    // Painted performance marks, flush with the apron.
    for (const [i, p] of rescueYard.positions.entries()) {
      c.strokeStyle = i % 2 ? '#817b55' : '#9a7461';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(p.x, p.y, 10, 0, 2 * Math.PI);
      c.stroke();
      txt(c, String(i + 1), p.x, p.y + 3, 9, '#67624f');
    }
    txt(c, 'OLD SPOOL / SOUNDSTAGE', 2261, 1181, 10, '#616c65');
    txt(c, 'PAINT SHOP', 2297, 1258, 8, '#6b6551');
  }
  for (const b of backwaters.filter(near)) {
    traceCoast(c, b);
    c.strokeStyle = '#9aab81';
    c.lineWidth = 12;
    c.stroke();
    c.fillStyle = water;
    c.fill();
    c.fillStyle = '#325f4e85';
    c.fill();
  }
  if (near(beach)) {
    for (let y = 151; y < 1060; y += 53) {
      const x = 7980 + (Math.floor(y / 53) % 3) * 8;
      if (!onIsland({ x, y }, beach, 15)) continue;
      fill(c, '#a6886266', x - 6, y + 2, 16, 6);
      fill(c, '#c16d5e', x - 7, y - 2, 14, 5);
      fill(c, '#f4cf99', x - 4, y - 4, 8, 4);
      fill(c, '#e8b383', x + 8, y + 5, 5, 11);
    }
  }
  // Only the marked arrival piers take foot traffic.
  for (const b of docks.filter(near)) {
    fill(c, '#648477', b.x, b.y + 4, b.w, b.h);
    const upright = b.h > b.w;
    for (let i = 0; i < (upright ? b.h : b.w); i += 5)
      fill(
        c,
        i % 2 ? '#b69770' : '#c4a884',
        b.x + (upright ? 0 : i),
        b.y + (upright ? i : 0),
        upright ? b.w : 4,
        upright ? 4 : b.h,
      );
    if (Object.values(skiffPiers).includes(b)) {
      const x = b.x + 6,
        y = b.y + (upright ? b.h - 10 : 5);
      fill(c, '#624e41', x, y, 9, 8);
      fill(c, '#f3a15e', x + 1, y, 7, 6);
      fill(c, '#725e49', x + 3, y + 2, 3, 2);
    }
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
  for (const b of allDecks.filter(near)) {
    if (b.h > b.w) {
      for (const x of [b.x - 5, b.x + b.w]) {
        fill(c, '#d4c7a2', x, b.y, 4, b.h);
        for (let y = b.y + 8; y < b.y + b.h - 3; y += 21)
          fill(c, '#7a8073', x - 1, y, 6, 4);
      }
      txt(c, b.name.toUpperCase(), b.x + b.w / 2, b.y + b.h / 2, 9, '#e6d8ac');
      continue;
    }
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
  for (const p of [
    regionalStops.port,
    serviceStops.van,
    serviceStops.kiosk,
    serviceStops.locals,
  ]) {
    txt(c, p.name.toUpperCase(), p.x, p.y + 16, 8, '#554f43');
  }
  for (const [i, p] of Object.values(portBays).entries()) {
    c.strokeStyle = '#e4cd9b';
    c.lineWidth = 2;
    c.strokeRect(p.x - 23, p.y - 13, 46, 26);
    txt(c, ['TICKET', 'SKIFF', 'LIFT'][i], p.x, p.y + 3, 8, '#515d56');
  }
  txt(c, 'ICEHOUSE NET LOFT', 2028, 865, 8, '#344f4e');
  fill(c, '#58484b', 2057, 1163, 81, 13);
  txt(c, 'OLD SPOOL CAY', 2097, 1173, 9, '#ffe0a1');
  txt(c, 'PELICAN SLIP', 458, 898, 8, '#354742');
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
    [5230, 601, '↑ BRINEHOOK'],
    [4640, 72, '← IMPOUND'],
    [4660, -210, 'SLUICE →'],
    [5240, -1098, 'CITY →'],
    [5260, -1460, 'PINEGLASS ↑'],
    [7290, 712, 'BEACH →'],
    [7350, 958, '← BERTH 9'],
  ] as const)
    txt(c, word, x, y + 3, 10, '#ecdec1');
  for (const b of lotBlocks) {
    fill(c, '#71826b', b.x + 2, b.y + 3, b.w + 1, b.h - 1);
    round(c, '#c3ab76', b.x, b.y, b.w, b.h, 2);
  }
}
