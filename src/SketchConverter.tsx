import { useMemo, useState } from 'react';
import { ImagePlus, WandSparkles, X, Ruler, Info } from 'lucide-react';
import { catalog } from './catalog';
import type { Module, System } from './types';

type Props = {
  roomWidth: number;
  roomHeight: number;
  roomDepth: number;
  onConvert: (items: Module[]) => void;
};

export default function SketchConverter({ roomWidth, roomHeight, roomDepth, onConvert }: Props) {
  const [fileName,setFileName]=useState('');
  const [preview,setPreview]=useState('');
  const [width,setWidth]=useState(roomWidth);
  const [height,setHeight]=useState(roomHeight);
  const [depth,setDepth]=useState(roomDepth);
  const [system,setSystem]=useState<System>('PAX');
  const [error,setError]=useState('');
  const [result,setResult]=useState<Module[]>([]);

  const candidates=useMemo(()=>catalog[system].filter(p=>p.width>0&&p.height<=height&&p.depth<=depth).sort((a,b)=>b.width-a.width),[system,height,depth]);
  const fit=useMemo(()=>{
    const target=Math.max(0,Math.floor(width));
    const dp: {covered:number; items:number[]}[]=Array.from({length:target+1},()=>({covered:-1,items:[]}));
    dp[0]={covered:0,items:[]};
    for(let w=0;w<=target;w++){
      if(dp[w].covered<0)continue;
      for(let i=0;i<candidates.length;i++){
        const next=w+candidates[i].width;
        if(next<=target && dp[next].covered<0)dp[next]={covered:next,items:[...dp[w].items,i]};
      }
    }
    let best=target;while(best>0&&dp[best].covered<0)best--;
    return {covered:best,items:dp[best]?.items.map(i=>candidates[i])??[]};
  },[width,candidates]);
  const upload=(file?:File)=>{
    setError('');setResult([]);
    if(!file){setPreview('');setFileName('');return;}
    if(!['image/png','image/jpeg','image/webp'].includes(file.type)){setError('Please choose a PNG, JPG or WebP image.');return;}
    if(file.size>12*1024*1024){setError('Image must be 12 MB or smaller.');return;}
    const reader=new FileReader();
    reader.onload=()=>{setPreview(String(reader.result));setFileName(file.name);};
    reader.onerror=()=>setError('Could not read this image. Please try another file.');
    reader.readAsDataURL(file);
  };
  const convert=()=>{
    if(!Number.isFinite(width)||!Number.isFinite(height)||!Number.isFinite(depth)||width<=0||height<=0||depth<=0){setError('Enter positive width, height and depth values in centimetres.');return;}
    if(!fit.items.length){setError('No starter modules fit these dimensions. Increase the available width, height or depth.');return;}
    const next=fit.items.map((p,i)=>({...p,id:crypto.randomUUID(),x:fit.items.slice(0,i).reduce((s,v)=>s+v.width,0),z:0}));
    setResult(next);setError('');onConvert(next);
  };
  return <section className="sketch-converter">
    <div className="sketch-head"><div><span className="eyebrow">IMAGE-ASSISTED START</span><h3>Sketch to IKEA layout</h3><p>Upload a photo or drawing as a reference, enter its real dimensions, and create a first-fit PAX or METOD layout.</p></div><ImagePlus size={21}/></div>
    <div className="sketch-grid">
      <div className="sketch-upload">
        {preview?<div className="sketch-preview"><img src={preview} alt="Uploaded room or furniture sketch"/><button type="button" className="sketch-remove" onClick={()=>upload()} aria-label="Remove uploaded image"><X size={15}/></button></div>:<label className="sketch-drop"><ImagePlus size={25}/><b>Upload sketch or photo</b><span>PNG, JPG or WebP · max 12 MB</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>upload(e.target.files?.[0])}/></label>}
        {fileName&&<small className="sketch-filename">{fileName}</small>}
      </div>
      <div className="sketch-inputs">
        <label><span>Convert to system</span><select value={system} onChange={e=>{setSystem(e.target.value as System);setResult([]);}}><option value="PAX">IKEA PAX wardrobe</option><option value="METOD">IKEA METOD kitchen</option></select></label>
        <div className="fields three">
          <label><span>Run width (cm)</span><input type="number" min="1" value={width} onChange={e=>setWidth(+e.target.value)}/></label>
          <label><span>Max height (cm)</span><input type="number" min="1" value={height} onChange={e=>setHeight(+e.target.value)}/></label>
          <label><span>Max depth (cm)</span><input type="number" min="1" value={depth} onChange={e=>setDepth(+e.target.value)}/></label>
        </div>
        <div className="fit-summary"><Ruler size={15}/><span>Fits <b>{fit.covered} cm</b> of {Math.max(0,width)} cm · {Math.max(0,width-fit.covered)} cm remaining · {fit.items.length} modules</span></div>
        <button type="button" className="sketch-convert" onClick={convert}><WandSparkles size={16}/> Generate {system} draft</button>
      </div>
    </div>
    <div className="sketch-note"><Info size={14}/><span>The image is stored only in this browser session and is not automatically interpreted by AI/OCR. Enter the measurements shown on your sketch. The converter packs available starter-catalogue modules across one straight run; it does not infer drawers, doors, interiors, plumbing, corner units or exact IKEA compatibility.</span></div>
    {error&&<p className="sketch-error">{error}</p>}
    {result.length>0&&<p className="sketch-success">Added {result.length} draft {system} modules to the current plan. Review every module's position and dimensions before using the layout.</p>}
  </section>;
}
