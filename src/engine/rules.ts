import {
  faceDown,
  faceUp,
  isRed,
  makeCard,
  microsoftDeal,
  mulberry32,
  shuffle,
  standardDeck,
  SUITS,
} from './cards.ts';
import type { Card, Suit } from './cards.ts';
import type { AutoMove, GameOptions, GameState, Move, PileRef } from './types.ts';

/* ------------------------------------------------------------------ */
/* Dealing                                                              */
/* ------------------------------------------------------------------ */

/** The highest deal number offered, so a deal number fits in a short field. */
export const MAX_DEAL = 999_999;

function emptyState(options: GameOptions, deal: number): GameState {
  return {
    options,
    deal,
    stock: [],
    waste: [],
    foundations: [],
    tableau: [],
    cells: [],
    moves: 0,
    passes: 0,
    won: false,
  };
}

/** Deal a new game. The same options and deal number always give the same layout. */
export function newGame(options: GameOptions, deal: number): GameState {
  switch (options.mode) {
    case 'klondike':
      return dealKlondike(options, deal);
    case 'freecell':
      return dealFreeCell(options, deal);
    case 'spider':
      return dealSpider(options, deal);
  }
}

function dealKlondike(options: GameOptions, deal: number): GameState {
  const s = emptyState(options, deal);
  const deck = shuffle(standardDeck(), mulberry32(deal));
  s.tableau = Array.from({ length: 7 }, () => []);
  s.foundations = Array.from({ length: 4 }, () => []);
  // One card to each pile from the current one rightwards, row by row; the
  // first card of each row lands face up.
  for (let row = 0; row < 7; row++) {
    for (let col = row; col < 7; col++) {
      const card = deck.pop()!;
      s.tableau[col].push(col === row ? faceUp(card) : card);
    }
  }
  s.stock = deck;
  return s;
}

function dealFreeCell(options: GameOptions, deal: number): GameState {
  const s = emptyState(options, deal);
  s.tableau = Array.from({ length: 8 }, () => []);
  s.foundations = Array.from({ length: 4 }, () => []);
  s.cells = Array.from({ length: 4 }, () => []);
  microsoftDeal(deal).forEach((card, i) => s.tableau[i % 8].push(card));
  return s;
}

/** Which suits Spider uses for 1, 2 or 4 suits. */
export function spiderSuits(count: 1 | 2 | 4): Suit[] {
  if (count === 1) return ['spades'];
  if (count === 2) return ['spades', 'hearts'];
  return SUITS.slice();
}

function dealSpider(options: GameOptions, deal: number): GameState {
  const s = emptyState(options, deal);
  const suits = spiderSuits(options.suits);
  const copies = 8 / suits.length;
  const cards: Card[] = [];
  for (let copy = 0; copy < copies; copy++) cards.push(...standardDeck(copy, suits));
  const deck = shuffle(cards, mulberry32(deal));
  s.tableau = Array.from({ length: 10 }, () => []);
  s.foundations = Array.from({ length: 8 }, () => []);
  // 54 cards: six in each of the first four columns, five in the rest.
  for (let i = 0; i < 54; i++) s.tableau[i % 10].push(deck.pop()!);
  s.tableau = s.tableau.map((pile) => [...pile.slice(0, -1), faceUp(pile[pile.length - 1])]);
  s.stock = deck;
  return s;
}

/* ------------------------------------------------------------------ */
/* Reading the state                                                    */
/* ------------------------------------------------------------------ */

export function getPile(s: GameState, ref: PileRef): Card[] {
  switch (ref.kind) {
    case 'stock':
      return s.stock;
    case 'waste':
      return s.waste;
    case 'foundation':
      return s.foundations[ref.index] ?? [];
    case 'tableau':
      return s.tableau[ref.index] ?? [];
    case 'cell':
      return s.cells[ref.index] ?? [];
  }
}

export const sameRef = (a: PileRef, b: PileRef): boolean => a.kind === b.kind && a.index === b.index;

const top = (pile: readonly Card[]): Card | undefined => pile[pile.length - 1];

export function foundationCount(s: GameState): number {
  return s.foundations.reduce((n, p) => n + p.length, 0);
}

export function isWon(s: GameState): boolean {
  return s.options.mode === 'spider'
    ? s.foundations.every((p) => p.length === 13)
    : foundationCount(s) === 52;
}

