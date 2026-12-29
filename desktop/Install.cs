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
    // Validate the exact value typed by the user, before creating the destination.
    // Repeat this in the file writer so silent setup and the wizard have identical rules.
    const string Previous="CStudy.install", PreviousId="CStudy.Demo.Desktop.x64";
    static bool IsPrevious(string directory){
        var marker=Child(directory,Previous);
        return File.Exists(marker)&&File.ReadAllText(marker).Trim()==PreviousId&&
            File.Exists(Child(directory,"C语言复习.exe"))&&Directory.Exists(Child(directory,"程序"));
    }
    static int CheckTarget(string location,bool probe){
        if(String.IsNullOrWhiteSpace(location)||location!=location.Trim()||location.Length>170||
           !System.Text.RegularExpressions.Regex.IsMatch(location,@"^[A-Za-z]:\\.+")||location.Contains("/"))return 22;
        location=location.TrimEnd('\\');
        if(location.Length<4)return 22;
        foreach(var name in location.Substring(3).Split('\\')){
           if(String.IsNullOrWhiteSpace(name)||name.TrimEnd(' ','.')!=name||
              name.IndexOfAny(Path.GetInvalidFileNameChars())>=0||
              System.Text.RegularExpressions.Regex.IsMatch(name,@"^(CON|AUX|PRN|NUL|LPT[1-9]|COM[1-9])(\.|$)",System.Text.RegularExpressions.RegexOptions.IgnoreCase))return 22;
        }
        string root=FolderPath(location).TrimEnd('\\');
        if(root.Length<4||root.Length>170||!Path.IsPathRooted(root)||File.Exists(root))return 22;
        CheckPath(root);
        var drive=new DriveInfo(Path.GetPathRoot(root));
        if(!drive.IsReady||(drive.DriveType!=DriveType.Fixed&&drive.DriveType!=DriveType.Removable&&drive.DriveType!=DriveType.Ram))return 22;
        var markerPath=Child(root,Marker);
        bool current=File.Exists(markerPath);
        if(current&&File.ReadAllText(markerPath)!=Product)return 23;
        bool legacy=IsPrevious(root);
        if(current&&File.Exists(Child(root,LocalMarker))&&!LocalProfiles(root))return 23;
        if(!current&&Directory.Exists(root)&&Directory.EnumerateFileSystemEntries(root).Any()){
            if(!legacy&&!LocalProfiles(root))return 23;
            if(!legacy&&Directory.EnumerateFileSystemEntries(root).Any(p=>!CI.Equals(Path.GetFileName(p),Data)&&!CI.Equals(Path.GetFileName(p),LocalMarker)))return 23;
            foreach(string n in new[]{App,Next,Prior,"Uninstall.exe",Marker}){
                if(File.Exists(Child(root,n))||Directory.Exists(Child(root,n)))return 23;
            }
        }
        if((legacy||LocalProfiles(root))&&File.Exists(Child(root,"学习数据\\local.json"))&&IsStudyOpen(Child(root,Data)))return 24;
        if(current&&Locked(Child(root,App)))return 24;
        string ancestor=root;
        for(string parent=Path.GetDirectoryName(root);parent!=null;parent=Path.GetDirectoryName(parent)){
            if(File.Exists(parent))return 22;
            if(File.Exists(Path.Combine(parent,Marker))||File.Exists(Path.Combine(parent,Previous))||
               File.Exists(Path.Combine(parent,"账号.sqlite3"))||File.Exists(Path.Combine(parent,"workbench.sqlite3")))return 23;
            if(!Directory.Exists(ancestor))ancestor=parent;
        }
        if(!Directory.Exists(ancestor))return 22;
        if(probe){
            var test=Path.Combine(ancestor,".cstudy-"+Guid.NewGuid().ToString("N")+".tmp");
            using(new FileStream(test,FileMode.CreateNew,FileAccess.Write,FileShare.None,1024,FileOptions.DeleteOnClose)){}
            long bytes=16777216;
            string src=Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"payload");
            if(Directory.Exists(src))foreach(var name in files.Keys)bytes+=new FileInfo(Child(src,name)).Length;
            if(drive.AvailableFreeSpace<bytes)return 26;
        }
        return 0;
    }
    static bool IsStudyOpen(string directory){
        // A stale start-up record does not by itself imply another running app.
        try{
            var s=File.ReadAllText(Child(directory,"local.json"));
            var m=System.Text.RegularExpressions.Regex.Match(s,"\"pid\"\\s*:\\s*([0-9]{1,9})");
            if(!m.Success)return false;
            using(var p=System.Diagnostics.Process.GetProcessById(Int32.Parse(m.Groups[1].Value)))return !p.HasExited;
        }catch(ArgumentException){return false;}catch{return true;}
    }
    // Every fresh install has a directory-local store. A marked older install
    // without this marker keeps using its original Windows profile directory.
    const string LocalMarker="Workbench.profile", LocalVersion="CStudyProfiles-v1", Data="学习数据";
    static bool LocalProfiles(string root){
        string file=Child(root,LocalMarker);
        return File.Exists(file)&&File.ReadAllText(file)==LocalVersion;
    }
    static string OriginalProfiles(string directory){
        var root=FolderPath(directory).TrimEnd('\\');
        CheckPath(root);
        if(root.Length<4||root.Length>170)throw new IOException();
        if(IsPrevious(root))return Child(root,Data);
        string marker=Child(root,Marker);
        if(!File.Exists(marker)||File.ReadAllText(marker)!=Product)throw new IOException();
        if(LocalProfiles(root))return Child(root,Data);
        var local=Environment.GetEnvironmentVariable("LOCALAPPDATA");
        var current=Child(local,"CStudyWorkbenchPreview\\profiles");
        var old=Child(local,"CStudyWorkbenchDemo\\profiles");
        return !Directory.Exists(current)&&(File.Exists(Child(old,"workbench.sqlite3"))||File.Exists(Child(old,"账号.sqlite3")))?old:current;
    }
    static void CheckNotInUse(string folder){
        var state=Child(folder,"local.json");
        if(File.Exists(state)&&IsStudyOpen(folder))throw new IOException();
        System.Threading.EventWaitHandle active;
        if(System.Threading.EventWaitHandle.TryOpenExisting(@"Local\CStudyWorkbenchDemo.Window",out active)){
            active.Dispose();throw new IOException();
        }
    }
    static string[] DatabaseFiles(string folder){
        CheckPath(folder);CheckNotInUse(folder);
        var items=new List<string>();
        foreach(var catalog in new[]{"账号.sqlite3","workbench.sqlite3"}){
            if(!File.Exists(Child(folder,catalog)))continue;
            items.Add(catalog);
            bool legacy=catalog=="workbench.sqlite3";
            var group=legacy?"libraries":"用户";
            var users=Child(folder,group);
            if(!Directory.Exists(users))continue;
            foreach(var user in Directory.EnumerateDirectories(users)){
                var owner=Path.GetFileName(user);Guid id;
                if(!Guid.TryParseExact(owner,"D",out id))continue;
                CheckPath(user);
                foreach(var f in Directory.EnumerateFiles(user)){
                    var name=Path.GetFileName(f);
                    if(!System.Text.RegularExpressions.Regex.IsMatch(name,legacy?@"^library\.sqlite3$":@"^(?:进度|导入题库|学习记录-\d{14}-[a-f\d]{4})\.sqlite3$",System.Text.RegularExpressions.RegexOptions.IgnoreCase))continue;
                    items.Add(group+"\\"+owner+"\\"+name);
                }
            }
        }
        if(items.Count==0)throw new IOException();
        foreach(string name in items){
            var path=Child(folder,name);
            // Reopen and close the source application to checkpoint a live WAL.
            // Copying only the database while writes are pending would lose work.
            foreach(var ext in new[]{"-wal","-journal"}){
                string extra=Child(folder,name+ext);
                if(File.Exists(extra)&&new FileInfo(extra).Length!=0)throw new IOException();
            }
            using(var file=File.Open(path,FileMode.Open,FileAccess.Read,FileShare.Read)){
                byte[] header=new byte[16];
                if(file.Read(header,0,16)!=16||Encoding.ASCII.GetString(header)!="SQLite format 3\0")throw new IOException();
            }
        }
        return items.OrderBy(x=>x,CI).ToArray();
    }
    static int CheckMove(string from,string to){
        try{
            if(!Path.IsPathRooted(from)||from.StartsWith(@"\\")||!Directory.Exists(from))return 30;
            var root=FolderPath(to).TrimEnd('\\');
            var src=OriginalProfiles(from);
            if(CI.Equals(FolderPath(from).TrimEnd('\\'),root)||CI.Equals(src,Child(root,Data)))return 31;
            if(Directory.Exists(root)&&Directory.EnumerateFileSystemEntries(root).Any())return 31;
            var listing=DatabaseFiles(src);
            long bytes=listing.Sum(key=>new FileInfo(Child(src,key)).Length);
            if(new DriveInfo(Path.GetPathRoot(root)).AvailableFreeSpace<bytes+16777216)return 26;
            return 0;
        }catch{return 30;}
    }
    // Copy just the known SQLite files into a new staging directory under the
    // destination. Nothing at the source is renamed, deleted or overwritten.
    static void CopyAccounts(string from,string root){
        string src=OriginalProfiles(from),dest=Child(root,Data);
        if(Directory.Exists(dest)||File.Exists(dest))throw new IOException();
        var keys=DatabaseFiles(src);
        var before=keys.ToDictionary(k=>k,k=>Digest(Child(src,k)),CI);
        var stage=Child(root,".move-"+Guid.NewGuid().ToString("N").Substring(0,8));
        if(Directory.Exists(stage)||File.Exists(stage))throw new IOException();
        var written=new List<string>();
        Directory.CreateDirectory(stage);
        try{
            foreach(var key in keys){
                var to=Child(stage,key);
                Directory.CreateDirectory(Path.GetDirectoryName(to));
                using(var input=File.Open(Child(src,key),FileMode.Open,FileAccess.Read,FileShare.Read))
                using(var output=File.Open(to,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                    written.Add(key);input.CopyTo(output);output.Flush(true);
                }
                if(Digest(Child(stage,key))!=before[key])throw new IOException();
            }
            if(!keys.SequenceEqual(DatabaseFiles(src),CI)||keys.Any(k=>Digest(Child(src,k))!=before[k]))throw new IOException();
            CheckPath(root);CheckPath(dest);
            Directory.Move(stage,dest);
        }finally{
            if(Directory.Exists(stage)){
                foreach(var key in written)File.Delete(Child(stage,key));
                foreach(var key in keys){
                    var dir=Path.GetDirectoryName(Child(stage,key));
                    while(!CI.Equals(dir,stage)&&dir.StartsWith(stage+"\\",StringComparison.OrdinalIgnoreCase)){
                        if(Directory.Exists(dir)&&!Directory.EnumerateFileSystemEntries(dir).Any())Directory.Delete(dir,false);
                        dir=Path.GetDirectoryName(dir);
                    }
                }
                if(!Directory.EnumerateFileSystemEntries(stage).Any())Directory.Delete(stage,false);
            }
        }
    }
    static int InstallAt(string location,string from){
        var check=CheckTarget(location,false);
        if(check!=0)return check;
        string root=FolderPath(location).TrimEnd('\\');
        bool fresh=!File.Exists(Child(root,Marker))&&!LocalProfiles(root)&&!IsPrevious(root);
        if(from!=null){
            if(!fresh)return 31;
            check=CheckMove(from,root);
            if(check!=0)return check;
        }
        int status=Apply(location);
        if(status!=0)return status;
        if(!fresh)return 0;
        try{
            using(var output=new FileStream(Child(root,LocalMarker),FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                byte[] marker=Encoding.ASCII.GetBytes(LocalVersion);
                output.Write(marker,0,marker.Length);output.Flush(true);
            }
            if(from!=null)CopyAccounts(from,root);
            return 0;
        }catch{
            // Only the just-created image is eligible for rollback.
            if(!Directory.Exists(Child(root,Data))){
                var live=Child(root,App);var tmp=Child(root,Next);
                if(Directory.Exists(live)&&Verify(live)&&!Directory.Exists(tmp)){
                    Directory.Move(live,tmp);ClearStage(root,Next);
                    if(LocalProfiles(root))File.Delete(Child(root,LocalMarker));
                    if(File.ReadAllText(Child(root,Marker))==Product)File.Delete(Child(root,Marker));
                }
            }
            return 30;
        }
    }

    static int Apply(string location){
        ReadList();
        int check=CheckTarget(location,false);
        if(check!=0)return check;
        string root=FolderPath(location).TrimEnd('\\');
        if(root.Length<4||root.Length>170||!Path.IsPathRooted(root))return 22;
        CheckPath(root);
        var source=Child(FolderPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd('\\'),"payload");
        if(!Verify(source))return 25;
        string marker=Child(root,Marker), live=Child(root,App), next=Child(root,Next), prior=Child(root,Prior);
        if(!File.Exists(marker)){
            if(Directory.Exists(root)&&Directory.EnumerateFileSystemEntries(root).Any()&&!IsPrevious(root)&&!LocalProfiles(root))return 23;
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
        long need=16777216;
        foreach(string key in files.Keys)need+=new FileInfo(Child(source,key)).Length;
        if(new DriveInfo(Path.GetPathRoot(root)).AvailableFreeSpace<need)return 26;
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
        if(args.Length==2&&args[0]=="--check"){
            try{return CheckTarget(args[1],true);}catch(ArgumentException){return 22;}catch(PathTooLongException){return 22;}catch{return 20;}
        }
        if(args.Length==3&&args[0]=="--check-move"){
            try{
                var result=CheckTarget(args[2],true);
                return result!=0?result:CheckMove(args[1],args[2]);
            }catch{return 30;}
        }
        if(args.Length!=1&&!(args.Length==3&&args[1]=="--migrate"))return 21;
        try{
            bool acquired;
            using(var gate=new System.Threading.Mutex(true,@"Local\CStudyWorkbenchDemo.Setup",out acquired)){
                if(!acquired)return 24;
                try{return InstallAt(args[0],args.Length==3?args[2]:null);}finally{gate.ReleaseMutex();}
            }
        }catch(Exception){return 20;}
    }
}
