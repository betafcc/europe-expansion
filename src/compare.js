let comparing=false,against="Schengen",fixedYear=0,pair
const pairKinds=["both","primary","secondary"]
function makePair(snapshot,year){
  const t=fixedYear||year,right=readYear(regions[against],t)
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
  const inside=(snapshot,t)=>c==="DDR"?t>=1990&&snapshot.members.has("DEU"):snapshot.members.has(c)
  const a=inside(left,t1),b=inside(other.right,other.year)
  return a&&b?"both":a?"primary":b?"secondary":"other"
}
function pairStatus(c){
  if(c==="DDR"&&year!==pair.year&&Math.max(year,pair.year)>=1990)return "Part of Germany from 1990"
  return pairState(c)==="both"?"In both":pair[pairState(c)+"Text"]||"Outside both"
}
function selectRegion(id){
  if(comparing&&!fixedYear&&id===against)against=region
  region=id
  go(year)
}
function setMode(){
  $("atlas").classList.toggle("comparing",comparing)
  $("compare").setAttribute("aria-pressed",comparing)
  $("compare").setAttribute("aria-label",comparing?"Return to Explore":"Compare memberships")
  $("compare").title=comparing?"Return to Explore":"Compare memberships"
  $("compare").querySelector("span").textContent=comparing?"Explore":"Compare"
  $("pair").hidden=!comparing
  $("borders").hidden=comparing
  $("counts").hidden=comparing
  $("atlas").classList.toggle("borderless",!showBorders&&!comparing)
  $("borders").setAttribute("aria-checked",showBorders)
  if(comparing){
    if(region===against&&!fixedYear)against=region==="EU"?"Schengen":"EU"
    $("totals").hidden=$("comparison").hidden=true
  }
  clearTip();closeRanking()
}
function initPair(){
  $("history").onclick=openHistory
  $("against").innerHTML=Object.keys(regions).map(id=>'<option>'+id+'</option>').join("")
  $("when").innerHTML='<option value="0">Same year</option>'+dateList.slice().reverse().map(t=>'<option>'+t+'</option>').join("")
  $("compare").onclick=()=>{
    stop()
    comparing=!comparing
    setMode()
    render();fit()
  }
  $("against").onchange=()=>{
    against=$("against").value
    if(against===region&&!fixedYear)fixedYear=year===start?start+1:year-1
    go(year)
  }
  $("when").onchange=()=>{
    fixedYear=+$("when").value
    if(!fixedYear&&region===against)against=region==="EU"?"Schengen":"EU"
    go(year)
  }
  $("key").onclick=e=>{
    const kind=e.target.closest("button")?.dataset.kind
    if(!kind)return
    const dialog=$("roster")
    dialog.querySelector("h2").textContent=pair[kind+"Text"]+" · "+pair[kind].length
    dialog.querySelector(".copy").innerHTML=pair[kind].map(c=>
      '<button data-code="'+c+'" class="rosterItem">'+flag(c)+nameOf(c)+'</button>').join("")
    showDialog(dialog)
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
  const header='<tr><th></th>'+cols.map(c=>'<th scope="col">'+c.head+'</th>').join("")+'</tr>'
  return header+Object.entries(titles).map(([m,title])=>'<tr><th scope="row">'+title+'</th>'+
    cols.map(c=>'<td>'+c.get(m)+'</td>').join("")+'</tr>').join("")
}
function paintPair(){
  $("against").value=against
  $("when").value=fixedYear
  $("when").options[0].disabled=region===against
  $("pairTotals").innerHTML=comparisonTable()
  const total=pair.both.length+pair.primary.length+pair.secondary.length
  $("overlap").innerHTML=pairKinds.map(k=>'<i class="'+k+'" style="width:'+100*pair[k].length/(total||1)+'%"></i>').join("")
  $("key").innerHTML=pairKinds.map(k=>'<button data-kind="'+k+'" '+(pair[k].length?'':'disabled')+'><i class="swatch '+k+'"></i><b>'+
    pair[k].length+'</b>'+pair[k+"Text"]+'</button>').join("")
  const unique=[...pair.primary,...pair.secondary]
  const n=unique.length
  $("joined").textContent=!total?"Neither group has members yet":!n?"Identical membership":
    n+(n===1?" country":" countries")+" in just one group"
  $("list").classList.toggle("many",n>2)
  $("list").innerHTML=unique.slice(0,10).map(c=>'<button data-code="'+c+'" aria-label="Locate '+nameOf(c)+'">'+flag(c)+
    '<span class="countryName">'+nameOf(c)+'</span></button>').join("")+(n>10?'<small>+'+(n-10)+'</small>':"")
  $("jump").hidden=true
  $("note").classList.remove("exitNote")
  $("note").textContent=""
  $("story").classList.toggle("busy",n>6)
  $("story").classList.remove("long")
  const text=region+" "+year+" vs "+against+" "+pair.year+". "+pairKinds.map(k=>pair[k].length+" "+pair[k+"Text"].toLowerCase()).join(", ")
  area.setAttribute("aria-label",text)
  $("announcement").textContent=text
}
function paintPairTip(code){
  if(code==="DEU"&&splitMap()&&Math.max(year,pair.year)>=1990)$("tipTitle").innerHTML=flag(code)+"Germany"
  $("tipYear").textContent=year
  $("tipShare").textContent=code==="DEU"&&splitMap()&&Math.max(year,pair.year)>=1990?"West until 1990":""
  $("tipRows").innerHTML=comparisonTable(code)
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