/** How many cards FreeCell lets you move at once with the free cells and empty columns. */
export function maxMovable(s: GameState, toEmptyColumn: boolean): number {
  if (s.options.mode !== 'freecell') return Infinity;
  const freeCells = s.cells.filter((c) => c.length === 0).length;
  const emptyColumns = s.tableau.filter((p) => p.length === 0).length - (toEmptyColumn ? 1 : 0);
  return (freeCells + 1) * 2 ** Math.max(0, emptyColumns);
}

/**
 * Whether `cards` is a run that may move as one: face up and going down one
 * rank at a time, in alternating colours (Klondike and FreeCell) or in one
 * suit (Spider).
 */
export function isRun(mode: GameOptions['mode'], cards: readonly Card[]): boolean {
  if (cards.length === 0) return false;
  for (let i = 0; i < cards.length; i++) {
    if (!cards[i].up) return false;
    if (i === 0) continue;
    const above = cards[i - 1];
    const card = cards[i];
    if (card.rank !== above.rank - 1) return false;
    if (mode === 'spider' ? card.suit !== above.suit : isRed(card.suit) === isRed(above.suit)) return false;
  }
  return true;
}

/** Whether the cards from `index` to the top of a pile can be picked up. */
export function canPickUp(s: GameState, from: PileRef, index: number): boolean {
  const pile = getPile(s, from);
  if (index < 0 || index >= pile.length) return false;
  switch (from.kind) {
    case 'stock':
      return false;
    case 'waste':
    case 'cell':
      return index === pile.length - 1;
    case 'foundation':
      // Klondike lets a card come back down from a foundation; FreeCell and Spider don't.
      return s.options.mode === 'klondike' && index === pile.length - 1;
    case 'tableau':
      return isRun(s.options.mode, pile.slice(index));
  }
}

/** Whether `cards`, lifted from `from`, may be put down on `to`. */
export function canDrop(s: GameState, cards: readonly Card[], from: PileRef, to: PileRef): boolean {
  if (cards.length === 0 || sameRef(from, to)) return false;
  const mode = s.options.mode;
  const dest = getPile(s, to);
  const first = cards[0];
  const destTop = top(dest);
  switch (to.kind) {
    case 'foundation': {
      if (!s.foundations[to.index] || mode === 'spider' || cards.length !== 1 || from.kind === 'foundation') return false;
      if (!destTop) return first.rank === 1;
      return destTop.suit === first.suit && first.rank === destTop.rank + 1;
    }
    case 'cell':
      return mode === 'freecell' && !!s.cells[to.index] && cards.length === 1 && dest.length === 0;
    case 'tableau': {
      if (to.index < 0 || to.index >= s.tableau.length) return false;
      if (cards.length > maxMovable(s, dest.length === 0)) return false;
      if (!destTop) return mode === 'klondike' ? first.rank === 13 : true;
      if (!destTop.up || first.rank !== destTop.rank - 1) return false;
      return mode === 'spider' || isRed(destTop.suit) !== isRed(first.suit);
    }
    default:
      return false;
  }
}

/** Whether the stock can be used: turn cards or the waste over (Klondike) or deal a row (Spider). */
export function canDraw(s: GameState): boolean {
  if (s.won) return false;
  switch (s.options.mode) {
    case 'klondike':
      return s.stock.length > 0 || s.waste.length > 0;
    case 'spider':
      // The standard rule: every column needs a card before the next row is dealt.
      return s.stock.length > 0 && s.tableau.every((p) => p.length > 0);
    default:
      return false;
  }
}

/** Why the stock can't be used right now, or null if it can. */
export function drawBlockedReason(s: GameState): string | null {
  if (s.options.mode === 'spider' && s.stock.length > 0 && s.tableau.some((p) => p.length === 0)) {
    return 'Fill every column before dealing the next row.';
  }
  return null;
}

export function isLegal(s: GameState, move: Move): boolean {
  if (s.won) return false;
  if (move.type === 'draw') return canDraw(s);
  if (!canPickUp(s, move.from, move.index)) return false;
  return canDrop(s, getPile(s, move.from).slice(move.index), move.from, move.to);
}

/* ------------------------------------------------------------------ */
/* Making moves                                                         */
/* ------------------------------------------------------------------ */

function clone(s: GameState): GameState {
  return {
    ...s,
    stock: s.stock.slice(),
    waste: s.waste.slice(),
    foundations: s.foundations.map((p) => p.slice()),
    tableau: s.tableau.map((p) => p.slice()),
    cells: s.cells.map((p) => p.slice()),
  };
}

