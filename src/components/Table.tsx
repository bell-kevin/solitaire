import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import { cardName } from '../engine/cards.ts';
import { bestDestination, canDrop, canPickUp, getPile, sameRef } from '../engine/rules.ts';
import type { GameState, Move, PileRef } from '../engine/types.ts';
import type { HintView } from '../hooks/useGame.ts';
import { computeLayout, overlap, pileKey } from '../lib/layout.ts';
import type { CardSpot, Slot } from '../lib/layout.ts';
import type { TapMode } from '../lib/settings.ts';
import { CardFace } from './CardFace.tsx';

interface TableProps {
  game: GameState;
  dealId: number;
  hint: HintView | null;
  clearHint: () => void;
  tapMode: TapMode;
  mirror: boolean;
  animate: boolean;
  disabled: boolean;
  play: (move: Move) => boolean;
  draw: () => void;
  say: (text: string) => void;
}

interface Drag {
  from: PileRef;
  index: number;
  ids: Set<string>;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  active: boolean;
  pointerId: number;
}

type DealPhase = 'gather' | 'spread' | null;

const DEAL_STEP_MS = 16;

/** Where each card sits, so a change can tell which cards just moved. */
function placeMap(game: GameState): Map<string, string> {
  const map = new Map<string, string>();
  const add = (cards: GameState['stock'], key: string) => cards.forEach((c, i) => map.set(c.id, `${key}:${i}`));
  add(game.stock, 's');
  add(game.waste, 'w');
  game.foundations.forEach((p, i) => add(p, `f${i}`));
  game.tableau.forEach((p, i) => add(p, `t${i}`));
  game.cells.forEach((p, i) => add(p, `c${i}`));
  return map;
}

