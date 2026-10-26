import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Header } from '../components/ui';
import { formatClock, formatElapsed } from '../format';
import { useStore } from '../store';
import { colors, radius, spacing } from '../theme';
import { SessionSummary } from '../types';

export default function SummaryScreen({ summary, onAgain, onDone }: { summary: SessionSummary; onAgain: () => void; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useStore();
  const maxTotal = Math.max(1, ...summary.players.map((p) => p.totalMs));

  return (
    <View style={styles.screen}>
      <Header title={t('summary')} onBack={onDone} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
        <View style={styles.hero}>
          <Text style={styles.heroGame}>{summary.gameName}</Text>
          <View style={styles.heroStats}>
            <Stat label={t('duration')} value={formatElapsed(summary.durationMs)} />
            <Stat label={t('rounds')} value={String(summary.rounds)} />
            <Stat label={t('turns')} value={String(summary.players.reduce((n, p) => n + p.turns, 0))} />
          </View>
        </View>

        {summary.players.map((p, i) => {
          const avg = p.turns ? p.totalMs / p.turns : 0;
          return (
            <View key={i} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={[styles.dot, { backgroundColor: p.color }]} />
                <Text style={styles.name} numberOfLines={1}>
                  {p.name}
                </Text>
                <Text style={styles.total}>{formatElapsed(p.totalMs)}</Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { width: `${(p.totalMs / maxTotal) * 100}%`, backgroundColor: p.color }]} />
              </View>
              <View style={styles.details}>
                <Detail label={t('turns')} value={String(p.turns)} />
                <Detail label={t('average')} value={formatElapsed(avg)} />
                <Detail label={t('longest')} value={formatElapsed(p.longestTurnMs)} />
                {p.remainingMs !== null ? (
                  <Detail label={t('timeLeft')} value={formatClock(p.remainingMs)} alert={p.remainingMs <= 0} />
                ) : (
                  <Detail label={t('timeOuts')} value={String(p.timeUps)} alert={p.timeUps > 0} />
                )}
              </View>
            </View>
          );
        })}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Button title={t('done')} variant="secondary" onPress={onDone} style={{ flex: 1, marginRight: spacing.sm }} />
        <Button title={t('playAgain')} icon="refresh" onPress={onAgain} style={{ flex: 1.4 }} />
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Detail({ label, value, alert }: { label: string; value: string; alert?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, alert && { color: colors.danger }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  hero: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.lg },
  heroGame: { color: colors.text, fontSize: 20, fontWeight: '800', textAlign: 'center', marginBottom: spacing.md },
  heroStats: { flexDirection: 'row' },
  statValue: { color: colors.text, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { color: colors.textDim, fontSize: 12, marginTop: 2, textTransform: 'uppercase', letterSpacing: 0.6 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.md },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 16, height: 16, borderRadius: 8, marginRight: spacing.sm },
  name: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700' },
  total: { color: colors.text, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  barTrack: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, marginVertical: spacing.md, overflow: 'hidden' },
  bar: { height: 6, borderRadius: 3 },
  details: { flexDirection: 'row' },
  detailLabel: { color: colors.textFaint, fontSize: 12 },
  detailValue: { color: colors.text, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'], marginTop: 2 },
  footer: { flexDirection: 'row', paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
});
