import { memo } from 'react';
import { geoEqualEarth, geoGraticule, geoPath } from 'd3-geo';
import { countries } from './places.js';
import outlines from './outlines.json';

// A printed locator for the index. No health values are encoded here.
const sphere={type:'Sphere'};
const projection=geoEqualEarth().fitExtent([[4,4],[556,274]],sphere);
const path=geoPath(projection).digits(1);
const grid=path(geoGraticule().step([30,30])());
const coast=new Map();
for(const place of countries){
  const shape={type:'MultiPolygon',coordinates:outlines[place.iso]};
  coast.set(place.region,(coast.get(place.region)||'')+path(shape));
}
export default memo(function ReferenceMap({region}){
  return <figure className="reference-plate">
    <svg viewBox="0 0 560 278" role="img" aria-label={region?region+' in the world':'Continents of the world'}>
      <path d={path(sphere)} fill="#e4ebe4" stroke="#7d9c90"/>
      {[...coast].map(([name,d])=><path key={name} d={d} stroke="#f1f0e6" strokeWidth=".45"
        fill={region===name?'#b45b40':region?'#96afa1':'#386656'}/>)}
      <path d={grid} fill="none" stroke="#385044" strokeWidth=".55" opacity=".45"/>
    </svg>
    <figcaption>Equal Earth projection <span>{region||'World'} · Natural Earth</span></figcaption>
  </figure>;
});
