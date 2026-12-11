import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { NOINDEX } from "@/lib/seo/metadata";

/** 404 sahifasining o'z sarlavhasi (bosh sahifa sarlavhasi emas) va noindex. */
export async function notFoundMetadata(): Promise<Metadata> {
  const t = await getTranslations("errors");
  return { title: t("notFoundTitle"), robots: NOINDEX };
}
