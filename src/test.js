import {chromium} from "playwright-core"
import {readFileSync,mkdtempSync,copyFileSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {pathToFileURL} from "node:url"
import assert from "node:assert/strict"

const html=readFileSync("index.html","utf8")
assert(!/(?:src|href)=(?:"|')https?:\/\//.test(html.replace(/<a [^>]+>/g,"")))
const folder=mkdtempSync(join(tmpdir(),"europe-offline-"))
const file=join(folder,"index.html")
copyFileSync("index.html",file)
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||"chrome"})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:900},reducedMotion:"reduce"})
  const issues=[]
  page.on("pageerror",error=>issues.push(error.message))
  page.on("request",r=>{if(/^https?:/.test(r.url()))issues.push(r.url())})
  await page.goto(pathToFileURL(file).href)
  const click=s=>page.locator(s).click({timeout:5000})
  const key=s=>page.keyboard.press(s)
  const current=async year=>assert.equal(await page.textContent("#year"),String(year))
  const choose=region=>click('[data-region="'+region+'"]')
  const scrub=async year=>{
    const r=await page.locator("#ruler").boundingBox()
    await page.mouse.click(r.x+(year-1949)*r.width/77,r.y+25)
    await current(year)
  }
  await current(2004)
  const display=()=>page.locator("#totals > div:visible dd").allTextContents()
  assert.deepEqual(await display(),["459.8M","$14.44T","3.84M km²"])
  await key("ArrowLeft")
  const before=await display()
  await key("ArrowRight")
  const after=await display()
  assert(after.every((value,i)=>value!==before[i]))
  assert.equal(await page.locator(".tick").count(),78)
  assert.deepEqual(await page.locator(".tick.decade span").allTextContents(),["1950","1960","1970","1980","1990","2000","2010","2020"])
  assert.equal(await page.locator("#raised .top").count(),10)
  assert(await page.evaluate(()=>document.fonts.check("16px Inter")&&[...document.images].every(i=>i.naturalWidth)))
  assert.equal(await page.locator('.land[data-code="FRA"]').evaluate(el=>getComputedStyle(el).fill),"rgb(56, 102, 223)")
  await click("#pending")
  assert.equal(await page.locator(".rosterItem").count(),4)
  await click('.rosterItem[data-code="TUR"]')
  assert.match(await page.textContent("#tip"),/Candidate since 1999/)
  await key("Escape")
  await click("#members")
  assert.equal(await page.locator(".rosterItem").count(),25)
  await key("Escape")
  await click("#list [data-code=POL]")
  assert.match(await page.textContent("#tip"),/PolandJoined this year/)
  await key("Escape")
  const hover=async code=>{
    const [x,y]=await page.evaluate(code=>{
      const [x,y]=labels[code]
      const coord=new DOMPoint(x,y-(stateOf(code)==="join"?7:0)).matrixTransform($("view").getScreenCTM())
      return [coord.x,coord.y]
    },code)
    await page.mouse.move(x,y)
    assert.equal(await page.evaluate(()=>focused),code)
  }
  for(const code of ["FRA","POL","ROU","TUR","MLT","CYP","DEU"])await hover(code)
  await key("ArrowLeft");await current(2003)
  await click("#next");await current(2004)
  await key("ArrowRight");await current(2005)
  await click("#prev");await current(2004)
  await click("#info");assert(await page.locator("#about").isVisible())
  await key("ArrowRight");await current(2004)
  await key("Escape")
  await scrub(1995)
  await scrub(1973)
  await choose("Euro");await current(1973)
  await click("#jump");await current(1999)
  await key("Home");await current(1949)
  assert(await page.locator("#totals").isHidden())
  await key("ArrowLeft");await current(1949)
  await choose("NATO");await current(1949)
  assert.deepEqual(await display(),["331.9M","From 1950","19.68M km²","3.78M"])
  assert(await page.locator("#northAmerica").isVisible())
  assert.equal(await page.locator("#northAmerica .join").count(),2)
  assert.equal(await page.locator("#list button").count(),12)
  await click("#list [data-code=CAN]")
  assert.match(await page.textContent("#tip"),/CanadaFounding member · 1949/)
  await key("Escape")
  await click("#members")
  await click('.rosterItem[data-code="USA"]')
  assert.match(await page.textContent("#tip"),/United StatesFounding member · 1949/)
  await key("Escape")
  const northAmerica=await page.locator("#northAmerica").boundingBox()
  await page.mouse.move(northAmerica.x+northAmerica.width*.62,northAmerica.y+northAmerica.height*.76)
  assert.equal(await page.evaluate(()=>focused),"USA")
  await scrub(2022)
  await hover("SWE")
  assert.match(await page.textContent("#tip"),/Aspirant since 2022/)
  await key("ArrowRight")
  assert.equal(await page.locator("#raised .top").getAttribute("data-code"),"FIN")
  await key("ArrowRight")
  assert.equal(await page.locator("#raised .top").getAttribute("data-code"),"SWE")
  await key("End");await current(2026)
  assert.deepEqual(await display(),["990.1M","$45.27T","23.31M km²","3.33M"])
  assert.deepEqual(await page.locator("#totals small").allTextContents(),["proj.","2025","2025 est."])
  await choose("EEA")
  assert.equal(await page.textContent("#gdp small"),"2024")
  assert(await page.locator("#personnel").isHidden())
  await choose("NATO")
  await key("ArrowRight");await current(2026)
  await click("#play");await current(1949)
  await page.waitForFunction(()=>document.getElementById("year").textContent==="1950",null,{timeout:3500})
  await click("#play")
  assert.equal(await page.getAttribute("#play","aria-label"),"Play timeline")
  await click("#zoomIn")
  assert(await page.evaluate(()=>zoom>1))
  await page.mouse.move(600,320);await page.mouse.down();await page.mouse.move(640,350);await page.mouse.up()
  assert(await page.evaluate(()=>panY!==0))
  await click("#fit")
  assert(await page.evaluate(()=>zoom===1&&panX===0&&panY===0))

  // Independent reference totals, including withdrawals and years with no entries.
  const totals={
    EU:{1958:6,1973:9,1981:10,1986:12,1995:15,2004:25,2007:27,2013:28,2020:27},
    Euro:{1999:11,2001:12,2007:13,2008:15,2009:16,2011:17,2014:18,2015:19,2023:20,2026:21},
    Schengen:{1995:7,1997:9,2000:10,2001:15,2007:24,2008:25,2011:26,2023:27,2025:29},
    EEA:{1994:17,1995:18,2004:28,2007:30,2014:31,2020:30},
    EFTA:{1960:7,1970:8,1973:6,1986:6,1991:7,1995:4},
    NATO:{1949:12,1952:14,1955:15,1982:16,1999:19,2004:26,2009:28,2017:29,2020:30,2023:31,2024:32}
  }
  const pending={1958:0,1961:2,1962:4,1963:0,1970:4,1972:3,1973:0,1993:4,1994:3,1995:0,1997:11,1999:13,2004:4,2005:5,2007:3,2010:5,2012:6,2013:5,2014:6,2015:5,2022:8,2023:9,2026:9}
  for(const [region,years] of Object.entries(totals)){
    await choose(region)
    const snapshots=await page.evaluate(()=>{
      return dateList.map(y=>{
        go(y)
        const codes=sel=>[...document.querySelectorAll(sel)].map(e=>e.dataset.code).sort().join(" ")
        const totals=$("totals").hidden?[]:[...$("totals").children].filter(e=>!e.hidden).map(e=>e.querySelector("dd").textContent)
        return {count:Number($("members").querySelector("b").textContent),totals,
          members:codes(".land.member,.land.join"),gold:codes("#raised .top,#northAmerica .join"),
          list:codes("#list button"),pending:codes(".land.candidate"),y}
      })
    })
    let last=0,count=0
    for(const s of snapshots){
      count=years[s.y]??count
      const tag=region+" "+s.y
      assert.equal(s.count,count,tag)
      assert.equal(s.totals.length,count?(region==="NATO"?4:3):0,tag)
      for(const value of s.totals)assert(!/NaN|undefined|Infinity|^$/.test(value),tag)
      const countries=s.members.split(" ").filter(Boolean)
      assert.equal(countries.length,count,tag)
      assert.equal(s.gold,s.list,tag)
      assert.equal(s.gold.split(" ").filter(Boolean).length,region==="EFTA"&&s.y===1986?1:Math.max(count-last,0),tag)
      if(region==="EU"&&s.y in pending)assert.equal(s.pending.split(" ").filter(Boolean).length,pending[s.y],tag)
      if(region==="EU"&&s.y===2026)assert.equal(s.pending,"ALB BIH GEO MDA MKD MNE SRB TUR UKR")
      if(region==="NATO"){
        if(s.y===1949)assert.equal(s.gold,"BEL CAN DNK FRA GBR ISL ITA LUX NLD NOR PRT USA")
        if(s.y===2004)assert.equal(s.gold,"BGR EST LTU LVA ROU SVK SVN")
        if(s.y===2010)assert(!s.pending.includes("UKR"))
        if(s.y===2022)assert.equal(s.pending,"BIH FIN GEO SWE UKR")
        if(s.y===2026)assert.equal(s.pending,"BIH GEO UKR")
      }
      last=count
    }
  }
  await choose("EU");await scrub(2004)
  assert(await page.locator("#northAmerica").isHidden())
  for(const [width,height] of [[1920,1080],[1440,900],[1280,720],[1280,800],[1024,768],[820,740],[768,1024],[390,844],[320,690]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const problems=await page.evaluate(()=>{
      const errors=[]
      for(const [id,y] of [["EU",2004],["EU",2026],["EFTA",1960],["EEA",1994],["Euro",1999],["Schengen",2024],["NATO",1949],["NATO",2004],["NATO",2014],["NATO",2026]]){
        region=id;go(y);fit()
        const rect=el=>el.getBoundingClientRect()
        const mast=rect($("mast")),dock=rect($("timeline")),story=rect($("mainStats")),event=rect($("event"))
        if(mast.bottom>story.top||event.bottom>dock.top||rect($("info")).right>w+1||rect($("picker")).right>w+1)
          errors.push([id,y,"overlap",mast.bottom,story.top,event.bottom,dock.top])
        const picker=rect($("picker"))
        const metrics=rect($("totals"))
        if(story.bottom>metrics.top||metrics.bottom>event.top)errors.push([id,y,"totals overlap"])
        for(const row of $("totals").children){
          if(row.hidden)continue
          const value=rect(row.querySelector("dd")),label=rect(row.querySelector("dt"))
          if(mobile.matches?value.right>rect(row).right+1:label.right>value.left)
            errors.push([id,y,row.id,"crowded value"])
        }
        if(rect($("picker").lastElementChild).right>picker.right)errors.push([id,y,"picker overflow"])
        if(id==="NATO"){
          const insetBox=rect($("northAmerica"))
          for(const el of [$("members"),$("pending"),$("year")]){
            const a=rect(el)
            if(a.left<insetBox.right&&a.right>insetBox.left&&a.top<insetBox.bottom&&a.bottom>insetBox.top)
              errors.push([id,y,el.id,"inset overlap",a.right,insetBox.left])
          }
        }
        for(const [c,loc] of Object.entries(labels)){
          if(c.startsWith("sea"))continue
          const [x,y]=loc,xx=cx+x*sx,yy=cy+y*sy
          if(xx<0||xx>w||yy<mast.bottom||yy>dock.top)errors.push([id,c,"outside",xx,yy])
        }
        if(!mobile.matches&&rect($("list")).right>cx-325*sx)errors.push([id,y,"map/list overlap"])
      }
      return errors
    })
    if(problems.length)issues.push({width,height,problems})
  }
  assert.deepEqual(issues,[])
  console.log("Offline checks passed for all 468 region/year combinations, interactions and 9 viewport sizes.")
}finally{
  await browser.close()
  rmSync(folder,{recursive:true,force:true})
}
