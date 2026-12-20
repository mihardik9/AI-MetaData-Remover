# Airemover security and privacy review

21 December 2026 IST. Public production baseline. The source, dependency graph and Vercel project settings were unavailable.

- The checked production HTTPS responses included Strict-Transport-Security. The sampled homepage and tool responses lacked Content-Security-Policy, X-Content-Type-Options, Referrer-Policy and X-Frame-Options in their received headers.
- Initial HTML referenced third-party analytics, advertising and font endpoints. The PDFs and images used in the demo were synthetic built-in files. No request capture during processing was performed, so file-local processing remains to be verified.
- A raw homepage inspection found no verification meta tag with a name ending in `verification`. Verification may use DNS, an HTML file or another method. Preserve the established method after confirming it.
- The downloaded demo PNG and PDF passed the scoped output checks in TEST_REPORT.md. These checks do not establish general parser safety, format coverage or resistance to resource exhaustion.

## Source and preview checks pending

Review dependency lockfiles and client environment variables. Confirm that no credential enters client bundles, logs or published diffs. Validate signatures, lengths and resource limits before parsing. For supported formats add representative malformed, truncated and large benign fixtures. Treat extracted metadata as text in the UI and preserve request bounds, orientation and color behavior when moving parsing into workers.

Inventory actual network requests in a clean session before and during processing. Compare URL, method and payload behavior and check whether filenames or metadata leave device memory. When preview is available, exercise a compatible report-only CSP across tool selection, demos, file selection, downloads, analytics and ads before enforcing it. Confirm each intended security and preview indexing header from the preview response.

## Development checks

The source uses browser File and Blob APIs for file input and downloads, a browser-only image and PDF parser, and analytics page-view events. The source scan found no active Gemini API integration or hard-coded private API token. Google Analytics and AdSense public identifiers remain configured. The deployment's environment variables and account configuration were outside the review.

Initial Bun audit reported 12 advisories, including two critical advisory entries. The development branch removes unused Express, Gemini and dotenv dependencies, updates Vite to 6.4.6 and applies compatible lockfile updates for semver and source-map-js. See TEST_REPORT.md for the final audit outcome. The production copy is still on its previous deployment.

Image selection checks file signatures, per-file and batch byte limits, and dimensions after browser decoding. PNG parsing uses unsigned bounded lengths. The PDF UI rejects files over 50 MB. These measures reduce common failure modes. They do not constitute sandboxing or a complete defense against decompression and parser resource exhaustion. CSP rollout and worker isolation remain open. The branch adds `nosniff` and `strict-origin-when-cross-origin` Vercel headers.
