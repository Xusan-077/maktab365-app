"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { uploadPdf, xhrSender } from "@/lib/admin/pdf-upload";
import {
  getTeacherPresentationsApi,
  teacherPresentationProxyUrl,
} from "@/lib/teacher-presentations/api";
import { teacherPresentationKeys } from "@/lib/teacher-presentations/queries";
import type { TeacherPresentation } from "@/lib/teacher-presentations/types";

interface UploadInput {
  title: string;
  file: File;
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/**
 * Yangi taqdimot: avval yozuv, so'ng PDF yuklanadi (R2/S3 da bo'laklab to'g'ridan-to'g'ri, lokal
 * dev'da backend orqali). Yuklash yiqilsa yoki bekor qilinsa, fayli yo'q yozuv qoldirilmaydi.
 */
export function useUploadTeacherPresentation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ title, file, onProgress, signal }: UploadInput) => {
      const api = getTeacherPresentationsApi();
      const created = await api.create(title);
      try {
        return await uploadPdf<TeacherPresentation>({
          api: {
            initPdfUpload: (id, info) => api.initUpload(id, info),
            completePdfUpload: (id, parts) => api.completeUpload(id, parts),
            abortPdfUpload: (id) => api.abortUpload(id),
          },
          send: xhrSender,
          bookId: created.id,
          file,
          proxyUrl: teacherPresentationProxyUrl(created.id),
          signal,
          onProgress,
        });
      } catch (error) {
        await api.remove(created.id).catch(() => undefined);
        throw error;
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: teacherPresentationKeys.list() }),
  });
}

export function useRenameTeacherPresentation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      getTeacherPresentationsApi().rename(id, title),
    onSuccess: (item) => {
      client.setQueryData(teacherPresentationKeys.detail(item.id), item);
      return client.invalidateQueries({ queryKey: teacherPresentationKeys.list() });
    },
  });
}

/** O'chirish: karta darrov yo'qoladi, xatoda qaytadi. */
export function useDeleteTeacherPresentation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => getTeacherPresentationsApi().remove(id),
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: teacherPresentationKeys.list() });
      const previous = client.getQueryData<TeacherPresentation[]>(teacherPresentationKeys.list());
      client.setQueryData<TeacherPresentation[]>(teacherPresentationKeys.list(), (items) =>
        items?.filter((item) => item.id !== id),
      );
      return { previous };
    },
    onError: (_error, _id, context) =>
      client.setQueryData(teacherPresentationKeys.list(), context?.previous),
    onSettled: (_data, _error, id) => {
      client.removeQueries({ queryKey: teacherPresentationKeys.detail(id) });
      return client.invalidateQueries({ queryKey: teacherPresentationKeys.list() });
    },
  });
}
