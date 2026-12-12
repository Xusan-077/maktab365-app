// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createImageDocument } from "@/lib/pdf/image-document";
import { PageImage } from "./PageImage";

const doc = createImageDocument({ base_url: "https://cdn.test/p/", aspects: [1.4] });
let decoded: () => void;
let decodeFails: () => void;

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  HTMLImageElement.prototype.decode = vi.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        decoded = resolve;
        decodeFails = reject;
      }),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ items: [["Kvadrat tenglama", 0.1, 0.1, 0.5, 0.03]] })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const view = (props: Partial<Parameters<typeof PageImage>[0]> = {}) => (
  <PageImage doc={doc} pageNumber={1} label="1-bet" onError={() => undefined} {...props} />
);
const src = () => screen.getByTestId("pdf-canvas").getAttribute("src");

describe("PageImage", () => {
  it("shows the preview first and swaps to the full image once decoded", async () => {
    const onRendered = vi.fn();
    render(view({ onRendered }));
    expect(src()).toBe("https://cdn.test/p/1-480.webp");

    fireEvent.load(screen.getByTestId("pdf-canvas"));
    expect(src()).toBe("https://cdn.test/p/1-480.webp");
    await act(async () => decoded());

    expect(src()).toBe("https://cdn.test/p/1-1200.webp");
    expect(onRendered).toHaveBeenCalledOnce();
  });

  it("keeps the preview when the full image fails", async () => {
    const onError = vi.fn();
    const onRendered = vi.fn();
    render(view({ onError, onRendered }));
    fireEvent.load(screen.getByTestId("pdf-canvas"));
    await act(async () => decodeFails());

    expect(src()).toBe("https://cdn.test/p/1-480.webp");
    expect(onRendered).toHaveBeenCalledOnce();
    expect(onError).not.toHaveBeenCalled();
  });

  it("reports a preview that cannot be loaded", () => {
    const onError = vi.fn();
    render(view({ onError }));
    fireEvent.error(screen.getByTestId("pdf-canvas"));

    expect(onError).toHaveBeenCalledOnce();
  });

  it("keeps no image in the DOM outside the window and waits while deferred", () => {
    const { rerender } = render(view({ load: false }));
    expect(screen.queryByTestId("pdf-canvas")).toBeNull();

    rerender(view({ load: true, defer: true }));
    expect(screen.queryByTestId("pdf-canvas")).toBeNull();

    rerender(view({ load: true, defer: false }));
    expect(screen.getByTestId("pdf-canvas")).toBeTruthy();

    rerender(view({ load: true, defer: true }));
    expect(screen.getByTestId("pdf-canvas")).toBeTruthy();
  });

  it("asks for text only after the full image is shown", async () => {
    render(view({ highlight: "tenglama" }));
    fireEvent.load(screen.getByTestId("pdf-canvas"));
    expect(fetch).not.toHaveBeenCalled();

    await act(async () => decoded());

    await waitFor(() => expect(screen.getByTestId("pdf-marks").children).toHaveLength(1));
  });
});
