import {createContext,useContext,useLayoutEffect,useRef} from 'react';
import {gsap} from 'gsap';
import {formatInt} from '../../utils/format.js';

export const MotionContext=createContext(false);

function onScreen(node,play) {
  if (!window.IntersectionObserver) return ()=>{};
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return;
    observer.disconnect();
    play();
  },{rootMargin:'0px 0px -3% 0px'});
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
      onUpdate:()=>{el.textContent=formatInt(number.n);}});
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
    let tween;
    const disconnect=onScreen(el,()=>{
      tween=gsap.fromTo(items,{opacity:0,y:28},{opacity:1,y:0,duration:.8,ease:'power3.out',stagger:.08,clearProps:'opacity,transform'});
    });
    return ()=>{disconnect();tween?.revert();};
  },[animate]);
  return <Tag ref={ref} className={className} {...rest}>{children}</Tag>;
}
