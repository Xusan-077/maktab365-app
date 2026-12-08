"use client";

import { yupResolver } from "@hookform/resolvers/yup";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useForm, useWatch, type FieldError, type Resolver } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/hooks/useToast";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckKeys } from "@/lib/template-decks/queries";
import type { PptxTemplate, TemplateDesign } from "@/lib/template-decks/types";
import {
  designFormValues,
  designPatch,
  templateDesignSchema,
  type TemplateDesignValues,
} from "@/lib/validation/template-design";
import { useAdminErrorText } from "../useAdminErrorText";
import { TemplateDesignFields } from "./TemplateDesignFields";

/**
 * Yangi tizim shabloni sozlamasi: titul va oddiy slayd uchun xavfsiz hudud, matn ohangi va
 * ranglar (sarlavha, matn, karta foni/matni, chegara), shriftlar va karta chegarasi, ajratilgan
 * rang (avtomatik — shablon yoki fon rasmidan), Canva faylida fon slaydlari. Bo'sh qoldirilgan
 * shrift va rang shablondan olinadi. Saqlansa shu shablondagi taqdimotlar qayta tayyorlanadi.
 */
export function PptxTemplateDesignDialog({
  template,
  design,
  open,
  onOpenChange,
}: {
  template: PptxTemplate;
  design: TemplateDesign;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("templateDecks.admin.templates.design");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TemplateDesignValues>({
    resolver: yupResolver(templateDesignSchema) as unknown as Resolver<TemplateDesignValues>,
    defaultValues: designFormValues(design),
  });
  const watched = useWatch({ control });

  const save = useMutation({
    mutationFn: (values: TemplateDesignValues) =>
      getTemplateDecksAdminApi().updateTemplateDesign(template.id, designPatch(values, design)),
    onSuccess: async (next) => {
      toast({
        variant: "success",
        title: t("saved"),
        description: template.deck_count > 0 ? t("rerender", { count: template.deck_count }) : "",
      });
      await queryClient.invalidateQueries({ queryKey: deckKeys.pptxTemplates });
      if (next.design) reset(designFormValues(next.design));
      onOpenChange(false);
    },
  });

  const close = () => {
    reset(designFormValues(design));
    save.reset();
    onOpenChange(false);
  };

  const tr = t as unknown as (key: string, values?: Record<string, string | number>) => string;
  const message = (error: FieldError | undefined) =>
    error?.message
      ? tr(`errors.${error.message}`, { min: 20, max: design.slide_count })
      : undefined;
  const slideCount = design.slide_count;
  const slideError = (error: FieldError | undefined, value: number | undefined) =>
    message(error) ??
    (slideCount && value && value > slideCount
      ? t("errors.slide", { max: slideCount })
      : undefined);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title={t("title", { name: template.name })}
      description={t("lead")}
      className="sm:max-w-3xl"
    >
      <form
        onSubmit={handleSubmit((values) => save.mutate(values))}
        noValidate
        className="flex flex-col gap-4"
        data-testid="design-form"
      >
        <p className="text-muted text-sm">
          {design.mode === "slides" ? t("modeSlides", { count: slideCount }) : t("modeLayouts")}
        </p>
        {design.mode === "slides" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              type="number"
              min={1}
              max={slideCount || undefined}
              label={t("titleSlide")}
              hint={t("slideHint", { max: slideCount })}
              {...register("titleSlide", { valueAsNumber: true })}
              error={slideError(errors.titleSlide, watched.titleSlide)}
            />
            <Input
              type="number"
              min={1}
              max={slideCount || undefined}
              label={t("contentSlide")}
              hint={t("slideHint", { max: slideCount })}
              {...register("contentSlide", { valueAsNumber: true })}
              error={slideError(errors.contentSlide, watched.contentSlide)}
            />
          </div>
        )}

        <TemplateDesignFields
          control={control}
          register={register}
          errors={errors}
          watched={watched}
          template={template}
          design={design}
        />

        {save.isError && (
          <p role="alert" className="text-danger text-sm">
            {errorText(save.error)}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={close}>
            {t("cancel")}
          </Button>
          <Button type="submit" loading={save.isPending} data-testid="design-save">
            {t("save")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
