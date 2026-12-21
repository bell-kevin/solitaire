import { load, save } from './storage.ts';
import type { GameOptions } from '../engine/types.ts';
import { MODE_NAMES } from '../engine/types.ts';

export interface VariantStats {
  played: number;
  won: number;
  /** Seconds. */
  bestTime: number | null;
  fewestMoves: number | null;
  streak: number;
  bestStreak: number;
  /** A started game that hasn't been won yet. Starting another one ends the streak. */
  open: boolean;
}

const EMPTY: VariantStats = { played: 0, won: 0, bestTime: null, fewestMoves: null, streak: 0, bestStreak: 0, open: false };

type AllStats = Record<string, VariantStats>;

const KEY = 'solitaire:stats';

/** Klondike draw 1 and draw 3, and Spider's suit counts, keep separate records. */
export function variantKey(o: GameOptions): string {
  if (o.mode === 'klondike') return `klondike-${o.draw}`;
  if (o.mode === 'spider') return `spider-${o.suits}`;
  return 'freecell';
}

export function variantName(o: GameOptions): string {
  if (o.mode === 'klondike') return `${MODE_NAMES.klondike}, draw ${o.draw}`;
  if (o.mode === 'spider') return `${MODE_NAMES.spider}, ${o.suits} suit${o.suits === 1 ? '' : 's'}`;
  return MODE_NAMES.freecell;
}

const loadAll = (): AllStats => load<AllStats>(KEY, {});

export const statsFor = (o: GameOptions): VariantStats => ({ ...EMPTY, ...loadAll()[variantKey(o)] });

function update(o: GameOptions, change: (s: VariantStats) => VariantStats): VariantStats {
  const all = loadAll();
  const next = change({ ...EMPTY, ...all[variantKey(o)] });
  all[variantKey(o)] = next;
  save(KEY, all);
  return next;
}

/** A game counts as played once its first move is made. Leaving one unwon ends the winning streak. */
export const recordStart = (o: GameOptions): VariantStats =>
  update(o, (s) => ({ ...s, played: s.played + 1, streak: s.open ? 0 : s.streak, open: true }));

export const recordWin = (o: GameOptions, seconds: number, moves: number): VariantStats =>
  update(o, (s) => {
    // Undo and replaying the winning move must not count the same game twice.
    if (!s.open && s.played > 0) return s;
    const streak = s.streak + 1;
    return {
      ...s,
      // The player may have cleared their records during this game.
      played: Math.max(1, s.played),
      won: s.won + 1,
      bestTime: s.bestTime === null ? seconds : Math.min(s.bestTime, seconds),
      fewestMoves: s.fewestMoves === null ? moves : Math.min(s.fewestMoves, moves),
      streak,
      bestStreak: Math.max(s.bestStreak, streak),
      open: false,
    };
  });

export const resetStats = (): void => save(KEY, {});

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
