import type { Suit as SuitName } from '../engine/cards.ts';

/**
 * Suit signs drawn as shapes rather than typed as characters, so they look
 * the same on every device and don't grow with the phone's text size.
 */
export function Suit({ suit, className }: { suit: SuitName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {suit === 'diamonds' && <path d="M50 3 L88 50 L50 97 L12 50 Z" />}
      {suit === 'hearts' && (
        <path d="M50 93 C22 68 4 52 4 31 C4 15 16 5 30 5 C40 5 47 11 50 19 C53 11 60 5 70 5 C84 5 96 15 96 31 C96 52 78 68 50 93 Z" />
      )}
      {suit === 'spades' && (
        <path d="M50 3 C32 28 5 42 5 63 C5 77 16 85 28 85 C36 85 42 81 46 75 C45 85 41 91 33 96 L67 96 C59 91 55 85 54 75 C58 81 64 85 72 85 C84 85 95 77 95 63 C95 42 68 28 50 3 Z" />
      )}
      {suit === 'clubs' && (
        <>
          <circle cx="50" cy="27" r="22" />
          <circle cx="26" cy="58" r="22" />
          <circle cx="74" cy="58" r="22" />
          <path d="M44 50 L56 50 C56 74 60 88 68 96 L32 96 C40 88 44 74 44 50 Z" />
        </>
      )}
    </svg>
  );
}
