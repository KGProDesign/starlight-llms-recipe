// Optional "next steps" pattern: every page ends with two H2 sections, by default "Next step for your human" and
// "Next command". rehypeNextSteps wraps them in <section class="next-steps">; checkNextSteps finds pages that
// lack them. Heading names and the command pattern are options.

export const DEFAULT_HEADINGS = ["Next step for your human", "Next command"];

const text = (node) =>
  node.type === "text" ? node.value : (node.children ?? []).map(text).join("");

// Starlight wraps headings in <div class="sl-heading-wrapper">; look through it.
function h2Text(node) {
  if (node.type !== "element") return null;
  if (node.tagName === "h2") return text(node).trim();
  const cls = [].concat(node.properties?.className ?? []);
  if (node.tagName === "div" && cls.includes("sl-heading-wrapper")) {
    const h = (node.children ?? []).find((c) => c.type === "element" && c.tagName === "h2");
    return h ? text(h).trim() : null;
  }
  return null;
}

/** Rehype plugin: wrap the first heading and everything after it in a section. No match: tree unchanged. */
export function rehypeNextSteps({
  headings = DEFAULT_HEADINGS,
  className = "next-steps",
  label = "Next steps",
} = {}) {
  return (tree) => {
    const kids = tree.children;
    const first = kids.findIndex((n) => h2Text(n) === headings[0]);
    if (first < 0) return;
    tree.children = [
      ...kids.slice(0, first),
      {
        type: "element",
        tagName: "section",
        properties: { className: [className], ariaLabel: label },
        children: kids.slice(first),
      },
    ];
  };
}

/** H2 headings of a Markdown body, outside fenced code. */
export function h2s(markdown) {
  const out = [];
  let fence = null;
  for (const line of markdown.split("\n")) {
    const f = line.match(/^(```+|~~~+)/);
    if (f) fence = fence ? (line.startsWith(fence) ? null : fence) : f[1];
    else if (!fence && line.startsWith("## ")) out.push(line.slice(3).trim());
  }
  return out;
}

/**
 * Problems with a page's next steps: the last two H2s must be `headings` in order; the first section holds
 * 1 to `maxHuman` characters of text; with `commandPattern`, the second holds a fenced block whose first line
 * matches it. Returns an array of strings (empty when fine).
 */
export function checkNextSteps(
  markdown,
  { headings = DEFAULT_HEADINGS, commandPattern, maxHuman = 400 } = {},
) {
  const problems = [];
  const hs = h2s(markdown);
  if (hs.slice(-2).join("\n") !== headings.join("\n")) {
    problems.push(`last two H2 headings must be "${headings[0]}" then "${headings[1]}"`);
    return problems;
  }
  const i1 = markdown.lastIndexOf(`\n## ${headings[0]}`);
  const i2 = markdown.lastIndexOf(`\n## ${headings[1]}`);
  const human = markdown.slice(i1 + headings[0].length + 4, i2).trim();
  if (!human || human.length > maxHuman)
    problems.push(`"${headings[0]}" must hold 1 to ${maxHuman} characters`);
  if (commandPattern) {
    const cmd = markdown.slice(i2 + headings[1].length + 4);
    const fence = cmd.match(/^(```+|~~~+)[^\n]*\n([^\n]*)/m);
    if (!fence || !commandPattern.test(fence[2])) {
      problems.push(
        `"${headings[1]}" needs a fenced block whose first line matches ${commandPattern}`,
      );
    }
  }
  return problems;
}
