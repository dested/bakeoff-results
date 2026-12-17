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

@file
def f01(R):
    ps=people(R,140); sprinkle(ps,R,['@@','cut','contact',('since','31.02.2019'),('since','30.02.2021')])
    ps=dup(R,ps,8,('caps','nosince'))
    f=File('till export 14.csv',[Col('Customer No','x',lambda p:p.id),Col('Surname','last',lambda p:p.last),Col('Forename','first',lambda p:p.first),Col('Tel','phone',phmix),Col('Mail','email',lambda p:S(p.email)),Col('Street','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Postcode','postcode',lambda p:p.postcode),Col('Since','since',da('%d.%m.%Y')),Col('Balance','owesCents',mo(th='.',de=',',cur='€',sp=' ')),Col('Newsletter','mayEmail',yn('Y','N'))],enc='cp1252',eol='\r\n',delim=';',what='sep=; line, cp1252, EUR 1.234,56, dd.mm.yyyy')
    f.line('sep=;'); f.head(); f.rows(ps); return f
@file
def f02(R):
    ps=people(R,120); sprinkle(ps,R,['at','no','name'])
    f=File('Chalk book.txt',[Col('Who','name',N),Col('Ring them on','phone',ph(' ')),Col('Write to them at','email',lambda p:S(p.email)),Col('Where they live','street',lambda p:p.street),Col('Which town','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('With us since','since',da('%-d %b %Y')),Col('Chalked up','owesCents',mo(cur='$')),Col('Letters?','mayEmail',yn('yes please','no thanks')),Col('The usual','x',lambda p:['Flat white','Cortado, oat','Pot of "builders"',''][int(p.id)%4])],enc='mac_roman',eol='\r',delim='\t',what='Mac Roman, CR-only, tabs, odd headings')
    f.head(); f.rows(ps); return f
@file
def f03(R):
    ps=people(R,200,nosince=.03); sprinkle(ps,R,['@@','at',('since','2021-02-30T09:00:00Z')])
    f=File('customers_export_20261102.csv',[Col('customerId','x',lambda p:'cus_'+p.id),Col('lastName','last',lambda p:p.last),Col('firstName','first',lambda p:p.first),Col('emailAddress','email',lambda p:S(p.email)),Col('phoneNumber','phone',ph('')),Col('streetAddress','street',lambda p:p.street),Col('city','city',lambda p:p.city),Col('zipCode','postcode',lambda p:p.postcode),Col('createdAt','since',lambda p:p.since.strftime('%Y-%m-%d')+'T%02d:22:31Z'%(int(p.id)%24) if p.since else ''),Col('lastVisitAt','x',lambda p:p.visit.strftime('%Y-%m-%dT17:05:00Z')),Col('balanceDue','owesCents',mo(th='')),Col('marketingOptIn','mayEmail',yn('true','false'))],enc='utf-16-be',bom=b'\xfe\xff',eol='\r\n',what='UTF-16BE BOM, camelCase, ISO with time')
    f.head(); f.rows(ps); return f
@file
def f04(R):
    ps=people(R,90,'de'); sprinkle(ps,R,['@@',('since','31.4.19'),'contact'])
    f=File('Kunden Fahrradladen.csv',[Col('Name','name',N),Col('Anschrift',('street','postcode','city'),lambda p:f'{p.street}, {p.postcode} {p.city}'),Col('Rufnummer','phone',de_ph),Col('Mailadresse','email',lambda p:S(p.email)),Col('Kunde seit','since',lambda p:f'{p.since.day}.{p.since.month}.{p.since:%y}' if p.since else ''),Col('Saldo','owesCents',mo(th='.',de=',',cur='€',curpos='post',sp=' ')),Col('Werbung erlaubt','mayEmail',yn('J','N')),Col('Fahrrad','x',lambda p:['Hollandrad','Rennrad','','Lastenrad'][int(p.id)%4])],enc='utf-16-le',bom=b'',eol='\r\n',delim=';',what='UTF-16LE without BOM, German, whole address in one cell')
    f.head(); f.rows(ps); return f
@file
def f05(R):
    ps=people(R,180); sprinkle(ps,R,['cut','no',('since','20190231')])
    def soft(p,t): pass
    f=File('CUSTMAST.TXT',[Col('CUST_NO','x',lambda p:p.id.zfill(6)),Col('CUST_NAME','name',lambda p:(p.last+', '+p.first).upper()),Col('HOUSE_NO','street',lambda p:p.house),Col('STREET_NAME','street',lambda p:p.road.upper()),Col('TOWN','city',lambda p:p.city.upper()),Col('POST_CODE','postcode',lambda p:p.postcode),Col('TEL_NO','phone',ph('')),Col('E_MAIL','email',lambda p:S(p.email)),Col('OPEN_DATE','since',da('%Y%m%d')),Col('LAST_SALE_DATE','x',vis('%Y%m%d')),Col('CUR_BAL','owesCents',mo(th='',neg='x CR')),Col('MAIL_OK','mayEmail',yn('Y','N'))],enc='cp850',eol='\r\n',delim='|',trail='|',what='pipes + trailing pipe, house number in own column, 12.00 CR, yyyymmdd, caps')
    f.head(); f.rows(ps); return f
@file
def f06(R):
    ps=people(R,160,nosince=.02)
    for i,p in enumerate(ps):
        if p.since and p.since.day>12 and i not in(40,97,131): p.since=p.since.replace(day=1+p.since.day%12)
    for i in(40,97,131): ps[i].since=dt.date(2016+i%5,3+i%7,14+i%9)
    sprinkle(ps,R,['at','@@'])
    f=File('zoes list.csv',[Col('Name','name',N),Col('E-mail','email',lambda p:S(p.email)),Col('Telephone','phone',ph('()')),Col('Address','street',lambda p:p.street),Col('City','city',lambda p:p.city),Col('ZIP','postcode',lambda p:p.postcode),Col('Member since','since',da('%m/%d/%Y')),Col('Last visit','x',vis('%m/%d/%Y')),Col('Owes','owesCents',mo(neg='(x)'))],eol='\r\n',what='double-encoded UTF-8, mm/dd with three rows that tell, (12.00)')
    f.enc2='cp1252'; f.head(); f.rows(ps); return f
@file
def f07(R):
    ps=people(R,110,'nl'); sprinkle(ps,R,['@@','cut',('since','31-11-2020')])
    f=File('klanten.csv',[Col('Klantnr','x',lambda p:p.id),Col('Achternaam','last',lambda p:p.last),Col('Voornaam','first',lambda p:p.first),Col('Straat','street',lambda p:p.road),Col('Huisnr','street',lambda p:p.house),Col('Postcode','postcode',lambda p:p.postcode),Col('Plaats','city',lambda p:p.city),Col('Telefoon','phone',lambda p:p.phone[:4]+'-'+p.phone[4:] if p.phone else ''),Col('E-mailadres','email',lambda p:S(p.email)),Col('Klant sinds','since',da('%d-%m-%Y')),Col('Openstaand','owesCents',mo(th='.',de=',')),Col('Nieuwsbrief','mayEmail',yn('ja','nee'))],enc='cp850',eol='\r\n',delim=';',what='Dutch, cp850, house number after street, dd-mm-yyyy')
    f.head(); f.rows(ps); return f
@file
def f08(R):
    ps=people(R,120,'fr'); sprinkle(ps,R,['at','no',('since','31/06/2018')])
    f=File('clients librairie.csv',[Col('Nom','last',lambda p:p.last.upper()),Col('Prénom','first',lambda p:p.first),Col('Courriel','email',lambda p:S(p.email)),Col('Téléphone','phone',lambda p:' '.join([p.phone[:4],p.phone[4:6],p.phone[6:8],p.phone[8:]]) if p.phone else ''),Col('Adresse','street',lambda p:p.street),Col('Code postal','postcode',lambda p:p.postcode),Col('Ville','city',lambda p:p.city),Col('Client depuis','since',da('%d/%m/%Y')),Col('Solde dû','owesCents',mo(th='\xa0',de=',',cur='€',curpos='post',sp='\xa0')),Col("Lettre d'information",'mayEmail',yn('oui','non')),Col('Remarques','x',lambda p:['','Aime les polars ; paie en retard','Commande « spéciale »'][int(p.id)%3])],enc='cp1252',eol='\r\n',delim=';',what='French, cp1252, nbsp thousands, oui/non')
    f.head(); f.rows(ps); return f
MES="ene feb mar abr may jun jul ago sep oct nov dic".split()
@file
def f09(R):
    ps=people(R,100,'es'); sprinkle(ps,R,['@@',('since','31-feb-2019'),'contact'])
    f=File('clientes taller.csv',[Col('Cliente','name',LF),Col('Correo electrónico','email',lambda p:S(p.email)),Col('Teléfono','phone',lambda p:p.phone[:4]+' '+p.phone[4:] if p.phone else ''),Col('Domicilio','street',lambda p:p.street),Col('C.P.','postcode',lambda p:p.postcode),Col('Población','city',lambda p:p.city),Col('Fecha de alta','since',lambda p:f'{p.since.day:02d}-{MES[p.since.month-1]}-{p.since.year}' if p.since else ''),Col('Debe','owesCents',mo(th='.',de=',')),Col('Acepta correos','mayEmail',yn('Sí','No')),Col('Vehículo','x',lambda p:['Furgoneta','','Moto'][int(p.id)%3])],bom=b'\xef\xbb\xbf',eol='\r\n',delim=';',what='Spanish, BOM, 12-ene-2019, Last, First')
    f.head(); f.rows(ps); return f
@file
def f10(R):
    ps=people(R,150,emailstyle='.'); sprinkle(ps,R,['@@','no',('since','31/04/2019')])
    f=File('list.csv',[Col('Column 1','last',lambda p:p.last),Col('Column 2','first',lambda p:p.first),Col('Column 3','street',lambda p:p.street),Col('Column 4','city',lambda p:p.city),Col('Column 5','postcode',lambda p:p.postcode),Col('Column 6','phone',ph('.')),Col('Column 7','email',lambda p:S(p.email)),Col('Column 8','since',da('%d/%m/%Y')),Col('Column 9','x',lambda p:['Pottery','Glazing','Throwing',''][int(p.id)%4])],heads=False,delim=';',what='no headings, last and first in separate columns')
    f.rows(ps); return f
@file
def f11(R):
    ps=people(R,210); ps.sort(key=lambda p:p.city); sprinkle(ps,R,['cut','@@','at'])
    f=File('Customer Ledger.csv',[Col('Customer','name',LF),Col('Street','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('Phone','phone',ph('()')),Col('Email','email',lambda p:S(p.email)),Col('Opened','since',da('%m/%d/%Y')),Col('Amount owed','owesCents',mo(neg='(x)',cur='$'))],quote='all',eol='\r\n',what='title, headings on line 4, repeated per page, town sections, subtotals, grand total')
    f.line('"Harrow Feed & Seed"'); f.line('"Customer ledger as of 11/30/2026"'); f.line(''); f.head(); last=None; sub=0; tot=0; n=0; k=0; pg=1
    for i,p in enumerate(ps):
        if p.city!=last:
            if last: f.noise(['Subtotal '+last,'','','','','','',money(sub,neg='(x)',cur='$')]); f.line('')
            f.noise([p.city.upper()]+['']*7); last=p.city; sub=0
        f.row(p); sub+=p.owes; tot+=p.owes
        if i%48==47: f.noise(['Page %d of 5'%pg]+['']*7); pg+=1; f.head()
    f.noise(['Subtotal '+last,'','','','','','',money(sub,neg='(x)',cur='$')]); f.noise(['Grand total','%d accounts'%len(ps),'','','','','',money(tot,neg='(x)',cur='$')]); return f
@file
def f12(R):
    ps=people(R,90); sprinkle(ps,R,['no','cut'])
    f=File('newsletter list (copy).csv',[Col('Name','name',LF),Col('Phone','phone',ph('-')),Col('Email','email',lambda p:S(p.email)),Col('Street','street',lambda p:p.street),Col('City','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('Joined','since',da('%Y-%m-%d')),Col('Balance','owesCents',mo()),Col('Subscribed','mayEmail',yn('Subscribed','Unsubscribed'))],wrap=True,eol='\r\n',what='every line wrapped in quotes (exported twice)')
    f.head(); f.rows(ps); return f
@file
def f13(R):
    ps=people(R,130); sprinkle(ps,R,['at','@@','name'])
    notes=['Said "hello" to us','Pays late\nbut pays','','Likes "Old Spice", nothing else','wants\n2 dozen\n\nby Friday']
    f=File('florist.csv',[Col('Client name','name',N),Col('Notes','x',lambda p:notes[int(p.id)%5]),Col('Mobile','phone',ph('.')),Col('Email','email',lambda p:S(p.email)),Col('Address','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Postcode','postcode',lambda p:p.postcode),Col('First order','since',da('%d %B %Y')),Col('Due','owesCents',mo(cur='£',neg='-x')),Col('Emails ok','mayEmail',yn('Y','N'))],what='unescaped inner quotes, line breaks in cells, pounds')
    def ser(c): return ','.join(('"'+x+'"') if (x and ('"' in x or ',' in x or '\n' in x)) else x for x in c)
    f.head(); [f.row(p,ser) for p in ps]; return f
@file
def f14(R):
    ps=people(R,170); sprinkle(ps,R,['cut','@@'])
    for i in R.sample(range(len(ps)),9):
        if not ps[i].bad: ps[i].street+=', Apt %d'%R.randint(1,19)
    f=File('hardware-accounts.csv',[Col('ACCT','x',lambda p:p.id),Col('NAME','name',N),Col('EMAIL','email',lambda p:S(p.email)),Col('STREET','street',lambda p:p.street),Col('CITY','city',lambda p:p.city),Col('ZIP','postcode',lambda p:p.postcode),Col('PHONE','phone',ph('-')),Col('BAL_DUE','owesCents',mo()),Col('SINCE','since',da('%m/%d/%Y')),Col('TERMS','x',lambda p:['Net 30','COD',''][int(p.id)%3])],quote='raw',what='nothing quoted: commas loose inside addresses and amounts (1,234.56)')
    f.head(); f.rows(ps); return f
@file
def f15(R):
    ps=people(R,140); sprinkle(ps,R,['at','no','contact'])
    f=File('dog groomer.tsv',[Col('Owner','name',N),Col('Phone','phone',phmix),Col('Email','email',lambda p:S(p.email)),Col('Street','street',lambda p:p.street),Col('City','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('Owes','owesCents',mo(zero='')),Col('OK to email','mayEmail',yn('y','n')),Col('Since','since',da('%b %-d, %Y')),Col('Dog','x',lambda p:['','Biscuit','','Mr. Pickles',''][int(p.id)%5])],delim='\t',what='short rows: trailing empty cells missing; some rows with extra trailing tabs')
    for p in ps:
        if p.owes==0: p.owes=None
    f.head()
    for i,p in enumerate(ps): f.row(p,lambda c:'\t'.join(c).rstrip('\t')+('\t\t\t\t' if i%37==5 else ''))
    return f
@file
def f16(R):
    ps=people(R,190); sprinkle(ps,R,[('phone','5.55E+09'),('phone','5.55236E+09'),('street','#REF!'),('street','#N/A'),('since','########'),'cut'])
    f=File('Book1.csv',[Col('First','first',lambda p:p.first),Col('Last','last',lambda p:p.last),Col('Cell','phone',ph('')),Col('Email','email',lambda p:S(p.email)),Col('Street','street',lambda p:p.street),Col('City','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode.lstrip('0')),Col('Start date','since',lambda p:serial(p.since) if p.since else ''),Col('Last seen','x',lambda p:serial(p.visit)),Col('Tab','owesCents',lambda p:('%g'%(p.owes/100)) if p.owes%100 else str(p.owes//100)),Col('Email ok','mayEmail',yn('TRUE','FALSE'))],enc='cp1252',eol='\r\n',what='spreadsheet damage: serial dates, lost zeros, 5.55E+09, #REF!, ####')
    f.head(); f.rows(ps); return f
@file
def f17(R):
    ps=people(R,150,'de',emailstyle='.'); sprinkle(ps,R,['cut','@@'])
    f=File('Mitglieder Ruderverein.csv',[Col('Mitglied','name',lambda p:p.last+' '+p.first),Col('Wohnort',('postcode','city'),lambda p:p.postcode+' '+p.city),Col('Straße','street',lambda p:p.street),Col('Mail','email',lambda p:S(p.email)),Col('Tel. privat','phone',de_ph),Col('Geburtstag','x',lambda p:p.birth.strftime('%d.%m.%Y')),Col('Eintritt','since',da('%d.%m.%Y')),Col('Rückstand','owesCents',mo(th='.',de=',',neg='x-')),Col('Rundbrief','mayEmail',yn('ja','nein'))],enc='cp1252',eol='\r\n',delim=';',what='"Last First" without comma, PLZ Ort in one cell, birthday next to joining date, 12,00-')
    f.head(); f.rows(ps); return f
@file
def f18(R):
    ps=people(R,100,accents=False); sprinkle(ps,R,['cut',('since','02/30/20')])
    W=[28,16,44,24,18,8,10,12]
    cols=[Col('NAME','name',lambda p:(p.last+', '+p.first).upper()),Col('PHONE','phone',ph('()')),Col('EMAIL','email',lambda p:S(p.email).upper()),Col('ADDRESS','street',lambda p:p.street.upper()),Col('CITY','city',lambda p:p.city.upper()),Col('ZIP','postcode',lambda p:p.postcode),Col('SINCE','since',da('%m/%d/%y')),Col('BALANCE','owesCents',mo(neg='x-'))]
    f=File('PRINTOUT.TXT',cols,delim='|',eol='\r\n',enc='cp850',what='padded cells between pipes, caps, rule lines, 12.00-')
    ser=lambda c:'|'.join(x.ljust(w) for x,w in zip(c,W))
    f.line('+'.join('-'*w for w in W)); f.line(ser([c.head for c in cols])); f.line('+'.join('-'*w for w in W))
    for i,p in enumerate(ps):
        f.row(p,ser)
        if i%40==39: f.line('PAGE %d'%(i//40+1)); f.line(ser([c.head for c in cols])); f.line('+'.join('-'*w for w in W))
    f.line('+'.join('-'*w for w in W)); f.line('%d RECORDS LISTED'%len(ps)); return f
@file
def f19(R):
    ps=people(R,120); sprinkle(ps,R,['at'])
    ps=dup(R,ps,22,('caps','noemail','nophone','nosince','nomay'),('street','owes'))
    good=[p for p in ps if not p.bad and p.email and p.phone]
    a,b,c,d=R.sample(good,4)
    for x in(a,b): # same name, other email: somebody else
        q=P(x); q.bad={}; q.email=q.altemail='the.other.'+x.altemail; q.phone='555'+str(R.randint(2000000,9999999)); q.street='9 Main St'; ps.append(q)
    for x in(c,d): # family on one email
        q=P(x); q.bad={}; q.first='Junie'; q.may=None; ps.insert(60,q)
    f=File('Spring fair signups.csv',[Col('Full name','name',lambda p:('  '+N(p)+' ') if int(p.id)%5==0 else N(p)),Col('E-mail','email',lambda p:S(p.email)),Col('Phone','phone',lambda p:usph(p,['-','+1','()'][len(S(p.street))%3]) if p.phone else ''),Col('Street','street',lambda p:p.street),Col('City','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('Since','since',da('%Y/%m/%d')),Col('Balance','owesCents',mo()),Col('Mail list','mayEmail',yn('yes','no')),Col('Stall','x',lambda p:['Jam','Honey',''][int(p.id)%3])],eol='\r\n',bom=b'\xef\xbb\xbf',what='many duplicates: caps, spaces, missing cells, no email; same name/other email; family email')
    f.head(); f.rows(ps); return f
@file
def f20(R):
    ps=people(R,130); sprinkle(ps,R,['sp','@@'])
    f=File('surgery clients.csv',[Col('Client','name',N),Col('Contact number','phone',ph(' ')),Col('Contact email','email',lambda p:S(p.email)),Col('House & street','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Postcode','postcode',lambda p:p.postcode),Col('Registered','since',da('%d/%m/%Y')),Col('Do not email','mayEmail',yn('','Y')),Col('A/c balance','owesCents',mo(cur='£',neg='x CR')),Col('Pet','x',lambda p:['Cat','Dog','Tortoise'][int(p.id)%3])],enc='cp1252',eol='\r\n',what='"Do not email" = Y, pounds with CR')
    for p in ps:
        if p.may is not False: p.may=None
    f.head(); f.rows(ps); return f
MON="Januar Februar März April Mai Juni Juli August September Oktober November Dezember".split()
@file
def f21(R):
    ps=people(R,100,'de'); sprinkle(ps,R,['no',('since','30. Februar 2020')])
    f=File('Töpferkurs.csv',[Col('Vorname','first',lambda p:p.first),Col('Familienname','last',lambda p:p.last),Col('geb.','x',lambda p:p.birth.strftime('%d.%m.%Y')),Col('dabei seit','since',lambda p:f'{p.since.day}. {MON[p.since.month-1]} {p.since.year}' if p.since else ''),Col('Straße und Nr.','street',lambda p:p.street),Col('PLZ','postcode',lambda p:p.postcode),Col('Wohnort','city',lambda p:p.city),Col('Handy','phone',de_ph),Col('E-Mail','email',lambda p:S(p.email)),Col('schuldet uns','owesCents',mo(th='.',de=',',zero='-')),Col('Post erwünscht?','mayEmail',yn('ja','nein'))],eol='\n',delim='\t',what='3. März 2019, birthday column, "-" for zero, tabs')
    f.head(); f.rows(ps); return f
@file
def f22(R):
    ps=people(R,160); sprinkle(ps,R,['@@','at'])
    for i in (7,33,80,121): ps[i].street+=', Apt %d'%(i%9+1)
    f=File('cheese club.csv',[Col('member','name',N),Col('address',('street','city','postcode'),lambda p:f'{p.street}, {p.city} {p.postcode}'),Col('tel','phone',ph('-')),Col('mail','email',lambda p:S(p.email)),Col('joined','since',da('%d-%b-%y')),Col('owing','owesCents',mo(cur='$',neg='x-')),Col('emails','mayEmail',yn('opted in','opted out')),Col('box','x',lambda p:['Small','Large','Large, no blue'][int(p.id)%3])],what='"street, town zip" in one cell, 03-Mar-19, opted in/out')
    f.head(); f.rows(ps); return f
@file
def f23(R):
    ps=people(R,120,nophone=0,noemail=.1); sprinkle(ps,R,['cut'])
    for i,p in enumerate(ps): p.second='555'+str(R.randint(2000000,9999999)) if i%3==0 else None; p.only2=(i%7==1)
    def s(p,t): pass
    def second(p): return usph(P(phone=p.second),'-') if p.second else ''
    f=File('piano tuner.csv',[Col('Name','name',N),Col('Email','email',lambda p:S(p.email)),Col('Home phone','phone',ph('-')),Col('Work phone','x',second),Col('Street','street',lambda p:p.street),Col('City','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('First tuned','since',da('%m/%d/%Y')),Col('Next tuning','x',lambda p:(p.visit+dt.timedelta(800)).strftime('%m/%d/%Y')),Col('Owed','owesCents',mo(cur='$',neg='-x'))],eol='\r\n',what='two phone columns, next-visit date')
    f.head(); f.rows(ps); return f
@file
def f24(R):
    ps=people(R,230); ps.sort(key=lambda p:(p.last,p.first)); sprinkle(ps,R,['cut','@@','no','contact'])
    f=File('index cards typed up.csv',[Col('Name','name',LF),Col('Phone','phone',phmix),Col('E-mail','email',lambda p:S(p.email)),Col('Street','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('Customer since','since',lambda p:str(p.since.strftime('%-m/%-d/%Y')) if p.since else ''),Col('Owes','owesCents',mo())],enc='cp1252',eol='\r\n',what='letter sections, "Total A", page n/m, continued lines')
    f.line('Card index,,,,,,,'); f.line(',,,,,,,'); f.head(); last=None; n=0; pg=1
    for i,p in enumerate(ps):
        if p.last[0]!=last:
            if last: f.noise(['Total %s: %d customers'%(last,n)]+['']*7)
            last=p.last[0]; n=0; f.noise([last]+['']*7)
        f.row(p); n+=1
        if i%45==44: f.noise(['','','','Page %d/6'%pg,'','','','']); pg+=1; f.noise([last+' (continued)']+['']*7)
    f.noise(['Total %s: %d customers'%(last,n)]+['']*7); f.noise(['Total customers: %d'%len(ps),'','','','','','',money(sum(p.owes for p in ps))]); return f
@file
def f25(R):
    ps=people(R,140,nosince=.02)
    for i,p in enumerate(ps):
        if p.since and p.since.day>12 and i!=66: p.since=p.since.replace(day=1+p.since.day%12)
    ps[66].since=dt.date(2014,6,27); sprinkle(ps,R,['at',('since','31/02/20')]) 
    f=File('boat yard.csv',[Col('Name','name',N),Col('Telephone','phone',ph(' ')),Col('Email','email',lambda p:S(p.email)),Col('Address','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Postcode','postcode',lambda p:p.postcode),Col('Customer since','since',da('%d/%m/%y')),Col('Last paid','x',vis('%d/%m/%y')),Col('Account','owesCents',mo(zero=' - ',neg='(x)')),Col('Boat','x',lambda p:['Skiff','Dory','Sloop "Ada"',''][int(p.id)%4])],enc='mac_roman',eol='\r\n',what='dd/mm/yy where one row tells, Mac Roman with CRLF')
    f.head(); f.rows(ps); return f
@file
def f26(R):
    ps=people(R,300); sprinkle(ps,R,['@@','cut','at','contact','name',('since','2019-02-29')])
    ps=dup(R,ps,12,('caps','noemail','nosince'),('street','owes'))
    f=File('memberships_active.csv',[Col('Membership ID','x',lambda p:'GH-'+p.id),Col('Status','x',lambda p:['Active','Lapsed'][int(p.id)%2]),Col('Given name','first',lambda p:p.first),Col('Family name','last',lambda p:p.last),Col('Primary email','email',lambda p:S(p.email)),Col('Phone','phone',ph('+1')),Col('Address line 1','street',lambda p:p.street),Col('Town/City','city',lambda p:p.city),Col('ZIP/Postal','postcode',lambda p:p.postcode),Col('Join date','since',da('%Y-%m-%d')),Col('Paid until','x',lambda p:(p.visit+dt.timedelta(365)).strftime('%Y-%m-%d')),Col('Fees due','owesCents',mo(th='')),Col('Email consent','mayEmail',yn('Yes','No'))],quote='all',what='membership program: status, paid-until, duplicates')
    f.head(); f.rows(ps); return f
@file
def f27(R):
    ps=people(R,90); sprinkle(ps,R,['cut',('since','31.06.2020')])
    for p in ps: p.credit=-p.owes if p.owes<0 else 0
    f=File('corner shop.csv',[Col('Name','name',N),Col('Phone','phone',ph('-')),Col('E-mail','email',lambda p:S(p.email)),Col('Street','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('Since','since',da('%d.%m.%Y')),Col('Debit','owesCents',lambda p:money(p.owes) if p.owes>0 else ''),Col('Credit','skip',lambda p:money(p.credit) if p.credit else '')],eol='\r\n',what='Debit and Credit in two columns')
    for p in ps:
        if p.owes==0: p.soft={'owesCents':{'any':[None,0]}}
    f.head(); f.rows(ps); return f
@file
def f28(R):
    ps=people(R,120); sprinkle(ps,R,['@@','cut','at'])
    f=File('Untitled spreadsheet - Tabelle1.csv',[Col('Customer\nname','name',N),Col('Phone\n(mobile)','phone',ph('()')),Col('E-mail\naddress','email',lambda p:S(p.email)),Col('Street','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('Customer\nsince','since',da('%Y-%m-%d')),Col('Open\n($)','owesCents',mo()),Col('Mailing','mayEmail',yn('✓','✗')),Col('Remarks','x',lambda p:['Gate code 4411','','Call "after six"\nnot before'][int(p.id)%3])],eol='\r\n',what='line breaks inside headings, tick marks')
    f.head(); f.rows(ps); return f
@file
def f29(R):
    ps=people(R,80,emailstyle='.'); sprinkle(ps,R,['no','at'])
    f=File('NONAME00.CSV',[Col('Column 1','name',LF),Col('Column 2','phone',ph('()')),Col('Column 3','street',lambda p:p.street),Col('Column 4',('city','postcode'),lambda p:p.city+' '+p.postcode),Col('Column 5','email',lambda p:S(p.email)),Col('Column 6','since',da('%m/%d/%y'))],heads=False,enc='cp1252',eol='\r\n',what='no headings, Last, First quoted, "town zip" in one cell, mm/dd/yy')
    f.rows(ps); return f
@file
def f30(R):
    ps=people(R,110); sprinkle(ps,R,['at','cut','name'])
    f=File('tea room.csv',[Col('Zorp','x',lambda p:p.id),Col('Guest of ours','name',N),Col('Blorf','email',lambda p:S(p.email)),Col('Quib','phone',ph('()')),Col('Fennel','street',lambda p:p.street),Col('Marrow','city',lambda p:p.city),Col('Tansy','postcode',lambda p:p.postcode),Col('Came first','since',da('%d %b %Y')),Col('On the slate','owesCents',mo(cur='$')),Col('Happy to hear from us','mayEmail',yn('yep','nope')),Col('Tipple','x',lambda p:['Assam','Oolong, weak',''][int(p.id)%3])],eol='\r\n',delim=';',what='headings nobody would guess')
    f.head(); f.rows(ps); return f
@file
def f31(R):
    ps=people(R,110,accents=False); sprinkle(ps,R,['@@',('since','02/30/2021')])
    W=[26,16,42,30,16,7,12,11]
    cols=[Col('Name','name',LF),Col('Phone','phone',ph('-')),Col('Email','email',lambda p:S(p.email)),Col('Street','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('Since','since',da('%m/%d/%Y')),Col('Owes','owesCents',mo(neg='x-'))]
    f=File('KASSE.PRN',cols,delim='\x00',eol='\r\n',enc='cp850',what='till print: columns lined up with spaces, no separators')
    ser=lambda c:''.join(x.ljust(w) for x,w in zip(c,W)).rstrip()
    f.line('HARROW FEED & SEED      CUSTOMER LIST'); f.line(''); f.line(ser([c.head for c in cols])); f.line('-'*sum(W))
    for p in ps: f.row(p,ser)
    f.line('-'*sum(W)); f.line('TOTAL'.ljust(sum(W[:-1]))+money(sum(p.owes for p in ps),neg='x-')); return f
@file
def f32(R):
    ps=people(R,130,accents=False)
    for p in ps: p.last=p.last.replace("'",'\u2019'); p.road=p.road.replace("'",'\u2019'); p.city=p.city.replace("'",'\u2019'); p.street=p.house+' '+p.road
    sprinkle(ps,R,['at','cut'])
    f=File('Wool & Co customers.csv',[Col('Customer name','name',N),Col('Email address','email',lambda p:S(p.email)),Col('Telephone no.','phone',ph(' ')),Col('Address','street',lambda p:p.street),Col('Town','city',lambda p:p.city),Col('Postcode','postcode',lambda p:p.postcode),Col('Joined','since',da('%d/%m/%Y')),Col('Owes','owesCents',mo(cur='$')),Col('Newsletter','mayEmail',yn('Y','N')),Col('Comments','x',lambda p:['\u201cNo acrylic\u201d','Knits \u2013 and crochets',''][int(p.id)%3])],enc='cp1252',eol='\r\n',what='cp1252 whose only non-ASCII is curly quotes and dashes')
    f.head(); f.rows(ps); return f
@file
def f33(R):
    ps=people(R,120); sprinkle(ps,R,['no','@@'])
    f=File('caf\u00e9 regulars.csv',[Col('Regular','name',N),Col('Mail','email',lambda p:S(p.email)),Col('Cell','phone',ph('.')),Col('Street','street',lambda p:p.street),Col('City','city',lambda p:p.city),Col('Zip','postcode',lambda p:p.postcode),Col('Regular since','since',da('%Y.%m.%d')),Col('Tab','owesCents',mo(cur='\u20ac',sp=' ')),Col('Happy with emails','mayEmail',yn('y','n'))],enc='mac_roman',eol='\r',delim=';',what='Mac Roman with the euro sign, CR only, yyyy.mm.dd')
    f.head(); f.rows(ps); return f
def main():
    for d in('files','truth'):
        os.makedirs(os.path.join(HERE,d),exist_ok=True)
        for x in os.listdir(os.path.join(HERE,d)): os.remove(os.path.join(HERE,d,x))
    for i,fn in enumerate(ALL):
        f=fn(random.Random(1000+i)); b,t=f.build(); k=fn.__name__
        t['id']=k; t['customers']=replay([r['rec'] for r in t['records'] if not r['waits']]) if k else None
        open(os.path.join(HERE,'files',k+' '+f.name),'wb').write(b); json.dump(t,open(os.path.join(HERE,'truth',k+'.json'),'w'),ensure_ascii=False,indent=0)
    print(len(ALL),'files written')
if __name__=='__main__': main()
