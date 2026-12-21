import { lazy, Suspense, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowRight, ArrowUpRight, CircleHelp, Globe2, Menu, Minus, Pause, Play, Plus, RotateCcw, X } from 'lucide-react';
import '@fontsource-variable/sora';
import { useJourney, usePointer } from './useScene.js';
import { cdcData, useFeed, whoData } from './feeds.js';
import { LocationPanel, SearchDialog } from './Locations.jsx';
import { stages } from './places.js';
import Intelligence from './Intelligence.jsx';
import './explore.css';

const Globe=lazy(()=>import('./Globe.jsx'));
const chapters=['Orbit','Global','Asia','India','Patna'];
const stops=[0,2,3,4,5];
const navigation=[['Globe','globe'],['Intelligence','intelligence'],['Reports','reports'],['Trends','trends'],['Regions','regions'],['Sources','sources']];

function Title({lines,split=false}){
  return lines.map(line=><span className="mask" key={line}><span className="title-row">{split?
    [...line].map((c,i)=><span className="glyph" key={i}>{c===' '?'\u00a0':c}</span>):line}</span></span>);
}

function Header({tour,search}) {
  const [menu,setMenu]=useState(false);
  return <header className="site-nav" onKeyDown={e=>{if(e.key==='Escape')setMenu(false);}}>
    <button className="brand" onClick={()=>{setMenu(false);tour.go(0);}} aria-label="PULSE-19 home">
      <Activity/><span>PULSE<span className="cyan">-</span>19</span></button>
    <nav aria-label="Sections" className={menu?'open':''}>
      {navigation.map(([label,id])=><button key={id} aria-current={tour.nav===label?'location':undefined}
        onClick={()=>{setMenu(false);if(id==='globe')tour.go(0);else tour.section(id);}}>{label}</button>)}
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
  const [filter,setFilter]=useState(null);
  function showReports(place=null){
    setFilter(place);
    tour.section('reports');
  }
  const {step,focus,go,section,select,controller}=tour;
  const panel=!!focus||step>=2;
  const selected=focus||stages[step];
  const openSearch=()=>root.current.querySelector('.find').click();
  usePointer(root,motion.enabled&&!motion.mobile);
  function next(){
    if(focus||step===5)section('intelligence');
    else go(step+1);
  }
  const active=focus?(focus.kind==='Continent'?2:focus.kind==='Country'?3:4):Math.max(0,step-1);
  return <div ref={root} className={'orbit '+(motion.enabled?'cinematic':'simple')+(motion.mobile?' mobile':'')}>
    <div className="journey-meter" aria-hidden="true"/>
    <div className="cursor-light" aria-hidden="true"/>
    <Header tour={tour} search={<SearchDialog onPick={select}/>}/>
    <main>
      <section className="journey" id="globe" data-section="Globe" aria-label="Explore the Earth">
        <div className={'stage step-'+step+(panel?' has-panel':'')}>
          <div className="star-layer" aria-hidden="true"/>
          <Suspense fallback={<div className="planet-backup" aria-label="Loading Earth"/>}>
            <Globe playhead={tour.playhead} controller={controller} focus={focus} step={step}
              reports={who.data||[]} select={select} enabled={motion.enabled}/>
          </Suspense>
          <div className="veil haze-a"/><div className="veil haze-b"/>
          <div className="opening" aria-hidden={panel||step!==0} inert={panel||step!==0?'':undefined}>
            <div className="eyebrow"><Activity size={21}/>Global health intelligence</div>
            <h1 aria-label="THE WORLD IS CONNECTED."><Title split lines={['THE WORLD','IS CONNECTED.']}/></h1>
            <div className="actions">
              <button className="glass" data-magnet onClick={()=>go(2)}>Explore Earth <ArrowRight size={19}/></button>
              <button className="text-link" onClick={()=>showReports()}>WHO reports <ArrowUpRight size={16}/></button>
            </div>
          </div>
          <h2 className="second-title" aria-hidden={panel||step!==1}><Title lines={['SO IS THE NEXT','HEALTH THREAT.']}/></h2>
          {panel && <LocationPanel key={selected?.name||'global'} place={selected} who={who} go={go}
            select={select} showReports={showReports} openSearch={openSearch}/>}
          <div className="camera-controls" role="group" aria-label="Earth camera">
            <button title="Zoom in" aria-label="Zoom in" onClick={()=>controller.current?.zoom(1)}><Plus/></button>
            <button title="Zoom out" aria-label="Zoom out" onClick={()=>controller.current?.zoom(-1)}><Minus/></button>
            <button title="Global view" aria-label="Global view" onClick={()=>go(2)}><Globe2/></button>
            <button title="Reset camera" aria-label="Reset camera" onClick={()=>go(0)}><RotateCcw/></button>
            <button title="Search countries and cities" aria-label="Choose a place" onClick={openSearch}><CircleHelp/></button>
          </div>
          <div className="journey-foot">
            <button className="motion" onClick={tour.toggle} aria-label={motion.enabled?'Pause animations':'Play animations'}>
              {motion.enabled?<Pause size={15}/>:<><Play size={15}/>Play animations</>}
            </button>
            <button className="advance" onClick={next}>
              <ArrowDown size={17}/>{step===5||focus?'View intelligence':motion.enabled?'Scroll to explore':'Next scene'}</button>
            <nav aria-label="Journey stops">
              {chapters.map((name,i)=><button key={name} aria-current={(!focus&&active===i)||(focus&&i===active&&selected.name===name)?'step':undefined}
                onClick={()=>go(stops[i])}><span>0{i+1}</span>{name}</button>)}
            </nav>
          </div>
        </div>
      </section>
      <Intelligence who={who} cdc={cdc} tour={tour} filter={filter} clear={()=>setFilter(null)}/>
    </main>
  </div>;
}
