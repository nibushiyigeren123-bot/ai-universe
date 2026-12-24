// Telemetry for the video comes from the live page. This is not part of the simulator.
window.buildFilmPanel=(tour=false)=>{
 const live=document.getElementById('space'),labels=document.getElementById('overlay'),sheet=document.createElement('canvas');
 sheet.width=live.width;sheet.height=live.height;
 const ctx=sheet.getContext('2d',{alpha:false}),W=1680,H=720,d=sheet.width/W;
 const ink='#f1f7ff',pale='#aec8df',cyan='#83eaff',gold='#ffc478',hot='#ff8c6e';
 const font=(s,w=500,mono=false)=>w+' '+s+'px '+(mono?'"Consolas",monospace':'"Segoe UI","Microsoft YaHei UI","Microsoft YaHei",sans-serif');
 const txt=(value,x,y,sz,color=ink,w=500,align='left',mono=false)=>{
   ctx.font=font(sz,w,mono);ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(String(value),x,y)
 };
 const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
 const pin=(x,y,r,c)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()};
 const short=n=>String(Math.floor(n)).padStart(2,'0');
 const ramp=t=>Math.max(0,Math.min(1,t)),ease=x=>{let y=ramp(x);return y*y*(3-2*y)};
 const lines=tour?[
   [0,3.95,'顺着金线看。Grok 真的闯进了行星的轨道吗？'],
   [4.35,7.95,'沿着金线飞行的，是 Grok 观测卫星。'],
   [8.34,12.97,'从上方看，金线和行星轨道好像交在一起。'],
   [13.37,18.98,'转到侧面。Grok 沿着倾斜 59° 的轨道，从星盘上方飞到下方。'],
   [19.3,23.98,'按 O 关掉轨道线。两圈碎石还在，因为每颗碎石都在绕行。'],
   [24.6,29.94,'内侧是千问小行星带。四颗紫晶代表四种模型规模。'],
   [30.55,35.97,'外侧的苹果失落行星带里，Siri 和 Apple Intelligence 还在结伴绕行。'],
   [36.6,40.1,'点选 Grok，按 V 换个角度看。按 O 随时开关轨道线。']
 ]:[
   [0,4.4,'十三颗母星，共享英伟达的算力。'],
   [5.9,10.5,'豆包发射了一枚种子。目的地，蓝移星系。'],
   [11,16.9,'飞行需要 32 秒。这段时间里，母星照常运转。'],
   [18.1,23.4,'沿着金色航线，跟豆包的种子舱去蓝移。'],
   [26.1,31.6,'另一艘种子舱启航了。Kimi 选择了极昼。'],
   [33.5,37.5,'前方是蓝移。第一条轨道还空着。'],
   [38.1,41.8,'豆包·1 在蓝移诞生。'],
   [42.1,48.5,'分支继承部分经验，再根据每轮的得失调整策略。'],
   [51.1,55.1,'千问·4 送来的权重，帮豆包·1 发布了第 2 版。'],
   [57.1,61.5,'分支也能播种。Kimi·2 已经有了自己的下一代。'],
   [61.9,66.1,'把时间调快，观察轨道如何填满，又如何腾出来。'],
   [68.2,73.9,'再看蓝移。豆包·1 已经发布了第 6 版。'],
   [77.1,80.9,'豆包·1 学了 30 轮，正走到生命的尽头。'],
   [81.1,85.2,'豆包·1 退役，蓝移收回轨位和 15 点算力。'],
   [85.6,90.9,'远处的母星豆包，又向这条轨道派出了种子舱。'],
   [94.1,98.8,'豆包·26 诞生。它接过了同一个轨位。'],
   [99.1,104.1,'打开片尾存档，接着看它会怎么选。']
 ];
 function mark(){
    ctx.save();ctx.translate(54,40);ctx.rotate(-.46);
    const g=ctx.createRadialGradient(-4,-6,1,0,0,14);g.addColorStop(0,'#e3ffff');g.addColorStop(.42,'#73eaff');g.addColorStop(1,'#2467c3');
    ctx.lineWidth=1.7;ctx.strokeStyle='#78deff';ctx.beginPath();ctx.ellipse(0,0,22,6,0,0,Math.PI*2);ctx.stroke();pin(0,0,13,g);
    ctx.beginPath();ctx.ellipse(0,0,22,6,0,0,Math.PI);ctx.stroke();pin(19,-3,3.5,gold);ctx.restore();
 }
 function subject(n,s,opacity){
   const left=1268,top=158,w=343;
   ctx.save();ctx.translate(left,top);ctx.globalAlpha=opacity;
   const grad=ctx.createLinearGradient(0,0,w,0);grad.addColorStop(0,'rgba(7,23,43,.94)');grad.addColorStop(1,'rgba(8,24,39,.75)');
   rect(0,0,w,338,grad);rect(0,0,2,338,'#6fcce8');
   txt(n.name,23,41,29,ink,730);txt('第 '+n.level+' 版',w-22,41,18,gold,650,'right');
   txt(s.systems[n.home].name+'星系   /   第 '+n.generation+' 代分支',23,78,16,pale);
   const bars=[['能量',n.energy,cyan],['热量',n.heat,n.heat>70?hot:gold],['研发',n.progress,cyan]];
   bars.forEach(([title,value,c],i)=>{
     const y=125+i*34;txt(title,23,y,16,pale);rect(82,y-2,175,5,'#263d52');rect(82,y-2,value*1.75,5,c);
     txt(Math.round(value)+(i===2?'%':''),w-23,y+1,18,ink,570,'right',true)
   });
   rect(23,222,w-46,1,'rgba(180,215,255,.21)');
   const e=Ecology.insight(n,s);
   txt(e.strategy,23,253,22,cyan,670);txt('已学习 '+e.rounds+' 轮',w-23,254,17,pale,560,'right');
   txt(e.reason,23,298,17,ink);
   ctx.restore()
 }
 function draw(ts){
   const s=universe.getState(),v=universe.getView(),t=s.t;
   ctx.setTransform(d,0,0,d,0,0);ctx.globalAlpha=1;
   ctx.drawImage(live,0,0,W,H);ctx.drawImage(labels,0,0,W,H);
   const g=ctx.createLinearGradient(0,0,0,H);
   g.addColorStop(0,'rgba(1,7,19,.95)');g.addColorStop(.13,'rgba(1,7,19,0)');g.addColorStop(.82,'rgba(1,7,19,0)');g.addColorStop(1,'rgba(1,7,19,.94)');rect(0,0,W,H,g);
   mark();txt('AI 宇宙',88,40,27,ink,750);
   rect(211,29,1,23,'#40677e');txt(tour?'轨道导览':'演化实录',235,41,17,cyan,570);
   const stamp=short((t/3600)%24)+':'+short((t/60)%60)+':'+short(t%60);
   txt('第 '+(Math.floor(t/86400)+1)+' 天',1377,41,16,pale);
   txt(stamp,1467,41,21,ink,600,'left',true);
   txt(v.speed+'×',1635,41,22,gold,700,'right',true);
   const counts=['母星  13','在轨分支  '+(s.nodes.length-13),'退役  '+s.stats.retired,'在途  '+s.flights.length];
   if(tour){
     const id=ts<4?0:ts<8?1:ts<13?2:ts<19?3:ts<24?4:ts<30?5:ts<36?6:7;
     const steps=['英伟达星系','Grok 观测卫星','俯视轨道','侧视轨道','隐藏轨道线','千问小行星带','苹果失落行星带','星系全景'];
     const hints=['行星 · 彗星 · 碎石','独立轨道','V   /   俯视','V   /   侧视','O   /   关闭','0.5B   7B   32B   72B','Siri   /   Apple Intelligence','V   换视角     O   轨道线'];
     const tone=id===5?'#d6a8ff':id===6?'#d5e3f2':id>=1&&id<=3?'#ffdc85':cyan;
     txt(steps[id],W/2-22,41,20,tone,680,'right');
     rect(W/2-1,32,1.5,18,'#527588');txt(hints[id],W/2+22,41,17,pale,560);
   }else counts.forEach((c,i)=>{txt(c,630+140*i,40,16,i===1?ink:pale,560,'center');if(i<3)pin(693+140*i,40,1.65,'#527588')});
   const focus=s.nodes.find(n=>n.id===v.focus);
   if(focus&&!tour){
     let o=ts<54?ease((ts-40)/.72)*ease((54-ts)/.67):ts<93?ease((ts-69)/.7)*ease((81-ts)/.6):ease((ts-96)/.87);
     subject(focus,s,o)
   }
   const e=lines.find(q=>ts>=q[0]&&ts<=q[1]);
   if(e){
     ctx.save();ctx.globalAlpha=(e[0]===0?1:ease((ts-e[0])/.32))*ease((e[1]-ts)/.36);
     ctx.shadowColor='rgba(1,6,15,.93)';ctx.shadowBlur=7;ctx.shadowOffsetY=2;
     txt(e[2],W/2,H-47,23,ink,600,'center');ctx.restore()
   }
   ctx.setTransform(1,0,0,1,0,0);
 }
 return {sheet,draw}
};