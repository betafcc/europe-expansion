import {readFileSync, mkdirSync, existsSync, writeFileSync} from "node:fs"
import {execFileSync} from "node:child_process"
import {geoAzimuthalEqualArea,geoPath,geoGraticule,geoArea} from "d3-geo"
import {topology} from "topojson-server"
import {feature, mesh, merge} from "topojson-client"
import {simplify,presimplify} from "topojson-simplify"
import clip from "polygon-clipping"
import sharp from "sharp"

const base = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_"
const cache = ".cache/"
mkdirSync(cache,{recursive:true})
function get(file,url) {
  if(!existsSync(cache+file)){
    console.log("Fetching", file)
    execFileSync("curl",["-fsSL","--retry","3",url,"-o",cache+file+".tmp"])
    execFileSync("mv",[cache+file+".tmp",cache+file])
  }
  return cache+file
}
function features(file,dataset) {
  return JSON.parse(readFileSync(get(file+".json",base+dataset+".geojson"))).features
}
const proj = geoAzimuthalEqualArea().rotate([-14,-52]).scale(1000).translate([0,0])
  .precision(.15).clipAngle(99).clipExtent([[-1300,-790],[1200,820]])
const draw = geoPath(proj).digits(1)
export function position(lon,lat) {return proj([lon,lat]).map(n=>Math.round(n*10)/10)}

// Use the boundary shared by the western and eastern Länder to split the
// smaller-scale country outline without leaving seams against its neighbors.
function splitGermany(country) {
  const states=features("admin","10m_admin_1_states_provinces").filter(f=>f.properties.adm0_a3==="DEU")
  const t=topology({states:{type:"FeatureCollection",features:states}})
  const east=f=>["Sachsen","Thüringen","Brandenburg","Mecklenburg-Vorpommern","Sachsen-Anhalt","Berlin"].includes(f.properties.name)
  const arcs=mesh(t,t.objects.states,(a,b)=>east(a)!==east(b)).coordinates
  const divide=arcs.shift()
  for (const arc of arcs) {
    if(String(arc.at(-1))===String(divide.at(-1))) arc.reverse()
    if(String(arc[0])!==String(divide.at(-1))) throw Error("Unexpected state boundaries")
    divide.push(...arc.slice(1))
  }
  const mask=[[[10.9,55.7],...divide,[12.2,50],[17,50],[17,55.7],[10.9,55.7]]]
  function normalize(polygons) {
    return {type:"MultiPolygon",coordinates:polygons.map(p=>p.map(r=>r.reverse()))}
  }
  return [normalize(clip.difference(country.coordinates,mask)),normalize(clip.intersection(country.coordinates,mask))]
}
const polys = geo=>geo.type==="Polygon"?[geo.coordinates]:geo.coordinates
// NATO's two North American members share a separate projection so the
// European map keeps its scale and position when switching views.
function northAmerica(countries){
  const shapes={}
  for(const f of countries){
    const code=f.properties.ADM0_A3
    if(code==="USA"||code==="CAN"){
      const islands=polys(f.geometry).filter(p=>geoArea({type:"Polygon",coordinates:p})>0.00006)
      shapes[code]={type:"MultiPolygon",coordinates:islands}
    }
  }
  const t=simplify(presimplify(topology(shapes)),.08)
  const features=Object.entries(t.objects).map(([id,obj])=>({...feature(t,obj),id}))
  const projection=geoAzimuthalEqualArea().rotate([100,-53])
    .fitExtent([[2,2],[122,88]],{type:"FeatureCollection",features})
  const path=geoPath(projection).digits(1)
  return features.map(f=>`<path class="land" data-code="${f.id}" d="${path(f)}"/>`).join("")
}
function geometry(){
  const countries=features("countries","50m_admin_0_countries")
  const units=features("subunits","50m_admin_0_map_subunits")
  const shapes={}, names={}
  for(const {properties:p,geometry:g} of countries){
    const code=p.ADM0_A3
    if(!["Asia","Africa","Europe"].includes(p.CONTINENT) && code!=="GRL")continue
    if(["RUS","UKR","CYN","ALD"].includes(code))continue
    shapes[code]=g
    names[code]=p.NAME_EN
  }
  for(const code of ["RUS","UKR"]){
    const parts=units.filter(f=>["RUS","UKR"].includes(f.properties.ADM0_A3) &&
      (f.properties.SU_A3==="RUC"||f.properties.ADM0_A3==="UKR")===(code==="UKR"))
    const top=topology({parts:{type:"FeatureCollection",features:parts}})
    shapes[code]=merge(top,top.objects.parts.geometries)
    names[code]=code==="UKR"?"Ukraine":"Russia"
  }
  for(const [code,part] of [["CYP","CYN"],["FIN","ALD"]]){
    const pieces=[shapes[code],countries.find(f=>f.properties.ADM0_A3===part).geometry]
    const t=topology({pieces:{type:"GeometryCollection",geometries:pieces}})
    shapes[code]=merge(t,t.objects.pieces.geometries)
  }
  ;[shapes.DEU,shapes.DDR]=splitGermany(shapes.DEU)
  names.DDR="East Germany"
  Object.assign(names,{CZE:"Czechia",TUR:"Türkiye",GBR:"United Kingdom",MDA:"Moldova",MKD:"North Macedonia",BIH:"Bosnia and Herzegovina"})
  // Simplify shared arcs once, so adjacent polygons keep identical borders.
  for(const key in shapes){
    let parts=polys(shapes[key]).filter(p=>p[0].some(([x,y])=>y>4&&x>-115&&x<155))
    if(!parts.length)delete shapes[key]
    else shapes[key]={type:"MultiPolygon",coordinates:parts}
  }
  const t=simplify(presimplify(topology(shapes)),.00045)
  const paths={},ids={}
  for(const [code,o] of Object.entries(t.objects)){
    const d=draw(feature(t,o))
    if(!d)continue
    paths[code]=d
    ids[code]=names[code]
  }
  paths.unified=draw(merge(t,[t.objects.DEU,t.objects.DDR]))
  const lakes=features("lakes","50m_lakes").filter(f=>geoArea(f)*40589641>380)
  const lakePath=draw({type:"FeatureCollection",features:lakes})
  const grid=draw(geoGraticule().step([10,5]).precision(1)())
  return {paths,ids,lakePath,grid,inset:northAmerica(countries)}
}

