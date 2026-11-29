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
function paintHeading(c: CanvasRenderingContext2D, a: number) {
  const cs = Math.cos(a),
    sn = Math.sin(a);
  const project = ([x, y, z]: Vertex) => [
    32 + x * cs - y * sn,
    32 + (x * sn + y * cs) * 0.88 - z * 0.9,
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
  const front = sn > 0 ? 1 : -1,
    side = cs >= 0 ? 1 : -1;
  c.save();
  c.translate(36, 35);
  c.scale(1, 0.88);
  c.rotate(a);
  c.fillStyle = '#292c3266';
  c.beginPath();
  c.ellipse(0, 0, 23, 9, 0, 0, 2 * Math.PI);
  c.fill();
  c.restore();
  face('#ba5737', [
    [-21, -8, 6],
    [17, -8, 6],
    [22, -6, 6],
    [22, 6, 6],
    [17, 8, 6],
    [-21, 8, 6],
    [-23, 6, 6],
    [-23, -6, 6],
  ]);
  face('#ad5031', [
    [-22, 8 * side, 2],
    [20, 8 * side, 2],
    [21, 8 * side, 6],
    [-22, 8 * side, 6],
  ]);
  face(front === 1 ? '#bd5e3a' : '#90472f', [
    [front * 22, -7, 2],
    [front * 22, 7, 2],
    [front * 22, 7, 6],
    [front * 22, -7, 6],
  ]);
  face('#f09253', [
    [-21, -7, 6],
    [20, -7, 6],
    [22, -5, 6],
    [22, 5, 6],
    [19, 7, 6],
    [-21, 7, 6],
  ]);
  face(
    '#e7ad78',
    [
      [-20, 6 * side, 6.1],
      [19, 6 * side, 6.1],
      [19, 7 * side, 6.1],
      [-20, 7 * side, 6.1],
    ],
    false,
  );
  face('#50757a', [
    [-15, -7, 6],
    [-9, -5.7, 12],
    [1, -5.7, 12],
    [8, -7, 6],
    [8, 7, 6],
    [1, 5.7, 12],
    [-9, 5.7, 12],
    [-15, 7, 6],
  ]);
  const end = front === 1 ? 8 : -15,
    roof = front === 1 ? 1 : -9;
  face(front === 1 ? '#9cb9af' : '#748f91', [
    [end, -6.8, 6],
    [roof, -5.7, 12],
    [roof, 5.7, 12],
    [end, 6.8, 6],
  ]);
  face('#39545b', [
    [-15, 7 * side, 6.4],
    [-9, 5.7 * side, 12],
    [1, 5.7 * side, 12],
    [8, 7 * side, 6.4],
  ]);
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
  face('#e9aa72', [
    [-9, -5.7, 12],
    [1, -5.7, 12],
    [1, 5.7, 12],
    [-9, 5.7, 12],
  ]);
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
export function paintCoupeSheet(c: CanvasRenderingContext2D) {
  for (let n = 0; n < HEADINGS; n++) {
    c.save();
    c.translate((n % COLS) * CELL, Math.floor(n / COLS) * CELL);
    paintHeading(c, (n * 2 * Math.PI) / HEADINGS);
    c.restore();
  }
}
