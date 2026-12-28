using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Security.Cryptography;
using System.Collections.Generic;
using System.Text;
using System.Runtime.InteropServices;

// Only the marked app subfolder is updated. User files live in a separate profile.
static class Install {
    const string Marker="Workbench.install", Product="CStudyWorkbench-Demo-x64-v1";
    const string App="app", Next=".workbench-next", Prior=".workbench-before";
    static readonly StringComparer CI=StringComparer.OrdinalIgnoreCase;
    static Dictionary<string,string> files=new Dictionary<string,string>(CI);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true,ExactSpelling=true)]
    static extern uint GetLongPathNameW(string shortPath,StringBuilder longPath,uint size);
    // NSIS can supply an 8.3 TEMP alias, even when .NET expands that alias for a
    // child path. Expand the existing prefix before checking any descendant.
    static string FolderPath(string input){
        string full=Path.GetFullPath(input);
        if(!full.Contains("~"))return full;
        string existing=full;
        var pending=new Stack<string>();
        while(!Directory.Exists(existing)){
            pending.Push(Path.GetFileName(existing));
            existing=Path.GetDirectoryName(existing);
            if(string.IsNullOrEmpty(existing))throw new IOException();
        }
        var buffer=new StringBuilder(32768);
        uint size=GetLongPathNameW(existing,buffer,(uint)buffer.Capacity);
        if(size==0||size>=buffer.Capacity)throw new IOException();
        string path=buffer.ToString();
        foreach(var part in pending)path=Path.Combine(path,part);
        return path;
    }
    static string Child(string root,string relative){
        if(string.IsNullOrWhiteSpace(relative)||Path.IsPathRooted(relative)||relative.Contains(":")||
           relative.Split('\\','/').Any(n=>n==""||n=="."||n==".."||n.TrimEnd(' ','.')!=n))throw new IOException();
        string p=Path.GetFullPath(Path.Combine(root,relative));
        if(!p.StartsWith(root.TrimEnd('\\')+"\\",StringComparison.OrdinalIgnoreCase))throw new IOException();
        CheckPath(p);
        return p;
    }
    static void CheckPath(string path){
        for(string p=path;p!=null;p=Path.GetDirectoryName(p)){
            if((File.Exists(p)||Directory.Exists(p))&&(File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0)throw new IOException();
        }
    }
    static string Digest(string file){
        using(var stream=File.OpenRead(file))using(var sha=SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
    }
    static void ReadList(){
        using(var s=Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.txt"))
        using(var reader=new StreamReader(s,Encoding.UTF8)){
            string line;
            while((line=reader.ReadLine())!=null){
                if(line.Length<67||line.Substring(64,2)!="  ")throw new IOException();
                files.Add(line.Substring(66).Replace('/','\\'),line.Substring(0,64));
            }
        }
        if(!files.ContainsKey("CStudyWorkbench.exe")||!files.ContainsKey("node.exe"))throw new IOException();
    }
    static void KnownTree(string here,string prefix){
        if(!Directory.Exists(here))return;
        foreach(string entry in Directory.EnumerateFileSystemEntries(here)){
            var name=Path.GetFileName(entry);
            var full=Child(here,name);
            if(Directory.Exists(full)){
                if(!files.Keys.Any(x=>x.StartsWith(prefix+name+"\\",StringComparison.OrdinalIgnoreCase)))throw new IOException();
                KnownTree(full,prefix+name+"\\");
            }else if(!files.ContainsKey(prefix+name))throw new IOException();
        }
    }
    static void ClearStage(string root,string stage){
        if(stage!=Next&&stage!=Prior)throw new IOException();
        if(File.ReadAllText(Child(root,Marker))!=Product)throw new IOException();
        var path=Child(root,stage);
        if(!Directory.Exists(path))return;
        KnownTree(path,"");
        foreach(var name in files.Keys){
            string file=Child(path,name);
            if(File.Exists(file))File.Delete(file);
        }
        foreach(var dir in Directory.GetDirectories(path,"*",SearchOption.AllDirectories).OrderByDescending(d=>d.Length)){
            CheckPath(dir);
            Directory.Delete(dir,false);
        }
        Directory.Delete(path,false);
    }
    static bool Verify(string folder){
        foreach(var entry in files){
            string file=Child(folder,entry.Key);
            if(!File.Exists(file)||Digest(file)!=entry.Value)return false;
        }
        return true;
    }
    static bool Locked(string path){
        foreach(string file in new[]{"CStudyWorkbench.exe","node.exe","WebView2Loader.dll"}){
            string full=Child(path,file);
            if(!File.Exists(full))continue;
            try{using(File.Open(full,FileMode.Open,FileAccess.ReadWrite,FileShare.None)){}}
            catch(IOException){return true;}
        }
        return false;
    }
    static int Apply(string location){
        ReadList();
        string root=FolderPath(location).TrimEnd('\\');
        if(root.Length<4||root.Length>170||!Path.IsPathRooted(root))return 22;
        CheckPath(root);
        var source=Child(FolderPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd('\\'),"payload");
        if(!Verify(source))return 25;
        string marker=Child(root,Marker), live=Child(root,App), next=Child(root,Next), prior=Child(root,Prior);
        if(!File.Exists(marker)){
            if(Directory.Exists(root)&&Directory.EnumerateFileSystemEntries(root).Any())return 23;
            Directory.CreateDirectory(root);
            using(var f=new FileStream(marker,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                byte[] bytes=Encoding.ASCII.GetBytes(Product);f.Write(bytes,0,bytes.Length);f.Flush(true);
            }
        }
        if(File.ReadAllText(marker)!=Product)return 23;
        if(Locked(live))return 24;
        KnownTree(live,"");KnownTree(next,"");KnownTree(prior,"");
        if(Directory.Exists(prior)){
            if(!Directory.Exists(live))Directory.Move(prior,live);
            else if(Verify(live))ClearStage(root,Prior);
            else return 28;
        }
        string launcher=Child(live,"CStudyWorkbench.exe");
        if(File.Exists(launcher)){
            Version a,b;
            if(Version.TryParse(System.Diagnostics.FileVersionInfo.GetVersionInfo(launcher).FileVersion,out a)&&
               Version.TryParse(System.Diagnostics.FileVersionInfo.GetVersionInfo(Child(source,"CStudyWorkbench.exe")).FileVersion,out b)&&a>b)return 29;
        }
        ClearStage(root,Next);
        if(Verify(live))return 0;
        Directory.CreateDirectory(next);
        try{
            foreach(var name in files.Keys){
                var path=Child(next,name);
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.Copy(Child(source,name),path,false);
            }
            if(!Verify(next))return 25;
            if(Locked(live))return 24;
            if(Directory.Exists(live))Directory.Move(live,prior);
            try{Directory.Move(next,live);}
            catch{if(Directory.Exists(prior)&&!Directory.Exists(live))Directory.Move(prior,live);throw;}
            ClearStage(root,Prior);return 0;
        }finally{ClearStage(root,Next);}
    }
    static int Main(string[] args){
        if(args.Length!=1)return 21;
        try{
            bool acquired;
            using(var gate=new System.Threading.Mutex(true,@"Local\CStudyWorkbenchDemo.Setup",out acquired)){
                if(!acquired)return 24;
                try{return Apply(args[0]);}finally{gate.ReleaseMutex();}
            }
        }catch(Exception){return 20;}
    }
}
