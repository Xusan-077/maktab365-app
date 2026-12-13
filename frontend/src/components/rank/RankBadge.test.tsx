// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import uz from "@/lib/i18n/messages/uz.json";
import { RANK_TIERS } from "@/lib/ranks/ranks";
import { MotionProvider } from "@/components/ui/motion";
import { RankBadge } from "./RankBadge";

vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

afterEach(cleanup);

describe("RankBadge", () => {
  it("har unvon oldingisiga qatlam qo'shadi", () => {
    let previous: string[] = [];
    for (const tier of RANK_TIERS) {
      const { container, getByRole } = render(
        <NextIntlClientProvider locale="uz" messages={uz}>
          <MotionProvider>
            <RankBadge tier={tier} division={3} size={64} />
          </MotionProvider>
        </NextIntlClientProvider>,
      );
      const layers = [...container.querySelectorAll("[data-layer]")].map((node) =>
        node.getAttribute("data-layer")!,
      );
      expect(layers).toEqual(expect.arrayContaining(previous));
      expect(layers.length).toBeGreaterThan(previous.length);
      expect(getByRole("img").getAttribute("aria-label")).toMatch(/III$/);
      previous = layers;
      cleanup();
    }
  });
});
