// This helper is extracted only by the interactive upgrade wizard.
// The app is installed and verified first. A default, cancelled or silent run
// never reaches the destructive step.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Drawing;
using System.Windows.Forms;
using Microsoft.Win32.SafeHandles;

internal static class ProfileData {
    const string PhraseZh="我确认删除全部账号和数据";
    const string PhraseEn="I CONFIRM DELETION OF ALL ACCOUNTS AND DATA";
    const string Journal=@"(?:-(?:wal|shm|journal))?";
    static readonly StringComparer Names=StringComparer.OrdinalIgnoreCase;
    static string installation,local,folder,catalog,receipt;
    static bool english;
    static string T(string zh,string en){return english?en:zh;}
    static string Hash(string text){
        using(var hash=SHA256.Create())return BitConverter.ToString(hash.ComputeHash(Encoding.UTF8.GetBytes(text))).Replace("-","").ToLowerInvariant();
    }
    static string Checked(string path){
        if(!Path.IsPathRooted(path))throw new IOException();
        string full=Path.GetFullPath(path).TrimEnd('\\');
        if(full.Length<4||full.StartsWith(@"\\",StringComparison.Ordinal))throw new IOException();
        for(string p=full;p!=null;p=Path.GetDirectoryName(p)){
            if((Directory.Exists(p)||File.Exists(p))&&(File.GetAttributes(p)&FileAttributes.ReparsePoint)!=0)throw new IOException();
        }
        return full;
    }
    sealed class Wizard : IWin32Window {
        public IntPtr Handle {get;private set;}
        public Wizard(string id){Handle=new IntPtr(long.Parse(id));if(Handle==IntPtr.Zero)throw new IOException();}
    }
    static Label Line(Control parent,string text,Rectangle bounds,Font font,Color color){
        var label=new Label{Text=text,UseMnemonic=false,Font=font,ForeColor=color,Bounds=bounds,TextAlign=ContentAlignment.MiddleLeft};
        parent.Controls.Add(label);return label;
    }
    static bool Review(string window){
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        var danger=Color.FromArgb(176,35,44);
        var ink=Color.FromArgb(26,36,59);
        using(var regular=new Font("Microsoft YaHei UI",9.5f))
        using(var bold=new Font(regular,FontStyle.Bold))
        using(var heading=new Font(regular.FontFamily,13,FontStyle.Bold))
        using(var form=new Form()){
            form.SuspendLayout();
            form.Text=T("确认清除 · ","Confirm reset · ")+ProductTitle;
            form.BackColor=Color.White;
            form.Font=regular;form.ForeColor=ink;
            form.AutoScaleDimensions=new SizeF(96,96);form.AutoScaleMode=AutoScaleMode.Dpi;
            form.ClientSize=new Size(528,378);
            form.StartPosition=FormStartPosition.CenterParent;form.FormBorderStyle=FormBorderStyle.FixedDialog;
            form.MaximizeBox=false;form.MinimizeBox=false;form.ShowInTaskbar=false;form.ShowIcon=false;
            form.AutoScroll=true;
            Line(form,T("删除全部账号和数据？","Delete all accounts and data?"),new Rectangle(24,12,480,36),heading,danger);
            Line(form,ScopeText(),new Rectangle(24,50,480,69),regular,ink);
            Line(form,T("包括所有账号的配置、设置、学习记录、导入题库、草稿、笔记和未交卷答案。安装成功后永久删除，不会另建备份。",
                        "All account settings, progress, imports, drafts, notes and unsubmitted answers will be permanently deleted after a successful update. No backup will be made."),
                        new Rectangle(24,119,480,76),regular,danger);
            Line(form,T("请完整输入下方文字，确认后仍可在安装前改选保留。","Type the exact text below. You can still choose to keep your data before installing."),
                        new Rectangle(24,195,480,44),regular,ink);
            string phrase=english?PhraseEn:PhraseZh;
            Line(form,phrase,new Rectangle(24,239,480,26),bold,ink);
            var typed=new TextBox{Bounds=new Rectangle(24,271,480,30),AccessibleName=phrase,MaxLength=90,TabIndex=0};
            var cancel=new Button{Text=T("取消","Cancel"),Bounds=new Rectangle(244,323,104,34),DialogResult=DialogResult.Cancel,TabIndex=1};
            var approve=new Button{Text=T("确认清除","Confirm deletion"),Bounds=new Rectangle(358,323,146,34),ForeColor=danger,Enabled=false,TabIndex=2};
            typed.TextChanged+=delegate{approve.Enabled=String.Equals(typed.Text,phrase,StringComparison.Ordinal);};
            approve.Click+=delegate{if(String.Equals(typed.Text,phrase,StringComparison.Ordinal))form.DialogResult=DialogResult.OK;};
            form.Controls.AddRange(new Control[]{typed,cancel,approve});form.CancelButton=cancel;
            form.Shown+=delegate{typed.Focus();};
            form.ResumeLayout(true);
            return form.ShowDialog(new Wizard(window))==DialogResult.OK&&String.Equals(typed.Text,phrase,StringComparison.Ordinal);
        }
    }

