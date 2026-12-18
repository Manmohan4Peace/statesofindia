# Round 2 indicators, run from build_data.py (shares its namespace).
SRC['ncrb']=('NCRB, Crime in India 2023, state table as compiled on Wikipedia (List of states and union territories of India by crime rate)','https://en.wikipedia.org/wiki/List_of_states_and_union_territories_of_India_by_crime_rate')
SRC['rbi2']=SRC['rbi']
def yrs(d,lo='2011-12'): return {y:x for y,x in d.items() if x is not None and y>=lo}
# population series (implied)
popser={}
for k in pc:
    for y,v in pc[k].items():
        if v and nsdp.get(k,{}).get(y) and y>='2011-12': popser.setdefault(k,{})[y]=round(nsdp[k][y]*1e5/v/1e6,2)
SER['pop']=popser
# Agriculture
gsa=series('t053',('Thousand Hectares',)); gia=series('t055',('Thousand Hectares',))
irr={}; irrs={}
for k in gsa:
    for y,v in gsa[k].items():
        if v and gia.get(k,{}).get(y) is not None: irrs.setdefault(k,{})[y]=r(gia[k][y]/v*100)
    for y in ('2024-25','2023-24','2022-23'):
        if irrs.get(k,{}).get(y) is not None: irr[k]=irrs[k][y]; break
add('irrigation','Share of cropped area that is irrigated','Economy','Agriculture','% of gross cropped area',1,'rbi','2024-25',irr,{k:yrs(d,'2005-06') for k,d in irrs.items()},
    note='Gross irrigated area over gross cropped area. Latest year is 2024-25 for most states.',origin='Ministry of Agriculture and Farmers Welfare',grade='A')
fy=series('t084'); v,_=pick(fy,('2025-26','2024-25','2023-24'))
add('food_yield','Foodgrain yield','Economy','Agriculture','kg per hectare',1,'rbi','2025-26',v,{k:yrs(d,'2005-06') for k,d in fy.items()},
    note='Latest year is 2025-26 (advance estimates where marked by the source).',origin='Ministry of Agriculture and Farmers Welfare',fmt=0)
mk=series('t091',('Thousand Tonnes',)); milk={}
for k,d in mk.items():
    if d.get('2024-25') and k in pop: milk[k]=r(d['2024-25']*1e6/pop[k]/365*1000,0)
add('milk_pc','Milk produced per person per day','Economy','Agriculture','grams',1,'rbi','2024-25',milk,
    note='Milk production in 2024-25 divided by population and 365 days.',origin='Department of Animal Husbandry and Dairying',grade='C',fmt=0)
# Jobs: rural wages
for t,id,lab in (('t113','wage_agri','Daily wage, rural men, farm labour'),('t115','wage_nonagri','Daily wage, rural men, non-farm labour')):
    w=series(t); v,_=pick(w,('2025-26','2024-25'))
    add(id,lab,'Economy','Jobs','₹ a day',1,'rbi','2025-26',v,{k:yrs(d,'2015-16') for k,d in w.items()},
        note='Average of monthly rates, Labour Bureau. Covers 20 larger states only.',origin='Labour Bureau, Ministry of Labour',fmt=0)
# Prices
cpi=series('t108'); v,_=pick(cpi,('2025-26',))
add('cpi','Inflation (consumer prices, general)','Economy','Economy and growth','% a year',-1,'rbi','2025-26',v,{k:yrs(d,'2015-16') for k,d in cpi.items()},
    note='Average CPI inflation over the year. Very low or negative values are not always good news for farm incomes.',origin='MoSPI')
# Banking
cd=series('t149'); v={k:d.get('2026') for k,d in cd.items()}
add('cd_ratio','Credit-deposit ratio of banks','Economy','Banking and finance','%',1,'rbi','March 2026',v,{k:{y:x for y,x in d.items() if x and y>='2011'} for k,d in cd.items()},
    note='Credit by place of sanction over deposits. A low ratio means local savings are lent elsewhere.',origin='RBI, Banking Statistics')
