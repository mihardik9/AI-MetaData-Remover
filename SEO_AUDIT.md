# Airemover production SEO audit

Baseline on 21 December 2026 IST. Scope is the public production site. Repository and Vercel project access were unavailable during this pass.

## Findings

| Surface | Verified result | Effect |
| --- | --- | --- |
| Homepage and eight requested landing pages | All returned HTTP 200 with the same 12,135-byte body, including the same title, description, H1, canonical and Open Graph URL. The canonical points to the homepage. | The initial responses offer crawlers a single page identity. |
| PDF metadata remover | The initial response is also identical to the homepage. In Chrome, the page renders its own title, heading, content and PDF tool after JavaScript runs. | Preserve the existing PDF tool and render its identity and content in the initial response. |
| Unknown URL | Returned HTTP 200 with the homepage body. | The server accepts an unknown route as a successful page. |
| Sitemap | HTTP 200, XML parsed successfully. Ten unique production URLs, including all nine deep links checked, were present. All nine deep links declare the homepage canonical in the initial HTML. | Align the sitemap with the final set of canonical routes. |
| robots.txt | HTTP 200, plain text, allows general crawling and references the production sitemap. | The endpoint works and can continue referencing the generated sitemap. |
| Existing navigation | The eight links in the fallback HTML all resolved. Their responses are covered by the duplication finding. | Retest links after choosing canonical routes and redirects. |

Deep links checked

- `/ai-metadata-remover`
- `/image-metadata-remover`
- `/exif-remover`
- `/remove-metadata-online`
- `/ai-tag-remover`
- `/ai-hyphen-remover`
- `/remove-ai-metadata`
- `/remove-ai-metadata-from-images`
- `/pdf-metadata-remover`

## Candidate route decisions

Confirm each decision against the source, current rendered content and available Search Console landing-page data before changing routes.

| Route | Candidate treatment |
| --- | --- |
| Homepage and `/ai-metadata-remover` | Use one canonical destination for the primary image-based AI metadata tool if both serve the same purpose. |
| `/image-metadata-remover` and `/exif-remover` | Keep a broad image workflow and a photo-location workflow only if each offers distinct controls or substantial guidance. |
| `/ai-hyphen-remover` | Keep the punctuation tool as a separate page. |
| `/pdf-metadata-remover` | Keep the existing PDF tool and its distinct content. |
| `/remove-ai-metadata` and `/remove-ai-metadata-from-images` | Keep a guide only when it contributes a distinct workflow, examples or troubleshooting. Redirect genuine overlaps directly to their equivalent canonical URL. |
| `/remove-metadata-online` and `/ai-tag-remover` | Check existing features and query intent before deciding whether a dedicated page adds value. |

Candidate treatments have not been applied. Production indexing, rankings, traffic and Search Console verification method remain unverified.

[Google JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) · [Google crawling and HTTP errors](https://developers.google.com/search/docs/crawling-indexing/troubleshoot-crawling-errors) · [Vercel response headers](https://vercel.com/docs/headers/response-headers)

## Development branch remediation

The repository confirms that the production Vercel configuration rewrites nearly every non-asset request to the same index file. The development build replaces the fallback with per-route React prerendering, shared client and static metadata, and a sitemap generated from the same route inventory. Vercel clean URLs serve those static files. The build emits a custom 404. The production deployment must still be validated against the Vercel edge before claiming the crawlability issue is fixed live.

The generic `/remove-metadata-online` route previously opened the same image tool as the homepage. Its useful browser-processing guidance is now on the homepage, and permanent redirect configuration retains existing inbound links. The remaining dedicated routes retain their existing guidance and tools. Site verification configuration remains subject to confirmation in Vercel and Search Console.
