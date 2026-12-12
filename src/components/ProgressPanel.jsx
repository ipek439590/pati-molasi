/**
 * ProgressPanel — XP, mama, tamamlanan oturumlar ve besleme düğmesi.
 */
import { LONG_BREAK_EVERY } from '../state/pomodoroReducer.js';

export default function ProgressPanel({ progress, isBreak, isEating, onFeed, rewardVisible }) {
  const { xp, food, completedFocus } = progress;
  const inCycle = completedFocus % LONG_BREAK_EVERY;
  const toLong = LONG_BREAK_EVERY - inCycle;
  const canFeed = isBreak && food > 0 && !isEating;

  let feedHint;
  if (isEating) feedHint = 'Pati mamasını yiyor…';
  else if (!isBreak) feedHint = 'Pati’yi molada besleyebilirsin.';
  else if (food < 1) feedHint = 'Mama kalmadı. Bir odak oturumu tamamla.';
  else feedHint = 'Bir mama harcar. XP değişmez.';

  return (
    <section className="card progress-card" aria-labelledby="progress-title">
      <div className="progress-head">
        <h2 id="progress-title">İlerleme</h2>
        <span className={`reward-toast${rewardVisible ? ' is-visible' : ''}`} aria-hidden={!rewardVisible} data-testid="reward-toast">
          +10 XP · +1 mama
        </span>
      </div>

      <dl className="stats">
        <div className="stat">
          <dt>XP</dt>
          <dd data-testid="stat-xp">{xp}</dd>
        </div>
        <div className="stat">
          <dt>Mama</dt>
          <dd data-testid="stat-food">{food}</dd>
        </div>
        <div className="stat">
          <dt>Tamamlanan oturum</dt>
          <dd data-testid="stat-completed">{completedFocus}</dd>
        </div>
      </dl>

      <div className="cycle" aria-label={`Uzun molaya ${toLong} odak oturumu kaldı`}>
        <span className="cycle-dots" aria-hidden="true">
          {Array.from({ length: LONG_BREAK_EVERY }, (_, i) => (
            <span key={i} className={i < inCycle ? 'dot is-done' : 'dot'} />
          ))}
        </span>
        <span className="cycle-text">Uzun molaya {toLong} oturum</span>
      </div>

      <div className="feed-row" data-cat-avoid>
        <button
          type="button"
          className="btn btn-feed"
          onClick={onFeed}
          disabled={!canFeed}
          aria-describedby="feed-hint"
          data-testid="feed"
        >
          Pati’yi besle
        </button>
        <span id="feed-hint" className="feed-hint">
          {feedHint}
        </span>
      </div>
    </section>
  );
}
