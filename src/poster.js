// Presentation and downloads share the same vector artwork. Reuse the
// projected geography and embedded font, independent of the interactive zoom.
const ink="#101d39",slate="#445b74",blue="#315ad0",gold="#ffcb3d",teal="#087d79"
const palette={both:blue,primary:gold,secondary:teal,member:blue,join:gold,other:"#faf8ef",exit:"#fff2f1"}
let geography
function posterBase(){
  if(geography)return geography
  const font=document.styleSheets[0].cssRules[0].cssText
  geography=`<style>${font}
    text{font-family:Inter,Arial,sans-serif;fill:${ink};font-weight:550;letter-spacing:-.02em}
    .numeral{font-variant-numeric:tabular-nums}
    .ink{fill:#fff;stroke:#2449ab;stroke-width:3px;paint-order:stroke;stroke-linejoin:round}
    .accent{fill:#513708;stroke:#ffda50;stroke-width:2px}
    .turquoise{stroke:#056d68}
    .quiet{fill:#798894;stroke:#faf8ef;stroke-width:4px}
    .ocean{fill:#547e99;font-family:Georgia,serif;font-style:italic;letter-spacing:.13em}
    .outside{fill:#122743;stroke:#f6fafdec;stroke-width:6px;paint-order:stroke;stroke-linejoin:round}
    .grid{fill:none;stroke:white;stroke-width:.7;opacity:.7}
    .lake{fill:#d7eaf6}
    .relief{opacity:.34;mix-blend-mode:multiply}
    .shore{stroke-linejoin:round;stroke-linecap:round}
  </style>
  <defs>${area.querySelector("defs").innerHTML}
    <radialGradient id="ocean"><stop stop-color="#c1ddec"/><stop offset="1" stop-color="#e4f2fb"/></radialGradient>
    <linearGradient id="mist" x2="0" y2="1">
      <stop stop-color="#eff8fe"/><stop offset=".09" stop-color="#e6f4fc" stop-opacity=".96"/>
      <stop offset=".156" stop-color="#e4f2fa" stop-opacity="0"/>
      <stop offset=".72" stop-color="#e4f2fa" stop-opacity="0"/>
      <stop offset=".765" stop-color="#eff7fb"/><stop offset="1" stop-color="#f6fbfe"/>
    </linearGradient>
    <linearGradient id="fade">
      <stop stop-color="#eff7fc"/><stop offset=".19" stop-color="#eff7fc" stop-opacity=".97"/>
      <stop offset=".33" stop-color="#eff7fc" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="south" x2="0" y2="1">
      <stop stop-color="#eff7fc" stop-opacity="0"/><stop offset=".62" stop-color="#eff7fc"/>
    </linearGradient>
    <g id="net">${area.querySelector(".grid").outerHTML}</g>
    <g id="water">${area.querySelector(".lake").outerHTML}</g>
    <g id="terrain">${area.querySelector(".relief").outerHTML}</g>
  </defs>`
  return geography
}
function posterData(t){
  const r=regions[region],set=readYear(r,t),row=data.totals[region][t]
  const other=comparing?makePair(set,t):null
  const split=t<1990||comparing&&other.year<1990
  const joining=!comparing&&set.joined.length&&set.joined.length<set.members.size
  function state(c){
    if(comparing)return pairState(c,set,t,other)
    return set.joined.includes(c)?"join":set.members.has(c)?"member":set.exited.includes(c)?"exit":"other"
  }
  const tally=set.members.size,n=set.joined.length
  const early=region==="EU"&&t<1993
  const heading=early?t<1967?"European Economic Community":"European Communities":region==="NATO"?"NATO":r.name
  let title=heading,caption=r.notes?.[t]||""
  if(comparing){
    title=region===against?region+" in "+other.year+" and "+t:region+" and "+against
    if(!fixedYear&&region==="EU"&&against==="Schengen")title="Where the EU and Schengen differ"
    if(region===against&&t===other.year)title=region+" membership in "+t
  }else if(!tally){
    title="First members in "+joinYear(r)
    caption=caption||"The first members joined in "+joinYear(r)+"."
  }else if(region==="EU"&&t===2004){
    title="The EU’s biggest enlargement"
    caption="The EU grew from 15 to 25 members."
  }else if(t===joinYear(r)){
    title=region==="EU"?"The six founding members":region+" begins with "+n+" members"
    caption=region==="EU"?"The European Economic Community came into force.":heading===region?"Founding members across Europe and North America.":heading
  }else if(set.exited.length&&!n){
    const who=set.exited.length>1?set.exited.length+" countries":set.exited[0]==="GBR"?"The UK":names[set.exited[0]]
    title=who+(set.exited.length===1?" leaves ":" leave ")+(["EU","EEA"].includes(region)?"the ":"")+region
  }else if(n){
    const group=early?"the European Communities":({EU:"the EU",EEA:"the EEA",Euro:"the euro area"}[region]||region)
    title=(n===1?names[set.joined[0]]+" joins ":n+" countries join ")+group
    caption=caption||"Membership reached "+tally+" countries."
  }else if(region==="EU"&&t===1990)title="German reunification"
  else if(region==="EU"&&t===1993)title="The European Union begins"
  else if(region==="EU"&&t===2016)title="The UK votes to leave"
  else if(region==="EU"&&[1972,1994].includes(t))title="Norway votes against joining"
  else if(region==="EU"&&t===2015)title="Iceland ends its candidacy"
  else if(region==="NATO"&&t===1990)title="German reunification"
  else if(region==="Schengen"&&t===2024)title="Bulgaria and Romania open air and sea borders"
  else if(region==="Euro"&&t===2002)title="Euro notes and coins arrive"
  else if(tally)title=heading+" in "+t
  if(!comparing&&region==="EFTA"&&t===1986)title="Finland joins and Portugal leaves"
  if(!comparing&&t===through&&tally&&!n&&!set.exited.length)caption=tally+" members"+(set.pending.size?" · "+set.pending.size+" "+r.pending.toLowerCase():"")
  const legend=comparing?pairKinds.map(k=>[k,other[k].length+" "+other[k+"Text"]]):
    [[ "member",n?tally-n+" existing members":tally+" members" ],
     ["join",n+(tally===n?" founding members":n===1?" new member":" new members")],
     ["exit",set.exited.length+" left"]].filter(([,text])=>!text.startsWith("0 "))
  return {r,set,row,other,state,split,joining,heading,title,caption,legend,t}
}
const rect=(x,y,w,h,fill,rx=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'"/>'
const escapeXML=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
function printText(x,y,s,size,weight=550,color=ink,anchor="start",attrs=""){
  return '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" style="font-size:'+size+'px;font-weight:'+weight+';fill:'+color+'" '+attrs+'>'+escapeXML(s)+'</text>'
}
const measure=document.createElement("canvas").getContext("2d")
function textWidth(s,size,weight=550){
  measure.font=weight+" "+size+"px Inter, Arial, sans-serif"
  return measure.measureText(s).width
}
function linesOf(text,width,size,weight){
  const lines=[]
  for(const word of text.split(" ")){
    const candidate=lines.length?lines.at(-1)+" "+word:word
    if(!lines.length||textWidth(candidate,size,weight)>width)lines.push(word)
    else lines[lines.length-1]=candidate
  }
  return lines
}
function plateMap(p,wide){
  const {set,state,other,split}=p
  const X=wide?869:525,Y=wide?452:620,S=wide?1.39:1.485,T=wide?1.20:1.265
  const raised=showBorders&&!comparing
  const isNato=region==="NATO"||comparing&&against==="NATO"
  const magnify=comparing&&!isNato&&["secondary","primary"].includes(state("LIE"))&&state("LIE")===state("CHE")
  const colors=c=>palette[state(c)]
  const path=c=>c==="DEU"&&!split?"unified":c
  const codes=[...landByCode.keys()].filter(c=>!inset.has(c)&&(c!=="DDR"||split))
  const use=(c,fill,stroke,width)=>'<use href="#shape-'+path(c)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>'
  let out='<g transform="translate('+X+' '+Y+') scale('+S+' '+T+')"><use href="#net"/><g class="shore" filter="url(#coast)">'
  for(const c of codes){
    const kind=state(c),quiet=kind==="other"
    const border=quiet?"#9fb1bb":kind==="exit"?"#b74053":!showBorders&&!comparing?colors(c):"#fff"
    out+=use(c,colors(c),border,quiet?.6:1.05)
  }
  out+='</g><use href="#water"/><use href="#terrain"/>'
  const up=set.joined.filter(c=>!inset.has(c))
  if(raised&&up.length){
    const side=up.map(c=>use(c,"#ce9017","#ce9017",.72)).join("")
    out+='<g class="shore risePart"><g filter="url(#lift)">'+side+'</g>'+
      [2,4,6].map(d=>'<g transform="translate(0 -'+d+')">'+side+'</g>').join("")+
      '<g transform="translate(0 -7)">'+up.map(c=>use(c,"url(#gold)","#fff6ce",1)).join("")+'</g></g>'
  }
  for(const c of Object.keys(dots)){
    if(state(c)==="other"||c!=="MLT"&&!showBorders&&!comparing)continue
    const [x,y]=labels[c]
    out+='<circle cx="'+x+'" cy="'+(y-(state(c)==="join"&&raised?7:0))+'" r="'+(c==="MLT"?5:4.2)+'" fill="'+colors(c)+'" stroke="#fff" stroke-width="1.2"/>'
  }
  out+='</g>'
  if(wide)out+=rect(0,0,1440,900,"url(#fade)")+rect(0,804,1440,96,"url(#south)")
  else out+=rect(0,0,1080,1350,"url(#mist)")
  if(isNato){
    const x=wide?1130:785,y=wide?51:218
    out+=rect(x,y,246,182,"#f3f9fff0",17)+'<g transform="translate('+(x+12)+' '+(y+10)+') scale(1.8)">'+
      [...inset].map(([c,el])=>'<path d="'+el.getAttribute("d")+'" fill="'+colors(c)+'" stroke="white" stroke-width=".8"/>').join("")+'</g>'+
      printText(x+139,y+92,"Canada",15,670,ink,"middle",'class="outside"')+printText(x+152,y+142,"United States",14,670,ink,"middle",'class="outside"')
  }
  if(magnify){
    const x=wide?1246:888,y=wide?204:402,r=wide?126:142,z=r/32
    const [ax,ay]=labels.CHE
    out+='<defs><clipPath id="loupe"><circle cx="'+x+'" cy="'+y+'" r="'+r+'"/></clipPath></defs>'+
      '<g clip-path="url(#loupe)"><g transform="translate('+x+' '+y+') scale('+z+') translate(68 -85)">'+
      ["DEU","AUT","ITA","FRA","CHE","LIE"].map(c=>use(c,colors(c),"white",.4)).join("")+
      '<use href="#water"/><use href="#terrain"/></g></g><circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="none" stroke="#fff" stroke-width="6"/>'+
      '<rect x="'+(X+ax*S-32)+'" y="'+(Y+ay*T-36)+'" width="93" height="62" fill="none" stroke="#fff" stroke-width="2.5"/>'+
      '<path d="M'+(x+z*15)+' '+(y-z*2)+' l11 -56 h-24" stroke="white" stroke-width="2.4" fill="none"/>'+
      printText(x,y-z*2-64,"Liechtenstein",19,730,ink,"middle",'class="outside"')+
      printText(x-15,y+18,"Switzerland",19,720,state("CHE")==="primary"?ink:"#fff","middle")
  }
  const positions=[],lines=[],captions=[],seen=new Set()
  const pin=c=>labels[c==="DEU"&&split?"WEST":c]
  function label(c,text,size,dx=0,dy=0,angle=0,leader=false){
    if(seen.has(c)||!pin(c))return false
    const k=state(c),sea=c.startsWith("sea")
    if(k!=="other"&&k!=="exit"&&!showBorders&&!comparing)return false
    const [lon,lat]=pin(c)
    const u=X+lon*S,v=Y+(lat-(k==="join"&&raised?7:0))*T
    const x=u+dx,y=v+dy,anchor=leader?(dx>0?"start":"end"):"middle"
    const w=textWidth(text,size,680),a=angle*Math.PI/180
    const width=Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*size
    const height=Math.abs(Math.sin(a))*w+size
    const x0=anchor==="start"?x:anchor==="end"?x-width:x-width/2
    const box=[x0-4,y-height/2-3,x0+width+4,y+height/2+3]
    if(box[0]<(wide?378:12)||box[2]>(wide?1420:1068)||box[1]<(wide?20:192)||box[3]>(wide?834:1017)||
       isNato&&box[2]>(wide?1120:775)&&box[1]<(wide?240:410)||
       magnify&&box[2]>(wide?1110:738)&&box[1]<(wide?342:560)||
       positions.some(b=>box[0]<b[2]&&box[2]>b[0]&&box[1]<b[3]&&box[3]>b[1]))return false
    if(leader){
      const side=Math.sign(dx),d='M'+u+' '+v+' L'+(x-side*32)+' '+y+' H'+(x-side*10)
      lines.push('<path d="'+d+'" stroke="#ffffffbf" stroke-width="4" fill="none"/><path d="'+d+'" stroke="'+ink+'" stroke-width="1.7" fill="none"/><circle cx="'+u+'" cy="'+v+'" r="4.3" fill="'+ink+'" stroke="white" stroke-width="1.3"/>')
    }
    const cls=leader||k==="exit"?"outside":sea?"ocean":k==="other"?"ink quiet":k==="secondary"?"ink turquoise":k==="join"||k==="primary"?"ink accent":"ink"
    captions.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="'+anchor+'" dominant-baseline="central" transform="rotate('+angle+' '+x+' '+y+')" class="'+cls+'" style="font-weight:'+(leader?720:sea?400:k==="other"?530:660)+'">'+escapeXML(text)+'</text>')
    seen.add(c);positions.push(box)
    return true
  }
  const active=comparing?[...other.primary,...other.secondary]:[...set.joined,...set.exited]
  const leads={EST:[185,-88],LVA:[185,-76],LTU:[195,-65],SVK:[190,-120],HUN:[195,-79],SVN:[263,17],
    HRV:[200,67],MLT:[-63,12],CYP:[-66,43],LIE:[144,-49],LUX:[-135,10],CHE:[-137,65],IRL:[-57,-85],MNE:[169,44],MKD:[136,45],ALB:[-98,73]}
  for(const c of active){
    if(!labels[c]||magnify&&["CHE","LIE"].includes(c))continue
    const offset=leads[c]
    if(offset&&active.length<=11)label(c,names[c],wide?20:22,offset[0],offset[1],0,true)
  }
  const positionsByCode={
    ESP:[22],FRA:[22,0,-1],DEU:[split?14:18,-2,-9],GBR:[18,7,16],IRL:[15,-1,7],PRT:[16,-2,1,-68],
    ITA:[19,-2,0,39],SWE:[19,-5,4,-56],FIN:[18,0,0,-13],POL:[22],CZE:[16,-5,-1],ISL:[18,2,0],
    NOR:[18,5,8,-40],TUR:[19],UKR:[20],ROU:[17],BGR:[15],GRC:[15,-8,-14],DNK:[14],HUN:[14],
    AUT:[13,6,-3],BEL:[12],NLD:[12],LTU:[13],LVA:[13],EST:[13],SVK:[13],HRV:[13],CHE:[13]
  }
  for(const c of [...active,...Object.keys(positionsByCode)]){
    if(magnify&&["CHE","LIE"].includes(c)||!labels[c])continue
    if(state(c)==="other"&&!["NOR","UKR","TUR","GBR","ISL"].includes(c))continue
    const name=c==="DEU"&&split?"W. Germany":c==="GBR"?"UK":names[c]
    if(positionsByCode[c])label(c,name,...positionsByCode[c])
    if(active.includes(c)&&!seen.has(c)&&leads[c])label(c,name,18,...leads[c],0,true)
  }
  label("seaNorwegian","Norwegian Sea",18,-25,-7,-12)
  label("seaBlack","Black Sea",19,13,6,-10)
  label("seaMediterranean","Mediterranean",18,-35,0,8)
  label("seaAtlantic","Atlantic",19,96,39,-24)
  if(!comparing&&!showBorders&&set.members.size){
    const c=region==="EFTA"?"NOR":set.members.has("DEU")?"DEU":"FRA"
    const [lon,lat]=pin(c)
    const x=X+lon*S,y=Y+lat*T
    const angle=c==="NOR"?-38:region==="Schengen"?-20:0
    captions.push('<text x="'+x+'" y="'+y+'" font-size="29" text-anchor="middle" transform="rotate('+angle+' '+x+' '+y+')" class="ink'+(state(c)==="join"?' accent':'')+'" style="font-weight:750">'+region+'</text>')
  }
  return out+lines.join("")+captions.join("")
}
function foundingChart(p,wide){
  const first=joinYear(p.r)
  const founders=words(p.r.joins[first]).map(c=>c==="DEU"&&first<1990?"West Germany":names[c])
  const title=founders.length+" founding members in "+first
  let out=printText(46,wide?495:1064,title,wide?20:30,690)
  const size=wide?17:24
  linesOf(founders.join(" · "),wide?335:974,size,550).forEach((line,i)=>{
    out+=printText(46,(wide?539:1114)+i*(wide?28:40),line,size,550,slate)
  })
  return out
}
function plateCharts(p,wide){
  const {set,row,other,joining,t}=p
  if(!row&&!other)return foundingChart(p,wide)
  const x=wide?46:48,y=wide?493:1055
  const titles={members:"Countries",pop:"Population",gdp:"Real GDP",land:"Land area"}
  const metricsToShow=joining?["members","land","pop","gdp"]:comparing?["members","pop","gdp","land"]:["pop","gdp","land"]
  const values=joining?entrantValues(set,t):null
  const title=comparing?"Member totals":joining?((set.joined.length===1?"New member’s share":"New members’ share")+(wide?"":" of "+region+" totals")):"Member totals and world share"
  let out=printText(x,y,title,wide?20:30,690)
  if(comparing){
    const a=region+" "+t,b=against+" "+other.year
    const rhs=data.totals[against][other.year]
    const note=(id,total,t)=>id==="members"?"":observedNote(id,total,t)
    const value=(id,total,n)=>id==="members"?n:total?.[id]
    const fmt=(id,num)=>id==="members"?num:num==null?"—":totalText(id,num).replace(" km²","")
    const u=wide?251:537,v=wide?383:1030
    out+=printText(u,y+(wide?34:0),a,wide?15:22,670,slate,"end")+printText(v,y+(wide?34:0),b,wide?15:22,670,slate,"end")
    metricsToShow.forEach((id,i)=>{
      const cy=y+(wide?67:44)+i*(wide?41:46),va=value(id,row,set.members.size),vb=value(id,rhs,other.right.members.size)
      out+=printText(x,cy,id==="land"?"Land km²":titles[id],wide?16:23,540,slate)
      for(const [n,end,total,yr] of [[va,u,row,t],[vb,v,rhs,other.year]]){
        const val=fmt(id,n),size=wide?17:25
        out+=printText(end,cy,val,size,670,ink,"end")
        if(n)out+=printText(end-textWidth(String(val),size,670)-5,cy,note(id,total,yr),wide?10:17,540,slate,"end")
        const length=wide?107:298,peak=Math.max(va||0,vb||0)
        if(peak)out+=rect(end-length,cy+6,length,5,"#d4e0ed",2)+rect(end-length,cy+6,length*(n||0)/peak,5,end===u?blue:teal,2)
      }
    })
  }else{
    metricsToShow.forEach((id,i)=>{
      const cy=y+(wide?42:45)+i*(wide?59:45),value=row[id]
      const den=joining?value:data.world[id][id==="land"?(t<1990?"split":"united"):row[id+"Year"]||t]?.world
      const fraction=id==="members"?set.joined.length/set.members.size:den?(joining?values[id]:value)/den:null
      const label=joining?titles[id]:titles[id]+(observedNote(id,row,t)?" · "+observedNote(id,row,t):"")
      const val=fraction==null?"—":percentText(100*fraction)
      const left=wide?x:joining?260:555,length=wide?330:joining?640:343
      const yBar=wide?cy+12:cy-18,ht=wide?10:22
      out+=printText(x,cy,label,wide?17:24,540,slate)
      if(!joining)out+=printText(wide?301:509,cy,value?totalText(id,value):"—",wide?17:25,680,ink,"end")
      out+=printText(wide?x+330:1032,cy,val,wide?18:28,720,ink,"end")
      out+=rect(left,yBar,length,ht,joining?blue:"#ceddea",3)
      if(fraction)out+=rect(left,yBar,length*fraction,ht,joining?gold:blue,2)
    })
  }
  return out
}
function plateContent(p,wide){
  const {t,other,title,caption,legend,heading,joining}=p
  let out=plateMap(p,wide)
  const date=t===2004&&region==="EU"&&!comparing?"1 MAY 2004":String(t)
  const name=comparing?region+"  /  "+against+(fixedYear?" "+fixedYear:""):heading
  const kicker=wide?name.toUpperCase():date+"    ·    "+name.toUpperCase()
  const x=wide?46:48,w=wide?333:984
  const textWidthLimit=wide?Math.min(18,440/kicker.length):Math.min(20,1170/kicker.length)
  out+='<text x="'+x+'" y="51" style="fill:#234aae;font-weight:720;letter-spacing:.11em;font-size:'+textWidthLimit+'px">'+escapeXML(kicker)+'</text>'
  if(wide){
    out+=printText(x-6,159,t,112,680)
    let size=33
    while(linesOf(title,w,size,710).length>2&&size>22)size--
    const text=linesOf(title,w,size,710)
    text.forEach((line,i)=>{out+=printText(x,216+i*size*1.08,line,size,710)})
    if(!comparing&&caption){
      let fs=17
      while(linesOf(caption,w,fs,530).length>3&&fs>13)fs--
      linesOf(caption,w,fs,530).forEach((line,i)=>{out+=printText(x,286+i*21,line,fs,530,slate)})
    }
    out+=rect(x,454,330,1,"#b6cadd")
  }else{
    const end=Math.min(1010,x+textWidth(kicker,textWidthLimit,720)+kicker.length*textWidthLimit*.11+24)
    out+=rect(end,44,1032-end,1.5,"#98b3d3")
    const size=Math.min(66,Math.floor(w/textWidth(title,66,735)*66))
    out+=printText(45,123,title,size,735)
  }
  let offset=0
  legend.forEach(([kind,label],i)=>{
    const px=x+(wide?0:offset),py=(wide?(comparing?320:366)+i*33:172)
    const color=kind==="exit"?"#b74053":palette[kind]
    out+=rect(px,py-(wide?14:20),wide?16:23,wide?16:23,color,4)+
      printText(px+(wide?26:34),py,label,wide?19:24,590)
    offset+=textWidth(label,24,590)+64
  })
  if(!wide&&!legend.length)out+=printText(x,170,caption,Math.min(21,Math.floor(w/textWidth(caption,21,540)*21)),540,slate)
  out+=plateCharts(p,wide)
  const ids=[...new Set([region,comparing?against:region])]
  const sources=ids.map(c=>({EU:"European Union",Euro:"ECB",Schengen:"European Commission",EEA:"EFTA",EFTA:"EFTA",NATO:"NATO"})[c])
  const source=[...new Set([...sources,t===1949?"OWID":"UN via OWID",t<1960?"Maddison / World Bank":"World Bank","FAO","Natural Earth"])].join("  ·  ")
  const gdpYear=joining&&p.row.gdpYear
  const details=(gdpYear?gdpYear+" GDP":t<1960&&joining?"Estimated GDP":"GDP")+" in 2015 US dollars. Land area held at 2023 values. "+(Math.max(t,other?.year||0)>=2024?"Population projected from 2024.":"Present-day outlines.")
  const y=wide?844:1274
  out+=rect(x,y,wide?1348:984,1.3,"#b6cadd")
  out+=printText(x,y+24,details,wide?15:17,505,slate)+printText(x,y+47,source,wide?15:Math.min(17,Math.floor(w/textWidth(source,17,505)*17)),505,slate)
  return out
}
function posterMarkup(t,wide){
  const size=wide?"1440 900":"1080 1350"
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+(wide?1440:1080)+'" height="'+(wide?900:1350)+'" viewBox="0 0 '+size+'" role="img" aria-label="'+
    escapeXML(region+" "+t+(comparing?" vs "+against+" "+(fixedYear||t):""))+'">'+posterBase()+
    '<defs><clipPath id="paper">'+rect(0,0,wide?1440:1080,wide?900:1350,"white")+'</clipPath></defs>'+rect(0,0,wide?1440:1080,wide?900:1350,"url(#ocean)")+'<g id="art" clip-path="url(#paper)">'+plateContent(posterData(t),wide)+'</g></svg>'
}
