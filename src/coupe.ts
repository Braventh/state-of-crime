import type { TrafficKind } from './street.ts';

// The sheet is baked once. Only heading changes at runtime, not the light or gravity.
export const CELL = 64,
  COLS = 8,
  HEADINGS = 48;
export function carFrame(angle: number) {
  return (
    ((Math.round((angle * HEADINGS) / (2 * Math.PI)) % HEADINGS) + HEADINGS) %
    HEADINGS
  );
}
type Vertex = [number, number, number];
const paint = {
  coupe: [
    '#ba5737',
    '#ad5031',
    '#bd5e3a',
    '#90472f',
    '#f09253',
    '#e7ad78',
    '#e9aa72',
  ],
  wagon: [
    '#356b67',
    '#396b64',
    '#529589',
    '#365955',
    '#78b4a1',
    '#eddaa6',
    '#cdd5ab',
  ],
  taxi: [
    '#b18136',
    '#ab7738',
    '#d39a49',
    '#88643b',
    '#efbc5d',
    '#fae1a3',
    '#e9c77b',
  ],
  patrol: [
    '#2b3c46',
    '#2c414e',
    '#425464',
    '#283841',
    '#3a4d58',
    '#c7cdbd',
    '#e0ded0',
  ],
  pickup: [
    '#934838',
    '#9d4b38',
    '#c57651',
    '#733c34',
    '#d77f52',
    '#e1b98a',
    '#e6bc86',
  ],
  van: [
    '#698890',
    '#609096',
    '#92afb2',
    '#657780',
    '#e3e0c8',
    '#97c9b7',
    '#f7efd3',
  ],
  roadster: [
    '#853f62',
    '#92476d',
    '#ad6289',
    '#713951',
    '#dc729a',
    '#f4cab8',
    '#dfbac8',
  ],
} satisfies Record<TrafficKind | 'coupe', string[]>;

