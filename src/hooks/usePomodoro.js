/**
 * usePomodoro — uygulamayı saate ve tarayıcı depolamasına bağlar.
 *
 * - Durum değişiklikleri yalnızca pomodoroReducer üzerinden olur.
 * - Ekran tiki (250 ms) sadece arayüzü yeniler; kalan süre her zaman bitiş
 *   zamanından hesaplanır.
 * - Sayfa açılınca ve sekmeye dönülünce kayıtlı oturum şimdiki zamanla uzlaştırılır.
 */
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  pomodoroReducer,
  getRemainingMs,
  isBreakMode,
  FOCUS_REWARD,
  MODES,
  STATUSES,
} from '../state/pomodoroReducer.js';
import { loadState, saveState, STORAGE_KEY } from '../state/storage.js';
import { createId } from '../state/id.js';

const TICK_MS = 250;

function boot() {
  const now = Date.now();
  const loaded = loadState(undefined, now);
  // Kapalıyken süresi dolan oturum burada bir kez tamamlanır.
  const reconciled = pomodoroReducer(loaded, { type: 'tick', now, nextId: createId() });
  return { loaded, reconciled, now };
}

export function usePomodoro() {
  const [initial] = useState(boot);
  const [state, dispatch] = useReducer(pomodoroReducer, initial.reconciled);
  const [now, setNow] = useState(initial.now);
  const [prevSession, setPrevSession] = useState(initial.reconciled.session);
  const [lastReward, setLastReward] = useState(null);
  const [lastBreakEnded, setLastBreakEnded] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  // Mola bittiğinde yeni oturumla AYNI commit'te breakEnd bilgisini üret (1-render gecikmesi olmaz).
  if (state.session.id !== prevSession.id) {
    if (isBreakMode(prevSession.mode) && state.session.mode === MODES.FOCUS) {
      setLastBreakEnded({ sessionId: prevSession.id, at: Date.now() });
    }
    setPrevSession(state.session);
  }

  const rewardRef = useRef(initial.loaded.progress.lastRewardedSessionId);
  const sessionRef = useRef(initial.loaded.session);
  const stateRef = useRef(state);
  stateRef.current = state;

  const announce = useCallback((text) => {
    // Aynı metin tekrar okunabilsin diye küçük bir değişiklik eklenir.
    setAnnouncement((prev) => (prev === text ? `${text}\u00A0` : text));
  }, []);

  // Ayarlar, oturum ve ilerleme tek nesne olarak birlikte kaydedilir.
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Ödül tespiti: yeni bir oturum ödüllendirildiyse kutlama olayı üretilir.
  useEffect(() => {
    const id = state.progress.lastRewardedSessionId;
    if (id && id !== rewardRef.current) {
      rewardRef.current = id;
      setLastReward({ sessionId: id, at: Date.now() });
      announce(
        `Odak oturumu tamamlandı. ${FOCUS_REWARD.xp} XP ve ${FOCUS_REWARD.food} mama kazandın. Mola zamanı!`,
      );
    }
  }, [state.progress.lastRewardedSessionId, announce]);

  // Mola bitince ekran okuyucuya duyur.
  useEffect(() => {
    const prev = sessionRef.current;
    const cur = state.session;
    if (prev.id !== cur.id && isBreakMode(prev.mode) && cur.mode === MODES.FOCUS) {
      announce('Mola bitti, çalışmaya devam edelim! Yeni odak oturumu hazır.');
    }
    sessionRef.current = cur;
  }, [state.session, announce]);

  const sync = useCallback(() => {
    const t = Date.now();
    setNow(t);
    dispatch({ type: 'tick', now: t, nextId: createId() });
  }, []);

  useEffect(() => {
    if (state.session.status !== STATUSES.RUNNING) return undefined;
    const iv = setInterval(sync, TICK_MS);
    return () => clearInterval(iv);
  }, [state.session.status, state.session.id, sync]);

  // Arka plandaki sekmeden dönüş veya sayfanın önbellekten geri gelmesi.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    window.addEventListener('pageshow', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
      window.removeEventListener('pageshow', onVisible);
    };
  }, [sync]);

  // Başka bir sekmede yapılan değişiklikleri al.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      dispatch({ type: 'hydrate', state: loadState(undefined, Date.now()) });
      sync();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [sync]);

  const timed = useCallback((type) => {
    const t = Date.now();
    setNow(t);
    dispatch({ type, now: t, nextId: createId() });
  }, []);

  const start = useCallback(() => {
    const { mode } = stateRef.current.session;
    timed('start');
    announce(mode === MODES.FOCUS ? 'Odak oturumu başladı.' : 'Mola başladı.');
  }, [timed, announce]);

  const pause = useCallback(() => {
    timed('pause');
    announce('Zamanlayıcı duraklatıldı.');
  }, [timed, announce]);

  const resume = useCallback(() => {
    timed('resume');
    announce('Zamanlayıcı devam ediyor.');
  }, [timed, announce]);

  const reset = useCallback(() => {
    timed('reset');
    announce('Oturum sıfırlandı.');
  }, [timed, announce]);

  /** Bir mama harcar. Harcandıysa true döner. */
  const feed = useCallback(() => {
    const s = stateRef.current;
    if (!isBreakMode(s.session.mode) || s.progress.food < 1) return false;
    dispatch({ type: 'feed' });
    announce('Pati mamasını yiyor.');
    return true;
  }, [announce]);

  const updateSettings = useCallback(
    (settings) => {
      dispatch({ type: 'updateSettings', settings });
      announce('Ayarlar kaydedildi.');
    },
    [announce],
  );

  return {
    state,
    remainingMs: getRemainingMs(state.session, now),
    lastReward,
    lastBreakEnded,
    announcement,
    actions: { start, pause, resume, reset, feed, updateSettings },
  };
}
