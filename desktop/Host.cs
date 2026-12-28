using System;
using System.Diagnostics;
using System.IO;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

static class Workbench {
    [STAThread]
    public static int Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        bool selfTest=args.Length==1 && args[0]=="--self-test";
        bool created;
        var name=selfTest?null:@"Local\CStudyWorkbenchDemo.Window";
        using(var wake=new EventWaitHandle(false,EventResetMode.AutoReset,name,out created)){
            if(!created){wake.Set();return 0;}
            try{
                string folder=AppDomain.CurrentDomain.BaseDirectory;
                CoreWebView2Environment.SetLoaderDllFolderPath(folder);
                var config=new ProcessStartInfo(Path.Combine(folder,"node.exe"),@"--no-warnings engine\server.mjs --desktop");
                config.UseShellExecute=false;
                config.WorkingDirectory=folder;
                config.CreateNoWindow=true;
                config.RedirectStandardInput=true;
                config.RedirectStandardOutput=true;
                config.RedirectStandardError=true;
                config.EnvironmentVariables.Remove("NODE_OPTIONS");
                config.EnvironmentVariables.Remove("NODE_PATH");
                if(selfTest){
                    string temp=Environment.GetEnvironmentVariable("CW_TEST_ROOT");
                    if(string.IsNullOrEmpty(temp)||!Directory.Exists(temp)||
                       !Path.GetFullPath(temp).StartsWith(Path.GetFullPath(Path.GetTempPath()),StringComparison.OrdinalIgnoreCase)||
                       !Regex.IsMatch(Path.GetFileName(temp),"^cw-check-[0-9a-f]{32}$"))return 64;
                    config.EnvironmentVariables["LOCALAPPDATA"]=temp;
                }
                using(var server=Process.Start(config)){
                    try{
                        server.BeginErrorReadLine();
                        Task<string> ready=server.StandardOutput.ReadLineAsync();
                        if(!ready.Wait(18000)||ready.Result==null||!Regex.IsMatch(ready.Result,@"^READY http://127\.0\.0\.1:[0-9]{1,5}/[a-f0-9-]{36}/$"))
                            throw new IOException("Startup failed");
                        string url=ready.Result.Substring(6);
                        if(selfTest){
                            using(var client=new System.Net.WebClient()){
                                client.Proxy=null;
                                if(!client.DownloadString(url).Contains("C Study Workbench"))return 65;
                            }
                            return 0;
                        }
                        using(var form=new StudyWindow(url,"suite",wake,true)){
                            server.EnableRaisingEvents=true;
                            server.Exited+=delegate{
                                if(!form.IsDisposed && form.IsHandleCreated){
                                    try{form.BeginInvoke(new Action(delegate{
                                        if(!form.IsDisposed)MessageBox.Show(form,form.English?"The local service stopped. Copy any unsaved work before restarting.":"本机服务已停止。请先另存未保存的内容，再重新打开应用。","C Study Workbench",MessageBoxButtons.OK,MessageBoxIcon.Warning);
                                    }));}catch(InvalidOperationException){}
                                }
                            };
                            Application.Run(form);
                        }
                    }finally{
                        try{server.StandardInput.Close();}catch(IOException){}
                        server.WaitForExit(4000);
                    }
                }
                return Environment.ExitCode;
            }catch(Exception){
                bool zh=System.Globalization.CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="zh";
                if(!selfTest)MessageBox.Show(zh?"无法启动本机服务。请使用离线安装包修复应用。":"The local study service could not start. Run the offline installer to repair the application.","C Study Workbench",MessageBoxButtons.OK,MessageBoxIcon.Error);
                return 1;
            }
        }
    }
}