function paintHeading(
  c: CanvasRenderingContext2D,
  a: number,
  kind: keyof typeof paint,
) {
  const cs = Math.cos(a),
    sn = Math.sin(a);
  const [body, flank, nose, tail, hood, trim, cap] = paint[kind];
  const length = kind === 'roadster' ? 0.86 : 1;
  const project = ([x, y, z]: Vertex) => [
    32 + x * length * cs - y * sn,
    32 + (x * length * sn + y * cs) * 0.88 - z * 0.9,
  ];
  function face(col: string, vs: Vertex[], edge = true) {
    c.beginPath();
    vs.forEach((v, i) => {
      const [x, y] = project(v);
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    });
    c.closePath();
    c.fillStyle = col;
    c.fill();
    if (edge) {
      c.strokeStyle = '#452e2e';
      c.lineWidth = 0.65;
      c.stroke();
    }
  }
  function panel(
    color: string,
    x1: number,
    x2: number,
    y1: number,
    y2: number,
    z: number,
    edge = false,
  ) {
    face(
      color,
      [
        [x1, y1, z],
        [x2, y1, z],
        [x2, y2, z],
        [x1, y2, z],
      ],
      edge,
    );
  }
  const front = sn > 0 ? 1 : -1,
    side = cs >= 0 ? 1 : -1;
  c.save();
  c.translate(36, 35);
  c.scale(1, 0.88);
  c.rotate(a);
  c.fillStyle = '#292c3266';
  c.beginPath();
  c.ellipse(0, 0, 23 * length, 9, 0, 0, 2 * Math.PI);
  c.fill();
  c.restore();
  face(body, [
    [-21, -8, 6],
    [17, -8, 6],
    [22, -6, 6],
    [22, 6, 6],
    [17, 8, 6],
    [-21, 8, 6],
    [-23, 6, 6],
    [-23, -6, 6],
  ]);
  face(flank, [
    [-22, 8 * side, 2],
    [20, 8 * side, 2],
    [21, 8 * side, 6],
    [-22, 8 * side, 6],
  ]);
  face(front === 1 ? nose : tail, [
    [front * 22, -7, 2],
    [front * 22, 7, 2],
    [front * 22, 7, 6],
    [front * 22, -7, 6],
  ]);
  face(hood, [
    [-21, -7, 6],
    [20, -7, 6],
    [22, -5, 6],
    [22, 5, 6],
    [19, 7, 6],
    [-21, 7, 6],
  ]);
  face(
    trim,
    [
      [-20, 6 * side, 6.1],
      [19, 6 * side, 6.1],
      [19, 7 * side, 6.1],
      [-20, 7 * side, 6.1],
    ],
    false,
  );
  function cab(
    back: number,
    pillar: number,
    roofFront: number,
    baseFront: number,
    h: number,
  ) {
    face('#50757a', [
      [back, -7, 6],
      [pillar, -5.7, h],
      [roofFront, -5.7, h],
      [baseFront, -7, 6],
      [baseFront, 7, 6],
      [roofFront, 5.7, h],
      [pillar, 5.7, h],
      [back, 7, 6],
    ]);
    const end = front === 1 ? baseFront : back,
      roof = front === 1 ? roofFront : pillar;
    face(front === 1 ? '#9cb9af' : '#748f91', [
      [end, -6.8, 6],
      [roof, -5.7, h],
      [roof, 5.7, h],
      [end, 6.8, 6],
    ]);
    face('#39545b', [
      [back, 7 * side, 6.4],
      [pillar, 5.7 * side, h],
      [roofFront, 5.7 * side, h],
      [baseFront, 7 * side, 6.4],
    ]);
    if (roofFront - pillar >= 10)
      face(
        '#dac39b',
        [
          [-8, 5.7 * side, 12],
          [-6.8, 5.7 * side, 12],
          [-6, 7 * side, 6.4],
          [-7.2, 7 * side, 6.4],
        ],
        false,
      );
    panel(cap, pillar, roofFront, -5.7, 5.7, h, true);
  }
  if (kind === 'pickup') {
    // High single cab, open ribbed bed and a pale tailgate.
    panel('#573b36', -21, -4, -6.5, 6.5, 6.2, true);
    for (const y of [-4, 0, 4]) panel('#946950', -19, -5, y, y + 0.85, 6.3);
    for (const y of [-7.5, 6.2]) panel(trim, -22, -3, y, y + 1.3, 7, true);
    cab(-4, -2, 6, 13, 13);
  } else if (kind === 'van') {
    cab(-20, -18, 6, 15, 14.5);
    // Enclosed cargo box, sea-green tide stripe, refrigeration grille.
    const wall = (
      color: string,
      a: number,
      b: number,
      lo: number,
      hi: number,
    ) =>
      face(
        color,
        [
          [a, 7 * side, lo],
          [b, 7 * side, lo],
          [b, 6 * side, hi],
          [a, 6 * side, hi],
        ],
        false,
      );
    wall('#d3d7c5', -20, 1, 6, 14.2);
    wall('#43928c', -19, 1, 7.2, 9);
    panel('#b8c8bd', -13, -5, -4, 4, 15, true);
    for (const x of [-12, -10, -8]) panel('#6f8580', x, x + 0.9, -3, 3, 15.1);
  } else if (kind === 'roadster') {
    // An open cockpit: twin seats, low windscreen and bonnet stripes.
    panel('#422f43', -12, 4, -6.1, 6.1, 6.4, true);
    for (const y of [-5.1, 1]) {
      panel('#d4ac83', -10, -5, y, y + 4, 7.3, true);
      panel('#8d6756', -11, -9, y, y + 4, 8.5);
    }
    face('#a5d4cf', [
      [5, -6.8, 6.5],
      [2, -6.2, 10],
      [2, 6.2, 10],
      [5, 6.8, 6.5],
    ]);
    for (const y of [-3.6, 1.8]) panel('#f1c3bb', 6.5, 20, y, y + 1.8, 6.2);
  } else {
    cab(kind === 'wagon' ? -20 : -15, kind === 'wagon' ? -17 : -9, 1, 8, 12);
  }
  if (kind === 'wagon') {
    // A longboard strapped to the island wagon's roof rack.
    face('#d68a63', [
      [-20, 0, 13],
      [-16, -2.5, 13],
      [-5, -2.5, 13],
      [1, 0, 13],
      [-5, 2.5, 13],
      [-16, 2.5, 13],
    ]);
    for (const x of [-13, -6])
      face(
        '#524944',
        [
          [x, -3.2, 13.2],
          [x + 1.1, -3.2, 13.2],
          [x + 1.1, 3.2, 13.2],
          [x, 3.2, 13.2],
        ],
        false,
      );
  } else if (kind === 'taxi') {
    face('#3c3a37', [
      [-7, -4, 12.3],
      [-2, -4, 12.3],
      [-2, 4, 12.3],
      [-7, 4, 12.3],
    ]);
    face(
      '#fff0ae',
      [
        [-6.3, -3.4, 13.6],
        [-2.7, -3.4, 13.6],
        [-2.7, 3.4, 13.6],
        [-6.3, 3.4, 13.6],
      ],
      false,
    );
    for (let x = -12; x < 12; x += 4)
      face(
        '#4f4939',
        [
          [x, side * 8, 3],
          [x + 2, side * 8, 3],
          [x + 2, side * 8, 5],
          [x, side * 8, 5],
        ],
        false,
      );
  } else if (kind === 'patrol') {
    const sy = side * 8.1;
    face(
      '#e3e0cb',
      [
        [-9, sy, 2.4],
        [6, sy, 2.4],
        [6, sy, 6],
        [-9, sy, 6],
      ],
      false,
    );
    face(
      '#a77e36',
      [
        [-3, sy, 5.8],
        [0, sy, 5.8],
        [-0.5, sy, 4],
        [-1.5, sy, 3],
        [-3, sy, 4],
      ],
      false,
    );
    face('#27333b', [
      [-6, -6, 12.2],
      [-2, -6, 12.2],
      [-2, 6, 12.2],
      [-6, 6, 12.2],
    ]);
    for (const y of [-5.5, 0.9])
      face(
        y < 0 ? '#c65551' : '#6ea8c6',
        [
          [-5.6, y, 13.7],
          [-2.4, y, 13.7],
          [-2.4, y + 4.6, 13.7],
          [-5.6, y + 4.6, 13.7],
        ],
        false,
      );
  }
  for (const x of [-14, 14]) {
    const [wx, wy] = project([x, 8.1 * side, 2.6]);
    const rx = Math.max(1.1, Math.abs(cs) * 3.35);
    c.fillStyle = '#252c2f';
    c.beginPath();
    c.ellipse(wx, wy, rx, 3.2, 0, 0, 7);
    c.fill();
    c.fillStyle = '#b9a995';
    c.beginPath();
    c.ellipse(wx, wy, rx * 0.55, 1.7, 0, 0, 7);
    c.fill();
  }
  for (const y of [-5, 5])
    face(
      front === 1 ? '#f8dc98' : '#cd4337',
      [
        [22.1 * front, y - 1.6, 5.5],
        [22.1 * front, y + 1.6, 5.5],
        [22.1 * front, y + 1.6, 3.8],
        [22.1 * front, y - 1.6, 3.8],
      ],
      false,
    );
  face(
    '#b3a89c',
    [
      [22.6 * front, -7.5, 2.4],
      [22.6 * front, 7.5, 2.4],
      [22.6 * front, 7.5, 1],
      [22.6 * front, -7.5, 1],
    ],
    false,
  );
}
export function paintCoupeSheet(
  c: CanvasRenderingContext2D,
  kind: keyof typeof paint = 'coupe',
) {
  for (let n = 0; n < HEADINGS; n++) {
    c.save();
    c.translate((n % COLS) * CELL, Math.floor(n / COLS) * CELL);
    paintHeading(c, (n * 2 * Math.PI) / HEADINGS, kind);
    c.restore();
  }
}
