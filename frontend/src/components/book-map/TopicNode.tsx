"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MapTopic } from "@/lib/book-map/map";
import type { SubjectGroup } from "@/lib/pdf/grade-groups";
import { cn } from "@/lib/utils/cn";
import { TopicCover } from "./region-art";

export interface TopicNodeProps {
  topic: MapTopic;
  group: SubjectGroup;
  image: string | null;
  done: boolean;
  current: boolean;
  onOpen: (topic: MapTopic, anchor: HTMLElement) => void;
}

export function TopicNode({ topic, group, image, done, current, onOpen }: TopicNodeProps) {
  const t = useTranslations("bookMap");
  return (
    <div className={cn("relative w-40 sm:w-52", current && "map-hop")}>
      {current && (
        <>
          <span
            aria-hidden
            className="map-pulse pointer-events-none absolute inset-0 -z-10 rounded-[1.75rem]"
          />
          <span className="bg-foreground text-background absolute -top-4 left-1/2 z-10 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-extrabold whitespace-nowrap">
            {t("start")}
          </span>
        </>
      )}
      <button
        type="button"
        id={`topic-${topic.id}`}
        data-testid="map-topic"
        data-done={done || undefined}
        aria-current={current ? "step" : undefined}
        aria-haspopup="dialog"
        onClick={(event) => onOpen(topic, event.currentTarget)}
        className={cn(
          "map-card bg-surface focus-visible:ring-primary-500/60 flex h-44 w-full cursor-pointer flex-col overflow-hidden rounded-[1.75rem] border-2 text-left transition-transform duration-150 focus-visible:ring-4 focus-visible:outline-none active:translate-y-1 motion-safe:hover:-translate-y-1",
          current ? "border-foreground" : done ? "border-success" : "border-[var(--region)]",
        )}
      >
        <span className="relative block h-24 w-full flex-none">
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin rasmi: o'lchami noma'lum, lazy
            <img
              src={image}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover"
            />
          ) : (
            <TopicCover group={group} index={topic.number} />
          )}
          <span className="bg-surface text-foreground absolute bottom-1.5 left-1.5 flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-sm font-extrabold tabular-nums">
            {topic.number}
          </span>
          {done && (
            <span className="bg-success text-background absolute top-1.5 right-1.5 flex size-8 items-center justify-center rounded-full">
              <Check className="size-5" strokeWidth={3} aria-hidden />
              <span className="sr-only">{t("done")}</span>
            </span>
          )}
        </span>
        <span className="flex min-h-0 flex-1 items-center px-3">
          <span className="line-clamp-3 text-[0.8125rem] leading-snug font-bold break-words sm:text-sm">
            {topic.title}
          </span>
        </span>
      </button>
    </div>
  );
}
