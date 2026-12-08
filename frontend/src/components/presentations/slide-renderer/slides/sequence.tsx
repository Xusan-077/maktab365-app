"use client";

import type {
  PyramidSlide,
  StepsSlide,
  VerticalTimelineSlide,
} from "@/lib/presentations/slide-renderer/slides";
import { FitText } from "../FitText";
import { Badge, Card, SIZE, SlideHeading, useFonts, useKind } from "../parts";
import { useAreaWidth, useBodyHeight } from "./area";
import { NumberedRows } from "./NumberedRows";

const stepText = (step: { title: string; text: string }) =>
  step.title.trim() ? `${step.title}: ${step.text}` : step.text;

// --- vertical_timeline: chapda sana, o'rtada vertikal chiziq va nuqta, o'ngda voqea («sarlavha: matn»
// bitta xatboshida, backend kabi — past qatorlarda joy tejaladi) ---

export function VerticalTimelineView({ slide }: { slide: VerticalTimelineSlide }) {
  const { colors } = useKind();
  const fonts = useFonts();
  const width = useAreaWidth();
  const count = slide.events.length;
  return (
    <SlideHeading title={slide.title}>
      <ol
        className="grid min-h-0 flex-1 content-center"
        style={{
          gridTemplateColumns: `${Math.round(Math.min(260, width * 0.2))}px 44px minmax(0, 1fr)`,
          gridTemplateRows: `repeat(${count}, minmax(0, 170px))`,
          columnGap: 24,
        }}
      >
        {slide.events.map((event, index) => (
          <li key={index} className="contents">
            <FitText
              text={event.date}
              max={SIZE.date}
              min={SIZE.dateMin}
              anchor="middle"
              align="right"
              lineHeight={1.05}
              font={fonts.heading}
              group="date"
              style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.accentText }}
            />
            <div aria-hidden="true" className="relative flex items-center justify-center">
              <div
                className="absolute left-1/2 w-[5px] -translate-x-1/2"
                style={{
                  background: colors.accent,
                  top: index === 0 ? "50%" : 0,
                  bottom: index === count - 1 ? "50%" : 0,
                }}
              />
              <div
                className="relative size-[30px] rounded-full"
                style={{ background: colors.accent }}
              />
            </div>
            <FitText
              text={event.title?.trim() ? `${event.title}: ${event.text}` : event.text}
              max={SIZE.body}
              anchor="middle"
              className="py-[8px]"
              font={fonts.body}
              group="event-text"
            />
          </li>
        ))}
      </ol>
    </SlideHeading>
  );
}

// --- process_steps: chapdan o'ngga qadamlar strelka bilan (tor hududda — raqamli qatorlar) ---

export function ProcessStepsView({ slide }: { slide: StepsSlide }) {
  const fonts = useFonts();
  const { colors } = useKind();
  const width = useAreaWidth();
  const count = slide.steps.length;
  const arrow = 48;
  if ((width - arrow * (count - 1)) / count < 260) {
    return (
      <SlideHeading title={slide.title}>
        <NumberedRows items={slide.steps.map(stepText)} maxRow={150} />
      </SlideHeading>
    );
  }
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 items-center">
        <ol
          className="grid size-full max-h-[600px]"
          style={{
            gridTemplateColumns: Array.from({ length: count }, () => "minmax(0, 1fr)").join(
              ` ${arrow}px `,
            ),
          }}
        >
          {slide.steps.map((step, index) => (
            <li key={index} className="contents">
              {index > 0 && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 30 60"
                  className="w-[30px] self-start justify-self-center"
                  style={{ color: colors.accent, marginTop: SIZE.edge + 18 + 8 }}
                >
                  <path
                    d="M6 6l18 24-18 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
              <Card className="flex-col gap-[16px]" style={{ paddingTop: SIZE.edge + 18 }}>
                <Badge label={String(index + 1)} />
                <FitText
                  text={step.title}
                  max={SIZE.cardTitle}
                  lineHeight={1.1}
                  className="h-[80px] shrink-0"
                  font={fonts.heading}
                  group="step-title"
                  style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.accentText }}
                />
                <FitText
                  text={step.text}
                  max={SIZE.body}
                  className="flex-1"
                  font={fonts.body}
                  group="step-text"
                />
              </Card>
            </li>
          ))}
        </ol>
      </div>
    </SlideHeading>
  );
}

// --- cycle: chapda halqa (raqamlar aylana bo'ylab, markazda so'z), o'ngda raqamli qatorlar ---

