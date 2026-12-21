import { useState } from 'react';
import { RotateCcw, Shuffle } from 'lucide-react';
import { MAX_DEAL } from '../engine/rules.ts';
import type { GameOptions, Mode } from '../engine/types.ts';
import { MODE_NAMES, MODES } from '../engine/types.ts';
import { formatTime, statsFor, variantName } from '../lib/stats.ts';
import { Dialog } from './Dialog.tsx';

interface Props {
  open: boolean;
  onClose: () => void;
  current: GameOptions;
  currentDeal: number;
  winnableOnly: boolean;
  setWinnableOnly: (on: boolean) => void;
  onStart: (options: GameOptions, deal?: number) => void;
  onRestart: () => void;
}

const BLURB: Record<Mode, string> = {
  klondike: 'The classic. Build four foundations from ace to king, turning cards from the stock.',
  freecell: 'Every card face up and four free cells to work with. Almost every deal can be won.',
  spider: 'Two decks, ten columns. Build runs from king to ace in one suit to clear them away.',
};

export function NewGameDialog(props: Props) {
  // The dialog is rebuilt each time it opens, so it starts from the game being played.
  if (!props.open) return null;
  return <NewGameBody {...props} />;
}

function NewGameBody({ open, onClose, current, currentDeal, winnableOnly, setWinnableOnly, onStart, onRestart }: Props) {
  const [options, setOptions] = useState<GameOptions>(current);
  const [dealText, setDealText] = useState('');
  const set = (patch: Partial<GameOptions>) => setOptions((o) => ({ ...o, ...patch }));
  const stats = statsFor(options);
  const deal = Number(dealText.replace(/[^0-9]/g, ''));
  const dealValid = dealText.trim() === '' || (Number.isInteger(deal) && deal >= 1 && deal <= MAX_DEAL);

  const start = () => {
    if (!dealValid) return;
    onStart(options, dealText.trim() ? deal : undefined);
    onClose();
  };

  return (
    <Dialog
      title="New game"
      open={open}
      onClose={onClose}
      footer={
        <>
          <button
            className="btn"
            aria-label={`Restart deal ${currentDeal.toLocaleString()}`}
            onClick={() => {
              onRestart();
              onClose();
            }}
          >
            <RotateCcw size={18} aria-hidden="true" />
            <span>Restart deal <span className="restart-deal-id">{currentDeal.toLocaleString()}</span></span>
          </button>
          <button className="btn btn-primary" onClick={start} disabled={!dealValid}>
            <Shuffle size={18} aria-hidden="true" /> Deal
          </button>
        </>
      }
    >
      <div className="field">
        <span className="field-label" id="mode-label">
          Game
        </span>
        <div className="segmented" role="radiogroup" aria-labelledby="mode-label">
          {MODES.map((mode) => (
            <button
              key={mode}
              role="radio"
              aria-checked={options.mode === mode}
              className={options.mode === mode ? 'on' : ''}
              onClick={() => set({ mode })}
            >
              {MODE_NAMES[mode]}
            </button>
          ))}
        </div>
        <p className="muted small blurb">{BLURB[options.mode]}</p>
      </div>

      {options.mode === 'klondike' && (
        <div className="field">
          <span className="field-label" id="draw-label">
            Turn from the stock
          </span>
          <div className="segmented" role="radiogroup" aria-labelledby="draw-label">
            {([1, 3] as const).map((draw) => (
              <button
                key={draw}
                role="radio"
                aria-checked={options.draw === draw}
                className={options.draw === draw ? 'on' : ''}
                onClick={() => set({ draw })}
              >
                {draw === 1 ? 'One card (easier)' : 'Three cards'}
              </button>
            ))}
          </div>
        </div>
      )}

      {options.mode === 'spider' && (
        <div className="field">
          <span className="field-label" id="suits-label">
            Suits
          </span>
          <div className="segmented" role="radiogroup" aria-labelledby="suits-label">
            {([1, 2, 4] as const).map((suits) => (
              <button
                key={suits}
                role="radio"
                aria-checked={options.suits === suits}
                className={options.suits === suits ? 'on' : ''}
                onClick={() => set({ suits })}
              >
                {suits === 1 ? '1 (easy)' : suits === 2 ? '2' : '4 (hard)'}
              </button>
            ))}
          </div>
        </div>
      )}

      <label className="switch-row">
        <span>
          <b>Winnable deals only</b>
          <small>
            {options.mode === 'spider'
              ? 'Not available for Spider yet; its deals are random.'
              : options.mode === 'freecell'
                ? 'Skips the one numbered deal that cannot be won.'
                : 'Deals that a solver has already won, so every game can be beaten.'}
          </small>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={winnableOnly && options.mode !== 'spider'}
          disabled={options.mode === 'spider'}
          onChange={(e) => setWinnableOnly(e.target.checked)}
        />
      </label>

      <div className="field">
        <label className="field-label" htmlFor="deal-number">
          Deal number (optional)
        </label>
        <input
          id="deal-number"
          inputMode="numeric"
          placeholder={`Any number from 1 to ${MAX_DEAL.toLocaleString()}`}
          value={dealText}
          onChange={(e) => setDealText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') start();
          }}
          aria-invalid={!dealValid}
        />
        <small className={dealValid ? 'muted small' : 'warn small'}>
          {dealValid ? 'The same number always gives the same deal, so you can replay one or share it.' : 'Use a whole number from 1 to 999,999.'}
        </small>
      </div>

      <div className="stats-line" aria-label={`Your record for ${variantName(options)}`}>
        <span>
          <b>{stats.won}</b> won of {stats.played}
        </span>
        <span>
          Best time <b>{stats.bestTime === null ? '–' : formatTime(stats.bestTime)}</b>
        </span>
        <span>
          Fewest moves <b>{stats.fewestMoves ?? '–'}</b>
        </span>
      </div>
    </Dialog>
  );
}
