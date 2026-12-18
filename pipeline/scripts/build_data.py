import json,re,collections
import os
HERE=os.path.dirname(os.path.abspath(__file__)); RAW=os.path.join(HERE,'..','raw')+'/'; OUT=os.path.join(HERE,'..','..','site','data')+'/'
W=RAW
STATES=[ # slug, name, type, group
('andhra-pradesh','Andhra Pradesh','State','Large'),('arunachal-pradesh','Arunachal Pradesh','State','North East'),
('assam','Assam','State','North East'),('bihar','Bihar','State','Large'),('chhattisgarh','Chhattisgarh','State','Large'),
('goa','Goa','State','Small and hill'),('gujarat','Gujarat','State','Large'),('haryana','Haryana','State','Large'),
('himachal-pradesh','Himachal Pradesh','State','Small and hill'),('jharkhand','Jharkhand','State','Large'),
('karnataka','Karnataka','State','Large'),('kerala','Kerala','State','Large'),('madhya-pradesh','Madhya Pradesh','State','Large'),
('maharashtra','Maharashtra','State','Large'),('manipur','Manipur','State','North East'),('meghalaya','Meghalaya','State','North East'),
('mizoram','Mizoram','State','North East'),('nagaland','Nagaland','State','North East'),('odisha','Odisha','State','Large'),
('punjab','Punjab','State','Large'),('rajasthan','Rajasthan','State','Large'),('sikkim','Sikkim','State','North East'),
('tamil-nadu','Tamil Nadu','State','Large'),('telangana','Telangana','State','Large'),('tripura','Tripura','State','North East'),
('uttar-pradesh','Uttar Pradesh','State','Large'),('uttarakhand','Uttarakhand','State','Small and hill'),('west-bengal','West Bengal','State','Large'),
('andaman-nicobar','Andaman and Nicobar Islands','Union Territory','Union Territory'),('chandigarh','Chandigarh','Union Territory','Union Territory'),
('dnh-dd','Dadra and Nagar Haveli and Daman and Diu','Union Territory','Union Territory'),('delhi','Delhi','Union Territory','Union Territory'),
('jammu-kashmir','Jammu and Kashmir','Union Territory','Union Territory'),('ladakh','Ladakh','Union Territory','Union Territory'),
('lakshadweep','Lakshadweep','Union Territory','Union Territory'),('puducherry','Puducherry','Union Territory','Union Territory')]
BYNAME={n.lower():s for s,n,_,_ in STATES}
ALIAS={'andaman & nicobar islands':'andaman-nicobar','andaman & nicobar island':'andaman-nicobar','jammu & kashmir':'jammu-kashmir',
'nct delhi':'delhi','new delhi':'delhi','dadra and nagar haveli and daman and diu':'dnh-dd','dadra & nagar haveli and':'dnh-dd',
'dadra & nagar haveli & daman & diu':'dnh-dd','dadra and nagar haveli, daman and diu':'dnh-dd','all india':'india','india':'india'}
def slug(name):
    n=name.lower().strip().lstrip('.').strip()
    return ALIAS.get(n) or BYNAME.get(n)
rbi=json.load(open(W+'rbi.json'))
def series(t,subs=('', 'Current Prices','Constant Prices')):
    out={}
    for s in subs:
        for name,d in rbi.get(t,{}).get(s,{}).items():
            k=slug(name)
            if k: out.setdefault(k,{}).update(d)
    return out
IND=[]; VAL={}; SER={}
SRC={
 'rbi':('RBI, Handbook of Statistics on Indian States 2025-26 (published 30 Nov 2026)','https://www.rbi.org.in/Scripts/AnnualPublications.aspx?head=Handbook%20of%20Statistics%20on%20Indian%20States'),
 'nfhs5':('NFHS-5 (2019-21), MoHFW and IIPS, state estimates via the DHS Program API','https://api.dhsprogram.com/rest/dhs/data?surveyIds=IA2020DHS&breakdown=subnational'),
 'census':('Census of India 2011, Primary Census Abstract, summed from district data harmonised by SHRUG (Development Data Lab)','https://www.devdatalab.org/shrug_download/'),
}
def add(id,label,pillar,sector,unit,dir,src,year,vals,ser=None,note='',grade='A',origin='',core=False,fmt=1):
    vals={k:v for k,v in vals.items() if v is not None}
    india=vals.pop('india',None)
    IND.append(dict(id=id,label=label,pillar=pillar,sector=sector,unit=unit,dir=dir,source=SRC[src][0],url=SRC[src][1],year=year,note=note,grade=grade,origin=origin,core=core,india=india,dp=fmt))
    VAL[id]=vals
    if ser: SER[id]={k:v for k,v in ser.items() if k!='india' or True}
