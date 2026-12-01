import {
  beats,
  chapters,
  endings,
  jingleKeys,
  playKey,
  type Campaign,
  type Move,
  type Stage,
  type Stop,
} from './campaign.ts';
import { WIDTH, HEIGHT, NORTH, campaignStops, type Point } from './world.ts';
import { playReel } from './fieldReel.ts';

export const locations = {
  ...campaignStops,
  sign: {
    x: campaignStops.strand.x - 60,
    y: campaignStops.strand.y,
    name: 'Vacancy Sign',
  },
  pool: {
    x: campaignStops.strand.x + 60,
    y: campaignStops.strand.y,
    name: 'Pool Gate',
  },
} satisfies Record<Stop, Point & { name: string }>;

export function waypoint(c: Campaign, tracking: boolean) {
  return tracking && c.stage !== 'done'
    ? locations[beats[c.stage].stop]
    : undefined;
}
export function atStop(
  c: Campaign,
  tracking: boolean,
  person: Point,
  driving: boolean,
) {
  const target = waypoint(c, tracking);
  return (
    !!target &&
    !driving &&
    Math.hypot(person.x - target.x, person.y - target.y) <=
      (c.stage === 'offer' ? 38 : 25)
  );
}
export function plotBeacon(c: CanvasRenderingContext2D, p: Point) {
  const x = Math.round((p.x * c.canvas.width) / WIDTH),
    y = Math.round(((p.y - NORTH) * c.canvas.height) / HEIGHT);
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI / 4);
  c.fillStyle = '#81ffd9';
  c.fillRect(-3, -3, 6, 6);
  c.strokeStyle = '#153d3c';
  c.lineWidth = 1.5;
  c.strokeRect(-3, -3, 6, 6);
  c.restore();
}
// A suggested road, not a checkpoint corridor: detours and either span work.
const itineraries: Partial<Record<Stage, number[][]>> = {
  canteen: [
    [420, 550],
    [525, 550],
    [525, 775],
    [1240, 775],
    [1240, 550],
    [2180, 550],
    [2180, 795],
    [3140, 795],
    [3140, 900],
    [3340, 900],
    [3340, 857],
  ],
  court: [
    [3340, 857],
    [3340, 900],
    [5080, 900],
    [5080, 846],
  ],
  sign: [
    [5080, 846],
    [5020, 846],
  ],
  pool: [
    [5020, 846],
    [5140, 846],
  ],
  exchange: [
    [5140, 846],
    [5140, 900],
    [5230, 900],
    [5230, 700],
    [6170, 700],
    [6170, 649],
  ],
  hall: [
    [6170, 649],
    [6170, 700],
    [6490, 700],
    [6490, 440],
    [6945, 440],
    [6945, 395],
  ],
};
export function plotLeg(c: CanvasRenderingContext2D, stage: Stage) {
  const route = itineraries[stage];
  if (!route) return;
  c.save();
  c.beginPath();
  route.forEach(([x, y], i) => {
    const u = (x * c.canvas.width) / WIDTH,
      v = ((y - NORTH) * c.canvas.height) / HEIGHT;
    if (i) c.lineTo(u, v);
    else c.moveTo(u, v);
  });
  c.lineWidth = 2;
  c.strokeStyle = '#215755';
  c.stroke();
  c.lineWidth = 1.4;
  c.setLineDash([3, 2]);
  c.strokeStyle = '#96fce1';
  c.stroke();
  c.restore();
}
const options: Partial<Record<Stage, [string, Move][]>> = {
  offer: [['Take the midnight slot', 'accept']],
  court: [['Borrow the field recorder', 'borrow']],
  sign: [['Keep track one', 'record-sign']],
  pool: [['Keep track two', 'record-pool']],
  exchange: [['Press the master', 'press']],
  hall: [
    ['Go on air and refund both buyers', 'names'],
    ['Give the buyers the mic and lease', 'chorus'],
  ],
};
function get<T extends HTMLElement>(id: string) {
  return document.getElementById(id) as T;
}
export function showStory(
  c: Campaign,
  commit: (move: Move) => void,
  close: () => void,
) {
  const dialog = get<HTMLDialogElement>('story');
  const choice = get('story-choices');
  const feedback = get('story-feedback');
  feedback.textContent = '';
  choice.replaceChildren();
  function button(label: string, act: () => void) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = act;
    choice.append(b);
  }
  if (c.stage === 'done') {
    const end = endings[c.ending];
    get('story-kicker').textContent = 'THE BORROWED HOUR / SIGNING OFF';
    get('story-title').textContent = end.title;
    get('story-body').textContent = end.line;
    button('Back to free roam', close);
    button('Listen to the record', () => playReel('master'));
  } else {
    const beat = beats[c.stage];
    get('story-kicker').textContent =
      'THE BORROWED HOUR / SIDE 0' +
      (beat.chapter + 1) +
      ' / ' +
      chapters[beat.chapter];
    get('story-title').textContent = locations[beat.stop].name;
    get('story-body').textContent = beat.scene;
    if (c.stage === 'canteen') {
      let index = 0;
      for (const key of jingleKeys)
        button(key, () => {
          playReel(key);
          index = playKey(index, key);
          if (index === jingleKeys.length) commit('jingle');
          else
            feedback.textContent = index
              ? 'On tape: ' + index + ' / 3'
              : 'Needle skipped. Try the verse again from the top.';
        });
    } else
      for (const [label, move] of options[c.stage] ?? [])
        button(label, () => {
          if (c.stage === 'sign' || c.stage === 'pool') playReel(c.stage);
          commit(move);
        });
    if (c.stage === 'exchange' || c.stage === 'hall')
      button('Audition the master', () => playReel('master'));
    button(
      c.stage === 'offer' ? 'Stay in free roam' : 'Come back later',
      close,
    );
  }
  dialog.oncancel = (event) => {
    event.preventDefault();
    close();
  };
  if (!dialog.open) dialog.showModal();
  choice.querySelector('button')?.focus();
}
export function journal(c: Campaign) {
  const n = c.stage === 'done' ? 3 : beats[c.stage].chapter;
  const list = chapters.map(
    (title, i) =>
      (i < n ? '✓' : i === n && c.stage !== 'offer' ? '▶' : '◇') + ' ' + title,
  );
  const note =
    c.stage === 'done' ? endings[c.ending].title : beats[c.stage].objective;
  return list.join('   /   ') + ' — ' + note;
}
