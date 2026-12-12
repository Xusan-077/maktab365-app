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
    <div className="relative w-40 sm:w-52">
      {current && (
        <span className="bg-ds-accent text-ds-on-accent absolute -top-3 left-1/2 z-10 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap">
          {t("start")}
        </span>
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
          "bg-ds-surface focus-visible:ring-primary-500/60 flex h-44 w-full cursor-pointer flex-col overflow-hidden rounded-2xl border text-left shadow-sm transition-[transform,box-shadow] duration-200 hover:shadow-lg focus-visible:ring-4 focus-visible:outline-none motion-safe:hover:-translate-y-0.5",
          current ? "border-ds-accent ring-ds-accent-tint ring-4" : "border-ds-line",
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
          <span className="bg-ds-surface text-ds-ink absolute bottom-2 left-2 flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-medium tabular-nums">
            {topic.number}
          </span>
          {done && (
            <span className="bg-ds-ok text-ds-on-ok absolute top-2 right-2 flex size-7 items-center justify-center rounded-full">
              <Check className="size-4" strokeWidth={3} aria-hidden />
              <span className="sr-only">{t("done")}</span>
            </span>
          )}
        </span>
        <span className="flex min-h-0 flex-1 items-center px-3">
          <span className="text-ds-ink line-clamp-3 text-sm leading-snug font-medium break-words">
            {topic.title}
          </span>
        </span>
      </button>
    </div>
  );
}
