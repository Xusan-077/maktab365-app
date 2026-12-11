import { ErrorState } from "@/components/layout/ErrorState";
import { notFoundMetadata } from "@/lib/seo/not-found";

export const generateMetadata = notFoundMetadata;

/** Layout (header yoki sidebar) saqlanadi: faqat kontent o'rni almashadi. */
export default function GroupNotFound() {
  return <ErrorState variant="notFound" standalone={false} />;
}
