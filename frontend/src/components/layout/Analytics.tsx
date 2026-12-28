"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { GA_ID, isTrackedPage, setTracking, trackPageView } from "@/lib/analytics/ga";

const subscribe = () => () => undefined;

/**
 * GA4. `page_view` faqat pathname almashganda yuboriladi (`?page=N` sanalmaydi). `@next/third-parties`
 * ishlatilmaydi: u `config` ga parametr (`send_page_view: false`) bermaydi.
 */
export function Analytics() {
  const pathname = usePathname();
  const tracked = useSyncExternalStore(
    subscribe,
    () => isTrackedPage(pathname),
    () => false,
  );

  useLayoutEffect(() => setTracking(tracked), [tracked]);
  useEffect(() => {
    if (tracked) trackPageView();
  }, [tracked, pathname]);

  return tracked ? (
    <Script id="ga" src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} />
  ) : null;
}
