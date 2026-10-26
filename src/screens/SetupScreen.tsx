import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chip, Divider, Header, IconButton, Row, Section, Segmented, Stepper } from '../components/ui';
import { MAX_PLAYERS } from '../data/games';
import { formatSeconds, timeStep } from '../format';
import { Translate } from '../i18n';
import { useStore } from '../store';
import { colors, PLAYER_COLORS, radius, spacing } from '../theme';
import { Game, PlayerSetup, SessionConfig, TimerMode, TimeUpAction } from '../types';

const TURN_PRESETS = [15, 30, 45, 60, 90, 120, 180, 300];
const BANK_PRESETS = [180, 300, 600, 900, 1800, 3600];

function defaultPlayer(index: number, recent: PlayerSetup[], taken: PlayerSetup[], t: Translate): PlayerSetup {
  const usedColors = new Set(taken.map((p) => p.color));
  const usedNames = new Set(taken.map((p) => p.name.trim().toLowerCase()));
  const color = PLAYER_COLORS.find((c) => !usedColors.has(c)) ?? PLAYER_COLORS[index % PLAYER_COLORS.length];
  const fromRecent = recent.find((p) => !usedNames.has(p.name.trim().toLowerCase()));
  return { name: fromRecent?.name ?? t('playerN', { n: index + 1 }), color };
}

function buildPlayers(count: number, recent: PlayerSetup[], t: Translate, existing: PlayerSetup[] = []): PlayerSetup[] {
  const players = existing.slice(0, count);
  while (players.length < count) players.push(defaultPlayer(players.length, recent, players, t));
  return players;
}

