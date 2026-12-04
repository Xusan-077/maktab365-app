"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { getIn, type Path } from "@/lib/presentations/editor";
import { pathKey } from "@/lib/presentations/editor-errors";
import type { HotspotRegion, Param, Slide } from "@/lib/presentations/types";
import {
  BoolField,
  ChoiceField,
  FieldRow,
  ListField,
  NumberField,
  PathError,
  StringListField,
  TextField,
  useDeckErrorText,
  useSlideEditor,
} from "./fields";

/** Ifoda shablonidagi o'rinlar (sintaksis, tarjima qilinmaydi). */
const TEMPLATE_TOKENS = ["{n}", "{result}", "{sign}"];

const newParam = (key: string): Param => ({
  key,
  label: key,
  unit: "",
  min: 0,
  max: 10,
  step: 1,
  value: 1,
});

/** Parametr/kirish slayderlari: kalit, yorliq, birlik, oraliq, qadam, boshlang'ich qiymat. */
function ParamsField({ path, min, max }: { path: Path; min: number; max: number }) {
  const { slide } = useSlideEditor();
  const used = ((getIn(slide, path) as Param[] | undefined) ?? []).map((param) => param.key);
  const nextKey = "abcdefghk".split("").find((key) => !used.includes(key)) ?? "p";
  return (
    <ListField<Param>
      path={path}
      min={min}
      max={max}
      create={() => newParam(nextKey)}
      itemTitle={(index) => String(getIn(slide, [...path, index, "key"]) ?? "")}
    >
      {(item) => (
        <>
          <PathError path={item} />
          <FieldRow cols={3}>
            <TextField path={[...item, "key"]} />
            <TextField path={[...item, "label"]} />
            <TextField path={[...item, "unit"]} />
          </FieldRow>
          <FieldRow cols={4}>
            <NumberField path={[...item, "min"]} />
            <NumberField path={[...item, "max"]} />
            <NumberField path={[...item, "step"]} />
            <NumberField path={[...item, "value"]} />
          </FieldRow>
        </>
      )}
    </ListField>
  );
}

function RangeField({ path }: { path: Path }) {
  const t = useTranslations("deckEditor");
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">{t(`fields.${String(path.at(-1))}`)}</legend>
      <PathError path={path} />
      <FieldRow>
        <NumberField path={[...path, 0]} label={t("form.min")} />
        <NumberField path={[...path, 1]} label={t("form.max")} />
      </FieldRow>
    </fieldset>
  );
}

/** Ixtiyoriy ichki obyekt (glossary `demo`, `sign_labels`): yoqilganda shablon bilan yaratiladi. */
function OptionalGroup({
  path,
  label,
  create,
  children,
}: {
  path: Path;
  label: string;
  create: () => unknown;
  children: ReactNode;
}) {
  const { slide, update } = useSlideEditor();
  const enabled = getIn(slide, path) != null;
  return (
    <div className="flex flex-col gap-3">
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
        <input
          type="checkbox"
          className="size-4"
          checked={enabled}
          onChange={(event) => update(path, event.target.checked ? create() : undefined)}
        />
        {label}
      </label>
      {enabled && (
        <div className="border-border flex flex-col gap-3 border-l-2 pl-3">{children}</div>
      )}
    </div>
  );
}

function TitleForm() {
  return (
    <>
      <TextField path={["kicker"]} optional />
      <TextField path={["title"]} />
      <TextField path={["intro"]} multiline />
      <StringListField path={["goals"]} min={2} max={3} />
    </>
  );
}

function BulletsForm() {
  return (
    <>
      <TextField path={["heading"]} />
      <StringListField path={["items"]} min={1} max={6} />
    </>
  );
}

