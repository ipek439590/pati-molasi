/**
 * Pati'nin çizimleri — elle çizilmiş, katmanlı SVG.
 *
 * Bütün pozlar aynı kafa bileşenini (PatiHead) kullanır; böylece yüz,
 * oranlar ve yanak işaretleri her pozda aynı kalır.
 *
 *  - DeskPatiBack / DeskPatiFront: masada oturan Pati (gövde dizüstünün
 *    arkasında, patiler klavyenin üstünde). Sahne koordinatlarında (480×360).
 *  - StandingPati: mola sırasında ayakta, yürüyen, yumağı izleyen, yiyen ve
 *    mutlu pozlar.
 */
import { keyNear, toPoints } from '../room/sceneGeometry.js';

export const COLORS = {
  fur: '#F7CBD3',
  furLight: '#FCE0E5',
  furShade: '#EDB3C0',
  furFar: '#E6A3B2',
  line: '#5A3A31',
  cheek: '#EF8FA6',
  cheekDot: '#D86F88',
  innerEar: '#EE9DB2',
  eye: '#3A2520',
  mouthInside: '#B85D70',
  grumpyAccent: '#DF6C84',
};

const STROKE = 3;

/* ------------------------------------------------------------------ */
/* Kafa — tüm pozlarda ortak                                           */
/* ------------------------------------------------------------------ */

/**
 * @param expression 'normal' | 'look' | 'happy' | 'eat' | 'grumpy'
 * @param gaze       gözlerin kayması {x, y}
 */
