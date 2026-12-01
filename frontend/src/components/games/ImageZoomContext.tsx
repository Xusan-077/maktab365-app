"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

interface ImageZoom {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const ImageZoomContext = createContext<ImageZoom>({ open: false, setOpen: () => {} });

/**
 * O'yin sahnasi savol rasmi kattalashtirilganini biladi: klaviatura javoblari (1–4) o'chadi,
 * Arqonda umumiy taymer to'xtaydi (`onChange`). `GameShell` butun sahnani shu bilan o'raydi.
 */
export function ImageZoomProvider({
  onChange,
  children,
}: {
  onChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  const [open, setOpenState] = useState(false);
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  });
  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    change.current?.(next);
  }, []);
  const value = useMemo(() => ({ open, setOpen }), [open, setOpen]);
  return <ImageZoomContext.Provider value={value}>{children}</ImageZoomContext.Provider>;
}

/** Savol rasmi hozir katta oynada ochiqmi. */
export const useImageZoomOpen = () => useContext(ImageZoomContext).open;

/** `QuestionImage` ochilish/yopilishini xabar qiladi. */
export const useSetImageZoom = () => useContext(ImageZoomContext).setOpen;
