"use strict";

// Snapshots use the situation at the end of the selected year. Keep these
// transitions in one place for the map, country cards and world comparison.
function getHistoricalStates(t){
  const states=[]
  function add(code,name=data.names[code]){
    states.push({code,name,parts:data.historicalParts[code]})
  }
  if(t<1991)add("SUN")
  if(t<1993)add("CSK")
  if(t<1991)add("YUG")
  else if(t===1991)add("YU91")
  else if(t<2003)add("SCG","FR Yugoslavia")
  else if(t<2006)add("SCG")
  else if(t<2008)add("SRK")
  return states
}

// Use the finer partition when comparing dates across a dissolution.
// The two Germanies are the reverse case, since they merged in 1990.
function geography(t,other=t){
  const date=Math.max(t,other)
  const active=new Map(),parent=new Map()
  for(const state of getHistoricalStates(date)){
    active.set(state.code,state.name)
    for(const code of state.parts)parent.set(code,state.code)
  }
  if(Math.min(t,other)>=1990){
    parent.set("DDR","DEU")
    parent.set("WBER","DEU")
  }
  if(Math.min(t,other)>=1957)parent.set("SAAR","DEU")
  function resolve(code){
    if(code==="FTT"&&date>=1954)return null
    if(Object.hasOwn(data.historicalParts,code)&&!active.has(code)){
      // When the pin has no unique successor, close it on the split.
      const parts=data.historicalParts[code]
      return parent.get(parts[0])&&parts.every(c=>parent.get(c)===parent.get(parts[0]))?parent.get(parts[0]):null
    }
    return parent.get(code)||code
  }
  function name(code){
    if(code==="DEU"&&parent.get("DDR")==null)return "West Germany"
    if(code==="MKD"&&date<2019)return "Macedonia"
    return active.get(code)||data.names[code]
  }
  function shapeKey(code){
    if(date<1954&&code==="ITA")return "ItalyNoTrieste"
    if(date<1954&&code==="YUG")return "YugoslaviaNoTrieste"
    if(code==="DDR")return "EastNoBerlin"
    if(code==="DEU"){
      if(!parent.has("SAAR"))return "WestNoSaar"
      if(parent.has("DDR"))return "unified"
    }
    return code
  }
  return {resolve,name,shapeKey}
}
