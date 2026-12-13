'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import HizliKayitForm from '@/components/HizliKayitForm'

export interface RandevuTaslak {
  clinicId: string
  clinicName: string
  dateTime: string   // ISO
  dayLabel: string   // kullanıcıya gösterilen
  timeLabel: string  // "10:30"
  notes: string
}

interface Props {
  taslak: RandevuTaslak
  onClose: () => void
  onSuccess: (appointmentId: string) => void
}

/**
 * Girişsiz kullanıcının randevu onayı.
 *
 * Tek form: ad + soyad + telefon + sözleşme onayı. Hesap geçici şifreyle
 * açılır, randevu aynı anda oluşturulur (durum: beklemede), SMS ile hem
 * randevu bilgisi hem geçici şifre gider. Kullanıcı ilk girişinde şifresini
 * yeniler; e-posta ve doğum yılı o ekranda istenir.
 *
 * Ayrı doğrulama kodu adımı yoktur: SMS'teki şifreyi girebilen kişi
 * numaranın sahibidir.
 */
export default function RandevuOnayModal({ taslak, onClose, onSuccess }: Props) {
  const router = useRouter()
  const [girisli, setGirisli] = useState<boolean | null>(null)
  const [olusturuluyor, setOlusturuluyor] = useState(false)
  const [hata, setHata] = useState<string | null>(null)
  const [smsGitti, setSmsGitti] = useState(false)

  useEffect(() => {
    function onEsc(e: KeyboardEvent) { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [onClose])

  useEffect(() => {
    createClient().auth.getUser().then(({ data: { user } }) => setGirisli(!!user))
  }, [])

  /** Zaten girişli kullanıcı: doğrudan randevu. */
  async function girisliRandevu() {
    setHata(null)
    setOlusturuluyor(true)
    try {
      const res = await fetch('/api/randevu/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clinicId: taslak.clinicId,
          dateTime: taslak.dateTime,
          notes:    taslak.notes,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Randevu oluşturulamadı')
      onSuccess(json.appointmentId)
    } catch (e) {
      setHata(e instanceof Error ? e.message : 'Hata')
    } finally {
      setOlusturuluyor(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}>
      <div className="w-full max-w-md bg-slate-900 rounded-2xl border border-slate-700 p-6"
        onClick={e => e.stopPropagation()}>

        {/* Özet bant */}
        <div className="mb-5 p-3 rounded-xl bg-slate-800/50 border border-slate-700 text-sm">
          <div className="text-slate-500 mb-1">Randevu</div>
          <div className="text-white font-semibold">{taslak.clinicName}</div>
          <div className="text-violet-400 mt-0.5">{taslak.dayLabel} · {taslak.timeLabel}</div>
        </div>

        {smsGitti ? (
          <>
            <h2 className="text-white text-xl font-bold mb-1">Talebin alındı</h2>
            <p className="text-slate-400 text-sm mb-5">
              {taslak.clinicName} onayladığında SMS ile bilgilendirileceksin.
              Giriş şifren de aynı mesajda — ilk girişinde kendi şifreni belirleyeceksin.
            </p>
            <button
              onClick={() => { onClose(); router.push('/giris') }}
              className="w-full py-3 bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold rounded-xl"
            >
              Giriş Ekranına Git
            </button>
            <button onClick={onClose} className="w-full py-2 mt-2 text-slate-400 hover:text-white text-sm">
              Kapat
            </button>
          </>
        ) : girisli === null ? (
          <p className="text-slate-400 text-sm py-4 text-center">Yükleniyor…</p>
        ) : girisli ? (
          <>
            <h2 className="text-white text-xl font-bold mb-1">Randevunu onayla</h2>
            <p className="text-slate-400 text-sm mb-5">
              Talebin kliniğe iletilecek. Klinik onayladığında haber vereceğiz.
            </p>
            {hata && <p className="text-red-400 text-sm mb-3">{hata}</p>}
            <button
              onClick={girisliRandevu}
              disabled={olusturuluyor}
              className="w-full py-3 bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold rounded-xl disabled:opacity-50"
            >
              {olusturuluyor ? 'Gönderiliyor…' : 'Randevu Talebi Gönder'}
            </button>
          </>
        ) : (
          <>
            <h2 className="text-white text-xl font-bold mb-1">Bilgilerini bırak</h2>
            <p className="text-slate-400 text-sm mb-5">
              Randevu talebin için adın ve telefonun yeterli.
            </p>
            <HizliKayitForm
              galaxy="esteklinik"
              gonderButonu="Randevu Talebi Gönder"
              taslak={{
                clinicId:  taslak.clinicId,
                dateTime:  taslak.dateTime,
                notes:     taslak.notes,
                klinik:    taslak.clinicName,
                neZaman:   `${taslak.dayLabel} ${taslak.timeLabel}`,
              }}
              onBasarili={() => setSmsGitti(true)}
              onGirisIstendi={() => { onClose(); router.push('/giris') }}
            />
          </>
        )}
      </div>
    </div>
  )
}
