import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import atlas from '../src/assets/people.json' with { type: 'json' };
import { CharacterView, characterFrame, preloadCharacters, residentLook } from '../src/characters.ts';

test('all looks, poses and headings map to distinct cells in the shipped sheet', () => {
  const frames = new Set();
  for (const look of atlas.looks) {
    for (let h = 0; h < atlas.headings; h++) {
      const a = h * Math.PI * 2 / atlas.headings;
      for (const [clip, count] of Object.entries(atlas.clips)) {
        for (let k = 0; k < count; k++) {
          const phase = (k + 0.5) / count;
          const index = characterFrame(look, a, clip, phase);
          assert.equal(characterFrame(look, a - Math.PI * 2, clip, phase), index);
          assert.equal(index, frames.size);
          frames.add(index);
        }
        assert.equal(characterFrame(look, a, clip, 1.1), frames.size - 1);
      }
    }
  }
  const png = readFileSync(new URL('../src/assets/people.png', import.meta.url));
  const width = png.readUInt32BE(16), height = png.readUInt32BE(20);
  assert.equal(width / atlas.width, Object.values(atlas.clips).reduce((a, b) => a + b));
  assert.equal((width / atlas.width) * (height / atlas.height), frames.size);
});

test('stable resident IDs vary in appearance and patrol uniforms stay recognizable', () => {
  const looks = ['walk-0-0', 'walk-0-1', 'walk-0-2'].map(id => residentLook(id, 'civilian'));
  assert.equal(new Set(looks).size, 3);
  assert.equal(residentLook('walk-0-1', 'civilian'), looks[1]);
  assert.equal(residentLook('walk-0-1', 'officer'), 'officer');
});

test('the shared view follows actual steps, gives combat precedence, and resets on hide', () => {
  const sprite = {
    setOrigin(x,y) { this.origin = [x,y]; return this; },
    setFrame(f) { this.frame = f; return this; },
    setVisible(v) { this.visible = v; return this; },
    setPosition(x,y) { this.pos = [x,y]; return this; },
    setDepth(y) { this.depth = y; return this; },
    destroy() { this.destroyed = true; }
  };
  const scene = {
    time: { now: 0 },
    add: { image: () => sprite },
    load: { spritesheet: (_, url, config) => {
      assert.match(url, /people\.png$/);
      assert.deepEqual(config, { frameWidth: atlas.width, frameHeight: atlas.height });
    } }
  };
  preloadCharacters(scene);
  const view = new CharacterView(scene, 'officer');
  const expected = (clip, phase) => characterFrame('officer', 0, clip, phase);
  view.draw(5, 10, 0);
  assert.deepEqual(sprite.origin, [0.5, atlas.footY / atlas.height]);
  assert.equal(sprite.frame, expected('idle', 0));
  view.draw(14, 10, 0);
  assert.equal(sprite.frame, expected('walk', 0.25));
  scene.time.now = 8;
  view.draw(14, 10, 0);
  assert.equal(sprite.frame, expected('walk', 0.25));
  view.draw(35, 10, 0, undefined, true);
  assert.equal(sprite.frame, expected('run', 0.75));
  view.draw(35, 10, 0, { action: 'punch', phase: 0.5 });
  assert.equal(sprite.frame, expected('punch', 0.5));
  scene.time.now = 200;
  view.draw(35, 10, 0);
  assert.equal(sprite.frame, expected('idle', 0));
  view.draw(35, 10, 0, { action: 'down', phase: 1 });
  assert.equal(sprite.frame, expected('down', 1));
  view.hide();
  assert.equal(sprite.visible, false);
  view.draw(200, 80, 0);
  assert.equal(sprite.visible, true);
  assert.equal(sprite.frame, expected('idle', 0));
  assert.deepEqual(sprite.pos, [200, 80]);
  assert.equal(sprite.depth, 80);
  view.destroy();
  assert.equal(sprite.destroyed, true);
});
