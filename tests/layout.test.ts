import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMove, newGame } from '../src/engine/rules.ts';
import type { GameOptions } from '../src/engine/types.ts';
import { computeLayout } from '../src/lib/layout.ts';
import { position } from './helpers.ts';

const SIZES = [
  { name: 'small phone', w: 360, h: 560 },
  { name: 'phone', w: 412, h: 700 },
  { name: 'phone sideways', w: 860, h: 300 },
  { name: 'tablet', w: 768, h: 900 },
  { name: 'desktop', w: 1280, h: 650 },
];
const GAMES: GameOptions[] = [
  { mode: 'klondike', draw: 3, suits: 1 },
  { mode: 'freecell', draw: 1, suits: 1 },
  { mode: 'spider', draw: 1, suits: 4 },
];

for (const options of GAMES) {
  for (const size of SIZES) {
    test(`${options.mode} on a ${size.name} (${size.w}×${size.h}) fits the width and the height`, () => {
      const layout = computeLayout(newGame(options, 1234), size.w, size.h);
      for (const spot of layout.cards) {
        assert.ok(spot.x >= 0 && spot.x + layout.cardW <= size.w, `${spot.card.id} x=${spot.x}`);
      }
      assert.equal(layout.height, size.h, 'a fresh deal needs no scrolling');
    });
  }
}

test('cards are bigger on bigger screens, up to a limit', () => {
  const game = newGame(GAMES[0], 1);
  const phone = computeLayout(game, 360, 640).cardW;
  const tablet = computeLayout(game, 768, 1000).cardW;
  const desktop = computeLayout(game, 2400, 1400).cardW;
  assert.ok(phone < tablet && tablet <= desktop);
  assert.ok(desktop <= 116);
});

test('columns in different places never overlap', () => {
  const layout = computeLayout(newGame(GAMES[2], 7), 360, 600);
  const xs = [...new Set(layout.cards.filter((c) => c.pile.kind === 'tableau').map((c) => c.x))].sort((a, b) => a - b);
  assert.equal(xs.length, 10);
  for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] >= layout.cardW, 'a gap between columns');
});

test('a long column squeezes to fit the screen', () => {
  const long = 'KS QH JC TD 9S 8H 7C 6D 5S 4H 3C 2D AS';
  const s = position('klondike', { tableau: [`#2C #3C #4C #5C #6C #7C ${long}`] });
  const layout = computeLayout(s, 412, 640);
  const col = layout.cards.filter((c) => c.pile.kind === 'tableau' && c.pile.index === 0);
  const last = col[col.length - 1];
  assert.ok(last.y + layout.cardH <= 640, `bottom at ${last.y + layout.cardH}`);
  // Each card still shows a strip big enough to read its corner.
  for (let i = 7; i < col.length; i++) assert.ok(col[i].y - col[i - 1].y >= 9);
});

test('the corner of every face-up card in a column stays visible', () => {
  const s = applyMove(newGame(GAMES[2], 3), { type: 'draw' });
  const layout = computeLayout(s, 412, 700);
  for (let i = 0; i < 10; i++) {
    const col = layout.cards.filter((c) => c.pile.kind === 'tableau' && c.pile.index === i);
    for (let j = 1; j < col.length; j++) {
      if (col[j - 1].card.up) assert.ok(col[j].y - col[j - 1].y >= layout.cardH * 0.28, 'room for the rank and suit');
    }
  }
});

test('swapping sides puts the Klondike stock on the right', () => {
  const s = newGame(GAMES[0], 1);
  const left = computeLayout(s, 412, 700).slots.find((x) => x.ref.kind === 'stock')!;
  const right = computeLayout(s, 412, 700, true).slots.find((x) => x.ref.kind === 'stock')!;
  assert.ok(right.rect.x > left.rect.x);
});
