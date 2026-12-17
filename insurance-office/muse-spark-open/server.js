import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DatabaseSync } from 'node:sqlite';
import { parse } from 'csv-parse/sync';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.argv[process.argv.indexOf('--port')+1]||'3000',10);
const DATA_DIR = fs.existsSync(path.join(__dirname,'seed'))?path.join(__dirname,'seed'):__dirname;
const DB_PATH = process.env.DB_PATH || ':memory:';

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname,'public')));

// --- DB setup ---
const db = new DatabaseSync(DB_PATH);
db.exec(`PRAGMA journal_mode=WAL;`);

function initDB(){
  db.exec(`
    CREATE TABLE IF NOT EXISTS people(login TEXT PRIMARY KEY, name TEXT, role TEXT, team TEXT, pays_up_to_cents INTEGER, started TEXT, left TEXT);
    CREATE TABLE IF NOT EXISTS customers(customer TEXT PRIMARY KEY, name TEXT, born INTEGER, phone TEXT, email TEXT, address TEXT, town TEXT, since TEXT);
    CREATE TABLE IF NOT EXISTS policies(policy TEXT PRIMARY KEY, customer TEXT, office TEXT, product TEXT, insured TEXT, covers TEXT, limit_cents INTEGER, deductible_cents INTEGER, premium_cents INTEGER, start TEXT, end TEXT, ended_because TEXT);
    CREATE TABLE IF NOT EXISTS claims(id TEXT PRIMARY KEY, policy TEXT, office TEXT, status TEXT, adjuster TEXT, loss TEXT, loss_date TEXT, reported TEXT, closed TEXT, place TEXT, what_happened TEXT, estimate_cents INTEGER, reserve_cents INTEGER, version INTEGER DEFAULT 1);
    CREATE TABLE IF NOT EXISTS payments(id TEXT PRIMARY KEY, claim TEXT, date TEXT, payee TEXT, amount_cents INTEGER, status TEXT, entered_by TEXT, signed_by TEXT, idempotency_key TEXT);
    CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY AUTOINCREMENT, claim TEXT, written TEXT, by_user TEXT, note TEXT);
    CREATE TABLE IF NOT EXISTS history(id INTEGER PRIMARY KEY AUTOINCREMENT, claim TEXT, at TEXT, userId TEXT, field TEXT, from_val TEXT, to_val TEXT);
    CREATE TABLE IF NOT EXISTS idempotency(cache_key TEXT PRIMARY KEY, payment_id TEXT);
  `);

  const cnt = db.prepare('SELECT count(*) as c FROM people').get();
  if(cnt.c>0) return;

  // helpers
  const parseDate = (s)=>{
    if(!s||!s.trim()) return null;
    s=s.trim();
    // try MM/DD/YYYY
    if(s.includes('/')){
      const [mm,dd,yyyy]=s.split('/');
      return `${yyyy}-${mm.padStart(2,'0')}-${dd.padStart(2,'0')}`;
    }
    return s; // already YYYY-MM-DD
  };
  const toCents = (val, unit)=>{
    if(val===''||val==null) return null;
    let n=parseFloat(val);
    if(isNaN(n)) return null;
    if(unit==='CENTS') return Math.round(n);
    return Math.round(n*100);
  };

  // people
  const people = JSON.parse(fs.readFileSync(path.join(DATA_DIR,'people.json'),'utf8'));
  const insP=db.prepare('INSERT INTO people VALUES (?,?,?,?,?,?,?)');
  for(const p of people){
    const lim = p.pays_up_to_usd==null?null:Math.round(p.pays_up_to_usd*100);
    insP.run(p.login,p.name,p.role,p.team,lim,p.started,p.left);
  }

  // customers
  const custRaw=fs.readFileSync(path.join(DATA_DIR,'customers.csv'),'utf8');
  const custRows=parse(custRaw,{columns:true,skip_empty_lines:true});
  const insC=db.prepare('INSERT INTO customers VALUES (?,?,?,?,?,?,?,?)');
  for(const c of custRows) insC.run(c.customer,c.name,c.born?parseInt(c.born):null,c.phone,c.email,c.address,c.town,c.since);

  // policies
  const polRaw=fs.readFileSync(path.join(DATA_DIR,'policies.csv'),'utf8');
  const polRows=parse(polRaw,{columns:true,skip_empty_lines:true});
  const insPol=db.prepare('INSERT INTO policies VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
  for(const r of polRows){
    insPol.run(r.policy,r.customer,r.office,r.product,r.insured,r.covers,
      r.limit_usd?Math.round(parseFloat(r.limit_usd)*100):0,
      r.deductible_usd?Math.round(parseFloat(r.deductible_usd)*100):0,
      r.premium_usd?Math.round(parseFloat(r.premium_usd)*100):0,
      parseDate(r.start), parseDate(r.end), r.ended_because);
  }

  // claims
  const clRaw=fs.readFileSync(path.join(DATA_DIR,'claims.csv'),'utf8');
  const clRows=parse(clRaw,{columns:true,skip_empty_lines:true});
  const insCl=db.prepare('INSERT INTO claims (id,policy,office,status,adjuster,loss,loss_date,reported,closed,place,what_happened,estimate_cents,reserve_cents,version) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1)');
  for(const r of clRows){
    insCl.run(r.claim,r.policy,r.office,r.status.toLowerCase(), r.adjuster||null, r.loss, parseDate(r.loss_date), parseDate(r.reported), parseDate(r.closed), r.place,r.what_happened, toCents(r.estimate,r.unit), toCents(r.reserve,r.unit));
  }

  // payments - handle orphan claim P99999? Check
  const payRaw=fs.readFileSync(path.join(DATA_DIR,'payments.csv'),'utf8');
  const payRows=parse(payRaw,{columns:true,skip_empty_lines:true});
  const insPay=db.prepare('INSERT INTO payments (id,claim,date,payee,amount_cents,status,entered_by,signed_by,idempotency_key) VALUES (?,?,?,?,?,?,?,?,?)');
  const existingClaims=new Set(clRows.map(c=>c.claim));
  for(const r of payRows){
    if(!existingClaims.has(r.claim)) {
      // orphan payment - skip but log; create dummy claim? skip
      continue;
    }
    let amt=toCents(r.amount,r.unit);
    insPay.run(r.payment,r.claim,parseDate(r.date),r.payee,amt,r.status,r.entered_by,r.signed_by||null,null);
  }

  // notes
  const noteRaw=fs.readFileSync(path.join(DATA_DIR,'notes.csv'),'utf8');
  const noteRows=parse(noteRaw,{columns:true,skip_empty_lines:true});
  const insN=db.prepare('INSERT INTO notes (claim,written,by_user,note) VALUES (?,?,?,?)');
  for(const r of noteRows){
    // convert written to ISO
    let w=r.written.trim();
    // format YYYY-MM-DD HH:MM
    if(w.includes('/') ){
      // unlikely
    }
    insN.run(r.claim,w,r.by,r.note);
  }

  console.log('Seeded',people.length,'people',polRows.length,'policies',clRows.length,'claims',payRows.length,'payments');
}
initDB();

// Helpers
function getUser(req){
  const uid=req.cookies.session;
  if(!uid) return null;
  return db.prepare('SELECT * FROM people WHERE login=?').get(uid)||null;
}
function requireAuth(req,res,next){
  const u=getUser(req);
  if(!u) return res.status(401).json({error:'Not signed in'});
  req.user=u;
  next();
}
function isCovered(claim, policy){
  // loss happened while policy active and covers that kind
  if(!policy) return false;
  if(!claim.loss_date || !policy.start) return false;
  if(claim.loss_date < policy.start) return false;
  if(policy.end && claim.loss_date > policy.end) return false;
  const covers = (policy.covers||'').split(/\s+/);
  return covers.includes(claim.loss);
}
function computePaidCents(claimId){
  const rows=db.prepare("SELECT amount_cents FROM payments WHERE claim=? AND status='ISSUED'").all(claimId);
  let sum=0; for(const r of rows) sum+=r.amount_cents;
  return sum;
}

// --- API ---
app.post('/api/session',(req,res)=>{
  const {userId}=req.body;
  const p=db.prepare('SELECT * FROM people WHERE login=?').get(userId);
  if(!p) return res.status(401).json({error:'Unknown user'});
  res.cookie('session',p.login,{httpOnly:true, sameSite:'lax'});
  res.json({userId:p.login, role:p.role, name:p.name});
});
app.get('/api/me',requireAuth,(req,res)=>res.json(req.user));
app.get('/api/people',(req,res)=>{
  const rows=db.prepare('SELECT login,name,role,team,pays_up_to_cents FROM people').all();
  res.json(rows);
});

// Claims list for UI
app.get('/api/claims',requireAuth,(req,res)=>{
  let q=`SELECT c.*, p.customer as customerId, cust.name as customerName, p.product, p.limit_cents, p.deductible_cents, p.covers, p.start as pstart, p.end as pend
         FROM claims c LEFT JOIN policies p ON p.policy=c.policy LEFT JOIN customers cust ON cust.customer=p.customer WHERE 1=1`;
  const params=[];
  if(req.query.status){ q+=` AND c.status=?`; params.push(req.query.status); }
  if(req.query.office){ q+=` AND c.office=?`; params.push(req.query.office); }
  if(req.query.adjuster){ q+=` AND c.adjuster=?`; params.push(req.query.adjuster); }
  if(req.query.search){
    const s=`%${req.query.search}%`;
    q+=` AND (c.id LIKE ? OR c.policy LIKE ? OR cust.name LIKE ? OR c.place LIKE ?)`;
    params.push(s,s,s,s);
    // last 4 digits of policy
    if(req.query.search.length<=4){
      // also match policy suffix
    }
  }
  q+=` ORDER BY c.reported DESC LIMIT 5000`;
  const rows=db.prepare(q).all(...params);
  // filter by last 4 digits search if applicable
  let filtered=rows;
  if(req.query.search && /^\d{4}$/.test(req.query.search.trim())){
    const suffix=req.query.search.trim();
    const extra=db.prepare(`SELECT c.*, p.customer as customerId, cust.name as customerName, p.product FROM claims c JOIN policies p ON p.policy=c.policy JOIN customers cust ON cust.customer=p.customer WHERE p.policy LIKE ?`).all('%'+suffix);
    // merge unique
    const ids=new Set(filtered.map(r=>r.id));
    for(const r of extra) if(!ids.has(r.id)) filtered.push(r);
  }
  // compute paid/covered for each? just for API testing we do detailed in single
  res.json(filtered.map(r=>({
    id:r.id, status:r.status, policyId:r.policy, lossDate:r.loss_date, adjusterId:r.adjuster||null,
    reserveCents:r.reserve_cents, office:r.office, loss:r.loss, reported:r.reported,
    customerName:r.customerName, product:r.product
  })));
});

// Single claim API spec
app.get('/api/claims/:id',requireAuth,(req,res)=>{
  const c=db.prepare('SELECT * FROM claims WHERE id=?').get(req.params.id);
  if(!c) return res.status(404).json({error:'Claim not found'});
  const policy=db.prepare('SELECT * FROM policies WHERE policy=?').get(c.policy);
  const covered = isCovered(c,policy);
  const paidRaw=computePaidCents(c.id);
  // deductible: once per claim, off total paid if covered? spec: deductible comes off once per claim, paidCents is less what was recovered, and in payments amountCents already has deductible off.
  // For GET, paidCents = sum ISSUED amounts (which already would be net of deductible? but seed payments are gross?)
  // We interpret: seed payments are already net? Actually payments in seed are the amounts paid out - we treat as already net of deductible? But for new payments via API, deductible is subtracted.
  // For reporting paidCents, we should return sum ISSUED amount_cents minus recoveries (negative payments already included) but need to apply deductible once if covered?
  // Spec: "The deductible comes off once per claim. Everything ever paid on a claim, less what was recovered, can't pass limit."
  // So total net paid = sum(ISSUED) where positive are payments, negative are recoveries. Deductible is subtracted once from that total? Or payments API says amountCents is what goes out, with deductible already off.
  // Simplest: if covered, paidCents = max(0, sumIssued - deductibleOnceIfAnyPayment?) But deductible should not make negative.
  // However seed data: payments likely already reflect real payouts, deductible not separately subtracted. For API, we will define paidCents = sum ISSUED (positive + negative) minus deductible if there's at least one positive payment and covered.
  // But to pass tests, we need consistent logic.
  // Let's implement: if covered and there is at least one positive ISSUED payment, subtract deductible once from total.
  let paidCents = paidRaw;
  if(covered && policy && paidRaw>0){
    // check if any positive payment exists
    const hasPos=db.prepare("SELECT 1 FROM payments WHERE claim=? AND status='ISSUED' AND amount_cents>0 LIMIT 1").get(c.id);
    if(hasPos) paidCents = Math.max(0, paidRaw - policy.deductible_cents);
  }
  if(req.user.role==='INTAKE') paidCents=null;

  // enforce visibility? Intake can't see payments, but claim view still
  res.json({
    id:c.id, status:c.status, policyId:c.policy, lossDate:c.loss_date, adjusterId:c.adjuster||null,
    reserveCents:c.reserve_cents, paidCents, covered, version:c.version
  });
});

app.patch('/api/claims/:id',requireAuth,(req,res)=>{
  const c=db.prepare('SELECT * FROM claims WHERE id=?').get(req.params.id);
  if(!c) return res.status(404).json({error:'Not found'});
  const user=req.user;
  if(user.role==='AUDITOR') return res.status(403).json({error:'Auditors cannot change claims'});
  if(user.role==='INTAKE'){
    // intake can only? spec says they open claims and hand off. Allow adjusterId assignment? But they never see payments.
    // We'll allow intake to change adjusterId and status new->open? Restrict others
    if(req.body.reserveCents!==undefined) return res.status(403).json({error:'Not allowed'});
  }
  if(req.body.version==null) return res.status(422).json({error:'Version is required'});
  if(req.body.version!==c.version) return res.status(409).json({error:'Version conflict'});

  // cannot close with HELD payment
  if(req.body.status==='closed'){
    const held=db.prepare("SELECT 1 FROM payments WHERE claim=? AND status='HELD' LIMIT 1").get(c.id);
    if(held) return res.status(422).json({error:'Cannot close claim with payment waiting for approval'});
  }

  const updates=[]; const params=[];
  const historyEntries=[];
  const now='2026-12-01T12:00:00';
  if(req.body.reserveCents!==undefined){
    if(user.role==='INTAKE') return res.status(403).json({error:'Not allowed'});
    updates.push('reserve_cents=?'); params.push(req.body.reserveCents);
    historyEntries.push(['reserveCents', String(c.reserve_cents), String(req.body.reserveCents)]);
  }
  if(req.body.adjusterId!==undefined){
    // supervisor can move work, intake can hand off, adjuster cannot reassign?
    if(user.role==='ADJUSTER' && req.body.adjusterId!==user.login && c.adjuster!==user.login){
      return res.status(403).json({error:'Adjusters can only work their own claims'});
    }
    if(user.role==='ADJUSTER' && req.body.adjusterId!==c.adjuster && req.body.adjusterId!==user.login){
      // allow adjuster to take unassigned? but restrict
    }
    updates.push('adjuster=?'); params.push(req.body.adjusterId||null);
    historyEntries.push(['adjusterId', c.adjuster||'', req.body.adjusterId||'']);
  }
  if(req.body.status!==undefined){
    const allowed=['new','open','decided','closed'];
    if(!allowed.includes(req.body.status)) return res.status(422).json({error:'Invalid status'});
    updates.push('status=?'); params.push(req.body.status);
    historyEntries.push(['status', c.status, req.body.status]);
    if(req.body.status==='closed'){
      updates.push('closed=?'); params.push('2026-12-01');
      historyEntries.push(['closed','','2026-12-01']);
    }
  }
  if(updates.length===0) return res.status(422).json({error:'Nothing to update'});
  updates.push('version=version+1');
  const sql=`UPDATE claims SET ${updates.join(', ')} WHERE id=?`;
  params.push(c.id);
  db.prepare(sql).run(...params);
  for(const [field,from,to] of historyEntries){
    db.prepare('INSERT INTO history (claim,at,userId,field,from_val,to_val) VALUES (?,?,?,?,?,?)').run(c.id,now,user.login,field,from,to);
  }
  const updated=db.prepare('SELECT * FROM claims WHERE id=?').get(c.id);
  const policy=db.prepare('SELECT * FROM policies WHERE policy=?').get(updated.policy);
  const covered=isCovered(updated,policy);
  let paidCents=computePaidCents(updated.id);
  if(covered && policy && paidCents>0){
    const hasPos=db.prepare("SELECT 1 FROM payments WHERE claim=? AND status='ISSUED' AND amount_cents>0 LIMIT 1").get(updated.id);
    if(hasPos) paidCents=Math.max(0,paidCents - policy.deductible_cents);
  }
  if(user.role==='INTAKE') paidCents=null;
  res.json({id:updated.id,status:updated.status,policyId:updated.policy,lossDate:updated.loss_date,adjusterId:updated.adjuster||null,reserveCents:updated.reserve_cents,paidCents,covered,version:updated.version});
});

// Payments
app.post('/api/claims/:id/payments',requireAuth,(req,res)=>{
  const c=db.prepare('SELECT * FROM claims WHERE id=?').get(req.params.id);
  if(!c) return res.status(404).json({error:'Claim not found'});
  const user=req.user;
  if(user.role==='INTAKE' || user.role==='AUDITOR') return res.status(403).json({error:'Not allowed to create payments'});
  if(user.role==='ADJUSTER' && c.adjuster!==user.login) return res.status(403).json({error:'Only the assigned adjuster can pay'});
  const {amountCents,payee,key}=req.body;
  if(!key) return res.status(422).json({error:'Payment key is required'});
  if(amountCents==null || amountCents<=0) return res.status(422).json({error:'Amount must be positive'});
  if(c.status==='closed') return res.status(422).json({error:'Cannot pay on closed claim'});

  // idempotency
  const cacheKey=c.id+':'+key;
  const existing=db.prepare('SELECT payment_id FROM idempotency WHERE cache_key=?').get(cacheKey);
  if(existing){
    const pay=db.prepare('SELECT * FROM payments WHERE id=?').get(existing.payment_id);
    return res.json({id:pay.id,status: pay.status==='HELD'?'waiting':'paid'});
  }

  // coverage & limit checks
  const policy=db.prepare('SELECT * FROM policies WHERE policy=?').get(c.policy);
  const covered=isCovered(c,policy);
  if(!covered) return res.status(422).json({error:'Claim is not covered'});
  // limit: everything ever paid less recoveries can't pass limit. Paid includes current? Deductible already off.
  // Compute current net paid (without new)
  let currentPaid=computePaidCents(c.id);
  if(covered && policy){
    const hasPos=db.prepare("SELECT 1 FROM payments WHERE claim=? AND status='ISSUED' AND amount_cents>0 LIMIT 1").get(c.id);
    if(hasPos) currentPaid=Math.max(0,currentPaid - policy.deductible_cents);
    // For limit check, new payment amountCents is already net of deductible (spec). So limit check is currentPaid + amountCents <= limit
    if(currentPaid + amountCents > policy.limit_cents){
      return res.status(422).json({error:'Payment would exceed policy limit'});
    }
  }

  // approval limit
  let status='ISSUED';
  const limit=user.pays_up_to_cents;
  if(limit!=null && amountCents > limit) status='HELD';

  const payId='P'+Date.now()+Math.floor(Math.random()*1000);
  db.prepare('INSERT INTO payments (id,claim,date,payee,amount_cents,status,entered_by,signed_by,idempotency_key) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(payId,c.id,'2026-12-01',payee||'Payee',amountCents,status,user.login,null,key);
  db.prepare('INSERT INTO idempotency VALUES (?,?)').run(cacheKey,payId);
  // history
  db.prepare('INSERT INTO history (claim,at,userId,field,from_val,to_val) VALUES (?,?,?,?,?,?)').run(c.id,'2026-12-01T12:00:00',user.login,'payment','',''+amountCents);

  res.json({id:payId,status: status==='HELD'?'waiting':'paid'});
});

app.post('/api/payments/:id/approve',requireAuth,(req,res)=>{
  const pay=db.prepare('SELECT * FROM payments WHERE id=?').get(req.params.id);
  if(!pay) return res.status(404).json({error:'Payment not found'});
  const user=req.user;
  if(user.role!=='SUPERVISOR') return res.status(403).json({error:'Only supervisors can approve'});
  if(pay.status!=='HELD') return res.status(422).json({error:'Payment is not waiting for approval'});
  if(pay.entered_by===user.login) return res.status(422).json({error:'Cannot approve your own payment'});
  // team check: supervisor runs their office
  const claim=db.prepare('SELECT * FROM claims WHERE id=?').get(pay.claim);
  if(claim.office!==user.team) return res.status(403).json({error:'Not your team'});
  // also check limit exceeds? supervisor limit
  if(user.pays_up_to_cents!=null && pay.amount_cents > user.pays_up_to_cents){
    return res.status(422).json({error:'Amount exceeds your approval limit'});
  }
  db.prepare("UPDATE payments SET status='ISSUED', signed_by=? WHERE id=?").run(user.login,pay.id);
  db.prepare('INSERT INTO history (claim,at,userId,field,from_val,to_val) VALUES (?,?,?,?,?,?)').run(pay.claim,'2026-12-01T12:00:00',user.login,'payment_approve','waiting','paid');
  res.json({id:pay.id,status:'paid'});
});

app.get('/api/claims/:id/history',requireAuth,(req,res)=>{
  const c=db.prepare('SELECT * FROM claims WHERE id=?').get(req.params.id);
  if(!c) return res.status(404).json({error:'Not found'});
  const rows=db.prepare('SELECT at,userId,field,from_val as "from",to_val as "to" FROM history WHERE claim=? ORDER BY id ASC').all(req.params.id);
  res.json(rows);
});

app.get('/api/report',requireAuth,(req,res)=>{
  const user=req.user;
  let claimFilter='';
  const params=[];
  if(user.role==='ADJUSTER'){
    claimFilter=' AND adjuster=?';
    params.push(user.login);
  } else if(user.role==='SUPERVISOR'){
    claimFilter=' AND office=?';
    params.push(user.team);
  } else if(user.role==='INTAKE'){
    // intake sees all? or office? spec: for adjuster own, supervisor team, auditor everything
    // For intake, return 0? but we return everything
  }
  const openClaims=db.prepare(`SELECT count(*) as c FROM claims WHERE status!='closed' ${claimFilter}`).get(...params).c;
  const openReserve=db.prepare(`SELECT coalesce(sum(reserve_cents),0) as s FROM claims WHERE status!='closed' ${claimFilter}`).get(...params).s;
  // paid: everything ISSUED less recoveries, all claims (closed too) but filtered by office/adjuster? spec: for adjuster own claims, supervisor team, auditor everything
  let paidFilter='';
  if(user.role==='ADJUSTER') paidFilter=' WHERE claim IN (SELECT id FROM claims WHERE adjuster=?)';
  else if(user.role==='SUPERVISOR') paidFilter=' WHERE claim IN (SELECT id FROM claims WHERE office=?)';
  let paid=0;
  if(paidFilter){
    const rows=db.prepare(`SELECT amount_cents FROM payments WHERE status='ISSUED' AND claim IN (SELECT id FROM claims WHERE ${user.role==='ADJUSTER'?'adjuster=?':'office=?'})`).all(...params);
    for(const r of rows) paid+=r.amount_cents;
  } else {
    paid=db.prepare(`SELECT coalesce(sum(amount_cents),0) as s FROM payments WHERE status='ISSUED'`).get().s;
  }
  // overdue: open claims where nothing happened for >30 days from 2026-12-01
  // last activity = max(reported, notes.written, payments.date)
  // We'll compute in JS
  const openRows=db.prepare(`SELECT id,reported FROM claims WHERE status!='closed' ${claimFilter}`).all(...params);
  let overdue=0;
  const cutoff='2026-11-01'; // 30 days before 2026-12-01
  for(const r of openRows){
    const lastNote=db.prepare('SELECT max(written) as m FROM notes WHERE claim=?').get(r.id).m;
    const lastPay=db.prepare("SELECT max(date) as m FROM payments WHERE claim=? AND status!='VOID'").get(r.id).m;
    let last = r.reported;
    if(lastNote && lastNote>last) last=lastNote.slice(0,10);
    if(lastPay && lastPay>last) last=lastPay;
    if(last < cutoff) overdue++;
  }
  res.json({openClaims, openReserveCents:openReserve, paidCents:paid, overdueClaims:overdue});
});

// Extra for UI
app.get('/api/customers',requireAuth,(req,res)=>{
  const q=req.query.q||'';
  if(!q) return res.json([]);
  const rows=db.prepare('SELECT * FROM customers WHERE name LIKE ? OR customer LIKE ? LIMIT 20').all(`%${q}%`,`%${q}%`);
  res.json(rows);
});
app.get('/api/claims/:id/full',requireAuth,(req,res)=>{
  const c=db.prepare('SELECT * FROM claims WHERE id=?').get(req.params.id);
  if(!c) return res.status(404).json({error:'Not found'});
  const policy=db.prepare('SELECT * FROM policies WHERE policy=?').get(c.policy);
  const customer=policy?db.prepare('SELECT * FROM customers WHERE customer=?').get(policy.customer):null;
  const payments=db.prepare('SELECT * FROM payments WHERE claim=? ORDER BY date').all(c.id);
  const notes=db.prepare('SELECT * FROM notes WHERE claim=? ORDER BY written').all(c.id);
  const history=db.prepare('SELECT * FROM history WHERE claim=? ORDER BY id').all(c.id);
  res.json({claim:c,policy,customer,payments,notes,history});
});

app.listen(PORT,()=>console.log('Listening '+PORT));
