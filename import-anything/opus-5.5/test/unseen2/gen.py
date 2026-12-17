#!/usr/bin/env python3
"""Writes files/ and truth/. Truth comes from the people each file was made of, never from the server."""
import sys,os,json,random,datetime as dt
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from world import *
ALL=[]
def file(fn): ALL.append(fn); return fn
def std(p): return None
N=lambda p:p.first+' '+p.last
LF=lambda p:p.last+', '+p.first
def ph(st): return lambda p: usph(p,st)
def phmix(p): return usph(p,['-','()','.',' ','','+1'][int(p.phone[-1])%6]) if p.phone else ''
def de_ph(p): return p.phone[:4]+'/'+p.phone[4:] if p.phone else ''
def da(f): return lambda p: D(f)(p.since)
def vis(f): return lambda p: p.visit.strftime(f)
def mo(**k): return lambda p: money(p.owes,**k)
def bad(ps,i,f,v): ps[i].bad={f:v}; return ps[i]
def bademail(p,kind):
    e=p.altemail; a,b=e.split('@'); p.email=e
    p.bad={'email':{'@@':a+'@@'+b,'at':a+' at '+b,'cut':a+'@'+b.split('.')[0]+'.','no':a,'noat':a+b,'sp':a+'@'+b.replace('.',' '),'dom':'@'+b}[kind]}
def sprinkle(ps,R,kinds):
    idx=R.sample(range(5,len(ps)-5),len(kinds))
    for i,k in zip(sorted(idx),kinds):
        if k=='contact': ps[i].bad={'contact':''}; ps[i].email=None; ps[i].phone=None
        elif k=='name': ps[i].bad={'name':''}
        elif isinstance(k,tuple):
            f,v=k
            if f=='since' and not ps[i].since: ps[i].since=dt.date(2015,5,17)
            if f=='phone': ps[i].phone=ps[i].altphone
            ps[i].bad={f:v}
        else: bademail(ps[i],k)
def dup(R,ps,n,how,change=('street',),far=3):
    """Put a second row for somebody further down."""
    out=list(ps); cands=[p for p in ps if not p.bad and p.email and p.phone]
    for p in R.sample(cands,n):
        q=P(p); q.bad={}
        if 'caps' in how and R.random()<.7: q.first,q.last=p.first.upper(),p.last.upper(); q.email=p.email.upper()
        if 'pad' in how and R.random()<.5: q.raw={'__pad':1}; 
        if 'noemail' in how and R.random()<.4: q.email=None
        if 'nophone' in how and q.email and R.random()<.4: q.phone=None
        if 'nosince' in how and R.random()<.5: q.since=None
        if 'nomay' in how and R.random()<.5: q.may=None
        if 'street' in change and R.random()<.6: q.house=str(R.randint(2,1900)); q.street=(q.house+' '+q.road) if q.region in('us','fr') else q.road+' '+q.house
        if 'owes' in change and R.random()<.6 and q.owes is not None: q.owes=R.randint(100,9000)
        i=next(k for k,x in enumerate(out) if x is p); out.insert(R.randint(min(i+far,len(out)),len(out)),q)
    return out

def C(h,f,r): return Col(h,f,r)
def first(h='First name'): return C(h,'first',lambda p:p.first)
def last(h='Last name'): return C(h,'last',lambda p:p.last)
def name(h='Name',r=N): return C(h,'name',r)
def email(h='Email'): return C(h,'email',lambda p:S(p.email))
def phone(h='Phone',r=ph('-')): return C(h,'phone',r)
def street(h='Street'): return C(h,'street',lambda p:p.street)
def city(h='Town'): return C(h,'city',lambda p:p.city)
def zipc(h='Zip'): return C(h,'postcode',lambda p:p.postcode)
def since(h,f): return C(h,'since',da(f))
def owes(h,**k): return C(h,'owesCents',mo(**k))
def may(h,y,n,none=''): return C(h,'mayEmail',yn(y,n,none))
def X(h,r): return C(h,'x',r)
def pick(*v): return lambda p: v[int(p.id)%len(v)]
def h_(p,s,n): return random.Random(p.id+s).randrange(n)
def other(p,k=1): # somebody else's name, always the same for the same person
    r=random.Random(p.id+str(k)); return r.choice(FN)+' '+r.choice(LN)
