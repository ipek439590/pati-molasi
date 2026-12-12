import { describe, it, expect } from 'vitest';
import { loadState, saveState, validateState, STORAGE_KEY, LEGACY_STORAGE_KEY } from './storage.js';
import { createInitialState, pomodoroReducer } from './pomodoroReducer.js';

const MIN = 60 * 1000;

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = String(v);
    },
    removeItem: (k) => {
      delete data[k];
    },
    data,
  };
}

describe('storage', () => {
  it('boş depolamada varsayılan durumu döndürür', () => {
    const s = loadState(memoryStorage());
    expect(s.version).toBe(1);
    expect(s.progress).toEqual({ xp: 0, food: 0, completedFocus: 0, lastRewardedSessionId: null });
  });

  it('bozuk JSON uygulamayı çökertmez', () => {
    const s = loadState(memoryStorage({ [STORAGE_KEY]: '{bozuk' }));
    expect(s.session.status).toBe('ready');
  });

  it('kaydedilen durum aynen geri okunur (ayarlar, oturum, ilerleme birlikte)', () => {
    const store = memoryStorage();
    let s = createInitialState('a');
    s = pomodoroReducer(s, { type: 'start', now: 0 });
    s = pomodoroReducer(s, { type: 'tick', now: 25 * MIN, nextId: 'b' });
    saveState(s, store);
    expect(loadState(store, 25 * MIN)).toEqual(s);
  });

  it('geçersiz alanları güvenli değerlere çevirir', () => {
    const s = validateState(
      {
        version: 1,
        settings: { focusMinutes: -5, shortBreakMinutes: 'beş', longBreakMinutes: 20 },
        session: { id: 'x', mode: 'uyku', status: 'running', plannedMs: 1000 },
        progress: { xp: 12.7, food: -3, completedFocus: 'çok', lastRewardedSessionId: 42 },
      },
      0,
    );
    expect(s.settings).toEqual({ focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 20 });
    expect(s.session.mode).toBe('focus');
    expect(s.session.status).toBe('ready'); // bitiş zamanı olmayan "running" geçersiz
    expect(s.progress).toEqual({ xp: 12, food: 0, completedFocus: 0, lastRewardedSessionId: null });
  });

  it('duraklatılmış oturum yenilemeden sonra korunur', () => {
    const store = memoryStorage();
    let s = createInitialState('a');
    s = pomodoroReducer(s, { type: 'start', now: 0 });
    s = pomodoroReducer(s, { type: 'pause', now: 7 * MIN });
    saveState(s, store);
    const loaded = loadState(store, 999 * MIN);
    expect(loaded.session.status).toBe('paused');
    expect(loaded.session.remainingMs).toBe(18 * MIN);
  });

  it('sürümsüz eski kaydı (v0) taşır', () => {
    const store = memoryStorage({
      [LEGACY_STORAGE_KEY]: JSON.stringify({ xp: 30, food: 2, completed: 3, focusMinutes: 40 }),
    });
    const s = loadState(store);
    expect(s.progress.xp).toBe(30);
    expect(s.progress.food).toBe(2);
    expect(s.progress.completedFocus).toBe(3);
    expect(s.settings.focusMinutes).toBe(40);
    expect(s.settings.shortBreakMinutes).toBe(5);
    saveState(s, store);
    expect(store.data[LEGACY_STORAGE_KEY]).toBeUndefined();
  });

  it('bilinmeyen gelecek sürümü yok sayar', () => {
    const s = loadState(memoryStorage({ [STORAGE_KEY]: JSON.stringify({ version: 99, progress: { xp: 5 } }) }));
    expect(s.progress.xp).toBe(0);
  });
});
