// Menu screens: title, main menu, setup (team/difficulty pick), controls, pause, break card, final, versus intro.
// Everything is driven through nav(action, slot) (the lead maps keys / pads) and by the mouse.
import { div, el, T, at, INK, PLAYER_COLORS } from './dom.js';
import { mix, luma, setText } from './font.js';
import { makeLogo } from './logo.js';

const BODY = `'Arial Narrow','Helvetica Neue',Arial,sans-serif`;

export const SCREENS_CSS = `
.rr-screens{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none}
.rr-screen{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
.rr-box{position:relative;width:1920px;height:1080px;flex:none}
.rr-dim{position:absolute;left:0;top:0;right:0;bottom:0;background:radial-gradient(ellipse at 50% 40%,rgba(22,16,60,.88),rgba(5,4,14,.96))}
.rr-dim-lite{position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(180deg,rgba(5,4,14,.80) 0,rgba(5,4,14,.25) 30%,rgba(5,4,14,.25) 62%,rgba(5,4,14,.88) 100%)}
.rr-btn{pointer-events:auto;cursor:pointer}
.rr-row{display:flex;align-items:center}
.rr-col{display:flex;flex-direction:column;align-items:center}
.rr-center{position:absolute;left:0;right:0;display:flex;justify-content:center;align-items:center}
.rr-body{font-family:${BODY};font-weight:700;font-stretch:condensed;color:#fff;letter-spacing:.5px}
.rr-blinker{animation:rr-blink2 1s steps(1,jump-none) infinite}
@keyframes rr-blink2{0%,62%{opacity:1}63%,100%{opacity:0}}
.rr-slam{animation:rr-slam .38s cubic-bezier(.25,.8,.3,1) both}
@keyframes rr-slam{0%{transform:scale(3.4);opacity:0}55%{transform:scale(.92);opacity:1}78%{transform:scale(1.06)}100%{transform:scale(1);opacity:1}}
.rr-rise{animation:rr-rise .32s cubic-bezier(.2,.9,.3,1) both}
@keyframes rr-rise{0%{transform:translate3d(0,60px,0);opacity:0}100%{transform:translate3d(0,0,0);opacity:1}}
.rr-fromL{animation:rr-fromL .36s cubic-bezier(.2,.9,.25,1.1) both}
@keyframes rr-fromL{0%{transform:translate3d(-900px,0,0);opacity:0}100%{transform:translate3d(0,0,0);opacity:1}}
.rr-fromR{animation:rr-fromR .36s cubic-bezier(.2,.9,.25,1.1) both}
@keyframes rr-fromR{0%{transform:translate3d(900px,0,0);opacity:0}100%{transform:translate3d(0,0,0);opacity:1}}

/* ---- title ---- */
.rr-burst{position:absolute;left:50%;top:330px;width:1900px;height:1900px;margin:-950px 0 0 -950px;animation:rr-spin 60s linear infinite;will-change:transform}
@keyframes rr-spin{0%{transform:rotate(0)}100%{transform:rotate(360deg)}}
.rr-logo{position:absolute;left:0;right:0;top:150px;display:flex;flex-direction:column;align-items:center;transform:rotate(-3deg)}
.rr-logo-idle{animation:rr-logo-idle 2.2s ease-in-out .5s infinite}
@keyframes rr-logo-idle{0%,100%{transform:rotate(-3deg) scale(1)}50%{transform:rotate(-3deg) scale(1.03)}}
.rr-ribbon{position:relative;margin-top:34px;height:74px;padding:0 54px;display:flex;align-items:center}
.rr-ribbon-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-16deg);border:5px solid ${INK};background:linear-gradient(180deg,#ff4a2a,#d4001c 55%,#8a0014);box-shadow:8px 9px 0 rgba(0,0,0,.6),inset 0 5px 0 rgba(255,255,255,.35)}
.rr-ribbon .rr-t{position:relative}
.rr-press{position:absolute;left:0;right:0;top:770px;display:flex;justify-content:center}
.rr-tstrip{position:absolute;left:0;right:0;top:936px;display:flex;justify-content:center;gap:16px}
.rr-tchip{position:relative;width:150px;height:50px;transform:skewX(-14deg);border:4px solid ${INK};border-radius:6px;display:flex;align-items:center;justify-content:center;box-shadow:4px 5px 0 rgba(0,0,0,.5);overflow:hidden}
.rr-tchip:before{content:'';position:absolute;left:0;right:0;top:0;height:46%;background:rgba(255,255,255,.3)}
.rr-tchip .rr-t{position:relative}
.rr-foot{position:absolute;left:0;right:0;bottom:30px;text-align:center;font-size:22px;letter-spacing:4px;color:rgba(255,255,255,.72);text-shadow:2px 2px 0 #000}

/* ---- list menus ---- */
.rr-ml{display:flex;flex-direction:column;align-items:center}
.rr-ml-row{flex-direction:row;gap:84px}
.rr-mi{position:relative;height:88px;margin:0 0 18px;transition:transform .13s cubic-bezier(.2,1.7,.4,1)}
.rr-ml-row .rr-mi{margin:0}
.rr-mi-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-12deg);border:5px solid ${INK};border-radius:8px;background:linear-gradient(180deg,rgba(52,47,110,.94),rgba(16,14,40,.94));box-shadow:7px 8px 0 rgba(0,0,0,.55),inset 0 4px 0 rgba(255,255,255,.16)}
.rr-mi-t{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center;opacity:.82}
.rr-mi.rr-sel{transform:scale(1.1)}
.rr-mi.rr-sel .rr-mi-t{opacity:1}
.rr-mi.rr-sel .rr-mi-bg{background:linear-gradient(180deg,#ffe23a 0,#ff9a00 48%,#ff3a00 100%);box-shadow:7px 8px 0 rgba(0,0,0,.55),0 0 0 4px #fff,inset 0 5px 0 rgba(255,255,255,.55),0 0 40px 4px rgba(255,120,0,.55)}
.rr-mi-arrow{position:absolute;top:24px;width:0;height:0;border-top:20px solid transparent;border-bottom:20px solid transparent;opacity:0;filter:drop-shadow(3px 3px 0 ${INK})}
.rr-mi-arrow.rr-l{left:-44px;border-left:28px solid #fff}
.rr-mi-arrow.rr-r{right:-44px;border-right:28px solid #fff}
.rr-mi.rr-sel .rr-mi-arrow{opacity:1;animation:rr-nudge2 .5s ease-in-out infinite}
.rr-mi.rr-sel .rr-mi-arrow.rr-r{animation-name:rr-nudge3}
@keyframes rr-nudge2{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(10px,0,0)}}
@keyframes rr-nudge3{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(-10px,0,0)}}
.rr-desc{position:relative;height:60px;padding:0 44px;display:flex;align-items:center;font-size:27px;letter-spacing:2px;color:#fff;white-space:nowrap}
.rr-desc-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-12deg);background:rgba(8,6,20,.82);border:4px solid ${INK};box-shadow:inset 0 -4px 0 #19e0ff}
.rr-desc span{position:relative}
.rr-hints{position:absolute;left:0;right:0;bottom:28px;display:flex;justify-content:center;gap:34px;font-size:22px;letter-spacing:2px;color:rgba(255,255,255,.85);text-shadow:2px 2px 0 #000}
.rr-key{display:inline-block;min-width:22px;text-align:center;padding:3px 9px 2px;margin:0 3px;border-radius:6px;background:linear-gradient(180deg,#fff,#c9cfe6);color:${INK};border:3px solid ${INK};box-shadow:0 4px 0 ${INK};font-size:20px;line-height:1.1;text-shadow:none;letter-spacing:0;position:relative;top:-2px}
.rr-key.rr-k2{background:linear-gradient(180deg,#eaffc0,#b8ff2a)}
.rr-key.rr-k1{background:linear-gradient(180deg,#d8fbff,#5ce8ff)}
.rr-key.rr-kp{background:linear-gradient(180deg,#ffe9a0,#ffb400)}

/* ---- setup ---- */
.rr-card{position:absolute;top:150px;width:650px;height:800px}
.rr-card0{left:56px}.rr-card1{right:56px}
.rr-card-bg{position:absolute;left:0;top:0;right:0;bottom:0;border:6px solid ${INK};border-radius:16px;background:radial-gradient(rgba(255,255,255,.06) 1.6px,transparent 2.3px) 0 0/11px 11px,linear-gradient(180deg,rgba(30,27,70,.93),rgba(10,9,26,.95));box-shadow:9px 10px 0 rgba(0,0,0,.55);overflow:hidden}
.rr-card.rr-act .rr-card-bg{box-shadow:9px 10px 0 rgba(0,0,0,.55),0 0 0 5px var(--pc,#fff),0 0 46px 2px var(--pc,#fff)}
.rr-card.rr-idle{opacity:.55}
.rr-card-in{position:absolute;left:6px;top:6px;right:6px;bottom:6px;border-radius:10px;overflow:hidden}
.rr-card-tab{position:absolute;left:22px;top:-40px;height:62px;padding:0 26px;display:flex;align-items:center;gap:14px;z-index:2}
.rr-card1 .rr-card-tab{left:auto;right:22px}
.rr-card-tab-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-12deg);border:5px solid ${INK};border-radius:8px;background:linear-gradient(180deg,var(--pc1,#fff),var(--pc,#19e0ff) 55%,var(--pc2,#088));box-shadow:5px 6px 0 rgba(0,0,0,.55)}
.rr-card-tab .rr-t,.rr-card-tab span{position:relative}
.rr-card-tab span{font-size:22px;letter-spacing:2px;color:${INK}}
.rr-th{position:relative;height:178px;overflow:hidden;border-bottom:6px solid ${INK}}
.rr-th:before{content:'';position:absolute;left:0;right:0;top:0;height:50%;background:linear-gradient(180deg,rgba(255,255,255,.4),rgba(255,255,255,0))}
.rr-th-stripe{position:absolute;right:-40px;top:-20px;bottom:-20px;width:150px;transform:skewX(-16deg);border-left:10px solid #fff}
.rr-th-city{position:absolute;left:30px;top:26px;font-size:27px;letter-spacing:5px;text-shadow:2px 2px 0 rgba(0,0,0,.6)}
.rr-th-name{position:absolute;left:28px;top:62px}
.rr-th-abbr{position:absolute;right:26px;top:26px}
.rr-th-motto{position:absolute;left:30px;bottom:9px;font-size:19px;font-style:italic;letter-spacing:1px;font-weight:400;opacity:.95;text-shadow:1px 2px 0 rgba(0,0,0,.6)}
.rr-sel-row{position:relative;height:62px;display:flex;align-items:center;justify-content:center;gap:10px;background:rgba(0,0,0,.35);border-bottom:4px solid ${INK}}
.rr-pip{width:50px;height:24px;transform:skewX(-14deg);border:4px solid ${INK};border-radius:4px;opacity:.6;transition:transform .12s cubic-bezier(.2,1.7,.4,1);font-size:17px;line-height:24px;text-align:center;color:#fff;pointer-events:auto;cursor:pointer}
.rr-pip.rr-sel{opacity:1;transform:skewX(-14deg) scale(1.3);box-shadow:0 0 0 3px #fff}
.rr-pip.rr-taken{opacity:.18}
.rr-arr{position:absolute;top:9px;width:54px;height:44px;pointer-events:auto;cursor:pointer;opacity:.35}
.rr-arr:before{content:'';position:absolute;top:2px;width:0;height:0;border-top:20px solid transparent;border-bottom:20px solid transparent}
.rr-arr.rr-l{left:14px}.rr-arr.rr-l:before{left:8px;border-right:30px solid var(--pc,#fff)}
.rr-arr.rr-r{right:14px}.rr-arr.rr-r:before{right:8px;border-left:30px solid var(--pc,#fff)}
.rr-card.rr-act .rr-arr{opacity:1}
.rr-card.rr-act .rr-arr.rr-l{animation:rr-nudge3 .5s ease-in-out infinite}
.rr-card.rr-act .rr-arr.rr-r{animation:rr-nudge2 .5s ease-in-out infinite}
.rr-pl{position:relative;height:232px;padding:20px 26px 0;box-sizing:border-box;border-bottom:4px solid rgba(0,0,0,.5)}
.rr-pl-num{position:absolute;left:24px;top:18px;width:104px;height:88px;transform:skewX(-10deg);border:5px solid ${INK};border-radius:8px;box-shadow:4px 5px 0 rgba(0,0,0,.5);overflow:hidden}
.rr-pl-num:before{content:'';position:absolute;left:0;right:0;top:0;height:46%;background:rgba(255,255,255,.3)}
.rr-pl-numt{position:absolute;left:24px;top:18px;width:114px;height:98px;display:flex;align-items:center;justify-content:center}
.rr-pl-name{position:absolute;left:150px;top:20px}
.rr-pl-meta{position:absolute;left:152px;top:74px;font-size:23px;letter-spacing:1.5px;color:#d7dcf2;white-space:nowrap}
.rr-pl-meta b{color:#ffe23a;font-weight:700}
.rr-stats{position:absolute;left:26px;right:20px;top:126px;display:grid;grid-template-columns:1fr 1fr;column-gap:26px;row-gap:9px}
.rr-st{display:flex;align-items:center;gap:10px;font-size:20px;letter-spacing:1px;color:#aab2d8;line-height:1}
.rr-st-l{width:44px}
.rr-st-v{width:24px;text-align:right;color:#fff}
.rr-sb{position:relative;width:200px;height:17px;background:#06050f;border:3px solid ${INK};box-shadow:0 0 0 2px rgba(255,255,255,.13);transform:skewX(-14deg);overflow:hidden}
.rr-sb-f{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#fff27a 0,#ffc21a 30%,#ff7a00 65%,#ff1e1e 100%);background-size:200px 100%}
.rr-sb:after{content:'';position:absolute;left:0;top:0;right:0;bottom:0;background:repeating-linear-gradient(90deg,transparent 0 17px,#06050f 17px 20px)}
.rr-st.rr-max .rr-st-v{color:#ffe23a}
.rr-st.rr-max .rr-st-l{color:#fff}
.rr-card-foot{position:absolute;left:0;right:0;bottom:16px;height:64px;display:flex;justify-content:center;align-items:center}
.rr-ok{position:relative;height:58px;padding:0 40px;display:flex;align-items:center;pointer-events:auto;cursor:pointer}
.rr-ok-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-12deg);border:5px solid ${INK};border-radius:8px;background:linear-gradient(180deg,#ffe23a,#ff9a00 50%,#ff3a00);box-shadow:5px 6px 0 rgba(0,0,0,.55)}
.rr-ok .rr-t{position:relative}
.rr-card:not(.rr-act) .rr-ok{display:none}
.rr-wait{font-size:24px;letter-spacing:3px;color:rgba(255,255,255,.6)}
.rr-card.rr-act .rr-wait,.rr-card.rr-rdy .rr-wait{display:none}
.rr-stamp{position:absolute;left:0;right:0;top:706px;display:none;justify-content:center;pointer-events:none}
.rr-card.rr-rdy .rr-stamp{display:flex}
.rr-stamp-in{padding:9px 28px;transform:rotate(-5deg);border:7px solid #fff;border-radius:12px;background:rgba(10,8,26,.9);box-shadow:0 0 0 6px ${INK},10px 12px 0 rgba(0,0,0,.5);animation:rr-stamp .28s cubic-bezier(.3,.8,.3,1) both}
@keyframes rr-stamp{0%{transform:rotate(-5deg) scale(3);opacity:0}70%{transform:rotate(-5deg) scale(.92);opacity:1}100%{transform:rotate(-5deg) scale(1);opacity:1}}
.rr-card.rr-rdy .rr-card-in{filter:saturate(.9) brightness(.86)}
.rr-rand{position:relative;height:464px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;background:repeating-linear-gradient(-45deg,rgba(255,255,255,.05) 0 26px,rgba(255,255,255,0) 26px 52px),linear-gradient(180deg,#3a1670,#17103a)}
.rr-rand-q{animation:rr-wob 1s ease-in-out infinite}
.rr-rand-s{font-size:26px;letter-spacing:5px;color:#e6dcff}
.rr-su-title{position:absolute;left:0;right:0;top:26px;display:flex;flex-direction:column;align-items:center;gap:14px}
.rr-su-mid{position:absolute;left:716px;width:488px;top:150px;bottom:130px}
.rr-su-vs{position:absolute;left:0;right:0;top:120px;display:flex;justify-content:center;transform:rotate(-7deg)}
.rr-su-prompt{position:absolute;left:0;right:0;top:20px;display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;font-size:25px;letter-spacing:2px;line-height:1.25;text-shadow:2px 2px 0 #000}
.rr-diff{position:absolute;left:44px;right:44px;top:400px;padding:22px 0 20px;display:flex;flex-direction:column;align-items:center;gap:0}
.rr-diff-bg{position:absolute;left:0;top:0;right:0;bottom:0;border:5px solid ${INK};border-radius:14px;background:rgba(12,10,30,.86);box-shadow:7px 8px 0 rgba(0,0,0,.5)}
.rr-diff.rr-act .rr-diff-bg{box-shadow:7px 8px 0 rgba(0,0,0,.5),0 0 0 5px #ffe23a,0 0 40px 2px #ffb400}
.rr-diff.rr-idle{opacity:.6}
.rr-diff>.rr-t,.rr-diff>.rr-ml,.rr-diff>.rr-diff-d{position:relative}
.rr-diff .rr-mi{height:70px;margin:16px 0 0}
.rr-diff-d{margin-top:16px;font-size:21px;letter-spacing:2px;color:#ffe9a0;text-align:center}
.rr-back{position:absolute;left:60px;bottom:36px;height:56px;padding:0 34px;display:flex;align-items:center;pointer-events:auto;cursor:pointer}
.rr-back-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-12deg);border:5px solid ${INK};border-radius:8px;background:linear-gradient(180deg,#3a3672,#14122e);box-shadow:5px 6px 0 rgba(0,0,0,.55)}
.rr-back .rr-t{position:relative}
.rr-go{position:absolute;left:0;right:0;top:420px;display:flex;justify-content:center;pointer-events:none}

/* ---- controls ---- */
.rr-ct-cols{position:absolute;left:60px;right:60px;top:160px;display:grid;grid-template-columns:520px 1fr 470px;gap:30px}
.rr-pn{position:relative;padding:62px 26px 20px;box-sizing:border-box}
.rr-pn-bg{position:absolute;left:0;top:0;right:0;bottom:0;border:5px solid ${INK};border-radius:14px;background:radial-gradient(rgba(255,255,255,.06) 1.6px,transparent 2.3px) 0 0/11px 11px,linear-gradient(180deg,rgba(34,30,78,.94),rgba(10,9,26,.95));box-shadow:8px 9px 0 rgba(0,0,0,.5)}
.rr-pn-h{position:absolute;left:22px;top:-22px;height:60px;padding:0 26px;display:flex;align-items:center}
.rr-pn-h-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-12deg);border:5px solid ${INK};border-radius:8px;background:linear-gradient(180deg,#ff4a2a,#d4001c 55%,#8a0014);box-shadow:5px 6px 0 rgba(0,0,0,.55)}
.rr-pn-h .rr-t{position:relative}
.rr-kt{position:relative;width:100%;border-collapse:collapse;font-size:21px;letter-spacing:.6px}
.rr-kt .rr-key{font-size:18px;padding:3px 7px 2px;margin:0 2px}
.rr-kt td{padding:7px 6px;border-bottom:2px solid rgba(255,255,255,.09);vertical-align:middle;white-space:nowrap}
.rr-kt td:first-child{color:#ffe23a;width:1%;padding-right:14px}
.rr-kt th{font-size:21px;letter-spacing:2px;text-align:left;padding:0 6px 6px;color:#fff}
.rr-kt small{font-size:18px;color:#aab2d8;letter-spacing:1px}
.rr-note{position:relative;margin-top:10px;font-size:19px;color:#aab2d8;letter-spacing:1px}
.rr-mv{position:absolute;left:60px;right:60px;top:626px;height:340px}
.rr-mv-grid{position:relative;display:grid;grid-template-columns:1fr 1fr;column-gap:44px;row-gap:16px;font-size:25px;line-height:1.24;letter-spacing:.6px;font-weight:400}
.rr-mv-grid b{color:#ffe23a;font-weight:700;letter-spacing:1.5px}
.rr-mv-grid i{font-style:normal;font-weight:700;color:#5ce8ff}
.rr-mv-grid div{padding-left:22px;position:relative}
.rr-mv-grid div:before{content:'';position:absolute;left:0;top:8px;border-left:13px solid #ff5a00;border-top:8px solid transparent;border-bottom:8px solid transparent}

/* ---- cards (break / final) ---- */
.rr-sc{display:flex;align-items:center;justify-content:center;gap:40px}
.rr-sc-team{position:relative;width:470px;height:112px}
.rr-sc-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-12deg);border:6px solid ${INK};border-radius:8px;box-shadow:7px 8px 0 rgba(0,0,0,.55);overflow:hidden}
.rr-sc-bg:before{content:'';position:absolute;left:0;right:0;top:0;height:46%;background:linear-gradient(180deg,rgba(255,255,255,.42),rgba(255,255,255,.06))}
.rr-sc-box{position:absolute;top:0;bottom:0;width:190px;background:linear-gradient(180deg,#191735,#07060f)}
.rr-sc-t0 .rr-sc-box{right:0;border-left:6px solid ${INK}}.rr-sc-t1 .rr-sc-box{left:0;border-right:6px solid ${INK}}
.rr-sc-win .rr-sc-bg{box-shadow:7px 8px 0 rgba(0,0,0,.55),0 0 0 5px #fff,0 0 40px 6px rgba(255,255,255,.55)}
.rr-tbl{position:relative;display:grid;align-items:center;justify-content:center;row-gap:7px}
.rr-tbl-h{font-size:21px;letter-spacing:2px;color:#ffe23a;text-align:center;text-shadow:2px 2px 0 #000}
.rr-tbl-c{height:100%;display:flex;align-items:center;justify-content:center;font-size:31px;letter-spacing:1px;text-shadow:2px 2px 0 rgba(0,0,0,.7);position:relative}
.rr-tbl-c small{font-size:22px;color:#c8cee8;margin-left:1px}
.rr-tbl-row{position:relative;height:54px;transform:skewX(-10deg);border:4px solid ${INK};border-radius:6px;background:rgba(14,12,34,.9);box-shadow:5px 5px 0 rgba(0,0,0,.45);overflow:hidden}
.rr-tbl-row:before{content:'';position:absolute;left:0;top:0;bottom:0;width:100%;background:linear-gradient(90deg,var(--tc,#888) 0,var(--tc,#888) 22px,var(--tcA,rgba(255,255,255,.1)) 22px,rgba(14,12,34,0) 62%)}
.rr-tbl-row.rr-mvp{box-shadow:5px 5px 0 rgba(0,0,0,.45),0 0 0 3px #ffe23a}
.rr-tbl-name{justify-content:flex-start;padding-left:44px;gap:14px}
.rr-mvp-chip{font-size:17px;letter-spacing:1px;color:${INK};background:linear-gradient(180deg,#fff27a,#ffb400);border:3px solid ${INK};border-radius:5px;padding:2px 7px 1px;text-shadow:none}
.rr-card-title{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center}
.rr-bar{position:relative;width:560px;height:18px;border:4px solid ${INK};background:#06050f;transform:skewX(-14deg);overflow:hidden;box-shadow:0 0 0 2px rgba(255,255,255,.14)}
.rr-bar-f{position:absolute;left:0;top:0;right:0;bottom:0;background:linear-gradient(90deg,#ffe23a,#ff5a00);transform-origin:0 50%}
.rr-mvp-strip{position:relative;height:84px;padding:0 50px 0 34px;display:flex;align-items:center;gap:22px}
.rr-mvp-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-12deg);border:5px solid ${INK};border-radius:8px;background:linear-gradient(180deg,#34306c,#100e28);box-shadow:7px 8px 0 rgba(0,0,0,.55),inset 0 5px 0 #ffe23a,inset 0 -5px 0 #ff5a00}
.rr-mvp-strip>*{position:relative}
.rr-mvp-strip>.rr-mvp-bg{position:absolute}
.rr-mvp-line{font-size:27px;letter-spacing:2px;color:#fff;white-space:nowrap}
.rr-mvp-line b{color:#ffe23a}

/* ---- confetti ---- */
.rr-conf{position:absolute;left:0;top:0;right:0;bottom:0;overflow:hidden;pointer-events:none}
.rr-conf i{position:absolute;top:-40px;width:16px;height:26px;display:block;will-change:transform}
/* ---- intro ---- */
.rr-in-p{position:absolute;top:-80px;bottom:-80px;width:calc(50% + 40px);overflow:hidden;border:0 solid ${INK}}
.rr-in-p0{left:-160px;transform:skewX(-10deg);border-right-width:12px;box-shadow:16px 0 0 rgba(0,0,0,.45)}
.rr-in-p1{right:-160px;transform:skewX(-10deg);border-left-width:12px;box-shadow:-16px 0 0 rgba(0,0,0,.45)}
.rr-in-sh{position:absolute;left:0;top:0;right:0;bottom:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.07) 0 60px,rgba(255,255,255,0) 60px 120px),linear-gradient(180deg,rgba(255,255,255,.28),rgba(255,255,255,0) 40%,rgba(0,0,0,.45))}
.rr-in-stripe{position:absolute;top:0;bottom:0;width:60px}
.rr-in-p0 .rr-in-stripe{right:0;border-left:12px solid #fff}
.rr-in-p1 .rr-in-stripe{left:0;border-right:12px solid #fff}
.rr-in-c{position:absolute;top:0;height:1080px;width:800px;display:flex;flex-direction:column;justify-content:center;gap:22px}
.rr-in-c0{left:56px;align-items:flex-start}
.rr-in-c1{right:56px;align-items:flex-end}
.rr-in-city{font-size:40px;letter-spacing:9px;text-shadow:3px 3px 0 rgba(0,0,0,.6)}
.rr-in-pl{display:flex;align-items:center;gap:22px;margin-top:16px}
.rr-in-c1 .rr-in-pl{flex-direction:row-reverse}
.rr-in-meta{font-size:27px;letter-spacing:3px;color:#fff;text-shadow:2px 2px 0 rgba(0,0,0,.7)}
.rr-in-c1 .rr-in-meta{text-align:right}
.rr-in-numbox{position:relative;width:120px;height:96px;flex:none;display:flex;align-items:center;justify-content:center}
.rr-in-numbg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-10deg);border:6px solid ${INK};border-radius:8px;background:linear-gradient(180deg,#22203f,#07060f);box-shadow:5px 6px 0 rgba(0,0,0,.5)}
.rr-in-numbox .rr-t{position:relative}
.rr-in-vs{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;align-items:center;justify-content:center}
.rr-in-vs-in{transform:rotate(-7deg)}
.rr-in-top{position:absolute;left:0;right:0;top:40px;display:flex;justify-content:center}
.rr-in-motto{font-size:25px;font-style:italic;font-weight:400;letter-spacing:1px;text-shadow:2px 2px 0 rgba(0,0,0,.6);margin-top:6px}
`;

