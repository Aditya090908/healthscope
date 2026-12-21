import { useLayoutEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const simpleScene = '(max-width: 800px), (pointer: coarse), (prefers-reduced-motion: reduce)';
export function useSimpleScene() {
  const [simple, setSimple] = useState(() => matchMedia(simpleScene).matches);
  useLayoutEffect(() => {
    const media = matchMedia(simpleScene);
    const update = () => setSimple(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return simple;
}

// This hook lives only on the explorer. Hash navigation unmounts it before
// Leaflet, the dashboard tables or the country dialog receive wheel events.
export function useScene({ root, sections, progress, travel, simple, paused, setChapter, setNeedCDC }) {
  const smooth = useRef(null);
  const timeline = useRef(null);
  const play = useRef(!paused);
  useLayoutEffect(() => {
    play.current = !paused;
    const tl = timeline.current;
    if (tl) {
      if (paused) tl.progress(0);
      else tl.progress(tl.scrollTrigger.progress);
    }
  }, [paused]);

  useLayoutEffect(() => {
    const page = root.current;
    const [hero, trends, reports] = sections.current;
    const meter = page.querySelector('.journey-meter');
    let end, mid, last, max;
    function measure() {
      end = hero.offsetHeight - window.innerHeight;
      mid = trends.offsetTop;
      last = reports.offsetTop;
      max = Math.max(1,document.documentElement.scrollHeight - innerHeight);
      update();
    }
    function update() {
      const y = Math.max(0,window.scrollY);
      const start = simple ? 0 : end;
      const n = y < mid ? (y-start)/(mid-start) : 1+(y-mid)/(last-mid);
      progress.current = Math.max(0, Math.min(2,n));
      setChapter(Math.round(progress.current));
      if (y > innerHeight*.06) setNeedCDC(true);
      page.classList.toggle('is-scrolled', y > 24);
      meter.style.transform = 'scaleX('+Math.min(1,y/max)+')';
    }
    const observer = new ResizeObserver(measure);
    [page,hero,trends,reports].forEach(el => observer.observe(el));
    measure();
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',measure);

    let tick;
    const ctx = gsap.context(() => {
      if (simple) return;
      const lenis = new Lenis({
        lerp: .115, smoothWheel: true, syncTouch: false,
        prevent: el => el.matches('select, textarea, [role="dialog"], .leaflet-container, table, [data-native-scroll]'),
      });
      smooth.current = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      tick = t => lenis.raf(t*1000);
      gsap.ticker.add(tick);
      // CSS sticky supplies the pin. ScrollTrigger drives only composited
      // layers and a scalar camera position, with no transformed pin spacer.
      const cue = { value:0 };
      const tl = gsap.timeline({paused:true,defaults:{ease:'none'}});
      tl.to(cue,{value:1,duration:1,onUpdate:()=>{ travel.current=cue.value; }},0)
        .to('.stars',{scale:1.09,xPercent:-2,yPercent:-2,duration:1},0)
        .to('.veil-near',{xPercent:47,yPercent:39,scale:1.38,opacity:0,duration:.83},0)
        .to('.veil-far',{xPercent:-47,yPercent:28,scale:1.25,opacity:0,duration:.78},0)
        .to('.first-line .word',{yPercent:-102,opacity:0,stagger:.047,duration:.18},.26)
        .fromTo('.next-line .word',{yPercent:98,opacity:0},{yPercent:0,opacity:1,duration:.21,stagger:.047},.39);
      const driver = { amount:0 };
      const tween = gsap.to(driver,{
        amount:1, ease:'none', onUpdate:()=>{ if(play.current) tl.progress(driver.amount); },
        scrollTrigger:{trigger:hero,start:'top top',end:'bottom bottom',scrub:.7,invalidateOnRefresh:true},
      });
      timeline.current = {progress: n => tl.progress(n), scrollTrigger:tween.scrollTrigger};
      if (!window.scrollY && play.current) {
        gsap.from('.first-line .word-inner',{yPercent:92,opacity:0,duration:.82,ease:'power3.out',stagger:.08});
        gsap.from('.hero .kicker, .hero .actions',{opacity:0,y:14,duration:.74,ease:'power3.out',stagger:.08});
      }
    },page);
    return () => {
      window.removeEventListener('resize',measure);
      window.removeEventListener('scroll',update);
      observer.disconnect();
      if(tick) gsap.ticker.remove(tick);
      smooth.current?.destroy();
      smooth.current=null;
      timeline.current=null;
      ctx.revert();
      travel.current=0;
    };
  },[simple,root,sections,progress,travel,setChapter,setNeedCDC]);

  return i => {
    const top = sections.current[i].offsetTop;
    if (smooth.current) smooth.current.scrollTo(top, {duration:1.25,force:true});
    else window.scrollTo({top,behavior:'instant'});
  };
}

export function usePointer(root, enabled) {
  useLayoutEffect(()=>{
    if (!enabled) return;
    const page=root.current;
    const light=page.querySelector('.cursor-light');
    const magnets=page.querySelectorAll('[data-magnet]');
    const move=e=>{
      light.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0)';
      light.style.opacity='1';
    };
    const leave=()=>{light.style.opacity='0';};
    const follow=e=>{
      const rect=e.currentTarget.getBoundingClientRect();
      const x=(e.clientX-rect.left)/rect.width-.5;
      const y=(e.clientY-rect.top)/rect.height-.5;
      e.currentTarget.style.transform='translate3d('+x*12+'px,'+y*9+'px,0)';
    };
    const reset=e=>{e.currentTarget.style.transform='';};
    page.addEventListener('pointermove',move);
    page.addEventListener('pointerleave',leave);
    magnets.forEach(el=>{
      el.addEventListener('pointermove',follow);
      el.addEventListener('pointerleave',reset);
    });
    return ()=>{
      leave();
      page.removeEventListener('pointermove',move);
      page.removeEventListener('pointerleave',leave);
      magnets.forEach(el=>{
        el.style.transform='';
        el.removeEventListener('pointermove',follow);
        el.removeEventListener('pointerleave',reset);
      });
    };
  },[root,enabled]);
}
