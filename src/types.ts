import type { LanguageSetting } from './i18n';

/**
 * How the clock behaves during a game.
 * - `turn`: every turn starts with the same countdown (e.g. Rummikub: 1 minute per turn).
 * - `bank`: each player owns a total time budget that only runs during their turns (chess clock).
 */
export type TimerMode = 'turn' | 'bank';

/** What happens when a player's time reaches zero. */
export type TimeUpAction = 'overtime' | 'autoPass';

export interface Game {
  id: string;
  name: string;
  builtIn: boolean;
  mode: TimerMode;
  /** Seconds per turn (turn mode) or total seconds per player (bank mode). */
  seconds: number;
  /** Seconds added to a player's bank after each completed turn (bank mode only). */
  incrementSeconds: number;
  defaultPlayers: number;
  minPlayers: number;
  maxPlayers: number;
  timeUpAction: TimeUpAction;
  note?: string;
}

export interface PlayerSetup {
  name: string;
  color: string;
}

/** Everything needed to start a game session. */
export interface SessionConfig {
  gameId: string;
  gameName: string;
  mode: TimerMode;
  seconds: number;
  incrementSeconds: number;
  timeUpAction: TimeUpAction;
  players: PlayerSetup[];
}

export interface PlayerStats {
  name: string;
  color: string;
  turns: number;
  totalMs: number;
  longestTurnMs: number;
  timeUps: number;
  /** Bank mode only: remaining time at the end of the session. */
  remainingMs: number | null;
}

export interface SessionSummary {
  gameName: string;
  mode: TimerMode;
  rounds: number;
  durationMs: number;
  players: PlayerStats[];
}

export interface Settings {
  language: LanguageSetting;
  sound: boolean;
  vibration: boolean;
  /** Countdown ticks and color warning start this many seconds before time is up. */
  warningSeconds: number;
  /** Ignore taps that come quicker than this after a turn change, to avoid skipping a player. */
  tapGuardMs: number;
}
