import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BUILT_IN_GAMES } from './data/games';
import { GAME_TRANSLATIONS, Language, resolveLanguage, Translate, translator } from './i18n';
import { Game, PlayerSetup, SessionConfig, Settings } from './types';

const KEYS = {
  customGames: 'gametimer:customGames:v1',
  overrides: 'gametimer:overrides:v1',
  settings: 'gametimer:settings:v1',
  lastSetups: 'gametimer:lastSetups:v1',
  recentPlayers: 'gametimer:recentPlayers:v1',
};

export const DEFAULT_SETTINGS: Settings = {
  language: 'system',
  sound: true,
  vibration: true,
  warningSeconds: 10,
  tapGuardMs: 600,
};

/** The parts of a session the user tuned on the setup screen, remembered per game. */
export type LastSetup = Omit<SessionConfig, 'gameId' | 'gameName'>;

type Overrides = Record<string, Partial<Game>>;

interface Store {
  ready: boolean;
  language: Language;
  t: Translate;
  games: Game[];
  settings: Settings;
  lastSetups: Record<string, LastSetup>;
  recentPlayers: PlayerSetup[];
  saveGame(game: Game): void;
  deleteGame(id: string): void;
  resetGame(id: string): void;
  isModified(id: string): boolean;
  updateSettings(patch: Partial<Settings>): void;
  rememberSetup(config: SessionConfig): void;
}

const StoreContext = createContext<Store | null>(null);

async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function persist(key: string, value: unknown) {
  AsyncStorage.setItem(key, JSON.stringify(value)).catch(() => {});
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [customGames, setCustomGames] = useState<Game[]>([]);
  const [overrides, setOverrides] = useState<Overrides>({});
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [lastSetups, setLastSetups] = useState<Record<string, LastSetup>>({});
  const [recentPlayers, setRecentPlayers] = useState<PlayerSetup[]>([]);

  useEffect(() => {
    (async () => {
      const [c, o, s, l, r] = await Promise.all([
        load<Game[]>(KEYS.customGames, []),
        load<Overrides>(KEYS.overrides, {}),
        load<Partial<Settings>>(KEYS.settings, {}),
        load<Record<string, LastSetup>>(KEYS.lastSetups, {}),
        load<PlayerSetup[]>(KEYS.recentPlayers, []),
      ]);
      setCustomGames(c);
      setOverrides(o);
      setSettings({ ...DEFAULT_SETTINGS, ...s });
      setLastSetups(l);
      setRecentPlayers(r);
      setReady(true);
    })();
  }, []);

  const language = resolveLanguage(settings.language, deviceLanguageCode());
  const t = useMemo(() => translator(language), [language]);

  // Built-in games show their name and note in the current language unless the user renamed them.
  const games = useMemo(() => {
    const builtIns = BUILT_IN_GAMES.map((g) => {
      const tr = GAME_TRANSLATIONS[language][g.id] ?? {};
      return { ...g, name: tr.name ?? g.name, note: tr.note ?? g.note, ...overrides[g.id], id: g.id, builtIn: true };
    });
    return [...builtIns, ...customGames].sort((a, b) => a.name.localeCompare(b.name, language));
  }, [customGames, overrides, language]);

  const saveGame = useCallback((game: Game) => {
    if (game.builtIn) {
      // Only store a name or note the user actually changed, so the defaults keep following the language.
      const original = BUILT_IN_GAMES.find((g) => g.id === game.id);
      const defaults = (['en', 'fr'] as Language[]).map((l) => ({ ...original, ...GAME_TRANSLATIONS[l][game.id] }));
      const override: Partial<Game> = { ...game };
      if (defaults.some((d) => d.name === game.name)) delete override.name;
      if (defaults.some((d) => d.note === game.note)) delete override.note;
      setOverrides((prev) => {
        const next = { ...prev, [game.id]: override };
        persist(KEYS.overrides, next);
        return next;
      });
    } else {
      setCustomGames((prev) => {
        const exists = prev.some((g) => g.id === game.id);
        const next = exists ? prev.map((g) => (g.id === game.id ? game : g)) : [...prev, game];
        persist(KEYS.customGames, next);
        return next;
      });
    }
    // Defaults changed: forget the remembered setup so the new defaults apply.
    setLastSetups((prev) => {
      if (!prev[game.id]) return prev;
      const { [game.id]: _, ...rest } = prev;
      persist(KEYS.lastSetups, rest);
      return rest;
    });
  }, []);

  const deleteGame = useCallback((id: string) => {
    setCustomGames((prev) => {
      const next = prev.filter((g) => g.id !== id);
      persist(KEYS.customGames, next);
      return next;
    });
  }, []);

  const resetGame = useCallback((id: string) => {
    setOverrides((prev) => {
      const { [id]: _, ...rest } = prev;
      persist(KEYS.overrides, rest);
      return rest;
    });
    setLastSetups((prev) => {
      const { [id]: _, ...rest } = prev;
      persist(KEYS.lastSetups, rest);
      return rest;
    });
  }, []);

  const isModified = useCallback((id: string) => !!overrides[id], [overrides]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      persist(KEYS.settings, next);
      return next;
    });
  }, []);

  const rememberSetup = useCallback((config: SessionConfig) => {
    const { gameId, gameName, ...setup } = config;
    setLastSetups((prev) => {
      const next = { ...prev, [gameId]: setup };
      persist(KEYS.lastSetups, next);
      return next;
    });
    setRecentPlayers((prev) => {
      // Keep the most recently used names first, without duplicates.
      const seen = new Set<string>();
      const next = [...config.players, ...prev].filter((p) => {
        const key = p.name.trim().toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      }).slice(0, 24);
      persist(KEYS.recentPlayers, next);
      return next;
    });
  }, []);

  const value = useMemo<Store>(
    () => ({ ready, language, t, games, settings, lastSetups, recentPlayers, saveGame, deleteGame, resetGame, isModified, updateSettings, rememberSetup }),
    [ready, language, t, games, settings, lastSetups, recentPlayers, saveGame, deleteGame, resetGame, isModified, updateSettings, rememberSetup],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}

function deviceLanguageCode(): string | null {
  try {
    return getLocales()[0]?.languageCode ?? null;
  } catch {
    return null;
  }
}

export function newGameId(): string {
  return `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
