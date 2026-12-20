# R11.3-Nachbesserung: Posen-Skizzen für die D/C-Motive aus docs/r11/bildabnahme.md
# (rot = nahe Gliedmaßen, blau = ferne, schwarz = Rumpf, grau = Gerät/Boden)
from PIL import Image, ImageDraw
NEAR=(200,40,40); FAR=(40,70,200); BODY=(30,30,30); EQ=(110,110,110)
def base(floor=True):
    im=Image.new('RGB',(1024,1024),'white'); d=ImageDraw.Draw(im)
    if floor: d.line([(40,930),(984,930)],fill=(170,170,170),width=6)
    return im,d
def limb(d,pts,c,w=22):
    d.line(pts,fill=c,width=w,joint='curve')
    for p in pts: d.ellipse([p[0]-14,p[1]-14,p[0]+14,p[1]+14],fill=c)
def head(d,c,r=52): d.ellipse([c[0]-r,c[1]-r,c[0]+r,c[1]+r],outline=BODY,width=14)

# Bird Dog: Vierfüßlerstand, Blick nach rechts; EIN Arm stützt, der andere gestreckt; Gegenbein gestreckt
im,d=base(); hip,sh=(380,620),(660,620)
limb(d,[hip,(390,920),(230,925)],FAR)          # Stützbein: Knie unter der Hüfte, Schienbein am Boden
limb(d,[hip,(220,612),(70,604)],NEAR)          # gestrecktes Bein nach hinten
limb(d,[hip,sh],BODY,40); head(d,(745,590))
limb(d,[sh,(663,770),(668,922)],NEAR)          # EINZIGER Stützarm, Hand unter der Schulter
limb(d,[sh,(810,602),(960,592)],FAR)           # gestreckter Arm nach vorn
im.save('birddog.png')

# 45°-Beinpresse: Schlitten auf 45°-Schienen, Fußplatte senkrecht zur Schiene
im,d=base()
d.line([(430,920),(960,390)],fill=EQ,width=14)                       # Schiene 45°
d.line([(110,560),(300,880)],fill=EQ,width=30); d.line([(300,880),(430,880)],fill=EQ,width=30)  # Lehne + Sitz
d.line([(580,590),(730,740)],fill=EQ,width=26)                       # Fußplatte
d.ellipse([720,450,860,590],outline=EQ,width=16)                     # Scheibe am Schlitten
hip,sh=(330,830),(170,610)
limb(d,[hip,sh],BODY,40); head(d,(125,545))
limb(d,[hip,(440,620),(650,670)],NEAR); limb(d,[hip,(430,630),(640,690)],FAR)
limb(d,[sh,(250,760),(330,860)],NEAR,18)                            # Hand am Griff neben dem Sitz
im.save('beinpresse.png')

# Open Book: Draufsicht. Seitlage, Kopf links, Knie 90° gestapelt nach vorn (unten im Bild),
# unterer Arm vor der Brust am Boden, oberer Arm zur Gegenseite aufgedreht
im,d=base(False); sh,hip=(320,470),(640,470)
limb(d,[hip,sh],BODY,40); head(d,(215,470))
limb(d,[hip,(660,690),(860,700)],NEAR); limb(d,[hip,(670,680),(870,690)],FAR)
limb(d,[sh,(330,600),(340,740)],NEAR)          # unterer Arm vor der Brust
limb(d,[sh,(320,330),(310,180)],FAR)           # oberer Arm aufgedreht zur Gegenseite
im.save('openbook.png')

# Knie-zur-Wand: halber Kniestand, vorderes Knie weit über die Zehen Richtung Wand, Ferse am Boden
im,d=base(); d.line([(930,120),(930,930)],fill=EQ,width=18)
hip,sh=(560,690),(590,420)
limb(d,[hip,(470,925),(320,928)],FAR)          # hinteres Knie am Boden
limb(d,[hip,(880,760),(720,915),(840,925)],NEAR)  # vorderes Bein: Knie vor den Zehen, Ferse unten
limb(d,[hip,sh],BODY,40); head(d,(605,345))
limb(d,[sh,(720,560),(860,740)],NEAR,18)
im.save('dorsalflexion.png')

# SkiErg: Endphase des Zugs, zwei Seile von den oberen Rollen, Hände an den Oberschenkeln
im,d=base(); d.rectangle([880,80,950,930],outline=EQ,width=14); d.ellipse([860,90,920,150],fill=EQ)
hip,sh=(460,560),(680,400)
limb(d,[hip,(540,740),(480,925)],NEAR); limb(d,[hip,(530,745),(470,925)],FAR)
limb(d,[hip,sh],BODY,40); head(d,(745,345))
limb(d,[sh,(640,520),(590,640)],NEAR,18); limb(d,[sh,(655,520),(610,640)],FAR,18)
d.line([(880,125),(590,640)],fill=EQ,width=6); d.line([(895,125),(610,640)],fill=EQ,width=6)
im.save('skierg.png')

# Bergsprint: Lauf BERGAUF nach rechts auf breiter Rampe, deutliche Vorlage
im,d=base(False); d.polygon([(40,980),(40,930),(984,600),(984,980)],fill=(215,215,215))
hip,sh=(470,560),(590,340)
limb(d,[hip,(480,665),(420,790)],NEAR)         # Stützbein, Fuß auf der Rampe
limb(d,[hip,(640,480),(610,620)],FAR)          # Schwungbein, Knie vorn hoch
limb(d,[hip,sh],BODY,40); head(d,(635,265))
limb(d,[sh,(680,400),(720,320)],FAR,18); limb(d,[sh,(510,430),(450,380)],NEAR,18)
im.save('bergsprint.png')
