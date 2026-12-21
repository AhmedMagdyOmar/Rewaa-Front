"use client";

import { GenericForm } from "@/components/landing/layout/generic-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Link, useRouter } from "@/i18n/routing";
import { getErrorMessage } from "@/lib/api-utils";
import { authService } from "@/lib/api/auth-service";
import { queryKeys } from "@/lib/api/queryKeys";
import { redirectQuery, sanitizeRedirectPath } from "@/lib/safe-redirect";
import { authTokens } from "@/lib/auth-token";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, LogIn, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import * as z from "zod";

type LoginFormValues = {
  identifier: string;
  password: string;
};

export default function LoginPage() {
  const t = useTranslations("auth.login");
  const tReg = useTranslations("auth.register");
  const tVal = useTranslations("validation");
  const tCommon = useTranslations("common");

  const loginSchema = useMemo(() => {
    return z.object({
      identifier: z
        .string()
        .trim()
        .min(1, tVal("identifierRequired"))
        // Students sign in with their phone number (the field keeps digits only).
        .regex(/^\d{8,15}$/, tVal("invalidIdentifier")),
      password: z.string().min(1, tVal("passwordRequired")),
    });
  }, [tVal]);

  const router = useRouter();
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [redirectPath, setRedirectPath] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const expired = params.has("session_expired");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRedirectPath(sanitizeRedirectPath(params.get("redirect")));
    // Proxy already cleared the cookies; also drop stale tokens kept in localStorage.
    if (expired) authTokens.clearToken("general");
    setSessionExpired(expired);
  }, []);

  const handleSubmit = async (values: LoginFormValues) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await authService.studentLogin({
        login: values.identifier,
        password: values.password,
      });

      await queryClient.invalidateQueries({
        queryKey: queryKeys.student.profile(),
      });

      toast.success(t("loginSuccess"));
      router.push(redirectPath ?? "/student-dashboard");
      router.refresh();
    } catch (err) {
      const friendlyMsg = getErrorMessage(err);
      setErrorMessage(friendlyMsg || tCommon("genericError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md my-auto">
      <Card className="w-full relative bg-white text-foreground rounded-2xl shadow-2xl border border-white/20 overflow-hidden">
        {isSubmitting && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/50 backdrop-blur-[1px] rounded-2xl animate-in fade-in">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        )}
        <CardHeader className="items-center text-center pb-4 pt-6">
          <span className="mx-auto mb-2 hidden size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary lg:flex">
            <LogIn className="size-6 rtl:rotate-180" />
          </span>
          <CardTitle className="text-2xl font-bold tracking-tight sm:text-3xl">
            {t("title")}
          </CardTitle>
          <CardDescription className="leading-relaxed">{t("subtitle")}</CardDescription>
          {sessionExpired && (
            <p
              role="alert"
              className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive"
            >
              <TriangleAlert className="size-4 shrink-0" />
              {t("sessionExpired")}
            </p>
          )}
        </CardHeader>

        <CardContent>
          <GenericForm
            title={t("submitText")}
            schema={loginSchema}
            error={errorMessage}
            defaultValues={{
              identifier: "",
              password: "",
            }}
            onSubmit={handleSubmit}
            onReset={() => setErrorMessage(null)}
            submitText={t("submitText")}
            extraActions={
              <>
                <div className="flex items-center gap-2">
                  <Checkbox id="remember" />
                  <label
                    htmlFor="remember"
                    className="text-sm font-medium leading-none cursor-pointer select-none"
                  >
                    {t("rememberMe")}
                  </label>
                </div>
                <Link
                  href="/auth/forgot-password"
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {t("forgotPasswordLink")}
                </Link>
              </>
            }
            fields={[
              {
                name: "identifier",
                label: t("identifierLabel"),
                digitsOnly: true,
                autoComplete: "tel-national",
                maxLength: 15,
                placeholder: t("identifierPlaceholder"),
              },
              {
                name: "password",
                label: t("passwordLabel"),
                type: "password",
                placeholder: t("passwordPlaceholder"),
              },
            ]}
          />
        </CardContent>

        <CardFooter className="flex flex-col items-center justify-center border-t bg-muted/20 py-4 text-center gap-2">
          <p className="text-sm text-muted-foreground">
            {t("noAccount")}{" "}
            <Link
              href={`/auth/register${redirectQuery(redirectPath)}`}
              className="font-semibold text-primary hover:underline transition-colors"
            >
              {tReg("signUpAsStudent")}
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
