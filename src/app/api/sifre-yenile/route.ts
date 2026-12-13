import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { validateEmail, validatePassword } from '@/lib/signup-policy'

/**
 * Geçici şifreyle açılmış hesabın ilk girişini tamamlar:
 * yeni şifre + e-posta + doğum yılı tek adımda yazılır.
 *
 * E-posta client'tan `updateUser({ email })` ile değiştirilseydi Supabase
 * doğrulama maili bekler ve kullanıcı bu ekranda takılırdı. Numara zaten
 * SMS ile doğrulanmış olduğu için e-postayı servis anahtarıyla doğrudan
 * yazıyoruz.
 */
export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Oturum yok' }, { status: 401 })
    }

    const { email, password, birth_year } = await req.json()

    const eposta = String(email ?? '').trim().toLowerCase()
    const epostaKontrol = validateEmail(eposta)
    if (!epostaKontrol.ok) {
      return NextResponse.json({ error: epostaKontrol.reason }, { status: 400 })
    }

    const sifreKontrol = validatePassword(String(password ?? ''))
    if (!sifreKontrol.ok) {
      return NextResponse.json({ error: sifreKontrol.reason }, { status: 400 })
    }

    const yil = Number(birth_year)
    const buYil = new Date().getFullYear()
    if (!Number.isInteger(yil) || yil < 1900 || yil > buYil - 18) {
      return NextResponse.json({ error: 'Geçerli bir doğum yılı girin (18 yaş ve üzeri).' }, { status: 400 })
    }

    const admin = createServiceClient()

    const { error: authErr } = await admin.auth.admin.updateUserById(user.id, {
      email: eposta,
      email_confirm: true,
      password: String(password),
      user_metadata: {
        ...(user.user_metadata as Record<string, unknown>),
        must_change_password: false,
      },
    })

    if (authErr) {
      const kayitli = authErr.message?.includes('registered') || authErr.message?.includes('already')
      return NextResponse.json(
        { error: kayitli ? 'Bu e-posta başka bir hesapta kayıtlı.' : 'Kaydedilemedi.' },
        { status: 400 },
      )
    }

    await admin
      .from('profiles')
      .update({ email: eposta, birth_year: yil, must_change_password: false })
      .eq('id', user.id)

    return NextResponse.json({ ok: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Hata' },
      { status: 500 },
    )
  }
}
