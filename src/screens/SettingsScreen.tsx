import Constants from 'expo-constants';
import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Divider, Header, Row, Section, Stepper } from '../components/ui';
import { playSound } from '../feedback';
import { useStore } from '../store';
import { colors, spacing } from '../theme';

export default function SettingsScreen({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings } = useStore();
  const toggle = (value: boolean) => ({ trackColor: { true: colors.accent, false: colors.surfaceAlt }, thumbColor: value ? '#fff' : colors.textDim });

  return (
    <View style={styles.screen}>
      <Header title="Settings" onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
        <Section title="Alerts">
          <Row label="Sounds" sublabel="Turn change, countdown ticks, time-up alarm">
            <Switch
              value={settings.sound}
              onValueChange={(sound) => {
                updateSettings({ sound });
                if (sound) playSound('turn');
              }}
              {...toggle(settings.sound)}
            />
          </Row>
          <Divider />
          <Row label="Vibration">
            <Switch value={settings.vibration} onValueChange={(vibration) => updateSettings({ vibration })} {...toggle(settings.vibration)} />
          </Row>
          <Divider />
          <Row label="Countdown warning" sublabel="Ticks and flashes during the last seconds">
            <Stepper
              value={settings.warningSeconds}
              onChange={(warningSeconds) => updateSettings({ warningSeconds })}
              min={0}
              max={60}
              format={(v) => (v ? `${v} s` : 'Off')}
            />
          </Row>
        </Section>
        <Section title="Taps">
          <Row label="Double-tap protection" sublabel="Ignore taps right after a turn change">
            <Stepper
              value={settings.tapGuardMs}
              onChange={(tapGuardMs) => updateSettings({ tapGuardMs })}
              min={0}
              max={3000}
              step={100}
              format={(v) => (v ? `${(v / 1000).toFixed(1)} s` : 'Off')}
            />
          </Row>
        </Section>
        <Text style={styles.about}>
          Game Timer {Constants.expoConfig?.version ?? ''}
          {'\n'}Works fully offline. No account, no ads, no tracking.
          {'\n'}The screen stays on while a game is running.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  about: { color: colors.textFaint, fontSize: 13, textAlign: 'center', lineHeight: 20, marginTop: spacing.md },
});
