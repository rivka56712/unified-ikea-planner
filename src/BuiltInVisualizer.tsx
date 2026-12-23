import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Info, Rotate3D } from 'lucide-react';

type System = 'PAX' | 'METOD';
function woodTexture() {
  const c=document.createElement('canvas'); c.width=512;c.height=512;
  const x=c.getContext('2d')!;x.fillStyle='#bd9368';x.fillRect(0,0,512,512);
  for(let i=0;i<190;i++){const y=Math.random()*512;x.strokeStyle=i%4?'rgba(91,55,27,.075)':'rgba(255,230,190,.13)';x.lineWidth=Math.random()*2+.3;x.beginPath();x.moveTo(0,y);x.bezierCurveTo(150,y-8,330,y+8,512,y+(Math.random()-.5)*8);x.stroke();}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(1,1);return t;
}
function makeCoat(color:string, length:number, width:number) {
  const shape=new THREE.Shape();shape.moveTo(-width*.34,0);shape.lineTo(-width*.48,-length*.12);shape.lineTo(-width*.42,-length*.24);shape.lineTo(-width*.34,-length*.2);shape.lineTo(-width*.31,-length);shape.quadraticCurveTo(0,-length*1.04,width*.31,-length);shape.lineTo(width*.34,-length*.2);shape.lineTo(width*.42,-length*.24);shape.lineTo(width*.48,-length*.12);shape.lineTo(width*.34,0);shape.lineTo(width*.12,-length*.08);shape.lineTo(0,-length*.02);shape.lineTo(-width*.12,-length*.08);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:.055,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.018,bevelThickness:.018});g.computeVertexNormals();
  const m=new THREE.Mesh(g,new THREE.MeshPhysicalMaterial({color,roughness:.92,side:THREE.DoubleSide}));m.castShadow=true;return m;
}
function createScene(host:HTMLDivElement, system:System, width:number, height:number, depth:number) {
  const scene=new THREE.Scene();scene.background=new THREE.Color('#e9e3da');
  const camera=new THREE.PerspectiveCamera(36,host.clientWidth/host.clientHeight,.05,100);camera.position.set(3.35,2.55,4.7);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(host.clientWidth,host.clientHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;host.appendChild(renderer.domElement);
  const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.target.set(0,1.18,0);controls.minDistance=2.2;controls.maxDistance=8;controls.maxPolarAngle=Math.PI*.49;
  scene.add(new THREE.HemisphereLight('#fff5e8','#87796b',2.0));
  const key=new THREE.DirectionalLight('#fff0d9',3.3);key.position.set(-2.8,5,4);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-4;key.shadow.camera.right=4;key.shadow.camera.top=5;key.shadow.camera.bottom=-2;scene.add(key);
  const fill=new THREE.PointLight('#ffe0ad',38,5);fill.position.set(-.3,1.75,.2);scene.add(fill);
  const w=width/100,h=height/100,alcoveDepth=depth/100,d=Math.min(system==='PAX'?.58:.60,alcoveDepth),n=Math.min(1,width/100*.61),right=w-n;
  const nicheCenter=-w/2+n/2,rightCenter=-w/2+n+right/2;
  const wood=woodTexture();
  const oak=new THREE.MeshStandardMaterial({map:wood,roughness:.76});
  const oakSide=new THREE.MeshStandardMaterial({color:'#b88d62',roughness:.8});
  const ivory=new THREE.MeshPhysicalMaterial({color:'#e4dbce',roughness:.34,metalness:.02,clearcoat:.18,clearcoatRoughness:.35});
  const wallMat=new THREE.MeshStandardMaterial({color:'#f4eee5',roughness:.94});
  const floorMat=new THREE.MeshStandardMaterial({color:'#cfc5b7',roughness:.85});
  const metal=new THREE.MeshStandardMaterial({color:'#282827',metalness:.72,roughness:.28});
  const addBox=(x:number,y:number,z:number,sx:number,sy:number,sz:number,mat:THREE.Material,shadow=true)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),mat);o.position.set(x,y,z);o.castShadow=shadow;o.receiveShadow=true;scene.add(o);return o;};
  // alcove shell and floor
  addBox(0,-.045,0,3.8,.09,alcoveDepth+2,floorMat);
  addBox(0,h/2,-alcoveDepth/2-.055,3.8,h+.1,.11,wallMat,false);
  addBox(-w/2-.055,h/2,0,.11,h+0.1,alcoveDepth+1,wallMat,false);
  // cabinet carcass, back and side panels
  addBox(0,h/2,0,w,h,d,ivory);
  addBox(0,h/2,d/2-.025,w-.035,h-.035,.045,oak);
  addBox(-w/2+.018,h/2,0,.036,h,d,ivory);
  addBox(w/2-.018,h/2,0,.036,h,d,ivory);
  // upper bridge cabinets across the full width
  const topH=h*.18, baseH=h*.16, front=d/2+.026;
  addBox(0,h-topH/2,front,w,topH,.045,ivory);
  for(let i=1;i<3;i++) addBox(-w/2+w*i/3,h-topH/2,front+.026,.009,topH-.025,.012,oakSide,false);
  // niche wood back and side returns
  addBox(nicheCenter, h-topH-(h-topH-baseH)/2, d/2+.006,n,h-topH-baseH,.025,oak);
  addBox(-w/2+.012,h-topH-(h-topH-baseH)/2,0,.025,h-topH-baseH,d,oakSide);
  // right closed wardrobe, full height below top cabinets
  addBox(rightCenter,h-topH-(h-topH)/2,front,right,h-topH,.05,ivory);
  addBox(rightCenter,h-topH-(h-topH)/2,front+.03,.008,h-topH-.025,.012,oakSide,false);
  // bottom cupboards beneath niche
  addBox(nicheCenter,baseH/2,front,n,baseH,.05,ivory);
  addBox(nicheCenter,baseH/2,front+.03,.008,baseH-.025,.012,oakSide,false);
  // shelf, warm LED and rail
  addBox(nicheCenter,h-topH-.06,d/2-.005,n-.045,.035,d-.04,oak);
  addBox(nicheCenter,h-topH-.095,d/2+.015,n-.12,.009,.012,new THREE.MeshBasicMaterial({color:'#ffe2ae'}),false);
  const railY=h-topH-.48;
  addBox(nicheCenter,railY,d/2-.17,n-.16,.022,.022,metal);
  for(let i=0;i<4;i++){const x=-w/2+(i+.5)*(n/4);const hanger=new THREE.Group();const hook=new THREE.Mesh(new THREE.TorusGeometry(.025,.003,6,14,Math.PI),metal);hook.rotation.z=Math.PI;hook.position.y=.12;hanger.add(hook);const arms=new THREE.Mesh(new THREE.CylinderGeometry(.003,.003,.18,6),metal);arms.rotation.z=Math.PI/2;arms.position.y=.06;hanger.add(arms);hanger.position.set(x,railY-.04,d/2-.17);scene.add(hanger);
    const coat=makeCoat(['#262625','#b68e68','#762e3e','#30302e'][i],.78+(i%2)*.08,.32);coat.position.set(x,railY-.11,d/2-.12);scene.add(coat);}
  // shelf decor: woven basket, plant pot, lower cushion and vase
  const basketMat=new THREE.MeshStandardMaterial({color:'#bda17e',roughness:1});
  addBox(nicheCenter-.22,h-topH-.025,d/2-.12,.42,.19,.25,basketMat);
  const potMat=new THREE.MeshPhysicalMaterial({color:'#e8e1d7',roughness:.24});
  const pot=new THREE.Mesh(new THREE.CylinderGeometry(.075,.06,.19,32),potMat);pot.position.set(nicheCenter+.28,h-topH-.19,d/2-.11);pot.castShadow=true;scene.add(pot);
  for(let i=0;i<8;i++){const leaf=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),new THREE.MeshStandardMaterial({color:i%2?'#526b42':'#71865a',roughness:.8}));leaf.scale.set(1.4,.35,.55);leaf.position.set(nicheCenter+.28+Math.sin(i*2.4)*.12,h-topH-.07+Math.cos(i*1.7)*.14,d/2-.11+Math.cos(i)*.07);leaf.rotation.z=i*.6;scene.add(leaf);}
  const lowerPot=new THREE.Mesh(new THREE.CylinderGeometry(.065,.055,.22,24),potMat);lowerPot.position.set(nicheCenter+.3,baseH+.12,d/2-.12);scene.add(lowerPot);
  const candle=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.075,20),new THREE.MeshStandardMaterial({color:'#b99a72'}));candle.position.set(nicheCenter+.08,baseH+.045,d/2-.12);scene.add(candle);
  // ground plane
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(30,30),floorMat);ground.rotation.x=-Math.PI/2;ground.position.y=-.095;ground.receiveShadow=true;scene.add(ground);
  const resize=()=>{if(!host.isConnected)return;camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight);};
  window.addEventListener('resize',resize);
  let frame=0;const animate=()=>{frame=requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);};animate();
  return ()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',resize);controls.dispose();renderer.dispose();scene.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if((m as THREE.MeshStandardMaterial).map)(m as THREE.MeshStandardMaterial).map!.dispose();m.dispose();});}});renderer.domElement.remove();};
}

