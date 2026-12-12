/**
 * SettingsPanel — üst çubuktan açılan küçük ayar penceresi (popover).
 * Değişiklikler başlamamış ve yeni hazırlanan oturumlara uygulanır.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, MIN_MINUTES, MAX_MINUTES, isValidMinutes } from '../state/pomodoroReducer.js';

const FIELDS = [
  { key: 'focusMinutes', label: 'Odak' },
  { key: 'shortBreakMinutes', label: 'Kısa mola' },
  { key: 'longBreakMinutes', label: 'Uzun mola' },
];

const toDraft = (s) => Object.fromEntries(FIELDS.map((f) => [f.key, String(s[f.key])]));

export default function SettingsPanel({ settings, onSave }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => toDraft(settings));
  const [saved, setSaved] = useState(false);
  const baseId = useId();
  const wrapRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    setDraft(toDraft(settings));
  }, [settings]);

  // Dışarı tıklanınca veya Escape tuşuna basılınca kapat.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onPointerDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [open]);

  const parsed = Object.fromEntries(FIELDS.map((f) => [f.key, Number(draft[f.key])]));
  const errors = Object.fromEntries(
    FIELDS.map((f) => [f.key, isValidMinutes(parsed[f.key]) ? null : `${MIN_MINUTES}–${MAX_MINUTES} arası tam sayı gir.`]),
  );
  const hasError = Object.values(errors).some(Boolean);
  const changed = FIELDS.some((f) => parsed[f.key] !== settings[f.key]);

  const submit = (e) => {
    e.preventDefault();
    if (hasError) return;
    onSave(parsed);
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="settings-anchor" ref={wrapRef} data-cat-avoid>
      <button
        ref={toggleRef}
        type="button"
        className={`btn btn-settings${open ? ' is-open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={`${baseId}-popover`}
        data-testid="settings-toggle"
      >
        <svg className="settings-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Zm7.4-2.1 1.6-1.2-1.5-2.6-1.9.6a6.7 6.7 0 0 0-1.4-.8L15.8 7h-3l-.4 2a6.7 6.7 0 0 0-1.4.8l-1.9-.6-1.5 2.6 1.6 1.2a6.6 6.6 0 0 0 0 1.8l-1.6 1.2 1.5 2.6 1.9-.6c.4.3.9.6 1.4.8l.4 2h3l.4-2c.5-.2 1-.5 1.4-.8l1.9.6 1.5-2.6-1.6-1.2c.1-.6.1-1.2 0-1.8Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
        </svg>
        <span>Ayarlar</span>
        <span className="settings-badge">
          {settings.focusMinutes}/{settings.shortBreakMinutes}/{settings.longBreakMinutes} dk
        </span>
      </button>

      {open && (
        <div
          id={`${baseId}-popover`}
          className="card settings-popover"
          role="dialog"
          aria-labelledby={`${baseId}-title`}
          data-testid="settings-popover"
        >
          <div className="settings-pop-head">
            <h2 id={`${baseId}-title`}>Süre Ayarları</h2>
            <button
              type="button"
              className="settings-close"
              onClick={() => {
                setOpen(false);
                toggleRef.current?.focus();
              }}
              aria-label="Ayarları kapat"
              data-testid="settings-close"
            >
              ×
            </button>
          </div>

          <form onSubmit={submit} noValidate>
            <div className="settings-grid">
              {FIELDS.map((f) => (
                <div className="field" key={f.key}>
                  <label htmlFor={`${baseId}-${f.key}`}>{f.label}</label>
                  <div className="input-wrap">
                    <input
                      id={`${baseId}-${f.key}`}
                      type="number"
                      inputMode="numeric"
                      min={MIN_MINUTES}
                      max={MAX_MINUTES}
                      step="1"
                      value={draft[f.key]}
                      aria-invalid={Boolean(errors[f.key])}
                      aria-describedby={errors[f.key] ? `${baseId}-${f.key}-err` : undefined}
                      onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
                      data-testid={`setting-${f.key}`}
                    />
                    <span aria-hidden="true">dk</span>
                  </div>
                  {errors[f.key] && (
                    <span className="field-error" id={`${baseId}-${f.key}-err`}>
                      {errors[f.key]}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <p className="settings-note">Yeni süreler, başlamamış ve yeni hazırlanan oturumlara uygulanır.</p>
            <div className="settings-actions">
              <button
                type="submit"
                className="btn btn-primary btn-small"
                disabled={hasError || !changed}
                data-testid="settings-save"
              >
                Kaydet
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-small"
                onClick={() => setDraft(toDraft(DEFAULT_SETTINGS))}
              >
                Varsayılan (25/5/15)
              </button>
              <span className="saved-note" role="status">
                {saved ? 'Kaydedildi ✓' : ''}
              </span>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
