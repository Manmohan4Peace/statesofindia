"""Per-state district maps and data for the district explorer: site/data/districts/<state>.json.
Boundaries: Census 2011 districts (SHRUG via MapTheGap). Data: NFHS-5/4 district fact sheets, NITI MPI,
Economic Census 2013, Mission Antyodaya 2020, Panchayat Advancement Index, night lights, as compiled by
MapTheGap (CC BY-NC-SA 4.0)."""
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
inds=[dict(id=x['id'],label=x['label'],unit=x['unit'],dir=x['dir'],theme=x.get('theme',''),source=x['source'],years=x.get('years',[])) for x in dd['indicators']]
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
            if ys: v[i]=[ser[ys[-1]],ys[-1]]+([ser[ys[0]],ys[0]] if len(ys)>1 else [])
        if v: vals[ind['id']]=v
    json.dump(dict(w=round(W),h=round(H),districts=ds,values=vals),open(OUT+s+'.json','w'),separators=(',',':'))
    total+=os.path.getsize(OUT+s+'.json')
json.dump(dict(indicators=inds,note='District boundaries are Census 2011 (640 districts); districts created since are inside their parent district. Data compiled by MapTheGap from NFHS, NITI Aayog, Economic Census, Mission Antyodaya and the Panchayat Advancement Index (CC BY-NC-SA 4.0).',sources=[[x['name'],x.get('original_url','')] for x in dd['sources'] if x.get('source_id') in ('nfhs','niti_mpi','ec','ma','pai','dmsp','boundaries')]),open(OUT+'index.json','w'),separators=(',',':'))
print(len(by),'states',total//1024,'KB')
