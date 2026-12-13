'use client'

export const dynamic = 'force-dynamic'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

/**
 * Geçici şifreyle açılmış hesabın ilk girişi.
 *
 * Hızlı üyelikte (ad + soyad + telefon) hesap geçici şifreyle açılır ve
 * profiles.must_change_password = true işaretlenir. Middleware bu bayrağı
 * gören kullanıcıyı buraya yollar. Burada üç şey birden alınır:
 *   - yeni şifre  (geçici şifre SMS'te kaldı, kalıcı olamaz)
 *   - e-posta     (tek kurtarma kapısı; numara değişirse hesap yoksa gider)
 *   - doğum yılı  (skor yaşa göre normalize ediliyor)
 */
function SifreYenileIcerik() {
  const router = useRouter()
  const params = useSearchParams()
  const next = params.get('next') || '/panel'

  const [eposta, setEposta] = useState('')
  const [dogumYili, setDogumYili] = useState('')
  const [sifre, setSifre] = useState('')
  const [sifreTekrar, setSifreTekrar] = useState('')
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [hazir, setHazir] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.replace('/giris'); return }
      if (user.email) setEposta(user.email)
      setHazir(true)
    })
  }, [router])

  async function kaydet() {
    setHata(null)
    const yil = parseInt(dogumYili)
    const buYil = new Date().getFullYear()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta.trim())) {
      return setHata('Geçerli bir e-posta adresi girin.')
    }
    if (!dogumYili || isNaN(yil) || yil < 1900 || yil > buYil - 18) {
      return setHata('Geçerli bir doğum yılı girin (18 yaş ve üzeri).')
    }
    if (sifre.length < 8) {
      return setHata('Şifre en az 8 karakter olmalıdır.')
    }
    if (sifre !== sifreTekrar) {
      return setHata('Şifreler eşleşmiyor.')
    }

    setYukleniyor(true)
    try {
      const res = await fetch('/api/sifre-yenile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: eposta.trim().toLowerCase(),
          password: sifre,
          birth_year: yil,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setHata(json.error ?? 'Kaydedilemedi. Lütfen tekrar deneyin.')
        return
      }

      // Sifre sunucuda degisti: mevcut oturum eski kimlikle duruyor.
      // Yeni sifreyle tekrar giris yapip cerezleri tazeliyoruz.
      const supabase = createClient()
      await supabase.auth.signInWithPassword({
        email: eposta.trim().toLowerCase(),
        password: sifre,
      })

      router.replace(next)
      router.refresh()
    } catch {
      setHata('Beklenmeyen bir hata oldu.')
    } finally {
      setYukleniyor(false)
    }
  }

  if (!hazir) return null

  const inputCls =
    'w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white ' +
    'placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-colors'

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-900 to-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <h1 className="text-white text-2xl font-bold mb-1">Hesabını tamamla</h1>
        <p className="text-slate-400 text-sm mb-6">
          SMS ile gelen şifre geçiciydi. Kendi şifreni belirle ve hesabını güvenceye al.
        </p>

        <div className="space-y-3">
          <div>
            <label className="block text-slate-300 text-sm mb-1.5">E-posta</label>
            <input
              type="email" value={eposta} onChange={e => setEposta(e.target.value)}
              placeholder="ornek@email.com" autoComplete="email" className={inputCls} autoFocus
            />
            <p className="mt-1 text-slate-500 text-sm">
              Şifreni unutursan hesabını buradan kurtarırsın.
            </p>
          </div>

          <div>
            <label className="block text-slate-300 text-sm mb-1.5">Doğum yılı</label>
            <input
              type="number" value={dogumYili} onChange={e => setDogumYili(e.target.value)}
              placeholder={`örn. ${new Date().getFullYear() - 30}`}
              min={1900} max={new Date().getFullYear() - 18} className={inputCls}
            />
            <p className="mt-1 text-slate-500 text-sm">
              Skor yaşa göre hesaplanır.
            </p>
          </div>

          <div>
            <label className="block text-slate-300 text-sm mb-1.5">Yeni şifre</label>
            <input
              type="password" value={sifre} onChange={e => setSifre(e.target.value)}
              placeholder="En az 8 karakter" autoComplete="new-password" className={inputCls}
            />
          </div>

          <div>
            <label className="block text-slate-300 text-sm mb-1.5">Yeni şifre (tekrar)</label>
            <input
              type="password" value={sifreTekrar} onChange={e => setSifreTekrar(e.target.value)}
              placeholder="••••••••" autoComplete="new-password" className={inputCls}
              onKeyDown={e => e.key === 'Enter' && kaydet()}
            />
          </div>
        </div>

        {hata && <p className="text-red-400 text-sm mt-3">{hata}</p>}

        <button
          onClick={kaydet}
          disabled={yukleniyor}
          className="mt-5 w-full py-3 bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold rounded-xl disabled:opacity-50 transition-opacity"
        >
          {yukleniyor ? 'Kaydediliyor…' : 'Kaydet ve Devam Et'}
        </button>
      </div>
    </main>
  )
}

/** useSearchParams prerender sirasinda Suspense sinirı ister. */
export default function SifreYenilePage() {
  return (
    <Suspense fallback={null}>
      <SifreYenileIcerik />
    </Suspense>
  )
}
