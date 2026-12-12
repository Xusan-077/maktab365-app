"use client";

import { useState } from "react";
import dynamic from "next/dynamic";

/**
 * O'qish sahifasining so'ralgandagina kerak bo'ladigan qismlari: birinchi betni kutdirmasligi uchun
 * alohida chunk'larda.
 */
export const AnnotationDialog = dynamic(
  () => import("./AnnotationDialog").then((module) => module.AnnotationDialog),
  { ssr: false },
);
export const DrawToolbar = dynamic(
  () => import("./draw/DrawToolbar").then((module) => module.DrawToolbar),
  { ssr: false },
);
export const OfflineButton = dynamic(
  () => import("./OfflineButton").then((module) => module.OfflineButton),
  { ssr: false },
);
export const PdfFindDialog = dynamic(
  () => import("./PdfFindDialog").then((module) => module.PdfFindDialog),
  { ssr: false },
);
export const PdfSlidesViewer = dynamic(
  () => import("./PdfSlidesViewer").then((module) => module.PdfSlidesViewer),
  { ssr: false },
);
export const PdfTocDrawer = dynamic(
  () => import("./PdfTocDrawer").then((module) => module.PdfTocDrawer),
  { ssr: false },
);
export const ReaderShortcutsDialog = dynamic(
  () => import("./ReaderShortcutsDialog").then((module) => module.ReaderShortcutsDialog),
  { ssr: false },
);
export const ThumbnailStrip = dynamic(
  () => import("./reader/ThumbnailStrip").then((module) => module.ThumbnailStrip),
  { ssr: false },
);
export const TopicPanel = dynamic(
  () => import("@/components/topic/TopicPanel").then((module) => module.TopicPanel),
  { ssr: false },
);

/** Panel birinchi ochilgandagina yuklanadi, keyin yopilsa ham DOM'da qoladi (holati saqlanadi). */
export function useOpenedOnce(open: boolean): boolean {
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return opened || open;
}
