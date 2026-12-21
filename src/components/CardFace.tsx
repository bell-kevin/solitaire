import { memo } from 'react';
import { rankLabel, SUIT_SYMBOL } from '../engine/cards.ts';
import type { Card } from '../engine/cards.ts';

/**
 * The front of a card. Every card shows its rank and suit large in the top
 * left corner, because in a column that corner is often all you can see.
 * Number cards have one big suit sign in the middle; aces a bigger one; and
 * the jack, queen and king an original framed panel with their letter.
 */
export const CardFace = memo(function CardFace({ card }: { card: Card }) {
  const symbol = SUIT_SYMBOL[card.suit];
  const label = rankLabel(card.rank);
  const court = card.rank > 10;
  return (
    <>
      <span className="idx" aria-hidden="true">
        <b className={label.length > 1 ? 'idx-rank idx-ten' : 'idx-rank'}>{label}</b>
        <i className="idx-suit">{symbol}</i>
      </span>
      {court ? (
        <span className="court" aria-hidden="true">
          <b>{label}</b>
          <i>{symbol}</i>
        </span>
      ) : (
        <span className={card.rank === 1 ? 'pip pip-ace' : 'pip'} aria-hidden="true">
          {symbol}
        </span>
      )}
      <span className="idx idx-bottom" aria-hidden="true">
        <b className="idx-rank">{label}</b>
        <i className="idx-suit">{symbol}</i>
      </span>
    </>
  );
});
