import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Plus, RefreshCw, Search, Database, Clock3 } from 'lucide-react';
import type { Module, System } from './types';

type Product = {
  id: string; articleNo: string; name: string; system: System;
  widthCm?: number; heightCm?: number; depthCm?: number; priceEur?: number;
  imageUrl?: string; productUrl?: string; source?: string; dimensionsVerified?: boolean;
};
type Snapshot = { provider?: string; fetchedAt?: string | null; productCount?: number; products?: Product[]; limitations?: string[] };

export default function CatalogBrowser({ onAdd }: { onAdd: (module: Omit<Module, 'id' | 'x'>) => void }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [system, setSystem] = useState<'ALL' | System>('ALL');

  async function load() {
    setLoading(true); setError('');
    try {
      const response = await fetch(`/catalog.de.json?refresh=${Date.now()}`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`Catalogue file unavailable (${response.status}).`);
      setSnapshot(await response.json());
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not load catalogue.'); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const products = useMemo(() => (snapshot?.products || []).filter(p =>
    (system === 'ALL' || p.system === system) &&
    `${p.name} ${p.articleNo}`.toLowerCase().includes(query.toLowerCase())
  ), [snapshot, system, query]);
  const date = snapshot?.fetchedAt ? new Date(snapshot.fetchedAt).toLocaleString('de-DE') : 'Noch nicht synchronisiert';
  const add = (p: Product) => onAdd({
    system: p.system, name: p.name, width: p.widthCm!, height: p.heightCm!, depth: p.depthCm!,
    color: p.system === 'PAX' ? '#e7e4dc' : '#d8d1c5',
    notes: `IKEA article ${p.articleNo}; imported from ${p.source || snapshot?.provider || 'catalogue'}. Verify fit and current details before purchase.`,
  });

  return <section className="live-catalog">
    <div className="live-catalog-head">
      <div><span className="eyebrow">GERMANY PRODUCT DATA</span><h3><Database size={16}/> Catalogue snapshot</h3><p>Search products with article numbers and published dimensions. Imported modules are planning blocks, not verified compatibility assemblies.</p></div>
      <button className="catalog-refresh" onClick={() => void load()} disabled={loading}><RefreshCw size={14} className={loading ? 'spin' : ''}/> Reload snapshot</button>
    </div>
    <div className="catalog-meta"><span>{snapshot?.provider || 'Provider not configured'}</span><span><Clock3 size={13}/> {date}</span><b>{snapshot?.productCount || 0} products</b></div>
    <div className="catalog-toolbar"><div className="search-box"><Search size={15}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search name or article number"/></div><div className="tabs"><button className={system === 'ALL' ? 'active' : ''} onClick={() => setSystem('ALL')}>All</button><button className={system === 'PAX' ? 'active' : ''} onClick={() => setSystem('PAX')}>PAX / KOMPLEMENT</button><button className={system === 'METOD' ? 'active' : ''} onClick={() => setSystem('METOD')}>METOD</button></div></div>
    {error && <div className="catalog-message">{error}</div>}
    {!loading && !error && !products.length && <div className="catalog-empty">No synced products yet. Configure the free provider key in GitHub and run “Refresh IKEA Germany catalogue”.</div>}
    <div className="live-product-grid">{products.slice(0, 60).map(p => {
      const hasDims = Boolean(p.widthCm && p.heightCm && p.depthCm);
      return <article className="live-product" key={`${p.system}-${p.articleNo}`}>
        {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy"/> : <div className="product-placeholder"><Database size={19}/></div>}
        <div className="live-product-copy"><span className={`tag ${p.system.toLowerCase()}`}>{p.system}</span><b>{p.name}</b><small>Art. {p.articleNo}</small>
          <small>{hasDims ? `${p.widthCm} × ${p.heightCm} × ${p.depthCm} cm` : 'Dimensions not supplied'}</small>
          {typeof p.priceEur === 'number' && <small>{new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(p.priceEur)}</small>}
        </div>
        <div className="live-product-actions"><button title={hasDims ? 'Add as a planning block' : 'Cannot add: dimensions missing'} disabled={!hasDims} onClick={() => add(p)}><Plus size={14}/> Add</button><a href={p.productUrl || `https://www.ikea.com/de/de/search/?q=${encodeURIComponent(p.articleNo)}`} target="_blank" rel="noreferrer" title="Open product at IKEA"><ExternalLink size={14}/></a></div>
      </article>;
    })}</div>
    {snapshot?.limitations?.length ? <p className="catalog-footnote">{snapshot.limitations.join(' ')}</p> : null}
  </section>;
}
