# Unified IKEA Planner

A combined 2D/3D room planner prototype for IKEA PAX and METOD systems. The starter hallway project uses 166 cm width, 240 cm height, 67 cm left clearance and 100 cm right clearance.

## Catalogue integration: free hybrid setup

IKEA does not publish a supported public developer API for its product catalogue. This project uses a **third-party provider only as an optional data feed**, and links each result back to IKEA Germany for manual verification. It does not scrape IKEA pages or call undocumented IKEA endpoints.

The catalogue pipeline is:

1. **Third-party data provider:** Happy Endpoint's IKEA API via RapidAPI, using the provider's free tier (subject to its current quota and terms).
2. **Scheduled sync:** GitHub Actions searches Germany-market PAX, KOMPLEMENT and METOD products once per week, with manual workflow dispatch available.
3. **Normalized snapshot:** results are mapped into `public/catalog.de.json`; the app reads this file without exposing an API key in the browser.
4. **Official verification:** product links open the IKEA Germany listing or a search for the article number. Confirm dimensions, current status, price and compatibility before buying.

### Enable the automatic refresh

1. Create a RapidAPI account and subscribe to the free tier for [Happy Endpoint IKEA API](https://rapidapi.com/happyendpoint/api/ikea-api-pro). Review the current request allowance; free-tier quotas can change.
2. In this GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**.
3. Add a secret named `RAPIDAPI_KEY` with the key from RapidAPI. Never commit the key or put it in a `VITE_*` variable.
4. Open **Actions → Sync IKEA Germany catalogue (free tier) → Run workflow** to perform the first sync.
5. Subsequent refreshes run weekly (three search requests per run). You can trigger a refresh manually at any time.

The first run may reveal provider response fields that need mapping adjustments. If the provider errors, returns no recognizable products, or exceeds its quota, the workflow fails and leaves the previous catalogue snapshot untouched. No API key is currently configured in this repository, so the committed snapshot starts empty until you add the secret.

### Data quality and limitations

- The provider is independent and is **not affiliated with IKEA**.
- This is a focused search result catalogue, not the complete IKEA Germany assortment.
- The free quota and API response format are controlled by the provider.
- The refresh is weekly, not real-time. Prices can be stale; the current adapter does not treat availability as guaranteed live stock.
- Missing dimensions remain missing. Products without width, height and depth cannot be added to the 3D plan.
- Imported products are simple planning blocks. Their presence does not prove that doors, hinges, frames, interiors or combinations are compatible.
- Verify article numbers, dimensions, product status and prices on IKEA Germany before purchase.

## Features

- Edit room dimensions and clearances.
- Add/remove PAX and METOD modules.
- 2D plan, front elevation and a basic Three.js 3D schematic.
- Basic width/height overflow warnings.
- Search the refreshed catalogue by product name or article number.
- Add PAX frames and METOD cabinets with complete dimensions to the room model. KOMPLEMENT interior fittings are reference-only and are not placed as standalone room blocks.
- Export project JSON and a combined draft CSV.
- Open official IKEA Germany planner pages.

## Run locally

Requires Node.js 20+ (Node 22 LTS recommended).

```bash
npm install
npm run dev
npm run build
```

To refresh locally, set `RAPIDAPI_KEY` in your shell and run:

```bash
npm run catalog:sync
npm run catalog:validate
```

## Project structure

- `src/App.tsx` — editor, 2D plan/elevation, 3D schematic and exports
- `src/CatalogBrowser.tsx` — catalogue snapshot search and add-to-plan UI
- `src/catalog.ts` — editable starter planning assumptions
- `src/types.ts` — room and module types
- `public/catalog.de.json` — normalized German-market catalogue snapshot
- `scripts/sync-ikea-catalog.mjs` — provider adapter and snapshot writer
- `scripts/validate-catalog.mjs` — catalogue schema and data-quality checks
- `.github/workflows/refresh-catalog.yml` — weekly/manual GitHub Actions refresh

## IKEA planner hand-off

The application opens the official PAX and METOD planner pages, but does not automatically import a room design into IKEA's planners. Planner project import is separate from product catalogue integration and is not implemented.

## Licence and source

The project is not affiliated with or endorsed by IKEA. Provider API: [Happy Endpoint IKEA API documentation](https://github.com/happyendpointhq/ikea-api).
