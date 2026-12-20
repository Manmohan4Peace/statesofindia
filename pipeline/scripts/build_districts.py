"""Per-state district maps and data for the district explorer: site/data/districts/<state>.json.
Boundaries: Census 2011 districts (SHRUG via District Insights). Data: NFHS-5/4 district fact sheets, NITI MPI,
Economic Census 2013, Mission Antyodaya 2020, Panchayat Advancement Index, night lights, as compiled by
District Insights (CC BY-NC-SA 4.0)."""
import json,os,math
from shapely.geometry import shape
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.path.join(HERE,'..','raw','geo')+'/'; OUT=os.path.join(HERE,'..','..','site','data','districts')+'/'
os.makedirs(OUT,exist_ok=True)
import sys; sys.path.insert(0,HERE)
from build_map_consts import C2S,TG,LA
g=json.load(open(RAW+'geo_districts.json')); dd=json.load(open(RAW+'districts_data.json'))
by={}
for f in g['features']:
    i=f['properties']['id']; s='telangana' if i in TG else 'ladakh' if i in LA else C2S[f['properties']['pc11_state_id']]
    by.setdefault(s,[]).append((i,f['properties']['district_name'],shape(f['geometry']).buffer(0)))
inds=[dict(id=x['id'],label=x['label'],unit=x['unit'],dir=x['dir'],theme=x.get('theme',''),source=x['source'],years=x.get('years',[]),note=x.get('note','')) for x in dd['indicators']]
# Review fixes (18 Dec 2026):
# - Mission Antyodaya irrigated area can pass 100% of net sown area where land is irrigated in more than one season.
#   A share cannot pass 100%, so values are capped at 100 and the note says how many districts were capped.
# - NFHS district sex ratio at birth rests on few births per district and is very noisy: shown as context, not ranked.
CAP={'irrig':100}
for i in inds:
    if i['id']=='irrig':
        n=sum(1 for v in dd['values']['irrig'].values() if v and any(x is not None and x>100 for x in v.values()))
        i['label']='Irrigated share of net sown area'
        i['note']=f'Rural villages only (Mission Antyodaya 2020). In {n} districts the irrigated area reported is larger than the net sown area, because land irrigated in more than one season is counted again; these are shown as 100%.'
    if i['id']=='h4':
        i['dir']=0; i['label']='Sex ratio at birth, last five years (girls per 1,000 boys)'; i['unit']='girls per 1,000 boys'
        i['note']='NFHS district estimates rest on a small number of births and have a large sampling error, so this is shown as context and not ranked as better or worse. The natural ratio is about 943 to 952.'
total=0
for s,lst in by.items():
    minx=min(p.bounds[0] for _,_,p in lst); maxx=max(p.bounds[2] for _,_,p in lst); miny=min(p.bounds[1] for _,_,p in lst); maxy=max(p.bounds[3] for _,_,p in lst)
    c=math.cos(math.radians((miny+maxy)/2)); W=600; sc=W/max((maxx-minx)*c,1e-6)
    H=(maxy-miny)*sc
    if H>700: sc*=700/H; W=(maxx-minx)*c*sc; H=700
    tol=max(maxx-minx,maxy-miny)/400
    P=lambda x,y:(round((x-minx)*c*sc,1),round((maxy-y)*sc,1))
    ds={}
    for i,n,p in lst:
        gs=p.simplify(tol,preserve_topology=True); polys=[gs] if gs.geom_type=='Polygon' else list(gs.geoms)
        d=''
        for q in polys:
            pts=[P(x,y) for x,y in q.exterior.coords]
            if len(pts)>=3: d+='M'+'L'.join(f'{a:g},{b:g}' for a,b in pts)+'Z'
        rp=p.representative_point()
        ds[i]=dict(n=(dd['districts'].get(i,{}).get('n') or n),d=d,c=list(P(rp.x,rp.y)))
    vals={}
    for ind in inds:
        v={}
        for i,_,_ in lst:
            ser=dd['values'][ind['id']].get(i)
            if not ser: continue
            ys=sorted(y for y in ser if ser[y] is not None)
            cap=lambda x: min(x,CAP[ind['id']]) if ind['id'] in CAP else x
            if ys: v[i]=[cap(ser[ys[-1]]),ys[-1]]+([cap(ser[ys[0]]),ys[0]] if len(ys)>1 else [])
        if v: vals[ind['id']]=v
    json.dump(dict(w=round(W),h=round(H),districts=ds,values=vals),open(OUT+s+'.json','w'),separators=(',',':'))
    total+=os.path.getsize(OUT+s+'.json')
# All-India district file, drawn in the projection of site/data/map.json so it sits inside the official outline.
M=json.load(open(OUT+'../map.json'))['proj']; lat0=math.radians(M['lat0'])
PN=lambda x,y:(round((x-M['minx'])*math.cos(lat0)*M['sx']),round((M['maxy']-y)*M['sx']))
nat=dict(districts={},values={})
for s,lst in by.items():
    for i,n,p in lst:
        gs=p.simplify(0.016,preserve_topology=True); polys=[gs] if gs.geom_type=='Polygon' else list(gs.geoms)
        d=''
        for q in polys:
            pts=[]
            for x,y in q.exterior.coords:
                pt=PN(x,y)
                if not pts or pt!=pts[-1]: pts.append(pt)
            if len(pts)>=3: d+='M'+'L'.join(f'{a:g},{b:g}' for a,b in pts)+'Z'
        nat['districts'][i]=dict(n=(dd['districts'].get(i,{}).get('n') or n),s=s,d=d)
    for ind in inds:
        for i,_,_ in lst:
            ser=dd['values'][ind['id']].get(i)
            if not ser: continue
            ys=sorted(y for y in ser if ser[y] is not None)
            cap=lambda x: min(x,CAP[ind['id']]) if ind['id'] in CAP else x
            r=lambda x: round(x,1) if abs(x)<1000 else round(x)
            if ys: nat['values'].setdefault(ind['id'],{})[i]=[r(cap(ser[ys[-1]])),int(ys[-1])]+([r(cap(ser[ys[0]])),int(ys[0])] if len(ys)>1 else [])
json.dump(nat,open(OUT+'all.json','w'),separators=(',',':'))
json.dump({i:[x['n'],x['s']] for i,x in nat['districts'].items()},open(OUT+'names.json','w'),separators=(',',':'),ensure_ascii=False)
print('all.json',os.path.getsize(OUT+'all.json')//1024,'KB')
json.dump(dict(indicators=inds,note='District boundaries are Census 2011 (640 districts); districts created since are inside their parent district. Data compiled by District Insights from NFHS, NITI Aayog, Economic Census, Mission Antyodaya and the Panchayat Advancement Index (CC BY-NC-SA 4.0).',sources=[[x['name'],x.get('original_url','')] for x in dd['sources'] if x.get('source_id') in ('nfhs','niti_mpi','ec','ma','pai','dmsp','boundaries')]),open(OUT+'index.json','w'),separators=(',',':'))
print(len(by),'states',total//1024,'KB')
