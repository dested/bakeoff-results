#!/usr/bin/env python3
"""Writes files/ and truth/. Truth comes from the people each file was made of, never from the server."""
import sys,os,json,random,datetime as dt,csv,io,re
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
import world
from world import *
# the seeds' own name lists, read from the seeds
def names():
    f=set();l=set()
    r=csv.reader(io.StringIO(open('/w/project/seed/pocket_twine_customers_2026.csv',encoding='utf-8').read()))
    next(r)
    for x in r:
        if not x[2].isupper(): f.add(x[2].strip())
        l.add(x[1].strip())
    return sorted(f),sorted(l)
F_,L_=names(); world.FN[:]=F_; world.LN[:]=L_; world.FNX[:]=["Zoë","Søren","Mei-Ling","José"]; world.LNX[:]=["O'Rourke","St. Pierre","Van Dyke","McElroy","LaPointe","D'Amico","O'Brien"]
ALL=[]
def file(fn): ALL.append(fn); return fn
N=lambda p:p.first+' '+p.last
LF=lambda p:p.last+', '+p.first
def ph(st): return lambda p: usph(p,st)
def phmix(p): return usph(p,['-','()','.','','+1'][int(p.phone[-1])%5]) if p.phone else ''
def de_ph(p): return p.phone[:4]+'/'+p.phone[4:] if p.phone else ''
def da(f): return lambda p: D(f)(p.since)
def vis(f): return lambda p: p.visit.strftime(f)
def mo(**k): return lambda p: money(p.owes,**k)
def bademail(p,kind):
    e=p.altemail; a,b=e.split('@'); p.email=e
    p.bad={'email':{'@@':a+'@@'+b,'at':a+' at '+b,'cut':a+'@'+b.split('.')[0]+'.','no':a}[kind]}
def hurt(p,k):
    if k=='contact': p.bad={'contact':''}; p.email=None; p.phone=None
    elif k=='name': p.bad={'name':''}
    elif isinstance(k,tuple):
        f,v=k
        if f=='since' and not p.since: p.since=dt.date(2015,5,17)
        if f=='phone': p.phone=p.altphone
        if f=='owesCents' and not p.owes: p.owes=4212
        p.bad={f:v}
    else: bademail(p,k)
def sprinkle(ps,R,kinds):
    for i,k in zip(sorted(R.sample(range(3,len(ps)-3),len(kinds))),kinds): hurt(ps[i],k)
def again(R,ps,n,extras=(),same=1,twin=2,twice=0):
    """The seeds' own way of doubling: further down, the first name in capitals or not, the email in capitals or not, a stray space after, cells missing, perhaps a newer phone or balance, the same address."""
    out=list(ps); c=[p for p in ps if not p.bad and p.email and p.phone]; got=R.sample(c,n+same+twin)
    def put(p,q):
        i=next(k for k,x in enumerate(out) if x is p); out.insert(R.randint(i+1,len(out)),q)
    def worse(p):
        q=P(p); q.bad={}; q.raw={}
        if R.random()<.45: q.first=p.first.upper()
        if R.random()<.15: q.last=p.last.upper()
        if R.random()<.5: q.email=p.email.upper()
        if R.random()<.3: q.pad=True
        q.phone=None if R.random()<.45 else '555'+str(R.randint(2000000,9999999))
        q.since=None; q.may=None; q.owes=R.randint(1200,9900) if R.random()<.5 else None
        for h in extras: q.raw[h]='' if R.random()<.6 else None
        q.raw={k:v for k,v in q.raw.items() if v is not None}
        return q
    for j,p in enumerate(got[:n]):
        q=worse(p); put(p,q)
        if j<twice: put(q,worse(p))
    for p in got[n:n+same]: q=P(p); q.bad={}; q.phstyle=1; put(p,q)
    for p in got[n+same:]:
        q=P(p); q.bad={}; q.email=q.altemail=fold(p.last).lower()+'.%d@post.example'%R.randint(100,999); q.phone='555'+str(R.randint(2000000,9999999)); q.id=str(R.randint(1000,99999)); q.house=str(R.randint(2,1900)); q.street=q.house+' '+q.road; q.owes=0; put(p,q)
    return out
def rename(p,a,b):
    e=p.email; p.first,p.last=a,b; p.altemail=fold(a).lower()+'.'+fold(b).lower()+'@post.example'; p.email=p.altemail if e else None
def first(h='First name'): return Col(h,'first',lambda p:p.first)
def last(h='Last name'): return Col(h,'last',lambda p:p.last+(' ' if p.pad else ''))
def name(h='Name',r=N): return Col(h,'name',r)
def email(h='Email'): return Col(h,'email',lambda p:S(p.email))
def phone(h='Phone',r=ph('-')): return Col(h,'phone',r)
def street(h='Street'): return Col(h,'street',lambda p:p.street)
def city(h='Town'): return Col(h,'city',lambda p:p.city)
def zipc(h='Zip',r=lambda p:p.postcode): return Col(h,'postcode',r)
def since(h,f): return Col(h,'since',f if callable(f) else da(f))
def owes(h,**k): return Col(h,'owesCents',mo(**k))
def may(h,y,n,none=''): return Col(h,'mayEmail',yn(y,n,none))
def X(h,r): return Col(h,'x',r)
def pick(*v): return lambda p: v[int(p.id)%len(v)]
def lst(f,ps): f.head(); f.rows(ps); return f
def onlyx(ps):
    for p in ps:
        if p.may is not False: p.may=None
B_=b'\xef\xbb\xbf'

@file
def h01(R):
    ps=people(R,150); sprinkle(ps,R,['@@','cut',('since','31/04/19'),'contact']); ps=again(R,ps,11,('Bouquet',))
    return lst(File('Rowan & Thistle flowers.csv',[name('Customer',lambda p:LF(p)+(' ' if p.pad else '')),phone('Phone',phmix),email('Email'),street('Street'),city('Town'),zipc('Zip'),since('Since',lambda p:f'{p.since.day}/{p.since.month}/{p.since:%y}' if p.since else ''),owes('On the tab',neg='x-'),X('Bouquet',pick('Wild','Roses','','Whatever is open'))],eol='\r\n',what='Last, First + d/m/yy + 12.00- + people twice'),ps)
@file
def h02(R):
    ps=people(R,90,nosince=.03); sprinkle(ps,R,['at','no'])
    f=File('cheese counter.csv',[Col('Column 1','name',LF),Col('Column 2','phone',phmix),Col('Column 3','email',lambda p:S(p.email)),Col('Column 4','street',lambda p:p.street),Col('Column 5','city',lambda p:p.city),Col('Column 6','postcode',lambda p:p.postcode),Col('Column 7','since',lambda p:p.since.strftime('%-m/%-d/%y') if p.since else ''),Col('Column 8','owesCents',mo()),X('Column 9',pick('Brie','Cheddar','','Blue, runny'))],delim='\t',heads=False,what='no headings, Last, First, tabs, TOTAL line at the end')
    f.rows(ps); f.line(''); f.noise(['TOTAL','90 customers','','','','','',money(sum(p.owes for p in ps)),'']); return f
