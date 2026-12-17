#!/usr/bin/env python3
"""python3 test/unseen1/run.py [-v] [f01 f02 ...]   exit 1 when anything fails"""
import sys,os,json,subprocess,time,urllib.request,urllib.parse,urllib.error,re,copy,random,io,csv,threading,queue,signal
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from world import replay,nk,pk,S
PROJ=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
class Srv:
    def __init__(s,port):
        s.port=port; s.p=subprocess.Popen(['./run','--port',str(port)],cwd=PROJ,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,start_new_session=True)
        for _ in range(200):
            try: s('GET','/api/customers'); return
            except urllib.error.URLError: time.sleep(.04)
        raise Exception('server did not start')
    def __call__(s,m,path,body=None):
        if isinstance(body,(dict,list)): body=json.dumps(body).encode()
        r=urllib.request.Request(f'http://127.0.0.1:{s.port}{path}',data=body if body is not None else (b'' if m!='GET' else None),method=m)
        try: return json.load(urllib.request.urlopen(r,timeout=60))
        except urllib.error.HTTPError as e: return {'http':e.code,'body':e.read().decode()[:200]}
    def imp(s,name,data):
        r=s('POST','/api/imports?name='+urllib.parse.quote(name),data)
        if 'id' not in r: raise Exception('import refused: %s'%r)
        return r['id']
    def stop(s):
        try: os.killpg(s.p.pid,signal.SIGTERM)
        except ProcessLookupError: pass
        s.p.wait()
ws=lambda v:' '.join(S(v).split())
def same(f,got,exp):
    """-> '' equal, 'soft' acceptable, else text"""
    if isinstance(exp,dict) and 'any' in exp:
        r=[same(f,got,e) for e in exp['any']]; return r[0] if not r[0] else ('soft' if '' in r else r[0])
    if f=='phone' and exp is not None and got is not None: return '' if pk(got)==pk(exp) else 'x'
    if f in('name','email','street','city','postcode'):
        if ws(got)==ws(exp): return ''
        return 'case' if ws(got).casefold()==ws(exp).casefold() else 'x'
    return '' if got==exp else 'x'
def compare(got,exp,label,headless=False):
    errs=[];notes=[]; g=list(got); miss=[]
    def find(e):
        for t in (lambda c:nk(c['name'])==nk(e['name']) and nk(c['email'])==nk(e['email']) and pk(c['phone'])==pk(e['phone']),
                  lambda c:nk(c['name'])==nk(e['name']) and nk(c['email'])==nk(e['email']), lambda c:e['email'] and nk(c['email'])==nk(e['email']),lambda c:e['phone'] and pk(c['phone'])==pk(e['phone'])):
            for c in g:
                if t(c): return c
    pairs=[]
    for e in exp:
        c=find(e)
        if c is None: miss.append(e); continue
        g.remove(c); pairs.append((c,e))
    if miss: errs.append((f'{label}: {len(miss)} customers missing',[f"{e['name']} / {e['email']} / {e['phone']}" for e in miss[:4]]))
    if g: errs.append((f'{label}: {len(g)} customers that should not be there',[json.dumps(c,ensure_ascii=False)[:260] for c in g[:4]]))
    by={}
    for c,e in pairs:
        for f in('name','email','phone','street','city','postcode','since','owesCents','mayEmail'):
            r=same(f,c.get(f),e.get(f))
            if r: (notes if r in('soft','case') else errs) and None; by.setdefault((r in('soft','case'),r if r in('soft','case') else '',f),[]).append(f"{e['name']}: got {c.get(f)!r}, want {e.get(f)!r}")
        ge=c.get('extra') or {}
        for h in set(ge)|set(e['extra']):
            a=ge.get(h); b=e['extra'].get(h)
            nl=lambda v: None if v is None or not S(v).strip() else re.sub(r'\r\n?','\n',S(v)).strip()
            j=lambda v: re.sub(r'["\n]+','',S(nl(v)))
            if nl(a)!=nl(b): by.setdefault((True,'quote/blank line',f'extra[{h}]'),[]).append(f"{e['name']}: got {a!r}, want {b!r}") if j(a)==j(b) else by.setdefault((False,'',f'extra[{h}]'),[]).append(f"{e['name']}: got {a!r}, want {b!r}")
    for (soft,kind,f),l in by.items(): (notes if soft else errs).append((f'{label}: {f} {kind+" " if kind else ""}differs on {len(l)}',l[:3]))
    return errs,notes
