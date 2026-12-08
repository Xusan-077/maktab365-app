"use client";

import type { ReactNode } from "react";
import {
  SLIDE_WORDS,
  type BeforeAfterSlide,
  type CauseEffectSlide,
  type ComparisonSlide,
  type ProsConsSlide,
} from "@/lib/presentations/slide-renderer/slides";
import { FitText } from "../FitText";
import {
  Badge,
  Card,
  SIZE,
  SlideHeading,
  toneColors,
  useFonts,
  useKind,
  type Tone,
} from "../parts";
import { useAreaWidth } from "./area";

/** Band belgisi: kichik doira, yoki belgi (`+`, `−`) doira ichida. */
type Marker = "dot" | "+" | "−";

interface ListColumnProps {
  title: string;
  items: string[];
  tone?: Tone;
  marker?: Marker;
  /** Ustunlar orasida bandlar bir xil bo'yda — eng uzun ustun bandlari soni. */
  rows: number;
}

/**
 * Ustun: tepada accent chiziq, sarlavha (tomon rangida) va belgili bandlar. Fon yo'q — matn slayd
 * foni ustida. Hamma ustunlarda sarlavha va band shrifti bir xil (`group`).
 */
function ListColumn({ title, items, tone = "a", marker = "dot", rows }: ListColumnProps) {
  const fonts = useFonts();
  const { colors } = useKind();
  const { fill, text } = toneColors(colors, tone);
  return (
    <Card
      color={fill}
      className="flex-1 flex-col gap-[14px]"
      style={{ paddingTop: SIZE.edge + 18 }}
    >
      <FitText
        text={title}
        max={SIZE.cardTitle}
        anchor="middle"
        lineHeight={1.1}
        className="h-[70px] shrink-0"
        font={fonts.heading}
        group="column-title"
        style={{ fontFamily: fonts.heading, fontWeight: 700, color: text }}
      />
      <ul
        className="grid min-h-0 flex-1 content-start"
        style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 150px))`, rowGap: 12 }}
      >
        {items.map((item, index) => (
          <li key={index} className="flex min-h-0 items-center gap-[20px]">
            {marker === "dot" ? (
              <span
                aria-hidden="true"
                className="size-[18px] shrink-0 rounded-full"
                style={{ background: fill }}
              />
            ) : (
              <Badge label={marker} size={44} tone={tone} fontSize={34} />
            )}
            <FitText
              text={item}
              max={SIZE.body}
              anchor="middle"
              className="h-full flex-1"
              font={fonts.body}
              group="column-item"
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** O'ngga strelka (SVG — shriftga bog'liq emas). */
function Arrow({ tone = "a" }: { tone?: Tone }) {
  const { colors } = useKind();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 60 40"
      className="w-[60px] shrink-0 self-center"
      style={{ color: toneColors(colors, tone).fill }}
    >
      <path
        d="M4 20h44M34 6l16 14-16 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Columns({ children, count }: { children: ReactNode; count: number }) {
  return (
    <div
      className="grid min-h-0 flex-1"
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))`, columnGap: SIZE.gap * 2 }}
    >
      {children}
    </div>
  );
}

const longest = (...lists: string[][]) => Math.max(1, ...lists.map((list) => list.length));

// --- comparison_2, comparison_3: ikki/uch ustun (tor hududda uch ustun ostma-ost emas — sig'diriladi) ---

export function ComparisonView({ slide }: { slide: ComparisonSlide }) {
  const rows = longest(...slide.columns.map((column) => column.items));
  return (
    <SlideHeading title={slide.title}>
      <Columns count={slide.columns.length}>
        {slide.columns.map((column, index) => (
          <ListColumn
            key={index}
            title={column.title}
            items={column.items}
            rows={rows}
            tone={slide.type === "comparison_2" && index === 1 ? "b" : "a"}
          />
        ))}
      </Columns>
    </SlideHeading>
  );
}

// --- pros_cons: «+» va «−» ---

export function ProsConsView({ slide }: { slide: ProsConsSlide }) {
  const rows = longest(slide.pros, slide.cons);
  return (
    <SlideHeading title={slide.title}>
      <Columns count={2}>
        <ListColumn title={slide.prosTitle} items={slide.pros} rows={rows} marker="+" />
        <ListColumn title={slide.consTitle} items={slide.cons} rows={rows} marker={"−"} tone="b" />
      </Columns>
    </SlideHeading>
  );
}

// --- before_after: avval → keyin ---

export function BeforeAfterView({ slide }: { slide: BeforeAfterSlide }) {
  const rows = longest(slide.before.items, slide.after.items);
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 gap-[28px]">
        <div className="flex min-w-0 flex-1">
          <ListColumn title={slide.before.title} items={slide.before.items} rows={rows} tone="b" />
        </div>
        <Arrow />
        <div className="flex min-w-0 flex-1">
          <ListColumn title={slide.after.title} items={slide.after.items} rows={rows} />
        </div>
      </div>
    </SlideHeading>
  );
}

// --- cause_effect: sabablar → (voqea) → oqibatlar ---

export function CauseEffectView({ slide }: { slide: CauseEffectSlide }) {
  const fonts = useFonts();
  const { colors } = useKind();
  const width = useAreaWidth();
  const rows = longest(slide.causes, slide.effects);
  const event = slide.event?.trim();
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 gap-[24px]">
        <div className="flex min-w-0 flex-1">
          <ListColumn title={SLIDE_WORDS.causes} items={slide.causes} rows={rows} tone="b" />
        </div>
        <Arrow />
        {event && (
          <>
            <div className="flex shrink-0 items-center" style={{ width: width * 0.18 }}>
              <Card edge="left" className="h-[45%] flex-1 py-[8px] pr-[4px] pl-[30px]">
                <FitText
                  text={event}
                  max={SIZE.cardTitle}
                  anchor="middle"
                  lineHeight={1.15}
                  className="flex-1"
                  font={fonts.heading}
                  style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.accentText }}
                  data-testid="slide-event"
                />
              </Card>
            </div>
            <Arrow />
          </>
        )}
        <div className="flex min-w-0 flex-1">
          <ListColumn title={SLIDE_WORDS.effects} items={slide.effects} rows={rows} />
        </div>
      </div>
    </SlideHeading>
  );
}