def cents(p,s,n): return '%.2f'%(h_(p,s,n)/100)
def note(p):
    L=['','','Call before 9, not after','Sister of %s'%other(p),'New email: %s'%('old.address%d@lakemail.example'%h_(p,'q',99)),'try 555-%03d-%04d if no answer'%(200+h_(p,'a',700),h_(p,'b',9999)),'Paid 04/12/2024 in cash, "thank you"','White lilies only\nno roses','Order #%d, 3/4/2023\n\nleave at no. 12'%h_(p,'o',9999),'Moved from 14 Mill St, Birchmere 04107','Said "never again", came back']
    return L[h_(p,'note',len(L))]

@file
def g01(R):
    ps=people(R,85); sprinkle(ps,R,['@@','cut',('phone','5.55E+09')])
    f=File("Clipper Joe's regulars.csv",[name('Regular'),phone('Digits',ph('()')),email('Reach them at'),street('Place'),city(),zipc(),since('First trim','%m/%d/%Y'),X('Last trim',vis('%m/%d/%Y')),owes('Tab',cur='$'),X('VIP',pick('yes','no','no','')),may('News by mail?','yes','no'),X('Birthday',lambda p:p.birth.strftime('%m/%d/%Y')),X('Barber',lambda p:['Marco','Dee','Old Sal'][int(p.id)%3])],what='barber: VIP yes/no before news, three dates')
    f.head(); f.rows(ps); return f
@file
def g02(R):
    ps=people(R,120); sprinkle(ps,R,['at','contact',('since','31/06/2021')])
    f=File('Petal and Stem.csv',[name('Who'),X('Partner',lambda p:other(p) if h_(p,'p',3) else ''),phone('Their number',phmix),email('Email'),street('Where'),city(),zipc('Zip'),since('Been coming since','%d/%m/%Y'),X('Anniversary',lambda p:p.birth.strftime('%d/%m/%Y')),X('Total spent',lambda p:cents(p,'t',90000)),owes('IOU'),Col('No mailings','mayEmail',lambda p:'x' if p.may is False else ''),X('Notes',note)],eol='\r\n',what='florist: partner names, total spent before IOU, notes with emails/phones/dates/breaks')
    for p in ps:
        if p.may is not False: p.may=None
    f.head(); f.rows(ps); return f
@file
def g03(R):
    ps=people(R,140); sprinkle(ps,R,['cut','no',('since','2019-11-31')])
    f=File('spoke_and_chain_2026-11-02.csv',[X('Customer #',lambda p:str(5550000+h_(p,'c',9999))),name('Rider',LF),X('Bike',pick('Surly Straggler','Trek 520','Brompton M6L','')),X('Frame no',lambda p:str(5000000000+h_(p,'f',999999999))),phone('Mobile',ph('')),email('E-mail'),street('Addr'),city('City'),zipc('ZIP'),since('Since','%Y-%m-%d'),X('Last service',vis('%Y-%m-%d')),X('Credit limit',pick('200.00','500.00','0.00')),owes('Owing'),X('Points',lambda p:str(h_(p,'pt',900)))],what='bike shop: 7-digit ids, 10-digit frame numbers, credit limit')
    f.head(); f.rows(ps); return f
