import { load, save } from './storage.ts';
import type { AutoMove } from '../engine/types.ts';

export type ThemeChoice = 'system' | 'light' | 'dark';
export type CardBack = 'blue' | 'red' | 'green' | 'purple';
export type TapMode = 'move' | 'select';

export interface Settings {
  theme: ThemeChoice;
  cardBack: CardBack;
  /** Clubs green and diamonds blue, so all four suits look different. */
  fourColour: boolean;
  /** Tap a card to send it to the best place, or to pick it up and tap where it goes. */
  tapMode: TapMode;
  /** Which cards go to the foundations by themselves. */
  autoMove: AutoMove;
  /** Only deal games the solver has won (Klondike) or that can be won (FreeCell). */
  winnableOnly: boolean;
  /** Swap the stock and foundations to the other side, for left-handed play. */
  mirror: boolean;
  showTimer: boolean;
  /** Animate cards moving and dealing. Off follows the device's reduced-motion setting too. */
  animate: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  cardBack: 'blue',
  fourColour: false,
  tapMode: 'move',
  autoMove: 'safe',
  winnableOnly: true,
  mirror: false,
  showTimer: true,
  animate: true,
};

const KEY = 'solitaire:settings';

export const loadSettings = (): Settings => load(KEY, DEFAULT_SETTINGS);
export const saveSettings = (s: Settings): void => save(KEY, s);
