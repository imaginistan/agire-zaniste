/**
 * Agirê Zanistê — Open digital school for stateless and endangered languages
 * Copyright (C) 2026 Esat Kaya & Ahmet Argiş
 * Founded by Esat Kaya & Ahmet Argiş. This attribution notice must be preserved in all copies
 * and derivative works (AGPLv3 §7(b); see LICENSE-ADDITIONAL-TERMS.md).
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, accessCode, hasAccessCookie, isPublicPath } from "@/lib/access/access-code";
import { pathWithoutFolder } from "@/engine/levels";
import { localeFromAcceptLanguage } from "@/i18n/negotiate";

/**
 * Private test mode (only when ACCESS_CODE is set): visitors without the access
 * cookie are sent to /unlock, and every response tells search engines not to index.
 */
export async function proxy(request: NextRequest) {
  const code = accessCode();
  const { pathname, search } = request.nextUrl;
  if (code && !isPublicPath(pathname) && !(await hasAccessCookie(request.cookies.get(ACCESS_COOKIE)?.value, code))) {
    if (pathname.startsWith("/api/") || pathname.startsWith("/content/") || pathname === "/sw.js") {
      return new NextResponse("Private test version", { status: 401, headers: { "X-Robots-Tag": "noindex, nofollow" } });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/unlock";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  // Lesson addresses used to carry a folder (/tr/learn/ku-kurmanji/3-6/reng, /tr/learn/ku-kurmanji/3-6).
  // Links, bookmarks and saved pages made then lead to the same lesson and list now (permanent
  // redirect; the query and fragment stay). The rule is pathWithoutFolder in src/engine/levels.ts.
  const moved = pathWithoutFolder(pathname);
  if (moved) {
    const url = request.nextUrl.clone();
    url.pathname = moved;
    const redirect = NextResponse.redirect(url, 308);
    if (code) redirect.headers.set("X-Robots-Tag", "noindex, nofollow");
    return redirect;
  }

  // The bare address is the door: it shows the entrance in the browser's language among the
  // school's seven, else Kurmanji, and stays "/" so the page can tell a first visit (the language
  // entrance under the ground) from a returning one (straight to the language kept on the device,
  // src/engine/kok/entrance.ts). Read from the request header only; no cookie is set.
  let response: NextResponse;
  if (pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = `/${localeFromAcceptLanguage(request.headers.get("accept-language"))}`;
    response = NextResponse.rewrite(url);
    response.headers.set("Vary", "Accept-Language");
  } else {
    response = NextResponse.next();
  }
  if (code) response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