function flipTop(pile: Card[]): void {
  const last = pile.length - 1;
  if (last >= 0 && !pile[last].up) pile[last] = faceUp(pile[last]);
}

/** Spider: a full king-to-ace run in one suit on top of a column goes to the foundations. */
function collectRun(s: GameState, col: number): void {
  const pile = s.tableau[col];
  if (pile.length < 13) return;
  const run = pile.slice(-13);
  if (run[0].rank !== 13 || !isRun('spider', run)) return;
  const slot = s.foundations.findIndex((p) => p.length === 0);
  if (slot < 0) return;
  pile.splice(pile.length - 13, 13);
  s.foundations[slot] = run;
  flipTop(pile);
}

/**
 * Make a move and return the new state; the old state is left as it was, so
 * keeping old states is all undo needs. Throws if the move isn't legal.
 */
export function applyMove(s: GameState, move: Move): GameState {
  if (!isLegal(s, move)) throw new Error(`Illegal move: ${JSON.stringify(move)}`);
  const n = clone(s);
  if (move.type === 'draw') {
    if (n.options.mode === 'spider') {
      n.tableau.forEach((pile) => pile.push(faceUp(n.stock.pop()!)));
      n.tableau.forEach((_, col) => collectRun(n, col));
    } else if (n.stock.length > 0) {
      const count = Math.min(n.options.draw, n.stock.length);
      for (let i = 0; i < count; i++) n.waste.push(faceUp(n.stock.pop()!));
    } else {
      n.stock = n.waste.reverse().map(faceDown);
      n.waste = [];
      n.passes++;
    }
  } else {
    const source = getPile(n, move.from);
    const cards = source.splice(move.index);
    const dest = getPile(n, move.to);
    dest.push(...cards.map(faceUp));
    if (move.from.kind === 'tableau') flipTop(source);
    if (n.options.mode === 'spider' && move.to.kind === 'tableau') collectRun(n, move.to.index);
  }
  n.moves++;
  n.won = isWon(n);
  return n;
}

/* ------------------------------------------------------------------ */
/* Finding moves                                                        */
/* ------------------------------------------------------------------ */

/** Every pile a card could be picked up from, in the order hints prefer. */
function sourceRefs(s: GameState): PileRef[] {
  const refs: PileRef[] = [];
  if (s.waste.length) refs.push({ kind: 'waste', index: 0 });
  s.cells.forEach((_, index) => refs.push({ kind: 'cell', index }));
  s.tableau.forEach((_, index) => refs.push({ kind: 'tableau', index }));
  s.foundations.forEach((_, index) => refs.push({ kind: 'foundation', index }));
  return refs;
}

/**
 * Every pile a run could be dropped on. Empty cells and empty columns are all
 * alike, so only the first of each is listed.
 */
function destinationRefs(s: GameState): PileRef[] {
  const refs: PileRef[] = [];
  s.foundations.forEach((_, index) => refs.push({ kind: 'foundation', index }));
  let emptyColumn = false;
  s.tableau.forEach((pile, index) => {
    if (pile.length === 0) {
      if (emptyColumn) return;
      emptyColumn = true;
    }
    refs.push({ kind: 'tableau', index });
  });
  const cell = s.cells.findIndex((c) => c.length === 0);
  if (cell >= 0) refs.push({ kind: 'cell', index: cell });
  return refs;
}

/** The lowest index in a tableau pile that can be picked up, or -1. */
function firstMovable(s: GameState, col: number): number {
  const pile = s.tableau[col];
  let i = pile.length - 1;
  if (i < 0 || !pile[i].up) return -1;
  while (i > 0 && isRun(s.options.mode, pile.slice(i - 1, i + 1))) i--;
  return i;
}

/** Every legal move, with moves to interchangeable empty piles listed once. */
export function legalMoves(s: GameState): Move[] {
  if (s.won) return [];
  const moves: Move[] = [];
  const dests = destinationRefs(s);
  for (const from of sourceRefs(s)) {
    const pile = getPile(s, from);
    if (!pile.length) continue;
    const start = from.kind === 'tableau' ? firstMovable(s, from.index) : pile.length - 1;
    if (start < 0) continue;
    for (let index = start; index < pile.length; index++) {
      if (!canPickUp(s, from, index)) continue;
      const cards = pile.slice(index);
      for (const to of dests) if (canDrop(s, cards, from, to)) moves.push({ type: 'move', from, index, to });
    }
  }
  if (canDraw(s)) moves.push({ type: 'draw' });
  return moves;
}

