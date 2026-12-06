import type { ComponentType, SVGProps } from "react";
import type { LocalizedText } from "@/types/i18n";

export type TemplateIconProps = SVGProps<SVGSVGElement>;

/** Shablonning ko'rinishi: slayd komponentlari rang, shrift, fon va ikonkalarni shu yerdan oladi. */
export interface DeckTheme {
  /** Rang palitrasi (CSS qiymatlari); preview'da ham shu ko'rsatiladi. */
  colors: {
    /** Asosiy rang (sarlavha slaydi foni, urg'ular). */
    primary: string;
    /** Ikkinchi rang (gradient, belgilar). */
    secondary: string;
    /** Slayd foni. */
    surface: string;
    /** Matn rangi. */
    ink: string;
    /** Siqilgan (ikkinchi darajali) matn. */
    muted: string;
    /** Karta va band fonlari. */
    tint: string;
    /** To'g'ri javob / noto'g'ri javob. */
    correct: string;
    wrong: string;
  };
  fonts: { heading: string; body: string };
  /** Slayd turiga mos dekorativ fon (SVG), kontent orqasida. */
  Background: ComponentType<{ variant: "cover" | "content" }>;
  /** Dekorativ ikonkalar (globus, to'lqin, kompas…). */
  icons: Record<"hero" | "accent" | "marker", ComponentType<TemplateIconProps>>;
}

export interface DeckTemplate {
  /** Backend `TEMPLATE_IDS` (`deck_templates.py`) bilan bir xil bo'lishi shart. */
  id: string;
  name: LocalizedText;
  /** Mo'ljallangan fan (`content.Subject.slug`). */
  subject: string;
  theme: DeckTheme;
  /** Namuna JSON (`{subject, grade, topic, slides}`), yuklab olish va miniaturalar uchun. */
  sample: unknown;
}
