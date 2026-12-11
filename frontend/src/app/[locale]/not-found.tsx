import { ErrorState } from "@/components/layout/ErrorState";
import { notFoundMetadata } from "@/lib/seo/not-found";

export const generateMetadata = notFoundMetadata;

export default function LocaleNotFound() {
  return <ErrorState variant="notFound" />;
}
