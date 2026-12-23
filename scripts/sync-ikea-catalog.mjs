/**
 * Refreshes a Germany-focused IKEA catalogue snapshot through the Happy Endpoint
 * IKEA API on RapidAPI's free tier. It does NOT scrape IKEA pages directly.
 * Required env: RAPIDAPI_KEY. Optional: RAPIDAPI_HOST.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const host = process.env.RAPIDAPI_HOST || 'ikea-api-pro.p.rapidapi.com';
const key = process.env.RAPIDAPI_KEY;
if (!key) throw new Error('Missing RAPIDAPI_KEY. Add it as a GitHub Actions repository secret.');

const searches = [
  { keyword: 'PAX wardrobe', system: 'PAX', kind: 'frame' },
  { keyword: 'KOMPLEMENT', system: 'PAX', kind: 'interior' },
  { keyword: 'METOD kitchen cabinet', system: 'METOD', kind: 'cabinet' },
];

const first = (...values) => values.find(v => v !== undefined && v !== null && v !== '');
function number(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.').replace(/[^\d.-]/g, ''));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  if (value && typeof value === 'object') return number(first(value.value, value.amount, value.cm, value.mm));
  return undefined;
}
function deepFind(obj, keys, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 4) return undefined;
  for (const key of keys) if (obj[key] !== undefined && obj[key] !== null) return obj[key];
  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object') {
      const found = deepFind(value, keys, depth + 1);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}
function collectObjects(value, out = [], depth = 0) {
  if (!value || typeof value !== 'object' || depth > 6) return out;
  if (Array.isArray(value)) {
    for (const item of value) collectObjects(item, out, depth + 1);
    return out;
  }
  if (first(value.name, value.productName, value.product_name, value.title)) out.push(value);
  for (const [key, child] of Object.entries(value)) {
    if (child && typeof child === 'object' && !['images', 'categories', 'filters'].includes(key)) collectObjects(child, out, depth + 1);
  }
  return out;
}
function normalize(product, family, kind) {
  const name = first(product.name, product.productName, product.product_name, product.title, product.displayName);
  const articleNo = first(product.itemNo, product.item_no, product.articleNumber, product.article_number, product.productNumber, product.product_number, product.itemNumber, product.item_number, product.sku);
  const dimensions = first(product.dimensions, product.measurements, product.productDimensions, product.product_dimensions, {});
  const unit = String(first(dimensions.unit, product.dimensionUnit, product.dimension_unit, '')).toLowerCase();
  const toCm = value => {
    const parsed = number(value);
    if (parsed === undefined) return undefined;
    const text = typeof value === 'string' ? value.toLowerCase() : '';
    return text.includes('mm') || unit === 'mm' ? parsed / 10 : parsed;
  };
  const widthCm = toCm(first(dimensions.width, dimensions.widthCm, product.width, product.widthCm, deepFind(product, ['widthCm', 'width_cm'])));
  const heightCm = toCm(first(dimensions.height, dimensions.heightCm, product.height, product.heightCm, deepFind(product, ['heightCm', 'height_cm'])));
  const depthCm = toCm(first(dimensions.depth, dimensions.depthCm, product.depth, product.depthCm, deepFind(product, ['depthCm', 'depth_cm'])));
  const price = number(first(product.price, product.currentPrice, product.current_price, product.salesPrice, product.sales_price));
  const image = first(product.imageUrl, product.image_url, product.mainImage, product.main_image, product.image, product.productImage);
  const url = first(product.productUrl, product.product_url, product.url, product.link);
  if (!name || !articleNo) return null;
  return {
    id: String(articleNo), articleNo: String(articleNo), name: String(name), system: family, kind,
    widthCm, heightCm, depthCm, priceEur: price,
    imageUrl: typeof image === 'string' ? image : first(image?.url, image?.src),
    productUrl: typeof url === 'string' ? url : undefined,
    source: 'Happy Endpoint / RapidAPI',
    dimensionsVerified: false,
    rawUnit: first(dimensions.unit, product.dimensionUnit, product.dimension_unit),
  };
}

const hostHeader = host;
const productsByArticle = new Map();
for (const search of searches) {
  const url = new URL(`https://${host}/product-search-by-keyword`);
  url.searchParams.set('keyword', search.keyword);
  url.searchParams.set('countryCode', 'de');
  const response = await fetch(url, {
    headers: { 'x-rapidapi-host': hostHeader, 'x-rapidapi-key': key },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`Provider HTTP ${response.status} for ${search.keyword}: ${(await response.text()).slice(0, 400)}`);
  const payload = await response.json();
  for (const record of collectObjects(payload)) {
    const normalized = normalize(record, search.system, search.kind);
    if (normalized && !productsByArticle.has(normalized.articleNo)) productsByArticle.set(normalized.articleNo, normalized);
  }
  await new Promise(resolve => setTimeout(resolve, 1200));
}

const products = [...productsByArticle.values()].sort((a, b) => a.system.localeCompare(b.system) || a.name.localeCompare(b.name));
if (!products.length) throw new Error('No recognizable products in provider response; previous snapshot left untouched. Check the provider response schema.');
const output = resolve('public/catalog.de.json');
await mkdir(dirname(output), { recursive: true });
let previous = {};
try { previous = JSON.parse(await readFile(output, 'utf8')); } catch {}
const snapshot = {
  schemaVersion: 1, market: 'DE', currency: 'EUR',
  provider: 'Happy Endpoint IKEA API via RapidAPI',
  providerDocs: 'https://github.com/happyendpointhq/ikea-api',
  fetchedAt: new Date().toISOString(),
  refreshMode: 'Weekly scheduled refresh plus manual workflow dispatch',
  productCount: products.length, products,
  limitations: [
    'Third-party provider; not affiliated with IKEA.',
    'Free-tier quota and coverage are controlled by the provider.',
    'Only search results for PAX, KOMPLEMENT and METOD are included; this is not the complete IKEA Germany catalogue.',
    'Missing dimensions are left blank and must never be inferred.',
    'Prices and availability may be stale between refreshes.',
  ],
};
await writeFile(output, JSON.stringify(snapshot, null, 2) + '\n');
console.log(`Wrote ${products.length} products. Previous snapshot: ${previous.fetchedAt || 'none'}`);
