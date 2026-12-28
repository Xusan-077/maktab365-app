// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { SEASONS } from "@/lib/season/season";
import { SeasonScene } from "./SeasonScene";

afterEach(cleanup);

describe("SeasonScene", () => {
  it.each(SEASONS)("%s: manzara doim, effekt faqat yoqilganda; hammasi bezak", (season) => {
    const { container, rerender } = render(<SeasonScene season={season} effects />);
    expect(container.querySelector(`[data-season-art="${season}"]`)).not.toBeNull();
    expect(screen.getByTestId("season-effects")).toBeTruthy();
    expect(screen.getByTestId("season-scene").getAttribute("aria-hidden")).toBe("true");

    rerender(<SeasonScene season={season} effects={false} />);
    expect(screen.queryByTestId("season-effects")).toBeNull();
    expect(container.querySelector(`[data-season-art="${season}"]`)).not.toBeNull();
  });
});
