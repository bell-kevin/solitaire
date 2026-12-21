import { useState } from 'react';
import type { Mode } from '../engine/types.ts';
import { MODE_NAMES, MODES } from '../engine/types.ts';
import { Dialog } from './Dialog.tsx';

interface Props {
  open: boolean;
  onClose: () => void;
  mode: Mode;
}

export function RulesDialog({ open, onClose, mode }: Props) {
  if (!open) return null;
  return <RulesBody onClose={onClose} start={mode} />;
}

function RulesBody({ onClose, start }: { onClose: () => void; start: Mode }) {
  const [tab, setTab] = useState<Mode>(start);
  return (
    <Dialog title="How to play" open onClose={onClose} wide>
      <div className="segmented" role="tablist" aria-label="Game">
        {MODES.map((m) => (
          <button key={m} role="tab" aria-selected={tab === m} className={tab === m ? 'on' : ''} onClick={() => setTab(m)}>
            {MODE_NAMES[m]}
          </button>
        ))}
      </div>
      <div className="prose" role="tabpanel">
        {tab === 'klondike' && <Klondike />}
        {tab === 'freecell' && <FreeCell />}
        {tab === 'spider' && <Spider />}
        <Controls />
      </div>
    </Dialog>
  );
}

function Klondike() {
  return (
    <>
      <h3>Goal</h3>
      <p>Move all 52 cards onto the four foundations at the top, one pile per suit, from ace up to king.</p>
      <h3>The layout</h3>
      <ul>
        <li>Seven columns of 1 to 7 cards, with only the top card of each face up.</li>
        <li>The rest of the deck is the stock, at the top left.</li>
      </ul>
      <h3>Moves</h3>
      <ul>
        <li>In the columns, build down in alternating colours: a red 6 on a black 7, a black 5 on that.</li>
        <li>You can move a whole face-up run together, from any card in it down to the bottom.</li>
        <li>When you uncover a face-down card, it turns over.</li>
        <li>Only a king (with anything on it) can go into an empty column.</li>
        <li>Tap the stock to turn over one card, or three with Draw 3. Only the top card of those is in play.</li>
        <li>When the stock runs out, tap its empty space to turn the waste back over and go through it again, as often as you like.</li>
        <li>You can bring a card back down from a foundation onto a column if that helps.</li>
      </ul>
    </>
  );
}

function FreeCell() {
  return (
    <>
      <h3>Goal</h3>
      <p>Move all 52 cards onto the four foundations at the top right, one pile per suit, from ace up to king.</p>
      <h3>The layout</h3>
      <ul>
        <li>Every card is dealt face up into eight columns. Nothing is hidden, so you can plan ahead.</li>
        <li>The four free cells at the top left each hold one card while you work.</li>
        <li>Deal numbers match the classic numbered FreeCell deals, so deal 1 here is deal 1 anywhere.</li>
      </ul>
      <h3>Moves</h3>
      <ul>
        <li>Build down in alternating colours in the columns.</li>
        <li>Any card can go into an empty column or an empty free cell.</li>
        <li>
          You can move a run of several cards at once if there's room to do it one card at a time: with <i>c</i> empty free
          cells and <i>e</i> empty columns, up to (<i>c</i> + 1) × 2<sup>e</sup> cards (half that when moving into an empty
          column).
        </li>
        <li>Cards on the foundations stay there.</li>
      </ul>
    </>
  );
}

function Spider() {
  return (
    <>
      <h3>Goal</h3>
      <p>Build eight runs from king down to ace, each in a single suit. A finished run leaves the table by itself.</p>
      <h3>The layout</h3>
      <ul>
        <li>Two decks (104 cards) in ten columns: 54 dealt with the top card of each face up, 50 in the stock.</li>
        <li>With one suit every card is a spade; with two, spades and hearts; with four, all four suits.</li>
      </ul>
      <h3>Moves</h3>
      <ul>
        <li>Any card can go on a card one rank higher, whatever its suit.</li>
        <li>Only a run in one suit moves together. A mixed run has to be taken apart card by card.</li>
        <li>Any card or run can go into an empty column.</li>
        <li>Tap the stock to deal one more card onto every column. Every column needs at least one card first.</li>
        <li>When you uncover a face-down card, it turns over.</li>
      </ul>
    </>
  );
}

function Controls() {
  return (
    <>
      <h3>Controls</h3>
      <ul>
        <li>
          <b>Drag</b> a card or a run to where you want it.
        </li>
        <li>
          <b>Tap</b> a card to send it to the best place: home to a foundation if it can go, otherwise onto a column. In
          Settings you can change tapping to pick a card up, then tap where it goes.
        </li>
        <li>
          <b>Undo</b> takes back moves one at a time, as far as you like. <b>Hint</b> shows a useful move; press it again for
          another.
        </li>
        <li>
          <b>Finish</b> appears once the rest of the game can play itself.
        </li>
        <li>
          Cards that nothing else can need go home by themselves. Settings can turn this off, or send every card that fits.
        </li>
        <li>
          Keys: <kbd>Z</kbd> or <kbd>Ctrl</kbd>+<kbd>Z</kbd> undo, <kbd>H</kbd> hint, <kbd>Space</kbd> or <kbd>D</kbd> uses the
          stock, <kbd>F</kbd> finish, <kbd>N</kbd> new game. <kbd>Tab</kbd> moves between cards and <kbd>Enter</kbd> taps one.
        </li>
      </ul>
      <h3>Scoring</h3>
      <p>The timer starts with your first move and pauses while the game is in the background. Your wins, best times and fewest moves are kept for each game and setting on this device.</p>
    </>
  );
}
