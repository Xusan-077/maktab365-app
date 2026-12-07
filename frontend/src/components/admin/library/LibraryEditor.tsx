"use client";

import { DownloadButtons } from "@/components/admin/DownloadButtons";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAdminIdentity } from "@/components/admin/AdminRoleProvider";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { QueryError } from "@/components/admin/QueryError";
import { useAdminErrorText } from "@/components/admin/useAdminErrorText";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/hooks/useToast";
import { canDelete } from "@/lib/admin/permissions";
import { ADMIN_ROUTES, adminLibraryBookPath } from "@/lib/admin/routes";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { getAdminApi } from "@/lib/admin/api";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import {
  getAdminLibraryApi,
  type AdminBook,
  type AdminBookInput,
  type AdminBookPatch,
} from "@/lib/library/admin-api";
import { saveLibraryBook, type LibraryCoverChoice } from "@/lib/library/book-form";
import { EditLayout } from "@/components/admin/edit/EditLayout";
import { LeaveDialog } from "@/components/admin/edit/LeaveDialog";
import { libraryKeys, libraryQueries } from "@/lib/library/admin-queries";
import { EMPTY_LIBRARY_BOOK, toFormValues } from "@/lib/validation/library-book";
import { LibraryDetailsForm } from "./LibraryDetailsForm";
import { LibraryFileCard } from "./LibraryFileCard";
import { LibraryPublishCard } from "./LibrarySideCards";
import { LibraryStatusBadge } from "./LibraryStatus";

const LAYOUT = "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]";
const CARD = "border-border bg-surface flex flex-col gap-3 rounded-xl border p-4";

function BackLink() {
  const t = useTranslations("admin.library.form");
  return (
    <Link
      href={ADMIN_ROUTES.libraryList}
      className="text-link inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden />
      {t("back")}
    </Link>
  );
}

/** Yangi kitob: avval ma'lumotlar, saqlangach tahrirlash sahifasida PDF yuklanadi. */
export function LibraryCreateView() {
  const t = useTranslations("admin.library.form");
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  async function create(payload: AdminBookInput) {
    const book = await getAdminLibraryApi().create(payload);
    await queryClient.invalidateQueries({ queryKey: libraryKeys.root });
    toast({ variant: "success", title: t("created") });
    router.push(adminLibraryBookPath(book.id));
  }

  return (
    <div className="flex flex-col gap-6">
      <BackLink />
      <PageHeader title={t("newTitle")} />
      <div className="max-w-3xl">
        <LibraryDetailsForm
          initial={EMPTY_LIBRARY_BOOK}
          submitLabel={t("saveAndContinue")}
          onSubmit={create}
        />
      </div>
    </div>
  );
}

/** Xavfli zona: kitobni o'chirish (tasdiq bilan). */
function LibraryDangerZone({ book }: { book: AdminBook }) {
  const t = useTranslations("admin.library");
  const te = useTranslations("admin.edit");
  const router = useRouter();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const errorText = useAdminErrorText();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: () => getAdminLibraryApi().remove(book.id),
    onSuccess: () => {
      toast({ variant: "success", title: t("delete.done") });
      void queryClient.invalidateQueries({ queryKey: libraryKeys.root });
      router.push(ADMIN_ROUTES.libraryList);
    },
  });
  return (
    <section className={CARD} aria-labelledby="library-danger">
      <h2 id="library-danger" className="text-danger text-sm font-semibold">
        {te("dangerZone")}
      </h2>
      <p className="text-muted text-sm">{te("dangerText")}</p>
      <div>
        <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
          <Trash2 className="size-4" aria-hidden />
          {t("delete.button")}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("delete.title")}
        description={t("delete.description", { title: book.title })}
        confirmLabel={t("delete.confirm")}
        onConfirm={() => remove.mutate()}
        pending={remove.isPending}
        error={remove.isError ? errorText(remove.error) : undefined}
      />
    </section>
  );
}

/** Kitobni tahrirlash: bitta forma (ma'lumot, muqova, mundarija) + o'ngda darhol bajariladigan amallar. */
function LibraryEditor({ book }: { book: AdminBook }) {
  const t = useTranslations("admin.library");
  const te = useTranslations("admin.edit");
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { role } = useAdminIdentity();
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty);

  async function save(payload: AdminBookPatch | null, cover: LibraryCoverChoice) {
    const result = await saveLibraryBook(
      {
        update: (id, patch) => getAdminLibraryApi().update(id, patch),
        upload: (file, kind) => getAdminApi().upload(file, kind),
      },
      book.id,
      payload,
      cover,
      book,
    );
    await queryClient.invalidateQueries({ queryKey: libraryKeys.root });
    if (result.status === "saved") toast({ variant: "success", title: te("saved") });
    return result;
  }

  return (
    <>
      <EditLayout
        backHref={ADMIN_ROUTES.libraryList}
        backLabel={t("form.back")}
        title={book.title || t("untitled")}
        badge={<LibraryStatusBadge book={book} />}
        main={
          // Forma boshlang'ich qiymat bilan bir marta quriladi: holat so'rovi (polling) yozilayotgan matnni o'chirmaydi.
          <LibraryDetailsForm
            initial={toFormValues(book)}
            edit={{ book, onSave: save, onDirtyChange: setDirty }}
          />
        }
        aside={
          <>
            <LibraryPublishCard book={book} dirty={dirty} />
            <LibraryFileCard book={book} />
            <DownloadButtons
              target={{ kind: "library", id: book.id }}
              title={book.title}
              hasFile={book.has_file}
              hasCover={Boolean(book.cover_url)}
            />
            {canDelete(role) && <LibraryDangerZone book={book} />}
          </>
        }
        asideLabel={te("actions")}
      />
      <LeaveDialog open={guard.pendingHref !== null} onStay={guard.stay} onLeave={guard.leave} />
    </>
  );
}

export function LibraryEditView({ id }: { id: string }) {
  const query = useQuery(libraryQueries.book(id));
  const book = query.data;

  if (query.isError) {
    return (
      <div className="flex flex-col gap-4">
        <BackLink />
        <QueryError error={query.error} onRetry={() => void query.refetch()} />
      </div>
    );
  }
  if (!book) {
    return (
      <div className="flex flex-col gap-4" aria-busy>
        <Skeleton className="h-8 w-48" />
        <div className={LAYOUT}>
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }
  return <LibraryEditor key={book.id} book={book} />;
}
