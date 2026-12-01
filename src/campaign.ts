// A separate, monotonic save: an old free-roam tab never starts a story.
const slot = 'sold-as-is:borrowed-hour:v1';
export const stages = [
  'offer',
  'canteen',
  'court',
  'sign',
  'pool',
  'exchange',
  'hall',
  'done',
] as const;
export type Stage = (typeof stages)[number];
type Active = Exclude<Stage, 'done'>;
export type Ending = 'names' | 'chorus';
export type Campaign = { stage: Active } | { stage: 'done'; ending: Ending };
export const freshCampaign = (): Campaign => ({ stage: 'offer' });

export const chapters = [
  'Small Change',
  'The Vacancy Choir',
  'Last Light Live',
];
export type Stop =
  | 'pelican'
  | 'isles'
  | 'strand'
  | 'city'
  | 'finale'
  | 'sign'
  | 'pool';
type Beat = {
  chapter: number;
  stop: Stop;
  objective: string;
  action: string;
  speaker: string;
  line: string;
  scene: string;
};
export const beats: Record<Active, Beat> = {
  offer: {
    chapter: 0,
    stop: 'pelican',
    action: 'Answer Kit',
    objective: 'Optional story: meet Kit at Pelican Dispatch.',
    speaker: 'KIT / DISPATCH',
    line: 'Romy. One car, two deposits. Mine, both times. Can you come in before you hang up?',
    scene:
      'Kit took two deposits on Sunday Best, the coupe that was supposed to pay for their yard. Now Blythe Morrow’s auction show is advertising the same car. At midnight she will call it sold on live radio. “I’ll drive,” Romy says. “But this time I want to hear the buyers before I hear your pitch.”',
  },
  canteen: {
    chapter: 0,
    stop: 'isles',
    action: 'Play the counter jingle',
    objective: 'Recover the first buyer’s message at Glassfin Canteen.',
    speaker: 'KIT / TIDEWIRE',
    line: 'North or South Span to Gullwing. Head east at Tide Cut, south at the ice works, then east over Bottle Strait.',
    scene:
      'Nessa, the canteen cook, wanted Sunday Best for the breakfast run. “Kit promised me the keys on my birthday. Play my message at the hall. All of it.” Her voice take sits on the tabletop jukebox. Cue it with the cook’s verse: “A quarter for the coffee. A spoon to stir it. A glass to toast the night shift.”',
  },
  court: {
    chapter: 1,
    stop: 'strand',
    action: 'Meet the night clerk',
    objective:
      'Find the second buyer at Sundown Motor Court, past Latch Ferry.',
    speaker: 'ROMY / CAB RADIO',
    line: 'I used to bring Nessa flowers on her birthday. Didn’t know I owed her a car, too.',
    scene:
      'Otis, the night clerk, lays a second deposit slip by the room keys. “I bought it to get my kid home after my shift. Not to hear it go on the radio.” He’ll go on tape at the vacancy sign if Kit answers one question on the other side of the forecourt.',
  },
  sign: {
    chapter: 1,
    stop: 'sign',
    action: 'Record Otis',
    objective: 'Walk west to the vacancy sign and record Otis’s account.',
    speaker: 'KIT / FIELD REEL',
    line: 'Track one. That busted letter hums lower than the other six. Otis says leave it in.',
    scene:
      'Under the humming VACAN Y sign, Otis gives the date and the color of the keys. Same blue tag Nessa described. Then: “Kit, did you know you already had her money?” Romy keeps the recorder running.',
  },
  pool: {
    chapter: 1,
    stop: 'pool',
    action: 'Record Kit’s answer',
    objective: 'Walk east to the pool gate for Kit’s answer.',
    speaker: 'ROMY / FIELD REEL',
    line: 'Not asking for the voice you use at auction, Kit. Just yours.',
    scene:
      'The gate clacks twice. Kit finally answers: “Yes. I thought I could buy the first promise back before I had to keep the second.” Romy lowers the mic. “That part goes on the record, too.” Kit presses it back into Romy’s hand.',
  },
  exchange: {
    chapter: 2,
    stop: 'city',
    action: 'Cut the live master',
    objective: 'Cross Salt Gate to the listening booth at Pearl Exchange.',
    speaker: 'KIT / CAB RADIO',
    line: 'North bend, then east across Salt Gate. Pearl Exchange faces the boulevard. Don’t cut out my answer.',
    scene:
      'The cutter at Pearl Exchange plays the takes in order: Nessa, Otis, Kit. Across the street, Morrow’s listing flashes ONE CAREFUL OWNER. Romy puts their Pelican yard lease beside the master. “If those two would rather have a business than a refund, this is ours to give.” Kit nods. “Leave my answer in.”',
  },
  hall: {
    chapter: 2,
    stop: 'finale',
    action: 'Open the live channel',
    objective:
      'Bring the master to Lantern Hall. Decide who gets the microphone.',
    speaker: 'ROMY / CAB RADIO',
    line: 'Lantern Hall, northeast blocks. You told me the truth at the pool. Tell them yourself, or let them have the mic.',
    scene:
      'Morrow hears the master and pulls Sunday Best from the auction. Two deposits are still owed. Sign the broadcast as Romy & Kit and repay both buyers from the pair’s yard fund. Or hand the mic and the lease offer to Nessa and Otis, letting them run the yard the couple wanted.',
  },
};
export const endings: Record<
  Ending,
  { title: string; line: string; plaque: string; radio: string }
