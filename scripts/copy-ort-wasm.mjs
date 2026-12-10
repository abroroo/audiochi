#!/usr/bin/env node
/**
 * Copies the onnxruntime-web single-threaded wasm runtime into public/ort/ so the sleep engine
 * loads it from our own origin (works offline at night; the service worker precaches it in M2).
 * Run before dev/build: node scripts/copy-ort-wasm.mjs
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules/onnxruntime-web/dist");
const to = join(root, "public/ort");
export const FILES = ["ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"];

mkdirSync(to, { recursive: true });
for (const f of FILES) copyFileSync(join(from, f), join(to, f));
console.log(`copied ${FILES.join(", ")} to ${to}`);
