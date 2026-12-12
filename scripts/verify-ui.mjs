/**
 * Uçtan uca doğrulama ve ekran görüntüsü betiği (Playwright + sistem Chrome/Edge).
 *
 * Tüm temel davranışları denetler:
 *  - Başlat / duraklat / devam et / sıfırla
 *  - Odak tamamlama: 10 XP, 1 mama, 1 oturum, "Mola zamanı!", sayfa yenileme kalıcılığı
 *  - Molada besleme: 10 XP, 0 mama; ikinci anlık tıklama mama harcamaz
 *  - 4. odak oturumunda 15 dakikalık uzun mola
 *  - Gezinme: masanın eski alanından geçme, ekranda kalma, sevme (tıklama + klavye), masaya dönüş
 *  - Duraklatılmış zamanlayıcının yenilemeye dayanması + arka plan/yenileme yakalaması
 *  - Görsel kontroller: tek Pati, kafa/pati konumları, düğmelerin kapanmaması, masaüstü & mobil
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'scripts', 'output');
const DOCS_SHOTS = path.join(ROOT, 'docs', 'screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(DOCS_SHOTS, { recursive: true });

function findBrowser() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Chrome veya Edge bulunamadı.');
}

function assert(cond, msg) {
  if (!cond) throw new Error(`DOĞRULAMA HATASI: ${msg}`);
  console.log(`  ✓ ${msg}`);
}

/**
 * Sayfada Date.now()'ı kaydırılabilir yapan küçük bir başlatma betiği.
 * window.__advanceClock(ms) ile saati ileri alabiliriz.
 */
const CLOCK_INIT_SCRIPT = `
(() => {
  const RealDate = Date;
  let offset = Number(sessionStorage.getItem('__clock_offset') || '0');
  class FakeDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(RealDate.now() + offset);
      else super(...args);
    }
    static now() {
      return RealDate.now() + offset;
    }
  }
  window.Date = FakeDate;
  window.__advanceClock = (ms) => {
    offset += ms;
    sessionStorage.setItem('__clock_offset', String(offset));
  };
  window.__resetClock = () => {
    offset = 0;
    sessionStorage.setItem('__clock_offset', '0');
  };
})();
`;

async function getStats(page) {
  const xp = Number(await page.getByTestId('stat-xp').textContent());
  const food = Number(await page.getByTestId('stat-food').textContent());
  const completed = Number(await page.getByTestId('stat-completed').textContent());
  const mode = (await page.getByTestId('mode-label').textContent()).trim();
  const status = (await page.getByTestId('status-label').textContent()).trim();
  const time = (await page.getByTestId('time').textContent()).trim();
  return { xp, food, completed, mode, status, time };
}

async function countVisiblePatis(page) {
  return page.evaluate(() => {
    const desk = document.querySelectorAll('.desk-pati').length > 0 ? 1 : 0;
    const roamer = document.querySelector('[data-testid="pati-roamer"]');
    const overlay = roamer && !roamer.classList.contains('is-hidden') ? 1 : 0;
    return { desk, overlay, total: desk + overlay };
  });
}

async function checkControlsNotCovered(page) {
  return page.evaluate(() => {
    const controls = Array.from(document.querySelectorAll('[data-testid="primary-action"], [data-testid="reset"], [data-testid="feed"]'));
    const blocked = [];
    for (const btn of controls) {
      const r = btn.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const topEl = document.elementFromPoint(cx, cy);
      if (topEl && !btn.contains(topEl) && topEl !== btn) {
        blocked.push({ testid: btn.dataset.testid, coveredBy: topEl.className || topEl.tagName });
      }
    }
    return blocked;
  });
}

