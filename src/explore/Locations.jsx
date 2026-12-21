import { useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Globe2, MapPin, Search, X } from 'lucide-react';
import { continents, searchPlaces, globeLabel, matchesPlace, date, latestByLocation, countryByName } from './places.js';
import { reportUrl } from '../services/whoApi.js';

export function FeedState({feed}) {
  if(feed.error) return <span>{feed.time?'Cached · '+date(feed.time,true):'Feed unavailable'} <button onClick={feed.refresh}>Retry</button></span>;
  if(feed.loading)return <span>Checking source…</span>;
  return <span>Checked {date(feed.time,true)}</span>;
}

export function PlaceResults({query,region='',onPick,limit=12,country=null}) {
  const list=!query&&!region&&!country?continents:searchPlaces(query,region,limit,country);
  return <div className="place-list">
    {!list.length && <p>No match in the geographic index.</p>}
    {list.map(place=><button key={place.kind+place.name+place.coords} onClick={()=>onPick(place)}>
      {place.kind==='Continent'?<Globe2/>:<MapPin/>}
      <span>{globeLabel(place)}</span><small>{place.kind}</small><ArrowRight/>
    </button>)}
  </div>;
}

export function SearchDialog({onPick,scope,openSearch}) {
  const modal=useRef(null);
  const [query,setQuery]=useState('');
  function pick(p){modal.current.close();onPick(p);}
  return <>
    <button className="find" aria-label="Search locations" onClick={()=>openSearch()}>
      <Search size={18}/><span>Search</span>
    </button>
    <dialog ref={modal} onClose={()=>setQuery('')} aria-label="Search the globe" className="finder" onClick={e=>{if(e.target===modal.current)modal.current.close();}}>
      <div className="finder-body">
        <div className="eyebrow">{scope?(scope.kind==='Continent'?'Places in ':'Cities in ')+scope.name:'Geographic index'}</div>
        <div className="searchbar"><Search/><input aria-label="Country, city or continent" placeholder={scope?.kind==='Country'?'Search cities':'Country, city or continent'} value={query}
          onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
            if(e.key==='Enter' && !e.nativeEvent.isComposing){
              e.preventDefault();
              modal.current.querySelector('.place-list button')?.click();
            }
          }}/>
          <button aria-label="Close search" onClick={()=>modal.current.close()}><X/></button>
        </div>
        <PlaceResults country={scope?.kind==='Country'?scope:null} region={scope?.kind==='Continent'?scope.name:''} query={query} onPick={pick} limit={scope?.kind==='Country'?Infinity:60}/>
      </div>
    </dialog>
  </>;
}

export function LocationPanel({place,who,tour,openSearch}) {
  const {step,go,route,section}=tour;
  const overview=step===2 && route.country;
  const next=step<route.last?route.stops[step+1]:null;
  const list=who.data||[];
  const articles=list.filter(item=>matchesPlace(item,place));
  const item=articles[0];
  const city=place?.kind==='City', area=place?.kind==='Continent';
  const country=city?countryByName[place.country]:place;
  const source=item&&reportUrl(item.url);
  const number=place?articles.length:latestByLocation(list).length;
  return <article className="info-panel surface" data-native-scroll aria-live="polite">
    <div className="eyebrow"><span className="signal" />{!place?'World atlas':overview?'Selected destination':area?'Continent':city?'City location':'Country profile'}</div>
    <h2>{place?.name||'Explore Earth'}{!place?.name.endsWith('.')&&<span>.</span>}</h2>
    {place && <div className="subline">{city?[place.state,place.country].filter(Boolean).join(', '):area?'Regional coverage':place.region}
      {!area && <span> · {Math.abs(place.coords[1]).toFixed(3)}°{place.coords[1]>=0?'N':'S'} {Math.abs(place.coords[0]).toFixed(3)}°{place.coords[0]>=0?'E':'W'}</span>}</div>}
    {!place && <p>Drag to rotate. Pick a country on the globe or search for a place to start your journey.</p>}
    {overview && <p className="route-copy">Scroll through {route.continent.name} to {route.country.name}{route.city?' and '+route.city.name:''}{!route.city?.name.endsWith('.')&&'.'}</p>}
    {city && <p>City-level health data is unavailable. This marker shows a location only.</p>}
    {step===4 && !route.city && <p>No city is indexed for this location.</p>}
    {!city && !overview && number>0 && list.length>0 && <p className="brief-metric"><strong>{number}</strong>
      {!place?'mapped locations in the latest '+list.length+' WHO reports':number===1?'matching WHO publication':'matching WHO publications'}</p>}
    {place && (item ? <div className="local-report">
      <small>{city?country.name+' · Country report':place?'Latest match':'Latest publication'} · {date(item.date)}</small>
      {source?<a href={source} target="_blank" rel="noreferrer">{item.title} <ArrowUpRight size={16}/></a>:item.title}
    </div>:!who.loading && <p>{who.error?'No reports could be retrieved.':'No matching publication in this WHO sample.'}</p>)}
    <div className="byline">WHO · <FeedState feed={who}/></div>
    <div className="panel-actions">
      {!place?<button className="glass" onClick={()=>openSearch()}>Find a place <Search/></button>:
        city?<button onClick={()=>go(4)}>Return to {country.name} <ArrowRight/></button>:
        next?<button onClick={()=>go(step+1)}>Explore {next.name} <ArrowRight/></button>:
        <button onClick={()=>openSearch(area?place:null)}>Choose place <Search/></button>}
      {route.city && !area && <button onClick={()=>openSearch(route.country)}>Choose city <Search/></button>}
      <button onClick={()=>section('reports')}>{place?'View reports':'All reports'} <ArrowRight/></button>
      {country?.iso==='USA'&&<a href="#/surveillance">CDC surveillance ↗</a>}
    </div>
    <small className="pin-key">{step>=4?'Hollow circles · City locations':'Amber dots · WHO country reports'}</small>
  </article>;
}
