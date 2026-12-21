/**
 * A Klondike solver, used to pick deals that can be won.
 *
 * It searches depth first with a table of positions already seen, and knows
 * where every face-down card is (a "thoughtful" solver), which is the usual
 * meaning of a winnable deal. Turning the stock is folded into each move: any
 * card the stock could bring to the top of the waste counts as playable, with
 * the draws that takes. The search gives up after a budget of positions, so
 * "unknown" means it ran out of time, not that the deal can't be won.
 */
import { isRed, SUITS } from './cards.ts';
import type { Card } from './cards.ts';
import { applyMove, autoFinishPlan } from './rules.ts';
import type { GameState, Move, PileRef } from './types.ts';

/** Card code: suit index * 13 + rank - 1, with suits in SUITS order. */
type Code = number;

const suitOf = (c: Code) => Math.floor(c / 13);
const rankOf = (c: Code) => (c % 13) + 1;
const RED = SUITS.map((s) => isRed(s));
const redOf = (c: Code) => RED[suitOf(c)];
const encode = (card: Card): Code => SUITS.indexOf(card.suit) * 13 + card.rank - 1;

interface Position {
  /** Tableau piles, bottom first. */
  piles: Code[][];
  /** How many cards at the bottom of each pile are face down. */
  down: number[];
  /** Stock and waste as one loop: waste bottom to top, then stock top to bottom. */
  talon: Code[];
  /** How many of the talon are in the waste. */
  pos: number;
  /** Top rank on each suit's foundation (0 = empty). */
  found: number[];
}

export type SolveResult = 'win' | 'unknown';

/** One step of a solution: a card off the stock (after draws) or a run off a pile. */
type Act =
  | { from: 'talon'; at: number; to: number | 'home' }
  | { from: number; start: number; to: number | 'home' };

export interface SolveOptions {
  /** Positions to look at before giving up. */
  maxPositions?: number;
}

function fromState(s: GameState): Position {
  const found = [0, 0, 0, 0];
  for (const pile of s.foundations) for (const c of pile) found[SUITS.indexOf(c.suit)] = Math.max(found[SUITS.indexOf(c.suit)], c.rank);
  return {
    piles: s.tableau.map((p) => p.map(encode)),
    down: s.tableau.map((p) => p.filter((c) => !c.up).length),
    talon: [...s.waste.map(encode), ...s.stock.map(encode).reverse()],
    pos: s.waste.length,
    found,
  };
}

function copy(p: Position): Position {
  return {
    piles: p.piles.map((x) => x.slice()),
    down: p.down.slice(),
    talon: p.talon.slice(),
    pos: p.pos,
    found: p.found.slice(),
  };
}

const canStack = (card: Code, onto: Code) => rankOf(card) === rankOf(onto) - 1 && redOf(card) !== redOf(onto);
const fitsFoundation = (card: Code, found: number[]) => rankOf(card) === found[suitOf(card)] + 1;

function isSafe(card: Code, found: number[]): boolean {
  const rank = rankOf(card);
  if (rank <= 2) return true;
  const red = redOf(card);
  for (let s = 0; s < 4; s++) if (RED[s] !== red && found[s] < rank - 1) return false;
  return true;
}

/** Turn the top face-down card of a pile once nothing covers it. */
function settle(p: Position, i: number): void {
  if (p.piles[i].length > 0 && p.down[i] >= p.piles[i].length) p.down[i] = p.piles[i].length - 1;
}

/** Waste positions the stock can reach with more draws (including the current one). */
function reachable(p: Position, draw: number): number[] {
  const len = p.talon.length;
  const seen = new Set<number>();
  const out: number[] = [];
  let pos = p.pos;
  for (let step = 0; step <= len + 2 && !seen.has(pos); step++) {
    seen.add(pos);
    if (pos > 0) out.push(pos);
    pos = pos === len ? 0 : Math.min(pos + draw, len);
  }
  return out;
}

/** Play every card that is safe to put on its foundation. */
function playSafe(p: Position, acts: Act[]): void {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < p.piles.length; i++) {
      const pile = p.piles[i];
      const c = pile[pile.length - 1];
      if (c !== undefined && pile.length > p.down[i] && fitsFoundation(c, p.found) && isSafe(c, p.found)) {
        p.found[suitOf(c)]++;
        acts.push({ from: i, start: pile.length - 1, to: 'home' });
        pile.pop();
        settle(p, i);
        changed = true;
      }
    }
    if (p.pos > 0) {
      const c = p.talon[p.pos - 1];
      if (fitsFoundation(c, p.found) && isSafe(c, p.found)) {
        p.found[suitOf(c)]++;
        acts.push({ from: 'talon', at: p.pos, to: 'home' });
        p.talon.splice(p.pos - 1, 1);
        p.pos--;
        changed = true;
      }
    }
  }
}

function key(p: Position, draw: number): string {
  const piles = p.piles.map((pile, i) => String.fromCharCode(65 + p.down[i]) + String.fromCharCode(...pile.map((c) => c + 48)));
  piles.sort();
  const talon = String.fromCharCode(...p.talon.map((c) => c + 48));
  return `${piles.join('|')}#${p.found.join(',')}#${talon}${draw === 1 ? '' : `@${p.pos}`}`;
}

function isWon(p: Position, draw: number): boolean {
  if (p.found.every((f) => f === 13)) return true;
  // With every tableau card face up, the lowest card left is always free to go
  // home, so the rest plays out. With draw 3 the stock must be empty too.
  return p.down.every((d) => d === 0) && (draw === 1 || p.talon.length === 0);
}

