import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../src/engine/cards.ts';
import { applyMove, autoFinishPlan, bestDestination, hints, isLegal, legalMoves, newGame, nextAutoMove } from '../src/engine/rules.ts';
import type { GameOptions, GameState } from '../src/engine/types.ts';

const GAMES: GameOptions[] = [
  { mode: 'klondike', draw: 1, suits: 1 },
  { mode: 'klondike', draw: 3, suits: 1 },
  { mode: 'freecell', draw: 1, suits: 1 },
  { mode: 'spider', draw: 1, suits: 1 },
  { mode: 'spider', draw: 1, suits: 4 },
];

function allCards(s: GameState) {
  return [...s.stock, ...s.waste, ...s.foundations.flat(), ...s.tableau.flat(), ...s.cells.flat()];
}

function checkInvariants(s: GameState, total: number) {
  const cards = allCards(s);
  assert.equal(cards.length, total, 'no card lost or added');
  assert.equal(new Set(cards.map((c) => c.id)).size, total, 'no card twice');
  assert.ok(s.stock.every((c) => !c.up), 'the stock is face down');
  assert.ok([...s.waste, ...s.foundations.flat(), ...s.cells.flat()].every((c) => c.up));
  for (const pile of s.tableau) {
    // Face-down cards only ever sit under face-up ones, and the top card is face up.
    const firstUp = pile.findIndex((c) => c.up);
    if (pile.length) assert.ok(pile[pile.length - 1].up, 'top card face up');
    if (firstUp >= 0) assert.ok(pile.slice(firstUp).every((c) => c.up));
  }
  assert.ok(s.cells.every((c) => c.length <= 1), 'one card per free cell');
}

for (const options of GAMES) {
  test(`random play in ${options.mode}${options.mode === 'klondike' ? ` draw ${options.draw}` : options.mode === 'spider' ? ` ${options.suits} suit` : ''} keeps every card accounted for`, () => {
    const random = mulberry32(99);
    const total = options.mode === 'spider' ? 104 : 52;
    for (let game = 0; game < 8; game++) {
      let s = newGame(options, 1000 + game);
      checkInvariants(s, total);
      for (let step = 0; step < 250 && !s.won; step++) {
        const auto = nextAutoMove(s, 'safe');
        const list = hints(s);
        const moves = legalMoves(s);
        if (!moves.length) break;
        for (const m of moves) assert.ok(isLegal(s, m));
        // Mostly sensible moves, sometimes anything legal.
        const move = auto ?? (list.length && random() < 0.8 ? list[Math.floor(random() * Math.min(3, list.length))].move : moves[Math.floor(random() * moves.length)]);
        s = applyMove(s, move);
        checkInvariants(s, total);
        const plan = autoFinishPlan(s);
        if (plan) {
          for (const m of plan) s = applyMove(s, m);
          assert.equal(s.won, true, 'auto-finish always finishes');
        }
      }
    }
  });
}

test('every tap destination is a legal move', () => {
  const random = mulberry32(3);
  for (const options of GAMES) {
    let s = newGame(options, 55);
    for (let step = 0; step < 60; step++) {
      s.tableau.forEach((pile, index) => {
        for (let i = 0; i < pile.length; i++) {
          const to = bestDestination(s, { kind: 'tableau', index }, i);
          if (to) assert.ok(isLegal(s, { type: 'move', from: { kind: 'tableau', index }, index: i, to }));
        }
      });
      const moves = legalMoves(s);
      if (!moves.length) break;
      s = applyMove(s, moves[Math.floor(random() * moves.length)]);
    }
  }
});
