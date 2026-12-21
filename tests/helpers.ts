import { makeCard, shortName } from '../src/engine/cards.ts';
import type { Card, Suit } from '../src/engine/cards.ts';
import type { GameOptions, GameState, Mode, PileRef } from '../src/engine/types.ts';

const SUIT_LETTER: Record<string, Suit> = { C: 'clubs', D: 'diamonds', H: 'hearts', S: 'spades' };
const RANKS = 'A23456789TJQK';

let copies = 0;

/** "QH" is the queen of hearts face up; "#QH" is face down. */
export function c(text: string): Card {
  const down = text.startsWith('#');
  const t = down ? text.slice(1) : text;
  const rank = RANKS.indexOf(t[0]) + 1;
  const suit = SUIT_LETTER[t[1]];
  if (!rank || !suit) throw new Error(`Bad card ${text}`);
  return makeCard(suit, rank, ++copies, !down);
}

export const cards = (text: string): Card[] => (text.trim() ? text.trim().split(/\s+/).map(c) : []);

/** Two-letter names, for comparing piles: "QH 3S". */
export const names = (pile: readonly Card[]): string =>
  pile.map((card) => shortName(card).replace('10', 'T').replace(/[♣♦♥♠]/, (s) => ({ '♣': 'C', '♦': 'D', '♥': 'H', '♠': 'S' })[s]!)).join(' ');

interface Layout {
  tableau?: string[];
  foundations?: string[];
  cells?: string[];
  stock?: string;
  waste?: string;
  draw?: 1 | 3;
  suits?: 1 | 2 | 4;
}

const COUNTS: Record<Mode, { tableau: number; foundations: number; cells: number }> = {
  klondike: { tableau: 7, foundations: 4, cells: 0 },
  freecell: { tableau: 8, foundations: 4, cells: 4 },
  spider: { tableau: 10, foundations: 8, cells: 0 },
};

/** Build a position by hand. Missing piles are empty. */
export function position(mode: Mode, layout: Layout = {}): GameState {
  const n = COUNTS[mode];
  const options: GameOptions = { mode, draw: layout.draw ?? 1, suits: layout.suits ?? 4 };
  const fill = (count: number, texts: string[] = []) => Array.from({ length: count }, (_, i) => cards(texts[i] ?? ''));
  return {
    options,
    deal: 0,
    stock: cards(layout.stock ?? '').map((card) => ({ ...card, up: false })),
    waste: cards(layout.waste ?? ''),
    foundations: fill(n.foundations, layout.foundations),
    tableau: fill(n.tableau, layout.tableau),
    cells: fill(n.cells, layout.cells),
    moves: 0,
    passes: 0,
    won: false,
  };
}

/** Ace to `rank` of one suit, for filling foundations: run('H', 5) is "AH 2H 3H 4H 5H". */
export const run = (suit: string, rank: number): string =>
  Array.from({ length: rank }, (_, i) => `${RANKS[i]}${suit}`).join(' ');

export const T = (index: number): PileRef => ({ kind: 'tableau', index });
export const F = (index: number): PileRef => ({ kind: 'foundation', index });
export const CELL = (index: number): PileRef => ({ kind: 'cell', index });
export const WASTE: PileRef = { kind: 'waste', index: 0 };
