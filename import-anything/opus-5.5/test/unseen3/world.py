"""World, row/column model, serialisers and the merge rule. No knowledge of the product's code."""
import random, datetime as dt, unicodedata, re, copy, csv, io
FN="Noreen Elaine Gloria Viola Isabel Lois Karen Earl Judith Rachel Steve Audrey Alan Quentin Lillian Pablo Eric Fatima Zach Sylvia Rosemary Joyce Albert Linda Frances Derek Edward Carl Stanley Pete Joseph Stella Samira Carol Ben Aaron Josephine Duane Mohammed Bernice Isaac Andre Dale Ted Wanda Agnes Ida Troy Darnell Irene Rita Marvin Walter Dana Heidi Jack Nina Greg Melissa Charlotte Angela Sean Eileen Javier Harold Hannah Amy Priya Wendell Tomas Odessa Lorna Mabel Curtis Vernon Yvonne Doris Phyllis Keisha Luther Otis Ramona Cecil Naomi".split()
FNX=["Zoë","Renée","José","Søren","Chloë","Björn","André","Françoise","Núria","Jürgen","Mary Ann","Jean-Luc"]
LN="Birdsall Tran Aguilar Cunningham Jarvis Sweeney Nakamura Yoder Atwater Dahlberg Duarte Amundsen Dunlap Cardenas Byrne Eastman Zapata Ortega Kimball Gundersen Rasmussen Pacheco Grabowski Fairbanks Brubaker Whitaker Rutledge Slattery Radcliffe Hightower Bassett Lockhart Achterberg Bodine Cheung Engstrom Halvorsen Castellano Ouellette Parkhurst Blanchard Merriweather Kirkpatrick Sandoval Strickland Khoury Quintero Alvarado Finnegan Mulligan Dombrowski Salazar Leung Drummond Neumann Larkin Vogel Kasprzak Langford Tuttle Pruitt Ellery Voss Marchetti Osei Lindqvist Thackeray Underhill Pemberton Castleton Wexler Arbogast".split()
LNX=["O'Rourke","O'Brien","McElroy","MacAllister","St. Pierre","Van Dyke","De la Cruz","Núñez","Grønning","Müller","Peña","Smith-Jones","Lefèvre"]
RD=["Osprey Ct","Ridge Rd","Dam Rd","Sedge Rd","Depot St","Mill St","Shore Rd","Beaver Dam Rd","Alder Ct","County Road 14","Church St","Creamery Rd","Cattail Ln","Loon Ln","Fiddler's Green","Quarry Rd","Heron Way","Lantern Hill Rd","Cedar St","Sawmill Rd","Landing Rd","Perch Cove Rd","Pike Hollow Rd","Old Ferry Rd","Tamarack Dr","Kettle Pond Rd","Whistler Ln","Boathouse Ln","Chapel Hill Rd","Stone Bridge Rd"]
TOWN=[("Cutter's Bend","04188"),("Harrow Landing","04163"),("Orrin Falls","04021"),("Little Sedge","04033"),("Birchmere","04107"),("Marl Bay","04219")]
DOM=["orrinnet.example","lakemail.example","post.example","shoreline.example"]
DE=dict(fn="Wiebke Hannelore Käthe Sören Ingo Günter Jörg Jürgen Heike Frauke Mareike Anne Elke Uwe Antje Björn Grete Silke Torben Birte Lüder Hauke".split(),
  ln="Rössler Hansen Höft Lorenzen Krüger Petersen Tönnies Claußen Schröder Wörner Grunwald Bäumler Großmann Jessen Thießen Brodersen Müller Möller Feddersen Nissen Kühl Voß".split(),
  rd="Mühlenstraße Seestraße Hafenstraße Schulstraße Wiesengrund Deichweg Fährgasse Lindenallee".split(),
  town=[("Ahlsee","27786"),("Süderbrück","22933"),("Nieder-Ahl","23706"),("Kleinmöhr","24910")],dom=["ahlnetz.example","seepost.example"])