/**
 * A card is safe to put on its foundation when nothing still in play could
 * need it as a base: it's an ace or a two, or both foundations of the other
 * colour are already up to one rank below it.
 */
export function isSafeForFoundation(s: GameState, card: Card): boolean {
  if (card.rank <= 2) return true;
  const red = isRed(card.suit);
  const height = (suit: Suit) => {
    const pile = s.foundations.find((p) => p.length && p[0].suit === suit);
    return pile ? pile.length : 0;
  };
  return SUITS.filter((suit) => isRed(suit) !== red).every((suit) => height(suit) >= card.rank - 1);
}

/** The foundation a single card can go on, if any. */
export function foundationFor(s: GameState, card: Card, from: PileRef): PileRef | null {
  for (let index = 0; index < s.foundations.length; index++) {
    const to: PileRef = { kind: 'foundation', index };
    if (canDrop(s, [card], from, to)) return to;
  }
  return null;
}

/** All the cards that can go to a foundation right now, as moves. */
export function foundationMoves(s: GameState): Move[] {
  if (s.options.mode === 'spider' || s.won) return [];
  const moves: Move[] = [];
  for (const from of sourceRefs(s)) {
    if (from.kind === 'foundation') continue;
    const pile = getPile(s, from);
    const card = top(pile);
    if (!card || !card.up) continue;
    const to = foundationFor(s, card, from);
    if (to) moves.push({ type: 'move', from, index: pile.length - 1, to });
  }
  return moves;
}

/** The next card to send home by itself after a move, or null. */
export function nextAutoMove(s: GameState, level: AutoMove): Move | null {
  if (level === 'off') return null;
  for (const move of foundationMoves(s)) {
    if (move.type !== 'move') continue;
    const card = getPile(s, move.from)[move.index];
    if (level === 'all' || isSafeForFoundation(s, card)) return move;
  }
  return null;
}

/**
 * Where a tapped card (and everything on it) would go: home to a foundation
 * if it can, otherwise the most useful column, otherwise a free cell.
 */
export function bestDestination(s: GameState, from: PileRef, index: number): PileRef | null {
  if (!canPickUp(s, from, index)) return null;
  const pile = getPile(s, from);
  const cards = pile.slice(index);
  const options = destinationRefs(s).filter((to) => canDrop(s, cards, from, to));
  if (!options.length) return null;
  const score = (to: PileRef): number => {
    if (to.kind === 'foundation') return 100;
    if (to.kind === 'cell') return 1;
    const dest = getPile(s, to);
    if (dest.length === 0) {
      // Moving a whole column into an empty one achieves nothing.
      if (from.kind === 'tableau' && index === 0) return 0;
      return 20;
    }
    if (s.options.mode === 'spider') return dest[dest.length - 1].suit === cards[0].suit ? 60 : 40;
    return 50;
  };
  options.sort((a, b) => score(b) - score(a));
  return score(options[0]) > 0 ? options[0] : null;
}

/* ------------------------------------------------------------------ */
/* Hints                                                                */
/* ------------------------------------------------------------------ */

export interface Hint {
  move: Move;
  /** Higher is more useful. */
  score: number;
}

