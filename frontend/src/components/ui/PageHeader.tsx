import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";

export interface PageBack {
  href: string;
  /** Aniq manzil: «Darsliklarga qaytish», umumiy «Orqaga» emas (manzil noma'lum bo'lsagina). */
  label: string;
}

/** Ichki sahifadan ota sahifaga havola — sarlavha ustida, hamma joyda bir xil. */
export function BackLink({ href, label }: PageBack) {
  return (
    <Link
      href={href}
      className="text-link inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium underline-offset-4 hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {label}
    </Link>
  );
}

export interface PageHeaderProps {
  title: ReactNode;
  /** Bir-ikki gaplik izoh. */
  description?: ReactNode;
  /** Sahifaning yagona asosiy harakati (tugma yoki havola). */
  action?: ReactNode;
  /** Ichki sahifalar: ota sahifaga qaytish havolasi (sarlavha ustida). */
  back?: PageBack;
  className?: string;
}

/** Barcha sahifalar uchun yagona sarlavha: `h1`, qisqa izoh va ixtiyoriy asosiy harakat. */
export function PageHeader({ title, description, action, back, className }: PageHeaderProps) {
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-3", className)}>
      <div className="flex min-w-0 flex-1 basis-96 flex-col gap-1">
        {back && <BackLink {...back} />}
        <h1 className="text-3xl font-medium tracking-tight text-balance sm:text-4xl">{title}</h1>
        {description && (
          <p className="text-muted text-sm text-pretty sm:text-base">{description}</p>
        )}
      </div>
      {action && <div className="max-w-full">{action}</div>}
    </header>
  );
}
