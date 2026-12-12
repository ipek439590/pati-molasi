# Pati Molası

**Pati Molası**, pembe kedi **Pati** ile birlikte çalışılan, Türkçe arayüzlü bir Pomodoro çalışma uygulamasıdır. Üniversite web geliştirme projesi kapsamında React, Vite, JavaScript ve sade CSS kullanılarak geliştirilmiştir.

Sen odak oturumunda çalışırken Pati de dizüstü bilgisayarının başında seninle birlikte çalışır ve fare hareketlerini gözleriyle takip eder; ders sırasında sevmeye çalışırsan tatlı bir şekilde **“Odaklan!”** diye uyarır. Oturum bittiğinde Pati bunu ilk fark eden olur, sana döner, sandalyeden inip ön plana yaklaşır ve **“Mola zamanı!”** der. Mola sırasında fare imleci oyuncak yumağa dönüşür, Pati yumağı takip ederek tüm görünür sayfada gezinir; onu ücretsiz olarak sevebilir, kazandığın mamalarla besleyebilirsin. Mola bittiğinde ekrana yaklaşıp **“Mola bitti, çalışmaya devam edelim!”** diyerek masasına döner.

---

## Ekran Görüntüleri

### Masaüstü — Odak ve Mola

| Odak Oturumu | Mola Duyurusu ("Mola zamanı!") |
| :---: | :---: |
| ![Masaüstü odak görünümü](./docs/screenshots/masaustu-odak.png) | ![Masaüstü mola duyurusu](./docs/screenshots/masaustu-mola.png) |

### Mobil Görünüm

<p align="center">
  <img src="./docs/screenshots/mobil-odak.png" alt="Mobil odak görünümü" width="320" />
</p>

---

## Projenin Amacı

- Öğrencilerin dikkatini dağıtmadan Pomodoro tekniğiyle çalışmasını desteklemek.
- Hesap, sunucu veya harici API gerektirmeden tarayıcıda kalıcı olarak çalışan, güvenilir zamanlı bir web uygulaması sunmak.
- Tek bir doğruluk kaynağına dayanan, anlaşılır ve sunumda kolayca anlatılabilir bir React mimarisi oluşturmak.

---

## Kurulum ve Çalıştırma

Bilgisayarında **Node.js 18+** ve **npm** kurulu olması yeterlidir.

```bash
# 1. Bağımlılıkları kur
npm install

# 2. Geliştirme sunucusunu başlat
npm run dev

# 3. Üretim (production) derlemesini oluştur
npm run build

# 4. Üretim derlemesini yerelde önizle
npm run preview
```

### Test ve Doğrulama Komutları

```bash
# Birim testlerini çalıştır (reducer ve localStorage kuralları)
npm test

# Gerçek tarayıcıda uçtan uca ve görsel doğrulama (Chrome/Edge gerektirir)
npm run verify:ui
```

---

## Mimari ve Dosya Yapısı

Uygulama, **tek bir yetkili zamanlayıcı** ve **tek bir ödül hesabı** ilkesiyle yapılandırılmıştır. Veri akışı tek yönlüdür:

```text
localStorage ⇄ storage.js ⇄ usePomodoro.js ⇄ pomodoroReducer.js
                                  │
                                  ▼
                              App.jsx
         ┌────────────┬───────────┴──────────┬──────────────┐
         ▼            ▼                      ▼              ▼
    StudyRoom   PomodoroTimer          ProgressPanel   SettingsPanel
         ▲
         │ (masadaki yuvalar + <body> portalı)
   CatCompanion ──► PatiArt.jsx
```

