import { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Ruler, RotateCcw, AlertTriangle, CheckCircle2, Download, X, ExternalLink, Package } from 'lucide-react';

type System = 'PAX' | 'METOD';
type Wall = { id: number; length: string };
type CatalogueProduct = {
  id: string;
  articleNo: string;
  name: string;
  system: System;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  priceEur?: number;
  productUrl: string;
  dimensionsVerified: boolean;
  kind: string;
};
type ModuleItem = CatalogueProduct & { instanceId: number };
type Catalogue = { fetchedAt?: string; products: CatalogueProduct[]; productCount?: number };

function isUsableCabinet(product: CatalogueProduct, system: System): boolean {
  if (product.system !== system || !product.dimensionsVerified) return false;
  if (!(product.widthCm && product.heightCm && product.depthCm)) return false;
  if (system === 'PAX') return /PAX Korpus Kleiderschrank/i.test(product.name);
  // IKEA Germany catalogue uses "Oberschrank" for wall cabinets; include it
  // alongside Hochschrank, Unterschrank and Wandschrank. Use a real word
  // boundary so the matcher works in JavaScript (not a literal backslash-b).
  return /^METOD (Hochschrank|Unterschrank|Oberschrank|Wandschrank)(?: für Einbaugeräte)?\b/i.test(product.name)
    && !/Eck|Spüle|Spuel|Abzug|Kühlschrank|Kuehlschrank/i.test(product.name);
}

function buildModules(products: CatalogueProduct[], system: System, maxWidth: number, maxHeight: number, maxDepth: number): ModuleItem[] {
  const candidates = products
    .filter(p => isUsableCabinet(p, system))
    .filter(p => (p.widthCm || 0) <= maxWidth && (p.heightCm || 0) + 2 <= maxHeight && (p.depthCm || 0) + 2 <= maxDepth)
    .sort((a, b) => (b.widthCm || 0) - (a.widthCm || 0)
      || (a.priceEur ?? Number.MAX_SAFE_INTEGER) - (b.priceEur ?? Number.MAX_SAFE_INTEGER)
      || a.articleNo.localeCompare(b.articleNo));
  let remaining = Math.max(0, maxWidth - 4);
  const selected: ModuleItem[] = [];
  let instanceId = 1;
  while (remaining > 0) {
    const next = candidates.find(p => (p.widthCm || 0) <= remaining);
    if (!next) break;
    selected.push({ ...next, instanceId: instanceId++ });
    remaining -= next.widthCm || 0;
  }
  return selected;
}

