"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { BookOpenCheck, ClipboardCheck, LineChart } from "lucide-react";
import { LogoIcon } from "@/components/landing/layout/logo";

const FEATURES = [
  { key: "lessons", icon: BookOpenCheck },
  { key: "exams", icon: ClipboardCheck },
  { key: "reports", icon: LineChart },
] as const;

/** Brand half of the auth split screen (desktop only; phones show a compact header instead). */
export function AuthBanner() {
  const t = useTranslations("auth.banner");

  return (
    <div className="relative z-10 hidden h-full min-h-full w-1/2 shrink-0 flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#1f4f9c] via-[#2659aa] to-[#173d7a] p-10 lg:flex xl:p-14">
      {/* Soft dot grid + light blooms for depth */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(circle,white_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_75%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-24 -end-24 size-96 rounded-full bg-white/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-32 -start-20 size-96 rounded-full bg-sky-300/15 blur-3xl"
        aria-hidden="true"
      />

      {/* Short laptop screens (1366×768 / 1280×720 leave ~650/600px of viewport): a smaller
          illustration, then none, so the logo and the last feature are never cut off. */}
      <div className="relative flex w-full max-w-md flex-col items-center text-center text-white">
        <span className="flex size-16 items-center justify-center rounded-2xl bg-white/12 shadow-lg shadow-black/10 ring-1 ring-white/25 backdrop-blur-sm">
          <LogoIcon width={44} height={44} variant="white" />
        </span>
        <h1 className="mt-5 text-4xl font-bold tracking-tight xl:text-5xl [@media(max-height:760px)]:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-white/85 xl:text-lg">{t("subtitle")}</p>

        <div className="relative mt-8 w-full max-w-[280px] xl:max-w-[320px] [@media(max-height:860px)]:max-w-[200px] [@media(max-height:760px)]:mt-6 [@media(max-height:760px)]:max-w-[150px]! [@media(max-height:640px)]:hidden">
          <div
            className="absolute inset-4 -z-10 rounded-[2.5rem] bg-white/20 blur-2xl"
            aria-hidden="true"
          />
          <div className="overflow-hidden rounded-[2.25rem] bg-white p-2 shadow-2xl shadow-black/25 ring-1 ring-white/40">
            <Image
              src="/images/new-gradcap.jpeg"
              alt=""
              width={340}
              height={340}
              className="aspect-square w-full rounded-[1.85rem] object-cover"
              priority
            />
          </div>
        </div>

        <ul className="mt-8 grid w-full gap-2.5 text-start [@media(max-height:760px)]:mt-6">
          {FEATURES.map(({ key, icon: Icon }) => (
            <li
              key={key}
              className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 ring-1 ring-white/15 backdrop-blur-sm"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-sm">
                <Icon className="size-[18px]" />
              </span>
              <span className="text-sm font-medium text-white/95">{t(`features.${key}`)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
