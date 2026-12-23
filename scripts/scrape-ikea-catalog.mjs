import { readFile, writeFile } from 'node:fs/promises';

const BASE = 'https://www.ikea.com';
const MARKET = 'DE';
const USER_AGENT = 'UnifiedIkeaPlannerCatalogueBot/1.0 (GitHub: rivka56712/unified-ikea-planner)';
const DELAY_MS = 180;
const MAX_PRODUCTS = Number(process.env.IKEA_MAX_PRODUCTS || 1800);
const CATEGORY_PAGES = [
  { system: 'PAX', kind: 'wardrobe-system', url: '/de/de/cat/pax-system-19086/' },
  { system: 'PAX', kind: 'frame', url: '/de/de/cat/pax-korpusse-fuer-scharniertueren-19106/' },
  { system: 'PAX', kind: 'wardrobe-combination', url: '/de/de/cat/pax-kombinationen-mit-tueren-24337/' },
  { system: 'PAX', kind: 'wardrobe-combination', url: '/de/de/cat/pax-kombinationen-ohne-tueren-19110/' },
  { system: 'METOD', kind: 'kitchen-system', url: '/de/de/cat/metod-einzelteile-23598/' },
  { system: 'METOD', kind: 'base-cabinet', url: '/de/de/cat/metod-kuechenunterschraenke-korpushoehe-80-cm-23607/' },
  { system: 'METOD', kind: 'appliance-cabinet', url: '/de/de/cat/einbauschraenke-23610/' },
  { system: 'METOD', kind: 'sink-cabinet', url: '/de/de/cat/metod-spuelenschraenke-700698/' }
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const decode = value => String(value || '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/\\u002F/g, '/').replace(/\\u0026/g, '&');

async function get(url) {
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, 'accept-language': 'de-DE,de;q=0.9,en;q=0.5' }
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.text();
}

function allowedByRobots(robots, path) {
  let active = false;
  const rules = [];
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.split('#')[0].trim();
    const match = line.match(/^([^:]+):\s*(.*)$/);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2].trim();
    if (key === 'user-agent') active = value === '*' || USER_AGENT.toLowerCase().includes(value.toLowerCase());
    else if (active && key === 'disallow' && value) rules.push(value);
  }
  return !rules.some(rule => path.startsWith(rule));
}

function structuredProducts(html) {
  const found = [];
  const scripts = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const script of scripts) {
    try {
      const parsed = JSON.parse(script[1]);
      const visit = value => {
        if (!value) return;
        if (Array.isArray(value)) return value.forEach(visit);
        if (typeof value !== 'object') return;
        const types = Array.isArray(value['@type']) ? value['@type'] : [value['@type']];
        if (types.includes('Product')) found.push(value);
        if (value['@graph']) visit(value['@graph']);
        if (value.itemListElement) visit(value.itemListElement);
        if (value.item) visit(value.item);
      };
      visit(parsed);
    } catch { /* Ignore malformed or non-JSON-LD scripts. */ }
  }
  return found;
}

