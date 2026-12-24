# Unified IKEA Planner

A general-purpose room and area planner prototype. Create a named space, choose its type, edit its dimensions and place PAX / METOD modules in a shared 2D and 3D concept model. The starter space is a neutral example; its dimensions are editable test values, not product constraints or recommended room dimensions.

The data model is deliberately separated into a **space** (name, type and geometry) and **items** (positioned products/modules). The current editor handles one rectangular space per project. A selected part of a larger room can be modelled as a custom space by entering that area's dimensions.

## Current planning scope

- Space types: bedroom, kitchen, living room, hallway, office, utility room, walk-in wardrobe and custom space / zone.
- Editable width, depth / length and height.
- Add/remove PAX and METOD modules; position each item with X and Z coordinates and edit its dimensions.
- Shared 2D plan, front elevation and 3D schematic.
- Basic boundary checks against the space dimensions.
- Export a project JSON with a `spaces` collection and a combined draft CSV.
- Catalogue data remains independent of room type and geometry.

## Catalogue integration: free hybrid setup

IKEA does not publish a supported public developer API for its product catalogue. The repository now includes a **conservative public-page scraper** for IKEA Germany's PAX and METOD category and product pages. It does not call undocumented JSON APIs or bypass access controls. The scraper checks `robots.txt` before requesting category pages, uses a low request rate, records source URLs and dates, and refuses to replace the snapshot if too few products are parsed.

The free hybrid design has four layers:

1. **Public-page discovery:** category pages identify current product listings; individual product pages provide structured product details where available.
2. **Local normalized snapshot:** `public/catalog.de.json` is the versioned German-market catalogue used by the app.
3. **Manual import/provider boundary:** CSV or JSON imports remain supported. A future official or licensed provider can use the same schema.
4. **Provenance and validation:** records retain article numbers, source URLs, scrape dates and only dimensions/prices actually extracted from the product page.

### What works now

- Import CSV or JSON from the Catalogue snapshot panel.
- Run `npm run catalog:scrape` to refresh the PAX/METOD snapshot from public IKEA Germany category/product pages.
- GitHub Actions runs the refresh weekly (Monday) and can also be started manually from the Actions tab. A successful changed snapshot is committed to `public/catalog.de.json` and triggers the Pages deployment.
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

### Important limitations

This is a best-effort snapshot scraper, not a guaranteed complete feed or official IKEA integration. IKEA may change its page structure, block automated requests, or restrict access under its terms. The workflow fails rather than silently replacing the snapshot when it cannot collect a minimally useful set of products. Prices and product status are snapshots, not live quotes; stock and store availability are not collected. Dimensions are only marked verified when three dimensions are actually parsed from the product listing. Always verify product details on IKEA before ordering.

A future connector must document its source, terms, quota, refresh cadence and failure behavior. Keep API keys server-side; never expose them in Vite `VITE_*` variables.

## Roadmap (not implemented yet)

- Multiple spaces / rooms within one project and saved named zones within a room.
- L-shaped and arbitrary polygon boundaries.
- Doors, windows, opening direction and clearance zones.
- Obstacles and building features such as radiators, pillars, stairs and sloped ceilings.
- Generic furniture, fixtures and user-defined objects beyond PAX / METOD.
- Item rotation, snapping, collision checks and richer dimension annotations.
- Import or direct hand-off of designs to IKEA planner projects (subject to supported IKEA functionality).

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
- `src/types.ts` — space and positioned-item types
- `public/catalog.de.json` — normalized German-market catalogue snapshot
- `scripts/validate-catalog.mjs` — schema and data-quality validation
- `.github/workflows/refresh-catalog.yml` — catalogue validation and production build

## IKEA planner hand-off

The application opens the official PAX and METOD planner pages, but does not automatically import a room design into IKEA's planners. Planner project import is separate from product catalogue integration and is not implemented.

## Licence and source

The project is not affiliated with or endorsed by IKEA. Verify the applicable IKEA Germany terms before automating access to IKEA content.

## Built-in wardrobe visualizer

The app includes a photo-inspired built-in wardrobe concept visualizer. It starts with a 166 × 240 × 65 cm reference alcove and lets the user compare PAX and METOD concepts, switch between a front elevation and a depth schematic, adjust the niche and closed-section widths, and show/hide dimension labels. It distinguishes closed fronts, custom wood-lined niche surfaces and filler space. The IKEA planner links open the corresponding official planner.

This is a conceptual elevation, not a parametric IKEA product assembly or an exact 3D scan. The overhead cupboards, niche lining, lighting, fillers and hanging-rail details may require custom parts. The visualizer does not save or transfer a design into an IKEA planner, and does not guarantee product compatibility or installation clearances.

## Sketch/photo-assisted conversion

The editor includes a local image reference upload (PNG/JPG/WebP, up to 12 MB) and a dimension-driven starter converter. Select PAX or METOD, enter the available straight-run width, maximum height and maximum depth in centimetres, then generate a draft row from the modules in the local starter catalogue. The fit calculation maximizes the occupied width without exceeding the supplied run width; any remainder is shown. Generated modules are editable in the normal planner.

**Important limitation:** the uploaded picture is a visual reference only. The current browser-only implementation does not run image recognition, OCR or AI interpretation, and does not extract dimensions from handwriting or a drawing. Measurements must be entered by the user. It currently handles one straight run, not corners or multi-wall layouts. The output is a planning concept based on starter dimensions, not a verified IKEA design or compatibility check. Confirm dimensions and product availability against current IKEA Germany information.


## Interactive 3D wardrobe visualizer

