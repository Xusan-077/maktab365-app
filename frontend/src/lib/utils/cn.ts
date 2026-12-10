import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * `globals.css` dagi o'z nomli tokenlar. Ro'yxatda bo'lmasa tailwind-merge `text-body` ni rang deb
 * o'ylaydi va yonidagi `text-muted` bilan birini o'chiradi.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["caption", "body", "lead", "heading", "hero"],
      radius: ["panel", "hero"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
