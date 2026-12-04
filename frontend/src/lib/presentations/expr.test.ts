import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { compileExpr, evaluateExpr, ExprError, tryCompileExpr } from "./expr";

interface Case {
  expr: string;
  vars: Record<string, number>;
  value?: number | null;
  error?: string;
}

const fixture = JSON.parse(
  readFileSync(
    path.resolve(__dirname, "../../../../contracts/fixtures/presentation-expr.json"),
    "utf8",
  ),
) as { cases: Case[] };

describe("expr (umumiy kontrakt: backend expr.py bilan bir xil)", () => {
  it.each(fixture.cases)("$expr", ({ expr, vars, value, error }) => {
    if (error) {
      let code: string | undefined;
      try {
        compileExpr(expr, Object.keys(vars));
      } catch (caught) {
        code = caught instanceof ExprError ? caught.code : "other";
      }
      expect(code).toBe(error);
      return;
    }
    const result = evaluateExpr(expr, vars);
    if (value === null) expect(Number.isNaN(result)).toBe(true);
    else expect(result).toBeCloseTo(value!, 9);
  });

  it("e'lon qilinmagan o'zgaruvchi — xato; tryCompileExpr null qaytaradi", () => {
    expect(tryCompileExpr("a + x", ["x"])).toBeNull();
    expect(tryCompileExpr("a + x", ["x", "a"])?.({ x: 1, a: 2 })).toBe(3);
  });

  it("200 belgidan uzun ifoda rad etiladi", () => {
    expect(() => compileExpr("x+".repeat(100) + "x", ["x"])).toThrow("expr_too_long");
  });
});
