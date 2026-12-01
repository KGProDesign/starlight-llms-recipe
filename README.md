# starlight-llms-recipe

Make any [Starlight](https://starlight.astro.build/) docs site easy for AI tools to read: a raw Markdown copy of every
page, a link to it in every page's head, and an `llms.txt` that lists those copies grouped the way your sidebar is.

## What you get

- **Markdown twins.** The page at `/guides/setup/` gets its source at `/guides/setup.md`, and the home page at
  `/index.md`. A twin is `# TITLE`, `> DESCRIPTION`, then the page body without front matter or HTML comments.
  Root-relative links in a twin point at the other twins.
- **An alternate link.** Every page's head gets `<link rel="alternate" type="text/markdown" href="/PATH.md">`.
- **`llms.txt`** in the [llms.txt](https://llmstxt.org/) shape: your project name as the H1, a one-line summary,
  a short list of facts, then one section per sidebar group linking each page's twin with its description, and
  optional "Related", "Documentation sets" and "Optional" sections.
- **`llms-full.txt`** (optional, `--full`): every twin in one file, for sites that do not use
  [starlight-llms-txt](https://github.com/delucis/starlight-llms-txt). It works beside that plugin too: run without
  `--full` and keep its `llms-full.txt` and `llms-small.txt`.
- **Page kinds** (optional): `checkKinds` makes sure every page declares a kind (for example Start here, How-to
  guides, Reference, Explanations) and sits in a sidebar group of the same kind.
- **Next steps** (optional): see below.

No runtime dependencies.

## Requirements

- Node 22 or later.
- Astro 7 or later and Starlight 0.41 or later (peer dependencies).
- Pages written as `.md` with `title` and `description` in front matter.

## Install

Copy `src/` into your site (for example as `vendor/starlight-llms-recipe/src/`), or install from git:

```sh
npm i -D github:KGProDesign/starlight-llms-recipe#v1.0.0
```

## Recipe

1. **Head override.** Create `src/components/Head.astro` that renders this package's `src/Head.astro` (or copy
   it), and register it:

   ```js
   // astro.config.mjs
   starlight({ components: { Head: "./src/components/Head.astro" } })
   ```

2. **Config.** Create `llms.config.mjs`. Keep your sidebar groups in one file and import them here and in
   `astro.config.mjs`, so the sidebar and `llms.txt` never disagree.

   ```js
   export default {
     name: "My Tool",
     summary: "My Tool deploys things.",
     details: ["Install with npm.", "Every command takes --json."],
     origin: "https://docs.example.com",
     kinds: [{ id: "start", label: "Start here" }, { id: "how-to", label: "How-to guides" }],
     groups: [
       { kind: "start", label: "Start here", items: ["index", "install"] },
       { kind: "how-to", label: "Deploy", items: ["deploy", "rollback"] },
     ],
     optional: ["faq"],
     sets: [{ title: "Complete docs", path: "/llms-full.txt", note: "every page in one file" }],
   };
   ```

3. **Postbuild.** Run it after `astro build`:

   ```json
   "build": "astro build && starlight-llms-postbuild --config llms.config.mjs"
   ```

   It exits 1 when a sidebar slug has no page, or a page is missing from the sidebar.

To call the pieces yourself, import `writeTwins` and `twinPath` from `./twins`, `buildLlmsTxt` and `buildLlmsFull`
from `./llms-txt`, and `checkKinds` from `./kinds`.

## Optional: next steps on every page

A page that ends with what to do next is easier for an AI to follow. The pattern: the last two H2 sections of every
page are a step for the person and a command to run.

~~~md
## Next step for your human

Approve the draft before it goes live.

## Next command

```sh
mycli deploy --json
```
~~~

- `rehypeNextSteps({ headings })` (from `./next-steps`) wraps those sections in `<section class="next-steps">` for
  styling. Add it to `markdown.rehypePlugins`.
- `checkNextSteps(markdown, { headings, commandPattern })` returns the problems with one page: the headings are
  missing or out of order, the first section is empty, or (when you pass `commandPattern`) the command block does
  not start with your CLI.

The heading names default to "Next step for your human" and "Next command"; pass your own.

## Live example

https://docs.sitepage.app/llms.txt

## License

MIT.

Made by KG ProDesign, who run [SitePage](https://sitepage.app).
