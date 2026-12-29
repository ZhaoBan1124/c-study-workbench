// This fixture opens our own window class against a disposable local profile.
// The form is never activated or made visible.
using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class WindowCheck {
    readonly ApplicationContext loop=new ApplicationContext();
    Form form;
    WebView2 web;
    int result=1;
    string url;
    Task<string> Eval(string code){return web.CoreWebView2.ExecuteScriptAsync(code);}
    async Task Change(string id,string value){
        if(await Eval("(()=>{const e=document.getElementById('"+id+"');if(!e||e.disabled)return false;e.value='"+value+"';e.dispatchEvent(new Event('change',{bubbles:true}));return e.value==='"+value+"'})()")!="true")
            throw new Exception("Cannot select "+id+" "+value);
    }
    async Task EditorShortcuts(){
        // In a hidden test host, a focused element alone does not receive focus
        // events. Use the WebView test API to generate real focus/blur transitions.
        await web.CoreWebView2.CallDevToolsProtocolMethodAsync("Emulation.setFocusEmulationEnabled","{\"enabled\":true}");
        await Wait("document.hasFocus()","isolated editor window has page focus");
        await Eval("window.qaKey=(target,key,mods={ctrlKey:true})=>target.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key,...mods}));window.qaEditor=document.querySelector('#editor .cm-content');window.qaCode=()=>Array.from(qaEditor.querySelectorAll('.cm-line')).map(x=>x.textContent).join('\\n');window.qaStart=qaCode();qaEditor.focus()");
        await Wait("document.activeElement===qaEditor","editor focus");
        await BrowserKeys(false);
        await Eval("qaKey(qaEditor,'d')");
        await Wait("qaCode().length>qaStart.length","duplicate a code line");
        await Eval("qaKey(qaEditor,'z')");
        await Wait("qaCode()===qaStart","undo code duplication");
        await Eval("qaKey(qaEditor,'f')");
        await Wait("document.querySelector('.localFind .lfQuery')===document.activeElement","editor search");
        await Eval("qaKey(document.activeElement,'h')");
        await Wait("document.querySelector('.lfReplacement').getClientRects().length>0","field replace");
        await Eval("qaKey(document.activeElement,'Escape',{})");
        await Wait("!document.querySelector('.localFind')&&document.activeElement===qaEditor","return to editor");
        await Eval("document.querySelector('nav button').focus()");
        await BrowserKeys(true);
        await Wait("!qaEditor.contains(document.activeElement)&&qaKey(document.activeElement,'d')&&qaKey(document.activeElement,'h')&&qaKey(document.activeElement,'g')&&qaCode()===qaStart&&!document.querySelector('.localFind')","other controls ignore shortcuts");
    }
    async Task BrowserKeys(bool enabled){
        for(int i=0;i<70;i++){
            if(web.CoreWebView2.Settings.AreBrowserAcceleratorKeysEnabled==enabled){
                Console.WriteLine("PASS "+(enabled?"native browser keys restored outside editor":"browser key override scoped to editor"));
                return;
            }
            await Task.Delay(35);
        }
        throw new Exception("Browser key routing did not follow focus");
    }
    async Task Wait(string condition,string name){
        for(int i=0;i<230;i++){
            if(!form.IsDisposed&&web.CoreWebView2!=null&&await Eval("Boolean("+condition+")")=="true"){
                if(form.Visible)throw new Exception("This form must stay hidden");
                Console.WriteLine("PASS "+name);return;
            }
            await Task.Delay(60);
        }
        throw new Exception("No response for "+name);
    }
    Task<string> Click(string selector){return Eval("document.querySelector('"+selector+"').click()");}
    async void Test(object sender,EventArgs args){
        Application.Idle-=Test;
        using(var wake=new EventWaitHandle(false,EventResetMode.AutoReset)){
            try{
                string folder=AppDomain.CurrentDomain.BaseDirectory;
                var exe=Assembly.LoadFrom(Path.Combine(folder,"payload","CStudyWorkbench.exe"));
                var type=exe.GetType("StudyWindow",true);
                var method=type.GetMethod("SearchAddress",BindingFlags.Static|BindingFlags.NonPublic);
                if(method==null)throw new Exception("Search handler missing");
                string phrase="a+b & C / 文字?#";
                var destination=(Uri)method.Invoke(null,new object[]{phrase});
                if(destination.Scheme!="https"||destination.Host!="www.bing.com"||destination.AbsolutePath!="/search"||
                   destination.Query!="?q="+Uri.EscapeDataString(phrase)||destination.Fragment!="")
                    throw new Exception("Web search should encode the user's words as one term");
        var projectMethod=type.GetMethod("ProjectAddress",BindingFlags.Static|BindingFlags.NonPublic);
        var archiveMethod=type.GetMethod("ArchiveKey",BindingFlags.Static|BindingFlags.NonPublic);
        Func<string,Uri> projectUrl=key=>(Uri)projectMethod.Invoke(null,new object[]{key});
        Func<string,string,string> archiveKey=(prefix,value)=>(string)archiveMethod.Invoke(null,new object[]{prefix,value});
            if(projectUrl("issue").AbsoluteUri!="https://github.com/ZhaoBan1124/c-study-workbench/issues/new"
               ||projectUrl("other")!=null||projectUrl("project").Host!="github.com")
                throw new Exception("Project destinations should be fixed");
            string archiveSite="http://127.0.0.1:13000/local/";
            var archiveId=Guid.NewGuid().ToString("D");
            if(archiveKey(archiveSite,archiveSite+"archive/"+archiveId)!=archiveId||archiveKey(archiveSite,"https://example.org/"+archiveId)!=null||
               archiveKey(archiveSite,archiveSite+"archive/"+archiveId+"/x")!=null)throw new Exception("Archive target must be local and exact");
                foreach(var empty in new[]{"", "   ", "a\nb",new string('x',513)}){
                    if(method.Invoke(null,new object[]{empty})!=null)throw new Exception("Only one short search term is supported");
                }
                Console.WriteLine("PASS default-browser HTTPS search address, delimiters and character limits");
                form=(Form)Activator.CreateInstance(type,new object[]{url,"suite",wake,true});
                form.ShowInTaskbar=false;form.Opacity=0;
                web=form.Controls.OfType<WebView2>().Single();
                if(form.Handle==IntPtr.Zero||web.Handle==IntPtr.Zero)throw new Exception("Window handles");
                typeof(Form).GetMethod("OnShown",BindingFlags.NonPublic|BindingFlags.Instance).Invoke(form,new object[]{EventArgs.Empty});
                await Wait("document.querySelector('.suiteHome')","automatic local sign-in");
                if(web.CoreWebView2.Settings.AreDefaultContextMenusEnabled||web.CoreWebView2.Settings.AreDevToolsEnabled)
                    throw new Exception("Check the app menu settings.");
                var disk=web.CoreWebView2.Environment.UserDataFolder.TrimEnd('\\');
                if(!String.Equals(disk,Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER"),StringComparison.OrdinalIgnoreCase))throw new Exception("Profile mismatch");
                await Click("[data-act=settings]");
                await Wait("document.querySelector('#scrollHz')&&document.querySelector('#screenNow')?.textContent","native display controls");
                await Change("scrollHz","30");await Click("#applyMotion");
                await Wait("document.querySelector('#activeHz')?.innerText==='30 Hz'","30 Hz applied");
                await Change("displayMode","1280x720");
                await Wait("document.querySelector('#screenNow')?.textContent.includes('1280')","1280 x 720 applied");
                await Change("displayMode","custom");
                await Eval("document.querySelector('#windowW').value='1620';document.querySelector('#windowH').value='1150'");
                await Click("[data-act=applyDisplay]");
                await Wait("document.querySelector('#screenNow')?.textContent.includes('1620')","custom dimensions applied");
                await Change("displayZoom","90");
                await Wait("document.querySelector('#screenScale')?.textContent.includes('90%')","native zoom to 90 percent");
                if(Math.Abs(web.ZoomFactor-.90)>.001)throw new Exception("Incorrect WebView2 zoom");
                await Change("language","zh-CN");
                await Wait("document.documentElement.lang==='zh-CN'&&document.querySelector('.suiteHome')","Chinese interface");
                await Click("[data-act=settings]");
                await Wait("document.querySelector('#activeHz')?.innerText==='30 Hz'&&document.querySelector('#screenScale')?.textContent.includes('90%')","restore preferences");
                await Click(".modalHead [data-act=close]");
                await Click("[data-act=scratchpad]");
                await Wait("document.querySelector('#stdin')?.value==='109'&&document.querySelector('.cm-content')?.innerText.includes('main')","open scratchpad with saved draft");
                await EditorShortcuts();
                await Eval("(()=>{const e=document.querySelector('#stdin');e.focus();e.value='241';e.dispatchEvent(new InputEvent('input',{bubbles:true}));e.dispatchEvent(new KeyboardEvent('keydown',{key:'z',ctrlKey:true,bubbles:true,cancelable:true}));})()");
                await Wait("document.querySelector('#stdin').value==='109'","undo standard input");
                await Click("[data-edit-for=stdin] [data-edit=redo]");
                await Wait("document.querySelector('#stdin').value==='241'","redo standard input");
                await Click("[data-act=runCustom]");
                await Wait("document.querySelector('#consoleBody')?.innerText.includes('ribbon.241')","execute C17 from WebView2");
                await Click("#fullTool");
                await Wait("document.querySelector('#fullTool')?.getAttribute('aria-pressed')==='true'","full screen");
                await Click("#fullTool");
                await Wait("document.querySelector('#fullTool')?.getAttribute('aria-pressed')==='false'","leave full screen");
                await Click("[data-act=consoleTab][data-tab=custom]");
                await Wait("document.querySelector('#stdin')?.value==='241'","editor input before closing");
                bool ack=false;
                int prompts=0,cancels=0;
                web.CoreWebView2.WebMessageReceived+=(s,e)=>{
                    var message=e.TryGetWebMessageAsString();
                    if(message.StartsWith("saved|",StringComparison.Ordinal))ack=true;
                    if(message.StartsWith("exitPrompt|",StringComparison.Ordinal))prompts++;
                    if(message.StartsWith("keepOpen|",StringComparison.Ordinal))cancels++;
                };
                form.Close();
                await Wait("document.querySelector('#appExit[open]')","window close confirmation");
                form.Close();
                await Task.Delay(8300);
                if(ack||prompts!=1||form.IsDisposed)throw new Exception("Exit confirmation timed out or repeated");
                await Click("#skipExitPrompt");await Click("[data-quit=cancel]");
                await Wait("!document.querySelector('#appExit')&&document.querySelector('#stdin').value==='241'","cancel preserves the editor");
                var closeShortcut=new KeyEventArgs(Keys.Alt|Keys.F4);
                typeof(Control).GetMethod("OnKeyDown",BindingFlags.Instance|BindingFlags.NonPublic).Invoke(web,new object[]{closeShortcut});
                await Wait("document.querySelector('#appExit[open]')&&!document.querySelector('#skipExitPrompt').checked","Alt+F4 reopens the prompt");
                if(!closeShortcut.Handled||cancels!=1)throw new Exception("Close shortcut or cancellation missing");
                await Click("[data-quit=dismiss]");
                await Wait("!document.querySelector('#appExit')","dismiss keeps window open");
                form.Close();
                await Wait("document.querySelector('#appExit[open]')","close after dismissal");
                await Click("#skipExitPrompt");await Click("[data-quit=confirm]");
                for(int i=0;i<120&&!form.IsDisposed;i++)await Task.Delay(40);
                if(!ack||!form.IsDisposed)throw new Exception("Shutdown receipt");
                Console.WriteLine("PASS saved before close");
                result=0;
            }catch(Exception e){Console.Error.WriteLine(e.GetType().Name+" "+e.Message);}
            finally{
                if(form!=null&&!form.IsDisposed)form.Dispose();
                loop.ExitThread();
            }
        }
    }
    [STAThread]
    static int Main(string[] args){
        if(args.Length!=1||!args[0].StartsWith("http://127.0.0.1:")||String.IsNullOrEmpty(Environment.GetEnvironmentVariable("WEBVIEW2_USER_DATA_FOLDER")))return 2;
        var checker=new WindowCheck();checker.url=args[0];
        Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
        CoreWebView2Environment.SetLoaderDllFolderPath(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"payload"));
        Application.Idle+=checker.Test;
        Application.Run(checker.loop);return checker.result;
    }
}
