/**
 * Tarayıcı depolaması: okuma, doğrulama, sürüm geçişi (migration) ve kaydetme.
 *
 * Uygulama durumu tek bir sürümlü nesne olarak saklanır. Ayarlar, oturum ve
 * ilerleme her zaman BİRLİKTE kaydedilir; böylece ödül ile oturum hiçbir zaman
 * birbirinden kopmaz.
 */
import {
  STATE_VERSION,
  MODES,
  STATUSES,
  DEFAULT_SETTINGS,
  createInitialState,
  createSession,
  durationFor,
  isValidMinutes,
} from './pomodoroReducer.js';
import { createId } from './id.js';

export const STORAGE_KEY = 'pati-molasi:state';
/** Sürümsüz ilk prototipin kullandığı anahtar (geçiş örneği). */
export const LEGACY_STORAGE_KEY = 'pati-molasi';

const MAX_SESSION_MS = 180 * 60 * 1000;

function getStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null; // Gizli mod veya engellenmiş depolama
  }
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const toCount = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);
const isId = (v) => typeof v === 'string' && v.length > 0 && v.length < 100;

/**
 * Eski sürümleri güncel biçime taşır.
 * v0 (sürümsüz prototip): { xp, food, completed, focusMinutes, shortMinutes, longMinutes }
 */
export function migrateState(data) {
  if (!isPlainObject(data)) return null;
  const version = Number.isInteger(data.version) ? data.version : 0;

  if (version === 0) {
    return {
      version: 1,
      settings: {
        focusMinutes: data.focusMinutes,
        shortBreakMinutes: data.shortMinutes,
        longBreakMinutes: data.longMinutes,
      },
      session: null, // Eski oturum güvenilir değil; yenisi hazırlanır.
      progress: {
        xp: data.xp,
        food: data.food,
        completedFocus: data.completed,
        lastRewardedSessionId: null,
      },
    };
  }

  if (version > STATE_VERSION) return null; // Bilinmeyen gelecek sürüm
  return data;
}

function validateSettings(raw) {
  const s = isPlainObject(raw) ? raw : {};
  return {
    focusMinutes: isValidMinutes(s.focusMinutes) ? s.focusMinutes : DEFAULT_SETTINGS.focusMinutes,
    shortBreakMinutes: isValidMinutes(s.shortBreakMinutes)
      ? s.shortBreakMinutes
      : DEFAULT_SETTINGS.shortBreakMinutes,
    longBreakMinutes: isValidMinutes(s.longBreakMinutes)
      ? s.longBreakMinutes
      : DEFAULT_SETTINGS.longBreakMinutes,
  };
}

function validateSession(raw, settings, now) {
  if (!isPlainObject(raw)) return createSession(MODES.FOCUS, settings, createId());

  const mode = Object.values(MODES).includes(raw.mode) ? raw.mode : MODES.FOCUS;
  const id = isId(raw.id) ? raw.id : createId();
  const plannedMs =
    Number.isFinite(raw.plannedMs) && raw.plannedMs > 0 && raw.plannedMs <= MAX_SESSION_MS
      ? raw.plannedMs
      : durationFor(mode, settings);
  const ready = { id, mode, status: STATUSES.READY, plannedMs, endsAt: null, remainingMs: null };

  if (raw.status === STATUSES.RUNNING) {
    if (!Number.isFinite(raw.endsAt)) return ready;
    // Saat geri alınmışsa bitiş zamanı planlanan süreden uzağa kaçamaz.
    const endsAt = Math.min(raw.endsAt, now + plannedMs);
    return { ...ready, status: STATUSES.RUNNING, endsAt };
  }

  if (raw.status === STATUSES.PAUSED) {
    const ok = Number.isFinite(raw.remainingMs) && raw.remainingMs > 0;
    if (!ok) return ready;
    return { ...ready, status: STATUSES.PAUSED, remainingMs: Math.min(raw.remainingMs, plannedMs) };
  }

  return ready;
}

function validateProgress(raw) {
  const p = isPlainObject(raw) ? raw : {};
  return {
    xp: toCount(p.xp),
    food: toCount(p.food), // Asla negatif olamaz
    completedFocus: toCount(p.completedFocus),
    lastRewardedSessionId: isId(p.lastRewardedSessionId) ? p.lastRewardedSessionId : null,
  };
}

/** Her alanı ayrı ayrı doğrular; bozuk alanlar güvenli varsayılanlara döner. */
export function validateState(data, now = Date.now()) {
  if (!isPlainObject(data)) return createInitialState(createId());
  const settings = validateSettings(data.settings);
  return {
    version: STATE_VERSION,
    settings,
    session: validateSession(data.session, settings, now),
    progress: validateProgress(data.progress),
  };
}

export function loadState(storage = getStorage(), now = Date.now()) {
  if (!storage) return createInitialState(createId());
  try {
    const raw = storage.getItem(STORAGE_KEY) ?? storage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return createInitialState(createId());
    const migrated = migrateState(JSON.parse(raw));
    if (!migrated) return createInitialState(createId());
    return validateState(migrated, now);
  } catch {
    return createInitialState(createId()); // Bozuk JSON
  }
}

export function saveState(state, storage = getStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    storage.removeItem(LEGACY_STORAGE_KEY);
    return true;
  } catch {
    return false; // Kota dolu veya depolama kapalı: uygulama çalışmaya devam eder.
  }
}