function hintScore(s: GameState, move: Move): number {
  if (move.type === 'draw') return 1;
  const { from, index, to } = move;
  const mode = s.options.mode;
  const pile = getPile(s, from);
  const cards = pile.slice(index);
  const below = index > 0 ? pile[index - 1] : undefined;
  const dest = getPile(s, to);
  const destTop = top(dest);

  if (from.kind === 'foundation') return 0; // Taking a card back down is rarely the move to suggest.
  if (to.kind === 'foundation') return isSafeForFoundation(s, cards[0]) ? 120 : 100;

  if (to.kind === 'cell') {
    // In FreeCell parking a card can be the only way to get started.
    // Prefer exposing low cards and skip shuffling between cells.
    if (from.kind !== 'tableau') return 0;
    if (below && below.up && foundationFor(s, below, from)) return 30;
    return below ? 15 - below.rank : 20;
  }

  // Into a column.
  const reveals = from.kind === 'tableau' && below !== undefined && !below.up;
  const empties = from.kind === 'tableau' && index === 0;
  if (empties && !destTop) return 0; // Whole column to an empty column.

  if (mode === 'spider') {
    const sameSuit = destTop !== undefined && destTop.suit === cards[0].suit;
    const breaksSuit = below !== undefined && below.up && below.suit === cards[0].suit && below.rank === cards[0].rank + 1;
    // Splitting a run can be necessary to unlock the next deal.
    if (breaksSuit) return !destTop && s.stock.length > 0 ? 2 : 0;
    let score = sameSuit ? 80 : 50;
    if (reveals) score += 20;
    if (empties) score += 15;
    if (!destTop) score = reveals ? 45 : below && below.up ? 15 : 0;
    return score;
  }

  if (reveals) return 90;
  if (from.kind === 'waste') return destTop ? 60 : 55;
  if (from.kind === 'cell') return destTop ? 70 : 40;
  if (empties) return mode === 'freecell' ? 45 : 35;
  // FreeCell starts face up. Building a run exposes another playable card
  // even if that card cannot immediately go home.
  if (mode === 'freecell' && below && !isRun(mode, [below, cards[0]])) {
    if (foundationFor(s, below, from)) return 65;
    return destTop ? 50 : 25;
  }
  if (!destTop) return below && foundationFor(s, below, from) ? 40 : 0;
  // A run moved between two face-up cards: only worth it if the card it
  // leaves behind can go home.
  if (below && below.up) return foundationFor(s, below, from) ? 65 : 0;
  return 0;
}

/** Useful moves, best first. Draw is last, and only when nothing else helps. */
export function hints(s: GameState): Hint[] {
  const scored = legalMoves(s)
    .map((move) => ({ move, score: hintScore(s, move) }))
    .filter((h) => h.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

/**
 * Whether the player has run out of moves that could help. In Klondike that
 * means no card in the stock or waste, now or after more draws, can be
 * played anywhere either.
 */
export function isStuck(s: GameState): boolean {
  if (s.won) return false;
  const useful = hints(s).filter((h) => h.move.type !== 'draw');
  if (useful.length) return false;
  if (s.options.mode === 'spider') return !canDraw(s) && drawBlockedReason(s) === null;
  if (s.options.mode !== 'klondike') return true;
  // Turn through the whole stock and waste once, looking for any card that plays.
  let cur = s;
  const total = s.stock.length + s.waste.length;
  for (let i = 0; i <= total + 1 && canDraw(cur); i++) {
    cur = applyMove(cur, { type: 'draw' });
    const card = top(cur.waste);
    if (!card) continue;
    const from: PileRef = { kind: 'waste', index: 0 };
    if (foundationFor(cur, card, from)) return false;
    if (cur.tableau.some((_, index) => canDrop(cur, [card], from, { kind: 'tableau', index }))) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Auto-finish                                                          */
/* ------------------------------------------------------------------ */

/**
 * Once every card is face up, the rest of a Klondike or FreeCell game can
 * play itself. Returns the moves that finish the game, or null if it can't
 * finish by itself yet.
 */
export function autoFinishPlan(s: GameState): Move[] | null {
  if (s.won || s.options.mode === 'spider') return null;
  if (s.tableau.some((pile) => pile.some((c) => !c.up))) return null;
  let cur = s;
  const plan: Move[] = [];
  let idle = 0;
  while (!cur.won && plan.length < 600) {
    const home = foundationMoves(cur)[0];
    if (home) {
      cur = applyMove(cur, home);
      plan.push(home);
      idle = 0;
      continue;
    }
    if (canDraw(cur) && idle <= cur.stock.length + cur.waste.length + 2) {
      cur = applyMove(cur, { type: 'draw' });
      plan.push({ type: 'draw' });
      idle++;
      continue;
    }
    return null;
  }
  return cur.won ? plan : null;
}

/* ------------------------------------------------------------------ */
/* Small helpers for the interface and the tests                       */
/* ------------------------------------------------------------------ */

/** A card for tests: `card('hearts', 12)` is the queen of hearts, face up. */
export const card = (suit: Suit, rank: number, up = true, copy = 0): Card => makeCard(suit, rank, copy, up);

/** A random deal number between 1 and MAX_DEAL. */
export function randomDeal(random: () => number = Math.random): number {
  return 1 + Math.floor(random() * MAX_DEAL);
}