cr=series('t152'); v={k:r(d['2026']*1e7/pop[k],0) for k,d in cr.items() if d.get('2026') and k in pop}
add('credit_pc','Bank credit per person','Economy','Banking and finance','₹',1,'rbi','March 2026',v,
    note='Outstanding credit of scheduled commercial banks at end-March 2026 over 2024-25 population.',origin='RBI, Banking Statistics',grade='C',fmt=0)
# Demography
br=series('t002'); add('birth_rate','Birth rate','People','Population','per 1,000 people',0,'rbi','2024',latest(br,'2024'),{k:{y:x for y,x in d.items() if y>='2005'} for k,d in br.items()},origin='Sample Registration System, RGI')
# Environment: forest cover change
fc=series('t099',('Square Kilometre',)); fchg={}
for k,d in fc.items():
    if d.get('2023') and d.get('2013'): fchg[k]=r((d['2023']/d['2013']-1)*100)
add('forest_chg','Change in forest cover, 2013 to 2023','Infrastructure and environment','Environment','%',1,'rbi','2013 to 2023',fchg,{k:{y:x for y,x in d.items() if x and y>='2005'} for k,d in fc.items()},
    note='Forest Survey of India, State of Forest Report. Series shows forest cover in square kilometres.',origin='Forest Survey of India')
# Government budget: revenue spending per person
re_=series('t162'); add('revexp_pc','State government revenue spending per person','Governance, fiscal and political','Government budget','₹',0,'rbi','2024-25 (RE)',
    {k:r(d['2024-25']*1e7/pop[k],0) for k,d in re_.items() if d.get('2024-25') and k in pop},note='Revenue expenditure in 2024-25 (revised estimates) over population.',origin='RBI, State Finances: A Study of Budgets',grade='C',fmt=0)
# Crime, NCRB 2023
crime={}
NAMEFIX={'a&n islands':'andaman-nicobar','d&n haveli and daman & diu':'dnh-dd'}
for ln in open(W+'ncrb2023.tsv'):
    p=ln.rstrip('\n').split('\t')
    if len(p)<10 or p[0].startswith('State'): continue
    k=NAMEFIX.get(p[0].strip().lower()) or slug(p[0])
    if k: crime[k]=[float(x) if x.replace('.','').isdigit() else None for x in p[1:]]
cnote='NCRB counts crimes that are registered. States where more people report crimes, or police register them freely (Kerala, Delhi), look worse on this measure.'
add('crime_rate','Crimes registered per 100,000 people (IPC and special laws)','Governance, fiscal and political','Crime and justice','per 100,000',0,'ncrb','2023',{k:v[1] for k,v in crime.items()},note=cnote,origin='National Crime Records Bureau',grade='C')
add('violent_crime','Violent crimes per 100,000 people','Governance, fiscal and political','Crime and justice','per 100,000',-1,'ncrb','2023',{k:v[4] for k,v in crime.items()},note='Includes murder, attempt to murder, kidnapping, rioting, robbery and similar. '+cnote,origin='National Crime Records Bureau',grade='C')
add('murder','Murders per 100,000 people','Governance, fiscal and political','Crime and justice','per 100,000',-1,'ncrb','2023',{k:v[5] for k,v in crime.items()},origin='National Crime Records Bureau',grade='C')
add('chargesheet','Charge-sheeting rate','Governance, fiscal and political','Crime and justice','%',1,'ncrb','2023',{k:v[2] for k,v in crime.items()},note='Share of cases disposed of by police in which a charge-sheet was filed.',origin='National Crime Records Bureau',grade='C')
add('conviction','Conviction rate (IPC crimes)','Governance, fiscal and political','Crime and justice','%',1,'ncrb','2023',{k:v[3] for k,v in crime.items()},note='Share of cases decided by courts that ended in conviction.',origin='National Crime Records Bureau',grade='C',core=True)
# ---------- second-review data fixes (18 Dec 2026)
_by={i['id']:i for i in IND}
# Exports: total size favours big states, so it is shown as context; exports per person is ranked instead.
_ex=_by['exports']; _ex['dir']=0; _ex['note']+=' Total size, shown as context; compare states with exports per person.'
_pp={k:round(VAL['exports'][k]*1000/VAL['pop'][k]) for k in VAL['exports'] if VAL['pop'].get(k)}
_ps={}
for k,d in SER.get('exports',{}).items():
    if k=='india': continue
    q={y:round(x*1000/SER['pop'][k][y]) for y,x in d.items() if x and SER.get('pop',{}).get(k,{}).get(y)}
    if q: _ps[k]=q
