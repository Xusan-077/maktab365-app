"use client";

import { useKind } from "../parts";

/** Matn hududi eni (px, 1920 sahnada): ustunlar sonini tanlash uchun. */
export function useAreaWidth(): number {
  const { safeArea } = useKind();
  return 1920 * (1 - (safeArea.left + safeArea.right) / 100);
}

/** `SlideHeading` ostidagi bo'sh joy bo'yi (px): sarlavha 17% + chiziq va oraliqlar (68px). */
export function useBodyHeight(): number {
  const { safeArea } = useKind();
  return 1080 * (1 - (safeArea.top + safeArea.bottom) / 100) * 0.83 - 68;
}
