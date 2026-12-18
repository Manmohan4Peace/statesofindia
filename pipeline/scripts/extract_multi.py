import json,sys,re,base64,os
src,dstdir=sys.argv[1],sys.argv[2]
raw=open(src).read()
d=json.loads(raw); s=d[0]['text'] if isinstance(d,list) else raw
for m in re.finditer(r'T(\d+):B64:([A-Za-z0-9+/=]+):END',s):
    p=os.path.join(dstdir,f't{int(m.group(1)):03d}.pdf'); open(p,'wb').write(base64.b64decode(m.group(2))); print(p, os.path.getsize(p))
