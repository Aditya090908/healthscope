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
  const [region,iso,full]=regions[name];
  return {name,coords,region,kind:'Country',iso,full};
});
export const countryByName = Object.fromEntries(countries.map(p=>[p.name,p]));
export const cities = towns.map(([name,country,state,lon,lat,ascii])=>({
  name,country,state,ascii,kind:'City',region:countryByName[country].region,coords:[lon,lat]
}));
export const patna = cities.find(c=>c.name==='Patna' && c.country==='India');
export const asia = continents.find(p=>p.name==='Asia');
export const india = countryByName.India;
export const stages = [null,null,null,asia,india,patna];
export const globeLabel = p => p ? [p.name,p.state,p.country].filter(Boolean).join(', ') : 'Global';
const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const index = [...continents,...countries,...cities].map(p=>[p,normalize([p.name,p.iso,p.full,p.ascii,p.state,p.country,p.region].join(' '))]);
export function searchPlaces(input,region='',limit=9) {
  const q=normalize(input.trim());
  const matches=index.filter(([p,key])=>(!region||region===p.region) && key.includes(q));
  if (q) matches.sort(([a],[b])=>rank(a)-rank(b));
  function rank(p) {
    const n=normalize(p.name);
    return n===q || p.iso?.toLowerCase()===q ? 0 : n.startsWith(q) ? 1 : 2;
  }
  return matches.slice(0,limit).map(([p])=>p);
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
