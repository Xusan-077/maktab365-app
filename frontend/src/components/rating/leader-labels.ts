/** Ro'yxatdagi o'z qatori (uchtalikda ham) — «Ro'yxatda ko'rsatish» shu yerga o'tadi. */
export const MY_ROW = "rating-my-row";

/** «Ali V.» → «AV»; ism yo'q bo'lsa bo'sh. */
export function initials(title: string): string {
  return title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");
}

/** Sinf belgisi: «boshqa» harf ko'rsatilmaydi. */
export const classLetter = (letter: string) => (letter === "other" ? "" : letter);