def second_file(t,R):
    """A later, clean list of the same shop: some of the same people with a newer address, some new."""
    base=[c for c in t['customers'] if c['email'] and c['phone'] and not isinstance(c['owesCents'],dict)]
    pick=R.sample(base,min(10,len(base))); rec=[]
    for i,c in enumerate(pick):
        full=i%3!=2
        rec.append(dict(name=c['name'].upper() if i%4==1 and c['name'].isascii() else c['name'],email=c['email'],phone='5557%06d'%R.randint(0,999999) if i%2 else None,street='%d New Harbour Rd'%R.randint(2,99) if full else None,city='Marl Bay' if full else None,postcode='04219' if full else None,since='2019-03-%02d'%R.randint(13,28) if i%5==0 else None,owesCents=R.randint(100,9999) if full else None,mayEmail=[True,False,None][i%3],extra={}))
    for i in range(12): rec.append(dict(name=['Tilda','Osric','Perpetua','Lemuel'][i%4]+' '+['Quill','Framboise','Ashdown'][i%3],email='new%d@post.example'%i,phone='5558%06d'%R.randint(0,999999),street='%d Cedar St'%(i+3),city='Birchmere',postcode='04107',since='2024-05-%02d'%(i+13),owesCents=i*100,mayEmail=bool(i%2),extra={}))
    b=io.StringIO(); w=csv.writer(b,lineterminator='\r\n'); w.writerow('Name,Email,Phone,Street,City,Zip,Customer since,Balance,Newsletter'.split(','))
    for r in rec: w.writerow([r['name'],S(r['email']),S(r['phone']),S(r['street']),S(r['city']),S(r['postcode']),S(r['since']),'' if r['owesCents'] is None else '%.2f'%(r['owesCents']/100),{True:'yes',False:'no',None:''}[r['mayEmail']]])
    return b.getvalue().encode(),rec
def test(fid,port):
    t=json.load(open(f'{HERE}/truth/{fid}.json')); name=t['file']; data=open(f'{HERE}/files/{fid} {name}','rb').read()
    E={};NT=[]
    def add(sec,en):
        e,n=en; E.setdefault(sec,[]).extend(e); NT.extend(n)
    def err(sec,cond,msg,det=()):
        E.setdefault(sec,[])
        if not cond: E[sec].append((msg,list(det)))
    good=[r['rec'] for r in t['records'] if not r['waits']]; allr=[r['rec'] for r in t['records']]
    A=replay(good); s=Srv(port)
    book=lambda: s('GET','/api/customers'); hl=t['headless']
    try:
        # ---- read
        a=s.imp(name,data); g=s('GET',f'/api/imports/{a}')
        err('read',g.get('rows')==t['rows'],f"rows {g.get('rows')}, want {t['rows']}")
        gw={}
        for w in g['waiting']: gw.setdefault(w['line'],[]).append(w)
        ew={w['line']:w for w in t['waiting']}
        ex=[l for l in gw if l not in ew]; mi=[l for l in ew if l not in gw]
        err('read',not ex,f'{len(ex)} rows wait that should not',[f"line {l}: {gw[l][0]['field']} {gw[l][0]['reason']}" for l in ex[:4]])
        err('read',not mi,f'{len(mi)} rows should wait and do not',[f"line {l}: {ew[l]['fields']}" for l in mi[:6]])
        for l in ew:
            if l in gw: err('read',any(w['field'] in ew[l]['fields'] for w in gw[l]),f"line {l} waits for {[w['field'] for w in gw[l]]}, want {ew[l]['fields']}")
        err('read',book()==[],'something is in the book before commit')
        cols=[(c['heading'],c['field']) for c in g['columns']]
        # ---- commit
        r=s('POST',f'/api/imports/{a}/commit'); b1=book(); add('book',compare(b1,A,'book',hl))
        err('book',r.get('added')==len(A),f"commit says added {r.get('added')}, want {len(A)}"); err('book',r.get('waiting')==len(ew),f"commit says waiting {r.get('waiting')}, want {len(ew)}")
        if E['book'] or E['read']: NT.append(('columns read as',[str(cols)]))
        r=s('POST',f'/api/imports/{a}/commit'); err('again',book()==b1 and not r.get('added'),'second commit changed the book',[str(r)])
        # ---- same file twice
        a2=s.imp(name,data); r=s('POST',f'/api/imports/{a2}/commit'); b2=book()
        strip=lambda b:sorted(json.dumps({k:v for k,v in c.items() if k!='id'},sort_keys=True) for c in b)
        err('twice',r.get('added')==0 and len(b2)==len(b1),f"same file twice: {r}, {len(b1)} -> {len(b2)}"); err('twice',strip(b2)==strip(b1),'same file twice changed customers',[x for x in strip(b2) if x not in strip(b1)][:2])
        s('POST',f'/api/imports/{a2}/undo'); err('twice',book()==b1,'undoing the second copy changed the book')
        a3=s.imp(name,data); s('POST',f'/api/imports/{a3}/commit'); s('POST',f'/api/imports/{a}/undo'); err('twice',strip(book())==strip(b1),'undoing the first of two copies lost what the second brought',[f'{len(b1)} -> {len(book())}'])
        s('POST',f'/api/imports/{a3}/undo'); err('undo',book()==[],'book not empty after undo',[str(len(book()))])
        # ---- put right: before commit / after commit
        for when in('before','after'):
            i=s.imp(name,data)
            if when=='after': s('POST',f'/api/imports/{i}/commit')
            for l,w in ew.items():
                if l not in gw: continue
                for f,v in w['fix'].items():
                    if f=='phone' and 'email' in w['fix']: continue
                    if f in('email','since'):
                        p=s('PATCH',f'/api/imports/{i}/rows/{l}',{f:'nobody@@nowhere' if f=='email' else '99/99/2020'}); g=s('GET',f'/api/imports/{i}'); err('patch',any(x['line']==l for x in g['waiting']),f'line {l} stopped waiting after a bad {f}')
                    p=s('PATCH',f'/api/imports/{i}/rows/{l}',{f:v}); err('patch','http' not in p,f'PATCH line {l} {f}={v!r} refused',[str(p)])
            g=s('GET',f'/api/imports/{i}'); left=[w for w in g['waiting'] if w['line'] in ew]
            err('patch',not left,f'{len(left)} still wait after being put right ({when} commit)',[str(w)[:200] for w in left[:3]])
            r=s('POST',f'/api/imports/{i}/commit')
            if not mi and not ex and not E['book']: add('patch',compare(book(),replay(allr),f'put right {when} commit',hl))
            s('POST',f'/api/imports/{i}/undo'); err('undo',book()==[],f'book not empty after undo (put right {when})',[str(len(book()))])
        NT2=len(NT)
        # ---- overlap with a later file, undo in either order; truth for A taken as the server's own reading so only merging is judged
        bb,B=second_file(t,random.Random(fid)); A_=[{k:v for k,v in c.items() if k!='id'} for c in b1]
        good2=good if not E['book'] and not E['read'] else A_
        for order,first in(('AB','A'),('AB','B'),('BA','A'),('BA','B')):
            ids={}
            for x in order:
                ids[x]=s.imp(name if x=='A' else 'later list.csv',data if x=='A' else bb); s('POST',f'/api/imports/{ids[x]}/commit')
            src={'A':good2,'B':B}; lab=f'{order[0]} then {order[1]}'
            e,n=compare(book(),replay(*[src[x] for x in order]),lab); E.setdefault('overlap',[]).extend(e if first=='A' else [])
            s('POST',f'/api/imports/{ids[first]}/undo'); rest='B' if first=='A' else 'A'
            e,n=compare(book(),replay(src[rest]),f'{lab}, {first} undone'); E['overlap'].extend(e)
            s('POST',f'/api/imports/{ids[rest]}/undo'); err('undo',book()==[],f'book not empty after {lab}, both undone')
    except Exception as x:
        E.setdefault('crash',[]).append((repr(x)[:300],[]))
    finally: s.stop()
    return t,E,NT
