import { useEffect, useRef, useState } from 'react';
import { createEarth, project } from './earth.js';

const mix = (a,b,t) => a+(b-a)*t;
const clamp = value => Math.max(0, Math.min(1, value));

function cameraAt(w, h, progress, offset, focus) {
  const portrait = w <= 760 && h > w;
  const t = clamp(progress);
  const zoom = t*t*(3-2*t);
  const end = clamp(progress-1);
  const [lon,lat] = focus || [69, 12];
  // Travel east through the Pacific to the USA, then to the selected report.
  const target = lon + 360;
  const startRadius = Math.max(.565*w,.76*h);
  return {
    x: portrait ? mix(.66,.5,zoom)*w : mix(.35*w+startRadius,.735*w,zoom),
    y: portrait ? mix(.94,.27,zoom)*h : mix(.75,.50,zoom)*h,
    r: portrait ? mix(Math.max(.7*w,.41*h), Math.min(.41*w,.17*h),zoom)
      : mix(startRadius, Math.min(.25*w,.39*h),zoom),
    lon: mix(mix(89,260,t), target,end) + offset,
    lat: mix(mix(-2,38,zoom), lat,end),
  };
}

export default function Globe({ progress, reports, selected, onSelect, paused, reduced, chapter }) {
  const surface = useRef(null);
  const gpu = useRef(null);
  const cpu = useRef(null);
  const controls = useRef({});
  const motion = useRef({ offset: 0, drag: null });
  const [failure, setFailure] = useState(false);
  const [generation, setGeneration] = useState(0);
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
    const root = surface.current;
    let frame, renderer, disposed = false, last = 0, time = 0;
    let position = progress.current, offset = 0, previous, lastFocus;
    let focusLon, focusLat;
    function render(now) {
      if (disposed) return;
      frame = requestAnimationFrame(render);
      const { selected, paused, reduced, chapter } = controls.current;
      const control = motion.current;
      const goal = reduced ? chapter : progress.current;
      const moving = Math.abs(position-goal) > .0001 || Math.abs(control.offset-offset) > .01;
      const dt = Math.min(now-last,100);
      if (dt < (renderer.gpu ? moving ? 12 : 40 : 50)) return;
      last = now;
      const ease = reduced ? 1 : 1-Math.exp(-dt/78);
      position = Math.abs(goal-position)<.0001 ? goal : mix(position,goal,ease);
      offset = Math.abs(control.offset-offset) < .01 ? control.offset : mix(offset,control.offset,control.drag ? 1 : ease);
      if (!paused && !reduced && !control.drag && !document.hidden && renderer.gpu) time += dt;
      const w = root.clientWidth, h = root.clientHeight;
      const target = cameraAt(w,h,position,offset,selected?.place?.coords);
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
      const scale = renderer.gpu ? Math.min(devicePixelRatio, 1.75, 2300/w, 1800/h) : Math.min(880/w,760/h);
      const width = Math.round(w*scale), height = Math.round(h*scale);
      const resize = width !== canvas.width || height !== canvas.height;
      if (resize) { canvas.width = width; canvas.height = height; }
      if (resize || !previous || previous.lon !== target.lon || previous.lat !== target.lat ||
          previous.r !== target.r || previous.time !== time) {
        renderer.draw(target,scale,time);
        previous = { ...target, time };
      }
      for (const pin of root.querySelectorAll('[data-lon]')) {
        const point = project([Number(pin.dataset.lon),Number(pin.dataset.lat)],target);
        const show = point.visible && point.y>65 && point.y<h-65 && point.x>18 && point.x<w-18 &&
          (w<=760 && h>w ? (position>.6 ? point.y<h*.44 : point.y>h*.53) : point.x>w*.45);
        pin.hidden = !show;
        if (show) pin.style.transform = 'translate3d('+point.x+'px,'+point.y+'px,0) translate(-50%,-50%)';
      }
    }
    createEarth(gpu.current,cpu.current).then(result => {
      if (disposed) { result.dispose(); return; }
      renderer = result;
      result.canvas.hidden = false;
      setFailure(false);
      frame = requestAnimationFrame(render);
    }).catch(() => { if (!disposed) setFailure(true); });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      renderer?.dispose();
    };
  }, [progress, generation]);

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
      {failure && <div className="earth-fallback" />}
      {!failure && (chapter === 1 ? (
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
