let comparing=false,against="Schengen",secondYear=0,pair
const pairKinds=["primary","both","secondary"]
function makePair(snapshot,year){
  const t=secondYear||year,right=readYear(regions[against],t)
  const a=[...snapshot.members.keys()],b=[...right.members.keys()]
  const captions=region===against?[year,t]:[region,against]
  return {
    year:t,right,
    both:a.filter(c=>right.members.has(c)).sort(byName),
    primary:a.filter(c=>!right.members.has(c)).sort(byName),
    secondary:b.filter(c=>!snapshot.members.has(c)).sort(byName),
    bothText:"in both",primaryText:captions[0]+" only",secondaryText:captions[1]+" only"
  }
}
function pairState(c,left=snapshot,t1=year,other=pair){
  // Germany counts as one member across reunification. When comparing
  // across 1990 the eastern territory reflects the year of each map.
  const inside=(snapshot,t)=>{
    if(c==="DDR"||c==="WBER"||c==="SAAR")return t>=(c==="SAAR"?1957:1990)&&snapshot.members.has("DEU")
    return snapshot.members.has(c)
  }
  const a=inside(left,t1),b=inside(other.right,other.year)
  return a&&b?"both":a?"primary":b?"secondary":"other"
}
function pairStatus(c){
  if(c==="DDR"&&year!==pair.year&&Math.max(year,pair.year)>=1990)return "Part of Germany from 1990"
  return pairState(c)==="both"?"In both":pair[pairState(c)+"Text"]||"Outside both"
}
function selectRegion(id,side){
  stop()
  selectSide(side)
  if(side)against=id
  else region=id
  if(comparing&&region===against&&!secondYear){
    // Choosing the same group implies a comparison over time. Step the
    // newly selected side back, keeping the other side exactly as it was.
    const previous=year===start?start+1:year-1
    secondYear=side?previous:year
    if(!side)year=previous
  }
  render()
}
function setMode(){
  $("atlas").classList.toggle("comparing",comparing)
  $("compare").setAttribute("aria-pressed",comparing)
  $("picker").setAttribute("aria-label",comparing?"First group":"Region")
  $("pair").hidden=$("pairTitle").hidden=$("differences").hidden=!comparing
  $("linkYears").hidden=$("laneB").hidden=!comparing
  $("counts").hidden=$("event").hidden=$("regionName").hidden=$("year").hidden=comparing
  $("atlas").classList.toggle("borderless",!showBorders)
  $("borders").setAttribute("aria-checked",showBorders)
  if(comparing){
    $("lane").prepend($("picker"))
    $("totals").hidden=$("comparison").hidden=true
    $("story").classList.remove("busy","long")
  }else{
    $("mast").querySelector("h1").after($("picker"))
  }
  selectSide(0)
  clearTip();closeRanking()
}
function pairRoster(kind){
  if(!kind)return
  const dialog=$("roster")
  dialog.querySelector("h2").textContent=pair[kind+"Text"]+" · "+pair[kind].length
  dialog.querySelector(".copy").innerHTML=pair[kind].map(c=>
    '<button data-code="'+c+'" class="rosterItem">'+flag(c)+nameOf(c)+'</button>').join("")
  showDialog(dialog)
}
function initPair(){
  $("history").onclick=openHistory
  $("compare").onclick=()=>{
    stop()
    comparing=!comparing
    if(comparing&&region===against&&!secondYear)against=region==="EU"?"Schengen":"EU"
    setMode()
    render();fit()
  }
  $("linkYears").onclick=()=>{
    stop()
    if(secondYear){
      year=sideYear(activeSide)
      secondYear=0
    }else secondYear=year
    render();fit()
  }
  $("key").onclick=e=>pairRoster(e.target.closest("button")?.dataset.kind)
  $("differences").onclick=e=>{
    const button=e.target.closest("button")
    if(button?.dataset.code)locate(button.dataset.code)
    else pairRoster(button?.dataset.kind)
  }
}
function observedNote(id,row,t){
  if(!row)return ""
  if(id==="pop"&&t>=2024)return "proj."
  if(id==="gdp")return row.gdpYear||(row.gdp&&t<1960?"est.":"")
  if(id==="personnel")return row.personnelYear?row.personnelYear+" est.":t===2025?"est.":t===2014?"new series":""
  return ""
}
function comparisonTable(code){
  const sides=[[region,year,snapshot],[against,pair.year,pair.right]]
  const cols=sides.map(([id,t,set])=>{
    const row=data.totals[id][t]
    const figure=code?countryFigures(code,id,t,set).figures:null
    const get=metric=>{
      if(metric==="members")return set.members.size
      const value=code?figure[metric]?.value:row?.[metric]
      if(value==null)return "—"
      const note=code?figure[metric].note:observedNote(metric,row,t)
      return (note?'<small>'+note+'</small> ':"")+(code?rankAmount(metric,{value}):totalText(metric,value).replace(" km²",""))
    }
    return {get,head:id+" "+t}
  })
  const titles={...(code?{}:{members:"Members"}),pop:"Population",gdp:"Real GDP",land:"Land km²"}
  if(region==="NATO"&&against==="NATO")titles.personnel="Personnel"
  const header='<tr><th></th>'+cols.map((c,i)=>'<th scope="col" class="'+(i?"secondary":"primary")+'">'+(secondYear?c.head:sides[i][0])+'</th>').join("")+'</tr>'
  return header+Object.entries(titles).map(([m,title])=>'<tr><th scope="row">'+title+'</th>'+
    cols.map(c=>'<td>'+c.get(m)+'</td>').join("")+'</tr>').join("")
}
function paintPair(){
  $("linkYears").setAttribute("aria-checked",!secondYear)
  $("linkYears").title=secondYear?"Use the selected year for both timelines":"Set each year independently"
  $("atlas").classList.toggle("independent",!!secondYear)
  const label=(id,kind,t)=>'<span class="'+kind+'"><i class="swatch '+kind+'"></i>'+id+'</span>'+(secondYear?'<strong>'+t+'</strong>':'')
  $("pairTitle").innerHTML='<div>'+label(region,"primary",year)+'</div><div>'+label(against,"secondary",pair.year)+'</div>'+
    (secondYear?'':'<strong>'+year+'</strong>')
  $("pairTotals").innerHTML=comparisonTable()
  const total=pair.both.length+pair.primary.length+pair.secondary.length
  $("overlap").innerHTML=pairKinds.map(k=>'<i class="'+k+'" style="width:'+100*pair[k].length/(total||1)+'%"></i>').join("")
  $("key").innerHTML=pairKinds.map(k=>'<button data-kind="'+k+'" '+(pair[k].length?'':'disabled')+'><i class="swatch '+k+'"></i><b>'+
    pair[k].length+'</b>'+pair[k+"Text"]+'</button>').join("")
  const different=pair.primary.length+pair.secondary.length
  const columns=pair.primary.length&&pair.secondary.length?1:2
  const space=$("timeline").offsetTop-$("summary").getBoundingClientRect().bottom
  const rowHeight=parseFloat(getComputedStyle($("differences")).getPropertyValue("--row"))
  const rows=Math.max(2,Math.min(8,Math.floor((space-68)/rowHeight)))
  const column=key=>{
    const countries=pair[key]
    if(!countries.length)return ""
    const capacity=mobile.matches?(innerWidth<375?3:4)*columns:rows*columns
    const max=countries.length>capacity?capacity-1:capacity
    const buttons=countries.slice(0,max).map(c=>'<button data-code="'+c+'" aria-label="Locate '+nameOf(c)+'">'+flag(c)+
      '<span>'+nameOf(c)+'</span></button>').join("")
    const more=countries.length>max?'<button data-kind="'+key+'" class="more" aria-label="Show all '+pair[key+"Text"]+' countries">+'+(countries.length-max)+' more</button>':""
    return '<div class="'+key+'"><h3>'+pair[key+"Text"]+'</h3>'+buttons+more+'</div>'
  }
  $("differences").innerHTML=different?column("primary")+column("secondary"):
    '<p>'+(total?"Identical membership":"Neither group has members yet")+'</p>'
  const text=region+" "+year+" vs "+against+" "+pair.year+". "+pairKinds.map(k=>pair[k].length+" "+pair[k+"Text"].toLowerCase()).join(", ")
  area.setAttribute("aria-label",text)
  $("announcement").textContent=text
}
function paintPairTip(code){
  if(code==="DEU"&&splitMap()&&Math.max(year,pair.year)>=1990)$("tipTitle").innerHTML=flag(code)+"Germany"
  $("tipYear").textContent=secondYear?year+" / "+pair.year:year
  $("tipShare").textContent=code==="DEU"&&splitMap()&&Math.max(year,pair.year)>=1990?"West until 1990":""
  if(secondYear&&year!==pair.year){
    $("tipRows").innerHTML=comparisonTable(code)
    return
  }
  // With linked years, show the value once and the member's share on each side.
  const a=countryFigures(code),b=countryFigures(code,against,pair.year,pair.right)
  const figures=a.totals?{...b.figures,...a.figures}:{...a.figures,...b.figures}
  const share=(set,id)=>set?.totals?.[id]&&set.figures[id]?.value!=null?percentText(set.figures[id].value/set.totals[id]*100):"—"
  const row=(id,f,left,right)=>{
    const value=f.value==null?"—":rankAmount(id,f)+(id==="land"?" km²":"")
    return '<tr><th scope="row">'+metrics[id]+(f.note&&f.value!=null?' <small>'+f.note+'</small>':'')+'</th><td>'+value+'</td>'+
      '<td class="primary">'+share(left,id)+'</td><td class="secondary">'+share(right,id)+'</td></tr>'
  }
  $("tipRows").innerHTML='<tr><th colspan="2"></th><th class="primary" scope="col">% '+region+'</th><th class="secondary" scope="col">% '+against+'</th></tr>'+
    Object.entries(figures).map(([id,f])=>{
      // Some groups have complete GDP totals through a different year.
      // Keep each percentage next to the figure used for its denominator.
      if(id==="gdp"&&a.totals&&b.totals&&a.totals.gdpYear!==b.totals.gdpYear){
        const observed=set=>({...set.figures.gdp,note:set.totals.gdpYear||year})
        return row(id,observed(a),a,null)+row(id,observed(b),null,b)
      }
      return row(id,f,a,b)
    }).join("")
}
function paintHistory(code,fix){
  const list=$("history")
  list.hidden=!fix||comparing
  if(list.hidden)return
  const entries=[]
  for(const [id,r] of Object.entries(regions)){
    const t=Object.keys(r.joins).find(t=>words(r.joins[t]).includes(code))
    const exit=Object.keys(r.exits||{}).find(t=>words(r.exits[t]).includes(code))
    if(t)entries.push({id,t,exit})
  }
  list.hidden=!entries.length
  list.innerHTML=entries.sort((a,b)=>a.t-b.t).map(({id,t,exit})=>
    '<button data-group="'+id+'" class="'+(id===region?'active':'')+'" aria-label="'+id+', joined in '+t+(exit?', left in '+exit:'')+'"><b>'+id+'</b>'+
    t+(exit?"–"+exit:"")+'</button>').join("")
}
function positionActions(){
  if(mobile.matches)$("timeline").append($("compare"))
  else $("borders").before($("compare"))
}
function openHistory(e){
  const id=e.target.closest("button")?.dataset.group
  if(!id)return
  const t=Object.keys(regions[id].joins).find(t=>words(regions[id].joins[t]).includes(focused))
  region=id
  go(+t)
}
