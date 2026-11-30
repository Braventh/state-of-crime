import { keyBox, ledger, dropCenter, pickup, sights } from './world.ts';

export const stages = [
  'briefing',
  'pickup',
  'delivery',
  'signoff',
  'done',
] as const;
export type Stage = (typeof stages)[number];
export const beats = {
  briefing: {
    tag: '01 / 05 · GULLWING FLATS',
    speaker: 'KIT BELL',
    line: 'Bring Lot 09 back and the yard gives us a garage key. Release slip’s under our stairs, Romy. Don’t let the tide sign it first.',
  },
  pickup: {
    tag: '02 / 05 · THE RELEASE',
    speaker: 'ROMY PIKE',
    line: 'Lot 09. Sunday Best. Still smells like a church raffle. I’ll take the footbridge to Pelican.',
  },
  delivery: {
    tag: '03 / 05 · THE RETURN',
    speaker: 'KIT BELL',
    line: 'North Span is quicker. South Span takes the long way through Lowhook. Bring her home in one piece.',
  },
  signoff: {
    tag: '04 / 05 · YARD OFFICE',
    speaker: 'ROMY PIKE',
    line: 'She’s home. One last signature and this garage is ours.',
  },
  done: {
    tag: '05 / 05 · GARAGE OPEN',
    speaker: 'KIT BELL',
    line: 'Two deposits on one car? Must be a clerical error. Leave the books with me.',
  },
} as const;
export const anchors = {
  briefing: { x: keyBox.x + 28, y: keyBox.y + 15 },
  pickup: keyBox,
  delivery: pickup,
  signoff: { x: dropCenter.x, y: dropCenter.y - 25 },
  done: ledger,
};
export type Stamp = (typeof sights)[number]['id'];
export type Progress = { stage: Stage; stamps: Stamp[] };
const saveKey = 'sold-as-is:chapter-one:v1';
function decode(raw: string | null): (Progress & { run: string }) | undefined {
  if (!raw) return;
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return;
  }
  if (
    data?.v !== 1 ||
    !stages.includes(data.stage) ||
    !Array.isArray(data.stamps)
  )
    return;
  return {
    run: typeof data.run === 'string' ? data.run : 'first',
    stage: data.stage,
    stamps: sights.filter((p) => data.stamps.includes(p.id)).map((p) => p.id),
  };
}
export function readProgress(storage: Pick<Storage, 'getItem'>) {
  return (
    decode(storage.getItem(saveKey)) ??
    decode(storage.getItem(saveKey + ':backup'))
  );
}
export function saveProgress(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  p: Progress,
  run = 'first',
  replacesRun?: string,
) {
  const previous = storage.getItem(saveKey);
  const saved = readProgress(storage);
  const restart = saved && saved.run === replacesRun;
  if (saved && saved.run !== run && !restart) return false;
  const stage =
    !restart && saved && stages.indexOf(saved.stage) > stages.indexOf(p.stage)
      ? saved.stage
      : p.stage;
  const stamps = restart
    ? p.stamps
    : [...new Set([...(saved?.stamps ?? []), ...p.stamps])];
  if (previous && decode(previous))
    storage.setItem(saveKey + ':backup', previous);
  storage.setItem(saveKey, JSON.stringify({ v: 1, run, stage, stamps }));
  return true;
}
