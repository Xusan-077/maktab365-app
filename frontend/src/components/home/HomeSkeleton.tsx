import { LatestSkeleton } from "@/components/home/HomeSections";
import { SeasonDecor } from "@/components/season/SeasonDecor";
import { Skeleton } from "@/components/ui/Skeleton";

/** Bosh sahifa skeleti: hero bloki va kitoblar to'ri (layout sakramaydi). */
export function HomeSkeleton() {
  return (
    <div aria-hidden>
      <section className="flex flex-col items-center gap-6 px-4 pt-14 lg:pt-20">
        <Skeleton className="h-28 w-full max-w-3xl" />
        <Skeleton className="h-14 w-full max-w-[34rem] rounded-full" />
        <Skeleton className="h-10 w-full max-w-md rounded-full" />
        <SeasonDecor kind="loading" className="text-link size-10" />
        <Skeleton className="h-72 w-full" />
      </section>
      <div className="max-w-site mx-auto w-full px-4 py-12 sm:px-8 lg:py-20">
        <LatestSkeleton />
      </div>
    </div>
  );
}
