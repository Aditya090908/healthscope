import { useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Globe2, MapPin, Search, X } from 'lucide-react';
import { continents, india, patna, searchPlaces, globeLabel, matchesPlace, date, latestByLocation, countryByName } from './places.js';
import { reportUrl } from '../services/whoApi.js';

export function FeedState({feed}) {
  if(feed.error) return <span>{feed.time?'Cached · '+date(feed.time,true):'Feed unavailable'} <button onClick={feed.refresh}>Retry</button></span>;
  if(feed.loading)return <span>Checking source…</span>;
  return <span>Checked {date(feed.time,true)}</span>;
}

export function PlaceResults({query,region='',onPick,limit=8}) {
  const list=!query&&!region?[india,patna,...continents]:searchPlaces(query,region,limit);
  return <div className="place-list">
    {!list.length && <p>No match in the geographic index.</p>}
    {list.map(place=><button key={place.kind+place.name+place.coords} onClick={()=>onPick(place)}>
      {place.kind==='Continent'?<Globe2/>:<MapPin/>}
      <span>{globeLabel(place)}</span><small>{place.kind}</small><ArrowRight/>
    </button>)}
  </div>;
}

export function SearchDialog({onPick}) {
  const modal=useRef(null);
  const [query,setQuery]=useState('');
  function pick(p){modal.current.close();onPick(p);}
  return <>
    <button className="find" aria-label="Search locations" onClick={()=>{setQuery('');modal.current.showModal();modal.current.querySelector('input').focus();}}>
      <Search size={18}/><span>Search</span>
    </button>
    <dialog ref={modal} aria-label="Search the globe" className="finder" onClick={e=>{if(e.target===modal.current)modal.current.close();}}>
      <div className="finder-body">
        <div className="searchbar"><Search/><input aria-label="Country, city or continent" placeholder="Country, city or continent" value={query}
          onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
            if(e.key==='Enter' && !e.nativeEvent.isComposing){
              e.preventDefault();
              modal.current.querySelector('.place-list button')?.click();
            }
          }}/>
          <button aria-label="Close search" onClick={()=>modal.current.close()}><X/></button>
        </div>
        <PlaceResults query={query} onPick={pick}/>
      </div>
    </dialog>
  </>;
}

export function LocationPanel({place,who,go,select,showReports,openSearch}) {
  const list=who.data||[];
  const articles=list.filter(item=>matchesPlace(item,place));
  const item=articles[0];
  const city=place?.kind==='City', area=place?.kind==='Continent';
  const country=city?countryByName[place.country]:place;
  const source=item&&reportUrl(item.url);
  const number=place?articles.length:latestByLocation(list).length;
  return <article className="info-panel surface" data-native-scroll aria-live="polite">
    <div className="eyebrow"><span className="signal" />{!place?'Global overview':area?'Continental view':city?'City location':'Health intelligence'}</div>
    <h2>{place?.name||'Global signals'}<span>.</span></h2>
    {place && <div className="subline">{city?[place.state,place.country].filter(Boolean).join(', '):area?'Regional coverage':place.region}
      {!area && <span> · {Math.abs(place.coords[1]).toFixed(3)}°{place.coords[1]>=0?'N':'S'} {Math.abs(place.coords[0]).toFixed(3)}°{place.coords[0]>=0?'E':'W'}</span>}</div>}
    {city && <p>Location only. City-level health data is unavailable. This pin does not indicate an outbreak.</p>}
    {!city && list.length>0 && <p className="brief-metric"><strong>{number}</strong>
      {!place?'mapped locations in the latest '+list.length+' WHO reports':number===1?'matching WHO publication':'matching WHO publications'}</p>}
    {item ? <div className="local-report">
      <small>{city?country.name+' · Country report':place?'Latest match':'Latest publication'} · {date(item.date)}</small>
      {source?<a href={source} target="_blank" rel="noreferrer">{item.title} <ArrowUpRight size={16}/></a>:item.title}
    </div>:!who.loading && <p>{who.error?'No reports could be retrieved.':'No matching publication in this WHO sample. Country-level case counts are unavailable.'}</p>}
    <div className="byline">WHO · <FeedState feed={who}/></div>
    <div className="panel-actions">
      {!place?<button onClick={openSearch}>Choose region <Search/></button>:
        city?<button onClick={()=>select(country)}>See country <ArrowRight/></button>:
        place===india?<button onClick={()=>go(5)}>Explore Patna <ArrowRight/></button>:
        place===continents[0]?<button onClick={()=>go(4)}>Explore India <ArrowRight/></button>:
        <button onClick={openSearch}>Choose place <Search/></button>}
      <button onClick={()=>showReports(item?country:null)}>{item&&country?'View matches':'All reports'} <ArrowRight/></button>
      {country?.iso==='USA'&&<a href="#/surveillance">CDC surveillance ↗</a>}
    </div>
  </article>;
}
