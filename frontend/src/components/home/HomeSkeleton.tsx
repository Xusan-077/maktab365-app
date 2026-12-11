import { LatestSkeleton } from "@/components/home/HomeSections";
import { Skeleton } from "@/components/ui/Skeleton";

/** Bosh sahifa skeleti: hero bloki va kitoblar to'ri (layout sakramaydi). */
export function HomeSkeleton() {
  return (
    <div aria-hidden>
      <section className="p-3 pt-6">
        <div className="max-w-site mx-auto flex flex-col gap-6 px-4 py-12 sm:px-8 lg:py-20">
          <Skeleton className="h-8 w-48 rounded-full" />
          <Skeleton className="h-24 w-full max-w-[38.75rem]" />
          <Skeleton className="h-11 w-full max-w-[32rem] rounded-lg" />
        </div>
      </section>
      <div className="max-w-site mx-auto w-full px-4 py-12 sm:px-8 lg:py-20">
        <LatestSkeleton />
      </div>
    </div>
  );
}