    // Discover only the catalog, its SQLite sidecars and this application's
    // per-account files. Unrelated files and separately exported copies stay put.
    static bool Matches(string path,string pattern){
        return Regex.IsMatch(Path.GetFileName(path),@"\A"+pattern+Journal+@"\z",RegexOptions.IgnoreCase|RegexOptions.CultureInvariant);
    }
    sealed class Scope {
        internal readonly List<string> Files=new List<string>();
        internal readonly List<string> EmptyIfUnused=new List<string>();
        internal string Stamp;
        internal void Add(string path){
            path=Checked(path);
            var attributes=File.GetAttributes(path);
            if((attributes&(FileAttributes.Directory|FileAttributes.ReadOnly|FileAttributes.ReparsePoint))!=0)throw new IOException();
            Files.Add(path);
        }
        void Scan(string database,string members,string names){
            string source=Checked(Path.Combine(folder,database));
            if(!File.Exists(source))return;
            using(var file=File.Open(source,FileMode.Open,FileAccess.Read,FileShare.None)){
                var header=new byte[16];
                if(file.Read(header,0,16)!=16||Encoding.ASCII.GetString(header)!="SQLite format 3\0")throw new IOException();
            }
            foreach(string f in Directory.GetFiles(folder)){
                if(Matches(f,Regex.Escape(database)))Add(f);
            }
            string groups=Checked(Path.Combine(folder,members));
            if(!Directory.Exists(groups))return;
            foreach(string dir in Directory.GetDirectories(groups)){
                Guid owner;
                if(!Guid.TryParseExact(Path.GetFileName(dir),"D",out owner))continue;
                Checked(dir);
                foreach(string f in Directory.GetFiles(dir))if(Matches(f,names))Add(f);
                EmptyIfUnused.Add(dir);
            }
            EmptyIfUnused.Add(groups);
        }
        internal void Read(){
            bool personal=HasEarlierMarker();
            string marker=Checked(Path.Combine(installation,personal?LegacyMarker:MarkerName));
            if(File.ReadAllText(marker).Trim()!=(personal?LegacyValue:MarkerValue))throw new IOException();
            folder=Checked(ProfileFolder());
            catalog=Checked(Path.Combine(folder,"账号.sqlite3"));
            if(!File.Exists(catalog)){
                if(personal)throw new IOException();
                catalog=Checked(Path.Combine(folder,"workbench.sqlite3"));
            }
            Scan("账号.sqlite3","用户",@"(?:进度|导入题库|学习记录-\d{14}-[a-f\d]{4})\.sqlite3");
            if(!personal)Scan("workbench.sqlite3","libraries",@"library\.sqlite3");
            AddLoginState(this);
            // Keep the empty root so a reset cannot fall back to an older profile.
            if(!Files.Contains(catalog,Names))throw new IOException();
            Files.Sort(Names);
            var metadata=new StringBuilder(installation).Append('\n').Append(personal?LegacyValue:MarkerValue);
            foreach(string p in Files){
                var info=new FileInfo(p);
                metadata.Append('\n').Append(p).Append('|').Append(info.Length).Append('|').Append(info.LastWriteTimeUtc.Ticks).Append('|').Append(info.CreationTimeUtc.Ticks);
            }
            Stamp=Hash(metadata.ToString());
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    struct FileInfoNative {
        public uint Attr,CreateLow,CreateHigh,AccessLow,AccessHigh,WriteLow,WriteHigh,Volume,SizeHigh,SizeLow,Links,IndexHigh,IndexLow;
    }
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode,ExactSpelling=true,SetLastError=true)]
    static extern SafeFileHandle CreateFileW(string path,uint rights,uint share,IntPtr sa,uint mode,uint flags,IntPtr template);
    [DllImport("kernel32.dll",SetLastError=true)]
    static extern bool GetFileInformationByHandle(SafeFileHandle file,out FileInfoNative info);
    [DllImport("kernel32.dll",SetLastError=true)]
    static extern bool SetFileInformationByHandle(SafeFileHandle file,int type,ref byte flag,uint length);
    static void Purge(Scope scope){
        // Take exclusive handles before marking any file. FileDispositionInfo
        // can be withdrawn while those handles remain open on a failed update.
        var held=new List<SafeFileHandle>();
        int marked=0;
        try{
            foreach(string name in scope.Files){
                var file=CreateFileW(Checked(name),0x80010000,0,IntPtr.Zero,3,0x00200000,IntPtr.Zero);
                held.Add(file);FileInfoNative info;
                if(file.IsInvalid||!GetFileInformationByHandle(file,out info)||info.Links!=1||
                   (info.Attr&(uint)(FileAttributes.Directory|FileAttributes.ReparsePoint|FileAttributes.ReadOnly))!=0)throw new IOException();
            }
            byte yes=1;
            foreach(var file in held){
                if(!SetFileInformationByHandle(file,4,ref yes,1))throw new IOException();
                marked++;
#if RESET_FIXTURE
                if(marked==2&&Environment.GetEnvironmentVariable("FIXTURE_FAIL")=="1")throw new IOException();
#endif
            }
        }catch{
            byte no=0;bool restored=true;
            for(int i=0;i<marked;i++)if(!SetFileInformationByHandle(held[i],4,ref no,1))restored=false;
            if(!restored)throw new InvalidOperationException();
            throw;
        }finally{
            foreach(var file in held)file.Dispose();
        }
        if(scope.Files.Any(File.Exists))throw new InvalidOperationException();
        foreach(string dir in scope.EmptyIfUnused){
            try{if(!Directory.EnumerateFileSystemEntries(Checked(dir)).Any())Directory.Delete(dir,false);}
            catch(IOException){}catch(UnauthorizedAccessException){}
        }
    }
    [STAThread]
    static int Main(string[] args){
        if(args.Length!=4||!(args[0]=="review"||args[0]=="finish"))return 2;
        try{
            installation=Checked(args[1]);english=args[2]!="2052";
            local=Checked(Environment.GetEnvironmentVariable("LOCALAPPDATA"));
            receipt=Checked(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"profile-choice.dat"));
            var scope=new Scope();scope.Read();
            if(args[0]=="review"){
                if(File.Exists(receipt))File.Delete(receipt);
                if(!Review(args[3]))return 1;
                using(var dst=new FileStream(receipt,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                    var bytes=Encoding.ASCII.GetBytes(scope.Stamp);
                    dst.Write(bytes,0,bytes.Length);dst.Flush(true);
                }
            }else{
                if(File.ReadAllText(receipt)!=scope.Stamp)return 2;
                File.Delete(receipt);
                Purge(scope);
            }
            return 0;
        }catch(InvalidOperationException){return 3;}
        catch(Exception){return 2;}
    }

