import { lazy,Suspense,useMemo,useState } from 'react';
import {ArrowRight,ArrowUp,ArrowUpRight,ChevronLeft,ChevronRight,RefreshCw,Search} from 'lucide-react';
import { Counter,Reveal } from '../components/common/Reveal.jsx';
import { HealthMark } from '../components/common/Logo.jsx';
import { DataNoticeBar } from '../components/common/DataStatus.jsx';
import { reportUrl } from '../services/whoApi.js';
import { FeedState,PlaceResults } from './Locations.jsx';
import { continents,date,latestByLocation,matchesPlace } from './places.js';

const ReferenceMap=lazy(()=>import('./ReferenceMap.jsx'));
const whoUrl='https://www.who.int/emergencies/disease-outbreak-news';
const cdcUrl='https://data.cdc.gov/d/x9gk-5huc';

function Refresh({feed,name}) {
  return <div className="byline"><FeedState feed={feed}/>
    <button disabled={feed.loading} aria-label={'Refresh '+name} onClick={feed.refresh}><RefreshCw size={15}/></button>
  </div>;
}

function Head({tag,title,children}){
  return <div className="section-head"><div><div className="eyebrow">{tag}</div>
    <h2>{title}<span>.</span></h2></div>{children}</div>;
}

function ReportCards({feed,select,scope}){
  const [all,setAll]=useState(false);
  const filter=all?null:scope;
  const [start,setStart]=useState(0);
  const list=(feed.data||[]).filter(report=>matchesPlace(report,filter));
  const index=Math.min(start,Math.max(list.length-1,0));
  return <section className="block-section" id="reports" data-section="Reports">
    <Head tag="WHO · Disease Outbreak News" title="Latest reports">
      <div className="pager">
        <button aria-label="Previous WHO report" disabled={index===0} onClick={()=>setStart(index-1)}><ChevronLeft/></button>
        <span>{list.length?index+1:0} / {list.length}</span>
        <button aria-label="Next WHO report" disabled={index>=list.length-1} onClick={()=>setStart(index+1)}><ChevronRight/></button>
      </div>
    </Head>
    {filter && <div className="filter-note">Showing WHO publications for {filter.name} <button onClick={()=>{setAll(true);setStart(0);}}>Show all reports ×</button></div>}
    {all && scope && <div className="filter-note"><button onClick={()=>{setAll(false);setStart(0);}}>Return to {scope.name} reports</button></div>}
    {list.length>0?<Reveal key={index} className="story-grid" aria-live="polite">
      {list.slice(index,index+3).map((r,i)=><div key={r.id}>
        <article className="surface news" data-tilt>
          <div className="eyebrow">WHO · {date(r.date)}</div>
          <h3>{r.title}</h3>
          {i===0 && r.summary && <p className="excerpt">{r.summary.length>220?r.summary.slice(0,220).replace(/\s+\S*$/,'')+'…':r.summary}</p>}
          {r.summary&&<details><summary>Report summary</summary><div data-native-scroll>{r.summary}{r.modified && <p>Updated {date(r.modified,true)}</p>}</div></details>}
          <div className="places">{r.places.map(p=><button key={p.name} onClick={()=>select(p)}><Search size={13}/>{p.name}</button>)}</div>
          <a href={reportUrl(r.url)||whoUrl} target="_blank" rel="noreferrer">{reportUrl(r.url)?'Original report':'WHO publications'} <ArrowUpRight/></a>
        </article>
      </div>)}
    </Reveal>:<p>{feed.loading?'Connecting to the WHO publication feed…':feed.error?'The WHO feed is unavailable.':filter?'No matching country publication in the latest WHO sample. This does not indicate the absence of illness.':'No WHO publications available.'}</p>}
    <div className="between"><Refresh feed={feed} name="WHO reports"/><a href="#/alerts">All reports and alerts <ArrowRight/></a></div>
  </section>;
}