async function run() {
  const server = await createServer({
    root: ROOT,
    server: { port: 4179, strictPort: false, host: '127.0.0.1' },
    logLevel: 'silent',
  });
  await server.listen();
  const address = server.httpServer.address();
  const url = `http://127.0.0.1:${address.port}/`;
  console.log(`Vite sunucusu hazır: ${url}`);

  const browser = await chromium.launch({
    executablePath: findBrowser(),
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox'],
  });

  const consoleErrors = [];

  try {
    /* ==================== MASAÜSTÜ (1280×800) ==================== */
    console.log('\n[1] Masaüstü (1280×800) doğrulaması');
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.addInitScript(CLOCK_INIT_SCRIPT);
    const page = await context.newPage();
    page.on('pageerror', (err) => consoleErrors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);

    // İlk durum ve kaydırmasız masaüstü yerleşimi
    let st = await getStats(page);
    assert(st.time === '25:00' && st.mode === 'Odak' && st.status === 'Hazır', `Başlangıç 25:00 Odak/Hazır (${st.time})`);
    assert(st.xp === 0 && st.food === 0 && st.completed === 0, 'Başlangıç ilerlemesi 0/0/0');
    const desktopScroll = await page.evaluate(() => ({
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    assert(
      desktopScroll.scrollH <= desktopScroll.innerH && desktopScroll.scrollW <= desktopScroll.innerW,
      `Masaüstünde sayfa kaydırmasız (${desktopScroll.scrollW}x${desktopScroll.scrollH} <= ${desktopScroll.innerW}x${desktopScroll.innerH})`,
    );
    let patis = await countVisiblePatis(page);
    assert(patis.desk === 1 && patis.overlay === 0, 'Başlangıçta yalnızca masada 1 Pati var');

    // Masadaki görsel geometri: kafa ekranın üstünde, patiler klavyede
    const geom = await page.evaluate(() => {
      const head = document.querySelector('.desk-pati-head')?.getBoundingClientRect();
      const paws = Array.from(document.querySelectorAll('.pati-paw')).map((el) => el.getBoundingClientRect());
      const scene = document.querySelector('.scene')?.getBoundingClientRect();
      return { head, paws, scene };
    });
    assert(geom.head && geom.head.height > 30, 'Pati kafası görünür');
    assert(geom.paws.length === 2 && geom.paws[0].y > geom.head.bottom, 'Patiler kafanın altında klavye hizasında');

    await page.screenshot({ path: path.join(OUT_DIR, 'desktop-ready.png') });

    // Başlat → Yazma → Duraklat → Yenileme → Devam et → Sıfırla
    await page.getByTestId('primary-action').click();
    await page.waitForTimeout(600);
    st = await getStats(page);
    assert(st.status === 'Sürüyor', 'Başlatınca durum Sürüyor oldu');
    const deskClassStudying = await page.locator('.desk-pati').first().getAttribute('class');
    assert(deskClassStudying.includes('is-studying'), 'Çalışırken Pati is-studying durumunda');
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop-studying.png') });
    await page.screenshot({ path: path.join(DOCS_SHOTS, 'masaustu-odak.png') });

    // Ders çalışırken imleci gözle takip etme testi
    await page.mouse.move(1120, 140);
    await page.waitForTimeout(200);
    const gazeRight = await page.locator('.desk-pati .pati-gaze').first().evaluate((el) => el.style.transform);
    await page.mouse.move(40, 140);
    await page.waitForTimeout(200);
    const gazeLeft = await page.locator('.desk-pati .pati-gaze').first().evaluate((el) => el.style.transform);
    assert(gazeRight !== gazeLeft && gazeRight.includes('translate('), `Çalışırken Pati gözüyle imleci takip ediyor (${gazeRight} / ${gazeLeft})`);

    // Ders çalışırken Pati'yi sevmeye çalışınca "Odaklan!" diye tatlı kızması
    await page.getByTestId('desk-pati-hit').click();
    await page.waitForTimeout(220);
    const scoldText = (await page.getByTestId('desk-bubble').textContent()).trim();
    const scoldClass = await page.locator('.desk-pati').first().getAttribute('class');
    assert(scoldText === 'Odaklan!' && scoldClass.includes('pose-scold'), `Çalışırken dokununca tatlı kızıyor: "${scoldText}"`);
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop-focus-scold.png') });
    st = await getStats(page);
    assert(st.xp === 0 && st.food === 0 && st.status === 'Sürüyor', 'Odakta dokunmak zamanlayıcıyı veya ödülü değiştirmedi');
    // Kızgın ifade bitene kadar bekle
    await page.waitForTimeout(2100);

    // 5 dakika ilerlet ve duraklat
    await page.evaluate(() => window.__advanceClock(5 * 60 * 1000));
    await page.waitForTimeout(350);
    await page.getByTestId('primary-action').click(); // Duraklat
    await page.waitForTimeout(300);
    st = await getStats(page);
    const pausedTime = st.time;
    assert(st.status === 'Duraklatıldı' && (pausedTime === '20:00' || pausedTime.startsWith('19:5')), `Duraklatma ~20:00 üretti (${pausedTime})`);
    const pausedPose = await page.locator('.desk-pati').first().getAttribute('class');
    assert(pausedPose.includes('pose-rest'), 'Duraklatılınca Pati patilerini dinlendiriyor');

    // Sayfa yenileme duraklatılmış zamanlayıcıyı korur
    await page.evaluate(() => window.__advanceClock(10 * 60 * 1000));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(300);
    st = await getStats(page);
    assert(st.status === 'Duraklatıldı' && st.time === pausedTime, `Duraklatılmış zamanlayıcı yenilemeden sonra korundu (${st.time})`);

    // Devam et + Sıfırla
    await page.getByTestId('primary-action').click(); // Devam et
    await page.waitForTimeout(300);
    st = await getStats(page);
    assert(st.status === 'Sürüyor', 'Devam et çalışıyor');
    await page.getByTestId('reset').click();
    await page.waitForTimeout(300);
    st = await getStats(page);
    assert(st.status === 'Hazır' && st.time === '25:00' && st.xp === 0, 'Sıfırlama 25:00 Hazır döndürdü, ödül yok');

    // 1. Odak oturumunu tamamla
    await page.getByTestId('primary-action').click(); // Başlat
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__advanceClock(25 * 60 * 1000 + 500));
    await page.waitForTimeout(500);
    st = await getStats(page);
    assert(st.xp === 10 && st.food === 1 && st.completed === 1, `1. odak tamamlandı: 10 XP, 1 mama, 1 oturum (${st.xp}/${st.food}/${st.completed})`);
    assert(st.mode === 'Kısa mola' && st.status === 'Hazır' && st.time === '05:00', `Kısa mola 05:00 hazır (${st.mode} ${st.time})`);

    // "Mola zamanı!" balonu görünene kadar bekle (Pati sandalyeden inip öne geliyor)
    await page.getByTestId('pati-bubble').waitFor({ state: 'visible', timeout: 8000 });
    const bubbleText = (await page.getByTestId('pati-bubble').textContent()).trim();
    assert(bubbleText === 'Mola zamanı!', `Konuşma balonu: "${bubbleText}"`);
    patis = await countVisiblePatis(page);
    assert(patis.total === 1 && patis.overlay === 1, 'Duyuru sırasında tam olarak 1 Pati (overlay)');
    assert((await checkControlsNotCovered(page)).length === 0, 'Duyuru sırasında düğmeler kapatılmıyor');
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop-break-announce.png') });
    await page.screenshot({ path: path.join(DOCS_SHOTS, 'masaustu-mola.png') });

    // Sayfayı yenile: 10 XP, 1 mama, 1 oturum korunur
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(350);
    st = await getStats(page);
    assert(st.xp === 10 && st.food === 1 && st.completed === 1, 'Yenileme sonrası 10 XP, 1 mama, 1 oturum korundu');

    // Mola zamanı yumak imleci aktif olmalı
    const hasYarnCursor = await page.evaluate(() => document.body.classList.contains('is-break-yarn'));
    assert(hasYarnCursor, 'Mola zamanı yumak fare imleci (is-break-yarn) aktif');

    // Molayı başlat ve önce özgür gezinmeyi + eski masa alanından geçişi test et (fare hareketi olmadan)
    await page.mouse.move(1, 1);
    await page.evaluate(() => document.dispatchEvent(new MouseEvent('mouseleave')));
    await page.getByTestId('primary-action').click(); // Molayı başlat
    await page.waitForTimeout(3200); // sandalyeden inip yürümeye başlaması için

    // Konum örnekleri toplayıp hareketi ve masa alanından geçişi kontrol et
    const deskRect = await page.locator('.scene').boundingBox();
    const samples = [];
    for (let i = 0; i < 10; i++) {
      const box = await page.locator('.pati-figure').boundingBox();
      if (box) samples.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, box });
      await page.waitForTimeout(450);
    }
    const minX = Math.min(...samples.map((s) => s.x));
    const maxX = Math.max(...samples.map((s) => s.x));
    const allOnScreen = samples.every(
      (s) => s.box.x >= -2 && s.box.x + s.box.width <= 1282 && s.box.y >= -2 && s.box.y + s.box.height <= 802,
    );
    const crossedDesk = samples.some(
      (s) => s.x >= deskRect.x && s.x <= deskRect.x + deskRect.width && s.y >= deskRect.y && s.y <= deskRect.y + deskRect.height + 60,
    );
    assert(maxX - minX > 40, `Pati molada yürüyor (Δx=${Math.round(maxX - minX)}px)`);
    assert(allOnScreen, 'Pati tüm örneklerde görünür ekranın içinde kaldı');
    assert(crossedDesk, 'Pati molada eski masa alanından geçti');

    // Yumak imlecini takip etme testi: imleci uzak bir noktaya taşı, Pati oraya yaklaşmalı
    const beforeChase = await page.locator('.pati-figure').boundingBox();
    const targetX = beforeChase.x < 500 ? 660 : 180;
    const targetY = 640;
    for (let step = 0; step < 5; step++) {
      await page.mouse.move(targetX, targetY);
      await page.waitForTimeout(450);
    }
    const afterChase = await page.locator('.pati-figure').boundingBox();
    const distBefore = Math.hypot(beforeChase.x + beforeChase.width / 2 - targetX, beforeChase.y + beforeChase.height / 2 - targetY);
    const distAfter = Math.hypot(afterChase.x + afterChase.width / 2 - targetX, afterChase.y + afterChase.height / 2 - targetY);
    assert(distAfter < distBefore - 30, `Pati molada yumak imlecini takip etti (${Math.round(distBefore)}px -> ${Math.round(distAfter)}px)`);
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop-break-yarn.png') });

    // Sevme testi (klavye + tıklama): kalp çıkar, XP ve mama değişmez
    await page.locator('.pati-hit').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    const heartCount = await page.locator('.pati-heart').count();
    assert(heartCount >= 1, 'Pati klavye ile sevildiğinde kalp çıktı');
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop-break-pet.png') });
    st = await getStats(page);
    assert(st.xp === 10 && st.food === 1, 'Sevme ücretsiz: XP ve mama değişmedi');

    // Besleme testi: 1 kez besle → 10 XP, 0 mama; ikinci anlık tıklama harcamaz
    await page.getByTestId('feed').click();
    await page.waitForTimeout(150);
    const feedDisabledDuringEat = await page.getByTestId('feed').isDisabled();
    assert(feedDisabledDuringEat, 'Besleme sırasında düğme devre dışı');
    await page.getByTestId('feed').click({ force: true }); // anlık 2. tıklama denemesi
    await page.waitForTimeout(250);
    st = await getStats(page);
    assert(st.xp === 10 && st.food === 0, `Besleme sonrası 10 XP, 0 mama (${st.xp}/${st.food})`);
    const bowlBox = await page.locator('.ps-bowl').boundingBox();
    const figBox = await page.locator('.pati-figure').boundingBox();
    assert(bowlBox && bowlBox.x >= 0 && bowlBox.x + bowlBox.width <= 1280, 'Beslerken mama kabı görünür ve ekran içinde');
    assert(figBox && figBox.width > 120, `Beslerken Pati tam genişlikte (${Math.round(figBox?.width ?? 0)}px)`);
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop-break-feed.png') });

    // Mola bitişi → Pati ekrana yaklaşıp "Mola bitti, çalışmaya devam edelim!" der, sonra masaya döner
    await page.evaluate(() => window.__advanceClock(5 * 60 * 1000 + 500));
    await page.getByTestId('pati-bubble').waitFor({ state: 'visible', timeout: 10000 });
    const breakEndMsg = (await page.getByTestId('pati-bubble').textContent()).trim();
    assert(breakEndMsg.includes('Mola bitti'), `Mola bitiş konuşması göründü: "${breakEndMsg}"`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop-break-end.png') });
    // Konuşma bitince masaya dönmesi için bekle
    await page.waitForFunction(() => document.querySelectorAll('.desk-pati').length > 0, { timeout: 12000 });
    st = await getStats(page);
    assert(st.mode === 'Odak' && st.status === 'Hazır' && st.time === '25:00', 'Mola bitince Odak 25:00 hazır');
    const yarnOffInFocus = await page.evaluate(() => !document.body.classList.contains('is-break-yarn'));
    assert(yarnOffInFocus, 'Odak moduna dönünce yumak imleci kapandı');
    patis = await countVisiblePatis(page);
    assert(patis.desk === 1 && patis.overlay === 0, 'Mola bitince Pati masaya döndü (tek Pati)');

    // 2., 3. ve 4. odak oturumlarını tamamla → 4. oturum 15 dk uzun mola hazırlamalı
    for (let n = 2; n <= 4; n++) {
      await page.getByTestId('primary-action').click(); // Başlat
      await page.waitForTimeout(250);
      await page.evaluate(() => window.__advanceClock(25 * 60 * 1000 + 500));
      await page.waitForTimeout(350);
      st = await getStats(page);
      if (n < 4) {
        assert(st.mode === 'Kısa mola' && st.time === '05:00', `${n}. odak sonrası Kısa mola 05:00`);
        // Molayı bitir
        await page.getByTestId('primary-action').click();
        await page.waitForTimeout(250);
        await page.evaluate(() => window.__advanceClock(5 * 60 * 1000 + 500));
        await page.waitForTimeout(350);
      } else {
        assert(st.completed === 4 && st.xp === 40 && st.food === 3, `4. odak: 40 XP, 3 mama, 4 oturum (${st.xp}/${st.food}/${st.completed})`);
        assert(st.mode === 'Uzun mola' && st.time === '15:00', `4. odak sonrası 15:00 Uzun mola hazır (${st.mode} ${st.time})`);
      }
    }

    // Arka plan / sayfa yenileme yakalaması: çalışan oturum kapalıyken biterse yenilemede 1 kez ödüllendirilir
    await page.evaluate(() => {
      localStorage.clear();
      window.__resetClock();
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByTestId('primary-action').click(); // Odak başlat
    await page.waitForTimeout(250);
    // 2 saat geçmiş gibi yapıp sayfayı yenile (tek oturum tamamlanmalı, zincir oluşmamalı)
    await page.evaluate(() => window.__advanceClock(120 * 60 * 1000));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    st = await getStats(page);
    assert(st.completed === 1 && st.xp === 10 && st.food === 1 && st.mode === 'Kısa mola', 'Kapalıyken biten oturum yenilemede tam 1 kez ödüllendirildi');

    // Ayarlar açılır penceresi doğrulaması: üstten açılır, yeni süre uygulanır, Escape ile kapanır
    await page.evaluate(() => {
      localStorage.clear();
      window.__resetClock();
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByTestId('settings-toggle').click();
    await page.getByTestId('settings-popover').waitFor({ state: 'visible' });
    const popBox = await page.getByTestId('settings-popover').boundingBox();
    assert(popBox && popBox.y < 120 && popBox.x + popBox.width <= 1280, 'Ayarlar küçük açılır penceresi üstte ve ekran içinde');
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop-settings-popup.png') });
    await page.getByTestId('setting-focusMinutes').fill('30');
    await page.getByTestId('settings-save').click();
    await page.waitForTimeout(200);
    st = await getStats(page);
    assert(st.time === '30:00', 'Ayar değişikliği yeni/hazır oturuma uygulandı (30:00)');
    await page.keyboard.press('Escape');
    await page.getByTestId('settings-popover').waitFor({ state: 'hidden' });
    assert(true, 'Ayarlar penceresi Escape ile kapandı');

    await context.close();

    /* ==================== MOBİL (390×844) ==================== */
    console.log('\n[2] Mobil (390×844) doğrulaması');
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    await mobileCtx.addInitScript(CLOCK_INIT_SCRIPT);
    const mPage = await mobileCtx.newPage();
    mPage.on('pageerror', (err) => consoleErrors.push(String(err)));

    await mPage.goto(url, { waitUntil: 'networkidle' });
    await mPage.evaluate(() => localStorage.clear());
    await mPage.reload({ waitUntil: 'networkidle' });
    await mPage.waitForTimeout(400);

    // Yatay ve dikey taşma olmamalı, zamanlayıcı ve birincil düğme ilk ekranda erişilebilir olmalı
    const mobileLayout = await mPage.evaluate(() => {
      const overflowX = document.documentElement.scrollWidth > window.innerWidth;
      const overflowY = document.documentElement.scrollHeight > window.innerHeight;
      const primary = document.querySelector('[data-testid="primary-action"]').getBoundingClientRect();
      const feed = document.querySelector('[data-testid="feed"]').getBoundingClientRect();
      const time = document.querySelector('[data-testid="time"]').getBoundingClientRect();
      const head = document.querySelector('.desk-pati-head').getBoundingClientRect();
      return {
        overflowX,
        overflowY,
        primaryBottom: primary.bottom,
        feedBottom: feed.bottom,
        timeBottom: time.bottom,
        headWidth: head.width,
        vh: window.innerHeight,
      };
    });
    assert(!mobileLayout.overflowX, 'Mobilde yatay taşma yok');
    assert(!mobileLayout.overflowY, 'Mobilde dikey kaydırma yok');
    assert(mobileLayout.primaryBottom <= mobileLayout.vh, `Mobilde birincil düğme ilk ekranda (${Math.round(mobileLayout.primaryBottom)} <= ${mobileLayout.vh})`);
    assert(mobileLayout.feedBottom <= mobileLayout.vh, `Mobilde İlerleme ve besle düğmesi tek ekranda (${Math.round(mobileLayout.feedBottom)} <= ${mobileLayout.vh})`);
    assert(mobileLayout.headWidth >= 50, `Mobilde Pati kafası yeterince büyük (${Math.round(mobileLayout.headWidth)}px)`);

    // Çalışma pozu mobil ekran görüntüsü
    await mPage.getByTestId('primary-action').click();
    await mPage.waitForTimeout(500);
    await mPage.screenshot({ path: path.join(OUT_DIR, 'mobile-studying.png') });
    await mPage.screenshot({ path: path.join(DOCS_SHOTS, 'mobil-odak.png') });

    // Odak bitir → Mobil mola duyurusu & ekran içinde kalma
    await mPage.evaluate(() => window.__advanceClock(25 * 60 * 1000 + 500));
    await mPage.getByTestId('pati-bubble').waitFor({ state: 'visible', timeout: 8000 });
    await mPage.waitForTimeout(300);
    const mRoamerBox = await mPage.locator('.pati-figure').boundingBox();
    assert(
      mRoamerBox && mRoamerBox.x >= -2 && mRoamerBox.x + mRoamerBox.width <= 392 && mRoamerBox.y >= -2 && mRoamerBox.y + mRoamerBox.height <= 846,
      'Mobilde Pati mola duyurusunda ekranın içinde',
    );
    assert((await checkControlsNotCovered(mPage)).length === 0, 'Mobilde düğmeler Pati tarafından kapatılmıyor');
    await mPage.screenshot({ path: path.join(OUT_DIR, 'mobile-break.png') });

    // Yatay döndürme (844×390) sonrası Pati ekranda kalmalı
    await mPage.setViewportSize({ width: 844, height: 390 });
    await mPage.waitForTimeout(300);
    const rotBox = await mPage.locator('.pati-figure').boundingBox();
    assert(
      rotBox && rotBox.x >= -2 && rotBox.x + rotBox.width <= 846 && rotBox.y >= -2 && rotBox.y + rotBox.height <= 392,
      'Telefon döndürüldükten sonra Pati görünür alanda kaldı',
    );

    await mobileCtx.close();

    /* ==================== HAREKETİ AZALT ==================== */
    console.log('\n[3] Hareketi azalt (prefers-reduced-motion) doğrulaması');
    const rmCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    });
    await rmCtx.addInitScript(CLOCK_INIT_SCRIPT);
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(url, { waitUntil: 'networkidle' });
    await rmPage.getByTestId('primary-action').click();
    await rmPage.waitForTimeout(250);
    await rmPage.evaluate(() => window.__advanceClock(25 * 60 * 1000 + 500));
    await rmPage.getByTestId('pati-bubble').waitFor({ state: 'visible', timeout: 6000 });
    assert((await rmPage.getByTestId('pati-bubble').textContent()).trim() === 'Mola zamanı!', 'Hareketi azalt açıkken de "Mola zamanı!" görünüyor');
    await rmCtx.close();

    assert(consoleErrors.length === 0, `Konsol/sayfa hatası yok (bulunan: ${consoleErrors.join('; ')})`);
    console.log('\nTüm doğrulamalar başarıyla geçti!');
  } finally {
    await browser.close();
    await server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
