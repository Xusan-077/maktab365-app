import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CLIENT_NAMESPACES, pickMessages, type ClientMessagesScope } from "./client-messages";
import uz from "./messages/uz.json";

/**
 * Har route guruhidan import'lar bo'yicha yurib, `"use client"` chegarasidan keyingi barcha
 * `useTranslations(...)` nomlarini yig'adi va ro'yxat bilan solishtiradi.
 */
interface Module {
  client: boolean;
  imports: string[];
  namespaces: string[];
}

const EXTENSIONS = ["", ".tsx", ".ts", "/index.tsx", "/index.ts"];

function resolveImport(from: string, specifier: string): string | null {
  const base = specifier.startsWith("@/")
    ? path.join("src", specifier.slice(2))
    : specifier.startsWith(".")
      ? path.join(path.dirname(from), specifier)
      : null;
  if (!base) return null;
  const file = EXTENSIONS.map((ext) => base + ext).find(
    (candidate) => existsSync(candidate) && statSync(candidate).isFile(),
  );
  return file && /\.tsx?$/.test(file) ? file : null;
}

/** `useTranslations` argumenti: matn, shablon (`${NS}.kpi`), konstanta yoki shartli ifoda. */
function namespacesOf(source: string): string[] {
  const found: string[] = [];
  const constant = (name: string) =>
    source.match(new RegExp(`const ${name}\\s*=\\s*["'\`]([\\w.]+)`))?.[1];
  for (const [, argument] of source.matchAll(/useTranslations\(\s*([^)]*?)\s*,?\s*\)/g)) {
    const name = argument.trim();
    if (name === "") {
      // Nomsiz: `t("panel.help")` va `labelKey: "nav.home"` ko'rinishidagi to'liq kalitlar.
      found.push(...[...source.matchAll(/\bt\(\s*"(\w+)\./g)].map((match) => match[1]));
    } else if (constant(name)) {
      found.push(constant(name)!);
    } else {
      const text = name.replace(/\$\{(\w+)\}/g, (_, key: string) => constant(key) ?? "");
      const literals = [...text.matchAll(/["'`]([\w.]+)["'`]/g)].map((match) => match[1]);
      const values = name.includes("?") ? literals.slice(-2) : literals;
      expect(values, `useTranslations(${name}) — nomi aniqlanmadi`).not.toEqual([]);
      found.push(...values);
    }
  }
  return found;
}

const modules = new Map<string, Module>();
function load(file: string): Module {
  const known = modules.get(file);
  if (known) return known;
  const source = readFileSync(file, "utf8");
  const specifiers = [
    ...[
      ...source.matchAll(/(?:^|\n)\s*(?:import|export)\b(?!\s+type\b)[^;"']*?from\s*["']([^"']+)/g),
    ],
    ...[...source.matchAll(/import\(\s*["']([^"']+)/g)],
  ].map((match) => match[1]);
  const loaded: Module = {
    client: /^\s*(?:\/\*[\s\S]*?\*\/\s*)?["']use client["']/.test(source),
    imports: specifiers.map((item) => resolveImport(file, item)).filter((item) => item !== null),
    namespaces: namespacesOf(source),
  };
  modules.set(file, loaded);
  return loaded;
}

function clientNamespaces(roots: string[]): Map<string, string> {
  const used = new Map<string, string>();
  const seen = new Set<string>();
  const queue = roots.map((file) => ({ file, client: false }));
  while (queue.length > 0) {
    const { file, client } = queue.pop()!;
    const current = load(file);
    const inClient = client || current.client;
    const key = `${file}|${inClient}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (inClient) for (const name of current.namespaces) used.set(name, file);
    queue.push(...current.imports.map((next) => ({ file: next, client: inClient })));
  }
  return used;
}

const groups = new Map<string, string[]>();
for (const file of globSync("src/app/**/*.tsx")) {
  if (file.includes(".test.")) continue;
  const scope = file.match(/\(([\w-]+)\)/)?.[1] ?? "root";
  groups.set(scope, [...(groups.get(scope) ?? []), file]);
}

/** Nomsiz `useTranslations()` ga ma'lumotdan keladigan kalitlar (`app-nav.ts` `labelKey`). */
const DATA_KEYS: Partial<Record<ClientMessagesScope, string[]>> = {
  app: [
    ...new Set(
      [
        ...readFileSync("src/components/layout/app-nav.ts", "utf8").matchAll(/"(\w+)\.[\w.]+"/g),
      ].map((match) => match[1]),
    ),
  ],
};

describe("CLIENT_NAMESPACES", () => {
  it("har route guruhi ro'yxatda", () => {
    expect([...groups.keys()].sort()).toEqual(Object.keys(CLIENT_NAMESPACES).sort());
  });

  it.each(Object.keys(CLIENT_NAMESPACES) as ClientMessagesScope[])(
    "%s: klient komponentlarga kerakli hamma nom beriladi",
    (scope) => {
      const provided: readonly string[] = CLIENT_NAMESPACES[scope];
      const used = clientNamespaces(groups.get(scope) ?? []);
      for (const key of DATA_KEYS[scope] ?? []) used.set(key, "app-nav.ts");
      const missing = [...used].filter(
        ([name]) => !provided.some((item) => name === item || name.startsWith(`${item}.`)),
      );
      expect(missing).toEqual([]);
    },
  );

  it.each(Object.keys(CLIENT_NAMESPACES) as ClientMessagesScope[])(
    "%s: ro'yxatdagi nomlar tarjimalarda bor",
    (scope) => {
      for (const name of CLIENT_NAMESPACES[scope] as readonly string[]) {
        const value = name
          .split(".")
          .reduce<unknown>((node, key) => (node as Record<string, unknown>)?.[key], uz);
        expect(value, name).toBeTypeOf("object");
      }
    },
  );
});

describe("pickMessages", () => {
  it("faqat so'ralgan nomlarni, ichki qismni ham oladi", () => {
    const messages = { a: { x: "1" }, b: { c: { y: "2" }, d: { z: "3" } }, e: { q: "4" } };
    expect(pickMessages(messages, ["a", "b.c"])).toEqual({ a: { x: "1" }, b: { c: { y: "2" } } });
  });
});
