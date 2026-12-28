using System;
using System.Drawing;

// Physical pixels. WebView2 keeps the display scale and adjusts page zoom separately.
public static class WindowFit {
    public static Size Minimum(Rectangle work) {
        return new Size(Math.Min(work.Width,800),Math.Min(work.Height,540));
    }
    public static Rectangle Center(Rectangle work,int width,int height) {
        var min=Minimum(work);
        int w=Math.Min(work.Width,Math.Max(min.Width,width));
        int h=Math.Min(work.Height,Math.Max(min.Height,height));
        return new Rectangle(work.Left+(work.Width-w)/2,work.Top+(work.Height-h)/2,w,h);
    }
    public static Rectangle Constrain(Rectangle b,Rectangle work) {
        Size s=Center(work,b.Width,b.Height).Size;
        return new Rectangle(Math.Max(work.X,Math.Min(b.X,work.Right-s.Width)),Math.Max(work.Y,Math.Min(b.Y,work.Bottom-s.Height)),s.Width,s.Height);
    }
    public static bool Maximize(string mode,Rectangle work,double scale) {
        return mode=="max"||(mode=="auto"&&(work.Width/scale<=1510 || work.Height/scale<=970));
    }
    public static int ScaleToPixel(int logical,double scale) {
        return (int)Math.Round(logical*scale);
    }
    public static double Zoom(int wanted, Size client, double scale) {
        if(client.Width<1||client.Height<1||scale<=0)return 1;
        // The editor stacks into one column below 900 CSS pixels. Reserve enough
        // space for its compact header and controls, including on high-DPI panels.
        double fit=Math.Min(client.Width/(scale*470),client.Height/(scale*300));
        double z=Math.Min(wanted/100.0,fit);
        return Math.Max(.25,Math.Floor(z*100+.00001)/100);
    }
}
