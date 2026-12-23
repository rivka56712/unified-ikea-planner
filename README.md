# Unified IKEA Planner

A combined 2D/3D room planner prototype for IKEA PAX and METOD systems. The starter hallway project uses 166 cm width, 240 cm height, 67 cm left clearance and 100 cm right clearance.

## Catalogue integration: free hybrid setup

IKEA does not publish a supported public developer API for its product catalogue. This project therefore does **not** scrape IKEA pages, call undocumented IKEA endpoints, or require a paid data provider.

The free hybrid design has three layers:

1. **Official verification layer:** each catalogue record links to its IKEA Germany product page. Verify article number, product status and dimensions against the current IKEA listing.
2. **Local normalized snapshot:** `public/catalog.de.json` is the versioned German-market catalogue used by the app.
3. **Import/provider boundary:** import CSV or JSON records. A future official or licensed provider can use the same schema without changing the planner.

### What works now

- Import CSV or JSON from the Catalogue snapshot panel.
- Search imported PAX and METOD records by name or article number.
- Add a product to the plan only when all three dimensions are supplied.
- Mark dimensions as verified with `dimensionsVerified: true`; this is an explicit provenance flag, not an automatic claim.
- Export a normalized `catalog.de.json` snapshot.
- Keep a browser-local working copy; commit the exported JSON to `public/catalog.de.json` to share it across users and deployments.
- Missing dimensions remain missing and are never inferred from product names or families.

### Seed catalogue included

The committed starter snapshot contains three records checked against IKEA Germany product pages on 2026-12-23:

- **PAX frame**, article 904.582.21 — listing dimensions 49.8 × 236.4 × 58 cm; listed at €80 at check time.
- **KOMPLEMENT clothes rail**, article 902.568.93 — 50 cm variant; geometry is incomplete, so it is searchable but cannot be added as a 3D block; listed at €5 at check time.
- **METOD base cabinet**, article 502.056.26 — 60 × 80 × 60 cm; listed at €29 at check time.

These are a small working seed, not a complete catalogue. Prices are dated snapshots and can change. Product pages: [PAX 904.582.21](https://www.ikea.com/de/de/p/pax-korpus-kleiderschrank-weiss-90458221/), [KOMPLEMENT 902.568.93](https://www.ikea.com/de/de/p/komplement-kleiderstange-weiss-90256893/), [METOD 502.056.26](https://www.ikea.com/de/de/p/metod-unterschrank-weiss-50205626/).

### Import format

CSV header (UTF-8; comma-delimited; quoted cells supported):

```csv
articleNo,name,system,widthCm,heightCm,depthCm,priceEur,productUrl,imageUrl,source,dimensionsVerified
12345678,"Example PAX frame",PAX,50,236,58,80,https://www.ikea.com/de/de/p/example/,"","Illustrative only",false
```

The example row is illustrative only; its article number, product and price are not real IKEA data.

Equivalent JSON:

```json
{
  "schemaVersion": 1,
  "market": "DE",
  "currency": "EUR",
  "provider": "Manual import",
  "fetchedAt": null,
  "products": [
    {
      "articleNo": "YOUR-ARTICLE-NUMBER",
      "name": "Product name",
      "system": "PAX",
      "widthCm": 50,
      "heightCm": 236,
      "depthCm": 58,
      "productUrl": "https://www.ikea.com/de/de/",
      "source": "Source and check date",
      "dimensionsVerified": false
    }
  ]
}
```

Allowed `system` values are `PAX` and `METOD`. Prices are optional and should be treated as dated snapshots, not live prices. Do not copy images or catalogue data unless the source permits that use.

### Important free-tier limitation

There is no reliable, supported way to guarantee an always-current IKEA catalogue at zero cost without an official feed or a permitted free data source. This implementation deliberately provides a free import/export workflow rather than silently scraping IKEA or depending on a third-party quota that may change. It does **not** provide automatic live price, stock or product-status updates. The app displays snapshot/import timestamps and links each record back to IKEA for verification.

A future connector must document its source, terms, quota, refresh cadence and failure behavior. Keep API keys server-side; never expose them in Vite `VITE_*` variables.

## Features

- Edit room dimensions and clearances.
- Add/remove PAX and METOD modules.
- 2D plan, front elevation and a basic Three.js 3D schematic.
- Basic width/height overflow warnings.
- Import, search and export a Germany-focused catalogue snapshot.
- Export project JSON and a combined draft CSV.
- Open official IKEA Germany planner pages.

## Run locally

Requires Node.js 20+ (Node 22 LTS recommended).

```bash
npm install
npm run dev
npm run build
npm run catalog:validate
```

## Project structure

- `src/App.tsx` — editor, 2D plan/elevation, 3D schematic and exports
- `src/CatalogBrowser.tsx` — catalogue import, search and snapshot export
- `src/catalog.ts` — editable PAX/METOD planning assumptions
- `src/types.ts` — room and module types
- `public/catalog.de.json` — normalized German-market catalogue snapshot
- `scripts/validate-catalog.mjs` — schema and data-quality validation
- `.github/workflows/refresh-catalog.yml` — catalogue validation and production build

## IKEA planner hand-off

The application opens the official PAX and METOD planner pages, but does not automatically import a room design into IKEA's planners. Planner project import is separate from product catalogue integration and is not implemented.

## Licence and source

The project is not affiliated with or endorsed by IKEA. Verify the applicable IKEA Germany terms before automating access to IKEA content.
