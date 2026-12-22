import { geoContains, geoOrthographic, geoPath } from 'd3-geo';
import outlines from './outlines.json';
import tileKeys from './tile-index.json';
import { cities, countries } from './places.js';
import { project } from './earth.js';

const radians=Math.PI/180;

// Store each coastline once on the unit sphere. Rotating these vectors avoids
// running the full geographic clipping pipeline on every island every frame.
function preparePolygon(coordinates) {
  const rings=coordinates.map(ring=>{
    const points=new Float64Array(ring.length*3);
    ring.forEach(([lon,lat],i)=>{
      const phi=lat*radians, lambda=lon*radians;
      points[i*3]=Math.cos(phi)*Math.sin(lambda);
      points[i*3+1]=Math.sin(phi);
      points[i*3+2]=Math.cos(phi)*Math.cos(lambda);
    });
    return points;
  });
  return {rings,polygon:{type:'Polygon',coordinates}};
}

const shapes=countries.map(place=>{
  const coordinates=outlines[place.iso];
  return {place,shape:{type:'MultiPolygon',coordinates},parts:coordinates.map(preparePolygon)};
}).sort((a,b)=>a.place.radius-b.place.radius);

function traceBorders(ctx,path,c,inMotion) {
  const s=Math.sin(c.lat*radians),co=Math.cos(c.lat*radians);
  const u=Math.sin(c.lon*radians),v=Math.cos(c.lon*radians);
  return ({rings,polygon})=>{
    let front=false,back=false;
    let left=true,right=true,above=true,below=true;
    const outer=rings[0];
    for(let i=0;i<outer.length;i+=3){
      const depth=outer[i]*u+outer[i+2]*v;
      const z=depth*co+outer[i+1]*s;
      if(z>0)front=true;else back=true;
      const x=c.x+c.r*(outer[i]*v-outer[i+2]*u);
      const y=c.y-c.r*(outer[i+1]*co-depth*s);
      if(x>=-2)left=false;
      if(y>=-2)above=false;
      if(x<=c.w+2)right=false;
      if(y<=c.h+2)below=false;
    }
    if(!front)return;
    // D3 handles the curved edge of the Earth, including antimeridian cuts.
    if(back)return path(polygon);
    if(left||right||above||below)return;
    for(const ring of rings){
      let lastX,lastY;
      // Rings repeat their first point. closePath supplies the last edge.
      for(let i=0;i<ring.length-3;i+=3){
        const x=c.x+c.r*(ring[i]*v-ring[i+2]*u);
        const y=c.y-c.r*(ring[i+1]*co-(ring[i]*u+ring[i+2]*v)*s);
        if(inMotion && i && (x-lastX)**2+(y-lastY)**2<1)continue;
        if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
        lastX=x;lastY=y;
      }
      ctx.closePath();
    }
  };
}
const available=new Set(tileKeys);
export function loadDetail({lon,lat},previous,render){
  const key=Math.floor(((lon+540)%360)/45)+'-'+Math.min(5,Math.max(0,Math.floor((lat+90)/30)));
  if(previous?.key===key)return previous;
  const tile={key};
  if(available.has(key)){
    fetch(import.meta.env.BASE_URL+'atlas/'+key+'.json').then(response=>{
      if(!response.ok)throw Error('Geographic detail unavailable');
      return response.json();
    }).then(data=>{
      tile.data={};
      for(const [group,lines] of Object.entries(data)){
        tile.data[group]=lines.map(line=>line.map(([x,y])=>[x/1000,y/1000]));
      }
      render();
    }).catch(()=>{}); // Local outlines, labels and the globe still work offline.
  }
  return tile;
}
const contains = (point,w,h,margin=0) => point.visible && point.x>margin && point.y>margin &&
  point.x<w-margin && point.y<h-margin;

