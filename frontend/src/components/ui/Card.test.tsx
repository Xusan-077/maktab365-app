import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Card, type CardProps } from "./Card";

const classes = (props: CardProps = {}) =>
  /class="([^"]*)"/
    .exec(renderToStaticMarkup(<Card {...props} />))![1]
    .split(" ")
    .sort();

describe("Card", () => {
  it("standart ko'rinish o'zgarmagan", () => {
    expect(classes()).toEqual(
      "border border-border bg-surface rounded-xl p-5 shadow-sm".split(" ").sort(),
    );
  });

  it.each([
    ["flat", ["bg-surface"]],
    ["soft", ["bg-subtle"]],
    ["dashed", ["border-dashed", "bg-transparent"]],
    ["danger", ["border-danger/40", "bg-danger-soft"]],
  ] as const)("%s varianti soyasiz", (variant, expected) => {
    const result = classes({ variant });
    expect(result).toEqual(expect.arrayContaining([...expected]));
    expect(result).not.toContain("shadow-sm");
  });

  it.each([
    ["sm", "p-3"],
    ["md", "p-4"],
    ["lg", "p-6"],
  ] as const)("padding=%s", (padding, expected) => {
    const result = classes({ padding });
    expect(result).toContain(expected);
    expect(result).not.toContain("p-5");
  });

  it("variant va padding DOM atributiga o'tmaydi", () => {
    const html = renderToStaticMarkup(<Card variant="soft" padding="sm" />);
    expect(html).not.toMatch(/variant=|padding=/);
  });
});
