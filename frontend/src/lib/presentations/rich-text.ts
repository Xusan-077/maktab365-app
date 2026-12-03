/**
 * Slayd matni: faqat `**qalin**`, `*kursiv*` va `$LaTeX$` (backend HTML'ni yozishda olib
 * tashlaydi). `\$` — oddiy dollar belgisi. Yopilmagan belgi oddiy matn bo'lib qoladi.
 */

export interface RichSegment {
  kind: "text" | "math";
  value: string;
  bold: boolean;
  italic: boolean;
}

/** `from` dan keyingi, `\` bilan ekranlanmagan `$` o'rni (yo'q bo'lsa −1). */
function nextDollar(source: string, from: number): number {
  for (let i = from; i < source.length; i += 1) {
    if (source[i] === "\\") i += 1;
    else if (source[i] === "$") return i;
  }
  return -1;
}

/** Matematika tashqarisida (`$…$` ni hisobga olib) `marker` keyinroq uchraydimi. */
function hasClosing(source: string, from: number, marker: "**" | "*"): boolean {
  for (let i = from; i < source.length; i += 1) {
    const char = source[i];
    if (char === "\\") {
      i += 1;
    } else if (char === "$") {
      const end = nextDollar(source, i + 1);
      if (end === -1) return false;
      i = end;
    } else if (marker === "**" && source.startsWith("**", i)) {
      return true;
    } else if (marker === "*" && char === "*") {
      if (source[i + 1] === "*") i += 1;
      else return true;
    }
  }
  return false;
}

export function parseRichText(source: string): RichSegment[] {
  const out: RichSegment[] = [];
  let bold = false;
  let italic = false;
  let buffer = "";

  const flush = () => {
    if (!buffer) return;
    const last = out.at(-1);
    if (last && last.kind === "text" && last.bold === bold && last.italic === italic) {
      last.value += buffer;
    } else {
      out.push({ kind: "text", value: buffer, bold, italic });
    }
    buffer = "";
  };

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (char === "\\" && source[i + 1] === "$") {
      buffer += "$";
      i += 1;
    } else if (char === "$") {
      const end = nextDollar(source, i + 1);
      if (end === -1) {
        buffer += char;
        continue;
      }
      flush();
      out.push({ kind: "math", value: source.slice(i + 1, end), bold, italic });
      i = end;
    } else if (source.startsWith("**", i)) {
      if (bold || hasClosing(source, i + 2, "**")) {
        flush();
        bold = !bold;
      } else {
        buffer += "**";
      }
      i += 1;
    } else if (char === "*") {
      if (italic || hasClosing(source, i + 1, "*")) {
        flush();
        italic = !italic;
      } else {
        buffer += char;
      }
    } else {
      buffer += char;
    }
  }
  flush();
  return out;
}

/** Ekran o'quvchi va `title` uchun belgilarsiz matn (`$x^2$` → `x^2`). */
export function plainText(source: string): string {
  return parseRichText(source)
    .map((segment) => segment.value)
    .join("");
}
