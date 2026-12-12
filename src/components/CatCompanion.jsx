/**
 * CatCompanion — Pati'nin pozları, hareketi, konuşma balonu ve etkileşimi.
 *
 * Önemli ilke: Pati yalnızca zamanlayıcının durumunu (mode + status) İZLER.
 * Animasyon asla ikinci bir zamanlayıcı başlatmaz ve ödül kararı vermez.
 * Göz kırpma, göz takibi, kalpler, yumak takibi ve yürüyüş hedefleri gibi
 * geçici görsel ayrıntılar bu bileşenin içinde kalır ve kaydedilmez.
 *
 * Pati iki yerde çizilebilir, ama aynı anda yalnızca birinde:
 *  - "desk": StudyRoom'daki yuvalara (portal) — gövde dizüstünün arkasında,
 *    patiler klavyenin üstünde. Ders çalışırken gözleri imleci takip eder;
 *    sevilmeye çalışılırsa tatlı bir şekilde "Odaklan!" diye kızar.
 *  - "overlay": <body>'ye bağlı, tüm görünür sayfayı kaplayan katman. Mola
 *    sırasında Pati burada yumağa dönüşen fare imlecini takip eder veya
 *    sayfada gezinir; mola bittiğinde ekrana yaklaşıp "Mola bitti, çalışmaya
 *    devam edelim!" diyerek masasına döner.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  DeskPatiBack,
  DeskPatiFront,
  StandingPati,
  Heart,
  STAND_VIEW,
  WALK_SPEED_UNITS,
} from './cat/PatiArt.jsx';
import { ANCHORS, SCENE } from './room/sceneGeometry.js';
import { MODES, STATUSES } from '../state/pomodoroReducer.js';

const ART_SCALE = 1.15; // Ayaktaki çizimin, sahneye göre ölçeği
const MIN_UNIT = 0.86;
const MAX_UNIT = 1.3;
const ABORT = Symbol('abort');
const FOOT_X = STAND_VIEW.footX / STAND_VIEW.width;
const YARN_ACTIVE_MS = 3200;

const SCOLD_LINES = [
  'Odaklan!',
  'Hadi bakalım, odaklan!',
  'Önce ders, sonra sevgi!',
  'Odaklan, mola az kaldı!',
];

const rand = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export default function CatCompanion({
  mode,
  status,
  completionId,
  breakEndId,
  feedToken,
  onEatingDone,
  room,
  reducedMotion,
}) {
  const isBreak = mode !== MODES.FOCUS;

  // Görsel (kaydedilmeyen) durum
  const [place, setPlace] = useState('desk');
  const [deskPose, setDeskPose] = useState('idle');
  const [deskActive, setDeskActive] = useState(true);
  const [deskGaze, setDeskGaze] = useState(null);
  const [scoldBubble, setScoldBubble] = useState(null);
  const [standPose, setStandPose] = useState('stand');
  const [standGaze, setStandGaze] = useState(null);
  const [facing, setFacing] = useState(1);
  const [showBowl, setShowBowl] = useState(false);
  const [bubbleText, setBubbleText] = useState(null);
  const [approaching, setApproaching] = useState(false);
  const [hearts, setHearts] = useState([]);
  const [unit, setUnit] = useState(1);
  const [faded, setFaded] = useState(false);

  const wrapRef = useRef(null);
  const posRef = useRef({ x: -999, y: -999 });
  const placeRef = useRef('desk');
  const facingRef = useRef(1);
  const unitRef = useRef(1);
  const roomRef = useRef(room);
  const latestRef = useRef({ mode, status });
  const scriptRef = useRef({ id: 0, name: null });
  const seqRef = useRef(0);
  const busyRef = useRef(null); // 'eat' | 'happy' | null
  const pendingAnnounceRef = useRef(null);
  const announcedRef = useRef(null);
  const pendingBreakEndRef = useRef(null);
  const breakEndAnnouncedRef = useRef(null);
  const reducedRef = useRef(reducedMotion);
  const deskPoseRef = useRef('idle');
  const mountedRef = useRef(true);
  const bubbleTimerRef = useRef(0);
  const scoldTimerRef = useRef(0);
  const scoldCountRef = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0, at: 0 });
  const onEatingDoneRef = useRef(onEatingDone);
  const decideRef = useRef(() => {});

  onEatingDoneRef.current = onEatingDone;
  deskPoseRef.current = deskPose;

  /* ---------------- Ölçüm ve konum yardımcıları ---------------- */

  const viewport = () => ({
    w: document.documentElement.clientWidth || window.innerWidth,
    h: window.innerHeight,
  });

  const sceneRect = () => roomRef.current?.scene.getBoundingClientRect() ?? null;

  /** Sahne koordinatını (480×360) görünüm alanı pikseline çevirir. */
  const sceneToViewport = (pt) => {
    const r = sceneRect();
    if (!r) return { x: viewport().w / 2, y: viewport().h - 20 };
    return {
      x: r.left + (pt.x * r.width) / SCENE.width,
      y: r.top + (pt.y * r.height) / SCENE.height,
    };
  };

  /** Ön plana yaklaştıkça Pati biraz büyür. */
  const depthAt = (y) => 0.94 + 0.14 * clamp(y / viewport().h, 0, 1);

  const catSize = (y) => {
    const d = depthAt(y);
    return { w: STAND_VIEW.width * unitRef.current * d, h: STAND_VIEW.height * unitRef.current * d };
  };

  /** Pati'yi her zaman görünür alanın içinde tutar. */
  const clampPos = (p) => {
    const { w: vw, h: vh } = viewport();
    const { w, h } = catSize(p.y);
    const minX = w * FOOT_X + 4;
    const maxX = vw - w * (1 - FOOT_X) - 4;
    const minY = h * 0.86 + 4;
    const maxY = vh - 6;
    return {
      x: minX > maxX ? vw / 2 : clamp(p.x, minX, maxX),
      y: minY > maxY ? vh - 6 : clamp(p.y, minY, maxY),
    };
  };

  const applyPos = () => {
    const el = wrapRef.current;
    if (!el) return;
    const { x, y } = posRef.current;
    el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    el.style.setProperty('--depth', depthAt(y).toFixed(3));
  };

  const catBox = (p) => {
    const { w, h } = catSize(p.y);
    return {
      left: p.x - w * FOOT_X + w * 0.08,
      right: p.x + w * (1 - FOOT_X) - w * 0.04,
      top: p.y - h * 0.82,
      bottom: p.y,
    };
  };

  /** Zamanlayıcı düğmeleri gibi alanların üstüne park etmemek için. */
  const overlapsAvoid = (p) => {
    const b = catBox(p);
    const zones = document.querySelectorAll('[data-cat-avoid]');
    for (const z of zones) {
      const r = z.getBoundingClientRect();
      if (r.width === 0) continue;
      if (b.left < r.right + 8 && b.right > r.left - 8 && b.top < r.bottom + 8 && b.bottom > r.top - 8) {
        return true;
      }
    }
    return false;
  };

  const inViewport = (p) => {
    const { w, h } = viewport();
    return p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h + 4;
  };

  const yarnActive = () =>
    pointerRef.current.at > 0 && Date.now() - pointerRef.current.at < YARN_ACTIVE_MS;

  /** Yumağın hemen yanında, imleci ve düğmeleri kapatmadan duracak nokta. */
  const yarnTarget = () => {
    const ptr = pointerRef.current;
    const cur = posRef.current;
    const side = cur.x <= ptr.x ? -1 : 1;
    const { w, h } = catSize(ptr.y);
    const ideal = clampPos({ x: ptr.x + side * Math.max(46, w * 0.34), y: ptr.y + h * 0.36 });
    if (!overlapsAvoid(ideal)) return ideal;
    const alt = clampPos({ x: ptr.x - side * Math.max(46, w * 0.34), y: ptr.y + h * 0.36 });
    if (!overlapsAvoid(alt)) return alt;
    return clampPos({ x: ideal.x, y: ptr.y + h * 0.8 });
  };

  /** Ayaktaki Pati'nin gözünü yumağa (imlece) çevirir. */
  const gazeTowardPointer = () => {
    const ptr = pointerRef.current;
    const p = posRef.current;
    const { h } = catSize(p.y);
    const headX = p.x + facingRef.current * (h * 0.16);
    const headY = p.y - h * 0.56;
    const dx = (ptr.x - headX) * facingRef.current; // ters dönmüşse yerel X'i çevir
    const dy = ptr.y - headY;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return { x: 0, y: 0 };
    const k = Math.min(1, dist / 180);
    return {
      x: clamp((dx / dist) * k * 4.2, -4.2, 4.2),
      y: clamp((dy / dist) * k * 3.0, -3.0, 3.0),
    };
  };

  const randomTarget = () => {
    const { w: vw, h: vh } = viewport();
    const cur = posRef.current;
    for (let i = 0; i < 30; i++) {
      const p = clampPos({ x: rand(0, vw), y: rand(vh * 0.2, vh) });
      if (!overlapsAvoid(p) && Math.hypot(p.x - cur.x, p.y - cur.y) > 110) return p;
    }
    return clampPos({ x: rand(0, vw), y: vh });
  };

  /** İlk gezintide Pati masanın eski yerinin üstünden karşı tarafa geçer. */
  const crossDeskTarget = () => {
    const r = sceneRect();
    if (!r) return randomTarget();
    const goLeft = posRef.current.x > r.left + r.width / 2;
    const x = goLeft ? r.left + r.width * 0.1 : r.right - r.width * 0.1;
    for (const fy of [0.8, 0.98, 0.6]) {
      const p = clampPos({ x, y: r.top + r.height * fy });
      if (!overlapsAvoid(p)) return p;
    }
    return randomTarget();
  };

  /** "Mola zamanı!" için masanın önünde, düğmeleri ve sayacı kapatmayan bir yer. */
  const foregroundPoint = () => {
    const r = sceneRect();
    if (!r) return clampPos({ x: viewport().w / 2, y: viewport().h });
    const { w, h } = catSize(r.bottom);
    const stacked = viewport().w <= 900;
    const candidates = stacked
      ? [
          { x: r.left + r.width * 0.62, y: r.bottom - 2 },
          { x: r.left + r.width * 0.36, y: r.bottom - 2 },
        ]
      : [
          { x: r.left + r.width * 0.62, y: r.bottom + h * 0.55 },
          { x: r.right + w * 0.6, y: r.bottom - 4 },
          { x: r.left + r.width * 0.88, y: r.bottom - 2 },
        ];
    for (const c of candidates) {
      const p = clampPos(c);
      if (Math.abs(p.x - c.x) < 2 && Math.abs(p.y - c.y) < 2 && !overlapsAvoid(p)) return p;
    }
    return clampPos(candidates[candidates.length - 1]);
  };

  /** Mola bittiğinde ekrana doğru yaklaşıp konuşacağı ön plan noktası. */
  const approachPoint = () => {
    const { w: vw, h: vh } = viewport();
    const r = sceneRect();
    const stacked = vw <= 900;
    const candidates = stacked
      ? [
          { x: vw * 0.5, y: r ? r.bottom - 2 : vh * 0.44 },
          { x: vw * 0.5, y: vh - 12 },
        ]
      : [
          { x: r ? r.left + r.width * 0.54 : vw * 0.36, y: Math.min(vh - 14, (r?.bottom ?? vh * 0.65) + 120) },
          { x: vw * 0.34, y: vh - 18 },
        ];
    for (const c of candidates) {
      const p = clampPos(c);
      if (!overlapsAvoid(p)) return p;
    }
    return foregroundPoint();
  };

  /* ---------------- Senaryo çalıştırıcı ---------------- */

  const setFace = (dir) => {
    if (dir !== facingRef.current) {
      facingRef.current = dir;
      setFacing(dir);
    }
  };

  const showBubble = (text, ms = 4200) => {
    setBubbleText(text);
    clearTimeout(bubbleTimerRef.current);
    if (ms > 0) {
      bubbleTimerRef.current = setTimeout(() => setBubbleText(null), ms);
    }
  };

  const hideBubble = () => {
    clearTimeout(bubbleTimerRef.current);
    setBubbleText(null);
  };

  const goOverlay = () => {
    placeRef.current = 'overlay';
    setPlace('overlay');
    applyPos();
  };

  const goDesk = () => {
    placeRef.current = 'desk';
    setPlace('desk');
    setStandGaze(null);
    setApproaching(false);
  };

  const cancel = () => {
    seqRef.current += 1;
    scriptRef.current = { id: seqRef.current, name: null };
  };

  const run = (name, fn) => {
    seqRef.current += 1;
    const id = seqRef.current;
    scriptRef.current = { id, name };
    const alive = () => mountedRef.current && scriptRef.current.id === id;
    fn(alive).then(
      () => {
        if (!alive()) return;
        scriptRef.current = { id, name: null };
        decideRef.current();
      },
      (err) => {
        if (err !== ABORT) console.error(err);
      },
    );
  };

  const sleep = (ms, alive) =>
    new Promise((resolve, reject) => {
      setTimeout(() => (alive() ? resolve() : reject(ABORT)), ms);
    });

  const plainSleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const fadeTo = async (target, alive) => {
    setFaded(true);
    await sleep(230, alive);
    posRef.current = clampPos(target);
    applyPos();
    setFaded(false);
    await sleep(230, alive);
  };

  /**
   * Adım ritmine bağlı hızla yürür; hedef her karede yeniden hesaplanır.
   * `stopWhen` sağlanırsa (ör. yumak hareketlendiğinde) yürüyüşü erken bitirir.
   */
  const walkTo = async (getTarget, alive, { stopWhen = null, speedMul = 1, trackYarn = false } = {}) => {
    if (reducedRef.current) {
      await fadeTo(getTarget(), alive);
      return;
    }
    const first = clampPos(getTarget());
    const dx0 = first.x - posRef.current.x;
    if (Math.abs(dx0) > 4 && Math.sign(dx0) !== facingRef.current) {
      setStandPose('stand');
      await sleep(trackYarn ? 70 : 140, alive);
      setFace(Math.sign(dx0));
      await sleep(trackYarn ? 70 : 160, alive);
    }
    setStandPose('walk');
    await new Promise((resolve, reject) => {
      let last = performance.now();
      let gazeTick = 0;
      const frame = (t) => {
        if (!alive()) {
          reject(ABORT);
          return;
        }
        if (stopWhen?.()) {
          resolve();
          return;
        }
        const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
        last = t;
        const target = clampPos(getTarget());
        const p = posRef.current;
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const dist = Math.hypot(dx, dy);
        const speed = WALK_SPEED_UNITS * speedMul * unitRef.current * depthAt(p.y);
        if (dist <= Math.max(2, speed * dt)) {
          posRef.current = target;
          applyPos();
          resolve();
          return;
        }
        if (Math.abs(dx) > 8 && Math.sign(dx) !== facingRef.current) setFace(Math.sign(dx));
        posRef.current = { x: p.x + (dx / dist) * speed * dt, y: p.y + (dy / dist) * speed * dt };
        applyPos();
        if (trackYarn && t - gazeTick > 60) {
          gazeTick = t;
          setStandGaze(gazeTowardPointer());
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  };

  const hop = (target, alive) => {
    const from = { ...posRef.current };
    const to = clampPos(target);
    if (reducedRef.current) {
      posRef.current = to;
      applyPos();
      return Promise.resolve();
    }
    if (Math.abs(to.x - from.x) > 3) setFace(Math.sign(to.x - from.x));
    setStandPose('hop');
    const dur = 560;
    const arc = 30 * unitRef.current + Math.abs(to.y - from.y) * 0.12;
    return new Promise((resolve, reject) => {
      const t0 = performance.now();
      const frame = (t) => {
        if (!alive()) {
          reject(ABORT);
          return;
        }
        const k = Math.min(1, (t - t0) / dur);
        posRef.current = {
          x: lerp(from.x, to.x, k),
          y: lerp(from.y, to.y, k * k * (3 - 2 * k)) - Math.sin(Math.PI * k) * arc,
        };
        applyPos();
        if (k < 1) requestAnimationFrame(frame);
        else {
          setStandPose('stand');
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  };

  const maybeAnnounceBreak = () => {
    const id = pendingAnnounceRef.current;
    if (!id) return;
    pendingAnnounceRef.current = null;
    announcedRef.current = id;
    showBubble('Mola zamanı!', 4200);
  };

  /* ---------------- Senaryolar ---------------- */

  // Odak bitti: hareketi bitir → kullanıcıya bak → sandalyeden in → öne gel → "Mola zamanı!"
  const leaveDesk = async (alive) => {
    setDeskActive(false);
    setScoldBubble(null);
    setDeskGaze(null);
    if (deskPoseRef.current === 'think') await sleep(500, alive);
    setDeskPose('idle');
    await sleep(320, alive);
    setDeskPose('look');
    await sleep(reducedRef.current ? 700 : 1050, alive);
    if (!reducedRef.current) {
      setDeskPose('getUp');
      await sleep(460, alive);
    }
    posRef.current = sceneToViewport(ANCHORS.chairSide);
    setFace(1);
    setStandPose('stand');
    goOverlay();
    if (reducedRef.current) {
      await fadeTo(foregroundPoint(), alive);
    } else {
      await sleep(90, alive);
      await hop(sceneToViewport(ANCHORS.floor), alive);
      await walkTo(foregroundPoint, alive);
    }
    setStandPose('look');
    maybeAnnounceBreak();
    await sleep(900, alive);
  };

  // Mola bitti: ekrana doğru yaklaş → "Mola bitti, çalışmaya devam edelim!" → masaya dön.
  const returnToDesk = async (alive) => {
    setStandGaze(null);
    setShowBowl(false);
    const shouldAnnounce =
      Boolean(pendingBreakEndRef.current) && latestRef.current.status === STATUSES.READY;

    if (shouldAnnounce) {
      breakEndAnnouncedRef.current = pendingBreakEndRef.current;
      pendingBreakEndRef.current = null;
      await walkTo(approachPoint, alive, {
        stopWhen: () => latestRef.current.status === STATUSES.RUNNING,
      });
      setApproaching(true);
      setStandPose('look');
      showBubble('Mola bitti, çalışmaya devam edelim!', 3600);
      // Kullanıcı hemen "Başlat"a basarsa konuşmayı kısaltıp masaya dön.
      for (let waited = 0; waited < 2300; waited += 150) {
        if (latestRef.current.status === STATUSES.RUNNING) break;
        await sleep(150, alive);
      }
      setApproaching(false);
    }

    hideBubble();
    const floor = () => sceneToViewport(ANCHORS.floor);
    if (reducedRef.current || !inViewport(floor())) {
      setFaded(true);
      await sleep(250, alive);
    } else {
      await walkTo(floor, alive);
      await hop(sceneToViewport(ANCHORS.chairSide), alive);
    }
    setDeskPose('getUp');
    goDesk();
    setFaded(false);
    await sleep(70, alive);
    setDeskPose('idle');
    await sleep(460, alive);
    setDeskActive(true);
  };

  // Mola sürüyor: fare yumağını takip et; yumak durgunlaşınca sayfada özgürce gezin.
  const roam = async (alive) => {
    maybeAnnounceBreak();
    if (reducedRef.current) {
      for (;;) {
        setStandPose('look');
        await sleep(3200, alive);
        setStandPose('stand');
        await sleep(3200, alive);
      }
    }
    let first = true;
    for (;;) {
      if (yarnActive()) {
        const tgt = yarnTarget();
        const dist = Math.hypot(tgt.x - posRef.current.x, tgt.y - posRef.current.y);
        if (dist > 22) {
          await walkTo(yarnTarget, alive, {
            speedMul: 1.25,
            trackYarn: true,
            stopWhen: () => !yarnActive(),
          });
        }
        // Yumağın yanında durup hevesle yumağa bak
        const dxPtr = pointerRef.current.x - posRef.current.x;
        if (Math.abs(dxPtr) > 8) setFace(Math.sign(dxPtr));
        setStandPose('look');
        setStandGaze(gazeTowardPointer());
        await sleep(160, alive);
        continue;
      }

      setStandGaze(null);
      const target = first ? crossDeskTarget() : randomTarget();
      first = false;
      await walkTo(() => target, alive, { stopWhen: () => yarnActive() });
      if (yarnActive()) continue;
      setStandPose(Math.random() < 0.45 ? 'look' : 'stand');
      const pauseMs = rand(700, 1900);
      for (let t = 0; t < pauseMs; t += 160) {
        if (yarnActive()) break;
        await sleep(Math.min(160, pauseMs - t), alive);
      }
    }
  };

  // Mola hazır veya duraklatıldı: gezinmeyi bırak, yerinde dur (yumağa göz ucuyla bakabilir).
  const stayStill = async (alive) => {
    setStandPose('stand');
    maybeAnnounceBreak();
    if (overlapsAvoid(posRef.current)) {
      const spot = randomTarget();
      await walkTo(() => spot, alive);
      setStandPose('stand');
    }
    for (;;) {
      if (yarnActive()) {
        const dxPtr = pointerRef.current.x - posRef.current.x;
        if (Math.abs(dxPtr) > 16) setFace(Math.sign(dxPtr));
        setStandGaze(gazeTowardPointer());
        setStandPose('look');
        await sleep(180, alive);
      } else {
        setStandGaze(null);
        setStandPose('stand');
        await sleep(1400, alive);
        if (!yarnActive()) {
          setStandPose('look');
          await sleep(1200, alive);
        }
      }
    }
  };

  /** Zamanlayıcı durumuna göre hangi senaryonun çalışacağına karar verir. */
  const decide = () => {
    if (!roomRef.current || busyRef.current) return;
    const { mode: m, status: s } = latestRef.current;
    const name = scriptRef.current.name;

    if (m === MODES.FOCUS) {
      if (placeRef.current === 'overlay') {
        if (name !== 'return') run('return', returnToDesk);
      } else if (name !== 'return') {
        if (name) cancel();
        setDeskActive(true);
      }
      return;
    }

    if (placeRef.current === 'desk') {
      if (name !== 'leave') run('leave', leaveDesk);
      return;
    }
    if (name === 'leave') return; // Öne gelince kendisi yeniden karar verir
    if (s === STATUSES.RUNNING) {
      if (name !== 'roam') run('roam', roam);
    } else if (name !== 'still') {
      run('still', stayStill);
    }
  };
  decideRef.current = decide;

  // Besleme: olduğu yerde dur, mamayı ye, sonra duruma uygun davranışa dön.
  const eat = async () => {
    busyRef.current = 'eat';
    cancel();
    setStandGaze(null);
    if (placeRef.current === 'desk') {
      setDeskActive(false);
      posRef.current = clampPos(sceneToViewport(ANCHORS.floor));
      setFace(1);
      goOverlay();
    } else {
      // Mama kabının ekran dışına taşmaması için gerekirse içe doğru dön.
      const { w: vw } = viewport();
      const { w } = catSize(posRef.current.y);
      if (facingRef.current < 0 && posRef.current.x < w * 0.72) setFace(1);
      else if (facingRef.current > 0 && posRef.current.x > vw - w * 0.72) setFace(-1);
    }
    setStandPose('eat');
    setShowBowl(true);
    await plainSleep(2300);
    if (!mountedRef.current) return;
    setShowBowl(false);
    busyRef.current = null;
    onEatingDoneRef.current?.();
    decideRef.current();
  };

  // Molada sevme: ücretsiz; kısa mutlu ifade ve küçük bir kalp.
  const petBreak = async () => {
    if (!latestRef.current || latestRef.current.mode === MODES.FOCUS || placeRef.current !== 'overlay') return;
    const id = `${Date.now()}-${Math.random()}`;
    setHearts((h) => [...h.slice(-3), id]);
    setTimeout(() => mountedRef.current && setHearts((h) => h.filter((x) => x !== id)), 1100);
    if (busyRef.current) return;
    busyRef.current = 'happy';
    cancel();
    setStandGaze(null);
    setStandPose('happy');
    await plainSleep(reducedRef.current ? 1100 : 950);
    if (!mountedRef.current) return;
    if (busyRef.current === 'happy') {
      busyRef.current = null;
      decideRef.current();
    }
  };

  // Ders çalışırken sevmeye çalışınca tatlı kızgın tepki: "Odaklan!"
  const scoldFocus = () => {
    if (placeRef.current !== 'desk' || latestRef.current.mode !== MODES.FOCUS) return;
    const text = SCOLD_LINES[scoldCountRef.current % SCOLD_LINES.length];
    scoldCountRef.current += 1;
    setScoldBubble({ text, key: scoldCountRef.current });
    clearTimeout(scoldTimerRef.current);
    scoldTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setScoldBubble(null);
    }, 2000);
  };

  /* ---------------- Efektler ---------------- */

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(bubbleTimerRef.current);
      clearTimeout(scoldTimerRef.current);
    };
  }, []);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  // Fare hareketi takibi: odakta göz takibi, molada yumak takibi.
  useEffect(() => {
    let rafId = 0;
    let idleTimer = 0;

    const updateDeskGaze = (clientX, clientY) => {
      if (placeRef.current !== 'desk' || latestRef.current.mode !== MODES.FOCUS) return;
      const head = sceneToViewport({ x: 240, y: 112 });
      const dx = clientX - head.x;
      const dy = clientY - head.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) {
        setDeskGaze({ x: 0, y: 0 });
        return;
      }
      const k = Math.min(1, dist / 220);
      setDeskGaze({
        x: clamp((dx / dist) * k * 4.4, -4.4, 4.4),
        y: clamp((dy / dist) * k * 3.1, -3.1, 3.1),
      });
    };

    const onMove = (e) => {
      // Yalnızca fare / kalem hareketini takip et (dokunmatik tıklamada yumak kovalamasın)
      if (e.pointerType === 'touch') return;
      pointerRef.current = { x: e.clientX, y: e.clientY, at: Date.now() };
      if (placeRef.current === 'desk' && latestRef.current.mode === MODES.FOCUS) {
        if (!rafId) {
          rafId = requestAnimationFrame(() => {
            rafId = 0;
            updateDeskGaze(pointerRef.current.x, pointerRef.current.y);
          });
        }
        clearTimeout(idleTimer);
        idleTimer = setTimeout(() => {
          if (mountedRef.current) setDeskGaze(null);
        }, 3000);
      }
    };

    const onLeave = () => {
      pointerRef.current.at = 0;
      setDeskGaze(null);
      setStandGaze(null);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
      cancelAnimationFrame(rafId);
      clearTimeout(idleTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sahne ölçüsünü izle (yeniden boyutlandırma, telefon döndürme).
  useEffect(() => {
    roomRef.current = room;
    if (!room) return undefined;
    const measure = () => {
      const r = room.scene.getBoundingClientRect();
      const u = clamp((r.width / SCENE.width) * ART_SCALE, MIN_UNIT, MAX_UNIT);
      unitRef.current = u;
      setUnit(u);
      if (placeRef.current === 'overlay') {
        posRef.current = clampPos(posRef.current);
        applyPos();
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(room.scene);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    window.visualViewport?.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  // Ana bağlantı: zamanlayıcı durumu değişince davranışı yeniden seç.
  useEffect(() => {
    latestRef.current = { mode, status };
    if (mode === MODES.FOCUS) {
      pendingAnnounceRef.current = null;
      if (breakEndId && breakEndId !== breakEndAnnouncedRef.current) {
        pendingBreakEndRef.current = breakEndId;
      }
    } else {
      pendingBreakEndRef.current = null;
      setScoldBubble(null);
      if (completionId && completionId !== announcedRef.current) {
        pendingAnnounceRef.current = completionId;
      }
    }
    decideRef.current();
  }, [mode, status, completionId, breakEndId, room]);

  const feedSeenRef = useRef(feedToken);
  useEffect(() => {
    if (feedToken === feedSeenRef.current) return;
    feedSeenRef.current = feedToken;
    eat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedToken]);

  useLayoutEffect(() => {
    if (place === 'overlay') applyPos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place, unit]);

  // Masadaki döngü: hazırda göz kırpar, çalışırken kısa yazma patlamaları ve
  // ara sıra düşünme, duraklatıldığında patileri dinlendirme.
  useEffect(() => {
    if (place !== 'desk' || !deskActive || mode !== MODES.FOCUS) return undefined;
    if (status === STATUSES.PAUSED) {
      setDeskPose('rest');
      return undefined;
    }
    if (status === STATUSES.READY) {
      setDeskPose('idle');
      return undefined;
    }
    let cancelled = false;
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(() => !cancelled && fn(), ms));
    let nextThinkAt = Date.now() + rand(8000, 14000);
    const pressMs = reducedMotion ? 420 : 150;

    const think = () => {
      setDeskPose('think');
      later(() => {
        setDeskPose('thinkBack');
        later(() => {
          nextThinkAt = Date.now() + rand(14000, 24000);
          burst();
        }, 650);
      }, 1900);
    };
    const burst = () => {
      if (Date.now() >= nextThinkAt) {
        think();
        return;
      }
      const presses = Math.round(rand(6, 14));
      let i = 0;
      const press = () => {
        if (i >= presses) {
          setDeskPose('idle');
          later(burst, rand(380, 950));
          return;
        }
        setDeskPose(i % 2 === 0 ? 'typeL' : 'typeR');
        i += 1;
        later(press, pressMs);
      };
      press();
    };
    burst();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [place, deskActive, mode, status, reducedMotion]);

  /* ---------------- Çizim ---------------- */

  const studying = mode === MODES.FOCUS && status === STATUSES.RUNNING;
  const effectiveDeskPose = scoldBubble ? 'scold' : deskPose;
  const canPetBreak = isBreak && place === 'overlay';
  const canPokeDesk = !isBreak && place === 'desk' && deskActive;
  const w = STAND_VIEW.width * unit;
  const h = STAND_VIEW.height * unit;

  const desk =
    place === 'desk' && room ? (
      <>
        {createPortal(
          <DeskPatiBack pose={effectiveDeskPose} studying={studying} gazeOverride={deskGaze} />,
          room.back,
        )}
        {createPortal(
          <>
            <DeskPatiFront pose={effectiveDeskPose} studying={studying} />
            {canPokeDesk && (
              <button
                type="button"
                className="desk-pati-hit"
                onClick={scoldFocus}
                aria-label="Masadaki Pati'ye dokun"
                title="Pati ders çalışıyor!"
                data-testid="desk-pati-hit"
              />
            )}
            {scoldBubble && (
              <div
                key={scoldBubble.key}
                className="pati-bubble desk-bubble"
                data-testid="desk-bubble"
              >
                {scoldBubble.text}
              </div>
            )}
          </>,
          room.front,
        )}
      </>
    ) : null;

  const overlay = createPortal(
    <div className="pati-layer" data-testid="pati-layer">
      <div
        ref={wrapRef}
        className={`pati-anchor${place === 'overlay' ? '' : ' is-hidden'}`}
        style={{ '--w': `${w}px`, '--h': `${h}px` }}
        data-testid="pati-roamer"
      >
        <div className={`pati-figure${faded ? ' is-faded' : ''}${approaching ? ' is-approaching' : ''}`}>
          <button
            type="button"
            className="pati-hit"
            onClick={petBreak}
            tabIndex={canPetBreak ? 0 : -1}
            aria-disabled={!canPetBreak}
            aria-label="Pati'yi sev"
            title={canPetBreak ? "Pati'yi sev" : undefined}
          >
            <span className="pati-flip" style={{ transform: `scaleX(${facing})` }}>
              <StandingPati pose={standPose} gaze={standGaze} showBowl={showBowl} />
            </span>
          </button>
          {hearts.map((id) => (
            <span key={id} className="pati-heart" style={{ left: facing > 0 ? '66%' : '34%' }}>
              <Heart />
            </span>
          ))}
          {bubbleText && (
            <div className="pati-bubble" data-testid="pati-bubble">
              {bubbleText}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );

  return (
    <>
      {desk}
      {overlay}
    </>
  );
}
