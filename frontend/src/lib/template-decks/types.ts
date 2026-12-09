import type { components } from "@/lib/api/schema";
import type { SlideBackgrounds } from "@/lib/presentations/slide-renderer/background";
import type { SlideLayouts } from "@/lib/presentations/slide-renderer/layout";

type Schemas = components["schemas"];

/** Admin taqdimoti (`/api/v1/admin/presentations/`): barcha manbalar bitta tipda. */
export type DeckAdmin = Schemas["PresentationAdmin"];
export type DeckAdminPage = Schemas["PaginatedPresentationAdminList"];
export type DeckCreateInput = Schemas["PresentationCreateRequest"];
export type DeckPatch = Schemas["PatchedPresentationUpdateRequest"];
export type DeckValidateResult = Schemas["DeckValidateResponse"];
export type DeckSource = Schemas["PresentationSourceEnum"];
/** `design` — faqat yangi tizim shablonida (eski 8 maketli shablonda `null`). */
export type PptxTemplate = Omit<
  Schemas["PptxTemplate"],
  "design" | "slide_layouts" | "slide_backgrounds"
> & {
  readonly design: TemplateDesign | null;
  /** HTML slayd elementlari maketi (bo'sh — standart). */
  readonly slide_layouts: SlideLayouts;
  /** Tur bo'yicha fon (bo'sh — hamma tur shablonning o'z foni). */
  readonly slide_backgrounds: SlideBackgrounds;
};
export type TemplateKind = Schemas["PptxTemplateKindEnum"];
/** Yangi tizim shabloni sozlamasi: fon manbasi, xavfsiz hudud, matn ohangi, ajratilgan rang. */
export type TemplateDesign = Schemas["DesignSettings"];
export type TemplateDesignPatch = Schemas["PatchedPptxTemplateDesignUpdateRequest"];
/** Shablon ko'rigi: saqlanmaydigan o'zgarish (fon slaydi tanlovisiz). */
export type TemplateThemePreviewPatch = Schemas["PptxTemplateThemePreviewRequest"];
/** HTML renderer temasi (`html_theme`): fon rasmlari, uslub, xavfsiz hudud. */
export type TemplateHtmlTheme = Schemas["HtmlTheme"];
export type SafeAreaEdges = Schemas["Edges"];
export type TextTone = Schemas["TextToneEnum"];
/** Fon turi: titul yoki oddiy slayd. */
export type BackgroundKind = Schemas["SlideBackgroundEnum"];

/** Slayd type'lari (registry): namuna JSON va maydon chegaralari. */
export type SlideTypes = Schemas["SlideTypes"];
export type SlideTypeInfo = Schemas["SlideType"];
export type SlideFieldLimit = Schemas["SlideFieldLimit"];
/** Saqlamasdan ko'rish (`POST admin/presentations/preview/`). */
export type DeckPreview = Schemas["DeckPreview"];
export type DeckPreviewWarning = Schemas["DeckPreviewWarning"];
export type DeckRenderStatus = Schemas["DeckRenderStatusEnum"];

/** Admin «Analitika» (`GET admin/presentations/dashboard/`). */
export type DeckDashboard = Schemas["PresentationDashboard"];
export type DeckDashboardPeriod = 7 | 30 | 90;
export type DeckDashboardRow = Schemas["PresentationDashboardRow"];
export type DeckCoverageGrade = Schemas["PresentationCoverageGrade"];
/** Yuklab olinadigan fayl: PDF (har ikki tur) yoki `.pptx` (PPTX shablonli). */
export type DeckFileKind = "pdf" | "pptx";
export type DeckStatus = DeckAdmin["status"];
