#!/usr/bin/env node
/**
 * Local REST adapter for the official IKEA PAX planner.
 *
 * The planner itself runs in Chromium. This adapter calls the planner's
 * in-page agent bridge and returns its validated results over HTTP.
 * Unofficial integration: IKEA can change the undocumented bridge at any time.
 */
import http from "node:http";
import { chromium } from "playwright";

const HOST = process.env.PAX_API_HOST || "127.0.0.1";
const PORT = Number(process.env.PAX_API_PORT || 8787);
const LOCALE = process.env.PAX_LOCALE || "de/de";
const HEADLESS = process.env.PAX_HEADLESS !== "false";
const TOKEN = process.env.PAX_API_TOKEN || "";
const READY_TIMEOUT_MS = 90_000;
const PLANNER_BASE = "https://www.ikea.com/addon-app/storageone/pax/web/latest";

if (!["127.0.0.1", "localhost", "::1"].includes(HOST) && !TOKEN) {
  throw new Error("Refusing to expose the PAX API on a network interface without PAX_API_TOKEN.");
}

let browser;
let context;
let page;
let itemsApi;
let queue = Promise.resolve();

function serial(fn) {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
}

function plannerUrl(route = "/planner") {
  return `${PLANNER_BASE}/${LOCALE}/?e2e=true&enableAgent=true#${route}`;
}

async function ensurePage(route = "/planner") {
  if (page && !page.isClosed() && browser?.isConnected()) return page;
  browser = await chromium.launch({ headless: HEADLESS });
  context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  page = await context.newPage();
  page.on("request", request => {
    const url = request.url();
    const key = request.headers()["dexf-api-key"];
    if (key && /\/webplanner\/v1\/query\/items\//.test(url)) {
      itemsApi = { base: url.split("?")[0], key };
    }
  });
  await page.addInitScript(() => performance.setResourceTimingBufferSize(10_000));
  await page.goto(plannerUrl(route), { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => typeof window.runAgentCommand === "function", null, { timeout: READY_TIMEOUT_MS });
  await page.waitForFunction(() => document.querySelector("[data-testid=done-loading]") !== null, null, { timeout: READY_TIMEOUT_MS });
  await page.waitForTimeout(1200);
  return page;
}

async function command(action, payload = {}) {
  const current = await ensurePage();
  return current.evaluate(([name, args]) => window.runAgentCommand(name, args), [action, payload]);
}

function json(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type,authorization",
    "cache-control": "no-store"
  });
  res.end(body);
}

function sendError(res, error, status = 400) {
  json(res, status, { success: false, error: error instanceof Error ? error.message : String(error) });
}

async function body(req) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1_000_000) throw new Error("Request body exceeds 1 MB.");
  }
  return raw ? JSON.parse(raw) : {};
}

function readShoppingState() {
  const raw = document.querySelector("[data-testid=header-total-price]")?.getAttribute("data-shoppingitems");
  const wanted = raw ? JSON.parse(raw) : [];
  const header = document.querySelector("[data-testid=planning-header]");
  const products = {};
  for (const sp of header?.shoppingProducts ?? []) {
    const content = sp.product?.content;
    if (!content) continue;
    for (const id of [content.itemNoLocal, content.ruItemNo, content.itemNoGlobal]) {
      if (id) products[String(id)] = content;
    }
  }
  return { wanted, products };
}

