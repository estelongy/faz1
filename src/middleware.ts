import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { isAdminOtpVerified } from '@/lib/admin-otp'
import { ESTESTORE_ACIK } from '@/lib/ozellik-bayraklari'

// Giriş gerektiren rotalar (prefix eşleşmesi)
// /randevu herkese açık — girişsiz kullanıcılar saat seçtikten sonra modal'dan email-OTP ile kaydolup onaylar
const PROTECTED = ['/panel', '/klinik/panel', '/satici/panel', '/admin', '/analiz', '/skor', '/test-skor']

// Giriş yapılmışsa erişilmemesi gereken rotalar (tam eşleşme)
const AUTH_ONLY = ['/giris', '/kayit', '/kurumsal/giris']

// Sadece admin rolüne açık rotalar (prefix eşleşmesi)
const ADMIN_ONLY = ['/formlestelongy', '/rehber/genclik-skoru-nasil-hesaplanir']

// Admin OTP zorunlu rotalar — buraya girmeden önce SMS doğrulanmalı
const ADMIN_OTP_REQUIRED = ['/admin']

// Korumalı route → hangi galaksinin giriş ekranı? (g param ile /giris galaksi-bilinçli
// boyanır; app içinde galaksisiz "çatı" temasına düşmeyi engeller.)
function galaxyForPath(p: string): string | null {
  if (p.startsWith('/analiz') || p.startsWith('/skor') || p.startsWith('/test-skor')) return 'biyoage'
  if (p.startsWith('/klinik/panel')) return 'esteklinik'
  if (p.startsWith('/satici/panel')) return 'estestore'
  if (p.startsWith('/panel')) return 'biyoage'
  return null // /admin → galaksi yok
}

/**
 * KANONIK ALAN ADI — tek adres kurali.
 *
 * Proje iki adresten aciliyordu: estelongy.com ve
 * estelongy-clean.vercel.app. Ikisi ayri origin oldugu icin CEREZ
 * PAYLASMIYORLAR: referansor SMS'teki linkten (estelongy.com) girip
 * dogrulaniyor, sonra kisayoldan (vercel.app) acinca cerez yok ve
 * sistem her seferinde yeniden SMS kodu istiyordu.
 *
 * Artik kanonik adres disindaki her istek 308 ile buraya tasiniyor.
 * Tek origin = tek cerez alani = bir kez dogrulama.
 *
 * Deger NEXT_PUBLIC_SITE_URL'den okunur (SMS linkleri de ayni kaynagi
 * kullanir, boylece ikisi asla ayrisamaz). Env yoksa yonlendirme hic
 * calismaz -- preview ve yerel gelistirme kirilmasin diye.
 */
const KANONIK_HOST = (() => {
  const u = process.env.NEXT_PUBLIC_SITE_URL
  if (!u) return null
  try { return new URL(u).host } catch { return null }
})()

function kanonikYonlendir(request: NextRequest): NextResponse | null {
  if (!KANONIK_HOST) return null
  const host = request.headers.get('host')
  if (!host || host === KANONIK_HOST) return null
  // Vercel'in anlik deploy adresleri (faz-1-xxxx.vercel.app) ve preview
  // dallari disarida: onlar bilerek ayri ortam, yonlendirilirse test
  // edilemezler. Yalniz kalici takma adlar tasinir.
  if (process.env.VERCEL_ENV !== 'production') return null

  const url = request.nextUrl.clone()
  url.host = KANONIK_HOST
  url.protocol = 'https:'
  url.port = ''
  return NextResponse.redirect(url, 308)
}

