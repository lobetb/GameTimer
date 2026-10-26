import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { confirmDialog } from '../components/confirm';
import { IconButton } from '../components/ui';
import { playSound, preloadSounds, vibrate } from '../feedback';
import { formatClock, formatElapsed } from '../format';
import {
  createSession,
  markTimeUp,
  nextTurn,
  playerClock,
  remaining,
  SessionState,
  setPaused,
  summarize,
  timeAvailable,
  undoTurn,
} from '../session';
import { useStore } from '../store';
import { colors, spacing } from '../theme';
import { SessionConfig, SessionSummary } from '../types';

const OVERTIME_COLOR = '#1C0909';
const OVERTIME_TEXT = '#FF5A55';
const TICK_MS = 100;

export default function TimerScreen({ config, onFinish }: { config: SessionConfig; onFinish: (summary: SessionSummary) => void }) {
  useKeepAwake();
  const { settings, t } = useStore();
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<SessionState>(() => createSession(config, Date.now()));
  const [now, setNow] = useState(Date.now());
  const [flipped, setFlipped] = useState(false);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const lastChange = useRef(Date.now());
  const lastWarnSecond = useRef<number | null>(null);

  const split = config.players.length === 2;

  const update = useCallback((fn: (s: SessionState, now: number) => SessionState) => {
    const ts = Date.now();
    const next = fn(sessionRef.current, ts);
    sessionRef.current = next;
    setSession(next);
    setNow(ts);
  }, []);

  const feedback = useCallback(
    (kind: 'turn' | 'tick' | 'timeup') => {
      if (settings.sound) playSound(kind);
      if (settings.vibration && kind !== 'tick') vibrate(kind === 'timeup' ? 'alarm' : 'short');
    },
    [settings.sound, settings.vibration],
  );

  useEffect(() => preloadSounds(), []);

  // Clock loop: re-render, play warning ticks and fire the time-up alert.
  useEffect(() => {
    const id = setInterval(() => {
      const ts = Date.now();
      setNow(ts);
      const s = sessionRef.current;
      if (s.paused) return;
      const left = remaining(s, config, ts);
      if (left > 0) {
        const sec = Math.ceil(left / 1000);
        if (sec <= settings.warningSeconds && sec !== lastWarnSecond.current && timeAvailable(s, config) > settings.warningSeconds * 1000) {
          lastWarnSecond.current = sec;
          feedback('tick');
        }
      } else if (!s.timeUpFired) {
        feedback('timeup');
        update((st) => markTimeUp(st));
        if (config.timeUpAction === 'autoPass') {
          lastChange.current = ts;
          lastWarnSecond.current = null;
          update((st, n) => nextTurn(st, config, n));
        }
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [config, feedback, settings.warningSeconds, update]);

  const pass = useCallback(() => {
    const ts = Date.now();
    if (ts - lastChange.current < settings.tapGuardMs) return;
    lastChange.current = ts;
    lastWarnSecond.current = null;
    if (sessionRef.current.paused) {
      update((s, n) => setPaused(s, false, n));
      return;
    }
    update((s, n) => nextTurn(s, config, n));
    feedback('turn');
  }, [config, feedback, settings.tapGuardMs, update]);

  const undo = () => {
    if (!session.history.length) return;
    lastChange.current = Date.now();
    lastWarnSecond.current = null;
    update((s, n) => undoTurn(s, n));
  };

  const togglePause = () => update((s, n) => setPaused(s, !s.paused, n));

  const confirmEnd = useCallback(() => {
    const wasPaused = sessionRef.current.paused;
    update((s, n) => setPaused(s, true, n));
    confirmDialog({
      title: t('endGameTitle'),
      message: t('endGameMessage'),
      confirmText: t('endGame'),
      cancelText: t('keepPlaying'),
      onConfirm: () => onFinish(summarize(sessionRef.current, config, Date.now())),
      onCancel: () => !wasPaused && update((s, n) => setPaused(s, false, n)),
    });
  }, [config, onFinish, update, t]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      confirmEnd();
      return true;
    });
    return () => sub.remove();
  }, [confirmEnd]);

  const current = session.players[session.current];
  const left = remaining(session, config, now);
  const total = timeAvailable(session, config);
  const overtime = left <= 0;
  const warning = !overtime && left <= settings.warningSeconds * 1000 && total > settings.warningSeconds * 1000;
  const blink = warning && Math.ceil(left / 1000) % 2 === 0;
  const progress = total > 0 ? Math.max(0, Math.min(1, left / total)) : 0;
  const bg = overtime ? OVERTIME_COLOR : current.color;

  const topBar = (
    <View style={[styles.topBar, { paddingTop: insets.top + spacing.xs }]}>
      <IconButton icon="close" onPress={confirmEnd} label={t('endGame')} color="#fff" />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Text style={styles.topTitle} numberOfLines={1}>
          {config.gameName}
        </Text>
        <Text style={styles.topSub}>{t('round', { n: session.round })}</Text>
      </View>
      {!split && <IconButton icon="sync" onPress={() => setFlipped((f) => !f)} label={t('rotate')} color="#fff" />}
      <IconButton icon="arrow-undo" onPress={undo} label={t('undo')} color={session.history.length ? '#fff' : 'rgba(255,255,255,0.3)'} />
      <PauseButton paused={session.paused} onPress={togglePause} label={session.paused ? t('resume') : t('pause')} />
    </View>
  );

  if (split) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.bg }]}>
        <StatusBar hidden />
        {[1, 0].map((index) => {
          const p = session.players[index];
          const active = index === session.current;
          const clock = playerClock(session, config, index, now);
          const out = active ? overtime : config.mode === 'bank' && clock <= 0;
          const halfBg = active ? (overtime ? OVERTIME_COLOR : p.color) : colors.surface;
          return (
            <Pressable
              key={index}
              onPress={active ? pass : undefined}
              style={[styles.half, { backgroundColor: halfBg }, index === 1 && styles.rotated]}
              accessibilityLabel={active ? t('endTurnOf', { name: p.name }) : p.name}
            >
              {active && blink && <View style={styles.blink} />}
              {active && session.paused && <PausedBadge label={t('paused')} />}
              <Text style={[styles.splitName, !active && { color: colors.textDim }]} numberOfLines={1}>
                {p.name}
              </Text>
              <Text
                style={[styles.splitClock, out && { color: OVERTIME_TEXT }, !active && !out && { color: colors.textDim }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {active || config.mode === 'bank' ? formatClock(clock) : formatClock(config.seconds * 1000)}
              </Text>
              <Text style={[styles.hint, !active && { color: colors.textFaint }]}>
                {active
                  ? session.paused
                    ? t('pausedHint')
                    : overtime
                      ? t('timeUpHint')
                      : t('tapWhenDone')
                  : t('played', { time: formatElapsed(p.totalMs) })}
              </Text>
              {active && <View style={[styles.progress, { width: `${progress * 100}%` }]} />}
            </Pressable>
          );
        })}
        <View style={styles.splitBar}>
          <IconButton icon="close" onPress={confirmEnd} label={t('endGame')} style={styles.splitButton} />
          <Text style={styles.splitRound}>{t('round', { n: session.round })}</Text>
          <IconButton
            icon="arrow-undo"
            onPress={undo}
            label={t('undo')}
            color={session.history.length ? colors.text : colors.textFaint}
            style={styles.splitButton}
          />
          <PauseButton paused={session.paused} onPress={togglePause} label={session.paused ? t('resume') : t('pause')} solid />
        </View>
      </View>
    );
  }

  const order = session.players.map((_, i) => (session.current + i) % session.players.length);

  return (
    <View style={[styles.screen, { backgroundColor: bg }]}>
      <StatusBar hidden />
      {blink && <View style={styles.blink} pointerEvents="none" />}
      <View style={[styles.screen, flipped && styles.rotated]}>
        {topBar}
        <Pressable style={styles.main} onPress={pass} accessibilityLabel={t('endTurnOf', { name: current.name })}>
          {session.paused && <PausedBadge label={t('paused')} />}
          <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>
            {current.name}
          </Text>
          <Text style={[styles.clock, overtime && { color: OVERTIME_TEXT }]} numberOfLines={1} adjustsFontSizeToFit>
            {formatClock(left)}
          </Text>
          <Text style={styles.hint}>
            {session.paused ? t('pausedHint') : overtime ? t('timeUpHint') : t('tapAnywhere')}
          </Text>
        </Pressable>
        <View style={styles.progressTrack}>
          <View style={[styles.progress, { width: `${progress * 100}%` }]} />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0 }}
          contentContainerStyle={[styles.queue, { paddingBottom: insets.bottom + spacing.md }]}
        >
          {order.slice(1).map((index, pos) => {
            const p = session.players[index];
            const clock = config.mode === 'bank' ? p.remainingMs ?? 0 : p.totalMs;
            return (
              <View key={index} style={styles.queueItem}>
                <View style={[styles.queueDot, { backgroundColor: p.color }]} />
                <View>
                  <Text style={styles.queueName} numberOfLines={1}>
                    {pos === 0 ? t('next') : ''}
                    {p.name}
                  </Text>
                  <Text style={styles.queueTime}>{config.mode === 'bank' ? t('left', { time: formatClock(clock) }) : t('playedShort', { time: formatElapsed(clock) })}</Text>
                </View>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

/** Labelled pause/resume button: clearly visible on any player color. */
function PauseButton({ paused, onPress, label, solid }: { paused: boolean; onPress: () => void; label: string; solid?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [
        styles.pauseButton,
        solid && styles.pauseButtonSolid,
        paused && styles.pauseButtonActive,
        pressed && { opacity: 0.7 },
      ]}
    >
      <Ionicons name={paused ? 'play' : 'pause'} size={22} color={paused ? '#111' : '#fff'} />
      <Text style={[styles.pauseText, paused && { color: '#111' }]}>{label}</Text>
    </Pressable>
  );
}

function PausedBadge({ label }: { label: string }) {
  return (
    <View style={styles.pausedBadge}>
      <Ionicons name="pause" size={20} color="#111" />
      <Text style={styles.pausedBadgeText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pauseButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 14,
    marginLeft: spacing.xs,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  pauseButtonSolid: { backgroundColor: colors.bg, marginLeft: 0 },
  pauseButtonActive: { backgroundColor: '#fff', borderColor: '#fff' },
  pauseText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  pausedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 14,
    marginBottom: spacing.lg,
  },
  pausedBadgeText: { color: '#111', fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  rotated: { transform: [{ rotate: '180deg' }] },
  blink: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingRight: spacing.md },
  topTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  topSub: { color: 'rgba(255,255,255,0.75)', fontSize: 13 },
  main: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  name: { color: '#fff', fontSize: 40, fontWeight: '800', marginBottom: spacing.sm },
  clock: { color: '#fff', fontSize: 120, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -2 },
  hint: { color: 'rgba(255,255,255,0.85)', fontSize: 16, fontWeight: '600', marginTop: spacing.md },
  progressTrack: { height: 6, backgroundColor: 'rgba(0,0,0,0.25)' },
  progress: { position: 'absolute', left: 0, bottom: 0, height: 6, backgroundColor: 'rgba(255,255,255,0.85)' },
  queue: { paddingHorizontal: spacing.md, paddingTop: spacing.md, backgroundColor: 'rgba(0,0,0,0.25)' },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderRadius: 12,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginRight: spacing.sm,
    maxWidth: 200,
  },
  queueDot: { width: 14, height: 14, borderRadius: 7, marginRight: spacing.sm, borderWidth: 1.5, borderColor: '#fff' },
  queueName: { color: '#fff', fontWeight: '700', fontSize: 14 },
  queueTime: { color: 'rgba(255,255,255,0.75)', fontSize: 12, fontVariant: ['tabular-nums'] },
  half: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, overflow: 'hidden' },
  splitName: { color: '#fff', fontSize: 28, fontWeight: '800' },
  splitClock: { color: '#fff', fontSize: 96, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -2 },
  splitBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    marginTop: -26,
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  splitButton: { backgroundColor: colors.bg, padding: 10 },
  splitRound: {
    color: colors.text,
    fontWeight: '700',
    backgroundColor: colors.bg,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
