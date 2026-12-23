import { useEffect, useMemo, useState } from 'react';
import { Database, Download, ExternalLink, FileUp, Plus, Search, Clock3 } from 'lucide-react';
import type { Module, System } from './types';

type Product = {
  id: string; articleNo: string; name: string; system: System; kind?: string;
  widthCm?: number; heightCm?: number; depthCm?: number; priceEur?: number;
  imageUrl?: string; productUrl?: string; source?: string;
  dimensionsVerified?: boolean; updatedAt?: string;
};
type Snapshot = {
  schemaVersion: number; market: 'DE'; currency: 'EUR';
  provider: string; fetchedAt: string | null; importedAt?: string | null;
  productCount: number; products: Product[]; limitations?: string[];
};

const STORAGE_KEY = 'unified-ikea-planner.catalog.de.v1';
const EMPTY: Snapshot = {
  schemaVersion: 1, market: 'DE', currency: 'EUR', provider: 'Local catalogue',
  fetchedAt: null, importedAt: null, productCount: 0, products: [],
  limitations: ['No live IKEA feed is configured. Import a catalogue file you are entitled to use, then export and commit the snapshot to share it.'],
};

function parseCSV(text: string): Record<string, string>[] {
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) { row.push(cell); cell = ''; }
    else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); if (row.some(v => v.trim())) rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  row.push(cell); if (row.some(v => v.trim())) rows.push(row);
  if (rows.length < 2) throw new Error('CSV needs a header row and at least one product row.');
  const headers = rows[0].map(v => v.trim());
  return rows.slice(1).map(values => Object.fromEntries(headers.map((h, i) => [h, (values[i] || '').trim()])));
}
function optionalNumber(v: unknown): number | undefined {
  if (v === undefined || v === null || String(v).trim() === '') return undefined;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : undefined;
}
function normalizeProducts(input: unknown): Product[] {
  const list = Array.isArray(input) ? input : (input && typeof input === 'object' && Array.isArray((input as any).products) ? (input as any).products : null);
  if (!list) throw new Error('JSON must be a product array or a catalogue snapshot containing a products array.');
  const products = list.map((raw: any) => {
    const system = String(raw.system || raw.family || '').toUpperCase();
    const articleNo = String(raw.articleNo || raw.articleNumber || raw.itemNo || '').trim();
    const name = String(raw.name || raw.title || '').trim();
    if (!articleNo || !name || !['PAX', 'METOD'].includes(system)) return null;
    return {
      id: articleNo, articleNo, name, system: system as System, kind: raw.kind || undefined,
      widthCm: optionalNumber(raw.widthCm ?? raw.width_cm ?? raw.width),
      heightCm: optionalNumber(raw.heightCm ?? raw.height_cm ?? raw.height),
      depthCm: optionalNumber(raw.depthCm ?? raw.depth_cm ?? raw.depth),
      priceEur: optionalNumber(raw.priceEur ?? raw.price),
      imageUrl: raw.imageUrl || raw.image_url || undefined,
      productUrl: raw.productUrl || raw.product_url || undefined,
      source: raw.source || 'User-imported file',
      dimensionsVerified: raw.dimensionsVerified === true || String(raw.dimensionsVerified).toLowerCase() === 'true',
      updatedAt: raw.updatedAt || raw.updated_at || undefined,
    } as Product;
  }).filter(Boolean) as Product[];
  if (!products.length) throw new Error('No valid PAX or METOD products found. Each row needs articleNo, name and system (PAX or METOD).');
  return products;
}
function csvProducts(rows: Record<string, string>[]): Product[] {
  return normalizeProducts(rows.map(r => ({ ...r, priceEur: r.priceEur || r.price })));
}
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
function mergeProducts(base: Product[], incoming: Product[]) {
  const map = new Map(base.map(p => [p.articleNo, p]));
  incoming.forEach(p => map.set(p.articleNo, p));
  return [...map.values()].sort((a, b) => a.system.localeCompare(b.system) || a.name.localeCompare(b.name));
}

