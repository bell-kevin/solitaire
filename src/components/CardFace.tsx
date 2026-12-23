import { memo } from 'react';
import { rankLabel } from '../engine/cards.ts';
import type { Card } from '../engine/cards.ts';
import { Suit } from './Suit.tsx';

/**
 * The front of a card. Every card shows its rank and suit large in the top
 * left corner, because in a column that corner is often all you can see.
 * Number cards have one big suit sign in the middle; aces a bigger one; and
 * the jack, queen and king an original framed panel with their letter.
 */
export const CardFace = memo(function CardFace({ card }: { card: Card }) {
  const label = rankLabel(card.rank);
  const court = card.rank > 10;
  const index = (extra = '') => (
    <span className={`idx${extra}`} aria-hidden="true">
      <b className={label.length > 1 ? 'idx-rank idx-ten' : 'idx-rank'}>{label}</b>
      <Suit suit={card.suit} className="idx-suit" />
    </span>
  );
  return (
    <>
      {index()}
      {court ? (
        <span className="court" aria-hidden="true">
          <b>{label}</b>
          <Suit suit={card.suit} className="court-suit" />
        </span>
      ) : (
        <Suit suit={card.suit} className={card.rank === 1 ? 'pip pip-ace' : 'pip'} />
      )}
      {index(' idx-bottom')}
    </>
  );
});