def latest(ser,yr): return {k:d.get(yr) for k,d in ser.items()}
def r(x,n=1): return None if x is None else round(x,n)
# ---------- Economy
pc=series('t019'); pcc=series('t020'); nsdp=series('t023'); gsdp=series('t021'); gsdpk=series('t022'); gsva=series('t025')
agri=series('t029'); mfg=series('t033'); svc=series('t049')
Y='2024-25'
def pick(ser,yrs=('2024-25','2023-24')):
    out={}; yr={}
    for k,d in ser.items():
        for y in yrs:
            if d.get(y) is not None: out[k]=d[y]; yr[k]=y; break
    return out,yr
v,yr=pick(pc)
add('pcnsdp','Per capita income (per capita NSDP, current prices)','Economy','Growth and structure','₹',1,'rbi','2024-25',v,
    {k:{y:x for y,x in d.items() if y>='2011-12'} for k,d in pc.items()},note='Latest year is 2024-25; a few states have 2023-24 as their latest. Source data: MoSPI (NSO).',origin='National Statistics Office, MoSPI',core=True,fmt=0)
v,_=pick(pcc)
add('pcnsdp_k','Per capita income at constant 2011-12 prices','Economy','Growth and structure','₹',1,'rbi','2024-25',v,
    {k:{y:x for y,x in d.items() if y>='2011-12'} for k,d in pcc.items()},note='Removes inflation, so years can be compared. Used to say how many years one state is behind another.',origin='National Statistics Office, MoSPI',fmt=0)
# population implied
pop={}
for k in pc:
    for y in ('2024-25','2023-24'):
        if nsdp.get(k,{}).get(y) and pc[k].get(y): pop[k]=nsdp[k][y]*1e5/pc[k][y]; break
add('pop','Population (implied by MoSPI per capita income estimates)','People','Population','million',0,'rbi','2024-25',{k:r(v/1e6,2) for k,v in pop.items()},
    note='Net State Domestic Product divided by per capita NSDP, both from MoSPI via the RBI Handbook. Close to RGI projections, not a census count.',grade='C',fmt=2)
# growth: real GSDP CAGR 5 years
g={}; g1={}
for k,d in gsdpk.items():
    ys=sorted(y for y in d if re.match(r'\d{4}-\d{2}$',y))
    end='2024-25' if '2024-25' in d else ('2023-24' if '2023-24' in d else None)
    if end:
        s=f'{int(end[:4])-5}-{str(int(end[:4])-4)[2:]}'
        if d.get(s): g[k]=r(((d[end]/d[s])**(1/5)-1)*100)
        p=f'{int(end[:4])-1}-{end[2:4]}'
        if d.get(p): g1[k]=r((d[end]/d[p]-1)*100)
add('gsdp_cagr','Real GSDP growth, average a year over 5 years','Economy','Growth and structure','%',1,'rbi','2019-20 to 2024-25',g,
    note='Compound annual growth of GSDP at constant (2011-12) prices. Covers the Covid dip of 2020-21.',origin='MoSPI',core=False)
add('gsdp_g1','Real GSDP growth, latest year','Economy','Growth and structure','%',1,'rbi','2024-25',g1,origin='MoSPI')
v,_=pick(gsdp); add('gsdp','Size of the economy (GSDP, current prices)','Economy','Growth and structure','₹ lakh crore',0,'rbi','2024-25',{k:r(x/1e7,2) for k,x in v.items()},{k:{y:r(x/1e7,2) for y,x in d.items() if x and y>='2011-12'} for k,d in gsdp.items()},origin='MoSPI',fmt=2)
def share(num):
    out={}
    for k in num:
        for y in ('2024-25','2023-24'):
            if num[k].get(y) and gsva.get(k,{}).get(y): out[k]=r(num[k][y]/gsva[k][y]*100); break
    return out
