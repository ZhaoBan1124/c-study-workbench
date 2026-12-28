using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Runtime.InteropServices;

// All queries are read-only. Keep native DISPLAYCONFIG_RATIONAL precision for 59.94/164.9 Hz panels.
public static class MonitorTiming {
    [StructLayout(LayoutKind.Sequential)] struct Adapter { public uint lo; public int hi; }
    [StructLayout(LayoutKind.Sequential)] struct Rate {
        public uint num,den;
        public double Value { get {return den==0?0:(double)num/den;} }
    }
    [StructLayout(LayoutKind.Sequential)] struct Source { public Adapter adapter;public uint id,index,status; }
    [StructLayout(LayoutKind.Sequential)] struct Target {
        public Adapter adapter;public uint id,index,technology,rotation,scaling;
        public Rate rate; public uint scanline,available,status;
    }
    [StructLayout(LayoutKind.Sequential)] struct ActivePath {public Source from;public Target to;public uint flags;}
    [StructLayout(LayoutKind.Explicit,Size=64)] struct Mode {
        [FieldOffset(0)]public uint kind;
        [FieldOffset(32)]public Rate vsync;
    }
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct NameQuery {
        public uint kind,size;public Adapter adapter;public uint id;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string device;
    }
    [StructLayout(LayoutKind.Explicit,Size=220,CharSet=CharSet.Unicode)] struct DisplayMode {
        [FieldOffset(68)]public ushort size;
        [FieldOffset(168)]public uint depth;
        [FieldOffset(172)]public uint width;
        [FieldOffset(176)]public uint height;
        [FieldOffset(180)]public uint flags;
        [FieldOffset(184)]public uint hz;
    }
    [DllImport("user32.dll")]static extern int GetDisplayConfigBufferSizes(uint flags,out uint paths,out uint modes);
    [DllImport("user32.dll")]static extern int QueryDisplayConfig(uint flags,ref uint paths,[Out] ActivePath[] output,ref uint count,[Out] Mode[] modes,IntPtr topology);
    [DllImport("user32.dll")]static extern int DisplayConfigGetDeviceInfo(ref NameQuery name);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern bool EnumDisplaySettingsW(string device,int index,ref DisplayMode mode);
    static bool Valid(double hz){return hz>=15 && hz<=1000;}
    public static int Rounded(double hz){
        return Valid(hz)?(int)Math.Round(hz,MidpointRounding.AwayFromZero):0;
    }
    static double Precise(string key){
        const uint ACTIVE=2;
        for(int k=0;k<3;k++){
            uint n,m;
            if(GetDisplayConfigBufferSizes(ACTIVE,out n,out m)!=0||n>256||m>4096)return 0;
            var paths=new ActivePath[n];var modes=new Mode[m];
            int result=QueryDisplayConfig(ACTIVE,ref n,paths,ref m,modes,IntPtr.Zero);
            if(result==122)continue; // Monitor was added or removed during the query.
            if(result!=0)return 0;
            for(int i=0;i<n;i++){
                var p=paths[i];
                var source=new NameQuery{kind=1,size=(uint)Marshal.SizeOf(typeof(NameQuery)),adapter=p.from.adapter,id=p.from.id};
                if(DisplayConfigGetDeviceInfo(ref source)!=0||!String.Equals(key,source.device,StringComparison.OrdinalIgnoreCase))continue;
                if(Valid(p.to.rate.Value))return p.to.rate.Value;
                if(p.to.index<m&&modes[p.to.index].kind==2&&Valid(modes[p.to.index].vsync.Value))return modes[p.to.index].vsync.Value;
            }
            break;
        }
        return 0;
    }
    public sealed class Profile {
        public double Active;
        public int Max;
        public int[] Options;
        public string Message {
          get {return "refresh|"+Active.ToString("0.###",CultureInfo.InvariantCulture)+"|"+Max+"|"+String.Join(",",Options);}
        }
    }
    public static Profile Read(string key){
        var rates=new SortedSet<int>();double active=0;
        var current=new DisplayMode{size=220};
        try{
            if(EnumDisplaySettingsW(key,-1,ref current)){
                if(Valid(current.hz))active=current.hz;
                for(int i=0;i<4096;i++){
                    var item=new DisplayMode{size=220};
                    if(!EnumDisplaySettingsW(key,i,ref item))break;
                    if(item.width==current.width&&item.height==current.height&&item.depth==current.depth&&
                        (item.flags&2)==0&&Valid(item.hz))rates.Add((int)item.hz);
                }
            }
            var precise=Precise(key);
            if(Valid(precise))active=precise;
        }catch(EntryPointNotFoundException){}
        int label=Rounded(active);
        if(label>0){
            if(current.hz!=label&&Math.Abs(current.hz-label)==1)rates.Remove((int)current.hz);
            rates.Add(label);
        }
        var values=new int[rates.Count];rates.CopyTo(values);
        return new Profile{Active=active,Max=rates.Count==0?0:rates.Max,Options=values};
    }
}