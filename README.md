# A Whole Life

A life simulator for Android. You're born into a family, a town and an amount of luck, and you live a year at a time. The people you meet remember what you did.

This branch is the redesign. The first version, Ultimate Life Simulator, is on `foundation`, and both can be on your phone together.

## Put it on your Android phone

1. Open **Actions** in this repository, then **Android APK**, then the newest finished run on `whole-life`.
2. Download `a-whole-life-apk`, unzip it, and tap `a-whole-life.apk`.
3. Android asks if your browser or file manager may install apps. Allow it once.

To get a plain download link, publish a release on GitHub from this branch with a tag like `v0.3.0`. The APK attaches itself after about ten minutes.

The APK is signed with a shared test key (`android/app/test.keystore`), so newer builds install over older ones and keep your saves. Make a private key before you go near the Play Store.

The game needs no internet and no account. There's no Expo in it: the app is one small Android screen that shows the game, which is packed inside.

## Play it in a browser

Download `play/index.html` and open it. That one file is the whole game. Lives save in that browser.

## Work on it

You need Node 22 and Python 3.

```bash
npm install
npm run check   # types, then a few thousand years of test lives (about 40 seconds)
npm run build   # makes play/index.html, and the copy that goes in the app
```

To build the APK yourself you also need Java 17, Gradle 8.9 and the Android SDK: run `npm run build`, then `gradle assembleRelease` in `android/`.

| Folder | What's in it |
| --- | --- |
| `engine/` | The rules. No screens, no storage. The whole world is one JSON object, and the same seed always gives the same life. |
| `ui/menu.ts` | Every page behind Work, Assets, People and Activities, written as data. |
| `ui/phone.ts` | The apps on the in-game phone. |
| `ui/main.ts` | The dashboard, pop-ups, saving and the time machine. |
| `ui/art.ts` | Portraits, places, cars and icons, all drawn in code. |
| `android/` | The app that holds it. |
| `tests/` | Whole lives, lived fast. |

New small events go in `engine/diary.ts`. Each one is a single line: an age range, what happens, and what each choice does.

Everyone in the game is invented. Leaders, players, singers and brands aren't real people or companies.

Fonts: Marcellus and Figtree, both under the SIL Open Font License.