> = {
  names: {
    title: 'Two Names in Lights',
    plaque: 'PIKE & BELL\nOPENING POSTPONED',
    radio:
      'Pelican yard update: both deposits returned. Pike & Bell have taken the grand-opening balloons down. The coupe stays.',
    line: 'Kit names both buyers on air. Nessa and Otis get their deposits back from the yard fund. No opening day for Romy this summer. In the car, Kit offers the keys. Romy takes the hand holding them.',
  },
  chorus: {
    title: 'The Open Frequency',
    plaque: 'NESSA & OTIS\nCO-OP YARD / OPEN',
    radio:
      'Paid for by Nessa & Otis, your new yard on Pelican. One car. One price. Ask either owner.',
    line: 'Nessa and Otis take the yard lease in settlement. Their first ad plays over the pool-gate beat: “One car. One price. Ask either owner.” Romy lets Kit drive back. This time they both know what the ride cost.',
  },
};

export const jingleKeys = ['Glass', 'Quarter', 'Spoon'] as const;
const verse = ['Quarter', 'Spoon', 'Glass'];
export function playKey(index: number, key: string) {
  return verse[index] === key ? index + 1 : 0;
}
export type Move =
  | 'accept'
  | 'jingle'
  | 'borrow'
  | 'record-sign'
  | 'record-pool'
  | 'press'
  | Ending;
const advance: Partial<Record<Active, [Move, Active]>> = {
  offer: ['accept', 'canteen'],
  canteen: ['jingle', 'court'],
  court: ['borrow', 'sign'],
  sign: ['record-sign', 'pool'],
  pool: ['record-pool', 'exchange'],
  exchange: ['press', 'hall'],
};
export function transition(c: Campaign, move: Move): Campaign {
  if (c.stage === 'done') return c;
  if (c.stage === 'hall' && (move === 'names' || move === 'chorus'))
    return { stage: 'done', ending: move };
  const next = advance[c.stage];
  return next && next[0] === move ? { stage: next[1] } : c;
}

export function loadCampaign(storage: Pick<Storage, 'getItem'>): Campaign {
  try {
    const d = JSON.parse(storage.getItem(slot) ?? 'null');
    if (d?.v !== 1 || !stages.includes(d.stage)) return freshCampaign();
    if (d.stage !== 'done') return { stage: d.stage };
    if (d.ending === 'names' || d.ending === 'chorus')
      return { stage: 'done', ending: d.ending };
  } catch {
    /* This browser may not have storage. */
  }
  return freshCampaign();
}
export function saveCampaign(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  next: Campaign,
) {
  const existing = loadCampaign(storage);
  if (stages.indexOf(existing.stage) >= stages.indexOf(next.stage))
    return existing;
  storage.setItem(slot, JSON.stringify({ v: 1, ...next }));
  return next;
}
