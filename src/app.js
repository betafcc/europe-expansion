"use strict";
const $=id=>document.getElementById(id)
const {regions,names,labels,flags,through,urals}=data
const start=Math.min(...Object.values(regions).flatMap(r=>Object.keys(r.joins)))
const mobile=matchMedia("(max-width:760px),(max-aspect-ratio: 1/1)")
const reduced=matchMedia("(prefers-reduced-motion: reduce)")
let region="EU",year=2004,playing=0,snapshot,focused=null,pinned=false,showBorders=true
const lands=[...document.querySelectorAll(".land")]
const landByCode=new Map(lands.map(el=>[el.dataset.code,el]))
const inset=new Map([...$("northAmerica").querySelectorAll(".land")].map(el=>[el.dataset.code,el]))
const area=$("map"), tip=$("tip")
const dateList=Array.from({length:through-start+1},(_,i)=>start+i)
const percent=y=>(y-start)*100/(through-start)+"%"
const words=s=>s?s.split(" "):[]
const joinYear=r=>Number(Object.keys(r.joins)[0])
const stateOf=code=>comparing?pairState(code):snapshot.joined.includes(code)?"join":snapshot.members.has(code)?"member":snapshot.pending.has(code)?"candidate":"other"
const splitMap=()=>year<1990||comparing&&(secondYear||year)<1990
let bordersAt=geography(year)
const lookup=code=>bordersAt.resolve(code)
const nameOf=code=>bordersAt.name(code)
const flag=code=>flags[code]?'<span class="flag"><img draggable="false" alt="" src="'+flags[code]+'"></span>':""
const byName=(a,b)=>nameOf(a).localeCompare(nameOf(b),"en")
const dots={MLT:4.3,LIE:3.2,LUX:3.3}
const outlineId=code=>"#shape-"+bordersAt.shapeKey(code)
const shape=(code,kind="")=>'<use class="'+kind+'" data-code="'+code+'" href="'+outlineId(code)+'"/>'
const point=(code,r,kind)=>'<circle class="'+kind+'" data-code="'+code+'" cx="'+labels[code][0]+'" cy="'+labels[code][1]+'" r="'+r+'"/>'
function readYear(r,y) {
  const members=new Map(),pending=new Map(),left=new Map()
  for(let t=start;t<=y;t++) {
    for(const c of words(r.waiting?.[t]))pending.set(c,t)
    for(const c of words(r.withdrawals?.[t]))pending.delete(c)
    for(const c of words(r.joins[t])){members.set(c,t);pending.delete(c)}
    for(const c of words(r.exits?.[t])){members.delete(c);left.set(c,t)}
  }
  return {members,pending,left,exited:words(r.exits?.[y]),joined:words(r.joins[y]).sort(byName)}
}
function pendingLabel(){
  return region==="EU"&&year<1997?"In accession talks":regions[region].pending
}
function status(code){
  if(comparing)return pairStatus(code)
  const r=regions[region]
  if(snapshot.members.has(code)){
    const since=snapshot.members.get(code)
    return (since===joinYear(r)?"Founding member":since===year?"Joined this year":"Member since "+since)+(since===joinYear(r)?" · "+since:"")
  }
  if(snapshot.left.has(code))return "Former member · Left in "+snapshot.left.get(code)
  if(snapshot.pending.has(code)){
    if(region==="Schengen"&&year===2024&&["BGR","ROU"].includes(code))return "Air and sea borders open · Full entry in 2025"
    const which=region==="EU"?(year<1997?"In talks":"Candidate"):region==="Euro"?"In ERM II":region==="NATO"?"Aspirant":"Awaiting full entry"
    return which+" since "+snapshot.pending.get(code)+(region==="Euro"&&code==="DNK"?" · Euro opt-out":"")
  }
  if(code==="DDR")return "Part of reunified Germany from 1990"
  if(code==="WBER")return "Western Allied sectors until 1990"
  if(code==="SUN")return "Soviet Union until December 1991"
  if(code==="CSK")return "Split into two states in 1993"
  if(code==="YUG"||code==="YU91")return "Breakup in 1991–92"
  if(code==="SCG")return "Serbia and Montenegro separated in 2006"
  if(code==="SRK")return "Includes Kosovo under UN administration"
  if(code==="SAAR")return "Joined West Germany in 1957"
  if(code==="FTT")return "Administration divided in 1954"
  if(code==="MLT"&&year<1964)return "British colony until 1964"
  if(code==="CYP"&&year<1960)return "British colony until 1960"
  if(code==="KOS"&&region==="EU"&&year>=2022)return "Potential candidate"
  if(code==="ISL"&&region==="EU"&&year>=2015)return "Former candidate · 2010–2014"
  if(code==="FIN"&&region==="EFTA"&&year>=1961&&year<1986)return "Associate member since 1961"
  const future=Object.keys(r.joins).find(t=>t>year&&words(r.joins[t]).includes(code))
  return future?"Joins in "+future:year<joinYear(r)?"First members in "+joinYear(r):region==="NATO"?"Outside NATO":"Outside the "+r.name
}
function stat(id,count,label){
  const button=$(id)
  button.hidden=!label
  button.disabled=!count
  if(!label)return
  button.querySelector("span").innerHTML="<b>"+count+"</b> "+label
  button.setAttribute("aria-label",count+" "+label+(count?", show list":""))
}
function paintStory(){
  const {members,pending,joined}=snapshot
  const r=regions[region],waiting=pendingLabel()
  const founding=joinYear(r)===year
  $("regionName").textContent=region==="NATO"&&mobile.matches?"NATO":region==="EU"&&year<1993?"European Communities":r.name
  $("northAmerica").toggleAttribute("hidden",region!=="NATO"&&!(comparing&&against==="NATO"))
  $("year").textContent=year
  if(comparing)return paintPair()
  const totalsText=paintTotals()
  stat("members",members.size,"members")
  const statusName=pending.size===1&&["Candidates","Aspirants"].includes(waiting)?waiting.slice(0,-1):waiting
  stat("pending",pending.size,statusName&&statusName[0].toLowerCase()+statusName.slice(1))
  $("joined").innerHTML=joined.length?'<i class="swatch yellow"></i>'+joined.length+(founding?" founding members":" joined · "+entrantPopulation()):""
  $("list").classList.toggle("many",joined.length>2)
  $("list").innerHTML=joined.map(c=>'<button data-code="'+c+'" aria-label="Locate '+nameOf(c)+'">'+flag(c)+'<span class="countryName">'+nameOf(c)+'</span></button>').join("")
  const dates=dateList.filter(t=>changes(region,t))
  const next=dates.find(t=>t>year)
  const note=r.notes?.[year]||(joined.length?"":year<joinYear(r)?"The first members joined in "+joinYear(r)+".":"No new members this year.")
  $("note").textContent=note
  $("note").classList.toggle("exitNote",!!snapshot.exited.length)
  $("jump").hidden=!!joined.length
  $("jump").classList.toggle("back",!next)
  $("jump").firstElementChild.textContent=!next?"Last change · "+dates.at(-1):(year<joinYear(r)?"Jump to ":"Next change · ")+next
  $("jump").onclick=()=>go(Number(next||dates.at(-1)))
  $("story").classList.toggle("long",joined.length>=12)
  $("story").classList.toggle("busy",joined.length>6)
  const summary=r.name+", "+year+". "+members.size+" members. "+(waiting?pending.size+" "+waiting+". ":"")+
    (joined.length?"Joined this year, "+joined.map(nameOf).join(", ")+". ":"")+note
  $("announcement").textContent=summary+" "+totalsText
  area.setAttribute("aria-label",summary)
}
function roster(key){
  const entries=[...snapshot[key]].sort((a,b)=>a[1]-b[1]||byName(a[0],b[0]))
  const dialog=$("roster")
  dialog.querySelector("h2").textContent=(key==="members"?"Members":pendingLabel())+" · "+year
  dialog.querySelector(".copy").innerHTML=entries.map(([code,since])=>
    '<button data-code="'+code+'" class="rosterItem">'+flag(code)+nameOf(code)+'<small>Since '+since+'</small></button>').join("")
  showDialog(dialog)
}
function showDialog(d){
  stop();clearTip();closeRanking()
  d.showModal()
  d.querySelector(".copy").scrollTop=0
}
document.querySelectorAll("dialog").forEach(d=>{
  d.querySelector(".close").onclick=()=>d.close()
  d.onclick=e=>{
    if(e.target===d&&e.clientX!==0){
      const b=d.getBoundingClientRect()
      if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)d.close()
    }
    const code=e.target.closest("[data-code]")?.dataset.code
    if(code){d.close();locate(code)}
  }
})
$("info").onclick=()=>showDialog($("about"))
$("members").onclick=()=>roster("members")
$("pending").onclick=()=>roster("pending")