interface Child {
  pos: Position;
  priority: number;
  acts: Act[];
}

function children(p: Position, draw: number): Child[] {
  const out: Child[] = [];
  const n = p.piles.length;
  const emptyIndex = p.piles.findIndex((pile) => pile.length === 0);

  // Cards the stock can bring up.
  for (const at of reachable(p, draw)) {
    const c = p.talon[at - 1];
    const take = () => {
      const q = copy(p);
      q.talon.splice(at - 1, 1);
      q.pos = at - 1;
      return q;
    };
    if (fitsFoundation(c, p.found)) {
      const q = take();
      q.found[suitOf(c)]++;
      out.push({ pos: q, priority: 5, acts: [{ from: 'talon', at, to: 'home' }] });
    }
    for (let j = 0; j < n; j++) {
      const pile = p.piles[j];
      const t = pile[pile.length - 1];
      const fits = t === undefined ? rankOf(c) === 13 && j === emptyIndex : canStack(c, t);
      if (!fits) continue;
      const q = take();
      q.piles[j].push(c);
      out.push({ pos: q, priority: 3, acts: [{ from: 'talon', at, to: j }] });
    }
  }

  for (let i = 0; i < n; i++) {
    const pile = p.piles[i];
    if (pile.length === 0) continue;
    const firstUp = p.down[i];
    const t = pile[pile.length - 1];

    if (fitsFoundation(t, p.found)) {
      const q = copy(p);
      q.piles[i].pop();
      q.found[suitOf(t)]++;
      settle(q, i);
      out.push({ pos: q, priority: q.down[i] < p.down[i] ? 6 : 4, acts: [{ from: i, start: pile.length - 1, to: 'home' }] });
    }

    for (let start = firstUp; start < pile.length; start++) {
      const base = pile[start];
      const whole = start === firstUp;
      // Part of a run only moves if the card it uncovers can go home.
      if (!whole && !fitsFoundation(pile[start - 1], p.found)) continue;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const dest = p.piles[j];
        const dt = dest[dest.length - 1];
        if (dt === undefined) {
          // A king into an empty column, only if it uncovers something.
          if (j !== emptyIndex || rankOf(base) !== 13 || start === 0) continue;
        } else if (!canStack(base, dt)) continue;
        const q = copy(p);
        q.piles[j].push(...q.piles[i].splice(start));
        settle(q, i);
        const reveals = whole && firstUp > 0;
        out.push({ pos: q, priority: reveals ? 4 : whole && start === 0 ? 1 : 2, acts: [{ from: i, start, to: j }] });
      }
    }
  }
  return out;
}

interface Node {
  pos: Position;
  parent: Node | null;
  acts: Act[];
}

function search(s: GameState, options: SolveOptions): Node | null {
  const draw = s.options.draw;
  const budget = options.maxPositions ?? 100_000;
  const root: Node = { pos: fromState(s), parent: null, acts: [] };
  playSafe(root.pos, root.acts);
  const seen = new Set<string>();
  const stack: Node[] = [root];
  while (stack.length) {
    const node = stack.pop()!;
    if (isWon(node.pos, draw)) return node;
    const k = key(node.pos, draw);
    if (seen.has(k)) continue;
    seen.add(k);
    if (seen.size > budget) return null;
    const kids = children(node.pos, draw);
    for (const kid of kids) playSafe(kid.pos, kid.acts);
    // Lowest priority first onto the stack, so the best child comes off next.
    kids.sort((a, b) => a.priority - b.priority);
    for (const kid of kids) stack.push({ pos: kid.pos, parent: node, acts: kid.acts });
  }
  return null;
}

/** Try to solve a Klondike position. */
export function solveKlondike(s: GameState, options: SolveOptions = {}): SolveResult {
  return search(s, options) ? 'win' : 'unknown';
}

/**
 * Solve a Klondike position and return the moves that win it, played through
 * the real rules (so a solution is checked, not just claimed), or null.
 */
export function klondikeSolution(s: GameState, options: SolveOptions = {}): Move[] | null {
  let node = search(s, options);
  if (!node) return null;
  const acts: Act[] = [];
  const chain: Node[] = [];
  for (; node; node = node.parent) chain.push(node);
  for (const n of chain.reverse()) acts.push(...n.acts);

  const moves: Move[] = [];
  let cur = s;
  const play = (move: Move) => {
    cur = applyMove(cur, move);
    moves.push(move);
  };
  const homeFor = (from: PileRef, index: number): PileRef => {
    const card = (from.kind === 'waste' ? cur.waste : cur.tableau[from.index])[index];
    const slot = cur.foundations.findIndex((p) => (p.length ? p[0].suit === card.suit : false));
    return { kind: 'foundation', index: slot >= 0 ? slot : cur.foundations.findIndex((p) => p.length === 0) };
  };
  for (const act of acts) {
    if (act.from === 'talon') {
      let guard = 0;
      while (cur.waste.length !== act.at) {
        if (guard++ > 200) return null;
        play({ type: 'draw' });
      }
      const from: PileRef = { kind: 'waste', index: 0 };
      const index = cur.waste.length - 1;
      play({ type: 'move', from, index, to: act.to === 'home' ? homeFor(from, index) : { kind: 'tableau', index: act.to } });
    } else {
      const from: PileRef = { kind: 'tableau', index: act.from };
      play({ type: 'move', from, index: act.start, to: act.to === 'home' ? homeFor(from, act.start) : { kind: 'tableau', index: act.to } });
    }
  }
  if (!cur.won) {
    const rest = autoFinishPlan(cur);
    if (!rest) return null;
    for (const move of rest) play(move);
  }
  return moves;
}
