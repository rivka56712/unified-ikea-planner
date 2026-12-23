# Unified IKEA Planner (prototype)

A web-based combined room planner concept for PAX + METOD. It starts with the hallway wardrobe dimensions supplied in the conversation: 166 cm width, 240 cm height, 67 cm left clearance and 100 cm right clearance.

## What works in this prototype

- Edit room dimensions and clearances.
- Add/remove PAX and METOD placeholder modules.
- Edit module position, width and height.
- View a 2D plan, front elevation and a basic Three.js 3D schematic.
- Basic width/height overflow warnings.
- Export a project JSON and combined draft CSV.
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
  types.ts      room and module types
  style.css     responsive UI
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
