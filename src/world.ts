export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };
export type Island = Box & { r: number };
export const WIDTH = 2992,
  HEIGHT = 1856;
export const islands: Island[] = [
  { x: 60, y: 120, w: 715, h: 1420, r: 110 },
  { x: 1010, y: 108, w: 1730, h: 754, r: 115 },
  { x: 985, y: 1045, w: 915, h: 638, r: 145 },
  { x: 2140, y: 996, w: 726, h: 748, r: 150 },
];
export const spans = [345, 1335];
export const footbridge = { x: 741, y: 545, w: 300, h: 33 };
export const bridges = [
  ...spans.map((y) => ({ x: 740, y: y - 26, w: 308, h: 52 })),
  { x: 1211, y: 839, w: 58, h: 231 },
  { x: 2451, y: 839, w: 58, h: 186 },
];
export const westX = 525,
  eastX = 1240;
export const pickup = { x: 384, y: 550 };
export const start = { x: 1100, y: 555 };
export const keyBox = { x: 1072, y: 540 };
export const ledger = { x: 1399, y: 486 };
export const drop: Box = { x: 1421, y: 503, w: 75, h: 76 };
export const dropCenter = { x: drop.x + drop.w / 2, y: drop.y + drop.h / 2 };
export const signs = [
  {
    x: 564,
    y: 507,
    w: 126,
    h: 42,
    top: '↑ NORTH SPAN',
    bottom: '↓ SOUTH SPAN',
  },
  {
    x: 1047,
    y: 1258,
    w: 142,
    h: 40,
    top: 'GULLWING YARD',
    bottom: '↑ TIDE CUT',
  },
  {
    x: 1278,
    y: 598,
    w: 142,
    h: 42,
    top: 'GULLWING YARD',
    bottom: '↑ NEXT RIGHT',
  },
  {
    x: 2240,
    y: 602,
    w: 150,
    h: 42,
    top: 'LATCH FERRY',
    bottom: '→ THEN SOUTH',
  },
];
export const roads: Box[] = [
  ...spans.map((y) => ({
    x: westX - 29,
    y: y - 26,
    w: eastX - westX + 58,
    h: 52,
  })),
  { x: westX - 29, y: 242, w: 58, h: 1145 },
  { x: eastX - 29, y: 226, w: 58, h: 1145 },
  { x: 238, y: 548, w: 291, h: 50 },
  { x: eastX, y: 525, w: 1269, h: 50 },
  { x: 223, y: 981, w: 302, h: 48 },
  { x: 223, y: 1000, w: 48, h: 359 },
  { x: 223, y: 1311, w: 303, h: 48 },
  { x: 1240, y: 1310, w: 485, h: 50 },
  { x: 1675, y: 1170, w: 50, h: 374 },
  { x: 1370, y: 1494, w: 340, h: 50 },
  { x: 1370, y: 1330, w: 50, h: 210 },
  { x: 1765, y: 316, w: 743, h: 50 },
  { x: 1765, y: 316, w: 50, h: 259 },
  { x: 2451, y: 316, w: 58, h: 1208 },
  { x: 2240, y: 1175, w: 436, h: 50 },
  { x: 2626, y: 1175, w: 50, h: 365 },
  { x: 2240, y: 1490, w: 436, h: 50 },
  { x: 2240, y: 1200, w: 50, h: 330 },
];
export const walks: Box[] = [
  { x: 420, y: 548, w: 825, h: 25 },
  { x: 1040, y: 517, w: 95, h: 45 },
];
export const pads: Box[] = [
  { x: 235, y: 471, w: 230, h: 125 },
  { x: 1290, y: 451, w: 278, h: 153 },
  { x: 1630, y: 1142, w: 176, h: 111 },
  { x: 2520, y: 1410, w: 156, h: 130 },
  { x: 183, y: 935, w: 130, h: 94 },
];
export const lotBlocks: Box[] = Array.from({ length: 5 }, (_, i) => ({
  x: 320 + i * 22,
  y: 615,
  w: 12,
  h: 8,
}));
export const wheelStops: Box[] = pads.flatMap((p) => {
  const stops: Box[] = [];
  for (let x = p.x + 12; x < p.x + p.w - 18; x += 41)
    stops.push({ x: x + 7, y: p.y + 9, w: 20, h: 4 });
  return stops;
});
export type Front = 'flats' | 'ice' | 'ferry' | 'watch';
export type Building = Box & { color: string; label?: string; front?: Front };
export const buildings: Building[] = [
  { x: 231, y: 407, w: 171, h: 73, color: '#e79b73', label: 'PELICAN SERVICE' },
  { x: 198, y: 230, w: 92, h: 54, color: '#77a7a0' },
  { x: 325, y: 202, w: 89, h: 70, color: '#d6a775' },
  { x: 579, y: 202, w: 78, h: 62, color: '#9dbbad' },
  { x: 579, y: 424, w: 92, h: 62, color: '#da9578' },
  { x: 573, y: 570, w: 85, h: 79, color: '#d8bf83' },
  { x: 235, y: 657, w: 121, h: 57, color: '#99b3a4' },
  { x: 282, y: 770, w: 113, h: 59, color: '#df9d8a' },
  { x: 573, y: 810, w: 88, h: 55, color: '#82a9a1' },
  { x: 1320, y: 372, w: 184, h: 76, color: '#c09b7e', label: 'GULLWING YARD' },
  { x: 1113, y: 203, w: 81, h: 71, color: '#cf927c' },
  { x: 1340, y: 207, w: 85, h: 62, color: '#8fae99' },
  { x: 1485, y: 233, w: 70, h: 73, color: '#d9b57f' },
  { x: 1020, y: 444, w: 112, h: 73, color: '#acc1ab', front: 'flats' },
  { x: 1102, y: 621, w: 63, h: 62, color: '#d6a27c' },
  { x: 1350, y: 642, w: 100, h: 58, color: '#86afa7' },
  { x: 1470, y: 785, w: 91, h: 60, color: '#ca9579' },
  { x: 1314, y: 787, w: 87, h: 58, color: '#c5b986' },
  { x: 1620, y: 1092, w: 166, h: 46, color: '#8fae99', front: 'ice' },
  { x: 2510, y: 1324, w: 102, h: 64, color: '#e79b73', front: 'ferry' },
  { x: 198, y: 866, w: 100, h: 64, color: '#d8bf83', front: 'watch' },
  ...[
    [1650, 404],
    [1894, 404],
    [2024, 219],
    [2180, 242],
    [2316, 425],
    [2540, 452],
    [1825, 677],
    [1980, 689],
    [2150, 656],
    [242, 1100],
    [346, 1198],
    [428, 1410],
    [1152, 1184],
    [1495, 1187],
    [1528, 1436],
    [2300, 1100],
    [2520, 1080],
    [2315, 1374],
  ].map(([x, y], i) => ({
    x,
    y,
    w: 75 + (i % 3) * 13,
    h: 48 + (i % 2) * 9,
    color: '#a5aba0',
  })),
];
export const sights = [
  {
    id: 'weather',
    name: 'Squall Watch',
    x: 276,
    y: 974,
    district: 'Squall Watch Road',
    note: 'The storm board lists every hurricane since 1960. Somebody keeps adding ex-wives.',
  },
  {
    id: 'ice',
    name: 'Cracked Ice Works',
    x: 1754,
    y: 1193,
    district: 'Lowhook Key',
    note: 'A freezer door advertises BAIT / ICE / WEDDINGS. Only two prices are crossed out.',
  },
  {
    id: 'ferry',
    name: 'Latch Ferry',
    x: 2554,
    y: 1473,
    district: 'Latch Ferry Key',
    note: 'The last sailing was twelve summers ago. The ticket machine still takes exact change.',
  },
] as const;
export function placeName(p: Point) {
  if (inBox(p, footbridge)) return 'Widow’s Walk';
  if (inBox(p, bridges[0])) return 'North Span';
  if (inBox(p, bridges[1])) return 'South Span';
  if (inBox(p, bridges[2])) return 'Tide Cut';
  if (inBox(p, bridges[3])) return 'Latch Causeway';
  if (p.x < 800) return p.y > 855 ? 'Squall Watch Road' : 'Pelican Key';
  if (p.y > 985) return p.x > 2000 ? 'Latch Ferry Key' : 'Lowhook Key';
  if (p.x < 1195) return 'Gullwing Flats';
  return p.x < 1630 ? 'Gullwing Yard' : 'Boxcar Quay';
}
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
  const dx = p.x - Math.max(b.x + b.r, Math.min(b.x + b.w - b.r, p.x));
  const dy = p.y - Math.max(b.y + b.r, Math.min(b.y + b.h - b.r, p.y));
  return Math.hypot(dx, dy) <= b.r - margin;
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
    ...walks,
    ...buildings,
    ...lotBlocks,
    ...signs,
  ];
  for (let n = 0; n < 950; n++) {
    const p = { x: rand() * WIDTH, y: rand() * HEIGHT };
    if (
      islands.some((b) => onIsland(p, b, 14)) &&
      !keepClear.some((b) => inBox(p, b, -14))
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
    (islands.some((b) => onIsland(p, b, r)) ||
      bridges.some((b) => inBox(p, b, r)) ||
      (onFoot && inBox(p, footbridge, r))) &&
    !solids.some((b) => inBox(p, b, -r))
  );
}
const pavement = [...roads, ...pads];
export function paved(p: Point) {
  return pavement.some((b) => inBox(p, b));
}
