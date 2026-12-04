# Cross-population PRS

A static companion resource for the review **Methodological evaluation and guidance for selecting cross-population polygenic risk score prediction methods**.

Browse method families, compare data requirements, inspect study-specific evidence, and access original publications and software. The catalog reflects the supplied review snapshot (literature cutoff: 23 November 2026). Website source checks are dated separately.

No build tools or server dependencies are required. Serve this directory with any static server. GitHub Pages serves the main branch root.

The review and supplementary tables are the source for method descriptions and study-specific findings. Metadata and software availability checks do not imply an independent reproduction of published results. No clinical prediction service is provided.

Raw manuscript files and local verification caches are not included in this repository.

## Version 2.0

- Interactive eligibility gates separate target model training, target tuning, source individual data, upstream weights, ancestry representation and auxiliary resources.
- Practical ordering is transparent and is not an accuracy ranking. Three worked cases can populate the guide; three-way settings requiring implementation confirmation remain conditional.
- Directory filters and the guide preserve their settings in the URL. Exports reflect the current subset.
- Comparison covers all seven manuscript dimensions and study context, with presets, sticky headings, highlighted differences, CSV and Markdown exports.
- Full-name matching against Table S4 produces 15 methods with benchmark records and 53 without. Base methods, plus variants and auto/tune variants are not conflated.
- Checklists save locally in the browser and export to Markdown or text. Citation controls retain manuscript-under-revision status and do not assert a final DOI.
- The five-by-seven mechanism matrix, source notes, and unavailable-code labels distinguish review interpretation from empirical evidence.

## Reproducible checks and offline build

Run the independent gate/coverage regression suite with Node: node tests/decision.test.cjs.
Run public link checks with Python: python scripts/check_links.py. The report distinguishes confirmed 404/410 responses from blocked, timed-out or rate-limited requests. The known pSSL source is displayed as unavailable and checked separately.

The GitHub workflow checks the catalog on pushes and pull requests, and audits external links every Monday at 02:30 UTC or on manual dispatch. Reports are retained as workflow artifacts; no issue is posted automatically.

To create a standalone HTML using Python with Pillow and lxml installed:

    python scripts/export_offline.py --output /path/to/Cross-population-PRS.html

The packager embeds fonts, data, pages and shared WebP assets. It caches font downloads in the ignored .cache folder. Offline figures are at most 1800 pixels on the longer edge; original-resolution PNG downloads remain available from the public site. External paper/software links require connectivity; local browsing, filtering, comparisons, checklists and exports do not.

Contributions enter through the repository's issue forms and require curator review. The current literature cutoff remains 23 November 2026 until an explicitly curated update.
