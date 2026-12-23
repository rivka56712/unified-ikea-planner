# Unified IKEA Planner

A web-based combined room planner concept for PAX + METOD. The initial hallway project uses 166 cm width, 240 cm height, 67 cm left clearance and 100 cm right clearance.

## Catalogue integration: free hybrid architecture

IKEA does not publish a supported public developer API for its product catalogue. This project therefore does **not** scrape IKEA pages, call undocumented IKEA endpoints, or require a paid data provider.

The free hybrid design has three layers:

1. **Official verification layer:** each catalogue record can link to its IKEA Germany product page. Check article number, product status and dimensions against the current IKEA listing or a file/export IKEA makes available for your use.
2. **Local normalized snapshot:** `public/catalog.de.json` is the versioned, shareable German-market catalogue used by the app. It has a stable schema independent of any data provider.
3. **Import/provider adapter boundary:** the app imports CSV or JSON records. A future official/licensed provider can be added behind the same normalized schema without changing the 2D/3D planner.

### What works now

- Import CSV or JSON from the **Catalogue snapshot** panel.
- Search imported PAX and METOD records by name or article number.
- Add a product to the plan only when all three dimensions are present.
- Mark dimensions as verified by setting `dimensionsVerified: true`; this is an explicit provenance flag, not an automatic claim by the app.
- Export a normalized `catalog.de.json` snapshot.
- Keep a browser-local working copy; commit the exported JSON to `public/catalog.de.json` to share it across users and deployments.
- Missing dimensions remain missing. The app never infers a dimension from a product name or family.

### Import format

CSV header (UTF-8; comma-delimited; quoted cells supported):

```csv
articleNo,name,system,widthCm,heightCm,depthCm,priceEur,productUrl,imageUrl,source,dimensionsVerified
12345678,"Example PAX frame",PAX,50,236,58,80,https://www.ikea.com/de/de/p/example/,,"IKEA product page checked 2026-12-23",true
```

The example row is illustrative only; do not treat its article number, product, or price as real IKEA data.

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

There is no reliable, supported way to guarantee an always-current IKEA catalogue at zero cost without an official feed or a permitted free data source. This implementation deliberately provides a free import/export workflow rather than silently scraping IKEA or depending on a third-party free quota that may change. It does **not** provide automatic live price, stock or product-status updates. The app shows the snapshot/import timestamps and links each record back to IKEA for verification.

A future connector should implement the same normalized product schema and must document its source, terms, quota, refresh cadence and failure behavior. Keep API keys server-side; never expose them in Vite `VITE_*` variables.

## Project features

- Edit room dimensions and clearances.
- Add/remove PAX and METOD modules.
- 2D plan, front elevation and a basic Three.js 3D schematic.
- Basic width/height overflow warnings.
- Export project JSON and combined draft CSV.
- Import, search and export a Germany-focused catalogue snapshot.
- Open official IKEA Germany planner pages.

## Important limitations

This is a planning prototype, not an IKEA-certified planner. A product record is not proof that doors, hinges, frames or interior fittings are compatible. Validate actual construction dimensions, door/hinge clearances, mounting, article numbers, price and availability with IKEA Germany before purchase. IKEA planner project import is separate from product catalogue integration and is not implemented.

## Run locally

Requires Node.js 20+ (Node 22 LTS recommended).

```bash
npm install
npm run dev
npm run build
```

## Project structure

- `src/App.tsx` — editor, 2D plan/elevation, 3D schematic and exports
- `src/CatalogBrowser.tsx` — catalogue import, search and snapshot export
- `src/catalog.ts` — starter planning assumptions
- `src/types.ts` — room and module types
- `public/catalog.de.json` — shared catalogue snapshot
- `scripts/validate-catalog.mjs` — schema and data-quality validation
- `.github/workflows/refresh-catalog.yml` — manual snapshot validation workflow
