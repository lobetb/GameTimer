# Game Timer

A turn timer for board games. Put the phone on the table: it shows whose turn it is and their time in large type. When players finish their turn, they tap anywhere on the screen and the clock passes to the next player.

Works fully offline. No account, no ads, no tracking, and no internet permission.

## Install on Android

Download `GameTimer-vX.Y.Z.apk` from the [Releases](../../releases) page, or from the **Android APK** workflow run under the [Actions](../../actions) tab. Open the file on your phone and allow "Install unknown apps" when Android asks.

## Features

- **20 built-in games** with default times, including Rummikub (1 minute per turn, as in the official rules).
- **Two timer modes**
  - *Time per turn*: the countdown restarts at every turn.
  - *Chess clock*: each player has a total time budget, with an optional bonus per move.
- **Configurable time**: use presets or set any value from 5 seconds to 4 hours.
- **Configurable players**: 1 to 12 players, each with a name and a color. You can reorder or shuffle the turn order.
- **Your own games**: add, edit and delete custom games. You can also change the defaults of a built-in game and restore them later.
- **At the table**
  - The whole screen is the button, and the background takes the current player's color.
  - The last seconds tick and flash, and an alarm sounds when time is up. Overtime keeps counting, or the turn passes automatically if you choose that option.
  - Undo goes back to the previous player after a mistaken tap. Pause and resume are available at any time.
  - A rotate button turns the display toward the other side of the table. Two-player games use a split screen that faces each player.
  - Double-tap protection, and the screen stays on during a game.
- **End-of-game statistics**: total time, number of turns, average and longest turn, and time-outs for each player.
- The app remembers each game's last setup and recently used player names.
- **English and French**: the app follows the phone's language by default. You can also choose a language in Settings.
- A Ko-fi link in Settings for anyone who wants to support the app.

### Built-in games

| Game | Default time | Players |
| --- | --- | --- |
| Azul | 1 min per turn | 2–4 |
| Backgammon | 30 s per turn | 2 |
| Catan | 2 min per turn | 3–6 |
| Carcassonne | 1 min per turn | 2–6 |
| Checkers / Draughts | 10 min per player (chess clock) | 2 |
| Chess | 10 min per player + 5 s per move (chess clock) | 2 |
| Cluedo / Clue | 1 min per turn | 3–6 |
| Dixit | 1 min per turn | 3–8 |
| Monopoly | 1 min per turn | 2–8 |
| Pandemic | 3 min per turn | 2–4 |
| Risk | 3 min per turn | 2–6 |
| **Rummikub** | **1 min per turn** | **2–4** |
| Scrabble | 3 min per turn | 2–4 |
| Splendor | 45 s per turn | 2–4 |
| Terraforming Mars | 3 min per turn | 1–5 |
| Ticket to Ride | 1 min per turn | 2–5 |
| Trivial Pursuit | 1 min per turn | 2–6 |
| Uno | 15 s per turn, auto-pass | 2–10 |
| Wingspan | 1 min 30 s per turn | 1–5 |
| Yahtzee | 45 s per turn | 1–10 |

## Development

The app is built with [Expo](https://expo.dev) (React Native and TypeScript).

```bash
npm install
npm start           # dev server (scan the QR code with Expo Go, or press "w" for web)
npm run typecheck
npm test            # clock engine, game data and translation tests
```

Project layout:

```
App.tsx                 navigation between screens
src/data/games.ts       the built-in games and their default times
src/session.ts          the clock engine (pure functions, unit tested)
src/store.tsx           storage on the device (custom games, settings, last setups)
src/i18n.ts             English and French translations
src/screens/            Home, Setup, Timer, Summary, Edit game, Settings
assets/sounds/          turn, tick and time-up sounds
```

## Building the APK

Every push runs `.github/workflows/android-apk.yml`. The workflow typechecks and tests the code, generates the native Android project with `expo prebuild`, and builds a release APK. The APK is attached to the workflow run as an artifact. Pushes to the default branch, `v*` tags and manual runs also publish it as a GitHub Release.

To build it locally, you need the Android SDK and JDK 17:

```bash
npm run build:apk   # output: android/app/build/outputs/apk/release/app-release.apk
```

The APK is signed with the standard React Native debug key. That's fine for installing the app yourself, but publishing it on Google Play would require your own upload key.