export async function middleware(request: NextRequest) {
  const kanonik = kanonikYonlendir(request)
  if (kanonik) return kanonik

  // EsteStore beklemede (ozellik-bayraklari.ts): bağlantılar gizli, adresi
  // elle yazan da ana sayfaya döner. Kod ve veri yerinde duruyor.
  if (!ESTESTORE_ACIK) {
    const yol = request.nextUrl.pathname
    if (yol.startsWith('/estestore') || yol.startsWith('/satici') ||
        yol.startsWith('/sepet') || yol.startsWith('/odeme')) {
      return NextResponse.redirect(new URL('/', request.url))
    }
  }

  let response = NextResponse.next({ request: { headers: request.headers } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Auth doğrulama: getUser() Supabase auth server'ına çağrı yapıp token'ı
  // gerçekten validate eder. getSession() sadece cookie'yi okur → stale
  // localStorage/cookie tutarsızlığı durumunda "vardır" deyip yanlış yön
  // verebilir (TOO_MANY_REDIRECTS loop sebebi).
  const { data: { user } } = await supabase.auth.getUser()
  const session = user ? { user } : null

  const { pathname } = request.nextUrl

  // Giriş yapılmamış → korumalı sayfaya erişim → /giris?next=<path>'e yönlendir
  const isProtected = PROTECTED.some(p => pathname.startsWith(p))
  if (!session && isProtected) {
    const url = request.nextUrl.clone()
    url.pathname = '/giris'
    url.searchParams.set('next', pathname)
    const g = galaxyForPath(pathname)
    if (g) url.searchParams.set('g', g)
    return NextResponse.redirect(url)
  }

  // Gecici sifreyle acilmis hesap: once /sifre-yenile. Orada yeni sifre,
  // e-posta ve dogum yili alinir. Bayrak user_metadata'da tutulur ki
  // her istekte veritabanina gidilmesin (sifre-yenile ekrani temizler).
  if (
    session &&
    (session.user.user_metadata as Record<string, unknown>)?.must_change_password === true &&
    !pathname.startsWith('/sifre-yenile') &&
    !pathname.startsWith('/cikis')
  ) {
    const url = request.nextUrl.clone()
    url.pathname = '/sifre-yenile'
    if (isProtected) url.searchParams.set('next', pathname)
    return NextResponse.redirect(url)
  }

  // Admin-only rotalar: giriş yok → /giris, admin değil → /panel
  const isAdminOnly = ADMIN_ONLY.some(p => pathname.startsWith(p))
  if (isAdminOnly) {
    if (!session) {
      const url = request.nextUrl.clone()
      url.pathname = '/giris'
      return NextResponse.redirect(url)
    }
    const role = (session.user.app_metadata as Record<string, string>)?.role
    if (role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = '/panel'
      return NextResponse.redirect(url)
    }
  }

  // /admin/* için admin rolü + ek SMS OTP zorunlu
  const isAdminOtpRequired = ADMIN_OTP_REQUIRED.some(p => pathname.startsWith(p))
  if (isAdminOtpRequired && session) {
    const role = (session.user.app_metadata as Record<string, string>)?.role
    if (role !== 'admin') {
      const url = request.nextUrl.clone()
      url.pathname = '/panel'
      return NextResponse.redirect(url)
    }
    // OTP doğrulanmış mı? (Upstash 30 dk TTL)
    const verified = await isAdminOtpVerified(session.user.id)
    if (!verified) {
      const url = request.nextUrl.clone()
      url.pathname = '/giris/admin-otp'
      url.searchParams.set('next', pathname)
      return NextResponse.redirect(url)
    }
  }

  // Giriş yapılmış → /giris veya /kayit → next varsa oraya, yoksa /panel'e yönlendir
  const isAuthOnly = AUTH_ONLY.includes(pathname)
  if (session && isAuthOnly) {
    const url = request.nextUrl.clone()
    const next = request.nextUrl.searchParams.get('next')
    url.pathname = (next && next.startsWith('/')) ? next : '/panel'
    url.search = ''
    return NextResponse.redirect(url)
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Şunları hariç tut:
     * - _next/static (static dosyalar)
     * - _next/image (resim optimizasyonu)
     * - favicon.ico
     * - public klasörü (png, jpg, svg, webp vs.)
     * - auth/callback (Supabase OAuth)
     */
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico)$|auth/callback).*)',
  ],
}
