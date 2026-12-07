import { describe, expect, it } from "vitest";
import { buildAiPrompt } from "./ai-prompt";

describe("buildAiPrompt", () => {
  it("limitlar sxemadan keladi va struktura to'liq", () => {
    const prompt = buildAiPrompt({ subject: "tarix", grade: 7, topic: "Amir Temur" });
    expect(prompt).toContain("Mavzu: Amir Temur");
    expect(prompt).toContain("10 dan 16 gacha");
    for (const type of [
      "title",
      "plan",
      "definition",
      "points",
      "facts",
      "table",
      "quiz",
      "summary",
    ]) {
      expect(prompt).toContain(`"type": "${type}"`);
    }
    expect(prompt).toContain("sarlavhalar (title, term, facts va table sarlavhasi) 60 tagacha");
    expect(prompt).toContain('definition "text" 300 tagacha');
  });
});
