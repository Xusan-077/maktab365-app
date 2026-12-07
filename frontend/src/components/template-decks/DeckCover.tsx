import { FileText } from "lucide-react";
import type { DeckCard } from "@/lib/template-decks/types";

/** Karta muqovasi: PDF (yoki PPTX shablondan tayyorlangan PDF) 1-sahifasi; bo'lmasa belgi. */
export function DeckCover({ deck }: { deck: DeckCard }) {
  return (
    <div className="bg-subtle text-muted flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl">
      {deck.cover_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- R2'dagi ommaviy muqova, o'lchami noma'lum
        <img src={deck.cover_url} alt="" className="size-full object-cover" />
      ) : (
        <FileText className="size-10" aria-hidden="true" />
      )}
    </div>
  );
}