NL=dict(fn="Joost Maartje Daniël Femke Sjoerd Anneke Koen Loes Zoë Renée Wouter Ilse Geert Trijntje Bas Noor".split(),
  ln=["Dekker","Visser","Bakker","de Vries","van den Berg","Mulder","Smit","Kuiper","Hoekstra","Postma","Brouwer","Van Loon","Schouten","Coenen"],
  rd="Kerkstraat Molenweg Dorpsstraat Havenkade Wilgenlaan Veerdijk".split(),
  town=[("Oudersluis","4188 AB"),("Veenmeer","4163 KD"),("Rietdorp","4021 LP")],dom=["poldernet.example","meerpost.example"])
FR=dict(fn=["Amélie","Benoît","Céline","François","Hélène","Jérôme","Marguerite","Noël","Océane","Pascal","Solène","Yves","Zoé","Luc","Édith","Théo"],
  ln=["Lefèvre","Béranger","Côté","Dubois","Garnier","Moreau","Pelletier","Rousseau","Thibault","Vasseur","Françon","Leclerc"],
  rd=["rue du Moulin","rue de l'Église","chemin du Lac","avenue des Tilleuls","quai Vert","place du Marché"],
  town=[("Pont-l'Orrin","27188"),("Beaulac","27163"),("Saint-Méry","27021")],dom=["lacnet.example","courrier.example"])
ES=dict(fn=["Begoña","Íñigo","José","Lucía","María","Nuño","Óscar","Pilar","Raúl","Sofía","Tomás","Ximena","Andrés","Carmen","Elena"],
  ln=["Ibáñez","Muñoz","Peña","García","Ortega","Zúñiga","Marín","Sáez","Robles","Cabrera","Castaño","Vidal"],
  rd=["Calle Mayor","Calle del Molino","Avenida del Puerto","Plaza Nueva","Camino Real"],
  town=[("Villalago","28188"),("Puerto Orrín","28163"),("Cañaveral","28021")],dom=["lagonet.example","correo.example"])
def fold(s):
    s=s.replace('ø','o').replace('Ø','O').replace('ß','ss')
    return ''.join(c for c in unicodedata.normalize('NFD',s) if ord(c)<128 and (c.isalnum()))
class P(dict):
    __getattr__=dict.get
    def __setattr__(s,k,v): s[k]=v
def people(R,n,region='us',accents=True,noemail=.08,nophone=.1,nosince=.06,nomay=.1,zero=.5,owesnone=0,big=.08,neg=.12,y0=2009,y1=2025,emailstyle=None):
    used=set(); out=[]; emails=set()
    while len(out)<n:
        if region=='us':
            f=R.choice(FN+(FNX if accents else [])); l=R.choice(LN+(LNX if accents else LNX[:7])); t=R.choice(TOWN); s=(str(R.randint(2,1990)),R.choice(RD)); dom=DOM
        else:
            W=dict(de=DE,nl=NL,fr=FR,es=ES)[region]; f=R.choice(W['fn']); l=R.choice(W['ln']); t=R.choice(W['town']); s=(str(R.randint(1,160))+(R.choice('ab') if R.random()<.1 else ''),R.choice(W['rd'])); dom=W['dom']
        if (f,l) in used:
            if region=='us' or len(used)>.8*len(W['fn'])*len(W['ln']): 
                if region=='us': continue
                f2=R.choice(W['fn']); f=f+'-'+f2
                if (f,l) in used: continue
            else: continue
        used.add((f,l))
        a,b=fold(f).lower(),fold(l).lower()
        st=emailstyle or R.choice(['.','','_'])
        e=a+st+b+(str(R.randint(1,99)) if R.random()<.4 else '')+'@'+R.choice(dom)
        if e in emails: continue
        emails.add(e)
        ph='555'+str(R.randint(2000000,9999999)) if region=='us' else '0555'+str(R.randint(1000000,9999999))
        r=R.random(); hasE=not r<noemail; hasP=not (noemail<=r<noemail+nophone)
        since=dt.date(R.randint(y0,y1),R.randint(1,12),1)+dt.timedelta(R.randint(0,27)+ (R.randint(0,3)))
        x=R.random()
        owes=None if R.random()<owesnone else (0 if x<zero else (R.randint(100000,320000) if x<zero+big else (-R.randint(150,9900) if x<zero+big+neg else R.randint(150,24000))))
        p=P(first=f,last=l,email=e if hasE else None,phone=ph if hasP else None,house=s[0],road=s[1],region=region,city=t[0],postcode=t[1],
          since=None if R.random()<nosince else since,owes=owes,may=None if R.random()<nomay else R.random()<.6,
          id=str(R.randint(1000,99999)),visit=dt.date(2025,1,1)+dt.timedelta(R.randint(0,600)),birth=dt.date(R.randint(1940,2004),R.randint(1,12),R.randint(1,28)),bad={},altemail=e,altphone=ph)
        p.street=(s[0]+' '+s[1]) if region in('us','fr') else (s[1]+' '+s[0])
        if region=='es': p.street=s[1]+', '+s[0]
        out.append(p)
    return out
