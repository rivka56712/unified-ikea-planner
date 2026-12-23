import { useMemo, useState } from 'react';
import { Box, Ruler, Rotate3D, LayoutPanelTop, Info } from 'lucide-react';

type System = 'PAX' | 'METOD';
type View = 'elevation' | 'depth';
export default function BuiltInVisualizer() {
  const [system,setSystem]=useState<System>('PAX');
  const [view,setView]=useState<View>('elevation');
  const [width,setWidth]=useState(166);
  const [height,setHeight]=useState(240);
  const [depth,setDepth]=useState(65);
  const [niche,setNiche]=useState(100);
  const [closed,setClosed]=useState(50);
  const [showDimensions,setShowDimensions]=useState(true);
  const filler=Math.max(0,width-niche-closed);
  const scale=useMemo(()=>Math.min(620/Math.max(width,1),430/Math.max(height,1)),[width,height]);
  const W=width*scale, H=height*scale, N=niche*scale, C=closed*scale, F=filler*scale;
  const top=height*.18, bottom=height*.16, topPx=top*scale, bottomPx=bottom*scale;
  const nicheTop=topPx, nicheBottom=H-bottomPx;
  const nicheHeight=nicheBottom-nicheTop;
  const rightX=N;
  const fmt=(n:number)=>Math.round(n*10)/10;
  return <section className="built-visualizer">
    <div className="built-head"><div><span className="eyebrow">PHOTO-BASED CONCEPT · EDITABLE</span><h3>Built-in wardrobe visualizer</h3><p>Explore a 166 cm composition inspired by your reference image. Change the system and dimensions to compare the construction concept.</p></div><Box size={21}/></div>
    <div className="built-toolbar">
      <div className="tabs"><button className={system==='PAX'?'active':''} onClick={()=>setSystem('PAX')}>PAX wardrobe</button><button className={system==='METOD'?'active':''} onClick={()=>setSystem('METOD')}>METOD cabinets</button></div>
      <div className="tabs"><button className={view==='elevation'?'active':''} onClick={()=>setView('elevation')}><LayoutPanelTop size={14}/> Front</button><button className={view==='depth'?'active':''} onClick={()=>setView('depth')}><Rotate3D size={14}/> Depth view</button></div>
    </div>
    <div className="built-grid">
      <div className="built-canvas">
        {view==='elevation'?<svg viewBox={`-55 -42 ${W+100} ${H+90}`} role="img" aria-label={system+' built-in wardrobe front elevation'}>
          <defs>
            <linearGradient id="oak" x1="0" x2="1"><stop offset="0" stopColor="#b98a59"/><stop offset=".5" stopColor="#e0bd8d"/><stop offset="1" stopColor="#b98a59"/></linearGradient>
            <linearGradient id="door" x1="0" x2="1"><stop offset="0" stopColor="#e7dfd2"/><stop offset="1" stopColor="#d8cdbd"/></linearGradient>
            <pattern id="grain" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 3 Q6 0 12 3 M0 9 Q6 6 12 9" stroke="#9d744c" strokeOpacity=".13" fill="none"/></pattern>
          </defs>
          <rect x="0" y="0" width={W} height={H} fill="#f3eee6" stroke="#9b9589" strokeWidth="1.5"/>
          <rect x="0" y="0" width={W} height={topPx} fill="url(#door)" stroke="#aaa194"/>
          <line x1={W/2} x2={W/2} y1="0" y2={topPx} stroke="#aaa194"/>
          <rect x="0" y={H-bottomPx} width={N} height={bottomPx} fill="url(#door)" stroke="#aaa194"/>
          <line x1={N/2} x2={N/2} y1={H-bottomPx} y2={H}/>
          <rect x={rightX} y={topPx} width={C+F} height={H-topPx} fill="url(#door)" stroke="#aaa194"/>
          <line x1={rightX+C/2} x2={rightX+C/2} y1={topPx} y2={H}/>
          <rect x="0" y={nicheTop} width={N} height={nicheHeight-bottomPx} fill="url(#oak)" stroke="#99734e"/>
          <rect x="0" y={nicheTop} width={N} height={nicheHeight-bottomPx} fill="url(#grain)"/>
          <rect x="0" y={nicheTop+10*scale} width={N} height={3*scale} fill="#c59b6d"/>
          <rect x={8*scale} y={nicheTop+13*scale} width={N-16*scale} height={2*scale} fill="#f5d6a0" opacity=".8"/>
          <rect x={10*scale} y={nicheTop+58*scale} width={N-20*scale} height={3*scale} rx="1" fill="#292a29"/>
          {Array.from({length:4},(_,i)=><g key={i}><path d={`M ${(25+i*21)*scale} ${nicheTop+61*scale} v${7*scale}`} stroke="#292a29" strokeWidth={1.3*scale}/><path d={`M ${(25+i*21)*scale} ${nicheTop+68*scale} q${-10*scale} ${5*scale} ${-9*scale} ${17*scale} l${2*scale} ${48*scale} q${8*scale} ${5*scale} ${16*scale} 0 l${2*scale} ${-48*scale} q${1*scale} ${-12*scale} ${-11*scale} ${-17*scale}`} fill={['#252524','#b99b77','#762f40','#333330'][i]} stroke="#5c5148" strokeWidth=".7"/></g>)}
          <rect x="0" y={H-bottomPx-2*scale} width={N} height={3*scale} fill="#c79b6a"/>
          <rect x="0" y={H} width={W} height={3*scale} fill="#c9c2b7"/>
          {showDimensions&&<g fill="#68645c" fontSize={10*scale} textAnchor="middle"><text x={W/2} y={H+25*scale}>{width} cm total width</text><text x={N/2} y={H+12*scale}>{niche} cm niche</text><text x={rightX+C/2} y={H+12*scale}>{closed} cm closed</text><text x={-15*scale} y={H/2} transform={`rotate(-90 ${-15*scale} ${H/2})`}>{height} cm</text></g>}
          {F>1&&<rect x={N+C} y={topPx} width={F} height={H-topPx} fill="#c8c0b3" stroke="#aaa194" strokeDasharray="3 2"/>}
        </svg>:<svg viewBox="-20 -25 700 420" role="img" aria-label="Cabinet depth comparison">
          <path d="M70 340 L520 340 L640 275 L190 275 Z" fill="#e8e1d6" stroke="#aaa194"/>
          <path d="M70 70 L520 70 L640 5 L190 5 Z" fill="#f2ece2" stroke="#aaa194"/>
          <path d="M70 70 L70 340 L190 275 L190 5 Z" fill="#d4c7b5" stroke="#aaa194"/>
          <path d="M520 70 L520 340 L640 275 L640 5 Z" fill="#c8bcae" stroke="#aaa194"/>
          <path d="M70 70 L520 70 L520 340 L70 340 Z" fill="#e7dfd2" stroke="#9d9588" strokeWidth="2"/>
          <rect x="70" y="70" width="450" height="270" fill="#cda77c" opacity=".5"/>
          <path d="M70 70 L520 70 L640 5 L190 5 Z" fill="#e4d7c6" stroke="#aaa194"/>
          <text x="295" y="205" fontSize="18" textAnchor="middle" fill="#514b43">{system} concept</text>
          <text x="300" y="235" fontSize="13" textAnchor="middle" fill="#514b43">{depth} cm maximum available depth</text>
          <text x="130" y="385" fontSize="13" fill="#68645c">Side / depth schematic · not a measured 3D model</text>
        </svg>}
      </div>
      <aside className="built-controls">
        <b>Room / alcove dimensions</b>
        <div className="fields three">
          <label><span>Width cm</span><input type="number" min="1" max="600" value={width} onChange={e=>setWidth(Math.max(1,+e.target.value||1))}/></label>
          <label><span>Height cm</span><input type="number" min="1" max="400" value={height} onChange={e=>setHeight(Math.max(1,+e.target.value||1))}/></label>
          <label><span>Depth cm</span><input type="number" min="1" max="150" value={depth} onChange={e=>setDepth(Math.max(1,+e.target.value||1))}/></label>
        </div>
        <b>Front composition</b>
        <div className="fields two">
          <label><span>Open niche width</span><input type="number" min="40" max={width} value={niche} onChange={e=>setNiche(Math.min(width,Math.max(40,+e.target.value||40)))}/></label>
          <label><span>Closed section width</span><input type="number" min="40" max={width} value={closed} onChange={e=>setClosed(Math.min(width,Math.max(40,+e.target.value||40)))}/></label>
        </div>
        <label className="built-toggle"><input type="checkbox" checked={showDimensions} onChange={e=>setShowDimensions(e.target.checked)}/> Show dimension labels</label>
        <div className="built-facts"><div><span>Unallocated width</span><b>{fmt(filler)} cm</b></div><div><span>Available depth</span><b>{depth} cm</b></div><div><span>{system} usable depth</span><b>{system==='PAX'?58:60} cm nominal</b></div><div><span>Depth allowance</span><b>{fmt(depth-(system==='PAX'?58:60))} cm</b></div></div>
        <p className="built-warning"><Info size={14}/>{system==='PAX'?'PAX frames are nominally 58 cm deep. Top bridging cupboards, fillers, niche backing and exact door/assembly clearances require separate planning.':'METOD uses 60 cm deep base/high cabinets and 37 cm wall cabinets. The open niche, hanging rail and wood lining are custom details.'}</p>
      </aside>
    </div>
    <div className="built-legend"><span><i className="legend-wood"/> Custom oak niche / shelf</span><span><i className="legend-door"/> Closed cabinet fronts</span><span><i className="legend-fill"/> Filler / scribe panel</span></div>
    <div className="built-actions"><a href={system==='PAX'?'https://www.ikea.com/de/de/planners/pax-planner/':'https://kitchen.planner.ikea.com/de/de/'} target="_blank" rel="noreferrer">Open {system} planner ↗</a><small>Concept visualizer only. It does not create an IKEA planner project or verify cabinet compatibility.</small></div>
  </section>;
}
