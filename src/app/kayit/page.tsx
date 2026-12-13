'use client'

import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { GALAXY_THEMES, resolveGalaxy, type Galaxy } from '@/lib/galaxy-themes'

import SafeLink from '@/components/SafeLink'
type Step = 'form' | 'smsGitti'

function KayitInner() {
  const searchParams = useSearchParams()
  const galaxy: Galaxy = resolveGalaxy(searchParams.get('g'))
  const t = GALAXY_THEMES[galaxy]

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName]   = useState('')
  const [phone, setPhone]         = useState('')
  const [agreed, setAgreed]       = useState(false)
  const [refCode, setRefCode]     = useState('')

  // URL ?ref=XXX veya cookie 'estelongy_ref' otomatik doldur
  useEffect(() => {
    const fromUrl = searchParams.get('ref')
    if (fromUrl) {
      setRefCode(fromUrl.toUpperCase())
      return
    }
    const m = document.cookie.match(/(?:^|;\s*)estelongy_ref=([^;]+)/)
    if (m) setRefCode(decodeURIComponent(m[1]).toUpperCase())
  }, [searchParams])

  const [step, setStep]       = useState<Step>('form')
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState<string | null>(null)

  // OTP state — sadece doğrulanacak telefon


  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!firstName.trim() || !lastName.trim()) {
      setError('Ad ve soyad zorunludur.')
      return
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Geçerli bir telefon numarası girin.')
      return
    }
    if (!agreed) {
      setError('Devam etmek için sözleşmeyi onaylamanız gerekiyor.')
      return
    }

    // Hesap gecici sifreyle acilir, sifre SMS ile gider. E-posta, dogum yili
    // ve kalici sifre ilk giriste /sifre-yenile ekraninda alinir.
    setLoading(true)
    try {
      const res = await fetch('/api/hizli-kayit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          phone,
          sozlesme: true,
          signup_source: galaxy,
          referral_code: refCode.trim() || undefined,
        }),
      })
      const result = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(result.error || 'Hesap oluşturulamadı.')
        return
      }
      setStep('smsGitti')
    } catch {
      setError('Ağ hatası. Lütfen tekrar deneyin.')
    } finally {
      setLoading(false)
    }
  }


  // ─── Ortak class şablonları ──────────────────────────────────────────
  const inputCls = `w-full px-4 py-3 ${t.inputBg} border ${t.inputBorder} rounded-xl ${t.inputText} ${t.inputPlaceholder} focus:outline-none ${t.inputFocus} transition-colors`
  const labelCls = `block text-sm ${t.labelText} mb-2`
  const errorBoxCls = `p-3 ${t.errorBg} border ${t.errorBorder} rounded-xl ${t.errorText} text-sm`
  const homeHref = galaxy === 'default' ? '/' : `/${galaxy}`
  const homeLabel = galaxy === 'default' ? 'Anasayfa' : t.name

  // ─── SMS OTP Doğrulama Ekranı ─────────────────────────────────────────
  // ─── SMS Gönderildi Ekranı ───────────────────────────────────────────
  if (step === 'smsGitti') return (
    <main className={`min-h-screen bg-gradient-to-b ${t.bgFrom} ${t.bgVia} ${t.bgTo} flex items-center justify-center p-4`}>
      <div className="w-full max-w-md">
        <div className={`${t.cardBg} backdrop-blur-sm rounded-2xl p-8 border ${t.cardBorder} shadow-xl text-center`}>
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-emerald-500/15 flex items-center justify-center">
            <svg className="w-7 h-7 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h1 className={`text-xl font-bold ${t.headingText} mb-2`}>Hesabın hazır</h1>
          <p className={`${t.mutedText} text-sm mb-6`}>
            Giriş şifreni <span className={t.headingText}>+90 {phone}</span> numarasına SMS ile gönderdik.
            İlk girişinde kendi şifreni belirleyeceksin.
          </p>
          <SafeLink
            href={`/giris${galaxy !== 'default' ? `?g=${galaxy}` : ''}`}
            className={`block w-full py-3.5 rounded-xl font-semibold text-center bg-gradient-to-r ${t.buttonGradient} ${t.buttonHover} ${t.buttonText} shadow-lg transition-all`}
          >
            Giriş Yap
          </SafeLink>
        </div>
      </div>
    </main>
  )

  return (
    <main className={`min-h-screen bg-gradient-to-b ${t.bgFrom} ${t.bgVia} ${t.bgTo} flex items-center justify-center p-4`}>
      <div className="w-full max-w-md">
        <Link href={homeHref}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 mb-8 rounded-lg border ${t.cardBorder} ${t.backLinkHover} ${t.backLinkText} text-sm font-medium transition-colors`}>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          {homeLabel}
        </Link>

        <div className={`${t.cardBg} ${t.mode === 'dark' ? 'backdrop-blur-sm' : ''} rounded-2xl p-6 sm:p-8 border ${t.cardBorder} shadow-xl`}>
          <div className="text-center mb-6 sm:mb-8">
            <div className={`w-14 h-14 sm:w-16 sm:h-16 mx-auto bg-gradient-to-br ${t.iconGradient} rounded-xl flex items-center justify-center mb-4 shadow-lg`}>
              {/* DNA helix ikonu — yıldız metaforu yasak */}
              <svg className={`w-7 h-7 sm:w-8 sm:h-8 ${t.iconColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
                <path strokeLinecap="round" d="M6 3c4 4 8 6 12 9-4 3-8 5-12 9" />
                <path strokeLinecap="round" d="M18 3c-4 4-8 6-12 9 4 3 8 5 12 9" />
                <path strokeLinecap="round" d="M8 7h8M7 12h10M8 17h8" />
              </svg>
            </div>
            <h1 className={`text-2xl font-bold ${t.headingText}`}>Hesap Oluştur</h1>
            <p className={`${t.mutedText} text-sm mt-1`}>{t.subline}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Ad / Soyad */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Ad <span className="text-red-500">*</span></label>
                <input type="text" required value={firstName} onChange={e => setFirstName(e.target.value)}
                  placeholder="Adınız" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Soyad <span className="text-red-500">*</span></label>
                <input type="text" required value={lastName} onChange={e => setLastName(e.target.value)}
                  placeholder="Soyadınız" className={inputCls} />
              </div>
            </div>

            {/* Telefon */}
            <div>
              <label className={labelCls}>Telefon <span className="text-red-500">*</span></label>
              <div className="flex gap-2">
                <div className={`flex items-center gap-1.5 px-3 ${t.inputBg} border ${t.inputBorder} rounded-xl ${t.inputText} text-sm shrink-0 select-none`}>
                  🇹🇷 <span>+90</span>
                </div>
                <input type="tel" required value={phone}
                  onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="5xx xxx xx xx" className={`flex-1 ${inputCls}`} />
              </div>
            </div>

            {/* E-posta, doğum yılı ve şifre ilk girişte alınır:
                hesap geçici şifreyle açılır, şifre SMS ile gider. */}

            {/* Referans kodu (opsiyonel) */}
            <div>
              <label className={labelCls}>
                Referans Kodu <span className={`${t.strengthText} text-sm`}>(opsiyonel)</span>
              </label>
              <input type="text" value={refCode}
                onChange={e => setRefCode(e.target.value.toUpperCase().replace(/\s/g, '').slice(0, 12))}
                placeholder="Bir arkadaşın kodu varsa girin"
                className={`${inputCls} uppercase tracking-wider`} />
              {refCode && (
                <p className={`${t.accent} text-sm mt-1.5 opacity-90`}>✨ Referans kodun arkadaşına +10 puan kazandıracak</p>
              )}
            </div>

            {/* Sözleşme */}
            <div className="space-y-3 pt-1">
              <label className="flex items-start gap-3 cursor-pointer group">
                <div className="relative mt-0.5 shrink-0">
                  <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} className="sr-only" />
                  <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                    agreed ? t.checkboxBg : t.checkboxIdleBorder
                  }`}>
                    {agreed && (
                      <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                  </div>
                </div>
                <span className={`${t.mutedText} text-sm leading-relaxed`}>
                  <Link href="/hakkinda/sozlesme" target="_blank" className={`${t.accent} ${t.accentHover} underline`}>Üyelik Sözleşmesi</Link>&apos;ni ve{' '}
                  <Link href="/hakkinda/aydinlatma" target="_blank" className={`${t.accent} ${t.accentHover} underline`}>Hasta Aydınlatma Metni</Link>&apos;ni okudum, kabul ediyorum.
                </span>
              </label>
            </div>

            {error && <div className={errorBoxCls}>{error}</div>}

            <button type="submit" disabled={loading || !agreed}
              className={`w-full py-3.5 bg-gradient-to-r ${t.buttonGradient} ${t.buttonHover} disabled:opacity-40 disabled:cursor-not-allowed ${t.buttonText} font-semibold rounded-xl transition-all mt-2 shadow-lg`}>
              {loading ? 'SMS Gönderiliyor...' : 'Kayıt Ol'}
            </button>
          </form>

          <p className={`mt-6 text-center ${t.mutedText} text-sm`}>
            Zaten hesabınız var mı?{' '}
            <SafeLink href={`/giris${galaxy !== 'default' ? `?g=${galaxy}` : ''}`} className={`${t.accent} ${t.accentHover} font-medium`}>Giriş yapın</SafeLink>
          </p>
        </div>
      </div>
    </main>
  )
}

export default function KayitPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-slate-900" />}>
      <KayitInner />
    </Suspense>
  )
}
