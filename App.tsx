import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import EditGameScreen from './src/screens/EditGameScreen';
import HomeScreen from './src/screens/HomeScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import SetupScreen from './src/screens/SetupScreen';
import SummaryScreen from './src/screens/SummaryScreen';
import TimerScreen from './src/screens/TimerScreen';
import { StoreProvider, useStore } from './src/store';
import { colors } from './src/theme';
import { Game, SessionConfig, SessionSummary } from './src/types';

type Route =
  | { name: 'home' }
  | { name: 'setup'; gameId: string }
  | { name: 'edit'; gameId?: string }
  | { name: 'settings' }
  | { name: 'timer'; config: SessionConfig; key: number }
  | { name: 'summary'; summary: SessionSummary; config: SessionConfig };

function Navigator() {
  const { ready, games } = useStore();
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const route = stack[stack.length - 1];

  const push = (r: Route) => setStack((s) => [...s, r]);
  const pop = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const replace = (r: Route) => setStack((s) => [...s.slice(0, -1), r]);

  // Android back button: the timer screen handles it itself (asks before ending a game).
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (route.name === 'timer') return false;
      if (stack.length > 1) {
        pop();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [route.name, stack.length, pop]);

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const findGame = (id?: string): Game | undefined => games.find((g) => g.id === id);

  switch (route.name) {
    case 'home':
      return (
        <HomeScreen
          onPlay={(g) => push({ name: 'setup', gameId: g.id })}
          onEdit={(g) => push({ name: 'edit', gameId: g.id })}
          onCreate={() => push({ name: 'edit' })}
          onSettings={() => push({ name: 'settings' })}
        />
      );
    case 'setup': {
      const game = findGame(route.gameId);
      if (!game) return <HomeFallback onReady={() => setStack([{ name: 'home' }])} />;
      return (
        <SetupScreen
          key={JSON.stringify(game)}
          game={game}
          onBack={pop}
          onEdit={() => push({ name: 'edit', gameId: game.id })}
          onStart={(config) => push({ name: 'timer', config, key: Date.now() })}
        />
      );
    }
    case 'edit': {
      const game = findGame(route.gameId);
      return (
        <EditGameScreen
          game={game}
          onDone={({ saved, deleted }) => {
            if (deleted) setStack([{ name: 'home' }]);
            else if (saved && !route.gameId) replace({ name: 'setup', gameId: saved.id }); // new game: go straight to its setup
            else pop();
          }}
        />
      );
    }
    case 'settings':
      return <SettingsScreen onBack={pop} />;
    case 'timer':
      return (
        <TimerScreen
          key={route.key}
          config={route.config}
          onFinish={(summary) => replace({ name: 'summary', summary, config: route.config })}
        />
      );
    case 'summary':
      return (
        <SummaryScreen
          summary={route.summary}
          onAgain={() => replace({ name: 'timer', config: route.config, key: Date.now() })}
          onDone={pop}
        />
      );
  }
}

function HomeFallback({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <StatusBar style="light" />
          <Navigator />
        </View>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
