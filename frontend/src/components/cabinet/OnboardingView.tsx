"use client";

import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useMe } from "@/hooks/useMe";
import { apiQueries } from "@/lib/api/queries";
import { useRouter } from "@/lib/i18n/navigation";
import { dashboardPath } from "@/lib/utils/routes";
import { loginModalPath } from "@/lib/auth/login-modal";
import { GateSkeleton } from "./AccountGate";
import { OnboardingWizard } from "./onboarding/OnboardingWizard";

/**
 * Birinchi kirishdagi onboarding. Profili bor foydalanuvchi qayta so'ralmaydi: rolga mos sahifaga
 * (o'quvchi → kabinet, o'qituvchi → ustoz) yo'naltiriladi; saqlangandan keyin ham shu yo'l ishlaydi.
 */
export function OnboardingView() {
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
    <div className="w-full py-8">
      <OnboardingWizard initial={draft.data} defaultName={sessionUser?.name ?? ""} />
    </div>
  );
}
