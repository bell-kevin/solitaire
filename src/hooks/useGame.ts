import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { pickDeal } from '../engine/deals.ts';
import {
  applyMove,
  autoFinishPlan,
  drawBlockedReason,
  hints,
  isLegal,
  isStuck,
  newGame,
  nextAutoMove,
} from '../engine/rules.ts';
import type { GameOptions, GameState, Move } from '../engine/types.ts';
import { DEFAULT_OPTIONS } from '../engine/types.ts';
import type { Settings } from '../lib/settings.ts';
import { recordStart, recordWin } from '../lib/stats.ts';
import type { VariantStats } from '../lib/stats.ts';
import { loadRaw, save } from '../lib/storage.ts';

interface Saved {
  version: 1;
  game: GameState;
  history: GameState[];
  elapsed: number;
  started: boolean;
}

const KEY = 'solitaire:game';
/** Undo steps kept when the game is saved (all of them are kept while playing). */
const SAVED_HISTORY = 60;

function loadSaved(): Saved | null {
  const saved = loadRaw<Saved>(KEY);
  if (!saved || saved.version !== 1 || !saved.game?.tableau) return null;
  return saved;
}

export interface Win {
  seconds: number;
  moves: number;
  stats: VariantStats;
}

export interface HintView {
  move: Move;
  /** Changes with every press, so the highlight can restart. */
  key: number;
}

