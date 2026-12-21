import { Shuffle, Trophy } from 'lucide-react';
import type { GameOptions } from '../engine/types.ts';
import type { Win } from '../hooks/useGame.ts';
import { formatTime, variantName } from '../lib/stats.ts';
import { Dialog } from './Dialog.tsx';

interface Props {
  win: Win | null;
  options: GameOptions;
  showTimer: boolean;
  onClose: () => void;
  onNewGame: () => void;
}

export function WinDialog({ win, options, showTimer, onClose, onNewGame }: Props) {
  if (!win) return null;
  const { stats } = win;
  const bestTime = stats.bestTime === win.seconds;
  const bestMoves = stats.fewestMoves === win.moves;
  return (
    <Dialog
      title="You won!"
      open
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Look at the table
          </button>
          <button className="btn btn-primary" onClick={onNewGame}>
            <Shuffle size={18} aria-hidden="true" /> New game
          </button>
        </>
      }
    >
      <div className="win-head">
        <Trophy size={40} aria-hidden="true" />
        <p>{variantName(options)}</p>
      </div>
      <div className="win-grid">
        {showTimer && (
          <div>
            <small>Time</small>
            <b>{formatTime(win.seconds)}</b>
            {bestTime && stats.won > 1 && <em>New best</em>}
          </div>
        )}
        <div>
          <small>Moves</small>
          <b>{win.moves}</b>
          {bestMoves && stats.won > 1 && <em>New best</em>}
        </div>
        <div>
          <small>Won</small>
          <b>
            {stats.won} of {stats.played}
          </b>
        </div>
        <div>
          <small>Streak</small>
          <b>{stats.streak}</b>
          {stats.streak > 1 && stats.streak === stats.bestStreak && <em>Your best</em>}
        </div>
      </div>
    </Dialog>
  );
}
