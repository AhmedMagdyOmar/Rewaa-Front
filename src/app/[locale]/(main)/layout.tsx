import "@/app/globals.css";
import { ResponsiveTables } from "@/components/layout/ResponsiveTables";
import { ThemeColorSync } from "@/components/layout/ThemeSwitcher";
import { AppSplash } from "@/components/pwa/AppSplash";
import { AppSplashDismiss } from "@/components/pwa/AppSplashDismiss";
import { AppUpdateWatcher } from "@/components/pwa/AppUpdateWatcher";
import { PullToRefresh } from "@/components/pwa/PullToRefresh";
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister";
import { StandaloneAppBehavior } from "@/components/pwa/StandaloneAppBehavior";
import { AppToaster } from "@/components/ui/app-toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { routing } from "@/i18n/routing";
import { THEME_BAR_COLORS } from "@/lib/theme-colors";
import { QueryProvider } from "@/providers/query-provider";
import { ThemeProvider } from "@/providers/theme-provider";
import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import { notFound } from "next/navigation";

const ibmPlexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-ibm-plex-sans-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "300", "200", "100"],
});

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: process.env.NEXT_PUBLIC_API_URL,
    title: "Rewaa",
    description: "Rewaa Educational Platform",
    // The dashboard is behind login; public pages live on rewaaedu.com.
    robots: { index: false, follow: false },
    appleWebApp: { capable: true, title: "رواء", statusBarStyle: "default" },
  };
}

// The status/navigation bars take the page background of the system theme (ThemeColorSync
// follows a theme picked in the app). viewportFit "cover" lets the app-style bottom nav
// extend under the home indicator and pad with env(safe-area-inset-bottom).
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_BAR_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_BAR_COLORS.dark },
  ],
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * Root layout component for the main application group with [locale] routing.
 */
export default async function MainLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as "en" | "ar")) {
    notFound();
  }

  const messages = await getMessages();
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${ibmPlexArabic.variable} ${ibmPlexArabic.className} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ServiceWorkerRegister />
        <StandaloneAppBehavior />
        <ResponsiveTables />
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <AppSplash locale={locale} />
          <AppSplashDismiss />
          <ThemeColorSync />
          <NextIntlClientProvider locale={locale} messages={messages}>
            <QueryProvider>
              <TooltipProvider>
                <PullToRefresh />
                <AppUpdateWatcher />
                {children}
                <AppToaster />
              </TooltipProvider>
            </QueryProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