// The fit includes Iceland, the northern cap, the Urals and Cyprus. Compress
// north-south distance slightly to give the raised countries an oblique view.
let w,h,cx,cy,sx,sy,zoom=1,panX=0,panY=0
function fit(){
  w=area.clientWidth;h=area.clientHeight
  const bottom=$("timeline").offsetTop
  const side=mobile.matches?0:$("story").getBoundingClientRect().right
  const top=mobile.matches?$("summary").offsetTop+Math.max($("summary").offsetHeight,comparing?0:$("mainStats").offsetHeight+118)+9:
    $("mast").offsetTop+$("mast").offsetHeight+4
  $("atlas").style.setProperty("--map-top",top+"px")
  const base=bottom-(mobile.matches?(comparing?70:h>800?109:93):13)
  sx=Math.min((w-side-(mobile.matches?18:35))/835,(base-top)/495)
  sy=Math.min((base-top)/661,sx*1.04)
  cx=(w+side)/2-(mobile.matches?69:68)*sx
  cy=(top+base)/2+22*sy
  move()
}
function move(){
  panX=Math.max(-sx*(zoom*445+10),Math.min(sx*(zoom*460+10),panX))
  panY=Math.max(-sy*(zoom*340+10),Math.min(sy*(zoom*380+10),panY))
  $("view").setAttribute("transform",'translate('+(cx+panX)+' '+(cy+panY)+') scale('+sx*zoom+' '+sy*zoom+')')
  $("zoomIn").disabled=zoom>=4
  $("zoomOut").disabled=zoom<=1
  $("fit").disabled=zoom===1&&!panX&&!panY
  area.style.cursor=zoom>1?"grab":"default"
  drawText()
  paintPoints()
  if(rankedMetric)positionRanking()
  if(pinned)showCountry(focused,true)
  syncView()
}
function changeZoom(factor,x=w*.55,y=cy){
  const prev=zoom
  zoom=Math.max(1,Math.min(4,zoom*factor))
  panX=(x-cx)-(x-cx-panX)*zoom/prev
  panY=(y-cy)-(y-cy-panY)*zoom/prev
  if(zoom===1)panX=panY=0
  clearTip();move()
}
$("zoomIn").onclick=()=>changeZoom(1.38)
$("zoomOut").onclick=()=>changeZoom(1/1.38)
$("fit").onclick=()=>changeZoom(.1)
area.addEventListener("wheel",e=>{
  if(Math.abs(e.deltaY)<.3)return
  e.preventDefault()
  const box=area.getBoundingClientRect()
  changeZoom(Math.exp(-Math.max(-.35,Math.min(.35,e.deltaY*.0025))),e.clientX-box.left,e.clientY-box.top)
},{passive:false})
function paintPoints(){
  if(!sx)return
  $("points").innerHTML=Object.entries(dots).map(([c,size])=>{
    const kind=stateOf(c)
    if(kind==="other")return ""
    const r=Math.max(2,size/(zoom*sx))
    const y=showBorders&&kind==="join"?-7:0
    const mark=c==="MLT"||r>2&&(showBorders||kind==="candidate")
    return '<g transform="translate(0 '+y+')">'+(mark?point(c,r,"dot "+kind):"")+point(c,Math.max(r,5.6/(zoom*sx)),"hit")+'</g>'
  }).join("")
}
// In one compound SVG fill, opposite edges along shared arcs cancel out.
// The individual shapes underneath retain their exterior strokes and hit areas.
function paintMerged(){
  const paths=[],gold=[],common=[]
  if(!showBorders&&comparing){
    for(const el of $("earth").querySelectorAll(".primary,.secondary,.both")){
      const c=el.dataset.code
      const parts=el.classList.contains("primary")?paths:el.classList.contains("secondary")?gold:common
      parts.push(document.querySelector(outlineId(c)).getAttribute("d"))
    }
  }else if(!showBorders){
    for(const c of snapshot.members.keys()){
      if(inset.has(c))continue
      const path=document.querySelector(outlineId(c)).getAttribute("d")
      paths.push(path)
      if(snapshot.joined.includes(c))gold.push(path)
    }
  }
  $("bloc").setAttribute("d",paths.join(""))
  $("accessions").setAttribute("d",gold.join(""))
  $("common").setAttribute("d",common.join(""))
  $("allies").setAttribute("d",!showBorders&&(region==="NATO"||comparing&&against==="NATO")?
    [...inset.values()].map(el=>el.getAttribute("d")).join(""):"")
}
$("borders").onclick=()=>{
  clearTip()
  showBorders=!showBorders
  $("borders").setAttribute("aria-checked",showBorders)
  $("atlas").classList.toggle("borderless",!showBorders)
  paintMap();syncView()
}
function paintMap(){
  const raised=$("raised")
  const motion=!reduced.matches&&area.classList.contains("ready")
  // Settle the previous year's gold layer into the blue base. The
  // temporary layer must never capture a tap intended for the new year.
  $("view").querySelector(".settling")?.remove()
  if(motion&&showBorders&&!comparing&&raised.childElementCount&&
      raised.dataset.group===region&&Number(raised.dataset.year)+1===year){
    const old=raised.cloneNode(true)
    old.removeAttribute("id")
    old.setAttribute("class","settling")
    old.setAttribute("pointer-events","none")
    raised.before(old)
    const settle=old.animate([{opacity:1,transform:"translateY(0)"},{opacity:0,transform:"translateY(7px)"}],
      {duration:255,easing:"ease-out"})
    settle.onfinish=()=>old.remove()
  }
  raised.dataset.year=year
  raised.dataset.group=region
  $("depart").innerHTML=comparing?"":snapshot.exited.map(c=>shape(c)).join("")
  const entering=showBorders&&!comparing?snapshot.joined.filter(c=>!inset.has(c)):[]
  for(const el of lands){
    const c=el.dataset.code,kind=stateOf(c)
    el.style.display=lookup(c)===c?"":"none"
    if(c==="DEU"||c==="DDR"||c==="ITA"||c==="YUG")el.setAttribute("href",outlineId(c))
    el.setAttribute("class","land "+kind)
  }
  paintMerged()
  const shapes=kind=>entering.map(code=>shape(code,kind)).join("")
  const side=shapes("side")
  raised.innerHTML=entering.length?
    '<g filter="url(#lift)">'+side+'</g>'+
    [1,2,3,4,5,6].map(d=>'<g transform="translate(0 -'+d+')">'+side+'</g>').join("")+
    '<g transform="translate(0 -7)">'+shapes("top")+'</g>':""
  if(entering.length&&motion){
    raised.animate([{transform:"translateY(5px)"},{transform:"translateY(0px)"}],{duration:370,easing:"cubic-bezier(.22,.86,.27,1.15)"})
  }
  paintPoints()
  drawText()
}
const seas={
  seaAtlantic:["Atlantic Ocean",-18,15],seaNorth:["North Sea",0,12],
  seaNorwegian:["Norwegian Sea",-11,14],seaBlack:["Black Sea",-13,12],
  seaMediterranean:["Mediterranean Sea",7,13],seaCaspian:["Caspian Sea",-67,11],seaBaltic:["Baltic Sea",-67,11]
}
const big=["SUN","CSK","YUG","YU91","SCG","SRK","ESP","FRA","DEU","ITA","POL","SWE","FIN","TUR","UKR","RUS","NOR","GBR","ROU","ISL"]
const medium=["IRL","PRT","GRC","HUN","CZE","BGR","BLR","AUT","LTU","LVA","EST","CHE","SVK","DNK","GEO","NLD","BEL","SRB"]
function drawText(){
  if(!snapshot||!sx)return
  const k=sx*zoom,ky=sy*zoom
  const placed=[]
  let output=""
  const named=new Set()
  function add(text,x,y,angle,size,kind,spacing=0){
    const length=text.length*size*(.55+spacing)
    const width=Math.abs(Math.cos(angle*Math.PI/180))*length+Math.abs(Math.sin(angle*Math.PI/180))*size
    const height=Math.abs(Math.sin(angle*Math.PI/180))*length+size
    const b=[x*k-width/2-3,y*ky-height/2-2,x*k+width/2+3,y*ky+height/2+2]
    if(placed.some(p=>b[0]<p[2]&&b[2]>p[0]&&b[1]<p[3]&&b[3]>p[1]))return
    placed.push(b)
    named.add(text)
    output+='<text class="'+kind+'" transform="translate('+x+' '+y+') scale('+1/k+' '+1/ky+') rotate('+angle+')" font-size="'+size+'">'+text+'</text>'
  }
  if(!showBorders&&!comparing&&snapshot.members.size){
    // Keep the label on member territory, even for the disconnected EFTA
    // states and for NATO before West Germany joined.
    let [x,y]=labels[year<1990?"WEST":"DEU"]
    let angle=0,size=23*Math.sqrt(k)
    if(region==="EFTA"){
      [x,y]=labels.NOR
      if(snapshot.members.has("SWE"))x=(x+labels.SWE[0])/2
      else {angle=-40;size=19*k}
    }else if(region==="NATO"&&stateOf("DEU")!=="member"){
      [x,y]=labels.FRA
    }else if(region==="Schengen"||region==="Euro"){
      x=(x+labels.FRA[0])/2
      y=(y+labels.FRA[1])/2
      angle=-17
      if(region==="Schengen")size=Math.min(size,28*k)
    }
    size=Math.round(Math.max(11,Math.min(32,size)))
    add(region,x,y,angle,size,year===joinYear(regions[region])?"region founding":"region",.085)
  }
  for(const code of [...big,...medium,...Object.keys(labels).filter(c=>!c.startsWith("sea")&&!big.includes(c)&&!medium.includes(c))]){
    if(code==="WEST"||lookup(code)!==code||!landByCode.has(code))continue
    if(!showBorders&&(comparing?stateOf(code)!=="other":snapshot.members.has(code)))continue
    const [x,y]=labels[code==="DEU"&&splitMap()?"WEST":code]
    const kind=stateOf(code),primary=big.includes(code),second=medium.includes(code)
    if(k<(primary ? .77 : second ? .96 : 2.1))continue
    const size=Math.round(Math.max(11,Math.min(15,primary?10.5+k*1.65:9.2+k*1.35)))
    let title=nameOf(code)
    if(code==="SUN"&&k<1.6)title="USSR"
    if(code==="SCG"&&k<2.6)title=title==="FR Yugoslavia"?"FRY":"SCG"
    if(code==="SAAR")title="Saar"
    if(code==="GBR"&&k<2.2)title="UK"
    if(code==="DEU"&&splitMap()&&k<2)title="W. Germany"
    if(code==="DDR"&&k<2.8)title="E. Germany"
    if(code==="BIH")title="Bosnia & Herz."
    if(code==="LIE"&&k<3.6)continue
    const space=({GRC:27,DNK:23,BEL:25,SRB:28,GEO:31,CHE:29,PRT:42,SVK:39,HUN:42,LTU:53,EST:41,BGR:48,SVN:30,HRV:31,LUX:28,CYP:33,MLT:28,LIE:28,BIH:32})[code]||(primary?80:second?43:25)
    if(title.length*size*.53>space*k)continue
    const rotation=({PRT:-66,NOR:-32,ITA:38,SWE:-57,FIN:-15,GRC:20})[code]||0
    const labelShift=code==="MLT"?16/ky:0
    add(title,x,y-(kind==="join"?7:0)+labelShift,rotation,size,kind)
  }
  if(showBorders&&zoom<1.6)output=callouts(named,placed,k,ky)+output
  for(const [key,[text,deg,size]] of Object.entries(seas)){
    if(k<(key==="seaAtlantic" ? .88 : key==="seaBaltic"||key==="seaMediterranean" ? 1.6 : 1))continue
    if(key==="seaAtlantic"&&!mobile.matches&&cx+panX+labels[key][0]*k-65<$("story").getBoundingClientRect().right)continue
    add(text,...labels[key],deg,Math.max(11,Math.round(size*Math.min(1.32,k*.87))), "sea",.16)
  }
  if(k>.87){
    const angle=Math.atan2(ky,k*.69)*180/Math.PI
    add("Ural Mountains",...urals,angle,Math.min(14,11+k),"range",.13)
  }
  $("words").innerHTML=output
}

