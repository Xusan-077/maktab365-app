// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Spinner } from "@/components/ui/Spinner";
import { SEASONS, type Holiday, type Season } from "@/lib/season/season";
import type { DecorKind } from "./decor/types";
import { SeasonDecor } from "./SeasonDecor";
import { SeasonProvider, SeasonZone, type SeasonZoneName } from "./SeasonProvider";

afterEach(cleanup);

const KINDS: DecorKind[] = [
  ...(["card", "cover", "navbar", "logo", "footer", "empty", "loading", "notFound"] as const),
];

function shown(season: Season, zone: SeasonZoneName) {
  return KINDS.filter((kind) => {
    const { container } = render(
      <SeasonProvider season={season}>
        <SeasonZone zone={zone}>
          <SeasonDecor kind={kind} />
        </SeasonZone>
      </SeasonProvider>,
    );
    const root = container.firstElementChild;
    if (root) expect(root.getAttribute("aria-hidden")).toBe("true");
    return root !== null;
  });
}

describe("SeasonDecor", () => {
  it.each(SEASONS)(
    "%s: ochiq saytda hammasi, kabinetda holatlar, o'yinda karta bezagi yo'q",
    (season) => {
      expect(shown(season, "full")).toEqual(KINDS);
      expect(shown(season, "states")).toEqual(["logo", "footer", "empty", "loading", "notFound"]);
      expect(shown(season, "plain")).toEqual(["logo", "footer", "notFound"]);
    },
  );

  it("provaydersiz yoki admin'da (season=null) hech narsa chizilmaydi", () => {
    const { container } = render(
      <>
        <SeasonDecor kind="card" />
        <SeasonProvider season={null} zone="full">
          <SeasonDecor kind="logo" />
        </SeasonProvider>
      </>,
    );
    expect(container.childElementCount).toBe(0);
  });

  it.each([
    ["winter", "new-year", "season-garland"],
    ["spring", "navruz", "season-cauldron"],
    ["autumn", "knowledge-day", "season-bell"],
  ] as const)("%s / %s: footerdagi bayram bezagi faqat o'z kunlarida", (season, name, testId) => {
    const footer = (holiday: Holiday | null) => (
      <SeasonProvider season={season} holiday={holiday}>
        <SeasonDecor kind="footer" />
      </SeasonProvider>
    );
    const { rerender } = render(footer(null));
    expect(screen.queryByTestId(testId)).toBeNull();
    rerender(footer(name));
    expect(screen.getByTestId(testId)).toBeTruthy();
  });

  it("spinner: ochiq saytda mavsumiy, o'yinda oddiy", () => {
    const spinner = (zone: SeasonZoneName) => (
      <SeasonProvider season="winter" zone={zone}>
        <Spinner />
      </SeasonProvider>
    );
    const { container, rerender } = render(spinner("full"));
    expect(container.querySelector("[data-season-decor]")).not.toBeNull();
    rerender(spinner("plain"));
    expect(container.querySelector("[data-season-decor]")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });
});
