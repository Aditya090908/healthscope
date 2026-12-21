import { useEffect, useRef, useState } from 'react';
import { createEarth, project } from './earth.js';

const mix = (a,b,t) => a+(b-a)*t;
const clamp = value => Math.max(0, Math.min(1, value));

function cameraAt(w, h, progress, offset, focus, travel) {
  const portrait = w <= 800 && h > w;
  const step = clamp(progress);
  const zoom = step*step*(3-2*step);
  const end = clamp(progress-1);
  const [lon,lat] = focus || [69,12];
  const radius = Math.min(.352*w,.53*h);
  // Hold the illuminated limb clear of the text as the camera moves closer.
  const heroX = Math.max(.78*w,.47*w+radius) + .62*radius*travel;
  const heroY = .628*h + .225*h*travel;
  return {
    x: portrait ? mix(.58,.5,zoom)*w : mix(heroX,.735*w,zoom),
    y: portrait ? mix(.83,.27,zoom)*h : mix(heroY,.5*h,zoom),
    r: portrait ? mix(Math.min(.655*w,.31*h), Math.min(.41*w,.17*h),zoom)
      : mix(radius*(1+travel*.73), Math.min(.25*w,.39*h),zoom),
    lon: mix(mix(57+travel*30,260,step),lon+360,end)+offset,
    lat: mix(mix(21-travel*18,38,zoom),lat,end),
  };
}

// Illustration only. The decorative filaments have no country hit targets.
// Only the interactive DOM markers below are sourced from reports.
function Arcs() {
  return <div className="network" aria-hidden="true">
    <svg viewBox="-500 -500 1000 1000" fill="none">
      <defs>
        <linearGradient id="orbital-thread" x1="0" x2="1" y1="0" y2=".4">
          <stop stopColor="#32bffa" stopOpacity=".15"/><stop offset=".52" stopColor="#b7faff"/><stop offset="1" stopColor="#34cbff" stopOpacity=".23"/>
        </linearGradient>
      </defs>
      <g stroke="url(#orbital-thread)" strokeWidth="1">
        <path d="M-372 -142 Q-160 -636 252 -116" />
        <path d="M-250 96 Q-230 -544 60 -228 T412 49" />
        <path d="M-401 -131 Q-525 220 99 184" />
        <path d="M-146 -207 Q53 -545 370 -250" />
        <path d="M-324 -255 Q-503 -373 -469 -84 T-188 225" />
        <path d="M33 75 Q498 -548 436 -40" />
      </g>
      <path d="M-411 148 Q-20 -373 310 159" stroke="#99a0ff" strokeOpacity=".56" strokeWidth="1" />
    </svg>
  </div>;
}

