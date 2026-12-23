import { readFile } from 'node:fs/promises';

const path = new URL('../public/catalog.de.json', import.meta.url);
const data = JSON.parse(await readFile(path, 'utf8'));
if (data.schemaVersion !== 1 || data.market !== 'DE' || data.currency !== 'EUR' || !Array.isArray(data.products)) {
  throw new Error('Catalogue must use schemaVersion 1, market DE, currency EUR and a products array.');
}
const seen = new Set();
for (const [index, p] of data.products.entries()) {
  if (!p.articleNo || !p.name || !['PAX', 'METOD'].includes(p.system)) throw new Error(`Invalid product at index ${index}: articleNo, name and PAX/METOD system are required.`);
  if (seen.has(String(p.articleNo))) throw new Error(`Duplicate article number: ${p.articleNo}`);
  seen.add(String(p.articleNo));
  for (const key of ['widthCm', 'heightCm', 'depthCm', 'priceEur']) {
    if (p[key] !== undefined && (!Number.isFinite(p[key]) || p[key] <= 0)) throw new Error(`Invalid ${key} for article ${p.articleNo}`);
  }
  if (p.dimensionsVerified === true && !(p.widthCm && p.heightCm && p.depthCm)) throw new Error(`Verified dimensions incomplete for article ${p.articleNo}`);
}
data.productCount = data.products.length;
console.log(`Catalogue valid: ${data.productCount} products, market DE.`);
