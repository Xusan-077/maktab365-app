"use client";

import {
  DEFAULT_TITLES,
  type PlanSlide,
  type FillBlanksSlide,
  type PointsSlide,
  type QuestionListSlide,
  type SummarySlide,
  type TimelineSlide,
  type TitleSlide,
} from "@/lib/presentations/slide-renderer/slides";
import { FitText } from "../FitText";
import { Card, SIZE, SlideHeading, useFonts, useKind } from "../parts";
import { useAreaWidth } from "./area";
import { NumberedRows } from "./NumberedRows";

// --- title ---

export function TitleView({ slide }: { slide: TitleSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const subtitle = slide.subtitle?.trim();
  return (
    <div className="flex size-full flex-col items-center">
      <FitText
        text={slide.title}
        max={SIZE.coverTitle}
        min={SIZE.coverTitleMin}
        anchor={subtitle ? "bottom" : "middle"}
        align="center"
        lineHeight={1.08}
        className={subtitle ? "w-full basis-[55%]" : "w-full flex-1"}
        font={fonts.heading}
        style={{ fontFamily: fonts.heading, color: colors.heading, fontWeight: 700 }}
        data-testid="slide-title"
      />
      {subtitle && (
        <>
          <div
            className="mt-[22px] w-[min(230px,30%)] shrink-0 rounded-full"
            style={{ height: SIZE.edge, background: colors.accentText }}
          />
          <FitText
            text={subtitle}
            max={SIZE.coverSubtitle}
            align="center"
            className="mt-[40px] w-[92%] flex-1"
            font={fonts.body}
            style={{ color: colors.text }}
          />
        </>
      )}
    </div>
  );
}

// --- plan ---

export function PlanView({ slide }: { slide: PlanSlide }) {
  const width = useAreaWidth();
  const columns = slide.items.length > 4 && width >= 1000 ? 2 : 1;
  return (
    <SlideHeading title={slide.title?.trim() || DEFAULT_TITLES.plan}>
      <NumberedRows items={slide.items} maxRow={130} columns={columns} />
    </SlideHeading>
  );
}

// --- points: belgili bandlar (4 tadan ko'p va keng hududda — 2 ustun) ---

export function PointsView({ slide }: { slide: PointsSlide }) {
  const width = useAreaWidth();
  const columns = slide.items.length > 4 && width >= 1000 ? 2 : 1;
  return (
    <SlideHeading title={slide.title}>
      <NumberedRows items={slide.items} maxRow={150} columns={columns} marker="dot" />
    </SlideHeading>
  );
}

// --- quiz, true_false: savollar / tasdiqlar raqamli ro'yxatda (4 tadan ko'p va keng hududda — 2 ustun) ---

export function QuestionListView({ slide }: { slide: QuestionListSlide }) {
  const width = useAreaWidth();
  const items = slide.items.filter((item) => item.trim());
  const columns = items.length > 4 && width >= 1000 ? 2 : 1;
  return (
    <SlideHeading title={slide.title?.trim() || DEFAULT_TITLES[slide.type]}>
      <NumberedRows items={items} maxRow={150} columns={columns} />
    </SlideHeading>
  );
}

// --- fill_blanks: gaplar, `___` o'rnida chiziq (javob slaydda emas — backend izohga yozadi) ---

/** Backend `fill_blanks.SHOWN` bilan bir xil. */
const BLANK_SHOWN = "________";

export function FillBlanksView({ slide }: { slide: FillBlanksSlide }) {
  const items = slide.sentences.map((sentence) => sentence.replaceAll("___", BLANK_SHOWN));
  return (
    <SlideHeading title={slide.title?.trim() || DEFAULT_TITLES.fill_blanks}>
      <NumberedRows items={items} maxRow={150} />
    </SlideHeading>
  );
}

// --- summary ---

export function SummaryView({ slide }: { slide: SummarySlide }) {
  return (
    <SlideHeading title={slide.title?.trim() || DEFAULT_TITLES.summary}>
      <NumberedRows items={slide.items} maxRow={173} />
    </SlideHeading>
  );
}

// --- timeline ---

export function TimelineView({ slide }: { slide: TimelineSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const grid = {
    gridTemplateColumns: `repeat(${slide.events.length}, minmax(0, 1fr))`,
    gap: SIZE.gap,
  };
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        <div className="flex max-h-[600px] min-h-0 flex-1 flex-col">
          <div className="grid shrink-0" style={{ ...grid, height: 80 }}>
            {slide.events.map((event, index) => (
              <FitText
                key={index}
                text={event.date}
                max={SIZE.date}
                min={SIZE.dateMin}
                anchor="bottom"
                align="center"
                lineHeight={1.05}
                font={fonts.heading}
                group="date"
                style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.accentText }}
              />
            ))}
          </div>
          <div
            className="relative my-[22px] grid shrink-0 items-center"
            style={{ ...grid, height: 26 }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 -translate-y-1/2"
              style={{ height: 4, background: colors.accent }}
            />
            {slide.events.map((_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="relative mx-auto size-[26px] rounded-full"
                style={{ background: colors.accent }}
              />
            ))}
          </div>
          <div className="grid min-h-0 flex-1" style={grid}>
            {slide.events.map((event, index) => (
              <Card
                key={index}
                className="flex-col gap-[12px]"
                style={{ padding: `${SIZE.pad + SIZE.edge}px ${SIZE.pad * 0.8}px ${SIZE.pad}px` }}
              >
                {event.title?.trim() && (
                  <FitText
                    text={event.title}
                    max={SIZE.body}
                    anchor="middle"
                    align="center"
                    lineHeight={1.1}
                    className="shrink-0 basis-[28%]"
                    font={fonts.heading}
                    group="event-title"
                    style={{ fontFamily: fonts.heading, fontWeight: 700 }}
                  />
                )}
                <FitText
                  text={event.text}
                  max={SIZE.body}
                  align="center"
                  className="flex-1"
                  font={fonts.body}
                  group="event-text"
                />
              </Card>
            ))}
          </div>
        </div>
      </div>
    </SlideHeading>
  );
}
