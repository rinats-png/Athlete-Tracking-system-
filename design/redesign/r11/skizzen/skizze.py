from PIL import Image, ImageDraw
NEAR=(200,40,40); FAR=(40,70,200); BODY=(30,30,30); EQ=(110,110,110)
def base():
    im=Image.new('RGB',(1024,1024),'white'); d=ImageDraw.Draw(im); d.line([(40,930),(984,930)],fill=(170,170,170),width=6); return im,d
def limb(d,pts,c,w=22):
    d.line(pts,fill=c,width=w,joint='curve')
    for p in pts: d.ellipse([p[0]-14,p[1]-14,p[0]+14,p[1]+14],fill=c)
def head(d,c,r=52): d.ellipse([c[0]-r,c[1]-r,c[0]+r,c[1]+r],outline=BODY,width=14)

# Pendlay-Rudern: Seitenansicht, Blick nach rechts, Rumpf waagerecht, Stange über dem Mittelfuß an der unteren Brust
im,d=base()
hip,sh=(300,560),(640,560)
limb(d,[(500,920),(525,760),hip],FAR); limb(d,[(480,920),(505,755),hip],NEAR)
limb(d,[hip,sh],BODY,40); head(d,(715,540))
bar=(545,640)
limb(d,[sh,(470,470),bar],FAR); limb(d,[sh,(450,480),bar],NEAR)
d.ellipse([bar[0]-150,bar[1]-150,bar[0]+150,bar[1]+150],outline=EQ,width=16); d.ellipse([bar[0]-14,bar[1]-14,bar[0]+14,bar[1]+14],fill=EQ)
im.save('pendlay.png')

# Copenhagen-Adduktion: Seitstütz auf dem Unterarm, OBERES Bein mit Innenseite Knöchel/Unterschenkel auf der Bank,
# unteres Bein angehoben unter der Bank, Hüfte hoch, Körper gerade
im,d=base()
d.rectangle([640,600,980,650],outline=EQ,width=12); d.line([(680,650),(680,930)],fill=EQ,width=12); d.line([(940,650),(940,930)],fill=EQ,width=12)
el,sh=(170,915),(200,760)
limb(d,[(330,920),el,sh],NEAR)  # Unterarm flach am Boden, Ellbogen unter der Schulter
hip=(470,705)
limb(d,[sh,hip],BODY,40); head(d,(130,690))
limb(d,[sh,(300,690),hip],FAR,18)  # oberer Arm, Hand an der Hüfte
limb(d,[hip,(680,650),(900,590)],FAR)   # oberes Bein: Knöchel auf der Bank
limb(d,[hip,(670,690),(850,668)],NEAR)  # unteres Bein: angehoben, unter der Bank
im.save('copenhagen.png')

# Einbeiniger Hop: in der Luft, nur das Sprungbein gestreckt nach unten, freies Bein gebeugt vorn, Arme schwingen
im,d=base()
hip,sh=(480,520),(500,300)
limb(d,[hip,sh],BODY,40); head(d,(515,225))
limb(d,[hip,(500,660),(470,800),(510,815)],NEAR)   # Sprungbein, leicht gebeugt, Fuß unter der Hüfte
limb(d,[hip,(600,580),(570,700)],FAR)              # freies Bein: Oberschenkel vorn, Unterschenkel hängt
limb(d,[sh,(610,330),(680,250)],NEAR,18); limb(d,[sh,(420,380),(400,460)],FAR,18)
d.ellipse([440,918,580,942],fill=(215,215,215))     # Schatten: deutlich in der Luft
im.save('hop.png')
