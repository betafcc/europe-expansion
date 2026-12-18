import {readFileSync,writeFileSync} from "node:fs"
import {makeMap,position} from "./map.js"
import {regions,through} from "./data.js"

const read=f=>readFileSync(f,"utf8")
const src=f=>read("src/"+f)
const base64=f=>readFileSync("node_modules/"+f).toString("base64")
const svgURI=source=>"data:image/svg+xml;base64,"+Buffer.from(source).toString("base64")
const emblem=svgURI(read("node_modules/flag-icons/flags/4x3/eu.svg")
  .replace("0 0 640 480","85 7.3 470 470").replace("#039","#1748cc").replace("#fc0","#ffdc4c"))
const map=await makeMap()
const totals=JSON.parse(src("totals.json"))
const world=JSON.parse(src("world.json"))
const flags={}
for(const feature of JSON.parse(read(".cache/countries.json")).features){
  const {ADM0_A3:code,ISO_A2_EH:iso}=feature.properties
  if(!map.ids[code] || !["Europe"].includes(feature.properties.CONTINENT)&&!["CYP","TUR","GEO","ARM","AZE","KAZ","CAN","USA"].includes(code))continue
  const flag=code==="KOS"?"xk":iso.toLowerCase()
  if(flag.length===2)flags[code]="data:image/svg+xml;base64,"+base64("flag-icons/flags/4x3/"+flag+".svg")
}
const labels={
  ISL:[-18.7,64.9],IRL:[-8,53.35],GBR:[-2.25,54.1],ESP:[-3.7,40.5],PRT:[-8,39.6],FRA:[2.45,46.6],
  DEU:[10.35,51.25],ITA:[12.3,43.2],BEL:[4.6,50.7],NLD:[5.6,52.35],LUX:[6.1,49.8],CHE:[8.15,46.8],
  AUT:[14.15,47.6],CZE:[15.35,49.9],POL:[19.3,52],DNK:[9.3,56.15],SWE:[15.6,61.25],NOR:[8.35,61.6],
  FIN:[26.05,63.95],EST:[25.6,58.65],LVA:[25.1,56.85],LTU:[23.9,55.25],BLR:[28.1,53.55],
  UKR:[31.85,49],SVK:[19.65,48.72],HUN:[19.3,47.12],ROU:[24.9,45.9],BGR:[25.3,42.7],
  GRC:[22.3,39.4],TUR:[34.55,39],CYP:[33.1,35.04],RUS:[43.5,56.8],GEO:[43.4,42.1],
  SVN:[14.85,46.1],HRV:[16.5,45.62],SRB:[20.95,44.1],BIH:[17.85,44.04],MNE:[19.25,42.76],
  MKD:[21.7,41.55],MDA:[28.55,47.25],ALB:[20,40.85],KOS:[20.91,42.6],ARM:[45.05,40.3],AZE:[47.55,40.4],
  LIE:[9.55,47.14],MLT:[14.4,35.92],DDR:[12.25,52.04],WEST:[8.85,50.6],AND:[1.55,42.55],
  SUN:[36.4,54.7],CSK:[16.65,49.3],YUG:[18.5,44],YU91:[19.3,44],
  SCG:[20.65,43.6],SRK:[20.8,43.85],SAAR:[6.98,49.39],FTT:[13.74,45.61],WBER:[13.29,52.50],
  seaAtlantic:[-18.2,49.5],seaBlack:[34.2,43.4],seaNorth:[2.2,56.45],seaMediterranean:[6.5,37.9],
  seaNorwegian:[-1.6,66],seaCaspian:[51.05,43],seaBaltic:[19.12,57.55]
}
for(const key in labels)labels[key]=position(...labels[key])
const licenses=["@fontsource-variable/inter","lucide-static","flag-icons"].map(pkg=>pkg+"\n"+read("node_modules/"+pkg+"/LICENSE")).join("\n")
const html=src("template.html")
  .replace("[github]",src("github.svg").trim())
  .replace("[about]",src("about.html").replaceAll("<a ","<a target=\"_blank\" rel=\"noopener noreferrer\" "))
  .replace(/\[icon:([a-z0-9-]+)\]/g,(_,name)=>read("node_modules/lucide-static/icons/"+name+".svg")
    .replace(/<!--[\s\S]*?-->/g,"").replace("<svg","<svg aria-hidden=\"true\"").replace(/\s+/g," ").trim())
  .replace(/\[(defs|countries|relief|lakes|grid|inset)\]/g,(_,key)=>map[key])
  .replaceAll("[emblem]",emblem)
  .replace("[font]",base64("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"))
  .replace("[styles]",()=>src("style.css")+"\n"+src("atlas.css"))
  .replace("[data]",()=>JSON.stringify({regions,through,totals,world,flags,labels,urals:position(59.3,59),names:map.ids,historicalParts:map.historicalParts}))
  .replace("[code]",()=>["history","comparisons","timeline","compare","url","app"].map(f=>src(f+".js")).join("\n"))
  .replace("</body>",()=>"<!--\n"+licenses.replaceAll("--","–")+"\n-->\n</body>")
writeFileSync("europe-expansion.html",html)
console.log("Wrote self-contained europe-expansion.html ("+(Buffer.byteLength(html)/1e6).toFixed(2)+" MB)")