    // Installation-specific paths and text follow.
    const string MarkerName="Workbench.install", MarkerValue="CStudyWorkbench-Demo-x64-v1";
    const string LegacyMarker="CStudy.install",LegacyValue="CStudy.Demo.Desktop.x64";
    static string ProductTitle{get{return T("C 语言复习","C Study Workbench");}}
    static bool LocalFolder(){
        string file=Checked(Path.Combine(installation,"Workbench.profile"));
        return HasEarlierMarker()||File.Exists(file)&&File.ReadAllText(file)=="CStudyProfiles-v1";
    }
    static bool HasEarlierMarker(){
        string file=Checked(Path.Combine(installation,LegacyMarker));
        return File.Exists(file)&&File.ReadAllText(file).Trim()==LegacyValue&&
            File.Exists(Checked(Path.Combine(installation,"C语言复习.exe")))&&
            Directory.Exists(Checked(Path.Combine(installation,"程序")));
    }
    static string ProfileFolder(){
        if(LocalFolder())return Path.Combine(installation,"学习数据");
        string current=Path.Combine(local,"CStudyWorkbenchPreview","profiles");
        string old=Path.Combine(local,"CStudyWorkbenchDemo","profiles");
        return !Directory.Exists(current)&&(File.Exists(Path.Combine(old,"workbench.sqlite3"))||File.Exists(Path.Combine(old,"账号.sqlite3")))?old:current;
    }
    static void AddLoginState(Scope scope){
        string path=Checked(Path.Combine(local,"CStudyOffline","remember",Hash(folder.ToLowerInvariant())+".dat"));
        if(File.Exists(path))scope.Add(path);
        if(File.Exists(Checked(Path.Combine(folder,"local.json"))))throw new IOException();
        System.Threading.EventWaitHandle active;
        if(System.Threading.EventWaitHandle.TryOpenExisting(@"Local\CStudyWorkbenchDemo.Window",out active)){
            active.Dispose();throw new IOException();
        }
    }
    static string ScopeText(){
        if(LocalFolder())return T("仅影响所选目录中的全部账号、登录信息、个人题库、学习记录、代码与账号内备份。内置题库和另存的文件不受影响。",
          "All accounts, sign-ins, imports, activity, code and in-app backups in the selected installation will be removed. Built-in materials and exported files stay.");
        return T("影响当前 Windows 用户下共用此旧数据目录的全部账号。登录信息、收藏、错题、练习与考试记录、代码与输入都会删除。导入源文件和另存的副本不受影响。",
                 "This affects all accounts in this shared legacy folder for the current Windows user. Sign-in data, favorites, mistakes, exercises, exams, code and input will be deleted. Source files and separate copies stay.");
    }
}
