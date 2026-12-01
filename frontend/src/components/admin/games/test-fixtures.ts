import type { AdminGameTopic } from "@/lib/admin/types";

export const gameTopic = (over: Partial<AdminGameTopic> = {}): AdminGameTopic => ({
  id: "t1",
  kind: "free",
  title: "Poytaxtlar",
  grade: 5,
  subject: null,
  textbook: null,
  chapter_id: null,
  chapter_position: null,
  page: null,
  is_active: true,
  question_count: 3,
  active_question_count: 3,
  playable: false,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  ...over,
});

/** jsdom'da `<dialog>` usullari va `matchMedia` (Select) yo'q. */
export function stubDialog() {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
}
