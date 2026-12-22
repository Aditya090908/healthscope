import {createContext,useContext,useLayoutEffect,useRef} from 'react';
import {gsap} from 'gsap';
import {formatInt} from '../../utils/format.js';

export const MotionContext=createContext(false);

function onScreen(node,play) {
  if (!window.IntersectionObserver) {
    play();
    return ()=>{};
  }
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    observer.disconnect();
    play();
  },{rootMargin:'48px 0px'});
  observer.observe(node);
  return ()=>observer.disconnect();
}

export function Counter({value}) {
  const ref=useRef(null);
  const animate=useContext(MotionContext);
  useLayoutEffect(()=>{
    if(!animate||!Number.isFinite(value))return;
    const el=ref.current;
    const number={n:0};
    const tween=gsap.to(number,{paused:true,n:value,duration:.88,ease:'power3.out',
      onUpdate:()=>{
        const text=formatInt(number.n);
        if(el.textContent!==text)el.textContent=text;
      }});
    const disconnect=onScreen(el,()=>tween.play());
    return ()=>{disconnect();tween.kill();el.textContent=formatInt(value);};
  },[value,animate]);
  return <><span aria-hidden="true" ref={ref}>{formatInt(value)}</span><span className="sr-only">{formatInt(value)}</span></>;
}

export function Reveal({as:Tag='div',children,className='',...rest}){
  const ref=useRef(null);
  const animate=useContext(MotionContext);
  useLayoutEffect(()=>{
    if(!animate)return;
    const el=ref.current;
    const items=Array.from(el.children);
    if(!items.length)return;
    // Prepare before paint so entering cards never flash at their final
    // position and then jump down when the observer fires.
    const tween=gsap.fromTo(items,{opacity:0,y:28},{
      paused:true,immediateRender:true,opacity:1,y:0,duration:.8,ease:'power3.out',
      stagger:.08,clearProps:'opacity,transform',
    });
    const disconnect=onScreen(el,()=>tween.play());
    const showFocused=()=>tween.progress(1);
    el.addEventListener('focusin',showFocused);
    window.addEventListener('beforeprint',showFocused);
    return ()=>{
      disconnect();
      el.removeEventListener('focusin',showFocused);
      window.removeEventListener('beforeprint',showFocused);
      tween.revert();
    };
  },[animate]);
  return <Tag ref={ref} className={className} {...rest}>{children}</Tag>;
}
