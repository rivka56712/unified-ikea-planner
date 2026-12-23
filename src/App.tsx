import { useMemo, useState } from 'react';
import { Box, Download, ExternalLink, Plus, Ruler, Trash2, Cuboid, Grid2X2, AlertTriangle } from 'lucide-react';
import * as THREE from 'three';
import { catalog, starterModules } from './catalog';
import type { Module, Room, System } from './types';
import CatalogBrowser from './CatalogBrowser';

const initialRoom: Room = { width:166, height:240, depth:100, leftClearance:67, rightClearance:100 };

function Scene3D({ modules, room }: { modules:Module[]; room:Room }) {
  const hostRef = (node:HTMLDivElement|null) => {
    if (!node || node.dataset.ready) return;
    node.dataset.ready='1';
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#f3f1ec');
    const camera = new THREE.PerspectiveCamera(42, node.clientWidth/340, 0.1, 1000);
    camera.position.set(260,210,310); camera.lookAt(room.width/2,110,25);
    const renderer = new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(Math.min(window.devicePixelRatio,2)); renderer.setSize(node.clientWidth,340); node.appendChild(renderer.domElement);
    scene.add(new THREE.AmbientLight(0xffffff,2)); const light=new THREE.DirectionalLight(0xffffff,2); light.position.set(100,300,200); scene.add(light);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(room.width+30,2,room.depth+30),new THREE.MeshStandardMaterial({color:'#dedbd3'})); floor.position.set(room.width/2,-2,room.depth/2); scene.add(floor);
    const wallMat = new THREE.MeshStandardMaterial({color:'#ffffff',transparent:true,opacity:.32});
    const back = new THREE.Mesh(new THREE.BoxGeometry(room.width,room.height,2),wallMat); back.position.set(room.width/2,room.height/2,room.depth); scene.add(back);
    for (const m of modules) { const mesh=new THREE.Mesh(new THREE.BoxGeometry(m.width,m.height,m.depth),new THREE.MeshStandardMaterial({color:m.color,roughness:.8})); mesh.position.set(m.x+m.width/2,m.height/2,m.depth/2); scene.add(mesh); }
    renderer.render(scene,camera);
    const resize=()=>{ if(!node.isConnected)return; camera.aspect=node.clientWidth/340; camera.updateProjectionMatrix(); renderer.setSize(node.clientWidth,340); renderer.render(scene,camera); };
    window.addEventListener('resize',resize);
    (node as any).__cleanup=()=>{window.removeEventListener('resize',resize);renderer.dispose();};
  };
  return <div className="scene" ref={hostRef}><div className="scene-label"><Cuboid size={15}/> 3D concept view · schematic, not to scale in perspective</div></div>;
}

