import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyInventory,
  loadInventory,
  storeInventory,
} from '../src/inventory.ts';

test('pockets round-trip independently of field notes and legacy chapter saves', () => {
  const data = new Map([
    ['sold-as-is:field-notes:v1', '{"v":1,"stamps":["ice"]}'],
  ]);
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
  assert.deepEqual(loadInventory(storage), emptyInventory());
  const pockets = { cash: 40, hasPistol: true, rounds: 3 };
  storeInventory(storage, pockets);
  assert.deepEqual(loadInventory(storage), pockets);
  assert.equal(
    data.get('sold-as-is:field-notes:v1'),
    '{"v":1,"stamps":["ice"]}',
  );
  assert.deepEqual(loadInventory({ getItem: () => '{' }), emptyInventory());
  assert.deepEqual(
    loadInventory({
      getItem: () => '{"v":1,"cash":-99,"hasPistol":true,"rounds":7}',
    }),
    emptyInventory(),
  );
});
