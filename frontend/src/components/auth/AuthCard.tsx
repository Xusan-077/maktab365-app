import type { ReactNode } from "react";

/** `(auth)` sahifalari uchun umumiy ramka: sarlavha, izoh va forma. */
export function AuthCard({
  title,
  text,
  children,
}: {
  title: ReactNode;
  text?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[440px] px-4 py-10 sm:px-6 sm:py-14">
      <div className="border-border bg-surface flex flex-col gap-6 rounded-2xl border p-6 shadow-[0_24px_64px_-24px_rgb(0_0_0/0.18)] sm:p-8 dark:shadow-none">
        <header className="flex flex-col gap-2">
          <h1 className="text-3xl font-medium tracking-tight text-balance sm:text-4xl">{title}</h1>
          {text && <p className="text-muted text-sm">{text}</p>}
        </header>
        {children}
      </div>
    </div>
  );
}