add('agri_share','Agriculture share of the economy (GSVA)','Economy','Agriculture and allied','% of GSVA',0,'rbi','2024-25',share(agri),note='Agriculture, forestry and fishing. A falling share usually signals structural change.',origin='MoSPI')
add('mfg_share','Manufacturing share of the economy (GSVA)','Economy','Industry and enterprise','% of GSVA',1,'rbi','2024-25',share(mfg),origin='MoSPI',core=True)
add('svc_share','Services share of the economy (GSVA)','Economy','Growth and structure','% of GSVA',0,'rbi','2024-25',share(svc),origin='MoSPI')
ex=series('t177'); v,_=pick(ex,('2025-26','2024-25'))
add('exports','Merchandise exports','Economy','Industry and enterprise','US$ billion',1,'rbi','2025-26',{k:r(x/1000,2) for k,x in v.items()},{k:{y:r(x/1000,2) for y,x in d.items() if x} for k,d in ex.items()},note='By state of origin of goods. Services exports are not split by state.',origin='DGCI&S, Ministry of Commerce',core=True,fmt=2)
# unemployment
for sub,id,lab in (('Rural Overall','ur_rural','Unemployment rate, rural'),('Urban Overall','ur_urban','Unemployment rate, urban'),('Urban Female','ur_urban_f','Unemployment rate, urban women')):
    sr={}
    for name,d in rbi[('t008' if 'Rural' in sub else 't009')][sub].items():
        k=slug(name)
        if k: sr[k]=d
    add(id,lab+' (age 15+, usual status)','Economy','Jobs and livelihoods','%',-1,'rbi','2025',{k:r(d.get('2025')/10) if d.get('2025') is not None else None for k,d in sr.items()},{k:{y:r(x/10) for y,x in d.items() if x is not None} for k,d in sr.items()},
        note='PLFS, calendar year 2025. Small states have small samples, so year-to-year swings are large.',grade='B',origin='Periodic Labour Force Survey, MoSPI',core=(id=='ur_urban'))
# power
pw=series('t134'); v,_=pick(pw,('2024-25','2023-24'))
add('power_pc','Electricity available per person','Infrastructure and environment','Infrastructure','kWh a year',1,'rbi','2024-25',v,{k:{y:x for y,x in d.items() if x} for k,d in pw.items()},origin='Central Electricity Authority',core=True,fmt=0)
# rail / roads per million
rail=series('t141'); v={k:d.get('2025') or d.get('2024') for k,d in rail.items()}
add('rail','Railway route length per million people','Infrastructure and environment','Infrastructure','km per million',1,'rbi','2025',{k:r(x/(pop[k]/1e6)) for k,x in v.items() if x and k in pop},
    note='Route km at end-March 2025 divided by 2024-25 population.',origin='Ministry of Railways',core=True)
rd=series('t142'); v={k:d.get('2022') for k,d in rd.items()}
add('roads','Road length per 1,000 people','Infrastructure and environment','Infrastructure','km per 1,000',1,'rbi','2022',{k:r(x/(pop[k]/1e3),2) for k,x in v.items() if x and k in pop},
    note='All roads at end-March 2022 divided by 2024-25 population, so slightly understated.',origin='MoRTH, Basic Road Statistics',core=True,fmt=2)
bk=series('t148'); v={k:d.get('2026') for k,d in bk.items()}
add('banks','Bank branches per 100,000 people','Economy','Finance and inclusion','per 100,000',1,'rbi','March 2026',{k:r(x/(pop[k]/1e5)) for k,x in v.items() if x and k in pop},
    note='Offices of scheduled commercial banks at end-March 2026, divided by 2024-25 population.',origin='RBI, Banking Statistics',core=True)
