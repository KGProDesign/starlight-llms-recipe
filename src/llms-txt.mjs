// llms.txt (https://llmstxt.org/): an H1, a one-line summary, a details list (no headings), then one H2 per group
// of page links, related links, documentation sets and "Optional". All names and URLs are inputs.
import { twinPath } from "./twins.mjs";

/**
 * @param o.name      H1 text
 * @param o.summary   the blockquote line
 * @param o.details   bullet lines before the first H2
 * @param o.kinds     [{ id, label }] in display order (groups are emitted in this order)
 * @param o.groups    [{ kind, label, items: [slug] }]
 * @param o.optional  slugs that go under "## Optional" instead of their group
 * @param o.origin    "https://docs.example.com" (twin links are absolute)
 * @param o.pages     Map slug → { title, description }
 * @param o.related   optional [{ title, url, note }] under "## Related"
 * @param o.relatedTitle  heading for related links (default "Related")
 * @param o.sets      optional [{ title, path, note }] under "## Documentation sets"
 */
export function buildLlmsTxt(o) {
  const { name, summary, details = [], kinds, groups, optional = [], origin, pages } = o;
  const link = (slug) => {
    const p = pages.get(slug);
    if (!p) throw new Error(`llms.txt: no page for "${slug}"`);
    return `- [${p.title}](${origin}/${twinPath(slug)}): ${p.description}`;
  };
  const out = [`# ${name}`, "", `> ${summary}`];
  if (details.length) out.push("", ...details.map((d) => `- ${d}`));
  const kindOrder =
    kinds ?? [...new Set(groups.map((g) => g.kind))].map((id) => ({ id, label: id }));
  for (const k of kindOrder) {
    for (const g of groups.filter((g) => g.kind === k.id)) {
      const items = g.items.filter((s) => !optional.includes(s));
      if (!items.length) continue;
      const head = g.label === k.label ? k.label : `${k.label}: ${g.label}`;
      out.push("", `## ${head}`, "", ...items.map(link));
    }
  }
  if (o.related?.length) {
    out.push(
      "",
      `## ${o.relatedTitle ?? "Related"}`,
      "",
      ...o.related.map((r) => `- [${r.title}](${r.url}): ${r.note}`),
    );
  }
  if (o.sets?.length) {
    out.push(
      "",
      "## Documentation sets",
      "",
      ...o.sets.map((s) => `- [${s.title}](${origin}${s.path}): ${s.note}`),
    );
  }
  if (optional.length) out.push("", "## Optional", "", ...optional.map(link));
  return `${out.join("\n")}\n`;
}

/** llms-full.txt from twins, for sites that do not use starlight-llms-txt: every twin in nav order. */
export function buildLlmsFull({ name, summary, twins }) {
  return `# ${name}\n\n> ${summary}\n\n${twins.map((t) => t.trim()).join("\n\n---\n\n")}\n`;
}
