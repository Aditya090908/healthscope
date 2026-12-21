import { continents,countryByName,citiesOf,matchesPlace } from './places.js';

// The camera, chapter bar and reports always share one immutable itinerary.
// Stops 0 and 1 are the two opening frames. Stop 2 is the world view.
export function itinerary(place=null) {
  const country=place?.kind==='Country'?place:countryByName[place?.country]||null;
  const continent=continents.find(c=>c.name===place?.region)||null;
  const options=citiesOf(country);
  const city=place?.kind==='City'?place:options[0]||null;
  const stops=[null,null,null,...[continent,country,city].filter(Boolean)];
  const scope=country||continent;
  return {country,continent,city,options,stops,scope,last:stops.length-1,
    reports:list=>list.filter(report=>matchesPlace(report,scope))};
}
export function sceneAt(t,route){
  return Math.min(route.last,t>=1.46 && t<1.5?2:Math.round(t));
}
export function scenePlace(route,step) {
  return step===2?route.scope:route.stops[step];
}
