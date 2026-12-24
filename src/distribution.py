"""Build and verify two small offline archives from named files. Never bundle local profiles or recorded frames."""
from pathlib import Path
import argparse, zipfile, tempfile, subprocess, hashlib
src = Path(__file__).resolve().parent
root = src.parent
win = ['AI宇宙.exe', 'LICENSE.txt', 'NOTICE.txt', 'Microsoft.Web.WebView2.Core.dll', 'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll']
shared = ['使用说明.txt', '片尾续玩-蓝移星系.json']
app = shared + ['AI宇宙.html', '平行宇宙实验.html'] + ['Windows版/'+k for k in win]
code = shared + ['src/'+x for x in [
    'README.md', 'build.cjs','lab.cjs','distribution.py',
    'main.js','storage.js','camera.js','orbit.js','scene.js','labels.js',
    'lab/base.html','lab/screen.css','lab/control.js','lab/compare.cjs','lab/layout.cjs',
    'film-clock.cjs','film-overlay.js','record.cjs','panorama.cjs','testkit.cjs','soak.cjs','recovery.cjs','stress.cjs',
    'sim/engine.js','sim/engine.test.cjs','ui/hud.css','ui/hud.js','ui/follow-test.cjs','ui/flight-test.cjs','ui/hud-test.cjs',
    'vendor/three.min.js','vendor/LICENSE-three.txt','native/Universe.cs','native/Universe.manifest','native/rebuild-windows.ps1','native/fixture.html',
    'qa/gpu-probe.cjs','qa/tracks/clearance.cjs','qa/orbit-check.cjs',
    *('art/'+k+'.js' for k in ('models','props','ship','space','starfield','stellar','voyages','worlds')),
    *('native/sdk/'+k for k in win[1:])]]
code += ['README.md','.gitignore','.gitattributes','docs/overview.png','docs/fork.png','AI宇宙.html','平行宇宙实验.html']

def check(ok, message):
    if not ok:
        raise ValueError(message)

def pack(path, names, windows, dest):
    data = {}
    for key in names:
        win_file = key.startswith('Windows版/')
        parent = windows if win_file else root
        file = parent/(Path(key).name if win_file else key)
        check(file.resolve().is_relative_to(parent),key)
        raw = data[key] = file.read_bytes()
        if file.suffix.lower() not in ('.png','.dll','.exe'):
            check('\ufffd' not in raw.decode('utf-8'),key)
    with zipfile.ZipFile(path,'x',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for key, raw in data.items():
            z.writestr(key, raw)
    with zipfile.ZipFile(path) as z:
        check(z.testzip() is None and z.namelist()==names, path)
        for key, raw in data.items():
            check(raw==z.read(key),key)
            check(key.isascii() or z.getinfo(key).flag_bits & 0x800,key)
        z.extractall(dest)
    print(path.name,len(names),hashlib.sha256(path.read_bytes()).hexdigest(),flush=True)

if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--windows',type=Path,required=True,help='Directory from rebuild-windows.ps1')
    parser.add_argument('--out',type=Path,default=root/'dist')
    args=parser.parse_args()
    windows=args.windows.resolve()
    out=args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    html=(root/'AI宇宙.html').read_bytes()
    check(html in (windows/win[0]).read_bytes(),'Windows host and HTML differ')
    for name in win[1:]:
        check((windows/name).read_bytes()==(src/'native/sdk'/name).read_bytes(),name)
    with tempfile.TemporaryDirectory(dir=out) as work:
        tmp=Path(work)
        source=tmp/'AI-Universe-Source.zip'
        portable=tmp/'AI-Universe-Portable.zip'
        for path in (source,portable):
            check(not (out/path.name).exists(),'Output already exists: '+path.name)
        pack(source,code,windows,tmp/'source')
        pack(portable,app,windows,tmp/'app')
        for job in ('build.cjs','lab.cjs','sim/engine.test.cjs'):
            subprocess.run(['node',job],cwd=tmp/'source/src',check=True)
        for name in ('AI宇宙.html','平行宇宙实验.html'):
            check((tmp/'source'/name).read_bytes()==(tmp/'app'/name).read_bytes(),name)
        for path in (source,portable):
            with (out/path.name).open('xb') as target:
                target.write(path.read_bytes())
    print('PASS extraction, UTF-8, Windows embedded page, deterministic HTML and engine regression.')
