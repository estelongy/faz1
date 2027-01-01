# Klinik Paneli — Düzen Referansı

Tek ekran muhasebe görünümünün ölçüleri ve kuralları.
**Bu ekranda bir şey değiştirmeden önce burayı oku.**

Dosyalar:
- `src/app/klinik/panel/layout.tsx` — panel kabuğu
- `src/app/klinik/panel/muhasebe/TekEkranKlinik.tsx` — ekranın kendisi
- `src/app/globals.css` — `@media (display-mode: standalone)` ve `@layer utilities`

---

## 1. DOM zinciri (en çok hata buradan çıktı)

```
main.klinik-panel-main
└── div.w-full.max-w-[1800px].mx-auto        ← SARMALAYICI (kolayca gözden kaçar)
    └── div.flex.flex-col.gap-4               ← ASIL KÖK
        ├── div.sticky.top-0                  ← üst araç çubuğu
        ├── div.flex.flex-wrap                ← hasta başlığı
        ├── div.grid.lg:grid-cols-[340px,1fr] ← GÖVDE (kaymaz)
        │   ├── div  ← SOL: gün akışı   (kendi içinde kayar)
        │   └── div  ← SAĞ: hasta kartı (kendi içinde kayar)
        └── div.sm:sticky.bottom-0            ← ALT ŞERİT
```

**Sarmalayıcı katman yüzünden `main > div` asıl kök DEĞİLDİR.**
Doğru seçici: `.klinik-panel-main > div > div`

---

## 1b. Adlandırma

Konuşurken kullanılan adlar:

| Ad | Nerede | Kodda |
|---|---|---|
| **Gün kartları** | Sol sütun, "Yapılan işlemler" altındaki hasta kutuları | `{/* GÜN KARTLARI */}` |
| **Gün akışı** | Sol sütunun tamamı | `.grid` ilk çocuk |
| **Hasta kartı** | Sağ sütunun tamamı | `.grid` ikinci çocuk |
| **Araç çubuğu** | Tarih + arama + Hastalar/Takvim şeridi | `.flex-wrap` |
| **Alt şerit** | Ekranın dibindeki özet satırı | `.sm:sticky.bottom-0` |

---

## 2. Ölçüler (1920×1030 ekranda, canlıdan ölçüldü)

| Ne | Değer |
|---|---|
| Üst başlık barı | 56 px (`h-14`) — standalone'da `.pwa-hide` ile gizli |
| Sol sütun | 340 px sabit |
| Sağ sütun | kalan (`1fr`) |
| Sütunlar arası boşluk | **16 px** (`gap-4`) |
| Alt şerit yüksekliği | 102 px |
| Gövde alt sınırı | = ekran yüksekliği (taşma yok) |
| Alt şerit boşluğu | 0 px (dibe oturur) |

---

## 3. Kaydırma kuralları

- **Sayfa kaymaz.** Kök `lg:h-[calc(100vh-5.5rem)]`, standalone'da CSS ile `100vh`.
- **Gövde (`.grid`) kaymaz** — `overflow: hidden`.
- **İki sütun ayrı ayrı kayar** — her biri `overflow-y: auto`.
- Fare hangi sütundaysa orası hareket eder.

---

## 4. Kaydırma çubuğu

Tarayıcının kendi çubuğu **gizli** (`scrollbar-width: none` + `::-webkit-scrollbar { width: 0 }`).
Yerine kendi çubuğumuz çiziliyor (`.scroll-cubuk`, JS konumlandırır).

| Özellik | Değer |
|---|---|
| Kalınlık | 8 px |
| Boy | 80 px **sabit** |
| Yer | Kartın dışında, iki kart arasındaki boşlukta (`right: -11px`) |
| Görünürlük | Yalnızca fare sağ kenara yaklaşınca (`.gorunur`) |
| İçeriğe etkisi | Yok — yer kaplamaz |

---

## 5. Tuzaklar — hepsi bizzat yaşandı

1. **`scrollbar-width: none` Chromium'da da çubuğu siler.**
   `::-webkit-scrollbar` kuralları devreye girmez. İkisi birlikte kullanılamaz.

2. **Çubuğun boyuna üst sınır konulamaz.**
   Tarayıcı boyu içerik oranına göre hesaplar; `min-height` alt sınırdır,
   `max-height` işlemez. Sabit boy isteniyorsa kendi çubuğunu çizeceksin.

3. **`sticky bottom-0` ekranın dibine sabitlenmeyi garanti etmez.**
   Kendi kaydırma kabına bağlıdır. Dibe oturması için flex'in doğal son
   parçası olmalı (`position: static; flex: 0 0 auto`).

4. **`html.is-app` Capacitor içindir, Windows PWA'da eklenmez.**
   Kurulu masaüstü uygulaması `@media (display-mode: standalone)` kullanır.

