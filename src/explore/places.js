import locations from './locations.json';
import regions from './regions.json';
import towns from './towns.json';

// Longitude, latitude. Continental centres are camera targets, never report sites.
const views = {
  Asia:[92,32], Africa:[19,3], Europe:[17,52],
  'North America':[-99,39], 'South America':[-60,-16],
  Oceania:[146,-22], Antarctica:[0,-82],
};
export const continents = Object.entries(views).map(([name,coords])=>({name,coords,kind:'Continent',region:name}));
export const countries = Object.entries(locations).map(([name,coords])=>{
  const [region,iso,full,radius,short,original,admin]=regions[name];
  return {name,coords,region,kind:'Country',iso,full,radius,short,original,admin};
});
export const countryByName = Object.fromEntries(countries.map(p=>[p.name,p]));
export const cities = towns.map(([name,country,state,lon,lat,ascii])=>({
  name,country,state,ascii,kind:'City',region:countryByName[country].region,coords:[lon,lat]
}));
const grouped=new Map(countries.map(c=>[c,[]]));
for(const city of cities)grouped.get(countryByName[city.country]).push(city);
export const citiesOf=country=>grouped.get(country)||[];
export const globeLabel=p=>p?[...new Set([p.name,p.state,p.country].filter(Boolean))].join(', '):'Global';
const normalize=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.,’']/g,'').trim();
const aliases={GBR:'UK',USA:'US',TUR:'Turkey',CIV:'Ivory Coast',CPV:'Cape Verde',CZE:'Czech Republic'};
const index=[...continents,...countries,...cities].map(p=>{
  const names=[p.name,p.iso,p.short,p.full,p.original,p.admin,p.ascii,aliases[p.iso]].filter(Boolean).map(normalize);
  return {place:p,names,key:normalize([...names,p.state,p.country,p.region].join(' '))};
});
export function searchPlaces(input,region='',limit=9,country=null) {
  const q=normalize(input);
  const lists=[[],[],[],[]];
  for(const {place:p,names,key} of index){
    if(country && p.country!==country.name)continue;
    if(region && region!==p.region)continue;
    const rank=!q?0:names.includes(q)?0:names.some(n=>n.startsWith(q))?1:names.some(n=>n.includes(q))?2:key.includes(q)?3:-1;
    if(rank!==-1)lists[rank].push(p);
    if(lists[0].length===limit)break;
  }
  return lists.flat().slice(0,limit);
}
export function matchesPlace(report,p) {
  if (!p) return true;
  return report.places.some(place=>p.kind==='Continent'?place.region===p.name:place.name===(p.country||p.name));
}
export function latestByLocation(reports) {
  const unique=new Map();
  for(const report of reports) for(const p of report.places) if(!unique.has(p.name)) unique.set(p.name,report);
  return [...unique].map(([name,report])=>({place:countryByName[name],report}));
}
export function date(value,time=false) {
  if (!value || Number.isNaN(+new Date(value))) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC',
    ...(time?{hour:'2-digit',minute:'2-digit',timeZoneName:'short'}:{})}).format(new Date(value));
}
