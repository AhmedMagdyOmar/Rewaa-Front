import { ArrowLeft, GraduationCap, MessageCircle, ShieldCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SUPPORT_WHATSAPP_URL } from "@/config/nav-config";
import { Link } from "@/i18n/routing";

/**
 * Assisted password reset: there is no self-service reset (no email/SMS), so this
 * page only explains who to contact.
 */
export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth.forgotPassword");

  return (
    <div className="w-full max-w-md my-auto">
      <Card className="w-full bg-white text-foreground rounded-2xl shadow-2xl border border-white/20 overflow-hidden">
        <CardHeader className="text-center pt-6">
          <CardTitle className="text-3xl font-bold tracking-tight">{t("title")}</CardTitle>
          <CardDescription>{t("subtitle")}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <div className="flex gap-3 rounded-xl border p-4">
            <GraduationCap className="h-5 w-5 shrink-0 text-primary mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-semibold">{t("studentTitle")}</h3>
              <p className="text-sm text-muted-foreground">{t("studentBody")}</p>
            </div>
          </div>

          <div className="flex gap-3 rounded-xl border p-4">
            <ShieldCheck className="h-5 w-5 shrink-0 text-primary mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-semibold">{t("teacherTitle")}</h3>
              <p className="text-sm text-muted-foreground">{t("teacherBody")}</p>
            </div>
          </div>

          {SUPPORT_WHATSAPP_URL && (
            <div className="space-y-2 text-center">
              <Button asChild className="w-full gap-2">
                <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                  <MessageCircle className="h-4 w-4" />
                  {t("supportCta")}
                </a>
              </Button>
              <p className="text-xs text-muted-foreground">{t("supportHint")}</p>
            </div>
          )}

          <div className="text-center pt-2">
            <Link
              href="/auth/login"
              className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
              {t("backToLogin")}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
