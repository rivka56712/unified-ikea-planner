import { useMemo, useState } from 'react';
import { Box, Download, ExternalLink, Plus, Ruler, Trash2, Cuboid, Grid2X2, AlertTriangle } from 'lucide-react';
import * as THREE from 'three';
import { catalog, starterModules } from './catalog';
import type { Module, Room, SpaceType, System } from './types';
import CatalogBrowser from './CatalogBrowser';
import SketchConverter from './SketchConverter';
import BuiltInVisualizer from './BuiltInVisualizer';
import ModuleCostSummary from './ModuleCostSummary';

const initialRoom: Room = { name:'Example room', type:'living-room', width:400, height:250, depth:350 };

function Scene3D({ modules, room }: { modules:Module[]; room:Room }) {
  const hostRef = (node:HTMLDivElement|null) => {
    if (!node || node.dataset.ready) return;
    node.dataset.ready='1';
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#f3f1ec');
    const camera = new THREE.PerspectiveCamera(42, node.clientWidth/340, 0.1, 2000);
    camera.position.set(room.width*.8,room.height*.8,room.depth*1.1); camera.lookAt(room.width/2,room.height/2,room.depth/2);
    const renderer = new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(window.devicePixelRatio,2)); renderer.setSize(node.clientWidth,340); node.appendChild(renderer.domElement);
    scene.add(new THREE.AmbientLight(0xffffff,2)); const light=new THREE.DirectionalLight(0xffffff,2); light.position.set(room.width,room.height*1.5,room.depth); scene.add(light);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(room.width,2,room.depth),new THREE.MeshStandardMaterial({color:'#dedbd3'})); floor.position.set(room.width/2,-1,room.depth/2); scene.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({color:'#ffffff',transparent:true,opacity:.32});
    const back = new THREE.Mesh(new THREE.BoxGeometry(room.width,room.height,2),wallMat); back.position.set(room.width/2,room.height/2,room.depth); scene.add(back);
    const side = new THREE.Mesh(new THREE.BoxGeometry(2,room.height,room.depth),wallMat); side.position.set(0,room.height/2,room.depth/2); scene.add(side);
    for (const m of modules) { const mesh=new THREE.Mesh(new THREE.BoxGeometry(m.width,m.height,m.depth),new THREE.MeshStandardMaterial({color:m.color,roughness:.8})); mesh.position.set(m.x+m.width/2,m.height/2,m.z+m.depth/2); scene.add(mesh); }
    renderer.render(scene,camera);
    const resize=()=>{ if(!node.isConnected)return; camera.aspect=node.clientWidth/340; camera.updateProjectionMatrix(); renderer.setSize(node.clientWidth,340); renderer.render(scene,camera); };
    window.addEventListener('resize',resize);
    (node as any).__cleanup=()=>{window.removeEventListener('resize',resize);renderer.dispose();};
  };
  return <div className="scene" ref={hostRef}><div className="scene-label"><Cuboid size={15}/> 3D concept view · schematic</div></div>;
}

const spaceTypes: {value:SpaceType;label:string}[] = [
  {value:'bedroom',label:'Bedroom'},{value:'kitchen',label:'Kitchen'},{value:'living-room',label:'Living room'},
  {value:'hallway',label:'Hallway'},{value:'office',label:'Office'},{value:'utility',label:'Utility room'},
  {value:'walk-in-wardrobe',label:'Walk-in wardrobe'},{value:'custom',label:'Custom space / zone'}
];