/** A stable pseudo-random number in [0, 1) for a card, for the winning flourish. */
function jitter(id: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

export const Table = memo(function Table({
  game,
  dealId,
  hint,
  clearHint,
  tapMode,
  mirror,
  animate,
  disabled,
  play,
  draw,
  say,
}: TableProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [drag, setDragState] = useState<Drag | null>(null);
  // Pointer events can arrive faster than renders, so handlers read the latest drag from here.
  const dragRef = useRef<Drag | null>(null);
  const setDrag = (d: Drag | null) => {
    dragRef.current = d;
    setDragState(d);
  };
  const [selected, setSelected] = useState<{ from: PileRef; index: number } | null>(null);
  const [shake, setShake] = useState<{ id: string; key: number } | null>(null);

  // ---- How much the browser scales text ----
  // Some phone browsers grow every font by the user's text-size setting while
  // the cards stay the same width. Measuring a 100px probe tells us by how
  // much, so card lettering can be drawn at the size the card needs.
  const probeRef = useRef<HTMLSpanElement>(null);
  const [textScale, setTextScale] = useState(1);
  useLayoutEffect(() => {
    const el = probeRef.current;
    if (!el) return;
    const measure = () => {
      const scale = el.getBoundingClientRect().height / 100;
      if (scale > 0) setTextScale(Math.round(Math.min(3, Math.max(0.5, scale)) * 100) / 100);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const probe = (
    <span className="text-probe" ref={probeRef} aria-hidden="true">
      M
    </span>
  );

  // ---- Size ----
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = useMemo(
    () => (size.w > 0 ? computeLayout(game, size.w, size.h, mirror) : null),
    [game, size, mirror],
  );

  // ---- Which cards just moved (they fly above the rest) ----
  const [track, setTrack] = useState(() => ({ game, where: placeMap(game), moved: new Set<string>() }));
  if (track.game !== game) {
    const where = placeMap(game);
    const moved = new Set<string>();
    where.forEach((place, id) => {
      if (track.where.get(id) !== place) moved.add(id);
    });
    setTrack({ game, where, moved });
  }

  // ---- Dealing animation ----
  const [deal, setDeal] = useState<{ id: number; phase: DealPhase }>({ id: dealId, phase: null });
  if (deal.id !== dealId) setDeal({ id: dealId, phase: animate ? 'gather' : null });
  useEffect(() => {
    if (deal.phase === 'gather') {
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setDeal((d) => ({ ...d, phase: 'spread' })));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }
    if (deal.phase === 'spread') {
      const total = game.tableau.reduce((n, p) => n + p.length, 0) * DEAL_STEP_MS + 400;
      const id = window.setTimeout(() => setDeal((d) => ({ ...d, phase: null })), total);
      return () => window.clearTimeout(id);
    }
  }, [deal.phase, game.tableau]);

  // A selection or a drag belongs to the position it was made in.
  const [selectionGame, setSelectionGame] = useState(game);
  if (selectionGame !== game) {
    setSelectionGame(game);
    if (selected) setSelected(null);
    if (drag) setDragState(null);
  }

  // ---- Hints fade by themselves ----
  useEffect(() => {
    if (!hint) return;
    const id = window.setTimeout(clearHint, 2600);
    return () => window.clearTimeout(id);
  }, [hint, clearHint]);

  if (!layout)
    return (
      <div className="table-wrap" ref={wrapRef}>
        {probe}
      </div>
    );

  const { cardW, cardH } = layout;
  const spotsByPile = new Map<string, CardSpot[]>();
  for (const spot of layout.cards) {
    const key = pileKey(spot.pile);
    const list = spotsByPile.get(key) ?? [];
    list.push(spot);
    spotsByPile.set(key, list);
  }

  // ---- Moving cards ----
  const tryMove = (from: PileRef, index: number, to: PileRef): boolean => {
    const cards = getPile(game, from).slice(index);
    if (!canDrop(game, cards, from, to)) return false;
    return play({ type: 'move', from, index, to });
  };

  const nudge = (id: string) => setShake((s) => ({ id, key: (s?.key ?? 0) + 1 }));

  const tapCard = (spot: CardSpot) => {
    if (disabled) return;
    if (spot.pile.kind === 'stock') {
      draw();
      return;
    }
    const pickable = canPickUp(game, spot.pile, spot.index);
    if (tapMode === 'select') {
      if (selected && !sameRef(selected.from, spot.pile)) {
        if (tryMove(selected.from, selected.index, spot.pile)) return;
      }
      if (pickable && !(selected && sameRef(selected.from, spot.pile) && selected.index === spot.index)) {
        setSelected({ from: spot.pile, index: spot.index });
      } else {
        setSelected(null);
      }
      return;
    }
    if (!pickable) {
      if (spot.card.up) nudge(spot.card.id);
      return;
    }
    const to = bestDestination(game, spot.pile, spot.index);
    if (to) play({ type: 'move', from: spot.pile, index: spot.index, to });
    else {
      nudge(spot.card.id);
      if (game.options.mode === 'freecell' && spot.index < getPile(game, spot.pile).length - 1) {
        say('Not enough free cells or empty columns to move that many cards.');
      }
    }
  };

  const tapSlot = (slot: Slot) => {
    if (disabled) return;
    if (slot.ref.kind === 'stock') {
      draw();
      return;
    }
    if (tapMode === 'select' && selected) {
      if (!tryMove(selected.from, selected.index, slot.ref)) setSelected(null);
    }
  };

  const onPointerDown = (spot: CardSpot, e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    if (spot.pile.kind === 'stock' || !canPickUp(game, spot.pile, spot.index)) return;
    const pile = getPile(game, spot.pile);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      from: spot.pile,
      index: spot.index,
      ids: new Set(pile.slice(spot.index).map((c) => c.id)),
      startX: e.clientX,
      startY: e.clientY,
      dx: 0,
      dy: 0,
      active: false,
      pointerId: e.pointerId,
    });
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.active && Math.hypot(dx, dy) < 6) return;
    if (!drag.active) {
      clearHint();
      setSelected(null);
    }
    setDrag({ ...drag, dx, dy, active: true });
  };

  const onPointerUp = (spot: CardSpot, e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) {
      if (spot.pile.kind === 'stock' || !canPickUp(game, spot.pile, spot.index)) tapCard(spot);
      return;
    }
    const d = drag;
    setDrag(null);
    if (!d.active) {
      tapCard(spot);
      return;
    }
    const lead = layout.cards.find((c) => c.card.id === getPile(game, d.from)[d.index]?.id);
    if (!lead) return;
    const rect = { x: lead.x + d.dx, y: lead.y + d.dy, w: cardW, h: cardH };
    const cards = getPile(game, d.from).slice(d.index);
    let best: PileRef | null = null;
    let bestArea = 0;
    for (const slot of layout.slots) {
      if (sameRef(slot.ref, d.from) || !canDrop(game, cards, d.from, slot.ref)) continue;
      const area = overlap(rect, slot.drop);
      if (area > bestArea) {
        bestArea = area;
        best = slot.ref;
      }
    }
    if (best) play({ type: 'move', from: d.from, index: d.index, to: best });
  };

  const onKeyDown = (spot: CardSpot, e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      tapCard(spot);
    }
  };

  // ---- Hint and selection highlights ----
  const hintSource = new Set<string>();
  let hintDest: string | null = null;
  let hintStock = false;
  if (hint) {
    if (hint.move.type === 'draw') hintStock = true;
    else {
      const { from, index, to } = hint.move;
      getPile(game, from)
        .slice(index)
        .forEach((c) => hintSource.add(c.id));
      const dest = getPile(game, to);
      hintDest = dest.length ? dest[dest.length - 1].id : pileKey(to);
    }
  }
  const selectedIds = new Set<string>();
  if (selected) getPile(game, selected.from).slice(selected.index).forEach((c) => selectedIds.add(c.id));

  // ---- Dealing positions ----
  const stockSlot = layout.slots.find((s) => s.ref.kind === 'stock');
  const gatherAt = stockSlot
    ? { x: stockSlot.rect.x, y: stockSlot.rect.y }
    : { x: (size.w - cardW) / 2, y: -cardH * 1.2 };
  const dealOrder = new Map<string, number>();
  if (deal.phase) {
    const cols = game.tableau.length;
    game.tableau.forEach((pile, i) => pile.forEach((c, j) => dealOrder.set(c.id, j * cols + i)));
  }

  const won = game.won;

  return (
    <div className="table-wrap" ref={wrapRef}>
      {probe}
      <div
        className={`table${drag?.active ? ' dragging' : ''}${won ? ' won' : ''}${cardW >= 84 ? ' big-cards' : ''}`}
        style={{ height: layout.height, '--cw': `${cardW}px`, '--ch': `${cardH}px`, '--tf': 1 / textScale } as CSSProperties}
      >
        {layout.slots.map((slot) => {
          const key = pileKey(slot.ref);
          const empty = getPile(game, slot.ref).length === 0;
          const isStock = slot.ref.kind === 'stock';
          const recycle = isStock && game.options.mode === 'klondike' && empty && game.waste.length > 0;
          const label = isStock
            ? recycle
              ? 'Turn the waste back over'
              : 'Stock'
            : slot.ref.kind === 'foundation'
              ? 'Foundation'
              : slot.ref.kind === 'cell'
                ? 'Free cell'
                : slot.ref.kind === 'waste'
                  ? 'Waste'
                  : `Column ${slot.ref.index + 1}`;
          return (
            <div
              key={key}
              className={[
                'slot',
                `slot-${slot.ref.kind}`,
                hintDest === key || (isStock && hintStock) ? 'hint-dst' : '',
                isStock && empty && !recycle ? 'slot-spent' : '',
              ].join(' ')}
              style={{ transform: `translate(${slot.rect.x}px, ${slot.rect.y}px)`, width: cardW, height: cardH }}
              onClick={() => tapSlot(slot)}
              role={isStock || tapMode === 'select' ? 'button' : undefined}
              aria-label={label}
              tabIndex={isStock ? 0 : undefined}
              onKeyDown={(e) => {
                if (isStock && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  draw();
                }
              }}
            >
              {recycle && <RotateCcw size={Math.round(cardW * 0.42)} aria-hidden="true" />}
              {slot.ref.kind === 'foundation' && empty && game.options.mode !== 'spider' && <span className="slot-mark">A</span>}
              {slot.ref.kind === 'foundation' && game.options.mode === 'spider' && game.foundations.every((p) => !p.length) && (
                <span className="slot-mark slot-mark-small">K–A</span>
              )}
              {slot.ref.kind === 'tableau' && empty && game.options.mode === 'klondike' && <span className="slot-mark">K</span>}
            </div>
          );
        })}

        {layout.cards.map((spot) => {
          const { card } = spot;
          const dragging = drag?.active && drag.ids.has(card.id);
          let x = spot.x;
          let y = spot.y;
          let z = spot.z;
          if (dragging) {
            x += drag!.dx;
            y += drag!.dy;
            z += 3000;
          } else if (track.moved.has(card.id)) z += 1000;
          const order = dealOrder.get(card.id);
          let delay = 0;
          if (deal.phase && order !== undefined) {
            if (deal.phase === 'gather') {
              x = gatherAt.x;
              y = gatherAt.y;
              z = 5;
            } else delay = order * DEAL_STEP_MS;
          }
          const flourish = won && spot.pile.kind === 'foundation';
          const pickable = !disabled && spot.pile.kind !== 'stock' && canPickUp(game, spot.pile, spot.index);
          const classes = [
            'card',
            card.up ? 'face' : 'back',
            card.up ? card.suit : '',
            dragging ? 'is-dragging' : '',
            deal.phase === 'gather' && order !== undefined ? 'no-anim' : '',
            hintSource.has(card.id) ? 'hint-src' : '',
            hintDest === card.id ? 'hint-dst' : '',
            hintStock && spot.pile.kind === 'stock' ? 'hint-dst' : '',
            selectedIds.has(card.id) ? 'selected' : '',
            shake?.id === card.id ? 'shake' : '',
            flourish ? 'flourish' : '',
          ];
          const style = {
            transform: `translate(${x}px, ${y}px)`,
            zIndex: z,
            transitionDelay: delay ? `${delay}ms` : undefined,
            '--fx': `${(jitter(card.id, 1) - 0.5) * 2 * size.w}px`,
            '--fy': `${size.h * (0.5 + jitter(card.id, 2))}px`,
            '--fr': `${(jitter(card.id, 3) - 0.5) * 720}deg`,
            '--fd': `${Math.round(jitter(card.id, 4) * 900)}ms`,
          } as CSSProperties;
          return (
            <div
              key={shake?.id === card.id ? `${card.id}-${shake.key}` : card.id}
              className={classes.filter(Boolean).join(' ')}
              style={style}
              role={card.up || spot.pile.kind === 'stock' ? 'button' : undefined}
              aria-label={card.up ? cardName(card) : spot.pile.kind === 'stock' ? 'Stock' : 'Face-down card'}
              tabIndex={pickable ? 0 : undefined}
              onPointerDown={(e) => onPointerDown(spot, e)}
              onPointerMove={onPointerMove}
              onPointerUp={(e) => onPointerUp(spot, e)}
              onPointerCancel={() => setDrag(null)}
              onKeyDown={(e) => onKeyDown(spot, e)}
            >
              {card.up && <CardFace card={card} />}
            </div>
          );
        })}
      </div>
    </div>
  );
});
