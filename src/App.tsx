import { useMemo, useRef, useState } from 'react';
import { ImagePlus, Ruler, RotateCcw, AlertTriangle, CheckCircle2, Download, X } from 'lucide-react';

type System = 'PAX' | 'METOD';
type Wall = { id: number; length: string };
type ModuleItem = { id: number; name: string; width: number; height: number; depth: number; price: string };

const specs = {
  PAX: { depth: 58, height: 236, clearanceDepth: 60, clearanceHeight: 238, widths: [100,75,50] },
  METOD: { depth: 60, height: 200, clearanceDepth: 62, clearanceHeight: 202, widths: [80,60,40,20] }
};

function makeModules(system: System, available: number): ModuleItem[] {
  const widths = specs[system].widths;
  let left = Math.max(0, Math.floor(available));
  const result: ModuleItem[] = [];
  let id = 1;
  for (const width of widths) while (left >= width) {
    result.push({ id: id++, name: system === 'PAX' ? 'PAX wardrobe frame' : 'METOD high cabinet', width, height: specs[system].height, depth: specs[system].depth, price: '' });
    left -= width;
  }
  return result;
}

export default function App() {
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
  const [imageSize,setImageSize] = useState<{w:number;h:number}|null>(null);
  const imageArea = useRef<HTMLDivElement>(null);

  const wall = walls.find(w => w.id === Number(targetWall));
  const wallLength = Number(wall?.length || 0);
  const spec = specs[system];
  const clearance = useMemo(() => {
    const issues: string[] = [];
    if (!Number.isFinite(wallLength) || wallLength <= 0) issues.push('Enter a valid length for the selected wall.');
    if (wallLength < 1) issues.push('The selected wall has no usable length.');
    if (Number(ceiling) < spec.clearanceHeight) issues.push(system + ' needs at least ' + spec.clearanceHeight + ' cm ceiling height for this cabinet configuration.');
    if (Number(depth) < spec.clearanceDepth) issues.push(system + ' needs at least ' + spec.clearanceDepth + ' cm clear depth.');
    if (wallLength <= 4) issues.push('The wall is too short to fit a cabinet with side clearance.');
    return issues;
  }, [wallLength,ceiling,depth,system,spec.clearanceHeight,spec.clearanceDepth]);
  const fitWidth = Math.max(0, wallLength - 4);
  const modulesWidth = modules.reduce((sum,m)=>sum+m.width,0);
  const pricedTotal = modules.reduce((sum,m)=>sum+(m.price.trim() && Number.isFinite(Number(m.price.replace(',','.'))) ? Number(m.price.replace(',','.')) : 0),0);
  const missingPrices = modules.filter(m=>!m.price.trim() || !Number.isFinite(Number(m.price.replace(',','.')))).length;

  const upload = (file?: File) => {
    setError(''); setGenerated(false); setModules([]); setMark([]);
    if (!file) { setImage(''); setFileName(''); setImageSize(null); return; }
    if (!['image/png','image/jpeg','image/webp'].includes(file.type)) { setError('Upload a PNG, JPG or WebP drawing/photo.'); return; }
    if (file.size > 12*1024*1024) { setError('The image must be 12 MB or smaller.'); return; }
    const reader = new FileReader();
    reader.onload = () => { const src=String(reader.result); setImage(src); setFileName(file.name); };
    reader.onerror = () => setError('Could not read the image. Please try another file.');
    reader.readAsDataURL(file);
  };
  const markImage = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!imageArea.current || mark.length >= 2) return;
    const rect=imageArea.current.getBoundingClientRect();
    const point={x:Math.max(0,Math.min(1,(event.clientX-rect.left)/rect.width)),y:Math.max(0,Math.min(1,(event.clientY-rect.top)/rect.height))};
    setMark(current=>[...current,point]);
    setError('');
  };
  const generate = () => {
    if (!image) { setError('Upload a drawing or photo first.'); return; }
    if (mark.length !== 2) { setError('No cupboard sketch has been identified. Mark the two opposite corners of the cupboard sketch on the uploaded image.'); return; }
    if (walls.length < 3 || walls.length > 4 || walls.some(w=>!w.length.trim() || !Number.isFinite(Number(w.length)) || Number(w.length)<=0)) { setError('Enter valid lengths for all 3 or 4 room walls.'); return; }
    if (!Number.isFinite(Number(ceiling)) || Number(ceiling)<=0 || !Number.isFinite(Number(depth)) || Number(depth)<=0) { setError('Enter a valid ceiling height and usable room depth.'); return; }
    if (clearance.length) { setError(clearance.join(' ')); setGenerated(false); setModules([]); return; }
    const next=makeModules(system,fitWidth);
    if (!next.length) { setError('No ' + system + ' module fits this wall after allowing 2 cm side clearance at each end.'); setGenerated(false); setModules([]); return; }
    setModules(next); setGenerated(true); setError('');
  };
  const switchSystem = (next:System) => {
    setSystem(next); setGenerated(false); setModules([]); setError('');
  };
  const updatePrice = (id:number,value:string) => setModules(current=>current.map(m=>m.id===id?{...m,price:value}:m));
  const exportCSV = () => {
    const rows=[['System','Module','Width cm','Height cm','Depth cm','Quantity','Unit price EUR','Line total EUR']];
    modules.forEach(m=>rows.push([system,m.name,String(m.width),String(m.height),String(m.depth),'1',m.price,m.price.trim()?String(Number(m.price.replace(',','.'))):'']));
    const csv=rows.map(row=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); const a=document.createElement('a');a.href=url;a.download=system.toLowerCase()+'-module-summary.csv';a.click();URL.revokeObjectURL(url);
  };
  const addWall=()=>{if(walls.length<4)setWalls(current=>[...current,{id:Math.max(...current.map(w=>w.id))+1,length:''}]);};
  const removeWall=(id:number)=>{if(walls.length>3){const next=walls.filter(w=>w.id!==id);setWalls(next);if(targetWall===String(id))setTargetWall(String(next[0].id));}};

  return <main className="app">
    <header><div className="brand"><div className="brand-mark">I</div><div><span className="eyebrow">DRAWING-BASED INTERIOR PLANNING</span><h1>Unified IKEA Planner</h1></div></div><span className="market">IKEA Germany · planning concept</span></header>
    <section className="intro"><span className="step">01</span><div><h2>Upload your room or cupboard sketch</h2><p>Upload a drawing or photo, mark the cupboard area, enter the room dimensions, then generate a PAX or METOD module layout.</p></div></section>
    <div className="workflow">
      <section className="panel">
        <div className="section-title"><ImagePlus size={18}/><div><h3>1. Drawing or photo</h3><p>PNG, JPG or WebP · maximum 12 MB</p></div></div>
        {!image ? <label className="upload-zone"><ImagePlus size={28}/><b>Choose drawing or photo</b><span>Room plan, hand sketch or cupboard reference</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>upload(e.target.files?.[0])}/></label> :
          <><div className="image-mark-area" ref={imageArea} onClick={markImage}><img src={image} alt="Uploaded drawing to mark cupboard area"/>{mark.map((p,i)=><span className="mark-dot" key={i} style={{left:(p.x*100)+'%',top:(p.y*100)+'%'}}>{i+1}</span>)}{mark.length===2&&<div className="mark-rect" style={{left:(Math.min(mark[0].x,mark[1].x)*100)+'%',top:(Math.min(mark[0].y,mark[1].y)*100)+'%',width:(Math.abs(mark[0].x-mark[1].x)*100)+'%',height:(Math.abs(mark[0].y-mark[1].y)*100)+'%'}}/>}</div><div className="image-actions"><span>{fileName}</span><button className="text-button" onClick={()=>upload()}><X size={14}/> Remove image</button></div><p className="instruction">{mark.length===0?'Click the first corner of the cupboard sketch.':mark.length===1?'Click the opposite corner to mark the cupboard sketch.':'Cupboard area marked. You can clear the marks and try again.'}</p><button className="text-button" onClick={()=>setMark([])}><RotateCcw size={14}/> Reset cupboard marking</button></>}
        <p className="helper">The two marked points confirm which part of the drawing represents the intended cupboard. They are used as a visual reference; dimensions are taken from the room measurements below.</p>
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
      <div className="section-title"><CheckCircle2 size={18}/><div><h3>3. Generate interior</h3><p>Compare a PAX or METOD layout for the selected wall.</p></div></div>
      <div className="system-switch"><button className={system==='PAX'?'selected':''} onClick={()=>switchSystem('PAX')}>PAX view</button><button className={system==='METOD'?'selected':''} onClick={()=>switchSystem('METOD')}>METOD view</button></div>
      <div className="clearance-grid"><div><span>Required ceiling height</span><b>{spec.clearanceHeight} cm</b></div><div><span>Required clear depth</span><b>{spec.clearanceDepth} cm</b></div><div><span>Selected wall</span><b>{wallLength||'—'} cm</b></div><div><span>Usable cabinet span</span><b>{Math.max(0,wallLength-4)} cm</b></div></div>
      <button className="generate-button" onClick={generate}>Generate {system} interior</button>
      {error&&<div className="error-box"><AlertTriangle size={17}/><span>{error}</span></div>}
      {generated&&modules.length>0&&<div className="results">
        <div className="success-line"><CheckCircle2 size={17}/> {system} clearance checks passed. {modules.length} modules generated.</div>
        <div className="layout-preview"><div className="preview-heading"><b>{system} · front elevation</b><span>{modulesWidth} cm of {wallLength} cm wall used</span></div><div className="cabinet-row">{modules.map(m=><div className="cabinet" key={m.id} style={{width:(m.width/Math.max(1,modulesWidth)*100)+'%'}}><span>{m.width} cm</span><small>{m.name}</small></div>)}</div><div className="leftover">Remaining wall width: {Math.max(0,wallLength-modulesWidth)} cm (includes 2 cm side clearance at each end where applicable).</div></div>
        <div className="module-table"><div className="table-head"><b>Modules used</b><b>Dimensions (W × H × D)</b><b>Unit price</b></div>{modules.map(m=><div className="module-row" key={m.id}><span><b>{m.name}</b><small>{system} · quantity 1</small></span><span>{m.width} × {m.height} × {m.depth} cm</span><label><input type="text" inputMode="decimal" placeholder="Enter €" value={m.price} onChange={e=>updatePrice(m.id,e.target.value)}/> €</label></div>)}</div>
        <div className="cost-total"><span>Subtotal for priced modules {missingPrices? '· '+missingPrices+' price(s) missing':''}</span><b>{pricedTotal.toLocaleString('de-DE',{style:'currency',currency:'EUR'})}</b></div>
        <p className="helper">Only entered prices are included. Prices are not live IKEA quotes. Add fronts, interiors, fittings, legs/plinths, fillers and installation separately if required.</p>
        <button className="export-button" onClick={exportCSV}><Download size={15}/> Export module and cost summary (CSV)</button>
      </div>}
      {!generated&&!error&&<p className="helper">A result is generated only when an image is uploaded, a cupboard area is marked and all selected-system clearance checks pass.</p>}
    </section>
    <footer>Planning aid only. Verify final dimensions, product compatibility, assembly clearance and current IKEA Germany prices before ordering.</footer>
  </main>;
}
