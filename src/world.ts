import {
  mainlandCoast,
  barrierCoast,
  pools,
  newDecks,
  districtRoads,
  regionalWalks,
  regionalCourts,
  mainlandDistrict,
  regionalStops,
  portBays,
  portCircuit,
  beachPatrol,
  type Pair,
} from './regions.ts';
export {
  regionalStops,
  portCircuit,
  portGates,
  portBays,
  serviceStops,
} from './regions.ts';
export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };
export type Island = Box & { name: string; coast: Point[] };
export const NORTH = -2460,
  SOUTH = 1360,
  WIDTH = 8220,
  HEIGHT = SOUTH - NORTH;
const bounds: Box = { x: 0, y: NORTH, w: WIDTH, h: HEIGHT };
const points = (pairs: Pair[]): Point[] => pairs.map(([x, y]) => ({ x, y }));

// Cut the corners of the surveyed contour once. The resulting polyline is
// the actual shoreline for the chart, terrain paint, surf and physics.
function key(name: string, knots: Pair[]): Island {
  const coast = knots.flatMap(([x, y], i) => {
    const [u, v] = knots[(i + 1) % knots.length];
    return [
      { x: 0.82 * x + 0.18 * u, y: 0.82 * y + 0.18 * v },
      { x: 0.18 * x + 0.82 * u, y: 0.18 * y + 0.82 * v },
    ];
  });
  const xs = coast.map((p) => p.x),
    ys = coast.map((p) => p.y);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  return { name, coast, x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export const rattlechainKeys = [
  key('Pelican Key', [
    [72, 448],
    [136, 325],
    [246, 286],
    [332, 224],
    [490, 201],
    [561, 245],
    [662, 218],
    [791, 270],
    [777, 395],
    [736, 448],
    [771, 525],
    [778, 607],
    [710, 646],
    [700, 709],
    [764, 744],
    [749, 830],
    [601, 879],
    [527, 852],
    [426, 930],
    [300, 954],
    [231, 885],
    [250, 789],
    [173, 742],
    [187, 685],
    [112, 640],
    [134, 567],
    [73, 537],
  ]),
  key('Gullwing Key', [
    [970, 291],
    [1102, 227],
    [1140, 157],
    [1280, 111],
    [1392, 169],
    [1436, 253],
    [1530, 278],
    [1544, 341],
    [1647, 366],
    [1728, 447],
    [1710, 512],
    [1760, 565],
    [1716, 635],
    [1613, 638],
    [1553, 702],
    [1482, 689],
    [1407, 790],
    [1305, 846],
    [1153, 867],
    [1056, 821],
    [966, 840],
    [977, 734],
    [1038, 652],
    [998, 605],
    [991, 541],
    [958, 518],
    [984, 428],
    [953, 382],
  ]),
  key('Lowhook Key', [
    [1878, 457],
    [2017, 478],
    [2114, 380],
    [2210, 408],
    [2242, 510],
    [2320, 539],
    [2368, 649],
    [2501, 664],
    [2554, 711],
    [2504, 760],
    [2589, 796],
    [2550, 858],
    [2440, 882],
    [2354, 955],
    [2208, 981],
    [2107, 920],
    [1972, 924],
    [1921, 861],
    [1948, 776],
    [1977, 705],
    [2024, 649],
    [1920, 635],
    [1862, 586],
  ]),
  key('Glassfin Key', [
    [2725, 717],
    [2849, 703],
    [2956, 586],
    [3055, 625],
    [3136, 559],
    [3260, 608],
    [3315, 674],
    [3294, 748],
    [3388, 764],
    [3463, 843],
    [3492, 935],
    [3422, 958],
    [3386, 1028],
    [3265, 1041],
    [3226, 1136],
    [3116, 1195],
    [3032, 1156],
    [3058, 1044],
    [2962, 980],
    [2983, 895],
    [2867, 869],
    [2753, 871],
    [2705, 808],
  ]),
  key('Latch Ferry Key', [
    [3692, 822],
    [3806, 822],
    [3860, 752],
    [3851, 653],
    [3919, 571],
    [4010, 551],
    [4108, 454],
    [4239, 462],
    [4266, 536],
    [4398, 570],
    [4431, 659],
    [4380, 748],
    [4421, 827],
    [4510, 847],
    [4478, 920],
    [4381, 968],
    [4299, 1062],
    [4167, 1093],
    [4090, 1010],
    [4016, 985],
    [3912, 1015],
    [3848, 969],
    [3774, 971],
    [3686, 946],
  ]),
];

export const strand = key('Last Exit Strand', [
  [4670, 850],
  [4770, 804],
  [4802, 735],
  [4948, 680],
  [5050, 621],
  [5160, 616],
  [5190, 565],
  [5280, 560],
  [5408, 609],
  [5548, 640],
  [5565, 738],
  [5507, 780],
  [5380, 772],
  [5365, 884],
  [5290, 1004],
  [5258, 1116],
  [5177, 1157],
  [5030, 1108],
  [4923, 1157],
  [4798, 1094],
  [4804, 1000],
  [4710, 987],
  [4660, 936],
]);
export const ward = key('Giltwater City · Lantern Ward', [
  [5648, 643],
  [5719, 608],
  [5683, 510],
  [5735, 432],
  [5732, 301],
  [5808, 219],
  [5982, 185],
  [6130, 104],
  [6285, 139],
  [6370, 202],
  [6515, 153],
  [6671, 82],
  [6830, 118],
  [7030, 78],
  [7240, 142],
  [7500, 135],
  [7620, 1224],
  [7270, 1241],
  [7060, 1158],
  [6840, 1190],
  [6630, 1137],
  [6460, 1165],
  [6270, 1074],
  [6090, 1100],
  [6020, 990],
  [5850, 968],
  [5822, 866],
  [5730, 820],
  [5654, 763],
]);
export const islands = [...rattlechainKeys, strand, ward];
export const mainland = key('Mainland', mainlandCoast),
  beach = key('Foamline Beach', barrierCoast);
export const backwaters = pools.map((p) => key('Cinder Backwater', p));
export const rescueIsland = key('Old Spool Cay', [
  [2042, 1168],
  [2080, 1110],
  [2125, 1096],
  [2164, 1046],
  [2230, 1057],
  [2278, 1032],
  [2317, 1055],
  [2385, 1037],
  [2447, 1080],
  [2451, 1127],
  [2501, 1162],
  [2474, 1216],
  [2494, 1248],
  [2436, 1271],
  [2384, 1315],
  [2338, 1298],
  [2288, 1318],
  [2230, 1280],
  [2192, 1298],
  [2160, 1273],
  [2123, 1272],
  [2100, 1227],
  [2062, 1225],
]);
export const rescueYard = {
  floor: { x: 2116, y: 1124, w: 289, h: 99 },
  positions: points([
    [2144, 1144],
    [2208, 1207],
    [2256, 1131],
    [2334, 1204],
  ]),
};
export const landforms = [...islands, mainland, beach, rescueIsland];

export const campaignStops = {
  pelican: { x: 420, y: 522, name: 'Pelican Dispatch' },
  isles: { x: 3340, y: 857, name: 'Glassfin Canteen' },
  strand: { x: 5080, y: 846, name: 'Sundown Motor Court' },
  city: { x: 6170, y: 649, name: 'Pearl Exchange' },
  finale: { x: 6945, y: 395, name: 'Lantern Hall' },
} as const;

export function traceCoast(c: CanvasRenderingContext2D, b: Island) {
  c.beginPath();
  c.moveTo(b.coast[0].x, b.coast[0].y);
  for (let i = 1; i < b.coast.length; i++) c.lineTo(b.coast[i].x, b.coast[i].y);
  c.closePath();
}

export const spans = [345, 775];
export const westX = 525,
  eastX = 1240;
export const pickup = { x: 384, y: 550 };
export const start = { x: 416, y: 555 };
export const keyBox = { x: 1072, y: 540 };
export const ledger = { x: 1399, y: 486 };
export const drop: Box = { x: 1466, y: 461, w: 40, h: 36 };
export const dropCenter = { x: drop.x + drop.w / 2, y: drop.y + drop.h / 2 };

const roadWidth = 68;
const span = (
  name: string,
  x: number,
  end: number,
  y: number,
  h = roadWidth,
) => ({
  name,
  x,
  y: y - h / 2,
  w: end - x,
  h,
});
export const footbridge = span('Widow’s Walk', 726, 1047, 561.5, 33);
export const bridges = [
  span('North Span', 728, 1028, spans[0]),
  span('South Span', 701, 1030, spans[1]),
  span('Tide Cut', 1676, 1937, 550),
  span('Bottle Strait', 2470, 2800, 795),
  span('Latch Causeway', 3397, 3775, 900),
  span('Last Exit Viaduct', 4405, 4762, 900),
  span('Salt Gate', 5488, 5754, 700),
];

const service: Pair[] = [
  [195, 345],
  [westX, 345],
  [westX, 584],
  [195, 584],
];
const twinSpans: Pair[] = [
  [westX, 345],
  [eastX, 345],
  [eastX, 775],
  [westX, 775],
];
const highway: Pair[] = [
  [eastX, 550],
  [2180, 550],
  [2180, 795],
  [3140, 795],
  [3140, 900],
  [4180, 900],
];
const iceRoad: Pair[] = [
  [2180, 682],
  [2366, 682],
  [2366, 795],
  [2180, 795],
];
const glassRoad: Pair[] = [
  [3140, 795],
  [3250, 795],
  [3250, 994],
  [3140, 994],
];
const ferryRoad: Pair[] = [
  [3960, 900],
  [3960, 655],
  [4180, 655],
  [4180, 900],
];
const ring = (p: Pair[]) => [...p, p[0]];
const strandApproach: Pair[] = [
  [4180, 900],
  [5230, 900],
  [5230, 700],
  [7100, 700],
];
const strandLoop: Pair[] = [
  [5230, 900],
  [5230, 1010],
  [4870, 1010],
  [4870, 900],
];
const northWard: Pair[] = [
  [5910, 700],
  [5910, 440],
  [7100, 440],
  [7100, 700],
];
const quayLoop: Pair[] = [
  [6100, 700],
  [6100, 947],
  [7100, 947],
  [7100, 700],
];
const wardCrosstown: Pair[] = [
  [6490, 270],
  [6490, 947],
];
const hallLoop: Pair[] = [
  [6490, 270],
  [7100, 270],
  [7100, 440],
];
// The regional services turn separately, even when they advance off camera.
const ferryApron: Pair[] = [
  [4290, 900],
  [4290, 860],
  [4270, 860],
  [4270, 900],
];
const strandService: Pair[] = [
  ferryApron[3],
  [5230, 900],
  [5230, 700],
  [7100, 700],
  [7100, 440],
  [5910, 440],
  [5910, 700],
  [5230, 700],
  [5230, 900],
  ...ferryApron.slice(0, -1),
];
function segments(route: Pair[], width: number): Box[] {
  return route.slice(1).map(([x, y], i) => {
    const [u, v] = route[i];
    return {
      x: Math.min(x, u) - width / 2,
      y: Math.min(y, v) - width / 2,
      w: Math.abs(x - u) + width,
      h: Math.abs(y - v) + width,
    };
  });
}
export const roads = [
  ...[service, twinSpans, iceRoad, glassRoad, ferryRoad].flatMap((p) =>
    segments(ring(p), roadWidth),
  ),
  ...segments(highway, roadWidth),
  ...segments(ferryApron, roadWidth),
  ...[
    strandApproach,
    strandLoop,
    northWard,
    quayLoop,
    wardCrosstown,
    hallLoop,
  ].flatMap((p) => segments(p, roadWidth)),
  ...districtRoads.flatMap((p) => segments(p, 76)),
];
export const pads: Box[] = [
  { x: 235, y: 471, w: 230, h: 125 },
  { x: 1290, y: 451, w: 278, h: 115 },
  { x: 1995, y: 794, w: 138, h: 84 },
  { x: 3294, y: 945, w: 76, h: 54 },
  { x: 4043, y: 802, w: 111, h: 62 },
];
export const forecourts: Box[] = [
  ...regionalCourts,
  { x: 4980, y: 834, w: 180, h: 65 },
  { x: 6068, y: 615, w: 188, h: 83 },
  { x: 6846, y: 367, w: 204, h: 73 },
];

const promenades: Pair[][] = [
  [
    [358, 539],
    [485, 539],
    [485, 402],
  ],
  [
    [1130, 561],
    [1032, 561],
    [714, 561],
    [605, 561],
  ],
  [
    [1290, 595],
    [1525, 595],
    [1525, 655],
  ],
  [
    [1988, 503],
    [2140, 503],
    [2140, 634],
  ],
  [
    [2223, 842],
    [2448, 842],
  ],
  [
    [3097, 754],
    [3097, 934],
    [3016, 934],
  ],
  [
    [3290, 937],
    [3364, 937],
  ],
  [
    [4002, 696],
    [4002, 852],
    [4120, 852],
  ],
  [
    [4820, 849],
    [4920, 849],
    [4920, 789],
  ],
  [
    [5035, 952],
    [5179, 952],
    [5179, 1040],
  ],
  [
    [5970, 650],
    [6012, 650],
    [6012, 489],
    [6390, 489],
  ],
  [
    [6148, 756],
    [6148, 897],
    [6425, 897],
  ],
  [
    [6560, 652],
    [6832, 652],
    [6832, 507],
  ],
  [
    [6868, 391],
    [6926, 391],
    [6990, 391],
  ],
  [
    [6585, 1001],
    [6900, 1001],
    [6900, 1060],
  ],
];
promenades.push(...regionalWalks);
export const walks = promenades.flatMap((p) => segments(p, 16));

// Offset each axis-aligned loop to the right of travel, clipping corners so
// actors take short diagonal turns rather than snapping at an intersection.
function rightLane(loop: Pair[]) {
  return loop.flatMap(([x, y], i) => {
    const [a, b] = loop[(i + loop.length - 1) % loop.length];
    const [c, d] = loop[(i + 1) % loop.length];
    const ax = Math.sign(x - a),
      ay = Math.sign(y - b),
      bx = Math.sign(c - x),
      by = Math.sign(d - y);
    const ox = x - (ay + by) * 19,
      oy = y + (ax + bx) * 19;
    return [
      { x: ox - ax * 9, y: oy - ay * 9 },
      { x: ox + bx * 9, y: oy + by * 9 },
    ];
  });
}

const coastRun: Pair[] = [
  ...highway,
  [4180, 655],
  [3960, 655],
  [3960, 900],
  ...highway.slice(1, -1).reverse(),
  [eastX, 550],
  [eastX, 345],
  [195, 345],
  [195, 584],
  [westX, 584],
  [westX, 775],
  [eastX, 775],
];
export const streetRoutes = {
  // Separate turnarounds keep the quayside return clear.
  lanes: [
    rightLane(coastRun),
    rightLane(strandService),
    rightLane(portCircuit.slice(0, -1)),
    rightLane(beachPatrol),
  ],
  walks: promenades.map(points),
};

export const signs = [
  {
    x: 576,
    y: 495,
    w: 126,
    h: 42,
    top: '↑ NORTH SPAN',
    bottom: '↓ SOUTH SPAN',
  },
  { x: 1304, y: 617, w: 130, h: 40, top: 'CHAIN ROAD', bottom: 'LOWHOOK →' },
  { x: 2010, y: 601, w: 108, h: 38, top: 'ICE WORKS', bottom: 'NEXT RIGHT' },
  { x: 2990, y: 855, w: 94, h: 36, top: 'GLASSFIN', bottom: 'CANTEEN ↓' },
  { x: 4036, y: 696, w: 104, h: 33, top: 'LAST FERRY', bottom: 'TICKETS ↓' },
  { x: 4328, y: 825, w: 101, h: 38, top: 'LAST EXIT', bottom: 'STRAND →' },
  { x: 4912, y: 939, w: 114, h: 42, top: 'CITY ↑', bottom: 'ISLES ←' },
  { x: 5773, y: 749, w: 143, h: 42, top: 'LANTERN WARD', bottom: 'MARKET →' },
  { x: 6540, y: 363, w: 116, h: 42, top: 'LANTERN HALL', bottom: 'EAST →' },
];

export const lotBlocks: Box[] = Array.from({ length: 5 }, (_, i) => ({
  x: 320 + i * 22,
  y: 622,
  w: 12,
  h: 8,
}));
export const wheelStops = pads.flatMap((p) => {
  const stops: Box[] = [];
  for (let x = p.x + 12; x < p.x + p.w - 18; x += 41)
    stops.push({ x: x + 7, y: p.y + 9, w: 20, h: 4 });
  return stops;
});
export type Front =
  | 'flats'
  | 'ice'
  | 'ferry'
  | 'watch'
  | 'canteen'
  | 'motel'
  | 'exchange'
  | 'hall'
  | 'hotel'
  | 'depot'
  | 'arcade'
  | 'motorpool'
  | 'boarded'
  | 'sluice'
  | 'sugar'
  | 'ranger'
  | 'beachclub'
  | 'winch';
export type Building = Box & { label?: string; front?: Front };
export const buildings: Building[] = [
  { x: 231, y: 407, w: 171, h: 73, label: 'PELICAN SERVICE' },
  { x: 290, y: 668, w: 114, h: 57, front: 'watch' },
  { x: 1320, y: 372, w: 184, h: 76, label: 'GULLWING YARD' },
  { x: 1020, y: 444, w: 112, h: 73, front: 'flats' },
  { x: 1997, y: 740, w: 136, h: 50, front: 'ice' },
  { x: 3294, y: 802, w: 100, h: 47, front: 'canteen' },
  { x: 4050, y: 745, w: 87, h: 51, front: 'ferry' },
  ...[
    [320, 245],
    [416, 244],
    [585, 268],
    [610, 399],
    [584, 624],
    [294, 822],
    [1090, 264],
    [1299, 220],
    [1328, 279],
    [1455, 304],
    [1350, 685],
    [1112, 665],
    [2050, 588],
    [2148, 439],
    [2242, 588],
    [2407, 703],
    [2235, 874],
    [2897, 696],
    [3012, 672],
    [3154, 655],
    [3175, 714],
    [3142, 1040],
    [3085, 1083],
    [3985, 568],
    [4084, 550],
    [4220, 601],
    [4240, 694],
    [4280, 773],
    [4224, 942],
    [3840, 809],
  ].map(([x, y], i) => ({ x, y, w: 60 + (i % 3) * 11, h: 43 + (i % 2) * 8 })),
  { x: 4982, y: 752, w: 176, h: 72, front: 'motel' },
  { x: 6068, y: 533, w: 198, h: 78, front: 'exchange' },
  { x: 6854, y: 313, w: 180, h: 56, front: 'hall' },
  { x: 6622, y: 515, w: 167, h: 92, front: 'hotel' },
  { x: 6610, y: 777, w: 210, h: 84, front: 'depot' },
  { x: 6208, y: 766, w: 186, h: 85, front: 'arcade' },
  ...[
    [4822, 786, 78, 43],
    [5310, 631, 92, 35],
    [4960, 1058, 87, 41],
    [5810, 345, 103, 55],
    [5982, 350, 145, 49],
    [6180, 277, 106, 104],
    [6320, 296, 97, 84],
    [6016, 883, 38, 34],
    [6287, 527, 118, 85],
    [5795, 505, 61, 80],
    [6612, 310, 167, 44],
    [6800, 179, 180, 43],
    [7190, 330, 154, 92],
    [6930, 520, 110, 115],
    [7187, 568, 136, 72],
    [7185, 769, 163, 103],
    [6890, 779, 126, 98],
    [6222, 998, 158, 53],
    [6525, 1041, 116, 71],
    [7026, 1012, 138, 63],
  ].map(([x, y, w, h]) => ({ x, y, w, h })),
  { x: 4143, y: -612, w: 157, h: 86, front: 'motorpool' },
  { x: 4186, y: -312, w: 192, h: 99, front: 'boarded' },
  { x: 4268, y: 150, w: 91, h: 45, label: 'TICKET OFFICE' },
  { x: 4000, y: -351, w: 38, h: 61, label: 'RAMP HOUSE' },
  { x: 4700, y: -390, w: 123, h: 55, front: 'sluice' },
  { x: 4806, y: -1306, w: 193, h: 78, front: 'sugar' },
  { x: 4970, y: -2114, w: 104, h: 54, front: 'ranger' },
  { x: 7773, y: 353, w: 125, h: 96, front: 'beachclub' },
  { x: 7753, y: 171, w: 127, h: 108, label: 'GULL HOTEL' },
  { x: 7732, y: 774, w: 60, h: 60, label: 'SURF RENTALS' },
  { x: 6927, y: 1043, w: 50, h: 32, label: 'TALLY KIOSK' },
  { x: 2304, y: 1078, w: 109, h: 44, front: 'winch' },
  { x: 2184, y: 1078, w: 58, h: 30, label: 'REEL STORE' },
  { x: 2257, y: 1233, w: 80, h: 34, label: 'PAINT SHOP' },
];
export const sights = [
  {
    id: 'weather',
    name: 'Squall Watch',
    x: 347,
    y: 739,
    district: 'Pelican Key',
    note: 'The storm board lists every hurricane since 1960. Somebody keeps adding ex-wives.',
  },
  {
    id: 'ice',
    name: 'Cracked Ice Works',
    x: 2074,
    y: 823,
    district: 'Lowhook Key',
    note: 'A freezer door advertises BAIT / ICE / WEDDINGS. Only two prices are crossed out.',
  },
  {
    id: 'ferry',
    name: 'Latch Ferry',
    x: 4091,
    y: 813,
    district: 'Latch Ferry Key',
    note: 'The last sailing was twelve summers ago. The ticket machine still takes exact change.',
  },
] as const;

export const skiffPiers = {
  pelican: { x: 443, y: 875, w: 30, h: 125 },
  lowhook: { x: 1868, y: 834, w: 111, h: 28 },
  spool: { x: 1972, y: 1152, w: 158, h: 50 },
};
export const skiffStops = {
  launch: { x: 500, y: 982, name: 'Pelican Slip' },
  cargo: { x: 960, y: 1030, name: 'Spindle Buoy' },
  meet: { x: 1560, y: 1025, name: 'Tin Bell Anchorage' },
  approach: { x: 1820, y: 1110, name: 'Spool Sound' },
  moor: { x: 1942, y: 1177, name: 'Old Spool Landing' },
  land: { x: 1985, y: 1177, name: 'Cay Pier Steps' },
  rescue: { x: 2360, y: 1177, name: 'Winch Hall Yard' },
  home: { x: 458, y: 979, name: 'Pelican Steps' },
} as const;
export const skiffDrops = [
  { x: 736, y: 1008, name: 'Yellow Spar' },
  skiffStops.cargo,
  { x: 1260, y: 974, name: 'Gullwing Float' },
];
export const skiffRoute = [
  skiffStops.launch,
  ...skiffDrops,
  skiffStops.meet,
  skiffStops.approach,
  skiffStops.moor,
];
export const docks: Box[] = [
  { x: 50, y: 473, w: 66, h: 13 },
  { x: 52, y: 505, w: 62, h: 13 },
  skiffPiers.lowhook,
  skiffPiers.spool,
  skiffPiers.pelican,
  { x: 1889, y: 866, w: 72, h: 13 },
  { x: 4370, y: 711, w: 82, h: 13 },
  { x: 4360, y: 740, w: 88, h: 13 },
  { x: 5744, y: 850, w: 94, h: 13 },
];
export function inBox(p: Point, b: Box, margin = 0) {
  return (
    p.x >= b.x + margin &&
    p.x <= b.x + b.w - margin &&
    p.y >= b.y + margin &&
    p.y <= b.y + b.h - margin
  );
}
export function onIsland(p: Point, b: Island, margin = 0) {
  if (!inBox(p, b, margin)) return false;
  let inside = false;
  for (let i = 0, j = b.coast.length - 1; i < b.coast.length; j = i++) {
    const a = b.coast[j],
      z = b.coast[i];
    const dx = z.x - a.x,
      dy = z.y - a.y;
    if (a.y > p.y !== z.y > p.y && p.x < a.x + ((p.y - a.y) * dx) / dy)
      inside = !inside;
    if (margin !== 0) {
      const t = Math.max(
        0,
        Math.min(
          1,
          ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy),
        ),
      );
      if (
        (p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2 <
        margin * margin
      )
        return margin < 0;
    }
  }
  return inside;
}
export const allDecks = [...bridges, ...newDecks];
export function placeName(p: Point) {
  if (inBox(p, skiffPiers.spool)) return skiffStops.moor.name;
  if (inBox(p, skiffPiers.lowhook)) return 'Lowhook Ice Pier';
  if (inBox(p, skiffPiers.pelican)) return skiffStops.launch.name;
  for (const b of [footbridge, ...allDecks]) if (inBox(p, b)) return b.name;
  if (onIsland(p, mainland)) return mainlandDistrict(p);
  return landforms.find((b) => onIsland(p, b))?.name ?? 'Rattlechain Sound';
}
export function openWater(p: Point, clearance = 0) {
  return (
    inBox(p, bounds, clearance) &&
    (!landforms.some((b) => onIsland(p, b, -20 - clearance)) ||
      backwaters.some((b) => onIsland(p, b, 20 + clearance))) &&
    !allDecks.some((b) => inBox(p, b, -8 - clearance)) &&
    !inBox(p, footbridge, -8 - clearance) &&
    !docks.some((b) => inBox(p, b, -6 - clearance))
  );
}
export function rng(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function placePalms() {
  const results: (Point & { scale: number })[] = [];
  const rand = rng(1609);
  const keepClear = [
    ...roads,
    ...pads,
    ...forecourts,
    ...walks,
    ...buildings,
    ...lotBlocks,
    ...signs,
    ...[
      ...sights,
      ...Object.values(campaignStops),
      ...Object.values(regionalStops),
      ...Object.values(portBays),
    ].map((p) => ({
      ...p,
      w: 0,
      h: 0,
    })),
    footbridge,
  ];
  for (let n = 0; n < 2540; n++) {
    const p = {
      x:
        n < 1550
          ? rand() * 4592
          : n < 2370
            ? 4592 + rand() * (7460 - 4592)
            : 7660 + rand() * 390,
      y: rand() * SOUTH,
    };
    if (
      !inBox(p, rescueIsland) &&
      landforms.some((b) => onIsland(p, b, 14)) &&
      !keepClear.some((b) => inBox(p, b, -18))
    ) {
      results.push({ ...p, scale: 0.48 + rand() * 0.62 });
    }
  }
  return results;
}
export const palms = placePalms();
const solids = [
  ...buildings,
  ...lotBlocks,
  ...wheelStops,
  ...signs,
  ...palms.map((p) => ({
    x: p.x - p.scale,
    y: p.y + 3 * p.scale,
    w: 6 * p.scale,
    h: 6 * p.scale,
  })),
];
export function walkable(p: Point, r: number, onFoot = true) {
  return (
    inBox(p, bounds, r) &&
    ((landforms.some((b) => onIsland(p, b, r)) &&
      !backwaters.some((b) => onIsland(p, b, -r))) ||
      allDecks.some((b) => inBox(p, b, r)) ||
      (onFoot &&
        (inBox(p, footbridge, r) ||
          Object.values(skiffPiers).some((b) => inBox(p, b, r))))) &&
    !solids.some((b) => inBox(p, b, -r))
  );
}
const pavement = [...roads, ...pads, ...forecourts];
export function paved(p: Point) {
  return pavement.some((b) => inBox(p, b));
}