add('exports_pc','Merchandise exports per person','Economy','Trade','US$ per person',1,'rbi','2025-26',_pp,_ps,
    note='Exports by state of origin of goods divided by the population implied by MoSPI estimates. Services exports are not split by state. Our calculation.',origin='DGCI&S, Ministry of Commerce',grade='C',fmt=0)
IND[-1]['india']=round(_ex['india']*1000/sum(v for v in VAL['pop'].values())) if _ex['india'] else None
SEC_EXTRA={'exports_pc':'Trade'}
# ---------- more education (NFHS via DHS) and NITI multidimensional poverty detail (Dec 2026)
nf('lit_w','ED_LITR_W_LIT','Women 15-49 who are literate','Education and skills',1,note='Literate means the woman completed class 6 or higher, or could read a whole sentence shown to her.')
nf('lit_m','ED_LITR_M_LIT','Men 15-49 who are literate','Education and skills',1,note='Literate means the man completed class 6 or higher, or could read a whole sentence shown to him.')
nf('nar_pri','ED_NARP_B_BTH','Net attendance ratio, primary school','Education and skills',1,note='Children of primary-school age (6 to 10) who attended primary school during the school year.')
nf('nar_sec','ED_NARS_B_BTH','Net attendance ratio, secondary school','Education and skills',1,note='Children of secondary-school age (11 to 17) who attended secondary school during the school year.')
nf('w_noedu','ED_EDUC_W_NED','Women 15-49 who never went to school','Education and skills',-1)
SRC['niti_mpi']=('NITI Aayog, National Multidimensional Poverty Index 2023 (via UNDP MPI data repository)','https://github.com/UNDP-Data/dv-MPI-poverty-index-data-repo')
import csv as _csv
_nm={}
_nm.update({'dadra & nagar haveli & daman & diu':'dnh-dd','jammu & kashmir':'jammu-kashmir','andaman & nicobar islands':'andaman-nicobar','ladakh':'ladakh'})
_A={};_M={}
for _r in _csv.DictReader(open(W+'undp/MPI_subnational_multiple_years.csv')):
    if _r['country']!='India': continue
    _k=_nm.get(_r['Admin name Region'].strip().lower()) or slug(_r['Admin name Region'])
    if not _k: continue
    _y={'2015-2016':'2015-16','2019-2021':'2019-21'}.get(_r['Year'])
    if not _y: continue
    if _r['Intensity (A, %)']: _A.setdefault(_k,{})[_y]=float(_r['Intensity (A, %)'])
    if _r['MPI']: _M.setdefault(_k,{})[_y]=float(_r['MPI'])
_NOTE='From the National Multidimensional Poverty Index 2023, which uses NFHS-4 (2015-16) and NFHS-5 (2019-21) and 12 indicators of health, education and living standards. '
add('mpi_a','Intensity of multidimensional poverty','People','Poverty and living standards','% of indicators',-1,'niti_mpi','2019-21',{k:v.get('2019-21') for k,v in _A.items()},_A,
    note=_NOTE+'Intensity is the average share of weighted deprivations that poor people face. Lower is better.',origin='NITI Aayog, with OPHI and UNDP',grade='B')
add('mpi_v','Multidimensional Poverty Index (MPI value)','People','Poverty and living standards','index, 0 to 1',-1,'niti_mpi','2019-21',{k:v.get('2019-21') for k,v in _M.items()},_M,
    note=_NOTE+'The index is headcount times intensity, so it falls when fewer people are poor or when the poor are less deprived.',origin='NITI Aayog, with OPHI and UNDP',grade='B',fmt=3)
# number of poor people (headcount x population, our calculation)
_pp={k:round(VAL['mpi'][k]*VAL['pop'][k]/100,2) for k in VAL['mpi'] if VAL['pop'].get(k)}
add('mpi_n','Multidimensionally poor people (number)','People','Poverty and living standards','million people',0,'niti_mpi','2019-21',_pp,
    note='Share of people who are multidimensionally poor (NITI Aayog, 2019-21) times the 2024-25 population implied by MoSPI estimates. Our calculation, to show where most poor people live. Shown as context.',origin='NITI Aayog; MoSPI',grade='C',fmt=2)
