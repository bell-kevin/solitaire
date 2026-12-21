import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMove, canDraw, drawBlockedReason, hints, isLegal, newGame, spiderSuits } from '../src/engine/rules.ts';
import { names, position, T } from './helpers.ts';

const spider = (suits: 1 | 2 | 4) => ({ mode: 'spider', draw: 1, suits }) as const;
const kingToAce = (suit: string) => 'K Q J T 9 8 7 6 5 4 3 2 A'.split(' ').map((r) => r + suit).join(' ');

test('a deal uses 104 cards: 54 in ten columns and 50 in the stock', () => {
  for (const suits of [1, 2, 4] as const) {
    const s = newGame(spider(suits), 11);
    assert.deepEqual(s.tableau.map((p) => p.length), [6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
    assert.ok(s.tableau.every((pile) => pile[pile.length - 1].up && pile.slice(0, -1).every((card) => !card.up)));
    assert.equal(s.stock.length, 50);
    const all = [...s.stock, ...s.tableau.flat()];
    assert.equal(new Set(all.map((card) => card.id)).size, 104);
    assert.deepEqual([...new Set(all.map((card) => card.suit))].sort(), spiderSuits(suits).slice().sort());
  }
});

test('any card can go on one a rank higher, whatever the suit', () => {
  const s = position('spider', { tableau: ['8S', '7H', '7S', '6D'] });
  assert.ok(isLegal(s, { type: 'move', from: T(1), index: 0, to: T(0) }));
  assert.ok(isLegal(s, { type: 'move', from: T(2), index: 0, to: T(0) }));
});

test('only a run in one suit moves together', () => {
  const s = position('spider', { tableau: ['9S 8S 7S', '9H 8S 7S', 'TD', 'TC'] });
  assert.ok(isLegal(s, { type: 'move', from: T(0), index: 0, to: T(2) }));
  assert.ok(!isLegal(s, { type: 'move', from: T(1), index: 0, to: T(3) }), 'mixed suits');
  assert.ok(isLegal(s, { type: 'move', from: T(1), index: 1, to: T(0) }) === false, '8 does not go on 7');
});

test('dealing puts one face-up card on every column', () => {
  const s = newGame(spider(1), 3);
  const after = applyMove(s, { type: 'draw' });
  assert.deepEqual(after.tableau.map((p) => p.length), [7, 7, 7, 7, 6, 6, 6, 6, 6, 6]);
  assert.ok(after.tableau.every((pile) => pile[pile.length - 1].up));
  assert.equal(after.stock.length, 40);
});

test('you cannot deal while a column is empty', () => {
  const s = position('spider', { tableau: ['5S', '', '7S', '8S', '9S', 'TS', 'JS', 'QS', 'KS', '4S'], stock: 'AH AH AH AH AH AH AH AH AH AH' });
  assert.equal(canDraw(s), false);
  assert.ok(drawBlockedReason(s));
});

test('a hint can split a suited run when that is the only way to unlock the stock', () => {
  const s = position('spider', {
    tableau: ['7S 6S', '', '3H', '3H', '3H', '3H', '3H', '3H', '3H', '3H'],
    stock: 'AS AS AS AS AS AS AS AS AS AS',
  });
  assert.equal(canDraw(s), false);
  assert.equal(canDraw(applyMove(s, hints(s)[0].move)), true);
});

test('a full king-to-ace run in one suit leaves the table and the card under it turns over', () => {
  const parts = kingToAce('S').split(' ');
  let s = position('spider', {
    tableau: [`#3H ${parts.slice(0, 12).join(' ')}`, 'AS', '5H', '5H', '5H', '5H', '5H', '5H', '5H', '5H'],
  });
  s = applyMove(s, { type: 'move', from: T(1), index: 0, to: T(0) });
  assert.equal(names(s.tableau[0]), '3H');
  assert.ok(s.tableau[0][0].up);
  assert.equal(names(s.foundations[0]), kingToAce('S'));
});

test('a run completed by a deal is collected too', () => {
  const parts = kingToAce('S').split(' ');
  const s = position('spider', {
    tableau: [parts.slice(0, 12).join(' '), '5H', '5H', '5H', '5H', '5H', '5H', '5H', '5H', '5H'],
    stock: 'AH AH AH AH AH AH AH AH AH AS',
  });
  const after = applyMove(s, { type: 'draw' });
  assert.equal(after.tableau[0].length, 0);
  assert.equal(after.foundations[0].length, 13);
});

test('Spider is won with all eight runs complete', () => {
  const parts = kingToAce('S').split(' ');
  const s = position('spider', {
    foundations: Array.from({ length: 7 }, () => kingToAce('S')),
    tableau: [parts.slice(0, 12).join(' '), 'AS'],
  });
  const won = applyMove(s, { type: 'move', from: T(1), index: 0, to: T(0) });
  assert.equal(won.won, true);
});

test('hints prefer building in suit', () => {
  const s = position('spider', { tableau: ['8S', '8H', '7H', '9C', '9C', '9C', '9C', '9C', '9C', '9C'] });
  const best = hints(s)[0].move;
  assert.deepEqual(best, { type: 'move', from: T(2), index: 0, to: T(1) });
});
