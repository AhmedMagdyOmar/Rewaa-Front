"use client";

import { useTranslations } from "next-intl";
import { Settings, Info, Megaphone, CreditCard } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TeachersSection } from "@/components/dashboard/settings/teachers-section";
import { AssistantsSection } from "@/components/dashboard/settings/assistants-section";
import { GradesSection } from "@/components/dashboard/settings/grades-section";
import { SubjectsSection } from "@/components/dashboard/settings/subjects-section";
import { AnnouncementsSection } from "@/components/dashboard/settings/announcements-section";
import { PaymentAccountsSection } from "@/components/dashboard/settings/payment-accounts-section";
import { PlatformInfoTab } from "@/components/dashboard/settings/platform-info/platform-info-tab";
import { useProviderRole } from "@/hooks/use-provider-role";
import { useCan } from "@/hooks/use-can";
import { AUTHORITIES } from "@/lib/permissions";

export default function SettingsPage() {
  const t = useTranslations("settings");
  const { isAdmin, isTeacher } = useProviderRole();
  // Center instructors are also user_type "teacher" but lack provider_admins:read.
  const canManageAssistants = useCan(AUTHORITIES.assistant.read);
  // Payment accounts: students transfer to these for manual payments. Gated by the backend authority
  // (center instructors and assistants without it never see the tab).
  const canSeePaymentAccounts = useCan(AUTHORITIES.paymentAccount.read);

  return (
    <div className="space-y-6 max-sm:space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl max-sm:text-xl md:text-3xl font-bold tracking-tight">
          {t("title")}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">{t("subtitle")}</p>
      </div>

      {/* Tabs Selector */}
      <Tabs defaultValue="platform-settings" className="space-y-6 max-sm:space-y-4">
        <TabsList
          className={`grid w-full ${canSeePaymentAccounts ? "grid-cols-4 max-sm:grid-cols-2 max-w-2xl" : "grid-cols-3 max-w-md"}`}
        >
          <TabsTrigger value="platform-settings" className="gap-2 max-sm:py-2.5">
            <Settings className="size-4 shrink-0" />
            <span>{t("tabs.platformSettings")}</span>
          </TabsTrigger>
          <TabsTrigger value="platform-info" className="gap-2 max-sm:py-2.5">
            <Info className="size-4 shrink-0" />
            <span>{t("tabs.platformInfo")}</span>
          </TabsTrigger>
          <TabsTrigger value="announcements" className="gap-2 max-sm:py-2.5">
            <Megaphone className="size-4 shrink-0" />
            <span>{t("tabs.announcements")}</span>
          </TabsTrigger>
          {canSeePaymentAccounts && (
            <TabsTrigger value="payment-accounts" className="gap-2 max-sm:py-2.5">
              <CreditCard className="size-4 shrink-0" />
              <span>{t("tabs.paymentAccounts")}</span>
            </TabsTrigger>
          )}
        </TabsList>

        {/* Tab 1: Platform Settings */}
        <TabsContent value="platform-settings" className="space-y-6 max-sm:space-y-4">
          {/* Teachers Section — admin only */}
          {isAdmin && <TeachersSection />}

          {/* Grades and Subjects Row — visible to all (read-only) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-sm:gap-4">
            <GradesSection />
            <SubjectsSection />
          </div>

          {/* Assistants Section — center/group/teacher owners (not assistants) */}
          {(isAdmin || isTeacher) && canManageAssistants && <AssistantsSection />}
        </TabsContent>

        {/* Tab 2: Platform Information */}
        <TabsContent value="platform-info">
          <PlatformInfoTab />
        </TabsContent>

        {/* Tab 3: Announcements */}
        <TabsContent value="announcements">
          <AnnouncementsSection />
        </TabsContent>

        {/* Tab 4: Payment Accounts */}
        {canSeePaymentAccounts && (
          <TabsContent value="payment-accounts">
            <PaymentAccountsSection />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