SEC_EXTRA.update({'lit_w':'Education','lit_m':'Education','nar_pri':'Education','nar_sec':'Education','w_noedu':'Education','mpi_a':'Livelihoods','mpi_v':'Livelihoods','mpi_n':'Livelihoods'})
for _id in ('ger_sec','ger_sec_f'):
    _by[_id]['note']=((_by[_id]['note']+' ') if _by[_id]['note'] else '')+'A gross ratio can pass 100% because pupils older or younger than the official age group are counted too.'
_by['credit_pc']['note']+=' Delhi and Chandigarh look very high because loans are booked where they are sanctioned, often at head offices.'
_by['cd_ratio']['note']+=' Ratios above 100% mean banks lend more in the state than they collect there.'
_by['forest_chg']['unit']='% change'; _by['forest_chg']['note']='Change in the area under forest between 2013 and 2023, in per cent. '+_by['forest_chg']['note']
# India figures for fiscal ratios: all states combined, weighted by GSDP (our calculation).
for _id in ('fd','otr','interest','capex','debt'):
    _i=_by[_id]
    if _i['india'] is None:
        _ks=[k for k in VAL[_id] if VAL['gsdp'].get(k)]
        _i['india']=round(sum(VAL[_id][k]*VAL['gsdp'][k] for k in _ks)/sum(VAL['gsdp'][k] for k in _ks),1)
        _i['note']=(_i['note']+' ' if _i['note'] else '')+'The India figure is all states combined, weighted by GSDP (our calculation), not the Union government.'
# ---------- regroup into five pillars and plain sectors
SEC={
 'pcnsdp':'Economy and growth','pcnsdp_k':'Economy and growth','gsdp':'Economy and growth','gsdp_cagr':'Economy and growth','gsdp_g1':'Economy and growth','svc_share':'Economy and growth','cpi':'Economy and growth',
 'agri_share':'Agriculture','irrigation':'Agriculture','food_yield':'Agriculture','milk_pc':'Agriculture',
 'mfg_share':'Industry',
 'ur_rural':'Jobs','ur_urban':'Jobs','ur_urban_f':'Jobs','wage_agri':'Jobs','wage_nonagri':'Jobs',
 'exports':'Trade',
 'banks':'Banking and finance','cd_ratio':'Banking and finance','credit_pc':'Banking and finance',
 'imr':'Health','mmr':'Health','le':'Health','stunting':'Health','anaemia_w':'Health','inst_birth':'Health',
 'ger_sec':'Education','ger_sec_f':'Education','w_sec':'Education','m_sec':'Education','w_yrs':'Education','m_yrs':'Education',
 'mpi':'Livelihoods','hh_elec':'Livelihoods','hh_fuel':'Livelihoods','hh_san':'Livelihoods',
 'w_land':'Gender and inclusion','m_land':'Gender and inclusion','w_mobile':'Gender and inclusion','w_bank':'Gender and inclusion','child_marriage':'Gender and inclusion','spousal_v':'Gender and inclusion',
 'crime_rate':'Crime and justice','violent_crime':'Crime and justice','murder':'Crime and justice','chargesheet':'Crime and justice','conviction':'Crime and justice',
 'fd':'Government budget','otr':'Government budget','interest':'Government budget','capex':'Government budget','social_pc':'Government budget','debt':'Government budget','revexp_pc':'Government budget',
 'sdg':'Governance',
 'power_pc':'Infrastructure','rail':'Infrastructure','roads':'Infrastructure',
 'forest_chg':'Environment',
 'pop':'Population','tfr':'Population','birth_rate':'Population','urban':'Population',
}
PIL={'Economy and growth':'Economic','Agriculture':'Economic','Industry':'Economic','Jobs':'Economic','Trade':'Economic','Banking and finance':'Economic',
 'Health':'Social','Education':'Social','Livelihoods':'Social','Gender and inclusion':'Social','Crime and justice':'Social',
 'Government budget':'Political','Governance':'Political','Infrastructure':'Infrastructure','Environment':'Infrastructure','Population':'Demography'}
