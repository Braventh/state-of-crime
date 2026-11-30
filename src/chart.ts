import {
  WIDTH,
  HEIGHT,
  islands,
  footbridge,
  roads,
  sights,
  ledger,
  pickup,
} from './world.ts';
import type { Point } from './world.ts';
import type { Stamp } from './chapter.ts';

export function paintChart(
  c: CanvasRenderingContext2D,
  detail = false,
  actor?: Point,
  stamps: Stamp[] = [],
) {
  const { width: w, height: h } = c.canvas;
  c.save();
  c.scale(w / WIDTH, h / HEIGHT);
  c.fillStyle = '#254c52';
  c.fillRect(0, 0, WIDTH, HEIGHT);
  for (const b of islands) {
    c.beginPath();
    c.roundRect(b.x, b.y, b.w, b.h, b.r);
    c.fillStyle = '#74886e';
    c.fill();
    c.strokeStyle = '#bbbd92';
    c.lineWidth = 8;
    c.stroke();
  }
  c.fillStyle = '#d3c393';
  for (const r of roads) c.fillRect(r.x, r.y, r.w, r.h);
  c.fillStyle = '#eedebc';
  c.fillRect(footbridge.x, footbridge.y, footbridge.w, footbridge.h);
  c.restore();
  if (!detail) return;
  function mark(p: Point, name: string, color: string, side = 1) {
    const x = (p.x * w) / WIDTH,
      y = (p.y * h) / HEIGHT;
    c.fillStyle = color;
    c.fillRect(x - 3, y - 3, 6, 6);
    c.font = 'bold 12px monospace';
    c.textAlign = side > 0 ? 'left' : 'right';
    c.strokeStyle = '#203c3f';
    c.lineWidth = 3;
    c.strokeText(name, x + side * 6, y - 5);
    c.fillStyle = '#fff2cf';
    c.fillText(name, x + side * 6, y - 5);
  }
  mark(pickup, 'PELICAN', '#e89c60');
  mark(ledger, 'GULLWING', '#f2bf72');
  mark({ x: 900, y: 345 }, 'NORTH SPAN', '#e8dfbf', -1);
  mark({ x: 900, y: 1335 }, 'SOUTH SPAN', '#e8dfbf', -1);
  mark({ x: 900, y: 561 }, 'WIDOW’S WALK', '#eedebc');
  mark({ x: 1240, y: 950 }, 'TIDE CUT', '#e8dfbf');
  c.font = 'bold 12px monospace';
  c.textAlign = 'center';
  c.fillStyle = '#203c3f';
  c.fillText('LOWHOOK KEY', (1450 * w) / WIDTH, (1610 * h) / HEIGHT);
  for (const p of sights)
    mark(
      p,
      p.name.toUpperCase(),
      stamps.includes(p.id) ? '#efba6c' : '#9adad2',
      p.id === 'ferry' ? -1 : 1,
    );
  if (actor) {
    const x = (actor.x * w) / WIDTH,
      y = (actor.y * h) / HEIGHT;
    c.beginPath();
    c.arc(x, y, 5, 0, Math.PI * 2);
    c.fillStyle = '#fff7d4';
    c.fill();
    c.strokeStyle = '#23373d';
    c.lineWidth = 2;
    c.stroke();
  }
}
