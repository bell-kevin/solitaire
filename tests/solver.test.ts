import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dealKnownWinnable, pickDeal, UNWINNABLE_FREECELL, winnableDeals } from '../src/engine/deals.ts';
import { applyMove, newGame } from '../src/engine/rules.ts';
import { klondikeSolution, solveKlondike } from '../src/engine/solver.ts';
import { mulberry32 } from '../src/engine/cards.ts';
import { position, run } from './helpers.ts';

test('the solver wins a position that is one move from the end', () => {
  const s = position('klondike', {
    foundations: [run('H', 13), run('S', 13), run('D', 13), run('C', 12)],
    stock: 'KC',
  });
  assert.equal(solveKlondike(s), 'win');
});

test('the solver does not claim a win it cannot find', () => {
  // The 2 of hearts is buried under the ace with nowhere to move either.
  const s = position('klondike', { tableau: ['#AH 2H', '#2S 3D', '#3S 4D', '#4S 5D', '#5S 6D', '#6S 7D', '#7S 8D'] });
  assert.equal(solveKlondike(s, { maxPositions: 2000 }), 'unknown');
});

for (const draw of [1, 3] as const) {
  test(`the first winnable draw ${draw} deals really are won when the solution is played through the rules`, () => {
    for (const deal of winnableDeals(draw).slice(0, 6)) {
      const start = newGame({ mode: 'klondike', draw, suits: 1 }, deal);
      const moves = klondikeSolution(start, { maxPositions: 60_000 });
      assert.ok(moves, `deal ${deal}`);
      let cur = start;
      for (const move of moves) cur = applyMove(cur, move);
      assert.equal(cur.won, true, `deal ${deal}`);
    }
  });
}

test('the winnable lists hold 1000 different deals each', () => {
  for (const draw of [1, 3] as const) {
    const list = winnableDeals(draw);
    assert.equal(list.length, 1000);
    assert.equal(new Set(list).size, 1000);
  }
});

test('winnable-only Klondike deals come from the checked list', () => {
  const random = mulberry32(5);
  for (let i = 0; i < 20; i++) {
    const options = { mode: 'klondike', draw: 3, suits: 1 } as const;
    const deal = pickDeal(options, true, random);
    assert.equal(dealKnownWinnable(options, deal), true);
  }
});

test('a new deal is never the one just played', () => {
  const options = { mode: 'klondike', draw: 1, suits: 1 } as const;
  const sameEveryTime = () => 0;
  const first = pickDeal(options, true, sameEveryTime);
  assert.notEqual(pickDeal(options, true, sameEveryTime, first), first);
});

test('FreeCell deals are numbered 1 to 32000 and skip the unwinnable one when asked', () => {
  const options = { mode: 'freecell', draw: 1, suits: 1 } as const;
  const lands = (UNWINNABLE_FREECELL - 1) / 32000 + 1e-9;
  const values = [lands, 0.5];
  let i = 0;
  const random = () => values[i++ % values.length];
  assert.notEqual(pickDeal(options, true, random), UNWINNABLE_FREECELL);
  i = 0;
  assert.equal(pickDeal(options, false, random), UNWINNABLE_FREECELL);
  assert.equal(dealKnownWinnable(options, UNWINNABLE_FREECELL), false);
  assert.equal(dealKnownWinnable(options, 1), true);
});
