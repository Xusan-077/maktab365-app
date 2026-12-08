"use client";

import {
  DEFAULT_TITLES,
  SLIDE_WORDS,
  type DidYouKnowSlide,
  type DiscussionSlide,
  type KeyTakeawaySlide,
} from "@/lib/presentations/slide-renderer/slides";
import { FitText } from "../FitText";
import { Card, SIZE, SlideHeading, useFonts, useKind } from "../parts";
import { useAreaWidth } from "./area";

/** Accent rangli blok (asosiy fikr, savol): matn `onAccent`, markazda. */
function AccentBlock({ text, max, className }: { text: string; max: number; className?: string }) {
  const { colors } = useKind();
  const fonts = useFonts();
  return (
    <div
      className={`flex min-h-0 shrink-0 px-[64px] py-[44px] ${className ?? ""}`}
      style={{
        background: colors.accent,
        color: colors.onAccent,
        borderRadius: SIZE.radius,
        boxShadow: "0 6px 24px rgb(0 0 0 / 0.12)",
      }}
      data-testid="slide-accent"
    >
      <FitText
        text={text}
        max={max}
        anchor="middle"
        align="center"
        lineHeight={1.25}
        className="flex-1"
        font={fonts.heading}
        style={{ fontFamily: fonts.heading, fontWeight: 700 }}
      />
    </div>
  );
}

// --- key_takeaway: bitta muhim jumla — katta, accent kartada ---

export function KeyTakeawayView({ slide }: { slide: KeyTakeawaySlide }) {
  return (
    <SlideHeading title={slide.title?.trim() || DEFAULT_TITLES.key_takeaway}>
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <AccentBlock text={slide.text} max={SIZE.large} className="h-[62%] w-[90%]" />
      </div>
    </SlideHeading>
  );
}

// --- did_you_know: «!» belgisi, katta matn va manba ---

export function DidYouKnowView({ slide }: { slide: DidYouKnowSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const source = slide.source?.trim();
  return (
    <SlideHeading title={slide.title?.trim() || DEFAULT_TITLES.did_you_know}>
      <Card
        edge="left"
        className="flex-1 items-stretch gap-[40px]"
        style={{ padding: "48px 56px 40px 64px" }}
      >
        <div
          aria-hidden="true"
          className="flex size-[120px] shrink-0 items-center justify-center rounded-full text-[64px] font-bold"
          style={{ background: colors.accent, color: colors.onAccent, fontFamily: fonts.heading }}
        >
          !
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[20px]">
          <FitText
            text={slide.text}
            max={SIZE.large}
            anchor="middle"
            lineHeight={1.35}
            className="flex-1"
            font={fonts.body}
          />
          {source && (
            <FitText
              text={`${SLIDE_WORDS.source}: ${source}`}
              max={SIZE.body * 0.8}
              align="right"
              className="shrink-0 basis-[14%]"
              font={fonts.body}
              style={{ color: colors.cardMuted, fontStyle: "italic" }}
            />
          )}
        </div>
      </Card>
    </SlideHeading>
  );
}

// --- discussion: katta savol (accent) va 0–4 yordamchi savol kartalarda ---

export function DiscussionView({ slide }: { slide: DiscussionSlide }) {
  const fonts = useFonts();
  const width = useAreaWidth();
  const prompts = slide.prompts.filter((prompt) => prompt.trim());
  const columns = !prompts.length ? 1 : width / prompts.length >= 380 ? prompts.length : 2;
  return (
    <SlideHeading title={slide.title?.trim() || DEFAULT_TITLES.discussion}>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-[34px]">
        <AccentBlock
          text={slide.question}
          max={SIZE.large * 0.9}
          className={prompts.length ? "basis-[42%]" : "basis-[70%]"}
        />
        {prompts.length > 0 && (
          <div
            className="grid min-h-0 flex-1"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              gridAutoRows: "minmax(0, 1fr)",
              gap: SIZE.gap * 0.8,
            }}
          >
            {prompts.map((prompt, index) => (
              <Card key={index} edge="left" className="px-[34px] py-[22px]">
                <FitText
                  text={prompt}
                  max={SIZE.body}
                  anchor="middle"
                  align="center"
                  className="flex-1"
                  font={fonts.body}
                  group="prompt"
                />
              </Card>
            ))}
          </div>
        )}
      </div>
    </SlideHeading>
  );
}
