import Phaser from 'phaser';
import './style.css';
import { paintWorld, paintPerson, paintCar } from './art.ts';
import { WIDTH, HEIGHT, islands, roads, spans, dropCenter } from './world.ts';
import { fresh, dist, step, target, prompt, interact } from './sim.ts';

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
const mini = el<HTMLCanvasElement>('chart').getContext('2d')!;
const baseMap = document.createElement('canvas');
baseMap.width = 190;
baseMap.height = 108;
const m = baseMap.getContext('2d')!,
  mx = 190 / WIDTH,
  my = 108 / HEIGHT;
m.scale(mx, my);
m.fillStyle = '#294c50';
m.fillRect(0, 0, WIDTH, HEIGHT);
for (const b of islands) {
  m.fillStyle = '#657f6a';
  m.beginPath();
  m.roundRect(b.x, b.y, b.w, b.h, b.r);
  m.fill();
}
for (const r of roads) {
  m.fillStyle = '#c1bf9d';
  m.fillRect(r.x, r.y, r.w, r.h);
}
const fixed = 1 / 60;
class Isles extends Phaser.Scene {
  state = fresh();
  remainder = 0;
  open = false;
  queued = false;
  tipRemaining = 0;
  car!: Phaser.GameObjects.Image;
  person!: Phaser.GameObjects.Image;
  signal!: Phaser.GameObjects.Graphics;
  label!: Phaser.GameObjects.Text;
  makeArt(
    key: string,
    w: number,
    h: number,
    paint: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const tex = this.textures.createCanvas(key, w, h)!;
    paint(tex.context);
    tex.refresh();
  }
  create() {
    this.makeArt('islands', WIDTH, HEIGHT, paintWorld);
    this.makeArt('coupe', 58, 38, paintCar);
    this.makeArt('romy', 24, 24, paintPerson);
    this.add.image(0, 0, 'islands').setOrigin(0);
    this.car = this.add.image(0, 0, 'coupe');
    this.person = this.add.image(0, 0, 'romy');
    this.signal = this.add.graphics();
    this.label = this.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffe5b3',
        backgroundColor: '#233a36',
        padding: { x: 6, y: 4 },
      })
      .setOrigin(0.5, 1);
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
    const use = () => {
      if (!this.open) this.queued = true;
    };
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        if (this.open) this.close();
        else this.dialog(false);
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
      keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => keys.delete(e.code));
    const loseFocus = () => {
      keys.clear();
      this.queued = false;
      this.remainder = 0;
    };
    window.addEventListener('blur', loseFocus);
    document.addEventListener('visibilitychange', loseFocus);
    el('game').addEventListener('pointerdown', () =>
      el('game').focus({ preventScroll: true }),
    );
    el('help').onclick = () => this.dialog(false);
    el('resume').onclick = () => this.close();
    el('restart').onclick = () => {
      this.state = fresh();
      this.tipRemaining = 0;
      this.remainder = 0;
      this.close();
      this.center();
      this.draw(performance.now());
    };
    for (const btn of document.querySelectorAll<HTMLButtonElement>(
      '[data-key]',
    )) {
      const key = btn.dataset.key!;
      btn.onpointerdown = (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        if (key === 'KeyE') use();
        else keys.add(key);
      };
      btn.onpointerup =
        btn.onpointercancel =
        btn.onlostpointercapture =
          () => {
            keys.delete(key);
          };
    }
    this.draw(0);
  }
  center() {
    const s = this.state;
    const p = s.driving ? s.car : s.person;
    this.cameras.main.centerOn(p.x, p.y);
  }
  close() {
    this.open = false;
    el('modal').hidden = true;
    keys.clear();
    this.queued = false;
    el('game').focus({ preventScroll: true });
  }
  dialog(done: boolean) {
    this.open = true;
    keys.clear();
    this.queued = false;
    this.remainder = 0;
    el('dialog-label').textContent = done
      ? 'DELIVERY RECEIPT  /  001'
      : 'SUNDRIFT COUNTY  /  FIELD GUIDE';
    el('dialog-title').textContent = done
      ? 'Signed and delivered.'
      : 'Island field guide';
    el('dialog-body').textContent = done
      ? 'Sunday Best is back at Gullwing Yard. Both bridges are yours now. Keep exploring, or run the job again by the other crossing.'
      : 'Walk with WASD or the arrow keys. Press E near the coupe to get in. W is gas; hold S to brake, then reverse. A/D steer from the driver’s point of view. Space brakes. Cross either bridge, stop in the marked yard bay and press E to deliver.';
    el('resume').textContent = done ? 'Keep exploring' : 'Resume';
    el('restart').textContent = done ? 'Run it again' : 'Restart job';
    el('modal').hidden = false;
    el('resume').focus({ preventScroll: true });
  }
  update(time: number, ms: number) {
    if (this.open || document.hidden) return;
    const s = this.state;
    if (this.queued) {
      this.queued = false;
      const before = s.stage;
      interact(s);
      if (before === 'pickup' && s.driving) this.tipRemaining = 10;
      if (!s.driving) this.tipRemaining = 0;
      if (before !== 'done' && s.stage === 'done') {
        this.draw(time);
        this.dialog(true);
        return;
      }
    }
    const i = {
      x: Number(held('ArrowRight', 'KeyD')) - Number(held('ArrowLeft', 'KeyA')),
      y: Number(held('ArrowDown', 'KeyS')) - Number(held('ArrowUp', 'KeyW')),
      brake: held('Space'),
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
    this.draw(time);
  }
  draw(time: number) {
    const tip = el('driving-tip');
    if (tip.hidden !== this.tipRemaining <= 0)
      tip.hidden = this.tipRemaining <= 0;
    const s = this.state,
      p = s.driving ? s.car : s.person,
      t = target(s),
      use = prompt(s);
    this.car.setPosition(s.car.x, s.car.y).setRotation(s.car.a);
    this.person
      .setPosition(s.person.x, s.person.y)
      .setRotation(s.facing)
      .setVisible(!s.driving);
    const g = this.signal;
    g.clear();
    this.label.setVisible(false);
    if (t) {
      const bob = 3 * Math.sin(time / 280);
      g.lineStyle(1.4, 0xffe1a1, 0.78);
      g.strokeEllipse(t.x, t.y + 5, 48 + bob, 27 + bob);
      const y = t.y - 27 + bob;
      g.fillStyle(0x243d36, 0.95);
      g.fillTriangle(t.x - 6, y - 8, t.x + 6, y - 8, t.x, y + 2);
      g.fillStyle(0xffc678);
      g.fillTriangle(t.x - 4, y - 7, t.x + 4, y - 7, t.x, y - 1);
    }
    if (use || (!s.driving && t)) {
      const b = use ? p : t!;
      const hint = use ? 'E  ' + use.toUpperCase() : 'SUNDAY BEST';
      this.label
        .setText(hint)
        .setPosition(b.x, b.y - 39)
        .setVisible(true);
    }
    const objective =
      s.stage === 'done'
        ? 'Job complete. Explore the islands.'
        : !s.driving
          ? s.stage === 'pickup'
            ? 'Walk to the orange coupe.'
            : 'Return to your coupe.'
          : dist(p, dropCenter) < 74
            ? 'Stop in the marked bay. Press E to deliver.'
            : 'Take either bridge to Gullwing Yard.';
    if (el('objective').textContent !== objective)
      el('objective').textContent = objective;
    const place =
      p.x < 730
        ? 'Pelican Service'
        : p.x > 1035
          ? 'Gullwing Yard'
          : p.y < (spans[0] + spans[1]) / 2
            ? 'North Span'
            : 'South Span';
    el('place').textContent = place;
    el('mode').textContent = s.driving ? 'SUNDAY BEST' : 'ON FOOT';
    el('speed').textContent = String(
      s.driving ? Math.round(Math.abs(s.car.v) * 0.23) : 0,
    ).padStart(2, '0');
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
    mini.rotate(s.driving ? s.car.a : s.facing);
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
    el('range').textContent = t
      ? (s.driving ? 'YARD' : 'COUPE') +
        ' / ' +
        Math.round(dist(p, t) / 4) +
        ' YD'
      : 'FREE ROAM';
  }
}
new Phaser.Game({
  type: Phaser.CANVAS,
  parent: 'game',
  backgroundColor: '#488d94',
  scene: Isles,
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  render: { antialias: true },
  audio: { noAudio: true },
  banner: false,
});
