"use client";

import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Controller, useForm, useWatch, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { useToast } from "@/hooks/useToast";
import { getAdminApi } from "@/lib/admin/api";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import { wordSchema, type WordFormValues } from "@/lib/validation/vocabulary";
import { getVocabularyAdminApi, type AdminWord } from "@/lib/word-game/admin-api";
import { WORD_LANGUAGES, WORD_LEVELS, type WordLanguage } from "@/lib/word-game/logic";
import { useAdminErrorText, useAdminFieldErrorText } from "../useAdminErrorText";

export interface WordDialogProps {
  /** `null` — yangi so'z. */
  word: AdminWord | null;
  defaultLanguage: WordLanguage;
  onClose: () => void;
}

/** So'z qo'shish / tahrirlash. Ota komponent uni faqat ochiq paytda chizadi (forma yangilanadi). */
export function WordDialog({ word, defaultLanguage, onClose }: WordDialogProps) {
  const t = useTranslations("admin.vocabulary");
  const tw = useTranslations("wordGame");
  const tc = useTranslations("admin.common");
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const errorText = useAdminErrorText();
  const fieldError = useAdminFieldErrorText();
  const [preview, setPreview] = useState(word?.image_url ?? null);

  const { register, handleSubmit, control, setValue, formState } = useForm<WordFormValues>({
    resolver: yupResolver(wordSchema) as unknown as Resolver<WordFormValues>,
    defaultValues: {
      language: word?.language ?? defaultLanguage,
      word: word?.word ?? "",
      translation: word?.translation ?? "",
      level: word?.level ?? "A1",
      part_of_speech: word?.part_of_speech ?? "",
      hint: word?.hint ?? "",
      image: word?.image ?? "",
      is_active: word?.is_active ?? true,
    },
  });
  const image = useWatch({ control, name: "image" });

  const save = useMutation({
    mutationFn: (values: WordFormValues) =>
      word
        ? getVocabularyAdminApi().update(word.id, values)
        : getVocabularyAdminApi().create(values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_ROOT_KEY });
      toast({ variant: "success", title: t(word ? "toast.updated" : "toast.created") });
      onClose();
    },
  });
  const upload = useMutation({
    mutationFn: (file: File) => getAdminApi().upload(file, "image"),
    onSuccess: (result) => {
      setValue("image", result.path, { shouldDirty: true });
      setPreview(result.url);
    },
  });

  const error = (field: "word" | "translation" | "part_of_speech" | "hint") =>
    formState.errors[field]
      ? t(`errors.${formState.errors[field].message as "required" | "tooLong"}`)
      : fieldError(save.error, field);

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={t(word ? "editTitle" : "newTitle")}
    >
      <form
        onSubmit={handleSubmit((values) => save.mutate(values))}
        noValidate
        className="flex flex-col gap-3"
      >
        <div className="grid grid-cols-2 gap-3">
          <Controller
            control={control}
            name="language"
            render={({ field }) => (
              <Select
                label={t("fields.language")}
                value={field.value}
                onChange={field.onChange}
                searchable={false}
                options={WORD_LANGUAGES.map((value) => ({
                  value,
                  label: tw(`languages.${value}`),
                }))}
              />
            )}
          />
          <Controller
            control={control}
            name="level"
            render={({ field }) => (
              <Select
                label={t("fields.level")}
                value={field.value}
                onChange={field.onChange}
                searchable={false}
                options={WORD_LEVELS.map((value) => ({ value, label: value }))}
              />
            )}
          />
        </div>
        <Input label={t("fields.word")} error={error("word")} {...register("word")} />
        <Input
          label={t("fields.translation")}
          error={error("translation")}
          {...register("translation")}
        />
        <Input
          label={t("fields.partOfSpeech")}
          error={error("part_of_speech")}
          {...register("part_of_speech")}
        />
        <Input label={t("fields.hint")} error={error("hint")} {...register("hint")} />

        <div className="flex flex-wrap items-center gap-3">
          {image && preview && (
            // Admin yuklagan rasm (R2/dev media) — o'lchami noma'lum.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="border-border h-16 rounded-lg border" />
          )}
          <label className="border-border bg-surface hover:bg-subtle focus-within:ring-ring inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-medium focus-within:ring-2 sm:h-10">
            <ImagePlus className="size-4" aria-hidden />
            {upload.isPending ? t("uploading") : t("fields.image")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) upload.mutate(file);
                event.target.value = "";
              }}
            />
          </label>
          {image && (
            <Button variant="ghost" size="sm" onClick={() => setValue("image", "")}>
              <Trash2 className="size-4" aria-hidden />
              {t("removeImage")}
            </Button>
          )}
        </div>

        <Controller
          control={control}
          name="is_active"
          render={({ field }) => (
            <Switch
              label={t("fields.active")}
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />

        {(save.error || upload.error) && (
          <p role="alert" className="text-danger text-sm">
            {fieldError(save.error, "word") ?? errorText(save.error ?? upload.error)}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={save.isPending} disabled={upload.isPending}>
            {t("save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