@file
def g04(R):
    ps=people(R,130); sprinkle(ps,R,['@@','name','contact',('since','30 Feb 2020')])
    f=File('Harbor Vet clients.csv',[X('Pet',pick('Biscuit','Olive','Mr Pickles','Duke','Captain','Rosie')),X('Species',pick('Dog','Cat','Cat','Rabbit')),name('Owner'),phone('Owner phone',ph('.')),email('Owner email'),X('Vet',lambda p:['Dr. Anna Lindqvist','Dr. Sam Osei'][int(p.id)%2]),street('Street'),city('Town'),zipc('Post code'),since('Registered','%d %b %Y'),X('Next jab',vis('%d %b %Y')),owes('Account',cur='$',neg='(x)'),may('Reminders by email','Y','N'),X('Insured',pick('Y','N'))],quote='all',eol='\r\n',what='vet: pet first, vet names, Insured Y/N')
    f.head(); f.rows(ps); return f
@file
def g05(R):
    ps=people(R,8,nosince=0); ps[3].bad={'email':ps[3].altemail.replace('@',' at ')}; ps[3].email=ps[3].altemail
    f=File('cheese people.csv',[Col('Column 1','name',N),Col('Column 2','phone',ph('-')),Col('Column 3','email',lambda p:S(p.email)),Col('Column 4','city',lambda p:p.city),Col('Column 5','postcode',lambda p:p.postcode),Col('Column 6','since',da('%m/%d/%Y'))],heads=False,what='8 rows, no headings')
    ps[0].since=dt.date(2019,4,23)
    f.rows(ps); return f
@file
def g06(R):
    ps=people(R,160); sprinkle(ps,R,['@@','at',('since','2018-02-30')])
    f=File('tearoom.csv',[X('Column 1',lambda p:p.id.zfill(5)),Col('Column 2','last',lambda p:p.last),Col('Column 3','first',lambda p:p.first),X('Column 4',pick('Table 4','Window','','Garden')),Col('Column 5','phone',ph('()')),Col('Column 6','email',lambda p:S(p.email)),Col('Column 7','street',lambda p:p.street),Col('Column 8','city',lambda p:p.city),Col('Column 9','postcode',lambda p:p.postcode),Col('Column 10','since',da('%Y-%m-%d')),Col('Column 11','owesCents',mo()),X('Column 12',pick('Earl Grey','Assam, strong','','Lapsang'))],heads=False,eol='\r\n',what='no headings: 5-digit ids first, table, last/first, money')
    f.rows(ps); return f
@file
def g07(R):
    ps=people(R,70,nosince=.02)
    for p in ps:
        if p.since and p.since.day>12: p.since=p.since.replace(day=1+p.since.day%12)
    sprinkle(ps,R,['cut','@@'])
    f=File('Needle & Thread.csv',[name('Client'),X('Chest',pick('38','40','42','44')),X('Inside leg',pick('30','31','32','33')),email('E-mail'),phone('Tel',ph(' ')),street('Address'),city('City'),zipc('Postcode'),since('First fitting','%d/%m/%Y'),X('Last fitting',vis('%d/%m/%Y')),owes('To pay',cur='$',neg='x-')],what='tailor: first dates all <=12, only the other date column says d/m; $5.00-')
    f.head(); f.rows(ps); return f
@file
def g08(R):
    ps=people(R,200); sprinkle(ps,R,['at','no','cut',('since','02/30/19')])
    f=File('Side B Records.txt',[name('CUSTOMER',lambda p:N(p)),X('GENRES',pick('Jazz, soul','Krautrock','"New" wave','Folk')),phone('PH.',phmix),email('E-MAIL'),street('ADDRESS'),city('CITY'),zipc('ZIP'),since('SINCE','%m/%d/%y'),X('LAST BUY',vis('%m/%d/%y')),owes('OWES',cur='$',neg='x CR'),X('STORE CARD',pick('Y','N','Y')),may('MAILING LIST','Y','N'),X('WANTS',note)],delim='\t',eol='\r\n',enc='utf-16',what='record store: tab UTF-16, STORE CARD Y/N, WANTS notes, $5.00 CR')
    f.head(); f.rows(ps); return f
