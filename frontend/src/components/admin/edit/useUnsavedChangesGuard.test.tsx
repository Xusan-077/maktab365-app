// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const LINKS = `
  <a href="/uz/admin/messages">ichki</a>
  <a href="/uz/admin/subjects" target="_blank">yangi oyna</a>
  <a href="https://example.com/x">tashqi</a>
  <a href="/uz/fayl.pdf" download>yuklab olish</a>
`;

const click = (text: string, init: MouseEventInit = {}) => {
  const link = [...document.querySelectorAll("a")].find((a) => a.textContent === text)!;
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, ...init });
  act(() => {
    link.dispatchEvent(event);
  });
  return event;
};

const guardFor = (dirty: boolean) => renderHook(() => useUnsavedChangesGuard(dirty)).result;

beforeEach(() => {
  router.push.mockReset();
  document.body.innerHTML = LINKS;
});
afterEach(cleanup);

describe("useUnsavedChangesGuard", () => {
  it("dirty bo'lsa ichki havolani to'xtatib, tasdiq kutadi", () => {
    const guard = guardFor(true);
    const event = click("ichki");
    expect(event.defaultPrevented).toBe(true);
    expect(guard.current.pendingHref).toBe("/uz/admin/messages");
  });

  it("«Qolish» — hech qayerga o'tmaydi", () => {
    const guard = guardFor(true);
    click("ichki");
    act(() => guard.current.stay());
    expect(guard.current.pendingHref).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("«Chiqish» — tanlangan havolaga o'tadi", () => {
    const guard = guardFor(true);
    click("ichki");
    act(() => guard.current.leave());
    expect(router.push).toHaveBeenCalledWith("/uz/admin/messages");
    expect(guard.current.pendingHref).toBeNull();
  });

  it("dirty bo'lmasa aralashmaydi", () => {
    const guard = guardFor(false);
    const event = click("ichki");
    expect(event.defaultPrevented).toBe(false);
    expect(guard.current.pendingHref).toBeNull();
  });

  it("yangi oyna, tashqi, yuklab olish va modifikatorli bosishga tegmaydi", () => {
    const guard = guardFor(true);
    expect(click("yangi oyna").defaultPrevented).toBe(false);
    expect(click("tashqi").defaultPrevented).toBe(false);
    expect(click("yuklab olish").defaultPrevented).toBe(false);
    expect(click("ichki", { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(click("ichki", { metaKey: true }).defaultPrevented).toBe(false);
    expect(click("ichki", { shiftKey: true }).defaultPrevented).toBe(false);
    expect(guard.current.pendingHref).toBeNull();
  });

  it("dirty bo'lsa sahifadan chiqishni (beforeunload) to'xtatadi", () => {
    guardFor(true);
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
