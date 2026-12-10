"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/presentations/stage";
import {
  backgroundOf,
  toSupported,
  type AnySlide,
  type SupportedSlide,
} from "@/lib/presentations/slide-renderer/slides";
import { adaptKind, type ResolvedTheme } from "@/lib/presentations/slide-renderer/theme";
import {
  resolveBackground,
  type SlideBackgrounds,
} from "@/lib/presentations/slide-renderer/background";
import { hasElementDefs, type SlideLayouts } from "@/lib/presentations/slide-renderer/layout";
import { cn } from "@/lib/utils/cn";
import { FitGroup, FitReportContext } from "./FitText";
import { fontStack } from "./fonts";
import { LayoutBody } from "./LayoutBody";
import { ImageUrlContext, KindContext, type ImageUrlResolver } from "./parts";
import { DidYouKnowView, DiscussionView, KeyTakeawayView } from "./slides/callouts";
import { Cards4View, CardsView, FactsView, VocabularyView } from "./slides/cards";
import { BeforeAfterView, CauseEffectView, ComparisonView, ProsConsView } from "./slides/compare";
import { CategoryChartView, PieChartView } from "./slides/charts";
import {
  FillBlanksView,
  PlanView,
  PointsView,
  QuestionListView,
  SummaryView,
  TimelineView,
  TitleView,
} from "./slides/kinds";
import { FormulaView, SolutionStepsView } from "./slides/math";
import {
  FullImageView,
  ImageGalleryView,
  ImageTextView,
  LabeledDiagramView,
  PersonProfileView,
} from "./slides/media";
import { CycleView, ProcessStepsView, PyramidView, VerticalTimelineView } from "./slides/sequence";
import {
  CodeView,
  DefinitionView,
  QuoteView,
  SubtitleDescriptionView,
  TaskView,
} from "./slides/text";

export interface SlideRendererProps {
  slide: AnySlide;
  /** `resolveTheme(template.html_theme)`. */
  theme: ResolvedTheme;
  className?: string;
  /** Eng kichik shriftda ham sig'magan matnlar (bo'sh — hammasi sig'di). */
  onOverflow?: (texts: string[]) => void;
  /** Rasm yo'li (`image.asset_id`) → manzil. Berilmasa faqat JSON'dagi `image.url` ishlatiladi;
   * rasm bo'lmasa — backend kabi tavsifli joy yoki matn kengayadi. */
  imageUrl?: ImageUrlResolver;
  /** Shablonning elementlar maketi (`template.slide_layouts`). Berilsa (bo'sh `{}` ham) maketli
   * turlar absolute elementlar bilan chiziladi — saqlanmagan tur standart joylarda (`ELEMENT_DEFS`);
   * berilmasa (`null`) — renderer'ning o'z kartali maketi. */
  layouts?: SlideLayouts | null;
  /** Shablonning tur fonlari (`template.slide_backgrounds`): shu tur uchun saqlangani bo'lsa
   * odatiy fon o'rniga shu chiziladi (matn ranglari unga moslanadi), bo'lmasa — shablon foni. */
  backgrounds?: SlideBackgrounds | null;
  /** Mavzu matni bo'sh elementlarda namuna matn (maket muharriri). */
  placeholders?: boolean;
  /** Sahna ustidagi qatlam (muharrir): 1920 × 1080 sahna ichida, `scale` — sahna masshtabi. */
  overlay?: (scale: number) => ReactNode;
}

function SlideBody({ slide }: { slide: SupportedSlide }) {
  switch (slide.type) {
    case "title":
      return <TitleView slide={slide} />;
    case "plan":
      return <PlanView slide={slide} />;
    case "cards_4":
      return <Cards4View slide={slide} />;
    case "timeline":
      return <TimelineView slide={slide} />;
    case "summary":
      return <SummaryView slide={slide} />;
    case "cards_2x2":
    case "cards_3":
      return <CardsView slide={slide} />;
    case "facts":
    case "statistics":
      return <FactsView slide={slide} />;
    case "did_you_know":
      return <DidYouKnowView slide={slide} />;
    case "points":
      return <PointsView slide={slide} />;
    case "key_takeaway":
      return <KeyTakeawayView slide={slide} />;
    case "vocabulary":
      return <VocabularyView slide={slide} />;
    case "discussion":
      return <DiscussionView slide={slide} />;
    case "comparison_2":
    case "comparison_3":
      return <ComparisonView slide={slide} />;
    case "pros_cons":
      return <ProsConsView slide={slide} />;
    case "before_after":
      return <BeforeAfterView slide={slide} />;
    case "cause_effect":
      return <CauseEffectView slide={slide} />;
    case "vertical_timeline":
      return <VerticalTimelineView slide={slide} />;
    case "process_steps":
      return <ProcessStepsView slide={slide} />;
    case "cycle":
      return <CycleView slide={slide} />;
    case "pyramid":
      return <PyramidView slide={slide} />;
    case "subtitle_description":
      return <SubtitleDescriptionView slide={slide} />;
    case "definition":
      return <DefinitionView slide={slide} />;
    case "quote":
      return <QuoteView slide={slide} />;
    case "formula":
      return <FormulaView slide={slide} />;
    case "solution_steps":
      return <SolutionStepsView slide={slide} />;
    case "task":
      return <TaskView slide={slide} />;
    case "code":
      return <CodeView slide={slide} />;
    case "quiz":
    case "true_false":
      return <QuestionListView slide={slide} />;
    case "fill_blanks":
      return <FillBlanksView slide={slide} />;
    case "bar_chart":
    case "line_chart":
      return <CategoryChartView slide={slide} />;
    case "pie_chart":
      return <PieChartView slide={slide} />;
    case "image_text":
      return <ImageTextView slide={slide} />;
    case "full_image":
      return <FullImageView slide={slide} />;
    case "image_gallery":
      return <ImageGalleryView slide={slide} />;
    case "person_profile":
      return <PersonProfileView slide={slide} />;
    case "labeled_diagram":
      return <LabeledDiagramView slide={slide} />;
    default: {
      const never: never = slide;
      return never;
    }
  }
}

