// A pair of isolated runs. Assembly shares the exact simulation, geometry, storage codec and camera of the main app.
'use strict';
const fs=require('node:fs'),path=require('node:path'),E=require('./sim/engine.js'),assert=require('node:assert/strict');
const file=(name)=>path.resolve(__dirname,name);
const read=(name)=>new TextDecoder('utf8',{fatal:true}).decode(fs.readFileSync(file(name)));
function build(){
 const text=read('../片尾续玩-蓝移星系.json'),f=JSON.parse(text);
 assert(E.validate(f.state));assert.deepEqual(E.advance(E.create(f.state.seed),f.state.t),f.state);
 const code=require('./build.cjs').build(true);
 const parts=Array.from(code.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g),x=>x[1]);
 assert(parts.pop().includes('window.makeHud'));assert(parts.at(-1).includes('window.createSky'));
 parts.push(read('storage.js'),'window.twinBase='+JSON.stringify(f).replaceAll('<','\\u003c')+';',read('lab/control.js'));
 for(const text of parts)new (require('node:vm').Script)(text);
 const html=read('lab/base.html').replace('/* SHEET */',()=>read('lab/screen.css')).replace('<!-- RUNTIME -->',()=>
 '<!--\n'+read('vendor/LICENSE-three.txt')+'\n-->\n'+parts.map(v=>'<script>\n'+v.replace(/<\/script/gi,'<\\/script')+'\n</script>').join('\n'));
 assert(!/\uFFFD|你现在处于这里|微信|定位针|📍/.test(html));assert(html.includes('平行宇宙'));
 return html
}
module.exports={build};
if(require.main===module){
 const dest=file(process.argv[2]||'../平行宇宙实验.html'),html=build();
 if(fs.existsSync(dest)&&read(dest)!==html){
  fs.mkdirSync(file('qa/history'),{recursive:true});
  fs.copyFileSync(dest,file('qa/history/'+Date.now()+'-'+path.basename(dest)),fs.constants.COPYFILE_EXCL)
 }
 if(!fs.existsSync(dest)||read(dest)!==html)fs.writeFileSync(dest,html);
 assert.equal(read(dest),html);console.log('Verified',dest,Buffer.byteLength(html));
}