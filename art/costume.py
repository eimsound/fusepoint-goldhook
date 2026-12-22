"""Local UV islands for the cast. Keep the source elevations at their original texel density."""
from pathlib import Path
from tempfile import TemporaryDirectory
from math import atan2, cos, sin, hypot, pi
import array
import struct
import zlib
import bpy

# Hair base, highlight, tips, coat, piping, accent, underskirt, socks, uppers, sole.
SWATCHES = {
    'twintail': '503743 82586a 38283c 443448 fff0eb 4167cc ecd9df e4d2d7 372737 291f2f',
    'braid':    'ded9f3 fffaff 91b3e6 e1dff8 f8faff 45ccee 464680 eff1ff f7f9ff 9db5d7',
    'deepseek': '434f8f 7389ce 6098df 25274d fff4ef e1ac57 fff2ee fff7f9 29284a 1c1d39',
    'gemini':   '4d589e 7883db d196e8 353461 e3dafa f1b655 ddd6f0 e7ddf8 414374 222549',
    'claude':   'e46c35 ffad70 ab3b1d 54322c fff1d9 f8ad43 ffe6d0 ffe8d8 fff1dd a15b42',
    'grok':     'eed3b6 fff6dd fde7cc 362538 fff0e3 e79a51 9b1939 382638 402638 231824',
    'gpt':      'ece4fa ffffef b6a4da e2d4f6 ffffff 8c71bf fff6fe fff6ff d5c2ed 81729c',
    'qwen':     '5874c4 98aafc 7c9ee0 374c94 fbf3f6 ffca7a f5eafa fff1ed 303968 202549',
    'kimi':     'ebdcf6 fff4ff aaa6e5 322d69 fff9ff f6bd59 f9edfa 333366 312a57 211e45',
    'glm':      '302944 514b6a 414e91 29233d fff5f0 9694c6 eddfe7 eedee5 34283f 241c30',
    'dou':      '745142 aa7b66 553528 f3b853 ffe5a5 935e33 fad277 f8c259 f5be53 d88e3f',
    'naiwa':    'efb931 ffdf61 d28427 efb728 ffe599 89602a e5a02b deb23c 886128 664521',
}

TILES = ('hair','crown','tips','skin','chin',
         'lining','lace','panel','body','boot',
         'sole','sock','cuff','sleeve','welt',
         'gem','metal','ribbon','band','tail',
         'fur','bowl','rice','paw','leaf')
SIZE = 48
ART = 672
WIDTH, HEIGHT = ART + 5*SIZE, 5*SIZE
SHEET = WIDTH * 2100 // ART

def uv_tile(name, s, t):
    # Two pixels of padding keep neighbouring islands out of the nearest sample.
    j, i = divmod(TILES.index(name), 5)
    return (ART + i*SIZE + 2 + 44*s)/WIDTH, 1 - (j*SIZE + 2 + 44*t)/HEIGHT

def mix(a,b,t):
    t=max(0,min(1,t))
    return tuple(round(x+(y-x)*t) for x,y in zip(a,b))

def scaled(a,k):
    return tuple(min(255,max(0,round(x*k))) for x in a)

def rgb(h):
    return tuple(bytes.fromhex(h))