def frph(p): return ' '.join([p.phone[:4],p.phone[4:6],p.phone[6:8],p.phone[8:]]) if p.phone else ''
@file
def g09(R):
    ps=people(R,95,'fr',big=.15); sprinkle(ps,R,['@@',('since','31/04/2022'),'contact'])
    f=File('Fromagerie - fichier clients.csv',[X('N°',lambda p:p.id),last('Nom'),first('Prénom'),phone('Portable',frph),email('Mél'),street('Rue'),zipc('CP'),city('Commune'),since('Client depuis le','%d/%m/%Y'),X('Dernier achat',vis('%d/%m/%Y')),owes('Doit',th='\u00a0',de=',',cur='€',curpos='post',sp='\u00a0'),may('Infolettre','oui','non'),X('Carte fidélité',pick('oui','non')),X('Fromage préféré',pick('Comté','Brebis, sec','','Époisses'))],delim=';',enc='cp1252',eol='\r\n',what='French cheese shop: nbsp thousands, €, Mél, carte fidélité')
    f.head(); f.rows(ps); return f
DK=dict(fn='Søren Mette Åse Jørgen Birthe Lærke Anders Kirsten Bjørn Pia Henrik Gitte Niels Ølund'.split(),ln='Kjær Sørensen Nygård Holm Bækgaard Østergaard Madsen Krogh Lund Bøgh Thygesen Dam'.split(),rd=['Havnegade','Møllevej','Søndergade','Åvænget','Kirkestræde'],town=[('Ørbæk','5853'),('Lilleå','8870'),('Sønderhavn','6091')])
@file
def g10(R):
    ps=people(R,90,'de'); used=set()
    for p in ps:
        while True:
            a,b=R.choice(DK['fn']),R.choice(DK['ln'])
            if (a,b) not in used: break
        used.add((a,b)); p.first,p.last=a,b; t=R.choice(DK['town']); p.city,p.postcode=t; p.road=R.choice(DK['rd']); p.street=p.road+' '+p.house
        fo=lambda s:fold(s.replace('æ','ae').replace('å','aa').replace('Å','Aa')).lower(); e=fo(a)+'.'+fo(b)+'@'+R.choice(['havnenet.example','brevpost.example']); had=p.email; p.altemail=e; p.email=e if had else None
        p.altphone='5550'+str(R.randint(1000,9999)); p.phone=p.altphone if p.phone else None
    sprinkle(ps,R,['cut','at',('since','31-09-2020')])
    f=File('Cykelværkstedet kunder.csv',[name('Navn'),street('Vej'),zipc('Postnr.'),city('By'),email('E-mail'),phone('Mobil',lambda p:' '.join([p.phone[i:i+2] for i in(0,2,4,6)]) if p.phone else ''),since('Kunde siden','%d-%m-%Y'),owes('Skylder',th='.',de=',',cur='kr.',curpos='post',sp=' '),may('Nyhedsbrev','ja','nej'),X('Cykel',pick('Ladcykel','Racer','','Christiania'))],delim=';',what='Danish bike shop: 8-digit phones, 4-digit zips, 1.234,50 kr.')
    f.head(); f.rows(ps); return f
@file
def g11(R):
    ps=people(R,85,'es'); sprinkle(ps,R,['no','name',('since','30/02/2020')])
    f=File('Sastrería clientes.csv',[last('Apellidos'),first('Nombre'),phone('Móvil',lambda p:p.phone[:4]+' '+p.phone[4:] if p.phone else ''),email('Correo'),street('Dirección'),zipc('CP'),city('Localidad'),since('Cliente desde','%d/%m/%Y'),X('Última visita',vis('%d/%m/%Y')),owes('Debe',th='.',de=',',cur='€',curpos='post',sp=' '),may('Boletín','sí','no'),X('Talla',pick('M','L','XL','S'))],delim=';',bom=b'\xef\xbb\xbf',eol='\r\n',what='Spanish tailor: Debe 1.234,50 €, Boletín, Talla')
    f.head(); f.rows(ps); return f
