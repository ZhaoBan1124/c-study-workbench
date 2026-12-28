using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Collections.Generic;
class IconBuild {
    // Supersample all layers, including the 16px title icon.
    static void Paint(Graphics g) {
        g.SmoothingMode=SmoothingMode.AntiAlias;
        g.PixelOffsetMode=PixelOffsetMode.HighQuality;
        using(var tile=new GraphicsPath()) {
            tile.AddArc(1,1,32,32,180,90);tile.AddArc(31,1,32,32,270,90);
            tile.AddArc(31,31,32,32,0,90);tile.AddArc(1,31,32,32,90,90);
            tile.CloseFigure();
            using(var sky=new LinearGradientBrush(new Rectangle(0,0,64,64),Color.White,Color.Black,55.49f)){
                var blend=new ColorBlend(3);
                blend.Colors=new []{Color.FromArgb(48,143,255),Color.FromArgb(40,86,235),Color.FromArgb(48,49,184)};
                blend.Positions=new []{0f,.53f,1f};
                sky.InterpolationColors=blend;
                g.FillPath(sky,tile);
            }
            g.SetClip(tile);
            using(var shine=new GraphicsPath())using(var b=new SolidBrush(Color.FromArgb(33,117,250,255))){
                shine.AddLine(0,0,64,0);shine.AddBezier(64,0,41,1,24,9,0,38);shine.CloseFigure();
                g.FillPath(b,shine);
            }
            using(var shade=new GraphicsPath())using(var b=new SolidBrush(Color.FromArgb(43,17,25,125))){
                shade.AddBezier(0,64,34,59,51,54,64,27);shade.AddLine(64,27,64,64);shade.CloseFigure();
                g.FillPath(b,shade);
            }
        }
        using(var pen=new Pen(Color.White,8.1f){StartCap=LineCap.Round,EndCap=LineCap.Round,LineJoin=LineJoin.Round}){
            g.DrawArc(pen,10.75f,14.5f,35f,35f,50,260);
            pen.Color=Color.FromArgb(128,255,229);pen.Width=4.8f;
            g.DrawLines(pen,new PointF[]{new PointF(32.8f,25.9f),new PointF(39.3f,32f),new PointF(32.8f,38.1f)});
            g.DrawLine(pen,45.5f,38.1f,53.1f,38.1f);
        }
    }
    static void Main(string[] args) {
        int[] sizes={16,20,24,32,40,48,64,96,128,256};
        var buffers=new List<byte[]>();
        foreach(int n in sizes) {
            int side=Math.Max(256,n*4);
            using(var original=new Bitmap(side,side,PixelFormat.Format32bppPArgb))using(var b=new Bitmap(n,n)){
                using(var art=Graphics.FromImage(original)){
                    art.ScaleTransform(side/64f,side/64f);Paint(art);
                }
                using(var g=Graphics.FromImage(b))using(var attr=new ImageAttributes()){
                    g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode=PixelOffsetMode.HighQuality;
                    g.CompositingQuality=CompositingQuality.HighQuality;
                    attr.SetWrapMode(WrapMode.TileFlipXY);
                    g.DrawImage(original,new Rectangle(0,0,n,n),0,0,side,side,GraphicsUnit.Pixel,attr);
                }
                using(var temp=new MemoryStream()){b.Save(temp,ImageFormat.Png);buffers.Add(temp.ToArray());}
            }
        }
        using(var w=new BinaryWriter(File.Open(args[0],FileMode.CreateNew))) {
            w.Write((ushort)0);w.Write((ushort)1);w.Write((ushort)sizes.Length);
            int offset=6+16*sizes.Length;
            for(int i=0;i<sizes.Length;i++){
                w.Write((byte)sizes[i]);w.Write((byte)sizes[i]);w.Write((ushort)0);w.Write((ushort)1);w.Write((ushort)32);w.Write(buffers[i].Length);w.Write(offset);
                offset+=buffers[i].Length;
            }foreach(var v in buffers)w.Write(v);
        }
    }
}