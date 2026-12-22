# SIM-ON-SIM: Ultimate Life Simulator

A life simulator for Android. You are born, make choices, and pass one year at a time. Built with Expo, React Native, TypeScript, Expo Router, Zustand and SQLite.

## Play it on your Android phone

**With only a phone:** open this repository on GitHub, go to **Actions**, then **Android APK**, and open the latest finished run on `main`. Download `ultimate-life-sim-apk`, unzip it, and open the APK. Android will ask you to allow installs from your browser or file manager. The APK is signed with a debug key, so it is for testing and not for the Play Store.

**With a computer:** install [Expo Go](https://expo.dev/go) on the phone, connect both to the same Wi-Fi, then run:

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go. If it says the SDK version is not supported, install the version of Expo Go offered at expo.dev/go.

## Check the code

```bash
npm run check   # type check and tests
```

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/engine` | The rules of the game. No screens, no storage. |
| `src/engine/content` | Events, careers, assets and activities. Add content here. |
| `src/store` | The current life, and saving after each action. |
| `src/db` | SQLite tables, migrations, and loading and saving. |
| `src/app` | Screens. Each file is a route. |
| `src/components`, `src/theme` | Shared interface pieces, colours and type. |

See [GAME_DESIGN.md](GAME_DESIGN.md), [FEATURES.md](FEATURES.md) and [ROADMAP.md](ROADMAP.md).
