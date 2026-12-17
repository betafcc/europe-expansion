"use strict";
const metrics={pop:"Population",gdp:"Real GDP",land:"Land area",personnel:"Personnel"}
let currentView,previousView,dragOrigin
const rankings={}
let rankedMetric,rankPinned=false,rankTimer

function compact(n){
  const [scale,unit]=[[1e12,"T"],[1e9,"B"],[1e6,"M"],[1e3,"K"],[1,""]].find(([v])=>n>=v)||[1,""]
  const value=n/scale
  return Number(value.toFixed(value>=100?0:value>=10?1:2))+unit
}
function amount(id,n){
  return id==="gdp"?"$"+compact(n*1e6):compact(n)
}
function percentText(p){
  if(p>0&&p<.01)return "<0.01%"
  return Number(p.toFixed(p>=100?0:p>=1?1:2))+"%"
}
function totalText(id,n){
  const millions=n=>n>=1e8?(Math.round(n/1e5)/10).toFixed(1):(Math.round(n/1e4)/100).toFixed(2)
  if(id==="gdp")return n?n>=1e6?"$"+millions(n)+"T":"$"+Math.round(n/1e3)+"B":"From 1950"
  if(id==="land"&&n<1e6)return Math.round(n/1000)+"K km²"
  return millions(n)+"M"+(id==="land"?" km²":"")
}
function rankAmount(id,e){
  if(e.group||e.value>=1e6&&e.value<1e9)return totalText(id,e.value).replace(" km²","")
  return amount(id,e.value)
}
function observationCode(id,code){
  if(code==="KOS")return id==="gdp"?"XKX":"OWID_KOS"
  if(id==="personnel"&&code==="DDR")return "OWID_GDR"
  return code
}
function reportingStates(id,t){
  // Correlates of War records the Soviet and Yugoslav forces in January
  // 1991, and those of Serbia and Montenegro together in January 2006.
  return getHistoricalStates(id==="personnel"&&(t===1991||t===2006)?t-1:t)
}
// COW already reports the entire state under one identifier.
const forceCodes={SUN:"RUS",CSK:"OWID_CZS",YUG:"SRB",SCG:"SRB",SRK:"SRB"}
function stateValue({code,parts},id,t,source){
  if(!source)return null
  if(id==="personnel")return source[forceCodes[code]]??null
  // OWID's historical population series, OWID_YGS, 1949. There is no
  // separate observation for Kosovo until the UN series starts in 1950.
  if(id==="pop"&&t===1949&&code==="YUG")return 16040000
  let total=0
  for(const part of parts){
    // The FAO land table has one footprint under Serbia, none for Kosovo.
    if(id==="land"&&part==="KOS"&&parts.includes("SRB"))continue
    const value=source[observationCode(id,part)]
    if(!Number.isFinite(value))return null
    total+=value
  }
  return total
}
// Members use the exact observation years and series behind the sidebar.
// In particular, NATO and Correlates of War define personnel differently.
function countryFigures(code,id=region,t=year,set=snapshot){
  const world=data.world
  const totals=set.members.has(code)?data.totals[id][t]:null
  // Compare can use a smaller successor's borders on both sides of a split.
  const parts=data.historicalParts[code]
  const read=(metric,source)=>parts?stateValue({code,parts},metric,t,source):source?.[observationCode(metric,code)]
  const gdpYear=totals?.gdpYear??Math.min(t,2025)
  const output=world.gdp[gdpYear]||world.earlyGDP[gdpYear]
  const figures={
    pop:{value:code==="DEU"&&t===1949?null:read("pop",world.pop[t]),note:t>=2024?"proj.":""},
    gdp:{value:read("gdp",output),note:gdpYear<t?gdpYear:t<1960?"est.":""},
    land:{value:read("land",world.land[t<1990?"split":"united"])}
  }
  if(id==="NATO"){
    const observed=totals?.personnelYear??t
    const ally=totals&&observed>=2014
    const reporting=reportingStates("personnel",t)
    // A whole force cannot be assigned to one successor on a split map.
    const combined=parts?!reporting.some(s=>s.code===code):reporting.some(s=>s.parts.includes(code))
    figures.personnel={
      value:ally?world.natoPersonnel[observed][code]:combined?null:read("personnel",world.personnel[t]),
      note:ally&&observed===2025?(observed<t?observed+" ":"")+"est.":""
    }
  }
  return {figures,totals}
}
function paintCountryFigures(code){
  const {figures,totals}=countryFigures(code)
  const members=totals?[...snapshot.members.keys()].map(c=>countryFigures(c).figures):[]
  $("tipYear").textContent=year
  $("tipShare").textContent=totals?region+" share · Rank":""
  $("tipRows").innerHTML=Object.entries(figures).map(([id,{value,note}])=>{
    const available=Number.isFinite(value)
    const amount=!available?"—":id==="land"?value.toLocaleString("en-US")+" km²":
      id==="personnel"?value.toLocaleString("en-US"):rankAmount(id,{value})
    const hint=available&&note?' <small>'+note+'</small>':""
    const row='<tr data-metric="'+id+'"><th scope="row">'+metrics[id]+hint+'</th><td>'+amount+'</td>'
    if(!totals)return row+'</tr>'
    const share=available&&totals[id]?percentText(value/totals[id]*100):"—"
    // Count only larger raw values, so ties share a rank and missing data is excluded.
    const values=members.map(member=>member[id].value).filter(Number.isFinite)
    const rank=available?1+values.filter(n=>n>value).length:null
    const label=rank?"Rank "+rank+" of "+values.length+" in "+region:"Rank unavailable"
    return row+'<td class="tipPercent">'+share+'</td><td class="tipRank" aria-label="'+label+'">'+
      (rank?"#"+rank:"—")+'</td></tr>'
  }).join("")
}
function showChange(el,id,n){
  const before=previousView?.row?.[id]
  const breakInSeries=id==="personnel"&&before&&(previousView.year<2014)!==(year<2014)
  el.className="change"
  el.replaceChildren()
  if(!n||!before)return
  if(breakInSeries){
    el.textContent="—"
    return
  }
  const diff=n-before
  if(!diff){
    el.textContent="No change"
    return
  }
  const sign=diff>0?"+":"−"
  el.classList.add(diff>0?"gain":"loss")
  const ratio=document.createElement("span")
  const pct=Math.abs(diff)/before*100
  ratio.textContent="("+sign+(pct<.01?Number(pct.toPrecision(1))+"%":percentText(pct))+")"
  el.append(sign+amount(id,Math.abs(diff))+" ",ratio)
}

