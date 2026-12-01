#!/usr/bin/env node
// Run after `astro build`: writes a twin next to every page and llms.txt (and, with --full, llms-full.txt).
//
//   starlight-llms-postbuild --config llms.config.mjs [--content src/content/docs] [--dist dist] [--full]
//
// llms.config.mjs default-exports { name, summary, details, kinds, groups, optional, origin, related, sets }
// (see buildLlmsTxt). Exit 1 when a nav slug has no page or a page is missing from nav.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildLlmsFull, buildLlmsTxt } from "./llms-txt.mjs";
import { readPages, twinPath, writeTwins } from "./twins.mjs";

/** Slugs in nav without a page, and pages not in nav. */
export function navProblems(pages, groups, optional = []) {
  const have = new Set(pages.map((p) => p.slug));
  const listed = [...groups.flatMap((g) => g.items), ...optional];
  return [
    ...listed.filter((s) => !have.has(s)).map((s) => `${s}: in nav but has no page`),
    ...pages.filter((p) => !listed.includes(p.slug)).map((p) => `${p.slug}: page is not in nav`),
  ];
}

export function run({ config, contentDir, distDir, full = false, transform }) {
  if (!existsSync(distDir)) throw new Error(`no ${distDir}: run astro build first`);
  const pages = readPages(contentDir);
  const problems = navProblems(pages, config.groups, config.optional);
  if (problems.length) throw new Error(problems.join("\n"));
  writeTwins({ contentDir, distDir, origin: config.origin, pages, transform });
  const map = new Map(pages.map((p) => [p.slug, p.data]));
  writeFileSync(join(distDir, "llms.txt"), buildLlmsTxt({ ...config, pages: map }));
  if (full) {
    const order = [...config.groups.flatMap((g) => g.items), ...(config.optional ?? [])];
    const twins = order.map((s) => readFileSync(join(distDir, twinPath(s)), "utf8"));
    writeFileSync(join(distDir, "llms-full.txt"), buildLlmsFull({ ...config, twins }));
  }
  return pages.length;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const arg = (n, d) => {
    const i = process.argv.indexOf(n);
    return i > 0 ? process.argv[i + 1] : d;
  };
  try {
    const config = (await import(pathToFileURL(resolve(arg("--config", "llms.config.mjs"))).href))
      .default;
    const n = run({
      config,
      contentDir: resolve(arg("--content", "src/content/docs")),
      distDir: resolve(arg("--dist", "dist")),
      full: process.argv.includes("--full"),
    });
    process.stdout.write(`starlight-llms-postbuild: ${n} twins, llms.txt written\n`);
  } catch (e) {
    process.stderr.write(`starlight-llms-postbuild: ${e.message}\n`);
    process.exitCode = 1;
  }
}
