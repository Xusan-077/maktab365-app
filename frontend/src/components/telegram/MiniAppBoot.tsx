"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { detectMiniApp, showBackButton, TELEGRAM_SCRIPT_SRC } from "@/lib/telegram/mini-app";
import { saveViaTelegram } from "@/lib/telegram/save-file";
import { loadWebApp, type TelegramWebApp } from "@/lib/telegram/webapp";

function insideMiniApp(): boolean {
  try {
    return detectMiniApp(window.location.hash, window.sessionStorage);
  } catch {
    // sessionStorage yopiq: faqat joriy hash'ga tayanamiz.
    return /tgWebApp(Data|Platform)=/.test(window.location.hash);
  }
}

/**
 * Faqat Mini App ichida: Telegram skriptini yuklaydi, `ready()`/`expand()` chaqiradi, `<html>` ga
 * `data-tma` qo'yadi (moslashtirilgan CSS shunga bog'liq) va «Orqaga» tugmasini router bilan
 * bog'laydi. Oddiy saytda hech narsa yuklanmaydi va o'zgarmaydi.
 */
export function MiniAppBoot() {
  const pathname = usePathname();
  const router = useRouter();
  const [app, setApp] = useState<TelegramWebApp | null>(null);

  useEffect(() => {
    if (!insideMiniApp()) return;
    let active = true;
    void loadWebApp(TELEGRAM_SCRIPT_SRC).then((webApp) => {
      if (!active || !webApp) return;
      webApp.ready();
      webApp.expand();
      document.documentElement.dataset.tma = "1";
      setApp(webApp);
    });
    return () => {
      active = false;
    };
  }, []);

  // `<a download>` webview'da ishonchsiz: tashqi (R2) fayl havolalari Telegram orqali yuklanadi.
  // Shu domendagi (cookie kerak) havolalarga tegilmaydi.
  useEffect(() => {
    if (!app) return;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[download]");
      if (!link || link.origin === window.location.origin) return;
      const name = link.getAttribute("download") || link.pathname.split("/").pop() || "file";
      if (saveViaTelegram(link.href, name)) event.preventDefault();
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [app]);

  useEffect(() => {
    if (!app) return;
    if (!showBackButton(pathname)) {
      app.BackButton.hide();
      return;
    }
    const back = () => router.back();
    app.BackButton.show();
    app.BackButton.onClick(back);
    return () => app.BackButton.offClick(back);
  }, [app, pathname, router]);

  return null;
}
