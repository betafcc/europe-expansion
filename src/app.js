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
const btns=[...$("picker").children]
const area=$("map"), tip=$("tip"), ruler=$("ruler"), scrub=$("scrub")
const dateList=Array.from({length:through-start+1},(_,i)=>start+i)
const percent=y=>(y-start)*100/(through-start)+"%"
const words=s=>s?s.split(" "):[]
const joinYear=r=>Number(Object.keys(r.joins)[0])
const stateOf=code=>snapshot.joined.includes(code)?"join":snapshot.members.has(code)?"member":snapshot.pending.has(code)?"candidate":"other"
const lookup=code=>year>=1990&&code==="DDR"?"DEU":code
const nameOf=code=>code==="DEU"&&year<1990?"West Germany":names[code]
const flag=code=>flags[code]?'<span class="flag"><img draggable="false" alt="" src="'+flags[code]+'"></span>':""
const byName=(a,b)=>nameOf(a).localeCompare(nameOf(b),"en")
const dots={MLT:4.3,LIE:3.2,LUX:3.3}
const outlineId=code=>"#shape-"+(code==="DEU"&&year>=1990?"unified":code)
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
  return {members,pending,left,joined:words(r.joins[y]).sort(byName)}
}
function pendingLabel(){
  return region==="EU"&&year<1997?"In accession talks":regions[region].pending
}
function status(code){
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
  if(code==="KOS"&&region==="EU"&&year>=2022)return "Potential candidate"
  if(code==="ISL"&&region==="EU"&&year>=2015)return "Former candidate · 2010–2014"
  if(code==="FIN"&&region==="EFTA"&&year>=1961&&year<1986)return "Associate member since 1961"
  const future=Object.keys(r.joins).find(t=>t>year&&words(r.joins[t]).includes(code))
  return future?"Joins in "+future:year<joinYear(r)?"First members in "+joinYear(r):region==="NATO"?"Outside NATO":"Outside the "+r.name
}
function makeTicks(){
  scrub.min=start; scrub.max=through
  $("ruler").setAttribute("aria-label",start+"–"+through)
  $("ticks").innerHTML=dateList.map(y=>'<div class="tick'+(y%10===0?' decade':'')+(y===through?' end':'')+'" style="left:'+percent(y)+'">'+(y%10===0||y===through?'<span>'+y+'</span>':'')+'</div>').join("")
}
function paintRuler(){
  scrub.value=year
  ruler.style.setProperty("--progress",percent(year))
  $("cursor").firstElementChild.textContent=year
  for(const [i,tick] of [...$("ticks").children].entries()){
    const y=start+i
    tick.classList.toggle("entry",!!regions[region].joins[y])
    tick.classList.toggle("past",y<=year)
  }
  $("prev").disabled=year===start
  $("next").disabled=year===through
  $("preview").hidden=true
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
  $("regionName").textContent=region==="NATO"&&mobile.matches?"NATO":r.name
  $("northAmerica").toggleAttribute("hidden",region!=="NATO")
  $("year").textContent=year
  const totalsText=paintTotals()
  stat("members",members.size,"members")
  const statusName=pending.size===1&&["Candidates","Aspirants"].includes(waiting)?waiting.slice(0,-1):waiting
  stat("pending",pending.size,statusName&&statusName[0].toLowerCase()+statusName.slice(1))
  $("joined").innerHTML=joined.length?'<i class="swatch yellow"></i>'+joined.length+(founding?" founding members":" joined this year"):""
  $("list").classList.toggle("many",joined.length>2)
  $("list").innerHTML=joined.map(c=>'<button data-code="'+c+'" aria-label="Locate '+nameOf(c)+'">'+flag(c)+'<span class="countryName">'+nameOf(c)+'</span></button>').join("")
  const dates=Object.keys(r.joins)
  const next=dates.find(t=>t>year)
  const note=r.notes?.[year]||(joined.length?"":year<joinYear(r)?"The first members joined in "+joinYear(r)+".":"No new members this year.")
  $("note").textContent=note
  $("jump").hidden=!!joined.length
  $("jump").classList.toggle("back",!next)
  $("jump").firstElementChild.textContent=!next?"Last enlargement · "+dates.at(-1):(year<joinYear(r)?"Jump to ":"Next enlargement · ")+next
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
  const top=mobile.matches?$("summary").offsetTop+Math.max($("summary").offsetHeight,$("mainStats").offsetHeight+118)+9:
    $("mast").offsetTop+$("mast").offsetHeight+4
  $("atlas").style.setProperty("--map-top",top+"px")
  const base=bottom-(mobile.matches?(h>800?109:93):13)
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
  const paths=[],gold=[]
  if(!showBorders){
    for(const c of snapshot.members.keys()){
      if(inset.has(c))continue
      const path=document.querySelector(outlineId(c)).getAttribute("d")
      paths.push(path)
      if(snapshot.joined.includes(c))gold.push(path)
    }
  }
  $("bloc").setAttribute("d",paths.join(""))
  $("accessions").setAttribute("d",gold.join(""))
  $("allies").setAttribute("d",!showBorders&&region==="NATO"?
    [...inset.values()].map(el=>el.getAttribute("d")).join(""):"")
}
$("borders").onclick=()=>{
  clearTip()
  showBorders=!showBorders
  $("borders").setAttribute("aria-checked",showBorders)
  $("atlas").classList.toggle("borderless",!showBorders)
  paintMap()
}
function paintMap(){
  const entering=showBorders?snapshot.joined.filter(c=>!inset.has(c)):[]
  for(const el of lands){
    const c=el.dataset.code,kind=stateOf(c)
    if(c==="DDR")el.style.display=year>=1990?"none":""
    if(c==="DEU")el.setAttribute("href",outlineId(c))
    el.setAttribute("class","land "+kind)
  }
  paintMerged()
  const shapes=kind=>entering.map(code=>shape(code,kind)).join("")
  const side=shapes("side")
  $("raised").innerHTML=entering.length?
    '<g filter="url(#lift)">'+side+'</g>'+
    [1,2,3,4,5,6].map(d=>'<g transform="translate(0 -'+d+')">'+side+'</g>').join("")+
    '<g transform="translate(0 -7)">'+shapes("top")+'</g>':""
  if(entering.length&&!reduced.matches&&area.classList.contains("ready")){
    $("raised").animate([{transform:"translateY(5px)"},{transform:"translateY(0px)"}],{duration:370,easing:"cubic-bezier(.22,.86,.27,1.15)"})
  }
  paintPoints()
  drawText()
}
const seas={
  seaAtlantic:["Atlantic Ocean",-18,15],seaNorth:["North Sea",0,12],
  seaNorwegian:["Norwegian Sea",-11,14],seaBlack:["Black Sea",-13,12],
  seaMediterranean:["Mediterranean Sea",7,13],seaCaspian:["Caspian Sea",-67,11],seaBaltic:["Baltic Sea",-67,11]
}
const big=["ESP","FRA","DEU","ITA","POL","SWE","FIN","TUR","UKR","RUS","NOR","GBR","ROU","ISL"]
const medium=["IRL","PRT","GRC","HUN","CZE","BGR","BLR","AUT","LTU","LVA","EST","CHE","SVK","DNK","GEO","NLD","BEL","SRB"]
function drawText(){
  if(!snapshot||!sx)return
  const k=sx*zoom,ky=sy*zoom
  const placed=[]
  let output=""
  function add(text,x,y,angle,size,kind,spacing=0){
    const length=text.length*size*(.55+spacing)
    const width=Math.abs(Math.cos(angle*Math.PI/180))*length+Math.abs(Math.sin(angle*Math.PI/180))*size
    const height=Math.abs(Math.sin(angle*Math.PI/180))*length+size
    const b=[x*k-width/2-3,y*ky-height/2-2,x*k+width/2+3,y*ky+height/2+2]
    if(placed.some(p=>b[0]<p[2]&&b[2]>p[0]&&b[1]<p[3]&&b[3]>p[1]))return
    placed.push(b)
    output+='<text class="'+kind+'" transform="translate('+x+' '+y+') scale('+1/k+' '+1/ky+') rotate('+angle+')" font-size="'+size+'">'+text+'</text>'
  }
  if(!showBorders&&snapshot.members.size){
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
    if(code==="WEST"||code==="DDR"&&year>=1990)continue
    if(!showBorders&&snapshot.members.has(code))continue
    const [x,y]=labels[code==="DEU"&&year<1990?"WEST":code]
    const kind=stateOf(code),primary=big.includes(code),second=medium.includes(code)
    if(k<(primary ? .77 : second ? .96 : 2.1))continue
    const size=Math.round(Math.max(11,Math.min(15,primary?10.5+k*1.65:9.2+k*1.35)))
    let title=nameOf(code)
    if(code==="GBR"&&k<2.2)title="UK"
    if(code==="DEU"&&year<1990&&k<2)title="W. Germany"
    if(code==="DDR"&&k<2.8)title="E. Germany"
    if(code==="BIH")title="Bosnia & Herz."
    if(code==="LIE"&&k<3.6)continue
    const space=({GRC:27,DNK:23,BEL:25,SRB:28,GEO:31,CHE:29,PRT:42,SVK:39,HUN:42,LTU:53,EST:41,BGR:48,SVN:30,HRV:31,LUX:28,CYP:33,MLT:28,LIE:28,BIH:32})[code]||(primary?80:second?43:25)
    if(title.length*size*.53>space*k)continue
    const rotation=({PRT:-66,NOR:-32,ITA:38,SWE:-57,FIN:-15,GRC:20})[code]||0
    const labelShift=code==="MLT"?16/ky:0
    add(title,x,y-(kind==="join"?7:0)+labelShift,rotation,size,kind)
  }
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
    paintCountryFigures(c)
    if(showBorders||!snapshot.members.has(c)||fix){
      const rise=showBorders&&stateOf(c)==="join"?-7:0
      if(inset.has(c))inset.get(c).classList.add("focused")
      else $("outline").innerHTML='<g transform="translate(0 '+rise+')">'+shape(c)+'</g>'
    }
  }
  pinned=fix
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
  const [x,y]=labels[code==="DEU"&&year<1990?"WEST":code]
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
  const code=lookup(focused),keep=pinned
  clearTip()
  snapshot=readYear(regions[region],year)
  btns.forEach(b=>b.setAttribute("aria-pressed",b.dataset.region===region))
  paintStory();paintRuler();paintMap()
  if(code&&(!inset.has(code)||region==="NATO"))showCountry(code,keep)
}
function go(value,manual=true){
  if(manual)stop()
  year=Math.max(start,Math.min(through,value))
  render()
  if(year===through)stop()
}
function stop(){
  clearTimeout(playing);playing=0
  $("play").classList.remove("playing")
  $("play").setAttribute("aria-label","Play timeline")
  $("play").title="Play timeline (Space)"
}
function play(){
  if(playing)return stop()
  if(year===through)go(start)
  else if(!pinned)clearTip()
  $("play").classList.add("playing")
  $("play").setAttribute("aria-label","Pause timeline")
  $("play").title="Pause timeline (Space)"
  function step(){
    go(year+1,false)
    if(year<through)playing=setTimeout(step,snapshot.joined.length?1800:750)
  }
  playing=setTimeout(step,750)
}
$("prev").onclick=()=>go(year-1)
$("next").onclick=()=>go(year+1)
$("play").onclick=play
btns.forEach(b=>b.onclick=()=>{region=b.dataset.region;go(year)})
scrub.onpointerdown=()=>{stop();dragOrigin=currentView}
for(const type of ["pointerup","pointercancel","blur"]){
  window.addEventListener(type,()=>{dragOrigin=null})
}
scrub.oninput=()=>go(+scrub.value)
scrub.onpointermove=e=>{
  const rect=ruler.getBoundingClientRect()
  const value=Math.round(start+(e.clientX-rect.left)/rect.width*(through-start))
  $("preview").hidden=e.pointerType!=="mouse"||value<start||value>through||Math.abs(value-year)*rect.width/(through-start)<62
  $("preview").style.left=percent(value)
  $("preview").textContent=value
}
scrub.onpointerleave=()=>$("preview").hidden=true
document.addEventListener("keydown",e=>{
  if(document.querySelector("dialog[open]")||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
    e.preventDefault();go(year+(e.key==="ArrowLeft"?-1:1))
  }else if(e.key==="Escape"){clearTip();stop();closeRanking(true)}
  else if((e.key==="Home"||e.key==="End")&&e.target!==$("rankRows")){
    e.preventDefault();go(e.key==="Home"?start:through)
  }else if(e.key===" "&&e.target.tagName!=="BUTTON"&&e.target!==$("rankRows")){
    e.preventDefault();if(!e.repeat)play()
  }
})
document.addEventListener("visibilitychange",()=>{if(document.hidden)stop()})
initComparisons()
makeTicks()
snapshot=readYear(regions[region],year)
paintStory();fit();render()
new ResizeObserver(()=>{clearTip();fit()}).observe($("atlas"))
new ResizeObserver(()=>{if(mobile.matches)fit()}).observe($("summary"))
mobile.addEventListener("change",()=>{paintStory();fit()})
requestAnimationFrame(()=>area.classList.add("ready"))
