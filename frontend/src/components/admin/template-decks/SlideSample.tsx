"use client";

import "katex/dist/katex.min.css";
import type { ReactNode } from "react";
import { Check, ImageIcon, Lightbulb, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { TexMath } from "@/components/presentations/RichText";
import { cn } from "@/lib/utils/cn";

/**
 * Namuna JSON'ning sxematik ko'rinishi (admin «Namuna JSON» paneli): har slayd type'i oddiy
 * React/CSS bilan 16:9 kartada chiziladi — JSON'dagi qaysi maydon slaydning qayeriga tushishini
 * ko'rsatish uchun. Haqiqiy PPTX ko'rinishi emas (fon va shriftlar shablondan keladi).
 *
 * O'lchamlar `em` da: ildiz shrift kartaning kengligiga bog'liq (`cqw`), shuning uchun slayd har
 * kenglikda bir xil proporsiyada. Slayd matni har doim o'zbekcha — standart sarlavhalar (masalan
 * «Xulosa») backend `deck/kinds/*.py` dagi `DEFAULT_TITLE` bilan bir xil va tarjima qilinmaydi.
 */

type Json = Record<string, unknown>;

const str = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const obj = (value: unknown): Json =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {};
const LETTERS = "ABCD";

/** Slayd ichidagi standart yozuvlar — slayd mazmuni (har doim o'zbekcha, backend `deck/kinds/*.py`
 * bilan bir xil), UI matni emas. */
const SLIDE_TEXT = {
  summary: "Xulosa",
  plan: "Dars rejasi",
  fillBlanks: "Bo'sh joyni to'ldiring",
  trueFalse: "To'g'ri yoki noto'g'ri?",
  matching: "Moslashtiring",
  didYouKnow: "Bilasizmi?",
  pros: "Afzalliklari",
  cons: "Kamchiliklari",
  causes: "Sabablar",
  effects: "Oqibatlar",
  answer: "Javob",
  source: "Manba",
  true: "To'g'ri",
  false: "Noto'g'ri",
} as const;

// --- Umumiy bloklar ---

function Title({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="mb-[0.7em] shrink-0">
      <h5 className="text-[1.45em] leading-tight font-bold">{children}</h5>
      <div className="bg-primary-600 mt-[0.3em] h-[0.18em] w-[2.4em] rounded-full" />
    </div>
  );
}

function Box({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "bg-surface border-border min-w-0 rounded-[0.5em] border p-[0.55em] shadow-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}

function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "bg-primary-600 inline-flex size-[1.5em] shrink-0 items-center justify-center rounded-full text-[0.8em] font-bold text-white",
        className,
      )}
    >
      {children}
    </span>
  );
}

function Card({ title, text, index }: { title?: string; text?: string; index?: number }) {
  return (
    <Box className="flex flex-col gap-[0.25em]">
      <div className="flex items-center gap-[0.4em]">
        {index !== undefined && <Badge>{index + 1}</Badge>}
        {title && <b className="text-primary-700 dark:text-primary-300">{title}</b>}
      </div>
      {text && <p className="text-muted text-[0.85em] leading-snug">{text}</p>}
    </Box>
  );
}

function Bullets({ items, marker = "•" }: { items: unknown[]; marker?: ReactNode }) {
  return (
    <ul className="flex flex-col gap-[0.3em]">
      {items.map((item, index) => (
        <li key={index} className="flex gap-[0.4em] text-[0.9em] leading-snug">
          <span className="text-primary-600 shrink-0 font-bold">{marker}</span>
          <span>{str(item)}</span>
        </li>
      ))}
    </ul>
  );
}

function Column({
  title,
  items,
  tone = "primary",
  marker,
}: {
  title: string;
  items: unknown[];
  tone?: "primary" | "success" | "danger" | "neutral";
  marker?: ReactNode;
}) {
  const head = {
    primary: "bg-primary-600 text-white",
    success: "bg-success-soft text-success-soft-foreground",
    danger: "bg-danger-soft text-danger-soft-foreground",
    neutral: "bg-subtle text-foreground",
  }[tone];
  return (
    <Box className="flex flex-col gap-[0.45em] p-0">
      <div className={cn("rounded-t-[0.45em] px-[0.6em] py-[0.35em] font-bold", head)}>{title}</div>
      <div className="px-[0.6em] pb-[0.5em]">
        <Bullets items={items} marker={marker} />
      </div>
    </Box>
  );
}

