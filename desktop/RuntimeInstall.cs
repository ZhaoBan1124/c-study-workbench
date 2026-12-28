using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using Microsoft.Win32;

// Compiled against the Windows 10 inbox CLR. It must run before .NET 4.8 is installed.
internal static class RuntimeInstall {
    const string Framework="NDP48-x86-x64-AllOS-ENU.exe";
    const string Web="MicrosoftEdgeWebView2RuntimeInstallerX64.exe";
    const string FrameworkHash="0A3A390C47E639D0F7FC65B21195FEE6B7F65B066F80F70C60FAB191D14B7E40";
    const string WebHash="3676000D661EF2532B384D985C4E508862F3F7C0426A9E7C66895C28D9F0C8AC";
    [DllImport("WebView2Loader.dll",CharSet=CharSet.Unicode,ExactSpelling=true)]
    static extern int GetAvailableCoreWebView2BrowserVersionString(string folder,out IntPtr version);
    static bool HasBrowser(){
        IntPtr p=IntPtr.Zero;
        try{
            if(GetAvailableCoreWebView2BrowserVersionString(null,out p)!=0||p==IntPtr.Zero)return false;
            int major;
            return int.TryParse(Marshal.PtrToStringUni(p).Split('.')[0],out major)&&major>=110;
        }finally{if(p!=IntPtr.Zero)Marshal.FreeCoTaskMem(p);}
    }
    static bool HasFramework(){
        using(var local=RegistryKey.OpenBaseKey(RegistryHive.LocalMachine,RegistryView.Registry64))
        using(var key=local.OpenSubKey(@"SOFTWARE\Microsoft\NET Framework Setup\NDP\v4\Full"))
          return key!=null&&Convert.ToInt32(key.GetValue("Release",0))>=528040;
    }
    static string Hash(string name){
        using(var data=File.OpenRead(name))using(var h=SHA256.Create())
          return BitConverter.ToString(h.ComputeHash(data)).Replace("-","");
    }
    static int Main(string[] args){
        try {
            if(args.Length!=1)return 51;
            string action=args[0];
            if(action=="detect")return (HasFramework()?0:1)+(HasBrowser()?0:2);
            if(action!="framework"&&action!="webview"&&action!="verify-framework"&&action!="verify-webview")return 51;
            bool net=action.EndsWith("framework",StringComparison.Ordinal);
            string file=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,net?Framework:Web);
            if(Hash(file)!=(net?FrameworkHash:WebHash))return 52;
            if(action.StartsWith("verify-",StringComparison.Ordinal))return 0;
            if(net?HasFramework():HasBrowser())return 0;
            var command=new ProcessStartInfo(file,net?"/passive /norestart /ChainingPackage CStudyWorkbench":"/silent /install");
            command.WorkingDirectory=AppDomain.CurrentDomain.BaseDirectory;
            command.UseShellExecute=net;
            if(net)command.Verb="runas";
            else command.CreateNoWindow=true;
            int result;
            using(var p=Process.Start(command)){p.WaitForExit();result=p.ExitCode;}
            if(result==3010||result==1641)return 3010;
            for(int i=0;i<8;i++){
                if(net?HasFramework():HasBrowser())return 0;
                System.Threading.Thread.Sleep(350);
            }
            if(result==1223||result==1602)return 53;
            Console.WriteLine("Runtime exit "+result);return 54;
        }catch(System.ComponentModel.Win32Exception error){return error.NativeErrorCode==1223?53:55;}
         catch(Exception e){Console.WriteLine(e.GetType().Name);return 55;}
    }
}