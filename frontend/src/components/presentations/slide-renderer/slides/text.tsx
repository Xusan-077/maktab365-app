"use client";

import {
  DEFAULT_TITLES,
  SLIDE_WORDS,
  type CodeSlide,
  type DefinitionSlide,
  type QuoteSlide,
  type SubtitleDescriptionSlide,
  type TaskSlide,
} from "@/lib/presentations/slide-renderer/slides";
import { FitText } from "../FitText";
import { fontStack } from "../fonts";
import { Card, SIZE, SlideHeading, useFonts, useKind } from "../parts";

/** Dastur kodi shrifti (backend `code.py` `FONT`). */
const CODE_FONT = fontStack("Courier New");

// --- subtitle_description: kichik sarlavha (ajratilgan rangda) va izoh matni ---

export function SubtitleDescriptionView({ slide }: { slide: SubtitleDescriptionSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 flex-col gap-[28px]">
        <FitText
          text={slide.subtitle}
          max={SIZE.large}
          lineHeight={1.15}
          className="shrink-0 basis-[24%]"
          font={fonts.heading}
          style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.accentText }}
        />
        <FitText
          text={slide.description}
          max={SIZE.body}
          lineHeight={1.4}
          className="flex-1"
          font={fonts.body}
        />
      </div>
    </SlideHeading>
  );
}

// --- definition: atama (sarlavha o'rnida) va ta'rif — chapda accent chiziq bilan ---

export function DefinitionView({ slide }: { slide: DefinitionSlide }) {
  const fonts = useFonts();
  return (
    <SlideHeading title={slide.term}>
      <div className="flex min-h-0 flex-1 items-center">
        <Card edge="left" className="max-h-full min-h-[45%] flex-1 py-[12px] pr-[24px] pl-[56px]">
          <FitText
            text={slide.text}
            max={SIZE.large}
            anchor="middle"
            lineHeight={1.35}
            className="flex-1"
            font={fonts.body}
          />
        </Card>
      </div>
    </SlideHeading>
  );
}

// --- quote: sarlavhasiz — katta qo'shtirnoq, iqtibos, muallif va manba (o'ngda) ---

export function QuoteView({ slide }: { slide: QuoteSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const who = [slide.author?.trim(), slide.source?.trim()].filter(Boolean) as string[];
  const lines = who.length ? [`— ${who[0]}`, ...who.slice(1)].join("\n") : "";
  return (
    <div className="flex size-full flex-col justify-center px-[4%] py-[6%]">
      <div
        aria-hidden="true"
        className="h-[120px] shrink-0 leading-none font-bold"
        style={{ fontFamily: fonts.heading, fontSize: 220, color: colors.accent }}
      >
        {"“"}
      </div>
      <FitText
        text={slide.text}
        max={64}
        anchor="middle"
        lineHeight={1.3}
        className="min-h-0 flex-[3]"
        font={fonts.heading}
        style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.heading }}
        data-testid="slide-quote"
      />
      {lines && (
        <FitText
          text={lines}
          max={SIZE.body}
          align="right"
          className="mt-[24px] min-h-0 flex-1"
          font={fonts.body}
          style={{ color: colors.muted }}
        />
      )}
    </div>
  );
}

// --- task: vazifa, belgili bandlar va maslahat ---

export function TaskView({ slide }: { slide: TaskSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const items = slide.items.filter((item) => item.trim());
  const hint = slide.hint?.trim();
  return (
    <SlideHeading title={slide.title?.trim() || DEFAULT_TITLES.task}>
      <div className="flex min-h-0 flex-1 flex-col gap-[24px]">
        <FitText
          text={slide.text}
          max={SIZE.large}
          lineHeight={1.3}
          className={items.length ? "shrink-0 basis-[30%]" : "flex-1"}
          font={fonts.body}
          style={{ fontWeight: 600 }}
        />
        {items.length > 0 && (
          <ul
            className="grid min-h-0 flex-1 content-start"
            style={{ gridTemplateRows: `repeat(${items.length}, minmax(0, 110px))`, rowGap: 8 }}
          >
            {items.map((item, index) => (
              <li key={index} className="flex min-h-0 items-center gap-[24px] pl-[8px]">
                <span
                  aria-hidden="true"
                  className="size-[20px] shrink-0 rounded-full"
                  style={{ background: colors.accent }}
                />
                <FitText
                  text={item}
                  max={SIZE.body}
                  anchor="middle"
                  className="h-full flex-1"
                  font={fonts.body}
                  group="task-item"
                />
              </li>
            ))}
          </ul>
        )}
        {hint && (
          <Card edge="left" className="shrink-0 basis-[16%] py-[6px] pr-[16px] pl-[40px]">
            <FitText
              text={`${SLIDE_WORDS.hint}: ${hint}`}
              max={SIZE.body * 0.9}
              anchor="middle"
              className="flex-1"
              font={fonts.body}
              style={{ color: colors.muted, fontStyle: "italic" }}
            />
          </Card>
        )}
      </div>
    </SlideHeading>
  );
}

// --- code: monospace, bo'shliq va qatorlar aynan (o'ralmaydi), til nomi va izoh ---

export function CodeView({ slide }: { slide: CodeSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const language = slide.language?.trim();
  const text = slide.text?.trim();
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 flex-col gap-[20px]">
        {language && (
          <p
            className="shrink-0 text-[30px] font-bold tracking-[0.08em] uppercase"
            style={{ color: colors.accentText }}
          >
            {language}
          </p>
        )}
        <Card edge="left" className="min-h-0 flex-1 py-[8px] pr-[8px] pl-[44px]">
          <FitText
            text={slide.code.replace(/\s+$/, "")}
            max={SIZE.body}
            lineHeight={1.3}
            className="flex-1"
            font={CODE_FONT}
            pre
            style={{ fontFamily: CODE_FONT }}
            data-testid="slide-code"
          />
        </Card>
        {text && (
          <FitText
            text={text}
            max={SIZE.body}
            className="shrink-0 basis-[18%]"
            font={fonts.body}
            style={{ color: colors.muted }}
          />
        )}
      </div>
    </SlideHeading>
  );
}
