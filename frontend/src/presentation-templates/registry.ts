import { geografiyaTemplate } from "./geografiya";
import type { DeckTemplate } from "./types";

/**
 * Shablonlar registry'si (kodda, bazada emas). Yangi shablon: papka yarating, tema va namuna
 * JSON yozing, shu ro'yxatga qo'shing va backend `deck_templates.TEMPLATE_IDS` ga id'ni yozing
 * (`contracts/fixtures/template-deck-templates.json` ikkalasining mosligini tekshiradi).
 */
export const TEMPLATES: readonly DeckTemplate[] = [geografiyaTemplate];

export const TEMPLATE_IDS = TEMPLATES.map((template) => template.id);

export const getTemplate = (id: string): DeckTemplate | undefined =>
  TEMPLATES.find((template) => template.id === id);

/** Fanga mo'ljallangan birinchi shablon (admin formasida avtomatik tanlash uchun). */
export const templateForSubject = (subject: string): DeckTemplate | undefined =>
  TEMPLATES.find((template) => template.subject === subject);
