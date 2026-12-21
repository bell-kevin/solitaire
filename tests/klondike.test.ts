import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMove,
  autoFinishPlan,
  bestDestination,
  canDraw,
  hints,
  isLegal,
  isStuck,
  legalMoves,
  newGame,
  nextAutoMove,
} from '../src/engine/rules.ts';
import { F, names, position, run, T, WASTE } from './helpers.ts';

const draw1 = { mode: 'klondike', draw: 1, suits: 1 } as const;
const draw3 = { mode: 'klondike', draw: 3, suits: 1 } as const;

test('a deal has piles of 1 to 7 with only the top card face up, and 24 in the stock', () => {
  const s = newGame(draw1, 123);
  assert.deepEqual(s.tableau.map((p) => p.length), [1, 2, 3, 4, 5, 6, 7]);
  for (const pile of s.tableau) {
    assert.ok(pile[pile.length - 1].up);
    assert.ok(pile.slice(0, -1).every((card) => !card.up));
  }
  assert.equal(s.stock.length, 24);
  assert.ok(s.stock.every((card) => !card.up));
  const all = [...s.stock, ...s.tableau.flat()];
  assert.equal(new Set(all.map((card) => card.id)).size, 52);
});

test('the same deal number always gives the same layout', () => {
  assert.deepEqual(newGame(draw1, 77), newGame(draw1, 77));
  assert.notDeepEqual(newGame(draw1, 77).tableau, newGame(draw1, 78).tableau);
});

test('draw 1 turns one card, draw 3 turns three', () => {
  const one = applyMove(newGame(draw1, 5), { type: 'draw' });
  assert.equal(one.waste.length, 1);
  assert.equal(one.stock.length, 23);
  assert.ok(one.waste[0].up);
  const three = applyMove(newGame(draw3, 5), { type: 'draw' });
  assert.equal(three.waste.length, 3);
  assert.equal(three.stock.length, 21);
  // The third card turned is the one on top, as when you flip three at once.
  const stock = newGame(draw3, 5).stock;
  assert.equal(three.waste[2].id, stock[stock.length - 3].id);
});

test('draw 3 turns over what is left when fewer than three remain', () => {
  const s = applyMove(position('klondike', { draw: 3, stock: 'AS 2S' }), { type: 'draw' });
  assert.equal(s.waste.length, 2);
  assert.equal(s.stock.length, 0);
});

test('an empty stock turns the waste back over in the same order', () => {
  let s = position('klondike', { stock: '3H 2H AH' });
  for (let i = 0; i < 3; i++) s = applyMove(s, { type: 'draw' });
  assert.equal(names(s.waste), 'AH 2H 3H');
  s = applyMove(s, { type: 'draw' });
  assert.equal(s.waste.length, 0);
  assert.equal(names(s.stock), '3H 2H AH');
  assert.ok(s.stock.every((card) => !card.up));
  assert.equal(s.passes, 1);
  assert.equal(s.moves, 4);
});

test('with the stock and waste both empty there is nothing to draw', () => {
  assert.equal(canDraw(position('klondike')), false);
});

test('columns build down in alternating colours', () => {
  const s = position('klondike', { tableau: ['8S', '7H', '7C', '6D'] });
  assert.ok(isLegal(s, { type: 'move', from: T(1), index: 0, to: T(0) }), 'red 7 on black 8');
  assert.ok(!isLegal(s, { type: 'move', from: T(2), index: 0, to: T(0) }), 'black 7 on black 8');
  assert.ok(isLegal(s, { type: 'move', from: T(3), index: 0, to: T(2) }), 'red 6 on black 7');
  assert.ok(!isLegal(s, { type: 'move', from: T(3), index: 0, to: T(1) }), 'red 6 on red 7');
  assert.ok(!isLegal(s, { type: 'move', from: T(0), index: 0, to: T(3) }), 'going up is not allowed');
});

test('only a king can go into an empty column', () => {
  const s = position('klondike', { tableau: ['', 'KD', 'QS'] });
  assert.ok(isLegal(s, { type: 'move', from: T(1), index: 0, to: T(0) }));
  assert.ok(!isLegal(s, { type: 'move', from: T(2), index: 0, to: T(0) }));
});

test('a face-up run moves together, and the card it uncovers turns over', () => {
  let s = position('klondike', { tableau: ['#4C 9H 8S 7D', 'TC'] });
  s = applyMove(s, { type: 'move', from: T(0), index: 1, to: T(1) });
  assert.equal(names(s.tableau[1]), 'TC 9H 8S 7D');
  assert.equal(s.tableau[0].length, 1);
  assert.ok(s.tableau[0][0].up, 'the 4 of clubs is turned over');
});

test('a broken run or a face-down card cannot be picked up', () => {
  const s = position('klondike', { tableau: ['#4C 9H 8H', 'TC', '#5D'] });
  assert.ok(!isLegal(s, { type: 'move', from: T(0), index: 1, to: T(1) }), '9H 8H is not a run');
  assert.ok(!isLegal(s, { type: 'move', from: T(0), index: 0, to: T(1) }));
});

test('foundations build up by suit from the ace', () => {
  let s = position('klondike', { tableau: ['2H', 'AH', '3S'] });
  assert.ok(!isLegal(s, { type: 'move', from: T(0), index: 0, to: F(0) }), '2 needs the ace first');
  s = applyMove(s, { type: 'move', from: T(1), index: 0, to: F(0) });
  assert.ok(!isLegal(s, { type: 'move', from: T(2), index: 0, to: F(0) }), 'wrong suit');
  s = applyMove(s, { type: 'move', from: T(0), index: 0, to: F(0) });
  assert.equal(names(s.foundations[0]), 'AH 2H');
});

