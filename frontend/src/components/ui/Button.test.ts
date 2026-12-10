import { describe, expect, it } from "vitest";
import { buttonVariants } from "./Button";

const classes = (value: string) => value.split(" ").sort();

describe("buttonVariants", () => {
  it("standart ko'rinish o'zgarmagan", () => {
    expect(classes(buttonVariants())).toEqual(
      classes(
        "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-[color,background-color,border-color,box-shadow,transform] duration-150 select-none motion-safe:active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 bg-primary-600 text-white shadow-xs hover:bg-primary-700 active:bg-primary-800 h-11 px-4 text-sm sm:h-10",
      ),
    );
  });

  it.each([
    ["outline", ["border", "border-border", "bg-transparent"]],
    ["danger-ghost", ["text-danger", "hover:bg-danger-soft"]],
    ["link", ["text-link", "hover:underline"]],
    ["stage", ["bg-white/10", "text-white", "hover:bg-white/20"]],
  ] as const)("%s varianti", (variant, expected) => {
    const result = classes(buttonVariants({ variant }));
    expect(result).toEqual(expect.arrayContaining([...expected]));
    expect(result).not.toContain("shadow-xs");
  });

  it.each([
    ["icon-sm", ["size-9", "sm:size-8"]],
    ["icon-lg", ["size-12"]],
  ] as const)("%s o'lchami", (size, expected) => {
    expect(classes(buttonVariants({ size }))).toEqual(expect.arrayContaining([...expected]));
  });
});
