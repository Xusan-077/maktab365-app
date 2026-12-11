"use client";

import { useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Reveal } from "@/components/ui/reveal";

const FlutedGlass = dynamic(
  () => import("@paper-design/shaders-react").then((mod) => mod.FlutedGlass),
  { ssr: false },
);

const STEPS = ["one", "two", "three"] as const;

const DESKTOP_QUERY = "(min-width: 1024px)";
const subscribe = (notify: () => void) => {
  const query = matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/**
 * Hero'dagi brend panel — sahifadagi yagona gradient. Shader va preview faqat `lg+` da chiziladi
 * (mobilda umuman render qilinmaydi, kod yuklanmaydi). Tashqi rasm yo'q: preview kod bilan yasalgan.
 */
export function HomeBrandPanel() {
  const desktop = useSyncExternalStore(
    subscribe,
    () => matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
  return (
    <aside
      aria-hidden
      className="from-primary-800 via-primary-600 to-primary-400 relative hidden min-h-[34rem] overflow-hidden rounded-md bg-gradient-to-b text-white lg:block"
    >
      {desktop && <PanelContent />}
    </aside>
  );
}

function PanelContent() {
  const t = useTranslations("home.how");
  return (
    <>
      <div className="pointer-events-none absolute inset-0">
        <FlutedGlass
          size={0.89}
          shape="lines"
          angle={0}
          distortionShape="prism"
          distortion={0.5}
          shift={0}
          blur={0}
          edges={0.25}
          stretch={0}
          scale={1.11}
          fit="cover"
          highlights={0.1}
          shadows={0.2}
          grainMixer={0.1}
          grainOverlay={0.1}
          colorBack="#00000000"
          colorHighlight="#FFFFFF"
          colorShadow="#000000"
          className="h-full w-full bg-transparent"
        />
      </div>
      <div className="relative z-10 h-full p-12 xl:p-16">
        <Reveal immediate large>
          <p className="max-w-[420px] text-[32px] leading-tight font-light tracking-[-0.035em]">
            {t("title")}
          </p>
        </Reveal>
        <Reveal
          immediate
          large
          index={2}
          className="absolute right-8 bottom-10 left-8 -rotate-3 rounded-2xl border border-white/15 bg-black/40 p-2 shadow-[0_30px_90px_rgba(0,0,0,0.4)] backdrop-blur-xl"
        >
          <ol className="flex flex-col gap-4 rounded-xl border border-white/10 bg-black/50 p-5">
            {STEPS.map((step, index) => (
              <li key={step} className="flex gap-4">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/15 text-sm font-medium text-white/80 tabular-nums">
                  {index + 1}
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium">{t(`steps.${step}.title`)}</span>
                  <span className="text-xs leading-relaxed text-white/60">
                    {t(`steps.${step}.text`)}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </Reveal>
      </div>
    </>
  );
}
