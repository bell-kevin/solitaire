import { randomDeal } from './rules.ts';
import type { GameOptions } from './types.ts';
import { WINNABLE_DRAW_1, WINNABLE_DRAW_3 } from './winnableDeals.ts';

/** The checked list of winnable Klondike deals for a draw setting. */
export const winnableDeals = (draw: 1 | 3): readonly number[] => (draw === 1 ? WINNABLE_DRAW_1 : WINNABLE_DRAW_3);

/** The FreeCell deal (of the first 32,000 Microsoft deals) that can't be won. */
export const UNWINNABLE_FREECELL = 11982;

/**
 * Pick the next deal number. With `winnableOnly`, Klondike picks from the
 * solver's list and FreeCell avoids its one known unwinnable deal. Spider has
 * no list, so the option doesn't change its deals.
 */
export function pickDeal(
  options: GameOptions,
  winnableOnly: boolean,
  random: () => number = Math.random,
  avoid?: number,
): number {
  for (let tries = 0; tries < 20; tries++) {
    let deal: number;
    if (winnableOnly && options.mode === 'klondike') {
      const list = winnableDeals(options.draw);
      deal = list[Math.floor(random() * list.length)];
    } else if (options.mode === 'freecell') {
      // Stick to the classic 32,000 numbered deals, so numbers match other games.
      deal = 1 + Math.floor(random() * 32000);
      if (winnableOnly && deal === UNWINNABLE_FREECELL) continue;
    } else {
      deal = randomDeal(random);
    }
    if (deal !== avoid) return deal;
  }
  return randomDeal(random);
}

/** Whether a deal number is known to be winnable, known not to be, or unknown. */
export function dealKnownWinnable(options: GameOptions, deal: number): boolean | null {
  if (options.mode === 'klondike') return winnableDeals(options.draw).includes(deal) ? true : null;
  if (options.mode === 'freecell' && deal >= 1 && deal <= 32000) return deal !== UNWINNABLE_FREECELL;
  return null;
}
