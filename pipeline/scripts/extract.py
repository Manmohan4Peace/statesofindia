import json,sys,re,base64
src,dst=sys.argv[1],sys.argv[2]
raw=open(src).read()
try:
    d=json.loads(raw); s=d[0]['text'] if isinstance(d,list) else raw
except Exception:
    d=json.loads(raw[:raw.rfind(']')+1]); s=d[0]['text']
m=re.search(r'B64:([A-Za-z0-9+/=]+):END',s)
if m:
    open(dst,'wb').write(base64.b64decode(m.group(1)))
else:
    m=re.search(r'BEGIN(.*?)END',s,re.S); t=m.group(1)
    t=t.encode().decode('unicode_escape') if '\\n' in t else t
    open(dst,'w').write(t)
print(dst)
