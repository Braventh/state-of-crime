import {
  WIDTH,
  HEIGHT,
  NORTH,
  SOUTH,
  landforms,
  beach,
  backwaters,
  allDecks,
  skiffPiers,
  skiffStops,
  regionalStops,
  islands,
  strand,
  ward,
  campaignStops,
  footbridge,
  roads,
  sights,
  traceCoast,
  type Point,
} from './world.ts';

export function plotBeacon(c: CanvasRenderingContext2D, p: Point) {
  const x = (p.x * c.canvas.width) / WIDTH,
    y = ((p.y - NORTH) * c.canvas.height) / HEIGHT;
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI / 4);
  c.fillStyle = '#81ffd9';
  c.fillRect(-3, -3, 6, 6);
  c.strokeStyle = '#153d3c';
  c.strokeRect(-3, -3, 6, 6);
  c.restore();
}

export function paintChart(
  c: CanvasRenderingContext2D,
  detail = false,
  actor?: Point,
  stamps: (typeof sights)[number]['id'][] = [],
) {
  const { width: w, height: h } = c.canvas;
  const sx = w / WIDTH,
    sy = h / HEIGHT;
  c.save();
  c.scale(sx, sy);
  c.translate(0, -NORTH);
  c.fillStyle = '#254c52';
  c.fillRect(0, NORTH, WIDTH, HEIGHT);
  if (detail) {
    c.strokeStyle = '#31585c';
    c.lineWidth = 1 / sx;
    c.beginPath();
    for (let x = 0; x < WIDTH; x += 300) {
      c.moveTo(x, NORTH);
      c.lineTo(x, SOUTH);
    }
    for (let y = NORTH; y < SOUTH; y += 300) {
      c.moveTo(0, y);
      c.lineTo(WIDTH, y);
    }
    c.stroke();
  }
  for (const b of landforms) {
    traceCoast(c, b);
    c.lineJoin = 'round';
    c.strokeStyle = '#45797a';
    c.lineWidth = 34;
    c.stroke();
    c.fillStyle =
      b === strand || b === beach
        ? '#b6a47a'
        : b === ward
          ? '#879895'
          : '#75866b';
    c.fill();
    c.strokeStyle = '#babc91';
    c.lineWidth = 7;
    c.stroke();
  }
  for (const b of backwaters) {
    traceCoast(c, b);
    c.fillStyle = '#315d60';
    c.fill();
  }
  c.fillStyle = '#c3b690';
  for (const r of roads) c.fillRect(r.x, r.y, r.w, r.h);
  c.fillStyle = '#f1d79e';
  for (const b of allDecks) c.fillRect(b.x, b.y, b.w, b.h);
  for (const b of Object.values(skiffPiers)) c.fillRect(b.x, b.y, b.w, b.h);
  c.fillStyle = '#e1b482';
  c.fillRect(footbridge.x, footbridge.y, footbridge.w, footbridge.h);
  c.restore();
  if (!detail) return;

  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  function caption(s: string, x: number, y: number) {
    const half = c.measureText(s).width / 2 + 2;
    c.fillText(s, Math.max(half, Math.min(w - half, x)), y);
  }
  // Keep permanent place names offshore so objective overlays stay readable.
  for (const [i, b] of islands.entries()) {
    const x = (b.x + b.w / 2) * sx,
      y = (b.y - NORTH) * sy;
    const labelY = Math.max(9, y - 13);
    c.strokeStyle = '#82aba3';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, labelY + 6);
    c.lineTo(x, y + 3);
    c.stroke();
    c.fillStyle = '#f7ecca';
    c.font = 'bold 10px monospace';
    const name = b === ward ? 'Giltwater City' : b.name.replace(/ Key$/, '');
    caption(name.toUpperCase(), x, labelY);
    const site = sights.find((p) => p.district === b.name);
    if (!site) continue;
    const dotX = site.x * sx,
      dotY = (site.y - NORTH) * sy;
    const legendY = h - (i === 0 ? 12 : 16);
    const color = stamps.includes(site.id) ? '#ffc477' : '#a4dacf';
    c.strokeStyle = '#82aba3';
    c.beginPath();
    c.moveTo(dotX, dotY);
    c.lineTo(dotX, legendY - 8);
    c.stroke();
    c.fillStyle = color;
    c.fillRect(dotX - 2.5, dotY - 2.5, 5, 5);
    c.font = '10px monospace';
    caption(site.name, dotX, legendY);
  }
  for (const [id, stop] of Object.entries(campaignStops)) {
    const x = stop.x * sx,
      y = (stop.y - NORTH) * sy;
    c.fillStyle = '#2c4a4b';
    c.strokeStyle = '#f1dab0';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(x, y, 2.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    if (id === 'pelican' || id === 'isles') continue;
    const labelY = h - (id === 'city' ? 21 : 8);
    c.strokeStyle = '#82aba3';
    c.beginPath();
    c.moveTo(x, y + 4);
    c.lineTo(x, labelY - 6);
    c.stroke();
    c.fillStyle = '#f4e5c1';
    c.font = '9px monospace';
    caption(stop.name, x, labelY);
  }
  const districts = [
    [skiffStops.rescue, 'OLD SPOOL CAY', 22, 6],
    [regionalStops.garage, 'BRINEHOOK PORT', -13, -14],
    [regionalStops.marsh, 'CINDER MARSH', 35, 8],
    [regionalStops.mill, 'KETTLE CANE FLATS', 45, -10],
    [regionalStops.ridge, 'PINEGLASS RIDGE', 0, -10],
    [regionalStops.beach, 'FOAMLINE BEACH', 0, -34],
    [regionalStops.port, 'BERTH NINE', 25, -10],
  ] as const;
  for (const [p, label, dx, dy] of districts) {
    const x = p.x * sx,
      y = (p.y - NORTH) * sy;
    c.fillStyle = '#ffda93';
    c.fillRect(x - 2, y - 2, 4, 4);
    c.font = 'bold 9px monospace';
    caption(label, x + dx, y + dy);
  }
  if (actor) {
    c.beginPath();
    c.arc(actor.x * sx, (actor.y - NORTH) * sy, 4.5, 0, Math.PI * 2);
    c.fillStyle = '#fff7d4';
    c.fill();
    c.strokeStyle = '#23373d';
    c.lineWidth = 2;
    c.stroke();
  }
  c.restore();
}
