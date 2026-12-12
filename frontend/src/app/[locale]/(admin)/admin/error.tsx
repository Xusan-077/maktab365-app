"use client";

import { useEffect } from "react";
import { reloadOnChunkError } from "@/lib/errors/chunk-reload";
import { ApiError } from "@/lib/api/types";
import { ErrorState } from "@/components/layout/ErrorState";

/** Admin qobig'i (sidebar, topbar) saqlanadi: faqat kontent o'rni almashadi. */
export default function GroupError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    reloadOnChunkError(error);
  }, [error]);

  return (
    <ErrorState
      variant={error instanceof ApiError && error.status === 403 ? "forbidden" : "error"}
      onRetry={retry}
      standalone={false}
    />
  );
}
