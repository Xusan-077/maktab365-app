"use client";

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import "katex/dist/katex.min.css";
import { cn } from "@/lib/utils/cn";
import { renderTex } from "../RichText";

/** Eng kichik shrift (px, 1920 sahnada). Undan ham sig'masa — ogohlantirish. */
export const FIT_MIN_PX = 24;

// --- Sig'maganlar haqida xabar (slayd darajasida) ---

export interface FitReport {
  (id: string, text: string, overflow: boolean): void;
}

export const FitReportContext = createContext<FitReport | null>(null);

// --- Guruhlar: bir xil roldagi matnlar (masalan, kartalar matni) bitta, eng kichik o'lchamda ---

type Sizes = Record<string, Record<string, number>>;

interface FitGroupValue {
  sizes: Sizes;
  set: (group: string, id: string, size: number | null) => void;
}

const FitGroupContext = createContext<FitGroupValue | null>(null);

/** Slayd ichidagi nomli guruhlar (`FitText group`). */
export function FitGroup({ children }: { children: ReactNode }) {
  const [sizes, setSizes] = useState<Sizes>({});
  const set = useCallback((group: string, id: string, size: number | null) => {
    setSizes((current) => {
      const members = current[group] ?? {};
      if (size === null) {
        if (!(id in members)) return current;
        const rest = { ...members };
        delete rest[id];
        return { ...current, [group]: rest };
      }
      return members[id] === size ? current : { ...current, [group]: { ...members, [id]: size } };
    });
  }, []);
  const value = useMemo(() => ({ sizes, set }), [sizes, set]);
  return <FitGroupContext.Provider value={value}>{children}</FitGroupContext.Provider>;
}

function groupMin(sizes: Sizes | undefined, group: string | undefined): number | undefined {
  const values = group && sizes?.[group] ? Object.values(sizes[group]) : [];
  return values.length ? Math.min(...values) : undefined;
}

// --- Matn ---

export interface FitTextProps {
  text: string;
  /** Matn ustidagi qalin sarlavha (karta/ustun elementi): `headScale` — matn o'lchamiga nisbatan. */
  head?: string;
  headScale?: number;
  /** Boshlang'ich (eng katta) o'lcham, px. */
  max: number;
  min?: number;
  /** Qutidagi vertikal joy. */
  anchor?: "top" | "middle" | "bottom";
  align?: "left" | "center" | "right";
  className?: string;
  style?: CSSProperties;
  lineHeight?: number;
  /** Shrift oilasi o'zgarganda qayta o'lchash uchun (CSS meros olinadi). */
  font?: string;
  /** Guruh nomi: guruhdagi hamma matn eng kichigi bilan bir xil o'lchamda (`FitGroup` ichida). */
  group?: string;
  /** `text` — LaTeX: KaTeX bilan chiziladi (`\displaystyle`), shrift bilan birga kichrayadi. */
  tex?: boolean;
  /** Bo'shliq va qatorlar aynan saqlanadi, qator o'ralmaydi (dastur kodi). */
  pre?: boolean;
  "data-testid"?: string;
}

/** Sig'adimi: matn qutidan (balandlik va uzun so'z eni bo'yicha) chiqmaydi. */
function fits(box: HTMLElement, inner: HTMLElement, px: number): boolean {
  inner.style.fontSize = `${px}px`;
  return (
    inner.scrollHeight <= box.clientHeight + 0.5 && inner.scrollWidth <= inner.clientWidth + 0.5
  );
}

/** Eng katta sig'adigan butun o'lcham (`min`..`max`); sig'masa `null`. */
export function largestFit(test: (px: number) => boolean, min: number, max: number): number | null {
  if (test(max)) return max;
  if (!test(min)) return null;
  let low = min;
  let high = max;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (test(mid)) low = mid;
    else high = mid;
  }
  return low;
}

/**
 * Qutini to'ldiradigan matn: sig'maguncha shrift kichrayadi (`max` → `min`, standart 24px).
 * Quti o'lchami, matn va shrift o'zgarganda hamda shriftlar yuklangach qayta o'lchanadi. Eng
 * kichik o'lchamda ham sig'masa `data-overflow` va slaydga xabar (`FitReportContext`). Bir `group`
 * dagi matnlar eng kichigiga teng.
 */