# fiscal
FSER={}
def fis(t):
    s=series(t); out={}; ser={}
    for k,d in s.items():
        if d.get('2024-25') is not None and gsdp.get(k,{}).get('2024-25'): out[k]=r(d['2024-25']/(gsdp[k]['2024-25']/100)*100,2)
        ser[k]={y:r(x/(gsdp[k][y]/100)*100,2) for y,x in d.items() if x and gsdp.get(k,{}).get(y) and y>='2011-12' and y<='2024-25'}
    FSER[t]=ser
    return out
fd=fis('t160'); add('fd','Fiscal deficit','Governance, fiscal and political','Fiscal health','% of GSDP',-1,'rbi','2024-25 (revised estimates)',fd,FSER['t160'],note='Gross fiscal deficit, 2024-25 revised estimates, over GSDP at current prices.',origin='RBI, State Finances: A Study of Budgets',core=True,fmt=1)
add('otr','Own tax revenue','Governance, fiscal and political','Fiscal health','% of GSDP',1,'rbi','2024-25 (RE)',fis('t164'),FSER['t164'],origin='RBI, State Finances: A Study of Budgets')
add('interest','Interest payments','Governance, fiscal and political','Fiscal health','% of GSDP',-1,'rbi','2024-25 (RE)',fis('t166'),FSER['t166'],origin='RBI, State Finances: A Study of Budgets')
add('capex','Capital expenditure','Governance, fiscal and political','Fiscal health','% of GSDP',1,'rbi','2024-25 (RE)',fis('t169'),FSER['t169'],origin='RBI, State Finances: A Study of Budgets',core=True)
ss=series('t171'); add('social_pc','Social sector spending per person','Governance, fiscal and political','Fiscal health','₹',1,'rbi','2024-25 (RE)',
    {k:r(d['2024-25']*1e7/pop[k],0) for k,d in ss.items() if d.get('2024-25') and k in pop},note='Education, health, water, housing, welfare and related spending by the state government, divided by population.',origin='RBI, State Finances: A Study of Budgets',fmt=0)
# debt: parse t172 2025 concld page
txt=open(W+'rbi_text/t172.txt').read().split('\f'); debt={}
for pg in txt:
    if 'OUTSTANDING LIABILITIES - 2025 (Concld.)' in pg:
        for ln in pg.split('\n'):
            m=re.match(r'^\s*([A-Za-z&][A-Za-z&\. ]*?[a-z])\s{2,}(.*)$',ln)
            if m and slug(m.group(1)):
                vals=m.group(2).split()
                try: debt[slug(m.group(1))]=float(vals[-1].replace(',',''))
                except: pass
add('debt','Outstanding liabilities (debt)','Governance, fiscal and political','Fiscal health','% of GSDP',-1,'rbi','End-March 2025',
    {k:r(x/(gsdp[k]['2024-25']/100)*100) for k,x in debt.items() if gsdp.get(k,{}).get('2024-25')},note='Total outstanding liabilities of the state government at end-March 2025 over 2024-25 GSDP.',origin='RBI, State Finances: A Study of Budgets',core=True)
# ---------- People: SRS
imr=series('t004'); add('imr','Infant mortality rate','People','Health and nutrition','per 1,000 live births',-1,'rbi','2024',latest(imr,'2024'),
    {k:{y:x for y,x in d.items() if y>='2005'} for k,d in imr.items()},origin='Sample Registration System, RGI',core=True,fmt=0)
mmr=series('t005'); add('mmr','Maternal mortality ratio','People','Health and nutrition','per 100,000 live births',-1,'rbi','2022-24',latest(mmr,'2022-24'),mmr,
    note='Published for 19 larger states only; the rest are pooled by SRS as "Others" and are not shown as their own figure.',origin='Sample Registration System, RGI',core=True,fmt=0)
tfr=series('t006'); add('tfr','Total fertility rate','People','Population','births per woman',0,'rbi','2024',latest(tfr,'2024'),tfr,note='2.1 is the replacement level.',origin='Sample Registration System, RGI')
le={}; lef={}
for name,d in rbi['t007'][''].items():
    k=slug(name)
    if k: le[k]=d.get('2020-24|Total'); lef[k]=d.get('2020-24|Female')
