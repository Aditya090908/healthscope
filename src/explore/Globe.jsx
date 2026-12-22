import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { createEarth, project } from './earth.js';
import { cartographer, loadDetail } from './cartography.js';
import { advance, clamp, destination, wrap } from './camera.js';
import { latestByLocation } from './places.js';
import { scenePlace } from './journey.js';

export default function Globe({playhead,step,route,reports,select,enabled,controller}) {
  const host=useRef(null), gpu=useRef(null), cpu=useRef(null), layer=useRef(null);
  const controls=useRef({}), actions=useRef({});
  const [ready,setReady]=useState(0);
  const [error,setError]=useState(false);
  const pins=step<4?latestByLocation(reports):[];
  const cityPins=step>=4?[...new Set([route.city,...route.options.slice(0,14)])].filter(Boolean):[];
  useLayoutEffect(()=>{
    controls.current={step,route,enabled,select};
    actions.current.invalidate?.();
  });
  useEffect(()=>{
    const root=host.current;
    const abort=new AbortController();
    const map=cartographer(layer.current);
    let renderer, camera, last=0, scheduled=false, clock=0, visible=false, dirty=true;
    let settling=false, scrollFlight=false;
    let lastT=-1, previousRoute, cursor, idle=0, pixelCap=1.45, slowFrames=0;
    const offset={lon:0,lat:0,scale:1};
    const reset=()=>Object.assign(offset,{lon:0,lat:0,scale:1});
    // Run after the scroll timeline on the same tick. Only keep a listener
    // while the Earth is visible and needs another frame.
    const schedule=()=>{
      if(scheduled || !visible || !renderer || abort.signal.aborted)return;
      scheduled=true;
      gsap.ticker.add(tick);
    };
    const stop=()=>{
      gsap.ticker.remove(tick);
      scheduled=false;
    };
    const invalidate=()=>{dirty=true;schedule();};
    const visibleObserver=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(visible)invalidate();
      else stop();
    });
    visibleObserver.observe(root);
    let w=root.clientWidth,h=root.clientHeight;
    const sizeObserver=new ResizeObserver(()=>{
      w=root.clientWidth;h=root.clientHeight;
      invalidate();
    });
    sizeObserver.observe(root);
    const zoom=amount=>{
      const ratio=amount>0?1.52:1/1.52;
      offset.scale=clamp(offset.scale*ratio,.006,98);
      invalidate();
    };
    const api={schedule,invalidate,zoom,reset:()=>{reset();idle=0;scrollFlight=false;invalidate();}};
    controller.current=actions.current=api;
    const pinElements=()=>root.querySelectorAll('[data-lon]');
    let tile=null;
    function tick(seconds) {
      if(!visible || abort.signal.aborted || !renderer || !w || !h)return stop();
      const now=seconds*1000;
      const {step,route,enabled}=controls.current;
      const t=enabled?playhead.current:step;
      const elapsed=now-last;
      const changed=t!==lastT || route!==previousRoute;
      const idleMotion=renderer.gpu&&enabled&&(t<1.8||!route.scope)&&!cursor;
      if(!changed && !dirty && !settling && idleMotion && elapsed<32)return;
      // Above 120 Hz, let the scroll and text advance at display rate without
      // queuing several full-resolution globe draws in the same 8 ms window.
      if(enabled && elapsed<(renderer.gpu?7:30))return;
      if(changed && lastT>=0 && (route!==previousRoute || Math.floor(lastT+.5)!==Math.floor(t+.5)))reset();
      if(changed)scrollFlight=route===previousRoute;
      const dt=Math.min(80,elapsed);
      if(elapsed>38 && elapsed<160 && changed && ++slowFrames>9){pixelCap=Math.max(.82,pixelCap-.18);slowFrames=0;}
      last=now; lastT=t; previousRoute=route;
      if(idleMotion){clock+=dt; idle+=dt/1600;}
      const goal=destination(w,h,t,route,idle);
      goal.w=w;goal.h=h;
      goal.lon=wrap(goal.lon+offset.lon);
      goal.lat=clamp(goal.lat+offset.lat,-88,88);
      goal.r=clamp(goal.r*offset.scale,Math.min(w,h)*.21,Math.min(w,h)*70);
      const next=advance(camera,goal,dt,!enabled||!!cursor,scrollFlight);
      const moving=next!==goal;
      // A small angular difference from continuous idle rotation is expected.
      // Keep full cadence for the tail of a pan, scroll or zoom.
      settling=moving && (Math.abs(goal.r-next.r)+Math.abs(goal.x-next.x)+Math.abs(goal.y-next.y)>.1 ||
        Math.abs(goal.lat-next.lat)>.01 || Math.abs(wrap(goal.lon-next.lon))>.12);
      if(!moving)scrollFlight=false;
      const changedCamera= !camera || ['x','y','r','lon','lat','w','h'].some(k=>next[k]!==camera[k]);
      camera=next;
      if(camera.r/Math.min(w,h)>5 && !moving && !cursor){
        tile=loadDetail(camera,tile,invalidate);
      } else if(changed)tile=null;
      if(dirty||changedCamera||idleMotion||changed){
        const scale=renderer.gpu?Math.min(devicePixelRatio,pixelCap,1880/w,1440/h):Math.min(820/w,730/h);
        const {canvas}=renderer;
        if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
          canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
        }
        renderer.draw(camera,scale,clock);
        const strength=clamp((t-1.35)*2.1);
        map.draw(camera,Math.min(1.55,devicePixelRatio),scenePlace(route,step),strength,tile,route,moving||idleMotion||!!cursor);
        const mobile=w<=800 && h>w;
        const occupied=[];
        for(const pin of pinElements()){
          const p=project([+pin.dataset.lon,+pin.dataset.lat],camera);
          const show=!!strength && p.visible && p.y>h*.12 && p.y<h*.87 && p.x>18 && p.x<w-18 &&
            (mobile?p.y<h*.51:p.x>w*.404) && !occupied.some(a=>Math.hypot(a.x-p.x,a.y-p.y)<24);
          if(pin.hidden===show)pin.hidden=!show;
          if(show){
            occupied.push(p);
            pin.style.opacity=String(strength);
            pin.style.transform='translate3d('+p.x+'px,'+p.y+'px,0) translate(-50%,-50%)';
          }
        }
        if(root.dataset.scene!==String(step))root.dataset.scene=String(step);
        const name=route.scope?.name||'Earth';
        if(root.dataset.destination!==name)root.dataset.destination=name;
        root.dataset.camera=[next.lon,next.lat,next.r].map(v=>v.toFixed(3)).join(',');
        dirty=false;
      }
      if(!moving&&!idleMotion)stop();
    }
    const webgl=gpu.current;
    let lost=false;
    function switchToSoftware(){
      lost=true;
      if(!renderer?.gpu)return;
      const previous=renderer;
      previous.canvas.hidden=true;
      renderer=null;
      try {
        renderer=previous.fallback();
        renderer.canvas.hidden=false;
        invalidate();
      } catch {
        setError(true);
      }
    }
    webgl.addEventListener('webglcontextlost',switchToSoftware);
    createEarth(webgl,cpu.current,abort.signal,setReady).then(result=>{
      if(abort.signal.aborted){result.dispose();return;}
      renderer=result;
      if(lost && renderer.gpu)switchToSoftware();
      if(renderer){renderer.canvas.hidden=false;setReady(3);invalidate();}
    }).catch(()=>{if(!abort.signal.aborted)setError(true);});
    const pointers=new Map();
    const distance=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
    function down(e){
      if(!camera||e.button!==0||e.target.closest('button'))return;
      root.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      cursor={x:e.clientX,y:e.clientY,moved:pointers.size>1};
    }
    function move(e){
      if(!camera||!pointers.has(e.pointerId))return;
      const old=pointers.get(e.pointerId);
      const before=pointers.size===2?distance():0;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(before>0)offset.scale=clamp(offset.scale*distance()/before,.006,98);
      else {
        const k=57.296/camera.r;
        offset.lon-=(e.clientX-old.x)*k/Math.max(.25,Math.cos(camera.lat*Math.PI/180));
        offset.lat+=(e.clientY-old.y)*k;
      }
      if(Math.hypot(cursor.x-e.clientX,cursor.y-e.clientY)>4)cursor.moved=true;
      invalidate();
    }
    function up(e){
      if(!pointers.delete(e.pointerId))return;
      if(cursor&&!cursor.moved&&e.type==='pointerup'){
        const box=root.getBoundingClientRect();
        const place=map.hit(e.clientX-box.left,e.clientY-box.top,camera);
        if(place)controls.current.select(place);
      }
      if(!pointers.size)cursor=null;
      invalidate();
    }
    const bindings={pointerdown:down,pointermove:move,pointerup:up,pointercancel:up,lostpointercapture:up};
    for(const [key,fn] of Object.entries(bindings))root.addEventListener(key,fn);
    return ()=>{
      abort.abort();stop();
      webgl.removeEventListener('webglcontextlost',switchToSoftware);
      visibleObserver.disconnect();sizeObserver.disconnect();
      controller.current=null;actions.current={};renderer?.dispose();
      for(const [key,fn] of Object.entries(bindings))root.removeEventListener(key,fn);
    };
  },[playhead,controller]);

  return <div className="planet" ref={host} aria-label="Interactive Earth. Drag to rotate or select a place using search." role="group">
    <canvas hidden ref={gpu} aria-hidden="true"/>
    <canvas hidden ref={cpu} aria-hidden="true"/>
    {error && <div className="planet-backup" role="img" aria-label="Earth at night · interactive texture unavailable" />}
    <canvas ref={layer} className="geo-overlay" aria-hidden="true"/>
    {ready<3 && !error && <progress max="3" value={ready} aria-label="Loading Earth textures"/>}
    {pins.map(({place,report})=><button hidden key={place.name} className="pin" data-lon={place.coords[0]} data-lat={place.coords[1]}
      aria-label={'WHO report for '+place.name} onClick={()=>select(place)}>
      <span>{report.title}</span>
    </button>)}
    {cityPins.map(city=><button hidden data-city={city.name} key={city.coords.join(',')} className="pin city-pin"
      data-lon={city.coords[0]} data-lat={city.coords[1]} aria-label={'Explore '+city.name+', '+city.country}
      onClick={()=>select(city)}><span>{city.name} · City location</span></button>)}
  </div>;
}