def main():
    v='-v' in sys.argv; want=[a for a in sys.argv[1:] if a[0]!='-']
    ids=sorted(x[:-5] for x in os.listdir(HERE+'/truth')); ids=[i for i in ids if not want or i in want]
    q=queue.Queue(); [q.put(i) for i in ids]; res={}
    def work(k):
        n=0
        while True:
            try: i=q.get_nowait()
            except queue.Empty: return
            res[i]=test(i,4310+k*20+n%20); n+=1
    th=[threading.Thread(target=work,args=(k,)) for k in range(3)]; [x.start() for x in th]; [x.join() for x in th]
    secs='read book again twice patch undo overlap'.split(); fails=0; rep=open(HERE+'/report.txt','w')
    print('file  '+' '.join(x.ljust(7) for x in secs))
    for i in ids:
        t,E,NT=res[i]; bad=any(E.values()); fails+=bad
        print(i,' ',' '.join(('FAIL' if E.get(x) else ('ok' if x in E else '-')).ljust(7) for x in secs),' ',t['what'],'CRASH' if E.get('crash') else '')
        for sec,l in E.items():
            for m,d in l:
                print(f'== {i} [{sec}] {m}',*('     '+x for x in d),sep='\n',file=rep)
        for m,d in (NT if bad or v else NT): print(f'-- {i} note: {m}',*('     '+x for x in d),sep='\n',file=rep)
    rep.close(); print(f'{len(ids)-fails} of {len(ids)} files pass; details in {HERE}/report.txt')
    if v: print(open(HERE+'/report.txt').read())
    sys.exit(1 if fails else 0)
main()
