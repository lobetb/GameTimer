import Constants from 'expo-constants';
import React from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Divider, Header, Row, Section, Segmented, Stepper } from '../components/ui';
import { playSound } from '../feedback';
import { LanguageSetting } from '../i18n';
import { useStore } from '../store';
import { colors, spacing } from '../theme';

const KOFI_URL = 'https://ko-fi.com/blobet';

export default function SettingsScreen({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings, t } = useStore();
  const insets = useSafeAreaInsets();
  const toggle = (value: boolean) => ({ trackColor: { true: colors.accent, false: colors.surfaceAlt }, thumbColor: value ? '#fff' : colors.textDim });

  return (
    <View style={styles.screen}>
      <Header title={t('settings')} onBack={onBack} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xl }}>
        <Section title={t('language')}>
          <Segmented<LanguageSetting>
            value={settings.language}
            onChange={(language) => updateSettings({ language })}
            options={[
              { value: 'system', label: t('languageSystem') },
              { value: 'en', label: 'English' },
              { value: 'fr', label: 'Français' },
            ]}
          />
        </Section>
        <Section title={t('alerts')}>
          <Row label={t('sounds')} sublabel={t('soundsHelp')}>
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
          <Row label={t('vibration')}>
            <Switch value={settings.vibration} onValueChange={(vibration) => updateSettings({ vibration })} {...toggle(settings.vibration)} />
          </Row>
          <Divider />
          <Row label={t('warning')} sublabel={t('warningHelp')}>
            <Stepper
              value={settings.warningSeconds}
              onChange={(warningSeconds) => updateSettings({ warningSeconds })}
              min={0}
              max={60}
              format={(v) => (v ? `${v} s` : t('off'))}
            />
          </Row>
        </Section>
        <Section title={t('taps')}>
          <Row label={t('tapGuard')} sublabel={t('tapGuardHelp')}>
            <Stepper
              value={settings.tapGuardMs}
              onChange={(tapGuardMs) => updateSettings({ tapGuardMs })}
              min={0}
              max={3000}
              step={100}
              format={(v) => (v ? `${(v / 1000).toFixed(1)} s` : t('off'))}
            />
          </Row>
        </Section>

        <Text style={styles.about}>
          Game Timer {Constants.expoConfig?.version ?? ''}
          {'\n'}
          {t('about')}
        </Text>

        <View style={styles.support}>
          <Text style={styles.supportMessage}>{t('supportMessage')}</Text>
          <Pressable
            onPress={() => Linking.openURL(KOFI_URL).catch(() => {})}
            accessibilityRole="link"
            accessibilityLabel={t('supportButton')}
            style={({ pressed }) => [styles.kofi, pressed && { opacity: 0.7 }]}
          >
            <Image source={require('../../assets/kofi_logo.png')} style={styles.kofiLogo} resizeMode="contain" />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  about: { color: colors.textFaint, fontSize: 13, textAlign: 'center', lineHeight: 20 },
  // A quiet line and a small wordmark button at the very bottom, as in RecipeBook.
  support: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl },
  supportMessage: { color: colors.textFaint, fontSize: 13, textAlign: 'center' },
  kofi: { backgroundColor: colors.text, borderRadius: 999, paddingVertical: 8, paddingHorizontal: spacing.lg },
  kofiLogo: { width: 66, height: 18 },
});
