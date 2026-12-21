import { asia, india, patna } from './places.js';
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
const mix=(a,b,t)=>a+(b-a)*t;
export const wrap=value=>((value+180)%360+360)%360-180;
const smooth=t=>t*t*(3-2*t);
const continentalScale={Europe:1.28,Asia:.86,Africa:.8,Antarctica:.88};

function target(place) {
  const [lon,lat]=place.coords;
  let size=continentalScale[place.name] || .88;
  if(place.kind==='Country') size=place===india?1.67: ['USA','CAN','BRA','AUS','CHN','RUS'].includes(place.iso)?1.2:2.75;
  if(place.kind==='City') size=place===patna?42:8;
  return {lon,lat,size};
}

export function destination(w,h,time,place,idle) {
  const mobile=w<=800 && h>w;
  const base=Math.min(w,h);
  const center=mobile?[w*.5,h*.32]:[w*.724,h*.495];
  const region=location=>{
    const {lon,lat,size}=target(location);
    return {x:center[0],y:center[1],r:base*size*(mobile?.89:.94),lon,lat};
  };
  if(place) return region(place);
  const radius=mobile?Math.min(w*.57,h*.275):Math.min(w*.349,h*.51);
  const initial={
    x:mobile?w*.57:Math.max(w*.772,w*.456+radius),y:h*(mobile?.77:.574),
    r:radius,lon:57+idle,lat:18,
  };
  const horizon=mobile?{...initial,lon:90+idle,r:radius*1.18,y:h*.81}:
    {x:w*.5,y:h*.56+w*.715,r:w*.715,lon:86+idle,lat:-34};
  const overview={x:center[0],y:center[1],r:mobile?Math.min(h*.206,w*.405):Math.min(w*.26,h*.385),lon:52,lat:20};
  const stops=[initial,horizon,overview,region(asia),region(india),region(patna)];
  const i=Math.min(4,Math.floor(time));
  const t=smooth(clamp((time-i-.08)/.83));
  const a=stops[i],b=stops[i+1];
  return {
    x:mix(a.x,b.x,t), y:mix(a.y,b.y,t),
    r:i>=2?Math.exp(mix(Math.log(a.r),Math.log(b.r),t)):mix(a.r,b.r,t),
    lon:a.lon+wrap(b.lon-a.lon)*t,lat:mix(a.lat,b.lat,t),
  };
}

export function advance(prev,target,dt,snap) {
  if(!prev||snap)return target;
  const t=1-Math.exp(-dt/145);
  const zoom=Math.log(target.r/prev.r);
  // Pull back before a long traverse so the camera never sweeps across
  // dozens of countries at city magnification.
  const distance=Math.hypot(wrap(target.lon-prev.lon),target.lat-prev.lat);
  const limit=Math.min(target.w,target.h)*Math.max(.94,38/Math.max(.1,distance));
  const factor=prev.r>limit*1.5?.32:1;
  const next={
    ...target,x:mix(prev.x,target.x,t),y:mix(prev.y,target.y,t),
    lon:wrap(prev.lon+wrap(target.lon-prev.lon)*t*factor),lat:mix(prev.lat,target.lat,t*factor),
    r:prev.r*Math.exp(Math.min(zoom,Math.log(limit/prev.r))*t),
  };
  if(distance<.0002&&Math.abs(zoom)<.0001&&Math.abs(next.x-target.x)+Math.abs(next.y-target.y)<.1)return target;
  return next;
}
