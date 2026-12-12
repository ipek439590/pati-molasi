/**
 * Pomodoro kuralları — uygulamanın tek doğruluk kaynağı.
 *
 * Bu dosyadaki reducer saf bir fonksiyondur: aynı durum ve aynı eylem her
 * zaman aynı sonucu üretir. Şu anki zaman (`now`) ve yeni oturum kimliği
 * (`nextId`) eylemle birlikte dışarıdan verilir; böylece testlerde saat
 * tamamen kontrol edilebilir.
 */

export const STATE_VERSION = 1;

export const MODES = Object.freeze({
  FOCUS: 'focus',
  SHORT_BREAK: 'shortBreak',
  LONG_BREAK: 'longBreak',
});

export const STATUSES = Object.freeze({
  READY: 'ready',
  RUNNING: 'running',
  PAUSED: 'paused',
});

/** Doğal olarak biten her odak oturumunun ödülü (tek ödül hesabı burada). */
export const FOCUS_REWARD = Object.freeze({ xp: 10, food: 1 });

/** Her 4. tamamlanan odak oturumundan sonra uzun mola gelir. */
export const LONG_BREAK_EVERY = 4;

export const DEFAULT_SETTINGS = Object.freeze({
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
});

export const MIN_MINUTES = 1;
export const MAX_MINUTES = 180;
const MINUTE_MS = 60 * 1000;

export function isBreakMode(mode) {
  return mode === MODES.SHORT_BREAK || mode === MODES.LONG_BREAK;
}

export function isValidMinutes(value) {
  return Number.isInteger(value) && value >= MIN_MINUTES && value <= MAX_MINUTES;
}

export function durationFor(mode, settings) {
  if (mode === MODES.SHORT_BREAK) return settings.shortBreakMinutes * MINUTE_MS;
  if (mode === MODES.LONG_BREAK) return settings.longBreakMinutes * MINUTE_MS;
  return settings.focusMinutes * MINUTE_MS;
}

/** Yeni, henüz başlatılmamış ("hazır") bir oturum hazırlar. */
export function createSession(mode, settings, id) {
  return {
    id,
    mode,
    status: STATUSES.READY,
    plannedMs: durationFor(mode, settings),
    endsAt: null,
    remainingMs: null,
  };
}

export function createInitialState(id) {
  const settings = { ...DEFAULT_SETTINGS };
  return {
    version: STATE_VERSION,
    settings,
    session: createSession(MODES.FOCUS, settings, id),
    progress: {
      xp: 0,
      food: 0,
      completedFocus: 0,
      lastRewardedSessionId: null,
    },
  };
}

/**
 * Kalan süre her zaman durumdan türetilir. Çalışırken bitiş zamanı ile şu anki
 * zaman arasındaki farktır; ekrandaki "tik" yalnızca arayüzü yeniler.
 */
export function getRemainingMs(session, now) {
  if (session.status === STATUSES.RUNNING) {
    return Math.max(0, session.endsAt - now);
  }
  if (session.status === STATUSES.PAUSED) {
    return session.remainingMs;
  }
  return session.plannedMs;
}

/**
 * Süresi dolan oturumu tamamlar. Odak oturumunda; tamamlanan sayısı, ödül ve
 * sıradaki mola TEK bir durum geçişinde hazırlanır. Aynı oturum kimliği iki kez
 * ödüllendirilemez.
 */
function completeSession(state, nextId) {
  const { session, progress, settings } = state;

  if (session.mode === MODES.FOCUS) {
    const alreadyRewarded = progress.lastRewardedSessionId === session.id;
    const completedFocus = alreadyRewarded ? progress.completedFocus : progress.completedFocus + 1;
    const nextMode =
      completedFocus > 0 && completedFocus % LONG_BREAK_EVERY === 0
        ? MODES.LONG_BREAK
        : MODES.SHORT_BREAK;

    return {
      ...state,
      session: createSession(nextMode, settings, nextId),
      progress: alreadyRewarded
        ? progress
        : {
            xp: progress.xp + FOCUS_REWARD.xp,
            food: progress.food + FOCUS_REWARD.food,
            completedFocus,
            lastRewardedSessionId: session.id,
          },
    };
  }

  // Mola bitti: ödül yok, yeni odak oturumu "Başlat" düğmesini bekler.
  return { ...state, session: createSession(MODES.FOCUS, settings, nextId) };
}

function isExpired(session, now) {
  return session.status === STATUSES.RUNNING && now >= session.endsAt;
}

export function pomodoroReducer(state, action) {
  const { session } = state;

  switch (action.type) {
    case 'start': {
      if (session.status !== STATUSES.READY) return state;
      return {
        ...state,
        session: {
          ...session,
          status: STATUSES.RUNNING,
          endsAt: action.now + session.plannedMs,
          remainingMs: null,
        },
      };
    }

    case 'pause': {
      if (session.status !== STATUSES.RUNNING) return state;
      if (isExpired(session, action.now)) return completeSession(state, action.nextId);
      return {
        ...state,
        session: {
          ...session,
          status: STATUSES.PAUSED,
          remainingMs: session.endsAt - action.now,
          endsAt: null,
        },
      };
    }

    case 'resume': {
      if (session.status !== STATUSES.PAUSED) return state;
      return {
        ...state,
        session: {
          ...session,
          status: STATUSES.RUNNING,
          endsAt: action.now + session.remainingMs,
          remainingMs: null,
        },
      };
    }

    case 'reset': {
      if (session.status === STATUSES.READY) return state;
      if (isExpired(session, action.now)) return completeSession(state, action.nextId);
      return {
        ...state,
        session: { ...session, status: STATUSES.READY, endsAt: null, remainingMs: null },
      };
    }

    // Saat tiki, sayfa yüklenmesi veya sekmeye geri dönüş: süresi dolmuşsa
    // oturum bir kez tamamlanır. Sonraki oturum "hazır" beklediği için uzun bir
    // yokluk art arda hayali oturumlar üretemez.
    case 'tick': {
      if (!isExpired(session, action.now)) return state;
      return completeSession(state, action.nextId);
    }

    case 'feed': {
      if (!isBreakMode(session.mode) || state.progress.food < 1) return state;
      return {
        ...state,
        progress: { ...state.progress, food: state.progress.food - 1 },
      };
    }

    case 'updateSettings': {
      const next = action.settings;
      if (
        !isValidMinutes(next.focusMinutes) ||
        !isValidMinutes(next.shortBreakMinutes) ||
        !isValidMinutes(next.longBreakMinutes)
      ) {
        return state;
      }
      const settings = {
        focusMinutes: next.focusMinutes,
        shortBreakMinutes: next.shortBreakMinutes,
        longBreakMinutes: next.longBreakMinutes,
      };
      // Başlamış (çalışan/duraklatılmış) oturuma dokunulmaz. Henüz başlamamış
      // oturum yeni hazırlanmış sayılır ve yeni süreyi alır.
      const nextSession =
        session.status === STATUSES.READY
          ? { ...session, plannedMs: durationFor(session.mode, settings) }
          : session;
      return { ...state, settings, session: nextSession };
    }

    case 'hydrate':
      return action.state;

    default:
      return state;
  }
}
