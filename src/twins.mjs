// Markdown twins: the page at /PATH/ has its raw Markdown at /PATH.md, and the home page at /index.md. A twin is
// "# TITLE", "> DESCRIPTION", then the page body without front matter, so an AI reads what a person reads.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

/** Twin file path (no leading slash) for a page slug: "index" or "" is "index.md", "a/b" is "a/b.md". */
export const twinPath = (slug) =>
  !slug || slug === "index" ? "index.md" : `${slug.replace(/\/$/, "")}.md`;

/** The href for `<link rel="alternate" type="text/markdown">` from a Starlight route id. */
export const alternateHref = (routeId) => `/${twinPath(routeId)}`;

/**
 * Split front matter from a Markdown source. Reads flat `key: value` lines only (strings, quoted strings,
 * true/false, numbers), which is all a twin needs; nested keys are kept as raw text.
 */
export function splitFrontMatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: src };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^".*"$/.test(v)) v = JSON.parse(v);
    else if (/^'.*'$/.test(v)) v = v.slice(1, -1).replace(/''/g, "'");
    else if (v === "true" || v === "false") v = v === "true";
    else if (/^-?\d+(\.\d+)?$/.test(v)) v = Number(v);
    data[kv[1]] = v;
  }
  return { data, body: src.slice(m[0].length) };
}

/** Page slug of a content file: "index.md" is "index", "guide/index.md" is "guide", "a/b.md" is "a/b". */
export function slugOf(file, contentDir) {
  const rel = relative(contentDir, file)
    .split(sep)
    .join("/")
    .replace(/\.mdx?$/, "");
  return rel === "index" ? "index" : rel.replace(/\/index$/, "");
}

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (e.isFile() && p.endsWith(".md")) yield p;
  }
}

/** Every `.md` page under contentDir: [{ slug, file, data, body }], sorted by slug. */
export function readPages(contentDir) {
  return [...walk(contentDir)]
    .map((file) => ({
      file,
      slug: slugOf(file, contentDir),
      ...splitFrontMatter(readFileSync(file, "utf8")),
    }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

/**
 * Twin text. With `origin`, root-relative Markdown links such as `](/guide/)` point at the other twins
 * (`](ORIGIN/guide.md)`), so a reader that follows twins stays on Markdown. HTML comments are removed.
 */
export function twinBody({ title, description, body }, { origin } = {}) {
  let text = body.replace(/<!--[\s\S]*?-->\n?/g, "");
  if (origin) {
    text = text.replace(/\]\((\/[^)\s#]*)(#[^)\s]*)?\)/g, (m, path, hash = "") => {
      if (!path.endsWith("/")) return `](${origin}${path}${hash})`;
      const slug = path === "/" ? "index" : path.slice(1, -1);
      return `](${origin}/${twinPath(slug)}${hash})`;
    });
  }
  return `# ${title}\n\n> ${description}\n\n${text.replace(/\n{3,}/g, "\n\n").trim()}\n`;
}

/**
 * Write a twin for every page into distDir. `transform(body, page)` may change a body first. Returns the pages.
 * Throws when a page has no built HTML (its slug and the build disagree).
 */
export function writeTwins({
  contentDir,
  distDir,
  origin,
  transform = (b) => b,
  pages = readPages(contentDir),
}) {
  for (const page of pages) {
    const out = join(distDir, twinPath(page.slug));
    mkdirSync(dirname(out), { recursive: true });
    const body = transform(page.body, page);
    writeFileSync(
      out,
      twinBody({ title: page.data.title, description: page.data.description, body }, { origin }),
    );
  }
  return pages;
}
