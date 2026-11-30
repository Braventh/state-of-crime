import type Phaser from 'phaser';
import atlas from './assets/people.json' with { type: 'json' };

export type CharacterLook = 'player' | 'dockhand' | 'tourist' | 'courier' | 'officer';
type Clip = keyof typeof atlas.clips;
export type CharacterPose = {
  action: Exclude<Clip, 'idle' | 'walk' | 'run'>;
  /** Normalized time within the current action; the last frame holds at 1. */
  phase: number;
};

const texture = 'islanders',
  sheetURL = new URL('./assets/people.png', import.meta.url).href,
  clipStart = {} as Record<Clip, number>,
  civilianLooks = ['dockhand', 'tourist', 'courier'] as const;
let columns = 0;
for (const clip of Object.keys(atlas.clips) as Clip[]) {
  clipStart[clip] = columns;
  columns += atlas.clips[clip];
}

export function residentLook(id: string, role: 'civilian' | 'officer'): CharacterLook {
  if (role === 'officer') return 'officer';
  let hash = 0;
  for (let i = 0; i < id.length; i++)
    hash = (Math.imul(hash, 31) + id.charCodeAt(i)) >>> 0;
  return civilianLooks[hash % civilianLooks.length];
}

export function preloadCharacters(scene: Phaser.Scene) {
  scene.load.spritesheet(texture, sheetURL, {
    frameWidth: atlas.width,
    frameHeight: atlas.height,
  });
}

export function characterFrame(look: CharacterLook, facing: number, clip: Clip, phase: number) {
  const count = atlas.clips[clip],
    turns = Math.round((facing * atlas.headings) / (Math.PI * 2)),
    heading = ((turns % atlas.headings) + atlas.headings) % atlas.headings,
    key = Math.max(0, Math.min(count - 1, Math.floor(phase * count)));
  return (atlas.looks.indexOf(look) * atlas.headings + heading) * columns + clipStart[clip] + key;
}

/** A foot-anchored image shared by the player and all pedestrians. */
export class CharacterView {
  readonly sprite: Phaser.GameObjects.Image;
  private x?: number;
  private y = 0;
  private stride = 0;
  private lastStep = -Infinity;
  private lastFrame = -1;
  private readonly scene: Phaser.Scene;
  private readonly look: CharacterLook;

  constructor(scene: Phaser.Scene, look: CharacterLook) {
    this.scene = scene;
    this.look = look;
    this.sprite = scene.add.image(0, 0, texture)
      .setOrigin(0.5, atlas.footY / atlas.height)
      .setVisible(false);
  }

  draw(x: number, y: number, facing: number, pose?: CharacterPose, running = false) {
    const now = this.scene.time.now;
    const delta = this.x === undefined ? 0 : Math.hypot(x - this.x, y - this.y);
    // Teleports aren't strides. Keep the current step between fixed sim ticks,
    // including on high-refresh displays where two paints share a position.
    if (delta > 36) {
      this.stride = 0;
      this.lastStep = -Infinity;
    } else if (delta > 0) {
      this.stride = (this.stride + delta / (running ? 42 : 36)) % 1;
      this.lastStep = now;
    }
    this.x = x;
    this.y = y;
    const moving = now - this.lastStep < 70;
    const clip = pose?.action ?? (moving ? (running ? 'run' : 'walk') : 'idle');
    const frame = characterFrame(this.look, facing, clip, pose?.phase ?? this.stride);
    if (frame !== this.lastFrame) {
      this.sprite.setFrame(frame);
      this.lastFrame = frame;
    }
    this.sprite.setPosition(x, y).setVisible(true);
    if (this.sprite.depth !== y) this.sprite.setDepth(y);
  }

  hide() {
    this.x = undefined;
    this.stride = 0;
    this.lastStep = -Infinity;
    this.sprite.setVisible(false);
  }

  destroy() {
    this.sprite.destroy();
  }
}