function categoryProductUrls(html) {
  const urls = new Set();
  for (const match of html.matchAll(/href=["']([^"']*\/de\/de\/p\/[^"'?#]+)["']/gi)) {
    let path = decode(match[1]);
    if (path.startsWith('//')) path = 'https:' + path;
    else if (path.startsWith('/')) path = BASE + path;
    try {
      const parsed = new URL(path);
      if (parsed.hostname.endsWith('ikea.com') && /\/p\//.test(parsed.pathname)) urls.add(parsed.origin + parsed.pathname);
    } catch { /* Ignore malformed links. */ }
  }
  return [...urls];
}

function textFromHtml(html) {
  return decode(html.replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
}

function parseProduct(html, url, system, kind, categoryUrl) {
  const structured = structuredProducts(html)[0] || {};
  const name = decode(structured.name || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, ' ') || '');
  if (!name) return null;
  const description = decode(structured.description || '');
  const sku = String(structured.sku || structured.mpn || url.match(/-(\d{8})\/?$/)?.[1] || '');
  const articleNo = sku.replace(/[^0-9]/g, '').slice(-8);
  if (!/^\d{8}$/.test(articleNo)) return null;

  const details = `${name} ${description} ${textFromHtml(html).slice(0, 12000)}`;
  const dimensionsMatch = details.match(/(\d{2,3}(?:[.,]\d+)?)[x×](\d{2,3}(?:[.,]\d+)?)[x×](\d{2,3}(?:[.,]\d+)?)(?:\s*cm)?/i);
  const dimensions = dimensionsMatch ? dimensionsMatch.slice(1).map(v => Number(v.replace(',', '.'))) : []; // IKEA names use width x depth x height.
  const offers = Array.isArray(structured.offers) ? structured.offers[0] : structured.offers;
  const priceRaw = offers?.price ?? offers?.lowPrice;
  const priceEur = priceRaw != null && Number.isFinite(Number(priceRaw)) && Number(priceRaw) > 0 ? Number(priceRaw) : undefined;
  const image = Array.isArray(structured.image) ? structured.image[0] : structured.image;
  const lower = name.toLowerCase();
  const resolvedKind = /pax korpus kleiderschrank/i.test(lower) ? 'frame' : /komplement|schublade|kleiderstange|boden|einsatz|korb|beleuchtung|aufbewahrung/i.test(lower)
    ? 'interior'
    : /t[uü]r|front|scharnier|griff|blende|sockel|bein|schiene/i.test(lower)
      ? 'front-or-fitting'
      : /kombination|kleiderschrank|k[uü]che|set|\/ max[i]?mera/i.test(lower)
        ? kind.includes('combination') || kind.includes('system') ? 'combination' : kind
        : kind;
  return {
    id: articleNo,
    articleNo,
    name: name.replace(/\s+/g, ' ').trim(),
    system,
    ...(dimensions.length === 3 ? { widthCm: dimensions[0], depthCm: dimensions[1], heightCm: dimensions[2] } : {}),
    ...(priceEur ? { priceEur } : {}),
    productUrl: url,
    ...(image ? { imageUrl: typeof image === 'string' ? image : image.url } : {}),
    source: 'IKEA Deutschland product page; collected by repository scraper',
    sourceCategory: BASE + categoryUrl,
    dimensionsVerified: dimensions.length === 3,
    updatedAt: new Date().toISOString().slice(0, 10),
    kind: resolvedKind
  };
}

const robots = await get(BASE + '/robots.txt');
const allowedCategories = CATEGORY_PAGES.filter(category => allowedByRobots(robots, category.url));
if (!allowedCategories.length) throw new Error('IKEA robots.txt does not permit the configured category pages; no catalogue was changed.');

const previousPath = new URL('../public/catalog.de.json', import.meta.url);
let previous = { products: [] };
try { previous = JSON.parse(await readFile(previousPath, 'utf8')); } catch { /* First catalogue generation. */ }
const collected = new Map();
const failures = [];

for (const category of allowedCategories) {
  try {
    const categoryHtml = await get(BASE + category.url);
    const urls = categoryProductUrls(categoryHtml);
    console.log(`${category.system}: ${urls.length} product links from ${category.url}`);
    for (const productUrl of urls) {
      if (collected.size >= MAX_PRODUCTS) break;
      const article = productUrl.match(/-(\d{8})\/?$/)?.[1];
      if (!article || collected.has(article)) continue;
      await sleep(DELAY_MS);
      try {
        const html = await get(productUrl);
        const product = parseProduct(html, productUrl, category.system, category.kind, category.url);
        if (product) collected.set(article, product);
      } catch (error) {
        failures.push(`${productUrl}: ${error.message}`);
      }
    }
  } catch (error) {
    failures.push(`${category.url}: ${error.message}`);
  }
}

if (collected.size < 10) {
  throw new Error(`Scrape produced only ${collected.size} valid products; refusing to overwrite the existing catalogue. ${failures.slice(0, 5).join(' | ')}`);
}

const merged = new Map((previous.products || []).map(product => [String(product.articleNo), product]));
for (const [article, product] of collected) merged.set(article, product);
const products = [...merged.values()].sort((a, b) => a.system.localeCompare(b.system) || a.name.localeCompare(b.name));
const output = {
  schemaVersion: 1,
  market: MARKET,
  currency: 'EUR',
  provider: 'IKEA Germany public category and product pages',
  fetchedAt: new Date().toISOString(),
  productCount: products.length,
  scrapedThisRun: collected.size,
  categories: allowedCategories.map(category => ({ system: category.system, kind: category.kind, url: BASE + category.url })),
  products,
  scrapeNotes: [
    'This is a best-effort public-page snapshot, not an official IKEA API feed.',
    'Products are discovered from category-page links and enriched from individual product pages.',
    'Missing dimensions or prices are intentionally omitted; do not infer them from product family names.',
    'Combination products, frames, interiors and fittings are tagged separately where recognizable.',
    'Availability and store stock are not included. Verify each product page before purchase.',
    'The scraper checks IKEA robots.txt before requesting configured category pages.'
  ],
  scrapeFailures: failures.slice(0, 50)
};
await writeFile(previousPath, JSON.stringify(output, null, 2) + '\n');
console.log(`Saved ${collected.size} scraped products (${products.length} total) to public/catalog.de.json.`);
if (failures.length) console.warn(`${failures.length} fetch/parse failures; see scrapeFailures in the snapshot.`);