function Unsupported({ type }: { type: string }) {
  const t = useTranslations("slideRenderer");
  return (
    <div className="flex size-full items-center justify-center">
      <p
        className="rounded-[22px] border-4 border-dashed px-[48px] py-[32px] text-[40px] font-semibold"
        style={{ borderColor: "currentColor" }}
      >
        {t("unsupported", { type })}
      </p>
    </div>
  );
}

/** Konteyner eniga moslashuvchi 16:9 sahna: ichida 1920 × 1080, `transform: scale`. */
function Stage({
  children,
  label,
  overlay,
}: {
  children: ReactNode;
  label?: string;
  overlay?: (scale: number) => ReactNode;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useLayoutEffect(() => {
    const element = outer.current;
    if (!element) return;
    const update = () => setScale(element.clientWidth / STAGE_WIDTH);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={outer}
      className="relative aspect-video w-full overflow-hidden"
      role="img"
      aria-label={label}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          transform: `scale(${scale})`,
          visibility: scale ? "visible" : "hidden",
        }}
      >
        {children}
        {overlay && scale > 0 ? overlay(scale) : null}
      </div>
    </div>
  );
}

/**
 * Slayd JSON'i (backend `deck/kinds` sxemasi) → HTML slayd shablon temasida. Admin'ga bog'lanmagan:
 * o'quvchi pleerida ham shu komponent ishlatiladi. Fon — shablondan chiqarilgan rasm, matn xavfsiz
 * hududda, joylashuv flex/grid; matn `FitText` bilan sig'diriladi.
 */
export function SlideRenderer({
  slide,
  theme,
  className,
  onOverflow,
  imageUrl,
  layouts,
  backgrounds,
  placeholders,
  overlay,
}: SlideRendererProps) {
  const defaultKind = theme[backgroundOf(slide)];
  // O'z foni bo'lsa: shu fon va uning ustidagi qoraytirish; matn ranglari fon yorqinligiga moslanadi.
  const custom = resolveBackground(backgrounds?.[slide.type], theme, defaultKind.surface);
  const kind = custom ? adaptKind(defaultKind, custom.surface) : defaultKind;
  const { safeArea, colors } = kind;
  const overflowing = useRef(new Map<string, string>());
  const [overflow, setOverflow] = useState<string[]>([]);

  const report = useCallback((id: string, text: string, value: boolean) => {
    const map = overflowing.current;
    if (value === map.has(id)) return;
    if (value) map.set(id, text);
    else map.delete(id);
    setOverflow([...map.values()]);
  }, []);

  useEffect(() => {
    onOverflow?.(overflow);
  }, [overflow, onOverflow]);

  const supported = toSupported(slide);
  // Backend `layout_render.has_layout` bilan bir xil: maket berilgan bo'lsa (bo'sh `{}` ham) maketli
  // tur shu tur uchun saqlanmagan bo'lsa ham standart joylarda chiziladi — PPTX/PDF ham shunday.
  const laidOut = layouts != null && hasElementDefs(slide.type);
  const title = typeof slide.title === "string" ? slide.title : undefined;

  return (
    <div className={cn("bg-surface overflow-hidden", className)} data-slide-type={slide.type}>
      <Stage label={title} overlay={overlay}>
        <KindContext.Provider value={kind}>
          <ImageUrlContext.Provider value={imageUrl ?? null}>
            <FitReportContext.Provider value={report}>
              <FitGroup>
                <div
                  className="relative size-full"
                  style={{
                    // O'z foni bor — shablon rasmi umuman ishlatilmaydi (rang/gradient uning ustida
                    // qolib ketmasin).
                    ...(custom?.style ?? {
                      backgroundColor: "#FFFFFF",
                      backgroundImage: kind.background ? `url("${kind.background}")` : undefined,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }),
                    color: colors.text,
                    fontFamily: fontStack(kind.bodyFont),
                  }}
                  data-background={custom ? "custom" : "template"}
                >
                  {custom?.overlay && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        backgroundColor: custom.overlay.color,
                        opacity: custom.overlay.opacity,
                      }}
                      data-testid="slide-overlay"
                    />
                  )}
                  {laidOut ? (
                    <LayoutBody slide={slide} layouts={layouts} placeholders={placeholders} />
                  ) : (
                    <div
                      className="absolute flex flex-col"
                      style={{
                        left: `${safeArea.left}%`,
                        top: `${safeArea.top}%`,
                        right: `${safeArea.right}%`,
                        bottom: `${safeArea.bottom}%`,
                      }}
                      data-testid="slide-area"
                    >
                      {supported ? (
                        <SlideBody slide={supported} />
                      ) : (
                        <Unsupported type={slide.type} />
                      )}
                    </div>
                  )}
                </div>
              </FitGroup>
            </FitReportContext.Provider>
          </ImageUrlContext.Provider>
        </KindContext.Provider>
      </Stage>
    </div>
  );
}