The built-in visualizer uses Three.js WebGL with physically based materials, procedural oak grain, soft lighting, shadow maps, a room alcove, wardrobe fronts, open hanging niche, coat forms and shelf styling. Drag to orbit and scroll/pinch to zoom. Width, height and depth sliders rebuild the scene. PAX uses a 58 cm nominal cabinet depth and METOD a 60 cm nominal depth within the entered alcove depth. This is a polished concept renderer, not photogrammetry, ray-traced product photography, an IKEA-certified assembly, or an exact product configurator.

## GitHub Pages hosting

The site is configured for deployment to GitHub Pages at `https://rivka56712.github.io/unified-ikea-planner/`. The `Deploy to GitHub Pages` workflow builds the Vite app and publishes `dist/` on pushes to `main`. Enable GitHub Pages with **Settings → Pages → Build and deployment → Source: GitHub Actions** if it is not already enabled.


## Experimental IKEA PAX planner API (Germany)

The repository now includes a **local REST adapter** that drives the official IKEA PAX planner in Chromium. It uses the planner's in-page agent command bridge (enabled by the planner's `e2e=true&enableAgent=true` flags), so IKEA's own planner validates article compatibility and placement. This is substantially more capable than the static catalogue-width estimator: it can browse the planner's categories and compatible articles, place and move real planner items, read the planner-generated shopping list, and save/open IKEA design codes.

This is an unofficial integration over undocumented IKEA planner functionality. It is not an IKEA-supported API; IKEA can change the bridge, planner route, article schema or price endpoint without notice. Use it for personal planning, keep request volume low, and verify the resulting design and prices on IKEA.de.

### Start the local API

Requires Node.js 22.18+ and a Chromium browser installed by Playwright:

```bash
npm install
npx playwright install chromium
PAX_LOCALE=de/de npm run api:pax
```

The service listens on `http://127.0.0.1:8787`. On Windows PowerShell, set the market first with `$env:PAX_LOCALE="de/de"`, then run `npm run api:pax`. Set `PAX_HEADLESS=false` to show the browser while debugging.

The service is local by default. If you deliberately expose it on a network interface, set a long random `PAX_API_TOKEN` and configure `PAX_API_HOST`; the server refuses non-local binding without a token. Send the token as `Authorization: Bearer <token>`. Do not expose this service directly to the public internet without TLS, authentication, rate limiting and a trusted deployment environment.

### Example workflow

```bash
# Start a browser session
curl -X POST http://127.0.0.1:8787/api/session/start

# Inspect the default room and its wall IDs
curl http://127.0.0.1:8787/api/room

# Browse available categories
curl http://127.0.0.1:8787/api/catalog/categories

# List frame articles
curl "http://127.0.0.1:8787/api/catalog/articles?category=frames"

# Set room dimensions (millimetres)
curl -X PUT http://127.0.0.1:8787/api/room/dimensions \
  -H "Content-Type: application/json" \
  -d '{"width":3200,"depth":2800,"height":2400}'

# Place an article using a wallId from /api/room and articleId from /api/catalog/articles
curl -X POST http://127.0.0.1:8787/api/items \
  -H "Content-Type: application/json" \
  -d '{"wallId":"<wall-id>","articleId":"<article-id>","x":0,"y":0}'

# Read IKEA's parts list and current planner prices
curl http://127.0.0.1:8787/api/shopping-list

# Save and get an IKEA design code
curl -X POST http://127.0.0.1:8787/api/design/save
```

### Available endpoints

- `POST /api/session/start`, `POST /api/session/close`
- `POST /api/design/new`, `POST /api/design/open`, `POST /api/design/save`
- `GET /api/room`, `PUT /api/room/dimensions`
- `GET /api/catalog/categories`, `GET /api/catalog/articles?category=...&referenceArticleId=...`
- `POST /api/items`, `PATCH /api/items/{entityId}`, `DELETE /api/items/{entityId}`
- `POST /api/items/{entityId}/finish`, `POST /api/items/{entityId}/handedness`
- `POST /api/scene/visual`, `GET /api/shopping-list`, `GET /api/screenshot`
- `GET /health`

All geometry values are in **millimetres**. The shopping-list endpoint returns IKEA article numbers, quantities and the prices exposed by the planner; unpriced items are listed separately. The screenshot endpoint returns a PNG.

OpenAPI description: [docs/pax-api.openapi.yaml](docs/pax-api.openapi.yaml).

### Architecture and limitations

- GitHub Pages is static hosting and cannot run Chromium or this REST service. The API must run on your computer or on a separate Node host with Playwright/Chromium installed.
- The API currently controls one planner session at a time. It is intended for one user, not concurrent multi-user hosting.
- The browser session is the source of truth for compatibility and layout. The app's local catalogue snapshot is not injected into IKEA's planner.
- This adapter currently targets the PAX planner for the German market (`de/de`). The METOD planner is a separate application and is not covered by this PAX API.
- It does not sign in to an IKEA account automatically. Saving/opening and shopping-list behavior should be checked in the actual browser session.
- A public hosted deployment would need persistent browser infrastructure and stronger session isolation; the free GitHub Pages deployment alone cannot provide it.

### Reverse-engineering reference

The bridge workflow and command names were informed by the public MIT-licensed [antiremy/ikea-pax-mcp](https://github.com/antiremy/ikea-pax-mcp) project. This repository implements its own HTTP adapter rather than copying that project's source. The upstream project documents the same caveat: this depends on private, undocumented parts of IKEA's website and may break when IKEA updates the planner.
