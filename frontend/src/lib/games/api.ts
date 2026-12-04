import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import type { components } from "@/lib/api/schema";
import type { GameId } from "./config";
import type { GameFilters } from "./filters";
import type { TeamResult } from "./scoring";

type Schemas = components["schemas"];

export type GameTopic = Schemas["GameTopic"];
export type GameTopicPage = Schemas["PaginatedGameTopicList"];
export type GameTopicFacets = Schemas["GameTopicFacets"];
export type GameQuestion = Schemas["GameQuestion"];
export type GameQuestions = Schemas["GameQuestions"];
export type GameSessionStart = Schemas["SessionStart"];
export type GameSession = Schemas["GameSession"];
export type CheckAnswer = Schemas["CheckAnswer"];

/**
 * `/games` da bir so'rovda shuncha mavzu; keyingisi «Yana ko'rsatish» bilan (trafik — hammasi birdan
 * olinmaydi). API darslik mavzularini ketma-ket beradi, shuning uchun faqat oxirgi guruh chala bo'ladi.
 */
export const GAME_TOPICS_PAGE_SIZE = 30;

/** `/games` ro'yxati: har fandan boshidagi shuncha mavzu (fan kartasi). */
export const GAME_TOPICS_PER_SUBJECT = 4;
/** Fan kartasida «Yana ko'rsatish» shuncha mavzudan ochadi. */
export const GAME_SUBJECT_PAGE_SIZE = 10;
/** Ko'rinish so'rovida bir sahifa (fanlar × `GAME_TOPICS_PER_SUBJECT`; backend chegarasi 100). */
export const GAME_PREVIEW_PAGE_SIZE = 100;

/** O'yinlar API'si (brauzerda BFF orqali; mehmon uchun ham ochiq qismlari). */
export class GamesApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  async topics(
    filters: GameFilters,
    page = 1,
    pageSize = GAME_TOPICS_PAGE_SIZE,
    perSubject?: number,
  ): Promise<GameTopicPage> {
    const result = await this.client.GET("/api/v1/games/topics/", {
      params: {
        query: {
          q: filters.q || undefined,
          grade: filters.grade,
          subject: filters.subject || undefined,
          page,
          page_size: pageSize,
          per_subject: perSubject,
        },
      },
    });
    return unwrap(result);
  }

  /** Filtr sonlari: sinflar fan filtri bilan, fanlar sinf filtri bilan (o'zi hisobga olinmaydi). */
  async facets(filters: GameFilters): Promise<GameTopicFacets> {
    const result = await this.client.GET("/api/v1/games/topics/facets/", {
      params: {
        query: {
          q: filters.q || undefined,
          grade: filters.grade,
          subject: filters.subject || undefined,
        },
      },
    });
    return unwrap(result);
  }

  /** O'ynab bo'lmaydigan (savoli kam yoki yo'q) mavzuda `ApiError` 404. */
  async topic(slug: string): Promise<GameTopic> {
    const result = await this.client.GET("/api/v1/games/topics/{slug}/", {
      params: { path: { slug } },
    });
    return unwrap(result);
  }

  async questions(slug: string, count: number): Promise<GameQuestions> {
    const result = await this.client.GET("/api/v1/games/topics/{slug}/questions/", {
      params: { path: { slug }, query: { count } },
    });
    return unwrap(result);
  }

  async check(answerToken: string, optionId: string): Promise<CheckAnswer> {
    const result = await this.client.POST("/api/v1/games/check/", {
      body: { answer_token: answerToken, option_id: optionId },
    });
    return unwrap(result);
  }

  /** Faqat kirgan foydalanuvchi uchun; statistika yozuvi, hech narsa sarflamaydi. */
  async startSession(game: GameId, topicSlug: string): Promise<GameSessionStart> {
    const result = await this.client.POST("/api/v1/games/sessions/", {
      body: { game_type: game, topic: topicSlug },
    });
    return unwrap(result);
  }

  async finishSession(
    sessionId: string,
    teams: TeamResult[],
    durationSeconds: number,
  ): Promise<GameSession> {
    const result = await this.client.POST("/api/v1/games/sessions/{id}/finish/", {
      params: { path: { id: sessionId } },
      body: { teams, duration_seconds: durationSeconds },
    });
    return unwrap(result);
  }
}

let instance: GamesApi | undefined;

export function getGamesApi(): GamesApi {
  instance ??= new GamesApi();
  return instance;
}
