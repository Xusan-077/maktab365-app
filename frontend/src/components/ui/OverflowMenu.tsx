"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { Loader2, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export interface OverflowMenuItem {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect?: () => void;
  /** Berilsa band — havola (fayl yuklab olish). */
  href?: string;
  /** Qaytarib bo'lmaydigan amal: qizil, ajratuvchi chiziq ostida. */
  danger?: boolean;
  /** Yoqib-o'chiriladigan rejim (`menuitemcheckbox`); berilmasa oddiy harakat. */
  pressed?: boolean;
  testId?: string;
}

export interface OverflowMenuProps {
  items: readonly OverflowMenuItem[];
  /** "⋯" tugmasi yorlig'i (ekran o'qigichlar uchun). */
  label: string;
  /** Afzal tomon: tugma ustida (`top`) yoki ostida (`bottom`); sig'masa teskarisiga ochiladi. */
  placement?: "top" | "bottom";
  /** Tugma ko'rinishi: `icon` — 44×44, `action` — pastki panel tugmasi (ikonka + matn). */
  trigger?: "icon" | "action";
  /** Menyudan boshlangan amal bajarilmoqda: tugmada spinner. */
  busy?: boolean;
  testId?: string;
  className?: string;
}

/** Yopishgan sarlavha va mobil pastki navigatsiya egallaydigan joy (px). */
const TOP_INSET = 56;
const BOTTOM_INSET = 72;

function menuSide(preferred: "top" | "bottom", menu: HTMLElement, button: HTMLElement) {
  const { top, bottom } = button.getBoundingClientRect();
  const room = { top: top - TOP_INSET, bottom: window.innerHeight - BOTTOM_INSET - bottom };
  const other = preferred === "top" ? "bottom" : "top";
  const fits = room[preferred] >= menu.offsetHeight + 8;
  return fits || room[preferred] >= room[other] ? preferred : other;
}

/**
 * "⋯" menyusi: joy yetmagan yoki ikkinchi darajali harakatlar. Tashqariga bosish va Esc yopadi,
 * tanlangach ham yopiladi; menyu ochilganda birinchi element fokus oladi, ↑/↓/Home/End bilan
 * yuriladi, yopilgach fokus tugmaga qaytadi (ochilgan dialog ham shu tugmaga qaytaradi).
 */
export function OverflowMenu({
  items,
  label,
  placement = "bottom",
  trigger = "icon",
  busy = false,
  testId,
  className,
}: OverflowMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();

  function close() {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  }

  function onMenuKey(event: ReactKeyboardEvent) {
    if (event.key === "Tab") return close();
    const entries = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const index = entries.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: index + 1,
      ArrowUp: index - 1,
      Home: 0,
      End: entries.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    entries[(next + entries.length) % entries.length]?.focus();
  }

  useEffect(() => {
    if (!open) return;
    if (menu.current && button.current) {
      menu.current.dataset.side = menuSide(placement, menu.current, button.current);
    }
    menu.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus({ preventScroll: true });
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, placement]);

  if (items.length === 0) return null;

  return (
    <div ref={root} className={cn("relative", className)}>
      <button
        ref={button}
        type="button"
        disabled={busy}
        aria-busy={busy || undefined}
        aria-label={trigger === "icon" ? label : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-testid={testId}
        onClick={() => setOpen((value) => !value)}
        className={cn(
          "text-foreground hover:bg-subtle transition-colors",
          trigger === "icon"
            ? "inline-flex size-11 items-center justify-center rounded-xl"
            : "flex h-[3.25rem] w-full flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold",
          open && "bg-subtle",
        )}
      >
        {busy ? (
          <Loader2 className="size-5 animate-spin" aria-hidden />
        ) : (
          <MoreHorizontal className="size-5" aria-hidden />
        )}
        {trigger === "action" && label}
      </button>
      {open && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          onKeyDown={onMenuKey}
          data-side={placement}
          className="border-border bg-surface absolute right-0 z-50 w-60 rounded-xl border p-1 shadow-lg data-[side=bottom]:top-full data-[side=bottom]:mt-2 data-[side=top]:bottom-full data-[side=top]:mb-2"
        >
          {items.map((item) => {
            const content = (
              <>
                <span
                  className={cn(
                    "grid size-5 shrink-0 place-items-center",
                    item.danger ? "text-danger" : "text-muted",
                  )}
                >
                  {item.icon}
                </span>
                {item.label}
              </>
            );
            const itemClass = cn(
              "hover:bg-subtle flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium",
              item.pressed && "text-brand-text",
              item.danger && "text-danger hover:bg-danger-soft",
            );
            return (
              <div key={item.id} className={cn(item.danger && "border-border mt-1 border-t pt-1")}>
                {item.href ? (
                  <a
                    href={item.href}
                    download
                    role="menuitem"
                    data-testid={item.testId}
                    onClick={close}
                    className={itemClass}
                  >
                    {content}
                  </a>
                ) : (
                  <button
                    type="button"
                    role={item.pressed === undefined ? "menuitem" : "menuitemcheckbox"}
                    aria-checked={item.pressed}
                    data-testid={item.testId}
                    onClick={() => {
                      close();
                      item.onSelect?.();
                    }}
                    className={itemClass}
                  >
                    {content}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
