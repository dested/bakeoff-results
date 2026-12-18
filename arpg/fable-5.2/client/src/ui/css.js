// All UI styling, injected once as a <style> element. No external assets.
export const CSS = `
#ui { --bg:#0e0b09; --bg2:#19130e; --line:#5c4326; --line2:#8a6534; --text:#d8cfc0; --dim:#8f8473; --ember:#ff8a3a;
  --gold:#e8c36a; --head:#e2b877; --red:#c23a2b; --blue:#4a8fe0; --good:#7fd17a; --bad:#e0584a;
  font-family:'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif; color:var(--text); font-size:14px; line-height:1.3; }
#ui * { box-sizing:border-box; }
#ui .lh-hit { pointer-events:auto; }
#ui ::-webkit-scrollbar { width:8px; } #ui ::-webkit-scrollbar-track { background:rgba(0,0,0,.35); }
#ui ::-webkit-scrollbar-thumb { background:#4a3620; border-radius:4px; }

/* ---------- generic panel ---------- */
.lh-panel { position:absolute; pointer-events:auto; display:none; flex-direction:column;
  background:linear-gradient(180deg, rgba(30,22,16,.97), rgba(13,10,8,.975) 60%);
  border:1px solid var(--line); border-radius:3px;
  box-shadow:0 0 0 1px #000, inset 0 0 0 1px rgba(255,190,110,.06), inset 0 0 60px rgba(0,0,0,.55), 0 18px 50px rgba(0,0,0,.75); }
.lh-panel.open { display:flex; animation:lh-pop .16s ease-out; }
@keyframes lh-pop { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:none; } }
.lh-panel::before, .lh-panel::after { content:''; position:absolute; width:14px; height:14px; border:1px solid var(--line2); pointer-events:none; }
.lh-panel::before { left:-3px; top:-3px; border-right:none; border-bottom:none; }
.lh-panel::after { right:-3px; bottom:-3px; border-left:none; border-top:none; }
.lh-ph { position:relative; flex:none; height:38px; line-height:37px; text-align:center; font-variant:small-caps; letter-spacing:.2em; font-size:17px; color:var(--head);
  background:linear-gradient(90deg, transparent, rgba(255,140,60,.11), transparent); border-bottom:1px solid transparent;
  border-image:linear-gradient(90deg, transparent, var(--line2), transparent) 1; text-shadow:0 0 12px rgba(255,140,60,.35); }
.lh-px { position:absolute; right:8px; top:7px; width:24px; height:24px; line-height:21px; text-align:center; color:var(--dim); cursor:pointer; font-size:20px; border:1px solid transparent; border-radius:2px; letter-spacing:0; }
.lh-px:hover { color:#ffd9a0; border-color:var(--line); background:rgba(255,140,60,.08); }
.lh-pb { flex:1; padding:12px 14px 14px; overflow-y:auto; overflow-x:hidden; min-height:0; }
.lh-sec { font-variant:small-caps; letter-spacing:.16em; color:var(--head); font-size:13px; margin:10px 0 6px; display:flex; align-items:center; gap:8px; }
.lh-sec::after { content:''; flex:1; height:1px; background:linear-gradient(90deg, var(--line), transparent); }
.lh-dim { color:var(--dim); } .lh-gold { color:var(--gold); } .lh-good { color:var(--good); } .lh-bad { color:var(--bad); }
.lh-sm { font-size:12px; }
.lh-btn { pointer-events:auto; white-space:nowrap; font-family:inherit; font-size:14px; font-variant:small-caps; letter-spacing:.1em; color:#ecdcb8; cursor:pointer;
  background:linear-gradient(180deg,#3b2a1a,#21160f); border:1px solid #7a5a30; border-radius:2px; padding:6px 14px;
  box-shadow:inset 0 1px 0 rgba(255,210,150,.12), 0 1px 0 #000; text-shadow:0 1px 0 #000; }
.lh-btn:hover { background:linear-gradient(180deg,#523a22,#2c1d12); border-color:#b98a48; color:#fff2d2; }
.lh-btn:active { transform:translateY(1px); }
.lh-btn[disabled] { opacity:.38; cursor:default; pointer-events:none; }
.lh-btn.big { font-size:18px; padding:10px 30px; letter-spacing:.22em; }
.lh-btn.ember { border-color:#c9712c; background:linear-gradient(180deg,#6b3414,#35190b); box-shadow:inset 0 1px 0 rgba(255,210,150,.2), 0 0 14px rgba(255,120,40,.25); }
.lh-btn.ember:hover { background:linear-gradient(180deg,#8a4319,#45200d); }
.lh-btn.sm { padding:2px 8px; font-size:12px; }
.lh-in { pointer-events:auto; font-family:inherit; font-size:15px; color:#f0e6d0; background:rgba(0,0,0,.55); border:1px solid var(--line); border-radius:2px; padding:6px 9px; outline:none; user-select:text; -webkit-user-select:text; }
.lh-in:focus { border-color:#c98a48; box-shadow:0 0 10px rgba(255,140,60,.25); }

/* ---------- item slots ---------- */
.lh-slot { position:relative; width:52px; height:52px; background:rgba(0,0,0,.5) center/cover no-repeat; border:1px solid #3a2c1c; border-radius:2px;
  box-shadow:inset 0 0 10px rgba(0,0,0,.8); pointer-events:auto; }
.lh-slot.has { cursor:pointer; }
.lh-slot.r0.has { border-color:#6e675c; } .lh-slot.r1.has { border-color:#3f7fc8; box-shadow:inset 0 0 12px rgba(70,140,255,.35); }
.lh-slot.r2.has { border-color:#c9a53a; box-shadow:inset 0 0 12px rgba(255,210,80,.35); }
.lh-slot.r3.has { border-color:#ff7a2a; box-shadow:inset 0 0 14px rgba(255,120,40,.55), 0 0 8px rgba(255,120,40,.35); }
.lh-slot:hover.has { filter:brightness(1.25); }
.lh-slot.over { outline:1px solid #ffd9a0; }
.lh-slot.sel { outline:2px solid var(--ember); }
.lh-slot.locked { opacity:.35; }
.lh-slot.bad::after { content:''; position:absolute; inset:0; background:rgba(160,20,10,.33); }
.lh-slot .arr { position:absolute; right:2px; top:0; font-size:12px; text-shadow:0 0 3px #000, 0 0 3px #000; }
.lh-slot .ph { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:10px; letter-spacing:.08em; color:#4d4336; font-variant:small-caps; text-align:center; }
.lh-ghost { position:absolute; width:52px; height:52px; pointer-events:none; background:center/cover no-repeat; opacity:.9; z-index:90; filter:drop-shadow(0 4px 8px #000); }

/* ---------- tooltip ---------- */
.lh-tip { position:absolute; z-index:100; pointer-events:none; display:none; min-width:190px; max-width:300px; padding:9px 12px 10px;
  background:linear-gradient(180deg, rgba(22,16,12,.98), rgba(8,6,5,.98)); border:1px solid var(--line2); border-radius:2px;
  box-shadow:0 0 0 1px #000, 0 8px 30px rgba(0,0,0,.8); font-size:13.5px; }
.lh-tip .tl { margin:1px 0; } .lh-tip .name { font-size:16px; letter-spacing:.04em; margin-bottom:1px; }
.lh-tip .r0 { color:#cfc8b8; } .lh-tip .r1 { color:#5aa9ff; } .lh-tip .r2 { color:#ffd75a; } .lh-tip .r3 { color:#ff7a2a; text-shadow:0 0 10px rgba(255,120,40,.5); }
.lh-tip .sub { color:var(--dim); font-variant:small-caps; letter-spacing:.1em; font-size:12px; margin-bottom:6px; }
.lh-tip .base { color:#efe7d6; } .lh-tip .mod { color:#8fb8ff; } .lh-tip .uniq { color:#ffb070; font-style:italic; margin:5px 0; }
.lh-tip .req { color:var(--dim); font-size:12px; margin-top:5px; } .lh-tip .val { color:var(--gold); font-size:12px; }
.lh-tip .req.no { color:var(--bad); }
.lh-tip .hd { font-variant:small-caps; letter-spacing:.14em; font-size:11px; color:var(--dim); border-bottom:1px solid #33271a; margin:-2px 0 5px; padding-bottom:3px; }
.lh-tip .hint { color:#7c7263; font-size:11.5px; margin-top:6px; border-top:1px solid #2a2016; padding-top:5px; }
.lh-tip .desc { color:#c9bfae; margin:5px 0; } .lh-tip .num { color:#ffd9a0; } .lh-tip .next { color:#8fd08a; font-size:12.5px; }

/* ---------- HUD ---------- */
.lh-hud { position:absolute; left:50%; bottom:6px; transform:translateX(-50%); display:flex; align-items:flex-end; gap:6px; pointer-events:none; }
.lh-orb { position:relative; width:136px; height:136px; border-radius:50%; flex:none; pointer-events:auto;
  background:radial-gradient(circle at 50% 40%, #15110f, #050404 75%); box-shadow:0 0 0 3px #1a120b, 0 0 0 4px #7a5a30, 0 0 0 7px #120c08, 0 0 0 8px #3d2c18, 0 6px 22px #000; overflow:hidden; }
.lh-orb .fill { position:absolute; left:0; right:0; bottom:0; height:100%; transition:height .18s linear; }
.lh-orb.life .fill { background:linear-gradient(180deg,#e2452f 0%,#a31b14 45%,#5a0b0a 100%); box-shadow:0 -2px 10px rgba(255,90,60,.6); }
.lh-orb.spirit .fill { background:linear-gradient(180deg,#58b4ff 0%,#1f5fc0 45%,#0d2a66 100%); box-shadow:0 -2px 10px rgba(90,170,255,.6); }
.lh-orb .fill::before { content:''; position:absolute; left:-50%; top:-7px; width:200%; height:14px; border-radius:50%; background:rgba(255,255,255,.22); animation:lh-wave 3.2s ease-in-out infinite; }
@keyframes lh-wave { 0%,100% { transform:translateX(-6%) scaleY(1); } 50% { transform:translateX(6%) scaleY(.55); } }
.lh-orb .glass { position:absolute; inset:0; border-radius:50%; background:radial-gradient(circle at 32% 26%, rgba(255,255,255,.34), rgba(255,255,255,0) 28%), radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,.62) 100%); }
.lh-orb .num { position:absolute; left:0; right:0; top:50%; transform:translateY(-50%); text-align:center; font-size:17px; color:#fff; text-shadow:0 1px 3px #000, 0 0 6px #000; letter-spacing:.03em; }
.lh-orb .num small { display:block; font-size:11px; opacity:.75; letter-spacing:.1em; font-variant:small-caps; }
.lh-orb.low { animation:lh-low .7s ease-in-out infinite; }
@keyframes lh-low { 50% { box-shadow:0 0 0 3px #1a120b, 0 0 0 4px #ff4a3a, 0 0 0 7px #120c08, 0 0 0 8px #3d2c18, 0 0 26px rgba(255,40,30,.8); } }
.lh-bar { position:relative; pointer-events:auto; padding:9px 12px 7px; margin-bottom:4px;
  background:linear-gradient(180deg, rgba(34,25,18,.96), rgba(12,9,7,.97)); border:1px solid var(--line); border-radius:3px;
  box-shadow:0 0 0 1px #000, inset 0 0 0 1px rgba(255,190,110,.06), 0 8px 26px rgba(0,0,0,.7); }
.lh-skills { display:flex; gap:7px; align-items:center; }
.lh-sk { position:relative; width:60px; height:60px; border:1px solid #6a4f2a; border-radius:3px; background:#090706 center/cover no-repeat; box-shadow:inset 0 0 0 1px #000, 0 2px 5px #000; cursor:pointer; overflow:hidden; }
.lh-sk:hover { border-color:#d9a85a; }
.lh-sk .key { position:absolute; left:3px; top:1px; font-size:11px; color:#f3e6c8; text-shadow:0 0 3px #000, 0 1px 2px #000; letter-spacing:.03em; z-index:3; }
.lh-sk .rank { position:absolute; right:3px; bottom:0; font-size:11px; color:#ffd9a0; text-shadow:0 0 3px #000, 0 1px 2px #000; z-index:3; }
.lh-sk .cd { position:absolute; inset:0; background:conic-gradient(rgba(0,0,0,0) calc(var(--p)*1turn), rgba(0,0,0,.78) 0); display:none; z-index:1; }
.lh-sk .cdt { position:absolute; inset:0; display:none; align-items:center; justify-content:center; font-size:20px; color:#fff; text-shadow:0 0 5px #000, 0 0 5px #000; z-index:2; }
.lh-sk.cding .cd, .lh-sk.cding .cdt { display:flex; }
.lh-sk.nomana { filter:saturate(.25) brightness(.6); } .lh-sk.nomana::after { content:''; position:absolute; inset:0; background:rgba(40,80,200,.22); }
.lh-sk.locked::before { content:''; position:absolute; inset:0; background:rgba(8,6,5,.8); z-index:1; }
.lh-sk .lock { position:absolute; inset:0; display:none; align-items:center; justify-content:center; font-size:11px; color:#b9ad98; font-variant:small-caps; letter-spacing:.06em; text-align:center; text-shadow:0 0 4px #000; z-index:3; line-height:1.1; }
.lh-sk.locked .lock { display:flex; }
.lh-sk .pip { position:absolute; right:1px; top:-1px; width:16px; height:16px; line-height:15px; border-radius:50%; background:#d97a1e; color:#fff; font-size:13px; text-align:center; display:none; z-index:4; box-shadow:0 0 8px #ff8a3a; animation:lh-pulse 1.2s ease-in-out infinite; }
.lh-sk.canup .pip { display:block; }
.lh-sk.ready { animation:lh-ready .35s ease-out; }
@keyframes lh-ready { 0% { box-shadow:0 0 0 2px #ffe2a8, 0 0 18px #ffb060; filter:brightness(1.8); } 100% { box-shadow:inset 0 0 0 1px #000, 0 2px 5px #000; } }
@keyframes lh-pulse { 50% { transform:scale(1.18); filter:brightness(1.3); } }
.lh-sep { width:1px; height:52px; background:linear-gradient(180deg, transparent, var(--line), transparent); margin:0 3px; }
.lh-flask .cnt { position:absolute; right:3px; bottom:0; font-size:14px; color:#fff; text-shadow:0 0 4px #000, 0 1px 2px #000; z-index:3; }
.lh-flask.empty { filter:grayscale(1) brightness(.5); }
.lh-xp { position:relative; height:9px; margin-top:8px; background:#0a0706; border:1px solid #3a2c1c; border-radius:2px; overflow:hidden; }
.lh-xp .f { position:absolute; left:0; top:0; bottom:0; width:0; background:linear-gradient(90deg,#7a4a12,#e9a43a 70%,#ffe0a0); box-shadow:0 0 8px rgba(255,170,60,.6); transition:width .3s; }
.lh-xp .tk { position:absolute; top:0; bottom:0; width:1px; background:rgba(0,0,0,.6); }
.lh-under { display:flex; justify-content:space-between; align-items:center; margin-top:4px; font-size:12.5px; color:var(--dim); letter-spacing:.05em; }
.lh-under b { color:var(--head); font-weight:normal; font-variant:small-caps; letter-spacing:.12em; }
.lh-under .g { color:var(--gold); }
.lh-coin { display:inline-block; width:11px; height:11px; border-radius:50%; background:radial-gradient(circle at 35% 30%, #fff3b8, #e0a92e 55%, #8a5a10); margin-right:5px; vertical-align:-1px; box-shadow:0 0 4px rgba(255,200,80,.5); }

.lh-menu { position:absolute; right:14px; bottom:12px; display:flex; gap:5px; pointer-events:auto; }
.lh-mb { position:relative; width:38px; height:38px; border:1px solid var(--line); border-radius:3px; background:linear-gradient(180deg,#2a1e14,#120d09); color:#d9c8a4; font-size:15px; text-align:center; line-height:36px; cursor:pointer; font-variant:small-caps; box-shadow:0 2px 6px #000; }
.lh-mb:hover { border-color:#d9a85a; color:#fff2d2; }
.lh-mb .dot { position:absolute; right:-4px; top:-4px; width:14px; height:14px; border-radius:50%; background:#d97a1e; box-shadow:0 0 8px #ff8a3a; display:none; font-size:10px; line-height:14px; color:#fff; animation:lh-pulse 1.2s ease-in-out infinite; }
.lh-mb.pts .dot { display:block; }
.lh-ping { position:absolute; right:16px; bottom:56px; font-size:11px; color:#6f6658; letter-spacing:.05em; }

/* ---------- top right: minimap, quest ---------- */
.lh-tr { position:absolute; right:16px; top:14px; width:226px; display:flex; flex-direction:column; align-items:center; pointer-events:none; }
.lh-mm { position:relative; width:212px; height:212px; border-radius:50%; overflow:hidden; pointer-events:auto; cursor:pointer;
  box-shadow:0 0 0 2px #120c08, 0 0 0 3px #8a6534, 0 0 0 6px #120c08, 0 0 0 7px #3d2c18, 0 8px 24px #000; background:#070606; }
.lh-mm canvas { width:100%; height:100%; display:block; }
.lh-mm::after { content:''; position:absolute; inset:0; border-radius:50%; box-shadow:inset 0 0 26px 6px rgba(0,0,0,.85); pointer-events:none; }
.lh-zn { margin-top:9px; font-variant:small-caps; letter-spacing:.18em; font-size:14px; color:var(--head); text-shadow:0 1px 3px #000, 0 0 8px #000; text-align:center; }
.lh-quest { margin-top:10px; width:226px; padding:8px 11px 9px; pointer-events:none; background:linear-gradient(180deg, rgba(20,15,11,.82), rgba(10,8,6,.7)); border-left:2px solid #c98a3a; border-radius:2px; text-shadow:0 1px 2px #000; }
.lh-quest .qt { color:#ffcf7a; font-variant:small-caps; letter-spacing:.1em; font-size:14.5px; }
.lh-quest .qx { font-size:12.5px; color:#c2b8a6; margin-top:3px; }
.lh-quest .qp { font-size:13px; color:#fff; margin-top:5px; }
.lh-quest .qd { font-size:13.5px; color:#ffd98a; margin-top:6px; letter-spacing:.02em; }
.lh-quest .qbar { height:4px; background:#000; margin-top:4px; border-radius:2px; overflow:hidden; } .lh-quest .qbar i { display:block; height:100%; background:#e9a43a; width:0; transition:width .3s; }

/* ---------- target / boss ---------- */
.lh-target { position:absolute; left:50%; top:16px; transform:translateX(-50%); width:330px; text-align:center; pointer-events:none; display:none; text-shadow:0 1px 3px #000, 0 0 8px #000; }
.lh-target .tn { font-size:17px; letter-spacing:.06em; }
.lh-target .ts { font-size:12px; color:var(--dim); font-variant:small-caps; letter-spacing:.12em; }
.lh-hpbar { position:relative; height:13px; margin:5px 0 4px; background:#0a0605; border:1px solid #4a3620; border-radius:2px; overflow:hidden; box-shadow:0 2px 8px #000; }
.lh-hpbar i { position:absolute; left:0; top:0; bottom:0; width:100%; background:linear-gradient(180deg,#e0482f,#8a1711); transition:width .12s linear; }
.lh-hpbar span { position:absolute; inset:0; font-size:10.5px; line-height:11px; color:#fff; text-shadow:0 0 3px #000; letter-spacing:.05em; }
.lh-target .af span { display:inline-block; margin:0 5px; font-variant:small-caps; letter-spacing:.1em; font-size:13px; }
.lh-target .tip { margin-top:4px; font-size:13px; font-style:italic; color:#d9cdb6; background:rgba(0,0,0,.45); padding:3px 8px; border-radius:2px; display:inline-block; }
.lh-boss { position:absolute; left:50%; top:14px; transform:translateX(-50%); width:720px; text-align:center; display:none; pointer-events:none; text-shadow:0 1px 3px #000, 0 0 10px #000; }
.lh-boss .bn { font-size:22px; letter-spacing:.22em; font-variant:small-caps; color:#ffb070; text-shadow:0 0 16px rgba(255,90,30,.7), 0 1px 3px #000; }
.lh-boss .bb { position:relative; height:20px; margin-top:6px; background:#090504; border:1px solid #8a6534; box-shadow:0 0 0 1px #000, 0 0 22px rgba(255,80,20,.25), 0 4px 14px #000; }
.lh-boss .bb i { position:absolute; left:0; top:0; bottom:0; width:100%; background:linear-gradient(180deg,#ff8a3a,#c2361a 55%,#6a120a); transition:width .15s linear; }
.lh-boss .bb u { position:absolute; top:-3px; bottom:-3px; width:2px; background:#ffe2a8; box-shadow:0 0 6px #ffb060; }
.lh-boss .bp { margin-top:5px; font-size:12.5px; color:#d9c8a4; font-variant:small-caps; letter-spacing:.2em; }
.lh-boss.p2 .bb i { background:linear-gradient(180deg,#b88aff,#5a2ab8 55%,#24104a); } .lh-boss.p3 .bb i { background:linear-gradient(180deg,#fff0b0,#ff9a2a 50%,#b02a0a); }

/* ---------- banners and toasts ---------- */
.lh-zone { position:absolute; left:0; right:0; top:19%; text-align:center; pointer-events:none; opacity:0; }
.lh-zone.on { animation:lh-zone 4.6s ease-out forwards; }
.lh-zone .zn { font-size:50px; letter-spacing:.3em; font-variant:small-caps; color:#f3e2c2; text-shadow:0 0 30px rgba(255,140,60,.6), 0 2px 6px #000; }
.lh-zone .zs { font-size:19px; letter-spacing:.24em; color:#c9b89a; font-style:italic; margin-top:2px; text-shadow:0 1px 4px #000; }
.lh-zone .zl { width:420px; height:1px; margin:8px auto; background:linear-gradient(90deg, transparent, #e2b877, transparent); }
@keyframes lh-zone { 0% { opacity:0; transform:translateY(12px); letter-spacing:.1em; } 14% { opacity:1; transform:none; } 75% { opacity:1; } 100% { opacity:0; } }
.lh-toasts { position:absolute; left:0; right:0; top:31%; display:flex; flex-direction:column; align-items:center; gap:8px; pointer-events:none; }
.lh-toast { padding:8px 34px; font-size:22px; letter-spacing:.14em; font-variant:small-caps; text-shadow:0 0 14px rgba(0,0,0,.9), 0 1px 3px #000; animation:lh-toast 4.2s ease-out forwards;
  background:linear-gradient(90deg, transparent, rgba(0,0,0,.62) 20%, rgba(0,0,0,.62) 80%, transparent); }
.lh-toast.quest { color:#ffd27a; } .lh-toast.boss { color:#ff8a4a; font-size:26px; } .lh-toast.level { color:#fff1c2; font-size:30px; text-shadow:0 0 24px #ffb040, 0 0 8px #ff8a3a, 0 1px 3px #000; }
.lh-toast { text-align:center; max-width:900px; }
.lh-toast small { display:block; font-size:14px; letter-spacing:.12em; color:#d9c8a4; font-variant:normal; font-style:italic; }
@keyframes lh-toast { 0% { opacity:0; transform:scale(1.25); } 10% { opacity:1; transform:none; } 80% { opacity:1; } 100% { opacity:0; transform:translateY(-10px); } }
.lh-feed { position:absolute; right:260px; top:18px; width:340px; display:flex; flex-direction:column; align-items:flex-end; gap:2px; pointer-events:none; }
.lh-feed div { font-size:13.5px; padding:1px 8px; background:rgba(0,0,0,.4); border-radius:2px; text-shadow:0 1px 2px #000; animation:lh-feed 6s linear forwards; max-width:340px; text-align:right; }
.lh-feed .loot { color:#ffd98a; } .lh-feed .warn { color:#ff8a7a; } .lh-feed .info { color:#cfc6b4; } .lh-feed .party { color:#8fd0ff; }
@keyframes lh-feed { 0% { opacity:0; transform:translateX(12px); } 5% { opacity:1; transform:none; } 85% { opacity:1; } 100% { opacity:0; } }
.lh-vig { position:absolute; inset:0; pointer-events:none; opacity:0; background:radial-gradient(ellipse at center, rgba(120,0,0,0) 58%, rgba(170,8,4,.5) 100%); transition:opacity .25s; }
.lh-vig.low { animation:lh-vig .8s ease-in-out infinite; }
@keyframes lh-vig { 0%,100% { opacity:.3; } 50% { opacity:.85; } }
.lh-flash { position:absolute; inset:0; pointer-events:none; opacity:0; background:radial-gradient(ellipse at center, rgba(255,40,20,.08) 30%, rgba(255,20,10,.5) 100%); }
.lh-flash.on { animation:lh-flash .45s ease-out; }
@keyframes lh-flash { 0% { opacity:1; } 100% { opacity:0; } }
.lh-death { position:absolute; inset:0; z-index:60; display:none; flex-direction:column; align-items:center; justify-content:center; pointer-events:auto;
  background:radial-gradient(ellipse at center, rgba(30,0,0,.35), rgba(5,0,0,.86)); animation:lh-fadein 1.2s ease-out; }
.lh-death.on { display:flex; }
.lh-death h1 { font-size:64px; font-weight:normal; letter-spacing:.3em; font-variant:small-caps; color:#c8301e; text-shadow:0 0 30px rgba(255,30,10,.5), 0 3px 6px #000; margin:0 0 6px; }
.lh-death p { font-size:17px; color:#c9b89a; font-style:italic; margin:4px 0 26px; letter-spacing:.06em; }
@keyframes lh-fadein { from { opacity:0; } to { opacity:1; } }

.lh-loot { position:absolute; right:14px; bottom:78px; display:flex; flex-direction:column; align-items:flex-end; gap:5px; pointer-events:none; z-index:40; }
.lh-loot div { padding:5px 14px 6px 26px; font-size:16px; text-align:right; text-shadow:0 1px 3px #000, 0 0 8px #000; border-right:2px solid currentColor;
  background:linear-gradient(90deg, rgba(0,0,0,0), rgba(0,0,0,.72) 28%); animation:lh-loot 5s ease-out forwards; }
.lh-loot small { display:block; color:#b9ad98; font-size:11px; letter-spacing:.16em; font-variant:small-caps; }
@keyframes lh-loot { 0% { opacity:0; transform:translateX(24px); } 7% { opacity:1; transform:none; } 82% { opacity:1; } 100% { opacity:0; } }
.lh-mb.pulse { animation:lh-mbpulse .7s ease-in-out 7; border-color:#ffd27a; color:#fff2d2; }
@keyframes lh-mbpulse { 50% { box-shadow:0 0 18px #ffb040, 0 0 5px #fff; transform:scale(1.14); } }
.lh-chat.film .lh-chatrow { display:none; }
.lh-chat.film .lh-chatlog { height:auto; max-height:96px; background:none; mask-image:none; -webkit-mask-image:none; overflow:hidden; }
/* ---------- chat ---------- */
.lh-chat { position:absolute; left:14px; bottom:14px; width:430px; pointer-events:none; }
.lh-chatlog { height:196px; overflow-y:auto; padding:6px 8px; font-size:14px; line-height:1.36; text-shadow:0 1px 2px #000, 0 0 4px #000; pointer-events:none;
  background:linear-gradient(180deg, rgba(0,0,0,0), rgba(0,0,0,.34)); border-radius:3px; mask-image:linear-gradient(180deg, transparent, #000 22%); -webkit-mask-image:linear-gradient(180deg, transparent, #000 22%); user-select:text; -webkit-user-select:text; }
.lh-chat.active .lh-chatlog { pointer-events:auto; background:rgba(8,6,5,.8); mask-image:none; -webkit-mask-image:none; }
.lh-chatlog::-webkit-scrollbar { width:0; } .lh-chat.active .lh-chatlog::-webkit-scrollbar { width:6px; }
.lh-cl { word-wrap:break-word; } .lh-cl .who { cursor:pointer; } .lh-cl .who:hover { text-decoration:underline; }
.lh-cl.say { color:#e6ddcc; } .lh-cl.party { color:#7cc4ff; } .lh-cl.w { color:#e79bff; } .lh-cl.sys { color:#c9a86a; font-style:italic; }
.lh-cl.sys.warn { color:#ff8a7a; } .lh-cl.sys.loot { color:#ffd98a; } .lh-cl.sys.quest { color:#ffcf7a; } .lh-cl.sys.boss { color:#ff9a5a; } .lh-cl.sys.party { color:#8fd0ff; }
.lh-chatrow { display:flex; gap:5px; margin-top:5px; pointer-events:auto; opacity:.55; }
.lh-chat.active .lh-chatrow { opacity:1; }
.lh-chtab { flex:none; width:64px; text-align:center; padding:5px 0; font-size:12.5px; font-variant:small-caps; letter-spacing:.1em; border:1px solid var(--line); background:rgba(10,8,6,.8); cursor:pointer; border-radius:2px; }
.lh-chtab.party { color:#7cc4ff; } .lh-chtab.say { color:#e6ddcc; }
.lh-chatin { flex:1; font-size:14px; padding:4px 8px; }

/* ---------- party ---------- */
.lh-party { position:absolute; left:14px; top:120px; width:196px; display:flex; flex-direction:column; gap:7px; pointer-events:none; }
.lh-pf { position:relative; pointer-events:auto; padding:5px 8px 7px; background:linear-gradient(90deg, rgba(20,15,11,.9), rgba(10,8,6,.55)); border-left:3px solid #888; border-radius:2px; text-shadow:0 1px 2px #000; }
.lh-pf .pn { font-size:14px; display:flex; justify-content:space-between; gap:6px; } .lh-pf .pn span:first-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.lh-pf .pl { color:var(--dim); font-size:12px; flex:none; }
.lh-pf .hb { height:7px; background:#0a0605; border:1px solid #3a2a1a; margin-top:3px; border-radius:1px; overflow:hidden; } .lh-pf .hb i { display:block; height:100%; background:linear-gradient(180deg,#e0482f,#8a1711); transition:width .2s; }
.lh-pf.far { opacity:.6; } .lh-pf.dead .pn { color:#a33; } .lh-pf.dead .hb i { width:0 !important; }
.lh-pf .kx { position:absolute; right:4px; bottom:9px; font-size:11px; color:#7a6f60; cursor:pointer; display:none; } .lh-pf:hover .kx { display:block; } .lh-pf .kx:hover { color:#ff8a7a; }
.lh-pleave { pointer-events:auto; align-self:flex-start; }
.lh-pops { position:absolute; left:50%; top:150px; z-index:80; transform:translateX(-50%); display:flex; flex-direction:column; gap:8px; align-items:center; pointer-events:none; }
.lh-popup { pointer-events:auto; padding:10px 16px 12px; text-align:center; background:linear-gradient(180deg, rgba(34,25,18,.97), rgba(12,9,7,.97)); border:1px solid var(--line2); border-radius:3px; box-shadow:0 0 0 1px #000, 0 10px 30px rgba(0,0,0,.8), 0 0 22px rgba(255,140,60,.15); animation:lh-pop .2s ease-out; }
.lh-popup .pt { margin-bottom:8px; font-size:15px; } .lh-popup .pt b { color:#ffd9a0; font-weight:normal; }
.lh-popup .lh-btn { margin:0 4px; }
.lh-ctx { position:absolute; z-index:95; min-width:150px; pointer-events:auto; padding:4px; background:linear-gradient(180deg, rgba(30,22,16,.98), rgba(12,9,7,.98)); border:1px solid var(--line2); border-radius:2px; box-shadow:0 0 0 1px #000, 0 8px 24px rgba(0,0,0,.8); }
.lh-ctx .ch { padding:3px 10px 5px; color:var(--head); font-variant:small-caps; letter-spacing:.12em; border-bottom:1px solid #33271a; margin-bottom:3px; }
.lh-ctx .ci { padding:5px 10px; cursor:pointer; border-radius:2px; } .lh-ctx .ci:hover { background:rgba(255,140,60,.16); color:#fff2d2; }

/* ---------- inventory / character / skills ---------- */
.lh-p-inv { right:16px; top:262px; width:500px; }
.lh-doll { display:grid; grid-template-columns:repeat(4, 52px); grid-template-rows:repeat(2, 52px); gap:8px 22px; justify-content:center; padding:4px 0 2px; }
.lh-doll .lh-slot { background-color:rgba(0,0,0,.6); }
.lh-bag { display:grid; grid-template-columns:repeat(8, 52px); gap:6px; justify-content:center; }
.lh-invfoot { display:flex; justify-content:space-between; align-items:center; margin-top:10px; font-size:13.5px; }
.lh-p-char { left:16px; top:110px; width:380px; max-height:calc(100% - 370px); }
.lh-chead { display:flex; gap:12px; align-items:center; margin-bottom:4px; } .lh-chead img { width:60px; height:60px; } .lh-chead .cn { font-size:21px; letter-spacing:.05em; }
.lh-attr { display:flex; align-items:center; gap:8px; padding:3px 4px; border-radius:2px; } .lh-attr:hover { background:rgba(255,160,80,.06); }
.lh-attr .an { width:86px; font-variant:small-caps; letter-spacing:.1em; color:#e8dcc4; } .lh-attr .av { width:44px; text-align:right; font-size:17px; color:#fff; }
.lh-attr .ad { flex:1; font-size:11.5px; color:var(--dim); line-height:1.2; }
.lh-plus { width:24px; height:24px; line-height:20px; padding:0; text-align:center; font-size:18px; flex:none; border-radius:50%; border:1px solid #c9712c; background:radial-gradient(circle at 40% 30%, #a8541c, #4a2208); color:#fff; cursor:pointer; pointer-events:auto; box-shadow:0 0 8px rgba(255,120,40,.45); font-family:inherit; }
.lh-plus:hover { filter:brightness(1.3); } .lh-plus[disabled] { visibility:hidden; }
.lh-stats { display:grid; grid-template-columns:1fr 1fr; gap:1px 18px; font-size:13.5px; } .lh-stats div { display:flex; justify-content:space-between; padding:2px 0; border-bottom:1px solid rgba(90,66,38,.25); } .lh-stats span:first-child { color:#b3a892; } .lh-stats span:last-child { color:#fff; }
.lh-p-skills { left:16px; top:110px; width:470px; max-height:calc(100% - 370px); }
.lh-skrow { display:flex; gap:10px; align-items:flex-start; padding:7px 4px; border-bottom:1px solid rgba(90,66,38,.25); }
.lh-skrow img { width:48px; height:48px; border:1px solid #6a4f2a; border-radius:3px; flex:none; }
.lh-skrow.locked img { filter:grayscale(1) brightness(.4); } .lh-skrow.locked .sd { color:#6f6658; }
.lh-skrow .sm { flex:1; min-width:0; } .lh-skrow .sn { font-size:15.5px; color:#f3e6c8; } .lh-skrow .sn small { color:var(--dim); font-size:12px; margin-left:6px; letter-spacing:.05em; }
.lh-skrow .sd { font-size:12.5px; color:#b9ae9a; margin-top:1px; } .lh-skrow .sr { font-size:12px; color:#d9a85a; margin-top:2px; }
.lh-skrow .sk-r { flex:none; text-align:center; width:48px; } .lh-skrow .sk-r .rk { font-size:16px; color:#ffd9a0; } .lh-skrow .sk-r .rk small { color:var(--dim); font-size:11px; }
.lh-tal { display:flex; gap:8px; align-items:stretch; margin:6px 0; } .lh-tal .tlv { width:44px; flex:none; font-variant:small-caps; color:var(--dim); font-size:12px; letter-spacing:.08em; display:flex; align-items:center; justify-content:center; text-align:center; }
.lh-talopt { flex:1; padding:7px 9px; border:1px solid #3a2c1c; border-radius:2px; background:rgba(0,0,0,.35); pointer-events:auto; }
.lh-talopt .tn { color:#f3e6c8; font-size:14.5px; } .lh-talopt .td { font-size:12px; color:#a99e8a; margin-top:2px; }
.lh-talopt.can { cursor:pointer; border-color:#c9712c; box-shadow:0 0 10px rgba(255,120,40,.18); } .lh-talopt.can:hover { background:rgba(255,140,60,.12); }
.lh-talopt.on { border-color:#ffd27a; background:linear-gradient(180deg, rgba(255,170,60,.2), rgba(255,120,40,.06)); } .lh-talopt.on .tn { color:#ffd27a; }
.lh-talopt.off { opacity:.35; } .lh-talopt.lockd { opacity:.5; }
.lh-pts { text-align:center; margin:2px 0 6px; color:#ffb060; font-variant:small-caps; letter-spacing:.14em; }

/* ---------- npc / trade / waystone / inspect ---------- */
.lh-p-npc { left:16px; top:110px; width:450px; max-height:calc(100% - 370px); }
.lh-speech { font-style:italic; color:#d9cdb6; padding:8px 12px; margin-bottom:10px; background:rgba(0,0,0,.35); border-left:2px solid #c98a3a; font-size:14.5px; line-height:1.4; }
.lh-row { display:flex; align-items:center; gap:10px; margin:8px 0; } .lh-row .gr { flex:1; }
.lh-gamble { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
.lh-gb { display:flex; align-items:center; gap:8px; padding:5px 8px; border:1px solid #3a2c1c; background:rgba(0,0,0,.35); cursor:pointer; pointer-events:auto; border-radius:2px; }
.lh-gb:hover { border-color:#c98a48; background:rgba(255,140,60,.1); } .lh-gb img { width:38px; height:38px; filter:brightness(.2) drop-shadow(0 0 3px #b98a48); } .lh-gb.poor { opacity:.4; }
.lh-gb .gn { font-variant:small-caps; letter-spacing:.08em; } .lh-gb .gp { font-size:12.5px; color:var(--gold); }
.lh-forge { display:flex; gap:12px; align-items:center; padding:10px; border:1px dashed #4a3620; border-radius:2px; min-height:76px; }
.lh-p-way { left:50%; top:24%; transform:translateX(-50%); width:360px; } .lh-p-way.open { animation:none; }
.lh-way { display:flex; align-items:center; gap:10px; padding:8px 10px; margin:5px 0; border:1px solid #3a2c1c; border-radius:2px; background:rgba(0,0,0,.35); }
.lh-way.ok { cursor:pointer; border-color:#3f8fa8; } .lh-way.ok:hover { background:rgba(110,220,255,.1); } .lh-way.no { opacity:.4; } .lh-way.here { border-color:#e2b877; }
.lh-way .wi { width:14px; height:22px; background:linear-gradient(180deg,#bff3ff,#3f9fc0); clip-path:polygon(50% 0, 100% 35%, 80% 100%, 20% 100%, 0 35%); box-shadow:0 0 10px #7fe0ff; flex:none; }
.lh-way.no .wi { background:#555; } .lh-way .wn { flex:1; font-variant:small-caps; letter-spacing:.1em; font-size:15px; } .lh-way .wz { font-size:12px; color:var(--dim); }
.lh-p-trade { left:50%; top:160px; margin-left:-462px; width:500px; }
.lh-tside { border:1px solid #3a2c1c; border-radius:2px; padding:8px 10px 10px; margin-bottom:10px; background:rgba(0,0,0,.3); }
.lh-tside.locked { border-color:#c9a53a; box-shadow:inset 0 0 20px rgba(255,200,80,.1); } .lh-tside.ok { border-color:#6fd16a; box-shadow:inset 0 0 20px rgba(110,220,100,.14); }
.lh-tside .th { display:flex; justify-content:space-between; margin-bottom:7px; font-variant:small-caps; letter-spacing:.1em; color:var(--head); } .lh-tside .th span:last-child { font-size:12px; color:var(--dim); }
.lh-tside.locked .th span:last-child { color:#ffd75a; } .lh-tside.ok .th span:last-child { color:#8fe08a; }
.lh-titems { display:grid; grid-template-columns:repeat(8, 52px); gap:5px; min-height:52px; }
.lh-p-inspect { left:16px; top:110px; width:330px; }
.lh-p-map { left:50%; top:50%; transform:translate(-50%,-50%); padding:0; } .lh-p-map.open { animation:none; }
.lh-mapwrap { position:relative; margin:10px 150px 14px; } .lh-mapwrap canvas { display:block; border:1px solid #3a2c1c; box-shadow:0 0 30px #000; }
.lh-maplabel { position:absolute; white-space:nowrap; font-variant:small-caps; letter-spacing:.16em; font-size:16px; color:#e8dcc4; text-shadow:0 1px 3px #000; }
.lh-maplabel small { display:block; font-size:11.5px; color:var(--dim); letter-spacing:.08em; font-style:italic; font-variant:normal; } .lh-maplabel.l { right:100%; margin-right:14px; text-align:right; } .lh-maplabel.r { left:100%; margin-left:14px; }
.lh-maplabel.cur { color:#ffcf7a; }
.lh-p-help { left:50%; top:50%; transform:translate(-50%,-50%); width:560px; } .lh-p-help.open { animation:none; }
.lh-keys { display:grid; grid-template-columns:auto 1fr; gap:6px 14px; align-items:center; font-size:14px; }
.lh-key { display:inline-block; min-width:30px; text-align:center; padding:2px 8px; border:1px solid #7a5a30; border-radius:3px; background:linear-gradient(180deg,#32251a,#1a120c); color:#ffe2a8; font-size:12.5px; letter-spacing:.05em; margin:0 2px; box-shadow:0 2px 0 #000; white-space:nowrap; }
.lh-p-set { right:14px; bottom:60px; width:250px; } .lh-setrow { display:flex; align-items:center; gap:10px; margin:6px 0; } .lh-setrow span { width:60px; font-variant:small-caps; letter-spacing:.1em; } .lh-setrow input { flex:1; pointer-events:auto; accent-color:#e2913a; }

/* ---------- login ---------- */
.lh-login { position:absolute; inset:0; pointer-events:auto; display:flex; flex-direction:column; align-items:center; justify-content:center;
  background:radial-gradient(ellipse at 50% 42%, rgba(10,6,4,.42), rgba(4,3,3,.9) 78%); transition:opacity .7s; }
.lh-login.gone { opacity:0; pointer-events:none; }
.lh-title { font-size:92px; letter-spacing:.34em; margin-right:-.34em; color:#f6e3bd; font-weight:normal;
  text-shadow:0 0 50px rgba(255,120,30,.75), 0 0 14px rgba(255,170,80,.6), 0 4px 8px #000; animation:lh-titleglow 4s ease-in-out infinite; }
@keyframes lh-titleglow { 50% { text-shadow:0 0 70px rgba(255,120,30,.95), 0 0 20px rgba(255,190,100,.75), 0 4px 8px #000; } }
.lh-tag { font-style:italic; font-size:20px; letter-spacing:.2em; color:#c9b08a; margin:2px 0 6px; text-shadow:0 1px 4px #000; }
.lh-tline { width:520px; height:1px; background:linear-gradient(90deg, transparent, #e2b877, transparent); margin:8px 0 22px; }
.lh-cards { display:flex; gap:18px; margin:6px 0 20px; }
.lh-card { width:270px; padding:14px 16px 16px; text-align:center; cursor:pointer; border:1px solid #4a3620; border-radius:3px; background:linear-gradient(180deg, rgba(28,20,14,.9), rgba(10,8,6,.92)); transition:transform .15s, border-color .15s, box-shadow .15s; }
.lh-card:hover { border-color:#b98a48; transform:translateY(-3px); }
.lh-card.sel { border-color:var(--cc, #ffb060); box-shadow:0 0 0 1px #000, 0 0 34px color-mix(in srgb, var(--cc, #ffb060) 45%, transparent), inset 0 0 30px color-mix(in srgb, var(--cc, #ffb060) 12%, transparent); transform:translateY(-6px); }
.lh-card img { width:84px; height:84px; } .lh-card .cn { font-size:24px; font-variant:small-caps; letter-spacing:.2em; color:var(--cc, #fff); margin:4px 0 5px; }
.lh-card .cb { font-size:13.5px; font-style:italic; color:#c2b6a0; min-height:54px; } .lh-card ul { text-align:left; margin:9px 0 0; padding:0 0 0 4px; list-style:none; font-size:13px; color:#d6ccb8; }
.lh-card li { margin:3px 0; padding-left:14px; position:relative; } .lh-card li::before { content:''; position:absolute; left:0; top:6px; width:6px; height:6px; transform:rotate(45deg); background:var(--cc, #ffb060); }
.lh-namerow { display:flex; gap:12px; align-items:center; } .lh-name { width:290px; font-size:20px; text-align:center; letter-spacing:.08em; padding:9px 12px; }
.lh-err { height:22px; margin-top:10px; color:#ff8a7a; font-size:15px; text-shadow:0 1px 3px #000; }
.lh-cont { margin-top:6px; display:flex; flex-wrap:wrap; gap:8px; justify-content:center; max-width:860px; }
.lh-cont .lbl { width:100%; text-align:center; color:var(--dim); font-variant:small-caps; letter-spacing:.18em; font-size:13px; }
.lh-foot { position:absolute; bottom:16px; left:0; right:0; text-align:center; color:#6f6658; font-size:12.5px; letter-spacing:.12em; }
`;

export function injectCSS() {
  if (document.getElementById('lh-css')) return;
  const s = document.createElement('style');
  s.id = 'lh-css';
  s.textContent = CSS;
  document.head.appendChild(s);
}
