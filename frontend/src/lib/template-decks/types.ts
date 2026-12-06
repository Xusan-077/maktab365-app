import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type Deck = Schemas["Deck"];
export type DeckCard = Schemas["DeckCard"];
export type DeckAdmin = Schemas["DeckAdmin"];
export type DeckCardPage = Schemas["PaginatedDeckCardList"];
export type DeckAdminPage = Schemas["PaginatedDeckAdminList"];
export type DeckFacets = Schemas["DeckFacets"];
export type DeckCreateInput = Schemas["DeckCreateRequest"];
export type DeckPatch = Schemas["PatchedDeckUpdateRequest"];
export type DeckValidateResult = Schemas["DeckValidateResponse"];
export type DeckSource = Schemas["DeckCreateSourceEnum"];
export type PptxTemplate = Schemas["PptxTemplate"];
export type DeckRenderStatus = Schemas["DeckRenderStatusEnum"];
