import type { DeckTheme, TemplateIconProps } from "../types";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

/** Globus: meridian va parallellar. */
export function GlobeIcon(props: TemplateIconProps) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...stroke} {...props}>
      <circle cx="24" cy="24" r="18" />
      <ellipse cx="24" cy="24" rx="8" ry="18" />
      <path d="M6 24h36M9 14h30M9 34h30" />
    </svg>
  );
}

/** To'lqin. */
export function WaveIcon(props: TemplateIconProps) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...stroke} {...props}>
      <path d="M4 16c4-5 8-5 12 0s8 5 12 0 8-5 12 0 4 3 4 3" />
      <path d="M4 26c4-5 8-5 12 0s8 5 12 0 8-5 12 0 4 3 4 3" />
      <path d="M4 36c4-5 8-5 12 0s8 5 12 0 8-5 12 0 4 3 4 3" />
    </svg>
  );
}

/** Kompas. */
export function CompassIcon(props: TemplateIconProps) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...stroke} {...props}>
      <circle cx="24" cy="24" r="18" />
      <path d="M31 17l-5 10-10 5 5-10z" />
      <circle cx="24" cy="24" r="1.5" />
      <path d="M24 6v4M24 38v4M6 24h4M38 24h4" />
    </svg>
  );
}

function Background({ variant }: { variant: "cover" | "content" }) {
  const cover = variant === "cover";
  return (
    <svg
      className="absolute inset-0 size-full"
      viewBox="0 0 160 90"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {cover ? (
        <>
          <defs>
            <linearGradient id="geo-cover" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#0e7490" />
              <stop offset="1" stopColor="#0f766e" />
            </linearGradient>
          </defs>
          <rect width="160" height="90" fill="url(#geo-cover)" />
          <circle cx="132" cy="22" r="40" fill="#ffffff" opacity="0.07" />
          <path
            d="M0 70c14-8 26-8 40 0s26 8 40 0 26-8 40 0 26 8 40 0v20H0z"
            fill="#ffffff"
            opacity="0.1"
          />
          <path
            d="M0 78c14-8 26-8 40 0s26 8 40 0 26-8 40 0 26 8 40 0v12H0z"
            fill="#ffffff"
            opacity="0.12"
          />
        </>
      ) : (
        <>
          <rect width="160" height="90" fill="#f0fdfa" />
          <path
            d="M0 82c14-6 26-6 40 0s26 6 40 0 26-6 40 0 26 6 40 0v8H0z"
            fill="#99f6e4"
            opacity="0.55"
          />
          <path
            d="M0 86c14-5 26-5 40 0s26 5 40 0 26-5 40 0 26 5 40 0v4H0z"
            fill="#22d3ee"
            opacity="0.35"
          />
          <circle cx="152" cy="6" r="22" fill="#cffafe" opacity="0.7" />
        </>
      )}
    </svg>
  );
}

export const geografiyaTheme: DeckTheme = {
  colors: {
    primary: "#0e7490",
    secondary: "#0f766e",
    surface: "#f0fdfa",
    ink: "#0f2e33",
    muted: "#46676b",
    tint: "#ccfbf1",
    correct: "#15803d",
    wrong: "#b91c1c",
  },
  fonts: {
    heading: "var(--font-manrope), system-ui, sans-serif",
    body: "var(--font-onest), system-ui, sans-serif",
  },
  Background,
  icons: { hero: GlobeIcon, accent: WaveIcon, marker: CompassIcon },
};