5. **`.klinik-panel-main { padding: 0.75rem !important }`** standalone'da
   gövdeyi taşırır; alt boşluğu sıfırlanmalı.

6. **Negatif kenar (`-mr-5`) sütunları üst üste bindirir.**
   16 px'lik boşluk -4 px'e düştü. Çubuk gizliyse gerek yok.

7. **`items-start` sütunları içerik boyuna kısaltır**, `h-full` dayanak
   bulamaz ve kaydırma oluşmaz. Ayrı kaydırma için `items-stretch` gerekir.

---

## 6. Değişiklik yapmadan önce

Tarayıcıda panele gir, konsola yapıştır:

```js
document.documentElement.classList.add('pwa-layout-test')  // standalone taklidi
const grid = document.querySelector('.klinik-panel-main > div > div > .grid')
const [sol, sag] = grid.children
console.table({
  bosluk: sag.getBoundingClientRect().left - sol.getBoundingClientRect().right,
  solKayar: sol.scrollHeight > sol.clientHeight + 2,
  sagKayar: sag.scrollHeight > sag.clientHeight + 2,
  sayfaKayar: document.documentElement.scrollHeight > innerHeight + 2,
})
```

`html.pwa-layout-test` sınıfı `globals.css` içinde tanımlı: standalone
kurallarının aynısını tarayıcıda uygular.

---

## 7. Çalışma kuralı — dayanaksız tahmin yasak

**Kurucunun talimatı (1 Ocak 2027): "bir daha dayanaksız tahmin etme".**

Bu ekranda iki saat kaybedildi çünkü ölçmeden konuşuldu.
Neler oldu:

- Kendi tarayıcımda ölçüp "düzeldi" dendi; kurucunun ekranında bozuktu.
  Ölçülen pencere boyutu onun penceresi değildi.
- Ekran görüntüsüne bakıp "çubuk kartın üstüne binmiş" dendi.
  Ölçüm bunu yalanlıyordu: kart 444'te bitiyor, çubuk dışarıda.
- Her turda sorulmadan bir şey eklendi: `-mr-3`, `-mr-4`,
  kalınlık 8→16→8. Hiçbiri istenmemişti.

### Kural

1. **Ölçmeden "düzeldi" deme.** Ölçüm yoksa "bilmiyorum" de.
2. **Ölçümü kurucunun pencere boyutunda yap.** Kendi varsayılanında değil.
3. **Ekran görüntüsünden sebep çıkarma.** Gördüğünü tarif et, sebebi ölç.
4. **İstenmeyen şeyi ekleme.** Kalınlık, boy, renk — sorulmadıysa dokunma.
5. **Ölçüm yorumla çelişiyorsa ölçüm doğrudur.**

### Ölçüm şablonu

```js
const grid = document.querySelector('.klinik-panel-main > div > div > .grid')
const [sol, sag] = grid.children
const sr = sol.getBoundingClientRect()
const kart = sol.querySelector(':scope > div').getBoundingClientRect()
console.table({
  ekran: innerWidth,
  kutu_genislik: Math.round(sr.width),      // 340 olmali
  kart_genislik: Math.round(kart.width),
  kutu_disi: Math.round(kart.right - sr.right),  // 0 olmali
  cubuk: sol.offsetWidth - sol.clientWidth,
})
```

## Punto tuzağı — panel yazıları ~3px büyütülmüş

`globals.css` (462-470) klinik panelindeki **tüm** yazı sınıflarını eziyor:

| Yazdığın | Ekranda görünen |
|---|---|
| `text-[10px]` | 13px |
| `text-[11px]` | 14px |
| `text-xs` | 15px |
| `text-sm` | **17px** |
| `text-base` | **19px** |
| `text-lg` | 21px |

Hepsi `!important`. Sonuçları:

- `text-base` yazıp "16px olur" sanma — 19 olur.
- `text-sm` zaten 17px; 17 istiyorsan sınıf değiştirme, zaten öyle.
- Sınıfla bu kuralı geçemezsin. Gerçekten farklı punto gerekiyorsa
  `style={{ fontSize: '11px' }}` gibi satır içi ver.

Bu yüzden ölçmeden punto yazma: `text-[11px]` yazdım, ekranda 14 çıktı.

## Kart boyları (ölçülmüş)

| Kart | Yükseklik | Nasıl |
|---|---|---|
| **Randevu kartı** | 104px sabit | `h-[104px] flex flex-col` + durum satırında `mt-auto` |
| **Gün kartı** | 66px sabit | aynı desen, `h-[66px]` |

Sabit yapılabilmesinin sebebi: içeriğin tamamı tek satır. Ad `truncate`,
işlem `truncate`, rozet+düğmeler tek satır, çok işlemli randevu `" + "`
ile birleşip tek satıra giriyor, gün kartında fazla işlem `+N` rozetinde.

Sabitlemeden önce hesapla: randevu kartı içeriği 92px (12px pay),
gün kartı 60px (6px pay).
