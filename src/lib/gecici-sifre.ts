/**
 * Geçici şifre ile hızlı üyelik.
 *
 * Akış:
 *   1. Kullanıcı tek form doldurur: ad, soyad, telefon (+ sözleşme onayı).
 *   2. Sistem geçici şifre üretir, SMS ile yollar.
 *   3. Kullanıcı geçici şifreyle girer; sistem şifre yenilemeye zorlar.
 *      O ekranda e-posta ve doğum yılı zorunludur.
 *   4. Sonraki girişler: telefon veya e-posta + kendi şifresi.
 *
 * Ayrı bir doğrulama kodu adımı YOKTUR: SMS'e gelen geçici şifreyi
 * girebilen kişi numaranın sahibidir, doğrulama orada olur.
 */

/** Karışması kolay karakterler (0/O, 1/I/l) dışarıda — SMS'ten elle yazılıyor. */
const ALFABE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** 8 haneli geçici şifre üretir. */
export function geciciSifreUret(): string {
  const bytes = new Uint8Array(8)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => ALFABE[b % ALFABE.length]).join('')
}

/** 05XX… / 5XX… / +90… → +90XXXXXXXXXX. Geçersizse null. */
export function telefonE164(ham: string): string | null {
  const d = (ham ?? '').replace(/\D/g, '').replace(/^90/, '').replace(/^0/, '')
  if (d.length !== 10 || !d.startsWith('5')) return null
  return '+90' + d
}

/** Yeni üye — sadece üyelik. */
export function smsHosgeldin(p: { ad: string; sifre: string }): string {
  return `Merhaba ${p.ad}, Estelongy hesabiniz hazir. Gecici sifreniz: ${p.sifre} `
    + `Ilk girisde yeni sifrenizi belirleyeceksiniz.`
}

/** Yeni üye + randevu talebi aynı anda. */
export function smsHosgeldinRandevu(p: {
  ad: string
  sifre: string
  klinik: string
  neZaman: string
}): string {
  return `Merhaba ${p.ad}, ${p.klinik} icin ${p.neZaman} randevu talebiniz alindi. `
    + `Klinik onayladiginda bilgilendirileceksiniz. `
    + `Estelongy gecici sifreniz: ${p.sifre} — ilk girisde yenileyeceksiniz.`
}