export default function App() {
  const [room,setRoom]=useState(initialRoom); const [modules,setModules]=useState(starterModules); const [system,setSystem]=useState<System>('PAX'); const [view,setView]=useState<'plan'|'elevation'|'3d'>('plan');
  const used=modules.reduce((s,m)=>s+m.width,0); const remaining=room.width-used;
  const warnings=modules.filter(m=>m.height>room.height || m.x+m.width>room.width || m.z+m.depth>room.depth || m.x<0 || m.z<0);
  const add=(name:string)=>{const item=catalog[system].find(x=>x.name===name)!;setModules(v=>[...v,{...item,id:crypto.randomUUID(),x:0,z:0}]);};
  const updateRoom=(key:'width'|'height'|'depth',value:number)=>setRoom(v=>({...v,[key]:value}));
  const updateModule=(id:string,key:'x'|'z'|'width'|'height'|'depth',value:number)=>setModules(v=>v.map(m=>m.id===id?{...m,[key]:value}:m));
  const exportJSON=()=>download('unified-ikea-project.json',JSON.stringify({schemaVersion:2,name:room.name,market:'DE',spaces:[{...room,modules}],disclaimer:'Planning concept only. Confirm all dimensions, article numbers, compatibility and prices with IKEA Germany.'},null,2),'application/json');
  const exportCSV=()=>download('shopping-list-draft.csv',['System,Module,Article number,Width cm,Height cm,Depth cm,Count,Unit price EUR,Line total EUR,Price status',''+modules.map(m=>[m.system,m.name,m.articleNo||'',m.width,m.height,m.depth,1,m.priceEur??'',m.priceEur??'',typeof m.priceEur==='number'?'Catalogue price':'Price missing — enter in cost summary'].map(csv).join(',')).join('\n')].join('\n'),'text/csv');
  const totals=useMemo(()=>modules.reduce((a,m)=>({...a,[m.system]:(a[m.system]||0)+1}),{} as Record<string,number>),[modules]);
  const typeLabel=spaceTypes.find(t=>t.value===room.type)?.label || 'Custom space';
  return <main className="app">
    <header><div className="brand"><div className="mark"><Box/></div><div><div className="eyebrow">ROOM & SPACE DESIGN</div><h1>Unified IKEA Planner</h1></div></div><div className="header-actions"><span className="pill">Germany · prototype</span><button className="primary" onClick={exportJSON}><Download size={16}/> Export project</button></div></header>
    <section className="intro"><div><div className="eyebrow">CURRENT PROJECT · {typeLabel.toUpperCase()}</div><h2>{room.name}</h2><p>Plan a complete room or a selected area. Combine IKEA systems and other furniture in one editable space model.</p></div><div className="stats"><div><strong>{room.width} cm</strong><span>width</span></div><div><strong>{room.depth} cm</strong><span>depth</span></div><div><strong>{modules.length}</strong><span>items</span></div></div></section>
    <div className="layout"><aside className="panel controls"><div className="panel-heading"><div><span className="eyebrow">CONFIGURATION</span><h3>Space details</h3></div><Ruler size={19}/></div>
      <div className="fields">
        <label><span>Space name</span><input value={room.name} onChange={e=>setRoom(v=>({...v,name:e.target.value}))}/></label>
        <label><span>Space type</span><select value={room.type} onChange={e=>setRoom(v=>({...v,type:e.target.value as SpaceType}))}>{spaceTypes.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
      </div>
      <div className="rule"/><div className="panel-heading"><div><span className="eyebrow">GEOMETRY · EDITABLE SAMPLE VALUES</span><h3>Space dimensions</h3></div></div>
      <div className="fields two">
        <label><span>Width (cm)</span><input type="number" min="1" value={room.width} onChange={e => updateRoom('width', Number(e.target.value))} /></label>
        <label><span>Height (cm)</span><input type="number" min="1" value={room.height} onChange={e => updateRoom('height', Number(e.target.value))} /></label>
        <label><span>Depth / length (cm)</span><input type="number" min="1" value={room.depth} onChange={e => updateRoom('depth', Number(e.target.value))} /></label>
      </div>
      <div className="rule"/><div className="panel-heading"><div><span className="eyebrow">ADD COMPONENTS</span><h3>Product system</h3></div></div>
      <div className="tabs"><button className={system==='PAX'?'active':''} onClick={()=>setSystem('PAX')}>PAX</button><button className={system==='METOD'?'active':''} onClick={()=>setSystem('METOD')}>METOD</button></div>
      <div className="catalog">{catalog[system].map(item=><button className="catalog-item" key={item.name} onClick={()=>add(item.name)}><span className="swatch" style={{background:item.color}}/><span><b>{item.name}</b><small>{item.width} × {item.height} × {item.depth} cm</small></span><Plus size={16}/></button>)}</div>
      <div className="rule"/><div className="panel-heading"><h3>Items in space</h3><span className="muted">{modules.length}</span></div>
      {!modules.length&&<p className="empty-items">No items placed yet. Add a module or catalogue product to start your layout.</p>}
      <div className="module-list">{modules.map(m=><div className="module" key={m.id}><div className="module-top"><span className={'tag '+m.system.toLowerCase()}>{m.system}</span><b>{m.name}</b><button className="icon-btn" aria-label="Remove item" onClick={()=>setModules(v=>v.filter(x=>x.id!==m.id))}><Trash2 size={15}/></button></div><div className="fields three"><label>X position<input type="number" value={m.x} onChange={e=>updateModule(m.id,'x',+e.target.value)}/></label><label>Z position<input type="number" value={m.z} onChange={e=>updateModule(m.id,'z',+e.target.value)}/></label><label>Width<input type="number" value={m.width} onChange={e=>updateModule(m.id,'width',+e.target.value)}/></label><label>Height<input type="number" value={m.height} onChange={e=>updateModule(m.id,'height',+e.target.value)}/></label><label>Depth<input type="number" value={m.depth} onChange={e=>updateModule(m.id,'depth',+e.target.value)}/></label></div></div>)}</div>
    </aside>
    <section className="workspace"><BuiltInVisualizer/><ModuleCostSummary modules={modules}/><SketchConverter roomWidth={room.width} roomHeight={room.height} roomDepth={room.depth} onConvert={items=>setModules(items)}/><div className="viewbar"><div><span className="eyebrow">DESIGN CANVAS</span><h3>{room.name} · layout</h3></div><div className="tabs view-tabs"><button className={view==='plan'?'active':''} onClick={()=>setView('plan')}><Grid2X2 size={15}/> Plan</button><button className={view==='elevation'?'active':''} onClick={()=>setView('elevation')}>Elevation</button><button className={view==='3d'?'active':''} onClick={()=>setView('3d')}><Cuboid size={15}/> 3D</button></div></div>
      {view==='3d'?<Scene3D modules={modules} room={room}/>:<div className="drawing"><svg viewBox={`-20 -25 ${room.width+40} ${view==='plan'?room.depth+55:room.height+55}`} role="img" aria-label={view==='plan'?'Top-down space plan':'Front elevation'}>
        <defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 L 0 0 0 10" fill="none" stroke="#e9e6df" strokeWidth=".35"/></pattern></defs>
        <rect x="0" y="0" width={room.width} height={view==='plan'?room.depth:room.height} fill="url(#grid)" stroke="#77746d" strokeWidth="1.2"/>
        {modules.map(m=><g key={m.id}><rect x={m.x} y={view==='plan'?room.depth-m.z-m.depth:room.height-m.height} width={m.width} height={view==='plan'?m.depth:m.height} fill={m.color} stroke="#6e6a62" strokeWidth=".8"/><text x={m.x+m.width/2} y={view==='plan'?room.depth-m.z-m.depth/2:room.height-m.height/2} fontSize="5" textAnchor="middle" dominantBaseline="middle" fill="#49463f">{m.system} {m.width}</text></g>)}
        <text x={room.width/2} y={view==='plan'?room.depth+13:-9} textAnchor="middle" fontSize="6" fill="#5b5851">{room.width} cm</text>
      </svg><div className="drawing-note">{view==='plan'?'Top view · items positioned with X and Z coordinates':'Front elevation · item heights shown from floor level'}</div></div>}
      <div className="checks"><div className="check"><span className="eyebrow">WIDTH OCCUPIED</span><strong>{used} / {room.width} cm</strong><div className="meter"><i style={{width:`${Math.min(100,used/Math.max(1,room.width)*100)}%`}}/></div><small>{remaining>=0?`${remaining} cm unoccupied by summed widths`:`${Math.abs(remaining)} cm over summed width`}</small></div><div className="check"><span className="eyebrow">SYSTEM MIX</span><strong>{totals.PAX||0} PAX · {totals.METOD||0} METOD</strong><small>One shared space model</small></div><div className="check"><span className="eyebrow">BOUNDARY CHECK</span><strong className={warnings.length?'bad':'good'}>{warnings.length?'Needs attention':'Basic checks pass'}</strong><small>Checks item bounds against space dimensions</small></div></div>
      {warnings.length>0&&<div className="warning"><AlertTriangle size={17}/><span>{warnings.length} item(s) extend beyond the space boundaries or exceed its height.</span></div>}
      <div className="handoff"><div><span className="eyebrow">PLANNER HAND-OFF</span><h3>Continue in IKEA planners</h3><p>Open the official German planners in separate tabs. This prototype does not inject a project into IKEA or generate IKEA planning codes.</p></div><div className="handoff-buttons"><a href="https://www.ikea.com/de/de/planners/" target="_blank" rel="noreferrer">IKEA planner overview <ExternalLink size={14}/></a><a href="https://www.ikea.com/addon-app/storageone/pax/web/latest/de/de/" target="_blank" rel="noreferrer">Open PAX planner <ExternalLink size={14}/></a><a href="https://kitchen.planner.ikea.com/de/de/" target="_blank" rel="noreferrer">Open kitchen / METOD planner <ExternalLink size={14}/></a></div></div>
      <div className="export-row"><div><b>Combined draft shopping list</b><small>CSV includes the current module list and any catalogue prices; missing prices remain blank. Cost edits are reflected in the cost summary.</small></div><button onClick={exportCSV}><Download size={15}/> Export CSV</button></div>
      <CatalogBrowser onAdd={(product) => setModules(v => [...v, { ...product, id: crypto.randomUUID(), x:0, z:0 }])} />
    </section></div>
    <footer>Prototype v0.2 · Geometry shown here is editable sample data, not a recommended room size. Doors, windows, irregular boundaries and non-IKEA furniture are planned extensions.</footer>
  </main>;
}
function csv(v:unknown){const s=String(v??'');return `"${s.replaceAll('"','""')}"`;}
function download(name:string,content:string,type:string){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
