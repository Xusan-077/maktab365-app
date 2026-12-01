// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import uz from "@/lib/i18n/messages/uz.json";
import type { GameQuestion } from "@/lib/games/api";

const api = vi.hoisted(() => ({ check: vi.fn() }));
vi.mock("@/lib/games/api", () => ({ getGamesApi: () => api }));

import { ImageZoomProvider } from "./ImageZoomContext";
import { QuestionImage } from "./QuestionImage";
import { useQuestionRound } from "./useQuestionRound";

const t = uz.games.play.image;
const QUESTION = {
  id: "q1",
  text: { uz: "Bu qaysi davlat?" },
  answer_token: "tok",
  image: "https://cdn.test/map.png",
  options: ["a", "b", "c", "d"].map((id) => ({ id, text: { uz: id } })),
} as unknown as GameQuestion;

function Round() {
  useQuestionRound({ question: QUESTION, onResolved: () => {} });
  return null;
}

function setup(onChange?: (open: boolean) => void) {
  render(
    <NextIntlClientProvider locale="uz" messages={uz}>
      <ImageZoomProvider onChange={onChange}>
        <QuestionImage src={QUESTION.image!} />
        <Round />
      </ImageZoomProvider>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  api.check.mockReset();
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
afterEach(cleanup);

describe("QuestionImage", () => {
  it("bosilsa rasm katta oynada ochiladi, Esc yopadi va fokus qaytadi", () => {
    const onChange = vi.fn();
    setup(onChange);
    const trigger = screen.getByRole("button", { name: t.open });
    fireEvent.click(trigger);
    const dialog = screen.getByTestId("question-image-dialog");
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.querySelector("img")?.getAttribute("src")).toBe(QUESTION.image);
    expect(onChange).toHaveBeenLastCalledWith(true);

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(dialog.hasAttribute("open")).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it("yopish tugmasi bilan yopiladi", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: t.open }));
    fireEvent.click(screen.getByRole("button", { name: t.close }));
    expect(screen.getByTestId("question-image-dialog").hasAttribute("open")).toBe(false);
  });

  it("rasm ochiq paytda 1–4 tugmalari javob bermaydi", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: t.open }));
    fireEvent.keyDown(window, { key: "1" });
    expect(api.check).not.toHaveBeenCalled();
  });
});
