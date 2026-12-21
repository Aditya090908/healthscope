// Optional offline rebuild from the Natural Earth GeoJSON distribution.
// Usage: node scripts/prepare-geography.mjs <directory with cities, countries,
// states, urban and rivers .geojson files, as described in README.md>.
import fs from 'node:fs';
import path from 'node:path';
const read = name => JSON.parse(fs.readFileSync(path.join(process.argv[2], name+'.geojson'))).features;
const write = (name,data) => fs.writeFileSync('src/explore/'+name+'.json',JSON.stringify(data)+'\n');
const coords = JSON.parse(fs.readFileSync('src/explore/locations.json'));
const countries = read('countries');
const names = {'United States of America':'United States','Dem. Rep. Congo':'DR Congo',Turkey:'Türkiye','North Macedonia':'Macedonia'};
const regions = {};
const byCode = new Map();
for(const {properties:p} of countries) {
  const name=names[p.NAME]||p.NAME;
  if(!coords[name]) throw Error('Missing '+name);
  regions[name] = [p.CONTINENT,p.ADM0_A3,p.NAME_LONG];
  byCode.set(p.ADM0_A3,name);
}
write('regions',regions);
const towns=[];
for(const {properties:p,geometry:g} of read('cities')){
  const nation=byCode.get(p.adm0_a3);
  if(!nation || (p.scalerank>4 && !p.adm0cap && !(p.adm0_a3==='IND'))) continue;
  towns.push([p.name,nation,p.adm1name,...g.coordinates,p.nameascii===p.name?'':p.nameascii]);
}
write('towns',towns);
console.log('cities',towns.length,towns.find(r=>r[0]==='Patna'));
const round=x=>typeof x==='number'?+x.toFixed(4):x.map(round);
const layers={};
for(const name of ['rivers','states','urban']){
  const features=read(name).filter(f=>f.geometry && f.bbox).filter(({bbox:[w,s,e,n]})=>w<89 && e>81 && s<29 && n>23);
  layers[name]=features.flatMap(({geometry:g})=>{
    const lines=g.type==='LineString'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates.flat():g.coordinates;
    return lines.filter(line=>line.some(([x,y])=>x>81&&x<89&&y>23&&y<29)).map(round);
  });
  console.log(name,layers[name].length);
}
write('bihar',layers);