export function PatiHead({ expression = 'normal', gaze = { x: 0, y: 0 } }) {
  const isLook = expression === 'look';
  const isGrumpy = expression === 'grumpy';
  const eyeRx = isLook ? 3.7 : 3.2;
  const eyeRy = isLook ? 5 : isGrumpy ? 4 : 4.4;

  return (
    <g className="pati-head-art">
      {/* Kulaklar */}
      <path
        d="M-45 -20 L-38 -50 L-15 -37 Z"
        fill={COLORS.fur}
        stroke={COLORS.line}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <path d="M-39 -26 L-36 -42 L-23 -35 Z" fill={COLORS.innerEar} />
      <path
        d="M45 -20 L38 -50 L15 -37 Z"
        fill={COLORS.fur}
        stroke={COLORS.line}
        strokeWidth={STROKE}
        strokeLinejoin="round"
      />
      <path d="M39 -26 L36 -42 L23 -35 Z" fill={COLORS.innerEar} />

      {/* Somun biçimli yumuşak kafa */}
      <path
        d="M-55 4 C-55 -28 -31 -41 0 -41 C31 -41 55 -28 55 4 C55 29 31 40 0 40 C-31 40 -55 29 -55 4 Z"
        fill={COLORS.fur}
        stroke={COLORS.line}
        strokeWidth={STROKE}
      />

      {/* Yumuşak tepe ışıltısı */}
      <path
        d="M-24 -27 Q0 -34 24 -27"
        fill="none"
        stroke={COLORS.furLight}
        strokeWidth="4"
        strokeLinecap="round"
        opacity="0.7"
      />

      {/* Yanaklar ve küçük noktalar (referanstaki pembe allık) */}
      <ellipse
        cx="-33"
        cy="14"
        rx="9.5"
        ry="6"
        fill={COLORS.cheek}
        opacity={expression === 'happy' || isGrumpy ? 0.82 : 0.5}
      />
      <ellipse
        cx="33"
        cy="14"
        rx="9.5"
        ry="6"
        fill={COLORS.cheek}
        opacity={expression === 'happy' || isGrumpy ? 0.82 : 0.5}
      />
      <g fill={COLORS.cheekDot}>
        <circle cx="30" cy="11.5" r="1.1" />
        <circle cx="35.5" cy="13.5" r="1.1" />
        <circle cx="31.5" cy="16.5" r="1.1" />
        <circle cx="-31" cy="13" r="1" />
        <circle cx="-35.5" cy="15.5" r="1" />
      </g>

      {/* Gözler */}
      {expression === 'happy' ? (
        <g fill="none" stroke={COLORS.eye} strokeWidth="2.6" strokeLinecap="round">
          <path d="M-21.5 3 Q-17 -3 -12.5 3" />
          <path d="M12.5 3 Q17 -3 21.5 3" />
        </g>
      ) : (
        <g className="pati-gaze" style={{ transform: `translate(${gaze.x.toFixed(2)}px, ${gaze.y.toFixed(2)}px)` }}>
          <g className="pati-eyes">
            <ellipse cx="-17" cy="1.5" rx={eyeRx} ry={eyeRy} fill={COLORS.eye} />
            <ellipse cx="17" cy="1.5" rx={eyeRx} ry={eyeRy} fill={COLORS.eye} />
            <circle cx="-16" cy="-0.5" r={isLook ? 1.35 : 0.95} fill="#fff" />
            <circle cx="18" cy="-0.5" r={isLook ? 1.35 : 0.95} fill="#fff" />
          </g>
        </g>
      )}

      {/* Tatlı kızgın kaşlar + küçük puf işareti */}
      {isGrumpy && (
        <g>
          <path
            d="M-25 -7 L-11 -2.5 M25 -7 L11 -2.5"
            fill="none"
            stroke={COLORS.line}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <g className="pati-grumpy-mark" stroke={COLORS.grumpyAccent} strokeWidth="2.1" fill="none" strokeLinecap="round">
            <path d="M44 -34 Q49 -30 54 -34" />
            <path d="M54 -25 Q49 -29 54 -34" />
            <path d="M44 -25 Q49 -29 44 -34" />
            <path d="M44 -25 Q49 -29 54 -25" />
          </g>
        </g>
      )}

      {/* Ağız: küçük "ω" / somurtma / yeme / gülüş */}
      {expression === 'eat' ? (
        <ellipse
          className="pati-chew"
          cx="0"
          cy="13"
          rx="3.4"
          ry="2.6"
          fill={COLORS.mouthInside}
          stroke={COLORS.line}
          strokeWidth="1.6"
        />
      ) : expression === 'happy' ? (
        <path
          d="M-6 10 Q0 19 6 10 Z"
          fill={COLORS.mouthInside}
          stroke={COLORS.line}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      ) : isGrumpy ? (
        <path
          d="M-5.5 14 Q0 9.5 5.5 14"
          fill="none"
          stroke={COLORS.line}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M-6 10.5 Q-3 14.5 0 10.5 Q3 14.5 6 10.5"
          fill="none"
          stroke={COLORS.line}
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

/* ------------------------------------------------------------------ */
/* Masadaki Pati                                                       */
/* ------------------------------------------------------------------ */

const SHOULDER_L = [210, 172];
const SHOULDER_R = [270, 172];

/** Her masa pozu için pati konumları (sahne koordinatları). */
const DESK_POSES = {
  idle: { L: [218, 206], R: [262, 203], gaze: { x: 0, y: 1 } },
  typeL: { L: [218, 208], R: [263, 195], gaze: { x: -1, y: 3 }, pressL: true },
  typeR: { L: [217, 198], R: [262, 205], gaze: { x: 1, y: 3 }, pressR: true },
  rest: { L: [227, 193], R: [253, 192], gaze: { x: 0, y: 2 } },
  think: { L: [218, 206], R: [276, 134], gaze: { x: 3, y: -3.5 }, thinkR: true },
  thinkBack: { L: [218, 206], R: [266, 192], gaze: { x: 0, y: 2.5 } },
  scold: { L: [218, 204], R: [284, 150], gaze: { x: 0, y: 0 }, thinkR: true, expression: 'grumpy' },
  look: { L: [218, 206], R: [262, 203], gaze: { x: 0, y: 0 }, expression: 'look' },
  getUp: { L: [222, 198], R: [258, 197], gaze: { x: 3, y: 0 } },
};

export const DESK_POSE_NAMES = Object.keys(DESK_POSES);

function armPath(shoulder, paw, bend, raised) {
  const [sx, sy] = shoulder;
  const [px, py] = paw;
  if (raised) {
    return `M${sx} ${sy} Q${sx + 28} ${sy - 10} ${px} ${py}`;
  }
  const cx = sx + (px - sx) * 0.35 + bend;
  const cy = sy + (py - sy) * 0.55;
  return `M${sx} ${sy} Q${cx} ${cy} ${px} ${py}`;
}

function Arm({ d }) {
  return (
    <g className="pati-arm">
      <path d={d} style={{ d: `path('${d}')` }} fill="none" stroke={COLORS.line} strokeWidth="19" strokeLinecap="round" />
      <path d={d} style={{ d: `path('${d}')` }} fill="none" stroke={COLORS.fur} strokeWidth="13.5" strokeLinecap="round" />
    </g>
  );
}

function Paw({ at, pressed, showPad }) {
  return (
    <g className="pati-paw-pos" style={{ transform: `translate(${at[0]}px, ${at[1]}px)` }}>
      <g className={pressed ? 'pati-paw is-pressed' : 'pati-paw'}>
        <ellipse
          cx="0"
          cy="0"
          rx={showPad ? 9.5 : 10}
          ry={showPad ? 11.5 : 7.5}
          fill={COLORS.fur}
          stroke={COLORS.line}
          strokeWidth="2.6"
        />
        {showPad ? (
          <g fill={COLORS.cheek}>
            <ellipse cx="0" cy="3.2" rx="4.2" ry="3.2" />
            <circle cx="-4.2" cy="-3.2" r="1.7" />
            <circle cx="-1.3" cy="-5.2" r="1.7" />
            <circle cx="1.9" cy="-5" r="1.7" />
            <circle cx="4.5" cy="-2.8" r="1.6" />
          </g>
        ) : (
          <path d="M-3 2 L-3 5.2 M3 2 L3 5.2" stroke={COLORS.line} strokeWidth="1.4" strokeLinecap="round" />
        )}
      </g>
    </g>
  );
}

function deskClass(pose, studying) {
  return `desk-pati pose-${pose}${studying ? ' is-studying' : ''}`;
}

/** Arka katman: kuyruk, gövde, kafa (dizüstü ve masanın ARKASINDA). */
export function DeskPatiBack({ pose = 'idle', studying = false, gazeOverride = null }) {
  const p = DESK_POSES[pose] ?? DESK_POSES.idle;
  const activeGaze = gazeOverride && pose !== 'look' && pose !== 'getUp' ? gazeOverride : p.gaze;
  return (
    <svg className="scene-layer" viewBox="0 0 480 360" aria-hidden="true">
      <g className={deskClass(pose, studying)}>
        <g className="desk-pati-shift">
          <g className="pati-tail desk-tail">
            <path d="M286 204 C318 210 340 198 341 177 C341.5 167 337 160 331 158" fill="none" stroke={COLORS.line} strokeWidth="13" strokeLinecap="round" />
            <path d="M286 204 C318 210 340 198 341 177 C341.5 167 337 160 331 158" fill="none" stroke={COLORS.furShade} strokeWidth="8" strokeLinecap="round" />
          </g>
          <path
            d="M188 198 C184 170 196 150 240 148 C284 150 296 170 292 198 L292 244 L188 244 Z"
            fill={COLORS.fur}
            stroke={COLORS.line}
            strokeWidth={STROKE}
          />
          <g className="desk-pati-head">
            <g transform="translate(240 112)">
              <PatiHead expression={p.expression ?? 'normal'} gaze={activeGaze} />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

/** Ön katman: kollar, patiler ve basılan tuş (klavyenin ÜSTÜNDE). */
export function DeskPatiFront({ pose = 'idle', studying = false }) {
  const p = DESK_POSES[pose] ?? DESK_POSES.idle;
  const pressedKey = p.pressL ? keyNear(p.L[0], p.L[1] + 1) : p.pressR ? keyNear(p.R[0], p.R[1] + 1) : null;
  return (
    <svg className="scene-layer" viewBox="0 0 480 360" aria-hidden="true">
      <g className={deskClass(pose, studying)}>
        <g className="desk-pati-shift">
          {pressedKey && <polygon className="pressed-key" points={toPoints(pressedKey.points)} />}
          <Arm d={armPath(SHOULDER_L, p.L, -7, false)} />
          <Arm d={armPath(SHOULDER_R, p.R, 7, p.thinkR)} />
          <Paw at={p.L} pressed={p.pressL} />
          <Paw at={p.R} pressed={p.pressR} showPad={p.thinkR} />
        </g>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Ayaktaki Pati (iyileştirilmiş tombul, yumuşak 2B kedi modeli)       */
/* ------------------------------------------------------------------ */

/** Ayakta çizimin ölçüleri. footX/footY: ayakların yere bastığı nokta. */
export const STAND_VIEW = { width: 176, height: 146, footX: 88, footY: 138 };

/**
 * Adım ritmi. Bacak kalçadan ±22° döner; bacak boyu ≈33 birim olduğu için
 * yere basan pati yarım döngüde ≈25 birim geriye gider. Hareket hızı buradan
 * hesaplanır; böylece patiler yerde kaymaz.
 */
export const WALK = { periodS: 0.54, strideUnits: 25 };
export const WALK_SPEED_UNITS = WALK.strideUnits / (WALK.periodS / 2);

const HIP_Y = 101;

/** Yumuşak, tombul kedi bacağı ve yuvarlak pati ucu */
function Leg({ x, group, far }) {
  const fill = far ? COLORS.furFar : COLORS.fur;
  return (
    <g className={`ps-leg ${group}${far ? ' is-far' : ''}`} style={{ transformOrigin: `${x}px ${HIP_Y}px` }}>
      <path
        d={`M${x - 7.2} ${HIP_Y}
            C${x - 8} ${HIP_Y + 11}, ${x - 7.4} 123, ${x - 6.8} 129.5
            C${x - 6.4} 134.8, ${x - 2} 136.5, ${x + 1.8} 136.5
            C${x + 6.8} 136.5, ${x + 9.2} 134, ${x + 8.6} 129.2
            C${x + 8} 123, ${x + 7.2} ${HIP_Y + 11}, ${x + 7.2} ${HIP_Y} Z`}
        fill={fill}
        stroke={COLORS.line}
        strokeWidth="2.7"
        strokeLinejoin="round"
      />
      {/* Küçük pati parmak çizgileri */}
      <path
        d={`M${x - 0.5} 132.5 L${x - 0.5} 135.4 M${x + 3.4} 132.2 L${x + 3.4} 135.2`}
        stroke={COLORS.line}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </g>
  );
}

/**
 * @param pose 'stand' | 'walk' | 'look' | 'eat' | 'happy' | 'hop'
 */
export function StandingPati({ pose = 'stand', gaze = null, showBowl = false }) {
  const expression = pose === 'happy' ? 'happy' : pose === 'look' ? 'look' : pose === 'eat' ? 'eat' : 'normal';
  const defaultGaze = pose === 'walk' ? { x: 3, y: 0.5 } : pose === 'eat' ? { x: 1, y: 3 } : { x: 0, y: 0 };
  const g = gaze ?? defaultGaze;

  return (
    <svg className={`pati-stand pose-${pose}`} viewBox="0 0 176 146" aria-hidden="true">
      {/* Yumuşak zemin gölgesi */}
      <ellipse className="ps-shadow" cx="84" cy="138" rx="50" ry="5" />

      {/* Uzak bacaklar */}
      <Leg x={101} group="leg-b" far />
      <Leg x={63} group="leg-a" far />

      {/* Kuyruk ve tombul, organik kedi gövdesi */}
      <g className="ps-bob">
        <g className="pati-tail ps-tail">
          <path
            d="M42 91 C24 91 12 77 14 58 C16 44 26 39 32 45 C36 49 32 56 27 54"
            fill="none"
            stroke={COLORS.line}
            strokeWidth="13.5"
            strokeLinecap="round"
          />
          <path
            d="M42 91 C24 91 12 77 14 58 C16 44 26 39 32 45 C36 49 32 56 27 54"
            fill="none"
            stroke={COLORS.fur}
            strokeWidth="8.5"
            strokeLinecap="round"
          />
          <path
            d="M17 51 C21 43 28 41 32 45"
            fill="none"
            stroke={COLORS.furLight}
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.85"
          />
        </g>

        {/* Organik yuvarlak sırt, pofuduk göğüs ve yumuşak karın */}
        <path
          d="M42 94
             C40 73, 56 64, 83 66
             C104 67, 123 70, 128 87
             C132 103, 123 116, 108 119
             C93 122, 69 122, 54 117
             C44 113, 42 105, 42 94 Z"
          fill={COLORS.fur}
          stroke={COLORS.line}
          strokeWidth={STROKE}
          strokeLinejoin="round"
        />

        {/* Sırt ışıltısı + yumuşak karın gölgesi */}
        <path
          d="M57 74 Q80 69 102 74"
          fill="none"
          stroke={COLORS.furLight}
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.7"
        />
        <path
          d="M61 112 Q84 119 107 112"
          fill="none"
          stroke={COLORS.furShade}
          strokeWidth="3.2"
          strokeLinecap="round"
          opacity="0.85"
        />
      </g>

      {/* Yakın bacaklar */}
      <Leg x={51} group="leg-b" />
      <Leg x={112} group="leg-a" />

      {/* Yumuşak omuz/kalça kaynaştırması ve büyük, ifadeli kafa */}
      <g className="ps-bob">
        <ellipse cx="51" cy="99.5" rx="9.5" ry="7.2" fill={COLORS.fur} />
        <ellipse cx="112" cy="99.5" rx="9.5" ry="7.2" fill={COLORS.fur} />
        <g className="ps-head">
          <g transform="translate(115 58) scale(0.86)">
            <PatiHead expression={expression} gaze={g} />
          </g>
        </g>
      </g>

      {showBowl && (
        <g className="ps-bowl">
          <g className="ps-kibble" fill="#B07A4F" stroke={COLORS.line} strokeWidth="1">
            <circle cx="146" cy="125.5" r="3" />
            <circle cx="153" cy="123.5" r="3" />
            <circle cx="160" cy="125.5" r="3" />
            <circle cx="156" cy="127" r="2.6" />
          </g>
          <path
            d="M135 127 L171 127 L166.5 138 L139.5 138 Z"
            fill="#D9939E"
            stroke={COLORS.line}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M143 132 L163 132" stroke="#F6D7DC" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

export function Heart() {
  return (
    <svg viewBox="0 0 24 22" aria-hidden="true">
      <path
        d="M12 20 C5 15 1.5 11 1.5 6.8 C1.5 3.6 4 1.5 6.8 1.5 C9 1.5 10.8 2.8 12 4.6 C13.2 2.8 15 1.5 17.2 1.5 C20 1.5 22.5 3.6 22.5 6.8 C22.5 11 19 15 12 20 Z"
        fill="#EF7F9A"
        stroke={COLORS.line}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