add('le','Life expectancy at birth','People','Health and nutrition','years',1,'rbi','2020-24',le,origin='SRS abridged life tables, RGI',core=True)
# MPI
mpi={}; mpi4={}
for ln in open(W+'rbi_text/t010.txt'):
    m=re.match(r'^\s*([A-Za-z&][A-Za-z& \.]*?[a-zA-Z])\s{2,}([\d\.\s]+)$',ln.rstrip())
    if m and slug(m.group(1)):
        v=m.group(2).split()
        if len(v)==6: mpi[slug(m.group(1))]=float(v[3]); mpi4[slug(m.group(1))]=float(v[0])
add('mpi','Multidimensionally poor population','People','Poverty and living standards','% of people',-1,'rbi','2019-21',mpi,{k:{'2015-16':mpi4.get(k),'2019-21':mpi.get(k)} for k in mpi},
    note='NITI Aayog National Multidimensional Poverty Index, built from NFHS-5.',origin='NITI Aayog',core=True,grade='B')
# GER
ger={}; gerf={}
for ln in open(W+'rbi_text/t001.txt'):
    m=re.match(r'^\s*([A-Za-z&][A-Za-z& \.]*?[a-zA-Z])\s{2,}([\d\.\s]+)$',ln.rstrip())
    if m and slug(m.group(1)):
        v=m.group(2).split()
        if len(v)==12: ger[slug(m.group(1))]=float(v[11]); gerf[slug(m.group(1))]=float(v[10])
add('ger_sec','Gross enrolment ratio, secondary (classes 9 to 12)','People','Education and skills','%',1,'rbi','2025-26',ger,origin='UDISE+, Ministry of Education',core=True)
add('ger_sec_f','Gross enrolment ratio, secondary, girls','People','Education and skills','%',1,'rbi','2025-26',gerf,origin='UDISE+, Ministry of Education',core=True)
sdg=series('t106'); add('sdg','SDG India Index score','Governance, fiscal and political','Governance and politics','score out of 100',1,'rbi','2023-24',latest(sdg,'2023'),sdg,origin='NITI Aayog, SDG India Index',grade='C',note='Composite index; shown as a cross-check, not as an underlying indicator.')
# ---------- NFHS via DHS
dhs=collections.defaultdict(dict)
for ln in open(W+'dhs.txt'):
    p=ln.rstrip('\n').split('|')
    if len(p)<4: continue
    yr,ind,lab,val=p[0],p[1],p[2],p[3].split('#')[0]
    k=slug(lab)
    if not k: continue
    try: dhs[(yr,ind)][k]=float(val)
    except: pass
lno=collections.defaultdict(dict)
for ln in open(W+'lno.txt'):
    p=ln.rstrip('\n').split('|')
    if len(p)<4: continue
    k=slug(p[2])
    if k: lno[(p[0],p[1])][k]=round(100-float(p[3].split('#')[0]),1)
def nf(id,ind,label,sector,dir,core=False,note='',pillar='People',unit='%',src=None):
    a=src[('2020',ind)] if src else dhs[('2020',ind)]; b=src[('2015',ind)] if src else dhs[('2015',ind)]
    ser={k:{'2015-16':b.get(k),'2019-21':v} for k,v in a.items()}
    add(id,label,pillar,sector,unit,dir,'nfhs5','2019-21',dict(a),ser,note=note,grade='B',origin='National Family Health Survey, MoHFW and IIPS',core=core)
