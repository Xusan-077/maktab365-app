"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/hooks/useAuth";
import { useCanPlay } from "@/hooks/useCanPlay";
import { useAuthModalStore } from "@/stores/auth-modal.store";

/** Faqat ustozga ko'rinadigan bo'lak (menyu havolasi, bosh sahifa kartasi). */
export function TeacherOnly({ children }: { children: ReactNode }) {
  return useCanPlay() ? children : null;
}

/** Ustozga mo'ljallangan sahifa: boshqalarga izoh va (mehmonga) kirish tugmasi. */
export function TeacherGate({ children }: { children: ReactNode }) {
  const t = useTranslations("games.gate");
  const { status } = useAuth();
  const allowed = useCanPlay();
  const pathname = usePathname();
  const openModal = useAuthModalStore((s) => s.openModal);

  if (allowed) return children;
  if (status === "loading") return <Skeleton className="mx-auto my-16 h-48 w-full max-w-xl" />;
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-16" data-testid="teacher-gate">
      <h1 className="sr-only">{t("title")}</h1>
      <EmptyState
        icon={Lock}
        action={
          status === "unauthenticated" ? (
            <Button onClick={() => openModal({ returnTo: pathname })}>{t("login")}</Button>
          ) : undefined
        }
      >
        {t("text")}
      </EmptyState>
    </div>
  );
}
