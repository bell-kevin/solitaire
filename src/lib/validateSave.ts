import { isWon, MAX_DEAL, newGame } from '../engine/rules.ts';
import { MODES } from '../engine/types.ts';
import type { GameState } from '../engine/types.ts';

export interface Saved {
  version: 1;
  game: GameState;
  history: GameState[];
  elapsed: number;
  started: boolean;
}

export const SAVED_HISTORY = 60;

function allCards(g: GameState) {
  return [...g.stock, ...g.waste, ...g.tableau.flat(), ...g.cells.flat(), ...g.foundations.flat()];
}

/** Reject incomplete positions before the renderer or an undo can read them. */
export function validateSave(raw: unknown): Saved | null {
  const saved = raw as Partial<Saved> | null;
  if (saved?.version !== 1 || !saved.game?.options) return null;
  const game = saved.game;
  const { mode, draw, suits } = game.options;
  if (!MODES.includes(mode) || ![1, 3].includes(draw) || ![1, 2, 4].includes(suits)) return null;
  if (!Number.isInteger(game.deal) || game.deal < 1 || game.deal > MAX_DEAL) return null;

  // Reuse the engine's deck, including Spider's duplicate cards and suit counts.
  const initial = newGame(game.options, game.deal);
  const deck = new Map(allCards(initial).map((card) => [card.id, card]));
  function valid(g: GameState): boolean {
    if (g?.deal !== game.deal || g.options?.mode !== mode || g.options.draw !== draw || g.options.suits !== suits) return false;
    if (!Number.isSafeInteger(g.moves) || g.moves < 0 || !Number.isSafeInteger(g.passes) || g.passes < 0) return false;
    if (!Array.isArray(g.stock) || !Array.isArray(g.waste)) return false;
    if (mode !== 'klondike' && g.waste.length) return false;
    if (mode === 'spider' && g.stock.length % 10 !== 0) return false;
    if (g.stock.length > initial.stock.length) return false;
    for (const key of ['tableau', 'cells', 'foundations'] as const) {
      if (!Array.isArray(g[key]) || g[key].length !== initial[key].length || !g[key].every(Array.isArray)) return false;
    }
    if (g.cells.some((p) => p.length > 1) || g.won !== isWon(g)) return false;
    const cards = allCards(g);
    if (cards.length !== deck.size || new Set(cards.map((card) => card?.id)).size !== deck.size) return false;
    return cards.every((card) => {
      const original = deck.get(card?.id);
      return original && original.rank === card.rank && original.suit === card.suit && typeof card.up === 'boolean';
    });
  }

  if (!valid(game)) return null;
  // A damaged undo entry shouldn't cost the player their current deal.
  const history = Array.isArray(saved.history) ? saved.history.slice(-SAVED_HISTORY) : [];
  return {
    version: 1,
    game,
    history: history.every(valid) ? history : [],
    elapsed: typeof saved.elapsed === 'number' && Number.isFinite(saved.elapsed) && saved.elapsed >= 0 ? saved.elapsed : 0,
    started: saved.started === true,
  };
}
