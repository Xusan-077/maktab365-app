import { describe, expect, it } from "vitest";
import { locales } from "./config";
import { GLOBAL_ERROR_MESSAGES } from "./global-error-messages";
import { getMessages } from "./messages";

describe("GLOBAL_ERROR_MESSAGES", () => {
  it.each(locales)("%s: tarjima faylidagi matn bilan bir xil", async (locale) => {
    const { errors } = await getMessages(locale);
    expect(errors).toMatchObject(GLOBAL_ERROR_MESSAGES[locale]);
  });
});
