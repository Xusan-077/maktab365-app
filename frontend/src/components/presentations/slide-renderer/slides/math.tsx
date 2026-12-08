"use client";

import {
  SLIDE_WORDS,
  type FormulaSlide,
  type SolutionStepsSlide,
} from "@/lib/presentations/slide-renderer/slides";
import { FitText } from "../FitText";
import { Badge, Card, SIZE, SlideHeading, useFonts, useKind } from "../parts";

// --- formula: katta formula (KaTeX), izoh va belgilar ro'yxati (2 ustun) ---

export function FormulaView({ slide }: { slide: FormulaSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const text = slide.text?.trim();
  const symbols = slide.symbols.filter((item) => item.symbol.trim() || item.meaning.trim());
  const symbolRows = Math.ceil(symbols.length / 2);
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 flex-col gap-[24px]">
        <FitText
          text={slide.formula}
          tex
          max={96}
          anchor="middle"
          align="center"
          lineHeight={1.2}
          className="min-h-0 flex-[3]"
          style={{ color: colors.heading }}
          data-testid="slide-formula"
        />
        {text && (
          <FitText
            text={text}
            max={SIZE.body}
            align="center"
            anchor="middle"
            className="min-h-0 flex-1"
            font={fonts.body}
            style={{ color: colors.muted }}
          />
        )}
        {symbols.length > 0 && (
          <dl
            className="grid min-h-0 flex-[2]"
            style={{
              gridTemplateColumns: `repeat(${symbols.length > 1 ? 2 : 1}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${symbolRows}, minmax(0, 1fr))`,
              columnGap: SIZE.gap * 2,
            }}
          >
            {symbols.map((item, index) => (
              <Card key={index} edge="left" className="items-center gap-[24px] py-[4px] pl-[34px]">
                <FitText
                  text={item.symbol}
                  tex
                  max={SIZE.body}
                  anchor="middle"
                  className="h-full shrink-0 basis-[38%]"
                  group="symbol"
                  style={{ color: colors.accentText }}
                />
                <FitText
                  text={`— ${item.meaning}`}
                  max={SIZE.body}
                  anchor="middle"
                  className="h-full flex-1"
                  font={fonts.body}
                  group="symbol-meaning"
                />
              </Card>
            ))}
          </dl>
        )}
      </div>
    </SlideHeading>
  );
}

// --- solution_steps: shart, raqamli qadamlar (matn va formula) va javob ---

export function SolutionStepsView({ slide }: { slide: SolutionStepsSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const answer = slide.answer?.trim();
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 flex-col gap-[20px]">
        <Card edge="left" className="shrink-0 basis-[16%] py-[4px] pr-[8px] pl-[40px]">
          <FitText
            text={slide.problem}
            max={SIZE.body}
            anchor="middle"
            className="flex-1"
            font={fonts.body}
            style={{ fontWeight: 700 }}
          />
        </Card>
        <ol
          className="grid min-h-0 flex-1 content-center"
          style={{
            gridTemplateRows: `repeat(${slide.steps.length}, minmax(0, 120px))`,
            rowGap: 12,
          }}
        >
          {slide.steps.map((step, index) => (
            <li key={index} className="flex min-h-0 items-center gap-[28px]">
              <Badge label={String(index + 1)} size={60} fontSize={30} />
              <FitText
                text={step.text}
                max={SIZE.body}
                anchor="middle"
                className="h-full flex-1"
                font={fonts.body}
                group="step-text"
              />
              {step.formula?.trim() && (
                <FitText
                  // Qator past — kasr ixchamroq (`	extstyle`), shrift kattaroq qoladi.
                  text={`\\textstyle ${step.formula}`}
                  tex
                  max={SIZE.body * 1.1}
                  anchor="middle"
                  className="h-full flex-1"
                  style={{ color: colors.heading }}
                />
              )}
            </li>
          ))}
        </ol>
        {answer && (
          <FitText
            text={`${SLIDE_WORDS.answer}: ${answer}`}
            max={SIZE.large}
            anchor="middle"
            className="shrink-0 basis-[14%]"
            font={fonts.heading}
            style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.accentText }}
            data-testid="slide-answer"
          />
        )}
      </div>
    </SlideHeading>
  );
}
