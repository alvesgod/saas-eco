# Gera fotos ilustrativas dos produtos de exemplo (Loja Modelo). Uso: python3 scripts/seed/gerar_fotos_exemplo.py scripts/seed/produtos_exemplo.json
from PIL import Image, ImageDraw, ImageFont
import json, sys
F = '/usr/share/fonts/truetype/dejavu/'
def font(size, bold=False): return ImageFont.truetype(F + ('DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'), size)
def hexrgb(h): h=h.lstrip('#'); return tuple(int(h[i:i+2],16) for i in (0,2,4))
def shade(c, f): return tuple(max(0,min(255,int(v*f))) for v in c)
SHAPES = {
 'legging': lambda d,c: (d.polygon([(330,250),(570,250),(600,1000),(500,1000),(450,520),(400,1000),(300,1000)], fill=c), d.rectangle([330,250,570,300], fill=shade(c,.85))),
 'top': lambda d,c: (d.polygon([(330,330),(400,260),(450,330),(500,260),(570,330),(600,620),(300,620)], fill=c), d.rectangle([300,580,600,640], fill=shade(c,.85))),
 'conjunto': lambda d,c: (d.polygon([(340,220),(400,170),(450,220),(500,170),(560,220),(585,440),(315,440)], fill=c), d.polygon([(320,520),(580,520),(600,820),(470,820),(450,640),(430,820),(300,820)], fill=c)),
 'short': lambda d,c: (d.polygon([(310,380),(590,380),(630,780),(480,780),(450,520),(420,780),(270,780)], fill=c), d.rectangle([310,380,590,430], fill=shade(c,.85))),
 'macaquinho': lambda d,c: (d.line([(380,180),(400,320)], fill=c, width=10), d.line([(520,180),(500,320)], fill=c, width=10), d.polygon([(370,320),(530,320),(560,620),(600,860),(470,860),(450,700),(430,860),(300,860),(340,620)], fill=c)),
 'jaqueta': lambda d,c: (d.polygon([(330,220),(570,220),(700,520),(640,560),(600,450),(600,900),(300,900),(300,450),(260,560),(200,520)], fill=c), d.line([(450,240),(450,900)], fill=shade(c,.7), width=6)),
}
def make(out, shape, color_hex, title, bg='#F7F3EE'):
    im = Image.new('RGB', (900,1200), hexrgb(bg)); d = ImageDraw.Draw(im)
    d.ellipse([150,150,750,950], fill=shade(hexrgb(bg), .95))
    c = hexrgb(color_hex)
    if sum(c) > 650: d.ellipse([140,140,760,960], outline=(210,200,185), width=3)
    SHAPES[shape](d, c)
    d.text((450,1050), title, font=font(40, True), fill=(60,50,45), anchor='mm')
    d.text((450,1110), 'Foto ilustrativa — substitua pela foto real', font=font(26), fill=(140,130,120), anchor='mm')
    im.save(out, 'WEBP', quality=82)
spec = json.load(open(sys.argv[1]))
for p in spec:
    for i, v in enumerate(p['variants'][:2]):
        make(f"./{p['slug']}-{i}.webp", p['shape'], v['hex'], p['short'])
print('ok')
