"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { HtmlDeckSource } from "@/lib/presentation-demo/decks";
import { embedSrc, parseDeckMessage, type EmbedToDeck } from "@/lib/presentation-demo/embed";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/presentation-demo/background";
import { ViewerShell, VIEWER_KEYS } from "./ViewerShell";

export interface HtmlDeckViewerProps {
  deck: Pick<HtmlDeckSource, "src" | "title" | "theme" | "slides">;
  /**
   * Boshqa domendagi (admin yuklagan) fayl: `sandbox="allow-scripts"` — skript ishlaydi, lekin
   * sayt cookie'lari, saqlash va ota oynaga kirish yo'q.
   */
  sandboxed?: boolean;
  /** «Orqaga» tugmasi va Esc. */
  backHref?: string;
}

/**
 * Tayyor HTML taqdimot ko'rgichi: fayl sahna ichida 1920×1080 iframe bo'lib turadi (`?embed=1` — o'z
 * paneli yashirin), panel, to'liq ekran va klaviatura — JSON taqdimotdagi bilan bir xil `ViewerShell`.
 * Slayd `postMessage` bilan almashtiriladi; iframe fokusdagi tugmalarni ko'rgichga qaytaradi.
 */
export function HtmlDeckViewer({ deck, sandboxed = false, backHref }: HtmlDeckViewerProps) {
  const t = useTranslations("presentationDemo");
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [count, setCount] = useState(deck.slides);
  const [index, setIndex] = useState(0);

  const send = useCallback(
    (message: EmbedToDeck) => {
      frameRef.current?.contentWindow?.postMessage(
        message,
        sandboxed ? "*" : window.location.origin,
      );
    },
    [sandboxed],
  );

  const go = useCallback(
    (target: number) => {
      setIndex(target);
      send({ type: "pd-go", index: target });
    },
    [send],
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!sandboxed && event.origin !== window.location.origin) return;
      if (event.source !== frameRef.current?.contentWindow) return;
      const message = parseDeckMessage(event.data);
      if (!message) return;
      if (message.type === "pd-ready") setCount(message.count);
      else if (message.type === "pd-index") setIndex(message.index);
      else if (VIEWER_KEYS.includes(message.key)) {
        // Ko'rgichning o'z klaviatura ishlovchisi bajaradi (`ViewerShell`).
        window.dispatchEvent(new KeyboardEvent("keydown", { key: message.key, cancelable: true }));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [sandboxed]);

  return (
    <ViewerShell
      title={deck.title}
      theme={deck.theme}
      count={count}
      index={index}
      onGo={go}
      backHref={backHref}
    >
      <iframe
        ref={frameRef}
        src={embedSrc(deck.src)}
        title={t("metaTitle", { title: deck.title })}
        width={STAGE_WIDTH}
        height={STAGE_HEIGHT}
        allow="fullscreen"
        sandbox={sandboxed ? "allow-scripts" : undefined}
        referrerPolicy="no-referrer"
        className="absolute inset-0 block border-0"
        // Qayta yuklansa (HMR) ko'rgichdagi slaydga qaytadi.
        onLoad={() => send({ type: "pd-go", index })}
        data-testid="presentation-html-frame"
      />
    </ViewerShell>
  );
}
