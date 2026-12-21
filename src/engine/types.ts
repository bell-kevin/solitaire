import type { Card } from './cards.ts';

export type Mode = 'klondike' | 'freecell' | 'spider';

export const MODES: readonly Mode[] = ['klondike', 'freecell', 'spider'];

export const MODE_NAMES: Record<Mode, string> = {
  klondike: 'Klondike',
  freecell: 'FreeCell',
  spider: 'Spider',
};

export interface GameOptions {
  mode: Mode;
  /** Klondike: how many cards a tap on the stock turns over. */
  draw: 1 | 3;
  /** Spider: how many suits are in play. */
  suits: 1 | 2 | 4;
}

export const DEFAULT_OPTIONS: GameOptions = { mode: 'klondike', draw: 1, suits: 1 };

export type PileKind = 'stock' | 'waste' | 'foundation' | 'tableau' | 'cell';

export interface PileRef {
  kind: PileKind;
  index: number;
}

export interface GameState {
  options: GameOptions;
  /** The deal number: the same number and options always give the same deal. */
  deal: number;
  /** Face-down cards still to be dealt. The last card is the top. */
  stock: Card[];
  /** Klondike: the turned-over cards. The last card is the top. */
  waste: Card[];
  /** Klondike and FreeCell: 4 piles built ace to king. Spider: 8 completed runs. */
  foundations: Card[][];
  /** The main columns. The last card of each is the one on top. */
  tableau: Card[][];
  /** FreeCell: 4 cells holding at most one card each. */
  cells: Card[][];
  /** Every move the player makes, draws included. */
  moves: number;
  /** Klondike: how many times the waste has gone back to the stock. */
  passes: number;
  won: boolean;
}

export type Move =
  /** Move the cards from `index` to the end of the `from` pile onto `to`. */
  | { type: 'move'; from: PileRef; index: number; to: PileRef }
  /** Klondike: turn cards from the stock, or turn the waste back over. Spider: deal a row. */
  | { type: 'draw' };

export type AutoMove = 'off' | 'safe' | 'all';