function GlossaryForm() {
  const t = useTranslations("deckEditor.form");
  return (
    <>
      <TextField path={["heading"]} />
      <ListField
        path={["items"]}
        min={2}
        max={6}
        create={() => ({ symbol: "", name: "", rule: "" })}
      >
        {(item) => (
          <>
            <FieldRow cols={3}>
              <TextField path={[...item, "symbol"]} />
              <TextField path={[...item, "name"]} />
              <TextField path={[...item, "example"]} optional />
            </FieldRow>
            <TextField path={[...item, "rule"]} multiline />
            <OptionalGroup
              path={[...item, "demo"]}
              label={t("demo")}
              create={() => ({
                label: "n",
                min: 1,
                max: 10,
                step: 1,
                value: 3,
                expr: "n^2",
                template: "{n} → {result}",
              })}
            >
              <PathError path={[...item, "demo"]} />
              <FieldRow cols={4}>
                <TextField path={[...item, "demo", "label"]} />
                <NumberField path={[...item, "demo", "min"]} />
                <NumberField path={[...item, "demo", "max"]} />
                <NumberField path={[...item, "demo", "step"]} />
              </FieldRow>
              <FieldRow>
                <NumberField path={[...item, "demo", "value"]} />
                <TextField path={[...item, "demo", "expr"]} hint={t("exprDemo")} />
              </FieldRow>
              <TextField
                path={[...item, "demo", "template"]}
                hint={
                  <>
                    {t("templateHint")}{" "}
                    {TEMPLATE_TOKENS.map((token) => (
                      <code key={token} className="mr-1">
                        {token}
                      </code>
                    ))}
                  </>
                }
              />
              <OptionalGroup
                path={[...item, "demo", "sign_labels"]}
                label={t("signLabels")}
                create={() => ({ negative: "", zero: "", positive: "" })}
              >
                <FieldRow cols={3}>
                  <TextField path={[...item, "demo", "sign_labels", "negative"]} />
                  <TextField path={[...item, "demo", "sign_labels", "zero"]} />
                  <TextField path={[...item, "demo", "sign_labels", "positive"]} />
                </FieldRow>
              </OptionalGroup>
            </OptionalGroup>
          </>
        )}
      </ListField>
    </>
  );
}

function StepsForm() {
  const t = useTranslations("deckEditor.form");
  return (
    <>
      <TextField path={["heading"]} />
      <ListField path={["steps"]} min={2} max={6} create={() => ({ title: "", body: "" })}>
        {(item) => (
          <>
            <TextField path={[...item, "title"]} />
            <TextField path={[...item, "body"]} multiline />
            <BoolField path={[...item, "final"]} label={t("final")} />
          </>
        )}
      </ListField>
    </>
  );
}

function QuizForm() {
  const t = useTranslations("deckEditor.form");
  const { slide } = useSlideEditor();
  return (
    <>
      <TextField path={["heading"]} />
      <ListField
        path={["questions"]}
        min={3}
        max={5}
        create={() => ({ question: "", options: ["", "", "", ""], answer: 0, explanation: "" })}
      >
        {(item) => {
          const options = (getIn(slide, [...item, "options"]) as string[] | undefined) ?? [];
          return (
            <>
              <TextField path={[...item, "question"]} multiline />
              <StringListField
                path={[...item, "options"]}
                min={2}
                max={4}
                itemLabel={(index) => t("option", { n: index + 1 })}
              />
              <ChoiceField
                path={[...item, "answer"]}
                label={t("correct")}
                numeric
                options={options.map((option, index) => ({
                  value: String(index),
                  label: option.trim() ? `${index + 1}. ${option}` : t("option", { n: index + 1 }),
                }))}
              />
              <TextField path={[...item, "explanation"]} multiline />
            </>
          );
        }}
      </ListField>
    </>
  );
}

function RecapForm() {
  return (
    <>
      <TextField path={["heading"]} />
      <ListField path={["cards"]} min={3} max={3} create={() => ({ big: "", title: "", text: "" })}>
        {(item) => (
          <>
            <FieldRow>
              <TextField path={[...item, "big"]} />
              <TextField path={[...item, "title"]} />
            </FieldRow>
            <TextField path={[...item, "text"]} multiline />
          </>
        )}
      </ListField>
    </>
  );
}

function GoodbyeForm() {
  const t = useTranslations("deckEditor.form");
  return (
    <>
      <TextField path={["farewell"]} />
      <StringListField path={["summary"]} min={3} max={3} />
      <FieldRow>
        <TextField path={["practice_link"]} optional hint={t("link")} />
        <TextField path={["next_topic_link"]} optional hint={t("link")} />
      </FieldRow>
    </>
  );
}

function ImageForm() {
  const t = useTranslations("deckEditor.form");
  return (
    <>
      <TextField path={["heading"]} />
      <TextField path={["image_url"]} hint={t("image")} />
      <TextField path={["alt"]} />
      <TextField path={["caption"]} optional />
    </>
  );
}

function CompareForm() {
  return (
    <>
      <TextField path={["heading"]} />
      <FieldRow>
        <TextField path={["left_title"]} />
        <TextField path={["right_title"]} />
      </FieldRow>
      <ListField path={["rows"]} min={2} max={6} create={() => ({ left: "", right: "" })}>
        {(item) => (
          <>
            <TextField path={[...item, "label"]} optional />
            <FieldRow>
              <TextField path={[...item, "left"]} multiline />
              <TextField path={[...item, "right"]} multiline />
            </FieldRow>
          </>
        )}
      </ListField>
    </>
  );
}