// Inverse-project Natural Earth's georeferenced relief grid into the same
// Lambert azimuthal equal-area coordinates as the vector land polygons.
async function relief(){
  const file=cache+"SR_50M.tif"
  if(!existsSync(file))execFileSync("unzip",["-o",get("relief.zip","https://naturalearth.s3.amazonaws.com/50m_raster/SR_50M.zip"),"SR_50M.tif","-d",cache])
  const pixels=await sharp(file).greyscale().raw().toBuffer()
  const width=3600,height=2080
  const data=Buffer.alloc(width*height)
  for(let i=0;i<height;i++) for(let j=0;j<width;j++) {
    const [lon,lat]=proj.invert([(j+.5)/2-990,(i+.5)/2-500])
    const x=(lon+180)*30-.5,y=(90-lat)*30-.5,k=Math.floor(y)*10800+Math.floor(x)
    const fx=x%1,fy=y%1
    const v=(pixels[k]*(1-fx)+pixels[k+1]*fx)*(1-fy)+(pixels[k+10800]*(1-fx)+pixels[k+10801]*fx)*fy
    data[i*width+j]=Math.min(255,Math.max(0,255+(v-206)*1.8))
  }
  return sharp(data,{raw:{width,height,channels:1}}).webp({quality:79}).toBuffer()
}
export async function makeMap(){
  const reliefFile=cache+"projected.webp"
  if(!existsSync(reliefFile))writeFileSync(reliefFile,await relief())
  const {paths,ids,lakePath,grid,inset}=geometry()
  const defs=Object.entries(paths).map(([code,d])=>`<path id="shape-${code}" d="${d}"/>`).join("")
  const country=code=>`<use class="land" data-code="${code}" href="#shape-${code}"/>`
  return {
    defs,inset,ids:{...ids,CAN:"Canada",USA:"United States"},
    grid:`<path d="${grid}" class="grid"/>`,
    countries:Object.keys(ids).map(country).join(""),
    lakes:`<path class="lake" d="${lakePath}"/>`,
    relief:`<image class="relief" x="-990" y="-500" width="1800" height="1040" href="data:image/webp;base64,${readFileSync(reliefFile).toString('base64')}"/>`
  }
}
