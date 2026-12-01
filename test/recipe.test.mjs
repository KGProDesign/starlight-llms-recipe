import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkKinds } from "../src/kinds.mjs";
import { buildLlmsFull, buildLlmsTxt } from "../src/llms-txt.mjs";
import { checkNextSteps, rehypeNextSteps } from "../src/next-steps.mjs";
import { navProblems, run } from "../src/postbuild.mjs";
import { alternateHref, splitFrontMatter, twinBody, twinPath } from "../src/twins.mjs";

test("twin paths: home and nested", () => {
  assert.equal(twinPath("index"), "index.md");
  assert.equal(twinPath(""), "index.md");
  assert.equal(twinPath("guides/setup"), "guides/setup.md");
  assert.equal(alternateHref(""), "/index.md");
  assert.equal(alternateHref("guides/setup"), "/guides/setup.md");
});

test("twin body: title, description, body without front matter or comments", () => {
  const { data, body } = splitFrontMatter(
    '---\ntitle: "Set up"\ndescription: How to set up.\n---\n\nHello <!-- x -->\n',
  );
  assert.equal(data.title, "Set up");
  assert.equal(twinBody({ ...data, body }), "# Set up\n\n> How to set up.\n\nHello\n");
});

test("twin body: root links point at twins when origin is given", () => {
  const t = twinBody(
    { title: "T", description: "D", body: "See [a](/guides/a/) and [home](/) and [f](/llms.txt)." },
    { origin: "https://x.dev" },
  );
  assert.match(t, /\(https:\/\/x\.dev\/guides\/a\.md\)/);
  assert.match(t, /\(https:\/\/x\.dev\/index\.md\)/);
  assert.match(t, /\(https:\/\/x\.dev\/llms\.txt\)/);
});

const kinds = [
  { id: "start", label: "Start here" },
  { id: "how-to", label: "How-to guides" },
];
const groups = [
  { kind: "start", label: "Start here", items: ["index"] },
  { kind: "how-to", label: "Set up", items: ["setup", "faq"] },
];
const pages = new Map([
  ["index", { title: "Home", description: "The home page" }],
  ["setup", { title: "Set up", description: "Install it" }],
  ["faq", { title: "FAQ", description: "Questions" }],
]);

