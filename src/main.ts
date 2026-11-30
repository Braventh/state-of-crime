import Phaser from 'phaser';
import './style.css';
import { paintWorld } from './art.ts';
import { frames, scenery, covers, paintProp } from './scenery.ts';
import { CELL, COLS, HEADINGS, carFrame, paintCoupeSheet } from './coupe.ts';
const atlasURL = new URL('./assets/isles.webp', import.meta.url).href;
import { WIDTH, HEIGHT, placeName, sights } from './world.ts';
import { loadNotes, storeNotes } from './exploration.ts';
import { paintChart } from './chart.ts';
import {
  fresh,
  dist,
  step,
  prompt,
  interact,
  objective,
  type DriveMode,
} from './sim.ts';

function el<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}
const keys = new Set<string>();
const actions = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowLeft',
  'ArrowRight',
  'ArrowDown',
  'KeyE',
  'Space',
]);
const held = (...codes: string[]) => codes.some((code) => keys.has(code));
const hud = {
  objective: el('objective'),
  place: el('place'),
  mode: el('mode'),
  speed: el('speed'),
  range: el('range'),
  speaker: el('speaker'),
  line: el('radio-line'),
};
function setText(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value;
}
const mini = el<HTMLCanvasElement>('chart').getContext('2d')!;
const baseMap = document.createElement('canvas');
baseMap.width = 190;
baseMap.height = Math.round((190 * HEIGHT) / WIDTH);
mini.canvas.height = baseMap.height;
el<HTMLCanvasElement>('atlas').height = Math.round((560 * HEIGHT) / WIDTH);
const m = baseMap.getContext('2d')!,
  mx = 190 / WIDTH,
  my = baseMap.height / HEIGHT;
