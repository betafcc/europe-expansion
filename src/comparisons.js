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
// Members use the exact observation years and series behind the sidebar.
// In particular, NATO and Correlates of War define personnel differently.
function countryFigures(code,id=region,t=year,set=snapshot){
  const world=data.world
  const totals=set.members.has(code)?data.totals[id][t]:null
  const iso=code==="KOS"?"OWID_KOS":code
  const gdpCode=code==="KOS"?"XKX":code
  const gdpYear=totals?.gdpYear??Math.min(t,2025)
  const output=world.gdp[gdpYear]||world.earlyGDP[gdpYear]
  const figures={
    pop:{value:code==="DEU"&&t===1949?null:world.pop[t][iso],note:t>=2024?"proj.":""},
    gdp:{value:output?.[gdpCode],note:gdpYear<t?gdpYear:t<1960?"est.":""},
    land:{value:world.land[t<1990?"split":"united"][code]}
  }
  if(id==="NATO"){
    const observed=totals?.personnelYear??t
    const ally=totals&&observed>=2014
    const serviceCode=code==="DDR"?"OWID_GDR":iso
    // Historical records under these codes describe larger predecessor states.
    const combined=code==="RUS"&&t<=1991||code==="SRB"&&t<=2006
    figures.personnel={
      value:ally?world.natoPersonnel[observed][code]:combined?null:world.personnel[t]?.[serviceCode],
      note:ally&&observed===2025?(observed<t?observed+" ":"")+"est.":""
    }
  }
  return {figures,totals}
}
function paintCountryFigures(code){
  const {figures,totals}=countryFigures(code)
  $("tipYear").textContent=year
  $("tipShare").textContent=totals?"% of "+region:""
  $("tipRows").innerHTML=Object.entries(figures).map(([id,{value,note}])=>{
    const available=value!=null
    const amount=!available?"—":id==="land"?value.toLocaleString("en-US")+" km²":
      id==="personnel"?value.toLocaleString("en-US"):rankAmount(id,{value})
    const hint=available&&note?' <small>'+note+'</small>':""
    const share=available&&totals?.[id]?percentText(value/totals[id]*100):"—"
    return '<tr data-metric="'+id+'"><th scope="row">'+metrics[id]+hint+'</th><td>'+amount+'</td>'+
      (totals?'<td class="tipPercent">'+share+'</td>':"")+'</tr>'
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
function rankWorld(id,row){
  const sourceYear=row[id+"Year"]||year
  const key=id==="land"?(year<1990?"split":"united"):sourceYear
  const source=data.world[id][key]
  if(!source||row[id]==null)return null
  const group={code:region,name:region,value:row[id],group:true}
  const entries=[group]
  for(const [code,value] of Object.entries(source)){
    if(code==="world"||snapshot.members.has(code))continue
    let name=data.world.names[code]
    if(code==="DEU"&&year<1990&&(id!=="pop"||year>=1950))name="West Germany"
    if(id==="personnel"&&code==="RUS"&&year<=1991)name="USSR"
    entries.push({code,name,value})
  }
  const total=source.world??entries.reduce((sum,e)=>sum+e.value,0)
  entries.sort((a,b)=>b.value-a.value)
  entries.forEach((e,i)=>{
    e.rank=i&&entries[i-1].value===e.value?entries[i-1].rank:i+1
    e.share=e.value/total*100
  })
  // Largest on the right, with a place reserved for the bloc at any rank.
  const leaders=entries.filter(e=>!e.group).slice(0,7)
  const segments=[...leaders,group].sort((a,b)=>b.value-a.value)
  const rest=100-segments.reduce((sum,e)=>sum+e.share,0)
  return {sourceYear,entries,group,total,segments,rest}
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
    '<i data-key="'+entry.code+'" class="'+(entry.group?'selected':'peer')+'" style="width:'+entry.share+'%;--tone:'+i+'"></i>').join("")+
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
  paintEntrants(row)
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
  const id=rankedMetric,{entries,total,sourceYear,rest}=rankings[id]
  const list=$("rankRows"),panel=$("ranking")
  $("rankTitle").textContent=metrics[id]+" · "+sourceYear
  const unit=id==="land"?" km²":id==="gdp"?" in 2015 US dollars":""
  $("rankTotal").textContent=(id==="personnel"?"Reporting countries · ":"World · ")+amount(id,total)+unit
  $("rankFoot").classList.remove("active")
  const restLabel=id==="personnel"?"Other countries":"Rest of world"
  $("rankFoot").textContent=restLabel+" "+percentText(rest)+" · "+region+" includes "+snapshot.members.size+" members"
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
  $("worldLens").onclick=()=>selectBars(false)
  $("newLens").onclick=()=>selectBars(true)
  for(const id of Object.keys(metrics)){
    const metric=$(id)
    metric.insertAdjacentHTML("beforeend",'<dd class="change"></dd><dd class="distribution">'+
      '<button class="share" aria-expanded="false" aria-controls="ranking"><span class="stack"></span><b></b></button>'+
      '<span class="unavailable" hidden></span><span class="cohort" role="img"><span class="stack"><i></i></span><b></b></span></dd>')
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

// Compare the joining countries with the whole group using the same
// observation year for both, independently of navigation-based deltas.
let newShares=false
function entrantValues(set=snapshot,t=year){
  const values=set.joined.map(c=>countryFigures(c,region,t,set).figures)
  return Object.fromEntries(Object.keys(metrics).map(id=>{
    const numbers=values.map(f=>f[id]?.value)
    return [id,numbers.every(Number.isFinite)?numbers.reduce((a,b)=>a+b,0):null]
  }))
}
function entrantPopulation(){
  const v=entrantValues().pop
  return (v<1e6?compact(v):(v/1e6).toFixed(1)+"M")+" people"+(year>=2024?" (proj.)":"")
}
function selectBars(newMembers){
  newShares=newMembers
  if(newMembers)closeRanking()
  $("summary").classList.toggle("newmode",newShares)
  $("worldLens").setAttribute("aria-pressed",!newShares)
  $("newLens").setAttribute("aria-pressed",newShares)
}
function paintEntrants(row){
  const n=snapshot.joined.length,possible=n>0&&n<snapshot.members.size
  $("worldLens").disabled=$("newLens").hidden=!possible
  selectBars(possible&&newShares)
  if(!possible)return
  $("newLens").querySelector("span").textContent=n+(n===1?" new member":" new members")
  $("newLens").setAttribute("aria-label","New members’ share of "+region+" totals")
  const parts=entrantValues()
  for(const id of Object.keys(metrics)){
    const el=$(id).querySelector(".cohort"),available=row[id]&&parts[id]!=null
    const share=available?100*parts[id]/row[id]:0
    el.querySelector("i").style.width=share+"%"
    el.querySelector("i").hidden=!share
    el.querySelector("b").textContent=available?percentText(share):"—"
    el.setAttribute("aria-label","New members’ share of "+region+" "+metrics[id]+", "+el.querySelector("b").textContent)
  }
}