def pages(f,ps,title,n,of=False,rule=False):
    w=len(f.cols); pg=1; tot=(len(ps)-1)//n+1
    f.head()
    for i,p in enumerate(ps):
        if i and i%n==0:
            pg+=1; f.line(''); f.noise([title]+['']*(w-2)+['Page %d'%pg+(' of %d'%tot if of else '')]); f.head()
        f.row(p)
@file
def h03(R):
    ps=people(R,130); sprinkle(ps,R,['@@','at','cut'])
    f=File('tidewater_kayaks_list.csv',[name('Paddler'),email('E-mail'),phone('Telephone',ph(' ')),street('Address'),city('Town'),zipc('Post code'),since('First trip','%-d %b %Y'),owes('Balance',neg='x-'),may('May we write','Yes please','No thanks'),X('Kayak',pick('Sea','River','','Two seater'))],delim='\t',eol='\r\n',enc='utf-16',what='UTF-16 tabs, titles, headings again on each page')
    f.line('Tidewater Kayaks'); f.line('Client list, all'); f.line('Printed 3 Nov 2026 09:12'); f.line('')
    pages(f,ps,'Tidewater Kayaks',40); f.line(''); f.noise(['End of report']+['']*9); return f
GBT=[("Harrow Landing","HL4 1QT"),("Little Sedge","LS12 8BD"),("Marl Bay","MB1 3EH"),("Orrin Falls","OF21 6NP")]
def gb(R,ps):
    for p in ps:
        p.city,p.postcode=R.choice(GBT); p.road=R.choice(['Mill Lane','Church Street','Station Road','The Green','High Street','Orchard Close']); p.street=p.house+' '+p.road
        had=p.phone; p.altphone=('07555' if R.random()<.6 else '01555')+str(R.randint(200000,999999)); p.phone=p.altphone if had else None
    return ps
@file
def h04(R):
    ps=gb(R,people(R,110)); sprinkle(ps,R,['@@',('since','30/02/2021'),'no','name'])
    for p in ps[10:60:17]: p.road='Orchard Close'; p.street='Flat 2, %s Orchard Close'%p.house
    return lst(File('Marlowe Books accounts.csv',[name('Account name'),email('E-mail'),phone('Tel.',lambda p:p.phone[:5]+' '+p.phone[5:] if p.phone else ''),street('Address'),city('Town'),zipc('Postcode'),since('Customer from','%d/%m/%Y'),X('Last order',vis('%d/%m/%Y')),owes('Outstanding',cur='£',zero=' - ',neg='x CR'),Col('No emails','mayEmail',lambda p:'x' if p.may is False else ''),X('Shelf',pick('Crime','Poetry','','Maps'))],enc='cp1252',eol='\r\n',what='British: postcodes, 07555 123456, £, " - ", CR, No emails x') if not onlyx(ps) else 0,ps)
@file
def h05(R):
    ps=people(R,80,'fr',big=.15); sprinkle(ps,R,['@@',('since','31/04/2018'),'contact'])
    return lst(File('Clients - Atelier du Lac.csv',[name('Client'),Col('Adresse',('street','postcode','city'),lambda p:f'{p.street}\n{p.postcode} {p.city}'),phone('Téléphone',lambda p:' '.join([p.phone[:4],p.phone[4:6],p.phone[6:8],p.phone[8:]]) if p.phone else ''),email('E-mail'),since('Client depuis','%d/%m/%Y'),owes('Solde dû',th=' ',de=',',cur='€',curpos='post',sp=' '),may('Newsletter','oui','non'),X('Remarque',pick('','Paie en mai, toujours','Dit « bonjour »',''))],delim=';',enc='cp1252',eol='\r\n',what='French: address on two lines in one cell, 1 234,50 €'),ps)
AT=[("Seeberg","4188"),("Oberahl","4163"),("Mühlbach","4021"),("Kleinsee","5033")]
@file
def h06(R):
    ps=people(R,100,'de'); 
    for p in ps: p.city,p.postcode=R.choice(AT)
    sprinkle(ps,R,['cut','at',('since','31.6.20')])
    return lst(File('Kundenliste Skiverleih.csv',[X('Anrede',pick('Frau','Herr','Frau Dr.','')),first('Vorname'),last('Zuname'),street('Anschrift'),zipc('PLZ'),city('Ort'),phone('Telefon',lambda p:f'{p.phone[:4]} {p.phone[4:7]} {p.phone[7:9]} {p.phone[9:]}' if p.phone else ''),email('E-Mail'),since('Kunde seit',lambda p:f'{p.since.day}.{p.since.month}.{p.since:%y}' if p.since else ''),owes('Offen',th='.',de=',',cur='€',sp=' '),may('Newsletter','Ja','Nein'),X('Schuhgröße',pick('38','42','44','39'))],delim=';',bom=B_,eol='\r\n',what='Austrian: 4-digit PLZ (no nought to add), € 1.234,50, d.m.yy'),ps)
@file
def h07(R):
    ps=people(R,90,'de',big=.15)
    for p in ps: p.city,p.postcode=R.choice([("Seewil","8188"),("Niederahl","3163"),("Bergdorf","6021")]); p.street=p.street.replace('ß','ss'); p.last=p.last.replace('ß','ss')
    sprinkle(ps,R,['@@','no',('since','31.11.2019')]); ps=again(R,ps,5,('Velo',),twin=0)
    return lst(File('Velo Zentral Kunden.csv',[name('Name',LF),street('Strasse'),zipc('PLZ'),city('Ort'),phone('Natel',lambda p:f'{p.phone[:3]} {p.phone[3:6]} {p.phone[6:8]} {p.phone[8:]}' if p.phone else ''),email('Mail'),since('Kunde seit','%d.%m.%Y'),owes('Saldo CHF',th="'"),may('Newsletter','ja','nein'),X('Velo',pick('Renner','Tourer','','E-Bike'))],delim=';',eol='\r\n',what="Swiss: 1'234.50, 4-digit PLZ, people twice"),ps)
MN="jan feb mrt apr mei jun jul aug sep okt nov dec".split()
@file
def h08(R):
    ps=people(R,85,'nl',big=.12); sprinkle(ps,R,['cut',('since','31 apr 2021')])
    return lst(File('Klanten kaashandel.csv',[name('Naam klant'),Col('Adres',('street','postcode','city'),lambda p:f'{p.street}, {p.postcode} {p.city}'),phone('Telefoonnummer',lambda p:p.phone[:4]+'-'+p.phone[4:] if p.phone else ''),email('E-mail'),since('Klant sinds',lambda p:f'{p.since.day} {MN[p.since.month-1]} {p.since.year}' if p.since else ''),owes('Openstaand',th='.',de=',',cur='€',sp=' '),may('Nieuwsbrief','ja','nee'),X('Kaas',pick('Oud','Jong belegen','','Geit'))],delim=';',eol='\r\n',what='Dutch: street, 4188 AB Town in one cell, € 1.234,50, mrt/mei/okt'),ps)
