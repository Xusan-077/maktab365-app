"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { GroupedErrors } from "@/lib/presentations/editor-errors";
import type { SlideType } from "@/lib/presentations/types";
import { useDeckErrorText } from "./fields";

/** Maydon yo'li → o'qiladigan nom: `["questions", 1, "answer"]` → «Savollar 2 › To'g'ri javob». */
function usePathLabel() {
  const t = useTranslations("deckEditor");
  return (path: (string | number)[]) => {
    const parts: string[] = [];
    for (const part of path) {
      if (typeof part === "number") {
        const last = parts.length - 1;
        if (last >= 0) parts[last] = `${parts[last]} ${part + 1}`;
        else parts.push(String(part + 1));
      } else {
        parts.push(t.has(`fields.${part}`) ? t(`fields.${part}`) : part);
      }
    }
    return parts.length ? parts.join(" › ") : t("check.whole");
  };
}

export interface CheckResultsProps {
  errors: GroupedErrors;
  /** Slayd turi (sarlavhada); noma'lum bo'lsa — faqat raqam. */
  slideType: (index: number) => SlideType | undefined;
  /** Berilsa slayd sarlavhasi tugma bo'ladi (muharrirda shu slaydga o'tadi). */
  onSelectSlide?: (index: number) => void;
}

/** Tekshiruv natijasi: to'plam xatolari, so'ng har slayd — maydon va xato matni. */
export function CheckResults({ errors, slideType, onSelectSlide }: CheckResultsProps) {
  const t = useTranslations("deckEditor");
  const errorText = useDeckErrorText();
  const pathLabel = usePathLabel();
  const total =
    errors.deck.reduce((sum, item) => sum + item.codes.length, 0) +
    [...errors.slides.values()].flat().reduce((sum, item) => sum + item.codes.length, 0);

  if (total === 0) {
    return (
      <p role="status" className="text-success flex items-center gap-2 text-sm font-medium">
        <CheckCircle2 className="size-4" aria-hidden />
        {t("check.ok")}
      </p>
    );
  }

  return (
    <div role="alert" className="flex flex-col gap-3 text-sm" data-testid="check-results">
      <p className="text-danger flex items-center gap-2 font-semibold">
        <AlertCircle className="size-4" aria-hidden />
        {t("check.title")}: {t("check.count", { count: total })}
      </p>
      {errors.deck.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="font-semibold">{t("check.deck")}</h3>
          <ul className="list-disc pl-5">
            {errors.deck.flatMap(({ field, codes }) =>
              codes.map((code) => (
                <li key={`${field}-${code}`}>
                  {field !== "slides" && <span className="text-muted">{pathLabel([field])}: </span>}
                  {errorText(code)}
                </li>
              )),
            )}
          </ul>
        </section>
      )}
      {[...errors.slides.entries()].map(([index, list]) => {
        const type = slideType(index);
        const heading = t("check.slide", {
          n: index + 1,
          type: type ? t(`types.${type}`) : "—",
        });
        return (
          <section key={index} className="flex flex-col gap-1" data-slide-index={index}>
            <h3 className="font-semibold">
              {onSelectSlide ? (
                <button
                  type="button"
                  className="text-link underline-offset-4 hover:underline"
                  onClick={() => onSelectSlide(index)}
                >
                  {heading}
                </button>
              ) : (
                heading
              )}
            </h3>
            <ul className="list-disc pl-5">
              {list.flatMap(({ path, codes }) =>
                codes.map((code) => (
                  <li key={`${path.join(".")}-${code}`}>
                    <span className="text-muted">{pathLabel(path)}: </span>
                    {errorText(code)}
                  </li>
                )),
              )}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