const STAT_KEYS = [['spd', 'SPD'], ['three', '3PT'], ['dunk', 'DNK'], ['stl', 'STL'], ['blk', 'BLK'], ['pwr', 'PWR']];

function feet(m) {
  const inches = Math.round(m / 0.0254);
  return Math.floor(inches / 12) + "'" + (inches % 12) + '"';
}
function teamGrad(c) {
  return `linear-gradient(180deg,${mix(c.primary, '#ffffff', 0.12)} 0%,${c.primary} 50%,${mix(c.primary, '#000000', 0.42)} 100%)`;
}
function key(label, cls) { return el('span', 'rr-key' + (cls ? ' ' + cls : ''), label); }
function html(tag, cls, markup) { const e = el(tag, cls); e.innerHTML = markup; return e; }

export function createScreens(ctx) {
  const { teams, league } = ctx;
  const layer = div('rr-screens');
  ctx.screenLayer.appendChild(layer);
  let cur = null;
  const memory = { sel: [0, Math.min(1, Math.max(0, teams.length - 1))], diff: 1 };
  const sound = (n) => { try { ctx.sound(n); } catch (e) { /* ignore */ } };

  function hide() {
    if (!cur) return;
    const c = cur; cur = null;
    for (const id of c.timers) clearTimeout(id);
    c.el.remove();
  }
  function open(name, cls) {
    hide();
    const scr = div('rr-screen rr-body ' + (cls || ''));
    const box = div('rr-box');
    const c = { name, el: scr, box, nav: null, timers: new Set() };
    c.later = (ms, f) => { const id = setTimeout(() => { c.timers.delete(id); if (cur === c) f(); }, ms); c.timers.add(id); return id; };
    cur = c;
    return c;
  }
  function mount(c) { layer.appendChild(c.el); return c; }

  // ---- reusable list menu ---------------------------------------------------------------------
  function menuList(items, onPick, o = {}) {
    const wrap = div('rr-ml' + (o.row ? ' rr-ml-row' : ''));
    const n = items.length;
    let idx = o.index || 0;
    const els = items.map((it, i) => {
      const e = div('rr-mi rr-btn' + (i === idx ? ' rr-sel' : ''));
      e.style.width = (o.width || 700) + 'px';
      e.append(div('rr-mi-bg'), div('rr-mi-t', T(it.label, o.size || 46, 'white', { maxWidth: (o.width || 700) - 80 })));
      if (!o.noArrows) e.append(div('rr-mi-arrow rr-l'), div('rr-mi-arrow rr-r'));
      if (!o.noHover) e.addEventListener('mouseenter', () => select(i, true));
      e.addEventListener('click', (ev) => { ev.stopPropagation(); select(i, true); pick(); });
      wrap.appendChild(e);
      return e;
    });
    function select(i, quiet) {
      i = ((i % n) + n) % n;
      if (i === idx) return;
      els[idx].classList.remove('rr-sel');
      idx = i;
      els[idx].classList.add('rr-sel');
      if (!quiet) sound('uiMove');
      if (o.onSelect) o.onSelect(idx, items[idx]);
    }
    function pick() { sound('uiOk'); onPick(items[idx], idx); }
    return { el: wrap, select, move: (d) => select(idx + d), pick, get index() { return idx; } };
  }

  function hints(list) {
    const h = div('rr-hints');
    for (const [keys, text] of list) {
      const s = el('span');
      for (const k of keys) s.appendChild(key(k));
      s.appendChild(document.createTextNode(' ' + text));
      h.appendChild(s);
    }
    return h;
  }
  function backButton(label, fn) {
    const b = div('rr-back rr-btn', [div('rr-back-bg'), T(label || 'BACK', 30, 'white')]);
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    return b;
  }

  // ---- logo -----------------------------------------------------------------------------------------
  function logo(size) {
    const game = (league && league.game) || 'RIM RIOT';
    return div('rr-logo-word', makeLogo(game, size));
  }
  // sunburst rays baked into a bitmap once (a rotating masked conic-gradient is far more expensive to composite)
  function burst() {
    const cv = document.createElement('canvas');
    const S = 960, h = S / 2;
    cv.width = cv.height = S;
    cv.className = 'rr-burst';
    const g = cv.getContext('2d');
    g.translate(h, h);
    g.fillStyle = 'rgba(255,190,40,.32)';
    for (let i = 0; i < 30; i++) {
      const a0 = (i * 12 * Math.PI) / 180, a1 = a0 + (5 * Math.PI) / 180;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a0) * S, Math.sin(a0) * S); g.lineTo(Math.cos(a1) * S, Math.sin(a1) * S); g.fill();
    }
    const m = g.createRadialGradient(0, 0, 0, 0, 0, h * 0.8);
    m.addColorStop(0, 'rgba(0,0,0,.95)'); m.addColorStop(0.5, 'rgba(0,0,0,.5)'); m.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-in';
    g.fillStyle = m;
    g.fillRect(-h, -h, S, S);
    return cv;
  }
  function ribbon(text, size) {
    return div('rr-ribbon', [div('rr-ribbon-bg'), T(text, size, 'white')]);
  }

  // =====================================================================================================
  function showTitle(o = {}) {
    const c = open('title');
    const sub = ((league && league.name) || 'THE RIOT CIRCUIT') + ' \u00b7 2-ON-2';
    const lg = div('rr-logo', [logo(280), ribbon(sub, 44)]);
    lg.classList.add('rr-logo-idle');
    lg.firstChild.classList.add('rr-slam');
    lg.lastChild.classList.add('rr-fromL');
    lg.lastChild.style.animationDelay = '.25s';
    const press = div('rr-press rr-blinker', T('PRESS ANY BUTTON', 66, 'white'));
    const strip = div('rr-tstrip rr-rise', teams.map((t) => {
      const chip = div('rr-tchip', T(t.abbr, 28, 'white'));
      chip.style.background = teamGrad(t.colors);
      return chip;
    }));
    strip.style.animationDelay = '.4s';
    c.box.append(burst(), lg, press, strip, div('rr-foot', 'NO FOULS \u00b7 NO REFS \u00b7 NO MERCY'));
    c.el.append(div('rr-dim-lite'), c.box);
    c.el.classList.add('rr-btn');
    let fired = false;
    const go = () => { if (fired) return; fired = true; sound('uiStart'); if (o.onStart) o.onStart(); };
    c.el.addEventListener('click', go);
    c.nav = () => go();
    mount(c);
  }

  // =====================================================================================================
  const MAIN = [
    { id: '1p', label: '1 PLAYER', desc: 'YOU + A CPU TEAM-MATE TAKE ON THE CIRCUIT' },
    { id: '2p', label: '2 PLAYERS VERSUS', desc: 'HEAD TO HEAD \u00b7 ONE KEYBOARD OR TWO PADS' },
    { id: 'coop', label: '2 PLAYERS CO-OP', desc: 'SAME TEAM, SAME BASKET, AGAINST THE CPU' },
    { id: 'demo', label: 'WATCH', desc: 'CPU VS CPU \u00b7 SIT BACK AND ENJOY THE RIOT' },
    { id: 'controls', label: 'CONTROLS', desc: 'BUTTONS, MOVES AND HOW TO CATCH FIRE' },
  ];
  function showMainMenu(o = {}) {
    const c = open('menu');
    const lg = div('rr-logo', [logo(170)]);
    lg.style.top = '56px';
    const descT = el('span', null, MAIN[0].desc);
    const desc = div('rr-desc', [div('rr-desc-bg'), descT]);
    const list = menuList(MAIN, (it) => { if (o.onChoose) o.onChoose(it.id); }, { width: 760, size: 48, onSelect: (i, it) => { descT.textContent = it.desc; } });
    const mid = div('rr-center', list.el);
    mid.style.top = '318px';
    const dw = div('rr-center', desc);
    dw.style.top = '880px';
    c.box.append(lg, mid, dw, hints([[['\u25b2', '\u25bc'], 'SELECT'], [['OK'], 'CONFIRM']]));
    c.el.append(div('rr-dim-lite'), c.box);
    list.el.classList.add('rr-rise');
    c.nav = (a) => {
      if (a === 'up') list.move(-1); else if (a === 'down') list.move(1); else if (a === 'ok') list.pick();
    };
    mount(c);
  }

  // =====================================================================================================
  function statBar(label, v) {
    const f = div('rr-sb-f');
    f.style.width = Math.max(0, Math.min(10, v)) * 10 + '%';
    return div('rr-st' + (v >= 9 ? ' rr-max' : ''), [div('rr-st-l', label), div('rr-sb', f), div('rr-st-v', v)]);
  }
  function playerRow(p, team) {
    const c = team.colors;
    const row = div('rr-pl');
    const tile = div('rr-pl-num');
    tile.style.background = teamGrad(c);
    const numStyle = luma(c.primary) > 0.6 ? c.secondary : 'white';
    const meta = html('div', 'rr-pl-meta', `<b>\u201c${String(p.nick || '').toUpperCase()}\u201d</b> \u00b7 ${p.pos || ''} \u00b7 ${p.height.toFixed(2)} M \u00b7 ${feet(p.height)}`);
    const stats = div('rr-stats', STAT_KEYS.map(([k, l]) => statBar(l, (p.stats && p.stats[k]) || 0)));
    row.append(tile, div('rr-pl-numt', T(String(p.number), 58, numStyle, { maxWidth: 92, outlineColor: luma(c.primary) > 0.6 ? '#ffffff' : undefined })), div('rr-pl-name', T(p.name, 44, 'white', { maxWidth: 440 })), meta, stats);
    return row;
  }
  function teamBody(team) {
    const c = team.colors;
    const th = div('rr-th');
    th.style.background = teamGrad(c);
    const stripe = div('rr-th-stripe');
    stripe.style.background = c.secondary;
    stripe.style.borderLeftColor = c.trim || '#fff';
    const light = luma(c.primary) > 0.6;
    const city = div('rr-th-city', team.city.toUpperCase());
    const motto = div('rr-th-motto', team.motto || '');
    if (light) { city.style.color = c.secondary; city.style.textShadow = 'none'; motto.style.color = c.secondary; motto.style.textShadow = 'none'; }
    th.append(stripe, city, div('rr-th-name', T(team.name, 70, 'white', { maxWidth: 430 })), div('rr-th-abbr', T(team.abbr, 40, light ? 'white' : c.primary)), motto);
    return { head: th, rows: team.players.map((p) => playerRow(p, team)) };
  }

  function showSetup(o = {}) {
    const mode = ['1p', '2p', 'coop', 'demo'].includes(o.mode) ? o.mode : '1p';
    const c = open('setup');
    const N = teams.length, RND = N;
    const two = mode === '2p';
    const hasDiff = mode === '1p' || mode === 'coop';
    const steps = two ? [] : hasDiff ? ['home', 'away', 'diff'] : ['home', 'away'];
    const DIFFS = [
      { id: 'rookie', label: 'ROOKIE', desc: 'FORGIVING \u00b7 LEARN THE ROPES' },
      { id: 'pro', label: 'PRO', desc: 'A FAIR FIGHT' },
      { id: 'legend', label: 'LEGEND', desc: 'THEY DO NOT MISS. GOOD LUCK' },
    ];
    const st = { sel: memory.sel.slice(), ready: [false, false], step: 0, diff: memory.diff, done: false };
    if (st.sel[0] === st.sel[1] && st.sel[0] !== RND) st.sel[1] = (st.sel[0] + 1) % N;
    const labels = mode === '1p' ? ['P1', 'CPU'] : mode === 'coop' ? ['P1+P2', 'CPU'] : mode === 'demo' ? ['CPU', 'CPU'] : ['P1', 'P2'];
    const roles = mode === '1p' || mode === 'coop' ? ['YOUR TEAM', 'OPPONENT'] : ['HOME', 'AWAY'];
    const cols = mode === '2p' ? [PLAYER_COLORS.P1, PLAYER_COLORS.P2] : mode === 'demo' ? ['#c9cfe6', '#c9cfe6'] : [PLAYER_COLORS.P1, '#ff7a3a'];
    const titles = { '1p': '1 PLAYER', '2p': '2 PLAYERS VERSUS', coop: '2 PLAYERS CO-OP', demo: 'WATCH \u00b7 CPU VS CPU' };
    const hover = (side) => { if (o.onHover) { try { o.onHover(side, st.sel[side] === RND ? -1 : st.sel[side]); } catch (e) { console.error(e); } } };

    // --- cards ---
    // each card keeps its own cache of built team bodies (a DOM node can only live in one card)
    function getBody(bodyCache, i) {
      let b = bodyCache.get(i);
      if (!b) {
        if (i === RND) {
          const th = div('rr-th');
          th.style.background = 'linear-gradient(180deg,#9a5cff 0%,#6a2ce0 50%,#2c0f6e 100%)';
          const stripe = div('rr-th-stripe');
          stripe.style.background = '#ff2e88'; stripe.style.borderLeftColor = '#ffe23a';
          th.append(stripe, div('rr-th-city', 'MYSTERY SQUAD'), div('rr-th-name', T('RANDOM', 70, 'white', { maxWidth: 430 })), div('rr-th-abbr', T('???', 40, 'gold')), div('rr-th-motto', 'Anyone. Anywhere. No complaints.'));
          const r = div('rr-rand', [div('rr-rand-q', T('?', 250, 'gold', { extrude: '#3a0a4a' })), div('rr-rand-s', 'LET THE CIRCUIT DECIDE')]);
          b = { head: th, rows: [r] };
        } else b = teamBody(teams[i]);
        bodyCache.set(i, b);
      }
      return b;
    }
    const cards = [0, 1].map((side) => {
      const e = div('rr-card rr-card' + side);
      const pc = cols[side];
      e.style.setProperty('--pc', pc);
      e.style.setProperty('--pc1', mix(pc, '#ffffff', 0.7));
      e.style.setProperty('--pc2', mix(pc, '#000000', 0.4));
      const inn = div('rr-card-in');
      const tab = div('rr-card-tab', [div('rr-card-tab-bg'), T(labels[side], 40, 'white'), el('span', null, roles[side])]);
      const headSlot = div('rr-slot'), rowsSlot = div('rr-slot');
      const selRow = div('rr-sel-row');
      const pips = [];
      for (let i = 0; i <= N; i++) {
        const p = div('rr-pip', i === RND ? '?' : '');
        p.style.background = i === RND ? 'linear-gradient(90deg,#7a3cff,#ff2e88)' : teams[i].colors.primary;
        p.addEventListener('click', (ev) => { ev.stopPropagation(); if (isActive(side) && !taken(side, i)) setSel(side, i); });
        pips.push(p); selRow.appendChild(p);
      }
      const aL = div('rr-arr rr-l'), aR = div('rr-arr rr-r');
      aL.addEventListener('click', (ev) => { ev.stopPropagation(); if (isActive(side)) cycle(side, -1); });
      aR.addEventListener('click', (ev) => { ev.stopPropagation(); if (isActive(side)) cycle(side, 1); });
      selRow.append(aL, aR);
      inn.append(headSlot, selRow, rowsSlot);
      const okB = div('rr-ok', [div('rr-ok-bg'), T(two ? 'READY UP' : 'LOCK IN', 32, 'white')]);
      okB.addEventListener('click', (ev) => { ev.stopPropagation(); if (isActive(side)) confirmSide(side); });
      const foot = div('rr-card-foot', [okB, div('rr-wait', side === 1 && !two ? 'UP NEXT' : '')]);
      const stamp = div('rr-stamp');
      e.append(div('rr-card-bg'), inn, foot, stamp, tab);
      e.classList.add(side ? 'rr-fromR' : 'rr-fromL');
      let shown = -2;
      const bodyCache = new Map();
      function setTeam(i) {
        if (i === shown) return;
        shown = i;
        const b = getBody(bodyCache, i);
        headSlot.textContent = ''; rowsSlot.textContent = '';
        headSlot.appendChild(b.head); for (const r of b.rows) rowsSlot.appendChild(r);
        for (let k = 0; k <= N; k++) pips[k].classList.toggle('rr-sel', k === i);
        if (inn.animate) rowsSlot.animate([{ opacity: 0.2, transform: 'translate3d(0,14px,0)' }, { opacity: 1, transform: 'translate3d(0,0,0)' }], { duration: 140, easing: 'ease-out' });
      }
      function refresh() {
        const act = isActive(side), rdy = st.ready[side];
        e.classList.toggle('rr-act', act && !st.done);
        e.classList.toggle('rr-rdy', rdy);
        e.classList.toggle('rr-idle', !act && !rdy);
        if (rdy && !stamp.firstChild) stamp.appendChild(div('rr-stamp-in', T(two ? 'READY!' : 'LOCKED IN', 50, 'gold')));
        if (!rdy && stamp.firstChild) stamp.textContent = '';
        for (let k = 0; k < N; k++) pips[k].classList.toggle('rr-taken', taken(side, k));
      }
      return { e, setTeam, refresh };
    });

    // --- middle column ---
    const title = div('rr-su-title', [T(titles[mode] || 'PICK TEAMS', 70, 'gold')]);
    const promptT = el('div');
    const prompt = div('rr-su-prompt', promptT);
    const vs = div('rr-su-vs', T('VS', 200, 'fire', { extrude: '#3a0a4a' }));
    const mid = div('rr-su-mid', [prompt, vs]);
    let diffEl = null, diffList = null, diffDesc = null;
    if (hasDiff) {
      diffDesc = div('rr-diff-d', DIFFS[st.diff].desc);
      diffList = menuList(DIFFS, () => { if (steps[st.step] === 'diff') finish(); }, {
        width: 330, size: 36, index: st.diff, noArrows: true, noHover: true,
        onSelect: (i) => { st.diff = i; diffDesc.textContent = DIFFS[i].desc; },
      });
      diffEl = div('rr-diff', [div('rr-diff-bg'), T('CPU DIFFICULTY', 30, 'cyan'), diffList.el, diffDesc]);
      mid.appendChild(diffEl);
    } else vs.style.top = '250px';
    const goEl = div('rr-go');
    const hintBox = div('rr-hints');
    let hintKey = '';

    function taken(side, i) { return i !== RND && st.ready[1 - side] && st.sel[1 - side] === i; }
    function isActive(side) {
      if (st.done) return false;
      return two ? !st.ready[side] : steps[st.step] === (side ? 'away' : 'home');
    }
    function setSel(side, i, quiet) {
      if (st.sel[side] === i) return;
      st.sel[side] = i;
      cards[side].setTeam(i);
      if (!quiet) sound('uiMove');
      hover(side);
    }
    function cycle(side, d) {
      let i = st.sel[side];
      for (let k = 0; k <= N; k++) { i = (i + d + N + 1) % (N + 1); if (!taken(side, i)) break; }
      setSel(side, i);
    }
    function refresh() {
      cards[0].refresh(); cards[1].refresh();
      let p;
      if (st.done) p = '';
      else if (two) p = st.ready[0] && !st.ready[1] ? 'WAITING FOR <b style="color:#b8ff2a">P2</b>\u2026' : st.ready[1] && !st.ready[0] ? 'WAITING FOR <b style="color:#19e0ff">P1</b>\u2026' : 'BOTH PLAYERS:<br>PICK A SQUAD AND READY UP';
      else {
        const s = steps[st.step];
        const n = `<span style="color:#ffe23a">STEP ${st.step + 1}/${steps.length}</span><br>`;
        p = n + (s === 'home' ? (mode === 'demo' ? 'PICK THE HOME TEAM' : 'PICK YOUR SQUAD') : s === 'away' ? (mode === 'demo' ? 'PICK THE AWAY TEAM' : 'PICK YOUR OPPONENT') : 'HOW TOUGH? THEN TIP OFF!');
      }
      promptT.innerHTML = p;
      const hk = st.done ? 'done' : two ? '2p' : steps[st.step];
      if (hk !== hintKey) {
        hintKey = hk;
        const list = hk === 'done' ? [] : hk === '2p'
          ? [[['\u25c0', '\u25b6'], 'CHOOSE TEAM'], [['OK'], 'READY UP'], [['BACK'], 'UN-READY / EXIT']]
          : hk === 'diff' ? [[['\u25b2', '\u25bc'], 'DIFFICULTY'], [['OK'], 'TIP OFF!'], [['BACK'], 'STEP BACK']]
            : [[['\u25c0', '\u25b6'], 'CHOOSE TEAM'], [['OK'], 'LOCK IN'], [['BACK'], st.step ? 'STEP BACK' : 'MAIN MENU']];
        hintBox.textContent = '';
        const h = hints(list);
        while (h.firstChild) hintBox.appendChild(h.firstChild);
      }
      if (diffEl) {
        const act = steps[st.step] === 'diff' && !st.done;
        diffEl.classList.toggle('rr-act', act);
        diffEl.classList.toggle('rr-idle', !act);
      }
    }
    function confirmSide(side) {
      st.ready[side] = true;
      sound('uiOk');
      const oth = 1 - side;
      if (!st.ready[oth] && st.sel[oth] === st.sel[side] && st.sel[side] !== RND) {
        // first to lock wins the team: bump the other highlight along
        let i = st.sel[oth];
        for (let k = 0; k <= N; k++) { i = (i + 1) % (N + 1); if (!taken(oth, i)) break; }
        setSel(oth, i, true);
      }
      if (two) { if (st.ready[0] && st.ready[1]) finish(); else refresh(); }
      else { st.step++; if (st.step >= steps.length) finish(); else refresh(); }
    }
    function finish() {
      if (st.done) return;
      st.done = true;
      memory.sel = st.sel.slice(); memory.diff = st.diff;
      let a = st.sel[0], b = st.sel[1];
      const rnd = () => Math.floor(Math.random() * N);
      if (a === RND) { do { a = rnd(); } while (a === b && N > 1); setSel(0, a, true); }
      if (b === RND) { do { b = rnd(); } while (b === a && N > 1); setSel(1, b, true); }
      st.ready[0] = st.ready[1] = true;
      refresh();
      sound('uiStart');
      vs.style.display = 'none';
      goEl.appendChild(div('rr-slam', T("LET'S RIOT!", 170, 'fire', { extrude: '#3a0a4a' })));
      c.later(850, () => { if (o.onDone) o.onDone({ teams: [a, b], difficulty: hasDiff ? DIFFS[st.diff].id : 'pro' }); });
    }
    function back(side) {
      if (st.done) return;
      sound('uiBack');
      if (two) {
        if (st.ready[side]) { st.ready[side] = false; refresh(); } else if (o.onBack) o.onBack();
        return;
      }
      if (st.step === 0) { if (o.onBack) o.onBack(); return; }
      st.step--;
      const s = steps[st.step];
      st.ready[s === 'home' ? 0 : 1] = false;
      if (s === 'home') st.ready[1] = false;
      refresh();
    }

    c.nav = (a, slot) => {
      if (st.done) return;
      if (two) {
        const side = slot ? 1 : 0;
        if (a === 'back') return back(side);
        if (st.ready[side]) return;
        if (a === 'left' || a === 'up') cycle(side, -1);
        else if (a === 'right' || a === 'down') cycle(side, 1);
        else if (a === 'ok') confirmSide(side);
        return;
      }
      if (a === 'back') return back(0);
      const s = steps[st.step];
      if (s === 'diff') {
        if (a === 'up' || a === 'left') diffList.move(-1);
        else if (a === 'down' || a === 'right') diffList.move(1);
        else if (a === 'ok') { sound('uiOk'); finish(); }
        return;
      }
      const side = s === 'away' ? 1 : 0;
      if (a === 'left' || a === 'up') cycle(side, -1);
      else if (a === 'right' || a === 'down') cycle(side, 1);
      else if (a === 'ok') confirmSide(side);
    };

    c.box.append(title, cards[0].e, cards[1].e, mid, goEl, hintBox, backButton('BACK', () => c.nav('back', 0)));
    c.el.append(div('rr-dim-lite'), c.box);
    cards[0].setTeam(st.sel[0]); cards[1].setTeam(st.sel[1]);
    refresh();
    mount(c);
    hover(0); hover(1);
  }

  // =====================================================================================================
  function panel(title, content, cls) {
    return div('rr-pn ' + (cls || ''), [div('rr-pn-bg'), div('rr-pn-h', [div('rr-pn-h-bg'), T(title, 32, 'white')]), content]);
  }
  function keyTable(head, rows) {
    const t = el('table', 'rr-kt');
    if (head) { const tr = el('tr'); for (const h of head) { const th = el('th'); th.innerHTML = h; tr.appendChild(th); } t.appendChild(tr); }
    for (const r of rows) {
      const tr = el('tr');
      r.forEach((cell) => { const td = el('td'); if (typeof cell === 'string') td.innerHTML = cell; else td.append(...[].concat(cell)); tr.appendChild(td); });
      t.appendChild(tr);
    }
    return t;
  }
  const K = (l, cls) => `<span class="rr-key ${cls || ''}">${l}</span>`;
  function showControls(o = {}) {
    const c = open('controls');
    const or = ' <small>or</small> ';
    const p1 = keyTable(null, [
      ['MOVE', K('W') + K('A') + K('S') + K('D') + or + K('ARROWS')],
      ['SHOOT \u00b7 JUMP', K('J', 'rr-kp')],
      ['PASS \u00b7 STEAL', K('K', 'rr-kp')],
      ['SHOVE', K('L', 'rr-kp')],
      ['TURBO', K('SPACE', 'rr-kp')],
      ['PAUSE', K('ENTER')],
    ]);
    const p2 = keyTable(['', '<span style="color:#19e0ff">P1</span>', '<span style="color:#b8ff2a">P2</span>'], [
      ['MOVE', K('W', 'rr-k1') + K('A', 'rr-k1') + K('S', 'rr-k1') + K('D', 'rr-k1'), K('\u2190', 'rr-k2') + K('\u2191', 'rr-k2') + K('\u2193', 'rr-k2') + K('\u2192', 'rr-k2')],
      ['SHOOT \u00b7 JUMP', K('F', 'rr-k1'), K(',', 'rr-k2') + or + K('NUM 1', 'rr-k2')],
      ['PASS \u00b7 STEAL', K('G', 'rr-k1'), K('.', 'rr-k2') + or + K('NUM 2', 'rr-k2')],
      ['SHOVE', K('H', 'rr-k1'), K('/', 'rr-k2') + or + K('NUM 3', 'rr-k2')],
      ['TURBO', K('L-SHIFT', 'rr-k1') + or + K('SPACE', 'rr-k1'), K('M', 'rr-k2') + or + K('R-SHIFT', 'rr-k2') + or + K('NUM 0', 'rr-k2')],
    ]);
    const pad = keyTable(null, [
      ['MOVE', 'LEFT STICK <small>or</small> D-PAD'],
      ['PASS \u00b7 STEAL', K('A', 'rr-kp') + ' <small>south</small>'],
      ['SHOOT \u00b7 JUMP', K('X', 'rr-kp') + or + K('B', 'rr-kp') + ' <small>west / east</small>'],
      ['SHOVE', K('Y', 'rr-kp') + ' <small>north</small>'],
      ['TURBO', K('RT') + K('RB') + K('LT')],
      ['PAUSE', K('START')],
    ]);
    const cols = div('rr-ct-cols', [panel('1 PLAYER \u00b7 KEYBOARD', p1), panel('2 PLAYERS \u00b7 ONE KEYBOARD', p2), panel('GAMEPAD', pad)]);
    const moves = html('div', 'rr-mv-grid', `
      <div><b>JUMP SHOT</b> \u2014 hold <i>SHOOT</i> to jump, release at the very top of the jump for the best shot.</div>
      <div><b>DEFENCE</b> \u2014 <i>SHOOT</i> = jump / block / rebound \u00b7 <i>PASS</i> = steal \u00b7 <i>SHOVE</i> (or <i>TURBO + STEAL</i>) = shove.</div>
      <div><b>DUNK</b> \u2014 <i>TURBO + SHOOT</i> near the basket. Without turbo it is a lay-up.</div>
      <div><b>ON FIRE</b> \u2014 hit three shots in a row to catch fire: unlimited turbo and a hot hand until the other team scores.</div>
      <div><b>ALLEY-OOP</b> \u2014 <i>PASS</i> to a team-mate cutting to the rim, or <i>TURBO + PASS</i>. Off the ball, press <i>SHOOT</i> near the rim to call for the lob.</div>
      <div><b>HOUSE RULES</b> \u2014 no fouls. Goaltending counts. 24 second shot clock. <i>ENTER</i> / <i>START</i> pauses.</div>`);
    const mv = panel('THE MOVES', moves, 'rr-mv');
    const title = div('rr-center', T('CONTROLS', 84, 'gold'));
    title.style.top = '28px';
    const goBack = () => { sound('uiBack'); if (o.onBack) o.onBack(); };
    c.box.append(title, cols, mv, backButton('BACK', goBack), hints([[['OK'], 'OR'], [['BACK'], 'RETURN']]));
    c.el.append(div('rr-dim'), c.box);
    c.nav = (a) => { if (a === 'ok' || a === 'back') goBack(); };
    mount(c);
  }

  // =====================================================================================================
  function showPause(o = {}) {
    const c = open('pause');
    const items = [
      { id: 'resume', label: 'RESUME', fn: o.onResume },
      { id: 'restart', label: 'RESTART MATCH', fn: o.onRestart },
      { id: 'controls', label: 'CONTROLS', fn: o.onControls },
      { id: 'quit', label: 'QUIT TO MENU', fn: o.onQuit },
    ];
    const list = menuList(items, (it) => { if (it.fn) it.fn(); }, { width: 640, size: 46 });
    const title = div('rr-center', div('rr-slam', T('PAUSED', 170, 'chrome', { extrude: '#1a0a4a' })));
    title.style.top = '150px';
    const mid = div('rr-center', list.el);
    mid.style.top = '420px';
    c.box.append(title, mid, hints([[['\u25b2', '\u25bc'], 'SELECT'], [['OK'], 'CONFIRM'], [['BACK'], 'RESUME']]));
    c.el.append(div('rr-dim'), c.box);
    c.nav = (a) => {
      if (a === 'up') list.move(-1); else if (a === 'down') list.move(1); else if (a === 'ok') list.pick();
      else if (a === 'back') { sound('uiBack'); if (o.onResume) o.onResume(); }
    };
    mount(c);
  }

  // =====================================================================================================
  function resolveTeams(ts) {
    return [0, 1].map((i) => { const t = ts && ts[i]; return typeof t === 'number' ? teams[t] : t || teams[i]; });
  }
  function teamIndexOf(v, tms) {
    if (typeof v === 'number') return v ? 1 : 0;
    if (v && typeof v === 'object') return Math.max(0, tms.indexOf(v));
    const i = tms.findIndex((t) => t.id === v || t.abbr === v || t.name === v);
    return i < 0 ? 0 : i;
  }
  function normQuarters(qs, score) {
    if (!Array.isArray(qs) || !qs.length) return [[], []];
    const sum = (a) => a.reduce((x, y) => x + (+y || 0), 0);
    const perTeam = qs.length === 2 && Array.isArray(qs[0]) && Array.isArray(qs[1]);
    const perPeriod = qs.every((q) => Array.isArray(q) && q.length === 2);
    if (perTeam && (!perPeriod || !score || (sum(qs[0]) === score[0] && sum(qs[1]) === score[1]))) return qs;
    if (perPeriod) return [qs.map((q) => q[0]), qs.map((q) => q[1])];
    return perTeam ? qs : [[], []];
  }
  function scoreRow(tms, score, winner) {
    const mk = (i) => {
      const t = tms[i], e = div('rr-sc-team rr-sc-t' + i + (winner === i ? ' rr-sc-win' : ''));
      const bg = div('rr-sc-bg');
      bg.style.background = teamGrad(t.colors);
      bg.appendChild(div('rr-sc-box'));
      e.append(bg, at(T(t.abbr, 70, 'white', { width: 240, align: 'center' }), i ? 212 : 22, 21), at(T(score[i], 88, winner === i ? 'gold' : 'white', { width: 170, align: 'center' }), i ? 12 : 288, 12));
      return e;
    };
    return div('rr-sc', [mk(0), T('-', 60, 'white'), mk(1)]);
  }
  function lineScore(tms, qs, score) {
    const periods = Math.max(4, qs[0].length, qs[1].length);
    const g = div('rr-tbl');
    g.style.gridTemplateColumns = `330px repeat(${periods}, 84px) 120px`;
    const head = ['', ...Array.from({ length: periods }, (_, i) => (i < 4 ? 'Q' + (i + 1) : periods > 5 ? 'OT' + (i - 3) : 'OT')), 'TOTAL'];
    for (const h of head) g.appendChild(div('rr-tbl-h', h));
    for (let t = 0; t < 2; t++) {
      const row = div('rr-tbl-row');
      row.style.gridColumn = '1 / -1'; row.style.gridRow = String(t + 2);
      row.style.setProperty('--tc', tms[t].colors.primary);
      row.style.setProperty('--tcA', mix(tms[t].colors.primary, '#0e0c22', 0.45));
      g.appendChild(row);
      const name = div('rr-tbl-c rr-tbl-name', T(tms[t].abbr + ' ' + tms[t].name, 30, 'white', { maxWidth: 270 }));
      name.style.gridRow = String(t + 2); name.style.gridColumn = '1';
      g.appendChild(name);
      for (let q = 0; q < periods; q++) {
        const v = qs[t][q];
        const cell = div('rr-tbl-c', v == null ? '\u2013' : v);
        cell.style.gridRow = String(t + 2); cell.style.gridColumn = String(q + 2);
        if (v == null) cell.style.opacity = '.4';
        g.appendChild(cell);
      }
      const tot = div('rr-tbl-c', T(score[t], 38, 'gold'));
      tot.style.gridRow = String(t + 2); tot.style.gridColumn = String(periods + 2);
      g.appendChild(tot);
    }
    return g;
  }
  function boxScore(tms, stats, mvpIdx) {
    const g = div('rr-tbl');
    g.style.gridTemplateColumns = '430px 96px 116px 116px 84px 84px 84px 84px 84px 96px';
    const head = ['', 'PTS', 'FG', '3PT', 'DUNK', 'REB', 'AST', 'STL', 'BLK', 'SHOVE'];
    for (const h of head) g.appendChild(div('rr-tbl-h', h));
    (stats || []).forEach((s, r) => {
      const ti = teamIndexOf(s.team, tms), t = tms[ti];
      const row = div('rr-tbl-row' + (r === mvpIdx ? ' rr-mvp' : ''));
      row.style.gridColumn = '1 / -1'; row.style.gridRow = String(r + 2);
      row.style.setProperty('--tc', t.colors.primary);
      row.style.setProperty('--tcA', mix(t.colors.primary, '#0e0c22', 0.45));
      g.appendChild(row);
      const put = (col, node, cls) => { const cell = div('rr-tbl-c ' + (cls || ''), node); cell.style.gridRow = String(r + 2); cell.style.gridColumn = String(col); g.appendChild(cell); return cell; };
      put(1, [T(s.name || '', 30, 'white', { maxWidth: r === mvpIdx ? 300 : 370 }), r === mvpIdx ? el('span', 'rr-mvp-chip', 'MVP') : null], 'rr-tbl-name');
      put(2, T(s.pts | 0, 38, 'gold'));
      const pair = (m, a) => { const e = el('span'); e.innerHTML = `${m | 0}<small>/${a | 0}</small>`; return e; };
      put(3, pair(s.fgm, s.fga)); put(4, pair(s.tpm, s.tpa));
      [s.dunks, s.reb, s.ast, s.stl, s.blk, s.shoves].forEach((v, k) => put(5 + k, v | 0));
    });
    return g;
  }
  function mvpIndex(mvp, stats) {
    if (mvp == null || !stats) return -1;
    if (typeof mvp === 'number') return mvp;
    if (typeof mvp === 'string') return stats.findIndex((s) => s.name === mvp);
    let i = stats.indexOf(mvp);
    if (i < 0 && mvp.name) i = stats.findIndex((s) => s.name === mvp.name);
    return i;
  }
  function placed(node, top) { const w = div('rr-center', node); w.style.top = top + 'px'; return w; }

  function showBreak(o = {}) {
    const c = open('break');
    const tms = resolveTeams(o.teams), score = o.score || [0, 0];
    const qs = normQuarters(o.quarterScores, score);
    const head = div('rr-card-title', [div('rr-slam', T(o.title || 'BREAK', 116, 'gold', { extrude: '#3a0a4a', maxWidth: 1700 }))]);
    head.style.top = '44px';
    if (o.sub) { const s = div('rr-fromL', T(o.sub, 40, 'white', { maxWidth: 1500 })); s.style.marginTop = '22px'; s.style.animationDelay = '.2s'; head.appendChild(s); }
    const secs = Math.max(0, o.seconds == null ? 8 : o.seconds);
    const fill = div('rr-bar-f');
    const cd = el('span', null, '');
    const foot = div('rr-col', [div('rr-bar', fill), div('rr-hints', [cd])]);
    foot.lastChild.style.position = 'static'; foot.lastChild.style.marginTop = '14px';
    cd.append('BACK TO THE ACTION \u00b7 ', key('OK'), ' SKIPS');
    const sr = placed(scoreRow(tms, score, -1), 246), ls = placed(lineScore(tms, qs, score), 396), bx = placed(boxScore(tms, o.playerStats, -1), 574), ft = placed(foot, 950);
    [sr, ls, bx].forEach((n, i) => { n.firstChild.classList.add('rr-rise'); n.firstChild.style.animationDelay = 0.12 + i * 0.1 + 's'; });
    c.box.append(head, sr, ls, bx, ft);
    c.el.append(div('rr-dim'), c.box);
    let done = false;
    const finish = () => { if (done) return; done = true; if (cur === c) hide(); if (o.onDone) o.onDone(); };
    if (secs > 0) {
      fill.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: secs * 1000, easing: 'linear', fill: 'forwards' });
      c.later(secs * 1000, finish);
    }
    c.nav = (a) => { if (a === 'ok') { sound('uiOk'); finish(); } };
    c.el.classList.add('rr-btn');
    c.el.addEventListener('click', () => { sound('uiOk'); finish(); });
    mount(c);
  }

  function showFinal(o = {}) {
    const c = open('final');
    const tms = resolveTeams(o.teams), score = o.score || [0, 0];
    const qs = normQuarters(o.quarterScores, score);
    let w = o.winner;
    if (w != null && typeof w !== 'number') w = teamIndexOf(w, tms);
    if (w == null) w = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
    const wt = tms[w];
    const mi = mvpIndex(o.mvp, o.playerStats);
    const splash = wt ? T(wt.name + ' WIN!', 150, wt.colors.primary, { extrude: mix(wt.colors.secondary, '#000000', 0.35), maxWidth: 1760, outlineColor: INK })
      : T('ALL SQUARE', 150, 'gold', { maxWidth: 1760 });
    const head = div('rr-card-title', [T('FINAL' + (qs[0].length > 4 ? ' \u00b7 OVERTIME' : ''), 34, 'white'), div('rr-slam', splash)]);
    head.style.top = '26px'; head.lastChild.style.marginTop = '18px';
    const list = menuList([{ id: 'rematch', label: 'REMATCH', fn: o.onRematch }, { id: 'menu', label: 'MAIN MENU', fn: o.onMenu }], (it) => { if (it.fn) it.fn(); }, { row: true, width: 420, size: 44 });
    const kids = [head, placed(scoreRow(tms, score, w), 246), placed(lineScore(tms, qs, score), 384), placed(boxScore(tms, o.playerStats, mi), 548)];
    const ms = mi >= 0 && o.playerStats ? o.playerStats[mi] : (o.mvp && typeof o.mvp === 'object' ? o.mvp : null);
    if (ms) {
      const mt = tms[teamIndexOf(ms.team, tms)];
      const line = html('div', 'rr-mvp-line', `<b>${ms.pts | 0}</b> PTS \u00b7 <b>${ms.dunks | 0}</b> DUNKS \u00b7 <b>${ms.reb | 0}</b> REB \u00b7 <b>${ms.ast | 0}</b> AST \u00b7 <b>${ms.stl | 0}</b> STL`);
      const strip = div('rr-mvp-strip rr-fromL', [div('rr-mvp-bg'), T('MVP', 54, 'gold'), T(ms.name || '', 44, mt ? mt.colors.primary : 'white', { maxWidth: 560 }), line]);
      strip.style.animationDelay = '.45s';
      kids.push(placed(strip, 846));
    }
    kids.push(placed(list.el, 958));
    kids.slice(1, 4).forEach((n, i) => { n.firstChild.classList.add('rr-rise'); n.firstChild.style.animationDelay = 0.15 + i * 0.1 + 's'; });
    c.box.append(...kids);
    const dim = div('rr-dim');
    const conf = div('rr-conf');
    if (wt) {
      const cols = [wt.colors.primary, wt.colors.secondary, wt.colors.trim || '#ffffff', '#ffe23a', '#ffffff'];
      for (let i = 0; i < 48; i++) {
        const b = el('i');
        const r = (k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
        b.style.left = (r(1) * 100).toFixed(2) + '%';
        b.style.background = cols[i % cols.length];
        b.style.width = 10 + Math.round(r(2) * 12) + 'px';
        b.style.height = 14 + Math.round(r(3) * 18) + 'px';
        const dx = Math.round((r(4) - 0.5) * 360), rot = Math.round((r(5) - 0.5) * 1400);
        conf.appendChild(b);
        if (b.animate) {
          b.animate([{ transform: 'translate3d(0,-60px,0) rotate(0deg)' }, { transform: `translate3d(${dx}px,1240px,0) rotate(${rot}deg)` }],
            { duration: 2600 + r(6) * 2600, delay: -r(7) * 5000, iterations: Infinity, easing: 'linear' });
        }
      }
    }
    c.el.append(dim, conf, c.box);
    c.nav = (a) => {
      if (a === 'left' || a === 'up') list.move(-1); else if (a === 'right' || a === 'down') list.move(1); else if (a === 'ok') list.pick();
    };
    mount(c);
  }

  // =====================================================================================================
  function showIntro(o = {}) {
    const c = open('intro');
    const tms = resolveTeams(o.teams);
    const mk = (i) => {
      const t = tms[i], col = t.colors;
      const p = div('rr-in-p rr-in-p' + i);
      p.style.background = teamGrad(col);
      const stripe = div('rr-in-stripe');
      stripe.style.background = col.secondary;
      stripe.style[i ? 'borderRightColor' : 'borderLeftColor'] = col.trim || '#fff';
      p.append(div('rr-in-sh'), stripe);
      const light = luma(col.primary) > 0.6;
      const city = div('rr-in-city', t.city.toUpperCase());
      const motto = div('rr-in-motto', t.motto || '');
      if (light) { for (const n of [city, motto]) { n.style.color = col.secondary; n.style.textShadow = 'none'; } }
      const cc = div('rr-in-c rr-in-c' + i, [city, T(t.name, 150, 'white', { maxWidth: 610, extrude: mix(col.secondary, '#000000', 0.3) }), motto]);
      for (const pl of t.players) {
        const meta = div('rr-in-meta', `\u201c${String(pl.nick || '').toUpperCase()}\u201d \u00b7 ${pl.pos || ''} \u00b7 ${pl.height.toFixed(2)} M`);
        if (light) { meta.style.color = col.secondary; meta.style.textShadow = 'none'; }
        cc.appendChild(div('rr-in-pl', [
          div('rr-in-numbox', [div('rr-in-numbg'), T(String(pl.number), 60, light ? 'white' : col.primary, { maxWidth: 96 })]),
          div('rr-col', [T(pl.name, 56, 'white', { maxWidth: 470 }), meta]),
        ]));
        cc.lastChild.lastChild.style.alignItems = i ? 'flex-end' : 'flex-start';
        cc.lastChild.lastChild.style.gap = '8px';
      }
      return { p, cc };
    };
    const a = mk(0), b = mk(1);
    const wrapA = div('rr-layer', [a.p]), wrapB = div('rr-layer', [b.p]);
    const boxA = div('rr-layer', a.cc), boxB = div('rr-layer', b.cc);
    const vs = div('rr-in-vs', div('rr-in-vs-in', T('VS', 300, 'fire', { extrude: '#3a0a4a' })));
    const top = div('rr-in-top', div('rr-ribbon', [div('rr-ribbon-bg'), T((league && league.name) || 'THE RIOT CIRCUIT', 40, 'white')]));
    c.box.append(boxA, boxB, top);
    c.el.append(wrapA, wrapB, c.box, vs);
    const ease = 'cubic-bezier(.2,.9,.25,1.08)';
    for (const [n, x] of [[wrapA, -1], [boxA, -1], [wrapB, 1], [boxB, 1]]) {
      n.animate([{ transform: `translate3d(${x * 1500}px,0,0)` }, { transform: 'translate3d(0,0,0)' }], { duration: 380, easing: ease, fill: 'backwards', delay: x > 0 ? 90 : 0 });
    }
    vs.firstChild.animate([{ transform: 'rotate(-7deg) scale(5)', opacity: 0 }, { transform: 'rotate(-7deg) scale(.9)', opacity: 1, offset: 0.6 }, { transform: 'rotate(-7deg) scale(1.08)', offset: 0.8 }, { transform: 'rotate(-7deg) scale(1)', opacity: 1 }],
      { duration: 340, delay: 420, fill: 'backwards', easing: 'cubic-bezier(.3,.7,.3,1)' });
    c.later(600, () => ctx.flash('#ffffff', 0.6));
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      for (const [n, x] of [[wrapA, -1], [boxA, -1], [wrapB, 1], [boxB, 1]]) {
        n.animate([{ transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${x * 1500}px,0,0)` }], { duration: 240, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' });
      }
      vs.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 200, fill: 'forwards' });
      top.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      const end = () => { if (cur === c) hide(); if (o.onDone) o.onDone(); };
      setTimeout(end, 250); // once the exit has started onDone always fires (exactly once)
    };
    const secs = o.seconds == null ? 3.5 : o.seconds;
    if (secs > 0) c.later(secs * 1000, finish);
    c.nav = (act) => { if (act === 'ok') finish(); };
    c.el.classList.add('rr-btn');
    c.el.addEventListener('click', finish);
    mount(c);
  }

  return {
    showTitle, showMainMenu, showSetup, showControls, showPause, showBreak, showFinal, showIntro,
    hideScreen: hide,
    get screen() { return cur ? cur.name : null; },
    nav(a, slot) { if (cur && cur.nav) cur.nav(a, slot ? 1 : 0); },
    dispose() { hide(); layer.remove(); },
  };
}
