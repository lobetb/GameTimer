import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header, IconButton } from '../components/ui';
import { formatSeconds } from '../format';
import { useStore } from '../store';
import { colors, radius, spacing } from '../theme';
import { Translate } from '../i18n';
import { Game } from '../types';

function timeLabel(game: Pick<Game, 'mode' | 'seconds' | 'incrementSeconds'>, t: Translate): string {
  if (game.mode === 'turn') return t('perTurn', { time: formatSeconds(game.seconds) });
  const inc = game.incrementSeconds ? ` + ${game.incrementSeconds} s` : '';
  return t('each', { time: formatSeconds(game.seconds) }) + inc;
}

function playersLabel(game: Game, t: Translate): string {
  return game.minPlayers === game.maxPlayers
    ? t('nPlayers', { n: game.minPlayers })
    : t('rangePlayers', { min: game.minPlayers, max: game.maxPlayers });
}

export default function HomeScreen({
  onPlay,
  onEdit,
  onCreate,
  onSettings,
}: {
  onPlay: (game: Game) => void;
  onEdit: (game: Game) => void;
  onCreate: () => void;
  onSettings: () => void;
}) {
  const { games, lastSetups, t } = useStore();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? games.filter((g) => g.name.toLowerCase().includes(q)) : games;
  }, [games, query]);

  return (
    <View style={styles.screen}>
      <Header
        title={t('appTitle')}
        right={
          <>
            <IconButton icon="add-circle-outline" onPress={onCreate} label={t('addGame')} size={26} />
            <IconButton icon="settings-outline" onPress={onSettings} label={t('settings')} />
          </>
        }
      />
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.textFaint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('searchGames')}
          placeholderTextColor={colors.textFaint}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {query ? <IconButton icon="close-circle" onPress={() => setQuery('')} label={t('clearSearch')} size={18} color={colors.textFaint} /> : null}
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(g: Game) => g.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + 96 }}
        renderItem={({ item }: { item: Game }) => {
          const last = lastSetups[item.id];
          const shown = last ? { ...item, ...last } : item;
          return (
            <Pressable
              onPress={() => onPlay(item)}
              onLongPress={() => onEdit(item)}
              style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surfaceAlt }]}
            >
              <View style={[styles.badge, { backgroundColor: item.mode === 'bank' ? '#3A2F5C' : '#1E3557' }]}>
                <Ionicons name={item.mode === 'bank' ? 'stopwatch-outline' : 'hourglass-outline'} size={22} color={colors.text} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={styles.itemTitle} numberOfLines={1}>
                    {item.name}
                  </Text>
                  {!item.builtIn && (
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>{t('custom')}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.itemMeta}>
                  {timeLabel(shown, t)} · {last ? t('nPlayers', { n: last.players.length }) : playersLabel(item, t)}
                </Text>
              </View>
              <IconButton icon="create-outline" onPress={() => onEdit(item)} label={t('editGame', { name: item.name })} color={colors.textDim} size={20} />
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t('noMatch', { query })}</Text>
          </View>
        }
        ListFooterComponent={
          <Pressable onPress={onCreate} style={({ pressed }) => [styles.addRow, pressed && { opacity: 0.6 }]}>
            <Ionicons name="add" size={22} color={colors.accent} />
            <Text style={styles.addText}>{t('addNewGame')}</Text>
          </Pressable>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 46,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, marginLeft: spacing.sm, paddingVertical: 0 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  badge: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  itemTitle: { color: colors.text, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  itemMeta: { color: colors.textDim, fontSize: 14, marginTop: 3 },
  tag: { backgroundColor: colors.surfaceAlt, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginLeft: spacing.sm },
  tagText: { color: colors.textDim, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  empty: { padding: spacing.xl, alignItems: 'center' },
  emptyText: { color: colors.textDim, fontSize: 15 },
  addRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  addText: { color: colors.accent, fontSize: 16, fontWeight: '700', marginLeft: spacing.sm },
});
