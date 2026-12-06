import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PPTX_LAYOUTS, pptxIdOf, pptxValue, templateErrorMessage } from "./pptx";

const contract = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "../../../../contracts/fixtures/pptx-template-rules.json"),
    "utf8",
  ),
) as { layouts: typeof PPTX_LAYOUTS };

describe("PPTX shablon qoidalari", () => {
  it("backend bilan bir xil (kontrakt)", () => {
    expect(PPTX_LAYOUTS).toEqual(contract.layouts);
  });

  it("tanlov qiymati kod va PPTX shablonni ajratadi", () => {
    expect(pptxIdOf(pptxValue("abc"))).toBe("abc");
    expect(pptxIdOf("geografiya")).toBeNull();
  });

  it("xato kodlarini i18n kalitiga o'giradi", () => {
    expect(templateErrorMessage("placeholder_missing:points:item_3")).toEqual({
      key: "placeholder_missing",
      values: { layout: "points", name: "item_3" },
    });
    expect(templateErrorMessage("layout_missing:quiz")).toEqual({
      key: "layout_missing",
      values: { layout: "quiz" },
    });
    expect(templateErrorMessage("invalid_file").key).toBe("invalid_file");
    expect(templateErrorMessage("boshqa")).toEqual({ key: "unknown", values: { code: "boshqa" } });
  });
});