/** Rasm joyi: rasmni admin yuklaydi, namunada faqat tavsif (`image.description`). */
function ImageSlot({ image, className }: { image: unknown; className?: string }) {
  return (
    <div
      className={cn(
        "border-primary-300 bg-primary-soft text-primary-soft-foreground flex min-h-0 flex-col items-center justify-center gap-[0.3em] rounded-[0.5em] border-2 border-dashed p-[0.5em] text-center",
        className,
      )}
    >
      <ImageIcon className="size-[1.6em] opacity-70" aria-hidden="true" />
      <span className="text-[0.75em] leading-snug">{str(obj(image).description)}</span>
    </div>
  );
}

function Grid({ cols, children }: { cols: number; children: ReactNode }) {
  return (
    <div
      className="grid min-h-0 flex-1 content-start gap-[0.5em]"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    >
      {children}
    </div>
  );
}

// --- Diagrammalar (oddiy SVG/CSS) ---

function BarChart({ s }: { s: Json }) {
  const categories = list(s.categories).map(str);
  const values = list(obj(list(s.series)[0]).values).map(Number);
  const max = Math.max(...values, 1);
  return (
    <Box className="flex min-h-0 flex-1 flex-col">
      <span className="text-muted text-[0.7em]">{str(s.unit)}</span>
      <div className="flex min-h-0 flex-1 items-end gap-[0.8em] px-[0.5em]">
        {values.map((value, index) => (
          <div key={index} className="flex h-full flex-1 flex-col items-center justify-end">
            <span className="text-[0.7em] font-bold">{value}</span>
            <div
              className="bg-primary-600 w-full rounded-t-[0.25em]"
              style={{ height: `${(value / max) * 80}%` }}
            />
            <span className="text-muted mt-[0.2em] truncate text-[0.65em]">
              {categories[index]}
            </span>
          </div>
        ))}
      </div>
    </Box>
  );
}

function LineChart({ s }: { s: Json }) {
  const categories = list(s.categories).map(str);
  const values = list(obj(list(s.series)[0]).values).map(Number);
  const max = Math.max(...values, 1);
  const step = values.length > 1 ? 100 / (values.length - 1) : 0;
  const points = values.map((value, index) => `${index * step},${50 - (value / max) * 45}`);
  return (
    <Box className="flex min-h-0 flex-1 flex-col">
      <span className="text-muted text-[0.7em]">{str(s.unit)}</span>
      <svg viewBox="-4 0 108 54" className="min-h-0 w-full flex-1" preserveAspectRatio="none">
        <polyline
          points={points.join(" ")}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          className="text-primary-600"
          vectorEffect="non-scaling-stroke"
        />
        {points.map((point, index) => {
          const [x, y] = point.split(",");
          return <circle key={index} cx={x} cy={y} r="1.4" className="fill-primary-600" />;
        })}
      </svg>
      <div className="text-muted flex justify-between text-[0.65em]">
        {categories.map((category) => (
          <span key={category}>{category}</span>
        ))}
      </div>
    </Box>
  );
}

const PIE_COLORS = [1, 2, 3, 4, 5].map((index) => `var(--chart-${index})`);

