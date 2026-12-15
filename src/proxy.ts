import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { redirectQuery, sanitizeRedirectPath } from "@/lib/safe-redirect";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const handleIntl = createMiddleware(routing);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Run next-intl middleware for locale handling & redirects
  const response = handleIntl(request);

  // If next-intl generated a redirect (e.g. /dashboard -> /ar/dashboard), return it
  if (
    response.status === 307 ||
    response.status === 308 ||
    response.headers.get("x-middleware-rewrite")
  ) {
    return response;
  }

  const hasAuthCookie = request.cookies.has(process.env.COOKIE_NAME || "rewaa_auth");
  const userRole = request.cookies.get("rewaa_role")?.value || "assistant";

  // Strip locale prefix for checking page type
  const pathnameWithoutLocale = pathname.replace(/^\/(ar|en)/, "") || "/";
  const isAuthPage = pathnameWithoutLocale.startsWith("/auth");
  const isDashboardPage = pathnameWithoutLocale.startsWith("/dashboard");
  const isStudentDashboardPage = pathnameWithoutLocale.startsWith("/student-dashboard");

  const publicPaths = [
    "/",
    "/about",
    "/contact",
    "/products",
    "/student-report",
    "/privacy",
    "/terms",
    "/install",
  ];
  const isPublicPage =
    publicPaths.includes(pathnameWithoutLocale) ||
    publicPaths.some((p) => p !== "/" && pathnameWithoutLocale.startsWith(p));

  const currentLocale = pathname.match(/^\/(ar|en)/)?.[1] || routing.defaultLocale;

  // 1. Unauthenticated user trying to access a protected route
  if (!hasAuthCookie && !isAuthPage && !isPublicPage) {
    // Remember the student route so login can return them there.
    const returnTo = isStudentDashboardPage
      ? sanitizeRedirectPath(`${pathname}${request.nextUrl.search}`)
      : null;
    return NextResponse.redirect(
      new URL(`/${currentLocale}/auth/login${redirectQuery(returnTo)}`, request.url),
    );
  }

  // 1b. Expired session: clear stale auth cookies and let the login page render
  if (isAuthPage && request.nextUrl.searchParams.has("session_expired")) {
    for (const name of [
      process.env.COOKIE_NAME || "rewaa_auth",
      "rewaa_role",
      "rewaa_auth_token",
      "rewaa_provider_token",
      "rewaa_student_token",
    ]) {
      response.cookies.delete(name);
    }
    return response;
  }

  // 2. Authenticated user trying to access login/register pages
  if (hasAuthCookie && isAuthPage) {
    // Students opening login/register with a (validated) redirect go straight there.
    const returnTo =
      userRole === "student"
        ? sanitizeRedirectPath(request.nextUrl.searchParams.get("redirect"))
        : null;
    if (returnTo) {
      return NextResponse.redirect(new URL(`/${currentLocale}${returnTo}`, request.url));
    }
    const targetDashboard = userRole === "student" ? "/student-dashboard" : "/dashboard";
    return NextResponse.redirect(new URL(`/${currentLocale}${targetDashboard}`, request.url));
  }

  // 3. Student user attempting to access admin dashboard routes
  if (hasAuthCookie && userRole === "student" && isDashboardPage) {
    return NextResponse.redirect(new URL(`/${currentLocale}/student-dashboard`, request.url));
  }

  // 4. Assistant user attempting to access student dashboard routes
  if (hasAuthCookie && userRole !== "student" && isStudentDashboardPage) {
    return NextResponse.redirect(new URL(`/${currentLocale}/dashboard`, request.url));
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|admin|favicon.ico|.*\\..*).*)"],
};
