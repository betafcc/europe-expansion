// Both timelines keep the same dates and, when comparing, the same count scale.
const countsByGroup=new Map()
function countsFor(id){
  if(!countsByGroup.has(id))countsByGroup.set(id,dateList.map(t=>readYear(regions[id],t).members.size))
  return countsByGroup.get(id)
}
function changes(id,t){
  const r=regions[id]
  return r.joins[t]||r.exits?.[t]
}
let activeSide=0,scrubbing=false
const lanes=[]
const sideGroup=side=>side?against:region
const sideYear=side=>side&&secondYear?secondYear:year
function eventYear(t,side){
  return comparing&&!secondYear?changes(region,t)||changes(against,t):changes(sideGroup(side),t)
}
function milestone(direction,side){
  const t=sideYear(side),events=dateList.filter(y=>eventYear(y,side))
  return direction>0?events.find(y=>y>t)??through:events.findLast(y=>y<t)??start
}
function dateLabel(id,t,el){
  const n=countsFor(id)[t-start]
  const label=n+(n===1?" member":" members")
  el.innerHTML="<strong>"+t+"</strong><em>·</em>"+label
  el.style.setProperty("--date",percent(t))
  return t+", "+label
}
function drawTrace(lane,id,peak){
  const values=countsFor(id),span=through-start,level=n=>100-100*n/peak
  const path='M0 100'+values.map((n,i)=>n===values[i-1]?'':'H'+i+'V'+level(n)).join('')+'H'+span
  const dots=dateList.map((t,i)=>{
    if(!changes(id,t))return ""
    const kind=regions[id].exits?.[t]?(regions[id].joins[t]?" out mixed":" out"):""
    return '<i class="point'+kind+'" data-year="'+t+'" style="left:'+percent(t)+';top:'+level(values[i])+'%"></i>'
  }).join('')
  const clip="progress"+lane.side
  const stroke='stroke-linejoin="round" stroke-width="1.8" vector-effect="non-scaling-stroke" fill="none"'
  lane.trace.innerHTML='<svg viewBox="0 0 '+span+' 100" preserveAspectRatio="none">'+
    '<defs><clipPath id="'+clip+'"><rect x="-1" y="-10" height="120"/></clipPath></defs>'+
    ['#abbfd8','var(--action)'].map((color,i)=>'<g '+(i?'clip-path="url(#'+clip+')"':'')+'><path d="'+path+'V100Z" fill="'+color+'" opacity=".14"/><path d="'+path+'" stroke="'+color+'" '+stroke+'/></g>').join('')+
    '</svg><span class="line"></span>'+dots
}
function paintRuler(){
  const peak=Math.max(...countsFor(region),...(comparing?countsFor(against):[]))
  for(const lane of lanes){
    const {side,picker,scrub,trace,ruler,prev,next,ticks,preview,dateReadout}=lane
    if(side&&!comparing)continue
    const id=sideGroup(side),t=sideYear(side)
    for(const b of picker.children)b.setAttribute("aria-pressed",b.dataset.region===id)
    const key=id+peak
    if(trace.dataset.series!==key){
      drawTrace(lane,id,peak)
      trace.dataset.series=key
    }
    scrub.value=t
    scrub.setAttribute("aria-label",comparing?id+" year ("+(side?"second":"first")+" group)":"Year")
    scrub.setAttribute("aria-valuetext",dateLabel(id,t,dateReadout))
    trace.querySelector("rect").setAttribute("width",t-start+1)
    trace.querySelector(".today")?.classList.remove("today")
    trace.querySelector('[data-year="'+t+'"]')?.classList.add("today")
    ruler.style.setProperty("--progress",percent(t))
    for(const [i,tick] of [...ticks.children].entries())tick.classList.toggle("past",start+i<=t)
    prev.disabled=t===start
    next.disabled=t===through
    preview.hidden=true
  }
}
function selectSide(side){
  activeSide=side
  $("timeline").classList.toggle("rightActive",!!side)
}
function initTimelines(){
  // Reuse the normal controls in the first half of a comparison.
  const second=$("lane").cloneNode(true)
  second.id="laneB"
  for(const el of second.querySelectorAll("[id]"))el.id+="B"
  const picker=$("picker").cloneNode(true)
  picker.id="pickerB"
  picker.setAttribute("aria-label","Second group")
  second.prepend(picker)
  $("timeline").append(second)
  for(const side of [0,1]){
    const get=id=>$(id+(side?"B":""))
    const lane={side,root:get("lane")}
    for(const id of ["picker","scrub","ruler","trace","ticks","preview","dateReadout","prev","play","next"])lane[id]=get(id)
    lanes.push(lane)
    const {scrub,ruler,ticks,preview}=lane
    scrub.min=start; scrub.max=through
    ticks.innerHTML=dateList.map(y=>'<div class="tick'+(y%10===0?' decade':'')+(y===through?' end':'')+'" style="left:'+percent(y)+'">'+(y%10===0||y===through?'<span>'+y+'</span>':'')+'</div>').join("")
    lane.root.addEventListener("focusin",()=>selectSide(side))
    lane.prev.onclick=()=>go(sideYear(side)-1,true,side)
    lane.next.onclick=()=>go(sideYear(side)+1,true,side)
    lane.play.onclick=()=>play(side)
    for(const button of lane.picker.children)button.onclick=()=>selectRegion(button.dataset.region,side)
    scrub.onpointerdown=()=>{
      stop();selectSide(side)
      scrubbing=true
      dragOrigin=currentView
    }
    scrub.oninput=()=>go(+scrub.value,true,side)
    scrub.onpointermove=e=>{
      const rect=ruler.getBoundingClientRect()
      const t=Math.round(start+(e.clientX-rect.left)/rect.width*(through-start))
      preview.hidden=e.pointerType!=="mouse"||t<start||t>through||t===sideYear(side)||!!e.buttons
      if(!preview.hidden)dateLabel(sideGroup(side),t,preview)
    }
    scrub.onpointerleave=()=>preview.hidden=true
  }
  for(const type of ["pointerup","pointercancel","blur"]){
    window.addEventListener(type,()=>{
      if(scrubbing){scrubbing=false;dragOrigin=null;syncView()}
    })
  }
}
function go(value,manual=true,side=0){
  if(manual){stop();selectSide(side)}
  const t=Math.max(start,Math.min(through,value))
  if(comparing&&secondYear&&side)secondYear=t
  else year=t
  render()
  if(t===through)stop()
}
function stop(){
  clearTimeout(playing);playing=0
  for(const {play} of lanes){
    play.classList.remove("playing")
    play.setAttribute("aria-label","Play timeline")
    play.title="Play timeline (Space)"
  }
}
function play(side){
  if(playing){
    const pause=lanes[side].play.classList.contains("playing")
    stop()
    if(pause)return
  }
  const id=sideGroup(side),linked=comparing&&!secondYear
  const first=linked?Math.min(joinYear(regions[region]),joinYear(regions[against])):joinYear(regions[id])
  if(sideYear(side)===through)go(first,true,side)
  else if(!pinned)clearTip()
  selectSide(side)
  for(const lane of lanes){
    if(!linked&&lane.side!==side)continue
    lane.play.classList.add("playing")
    lane.play.setAttribute("aria-label","Pause timeline")
    lane.play.title="Pause timeline (Space)"
  }
  function delay(){
    const t=sideYear(side)
    return eventYear(t,side)?1950:regions[id].notes?.[t]?1450:t<first?120:360
  }
  function step(){
    go(sideYear(side)+1,false,side)
    if(sideYear(side)<through)playing=setTimeout(step,delay())
  }
  playing=setTimeout(step,Math.max(650,delay()))
}