nf('stunting','CN_NUTS_C_HA2','Children under 5 who are stunted','Health and nutrition',-1,True)
nf('anaemia_w','AN_ANEM_W_ANY','Women 15-49 who are anaemic','Health and nutrition',-1)
nf('inst_birth','RH_DELP_C_DHF','Births in a health facility','Health and nutrition',1,note='Births in the 2 years before the survey.')
nf('w_sec','ED_EDUC_W_SEH','Women 15-49 with secondary or higher education','Education and skills',1,True)
nf('m_sec','ED_EDUC_M_SEH','Men 15-49 with secondary or higher education','Education and skills',1)
nf('w_yrs','ED_EDUC_W_MYR','Median years of schooling, women 15-49','Education and skills',1,True,unit='years')
nf('m_yrs','ED_EDUC_M_MYR','Median years of schooling, men 15-49','Education and skills',1,True,unit='years')
nf('w_land','WE_OWNA_W_LNO','Women 15-49 who own land, alone or jointly','Gender and social inclusion',1,True,src=lno)
nf('m_land','WE_OWNA_M_LNO','Men 15-49 who own land, alone or jointly','Gender and social inclusion',1,True,src=lno)
nf('w_mobile','CO_MOBB_W_MOB','Women 15-49 who own a mobile phone','Gender and social inclusion',1,True,note='NFHS-4 did not ask this question.')
nf('w_bank','CO_MOBB_W_BNK','Women 15-49 with a bank account they use','Gender and social inclusion',1)
nf('child_marriage','MA_MBAY_W_B18','Women 20-24 married before age 18','Gender and social inclusion',-1)
nf('spousal_v','DV_SPVL_W_POS','Ever-married women who faced physical or sexual violence by a husband','Gender and social inclusion',-1)
nf('hh_elec','HC_ELEC_H_ELC','Households with electricity','Poverty and living standards',1,True,pillar='People')
nf('hh_fuel','HC_CKFL_H_CLN','Households using clean cooking fuel','Poverty and living standards',1)
nf('hh_san','WS_TLET_H_IMP','Households with an improved toilet','Poverty and living standards',1)
# census urban
cen=json.load(open(W+'census2011_states.json')); code2slug={'28':'andhra-pradesh','12':'arunachal-pradesh','18':'assam','10':'bihar','22':'chhattisgarh','30':'goa','24':'gujarat','06':'haryana','02':'himachal-pradesh','20':'jharkhand','29':'karnataka','32':'kerala','23':'madhya-pradesh','27':'maharashtra','14':'manipur','17':'meghalaya','15':'mizoram','13':'nagaland','21':'odisha','03':'punjab','08':'rajasthan','11':'sikkim','33':'tamil-nadu','TG':'telangana','16':'tripura','09':'uttar-pradesh','05':'uttarakhand','35':'andaman-nicobar','04':'chandigarh','07':'delhi','01':'jammu-kashmir','LA':'ladakh','31':'lakshadweep','34':'puducherry'}
add('urban','Urban share of population','People','Population','%',0,'census','2011',{code2slug[c]:v['urban'] for c,v in cen.items() if c in code2slug},
    note='Census 2011 is the latest full count. Andhra Pradesh and Telangana are split by 2011 district lines. West Bengal is not shown until its district files are complete. Dadra and Nagar Haveli and Daman and Diu were separate in 2011.',origin='Office of the Registrar General and Census Commissioner',core=True)
exec(open(os.path.join(HERE,'build_more.py')).read())
json.dump(dict(generated='2026-12-18',states=[dict(slug=s,name=n,type=t,group=g) for s,n,t,g in STATES],sectors=SECTORS,gaps=GAPS,regions=REG,rvalues=RVAL,rseries=RSER,indicators=IND,values=VAL,series=SER,profile=PROFILE),open(OUT+'states.json','w'),separators=(',',':'))
print(len(IND),'indicators')
for i in IND: print(i['id'], len(VAL[i['id']]), i['india'], list(VAL[i['id']].items())[:2])
import csv
NAME={s:n for s,n,_,_ in STATES}
with open(OUT+'states.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow(['state','state_slug','indicator_id','indicator','pillar','sector','value','unit','year','direction','grade','source','original_producer','source_url'])
    for i in IND:
        for k,v in sorted(VAL[i['id']].items()):
            w.writerow([NAME[k],k,i['id'],i['label'],i['pillar'],i['sector'],v,i['unit'],i['year'],{1:'higher is better',-1:'lower is better',0:'neutral'}[i['dir']],i['grade'],i['source'],i['origin'],i['url']])
        if i['india'] is not None:
            w.writerow(['India','india',i['id'],i['label'],i['pillar'],i['sector'],i['india'],i['unit'],i['year'],{1:'higher is better',-1:'lower is better',0:'neutral'}[i['dir']],i['grade'],i['source'],i['origin'],i['url']])