function PieChart({ s }: { s: Json }) {
  const items = list(s.items).map(obj);
  const total = items.reduce((sum, item) => sum + Number(item.value || 0), 0) || 1;
  const shares = items.map((item) => (Number(item.value || 0) / total) * 100);
  const stops = shares.map((share, index) => {
    const start = shares.slice(0, index).reduce((sum, value) => sum + value, 0);
    return `${PIE_COLORS[index % PIE_COLORS.length]} ${start}% ${start + share}%`;
  });
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center gap-[1.5em]">
      <div
        className="aspect-square h-[85%] rounded-full shadow-sm"
        style={{ background: `conic-gradient(${stops.join(", ")})` }}
      />
      <ul className="flex flex-col gap-[0.35em] text-[0.85em]">
        {items.map((item, index) => (
          <li key={index} className="flex items-center gap-[0.4em]">
            <span
              className="size-[0.8em] rounded-sm"
              style={{ background: PIE_COLORS[index % PIE_COLORS.length] }}
            />
            {str(item.label)} — <b>{str(item.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

// --- Type'lar ---

function Body({ s, unknown }: { s: Json; unknown: string }): ReactNode {
  const type = str(s.type);
  switch (type) {
    case "title":
      return (
        <div className="from-primary-700 to-primary-500 -m-[1.1em] flex flex-1 flex-col items-center justify-center gap-[0.5em] bg-gradient-to-br p-[1.5em] text-center text-white">
          <h5 className="text-[2em] leading-tight font-extrabold">{str(s.title)}</h5>
          <div className="h-[0.15em] w-[3em] rounded-full bg-white/70" />
          <p className="text-[0.95em] opacity-90">{str(s.subtitle)}</p>
        </div>
      );
    case "subtitle_description":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <p className="text-primary-700 dark:text-primary-300 mb-[0.6em] text-[1.05em] font-semibold">
            {str(s.subtitle)}
          </p>
          <Box className="text-[0.95em] leading-relaxed">{str(s.description)}</Box>
        </>
      );
    case "definition":
      return (
        <div className="flex flex-1 flex-col justify-center gap-[0.7em]">
          <h5 className="text-primary-700 dark:text-primary-300 text-[1.8em] font-extrabold">
            {str(s.term)}
          </h5>
          <Box className="border-l-primary-600 border-l-[0.3em] text-[1em] leading-relaxed">
            {str(s.text)}
          </Box>
        </div>
      );
    case "cards_4":
    case "cards_3":
    case "cards_2x2": {
      const cols = type === "cards_4" ? 4 : type === "cards_3" ? 3 : 2;
      return (
        <>
          <Title>{str(s.title)}</Title>
          <Grid cols={cols}>
            {list(s.items).map((item, index) => (
              <Card
                key={index}
                index={index}
                title={str(obj(item).title)}
                text={str(obj(item).text)}
              />
            ))}
          </Grid>
        </>
      );
    }
    case "comparison_2":
    case "before_after": {
      const [a, b] =
        type === "comparison_2" ? [obj(s.left), obj(s.right)] : [obj(s.before), obj(s.after)];
      return (
        <>
          <Title>{str(s.title)}</Title>
          <div className="flex min-h-0 flex-1 items-center gap-[0.6em]">
            <div className="flex-1">
              <Column title={str(a.title)} items={list(a.items)} tone="neutral" />
            </div>
            <span className="text-primary-600 self-center text-[1.6em] font-bold">
              {type === "before_after" ? "→" : "vs"}
            </span>
            <div className="flex-1">
              <Column title={str(b.title)} items={list(b.items)} />
            </div>
          </div>
        </>
      );
    }
    case "comparison_3":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <Grid cols={3}>
            {list(s.columns).map((column, index) => (
              <Column key={index} title={str(obj(column).title)} items={list(obj(column).items)} />
            ))}
          </Grid>
        </>
      );
    case "pros_cons":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <Grid cols={2}>
            <Column title={SLIDE_TEXT.pros} items={list(s.pros)} tone="success" marker="+" />
            <Column title={SLIDE_TEXT.cons} items={list(s.cons)} tone="danger" marker="−" />
          </Grid>
        </>
      );
    case "cause_effect":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <div className="flex min-h-0 flex-1 items-center gap-[0.5em]">
            <div className="flex-1">
              <Column title={SLIDE_TEXT.causes} items={list(s.causes)} tone="neutral" />
            </div>
            <span className="text-primary-600 text-[1.4em]">→</span>
            <Box className="bg-primary-600 flex-[0.8] border-0 text-center font-bold text-white">
              {str(s.event)}
            </Box>
            <span className="text-primary-600 text-[1.4em]">→</span>
            <div className="flex-1">
              <Column title={SLIDE_TEXT.effects} items={list(s.effects)} />
            </div>
          </div>
        </>
      );
    case "timeline":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <div className="relative flex-1">
            <div className="bg-primary-300 absolute top-[1.85em] right-0 left-0 h-[0.12em]" />
            <Grid cols={Math.max(list(s.events).length, 1)}>
              {list(s.events).map((raw, index) => {
                const event = obj(raw);
                return (
                  <div key={index} className="flex flex-col items-center gap-[0.35em]">
                    <b className="text-primary-700 dark:text-primary-300">{str(event.date)}</b>
                    <span className="bg-primary-600 z-10 size-[0.7em] rounded-full ring-[0.2em] ring-white" />
                    <Card title={str(event.title)} text={str(event.text)} />
                  </div>
                );
              })}
            </Grid>
          </div>
        </>
      );
    case "vertical_timeline":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <ol className="border-primary-300 ml-[2.6em] flex flex-col gap-[0.4em] border-l-[0.12em] pl-[0.9em]">
            {list(s.events).map((raw, index) => {
              const event = obj(raw);
              return (
                <li key={index} className="relative text-[0.9em]">
                  <b className="text-primary-700 dark:text-primary-300 absolute -left-[4em] w-[2.6em] text-right">
                    {str(event.date)}
                  </b>
                  <span className="bg-primary-600 absolute top-[0.35em] -left-[1.32em] size-[0.7em] rounded-full" />
                  {str(event.title) && <b>{str(event.title)}: </b>}
                  <span className="text-muted">{str(event.text)}</span>
                </li>
              );
            })}
          </ol>
        </>
      );
    case "process_steps":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <div className="flex min-h-0 flex-1 items-start gap-[0.3em]">
            {list(s.steps).map((raw, index) => (
              <div key={index} className="flex flex-1 items-center gap-[0.3em]">
                {index > 0 && <span className="text-primary-600 text-[1.2em]">›</span>}
                <Card index={index} title={str(obj(raw).title)} text={str(obj(raw).text)} />
              </div>
            ))}
          </div>
        </>
      );
    case "cycle":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <div className="flex min-h-0 flex-1 items-center gap-[1em]">
            <div className="border-primary-400 text-primary-700 dark:text-primary-300 flex aspect-square h-[85%] items-center justify-center rounded-full border-[0.2em] border-dashed p-[0.5em] text-center font-bold">
              ↻ {str(s.center)}
            </div>
            <div className="flex flex-1 flex-col gap-[0.35em]">
              {list(s.steps).map((raw, index) => (
                <Card
                  key={index}
                  index={index}
                  title={str(obj(raw).title)}
                  text={str(obj(raw).text)}
                />
              ))}
            </div>
          </div>
        </>
      );
    case "pyramid": {
      const levels = list(s.levels).map(obj);
      return (
        <>
          <Title>{str(s.title)}</Title>
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-[0.3em]">
            {levels.map((level, index) => (
              <div key={index} className="flex items-center gap-[0.6em]">
                <div className="flex flex-[1.1] justify-center">
                  <div
                    className="bg-primary-600 rounded-[0.3em] py-[0.35em] text-center text-[0.85em] font-bold text-white"
                    style={{
                      width: `${40 + (60 * index) / Math.max(levels.length - 1, 1)}%`,
                      opacity: 1 - index * 0.12,
                    }}
                  >
                    {str(level.title)}
                  </div>
                </div>
                <p className="text-muted flex-1 text-[0.8em] leading-snug">{str(level.text)}</p>
              </div>
            ))}
          </div>
        </>
      );
    }
    case "statistics":
    case "facts":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <Grid cols={Math.min(Math.max(list(s.stats).length, 1), 4)}>
            {list(s.stats).map((raw, index) => {
              const stat = obj(raw);
              return (
                <Box key={index} className="flex flex-col items-center gap-[0.15em] text-center">
                  <b className="text-primary-700 dark:text-primary-300 text-[2em] leading-none">
                    {str(stat.value)}
                  </b>
                  <span className="font-semibold">{str(stat.label)}</span>
                  {str(stat.text) && (
                    <span className="text-muted text-[0.75em] leading-snug">{str(stat.text)}</span>
                  )}
                </Box>
              );
            })}
          </Grid>
        </>
      );
    case "table":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <table className="w-full overflow-hidden rounded-[0.4em] text-left text-[0.85em]">
            <thead className="bg-primary-600 text-white">
              <tr>
                {list(s.columns).map((column, index) => (
                  <th key={index} className="px-[0.5em] py-[0.3em]">
                    {str(column)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list(s.rows).map((row, index) => (
                <tr key={index} className="even:bg-subtle odd:bg-surface">
                  {list(row).map((cell, cellIndex) => (
                    <td key={cellIndex} className="px-[0.5em] py-[0.25em]">
                      {str(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      );
    case "image_text": {
      const left = s.image_side === "left";
      return (
        <>
          <Title>{str(s.title)}</Title>
          <div className={cn("flex min-h-0 flex-1 gap-[0.7em]", left && "flex-row-reverse")}>
            <p className="flex-1 text-[0.9em] leading-relaxed">{str(s.text)}</p>
            <ImageSlot image={s.image} className="flex-1" />
          </div>
        </>
      );
    }
    case "bar_chart":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <BarChart s={s} />
        </>
      );
    case "line_chart":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <LineChart s={s} />
        </>
      );
    case "pie_chart":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <PieChart s={s} />
        </>
      );
    case "image_gallery":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <Grid cols={Math.max(list(s.images).length, 1)}>
            {list(s.images).map((raw, index) => (
              <figure key={index} className="flex flex-col gap-[0.3em]">
                <ImageSlot image={obj(raw).image} className="aspect-[4/3]" />
                <figcaption className="text-center text-[0.8em] font-semibold">
                  {str(obj(raw).caption)}
                </figcaption>
              </figure>
            ))}
          </Grid>
        </>
      );
    case "full_image":
      return (
        <div className="relative -m-[1.1em] flex flex-1">
          <ImageSlot image={s.image} className="flex-1 rounded-none border-0" />
          <div className="absolute inset-x-0 bottom-0 bg-black/60 p-[0.7em] text-white">
            <b className="text-[1.2em]">{str(s.title)}</b>
            <p className="text-[0.85em] opacity-90">{str(s.caption)}</p>
          </div>
        </div>
      );
    case "person_profile":
      return (
        <div className="flex min-h-0 flex-1 gap-[1em]">
          <ImageSlot image={s.image} className="aspect-[3/4] h-full" />
          <div className="flex flex-1 flex-col gap-[0.4em]">
            <h5 className="text-[1.6em] leading-tight font-extrabold">{str(s.name)}</h5>
            <span className="text-primary-700 dark:text-primary-300 font-bold">{str(s.years)}</span>
            <p className="text-muted text-[0.9em]">{str(s.role)}</p>
            <Box>
              <Bullets items={list(s.facts)} />
            </Box>
          </div>
        </div>
      );
    case "labeled_diagram":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <div className="relative min-h-0 flex-1">
            <ImageSlot image={s.image} className="size-full" />
            {list(s.labels).map((raw, index) => {
              const label = obj(raw);
              return (
                <span
                  key={index}
                  className="bg-surface border-primary-600 absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-[0.3em] rounded-full border px-[0.45em] py-[0.1em] text-[0.7em] font-semibold whitespace-nowrap shadow"
                  style={{ left: `${Number(label.x)}%`, top: `${Number(label.y)}%` }}
                >
                  <span className="bg-primary-600 size-[0.6em] rounded-full" />
                  {str(label.text)}
                </span>
              );
            })}
          </div>
        </>
      );
    case "plan":
    case "summary":
    case "points": {
      const fallback =
        type === "plan" ? SLIDE_TEXT.plan : type === "summary" ? SLIDE_TEXT.summary : "";
      return (
        <>
          <Title>{str(s.title) || fallback}</Title>
          <ol className="flex flex-col gap-[0.4em]">
            {list(s.items).map((item, index) => (
              <li key={index}>
                <Box className="flex items-center gap-[0.5em] py-[0.4em]">
                  {type === "points" ? <Badge>•</Badge> : <Badge>{index + 1}</Badge>}
                  <span className="text-[0.95em]">{str(item)}</span>
                </Box>
              </li>
            ))}
          </ol>
        </>
      );
    }
    case "quote":
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-[0.6em] px-[1.5em] text-center">
          <span className="text-primary-600 font-serif text-[3em] leading-none">“</span>
          <p className="text-[1.35em] leading-snug font-semibold italic">{str(s.text)}</p>
          <span className="font-bold">— {str(s.author)}</span>
          <span className="text-muted text-[0.8em]">{str(s.source)}</span>
        </div>
      );
    case "key_takeaway":
      return (
        <div className="flex flex-1 flex-col justify-center gap-[0.6em]">
          <span className="text-primary-700 dark:text-primary-300 text-[0.9em] font-bold tracking-wide uppercase">
            ★ {str(s.title)}
          </span>
          <Box className="bg-primary-soft border-primary-300 text-[1.35em] leading-snug font-bold">
            {str(s.text)}
          </Box>
        </div>
      );
    case "quiz": {
      const answer = Number(s.answer);
      return (
        <>
          <Title>{str(s.question)}</Title>
          <Grid cols={2}>
            {list(s.options).map((option, index) => {
              const right = index === answer;
              return (
                <Box
                  key={index}
                  className={cn(
                    "flex items-center gap-[0.5em] py-[0.7em]",
                    right && "border-success bg-success-soft ring-success ring-[0.1em]",
                  )}
                >
                  <Badge className={cn(right && "bg-success")}>{LETTERS[index]}</Badge>
                  <span className="flex-1">{str(option)}</span>
                  {right && <Check className="text-success size-[1.1em]" aria-hidden="true" />}
                </Box>
              );
            })}
          </Grid>
        </>
      );
    }
    case "formula":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <Box className="mb-[0.5em] text-center text-[1.3em]">
            <TexMath tex={str(s.formula)} display />
          </Box>
          <p className="mb-[0.5em] text-center text-[0.85em]">{str(s.text)}</p>
          <div className="flex flex-col gap-[0.3em] text-[0.8em]">
            {list(s.symbols).map((raw, index) => (
              <Box key={index} className="flex items-center gap-[0.6em] py-[0.3em]">
                <TexMath tex={str(obj(raw).symbol)} />
                <span className="text-muted">— {str(obj(raw).meaning)}</span>
              </Box>
            ))}
          </div>
        </>
      );
    case "solution_steps":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <Box className="bg-subtle mb-[0.4em] text-[0.9em] font-semibold">{str(s.problem)}</Box>
          <div className="flex flex-col gap-[0.3em] text-[0.85em]">
            {list(s.steps).map((raw, index) => (
              <div key={index} className="flex items-center gap-[0.5em]">
                <Badge>{index + 1}</Badge>
                <span className="flex-1">{str(obj(raw).text)}</span>
                {str(obj(raw).formula) && <TexMath tex={str(obj(raw).formula)} />}
              </div>
            ))}
          </div>
          <Box className="border-success bg-success-soft mt-auto font-bold">
            {SLIDE_TEXT.answer}: {str(s.answer)}
          </Box>
        </>
      );
    case "task":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <p className="mb-[0.5em] text-[0.95em]">{str(s.text)}</p>
          <Box className="mb-[0.5em]">
            <Bullets items={list(s.items)} marker="☐" />
          </Box>
          {str(s.hint) && (
            <p className="bg-accent/30 mt-auto rounded-[0.4em] px-[0.6em] py-[0.35em] text-[0.8em]">
              <Lightbulb className="mr-[0.3em] inline size-[1em]" aria-hidden="true" />
              {str(s.hint)}
            </p>
          )}
        </>
      );
    case "discussion":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <Box className="bg-primary-soft border-primary-300 mb-[0.6em] text-center text-[1.2em] font-bold">
            {str(s.question)}
          </Box>
          <Bullets items={list(s.prompts)} marker="?" />
        </>
      );
    case "fill_blanks":
      return (
        <>
          <Title>{str(s.title) || SLIDE_TEXT.fillBlanks}</Title>
          <ol className="flex flex-col gap-[0.4em]">
            {list(s.sentences).map((raw, index) => {
              const [before, ...rest] = str(obj(raw).text).split("___");
              return (
                <li key={index}>
                  <Box className="flex items-center gap-[0.5em]">
                    <Badge>{index + 1}</Badge>
                    <span className="flex-1">
                      {before}
                      <span className="border-primary-600 text-primary-700 dark:text-primary-300 mx-[0.2em] inline-block min-w-[4em] border-b-[0.12em] border-dashed text-center font-bold">
                        {str(obj(raw).answer)}
                      </span>
                      {rest.join("___")}
                    </span>
                  </Box>
                </li>
              );
            })}
          </ol>
        </>
      );
    case "true_false":
      return (
        <>
          <Title>{str(s.title) || SLIDE_TEXT.trueFalse}</Title>
          <div className="flex flex-col gap-[0.4em]">
            {list(s.statements).map((raw, index) => {
              const right = obj(raw).answer === true;
              return (
                <Box key={index} className="flex items-center gap-[0.5em]">
                  <span className="flex-1">{str(obj(raw).text)}</span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-[0.2em] rounded-full px-[0.5em] py-[0.1em] text-[0.8em] font-bold",
                      right
                        ? "bg-success-soft text-success-soft-foreground"
                        : "bg-danger-soft text-danger-soft-foreground",
                    )}
                  >
                    {right ? (
                      <Check className="size-[1em]" aria-hidden="true" />
                    ) : (
                      <X className="size-[1em]" aria-hidden="true" />
                    )}
                    {right ? SLIDE_TEXT.true : SLIDE_TEXT.false}
                  </span>
                </Box>
              );
            })}
          </div>
        </>
      );
    case "matching": {
      const pairs = list(s.pairs).map(obj);
      return (
        <>
          <Title>{str(s.title) || SLIDE_TEXT.matching}</Title>
          <div className="flex flex-col gap-[0.35em]">
            {pairs.map((pair, index) => (
              <div key={index} className="flex items-center gap-[0.5em]">
                <Box className="flex flex-1 items-center gap-[0.4em] py-[0.35em]">
                  <Badge>{index + 1}</Badge>
                  {str(pair.left)}
                </Box>
                <span className="text-primary-600">⟷</span>
                <Box className="flex flex-[1.6] items-center gap-[0.4em] py-[0.35em]">
                  <Badge className="bg-primary-soft text-primary-soft-foreground">
                    {LETTERS[index] ?? index + 1}
                  </Badge>
                  {str(pair.right)}
                </Box>
              </div>
            ))}
          </div>
        </>
      );
    }
    case "did_you_know":
      return (
        <>
          <Title>{str(s.title) || SLIDE_TEXT.didYouKnow}</Title>
          <div className="flex min-h-0 flex-1 gap-[0.8em]">
            <div className="flex flex-[1.4] flex-col gap-[0.4em]">
              <Box className="bg-accent/20 border-accent text-[1.05em] leading-snug font-semibold">
                <Lightbulb className="mr-[0.3em] inline size-[1em]" aria-hidden="true" />
                {str(s.text)}
              </Box>
              {str(s.source) && (
                <span className="text-muted text-[0.75em]">
                  {SLIDE_TEXT.source}: {str(s.source)}
                </span>
              )}
            </div>
            {s.image ? <ImageSlot image={s.image} className="flex-1" /> : null}
          </div>
        </>
      );
    case "vocabulary":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <Grid cols={2}>
            {list(s.words).map((raw, index) => {
              const word = obj(raw);
              return (
                <Box key={index} className="flex flex-col gap-[0.1em]">
                  <b className="text-primary-700 dark:text-primary-300 text-[1.1em]">
                    {str(word.word)}
                  </b>
                  <span className="text-[0.85em]">{str(word.translation)}</span>
                  {str(word.example) && (
                    <i className="text-muted text-[0.75em]">{str(word.example)}</i>
                  )}
                </Box>
              );
            })}
          </Grid>
        </>
      );
    case "code":
      return (
        <>
          <Title>{str(s.title)}</Title>
          <div className="flex min-h-0 flex-1 gap-[0.7em]">
            <pre className="bg-ds-stage flex-[1.5] overflow-hidden rounded-[0.5em] p-[0.6em] text-[0.75em] leading-snug text-white">
              <span className="text-ds-stage-muted mb-[0.3em] block text-[0.85em]">
                {str(s.language)}
              </span>
              {str(s.code)}
            </pre>
            <p className="flex-1 text-[0.85em] leading-snug">{str(s.text)}</p>
          </div>
        </>
      );
    default:
      return (
        <>
          <Title>{str(s.title) || type}</Title>
          <p className="text-muted text-[0.85em]">{unknown}</p>
        </>
      );
  }
}

/** Namuna slayd: 16:9 karta, ichi `Body` (type bo'yicha). */
export function SlideSample({ sample, className }: { sample: unknown; className?: string }) {
  const t = useTranslations("templateDecks.admin.slideTypes");
  const slide = obj(sample);
  return (
    <div
      className={cn(
        "border-border bg-subtle @container aspect-video w-full overflow-hidden rounded-lg border select-none",
        className,
      )}
      data-testid="slide-sample"
      data-type={str(slide.type)}
    >
      <div className="text-foreground flex size-full flex-col overflow-hidden p-[1.1em] text-[2.1cqw]">
        <Body s={slide} unknown={t("noVisual")} />
      </div>
    </div>
  );
}
