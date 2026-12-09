import { queryOptions } from "@tanstack/react-query";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import { saveBlob } from "@/lib/admin/downloads";
import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import type { components } from "@/lib/api/schema";
import { BFF_PREFIX } from "@/lib/auth/config";
import { serializeVocabularyParams, type VocabularyParams } from "./admin-params";
import type { LevelCount } from "./api";
import type { WordLanguage, WordLevel } from "./logic";

type Schemas = components["schemas"];

export type AdminWord = Schemas["WordAdmin"];
export type AdminWordPage = Schemas["PaginatedWordAdminList"];
export type ImportResult = Schemas["ImportResult"];
export type BulkAction = Schemas["BulkActionRequest"]["action"];

export const VOCABULARY_PAGE_SIZE = 20;

export interface WordInput {
  language: WordLanguage;
  word: string;
  translation: string;
  level: WordLevel;
  part_of_speech: string;
  hint: string;
  image: string;
  is_active: boolean;
}

export interface ImportInput {
  file: File;
  language: WordLanguage;
  onDuplicate: "skip" | "update";
  dryRun: boolean;
}

/** Admin «So'zlar bazasi» API'si (`/api/v1/admin/vocabulary/`, BFF orqali). */
export class VocabularyAdminApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  async list(params: VocabularyParams): Promise<AdminWordPage> {
    const result = await this.client.GET("/api/v1/admin/vocabulary/", {
      params: {
        query: {
          language: params.language,
          level: params.level,
          q: params.q,
          active: params.active,
          page: params.page,
        },
      },
    });
    return unwrap(result);
  }

  async stats(): Promise<LevelCount[]> {
    return unwrap(await this.client.GET("/api/v1/admin/vocabulary/stats/"));
  }

  async create(input: WordInput): Promise<AdminWord> {
    return unwrap(await this.client.POST("/api/v1/admin/vocabulary/", { body: input }));
  }

  async update(id: string, patch: Partial<WordInput>): Promise<AdminWord> {
    const result = await this.client.PATCH("/api/v1/admin/vocabulary/{id}/", {
      params: { path: { id } },
      body: patch,
    });
    return unwrap(result);
  }

  async remove(id: string): Promise<void> {
    const result = await this.client.DELETE("/api/v1/admin/vocabulary/{id}/", {
      params: { path: { id } },
    });
    if (result.error !== undefined) unwrap(result);
  }

  async bulk(ids: string[], action: BulkAction, level?: WordLevel): Promise<number> {
    const result = await this.client.POST("/api/v1/admin/vocabulary/bulk/", {
      body: { ids, action, level },
    });
    return unwrap(result).affected;
  }

  async importFile({ file, language, onDuplicate, dryRun }: ImportInput): Promise<ImportResult> {
    const result = await this.client.POST("/api/v1/admin/vocabulary/import/", {
      body: { file: "", language, on_duplicate: onDuplicate, dry_run: dryRun },
      // multipart: Content-Type'ni brauzer chegara bilan o'zi qo'yadi.
      bodySerializer: () => {
        const form = new FormData();
        form.set("file", file);
        form.set("language", language);
        form.set("on_duplicate", onDuplicate);
        form.set("dry_run", String(dryRun));
        return form;
      },
    });
    return unwrap(result);
  }

  /** Eksport (joriy filtr bilan) yoki namuna fayl — brauzer yuklab oladi. */
  async download(target: { kind: "csv" | "xlsx"; params: VocabularyParams } | "sample") {
    const base = `${BFF_PREFIX}/api/v1/admin/vocabulary`;
    let url = `${base}/sample`;
    let filename = "namuna.csv";
    if (target !== "sample") {
      const query = new URLSearchParams(
        serializeVocabularyParams({ ...target.params, page: undefined }),
      );
      query.set("kind", target.kind);
      url = `${base}/export?${query}`;
      filename = `sozlar.${target.kind}`;
    }
    const response = await fetch(url, { credentials: "same-origin" });
    if (!response.ok) throw new Error(`download failed: ${response.status}`);
    saveBlob(await response.blob(), filename);
  }
}

let api: VocabularyAdminApi | null = null;
export const getVocabularyAdminApi = () => (api ??= new VocabularyAdminApi());

export const vocabularyAdminQueries = {
  list: (params: VocabularyParams) =>
    queryOptions({
      queryKey: [...ADMIN_ROOT_KEY, "vocabulary", "list", params] as const,
      queryFn: () => getVocabularyAdminApi().list(params),
      placeholderData: (previous) => previous,
    }),
  stats: () =>
    queryOptions({
      queryKey: [...ADMIN_ROOT_KEY, "vocabulary", "stats"] as const,
      queryFn: () => getVocabularyAdminApi().stats(),
    }),
};
