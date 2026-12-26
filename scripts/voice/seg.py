import sys, numpy as np, soundfile as sf
def segments(path, min_sil=0.30, thr_db=-38):
    x, sr = sf.read(path, always_2d=True); x = x.mean(1)
    hop=int(sr*0.01); n=len(x)//hop
    rms=np.array([np.sqrt(np.mean(x[i*hop:(i+1)*hop]**2))+1e-9 for i in range(n)])
    db=20*np.log10(rms/rms.max())
    voiced=db>thr_db
    segs=[];start=None;sil=0
    for i,v in enumerate(voiced):
        if v:
            if start is None: start=i
            sil=0;end=i
        elif start is not None:
            sil+=1
            if sil*0.01>=min_sil: segs.append((start,end));start=None
    if start is not None: segs.append((start,end))
    segs=[s for s in segs if (s[1]-s[0])*0.01>0.12]
    return x,sr,hop,segs
if __name__=='__main__':
    for p in sys.argv[1:]:
        x,sr,hop,s=segments(p); print(p,len(s),[round((b-a)*0.01,2) for a,b in s])
