window.CHESS_CONFIG = {
  // Your Netlify site address, e.g. 'https://my-chess.netlify.app'. The apps need it for online rooms.
  api: 'https://chaturaang.netlify.app',
  // Keep true while testing. Clicking your own live ads can get an AdMob account suspended.
  testAds: true,
  // Android: your AdMob units. iOS: still Google's test units. testAds: true shows test ads on both.
  // Full-screen ad shown after every second finished game.
  interstitialAd: {
    android: 'ca-app-pub-1002673148275983/5477963357',
    ios: 'ca-app-pub-3940256099942544/4411468910',
  },
  // One-time purchase. Create a product with this ID in Play Console (and App Store Connect) and set its price there.
  removeAdsProduct: 'remove_ads',
  rewardedAd: {
    android: 'ca-app-pub-1002673148275983/5084220848',
    ios: 'ca-app-pub-3940256099942544/1712485313',
  },
};
