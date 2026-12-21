import { geoContains, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import { countryByName, cities, countries } from './places.js';
import { project } from './earth.js';

const naming = {'United States of America':'United States','Dem. Rep. Congo':'DR Congo',Turkey:'Türkiye'};
const shapes = feature(world,world.objects.countries).features.map(shape=>{
  const key=shape.properties.name;
  return {shape,place:countryByName[naming[key]||key]};
});
const bihar = cities.filter(x=>x.state==='Bihar');
let local, pending;
export function loadDetail(render) {
  if (!pending) pending=import('./bihar.json').then(module=>{local=module.default;}).catch(()=>{pending=null;});
  pending.then(render);
}
const contains = (point,w,h,margin=0) => point.visible && point.x>margin && point.y>margin &&
  point.x<w-margin && point.y<h-margin;

export function cartographer(canvas) {
  const ctx=canvas.getContext('2d');
  const projection=geoOrthographic().precision(.6);
  const path=geoPath(projection,ctx);
  let labels=[];
  function hit(x,y,c) {
    const label=labels.find(l=>Math.abs(l.x-x)<l.size && Math.abs(l.y-y)<14);
    if(label) return label.place;
    if(Math.hypot(x-c.x,y-c.y)>c.r) return;
    const position=projection.invert([x,y]);
    return shapes.find(({shape})=>geoContains(shape,position))?.place;
  }
  function draw(c,scale,selected,strength) {
    const {w,h,lon,lat,r}=c;
    const size=r/Math.min(w,h);
    const mobile=w<801 && h>w;
    const px=Math.round(w*scale), py=Math.round(h*scale);
    if(canvas.width!==px||canvas.height!==py){ canvas.width=px; canvas.height=py; }
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,w,h);
    projection.rotate([-lon,-lat]).scale(r).translate([c.x,c.y]).clipExtent([[0,0],[w,h]]);
    labels=[];
    if(strength<.02)return;
    ctx.globalAlpha=strength;
    ctx.lineJoin='round';
    if (size>5 && local && Math.abs(lon-85)<11 && Math.abs(lat-25)<10) {
      for(const [group,color,weight] of [['urban','#5789a96b',0],['states','#cfe7ff6b',1],['rivers','#3abfff',1.65]]) {
        ctx.beginPath();
        for(const line of local[group]){
          for(let i=0;i<line.length;i++){
            const p=project(line[i],c);
            if(!i)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);
          }
        }
        ctx.strokeStyle=ctx.fillStyle=color;
        ctx.lineWidth=weight;
        if(weight)ctx.stroke();else ctx.fill('evenodd');
      }
    }
    if (size<22) {
      const active=[];
      ctx.beginPath();
      for(const {shape,place} of shapes){
        if(!place)continue;
        const point=project(place.coords,c);
        if(size>2.5 && !contains(point,w,h,-r*.58))continue;
        path(shape);
        if (selected && (place.name===(selected.country||selected.name) ||
          (selected.kind==='Continent' && selected.name===place.region))) active.push(shape);
      }
      ctx.lineWidth=.84;
      ctx.strokeStyle='rgba(182,222,253,.56)';
      ctx.stroke();
      for (const shape of active) {
        ctx.beginPath();path(shape);
        ctx.fillStyle='#0bdcfa25';ctx.fill();
        ctx.strokeStyle='#69ecff';ctx.lineWidth=selected.kind==='Continent'?1:1.8;
        ctx.stroke();
      }
    }
    // Candidate labels use projected coordinates and collision checks, never
    // screen-space guesses. Draw the selected name before its neighbours.
    const candidates=size>5 ? [...bihar,...cities] : size>1.3 ? [...countries] : [];
    const used=new Set();
    if(selected && selected.kind!=='Continent') candidates.unshift(selected);
    for(const place of candidates) {
      if(used.has(place.name))continue;
      const p=project(place.coords,c);
      if(!contains(p,w,h,22) || (mobile?p.y>h*.49:p.x<w*.36))continue;
      const active=place===selected;
      const name=place.name.toUpperCase();
      ctx.font=(active?'700 14px':'550 11px')+' Inter, sans-serif';
      const width=ctx.measureText(name).width/2+10;
      const x=p.x, y=p.y+(active?31:12);
      if (x<width||x>w-width || labels.some(l=>Math.abs(l.x-x)<l.size+width && Math.abs(l.y-y)<32))continue;
      labels.push({place,x,y,size:width}); used.add(place.name);
      ctx.fillStyle=active?'#70faff':'#e2eeff';
      ctx.beginPath();ctx.arc(x,p.y,active?4:1.8,0,Math.PI*2);ctx.fill();
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.strokeStyle='#041222ce';ctx.lineWidth=3;
      ctx.strokeText(name,x,y);ctx.fillText(name,x,y);
      if(labels.length>17)break;
    }
    ctx.globalAlpha=1;
  }
  return {draw,hit};
}
