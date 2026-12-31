"use client";

import { Button, buttonVariants } from "@/components/ui/Button";
import { useMe } from "@/hooks/useMe";
import { rememberSignUpRole } from "@/lib/auth/signup-role";
import { Link } from "@/lib/i18n/navigation";
import { dashboardPath } from "@/lib/utils/routes";
import { useAuthModalStore } from "@/stores/auth-modal.store";
import type { UserRole } from "@/types/user";

/** Mehmonga — kirish oynasi, kirganga — o'z paneliga havola. */
export function JoinButton({
  role,
  join,
  panel,
}: {
  /** Yangi foydalanuvchiga onboarding'da shu rol tanlangan holda ochiladi. */
  role: UserRole;
  join: string;
  panel: string;
}) {
  const { data: me } = useMe();
  const openModal = useAuthModalStore((s) => s.openModal);

  if (me?.role) {
    return (
      <Link href={dashboardPath(me.role)} className={buttonVariants({ size: "lg" })}>
        {panel}
      </Link>
    );
  }
  return (
    <Button
      size="lg"
      onClick={() => {
        rememberSignUpRole(role);
        openModal();
      }}
    >
      {join}
    </Button>
  );
}