| Dosya | Sorumluluk |
| :--- | :--- |
| `src/App.jsx` | Çalışma odasını, zamanlayıcıyı, ilerleme panelini, ayarları ve Pati bileşenini bir araya getirir. |
| `src/hooks/usePomodoro.js` | Uygulamayı gerçek saat ve tarayıcı depolamasına bağlar; `start`, `pause`, `resume`, `reset`, `feed` ve `updateSettings` eylemlerini dışarı verir. |
| `src/state/pomodoroReducer.js` | Başlatma, duraklatma, devam etme, sıfırlama, oturum tamamlama, ödül hesaplama ve mama harcama kurallarının tamamını saf (pure) reducer olarak tutar. |
| `src/state/storage.js` | Sürümlü tek bir durum nesnesini (`pati-molasi:state`) okur, doğrular, eski sürümden taşır (migration) ve kaydeder. |
| `src/components/PomodoroTimer.jsx` | Güncel modu, `MM:SS` geri sayımını (sabit genişlikli rakamlarla) ve kontrolleri gösterir. |
| `src/components/StudyRoom.jsx` | Oda, sandalye, masa ve dizüstü bilgisayarı katmanlar halinde çizer; Pati'nin oturduğu ve yere indiği konumları dışarı verir. |
| `src/components/CatCompanion.jsx` | Zamanlayıcı durumunu izleyerek Pati'nin pozlarını, masadan inip sayfa genelinde gezinmesini (`<body>` portalı), konuşma balonunu, sevme ve besleme etkileşimlerini yönetir. |
| `src/components/cat/PatiArt.jsx` | Pati'nin oturma, düşünme, ayakta durma, yürüme, yeme ve mutlu olma pozlarını katmanlı SVG olarak içerir. |
| `src/components/room/sceneGeometry.js` | Çalışma odası, klavye tuşları ve sahne çapa noktaları için ortak koordinat sistemini tanımlar. |
| `src/components/ProgressPanel.jsx` | XP, Mama, Tamamlanan oturum sayılarını, uzun mola döngüsünü ve “Pati’yi besle” düğmesini gösterir. |
| `src/components/SettingsPanel.jsx` | Üst çubuktan açılan küçük pencere üzerinden odak, kısa mola ve uzun mola sürelerini dakika cinsinden düzenler. |
| `src/styles/index.css` & `src/styles/pati.css` | Sayfa düzeni, renk paleti, duyarlı (responsive) kurallar ve Pati animasyonları (`prefers-reduced-motion` destekli). |

> **Geçici görsel veriler kaydedilmez:** Göz kırpma, kalpler, yürüme hedefleri ve konuşma balonu gibi geçici görsel detaylar yalnızca bileşen içinde tutulur; `localStorage` içine yazılmaz.

---

## Oynanış ve Zamanlayıcı Kuralları

- **Varsayılan süreler:** 25 dakika Odak, 5 dakika Kısa mola, 15 dakika Uzun mola.
- **Zaman doğruluğu:** Çalışan bir oturumda kalan süre her zaman bitiş zaman damgası (`endsAt`) ile şimdiki zaman farkından hesaplanır. Sayfa yenilendiğinde veya arka plandaki sekmeye geri dönüldüğünde süre kendini günceller.
- **Uzun yokluk koruması:** Uygulama kapalıyken bir odak oturumunun süresi dolmuşsa açılışta tam **1 kez** ödüllendirilir ve mola hazır bekler; art arda hayali oturumlar üretilmez.
- **Ödül sistemi:** Doğal olarak tamamlanan her odak oturumu tam **+10 XP** ve **+1 mama** kazandırır. Duraklatma, sıfırlama, sevme ve mola bitirme ödül vermez.
- **Uzun mola döngüsü:** Her **4.** tamamlanan odak oturumu otomatik olarak uzun mola hazırlar; diğerleri kısa mola hazırlar.
- **Mola başlangıcı:** Odak bittiğinde mola hemen geri sayıma başlamaz; kullanıcı **“Molayı başlat”** düğmesine bastığında başlar.
- **Besleme ve sevme:**
  - Mola sırasında **“Pati’yi besle”** 1 mama harcar, XP'yi değiştirmez ve Pati olduğu yerde mamasını yer. Mama 0 iken veya Pati yerken düğme devre dışıdır; bakiye asla negatife düşmez.
  - Mola sırasında fare imleci oyuncak yumağa dönüşür ve Pati yumağı takip eder; fare sabit kaldığında sayfada özgürce gezinir. Pati'ye tıklamak, dokunmak veya klavyeyle etkinleştirmek (`Enter`/`Space`) ücretsiz olarak Pati'yi sevindirir ve küçük bir kalp çıkarır.
  - Ders çalışırken Pati gözleriyle fare imlecini takip eder; o sırada Pati'ye dokunursan tatlı kızgın bir ifadeyle **“Odaklan!”** diye uyarır.
  - Mola bittiğinde Pati ekrana doğru yaklaşıp **“Mola bitti, çalışmaya devam edelim!”** der ve masasına geri döner.
