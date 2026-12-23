# Unified IKEA Planner (prototype)

A web-based combined room planner concept for PAX + METOD. It starts with the hallway wardrobe dimensions supplied in the conversation: 166 cm width, 240 cm height, 67 cm left clearance and 100 cm right clearance.

## Catalogue integration (free-tier hybrid)

The app can load a Germany-focused catalogue snapshot from `public/catalog.de.json`. The refresh job uses the third-party Happy Endpoint IKEA API through RapidAPI for PAX, KOMPLEMENT and METOD searches; product cards link back to IKEA Germany for manual verification. It does not scrape IKEA pages or claim an official IKEA API integration.

### Enable automatic refresh

1. Create a free RapidAPI account and subscribe to the free tier for [Happy Endpoint IKEA API](https://rapidapi.com/happyendpoint/api/ikea-api-pro). Check the current monthly quota and terms before enabling the workflow.
2. In this GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `RAPIDAPI_KEY` and paste the key. Never put the key in source code or `VITE_` variables.
3. Open **Actions → Refresh IKEA Germany catalogue → Run workflow** for the first sync.
4. After that, GitHub Actions refreshes the snapshot weekly (three search requests per run). You can also run it manually.

The free quota is controlled by RapidAPI and can change. If it is exhausted, the workflow fails without overwriting the last good snapshot. The app shows the snapshot timestamp. A weekly snapshot is not live stock; prices and availability may be stale.

### Data quality rules

- Missing dimensions remain missing; products without all three dimensions cannot be added as 3D planning blocks.
- Imported product blocks are not proof that doors, hinges, frames or interior fittings are compatible.
- Product article numbers and dimensions should be checked on the linked IKEA product page before purchase.
- The current refresh covers search results for PAX, KOMPLEMENT and METOD, not every IKEA Germany product.

## What works in this prototype

- Edit room dimensions and clearances.
- Add/remove PAX and METOD placeholder modules.
- Edit module position, width and height.
- View a 2D plan, front elevation and a basic Three.js 3D schematic.
- Basic width/height overflow warnings.
- Export a project JSON and combined draft CSV.
- Browse a periodically refreshed PAX / KOMPLEMENT / METOD catalogue snapshot (after API key setup).
- Open official IKEA Germany planner pages in a browser.

## Important limitations

This is a working design prototype, not an IKEA-certified planner. The catalogue entries are illustrative, editable nominal dimensions; they are not a live catalogue. Product article numbers, current availability, prices, exact cabinet construction dimensions, door/hinge clearances, mounting and compatibility are not verified. The CSV is a design inventory, not an IKEA shopping cart.

IKEA does not document a public API for creating or editing PAX/METOD planner projects. Therefore, the current Playwright script only opens the official planners. It deliberately does not pretend to import a design or automate undocumented controls. A real planner adapter requires validating the current German planner UI and its permitted data exchange.

## Run locally

Requires Node.js 20+ (Node 22 LTS recommended).

```bash
npm install
npx playwright install chromium
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

Optional planner hand-off:

```bash
npm run planner:pax
npm run planner:metod
```

## Project structure

```text
src/
  App.tsx       editor, 2D plan/elevation, Three.js schematic, exports
  catalog.ts    editable PAX/METOD starter catalogue
  CatalogBrowser.tsx catalogue snapshot search and add-to-plan UI
  types.ts      room and module types
  style.css     responsive UI
scripts/
  sync-ikea-catalog.mjs  normalizes provider results into a versioned snapshot
.github/workflows/
  refresh-catalog.yml   weekly + manual GitHub Actions refresh
server/
  open-planner.mjs  safe Playwright hand-off to IKEA Germany
```

## Next implementation milestones

1. Replace placeholder catalogue with a verified German-market product dataset, including article numbers and dimensions.
2. Add wall/door/window geometry and drag-and-drop module placement.
3. Add wardrobe internals, door swing and collision/clearance validation.
4. Investigate current PAX and METOD planner import/export formats and build adapters only where supported.
5. Add price/availability retrieval from a permitted IKEA source; never scrape or rely on undocumented endpoints without review.
6. Add tests for packing, overlap, room bounds and export consistency.
