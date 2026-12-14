"use client";

import { Button, buttonVariants } from "@/components/ui/Button";
import { useMe } from "@/hooks/useMe";
import { Link } from "@/lib/i18n/navigation";
import { dashboardPath } from "@/lib/utils/routes";
import { useAuthModalStore } from "@/stores/auth-modal.store";

/** Mehmonga — kirish oynasi, kirganga — o'z paneliga havola. */
export function JoinButton({ join, panel }: { join: string; panel: string }) {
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
    <Button size="lg" onClick={() => openModal()}>
      {join}
    </Button>
  );
}