async function shoppingList() {
  const current = await ensurePage();
  let state = await current.evaluate(readShoppingState);
  for (let i = 0; i < 10; i++) {
    await current.waitForTimeout(400);
    const next = await current.evaluate(readShoppingState);
    const settled = JSON.stringify(next.wanted) === JSON.stringify(state.wanted);
    state = next;
    if (settled && state.wanted.every(item => state.products[item.id])) break;
  }
  const missing = state.wanted.filter(item => !state.products[item.id]);
  if (missing.length && itemsApi) {
    const fetched = await current.evaluate(async ({ api, items }) => {
      const out = {};
      await Promise.all(items.map(async ({ id, itemId }) => {
        try {
          const response = await fetch(`${api.base}?filter.itemId=${encodeURIComponent(itemId)}&fields=priceInformation`, {
            headers: { "dexf-api-key": api.key }
          });
          if (!response.ok) return;
          const data = await response.json();
          for (const product of data?.data ?? []) if (product.content) out[id] = product.content;
        } catch { /* Leave unavailable prices explicitly null. */ }
      }));
      return out;
    }, { api: itemsApi, items: missing.map(item => ({ id: item.id, itemId: `${item.type}-${item.id}` })) });
    Object.assign(state.products, fetched);
  }
  const items = state.wanted.map(item => {
    const content = state.products[item.id];
    const price = content?.priceInformation?.salesPrice?.[0];
    const unitPrice = typeof price?.priceInclTax === "number" ? price.priceInclTax : null;
    const articleNumber = item.id.length === 8 ? `${item.id.slice(0,3)}.${item.id.slice(3,6)}.${item.id.slice(6)}` : item.id;
    return {
      name: content?.name ?? "",
      description: [content?.typeName, content?.validDesignText].filter(Boolean).join(", "),
      articleNumber,
      quantity: item.quantity,
      unitPrice,
      totalPrice: unitPrice === null ? null : Math.round(unitPrice * item.quantity * 100) / 100,
      currency: price?.currencyCode ?? null
    };
  });
  return {
    items,
    total: Math.round(items.reduce((sum, item) => sum + (item.totalPrice ?? 0), 0) * 100) / 100,
    currency: items.find(item => item.currency)?.currency ?? "EUR",
    unpricedArticles: items.filter(item => item.totalPrice === null).map(item => item.articleNumber)
  };
}

