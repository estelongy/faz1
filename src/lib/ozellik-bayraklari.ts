/**
 * Özellik bayrakları — bir bölümü koda dokunmadan açıp kapatmak için.
 *
 * Niyet: beklemeye alınan bölümler SİLİNMEZ. Kod, veri, veritabanı yerinde
 * kalır; yalnızca kullanıcıya gösterilmez. Geri açmak tek satır.
 *
 * Bayraklar derleme anında okunur. Kapalı bölümün kodu ağaç silkelemeyle
 * pakete hiç girmez — yani çalışma anı maliyeti yok, paket de küçülür.
 *
 * Ortam değişkeniyle geçici olarak açılabilir (yerelde test için):
 *   ESTESTORE_ACIK=1 npm run dev
 */

/** Varsayılanı ortam değişkeni varsa ondan, yoksa koddan okur. */
function bayrak(ad: string, varsayilan: boolean): boolean {
  const deger = process.env[ad]
  if (deger === undefined || deger === '') return varsayilan
  return deger === '1' || deger.toLowerCase() === 'true'
}

/**
 * EsteStore (mağaza + satıcı paneli).
 *
 * 12 Aralık 2026 — master plan kararı: Estelongy ilk aşamada tek marka
 * olarak sahaya çıkıyor; mağaza kullanıcı tabanı oluşunca açılacak.
 * Kod, 64 ürün ve satıcı altyapısı yerinde duruyor.
 */
export const ESTESTORE_ACIK = bayrak('ESTESTORE_ACIK', false)