function GraphForm() {
  const t = useTranslations("deckEditor.form");
  return (
    <>
      <TextField path={["heading"]} />
      <TextField path={["caption"]} optional />
      <TextField path={["expr"]} hint={t("exprGraph")} />
      <ParamsField path={["params"]} min={0} max={4} />
      <FieldRow>
        <RangeField path={["x_range"]} />
        <RangeField path={["y_range"]} />
      </FieldRow>
      <FieldRow>
        <BoolField path={["show_roots"]} />
        <BoolField path={["show_vertex"]} />
      </FieldRow>
    </>
  );
}

function FormulaLabForm() {
  const t = useTranslations("deckEditor.form");
  const tf = useTranslations("deckEditor.fields");
  return (
    <>
      <TextField path={["heading"]} />
      <TextField path={["formula_latex"]} />
      <ParamsField path={["inputs"]} min={1} max={4} />
      <TextField path={["expr"]} hint={t("exprInputs")} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">{tf("result")}</legend>
        <PathError path={["result"]} />
        <FieldRow cols={3}>
          <TextField path={["result", "label"]} />
          <TextField path={["result", "unit"]} />
          <NumberField path={["result", "decimals"]} integer />
        </FieldRow>
      </fieldset>
    </>
  );
}

const SHAPE_DEFAULTS: Record<HotspotRegion["area"]["shape"], HotspotRegion["area"]> = {
  circle: { shape: "circle", cx: 50, cy: 50, r: 10 },
  rect: { shape: "rect", x: 40, y: 40, w: 20, h: 20 },
  polygon: {
    shape: "polygon",
    points: [
      [40, 40],
      [60, 40],
      [50, 60],
    ],
  },
};

const formatPoints = (points: number[][]) => points.map(([x, y]) => `${x},${y}`).join(" ");

/** `"10,20 30,40"` → `[[10,20],[30,40]]`; yaroqsiz bo'lsa `null`. */
export function parsePoints(text: string): number[][] | null {
  const pairs = text.trim().split(/\s+/).filter(Boolean);
  if (pairs.length === 0) return null;
  const points = pairs.map((pair) => pair.split(",").map(Number));
  return points.every((point) => point.length === 2 && point.every(Number.isFinite))
    ? points
    : null;
}

function PointsField({ path }: { path: Path }) {
  const { slide, update, errors } = useSlideEditor();
  const t = useTranslations("deckEditor");
  const errorText = useDeckErrorText();
  const current = formatPoints((getIn(slide, path) as number[][] | undefined) ?? []);
  const [text, setText] = useState(current);
  const [seen, setSeen] = useState(current);
  const [invalid, setInvalid] = useState(false);
  // Tashqi o'zgarish (import, bekor qilish) — matn yangilanadi; yozilayotgan shakl saqlanadi.
  if (current !== seen) {
    setSeen(current);
    if (formatPoints(parsePoints(text) ?? []) !== current) {
      setText(current);
      setInvalid(false);
    }
  }

  const serverErrors = Object.entries(errors)
    .filter(([key]) => key === pathKey(path) || key.startsWith(`${pathKey(path)}.`))
    .flatMap(([, codes]) => codes.map(errorText));
  const error = invalid ? t("errors.invalid_format") : serverErrors.join(" · ") || undefined;

  return (
    <Input
      label={t("fields.points")}
      hint={t("form.points")}
      error={error}
      value={text}
      data-path={pathKey(path)}
      onChange={(event) => {
        setText(event.target.value);
        const points = parsePoints(event.target.value);
        setInvalid(points === null);
        if (points) update(path, points);
      }}
    />
  );
}