function CostSummary(){
 const [prices,setPrices]=useState({pax100:100,pax50:80,rail50:5,metodHigh:71,metodBase:29,metodWall:0});
 const euro=(n:number)=>n.toLocaleString('de-DE',{style:'currency',currency:'EUR'});
 const edit=(key:keyof typeof prices,value:number)=>setPrices(v=>({...v,[key]:Math.max(0,value)}));
 const line=(label:string,qty:number,key:keyof typeof prices,detail:string)=><div className="cost-line" key={key}><span><b>{label}</b><small>{detail}</small></span><label><input aria-label={label+' unit price'} type="number" min="0" step=".5" value={prices[key]} onChange={e=>edit(key,+e.target.value)}/> €</label><strong>{euro(qty*prices[key])}</strong></div>;
 const pax=prices.pax100+prices.pax50+2*prices.rail50;
 const metod=prices.metodHigh+prices.metodBase+2*prices.metodWall;
 return <section className="cost-summary"><div className="cost-heading"><div><span className="eyebrow">BUDGET OVERVIEW · IKEA GERMANY</span><h3>Module cost comparison</h3><p>Indicative quantities for this concept. Edit unit prices; unpriced components are clearly listed separately.</p></div></div>
 <div className="cost-columns">
  <article className="cost-card"><div className="cost-card-head"><b>PAX wardrobe</b><span>Open niche + closed bay</span></div>
   {line('PAX frame 100 × 58 × 236',1,'pax100','1 frame · IKEA page price')}
   {line('PAX frame 50 × 58 × 236',1,'pax50','1 frame · dated catalogue snapshot')}
   {line('KOMPLEMENT rail 50 cm',2,'rail50','2 rails assumed for 100 cm niche')}
   <div className="cost-total"><span>Known IKEA item subtotal</span><strong>{euro(pax)}</strong></div>
   <div className="cost-unpriced"><b>Not included / needs selection</b><span>Door + hinges for 50 cm bay, shelves/drawers, top bridging cupboards, lower niche cabinet, oak lining, fillers, LED, handles and installation.</span></div>
  </article>
  <article className="cost-card"><div className="cost-card-head"><b>METOD construction</b><span>Tall bay + lower + overhead</span></div>
   {line('METOD high cabinet 60 × 60 × 200',1,'metodHigh','1 carcass · IKEA category price')}
   {line('METOD base cabinet 60 × 60 × 80',1,'metodBase','1 carcass · IKEA category price')}
   {line('METOD wall cabinet 60 × 37 × 40',2,'metodWall','2 carcasses · enter current price')}
   <div className="cost-total"><span>Known / entered IKEA item subtotal</span><strong>{euro(metod)}</strong></div>
   <div className="cost-unpriced"><b>Not included / needs selection</b><span>Fronts, hinges, shelves, suspension rail, legs/plinth, cover panels, oak niche lining, hanging rail, LED, fillers, handles and installation.</span></div>
  </article>
 </div>
 <p className="cost-footnote">Editable reference prices, not a live IKEA quote. PAX 100 cm frame €100 and METOD high/base carcasses €71/€29 were checked on IKEA Germany pages on 23 Dec 2026. PAX 50 cm €80 is from the project's dated starter catalogue snapshot. METOD wall-cabinet price defaults to €0 until confirmed. Delivery, assembly, custom carpentry and installation are excluded.</p>
 </section>;
}
\nexport default function BuiltInVisualizer(){
 const [system,setSystem]=useState<System>('PAX');const [width,setWidth]=useState(166);const [height,setHeight]=useState(240);const [depth,setDepth]=useState(65);const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!host.current)return;return createScene(host.current,system,width,height,depth);},[system,width,height,depth]);
 return <section className="built-visualizer">
  <div className="built-head"><div><span className="eyebrow">INTERACTIVE 3D · PHOTO-INSPIRED</span><h3>Photorealistic wardrobe visualizer</h3><p>Rotate, orbit and zoom the built-in concept. Adjust the alcove dimensions and compare the PAX and METOD construction assumptions.</p></div><Box size={21}/></div>
  <div className="built-toolbar"><div className="tabs"><button className={system==='PAX'?'active':''} onClick={()=>setSystem('PAX')}>PAX wardrobe</button><button className={system==='METOD'?'active':''} onClick={()=>setSystem('METOD')}>METOD cabinets</button></div><span className="built-hint"><Rotate3D size={14}/> Drag to orbit · scroll to zoom</span></div>
  <div className="built-3d" ref={host}><span className="built-3d-label">3D concept · interactive</span></div>
  <div className="built-dimensions">
   <label>Width <b>{width} cm</b><input type="range" min="140" max="240" value={width} onChange={e=>setWidth(+e.target.value)}/></label>
   <label>Height <b>{height} cm</b><input type="range" min="200" max="280" value={height} onChange={e=>setHeight(+e.target.value)}/></label>
   <label>Depth <b>{depth} cm</b><input type="range" min="50" max="100" value={depth} onChange={e=>setDepth(+e.target.value)}/></label>
  </div>
  <CostSummary/>\n  <div className="built-warning"><Info size={14}/>{system==='PAX'?'PAX frames are represented with 58 cm nominal cabinet depth; custom bridging cupboards, niche lining and fillers are illustrative.':'METOD uses 60 cm nominal tall/base cabinet depth; the open niche, hanging rail and wood lining are custom details.'} This is a high-quality interactive concept render, not an IKEA-certified product assembly or measured photogrammetry.</div>
  <div className="built-actions"><a href={system==='PAX'?'https://www.ikea.com/de/de/planners/pax-planner/':'https://kitchen.planner.ikea.com/de/de/'} target="_blank" rel="noreferrer">Open {system} planner ↗</a><small>Changes update the 3D concept immediately.</small></div>
 </section>;
}
