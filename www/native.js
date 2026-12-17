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
      const consent = await AdMob.requestConsentInfo();
      if (consent.isConsentFormAvailable && consent.status === 'REQUIRED') await AdMob.showConsentForm();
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

  window.ChessNet = { db, base, enabled };
  window.ChessAds = { available: !!AdMob, rewardedAd };
})();
