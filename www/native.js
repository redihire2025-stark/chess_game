// Online rooms and rewarded ads.
(() => {
  const cfg = window.CHESS_CONFIG;
  const cap = window.Capacitor;
  const isApp = !!cap?.isNativePlatform?.();
  const base = isApp ? cfg.api.replace(/\/+$/, '') : location.origin;
  const enabled = /^https?:\/\//.test(base);

  async function call(op, code, id, patch) {
    const res = await fetch(base + '/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op, code, id, patch }),
      signal: AbortSignal.timeout(10000),
    });
    const body = await res.json();
    if (!res.ok) throw Object.assign(new Error(body.code), { code: body.code });
    return body;
  }
  const snap = r => ({ exists: r.exists, data: () => r.data });
  const listeners = new Map(); // code -> function

  function db(id) {
    return {
      doc(path) {
        const [, code, sub] = path.split('/');
        if (sub) return { acquire: async () => ({ acquired: (await call('join', code, id)).data?.guest === id }) };
        return {
          get: async () => snap(await call('get', code, id)),
          set: () => call('create', code, id),
          update: async patch => {
            if ('guest' in patch) return; // the server assigns the seat in join
            const r = await call('update', code, id, patch);
            listeners.get(code)?.(r);
          },
          onSnapshot(next, error) {
            let version = 0, stopped = false, failing = false, timer;
            const emit = r => {
              if (stopped || (r.exists && r.version <= version)) return;
              version = r.version;
              next(snap(r));
            };
            const poll = async () => {
              if (!document.hidden) {
                try { emit(await call('get', code, id)); failing = false; }
                catch (e) { if (!failing && !stopped) error?.(e); failing = true; }
              }
              if (!stopped) timer = setTimeout(poll, 2000);
            };
            listeners.set(code, emit);
            poll();
            return () => { stopped = true; clearTimeout(timer); listeners.delete(code); };
          },
        };
      },
    };
  }

  // ---- rewarded ads ----
  const AdMob = isApp ? cap.Plugins.AdMob : null;
  let started;
  function start() {
    return (started ||= (async () => {
      try {
        const consent = await AdMob.requestConsentInfo();
        if (consent.isConsentFormAvailable && consent.status === 'REQUIRED') await AdMob.showConsentForm();
      } catch (e) {
        console.warn('consent', e); // set up the message in AdMob under Privacy & messaging
      }
      await AdMob.initialize();
    })().catch(e => { started = null; throw e; }));
  }
  // Resolves true only if the player watched enough to earn the reward.
  async function rewardedAd() {
    try {
      await start();
      await AdMob.prepareRewardVideoAd({ adId: cfg.rewardedAd[cap.getPlatform()], isTesting: cfg.testAds });
      await AdMob.showRewardVideoAd();
      return true;
    } catch (e) {
      console.warn('rewarded ad', e);
      return false;
    }
  }

  // ---- full-screen ad between games ----
  let loading;
  const loadBreakAd = () => (loading ||= start()
    .then(() => AdMob.prepareInterstitial({ adId: cfg.interstitialAd[cap.getPlatform()], isTesting: cfg.testAds }))
    .then(() => true, () => { loading = null; return false; }));
  // Never holds the player up: skips the ad if it has not loaded within 3 seconds.
  async function breakAd() {
    const loaded = await Promise.race([loadBreakAd(), new Promise(r => setTimeout(r, 3000, false))]);
    if (!loaded) return;
    loading = null;
    try { await AdMob.showInterstitial(); } catch (e) { console.warn('interstitial ad', e); }
  }

  // ---- "Remove ads" purchase ----
  const Store = isApp ? cap.Plugins.NativePurchases : null;
  const product = { productIdentifier: cfg.removeAdsProduct, productType: 'inapp' };
  let removed = false;
  try { removed = localStorage.getItem('chess.noads') === '1'; } catch (e) {}
  function setRemoved(v) {
    removed = v;
    try { localStorage.setItem('chess.noads', v ? '1' : '0'); } catch (e) {}
    window.dispatchEvent(new Event('noads'));
  }
  async function checkOwned() {
    const { purchases } = await Store.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
    const android = cap.getPlatform() === 'android';
    setRemoved(purchases.some(p => p.productIdentifier === cfg.removeAdsProduct &&
      !p.revocationDate && (!android || p.purchaseState === '1')));
    return removed;
  }
  const shop = {
    available: !!Store,
    price: '',
    get removed() { return removed; },
    async buy() { await Store.purchaseProduct({ ...product, quantity: 1 }); return checkOwned(); },
    async restore() { await Store.restorePurchases(); return checkOwned(); },
  };
  if (Store) {
    checkOwned().catch(() => {}); // offline: keep the saved answer
    Store.getProduct(product).then(r => { shop.price = r.product.priceString; window.dispatchEvent(new Event('noads')); }, () => {});
  }

  window.ChessNet = { db, base, enabled };
  window.ChessAds = { available: !!AdMob, rewardedAd, breakAd, loadBreakAd };
  window.ChessShop = shop;
})();
