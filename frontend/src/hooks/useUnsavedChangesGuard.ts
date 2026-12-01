"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Saqlanmagan o'zgarish bor paytda sahifadan chiqishni ushlaydi: brauzer yopilishi/yangilanishi
 * (`beforeunload`) va ilova ichidagi havolalar (sidebar, «orqaga», breadcrumb). Havola bosilganda
 * o'tish to'xtatiladi va `pendingHref` beriladi — chaqiruvchi dialog ko'rsatadi: `stay()` yoki `leave()`.
 * Havola `href` i allaqachon til prefiksli (next-intl `Link`), shuning uchun oddiy Next router bilan o'tiladi.
 */
export function useUnsavedChangesGuard(dirty: boolean) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest?.("a[href]");
      if (!(link instanceof HTMLAnchorElement)) return;
      if (link.target && link.target !== "_self") return;
      if (link.hasAttribute("download")) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const href = `${url.pathname}${url.search}${url.hash}`;
      const here = `${window.location.pathname}${window.location.search}`;
      if (href === here || (url.hash && url.pathname === window.location.pathname)) return;
      event.preventDefault();
      event.stopPropagation();
      setPendingHref(href);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  return {
    pendingHref,
    stay: () => setPendingHref(null),
    leave: () => {
      const href = pendingHref;
      setPendingHref(null);
      if (href) router.push(href);
    },
  };
}
