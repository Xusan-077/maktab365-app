import { FileText } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DeckCard } from "@/lib/template-decks/types";
import { getTemplate, templateForSubject } from "@/presentation-templates/registry";
import { DeckThumbnail } from "./DeckThumbnail";

/**
 * Karta muqovasi. JSON: shablon temasi bilan chizilgan sarlavha slaydi; PDF va PPTX shablonli: 1-sahifa muqovasi
 * (bo'lmasa belgi). Shablon topilmasa (o'chirilgan) — oddiy belgi.
 */
export function DeckCover({ deck }: { deck: DeckCard }) {
  const t = useTranslations("templateDecks");
  // PPTX shablonli taqdimotda muqova — tayyor PDF'ning 1-sahifasi (`cover_url`).
  const template =
    deck.source === "json" && !deck.pptx_template
      ? (getTemplate(deck.template_id) ?? templateForSubject(deck.subject))
      : undefined;

  if (template) {
    return (
      <DeckThumbnail
        template={template}
        slide={{
          type: "title",
          title: deck.topic,
          subtitle: t("card.grade", { grade: deck.grade }),
        }}
      />
    );
  }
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
