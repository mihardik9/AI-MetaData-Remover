# Airemover test report

21 December 2026 IST. Production public baseline.

| Check | Observation |
| --- | --- |
| Initial HTML | The homepage, nine known deep links and one unrecognized path returned HTTP 200 and byte-identical 12,135-byte HTML. One EXIF route request using the Googlebot user-agent also matched. This user-agent request does not represent a verified Google crawl. |
| Canonical | All checked HTML declared `https://airemover.online/`. |
| Sitemap and robots | XML parsed, with ten unique same-origin URLs. robots.txt referenced the sitemap. |
| Existing image demo | Selected the Stable Diffusion SDXL sample. The UI reported six removed chunks and zero remaining AI tags, then downloaded a PNG. |
| Independent PNG output | Pillow decoded a 640 × 640 RGBA PNG. A separate chunk scan validated chunk boundaries and CRCs and found IHDR, IDAT and IEND only. No PNG text, EXIF or C2PA chunks were present in this sample. |
| Existing PDF demo | Selected the built-in confidential sample. The UI reported 16 removed entries, zero remaining tags and one page, then downloaded a PDF. |
| Independent PDF output | pypdf strict mode read one page with extractable text. The output had no populated document Info, no catalog XMP, and no `/PieceInfo` or `/Metadata` keys in the inspected generation-zero indirect dictionaries. |
| Asset and advertising references | Initial HTML referenced Google Analytics, Google AdSense, Google Fonts and a first-party module. |

Both demo checks used built-in samples. No personal files were selected. The independent output checks cover the downloaded files only. Source-level verification, full network capture during processing, original-versus-output pixel and layout comparison, production build, preview test, keyboard and mobile regression checks, dependency analysis, Lighthouse and field metrics are pending.

## Development checkout

Base source was GitHub main commit `098955d7f912779317e364684a1ff7f62066b5b4`. Local testing used the existing Bun lockfile and Node 24.

| Check | Result |
| --- | --- |
| Production build and TypeScript | Both completed successfully. |
| Static HTML | Eleven canonical pages had unique titles, descriptions and H1s. The sitemap and robots reference agreed. Every internal anchor in the generated page HTML resolved to an emitted route. Open Graph URLs and expected schema types were valid. |
| Preview build | All 12 generated HTML documents, including 404.html, contained noindex. This was a local build with VERCEL_ENV=preview. |
| HTTP and hydration | Local Chromium smoke tests covered the 11 routes with JS disabled, the custom 404 and redirect via a local server that read the Vercel settings, hydration and theme toggling at a mobile viewport, tool navigation and the privacy page. Actual Vercel HTTP behavior remains pending a remote preview. |
| Image processing | A Stable Diffusion demo PNG decoded as 640 × 640 RGBA and reported zero detected output metadata entries. Explicit JPEG conversion downloaded a valid JPEG and reported re-encoding. Invalid image input returned a visible error. |
| Batch processing | Two PNGs and an invalid file produced two valid RGBA PNGs with the expected pixel values in the ZIP and an error for the invalid file. Duplicate filenames received distinct archive names. |
| PDF processing | The demo produced a readable one-page PDF. An independent strict parse found no populated Info properties and no catalog XMP. |
| Browser network checks | The test recorded third-party request attempts and blocked external traffic. Google Fonts, Analytics and AdSense endpoints were observed. The download checks do not establish how every third-party configuration behaves in a live deployment. |
| Dependency audit | Final Bun audit reported no known vulnerabilities across 184 checked packages. |
| Bundle | The current entry JavaScript is 409.72 kB minified, 115.49 kB gzip, versus 844.71 kB minified and 296.50 kB gzip in the earlier unsplit build. PDF and ZIP processing load separately when requested. |

Vercel previews, production HTTP responses after release, Lighthouse, field Core Web Vitals and Search Console remain unverified. GitHub refused branch creation with HTTP 403. The tested changes are local.
