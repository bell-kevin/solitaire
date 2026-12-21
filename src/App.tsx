import { useCallback, useEffect, useState } from 'react';
import { CircleHelp, Lightbulb, Plus, Settings as SettingsIcon, Sparkles, Undo2 } from 'lucide-react';
import { MODE_NAMES } from './engine/types.ts';
import { useGame } from './hooks/useGame.ts';
import { loadSettings, saveSettings } from './lib/settings.ts';
import type { Settings } from './lib/settings.ts';
import { formatTime } from './lib/stats.ts';
import { NewGameDialog } from './components/NewGameDialog.tsx';
import { RulesDialog } from './components/RulesDialog.tsx';
import { SettingsDialog } from './components/SettingsDialog.tsx';
import { Table } from './components/Table.tsx';
import { WinDialog } from './components/WinDialog.tsx';

type Panel = 'new' | 'rules' | 'settings' | null;

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatches(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return matches;
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);
  const reduceMotion = useMedia('(prefers-reduced-motion: reduce)');
  const systemDark = useMedia('(prefers-color-scheme: dark)');
  const animate = settings.animate && !reduceMotion;
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    root.classList.toggle('four-colour', settings.fourColour);
    root.classList.toggle('no-anim', !animate);
    root.dataset.back = settings.cardBack;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0f2a1d' : '#2c7a4e');
  }, [dark, settings.fourColour, settings.cardBack, animate]);

  const g = useGame(settings, animate);
  const { game } = g;
  const [panel, setPanel] = useState<Panel>(null);

  // Keyboard shortcuts, when no dialog is open.
  useEffect(() => {
    if (panel || g.win) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.altKey) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'z') {
        e.preventDefault();
        g.undo();
        return;
      }
      if (e.ctrlKey || e.metaKey) return;
      if (key === 'z' || key === 'u') g.undo();
      else if (key === 'h') g.showHint();
      else if (key === 'd' || (key === ' ' && target === document.body)) {
        e.preventDefault();
        g.draw();
      } else if (key === 'f' && g.canFinish) g.autoFinish();
      else if (key === 'n') setPanel('new');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, g]);

  // Messages fade after a few seconds.
  const [shownMessage, setShownMessage] = useState<typeof g.message>(null);
  if (g.message && g.message !== shownMessage) setShownMessage(g.message);
  useEffect(() => {
    if (!shownMessage) return;
    const id = window.setTimeout(() => setShownMessage(null), 3200);
    return () => window.clearTimeout(id);
  }, [shownMessage]);

  const o = game.options;
  const variant = o.mode === 'klondike' ? `Draw ${o.draw}` : o.mode === 'spider' ? `${o.suits} suit${o.suits === 1 ? '' : 's'}` : null;

  return (
    <div className="app">
      <header className="topbar">
        <button className="title" onClick={() => setPanel('new')} aria-label={`${MODE_NAMES[o.mode]}. Start a new game`}>
          <span className="title-mark" aria-hidden="true" />
          <span className="title-text">{MODE_NAMES[o.mode]}</span>
          {variant && <span className="chip">{variant}</span>}
        </button>
        <div className="topbar-actions">
          <button className="icon-btn" onClick={() => setPanel('new')} aria-label="New game" title="New game (N)">
            <Plus size={22} />
          </button>
          <button className="icon-btn" onClick={() => setPanel('rules')} aria-label="How to play" title="How to play">
            <CircleHelp size={22} />
          </button>
          <button className="icon-btn" onClick={() => setPanel('settings')} aria-label="Settings" title="Settings">
            <SettingsIcon size={22} />
          </button>
        </div>
      </header>

      <div className="status" aria-live="off">
        <span>
          Deal <b>{game.deal.toLocaleString()}</b>
        </span>
        <span>
          Moves <b>{game.moves}</b>
        </span>
        {settings.showTimer && (
          <span>
            Time <b>{formatTime(g.elapsed)}</b>
          </span>
        )}
        {o.mode === 'spider' && (
          <span>
            Deals left <b>{game.stock.length / 10}</b>
          </span>
        )}
      </div>

      <main className="felt">
        <Table
          game={game}
          dealId={g.dealId}
          hint={g.hint}
          clearHint={g.clearHint}
          tapMode={settings.tapMode}
          mirror={settings.mirror}
          animate={animate}
          disabled={g.finishing}
          play={g.play}
          draw={g.draw}
          say={g.say}
        />
        <div className="toasts" aria-live="polite">
          {shownMessage && (
            <div className="toast" key={shownMessage.key}>
              {shownMessage.text}
            </div>
          )}
          {g.stuck && !shownMessage && (
            <div className="toast toast-stuck">
              <span>No more useful moves.</span>
              <span className="toast-actions">
                <button className="btn btn-small" onClick={g.undo} disabled={!g.canUndo}>
                  Undo
                </button>
                <button className="btn btn-small btn-primary" onClick={() => setPanel('new')}>
                  New game
                </button>
              </span>
            </div>
          )}
        </div>
      </main>

      <nav className="bottombar" aria-label="Game actions">
        <button className="bar-btn" onClick={g.undo} disabled={!g.canUndo} title="Undo (Z)">
          <Undo2 size={22} aria-hidden="true" />
          <span>Undo</span>
        </button>
        <button className="bar-btn" onClick={g.showHint} disabled={game.won || g.finishing} title="Hint (H)">
          <Lightbulb size={22} aria-hidden="true" />
          <span>Hint</span>
        </button>
        {g.canFinish && (
          <button className="bar-btn bar-btn-go" onClick={g.autoFinish} title="Finish (F)">
            <Sparkles size={22} aria-hidden="true" />
            <span>Finish</span>
          </button>
        )}
        <button className="bar-btn" onClick={() => setPanel('new')} title="New game (N)">
          <Plus size={22} aria-hidden="true" />
          <span>New</span>
        </button>
      </nav>

      <NewGameDialog
        open={panel === 'new'}
        onClose={() => setPanel(null)}
        current={o}
        currentDeal={game.deal}
        winnableOnly={settings.winnableOnly}
        setWinnableOnly={(winnableOnly) => update({ winnableOnly })}
        onStart={g.start}
        onRestart={g.restart}
      />
      <RulesDialog open={panel === 'rules'} onClose={() => setPanel(null)} mode={o.mode} />
      <SettingsDialog open={panel === 'settings'} onClose={() => setPanel(null)} settings={settings} update={update} />
      <WinDialog
        win={g.win}
        options={o}
        showTimer={settings.showTimer}
        onClose={g.closeWin}
        onNewGame={() => {
          g.closeWin();
          g.start(o);
        }}
      />
    </div>
  );
}
