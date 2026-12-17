# Chess

Chess by Lutti Studios, packaged for Android and iOS with Capacitor. The game is `www/index.html`.

Play the computer, or two players on one device. Online rooms work only in the web version on Claude, so they are hidden in the apps.

## Downloads
Every push to `main` builds the apps: **Actions** tab, open the latest run, then **Artifacts**.

- `chess-android-apk`: debug APK for testing. A Play Store release needs your own signing key.
- `chess-ios-unsigned-ipa`: unsigned. It must be signed with an Apple developer account before it can be installed.

## Develop
Node 24 or newer: `npm ci`, then `npx cap sync`, then `npx cap open android` or `npx cap open ios`.

## Credits
Pieces: "Celtic" by Maurizio Monge (MIT). Font licences are in `www/fonts/`.
