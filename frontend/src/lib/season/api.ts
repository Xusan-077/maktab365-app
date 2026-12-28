import { queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import type { SiteSettings, SiteSettingsPatch } from "./season";

/** Sayt sozlamalari: o'qish hammaga, yozish faqat asosiy adminga (backend 403 beradi). */
export class SiteSettingsApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  async get(): Promise<SiteSettings> {
    return unwrap(await this.client.GET("/api/v1/site-settings/"));
  }

  async update(patch: SiteSettingsPatch): Promise<SiteSettings> {
    return unwrap(await this.client.PATCH("/api/v1/site-settings/", { body: patch }));
  }
}

export const siteSettingsQuery = () =>
  queryOptions({ queryKey: ["site-settings"], queryFn: () => new SiteSettingsApi().get() });
