using System;
using System.Drawing;
using System.IO;
using System.Diagnostics;
using System.Globalization;
using System.Reflection;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed class Universe : Form {
    const string Origin="https://ai-universe.invalid/";
    const string Headers="Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\n"+
        "X-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\n"+
        "Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; "+
        "img-src data: blob:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'\r\n";
    static readonly Encoding Utf8=new UTF8Encoding(false,true);
    static string report, profile, token;
    static long savedT, savedSeed;
    // WebView2 may serialize exact JS integers as 2695375797.0 or in scientific notation.
    static long SafeInteger(string raw,long minimum=0) {
        decimal value;
        if(!decimal.TryParse(raw,NumberStyles.Float,CultureInfo.InvariantCulture,out value) ||
            value<minimum || value>9007199254740991m || decimal.Truncate(value)!=value)
            throw new FormatException("Invalid JS safe integer: "+raw);
        return (long)value;
    }
    WebView2 browser;
    readonly Label notice=new Label{Dock=DockStyle.Fill,TextAlign=ContentAlignment.MiddleCenter,
        ForeColor=Color.White,Visible=false};
    DateTime lastRecovery;
    int recoveryCount, navigation, reloadProbe;
    bool recovering, failing;
    readonly Timer limit=new Timer{Interval=50000};
    readonly int pass;
    bool Testing { get {return pass>0;} }
    bool closing, allowClose, full, ready;
    Rectangle bounds;
    FormWindowState state;
    Process engine;

    [STAThread]
    static int Main(string[] args) {
        bool test=args.Length==1 && args[0]=="--self-test";
#if FIXTURE
        if(!test)return 3;
#endif
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        if(test) {
            token=Guid.NewGuid().ToString("N");
            report=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"test-"+token.Substring(0,10));
            Directory.CreateDirectory(report);
            profile=Path.Combine(report,"profile");
        } else profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AI-Universe-Evolution","WebView2");
        try {
            for(int i=test?1:0;i<=(test?2:0);i++) {
                using(var form=new Universe(i)) {
                    Application.Run(form);
                    if(test && form.engine!=null) {
                        using(var p=form.engine) if(!p.WaitForExit(10000))throw new Exception("Browser did not exit");
                    }
                }
                if(Environment.ExitCode!=0)return Environment.ExitCode;
            }
            if(test)Log("PASS");
            return 0;
        }catch(Exception ex){ Error(ex.ToString());return 2; }
    }
    static void Log(string s) {
        if(report!=null)File.AppendAllText(Path.Combine(report,"self-test.log"),s+Environment.NewLine,Utf8);
    }
    static void Error(string message) {
        Environment.ExitCode=2;
        if(report!=null)Log("FAIL "+message);
        else MessageBox.Show("请检查 Microsoft Edge WebView2 运行时及同目录的三个 DLL。也可用浏览器打开 AI宇宙.html。"+
            Environment.NewLine+message,"AI 宇宙",MessageBoxButtons.OK,MessageBoxIcon.Warning);
    }
    protected override bool ShowWithoutActivation {get{return Testing;}}
    Universe(int stage) {
        pass=stage; Text="AI 宇宙 · 演化版";
        BackColor=Color.FromArgb(4,9,21);
        var area=Screen.PrimaryScreen.WorkingArea;
        StartPosition=FormStartPosition.CenterScreen;
        ClientSize=new Size(Math.Min(1620,(int)(area.Width*.88)),Math.Min(936,(int)(area.Height*.86)));
        MinimumSize=new Size(740,510);
        if(Testing) {
            ShowInTaskbar=false;Opacity=0;ClientSize=new Size(1440,820);
            limit.Tick+=delegate {Fail("timeout");};limit.Start();
        }
        Controls.Add(notice);CreateBrowser();
        Shown+=async delegate {await Start();};
        FormClosing+=SaveOnClose;
        FormClosed+=delegate {limit.Stop();limit.Dispose();browser.Dispose();};
    }
    void CreateBrowser(){
        browser=new WebView2{Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor};
        Controls.Add(browser);
        if(notice.Visible)notice.BringToFront();
    }
    async void Fail(string message) {
        if(allowClose || IsDisposed)return;
        if(Testing) {
            Error(message);
            if(failing)return;
            failing=true;limit.Stop();
            // Keep the message pump alive briefly for ProcessFailed after a COM task fails.
            await Task.Delay(900);
        }else Error(message);
        if(IsDisposed)return;
        allowClose=true;BeginInvoke(new Action(Close));
    }
    void ProcessFailure(WebView2 source,CoreWebView2ProcessFailedEventArgs args) {
        string detail="ProcessFailed kind="+args.ProcessFailedKind;
        try {detail+=" reason="+args.Reason+" exit="+args.ExitCode+" description="+args.ProcessDescription;}
        catch(Exception ex){detail+=" details unavailable: "+ex.Message;}
        if(IsDisposed || browser!=source)return;
        if(Testing){Fail(detail);return;}
        bool gone=args.ProcessFailedKind==CoreWebView2ProcessFailedKind.BrowserProcessExited ||
            args.ProcessFailedKind==CoreWebView2ProcessFailedKind.RenderProcessExited;
        Recover(source,detail,gone);
    }
    async void Recover(WebView2 source,string reason,bool gone) {
        if(IsDisposed || closing || allowClose || recovering || source!=browser)return;
        recovering=true;
        try {
            int initial=navigation;
            if(!gone) {
                // GPU and utility processes can self-restart. Give the page time to restore WebGL first.
                await Task.Delay(3200);
                if(IsDisposed || closing || initial!=navigation)return;
                try {
                    var health=source.CoreWebView2.ExecuteScriptAsync(@"(()=>{
                        const gl=document.querySelector('#space')?.getContext('webgl2');
                        if(gl&&!gl.isContextLost()&&window.universe)return true;
                        window.universe?.save();return false
                    })()");
                    if(await Task.WhenAny(health,Task.Delay(2200))==health && await health=="true")return;
                }catch{ /* a renderer may have exited while being probed */ }
            }
            await Task.Yield();
            if(IsDisposed || closing || initial!=navigation)return;
            ready=false;SetFullscreen(false);
            if((DateTime.UtcNow-lastRecovery).TotalSeconds>60)recoveryCount=0;
            lastRecovery=DateTime.UtcNow;
            notice.Text="显示进程已中断，正在从最近一次本机存档恢复…";
            notice.Visible=true;notice.BringToFront();
            if(++recoveryCount>2){
                if(Testing){Fail("Too many recovery attempts");return;}
                if(MessageBox.Show(this,"显示进程多次中断。要重新载入最近一次本机存档吗？\r\n"+reason,
                    Text,MessageBoxButtons.YesNo,MessageBoxIcon.Warning)!=DialogResult.Yes){Close();return;}
                recoveryCount=0;
            }
            source.Dispose();
            await Task.Delay(850);
            if(IsDisposed || closing)return;
            CreateBrowser();
            await Start();
        }catch(Exception ex){Fail(reason+Environment.NewLine+ex.Message);}
        finally{recovering=false;}
    }
    async void SaveOnClose(object sender,FormClosingEventArgs e) {
        if(allowClose || !ready)return;
        e.Cancel=true;
        if(closing)return;
        closing=true;
        try {
            var op=browser.CoreWebView2.ExecuteScriptAsync(@"(()=>{
                if(!window.universe)return false;
                const u=window.universe;
                if(u.save()===false)return false;
                return [u.getState().t,u.getState().seed,localStorage.length];
            })()");
            if(await Task.WhenAny(op,Task.Delay(2500))!=op)throw new Exception("save timeout");
            var result=await op;
            Log("close-save "+result);
            if(!result.StartsWith("["))throw new Exception("save failed");
            if(Testing) {
                var values=result.Trim('[',']').Split(',');
                savedT=SafeInteger(values[0]);savedSeed=SafeInteger(values[1],1);
                if(SafeInteger(values[2])<2)throw new Exception("Missing storage");
            }
            await Task.Delay(220);
        }catch(Exception ex){
            if(Testing)Error(ex.Message);
            else if(MessageBox.Show("未能确认存档。仍要退出吗？",Text,MessageBoxButtons.YesNo,MessageBoxIcon.Warning,MessageBoxDefaultButton.Button2)!=DialogResult.Yes){
                closing=false;return;
            }
        }
        allowClose=true;
        if(!IsDisposed)BeginInvoke(new Action(Close));
    }
    void FullscreenChanged(object sender,object args) {
        SetFullscreen(browser.CoreWebView2.ContainsFullScreenElement);
    }
    void SetFullscreen(bool next){
        if(next==full)return;
        full=next;
        if(full){
            state=WindowState;bounds=state==FormWindowState.Normal?Bounds:RestoreBounds;
            var monitor=Screen.FromControl(this);
            WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;Bounds=monitor.Bounds;
        }else{FormBorderStyle=FormBorderStyle.Sizable;Bounds=bounds;WindowState=state;}
    }
    void Download(object sender,CoreWebView2DownloadStartingEventArgs e) {
        e.Handled=true;
        if(!e.DownloadOperation.Uri.StartsWith("blob:"+Origin,StringComparison.Ordinal) ||
            !e.ResultFilePath.EndsWith(".json",StringComparison.OrdinalIgnoreCase)){e.Cancel=true;return;}
        if(Testing){e.ResultFilePath=Path.Combine(report,"probe.json");return;}
        var pending=e.GetDeferral();
        BeginInvoke(new Action(delegate {
            try {
                using(var dialog=new SaveFileDialog{Filter="JSON 存档 (*.json)|*.json",DefaultExt="json",
                    FileName=Path.GetFileName(e.ResultFilePath),RestoreDirectory=true,OverwritePrompt=true}) {
                    if(dialog.ShowDialog(this)==DialogResult.OK && dialog.FileName.EndsWith(".json",StringComparison.OrdinalIgnoreCase))
                        e.ResultFilePath=dialog.FileName;
                    else e.Cancel=true;
                }
            }catch{e.Cancel=true;}finally{pending.Complete();}
        }));
    }
    async Task Start() {
        try {
            byte[] page;
            using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("universe.html"))
            using(var m=new MemoryStream()){s.CopyTo(m);page=m.ToArray();}
            string html=Utf8.GetString(page);
            if(!html.Contains("AI 宇宙") || html.Contains("\uFFFD"))throw new Exception("UTF-8");
            var options=new CoreWebView2EnvironmentOptions();
            options.AdditionalBrowserArguments="--disable-background-networking --disable-component-update --disable-sync --no-proxy-server --host-resolver-rules=\"MAP * ~NOTFOUND\""+
                (Testing?" --disable-renderer-backgrounding --disable-background-timer-throttling --disable-backgrounding-occluded-windows":"");
            var source=browser;
            var env=await CoreWebView2Environment.CreateAsync(null,profile,options);
            if(IsDisposed || source!=browser || source.IsDisposed)return;
            await source.EnsureCoreWebView2Async(env);
            if(IsDisposed || source!=browser || source.IsDisposed)return;
            var w=source.CoreWebView2;
            w.ProcessFailed+=(o,e)=>ProcessFailure(source,e);
            if(Testing){
                if(engine!=null)engine.Dispose();
                engine=Process.GetProcessById((int)w.BrowserProcessId);
                Log("pass="+pass+" pid="+engine.Id+" runtime="+env.BrowserVersionString);
            }
            w.Settings.AreHostObjectsAllowed=false;w.Settings.IsWebMessageEnabled=false;
            w.Settings.AreDevToolsEnabled=false;w.Settings.AreDefaultContextMenusEnabled=false;
            w.Settings.IsStatusBarEnabled=false;w.Settings.IsSwipeNavigationEnabled=false;
            w.Settings.IsZoomControlEnabled=false;w.Settings.AreBrowserAcceleratorKeysEnabled=false;
            w.Settings.IsGeneralAutofillEnabled=false;w.Settings.IsPasswordAutosaveEnabled=false;
            w.ContainsFullScreenElementChanged+=FullscreenChanged;
            w.NewWindowRequested+=(o,e)=>e.Handled=true;
            w.PermissionRequested+=(o,e)=>e.State=CoreWebView2PermissionState.Deny;
            w.LaunchingExternalUriScheme+=(o,e)=>e.Cancel=true;
            w.DownloadStarting+=Download;
            w.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            w.WebResourceRequested+=(o,e)=>{
                if(e.Request.Uri==Origin && e.Request.Method=="GET" && e.ResourceContext==CoreWebView2WebResourceContext.Document)
                    e.Response=env.CreateWebResourceResponse(new MemoryStream(page,false),200,"OK",Headers);
                else e.Response=env.CreateWebResourceResponse(null,403,"Forbidden","Cache-Control: no-store\r\n");
            };
            ulong active=0;
            w.NavigationStarting+=(o,e)=>{
                if(e.Uri!=Origin || source!=browser){e.Cancel=true;return;}
                if(Testing && navigation>0 && !(navigation==1 && reloadProbe==1) &&
                    !(navigation==2 && reloadProbe==2)){e.Cancel=true;Fail("Unexpected page reload");return;}
                active=e.NavigationId;navigation++;ready=false;
                if(full)SetFullscreen(false);
            };
            w.NavigationCompleted+=async (o,e)=>{
                if(IsDisposed || source!=browser || source.IsDisposed || active!=e.NavigationId || failing)return;
                if(!e.IsSuccess){
                    if(Testing)Fail(e.WebErrorStatus.ToString());
                    else Recover(source,e.WebErrorStatus.ToString(),true);
                    return;
                }
                ready=true;
                if(!Testing){notice.Visible=false;browser.Focus();return;}
                try{await Check(w);}catch(Exception ex){Fail(ex.ToString());}
            };
            w.Navigate(Origin);
        }catch(Exception ex){Fail(ex.ToString());}
    }
    async Task Until(CoreWebView2 w,string condition) {
        for(int i=0;i<100;i++){
            if(await w.ExecuteScriptAsync("!!("+condition+")")=="true")return;
            await Task.Delay(120);
        }
        throw new Exception("condition failed: "+condition+" "+await w.ExecuteScriptAsync("document.body.innerText.slice(0,300)"));
    }
    async Task Screenshot(CoreWebView2 w,string file) {
#if !FIXTURE
        await Until(w,"universe.debug().camera.phase===1");
        await Task.Delay(180);
        Log("capture "+file+" "+await w.ExecuteScriptAsync("universe.debug().camera"));
#endif
        using(var stream=File.Create(Path.Combine(report,file+".png")))
            await w.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,stream);
    }
    async Task Check(CoreWebView2 w) {
        await Until(w,@"window.universe && document.title.includes('AI 宇宙') && location.href==='https://ai-universe.invalid/' &&
            isSecureContext && document.querySelector('#space').width>1 && document.querySelector('#overlay').width>1 &&
            document.querySelector('#hud') && universe.getState().nodes.length>0 && universe.getState().seed>0");
        string summary="({title:document.title,url:location.href,seed:universe.getState().seed,t:universe.getState().t,storage:universe.getView().storage,focus:universe.getView().focus})";
        Log("start "+await w.ExecuteScriptAsync(summary));
        if(pass==1){
            if(await w.ExecuteScriptAsync("localStorage.setItem('host-probe','"+token+"'); true")!="true")throw new Exception("localStorage write failed");
            await w.ExecuteScriptAsync("if(universe.getView().paused)universe.cmd('pause')");
            string edge=await w.ExecuteScriptAsync("[0,1,2695375797,4294967295,Number.MAX_SAFE_INTEGER]");
            string[] fields=edge.Trim('[',']').Split(',');
            long[] expected={0,1,2695375797L,4294967295L,9007199254740991L};
            for(int i=0;i<expected.Length;i++)
                if(SafeInteger(fields[i],i==0?0:1)!=expected[i])throw new Exception("JS integer mismatch");
            Log("safe integers OK "+edge);
            var t=SafeInteger(await w.ExecuteScriptAsync("universe.getState().t"));
            await Until(w,"universe.getState().t>"+t);
            await Screenshot(w,"overview");
            await w.ExecuteScriptAsync("universe.cmd('focus','doubao')");
            await Until(w,"universe.getView().focus==='doubao'");
            await Task.Delay(1300);Log("select "+await w.ExecuteScriptAsync(summary));
            await Screenshot(w,"doubao");
            await w.ExecuteScriptAsync("universe.cmd('scope',-1)");
            await Until(w,"universe.getView().scope===-1");
            await w.ExecuteScriptAsync(@"(()=>{const a=document.createElement('a');
                a.download='probe.json';a.href=URL.createObjectURL(new Blob(['{""name"":""豆包""}'],{type:'application/json'}));
                document.body.appendChild(a);a.click();a.remove()})()");
            string probe=Path.Combine(report,"probe.json");
            for(int i=0;i<50 && !File.Exists(probe);i++)await Task.Delay(100);
            if(File.ReadAllText(probe,Utf8)!="{\"name\":\"豆包\"}")throw new Exception("JSON export mismatch");
            Log("blob JSON export OK");
            // Test the file input path without opening a native dialog or replacing the live simulation.
            var serializer=new JavaScriptSerializer();
            var js=@"(()=>{const f=document.createElement('input');f.type='file';f.accept='.json';f.hidden=true;
                f.onchange=async()=>{window.__hostImportProbe=JSON.parse(await f.files[0].text()).name; f.remove()};
                document.body.appendChild(f);return f})()";
            var raw=await w.CallDevToolsProtocolMethodAsync("Runtime.evaluate",serializer.Serialize(new{expression=js}));
            var obj=serializer.Deserialize<Dictionary<string,object>>(raw);
            var input=(Dictionary<string,object>)obj["result"];
            await w.CallDevToolsProtocolMethodAsync("DOM.setFileInputFiles",
                serializer.Serialize(new{objectId=input["objectId"],files=new[]{probe}}));
            await Until(w,"window.__hostImportProbe==='豆包'");
            Log("JSON file input OK");
        }else{
            await Until(w,"localStorage.getItem('host-probe')==='"+token+"' && universe.getState().seed==="+savedSeed+" && universe.getState().t>="+savedT);
            if(reloadProbe==0){
                Log("resume OK");
                await Task.Delay(900);await Screenshot(w,"resumed");
                if(await w.ExecuteScriptAsync("universe.save()!==false")!="true")throw new Exception("reload save failed");
                reloadProbe=1;w.Reload();return;
            }
            await Until(w,"document.querySelector('#space').getContext('webgl2')?.isContextLost()===false");
            if(reloadProbe==1){
                Log("local reload OK");
                if(await w.ExecuteScriptAsync("universe.save()!==false")!="true")throw new Exception("recreate save failed");
                await Task.Delay(300);
                if(failing || IsDisposed)return;
                reloadProbe=2;
                Log("planned control recreation (no process fault)");
                Recover(browser,"planned test",true);return;
            }
            if(reloadProbe!=2)throw new Exception("Unexpected recreation");
            Log("control recreation OK");
        }
        Close();
    }
}
