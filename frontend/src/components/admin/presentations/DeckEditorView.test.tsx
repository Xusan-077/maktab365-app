// @vitest-environment jsdom
import type { ImgHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { ApiError } from "@/lib/api/types";
import uz from "@/lib/i18n/messages/uz.json";
import { newSlide } from "@/lib/presentations/editor";
import { MOCK_DECK_SLIDES, mockAdminDeck } from "@/mocks/presentations";
import { stubDialog } from "../games/test-fixtures";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  publish: vi.fn(),
  unpublish: vi.fn(),
  remove: vi.fn(),
  importPreview: vi.fn(),
  sample: vi.fn(),
}));
const identity = vi.hoisted(() => ({ role: "admin" as "admin" | "editor" }));
const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("@/lib/presentations/admin-api", () => ({
  getPresentationsAdminApi: () => api,
  adminPresentationKeys: {
    all: () => ["admin", "presentations"],
    detail: (id: string) => ["admin", "presentations", "detail", id],
  },
  adminPresentationQueries: {
    detail: (id: string) => ({
      queryKey: ["admin", "presentations", "detail", id],
      queryFn: () => api.get(id),
    }),
  },
}));
vi.mock("@/components/admin/AdminRoleProvider", () => ({
  useAdminIdentity: () => identity,
}));
vi.mock("@/hooks/useToast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/i18n/navigation", () => ({
  useRouter: () => router,
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("next/image", () => ({
  default: ({
    fill,
    unoptimized,
    ...props
  }: ImgHTMLAttributes<HTMLImageElement> & { fill?: boolean; unoptimized?: boolean }) => {
    void fill;
    void unoptimized;
    // eslint-disable-next-line @next/next/no-img-element
    return <img {...props} alt={props.alt ?? ""} />;
  },
}));

import { DeckEditorView } from "./DeckEditorView";

const t = uz.deckEditor;
const DECK = mockAdminDeck();

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <QueryClientProvider client={client}>
        <DeckEditorView id={DECK.id} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const slideButtons = async () =>
  within(await screen.findByTestId("slide-list")).getAllByRole("button");
const field = (path: string) =>
  within(screen.getByTestId("slide-form"))
    .getAllByRole("textbox")
    .find((element) => element.getAttribute("data-path") === path) as HTMLInputElement;
const button = (name: string) => screen.getByRole("button", { name });
/** Ochiq dialog ichidagi tugma (sahifada shu nomli boshqa tugma ham bor). */
const dialogButton = (name: string) => {
  const open = screen.getAllByRole("dialog", { hidden: true }).find((d) => d.hasAttribute("open"))!;
  return within(open).getByRole("button", { name }) as HTMLButtonElement;
};
/** jsdom Blob'da `text()` yo'q. */
const readBlob = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(blob);
  });

beforeEach(() => {
  vi.clearAllMocks();
  identity.role = "admin";
  api.get.mockResolvedValue(DECK);
  api.update.mockImplementation(async (_id: string, patch: object) => ({ ...DECK, ...patch }));
  stubDialog();
});
afterEach(cleanup);

describe("DeckEditorView", () => {
  it("slaydni tanlash, tahrirlash (ko'rinish yangilanadi) va saqlash — PATCH", async () => {
    setup();
    const items = await slideButtons();
    expect(items).toHaveLength(MOCK_DECK_SLIDES.length);
    fireEvent.click(items[1]!);
    expect(screen.getByTestId("slide-form").dataset.slideType).toBe("bullets");

    fireEvent.change(field("heading"), { target: { value: "Yangi sarlavha" } });
    expect(screen.getByTestId("slide-preview").textContent).toContain("Yangi sarlavha");
    expect(screen.getByTestId("save-bar").textContent).toContain("1");

    fireEvent.click(button(uz.admin.edit.save));
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    const [id, patch] = api.update.mock.calls[0]!;
    expect(id).toBe(DECK.id);
    expect(patch.slides[1].heading).toBe("Yangi sarlavha");
    expect(patch).toMatchObject({ title: DECK.title, subject: "math", theme_override: "" });
    await waitFor(() => expect(screen.queryByTestId("save-bar")).toBeNull());
  });

  it("ixtiyoriy maydon bo'shatilsa kalit olib tashlanadi", async () => {
    setup();
    fireEvent.click((await slideButtons())[0]!);
    fireEvent.change(field("kicker"), { target: { value: " " } });
    fireEvent.click(button(uz.admin.edit.save));
    await waitFor(() => expect(api.update).toHaveBeenCalled());
    expect(api.update.mock.calls[0]![1].slides[0]).not.toHaveProperty("kicker");
  });

  it("saqlash xatolari slayd va maydon bo'yicha ko'rsatiladi", async () => {
    api.update.mockRejectedValue(
      new ApiError("x", 400, {
        code: "validation_error",
        details: {
          "slides.12.questions.1.answer": ["answer_out_of_range"],
          "slides.1.heading": ["required"],
        },
      }),
    );
    setup();
    fireEvent.click((await slideButtons())[1]!);
    fireEvent.change(field("heading"), { target: { value: "" } });
    fireEvent.click(button(uz.admin.edit.save));

    const results = await screen.findByTestId("check-results");
    expect(results.textContent).toContain("13-slayd · Test");
    expect(results.textContent).toContain(
      `Savollar 2 › To'g'ri javob: ${t.errors.answer_out_of_range}`,
    );
    expect(screen.getAllByTestId("slide-error-count")).toHaveLength(2);
    expect(field("heading").getAttribute("aria-invalid")).toBe("true");

    // Natijadagi slayd sarlavhasi shu slaydni ochadi.
    fireEvent.click(within(results).getByRole("button", { name: "13-slayd · Test" }));
    expect(screen.getByTestId("slide-form").dataset.slideType).toBe("quiz");
  });

  it("slayd qo'shish: tur tanlanadi, yangi slayd tanlangan slayddan keyin", async () => {
    setup();
    fireEvent.click((await slideButtons())[0]!);
    fireEvent.click(button(t.slides.add));
    fireEvent.click(within(screen.getByTestId("slide-type-picker")).getByText(t.types.match));
    expect(await slideButtons()).toHaveLength(MOCK_DECK_SLIDES.length + 1);
    expect(screen.getByTestId("slide-form").dataset.slideType).toBe("match");
    expect(field("id").value).toBe("match");
    expect(screen.getByRole("heading", { name: /2-slayd/ })).toBeTruthy();
  });

  it("import: sintaksis xatosi, backend xatolari, so'ng to'g'ri faylni qo'llash", async () => {
    setup();
    await slideButtons();
    fireEvent.click(button(t.actions.import));
    const textarea = screen.getByLabelText(t.import.text);

    fireEvent.change(textarea, { target: { value: "{oops" } });
    fireEvent.click(dialogButton(t.import.check));
    expect((await screen.findByText(t.errors.invalid_json)).getAttribute("role")).toBe("alert");
    expect(api.importPreview).not.toHaveBeenCalled();

    api.importPreview.mockResolvedValueOnce({
      valid: false,
      title: "",
      subject: null,
      slides: [],
      slide_count: 1,
      errors: { slides: ["deck_too_short"], "slides.0.questions": ["too_few"] },
    });
    fireEvent.change(textarea, { target: { value: '{"slides":[{"type":"quiz"}]}' } });
    fireEvent.click(dialogButton(t.import.check));
    const results = await screen.findByTestId("check-results");
    expect(results.textContent).toContain(t.errors.deck_too_short);
    expect(results.textContent).toContain(`1-slayd · Test`);
    expect(results.textContent).toContain(`Savollar: ${t.errors.too_few}`);
    expect(api.importPreview).toHaveBeenCalledWith({ slides: [{ type: "quiz" }] });
    expect(dialogButton(t.import.apply).disabled).toBe(true);

    const slides = [newSlide("title", []), newSlide("goodbye", [])];
    api.importPreview.mockResolvedValueOnce({
      valid: true,
      title: "Boshqa",
      subject: "geo",
      slides,
      slide_count: 2,
      errors: {},
    });
    fireEvent.click(dialogButton(t.import.check));
    await waitFor(() => expect(dialogButton(t.import.apply).disabled).toBe(false));
    fireEvent.click(dialogButton(t.import.apply));
    expect(await slideButtons()).toHaveLength(2);
    // Nom mavzuniki bo'lib qoladi.
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(DECK.title);
  });

  it("namuna yuklash slaydlarni almashtiradi (saqlanmaguncha)", async () => {
    api.sample.mockResolvedValue({
      format: "darslik365.presentation",
      version: 1,
      title: "Namuna",
      subject: "math",
      slides: MOCK_DECK_SLIDES.slice(0, 13),
    });
    setup();
    await slideButtons();
    fireEvent.click(button(t.actions.sample));
    fireEvent.click(button(t.sample.load));
    await waitFor(() => expect(api.sample).toHaveBeenCalledWith("math"));
    expect(await slideButtons()).toHaveLength(13);
    expect(screen.getByTestId("save-bar")).toBeTruthy();
  });

  it("nashr: o'zgarish bor — o'chiq; saqlangan qoralama nashr qilinadi; editor nashrdan ola olmaydi", async () => {
    identity.role = "editor";
    api.publish.mockResolvedValue(
      mockAdminDeck({ status: "published", published_at: DECK.updated_at }),
    );
    setup();
    fireEvent.click((await slideButtons())[1]!);
    fireEvent.change(field("heading"), { target: { value: "Boshqa" } });
    expect((button(t.actions.publish) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(t.actions.saveFirst)).toBeTruthy();

    fireEvent.click(button(uz.admin.edit.reset));
    fireEvent.click(button(t.actions.publish));
    await waitFor(() => expect(api.publish).toHaveBeenCalledWith(DECK.id));
    expect((await screen.findByTestId("deck-status")).textContent).toBe(t.status.published);
    expect((button(t.actions.unpublish) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: t.actions.delete })).toBeNull();
  });

  it("nashr rad etilsa — to'plam xatolari ko'rsatiladi", async () => {
    api.publish.mockRejectedValue(
      new ApiError("x", 400, {
        code: "validation_error",
        details: { slides: ["quiz_required"], "slides.0.type": ["first_slide_must_be_title"] },
      }),
    );
    setup();
    await slideButtons();
    fireEvent.click(button(t.actions.publish));
    const results = await screen.findByTestId("check-results");
    expect(results.textContent).toContain(t.errors.quiz_required);
    expect(results.textContent).toContain(t.errors.first_slide_must_be_title);
  });

  it("tekshirish joriy qoralamani eksport formatida yuboradi", async () => {
    api.importPreview.mockResolvedValue({
      valid: true,
      title: DECK.title,
      subject: "math",
      slides: DECK.slides,
      slide_count: DECK.slides.length,
      errors: {},
    });
    setup();
    await slideButtons();
    fireEvent.click(button(t.actions.validate));
    expect(await screen.findByText(t.check.ok)).toBeTruthy();
    expect(api.importPreview.mock.calls[0]![0]).toMatchObject({
      format: "darslik365.presentation",
      version: 1,
      slides: DECK.slides,
    });
  });

  it("eksport saqlanmagan qoralamani JSON fayl qilib beradi", async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return "blob:deck";
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    setup();
    fireEvent.click((await slideButtons())[1]!);
    fireEvent.change(field("heading"), { target: { value: "Eksport" } });
    fireEvent.click(button(t.actions.export));
    expect(click).toHaveBeenCalled();
    const json = JSON.parse(await readBlob(blobs[0]!));
    expect(json).toMatchObject({ format: "darslik365.presentation", title: DECK.title });
    expect(json.slides[1].heading).toBe("Eksport");
    click.mockRestore();
  });

  it("admin o'chiradi va ro'yxatga qaytadi", async () => {
    api.remove.mockResolvedValue(undefined);
    setup();
    await slideButtons();
    fireEvent.click(button(t.actions.delete));
    fireEvent.click(dialogButton(t.actions.delete));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith(DECK.id));
    expect(router.push).toHaveBeenCalledWith("/admin/taqdimotlar");
  });
});
