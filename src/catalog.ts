import type { Module, System } from './types';

// Starter dimensions are editable planning assumptions, not a live IKEA catalogue.
export const catalog: Record<System, Omit<Module, 'id' | 'x'>[]> = {
  PAX: [
    { system:'PAX', name:'PAX frame 50 cm', width:50, height:236, depth:58, color:'#e7e4dc', notes:'Check actual frame/ceiling clearance and current German availability.' },
    { system:'PAX', name:'PAX frame 75 cm', width:75, height:236, depth:58, color:'#e7e4dc' },
    { system:'PAX', name:'PAX frame 100 cm', width:100, height:236, depth:58, color:'#e7e4dc' }
  ],
  METOD: [
    { system:'METOD', name:'METOD base cabinet 40 cm', width:40, height:80, depth:60, color:'#d8d1c5', notes:'Nominal cabinet width; legs/plinth and worktop not included.' },
    { system:'METOD', name:'METOD base cabinet 60 cm', width:60, height:80, depth:60, color:'#d8d1c5' },
    { system:'METOD', name:'METOD wall cabinet 60 cm', width:60, height:80, depth:37, color:'#d8d1c5' },
    { system:'METOD', name:'METOD high cabinet 60 cm', width:60, height:200, depth:60, color:'#d8d1c5' }
  ]
};

export const starterModules: Module[] = [
  { id:'pax-75-a', system:'PAX', name:'PAX frame 75 cm', width:75, height:236, depth:58, x:0, color:'#e7e4dc', notes:'Starter placeholder; configure internals separately.' },
  { id:'pax-50-b', system:'PAX', name:'PAX frame 50 cm', width:50, height:236, depth:58, x:75, color:'#e7e4dc', notes:'Starter placeholder; configure internals separately.' },
  { id:'metod-40-c', system:'METOD', name:'METOD base cabinet 40 cm', width:40, height:80, depth:60, x:125, color:'#d8d1c5', notes:'Starter placeholder; validate height/depth and finish.' }
];
