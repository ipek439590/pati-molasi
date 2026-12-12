/**
 * Çalışma odası sahnesinin ortak koordinat sistemi.
 * Oda, masa, dizüstü bilgisayar ve masadaki Pati aynı viewBox'u (480×360)
 * paylaşır; böylece katmanlar birbirinin üstüne tam oturur.
 */
export const SCENE = { width: 480, height: 360 };

/** Klavye yüzeyinin dört köşesi (hafif açılı duran dizüstü). */
export const KEYBOARD = {
  tl: [184, 190],
  tr: [318, 186],
  br: [332, 221],
  bl: [170, 225],
};

const lerp = (a, b, t) => a + (b - a) * t;

/** Klavye dörtgeni içinde (u, v) ∈ [0,1]² noktasını sahne koordinatına çevirir. */
export function keyboardPoint(u, v) {
  const { tl, tr, br, bl } = KEYBOARD;
  const top = [lerp(tl[0], tr[0], u), lerp(tl[1], tr[1], u)];
  const bottom = [lerp(bl[0], br[0], u), lerp(bl[1], br[1], u)];
  return [lerp(top[0], bottom[0], v), lerp(top[1], bottom[1], v)];
}

const ROWS = 4;
const COLS = 11;

function keyPolygon(u0, u1, v0, v1) {
  return [keyboardPoint(u0, v0), keyboardPoint(u1, v0), keyboardPoint(u1, v1), keyboardPoint(u0, v1)];
}

/** Klavye tuşları (son sırada geniş bir boşluk tuşu). */
export const KEYS = (() => {
  const keys = [];
  const uStart = 0.05;
  const uStep = 0.9 / COLS;
  const vStart = 0.1;
  const vStep = 0.8 / ROWS;
  const gapU = 0.012;
  const gapV = 0.04;
  for (let r = 0; r < ROWS; r++) {
    const v0 = vStart + r * vStep + gapV;
    const v1 = vStart + (r + 1) * vStep - gapV;
    for (let c = 0; c < COLS; c++) {
      if (r === ROWS - 1 && c > 3 && c <= 7) continue; // boşluk tuşunun içi
      const span = r === ROWS - 1 && c === 3 ? 5 : 1;
      const u0 = uStart + c * uStep + gapU;
      const u1 = uStart + (c + span) * uStep - gapU;
      const points = keyPolygon(u0, u1, v0, v1);
      const cx = points.reduce((s, p) => s + p[0], 0) / 4;
      const cy = points.reduce((s, p) => s + p[1], 0) / 4;
      keys.push({ id: `${r}-${c}`, points, cx, cy });
    }
  }
  return keys;
})();

export function keyNear(x, y) {
  let best = KEYS[0];
  let bestD = Infinity;
  for (const k of KEYS) {
    const d = (k.cx - x) ** 2 + (k.cy - y) ** 2;
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
}

export const toPoints = (pts) => pts.map((p) => p.join(',')).join(' ');

/**
 * Pati'nin sahnedeki önemli noktaları (ayak tabanı koordinatları):
 * - seat: sandalyede oturduğu yer (masadaki ev konumu)
 * - chairSide: sandalyeden kalkınca masanın yanında durduğu nokta
 * - floor: yere indiği nokta
 */
export const ANCHORS = {
  seat: { x: 240, y: 184 },
  chairSide: { x: 394, y: 190 },
  floor: { x: 446, y: 352 },
};
