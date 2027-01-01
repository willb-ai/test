// Draws the Cusco master plan (districts, lots, roads, canals, rooftop routes, spine, points of interest) as an SVG and prints its audit. node tools/cusco_map.mjs out.svg
import fs from 'fs';import * as P from '../game/js/world/cusco/plan.js';
console.log('lots',P.LOTS.length,'blocks',P.BLOCKS.length,'cells',P.CELLS.length,'pois',P.POIS.length);console.log(P.audit().join('\n'));
const g=(x,z)=>P.groundAt(x,z).toFixed(0);for(let z=-800;z<=800;z+=80)console.log(String(z).padStart(5),[...Array(17)].map((_,i)=>g(-640+i*80,z).padStart(4)).join(''));
let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-700 -820 1400 1560" width="1180" height="1315"><rect x="-700" y="-820" width="1400" height="1560" fill="#e9dcc0"/>';
for(let z=-820;z<740;z+=8)for(let x=-700;x<700;x+=8){const h=P.groundAt(x,z),q=P.groundAt(x+8,z),r=P.groundAt(x,z+8);if(Math.floor(h/10)!==Math.floor(q/10)||Math.floor(h/10)!==Math.floor(r/10))s+=`<rect x="${x}" y="${z}" width="5" height="5" fill="#b08a5a" opacity=".55"/>`}
for(const d of P.DISTRICTS)s+=`<polygon points="${d.quad.map(p=>p.join()).join(' ')}" fill="${d.colour[0]}" opacity=".35"/>`;
for(const r of P.ROADS)s+=`<polyline points="${r.pts.map(p=>p.join()).join(' ')}" fill="none" stroke="#fff" stroke-width="${r.w}" opacity=".9"/>`;
for(const c of P.CANALS)s+=`<polyline points="${c.pts.map(p=>p.slice(0,2).join()).join(' ')}" fill="none" stroke="#1c7c9c" stroke-width="${c.w}"/>`;
const R=(l,f)=>`<rect x="${-l.w/2}" y="${-l.d/2}" width="${l.w}" height="${l.d}" fill="${f}" stroke="#222" stroke-width=".7" transform="translate(${l.x} ${l.z}) rotate(${-l.ry*57.2958})"/>`;
for(const b of P.BELTS)s+=`<rect x="${b.r[0]}" y="${b.r[1]}" width="${b.r[2]-b.r[0]}" height="${b.r[3]-b.r[1]}" fill="#8aa24a" opacity=".6"/>`;
for(const l of P.LOTS)s+=R(l,l.hue);for(const l of P.LANDMARKS)s+=R({...l,ry:l.face},'#554');for(const q of P.QOLLQA)s+=`<circle cx="${q.x}" cy="${q.z}" r="3" fill="#933"/>`;
for(const r of P.ROOFTOPS)s+=`<polyline points="${r.nodes.map(n=>n[0]+','+n[2]).join(' ')}" fill="none" stroke="#e0218a" stroke-width="2.5"/>`;
for(const p of P.POIS)s+=`<circle cx="${p.x}" cy="${p.z}" r="2.6" fill="#ffb400" stroke="#000" stroke-width=".5"/>`;
s+=`<polyline points="${P.SPINE.map(p=>p.at.join()).join(' ')}" fill="none" stroke="#c00" stroke-width="2" stroke-dasharray="6 4"/>`;
for(const d of P.DISTRICTS){const x=d.quad.reduce((a,p)=>a+p[0],0)/4,z=d.quad.reduce((a,p)=>a+p[1],0)/4;s+=`<text x="${x}" y="${z}" font-size="13" font-weight="bold" text-anchor="middle" stroke="#fff" stroke-width="3" paint-order="stroke" font-family="sans-serif">${d.name}</text>`}
fs.writeFileSync(process.argv[2] || 'cusco_map.svg',s+'</svg>');
console.log('villas',P.VILLAS.length);const st=P.LOTS.map(l=>l.y-l.gateY).sort((a,b)=>a-b);console.log('gate rise',st[0].toFixed(1),st[st.length>>1].toFixed(1),st[st.length*.9|0].toFixed(1),st.at(-1).toFixed(1));const rw=P.LOTS.map(l=>l.y-l.low).sort((a,b)=>a-b);console.log('retain',rw[rw.length>>1].toFixed(1),rw.at(-1).toFixed(1));const t=Date.now();let q=0;for(let i=0;i<2e5;i++)q+=P.planHeight((i*7.3)%1800-900,(i*3.1)%1800-900);console.log('200k heights',Date.now()-t,'ms');
console.log('roads m',P.ROADS.reduce((a,r)=>a+r.pts.slice(1).reduce((b,p,i)=>b+Math.hypot(p[0]-r.pts[i][0],p[1]-r.pts[i][1]),0),0)|0);