function clearTip(){
  if(pinned)syncView()
  inset.get(focused)?.classList.remove("focused")
  tip.hidden=true;focused=null;pinned=false;$("outline").innerHTML=""
}
$("tipClose").onclick=clearTip
function positionTip(x,y){
  const width=tip.offsetWidth,height=tip.offsetHeight,gap=14
  const top=$("mast").offsetTop+$("mast").offsetHeight+6
  const bottom=$("timeline").offsetTop-8
  const edge=mobile.matches?8:$("story").getBoundingClientRect().right+8
  let right=w-width-8
  // Leave room for the highlighted country, with a cap for large or
  // disconnected territories whose full bounds extend beyond the viewport.
  const box=landByCode.get(focused).getBoundingClientRect()
  const east=Math.max(x,Math.min(x+74,box.right))
  const west=Math.min(x,Math.max(x-74,box.left))
  let left=east+gap,above=y-height*.68
  if(left>right)left=west-gap-width
  // When neither side fits, place the card above or below the country.
  if(left<edge||left>right){
    const summaryBottom=mobile.matches?$("summary").offsetTop+$("summary").offsetHeight+6:top
    const high=y-height-gap,low=y+gap
    if(inset.has(focused))above=Math.max(summaryBottom,low)
    else above=high>=summaryBottom||low+height>bottom?high:low
    const tools=$("tools")
    if(above+height>tools.offsetTop&&tools.offsetLeft-width-6>=edge)right=tools.offsetLeft-width-6
    left=Math.max(edge,x-width/2)
  }
  tip.style.left=Math.max(8,Math.min(right,left))+"px"
  tip.style.top=Math.max(top,Math.min(bottom-height,above))+"px"
}
function inspect(c,x,y,fix=false){
  if(!c||!names[c]||(!labels[c]&&!flags[c]))return clearTip()
  if(c!==focused||pinned!==fix){
    clearTip()
    focused=c
    $("tipTitle").innerHTML=flag(c)+nameOf(c)
    $("tipStatus").textContent=status(c)
    tip.dataset.state=stateOf(c)
    tip.classList.toggle("pinned",fix)
    if(comparing)paintPairTip(c)
    else paintCountryFigures(c)
    paintHistory(c,fix)
    if(comparing||showBorders||!snapshot.members.has(c)||fix){
      const rise=showBorders&&stateOf(c)==="join"?-7:0
      if(inset.has(c))inset.get(c).classList.add("focused")
      else $("outline").innerHTML='<g transform="translate(0 '+rise+')">'+shape(c)+'</g>'
    }
  }
  pinned=fix
  if(fix)syncView()
  tip.hidden=false
  positionTip(x,y)
}
function countryPosition(code){
  if(inset.has(code)){
    const box=$("northAmerica").getBoundingClientRect()
    return [box.right,box.bottom-area.getBoundingClientRect().top]
  }
  if(!labels[code]){
    const box=landByCode.get(code).getBoundingClientRect()
    return [box.x+box.width/2,box.y+box.height/2-area.getBoundingClientRect().top]
  }
  const [x,y]=labels[code==="DEU"&&splitMap()?"WEST":code]
  const rise=showBorders&&stateOf(code)==="join"?7:0
  return [cx+panX+sx*zoom*x,cy+panY+sy*zoom*(y-rise)]
}
function showCountry(code,fix=false){
  inspect(code,...countryPosition(code),fix)
}
function locate(code){
  stop()
  if(inset.has(code))return showCountry(code,true)
  const [px,py]=countryPosition(code)
  const minx=mobile.matches?10:$("story").getBoundingClientRect().right
  if(px<minx||px>w-40||py<110||py>$("timeline").offsetTop-24){
    panX+=(w+minx)/2-px;panY+=cy-py;move()
  }
  showCountry(code,true)
}
$("northAmerica").onclick=$("list").onclick=e=>{
  const c=e.target.closest("[data-code]")?.dataset.code
  if(c)focused===c&&pinned?clearTip():locate(c)
}
$("northAmerica").onpointerover=$("list").onpointerover=e=>{
  const c=e.target.closest("[data-code]")?.dataset.code
  if(!pinned&&c&&e.pointerType==="mouse")showCountry(c)
}
$("northAmerica").onpointerleave=$("list").onpointerleave=()=>{if(!pinned)clearTip()}
let drag
area.onpointerdown=e=>{
  if(e.button!==0)return
  drag={x:e.clientX,y:e.clientY,dx:panX,dy:panY,moved:false,code:lookup(e.target.dataset.code)}
  area.setPointerCapture(e.pointerId)
}
area.onpointermove=e=>{
  if(drag){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(Math.hypot(dx,dy)>5)drag.moved=true
    if(drag.moved&&zoom>1){
      area.classList.add("dragging");clearTip()
      panX=drag.dx+dx;panY=drag.dy+dy
      $("view").setAttribute("transform",'translate('+(cx+panX)+' '+(cy+panY)+') scale('+sx*zoom+' '+sy*zoom+')')
    }
    return
  }
  if(!pinned&&e.pointerType==="mouse")inspect(lookup(e.target.dataset.code),e.clientX,e.clientY-area.getBoundingClientRect().top)
}
area.onpointerleave=()=>{if(!pinned)clearTip()}
area.onpointercancel=()=>{drag=undefined;area.classList.remove("dragging");move()}
area.onpointerup=e=>{
  if(!drag)return
  const {moved,code}=drag
  drag=undefined;area.classList.remove("dragging")
  if(moved){move();return}
  if(!code||pinned&&code===focused)clearTip()
  else inspect(code,e.clientX,e.clientY-area.getBoundingClientRect().top,true)
}
function render(){
  bordersAt=geography(year,comparing&&secondYear||year)
  snapshot=readYear(regions[region],year)
  pair=comparing?makePair(snapshot,year):null
  const code=lookup(focused),keep=pinned
  clearTip()
  paintStory();paintRuler();paintMap();syncView()
  if(code&&(!inset.has(code)||!$("northAmerica").hasAttribute("hidden")))showCountry(code,keep)
}
document.addEventListener("keydown",e=>{
  if(document.querySelector("dialog[open]")||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
    const d=e.key==="ArrowLeft"?-1:1
    e.preventDefault();go(e.shiftKey?milestone(d,activeSide):sideYear(activeSide)+d,true,activeSide)
  }else if(e.key==="Escape"){clearTip();stop();closeRanking(true)}
  else if((e.key==="Home"||e.key==="End")&&e.target!==$("rankRows")){
    e.preventDefault();go(e.key==="Home"?start:through,true,activeSide)
  }else if(e.key===" "&&e.target.tagName!=="BUTTON"&&e.target!==$("rankRows")){
    e.preventDefault();if(!e.repeat)play(activeSide)
  }
})
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()})
const measure=document.createElement("canvas").getContext("2d")
function textWidth(s,size,weight){
  measure.font=weight+" "+size+"px Inter, Arial, sans-serif"
  return measure.measureText(s).width
}
initComparisons()
initTimelines()
initPair()
positionActions()
restoreView()
new ResizeObserver(()=>{
  if(!pinned)clearTip()
  if(comparing)paintPair()
  fit()
}).observe($("atlas"))
new ResizeObserver(()=>{if(mobile.matches)fit()}).observe($("summary"))
mobile.addEventListener("change",()=>{positionActions();paintStory();fit()})
requestAnimationFrame(()=>area.classList.add("ready"))

