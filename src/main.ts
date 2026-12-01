import Phaser from 'phaser';
import './style.css';
import { paintWorld } from './art.ts';
import { frames, scenery, covers, paintProp } from './scenery.ts';
import { CELL, COLS, HEADINGS, carFrame, paintCoupeSheet } from './coupe.ts';
const atlasURL = new URL('./assets/isles.webp', import.meta.url).href;
import {
  WIDTH,
  HEIGHT,
  NORTH,
  SOUTH,
  buildings,
  walkable,
  placeName,
  sights,
  streetRoutes,
  openWater,
  campaignStops,
  type Point,
} from './world.ts';
import {
  createStreet,
  stepStreet,
  inStreetView,
  trafficOccupies,
  wrecked,
  burning,
  escapeSeconds,
} from './street.ts';
import { TrafficView } from './trafficView.ts';
import {
  freshCombat,
  stepCombat,
  isEngaged,
  combatPose,
  canAct as playerCanAct,
  type Weapon,
} from './combat.ts';
import {
  preloadCharacters,
  CharacterView,
  residentLook,
} from './characters.ts';
import { createWaterOverlay } from './water.ts';
import { loadNotes, storeNotes } from './exploration.ts';
import { loadInventory, storeInventory } from './inventory.ts';
import { paintChart } from './chart.ts';
import {
  beats,
  chapters,
  endings,
  freshCampaign,
  loadCampaign,
  saveCampaign,
  transition,
  type Move,
} from './campaign.ts';
import {
  atStop,
  journal,
  plotBeacon,
  plotLeg,
  showStory,
  waypoint,
} from './storyView.ts';
import {
  fresh,
  dist,
  step,
  prompt,
  interact,
  objective,
  parkedOccupies,
  carName,
  type DriveMode,
} from './sim.ts';
import { Crashes } from './crashes.ts';
import { drawFire, drawSmoke, WreckView } from './vehicleEffects.ts';
import { toggleVehicle, vehiclePrompt } from './vehicles.ts';
import {
  brief,
  cargo,
  contextUse,
  loadSea,
  openTide,
  sail,
  saveSea,
  sound,
  target as seaTarget,
  targetNames,
  useTide,
  walking,
  type Tide,
  type Logbook,
} from './tideRun.ts';
import { TideView, soundChart } from './tideView.ts';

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
  'KeyF',
  'KeyG',
  'Digit1',
  'Digit2',
  'Digit3',
  'ShiftLeft',
  'ShiftRight',
  'Space',
]);
const held = (...codes: string[]) => codes.some((code) => keys.has(code));
const hud = {
  objective: el('objective'),
  place: el('place'),
  mode: el('mode'),
  speed: el('speed'),
  unit: el('unit'),
  range: el('range'),
  speaker: el('speaker'),
  line: el('radio-line'),
  wallet: el('wallet'),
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
const gear: Weapon[] = ['fists', 'club', 'pistol'];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const drivePreference = 'sold-as-is:drive-mode';
const drivingTips = {
  screen:
    'WASD or arrows aim the car in screen directions. Hold two for diagonals. Release to coast; Space brakes.',
  cursor:
    'Point and hold ↑ / W to drive. Hold ↓ / S to brake then reverse. A/D steers without a pointer. Space brakes.',
};
class Isles extends Phaser.Scene {
  state = fresh();
  campaign = freshCampaign();
  logbook: Logbook = { leg: 'splash1', ashore: false };
  sea?: Tide;
  tideView!: TideView;
  voyageReplay = false;
  tracking = true;
  hasDriven = false;
  remainder = 0;
  open = false;
  queued?: 'use' | 'vehicle';
  tipRemaining = 0;
  idleMs = 0;
  ambientTimer?: number;
  chartKey = '';
  driveMode: DriveMode = 'screen';
  cursor?: { x: number; y: number };
  aim = new Phaser.Math.Vector2();
  cars: Phaser.GameObjects.Image[] = [];
  person!: CharacterView;
  street = createStreet(streetRoutes);
  combat = freshCombat();
  savedPockets = { ...this.combat.inventory };
  crashes = new Crashes();
  residents = new Map<string, CharacterView>();
  liveIds = new Set<string>();
  traffic!: TrafficView;
  wreckView!: WreckView;
  effects!: Phaser.GameObjects.Graphics;
  updateWater!: ReturnType<typeof createWaterOverlay>;
  attack?: { aim?: Point };
  occupied = (p: Point, r: number) => trafficOccupies(this.street, p, r);
  combatGround = {
    cover: buildings,
    canStand: (p: Point) =>
      walkable(p, 5) &&
      !this.occupied(p, 5) &&
      !parkedOccupies(this.state, p, 5),
  };
  busy = (id: string) => isEngaged(this.combat, id);
  label!: Phaser.GameObjects.Text;
  yardPlaque!: Phaser.GameObjects.Text;
  occluders: Phaser.GameObjects.Image[] = [];
  chunks = new Map<string, Phaser.GameObjects.Image>();
  chunkWindow = '';
  terrainAtlas!: HTMLImageElement;
  preload() {
    preloadCharacters(this);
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
  updateChunks() {
    const cam = this.cameras.main,
      cx = cam.scrollX + cam.width / 2,
      cy = cam.scrollY + cam.height / 2;
    const halfW = cam.width / (2 * cam.zoom) + 96,
      halfH = cam.height / (2 * cam.zoom) + 96;
    const left = Math.max(0, Math.floor((cx - halfW) / 768) * 768);
    const top = Math.max(
      NORTH,
      NORTH + Math.floor((cy - halfH - NORTH) / 640) * 640,
    );
    const right = Math.min(WIDTH, Math.ceil((cx + halfW) / 768) * 768);
    const bottom = Math.min(
      SOUTH,
      NORTH + Math.ceil((cy + halfH - NORTH) / 640) * 640,
    );
    const signature = [left, top, right, bottom].join(':');
    if (this.chunkWindow === signature) return;
    this.chunkWindow = signature;
    for (const [key, image] of this.chunks) {
      if (
        image.x >= left &&
        image.x < right &&
        image.y >= top &&
        image.y < bottom
      )
        continue;
      image.destroy();
      this.textures.remove(key);
      this.chunks.delete(key);
    }
    for (let y = top; y < bottom; y += 640)
      for (let x = left; x < right; x += 768) {
        const b = {
            x,
            y,
            w: Math.min(768, WIDTH - x),
            h: Math.min(640, SOUTH - y),
          },
          key = 'isle:' + x + ':' + y;
        if (this.chunks.has(key)) continue;
        this.makeArt(key, b.w, b.h, (c) => paintWorld(c, this.terrainAtlas, b));
        this.chunks.set(
          key,
          this.add
            .image(x, y, key)
            .setOrigin(0)
            .setDepth(NORTH - 2),
        );
      }
  }
  create() {
    const atlas = this.textures.get('scenery');
    for (const [key, [x, y, w, h]] of Object.entries(frames))
      atlas.add(key, 0, x, y, w, h);
    const source = (this.terrainAtlas =
      atlas.getSourceImage() as HTMLImageElement);
    for (const b of scenery)
      if (b.front) {
        this.makeArt(b.front, b.w, b.h, (c) =>
          paintProp(c, source, { ...b, x: 0, y: 0 }),
        );
      }
    try {
      this.state = fresh(loadNotes(localStorage));
      this.campaign = loadCampaign(localStorage);
      this.logbook = loadSea(localStorage);
      this.combat = freshCombat(loadInventory(localStorage));
      this.savedPockets = { ...this.combat.inventory };
    } catch {
      /* Free roam works without storage. */
    }
    if (!this.logbook.ashore) this.sea = openTide(this.logbook.leg, sound);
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
    this.person = new CharacterView(this, 'player');
    this.traffic = new TrafficView(this);
    this.wreckView = new WreckView(this);
    this.effects = this.add.graphics().setDepth(HEIGHT + 1);
    this.tideView = new TideView(this);
    this.updateWater = createWaterOverlay(this, openWater, NORTH - 1);
    this.events.once('shutdown', () => {
      clearTimeout(this.ambientTimer);
      this.traffic.destroy();
      this.wreckView.destroy();
      this.tideView.destroy();
      this.person.destroy();
      for (const view of this.residents.values()) view.destroy();
      this.residents.clear();
    });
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
    this.yardPlaque = this.add
      .text(campaignStops.pelican.x, campaignStops.pelican.y - 26, '', {
        fontFamily: 'monospace',
        fontSize: '8px',
        fontStyle: 'bold',
        align: 'center',
        color: '#fff1d0',
        backgroundColor: '#254740',
        padding: { x: 4, y: 3 },
      })
      .setOrigin(0.5, 1)
      .setDepth(HEIGHT)
      .setVisible(false);
    this.cameras.main.setBounds(0, NORTH, WIDTH, HEIGHT);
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
    window.addEventListener('keydown', (e) => {
      if (this.combat.gameOver) return;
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
      if (e.code === 'KeyE' && !e.repeat) this.queued = 'use';
      if (e.code === 'KeyF' && !e.repeat) this.queued = 'vehicle';
      if (!this.sea && !this.state.driving && !e.repeat) {
        if (e.code === 'KeyG') this.attack = {};
        if (/^Digit[123]$/.test(e.code)) {
          const selected = gear[Number(e.code.slice(-1)) - 1];
          if (selected !== 'pistol' || this.combat.inventory.hasPistol)
            this.combat.weapon = selected;
          else
            this.state.note =
              'Pistol slot empty. Walk over a dropped police sidearm to equip it.';
        }
      }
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
      this.queued = undefined;
      this.remainder = 0;
      this.cursor = undefined;
      this.attack = undefined;
    };
    window.addEventListener('blur', loseFocus);
    document.addEventListener('visibilitychange', () => {
      loseFocus();
      if (document.hidden) this.sleep();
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
    canvas.addEventListener('pointerdown', (e) => {
      trackMouse(e);
      if (
        e.button !== 0 ||
        this.sea ||
        this.open ||
        this.combat.gameOver ||
        this.state.driving
      )
        return;
      const p = this.cameras.main.getWorldPoint(
        this.scale.transformX(e.pageX),
        this.scale.transformY(e.pageY),
      );
      this.attack = { aim: { x: p.x, y: p.y } };
      this.wake();
    });
    canvas.addEventListener('pointerleave', () => {
      this.cursor = undefined;
    });
    el('game').addEventListener('pointerdown', () =>
      el('game').focus({ preventScroll: true }),
    );
    el('help').onclick = () => this.dialog();
    el('sea-switch').onclick = () => this.switchCoast();
    el('tracking').onclick = () => {
      this.tracking = !this.tracking;
      this.refreshGuide();
    };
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
    el('retry').onclick = () => this.restart();
    el('restart').onclick = () => {
      if (this.sea) this.switchCoast();
      this.restart();
    };
    for (const btn of document.querySelectorAll<HTMLButtonElement>(
      '[data-key]',
    )) {
      const key = btn.dataset.key!;
      const activate = () => {
        if (this.combat.gameOver) return;
        if (key === 'KeyE') this.queued = 'use';
        else if (key === 'KeyF') this.queued = 'vehicle';
        else if (key === 'Gear')
          this.combat.weapon =
            gear[
              (gear.indexOf(this.combat.weapon) + 1) %
                (this.combat.inventory.hasPistol ? 3 : 2)
            ]!;
        else if (key === 'KeyG') this.attack = {};
        this.wake();
      };
      btn.onclick = (e) => {
        if (
          !this.open &&
          e.detail === 0 &&
          ['KeyE', 'KeyF', 'KeyG', 'Gear'].includes(key)
        )
          activate();
      };
      btn.onpointerdown = (e) => {
        if (this.open || this.combat.gameOver) return;
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        this.cursor = undefined;
        if (!['Gear', 'KeyE', 'KeyF'].includes(key)) keys.add(key);
        activate();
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
  restart() {
    this.state = fresh(this.state.stamps);
    this.combat = freshCombat(this.combat.inventory);
    this.crashes = new Crashes();
    this.street = createStreet(streetRoutes);
    for (const sprite of this.cars) sprite.destroy();
    this.cars.length = 0;
    for (const view of this.residents.values()) view.destroy();
    this.residents.clear();
    this.tipRemaining = 0;
    this.remainder = 0;
    this.hasDriven = false;
    this.attack = undefined;
    this.cursor = undefined;
    el('game-over').hidden = true;
    el('touch').inert = false;
    el<HTMLButtonElement>('help').disabled = false;
    this.close();
    this.center();
    this.draw();
  }
  showGameOver() {
    keys.clear();
    this.queued = undefined;
    this.attack = undefined;
    this.cursor = undefined;
    this.tipRemaining = 0;
    el('game-over').hidden = false;
    el('touch').inert = true;
    el<HTMLButtonElement>('help').disabled = true;
    // A held brake key must not activate retry on keyup.
    el('game-over').focus({ preventScroll: true });
  }
  center() {
    const s = this.state;
    const p = this.sea ?? (s.driving ? s.car : s.person);
    this.cameras.main.centerOn(p.x, p.y);
    this.updateChunks();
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
    clearTimeout(this.ambientTimer);
    if (!this.game.loop.running) {
      this.game.loop.resetDelta();
      this.game.loop.wake();
    }
  }
  sleep() {
    clearTimeout(this.ambientTimer);
    this.game.loop.sleep();
  }
  close() {
    this.open = false;
    el('modal').hidden = true;
    if (el<HTMLDialogElement>('story').open)
      el<HTMLDialogElement>('story').close();
    keys.clear();
    this.queued = undefined;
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
        ' F to enter or exit vehicles, E for story stops, field notes or the garage, G to attack; Escape for the Field Guide.',
    );
    el('dialog-body').textContent =
      'Walk with WASD or arrows. Press F beside any vehicle to get in. Taking an occupied vehicle pulls its driver out; they may fight, chase or flee. ' +
      tip +
      ' Stop and press F to get out, even with blocked doors. Crashes damage both vehicles; at zero body condition a vehicle catches fire. You have ' +
      escapeSeconds +
      ' seconds to escape. Press F or tap Vehicle even while moving; staying inside ends the run. Moving cars can knock people down. On foot: Shift to run, 1 fists, 2 club, 3 pistol once collected (Gear on touchscreens). G attacks ahead; click or tap to aim and attack. Walk over cash from fallen residents or sidearms from officers. The first sidearm equips automatically; each carries eight rounds. Press E or tap Use at marked places. Mint diamonds mark optional story stops; the dashed chart line suggests a route.';
  }
  pausePlay() {
    this.open = true;
    this.cursor = undefined;
    this.attack = undefined;
    keys.clear();
    this.queued = undefined;
    this.remainder = 0;
    this.sleep();
  }
  storyPrompt() {
    const c = this.campaign;
    return c.stage !== 'done' &&
      atStop(c, this.tracking, this.state.person, this.state.driving)
      ? beats[c.stage].action
      : '';
  }
  openStory() {
    if (!this.storyPrompt()) return false;
    this.pausePlay();
    showStory(
      this.campaign,
      (move) => this.advanceStory(move),
      () => this.close(),
    );
    return true;
  }
  advanceStory(move: Move) {
    const next = transition(this.campaign, move);
    if (next === this.campaign) return;
    this.campaign = next;
    try {
      this.campaign = saveCampaign(localStorage, next);
      el('campaign-save').textContent =
        'Story checkpoint saved on this browser.';
    } catch {
      el('campaign-save').textContent =
        'Storage unavailable. Story checkpoints last for this session.';
    }
    this.state.note = '';
    if (this.campaign.stage === 'done')
      showStory(
        this.campaign,
        () => {},
        () => this.close(),
      );
    else this.close();
    this.draw();
  }
  dialog() {
    if (this.combat.gameOver) return;
    this.pausePlay();
    this.refreshGuide();
    el('modal').hidden = false;
    el('resume').focus({ preventScroll: true });
  }
  refreshGuide() {
    el('sea-journal').textContent = this.sea
      ? brief(this.sea)[2]
      : this.logbook.leg === 'complete'
        ? '✓ Marl brought home · free roam'
        : this.logbook.leg === 'splash1'
          ? 'Romy and Kit crew a skiff off Pelican.'
          : 'Checkpoint: ' + targetNames[this.logbook.leg];
    el('sea-switch').textContent = this.sea
      ? 'Go ashore · keep checkpoint'
      : this.logbook.leg === 'complete'
        ? 'Replay Glass Tide'
        : 'Take the helm';
    el('land-journal').hidden = !!this.sea;
    el('journal').textContent = journal(this.campaign);
    el('tracking').hidden = this.campaign.stage === 'done';
    el('tracking').textContent = this.tracking
      ? 'Hide story markers'
      : 'Show story markers';
    el('field-notes').textContent = sights
      .map((b) => (this.state.stamps.includes(b.id) ? '✓ ' : '◇ ') + b.name)
      .join('   /   ');
    const atlas = el<HTMLCanvasElement>('atlas').getContext('2d')!;
    paintChart(
      atlas,
      true,
      this.state.driving ? this.state.car : this.state.person,
      this.state.stamps,
    );
    if (this.sea) {
      paintChart(atlas, true, this.sea, this.state.stamps);
      plotBeacon(atlas, seaTarget(this.sea.leg, sound));
      return;
    }
    const target = waypoint(this.campaign, this.tracking);
    if (target) {
      plotLeg(atlas, this.campaign.stage);
      plotBeacon(atlas, target);
    }
  }
  saveVoyage() {
    if (this.voyageReplay) return;
    try {
      saveSea(localStorage, this.logbook);
    } catch {
      /* Session-only checkpoint. */
    }
  }
  leaveSound(finished: boolean) {
    const wasReplay = this.voyageReplay;
    this.logbook = {
      leg: wasReplay ? 'complete' : this.sea!.leg,
      ashore: true,
    };
    this.saveVoyage();
    this.voyageReplay = false;
    this.sea = undefined;
    this.tideView.hide();
    this.chartKey = '';
    el('touch').classList.remove('at-sea');
    this.controlsCopy();
    if (finished) {
      if (this.state.driving) this.state.car.v = 0;
      this.state.driving = false;
      this.state.person = { ...sound.homeLand };
      this.state.note =
        'MISSION PASSED · Glass Tide — Kit brings the skiff in. Marl and Romy are home. The coast is yours.';
    }
    this.center();
    this.close();
    this.draw();
  }
  switchCoast() {
    if (this.sea) {
      this.leaveSound(false);
      return;
    }
    this.voyageReplay = this.logbook.leg === 'complete';
    this.sea = openTide(
      this.voyageReplay ? 'splash1' : this.logbook.leg,
      sound,
    );
    this.logbook = { leg: this.sea.leg, ashore: false };
    this.saveVoyage();
    this.attack = undefined;
    this.cursor = undefined;
    this.center();
    this.close();
    this.draw();
  }
  updateSea(time: number, ms: number) {
    const s = this.sea!;
    const old = s.leg;
    if (this.queued === 'use') useTide(s, sound);
    this.queued = undefined;
    const i = {
      x: Number(held('KeyD', 'ArrowRight')) - Number(held('KeyA', 'ArrowLeft')),
      y: Number(held('KeyS', 'ArrowDown')) - Number(held('KeyW', 'ArrowUp')),
      brake: held('Space'),
      run: held('ShiftLeft', 'ShiftRight'),
    };
    const terrain = {
      water: openWater,
      foot: walkable,
      sky: (p: Point) =>
        p.x > 12 && p.x < WIDTH - 12 && p.y > NORTH + 12 && p.y < SOUTH - 12,
    };
    this.remainder += Math.min(ms / 1000, 0.15);
    while (this.remainder >= fixed) {
      sail(s, i, fixed, sound, terrain);
      this.remainder -= fixed;
    }
    if (s.leg === 'complete') {
      this.leaveSound(true);
      return;
    }
    if (old !== s.leg) {
      this.logbook = { leg: s.leg, ashore: false };
      this.saveVoyage();
    }
    this.cameras.main.centerOn(s.x, s.y);
    this.updateChunks();
    this.updateWater(time, reducedMotion.matches);
    this.drawSea(s);
    const waiting =
      s.working ||
      s.work > 0 ||
      s.speed > 1 ||
      i.x ||
      i.y ||
      s.trail.length > 5 ||
      (!s.dropped && s.leg.startsWith('splash')) ||
      s.age < 5;
    this.idleMs = waiting ? 0 : this.idleMs + ms;
    if (this.idleMs > 1000) {
      this.sleep();
      if (!reducedMotion.matches && this.idleMs < 60000)
        this.ambientTimer = window.setTimeout(() => {
          if (!this.open && !document.hidden && !this.game.loop.running)
            this.game.loop.tick();
        }, 125);
    }
  }
  drawSea(s: Tide) {
    this.person.hide();
    this.label.setVisible(false);
    this.effects.clear();
    this.tideView.draw(s, sound, reducedMotion.matches);
    const [kicker, title, objective, speaker, line] = brief(s),
      goal = seaTarget(s.leg, sound),
      use = contextUse(s, sound);
    const touch = el('touch');
    touch.classList.add('at-sea');
    touch.classList.toggle('in-car', !walking(s.leg));
    el('touch-use').hidden = !use;
    el('driving-tip').hidden = true;
    const hint = 'WASD / arrows steer · Space slows · Esc for free roam';
    setText(el('hud-kicker'), 'GLASS TIDE · ' + kicker);
    setText(el('hud-title'), title);
    setText(hud.objective, (use ? 'E / Use: ' + use + '. ' : '') + objective);
    setText(hud.speaker, speaker);
    setText(hud.line, line);
    setText(
      hud.mode,
      walking(s.leg)
        ? 'ON FOOT · ROMY'
        : s.leg === 'flight'
          ? 'FLOATPLANE · ROMY'
          : 'SKIFF · ROMY + KIT',
    );
    setText(hud.speed, String(Math.round(s.speed * 0.23)).padStart(2, '0'));
    setText(hud.unit, walking(s.leg) ? 'MPH' : 'KTS');
    setText(
      hud.wallet,
      s.leg === 'flight' || s.leg === 'escort'
        ? 'PILOT SAFE'
        : s.leg.startsWith('splash') || s.leg === 'meeting'
          ? 'HOLD ' + cargo(s.leg) + '/3'
          : 'DEAL VOID',
    );
    setText(
      hud.place,
      walking(s.leg)
        ? 'Lowhook Ice Pier'
        : s.leg === 'flight'
          ? 'Rattlechain Airspace'
          : 'Rattlechain Sound',
    );
    setText(
      hud.range,
      targetNames[s.leg].toUpperCase() +
        ' / ' +
        Math.round(dist(s, goal) / 4) +
        ' YD',
    );
    setText(el('drive-keys'), 'WASD / ARROWS');
    setText(
      el('drive-caption'),
      walking(s.leg) ? 'Walk · E to help' : 'Steer · Space slows',
    );
    const aria = 'Glass Tide. ' + hint + '. E or Use interacts.';
    if (el('game').getAttribute('aria-label') !== aria)
      el('game').setAttribute('aria-label', aria);
    setText(
      el('dialog-body'),
      hint +
        '. Approach amber cases slowly. Tie up at Lowhook and walk to the pilot. E / Use raises the shutter, boards and lands. Going ashore from the guide keeps the current checkpoint.',
    );
    const key = [
      Math.round(s.x / 3),
      Math.round(s.y / 3),
      s.leg,
      Math.round(s.a * 12),
    ].join(':');
    if (this.chartKey !== key) {
      this.chartKey = key;
      soundChart(mini, s, sound);
    }
  }
  update(_time: number, ms: number) {
    if (this.open || document.hidden) return;
    if (this.sea) {
      this.updateSea(_time, ms);
      return;
    }
    const s = this.state;
    if (!this.combat.gameOver && this.queued) {
      const action = this.queued;
      this.queued = undefined;
      const wasDriving = s.driving;
      const n = s.stamps.length;
      if (
        playerCanAct(this.combat) &&
        (action === 'vehicle'
          ? toggleVehicle(s, this)
          : this.openStory() || interact(s, this.occupied))
      ) {
        this.cursor = undefined;
        this.attack = undefined;
      }
      if (s.stamps.length !== n) this.save();
      if (!wasDriving && s.driving && !this.hasDriven) {
        this.tipRemaining = 10;
        this.hasDriven = true;
      }
      if (!s.driving) this.tipRemaining = 0;
      if (this.open) return;
    }
    const i = {
      x: Number(held('ArrowRight', 'KeyD')) - Number(held('ArrowLeft', 'KeyA')),
      y: Number(held('ArrowDown', 'KeyS')) - Number(held('ArrowUp', 'KeyW')),
      brake: held('Space'),
      run: held('ShiftLeft', 'ShiftRight'),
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
    const pockets = this.combat.inventory;
    const { cash, rounds } = pockets;
    this.remainder += Math.min(ms / 1000, 0.15);
    while (this.remainder >= fixed) {
      const attempted = playerCanAct(this.combat)
        ? step(s, i, fixed, this.occupied)
        : undefined;
      stepCombat(
        this.combat,
        s,
        this.street.people,
        {
          attack: !s.driving && (!!this.attack || held('KeyG')),
          aim: this.attack?.aim,
        },
        fixed,
        this.combatGround,
      );
      this.attack = undefined;
      const alreadyOver = this.combat.gameOver;
      this.crashes.step(s, this, attempted, this.cameras.main.worldView);
      if (!alreadyOver && this.combat.gameOver) this.showGameOver();
      stepStreet(this.street, fixed, s, this.busy, this.cameras.main.worldView);
      this.tipRemaining = Math.max(0, this.tipRemaining - fixed);
      this.remainder -= fixed;
    }
    if (pockets.cash !== cash || pockets.rounds !== rounds) {
      try {
        this.savedPockets = storeInventory(
          localStorage,
          this.savedPockets,
          pockets,
        );
        Object.assign(pockets, this.savedPockets);
      } catch {
        /* Keep pockets for this session. */
      }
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
    this.updateChunks();
    this.updateWater(_time, reducedMotion.matches);
    this.draw();
    // At rest the entire island shares one low-rate clock, not one timer per actor.
    this.idleMs =
      i.x ||
      i.y ||
      s.car.v ||
      held('KeyG') ||
      (!this.combat.gameOver && !playerCanAct(this.combat)) ||
      this.combat.effects.length ||
      (!this.combat.gameOver && this.combat.residents.size) ||
      s.cars.some(burning) ||
      this.street.vehicles.some(burning)
        ? 0
        : this.idleMs + ms;
    if (this.idleMs > 1000) {
      this.sleep();
      if (
        ((!reducedMotion.matches && !this.combat.gameOver) ||
          this.tipRemaining > 0 ||
          this.street.wrecks.length > 0) &&
        this.idleMs < 60_000
      )
        this.ambientTimer = window.setTimeout(() => {
          if (!this.open && !document.hidden && !this.game.loop.running)
            this.game.loop.tick();
        }, 125);
    }
  }
  draw() {
    if (this.sea) {
      this.drawSea(this.sea);
      return;
    }
    const tip = el('driving-tip');
    const hideTip = this.tipRemaining <= 0;
    if (tip.hidden !== hideTip) tip.hidden = hideTip;
    const s = this.state,
      p = s.driving ? s.car : s.person,
      t = s.driving || wrecked(s.car) ? undefined : s.car,
      canAct = playerCanAct(this.combat),
      use = canAct ? this.storyPrompt() || prompt(s, this.occupied) : '',
      vehicle = canAct ? vehiclePrompt(s, this.street) : '';
    const c = this.campaign;
    const target = waypoint(c, this.tracking);
    if (c.stage === 'done' && !this.yardPlaque.visible)
      this.yardPlaque.setText(endings[c.ending].plaque).setVisible(true);
    const beat = c.stage !== 'done' && target ? beats[c.stage] : undefined;
    const distance = target ? dist(p, target) : Infinity;
    const onAir =
      beat && (c.stage !== 'offer' || distance < 120) ? beat : undefined;
    const touch = el('touch');
    if (touch.classList.contains('in-car') !== s.driving)
      touch.classList.toggle('in-car', s.driving);
    el('touch-use').hidden = !use;
    for (const [i, car] of s.cars.entries()) {
      const sprite =
        this.cars[i] ??
        (this.cars[i] = this.add.image(
          0,
          0,
          car.kind === 'coupe' ? 'coupe' : 'traffic:' + car.kind,
          0,
        ));
      sprite
        .setVisible(!wrecked(car))
        .setPosition(car.x, car.y)
        .setFrame(carFrame(car.a))
        .setDepth(car.y);
    }
    const playerPose = combatPose(this.combat);
    if (s.driving || this.combat.gameOver) this.person.hide();
    else
      this.person.draw(
        s.person.x,
        s.person.y,
        playerPose?.facing ?? s.facing,
        playerPose,
        held('ShiftLeft', 'ShiftRight'),
      );
    const viewport = this.cameras.main.worldView;
    this.traffic.draw(this.street, viewport);
    this.wreckView.draw(this.street.wrecks, viewport, reducedMotion.matches);
    const foreground: Point[] = [];
    for (const car of s.cars)
      if (!wrecked(car) && inStreetView(car, viewport)) foreground.push(car);
    for (const w of this.street.wrecks)
      if (inStreetView(w, viewport)) foreground.push(w);
    this.liveIds.clear();
    for (const p of this.street.people) {
      this.liveIds.add(p.id);
      let view = this.residents.get(p.id);
      if (!inStreetView(p, viewport)) {
        if (view?.sprite.visible) view.hide();
        continue;
      }
      if (!view) {
        view = new CharacterView(this, residentLook(p.id, p.role));
        this.residents.set(p.id, view);
      }
      const pose = combatPose(this.combat, p.id);
      view.draw(p.x, p.y, pose?.facing ?? p.facing, pose, p.speed > 50);
      foreground.push(p);
    }
    for (const [id, view] of this.residents) {
      if (this.liveIds.has(id)) continue;
      view.destroy();
      this.residents.delete(id);
    }
    for (const v of this.street.vehicles)
      if (inStreetView(v, viewport)) foreground.push(v);
    this.effects.clear();
    if (target && inStreetView(target, viewport)) {
      const { x, y } = target;
      this.effects
        .lineStyle(3, 0x193c38)
        .strokeEllipse(x, y, 30, 13)
        .lineStyle(2, 0x88f3d1)
        .strokeEllipse(x, y, 28, 11)
        .fillStyle(0x193c38)
        .fillCircle(x, y - 17, 8)
        .fillStyle(0x88f3d1)
        .fillTriangle(x - 4, y - 19, x + 4, y - 19, x, y - 13);
    }
    for (const item of this.combat.drops) {
      if (!inStreetView(item, viewport)) continue;
      const { x, y } = item;
      const cash = item.kind === 'cash';
      const ink = cash ? 0x9fe3ad : 0xffc67c;
      this.effects
        .fillStyle(0x1a302d, 0.9)
        .fillEllipse(x, y - 3, 22, 14)
        .lineStyle(1, ink)
        .strokeEllipse(x, y - 3, 22, 14);
      if (cash) {
        this.effects
          .fillStyle(ink)
          .fillRect(x - 6, y - 6, 12, 6)
          .fillStyle(0x39846d)
          .fillRect(x - 1, y - 6, 3, 6);
      } else {
        this.effects
          .fillStyle(ink)
          .fillRect(x - 6, y - 7, 12, 3)
          .fillRect(x - 5, y - 4, 4, 5);
      }
    }
    for (const c of [...s.cars, ...this.street.vehicles]) {
      if (!c.damage || wrecked(c) || !inStreetView(c, viewport)) continue;
      const a = 'facing' in c ? c.facing : c.a;
      const x = c.x + 12 * Math.cos(a),
        y = c.y + 10 * Math.sin(a) - 7;
      this.effects
        .lineStyle(2, 0x463c3a)
        .lineBetween(x - 3, y - 1, x + 2, y + 2);
      if (c.damage < 50) continue;
      const time = reducedMotion.matches
        ? 0.4
        : Math.floor(this.combat.time * 12) / 12;
      if (burning(c)) {
        drawFire(this.effects, c, a, time);
        continue;
      }
      const drift = Math.max(
        -16,
        Math.min(16, ('speed' in c ? c.speed : c.v) * 0.13),
      );
      drawSmoke(
        this.effects,
        { x, y },
        time + (c.id.length % 5) / 5,
        c.damage >= 75,
        -Math.cos(a) * drift,
        -Math.sin(a) * drift,
      );
    }
    for (const e of this.combat.effects) {
      if (e.kind === 'blast') {
        const phase = Math.min(1, 1 - e.life / 0.7);
        const x = e.to.x,
          y = e.to.y - 6;
        this.effects
          .fillStyle(0x444751, 1 - phase)
          .fillCircle(x, y - phase * 16, 10 + phase * 17);
        this.effects
          .lineStyle(4, 0xef8d4b, 1 - phase)
          .strokeCircle(x, y, 8 + phase * 30);
        this.effects
          .fillStyle(0xffdb7f, (1 - phase) ** 2)
          .fillCircle(x, y, 6 + phase * 13);
      } else if (e.kind === 'trace')
        this.effects
          .lineStyle(2, 0xffeaa4, Math.min(0.9, e.life * 8))
          .lineBetween(e.from.x, e.from.y - 8, e.to.x, e.to.y - 8);
      else
        this.effects
          .lineStyle(2, 0xffba74, Math.min(1, e.life * 10))
          .strokeCircle(e.to.x, e.to.y - 8, 3 + (0.15 - e.life) * 28);
    }
    let count = 0;
    for (const b of scenery) {
      if (
        (s.driving || !covers(b, s.person, 6, 30)) &&
        !foreground.some((a) => covers(b, a, 25, 32))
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
    if (vehicle || use) {
      this.label
        .setText(
          [vehicle && 'F  ' + vehicle, use && 'E  ' + use]
            .filter(Boolean)
            .join('\n')
            .toUpperCase(),
        )
        .setPosition(p.x, p.y - 39)
        .setVisible(true);
    }
    setText(
      el('hud-kicker'),
      beat && c.stage !== 'offer'
        ? 'THE BORROWED HOUR · SIDE 0' + (beat.chapter + 1)
        : 'SUNDRIFT COUNTY · FREE ROAM',
    );
    setText(
      el('hud-title'),
      beat && c.stage !== 'offer' ? chapters[beat.chapter] : placeName(p),
    );
    setText(
      hud.objective,
      this.combat.gameOver
        ? 'Romy was still inside when the vehicle exploded.'
        : s.driving && s.car.explodesAt !== undefined
          ? 'Vehicle on fire! ' +
            Math.max(1, Math.ceil(s.car.explodesAt - this.combat.time)) +
            's — press F or tap Vehicle to bail out.'
          : playerCanAct(this.combat)
            ? onAir
              ? s.driving && target && distance < 80
                ? 'Park nearby and visit ' + target.name + ' on foot.'
                : onAir.objective
              : objective(s, this.occupied)
            : 'Knocked down. Catch your breath to get back up.',
    );
    setText(
      hud.speaker,
      s.note ? 'ISLAND NOTE' : (onAir?.speaker ?? 'TIDEWIRE FM'),
    );
    setText(
      hud.line,
      s.note ||
        onAir?.line ||
        (c.stage === 'done' ? endings[c.ending].radio : '') ||
        'No tolls today. Just salt on the radio and a full tank at Pelican.',
    );
    setText(hud.place, placeName(p));
    const { cash, hasPistol, rounds } = this.combat.inventory;
    setText(
      hud.wallet,
      '$' + cash + (hasPistol ? '  /  ' + rounds + ' RDS' : ''),
    );
    setText(
      hud.mode,
      s.driving
        ? carName(s.car.kind).toUpperCase() +
            ' · BODY ' +
            (100 - (s.car.damage ?? 0)) +
            '%'
        : 'ON FOOT · ' + this.combat.weapon.toUpperCase(),
    );
    setText(hud.unit, s.driving ? 'MPH' : 'HP');
    setText(
      hud.speed,
      String(
        s.driving
          ? Math.round(Math.abs(s.car.v) * 0.23)
          : this.combat.player.hp,
      ).padStart(2, '0'),
    );
    setText(
      hud.range,
      target && c.stage !== 'offer'
        ? target.name.toUpperCase() + ' / ' + Math.round(distance / 4) + ' YD'
        : t
          ? carName(t.kind).toUpperCase() +
            ' / ' +
            Math.round(dist(p, t) / 4) +
            ' YD'
          : 'FREE ROAM',
    );
    const angle = s.driving ? s.car.a : s.facing;
    const chartKey = [
      Math.round(p.x * mx),
      Math.round(p.y * my),
      Math.round(angle * 32),
      t?.x,
      t?.y,
      target?.name,
    ].join(':');
    if (this.chartKey === chartKey) return;
    this.chartKey = chartKey;
    mini.drawImage(baseMap, 0, 0);
    if (t) {
      const x = t.x * mx,
        y = (t.y - NORTH) * my;
      mini.fillStyle = '#ffcb7f';
      mini.beginPath();
      mini.moveTo(x, y - 5);
      mini.lineTo(x + 5, y);
      mini.lineTo(x, y + 5);
      mini.lineTo(x - 5, y);
      mini.fill();
    }
    if (target) plotBeacon(mini, target);
    mini.save();
    mini.translate(p.x * mx, (p.y - NORTH) * my);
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
  fps: { limit: 50, smoothStep: false },
  audio: { noAudio: true },
  banner: false,
});
