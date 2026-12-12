import { BookOpen, Map } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { bookMapPath, pdfBookPath, type BookRef } from "@/lib/utils/routes";

/** «Xarita / Kitob» almashtirgichi (ikkala sahifada bir xil). */
export function ViewSwitch({ book, active }: { book: BookRef; active: "map" | "book" }) {
  const t = useTranslations("bookMap.switch");
  const tabs = [
    { id: "map", href: bookMapPath(book), Icon: Map },
    { id: "book", href: pdfBookPath(book), Icon: BookOpen },
  ] as const;
  return (
    <nav aria-label={t("label")} className="bg-subtle inline-flex gap-1 rounded-2xl p-1">
      {tabs.map(({ id, href, Icon }) => (
        <Link
          key={id}
          href={href}
          aria-current={id === active ? "page" : undefined}
          className={cn(
            "inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors",
            id === active
              ? "bg-surface text-foreground shadow-sm"
              : "text-muted hover:text-foreground",
          )}
        >
          <Icon className="size-4" aria-hidden />
          {t(id)}
        </Link>
      ))}
    </nav>
  );
}
