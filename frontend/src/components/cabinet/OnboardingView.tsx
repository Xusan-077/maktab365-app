"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useAuth } from "@/hooks/useAuth";
import { useMe } from "@/hooks/useMe";
import { apiQueries } from "@/lib/api/queries";
import { useRouter } from "@/lib/i18n/navigation";
import { dashboardPath } from "@/lib/utils/routes";
import { loginModalPath } from "@/lib/auth/login-modal";
import { GateSkeleton } from "./AccountGate";
import { ProfileForm } from "./ProfileForm";

/**
 * Birinchi kirishdagi onboarding. Profili bor foydalanuvchi qayta so'ralmaydi: rolga mos sahifaga
 * (o'quvchi → kabinet, o'qituvchi → ustoz) yo'naltiriladi; saqlangandan keyin ham shu yo'l ishlaydi.
 */
export function OnboardingView() {
  const t = useTranslations("onboarding");
  const { status, sessionUser } = useAuth();
  const { data: me } = useMe();
  const router = useRouter();
  const draft = useQuery({ ...apiQueries.profileDraft(), enabled: me === null });

  useEffect(() => {
    if (status === "unauthenticated") router.replace(loginModalPath());
    else if (me) router.replace(dashboardPath(me.role));
  }, [status, me, router]);

  if (status !== "authenticated" || me !== null || draft.isLoading) return <GateSkeleton />;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-10 sm:px-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-balance">{t("title")}</h1>
        <p className="text-muted">{t(draft.data?.onboarded ? "schoolText" : "text")}</p>
      </header>
      <ProfileForm
        initial={draft.data}
        defaultName={sessionUser?.name ?? ""}
        submitLabel={t("submit")}
      />
    </div>
  );
}
