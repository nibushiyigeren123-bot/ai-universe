// AI 宇宙 • observable state enters only through update. Every intervention uses the host.
window.makeHud=function makeHud(api){
  'use strict'
  const root=document.getElementById('hud'), $=s=>root.querySelector(s), $$=s=>root.querySelectorAll(s)
  const paths={
    angle:'M2 12a10 4.4 0 1 0 20 0 10 4.4 0 1 0-20 0M7 4l5-2 5 2M12 2v6M9 20l3 2 3-2M12 22v-6',
    home:'M12 1v5m0 12v5M1 12h5m12 0h5M20 12a8 8 0 1 0-16 0 8 8 0 0 0 16 0M14 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
    sky:'M12 3a9 9 0 1 0 .1 0M12 3c-5 4-5 14 0 18 5-4 5-14 0-18M3 12h18',
    auto:'m19 4-4 11-11 5L9 9zM9 9l6 6',
    settings:'M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11M14 6a2 2 0 1 0-4 0 2 2 0 0 0 4 0M19 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0M10 18a2 2 0 1 0-4 0 2 2 0 0 0 4 0',
    close:'M5 5l14 14M5 19 19 5',
    hide:'M3 3l18 18M9 5c5-1 9 2 13 7l-3 4M5 7l-3 5c4 6 9 8 14 6M9 9a4 4 0 0 0 6 6',
    show:'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
    full:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
    exit:'M8 4v5H3m18 0h-5V4m0 16v-5h5M3 15h5v5',
    archive:'M8 5h13M8 12h13M8 19h13M3 5h.3M3 12h.3M3 19h.3',
    pause:'M9 5v14M15 5v14', play:'M6 4l13 8-13 8z',
    log:'M4 9a9 9 0 1 1 1 8M4 3v6h6m2-2v6l4 2',
    wave:'M1 12h5l3-8 5 16 3-8h6',
    arrow:'M5 12h14m-6-6 6 6-6 6',
    pulse:'M13 2 4 14h7l-1 8 10-12h-8z',
    open:'M7 10V8a5 5 0 0 1 10 0M5 10h14v11H5zM12 14v3',
    seed:'M12 21v-6Q12 6 3 7q0 8 9 8m0-4q0-8 9-8 0 8-9 8'
  }
  const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
  const btn=(cmd,title,k,label='',extra='')=>'<button type="button" data-c="'+cmd+'" title="'+title+'" aria-label="'+title+'" '+extra+'>'+(k?icon(k):'')+label+'</button>'
  const put=(el,value)=>{const text=String(value??'');if(el.textContent!==text)el.textContent=text}
  const byCmd=cmd=>$('[data-c="'+cmd+'"]')
  const press=(cmd,active)=>byCmd(cmd).setAttribute('aria-pressed',String(!!active))
  const pad=n=>String(n).padStart(2,'0')
  const day=t=>'第 '+(Math.floor(t/86400)+1)+' 天'
  const clock=t=>[Math.floor(t/3600)%24,Math.floor(t/60)%60,Math.floor(t)%60].map(pad).join(':')
  const stamp=t=>day(t)+' · '+clock(t)
  const logo='<svg class="orb" viewBox="0 0 44 44" aria-hidden="true"><defs><radialGradient id="halo" cx=".27" cy=".25" r=".8"><stop stop-color="#e9ffff"/><stop offset=".4" stop-color="#7bdfff"/><stop offset="1" stop-color="#2268be"/></radialGradient></defs><g transform="rotate(-30 22 22)"><circle cx="22" cy="22" r="13" fill="url(#halo)" stroke="none"/><path d="M6 18C-9 32 52 32 38 18" stroke="#041323" stroke-width="4"/><ellipse cx="22" cy="22" rx="21" ry="7" stroke="#94e6ff"/><circle cx="38" cy="17" r="3" fill="#ffc575" stroke="none"/></g></svg>'
  const controls=[['pulse','补算力'],['open','开源'],['seed','播种']]
  root.innerHTML=`
    <div class="hu">
      <header>
        <div class="mark">${logo}<b>AI 宇宙</b></div>
        <nav aria-label="选择恒星系">${btn('g','星际全景 (G)','sky','<span>星际全景</span>')}${[0,1,2,3].map(i=>btn('s'+i,'恒星系',null,'<i></i><span></span>')).join('')}</nav>
        <div class="topright">${btn('angle','轨道俯视 (V)','angle','<span>俯视</span>')}<time><span></span><b></b></time>${btn('full','全屏 (F)','full')}${btn('hidden','隐藏界面 (H)','hide')}${btn('settings','设置与帮助','settings')}</div>
      </header>
      <footer>
        <div class="console">
          ${btn('pause','暂停 (空格)','pause')}
          <div class="rates" role="group" aria-label="演化速度">${[1,4,16,64].map(x=>btn('x'+x,x+' 倍速',null,x+'×')).join('')}</div>
          ${btn('auto','自动观测 (A)','auto','<span>自动观测</span>')}
          ${btn('home','当前星系全景 (R)','home','<span>当前星系全景</span>')}
          ${btn('catalog','星体与分支','archive','<span>星体</span>')}
        </div>
        <div class="news">${btn('track','追踪事件星体','wave','<span></span>')}${btn('history','事件记录','log','<span>记录</span>')}</div>
      </footer>
      <aside hidden>
        <div class="head"><h2></h2>${btn('close','关闭 (Esc)','close')}</div>
        <section class="details" hidden>
          <div class="facts">
            <div class="mode"><span></span><b></b></div>
            <div class="orbit-note" hidden></div><div class="family"><span class="ancestry"></span><button class="parent" hidden></button><select aria-label="选择子代分支" hidden></select></div>
            <div class="metrics">${['能量','热量','份额','研发'].map((k,i)=>'<div><div>'+k+'<b></b></div><div class="meter"><i></i></div></div>').join('')}</div>
            <div class="policy" hidden><div><b></b><small></small></div><p></p></div>
            <div class="context"></div>
          </div>
          <button class="follow" hidden><span></span><b>随航 ${icon('arrow')}</b></button>
          <div class="actions">${controls.map(([k,title])=>btn(k,title,k,'<span>'+title+'</span><small></small>')).join('')}</div>
        </section>
        <section class="list" hidden>
          <div class="summary"></div>
          <div class="filter">${btn('all','全部星体',null,'全部')}${btn('branch','只看分支',null,'分支')}<input placeholder="查找星体" aria-label="查找星体" maxlength="50"></div>
          <div class="rows"></div>
        </section>
        <section class="prefs" hidden>
          <div class="switches">${btn('labels','切换名称 (L)',null,'星体名称')}${btn('orbits','切换轨道 (O)',null,'轨道')}${btn('fullscreen','全屏 (F)',null,'全屏')}${btn('hide','隐藏界面 (H)',null,'隐藏界面')}</div>
          <h3>宇宙存档</h3><p class="storage"></p>
          <div class="files">${btn('export','导出存档',null,'导出')}${btn('import','导入存档',null,'导入')}${btn('new','新宇宙',null,'新宇宙')}</div>
          <div class="confirm" hidden><p>新宇宙会替换当前进度。要保留这片宇宙，请先导出存档。</p>${btn('cancel','取消',null,'取消')}${btn('confirm','确认创建',null,'确认创建')}</div>
          <h3>观测指南</h3>
          <p>拖动旋转，滚轮或双指缩放。点选星体追踪，点击飞船可随航。双击回到当前星系全景。点击底部播报可追踪事件中的星体。</p>
          <p>补算力会调用恒星储备。开源时向伙伴传输权重，播种会把分支送往其他星系。三种干预各有全局冷却时间。</p>
          <p>按 V 在俯视、侧视和斜视之间切换。金色斜线是 Grok 的观测轨道。紫色碎石带属于千问，银灰色碎石带里有苹果的两块残骸。按 O 只隐藏轨道线，碎石仍在。</p>
          <h3>演化与离线时间</h3>
          <p>宇宙在本机模拟。每颗星体会根据前几轮的结果，调整下一轮的行动策略。</p>
          <p>关闭后再次打开，按实际离线时长以 1 倍速补算，最多补算 7 天。运行时选的倍速不影响离线进度。暂停时不补算。</p>
          <p class="shortcuts">空格　暂停或继续　　A　自动观测<br>R　当前星系全景　　G　星际全景<br>L　名称　　　　　　O　轨道<br>V　切换视角<br>F　全屏　　　　　　H　隐藏界面<br>Esc　返回或显示界面</p>
        </section>
      </aside>
      <output role="status" hidden></output>
      ${btn('show','显示界面 (H)','show')}
    </div>`
  let s=api.getState(),v=api.getView(),panel='',branch=false,timer,lastEvent,shownEvent,lastAt=-Infinity,rowsKey='',rowEvents=new Map(),selected='',lastSeed
  const hud=$('.hu'),drawer=$('aside'),rows=$('.rows'),query=$('input')
  const send=(name,arg)=>api.cmd(name,arg)
  function toast(message){
    clearTimeout(timer)
    const out=$('output')
    put(out,message);out.hidden=false
    timer=setTimeout(()=>out.hidden=true,3200)
  }
  function setPanel(next){
    if(panel===next)return
    panel=next;rowsKey=''
    drawer.hidden=!next
    $('.details').hidden=next!=='focus'
    $('.prefs').hidden=next!=='settings'
    $('.confirm').hidden=true
    $('.list').hidden=!['catalog','history'].includes(next)
    $('.filter').hidden=next!=='catalog'
    drawer.dataset.panel=next
    rows.scrollTop=0
    $('.facts').scrollTop=0
    $('.prefs').scrollTop=0
    if(next==='catalog'){branch=false;query.value=''}
    if(next&&next!=='focus')put($('h2'),{settings:'设置与帮助',catalog:'星体与分支',history:'事件记录'}[next])
  }
  function close(){
    if(!$('.confirm').hidden){$('.confirm').hidden=true;return}
    if(panel==='focus')send('focus','')
    setPanel(panel==='focus'?'':v.focus?'focus':'')
  }
  function node(id){return s.nodes.find(n=>n.id===id)}
  function choose(id){
    if(!node(id)){toast('该星体已不在当前宇宙中');return}
    setPanel('focus')
    send('focus',id)
  }
  function track(e){
    if(!e){toast('尚无可追踪的事件');return}
    const ids=e.kind==='birth'?[e.to,e.from]:[e.from,e.to]
    const n=ids.map(node).find(Boolean)
    if(n)choose(n.id)
    else if(s.systems[e.home]){setPanel('');send('scope',e.home);toast('事件星体已离开，已定位到相关星系')}
    else toast('这条记录没有可追踪的星体')
  }
  function full(){
    if(!document.fullscreenEnabled)return toast('此窗口不支持全屏')
    const op=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
    op.catch(()=>toast('无法进入全屏，请在浏览器中打开'))
  }
  function act(k){
    const verdict=api.canAct(k,v.focus)
    if(verdict.ok)send('act',{id:v.focus,type:k})
    else toast(verdict.message||'暂不可用')
  }

  function activate(k){
    if(k==='close')close()
    else if(k==='g'||/^s[0-3]$/.test(k)){setPanel('');send('scope',k==='g'?-1:Number(k[1]))}
    else if(/^x\d+$/.test(k))send('speed',Number(k.slice(1)))
    else if(['settings','catalog','history'].includes(k)){if(panel===k)close();else setPanel(k)}
    else if(k==='track')track(shownEvent)
    else if(k==='all'||k==='branch'){branch=k==='branch';rows.scrollTop=0;rowsKey=''}
    else if(k==='full'||k==='fullscreen')full()
    else if(k==='show'||k==='hide'||k==='hidden'){setPanel('');send('hidden')}
    else if(k==='new'){$('.confirm').hidden=false;$('.confirm').scrollIntoView({block:'nearest'});byCmd('cancel').focus()}
    else if(k==='confirm'){setPanel('');send('new')}
    else if(k==='cancel')$('.confirm').hidden=true
    else if(controls.some(([type])=>type===k))act(k)
    else if(['home','auto','angle'].includes(k)){setPanel('');send(k)}
    else send(k)
    update(api.getState(),api.getView())
  }
  function click(e){
    const b=e.target.closest('button')
    if(!b)return
    if(e.detail)b.blur()
    if(b.dataset.flight){
      const id=Number(b.dataset.flight)
      if(!s.flights.some(f=>f.id===id))return toast('飞船已抵达')
      send('flight',id)
      if(api.getView().flight===id)setPanel('')
    }
    else if(b.dataset.origin)choose(b.dataset.origin)
    else if(b.dataset.node)choose(b.dataset.node)
    else if(b.dataset.event)track(rowEvents.get(b.dataset.event))
    else if(b.dataset.c)activate(b.dataset.c)
  }
  function key(e){
    if(e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return
    if(e.key==='Escape'){
      if(v.hidden)activate('show')
      else if(panel){close();update(api.getState(),api.getView())}
      else return
    }else{
      if(e.repeat||e.target.closest?.('input,textarea,select,[contenteditable=true]'))return
      if(e.code==='Space'&&e.target.closest?.('button'))return
      const k={' ':'pause',r:'home',g:'g',a:'auto',l:'labels',o:'orbits',v:'angle',h:'hidden',f:'full'}[e.key.toLowerCase()]
      if(!k)return
      activate(k)
    }
    e.preventDefault()
  }
  function fullscreen(){
    const yes=!!document.fullscreenElement
    byCmd('full').innerHTML=icon(yes?'exit':'full')
    byCmd('full').title=yes?'退出全屏 (F)':'全屏 (F)'
    put(byCmd('fullscreen'),yes?'退出全屏':'全屏')
  }
  function focus(n){
    put($('h2'),n.name)
    put($('.mode span'),s.systems[n.home].name+'　·　版本 '+n.level)
    put($('.mode b'),n.mode)
    const note=$('.orbit-note')
    const incl=window.Orbits?.tracks?.grok?.[4]
    const text=n.generation?'':({
       grok:'观测卫星 · 金色轨道倾角 '+(incl??59)+'°',
       apple:'两块残骸 · Siri 和 Apple Intelligence',
       qwen:'千问小行星带 · 四种模型规模',
       kimi:'长周期彗星 · 冰蓝色椭圆轨道',
       minimax:'长周期彗星 · 绯红色椭圆轨道'
    })[n.id]
    note.hidden=!text
    if(text){note.dataset.planet=n.id;put(note,text)}
    ;[n.energy,n.heat,n.share,n.progress].forEach((num,i)=>{
      const item=$$('.metrics>div')[i]
      put(item.querySelector('b'),i===2?num.toFixed(1)+'%':Math.round(num)+(i===3?'%':''))
      item.querySelector('i').style.width=Math.min(100,Math.max(0,num))+'%'
      item.classList.toggle('hot',i===1&&num>=75)
    })
    const policy=window.Ecology?.insight?.(n,s)
    $('.policy').hidden=!policy
    if(policy){
      put($('.policy b'),policy.strategy)
      const reward=(policy.lastReward>0?'+':'')+policy.lastReward.toFixed(3)
      put($('.policy small'),policy.rounds?'学习 '+policy.rounds+' 轮 · 上轮收益 '+reward:'已学习 0 轮')
      put($('.policy p'),policy.reason)
    }
    const ancestry=$('.ancestry'),parent=node(n.parentId),link=$('.parent'),family=$('.family select')
    const children=s.nodes.filter(item=>item.parentId===n.id)
    put(ancestry,n.generation?'第 '+n.generation+' 代'+(parent?'':' · 源自 '+n.parentName):'母星 · 初始星体')
    ancestry.title=n.generation?'诞生于'+stamp(n.born):'初始星体'
    link.hidden=!parent
    if(parent){link.dataset.origin=parent.id;put(link,'亲代 '+parent.name);link.title='前往'+parent.name}
    family.hidden=!children.length
    const key=n.id+'|'+children.map(c=>c.id).join('|')
    if(family.dataset.items!==key){
      family.dataset.items=key
      family.replaceChildren(new Option('子代 '+children.length,''))
      family.options[0].disabled=true
      for(const child of children)family.add(new Option(child.name+' · '+s.systems[child.home].name,child.id))
    }
    const event=s.events.findLast(e=>e.from===n.id||e.to===n.id)
    const ships=s.flights.filter(f=>f.from===n.id||f.to===n.id)
    const flight=ships.find(f=>f.kind==='seed')||ships[0],follow=$('.follow')
    put($('.context'),event?event.text:'尚无相关事件')
    $('.context').hidden=!!(flight&&event&&flight.from===event.from&&flight.start===event.t&&
      (flight.kind===event.kind||flight.kind==='share'&&event.kind==='open'))
    follow.hidden=!flight
    if(flight){
      const target=flight.kind==='seed'?'种子舱 → '+s.systems[flight.home].name:'权重 → '+(node(flight.to)?.name||'伙伴')
      follow.dataset.flight=flight.id
      put(follow.querySelector('span'),target+' · '+Math.max(0,Math.ceil(flight.end-s.t))+' 秒')
    }
    controls.forEach(([k,label],i)=>{
      const b=byCmd(k),status=api.canAct(k,n.id),seconds=Math.ceil(s.cooldowns[k]-s.t)
      b.setAttribute('aria-disabled',String(!status.ok))
      const why=status.message||label
      b.title=why
      b.setAttribute('aria-label',label+'，'+why)
      put(b.querySelector('small'),!status.ok?(seconds>0?seconds+' 秒':'查看原因'):['恒星供给','−12 能量','−32 能量'][i])
    })
  }
  function row(title,detail,id,event){
    const b=document.createElement('button')
    b.type='button'
    if(event){b.dataset.event=String(id);rowEvents.set(String(id),event);b.dataset.kind=event.kind}
    else b.dataset.node=String(id)
    const titleEl=document.createElement('span'),small=document.createElement('small')
    put(titleEl,title);put(small,detail);b.append(titleEl,small)
    b.insertAdjacentHTML('beforeend',icon('arrow'))
    return b
  }
  function listing(){
    const history=panel==='history',stats=s.stats
    const needle=query.value.trim().toLocaleLowerCase()
    const subset=history?s.events:s.nodes.filter(n=>(!branch||n.generation>0)&&[n.name,n.parentName,n.brand,s.systems[n.home].name].join(' ').toLocaleLowerCase().includes(needle))
    const key=(history?['events',s.seed,subset.length,subset.at(-1)?.id]:['nodes',s.seed,needle,branch,...subset.map(n=>n.id)]).join('|')
    put($('.summary'),history?'发布 '+stats.releases+'　新生 '+stats.births+'　退场 '+stats.retired+'　传输 '+stats.transfers:'星体 '+s.nodes.length+'　分支 '+s.nodes.filter(n=>n.generation>0).length+'　在途 '+s.flights.length)
    if(rowsKey===key)return
    press('all',!branch);press('branch',branch)
    // Keep the visible history stable while reading older entries.
    if(history&&rowsKey&&(rows.scrollTop>5||rows.contains(document.activeElement)||rows.matches(':hover,:active')))return
    rowsKey=key
    const out=document.createDocumentFragment()
    rowEvents.clear()
    if(history){
      for(const e of [...subset].reverse())out.append(row(e.text,stamp(e.t)+'　'+(s.systems[e.home]?.name||''),e.id,e))
    }else{
      for(const n of subset)out.append(row(n.name,s.systems[n.home].name+'　'+(n.generation?'第 '+n.generation+' 代 · '+n.parentName:'母星'),n.id))
    }
    if(!subset.length){
      const empty=document.createElement('p')
      put(empty,history?'尚无事件':needle?'没有匹配的星体':'尚未诞生分支')
      out.append(empty)
    }
    rows.replaceChildren(out)
  }
  function update(state,view){
    s=state;v=view
    if(s.seed!==lastSeed){
      lastSeed=s.seed;selected='';rowsKey='';shownEvent=lastEvent=null;lastAt=-Infinity;setPanel('')
    }
    hud.classList.toggle('off',!!v.hidden)
    if(v.hidden)return
    if(selected!==v.focus){
      selected=v.focus
      if(selected){setPanel('focus');$('.facts').scrollTop=0}
      else if(panel==='focus')setPanel('')
    }else if(!panel&&selected)setPanel('focus')
    put($('time span'),day(s.t));put($('time b'),clock(s.t))
    press('g',v.scope===-1)
    const angle=byCmd('angle'),mode=['俯视','侧视','斜视'][v.angle||0]
    put(angle.querySelector('span'),mode)
    angle.title='切换至'+mode+' (V)'
    if(angle.getAttribute('aria-label')!==angle.title)angle.setAttribute('aria-label',angle.title)
    press('angle',!!v.angle)
    s.systems.forEach((sys,i)=>{
      const b=byCmd('s'+i)
      put(b.querySelector('span'),sys.name)
      b.title=sys.name+' · 恒星储备 '+Math.round(sys.power)
      b.setAttribute('aria-label',b.title)
      press('s'+i,v.scope===i)
    })
    const pause=byCmd('pause')
    if(pause.dataset.paused!==String(v.paused)){
      pause.dataset.paused=String(v.paused)
      pause.title=(v.paused?'继续':'暂停')+' (空格)'
      pause.setAttribute('aria-label',pause.title)
      pause.innerHTML=icon(v.paused?'play':'pause')
    }
    for(const x of [1,4,16,64])press('x'+x,v.speed===x)
    for(const k of ['auto','labels','orbits'])press(k,v[k])
    for(const k of ['history','catalog','settings'])press(k,panel===k)
    const latest=s.events.at(-1)
    if(!latest||latest.t<lastEvent?.t){shownEvent=null;lastAt=-Infinity}
    if(!shownEvent||latest?.id!==lastEvent?.id&&performance.now()-lastAt>=2700&&!byCmd('track').matches(':hover,:focus')){
      shownEvent=lastEvent=latest;lastAt=performance.now()
      const b=byCmd('track')
      put(b.querySelector('span'),latest?.text||'等待首条星际消息')
      b.title=latest?stamp(latest.t)+'　'+latest.text:'暂无事件'
      b.dataset.kind=latest?.kind||''
      if(latest&&!matchMedia('(prefers-reduced-motion: reduce)').matches)b.querySelector('span').animate([{opacity:.25,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:280})
    }
    if(panel==='focus'){
      const n=node(v.focus)
      if(n)focus(n)
      else setPanel('')
    }else if(['catalog','history'].includes(panel))listing()
    else if(panel==='settings')put($('.storage'),v.storage||'')
  }
  root.addEventListener('click',click)
  $('.family select').onchange=e=>{
    const id=e.target.value
    e.target.selectedIndex=0;e.target.blur()
    if(id)choose(id)
  }
  query.oninput=()=>{rows.scrollTop=0;listing()}
  document.addEventListener('keydown',key)
  document.addEventListener('fullscreenchange',fullscreen)
  fullscreen()
  update(s,v)
  return {update,toast,destroy(){
    clearTimeout(timer)
    document.removeEventListener('keydown',key)
    document.removeEventListener('fullscreenchange',fullscreen)
    root.removeEventListener('click',click);root.replaceChildren()
  }}
}
