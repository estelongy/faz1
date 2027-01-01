/**
 * Klinik metinlerini display icin temizler — kullanici girdisi her zaman
 * dogru capitalize / noktalama ile gelmiyor. Display tarafinda normalize
 * ediyoruz.
 */

const TITLE_PREFIXES = new Set(['dr', 'doç', 'doc', 'op', 'prof', 'uzm', 'asst'])

/**
 * "dr kanuni Sultan Süleyman" -> "Dr. Kanuni Sultan Süleyman"
 * "uzm dr ahmet" -> "Uzm. Dr. Ahmet"
 * "ESTELONGY KLINIK" -> "Estelongy Klinik"
 */
export function formatClinicName(raw: string | null | undefined): string {
  if (!raw) return ''
  const words = raw.trim().split(/\s+/).filter(Boolean)
  return words
    .map((word, i) => {
      // Noktayi ayikla
      const stripped = word.replace(/\.+$/, '')
      const lower = stripped.toLocaleLowerCase('tr-TR')
      // Bilinen unvan prefix'lerini Title. formatina cevir
      if (i < 3 && TITLE_PREFIXES.has(lower)) {
        return capitalizeTr(stripped) + '.'
      }
      // Tum harfler buyukse veya tum harfler kucukse normalize et
      if (word === word.toLocaleUpperCase('tr-TR') || word === word.toLocaleLowerCase('tr-TR')) {
        return capitalizeTr(stripped)
      }
      return word
    })
    .join(' ')
}

function capitalizeTr(s: string): string {
  if (!s) return s
  return s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1).toLocaleLowerCase('tr-TR')
}

/**
 * "Medikal Estetik" -> "MEDİKAL ESTETİK"
 * Kart eyebrow text icin — clinic_type'i caps yapar.
 */
export function formatClinicTypeEyebrow(raw: string | null | undefined): string {
  if (!raw) return ''
  return raw.toLocaleUpperCase('tr-TR')
}

/**
 * "İstanbul, Beylikdüzü" -> aynisi (zaten dogru)
 * Konum'u temizle: virgul aralarinda tek bosluk, yanlis caps duzelt.
 */
export function formatLocation(raw: string | null | undefined): string {
  if (!raw) return ''
  return raw
    .split(',')
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => {
      // Tum harfler buyuk veya tum harfler kucukse normalize et
      if (p === p.toLocaleUpperCase('tr-TR') || p === p.toLocaleLowerCase('tr-TR')) {
        return p.split(' ').map(w => capitalizeTr(w)).join(' ')
      }
      return p
    })
    .join(', ')
}

/**
 * Hasta adini "Isim Soyisim" standardina cevirir.
 *
 * Girdi nasil olursa olsun ("MEHMET ALPTEKIN", "dilek yaz", "HaTiCe")
 * her kelimenin ilk harfi buyuk, gerisi kucuk olur. Turkce harf
 * kurallari gecerlidir: i→İ, ı→I (Irmak, İsmail).
 *
 * Tire ve nokta da ayirici sayilir: "ayse-nur" → "Ayse-Nur",
 * "dr.mehmet" → "Dr.Mehmet". Coklu bosluk teke iner.
 *
 * Hem kayit sirasinda (actions.ts) hem gosterirken kullanilir.
 */
export function adStandart(ham: string): string {
  return ham
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('tr-TR')
    .split(/([ \-.])/)
    .map(p =>
      !p || /^[ \-.]$/.test(p)
        ? p
        : p.charAt(0).toLocaleUpperCase('tr-TR') + p.slice(1),
    )
    .join('')
}

/* ────────────────────────────────────────────────────────────────
   TELEFON — tek standart: +90 (5xx)-xxx xx xx

   Veritabaninda 142 telefonun 97'si standart disiydi (olculdu):
   basta 0 olanlar, +90 onekliler, "." ve "1111111" gibi sahteler.
   Artik tek bicim: 10 hane, basta 5.

   Yabanci numara "+" ile baslar ve serbesttir (ornek: +44 7348
   380993) — maske uygulanmaz, sadece sakli tutulur.
   ──────────────────────────────────────────────────────────────── */

/** Numara yabanci mi (kullanici "+" ile yazmis, +90 degil)? */
export function yabanciTel(ham: string): boolean {
  const t = ham.trim()
  if (!t.startsWith('+')) return false
  return !/^\+90/.test(t.replace(/\s/g, ''))
}

/**
 * Turkiye cep numarasini 10 haneye indirger: "5xxxxxxxxx".
 * Gecersizse null. Kabul ettikleri:
 *   "0555 123 45 67" / "+90 555 123 45 67" / "(555)-123 45 67"
 */
export function telHane(ham: string): string | null {
  let r = ham.replace(/\D/g, '')
  if (r.startsWith('90') && r.length === 12) r = r.slice(2)
  if (r.startsWith('0') && r.length === 11) r = r.slice(1)
  if (r.length !== 10) return null
  if (!r.startsWith('5')) return null   // TR cep: 5 ile baslar
  return r
}

/** Ekranda/kayitta gorunen bicim: "(555)-123 45 67" */
export function telBicim(hane: string): string {
  return `(${hane.slice(0, 3)})-${hane.slice(3, 6)} ${hane.slice(6, 8)} ${hane.slice(8, 10)}`
}

/**
 * Kayda giden deger. Yabanci numara oldugu gibi saklanir,
 * Turkiye numarasi "+90 (555)-123 45 67" olur.
 * Gecersizse null doner — cagiran taraf reddeder.
 */
export function telStandart(ham: string): string | null {
  const t = ham.trim()
  if (!t) return null
  if (yabanciTel(t)) return t.replace(/\s+/g, ' ')
  const hane = telHane(t)
  return hane ? `+90 ${telBicim(hane)}` : null
}

/** Yazarken maske: kullanici rakam girdikce "(555)-123 45 67" kurar. */
export function telMaske(ham: string): string {
  const r = ham.replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '').slice(0, 10)
  if (!r) return ''
  if (r.length <= 3) return `(${r}`
  if (r.length <= 6) return `(${r.slice(0, 3)})-${r.slice(3)}`
  if (r.length <= 8) return `(${r.slice(0, 3)})-${r.slice(3, 6)} ${r.slice(6)}`
  return `(${r.slice(0, 3)})-${r.slice(3, 6)} ${r.slice(6, 8)} ${r.slice(8)}`
}
