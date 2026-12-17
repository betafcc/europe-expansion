const screenDialog=document.getElementById("presentation")
const stage=document.getElementById("stage").attachShadow({mode:"open"})
let wideFormat,screenTimer,screenDate,exportJob,toastTimer,ownsFullscreen=false
function notifyUser(text){
  clearTimeout(toastTimer)
  const toast=$("toast")
  const parent=screenDialog.open?screenDialog:document.body
  parent.append(toast)
  toast.textContent=text
  toast.hidden=false
  toastTimer=setTimeout(()=>toast.hidden=true,3700)
}
function restoreView(){
  const query=new URLSearchParams(location.hash.slice(1))
  const valid=t=>Number.isInteger(t)&&t>=start&&t<=through
  region=Object.hasOwn(regions,query.get("group"))?query.get("group"):"EU"
  year=valid(+query.get("year"))?+query.get("year"):2004
  comparing=Object.hasOwn(regions,query.get("vs"))
  against=comparing?query.get("vs"):"Schengen"
  fixedYear=valid(+query.get("at"))?+query.get("at"):0
  showBorders=query.get("borders")!=="off"
  newShares=query.get("bars")==="new"
  setMode()
}
async function copyView(){
  const query=new URLSearchParams({group:region,year:screenDate})
  if(comparing){
    query.set("vs",against)
    if(fixedYear)query.set("at",fixedYear)
  }
  if(!showBorders)query.set("borders","off")
  if(newShares)query.set("bars","new")
  const local=location.protocol==="file:"
  const url=new URL(location.href)
  url.hash=query.toString()
  const link=local?"#"+query:url.href
  try{
    await navigator.clipboard.writeText(link)
    notifyUser(local?"View fragment copied. Append it to a hosted copy of the HTML.":"Link copied")
  }catch{window.prompt("Copy this view",link)}
}
function chapters(){
  const first=comparing&&!fixedYear?Math.min(joinYear(regions[region]),joinYear(regions[against])):joinYear(regions[region])
  const milestones={EU:[1990,1993,2016],NATO:[1990],Euro:[2002],Schengen:[2024]}
  return dateList.filter(t=>t>=first&&(eventYear(t)||!comparing&&milestones[region]?.includes(t)||t===through))
}
function frameDuration(t){
  return (comparing?1850:region==="EU"&&t===2004?2800:regions[region].notes?.[t]?2150:1700)+(t===through?600:0)
}
function nextChapter(sign){
  const events=chapters()
  return sign===1?events.find(t=>t>screenDate)??through:events.findLast(t=>t<screenDate)??start
}
function drawFrame(t,rebuild=false){
  screenDate=t
  $("seek").value=t
  $("screenYear").textContent=t
  $("rewind").disabled=t===start
  $("advance").disabled=t===through
  if(rebuild||!stage.firstChild){
    const sheet='<style>:host{display:block}svg{display:block;width:100%;height:100%}</style>'
    stage.innerHTML=sheet+posterMarkup(t,wideFormat)
  }else{
    const art=stage.getElementById("art")
    art.innerHTML=plateContent(posterData(t),wideFormat)
    art.parentNode.setAttribute("aria-label",region+" "+t+(comparing?" vs "+against+" "+(fixedYear||t):""))
    if(!reduced.matches&&screenTimer){
      art.querySelector(".risePart")?.animate([{transform:"translateY(6px)"},{transform:"translateY(0px)"}],
        {duration:420,easing:"cubic-bezier(.21,.76,.22,1.12)"})
    }
  }
}
function setFormat(wide){
  wideFormat=wide
  $("wide").setAttribute("aria-pressed",wide)
  $("portrait").setAttribute("aria-pressed",!wide)
  drawFrame(screenDate,true)
}
let fadeTimer
function revealControls(){
  screenDialog.classList.remove("idle")
  clearTimeout(fadeTimer)
  if(screenTimer&&!reduced.matches)fadeTimer=setTimeout(()=>screenDialog.classList.add("idle"),2200)
}
function pauseScreen(){
  clearTimeout(screenTimer)
  screenTimer=0
  revealControls()
  screenDialog.classList.remove("running")
  $("screenPlay").setAttribute("aria-label","Play presentation")
}
function playScreen(restart=false){
  if(exportJob)return
  if(screenTimer&&!restart)return pauseScreen()
  pauseScreen()
  if(restart||screenDate===through||screenDate<chapters()[0])drawFrame(chapters()[0])
  screenDialog.classList.add("running")
  $("screenPlay").setAttribute("aria-label","Pause presentation")
  function advance(){
    drawFrame(nextChapter(1))
    if(screenDate===through)return pauseScreen()
    screenTimer=setTimeout(advance,frameDuration(screenDate))
  }
  screenTimer=setTimeout(advance,frameDuration(screenDate))
  revealControls()
}
function manualFrame(t){
  if(exportJob)return
  pauseScreen()
  drawFrame(Math.max(start,Math.min(through,t)))
}
function fileName(t){
  return "europe-expansion-"+region+"-"+t+(comparing?"-vs-"+against+"-"+(fixedYear||t):"")
}
function download(blob,name){
  if(!blob?.size)throw new Error("Empty export")
  const url=URL.createObjectURL(blob)
  const a=document.createElement("a")
  a.href=url;a.download=name
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
async function bitmap(t,wide,factor=1){
  const svg=posterMarkup(t,wide).replace(/width="(\d+)" height="(\d+)"/,
    (_,w,h)=>'width="'+w*factor+'" height="'+h*factor+'"')
  const url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}))
  try{
    const image=new Image()
    image.src=url
    await image.decode()
    return await createImageBitmap(image)
  }finally{URL.revokeObjectURL(url)}
}
async function saveImage(){
  pauseScreen()
  const t=screenDate,name=fileName(t)
  $("saveImage").disabled=true
  try{
    const image=await bitmap(t,wideFormat,2)
    const canvas=document.createElement("canvas")
    canvas.width=image.width;canvas.height=image.height
    canvas.getContext("2d").drawImage(image,0,0)
    image.close()
    download(await new Promise(resolve=>canvas.toBlob(resolve,"image/png")),name+".png")
  }catch(err){
    console.error(err)
    notifyUser("Couldn’t render the PNG in this browser.")
  }finally{$("saveImage").disabled=false}
}
function recordingType(){
  if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return
  return ["video/mp4;codecs=avc1.42E02A","video/webm;codecs=vp9","video/webm;codecs=vp8","video/mp4"]
    .find(type=>MediaRecorder.isTypeSupported(type))
}
function cancelFilm(){
  if(exportJob)exportJob.cancelled=true
}
async function saveFilm(){
  if(exportJob)return
  pauseScreen()
  const job=exportJob={cancelled:false}
  const dates=chapters(),type=recordingType(),wide=wideFormat
  const name=fileName(dates[0]+"-"+through)+(type.includes("mp4")?".mp4":".webm")
  const before=screenDate,frames=[],chunks=[]
  let stream,recorder
  const busy=$("exportStatus"),message=busy.querySelector("span")
  busy.hidden=false
  screenDialog.classList.add("recording")
  screenDialog.querySelector("header").inert=$("screenControls").inert=true
  $("cancelExport").focus()
  try{
    // Prepare all milestones before starting the recording clock so that
    // SVG decoding and slower devices never change the duration of a stop.
    for(const t of dates){
      message.textContent="Preparing "+t+"…"
      frames.push(await bitmap(t,wide))
      if(job.cancelled)return
    }
    const canvas=document.createElement("canvas")
    canvas.width=frames[0].width;canvas.height=frames[0].height
    const ctx=canvas.getContext("2d",{alpha:false})
    stream=canvas.captureStream(30)
    recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:6500000})
    const done=new Promise(resolve=>{
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      recorder.onerror=()=>{job.failed=true;job.cancelled=true}
      recorder.onstop=resolve
    })
    recorder.start()
    let last=0
    for(let i=0;i<frames.length&&!job.cancelled;i++){
      const duration=frameDuration(dates[i])
      const startTime=performance.now()
      drawFrame(dates[i])
      do{
        const elapsed=performance.now()-startTime
        const progress=Math.min(1,elapsed/350)
        const mix=reduced.matches||!i?1:progress*progress*(3-2*progress)
        ctx.globalAlpha=1
        if(mix<1)ctx.drawImage(frames[last],0,0)
        ctx.globalAlpha=mix
        ctx.drawImage(frames[i],0,0)
        message.textContent="Recording "+dates[i]+" · "+Math.min(100,Math.round((i+elapsed/duration)/dates.length*100))+"%"
        await new Promise(resolve=>setTimeout(resolve,32))
      }while(!job.cancelled&&performance.now()-startTime<duration)
      last=i
    }
    if(recorder.state!=="inactive")recorder.stop()
    await done
    if(job.failed)throw new Error("Video encoder unavailable")
    if(!job.cancelled)download(new Blob(chunks,{type:recorder.mimeType}),name)
  }catch(err){
    console.error(err)
    notifyUser("Video export failed. Try a browser with video recording support.")
  }finally{
    if(recorder?.state==="recording")recorder.stop()
    stream?.getTracks().forEach(track=>track.stop())
    frames.forEach(frame=>frame.close())
    exportJob=null
    screenDialog.classList.remove("recording")
    screenDialog.querySelector("header").inert=$("screenControls").inert=false
    busy.hidden=true
    if(screenDialog.open){drawFrame(before);$("saveFilm").focus()}
  }
}
function initPresent(){
  const dialog=screenDialog
  window.addEventListener("hashchange",()=>{
    stop()
    if(dialog.open){
      cancelFilm()
      screenDate=year
      dialog.close()
    }
    restoreView()
    screenDate=year
    currentView=previousView=dragOrigin=null
    zoom=1;panX=panY=0
    render();fit()
  })
  $("present").onclick=()=>{
    stop();clearTip();closeRanking()
    screenDate=year
    dialog.showModal()
    setFormat(wideFormat??!mobile.matches)
    $("screenPlay").focus({preventScroll:true})
  }
  dialog.onpointermove=dialog.onfocusin=dialog.onpointerdown=revealControls
  dialog.oncancel=e=>{if(exportJob){e.preventDefault();cancelFilm()}}
  dialog.onclose=()=>{
    pauseScreen();cancelFilm()
    if(ownsFullscreen&&document.fullscreenElement)document.exitFullscreen()
    ownsFullscreen=false
    if(screenDate!==year)go(screenDate)
  }
  $("wide").onclick=()=>setFormat(true)
  $("portrait").onclick=()=>setFormat(false)
  $("seek").min=start;$("seek").max=through
  $("seek").oninput=()=>manualFrame(+$("seek").value)
  $("screenPlay").onclick=()=>playScreen()
  $("advance").onclick=()=>manualFrame(nextChapter(1))
  $("rewind").onclick=()=>manualFrame(nextChapter(-1))
  $("restart").onclick=()=>playScreen(true)
  $("copyLink").onclick=copyView
  $("saveImage").onclick=saveImage
  $("saveFilm").hidden=!recordingType()
  $("saveFilm").onclick=saveFilm
  $("cancelExport").onclick=cancelFilm
  $("fullscreen").hidden=!document.fullscreenEnabled
  $("fullscreen").onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else {await document.documentElement.requestFullscreen();ownsFullscreen=true}
    }catch{notifyUser("Fullscreen is unavailable in this browser.")}
  }
  $("stage").onclick=()=>playScreen()
  dialog.onkeydown=e=>{
    if(exportJob||e.altKey||e.ctrlKey||e.metaKey)return
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
      e.preventDefault()
      const d=e.key==="ArrowLeft"?-1:1
      manualFrame(e.shiftKey?nextChapter(d):screenDate+d)
    }else if(e.key===" "&&e.target.tagName!=="BUTTON"){
      e.preventDefault();if(!e.repeat)playScreen()
    }
  }
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&dialog.open){
      pauseScreen()
      if(exportJob){cancelFilm();notifyUser("Recording cancelled while the tab was hidden.")}
    }
  })
}
