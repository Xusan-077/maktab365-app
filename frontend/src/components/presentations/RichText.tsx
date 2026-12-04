import katex from "katex";
import { Fragment } from "react";
import { parseRichText } from "@/lib/presentations/rich-text";
import { cn } from "@/lib/utils/cn";

const cache = new Map<string, string>();

/** KaTeX HTML (xavfsiz: `trust: false`, xato formula qizil matn bo'lib chiqadi, otilmaydi). */
export function renderTex(tex: string, display = false): string {
  const key = `${display ? "D" : "I"}${tex}`;
  let html = cache.get(key);
  if (html === undefined) {
    html = katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      trust: false,
      strict: "ignore",
      output: "htmlAndMathml",
    });
    if (cache.size > 500) cache.clear();
    cache.set(key, html);
  }
  return html;
}

/** Bitta formula (`formula_latex` kabi). */
export function TexMath({
  tex,
  display = false,
  className,
}: {
  tex: string;
  display?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(display && "block", className)}
      // KaTeX chiqishi: foydalanuvchi HTML'i emas, `trust: false` bilan generatsiya qilingan belgilash.
      dangerouslySetInnerHTML={{ __html: renderTex(tex, display) }}
    />
  );
}

/** Slayd matni: `**qalin**`, `*kursiv*`, `$LaTeX$`. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const segments = parseRichText(text);
  const content = segments.map((segment, index) => {
    let node = segment.kind === "math" ? <TexMath tex={segment.value} /> : <>{segment.value}</>;
    if (segment.italic) node = <em>{node}</em>;
    if (segment.bold) node = <strong className="font-bold">{node}</strong>;
    return <Fragment key={index}>{node}</Fragment>;
  });
  return className ? <span className={className}>{content}</span> : <>{content}</>;
}
