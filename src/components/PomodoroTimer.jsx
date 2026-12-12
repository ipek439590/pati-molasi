/**
 * PomodoroTimer — mod, geri sayım ve kontroller.
 * Kalan süre üst bileşenden gelir; bu bileşen kendi saatini tutmaz.
 */
import { MODES, STATUSES } from '../state/pomodoroReducer.js';

export const MODE_LABELS = {
  [MODES.FOCUS]: 'Odak',
  [MODES.SHORT_BREAK]: 'Kısa mola',
  [MODES.LONG_BREAK]: 'Uzun mola',
};

const STATUS_LABELS = {
  [STATUSES.READY]: 'Hazır',
  [STATUSES.RUNNING]: 'Sürüyor',
  [STATUSES.PAUSED]: 'Duraklatıldı',
};

export function formatTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function hintFor(mode, status) {
  const isFocus = mode === MODES.FOCUS;
  if (isFocus && status === STATUSES.READY) return 'Hazır olduğunda başla. Pati klavyesinin başında seni bekliyor.';
  if (isFocus && status === STATUSES.RUNNING) return 'Pati seninle birlikte çalışıyor.';
  if (isFocus) return 'Kısa bir ara. Pati patilerini dinlendiriyor.';
  if (status === STATUSES.READY) return 'Mola zamanı! Hazır olduğunda molayı başlat.';
  if (status === STATUSES.RUNNING) return 'Pati yumağının peşinden geziniyor. Ona dokunarak sevebilirsin.';
  return 'Mola duraklatıldı. Pati olduğu yerde bekliyor.';
}

const R = 92;
const CIRC = 2 * Math.PI * R;

export default function PomodoroTimer({ session, remainingMs, onStart, onPause, onResume, onReset }) {
  const { mode, status, plannedMs } = session;
  const isFocus = mode === MODES.FOCUS;
  const progress = plannedMs > 0 ? 1 - remainingMs / plannedMs : 0;

  let primary;
  if (status === STATUSES.READY) {
    primary = { label: isFocus ? 'Başlat' : 'Molayı başlat', onClick: onStart };
  } else if (status === STATUSES.RUNNING) {
    primary = { label: 'Duraklat', onClick: onPause };
  } else {
    primary = { label: 'Devam et', onClick: onResume };
  }

  return (
    <section className={`card timer-card mode-${mode}`} aria-labelledby="timer-title">
      <div className="timer-head">
        <h2 id="timer-title" className="mode-label" data-testid="mode-label">
          {MODE_LABELS[mode]}
        </h2>
        <span className={`status-pill status-${status}`} data-testid="status-label">
          {STATUS_LABELS[status]}
        </span>
      </div>

      <div className="timer-dial" data-cat-avoid>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r={R} className="dial-track" />
          <circle
            cx="100"
            cy="100"
            r={R}
            className="dial-progress"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - Math.min(1, Math.max(0, progress)))}
            transform="rotate(-90 100 100)"
          />
        </svg>
        <div
          className="time"
          role="timer"
          aria-live="off"
          aria-label={`Kalan süre ${formatTime(remainingMs)}`}
          data-testid="time"
        >
          {formatTime(remainingMs)}
        </div>
      </div>

      <p className="timer-hint">{hintFor(mode, status)}</p>

      <div className="timer-controls" data-cat-avoid>
        <button type="button" className="btn btn-primary" onClick={primary.onClick} data-testid="primary-action">
          {primary.label}
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onReset}
          disabled={status === STATUSES.READY}
          data-testid="reset"
        >
          Sıfırla
        </button>
      </div>
    </section>
  );
}