function HotspotsForm() {
  const t = useTranslations("deckEditor.form");
  const tf = useTranslations("deckEditor.fields");
  const { slide, update } = useSlideEditor();
  const shapes = (["circle", "rect", "polygon"] as const).map((shape) => ({
    value: shape,
    label: t(`shapes.${shape}`),
  }));
  return (
    <>
      <TextField path={["heading"]} />
      <TextField path={["image_url"]} hint={t("image")} />
      <TextField path={["alt"]} />
      <p className="text-muted text-sm">{t("coords")}</p>
      <ListField<HotspotRegion>
        path={["regions"]}
        min={2}
        max={10}
        create={() => {
          const used = new Set(
            ((getIn(slide, ["regions"]) as HotspotRegion[] | undefined) ?? []).map((r) => r.id),
          );
          const id = "abcdefghijklmnopqrstuvwxyz".split("").find((key) => !used.has(key)) ?? "r";
          return { id, label: "", text: "", area: SHAPE_DEFAULTS.circle };
        }}
      >
        {(item) => {
          const area = getIn(slide, [...item, "area"]) as HotspotRegion["area"] | undefined;
          const shape = area?.shape ?? "circle";
          return (
            <>
              <FieldRow cols={3}>
                <TextField path={[...item, "id"]} />
                <TextField path={[...item, "label"]} />
                <Select
                  label={tf("shape")}
                  value={shape}
                  options={shapes}
                  onChange={(next) =>
                    update([...item, "area"], SHAPE_DEFAULTS[next as keyof typeof SHAPE_DEFAULTS])
                  }
                />
              </FieldRow>
              <TextField path={[...item, "text"]} multiline />
              <PathError path={[...item, "area"]} />
              {shape === "circle" && (
                <FieldRow cols={3}>
                  <NumberField path={[...item, "area", "cx"]} />
                  <NumberField path={[...item, "area", "cy"]} />
                  <NumberField path={[...item, "area", "r"]} />
                </FieldRow>
              )}
              {shape === "rect" && (
                <FieldRow cols={4}>
                  <NumberField path={[...item, "area", "x"]} />
                  <NumberField path={[...item, "area", "y"]} />
                  <NumberField path={[...item, "area", "w"]} />
                  <NumberField path={[...item, "area", "h"]} />
                </FieldRow>
              )}
              {shape === "polygon" && <PointsField path={[...item, "area", "points"]} />}
            </>
          );
        }}
      </ListField>
    </>
  );
}

function TimelineForm() {
  return (
    <>
      <TextField path={["heading"]} />
      <ListField
        path={["events"]}
        min={3}
        max={10}
        create={() => ({ year: "", title: "", text: "" })}
      >
        {(item) => (
          <>
            <FieldRow>
              <TextField path={[...item, "year"]} />
              <TextField path={[...item, "title"]} />
            </FieldRow>
            <TextField path={[...item, "text"]} multiline />
          </>
        )}
      </ListField>
    </>
  );
}

function FlipcardsForm() {
  return (
    <>
      <TextField path={["heading"]} />
      <ListField path={["cards"]} min={2} max={8} create={() => ({ front: "", back: "" })}>
        {(item) => (
          <FieldRow>
            <TextField path={[...item, "front"]} />
            <TextField path={[...item, "back"]} multiline />
          </FieldRow>
        )}
      </ListField>
    </>
  );
}

function MatchForm() {
  return (
    <>
      <TextField path={["heading"]} />
      <ListField path={["pairs"]} min={3} max={6} create={() => ({ term: "", definition: "" })}>
        {(item) => (
          <FieldRow>
            <TextField path={[...item, "term"]} />
            <TextField path={[...item, "definition"]} multiline />
          </FieldRow>
        )}
      </ListField>
    </>
  );
}

function FormFor({ slide }: { slide: Slide }) {
  switch (slide.type) {
    case "title":
      return <TitleForm />;
    case "bullets":
      return <BulletsForm />;
    case "glossary":
      return <GlossaryForm />;
    case "steps":
      return <StepsForm />;
    case "quiz":
      return <QuizForm />;
    case "recap":
      return <RecapForm />;
    case "goodbye":
      return <GoodbyeForm />;
    case "image":
      return <ImageForm />;
    case "compare":
      return <CompareForm />;
    case "graph":
      return <GraphForm />;
    case "formulaLab":
      return <FormulaLabForm />;
    case "hotspots":
      return <HotspotsForm />;
    case "timeline":
      return <TimelineForm />;
    case "flipcards":
      return <FlipcardsForm />;
    case "match":
      return <MatchForm />;
    default: {
      const unknown: never = slide;
      return unknown;
    }
  }
}

/** Tanlangan slayd formasi: ID, slayd darajasidagi xatolar va turga xos maydonlar. */
export function SlideForm() {
  const t = useTranslations("deckEditor.form");
  const { slide } = useSlideEditor();
  return (
    <div className="flex flex-col gap-4" data-testid="slide-form" data-slide-type={slide.type}>
      <PathError path={[]} />
      <PathError path={["type"]} />
      <p className="text-muted text-xs">{t("richHint")}</p>
      <FormFor slide={slide} />
      <TextField path={["id"]} hint={t("idHint")} />
    </div>
  );
}
