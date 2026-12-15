import { InstallInstructions } from "@/components/pwa/InstallInstructions";
import { getTranslations } from "next-intl/server";

export default async function InstallPage({
  params,
}: Readonly<{ params: Promise<{ locale: string }> }>) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pwa" });
  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10">
      <header className="space-y-2 text-center">
        <h1 className="text-2xl font-bold">{t("pageTitle")}</h1>
        <p className="text-muted-foreground">{t("pageDescription")}</p>
      </header>
      <InstallInstructions mode="all" />
    </main>
  );
}
