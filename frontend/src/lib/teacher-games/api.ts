import { createHttpClient, toApiError, unwrap, type HttpClient } from "@/lib/api/http-client";
import type { GameQuestion } from "@/lib/games/api";
import type { CheckAnswer } from "@/lib/games/api";
import type { TeacherGame, TeacherGameInput, TeacherGameSummary } from "./types";

/** Ustozning shaxsiy o'yinlari API'i (brauzerda BFF orqali; faqat `teacher` roli). */
export class TeacherGamesApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  async list(): Promise<TeacherGameSummary[]> {
    return unwrap(await this.client.GET("/api/v1/teacher-games/"));
  }

  async get(id: string): Promise<TeacherGame> {
    return unwrap(
      await this.client.GET("/api/v1/teacher-games/{id}/", { params: { path: { id } } }),
    );
  }

  async create(input: TeacherGameInput): Promise<TeacherGame> {
    return unwrap(await this.client.POST("/api/v1/teacher-games/", { body: input }));
  }

  async update(id: string, input: TeacherGameInput): Promise<TeacherGame> {
    const result = await this.client.PUT("/api/v1/teacher-games/{id}/", {
      params: { path: { id } },
      body: input,
    });
    return unwrap(result);
  }

  async remove(id: string): Promise<void> {
    const result = await this.client.DELETE("/api/v1/teacher-games/{id}/", {
      params: { path: { id } },
    });
    if (!result.response.ok) {
      throw toApiError(result.response, (result as { error?: unknown }).error);
    }
  }

  /** Savol rasmi: natijadagi `path` o'yin saqlanganda yuboriladi. */
  async uploadImage(file: File): Promise<{ path: string; url: string }> {
    const result = await this.client.POST("/api/v1/teacher-games/uploads/", {
      body: { file: "" },
      // multipart: Content-Type'ni brauzer chegara (boundary) bilan o'zi qo'yadi.
      bodySerializer: () => {
        const form = new FormData();
        form.set("file", file);
        return form;
      },
    });
    return unwrap(result);
  }

  /** O'ynash uchun tasodifiy savollar (admin `GameQuestion` shaklida, `answer_token` bilan). */
  async play(id: string, count: number): Promise<{ questions: GameQuestion[] }> {
    const result = await this.client.GET("/api/v1/teacher-games/{id}/play/", {
      params: { path: { id }, query: { count } },
    });
    const data = unwrap(result);
    return {
      questions: data.questions.map((question) => ({
        ...question,
        text: { uz: question.text.uz ?? "" },
        options: question.options.map((option) => ({
          ...option,
          text: { uz: option.text.uz ?? "" },
        })),
      })),
    };
  }

  async check(answerToken: string, optionId: string): Promise<CheckAnswer> {
    const result = await this.client.POST("/api/v1/teacher-games/check/", {
      body: { answer_token: answerToken, option_id: optionId },
    });
    return unwrap(result);
  }
}

let instance: TeacherGamesApi | undefined;

export function getTeacherGamesApi(): TeacherGamesApi {
  instance ??= new TeacherGamesApi();
  return instance;
}
