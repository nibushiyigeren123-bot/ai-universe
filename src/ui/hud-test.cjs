const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {chromium}=require(process.env.PW_CORE||'playwright-core')
const read=p=>new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(path.resolve(__dirname,p)))
const {pathToFileURL}=require('node:url')
const target=process.argv.slice(2).find(arg=>!arg.startsWith('--'))
;(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.env.ORRERY_BROWSER||'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:1360,height:768},hasTouch:true})
 page.setDefaultTimeout(16000)
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.context().setOffline(true)
 const b=k=>page.locator('[data-c="'+k+'"]'), click=k=>b(k).click()
 const shot=name=>page.screenshot({path:path.join(__dirname,'hud-test-'+name+'.png')})
 try{
 if(target)await page.goto(pathToFileURL(path.resolve(target)).href)
 else{
 await page.setContent('<style>body{background:#020715;margin:0}'+read('hud.css')+'</style><div id="hud"></div>')
 await page.addScriptTag({content:read('../sim/engine.js')})
 await page.addScriptTag({content:read('hud.js')})
 await page.evaluate(()=>{
   window.S=Ecology.create(92)
   window.V={speed:1,paused:false,scope:0,focus:'',auto:false,labels:true,orbits:true,hidden:false,storage:'已保存'}
   window.H=makeHud({cmd(k,a){
     if(k==='scope'){V.scope=a;V.focus=''}
     else if(k==='speed'||k==='focus')V[k]=a
     else if(k==='act'){let r=Ecology.act(S,a.type,a.id);H.toast(r.message)}
     else if(k==='pause')V.paused=!V.paused
     else if(k==='new'){S=Ecology.create(7);V.focus=''}
     else V[k]=!V[k]
     H.update(S,V)
   },canAct:(k,id)=>Ecology.canAct(S,k,id),getState:()=>S,getView:()=>V})
 })
 }
 await b('pause').waitFor()
 if((await b('pause').getAttribute('data-paused'))==='false')await page.keyboard.press('Space')
 await page.waitForSelector('[data-paused="true"]')
 if(target)await page.waitForTimeout(550)
 await shot('overview')
 if(target){
    const hit=await page.evaluate(()=>universe.debug().hits.find(o=>o.target==='body:gpt')||universe.debug().hits.find(o=>o.target.startsWith('body:')))
    assert.ok(hit)
    await page.mouse.click(hit.x,hit.y)
    await page.waitForSelector('.hu aside[data-panel=focus]')
    assert.equal(await page.evaluate(()=>universe.getView().focus),hit.target.split(':')[1])
    console.log('Direct click',hit,await page.locator('.policy').innerText())
    await click('close')
 }
 for(const key of ['s1','s2','s3','g','s0']){
   await click(key)
   await page.waitForSelector('[data-c="'+key+'"][aria-pressed=true]')
 }
 await click('catalog')
 const n=await page.locator('[data-node]').count()
 assert.ok(n>0)
 await page.fill('.filter input','GPT')
 await page.click('[data-node="gpt"]')
 assert.equal(await page.locator('.hu h2').innerText(),'GPT')
 if(!target&&process.argv.includes('--policy-stub')){
  await page.evaluate(()=>{
    const source=window.Ecology
    window.Ecology={...source,insight:n=>({strategy:'星际开拓',reason:'算力充足，邻近的星系仍有可供分支落脚的轨道。',rounds:32,lastReward:.5})}
    H.update(S,V)
  })
 }
 if(await page.evaluate(()=>!!window.Ecology?.insight)){
  assert.ok(await page.locator('.policy').isVisible())
  assert.ok((await page.locator('.policy p').innerText()).length>0)
 }
 if(target)await shot('gpt')
 for(const k of ['pulse','open','seed']){
   await click(k)
   await page.waitForSelector('[data-c="'+k+'"][aria-disabled=true]')
 }
 if(!target){
  await page.evaluate(()=>{Ecology.advance(S,130);H.update(S,V)})
  assert.ok(await page.evaluate(()=>S.stats.births>0&&Ecology.validate(S)))
 }else{
  await click('x64')
  await page.waitForFunction(()=>universe.getState().t>90)
  await click('pause')
 }
 await shot('focus')
 await click('history')
 assert.ok(await page.locator('[data-event]').count()>0)
 await page.locator('[data-event]').first().click()
 await page.waitForSelector('.hu aside[data-panel=focus]')
 await click('catalog')
 await click('branch')
 const branches=await page.locator('[data-node]').count()
 assert.ok(branches>0)
 await page.locator('[data-node]').first().click()
 await page.waitForSelector('.hu aside[data-panel=focus]')
 if(target){
   await page.waitForFunction(()=>universe.debug().camera.phase===1,{},{timeout:12000})
   const info=await page.evaluate(()=>{
     const v=universe.getView(),s=universe.getState(),n=s.nodes.find(o=>o.id===v.focus)
     return {name:n.name,home:n.home,scope:v.scope,insight:Ecology.insight(n,s)}
   })
   console.log(info)
   assert.equal(info.home,info.scope)
   assert.equal(await page.locator('.hu h2').innerText(),info.name)
   assert.equal(await page.locator('.hu .policy b').innerText(),info.insight.strategy)
   assert.equal(await page.locator('.hu .policy p').innerText(),info.insight.reason)
   if(info.insight.rounds)assert.ok((await page.locator('.hu .policy small').innerText()).includes(info.insight.lastReward.toFixed(3)))
   await click('x1')
   await page.waitForSelector('[data-c=x1][aria-pressed=true]')
   await click('pause')
 }
 await shot('branch')
 for(const [width,height] of [[1024,700],[820,640],[390,844],[360,740],[320,568],[740,360],[568,320],[1360,768]]){
   await page.setViewportSize({width,height})
   await page.waitForTimeout(target?650:170)
   if(width===390||width===740)await shot(width)
   const report=await page.evaluate(()=>{
    const clips=[]
    for(const el of document.querySelectorAll('.hu header button,.hu footer button,.hu aside button')){
      const r=el.getBoundingClientRect()
      if(!r.width)continue
      const center=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
      if(!el.contains(center)||r.left<0||r.right>innerWidth+1||r.top<0||r.bottom>innerHeight+1)clips.push([el.dataset.c,r.toJSON()])
    }
    return clips
   })
   assert.deepEqual(report,[],String(width)+': '+JSON.stringify(report))
 }
 await page.keyboard.press('Escape')
 await page.keyboard.press('h')
 await b('show').waitFor()
 await b('show').tap()
 await page.keyboard.press('g')
 await page.waitForSelector('[data-c=g][aria-pressed=true]')
 await page.keyboard.press('a')
 await page.keyboard.press('a')
 await click('settings')
 assert.match(await page.locator('.prefs').innerText(),/点击飞船可随航/)
 assert.match(await page.locator('.prefs').innerText(),/暂停时不补算/)
 await shot('settings')
 for(const [key,name] of [['l','labels'],['o','orbits']]){
   const v=await b(name).getAttribute('aria-pressed')
   await page.keyboard.press(key)
   assert.notEqual(await b(name).getAttribute('aria-pressed'),v)
 }
 await click('new')
 await b('confirm').waitFor()
 await click('cancel')
 assert.ok(!await b('confirm').isVisible())
 await click('new')
 await click('confirm')
 assert.ok(!await b('confirm').isVisible())
 await page.keyboard.press('f')
 await page.waitForFunction(()=>document.fullscreenElement!==null)
 await page.keyboard.press('f')
 await page.waitForFunction(()=>document.fullscreenElement===null)
 assert.deepEqual(errors,[])
 console.log(JSON.stringify({html:target||'host stub + real Ecology',policy:process.argv.includes('--policy-stub')?'stub':await page.evaluate(()=>typeof window.Ecology?.insight),n,branches,errors,success:true}))
 }catch(e){console.log(errors);await shot('failed');throw e}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