test("llms.txt shape: H1, summary, details before the first H2, one H2 per group, Optional", () => {
  const txt = buildLlmsTxt({
    name: "Tool",
    summary: "A tool.",
    details: ["one", "two"],
    kinds,
    groups,
    optional: ["faq"],
    origin: "https://x.dev",
    pages,
    related: [{ title: "Other", url: "https://y.dev/llms.txt", note: "more" }],
    sets: [{ title: "Full", path: "/llms-full.txt", note: "all" }],
  });
  const lines = txt.split("\n");
  assert.equal(lines[0], "# Tool");
  assert.equal(lines.filter(Boolean)[1], "> A tool.");
  const firstH2 = lines.findIndex((l) => l.startsWith("## "));
  assert.ok(lines.indexOf("- two") < firstH2);
  const h2 = lines.filter((l) => l.startsWith("## "));
  assert.deepEqual(h2, [
    "## Start here",
    "## How-to guides: Set up",
    "## Related",
    "## Documentation sets",
    "## Optional",
  ]);
  assert.match(txt, /- \[Set up\]\(https:\/\/x\.dev\/setup\.md\): Install it/);
  assert.match(txt, /## Optional\n\n- \[FAQ\]\(https:\/\/x\.dev\/faq\.md\)/);
});

test("llms-full concatenates twins", () => {
  const full = buildLlmsFull({ name: "Tool", summary: "A tool.", twins: ["# A\n", "# B\n"] });
  assert.equal(full, "# Tool\n\n> A tool.\n\n# A\n\n---\n\n# B\n");
});

test("next steps: default headings, custom headings, pattern on and off", () => {
  const good =
    "Body\n\n## Next step for your human\n\nDo it.\n\n## Next command\n\n```sh\nmycli go\n```\n";
  assert.deepEqual(checkNextSteps(good, { commandPattern: /^mycli / }), []);
  assert.equal(checkNextSteps(good, { commandPattern: /^othercli / }).length, 1);
  const swapped =
    "## Next command\n\n```sh\nmycli go\n```\n\n## Next step for your human\n\nDo it.\n";
  assert.equal(checkNextSteps(swapped).length, 1);
  const custom = "## Then\n\nRead on.\n\n## Run\n\n```sh\nanything\n```\n";
  assert.deepEqual(checkNextSteps(custom, { headings: ["Then", "Run"] }), []);
  assert.equal(checkNextSteps("No steps here.\n").length, 1);
  assert.deepEqual(
    checkNextSteps("## Next step for your human\n\nx\n\n## Next command\n\nnone\n"),
    [],
  );
});

test("next steps: headings inside code fences are ignored", () => {
  const md =
    "```md\n## Next command\n```\n\n## Next step for your human\n\nx\n\n## Next command\n\n```sh\nmycli\n```\n";
  assert.deepEqual(checkNextSteps(md), []);
});

test("rehypeNextSteps wraps the pair, also inside Starlight's heading wrapper", () => {
  const h2 = (t) => ({
    type: "element",
    tagName: "h2",
    properties: {},
    children: [{ type: "text", value: t }],
  });
  const wrap = (t) => ({
    type: "element",
    tagName: "div",
    properties: { className: ["sl-heading-wrapper"] },
    children: [h2(t)],
  });
  const p = { type: "element", tagName: "p", properties: {}, children: [] };
  const tree = {
    type: "root",
    children: [p, wrap("Next step for your human"), p, h2("Next command"), p],
  };
  rehypeNextSteps()(tree);
  assert.equal(tree.children.length, 2);
  assert.equal(tree.children[1].tagName, "section");
  assert.deepEqual(tree.children[1].properties.className, ["next-steps"]);
  const none = { type: "root", children: [p] };
  rehypeNextSteps()(none);
  assert.equal(none.children.length, 1);
});

test("kinds: missing, unknown, differs from group, clean", () => {
  const ks = [{ id: "start" }, { id: "how-to" }];
  const gs = [
    { kind: "start", items: ["index"] },
    { kind: "how-to", items: ["setup"] },
  ];
  assert.deepEqual(
    checkKinds({
      pages: [
        { slug: "index", kind: "start" },
        { slug: "setup", kind: "how-to" },
      ],
      groups: gs,
      kinds: ks,
    }),
    [],
  );
  assert.deepEqual(checkKinds({ pages: [{ slug: "setup" }], groups: gs, kinds: ks }), [
    "setup: no kind",
  ]);
  assert.deepEqual(
    checkKinds({ pages: [{ slug: "setup", kind: "tutorial" }], groups: gs, kinds: ks }),
    ["setup: unknown kind tutorial"],
  );
  assert.deepEqual(
    checkKinds({ pages: [{ slug: "setup", kind: "start" }], groups: gs, kinds: ks }),
    ["setup: kind start but listed under how-to"],
  );
  assert.equal(
    checkKinds({ pages: [], groups: [{ kind: "nope", label: "X", items: [] }], kinds: ks }).length,
    1,
  );
});

test("postbuild: writes twins and llms.txt; nav mismatches fail", () => {
  const dir = mkdtempSync(join(tmpdir(), "recipe-"));
  const content = join(dir, "content");
  const dist = join(dir, "dist");
  mkdirSync(join(content, "guides"), { recursive: true });
  mkdirSync(dist);
  writeFileSync(join(content, "index.md"), "---\ntitle: Home\ndescription: Start\n---\nHi\n");
  writeFileSync(
    join(content, "guides", "a.md"),
    "---\ntitle: A\ndescription: About A\n---\nA body\n",
  );
  const config = {
    name: "Tool",
    summary: "S",
    kinds: [{ id: "start", label: "Start" }],
    groups: [{ kind: "start", label: "Start", items: ["index", "guides/a"] }],
    origin: "https://x.dev",
  };
  assert.equal(run({ config, contentDir: content, distDir: dist, full: true }), 2);
  assert.equal(readFileSync(join(dist, "guides", "a.md"), "utf8"), "# A\n\n> About A\n\nA body\n");
  assert.match(readFileSync(join(dist, "llms.txt"), "utf8"), /^# Tool\n/);
  assert.match(readFileSync(join(dist, "llms-full.txt"), "utf8"), /# Home[\s\S]*# A/);
  assert.deepEqual(navProblems([{ slug: "index" }, { slug: "x" }], config.groups), [
    "guides/a: in nav but has no page",
    "x: page is not in nav",
  ]);
});
