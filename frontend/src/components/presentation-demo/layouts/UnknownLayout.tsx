import { TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils/cn";
import { SlideFrame } from "../parts";

/** Noma'lum layout, maydonlari xato slayd yoki noma'lum vidjet: xato o'rniga ogohlantirish. */
export function SlideWarning({
  title,
  hint,
  inline = false,
}: {
  title: string;
  hint?: string;
  inline?: boolean;
}) {
  const body = (
    <div
      role="alert"
      data-testid="slide-warning"
      className={cn(
        "flex items-start gap-[32px] rounded-(--pd-radius-card) border-[3px] border-dashed border-(--pd-highlight) bg-(--pd-surface) p-[56px]",
        !inline && "max-w-[1400px]",
      )}
    >
      <TriangleAlert className="size-[72px] shrink-0 text-(--pd-highlight)" aria-hidden />
      <div className="flex flex-col gap-[16px]">
        <p className="text-[44px] leading-[1.3] font-bold">{title}</p>
        {hint ? <p className="text-[32px] leading-[1.4] text-(--pd-muted)">{hint}</p> : null}
      </div>
    </div>
  );
  if (inline) return body;
  return <SlideFrame className="items-center justify-center">{body}</SlideFrame>;
}

export function UnknownLayout({ layout }: { layout: string }) {
  const t = useTranslations("presentationDemo");
  return <SlideWarning title={t("unknownLayout", { layout })} hint={t("unknownHint")} />;
}

export function InvalidLayout({ layout, problems }: { layout: string; problems: string[] }) {
  const t = useTranslations("presentationDemo");
  return (
    <SlideWarning
      title={t("invalidSlide", { layout, fields: problems.join(", ") })}
      hint={t("unknownHint")}
    />
  );
}