export default function SetupScreen({
  game,
  onBack,
  onStart,
  onEdit,
}: {
  game: Game;
  onBack: () => void;
  onStart: (config: SessionConfig) => void;
  onEdit: () => void;
}) {
  const { lastSetups, recentPlayers, rememberSetup, t } = useStore();
  const insets = useSafeAreaInsets();
  const last = lastSetups[game.id];

  const [mode, setMode] = useState<TimerMode>(last?.mode ?? game.mode);
  const [seconds, setSeconds] = useState(last?.seconds ?? game.seconds);
  const [increment, setIncrement] = useState(last?.incrementSeconds ?? game.incrementSeconds);
  const [timeUpAction, setTimeUpAction] = useState<TimeUpAction>(last?.timeUpAction ?? game.timeUpAction);
  const [players, setPlayers] = useState<PlayerSetup[]>(() => last?.players ?? buildPlayers(game.defaultPlayers, recentPlayers, t));

  const setCount = (count: number) => setPlayers((prev) => buildPlayers(count, recentPlayers, t, prev));

  const updatePlayer = (index: number, patch: Partial<PlayerSetup>) =>
    setPlayers((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));

  const cycleColor = (index: number) => {
    const current = PLAYER_COLORS.indexOf(players[index].color);
    updatePlayer(index, { color: PLAYER_COLORS[(current + 1) % PLAYER_COLORS.length] });
  };

  const move = (index: number, dir: -1 | 1) =>
    setPlayers((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const shuffle = () =>
    setPlayers((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });

  const switchMode = (m: TimerMode) => {
    if (m === mode) return;
    setMode(m);
    // Bring the time into a sensible range for the new mode.
    if (m === 'bank' && seconds < 180) setSeconds(600);
    if (m === 'turn' && seconds > 600) setSeconds(60);
  };

  const start = () => {
    const config: SessionConfig = {
      gameId: game.id,
      gameName: game.name,
      mode,
      seconds,
      incrementSeconds: mode === 'bank' ? increment : 0,
      timeUpAction: mode === 'turn' ? timeUpAction : 'overtime',
      players: players.map((p, i) => ({ ...p, name: p.name.trim() || t('playerN', { n: i + 1 }) })),
    };
    rememberSetup(config);
    onStart(config);
  };

  const presets = mode === 'turn' ? TURN_PRESETS : BANK_PRESETS;

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={game.name} onBack={onBack} right={<IconButton icon="create-outline" onPress={onEdit} label={t('editDefaults')} />} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xl }} keyboardShouldPersistTaps="handled">
        {game.note ? <Text style={styles.note}>{game.note}</Text> : null}

        <Section title={t('timer')}>
          <Segmented
            value={mode}
            onChange={switchMode}
            options={[
              { value: 'turn', label: t('modeTurn') },
              { value: 'bank', label: t('modeBank') },
            ]}
          />
          <Text style={styles.help}>
            {mode === 'turn'
              ? t('helpTurn')
              : t('helpBank')}
          </Text>
          <Row label={mode === 'turn' ? t('timePerTurn') : t('timePerPlayer')}>
            <Stepper value={seconds} onChange={setSeconds} min={5} max={4 * 3600} stepFor={timeStep} format={formatSeconds} />
          </Row>
          <View style={styles.chips}>
            {presets.map((p) => (
              <Chip key={p} label={formatSeconds(p)} active={p === seconds} onPress={() => setSeconds(p)} />
            ))}
          </View>
          <Divider />
          {mode === 'bank' ? (
            <Row label={t('bonusPerMove')} sublabel={t('bonusHelp')}>
              <Stepper value={increment} onChange={setIncrement} min={0} max={120} step={1} stepFor={(v, d) => (v + (d < 0 ? -1 : 0) < 10 ? 1 : 5)} format={(v) => `${v} s`} />
            </Row>
          ) : (
            <View style={{ paddingTop: spacing.md }}>
              <Text style={styles.rowLabel}>{t('whenTimeUp')}</Text>
              <Segmented
                value={timeUpAction}
                onChange={setTimeUpAction}
                options={[
                  { value: 'overtime', label: t('overtime') },
                  { value: 'autoPass', label: t('autoPass') },
                ]}
              />
            </View>
          )}
        </Section>

        <Section
          title={t('playersCount', { n: players.length })}
          right={
            <Pressable onPress={shuffle} hitSlop={8} style={styles.shuffle}>
              <Ionicons name="shuffle" size={18} color={colors.accent} />
              <Text style={styles.shuffleText}>{t('shuffle')}</Text>
            </Pressable>
          }
        >
          <Row
            label={t('numberOfPlayers')}
            sublabel={t('recommended', { range: game.minPlayers === game.maxPlayers ? game.minPlayers : `${game.minPlayers}–${game.maxPlayers}` })}
          >
            <Stepper value={players.length} onChange={setCount} min={1} max={MAX_PLAYERS} />
          </Row>
          {players.map((p, i) => (
            <View key={i}>
              <Divider />
              <View style={styles.playerRow}>
                <Text style={styles.order}>{i + 1}</Text>
                <Pressable onPress={() => cycleColor(i)} accessibilityLabel={t('changeColor')} style={[styles.colorDot, { backgroundColor: p.color }]} />
                <View style={styles.nameWrap}>
                  <TextInput
                    value={p.name}
                    onChangeText={(name) => updatePlayer(i, { name })}
                    placeholder={t('playerN', { n: i + 1 })}
                    placeholderTextColor={colors.textFaint}
                    style={styles.nameInput}
                    maxLength={24}
                    selectTextOnFocus
                  />
                </View>
                <IconButton icon="chevron-up" onPress={() => move(i, -1)} label={t('moveUp')} size={20} style={styles.arrow} color={i === 0 ? colors.border : colors.textDim} />
                <IconButton icon="chevron-down" onPress={() => move(i, 1)} label={t('moveDown')} size={20} style={styles.arrow} color={i === players.length - 1 ? colors.border : colors.textDim} />
              </View>
            </View>
          ))}
        </Section>
        <Text style={styles.help}>{t('setupHelp')}</Text>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button title={t('startGame')} icon="play" onPress={start} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  note: { color: colors.textDim, fontSize: 14, marginBottom: spacing.lg, paddingHorizontal: spacing.xs },
  help: { color: colors.textDim, fontSize: 13, marginBottom: spacing.xs, paddingHorizontal: spacing.xs },
  rowLabel: { color: colors.text, fontSize: 16, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', paddingBottom: spacing.sm },
  playerRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
  arrow: { padding: 4, flexShrink: 0 },
  nameWrap: { flex: 1, minWidth: 0 },
  order: { color: colors.textFaint, width: 24, flexShrink: 0, fontSize: 15, fontWeight: '700' },
  colorDot: { flexShrink: 0, width: 30, height: 30, borderRadius: 15, marginRight: spacing.md, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' },
  nameInput: {
    width: '100%',
    color: colors.text,
    fontSize: 16,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
  },
  shuffle: { flexDirection: 'row', alignItems: 'center' },
  shuffleText: { color: colors.accent, fontWeight: '700', marginLeft: 4, fontSize: 13 },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, backgroundColor: colors.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
