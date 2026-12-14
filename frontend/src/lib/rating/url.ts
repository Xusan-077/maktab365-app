import type { RatingParams } from "./api";

type ClassLetter = NonNullable<RatingParams["class_letter"]>;

/** URL dagi nomlar ↔ API parametrlari. Sinf bitta qiymat: `5-A`. */
export function ratingParams(search: URLSearchParams): RatingParams {
  const number = (name: string) => Number(search.get(name)) || undefined;
  const [grade, letter] = (search.get("sinf") ?? "").split("-");
  return {
    period: search.get("davr") === "all" ? "all" : "month",
    region: number("viloyat"),
    district: number("tuman"),
    school: search.get("maktab") ?? undefined,
    ...(grade && letter && { grade: Number(grade), class_letter: letter as ClassLetter }),
    page: number("sahifa"),
  };
}

/** Reyting sahifasi havolasi: faqat berilgan bosqich (va davr) URL'ga yoziladi. */
export function ratingHref(
  base: string,
  period: RatingParams["period"],
  place: { viloyat?: number; tuman?: number; maktab?: string; sinf?: string; sahifa?: number } = {},
): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(place)) {
    if (value) params.set(name, String(value));
  }
  if (period === "all") params.set("davr", "all");
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}
