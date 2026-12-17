// The full date range stays put as groups change. Only the vertical
// scale adapts, so a four-country association is still legible.
const countsByGroup=new Map()
function countsFor(id){
  if(!countsByGroup.has(id))countsByGroup.set(id,dateList.map(t=>readYear(regions[id],t).members.size))
  return countsByGroup.get(id)
}
function changes(id,t){
  const r=regions[id]
  return r.joins[t]||r.exits?.[t]
}
function eventYear(t){
  return changes(region,t)||(comparing&&!fixedYear&&changes(against,t))
}
function milestone(direction,notes=false){
  const events=dateList.filter(t=>eventYear(t)||notes&&regions[region].notes?.[t])
  return direction>0?events.find(t=>t>year)??through:events.findLast(t=>t<year)??start
}
function dateLabel(t,el){
  const a=countsFor(region)[t-start]
  const b=comparing?countsFor(against)[(fixedYear||t)-start]:0
  const label=comparing?a+" vs "+b+" members":a+" members"
  el.innerHTML="<strong>"+t+"</strong><em>·</em>"+label
  el.style.setProperty("--date",percent(t))
  if(el.id==="dateReadout")scrub.setAttribute("aria-valuetext",t+", "+label)
}
function makeTicks(){
  scrub.min=start; scrub.max=through
  ruler.setAttribute("aria-label",start+"–"+through)
  $("ticks").innerHTML=dateList.map(y=>'<div class="tick'+(y%10===0?' decade':'')+(y===through?' end':'')+'" style="left:'+percent(y)+'">'+(y%10===0||y===through?'<span>'+y+'</span>':'')+'</div>').join("")
}
function drawTrace(){
  const span=through-start,a=countsFor(region)
  const b=!comparing?[]:fixedYear?a.map(()=>pair.right.members.size):countsFor(against)
  const peak=Math.max(...a,...b)
  const level=n=>100-100*n/peak
  const steps=values=>'M0 100'+values.map((n,i)=>n===values[i-1]?'':'H'+i+'V'+level(n)).join('')+'H'+span
  const path=steps(a)
  const dots=dateList.map((t,i)=>{
    const entered=changes(region,t),lost=regions[region].exits?.[t]
    if(!entered)return ""
    const kind=lost?(regions[region].joins[t]?" out mixed":" out"):""
    return '<i class="point'+kind+'" data-year="'+t+'" style="left:'+percent(t)+';top:'+level(a[i])+'%"></i>'
  }).join('')
  const stroke='stroke-linejoin="round" stroke-width="1.8" vector-effect="non-scaling-stroke" fill="none"'
  $("trace").innerHTML='<svg viewBox="0 0 '+span+' 100" preserveAspectRatio="none">'+
    '<defs><clipPath id="progressClip"><rect id="traceMask" x="-1" y="-10" height="120"/></clipPath></defs>'+
    ['#abbfd8','#2959d9'].map((color,i)=>'<g '+(i?'clip-path="url(#progressClip)"':'')+'><path d="'+path+'V100Z" fill="'+color+'" opacity=".14"/><path d="'+path+'" stroke="'+color+'" '+stroke+'/></g>').join('')+
    (comparing?'<path stroke="#087d79" stroke-dasharray="4 3" d="'+steps(b)+'" '+stroke+'/>':'')+
    '</svg><span class="line"></span>'+dots
}
function paintRuler(){
  scrub.value=year
  const key=[region,comparing&&against,comparing&&fixedYear].join("-")
  if($("trace").dataset.series!==key){
    drawTrace()
    $("trace").dataset.series=key
  }
  $("traceMask").setAttribute("width",year-start+1)
  $("trace").querySelector(".today")?.classList.remove("today")
  $("trace").querySelector('[data-year="'+year+'"]')?.classList.add("today")
  ruler.style.setProperty("--progress",percent(year))
  dateLabel(year,$("dateReadout"))
  for(const [i,tick] of [...$("ticks").children].entries())tick.classList.toggle("past",start+i<=year)
  $("prev").disabled=year===start
  $("next").disabled=year===through
  $("preview").hidden=true
}
function timelineHover(e){
  const rect=ruler.getBoundingClientRect()
  const t=Math.round(start+(e.clientX-rect.left)/rect.width*(through-start))
  $("preview").hidden=e.pointerType!=="mouse"||t<start||t>through||t===year||!!e.buttons
  if(!$("preview").hidden)dateLabel(t,$("preview"))
}
