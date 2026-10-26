import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { confirmDialog } from '../components/confirm';
import { Button, Divider, Header, Row, Section, Segmented, Stepper } from '../components/ui';
import { BUILT_IN_GAMES, MAX_PLAYERS } from '../data/games';
import { GAME_TRANSLATIONS } from '../i18n';
import { formatSeconds, timeStep } from '../format';
import { newGameId, useStore } from '../store';
import { colors, radius, spacing } from '../theme';
import { Game } from '../types';

const NEW_GAME: Omit<Game, 'id'> = {
  name: '',
  builtIn: false,
  mode: 'turn',
  seconds: 60,
  incrementSeconds: 0,
  defaultPlayers: 4,
  minPlayers: 2,
  maxPlayers: 6,
  timeUpAction: 'overtime',
};

/** Creates a game (when `game` is undefined) or edits the defaults of an existing one. */
export default function EditGameScreen({ game, onDone }: { game?: Game; onDone: (result: { saved?: Game; deleted?: boolean }) => void }) {
  const { games, saveGame, deleteGame, resetGame, isModified, t, language } = useStore();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<Game>(() => game ?? { ...NEW_GAME, id: newGameId() });
  const set = (patch: Partial<Game>) => setDraft((d) => ({ ...d, ...patch }));

  const isNew = !game;
  const trimmed = draft.name.trim();
  const duplicate = games.some((g) => g.id !== draft.id && g.name.trim().toLowerCase() === trimmed.toLowerCase());

  const save = () => {
    if (!trimmed) return Alert.alert(t('nameRequired'), t('nameRequiredMessage'));
    if (duplicate) return Alert.alert(t('nameUsed'), t('nameUsedMessage', { name: trimmed }));
    const saved = { ...draft, name: trimmed, incrementSeconds: draft.mode === 'bank' ? draft.incrementSeconds : 0 };
    saveGame(saved);
    onDone({ saved });
  };

  const remove = () =>
    confirmDialog({
      title: t('deleteGameTitle'),
      message: t('deleteGameMessage', { name: draft.name }),
      confirmText: t('delete'),
      cancelText: t('cancel'),
      onConfirm: () => {
        deleteGame(draft.id);
        onDone({ deleted: true });
      },
    });

  const reset = () => {
    const original = BUILT_IN_GAMES.find((g) => g.id === draft.id);
    if (!original) return;
    resetGame(draft.id);
    setDraft({ ...original, ...GAME_TRANSLATIONS[language][original.id] });
  };

  const setPlayersRange = (patch: Partial<Pick<Game, 'minPlayers' | 'maxPlayers' | 'defaultPlayers'>>) => {
    const next = { ...draft, ...patch };
    next.maxPlayers = Math.max(next.maxPlayers, next.minPlayers);
    next.defaultPlayers = Math.min(Math.max(next.defaultPlayers, next.minPlayers), next.maxPlayers);
    setDraft(next);
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={isNew ? t('newGame') : t('editTitle', { name: game.name })} onBack={() => onDone({})} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
        <Section title={t('name')}>
          <TextInput
            value={draft.name}
            onChangeText={(name) => set({ name })}
            placeholder={t('namePlaceholder')}
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            autoFocus={isNew}
            maxLength={40}
          />
          {duplicate && <Text style={styles.error}>{t('nameExists')}</Text>}
        </Section>

        <Section title={t('defaultTimer')}>
          <Segmented
            value={draft.mode}
            onChange={(mode) => set({ mode, seconds: mode === 'bank' ? Math.max(draft.seconds, 300) : Math.min(draft.seconds, 300) })}
            options={[
              { value: 'turn', label: t('modeTurn') },
              { value: 'bank', label: t('modeBank') },
            ]}
          />
          <Row label={draft.mode === 'turn' ? t('timePerTurn') : t('timePerPlayer')}>
            <Stepper value={draft.seconds} onChange={(seconds) => set({ seconds })} min={5} max={4 * 3600} stepFor={timeStep} format={formatSeconds} />
          </Row>
          <Divider />
          {draft.mode === 'bank' ? (
            <Row label={t('bonusPerMove')}>
              <Stepper value={draft.incrementSeconds} onChange={(incrementSeconds) => set({ incrementSeconds })} min={0} max={120} format={(v) => `${v} s`} />
            </Row>
          ) : (
            <View style={{ paddingTop: spacing.md }}>
              <Text style={styles.label}>{t('whenTimeUp')}</Text>
              <Segmented
                value={draft.timeUpAction}
                onChange={(timeUpAction) => set({ timeUpAction })}
                options={[
                  { value: 'overtime', label: t('overtime') },
                  { value: 'autoPass', label: t('autoPass') },
                ]}
              />
            </View>
          )}
        </Section>

        <Section title={t('players')}>
          <Row label={t('minimum')}>
            <Stepper value={draft.minPlayers} onChange={(minPlayers) => setPlayersRange({ minPlayers })} min={1} max={MAX_PLAYERS} />
          </Row>
          <Divider />
          <Row label={t('maximum')}>
            <Stepper value={draft.maxPlayers} onChange={(maxPlayers) => setPlayersRange({ maxPlayers })} min={draft.minPlayers} max={MAX_PLAYERS} />
          </Row>
          <Divider />
          <Row label={t('default')}>
            <Stepper value={draft.defaultPlayers} onChange={(defaultPlayers) => setPlayersRange({ defaultPlayers })} min={draft.minPlayers} max={draft.maxPlayers} />
          </Row>
        </Section>

        <Section title={t('noteOptional')}>
          <TextInput
            value={draft.note ?? ''}
            onChangeText={(note) => set({ note: note || undefined })}
            placeholder={t('notePlaceholder')}
            placeholderTextColor={colors.textFaint}
            style={styles.input}
            maxLength={120}
          />
        </Section>

        {!isNew && !draft.builtIn && <Button title={t('deleteGame')} variant="danger" icon="trash-outline" onPress={remove} />}
        {!isNew && draft.builtIn && isModified(draft.id) && <Button title={t('restore')} variant="secondary" icon="refresh" onPress={reset} />}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button title={isNew ? t('createGame') : t('save')} icon="checkmark" onPress={save} disabled={!trimmed || duplicate} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  input: {
    color: colors.text,
    fontSize: 16,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    marginVertical: spacing.md,
  },
  label: { color: colors.text, fontSize: 16, fontWeight: '600' },
  error: { color: colors.danger, fontSize: 13, marginBottom: spacing.sm },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
