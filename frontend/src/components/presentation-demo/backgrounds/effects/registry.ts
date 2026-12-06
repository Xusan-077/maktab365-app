import type { CanvasTemplateId } from "@/lib/presentation-demo/bg-effects";
import { bioCellsEngine } from "./bio-cells";
import type { EngineFactory } from "./engine";
import { geoReliefEngine } from "./geo-relief";
import { mathGridEngine } from "./math-grid";

/** Fan fon shablonlari: `CanvasTemplateId` → dvigatel. Yangi fan — shu yerga va `bg-effects.ts` ga. */
export const TEMPLATE_ENGINES: Record<CanvasTemplateId, EngineFactory> = {
  "math-grid": mathGridEngine,
  "bio-cells": bioCellsEngine,
  "geo-relief": geoReliefEngine,
};