export default function CatalogBrowser({ onAdd }: { onAdd: (module: Omit<Module, 'id' | 'x' | 'z'>) => void }) {
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState<'ALL' | System>('ALL');

  useEffect(() => {
    let active = true;
    fetch('/catalog.de.json', { cache: 'no-store' })
      .then(r => { if (!r.ok) throw new Error('Committed catalogue snapshot is not available.'); return r.json(); })
      .then((base: Snapshot) => {
        let local: Snapshot | null = null;
        try { const saved = localStorage.getItem(STORAGE_KEY); if (saved) local = JSON.parse(saved); } catch {}
        if (!active) return;
        const products = mergeProducts(base.products || [], local?.products || []);
        setSnapshot({ ...base, products, productCount: products.length, importedAt: local?.importedAt || null });
      })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Could not load catalogue.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const products = useMemo(() => snapshot.products.filter(p =>
    (system === 'ALL' || p.system === system) &&
    `${p.name} ${p.articleNo}`.toLowerCase().includes(query.toLowerCase())
  ), [snapshot, system, query]);
  const date = snapshot.fetchedAt ? new Date(snapshot.fetchedAt).toLocaleString('de-DE') : 'Kein Feed-Zeitstempel';
  const saveImport = (incoming: Product[], source: string) => {
    const products = mergeProducts(snapshot.products, incoming);
    const next = { ...snapshot, provider: source, importedAt: new Date().toISOString(), productCount: products.length, products };
    setSnapshot(next); setError(''); setNotice(`${incoming.length} Produkte importiert. Änderungen sind zunächst nur in diesem Browser gespeichert.`);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); }
    catch { setNotice('Importiert, aber Browser-Speicher ist nicht verfügbar. Exportiere den Snapshot jetzt, damit nichts verloren geht.'); }
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      const content = await file.text();
      const incoming = file.name.toLowerCase().endsWith('.csv')
        ? csvProducts(parseCSV(content))
        : normalizeProducts(JSON.parse(content));
      saveImport(incoming, `Manual import: ${file.name}`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Import failed.'); }
  };
  const exportSnapshot = () => download('catalog.de.json', JSON.stringify({
    ...snapshot, schemaVersion: 1, market: 'DE', currency: 'EUR',
    fetchedAt: snapshot.fetchedAt, importedAt: new Date().toISOString(),
    productCount: snapshot.products.length,
    limitations: ['Manually maintained snapshot; not a live IKEA feed.', 'Verify article numbers, dimensions, product status and compatibility on IKEA Germany before purchase.'],
  }, null, 2) + '\n', 'application/json');
  const add = (p: Product) => onAdd({
    system: p.system, name: p.name, width: p.widthCm!, height: p.heightCm!, depth: p.depthCm!,
    articleNo: p.articleNo, priceEur: p.priceEur, productUrl: p.productUrl,
    color: p.system === 'PAX' ? '#e7e4dc' : '#d8d1c5',
    notes: `IKEA article ${p.articleNo}; source: ${p.source || snapshot.provider}. ${p.dimensionsVerified ? 'Dimensions marked verified by importer; re-check before purchase.' : 'Dimensions supplied but not independently verified; confirm before purchase.'}`,
  });

  return <section className="live-catalog">
    <div className="live-catalog-head">
      <div><span className="eyebrow">GERMANY PRODUCT DATA</span><h3><Database size={16}/> Catalogue snapshot</h3><p>Free hybrid mode: use permitted official files or your own product records. No background scraping, paid API or live-feed claim.</p></div>
      <div className="catalog-import-actions">
        <label className="catalog-refresh"><FileUp size={14}/> Import CSV / JSON<input type="file" accept=".csv,.json,text/csv,application/json" onChange={e => { void importFile(e.target.files?.[0]); e.currentTarget.value = ''; }}/></label>
        <button className="catalog-refresh" onClick={exportSnapshot} disabled={!snapshot.products.length}><Download size={14}/> Export snapshot</button>
      </div>
    </div>
    <div className="catalog-meta"><span>{snapshot.provider}</span><span><Clock3 size={13}/> Snapshot: {date}</span><b>{snapshot.productCount} products</b></div>
    {snapshot.importedAt && <p className="catalog-footnote">Browser import: {new Date(snapshot.importedAt).toLocaleString('de-DE')} · This local copy is not shared with other devices until you commit the exported JSON file to the repository.</p>}
    {error && <div className="catalog-message">{error}</div>}
    {notice && <div className="catalog-message">{notice}</div>}
    <div className="catalog-toolbar"><div className="search-box"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name or article number"/></div><div className="tabs"><button className={system === 'ALL' ? 'active' : ''} onClick={() => setSystem('ALL')}>All</button><button className={system === 'PAX' ? 'active' : ''} onClick={() => setSystem('PAX')}>PAX / KOMPLEMENT</button><button className={system === 'METOD' ? 'active' : ''} onClick={() => setSystem('METOD')}>METOD</button></div></div>
    {!loading && !error && !products.length && <div className="catalog-empty">No catalogue products yet. Import a CSV or JSON file containing PAX / METOD products. A template is documented in README.md.</div>}
    <div className="live-product-grid">{products.slice(0, 60).map(p => {
      const hasDims = Boolean(p.widthCm && p.heightCm && p.depthCm);
      const canAdd = hasDims && p.kind !== 'interior';
      return <article className="live-product" key={`${p.system}-${p.articleNo}`}>
        {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy"/> : <div className="product-placeholder"><Database size={19}/></div>}
        <div className="live-product-copy"><span className={`tag ${p.system.toLowerCase()}`}>{p.kind === 'interior' ? 'KOMPLEMENT' : p.system}</span><b>{p.name}</b><small>Art. {p.articleNo}</small>
          <small>{hasDims ? `${p.widthCm} × ${p.heightCm} × ${p.depthCm} cm` : 'Dimensions missing — cannot add to 3D plan'}</small>
          {p.dimensionsVerified && <small>Dimensions marked verified</small>}
          {typeof p.priceEur === 'number' && <small>{new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(p.priceEur)}</small>}
        </div>
        <div className="live-product-actions"><button title={canAdd ? 'Add as a planning block' : p.kind === 'interior' ? 'KOMPLEMENT belongs inside a PAX frame; not added as a room block' : 'Cannot add: dimensions missing'} disabled={!canAdd} onClick={() => add(p)}><Plus size={14}/> {p.kind === 'interior' ? 'Interior' : 'Add'}</button><a href={p.productUrl || `https://www.ikea.com/de/de/search/?q=${encodeURIComponent(p.articleNo)}`} target="_blank" rel="noreferrer" title="Open product at IKEA"><ExternalLink size={14}/></a></div>
      </article>;
    })}</div>
    <p className="catalog-footnote">CSV columns: articleNo, name, system, widthCm, heightCm, depthCm, priceEur, productUrl, imageUrl, source, dimensionsVerified. Missing dimensions stay missing; only complete products can be added to the 3D plan.</p>
  </section>;
}