ORDER=list(PIL)
SEC.update(SEC_EXTRA)
for i in IND:
    i['sector']=SEC[i['id']]; i['pillar']=PIL[i['sector']]
IND.sort(key=lambda i:ORDER.index(i['sector']))
SECTORS=[dict(id=s,pillar=PIL[s]) for s in ORDER]
GAPS={'Trade':'Imports are not published state by state in India, so only exports are shown.','Industry':'Factory counts and industrial output by state (ASI) are planned next.'}
# office holders and profile
PROFILE=json.load(open(W+'profile.json'))
# ---------- regions (Zonal Councils, Ministry of Home Affairs). Island UTs grouped with the South.
REGIONS=[('r-north','North','Northern Zonal Council',['haryana','himachal-pradesh','punjab','rajasthan','delhi','chandigarh','jammu-kashmir','ladakh']),
 ('r-central','Central','Central Zonal Council',['chhattisgarh','madhya-pradesh','uttar-pradesh','uttarakhand']),
 ('r-east','East','Eastern Zonal Council',['bihar','jharkhand','odisha','west-bengal']),
 ('r-west','West','Western Zonal Council',['goa','gujarat','maharashtra','dnh-dd']),
 ('r-south','South','Southern Zonal Council',['andhra-pradesh','karnataka','kerala','tamil-nadu','telangana','puducherry','andaman-nicobar','lakshadweep']),
 ('r-ne','North East','North Eastern Council',['arunachal-pradesh','assam','manipur','meghalaya','mizoram','nagaland','sikkim','tripura'])]
SUMS={'pop','gsdp','exports'}
RVAL={}; RSER={}
for i in IND:
    id=i['id']
    if id in ('gsdp_cagr','gsdp_g1','forest_chg'): continue
    for rs,_,_,mem in REGIONS:
        tot=sum(pop.get(k,0) for k in mem)
        def agg(get):
            have=[k for k in mem if get(k) is not None and k in pop]
            if id in SUMS:
                return round(sum(get(k) for k in mem if get(k) is not None),2) if all(get(k) is not None for k in mem if pop.get(k,0)>2e6) and have else None
            w=sum(pop[k] for k in have)
            if not have or w<0.7*tot: return None
            return round(sum(get(k)*pop[k] for k in have)/w, i['dp'] if i['dp'] is not None else 1)
        v=agg(lambda k:VAL[id].get(k))
        if v is not None: RVAL.setdefault(id,{})[rs]=v
        if id in SER:
            yrs=set(y for k in mem for y in SER[id].get(k,{}))
            sr={}
            for y in yrs:
                x=agg(lambda k:SER[id].get(k,{}).get(y))
                if x is not None: sr[y]=x
            if sr: RSER.setdefault(id,{})[rs]=sr
REG=[dict(slug=a,name=b,council=c,members=m) for a,b,c,m in REGIONS]
# India figure for per capita income (review fix): the RBI state tables carry no all-India row, so India is the
# population-weighted average of the states and UTs with data. Marked as our calculation in the note.
for _id in ('pcnsdp','pcnsdp_k'):
    _ind=next(i for i in IND if i['id']==_id)
    if _ind['india'] is None:
        _ks=[k for k in VAL[_id] if VAL['pop'].get(k)]
        _ind['india']=round(sum(VAL[_id][k]*VAL['pop'][k] for k in _ks)/sum(VAL['pop'][k] for k in _ks))
        _ind['note']+=' The India figure is the population-weighted average of states and UTs with data (our calculation), not the official all-India per capita NNI.'
        _ser={}
        for y in {y for k in _ks for y in SER[_id].get(k,{})}:
            _kk=[k for k in _ks if SER[_id].get(k,{}).get(y) is not None and SER['pop'].get(k,{}).get(y)]
            if len(_kk)>=25: _ser[y]=round(sum(SER[_id][k][y]*SER['pop'][k][y] for k in _kk)/sum(SER['pop'][k][y] for k in _kk))
        if _ser: SER[_id]['india']=_ser
