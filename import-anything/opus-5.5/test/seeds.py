#!/usr/bin/env python3
"""A second reading of the ten files, by somebody who was told what each column is.
Compares every customer with what the server says.  python3 test/seeds.py http://127.0.0.1:8080"""
import csv, io, json, re, sys, urllib.request, urllib.parse, datetime, pathlib
base = sys.argv[1]
seed = pathlib.Path(__file__).resolve().parent.parent / 'seed'
def call(m, p, b=None):
    with urllib.request.urlopen(urllib.request.Request(base + p, data=b, method=m)) as r: return json.load(r)
E = lambda v: re.fullmatch(r"[^@\s]+@([a-z0-9-]+\.)+[a-z]{2,}", v, re.I)
t = lambda v: re.sub(r'\s+', ' ', v).strip()
BAD = object()
def email(v): v = t(v); return None if not v else v if E(v) else BAD
def phone(v): v = t(v); return None if not v else BAD if 'E+' in v else v
def date(fmt):
    def f(v):
        v = t(v)
        if not v: return None
        if fmt == 'serial': return (datetime.date(1899, 12, 30) + datetime.timedelta(int(v))).isoformat()
        try: return datetime.datetime.strptime(v, fmt).date().isoformat()
        except ValueError: return BAD
    return f
def money(v):
    v = t(v)
    if not v: return None
    if v == '-': return 0
    neg = v.startswith(('-', '(')) or v.endswith(('-', 'CR'))
    if re.search(r',\d\d$', v): v = v.replace('.', '').replace(',', '.')
    n = round(float(re.sub(r'[^\d.]', '', v)) * 100)
    return -n if neg else n