def tile_painter(name):
    hair,light,tips,coat,trim,accent,lace,sock,boot,sole=map(rgb,SWATCHES[name].split())
    skin={'dou':rgb('ffcd62'),'naiwa':rgb('efb834')}.get(name,rgb('ffdacb'))
    shadow=mix(sole,coat,.33)
    inner=scaled(mix(shadow,lace,.27),.74)
    gold=rgb('edac5a')
    def paint(kind,u,v):
        # Deliberately quantised highlights to match the hand-painted pixel sheets.
        x,y=u*2-1,v*2-1
        r=hypot(x,y)
        # The frog has no boots. Its spare island lines the hinged mouth.
        if name=='naiwa' and kind=='boot':
            if v < .15-.11*x*x and abs(x)<.92:
                return rgb('fff4d5') if v<.095 else rgb('ebc99b')
            if v > .69+.38*x*x:
                return rgb('f88979') if v<.80 else rgb('cd504f')
            return rgb('572030') if v>.5 else rgb('311824')
        if kind in ('hair','tips','tail'):
            base=tips if kind=='tips' else mix(hair,tips,(v-.38)*1.72)
            if kind=='tail':
                if name=='glm':base=mix(hair,trim,(v-.38)*20)
                if name=='deepseek':base=mix(coat,hair,v*.5)
                if name=='gemini':base=mix(hair,tips,(v-.33)*2.6)
            streak=round(2*sin(2*pi*(u*7+.05*sin(v*5))))*.017
            sheen=abs(v-.33+.052*cos(6.28*u))
            if sheen<.042 and (int(19*u)%4!=1):
                base=mix(base,light,.44)
            return scaled(base,.98+streak-.055*round(v*3)/3)
        if kind=='crown':
            strand=cos(atan2(y,x)*13+2.7*r)
            return scaled(mix(hair,light,.12+.06*round(strand)),.93+.07*min(1,r*2))
        if kind in ('skin','chin'):
            return scaled(skin,.98-(.05*int(r*1.3) if kind=='chin' else .045*int(v*2)))
        if kind=='lining':
            if name=='naiwa':return rgb('261d16')
            stripe=round(cos(atan2(y,x)*16))
            return scaled(inner,.89+.09*int(r*2.5)+.045*stripe)
        if kind=='lace':
            scallop=cos(2*pi*u*4)
            if v>.80+.075*scallop:return mix(lace,shadow,.30)
            if .58<v<.67 or (v<.20):return mix(lace,shadow,.17)
            return scaled(lace,.96+.035*round(scallop))
        if kind in ('panel','body'):
            if .84<v<.89 or .94<v:return accent if kind=='panel' else trim
            if kind=='panel' and abs(abs(x)+abs(y-.17)-.29)<.06:return accent
            if kind=='panel' and abs(x)+abs(y-.17)<.105:return trim
            return scaled(coat,.93+.055*round(cos(2*pi*u*3)))
        if kind=='sole':
            # Radial UV. The welt follows the oval, each tread sits across the foot.
            if r>.86:return scaled(sole,.79)
            if r>.77:return mix(sole,boot,.21)
            return scaled(sole,.85 if (int((y+.10*abs(x))*8)%3==0 or abs(y-.19)<.12) else 1)
        if kind=='boot':
            if v>.87:return sole
            if .33<v<.39 and abs(x)<.73:return mix(boot,trim,.37)
            if abs(abs(x)-.48)+abs(y+.22)<.105:return accent
            return scaled(boot,1-.12*v+.05*round(cos(2*pi*u)))
        if kind=='sock':return scaled(sock,.79+min(.21,.32*v))
        if kind=='welt':return mix(sole,boot,.4 if v<.33 else .05)
        if kind=='sleeve':return scaled(coat,.87+.1*v+.04*round(cos(2*pi*u*6)))
        if kind=='cuff':
            if v<.13 or .65<v<.76:return accent
            return scaled(trim,.95+.05*round(cos(2*pi*u*6)))
        if kind=='metal':return mix(gold,rgb('fff5ac'),.8 if .29<v<.45 else .06)
        if kind=='gem':return mix(accent,trim,.7 if abs(x+.2)+abs(y+.23)<.37 else .05)
        if kind=='ribbon':return scaled(accent,.92+.06*round(cos(2*pi*u*3)))
        if kind=='band':return trim if .08<v<.90 else mix(trim,coat,.42)
        if kind=='fur':
            # Warm centre, stepped cool shadows on the two flanks and back.
            h=round(cos(u*2*pi)*3)/3
            return scaled(coat,1+.073*h-.077*v)
        if kind=='rice' and name in ('naiwa','dou'):
            return mix(rgb('ffe3a4'),rgb('d1994e'),.07+.13*int(min(4,r*3))+v*.21)
        if kind=='bowl':return rgb('775338') if v>.87 or v<.17 else rgb('a77a50')
        if kind=='rice':return rgb('fff9e9') if r<.82 else rgb('ffe7bf')
        if kind=='paw':return scaled(mix(sole,boot,.72),1.14-.24*v)
        if kind=='leaf':return scaled(rgb('96bc4d'),1.18-.42*v)
        raise KeyError(kind)
    return paint

def chunk(tag,data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))

def atlas(path):
    # Read source texels as data to preserve the original sRGB bytes on the left.
    src=bpy.data.images.load(str(path),check_existing=False)
    src.colorspace_settings.name='Non-Color'
    assert tuple(src.size)==(ART,HEIGHT)
    pixels=array.array('f',[0])*(4*ART*HEIGHT)
    src.pixels.foreach_get(pixels)
    bpy.data.images.remove(src)
    paint=tile_painter(path.stem)
    rows=bytearray()
    axis=[max(0,min(1,(a-1.5)/44)) for a in range(SIZE)]
    for y in range(HEIGHT):
        rows.append(0)
        start=(HEIGHT-1-y)*ART*4
        rows.extend(round(c*255) for i,c in enumerate(pixels[start:start+ART*4]) if i%4!=3)
        for name in TILES[y//SIZE*5:y//SIZE*5+5]:
            for s in axis:
                rows.extend(paint(name,s,axis[y%SIZE]))
    png=(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',WIDTH,HEIGHT,8,2,0,0,0))
         +chunk(b'IDAT',zlib.compress(rows,9))+chunk(b'IEND',b''))
    with TemporaryDirectory() as folder:
        file=Path(folder)/(path.stem+'-atlas.png')
        file.write_bytes(png)
        image=bpy.data.images.load(str(file))
        image.pack()
        image.filepath_raw='//'+file.name
        return image

