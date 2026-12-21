/**
 * Cards, decks and shuffling. No browser code lives in src/engine, so the
 * game, the solver and the tests all share one set of rules.
 */

export type Suit = 'clubs' | 'diamonds' | 'hearts' | 'spades';

/** The order the Microsoft FreeCell deal numbers use. */
export const SUITS: readonly Suit[] = ['clubs', 'diamonds', 'hearts', 'spades'];

export interface Card {
  /** Unique within a game, even with the two to eight decks of Spider. */
  readonly id: string;
  readonly suit: Suit;
  /** 1 (ace) to 13 (king). */
  readonly rank: number;
  /** Face up? */
  readonly up: boolean;
}

export const SUIT_SYMBOL: Record<Suit, string> = {
  clubs: '♣',
  diamonds: '♦',
  hearts: '♥',
  spades: '♠',
};

const RANK_LABELS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const RANK_NAMES = [
  '',
  'Ace',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Jack',
  'Queen',
  'King',
];

export const isRed = (suit: Suit): boolean => suit === 'hearts' || suit === 'diamonds';

export const rankLabel = (rank: number): string => RANK_LABELS[rank] ?? '?';

/** "Queen of hearts", for screen readers and hints. */
export const cardName = (card: Pick<Card, 'rank' | 'suit'>): string =>
  `${RANK_NAMES[card.rank]} of ${card.suit}`;

/** Short form such as "Q♥" or "10♣", used in tests and messages. */
export const shortName = (card: Pick<Card, 'rank' | 'suit'>): string =>
  `${rankLabel(card.rank)}${SUIT_SYMBOL[card.suit]}`;

export function makeCard(suit: Suit, rank: number, copy = 0, up = false): Card {
  return { id: `${suit[0]}${rank}${copy ? `.${copy}` : ''}`, suit, rank, up };
}

export const faceUp = (card: Card): Card => (card.up ? card : { ...card, up: true });
export const faceDown = (card: Card): Card => (card.up ? { ...card, up: false } : card);

/** One 52-card deck, ace to king in each suit, face down. */
export function standardDeck(copy = 0, suits: readonly Suit[] = SUITS): Card[] {
  const cards: Card[] = [];
  for (const suit of suits) for (let rank = 1; rank <= 13; rank++) cards.push(makeCard(suit, rank, copy));
  return cards;
}

/** A small, fast, seedable random number generator (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates shuffle into a new array. */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The 52 cards of Microsoft FreeCell deal number `n`, in the order they are
 * dealt (left to right, row by row). Using the same generator as Windows
 * means "deal 1" here is the same deal as anywhere else that numbers deals.
 */
export function microsoftDeal(n: number): Card[] {
  let state = n >>> 0;
  const next = () => {
    state = (state * 214013 + 2531011) & 0x7fffffff;
    return state >> 16;
  };
  // Card i is rank floor(i / 4) + 1 in suit i % 4 (clubs, diamonds, hearts, spades).
  const deck = Array.from({ length: 52 }, (_, i) => i);
  const dealt: Card[] = [];
  for (let left = 52; left > 0; left--) {
    const j = next() % left;
    const card = deck[j];
    deck[j] = deck[left - 1];
    deck.pop();
    dealt.push(makeCard(SUITS[card % 4], Math.floor(card / 4) + 1, 0, true));
  }
  return dealt;
}
