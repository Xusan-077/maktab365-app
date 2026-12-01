import { cn } from "@/lib/utils/cn";
import { GRADES } from "@/types/catalog";

const CHIP =
  "min-h-10 min-w-10 shrink-0 rounded-full border px-3 text-sm font-semibold tabular-nums transition-colors";
const ON = "border-primary-600 bg-primary-600 text-white";
const OFF = "border-border bg-surface hover:bg-subtle";

/**
 * Bitta sinf tanlash (1..11). `allLabel` berilsa — boshida «Barchasi» (`null`).
 * Mobilda gorizontal suriladi, desktopda o'raladi.
 */
export function GradeChips({
  value,
  onChange,
  label,
  allLabel,
  invalid = false,
}: {
  value: number | null;
  onChange: (grade: number | null) => void;
  label: string;
  allLabel?: string;
  invalid?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="-mx-1 [scrollbar-width:none] overflow-x-auto px-1 py-0.5 max-sm:[mask-image:linear-gradient(to_right,black_88%,transparent)] [&::-webkit-scrollbar]:hidden"
    >
      <div className="flex gap-1.5 sm:flex-wrap">
        {allLabel && (
          <button
            type="button"
            aria-pressed={value === null}
            onClick={() => onChange(null)}
            className={cn(CHIP, "px-4", value === null ? ON : OFF)}
          >
            {allLabel}
          </button>
        )}
        {GRADES.map((grade) => (
          <button
            key={grade}
            type="button"
            aria-pressed={value === grade}
            onClick={() => onChange(grade)}
            className={cn(
              CHIP,
              value === grade ? ON : OFF,
              invalid && value === null && "border-danger",
            )}
          >
            {grade}
          </button>
        ))}
      </div>
    </div>
  );
}
