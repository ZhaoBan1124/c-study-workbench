using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("C Study Workbench")]
[assembly: AssemblyInformationalVersion("3.0.0-rc.4")]
[assembly: AssemblyProduct("C Study Workbench")]
[assembly: AssemblyCopyright("© 2026 ZhaoBan · C Study Workbench")]
[assembly: AssemblyDescription("C Study Workbench · Apache-2.0 · original software")]
[assembly: AssemblyFileVersion("3.0.0.4")]
[assembly: AssemblyVersion("3.0.0.4")]
[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
sealed class StudyWindow : Form
{
    // This command accepts search text only. The browser receives a fixed
    // provider and an encoded query, never a destination supplied by the page.
    internal static Uri SearchAddress(string term) {
        if(String.IsNullOrWhiteSpace(term) || term.Length>512 || Regex.IsMatch(term,@"[\x00-\x1f\x7f]"))return null;
        return new Uri("https://www.bing.com/search?q="+Uri.EscapeDataString(term.Trim()),UriKind.Absolute);
    }
    internal static string ArchiveKey(string address,string uri){
        string prefix=address+"archive/";
        if(uri==null||!uri.StartsWith(prefix,StringComparison.Ordinal))return null;
        string key=uri.Substring(prefix.Length);
        Guid id;
        return Guid.TryParseExact(key,"D",out id)&&key==id.ToString("D")?key:null;
    }
    void ReportArchive(string key,string status){
        if(!IsDisposed && view.CoreWebView2!=null)view.CoreWebView2.PostWebMessageAsString("backupResult|"+key+"|"+status);
    }
    void ChooseBackup(object sender,CoreWebView2DownloadStartingEventArgs e){
        var job=e.DownloadOperation;
        string key=ArchiveKey(origin,job.Uri);
        if(key==null){e.Cancel=true;return;}
        var wait=e.GetDeferral();
        e.Handled=true;
        // Leave the WebView callback before showing the native file picker.
        BeginInvoke(new Action(delegate{
            try{
                using(var pick=new SaveFileDialog()){
                    pick.Title=english?"Export encrypted backup":"导出加密备份";
                    pick.Filter=english?"C Study backup (*.cstudy)|*.cstudy":"C 语言学习备份 (*.cstudy)|*.cstudy";
                    pick.DefaultExt="cstudy";pick.AddExtension=true;pick.OverwritePrompt=true;pick.RestoreDirectory=true;
                    pick.FileName="C-Study-"+DateTime.Now.ToString("yyyy-MM-dd-HHmmss")+".cstudy";
                    if(pick.ShowDialog(this)!=DialogResult.OK){e.Cancel=true;ReportArchive(key,"cancelled");return;}
                    if(!String.Equals(Path.GetExtension(pick.FileName),".cstudy",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
                    e.ResultFilePath=pick.FileName;
                }
                EventHandler<object> done=null;
                done=delegate{
                    if(job.State==CoreWebView2DownloadState.InProgress)return;
                    job.StateChanged-=done;
                    ReportArchive(key,job.State==CoreWebView2DownloadState.Completed?"saved":"failed");
                };
                job.StateChanged+=done;
            }catch(Exception){e.Cancel=true;ReportArchive(key,"failed");}
            finally{wait.Complete();}
        }));
    }
    internal static Uri ProjectAddress(string key){
        const string site="https://github.com/ZhaoBan1124/c-study-workbench";
        switch(key){
            case "project":return new Uri(site);
            case "releases":return new Uri(site+"/releases");
            case "issue":return new Uri(site+"/issues/new");
            case "issues":return new Uri(site+"/issues");
            default:return null;
        }
    }
    void OpenExternal(string value,bool project){
        try {
            Uri url=project?ProjectAddress(value):SearchAddress(value);
            if(url==null||url.Scheme!=Uri.UriSchemeHttps||
                (project ? url.Host!="github.com" : (url.Host!="www.bing.com"||url.AbsolutePath!="/search")))
                throw new ArgumentException();
            var link=new System.Diagnostics.ProcessStartInfo(url.AbsoluteUri);
            link.UseShellExecute=true;
            using(var browser=System.Diagnostics.Process.Start(link)){}
        } catch {
            if(!IsDisposed && view.CoreWebView2!=null)view.CoreWebView2.PostWebMessageAsString(project?"projectLinkFailed":"webSearchFailed");
        }
    }
    readonly WebView2 view = new WebView2();
    readonly Label splash = new Label();
    readonly System.Windows.Forms.Timer check = new System.Windows.Forms.Timer();
    readonly string origin;
    readonly string mode;
    // Closing the window is separate from signing out or switching profiles.
    enum ClosePhase { Idle, Checking, Asking, Saving }
    ClosePhase closePhase;
    bool saving { get { return closePhase==ClosePhase.Saving; } }
    bool saved, english;
    internal bool English { get { return english; } }
    int flushId;
    public StudyWindow(string address, string kind, EventWaitHandle wake, bool en=false) {
        english=en&&kind=="suite";
        origin = address;
        mode = kind;
        Text = "C Study Workbench · v3.0.0-rc.4";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(243,246,251);
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.None;
        Size work = Screen.PrimaryScreen.WorkingArea.Size;
        Size = new Size(Math.Min(1500,work.Width),Math.Min(958,work.Height));
        splash.Dock = DockStyle.Fill;
        splash.TextAlign = ContentAlignment.MiddleCenter;
        splash.ForeColor = Color.FromArgb(38,94,232);
        splash.Font = new Font("Microsoft YaHei UI",13);
        splash.Text = english ? "Opening C Study Workbench…" : "正在打开" + Text + "…";
        view.Dock = DockStyle.Fill;
        view.KeyDown += PageShortcut;
        view.DefaultBackgroundColor = BackColor;
        Controls.Add(view);
        Controls.Add(splash);
        splash.BringToFront();
        check.Interval = 450;
        check.Tick += delegate {
            if(wake.WaitOne(0)) {
                if(WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
                Activate();
            }
        };
        check.Start();
        Shown += OpenStudy;
        ResizeEnd += delegate { ReportSize(); ReportMonitor(false); };
        Activated += delegate { PaintCaption(); ReportMonitor(true); };
        Deactivate += delegate { PaintCaption(false); };
        LocationChanged += delegate { if(!changingSize)ReportMonitor(false); };
        SizeChanged += delegate { if (!changingSize && !saving) ReportSize(); };
        DpiChanged += delegate { QueueClamp(); };
        FormClosing += SaveBeforeExit;
    }
    bool changingSize,full,restoreMax,refreshQueued;
    string lastMonitor=null;
    string lastRefresh=null;
    void ReportMonitor(bool force) {
        if(!IsHandleCreated||IsDisposed||Disposing||saving||view.CoreWebView2==null||WindowState==FormWindowState.Minimized)return;
        var key=Screen.FromControl(this).DeviceName;
        if(!force&&key==lastMonitor&&lastRefresh!=null)return;
        lastMonitor=key;
        try{lastRefresh=MonitorTiming.Read(key).Message;}
        catch(Exception){lastRefresh="refresh|0|0|";}
        view.CoreWebView2.PostWebMessageAsString(lastRefresh);
    }
    // Keep the native caption and resize/snap controls. Older Windows versions can ignore the color attributes.
    [System.Runtime.InteropServices.DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd,int attribute,ref int value,int size);
    int titleColor=ColorTranslator.ToWin32(Color.FromArgb(230,236,253));
    int titleInk=ColorTranslator.ToWin32(Color.FromArgb(26,36,54));
    int titleDark=0;
    int edgeColor=ColorTranslator.ToWin32(Color.FromArgb(51,98,229));
    void PaintCaption(bool active=true){
        if(IsDisposed||Disposing||!IsHandleCreated||SystemInformation.HighContrast)return;
        try{
            int corner=2,edge=active?edgeColor:-1;
            DwmSetWindowAttribute(Handle,20,ref titleDark,4);
            DwmSetWindowAttribute(Handle,33,ref corner,4);
            DwmSetWindowAttribute(Handle,34,ref edge,4);
            DwmSetWindowAttribute(Handle,35,ref titleColor,4);
            DwmSetWindowAttribute(Handle,36,ref titleInk,4);
        }catch(DllNotFoundException){}catch(EntryPointNotFoundException){}
    }
    protected override void OnHandleCreated(EventArgs e){
        base.OnHandleCreated(e);
        PaintCaption();
    }
    void PageShortcut(object sender,KeyEventArgs e){
        // Route the WebView accelerator through the same FormClosing path as ×.
        if(e.KeyData==(Keys.Alt|Keys.F4)){
            e.Handled=true;
            e.SuppressKeyPress=true;
            if(closePhase==ClosePhase.Idle && !IsDisposed && !Disposing)BeginInvoke(new Action(Close));
            return;
        }
        if(!e.Control||e.Alt||view.CoreWebView2==null||saving||IsDisposed||Disposing)return;
        bool inc=e.KeyCode==Keys.Oemplus||e.KeyCode==Keys.Add;
        if(!inc&&e.KeyCode!=Keys.OemMinus&&e.KeyCode!=Keys.Subtract)return;
        e.Handled=true;
        e.SuppressKeyPress=true;
        BeginInvoke(new Action(delegate{
            if(!IsDisposed&&!Disposing&&view.CoreWebView2!=null&&!saving)
                view.CoreWebView2.PostWebMessageAsString(inc?"zoomStep|1":"zoomStep|-1");
        }));
    }
    int wantedZoom=100;
    Rectangle savedWindow;
    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern uint GetDpiForWindow(IntPtr hWnd);
    int WindowDpi(){
        if(IsHandleCreated){
            try{uint d=GetDpiForWindow(Handle);if(d>=96)return (int)d;}catch(EntryPointNotFoundException){}
        }
        return Math.Max(96,DeviceDpi);
    }
    double ScaleRatio(){return WindowDpi()/96.0;}
    void ReportSize(string request="0"){
        if(IsDisposed || Disposing || !IsHandleCreated || WindowState==FormWindowState.Minimized || view.CoreWebView2==null)return;
        var screen=Screen.FromControl(this);
        ReportMonitor(false);
        var rect=screen.WorkingArea;
        double d=ScaleRatio();
        double z=WindowFit.Zoom(wantedZoom,ClientSize,d);
        if(Math.Abs(view.ZoomFactor-z)>.001)view.ZoomFactor=z;
        var shown=full?screen.Bounds:(WindowState==FormWindowState.Maximized?rect:Bounds);
        // Every user request has an explicit receipt, separate from passive resize events.
        view.CoreWebView2.PostWebMessageAsString(String.Format(System.Globalization.CultureInfo.InvariantCulture,
           "screen|{0}|{1}|{2}|{3}|{4}|{5}|{6}|{7}|{8}|{9}|{10}|{11}|{12}",
           shown.Width,shown.Height,rect.Width,rect.Height,Math.Round(z*100),screen.Bounds.Width,screen.Bounds.Height,
           WindowDpi(),full?1:0,WindowState==FormWindowState.Maximized?1:0,request,ClientSize.Width,ClientSize.Height));
    }
    void QueueClamp(){
        if(refreshQueued||!IsHandleCreated||IsDisposed||Disposing||saving||changingSize)return;
        refreshQueued=true;
        BeginInvoke(new Action(delegate {refreshQueued=false;ClampToScreen();}));
    }
    protected override void WndProc(ref Message m){
        base.WndProc(ref m);
        if(m.Msg==0x007e || m.Msg==0x001a || m.Msg==0x02e0){lastMonitor=null;QueueClamp();}
    }
    void ClampToScreen(){
        if(IsDisposed || Disposing || !IsHandleCreated || changingSize || WindowState==FormWindowState.Minimized)return;
        changingSize=true;
        try{
            var s=Screen.FromControl(this);
            MinimumSize=WindowFit.Minimum(s.WorkingArea);
            if(full){WindowState=FormWindowState.Normal;Bounds=s.Bounds;}
            else if(WindowState==FormWindowState.Normal)Bounds=WindowFit.Constrain(Bounds,s.WorkingArea);
        }finally{changingSize=false;}
        ReportSize();
    }
    void LeaveFull(bool restore){
        if(!full)return;
        full=false;
        var s=Screen.FromControl(this);
        FormBorderStyle=FormBorderStyle.Sizable;
        WindowState=FormWindowState.Normal;
        MinimumSize=WindowFit.Minimum(s.WorkingArea);
        if(restore){
            var work=Screen.FromRectangle(savedWindow).WorkingArea;
            Bounds=WindowFit.Constrain(savedWindow,work);
            if(restoreMax)WindowState=FormWindowState.Maximized;
        }
    }
    void ApplyFull(bool on,string request){
        if(changingSize||saving||IsDisposed)return;
        changingSize=true;
        try{
            if(on&&!full){
                var s=Screen.FromControl(this);
                restoreMax=WindowState==FormWindowState.Maximized;
                savedWindow=restoreMax?RestoreBounds:Bounds;
                full=true;
                WindowState=FormWindowState.Normal;
                FormBorderStyle=FormBorderStyle.None;
                Bounds=s.Bounds;
            }else if(!on)LeaveFull(true);
        }finally{changingSize=false;}
        Ack(request);
    }
    void Ack(string request){
        if(IsHandleCreated && !Disposing && !IsDisposed)
          BeginInvoke(new Action(delegate{ReportSize(request);}));
    }
    void SetDisplay(string how,int width,int height,int zoom,string request="0"){
        if(IsDisposed || changingSize || saving || width<800 || width>7680 || height<540 || height>4320 || zoom<65 || zoom>175)return;
        changingSize=true;
        try {
            wantedZoom=zoom;
            if(how!="zoom"){
                LeaveFull(false);
                var work=Screen.FromControl(this).WorkingArea;
                double d=ScaleRatio();
                bool maximize=WindowFit.Maximize(how,work,d);
                MinimumSize=WindowFit.Minimum(work);
                if(how=="auto"){width=WindowFit.ScaleToPixel(1500,d);height=WindowFit.ScaleToPixel(958,d);}
                if(maximize)WindowState=FormWindowState.Maximized;
                else {
                    WindowState=FormWindowState.Normal;
                    Bounds=WindowFit.Center(work,width,height);
                }
            }
        }finally{changingSize=false;}
        Ack(request);
    }
    static string BrowserProfile(string mode) {
        string id;
        using(var sha=System.Security.Cryptography.SHA256.Create()){
            var root=Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd('\\').ToUpperInvariant();
            var bytes=sha.ComputeHash(System.Text.Encoding.UTF8.GetBytes(root));
            id=BitConverter.ToString(bytes,0,12).Replace("-","");
        }
        return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"CStudyWorkbenchPreview","WebView2",mode+"-"+id);
    }
    async void OpenStudy(object sender, EventArgs e) {
        try {
            SetDisplay("auto",1280,800,100);
            string profile = BrowserProfile(mode);
            var env = await CoreWebView2Environment.CreateAsync(null,profile,null);
            if(IsDisposed)return;
            await view.EnsureCoreWebView2Async(env);
            var core = view.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsZoomControlEnabled=false;
            core.Settings.IsPinchZoomEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += (s,a) => {
                if(!a.Request.Uri.StartsWith(origin,StringComparison.Ordinal))
                    a.Response=env.CreateWebResourceResponse(null,403,"Local content only","");
            };
            core.PermissionRequested += (s,a) => { a.State=CoreWebView2PermissionState.Deny; };
            core.DownloadStarting += ChooseBackup;
            core.Settings.IsGeneralAutofillEnabled=false;
            core.NavigationStarting += (s,a) => {
                if(!a.Uri.StartsWith(origin,StringComparison.Ordinal)) { a.Cancel = true; return; }
                // A reload (for example, a language change) removes the old prompt.
                if(closePhase==ClosePhase.Checking || closePhase==ClosePhase.Asking) CancelExit();
            };
            core.NewWindowRequested += (s,a) => { a.Handled = true; };
            core.WebMessageReceived += (s,a) => {
                if(!a.Source.StartsWith(origin,StringComparison.Ordinal))return;
                string msg;
                try{ msg=a.TryGetWebMessageAsString(); }catch{return;}
                if(mode=="suite"&&(msg=="language|en"||msg=="language|zh-CN")){
                    english=msg=="language|en";
                    Text=(english?"C Study Workbench":"C 语言复习")+" · v3.0.0-rc.4";
                    return;
                }
                if(msg=="studyTools"){core.PostWebMessageAsString("studyToolsReady");return;}
                if(msg!=null&&msg.StartsWith("projectLink|",StringComparison.Ordinal)){
                    OpenExternal(msg.Substring("projectLink|".Length),true);return;
                }
                if(msg!=null && msg.StartsWith("webSearch|",StringComparison.Ordinal)){
                    OpenExternal(msg.Substring("webSearch|".Length),false);return;
                }
                if(msg=="fieldKeys|1"||msg=="fieldKeys|0"){
                    // Browser shortcuts can reload the page or open a second find UI.
                    // Limit the native override to this WebView and the active editor.
                    core.Settings.AreBrowserAcceleratorKeysEnabled=msg=="fieldKeys|0";
                    return;
                }
                if(msg=="screen"){ReportSize();return;}
                if(msg=="refresh"){ReportMonitor(true);return;}
                var parts=msg.Split('|');
                if(parts.Length==5 && parts[0]=="caption" && Regex.IsMatch(parts[4],"^#[0-9a-fA-F]{6}$") && Regex.IsMatch(parts[1],"^#[0-9a-fA-F]{6}$")
                    && Regex.IsMatch(parts[2],"^#[0-9a-fA-F]{6}$")&&(parts[3]=="1"||parts[3]=="0")){
                    titleColor=ColorTranslator.ToWin32(ColorTranslator.FromHtml(parts[1]));
                    titleInk=ColorTranslator.ToWin32(ColorTranslator.FromHtml(parts[2]));
                    edgeColor=ColorTranslator.ToWin32(ColorTranslator.FromHtml(parts[4]));
                    titleDark=parts[3]=="1"?1:0;
                    PaintCaption();
                    return;
                }
                int width,height,zoom,req;
                if(parts.Length==6 && parts[0]=="display" && (parts[1]=="auto" || parts[1]=="max" || parts[1]=="size" || parts[1]=="zoom") &&
                   int.TryParse(parts[2],out width) && int.TryParse(parts[3],out height) && int.TryParse(parts[4],out zoom) && int.TryParse(parts[5],out req)){
                    SetDisplay(parts[1],width,height,zoom,parts[5]);return;
                }
                if(parts.Length==3 && parts[0]=="fullscreen" && int.TryParse(parts[2],out req)){
                    if(parts[1]=="1"||parts[1]=="0")ApplyFull(parts[1]=="1",parts[2]);
                    return;
                }
                if(closePhase==ClosePhase.Checking || closePhase==ClosePhase.Asking) {
                    if(msg=="exitPrompt|"+flushId){
                        closePhase=ClosePhase.Asking;
                        if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;
                        return;
                    }
                    if(msg=="keepOpen|"+flushId){ CancelExit(); return; }
                    if(msg=="exitReady|"+flushId){ FlushBeforeClose(flushId); return; }
                }
                if (saving && msg == "saved|"+flushId) {
                    saved = true;
                    BeginInvoke(new Action(Close));
                } else if (saving && msg == "saveError|"+flushId) {
                    int token=flushId;
                    BeginInvoke(new Action(delegate { ConfirmUnsaved(token); }));
                }
            };
            core.NavigationCompleted += (s,a) => {
                if(!a.IsSuccess) {
                    splash.Text = english?"Unable to load C Study Workbench. Close this window and restart the app.":"本地页面未载入，请关闭窗口后重新启动。";
                    splash.Visible = true;
                    return;
                }
                splash.Visible = false;
                ReportSize();ReportMonitor(true);
                view.Focus();
            };
            core.Navigate(origin);
        } catch(Exception ex) {
            if(!IsDisposed) {
                saved = true;
                string error=ex.HResult==unchecked((int)0x8007139F)?"当前界面缓存正被其他运行环境使用，请关闭此目录的旧版复习窗口后重试。":"无法载入复习界面，请确认已安装 WebView2 运行时，并检查本机用户目录的写入权限。";
                if(english)error=ex.HResult==unchecked((int)0x8007139F)?"The WebView2 profile is in use. Close any older Workbench window in this folder and try again.":"Cannot open C Study Workbench. Check that the WebView2 Runtime is installed and that your Windows profile is writable.";
                MessageBox.Show(this,error,Text,MessageBoxButtons.OK,MessageBoxIcon.Warning);
                Environment.ExitCode = 2;
                Close();
            }
        }
    }
    void CancelExit(){
        closePhase=ClosePhase.Idle;
        ++flushId;
        if(!IsDisposed && !Disposing)view.Focus();
    }
    async void FlushBeforeClose(int token){
        closePhase=ClosePhase.Saving;
        try{view.CoreWebView2.PostWebMessageAsString("flush|"+token);}
        catch{BeginInvoke(new Action(delegate{ConfirmUnsaved(token);}));return;}
        await Task.Delay(8000);
        ConfirmUnsaved(token);
    }
    void ConfirmUnsaved(int token) {
        if (IsDisposed || saved || !saving || token != flushId) return;
        ++flushId;
        try { view.CoreWebView2.PostWebMessageAsString("cancelFlush|"+token); }catch{}
        var answer=MessageBox.Show(this,
            english?"Saving has not finished. Closing now could lose recent changes.\n\nClose anyway? Choose No to return and retry.":"本次更改还没有确认保存。现在退出可能丢失最近的修改。\n\n仍要退出吗？选择“否”可回到程序继续编辑并重试保存。",
            english?"Unsaved changes":"保存尚未完成", MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2);
        closePhase=ClosePhase.Idle;
        if(answer==DialogResult.Yes){ saved=true; Close(); }
        else if(!IsDisposed)view.Focus();
    }
    async void SaveBeforeExit(object sender, FormClosingEventArgs e) {
        if(!saved && view.CoreWebView2 != null && !splash.Visible && e.CloseReason == CloseReason.UserClosing) {
            e.Cancel = true;
            if(closePhase!=ClosePhase.Idle)return;
            int token=++flushId;
            closePhase=ClosePhase.Checking;
            try {
                view.CoreWebView2.PostWebMessageAsString("requestExit|"+token);
                await Task.Delay(8000);
            } catch(InvalidOperationException){} catch(System.Runtime.InteropServices.COMException){}
            // Only an unresponsive renderer times out. The prompt itself has no deadline.
            if(!IsDisposed && !Disposing && !saved && token==flushId && closePhase==ClosePhase.Checking) {
                closePhase=ClosePhase.Saving;
                ConfirmUnsaved(token);
            }
            return;
        }
        check.Stop();
    }
}
