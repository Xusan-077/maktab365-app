import { cn } from "@/lib/utils/cn";
import { initials } from "./leader-labels";

/** Ism bosh harflari doirada (rasm yo'q — bolalar surati chiqmaydi). */
export function LeaderAvatar({ title, className }: { title: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "bg-primary-soft text-link flex flex-none items-center justify-center rounded-full font-bold",
        className,
      )}
    >
      {initials(title) || "?"}
    </span>
  );
}
