import {feature,merge,mesh} from "topojson-client"
import {topology} from "topojson-server"
import clip from "polygon-clipping"

// Use the same present-day boundaries for every snapshot. Each step in the
// breakup of Yugoslavia reuses the territory of the next, smaller state.
const serbia=["SRB","KOS"]
const federation=[...serbia,"MNE"]
const yugoslavia1991=[...federation,"BIH"]
export const historicalParts={
  SUN:["RUS","UKR","BLR","MDA","EST","LVA","LTU","GEO","ARM","AZE","KAZ","TKM","UZB","TJK","KGZ"],
  YUG:[...yugoslavia1991,"SVN","HRV","MKD"],
  YU91:yugoslavia1991,
  SCG:federation,
  SRK:serbia,
  CSK:["CZE","SVK"]
}

// Dissolve shared arcs after simplification so the external borders match
// the neighboring countries exactly, including when switching years.
export function historicalPaths(t,draw){
  return Object.fromEntries(Object.entries(historicalParts).map(([id,codes])=>{
    const parts=codes.map(code=>{
      if(!t.objects[code])throw Error(`Missing ${code} geometry for ${id}`)
      return t.objects[code]
    })
    return [id,draw(merge(t,parts))]
  }))
}

function splitPaths(country,mask,draw){
  // polygon-clipping and d3-geo use opposite winding conventions.
  const path=coordinates=>draw({type:"MultiPolygon",coordinates:coordinates.map(p=>p.map(r=>r.reverse()))})
  return [path(clip.intersection(country,mask)),path(clip.difference(country,mask))]
}

// Only borrow the inland boundary from the finer state data. Snap its ends
// to the existing national outline so France and Luxembourg still fit.
export function saarPaths(t,draw,states){
  const german=states.filter(f=>f.properties.adm0_a3==="DEU")
  const top=topology({states:{type:"FeatureCollection",features:german}})
  const saar=f=>f.properties.name==="Saarland"
  const arcs=mesh(top,top.objects.states,(a,b)=>saar(a)!==saar(b)).coordinates
  if(arcs.length!==1)throw Error("Unexpected Saarland boundary")
  const [divide]=arcs
  if(divide[0][0]<divide.at(-1)[0])divide.reverse()
  const west=feature(t,t.objects.DEU).geometry.coordinates
  const outline=west.flat(2)
  for(const i of [0,divide.length-1]){
    const [x,y]=divide[i]
    const distance=([lon,lat])=>(lon-x)**2+(lat-y)**2
    divide[i]=outline.reduce((a,b)=>distance(a)<distance(b)?a:b)
  }
  // Close the mask through Luxembourg and France, outside German territory.
  const mask=[[[7.4,48.9],...divide,[6.1,49.5],[6.1,48.9],[7.4,48.9]]]
  const [SAAR,WestNoSaar]=splitPaths(west,mask,draw)
  return {SAAR,WestNoSaar}
}

// Approximate West Berlin for all divided years. Inner-city divide from
// Geoportal Berlin, Verlauf der Berliner Mauer 1989 (a_grenzmauer, DL-DE Zero),
// joined to Natural Earth's 10m Berlin outline and simplified at 0.00015.
// https://daten.berlin.de/datensaetze/verlauf-der-berliner-mauer-1989-wfs-3dcda64c
export function berlinPaths(t,draw){
  const mask=[[
    [13.3071,52.6597],[13.3096,52.6294],[13.3656,52.6267],[13.3759,52.6133],
    [13.3477,52.5901],[13.3972,52.5604],[13.4036,52.5402],[13.3665,52.5359],
    [13.379,52.507],[13.4561,52.498],[13.4786,52.4651],[13.4656,52.4491],
    [13.5205,52.4266],[13.5197,52.4049],[13.4844,52.3987],[13.4581,52.4167],
    [13.424,52.4044],[13.4257,52.3811],[13.3758,52.3866],[13.3458,52.4074],
    [13.3127,52.4005],[13.2943,52.4151],[13.2482,52.4051],[13.2141,52.4171],
    [13.1565,52.3969],[13.1217,52.4011],[13.0937,52.4187],[13.1169,52.4415],
    [13.1166,52.476],[13.1568,52.501],[13.1409,52.5243],[13.1574,52.6003],
    [13.2075,52.5868],[13.2207,52.626],[13.2527,52.6299],[13.2825,52.654],
    [13.3071,52.6597]
  ]]
  const [WBER,EastNoBerlin]=splitPaths(feature(t,t.objects.DDR).geometry.coordinates,mask,draw)
  return {WBER,EastNoBerlin}
}
