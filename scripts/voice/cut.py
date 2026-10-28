import sys, os, io, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from seg import segments
exec(open('phrases.py').read())
IDS=list(P.keys())
OUT=sys.argv[1]
def write(seg,sr,path):
    y=resample_poly(seg,22050,sr) if sr!=22050 else seg
    rms=np.sqrt(np.mean(y**2))+1e-9
    y=y*(10**(-16/20)/rms)          # gleiche Lautheit (RMS -16 dBFS)
    pk=np.abs(y).max()
    if pk>0.89: y=y*0.89/pk         # Spitzen unter -1 dBFS
    n=int(0.01*22050); y[:n]*=np.linspace(0,1,n); y[-n:]*=np.linspace(1,0,n)
    os.makedirs(os.path.dirname(path),exist_ok=True)
    sf.write(path,y.astype(np.float32),22050,format='MP3',compression_level=0.8)
bad=[]
for g in 'fm':
    for l in L:
        for kind,names in (('ph',IDS),('num',['_lead']+[f'n{i}' for i in NUMS])):
            p=f'raw/{g}_{l}_{kind}.mp3'
            if not os.path.exists(p): bad.append(p+' fehlt'); continue
            for ms,th in ((0.3,-38),(0.25,-38),(0.3,-34),(0.2,-38),(0.35,-38),(0.4,-38),(0.2,-34)):
                x,sr,hop,s=segments(p,ms,th)
                if len(s)==len(names): break
            if len(s)!=len(names): bad.append(f'{p}: {len(s)} statt {len(names)}'); continue
            for (a,b),name in zip(s,names):
                if name=='_lead': continue
                seg=x[max(0,a*hop-int(0.03*sr)):min(len(x),(b+1)*hop+int(0.06*sr))]
                write(seg,sr,f'{OUT}/{l}/{g}/{name}.mp3')
print('\n'.join(bad) or 'alles geschnitten')
