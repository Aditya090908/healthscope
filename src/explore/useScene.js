import { useLayoutEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
export const duration=5.45;
export function useJourney(root,motion,whoTime,cdcTime) {
  const [step,setStep]=useState(0);
  const [focus,setFocus]=useState(null);
  const [nav,setNav]=useState('Globe');
  const playhead=useRef(0), controller=useRef(null), lenis=useRef(null);
  const manual=useRef(null), refresh=useRef(null);
  const {enabled,mobile}=motion;
  useLayoutEffect(()=>{
    const page=root.current;
    const host=page.querySelector('.journey');
    const meter=page.querySelector('.journey-meter');
    const anchors=[...page.querySelectorAll('[data-section]')];
    let top=0, bottom=0, total=0, stops=[], raf, tick, destroyed=false;
    function measure() {
      top=host.offsetTop;
      bottom=host.offsetHeight-host.querySelector('.stage').offsetHeight;
      total=Math.max(1,document.documentElement.scrollHeight-innerHeight);
      stops=anchors.map(el=>[el.getBoundingClientRect().top+scrollY,el.dataset.section]);
      update();
    }
    function update(){
      const y=scrollY;
      page.classList.toggle('is-scrolled',y>24);
      meter.style.transform='scaleX('+Math.min(1,y/total)+')';
      setNav(stops.filter(([at])=>at<=y+innerHeight*.42).at(-1)?.[1]||'Globe');
      if(manual.current!==null&&Math.abs(y-manual.current)>100 && y<=top+bottom){
        manual.current=null;setFocus(null);
      }
    }
    function schedule(){
      if(destroyed||raf)return;
      raf=requestAnimationFrame(()=>{
        raf=null;measure();
        if(enabled)ScrollTrigger.refresh();
      });
    }
    const ctx=gsap.context(()=>{
      if(!enabled)return;
      if(!mobile){
        const glide=new Lenis({lerp:.12,smoothWheel:true,syncTouch:false,
          prevent:el=>el.matches('dialog,select,textarea,[data-native-scroll],.leaflet-container,table')});
        lenis.current=glide;
        glide.on('scroll',ScrollTrigger.update);
        tick=t=>glide.raf(t*1000);
        gsap.ticker.add(tick);
      }
      const camera={t:0};
      const sync=t=>{
        playhead.current=t;
        setStep(t>=1.46 && t<1.5 ? 2 : Math.min(5,Math.round(t)));
        controller.current?.invalidate();
      };
      const tl=gsap.timeline({defaults:{ease:'none'},scrollTrigger:{
        trigger:host,start:'top top',end:'bottom bottom',scrub:mobile?.5:.65,
        id:'earth-journey',
        onRefresh:self=>{
          host.dataset.scrollRange=Math.round(self.end-self.start);
          sync(self.progress*duration);
        }
      }});
      tl.to(camera,{t:duration,duration,onUpdate:()=>sync(camera.t)},0)
       .to('.star-layer',{scale:1.23,yPercent:-6,xPercent:-4,duration:3},0)
       .to('.haze-a',{xPercent:47,yPercent:22,scale:1.52,opacity:0,duration:.83},0)
       .to('.haze-b',{xPercent:-64,yPercent:34,scale:1.3,opacity:0,duration:.95},0)
       .to('.opening',{yPercent:-19,opacity:0,duration:.32},.17)
       .fromTo('.second-title .title-row',{yPercent:90,opacity:0},{yPercent:0,opacity:1,stagger:.08,duration:.22},.51)
       .to('.second-title',{scale:1.08,duration:.4},.79)
       .to('.second-title',{opacity:0,yPercent:-24,duration:.29},1.2);
      if(scrollY<innerHeight*.25) {
        gsap.from('.opening .glyph',{opacity:0,yPercent:105,duration:.8,stagger:.023,ease:'power3.out'});
        gsap.from('.opening .eyebrow, .opening .actions',{opacity:0,y:17,duration:.8,stagger:.08,ease:'power3.out'});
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
      ctx.revert();refresh.current=null;
      delete host.dataset.scrollRange;
    };
  },[root,enabled,mobile]);
  useLayoutEffect(()=>{refresh.current?.();},[whoTime,cdcTime]);
  const scroll=(y,instant=false)=>{
    if(lenis.current)lenis.current.scrollTo(y,{duration:1.28,immediate:instant,force:true});
    else window.scrollTo({top:y,behavior:!enabled||instant?'instant':'smooth'});
  };
  function go(i) {
    const host=root.current.querySelector('.journey');
    const distance=host.offsetHeight-host.querySelector('.stage').offsetHeight;
    setFocus(null);manual.current=null;controller.current?.reset();
    if(!enabled){setStep(i);playhead.current=i;}
    scroll(enabled?distance*i/duration:0);
  }
  function select(place) {
    const stage=root.current.querySelector('.journey');
    if(scrollY>stage.offsetHeight-stage.querySelector('.stage').offsetHeight+10)scroll(0,true);
    else if(lenis.current)scroll(scrollY,true);
    manual.current=scrollY;
    controller.current?.reset();
    setFocus(place);
  }
  function section(id){
    const target=root.current.querySelector('#'+id);
    if(target) scroll(target.getBoundingClientRect().top+scrollY-pageHeader());
  }
  function pageHeader(){return root.current.querySelector('.site-nav').offsetHeight;}
  function toggle(){
    if(nav==='Globe'){
      scroll(0,true);
      setFocus(null);
      if(!enabled){setStep(0);playhead.current=0;}
    }
    motion.toggle();
  }
  return {step,focus,go,select,section,nav,playhead,controller,toggle};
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
