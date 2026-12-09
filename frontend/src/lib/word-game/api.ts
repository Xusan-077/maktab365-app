import { queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import type { components } from "@/lib/api/schema";
import type { WordLanguage, WordLevel, WordRoundMode } from "./logic";

type Schemas = components["schemas"];

export type Puzzle = Schemas["Puzzle"];
export type LevelCount = Schemas["LevelCount"];
export type LevelSummary = Schemas["LevelSummary"];
export type WordSet = Schemas["WordSet"];
export type WordSetDetail = Schemas["WordSetDetail"];

export interface RoundParams {
  language: WordLanguage;
  levels: readonly WordLevel[];
  mode: WordRoundMode;
  count: 10 | 20 | 30;
  /** To'plam raqamlari: berilsa shu to'plam so'zlari o'ynaladi (`count` e'tiborsiz). */
  sets?: readonly number[];
}

/** So'z o'yini API'si (brauzerda BFF orqali; mehmon uchun ham ochiq). */
export class WordGameApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  /** Faol so'zlar soni: til va daraja bo'yicha. */
  async summary(): Promise<LevelSummary[]> {
    return unwrap(await this.client.GET("/api/v1/vocabulary/summary/"));
  }

  async sets(language: WordLanguage, level: WordLevel): Promise<WordSet[]> {
    return unwrap(
      await this.client.GET("/api/v1/vocabulary/sets/", {
        params: { query: { language, level } },
      }),
    );
  }

  async set(language: WordLanguage, level: WordLevel, number: number): Promise<WordSetDetail> {
    return unwrap(
      await this.client.GET("/api/v1/vocabulary/sets/{number}/", {
        params: { path: { number }, query: { language, level } },
      }),
    );
  }

  async round({ language, levels, mode, count, sets }: RoundParams): Promise<Puzzle[]> {
    const result = await this.client.GET("/api/v1/vocabulary/round/", {
      params: {
        query: { language, levels: levels.join(","), mode, count, sets: sets?.join(",") },
      },
    });
    return unwrap(result).items;
  }
}

let api: WordGameApi | null = null;
export const getWordGameApi = () => (api ??= new WordGameApi());

export const wordGameQueries = {
  summary: () =>
    queryOptions({
      queryKey: ["word-game", "summary"] as const,
      queryFn: () => getWordGameApi().summary(),
      staleTime: 60_000,
    }),
  sets: (language: WordLanguage, level: WordLevel) =>
    queryOptions({
      queryKey: ["word-game", "sets", language, level] as const,
      queryFn: () => getWordGameApi().sets(language, level),
      staleTime: 60_000,
    }),
  set: (language: WordLanguage, level: WordLevel, number: number) =>
    queryOptions({
      queryKey: ["word-game", "set", language, level, number] as const,
      queryFn: () => getWordGameApi().set(language, level, number),
      staleTime: 60_000,
    }),
};
