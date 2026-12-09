"use client";

import { useCallback, useRef, useState } from "react";
import type { SlideLayouts } from "@/lib/presentations/slide-renderer/layout";

const COALESCE_MS = 700;
const LIMIT = 100;

interface History {
  past: SlideLayouts[];
  present: SlideLayouts;
  future: SlideLayouts[];
}

/**
 * Maket qoralamasi + qaytarish/qaytadan. Bir xil `key` bilan ketma-ket o'zgarishlar (sudrash,
 * strelka, slayder) bitta qadamga birlashadi — Ctrl+Z butun harakatni qaytaradi.
 */
export function useLayoutHistory(initial: SlideLayouts) {
  const [state, setState] = useState<History>({ past: [], present: initial, future: [] });
  const last = useRef<{ key: string; at: number } | null>(null);

  const set = useCallback((update: (prev: SlideLayouts) => SlideLayouts, key?: string) => {
    // Birlashish qarori updater'dan tashqarida (StrictMode updater'ni ikki marta chaqiradi).
    const now = Date.now();
    const merge = !!key && last.current?.key === key && now - last.current.at < COALESCE_MS;
    last.current = key ? { key, at: now } : null;
    setState((current) => {
      const next = update(current.present);
      if (next === current.present) return current;
      return {
        past: merge ? current.past : [...current.past, current.present].slice(-LIMIT),
        present: next,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    last.current = null;
    setState((current) => {
      const previous = current.past.at(-1);
      if (!previous) return current;
      return {
        past: current.past.slice(0, -1),
        present: previous,
        future: [current.present, ...current.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    last.current = null;
    setState((current) => {
      const [next, ...rest] = current.future;
      if (!next) return current;
      return { past: [...current.past, current.present], present: next, future: rest };
    });
  }, []);

  /** Tarixsiz almashtirish (saqlangandan keyin). */
  const replace = useCallback((next: SlideLayouts) => {
    last.current = null;
    setState({ past: [], present: next, future: [] });
  }, []);

  return {
    draft: state.present,
    set,
    undo,
    redo,
    replace,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
