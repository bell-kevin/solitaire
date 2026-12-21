import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMove, autoFinishPlan, bestDestination, canDraw, hints, isLegal, isStuck, maxMovable, newGame, nextAutoMove } from '../src/engine/rules.ts';
import { CELL, F, names, position, run, T } from './helpers.ts';

const options = { mode: 'freecell', draw: 1, suits: 1 } as const;

test('a fresh deal with tableau moves is not reported as stuck after safe auto-moves', () => {
  const game = newGame(options, 3475);
  const s = applyMove(game, nextAutoMove(game, 'safe')!);
  assert.equal(isStuck(s), false);
  const hint = hints(s)[0].move;
  assert.ok(hint.type === 'move' && hint.to.kind === 'tableau' && isLegal(s, hint));
});

test('moving into a nonexistent foundation or free cell cannot lose a card', () => {
  const s = position('freecell', { tableau: ['AH'] });
  for (const to of [CELL(4), F(-1)]) {
    assert.throws(() => applyMove(s, { type: 'move', from: T(0), index: 0, to }));
  }
});

test('deal 1 starts with a free-cell move, not a dead end', () => {
  const s = newGame(options, 1);
  assert.equal(isStuck(s), false);
  const move = hints(s)[0].move;
  assert.ok(isLegal(s, move));
  assert.ok(move.type === 'move' && move.to.kind === 'cell');
  const next = applyMove(s, move);
  assert.ok(hints(next).every(({ move }) => move.type === 'move' && !(move.from.kind === 'cell' && move.to.kind === 'cell')));
});

test('a tableau move can make progress even with full cells and no foundation play', () => {
  const s = position('freecell', {
    tableau: ['KH 5H', '6S', '8H', '8C', '8D', '8S', 'TH', 'TS'],
    cells: ['3H', '3C', '3D', '3S'],
  });
  assert.equal(isStuck(s), false);
  assert.deepEqual(hints(s)[0].move, { type: 'move', from: T(0), index: 1, to: T(1) });
  assert.equal(isStuck(applyMove(s, hints(s)[0].move)), true);
});

test('a deal puts all 52 cards face up in eight columns of 7 and 6', () => {
  const s = newGame(options, 1);
  assert.deepEqual(s.tableau.map((p) => p.length), [7, 7, 7, 7, 6, 6, 6, 6]);
  assert.ok(s.tableau.flat().every((card) => card.up));
  assert.equal(s.cells.length, 4);
  assert.equal(s.stock.length, 0);
  assert.equal(canDraw(s), false);
  // Deal 1 starts with the jack of diamonds at the top left, as in Windows.
  assert.equal(names(s.tableau[0].slice(0, 1)), 'JD');
});

test('a free cell holds one card, from a column or back again', () => {
  let s = position('freecell', { tableau: ['5H', '6S'] });
  s = applyMove(s, { type: 'move', from: T(0), index: 0, to: CELL(0) });
  assert.equal(names(s.cells[0]), '5H');
  assert.ok(!isLegal(position('freecell', { tableau: ['5H'], cells: ['2C'] }), { type: 'move', from: T(0), index: 0, to: CELL(0) }));
  s = applyMove(s, { type: 'move', from: CELL(0), index: 0, to: T(1) });
  assert.equal(names(s.tableau[1]), '6S 5H');
});

test('any card can go into an empty column', () => {
  const s = position('freecell', { tableau: ['5H', ''] });
  assert.ok(isLegal(s, { type: 'move', from: T(0), index: 0, to: T(1) }));
});

test('how many cards move at once depends on the free cells and empty columns', () => {
  const full = position('freecell', {
    tableau: ['2C', '3C', '4C', '5C', '6C', '7C', '8C', '9C'],
    cells: ['AH', 'AS', 'AD', 'AC'],
  });
  assert.equal(maxMovable(full, false), 1);
  const two = position('freecell', { tableau: ['2C', '3C', '4C', '5C', '6C', '7C', '8C', '9C'], cells: ['AH', 'AS'] });
  assert.equal(maxMovable(two, false), 3);
  const withEmpty = position('freecell', { tableau: ['2C', '3C', '4C', '5C', '6C', '7C', '8C', ''], cells: ['AH', 'AS'] });
  assert.equal(maxMovable(withEmpty, false), 6, 'an empty column doubles it');
  assert.equal(maxMovable(withEmpty, true), 3, 'but not when the run is going into that column');
});

test('a run too long for the free space is refused', () => {
  const s = position('freecell', {
    tableau: ['TS 9H 8S 7H', 'JD', '2C', '3C', '4C', '5C', '9D', 'KD'],
    cells: ['AH', 'AS', 'AD'],
  });
  assert.ok(!isLegal(s, { type: 'move', from: T(0), index: 0, to: T(1) }), '4 cards with 1 free cell');
  assert.ok(isLegal(s, { type: 'move', from: T(0), index: 2, to: T(6) }), '2 cards fit');
});

test('cards on the foundations stay there', () => {
  const s = position('freecell', { foundations: [run('H', 5)], tableau: ['6S'] });
  assert.ok(!isLegal(s, { type: 'move', from: F(0), index: 4, to: T(0) }));
});

test('tapping a card with nowhere else to go parks it in a free cell', () => {
  const s = position('freecell', { tableau: ['5H', '9S', '9C', '9D', 'JC', 'JS', 'JD', 'JH'] });
  assert.deepEqual(bestDestination(s, T(0), 0), CELL(0));
});

test('auto-finish works once the columns are in order', () => {
  const s = position('freecell', {
    foundations: [run('H', 11), run('S', 11), run('D', 11), run('C', 11)],
    tableau: ['KH QS', 'KS QH', 'KD QC', 'KC', '', '', '', ''],
    cells: ['QD'],
  });
  const plan = autoFinishPlan(s)!;
  let cur = s;
  for (const move of plan) cur = applyMove(cur, move);
  assert.equal(cur.won, true);
});
