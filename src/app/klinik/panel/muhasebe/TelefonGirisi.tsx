'use client'

import { useState } from 'react'
import { telMaske, telStandart, yabanciTel } from '@/lib/clinic-format'

/**
 * Telefon girişi — tek standart: +90 (5xx)-xxx xx xx
 *
 * Veritabanında 142 telefonun 97'si standart dışıydı (ölçüldü):
 * başta 0 olanlar, +90 önekliler, "." ve "1111111" gibi sahteler.
 * Her giriş noktası kendi başına davranıyordu.
 *
 * Çalışma biçimi:
 *   - Varsayılan: solda sabit "+90" etiketi, yanında kilitli maske.
 *     Kullanıcı rakam girdikçe "(555)-123 45 67" kendiliğinden kurulur.
 *   - Yabancı numara: başa "+" yazınca maske kalkar, serbest yazılır.
 *     ("+44 7348 380993" gibi — veritabanında örneği var.)
 *
 * Forma giden değer gizli input ile gider: Türkiye numarası
 * "+90 (555)-123 45 67", yabancı olduğu gibi. Geçersizse boş gider
 * ve sunucu tarafı reddeder (actions.ts).
 */
export default function TelefonGirisi({
  name, defaultValue = '', inputCls, required, placeholder = '(5xx)-xxx xx xx',
}: {
  name: string
  defaultValue?: string
  inputCls: string
  required?: boolean
  placeholder?: string
}) {
  // Gelen kayıt yabancıysa serbest modda başla.
  const basYabanci = yabanciTel(defaultValue)
  const [yabanci, setYabanci] = useState(basYabanci)
  const [deger, setDeger] = useState(
    basYabanci ? defaultValue : telMaske(defaultValue),
  )

  const standart = telStandart(deger)
  const doluAmaGecersiz = deger.trim().length > 0 && !standart

  function yaz(ham: string) {
    // Başa "+" → yabancı mod; silinince geri döner.
    if (ham.trim().startsWith('+')) {
      setYabanci(true)
      setDeger(ham)
      return
    }
    if (yabanci) setYabanci(false)
    setDeger(telMaske(ham))
  }

  return (
    <div className="min-w-0">
      <input type="hidden" name={name} value={standart ?? ''} />
      <div className="flex items-stretch min-w-0">
        {!yabanci && (
          <span className="shrink-0 flex items-center px-2 rounded-l-lg border border-r-0 border-slate-700
                           bg-slate-800/60 text-slate-300 text-sm font-semibold tabular-nums select-none">
            +90
          </span>
        )}
        <input
          value={deger}
          onChange={e => yaz(e.target.value)}
          type="tel"
          inputMode="tel"
          maxLength={yabanci ? 24 : 16}
          required={required}
          placeholder={yabanci ? '+44 7348 380993' : placeholder}
          autoComplete="tel"
          aria-label="Telefon"
          className={`${inputCls} min-w-0 ${yabanci ? '' : 'rounded-l-none'} ${
            doluAmaGecersiz ? 'border-rose-500/60' : ''
          }`}
        />
      </div>
      {doluAmaGecersiz && (
        <p className="mt-1 text-[11px] text-rose-300">
          {yabanci
            ? 'Ülke kodundan sonra numarayı yazın.'
            : '10 hane olmalı, 5 ile başlamalı. Yabancı numara için başa + koyun.'}
        </p>
      )}
    </div>
  )
}
