"use client";

import { useEffect } from "react";
import { reloadOnChunkError } from "@/lib/errors/chunk-reload";
import { ErrorState } from "@/components/layout/ErrorState";

export default function LocaleError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
    reloadOnChunkError(error);
  }, [error]);

  return <ErrorState variant="error" onRetry={retry} />;
}
