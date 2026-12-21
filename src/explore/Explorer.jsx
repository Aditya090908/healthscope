import { lazy, Suspense, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUpRight, Search, Globe2, Menu, Minus, Pause, Play, Plus, RotateCcw, X } from 'lucide-react';
import { useJourney, usePointer } from './useScene.js';
import { cdcData, useFeed, whoData } from './feeds.js';
import { LocationPanel, SearchDialog } from './Locations.jsx';
import { scenePlace } from './journey.js';
import Intelligence from './Intelligence.jsx';
import './explore.css';

const Globe=lazy(()=>import('./Globe.jsx'));
const navigation=[['Globe','globe'],['Intelligence','intelligence'],['Reports','reports'],['Trends','trends'],['Regions','regions'],['Sources','sources']];

function Title({lines,split=false}){
  return lines.map(line=><span className="mask" key={line}><span className="title-row">{split?
    [...line].map((c,i)=><span className="glyph" key={i}>{c===' '?'\u00a0':c}</span>):line}</span></span>);
}

function Header({tour,search}) {
  const [menu,setMenu]=useState(false);
  return <header className="site-nav" onKeyDown={e=>{if(e.key==='Escape')setMenu(false);}}>
    <button className="brand" onClick={()=>{setMenu(false);tour.go(0);}} aria-label="PULSE-19 home">
      <svg viewBox="0 0 36 36" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="18" cy="18" r="16"/><ellipse cx="18" cy="18" rx="8" ry="16" transform="rotate(24 18 18)"/>
        <path d="M2 18H12L16 10 20 26 24 18H34" strokeWidth="2"/>
      </svg><span>PULSE<span>–</span>19</span></button>
    <nav aria-label="Sections" className={menu?'open':''}>
      {navigation.map(([label,id])=><button key={id} aria-current={tour.nav===label?'location':undefined}
        onClick={()=>{setMenu(false);if(id==='globe')tour.go(2);else tour.section(id);}}>{label}</button>)}
    </nav>
    <div className="nav-end">
      {search}
      <a href="#/overview" className="dashboard" data-magnet>Dashboard <ArrowUpRight size={16}/></a>
      <button className="menu-toggle" aria-expanded={menu} aria-label="Site menu" onClick={()=>setMenu(v=>!v)}>{menu?<X/>:<Menu/>}</button>
    </div>
  </header>;
}

export default function Explorer({motion}) {
  const root=useRef(null);
  const who=useFeed(whoData);
  const cdc=useFeed(cdcData);
  const tour=useJourney(root,motion,who.time,cdc.time);
  const [dialogScope,setDialogScope]=useState(null);
  const {step,route,go,section,select,controller}=tour;
  const panel=step>=2;
  const selected=scenePlace(route,step);
  const chapters=[0,2,...route.stops.slice(3).map((_,i)=>i+3)];
  const openSearch=(place=null)=>{
    setDialogScope(place);
    const finder=root.current.querySelector('.finder');
    finder.showModal();
    finder.querySelector('input').focus();
  };
  usePointer(root,motion.enabled&&!motion.mobile);
  function next(){
    if(step===route.last)section('intelligence');
    else go(step+1);
  }
  const active=step===1?0:step;
  return <div ref={root} className={'orbit '+(motion.enabled?'cinematic':'simple')+(motion.mobile?' mobile':'')}>
    <div className="journey-meter" aria-hidden="true"/>
    <div className="cursor-light" aria-hidden="true"/>
    <Header tour={tour} search={<SearchDialog onPick={select} openSearch={openSearch} scope={dialogScope}/>}/>
    <main>
      <section className="journey" style={{'--travel':route.last+1.45}} id="globe" data-section="Globe" aria-label="Explore the Earth">
        <div className={'stage step-'+step+(panel?' has-panel':'')}>
          <div className="star-layer" aria-hidden="true"/>
          <Suspense fallback={<div className="planet-backup" aria-label="Loading Earth"/>}>
            <Globe playhead={tour.playhead} controller={controller} route={route} step={step}
              reports={who.data||[]} select={select} enabled={motion.enabled}/>
          </Suspense>
          <div className="veil haze-a"/><div className="veil haze-b"/>
          <div className="opening" aria-hidden={panel||step!==0} inert={panel||step!==0?'':undefined}>
            <div className="eyebrow">Global health intelligence</div>
            <h1 aria-label="The world is connected."><Title split lines={['The world is','connected.']}/></h1>
            <p className="standfirst">Explore public health reports across borders, from a global view down to the places they name.</p>
            <div className="actions">
              <button className="glass" data-magnet onClick={()=>go(2)}>Explore Earth <ArrowRight size={19}/></button>
              <button className="text-link" onClick={()=>section('reports')}>WHO reports <ArrowUpRight size={16}/></button>
            </div>
          </div>
          <h2 className="second-title" aria-hidden={panel||step!==1}><Title lines={['So is the next','health threat.']}/></h2>
          {panel && <LocationPanel key={step+':'+selected?.name} place={selected} who={who} tour={tour} openSearch={openSearch}/>}
          <div className="camera-controls" role="group" aria-label="Earth camera">
            <button title="Zoom in" aria-label="Zoom in" onClick={()=>controller.current?.zoom(1)}><Plus/></button>
            <button title="Zoom out" aria-label="Zoom out" onClick={()=>controller.current?.zoom(-1)}><Minus/></button>
            <button title="Global view" aria-label="Global view" onClick={()=>go(2)}><Globe2/></button>
            <button title="Reset camera" aria-label="Reset camera" onClick={()=>go(0)}><RotateCcw/></button>
            <button title="Search countries and cities" aria-label="Choose a place" onClick={()=>openSearch()}><Search/></button>
          </div>
          <div className="journey-foot">
            <button className="motion" onClick={tour.toggle} aria-label={motion.enabled?'Pause animations':'Play animations'}>
              {motion.enabled?<Pause size={15}/>:<><Play size={15}/>Play animations</>}
            </button>
            <button className="advance" onClick={next}>
              <ArrowDown size={17}/>{step===route.last?'View intelligence':motion.enabled?'Scroll to explore':'Next scene'}</button>
            <nav aria-label="Journey stops">
              {chapters.map((i,k)=><button key={i} aria-current={active===i?'step':undefined}
                onClick={()=>go(i)}><span>0{k+1}</span><b>{i===0?'Orbit':i===2?'Earth':route.stops[i].name}</b></button>)}
            </nav>
          </div>
        </div>
      </section>
      <Intelligence who={who} cdc={cdc} tour={tour}/>
    </main>
  </div>;
}
