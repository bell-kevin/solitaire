/**
 * Works out where every pile and card sits on the table for a given size, so
 * the table can draw each card at its own spot and animate it when it moves.
 * Pure arithmetic with no browser code, so it can be tested.
 */
import type { Card } from '../engine/cards.ts';
import type { GameState, PileKind, PileRef } from '../engine/types.ts';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CardSpot {
  card: Card;
  pile: PileRef;
  /** Position of the card within its pile. */
  index: number;
  x: number;
  y: number;
  z: number;
}

export interface Slot {
  ref: PileRef;
  rect: Rect;
  /** Where cards can be dropped on this pile (a column reaches down past its last card). */
  drop: Rect;
}

export interface TableLayout {
  cardW: number;
  cardH: number;
  /** Height the cards need. More than the space given only when a column can't squeeze any further. */
  height: number;
  slots: Slot[];
  cards: CardSpot[];
}

export const pileKey = (ref: PileRef): string => `${ref.kind}-${ref.index}`;

/** Card height over width. */
export const CARD_RATIO = 1.4;
const MAX_CARD_W = 116;

export function columnsFor(mode: GameState['options']['mode']): number {
  return mode === 'spider' ? 10 : mode === 'freecell' ? 8 : 7;
}

export function computeLayout(game: GameState, width: number, height: number, mirror = false): TableLayout {
  const mode = game.options.mode;
  const cols = columnsFor(mode);
  const pad = width < 520 ? 6 : 12;
  const gap = Math.min(14, Math.max(3, width * 0.011));
  const byWidth = (width - pad * 2 - gap * (cols - 1)) / cols;
  // Leave room for the top row and a column of a few cards when the screen is
  // short. Spider's columns grow longest, so it keeps its cards a little smaller.
  const rows = mode === 'spider' ? 4.2 : mode === 'freecell' ? 3.6 : 3.3;
  const byHeight = (height - pad * 2 - 8) / (CARD_RATIO * rows);
  const cardW = Math.max(24, Math.floor(Math.min(byWidth, byHeight, MAX_CARD_W)));
  const cardH = Math.round(cardW * CARD_RATIO);
  const boardW = cols * cardW + (cols - 1) * gap;
  const left = Math.max(pad, (width - boardW) / 2);
  const colX = (i: number) => left + (mirror ? cols - 1 - i : i) * (cardW + gap);
  const topY = pad;
  const rowGap = Math.max(8, Math.round(cardH * 0.16));
  const tabY = topY + cardH + rowGap;

  const slots: Slot[] = [];
  const cards: CardSpot[] = [];
  const slot = (kind: PileKind, index: number, x: number, y: number, drop?: Rect) => {
    const rect = { x, y, w: cardW, h: cardH };
    slots.push({ ref: { kind, index }, rect, drop: drop ?? pad4(rect, gap / 2) });
  };
  const stack = (pile: Card[], kind: PileKind, index: number, x: number, y: number, z: number) => {
    pile.forEach((card, i) => cards.push({ card, pile: { kind, index }, index: i, x, y, z: z + i }));
  };

  // ---- Top row ----
  if (mode === 'klondike') {
    const stockX = colX(0);
    const wasteX = colX(1);
    slot('stock', 0, stockX, topY);
    stack(game.stock, 'stock', 0, stockX, topY, 10);
    slot('waste', 0, wasteX, topY);
    // Draw 3 fans the last three turned cards so you can see what's coming.
    const fan = game.options.draw === 3 ? Math.min(3, game.waste.length) : 1;
    const step = cardW * 0.42 * (mirror ? -1 : 1);
    game.waste.forEach((card, i) => {
      const fromTop = game.waste.length - 1 - i;
      const pos = fromTop < fan ? fan - 1 - fromTop : 0;
      cards.push({ card, pile: { kind: 'waste', index: 0 }, index: i, x: wasteX + pos * step, y: topY, z: 40 + i });
    });
    game.foundations.forEach((pile, i) => {
      slot('foundation', i, colX(3 + i), topY);
      stack(pile, 'foundation', i, colX(3 + i), topY, 70);
    });
  } else if (mode === 'freecell') {
    game.cells.forEach((pile, i) => {
      slot('cell', i, colX(i), topY);
      stack(pile, 'cell', i, colX(i), topY, 40);
    });
    game.foundations.forEach((pile, i) => {
      slot('foundation', i, colX(4 + i), topY);
      stack(pile, 'foundation', i, colX(4 + i), topY, 70);
    });
  } else {
    // Spider: the stock in the corner, one stack per deal left; finished runs on the other side.
    const stockX = colX(cols - 1);
    const groups = Math.ceil(game.stock.length / 10);
    const groupStep = cardW * 0.16 * (mirror ? 1 : -1);
    slot('stock', 0, stockX, topY);
    game.stock.forEach((card, i) => {
      const group = Math.floor(i / 10);
      cards.push({
        card,
        pile: { kind: 'stock', index: 0 },
        index: i,
        x: stockX + (groups - 1 - group) * groupStep,
        y: topY,
        z: 10 + i,
      });
    });
    const runStep = cardW * 0.22 * (mirror ? -1 : 1);
    const foundX = colX(0);
    slot('foundation', 0, foundX, topY);
    let done = 0;
    game.foundations.forEach((pile, i) => {
      if (!pile.length) return;
      // Show each finished run with its king on top.
      pile.forEach((card, j) =>
        cards.push({ card, pile: { kind: 'foundation', index: i }, index: j, x: foundX + done * runStep, y: topY, z: 70 + done * 20 + (13 - j) }),
      );
      done++;
    });
  }

  // ---- Columns ----
  const available = height - tabY - pad;
  const baseDown = Math.max(5, cardH * 0.12);
  const baseUp = cardH * 0.3;
  let contentBottom = tabY + cardH;
  game.tableau.forEach((pile, i) => {
    const x = colX(i);
    const downs = pile.filter((c) => !c.up).length;
    const ups = pile.length - downs;
    let down = baseDown;
    let up = baseUp;
    const spread = down * downs + up * Math.max(0, ups - 1);
    const room = available - cardH;
    if (spread > room && spread > 0) {
      // Squeeze the column to fit: face-down cards first, then face-up ones.
      const scale = Math.max(0, room) / spread;
      down = Math.max(3, baseDown * scale);
      const remaining = Math.max(0, room - down * downs);
      up = ups > 1 ? Math.max(9, Math.min(baseUp, remaining / (ups - 1))) : up;
    }
    let y = tabY;
    pile.forEach((card, j) => {
      cards.push({ card, pile: { kind: 'tableau', index: i }, index: j, x, y, z: 100 + j });
      if (j < pile.length - 1) y += card.up ? up : down;
    });
    const bottom = (pile.length ? y : tabY) + cardH;
    contentBottom = Math.max(contentBottom, bottom);
    slot('tableau', i, x, tabY, {
      x: x - gap / 2,
      y: tabY - rowGap / 2,
      w: cardW + gap,
      h: Math.max(bottom - tabY, cardH) + cardH * 0.6 + rowGap / 2,
    });
  });

  return { cardW, cardH, height: Math.max(height, contentBottom + pad), slots, cards };
}

function pad4(r: Rect, by: number): Rect {
  return { x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 };
}

/** How much two rectangles overlap, in square pixels. */
export function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}
