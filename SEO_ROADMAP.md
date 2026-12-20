# Airemover SEO and product roadmap

Updated 21 December 2026 IST. Additional budget ₹0. The production audit and demo checks are complete. Implementation requires the existing source and a writable development branch.

## Stage 1 — Serve correct HTML and status codes

1. Inspect the framework, build and Vercel routes. Record the starting commit, create a development branch and inventory the existing UI routes, verification files and tags.
2. Define one canonical route inventory. Build initial HTML for distinct existing pages using the framework's static or server rendering support. Derive canonical, title, description, social metadata, breadcrumbs, links and sitemap from the same inventory.
3. Match supported routes explicitly. Return a branded HTTP 404 for unknown URLs. Add permanent single-hop redirects for confirmed equivalents and link to canonical destinations.
4. Preserve verification configuration. Verify the preview's noindex header against the actual hostname and confirm production pages remain crawlable.
5. Validate the build, direct requests, browser navigation and all three existing tools on preview. Record deploy IDs and exact results.

## Stage 2 — Product behavior and trust

- Inspect the existing image and PDF pipelines, demo data, viewer and output checks before changing them. Confirm support and limits per file format.
- Prioritize before-and-after metadata inspection, multi-file processing and ZIP export when absent. Use bounded per-file worker jobs for expensive parsing and report partial batch failures by file.
- Test PNG, JPEG and WebP orientation, alpha, color profiles and image integrity. Compare compressed image data for paths advertised as lossless and identify conversion paths that re-encode.
- Test PDF metadata handling against independent parser output. Define support separately for DOCX, offline use, audio and video after assessing file-parser limits and viable browser-only dependencies.
- Write About, Contact, Privacy, Terms, security, supported-formats, limitations and FAQ content using verified capabilities and owner-supplied contact details. Describe ads, analytics, standard traffic and file processing separately.
- Cover keyboard navigation, drop zones, screen reader progress, mobile layouts and download states in the preview.

## Stage 3 — Security and performance

- Check dependency lockfiles, supported releases and exposed configuration. Add input bounds and fail safely on unsupported or malformed file variants.
- Inventory network destinations and test a report-only CSP before enforcing a compatible policy. Compare performance with the production configuration, including ads and analytics.
- Measure Lighthouse SEO 95–100, accessibility at least 95 and performance at least 90 as targets. Measure LCP at most 2.5 s, CLS at most 0.1 and INP at most 200 ms as targets. Record test conditions and distinguish lab readings from field data.
- Compare Search Console impressions, clicks, average position and indexed canonical after release. Keep unmeasured cells blank or mark them unknown.

## Stage 4 — Content and organic growth

Publish the initial guide set with real file samples and reproducible steps. Cover ComfyUI workflows, Stable Diffusion prompts, PNG versus JPEG, EXIF and GPS, verification, browser versus server handling, social sharing and PDF privacy. A PDF metadata guide should explain the separate risks posed by document text, comments, attachments and revisions. Add links to an existing tool where it carries out the demonstrated task.

### Outreach draft for tutorial maintainers

Subject — An example for your guide to sharing ComfyUI images

Hi [Name],

Your tutorial on [specific topic] helps readers share renders from ComfyUI. Many exported PNGs also carry workflow or prompt data. Airemover has a browser demo that shows a detected prompt, lets readers download the processed PNG and gives them an output they can inspect.

If you're updating that section, here's the tool for review. I can also share a small independently checked sample with the metadata fields documented.

https://airemover.online/

Hardik

### Product Hunt draft

**Name** Airemover
**Tagline** Inspect and remove hidden metadata from images and PDFs
**Description** Airemover brings image and PDF metadata cleanup into a browser tool. Explore sample files, review the detected metadata and download a cleaned copy. The image demo shows embedded generation details. The PDF demo shows document properties such as author and title.

### GitHub README draft

Airemover is a web application for inspecting and removing selected metadata from image and PDF files. It also includes a punctuation utility. The production site is [airemover.online](https://airemover.online/).

Document the supported Node version and actual dependency, development, build and test commands once the repository is available. List formats and unsupported cases by processing mode. Include independent fixture verification and the Vercel preview release checks. Replace all draft capability statements with verified behavior before publication.

Outreach and launch drafts remain unpublished.

## Development status

The local branch implements stages of static rendering, canonical routing, About and Privacy content, output verification, bounded bulk image processing and ZIP export. Branch creation on GitHub returned HTTP 403 because the repository has not been granted to the connector. See TEST_REPORT.md for executed checks.

Before release, verify a Vercel preview's response codes, redirect, sitemap and noindex header. Check production Search Console verification and submit the sitemap once deployed. Remaining product work includes orientation-specific handling, independent animated and color-profile fixtures, worker-based processing, DOCX, offline operation, and evaluation of audio and video processing. Terms and a private contact channel remain pending. Product Hunt and outreach drafts are retained above and remain unpublished.