- **Ayarlar:** “Ayarlar” bölümünden 1–180 dakika arasında pozitif tam sayı süreler belirlenebilir; yeni süreler başlamamış ve sonraki hazırlanan oturumlara uygulanır.

---

## Kullanılan Teknolojiler

- **React 19** — bileşen mimarisi, `useReducer` ve `createPortal`
- **Vite** — hızlı geliştirme sunucusu ve statik üretim derlemesi (`base: './'`)
- **JavaScript (ES Modules)** — framework dışı saf zamanlayıcı ve depolama mantığı
- **Sade CSS** — özel değişkenler, duyarlı grid düzeni, `tabular-nums`, `prefers-reduced-motion`
- **Katmanlı SVG** — dışa bağımlılığı olmayan, ölçeklenebilir 2B karakter ve oda çizimleri
- **Web Storage API (`localStorage`)** — tek bir sürümlü JSON nesnesi ile kalıcı ilerleme
- **Vitest** — zamanlayıcı kuralları ve depolama doğrulama testleri

---

## Yapay Zekâ Geliştirme Sürecine Nasıl Yardımcı Oldu?

Bu projede yapay zekâ asistanı bir geliştirme ortağı olarak şu aşamalarda kullanıldı:

1. **Mimari tasarım:** Zamanlayıcı kurallarının saf bir reducer içinde toplanması, tek ödül hesabı ve `localStorage` sürüm geçişi (migration) yapısının planlanması.
2. **Katmanlı 2B çizim ve hareket:** Referans pembe kedi çiziminden esinlenen SVG katmanlarının (masa, dizüstü, klavye tuşları, oturan ve yürüyen Pati) ve adım hızıyla uyumlu gezinme mantığının oluşturulması.
3. **Otomatik test ve görsel doğrulama:** Kenar durumları (tekrarlanan tikler, bozuk JSON, 4. oturumda uzun mola, kapalıyken biten oturum, hızlı besleme tıklamaları) kapsayan birim testlerinin ve masaüstü/mobil ekran görüntüsü doğrulamasının yazılması.
4. **Hata ayıklama ve görsel inceleme:** Gerçek tarayıcı ekran görüntülerinin incelenerek dönüş animasyonundaki yatay sıkışma hatasının, mobilde duyuru konumunun ve masaüstü kart yerleşiminin düzeltilmesi.

---

## Statik Yayınlama Adımları (GitHub, Vercel ve Netlify)

Proje tamamen statik dosya (`dist/`) ürettiği için sunucu kurulumu gerektirmez. Yayınlama işlemleri senin kendi hesaplarından şu adımlarla yapılabilir:

### 1. GitHub Deposuna Yükleme

```bash
git add .
git commit -m "Pati Molası ilk sürüm"
git branch -M main
git remote add origin https://github.com/<kullanici-adin>/pati-molasi.git
git push -u origin main
```

### 2. Vercel ile Yayınlama

1. [vercel.com](https://vercel.com) hesabına giriş yap ve **Add New… → Project** seçeneğini aç.
2. GitHub'daki `pati-molasi` deponu seç.
3. Framework Preset otomatik olarak **Vite** algılanır (Build Command: `npm run build`, Output Directory: `dist`).
4. **Deploy** düğmesine bas. Her `git push` işleminde site otomatik güncellenir.

### 3. Netlify ile Yayınlama

Projede hazır bir [`netlify.toml`](./netlify.toml) dosyası bulunur (`command = "npm run build"`, `publish = "dist"`).

1. [app.netlify.com](https://app.netlify.com) hesabına giriş yap ve **Add new site → Import an existing project** seç.
2. GitHub'dan `pati-molasi` deponu bağla.
3. Ayarlar `netlify.toml` üzerinden otomatik dolar; **Deploy site** düğmesine bas.
