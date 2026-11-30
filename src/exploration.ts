import { sights } from './world.ts';

export type Stamp = (typeof sights)[number]['id'];
const slot = 'sold-as-is:field-notes:v1';
const oldSlot = 'sold-as-is:chapter-one:v1';
type Reader = Pick<Storage, 'getItem'>;

function notes(raw: string | null, legacy = false): Stamp[] | undefined {
  if (!raw) return;
  try {
    const data = JSON.parse(raw);
    if (
      legacy &&
      !['briefing', 'pickup', 'delivery', 'signoff', 'done'].includes(
        data?.stage,
      )
    )
      return;
    if (data?.v === 1 && Array.isArray(data.stamps))
      return sights.filter((p) => data.stamps.includes(p.id)).map((p) => p.id);
  } catch {
    // Ignore a partial or obsolete local save.
  }
}

export function loadNotes(storage: Reader): Stamp[] {
  return (
    notes(storage.getItem(slot)) ??
    notes(storage.getItem(oldSlot), true) ??
    notes(storage.getItem(oldSlot + ':backup'), true) ??
    []
  );
}

export function storeNotes(
  storage: Reader & Pick<Storage, 'setItem'>,
  stamps: Stamp[],
) {
  storage.setItem(
    slot,
    JSON.stringify({
      v: 1,
      stamps: [...new Set([...loadNotes(storage), ...stamps])],
    }),
  );
}
