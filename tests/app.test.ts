import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatClock, formatSeconds } from '../src/format.ts';
import { createSession, markTimeUp, nextTurn, remaining, setPaused, summarize, undoTurn } from '../src/session.ts';
import type { SessionConfig } from '../src/types.ts';

const players = [
  { name: 'Ana', color: '#f00' },
  { name: 'Ben', color: '#0f0' },
  { name: 'Cleo', color: '#00f' },
];
const turnConfig: SessionConfig = {
  gameId: 'rummikub', gameName: 'Rummikub', mode: 'turn', seconds: 60, incrementSeconds: 0, timeUpAction: 'overtime', players,
};
const bankConfig: SessionConfig = { ...turnConfig, mode: 'bank', seconds: 600, incrementSeconds: 5, players: players.slice(0, 2) };

test('formatClock', () => {
  assert.equal(formatClock(60000), '1:00');
  assert.equal(formatClock(59001), '1:00');
  assert.equal(formatClock(59000), '0:59');
  assert.equal(formatClock(0), '0:00');
  assert.equal(formatClock(-500), '0:00');
  assert.equal(formatClock(-5000), '-0:05');
  assert.equal(formatClock(3725000), '1:02:05');
  assert.equal(formatSeconds(45), '45 s');
  assert.equal(formatSeconds(150), '2 min 30 s');
  assert.equal(formatSeconds(3600), '1 h');
});

test('turn mode: countdown restarts each turn and rounds advance', () => {
  let s = createSession(turnConfig, 0);
  assert.equal(remaining(s, turnConfig, 20000), 40000);
  s = nextTurn(s, turnConfig, 20000);
  assert.equal(s.current, 1);
  assert.equal(remaining(s, turnConfig, 20000), 60000);
  s = nextTurn(s, turnConfig, 30000);
  s = nextTurn(s, turnConfig, 45000);
  assert.equal(s.current, 0);
  assert.equal(s.round, 2);
  assert.deepEqual(s.players.map((p) => p.totalMs), [20000, 10000, 15000]);
  assert.deepEqual(s.players.map((p) => p.turns), [1, 1, 1]);
});

test('overtime goes negative and is counted', () => {
  let s = createSession(turnConfig, 0);
  assert.equal(remaining(s, turnConfig, 65000), -5000);
  s = markTimeUp(s);
  assert.equal(s.timeUpFired, true);
  s = nextTurn(s, turnConfig, 70000);
  assert.equal(s.timeUpFired, false);
  assert.equal(s.players[0].timeUps, 1);
  assert.equal(s.players[0].longestTurnMs, 70000);
});

test('pause freezes the clock and is excluded from duration', () => {
  let s = createSession(turnConfig, 0);
  s = setPaused(s, true, 10000);
  assert.equal(remaining(s, turnConfig, 50000), 50000);
  s = setPaused(s, false, 50000);
  assert.equal(remaining(s, turnConfig, 55000), 45000);
  const summary = summarize(s, turnConfig, 55000);
  assert.equal(summary.durationMs, 15000);
  assert.equal(summary.players[0].totalMs, 15000);
});

test('undo returns to the previous player with their elapsed time', () => {
  let s = createSession(turnConfig, 0);
  s = nextTurn(s, turnConfig, 12000);
  s = undoTurn(s, 13000);
  assert.equal(s.current, 0);
  assert.equal(s.players[0].turns, 0);
  assert.equal(remaining(s, turnConfig, 13000), 48000);
  assert.equal(s.history.length, 0);
  assert.equal(undoTurn(s, 14000), s);
});

test('bank mode: chess clock with increment', () => {
  let s = createSession(bankConfig, 0);
  s = nextTurn(s, bankConfig, 30000);
  assert.equal(s.players[0].remainingMs, 600000 - 30000 + 5000);
  assert.equal(remaining(s, bankConfig, 40000), 590000);
  s = nextTurn(s, bankConfig, 40000);
  assert.equal(s.players[1].remainingMs, 595000);
  assert.equal(s.round, 2);
});

test('bank mode: a player already out of time does not re-trigger the alarm', () => {
  const cfg = { ...bankConfig, seconds: 10, incrementSeconds: 0 };
  let s = createSession(cfg, 0);
  s = markTimeUp(s);
  s = nextTurn(s, cfg, 15000);
  s = nextTurn(s, cfg, 16000);
  assert.equal(s.current, 0);
  assert.equal(s.timeUpFired, true);
});

test('built-in games: 20 games including Rummikub at 1 minute per turn', async () => {
  const { BUILT_IN_GAMES } = await import('../src/data/games.ts');
  assert.equal(BUILT_IN_GAMES.length, 20);
  assert.equal(new Set(BUILT_IN_GAMES.map((g) => g.id)).size, 20);
  const rummikub = BUILT_IN_GAMES.find((g) => g.id === 'rummikub');
  assert.equal(rummikub?.seconds, 60);
  assert.equal(rummikub?.mode, 'turn');
  for (const g of BUILT_IN_GAMES) {
    assert.ok(g.minPlayers <= g.defaultPlayers && g.defaultPlayers <= g.maxPlayers, g.name);
    assert.ok(g.seconds >= 5, g.name);
  }
});

test('translations: French covers every message with the same placeholders', async () => {
  const { MESSAGES, translator, resolveLanguage } = await import('../src/i18n.ts');
  const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(',');
  for (const key of Object.keys(MESSAGES.en) as (keyof typeof MESSAGES.en)[]) {
    assert.ok(MESSAGES.fr[key], `missing fr: ${key}`);
    assert.equal(placeholders(MESSAGES.fr[key]), placeholders(MESSAGES.en[key]), key);
  }
  assert.equal(translator('fr')('playerN', { n: 3 }), 'Joueur 3');
  assert.equal(resolveLanguage('system', 'fr'), 'fr');
  assert.equal(resolveLanguage('system', 'de'), 'en');
  assert.equal(resolveLanguage('en', 'fr'), 'en');
});
