import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWaterOverlay } from '../src/water.ts';

function harness(openWater = () => true) {
  const images = [],
    cells = [],
    frames = [];
  const view = {
    x: 0,
    y: 0,
    width: 740,
    height: 440,
    get right() {
      return this.x + this.width;
    },
    get bottom() {
      return this.y + this.height;
    },
  };
  let refreshes = 0,
    writes = 0;
  let pixels = [];
  const scene = {
    cameras: { main: { worldView: view } },
    textures: {
      exists: () => refreshes > 0,
      createCanvas: () => ({
        context: {
          fillRect(x, y) {
            pixels.push([x, y]);
          },
        },
        add(id, source, x, y, w, h) {
          assert.equal(id, frames.length);
          assert.ok(pixels.length > 0);
          assert.ok(
            pixels.every(
              ([u, v]) => u >= x && u < x + w && v >= y && v < y + h,
            ),
          );
          frames.push(pixels.map(([u, v]) => [u - x, v - y]));
          pixels = [];
        },
        refresh() {
          refreshes++;
        },
      }),
    },
    add: {
      image() {
        const image = {
          visible: true,
          frame: 0,
          setPosition(x, y) {
            this.x = x;
            this.y = y;
            return this;
          },
          setVisible(value) {
            this.visible = value;
            return this;
          },
          setFrame(frame) {
            this.frame = frame;
            writes++;
            return this;
          },
          setDepth() {
            return this;
          },
          setFlipX() {
            return this;
          },
        };
        images.push(image);
        return image;
      },
    },
  };
  const update = createWaterOverlay(scene, (p, clearance) => {
    cells.push({ ...p, clearance });
    return openWater(p, clearance);
  });
  const snapshot = () =>
    images.filter((i) => i.visible).map((i) => [i.x, i.y, i.frame]);
  return {
    update,
    view,
    images,
    cells,
    frames,
    snapshot,
    writes: () => writes,
    refreshes: () => refreshes,
  };
}

test('bakes different crest shapes once, then advances only on the 8 Hz scene clock', () => {
  const h = harness();
  assert.equal(h.frames.length, 32);
  assert.notDeepEqual(h.frames[1], h.frames[5]);
  h.update(0);
  const initial = h.snapshot(),
    n = h.writes(),
    checks = h.cells.length;
  assert.ok(initial.length > 0);
  assert.ok(new Set(initial.map(([, , frame]) => frame)).size > 1);
  h.update(124);
  assert.equal(h.writes(), n);
  h.update(125);
  assert.notDeepEqual(h.snapshot(), initial);
  h.update(2000);
  assert.deepEqual(h.snapshot(), initial);
  assert.equal(h.cells.length, checks);
  assert.equal(h.refreshes(), 1);
});

test('culls solid ground and crossings using clearance for the whole animated frame', () => {
  const wet = ({ x, y }, r) => x - r >= 200 && Math.abs(y - 130) > 22 + r;
  const h = harness(wet);
  h.update(250);
  const visible = h.images.filter((i) => i.visible);
  assert.ok(visible.length > 0 && visible.length < h.cells.length);
  for (const i of visible) assert.ok(wet(i, Math.hypot(24, 8)));
  h.view.x = -1000;
  h.update(250);
  assert.equal(h.snapshot().length, 0);
  h.view.x = 0;
  h.update(250);
  assert.deepEqual(
    h.images.filter((i) => i.visible),
    visible,
  );
});

test('reduced motion freezes the phase, not culling when the camera moves', () => {
  const h = harness();
  h.view.width = 21;
  h.view.height = 80;
  h.view.x = 100;
  h.update(1000, true);
  assert.equal(h.snapshot().length, 0);
  h.view.x = 30; // Reveal the same cell, without rebuilding the wave field.
  h.update(2000, true);
  const visible = h.snapshot(),
    n = h.writes();
  assert.equal(visible.length, 1);
  h.update(2125, true);
  assert.deepEqual(h.snapshot(), visible);
  assert.equal(h.writes(), n);
  h.update(2125, false);
  assert.notDeepEqual(h.snapshot(), visible);
});

test('the visible pool and placement checks stay bounded across pans and extreme resizes', () => {
  const h = harness();
  for (const [width, height] of [
    [896, 480],
    [1919, 360],
    [400, 10000],
    [4592, 1360],
    [30000, 30000],
  ]) {
    Object.assign(h.view, { width, height });
    for (let x = 1; x < 2700; x += 257) {
      Object.assign(h.view, { x, y: x + 1 });
      const before = h.cells.length;
      h.update(0);
      assert.ok(h.cells.length - before <= 48);
      assert.ok(h.images.length <= 48);
      for (const [cx, cy] of h.snapshot()) {
        assert.ok(cx + 24 > x && cx - 24 < h.view.right);
        assert.ok(cy + 8 > h.view.y && cy - 8 < h.view.bottom);
      }
    }
  }
});
