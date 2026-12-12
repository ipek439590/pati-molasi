/**
 * App — çalışma alanını, zamanlayıcıyı, ilerleme panelini ve ayarları bir araya getirir.
 *
 * Veri akışı:  usePomodoro (durum + eylemler)  →  bileşenler (props)  →  eylemler (dispatch)
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePomodoro } from './hooks/usePomodoro.js';
import { useReducedMotion } from './hooks/useReducedMotion.js';
import { isBreakMode } from './state/pomodoroReducer.js';
import StudyRoom from './components/StudyRoom.jsx';
import CatCompanion from './components/CatCompanion.jsx';
import PomodoroTimer, { formatTime, MODE_LABELS } from './components/PomodoroTimer.jsx';
import ProgressPanel from './components/ProgressPanel.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';

const REWARD_TOAST_MS = 3200;
const EATING_SAFETY_MS = 4000;

export default function App() {
  const { state, remainingMs, lastReward, lastBreakEnded, announcement, actions } = usePomodoro();
  const { session, progress, settings } = state;
  const reducedMotion = useReducedMotion();
  const isBreak = isBreakMode(session.mode);

  const [room, setRoom] = useState(null);
  const [feedToken, setFeedToken] = useState(0);
  const [isEating, setIsEating] = useState(false);
  const [rewardVisible, setRewardVisible] = useState(false);
  const eatingLock = useRef(false);

  // "+10 XP · +1 mama" kısa süre görünür.
  useEffect(() => {
    if (!lastReward) return undefined;
    setRewardVisible(true);
    const t = setTimeout(() => setRewardVisible(false), REWARD_TOAST_MS);
    return () => clearTimeout(t);
  }, [lastReward]);

  // Sekme başlığında kalan süre
  useEffect(() => {
    document.title = `${formatTime(remainingMs)} · ${MODE_LABELS[session.mode]} — Pati Molası`;
  }, [remainingMs, session.mode]);

  // Mola zamanı fare imlecini oyuncak yumağa çevir.
  useEffect(() => {
    document.body.classList.toggle('is-break-yarn', isBreak);
    return () => document.body.classList.remove('is-break-yarn');
  }, [isBreak]);

  const handleFeed = () => {
    if (eatingLock.current || isEating) return; // çift tıklamaya karşı kilit
    if (!actions.feed()) return;
    eatingLock.current = true;
    setIsEating(true);
    setFeedToken((t) => t + 1);
  };

  const handleEatingDone = useCallback(() => {
    eatingLock.current = false;
    setIsEating(false);
  }, []);

  // Güvenlik: animasyon herhangi bir nedenle bitmezse kilit açılır.
  useEffect(() => {
    if (!isEating) return undefined;
    const t = setTimeout(handleEatingDone, EATING_SAFETY_MS);
    return () => clearTimeout(t);
  }, [isEating, handleEatingDone]);

  return (
    <div className={`app ${isBreak ? 'is-break' : 'is-focus'}`}>
      <header className="app-header">
        <div className="brand">
          <h1>
            <span className="logo" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="15" r="5" />
                <circle cx="5.5" cy="9.5" r="2.4" />
                <circle cx="9.5" cy="5.5" r="2.4" />
                <circle cx="14.5" cy="5.5" r="2.4" />
                <circle cx="18.5" cy="9.5" r="2.4" />
              </svg>
            </span>
            Pati Molası
          </h1>
          <p className="tagline">Sen çalışırken Pati de seninle çalışır.</p>
        </div>
        <SettingsPanel settings={settings} onSave={actions.updateSettings} />
      </header>

      <main className="layout">
        <section className="study-area" aria-label="Çalışma alanı">
          <StudyRoom onReady={setRoom} catAway={isBreak} />
        </section>

        <div className="side">
          <PomodoroTimer
            session={session}
            remainingMs={remainingMs}
            onStart={actions.start}
            onPause={actions.pause}
            onResume={actions.resume}
            onReset={actions.reset}
          />
          <ProgressPanel
            progress={progress}
            isBreak={isBreak}
            isEating={isEating}
            onFeed={handleFeed}
            rewardVisible={rewardVisible}
          />
        </div>
      </main>

      <footer className="app-footer">
        <p>Veriler yalnızca bu tarayıcıda saklanır. Hesap gerekmez.</p>
      </footer>

      <CatCompanion
        mode={session.mode}
        status={session.status}
        completionId={lastReward?.sessionId ?? null}
        breakEndId={lastBreakEnded?.sessionId ?? null}
        feedToken={feedToken}
        onEatingDone={handleEatingDone}
        room={room}
        reducedMotion={reducedMotion}
      />

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