async function route(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      "access-control-allow-headers": "content-type,authorization"
    });
    return res.end();
  }
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  const path = url.pathname;
  if (TOKEN && path !== "/health" && req.headers.authorization !== `Bearer ${TOKEN}`) {
    return json(res, 401, { success: false, error: "Missing or invalid bearer token." });
  }
  try {
    const result = await serial(async () => {
      if (req.method === "GET" && path === "/health") {
        return { status: "ok", planner: "IKEA PAX", locale: LOCALE, session: Boolean(page && !page.isClosed()) };
      }
      if (req.method === "POST" && path === "/api/session/start") {
        await ensurePage();
        return { success: true, plannerUrl: plannerUrl(), locale: LOCALE };
      }
      if (req.method === "POST" && path === "/api/session/close") {
        await browser?.close().catch(() => undefined);
        browser = context = page = null;
        itemsApi = undefined;
        return { success: true };
      }
      if (req.method === "POST" && path === "/api/design/new") {
        await ensurePage();
        await page.goto(plannerUrl("/planner"), { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => typeof window.runAgentCommand === "function", null, { timeout: READY_TIMEOUT_MS });
        await page.waitForFunction(() => document.querySelector("[data-testid=done-loading]") !== null, null, { timeout: READY_TIMEOUT_MS });
        return await command("getSceneGeometry");
      }
      if (req.method === "POST" && path === "/api/design/open") {
        const input = await body(req);
        if (!input.designCode || !/^[A-Z0-9]+$/i.test(input.designCode)) throw new Error("Provide a valid IKEA design code.");
        await ensurePage();
        await page.goto(plannerUrl(`/vpc/${encodeURIComponent(input.designCode.trim().toUpperCase())}`), { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => typeof window.runAgentCommand === "function", null, { timeout: READY_TIMEOUT_MS });
        await page.waitForFunction(() => document.querySelector("[data-testid=done-loading]") !== null, null, { timeout: READY_TIMEOUT_MS });
        return await command("getSceneGeometry");
      }
      if (req.method === "POST" && path === "/api/design/save") {
        const current = await ensurePage();
        await current.evaluate(() => { location.hash = "#/summary"; });
        let designCode = null;
        for (let i = 0; i < 30 && !designCode; i++) {
          await current.waitForTimeout(1000);
          designCode = await current.evaluate(() => window.PlannerDebug?.getVpcCode?.() ?? null);
        }
        await current.evaluate(() => { location.hash = "#/planner"; });
        if (!designCode) throw new Error("IKEA did not return a design code. Add at least one item and try again.");
        return { success: true, designCode, url: `${PLANNER_BASE}/${LOCALE}/#/vpc/${designCode}` };
      }
      if (req.method === "GET" && path === "/api/room") return await command("getSceneGeometry");
      if (req.method === "PUT" && path === "/api/room/dimensions") {
        const input = await body(req);
        for (const key of ["width", "depth", "height"]) {
          if (!Number.isFinite(input[key]) || input[key] <= 0) throw new Error(`${key} must be a positive number in millimetres.`);
        }
        return await command("setRoomDimensions", { width: input.width, depth: input.depth, height: input.height });
      }
      if (req.method === "GET" && path === "/api/catalog/categories") return await command("listCategories");
      if (req.method === "GET" && path === "/api/catalog/articles") {
        const category = url.searchParams.get("category");
        if (!category) throw new Error("Query parameter category is required.");
        const referenceArticleId = url.searchParams.get("referenceArticleId") || undefined;
        return await command("listArticles", { category, ...(referenceArticleId ? { referenceArticleId } : {}) });
      }
      if (req.method === "POST" && path === "/api/items") {
        const input = await body(req);
        if (!input.wallId || !input.articleId || !Number.isFinite(input.x) || !Number.isFinite(input.y)) {
          throw new Error("wallId, articleId, x and y are required; x/y are millimetres.");
        }
        return await command("placeAtPosition", { wallId: String(input.wallId), articleId: String(input.articleId), position: { x: input.x, y: input.y } });
      }
      const itemMatch = path.match(/^\/api\/items\/(\d+)(?:\/(finish|handedness))?$/);
      if (itemMatch && req.method === "DELETE" && !itemMatch[2]) return await command("removeEntity", { entityId: Number(itemMatch[1]) });
      if (itemMatch && req.method === "PATCH" && !itemMatch[2]) {
        const input = await body(req);
        if (!Number.isFinite(input.dx) || !Number.isFinite(input.dy)) throw new Error("dx and dy are required in millimetres.");
        return await command("moveBy", { entityId: Number(itemMatch[1]), dx: input.dx, dy: input.dy });
      }
      if (itemMatch && req.method === "POST" && itemMatch[2] === "finish") {
        const input = await body(req);
        if (!input.finish) throw new Error("finish is required.");
        return await command("changeFinish", { entityId: Number(itemMatch[1]), finish: String(input.finish) });
      }
      if (itemMatch && req.method === "POST" && itemMatch[2] === "handedness") {
        const input = await body(req);
        if (!["left", "right"].includes(input.handedness)) throw new Error("handedness must be left or right.");
        return await command("setHandedness", { entityId: Number(itemMatch[1]), handedness: input.handedness });
      }
      if (req.method === "POST" && path === "/api/scene/visual") {
        const input = await body(req);
        if (!["measurements", "doors", "propping", "nightMode"].includes(input.visual) || typeof input.enabled !== "boolean") {
          throw new Error("visual must be measurements, doors, propping or nightMode; enabled must be boolean.");
        }
        return await command("setSceneVisual", input);
      }
      if (req.method === "GET" && path === "/api/shopping-list") return await shoppingList();
      if (req.method === "GET" && path === "/api/screenshot") {
        const current = await ensurePage();
        await current.waitForTimeout(700);
        const scene = current.locator("#scene-section");
        const png = await (await scene.count() ? scene : current.locator("body")).screenshot({ type: "png" });
        return { image: png.toString("base64"), mimeType: "image/png" };
      }
      throw Object.assign(new Error("Route not found."), { status: 404 });
    });
    if (result?.success === false) return json(res, 422, result);
    if (req.method === "GET" && path === "/api/screenshot") {
      const buffer = Buffer.from(result.image, "base64");
      res.writeHead(200, { "content-type": "image/png", "content-length": buffer.length, "access-control-allow-origin": "*", "cache-control": "no-store" });
      return res.end(buffer);
    }
    return json(res, 200, result);
  } catch (error) {
    sendError(res, error, error.status || 400);
  }
}

const server = http.createServer((req, res) => {
  route(req, res).catch(error => sendError(res, error, 500));
});
server.listen(PORT, HOST, () => {
  console.log(`Unofficial IKEA PAX REST API listening at http://${HOST}:${PORT}`);
  console.log(`Market: ${LOCALE}; headless: ${HEADLESS}; start a browser session with POST /api/session/start`);
  console.log("Use only for personal planning. IKEA may change the undocumented planner bridge.");
});

async function shutdown() {
  server.close();
  await browser?.close().catch(() => undefined);
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
