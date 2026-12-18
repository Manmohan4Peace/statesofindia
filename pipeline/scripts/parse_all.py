import re,sys,json,glob,os
YR=re.compile(r'^(\d{4}(?:-\d{2,4})?)$')
SUB=re.compile(r'^\s+\(([A-Z][A-Za-z ]+)\)\s*$')
ROW=re.compile(r'^\s*([A-Za-z&][A-Za-z&\.\-\' ,()]*?[A-Za-z)])\s{2,}(\S.*)$')
def num(v):
    v=v.replace(',','')
    try: return float(v)
    except: return None
def parse(path):
    txt=open(path).read(); out={}
    for page in txt.split('\f'):
        hdr=None; sub=''; triple=False
        for ln in page.split('\n'):
            m=SUB.match(ln)
            if m and not re.search(r'Crore|Lakh|Per|Kms|Years|USD|cent|Number|Kilowatt|₹',ln): sub=m.group(1); continue
            toks=[re.sub(r'\((p|P|RE|BE|A|AE|Q|QE)\)$','',t) for t in ln.split()]
            yrs=[t for t in toks if YR.match(t)]
            if len(yrs)>=1 and len(yrs)>=len(toks)-3 and not ROW.match(ln) or (yrs and ln.strip().startswith('State') ):
                if len(yrs)>=1: hdr=yrs; triple=False
                if not toks or not yrs: pass
                if 'Male' in ln: triple=True
                continue
            if 'Male' in ln and 'Female' in ln: triple=True; continue
            if hdr is None: continue
            m=ROW.match(ln)
            if not m: continue
            name=re.sub(r'\s+',' ',m.group(1)).strip()
            if name.lower().startswith(('note','source')): continue
            vals=m.group(2).split()
            cols=[f'{h}|{g}' for h in hdr for g in ('Male','Female','Total')] if triple else hdr
            if len(vals)==len(cols)+3 and cols and cols[-1]=='2022-23': cols=cols+['2023-24','2024-25','2025-26']
            if len(vals)!=len(cols): continue
            d=out.setdefault(sub,{}).setdefault(name,{})
            for c,v in zip(cols,vals):
                x=num(v)
                if x is not None: d[c]=x
    return out
if __name__=='__main__':
    res={}
    for p in sorted(glob.glob(sys.argv[1]+'/t*.txt')):
        res[os.path.basename(p)[:-4]]=parse(p)
    json.dump(res,open(sys.argv[2],'w'),indent=0)
    for t,v in res.items():
        for s,st in v.items():
            ks=sorted({k for d in st.values() for k in d})
            print(t, repr(s), len(st), ks[-3:] if ks else '')
