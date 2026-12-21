import { useState } from 'react';
import type { AutoMove } from '../engine/types.ts';
import type { CardBack, Settings, TapMode, ThemeChoice } from '../lib/settings.ts';
import { resetStats } from '../lib/stats.ts';
import { Dialog } from './Dialog.tsx';

interface Props {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

const BACKS: { value: CardBack; label: string }[] = [
  { value: 'blue', label: 'Blue' },
  { value: 'red', label: 'Red' },
  { value: 'green', label: 'Green' },
  { value: 'purple', label: 'Purple' },
];

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const id = `set-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className="field">
      <span className="field-label" id={id}>
        {label}
      </span>
      <div className="segmented" role="radiogroup" aria-labelledby={id}>
        {options.map((o) => (
          <button
            key={o.value}
            role="radio"
            aria-checked={value === o.value}
            className={value === o.value ? 'on' : ''}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Switch({ label, note, checked, onChange }: { label: string; note?: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch-row">
      <span>
        <b>{label}</b>
        {note && <small>{note}</small>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export function SettingsDialog({ open, onClose, settings, update }: Props) {
  const [cleared, setCleared] = useState(false);
  return (
    <Dialog title="Settings" open={open} onClose={onClose}>
      <Choice<ThemeChoice>
        label="Theme"
        value={settings.theme}
        options={[
          { value: 'system', label: 'Auto' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
        onChange={(theme) => update({ theme })}
      />
      <div className="field">
        <span className="field-label" id="back-label">
          Card backs
        </span>
        <div className="backs" role="radiogroup" aria-labelledby="back-label">
          {BACKS.map((b) => (
            <button
              key={b.value}
              role="radio"
              aria-checked={settings.cardBack === b.value}
              aria-label={b.label}
              className={`back-swatch back-${b.value}${settings.cardBack === b.value ? ' on' : ''}`}
              onClick={() => update({ cardBack: b.value })}
            />
          ))}
        </div>
      </div>
      <Choice<TapMode>
        label="Tapping a card"
        value={settings.tapMode}
        options={[
          { value: 'move', label: 'Moves it' },
          { value: 'select', label: 'Picks it up' },
        ]}
        onChange={(tapMode) => update({ tapMode })}
      />
      <Choice<AutoMove>
        label="Send cards home by themselves"
        value={settings.autoMove}
        options={[
          { value: 'off', label: 'Off' },
          { value: 'safe', label: 'When safe' },
          { value: 'all', label: 'Always' },
        ]}
        onChange={(autoMove) => update({ autoMove })}
      />
      <Switch
        label="Four-colour suits"
        note="Clubs green and diamonds blue, so every suit looks different."
        checked={settings.fourColour}
        onChange={(fourColour) => update({ fourColour })}
      />
      <Switch
        label="Swap sides"
        note="Moves the stock and foundations to the other side, for left-handed play."
        checked={settings.mirror}
        onChange={(mirror) => update({ mirror })}
      />
      <Switch label="Show the timer" checked={settings.showTimer} onChange={(showTimer) => update({ showTimer })} />
      <Switch
        label="Animations"
        note="Cards slide and deal. Your device's reduce-motion setting also turns them off."
        checked={settings.animate}
        onChange={(animate) => update({ animate })}
      />
      <div className="switch-row">
        <span>
          <b>Statistics</b>
          <small>{cleared ? 'Cleared.' : 'Wins, best times and streaks for every game.'}</small>
        </span>
        <button
          className="btn"
          onClick={() => {
            if (window.confirm('Clear all your wins, best times and streaks?')) {
              resetStats();
              setCleared(true);
            }
          }}
        >
          Clear
        </button>
      </div>
    </Dialog>
  );
}