/** Runs one game of solitaire in the browser: moves, undo, hints, auto-moves, timer and saving. */
export function useGame(settings: Settings, animate: boolean) {
  const [saved] = useState(loadSaved);
  const [game, setGame] = useState<GameState>(
    () => saved?.game ?? newGame(DEFAULT_OPTIONS, pickDeal(DEFAULT_OPTIONS, true)),
  );
  const [history, setHistory] = useState<GameState[]>(() => saved?.history ?? []);
  const [started, setStarted] = useState(saved?.started ?? false);
  const [elapsed, setElapsed] = useState(saved?.elapsed ?? 0);
  const [dealId, setDealId] = useState(0);
  const [hint, setHint] = useState<HintView | null>(null);
  const [message, setMessage] = useState<{ text: string; key: number } | null>(null);
  const [win, setWin] = useState<Win | null>(null);
  const [finishing, setFinishing] = useState(false);
  const hintIndex = useRef(0);
  // The latest position, for handlers and timers that outlive a render.
  const gameRef = useRef(game);
  useLayoutEffect(() => {
    gameRef.current = game;
  }, [game]);

  const say = useCallback((text: string) => setMessage({ text, key: Date.now() }), []);
  useEffect(() => {
    if (!message) return;
    const id = window.setTimeout(() => setMessage(null), 3200);
    return () => window.clearTimeout(id);
  }, [message]);

  /* ---------- Timer ---------- */
  const running = started && !game.won;
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const tick = () => {
      const now = Date.now();
      if (document.visibilityState === 'visible') setElapsed((e) => e + (now - last) / 1000);
      last = now;
    };
    const id = window.setInterval(tick, 500);
    const onVisibility = () => {
      last = Date.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [running]);

  /* ---------- Saving ---------- */
  const elapsedRef = useRef(elapsed);
  useLayoutEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);
  const persist = useCallback(() => {
    const value: Saved = {
      version: 1,
      game: gameRef.current,
      history: history.slice(-SAVED_HISTORY),
      elapsed: elapsedRef.current,
      started,
    };
    save(KEY, value);
  }, [history, started]);
  useEffect(() => {
    persist();
  }, [game, persist]);
  useEffect(() => {
    const id = window.setInterval(persist, 5000);
    window.addEventListener('pagehide', persist);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pagehide', persist);
    };
  }, [persist]);

  /* ---------- Making moves ---------- */
  const clearHint = useCallback(() => setHint(null), []);

  /** A move the player made: it can be undone, and it starts the clock. */
  const play = useCallback(
    (move: Move): boolean => {
      const g = gameRef.current;
      if (finishing || !isLegal(g, move)) return false;
      const next = applyMove(g, move);
      setHistory((h) => [...h, g]);
      gameRef.current = next;
      setGame(next);
      setHint(null);
      hintIndex.current = 0;
      if (!started) {
        setStarted(true);
        recordStart(g.options);
      }
      return true;
    },
    [finishing, started],
  );

  const draw = useCallback(() => {
    const g = gameRef.current;
    if (play({ type: 'draw' })) return;
    const reason = drawBlockedReason(g);
    if (reason) say(reason);
  }, [play, say]);

  // Cards that are safe (or, by setting, any card) go home by themselves, one
  // at a time so you can see them fly. Undo takes them back with the move that
  // set them free.
  useEffect(() => {
    if (finishing || game.won) return;
    const move = nextAutoMove(game, settings.autoMove);
    if (!move) return;
    const id = window.setTimeout(
      () => {
        if (gameRef.current !== game) return;
        const next = applyMove(game, move);
        gameRef.current = next;
        setGame(next);
      },
      animate ? 160 : 0,
    );
    return () => window.clearTimeout(id);
  }, [game, settings.autoMove, finishing, animate]);

  /* ---------- Winning ---------- */
  const wonRef = useRef(game.won);
  useEffect(() => {
    if (game.won && !wonRef.current) {
      const seconds = Math.round(elapsedRef.current);
      const stats = recordWin(game.options, seconds, game.moves);
      // Give the cards a moment to spill off the table before the dialog covers it.
      const id = window.setTimeout(() => setWin({ seconds, moves: game.moves, stats }), animate ? 1500 : 0);
      wonRef.current = true;
      return () => window.clearTimeout(id);
    }
    wonRef.current = game.won;
  }, [game, animate]);

  /* ---------- Auto-finish ---------- */
  const finishPlan = useMemo(() => (finishing ? null : autoFinishPlan(game)), [game, finishing]);

  const autoFinish = useCallback(() => {
    const start = gameRef.current;
    const plan = autoFinishPlan(start);
    if (!plan) return;
    setHistory((h) => [...h, start]);
    setFinishing(true);
    setHint(null);
    let cur = start;
    let i = 0;
    const step = () => {
      // The player can start or restart a deal while the cards are flying.
      if (gameRef.current !== cur) return;
      if (i >= plan.length) {
        setFinishing(false);
        return;
      }
      cur = applyMove(cur, plan[i++]);
      gameRef.current = cur;
      setGame(cur);
      window.setTimeout(step, animate ? 70 : 0);
    };
    step();
  }, [animate]);

  /* ---------- Undo, hints, new games ---------- */
  const undo = useCallback(() => {
    if (finishing || history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory(history.slice(0, -1));
    gameRef.current = prev;
    setGame(prev);
    setHint(null);
    setWin(null);
  }, [finishing, history]);

  const showHint = useCallback(() => {
    if (finishing) return;
    const list = hints(gameRef.current);
    if (!list.length) {
      say('No moves left. Undo, or start a new game.');
      return;
    }
    const h = list[hintIndex.current % list.length];
    hintIndex.current++;
    setHint({ move: h.move, key: Date.now() });
  }, [finishing, say]);

  const start = useCallback(
    (options: GameOptions, deal?: number) => {
      const number = deal ?? pickDeal(options, settings.winnableOnly, Math.random, gameRef.current.deal);
      const next = newGame(options, number);
      gameRef.current = next;
      setGame(next);
      setHistory([]);
      setStarted(false);
      setElapsed(0);
      setMessage(null);
      setHint(null);
      setWin(null);
      setFinishing(false);
      setDealId((d) => d + 1);
      hintIndex.current = 0;
    },
    [settings.winnableOnly],
  );

  const restart = useCallback(() => {
    const g = gameRef.current;
    start(g.options, g.deal);
  }, [start]);

  const closeWin = useCallback(() => setWin(null), []);

  const stuck = useMemo(() => !finishing && !game.won && isStuck(game), [game, finishing]);

  return {
    game,
    canUndo: history.length > 0 && !finishing,
    elapsed,
    dealId,
    hint,
    clearHint,
    message,
    say,
    win,
    closeWin,
    finishing,
    canFinish: finishPlan !== null && !game.won,
    stuck,
    play,
    draw,
    undo,
    showHint,
    autoFinish,
    start,
    restart,
  };
}

export type GameApi = ReturnType<typeof useGame>;