// Place short leaders only where internal labels do not fit. Anchor them in
// screen space so their line weight and text stay stable as the map scales.
function callouts(named,placed,k,ky){
  const targets=comparing?[...pair.primary,...pair.secondary]:[...snapshot.exited,...snapshot.joined]
  if(!targets.length)return ""
  const narrow=k<.77,size=narrow?10:12,margin=narrow?6:14
  const x0=cx+panX,y0=cy+panY
  const minX=(mobile.matches?0:$("story").getBoundingClientRect().right)-x0+margin
  const minY=(mobile.matches?$("summary").getBoundingClientRect().bottom:$("mast").getBoundingClientRect().bottom)-y0+margin
  const maxY=(mobile.matches?$(comparing?"differences":"event").getBoundingClientRect().top:$("timeline").offsetTop)-y0-margin
  const tools=$("tools").getBoundingClientRect()
  const priority=["POL","GBR","FIN","SWE","ESP","GRC","CYP","MLT","SVN","LIE","CHE"]
  let output="",count=0
  for(const c of [...new Set([...priority,...targets])]){
    if(!targets.includes(c)||!labels[c]||named.has(nameOf(c))||c==="GBR"&&named.has("UK")||c==="DEU"&&splitMap())continue
    if(count>=(narrow?4:8))break
    const [lon,lat]=labels[c]
    const x=lon*k,y=(lat-(stateOf(c)==="join"?7:0))*ky
    if(x<minX||x>w-x0||y<minY||y>maxY)continue
    const text=nameOf(c),width=textWidth(text,size,670)
    const dir=lon<0||["CYP","MLT"].includes(c)?-1:1
    for(const dy of [c==="CYP"||c==="MLT"?16:c==="SVN"?26:-25,25,-40,40,0]){
      const tx=x+dir*(narrow?27:44),ty=y+dy
      const end=tx+width*dir
      const box=[Math.min(tx,end)-3,ty-size*.7-2,Math.max(tx,end)+3,ty+size*.7+2]
      if((c==="MLT"||c==="CYP")&&dy<0)continue
      if(box[0]<minX||box[1]<minY||box[3]>maxY||box[2]>w-margin-x0||
        box[3]+y0>tools.top&&box[2]+x0>tools.left||
        placed.some(p=>box[0]<p[2]&&box[2]>p[0]&&box[1]<p[3]&&box[3]>p[1]))continue
      placed.push(box)
      output+='<path class="leader" d="M'+x+' '+y+' L'+(tx-dir*12)+' '+ty+' H'+(tx-dir*4)+'"/>'+
        '<circle cx="'+x+'" cy="'+y+'" r="2" class="pin"/><text class="callout" x="'+tx+'" y="'+ty+'" style="text-anchor:'+(dir===1?'start':'end')+'" font-size="'+size+'">'+text+'</text>'
      count++;break
    }
  }
  return '<g transform="scale('+1/k+' '+1/ky+')">'+output+'</g>'
}