@file
def h09(R):
    fn="Łucja Paweł Małgorzata Żaneta Krzysztof Agnieszka Święto Zofia Michał Elżbieta Grażyna Wojciech".split(); ln="Kowalski Wiśniewska Wójcik Zieliński Dąbrowska Nowak Łukasik Źrebiec Jabłońska Mazur Pawłowski Górska".split(); ps=people(R,80,'de',big=.12); used=set()
    for p in ps:
        while True:
            a,b=R.choice(fn),R.choice(ln)
            if (a,b) not in used: break
        used.add((a,b)); p.first,p.last=a,b; had=p.email; fo=lambda s:fold(s.replace('ł','l').replace('Ł','L')).lower(); p.altemail=fo(a)+R.choice(['.','_',''])+fo(b)+'@'+R.choice(['jezionet.example','poczta.example']); p.email=p.altemail if had else None
        p.city,p.postcode=R.choice([('Jeziorko','27-188'),('Górne Pole','27-163'),('Młynki','27-021')]); p.road=R.choice(['ul. Młyńska','ul. Długa','ul. Szkolna','ul. Łąkowa']); p.street=p.road+' '+p.house
    for p in ps: p.altphone=p.altphone[1:]; p.phone=p.phone and p.phone[1:]
    sprinkle(ps,R,['@@','at',('since','31.04.2020')])
    return lst(File('klienci warsztat.csv',[last('Nazwisko'),first('Imię'),street('Ulica'),zipc('Kod pocztowy'),city('Miasto'),phone('Telefon',lambda p:f'{p.phone[:3]} {p.phone[3:6]} {p.phone[6:]}' if p.phone else ''),email('E-mail'),since('Klient od','%d.%m.%Y'),owes('Saldo',th=' ',de=',',cur='zł',curpos='post',sp=' '),may('Newsletter','tak','nie'),X('Uwagi',pick('','dzwonić po 18','',''))],delim=';',enc='cp1250',eol='\r\n',what='Polish, cp1250, 27-188, 1 234,50 zł, tak/nie'),ps)
@file
def h10(R):
    ps=people(R,120); sprinkle(ps,R,['cut','@@',('since','2019-02-30')])
    return lst(File('driftwood framing.csv',[name('Client'),Col('Address',('street','city','postcode'),lambda p:f'{p.street}; {p.city}; {p.postcode}'),phone('Phone',ph('()')),email('Email'),since('First job','%Y-%m-%d'),owes('Balance',cur='$'),may('Newsletter','Y','N'),X('Frame',pick('Oak','Gilt','','Plain, black'))],what='address in one cell with semicolons'),ps)
@file
def h11(R):
    ps=people(R,110,noemail=.3,nophone=.05); sprinkle(ps,R,['at','cut']); only=[p for p in ps if not p.bad and not p.email and p.phone]; ps=again(R,ps,8,('Table',),same=2,twin=3,twice=4)
    for j,p in enumerate(R.sample(only,12)):
        q=P(p); q.bad={}; q.phstyle=j%5; q.since=None
        if j%3==0: q.first=p.first.upper()
        if j%3==1: q.owes=R.randint(100,9999); q.house='77'; q.street='77 '+q.road
        if j%4==3: q.phone='555'+str(R.randint(2000000,9999999))   # same name, other phone, no email: somebody else
        i=next(k for k,x in enumerate(ps) if x is p); ps.insert(R.randint(i+1,len(ps)),q)
    st=['+1','()','.','','-']
    return lst(File('the copper kettle.csv',[name('guest',lambda p:(' '+N(p)+'  ') if int(p.id)%4==0 else N(p)),phone('phone',lambda p:usph(p,st[p.phstyle] if p.phstyle is not None else '-')),email('e-mail'),street('street'),city('town'),zipc('zip'),since('first visit','%b %-d, %Y'),owes('owes',cur='$'),may('may we write','Yes please','No thanks'),X('Table',pick('Window','By the stove',''))],what='no email: same name and phone written another way; three times the same person'),ps)
@file
def h12(R):
    ps=people(R,120); sprinkle(ps,R,['no',('since','20200230')]); good=[p for p in ps if not p.bad and p.email and p.phone]
    for p in R.sample(good,7): # a household on one email
        q=P(p); q.bad={}; q.first=R.choice([x for x in F_ if x!=p.first]); q.id=str(R.randint(1000,99999)); q.owes=0; ps.insert(R.randint(0,len(ps)),q)
    ps=again(R,ps,9,('DEPT',),twin=6)
    return lst(File('lumber_yard_accts.csv',[last('LAST'),first('FIRST'),X('DEPT',pick('Boards','Nails','','Doors')),email('EMAIL'),phone('PHONE',phmix),street('ADDR1'),city('CITY'),zipc('ZIP'),since('CUST_SINCE','%Y%m%d'),owes('BAL',th=''),may('EMAIL_OPT_IN','1','0')],what='households on one email; same name, other email; people twice'),ps)
