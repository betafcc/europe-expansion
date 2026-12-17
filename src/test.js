import {chromium} from "playwright-core"
import {readFileSync,mkdtempSync,copyFileSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"
import {pathToFileURL} from "node:url"
import assert from "node:assert/strict"

const html=readFileSync("europe-expansion.html","utf8")
assert(!/(?:src|href)=(?:"|')https?:\/\//.test(html.replace(/<a [^>]+>/g,"")))
const folder=mkdtempSync(join(tmpdir(),"europe-offline-"))
const file=join(folder,"europe-expansion.html")
copyFileSync("europe-expansion.html",file)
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
  const display=()=>page.locator("#totals > div:visible dd:first-of-type").allTextContents()
  assert.deepEqual(await display(),["459.8M","$14.44T","3.84M km²"])
  const changes=()=>page.locator("#totals .change:visible").allTextContents()
  const shares=()=>page.locator("#totals .share:visible b").allTextContents()
  assert.equal(await page.textContent("#baseline"),"vs EU 2003")
  assert.deepEqual(await changes(),["+76.6M (+20%)","+$1.07T (+8%)","+720K (+23.1%)"])
  assert.deepEqual(await shares(),["7.1%","26.5%","3%"])
  const card=page.locator("#ranking")
  await page.locator("#gdp .peer[data-key=USA]").hover()
  assert(await card.isVisible())
  assert.equal(await page.textContent("#rankTitle"),"Real GDP · 2004")
  assert.equal(await page.textContent("#rankRows li.active strong"),"United States")
  assert.equal(await page.textContent("#rankRows .selected span:first-child"),"2")
  assert.equal(await page.textContent("#rankRows .selected strong"),"EU")
  assert.equal(await page.locator("#rankRows li[data-key=DEU]").count(),0)
  await page.locator("#rankRows li[data-key=JPN]").hover()
  assert.equal(await page.getAttribute("#gdp .stack .active","data-key"),"JPN")
  await click("#ranking .close")
  assert(await card.isHidden())
  await page.locator("#pop .share").focus()
  await key("Enter")
  assert(await card.isVisible())
  assert.equal(await page.textContent("#rankRows .selected span:first-child"),"3")
  assert.equal(await page.textContent("#rankRows .selected b"),"7.1%")
  await key("Escape")
  assert(await card.isHidden())
  await key("ArrowLeft")
  assert.equal(await page.textContent("#baseline"),"vs EU 2004")
  assert.equal(await page.locator("#totals .loss").count(),3)
  assert.equal(await page.textContent("#pop .loss"),"−76.6M (−16.7%)")
  const before=await display()
  await key("ArrowRight")
  const after=await display()
  assert(after.every((value,i)=>value!==before[i]))
  await choose("Euro")
  assert.equal(await page.textContent("#baseline"),"vs EU 2004")
  assert.equal(await page.textContent("#gdp .loss"),"−$3.99T (−27.6%)")
  await choose("EU")
  assert.equal(await page.textContent("#baseline"),"vs Euro 2004")
  await key("ArrowRight")
  assert.equal(await page.textContent("#land .change"),"No change")
  const slider=await page.locator("#ruler").boundingBox()
  const pixel=y=>slider.x+(y-1949)*slider.width/77
  await page.mouse.move(pixel(2005),slider.y+36)
  await page.mouse.down()
  await page.mouse.move(pixel(2002),slider.y+36,{steps:5})
  assert.equal(await page.textContent("#baseline"),"vs EU 2005")
  await page.mouse.move(pixel(1995),slider.y+36,{steps:6})
  await page.mouse.up()
  await current(1995)
  assert.equal(await page.textContent("#baseline"),"vs EU 2005")
  await key("ArrowLeft")
  assert.equal(await page.textContent("#baseline"),"vs EU 1995")
  await scrub(2004)
  assert.equal(await page.locator(".tick").count(),78)
  assert.deepEqual(await page.locator(".tick.decade span").allTextContents(),["1950","1960","1970","1980","1990","2000","2010","2020"])
  assert.equal(await page.locator("#raised .top").count(),10)
  assert(await page.evaluate(()=>document.fonts.check("16px Inter")&&[...document.images].every(i=>i.naturalWidth)))
  assert.equal(await page.locator('.land[data-code="FRA"]').evaluate(el=>getComputedStyle(el).fill),"rgb(56, 102, 223)")
  await click("#pending")
  assert.equal(await page.locator(".rosterItem").count(),4)
  await click('.rosterItem[data-code="TUR"]')
  assert.match(await page.textContent("#tip"),/Candidate since 1999/)
  assert.equal(await page.locator("#tipRows tr").count(),3)
  assert.equal(await page.locator("#tipRows .tipPercent").count(),0)
  await key("Escape")
  await click("#members")
  assert.equal(await page.locator(".rosterItem").count(),25)
  await key("Escape")
  await click("#list [data-code=POL]")
  const tipValues=()=>page.locator("#tipRows td:first-of-type").allTextContents()
  assert.equal(await page.textContent("#tipTitle"),"Poland")
  assert.equal(await page.textContent("#tipStatus"),"Joined this year")
  assert.equal(await page.textContent("#tipYear"),"2004")
  assert.deepEqual(await tipValues(),["38.17M","$318B","306,270 km²"])
  assert.equal(await page.textContent("#tipShare"),"% of EU")
  assert.deepEqual(await page.locator("#tipRows .tipPercent").allTextContents(),["8.3%","2.2%","8%"])
  await key("ArrowLeft")
  assert.equal(await page.textContent("#tipStatus"),"Candidate since 1997")
  assert.equal(await page.textContent("#tipYear"),"2003")
  assert.equal(await page.locator("#tipRows .tipPercent").count(),0)
  await scrub(2004)
  assert.equal(await page.textContent("#tipStatus"),"Joined this year")
  await choose("NATO")
  assert.equal(await page.textContent("#tipShare"),"% of NATO")
  assert.equal((await tipValues())[3],"152,000")
  await key("End")
  assert.equal((await tipValues())[3],"252,900")
  assert.equal(await page.textContent('#tipRows [data-metric="personnel"] small'),"2025 est.")
  await click("#tipClose")
  assert(await page.locator("#tip").isHidden())
  await choose("EU")
  await scrub(2004)
  await key("Escape")
  assert(await page.locator("#tip").isHidden())
  const hover=async code=>{
    const [x,y]=await page.evaluate(code=>{
      const [x,y]=labels[code]
      const coord=new DOMPoint(x,y-(stateOf(code)==="join"?7:0)).matrixTransform($("view").getScreenCTM())
      return [coord.x,coord.y]
    },code)
    await page.mouse.move(x,y)
    assert.equal(await page.evaluate(()=>focused),code)
  }
  // SVG titles trigger a second browser tooltip over the country card.
  await scrub(2014)
  await hover("ESP")
  assert.equal(await page.textContent("#tipTitle"),"Spain")
  assert(await page.locator("#tip").isVisible())
  assert.equal(await page.locator("#map title,#map[title],#map [title]").count(),0)
  assert(await page.getByRole("img",{name:/^European Union, 2014\. 28 members/}).isVisible())
  await scrub(2004)
  for(const code of ["FRA","POL","ROU","TUR","MLT","CYP","DEU"])await hover(code)
  const borders=page.getByRole("switch",{name:"Member borders and country labels"})
  const groupName=()=>page.locator("#words .region").allTextContents()
  assert.equal(await borders.getAttribute("aria-checked"),"true")
  await borders.click()
  assert.equal(await borders.getAttribute("aria-checked"),"false")
  await current(2004)
  assert.deepEqual(await groupName(),["EU"])
  assert.equal(await page.locator("#words .member,#words .join,#raised .top").count(),0)
  assert((await page.locator("#words .candidate").allTextContents()).includes("Romania"))
  assert((await page.locator("#words .other").allTextContents()).includes("Norway"))
  await hover("POL")
  assert(await page.locator("#tip").isVisible())
  assert.equal(await page.locator("#outline use").count(),0)
  await hover("ROU")
  assert.equal(await page.locator("#outline use").count(),1)
  await key("ArrowRight")
  assert.equal(await page.textContent("#tipYear"),"2005")
  assert.equal(await page.textContent("#tipTitle"),"Romania")
  await key("ArrowLeft")
  await click("#zoomIn")
  assert.deepEqual(await groupName(),["EU"])
  await click("#fit")
  await key("ArrowRight")
  await current(2005)
  assert.deepEqual(await groupName(),["EU"])
  await choose("Schengen")
  assert.deepEqual(await groupName(),["Schengen"])
  await scrub(1994)
  assert.deepEqual(await groupName(),[])
  await key("ArrowRight")
  assert.deepEqual(await groupName(),["Schengen"])
  await choose("EU");await scrub(2004)
  await borders.focus();await key("Space")
  assert.equal(await borders.getAttribute("aria-checked"),"true")
  assert.deepEqual(await groupName(),[])
  assert.equal(await page.getAttribute("#bloc","d"),"")
  assert.equal(await page.locator("#raised .top").count(),10)
  assert((await page.locator("#words .member").allTextContents()).includes("France"))
  assert((await page.locator("#words .join").allTextContents()).includes("Poland"))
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
  assert.equal(await page.textContent("#baseline"),"")
  assert.equal(await page.locator("#totals .gain,#totals .loss").count(),0)
  await key("Home");await current(1949)
  assert(await page.locator("#totals").isHidden())
  await key("ArrowLeft");await current(1949)
  await choose("NATO");await current(1949)
  assert(await page.locator("#gdp .share").isHidden())
  assert.equal(await page.textContent("#gdp .unavailable"),"World data from 1960")
  assert.deepEqual(await display(),["331.9M","From 1950","19.68M km²","3.78M"])
  assert(await page.locator("#northAmerica").isVisible())
  assert.equal(await page.locator("#northAmerica .join").count(),2)
  assert.equal(await page.locator("#list button").count(),12)
  await click("#list [data-code=CAN]")
  assert.equal(await page.textContent("#tipTitle"),"Canada")
  assert.equal(await page.textContent("#tipStatus"),"Founding member · 1949")
  assert.deepEqual(await tipValues(),["13.45M","—","8,788,700 km²","47,000"])
  await key("ArrowRight")
  assert.equal(await page.textContent('#tipRows [data-metric="gdp"] small'),"est.")
  assert.match((await tipValues())[1],/^\$[0-9.]+B$/)
  await key("ArrowLeft")
  await key("Escape")
  await click("#members")
  await click('.rosterItem[data-code="USA"]')
  assert.equal(await page.textContent("#tipTitle"),"United States")
  assert.equal(await page.textContent("#tipStatus"),"Founding member · 1949")
  await key("Escape")
  const northAmerica=await page.locator("#northAmerica").boundingBox()
  await page.mouse.move(northAmerica.x+northAmerica.width*.62,northAmerica.y+northAmerica.height*.76)
  assert.equal(await page.evaluate(()=>focused),"USA")
  await scrub(2013)
  await key("ArrowRight")
  assert.equal(await page.textContent("#personnel .change"),"—")
  await scrub(2022)
  await click("#personnel .share")
  assert.equal(await page.textContent("#rankTitle"),"Personnel · 2022")
  assert.equal(await page.locator("#rankRows li[data-key=USA],#rankRows li[data-key=CAN]").count(),0)
  await key("Escape")
  await hover("SWE")
  assert.match(await page.textContent("#tip"),/Aspirant since 2022/)
  await key("ArrowRight")
  assert.equal(await page.locator("#raised .top").getAttribute("data-code"),"FIN")
  assert(await page.locator("#personnel .share").isHidden())
  await key("ArrowRight")
  assert.equal(await page.locator("#raised .top").getAttribute("data-code"),"SWE")
  await key("End");await current(2026)
  assert.deepEqual(await display(),["990.1M","$45.27T","23.31M km²","3.33M"])
  assert.deepEqual(await page.locator("#totals small").allTextContents(),["proj.","2025","2025 est."])
  await choose("EEA")
  assert.equal(await page.textContent("#gdp small"),"2024")
  await click("#gdp .share")
  assert.equal(await page.textContent("#rankTitle"),"Real GDP · 2024")
  await key("Escape")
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
        const failures=[]
        const members=[...snapshot.members.keys()].map(c=>countryFigures(c).figures)
        if(totals.length)for(const id of Object.keys(metrics)){
          const target=data.totals[region][y][id]
          if(target!=null){
            const sum=members.reduce((n,figures)=>n+figures[id].value,0)
            // GDP and land are rounded to whole millions and square kilometres.
            // NATO reports to the nearest hundred, including the total.
            const rounding=id==="gdp"||id==="land" ? .5 : id==="personnel"&&y>=2014 ? 50 : 0
            if(!Number.isFinite(sum)||Math.abs(sum-target)>(members.length+1)*rounding)
              failures.push(id+" country totals")
          }
          const r=rankings[id]
          const expected=id==="pop"||id==="land"||id==="gdp"&&y>=1960||id==="personnel"&&region==="NATO"&&y<=2022
          if(!!r!==expected)failures.push(id+" coverage")
          if(!r)continue
          if(r.entries.some((e,i)=>snapshot.members.has(e.code)||i&&r.entries[i-1].value<e.value||!e.name||!Number.isFinite(e.share)))
            failures.push(id+" ranking")
          if(r.group.value!==data.totals[region][y][id]||r.segments.filter(e=>e.group).length!==1||
             r.segments.some((e,i)=>i&&e.share>r.segments[i-1].share)||!(r.rest>0&&r.rest<100))
            failures.push(id+" stack")
        }
        return {count:Number($("members").querySelector("b").textContent),totals,failures,
          members:codes(".land.member,.land.join"),gold:codes("#raised .top,#northAmerica .join"),
          list:codes("#list button"),pending:codes(".land.candidate"),y}
      })
    })
    let last=0,count=0
    for(const s of snapshots){
      count=years[s.y]??count
      const tag=region+" "+s.y
      assert.deepEqual(s.failures,[],tag)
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
  await borders.click()
  for(const [id,years] of Object.entries(totals)){
    await choose(id)
    const errors=await page.evaluate(first=>{
      const failures=[]
      for(const y of dateList){
        go(y)
        const merged=$("bloc").getAttribute("d")
        const gold=$("accessions").getAttribute("d")
        const labels=[...$("words").querySelectorAll(".region")].map(el=>el.textContent)
        if(labels.length!==(y>=first?1:0)||labels.length&&labels[0]!==region||
           document.querySelector("#words .member,#words .join,#raised .top"))
          failures.push([y,"label or raised shape"])
        if(!!$("allies").getAttribute("d")!==(region==="NATO"))failures.push([y,"inset"])
        const paths=[...document.querySelectorAll("#earth .member,#earth .join")]
          .map(el=>[document.querySelector(el.getAttribute("href")).getAttribute("d"),el.classList.contains("join")])
        for(const [fill,parts] of [[merged,paths],[gold,paths.filter(([,joined])=>joined)]]){
          if(fill.length!==parts.reduce((sum,[path])=>sum+path.length,0)||parts.some(([path])=>!fill.includes(path)))
            failures.push([y,"compound fill"])
        }
      }
      return failures
    },Number(Object.keys(years)[0]))
    assert.deepEqual(errors,[],id)
  }
  const viewports=[[1920,1080],[1440,900],[1280,720],[1280,800],[1024,768],[960,570],[901,700],[820,740],[761,705],[768,1024],[390,844],[375,812],[320,690]]
  for(const [width,height] of viewports){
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
        const toggle=rect($("borders"))
        const title=rect(document.querySelector("h1"))
        if(toggle.right>rect($("info")).left||toggle.left<title.right||
           (mobile.matches?toggle.bottom>picker.top:toggle.left<picker.right))
          errors.push([id,y,"switch overlap"])
        const metrics=rect($("totals"))
        const caption=rect(document.querySelector("#words .region"))
        if(caption.top<(mobile.matches?metrics.bottom:mast.bottom)||caption.bottom>dock.top||caption.left<0||caption.right>w)
          errors.push([id,y,"group label outside map"])
        if(story.bottom>metrics.top||metrics.bottom>event.top)errors.push([id,y,"totals overlap"])
        for(const row of $("totals").children){
          if(row.hidden)continue
          const value=rect(row.querySelector("dd")),label=rect(row.querySelector("dt"))
          const change=rect(row.querySelector(".change"))
          if(mobile.matches?Math.max(value.right,label.right,change.right)>rect(row).right+1:
             label.right>value.left||value.right>change.left||change.right>metrics.right+1)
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
        for(const code of [id==="NATO"?"USA":"ISL","POL","TUR","BIH"]){
          showCountry(code,true)
          const card=rect(tip)
          if(card.left<0||card.right>w||card.top<mast.bottom||card.bottom>dock.top||tip.scrollWidth>tip.clientWidth+1)
            errors.push([id,y,code,"country card overflow"])
          clearTip()
        }
      }
      region="EFTA";go(2026);fit()
      openRanking("pop",true)
      const box=$("ranking").getBoundingClientRect(),scroll=$("rankRows").getBoundingClientRect()
      const selected=$("rankRows").querySelector(".selected").getBoundingClientRect()
      if(box.left<0||box.right>w+1||box.bottom>$("timeline").offsetTop||selected.bottom>scroll.bottom+1||selected.top<scroll.top-1)
        errors.push(["ranking outside viewport"])
      closeRanking()
      return errors
    })
    if(problems.length)issues.push({width,height,problems})
  }
  const phone=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:390,height:844}})
  phone.on("pageerror",error=>issues.push(error.message))
  await phone.goto(pathToFileURL(file).href)
  const [x,y]=await phone.evaluate(()=>countryPosition("POL"))
  await phone.touchscreen.tap(x,y)
  assert.equal(await phone.textContent("#tipTitle"),"Poland")
  await phone.tap("#next")
  assert.equal(await phone.textContent("#tipYear"),"2005")
  await phone.tap("#tipClose")
  assert(await phone.locator("#tip").isHidden())
  await phone.close()
  assert.deepEqual(issues,[])
  console.log("Offline checks passed for all 468 region/year combinations in both border modes, interactions and "+viewports.length+" viewport sizes.")
}finally{
  await browser.close()
  rmSync(folder,{recursive:true,force:true})
}