// The selected members occupy exactly one place. Keep the published world
// total as the denominator, including output not broken down by country.
function rankWorld(id,row,bloc=region,t=year,members=snapshot.members){
  const sourceYear=row[id+"Year"]||t
  const key=id==="land"?(t<1990?"split":"united"):sourceYear
  const source=data.world[id][key]
  if(!source||row[id]==null)return null
  const group={code:bloc,name:bloc,value:row[id],group:true}
  const entries=[group]
  const missing=[]
  const used=new Set(["world",...members.keys()])
  for(const state of reportingStates(id,t)){
    const {code,name,parts}=state
    if(parts.some(part=>members.has(part)))continue
    for(const part of parts)used.add(observationCode(id,part))
    if(id==="personnel")used.add(forceCodes[code])
    if(members.has(code))continue
    const value=stateValue(state,id,t,source)
    if(value==null)missing.push(name)
    else entries.push({code,name,value})
  }
  for(const [code,value] of Object.entries(source)){
    if(used.has(code))continue
    let name=data.world.names[code]
    if(code==="DEU"&&t<1990&&(id!=="pop"||t>=1950))name="West Germany"
    if(code==="MKD"&&t<2019)name="Macedonia"
    entries.push({code,name,value})
  }
  const total=source.world??entries.reduce((sum,e)=>sum+e.value,0)
  entries.sort((a,b)=>b.value-a.value)
  entries.forEach((e,i)=>{
    e.rank=i&&entries[i-1].value===e.value?entries[i-1].rank:i+1
    e.share=e.value/total*100
  })
  // Keep the first eight entries and extend through the bloc. It sorts
  // first among ties, so its position from the right matches its rank.
  const segments=entries.slice(0,Math.max(8,group.rank))
  const rest=100-segments.reduce((sum,e)=>sum+e.share,0)
  return {sourceYear,entries,group,total,segments,rest,missing}
}
function paintShare(metric,id,ranking){
  const button=metric.querySelector(".share")
  const gap=metric.querySelector(".unavailable")
  button.hidden=!ranking
  gap.hidden=!!ranking
  if(!ranking){
    gap.textContent=id==="personnel"?"World data through 2022":"World data from 1960"
    return
  }
  const {group,segments,sourceYear}=ranking
  const share=percentText(group.share)
  const coverage=id==="personnel"?" of reporting countries":" of world total"
  button.setAttribute("aria-label",metrics[id]+", "+sourceYear+". "+region+" "+share+coverage+", rank "+group.rank+". Show ranking")
  button.querySelector("b").textContent=(id==="personnel"?"≈":"")+share
  const track=button.querySelector(".stack")
  track.innerHTML=segments.map((entry,i)=>
    '<i data-key="'+entry.code+'" class="'+(entry.group?'selected':'peer')+'" style="width:'+entry.share+'%;--tone:'+Math.min(i,7)+'"></i>').join("")+
    '<i class="rest" data-key="rest"></i>'
}
function paintTotals(){
  const row=data.totals[region][year]
  if(!currentView||currentView.region!==region||currentView.year!==year){
    previousView=dragOrigin||currentView||{region,year:year-1,row:data.totals[region][year-1]}
    currentView={region,year,row}
  }
  $("totals").hidden=$("comparison").hidden=!row
  if(!row){closeRanking();return ""}
  const compare=previousView.row?"vs "+previousView.region+" "+previousView.year:""
  $("baseline").textContent=compare
  const notes=Object.fromEntries(Object.keys(metrics).map(id=>[id,observedNote(id,row,year)]))
  const summary=[compare]
  for(const [id,title] of Object.entries(metrics)){
    const metric=$(id)
    metric.hidden=id==="personnel"&&region!=="NATO"
    if(metric.hidden){rankings[id]=null;continue}
    const value=totalText(id,row[id])
    metric.querySelector("dd").textContent=value
    const hint=metric.querySelector("small")
    if(hint)hint.textContent=notes[id]
    const change=metric.querySelector(".change")
    showChange(change,id,row[id])
    rankings[id]=rankWorld(id,row)
    paintShare(metric,id,rankings[id])
    summary.push([title,value,notes[id],change.textContent].filter(Boolean).join(" "))
  }
  if(rankedMetric){
    if(rankings[rankedMetric])drawRanking()
    else closeRanking()
  }
  return summary.join(". ")
}

