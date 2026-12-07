"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SlideOf } from "@/lib/template-decks/schema";

const LETTERS = ["A", "B", "C", "D"] as const;

/** Variant bosilganda to'g'ri/noto'g'ri rangda (va belgi bilan) ko'rsatiladi; bir marta javob. */
export function QuizSlide({ slide }: { slide: SlideOf<"quiz"> }) {
  const t = useTranslations("templateDecks.slide");
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;

  const stateOf = (index: number) => {
    if (!answered) return undefined;
    if (index === slide.answer) return "correct";
    return index === picked ? "wrong" : "dim";
  };

  return (
    <div className="td-content td-enter">
      <div>
        <p className="td-eyebrow">{t("quiz")}</p>
        <h2
          className="td-heading td-text"
          style={{ color: "var(--td-ink)", fontSize: "calc(var(--u) * 3.6)" }}
        >
          {slide.question}
        </h2>
      </div>
      <div className="td-list" role="group" aria-label={t("quizOptions")}>
        {slide.options.map((option, index) => {
          const state = stateOf(index);
          return (
            <button
              key={index}
              type="button"
              className="td-option"
              data-state={state}
              disabled={answered}
              onClick={() => setPicked(index)}
            >
              <span className="td-marker" aria-hidden="true">
                {state === "correct" ? (
                  <Check style={{ width: "70%", height: "70%" }} strokeWidth={3} />
                ) : state === "wrong" ? (
                  <X style={{ width: "70%", height: "70%" }} strokeWidth={3} />
                ) : (
                  LETTERS[index]
                )}
              </span>
              <span className="td-text" style={{ flex: 1 }}>
                {option}
              </span>
              {state === "correct" && <span className="sr-only">{t("correct")}</span>}
              {state === "wrong" && <span className="sr-only">{t("wrong")}</span>}
            </button>
          );
        })}
      </div>
      <p className="td-small" role="status" style={{ margin: 0, minHeight: "1.4em" }}>
        {answered &&
          (picked === slide.answer
            ? t("correct")
            : t("wrongWithAnswer", { answer: LETTERS[slide.answer] }))}
      </p>
    </div>
  );
}
