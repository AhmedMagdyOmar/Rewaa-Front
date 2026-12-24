import { InstallAppPrompt } from "@/components/pwa/InstallAppPrompt";
import { AppSidebar } from "@/components/dashboard/layout/AppSidebar";
import { DashboardNavbar } from "@/components/dashboard/layout/DashboardNavbar";
import { MobileBottomNav } from "@/components/dashboard/layout/MobileBottomNav";
import { ScrollJumpButtons } from "@/components/layout/ScrollJumpButtons";
import { SidebarProvider } from "@/components/ui/sidebar";
import { UserProfile } from "@/types/auth";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import React from "react";

import { PageContainer } from "@/components/layout/PageContainer";
import { isUnauthenticatedError, serverApi } from "@/lib/apiServerClient";

export default async function DashboardLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  const cookieStore = await cookies();

  // Read the Sanctum token stored by authTokens.setToken("provider")
  const token =
    cookieStore.get("rewaa_provider_token")?.value ??
    cookieStore.get("rewaa_auth_token")?.value ??
    cookieStore.get("rewaa_auth")?.value;

  if (!token) {
    redirect(`/${locale}/auth/login`);
  }

  const sidebarState = cookieStore.get("sidebar_state");
  const defaultOpen = sidebarState ? sidebarState.value === "true" : true;

  let profileData: UserProfile | null = null;
  try {
    const res = await serverApi<UserProfile | { user?: UserProfile; data?: UserProfile }>(
      { url: "/api/dashboard/provider/profile", method: "GET" },
      "provider",
    );
    profileData =
      (res as { user?: UserProfile })?.user ??
      (res as { data?: UserProfile })?.data ??
      (res as UserProfile);
  } catch (error) {
    // Only a rejected token ends the session. A slow or failing backend (timeout, 5xx, 429)
    // shows the error page with "Try again" instead of signing the user out.
    if (!isUnauthenticatedError(error)) throw error;
    profileData = null;
  }

  if (!profileData) {
    redirect(`/${locale}/auth/login?session_expired=1`);
  }

  // Guard admin dashboard against student access
  const role = profileData?.role;
  if (role === "student") {
    redirect(`/${locale}/student-dashboard`);
  }

  const initialProfileData = profileData;

  return (
    <SidebarProvider defaultOpen={defaultOpen} className="lg:bg-sidebar">
      <AppSidebar initialProfileData={initialProfileData} />
      {/* Desktop: the page is a rounded panel set on the sidebar's colour (the app frame); the top
          bar is the panel's top edge. Phones/tablets keep the plain full-width page. */}
      <div className="flex w-full min-w-0 flex-1 flex-col overflow-x-clip lg:pe-2">
        <DashboardNavbar />
        {/* On phones/tablets leave room for the fixed bottom tab bar (var is 0px on lg+ / when hidden). */}
        <main className="flex-1 pb-[calc(var(--mobile-bottom-nav-height,0px)+env(safe-area-inset-bottom,0px))] lg:mb-2 lg:rounded-b-2xl lg:bg-background dark:lg:border-x dark:lg:border-b dark:lg:border-white/[0.07]">
          <PageContainer>{children}</PageContainer>
        </main>
      </div>
      <MobileBottomNav initialProfileData={initialProfileData} />
      <ScrollJumpButtons />
      <InstallAppPrompt />
    </SidebarProvider>
  );
}
