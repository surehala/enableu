#!/usr/bin/env node
// Automated translation checks (see docs/translations.md).
// Fails on: missing or extra keys, broken {placeholders}, empty strings.
// Warns on: very long translations (may break mobile layouts) and keys that
// still need a native speaker's review before public launch.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "../../src/i18n");
const load = (f) => JSON.parse(readFileSync(join(dir, f), "utf8"));
const flatten = (obj, prefix = "") =>
  Object.entries(obj).flatMap(([k, v]) =>
    k.startsWith("_") ? [] : typeof v === "object" ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]],
  );

const base = Object.fromEntries(flatten(load("messages/en.json")));
const reviewKeys = new Set(load("review-required.json").keys);
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
let errors = 0;
const warnings = [];

for (const lang of ["kn", "hi"]) {
  const file = load(`messages/${lang}.json`);
  const status = file._meta?.status ?? "unknown";
  const msgs = Object.fromEntries(flatten(file));
  for (const key of Object.keys(base)) {
    if (!(key in msgs)) { console.error(`✗ ${lang}: missing ${key}`); errors++; continue; }
    if (!String(msgs[key]).trim()) { console.error(`✗ ${lang}: empty ${key}`); errors++; }
    if (placeholders(base[key]) !== placeholders(msgs[key])) {
      console.error(`✗ ${lang}: placeholders differ in ${key}`); errors++;
    }
    if (String(msgs[key]).length > base[key].length * 2.2 && base[key].length > 12) {
      warnings.push(`${lang}: ${key} is much longer than English; check it on a small phone`);
    }
    if (status !== "reviewed" && reviewKeys.has(key)) {
      warnings.push(`${lang}: ${key} needs native-speaker review before launch`);
    }
  }
  for (const key of Object.keys(msgs)) {
    if (!(key in base)) { console.error(`✗ ${lang}: unknown key ${key}`); errors++; }
  }
  console.log(`${lang}: ${Object.keys(msgs).length} strings, status ${status}`);
}
for (const w of warnings) console.warn(`! ${w}`);
if (errors) { console.error(`${errors} translation error(s)`); process.exit(1); }
console.log("Translation checks passed.");