export function cartographer(canvas) {
  const ctx=canvas.getContext('2d');
  const projection=geoOrthographic().precision(.6);
  const path=geoPath(projection);
  let labels=[],blank=true;
  function hit(x,y,c) {
    const label=labels.find(l=>Math.abs(l.x-x)<l.size && Math.abs(l.y-y)<14);
    if(label) return label.place;
    if(Math.hypot(x-c.x,y-c.y)>c.r) return;
    const position=projection.invert([x,y]);
    return shapes.find(({shape})=>geoContains(shape,position))?.place;
  }
  function draw(c,scale,selected,strength,tile,route,inMotion) {
    const {w,h,lon,lat,r}=c;
    const size=r/Math.min(w,h);
    const mobile=w<801 && h>w;
    projection.rotate([-lon,-lat]).scale(r).translate([c.x,c.y]);
    const px=Math.round(w*scale), py=Math.round(h*scale);
    if(canvas.width!==px||canvas.height!==py){ canvas.width=px; canvas.height=py; }
    if(strength<.02 && blank)return;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,w,h);
    projection.clipExtent([[0,0],[w,h]]);
    labels=[];
    blank=strength<.02;
    if(blank)return;
    ctx.globalAlpha=strength;
    ctx.lineJoin='round';
    const local=tile?.data;
    if(size>5 && local) {
      for(const [group,color,weight] of [['urban','#afcbb27a',0],['states','#f7edd675',1],['rivers','#70abc1',1.55]]) {
        ctx.beginPath();
        for(const line of local[group]){
          if(!project(line[0],c).visible)continue;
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
    {
      const borders=new Path2D(),active=[];
      // Keep the same projection when motion settles. Switching the whole
      // world back to D3 at each stop caused a visible pause and border shift.
      const trace=size<=5 ? traceBorders(borders,path,c,inMotion) : null;
      path.context(borders);
      for(const entry of shapes){
        const {place}=entry;
        if(size>2.5 && place!==route.country &&
          !contains(project(place.coords,c),w,h,-r*Math.max(place.radius*1.7,.24)))continue;
        const highlighted=selected && (place.name===(selected.country||selected.name) ||
          (selected.kind==='Continent' && selected.name===place.region));
        if(highlighted){
          // Reuse this exact path for the border, fill and selection stroke.
          const area=new Path2D();
          path.context(area);
          if(trace)entry.parts.forEach(traceBorders(area,path,c,inMotion));
          else path(entry.shape);
          path.context(borders);
          borders.addPath(area);
          active.push(area);
        } else if(trace)entry.parts.forEach(trace);
        else path(entry.shape);
      }
      ctx.lineWidth=.84;
      ctx.strokeStyle='rgba(246,235,208,.56)';
      ctx.stroke(borders);
      for (const area of active) {
        ctx.fillStyle='#eac77422';ctx.fill(area);
        ctx.strokeStyle='#f8c985';ctx.lineWidth=selected.kind==='Continent'?1:1.8;
        ctx.stroke(area);
      }
    }
    // Candidate labels use projected coordinates and collision checks, never
    // screen-space guesses. Draw the selected name before its neighbours.
    const candidates=size>5 ? [...route.options,...cities] : size>.64 ? [...countries] : [];
    const used=new Set();
    if(route.country && size>.64)candidates.unshift(route.country);
    if(selected && selected.kind!=='Continent') candidates.unshift(selected);
    for(const place of candidates) {
      if(used.has(place.name))continue;
      if(size>5 && Math.abs(place.coords[1]-lat)>120/size)continue;
      const p=project(place.coords,c);
      if(!contains(p,w,h,22) || (mobile?p.y>h*.49:p.x<w*.36))continue;
      const active=place===selected;
      const name=place.name.toUpperCase();
      ctx.font=(active?'700 14px':'550 11px')+' Inter, sans-serif';
      const width=ctx.measureText(name).width/2+10;
      const x=p.x, y=p.y+(active?31:place.kind==='City'?19:12);
      if (x<width||x>w-width || labels.some(l=>Math.abs(l.x-x)<l.size+width && Math.abs(l.y-y)<32))continue;
      labels.push({place,x,y,size:width}); used.add(place.name);
      ctx.fillStyle=active?'#ffcf86':'#f7f2df';
      if(place.kind==='City'){
        ctx.beginPath();ctx.arc(x,p.y,active?5:2.4,0,Math.PI*2);
        ctx.strokeStyle='#fffae8';ctx.lineWidth=1.3;ctx.stroke();
      }
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.strokeStyle='#041222ce';ctx.lineWidth=3;
      ctx.strokeText(name,x,y);ctx.fillText(name,x,y);
      if(labels.length>17)break;
    }
    ctx.globalAlpha=1;
  }
  return {draw,hit};
}
