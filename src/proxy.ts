import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { LOCALE_COOKIE, isLocale, locales, negotiateLocale } from "@/i18n/config";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";

// 1. Every page lives under /en, /kn or /hi. Visitors without a language in
//    the URL go to the one they chose before (cookie) or their browser's preference.
// 2. Refresh the Supabase session cookie once per navigation, so Server
//    Components always see a valid session.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const urlLocale = locales.find((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (!urlLocale) {
    const saved = request.cookies.get(LOCALE_COOKIE)?.value;
    const locale = isLocale(saved) ? saved : negotiateLocale(request.headers.get("accept-language"));
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });
  // Remember the language the member is using.
  if (request.cookies.get(LOCALE_COOKIE)?.value !== urlLocale) {
    response.cookies.set(LOCALE_COOKIE, urlLocale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }

  if (supabaseUrl && supabasePublishableKey && hasSupabaseCookie(request)) {
    const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          const locale = response.cookies.get(LOCALE_COOKIE);
          response = NextResponse.next({ request });
          if (locale) response.cookies.set(locale);
          for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
          for (const [key, val] of Object.entries(headers ?? {})) response.headers.set(key, val);
        },
      },
    });
    // Validates the token and refreshes it if needed. Do not trust it for authorization here;
    // pages check access again on the server and the database enforces row-level security.
    await supabase.auth.getClaims();
  }

  // Private pages must never be stored by the browser, the PWA or any shared cache.
  if (/^\/(en|kn|hi)\/(account|admin|sign-in|welcome)(\/|$)/.test(pathname)) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

function hasSupabaseCookie(request: NextRequest) {
  return request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
}

export const config = {
  // Skip Next.js internals, API routes, and files with an extension (icons, manifest, images).
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
