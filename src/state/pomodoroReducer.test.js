import { describe, it, expect } from 'vitest';
import {
  pomodoroReducer as reduce,
  createInitialState,
  getRemainingMs,
  MODES,
  STATUSES,
} from './pomodoroReducer.js';

const MIN = 60 * 1000;
let seq = 0;
const nextId = () => `id-${++seq}`;

/** Odak oturumunu başlatıp süresini doldurur. */
function completeFocus(state, t) {
  let s = reduce(state, { type: 'start', now: t });
  s = reduce(s, { type: 'tick', now: t + s.session.plannedMs, nextId: nextId() });
  return s;
}

/** Molayı başlatıp bitirir. */
function completeBreak(state, t) {
  let s = reduce(state, { type: 'start', now: t });
  s = reduce(s, { type: 'tick', now: t + s.session.plannedMs, nextId: nextId() });
  return s;
}

describe('pomodoroReducer', () => {
  it('varsayılan olarak 25/5/15 dakika ile hazır odak oturumu başlar', () => {
    const s = createInitialState('a');
    expect(s.settings).toEqual({ focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15 });
    expect(s.session.mode).toBe(MODES.FOCUS);
    expect(s.session.status).toBe(STATUSES.READY);
    expect(getRemainingMs(s.session, 0)).toBe(25 * MIN);
  });

  it('başlatma, duraklatma, devam ve sıfırlama doğru süreyi üretir', () => {
    let s = createInitialState('a');
    s = reduce(s, { type: 'start', now: 1000 });
    expect(s.session.endsAt).toBe(1000 + 25 * MIN);
    expect(getRemainingMs(s.session, 1000 + 5 * MIN)).toBe(20 * MIN);

    s = reduce(s, { type: 'pause', now: 1000 + 5 * MIN });
    expect(s.session.status).toBe(STATUSES.PAUSED);
    expect(s.session.remainingMs).toBe(20 * MIN);
    // Duraklatılmışken zaman geçse de kalan süre değişmez
    expect(getRemainingMs(s.session, 1000 + 60 * MIN)).toBe(20 * MIN);

    s = reduce(s, { type: 'resume', now: 100 * MIN });
    expect(s.session.endsAt).toBe(120 * MIN);

    s = reduce(s, { type: 'reset', now: 101 * MIN });
    expect(s.session.status).toBe(STATUSES.READY);
    expect(getRemainingMs(s.session, 0)).toBe(25 * MIN);
    expect(s.progress.xp).toBe(0);
  });

  it('bir odak oturumu tam olarak 10 XP ve 1 mama verir, kısa mola hazırlar', () => {
    let s = createInitialState('focus-1');
    s = completeFocus(s, 0);
    expect(s.progress).toEqual({ xp: 10, food: 1, completedFocus: 1, lastRewardedSessionId: 'focus-1' });
    expect(s.session.mode).toBe(MODES.SHORT_BREAK);
    expect(s.session.status).toBe(STATUSES.READY);
    expect(s.session.plannedMs).toBe(5 * MIN);
  });

  it('tekrarlanan tikler ödülü çoğaltmaz', () => {
    let s = createInitialState('a');
    s = reduce(s, { type: 'start', now: 0 });
    const done = reduce(s, { type: 'tick', now: 25 * MIN, nextId: 'b' });
    const again = reduce(done, { type: 'tick', now: 26 * MIN, nextId: 'c' });
    expect(again).toBe(done);
    // Aynı oturum yeniden işlenirse (ör. eski sekme) ikinci ödül verilmez
    const replay = reduce({ ...s, progress: done.progress }, { type: 'tick', now: 25 * MIN, nextId: 'd' });
    expect(replay.progress.xp).toBe(10);
    expect(replay.progress.completedFocus).toBe(1);
  });

  it('duraklatma, sıfırlama ve mola tamamlama ödül vermez', () => {
    let s = createInitialState('a');
    s = reduce(s, { type: 'start', now: 0 });
    s = reduce(s, { type: 'pause', now: MIN, nextId: 'x' });
    s = reduce(s, { type: 'reset', now: 2 * MIN, nextId: 'y' });
    expect(s.progress.xp).toBe(0);
    s = completeFocus(s, 0);
    s = completeBreak(s, 30 * MIN);
    expect(s.progress.xp).toBe(10);
    expect(s.session.mode).toBe(MODES.FOCUS);
    expect(s.session.status).toBe(STATUSES.READY);
  });

  it('her dördüncü odak oturumu 15 dakikalık uzun mola hazırlar', () => {
    let s = createInitialState('a');
    const modes = [];
    for (let i = 0; i < 8; i++) {
      s = completeFocus(s, i * 100 * MIN);
      modes.push(s.session.mode);
      if (i === 3) expect(s.session.plannedMs).toBe(15 * MIN);
      s = completeBreak(s, i * 100 * MIN + 50 * MIN);
    }
    expect(modes).toEqual([
      'shortBreak', 'shortBreak', 'shortBreak', 'longBreak',
      'shortBreak', 'shortBreak', 'shortBreak', 'longBreak',
    ]);
    expect(s.progress.completedFocus).toBe(8);
    expect(s.progress.xp).toBe(80);
  });

  it('uzun bir yokluk yalnızca bir oturumu tamamlar', () => {
    let s = createInitialState('a');
    s = reduce(s, { type: 'start', now: 0 });
    s = reduce(s, { type: 'tick', now: 3 * 24 * 60 * MIN, nextId: 'b' });
    expect(s.progress.completedFocus).toBe(1);
    expect(s.session.mode).toBe(MODES.SHORT_BREAK);
    expect(s.session.status).toBe(STATUSES.READY); // Mola kendiliğinden başlamaz
  });

  it('mama yalnızca molada harcanır ve negatife düşmez; XP değişmez', () => {
    let s = createInitialState('a');
    expect(reduce(s, { type: 'feed' })).toBe(s); // odakta ve mama yokken
    s = completeFocus(s, 0);
    s = reduce(s, { type: 'feed' });
    expect(s.progress.food).toBe(0);
    expect(s.progress.xp).toBe(10);
    const again = reduce(s, { type: 'feed' });
    expect(again.progress.food).toBe(0);
    expect(again).toBe(s);
  });

  it('ayarlar yalnızca başlamamış/yeni oturumlara uygulanır', () => {
    let s = createInitialState('a');
    s = reduce(s, { type: 'start', now: 0 });
    s = reduce(s, {
      type: 'updateSettings',
      settings: { focusMinutes: 50, shortBreakMinutes: 10, longBreakMinutes: 30 },
    });
    expect(s.session.plannedMs).toBe(25 * MIN); // çalışan oturum değişmez
    s = reduce(s, { type: 'tick', now: 25 * MIN, nextId: 'b' });
    expect(s.session.plannedMs).toBe(10 * MIN); // yeni mola yeni süreyi alır
    const invalid = reduce(s, {
      type: 'updateSettings',
      settings: { focusMinutes: 0, shortBreakMinutes: 10, longBreakMinutes: 30 },
    });
    expect(invalid).toBe(s);
  });

  it('süresi dolmuş oturumda duraklatma, oturumu tamamlar', () => {
    let s = createInitialState('a');
    s = reduce(s, { type: 'start', now: 0 });
    s = reduce(s, { type: 'pause', now: 30 * MIN, nextId: 'b' });
    expect(s.progress.xp).toBe(10);
    expect(s.session.mode).toBe(MODES.SHORT_BREAK);
  });
});
