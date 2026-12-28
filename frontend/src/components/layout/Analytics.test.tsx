// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Analytics } from "./Analytics";

const state = vi.hoisted(() => ({ pathname: "/uz/textbooks", view: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => state.pathname }));
vi.mock("next/script", () => ({ default: () => <i data-testid="ga" /> }));
vi.mock("@/lib/analytics/ga", () => ({
  GA_ID: "G-TEST",
  isTrackedPage: (path: string) => !path.includes("/admin"),
  setTracking: vi.fn(),
  trackPageView: state.view,
}));

afterEach(cleanup);

it("page_view faqat pathname almashganda, yopiq sahifada yo'q", () => {
  const { rerender, queryByTestId } = render(<Analytics />);
  expect(state.view).toHaveBeenCalledTimes(1);
  rerender(<Analytics />);
  expect(state.view).toHaveBeenCalledTimes(1);
  state.pathname = "/uz/games";
  rerender(<Analytics />);
  expect(state.view).toHaveBeenCalledTimes(2);
  state.pathname = "/uz/admin";
  rerender(<Analytics />);
  expect(state.view).toHaveBeenCalledTimes(2);
  expect(queryByTestId("ga")).toBeNull();
});
