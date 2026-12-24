'use strict'
const fs=require('node:fs'), path=require('node:path'), {Script}=require('node:vm');
const root=__dirname, read=f=>{
 const b=fs.readFileSync(path.join(root,f)),t=new TextDecoder('utf-8',{fatal:true}).decode(b);
 if(t.includes('\uFFFD'))throw Error('Encoding '+f);
 return t;
};
const files=['vendor/three.min.js','sim/engine.js','art/models.js','art/props.js','art/stellar.js','art/space.js',
  'orbit.js','art/worlds.js','art/starfield.js','art/ship.js','art/voyages.js','camera.js','labels.js','scene.js','ui/hud.js'];
function build(preview=false){
 const sources=[...files,...(preview?[]:['storage.js','main.js'])].map(f=>{
    const s=read(f);new Script(s,{filename:f});return '<script>\n'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>'
 });
 return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="color-scheme" content="dark"><title>AI 宇宙 · 共生星系</title><link rel="icon" href="data:,">'+
 '<style>*{box-sizing:border-box}html,body{overflow:hidden;margin:0;height:100%;color:#e6f7ff;background:#030915;font:14px "Segoe UI","Microsoft YaHei UI","Microsoft YaHei",sans-serif}#space,#overlay{position:fixed;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none}#overlay{pointer-events:none}#boot{position:fixed;inset:0;display:grid;place-content:center;text-align:center;gap:18px;padding:26px;background:#030915;transition:opacity .5s;z-index:45}#boot b{font-size:24px;letter-spacing:5px}#boot em{font-style:normal;color:#a8c4de}#boot.hide{opacity:0;pointer-events:none}'+read('ui/hud.css')+'</style></head><body>'+
 '<canvas id="space" tabindex="0" aria-label="可旋转的三维星空"></canvas><canvas id="overlay"></canvas><div id="hud"></div>'+
 '<div id="boot"><b>AI 宇宙</b><em>正在进入星系…</em></div><!--\n'+read('vendor/LICENSE-three.txt')+'\n-->\n'+sources.join('\n')+'\n</body></html>'
}
function publish(output,preview=false){
 const html=build(preview),file=path.resolve(root,output);
 if(fs.existsSync(file)){
   if(fs.readFileSync(file).equals(Buffer.from(html))){console.log('Identical',file);return file}
   const dir=path.join(root,'qa','history');fs.mkdirSync(dir,{recursive:true});
   fs.copyFileSync(file,path.join(dir,Date.now()+'-'+path.basename(file)),fs.constants.COPYFILE_EXCL);
 }
 fs.writeFileSync(file,html,'utf8');
 const bytes=fs.readFileSync(file);
 if(!bytes.equals(Buffer.from(html))||!html.includes('AI 宇宙')||/你现在处于这里|微信|定位针|📍/.test(html))throw Error('Verify output');
 console.log('UTF-8',bytes.length,file);return file
}
module.exports={build,publish};
if(require.main===module)publish(process.argv[2]||'../AI宇宙.html',process.argv.includes('--preview'));