function History({list,scope}){
  const [selected,setSelected]=useState('');
  const buckets=useMemo(()=>{
    const result=new Map();
    for(const r of list){
      const month=r.date?.slice(0,7);
      if(!month||!/^\d{4}-\d{2}$/.test(month))continue;
      result.set(month,(result.get(month)||0)+1);
    }
    return [...result].sort(([a],[b])=>a.localeCompare(b));
  },[list]);
  const max=Math.max(1,...buckets.map(([,v])=>v));
  const active=buckets.find(([key])=>key===selected)||buckets.at(-1);
  const label=key=>new Date(key+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
  return <div className="surface chart">
    <div className="eyebrow">WHO · {scope?.name||'Global'} publications</div>
    <h3>Reports by month</h3>
    {active?<><p aria-live="polite">{label(active[0])} · {active[1]} {active[1]===1?'report':'reports'}</p>
    <div className="histogram" data-native-scroll>
      {buckets.map(([key,count])=><button key={key} onClick={()=>setSelected(key)} aria-pressed={active[0]===key}
        aria-label={label(key)+', '+count+' reports'}><i style={{height:count/max*100+'%'}}/><small>{label(key)}</small></button>)}
    </div>
    <small>Publication dates of the {list.length} reports in this feed. Months may be partial. This chart measures reporting activity, not cases.</small></>:<p>No dated reports in this selection.</p>}
  </div>;
}

function Trend({feed}){
  const [choice,setChoice]=useState('Malaria');
  const {rows=[],year,week,complete}=feed.data||{};
  const row=rows.find(r=>r.disease===choice)||rows[0];
  const values=row?[row.cumulative_ytd,row.previous_year_cumulative_ytd]:[];
  const max=Math.max(1,...values.map(m=>m?.value??0));
  return <div className="surface chart">
    <div className="eyebrow">CDC NNDSS · U.S. residents</div>
    <h3>Year-to-date comparison</h3>
    {row?<><select aria-label="CDC disease category" value={row.disease} onChange={e=>setChoice(e.target.value)}>
      {rows.map(item=><option key={item.disease}>{item.disease}</option>)}
    </select>
    <p>Provisional cases through week {week}{!complete && ' · Partial feed'}</p>
    {values.map((item,i)=><div className="measure" key={i}>
      <span>{year-i}</span><div>{typeof item?.value==='number'&&<i style={{transform:'scaleX('+item.value/max+')'}}/>}</div>
      <strong>{typeof item?.value==='number'?<Counter value={item.value}/>:item?.flag_meaning||'Unavailable'}</strong>
    </div>)}</>:<p>{feed.loading?'Fetching the latest reporting period…':'No U.S. resident comparisons available.'}</p>}
    <Refresh feed={feed} name="CDC records"/>
    {feed.data?.fetched && <small>CDC data retrieved {date(feed.data.fetched,true)}</small>}
    <a href="#/surveillance">Open CDC surveillance <ArrowUpRight/></a>
  </div>;
}

function Regions({reports,select}){
  const [query,setQuery]=useState('');
  const [region,setRegion]=useState('');
  const matches=reports.filter(r=>!region||matchesPlace(r,continents.find(c=>c.name===region)));
  return <section className="block-section" id="regions" data-section="Regions">
    <Head tag="Geographic index" title="Regional intelligence"><a href="#/map">Dashboard map · Demo data <ArrowRight/></a></Head>
    <div className="region-layout">
      <div>
        <div className="searchbar"><Search/><input aria-label="Filter places" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a city or country"/></div>
        <select aria-label="Continent filter" value={region} onChange={e=>setRegion(e.target.value)}>
          <option value="">All continents</option>
          {continents.map(c=><option key={c.name}>{c.name}</option>)}
        </select>
        <Suspense fallback={<div className="reference-plate"/>}><ReferenceMap region={region}/></Suspense>
        <p>{region||'Global'} · {reports.length?matches.length+' matching WHO publications in the current sample.':'Report count unavailable.'}</p>
        <small>Search results include geographic locations without a matching report. Select one to inspect its coverage on Earth.</small>
      </div>
      <PlaceResults query={query} region={region} onPick={select} limit={9}/>
    </div>
  </section>;
}

export default function Intelligence({who,cdc,tour}){
  const reports=who.data||[];
  const {route}=tour;
  const {scope}=route;
  const matching=route.reports(reports);
  const mapped=latestByLocation(reports);
  return <div className="intelligence">
    <section className="block-section intro-section" id="intelligence" data-section="Intelligence">
      <Head title={scope?scope.name:'Global intelligence'} tag={scope?scope.kind+' · Intelligence':'Source coverage'}><a className="glass" href="#/overview">Open dashboard <ArrowUpRight/></a></Head>
      {scope && <div className="coverage">
        <p>{!who.data?'Country coverage is unavailable while the feed is offline or loading.':matching.length?
          'WHO titles naming '+(scope.kind==='Continent'?'countries in ':'')+scope.name+' appear below.':
          'No matching country title in the latest WHO sample.'}
          {route.city && ' City-level health data is unavailable.'}</p>
        <button onClick={()=>tour.go(route.last)}>Return to globe <ArrowUpRight size={17}/></button>
      </div>}
      <Reveal key={scope?.name||'global'} className="story-grid">
        {[
          [scope?'Matching WHO publications':'WHO publications',who.data?matching.length:null,scope?scope.name:'Latest available sample'],
          scope?['Global WHO sample',who.data?.length,'All available titles']:['Mapped countries and territories',who.data?mapped.length:null,'Named in publication titles'],
          ['CDC reporting week',cdc.data?.week,cdc.data?'U.S. records · '+cdc.data.year:'Provisional U.S. records']
        ].map(([label,n,note])=><div key={label}><article className="surface stat" data-tilt>
          <h3>{label}</h3><strong>{n!=null?<Counter value={n}/>:'—'}</strong><small>{note}</small>
        </article></div>)}
      </Reveal>
      <div className="between"><span>WHO · <FeedState feed={who}/></span><span>CDC · <FeedState feed={cdc}/></span></div>
    </section>
    <ReportCards key={scope?.name||'all'} feed={who} select={tour.select} scope={scope}/>
    <section id="trends" className="block-section" data-section="Trends">
      <Head title="Health trends" tag="Historical context"><a href="#/analytics">Explore analytics · Demo data <ArrowRight/></a></Head>
      <Reveal className="chart-grid"><History list={matching} scope={scope}/><Trend feed={cdc}/></Reveal>
    </section>
    <Regions reports={reports} select={tour.select}/>
    <section id="sources" className="block-section" data-section="Sources">
      <Head title="Data sources" tag="Coverage and limitations"/>
      {[
        [whoUrl,'World Health Organization','Outbreak publications. Locations come from recognized country names in titles. The feed does not establish city-level risk.'],
        [cdcUrl,'CDC NNDSS','Provisional U.S. surveillance records. Missing or flagged values are distinct from zero. Reporting areas can overlap.'],
        ['https://www.naturalearthdata.com/','Natural Earth','Generalized country outlines, city coordinates and selected waterways, urban areas and administrative lines around the world. Boundaries are for orientation only.'],
        ['https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/','NASA Earth Observatory','Blue Marble and Black Marble historical composites. Sunlight and cloud movement are illustrative.']
      ].map(([url,name,note])=><a className="source-line" key={name} href={url} target="_blank" rel="noreferrer"><strong>{name}</strong><span>{note}</span><ArrowUpRight/></a>)}
      <div className="about">
        <h2>About HealthScope<span>.</span></h2>
        <p>HealthScope brings geographic exploration and public health reporting together. Find a place on the globe and read the original reports that name it. The explorer checks its feeds every five minutes while visible. Cached results keep their last successful check time. Demo data stays separate in the dashboard.</p>
      </div>
      <DataNoticeBar/>
    </section>
    <footer className="end">
      <div className="between"><span><HealthMark className="h-6 w-6"/> HealthScope · Built by Aditya Kumar</span><button onClick={()=>tour.go(0)}>Back to Earth <ArrowUp size={16}/></button></div>
      <Reveal><div className="wordmark">Health<span>Scope</span></div></Reveal>
    </footer>
  </div>;
}
