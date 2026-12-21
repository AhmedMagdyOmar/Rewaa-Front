import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { redirectQuery, sanitizeRedirectPath } from "@/lib/safe-redirect";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const handleIntl = createMiddleware(routing);

const AUTH_COOKIE = process.env.COOKIE_NAME || "rewaa_auth";
const SESSION_MAX_AGE = 30 * 24 * 60 * 60; // same 30 days as the token cookies

/**
 * The signed-in session the proxy routes on. `rewaa_auth`/`rewaa_role` used to be session
 * cookies, so closing the browser (or the installed app) dropped them while the 30-day token
 * cookies survived, and the user landed on the login page. When they are missing but a role
 * token is still there, the session is restored from it instead.
 */
function resolveSession(request: NextRequest) {
  const authCookie = request.cookies.get(AUTH_COOKIE)?.value;
  if (authCookie) {
    return {
      token: authCookie,
      role: request.cookies.get("rewaa_role")?.value || "assistant",
      restored: false,
    };
  }

  const studentToken = request.cookies.get("rewaa_student_token")?.value;
  const providerToken = request.cookies.get("rewaa_provider_token")?.value;
  if (!studentToken && !providerToken) return null;

  // Both present: the general token is the one from the most recent sign-in.
  const latest = request.cookies.get("rewaa_auth_token")?.value;
  const isStudent = studentToken && providerToken ? latest === studentToken : !!studentToken;
  return {
    token: (isStudent ? studentToken : providerToken) as string,
    role: isStudent ? "student" : "assistant",
    restored: true,
  };
}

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

  const session = resolveSession(request);
  const hasAuthCookie = session !== null;
  const userRole = session?.role ?? "assistant";
  const withSession = (res: NextResponse) => {
    if (session?.restored) {
      const options = {
        path: "/",
        maxAge: SESSION_MAX_AGE,
        sameSite: "lax" as const,
        secure: request.nextUrl.protocol === "https:",
      };
      res.cookies.set(AUTH_COOKIE, session.token, options);
      res.cookies.set("rewaa_role", session.role, options);
    }
    return res;
  };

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
      AUTH_COOKIE,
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
      return withSession(
        NextResponse.redirect(new URL(`/${currentLocale}${returnTo}`, request.url)),
      );
    }
    const targetDashboard = userRole === "student" ? "/student-dashboard" : "/dashboard";
    return withSession(
      NextResponse.redirect(new URL(`/${currentLocale}${targetDashboard}`, request.url)),
    );
  }

  // 3. Student user attempting to access admin dashboard routes
  if (hasAuthCookie && userRole === "student" && isDashboardPage) {
    return withSession(
      NextResponse.redirect(new URL(`/${currentLocale}/student-dashboard`, request.url)),
    );
  }

  // 4. Assistant user attempting to access student dashboard routes
  if (hasAuthCookie && userRole !== "student" && isStudentDashboardPage) {
    return withSession(NextResponse.redirect(new URL(`/${currentLocale}/dashboard`, request.url)));
  }

  return withSession(response);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|admin|favicon.ico|.*\\..*).*)"],
};
