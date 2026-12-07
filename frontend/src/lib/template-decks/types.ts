import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

/** Admin taqdimoti (`/api/v1/admin/presentations/`): barcha manbalar bitta tipda. */
export type DeckAdmin = Schemas["PresentationAdmin"];
export type DeckAdminPage = Schemas["PaginatedPresentationAdminList"];
export type DeckCreateInput = Schemas["PresentationCreateRequest"];
export type DeckPatch = Schemas["PatchedPresentationUpdateRequest"];
export type DeckValidateResult = Schemas["DeckValidateResponse"];
export type DeckSource = Schemas["PresentationSourceEnum"];
export type PptxTemplate = Schemas["PptxTemplate"];
export type DeckRenderStatus = Schemas["DeckRenderStatusEnum"];
