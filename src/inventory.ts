export type Inventory = { cash: number; hasPistol: boolean; rounds: number };
export const emptyInventory = (): Inventory => ({
  cash: 0,
  hasPistol: false,
  rounds: 0,
});
const slot = 'sold-as-is:pockets:v1';
export function starterPockets(p: Inventory): Inventory {
  return p.hasPistol ? p : { ...p, hasPistol: true, rounds: p.rounds + 12 };
}

export function loadInventory(storage: Pick<Storage, 'getItem'>): Inventory {
  try {
    const data = JSON.parse(storage.getItem(slot) ?? 'null');
    if (
      data?.v === 1 &&
      Number.isSafeInteger(data.cash) &&
      data.cash >= 0 &&
      typeof data.hasPistol === 'boolean' &&
      Number.isSafeInteger(data.rounds) &&
      data.rounds >= 0
    )
      return {
        cash: data.cash,
        hasPistol: data.hasPistol,
        rounds: data.hasPistol ? data.rounds : 0,
      };
  } catch {
    /* Unavailable or corrupt storage does not block a fresh game. */
  }
  return emptyInventory();
}

export function storeInventory(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  before: Inventory,
  after: Inventory,
): Inventory {
  // A sleeping tab must not save an old balance over loot earned elsewhere.
  const latest = loadInventory(storage);
  const merged = {
    cash: Math.max(0, latest.cash + (after.cash - before.cash)),
    hasPistol: latest.hasPistol || after.hasPistol,
    rounds: Math.max(0, latest.rounds + (after.rounds - before.rounds)),
  };
  storage.setItem(slot, JSON.stringify({ v: 1, ...merged }));
  return merged;
}
