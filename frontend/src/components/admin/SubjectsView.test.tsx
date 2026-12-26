// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { ApiError } from "@/lib/api/types";
import uz from "@/lib/i18n/messages/uz.json";
import type { AdminSubject } from "@/lib/admin/types";

const api = vi.hoisted(() => ({
  subjects: vi.fn(),
  createSubject: vi.fn(),
  updateSubject: vi.fn(),
  deleteSubject: vi.fn(),
}));
const identity = vi.hoisted(() => ({ role: "admin" }));

vi.mock("@/lib/admin/api", () => ({ getAdminApi: () => api }));
vi.mock("./AdminRoleProvider", () => ({ useAdminIdentity: () => identity }));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

import { SubjectsView } from "./SubjectsView";

const t = uz.admin.subjects;
const subject = (slug: string, name: string, books: number, order: number, grades?: number[]) =>
  ({
    id: `id-${slug}`,
    slug,
    title: { uz: name },
    order,
    group: "exact",
    grades: grades ?? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
    pdf_books_count: books,
  }) as AdminSubject;
const SUBJECTS = [
  subject("algebra", "Algebra", 2, 2, [7, 8, 9, 10, 11]),
  subject("fizika", "Fizika", 0, 9),
];

function setup(role = "admin") {
  identity.role = role;
  api.subjects.mockResolvedValue(SUBJECTS);
  api.createSubject.mockResolvedValue({});
  api.updateSubject.mockResolvedValue({});
  api.deleteSubject.mockResolvedValue(undefined);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <SubjectsView />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  // `Select` (useMediaQuery) uchun: jsdom'da matchMedia yo'q.
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  vi.clearAllMocks();
  // jsdom'da native <dialog> usullari yo'q.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});
afterEach(cleanup);

const label = (template: string, name: string) => template.replace("{name}", name);

describe("SubjectsView", () => {
  it("fanlarni va kitoblar sonini ko'rsatadi", async () => {
    setup();
    const table = await screen.findByTestId("subjects-table");
    expect(table.textContent).toContain("Algebra");
    expect(table.textContent).toContain("fizika");
  });

  it("yangi fan: nomdan slug taklif qilinadi va tartib raqami oxiriga qo'yiladi", async () => {
    setup();
    await screen.findByTestId("subjects-table");
    fireEvent.click(screen.getByRole("button", { name: t.new }));
    fireEvent.change(await screen.findByLabelText(uz.admin.localized.uz), {
      target: { value: "Ona tili" },
    });
    fireEvent.click(screen.getByRole("button", { name: uz.admin.common.create }));

    await waitFor(() =>
      expect(api.createSubject).toHaveBeenCalledWith({
        slug: "ona-tili",
        title: { uz: "Ona tili" },
        order: 10,
        group: "",
        grades: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      }),
    );
  });

  it("slug band bo'lsa maydon xatosi ko'rsatiladi", async () => {
    setup();
    api.createSubject.mockRejectedValue(
      new ApiError("x", 400, { code: "validation_error", details: { slug: ["slug_taken"] } }),
    );
    await screen.findByTestId("subjects-table");
    fireEvent.click(screen.getByRole("button", { name: t.new }));
    fireEvent.change(await screen.findByLabelText(uz.admin.localized.uz), {
      target: { value: "Algebra" },
    });
    fireEvent.click(screen.getByRole("button", { name: uz.admin.common.create }));

    expect(await screen.findByText(uz.admin.errors.fields.slug_taken)).toBeTruthy();
  });

  it("nomini tahrirlash faqat sarlavhani yuboradi (slug o'zgarmaydi)", async () => {
    setup();
    await screen.findByTestId("subjects-table");
    fireEvent.click(screen.getByRole("button", { name: label(t.editLabel, "Fizika") }));
    const field = await screen.findByLabelText(uz.admin.localized.uz);
    fireEvent.change(field, { target: { value: "Fizika 2" } });
    fireEvent.click(screen.getByRole("button", { name: uz.admin.common.save }));

    await waitFor(() =>
      expect(api.updateSubject).toHaveBeenCalledWith("id-fizika", {
        title: { uz: "Fizika 2" },
        group: "exact",
        grades: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      }),
    );
  });

  it("sinflar ixcham ko'rsatiladi va sinf bo'yicha filtrlanadi", async () => {
    setup();
    await screen.findByTestId("subjects-table");
    const cells = screen.getAllByTestId("subject-grades").map((c) => c.textContent);
    expect(cells).toEqual(["7–11", "1–11"]);
  });

  it("sinflar tezkor tugmalar bilan tanlanadi, bo'sh bo'lsa saqlash o'chiq", async () => {
    setup();
    await screen.findByTestId("subjects-table");
    fireEvent.click(screen.getByRole("button", { name: label(t.editLabel, "Algebra") }));
    await screen.findByTestId("grade-picker");
    fireEvent.click(screen.getByTestId("grades-preset-clear"));
    const save = screen.getByRole("button", { name: uz.admin.common.save }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(screen.getByText(t.gradesRequired)).toBeTruthy();
    fireEvent.click(screen.getByTestId("grades-preset-primary"));
    fireEvent.click(screen.getByTestId("grade-chip-7"));
    expect(screen.getByText(t.gradesSelected.replace("{value}", "1–4, 7"))).toBeTruthy();
    fireEvent.change(screen.getByTestId("grades-range"), { target: { value: "5-11" } });
    fireEvent.click(screen.getByTestId("grades-range-apply"));
    expect(screen.getByText(t.gradesSelected.replace("{value}", "5–11"))).toBeTruthy();
    expect(save.disabled).toBe(false);
    fireEvent.click(save);
    await waitFor(() =>
      expect(api.updateSubject).toHaveBeenCalledWith(
        "id-algebra",
        expect.objectContaining({ grades: [5, 6, 7, 8, 9, 10, 11] }),
      ),
    );
  });

  it("sinf olib tashlash 409 bo'lsa sinf va kitoblar soni bilan xabar chiqadi", async () => {
    setup();
    api.updateSubject.mockRejectedValue(
      new ApiError("x", 409, { code: "grade_has_books", details: { conflicts: ["7:3"] } }),
    );
    await screen.findByTestId("subjects-table");
    fireEvent.click(screen.getByRole("button", { name: label(t.editLabel, "Algebra") }));
    await screen.findByTestId("grade-picker");
    fireEvent.click(screen.getByTestId("grade-chip-7"));
    fireEvent.click(screen.getByRole("button", { name: uz.admin.common.save }));
    expect(
      await screen.findByText(
        uz.admin.errors.gradeHasBooks.replace("{grade}", "7").replace("{count}", "3"),
      ),
    ).toBeTruthy();
  });

  it("kitobi bor fanni o'chirib bo'lmaydi, kitobsizini tasdiqlagach o'chiradi", async () => {
    setup();
    await screen.findByTestId("subjects-table");
    expect(screen.queryByRole("button", { name: label(t.deleteLabel, "Algebra") })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: label(t.deleteLabel, "Fizika") }));
    fireEvent.click(await screen.findByRole("button", { name: uz.admin.common.delete }));
    await waitFor(() => expect(api.deleteSubject).toHaveBeenCalledWith("id-fizika"));
  });

  it("backend o'chirishni rad etsa (bog'liq yozuv) xato matni chiqadi", async () => {
    setup();
    api.deleteSubject.mockRejectedValue(new ApiError("x", 409, { code: "has_dependents" }));
    await screen.findByTestId("subjects-table");
    fireEvent.click(screen.getByRole("button", { name: label(t.deleteLabel, "Fizika") }));
    fireEvent.click(await screen.findByRole("button", { name: uz.admin.common.delete }));
    expect(await screen.findByText(uz.admin.errors.codes.has_dependents)).toBeTruthy();
  });

  it("qidiruv nom bo'yicha saralaydi", async () => {
    setup();
    await screen.findByTestId("subjects-table");
    fireEvent.change(screen.getByRole("searchbox", { name: t.search }), {
      target: { value: "fiz" },
    });
    expect(screen.getByText("Fizika")).toBeTruthy();
    expect(screen.queryByText("Algebra")).toBeNull();
  });

  it("editor o'chirish tugmasini ko'rmaydi", async () => {
    setup("editor");
    await screen.findByTestId("subjects-table");
    expect(screen.queryByRole("button", { name: label(t.deleteLabel, "Fizika") })).toBeNull();
    expect(screen.getByRole("button", { name: label(t.editLabel, "Fizika") })).toBeTruthy();
  });
});
