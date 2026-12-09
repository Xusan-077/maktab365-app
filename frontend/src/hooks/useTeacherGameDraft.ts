"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { useAuth } from "@/hooks/useAuth";
import {
  clearDraft,
  draftKey,
  isMeaningfulDraft,
  loadDraft,
  saveDraft,
} from "@/lib/teacher-games/draft";
import type { TeacherGameFormValues } from "@/lib/validation/teacher-game";

const SAVE_DELAY_MS = 500;

/**
 * Forma qoralamasi: o'zgarishlar 500 ms dan keyin (va sahifa yopilayotganda darhol) `localStorage`
 * ga yoziladi; forma ochilganda saqlangan qoralama bo'lsa tiklanadi. `restored` — tiklangani haqida
 * belgi uchun; `discard` — qoralamani tashlab boshlang'ich holatga qaytish; `clear` — saqlangach.
 */
export function useTeacherGameDraft(
  form: UseFormReturn<TeacherGameFormValues>,
  initial: TeacherGameFormValues,
  gameId?: string,
) {
  const { sessionUser } = useAuth();
  const userId = sessionUser?.id;
  const key = userId ? draftKey(userId, gameId) : null;
  const [restored, setRestored] = useState(false);
  const restoredFor = useRef<string | null>(null);
  const disabled = useRef(false);
  const { watch, reset, getValues } = form;

  // Sessiya yuklangach bir marta tiklash.
  useEffect(() => {
    if (!key || restoredFor.current === key) return;
    restoredFor.current = key;
    const draft = loadDraft(key);
    if (draft && isMeaningfulDraft(draft, initial)) {
      reset(draft);
      queueMicrotask(() => setRestored(true));
    }
  }, [key, initial, reset]);

  useEffect(() => {
    if (!key) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const write = () => {
      if (disabled.current) return;
      const values = getValues();
      if (isMeaningfulDraft(values, initial)) saveDraft(key, values);
      else clearDraft(key);
    };
    const subscription = watch(() => {
      clearTimeout(timer);
      timer = setTimeout(write, SAVE_DELAY_MS);
    });
    // Tab yopilganda/yashirilganda kutilayotgan yozuv yo'qolmasin.
    const flush = () => {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") write();
    };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", write);
    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", write);
    };
  }, [key, initial, watch, getValues]);

  const clear = useCallback(() => {
    disabled.current = true;
    if (key) clearDraft(key);
  }, [key]);

  const discard = useCallback(() => {
    if (key) clearDraft(key);
    reset(initial);
    setRestored(false);
  }, [key, initial, reset]);

  return { restored, clear, discard };
}
