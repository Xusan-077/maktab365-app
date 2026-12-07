import type { DeckTemplate } from "../types";
import sample from "./sample.json";
import { geografiyaTheme } from "./theme";

export const geografiyaTemplate: DeckTemplate = {
  id: "geografiya",
  name: { uz: "Geografiya", ru: "География", en: "Geography" },
  subject: "geografiya",
  theme: geografiyaTheme,
  sample,
};