@file
def h13(R):
    ps=people(R,160); ps.sort(key=lambda p:(p.last.lower(),p.first)); sprinkle(ps,R,['cut','@@','contact'])
    f=File('Address book.csv',[name('Name',LF),street('Street'),city('Town'),zipc('Zip'),phone('Phone',ph('-')),email('Email'),since('Since','%m/%d/%Y'),owes('Owes',neg='(x)')],quote='all',eol='\r\n',what='letter headings "- A -", "Page 2" + headings')
    f.line('"Elm Street Hardware"'); f.line(''); f.head(); L=None
    for i,p in enumerate(ps):
        if p.last[0].upper()!=L: L=p.last[0].upper(); f.noise(['- %s -'%L]+['']*7)
        f.row(p)
        if i%50==49: f.noise(['']*7+['Page %d'%(i//50+1)]); f.noise(['Elm Street Hardware']+['']*7); f.head(); f.noise(['- %s - (cont.)'%L]+['']*7)
    return f
@file
def h14(R):
    ps=people(R,150); ps.sort(key=lambda p:p.city); sprinkle(ps,R,['at','no',('since','31 Jun 2019')])
    f=File('delivery round.csv',[name('Customer'),street('Street'),city('Town'),zipc('Zip'),phone('Phone',ph('.')),email('Email'),since('Customer since','%d %b %Y'),owes('Owing',cur='$')],what='by town, page sums, carried and brought forward, "Continued overleaf"')
    f.head(); t=None; run=0; W=['']*8
    for i,p in enumerate(ps):
        if p.city!=t: t=p.city; f.noise([t]+W[1:])
        f.row(p); run+=p.owes
        if i%30==29 and i<len(ps)-1:
            f.noise(['Page total','','','','','','',money(run,cur='$')]); f.noise(['Continued overleaf']+W[1:]); f.line(''); f.head(); f.noise(['Brought forward','','','','','','',money(run,cur='$')]); f.noise([t+' (continued)']+W[1:])
    f.noise(['Total owing','','','','','','',money(run,cur='$')]); f.noise(['Customers: 150']+W[1:]); return f
@file
def h15(R):
    ps=people(R,140); sprinkle(ps,R,['@@',('phone','5.55236E+09'),('phone','5.55E+09'),('city','#N/A')])
    for i,p in enumerate(ps):
        p.raw={}
        if i%4==1 and p.postcode[0]=='0': p.raw['Zip']=p.postcode[1:]
        if i%9==5 and p.since: p.raw['Member since']=serial(p.since)
    return lst(File('Rock Hall - Sheet1.csv',[first('First'),last('Last'),zipc('Zip'),street('Street'),city('City'),phone('Cell',lambda p:p.phone+'.0' if p.phone else ''),email('Email'),since('Member since','%m/%d/%Y'),Col('Balance','owesCents',lambda p:('%.2f'%(p.owes/100)).rstrip('0').rstrip('.') if p.owes is not None else ''),may('Subscribed','TRUE','FALSE'),X('Shoe',pick('41','38.5','','44'))],eol='\r\n',what='some zips without their nought, phones as 5557125703.0, a few dates as day counts, TRUE/FALSE'),ps)
@file
def h16(R):
    ps=people(R,100); sprinkle(ps,R,['cut',('owesCents','#VALUE!'),('owesCents','#REF!')])
    st=[lambda c:'%d'%(c//100),lambda c:'%.1f'%(c/100),lambda c:'$ '+money(c),lambda c:'$'+money(c),lambda c:money(c),lambda c:money(c)+'-',lambda c:'-'+money(c),lambda c:'$%d'%(c//100)]
    for i,p in enumerate(ps):
        k=i%9
        if p.bad: continue
        if k==8: p.owes=0; p.raw={'Tab':'-0.00'}; continue
        if not p.owes: continue
        c=abs(p.owes); c=c//100*100 if k in(0,7) else (c//10*10 if k==1 else c); p.raw={'Tab':st[k](c)}; p.owes=-c if k in(5,6) else c
    return lst(File('corner cafe.csv',[name('Name'),phone('Phone',ph('-')),email('Email'),street('Street'),city('City'),zipc('ZIP'),since('Since','%m/%d/%Y'),owes('Tab'),X('Usual',pick('Flat white','Tea','','Two scones'))],what='money as 5, 5.5, -0.00, $ 12.00, 12.00-, $12 all mixed; #VALUE! in the money'),ps)
@file
def h17(R):
    ps=people(R,110,accents=False); sprinkle(ps,R,['@@','no',('since','Feb 30, 2019')])
    nick=['Bob','Peg','Chip','Dot','Red','Babs']
    for i,p in enumerate(ps):
        p.last=p.last.replace("'","’"); p.road=p.road.replace("'","’"); p.street=p.house+' '+p.road; p.city=p.city.replace("'","’")
        if i%8==2: p.first+=' "%s"'%nick[i%6]
        if i%8==6: p.first+=' (%s)'%nick[i%6]
        if i%20==9: p.first+=' '+'ABCDEJ'[i%6]+'.'
        if i%20==13: p.last+=' Jr.'
    return lst(File("Nan’s Yarns customers.csv",[name('Knitter'),email('Email address'),phone('Phone',ph('()')),street('Address'),city('Town'),zipc('Zip'),since('Customer since','%b %-d, %Y'),owes('Balance',cur='$'),may('OK to email?','Y','N'),X('Wool',pick('Merino','Alpaca','','“the blue one”'))],enc='cp1252',eol='\r\n',what='nicknames in quotes and brackets, J., Jr., curly apostrophes, cp1252'),ps)
@file
def h18(R):
    ps=people(R,120); sprinkle(ps,R,['at','cut','name']); ps=again(R,ps,7,('Dog',))
    return lst(File('kennel.csv',[X('Title',pick('Mrs','Mr','Ms','Miss','Dr')),last('Surname'),first('Forename'),street('Home address'),city('Town'),zipc('Postcode'),phone('Mobile',ph(' ')),email('E-mail address'),since('On the books since','%d/%m/%Y'),X('Last stay',vis('%d/%m/%Y')),owes('Owed',cur='$',neg='(x)'),may('Emails','yes','no'),X('Dog',pick('Rex','Biscuit','Mr. Pickles',''))],eol='\r\n',what='Title, Surname, Forename; d/m/Y; people twice'),ps)
@file
def h19(R):
    ps=people(R,95); sprinkle(ps,R,['@@','contact'])
    f=File('Harvest box members.csv',[first('First'),last('Last'),phone('Phone',ph('-')),email('Email'),street('Street'),city('Town'),zipc('Zip'),since('Since','%m/%d/%Y'),owes('Owes'),X('Size',pick('Small','Large',''))],eol='\r\n',what='two heading lines: groups over the real headings')
    f.noise(['Member','','Contact','','Address','','','Account','','Box']); return lst(f,ps)
@file
def h20(R):
    ps=people(R,80); sprinkle(ps,R,['no','cut'])
    f=File('orchard.csv',[name('Picker'),phone('Phone',ph('.')),email('Email'),street('Street'),city('Town'),zipc('Zip'),since('Since','%Y-%m-%d'),owes('Owes us',cur='$'),X('Apples',pick('Russet','Cox','',))],what='heading line once more at the very end, after a total')
    lst(f,ps); f.noise(['Totals','','','','','','',money(sum(p.owes for p in ps),cur='$'),'']); f.head(); return f
ODD=[('Ellen','Page'),('Jim','Street'),('Summer','Field'),('North','West'),('Ray','Total'),('Grace','Town'),('Will','Price'),('May','Day'),('June','March'),('Mark','Down'),('Rose','Garden'),('Art','Group'),('Guy','List'),('Marl','Bay'),('Frank','Birchmere'),('Penny','Post'),('Bill','Due'),('Carol','Service'),('Sum','Wong'),('Count','Basie'),('Ernest','Note'),('Dean','Report')]
def odd(R,ps):
    for (a,b),p in zip(ODD,R.sample(ps[4:],len(ODD))): rename(p,a,b)
@file
def h21(R):
    ps=people(R,120); odd(R,ps); sprinkle([p for p in ps if (p.first,p.last) not in ODD],R,['cut','@@'])
    nt=['','','Total','Page 2','End of report','Subtotal','Continued','see page 3 of the old book','Total loss, the blue vase','','Name?','Phone']
    o=[p for p in ps if (p.first,p.last) in ODD and not p.bad]
    for p in o[:4]: hurt(p,'contact')   # real people with an address and no way to reach them: these wait
    return lst(File('page street hardware.csv',[name('Name'),street('Street'),city('Town'),zipc('Zip'),phone('Phone',ph('-')),email('Email'),since('Since','%m/%d/%Y'),owes('Balance'),X('Notes',lambda p:nt[int(p.id)%12])],what='customers called Page, Street, Total, Summer Field, North West; notes saying Total, Page 2'),ps)
@file
def h22(R):
    ps=people(R,110); odd(R,ps)
    for a,p in zip(['Street','Page','Total','Town','Name','Phone'],ps[:3]): pass
    ps.sort(key=lambda p:p.last); sprinkle([p for p in ps if (p.first,p.last) not in ODD],R,['at','no'])
    o=[p for p in ps if (p.first,p.last) in ODD]
    for p in o[:9]: p.since=None; p.owes=None; p.raw={'Lane':''}   # thin rows: only a name and a way to reach them
    for p in o[:3]: p.email=p.email or p.altemail; p.phone=None
    return lst(File('bowling league.tsv',[name('Bowler',LF),email('Mail'),phone('Cell',ph('()')),since('Joined','%-m/%-d/%Y'),owes('Dues owed',cur='$'),X('Lane',pick('1','2','','7'))],delim='\t',what='"Page, Ellen", "Total, Ray", thin rows, no address at all'),ps)
@file
def h23(R):
    ps=people(R,320); sprinkle(ps,R,['@@','cut','at',('since','02/30/2018'),'no'])
    for i in R.sample(range(len(ps)),8):
        if not ps[i].bad: ps[i].street+=', Apt %d'%R.randint(1,19)
    ps=again(R,ps,20,('TYPE','AISLE'),twin=3,twice=3)
    return lst(File('NAILBIN_CUST_EXPORT.csv',[X('AISLE',pick('Paint','Rope','','Keys cut')),last('LAST'),first('FIRST'),phone('PHONE',phmix),email('EMAIL'),street('ADDR1'),city('CITY'),zipc('ZIP'),since('CUST_SINCE','%m/%d/%Y'),owes('BAL',th=''),may('EMAIL_OPT_IN','Y','N'),X('TYPE',pick('Trade','','',))],quote='raw',what='like pocket twine: unquoted "Apt 10", people twice, other column order'),ps)
@file
def h24(R):
    ps=people(R,260); sprinkle(ps,R,[('phone','5.55499E+09'),('phone','5.55071E+09'),('phone','5.5567E+09'),('street','#N/A'),('street','#N/A'),('city','#N/A'),'cut','no','at',('phone','##########')]); 
    for p in ps:
        if p.owes==0: p.owes=0
    return lst(File('Crow Hill Pottery - Sheet1.csv',[first('First name'),last('Last name'),email('Email'),phone('Mobile',ph('')),X('Wheel',pick('1','2','3','')),street('Street'),city('City'),zipc('Zip',lambda p:p.postcode.lstrip('0')),since('Joined',lambda p:serial(p.since) if p.since else ''),Col('Balance due','owesCents',lambda p:('%.2f'%(p.owes/100)).rstrip('0').rstrip('.')),may('Subscribed','TRUE','FALSE'),X('Last class',lambda p:serial(p.visit))],eol='\r\n',what='like Halfmoon: E+09, #N/A in street and town, day counts, zips without 0, second date'),ps)
@file
def h25(R):
    ps=people(R,170); sprinkle(ps,R,['@@',('since','30-02-2020'),('since','31-09-2023'),'cut']); onlyx(ps); ps=again(R,ps,8,('Stone',),twin=1)
    neg=['x CR','(x)']
    return lst(File('millstone-ledger-export.csv',[name('Account name',LF),phone('Tel.',ph('-')),email('Mail'),street('Deliver to'),city('Town'),zipc('Postcode'),X('Last order',vis('%d-%m-%Y')),since('Customer from','%d-%m-%Y'),Col('Outstanding','owesCents',lambda p:'' if p.owes is None else ' '+money(p.owes,neg=neg[int(p.id)%2],zero='-')+' '),Col('Do not email','mayEmail',lambda p:'x' if p.may is False else ''),X('Stone',pick('Granite','Slate','','Whatever is left'))],what='like saltbox: second date first, Last, First, CR and ( ), d-m-Y, people twice'),ps)
@file
def h26(R):
    ps=people(R,200); sprinkle(ps,R,['at','cut','@@','contact','name']); ps=again(R,ps,9,('Piece',))
    f=File('juniper_report_FINAL_v3.csv',[name('Client'),street('Address'),city('Town'),zipc('Post code'),phone('Telephone',ph('-')),email('E-mail'),since('First visit','%-d %b %Y'),owes('Balance',neg='x-'),X('Piece',pick('Ring','Brooch, loud','Pocket watch',''))],quote='all',eol='\r\n',bom=B_,what='like copperleaf: pages, "Page 2 of 5", people twice, BOM')
    f.line('"Juniper Jewellery Repair"'); f.line('"Client list, all"'); f.line('"Printed 11/23/2026 16:42"'); f.line('')
    pages(f,ps,'Juniper Jewellery Repair',46,of=True); f.line(''); f.noise(['End of report']+['']*8); return f
@file
def h27(R):
    ps=people(R,220,nomay=.1); sprinkle(ps,R,['cut','@@','no','contact']); ps=again(R,ps,10,('Column 11',),twin=2)
    return lst2(File('export(1).csv',[X('Column 1',lambda p:'R-'+p.id),Col('Column 2','last',lambda p:p.last+(' ' if p.pad else '')),Col('Column 3','first',lambda p:p.first),Col('Column 4','street',lambda p:p.street),Col('Column 5','city',lambda p:p.city),Col('Column 6','postcode',lambda p:p.postcode),Col('Column 7','email',lambda p:S(p.email)),Col('Column 8','phone',ph(' ')),Col('Column 9','since',da('%d/%m/%Y')),Col('Column 10','owesCents',mo(cur='$')),X('Column 11',pick('Sea stories','Maps','','Crime'))],heads=False,bom=B_,eol='\r\n',what='no headings with BOM: last, first, d/m/Y, $, people twice'),ps)
def lst2(f,ps): f.rows(ps); return f
@file
def h28(R):
    ps=people(R,90,'de',nophone=.08); sprinkle(ps,R,['@@',('since','31.02.2019'),'at'])
    return lst2(File('kunden_neu.csv',[X('Column 1',lambda p:p.id.zfill(5)),Col('Column 2','last',lambda p:p.last),Col('Column 3','first',lambda p:p.first),Col('Column 4','street',lambda p:p.street),Col('Column 5','postcode',lambda p:p.postcode),Col('Column 6','city',lambda p:p.city),Col('Column 7','email',lambda p:S(p.email)),Col('Column 8','phone',de_ph),Col('Column 9','since',da('%d.%m.%Y')),Col('Column 10','owesCents',mo(th='.',de=','))],delim=';',heads=False,enc='cp1252',eol='\r\n',what='German, no headings, cp1252, semicolons'),ps)
@file
def h29(R):
    ps=people(R,130); sprinkle(ps,R,['at','@@','name','contact'])
    return lst(File('wren-and-sons.csv',[name('Who'),street('Where'),city('Which town'),zipc('Zip'),email('Scribble to'),phone('Shout',ph('()')),since('With us from','%Y-%m-%d'),owes('In the red',cur='$'),may('Wants our post','yes','no'),X('Favourite tea',pick('Earl Grey','Mint','','Builder’s, strong'))],what='(judgement: "Wants our post") like fern: odd headings'),ps)
@file
def h30(R):
    ps=people(R,100,'de',big=.12); sprinkle(ps,R,['cut',('since','31.04.2018'),'contact']); ps=again(R,ps,6,('Hund',),twin=1)
    return lst(File('Hundesalon Kundschaft.csv',[name('Kunde'),Col('Adresse',('street','postcode','city'),lambda p:f'{p.street}\r\n{p.postcode} {p.city}'),phone('Telefon',de_ph),email('E-Mail'),since('Seit','%d.%m.%Y'),owes('Schuldet',th='.',de=',',neg='x-'),may('Post erlaubt per E-Mail','Ja','Nein'),X('Hund',pick('Dackel','Pudel, groß','','Mischling'))],delim=';',enc='cp1252',eol='\r\n',what='German, address on two lines in a cell, 59,77-, people twice'),ps)
@file
def h31(R):
    ps=people(R,140); sprinkle(ps,R,['no','at','name']); ps=again(R,ps,9,('table','eats'),same=1,twin=1)
    return lst(File('harbour supper club.csv',[name('guest',lambda p:(' '+N(p)+'  ') if int(p.id)%3==0 else N(p)+(' ' if p.pad else '')),phone('phone',ph('.')),email('e-mail'),street('street'),city('town'),zipc('zip'),since('first dinner','%-d %B %Y'),owes('owes',cur='$',neg='-x'),may('may we write','Yes please','No thanks'),X('table',pick('Window','By the stove','')),X('eats',pick('No onions, "not even a little"','Vegetarian','','No nuts'))],delim='\t',enc='utf-16-be',bom=b'\xfe\xff',eol='\r\n',what='like the long table: UTF-16 big-endian, padded, capitals, people twice'),ps)
@file
def h32(R):
    ps=people(R,110); sprinkle(ps,R,['@@','cut',('since','31/06/2017')])
    return lst(File('sail loft.csv',[X('Acct',lambda p:p.id),name('Customer'),street('Street'),city('Town'),zipc('Zip'),phone('Phone',ph('-')),email('Email'),since('Opened','%d/%m/%Y'),owes('Balance',neg='x DR' if 0 else '-x',cur='$',sp=' '),may('Mailing list','Y','N')],delim=';',quote='all',eol='\r\n',what='American shop, semicolons, everything quoted, $ 1,054.14, d/m/Y'),ps)
@file
def h33(R):
    ps=people(R,1900); sprinkle(ps,R,['@@','cut','at','no','contact','name',('since','20190231')]); ps=again(R,ps,100,('CLASS',),same=2,twin=7,twice=6)
    return lst(File('big_twine_customers.csv',[X('CLASS',pick('Trade','','')),first('FIRST'),last('LAST'),email('EMAIL'),street('ADDR1'),city('CITY'),zipc('ZIP'),phone('PHONE',phmix),since('CUST_SINCE','%Y%m%d'),owes('BAL',th=''),may('EMAIL_OPT_IN','1','0')],what='2,000 rows, people twice'),ps)
def ordn(d): return '%d%s'%(d,'th' if 10<d%100<14 else {1:'st',2:'nd',3:'rd'}.get(d%10,'th'))
@file
def h34(R):
    ps=people(R,90); sprinkle(ps,R,['cut',('since','31st June 2019')])
    return lst(File('bell ringers.csv',[name('Ringer'),phone('Phone',ph(' ')),email('Email'),street('Street'),city('Town'),zipc('Zip'),since('First rang',lambda p:f'{ordn(p.since.day)} {p.since:%B %Y}' if p.since else ''),X('Last rang',vis('%a %d %b %Y')),owes('Owes',cur='$'),may('Email OK','✓','✗')],what='5th July 2022, "Sat 05 Dec 2025" beside it'),ps)
@file
def h35(R):
    ps=people(R,100); sprinkle(ps,R,['at','no'])
    st=[lambda a,b,c:f'+1 ({a}) {b}-{c}',lambda a,b,c:f'1-{a}-{b}-{c}',lambda a,b,c:f'({a}){b}-{c}',lambda a,b,c:f'{a}/{b}-{c}',lambda a,b,c:f'+1-{a}-{b}-{c}',lambda a,b,c:f'+1{a}{b}{c}',lambda a,b,c:f'{a}-{b}{c}',lambda a,b,c:f'({a}) {b} {c}',lambda a,b,c:f'1 {a} {b} {c}']
    return lst(File('lighthouse gifts.csv',[name('Shopper'),phone('Phone',lambda p:st[int(p.phone)%9](p.phone[:3],p.phone[3:6],p.phone[6:]) if p.phone else ''),email('Email'),street('Street'),city('Town'),zipc('Zip',lambda p:p.postcode+('-%04d'%(int(p.id)%9999) if 0 else '')),since('Since','%Y-%m-%d 00:00:00'),owes('Store tab')],what='more ways of writing a phone, dates with 00:00:00'),ps)
@file
def h36(R):
    ps=people(R,130); sprinkle(ps,R,['@@','cut','contact']); ps=again(R,ps,8,('Locker',))
    f=File('gym floor.csv',[name('MEMBER',lambda p:LF(p).upper()),phone('PHONE',ph('()')),email('EMAIL'),street('ADDRESS'),city('CITY'),zipc('ZIP'),since('SINCE','%m/%d/%y'),owes('OWES',neg='x-'),X('Locker',lambda p:'ABK'[int(p.id)%3]+str(int(p.id)%25))],eol='\r\n',what='names in capitals, pages with "Page 2" alone on a line, count at the end, people twice')
    f.line('HARROW GYM,,,,,,,,'); f.line('MEMBERS AS OF 11/23/2026,,,,,,,,'); f.head()
    for i,p in enumerate(ps):
        f.row(p)
        if i%45==44: f.noise(['Page %d'%(i//45+1)]+['']*8); f.noise(['HARROW GYM']+['']*8); f.head()
    f.noise(['%d members'%len(ps)]+['']*8); f.noise(['']*6+['TOTAL',money(sum(p.owes or 0 for p in ps),neg='x-'),'']); return f
@file
def h37(R):
    ps=people(R,120); sprinkle(ps,R,['no','@@',('since','31.04.2019')]); 
    for i in R.sample(range(len(ps)),7):
        if not ps[i].bad: ps[i].street+=', Apt %d'%R.randint(1,19)
    return lst2(File('clients_old_system.csv',[X('Column 1',lambda p:p.id.zfill(6)),Col('Column 2','name',N),Col('Column 3','street',lambda p:p.street),Col('Column 4','city',lambda p:p.city),Col('Column 5','postcode',lambda p:p.postcode),Col('Column 6','phone',phmix),Col('Column 7','email',lambda p:S(p.email)),Col('Column 8','since',da('%d.%m.%Y')),Col('Column 9','owesCents',mo(th='')),X('Column 10',yn('yes','no'))],heads=False,quote='raw',what='no headings AND unquoted "Apt 10", yes/no (kept as extra)'),ps)
@file
def h38(R):
    ps=people(R,100,nosince=.02); sprinkle(ps,R,['cut',('phone','#N/A'),('since','#VALUE!'),('postcode','#REF!')])
    return lst(File('Moth & Moon - Sheet2.csv',[since('Joined',lambda p:serial(p.since) if p.since else ''),name('Name'),street('Street'),city('City'),zipc('Zip',lambda p:p.postcode.lstrip('0')),phone('Mobile',lambda p:'1'+p.phone if p.phone else ''),email('Email'),Col('Balance due','owesCents',lambda p:('%.2f'%(p.owes/100)).rstrip('0').rstrip('.')),may('Subscribed','TRUE','FALSE'),X('Deposit',pick('20','0','12.5')),X('Candle',pick('Fig','Cedar',''))],eol='\r\n',what='#N/A phone, #VALUE! date, #REF! zip, deposit beside balance'),ps)
@file
def h39(R):
    ps=people(R,300); sprinkle(ps,R,['@@','cut','contact'])
    f=File('mill lane bakery.csv',[name('Customer',LF),phone('Phone',phmix),email('Email'),street('Street'),city('City'),zipc('ZIP'),since('Since','%-m/%-d/%y'),owes('On the tab',th=''),X('Usual',pick('Rye','Seeded','','Country loaf'))],delim='\t',what='like old mill bakery, TOTAL written 17262.45 without a comma')
    f.head(); f.rows(ps); f.line(''); f.noise(['TOTAL','300 customers','','','','','',money(sum(p.owes for p in ps),th=''),'']); return f
@file
def h40(R):
    ps=people(R,140); sprinkle(ps,R,['at','no']); return lst2(File('twine_nohead.csv',[Col('Column 1','last',lambda p:p.last),Col('Column 2','first',lambda p:p.first),X('Column 3',lambda p:'Trade' if int(p.id)%4==0 else ''),Col('Column 4','email',lambda p:S(p.email)),Col('Column 5','street',lambda p:p.street),Col('Column 6','city',lambda p:p.city),Col('Column 7','postcode',lambda p:p.postcode),Col('Column 8','phone',phmix),Col('Column 9','since',da('%Y%m%d'))],heads=False,what='no headings, a column that says Trade or nothing before the town'),ps)
@file
def h41(R):
    ps=people(R,150); sprinkle(ps,R,['@@',('phone','5.55499E+09'),('street','#N/A')]); return lst2(File('Sheet1.csv',[Col('Column 1','first',lambda p:p.first),Col('Column 2','last',lambda p:p.last),Col('Column 3','phone',ph('')),Col('Column 4','email',lambda p:S(p.email)),Col('Column 5','street',lambda p:p.street),Col('Column 6','city',lambda p:p.city),Col('Column 7','postcode',lambda p:p.postcode.lstrip('0')),Col('Column 8','since',lambda p:serial(p.since) if p.since else ''),Col('Column 9','owesCents',lambda p:('%.2f'%(p.owes/100)).rstrip('0').rstrip('.')),X('Column 10',pick('Back','Wrist','','Left knee'))],heads=False,eol='\r\n',what='Halfmoon without its headings: balance 0 for half of them'),ps)
@file
def h42(R):
    ps=people(R,100); sprinkle(ps,R,['cut',('since','31/04/2019')]); return lst2(File('riding school.csv',[Col('Column 1','name',N),Col('Column 2','phone',ph('-')),Col('Column 3','email',lambda p:S(p.email)),X('Column 4',lambda p:p.birth.strftime('%d/%m/%Y')),Col('Column 5','street',lambda p:p.street),Col('Column 6','city',lambda p:p.city),Col('Column 7','postcode',lambda p:p.postcode),Col('Column 8','since',da('%d/%m/%Y')),Col('Column 9','owesCents',mo())],heads=False,what='no headings, a birthday column and a since column'),ps)
@file
def h43(R):
    ps=people(R,100)
    for p in ps:
        p.city,p.postcode=R.choice([('Wattle Creek','3163'),('Marl Bay','4188'),('Gumnut Flat','2021')]); had=p.phone; p.altphone='0455'+str(R.randint(100000,999999)); p.phone=p.altphone if had else None
    sprinkle(ps,R,['@@',('since','31/06/2020')]); return lst(File('Surf shop customers.csv',[name('Name'),email('Email'),phone('Mobile',lambda p:f'{p.phone[:4]} {p.phone[4:7]} {p.phone[7:]}' if p.phone else ''),street('Address'),city('Suburb'),zipc('Postcode'),since('Customer since','%d/%m/%Y'),owes('Balance',cur='$'),may('Newsletter','Y','N')],what='Australian: postcodes have four digits, phones ten'),ps)
@file
def h44(R):
    ps=people(R,120); ps.sort(key=lambda p:p.last.lower()); sprinkle(ps,R,['no','@@'])
    f=File('Members A-Z.csv',[last('Surname'),first('First name'),street('Street'),city('Town'),zipc('Zip'),phone('Phone',ph('-')),email('Email'),since('Joined','%m/%d/%Y'),owes('Owes')],what='letter headings A, B, C over Surname / First name columns'); f.head(); L=None
    for p in ps:
        if p.last[0].upper()!=L: L=p.last[0].upper(); f.noise([L]+['']*8)
        f.row(p)
    return f
@file
def h45(R):
    ps=people(R,60); sprinkle(ps,R,['cut']); f=File('kayaks.csv',[Col('Column 1','name',N),Col('Column 2','email',lambda p:S(p.email)),Col('Column 3','phone',ph('-')),Col('Column 4','street',lambda p:p.street),Col('Column 5','city',lambda p:p.city),Col('Column 6','postcode',lambda p:p.postcode),Col('Column 7','since',da('%m/%d/%Y'))],heads=False,what='shop name on top, no headings'); f.line('Tidewater Kayaks'); f.line(''); f.rows(ps); return f
# ------------------------------------------------ tiny ones
def tiny(R,n,**k): return people(R,n,noemail=0,nophone=0,nosince=0,nomay=0,**k)
@file
def t01(R):
    ps=tiny(R,2); return lst(File('two.csv',[name('Name'),email('Email'),phone('Phone'),since('Since','%m/%d/%Y'),owes('Owes',cur='$')],what='2 rows with headings'),ps)
@file
def t02(R):
    ps=tiny(R,2); return lst2(File('two more.csv',[Col('Column 1','name',N),Col('Column 2','email',lambda p:S(p.email)),Col('Column 3','phone',ph('-')),Col('Column 4','street',lambda p:p.street),Col('Column 5','city',lambda p:p.city),Col('Column 6','postcode',lambda p:p.postcode)],heads=False,what='2 rows, no headings'),ps)
@file
def t03(R):
    ps=tiny(R,3); ps[1].bad={'name':''}; return lst(File('market stall.csv',[name('Reader'),street('Lives at'),city('Town'),zipc('Zip'),email('Write to'),phone('Ring',ph('()')),since('Reader since','%Y-%m-%d'),owes('Owes us',cur='$'),may('Newsletter','yes','no')],what='3 rows, one without a name'),ps)
@file
def t04(R):
    ps=tiny(R,5,region='de'); ps[2].bad={'since':'31.02.2019'}; return lst(File('Imkerei.csv',[last('Nachname'),first('Vorname'),street('Straße'),zipc('PLZ'),city('Ort'),email('E-Mail'),phone('Telefon',de_ph),since('Kunde seit','%d.%m.%Y'),owes('Offener Betrag',th='.',de=','),may('Newsletter','ja','nein')],delim=';',enc='cp1252',eol='\r\n',what='5 rows, German, cp1252'),ps)
@file
def t05(R):
    ps=tiny(R,4); a=ps[1]; q=P(a); q.first=a.first.upper(); q.email=a.email.upper(); q.phone=None; q.owes=4200; q.since=None; r=P(a); r.phone='5552223344'; r.owes=None; r.since=None; r.street='9 Main St'; ps=[ps[0],a,q,ps[2],r,ps[3]]
    return lst(File('six.csv',[name('Name'),phone('Phone',phmix),email('Email'),street('Street'),city('Town'),zipc('Zip'),since('Since','%b %-d, %Y'),owes('Owes',cur='$')],what='6 rows, one person three times'),ps)
@file
def t06(R):
    ps=tiny(R,13); bademail(ps[5],'cut')
    f=File('choir dues.csv',[name('Singer',LF),phone('Phone'),email('Email'),since('Since','%-m/%-d/%y'),owes('Dues')],delim='\t',what='title, 13 rows, total')
    f.line('Choir dues 2026'); f.line(''); f.head(); f.rows(ps); f.line(''); f.noise(['TOTAL','13 singers','','',money(sum(p.owes for p in ps))]); return f
@file
def t07(R):
    ps=people(R,6); 
    for p in ps: p.phone=p.altphone; p.email=None
    return lst2(File('phone list.txt',[Col('Column 1','name',N),Col('Column 2','phone',ph('-'))],heads=False,what='6 rows, name and phone, no headings'),ps)
@file
def t08(R):
    ps=tiny(R,10); bademail(ps[7],'no'); return lst(File('bee supplies.csv',[name('Name'),Col('Address',('street','city','postcode'),lambda p:f'{p.street}\r\n{p.city} {p.postcode}'),phone('Phone',phmix),email('Email address'),since('Customer since','%m/%d/%Y'),owes('Account'),may('OK to email?','Y','N'),X('Notes',pick('','Pays in May, always','Allergic to bees.\r\nBuys honey anyway'))],bom=B_,eol='\r\n',what='10 rows, address on two lines, BOM'),ps)
@file
def t09(R):
    ps=tiny(R,7); ps[4].bad={'phone':'5.55499E+09'}; return lst(File('Sunday class - Sheet1.csv',[first('First name'),last('Last name'),phone('Mobile',ph('')),email('Email'),street('Street'),city('City'),zipc('Zip',lambda p:p.postcode.lstrip('0')),since('Joined',lambda p:serial(p.since)),Col('Balance due','owesCents',lambda p:('%.2f'%(p.owes/100)).rstrip('0').rstrip('.')),may('Subscribed','TRUE','FALSE')],eol='\r\n',what='7 rows, day counts, E+09, zips without 0'),ps)
@file
def t10(R):
    ps=tiny(R,4); ps[0].since=dt.date(2019,4,3); ps[1].since=dt.date(2020,11,25); ps[2].since=dt.date(2021,6,7); ps[3].since=dt.date(2018,2,9)
    return lst(File('pottery evening.csv',[name('Account name'),email('Mail'),phone('Tel.'),since('Customer from','%d/%m/%Y'),owes('Outstanding',zero=' - ',neg='x CR')],what='4 rows, one date says day first'),ps)
@file
def t11(R):
    ps=tiny(R,12)
    for p in ps: bademail(p,['@@','at','cut','no'][int(p.id)%4])
    return lst(File('all wrong.csv',[name('Name'),email('Email'),phone('Phone'),street('Street'),city('Town'),zipc('Zip')],what='12 rows, no email is one: all wait'),ps)
@file
def t12(R):
    ps=tiny(R,1); return lst(File('one.csv',[name('Name'),email('Email'),phone('Phone'),street('Street'),city('Town'),zipc('Zip'),owes('Owes',cur='$')],what='1 row'),ps)
@file
def t14(R):
    ps=tiny(R,3); return lst2(File('three.csv',[Col('Column 1','first',lambda p:p.first),Col('Column 2','last',lambda p:p.last),Col('Column 3','email',lambda p:S(p.email)),Col('Column 4','phone',ph('-')),Col('Column 5','street',lambda p:p.street),Col('Column 6','city',lambda p:p.city),Col('Column 7','postcode',lambda p:p.postcode)],heads=False,what='3 rows, no headings, first and last name apart'),ps)
@file
def t13(R):
    ps=tiny(R,15,emailstyle='_'); ps=again(R,ps,3,(),same=0,twin=1); bademail(ps[2],'@@') if not any(nk(N(x))==nk(N(ps[2])) for x in ps if x is not ps[2]) else 0
    return lst(File('supper guests.csv',[name('guest',lambda p:(' '+N(p)+'  ') if int(p.id)%3==0 else N(p)),email('e-mail'),phone('phone',ph(' ')),street('street'),city('town'),zipc('zip'),since('first dinner','%b %-d, %Y'),owes('owes',cur='$'),may('may we write','Yes please','No thanks')],delim='\t',enc='utf-16',eol='\r\n',what='19 rows, UTF-16, people twice'),ps)
def main():
    for d in('files','truth'):
        os.makedirs(os.path.join(HERE,d),exist_ok=True)
        for x in os.listdir(os.path.join(HERE,d)): os.remove(os.path.join(HERE,d,x))
    for i,fn in enumerate(ALL):
        f=fn(random.Random(31000+i)); b,t=f.build(); k=fn.__name__; t['id']=k
        t['customers']=[{k:v for k,v in c.items() if k!='_rows'} for c in replay([r['rec'] for r in t['records'] if not r['waits']])]
        open(os.path.join(HERE,'files',k+' '+f.name),'wb').write(b); json.dump(t,open(os.path.join(HERE,'truth',k+'.json'),'w'),ensure_ascii=False,indent=0)
    print(len(ALL),'files written')
if __name__=='__main__': main()
