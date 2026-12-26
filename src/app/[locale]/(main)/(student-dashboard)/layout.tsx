import { InstallAppPrompt } from "@/components/pwa/InstallAppPrompt";
import { AppSidebar } from "@/components/dashboard/layout/AppSidebar";
import { ActivateCodeFromLink } from "@/components/dashboard/student/courses/ActivateCodeFromLink";
import { StudentMobileNav } from "@/components/dashboard/layout/StudentMobileNav";
import { DashboardNavbar } from "@/components/dashboard/layout/DashboardNavbar";
import { CourseSearchInput } from "@/components/dashboard/layout/CourseSearchInput";
import { PageContainer } from "@/components/layout/PageContainer";
import { ScrollJumpButtons } from "@/components/layout/ScrollJumpButtons";
import { SupportWhatsAppButton } from "@/components/layout/SupportWhatsAppButton";
import { SidebarProvider } from "@/components/ui/sidebar";
import { studentNavConfig } from "@/config/nav-config";
import { UserProfile } from "@/types/auth";
import { isUnauthenticatedError, serverApi } from "@/lib/apiServerClient";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import React, { Suspense } from "react";

export default async function StudentDashboardLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;
  const cookieStore = await cookies();

  // Read the Sanctum token stored by authTokens.setToken("student")
  const token =
    cookieStore.get("rewaa_student_token")?.value ??
    cookieStore.get("rewaa_auth_token")?.value ??
    cookieStore.get("rewaa_auth")?.value;

  if (!token) {
    redirect(`/${locale}/auth/login`);
  }

  const sidebarState = cookieStore.get("sidebar_state");
  const defaultOpen = sidebarState ? sidebarState.value === "true" : true;

  let profileData: UserProfile | null = null;
  try {
    const res = await serverApi<
      UserProfile | { student?: UserProfile; user?: UserProfile; data?: UserProfile }
    >({ url: "/api/website/profile", method: "GET" }, "student");
    profileData =
      (res as { student?: UserProfile })?.student ??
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

  if (profileData && !profileData.role) {
    profileData.role = "student";
  }

  // Guard student dashboard — if this is a provider token, send them to /dashboard
  const role = profileData?.role;
  if (role && role !== "student") {
    redirect(`/${locale}/dashboard`);
  }

  const initialProfileData = profileData;
  const supportName =
    (locale === "ar"
      ? [initialProfileData.firstNameAr, initialProfileData.lastNameAr].filter(Boolean).join(" ")
      : "") ||
    initialProfileData.full_name ||
    [initialProfileData.firstName, initialProfileData.lastName].filter(Boolean).join(" ") ||
    undefined;
  const supportPhone = initialProfileData.phone || undefined;

  return (
    <SidebarProvider defaultOpen={defaultOpen} className="lg:bg-sidebar">
      <AppSidebar initialProfileData={initialProfileData} variant="student" />
      {/* Desktop: the page is a rounded panel set on the sidebar's colour (the app frame); the top
          bar is the panel's top edge. Phones/tablets keep the plain full-width page. */}
      <div className="flex w-full min-w-0 flex-1 flex-col overflow-x-clip lg:pe-2">
        <DashboardNavbar
          primaryHref={studentNavConfig.primaryLink.href}
          centerContent={<CourseSearchInput />}
          variant="student"
        />
        {/* On phones/tablets leave room for the fixed bottom tab bar (var is 0px on lg+ / when hidden);
            tablets and desktop also keep the WhatsApp bubble clear of the page's last buttons. */}
        <main className="flex-1 pb-[calc(var(--mobile-bottom-nav-height,0px)+env(safe-area-inset-bottom,0px))] sm:max-lg:pb-[calc(var(--mobile-bottom-nav-height,0px)+env(safe-area-inset-bottom,0px)+4.5rem)] lg:mb-2 lg:rounded-b-2xl lg:bg-background lg:pb-16 dark:lg:border-x dark:lg:border-b dark:lg:border-white/[0.07]">
          <PageContainer>{children}</PageContainer>
        </main>
      </div>
      <SupportWhatsAppButton name={supportName} phone={supportPhone} />
      <ScrollJumpButtons besideWhatsApp />
      <StudentMobileNav />
      <Suspense>
        <ActivateCodeFromLink />
      </Suspense>
      <InstallAppPrompt liftForWhatsApp />
    </SidebarProvider>
  );
}
