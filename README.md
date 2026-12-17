# Chaturang

Chess by Lutti Studios, packaged for Android and iOS with Capacitor. The game is `www/index.html`.

Play the computer, two players on one device, or a friend online. Three free hints per game against the computer, then one per rewarded ad.

## Downloads
Every push to `main` builds the apps: **Actions** tab, open the latest run, then **Artifacts**.

- `chess-android-apk`: debug APK for testing. A Play Store release needs your own signing key.
- `chess-ios-unsigned-ipa`: unsigned. It must be signed with an Apple developer account before it can be installed.

## Online rooms (Netlify + Neon)
1. In Netlify, import this repository. The settings come from `netlify.toml`.
2. Under Site configuration, Environment variables, add `DATABASE_URL` with your Neon connection string, then redeploy. Never commit it. The table is created on first use.
3. Put the site address in `www/config.js` (`api`) and push, so the apps can find the server.

## Ads (AdMob)
The project uses Google's test IDs. Before release, replace the app IDs in `android/app/src/main/res/values/strings.xml` and `ios/App/App/Info.plist`, the ad units in `www/config.js`, and set `testAds: false`. In AdMob, also set up the consent message.

## Money
- Rewarded ad: one extra hint after the three free ones.
- Full-screen ad: after every second finished game.
- "Remove ads" purchase (product ID `remove_ads`): no full-screen ads and unlimited hints. Create the product in Play Console and set the price there.

## Play Store
Create an upload key once and keep a backup:

    keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000

Add GitHub Actions secrets `KEYSTORE_BASE64` (output of `base64 -w0 upload.jks`), `KEYSTORE_PASSWORD` and `KEY_ALIAS`. The next build adds `chess-play-store-aab`. Never commit the key.

## Develop
Node 24 or newer: `npm ci`, then `npx cap sync`, then `npx cap open android` or `npx cap open ios`.

## Credits
Pieces: "Celtic" by Maurizio Monge (MIT). Font licences are in `www/fonts/`.
