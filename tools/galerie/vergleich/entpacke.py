import zipfile,sys,os,re
ziel=os.path.realpath(sys.argv[1]);n=0;ges=0;rest=[];konflikt=[]
for z in sys.argv[2:]:
    with zipfile.ZipFile(z) as f:
        for i in f.infolist():
            if i.is_dir(): continue
            p=os.path.realpath(os.path.join(ziel,i.filename))
            if not p.startswith(ziel+os.sep) or (i.external_attr>>16)&0o170000==0o120000 or not re.search(r'\.(png|jpe?g|webp|md|txt|csv|json)$',i.filename,re.I): rest.append(i.filename); continue
            ges+=i.file_size
            assert i.file_size<20e6 and ges<300e6
            d=f.read(i)
            if os.path.exists(p) and open(p,'rb').read()!=d: konflikt.append(i.filename); continue
            os.makedirs(os.path.dirname(p),exist_ok=True); open(p,'wb').write(d); n+=1
print(n,'Dateien',ges//1000,'KB; ausgelassen:',rest,'Konflikte:',konflikt)
