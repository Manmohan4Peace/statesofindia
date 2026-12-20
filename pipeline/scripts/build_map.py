"""State shapes for the map.
Outer boundary: Survey of India outline as published by DataMeet (india-soi.geojson, CC BY 4.0), which
shows all of Jammu and Kashmir and Ladakh as in the official map of India.
Internal lines: Census 2011 districts (SHRUG via District Insights) dissolved into today's states and UTs.
Territory in the official outline that the census districts do not cover is assigned to Ladakh
(Gilgit-Baltistan, Aksai Chin) or Jammu and Kashmir (the area south of about 35°N); small edge slivers go
to the state they touch most. Writes simplified SVG paths to site/data/map.json."""
import json,os,math
from shapely.geometry import shape,mapping
from shapely.ops import unary_union
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.path.join(HERE,'..','raw','geo')+'/'; OUT=os.path.join(HERE,'..','..','site','data')+'/'
C2S={'28':'andhra-pradesh','12':'arunachal-pradesh','18':'assam','10':'bihar','22':'chhattisgarh','30':'goa','24':'gujarat','06':'haryana','02':'himachal-pradesh','20':'jharkhand','29':'karnataka','32':'kerala','23':'madhya-pradesh','27':'maharashtra','14':'manipur','17':'meghalaya','15':'mizoram','13':'nagaland','21':'odisha','03':'punjab','08':'rajasthan','11':'sikkim','33':'tamil-nadu','16':'tripura','09':'uttar-pradesh','05':'uttarakhand','19':'west-bengal','35':'andaman-nicobar','04':'chandigarh','07':'delhi','01':'jammu-kashmir','31':'lakshadweep','34':'puducherry','25':'dnh-dd','26':'dnh-dd'}
TG={f'28-{n}' for n in range(532,542)}; LA={'01-003','01-004'}
g=json.load(open(RAW+'geo_districts.json'))
parts={}
for f in g['features']:
    p=f['properties']; i=p['id']
    s='telangana' if i in TG else 'ladakh' if i in LA else C2S[p['pc11_state_id']]
    parts.setdefault(s,[]).append(shape(f['geometry']).buffer(0))
lat0=math.radians(22); W=1000
geoms={s:unary_union(v) for s,v in parts.items()}
from shapely.geometry import box
soi=shape(json.load(open(RAW+'india-soi.geojson'))['features'][0]['geometry']).buffer(0)
res=soi.difference(unary_union(list(geoms.values())))
for p in (list(res.geoms) if hasattr(res,'geoms') else [res]):
    if p.area<1e-5: continue
    b=p.bounds
    if b[3]>34 and b[0]<80.5 and b[1]>32 and p.area>0.03:
        south=p.intersection(box(60,0,100,35.05)); north=p.difference(south)
        if b[0]<77.9 and not south.is_empty: geoms['jammu-kashmir']=geoms['jammu-kashmir'].union(south)
        else: north=p
        geoms['ladakh']=geoms['ladakh'].union(north); continue
    pb=p.buffer(0.02); best=max(geoms,key=lambda k:geoms[k].intersection(pb).area)
    geoms[best]=geoms[best].union(p)
geoms={k:v.intersection(soi).buffer(0) for k,v in geoms.items()}
minx=min(gm.bounds[0] for gm in geoms.values()); maxx=max(gm.bounds[2] for gm in geoms.values())
miny=min(gm.bounds[1] for gm in geoms.values()); maxy=max(gm.bounds[3] for gm in geoms.values())
sx=W/((maxx-minx)*math.cos(lat0)); H=(maxy-miny)*sx
def P(x,y): return ((x-minx)*math.cos(lat0)*sx,(maxy-y)*sx)
def ring(cs):
    pts=[P(x,y) for x,y in cs]; out=[]; last=None
    for x,y in pts:
        q=(round(x,1),round(y,1))
        if q!=last: out.append(q); last=q
    if len(out)<3: return ''
    return 'M'+'L'.join(f'{x:g},{y:g}' for x,y in out)+'Z'
res={}
for s,gm in geoms.items():
    small=gm.area<0.3
    gs=gm.simplify(0.004 if small else 0.02,preserve_topology=True)
    polys=[gs] if gs.geom_type=='Polygon' else list(gs.geoms)
    d=''.join(ring(p.exterior.coords) for p in polys if p.area>(0 if small else 0.002))
    c=gm.representative_point(); cx,cy=P(c.x,c.y)
    b=gm.bounds; x0,y1=P(b[0],b[1]); x1,y0=P(b[2],b[3])
    res[s]=dict(d=d,c=[round(cx),round(cy)],bb=[round(x0),round(y0),round(x1),round(y1)])
json.dump(dict(w=W,h=round(H),proj=dict(minx=minx,maxy=maxy,sx=sx,lat0=22),note='External boundary of India as per the Survey of India (outline from DataMeet, CC BY 4.0). State lines from Census 2011 districts (SHRUG via District Insights, CC BY-NC-SA 4.0), adjusted to today\'s states; they are approximate and not to scale.',states=res),open(OUT+'map.json','w'),separators=(',',':'))
print(len(res),os.path.getsize(OUT+'map.json'),round(H))
