import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_OPTIONS } from '../src/engine/types.ts';
import { recordStart, recordWin, resetStats } from '../src/lib/stats.ts';

test('replaying the last move counts once, and starting a fresh deal counts again', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });

  recordStart(DEFAULT_OPTIONS);
  const first = recordWin(DEFAULT_OPTIONS, 90, 60);
  assert.equal(first.won, 1);
  assert.deepEqual(recordWin(DEFAULT_OPTIONS, 95, 60), first);
  recordStart(DEFAULT_OPTIONS);
  const next = recordWin(DEFAULT_OPTIONS, 80, 55);
  assert.equal(next.won, 2);
  assert.equal(next.streak, 2);
  assert.equal(next.bestTime, 80);

  recordStart(DEFAULT_OPTIONS);
  resetStats();
  const fresh = recordWin(DEFAULT_OPTIONS, 110, 65);
  assert.equal(fresh.won, 1);
  assert.equal(fresh.played, 1);
});
