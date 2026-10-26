import type { PlayerStats, SessionConfig, SessionSummary } from './types';

/**
 * Pure game-clock state. All times are derived from timestamps, so the clock stays exact
 * even if rendering is delayed or the app is briefly in the background.
 */
export interface SessionState {
  players: PlayerStats[];
  current: number;
  round: number;
  /** Timestamp when the running segment of the current turn started. */
  segmentStart: number;
  /** Time already spent in the current turn before the running segment (pauses split turns). */
  elapsedBefore: number;
  paused: boolean;
  /** Whether the time-up alert already fired for the current turn. */
  timeUpFired: boolean;
  startedAt: number;
  /** Total time spent paused, excluded from the game duration. */
  pausedTotal: number;
  pausedAt: number | null;
  history: Omit<SessionState, 'history'>[];
}

const HISTORY_LIMIT = 100;

export function createSession(config: SessionConfig, now: number): SessionState {
  return {
    players: config.players.map((p) => ({
      name: p.name,
      color: p.color,
      turns: 0,
      totalMs: 0,
      longestTurnMs: 0,
      timeUps: 0,
      remainingMs: config.mode === 'bank' ? config.seconds * 1000 : null,
    })),
    current: 0,
    round: 1,
    segmentStart: now,
    elapsedBefore: 0,
    paused: false,
    timeUpFired: false,
    startedAt: now,
    pausedTotal: 0,
    pausedAt: null,
    history: [],
  };
}

export function turnElapsed(s: SessionState, now: number): number {
  return s.elapsedBefore + (s.paused ? 0 : Math.max(0, now - s.segmentStart));
}

/** Time left for the current player (negative in overtime). */
export function remaining(s: SessionState, config: SessionConfig, now: number): number {
  return timeAvailable(s, config) - turnElapsed(s, now);
}

/** Time the current player had available when the turn started. */
export function timeAvailable(s: SessionState, config: SessionConfig): number {
  return config.mode === 'turn' ? config.seconds * 1000 : s.players[s.current].remainingMs ?? 0;
}

/** Remaining time shown for any player (live value for the current one). */
export function playerClock(s: SessionState, config: SessionConfig, index: number, now: number): number {
  if (index === s.current) return remaining(s, config, now);
  return config.mode === 'bank' ? s.players[index].remainingMs ?? 0 : config.seconds * 1000;
}

function snapshot(s: SessionState): Omit<SessionState, 'history'> {
  const { history, ...rest } = s;
  return rest;
}

/** Ends the current turn and hands the clock to the next player. */
export function nextTurn(s: SessionState, config: SessionConfig, now: number): SessionState {
  const elapsed = turnElapsed(s, now);
  const players = s.players.map((p, i) => {
    if (i !== s.current) return p;
    return {
      ...p,
      turns: p.turns + 1,
      totalMs: p.totalMs + elapsed,
      longestTurnMs: Math.max(p.longestTurnMs, elapsed),
      remainingMs: p.remainingMs === null ? null : p.remainingMs - elapsed + config.incrementSeconds * 1000,
    };
  });
  const next = (s.current + 1) % s.players.length;
  const nextPlayer = players[next];
  const pausedTotal = s.paused && s.pausedAt !== null ? s.pausedTotal + (now - s.pausedAt) : s.pausedTotal;
  return {
    ...s,
    players,
    current: next,
    round: next === 0 ? s.round + 1 : s.round,
    segmentStart: now,
    elapsedBefore: 0,
    paused: false,
    pausedAt: null,
    pausedTotal,
    // A chess-clock player who is already out of time should not trigger the alarm again.
    timeUpFired: nextPlayer.remainingMs !== null && nextPlayer.remainingMs <= 0,
    history: [...s.history, snapshot({ ...s, elapsedBefore: elapsed, segmentStart: now })].slice(-HISTORY_LIMIT),
  };
}

/** Returns to the previous player, restoring the clock as it was when they passed. */
export function undoTurn(s: SessionState, now: number): SessionState {
  const prev = s.history[s.history.length - 1];
  if (!prev) return s;
  return {
    ...prev,
    segmentStart: now,
    paused: s.paused,
    pausedAt: s.paused ? now : null,
    pausedTotal: s.pausedTotal,
    startedAt: s.startedAt,
    history: s.history.slice(0, -1),
  };
}

export function setPaused(s: SessionState, paused: boolean, now: number): SessionState {
  if (paused === s.paused) return s;
  if (paused) return { ...s, paused: true, elapsedBefore: turnElapsed(s, now), pausedAt: now };
  return {
    ...s,
    paused: false,
    segmentStart: now,
    pausedTotal: s.pausedTotal + (s.pausedAt !== null ? now - s.pausedAt : 0),
    pausedAt: null,
  };
}

export function markTimeUp(s: SessionState): SessionState {
  return {
    ...s,
    timeUpFired: true,
    players: s.players.map((p, i) => (i === s.current ? { ...p, timeUps: p.timeUps + 1 } : p)),
  };
}

/** Final statistics, counting the turn in progress if any time was spent on it. */
export function summarize(s: SessionState, config: SessionConfig, now: number): SessionSummary {
  const elapsed = turnElapsed(s, now);
  const players = s.players.map((p, i) => {
    if (i !== s.current || elapsed < 1000) return p;
    return {
      ...p,
      turns: p.turns + 1,
      totalMs: p.totalMs + elapsed,
      longestTurnMs: Math.max(p.longestTurnMs, elapsed),
      remainingMs: p.remainingMs === null ? null : p.remainingMs - elapsed,
    };
  });
  const pausedNow = s.paused && s.pausedAt !== null ? now - s.pausedAt : 0;
  return {
    gameName: config.gameName,
    mode: config.mode,
    rounds: s.round,
    durationMs: now - s.startedAt - s.pausedTotal - pausedNow,
    players,
  };
}
