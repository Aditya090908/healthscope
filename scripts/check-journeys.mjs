import assert from 'node:assert/strict';
import fs from 'node:fs';
import {geoArea,geoContains} from 'd3-geo';
import { createServer } from 'vite';

// Load the app modules with Vite's normal JSON and environment transforms.
const server=await createServer({server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}});
try {
  const load=file=>server.ssrLoadModule('/src/explore/'+file+'.js');
  const {countries,cities,continents,searchPlaces}=await load('places');
  const {destination,advance,wrap}=await load('camera');
  const {itinerary,sceneAt}=await load('journey');
  const shapes=JSON.parse(fs.readFileSync('src/explore/outlines.json','utf8'));
  const w=1440,h=900;
  const pose=(route,time)=>({...destination(w,h,time,route,0),w,h});
  assert.equal(itinerary().last,2);
  const pickingOrder=[...countries].sort((a,b)=>a.radius-b.radius);
  let prev=pose(itinerary(),2);
  for(const country of countries){
    const route=itinerary(country);
    assert.ok(shapes[country.iso]?.length,country.name);
    const shape={type:'MultiPolygon',coordinates:shapes[country.iso]};
    assert.ok(geoArea(shape)<1,country.name+' polygon winding');
    assert.ok(geoContains(shape,country.coords),country.name+' anchor');
    const hit=pickingOrder.find(p=>geoContains({type:'MultiPolygon',coordinates:shapes[p.iso]},country.coords));
    assert.equal(hit.name,country.name);
    assert.ok(continents.includes(route.continent));
    assert.equal(route.stops[4],country);
    assert.ok(searchPlaces(country.name).includes(country),country.name);
    assert.ok(route.options.every(p=>p.country===country.name));
    for(let i=0;i<route.last;i++){
      const start=pose(route,i),end=pose(route,i+1);
      // Continuous scrolling should move the camera on both sides of a stop.
      assert.notDeepEqual(pose(route,i+.04),start,country.name+' stalled after '+i);
      assert.notDeepEqual(pose(route,i+.96),end,country.name+' stalled before '+(i+1));
    }
    // Cross the opposite meridian while reversing out of a selected country.
    const offset=wrap(country.coords[0]-86+180);
    const left=destination(w,h,1.5,route,offset-.01);
    const right=destination(w,h,1.5,route,offset+.01);
    assert.ok(Math.abs(wrap(right.lon-left.lon))<.02,country.name+' changed arc');
    for(let t=2;t<=route.last;t+=.25){
      const c=pose(route,t);
      assert.ok(Number.isFinite(c.lon+c.lat+c.r)&&c.r>0,country.name);
      if(Number.isInteger(t)){
        const stop=route.stops[t]||country;
        assert.ok(Math.abs(wrap(c.lon-stop.coords[0]))<1e-6&&Math.abs(c.lat-stop.coords[1])<1e-6,country.name);
        assert.equal(sceneAt(t,route),t);
      }
    }
    const end=pose(route,route.last);
    for(let i=0;i<180;i++)prev=advance(prev,end,16,false);
    assert.ok(Math.abs(wrap(prev.lon-end.lon))<.01 && Math.abs(prev.lat-end.lat)<.01,country.name);
  }
  for(const city of cities){
    const route=itinerary(city);
    assert.equal(route.last,5);
    assert.equal(route.country.name,city.country);
    assert.ok(route.options.includes(city));
    const at=pose(route,5);
    assert.deepEqual([at.lon,at.lat],city.coords);
    assert.ok(at.r>pose(route,4).r);
  }
  process.stdout.write(`Verified journeys for ${countries.length} countries and territories and ${cities.length} city entries.\n`);
} finally {
  await server.close();
}