paintChart(m);
const fixed = 1 / 60;
const drivePreference = 'sold-as-is:drive-mode';
const drivingTips = {
  screen:
    'WASD or arrows aim the car in screen directions. Hold two for diagonals. Release to coast; Space brakes.',
  cursor:
    'Point and hold ↑ / W to drive. Hold ↓ / S to brake then reverse. A/D steers without a pointer. Space brakes.',
};
class Isles extends Phaser.Scene {
  state = fresh();
  hasDriven = false;
  remainder = 0;
  open = false;
  queued = false;
  tipRemaining = 0;
  idleMs = 0;
  chartKey = '';
  driveMode: DriveMode = 'screen';
  cursor?: { x: number; y: number };
  aim = new Phaser.Math.Vector2();
  car!: Phaser.GameObjects.Image;
  person!: Phaser.GameObjects.Image;
  label!: Phaser.GameObjects.Text;
  occluders: Phaser.GameObjects.Image[] = [];
  preload() {
    this.load.image('scenery', atlasURL);
  }
  makeArt(
    key: string,
    w: number,
    h: number,
    paint: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const tex = this.textures.createCanvas(key, w, h)!;
    paint(tex.context);
    tex.refresh();
    return tex;
  }
  create() {
    const atlas = this.textures.get('scenery');
    for (const [key, [x, y, w, h]] of Object.entries(frames))
      atlas.add(key, 0, x, y, w, h);
    const source = atlas.getSourceImage() as HTMLImageElement;
    for (let y = 0; y < HEIGHT; y += 640)
      for (let x = 0; x < WIDTH; x += 768) {
        const b = {
            x,
            y,
            w: Math.min(768, WIDTH - x),
            h: Math.min(640, HEIGHT - y),
          },
          key = 'isle:' + x + ':' + y;
        this.makeArt(key, b.w, b.h, (c) => paintWorld(c, source, b));
        this.add.image(x, y, key).setOrigin(0);
      }
    for (const b of scenery)
      if (b.front) {
        this.makeArt(b.front, b.w, b.h, (c) =>
          paintProp(c, source, { ...b, x: 0, y: 0 }),
        );
      }
    try {
      this.state = fresh(loadNotes(localStorage));
    } catch {
      /* Free roam works without storage. */
    }
    const sheet = this.makeArt(
      'coupe',
      CELL * COLS,
      CELL * Math.ceil(HEADINGS / COLS),
      paintCoupeSheet,
    );
    for (let n = 0; n < HEADINGS; n++)
      sheet.add(
        n,
        0,
        (n % COLS) * CELL,
        Math.floor(n / COLS) * CELL,
        CELL,
        CELL,
      );
    this.car = this.add.image(0, 0, 'coupe', 0);
    this.person = this.add
      .image(0, 0, 'scenery', 'romy')
      .setOrigin(0.5, 0.9)
      .setDisplaySize(11, 24);
    this.label = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffe5b3',
        backgroundColor: '#233a36',
        padding: { x: 6, y: 4 },
      })
      .setOrigin(0.5, 1)
      .setDepth(HEIGHT + 2);
    this.cameras.main.setBounds(0, 0, WIDTH, HEIGHT);
    const resize = () => {
      this.cameras.main.setZoom(
        Phaser.Math.Clamp(
          Math.min(this.scale.width / 740, this.scale.height / 440),
          0.83,
          1.95,
        ),
      );
      this.center();
    };
    resize();
    this.scale.on('resize', resize);
    window.addEventListener('resize', () => this.wake());
    const use = () => {
      if (!this.open) this.queued = true;
    };
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        if (this.open) this.close();
        else this.dialog();
        return;
      }
      if (this.open || !actions.has(e.code)) return;
      if (
        document.activeElement instanceof HTMLButtonElement &&
        e.code === 'Space'
      )
        return;
      e.preventDefault();
      if (e.code === 'KeyE' && !e.repeat) use();
      if (
        this.state.driving &&
        ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(e.code)
      )
        this.cursor = undefined;
      keys.add(e.code);
      this.wake();
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
    const loseFocus = () => {
      keys.clear();
      this.queued = false;
      this.remainder = 0;
      this.cursor = undefined;
    };
    window.addEventListener('blur', loseFocus);
    document.addEventListener('visibilitychange', () => {
      loseFocus();
      if (document.hidden) this.game.loop.sleep();
      else this.wake();
    });
    const trackMouse = (e: PointerEvent) => {
      if (
        e.pointerType === 'mouse' &&
        this.driveMode === 'cursor' &&
        this.state.driving &&
        !this.open
      )
        this.cursor = { x: e.clientX, y: e.clientY };
    };
    const canvas = this.game.canvas;
    canvas.addEventListener('pointerenter', trackMouse);
    canvas.addEventListener('pointermove', trackMouse);
    canvas.addEventListener('pointerdown', trackMouse);
    canvas.addEventListener('pointerleave', () => {
      this.cursor = undefined;
    });
    el('game').addEventListener('pointerdown', () =>
      el('game').focus({ preventScroll: true }),
    );
    el('help').onclick = () => this.dialog();
    const select = el<HTMLSelectElement>('drive-mode');
    try {
      if (localStorage.getItem(drivePreference) === 'cursor')
        this.driveMode = 'cursor';
    } catch {
      /* Storage is optional. */
    }
    select.value = this.driveMode;
    this.controlsCopy();
    select.onchange = () => {
      this.driveMode = select.value === 'cursor' ? 'cursor' : 'screen';
      this.cursor = undefined;
      this.controlsCopy();
      try {
        localStorage.setItem(drivePreference, this.driveMode);
      } catch {
        /* Session only. */
      }
    };
    el('resume').onclick = () => this.close();
    el('restart').onclick = () => {
      this.state = fresh(this.state.stamps);
      this.tipRemaining = 0;
      this.remainder = 0;
      this.close();
      this.center();
      this.draw();
    };
    for (const btn of document.querySelectorAll<HTMLButtonElement>(
      '[data-key]',
    )) {
      const key = btn.dataset.key!;
      btn.onpointerdown = (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        this.cursor = undefined;
        if (key === 'KeyE') use();
        else keys.add(key);
        this.wake();
      };
      btn.onpointerup =
        btn.onpointercancel =
        btn.onlostpointercapture =
          () => {
            keys.delete(key);
          };
    }
    this.draw();
  }
  center() {
    const s = this.state;
    const p = s.driving ? s.car : s.person;
    this.cameras.main.centerOn(p.x, p.y);
  }
  save() {
    try {
      storeNotes(localStorage, this.state.stamps);
      el('save-status').textContent = 'Field notes saved on this browser';
    } catch {
      el('save-status').textContent =
        'Storage unavailable · field notes last for this session';
    }
  }
  wake() {
    if (this.open || document.hidden) return;
    this.idleMs = 0;
    if (!this.game.loop.running) {
      this.game.loop.resetDelta();
      this.game.loop.wake();
    }
  }
  close() {
    this.open = false;
    el('modal').hidden = true;
    keys.clear();
    this.queued = false;
    el('game').focus({ preventScroll: true });
    this.wake();
  }
  controlsCopy() {
    const cursor = this.driveMode === 'cursor',
      tip = drivingTips[this.driveMode];
    el('tip-text').textContent = tip;
    el('drive-keys').textContent = cursor ? '↑ / W' : 'WASD / ARROWS';
    el('drive-caption').textContent = cursor
      ? 'Drive toward cursor'
      : 'Drive in screen directions';
    el('game').setAttribute(
      'aria-label',
      'Rattlechain Isles. Walk with WASD or arrows. ' +
        tip +
        ' E to interact; Escape for the Field Guide.',
    );
    el('dialog-body').textContent =
      'Walk with WASD or arrows. Press E near Sunday Best to get in. ' +
      tip +
      ' Stop and press E to get out. Visit marked places to collect optional field notes.';
  }
  dialog() {
    this.open = true;
    this.cursor = undefined;
    keys.clear();
    this.queued = false;
    this.remainder = 0;
    el('field-notes').textContent = sights
      .map((b) => (this.state.stamps.includes(b.id) ? '✓ ' : '◇ ') + b.name)
      .join('   /   ');
    paintChart(
      el<HTMLCanvasElement>('atlas').getContext('2d')!,
      true,
      this.state.driving ? this.state.car : this.state.person,
      this.state.stamps,
    );
    el('modal').hidden = false;
    el('resume').focus({ preventScroll: true });
    this.game.loop.sleep();
  }
  update(_time: number, ms: number) {
    if (this.open || document.hidden) return;
    const s = this.state;
    if (this.queued) {
      this.queued = false;
      const wasDriving = s.driving;
      const n = s.stamps.length;
      if (interact(s)) this.cursor = undefined;
      if (s.stamps.length !== n) this.save();
      if (!wasDriving && s.driving && !this.hasDriven) {
        this.tipRemaining = 10;
        this.hasDriven = true;
      }
      if (!s.driving) this.tipRemaining = 0;
    }
    const i = {
      x: Number(held('ArrowRight', 'KeyD')) - Number(held('ArrowLeft', 'KeyA')),
      y: Number(held('ArrowDown', 'KeyS')) - Number(held('ArrowUp', 'KeyW')),
      brake: held('Space'),
      mode: this.driveMode,
      aim:
        s.driving && this.driveMode === 'cursor' && this.cursor
          ? this.cameras.main.getWorldPoint(
              this.scale.transformX(this.cursor.x + window.scrollX),
              this.scale.transformY(this.cursor.y + window.scrollY),
              this.aim,
            )
          : undefined,
    };
    this.remainder += Math.min(ms / 1000, 0.1);
    while (this.remainder >= fixed) {
      step(s, i, fixed);
      this.tipRemaining = Math.max(0, this.tipRemaining - fixed);
      this.remainder -= fixed;
    }
    const p = s.driving ? s.car : s.person,
      cam = this.cameras.main;
    const look = s.driving ? s.car.v * 0.19 : 0,
      follow = 1 - Math.exp(-ms / 100);
    cam.centerOn(
      Phaser.Math.Linear(
        cam.midPoint.x,
        p.x + Math.cos(s.car.a) * look,
        follow,
      ),
      Phaser.Math.Linear(
        cam.midPoint.y,
        p.y + Math.sin(s.car.a) * look,
        follow,
      ),
    );
    this.draw();
    // Leave the final canvas on screen once input, the tip and camera easing settle.
    this.idleMs =
      i.x || i.y || s.car.v || this.tipRemaining ? 0 : this.idleMs + ms;
    if (this.idleMs > 1000) this.game.loop.sleep();
  }
  draw() {
    const tip = el('driving-tip');
    const hideTip = this.tipRemaining <= 0;
    if (tip.hidden !== hideTip) tip.hidden = hideTip;
    const s = this.state,
      p = s.driving ? s.car : s.person,
      t = s.driving ? undefined : s.car,
      use = prompt(s);
    this.car
      .setPosition(s.car.x, s.car.y)
      .setFrame(carFrame(s.car.a))
      .setDepth(s.car.y);
    this.person
      .setPosition(s.person.x, s.person.y)
      .setFlipX(Math.cos(s.facing) > 0)
      .setDepth(s.person.y)
      .setVisible(!s.driving);
    let count = 0;
    for (const b of scenery) {
      if (
        !covers(b, s.car, 24, 28) &&
        (s.driving || !covers(b, s.person, 6, 25))
      )
        continue;
      const sprite =
        this.occluders[count] ??
        (this.occluders[count] = this.add
          .image(0, 0, 'scenery', b.frame)
          .setOrigin(0));
      sprite
        .setTexture(b.front ?? 'scenery', b.front ? undefined : b.frame)
        .setPosition(b.x, b.y)
        .setDisplaySize(b.w, b.h)
        .setDepth(b.base)
        .setVisible(true);
      count++;
    }
    for (let n = count; n < this.occluders.length; n++)
      this.occluders[n].setVisible(false);
    this.label.setVisible(false);
    if (use) {
      this.label
        .setText('E  ' + use.toUpperCase())
        .setPosition(p.x, p.y - 39)
        .setVisible(true);
    }
    setText(hud.objective, objective(s));
    setText(hud.speaker, s.note ? 'ISLAND NOTE' : 'TIDEWIRE FM');
    setText(
      hud.line,
      s.note ||
        'No tolls today. Just salt on the radio and a full tank at Pelican.',
    );
    setText(hud.place, placeName(p));
    setText(hud.mode, s.driving ? 'SUNDAY BEST' : 'ON FOOT');
    setText(
      hud.speed,
      String(s.driving ? Math.round(Math.abs(s.car.v) * 0.23) : 0).padStart(
        2,
        '0',
      ),
    );
    setText(
      hud.range,
      t ? 'COUPE / ' + Math.round(dist(p, t) / 4) + ' YD' : 'FREE ROAM',
    );
    const angle = s.driving ? s.car.a : s.facing;
    const chartKey = [
      Math.round(p.x * mx),
      Math.round(p.y * my),
      Math.round(angle * 32),
      t?.x,
      t?.y,
    ].join(':');
    if (this.chartKey === chartKey) return;
    this.chartKey = chartKey;
    mini.drawImage(baseMap, 0, 0);
    if (t) {
      const x = t.x * mx,
        y = t.y * my;
      mini.fillStyle = '#ffcb7f';
      mini.beginPath();
      mini.moveTo(x, y - 5);
      mini.lineTo(x + 5, y);
      mini.lineTo(x, y + 5);
      mini.lineTo(x - 5, y);
      mini.fill();
    }
    mini.save();
    mini.translate(p.x * mx, p.y * my);
    mini.rotate(angle);
    mini.strokeStyle = '#172e31';
    mini.lineWidth = 1.5;
    mini.fillStyle = '#fff1d4';
    mini.beginPath();
    mini.moveTo(5, 0);
    mini.lineTo(-3.5, -3.5);
    mini.lineTo(-2, 0);
    mini.lineTo(-3.5, 3.5);
    mini.closePath();
    mini.fill();
    mini.stroke();
    mini.restore();
  }
}
new Phaser.Game({
  type: Phaser.CANVAS,
  parent: 'game',
  backgroundColor: '#488d94',
  scene: Isles,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  render: { pixelArt: true },
  audio: { noAudio: true },
  banner: false,
});
