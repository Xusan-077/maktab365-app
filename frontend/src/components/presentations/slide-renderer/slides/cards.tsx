"use client";

import {
  DEFAULT_TITLES,
  type Cards4Slide,
  type CardsSlide,
  type FactsSlide,
  type VocabularySlide,
} from "@/lib/presentations/slide-renderer/slides";
import { FitText } from "../FitText";
import { Badge, Card, SIZE, SlideHeading, useFonts, useKind } from "../parts";
import { useAreaWidth, useBodyHeight } from "./area";

export interface GridCard {
  title: string;
  text: string;
  /** Kichik izoh (masalan, lug'atdagi misol). */
  note?: string | null;
}

/**
 * Kartalar to'ri (`cards_4`, `cards_2x2`, `cards_3`, `vocabulary`): tepada accent chiziq, ixtiyoriy
 * raqam doirasi, sarlavha va matn. Bir roldagi matnlar hamma kartada bir xil o'lchamda (`group`).
 */
export function CardGrid({
  cards,
  columns,
  numbered = true,
  maxHeight = 640,
}: {
  cards: GridCard[];
  columns: number;
  numbered?: boolean;
  maxHeight?: number;
}) {
  const fonts = useFonts();
  const { colors } = useKind();
  // Past hududda (bir qator ~260px dan past) karta ichi ixchamlashadi — matnga joy qolsin.
  const rows = Math.ceil(cards.length / Math.max(columns, 1));
  const rowHeight = (Math.min(useBodyHeight(), maxHeight) - SIZE.gap * (rows - 1)) / rows;
  const compact = rowHeight < 260;
  const badge = compact ? 54 : SIZE.badge;
  const pad = compact ? 20 : SIZE.pad;
  return (
    <div className="flex min-h-0 flex-1 items-center">
      <div
        className="grid size-full"
        style={{
          maxHeight,
          gridTemplateColumns: `repeat(${Math.max(columns, 1)}, minmax(0, 1fr))`,
          gridAutoRows: "minmax(0, 1fr)",
          gap: SIZE.gap,
        }}
      >
        {cards.map((card, index) => (
          <Card
            key={index}
            className="flex-col"
            style={{
              padding: `${pad + SIZE.edge}px 0 0`,
              gap: compact ? 8 : 16,
            }}
          >
            <div
              className="flex shrink-0 items-center"
              style={{ height: badge, gap: compact ? 16 : 20 }}
            >
              {numbered && <Badge label={String(index + 1)} size={badge} />}
              <FitText
                text={card.title}
                max={numbered ? SIZE.body : SIZE.cardTitle}
                anchor="middle"
                lineHeight={1.1}
                className="h-full flex-1"
                font={fonts.heading}
                group="card-title"
                style={{
                  fontFamily: fonts.heading,
                  fontWeight: 700,
                  color: numbered ? undefined : colors.accentText,
                }}
              />
            </div>
            <FitText
              text={card.text}
              max={SIZE.body}
              className="flex-[3] basis-0"
              font={fonts.body}
              group="card-text"
            />
            {card.note && (
              <FitText
                text={card.note}
                max={SIZE.body * 0.85}
                className="flex-[2] basis-0"
                font={fonts.body}
                group="card-note"
                style={{ color: colors.muted, fontStyle: "italic" }}
              />
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

// --- cards_4: 1–4 karta bir qatorda (tor hududda 2×2) ---

export function Cards4View({ slide }: { slide: Cards4Slide }) {
  const width = useAreaWidth();
  const count = slide.items.length;
  return (
    <SlideHeading title={slide.title}>
      <CardGrid cards={slide.items} columns={count === 4 && width < 1300 ? 2 : count} />
    </SlideHeading>
  );
}

// --- cards_2x2: doim 2 ustun; cards_3: bir qatorda (tor hududda ustma-ust) ---

export function CardsView({ slide }: { slide: CardsSlide }) {
  const width = useAreaWidth();
  const count = slide.items.length;
  const columns =
    slide.type === "cards_2x2" ? (width < 600 ? 1 : 2) : width / count >= 360 ? count : 1;
  return (
    <SlideHeading title={slide.title}>
      <CardGrid
        cards={slide.items}
        columns={columns}
        maxHeight={slide.type === "cards_3" ? 600 : 700}
      />
    </SlideHeading>
  );
}

// --- vocabulary: so'z, tarjima va misol — raqamsiz kartalar ---

export function VocabularyView({ slide }: { slide: VocabularySlide }) {
  const width = useAreaWidth();
  const count = slide.words.length;
  const columns =
    count > 4 ? (width >= 1300 ? 3 : 2) : count === 4 ? 2 : width / count >= 380 ? count : 1;
  return (
    <SlideHeading title={slide.title?.trim() || DEFAULT_TITLES.vocabulary}>
      <CardGrid
        numbered={false}
        columns={columns}
        maxHeight={700}
        cards={slide.words.map((word) => ({
          title: word.word,
          text: word.translation,
          note: word.example,
        }))}
      />
    </SlideHeading>
  );
}

// --- facts, statistics: katta qiymat (accent) va nomi ---

export function FactsView({ slide }: { slide: FactsSlide }) {
  const fonts = useFonts();
  const { colors } = useKind();
  const width = useAreaWidth();
  const count = slide.stats.length;
  const columns = width / count >= 380 ? count : count === 4 ? 2 : 1;
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 items-center">
        <div
          className="grid size-full max-h-[520px]"
          style={{
            gridTemplateColumns: `repeat(${Math.max(columns, 1)}, minmax(0, 1fr))`,
            gridAutoRows: "minmax(0, 1fr)",
            gap: SIZE.gap,
          }}
        >
          {slide.stats.map((stat, index) => (
            <Card
              key={index}
              className="flex-col items-stretch gap-[14px]"
              style={{ padding: `${SIZE.pad + SIZE.edge}px ${SIZE.pad}px ${SIZE.pad}px` }}
            >
              <FitText
                text={stat.value}
                max={SIZE.number}
                anchor="bottom"
                align="center"
                lineHeight={1.05}
                className="basis-[48%]"
                font={fonts.heading}
                group="stat-value"
                style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.accentText }}
              />
              <FitText
                text={stat.label}
                max={SIZE.body}
                align="center"
                className={stat.text?.trim() ? "shrink-0 basis-[18%]" : "flex-1"}
                font={fonts.body}
                group="stat-label"
                style={{ fontWeight: stat.text?.trim() ? 700 : undefined }}
              />
              {stat.text?.trim() && (
                <FitText
                  text={stat.text}
                  max={SIZE.body * 0.85}
                  align="center"
                  className="flex-1"
                  font={fonts.body}
                  group="stat-text"
                  style={{ color: colors.muted }}
                />
              )}
            </Card>
          ))}
        </div>
      </div>
    </SlideHeading>
  );
}
