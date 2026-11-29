export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };
export type Island = Box & { r: number };
export const WIDTH = 1760,
  HEIGHT = 1080;
export const islands: Island[] = [
  { x: 65, y: 120, w: 690, h: 810, r: 115 },
  { x: 1000, y: 90, w: 675, h: 870, r: 120 },
];
export const spans = [345, 745];
export const bridges = spans.map((y) => ({ x: 655, y: y - 26, w: 455, h: 52 }));
export const westX = 525,
  eastX = 1240;
export const pickup = { x: 384, y: 550 };
export const start = { x: 321, y: 533 };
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
    x: 997,
    y: 677,
    w: 142,
    h: 40,
    top: 'GULLWING YARD',
    bottom: '↑ NEXT LEFT',
  },
];
export const roads: Box[] = [
  ...spans.map((y) => ({
    x: westX - 29,
    y: y - 26,
    w: eastX - westX + 58,
    h: 52,
  })),
  { x: westX - 29, y: 242, w: 58, h: 598 },
  { x: eastX - 29, y: 226, w: 58, h: 615 },
  { x: 238, y: 548, w: 291, h: 50 },
  { x: eastX, y: 525, w: 339, h: 50 },
];
export const pads: Box[] = [
  { x: 235, y: 471, w: 230, h: 125 },
  { x: 1290, y: 451, w: 278, h: 153 },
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
export type Building = Box & { color: string; label?: string };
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
  { x: 1077, y: 461, w: 85, h: 65, color: '#acc1ab' },
  { x: 1102, y: 621, w: 63, h: 62, color: '#d6a27c' },
  { x: 1350, y: 642, w: 100, h: 58, color: '#86afa7' },
  { x: 1470, y: 785, w: 91, h: 60, color: '#ca9579' },
  { x: 1314, y: 823, w: 87, h: 58, color: '#c5b986' },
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
  const keepClear = [...roads, ...pads, ...buildings, ...lotBlocks, ...signs];
  for (let n = 0; n < 460; n++) {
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
export function walkable(p: Point, r: number) {
  return (
    (islands.some((b) => onIsland(p, b, r)) ||
      bridges.some((b) => inBox(p, b, r))) &&
    !solids.some((b) => inBox(p, b, -r))
  );
}
export function paved(p: Point) {
  return [...roads, ...pads].some((b) => inBox(p, b));
}
