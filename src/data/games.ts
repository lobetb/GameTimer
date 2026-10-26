import type { Game } from '../types';

type Preset = Omit<Game, 'builtIn' | 'incrementSeconds' | 'timeUpAction'> &
  Partial<Pick<Game, 'incrementSeconds' | 'timeUpAction'>>;

/**
 * The 20 built-in games. Times are sensible defaults for casual play
 * (official values where the rules define one, e.g. Rummikub's one-minute turn).
 * Every value can be changed by the user from the app.
 */
const PRESETS: Preset[] = [
  { id: 'rummikub', name: 'Rummikub', mode: 'turn', seconds: 60, defaultPlayers: 4, minPlayers: 2, maxPlayers: 4, note: 'Official rule: 1 minute per turn' },
  { id: 'scrabble', name: 'Scrabble', mode: 'turn', seconds: 180, defaultPlayers: 2, minPlayers: 2, maxPlayers: 4 },
  { id: 'chess', name: 'Chess', mode: 'bank', seconds: 600, incrementSeconds: 5, defaultPlayers: 2, minPlayers: 2, maxPlayers: 2, note: 'Chess clock: 10 min + 5 s per move' },
  { id: 'catan', name: 'Catan', mode: 'turn', seconds: 120, defaultPlayers: 4, minPlayers: 3, maxPlayers: 6 },
  { id: 'monopoly', name: 'Monopoly', mode: 'turn', seconds: 60, defaultPlayers: 4, minPlayers: 2, maxPlayers: 8 },
  { id: 'ticket-to-ride', name: 'Ticket to Ride', mode: 'turn', seconds: 60, defaultPlayers: 4, minPlayers: 2, maxPlayers: 5 },
  { id: 'carcassonne', name: 'Carcassonne', mode: 'turn', seconds: 60, defaultPlayers: 4, minPlayers: 2, maxPlayers: 6 },
  { id: 'uno', name: 'Uno', mode: 'turn', seconds: 15, defaultPlayers: 4, minPlayers: 2, maxPlayers: 10, timeUpAction: 'autoPass' },
  { id: 'pandemic', name: 'Pandemic', mode: 'turn', seconds: 180, defaultPlayers: 4, minPlayers: 2, maxPlayers: 4 },
  { id: 'azul', name: 'Azul', mode: 'turn', seconds: 60, defaultPlayers: 4, minPlayers: 2, maxPlayers: 4 },
  { id: 'splendor', name: 'Splendor', mode: 'turn', seconds: 45, defaultPlayers: 4, minPlayers: 2, maxPlayers: 4 },
  { id: 'risk', name: 'Risk', mode: 'turn', seconds: 180, defaultPlayers: 4, minPlayers: 2, maxPlayers: 6 },
  { id: 'cluedo', name: 'Cluedo / Clue', mode: 'turn', seconds: 60, defaultPlayers: 4, minPlayers: 3, maxPlayers: 6 },
  { id: 'checkers', name: 'Checkers / Draughts', mode: 'bank', seconds: 600, defaultPlayers: 2, minPlayers: 2, maxPlayers: 2, note: 'Clock: 10 min per player' },
  { id: 'backgammon', name: 'Backgammon', mode: 'turn', seconds: 30, defaultPlayers: 2, minPlayers: 2, maxPlayers: 2 },
  { id: 'wingspan', name: 'Wingspan', mode: 'turn', seconds: 90, defaultPlayers: 4, minPlayers: 1, maxPlayers: 5 },
  { id: 'dixit', name: 'Dixit', mode: 'turn', seconds: 60, defaultPlayers: 5, minPlayers: 3, maxPlayers: 8 },
  { id: 'terraforming-mars', name: 'Terraforming Mars', mode: 'turn', seconds: 180, defaultPlayers: 4, minPlayers: 1, maxPlayers: 5 },
  { id: 'yahtzee', name: 'Yahtzee', mode: 'turn', seconds: 45, defaultPlayers: 4, minPlayers: 1, maxPlayers: 10 },
  { id: 'trivial-pursuit', name: 'Trivial Pursuit', mode: 'turn', seconds: 60, defaultPlayers: 4, minPlayers: 2, maxPlayers: 6 },
];

export const BUILT_IN_GAMES: Game[] = PRESETS.map((p) => ({
  incrementSeconds: 0,
  timeUpAction: 'overtime',
  ...p,
  builtIn: true,
}));

export const MAX_PLAYERS = 12;