function positionRanking(){
  const panel=$("ranking"),bar=$(rankedMetric).querySelector(".share")
  const bounds=bar.getBoundingClientRect(),atlas=$("atlas").getBoundingClientRect()
  const top=$("mast").offsetTop+$("mast").offsetHeight+8
  const bottom=$("timeline").offsetTop-8
  panel.style.maxHeight=bottom-top+"px"
  const x=mobile.matches?(atlas.width-panel.offsetWidth)/2:bounds.right-atlas.left+10
  const y=mobile.matches?$("summary").offsetTop+$("summary").offsetHeight+6:
    bounds.top-atlas.top-panel.offsetHeight*.35
  panel.style.left=x+"px"
  panel.style.top=Math.max(top,Math.min(y,bottom-panel.offsetHeight))+"px"
}
function drawRanking(){
  const id=rankedMetric,{entries,total,sourceYear,rest,missing}=rankings[id]
  const list=$("rankRows"),panel=$("ranking")
  $("rankTitle").textContent=metrics[id]+" · "+sourceYear
  const unit=id==="land"?" km²":id==="gdp"?" in 2015 US dollars":""
  $("rankTotal").textContent=(id==="personnel"?"Reporting countries · ":"World · ")+amount(id,total)+unit
  $("rankFoot").classList.remove("active")
  const restLabel=id==="personnel"?"Other countries":"Rest of world"
  $("rankFoot").textContent=restLabel+" "+percentText(rest)+" · "+region+" includes "+snapshot.members.size+" members"
  if(missing.length)$("rankFoot").append(document.createElement("br"),"No complete data for "+missing.join(", "))
  list.innerHTML=entries.map(e=>
    '<li data-key="'+e.code+'" class="'+(e.group?'selected':'')+'"><span>'+e.rank+'</span><strong>'+e.name+
    '</strong><span>'+rankAmount(id,e)+'</span><b>'+percentText(e.share)+'</b></li>').join("")
  list.scrollTop=0
  panel.hidden=false
  positionRanking()
}
function closeRanking(restore=false){
  clearTimeout(rankTimer)
  if(!rankedMetric)return
  const bar=$(rankedMetric).querySelector(".share")
  const refocus=restore&&document.activeElement?.closest("#ranking")
  bar.setAttribute("aria-expanded","false")
  bar.querySelector(".active")?.classList.remove("active")
  $("ranking").hidden=true
  if(rankPinned)syncView()
  rankedMetric=null;rankPinned=false
  if(refocus)bar.focus({preventScroll:true})
}
function openRanking(id,pin=false){
  clearTimeout(rankTimer)
  if(id!==rankedMetric){
    closeRanking()
    clearTip()
    rankedMetric=id
    $(id).querySelector(".share").setAttribute("aria-expanded","true")
    drawRanking()
  }
  rankPinned=pin||rankPinned
  if(pin)syncView()
}
function leaveRanking(){
  if(!rankPinned)rankTimer=setTimeout(()=>closeRanking(),170)
}
function markSegment(key){
  if(!rankedMetric)return
  const track=$(rankedMetric).querySelector(".share")
  for(const container of [track,$("rankRows")]){
    container.querySelector(".active")?.classList.remove("active")
    if(key)container.querySelector('[data-key="'+key+'"]')?.classList.add("active")
  }
  $("rankFoot").classList.toggle("active",key==="rest")
}
function initComparisons(){
  const panel=$("ranking")
  for(const id of Object.keys(metrics)){
    const metric=$(id)
    metric.insertAdjacentHTML("beforeend",'<dd class="change"></dd><dd class="distribution">'+
      '<button class="share" aria-expanded="false" aria-controls="ranking"><span class="stack"></span><b></b></button>'+
      '<span class="unavailable" hidden></span></dd>')
    const bar=metric.querySelector("button")
    bar.onpointerover=e=>{
      if(e.pointerType==="mouse"&&!rankPinned)openRanking(id)
      if(rankedMetric===id)markSegment(e.target.dataset.key)
    }
    bar.onpointerleave=()=>{if(rankedMetric===id){markSegment();leaveRanking()}}
    bar.onclick=e=>{
      if(rankPinned&&rankedMetric===id)return closeRanking()
      openRanking(id,true)
      if(!e.detail)$("rankRows").focus({preventScroll:true})
    }
  }
  panel.onpointerenter=()=>{clearTimeout(rankTimer);clearTip()}
  panel.onpointerover=e=>markSegment(e.target.closest("li")?.dataset.key)
  panel.onpointerleave=()=>{markSegment();leaveRanking()}
  panel.querySelector(".close").onclick=()=>closeRanking(true)
  document.addEventListener("pointerdown",e=>{
    if(!e.target.closest(".share,#ranking"))closeRanking()
  })
  document.addEventListener("focusin",e=>{
    if(!e.target.closest(".share,#ranking"))closeRanking()
  })
}

function entrantPopulation(){
  const v=snapshot.joined.reduce((sum,c)=>sum+countryFigures(c).figures.pop.value,0)
  return (v<1e6?compact(v):(v/1e6).toFixed(1)+"M")+" people"+(year>=2024?" (proj.)":"")
}