test('only one card at a time goes to a foundation', () => {
  const s = position('klondike', { tableau: ['3H 2S'], foundations: ['AH 2H'] });
  assert.ok(!isLegal(s, { type: 'move', from: T(0), index: 0, to: F(0) }));
});

test('the top waste card can be played, but not the ones under it', () => {
  const s = position('klondike', { waste: 'AH 7D', tableau: ['8S'] });
  assert.ok(isLegal(s, { type: 'move', from: WASTE, index: 1, to: T(0) }));
  assert.ok(!isLegal(s, { type: 'move', from: WASTE, index: 0, to: F(0) }));
});

test('a card can come back down from a foundation onto a column', () => {
  const s = position('klondike', { foundations: [run('H', 5)], tableau: ['6S'] });
  const back = applyMove(s, { type: 'move', from: F(0), index: 4, to: T(0) });
  assert.equal(names(back.tableau[0]), '6S 5H');
  assert.equal(back.foundations[0].length, 4);
});

test('illegal moves are refused and leave the game as it was', () => {
  const s = position('klondike', { tableau: ['8S', '8H'] });
  assert.throws(() => applyMove(s, { type: 'move', from: T(1), index: 0, to: T(0) }));
  assert.equal(names(s.tableau[1]), '8H');
});

test('moves count every move, draws included, and old states are never changed', () => {
  const start = newGame(draw1, 9);
  const after = applyMove(start, { type: 'draw' });
  assert.equal(start.moves, 0);
  assert.equal(start.waste.length, 0);
  assert.equal(after.moves, 1);
});

test('the game is won when all 52 cards are on the foundations', () => {
  let s = position('klondike', {
    foundations: [run('H', 13), run('S', 13), run('D', 13), run('C', 12)],
    tableau: ['KC'],
  });
  assert.equal(s.won, false);
  s = applyMove(s, { type: 'move', from: T(0), index: 0, to: F(3) });
  assert.equal(s.won, true);
  assert.equal(legalMoves(s).length, 0);
});

test('auto-move sends safe cards home but keeps cards that may still be needed', () => {
  // Black 3s are still in play, so the red 4 could be needed to hold one.
  const s = position('klondike', { foundations: [run('H', 3), run('S', 2), run('C', 2), ''], tableau: ['4H', 'AD'] });
  const safe = nextAutoMove(s, 'safe');
  assert.deepEqual(safe, { type: 'move', from: T(1), index: 0, to: F(3) });
  const s2 = applyMove(s, safe!);
  assert.equal(nextAutoMove(s2, 'safe'), null, 'the 4 of hearts stays');
  assert.ok(nextAutoMove(s2, 'all'), 'unless every playable card should go home');
  assert.equal(nextAutoMove(s2, 'off'), null);
});

test('tapping a card sends it home first, otherwise to a column it fits', () => {
  const s = position('klondike', { foundations: [run('S', 6)], tableau: ['7S', '8H', '9C 8D'] });
  assert.deepEqual(bestDestination(s, T(0), 0), F(0));
  const s2 = position('klondike', { tableau: ['7S', '8H'] });
  assert.deepEqual(bestDestination(s2, T(0), 0), T(1));
  assert.equal(bestDestination(s2, T(1), 0), null, 'nowhere for the 8');
});

test('tapping a king that already fills a column does not move it to another empty one', () => {
  const s = position('klondike', { tableau: ['KS', ''] });
  assert.equal(bestDestination(s, T(0), 0), null);
});

test('hints put a card going home ahead of everything else', () => {
  const s = position('klondike', { tableau: ['#5C 7S', '8H', 'AD'], stock: '2C' });
  const list = hints(s);
  assert.deepEqual(list[0].move, { type: 'move', from: T(2), index: 0, to: F(0) });
  assert.ok(list.some((h) => h.move.type === 'move' && h.move.from.index === 0), 'moving the 7 reveals a card');
  assert.equal(list[list.length - 1].move.type, 'draw');
});

test('hints skip moves that change nothing, like a 7 between two black 8s', () => {
  const s = position('klondike', { tableau: ['8S 7H', '8C'] });
  assert.equal(hints(s).length, 0);
});

test('a game with no useful move left anywhere is stuck', () => {
  const stuck = position('klondike', { tableau: ['#3C 8S', '8C'], stock: '5D 6H' });
  assert.equal(isStuck(stuck), true);
  const notStuck = position('klondike', { tableau: ['#3C 8S', '8C'], stock: '5D 7H' });
  assert.equal(isStuck(notStuck), false, 'drawing the 7 of hearts would help');
});

test('auto-finish plays out a game once every card is face up', () => {
  const s = position('klondike', {
    foundations: [run('H', 10), run('S', 10), run('D', 11), run('C', 10)],
    tableau: ['KH QS', 'KS QH JS', 'KC QD JC', '', '', 'JH', ''],
    stock: 'KD QC',
  });
  const plan = autoFinishPlan(s)!;
  assert.ok(plan);
  let cur = s;
  for (const move of plan) cur = applyMove(cur, move);
  assert.equal(cur.won, true);
});

test('auto-finish is not offered while a card is still face down', () => {
  const s = position('klondike', { tableau: ['#KH QS'], foundations: [run('S', 11)] });
  assert.equal(autoFinishPlan(s), null);
});
