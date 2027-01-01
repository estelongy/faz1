'use client'

import { useState, useTransition } from 'react'
import { addPatientNote, removePatientNote } from './actions'
import type { PatientNoteRow } from './TekEkranKlinik'

/**
 * Takip notları tahtası — hasta kartının künye ile para sütunu
 * arasındaki boş alan.
 *
 * Tahta SABİT: künyenin tepesinden ("Bakiye kapalı" hizası) aksiyon
 * düğmelerinin altına kadar iner, o kadar. Açılmaz, kaymaz, kartı
 * büyütmez — sığmayan not görünmez.
 *
 * Kırmızı (tıbbi uyarı) hiç kalkmaz, ✕'i yoktur.
 * Sarı (hatırlatma) ✕ ile kalkar — kayıt silinmez, geçmişte kalır.
 */
export default function TakipNotlari({
  patientId, notlar,
}: { patientId: string; notlar: PatientNoteRow[] }) {
  const [yaziyor, setYaziyor] = useState(false)
  const [metin, setMetin] = useState('')
  const [tibbi, setTibbi] = useState(false)
  const [pending, start] = useTransition()

  // Kirmizi once, sonra hatirlatmalar (yeni ustte). Tahtaya 3 satir
  // siger; fazlasi zaten sunucuda kalkiyor (actions.ts TAHTA_SINIR).
  const sirali = [
    ...notlar.filter(n => n.kind === 'tibbi'),
    ...notlar.filter(n => n.kind === 'hatirlatma'),
  ].slice(0, 3)

  function kaydet() {
    const t = metin.trim()
    if (!t) { setYaziyor(false); return }
    const fd = new FormData()
    fd.set('body', t)
    fd.set('kind', tibbi ? 'tibbi' : 'hatirlatma')
    start(async () => {
      await addPatientNote(patientId, fd)
      setMetin(''); setTibbi(false); setYaziyor(false)
    })
  }

  return (
    /* absolute top-4 bottom-4 right-[150px] h-auto SABIT + overflow-hidden: tahta kunyenin tepesinden
       (Bakiye hizasi) aksiyon dugmelerinin altina kadar iner — o bos
       alanin tamami. Olculdu: 3 not 102px tutuyor, 142'de tasma yok
       ve alt hiza dugmelerle birebir. Kart bu tahta yuzunden buyumez. */
    <div className="hidden lg:flex flex-col absolute top-4 bottom-4 right-[150px] h-auto w-[300px] shrink-0 overflow-hidden
                    rounded-lg bg-slate-900/30 border border-slate-700/50 px-2 py-1.5">
      <div className="flex items-center justify-between shrink-0 mb-1">
        <span style={{ fontSize: '9px' }}
          className="font-bold uppercase tracking-[0.07em] text-slate-500">
          Takip Notları
        </span>
        <button type="button" onClick={() => { setYaziyor(v => !v); setMetin('') }}
          title={yaziyor ? 'Vazgeç' : 'Not ekle'}
          className="text-slate-400 hover:text-violet-300 text-base font-bold leading-none px-1">
          {yaziyor ? '×' : '+'}
        </button>
      </div>

      {yaziyor ? (
        <div className="flex flex-col gap-1">
          <input autoFocus value={metin} maxLength={200}
            onChange={e => setMetin(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') { e.preventDefault(); kaydet() }
              if (e.key === 'Escape') { setYaziyor(false); setMetin('') }
            }}
            placeholder="Not yaz, Enter…"
            style={{ fontSize: '11px' }}
            className="w-full rounded bg-slate-800 border border-slate-600 px-1.5 py-1 text-slate-100
                       placeholder:text-slate-500 focus:outline-none focus:border-violet-500" />
          <div className="flex items-center justify-between">
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={tibbi} onChange={e => setTibbi(e.target.checked)}
                className="w-3 h-3 accent-rose-500" />
              <span style={{ fontSize: '10px' }} className="text-rose-300 font-semibold">Tıbbi uyarı</span>
            </label>
            <button type="button" onClick={kaydet} disabled={pending}
              style={{ fontSize: '10px' }}
              className="font-bold px-2 py-0.5 rounded bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-50">
              {pending ? '…' : 'Ekle'}
            </button>
          </div>
        </div>
      ) : sirali.length === 0 ? (
        <p style={{ fontSize: '10px' }} className="text-slate-600">Not yok</p>
      ) : (
        <div className="flex flex-col gap-1">
          {sirali.map(n => (
            <div key={n.id}
              className={`flex items-center gap-1.5 rounded px-1.5 py-1 ${
                n.kind === 'tibbi'
                  ? 'bg-rose-950/60 border border-rose-800/70'
                  : 'bg-amber-950/50 border border-amber-800/60'}`}>
              <span style={{ fontSize: '10px' }}
                className={`min-w-0 flex-1 truncate leading-none ${
                  n.kind === 'tibbi' ? 'text-rose-200 font-semibold' : 'text-amber-200'}`}
                title={n.body}>
                {n.kind === 'tibbi' ? '⚠ ' : ''}{n.body}
              </span>
              {n.kind === 'hatirlatma' && (
                <button type="button"
                  onClick={() => start(async () => { await removePatientNote(n.id) })}
                  title="Notu kaldır (geçmişte kalır)"
                  style={{ fontSize: '10px' }}
                  className="shrink-0 text-amber-700 hover:text-amber-300 leading-none">✕</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