export default function Globe({ progress, travel, reports, selected, onSelect, paused, reduced, chapter }) {
  const surface = useRef(null);
  const gpu = useRef(null);
  const cpu = useRef(null);
  const controls = useRef({});
  const motion = useRef({ offset: 0, drag: null });
  const [failure, setFailure] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [seen, setSeen] = useState(!reduced);
  useEffect(() => {
    if (seen) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setSeen(true);
    },{rootMargin:'200px'});
    observer.observe(surface.current);
    return () => observer.disconnect();
  }, [seen]);
  const pins = new Map();
  for (const report of reports) {
    if (report.place && !pins.has(report.place.name)) pins.set(report.place.name, report);
  }

  useEffect(() => {
    if (!motion.current.drag && (controls.current.chapter !== chapter ||
        (chapter === 2 && controls.current.selected?.id !== selected?.id))) {
      motion.current.offset = 0;
    }
    controls.current = { selected, paused, reduced, chapter };
  }, [selected, chapter, paused, reduced]);

  useEffect(() => {
    if (!seen) return;
    const root = surface.current;
    const network = root.querySelector('.network');
    let frame, renderer, disposed = false, last = 0, time = 0, dirty = true;
    const resizeObserver = new ResizeObserver(() => {dirty = true;});
    resizeObserver.observe(root);
    const mutations = new MutationObserver(() => {dirty = true;});
    mutations.observe(root,{childList:true});
    let position = reduced ? chapter : progress.current, offset = 0, previous, lastFocus;
    let focusLon, focusLat;
    function render(now) {
      if (disposed) return;
      frame = requestAnimationFrame(render);
      const { selected, paused, reduced, chapter } = controls.current;
      const control = motion.current;
      const goal = reduced ? chapter : progress.current;
      const path = travel.current;
      const moving = previous?.path !== path || Math.abs(position-goal) > .0001 || Math.abs(control.offset-offset) > .01;
      if (!dirty && previous && !moving && !control.drag && !focusLon && selected === lastFocus &&
          (paused || reduced || !renderer.gpu)) return;
      const dt = Math.min(now-last,100);
      if (dt < (renderer.gpu ? moving ? 12 : 40 : 50)) return;
      last = now;
      const ease = reduced ? 1 : 1-Math.exp(-dt/78);
      position = Math.abs(goal-position)<.0001 ? goal : mix(position,goal,ease);
      offset = Math.abs(control.offset-offset) < .01 ? control.offset : mix(offset,control.offset,control.drag ? 1 : ease);
      if (!paused && !reduced && !control.drag && !document.hidden && renderer.gpu) time += dt;
      dirty = false;
      const w = root.clientWidth, h = root.clientHeight;
      const target = cameraAt(w,h,position,offset,selected?.place?.coords,path);
      if (position > 1.99 && !moving && !control.drag && previous && lastFocus !== selected) {
        focusLon = previous.lon;
        focusLat = previous.lat;
      }
      lastFocus = selected;
      if (focusLon != null && position > 1.99 && !control.drag && !moving) {
        const delta = (target.lon-focusLon+540)%360-180;
        focusLon += delta*ease;
        focusLat = mix(focusLat,target.lat,ease);
        target.lon = focusLon;
        target.lat = focusLat;
        if (Math.abs(delta)<.03 && Math.abs(focusLat-target.lat)<.03) focusLon = null;
      } else focusLon = null;
      // Small idle drift leaves the initial region in view.
      if (renderer.gpu) target.lon += Math.sin(time/19000) * 3 * (1-clamp(position));
      const {canvas} = renderer;
      const scale = renderer.gpu ? Math.min(devicePixelRatio, reduced ? 1.6 : 1.35, 2000/w, 1350/h) : Math.min(880/w,760/h);
      const width = Math.round(w*scale), height = Math.round(h*scale);
      const resize = width !== canvas.width || height !== canvas.height;
      if (resize) { canvas.width = width; canvas.height = height; }
      if (resize || !previous || previous.x !== target.x || previous.y !== target.y ||
          previous.lon !== target.lon || previous.lat !== target.lat ||
          previous.r !== target.r || previous.time !== time) {
        renderer.draw(target,scale,time);
        previous = { ...target, time, path };
        if (network) {
          network.style.transform = 'translate3d('+target.x+'px,'+target.y+'px,0) translate(-50%,-50%) scale('+target.r/500+') rotate('+(-offset*.15-path*9)+'deg)';
          network.style.opacity = (1-clamp(position*2))*(.56+.35*clamp(path*3)-.45*clamp((path-.64)*3));
        }
      }
      for (const pin of root.querySelectorAll('[data-lon]')) {
        const point = project([Number(pin.dataset.lon),Number(pin.dataset.lat)],target);
        const rail = Math.max(64, h*.095);
        const show = point.visible && point.y>rail+12 && point.y<h-rail-12 && point.x>18 && point.x<w-18 &&
          (w<=800 && h>w ? (position>.6 ? point.y<h*.44 : point.y>h*.535) : point.x>w*.50);
        pin.hidden = !show;
        if (show) pin.style.transform = 'translate3d('+point.x+'px,'+point.y+'px,0) translate(-50%,-50%)';
      }
    }
    const controller = new AbortController();
    createEarth(gpu.current,cpu.current,controller.signal).then(result => {
      if (disposed) { result.dispose(); return; }
      renderer = result;
      result.canvas.hidden = false;
      setFailure(false);
      frame = requestAnimationFrame(render);
    }).catch(() => { if (!disposed) setFailure(true); });
    return () => {
      disposed = true;
      mutations.disconnect();
      resizeObserver.disconnect();
      controller.abort();
      cancelAnimationFrame(frame);
      renderer?.dispose();
    };
  }, [progress, travel, generation, seen, reduced]);

  function startDrag(e) {
    if (e.target.closest('button,a') || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    motion.current.drag = { x:e.clientX, offset:motion.current.offset };
  }
  function drag(e) {
    const state = motion.current;
    if (state.drag) state.offset = state.drag.offset + (state.drag.x-e.clientX)*155/Math.min(900,innerWidth);
  }

  return (
    <div className="globe" ref={surface} onPointerDown={startDrag} onPointerMove={drag}
      onLostPointerCapture={() => { motion.current.drag = null; }}>
      <canvas hidden ref={gpu} aria-hidden="true" onWebglContextLost={e => {e.preventDefault();setFailure(true);}}
        onWebglContextRestored={() => setGeneration(n => n+1)} />
      <canvas hidden ref={cpu} aria-hidden="true" />
      {!failure && <Arcs />}
      {failure && <div className="earth-fallback" />}
      {!failure && seen && (chapter === 1 ? (
        <a href="#/surveillance" className="geo-pin" aria-label="U.S. CDC surveillance" data-lon="-98.6" data-lat="39.8">
          <span>U.S. Residents</span>
        </a>
      ) : [...pins.values()].map(({place,id}) => (
        <button key={place.name} type="button" className="geo-pin" aria-label={'WHO report for '+place.name}
          data-active={chapter === 2 && selected?.place?.name === place.name}
          data-lon={place.coords[0]} data-lat={place.coords[1]}
          onClick={() => onSelect(id)}><span>{place.name}</span>
        </button>
      )))}
    </div>
  );
}
