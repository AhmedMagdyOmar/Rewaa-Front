import { InstallInstructions } from "@/components/pwa/InstallInstructions";
import { getTranslations } from "next-intl/server";

export default async function InstallPage({
  params,
}: Readonly<{ params: Promise<{ locale: string }> }>) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "pwa" });
  return (
    // Laptops/desktops: a wider block centred in the screen instead of a strip under the navbar.
    <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10 xl:flex xl:min-h-[calc(100dvh-3.5rem)] xl:max-w-3xl xl:flex-col xl:justify-center xl:space-y-8 xl:pb-24">
      <header className="space-y-2 text-center">
        <h1 className="text-2xl font-bold xl:text-3xl">{t("pageTitle")}</h1>
        <p className="text-muted-foreground">{t("pageDescription")}</p>
      </header>
      <InstallInstructions mode="all" />
    </main>
  );
}
