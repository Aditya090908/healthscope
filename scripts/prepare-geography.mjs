// Offline compiler. Input names and Natural Earth layers are listed in README.md.
import fs from 'node:fs';
import path from 'node:path';
import {geoDistance,geoArea,geoContains,geoCentroid,geoBounds} from 'd3-geo';
const read = name => JSON.parse(fs.readFileSync(path.join(process.argv[2],name+'.geojson'))).features;
const save = (name,data) => fs.writeFileSync(name+'.json',JSON.stringify(data)+'\n');
const write = (name,data) => save('src/explore/'+name,data);
const point=([x,y])=>[+x.toFixed(5),+y.toFixed(5)];
const labels={USA:'United States',COD:'DR Congo',TUR:'Türkiye',SWZ:'Eswatini',FLK:'Falkland Islands'};
const islands={SGS:'South America',IOT:'Asia',SHN:'Africa',SYC:'Africa',MUS:'Africa',MDV:'Asia',ATF:'Antarctica',HMD:'Antarctica'};
const regions={},locations={},outlines={},byCode=new Map(),byISO=new Map();

// Douglas-Peucker in degrees. Keep rings intact at small scales, even for microstates.
function simplify(line,tolerance) {
  if(line.length<4)return line.map(point);
  const result=[];
  function visit(i,j) {
    const [x,y]=line[i],dx=line[j][0]-x,dy=line[j][1]-y;
    const length=dx*dx+dy*dy||1;
    let max=tolerance*tolerance, split;
    for(let k=i+1;k<j;k++){
      const a=line[k][0]-x,b=line[k][1]-y;
      const t=Math.min(1,Math.max(0,(dx*a+dy*b)/length));
      const d=(a-t*dx)**2+(b-t*dy)**2;
      if(d>max){max=d;split=k;}
    }
    if(split){visit(i,split);visit(split,j);}
    else result.push(point(line[i]));
  }
  visit(0,line.length-1);
  result.push(point(line.at(-1)));
  return result;
}
for(const {properties:p,geometry:g} of read('countries50')){
  const code=p.ADM0_A3;
  const name=labels[code]||(p.NAME.includes('.')?p.NAME_LONG:p.NAME);
  let coords=point([p.LABEL_X,p.LABEL_Y]);
  const region=islands[code]||p.CONTINENT;
  const polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates;
  const largest=Math.max(...polygons.map(coordinates=>geoArea({type:'Polygon',coordinates})));
  // Some labels float in the ocean between islands. Pick a land point within
  // the largest polygon for those cases, including concave territories.
  const land=polygons.map(coordinates=>({type:'Polygon',coordinates})).find(a=>geoArea(a)===largest);
  if(!geoContains(g,coords)){
    const center=geoCentroid(land);
    let best=Infinity;
    const consider=xy=>{
      const d=geoDistance(center,xy);
      if(d<best && geoContains(land,xy)){best=d;coords=xy;}
    };
    consider(point(center));
    if(best===Infinity){
      const [[x,y],[u,v]]=geoBounds(land);
      for(let i=1;i<30;i++)for(let j=1;j<30;j++){
        consider(point([((x+((u-x+360)%360)*i/30+540)%360)-180,y+(v-y)*j/30]));
      }
    }
  }
  const distances=[],main=[];
  const rings=polygons.map(coordinates=>{
    const area=geoArea({type:'Polygon',coordinates});
    if(area>=largest*.05)for(const pt of coordinates[0]){
      const d=geoDistance(coords,pt);
      distances.push(d);
      if(area===largest)main.push(d);
    }
    const compact=coordinates.map(r=>{
      const simple=simplify(r,.065);
      return simple.length<4?r.map(point):simple;
    });
    const polygon={type:'Polygon',coordinates:compact};
    // A reversed tiny island would classify most of the globe as its interior.
    const delta=Math.abs(geoArea(polygon)-area);
    if(delta>area*.22 || geoContains({type:'Polygon',coordinates},coords)!==geoContains(polygon,coords))return coordinates.map(r=>r.map(point));
    return compact;
  });
  distances.sort((a,b)=>a-b);
  main.sort((a,b)=>a-b);
  const extent=main[Math.floor(.98*main.length)];
  const radius=+Math.max(extent,Math.min(extent*1.5,distances[Math.floor(.93*distances.length)])).toFixed(6);
  locations[name]=coords;
  regions[name]=[region,code,p.NAME_LONG,radius,p.ISO_A2,p.NAME,p.ADMIN];
  outlines[code]=rings;
  byCode.set(code,name);
  if(p.ISO_A2.length===2)byISO.set(p.ISO_A2,name);
}
const towns=[];
const ordered=read('cities').sort((a,b)=>b.properties.adm0cap-a.properties.adm0cap||b.properties.pop_max-a.properties.pop_max);
for(const {properties:p,geometry:g} of ordered){
  const name=byCode.get(p.adm0_a3)||byISO.get(p.iso_a2);
  if(!name)continue;
  towns.push([p.name.replace(/\s+/g,' '),name,p.adm1name,...point(g.coordinates),p.nameascii===p.name?'':p.nameascii]);
}
write('locations',locations);write('regions',regions);write('towns',towns);write('outlines',outlines);
process.stdout.write(`${Object.keys(locations).length} places ${towns.length} cities ${Object.keys(outlines).length} boundaries\n`);

// Overlap tile margins so a city on a tile edge still has geographic context.
const tiles=new Map();
for(const layer of ['states','rivers','urban']){
  for(const {geometry:g} of read(layer)){
    if(!g)continue;
    const lines=g.type==='LineString'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates.flat():g.coordinates;
    for(const line of lines){
      const simple=simplify(line,layer==='urban'?.009:.015);
      if(simple.length<(layer==='urban'?4:2))continue;
      const keys=new Set();
      for(const [lon,lat] of simple)for(const dx of [-3,3])for(const dy of [-3,3]){
        keys.add(Math.floor(((lon+dx+540)%360)/45)+'-'+Math.min(5,Math.max(0,Math.floor((lat+dy+90)/30))));
      }
      for(const key of keys){
        if(!tiles.has(key))tiles.set(key,{states:[],urban:[],rivers:[]});
        tiles.get(key)[layer].push(simple.map(([x,y])=>[Math.round(x*1000),Math.round(y*1000)]));
      }
    }
  }
}
fs.mkdirSync('public/atlas',{recursive:true});
for(const [key,data] of tiles)save('public/atlas/'+key,data);
write('tile-index',[...tiles.keys()].sort());
