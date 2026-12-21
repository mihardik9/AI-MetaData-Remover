# Changelog

## 2026-12-21 — Production baseline, no release

- Checked HTTP responses for the homepage, all eight requested landing pages, the PDF tool, robots.txt, sitemap.xml and one unrecognized path.
- Confirmed the initial responses for the deep links and unrecognized path match the homepage.
- Confirmed that the PDF and image demo controls generate downloadable files. Independently inspected one PNG and one PDF output.
- Recorded the public-page security observations, keyword intent, release gates and growth drafts.
- Development branch, code commits, application changes and preview or production deploys are pending access to the existing repository.

## Unreleased — Development branch

- Generate initial React HTML, social data, JSON-LD, sitemap and robots rules from the existing route inventory at build time.
- Configure Vercel clean URLs, a custom 404, preview noindex and a permanent redirect for the generic metadata URL. Preserve the PDF and punctuation tools.
- Add About, Privacy and a link to the existing public GitHub issue tracker.
- Add image file signature and size checks, bounded batch processing, per-file feedback, ZIP export, output-scan results and a re-encoding indicator.
- Preserve supported PNG rendering chunks and apply explicit format conversion when requested.
- Defer the PDF processing bundle until use, move to the patched Vite release and remove unused runtime dependencies from the build.

## Metadata cleanup examples

- Added one searchable guide with a downloadable synthetic GPS JPEG and walkthroughs for the existing AI PNG and PDF demos.
- Linked the guide from the tool footer and information pages.
- Verified in a local browser that the downloaded JPEG contained GPS metadata and that its cleaned output had no EXIF fields and decoded to identical pixels.
