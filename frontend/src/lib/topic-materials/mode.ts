export type TopicMaterialsMode = "mock" | "http";

/**
 * Mavzu materiallari (Xulosa, Taqdimot) manbasi. Mock har qanday mavzu id'siga bir xil namunaviy
 * "kvadrat tenglama" xulosasi va 8 ta soxta slaydni `published` holatda qaytaradi — haqiqiy backend
 * bilan ishlaydigan saytda u hech qachon tanlanmaydi (2026-12-01: 9-sinf Jahon tarixi, 25-mavzuda
 * algebra matni «Ustoz tekshirgan» belgisi bilan chiqqan). Mock faqat butun ilova mock rejimida.
 */
export function resolveTopicMaterialsMode(
  explicit: string | undefined,
  apiMode: "mock" | "http",
): TopicMaterialsMode {
  if (apiMode === "http") return "http";
  return explicit === "http" ? "http" : "mock";
}
