import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { itinerary,sceneAt } from './journey.js';

gsap.registerPlugin(ScrollTrigger);
// Keep the shared clock from jumping a large distance after a missed frame.
gsap.ticker.lagSmoothing(80,32);
export const duration=5.45;
export function useJourney(root,motion,whoTime,cdcTime) {
  const [step,setStep]=useState(0);
  const [route,setRoute]=useState(()=>itinerary());
  const active=useRef(route),seek=useRef(null),timeline=useRef(null);
  const [nav,setNav]=useState('Globe');
  const playhead=useRef(0), controller=useRef(null), lenis=useRef(null);
  const refresh=useRef(null);
  const {enabled,mobile}=motion;
  useLayoutEffect(()=>{
    const page=root.current;
    const host=page.querySelector('.journey');
    const stage=host.querySelector('.stage');
    const meter=page.querySelector('.journey-meter');
    let total=0, stops=[], raf, tick, destroyed=false, lastNav;
    function measure() {
      total=Math.max(1,document.documentElement.scrollHeight-innerHeight);
      stops=[...page.querySelectorAll('[data-section]')].map(el=>[el.getBoundingClientRect().top+scrollY,el.dataset.section]);
      update();
    }
    function update(){
      const y=scrollY;
      page.classList.toggle('is-scrolled',y>24);
      meter.style.transform='scaleX('+Math.min(1,y/total)+')';
      const threshold=y+innerHeight*.42;
      const next=stops.findLast(([at])=>at<=threshold)?.[1]||'Globe';
      if(next!==lastNav){lastNav=next;setNav(next);}
    }
    function schedule(){
      if(destroyed||raf)return;
      raf=requestAnimationFrame(()=>{
        raf=null;measure();
        // Feed updates can move the sections below the globe. Only a change
        // in stage height alters the scrub range, so leave active scrubs alone.
        const trigger=timeline.current?.scrollTrigger;
        if(trigger && Math.abs(trigger.end-trigger.start-stage.offsetHeight*duration)>1)trigger.refresh();
      });
    }
    const ctx=gsap.context(()=>{
      if(!enabled)return;
      if(!mobile){
        const glide=new Lenis({lerp:.105,smoothWheel:true,syncTouch:false,
          // useMotion already gates this instance on the OS preference or
          // the visitor's explicit Play choice. Keep both animations in sync.
          respectReducedMotion:false,
          prevent:el=>el.matches('dialog,select,textarea,.leaflet-container,table') ||
            (el.hasAttribute('data-native-scroll') && el.scrollHeight>el.clientHeight)});
        lenis.current=glide;
        glide.on('scroll',ScrollTrigger.update);
        tick=t=>glide.raf(t*1000);
        // Advance the document before GSAP samples the timeline on this tick.
        gsap.ticker.add(tick,false,true);
      }
      const camera={t:0};
      const sync=t=>{
        const time=Math.min(t,active.current.last);
        if(time===playhead.current)return;
        const previous=sceneAt(playhead.current,active.current);
        playhead.current=time;
        const next=sceneAt(time,active.current);
        if(next!==previous)setStep(next);
        controller.current?.schedule();
      };
      const tl=gsap.timeline({defaults:{ease:'none'},scrollTrigger:{
        trigger:host,start:'top top',end:()=>'+='+stage.offsetHeight*duration,scrub:.5,
        id:'earth-journey',
        onRefresh:self=>{
          host.dataset.scrollRange=Math.round(self.end-self.start);
          sync(self.progress*duration);
        }
      }});
      timeline.current=tl;
      // At zero opacity Chromium can discard both mist textures. Keeping one
      // alpha level avoids rasterizing them again on the first reverse frame.
      const hazeFloor=1/255;
      tl.to(camera,{t:duration,duration,onUpdate:()=>sync(camera.t)},0)
       .to('.star-layer',{scale:1.23,yPercent:-6,xPercent:-4,duration:3},0)
       .to('.haze-a',{xPercent:47,yPercent:22,scale:1.52,opacity:hazeFloor,duration:.83},0)
       .to('.haze-b',{xPercent:-64,yPercent:34,scale:1.3,opacity:hazeFloor,duration:.95},0)
       .to('.opening',{yPercent:-19,opacity:0,duration:.32},.17)
       .fromTo('.second-title .title-row',{yPercent:90,opacity:0},{yPercent:0,opacity:1,stagger:.08,duration:.22},.51)
       .to('.second-title',{scale:1.08,duration:.4},.79)
       .to('.second-title',{opacity:0,yPercent:-24,duration:.29},1.2);
      if(scrollY<innerHeight*.25) {
        gsap.from('.opening .glyph',{opacity:0,yPercent:105,duration:.8,stagger:.023,ease:'power3.out'});
        gsap.from('.opening .eyebrow, .opening .standfirst, .opening .actions',{opacity:0,y:17,duration:.8,stagger:.08,ease:'power3.out'});
      }
    },page);
    measure();
    refresh.current=schedule;
    const observer=new ResizeObserver(schedule);
    observer.observe(host); observer.observe(page);
    document.fonts.ready.then(schedule);
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',schedule);
    return ()=>{
      destroyed=true;observer.disconnect();cancelAnimationFrame(raf);
      window.removeEventListener('resize',schedule);
      window.removeEventListener('scroll',update);
      if(tick)gsap.ticker.remove(tick);
      lenis.current?.destroy();lenis.current=null;
      ctx.revert();refresh.current=null;timeline.current=null;
      delete host.dataset.scrollRange;
    };
  },[root,enabled,mobile]);
  useLayoutEffect(()=>{refresh.current?.();},[whoTime,cdcTime]);
  const scroll=useCallback((y,instant=false)=>{
    if(lenis.current)lenis.current.scrollTo(y,{duration:1.28,immediate:instant,force:true});
    else window.scrollTo({top:y,behavior:!enabled||instant?'instant':'smooth'});
  },[enabled]);
  // Replace the path atomically. Jump the document to the new chapter and
  // finish the previous scrub, leaving the globe renderer to ease the flight.
  useLayoutEffect(()=>{
    active.current=route;
    const target=seek.current;
    if(target===null)return;
    seek.current=null;
    const height=root.current.querySelector('.stage').offsetHeight;
    const tl=timeline.current;
    lenis.current?.resize();
    tl?.scrollTrigger.refresh();
    scroll(enabled?target*height:0,true);
    if(tl){
      ScrollTrigger.update();
      tl.scrollTrigger.getTween()?.progress(1);
      tl.totalProgress(target/duration);
    }
    playhead.current=target;
    setStep(target);
    refresh.current?.();
    controller.current?.reset();
  },[route,enabled,root,scroll]);
  function select(place,chapter){
    const next=itinerary(place);
    seek.current=chapter??(place.kind==='City'?5:place.kind==='Continent'?3:2);
    setRoute(next);
  }
  function go(i) {
    if(i===0||i===2){
      if(route.scope||scrollY>root.current.querySelector('.journey').offsetHeight){
        select(null,i);return;
      }
    }
    const target=Math.max(0,Math.min(i,route.last));
    controller.current?.reset();
    if(!enabled){setStep(target);playhead.current=target;}
    scroll(enabled?root.current.querySelector('.stage').offsetHeight*target:0);
  }
  function section(id){
    const target=root.current.querySelector('#'+id);
    if(target) scroll(target.getBoundingClientRect().top+scrollY-pageHeader());
  }
  function pageHeader(){return root.current.querySelector('.site-nav').offsetHeight;}
  function toggle(){
    if(nav==='Globe'){
      seek.current=step;
      setRoute({...route});
    }
    motion.toggle();
  }
  return {step,route,go,select,section,nav,playhead,controller,toggle};
}

export function usePointer(root,enabled){
  useLayoutEffect(()=>{
    if(!enabled||!matchMedia('(hover:hover) and (pointer:fine)').matches)return;
    const el=root.current, light=el.querySelector('.cursor-light');
    let last=null;
    function leave(){
      if(last){last.style.transform='';last=null;}
      light.style.opacity='0';
    }
    function move(e){
      const target=e.target.closest('[data-magnet],[data-tilt]');
      if(target!==last)leave();
      last=target;
      light.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0)';
      light.style.opacity='1';
      if(!target)return;
      const box=target.getBoundingClientRect();
      const x=Math.max(-.5,Math.min(.5,(e.clientX-box.left)/box.width-.5));
      const y=Math.max(-.5,Math.min(.5,(e.clientY-box.top)/box.height-.5));
      target.style.transform=target.hasAttribute('data-tilt')
        ? 'perspective(950px) rotateX('+(-y*8)+'deg) rotateY('+x*8+'deg)'
        : 'translate3d('+x*12+'px,'+y*10+'px,0)';
    }
    el.addEventListener('pointermove',move);
    el.addEventListener('pointerleave',leave);
    return ()=>{leave();el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',leave);};
  },[root,enabled]);
}