@file
def g12(R):
    ps=people(R,4,nosince=0,noemail=0,nophone=0); bademail(ps[2],'@@')
    f=File('new this week.csv',[name('Name'),email('Email'),phone('Phone',ph('-')),owes('Owes',cur='$')],what='4 rows, one waits')
    f.head(); f.rows(ps); return f
@file
def g13(R):
    ps=people(R,5,noemail=0)
    f=File('raffle.csv',[name('Name'),email('Email')],what='5 rows, name and email only, one row with only a name')
    for p in ps: p.phone=None
    ps[3].bad={'contact':''}; ps[3].email=None
    f.head(); f.rows(ps); return f
@file
def g14(R):
    ps=people(R,110); sprinkle(ps,R,['cut','at',('street','#N/A')])
    f=File('Copy of customers.csv',[name('Name'),phone('Phone',ph('()')),Col('','skip',lambda p:''),email('Email'),street('Address'),city('City'),zipc('Zip'),Col('','skip',lambda p:''),since('Joined','%b %d, %Y'),owes('Balance',th=',',neg='-x',cur='$'),Col('','skip',lambda p:''),Col('','skip',lambda p:''),X('Comments',note)],eol='\r\n',what='empty unnamed columns in between, comments last')
    f.head(); f.rows(ps)
    for _ in range(6): f.noise(['']*13)
    return f
