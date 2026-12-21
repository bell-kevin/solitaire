import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMove, legalMoves, newGame } from '../src/engine/rules.ts';
import { DEFAULT_OPTIONS, MODES } from '../src/engine/types.ts';
import { validateSave } from '../src/lib/validateSave.ts';

for (const mode of MODES) {
  test(`restores a ${mode} deal and undo history`, () => {
    const start = newGame({ ...DEFAULT_OPTIONS, mode }, 217);
    const game = applyMove(start, legalMoves(start)[0]);
    const saved = { version: 1, game, history: [start], elapsed: 4.5, started: true };
    assert.deepEqual(validateSave(JSON.parse(JSON.stringify(saved))), saved);
  });
}

test('incomplete, duplicate and missing cards cannot break startup', () => {
  const game = newGame(DEFAULT_OPTIONS, 37);
  const saved = { version: 1, game };
  assert.equal(validateSave(null), null);
  assert.equal(validateSave({ version: 1, game: { tableau: [] } }), null);
  assert.equal(validateSave({ ...saved, game: { ...game, cells: null } }), null);
  assert.equal(validateSave({ ...saved, game: { ...game, tableau: [null, ...game.tableau.slice(1)] } }), null);
  assert.equal(validateSave({ ...saved, game: { ...game, stock: game.stock.slice(1) } }), null);
  game.stock[0] = game.stock[1];
  assert.equal(validateSave(saved), null);
});

test('invalid undo data can be dropped while keeping the current game', () => {
  const game = newGame(DEFAULT_OPTIONS, 73);
  for (const history of [[null], [newGame(DEFAULT_OPTIONS, 74)], 'invalid']) {
    const saved = validateSave({ version: 1, game, started: true, history, elapsed: 'oops' });
    assert.deepEqual(saved, { version: 1, game, history: [], elapsed: 0, started: true });
  }
});
