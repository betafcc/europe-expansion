// The address describes a settled view. Hover, playback and open menus are transient.
const viewKeys=["group","block","year","borders","vs","at","from","country","rank","zoom","x","y"]
const legacyView=hash=>/^#(?:group|year|vs|borders)=/.test(hash)
let urlTimer,urlQueued=false,lastWrite=-Infinity
function restoreView(){
  clearTimeout(urlTimer)
  stop()
  const url=new URL(location.href)
  const q=legacyView(url.hash)?new URLSearchParams(url.hash.slice(1)):url.searchParams
  const group=s=>Object.keys(regions).find(id=>id.toLowerCase()===s?.toLowerCase())
  const date=s=>/^\d{4}$/.test(s)&&+s>=start&&+s<=through?+s:0
  region=group(q.get("group")||q.get("block"))||"EU"
  year=date(q.get("year"))||2004
  showBorders=!/^(off|false|0)$/i.test(q.get("borders"))
  const other=group(q.get("vs"))
  comparing=!!other
  against=other||(region==="Schengen"?"EU":"Schengen")
  secondYear=comparing?date(q.get("at")):0
  currentView=previousView=dragOrigin=null
  scrubbing=false
  const [id,t]=(q.get("from")||"").split("-")
  const baseline=group(id)
  if(!comparing&&baseline&&date(t)){
    previousView={region:baseline,year:+t,row:data.totals[baseline][t]}
    currentView={region,year,row:data.totals[region][year]}
  }
  setMode()
  zoom=1;panX=panY=0
  render();fit()
  // Store offsets in projected map units, independent of screen size.
  const number=key=>Number.isFinite(+q.get(key))?+q.get(key):0
  zoom=Math.min(4,Math.max(1,number("zoom")))
  if(zoom>1){
    panX=number("x")*sx*zoom
    panY=number("y")*sy*zoom
    move()
  }
  const code=lookup(q.get("country")?.toUpperCase())
  const metric=q.get("rank")
  if(landByCode.has(code)&&(!inset.has(code)||!$("northAmerica").hasAttribute("hidden")))showCountry(code,true)
  else if(!comparing&&currentView.row&&Object.hasOwn(metrics,metric)&&rankings[metric])openRanking(metric,true)
  writeView()
}
function writeView(){
  clearTimeout(urlTimer)
  const url=new URL(location.href)
  if(legacyView(url.hash))url.hash=""
  const q=url.searchParams
  for(const key of viewKeys)q.delete(key)
  q.set("group",region)
  q.set("year",year)
  q.set("borders",showBorders?"on":"off")
  if(comparing){
    q.set("vs",against)
    if(secondYear)q.set("at",secondYear)
  }else if(previousView&&currentView.row&&(previousView.region!==region||previousView.year!==year-1)){
    q.set("from",previousView.region+"-"+previousView.year)
  }
  if(pinned)q.set("country",focused)
  if(rankPinned)q.set("rank",rankedMetric)
  if(zoom>1){
    q.set("zoom",+zoom.toFixed(4))
    q.set("x",+(panX/(sx*zoom)).toFixed(3))
    q.set("y",+(panY/(sy*zoom)).toFixed(3))
  }
  if(url.href===location.href)return
  try{
    history.replaceState(history.state,"",url)
    lastWrite=performance.now()
  }catch(error){
    // Some local-file browsers prohibit rewriting the search portion.
    if(error.name!=="SecurityError")throw error
    if(location.protocol==="file:"){
      const fallback=new URL(location.href)
      const state=new URLSearchParams()
      for(const key of viewKeys)if(q.has(key))state.set(key,q.get(key))
      fallback.hash=state.toString()
      if(fallback.href!==location.href){
        try{history.replaceState(history.state,"",fallback)}
        catch(e){if(e.name!=="SecurityError")throw e}
      }
    }
  }
}
function syncView(){
  if(urlQueued)return
  urlQueued=true
  queueMicrotask(()=>{
    urlQueued=false
    // Coalesce intermediate frames of a scrub without adding a browser
    // history entry for each tick. Always write the final selection.
    if(scrubbing&&performance.now()-lastWrite<120){
      clearTimeout(urlTimer)
      urlTimer=setTimeout(writeView,120)
    }else writeView()
  })
}
window.addEventListener("popstate",restoreView)
window.addEventListener("pagehide",writeView)