export default function App() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [catalogueError, setCatalogueError] = useState('');
  const [fileName,setFileName] = useState('');
  const [image,setImage] = useState('');
  const [mark,setMark] = useState<{x:number;y:number}[]>([]);
  const [walls,setWalls] = useState<Wall[]>([{id:1,length:''},{id:2,length:''},{id:3,length:''}]);
  const [ceiling,setCeiling] = useState('240');
  const [depth,setDepth] = useState('65');
  const [targetWall,setTargetWall] = useState('1');
  const [system,setSystem] = useState<System>('PAX');
  const [generated,setGenerated] = useState(false);
  const [error,setError] = useState('');
  const [modules,setModules] = useState<ModuleItem[]>([]);
  const imageArea = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch(import.meta.env.BASE_URL + 'catalog.de.json')
      .then(response => { if (!response.ok) throw new Error('Catalogue request failed (' + response.status + ').'); return response.json(); })
      .then((data: Catalogue) => {
        if (!Array.isArray(data.products)) throw new Error('The catalogue file has no products list.');
        if (active) setCatalogue(data);
      })
      .catch(reason => { if (active) setCatalogueError(reason instanceof Error ? reason.message : 'Could not load the IKEA catalogue.'); });
    return () => { active = false; };
  }, []);

  const wall = walls.find(w => w.id === Number(targetWall));
  const wallLength = Number(wall?.length || 0);
  const catalogueProducts = catalogue?.products || [];
  const usableProducts = catalogueProducts.filter(p => isUsableCabinet(p, system));
  const fitWidth = Math.max(0, wallLength - 4);
  const modulesWidth = modules.reduce((sum,m)=>sum+(m.widthCm || 0),0);
  const pricedTotal = modules.reduce((sum,m)=>sum+(m.priceEur || 0),0);
  const missingPrices = modules.filter(m=>m.priceEur === undefined).length;
  const clearance = useMemo(() => {
    const issues: string[] = [];
    if (!Number.isFinite(wallLength) || wallLength <= 0) issues.push('Enter a valid length for the selected wall.');
    if (Number(ceiling) <= 0 || !Number.isFinite(Number(ceiling))) issues.push('Enter a valid ceiling height.');
    if (Number(depth) <= 0 || !Number.isFinite(Number(depth))) issues.push('Enter a valid usable depth.');
    if (wallLength <= 4) issues.push('The wall is too short to fit a cabinet with side clearance.');
    return issues;
  }, [wallLength,ceiling,depth]);

  const upload = (file?: File) => {
    setError(''); setGenerated(false); setModules([]); setMark([]);
    if (!file) { setImage(''); setFileName(''); return; }
    if (!['image/png','image/jpeg','image/webp'].includes(file.type)) { setError('Upload a PNG, JPG or WebP drawing/photo.'); return; }
    if (file.size > 12*1024*1024) { setError('The image must be 12 MB or smaller.'); return; }
    const reader = new FileReader();
    reader.onload = () => { setImage(String(reader.result)); setFileName(file.name); };
    reader.onerror = () => setError('Could not read the image. Please try another file.');
    reader.readAsDataURL(file);
  };
  const markImage = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!imageArea.current || mark.length >= 2) return;
    const rect=imageArea.current.getBoundingClientRect();
    const point={x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))};
    setMark(current=>[...current,point]); setError('');
  };
  const generate = () => {
    if (!image) { setError('Upload a drawing or photo first.'); return; }
    if (mark.length !== 2) { setError('No cupboard sketch has been identified. Mark the two opposite corners of the cupboard sketch on the uploaded image.'); return; }
    if (walls.length < 3 || walls.length > 4 || walls.some(w=>!w.length.trim() || !Number.isFinite(Number(w.length)) || Number(w.length)<=0)) { setError('Enter valid lengths for all 3 or 4 room walls.'); return; }
    if (!catalogue) { setError(catalogueError || 'The IKEA catalogue is still loading. Please try again.'); return; }
    if (clearance.length) { setError(clearance.join(' ')); setGenerated(false); setModules([]); return; }
    const next=buildModules(catalogueProducts,system,fitWidth,Number(ceiling),Number(depth));
    if (!next.length) {
      const dimensionEligible = catalogueProducts.filter(p=>isUsableCabinet(p,system));
      const heightEligible = dimensionEligible.filter(p=>(p.heightCm || 0)+2<=Number(ceiling));
      const depthEligible = dimensionEligible.filter(p=>(p.depthCm || 0)+2<=Number(depth));
      const reasons = [];
      if (!heightEligible.length) reasons.push('No catalogue cabinet is short enough for the entered ceiling height (2 cm installation allowance included).');
      if (!depthEligible.length) reasons.push('No catalogue cabinet is shallow enough for the entered clear depth (2 cm allowance included).');
      if (heightEligible.length && depthEligible.length) reasons.push('No compatible catalogue module width fits the selected wall.');
      if (!dimensionEligible.length) reasons.push('No verified cabinet-frame dimensions are available for this system in the current catalogue snapshot.');
      setError(reasons.join(' ')); setGenerated(false); setModules([]); return;
    }
    setModules(next); setGenerated(true); setError('');
  };
  const switchSystem = (next:System) => { setSystem(next); setGenerated(false); setModules([]); setError(''); };
  const exportCSV = () => {
    const rows=[['System','Article number','Product','Width cm','Height cm','Depth cm','Quantity','Unit price EUR','Line total EUR','IKEA product URL']];
    modules.forEach(m=>rows.push([system,m.articleNo,m.name,String(m.widthCm),String(m.heightCm),String(m.depthCm),'1',m.priceEur === undefined ? '' : String(m.priceEur),m.priceEur === undefined ? '' : String(m.priceEur),m.productUrl]));
    const csv=rows.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); const a=document.createElement('a');a.href=url;a.download=system.toLowerCase()+'-module-summary.csv';a.click();URL.revokeObjectURL(url);
  };
  const addWall=()=>{if(walls.length<4)setWalls(current=>[...current,{id:Math.max(...current.map(w=>w.id))+1,length:''}]);};
  const removeWall=(id:number)=>{if(walls.length>3){const next=walls.filter(w=>w.id!==id);setWalls(next);if(targetWall===String(id))setTargetWall(String(next[0].id));}};

  const displayPrice = (price?: number) => price === undefined ? 'Price unavailable' : price.toLocaleString('de-DE',{style:'currency',currency:'EUR'});

  return <main className="app">
    <header><div className="brand"><div className="brand-mark">I</div><div><span className="eyebrow">DRAWING-BASED INTERIOR PLANNING</span><h1>Unified IKEA Planner</h1></div></div><span className="market">IKEA Germany · catalogue snapshot</span></header>
    <section className="intro"><span className="step">01</span><div><h2>Upload your room or cupboard sketch</h2><p>Upload a drawing or photo, mark the cupboard area, enter the room dimensions, then generate a catalogue-based PAX or METOD module layout.</p></div></section>
    <div className="workflow">
      <section className="panel">
        <div className="section-title"><ImagePlus size={18}/><div><h3>1. Drawing or photo</h3><p>PNG, JPG or WebP · maximum 12 MB</p></div></div>
        {!image ? <label className="upload-zone"><ImagePlus size={28}/><b>Choose drawing or photo</b><span>Room plan, hand sketch or cupboard reference</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>upload(e.target.files?.[0])}/></label> :
          <><div className="image-mark-area" ref={imageArea} onClick={markImage}><img src={image} alt="Uploaded drawing to mark cupboard area"/>{mark.map((p,i)=><span className="mark-dot" key={i} style={{left:(p.x*100)+'%',top:(p.y*100)+'%'}}>{i+1}</span>)}{mark.length===2&&<div className="mark-rect" style={{left:(Math.min(mark[0].x,mark[1].x)*100)+'%',top:(Math.min(mark[0].y,mark[1].y)*100)+'%',width:(Math.abs(mark[0].x-mark[1].x)*100)+'%',height:(Math.abs(mark[0].y-mark[1].y)*100)+'%'}}/>}</div><div className="image-actions"><span>{fileName}</span><button className="text-button" onClick={()=>upload()}><X size={14}/> Remove image</button></div><p className="instruction">{mark.length===0?'Click the first corner of the cupboard sketch.':mark.length===1?'Click the opposite corner to mark the cupboard sketch.':'Cupboard area marked. You can clear the marks and try again.'}</p><button className="text-button" onClick={()=>setMark([])}><RotateCcw size={14}/> Reset cupboard marking</button></>}
        <p className="helper">The marked area is a manual reference, not automatic image recognition. The catalogue-based module fit uses the entered wall, ceiling and depth measurements.</p>
      </section>
      <section className="panel">
        <div className="section-title"><Ruler size={18}/><div><h3>2. Room dimensions</h3><p>Enter 3 or 4 wall lengths in centimetres.</p></div></div>
        <div className="wall-list">{walls.map((w,i)=><div className="wall-row" key={w.id}><label><span>Wall {i+1} length (cm)</span><input type="number" min="1" value={w.length} placeholder="e.g. 320" onChange={e=>setWalls(current=>current.map(item=>item.id===w.id?{...item,length:e.target.value}:item))}/></label>{walls.length===4&&<button className="remove-wall" onClick={()=>removeWall(w.id)} aria-label="Remove wall">×</button>}</div>)}</div>
        {walls.length===3&&<button className="text-button add-wall" onClick={addWall}>+ Add fourth wall</button>}
        <div className="form-grid"><label><span>Ceiling height (cm)</span><input type="number" min="1" value={ceiling} onChange={e=>setCeiling(e.target.value)}/></label><label><span>Clear depth in front of cupboard (cm)</span><input type="number" min="1" value={depth} onChange={e=>setDepth(e.target.value)}/></label></div>
        <label className="target-wall"><span>Wall to furnish</span><select value={targetWall} onChange={e=>setTargetWall(e.target.value)}>{walls.map((w,i)=><option key={w.id} value={w.id}>Wall {i+1} {w.length? '· '+w.length+' cm':''}</option>)}</select></label>
        <p className="helper">For an open section rather than a full room, enter the usable wall lengths and the clear depth available in front of the cabinet.</p>
      </section>
    </div>
    <section className="panel generator">
      <div className="section-title"><CheckCircle2 size={18}/><div><h3>3. Generate interior</h3><p>Uses cabinet products with verified dimensions from the saved IKEA Germany catalogue.</p></div></div>
      <div className="catalogue-status"><Package size={16}/>{catalogue ? <span>{catalogue.productCount ?? catalogueProducts.length} catalogue products · snapshot {catalogue.fetchedAt ? new Date(catalogue.fetchedAt).toLocaleString('de-DE') : 'date unavailable'} · {usableProducts.length} compatible {system} cabinet frames</span> : <span>{catalogueError || 'Loading saved IKEA catalogue…'}</span>}</div>
      <div className="system-switch"><button className={system==='PAX'?'selected':''} onClick={()=>switchSystem('PAX')}>PAX view</button><button className={system==='METOD'?'selected':''} onClick={()=>switchSystem('METOD')}>METOD view</button></div>
      <div className="clearance-grid"><div><span>Minimum selected module height + allowance</span><b>Catalogue based</b></div><div><span>Minimum selected module depth + allowance</span><b>Catalogue based</b></div><div><span>Selected wall</span><b>{wallLength||'—'} cm</b></div><div><span>Usable cabinet span</span><b>{Math.max(0,wallLength-4)} cm</b></div></div>
      <button className="generate-button" onClick={generate} disabled={!catalogue}>Generate {system} interior</button>
      {error&&<div className="error-box"><AlertTriangle size={17}/><span>{error}</span></div>}
      {generated&&modules.length>0&&<div className="results">
        <div className="success-line"><CheckCircle2 size={17}/> {system} catalogue fit and basic clearance checks passed. {modules.length} IKEA cabinet frames selected.</div>
        <div className="layout-preview"><div className="preview-heading"><b>{system} · front elevation</b><span>{modulesWidth} cm of {wallLength} cm wall used</span></div><div className="cabinet-row">{modules.map(m=><div className="cabinet" key={m.instanceId} style={{width:((m.widthCm || 0)/Math.max(1,modulesWidth)*100)+'%'}}><span>{m.widthCm} cm</span><small>{m.name}</small></div>)}</div><div className="leftover">Remaining wall width: {Math.max(0,wallLength-modulesWidth)} cm (includes 2 cm side clearance at each end).</div></div>
        <div className="module-table"><div className="table-head"><b>IKEA product / article no.</b><b>Dimensions (W × H × D)</b><b>Snapshot price</b></div>{modules.map(m=><div className="module-row" key={m.instanceId}><span><b>{m.name}</b><small>{system} · article {m.articleNo} · quantity 1</small><small><a href={m.productUrl} target="_blank" rel="noreferrer">Open IKEA product <ExternalLink size={11}/></a></small></span><span>{m.widthCm} × {m.heightCm} × {m.depthCm} cm</span><span>{displayPrice(m.priceEur)}</span></div>)}</div>
        <div className="cost-total"><span>Catalogue snapshot subtotal {missingPrices? '· '+missingPrices+' price(s) unavailable':''}</span><b>{pricedTotal.toLocaleString('de-DE',{style:'currency',currency:'EUR'})}</b></div>
        <p className="helper">Prices are scraped snapshots and may change. The subtotal covers selected cabinet frames only: doors/fronts, hinges, drawers, shelves/interiors, handles, legs/plinths, fillers and installation are not included unless selected as separate items.</p>
        <button className="export-button" onClick={exportCSV}><Download size={15}/> Export IKEA article and cost summary (CSV)</button>
      </div>}
      {!generated&&!error&&<p className="helper">The planner selects actual catalogue cabinet frames that fit the entered wall, ceiling height and clear depth. It does not yet infer shelves, drawers, doors or internal compartments from the uploaded sketch.</p>}
    </section>
    <footer>Catalogue snapshot from IKEA Germany public product pages. Prices and assortment can change. Verify final dimensions, product compatibility, installation clearance and current prices on IKEA before ordering. This is a preliminary fit check, not an IKEA installation certification.</footer>
  </main>;
}
