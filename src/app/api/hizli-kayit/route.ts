import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/service'
import { checkSignupRateLimit } from '@/lib/signup-policy'
import { sendInfoSms } from '@/lib/netgsm'
import {
  geciciSifreUret,
  telefonE164,
  smsHosgeldin,
  smsHosgeldinRandevu,
} from '@/lib/gecici-sifre'

/**
 * Hızlı üyelik: ad + soyad + telefon. E-posta ve şifre sorulmaz.
 *
 * Hesap geçici şifreyle açılır, şifre SMS ile gider. Kullanıcı ilk girişte
 * şifresini yeniler; e-posta ve doğum yılı o ekranda zorunludur
 * (profiles.must_change_password bayrağı yönlendirir).
 *
 * Numara zaten kayıtlıysa yeni hesap AÇILMAZ ve şifre sıfırlanmaz —
 * aksi halde biri başkasının numarasını yazıp hesabını ele geçirebilirdi.
 */
export async function POST(req: NextRequest) {
  try {
    const rl = await checkSignupRateLimit(req.headers)
    if (!rl.ok) {
      return NextResponse.json(
        { error: rl.reason },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfter) } },
      )
    }

    const { first_name, last_name, phone, signup_source, sozlesme, taslak, referral_code } = await req.json()

    if (!first_name?.trim()) {
      return NextResponse.json({ error: 'Ad zorunludur.' }, { status: 400 })
    }
    if (!last_name?.trim()) {
      return NextResponse.json({ error: 'Soyad zorunludur.' }, { status: 400 })
    }
    if (sozlesme !== true) {
      return NextResponse.json({ error: 'Sözleşme ve KVKK onayı gereklidir.' }, { status: 400 })
    }
    const e164 = telefonE164(phone)
    if (!e164) {
      return NextResponse.json({ error: 'Geçerli bir telefon numarası girin.' }, { status: 400 })
    }

    const admin = createServiceClient()
    const adSoyad = `${first_name.trim()} ${last_name.trim()}`

    // Numara kayıtlı mı?
    const { data: mevcut } = await admin
      .from('profiles')
      .select('id')
      .eq('phone', e164)
      .maybeSingle()

    if (mevcut) {
      return NextResponse.json(
        {
          error: 'Bu numara zaten kayıtlı. Şifrenizle giriş yapın.',
          kayitli: true,
        },
        { status: 409 },
      )
    }

    const sifre = geciciSifreUret()

    const { data, error } = await admin.auth.admin.createUser({
      phone: e164,
      password: sifre,
      phone_confirm: true,
      user_metadata: {
        full_name: adSoyad,
        first_name: first_name.trim(),
        last_name: last_name.trim(),
        phone: e164,
        // Middleware bunu okur: her istekte veritabanina gitmemek icin.
        must_change_password: true,
      },
    })

    if (error || !data.user) {
      const kayitliMi = error?.message?.includes('registered')
      return NextResponse.json(
        {
          error: kayitliMi
            ? 'Bu numara zaten kayıtlı. Şifrenizle giriş yapın.'
            : (error?.message ?? 'Hesap oluşturulamadı.'),
          kayitli: kayitliMi,
        },
        { status: kayitliMi ? 409 : 400 },
      )
    }

    const VALID_SOURCES = ['biyoage', 'esteklinik', 'estestore', 'default']
    const profilGuncelleme: Record<string, unknown> = {
      phone: e164,
      phone_verified: true,
      must_change_password: true,
      ...(VALID_SOURCES.includes(signup_source) ? { signup_source } : {}),
    }

    // Referans kodu gecerliyse davet edeni isaretle.
    let referrerUserId: string | null = null
    if (typeof referral_code === 'string' && referral_code.trim()) {
      const { data: refRow } = await admin
        .from('referral_codes')
        .select('user_id')
        .eq('code', referral_code.trim().toUpperCase())
        .maybeSingle()
      if (refRow && refRow.user_id !== data.user.id) {
        referrerUserId = refRow.user_id as string
        profilGuncelleme.referred_by = referrerUserId
      }
    }

    await admin.from('profiles').update(profilGuncelleme).eq('id', data.user.id)

    if (referrerUserId) {
      try {
        await admin.rpc('adjust_points', {
          p_user_id: referrerUserId,
          p_amount: 10,
          p_type: 'referral_signup',
          p_reference_type: 'profile',
          p_reference_id: data.user.id,
          p_description: `Yeni üye kaydı: ${adSoyad}`,
        })
      } catch (refErr) {
        console.error('[hizli-kayit] Referans bonusu hatasi:', refErr)
      }
    }

    // Randevu taslagi geldiyse randevuyu burada olustur: kullanicinin
    // henuz oturumu yok (giris gecici sifreyle, SMS'ten sonra olacak).
    let randevuId: string | null = null
    if (taslak?.clinicId && taslak?.dateTime) {
      const { data: appt, error: apptErr } = await admin
        .from('appointments')
        .insert({
          user_id: data.user.id,
          clinic_id: String(taslak.clinicId),
          appointment_date: String(taslak.dateTime),
          status: 'pending',          // klinik onayi bekler
          notes: taslak.notes ? String(taslak.notes) : null,
        })
        .select('id')
        .single()
      if (apptErr) {
        console.error('[hizli-kayit] randevu olusturulamadi:', apptErr)
      } else {
        randevuId = appt.id
        const { notifyClinicNewAppointment } = await import('@/lib/clinic-notifications')
        notifyClinicNewAppointment(appt.id).catch(e =>
          console.error('[hizli-kayit] klinik bildirimi hatasi:', e))
      }
    }

    // Gecici sifre YALNIZCA SMS ile gider; yanitta donmez.
    const randevu = randevuId && taslak?.klinik && taslak?.neZaman
      ? { klinik: String(taslak.klinik), neZaman: String(taslak.neZaman) }
      : undefined
    const sms = await sendInfoSms(
      e164,
      randevu
        ? smsHosgeldinRandevu({ ad: first_name.trim(), sifre, ...randevu })
        : smsHosgeldin({ ad: first_name.trim(), sifre }),
    )
    if (!sms.success) {
      console.error('[hizli-kayit] SMS gonderilemedi:', sms.error)
      return NextResponse.json(
        { error: 'Hesap açıldı ancak SMS gönderilemedi. Giriş ekranından şifre sıfırlayın.' },
        { status: 502 },
      )
    }

    return NextResponse.json({ ok: true, userId: data.user.id, randevuId })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Hata' },
      { status: 500 },
    )
  }
}
