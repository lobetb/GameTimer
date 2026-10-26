import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { Vibration } from 'react-native';

type SoundName = 'tick' | 'turn' | 'timeup';

const SOURCES: Record<SoundName, number> = {
  tick: require('../assets/sounds/tick.wav'),
  turn: require('../assets/sounds/turn.wav'),
  timeup: require('../assets/sounds/timeup.wav'),
};

let players: Partial<Record<SoundName, AudioPlayer>> = {};
let initialized = false;

function init() {
  if (initialized) return;
  initialized = true;
  setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => {});
  for (const name of Object.keys(SOURCES) as SoundName[]) {
    try {
      players[name] = createAudioPlayer(SOURCES[name]);
    } catch {
      // Audio unavailable: the timer still works silently.
    }
  }
}

export function playSound(name: SoundName) {
  init();
  const player = players[name];
  if (!player) return;
  try {
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // ignore
  }
}

export function vibrate(pattern: 'short' | 'alarm') {
  Vibration.vibrate(pattern === 'short' ? 40 : [0, 400, 150, 400, 150, 600]);
}

export function preloadSounds() {
  init();
}