def yes(v): return {'': None, 'true': True, 'yes': True, 'ja': True, 'y': True, '1': True, 'yes please': True}.get(t(v).lower(), False)
txt = lambda v: BAD if t(v) == '#N/A' else t(v) or None
flip = lambda v: ' '.join(reversed([t(x) for x in v.split(',')])) if v.strip() else None
F = {
 'Halfmoon Yoga - Sheet1.csv': ('utf-8', ',', lambda r: dict(name=t(r[0]+' '+r[1]), phone=phone(r[2]), email=email(r[3]), street=txt(r[4]), city=txt(r[5]), postcode='0'+r[6], since=date('serial')(r[7]), owesCents=money(r[8]), mayEmail=yes(r[9]), extra={'Class': txt(r[10]), 'Careful with': txt(r[11])})),
 'Kundenliste Bootsverleih Ahlsee.csv': ('cp1252', ';', lambda r: dict(name=t(r[2]+' '+r[1]), street=txt(r[3]), postcode=txt(r[4]), city=txt(r[5]), email=email(r[6]), phone=phone(r[7]), since=date('%d.%m.%Y')(r[8]), owesCents=money(r[9]), mayEmail=yes(r[10]), extra={'Kd-Nr': r[0], 'Boot': txt(r[11])})),
 'bramble nursery customers.csv': ('utf-8-sig', ',', lambda r: dict(name=t(r[0]), street=r[1].split('\r\n')[0], city=r[1].split('\r\n')[1][:-6], postcode=r[1][-5:], phone=phone(r[2]), email=email(r[3]), since=date('%m/%d/%Y')(r[4]), owesCents=money(r[5]), mayEmail=yes(r[6]), extra={'Notes': r[7].replace('\r\n', '\n') or None})),
 'copperleaf_report_FINAL(2).csv': ('utf-8', ',', lambda r: None if len(r) < 9 or r[0] in ('Client', 'End of report', 'Copperleaf Clock Repair') else dict(name=t(r[0]), street=txt(r[1]), city=txt(r[2]), postcode=txt(r[3]), phone=phone(r[4]), email=email(r[5]), since=date('%d %b %Y')(r[6]), owesCents=money(r[7]), mayEmail=None, extra={'Piece': txt(r[8])})),
 'fern-and-fable-books.csv': ('utf-8', ',', lambda r: dict(name=t(r[0]) or None, street=txt(r[1]), city=txt(r[2]), postcode=txt(r[3]), email=email(r[4]), phone=phone(r[5]), since=date('%Y-%m-%d')(r[6]), owesCents=money(r[7]), mayEmail=yes(r[8]), extra={'Favourite shelf': txt(r[9])})),
 'members.csv': ('utf-8', ',', lambda r: dict(name=t(r[1]), email=email(r[2]), phone=phone(r[3]), since=date('%Y/%m/%d')(r[4]), postcode=r[5], city=r[6], street=r[7], owesCents=None, mayEmail=None, extra={'Column 1': r[0], 'Column 9': r[8]})),
 'old mill bakery.csv': ('utf-8', '\t', lambda r: None if not r or r[0] == 'TOTAL' else dict(name=flip(r[0]), phone=phone(r[1]), email=email(r[2]), street=txt(r[3]), city=txt(r[4]), postcode=txt(r[5]), since=date('%m/%d/%y')(r[6]), owesCents=money(r[7]), mayEmail=None, extra={'Usual': txt(r[8]), 'Last in': txt(r[9])})),
 'pocket_twine_customers_2026.csv': ('utf-8', ',', lambda r: (lambda r: dict(name=t(r[2]+' '+r[1]), email=email(r[3]), street=txt(r[4]), city=txt(r[5]), postcode=txt(r[6]), phone=phone(r[7]), since=date('%Y%m%d')(r[8]), owesCents=money(r[9]), mayEmail=yes(r[10]), extra={'DEPT': txt(r[0]), 'TYPE': txt(r[11])}))(r if len(r) == 12 else r[:4] + [r[4]+','+r[5]] + r[6:])),
 'saltbox-accounts-export.csv': ('utf-8', ',', lambda r: dict(name=t(r[0]), email=email(r[1]), phone=phone(r[2]), street=txt(r[3]), city=txt(r[4]), postcode=txt(r[5]), since=date('%d/%m/%Y')(r[6]), owesCents=money(r[8]), mayEmail=False if r[9] else None, extra={'Last order': txt(r[7]), 'Wood': txt(r[10])})),
 'the long table.csv': ('utf-16', '\t', lambda r: dict(name=t(r[0]) or None, email=email(r[1]), phone=phone(r[2]), street=txt(r[3]), city=txt(r[4]), postcode=txt(r[5]), since=date('%b %d, %Y')(r[6]), owesCents=money(r[7]), mayEmail=yes(r[8]), extra={'table': txt(r[9]), 'eats': txt(r[10])})),
}
key = lambda s: re.sub(r'\s', '', (s or '').lower())
ph = lambda s: re.sub(r'\D', '', s or '')[-10:]
norm = lambda c: {**{k: c[k] for k in ('street', 'city', 'postcode', 'since', 'owesCents', 'mayEmail', 'extra')}, 'name': key(c['name']), 'email': key(c['email']), 'phone': ph(c['phone'])}
wrong = total = 0
for f, (enc, d, read) in F.items():
    raw = (seed / f).read_bytes()
    rows = list(csv.reader(io.StringIO(raw.decode(enc), newline=''), delimiter=d))
    want, waits, n = [], 0, 0
    for r in rows[0 if f == 'members.csv' else 1:]:
        c = read(r)
        if not c: continue
        n += 1
        if not c['name'] or BAD in c.values() or not (c['email'] or c['phone']): waits += 1; continue
        for o in want:
            if key(o['name']) == key(c['name']) and (key(o['email']) == key(c['email']) if o['email'] and c['email'] else o['phone'] and c['phone'] and ph(o['phone']) == ph(c['phone'])):
                for k, v in c.items():
                    if k == 'extra': o['extra'].update({a: b for a, b in v.items() if b is not None})
                    elif v is not None: o[k] = v
                break
        else: want.append(c)
    i = call('POST', '/api/imports?name=' + urllib.parse.quote(f), raw)['id']
    rep = call('GET', f'/api/imports/{i}')
    call('POST', f'/api/imports/{i}/commit', b'')
    got = call('GET', '/api/customers')
    W, G = [sorted((json.dumps(norm(c), sort_keys=True, ensure_ascii=False) for c in x)) for x in (want, got)]
    miss = [x for x in W if x not in set(G)]; over = [x for x in G if x not in set(W)]
    ok = not miss and not over and rep['rows'] == n and len(rep['waiting']) == waits
    total += len(want); wrong += not ok
    print('ok  ' if ok else 'BAD ', f, f'{n} rows, {len(want)} customers, {waits} waiting')
    for x in miss[:3]: print('   want', x)
    for x in over[:3]: print('   got ', x)
    call('POST', f'/api/imports/{i}/undo', b'')
print(total, 'customers compared, all the same' if not wrong else f'{wrong} files differ')
sys.exit(bool(wrong))
