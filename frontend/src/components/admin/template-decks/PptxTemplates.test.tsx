// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { StaffIdentity } from "@/lib/admin/server";
import type { PptxTemplate } from "@/lib/template-decks/types";
import { AdminRoleProvider } from "../AdminRoleProvider";

const removeTemplate = vi.fn();
vi.mock("@/lib/template-decks/admin-api", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getTemplateDecksAdminApi: () => ({ removeTemplate }),
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { PptxTemplateCard } from "./PptxTemplates";

const t = uz.templateDecks.admin.templates.pptx;
const template = {
  id: "t1",
  name: "Fizika",
  subject: "fizika",
  kind: "layouts",
  layouts: {},
  slide_layouts: {},
  missing_fonts: [],
  deck_count: 0,
} as unknown as PptxTemplate;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  removeTemplate.mockReset();
});

function openDelete(deckCount: number) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider locale="uz" messages={uz}>
        <AdminRoleProvider identity={{ role: "admin" } as unknown as StaffIdentity}>
          <PptxTemplateCard template={{ ...template, deck_count: deckCount }} />
        </AdminRoleProvider>
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByTestId("pptx-more"));
  fireEvent.click(screen.getByRole("menuitem", { name: t.delete }));
  const title = deckCount > 0 ? t.cannotDeleteTitle : t.deleteTitle;
  return within(screen.getByText(title).closest("dialog")!);
}

describe("PptxTemplateCard — o'chirish", () => {
  it("taqdimoti bor shablon: faqat «Tushunarli», hech narsa o'chmaydi", () => {
    const dialog = openDelete(1);
    expect(dialog.queryByRole("button", { name: t.delete })).toBeNull();
    expect(dialog.queryByRole("button", { name: uz.admin.common.cancel })).toBeNull();
    fireEvent.click(dialog.getByRole("button", { name: t.understood }));
    expect(removeTemplate).not.toHaveBeenCalled();
  });

  it("bo'sh shablon: tasdiqlangach o'chadi", () => {
    removeTemplate.mockReturnValue(new Promise(() => {}));
    const dialog = openDelete(0);
    expect(removeTemplate).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole("button", { name: t.delete }));
    return vi.waitFor(() => expect(removeTemplate).toHaveBeenCalledWith("t1"));
  });
});
