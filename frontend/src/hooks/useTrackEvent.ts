import { useEffect } from "react";
import { trackEvent, type AnalyticsEvent, type EventContext } from "@/lib/analytics/ga";

/** `key` paydo bo'lganda yoki almashganda eventni bir marta yuboradi; `undefined` — yuborilmaydi. */
export function useTrackEvent(
  name: AnalyticsEvent,
  key: string | undefined,
  { grade, subject, topicId }: EventContext,
) {
  useEffect(() => {
    if (key) trackEvent(name, { grade, subject, topicId });
  }, [name, key, grade, subject, topicId]);
}
