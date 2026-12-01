# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-11-30

### Added

- Markdown twins at `/PATH.md` (`twinPath`, `twinBody`, `writeTwins`, `readPages`).
- `Head.astro` with `<link rel="alternate" type="text/markdown">` and `alternateHref`.
- `buildLlmsTxt` (grouped page links, related links, documentation sets, Optional) and `buildLlmsFull`.
- `starlight-llms-postbuild` command with a nav check.
- Optional next-steps pattern: `rehypeNextSteps` and `checkNextSteps` with configurable headings.
- `checkKinds` for page kinds.