# ---------------------------------------------------------------- columns
class Col:
    """fields: which book fields the column carries. 'x' = the book has no place for it."""
    def __init__(s,head,fields,render,soft=None): s.head=head; s.fields=(fields,) if isinstance(fields,str) else tuple(fields); s.render=render; s.soft=soft
def S(v): return '' if v is None else str(v)
def usph(p,style):
    d=p.phone
    if not d: return ''
    a,b,c=d[:3],d[3:6],d[6:]
    return {'-':f'{a}-{b}-{c}','()':f'({a}) {b}-{c}','.':f'{a}.{b}.{c}',' ':f'{a} {b} {c}','':d,'+1':f'+1 {a} {b} {c}'}[style]
def grp(n,sep): 
    s=str(n); o=''
    while len(s)>3: o=sep+s[-3:]+o; s=s[:-3]
    return s+o
def money(c,th=',',de='.',neg='-x',cur='',curpos='pre',zero=None,sp=''):
    if c is None: return ''
    if c==0 and zero is not None: return zero
    a=abs(c); t=grp(a//100,th)+de+'%02d'%(a%100)
    t=(cur+sp+t) if curpos=='pre' else (t+sp+cur)
    return t if c>=0 else neg.replace('x',t)
def serial(d): return str((d-dt.date(1899,12,30)).days)
D=lambda f:(lambda d:'' if d is None else d.strftime(f))
def yn(y,n,none=''): return lambda p: none if p.may is None else (y if p.may else n)
def truth_of(p,cols):
    t=dict(name=None,email=None,phone=None,street=None,city=None,postcode=None,since=None,owesCents=None,mayEmail=None,extra={})
    for c in cols:
        for f in c.fields:
            if f=='x': t['extra'][c.head]=(p.get('raw',{}).get(c.head, c.render(p)).strip() or None)
            elif f in('first','last','name'): t['name']=' '.join((p.first+' '+p.last).split()) if p.first else None
            elif f=='email': t['email']=p.email
            elif f=='phone': t['phone']=p.phone
            elif f=='street': t['street']=p.street
            elif f in('city','postcode'): t[f]=p[f]
            elif f=='since': t['since']=p.since.isoformat() if p.since else None
            elif f=='owesCents': t['owesCents']=p.owes
            elif f=='mayEmail': t['mayEmail']=p.may
            elif f=='skip': pass
            else: raise Exception(f)
        if c.soft: c.soft(p,t)
    for k,v in (p.get('soft') or {}).items(): t[k]=v
    return t
class File:
    def __init__(s,name,cols,enc='utf-8',eol='\n',delim=',',quote='min',heads=True,bom=b'',wrap=None,trail='',what=''):
        s.name=name;s.cols=cols;s.enc=enc;s.eol=eol;s.delim=delim;s.quote=quote;s.bom=bom;s.items=[];s.wrap=wrap;s.trail=trail;s.what=what
        s.rowsT=[];s.headless=not heads;s.enc2=None;s.cellbreak=None
    def q(s,v,force=False):
        if s.quote=='raw': return v
        if s.quote=='all' or force or s.delim in v or '"' in v or '\n' in v or '\r' in v: return '"'+v.replace('"','""')+'"'
        return v
    def join(s,cells): 
        t=s.delim.join(s.q(c) for c in cells)+s.trail
        return '"'+t.replace('"','""')+'"' if s.wrap else t
    def line(s,t): s.items.append((t,None))
    def noise(s,cells): s.items.append((s.join(cells),None))
    def head(s): s.noise([c.head for c in s.cols])
    def cells(s,p):
        out=[]
        for c in s.cols:
            b=p.bad or {}
            hit=next((f for f in c.fields if f in b),None)
            if hit is None and 'contact' in b and ('email' in c.fields or 'phone' in c.fields): v=''
            elif hit is None and 'name' in b and ('first' in c.fields or 'last' in c.fields): v=b['name']
            elif hit: v=b[hit]
            elif p.get('raw') and c.head in p.raw: v=p.raw[c.head]
            else: v=c.render(p)
            out.append(v)
        return out
    def row(s,p,ser=None):
        cells=s.cells(p); t=ser(cells) if ser else s.join(cells)
        s.items.append((t,p))
    def rows(s,ps): 
        for p in ps: s.row(p)
    def build(s):
        txt='';rows=[]
        for t,p in s.items:
            ln=len(re.findall(r'\r\n|\r|\n',txt))+1
            if p is not None:
                tr=truth_of(p,s.cols); w=None
                if p.bad:
                    fs={'contact':['email','phone']}
                    fl=[]; fix={}
                    for f in p.bad:
                        for g in fs.get(f,[f]): fl.append(g)
                        if f=='contact': fix['email']=p.altemail; tr['email']=p.altemail; tr['phone']=None; fix['phone']=p.altphone
                        elif f=='name': fix['name']=tr['name']
                        elif f in('city','postcode','street'): fix[f]=p[f]
                        else:
                            q=P(p); q.bad={}; c=next(c for c in s.cols if f in c.fields); fix[f]=c.render(q).strip()
                    w=dict(line=ln,fields=fl,fix=fix,n=len(p.bad))
                rows.append(dict(line=ln,rec=tr,waits=w))
            txt+=t+s.eol
        if s.enc2: txt=txt.encode('utf-8').decode(s.enc2)
        return s.bom+txt.encode(s.enc),dict(file=s.name,what=s.what,rows=len(rows),waiting=[r['waits'] for r in rows if r['waits']],records=rows,columns=[[c.head,list(c.fields)] for c in s.cols],headless=s.headless)
# ---------------------------------------------------------------- the owner's merge rule
def nk(s): return re.sub(r'\s+','',S(s)).casefold()
def pk(s):
    d=re.sub(r'\D','',S(s)); return d[1:] if len(d)==11 and d[0]=='1' else d
def bring(book,recs):
    """A row with an email also takes in the nameless-email customer it shares name and phone with (the server's reading, and a fair one)."""
    def put(m,r):
        for k,v in r.items():
            if k=='extra':
                for h,x in v.items():
                    if x is not None or h not in m['extra']: m['extra'][h]=x
            elif v is not None: m[k]=v
    for r in recs:
        n=nk(r['name']); one=[b for b in book if nk(b['name'])==n]; hit=[]
        if r['email']:
            hit=[b for b in one if nk(b['email'])==nk(r['email'])][:1]
            if r['phone']: hit+=[b for b in one if not b['email'] and pk(b['phone'])==pk(r['phone'])][:1]
        elif r['phone']: hit=[b for b in one if pk(b['phone'])==pk(r['phone'])][-1:]
        if not hit: m=copy.deepcopy(r); m['_rows']=[(bring.seq,copy.deepcopy(r))]; bring.seq+=1; book.append(m); continue
        rows=sorted([x for h in hit for x in h['_rows']],key=lambda x:x[0])+[(bring.seq,copy.deepcopy(r))]; bring.seq+=1
        m=copy.deepcopy(rows[0][1]); [put(m,x) for _,x in rows[1:]]; m['_rows']=rows
        i=min(next(i for i,x in enumerate(book) if x is h) for h in hit); book[i]=m; book[:]=[x for x in book if not any(x is h for h in hit)]
    return book
bring.seq=0
def replay(*imports):
    b=[]
    for i in imports: bring(b,i)
    return b