export function FitText({
  text: body,
  head,
  headScale = 1.2,
  max,
  min = FIT_MIN_PX,
  anchor = "top",
  align = "left",
  className,
  style,
  lineHeight = 1.2,
  font,
  group: groupName,
  tex = false,
  pre = false,
  "data-testid": testId,
}: FitTextProps) {
  const id = useId();
  const text = head
    ? `${head}
${body}`.trim()
    : body;
  const boxRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const groups = useContext(FitGroupContext);
  const report = useContext(FitReportContext);
  const floor = Math.min(min, max);
  const [own, setOwn] = useState(max);
  const [overflow, setOverflow] = useState(false);
  const shared = groupMin(groups?.sizes, groupName);
  const size = shared !== undefined ? Math.min(own, shared) : own;

  // O'lchash DOM'dagi o'lchamni vaqtincha o'zgartiradi — keyin ko'rsatilayotganiga qaytariladi
  // (holat o'zgarmasa React uslubni qayta yozmaydi).
  const sizeRef = useRef(size);
  useLayoutEffect(() => {
    sizeRef.current = size;
  });
  const setShared = groups?.set;
  const groupSet = useMemo(
    () =>
      setShared && groupName
        ? (id: string, value: number | null) => setShared(groupName, id, value)
        : undefined,
    [setShared, groupName],
  );

  const measure = useCallback(() => {
    const box = boxRef.current;
    const inner = innerRef.current;
    if (!box || !inner || !box.clientWidth) return; // hali chizilmagan yoki yashirin
    if (!box.clientHeight) {
      // Eni bor, bo'yi yo'q: qo'shni bloklar joyni to'liq egallagan — matn ko'rinmaydi.
      setOwn(floor);
      setOverflow(text.trim().length > 0);
      groupSet?.(id, null);
      return;
    }
    const best = largestFit((px) => fits(box, inner, px), floor, max);
    inner.style.fontSize = `${sizeRef.current}px`;
    const next = best ?? floor;
    setOwn(next);
    setOverflow(best === null);
    groupSet?.(id, next);
  }, [floor, max, id, groupSet, text]);

  useLayoutEffect(() => {
    measure();
  }, [measure, font, lineHeight]);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(box);
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    let alive = true;
    void fonts?.ready.then(() => alive && measure());
    fonts?.addEventListener?.("loadingdone", measure);
    return () => {
      alive = false;
      observer.disconnect();
      fonts?.removeEventListener?.("loadingdone", measure);
    };
  }, [measure]);

  useLayoutEffect(() => () => groupSet?.(id, null), [id, groupSet]);

  useLayoutEffect(() => {
    report?.(id, text, overflow);
  }, [report, id, text, overflow]);
  useLayoutEffect(() => () => report?.(id, text, false), [report, id, text]);

  return (
    <div
      ref={boxRef}
      className={cn(
        "flex min-h-0 min-w-0 flex-col overflow-hidden",
        anchor === "middle"
          ? "justify-center"
          : anchor === "bottom"
            ? "justify-end"
            : "justify-start",
        className,
      )}
      data-overflow={overflow || undefined}
      data-testid={testId}
    >
      <div
        ref={innerRef}
        className={cn(
          "w-full shrink-0",
          pre ? "whitespace-pre" : "whitespace-pre-line",
          align === "center" && "text-center",
          align === "right" && "text-right",
          overflow && "break-words",
        )}
        style={{ fontSize: `${size}px`, lineHeight, ...style }}
        // KaTeX chiqishi: `trust: false` bilan generatsiya qilingan belgilash.
        dangerouslySetInnerHTML={tex ? { __html: renderTex(`\\displaystyle ${text}`) } : undefined}
      >
        {tex ? undefined : (
          <>
            {head ? (
              <span
                className="block font-bold"
                style={{ fontSize: `${headScale}em`, lineHeight: 1.15, marginBottom: "0.25em" }}
              >
                {head}
              </span>
            ) : null}
            {body}
          </>
        )}
      </div>
    </div>
  );
}
