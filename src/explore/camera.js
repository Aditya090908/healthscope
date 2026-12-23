import { countryByName } from './places.js';
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
const mix=(a,b,t)=>a+(b-a)*t;
export const wrap=value=>((value+180)%360+360)%360-180;
const smooth=t=>t*t*(3-2*t);
const continentalScale={Europe:1.1,Asia:.72,Africa:.74,Antarctica:.68};

function target(place) {
  const [lon,lat]=place.coords;
  let size=continentalScale[place.name] || .68;
  // Angular radius encloses the main landmass. Ignore distant dependencies
  // when framing compact countries and keep the city closer than its parent.
  if(place.kind==='Country')size=clamp(.38/Math.sin(Math.min(1.45,place.radius)),1.09,22);
  if(place.kind==='City')size=Math.max(18,target(countryByName[place.country]).size*2.4);
  return {lon,lat,size};
}

export function destination(w,h,time,route,idle) {
  const mobile=w<=800 && h>w;
  const base=Math.min(w,h);
  const center=mobile?[w*.5,h*.32]:[w*.724,h*.495];
  const region=location=>{
    const {lon,lat,size}=target(location);
    return {x:center[0],y:center[1],r:base*size*(mobile?.89:.94),lon,lat};
  };

  const radius=mobile?Math.min(w*.57,h*.275):Math.min(w*.349,h*.51);
  const initial={
    x:mobile?w*.57:Math.max(w*.772,w*.485+radius),y:h*(mobile?.77:.574),
    r:radius,lon:57+idle,lat:18,
  };
  const horizonLon=mobile?90:86;
  const horizon=mobile?{...initial,lon:horizonLon+idle,r:radius*1.18,y:h*.81}:
    {x:w*.5,y:h*.56+w*.715,r:w*.715,lon:horizonLon+idle,lat:-34};
  const [lon,lat]=route.scope?.coords||[32+idle,17];
  const overview={x:center[0],y:center[1],r:mobile?Math.min(h*.206,w*.405):Math.min(w*.247,h*.38),lon,lat};
  const stops=[initial,horizon,overview,...route.stops.slice(3).map(region)];
  if(time>=route.last)return stops.at(-1);
  const i=Math.floor(time);
  // Ease across the whole interval. Flat margins used to freeze the camera
  // for 17% of every screen of continuous scrolling.
  const t=smooth(clamp(time-i));
  const a=stops[i],b=stops[i+1];
  // Choose the arc once relative to the original horizon. Otherwise idle
  // rotation can flip the camera halfway around Earth near the opposite meridian.
  const arc=i===1 && route.scope ? wrap(b.lon-horizonLon)-idle : wrap(b.lon-a.lon);
  return {
    x:mix(a.x,b.x,t), y:mix(a.y,b.y,t),
    r:i>=2?Math.exp(mix(Math.log(a.r),Math.log(b.r),t)):mix(a.r,b.r,t),
    lon:a.lon+arc*t,lat:mix(a.lat,b.lat,t),
  };
}

export function advance(prev,target,dt,snap,scrubbing=false) {
  if(!prev||snap)return target;
  const t=1-Math.exp(-dt/(scrubbing?65:145));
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
