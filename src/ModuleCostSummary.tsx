import { useMemo, useState } from 'react';
import { Download, Info } from 'lucide-react';
import type { Module } from './types';

export default function ModuleCostSummary({ modules }: { modules: Module[] }) {
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const euro = (value: number) => value.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
  const rows = useMemo(() => modules.map(module => {
    const raw = overrides[module.id];
    const price = raw === undefined ? module.priceEur : raw.trim() === '' ? undefined : Number(raw.replace(',', '.'));
    const valid = typeof price === 'number' && Number.isFinite(price) && price >= 0;
    return { module, price: valid ? price : undefined };
  }), [modules, overrides]);
  const totals = (['PAX', 'METOD'] as const).map(system => {
    const own = rows.filter(row => row.module.system === system);
    const known = own.filter(row => row.price !== undefined).reduce((sum, row) => sum + row.price!, 0);
    return { system, own, known, missing: own.filter(row => row.price === undefined).length };
  });
  const exportCSV = () => {
    const quote = (value: unknown) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    const lines = [['System','Module','Article number','Width cm','Height cm','Depth cm','Unit price EUR','Line total EUR','Price status']];
    rows.forEach(({ module, price }) => lines.push([module.system,module.name,module.articleNo || '',module.width,module.height,module.depth,price ?? '',price ?? '',price === undefined ? 'Missing — not included in total' : 'Entered/catalogue price'] as any));
    const csv = lines.map(line => line.map(quote).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'ikea-module-cost-summary.csv'; anchor.click(); URL.revokeObjectURL(url);
  };
  return <section className="cost-summary">
    <div className="cost-heading"><span className="eyebrow">LIVE PROJECT COSTS · IKEA GERMANY</span><h3>Selected-module cost summary</h3><p>Automatically follows the modules in your room plan. Add or remove modules to update quantities and totals.</p></div>
    {!modules.length ? <p className="cost-empty">No modules selected yet. Add PAX or METOD products to the plan to build your cost estimate.</p> : <>
      <div className="cost-columns">{totals.map(({system,own,known,missing}) => <article className="cost-card" key={system}>
        <div className="cost-card-head"><b>{system}</b><span>{own.length} selected {own.length === 1 ? 'module' : 'modules'}</span></div>
        {!own.length ? <p className="cost-empty">No {system} modules in this project.</p> : own.map(({module,price}) => <div className="cost-line" key={module.id}>
          <span><b>{module.name}</b><small>{module.width} × {module.height} × {module.depth} cm{module.articleNo ? ' · Art. '+module.articleNo : ' · no article number'}</small>{module.productUrl && <a className="cost-product-link" href={module.productUrl} target="_blank" rel="noreferrer">Open IKEA product page ↗</a>}</span>
          <label><input aria-label={module.name+' unit price in euros'} type="text" inputMode="decimal" placeholder="—" value={overrides[module.id] ?? (module.priceEur === undefined ? '' : String(module.priceEur))} onChange={event => setOverrides(current => ({...current,[module.id]:event.target.value}))}/> €</label>
          <strong>{price === undefined ? '—' : euro(price)}</strong>
        </div>)}
        <div className="cost-total"><span>Subtotal {missing ? '· excludes '+missing+' unpriced' : ''}</span><strong>{euro(known)}</strong></div>
        {missing > 0 && <div className="cost-unpriced"><b>{missing} module(s) need a price</b><span>Enter a current IKEA Germany unit price above. Missing prices are excluded, never treated as free.</span></div>}
      </article>)}</div>
      <div className="cost-summary-footer"><span><Info size={14}/> Total of priced modules only: missing prices are excluded.</span><button onClick={exportCSV}><Download size={14}/> Export cost CSV</button></div>
    </>}
    <p className="cost-footnote">Prices from the imported/local catalogue are snapshots, not live IKEA prices. Manually entered prices apply to this browser session and are not saved to the catalogue. Doors, fronts, interiors, fittings, legs/plinths, fillers, worktops, lighting, delivery and installation are included only if added as separate priced modules.</p>
  </section>;
}