export function CycleView({ slide }: { slide: StepsSlide }) {
  const fonts = useFonts();
  const { colors } = useKind();
  const width = useAreaWidth();
  const height = useBodyHeight();
  const rows = <NumberedRows items={slide.steps.map(stepText)} maxRow={150} />;
  if (width / Math.max(height, 1) < 1.5) {
    return <SlideHeading title={slide.title}>{rows}</SlideHeading>;
  }
  const size = Math.round(Math.min(height, width * 0.4));
  const node = Math.round(Math.min(SIZE.badge, size * 0.2));
  const radius = (size - node) / 2;
  const center = slide.center?.trim();
  return (
    <SlideHeading title={slide.title}>
      <div className="flex min-h-0 flex-1 items-center gap-[56px]">
        <div aria-hidden="true" className="relative shrink-0" style={{ width: size, height: size }}>
          <div
            className="absolute rounded-full"
            style={{ inset: node / 2, border: `5px solid ${colors.accent}` }}
          />
          {center && (
            <div
              className="absolute flex"
              style={{ left: "22%", right: "22%", top: "32%", bottom: "32%" }}
            >
              <FitText
                text={center}
                max={SIZE.cardTitle}
                anchor="middle"
                align="center"
                lineHeight={1.1}
                className="flex-1"
                font={fonts.heading}
                style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.accentText }}
              />
            </div>
          )}
          {slide.steps.map((_, index) => {
            const angle = -Math.PI / 2 + (2 * Math.PI * index) / slide.steps.length;
            return (
              <div
                key={index}
                className="absolute"
                style={{
                  left: size / 2 + radius * Math.cos(angle) - node / 2,
                  top: size / 2 + radius * Math.sin(angle) - node / 2,
                }}
              >
                <Badge label={String(index + 1)} size={node} />
              </div>
            );
          })}
        </div>
        <div className="flex min-h-0 min-w-0 flex-1 self-stretch">{rows}</div>
      </div>
    </SlideHeading>
  );
}

// --- pyramid: tepadan pastga kengayadigan pog'onalar (accent), izohlar — o'ngda shu qatorda ---

export function PyramidView({ slide }: { slide: PyramidSlide }) {
  const fonts = useFonts();
  const { colors } = useKind();
  const count = slide.levels.length;
  const notes = slide.levels.some((level) => level.text?.trim());
  // Pog'ona eni (ustun eniga nisbatan): tepasi 40% (sarlavha sig'sin), asosi 100%.
  const edgeAt = (step: number) => 0.4 + (0.6 * step) / count;
  return (
    <SlideHeading title={slide.title}>
      <ol
        className="grid min-h-0 flex-1 content-center"
        style={{
          gridTemplateColumns: notes ? "minmax(0, 0.9fr) minmax(0, 1fr)" : "minmax(0, 0.7fr)",
          gridTemplateRows: `repeat(${count}, minmax(0, 150px))`,
          justifyContent: "center",
          columnGap: 48,
          rowGap: 8,
        }}
      >
        {slide.levels.map((level, index) => {
          const top = edgeAt(index);
          const bottom = edgeAt(index + 1);
          const side = (edge: number) => `${((1 - edge) / 2) * 100}%`;
          const far = (edge: number) => `${((1 + edge) / 2) * 100}%`;
          return (
            <li key={index} className="contents">
              <div className="relative flex min-h-0 items-center justify-center">
                <div
                  aria-hidden="true"
                  className="absolute inset-0"
                  style={{
                    background: colors.accent,
                    clipPath: `polygon(${side(top)} 0, ${far(top)} 0, ${far(bottom)} 100%, ${side(bottom)} 100%)`,
                  }}
                />
                <div className="relative flex h-full" style={{ width: `${bottom * 85}%` }}>
                  <FitText
                    text={level.title}
                    max={SIZE.cardTitle}
                    anchor="middle"
                    align="center"
                    lineHeight={1.1}
                    className="flex-1 py-[6px]"
                    font={fonts.heading}
                    group="level-title"
                    style={{ fontFamily: fonts.heading, fontWeight: 700, color: colors.onAccent }}
                  />
                </div>
              </div>
              {notes && (
                <FitText
                  text={level.text?.trim() ?? ""}
                  max={SIZE.body}
                  anchor="middle"
                  className="h-full"
                  font={fonts.body}
                  group="level-text"
                />
              )}
            </li>
          );
        })}
      </ol>
    </SlideHeading>
  );
}
