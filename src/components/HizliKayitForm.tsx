'use client'

import { useState } from 'react'
import SafeLink from '@/components/SafeLink'

export type HizliKayitTaslak = {
  /** SMS metni için okunur bilgi */
  klinik: string
  neZaman: string
  /** Randevu kaydı için — verilirse kayıtla birlikte randevu oluşturulur */
  clinicId?: string
  dateTime?: string
  notes?: string
}

type Props = {
  /** Randevu akışından geliyorsa SMS'e randevu bilgisi de eklenir. */
  taslak?: HizliKayitTaslak
  /** Kullanıcı hangi galaksiden kaydoldu. */
  galaxy?: string
  /** Kayıt tamamlanınca (SMS gitti) çağrılır. */
  onBasarili: (telefon: string) => void
  /** "Zaten üyeyim" bağlantısına basılırsa. */
  onGirisIstendi?: () => void
  gonderButonu?: string
}

const inputCls =
  'w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-white ' +
  'placeholder-slate-500 focus:outline-none focus:border-violet-500 transition-colors'

export default function HizliKayitForm({
  taslak,
  galaxy = 'default',
  onBasarili,
  onGirisIstendi,
  gonderButonu = 'Devam Et',
}: Props) {
  const [ad, setAd] = useState('')
  const [soyad, setSoyad] = useState('')
  const [telefon, setTelefon] = useState('')
  const [onay, setOnay] = useState(false)
  const [yukleniyor, setYukleniyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [kayitliUyarisi, setKayitliUyarisi] = useState(false)

  async function gonder() {
    setHata(null)
    setKayitliUyarisi(false)

    if (!ad.trim()) return setHata('Adınızı girin.')
    if (!soyad.trim()) return setHata('Soyadınızı girin.')
    if (telefon.replace(/\D/g, '').length < 10) return setHata('Geçerli bir telefon numarası girin.')
    if (!onay) return setHata('Devam etmek için sözleşmeleri onaylamanız gerekiyor.')

    setYukleniyor(true)
    try {
      const res = await fetch('/api/hizli-kayit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: ad,
          last_name: soyad,
          phone: telefon,
          sozlesme: true,
          signup_source: galaxy,
          taslak,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setHata(json.error ?? 'Kayıt tamamlanamadı.')
        if (json.kayitli) setKayitliUyarisi(true)
        return
      }
      onBasarili(telefon)
    } catch {
      setHata('Ağ hatası. Lütfen tekrar deneyin.')
    } finally {
      setYukleniyor(false)
    }
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 mb-3">
        <input
          type="text" value={ad} onChange={e => setAd(e.target.value)}
          placeholder="Ad *" autoComplete="given-name" className={inputCls} autoFocus
        />
        <input
          type="text" value={soyad} onChange={e => setSoyad(e.target.value)}
          placeholder="Soyad *" autoComplete="family-name" className={inputCls}
        />
      </div>

      <input
        type="tel" value={telefon} onChange={e => setTelefon(e.target.value)}
        placeholder="05XX XXX XX XX *" autoComplete="tel" className={`${inputCls} mb-3`}
        onKeyDown={e => e.key === 'Enter' && gonder()}
      />

      <label className="flex items-start gap-2 mb-4 cursor-pointer">
        <input
          type="checkbox" checked={onay} onChange={e => setOnay(e.target.checked)}
          className="mt-1 w-4 h-4 accent-violet-500 shrink-0"
        />
        <span className="text-slate-400 text-sm">
          <SafeLink href="/hakkinda/sozlesme" target="_blank" className="text-violet-400 hover:underline">Üyelik Sözleşmesi</SafeLink>
          &apos;ni ve{' '}
          <SafeLink href="/hakkinda/aydinlatma" target="_blank" className="text-violet-400 hover:underline">Hasta Aydınlatma Metni</SafeLink>
          &apos;ni okudum, kabul ediyorum.
        </span>
      </label>

      {hata && (
        <div className="mb-3">
          <p className="text-red-400 text-sm">{hata}</p>
          {kayitliUyarisi && onGirisIstendi && (
            <button onClick={onGirisIstendi} className="mt-1 text-violet-400 hover:underline text-sm">
              Giriş ekranına git →
            </button>
          )}
        </div>
      )}

      <button
        onClick={gonder}
        disabled={yukleniyor}
        className="w-full py-3 bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold rounded-xl disabled:opacity-50 transition-opacity"
      >
        {yukleniyor ? 'Gönderiliyor…' : gonderButonu}
      </button>

      <p className="mt-3 text-slate-500 text-sm text-center">
        Giriş şifreniz SMS ile gelecek.
      </p>
    </div>
  )
}