@file
def g15(R):
    ps=people(R,150); sprinkle(ps,R,['@@','no',('since','31/11/2019')])
    f=File('Milk round - all routes.csv',[name('Customer'),street('Deliver to'),city('Town'),zipc('Zip'),phone('Phone',ph(' ')),email('Email'),since('Started','%d/%m/%Y'),owes('Owing'),X('Pints',pick('1','2','2','4'))],eol='\r\n',what='(judgement: "Thursday & Friday" line) route headings, counts, sums in odd shapes')
    f.line('Milk round,,,,,,,,'); f.line('as of 02/11/2026,,,,,,,,'); f.line(''); f.head(); s=0; tot=0
    rt=['Route 1: Monday','*** ROUTE 2 - TUESDAY ***','— Route 3 —','Thursday & Friday','Saturdays (cash only)']
    for i,p in enumerate(ps):
        if i%30==0:
            if i:
                f.noise([['Sum','','Subtotal:','30 customers'][i//30-1],'','','','','','',money(s),'']); f.line(',,,,,,,,')
            f.noise([rt[i//30]]+['']*8); s=0
        f.row(p); s+=p.owes; tot+=p.owes
    f.noise(['','','','','','','Total',money(tot),'']); f.noise(['150 customers in all']+['']*8); f.noise(['Printed by Dana, 2 Nov 2026 08:14']+['']*8); return f
@file
def g16(R):
    ps=people(R,120,noemail=.15,nophone=.15,accents=True); sprinkle(ps,R,['@@','at']); good=[p for p in ps if not p.bad and p.email and p.phone]; only=[p for p in ps if not p.bad and not p.email and p.phone]
    ch=R.sample(good,14); out=list(ps)
    def add(p,at=None,**k):
        q=P(p); q.bad={}
        for a,v in k.items(): q[a]=v
        if 'house' in k: q.street=q.house+' '+q.road
        i=next(j for j,x in enumerate(out) if x is p); out.insert(R.randint(i+1,len(out)),q); return q
    for p in ch[:3]: q=add(p,email=None,house='7'); add(q,first=p.first.upper(),last=p.last.upper(),owes=1234,since=None)
    for p in ch[3:5]: add(p,phone=None,may=None,owes=None); 
    for p in ch[5:7]: add(p,email=None,phone='555'+str(R.randint(2000000,9999999)),house='99') # same name, other phone, no email
    for p in ch[7:9]: add(p,email=p.email.upper(),phone='555'+str(R.randint(2000000,9999999))) # newer phone
    for p in only[:3]: add(p,email=p.altemail,house='11') # email turns up later
    for p in only[3:6]: add(p,first='  '+p.first+' ',owes=777)
    for p in ch[9:11]: q=add(p,house='500'); q.bad={'email':p.altemail.replace('@','@@')} # second row waits
    for p in ch[11:13]: q=add(p,email=None,phone=None,house='3'); q.bad={'contact':''}  # only a name again
    f=File('sign-ups all.csv',[name('Name'),email('Mail'),phone('Cell',lambda p:usph(p,['-','()','','+1'][len(p.street)%4]) if p.phone else ''),street('Street'),city('City'),zipc('Zip'),since('Since','%Y-%m-%d'),owes('Balance'),may('Newsletter','Yes','No')],what='duplicates: three-way, no email on one side, other phone, one side waits')
    f.head(); f.rows(out); return f
@file
def g17(R):
    ps=people(R,60,nosince=0)
    for p in ps:
        if p.since.day>12: p.since=p.since.replace(day=1+p.since.day%12)
    sprinkle(ps,R,[('since','30/02/2020'),'cut'])
    f=File('allotment shop.csv',[name('Name'),email('Email'),phone('Phone',ph('-')),street('Street'),city('Town'),zipc('Zip'),since('Customer since','%d/%m/%Y'),owes('Owes')],what='only 30/02/2020 tells the date order')
    f.head(); f.rows(ps); return f
@file
def g18(R):
    ps=people(R,130); sprinkle(ps,R,['@@','cut'])
    for i,p in enumerate(ps):
        p.raw={}
        if not p.bad and p.phone and i%9==2: p.raw['Phone']=['%s - %s - %s','%s %s%s','(%s)%s %s','%s/%s-%s'][i%4]%(p.phone[:3],p.phone[3:6],p.phone[6:])
        if p.email and not p.bad and i%11==4: p.raw['Email']=['  '+p.email+' ',p.email+'\u00a0','\t'+p.email][i%3]
        if i%13==5: p.raw['Name']=p.first+'  '+p.last+' '
        if p.postcode and i%17==3: p.raw['Zip']=' '+p.postcode
    f=File('lantern books.csv',[name('Name'),phone('Phone',ph('-')),email('Email'),street('Street'),city('Town'),zipc('Zip'),since('Member from','%d.%m.%Y'),X('Member until',vis('%d.%m.%Y')),owes('Fines',cur='$')],what='stray spaces around emails, inside phones; Member from / until; Fines')
    f.head(); f.rows(ps); return f
@file
def g19(R):
    ps=people(R,100); sprinkle(ps,R,['at',('since','29/02/2019')])
    neg=['-$%s','$-%s','($%s)','$%s-','$%s CR','\u2212$%s','- $%s','-%s']
    n=0
    for p in ps:
        if p.owes and p.owes<0 or (p.owes and int(p.id)%5==0):
            if p.owes>0: p.owes=-p.owes
            p.raw={'Account':neg[n%8]%money(-p.owes)}; n+=1
    f=File('the wool room.csv',[name('Account name'),X('Company',lambda p:['','Harrow Feed & Seed','Marl Bay Yarns, LLC',''][h_(p,'co',4)]),email('Email'),phone('Phone',ph('.')),street('Street'),city('Town'),zipc('Zip'),since('Opened','%d/%m/%Y'),owes('Account',cur='$')],what='every style of negative money in one column, company')
    f.head(); f.rows(ps); return f
@file
def g20(R):
    ps=people(R,120,'de',big=.15); sprinkle(ps,R,['cut',('since','31.02.2021'),'name'])
    f=File('Tierarztpraxis Patienten.csv',[X('Pat.-Nr.',lambda p:p.id),X('Tier',pick('Bello','Minka','Flöckchen','Rex')),X('Tierart',pick('Hund','Katze','Kaninchen')),last('Name'),first('Vorname'),street('Str. / Nr.'),Col('PLZ/Ort',('postcode','city'),lambda p:p.postcode+' '+p.city),phone('Handynr.',de_ph),email('Mailadresse'),since('Patient seit','%d.%m.%Y'),X('Letzter Besuch',vis('%d.%m.%Y')),owes('Offen',th='.',de=',',neg='x-'),may('Rundmail','ja','nein'),X('Versichert',pick('ja','nein'))],delim=';',eol='\r\n',bom=b'\xef\xbb\xbf',what='German vet: Name = surname next to Vorname, PLZ/Ort, 5,00-')
    f.head(); f.rows(ps); return f
@file
def g21(R):
    ps=people(R,100); sprinkle(ps,R,['no','@@'])
    f=File('picture framing.csv',[X('Job',lambda p:'J-'+p.id),Col('Ship to',('street','city','postcode'),lambda p:f'{p.street}\n{p.city}, ME {p.postcode}'),name('Customer',LF),phone('Best number',ph('()')),email('Best email'),since('First job','%m/%d/%Y'),X('Latest job',vis('%m/%d/%Y')),owes('Still owes',neg='(x)'),X('Remarks',note)],what='(judgement: "Marl Bay, ME") address in one cell, remarks with breaks')
    f.head(); f.rows(ps); return f
@file
def g22(R):
    ps=people(R,260); sprinkle(ps,R,['cut','at','@@','contact',('since','20210231')])
    f=File('CLIEXP.CSV',[X('CLI_ID',lambda p:p.id.zfill(8)),name('CLI_NM',LF),email('CLI_EML'),phone('CLI_TEL',ph('')),street('CLI_ADDR'),city('CLI_CITY'),X('ST',lambda p:'ME'),zipc('CLI_ZIP'),since('DT_OPENED','%Y%m%d'),X('DT_LAST',vis('%Y%m%d')),X('LTD_SPEND',lambda p:cents(p,'l',400000)),owes('AMT_DUE',neg='x-'),may('EML_OK','1','0'),X('LOYALTY',pick('1','0')),X('REP',lambda p:other(P(id=str(int(p.id)%4)),'rep'))],quote='all',eol='\r\n',what='system export: abbreviations, state, LTD_SPEND, LOYALTY 1/0, REP names')
    f.head(); f.rows(ps); return f
@file
def g23(R):
    ps=people(R,140); sprinkle(ps,R,['at','cut',('phone','5.55901E+09')])
    f=File('wine merchant.csv',[X('Loyalty card',lambda p:str(5559000000+h_(p,'lc',999999))),X('Discount',pick('10%','5%','','15%')),name('Name'),street('Street'),city('City'),zipc('Zip'),phone('Contact number',ph('')),email('Contact email'),since('Customer from','%m/%d/%Y'),X('Last purchase',vis('%m/%d/%Y')),X('Points',lambda p:str(h_(p,'pt',5000))),owes('On account',cur='$'),may('Wants the newsletter','Yes','No'),X('Over 21',lambda p:'Yes'),X('Prefers',pick('Red','White','Anything, cheap'))],what='wine: 10-digit card numbers like phones, discount, over 21')
    f.head(); f.rows(ps); return f
@file
def g24(R):
    ps=people(R,110); sprinkle(ps,R,['@@','no',('since','Feb 30, 2021')])
    f=File('salon bookings export.csv',[X('Title',pick('Mrs','Ms','Mr','Dr')),first('First'),X('Known as',lambda p:['','','Babs','Chip','Red'][h_(p,'k',5)]),last('Last'),X('Pronouns',pick('she/her','','he/him')),email('Email'),phone('Cell',ph('+1')),street('Street'),city('City'),zipc('Zip'),since('First visit','%b %-d, %Y'),X('Next appointment',vis('%b %-d, %Y')),X('Stylist',lambda p:['Maria Lopez','Jo Tran','Kim Osei'][int(p.id)%3]),X('Allergies',pick('','Nuts','PPD, ammonia','none known')),owes('Balance due',cur='$'),may('Marketing emails','TRUE','FALSE'),X('SMS reminders',pick('TRUE','FALSE'))],eol='\r\n',what='salon: title, nickname between first and last, stylist, SMS reminders')
    f.head(); f.rows(ps); return f
@file
def g25(R):
    ps=people(R,12,nosince=0,noemail=.1,nophone=.1); bademail(ps[4],'cut')
    f=File('garden gate.csv',[Col('Column 1','name',LF),Col('Column 2','street',lambda p:p.street),Col('Column 3','city',lambda p:p.city),Col('Column 4','postcode',lambda p:p.postcode),Col('Column 5','email',lambda p:S(p.email)),Col('Column 6','phone',ph('-')),Col('Column 7','owesCents',mo(cur='$'))],heads=False,eol='\r\n',what='title line, then 12 rows without headings')
    f.line('Garden Gate regulars'); f.line(''); f.rows(ps); return f
@file
def g26(R):
    ps=people(R,90,nosince=0); sprinkle(ps,R,['at'])
    f=File('pottery.csv',[name('Potter'),Col('Contact',('email','phone'),lambda p:S(p.email) or usph(p,'-')),street('Street'),city('Town'),zipc('Zip'),since('Started','%Y-%m-%d'),X('Kiln shelf',pick('A1','A2','B1')),owes('Clay tab')],what='(judgement) one Contact column, email for most, phone for the rest')
    for p in ps:
        if p.email: p.phone=None
        if p.bad: p.altphone='5552223344'
    f.head(); f.rows(ps); return f
@file
def g27(R):
    ps=people(R,75); sprinkle(ps,R,['@@',('since','31-Jun-19')])
    f=File('ceramics café.csv',[since('Came first','%d-%b-%y'),owes('Slate',cur='£'),name('Person'),X('Emergency contact',lambda p:other(p,'em')),X('Emergency phone',lambda p:'555-%03d-%04d'%(200+h_(p,'e1',700),h_(p,'e2',9999))),phone('Phone',ph('-')),email('Email'),street('Street'),city('Town'),zipc('Zip'),may('Happy to get emails','Yes','No')],enc='cp1252',eol='\r\n',what='date and money first, emergency contact + phone before the real phone')
    f.head(); f.rows(ps); return f
@file
def g28(R):
    ps=people(R,45,nosince=0); sprinkle(ps,R,['cut'])
    f=File('list from Dana.csv',[Col('Column 1','first',lambda p:p.first),Col('Column 2','last',lambda p:p.last),Col('Column 3','email',lambda p:S(p.email)),Col('Column 4','phone',ph('')),X('Column 5',pick('Surly Straggler','Trek 520','Brompton','')),Col('Column 6','since',da('%-d/%-m/%y')),Col('Column 7','owesCents',mo(zero='0'))],heads=False,what='no headings, first/last, bare phones, d/m/yy, money with bare 0')
    f.rows(ps); return f
def main():
    for d in('files','truth'):
        os.makedirs(os.path.join(HERE,d),exist_ok=True)
        for x in os.listdir(os.path.join(HERE,d)): os.remove(os.path.join(HERE,d,x))
    for i,fn in enumerate(ALL):
        f=fn(random.Random(7000+i)); b,t=f.build(); k=fn.__name__; t['id']=k
        t['customers']=[{k:v for k,v in c.items() if k!='_rows'} for c in replay([r['rec'] for r in t['records'] if not r['waits']])]
        open(os.path.join(HERE,'files',k+' '+f.name),'wb').write(b); json.dump(t,open(os.path.join(HERE,'truth',k+'.json'),'w'),ensure_ascii=False,indent=0)
    print(len(ALL),'files written')
if __name__=='__main__': main()
