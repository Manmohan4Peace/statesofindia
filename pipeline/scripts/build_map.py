"""Dissolve Census 2011 district polygons (SHRUG via MapTheGap, CC BY-NC-SA 4.0) into today's states and UTs,
then write simplified SVG paths to site/data/map.json."""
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
json.dump(dict(w=W,h=round(H),note='Illustrative. Dissolved from Census 2011 district boundaries (SHRUG, Development Data Lab, via MapTheGap; CC BY-NC-SA 4.0). Not an authoritative depiction of external or internal boundaries.',states=res),open(OUT+'map.json','w'),separators=(',',':'))
print(len(res),os.path.getsize(OUT+'map.json'),round(H))