export default function App() {
  const [room,setRoom]=useState(initialRoom); const [modules,setModules]=useState(starterModules); const [system,setSystem]=useState<System>('PAX'); const [view,setView]=useState<'plan'|'elevation'|'3d'>('plan');
  const used=modules.reduce((s,m)=>s+m.width,0); const remaining=room.width-used;
  const warnings=modules.filter(m=>m.height>room.height || m.x+m.width>room.width);
  const add=(name:string)=>{const item=catalog[system].find(x=>x.name===name)!;setModules(v=>[...v,{...item,id:crypto.randomUUID(),x:v.reduce((s,m)=>Math.max(s,m.x+m.width),0)}]);};
  const updateRoom=(key:keyof Room,value:number)=>setRoom(v=>({...v,[key]:value}));
  const updateModule=(id:string,key:'x'|'width'|'height'|'depth',value:number)=>setModules(v=>v.map(m=>m.id===id?{...m,[key]:value}:m));
  const exportJSON=()=>download('unified-ikea-project.json',JSON.stringify({name:'Hallway wardrobe',market:'DE',room,modules,disclaimer:'Planning concept only. Confirm all dimensions, article numbers, compatibility and prices with IKEA Germany.'},null,2),'application/json');
  const exportCSV=()=>download('shopping-list-draft.csv',['System,Module,Width cm,Height cm,Depth cm,Count,Verified article number',''+modules.map(m=>[m.system,m.name,m.width,m.height,m.depth,1,'NOT VERIFIED'].map(csv).join(',')).join('\n')].join('\n'),'text/csv');
  const totals=useMemo(()=>modules.reduce((a,m)=>({...a,[m.system]:(a[m.system]||0)+1}),{} as Record<string,number>),[modules]);
  return <main className="app">
    <header><div className="brand"><div className="mark"><Box/></div><div><div className="eyebrow">ROOM & STORAGE DESIGN</div><h1>Unified IKEA Planner</h1></div></div><div className="header-actions"><span className="pill">Germany · prototype</span><button className="primary" onClick={exportJSON}><Download size={16}/> Export project</button></div></header>
    <section className="intro"><div><div className="eyebrow">CURRENT PROJECT</div><h2>Hallway wardrobe</h2><p>Mix PAX and METOD modules in one room model, then prepare planner hand-off and a combined draft list.</p></div><div className="stats"><div><strong>{room.width} cm</strong><span>available width</span></div><div><strong>{room.height} cm</strong><span>room height</span></div><div><strong>{modules.length}</strong><span>modules</span></div></div></section>
    <div className="layout"><aside className="panel controls"><div className="panel-heading"><div><span className="eyebrow">CONFIGURATION</span><h3>Room dimensions</h3></div><Ruler size={19}/></div>
      <div className="fields two">
        <label><span>Width (cm)</span><input type="number" value={room.width} onChange={e => updateRoom('width', Number(e.target.value))} /></label>
        <label><span>Height (cm)</span><input type="number" value={room.height} onChange={e => updateRoom('height', Number(e.target.value))} /></label>
        <label><span>Depth (cm)</span><input type="number" value={room.depth} onChange={e => updateRoom('depth', Number(e.target.value))} /></label>
        <label><span>Left clearance (cm)</span><input type="number" value={room.leftClearance} onChange={e => updateRoom('leftClearance', Number(e.target.value))} /></label>
        <label><span>Right clearance (cm)</span><input type="number" value={room.rightClearance} onChange={e => updateRoom('rightClearance', Number(e.target.value))} /></label>
      </div>
      <div className="rule"/><div className="panel-heading"><div><span className="eyebrow">ADD COMPONENTS</span><h3>Product system</h3></div></div>
      <div className="tabs"><button className={system==='PAX'?'active':''} onClick={()=>setSystem('PAX')}>PAX</button><button className={system==='METOD'?'active':''} onClick={()=>setSystem('METOD')}>METOD</button></div>
      <div className="catalog">{catalog[system].map(item=><button className="catalog-item" key={item.name} onClick={()=>add(item.name)}><span className="swatch" style={{background:item.color}}/><span><b>{item.name}</b><small>{item.width} × {item.height} × {item.depth} cm</small></span><Plus size={16}/></button>)}</div>
      <div className="rule"/><div className="panel-heading"><h3>Modules in project</h3><span className="muted">{modules.length}</span></div>
      <div className="module-list">{modules.map(m=><div className="module" key={m.id}><div className="module-top"><span className={'tag '+m.system.toLowerCase()}>{m.system}</span><b>{m.name}</b><button className="icon-btn" aria-label="Remove module" onClick={()=>setModules(v=>v.filter(x=>x.id!==m.id))}><Trash2 size={15}/></button></div><div className="fields three"><label>X start<input type="number" value={m.x} onChange={e=>updateModule(m.id,'x',+e.target.value)}/></label><label>Width<input type="number" value={m.width} onChange={e=>updateModule(m.id,'width',+e.target.value)}/></label><label>Height<input type="number" value={m.height} onChange={e=>updateModule(m.id,'height',+e.target.value)}/></label></div></div>)}</div>
    </aside>
    <section className="workspace"><div className="viewbar"><div><span className="eyebrow">DESIGN CANVAS</span><h3>Combined room layout</h3></div><div className="tabs view-tabs"><button className={view==='plan'?'active':''} onClick={()=>setView('plan')}><Grid2X2 size={15}/> Plan</button><button className={view==='elevation'?'active':''} onClick={()=>setView('elevation')}>Elevation</button><button className={view==='3d'?'active':''} onClick={()=>setView('3d')}><Cuboid size={15}/> 3D</button></div></div>
      {view==='3d'?<Scene3D modules={modules} room={room}/>:<div className="drawing"><svg viewBox={`-20 -25 ${room.width+40} ${view==='plan'?room.depth+55:room.height+55}`} role="img" aria-label={view==='plan'?'Top-down room plan':'Front elevation'}>
        <defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M 10 0 L 0 0 0 10" fill="none" stroke="#e9e6df" strokeWidth=".35"/></pattern></defs>
        <rect x="0" y="0" width={room.width} height={view==='plan'?room.depth:room.height} fill="url(#grid)" stroke="#77746d" strokeWidth="1.2"/>
        {modules.map(m=><g key={m.id}><rect x={m.x} y={view==='plan'?room.depth-m.depth:room.height-m.height} width={m.width} height={view==='plan'?m.depth:m.height} fill={m.color} stroke="#6e6a62" strokeWidth=".8"/><text x={m.x+m.width/2} y={view==='plan'?room.depth-m.depth/2:room.height-m.height/2} fontSize="5" textAnchor="middle" dominantBaseline="middle" fill="#49463f">{m.system} {m.width}</text></g>)}
        <text x={room.width/2} y={view==='plan'?room.depth+13:-9} textAnchor="middle" fontSize="6" fill="#5b5851">{room.width} cm</text>
      </svg><div className="drawing-note">{view==='plan'?'Top view · module depths shown from the back wall':'Front elevation · module heights shown from floor level'}</div></div>}
      <div className="checks"><div className="check"><span className="eyebrow">WIDTH USED</span><strong>{used} / {room.width} cm</strong><div className="meter"><i style={{width:`${Math.min(100,used/Math.max(1,room.width)*100)}%`}}/></div><small>{remaining>=0?`${remaining} cm remaining`:`${Math.abs(remaining)} cm over capacity`}</small></div><div className="check"><span className="eyebrow">SYSTEM MIX</span><strong>{totals.PAX||0} PAX · {totals.METOD||0} METOD</strong><small>One shared concept model</small></div><div className="check"><span className="eyebrow">VALIDATION</span><strong className={remaining<0||warnings.length?'bad':'good'}>{remaining<0||warnings.length?'Needs attention':'Basic checks pass'}</strong><small>Physical fit and IKEA compatibility still need confirmation</small></div></div>
      {(remaining<0||warnings.length>0)&&<div className="warning"><AlertTriangle size={17}/><span>{remaining<0?'Modules exceed the available width. ':''}{warnings.length?`${warnings.length} module(s) exceed room height or width.`:''}</span></div>}
      <div className="handoff"><div><span className="eyebrow">PLANNER HAND-OFF</span><h3>Continue in IKEA planners</h3><p>Open the official German planners in separate tabs. This prototype does not inject a project into IKEA or generate IKEA planning codes.</p></div><div className="handoff-buttons"><a href="https://www.ikea.com/de/de/planners/" target="_blank" rel="noreferrer">IKEA planner overview <ExternalLink size={14}/></a><a href="https://www.ikea.com/addon-app/storageone/pax/web/latest/de/de/" target="_blank" rel="noreferrer">Open PAX planner <ExternalLink size={14}/></a><a href="https://kitchen.planner.ikea.com/de/de/" target="_blank" rel="noreferrer">Open kitchen / METOD planner <ExternalLink size={14}/></a></div></div>
      <div className="export-row"><div><b>Combined draft shopping list</b><small>CSV is a design inventory, not an IKEA checkout list. Article numbers and live prices are not yet integrated.</small></div><button onClick={exportCSV}><Download size={15}/> Export CSV</button></div>
      <CatalogBrowser onAdd={(product) => setModules(v => [...v, { ...product, id: crypto.randomUUID(), x: v.reduce((max, m) => Math.max(max, m.x + m.width), 0) }])} />
    </section></div>
    <footer>Prototype v0.1 · Product dimensions are editable assumptions. Confirm all dimensions, assembly clearances, article numbers, availability and prices with IKEA Germany before purchase.</footer>
  </main>;
}
function csv(v:unknown){const s=String(v??'');return `"${s.replaceAll('"','""')}"`;}
function download(name:string,content:string,type:string){const a=document.createElement('a');const url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
