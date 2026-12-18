var Hm=Object.defineProperty;var Cc=(t,e)=>{for(var n in e)Hm(t,n,{get:e[n],enumerable:!0})};function mn(t){let e=t>>>0;return function(){e=e+1831565813>>>0;let n=e;return n=Math.imul(n^n>>>15,n|1),n^=n+Math.imul(n^n>>>7,n|61),((n^n>>>14)>>>0)/4294967296}}function qt(t,e,n=0){let i=Math.imul(t|0,374761393)+Math.imul(e|0,668265263)+Math.imul(n|0,1274126177)|0;return i=Math.imul(i^i>>>13,1274126177),i^=i>>>16,(i>>>0)/4294967296}function Yu(t){return t*t*(3-2*t)}function Ho(t,e,n=0){let i=Math.floor(t),s=Math.floor(e),r=t-i,o=e-s,a=qt(i,s,n),l=qt(i+1,s,n),c=qt(i,s+1,n),h=qt(i+1,s+1,n),f=Yu(r),u=Yu(o);return a+(l-a)*f+(c-a)*u+(a-l-c+h)*f*u}function Ei(t,e,n=0,i=3){let s=0,r=.5,o=1,a=0;for(let l=0;l<i;l++)s+=Ho(t*o,e*o,n+l*17)*r,a+=r,r*=.5,o*=2;return s/a}var gi=(t,e,n)=>t<e?e:t>n?n:t,Pc=(t,e,n)=>t+(e-t)*n;var Vm=(t,e,n,i)=>(t-n)*(t-n)+(e-i)*(e-i);function Wm(t,e,n){let i=Math.floor(e),s=Math.floor(n);return i<0||s<0||i>=t.W||s>=t.H?2:t.solid[s*t.W+i]}function Hn(t,e,n,i){let s=Math.floor(e-i),r=Math.floor(e+i),o=Math.floor(n-i),a=Math.floor(n+i),l=t.W,c=t.H,h=t.solid;for(let f=o;f<=a;f++)for(let u=s;u<=r;u++)if(u<0||f<0||u>=l||f>=c||h[f*l+u])return!0;return!1}function Zu(t,e,n,i,s){let r=e.x,o=e.y,a=Math.max(Math.abs(n),Math.abs(i)),l=Math.max(1,Math.ceil(a/.45)),c=n/l,h=i/l;for(let f=0;f<l;f++)c!==0&&(Hn(t,e.x+c,e.y,s)||(e.x+=c)),h!==0&&(Hn(t,e.x,e.y+h,s)||(e.y+=h));return Math.hypot(e.x-r,e.y-o)}function Lc(t,e,n,i,s){let r=n*i,o=0;for(;e.path&&e.pi<e.path.length&&r>1e-6&&o++<8;){let a=e.path[e.pi],l=a[0]-e.x,c=a[1]-e.y,h=Math.hypot(l,c);if(h<.03){e.pi++;continue}let f=Math.min(h,r),u=Zu(t,e,l/h*f,c/h*f,s);if(r-=f,h-f<.03){e.pi++;continue}u<f*.2&&(e.pi++,r=0)}return!e.path||e.pi>=e.path.length?(e.path=null,e.pi=0,!1):!0}function Ku(t,e,n,i,s,r,o=.4){let a=i-e,l=s-n,c=Math.hypot(a,l);if(c<.01)return[e,n];let h=Math.min(c,r);a/=c,l/=c;for(let f=h;f>.2;f-=.25){let u=e+a*f,m=n+l*f;if(!Hn(t,u,m,o))return[u,m]}return[e,n]}function Dc(t,e,n,i=.4){let s=e.dash;if(!s)return!1;let r=Math.min(s.left,s.speed*n),o=Zu(t,e,s.dx*r,s.dy*r,i);return s.left-=r,s.left<=.001||o<r*.3?(e.dash=null,!1):!0}function Ju(t,e,n,i,s,r=2){let o=i-e,a=s-n,l=Math.hypot(o,a),c=Math.ceil(l/.4);for(let h=1;h<c;h++){let f=h/c;if(Wm(t,e+o*f,n+a*f)>=r)return!1}return!0}function $u(t,e,n,i,s,r=.4){let o=i-e,a=s-n,l=Math.hypot(o,a),c=Math.ceil(l/.4);for(let h=1;h<=c;h++){let f=h/c;if(Hn(t,e+o*f,n+a*f,r))return!1}return!0}function Uc(t,e,n,i=.4,s=8){if(!Hn(t,e,n,i))return[e,n];let r=Math.floor(e)+.5,o=Math.floor(n)+.5;for(let a=1;a<=s;a++){let l=null,c=1e9;for(let h=-a;h<=a;h++)for(let f=-a;f<=a;f++){if(Math.max(Math.abs(f),Math.abs(h))!==a)continue;let u=r+f,m=o+h;if(!Hn(t,u,m,i)){let x=Vm(u,m,e,n);x<c&&(c=x,l=[u,m])}}if(l)return l}return null}var Ic=class{constructor(){this.k=[],this.v=[]}get size(){return this.k.length}push(e,n){let i=this.k,s=this.v,r=i.length;for(i.push(e),s.push(n);r>0;){let o=r-1>>1;if(i[o]<=e)break;i[r]=i[o],s[r]=s[o],r=o}i[r]=e,s[r]=n}pop(){let e=this.k,n=this.v,i=n[0],s=e.pop(),r=n.pop(),o=e.length;if(o>0){let a=0;for(;;){let l=2*a+1;if(l>=o||(l+1<o&&e[l+1]<e[l]&&l++,e[l]>=s))break;e[a]=e[l],n[a]=n[l],a=l}e[a]=s,n[a]=r}return i}},kc=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.4142],[1,-1,1.4142],[-1,1,1.4142],[-1,-1,1.4142]];function ju(t,e,n,i,s,r=6e3,o=.4){if($u(t,e,n,i,s,o))return[[i,s]];let a=t.W,l=t.H,c=t.solid,h=Math.floor(e),f=Math.floor(n),u=Math.floor(i),m=Math.floor(s);if(u<0||m<0||u>=a||m>=l)return null;let x=!0;if(c[m*a+u]){let ae=Uc(t,i,s,.1,6);if(!ae)return null;u=Math.floor(ae[0]),m=Math.floor(ae[1]),x=!1}let _=f*a+h,g=m*a+u,p=new Map,S=new Map,A=new Set,y=new Ic;p.set(_,0),y.push(0,_);let k=_,R=Math.hypot(u-h,m-f),I=0,M=!1;for(;y.size;){let ae=y.pop();if(A.has(ae))continue;if(A.add(ae),ae===g){M=!0,k=ae;break}if(++I>r)break;let V=ae%a,he=ae/a|0,ne=p.get(ae);for(let we=0;we<8;we++){let E=V+kc[we][0],C=he+kc[we][1];if(E<0||C<0||E>=a||C>=l)continue;let $=C*a+E;if(c[$]||A.has($)||we>=4&&(c[he*a+E]||c[C*a+V]))continue;let te=ne+kc[we][2],W=p.get($);if(W!==void 0&&W<=te)continue;p.set($,te),S.set($,ae);let B=Math.hypot(u-E,m-C);B<R&&(R=B,k=$),y.push(te+B*1.05,$)}}let d=[],b=k;for(;b!==void 0&&b!==_;)d.push([b%a+.5,(b/a|0)+.5]),b=S.get(b);if(d.reverse(),M&&x&&(d.length?d[d.length-1]=[i,s]:d.push([i,s])),!d.length)return null;let N=[],X=e,J=n,ie=0;for(;ie<d.length;){let ae=Math.min(d.length-1,ie+24);for(;ae>ie&&!$u(t,X,J,d[ae][0],d[ae][1],o);)ae--;N.push(d[ae]),X=d[ae][0],J=d[ae][1],ie=ae+1}return N}var Gm=t=>.8/t,qm=t=>.34/t,Qu=(t,e)=>t.basic?Gm(e):t.lock,ed=(t,e)=>t.basic?qm(e):t.cast;var Ze={DEAD:1,STUN:2,SLOW:4,BURN:8,PHASED:16,CHANNEL:32,MARKED:64,WARDED:128,TAUNT:256,BUFF:512,ROOT:1024,ENRAGE:2048,INVULN:4096,SHIELD:8192,DOWNED:16384},ft={CRIT:1,DODGE:2,BLOCK:4,HEAL:8,DOT:16,FIRE:32,FROST:64,GLOAM:128,MANA:256},Vo=["Common","Kindled","Blazing","Sunforged"],Ur=["#cfc8b8","#5aa9ff","#ffd75a","#ff7a2a"],td=["str","dex","vit","wil"],Nc={str:"Might",dex:"Grace",vit:"Vigor",wil:"Will"},nd={str:"Each point: +1% damage for Wardens, +1 armor.",dex:"Each point: +1% damage for Nightjars, +0.15% critical chance, +0.2% dodge.",vit:"Each point: +6 life.",wil:"Each point: +1% damage for Kindlers, +2 spirit, faster spirit regeneration."};var pt={warden:{name:"Warden",primary:"str",color:"#d9a441",blurb:"Shield-sworn keeper of the wall. Stands in the middle of the pack and does not move.",attrs:{str:10,dex:5,vit:9,wil:4},hp:80,hpLvl:11,mp:30,mpLvl:1.5,mpRegen:1.2,weapons:["sword","axe","mace"],offhand:"shield",skills:["cleave","bash","charge","rally","quake","whirl"],talents:[["ironhide","bloodletter"],["unbroken","juggernaut"],["laststand","executioner"]]},kindler:{name:"Kindler",primary:"wil",color:"#ff7a3a",blurb:"Carries a coal of the old sun. Burns what the Gloam sends, and warms those beside them.",attrs:{str:3,dex:5,vit:6,wil:12},hp:52,hpLvl:7,mp:60,mpLvl:4,mpRegen:3.2,weapons:["staff","wand"],offhand:"focus",skills:["bolt","flare","step","hearth","sunfall","lance"],talents:[["kindling","warmblood"],["wildfire","guidinglight"],["conflagrate","phoenix"]]},nightjar:{name:"Nightjar",primary:"dex",color:"#7fd1b9",blurb:"Hunter of the unlit roads. Never where the claws land; always where the arrows come from.",attrs:{str:5,dex:11,vit:7,wil:5},hp:62,hpLvl:8,mp:40,mpLvl:2.5,mpRegen:2.2,weapons:["bow"],offhand:"quiver",skills:["loose","volley","tumble","snare","mark","barrage"],talents:[["fleetfoot","deadeye"],["barbed","piercing"],["predator","ghost"]]}},Fc=Object.keys(pt),Nr=["LMB","RMB","1","2","3","4"],ks=[3,6,9],zt={cleave:{cls:"warden",name:"Cleave",slot:0,lvl:1,kind:"arc",cost:0,cd:0,range:2.7,arc:2.3,mult:1,perRank:.1,gain:3,basic:!0,desc:"Sweep your weapon through everything in front of you. Each foe struck restores 3 spirit."},bash:{cls:"warden",name:"Shield Bash",slot:1,lvl:1,kind:"melee",cost:8,cd:4,range:3.2,lunge:2,arc:1.4,mult:1.7,perRank:.14,stun:1.5,knock:2.5,cast:.18,lock:.42,desc:"Lunge and slam your shield into a foe, stunning it for 1.5s and hurling it back."},charge:{cls:"warden",name:"Bulwark Charge",slot:2,lvl:2,kind:"dash",cost:12,cd:7,range:9,speed:24,width:1.5,mult:1.4,perRank:.12,stun:.6,knock:1.5,cast:.05,lock:.45,desc:"Rush forward through the pack, battering aside and briefly stunning everything in your path."},rally:{cls:"warden",name:"Rallying Cry",slot:3,lvl:4,kind:"shout",cost:15,cd:14,radius:9,taunt:4,dur:7,dr:.25,cast:.2,lock:.5,perRank:.02,desc:"Taunt every foe within 9 yards for 4s. You and nearby allies take 25% less damage and mend 2% life per second for 7s."},quake:{cls:"warden",name:"Hearthquake",slot:4,lvl:7,kind:"ground",cost:20,cd:9,range:6.5,radius:3.6,mult:2.6,perRank:.2,slow:3,cast:.4,lock:.7,desc:"Leap and split the ground at the target, dealing heavy damage and slowing survivors for 3s."},whirl:{cls:"warden",name:"Cinderwhirl",slot:5,lvl:10,kind:"channel",cost:24,cd:10,radius:3,dur:3,tick:.3,mult:.62,perRank:.05,cast:.05,lock:.1,moveMul:.85,desc:"Become a wheel of burning steel for 3s, striking everything around you while you move."},bolt:{cls:"kindler",name:"Ember Bolt",slot:0,lvl:1,kind:"proj",cost:0,cd:0,range:15,speed:22,mult:1,perRank:.1,basic:!0,proj:"ember",pr:.45,desc:"Throw a coal of living fire at your foe."},flare:{cls:"kindler",name:"Flare",slot:1,lvl:1,kind:"cone",cost:10,cd:3,range:6.8,arc:1.25,mult:1.5,perRank:.13,burn:.45,burnDur:3,cast:.2,lock:.45,desc:"Breathe a fan of flame that scorches and ignites everything before you."},step:{cls:"kindler",name:"Cinder Step",slot:2,lvl:2,kind:"blink",cost:12,cd:6,range:9.5,radius:2.8,mult:.9,perRank:.1,cast:.08,lock:.25,desc:"Vanish in a burst of sparks and reappear at the target. The place you left explodes."},hearth:{cls:"kindler",name:"Hearthfire",slot:3,lvl:4,kind:"zone",cost:22,cd:16,range:11,radius:4.2,dur:7,tick:.5,heal:.045,mult:.35,perRank:.05,cast:.3,lock:.55,desc:"Light a hearth on the ground for 7s. Allies inside are healed; foes inside burn."},sunfall:{cls:"kindler",name:"Sunfall",slot:4,lvl:7,kind:"ground",cost:26,cd:8,range:13,radius:3.6,delay:.85,mult:3.4,perRank:.28,stun:1,cast:.25,lock:.5,desc:"Call a shard of the dead sun out of the sky. It lands after a moment, stunning and devastating."},lance:{cls:"kindler",name:"Sunlance",slot:5,lvl:10,kind:"beam",cost:32,cd:11,range:17,width:1.3,mult:4.4,perRank:.35,cast:.45,lock:.8,desc:"Gather the light and loose it in a line that passes through everything."},loose:{cls:"nightjar",name:"Loose",slot:0,lvl:1,kind:"proj",cost:0,cd:0,range:16,speed:32,mult:1,perRank:.1,gain:2,basic:!0,proj:"arrow",pr:.35,desc:"Loose an arrow. Each hit restores 2 spirit."},volley:{cls:"nightjar",name:"Volley",slot:1,lvl:1,kind:"fan",cost:8,cd:2.5,range:13,speed:30,count:5,arc:.7,mult:.8,perRank:.08,proj:"arrow",pr:.35,cast:.15,lock:.4,desc:"Loose five arrows in a fan."},tumble:{cls:"nightjar",name:"Tumble",slot:2,lvl:2,kind:"dash",cost:8,cd:5,range:6.5,speed:21,evade:!0,critNext:3,cast:0,lock:.32,perRank:0,desc:"Roll clear of harm. You cannot be hit while tumbling, and your next shot within 3s is a critical hit."},snare:{cls:"nightjar",name:"Snare",slot:3,lvl:4,kind:"zone",cost:12,cd:9,range:10,radius:3.3,dur:5,tick:.5,root:1.5,slow:2,mult:.3,perRank:.05,arm:.4,cast:.15,lock:.35,desc:"Throw a snare of barbed wire. Foes who enter are rooted, then slowed, and bleed while inside."},mark:{cls:"nightjar",name:"Deathmark",slot:4,lvl:7,kind:"mark",cost:10,cd:10,range:15,radius:3.6,dur:8,amp:.25,perRank:.02,cast:.1,lock:.3,desc:"Mark every foe near the target for 8s. Marked foes take 25% more damage from everyone."},barrage:{cls:"nightjar",name:"Nightfall",slot:5,lvl:10,kind:"zone",cost:28,cd:12,range:14,radius:4.6,dur:3,tick:.3,mult:.7,perRank:.06,cast:.3,lock:.55,rain:!0,desc:"Black arrows fall like rain on the target area for 3s."}},K2=Object.keys(zt),id={ironhide:{name:"Ironhide",desc:"+25% armor and +10% life."},bloodletter:{name:"Bloodletter",desc:"Cleave makes foes bleed for 40% more damage over 3s. +8% critical chance."},unbroken:{name:"Unbroken",desc:"Rallying Cry instantly heals you and allies for 20% life and recharges 4s faster."},juggernaut:{name:"Juggernaut",desc:"Bulwark Charge deals 60% more damage and recharges 3s faster."},laststand:{name:"Last Stand",desc:"Below 35% life you take 40% less damage."},executioner:{name:"Executioner",desc:"+40% damage to foes below 35% life."},kindling:{name:"Kindling",desc:"Ember Bolt deals 15% more damage and passes through the first foe it hits."},warmblood:{name:"Warm Blood",desc:"+20% spirit and +40% spirit regeneration."},wildfire:{name:"Wildfire",desc:"Burning deals 60% more damage, and burning foes ignite their neighbours when they die."},guidinglight:{name:"Guiding Light",desc:"Hearthfire heals 50% more and allies standing in it deal 15% more damage."},conflagrate:{name:"Conflagrate",desc:"+25% damage to burning foes."},phoenix:{name:"Phoenix",desc:"Once every 90s, a killing blow instead restores you to 40% life."},fleetfoot:{name:"Fleetfoot",desc:"+12% movement speed and +10% dodge."},deadeye:{name:"Deadeye",desc:"+12% critical chance and +35% critical damage."},barbed:{name:"Barbed Heads",desc:"Arrows make foes bleed for 35% more damage over 3s."},piercing:{name:"Bodkin Points",desc:"Loose passes through up to two foes."},predator:{name:"Predator",desc:"+30% damage to marked, rooted or slowed foes."},ghost:{name:"Ghost",desc:"Tumble recharges 2s faster and grants +30% movement speed for 2s."}},Rt={husk:{name:"Husk",ai:"melee",hp:20,dmg:[4,7],spd:2.9,r:.45,range:1.6,windup:.5,atkCd:1.4,xp:10,scale:1,tip:"Slow and stupid. Dangerous only in numbers."},hound:{name:"Cinder Hound",ai:"leaper",hp:17,dmg:[3,6],spd:5.6,r:.45,range:1.5,windup:.3,atkCd:1.1,leapRange:7,leapCd:5,xp:12,scale:.9,tip:"Circles, then leaps. Step aside when it crouches."},ashwing:{name:"Ashwing",ai:"swooper",hp:11,dmg:[3,5],spd:7,r:.35,range:1.3,windup:.2,atkCd:2.2,xp:9,scale:.8,flying:!0,tip:"Darts in, bites, darts out. Catch it on the way in."},bloat:{name:"Cinderbloat",ai:"bomber",hp:26,dmg:[13,19],spd:3.7,r:.55,range:1.8,fuse:.9,blast:3.2,xp:14,scale:1.1,tip:"Bursts when it reaches you or dies. The blast burns its friends too."},thorn:{name:"Thornspitter",ai:"ranged",hp:22,dmg:[5,8],spd:3.3,r:.45,range:10.5,windup:.45,atkCd:2,proj:"thorn",projSpd:12,xp:14,scale:1,keep:7,tip:"Spits from afar and backs away. Its thorns are slow enough to sidestep."},witch:{name:"Mire Witch",ai:"shaman",hp:30,dmg:[4,7],spd:3,r:.45,range:9,windup:.6,atkCd:2.6,proj:"hex",projSpd:10,raiseCd:7,xp:24,scale:1.05,keep:8,tip:"Raises the dead and mends the living. Kill her first."},rootling:{name:"Rootling",ai:"swarm",hp:7,dmg:[2,4],spd:5.8,r:.3,range:1.2,windup:.2,atkCd:.9,xp:4,scale:.55,tip:"A carpet of teeth. Anything that hits an area clears them."},brute:{name:"Bog Brute",ai:"brute",hp:115,dmg:[12,18],spd:2.5,r:.9,range:2.6,windup:1.05,atkCd:2.8,slam:3.3,xp:42,scale:1.7,heavy:!0,tip:"Its slam flattens a wide circle. Walk out of the mark and punish the recovery."},knight:{name:"Vigil Knight",ai:"knight",hp:62,dmg:[8,12],spd:3.3,r:.5,range:1.9,windup:.5,atkCd:1.6,block:.8,xp:30,scale:1.15,tip:"Its tower shield turns blows from the front. Flank it, stun it, or burn it."},wraith:{name:"Gloam Wraith",ai:"wraith",hp:34,dmg:[7,11],spd:4.6,r:.45,range:1.7,windup:.45,atkCd:1.2,phase:2.2,xp:28,scale:1.1,flying:!0,tip:"Cannot be touched while faded. It appears behind you: strike in the moment it turns solid."},chanter:{name:"Bell Chanter",ai:"chanter",hp:44,dmg:[3,5],spd:2.7,r:.45,range:9,windup:.7,atkCd:3,proj:"hex",projSpd:9,aura:8,xp:34,scale:1.1,keep:9,tip:"Its bell wards every monster nearby. Nothing else dies easily until it does."},eye:{name:"Gloam Eye",ai:"turret",hp:52,dmg:[9,14],spd:0,r:.6,range:14,windup:.8,atkCd:2.4,proj:"orb",projSpd:5.5,xp:30,scale:1.2,heavy:!0,flying:!0,tip:"Rooted in place. Its orbs follow you slowly: lead them into a wall, or outrun them."},suneater:{name:"Oruun, the Sun-Eater",ai:"boss",hp:2600,dmg:[16,24],spd:3.4,r:1.5,range:3.6,windup:.8,atkCd:2.2,xp:900,scale:3,heavy:!0,boss:!0,tip:"When the light dies, run to the brazier that still burns."}},J2=Object.keys(Rt),Is={molten:{name:"Molten",color:"#ff5a1e",desc:"Leaves burning ground and bursts on death."},swift:{name:"Swift",color:"#ffe36b",desc:"Moves and strikes much faster."},warding:{name:"Warding",color:"#6bd5ff",desc:"Its pack takes half damage while it lives."},vampiric:{name:"Vampiric",color:"#d4245a",desc:"Heals when it wounds you."},chilling:{name:"Gloamtouched",color:"#9b7bff",desc:"Releases rings of cold that slow."}},j2=Object.keys(Is);var Tn=[{id:0,key:"town",name:"Lasthearth",sub:"The last fire still burning",lvl:[0,0],safe:!0},{id:1,key:"fields",name:"The Ashen Fields",sub:"Where the harvest burned",lvl:[1,4],table:[["husk",5],["hound",3],["ashwing",2],["bloat",1.5]]},{id:2,key:"wood",name:"The Drownwood",sub:"The trees remember water",lvl:[5,8],table:[["thorn",3],["rootling",3],["witch",1.3],["brute",1.2],["hound",1.5],["bloat",1]]},{id:3,key:"abbey",name:"The Sunless Abbey",sub:"They prayed until it went dark",lvl:[9,12],table:[["knight",3],["wraith",2.5],["chanter",1.2],["eye",1.2],["husk",2],["thorn",1]]},{id:4,key:"altar",name:"The Eclipse Altar",sub:"Oruun waits",lvl:[13,13]}],os=["weapon","offhand","helm","chest","gloves","boots","ring","amulet"],ir={weapon:"Weapon",offhand:"Off-hand",helm:"Helm",chest:"Armor",gloves:"Gloves",boots:"Boots",ring:"Ring",amulet:"Amulet"},Fr={shortsword:{slot:"weapon",type:"sword",name:"Shortsword",dmg:[4,7],spd:1.35,vis:"sword",tier:0,min:1,cls:"warden"},longsword:{slot:"weapon",type:"sword",name:"Longsword",dmg:[5,8],spd:1.3,vis:"sword",tier:1,min:5,cls:"warden"},warblade:{slot:"weapon",type:"sword",name:"Vigil Blade",dmg:[5,9],spd:1.3,vis:"sword",tier:2,min:9,cls:"warden"},hatchet:{slot:"weapon",type:"axe",name:"Hatchet",dmg:[5,9],spd:1.15,vis:"axe",tier:0,min:1,cls:"warden"},waraxe:{slot:"weapon",type:"axe",name:"Reaver Axe",dmg:[6,11],spd:1.12,vis:"axe",tier:1,min:6,cls:"warden"},cudgel:{slot:"weapon",type:"mace",name:"Cudgel",dmg:[6,10],spd:1.02,vis:"mace",tier:0,min:1,cls:"warden"},maul:{slot:"weapon",type:"mace",name:"Bell Hammer",dmg:[8,12],spd:.98,vis:"mace",tier:1,min:7,cls:"warden"},ashstaff:{slot:"weapon",type:"staff",name:"Ash Staff",dmg:[5,9],spd:1.15,vis:"staff",tier:0,min:1,cls:"kindler"},pyrestaff:{slot:"weapon",type:"staff",name:"Pyre Staff",dmg:[6,11],spd:1.12,vis:"staff",tier:1,min:6,cls:"kindler"},wand:{slot:"weapon",type:"wand",name:"Coal Wand",dmg:[3,6],spd:1.5,vis:"wand",tier:0,min:1,cls:"kindler"},sunwand:{slot:"weapon",type:"wand",name:"Sunshard Wand",dmg:[4,7],spd:1.48,vis:"wand",tier:1,min:7,cls:"kindler"},shortbow:{slot:"weapon",type:"bow",name:"Short Bow",dmg:[4,8],spd:1.25,vis:"bow",tier:0,min:1,cls:"nightjar"},longbow:{slot:"weapon",type:"bow",name:"Yew Longbow",dmg:[5,10],spd:1.2,vis:"bow",tier:1,min:5,cls:"nightjar"},duskbow:{slot:"weapon",type:"bow",name:"Dusk Recurve",dmg:[5,9],spd:1.35,vis:"bow",tier:2,min:9,cls:"nightjar"},buckler:{slot:"offhand",type:"shield",name:"Buckler",arm:6,vis:"shield",tier:0,min:1,cls:"warden",implicit:[["block",8]]},towershield:{slot:"offhand",type:"shield",name:"Wall Shield",arm:9,vis:"shield",tier:1,min:6,cls:"warden",implicit:[["block",12]]},focus:{slot:"offhand",type:"focus",name:"Coal Lantern",arm:1,vis:"lantern",tier:0,min:1,cls:"kindler",implicit:[["mp",10]]},sunfocus:{slot:"offhand",type:"focus",name:"Sunglass Lantern",arm:2,vis:"lantern",tier:1,min:6,cls:"kindler",implicit:[["mp",14],["mpRegen",10]]},quiver:{slot:"offhand",type:"quiver",name:"Quiver",arm:2,vis:"quiver",tier:0,min:1,cls:"nightjar",implicit:[["aspd",4]]},barbquiver:{slot:"offhand",type:"quiver",name:"Barbed Quiver",arm:3,vis:"quiver",tier:1,min:6,cls:"nightjar",implicit:[["aspd",5],["crit",2]]},cap:{slot:"helm",type:"cloth",name:"Hood",arm:2,vis:"hood",tier:0,min:1,implicit:[["mp",6]]},leatherhelm:{slot:"helm",type:"hide",name:"Hide Cowl",arm:4,vis:"cowl",tier:0,min:1,implicit:[["dodge",2]]},helm:{slot:"helm",type:"plate",name:"Kettle Helm",arm:6,vis:"helm",tier:0,min:1},greathelm:{slot:"helm",type:"plate",name:"Vigil Helm",arm:8,vis:"helm",tier:1,min:7},circlet:{slot:"helm",type:"cloth",name:"Ember Circlet",arm:3,vis:"circlet",tier:1,min:6,implicit:[["mp",12]]},robe:{slot:"chest",type:"cloth",name:"Sootcloth Robe",arm:4,vis:"robe",tier:0,min:1,implicit:[["mp",10]]},jerkin:{slot:"chest",type:"hide",name:"Hide Jerkin",arm:7,vis:"hide",tier:0,min:1,implicit:[["dodge",3]]},hauberk:{slot:"chest",type:"plate",name:"Ring Hauberk",arm:11,vis:"plate",tier:0,min:1},plate:{slot:"chest",type:"plate",name:"Wallguard Plate",arm:14,vis:"plate",tier:1,min:7},vestment:{slot:"chest",type:"cloth",name:"Abbey Vestment",arm:6,vis:"robe",tier:1,min:7,implicit:[["mp",18]]},stalker:{slot:"chest",type:"hide",name:"Stalker Coat",arm:9,vis:"hide",tier:1,min:6,implicit:[["dodge",5]]},wraps:{slot:"gloves",type:"cloth",name:"Wraps",arm:2,vis:"gloves",tier:0,min:1},gauntlets:{slot:"gloves",type:"plate",name:"Gauntlets",arm:5,vis:"gloves",tier:1,min:4},shoes:{slot:"boots",type:"cloth",name:"Road Shoes",arm:2,vis:"boots",tier:0,min:1},greaves:{slot:"boots",type:"plate",name:"Greaves",arm:5,vis:"boots",tier:1,min:4},ring:{slot:"ring",type:"jewel",name:"Ring",arm:0,vis:"ring",tier:0,min:2},amulet:{slot:"amulet",type:"jewel",name:"Amulet",arm:0,vis:"amulet",tier:0,min:3}},Q2=Object.keys(Fr),Oc={dmgPct:{v:[8,16],scale:"slow",slots:["weapon","ring","amulet","gloves"],pre:"Searing",fmt:"+#% damage"},flatDmg:{v:[1,3],scale:"lin",slots:["weapon","ring","gloves"],pre:"Jagged",fmt:"+# damage"},aspd:{v:[4,9],scale:"flat",slots:["weapon","gloves","ring"],suf:"of Haste",fmt:"+#% attack speed"},crit:{v:[2,5],scale:"flat",slots:["weapon","gloves","ring","amulet","helm"],suf:"of the Hawk",fmt:"+#% critical chance"},critDmg:{v:[12,25],scale:"slow",slots:["weapon","ring","amulet"],suf:"of Ruin",fmt:"+#% critical damage"},hp:{v:[8,16],scale:"lin",slots:["chest","helm","gloves","boots","offhand","ring","amulet"],pre:"Stout",fmt:"+# life"},mp:{v:[5,10],scale:"lin",slots:["helm","chest","ring","amulet","offhand"],pre:"Lucid",fmt:"+# spirit"},armor:{v:[3,6],scale:"lin",slots:["chest","helm","gloves","boots","offhand"],pre:"Warded",fmt:"+# armor"},regen:{v:[.6,1.2],scale:"lin",slots:["chest","helm","ring","amulet","boots"],suf:"of Mending",fmt:"+# life per second",dec:1},mpRegen:{v:[8,16],scale:"flat",slots:["helm","ring","amulet","offhand"],suf:"of Embers",fmt:"+#% spirit regeneration"},loh:{v:[1,2],scale:"lin",slots:["weapon","ring","gloves"],suf:"of the Leech",fmt:"+# life on hit"},move:{v:[5,9],scale:"flat",slots:["boots"],suf:"of the Hare",fmt:"+#% movement speed"},cdr:{v:[4,8],scale:"flat",slots:["helm","amulet","offhand"],suf:"of the Hourglass",fmt:"-#% skill cooldowns"},str:{v:[2,4],scale:"lin",slots:os,pre:"Mighty",fmt:"+# Might"},dex:{v:[2,4],scale:"lin",slots:os,pre:"Graceful",fmt:"+# Grace"},vit:{v:[2,4],scale:"lin",slots:os,pre:"Hale",fmt:"+# Vigor"},wil:{v:[2,4],scale:"lin",slots:os,pre:"Wilful",fmt:"+# Will"},dodge:{v:[2,4],scale:"flat",slots:["boots","chest","gloves"],suf:"of the Moth",fmt:"+#% dodge"},block:{v:[3,6],scale:"flat",slots:["offhand"],suf:"of the Wall",fmt:"+#% block chance"},thorns:{v:[2,4],scale:"lin",slots:["chest","offhand","helm"],pre:"Barbed",fmt:"# damage to attackers"},mf:{v:[6,14],scale:"flat",slots:["ring","amulet","helm","boots"],suf:"of Fortune",fmt:"+#% better loot"},gf:{v:[10,25],scale:"flat",slots:["ring","amulet","gloves","boots"],suf:"of Avarice",fmt:"+#% gold found"},aoe:{v:[6,12],scale:"flat",slots:["weapon","amulet","offhand"],suf:"of the Pyre",fmt:"+#% skill area"},skill:{v:[1,1],scale:"flat",slots:["weapon","helm","amulet","offhand"],suf:"of Mastery",fmt:"+# to {skill}"},mpk:{v:[1,3],scale:"slow",slots:["weapon","ring","amulet","helm"],suf:"of the Reaper",fmt:"+# spirit on kill"}},eM=Object.keys(Oc),Na={widowwail:{base:"longbow",name:"Widowwail",u:"Loose fires two extra arrows.",mods:[["dmgPct",22],["aspd",10],["dex",6]],min:5},lastcandle:{base:"pyrestaff",name:"The Last Candle",u:"Ember Bolt bursts on impact, burning everything nearby.",mods:[["dmgPct",24],["wil",6],["mp",20]],min:6},oathmaul:{base:"maul",name:"Oathkeeper's Bell",u:"Cleave strikes in a full circle and can stun.",mods:[["dmgPct",26],["str",6],["hp",30]],min:7},stormglass:{base:"sunwand",name:"Stormglass",u:"Ember Bolt forks to two more foes on impact.",mods:[["aspd",12],["crit",6],["wil",5]],min:7},gravecleaver:{base:"waraxe",name:"Gravecleaver",u:"Foes you kill burst, dealing 25% of their life to others nearby.",mods:[["dmgPct",22],["critDmg",30],["loh",3]],min:6},duskfang:{base:"duskbow",name:"Duskfang",u:"Arrows pass through foes and always crit marked targets.",mods:[["dmgPct",20],["crit",6],["critDmg",25]],min:9},gloamstriders:{base:"greaves",name:"Gloamstriders",u:"You leave a trail of fire where you walk.",mods:[["move",14],["dodge",5],["hp",24]],min:4},deadsuncrown:{base:"circlet",name:"Crown of the Dead Sun",u:"+1 to all skills.",mods:[["cdr",14],["mp",24],["wil",5],["str",5],["dex",5]],min:6},heartcoal:{base:"amulet",name:"Heartcoal",u:"When you are struck there is a 25% chance to release a nova of flame.",mods:[["hp",28],["regen",3],["dmgPct",12]],min:4},vowofashes:{base:"ring",name:"Vow of Ashes",u:"Below 40% life you deal 50% more damage and your hits heal you.",mods:[["dmgPct",14],["crit",5],["hp",16]],min:4},paleaegis:{base:"towershield",name:"Palewarden Aegis",u:"Blocked blows are returned threefold to the attacker.",mods:[["block",12],["armor",14],["hp",30],["thorns",6]],min:6},wallguard:{base:"plate",name:"The Unlit Vigil",u:"While you stand still you take 30% less damage.",mods:[["armor",16],["hp",40],["vit",6]],min:7},mothcoat:{base:"stalker",name:"Mothwing Coat",u:"Dodging a blow makes your next attack a critical hit.",mods:[["dodge",9],["dex",6],["hp",22],["move",6]],min:6},emberwraps:{base:"gauntlets",name:"Kindled Grasp",u:"Your basic attacks set foes alight.",mods:[["aspd",10],["dmgPct",12],["crit",4]],min:4}},tM=Object.keys(Na),sr=30,sd=["weapon","offhand","helm","chest","gloves","boots","ring","amulet"],rd=(t,e)=>Math.round((e==="ring"||e==="amulet"?90:e==="weapon"?70:50)*(1+t*.45)),Bc=[{id:"q1",title:"Beyond the Cinder Gate",text:"Go out through the north gate and put down 8 Husks in the Ashen Fields.",type:"kill",target:"husk",n:8,xp:80,gold:60,item:1},{id:"q2",title:"Break the Pack",text:"Packs follow leaders with names. Kill a pack leader.",type:"elite",n:1,xp:200,gold:120,item:2},{id:"q3",title:"The Weeping Bridge",text:"Follow the road north and wake the waystone at the Weeping Bridge.",type:"reach",target:"bridge",xp:300,gold:150,item:1},{id:"q4",title:"Witch-Hunt",text:"The Mire Witches raise what you kill. Burn 4 of them in the Drownwood.",type:"kill",target:"witch",n:4,xp:700,gold:250,item:2},{id:"q5",title:"The Abbey Doors",text:"Cross the Drownwood and wake the waystone at the Abbey doors.",type:"reach",target:"abbey",xp:900,gold:300,item:2},{id:"q6",title:"Silence the Bells",text:"Bell Chanters ward everything near them. Silence 4 in the Sunless Abbey.",type:"kill",target:"chanter",n:4,xp:1500,gold:400,item:2},{id:"q7",title:"Eat the Sun-Eater",text:"Oruun waits at the Eclipse Altar. Bring friends. When the light dies, run to the brazier that still burns.",type:"boss",xp:4e3,gold:1500,item:3}],Qn={quarter:{name:"Marrow",title:"Quartermaster",role:"vendor",lines:["Flasks, and coin for whatever you drag back. Nothing is wasted in Lasthearth.","If it glows, keep it. If it does not, I will melt it."]},gambler:{name:"Old Sable",title:"Ragpicker",role:"gamble",lines:["I find things out there. I do not look at them too closely. Neither should you, until you have paid.","Could be rags. Could be sunforged. That is the fun of it."]},keeper:{name:"Ione",title:"Hearthkeeper",role:"healer",lines:["Sit. Warm yourself. The Hearth has burned since the sun went out, and it will burn while one of us still feeds it.","Oruun ate the sun. Somewhere inside him it is still burning.","Forget what you have learned? The fire can do that, for a price."]},smith:{name:"Brannoch",title:"Bellfounder",role:"smith",lines:["Bring me a thing worth the coal and I will make it sing a different note.","Reforging keeps the metal and changes the song."]}};var Te={CLIFF:0,GRASS:1,ROAD:2,COBBLE:3,MUD:4,WATER:5,STONE:6,WALL:7,TREE:8,FENCE:9,BRIDGE:10,ARENA:11,DIRT:12,ROCK:13,GRAVE:14,PILLAR:15,HEARTH:16},Fa=[2,0,0,0,0,1,0,2,2,1,0,0,0,2,1,2,2],Xm=224,Ym=448,ad=90210,$m=112,ht={x0:86,x1:138,y0:384,y1:436,cx:112,cy:410},gn={x:112,y:30,r:15},an=267,un=150,Wo=46,as=98,od=null;function ld(){return od||(od=Zm(ad))}function Zm(t=ad){let e=Xm,n=Ym,i=new Uint8Array(e*n),s=mn(t),r=[],o=[],a=[],l=(E,C)=>C*e+E,c=(E,C)=>E>=0&&C>=0&&E<e&&C<n,h=(E,C,$)=>{c(E,C)&&(i[l(E,C)]=$)},f=(E,C)=>c(E,C)?i[l(E,C)]:Te.CLIFF,u=E=>gi((372-E)/40,0,1)*gi((E-112)/40,0,1),m=E=>$m+(Ho(E*.012,3.3,t)-.5)*2*30*u(E),x=E=>m(E)+(Ho(E*.045,9.1,t+5)-.5)*2*9*u(E),_=E=>E>=ht.y0-4?40:E>=an?Pc(46,64,gi((ht.y0-E)/30,0,1)):E>=un?58:E>=as?48:26,g=(E,C)=>E>=ht.x0&&E<=ht.x1&&C>=ht.y0&&C<=ht.y1?0:C>=an?1:C>un+1?2:C>=Wo+2?3:4;for(let E=0;E<n;E++){let C=m(E),$=_(E),te=x(E);for(let W=0;W<e;W++){let B=$+(Ei(W*.07,E*.07,t+1)-.5)*16;if(Math.abs(W+.5-C)>B||E<8||E>n-6||W<3||W>e-4){i[l(W,E)]=Te.CLIFF;continue}let xe=g(W,E),F=qt(W,E,t+2),Y=Math.abs(W+.5-te),K;if(xe<=1)K=Ei(W*.11,E*.11,t+3)>.6?Te.DIRT:Te.GRASS,Y<1.8&&E>=an?K=Te.ROAD:Y>4&&F<.011?K=Te.TREE:Y>3&&F>.996&&(K=Te.ROCK);else if(xe===2){K=Te.MUD;let Z=Ei(W*.075,E*.075,t+4),G=.02+.09*Ei(W*.05,E*.05,t+6);Y<1.6?K=Te.ROAD:Z>.665&&Y>5&&E<an-8&&E>un+6?K=Te.WATER:Y>3&&F<G?K=Te.TREE:Y>3&&F>.994?K=Te.ROCK:Z<.36&&(K=Te.GRASS)}else K=Ei(W*.1,E*.1,t+7)>.47?Te.STONE:Te.DIRT,Y<2.2?K=Te.STONE:Y>4&&F<.006?K=Te.TREE:Y>4&&F>.995&&(K=Te.ROCK);i[l(W,E)]=K}}let p=Math.round(x(an));for(let E=0;E<e;E++){let C=an+(Ho(E*.05,1.7,t+8)-.5)*7;for(let $=an-9;$<=an+9;$++)f(E,$)!==Te.CLIFF&&Math.abs($+.5-C)<3.4&&h(E,$,Te.WATER)}for(let E=an-9;E<=an+9;E++)for(let C=p-3;C<=p+3;C++){let $=f(C,E);$===Te.WATER?h(C,E,Te.BRIDGE):($===Te.TREE||$===Te.ROCK)&&h(C,E,Te.ROAD)}r.push({t:"bridge",x:p+.5,y:an+.5,r:0,s:1});let S=(E,C,$,te,W)=>{for(let B=C;B<=te;B++)for(let de=E;de<=$;de++)h(de,B,W)};S(ht.x0-6,ht.y0-2,ht.x1+6,ht.y1+6,Te.GRASS),S(ht.x0,ht.y0,ht.x1,ht.y1,Te.COBBLE);for(let E=ht.x0;E<=ht.x1;E++)h(E,ht.y0,Te.WALL),h(E,ht.y0+1,Te.WALL),h(E,ht.y1,Te.WALL),h(E,ht.y1-1,Te.WALL);for(let E=ht.y0;E<=ht.y1;E++)h(ht.x0,E,Te.WALL),h(ht.x0+1,E,Te.WALL),h(ht.x1,E,Te.WALL),h(ht.x1-1,E,Te.WALL);S(ht.x0-8,ht.y1+1,ht.x1+8,ht.y1+8,Te.CLIFF),S(109,ht.y0,115,ht.y0+1,Te.COBBLE);for(let E=ht.y0-14;E<ht.y0;E++)for(let C=110;C<=114;C++)h(C,E,Te.ROAD);r.push({t:"gatearch",x:112.5,y:ht.y0+1,r:0,s:1}),[[90,389,99,396],[125,389,134,396],[90,401,97,408],[127,401,134,408],[90,414,98,421],[126,414,134,421],[99,427,106,432],[118,427,125,432],[90,426,95,432],[129,426,134,432]].forEach(([E,C,$,te],W)=>{S(E,C,$,te,Te.WALL),r.push({t:"house",x:(E+$+1)/2,y:(C+te+1)/2,w:$-E+1,h:te-C+1,r:0,s:1,v:W})}),S(111,409,113,411,Te.HEARTH),r.push({t:"hearth",x:112.5,y:410.5,r:0,s:1}),o.push({x:112.5,y:410.5,c:16747066,r:26,i:3.2,h:3.2,k:"hearth"});let y=(E,C,$="torch")=>{r.push({t:$,x:E,y:C,r:0,s:1}),o.push({x:E,y:C,c:16752720,r:11,i:1.5,h:2.4,k:"torch"})};y(108.3,386.6),y(116.7,386.6),y(108.3,383.2),y(116.7,383.2),y(100.5,398.5),y(124.5,398.5),y(100.5,423.5),y(124.5,423.5),y(107.5,433.5),y(117.5,433.5),y(88.5,411.5),y(136.5,411.5),r.push({t:"stall",x:103.5,y:406.5,r:Math.PI/2,s:1,v:0}),r.push({t:"stall",x:121.5,y:406.5,r:-Math.PI/2,s:1,v:1}),r.push({t:"anvil",x:121.5,y:417.5,r:0,s:1}),r.push({t:"well",x:104.5,y:419.5,r:0,s:1}),h(104,419,Te.ROCK),h(121,417,Te.FENCE);for(let[E,C]of[[100.5,391.5],[101.5,392.6],[123.5,391.5],[98.6,410.5],[125.6,410.2],[116.5,426],[108.5,426.2]])r.push({t:s()<.5?"crate":"barrel",x:E,y:C,r:s()*6.28,s:.9+s()*.3});r.push({t:"banner",x:107.5,y:386.3,r:0,s:1}),r.push({t:"banner",x:117.5,y:386.3,r:0,s:1});let k=[{id:"quarter",x:104.5,y:405.5,f:.3},{id:"gambler",x:120.5,y:405.5,f:Math.PI-.3},{id:"keeper",x:112.5,y:414.2,f:-Math.PI/2},{id:"smith",x:120.5,y:418.6,f:Math.PI+.5}],R=Math.round(x(un));for(let E=0;E<e;E++)if(!(f(E,un)===Te.CLIFF&&f(E,un+1)===Te.CLIFF)){if(Math.abs(E-R)<=3){h(E,un,Te.STONE),h(E,un+1,Te.STONE);continue}h(E,un,Te.WALL),h(E,un+1,Te.WALL)}r.push({t:"gatearch",x:R+.5,y:un+1,r:0,s:1.15,v:1});for(let E=8;E<as;E++)for(let C=0;C<e;C++){let $=C>=103&&C<=121&&E>=Wo-1,te=Math.hypot(C+.5-gn.x,E+.5-gn.y)<gn.r+2.2;!$&&!te&&h(C,E,Te.CLIFF)}for(let E=Wo-1;E<as;E++){for(let C=103;C<=121;C++)h(C,E,C===103||C===121?Te.WALL:Te.STONE);if(E%6===2&&E<as-3&&E>Wo+2&&(h(106,E,Te.PILLAR),h(118,E,Te.PILLAR),r.push({t:"pillar",x:106.5,y:E+.5,r:0,s:1},{t:"pillar",x:118.5,y:E+.5,r:0,s:1})),E%12===5)for(let C of[108.5,116.5])r.push({t:"brazier",x:C,y:E+.5,r:0,s:.8,v:1}),o.push({x:C,y:E+.5,c:8369407,r:10,i:1.3,h:1.6,k:"cold"})}for(let E=97;E<=127;E++)f(E,as)===Te.CLIFF&&h(E,as,Te.STONE);for(let E=0;E<50;E++)for(let C=80;C<146;C++){let $=Math.hypot(C+.5-gn.x,E+.5-gn.y);$<gn.r?h(C,E,Te.ARENA):$<gn.r+2.2&&!(Math.abs(C+.5-gn.x)<3.5&&E>gn.y)?h(C,E,Te.WALL):$<gn.r+2.2&&h(C,E,Te.ARENA)}let I=[];for(let E=0;E<4;E++){let C=Math.PI/4+E*Math.PI/2;I.push({x:gn.x+Math.cos(C)*9.5,y:gn.y+Math.sin(C)*9.5})}r.push({t:"altar",x:gn.x,y:gn.y-11,r:0,s:1});let M=mn(t+99),d=E=>Fa[E]===0;for(let E=0;E<9;E++){let C=9+Math.floor(M()*8),$=8+Math.floor(M()*7),te=102+Math.floor(M()*36),W=m(te),B=M()<.5?-1:1,de=Math.round(W+B*(8+M()*26))-(B<0?C:0);if(Math.abs(de+C/2-x(te+$/2))<C/2+4)continue;let xe=!0;for(let F=te-1;F<=te+$+1&&xe;F++)for(let Y=de-1;Y<=de+C+1;Y++){let K=f(Y,F);if(K===Te.CLIFF||K===Te.WALL){xe=!1;break}}if(xe)if(E%3===0){for(let F=te;F<te+$;F+=3)for(let Y=de;Y<de+C;Y+=2)M()<.62&&d(f(Y,F))&&(h(Y,F,Te.GRAVE),r.push({t:"grave",x:Y+.5,y:F+.5,r:(M()-.5)*.5,s:.85+M()*.4,v:Math.floor(M()*3)}));r.push({t:"candles",x:de+C/2,y:te+$/2+.5,r:0,s:1}),o.push({x:de+C/2,y:te+$/2+.5,c:8825087,r:9,i:1.1,h:.8,k:"cold"})}else{for(let F=de;F<de+C;F++)for(let Y of[te,te+$-1])Math.abs(F-(de+C/2))>2&&M()<.72&&d(f(F,Y))&&h(F,Y,Te.WALL);for(let F=te;F<te+$;F++)for(let Y of[de,de+C-1])Math.abs(F-(te+$/2))>2&&M()<.72&&d(f(Y,F))&&h(Y,F,Te.WALL);for(let[F,Y]of[[de+2,te+2],[de+C-3,te+2],[de+2,te+$-3],[de+C-3,te+$-3]])d(f(F,Y))&&(h(F,Y,Te.PILLAR),r.push({t:M()<.5?"pillar":"brokenpillar",x:F+.5,y:Y+.5,r:M()*6.28,s:1}));M()<.7&&(r.push({t:"statue",x:de+C/2+.5,y:te+$/2+.5,r:M()*6.28,s:1}),h(Math.floor(de+C/2),Math.floor(te+$/2),Te.PILLAR))}}for(let E=0;E<9;E++){let C=282+Math.floor(M()*86),$=x(C),te=M()<.5?-1:1,W=Math.round($+te*(9+M()*34)),B=6+Math.floor(M()*4),de=5+Math.floor(M()*3),xe=!0;for(let F=C-1;F<=C+de&&xe;F++)for(let Y=W-1;Y<=W+B;Y++)if(f(Y,F)===Te.CLIFF||f(Y,F)===Te.ROAD){xe=!1;break}if(xe)if(E%2===0){for(let F=W;F<W+B;F++)for(let Y of[C,C+de-1])M()<.66&&Math.abs(F-W-B/2)>1&&h(F,Y,Te.WALL);for(let F=C;F<C+de;F++)for(let Y of[W,W+B-1])M()<.66&&h(Y,F,Te.WALL);r.push({t:"campfire",x:W+B/2,y:C+de/2,r:0,s:1}),o.push({x:W+B/2,y:C+de/2,c:16742960,r:10,i:1.5,h:.7,k:"fire"})}else{let F=M()<.5;for(let Y=0;Y<8+Math.floor(M()*8);Y++){let K=F?W+Y:W,Z=F?C:C+Y;M()<.8&&d(f(K,Z))&&h(K,Z,Te.FENCE)}r.push({t:"wagon",x:W+2.5,y:C+2.5,r:M()*6.28,s:1}),o.push({x:W+2.5,y:C+2.5,c:16738848,r:9,i:1.3,h:1,k:"fire"}),h(W+2,C+2,Te.FENCE)}}let b=[{id:"town",name:"Lasthearth",x:112.5,y:398.5,zone:0},{id:"bridge",name:"The Weeping Bridge",x:p+.5,y:an-12.5,zone:2},{id:"abbey",name:"The Abbey Doors",x:R+.5,y:un-6.5,zone:3},{id:"altar",name:"The Nave",x:112.5,y:as-6.5,zone:3}];for(let E of b){for(let C=-2;C<=2;C++)for(let $=-2;$<=2;$++){let te=Math.floor(E.x)+$,W=Math.floor(E.y)+C;Fa[f(te,W)]&&f(te,W)!==Te.CLIFF?h(te,W,E.zone===0?Te.COBBLE:Te.STONE):E.zone!==0&&f(te,W)!==Te.CLIFF&&Math.abs($)<2&&Math.abs(C)<2&&h(te,W,Te.STONE)}r.push({t:"waystone",x:E.x,y:E.y,r:0,s:1,id:E.id}),o.push({x:E.x,y:E.y,c:8380671,r:8,i:1.1,h:1.5,k:"way"})}for(let E=ht.y0-10;E>un+4;E-=21){if(Math.abs(E-an)<12)continue;let C=Math.round(x(E))+(Math.floor(E/21)%2?3:-3);Fa[f(C,E)]===0&&(h(C,E,Te.FENCE),r.push({t:"lantern",x:C+.5,y:E+.5,r:0,s:1}),o.push({x:C+.5,y:E+.5,c:16756832,r:10,i:1.2,h:2.6,k:"lantern"}))}for(let E of[an-8,an+8])for(let C of[p-3.5,p+4.5])r.push({t:"lantern",x:C,y:E+.5,r:0,s:1}),o.push({x:C,y:E+.5,c:16756832,r:9,i:1.2,h:2.6,k:"lantern"});for(let E=0;E<70;E++){let C=un+6+Math.floor(M()*(an-un-16)),$=Math.round(m(C)+(M()-.5)*100);f($,C)!==Te.MUD&&f($,C)!==Te.GRASS||(r.push({t:"mushroom",x:$+.5,y:C+.5,r:M()*6.28,s:.7+M()*.8}),E%2===0&&o.push({x:$+.5,y:C+.5,c:4194240,r:7,i:.9,h:.5,k:"shroom"}))}let N=new Uint8Array(e*n);for(let E=0;E<n;E++)for(let C=0;C<e;C++){let $=i[l(C,E)];N[l(C,E)]=Fa[$];let te=qt(C,E,t+11),W=qt(C,E,t+12),B=g(C,E);$===Te.TREE?r.push({t:B===2?"swamptree":B>=3?"deadpine":"deadtree",x:C+.5,y:E+.5,r:te*6.28,s:.8+W*.6,v:Math.floor(te*4)}):$===Te.ROCK&&!(C===104&&E===419)?r.push({t:"rock",x:C+.5,y:E+.5,r:te*6.28,s:.7+W*.7,v:Math.floor(te*3)}):($===Te.GRASS||$===Te.DIRT)&&B===1&&te>.985?r.push({t:W<.3?"bones":W<.6?"stump":"deadbush",x:C+.5,y:E+.5,r:W*6.28,s:.8+W*.5}):($===Te.MUD||$===Te.GRASS)&&B===2&&te>.975?r.push({t:W<.6?"reeds":"deadbush",x:C+.5,y:E+.5,r:W*6.28,s:.8+W*.6}):($===Te.STONE||$===Te.DIRT)&&B===3&&te>.988&&r.push({t:W<.5?"bones":"rubble",x:C+.5,y:E+.5,r:W*6.28,s:.8+W*.5})}let X=new Uint8Array(e*n),J={x:112.5,y:403.5};{let E=[l(Math.floor(J.x),Math.floor(J.y))];for(X[E[0]]=1;E.length;){let C=E.pop(),$=C%e,te=C/e|0;for(let[W,B]of[[1,0],[-1,0],[0,1],[0,-1]]){let de=$+W,xe=te+B;if(!c(de,xe))continue;let F=l(de,xe);X[F]||N[F]||(X[F]=1,E.push(F))}}}let ie=(E,C)=>{for(let $=-1;$<=1;$++)for(let te=-1;te<=1;te++)if(!c(E+te,C+$)||!X[l(E+te,C+$)])return!1;return!0},ae=mn(t+7),V=E=>{let C=0;for(let te of E)C+=te[1];let $=ae()*C;for(let te of E)if($-=te[1],$<=0)return te[0];return E[0][0]},he=[[1,an+8,ht.y0-17],[2,un+8,an-20],[3,as+4,un-12]];for(let[E,C,$]of he){let te=Tn[E],W=E===1?13:14;for(let B=C;B<$;B+=W)for(let de=20;de<e-20;de+=W){let xe=0,F=0,Y=!1;for(let Ie=0;Ie<6&&!Y;Ie++)if(xe=Math.floor(de+ae()*W),F=Math.floor(B+ae()*W),Y=c(xe,F)&&ie(xe,F)&&g(xe,F)===E,Y)for(let Fe of b)Math.hypot(xe-Fe.x,F-Fe.y)<12&&(Y=!1);if(!Y)continue;let K=gi(($-F)/($-C),0,1),Z=Math.round(Pc(te.lvl[0],te.lvl[1],K)+(ae()-.5)*.9);Z=gi(Z,te.lvl[0],te.lvl[1]);let G=E===1&&F>ht.y0-46;if(G&&ae()<.35)continue;let re=!G&&ae()<.24,U=G?ae()<.75?"husk":"hound":V(te.table);re&&(U==="bloat"||U==="rootling"||U==="eye")&&(U=E===1?"husk":E===2?"brute":"knight");let me=!G&&ae()<.45?V(te.table):null,ee=G?2+Math.floor(ae()*2):U==="rootling"?7+Math.floor(ae()*4):U==="brute"||U==="eye"?1+Math.floor(ae()*2):U==="witch"||U==="chanter"?1:3+Math.floor(ae()*3),Se=[];if(re){Se.push([U,2]);let Ie=U==="brute"?"thorn":U;for(let Fe=0;Fe<3+Math.floor(ae()*2);Fe++)Se.push([Ie,1])}else{for(let Ie=0;Ie<ee;Ie++)Se.push([U,0]);if(U==="witch"||U==="chanter"){let Ie=E===2?"thorn":"knight";for(let Fe=0;Fe<3;Fe++)Se.push([Fe<2?Ie:E===2?"hound":"husk",0])}else if(me&&me!==U){let Ie=me==="rootling"?4:me==="brute"||me==="eye"||me==="witch"||me==="chanter"?1:2;for(let Fe=0;Fe<Ie;Fe++)Se.push([me,0])}}a.push({x:xe+.5,y:F+.5,zone:E,lvl:Z,elite:re,mobs:Se})}}a.push({x:112.5,y:84.5,zone:3,lvl:12,elite:!1,mobs:[["knight",0],["knight",0],["knight",0],["chanter",0]]}),a.push({x:112.5,y:70.5,zone:3,lvl:12,elite:!0,mobs:[["knight",2],["wraith",1],["wraith",1],["knight",1]]}),a.push({x:112.5,y:58.5,zone:3,lvl:12,elite:!1,mobs:[["eye",0],["eye",0],["wraith",0],["wraith",0],["wraith",0]]});let ne=[];for(let E=ht.y0+14;E>=Wo;E-=4)ne.push([E>ht.y0-14||E<as+6?112.5:Math.round(x(E))+.5,E+.5]);return{W:e,H:n,seed:t,tiles:i,solid:N,props:r,lights:o,camps:a,road:ne,pois:{spawn:J,hearth:{x:112.5,y:410.5},gate:{x:112.5,y:ht.y0+1},outside:{x:112.5,y:ht.y0-8},waypoints:b,npcs:k,arena:gn,braziers:I,bossSpawn:{x:gn.x,y:gn.y-4},bridge:{x:p+.5,y:an+.5},abbeyGate:{x:R+.5,y:un+.5}},zoneAt:g,roadX:x,reach:X,tileAt:(E,C)=>f(Math.floor(E),Math.floor(C)),inTown:(E,C)=>E>=ht.x0&&E<=ht.x1+1&&C>=ht.y0&&C<=ht.y1+1}}function zc(){let t=new Map;return{world:ld(),now:0,dt:0,connected:!1,joined:!1,realm:"main",film:!1,myId:0,me:null,entities:new Map,projectiles:new Map,char:null,inv:null,cds:{},party:null,partyPos:new Map,invites:[],trade:null,tradeReqs:[],chatLog:[],zone:0,dead:!1,boss:null,ping:0,mouse:{x:0,y:0,wx:0,wy:0,hover:0,down:!1},cam:{zoom:1,shake:0,lookX:0,lookY:0,yaw:0},settings:{sfx:.8,music:.5,shake:!0},on(n,i){let s=t.get(n);return s||t.set(n,s=[]),s.push(i),i},off(n,i){let s=t.get(n);if(s){let r=s.indexOf(i);r>=0&&s.splice(r,1)}},emit(n,i,s,r,o){let a=t.get(n);if(a)for(let l=0;l<a.length;l++)try{a[l](i,s,r,o)}catch(c){console.error("listener",n,c)}},send(n){},act:{}}}var ei=zc();typeof window<"u"&&(window.G=ei);function Km(t){let e=Oc[t[0]];if(!e)return t[0]+" "+t[1];let n=e.dec?(+t[1]).toFixed(e.dec):Math.round(t[1]),i=e.fmt.replace("#",n);return t[0]==="skill"&&(i=i.replace("{skill}",zt[t[2]]?zt[t[2]].name:"a skill")),i}function cd(t){let e=Fr[t.base]||{},n=[];n.push({t:t.name,c:"name r"+t.rar}),n.push({t:Vo[t.rar]+" "+(e.name&&t.rar>0&&t.name!==e.name?e.name:ir[t.slot]),c:"sub"}),t.dmg&&(n.push({t:`${t.dmg[0]}\u2013${t.dmg[1]} damage`,c:"base"}),n.push({t:`${(+t.spd).toFixed(2)} attacks per second`,c:"base"})),t.arm&&n.push({t:`${t.arm} armor`,c:"base"});for(let i of t.mods||[])n.push({t:Km(i),c:"mod"});return t.u&&Na[t.u]&&n.push({t:Na[t.u].u,c:"uniq"}),t.cls&&n.push({t:pt[t.cls].name+" only",c:"req"}),n.push({t:`Requires level ${t.req}  \xB7  item level ${t.ilvl}`,c:"req"}),n.push({t:`Sells for ${t.val} gold`,c:"val"}),n}function Jm(t){return t.dmg?(t.dmg[0]+t.dmg[1])/2*t.spd:0}function ls(t,e){if(!t)return 0;if(t.cls&&e&&t.cls!==e)return-1;let n=Jm(t)*6+(t.arm||0)*1.5+t.rar*4,i=e?pt[e].primary:null;for(let s of t.mods||[]){let r=s[0],o=s[1];r==="dmgPct"?n+=o*1.2:r==="flatDmg"?n+=o*5:r==="aspd"?n+=o*1.1:r==="crit"?n+=o*1.6:r==="critDmg"?n+=o*.4:r==="hp"?n+=o*.5:r==="armor"?n+=o*1.2:r===i?n+=o*2.2:r==="vit"?n+=o*1.6:r==="move"||r==="cdr"?n+=o*1.2:r==="skill"?n+=12:n+=o*.4}return t.u&&(n+=40),n}function Hc(t){let e=i=>t[i],n=i=>e(i)?Fr[e(i).base]:null;return[n("weapon")?n("weapon").vis:"",n("weapon")?n("weapon").tier:0,e("weapon")?e("weapon").rar:0,n("helm")?n("helm").vis:"",e("helm")?e("helm").rar:0,n("chest")?n("chest").vis:"",n("chest")?n("chest").tier:0,e("chest")?e("chest").rar:0,n("offhand")?n("offhand").vis:"",e("offhand")?e("offhand").rar:0,e("boots")&&e("boots").u==="gloamstriders"?1:0]}var Go=.05,Qm=2.2,Oa=t=>Math.round(t*100)/100;function eg(){let t=new Map;return{getItem:e=>t.has(e)?t.get(e):null,setItem:(e,n)=>{t.set(e,String(n))}}}function tg(){try{if(typeof localStorage<"u")return localStorage.getItem("lh_chars"),localStorage}catch{}return eg()}function ng(t){let e=new Uint8Array(t);if(globalThis.crypto&&globalThis.crypto.getRandomValues)globalThis.crypto.getRandomValues(e);else for(let i=0;i<t;i++)e[i]=Math.floor(Math.random()*256);let n="";for(let i=0;i<t;i++)n+=e[i].toString(16).padStart(2,"0");return n}function Vc(t,e,n){let i=e-t;for(;i>Math.PI;)i-=2*Math.PI;for(;i<-Math.PI;)i+=2*Math.PI;return t+i*n}function Ba(t,e={}){let n=e.WebSocketImpl||globalThis.WebSocket,i=e.storage||tg(),s=e.clock||(()=>performance.now()/1e3),r=t.world,o={connectFails:0,drops:0,rejects:0,badMsgs:0,snaps:0,hardSnaps:0,sent:0},a=e.url||"",l=null,c=!1,h=0,f=null,u=null,m=null,x=0,_=0,g=new Map,p=0,S=null,A=4,y=100,k=0,R=0,I=0,M=0,d={x:0,y:0,path:null,pi:0,dash:null,pending:null,dx:0,dy:0,speed:6.2,lockUntil:0,moveLock:!1,acc:0,debtX:0,debtY:0,bias:.02,graceUntil:0,lastTp:-9,timers:[],hist:[],st:0,ready:!1,chanUntil:0,chanMul:1},b={x:0,y:0,path:null,pi:0,dash:null},N={dx:0,dy:0,left:0,speed:0};function X(v,w){d.x=d.dx=v,d.y=d.dy=w,d.path=null,d.pi=0,d.dash=null,d.pending=null,d.debtX=d.debtY=0,d.timers.length=0,d.hist.length=0,d.acc=0,d.lockUntil=0,d.ready=!0}function J(v,w){let D=d.hist;for(let P=0;P<D.length;P++)D[P].x+=v,D[P].y+=w}function ie(v){let w=d.hist,D=w.length;if(!D)return[d.dx,d.dy,0,0];if(v<=w[0].t)return[w[0].x,w[0].y,0,0];if(v>=w[D-1].t)return[w[D-1].x,w[D-1].y,0,0];let P=0,z=D-1;for(;z-P>1;){let ke=P+z>>1;w[ke].t<=v?P=ke:z=ke}let se=w[P],j=w[z];if(j.jump)return[se.x,se.y,0,0];let ce=j.t-se.t,_e=ce>1e-6?(v-se.t)/ce:0;return[se.x+(j.x-se.x)*_e,se.y+(j.y-se.y)*_e,ce>1e-6?(j.x-se.x)/ce:0,ce>1e-6?(j.y-se.y)/ce:0]}function ae(v){return!(d.st&(Ze.DEAD|Ze.STUN|Ze.ROOT|Ze.DOWNED)||v<d.lockUntil&&!d.moveLock)}function V(v){return d.speed}function he(v){let w=d.timers;for(let D=0;D<w.length;D++)if(w[D].t<=v){let P=w[D].fn;w.splice(D,1),D--,P()}}function ne(v){if(he(v+Go*.5),d.st&(Ze.DEAD|Ze.DOWNED)){d.path=null,d.pending=null,d.dash=null;return}if(d.dash){Dc(r,d,Go,.4);return}ae(v)&&(d.pending&&(d.path=d.pending,d.pi=0,d.pending=null),d.path&&Lc(r,d,V(v),Go,.4))}function we(v,w){b.x=d.x,b.y=d.y,b.path=d.path,b.pi=d.pi,b.dash=null,w>1e-5&&(d.st&(Ze.DEAD|Ze.DOWNED)||(d.dash?(N.dx=d.dash.dx,N.dy=d.dash.dy,N.left=d.dash.left,N.speed=d.dash.speed,b.dash=N,Dc(r,b,w,.4)):ae(v)&&(!b.path&&d.pending&&(b.path=d.pending,b.pi=0),b.path&&Lc(r,b,V(v),w,.4)))),d.dx=b.x,d.dy=b.y}function E(v){let w=Math.hypot(d.debtX,d.debtY);if(w<1e-4)return;let D=w<.02?1:1-Math.exp(-v*d.debtGain),P=d.debtX*D,z=d.debtY*D;if(Hn(r,d.x+P,d.y+z,.4))if(!Hn(r,d.x+P,d.y,.4))z=0;else if(!Hn(r,d.x,d.y+z,.4))P=0;else{d.debtX=d.debtY=0;return}d.x+=P,d.y+=z,d.debtX-=d.debtX*D,d.debtY-=d.debtY*D,J(P,z)}function C(){d.ready&&(d.dash&&b.dash?d.dash.left=N.left:d.dash&&d.acc>0&&(b.dash||(d.dash=null)),b.path===d.path&&d.path?d.pi=b.pi:d.path&&!b.path&&d.acc>0&&(d.path=null,d.pi=0),d.x=d.dx,d.y=d.dy,d.acc=0)}function $(v,w,D){let P=v-d.x,z=w-d.y;d.x=v,d.y=w,d.dx+=P,d.dy+=z,d.debtX=d.debtY=0,d.dash=null,D||(d.path=null,d.pending=null),d.hist.length=0}function te(v,w){let D=t.me;if(!D||!d.ready)return;let P=d.dx,z=d.dy;E(w),d.acc+=w;let se=0;for(;d.acc>=Go;)if(ne(v-d.acc),d.acc-=Go,++se>32){d.acc=0;break}we(v,d.acc);let j=d.hist,ce=Math.hypot(d.dx-P,d.dy-z)>2.2;for(j.push({t:v,x:d.dx,y:d.dy,jump:ce});j.length>2&&j[0].t<v-Qm;)j.shift();if(D.x=d.dx,D.y=d.dy,w>1e-4&&!ce){let _e=(d.dx-P)/w,ke=(d.dy-z)/w;D.vx=_e,D.vy=ke;let Ue=Math.hypot(_e,ke);D.moving=Ue>.5,Ue>1&&!(D.act&&v-D.act.t0<D.act.dur)&&(D.f=Vc(D.f||0,Math.atan2(ke,_e),Math.min(1,w*16)))}else w>1e-4&&(D.vx=0,D.vy=0)}function W(v,w,D){let P=v[0],z=v[1],se=v[5],j=v[6];d.speed=v[7]||6.2,d.st=v[4]|0;let ce=v[8]||0;if(!d.ready){X(P,z);return}let _e=p/1e3;ce<=0&&d.lockUntil>w&&w-M>_e+.2?d.lockUntil=w:ce>0&&d.lockUntil<w&&w-M>_e+.2&&(d.lockUntil=w+Math.max(0,ce/1e3-_e*.5));for(let Be of g.keys())if(Be<se-8)g.delete(Be);else break;let ke,Ue=g.get(se);Ue!==void 0&&j<1500?ke=Ue+j/1e3+d.bias:ke=w-_e-.03,ke>w&&(ke=w);let q=ie(ke),Pe=P-q[0],pe=z-q[1],be=Math.hypot(Pe,pe);if(D){be>.6&&($(P,z,!1),o.hardSnaps++),d.graceUntil=w+.25;return}if(w<d.graceUntil){be>9&&($(P,z,!1),o.hardSnaps++);return}if(be>3){o.hardSnaps++;let Be=d.x+Pe,st=d.y+pe;Hn(r,Be,st,.4)?$(P,z,!1):(d.x=Be,d.y=st,d.debtX=d.debtY=0,J(Pe,pe));return}let He=Math.hypot(q[2],q[3]);if(d.debtGain=12,He>1.5){let Be=q[2]/He,st=q[3]/He,Et=Pe*Be+pe*st,vt=Pe-Et*Be,gt=pe-Et*st;d.bias=gi(d.bias+gi(Et/He,-.05,.05)*.04,-.06,.14);let Ot=.22,Yt=Math.abs(Et)<=Ot?0:Et-Math.sign(Et)*Ot;d.debtX=vt+Be*Yt*.5,d.debtY=gt+st*Yt*.5,d.debtGain=8}else be<.04?d.debtX=d.debtY=0:(d.debtX=Pe,d.debtY=pe)}function B(v){if(l&&l.readyState===1)try{return l.send(JSON.stringify(v)),o.sent++,!0}catch{}return!1}t.send=B;function de(){if(f||c)return;let v=Math.min(5e3,400*Math.pow(1.8,h++));f=setTimeout(()=>{f=null,xe()},v)}function xe(){if(l||c)return;let v;try{v=new n(a)}catch{o.connectFails++,de();return}l=v;let w=!1;v.onopen=()=>{l===v&&(w=!0,t.connected=!0,h=0,t.emit("connected"),m&&(x=0,B(["hello",m])),u&&clearInterval(u),u=setInterval(F,2e3),F())},v.onmessage=D=>{if(l!==v)return;let P;try{P=JSON.parse(typeof D.data=="string"?D.data:String(D.data))}catch{o.badMsgs++;return}if(!Array.isArray(P)){o.badMsgs++;return}try{ue(P)}catch(z){o.badMsgs++,e.onError?e.onError(z,P):console.error("net handle",P&&P[0],z)}},v.onerror=()=>{},v.onclose=()=>{if(l!==v)return;l=null,u&&(clearInterval(u),u=null);let D=t.joined;t.connected=!1,t.joined=!1,w?c||o.drops++:o.connectFails++,t.emit("disconnected",D),c||de()}}function F(){B(["ping",Math.round(s()*1e3)])}function Y(){if(c=!0,f&&(clearTimeout(f),f=null),u&&(clearInterval(u),u=null),l)try{l.close()}catch{}}function K(){try{let v=JSON.parse(i.getItem("lh_chars")||"[]");return Array.isArray(v)?v:[]}catch{return[]}}function Z(v){try{i.setItem("lh_chars",JSON.stringify(v.slice(0,12)))}catch{}}function G(v,w){let D=K(),P=String(v).toLowerCase(),z=D.find(se=>se&&String(se.name).toLowerCase()===P);return z||(z={name:v,cls:w,token:ng(16),level:1},D.unshift(z),Z(D)),z.token}function re(v){let w=K(),D=String(v.name).toLowerCase(),P=w.findIndex(se=>se&&String(se.name).toLowerCase()===D);if(P<0)return;let z=w[P];z.name=v.name,z.cls=v.cls,z.level=v.level,w.splice(P,1),w.unshift(z),Z(w)}function U(v){let w=String(v).toLowerCase();Z(K().filter(D=>D&&String(D.name).toLowerCase()!==w))}function me(){for(let v of t.entities.values())t.emit("remove",v);t.entities.clear(),t.projectiles.clear(),t.me=null,t.boss=null,t.partyPos.clear(),d.ready=!1,k=0,S=null}function ee(v,w,D){let P=t.entities.get(v.id);if(P){let z=P.x,se=P.y,j=P.f;return Object.assign(P,v),P.id===t.myId?(P.x=z,P.y=se,P.f=j):Se(P,w,v.x,v.y,v.f||0),P.dead=!!(P.st&Ze.DEAD),P}return P=v,P.f=P.f||0,P.vx=0,P.vy=0,P.moving=!1,P.act=null,P.hitT=-9,P.hitDir=0,P.dead=!!(P.st&Ze.DEAD),P.deadT=P.dead?D-5:0,P.born=D,P._buf=[{t:w,x:P.x,y:P.y,f:P.f}],t.entities.set(P.id,P),P.id===t.myId&&(t.me=P,P.me=!0,Ie()),P.k==="m"&&P.el===3&&(t.boss={id:P.id,hp:P.hp,mhp:P.mhp,phase:t.boss&&t.boss.phase||1,name:P.n||(Rt[P.t]?Rt[P.t].name:"Boss")}),t.emit("add",P),P}function Se(v,w,D,P,z){let se=v._buf,j=se[se.length-1];j&&w-j.t>80&&se.push({t:w-50,x:j.x,y:j.y,f:j.f}),se.push({t:w,x:D,y:P,f:z}),se.length>40&&se.splice(0,se.length-40)}function Ie(){let v=t.me,w=t.char;!v||!w||(v.l=w.level,w.stats&&(v.mhp=w.stats.hp,v.mmp=w.stats.mp))}function Fe(v){if(S===null)return;let w=v*1e3+S-y,D=k;for(let P of t.entities.values()){if(P.me)continue;let z=P._buf;if(!z||!z.length)continue;for(;z.length>2&&z[1].t<=w;)z.shift();let se=z[0],j=se.x,ce=se.y,_e=se.f,ke=0,Ue=0;if(z.length>=2){let q=z[1],Pe=q.t-se.t;if(!(w<=se.t))if(w<q.t){let pe=(w-se.t)/Pe;j=se.x+(q.x-se.x)*pe,ce=se.y+(q.y-se.y)*pe,_e=Vc(se.f,q.f,pe),ke=(q.x-se.x)/Pe*1e3,Ue=(q.y-se.y)/Pe*1e3}else{j=q.x,ce=q.y,_e=q.f;let pe=w-q.t;D<=q.t+1&&pe<100&&Pe<=110&&(ke=(q.x-se.x)/Pe*1e3,Ue=(q.y-se.y)/Pe*1e3,j+=ke*pe/1e3,ce+=Ue*pe/1e3)}}P.x=j,P.y=ce,P.f=_e,P.vx=ke,P.vy=Ue,P.moving=ke*ke+Ue*Ue>.2}}function ze(v,w){for(let D of t.projectiles.values()){let P=w;if(D.lead>0){let z=Math.min(D.lead,w*.6);D.lead-=z,P+=z}if(D.homing){let z=t.entities.get(D.homing);if(z&&!z.dead){let se=Math.hypot(D.vx,D.vy)||1,j=z.x-D.x,ce=z.y-D.y,_e=Math.hypot(j,ce)||1,ke=Math.atan2(ce,j),Ue=Math.atan2(D.vy,D.vx),q=Vc(Ue,ke,Math.min(1,P*(D.turn||2.2)));D.vx=Math.cos(q)*se,D.vy=Math.sin(q)*se}}D.x+=D.vx*P,D.y+=D.vy*P,v>D.die&&t.projectiles.delete(D.id)}}function O(v,w,D){switch(v[0]){case"cast":{let z=t.entities.get(v[1]);if(z){if(z.me&&z.act&&z.act.key===v[2]&&D-z.act.t0<.7)break;z.act={type:"cast",key:v[2],t0:D,dur:v[6]||.4,dir:v[3],tx:v[4],ty:v[5]}}break}case"matk":{let z=t.entities.get(v[1]);z&&(z.act={type:"matk",key:v[2],t0:D,dur:v[6]||.4,dir:v[3],tx:v[4],ty:v[5]});break}case"hit":{let z=t.entities.get(v[1]);if(z&&v[2]>0&&!(v[3]&(ft.HEAL|ft.DODGE|ft.MANA))){z.hitT=D;let se=t.entities.get(v[4]);se&&(z.hitDir=Math.atan2(z.y-se.y,z.x-se.x))}break}case"die":{let z=t.entities.get(v[1]);z&&!z.dead&&(z.dead=!0,z.deadT=D,z.st|=Ze.DEAD);break}case"rez":{let z=t.entities.get(v[1]);z&&(z.dead=!1,z.st&=~Ze.DEAD);break}case"lvl":{let z=t.entities.get(v[1]);z&&(z.l=v[2]);break}case"look":{let z=t.entities.get(v[1]);z&&Array.isArray(v[2])&&(z.look=v[2]);break}case"proj":{let z=Math.min(.12,p/2e3);t.projectiles.set(v[1],{id:v[1],kind:v[2],x:v[3],y:v[4],vx:v[5],vy:v[6],ttl:v[7],owner:v[8],homing:v[9]||0,born:D,die:D+(v[7]||2)+.25,lead:z});break}case"pend":t.projectiles.delete(v[1]);break;case"tp":{let z=t.entities.get(v[1]);z&&!z.me&&(z._buf=[{t:w,x:v[4],y:v[5],f:z.f}],z.x=v[4],z.y=v[5]);break}case"boss":{v[1]==="phase"&&t.boss?t.boss.phase=v[2]:v[1]==="reset"&&t.boss&&(t.boss.phase=1);break}default:break}t.emit("ev",v)}function T(v){let w=s(),D=v[1],P=v[2],z=v[3]||[],se=v[4]||[],j=v[5]||[],ce=v[6]||[];o.snaps++;let _e=D-w*1e3;if(S===null)S=_e;else{let Ue=_e-S;A+=(Math.abs(Ue)-A)*.05,S+=Ue*(Ue>0?.25:.03)}y+=(gi(75+A*2.5,85,260)-y)*.1,k=D;for(let Ue=0;Ue<z.length;Ue++)ee(z[Ue],D,w);if(P&&!t.me&&t.myId){let Ue=t.char||{};ee({id:t.myId,k:"p",n:Ue.name||"",c:Ue.cls||"warden",l:Ue.level||1,x:P[0],y:P[1],f:0,hp:P[2],mhp:Ue.stats&&Ue.stats.hp||P[2],st:P[4],pid:0,look:t.inv?Hc(t.inv.equip||{}):[]},D,w)}for(let Ue=0;Ue<se.length;Ue++){let q=se[Ue],Pe=t.entities.get(q[0]);if(!Pe||Pe.me)continue;Pe.hp=q[4];let pe=q[5]|0;pe&Ze.DEAD&&!Pe.dead?(Pe.dead=!0,Pe.deadT=w):!(pe&Ze.DEAD)&&Pe.dead&&(Pe.dead=!1),Pe.st=pe,Pe.me||Se(Pe,D,q[1],q[2],q[3])}let ke=!1;for(let Ue=0;Ue<ce.length;Ue++){let q=ce[Ue];q[0]==="tp"&&q[1]===t.myId&&(w-d.lastTp<1.2&&Math.hypot(d.dx-q[4],d.dy-q[5])<4||(ke=!0)),O(q,D,w)}if(P&&t.me){let Ue=t.me,q=t.dead;Ue.hp=P[2],Ue.mp=P[3],Ue.st=P[4]|0,Ue.speed=P[7],Ue.lock=P[8];let Pe=!!(Ue.st&(Ze.DEAD|Ze.DOWNED));Ue.dead=Pe,W(P,w,ke),Pe!==q&&(t.dead=Pe,Pe?(Ue.deadT=w,t.emit("dead")):t.emit("alive"))}for(let Ue=0;Ue<j.length;Ue++){let q=t.entities.get(j[Ue]);q&&(t.entities.delete(j[Ue]),t.boss&&t.boss.id===q.id&&(t.boss=null),t.emit("remove",q))}}function ue(v){switch(v[0]){case"snap":T(v);break;case"welcome":{let w=v[1]||{};me(),t.myId=w.id,t.realm=w.realm||"main",t.char=w.char||null,t.inv=w.inv||null,t.party=null,t.trade=null,t.invites.length=0,t.tradeReqs.length=0,t.dead=!1,t.cds={},t.joined=!0,x=0,t.char&&re(t.char),t.emit("join"),t.emit("char"),t.emit("inv");break}case"reject":{o.rejects++;let w=v[1]||"refused";if(t.joined){c=!0,t.emit("reject",w),t.emit("sys",String(w),"warn");break}if(m&&m._auto&&x<4){x++,setTimeout(()=>{m&&!t.joined&&B(["hello",m])},700),o.rejects--;break}t.emit("reject",w),t.emit("sys",String(w),"warn");break}case"char":{let w=t.char;t.char=v[1],Ie(),w&&t.char&&w.level!==t.char.level&&re(t.char),t.emit("char"),w&&t.char&&t.char.level>w.level&&w.name===t.char.name&&t.emit("levelup",t.char.level);break}case"gx":{let w=t.char;w&&(w.xp=v[1],w.gold=v[2],w.flasks=v[3],t.emit("char"));break}case"inv":{if(t.inv=v[1],t.me&&t.inv&&t.inv.equip){let w=Hc(t.inv.equip);(!t.me.look||w.join()!==t.me.look.join())&&(t.me.look=w,t.emit("ev",["look",t.myId,w]))}t.emit("inv");break}case"cd":{let w=s(),D=(v[2]||0)/1e3;t.cds[v[1]]={end:w+D-Math.min(.1,p/2e3),dur:D},t.emit("cd",v[1]);break}case"chat":{let w=v[1]||{};w.t=s(),t.chatLog.push(w),t.chatLog.length>200&&t.chatLog.splice(0,t.chatLog.length-200),t.emit("chat",w);break}case"sys":t.emit("sys",v[1],v[2]||"info");break;case"party":{t.party=v[1]||null,t.party?t.invites.length=0:t.partyPos.clear(),t.emit("party");break}case"pinv":{t.invites.some(w=>w.id===v[1])||t.invites.push({id:v[1],name:v[2]}),t.emit("pinv",v[1],v[2]);break}case"pm":{let w=new Set;for(let D of v[1]||[])w.add(D[0]),t.partyPos.set(D[0],{x:D[1],y:D[2],hp:D[3],mhp:D[4],lvl:D[5],zone:D[6]});for(let D of[...t.partyPos.keys()])w.has(D)||t.partyPos.delete(D);break}case"trade":{t.trade=v[1]||null,t.trade&&(t.tradeReqs.length=0),t.emit("trade");break}case"treq":{t.tradeReqs.some(w=>w.id===v[1])||t.tradeReqs.push({id:v[1],name:v[2]}),t.emit("treq",v[1],v[2]);break}case"dialog":t.emit("dialog",v[1],v[2]);break;case"inspect":t.emit("inspect",v[1]);break;case"pong":{let w=s()*1e3-v[1];w>=0&&w<5e3&&(p=p?p+(w-p)*.3:w,t.ping=Math.round(p));break}case"film":t.emit("film",v[1],v[2]);break;default:break}}let fe=t.act;fe.join=(v,w,D)=>{v=String(v||"").trim(),m=Object.assign({name:v,cls:w,token:D&&D.token||G(v,w)},D||{}),Object.defineProperty(m,"_auto",{value:!1,writable:!0,enumerable:!1}),c=!1,l&&l.readyState===1?B(["hello",m]):xe();let P=t.on("join",()=>{m._auto=!0,t.off("join",P)})},fe.knownChars=K,fe.forgetChar=U;function Ce(v,w){let D=[],P=[];for(let z=0;z<v.length&&z<16;z++){let se=Oa(v[z][0]),j=Oa(v[z][1]);D.push(se,j),P.push([se,j])}_++,g.set(_,w),I=w,B(["mv",_,D]),C(),w<d.lockUntil||d.dash?(d.pending=P,d.path=null):(d.path=P,d.pi=0,d.pending=null)}fe.moveTo=(v,w,D)=>{if(!t.me||!d.ready||t.dead||!Number.isFinite(v)||!Number.isFinite(w))return!1;let P=s();if(!(D&&D.force)&&P-I<.095)return!1;let z=ju(r,d.dx,d.dy,v,w,D&&D.maxNodes||4e3,.4)||[[v,w]];return Ce(z,P),!0},fe.movePath=v=>!t.me||!d.ready||t.dead||!v||!v.length?!1:(Ce(v,s()),!0),fe.stop=()=>{!t.me||!d.ready||!d.path&&!d.pending||(_++,g.set(_,s()),B(["stop",_]),C(),d.path=null,d.pending=null)},fe.isMoving=()=>!!(d.path||d.pending||d.dash),fe.locked=()=>s()<d.lockUntil,fe.skillOfSlot=v=>{let w=t.char;if(!w)return null;let D=pt[w.cls].skills[v];return D?zt[D]&&Object.assign({id:D},zt[D]):null},fe.canCast=v=>{let w=t.char,D=t.me;if(!w||!D||!d.ready)return"notready";let P=zt[v];if(!P)return"unknown";if(t.dead)return"dead";if((w.skills&&w.skills[v]||0)<=0)return"unlearned";let se=s();if(se<d.lockUntil+.012||d.dash)return"busy";if(d.st&Ze.STUN)return"stunned";let j=t.cds[v];return j&&se<j.end?"cooldown":(D.mp||0)<P.cost?"spirit":""},fe.castSkill=(v,w,D,P)=>{if(fe.canCast(v))return!1;let se=t.char,j=t.me,ce=zt[v];(!Number.isFinite(w)||!Number.isFinite(D))&&(w=d.dx+Math.cos(j.f||0),D=d.dy+Math.sin(j.f||0));let _e=s();w=Oa(w),D=Oa(D),_++,g.set(_,_e),M=_e,B(["sk",_,v,w,D,P|0]);let ke=se.stats&&se.stats.aps||1,Ue=Qu(ce,ke),q=ed(ce,ke)||0,Pe=Math.atan2(D-d.dy,w-d.dx);if(C(),d.path&&(d.pending=d.path.slice(d.pi),d.path=null,d.pi=0),ce.kind==="channel"?(d.path=d.pending,d.pi=0,d.pending=null,d.lockUntil=_e):d.lockUntil=_e+Ue,d.moveLock=!1,ce.cd){let pe=gi((se.stats&&se.stats.cdr||0)/100,0,.75);t.cds[v]={end:_e+ce.cd*(1-pe),dur:ce.cd*(1-pe)}}return ce.cost&&(j.mp=Math.max(0,(j.mp||0)-ce.cost)),ce.kind==="dash"?(d.graceUntil=Math.max(d.graceUntil,_e+q+ce.range/ce.speed+p/1e3+.3),d.timers.push({t:_e+q,fn:()=>{d.dash={dx:Math.cos(Pe),dy:Math.sin(Pe),left:Ee(ce,w,D),speed:ce.speed}}})):ce.kind==="blink"?(d.graceUntil=Math.max(d.graceUntil,_e+q+p/1e3+.3),d.timers.push({t:_e+q,fn:()=>{let pe=Ku(r,d.x,d.y,w,D,ce.range,.4);d.x=pe[0],d.y=pe[1],d.lastTp=s()}})):ce.kind==="melee"&&ce.lunge&&(d.graceUntil=Math.max(d.graceUntil,_e+Ue+p/1e3+.2)),j.act={type:"cast",key:v,t0:_e,dur:Ue,dir:Pe,tx:w,ty:D},j.f=Pe,t.emit("localcast",v,Pe,w,D,Ue),!0};function Ee(v,w,D){return gi(Math.hypot(w-d.x,D-d.y),v.evade?3:4,v.range)}fe.castSlot=(v,w,D,P)=>{let z=t.char;if(!z)return!1;let se=pt[z.cls].skills[v];return se?(w===void 0&&(w=t.mouse.wx,D=t.mouse.wy,P=t.mouse.hover),fe.castSkill(se,w,D,P)):!1},fe.pick=v=>B(["pick",v]),fe.flask=()=>{let v=t.char;if(!v||!t.me||t.dead||!(v.flasks>0))return!1;let w=s(),D=t.cds.flask;return D&&w<D.end?!1:(t.cds.flask={end:w+8,dur:8},B(["use","flask"]))},fe.equip=v=>B(["equip",v]),fe.unequip=v=>B(["unequip",v]),fe.drop=v=>B(["dropi",v]),fe.swap=(v,w)=>B(["swap",v,w]),fe.sell=v=>B(["sell",v]),fe.buyFlask=v=>B(["buy","flask",v||1]),fe.gamble=v=>B(["gamble",v]),fe.reforge=v=>B(["reforge",v]),fe.heal=()=>B(["heal"]),fe.respec=()=>B(["respec"]),fe.skillUp=v=>B(["skillup",v]),fe.attr=(v,w)=>B(["attr",v,w||1]),fe.talent=(v,w)=>B(["talent",v,w]),fe.chat=(v,w,D)=>B(D?["chat",v,String(w).slice(0,200),D]:["chat",v,String(w).slice(0,200)]),fe.party=(v,w)=>{if(v==="accept"||v==="decline"){let D=t.invites.findIndex(P=>P.id===w);D>=0&&t.invites.splice(D,1)}return B(w===void 0?["party",v]:["party",v,w])},fe.trade=(v,w)=>{if(v==="accept"||v==="decline"){let D=t.tradeReqs.findIndex(P=>P.id===w);D>=0&&t.tradeReqs.splice(D,1)}return B(w===void 0?["trade",v]:["trade",v,w])},fe.waypoint=v=>(d.graceUntil=s()+.3,B(["wp",v])),fe.recall=()=>((d.path||d.pending)&&fe.stop(),B(["recall"])),fe.respawn=()=>B(["respawn"]),fe.revive=v=>B(["revive",v]),fe.inspect=v=>B(["inspect",v]),fe.film=v=>B(["film","scene",v]),fe.talk=v=>B(["talk",v]);function Xe(v){v===void 0&&(v=s());let w=R?v-R:0;if(R=v,w<0&&(w=0),w>1.5&&(w=1.5),t.now=v,!!t.joined){if(te(v,w),Fe(v),ze(v,w),t.boss){let D=t.entities.get(t.boss.id);D&&(t.boss.hp=D.hp,t.boss.mhp=D.mhp)}if(t.me){let D=r.zoneAt(t.me.x,t.me.y);D!==t.zone&&(t.zone=D,t.emit("zone",D))}}}return{frame:Xe,open:xe,close:Y,stats:o,P:d,connect(v){v&&(a=v),c=!1,xe()},get rtt(){return p},get delay(){return y},get offset(){return S},setUrl(v){a=v},drop(){if(l)try{l.close()}catch{}},debug:()=>({rttMs:p,offMs:S,jitterMs:A,delayMs:y,bias:d.bias,hardSnaps:o.hardSnaps})}}function fd(t,e,n){let i=t.world,s=new Set,r=!1,o=!1,a=!1,l=null,c=new Map,h=0,f=V=>{try{return!!(n.uiHit&&n.uiHit(V))}catch{return!1}},u=()=>{let V=document.activeElement;return!!V&&(V.tagName==="INPUT"||V.tagName==="TEXTAREA"||V.isContentEditable)},m=V=>V?t.entities.get(V):null,x=V=>V&&!V.dead&&!(V.st&Ze.DEAD),_=V=>{let he=t.char;if(!he)return null;let ne=pt[he.cls].skills[V];return ne?{id:ne,sk:zt[ne]}:null},g=V=>V&&V.k==="m"&&Rt[V.t]?Rt[V.t].r*(V.el===2?1.2:1):.4;function p(V){t.mouse.x=V.clientX,t.mouse.y=V.clientY}function S(){let V=t.mouse;try{let he=n.screenToWorld(V.x,V.y);he&&Number.isFinite(he.x)&&Number.isFinite(he.y)&&(V.wx=he.x,V.wy=he.y)}catch{}try{V.hover=n.pickEntity(V.x,V.y)||0}catch{V.hover=0}}function A(V,he){for(let ne of i.pois.waypoints)if(Math.hypot(ne.x-V,ne.y-he)<1.7)return ne;return null}function y(V){if(V.button!==0&&V.button!==2||f(V)||(document.activeElement&&document.activeElement!==document.body&&u()&&document.activeElement.blur(),p(V),S(),a=V.shiftKey,!t.joined||!t.me)||t.dead)return;if(V.button===2){o=!0,l=null,V.preventDefault(),X(1,!1);return}if(r=!0,t.mouse.down=!0,l=null,a){t.act.castSlot(0,t.mouse.wx,t.mouse.wy,0);return}let he=m(t.mouse.hover);if(he){if(he.k==="m"&&x(he))l={type:"attack",id:he.id};else if(he.k==="l")l={type:"loot",id:he.id};else if(he.k==="n")l={type:"npc",key:he.t,x:he.x,y:he.y};else if(he.k==="p"&&he.id!==t.myId){let ne=t.party&&t.party.members&&t.party.members.some(we=>we.id===he.id);!x(he)&&ne?l={type:"revive",id:he.id}:(r=!1,t.mouse.down=!1,t.emit("playermenu",he.id,V.clientX,V.clientY))}}if(!l&&r){let ne=A(t.mouse.wx,t.mouse.wy);ne&&(l={type:"way",id:ne.id,x:ne.x,y:ne.y})}if(l&&l.type==="attack"){let ne=m(l.id);ne&&J(0,ne)}else!l&&r&&t.act.moveTo(t.mouse.wx,t.mouse.wy,{force:!0})}function k(V){V.button===0&&(r=!1,t.mouse.down=!1,l&&l.type==="attack"&&(l.hits?l=null:l.once=!0)),V.button===2&&(o=!1)}function R(V){p(V),a=V.shiftKey}function I(V){if(V.key==="Shift"&&(a=!0),u()||V.ctrlKey||V.metaKey||V.altKey||!t.joined||!t.me)return;let he=V.key.length===1?V.key.toLowerCase():V.key;he>="1"&&he<="4"?(s.add(he),X(+he+1,!0),V.preventDefault()):he==="q"&&!V.repeat?t.act.flask():he==="t"&&!V.repeat?(l=null,t.act.recall()):he===" "&&!V.repeat&&t.dead&&t.act.respawn()}function M(V){V.key==="Shift"&&(a=!1);let he=V.key.length===1?V.key.toLowerCase():V.key;s.delete(he)}function d(){r=o=a=!1,t.mouse.down=!1,s.clear()}e.addEventListener("mousedown",y),window.addEventListener("mouseup",k),window.addEventListener("mousemove",R),window.addEventListener("keydown",I),window.addEventListener("keyup",M),window.addEventListener("blur",d);let b=1;try{let V=parseFloat(localStorage.getItem("lh_zoom"));Number.isFinite(V)&&(b=Math.min(1.6,Math.max(.7,V)))}catch{}t.cam.zoom=b;function N(V){if(f(V)||(V.preventDefault(),!V.deltaY))return;let he=Math.min(3,Math.max(.3,Math.abs(V.deltaY)/100));b=Math.min(1.6,Math.max(.7,b*Math.pow(V.deltaY<0?1.1:1/1.1,he)));try{localStorage.setItem("lh_zoom",b.toFixed(3))}catch{}}e.addEventListener("wheel",N,{passive:!1}),e.addEventListener("contextmenu",V=>V.preventDefault()),document.addEventListener("contextmenu",V=>{u()||V.preventDefault()});function X(V,he){let ne=_(V);if(!ne||!ne.sk)return!1;let we=t.me,E=t.mouse;if(!we)return!1;let C=m(E.hover);return he&&(ne.sk.kind==="melee"||ne.sk.kind==="arc")&&C&&C.k==="m"&&x(C)&&Math.hypot(C.x-we.x,C.y-we.y)-g(C)>ne.sk.range+(ne.sk.lunge||0)-.4?(l={type:"skill",id:C.id,slot:V},!1):t.act.castSlot(V,E.wx,E.wy,C&&C.k==="m"?C.id:0)}function J(V,he){let ne=t.me,we=_(V);if(!we||!we.sk)return!0;let E=Math.hypot(he.x-ne.x,he.y-ne.y),C=we.sk.kind==="arc"||we.sk.kind==="melee"?we.sk.range+(we.sk.lunge||0)-.55+g(he):we.sk.range-1.2;return E>C?(t.act.moveTo(he.x,he.y),!1):(t.act.canCast(we.id)===""&&(t.act.isMoving()&&t.act.stop(),t.act.castSlot(V,he.x,he.y,he.id)&&l&&l.id===he.id&&(l.hits=(l.hits||0)+1)),!0)}let ie=0;function ae(V){let he=ie?Math.min(.25,Math.max(0,V-ie)):0;ie=V,Math.abs(t.cam.zoom-b)>5e-4?t.cam.zoom+=(b-t.cam.zoom)*(1-Math.exp(-he*10)):t.cam.zoom=b,S();let ne=t.me;if(!t.joined||!ne)return;if(t.dead){l=null;return}if(V-h>.12){h=V;for(let E of t.entities.values()){if(E.k!=="l"||!(E.g||E.fl)||Math.hypot(E.x-ne.x,E.y-ne.y)>2.6-.2)continue;let C=c.get(E.id)||0;V-C<.5||(c.set(E.id,V),t.act.pick(E.id))}c.size>200&&c.clear()}let we=t.mouse;if(l){let E=l;if(E.type==="attack"||E.type==="skill"){let C=m(E.id);x(C)?E.type==="attack"?r||E.once&&!E.hits?J(0,C):l=null:J(E.slot,C)&&(l=null):l=null}else if(E.type==="loot"){let C=m(E.id);C?Math.hypot(C.x-ne.x,C.y-ne.y)<=2.6-.3?(t.act.pick(C.id),l=null):t.act.moveTo(C.x,C.y):l=null}else if(E.type==="npc"||E.type==="way"){let C=E.type==="npc"?4.5-1.4:2.6;Math.hypot(E.x-ne.x,E.y-ne.y)<=C?(t.act.stop(),t.emit(E.type==="npc"?"npc":"waystone",E.type==="npc"?E.key:E.id),l=null):(!t.act.isMoving()||V-(E.t||0)>.6)&&(E.t=V,t.act.moveTo(E.x,E.y))}else if(E.type==="revive"){let C=m(E.id);!C||x(C)?l=null:Math.hypot(C.x-ne.x,C.y-ne.y)<=2.4?(t.act.stop(),t.act.revive(C.id),l=null):t.act.moveTo(C.x,C.y)}}else if(r){let E=m(we.hover);a?t.act.castSlot(0,we.wx,we.wy,0):E&&E.k==="m"&&x(E)?(l={type:"attack",id:E.id},J(0,E)):Math.hypot(we.wx-ne.x,we.wy-ne.y)>.6&&t.act.moveTo(we.wx,we.wy)}o&&X(1,!1);for(let E of s)E>="1"&&E<="4"&&X(+E+1,!1)}return{update:ae,clear(){l=null,r=o=!1},debug:()=>({intent:l&&Object.assign({},l),lmb:r,rmb:o,shift:a,keys:[...s],zoomTarget:b})}}var ig=267,sg=150,ud=["The fire holds.","Anyone for the Abbey?","Mind the bloats.","Selling. Back soon.","Good hunting.","Stay in the light."];function Wc(t,e={}){let i=(e.style||"bot")==="film",s=t.world,r=t.act,o=mn((e.seed||1)*7919+13),a={kills:0,loot:0,deaths:0,trips:0,mode:"out",tick:Xe,stayNear:e.stayNear||null,autoEquip:!0,note:""},l=0,c=0,h=0,f=0,u=0,m=0,x=0,_=0,g=null,p=0,S=0,A=0,y=0,k=0,R=null,I=new Map,M=new Map,d=[],b=null,N=!0,X=0,J=0,ie=0,ae=0,V=0,he=[],ne=0,we={kindler:["sunfall","lance","hearth","flare","sunfall"],warden:["charge","quake","rally","whirl"],nightjar:["mark","barrage","volley","snare"]},E=(e.seed||0)*2.4%6.283;t.on("ev",v=>{let w=t.now;switch(v[0]){case"die":if(v[2]===t.myId&&v[1]!==t.myId){let D=t.entities.get(v[1]);(!D||D.k==="m")&&(a.kills++,f++,V=0)}break;case"pick":v[2]===t.myId&&a.loot++;break;case"aoe":v[7]&&d.push({s:"c",x:v[2],y:v[3],r:v[4],t0:w,hit:w+(v[5]||0),end:w+(v[5]||0)+Math.min(v[6]||0,4)+.15});break;case"cone":v[8]&&d.push({s:"k",x:v[2],y:v[3],dir:v[4],arc:v[5],r:v[6],t0:w,hit:w+(v[7]||0),end:w+(v[7]||0)+.15});break;case"line":v[8]&&d.push({s:"l",x:v[2],y:v[3],x2:v[4],y2:v[5],w:v[6],t0:w,hit:w+(v[7]||0),end:w+(v[7]||0)+.15});break;case"boss":if(v[1]==="eclipse"){let D=s.pois.braziers[v[3]|0];D&&(b={until:w+(v[2]||5)+.3,x:D.x,y:D.y})}else(v[1]==="eclipse_end"||v[1]==="dead"||v[1]==="reset")&&(b=null);break;default:break}d.length>40&&d.splice(0,d.length-40)}),t.on("dead",()=>{a.deaths++,h=t.now+(i?7:3+o()*2),g=null}),t.on("alive",()=>{g=null,u=0}),t.on("inv",()=>{N=!0}),t.on("pinv",v=>{r.party("accept",v)}),t.on("treq",v=>{r.trade("decline",v)}),t.on("join",()=>{g=null,R=null,u=0,x=0}),t.on("film",v=>{i&&v>0&&t.char&&(he=(we[t.char.cls]||[]).slice(),ne=t.now+9,g=null)});let C=()=>t.me,$=(v,w)=>Math.hypot(v.x-w.x,v.y-w.y),te=v=>v.k==="m"&&!v.dead&&!(v.st&Ze.DEAD),W=v=>Rt[v.t]?Rt[v.t].r:.45,B=v=>r.canCast(v)==="",de=()=>{let v=C(),w=t.char&&t.char.stats&&t.char.stats.hp||v.mhp||1;return v.hp/w},xe=()=>{let v=0;if(t.inv&&t.inv.items)for(let w of t.inv.items)w&&v++;return v};function F(v,w,D,P){if(b&&Math.hypot(v-b.x,w-b.y)>4.6){if(Math.hypot(C().x-b.x,C().y-b.y)<4.6)return;v=b.x+.9,w=b.y+.9}let z=!g||Math.hypot(g.x-v,g.y-w)>1;!P&&!z&&r.isMoving()&&D-p<.9||!P&&!z&&D-p<.35||r.moveTo(v,w,{maxNodes:2500})&&(g={x:v,y:w},p=D)}function Y(){r.isMoving()&&r.stop(),g=null}function K(v){let w=s.road,D=0,P=1e9;for(let z=0;z<w.length;z++){let se=Math.abs(w[z][1]-v);se<P&&(P=se,D=z)}return D}function Z(v){return v>ig?0:v>sg?1:2}function G(v,w,D){let P=C();if(!(Math.abs(w-P.y)>34||Z(w)!==Z(P.y)||s.inTown(P.x,P.y)!==s.inTown(v,w))){F(v,w,D);return}let se=s.road,j=K(P.y),ce=w<P.y,_e=Math.max(0,Math.min(se.length-1,j+(ce?3:-3)));Math.hypot(se[j][0]-P.x,se[j][1]-P.y)>9&&(_e=j),F(se[_e][0],se[_e][1],D)}function re(v,w,D,P){if(v.s==="c")return v.r<=10&&Math.hypot(w-v.x,D-v.y)<v.r+P;if(v.s==="k"){let _e=w-v.x,ke=D-v.y,Ue=Math.hypot(_e,ke);if(Ue>v.r+P)return!1;if(Ue<.8)return!0;let q=Math.atan2(ke,_e)-v.dir;for(;q>Math.PI;)q-=2*Math.PI;for(;q<-Math.PI;)q+=2*Math.PI;return Math.abs(q)<v.arc/2+.25}let z=v.x2-v.x,se=v.y2-v.y,j=z*z+se*se||1,ce=((w-v.x)*z+(D-v.y)*se)/j;return ce=ce<0?0:ce>1?1:ce,Math.hypot(w-(v.x+z*ce),D-(v.y+se*ce))<v.w/2+P}function U(v,w,D,P){for(let z of d)if(D<z.end&&re(z,v,w,P))return z;return null}function me(v,w){let D=C(),P;if(v.s==="c")P=Math.atan2(D.y-v.y,D.x-v.x);else if(v.s==="k"){let j=Math.atan2(D.y-v.y,D.x-v.x)-v.dir;for(;j>Math.PI;)j-=2*Math.PI;for(;j<-Math.PI;)j+=2*Math.PI;P=v.dir+(j>=0?1:-1)*Math.PI/2}else{let j=Math.atan2(v.y2-v.y,v.x2-v.x),ce=(D.x-v.x)*-(v.y2-v.y)+(D.y-v.y)*(v.x2-v.x);P=j+(ce>=0?1:-1)*Math.PI/2}Number.isFinite(P)||(P=o()*6.283);let z=null,se=1e9;for(let j=0;j<10;j++){let ce=P+(j%2?1:-1)*Math.ceil(j/2)*.5;for(let _e of[2.5,4,6,8.5]){let ke=D.x+Math.cos(ce)*_e,Ue=D.y+Math.sin(ce)*_e;if(Hn(s,ke,Ue,.45)||U(ke,Ue,w,.7))continue;let q=_e+Math.ceil(j/2)*1.5;q<se&&(se=q,z={x:ke,y:Ue});break}}return z}function ee(v){let w=t.char;if(w){if(w.skillPts>0){let D=pt[w.cls].skills,P=null,z=1e9;for(let se of D){let j=w.skills&&w.skills[se]||0;if(zt[se].lvl>w.level||j>=10)continue;let ce=j===0?-1:j+(zt[se].basic?-.5:0);ce<z&&(z=ce,P=se)}if(P){r.skillUp(P);return}}if(w.attrPts>0){let D=pt[w.cls].primary,P=w.attrs||{};r.attr((P.vit||0)*1.6<(P[D]||0)?"vit":D,1);return}if(w.talents){for(let D=0;D<ks.length;D++)if(w.level>=ks[D]&&w.talents[D]===-1){r.talent(D,((e.seed||0)+D)%2);return}}if(N&&a.autoEquip&&t.inv&&t.inv.items){let D=t.inv.equip||{};for(let P=0;P<t.inv.items.length;P++){let z=t.inv.items[P];if(z&&!(z.cls&&z.cls!==w.cls)&&!((z.req||1)>w.level)&&ls(z,w.cls)>ls(D[z.slot],w.cls)+.5){r.equip(P);return}}N=!1}!i&&v-X>60+o()*240&&s.inTown(C().x,C().y)&&(X=v,o()<.5&&r.chat("say",ud[Math.floor(o()*ud.length)]))}}function Se(v){let w=C(),D=t.char,P=s.pois.npcs,z=P.find(j=>j.id==="quarter"),se=P.find(j=>j.id==="keeper");if(!(v<_)){if(x===0){if(Math.hypot(z.x-w.x,z.y-w.y)>4.5-1.6){F(z.x+1.2,z.y+1.5,v);return}if(Y(),N)return;let j=t.inv&&t.inv.items||[];for(let _e=0;_e<j.length;_e++)if(j[_e]){r.sell(_e),_=v+.12;return}let ce=Math.min(8-(D.flasks||0),Math.floor((D.gold||0)/sr));ce>0&&r.buyFlask(ce),x=1,_=v+.3;return}if(x===1){if(Math.hypot(se.x-w.x,se.y-w.y)>4.5-1.6){F(se.x+1.5,se.y+1.2,v);return}Y(),r.heal(),x=0,_=v+.4,a.mode="out",a.trips++,f=0,R=null,m=0}}}function Ie(v,w){let D=C();return s.inTown(D.x,D.y)?(u=0,Se(v),!0):w&&w.d<9?!1:v<u?!0:m<4?(Y(),r.recall(),u=v+3.7,m++,!0):(G(s.pois.spawn.x,s.pois.spawn.y,v),!0)}function Fe(){let v=t.char&&t.char.level||1;return v<5?1:v<9?2:3}function ze(v){let w=C(),D=t.char&&t.char.level||1,P=Fe(),z=-1,se=1e9;for(let j=0;j<s.camps.length;j++){let ce=s.camps[j],_e=I.get(j);if(_e&&v-_e<150||ce.lvl>D+1+(V>>1))continue;let ke=Math.hypot(ce.x-w.x,ce.y-w.y);ce.zone!==P&&V<4&&(ke+=60),ce.lvl<D-3&&(ke+=40),ce.elite&&D<3&&(ke+=80),ke+=(j*37+(e.seed||0)*101)%23,ke<se&&(se=ke,z=j)}return z}function O(v){let w=C();if(a.stayNear){let P=t.entities.get(a.stayNear)||t.partyPos.get(a.stayNear);if(P){let z=Math.hypot(P.x-w.x,P.y-w.y);z>5?F(P.x+(o()-.5)*3,P.y+(o()-.5)*3,v):z<2.5&&Y();return}}if(i){let P=null,z=1e9;for(let _e of t.entities.values())if(te(_e)){let ke=Math.hypot(_e.x-w.x,_e.y-w.y);ke<z&&(z=ke,P=_e)}if(P){F(P.x,P.y,v);return}let se=0,j=0,ce=0;if(t.party)for(let _e of t.party.members){if(_e.id===t.myId)continue;let ke=t.entities.get(_e.id)||t.partyPos.get(_e.id);ke&&(se+=ke.x,j+=ke.y,ce++)}if(ce&&Math.hypot(se/ce-w.x,j/ce-w.y)>4){F(se/ce,j/ce,v);return}Y();return}if((R===null||R<0||I.has(R)&&v-I.get(R)<150)&&(R=ze(v)),R<0){let P=s.road,z=Math.min(P.length-1,K(w.y)+3);F(P[z][0],P[z][1],v);return}let D=s.camps[R];if(Math.hypot(D.x-w.x,D.y-w.y)<5){I.set(R,v),R=null,V++;return}G(D.x,D.y,v)}function T(){let v=C(),w=null,D=[],P=a.stayNear&&t.entities.get(a.stayNear)||null;for(let z of t.entities.values()){if(!te(z))continue;let se=Math.hypot(z.x-v.x,z.y-v.y);if(se>26||P&&Math.hypot(z.x-P.x,z.y-P.y)>(i?11:20))continue;let j={e:z,d:se};D.push(j);let ce=se-(z.t==="witch"||z.t==="chanter"?4:0)-(z.el>=2?1.5:0)+(z.st&Ze.PHASED?12:0)+(z.st&Ze.INVULN?20:0);z.hp<z.mhp*.35&&(ce-=1.5),j.s=ce,(!w||ce<w.s)&&(w=j)}return{near:w,list:D}}function ue(v,w,D,P){let z=0;for(let se of v)Math.hypot(se.e.x-w,se.e.y-D)<=P&&z++;return z}function fe(v,w,D){let P=C(),se=t.char.cls,j=w.e,ce=w.d,_e=W(j),ke=j.el>=2||!!(Rt[j.t]&&Rt[j.t].heavy),Ue=ue(D,j.x,j.y,4.2),q=ue(D,P.x,P.y,3.4),Pe=de(),pe=i?1:2,be=(vt,gt,Ot,Yt)=>B(vt)?r.castSkill(vt,gt,Ot,Yt||0):!1;if(i&&he.length&&v<ne&&!b){let vt=w,gt=-1;for(let Dn of D){if(Dn.d>20)continue;let Un=ue(D,Dn.e.x,Dn.e.y,4.2)+(Dn.e.el>=2?1.5:0);Un>gt&&(gt=Un,vt=Dn)}let Ot=he[0],Yt=zt[Ot],ss=r.canCast(Ot);if(ss!==""&&ss!=="busy")he.shift();else{let Dn=Yt.kind==="shout"||Yt.kind==="channel"||Ot==="hearth",Un=Dn?Ot==="hearth"?7:3.2:Yt.kind==="cone"?Yt.range-1.2:Math.min(Yt.range-1.5,9);if(vt.d>Un+W(vt.e)){F(vt.e.x,vt.e.y,v);return}ss===""&&(r.isMoving()&&Y(),r.castSkill(Ot,Dn?P.x:vt.e.x,Dn?P.y:vt.e.y,vt.e.id)&&he.shift());return}}let He=vt=>{let gt=P.x-j.x,Ot=P.y-j.y,Yt=Math.hypot(gt,Ot)||1;gt/=Yt,Ot/=Yt;for(let ss of[0,.7,-.7,1.4,-1.4]){let Dn=Math.cos(ss),Un=Math.sin(ss),nr=P.x+(gt*Dn-Ot*Un)*vt,Lr=P.y+(gt*Un+Ot*Dn)*vt;if(!Hn(s,nr,Lr,.45)&&!U(nr,Lr,v,.6))return{x:nr,y:Lr}}return null};if(se==="warden"){let vt=zt.cleave.range-.6+_e;if((q>=3||Pe<.6||ke&&ce<6)&&be("rally",P.x,P.y)||!b&&ce>4.5&&ce<9&&be("charge",j.x,j.y,j.id)||ce<6.5+_e&&(Ue>=pe||ke)&&be("quake",j.x,j.y,j.id))return;if(ce>vt){if(F(j.x,j.y,v),!b||ce>vt+1.5)return}else r.isMoving()&&Y();if(q>=pe&&be("whirl",j.x,j.y,j.id)||be("bash",j.x,j.y,j.id))return;be("cleave",j.x,j.y,j.id);return}let st=i?7.5:zt[se==="kindler"?"bolt":"loose"].range-3,Et=ce<2.5||Ju(s,P.x,P.y,j.x,j.y);if(!i&&!b&&ce<3.2+_e&&(Pe<.75||q>=2)){let vt=He(se==="kindler"?8:6);if(vt&&be(se==="kindler"?"step":"tumble",vt.x,vt.y))return}if(!((ce>st||!Et)&&(F(j.x,j.y,v),!b||ce>st+3||!Et))){if(r.isMoving()&&Y(),se==="kindler"){if(Pe<.65&&be("hearth",P.x,P.y)||(Ue>=pe||ke)&&ce<13&&be("sunfall",j.x,j.y,j.id)||(ke||Ue>=pe+1)&&be("lance",j.x,j.y,j.id)||ce<6&&be("flare",j.x,j.y,j.id)||i&&Ue>=2&&ce<11&&be("hearth",(P.x+j.x)/2,(P.y+j.y)/2))return;be("bolt",j.x,j.y,j.id);return}(ke||Ue>=3)&&be("mark",j.x,j.y,j.id)||(Ue>=pe||ke)&&ce<14&&be("barrage",j.x,j.y,j.id)||ce<9&&(q>=1||Ue>=2)&&be("snare",j.x,j.y,j.id)||ce<12&&(Ue>=pe||ke)&&be("volley",j.x,j.y,j.id)||be("loose",j.x,j.y,j.id)}}function Ce(v,w){let D=C(),P=xe()>=39,z=null,se=1e9,j=i&&w?w.d>20?6:3:16;for(let ce of t.entities.values()){if(ce.k!=="l"||ce.it&&P)continue;let _e=M.get(ce.id);if(_e&&v<_e)continue;let ke=Math.hypot(ce.x-D.x,ce.y-D.y);ke>j||w&&w.d<7&&ke>3||ke<se&&(se=ke,z=ce)}return z?(ie!==z.id&&(ie=z.id,J=v),v-J>6?(M.set(z.id,v+30),ie=0,!1):se<=2.6-.5?(r.pick(z.id),v-J>1.5&&M.set(z.id,v+20),!0):(F(z.x,z.y,v),!0)):(ie=0,!1)}function Ee(v,w){if(!t.party||w&&w.d<5)return!1;let D=C();for(let P of t.party.members){if(P.id===t.myId)continue;let z=t.entities.get(P.id);if(!z||!(z.dead||z.st&Ze.DEAD))continue;let se=Math.hypot(z.x-D.x,z.y-D.y);if(!(se>16))return se>2.2?(F(z.x,z.y,v),!0):(Y(),v-ae>3.4&&(ae=v,r.revive(z.id)),!0)}return!1}function Xe(v){v===void 0&&(v=t.now);let w=C(),D=t.char;if(!t.joined||!w||!D)return;if(t.dead){v>h&&(h=v+2,r.respawn());return}if(v<l)return;for(l=v+.1;d.length&&d[0].end<v;)d.shift();let P=de();if(P<.45&&D.flasks>0&&r.flask(),v>c&&(c=v+.4,ee(v)),v-S>2){let _e=Math.hypot(w.x-A,w.y-y);if(g&&_e<.4&&!r.locked()&&v>=u){k++;let ke=Uc(s,w.x+(o()-.5)*8,w.y+(o()-.5)*8,.45,5);ke&&(r.moveTo(ke[0],ke[1],{force:!0}),p=v+.6),R!==null&&R>=0&&k>=2&&(I.set(R,v),R=null,k=0),ie&&(M.set(ie,v+30),ie=0),g=null,l=v+.7}else k=0;S=v,A=w.x,y=w.y}b&&v>b.until&&(b=null);let z=b?null:U(w.x,w.y,v,.5);if(z&&z.hit-v<2.5){let _e=me(z,v);if(_e){let ke=D.cls;if((z.hit-v<.7||Math.hypot(_e.x-w.x,_e.y-w.y)>4)&&(ke==="nightjar"&&B("tumble")&&r.castSkill("tumble",_e.x,_e.y,0)||ke==="kindler"&&B("step")&&r.castSkill("step",_e.x,_e.y,0)))return;if(!r.locked()){F(_e.x,_e.y,v,!g||Math.hypot(g.x-_e.x,g.y-_e.y)>1.5);return}}}if(b&&Math.hypot(b.x-w.x,b.y-w.y)>3.6){let _e={x:b.x+.9,y:b.y+.9};if(Math.hypot(_e.x-w.x,_e.y-w.y)>7&&(D.cls==="nightjar"&&B("tumble")&&r.castSkill("tumble",_e.x,_e.y,0)||D.cls==="kindler"&&B("step")&&r.castSkill("step",_e.x,_e.y,0)))return;F(_e.x,_e.y,v);return}let{near:se,list:j}=T(),ce=s.inTown(w.x,w.y);if(!i){if(a.mode==="out"&&!ce){let _e=xe();(_e>=14||f>=30||(D.flasks||0)===0&&(P<.5||f>=8)||_e>=38)&&(a.mode="home",x=0,m=0,u=0)}if(a.mode==="home"&&Ie(v,se)){a.note="home"+x;return}}if(v<u&&(u=0),!i&&se&&P<.25&&(D.flasks||0)===0&&D.cls!=="warden"&&se.d<6){let _e=s.road,ke=Math.max(0,K(w.y)-4);F(_e[ke][0],_e[ke][1],v);return}if(Ee(v,se)){a.note="revive";return}if(i&&a.stayNear&&!b){let _e=t.entities.get(a.stayNear)||t.partyPos.get(a.stayNear);if(_e&&Math.hypot(_e.x-w.x,_e.y-w.y)>8){a.note="leash",F(_e.x+Math.cos(E)*2.6,_e.y+Math.sin(E)*2.6,v);return}}if((!se||se.d>(i?9:7))&&Ce(v,se)){a.note="loot";return}if(se&&!(a.stayNear&&se.d>22)){a.note="fight",fe(v,se,j);return}if(!se&&Ce(v,null)){a.note="loot2";return}a.note="explore"+(R===null?"":R),O(v)}return a}var rg=[[0,0],[8,1],[22,2],[36,4]],og=[["Brannet","warden"],["Sorrel","nightjar"],["Maudlin","warden"],["Wick","kindler"]],ag=()=>{let t=new Map;return{getItem:e=>t.has(e)?t.get(e):null,setItem:(e,n)=>{t.set(e,String(n))}}},Yo=t=>t<=0?0:t>=1?1:t*t*(3-2*t),Ai=(t,e,n)=>t+(e-t)*n;function dd(t,e,n={}){let i="f"+Math.random().toString(36).slice(2,10),s=Math.random().toString(36).slice(2,4),r=n.url;t.film=!0;let o=0,a=-1,l=0,c=0,h=Wc(t,{style:"film",seed:5});h.autoEquip=!1;let f=[],u=new Set,m=()=>c?"Ashlight"+s+c:"Ashlight";function x(){t.act.join(m(),"kindler",{film:{id:i,role:"hero"},token:i+"hero"})}t.on("reject",()=>{!t.joined&&c<5&&(c++,setTimeout(x,300))}),t.on("join",()=>{o||(o=performance.now()/1e3);for(let R of f)R.brain.stayNear=t.myId;f.length||og.forEach(([R,I],M)=>setTimeout(()=>_(R,I,M),150+M*120))}),t.on("film",R=>{typeof R=="number"&&R>a&&(a=R)}),x();function _(R,I,M){let d=zc();d.film=!0;let b=Ba(d,{url:r,storage:ag()}),N=Wc(d,{style:"film",seed:20+M,stayNear:t.myId||null}),X={g:d,net:b,brain:N,name:R,tries:0},J=()=>d.act.join(X.tries?R+s+X.tries:R,I,{film:{id:i,role:"extra"},token:i+"x"+M});d.on("reject",()=>{!d.joined&&X.tries<5&&(X.tries++,setTimeout(J,300))}),d.on("join",()=>{N.stayNear=t.myId}),J(),f.push(X)}function g(R){let I=t.cam,M=1,d=0,b=0;if(R<8){let X=Yo(R/8);M=Ai(1.28,1,X),d=Ai(-.22,0,X),b=Ai(-1.5,-3,X)}else if(R<22){let X=Yo((R-8)/14);M=Ai(.92,1.08,X),d=Ai(.1,-.08,X),b=-1.5}else if(R<36){let X=Yo((R-22)/14);M=Ai(1.1,.95,X),d=Ai(-.12,.1,X),b=-1}else if(R<41){let X=Yo((R-36)/5);M=Ai(1.25,.84,X),d=Ai(.18,0,X),b=Ai(-5,-2.5,X)}else{let X=Yo((R-41)/19);M=Ai(.84,.96,X),d=Math.sin((R-41)*.22)*.1,b=-2}let N=1-Math.exp(-(t.dt||.016)*3.5);I.zoom+=(M-I.zoom)*N,I.yaw+=(d-I.yaw)*N,I.lookY+=(b-I.lookY)*N,I.lookX+=(0-I.lookX)*N}let p=[[.3,107.2,406.2],[1.5,110.5,399.5],[3,112.5,388.5],[4.6,112.5,374.5]],S=0;function A(R){for(;S<p.length&&R>=p[S][0];){let I=p[S++];t.act.moveTo(I[1],I[2],{force:!0})}}function y(){let R=t.char,I=t.inv&&t.inv.items||[];if(!R)return;let M=-1,d=-1;for(let b=0;b<I.length;b++){let N=I[b];if(!N||N.cls&&N.cls!==R.cls||(N.req||1)>R.level)continue;let X=N.rar*10+(N.slot==="weapon"?6:N.slot==="chest"?5:N.slot==="helm"?4:N.slot==="offhand"?3:0);X>d&&(d=X,M=b)}M>=0&&t.act.equip(M)}function k(R){for(let M of f)try{M.net.frame(R),M.brain.tick(R)}catch(d){M.err||(M.err=!0,console.error("[film extra]",d))}if(!t.joined||!o)return;let I=R-o;for(let M of f)M.g.joined&&M.g.myId&&!u.has(M.g.myId)&&(u.add(M.g.myId),t.act.party("invite",M.g.myId));for(let[M,d]of rg)I>=M&&d>a&&(a=d,t.act.film(d));if(l===0&&I>29.6?(l=1,t.emit("filmui","inv")):l===1&&I>30.6?(l=2,y()):l===2&&I>33.2&&(l=3,t.emit("filmui","close")),g(I),a<=0&&I<8){A(I);return}try{h.tick(R)}catch(M){k.err||(k.err=!0,console.error("[film hero]",M))}}return{update:k,id:i,hero:h,extras:f}}var uu={};Cc(uu,{getRenderState:()=>Ib,initRender:()=>hu,pickEntity:()=>rc,renderFrame:()=>fu,resize:()=>Ao,screenToWorld:()=>sc,worldToScreen:()=>ga});var Hf="170";var lg=0,pd=1,cg=2;var b0=1,Vf=2,ps=3,Os=0,Gn=1,Ii=2,Ki=0,to=1,ji=2,md=3,gd=4,hg=5,dr=100,fg=101,ug=102,dg=103,pg=104,mg=200,gg=201,xg=202,yg=203,Mh=204,wh=205,vg=206,_g=207,bg=208,Mg=209,wg=210,Sg=211,Tg=212,Eg=213,Ag=214,Sh=0,Th=1,Eh=2,ro=3,Ah=4,Rh=5,Ch=6,kh=7,Wl=0,Rg=1,Cg=2,Ji=0,kg=1,Ig=2,Pg=3,Lg=4,Dg=5,Ug=6,Ng=7;var M0=300,oo=301,ao=302,Ih=303,Ph=304,Gl=306,yr=1e3,gr=1001,Lh=1002,ri=1003,Fg=1004;var Va=1005;var $i=1006,Gc=1007;var xr=1008;var ys=1009,w0=1010,S0=1011,ra=1012,Wf=1013,vr=1014,Zi=1015,oi=1016,Gf=1017,qf=1018,lo=1020,T0=35902,E0=1021,A0=1022,Pi=1023,R0=1024,C0=1025,no=1026,co=1027,Xf=1028,Yf=1029,k0=1030,$f=1031;var Zf=1033,dl=33776,pl=33777,ml=33778,gl=33779,Dh=35840,Uh=35841,Nh=35842,Fh=35843,Oh=36196,Bh=37492,zh=37496,Hh=37808,Vh=37809,Wh=37810,Gh=37811,qh=37812,Xh=37813,Yh=37814,$h=37815,Zh=37816,Kh=37817,Jh=37818,jh=37819,Qh=37820,ef=37821,xl=36492,tf=36494,nf=36495,I0=36283,sf=36284,rf=36285,of=36286;var yl=2300,af=2301,qc=2302,xd=2400,yd=2401,vd=2402;var Og=3200,Bg=3201;var Kf=0,zg=1,ii="",yi="srgb",Ws="srgb-linear",ql="linear",Nt="srgb";var Br=7680;var _d=519,Hg=512,Vg=513,Wg=514,P0=515,Gg=516,qg=517,Xg=518,Yg=519,bd=35044,Xl=35048;var Md="300 es",gs=2e3,vl=2001,Bs=class{addEventListener(e,n){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(n)===-1&&i[e].push(n)}hasEventListener(e,n){if(this._listeners===void 0)return!1;let i=this._listeners;return i[e]!==void 0&&i[e].indexOf(n)!==-1}removeEventListener(e,n){if(this._listeners===void 0)return;let s=this._listeners[e];if(s!==void 0){let r=s.indexOf(n);r!==-1&&s.splice(r,1)}}dispatchEvent(e){if(this._listeners===void 0)return;let i=this._listeners[e.type];if(i!==void 0){e.target=this;let s=i.slice(0);for(let r=0,o=s.length;r<o;r++)s[r].call(this,e);e.target=null}}},En=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Xc=Math.PI/180,lf=180/Math.PI;function ha(){let t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,n=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(En[t&255]+En[t>>8&255]+En[t>>16&255]+En[t>>24&255]+"-"+En[e&255]+En[e>>8&255]+"-"+En[e>>16&15|64]+En[e>>24&255]+"-"+En[n&63|128]+En[n>>8&255]+"-"+En[n>>16&255]+En[n>>24&255]+En[i&255]+En[i>>8&255]+En[i>>16&255]+En[i>>24&255]).toLowerCase()}function Wn(t,e,n){return Math.max(e,Math.min(n,t))}function $g(t,e){return(t%e+e)%e}function Yc(t,e,n){return(1-n)*t+n*e}function $o(t,e){switch(e.constructor){case Float32Array:return t;case Uint32Array:return t/4294967295;case Uint16Array:return t/65535;case Uint8Array:return t/255;case Int32Array:return Math.max(t/2147483647,-1);case Int16Array:return Math.max(t/32767,-1);case Int8Array:return Math.max(t/127,-1);default:throw new Error("Invalid component type.")}}function Vn(t,e){switch(e.constructor){case Float32Array:return t;case Uint32Array:return Math.round(t*4294967295);case Uint16Array:return Math.round(t*65535);case Uint8Array:return Math.round(t*255);case Int32Array:return Math.round(t*2147483647);case Int16Array:return Math.round(t*32767);case Int8Array:return Math.round(t*127);default:throw new Error("Invalid component type.")}}var tt=class t{constructor(e=0,n=0){t.prototype.isVector2=!0,this.x=e,this.y=n}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,n){return this.x=e,this.y=n,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,n){switch(e){case 0:this.x=n;break;case 1:this.y=n;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,n){return this.x=e.x+n.x,this.y=e.y+n.y,this}addScaledVector(e,n){return this.x+=e.x*n,this.y+=e.y*n,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,n){return this.x=e.x-n.x,this.y=e.y-n.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let n=this.x,i=this.y,s=e.elements;return this.x=s[0]*n+s[3]*i+s[6],this.y=s[1]*n+s[4]*i+s[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,n){return this.x=Math.max(e.x,Math.min(n.x,this.x)),this.y=Math.max(e.y,Math.min(n.y,this.y)),this}clampScalar(e,n){return this.x=Math.max(e,Math.min(n,this.x)),this.y=Math.max(e,Math.min(n,this.y)),this}clampLength(e,n){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Math.max(e,Math.min(n,i)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let n=Math.sqrt(this.lengthSq()*e.lengthSq());if(n===0)return Math.PI/2;let i=this.dot(e)/n;return Math.acos(Wn(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let n=this.x-e.x,i=this.y-e.y;return n*n+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,n){return this.x+=(e.x-this.x)*n,this.y+=(e.y-this.y)*n,this}lerpVectors(e,n,i){return this.x=e.x+(n.x-e.x)*i,this.y=e.y+(n.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,n=0){return this.x=e[n],this.y=e[n+1],this}toArray(e=[],n=0){return e[n]=this.x,e[n+1]=this.y,e}fromBufferAttribute(e,n){return this.x=e.getX(n),this.y=e.getY(n),this}rotateAround(e,n){let i=Math.cos(n),s=Math.sin(n),r=this.x-e.x,o=this.y-e.y;return this.x=r*i-o*s+e.x,this.y=r*s+o*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},ut=class t{constructor(e,n,i,s,r,o,a,l,c){t.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,n,i,s,r,o,a,l,c)}set(e,n,i,s,r,o,a,l,c){let h=this.elements;return h[0]=e,h[1]=s,h[2]=a,h[3]=n,h[4]=r,h[5]=l,h[6]=i,h[7]=o,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let n=this.elements,i=e.elements;return n[0]=i[0],n[1]=i[1],n[2]=i[2],n[3]=i[3],n[4]=i[4],n[5]=i[5],n[6]=i[6],n[7]=i[7],n[8]=i[8],this}extractBasis(e,n,i){return e.setFromMatrix3Column(this,0),n.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let n=e.elements;return this.set(n[0],n[4],n[8],n[1],n[5],n[9],n[2],n[6],n[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,n){let i=e.elements,s=n.elements,r=this.elements,o=i[0],a=i[3],l=i[6],c=i[1],h=i[4],f=i[7],u=i[2],m=i[5],x=i[8],_=s[0],g=s[3],p=s[6],S=s[1],A=s[4],y=s[7],k=s[2],R=s[5],I=s[8];return r[0]=o*_+a*S+l*k,r[3]=o*g+a*A+l*R,r[6]=o*p+a*y+l*I,r[1]=c*_+h*S+f*k,r[4]=c*g+h*A+f*R,r[7]=c*p+h*y+f*I,r[2]=u*_+m*S+x*k,r[5]=u*g+m*A+x*R,r[8]=u*p+m*y+x*I,this}multiplyScalar(e){let n=this.elements;return n[0]*=e,n[3]*=e,n[6]*=e,n[1]*=e,n[4]*=e,n[7]*=e,n[2]*=e,n[5]*=e,n[8]*=e,this}determinant(){let e=this.elements,n=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8];return n*o*h-n*a*c-i*r*h+i*a*l+s*r*c-s*o*l}invert(){let e=this.elements,n=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],f=h*o-a*c,u=a*l-h*r,m=c*r-o*l,x=n*f+i*u+s*m;if(x===0)return this.set(0,0,0,0,0,0,0,0,0);let _=1/x;return e[0]=f*_,e[1]=(s*c-h*i)*_,e[2]=(a*i-s*o)*_,e[3]=u*_,e[4]=(h*n-s*l)*_,e[5]=(s*r-a*n)*_,e[6]=m*_,e[7]=(i*l-c*n)*_,e[8]=(o*n-i*r)*_,this}transpose(){let e,n=this.elements;return e=n[1],n[1]=n[3],n[3]=e,e=n[2],n[2]=n[6],n[6]=e,e=n[5],n[5]=n[7],n[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let n=this.elements;return e[0]=n[0],e[1]=n[3],e[2]=n[6],e[3]=n[1],e[4]=n[4],e[5]=n[7],e[6]=n[2],e[7]=n[5],e[8]=n[8],this}setUvTransform(e,n,i,s,r,o,a){let l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*o+c*a)+o+e,-s*c,s*l,-s*(-c*o+l*a)+a+n,0,0,1),this}scale(e,n){return this.premultiply($c.makeScale(e,n)),this}rotate(e){return this.premultiply($c.makeRotation(-e)),this}translate(e,n){return this.premultiply($c.makeTranslation(e,n)),this}makeTranslation(e,n){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,n,0,0,1),this}makeRotation(e){let n=Math.cos(e),i=Math.sin(e);return this.set(n,-i,0,i,n,0,0,0,1),this}makeScale(e,n){return this.set(e,0,0,0,n,0,0,0,1),this}equals(e){let n=this.elements,i=e.elements;for(let s=0;s<9;s++)if(n[s]!==i[s])return!1;return!0}fromArray(e,n=0){for(let i=0;i<9;i++)this.elements[i]=e[i+n];return this}toArray(e=[],n=0){let i=this.elements;return e[n]=i[0],e[n+1]=i[1],e[n+2]=i[2],e[n+3]=i[3],e[n+4]=i[4],e[n+5]=i[5],e[n+6]=i[6],e[n+7]=i[7],e[n+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}},$c=new ut;function L0(t){for(let e=t.length-1;e>=0;--e)if(t[e]>=65535)return!0;return!1}function _l(t){return document.createElementNS("http://www.w3.org/1999/xhtml",t)}function Zg(){let t=_l("canvas");return t.style.display="block",t}var wd={};function na(t){t in wd||(wd[t]=!0,console.warn(t))}function Kg(t,e,n){return new Promise(function(i,s){function r(){switch(t.clientWaitSync(e,t.SYNC_FLUSH_COMMANDS_BIT,0)){case t.WAIT_FAILED:s();break;case t.TIMEOUT_EXPIRED:setTimeout(r,n);break;default:i()}}setTimeout(r,n)})}function Jg(t){let e=t.elements;e[2]=.5*e[2]+.5*e[3],e[6]=.5*e[6]+.5*e[7],e[10]=.5*e[10]+.5*e[11],e[14]=.5*e[14]+.5*e[15]}function jg(t){let e=t.elements;e[11]===-1?(e[10]=-e[10]-1,e[14]=-e[14]):(e[10]=-e[10],e[14]=-e[14]+1)}var St={enabled:!0,workingColorSpace:Ws,spaces:{},convert:function(t,e,n){return this.enabled===!1||e===n||!e||!n||(this.spaces[e].transfer===Nt&&(t.r=xs(t.r),t.g=xs(t.g),t.b=xs(t.b)),this.spaces[e].primaries!==this.spaces[n].primaries&&(t.applyMatrix3(this.spaces[e].toXYZ),t.applyMatrix3(this.spaces[n].fromXYZ)),this.spaces[n].transfer===Nt&&(t.r=io(t.r),t.g=io(t.g),t.b=io(t.b))),t},fromWorkingColorSpace:function(t,e){return this.convert(t,this.workingColorSpace,e)},toWorkingColorSpace:function(t,e){return this.convert(t,e,this.workingColorSpace)},getPrimaries:function(t){return this.spaces[t].primaries},getTransfer:function(t){return t===ii?ql:this.spaces[t].transfer},getLuminanceCoefficients:function(t,e=this.workingColorSpace){return t.fromArray(this.spaces[e].luminanceCoefficients)},define:function(t){Object.assign(this.spaces,t)},_getMatrix:function(t,e,n){return t.copy(this.spaces[e].toXYZ).multiply(this.spaces[n].fromXYZ)},_getDrawingBufferColorSpace:function(t){return this.spaces[t].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(t=this.workingColorSpace){return this.spaces[t].workingColorSpaceConfig.unpackColorSpace}};function xs(t){return t<.04045?t*.0773993808:Math.pow(t*.9478672986+.0521327014,2.4)}function io(t){return t<.0031308?t*12.92:1.055*Math.pow(t,.41666)-.055}var Sd=[.64,.33,.3,.6,.15,.06],Td=[.2126,.7152,.0722],Ed=[.3127,.329],Ad=new ut().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Rd=new ut().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);St.define({[Ws]:{primaries:Sd,whitePoint:Ed,transfer:ql,toXYZ:Ad,fromXYZ:Rd,luminanceCoefficients:Td,workingColorSpaceConfig:{unpackColorSpace:yi},outputColorSpaceConfig:{drawingBufferColorSpace:yi}},[yi]:{primaries:Sd,whitePoint:Ed,transfer:Nt,toXYZ:Ad,fromXYZ:Rd,luminanceCoefficients:Td,outputColorSpaceConfig:{drawingBufferColorSpace:yi}}});var zr,cf=class{static getDataURL(e){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{zr===void 0&&(zr=_l("canvas")),zr.width=e.width,zr.height=e.height;let i=zr.getContext("2d");e instanceof ImageData?i.putImageData(e,0,0):i.drawImage(e,0,0,e.width,e.height),n=zr}return n.width>2048||n.height>2048?(console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons",e),n.toDataURL("image/jpeg",.6)):n.toDataURL("image/png")}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let n=_l("canvas");n.width=e.width,n.height=e.height;let i=n.getContext("2d");i.drawImage(e,0,0,e.width,e.height);let s=i.getImageData(0,0,e.width,e.height),r=s.data;for(let o=0;o<r.length;o++)r[o]=xs(r[o]/255)*255;return i.putImageData(s,0,0),n}else if(e.data){let n=e.data.slice(0);for(let i=0;i<n.length;i++)n instanceof Uint8Array||n instanceof Uint8ClampedArray?n[i]=Math.floor(xs(n[i]/255)*255):n[i]=xs(n[i]);return{data:n,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},Qg=0,bl=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:Qg++}),this.uuid=ha(),this.data=e,this.dataReady=!0,this.version=0}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let n=e===void 0||typeof e=="string";if(!n&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let i={uuid:this.uuid,url:""},s=this.data;if(s!==null){let r;if(Array.isArray(s)){r=[];for(let o=0,a=s.length;o<a;o++)s[o].isDataTexture?r.push(Zc(s[o].image)):r.push(Zc(s[o]))}else r=Zc(s);i.url=r}return n||(e.images[this.uuid]=i),i}};function Zc(t){return typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap?cf.getDataURL(t):t.data?{data:Array.from(t.data),width:t.width,height:t.height,type:t.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var e1=0,qn=class t extends Bs{constructor(e=t.DEFAULT_IMAGE,n=t.DEFAULT_MAPPING,i=gr,s=gr,r=$i,o=xr,a=Pi,l=ys,c=t.DEFAULT_ANISOTROPY,h=ii){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:e1++}),this.uuid=ha(),this.name="",this.source=new bl(e),this.mipmaps=[],this.mapping=n,this.channel=0,this.wrapS=i,this.wrapT=s,this.magFilter=r,this.minFilter=o,this.anisotropy=c,this.format=a,this.internalFormat=null,this.type=l,this.offset=new tt(0,0),this.repeat=new tt(1,1),this.center=new tt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new ut,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.version=0,this.onUpdate=null,this.isRenderTargetTexture=!1,this.pmremVersion=0}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}toJSON(e){let n=e===void 0||typeof e=="string";if(!n&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let i={metadata:{version:4.6,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),n||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==M0)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case yr:e.x=e.x-Math.floor(e.x);break;case gr:e.x=e.x<0?0:1;break;case Lh:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case yr:e.y=e.y-Math.floor(e.y);break;case gr:e.y=e.y<0?0:1;break;case Lh:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};qn.DEFAULT_IMAGE=null;qn.DEFAULT_MAPPING=M0;qn.DEFAULT_ANISOTROPY=1;var Tt=class t{constructor(e=0,n=0,i=0,s=1){t.prototype.isVector4=!0,this.x=e,this.y=n,this.z=i,this.w=s}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,n,i,s){return this.x=e,this.y=n,this.z=i,this.w=s,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,n){switch(e){case 0:this.x=n;break;case 1:this.y=n;break;case 2:this.z=n;break;case 3:this.w=n;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,n){return this.x=e.x+n.x,this.y=e.y+n.y,this.z=e.z+n.z,this.w=e.w+n.w,this}addScaledVector(e,n){return this.x+=e.x*n,this.y+=e.y*n,this.z+=e.z*n,this.w+=e.w*n,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,n){return this.x=e.x-n.x,this.y=e.y-n.y,this.z=e.z-n.z,this.w=e.w-n.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let n=this.x,i=this.y,s=this.z,r=this.w,o=e.elements;return this.x=o[0]*n+o[4]*i+o[8]*s+o[12]*r,this.y=o[1]*n+o[5]*i+o[9]*s+o[13]*r,this.z=o[2]*n+o[6]*i+o[10]*s+o[14]*r,this.w=o[3]*n+o[7]*i+o[11]*s+o[15]*r,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let n=Math.sqrt(1-e.w*e.w);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/n,this.y=e.y/n,this.z=e.z/n),this}setAxisAngleFromRotationMatrix(e){let n,i,s,r,l=e.elements,c=l[0],h=l[4],f=l[8],u=l[1],m=l[5],x=l[9],_=l[2],g=l[6],p=l[10];if(Math.abs(h-u)<.01&&Math.abs(f-_)<.01&&Math.abs(x-g)<.01){if(Math.abs(h+u)<.1&&Math.abs(f+_)<.1&&Math.abs(x+g)<.1&&Math.abs(c+m+p-3)<.1)return this.set(1,0,0,0),this;n=Math.PI;let A=(c+1)/2,y=(m+1)/2,k=(p+1)/2,R=(h+u)/4,I=(f+_)/4,M=(x+g)/4;return A>y&&A>k?A<.01?(i=0,s=.707106781,r=.707106781):(i=Math.sqrt(A),s=R/i,r=I/i):y>k?y<.01?(i=.707106781,s=0,r=.707106781):(s=Math.sqrt(y),i=R/s,r=M/s):k<.01?(i=.707106781,s=.707106781,r=0):(r=Math.sqrt(k),i=I/r,s=M/r),this.set(i,s,r,n),this}let S=Math.sqrt((g-x)*(g-x)+(f-_)*(f-_)+(u-h)*(u-h));return Math.abs(S)<.001&&(S=1),this.x=(g-x)/S,this.y=(f-_)/S,this.z=(u-h)/S,this.w=Math.acos((c+m+p-1)/2),this}setFromMatrixPosition(e){let n=e.elements;return this.x=n[12],this.y=n[13],this.z=n[14],this.w=n[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,n){return this.x=Math.max(e.x,Math.min(n.x,this.x)),this.y=Math.max(e.y,Math.min(n.y,this.y)),this.z=Math.max(e.z,Math.min(n.z,this.z)),this.w=Math.max(e.w,Math.min(n.w,this.w)),this}clampScalar(e,n){return this.x=Math.max(e,Math.min(n,this.x)),this.y=Math.max(e,Math.min(n,this.y)),this.z=Math.max(e,Math.min(n,this.z)),this.w=Math.max(e,Math.min(n,this.w)),this}clampLength(e,n){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Math.max(e,Math.min(n,i)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,n){return this.x+=(e.x-this.x)*n,this.y+=(e.y-this.y)*n,this.z+=(e.z-this.z)*n,this.w+=(e.w-this.w)*n,this}lerpVectors(e,n,i){return this.x=e.x+(n.x-e.x)*i,this.y=e.y+(n.y-e.y)*i,this.z=e.z+(n.z-e.z)*i,this.w=e.w+(n.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,n=0){return this.x=e[n],this.y=e[n+1],this.z=e[n+2],this.w=e[n+3],this}toArray(e=[],n=0){return e[n]=this.x,e[n+1]=this.y,e[n+2]=this.z,e[n+3]=this.w,e}fromBufferAttribute(e,n){return this.x=e.getX(n),this.y=e.getY(n),this.z=e.getZ(n),this.w=e.getW(n),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},hf=class extends Bs{constructor(e=1,n=1,i={}){super(),this.isRenderTarget=!0,this.width=e,this.height=n,this.depth=1,this.scissor=new Tt(0,0,e,n),this.scissorTest=!1,this.viewport=new Tt(0,0,e,n);let s={width:e,height:n,depth:1};i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:$i,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1},i);let r=new qn(s,i.mapping,i.wrapS,i.wrapT,i.magFilter,i.minFilter,i.format,i.type,i.anisotropy,i.colorSpace);r.flipY=!1,r.generateMipmaps=i.generateMipmaps,r.internalFormat=i.internalFormat,this.textures=[];let o=i.count;for(let a=0;a<o;a++)this.textures[a]=r.clone(),this.textures[a].isRenderTargetTexture=!0;this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.depthTexture=i.depthTexture,this.samples=i.samples}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}setSize(e,n,i=1){if(this.width!==e||this.height!==n||this.depth!==i){this.width=e,this.height=n,this.depth=i;for(let s=0,r=this.textures.length;s<r;s++)this.textures[s].image.width=e,this.textures[s].image.height=n,this.textures[s].image.depth=i;this.dispose()}this.viewport.set(0,0,e,n),this.scissor.set(0,0,e,n)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let i=0,s=e.textures.length;i<s;i++)this.textures[i]=e.textures[i].clone(),this.textures[i].isRenderTargetTexture=!0;let n=Object.assign({},e.texture.image);return this.texture.source=new bl(n),this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},xn=class extends hf{constructor(e=1,n=1,i={}){super(e,n,i),this.isWebGLRenderTarget=!0}},Ml=class extends qn{constructor(e=null,n=1,i=1,s=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:n,height:i,depth:s},this.magFilter=ri,this.minFilter=ri,this.wrapR=gr,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var ff=class extends qn{constructor(e=null,n=1,i=1,s=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:n,height:i,depth:s},this.magFilter=ri,this.minFilter=ri,this.wrapR=gr,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Xn=class{constructor(e=0,n=0,i=0,s=1){this.isQuaternion=!0,this._x=e,this._y=n,this._z=i,this._w=s}static slerpFlat(e,n,i,s,r,o,a){let l=i[s+0],c=i[s+1],h=i[s+2],f=i[s+3],u=r[o+0],m=r[o+1],x=r[o+2],_=r[o+3];if(a===0){e[n+0]=l,e[n+1]=c,e[n+2]=h,e[n+3]=f;return}if(a===1){e[n+0]=u,e[n+1]=m,e[n+2]=x,e[n+3]=_;return}if(f!==_||l!==u||c!==m||h!==x){let g=1-a,p=l*u+c*m+h*x+f*_,S=p>=0?1:-1,A=1-p*p;if(A>Number.EPSILON){let k=Math.sqrt(A),R=Math.atan2(k,p*S);g=Math.sin(g*R)/k,a=Math.sin(a*R)/k}let y=a*S;if(l=l*g+u*y,c=c*g+m*y,h=h*g+x*y,f=f*g+_*y,g===1-a){let k=1/Math.sqrt(l*l+c*c+h*h+f*f);l*=k,c*=k,h*=k,f*=k}}e[n]=l,e[n+1]=c,e[n+2]=h,e[n+3]=f}static multiplyQuaternionsFlat(e,n,i,s,r,o){let a=i[s],l=i[s+1],c=i[s+2],h=i[s+3],f=r[o],u=r[o+1],m=r[o+2],x=r[o+3];return e[n]=a*x+h*f+l*m-c*u,e[n+1]=l*x+h*u+c*f-a*m,e[n+2]=c*x+h*m+a*u-l*f,e[n+3]=h*x-a*f-l*u-c*m,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,n,i,s){return this._x=e,this._y=n,this._z=i,this._w=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,n=!0){let i=e._x,s=e._y,r=e._z,o=e._order,a=Math.cos,l=Math.sin,c=a(i/2),h=a(s/2),f=a(r/2),u=l(i/2),m=l(s/2),x=l(r/2);switch(o){case"XYZ":this._x=u*h*f+c*m*x,this._y=c*m*f-u*h*x,this._z=c*h*x+u*m*f,this._w=c*h*f-u*m*x;break;case"YXZ":this._x=u*h*f+c*m*x,this._y=c*m*f-u*h*x,this._z=c*h*x-u*m*f,this._w=c*h*f+u*m*x;break;case"ZXY":this._x=u*h*f-c*m*x,this._y=c*m*f+u*h*x,this._z=c*h*x+u*m*f,this._w=c*h*f-u*m*x;break;case"ZYX":this._x=u*h*f-c*m*x,this._y=c*m*f+u*h*x,this._z=c*h*x-u*m*f,this._w=c*h*f+u*m*x;break;case"YZX":this._x=u*h*f+c*m*x,this._y=c*m*f+u*h*x,this._z=c*h*x-u*m*f,this._w=c*h*f-u*m*x;break;case"XZY":this._x=u*h*f-c*m*x,this._y=c*m*f-u*h*x,this._z=c*h*x+u*m*f,this._w=c*h*f+u*m*x;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+o)}return n===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,n){let i=n/2,s=Math.sin(i);return this._x=e.x*s,this._y=e.y*s,this._z=e.z*s,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){let n=e.elements,i=n[0],s=n[4],r=n[8],o=n[1],a=n[5],l=n[9],c=n[2],h=n[6],f=n[10],u=i+a+f;if(u>0){let m=.5/Math.sqrt(u+1);this._w=.25/m,this._x=(h-l)*m,this._y=(r-c)*m,this._z=(o-s)*m}else if(i>a&&i>f){let m=2*Math.sqrt(1+i-a-f);this._w=(h-l)/m,this._x=.25*m,this._y=(s+o)/m,this._z=(r+c)/m}else if(a>f){let m=2*Math.sqrt(1+a-i-f);this._w=(r-c)/m,this._x=(s+o)/m,this._y=.25*m,this._z=(l+h)/m}else{let m=2*Math.sqrt(1+f-i-a);this._w=(o-s)/m,this._x=(r+c)/m,this._y=(l+h)/m,this._z=.25*m}return this._onChangeCallback(),this}setFromUnitVectors(e,n){let i=e.dot(n)+1;return i<Number.EPSILON?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*n.z-e.z*n.y,this._y=e.z*n.x-e.x*n.z,this._z=e.x*n.y-e.y*n.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(Wn(this.dot(e),-1,1)))}rotateTowards(e,n){let i=this.angleTo(e);if(i===0)return this;let s=Math.min(1,n/i);return this.slerp(e,s),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,n){let i=e._x,s=e._y,r=e._z,o=e._w,a=n._x,l=n._y,c=n._z,h=n._w;return this._x=i*h+o*a+s*c-r*l,this._y=s*h+o*l+r*a-i*c,this._z=r*h+o*c+i*l-s*a,this._w=o*h-i*a-s*l-r*c,this._onChangeCallback(),this}slerp(e,n){if(n===0)return this;if(n===1)return this.copy(e);let i=this._x,s=this._y,r=this._z,o=this._w,a=o*e._w+i*e._x+s*e._y+r*e._z;if(a<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,a=-a):this.copy(e),a>=1)return this._w=o,this._x=i,this._y=s,this._z=r,this;let l=1-a*a;if(l<=Number.EPSILON){let m=1-n;return this._w=m*o+n*this._w,this._x=m*i+n*this._x,this._y=m*s+n*this._y,this._z=m*r+n*this._z,this.normalize(),this}let c=Math.sqrt(l),h=Math.atan2(c,a),f=Math.sin((1-n)*h)/c,u=Math.sin(n*h)/c;return this._w=o*f+this._w*u,this._x=i*f+this._x*u,this._y=s*f+this._y*u,this._z=r*f+this._z*u,this._onChangeCallback(),this}slerpQuaternions(e,n,i){return this.copy(e).slerp(n,i)}random(){let e=2*Math.PI*Math.random(),n=2*Math.PI*Math.random(),i=Math.random(),s=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(s*Math.sin(e),s*Math.cos(e),r*Math.sin(n),r*Math.cos(n))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,n=0){return this._x=e[n],this._y=e[n+1],this._z=e[n+2],this._w=e[n+3],this._onChangeCallback(),this}toArray(e=[],n=0){return e[n]=this._x,e[n+1]=this._y,e[n+2]=this._z,e[n+3]=this._w,e}fromBufferAttribute(e,n){return this._x=e.getX(n),this._y=e.getY(n),this._z=e.getZ(n),this._w=e.getW(n),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},Q=class t{constructor(e=0,n=0,i=0){t.prototype.isVector3=!0,this.x=e,this.y=n,this.z=i}set(e,n,i){return i===void 0&&(i=this.z),this.x=e,this.y=n,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,n){switch(e){case 0:this.x=n;break;case 1:this.y=n;break;case 2:this.z=n;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,n){return this.x=e.x+n.x,this.y=e.y+n.y,this.z=e.z+n.z,this}addScaledVector(e,n){return this.x+=e.x*n,this.y+=e.y*n,this.z+=e.z*n,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,n){return this.x=e.x-n.x,this.y=e.y-n.y,this.z=e.z-n.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,n){return this.x=e.x*n.x,this.y=e.y*n.y,this.z=e.z*n.z,this}applyEuler(e){return this.applyQuaternion(Cd.setFromEuler(e))}applyAxisAngle(e,n){return this.applyQuaternion(Cd.setFromAxisAngle(e,n))}applyMatrix3(e){let n=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*n+r[3]*i+r[6]*s,this.y=r[1]*n+r[4]*i+r[7]*s,this.z=r[2]*n+r[5]*i+r[8]*s,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let n=this.x,i=this.y,s=this.z,r=e.elements,o=1/(r[3]*n+r[7]*i+r[11]*s+r[15]);return this.x=(r[0]*n+r[4]*i+r[8]*s+r[12])*o,this.y=(r[1]*n+r[5]*i+r[9]*s+r[13])*o,this.z=(r[2]*n+r[6]*i+r[10]*s+r[14])*o,this}applyQuaternion(e){let n=this.x,i=this.y,s=this.z,r=e.x,o=e.y,a=e.z,l=e.w,c=2*(o*s-a*i),h=2*(a*n-r*s),f=2*(r*i-o*n);return this.x=n+l*c+o*f-a*h,this.y=i+l*h+a*c-r*f,this.z=s+l*f+r*h-o*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let n=this.x,i=this.y,s=this.z,r=e.elements;return this.x=r[0]*n+r[4]*i+r[8]*s,this.y=r[1]*n+r[5]*i+r[9]*s,this.z=r[2]*n+r[6]*i+r[10]*s,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,n){return this.x=Math.max(e.x,Math.min(n.x,this.x)),this.y=Math.max(e.y,Math.min(n.y,this.y)),this.z=Math.max(e.z,Math.min(n.z,this.z)),this}clampScalar(e,n){return this.x=Math.max(e,Math.min(n,this.x)),this.y=Math.max(e,Math.min(n,this.y)),this.z=Math.max(e,Math.min(n,this.z)),this}clampLength(e,n){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Math.max(e,Math.min(n,i)))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,n){return this.x+=(e.x-this.x)*n,this.y+=(e.y-this.y)*n,this.z+=(e.z-this.z)*n,this}lerpVectors(e,n,i){return this.x=e.x+(n.x-e.x)*i,this.y=e.y+(n.y-e.y)*i,this.z=e.z+(n.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,n){let i=e.x,s=e.y,r=e.z,o=n.x,a=n.y,l=n.z;return this.x=s*l-r*a,this.y=r*o-i*l,this.z=i*a-s*o,this}projectOnVector(e){let n=e.lengthSq();if(n===0)return this.set(0,0,0);let i=e.dot(this)/n;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return Kc.copy(this).projectOnVector(e),this.sub(Kc)}reflect(e){return this.sub(Kc.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let n=Math.sqrt(this.lengthSq()*e.lengthSq());if(n===0)return Math.PI/2;let i=this.dot(e)/n;return Math.acos(Wn(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let n=this.x-e.x,i=this.y-e.y,s=this.z-e.z;return n*n+i*i+s*s}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,n,i){let s=Math.sin(n)*e;return this.x=s*Math.sin(i),this.y=Math.cos(n)*e,this.z=s*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,n,i){return this.x=e*Math.sin(n),this.y=i,this.z=e*Math.cos(n),this}setFromMatrixPosition(e){let n=e.elements;return this.x=n[12],this.y=n[13],this.z=n[14],this}setFromMatrixScale(e){let n=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),s=this.setFromMatrixColumn(e,2).length();return this.x=n,this.y=i,this.z=s,this}setFromMatrixColumn(e,n){return this.fromArray(e.elements,n*4)}setFromMatrix3Column(e,n){return this.fromArray(e.elements,n*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,n=0){return this.x=e[n],this.y=e[n+1],this.z=e[n+2],this}toArray(e=[],n=0){return e[n]=this.x,e[n+1]=this.y,e[n+2]=this.z,e}fromBufferAttribute(e,n){return this.x=e.getX(n),this.y=e.getY(n),this.z=e.getZ(n),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,n=Math.random()*2-1,i=Math.sqrt(1-n*n);return this.x=i*Math.cos(e),this.y=n,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},Kc=new Q,Cd=new Xn,vs=class{constructor(e=new Q(1/0,1/0,1/0),n=new Q(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=n}set(e,n){return this.min.copy(e),this.max.copy(n),this}setFromArray(e){this.makeEmpty();for(let n=0,i=e.length;n<i;n+=3)this.expandByPoint(Ri.fromArray(e,n));return this}setFromBufferAttribute(e){this.makeEmpty();for(let n=0,i=e.count;n<i;n++)this.expandByPoint(Ri.fromBufferAttribute(e,n));return this}setFromPoints(e){this.makeEmpty();for(let n=0,i=e.length;n<i;n++)this.expandByPoint(e[n]);return this}setFromCenterAndSize(e,n){let i=Ri.copy(n).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,n=!1){return this.makeEmpty(),this.expandByObject(e,n)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,n=!1){e.updateWorldMatrix(!1,!1);let i=e.geometry;if(i!==void 0){let r=i.getAttribute("position");if(n===!0&&r!==void 0&&e.isInstancedMesh!==!0)for(let o=0,a=r.count;o<a;o++)e.isMesh===!0?e.getVertexPosition(o,Ri):Ri.fromBufferAttribute(r,o),Ri.applyMatrix4(e.matrixWorld),this.expandByPoint(Ri);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Wa.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Wa.copy(i.boundingBox)),Wa.applyMatrix4(e.matrixWorld),this.union(Wa)}let s=e.children;for(let r=0,o=s.length;r<o;r++)this.expandByObject(s[r],n);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,n){return n.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Ri),Ri.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let n,i;return e.normal.x>0?(n=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(n=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(n+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(n+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(n+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(n+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),n<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Zo),Ga.subVectors(this.max,Zo),Hr.subVectors(e.a,Zo),Vr.subVectors(e.b,Zo),Wr.subVectors(e.c,Zo),Ps.subVectors(Vr,Hr),Ls.subVectors(Wr,Vr),or.subVectors(Hr,Wr);let n=[0,-Ps.z,Ps.y,0,-Ls.z,Ls.y,0,-or.z,or.y,Ps.z,0,-Ps.x,Ls.z,0,-Ls.x,or.z,0,-or.x,-Ps.y,Ps.x,0,-Ls.y,Ls.x,0,-or.y,or.x,0];return!Jc(n,Hr,Vr,Wr,Ga)||(n=[1,0,0,0,1,0,0,0,1],!Jc(n,Hr,Vr,Wr,Ga))?!1:(qa.crossVectors(Ps,Ls),n=[qa.x,qa.y,qa.z],Jc(n,Hr,Vr,Wr,Ga))}clampPoint(e,n){return n.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Ri).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Ri).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(cs[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),cs[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),cs[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),cs[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),cs[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),cs[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),cs[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),cs[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(cs),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}},cs=[new Q,new Q,new Q,new Q,new Q,new Q,new Q,new Q],Ri=new Q,Wa=new vs,Hr=new Q,Vr=new Q,Wr=new Q,Ps=new Q,Ls=new Q,or=new Q,Zo=new Q,Ga=new Q,qa=new Q,ar=new Q;function Jc(t,e,n,i,s){for(let r=0,o=t.length-3;r<=o;r+=3){ar.fromArray(t,r);let a=s.x*Math.abs(ar.x)+s.y*Math.abs(ar.y)+s.z*Math.abs(ar.z),l=e.dot(ar),c=n.dot(ar),h=i.dot(ar);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>a)return!1}return!0}var t1=new vs,Ko=new Q,jc=new Q,zs=class{constructor(e=new Q,n=-1){this.isSphere=!0,this.center=e,this.radius=n}set(e,n){return this.center.copy(e),this.radius=n,this}setFromPoints(e,n){let i=this.center;n!==void 0?i.copy(n):t1.setFromPoints(e).getCenter(i);let s=0;for(let r=0,o=e.length;r<o;r++)s=Math.max(s,i.distanceToSquared(e[r]));return this.radius=Math.sqrt(s),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let n=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=n*n}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,n){let i=this.center.distanceToSquared(e);return n.copy(e),i>this.radius*this.radius&&(n.sub(this.center).normalize(),n.multiplyScalar(this.radius).add(this.center)),n}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Ko.subVectors(e,this.center);let n=Ko.lengthSq();if(n>this.radius*this.radius){let i=Math.sqrt(n),s=(i-this.radius)*.5;this.center.addScaledVector(Ko,s/i),this.radius+=s}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(jc.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Ko.copy(e.center).add(jc)),this.expandByPoint(Ko.copy(e.center).sub(jc))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}},hs=new Q,Qc=new Q,Xa=new Q,Ds=new Q,eh=new Q,Ya=new Q,th=new Q,wl=class{constructor(e=new Q,n=new Q(0,0,-1)){this.origin=e,this.direction=n}set(e,n){return this.origin.copy(e),this.direction.copy(n),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,n){return n.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,hs)),this}closestPointToPoint(e,n){n.subVectors(e,this.origin);let i=n.dot(this.direction);return i<0?n.copy(this.origin):n.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let n=hs.subVectors(e,this.origin).dot(this.direction);return n<0?this.origin.distanceToSquared(e):(hs.copy(this.origin).addScaledVector(this.direction,n),hs.distanceToSquared(e))}distanceSqToSegment(e,n,i,s){Qc.copy(e).add(n).multiplyScalar(.5),Xa.copy(n).sub(e).normalize(),Ds.copy(this.origin).sub(Qc);let r=e.distanceTo(n)*.5,o=-this.direction.dot(Xa),a=Ds.dot(this.direction),l=-Ds.dot(Xa),c=Ds.lengthSq(),h=Math.abs(1-o*o),f,u,m,x;if(h>0)if(f=o*l-a,u=o*a-l,x=r*h,f>=0)if(u>=-x)if(u<=x){let _=1/h;f*=_,u*=_,m=f*(f+o*u+2*a)+u*(o*f+u+2*l)+c}else u=r,f=Math.max(0,-(o*u+a)),m=-f*f+u*(u+2*l)+c;else u=-r,f=Math.max(0,-(o*u+a)),m=-f*f+u*(u+2*l)+c;else u<=-x?(f=Math.max(0,-(-o*r+a)),u=f>0?-r:Math.min(Math.max(-r,-l),r),m=-f*f+u*(u+2*l)+c):u<=x?(f=0,u=Math.min(Math.max(-r,-l),r),m=u*(u+2*l)+c):(f=Math.max(0,-(o*r+a)),u=f>0?r:Math.min(Math.max(-r,-l),r),m=-f*f+u*(u+2*l)+c);else u=o>0?-r:r,f=Math.max(0,-(o*u+a)),m=-f*f+u*(u+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,f),s&&s.copy(Qc).addScaledVector(Xa,u),m}intersectSphere(e,n){hs.subVectors(e.center,this.origin);let i=hs.dot(this.direction),s=hs.dot(hs)-i*i,r=e.radius*e.radius;if(s>r)return null;let o=Math.sqrt(r-s),a=i-o,l=i+o;return l<0?null:a<0?this.at(l,n):this.at(a,n)}intersectsSphere(e){return this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let n=e.normal.dot(this.direction);if(n===0)return e.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(e.normal)+e.constant)/n;return i>=0?i:null}intersectPlane(e,n){let i=this.distanceToPlane(e);return i===null?null:this.at(i,n)}intersectsPlane(e){let n=e.distanceToPoint(this.origin);return n===0||e.normal.dot(this.direction)*n<0}intersectBox(e,n){let i,s,r,o,a,l,c=1/this.direction.x,h=1/this.direction.y,f=1/this.direction.z,u=this.origin;return c>=0?(i=(e.min.x-u.x)*c,s=(e.max.x-u.x)*c):(i=(e.max.x-u.x)*c,s=(e.min.x-u.x)*c),h>=0?(r=(e.min.y-u.y)*h,o=(e.max.y-u.y)*h):(r=(e.max.y-u.y)*h,o=(e.min.y-u.y)*h),i>o||r>s||((r>i||isNaN(i))&&(i=r),(o<s||isNaN(s))&&(s=o),f>=0?(a=(e.min.z-u.z)*f,l=(e.max.z-u.z)*f):(a=(e.max.z-u.z)*f,l=(e.min.z-u.z)*f),i>l||a>s)||((a>i||i!==i)&&(i=a),(l<s||s!==s)&&(s=l),s<0)?null:this.at(i>=0?i:s,n)}intersectsBox(e){return this.intersectBox(e,hs)!==null}intersectTriangle(e,n,i,s,r){eh.subVectors(n,e),Ya.subVectors(i,e),th.crossVectors(eh,Ya);let o=this.direction.dot(th),a;if(o>0){if(s)return null;a=1}else if(o<0)a=-1,o=-o;else return null;Ds.subVectors(this.origin,e);let l=a*this.direction.dot(Ya.crossVectors(Ds,Ya));if(l<0)return null;let c=a*this.direction.dot(eh.cross(Ds));if(c<0||l+c>o)return null;let h=-a*Ds.dot(th);return h<0?null:this.at(h/o,r)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Mt=class t{constructor(e,n,i,s,r,o,a,l,c,h,f,u,m,x,_,g){t.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,n,i,s,r,o,a,l,c,h,f,u,m,x,_,g)}set(e,n,i,s,r,o,a,l,c,h,f,u,m,x,_,g){let p=this.elements;return p[0]=e,p[4]=n,p[8]=i,p[12]=s,p[1]=r,p[5]=o,p[9]=a,p[13]=l,p[2]=c,p[6]=h,p[10]=f,p[14]=u,p[3]=m,p[7]=x,p[11]=_,p[15]=g,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new t().fromArray(this.elements)}copy(e){let n=this.elements,i=e.elements;return n[0]=i[0],n[1]=i[1],n[2]=i[2],n[3]=i[3],n[4]=i[4],n[5]=i[5],n[6]=i[6],n[7]=i[7],n[8]=i[8],n[9]=i[9],n[10]=i[10],n[11]=i[11],n[12]=i[12],n[13]=i[13],n[14]=i[14],n[15]=i[15],this}copyPosition(e){let n=this.elements,i=e.elements;return n[12]=i[12],n[13]=i[13],n[14]=i[14],this}setFromMatrix3(e){let n=e.elements;return this.set(n[0],n[3],n[6],0,n[1],n[4],n[7],0,n[2],n[5],n[8],0,0,0,0,1),this}extractBasis(e,n,i){return e.setFromMatrixColumn(this,0),n.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this}makeBasis(e,n,i){return this.set(e.x,n.x,i.x,0,e.y,n.y,i.y,0,e.z,n.z,i.z,0,0,0,0,1),this}extractRotation(e){let n=this.elements,i=e.elements,s=1/Gr.setFromMatrixColumn(e,0).length(),r=1/Gr.setFromMatrixColumn(e,1).length(),o=1/Gr.setFromMatrixColumn(e,2).length();return n[0]=i[0]*s,n[1]=i[1]*s,n[2]=i[2]*s,n[3]=0,n[4]=i[4]*r,n[5]=i[5]*r,n[6]=i[6]*r,n[7]=0,n[8]=i[8]*o,n[9]=i[9]*o,n[10]=i[10]*o,n[11]=0,n[12]=0,n[13]=0,n[14]=0,n[15]=1,this}makeRotationFromEuler(e){let n=this.elements,i=e.x,s=e.y,r=e.z,o=Math.cos(i),a=Math.sin(i),l=Math.cos(s),c=Math.sin(s),h=Math.cos(r),f=Math.sin(r);if(e.order==="XYZ"){let u=o*h,m=o*f,x=a*h,_=a*f;n[0]=l*h,n[4]=-l*f,n[8]=c,n[1]=m+x*c,n[5]=u-_*c,n[9]=-a*l,n[2]=_-u*c,n[6]=x+m*c,n[10]=o*l}else if(e.order==="YXZ"){let u=l*h,m=l*f,x=c*h,_=c*f;n[0]=u+_*a,n[4]=x*a-m,n[8]=o*c,n[1]=o*f,n[5]=o*h,n[9]=-a,n[2]=m*a-x,n[6]=_+u*a,n[10]=o*l}else if(e.order==="ZXY"){let u=l*h,m=l*f,x=c*h,_=c*f;n[0]=u-_*a,n[4]=-o*f,n[8]=x+m*a,n[1]=m+x*a,n[5]=o*h,n[9]=_-u*a,n[2]=-o*c,n[6]=a,n[10]=o*l}else if(e.order==="ZYX"){let u=o*h,m=o*f,x=a*h,_=a*f;n[0]=l*h,n[4]=x*c-m,n[8]=u*c+_,n[1]=l*f,n[5]=_*c+u,n[9]=m*c-x,n[2]=-c,n[6]=a*l,n[10]=o*l}else if(e.order==="YZX"){let u=o*l,m=o*c,x=a*l,_=a*c;n[0]=l*h,n[4]=_-u*f,n[8]=x*f+m,n[1]=f,n[5]=o*h,n[9]=-a*h,n[2]=-c*h,n[6]=m*f+x,n[10]=u-_*f}else if(e.order==="XZY"){let u=o*l,m=o*c,x=a*l,_=a*c;n[0]=l*h,n[4]=-f,n[8]=c*h,n[1]=u*f+_,n[5]=o*h,n[9]=m*f-x,n[2]=x*f-m,n[6]=a*h,n[10]=_*f+u}return n[3]=0,n[7]=0,n[11]=0,n[12]=0,n[13]=0,n[14]=0,n[15]=1,this}makeRotationFromQuaternion(e){return this.compose(n1,e,i1)}lookAt(e,n,i){let s=this.elements;return ti.subVectors(e,n),ti.lengthSq()===0&&(ti.z=1),ti.normalize(),Us.crossVectors(i,ti),Us.lengthSq()===0&&(Math.abs(i.z)===1?ti.x+=1e-4:ti.z+=1e-4,ti.normalize(),Us.crossVectors(i,ti)),Us.normalize(),$a.crossVectors(ti,Us),s[0]=Us.x,s[4]=$a.x,s[8]=ti.x,s[1]=Us.y,s[5]=$a.y,s[9]=ti.y,s[2]=Us.z,s[6]=$a.z,s[10]=ti.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,n){let i=e.elements,s=n.elements,r=this.elements,o=i[0],a=i[4],l=i[8],c=i[12],h=i[1],f=i[5],u=i[9],m=i[13],x=i[2],_=i[6],g=i[10],p=i[14],S=i[3],A=i[7],y=i[11],k=i[15],R=s[0],I=s[4],M=s[8],d=s[12],b=s[1],N=s[5],X=s[9],J=s[13],ie=s[2],ae=s[6],V=s[10],he=s[14],ne=s[3],we=s[7],E=s[11],C=s[15];return r[0]=o*R+a*b+l*ie+c*ne,r[4]=o*I+a*N+l*ae+c*we,r[8]=o*M+a*X+l*V+c*E,r[12]=o*d+a*J+l*he+c*C,r[1]=h*R+f*b+u*ie+m*ne,r[5]=h*I+f*N+u*ae+m*we,r[9]=h*M+f*X+u*V+m*E,r[13]=h*d+f*J+u*he+m*C,r[2]=x*R+_*b+g*ie+p*ne,r[6]=x*I+_*N+g*ae+p*we,r[10]=x*M+_*X+g*V+p*E,r[14]=x*d+_*J+g*he+p*C,r[3]=S*R+A*b+y*ie+k*ne,r[7]=S*I+A*N+y*ae+k*we,r[11]=S*M+A*X+y*V+k*E,r[15]=S*d+A*J+y*he+k*C,this}multiplyScalar(e){let n=this.elements;return n[0]*=e,n[4]*=e,n[8]*=e,n[12]*=e,n[1]*=e,n[5]*=e,n[9]*=e,n[13]*=e,n[2]*=e,n[6]*=e,n[10]*=e,n[14]*=e,n[3]*=e,n[7]*=e,n[11]*=e,n[15]*=e,this}determinant(){let e=this.elements,n=e[0],i=e[4],s=e[8],r=e[12],o=e[1],a=e[5],l=e[9],c=e[13],h=e[2],f=e[6],u=e[10],m=e[14],x=e[3],_=e[7],g=e[11],p=e[15];return x*(+r*l*f-s*c*f-r*a*u+i*c*u+s*a*m-i*l*m)+_*(+n*l*m-n*c*u+r*o*u-s*o*m+s*c*h-r*l*h)+g*(+n*c*f-n*a*m-r*o*f+i*o*m+r*a*h-i*c*h)+p*(-s*a*h-n*l*f+n*a*u+s*o*f-i*o*u+i*l*h)}transpose(){let e=this.elements,n;return n=e[1],e[1]=e[4],e[4]=n,n=e[2],e[2]=e[8],e[8]=n,n=e[6],e[6]=e[9],e[9]=n,n=e[3],e[3]=e[12],e[12]=n,n=e[7],e[7]=e[13],e[13]=n,n=e[11],e[11]=e[14],e[14]=n,this}setPosition(e,n,i){let s=this.elements;return e.isVector3?(s[12]=e.x,s[13]=e.y,s[14]=e.z):(s[12]=e,s[13]=n,s[14]=i),this}invert(){let e=this.elements,n=e[0],i=e[1],s=e[2],r=e[3],o=e[4],a=e[5],l=e[6],c=e[7],h=e[8],f=e[9],u=e[10],m=e[11],x=e[12],_=e[13],g=e[14],p=e[15],S=f*g*c-_*u*c+_*l*m-a*g*m-f*l*p+a*u*p,A=x*u*c-h*g*c-x*l*m+o*g*m+h*l*p-o*u*p,y=h*_*c-x*f*c+x*a*m-o*_*m-h*a*p+o*f*p,k=x*f*l-h*_*l-x*a*u+o*_*u+h*a*g-o*f*g,R=n*S+i*A+s*y+r*k;if(R===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let I=1/R;return e[0]=S*I,e[1]=(_*u*r-f*g*r-_*s*m+i*g*m+f*s*p-i*u*p)*I,e[2]=(a*g*r-_*l*r+_*s*c-i*g*c-a*s*p+i*l*p)*I,e[3]=(f*l*r-a*u*r-f*s*c+i*u*c+a*s*m-i*l*m)*I,e[4]=A*I,e[5]=(h*g*r-x*u*r+x*s*m-n*g*m-h*s*p+n*u*p)*I,e[6]=(x*l*r-o*g*r-x*s*c+n*g*c+o*s*p-n*l*p)*I,e[7]=(o*u*r-h*l*r+h*s*c-n*u*c-o*s*m+n*l*m)*I,e[8]=y*I,e[9]=(x*f*r-h*_*r-x*i*m+n*_*m+h*i*p-n*f*p)*I,e[10]=(o*_*r-x*a*r+x*i*c-n*_*c-o*i*p+n*a*p)*I,e[11]=(h*a*r-o*f*r-h*i*c+n*f*c+o*i*m-n*a*m)*I,e[12]=k*I,e[13]=(h*_*s-x*f*s+x*i*u-n*_*u-h*i*g+n*f*g)*I,e[14]=(x*a*s-o*_*s-x*i*l+n*_*l+o*i*g-n*a*g)*I,e[15]=(o*f*s-h*a*s+h*i*l-n*f*l-o*i*u+n*a*u)*I,this}scale(e){let n=this.elements,i=e.x,s=e.y,r=e.z;return n[0]*=i,n[4]*=s,n[8]*=r,n[1]*=i,n[5]*=s,n[9]*=r,n[2]*=i,n[6]*=s,n[10]*=r,n[3]*=i,n[7]*=s,n[11]*=r,this}getMaxScaleOnAxis(){let e=this.elements,n=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],s=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(n,i,s))}makeTranslation(e,n,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,n,0,0,1,i,0,0,0,1),this}makeRotationX(e){let n=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,n,-i,0,0,i,n,0,0,0,0,1),this}makeRotationY(e){let n=Math.cos(e),i=Math.sin(e);return this.set(n,0,i,0,0,1,0,0,-i,0,n,0,0,0,0,1),this}makeRotationZ(e){let n=Math.cos(e),i=Math.sin(e);return this.set(n,-i,0,0,i,n,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,n){let i=Math.cos(n),s=Math.sin(n),r=1-i,o=e.x,a=e.y,l=e.z,c=r*o,h=r*a;return this.set(c*o+i,c*a-s*l,c*l+s*a,0,c*a+s*l,h*a+i,h*l-s*o,0,c*l-s*a,h*l+s*o,r*l*l+i,0,0,0,0,1),this}makeScale(e,n,i){return this.set(e,0,0,0,0,n,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,n,i,s,r,o){return this.set(1,i,r,0,e,1,o,0,n,s,1,0,0,0,0,1),this}compose(e,n,i){let s=this.elements,r=n._x,o=n._y,a=n._z,l=n._w,c=r+r,h=o+o,f=a+a,u=r*c,m=r*h,x=r*f,_=o*h,g=o*f,p=a*f,S=l*c,A=l*h,y=l*f,k=i.x,R=i.y,I=i.z;return s[0]=(1-(_+p))*k,s[1]=(m+y)*k,s[2]=(x-A)*k,s[3]=0,s[4]=(m-y)*R,s[5]=(1-(u+p))*R,s[6]=(g+S)*R,s[7]=0,s[8]=(x+A)*I,s[9]=(g-S)*I,s[10]=(1-(u+_))*I,s[11]=0,s[12]=e.x,s[13]=e.y,s[14]=e.z,s[15]=1,this}decompose(e,n,i){let s=this.elements,r=Gr.set(s[0],s[1],s[2]).length(),o=Gr.set(s[4],s[5],s[6]).length(),a=Gr.set(s[8],s[9],s[10]).length();this.determinant()<0&&(r=-r),e.x=s[12],e.y=s[13],e.z=s[14],Ci.copy(this);let c=1/r,h=1/o,f=1/a;return Ci.elements[0]*=c,Ci.elements[1]*=c,Ci.elements[2]*=c,Ci.elements[4]*=h,Ci.elements[5]*=h,Ci.elements[6]*=h,Ci.elements[8]*=f,Ci.elements[9]*=f,Ci.elements[10]*=f,n.setFromRotationMatrix(Ci),i.x=r,i.y=o,i.z=a,this}makePerspective(e,n,i,s,r,o,a=gs){let l=this.elements,c=2*r/(n-e),h=2*r/(i-s),f=(n+e)/(n-e),u=(i+s)/(i-s),m,x;if(a===gs)m=-(o+r)/(o-r),x=-2*o*r/(o-r);else if(a===vl)m=-o/(o-r),x=-o*r/(o-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+a);return l[0]=c,l[4]=0,l[8]=f,l[12]=0,l[1]=0,l[5]=h,l[9]=u,l[13]=0,l[2]=0,l[6]=0,l[10]=m,l[14]=x,l[3]=0,l[7]=0,l[11]=-1,l[15]=0,this}makeOrthographic(e,n,i,s,r,o,a=gs){let l=this.elements,c=1/(n-e),h=1/(i-s),f=1/(o-r),u=(n+e)*c,m=(i+s)*h,x,_;if(a===gs)x=(o+r)*f,_=-2*f;else if(a===vl)x=r*f,_=-1*f;else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+a);return l[0]=2*c,l[4]=0,l[8]=0,l[12]=-u,l[1]=0,l[5]=2*h,l[9]=0,l[13]=-m,l[2]=0,l[6]=0,l[10]=_,l[14]=-x,l[3]=0,l[7]=0,l[11]=0,l[15]=1,this}equals(e){let n=this.elements,i=e.elements;for(let s=0;s<16;s++)if(n[s]!==i[s])return!1;return!0}fromArray(e,n=0){for(let i=0;i<16;i++)this.elements[i]=e[i+n];return this}toArray(e=[],n=0){let i=this.elements;return e[n]=i[0],e[n+1]=i[1],e[n+2]=i[2],e[n+3]=i[3],e[n+4]=i[4],e[n+5]=i[5],e[n+6]=i[6],e[n+7]=i[7],e[n+8]=i[8],e[n+9]=i[9],e[n+10]=i[10],e[n+11]=i[11],e[n+12]=i[12],e[n+13]=i[13],e[n+14]=i[14],e[n+15]=i[15],e}},Gr=new Q,Ci=new Mt,n1=new Q(0,0,0),i1=new Q(1,1,1),Us=new Q,$a=new Q,ti=new Q,kd=new Mt,Id=new Xn,yn=class t{constructor(e=0,n=0,i=0,s=t.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=n,this._z=i,this._order=s}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,n,i,s=this._order){return this._x=e,this._y=n,this._z=i,this._order=s,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,n=this._order,i=!0){let s=e.elements,r=s[0],o=s[4],a=s[8],l=s[1],c=s[5],h=s[9],f=s[2],u=s[6],m=s[10];switch(n){case"XYZ":this._y=Math.asin(Wn(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-h,m),this._z=Math.atan2(-o,r)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-Wn(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(a,m),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-f,r),this._z=0);break;case"ZXY":this._x=Math.asin(Wn(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-f,m),this._z=Math.atan2(-o,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-Wn(f,-1,1)),Math.abs(f)<.9999999?(this._x=Math.atan2(u,m),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-o,c));break;case"YZX":this._z=Math.asin(Wn(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-f,r)):(this._x=0,this._y=Math.atan2(a,m));break;case"XZY":this._z=Math.asin(-Wn(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(a,r)):(this._x=Math.atan2(-h,m),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+n)}return this._order=n,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,n,i){return kd.makeRotationFromQuaternion(e),this.setFromRotationMatrix(kd,n,i)}setFromVector3(e,n=this._order){return this.set(e.x,e.y,e.z,n)}reorder(e){return Id.setFromEuler(this),this.setFromQuaternion(Id,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],n=0){return e[n]=this._x,e[n+1]=this._y,e[n+2]=this._z,e[n+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};yn.DEFAULT_ORDER="XYZ";var Sl=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},s1=0,Pd=new Q,qr=new Xn,fs=new Mt,Za=new Q,Jo=new Q,r1=new Q,o1=new Xn,Ld=new Q(1,0,0),Dd=new Q(0,1,0),Ud=new Q(0,0,1),Nd={type:"added"},a1={type:"removed"},Xr={type:"childadded",child:null},nh={type:"childremoved",child:null},Cn=class t extends Bs{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:s1++}),this.uuid=ha(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=t.DEFAULT_UP.clone();let e=new Q,n=new yn,i=new Xn,s=new Q(1,1,1);function r(){i.setFromEuler(n,!1)}function o(){n.setFromQuaternion(i,void 0,!1)}n._onChange(r),i._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:n},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:s},modelViewMatrix:{value:new Mt},normalMatrix:{value:new ut}}),this.matrix=new Mt,this.matrixWorld=new Mt,this.matrixAutoUpdate=t.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=t.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Sl,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,n){this.quaternion.setFromAxisAngle(e,n)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,n){return qr.setFromAxisAngle(e,n),this.quaternion.multiply(qr),this}rotateOnWorldAxis(e,n){return qr.setFromAxisAngle(e,n),this.quaternion.premultiply(qr),this}rotateX(e){return this.rotateOnAxis(Ld,e)}rotateY(e){return this.rotateOnAxis(Dd,e)}rotateZ(e){return this.rotateOnAxis(Ud,e)}translateOnAxis(e,n){return Pd.copy(e).applyQuaternion(this.quaternion),this.position.add(Pd.multiplyScalar(n)),this}translateX(e){return this.translateOnAxis(Ld,e)}translateY(e){return this.translateOnAxis(Dd,e)}translateZ(e){return this.translateOnAxis(Ud,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(fs.copy(this.matrixWorld).invert())}lookAt(e,n,i){e.isVector3?Za.copy(e):Za.set(e,n,i);let s=this.parent;this.updateWorldMatrix(!0,!1),Jo.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?fs.lookAt(Jo,Za,this.up):fs.lookAt(Za,Jo,this.up),this.quaternion.setFromRotationMatrix(fs),s&&(fs.extractRotation(s.matrixWorld),qr.setFromRotationMatrix(fs),this.quaternion.premultiply(qr.invert()))}add(e){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.add(arguments[n]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Nd),Xr.child=e,this.dispatchEvent(Xr),Xr.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let n=this.children.indexOf(e);return n!==-1&&(e.parent=null,this.children.splice(n,1),e.dispatchEvent(a1),nh.child=e,this.dispatchEvent(nh),nh.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),fs.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),fs.multiply(e.parent.matrixWorld)),e.applyMatrix4(fs),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Nd),Xr.child=e,this.dispatchEvent(Xr),Xr.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,n){if(this[e]===n)return this;for(let i=0,s=this.children.length;i<s;i++){let o=this.children[i].getObjectByProperty(e,n);if(o!==void 0)return o}}getObjectsByProperty(e,n,i=[]){this[e]===n&&i.push(this);let s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].getObjectsByProperty(e,n,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Jo,e,r1),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Jo,o1,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let n=this.matrixWorld.elements;return e.set(n[8],n[9],n[10]).normalize()}raycast(){}traverse(e){e(this);let n=this.children;for(let i=0,s=n.length;i<s;i++)n[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let n=this.children;for(let i=0,s=n.length;i<s;i++)n[i].traverseVisible(e)}traverseAncestors(e){let n=this.parent;n!==null&&(e(n),n.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let n=this.children;for(let i=0,s=n.length;i<s;i++)n[i].updateMatrixWorld(e)}updateWorldMatrix(e,n){let i=this.parent;if(e===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),n===!0){let s=this.children;for(let r=0,o=s.length;r<o;r++)s[r].updateWorldMatrix(!1,!0)}}toJSON(e){let n=e===void 0||typeof e=="string",i={};n&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.6,type:"Object",generator:"Object3D.toJSON"});let s={};s.uuid=this.uuid,s.type=this.type,this.name!==""&&(s.name=this.name),this.castShadow===!0&&(s.castShadow=!0),this.receiveShadow===!0&&(s.receiveShadow=!0),this.visible===!1&&(s.visible=!1),this.frustumCulled===!1&&(s.frustumCulled=!1),this.renderOrder!==0&&(s.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(s.userData=this.userData),s.layers=this.layers.mask,s.matrix=this.matrix.toArray(),s.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(s.matrixAutoUpdate=!1),this.isInstancedMesh&&(s.type="InstancedMesh",s.count=this.count,s.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(s.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(s.type="BatchedMesh",s.perObjectFrustumCulled=this.perObjectFrustumCulled,s.sortObjects=this.sortObjects,s.drawRanges=this._drawRanges,s.reservedRanges=this._reservedRanges,s.visibility=this._visibility,s.active=this._active,s.bounds=this._bounds.map(a=>({boxInitialized:a.boxInitialized,boxMin:a.box.min.toArray(),boxMax:a.box.max.toArray(),sphereInitialized:a.sphereInitialized,sphereRadius:a.sphere.radius,sphereCenter:a.sphere.center.toArray()})),s.maxInstanceCount=this._maxInstanceCount,s.maxVertexCount=this._maxVertexCount,s.maxIndexCount=this._maxIndexCount,s.geometryInitialized=this._geometryInitialized,s.geometryCount=this._geometryCount,s.matricesTexture=this._matricesTexture.toJSON(e),this._colorsTexture!==null&&(s.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(s.boundingSphere={center:s.boundingSphere.center.toArray(),radius:s.boundingSphere.radius}),this.boundingBox!==null&&(s.boundingBox={min:s.boundingBox.min.toArray(),max:s.boundingBox.max.toArray()}));function r(a,l){return a[l.uuid]===void 0&&(a[l.uuid]=l.toJSON(e)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?s.background=this.background.toJSON():this.background.isTexture&&(s.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(s.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){s.geometry=r(e.geometries,this.geometry);let a=this.geometry.parameters;if(a!==void 0&&a.shapes!==void 0){let l=a.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let f=l[c];r(e.shapes,f)}else r(e.shapes,l)}}if(this.isSkinnedMesh&&(s.bindMode=this.bindMode,s.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(e.skeletons,this.skeleton),s.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let a=[];for(let l=0,c=this.material.length;l<c;l++)a.push(r(e.materials,this.material[l]));s.material=a}else s.material=r(e.materials,this.material);if(this.children.length>0){s.children=[];for(let a=0;a<this.children.length;a++)s.children.push(this.children[a].toJSON(e).object)}if(this.animations.length>0){s.animations=[];for(let a=0;a<this.animations.length;a++){let l=this.animations[a];s.animations.push(r(e.animations,l))}}if(n){let a=o(e.geometries),l=o(e.materials),c=o(e.textures),h=o(e.images),f=o(e.shapes),u=o(e.skeletons),m=o(e.animations),x=o(e.nodes);a.length>0&&(i.geometries=a),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),f.length>0&&(i.shapes=f),u.length>0&&(i.skeletons=u),m.length>0&&(i.animations=m),x.length>0&&(i.nodes=x)}return i.object=s,i;function o(a){let l=[];for(let c in a){let h=a[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,n=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),n===!0)for(let i=0;i<e.children.length;i++){let s=e.children[i];this.add(s.clone())}return this}};Cn.DEFAULT_UP=new Q(0,1,0);Cn.DEFAULT_MATRIX_AUTO_UPDATE=!0;Cn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var ki=new Q,us=new Q,ih=new Q,ds=new Q,Yr=new Q,$r=new Q,Fd=new Q,sh=new Q,rh=new Q,oh=new Q,ah=new Tt,lh=new Tt,ch=new Tt,pr=class t{constructor(e=new Q,n=new Q,i=new Q){this.a=e,this.b=n,this.c=i}static getNormal(e,n,i,s){s.subVectors(i,n),ki.subVectors(e,n),s.cross(ki);let r=s.lengthSq();return r>0?s.multiplyScalar(1/Math.sqrt(r)):s.set(0,0,0)}static getBarycoord(e,n,i,s,r){ki.subVectors(s,n),us.subVectors(i,n),ih.subVectors(e,n);let o=ki.dot(ki),a=ki.dot(us),l=ki.dot(ih),c=us.dot(us),h=us.dot(ih),f=o*c-a*a;if(f===0)return r.set(0,0,0),null;let u=1/f,m=(c*l-a*h)*u,x=(o*h-a*l)*u;return r.set(1-m-x,x,m)}static containsPoint(e,n,i,s){return this.getBarycoord(e,n,i,s,ds)===null?!1:ds.x>=0&&ds.y>=0&&ds.x+ds.y<=1}static getInterpolation(e,n,i,s,r,o,a,l){return this.getBarycoord(e,n,i,s,ds)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,ds.x),l.addScaledVector(o,ds.y),l.addScaledVector(a,ds.z),l)}static getInterpolatedAttribute(e,n,i,s,r,o){return ah.setScalar(0),lh.setScalar(0),ch.setScalar(0),ah.fromBufferAttribute(e,n),lh.fromBufferAttribute(e,i),ch.fromBufferAttribute(e,s),o.setScalar(0),o.addScaledVector(ah,r.x),o.addScaledVector(lh,r.y),o.addScaledVector(ch,r.z),o}static isFrontFacing(e,n,i,s){return ki.subVectors(i,n),us.subVectors(e,n),ki.cross(us).dot(s)<0}set(e,n,i){return this.a.copy(e),this.b.copy(n),this.c.copy(i),this}setFromPointsAndIndices(e,n,i,s){return this.a.copy(e[n]),this.b.copy(e[i]),this.c.copy(e[s]),this}setFromAttributeAndIndices(e,n,i,s){return this.a.fromBufferAttribute(e,n),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,s),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return ki.subVectors(this.c,this.b),us.subVectors(this.a,this.b),ki.cross(us).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return t.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,n){return t.getBarycoord(e,this.a,this.b,this.c,n)}getInterpolation(e,n,i,s,r){return t.getInterpolation(e,this.a,this.b,this.c,n,i,s,r)}containsPoint(e){return t.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return t.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,n){let i=this.a,s=this.b,r=this.c,o,a;Yr.subVectors(s,i),$r.subVectors(r,i),sh.subVectors(e,i);let l=Yr.dot(sh),c=$r.dot(sh);if(l<=0&&c<=0)return n.copy(i);rh.subVectors(e,s);let h=Yr.dot(rh),f=$r.dot(rh);if(h>=0&&f<=h)return n.copy(s);let u=l*f-h*c;if(u<=0&&l>=0&&h<=0)return o=l/(l-h),n.copy(i).addScaledVector(Yr,o);oh.subVectors(e,r);let m=Yr.dot(oh),x=$r.dot(oh);if(x>=0&&m<=x)return n.copy(r);let _=m*c-l*x;if(_<=0&&c>=0&&x<=0)return a=c/(c-x),n.copy(i).addScaledVector($r,a);let g=h*x-m*f;if(g<=0&&f-h>=0&&m-x>=0)return Fd.subVectors(r,s),a=(f-h)/(f-h+(m-x)),n.copy(s).addScaledVector(Fd,a);let p=1/(g+_+u);return o=_*p,a=u*p,n.copy(i).addScaledVector(Yr,o).addScaledVector($r,a)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},D0={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ns={h:0,s:0,l:0},Ka={h:0,s:0,l:0};function hh(t,e,n){return n<0&&(n+=1),n>1&&(n-=1),n<1/6?t+(e-t)*6*n:n<1/2?e:n<2/3?t+(e-t)*6*(2/3-n):t}var We=class{constructor(e,n,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,n,i)}set(e,n,i){if(n===void 0&&i===void 0){let s=e;s&&s.isColor?this.copy(s):typeof s=="number"?this.setHex(s):typeof s=="string"&&this.setStyle(s)}else this.setRGB(e,n,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,n=yi){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,St.toWorkingColorSpace(this,n),this}setRGB(e,n,i,s=St.workingColorSpace){return this.r=e,this.g=n,this.b=i,St.toWorkingColorSpace(this,s),this}setHSL(e,n,i,s=St.workingColorSpace){if(e=$g(e,1),n=Wn(n,0,1),i=Wn(i,0,1),n===0)this.r=this.g=this.b=i;else{let r=i<=.5?i*(1+n):i+n-i*n,o=2*i-r;this.r=hh(o,r,e+1/3),this.g=hh(o,r,e),this.b=hh(o,r,e-1/3)}return St.toWorkingColorSpace(this,s),this}setStyle(e,n=yi){function i(r){r!==void 0&&parseFloat(r)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let s;if(s=/^(\w+)\(([^\)]*)\)/.exec(e)){let r,o=s[1],a=s[2];switch(o){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,n);if(r=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return i(r[4]),this.setRGB(Math.min(100,parseInt(r[1],10))/100,Math.min(100,parseInt(r[2],10))/100,Math.min(100,parseInt(r[3],10))/100,n);break;case"hsl":case"hsla":if(r=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,n);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(s=/^\#([A-Fa-f\d]+)$/.exec(e)){let r=s[1],o=r.length;if(o===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,n);if(o===6)return this.setHex(parseInt(r,16),n);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,n);return this}setColorName(e,n=yi){let i=D0[e.toLowerCase()];return i!==void 0?this.setHex(i,n):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=xs(e.r),this.g=xs(e.g),this.b=xs(e.b),this}copyLinearToSRGB(e){return this.r=io(e.r),this.g=io(e.g),this.b=io(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=yi){return St.fromWorkingColorSpace(An.copy(this),e),Math.round(Wn(An.r*255,0,255))*65536+Math.round(Wn(An.g*255,0,255))*256+Math.round(Wn(An.b*255,0,255))}getHexString(e=yi){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,n=St.workingColorSpace){St.fromWorkingColorSpace(An.copy(this),n);let i=An.r,s=An.g,r=An.b,o=Math.max(i,s,r),a=Math.min(i,s,r),l,c,h=(a+o)/2;if(a===o)l=0,c=0;else{let f=o-a;switch(c=h<=.5?f/(o+a):f/(2-o-a),o){case i:l=(s-r)/f+(s<r?6:0);break;case s:l=(r-i)/f+2;break;case r:l=(i-s)/f+4;break}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,n=St.workingColorSpace){return St.fromWorkingColorSpace(An.copy(this),n),e.r=An.r,e.g=An.g,e.b=An.b,e}getStyle(e=yi){St.fromWorkingColorSpace(An.copy(this),e);let n=An.r,i=An.g,s=An.b;return e!==yi?`color(${e} ${n.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`:`rgb(${Math.round(n*255)},${Math.round(i*255)},${Math.round(s*255)})`}offsetHSL(e,n,i){return this.getHSL(Ns),this.setHSL(Ns.h+e,Ns.s+n,Ns.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,n){return this.r=e.r+n.r,this.g=e.g+n.g,this.b=e.b+n.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,n){return this.r+=(e.r-this.r)*n,this.g+=(e.g-this.g)*n,this.b+=(e.b-this.b)*n,this}lerpColors(e,n,i){return this.r=e.r+(n.r-e.r)*i,this.g=e.g+(n.g-e.g)*i,this.b=e.b+(n.b-e.b)*i,this}lerpHSL(e,n){this.getHSL(Ns),e.getHSL(Ka);let i=Yc(Ns.h,Ka.h,n),s=Yc(Ns.s,Ka.s,n),r=Yc(Ns.l,Ka.l,n);return this.setHSL(i,s,r),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let n=this.r,i=this.g,s=this.b,r=e.elements;return this.r=r[0]*n+r[3]*i+r[6]*s,this.g=r[1]*n+r[4]*i+r[7]*s,this.b=r[2]*n+r[5]*i+r[8]*s,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,n=0){return this.r=e[n],this.g=e[n+1],this.b=e[n+2],this}toArray(e=[],n=0){return e[n]=this.r,e[n+1]=this.g,e[n+2]=this.b,e}fromBufferAttribute(e,n){return this.r=e.getX(n),this.g=e.getY(n),this.b=e.getZ(n),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},An=new We;We.NAMES=D0;var l1=0,_s=class extends Bs{static get type(){return"Material"}get type(){return this.constructor.type}set type(e){}constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:l1++}),this.uuid=ha(),this.name="",this.blending=to,this.side=Os,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=Mh,this.blendDst=wh,this.blendEquation=dr,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new We(0,0,0),this.blendAlpha=0,this.depthFunc=ro,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=_d,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Br,this.stencilZFail=Br,this.stencilZPass=Br,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let n in e){let i=e[n];if(i===void 0){console.warn(`THREE.Material: parameter '${n}' has value of undefined.`);continue}let s=this[n];if(s===void 0){console.warn(`THREE.Material: '${n}' is not a property of THREE.${this.type}.`);continue}s&&s.isColor?s.set(i):s&&s.isVector3&&i&&i.isVector3?s.copy(i):this[n]=i}}toJSON(e){let n=e===void 0||typeof e=="string";n&&(e={textures:{},images:{}});let i={metadata:{version:4.6,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(i.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.shadowSide!==null&&(i.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),this.blending!==to&&(i.blending=this.blending),this.side!==Os&&(i.side=this.side),this.vertexColors===!0&&(i.vertexColors=!0),this.opacity<1&&(i.opacity=this.opacity),this.transparent===!0&&(i.transparent=!0),this.blendSrc!==Mh&&(i.blendSrc=this.blendSrc),this.blendDst!==wh&&(i.blendDst=this.blendDst),this.blendEquation!==dr&&(i.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(i.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(i.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(i.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(i.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(i.blendAlpha=this.blendAlpha),this.depthFunc!==ro&&(i.depthFunc=this.depthFunc),this.depthTest===!1&&(i.depthTest=this.depthTest),this.depthWrite===!1&&(i.depthWrite=this.depthWrite),this.colorWrite===!1&&(i.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(i.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==_d&&(i.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(i.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(i.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==Br&&(i.stencilFail=this.stencilFail),this.stencilZFail!==Br&&(i.stencilZFail=this.stencilZFail),this.stencilZPass!==Br&&(i.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(i.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(i.rotation=this.rotation),this.polygonOffset===!0&&(i.polygonOffset=!0),this.polygonOffsetFactor!==0&&(i.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(i.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(i.linewidth=this.linewidth),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.dithering===!0&&(i.dithering=!0),this.alphaTest>0&&(i.alphaTest=this.alphaTest),this.alphaHash===!0&&(i.alphaHash=!0),this.alphaToCoverage===!0&&(i.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(i.premultipliedAlpha=!0),this.forceSinglePass===!0&&(i.forceSinglePass=!0),this.wireframe===!0&&(i.wireframe=!0),this.wireframeLinewidth>1&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(i.flatShading=!0),this.visible===!1&&(i.visible=!1),this.toneMapped===!1&&(i.toneMapped=!1),this.fog===!1&&(i.fog=!1),Object.keys(this.userData).length>0&&(i.userData=this.userData);function s(r){let o=[];for(let a in r){let l=r[a];delete l.metadata,o.push(l)}return o}if(n){let r=s(e.textures),o=s(e.images);r.length>0&&(i.textures=r),o.length>0&&(i.images=o)}return i}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let n=e.clippingPlanes,i=null;if(n!==null){let s=n.length;i=new Array(s);for(let r=0;r!==s;++r)i[r]=n[r].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}onBuild(){console.warn("Material: onBuild() has been removed.")}},Yn=class extends _s{static get type(){return"MeshBasicMaterial"}constructor(e){super(),this.isMeshBasicMaterial=!0,this.color=new We(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new yn,this.combine=Wl,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}};var nn=new Q,Ja=new tt,Ht=class{constructor(e,n,i=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,this.name="",this.array=e,this.itemSize=n,this.count=e!==void 0?e.length/n:0,this.normalized=i,this.usage=bd,this.updateRanges=[],this.gpuType=Zi,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,n){this.updateRanges.push({start:e,count:n})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,n,i){e*=this.itemSize,i*=n.itemSize;for(let s=0,r=this.itemSize;s<r;s++)this.array[e+s]=n.array[i+s];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let n=0,i=this.count;n<i;n++)Ja.fromBufferAttribute(this,n),Ja.applyMatrix3(e),this.setXY(n,Ja.x,Ja.y);else if(this.itemSize===3)for(let n=0,i=this.count;n<i;n++)nn.fromBufferAttribute(this,n),nn.applyMatrix3(e),this.setXYZ(n,nn.x,nn.y,nn.z);return this}applyMatrix4(e){for(let n=0,i=this.count;n<i;n++)nn.fromBufferAttribute(this,n),nn.applyMatrix4(e),this.setXYZ(n,nn.x,nn.y,nn.z);return this}applyNormalMatrix(e){for(let n=0,i=this.count;n<i;n++)nn.fromBufferAttribute(this,n),nn.applyNormalMatrix(e),this.setXYZ(n,nn.x,nn.y,nn.z);return this}transformDirection(e){for(let n=0,i=this.count;n<i;n++)nn.fromBufferAttribute(this,n),nn.transformDirection(e),this.setXYZ(n,nn.x,nn.y,nn.z);return this}set(e,n=0){return this.array.set(e,n),this}getComponent(e,n){let i=this.array[e*this.itemSize+n];return this.normalized&&(i=$o(i,this.array)),i}setComponent(e,n,i){return this.normalized&&(i=Vn(i,this.array)),this.array[e*this.itemSize+n]=i,this}getX(e){let n=this.array[e*this.itemSize];return this.normalized&&(n=$o(n,this.array)),n}setX(e,n){return this.normalized&&(n=Vn(n,this.array)),this.array[e*this.itemSize]=n,this}getY(e){let n=this.array[e*this.itemSize+1];return this.normalized&&(n=$o(n,this.array)),n}setY(e,n){return this.normalized&&(n=Vn(n,this.array)),this.array[e*this.itemSize+1]=n,this}getZ(e){let n=this.array[e*this.itemSize+2];return this.normalized&&(n=$o(n,this.array)),n}setZ(e,n){return this.normalized&&(n=Vn(n,this.array)),this.array[e*this.itemSize+2]=n,this}getW(e){let n=this.array[e*this.itemSize+3];return this.normalized&&(n=$o(n,this.array)),n}setW(e,n){return this.normalized&&(n=Vn(n,this.array)),this.array[e*this.itemSize+3]=n,this}setXY(e,n,i){return e*=this.itemSize,this.normalized&&(n=Vn(n,this.array),i=Vn(i,this.array)),this.array[e+0]=n,this.array[e+1]=i,this}setXYZ(e,n,i,s){return e*=this.itemSize,this.normalized&&(n=Vn(n,this.array),i=Vn(i,this.array),s=Vn(s,this.array)),this.array[e+0]=n,this.array[e+1]=i,this.array[e+2]=s,this}setXYZW(e,n,i,s,r){return e*=this.itemSize,this.normalized&&(n=Vn(n,this.array),i=Vn(i,this.array),s=Vn(s,this.array),r=Vn(r,this.array)),this.array[e+0]=n,this.array[e+1]=i,this.array[e+2]=s,this.array[e+3]=r,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==bd&&(e.usage=this.usage),e}};var ho=class extends Ht{constructor(e,n,i){super(new Uint16Array(e),n,i)}};var fo=class extends Ht{constructor(e,n,i){super(new Uint32Array(e),n,i)}};var it=class extends Ht{constructor(e,n,i){super(new Float32Array(e),n,i)}},c1=0,xi=new Mt,fh=new Cn,Zr=new Q,ni=new vs,jo=new vs,dn=new Q,kt=class t extends Bs{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:c1++}),this.uuid=ha(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(L0(e)?fo:ho)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,n){return this.attributes[e]=n,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,n,i=0){this.groups.push({start:e,count:n,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,n){this.drawRange.start=e,this.drawRange.count=n}applyMatrix4(e){let n=this.attributes.position;n!==void 0&&(n.applyMatrix4(e),n.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let r=new ut().getNormalMatrix(e);i.applyNormalMatrix(r),i.needsUpdate=!0}let s=this.attributes.tangent;return s!==void 0&&(s.transformDirection(e),s.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return xi.makeRotationFromQuaternion(e),this.applyMatrix4(xi),this}rotateX(e){return xi.makeRotationX(e),this.applyMatrix4(xi),this}rotateY(e){return xi.makeRotationY(e),this.applyMatrix4(xi),this}rotateZ(e){return xi.makeRotationZ(e),this.applyMatrix4(xi),this}translate(e,n,i){return xi.makeTranslation(e,n,i),this.applyMatrix4(xi),this}scale(e,n,i){return xi.makeScale(e,n,i),this.applyMatrix4(xi),this}lookAt(e){return fh.lookAt(e),fh.updateMatrix(),this.applyMatrix4(fh.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Zr).negate(),this.translate(Zr.x,Zr.y,Zr.z),this}setFromPoints(e){let n=this.getAttribute("position");if(n===void 0){let i=[];for(let s=0,r=e.length;s<r;s++){let o=e[s];i.push(o.x,o.y,o.z||0)}this.setAttribute("position",new it(i,3))}else{for(let i=0,s=n.count;i<s;i++){let r=e[i];n.setXYZ(i,r.x,r.y,r.z||0)}e.length>n.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),n.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new vs);let e=this.attributes.position,n=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new Q(-1/0,-1/0,-1/0),new Q(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),n)for(let i=0,s=n.length;i<s;i++){let r=n[i];ni.setFromBufferAttribute(r),this.morphTargetsRelative?(dn.addVectors(this.boundingBox.min,ni.min),this.boundingBox.expandByPoint(dn),dn.addVectors(this.boundingBox.max,ni.max),this.boundingBox.expandByPoint(dn)):(this.boundingBox.expandByPoint(ni.min),this.boundingBox.expandByPoint(ni.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new zs);let e=this.attributes.position,n=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new Q,1/0);return}if(e){let i=this.boundingSphere.center;if(ni.setFromBufferAttribute(e),n)for(let r=0,o=n.length;r<o;r++){let a=n[r];jo.setFromBufferAttribute(a),this.morphTargetsRelative?(dn.addVectors(ni.min,jo.min),ni.expandByPoint(dn),dn.addVectors(ni.max,jo.max),ni.expandByPoint(dn)):(ni.expandByPoint(jo.min),ni.expandByPoint(jo.max))}ni.getCenter(i);let s=0;for(let r=0,o=e.count;r<o;r++)dn.fromBufferAttribute(e,r),s=Math.max(s,i.distanceToSquared(dn));if(n)for(let r=0,o=n.length;r<o;r++){let a=n[r],l=this.morphTargetsRelative;for(let c=0,h=a.count;c<h;c++)dn.fromBufferAttribute(a,c),l&&(Zr.fromBufferAttribute(e,c),dn.add(Zr)),s=Math.max(s,i.distanceToSquared(dn))}this.boundingSphere.radius=Math.sqrt(s),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,n=this.attributes;if(e===null||n.position===void 0||n.normal===void 0||n.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=n.position,s=n.normal,r=n.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new Ht(new Float32Array(4*i.count),4));let o=this.getAttribute("tangent"),a=[],l=[];for(let M=0;M<i.count;M++)a[M]=new Q,l[M]=new Q;let c=new Q,h=new Q,f=new Q,u=new tt,m=new tt,x=new tt,_=new Q,g=new Q;function p(M,d,b){c.fromBufferAttribute(i,M),h.fromBufferAttribute(i,d),f.fromBufferAttribute(i,b),u.fromBufferAttribute(r,M),m.fromBufferAttribute(r,d),x.fromBufferAttribute(r,b),h.sub(c),f.sub(c),m.sub(u),x.sub(u);let N=1/(m.x*x.y-x.x*m.y);isFinite(N)&&(_.copy(h).multiplyScalar(x.y).addScaledVector(f,-m.y).multiplyScalar(N),g.copy(f).multiplyScalar(m.x).addScaledVector(h,-x.x).multiplyScalar(N),a[M].add(_),a[d].add(_),a[b].add(_),l[M].add(g),l[d].add(g),l[b].add(g))}let S=this.groups;S.length===0&&(S=[{start:0,count:e.count}]);for(let M=0,d=S.length;M<d;++M){let b=S[M],N=b.start,X=b.count;for(let J=N,ie=N+X;J<ie;J+=3)p(e.getX(J+0),e.getX(J+1),e.getX(J+2))}let A=new Q,y=new Q,k=new Q,R=new Q;function I(M){k.fromBufferAttribute(s,M),R.copy(k);let d=a[M];A.copy(d),A.sub(k.multiplyScalar(k.dot(d))).normalize(),y.crossVectors(R,d);let N=y.dot(l[M])<0?-1:1;o.setXYZW(M,A.x,A.y,A.z,N)}for(let M=0,d=S.length;M<d;++M){let b=S[M],N=b.start,X=b.count;for(let J=N,ie=N+X;J<ie;J+=3)I(e.getX(J+0)),I(e.getX(J+1)),I(e.getX(J+2))}}computeVertexNormals(){let e=this.index,n=this.getAttribute("position");if(n!==void 0){let i=this.getAttribute("normal");if(i===void 0)i=new Ht(new Float32Array(n.count*3),3),this.setAttribute("normal",i);else for(let u=0,m=i.count;u<m;u++)i.setXYZ(u,0,0,0);let s=new Q,r=new Q,o=new Q,a=new Q,l=new Q,c=new Q,h=new Q,f=new Q;if(e)for(let u=0,m=e.count;u<m;u+=3){let x=e.getX(u+0),_=e.getX(u+1),g=e.getX(u+2);s.fromBufferAttribute(n,x),r.fromBufferAttribute(n,_),o.fromBufferAttribute(n,g),h.subVectors(o,r),f.subVectors(s,r),h.cross(f),a.fromBufferAttribute(i,x),l.fromBufferAttribute(i,_),c.fromBufferAttribute(i,g),a.add(h),l.add(h),c.add(h),i.setXYZ(x,a.x,a.y,a.z),i.setXYZ(_,l.x,l.y,l.z),i.setXYZ(g,c.x,c.y,c.z)}else for(let u=0,m=n.count;u<m;u+=3)s.fromBufferAttribute(n,u+0),r.fromBufferAttribute(n,u+1),o.fromBufferAttribute(n,u+2),h.subVectors(o,r),f.subVectors(s,r),h.cross(f),i.setXYZ(u+0,h.x,h.y,h.z),i.setXYZ(u+1,h.x,h.y,h.z),i.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let n=0,i=e.count;n<i;n++)dn.fromBufferAttribute(e,n),dn.normalize(),e.setXYZ(n,dn.x,dn.y,dn.z)}toNonIndexed(){function e(a,l){let c=a.array,h=a.itemSize,f=a.normalized,u=new c.constructor(l.length*h),m=0,x=0;for(let _=0,g=l.length;_<g;_++){a.isInterleavedBufferAttribute?m=l[_]*a.data.stride+a.offset:m=l[_]*h;for(let p=0;p<h;p++)u[x++]=c[m++]}return new Ht(u,h,f)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let n=new t,i=this.index.array,s=this.attributes;for(let a in s){let l=s[a],c=e(l,i);n.setAttribute(a,c)}let r=this.morphAttributes;for(let a in r){let l=[],c=r[a];for(let h=0,f=c.length;h<f;h++){let u=c[h],m=e(u,i);l.push(m)}n.morphAttributes[a]=l}n.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let a=0,l=o.length;a<l;a++){let c=o[a];n.addGroup(c.start,c.count,c.materialIndex)}return n}toJSON(){let e={metadata:{version:4.6,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let n=this.index;n!==null&&(e.data.index={type:n.array.constructor.name,array:Array.prototype.slice.call(n.array)});let i=this.attributes;for(let l in i){let c=i[l];e.data.attributes[l]=c.toJSON(e.data)}let s={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let f=0,u=c.length;f<u;f++){let m=c[f];h.push(m.toJSON(e.data))}h.length>0&&(s[l]=h,r=!0)}r&&(e.data.morphAttributes=s,e.data.morphTargetsRelative=this.morphTargetsRelative);let o=this.groups;o.length>0&&(e.data.groups=JSON.parse(JSON.stringify(o)));let a=this.boundingSphere;return a!==null&&(e.data.boundingSphere={center:a.center.toArray(),radius:a.radius}),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let n={};this.name=e.name;let i=e.index;i!==null&&this.setIndex(i.clone(n));let s=e.attributes;for(let c in s){let h=s[c];this.setAttribute(c,h.clone(n))}let r=e.morphAttributes;for(let c in r){let h=[],f=r[c];for(let u=0,m=f.length;u<m;u++)h.push(f[u].clone(n));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let o=e.groups;for(let c=0,h=o.length;c<h;c++){let f=o[c];this.addGroup(f.start,f.count,f.materialIndex)}let a=e.boundingBox;a!==null&&(this.boundingBox=a.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},Od=new Mt,lr=new wl,ja=new zs,Bd=new Q,Qa=new Q,el=new Q,tl=new Q,uh=new Q,nl=new Q,zd=new Q,il=new Q,Ct=class extends Cn{constructor(e=new kt,n=new Yn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=n,this.updateMorphTargets()}copy(e,n){return super.copy(e,n),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let n=this.geometry.morphAttributes,i=Object.keys(n);if(i.length>0){let s=n[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){let a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}getVertexPosition(e,n){let i=this.geometry,s=i.attributes.position,r=i.morphAttributes.position,o=i.morphTargetsRelative;n.fromBufferAttribute(s,e);let a=this.morphTargetInfluences;if(r&&a){nl.set(0,0,0);for(let l=0,c=r.length;l<c;l++){let h=a[l],f=r[l];h!==0&&(uh.fromBufferAttribute(f,e),o?nl.addScaledVector(uh,h):nl.addScaledVector(uh.sub(n),h))}n.add(nl)}return n}raycast(e,n){let i=this.geometry,s=this.material,r=this.matrixWorld;s!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),ja.copy(i.boundingSphere),ja.applyMatrix4(r),lr.copy(e.ray).recast(e.near),!(ja.containsPoint(lr.origin)===!1&&(lr.intersectSphere(ja,Bd)===null||lr.origin.distanceToSquared(Bd)>(e.far-e.near)**2))&&(Od.copy(r).invert(),lr.copy(e.ray).applyMatrix4(Od),!(i.boundingBox!==null&&lr.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(e,n,lr)))}_computeIntersections(e,n,i){let s,r=this.geometry,o=this.material,a=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,f=r.attributes.normal,u=r.groups,m=r.drawRange;if(a!==null)if(Array.isArray(o))for(let x=0,_=u.length;x<_;x++){let g=u[x],p=o[g.materialIndex],S=Math.max(g.start,m.start),A=Math.min(a.count,Math.min(g.start+g.count,m.start+m.count));for(let y=S,k=A;y<k;y+=3){let R=a.getX(y),I=a.getX(y+1),M=a.getX(y+2);s=sl(this,p,e,i,c,h,f,R,I,M),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=g.materialIndex,n.push(s))}}else{let x=Math.max(0,m.start),_=Math.min(a.count,m.start+m.count);for(let g=x,p=_;g<p;g+=3){let S=a.getX(g),A=a.getX(g+1),y=a.getX(g+2);s=sl(this,o,e,i,c,h,f,S,A,y),s&&(s.faceIndex=Math.floor(g/3),n.push(s))}}else if(l!==void 0)if(Array.isArray(o))for(let x=0,_=u.length;x<_;x++){let g=u[x],p=o[g.materialIndex],S=Math.max(g.start,m.start),A=Math.min(l.count,Math.min(g.start+g.count,m.start+m.count));for(let y=S,k=A;y<k;y+=3){let R=y,I=y+1,M=y+2;s=sl(this,p,e,i,c,h,f,R,I,M),s&&(s.faceIndex=Math.floor(y/3),s.face.materialIndex=g.materialIndex,n.push(s))}}else{let x=Math.max(0,m.start),_=Math.min(l.count,m.start+m.count);for(let g=x,p=_;g<p;g+=3){let S=g,A=g+1,y=g+2;s=sl(this,o,e,i,c,h,f,S,A,y),s&&(s.faceIndex=Math.floor(g/3),n.push(s))}}}};function h1(t,e,n,i,s,r,o,a){let l;if(e.side===Gn?l=i.intersectTriangle(o,r,s,!0,a):l=i.intersectTriangle(s,r,o,e.side===Os,a),l===null)return null;il.copy(a),il.applyMatrix4(t.matrixWorld);let c=n.ray.origin.distanceTo(il);return c<n.near||c>n.far?null:{distance:c,point:il.clone(),object:t}}function sl(t,e,n,i,s,r,o,a,l,c){t.getVertexPosition(a,Qa),t.getVertexPosition(l,el),t.getVertexPosition(c,tl);let h=h1(t,e,n,i,Qa,el,tl,zd);if(h){let f=new Q;pr.getBarycoord(zd,Qa,el,tl,f),s&&(h.uv=pr.getInterpolatedAttribute(s,a,l,c,f,new tt)),r&&(h.uv1=pr.getInterpolatedAttribute(r,a,l,c,f,new tt)),o&&(h.normal=pr.getInterpolatedAttribute(o,a,l,c,f,new Q),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let u={a,b:l,c,normal:new Q,materialIndex:0};pr.getNormal(Qa,el,tl,u.normal),h.face=u,h.barycoord=f}return h}var _r=class t extends kt{constructor(e=1,n=1,i=1,s=1,r=1,o=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:n,depth:i,widthSegments:s,heightSegments:r,depthSegments:o};let a=this;s=Math.floor(s),r=Math.floor(r),o=Math.floor(o);let l=[],c=[],h=[],f=[],u=0,m=0;x("z","y","x",-1,-1,i,n,e,o,r,0),x("z","y","x",1,-1,i,n,-e,o,r,1),x("x","z","y",1,1,e,i,n,s,o,2),x("x","z","y",1,-1,e,i,-n,s,o,3),x("x","y","z",1,-1,e,n,i,s,r,4),x("x","y","z",-1,-1,e,n,-i,s,r,5),this.setIndex(l),this.setAttribute("position",new it(c,3)),this.setAttribute("normal",new it(h,3)),this.setAttribute("uv",new it(f,2));function x(_,g,p,S,A,y,k,R,I,M,d){let b=y/I,N=k/M,X=y/2,J=k/2,ie=R/2,ae=I+1,V=M+1,he=0,ne=0,we=new Q;for(let E=0;E<V;E++){let C=E*N-J;for(let $=0;$<ae;$++){let te=$*b-X;we[_]=te*S,we[g]=C*A,we[p]=ie,c.push(we.x,we.y,we.z),we[_]=0,we[g]=0,we[p]=R>0?1:-1,h.push(we.x,we.y,we.z),f.push($/I),f.push(1-E/M),he+=1}}for(let E=0;E<M;E++)for(let C=0;C<I;C++){let $=u+C+ae*E,te=u+C+ae*(E+1),W=u+(C+1)+ae*(E+1),B=u+(C+1)+ae*E;l.push($,te,B),l.push(te,W,B),ne+=6}a.addGroup(m,ne,d),m+=ne,u+=he}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};function uo(t){let e={};for(let n in t){e[n]={};for(let i in t[n]){let s=t[n][i];s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)?s.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[n][i]=null):e[n][i]=s.clone():Array.isArray(s)?e[n][i]=s.slice():e[n][i]=s}}return e}function Nn(t){let e={};for(let n=0;n<t.length;n++){let i=uo(t[n]);for(let s in i)e[s]=i[s]}return e}function f1(t){let e=[];for(let n=0;n<t.length;n++)e.push(t[n].clone());return e}function U0(t){let e=t.getRenderTarget();return e===null?t.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:St.workingColorSpace}var yo={clone:uo,merge:Nn},u1=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,d1=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,$t=class extends _s{static get type(){return"ShaderMaterial"}constructor(e){super(),this.isShaderMaterial=!0,this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=u1,this.fragmentShader=d1,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=uo(e.uniforms),this.uniformsGroups=f1(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){let n=super.toJSON(e);n.glslVersion=this.glslVersion,n.uniforms={};for(let s in this.uniforms){let o=this.uniforms[s].value;o&&o.isTexture?n.uniforms[s]={type:"t",value:o.toJSON(e).uuid}:o&&o.isColor?n.uniforms[s]={type:"c",value:o.getHex()}:o&&o.isVector2?n.uniforms[s]={type:"v2",value:o.toArray()}:o&&o.isVector3?n.uniforms[s]={type:"v3",value:o.toArray()}:o&&o.isVector4?n.uniforms[s]={type:"v4",value:o.toArray()}:o&&o.isMatrix3?n.uniforms[s]={type:"m3",value:o.toArray()}:o&&o.isMatrix4?n.uniforms[s]={type:"m4",value:o.toArray()}:n.uniforms[s]={value:o}}Object.keys(this.defines).length>0&&(n.defines=this.defines),n.vertexShader=this.vertexShader,n.fragmentShader=this.fragmentShader,n.lights=this.lights,n.clipping=this.clipping;let i={};for(let s in this.extensions)this.extensions[s]===!0&&(i[s]=!0);return Object.keys(i).length>0&&(n.extensions=i),n}},Tl=class extends Cn{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Mt,this.projectionMatrix=new Mt,this.projectionMatrixInverse=new Mt,this.coordinateSystem=gs}copy(e,n){return super.copy(e,n),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,n){super.updateWorldMatrix(e,n),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},Fs=new Q,Hd=new tt,Vd=new tt,Rn=class extends Tl{constructor(e=50,n=1,i=.1,s=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=s,this.focus=10,this.aspect=n,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,n){return super.copy(e,n),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let n=.5*this.getFilmHeight()/e;this.fov=lf*2*Math.atan(n),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(Xc*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return lf*2*Math.atan(Math.tan(Xc*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,n,i){Fs.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Fs.x,Fs.y).multiplyScalar(-e/Fs.z),Fs.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(Fs.x,Fs.y).multiplyScalar(-e/Fs.z)}getViewSize(e,n){return this.getViewBounds(e,Hd,Vd),n.subVectors(Vd,Hd)}setViewOffset(e,n,i,s,r,o){this.aspect=e/n,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=n,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,n=e*Math.tan(Xc*.5*this.fov)/this.zoom,i=2*n,s=this.aspect*i,r=-.5*s,o=this.view;if(this.view!==null&&this.view.enabled){let l=o.fullWidth,c=o.fullHeight;r+=o.offsetX*s/l,n-=o.offsetY*i/c,s*=o.width/l,i*=o.height/c}let a=this.filmOffset;a!==0&&(r+=e*a/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+s,n,n-i,e,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let n=super.toJSON(e);return n.object.fov=this.fov,n.object.zoom=this.zoom,n.object.near=this.near,n.object.far=this.far,n.object.focus=this.focus,n.object.aspect=this.aspect,this.view!==null&&(n.object.view=Object.assign({},this.view)),n.object.filmGauge=this.filmGauge,n.object.filmOffset=this.filmOffset,n}},Kr=-90,Jr=1,uf=class extends Cn{constructor(e,n,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let s=new Rn(Kr,Jr,e,n);s.layers=this.layers,this.add(s);let r=new Rn(Kr,Jr,e,n);r.layers=this.layers,this.add(r);let o=new Rn(Kr,Jr,e,n);o.layers=this.layers,this.add(o);let a=new Rn(Kr,Jr,e,n);a.layers=this.layers,this.add(a);let l=new Rn(Kr,Jr,e,n);l.layers=this.layers,this.add(l);let c=new Rn(Kr,Jr,e,n);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,n=this.children.concat(),[i,s,r,o,a,l]=n;for(let c of n)this.remove(c);if(e===gs)i.up.set(0,1,0),i.lookAt(1,0,0),s.up.set(0,1,0),s.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),o.up.set(0,0,1),o.lookAt(0,-1,0),a.up.set(0,1,0),a.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(e===vl)i.up.set(0,-1,0),i.lookAt(-1,0,0),s.up.set(0,-1,0),s.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),o.up.set(0,0,-1),o.lookAt(0,-1,0),a.up.set(0,-1,0),a.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of n)this.add(c),c.updateMatrixWorld()}update(e,n){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:s}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[r,o,a,l,c,h]=this.children,f=e.getRenderTarget(),u=e.getActiveCubeFace(),m=e.getActiveMipmapLevel(),x=e.xr.enabled;e.xr.enabled=!1;let _=i.texture.generateMipmaps;i.texture.generateMipmaps=!1,e.setRenderTarget(i,0,s),e.render(n,r),e.setRenderTarget(i,1,s),e.render(n,o),e.setRenderTarget(i,2,s),e.render(n,a),e.setRenderTarget(i,3,s),e.render(n,l),e.setRenderTarget(i,4,s),e.render(n,c),i.texture.generateMipmaps=_,e.setRenderTarget(i,5,s),e.render(n,h),e.setRenderTarget(f,u,m),e.xr.enabled=x,i.texture.needsPMREMUpdate=!0}},El=class extends qn{constructor(e,n,i,s,r,o,a,l,c,h){e=e!==void 0?e:[],n=n!==void 0?n:oo,super(e,n,i,s,r,o,a,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},df=class extends xn{constructor(e=1,n={}){super(e,e,n),this.isWebGLCubeRenderTarget=!0;let i={width:e,height:e,depth:1},s=[i,i,i,i,i,i];this.texture=new El(s,n.mapping,n.wrapS,n.wrapT,n.magFilter,n.minFilter,n.format,n.type,n.anisotropy,n.colorSpace),this.texture.isRenderTargetTexture=!0,this.texture.generateMipmaps=n.generateMipmaps!==void 0?n.generateMipmaps:!1,this.texture.minFilter=n.minFilter!==void 0?n.minFilter:$i}fromEquirectangularTexture(e,n){this.texture.type=n.type,this.texture.colorSpace=n.colorSpace,this.texture.generateMipmaps=n.generateMipmaps,this.texture.minFilter=n.minFilter,this.texture.magFilter=n.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},s=new _r(5,5,5),r=new $t({name:"CubemapFromEquirect",uniforms:uo(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:Gn,blending:Ki});r.uniforms.tEquirect.value=n;let o=new Ct(s,r),a=n.minFilter;return n.minFilter===xr&&(n.minFilter=$i),new uf(1,10,this).update(e,o),n.minFilter=a,o.geometry.dispose(),o.material.dispose(),this}clear(e,n,i,s){let r=e.getRenderTarget();for(let o=0;o<6;o++)e.setRenderTarget(this,o),e.clear(n,i,s);e.setRenderTarget(r)}},dh=new Q,p1=new Q,m1=new ut,ms=class{constructor(e=new Q(1,0,0),n=0){this.isPlane=!0,this.normal=e,this.constant=n}set(e,n){return this.normal.copy(e),this.constant=n,this}setComponents(e,n,i,s){return this.normal.set(e,n,i),this.constant=s,this}setFromNormalAndCoplanarPoint(e,n){return this.normal.copy(e),this.constant=-n.dot(this.normal),this}setFromCoplanarPoints(e,n,i){let s=dh.subVectors(i,n).cross(p1.subVectors(e,n)).normalize();return this.setFromNormalAndCoplanarPoint(s,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,n){return n.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,n){let i=e.delta(dh),s=this.normal.dot(i);if(s===0)return this.distanceToPoint(e.start)===0?n.copy(e.start):null;let r=-(e.start.dot(this.normal)+this.constant)/s;return r<0||r>1?null:n.copy(e.start).addScaledVector(i,r)}intersectsLine(e){let n=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return n<0&&i>0||i<0&&n>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,n){let i=n||m1.getNormalMatrix(e),s=this.coplanarPoint(dh).applyMatrix4(e),r=this.normal.applyMatrix3(i).normalize();return this.constant=-s.dot(r),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},cr=new zs,rl=new Q,oa=class{constructor(e=new ms,n=new ms,i=new ms,s=new ms,r=new ms,o=new ms){this.planes=[e,n,i,s,r,o]}set(e,n,i,s,r,o){let a=this.planes;return a[0].copy(e),a[1].copy(n),a[2].copy(i),a[3].copy(s),a[4].copy(r),a[5].copy(o),this}copy(e){let n=this.planes;for(let i=0;i<6;i++)n[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,n=gs){let i=this.planes,s=e.elements,r=s[0],o=s[1],a=s[2],l=s[3],c=s[4],h=s[5],f=s[6],u=s[7],m=s[8],x=s[9],_=s[10],g=s[11],p=s[12],S=s[13],A=s[14],y=s[15];if(i[0].setComponents(l-r,u-c,g-m,y-p).normalize(),i[1].setComponents(l+r,u+c,g+m,y+p).normalize(),i[2].setComponents(l+o,u+h,g+x,y+S).normalize(),i[3].setComponents(l-o,u-h,g-x,y-S).normalize(),i[4].setComponents(l-a,u-f,g-_,y-A).normalize(),n===gs)i[5].setComponents(l+a,u+f,g+_,y+A).normalize();else if(n===vl)i[5].setComponents(a,f,_,A).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+n);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),cr.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let n=e.geometry;n.boundingSphere===null&&n.computeBoundingSphere(),cr.copy(n.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(cr)}intersectsSprite(e){return cr.center.set(0,0,0),cr.radius=.7071067811865476,cr.applyMatrix4(e.matrixWorld),this.intersectsSphere(cr)}intersectsSphere(e){let n=this.planes,i=e.center,s=-e.radius;for(let r=0;r<6;r++)if(n[r].distanceToPoint(i)<s)return!1;return!0}intersectsBox(e){let n=this.planes;for(let i=0;i<6;i++){let s=n[i];if(rl.x=s.normal.x>0?e.max.x:e.min.x,rl.y=s.normal.y>0?e.max.y:e.min.y,rl.z=s.normal.z>0?e.max.z:e.min.z,s.distanceToPoint(rl)<0)return!1}return!0}containsPoint(e){let n=this.planes;for(let i=0;i<6;i++)if(n[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};function N0(){let t=null,e=!1,n=null,i=null;function s(r,o){n(r,o),i=t.requestAnimationFrame(s)}return{start:function(){e!==!0&&n!==null&&(i=t.requestAnimationFrame(s),e=!0)},stop:function(){t.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(r){n=r},setContext:function(r){t=r}}}function g1(t){let e=new WeakMap;function n(a,l){let c=a.array,h=a.usage,f=c.byteLength,u=t.createBuffer();t.bindBuffer(l,u),t.bufferData(l,c,h),a.onUploadCallback();let m;if(c instanceof Float32Array)m=t.FLOAT;else if(c instanceof Uint16Array)a.isFloat16BufferAttribute?m=t.HALF_FLOAT:m=t.UNSIGNED_SHORT;else if(c instanceof Int16Array)m=t.SHORT;else if(c instanceof Uint32Array)m=t.UNSIGNED_INT;else if(c instanceof Int32Array)m=t.INT;else if(c instanceof Int8Array)m=t.BYTE;else if(c instanceof Uint8Array)m=t.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)m=t.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:u,type:m,bytesPerElement:c.BYTES_PER_ELEMENT,version:a.version,size:f}}function i(a,l,c){let h=l.array,f=l.updateRanges;if(t.bindBuffer(c,a),f.length===0)t.bufferSubData(c,0,h);else{f.sort((m,x)=>m.start-x.start);let u=0;for(let m=1;m<f.length;m++){let x=f[u],_=f[m];_.start<=x.start+x.count+1?x.count=Math.max(x.count,_.start+_.count-x.start):(++u,f[u]=_)}f.length=u+1;for(let m=0,x=f.length;m<x;m++){let _=f[m];t.bufferSubData(c,_.start*h.BYTES_PER_ELEMENT,h,_.start,_.count)}l.clearUpdateRanges()}l.onUploadCallback()}function s(a){return a.isInterleavedBufferAttribute&&(a=a.data),e.get(a)}function r(a){a.isInterleavedBufferAttribute&&(a=a.data);let l=e.get(a);l&&(t.deleteBuffer(l.buffer),e.delete(a))}function o(a,l){if(a.isInterleavedBufferAttribute&&(a=a.data),a.isGLBufferAttribute){let h=e.get(a);(!h||h.version<a.version)&&e.set(a,{buffer:a.buffer,type:a.type,bytesPerElement:a.elementSize,version:a.version});return}let c=e.get(a);if(c===void 0)e.set(a,n(a,l));else if(c.version<a.version){if(c.size!==a.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(c.buffer,a,l),c.version=a.version}}return{get:s,remove:r,update:o}}var Hs=class t extends kt{constructor(e=1,n=1,i=1,s=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:n,widthSegments:i,heightSegments:s};let r=e/2,o=n/2,a=Math.floor(i),l=Math.floor(s),c=a+1,h=l+1,f=e/a,u=n/l,m=[],x=[],_=[],g=[];for(let p=0;p<h;p++){let S=p*u-o;for(let A=0;A<c;A++){let y=A*f-r;x.push(y,-S,0),_.push(0,0,1),g.push(A/a),g.push(1-p/l)}}for(let p=0;p<l;p++)for(let S=0;S<a;S++){let A=S+c*p,y=S+c*(p+1),k=S+1+c*(p+1),R=S+1+c*p;m.push(A,y,R),m.push(y,k,R)}this.setIndex(m),this.setAttribute("position",new it(x,3)),this.setAttribute("normal",new it(_,3)),this.setAttribute("uv",new it(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.width,e.height,e.widthSegments,e.heightSegments)}},x1=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,y1=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,v1=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,_1=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,b1=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,M1=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,w1=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,S1=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,T1=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,E1=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,A1=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,R1=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,C1=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,k1=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,I1=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,P1=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,L1=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,D1=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,U1=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,N1=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,F1=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,O1=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,B1=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,z1=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,H1=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,V1=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,W1=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,G1=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,q1=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,X1=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Y1="gl_FragColor = linearToOutputTexel( gl_FragColor );",$1=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Z1=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,K1=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,J1=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,j1=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,Q1=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,ex=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,tx=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,nx=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,ix=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,sx=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,rx=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,ox=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,ax=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lx=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,cx=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,hx=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,fx=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,ux=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,dx=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,px=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,mx=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,gx=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,xx=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,yx=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,vx=`#if defined( USE_LOGDEPTHBUF )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,_x=`#if defined( USE_LOGDEPTHBUF )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,bx=`#ifdef USE_LOGDEPTHBUF
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Mx=`#ifdef USE_LOGDEPTHBUF
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,wx=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Sx=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Tx=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Ex=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Ax=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Rx=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Cx=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,kx=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Ix=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Px=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Lx=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Dx=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,Ux=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,Nx=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Fx=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Ox=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,Bx=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,zx=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Hx=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,Vx=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Wx=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,Gx=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,qx=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,Xx=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,Yx=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,$x=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Zx=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Kx=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,Jx=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,jx=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,Qx=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,ey=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,ty=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,ny=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,iy=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,sy=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,ry=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,oy=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,ay=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,ly=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,cy=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,hy=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,fy=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
		
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
		
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		
		#else
		
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uy=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,dy=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,py=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,my=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,gy=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,xy=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,yy=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,vy=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,_y=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,by=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,My=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,wy=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Sy=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Ty=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,Ey=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Ay=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Ry=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Cy=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,ky=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Iy=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Py=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Ly=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Dy=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Uy=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Ny=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,Fy=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Oy=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,By=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,zy=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,Hy=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Vy=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Wy=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Gy=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,qy=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Xy=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Yy=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,$y=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Zy=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,_t={alphahash_fragment:x1,alphahash_pars_fragment:y1,alphamap_fragment:v1,alphamap_pars_fragment:_1,alphatest_fragment:b1,alphatest_pars_fragment:M1,aomap_fragment:w1,aomap_pars_fragment:S1,batching_pars_vertex:T1,batching_vertex:E1,begin_vertex:A1,beginnormal_vertex:R1,bsdfs:C1,iridescence_fragment:k1,bumpmap_pars_fragment:I1,clipping_planes_fragment:P1,clipping_planes_pars_fragment:L1,clipping_planes_pars_vertex:D1,clipping_planes_vertex:U1,color_fragment:N1,color_pars_fragment:F1,color_pars_vertex:O1,color_vertex:B1,common:z1,cube_uv_reflection_fragment:H1,defaultnormal_vertex:V1,displacementmap_pars_vertex:W1,displacementmap_vertex:G1,emissivemap_fragment:q1,emissivemap_pars_fragment:X1,colorspace_fragment:Y1,colorspace_pars_fragment:$1,envmap_fragment:Z1,envmap_common_pars_fragment:K1,envmap_pars_fragment:J1,envmap_pars_vertex:j1,envmap_physical_pars_fragment:cx,envmap_vertex:Q1,fog_vertex:ex,fog_pars_vertex:tx,fog_fragment:nx,fog_pars_fragment:ix,gradientmap_pars_fragment:sx,lightmap_pars_fragment:rx,lights_lambert_fragment:ox,lights_lambert_pars_fragment:ax,lights_pars_begin:lx,lights_toon_fragment:hx,lights_toon_pars_fragment:fx,lights_phong_fragment:ux,lights_phong_pars_fragment:dx,lights_physical_fragment:px,lights_physical_pars_fragment:mx,lights_fragment_begin:gx,lights_fragment_maps:xx,lights_fragment_end:yx,logdepthbuf_fragment:vx,logdepthbuf_pars_fragment:_x,logdepthbuf_pars_vertex:bx,logdepthbuf_vertex:Mx,map_fragment:wx,map_pars_fragment:Sx,map_particle_fragment:Tx,map_particle_pars_fragment:Ex,metalnessmap_fragment:Ax,metalnessmap_pars_fragment:Rx,morphinstance_vertex:Cx,morphcolor_vertex:kx,morphnormal_vertex:Ix,morphtarget_pars_vertex:Px,morphtarget_vertex:Lx,normal_fragment_begin:Dx,normal_fragment_maps:Ux,normal_pars_fragment:Nx,normal_pars_vertex:Fx,normal_vertex:Ox,normalmap_pars_fragment:Bx,clearcoat_normal_fragment_begin:zx,clearcoat_normal_fragment_maps:Hx,clearcoat_pars_fragment:Vx,iridescence_pars_fragment:Wx,opaque_fragment:Gx,packing:qx,premultiplied_alpha_fragment:Xx,project_vertex:Yx,dithering_fragment:$x,dithering_pars_fragment:Zx,roughnessmap_fragment:Kx,roughnessmap_pars_fragment:Jx,shadowmap_pars_fragment:jx,shadowmap_pars_vertex:Qx,shadowmap_vertex:ey,shadowmask_pars_fragment:ty,skinbase_vertex:ny,skinning_pars_vertex:iy,skinning_vertex:sy,skinnormal_vertex:ry,specularmap_fragment:oy,specularmap_pars_fragment:ay,tonemapping_fragment:ly,tonemapping_pars_fragment:cy,transmission_fragment:hy,transmission_pars_fragment:fy,uv_pars_fragment:uy,uv_pars_vertex:dy,uv_vertex:py,worldpos_vertex:my,background_vert:gy,background_frag:xy,backgroundCube_vert:yy,backgroundCube_frag:vy,cube_vert:_y,cube_frag:by,depth_vert:My,depth_frag:wy,distanceRGBA_vert:Sy,distanceRGBA_frag:Ty,equirect_vert:Ey,equirect_frag:Ay,linedashed_vert:Ry,linedashed_frag:Cy,meshbasic_vert:ky,meshbasic_frag:Iy,meshlambert_vert:Py,meshlambert_frag:Ly,meshmatcap_vert:Dy,meshmatcap_frag:Uy,meshnormal_vert:Ny,meshnormal_frag:Fy,meshphong_vert:Oy,meshphong_frag:By,meshphysical_vert:zy,meshphysical_frag:Hy,meshtoon_vert:Vy,meshtoon_frag:Wy,points_vert:Gy,points_frag:qy,shadow_vert:Xy,shadow_frag:Yy,sprite_vert:$y,sprite_frag:Zy},Ve={common:{diffuse:{value:new We(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new ut},alphaMap:{value:null},alphaMapTransform:{value:new ut},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new ut}},envmap:{envMap:{value:null},envMapRotation:{value:new ut},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new ut}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new ut}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new ut},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new ut},normalScale:{value:new tt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new ut},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new ut}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new ut}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new ut}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new We(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new We(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new ut},alphaTest:{value:0},uvTransform:{value:new ut}},sprite:{diffuse:{value:new We(16777215)},opacity:{value:1},center:{value:new tt(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new ut},alphaMap:{value:null},alphaMapTransform:{value:new ut},alphaTest:{value:0}}},Yi={basic:{uniforms:Nn([Ve.common,Ve.specularmap,Ve.envmap,Ve.aomap,Ve.lightmap,Ve.fog]),vertexShader:_t.meshbasic_vert,fragmentShader:_t.meshbasic_frag},lambert:{uniforms:Nn([Ve.common,Ve.specularmap,Ve.envmap,Ve.aomap,Ve.lightmap,Ve.emissivemap,Ve.bumpmap,Ve.normalmap,Ve.displacementmap,Ve.fog,Ve.lights,{emissive:{value:new We(0)}}]),vertexShader:_t.meshlambert_vert,fragmentShader:_t.meshlambert_frag},phong:{uniforms:Nn([Ve.common,Ve.specularmap,Ve.envmap,Ve.aomap,Ve.lightmap,Ve.emissivemap,Ve.bumpmap,Ve.normalmap,Ve.displacementmap,Ve.fog,Ve.lights,{emissive:{value:new We(0)},specular:{value:new We(1118481)},shininess:{value:30}}]),vertexShader:_t.meshphong_vert,fragmentShader:_t.meshphong_frag},standard:{uniforms:Nn([Ve.common,Ve.envmap,Ve.aomap,Ve.lightmap,Ve.emissivemap,Ve.bumpmap,Ve.normalmap,Ve.displacementmap,Ve.roughnessmap,Ve.metalnessmap,Ve.fog,Ve.lights,{emissive:{value:new We(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:_t.meshphysical_vert,fragmentShader:_t.meshphysical_frag},toon:{uniforms:Nn([Ve.common,Ve.aomap,Ve.lightmap,Ve.emissivemap,Ve.bumpmap,Ve.normalmap,Ve.displacementmap,Ve.gradientmap,Ve.fog,Ve.lights,{emissive:{value:new We(0)}}]),vertexShader:_t.meshtoon_vert,fragmentShader:_t.meshtoon_frag},matcap:{uniforms:Nn([Ve.common,Ve.bumpmap,Ve.normalmap,Ve.displacementmap,Ve.fog,{matcap:{value:null}}]),vertexShader:_t.meshmatcap_vert,fragmentShader:_t.meshmatcap_frag},points:{uniforms:Nn([Ve.points,Ve.fog]),vertexShader:_t.points_vert,fragmentShader:_t.points_frag},dashed:{uniforms:Nn([Ve.common,Ve.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:_t.linedashed_vert,fragmentShader:_t.linedashed_frag},depth:{uniforms:Nn([Ve.common,Ve.displacementmap]),vertexShader:_t.depth_vert,fragmentShader:_t.depth_frag},normal:{uniforms:Nn([Ve.common,Ve.bumpmap,Ve.normalmap,Ve.displacementmap,{opacity:{value:1}}]),vertexShader:_t.meshnormal_vert,fragmentShader:_t.meshnormal_frag},sprite:{uniforms:Nn([Ve.sprite,Ve.fog]),vertexShader:_t.sprite_vert,fragmentShader:_t.sprite_frag},background:{uniforms:{uvTransform:{value:new ut},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:_t.background_vert,fragmentShader:_t.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new ut}},vertexShader:_t.backgroundCube_vert,fragmentShader:_t.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:_t.cube_vert,fragmentShader:_t.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:_t.equirect_vert,fragmentShader:_t.equirect_frag},distanceRGBA:{uniforms:Nn([Ve.common,Ve.displacementmap,{referencePosition:{value:new Q},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:_t.distanceRGBA_vert,fragmentShader:_t.distanceRGBA_frag},shadow:{uniforms:Nn([Ve.lights,Ve.fog,{color:{value:new We(0)},opacity:{value:1}}]),vertexShader:_t.shadow_vert,fragmentShader:_t.shadow_frag}};Yi.physical={uniforms:Nn([Yi.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new ut},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new ut},clearcoatNormalScale:{value:new tt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new ut},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new ut},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new ut},sheen:{value:0},sheenColor:{value:new We(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new ut},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new ut},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new ut},transmissionSamplerSize:{value:new tt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new ut},attenuationDistance:{value:0},attenuationColor:{value:new We(0)},specularColor:{value:new We(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new ut},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new ut},anisotropyVector:{value:new tt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new ut}}]),vertexShader:_t.meshphysical_vert,fragmentShader:_t.meshphysical_frag};var ol={r:0,b:0,g:0},hr=new yn,Ky=new Mt;function Jy(t,e,n,i,s,r,o){let a=new We(0),l=r===!0?0:1,c,h,f=null,u=0,m=null;function x(S){let A=S.isScene===!0?S.background:null;return A&&A.isTexture&&(A=(S.backgroundBlurriness>0?n:e).get(A)),A}function _(S){let A=!1,y=x(S);y===null?p(a,l):y&&y.isColor&&(p(y,1),A=!0);let k=t.xr.getEnvironmentBlendMode();k==="additive"?i.buffers.color.setClear(0,0,0,1,o):k==="alpha-blend"&&i.buffers.color.setClear(0,0,0,0,o),(t.autoClear||A)&&(i.buffers.depth.setTest(!0),i.buffers.depth.setMask(!0),i.buffers.color.setMask(!0),t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil))}function g(S,A){let y=x(A);y&&(y.isCubeTexture||y.mapping===Gl)?(h===void 0&&(h=new Ct(new _r(1,1,1),new $t({name:"BackgroundCubeMaterial",uniforms:uo(Yi.backgroundCube.uniforms),vertexShader:Yi.backgroundCube.vertexShader,fragmentShader:Yi.backgroundCube.fragmentShader,side:Gn,depthTest:!1,depthWrite:!1,fog:!1})),h.geometry.deleteAttribute("normal"),h.geometry.deleteAttribute("uv"),h.onBeforeRender=function(k,R,I){this.matrixWorld.copyPosition(I.matrixWorld)},Object.defineProperty(h.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),s.update(h)),hr.copy(A.backgroundRotation),hr.x*=-1,hr.y*=-1,hr.z*=-1,y.isCubeTexture&&y.isRenderTargetTexture===!1&&(hr.y*=-1,hr.z*=-1),h.material.uniforms.envMap.value=y,h.material.uniforms.flipEnvMap.value=y.isCubeTexture&&y.isRenderTargetTexture===!1?-1:1,h.material.uniforms.backgroundBlurriness.value=A.backgroundBlurriness,h.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,h.material.uniforms.backgroundRotation.value.setFromMatrix4(Ky.makeRotationFromEuler(hr)),h.material.toneMapped=St.getTransfer(y.colorSpace)!==Nt,(f!==y||u!==y.version||m!==t.toneMapping)&&(h.material.needsUpdate=!0,f=y,u=y.version,m=t.toneMapping),h.layers.enableAll(),S.unshift(h,h.geometry,h.material,0,0,null)):y&&y.isTexture&&(c===void 0&&(c=new Ct(new Hs(2,2),new $t({name:"BackgroundMaterial",uniforms:uo(Yi.background.uniforms),vertexShader:Yi.background.vertexShader,fragmentShader:Yi.background.fragmentShader,side:Os,depthTest:!1,depthWrite:!1,fog:!1})),c.geometry.deleteAttribute("normal"),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),s.update(c)),c.material.uniforms.t2D.value=y,c.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,c.material.toneMapped=St.getTransfer(y.colorSpace)!==Nt,y.matrixAutoUpdate===!0&&y.updateMatrix(),c.material.uniforms.uvTransform.value.copy(y.matrix),(f!==y||u!==y.version||m!==t.toneMapping)&&(c.material.needsUpdate=!0,f=y,u=y.version,m=t.toneMapping),c.layers.enableAll(),S.unshift(c,c.geometry,c.material,0,0,null))}function p(S,A){S.getRGB(ol,U0(t)),i.buffers.color.setClear(ol.r,ol.g,ol.b,A,o)}return{getClearColor:function(){return a},setClearColor:function(S,A=1){a.set(S),l=A,p(a,l)},getClearAlpha:function(){return l},setClearAlpha:function(S){l=S,p(a,l)},render:_,addToRenderList:g}}function jy(t,e){let n=t.getParameter(t.MAX_VERTEX_ATTRIBS),i={},s=u(null),r=s,o=!1;function a(b,N,X,J,ie){let ae=!1,V=f(J,X,N);r!==V&&(r=V,c(r.object)),ae=m(b,J,X,ie),ae&&x(b,J,X,ie),ie!==null&&e.update(ie,t.ELEMENT_ARRAY_BUFFER),(ae||o)&&(o=!1,y(b,N,X,J),ie!==null&&t.bindBuffer(t.ELEMENT_ARRAY_BUFFER,e.get(ie).buffer))}function l(){return t.createVertexArray()}function c(b){return t.bindVertexArray(b)}function h(b){return t.deleteVertexArray(b)}function f(b,N,X){let J=X.wireframe===!0,ie=i[b.id];ie===void 0&&(ie={},i[b.id]=ie);let ae=ie[N.id];ae===void 0&&(ae={},ie[N.id]=ae);let V=ae[J];return V===void 0&&(V=u(l()),ae[J]=V),V}function u(b){let N=[],X=[],J=[];for(let ie=0;ie<n;ie++)N[ie]=0,X[ie]=0,J[ie]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:N,enabledAttributes:X,attributeDivisors:J,object:b,attributes:{},index:null}}function m(b,N,X,J){let ie=r.attributes,ae=N.attributes,V=0,he=X.getAttributes();for(let ne in he)if(he[ne].location>=0){let E=ie[ne],C=ae[ne];if(C===void 0&&(ne==="instanceMatrix"&&b.instanceMatrix&&(C=b.instanceMatrix),ne==="instanceColor"&&b.instanceColor&&(C=b.instanceColor)),E===void 0||E.attribute!==C||C&&E.data!==C.data)return!0;V++}return r.attributesNum!==V||r.index!==J}function x(b,N,X,J){let ie={},ae=N.attributes,V=0,he=X.getAttributes();for(let ne in he)if(he[ne].location>=0){let E=ae[ne];E===void 0&&(ne==="instanceMatrix"&&b.instanceMatrix&&(E=b.instanceMatrix),ne==="instanceColor"&&b.instanceColor&&(E=b.instanceColor));let C={};C.attribute=E,E&&E.data&&(C.data=E.data),ie[ne]=C,V++}r.attributes=ie,r.attributesNum=V,r.index=J}function _(){let b=r.newAttributes;for(let N=0,X=b.length;N<X;N++)b[N]=0}function g(b){p(b,0)}function p(b,N){let X=r.newAttributes,J=r.enabledAttributes,ie=r.attributeDivisors;X[b]=1,J[b]===0&&(t.enableVertexAttribArray(b),J[b]=1),ie[b]!==N&&(t.vertexAttribDivisor(b,N),ie[b]=N)}function S(){let b=r.newAttributes,N=r.enabledAttributes;for(let X=0,J=N.length;X<J;X++)N[X]!==b[X]&&(t.disableVertexAttribArray(X),N[X]=0)}function A(b,N,X,J,ie,ae,V){V===!0?t.vertexAttribIPointer(b,N,X,ie,ae):t.vertexAttribPointer(b,N,X,J,ie,ae)}function y(b,N,X,J){_();let ie=J.attributes,ae=X.getAttributes(),V=N.defaultAttributeValues;for(let he in ae){let ne=ae[he];if(ne.location>=0){let we=ie[he];if(we===void 0&&(he==="instanceMatrix"&&b.instanceMatrix&&(we=b.instanceMatrix),he==="instanceColor"&&b.instanceColor&&(we=b.instanceColor)),we!==void 0){let E=we.normalized,C=we.itemSize,$=e.get(we);if($===void 0)continue;let te=$.buffer,W=$.type,B=$.bytesPerElement,de=W===t.INT||W===t.UNSIGNED_INT||we.gpuType===Wf;if(we.isInterleavedBufferAttribute){let xe=we.data,F=xe.stride,Y=we.offset;if(xe.isInstancedInterleavedBuffer){for(let K=0;K<ne.locationSize;K++)p(ne.location+K,xe.meshPerAttribute);b.isInstancedMesh!==!0&&J._maxInstanceCount===void 0&&(J._maxInstanceCount=xe.meshPerAttribute*xe.count)}else for(let K=0;K<ne.locationSize;K++)g(ne.location+K);t.bindBuffer(t.ARRAY_BUFFER,te);for(let K=0;K<ne.locationSize;K++)A(ne.location+K,C/ne.locationSize,W,E,F*B,(Y+C/ne.locationSize*K)*B,de)}else{if(we.isInstancedBufferAttribute){for(let xe=0;xe<ne.locationSize;xe++)p(ne.location+xe,we.meshPerAttribute);b.isInstancedMesh!==!0&&J._maxInstanceCount===void 0&&(J._maxInstanceCount=we.meshPerAttribute*we.count)}else for(let xe=0;xe<ne.locationSize;xe++)g(ne.location+xe);t.bindBuffer(t.ARRAY_BUFFER,te);for(let xe=0;xe<ne.locationSize;xe++)A(ne.location+xe,C/ne.locationSize,W,E,C*B,C/ne.locationSize*xe*B,de)}}else if(V!==void 0){let E=V[he];if(E!==void 0)switch(E.length){case 2:t.vertexAttrib2fv(ne.location,E);break;case 3:t.vertexAttrib3fv(ne.location,E);break;case 4:t.vertexAttrib4fv(ne.location,E);break;default:t.vertexAttrib1fv(ne.location,E)}}}}S()}function k(){M();for(let b in i){let N=i[b];for(let X in N){let J=N[X];for(let ie in J)h(J[ie].object),delete J[ie];delete N[X]}delete i[b]}}function R(b){if(i[b.id]===void 0)return;let N=i[b.id];for(let X in N){let J=N[X];for(let ie in J)h(J[ie].object),delete J[ie];delete N[X]}delete i[b.id]}function I(b){for(let N in i){let X=i[N];if(X[b.id]===void 0)continue;let J=X[b.id];for(let ie in J)h(J[ie].object),delete J[ie];delete X[b.id]}}function M(){d(),o=!0,r!==s&&(r=s,c(r.object))}function d(){s.geometry=null,s.program=null,s.wireframe=!1}return{setup:a,reset:M,resetDefaultState:d,dispose:k,releaseStatesOfGeometry:R,releaseStatesOfProgram:I,initAttributes:_,enableAttribute:g,disableUnusedAttributes:S}}function Qy(t,e,n){let i;function s(c){i=c}function r(c,h){t.drawArrays(i,c,h),n.update(h,i,1)}function o(c,h,f){f!==0&&(t.drawArraysInstanced(i,c,h,f),n.update(h,i,f))}function a(c,h,f){if(f===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,c,0,h,0,f);let m=0;for(let x=0;x<f;x++)m+=h[x];n.update(m,i,1)}function l(c,h,f,u){if(f===0)return;let m=e.get("WEBGL_multi_draw");if(m===null)for(let x=0;x<c.length;x++)o(c[x],h[x],u[x]);else{m.multiDrawArraysInstancedWEBGL(i,c,0,h,0,u,0,f);let x=0;for(let _=0;_<f;_++)x+=h[_]*u[_];n.update(x,i,1)}}this.setMode=s,this.render=r,this.renderInstances=o,this.renderMultiDraw=a,this.renderMultiDrawInstances=l}function ev(t,e,n,i){let s;function r(){if(s!==void 0)return s;if(e.has("EXT_texture_filter_anisotropic")===!0){let I=e.get("EXT_texture_filter_anisotropic");s=t.getParameter(I.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else s=0;return s}function o(I){return!(I!==Pi&&i.convert(I)!==t.getParameter(t.IMPLEMENTATION_COLOR_READ_FORMAT))}function a(I){let M=I===oi&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(I!==ys&&i.convert(I)!==t.getParameter(t.IMPLEMENTATION_COLOR_READ_TYPE)&&I!==Zi&&!M)}function l(I){if(I==="highp"){if(t.getShaderPrecisionFormat(t.VERTEX_SHADER,t.HIGH_FLOAT).precision>0&&t.getShaderPrecisionFormat(t.FRAGMENT_SHADER,t.HIGH_FLOAT).precision>0)return"highp";I="mediump"}return I==="mediump"&&t.getShaderPrecisionFormat(t.VERTEX_SHADER,t.MEDIUM_FLOAT).precision>0&&t.getShaderPrecisionFormat(t.FRAGMENT_SHADER,t.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=n.precision!==void 0?n.precision:"highp",h=l(c);h!==c&&(console.warn("THREE.WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let f=n.logarithmicDepthBuffer===!0,u=n.reverseDepthBuffer===!0&&e.has("EXT_clip_control"),m=t.getParameter(t.MAX_TEXTURE_IMAGE_UNITS),x=t.getParameter(t.MAX_VERTEX_TEXTURE_IMAGE_UNITS),_=t.getParameter(t.MAX_TEXTURE_SIZE),g=t.getParameter(t.MAX_CUBE_MAP_TEXTURE_SIZE),p=t.getParameter(t.MAX_VERTEX_ATTRIBS),S=t.getParameter(t.MAX_VERTEX_UNIFORM_VECTORS),A=t.getParameter(t.MAX_VARYING_VECTORS),y=t.getParameter(t.MAX_FRAGMENT_UNIFORM_VECTORS),k=x>0,R=t.getParameter(t.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:o,textureTypeReadable:a,precision:c,logarithmicDepthBuffer:f,reverseDepthBuffer:u,maxTextures:m,maxVertexTextures:x,maxTextureSize:_,maxCubemapSize:g,maxAttributes:p,maxVertexUniforms:S,maxVaryings:A,maxFragmentUniforms:y,vertexTextures:k,maxSamples:R}}function tv(t){let e=this,n=null,i=0,s=!1,r=!1,o=new ms,a=new ut,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(f,u){let m=f.length!==0||u||i!==0||s;return s=u,i=f.length,m},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(f,u){n=h(f,u,0)},this.setState=function(f,u,m){let x=f.clippingPlanes,_=f.clipIntersection,g=f.clipShadows,p=t.get(f);if(!s||x===null||x.length===0||r&&!g)r?h(null):c();else{let S=r?0:i,A=S*4,y=p.clippingState||null;l.value=y,y=h(x,u,A,m);for(let k=0;k!==A;++k)y[k]=n[k];p.clippingState=y,this.numIntersection=_?this.numPlanes:0,this.numPlanes+=S}};function c(){l.value!==n&&(l.value=n,l.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0}function h(f,u,m,x){let _=f!==null?f.length:0,g=null;if(_!==0){if(g=l.value,x!==!0||g===null){let p=m+_*4,S=u.matrixWorldInverse;a.getNormalMatrix(S),(g===null||g.length<p)&&(g=new Float32Array(p));for(let A=0,y=m;A!==_;++A,y+=4)o.copy(f[A]).applyMatrix4(S,a),o.normal.toArray(g,y),g[y+3]=o.constant}l.value=g,l.needsUpdate=!0}return e.numPlanes=_,e.numIntersection=0,g}}function nv(t){let e=new WeakMap;function n(o,a){return a===Ih?o.mapping=oo:a===Ph&&(o.mapping=ao),o}function i(o){if(o&&o.isTexture){let a=o.mapping;if(a===Ih||a===Ph)if(e.has(o)){let l=e.get(o).texture;return n(l,o.mapping)}else{let l=o.image;if(l&&l.height>0){let c=new df(l.height);return c.fromEquirectangularTexture(t,o),e.set(o,c),o.addEventListener("dispose",s),n(c.texture,o.mapping)}else return null}}return o}function s(o){let a=o.target;a.removeEventListener("dispose",s);let l=e.get(a);l!==void 0&&(e.delete(a),l.dispose())}function r(){e=new WeakMap}return{get:i,dispose:r}}var po=class extends Tl{constructor(e=-1,n=1,i=1,s=-1,r=.1,o=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=n,this.top=i,this.bottom=s,this.near=r,this.far=o,this.updateProjectionMatrix()}copy(e,n){return super.copy(e,n),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,n,i,s,r,o){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=n,this.view.offsetX=i,this.view.offsetY=s,this.view.width=r,this.view.height=o,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),n=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,s=(this.top+this.bottom)/2,r=i-e,o=i+e,a=s+n,l=s-n;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,o=r+c*this.view.width,a-=h*this.view.offsetY,l=a-h*this.view.height}this.projectionMatrix.makeOrthographic(r,o,a,l,this.near,this.far,this.coordinateSystem),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let n=super.toJSON(e);return n.object.zoom=this.zoom,n.object.left=this.left,n.object.right=this.right,n.object.top=this.top,n.object.bottom=this.bottom,n.object.near=this.near,n.object.far=this.far,this.view!==null&&(n.object.view=Object.assign({},this.view)),n}},eo=4,Wd=[.125,.215,.35,.446,.526,.582],mr=20,ph=new po,Gd=new We,mh=null,gh=0,xh=0,yh=!1,ur=(1+Math.sqrt(5))/2,jr=1/ur,qd=[new Q(-ur,jr,0),new Q(ur,jr,0),new Q(-jr,0,ur),new Q(jr,0,ur),new Q(0,ur,-jr),new Q(0,ur,jr),new Q(-1,1,-1),new Q(1,1,-1),new Q(-1,1,1),new Q(1,1,1)],Al=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,n=0,i=.1,s=100){mh=this._renderer.getRenderTarget(),gh=this._renderer.getActiveCubeFace(),xh=this._renderer.getActiveMipmapLevel(),yh=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(256);let r=this._allocateTargets();return r.depthBuffer=!0,this._sceneToCubeUV(e,i,s,r),n>0&&this._blur(r,0,0,n),this._applyPMREM(r),this._cleanup(r),r}fromEquirectangular(e,n=null){return this._fromTexture(e,n)}fromCubemap(e,n=null){return this._fromTexture(e,n)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=$d(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Yd(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(mh,gh,xh),this._renderer.xr.enabled=yh,e.scissorTest=!1,al(e,0,0,e.width,e.height)}_fromTexture(e,n){e.mapping===oo||e.mapping===ao?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),mh=this._renderer.getRenderTarget(),gh=this._renderer.getActiveCubeFace(),xh=this._renderer.getActiveMipmapLevel(),yh=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let i=n||this._allocateTargets();return this._textureToCubeUV(e,i),this._applyPMREM(i),this._cleanup(i),i}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),n=4*this._cubeSize,i={magFilter:$i,minFilter:$i,generateMipmaps:!1,type:oi,format:Pi,colorSpace:Ws,depthBuffer:!1},s=Xd(e,n,i);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==n){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Xd(e,n,i);let{_lodMax:r}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=iv(r)),this._blurMaterial=sv(r,e,n)}return s}_compileMaterial(e){let n=new Ct(this._lodPlanes[0],e);this._renderer.compile(n,ph)}_sceneToCubeUV(e,n,i,s){let a=new Rn(90,1,n,i),l=[1,-1,1,1,1,1],c=[1,1,1,-1,-1,-1],h=this._renderer,f=h.autoClear,u=h.toneMapping;h.getClearColor(Gd),h.toneMapping=Ji,h.autoClear=!1;let m=new Yn({name:"PMREM.Background",side:Gn,depthWrite:!1,depthTest:!1}),x=new Ct(new _r,m),_=!1,g=e.background;g?g.isColor&&(m.color.copy(g),e.background=null,_=!0):(m.color.copy(Gd),_=!0);for(let p=0;p<6;p++){let S=p%3;S===0?(a.up.set(0,l[p],0),a.lookAt(c[p],0,0)):S===1?(a.up.set(0,0,l[p]),a.lookAt(0,c[p],0)):(a.up.set(0,l[p],0),a.lookAt(0,0,c[p]));let A=this._cubeSize;al(s,S*A,p>2?A:0,A,A),h.setRenderTarget(s),_&&h.render(x,a),h.render(e,a)}x.geometry.dispose(),x.material.dispose(),h.toneMapping=u,h.autoClear=f,e.background=g}_textureToCubeUV(e,n){let i=this._renderer,s=e.mapping===oo||e.mapping===ao;s?(this._cubemapMaterial===null&&(this._cubemapMaterial=$d()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Yd());let r=s?this._cubemapMaterial:this._equirectMaterial,o=new Ct(this._lodPlanes[0],r),a=r.uniforms;a.envMap.value=e;let l=this._cubeSize;al(n,0,0,3*l,2*l),i.setRenderTarget(n),i.render(o,ph)}_applyPMREM(e){let n=this._renderer,i=n.autoClear;n.autoClear=!1;let s=this._lodPlanes.length;for(let r=1;r<s;r++){let o=Math.sqrt(this._sigmas[r]*this._sigmas[r]-this._sigmas[r-1]*this._sigmas[r-1]),a=qd[(s-r-1)%qd.length];this._blur(e,r-1,r,o,a)}n.autoClear=i}_blur(e,n,i,s,r){let o=this._pingPongRenderTarget;this._halfBlur(e,o,n,i,s,"latitudinal",r),this._halfBlur(o,e,i,i,s,"longitudinal",r)}_halfBlur(e,n,i,s,r,o,a){let l=this._renderer,c=this._blurMaterial;o!=="latitudinal"&&o!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let h=3,f=new Ct(this._lodPlanes[s],c),u=c.uniforms,m=this._sizeLods[i]-1,x=isFinite(r)?Math.PI/(2*m):2*Math.PI/(2*mr-1),_=r/x,g=isFinite(r)?1+Math.floor(h*_):mr;g>mr&&console.warn(`sigmaRadians, ${r}, is too large and will clip, as it requested ${g} samples when the maximum is set to ${mr}`);let p=[],S=0;for(let I=0;I<mr;++I){let M=I/_,d=Math.exp(-M*M/2);p.push(d),I===0?S+=d:I<g&&(S+=2*d)}for(let I=0;I<p.length;I++)p[I]=p[I]/S;u.envMap.value=e.texture,u.samples.value=g,u.weights.value=p,u.latitudinal.value=o==="latitudinal",a&&(u.poleAxis.value=a);let{_lodMax:A}=this;u.dTheta.value=x,u.mipInt.value=A-i;let y=this._sizeLods[s],k=3*y*(s>A-eo?s-A+eo:0),R=4*(this._cubeSize-y);al(n,k,R,3*y,2*y),l.setRenderTarget(n),l.render(f,ph)}};function iv(t){let e=[],n=[],i=[],s=t,r=t-eo+1+Wd.length;for(let o=0;o<r;o++){let a=Math.pow(2,s);n.push(a);let l=1/a;o>t-eo?l=Wd[o-t+eo-1]:o===0&&(l=0),i.push(l);let c=1/(a-2),h=-c,f=1+c,u=[h,h,f,h,f,f,h,h,f,f,h,f],m=6,x=6,_=3,g=2,p=1,S=new Float32Array(_*x*m),A=new Float32Array(g*x*m),y=new Float32Array(p*x*m);for(let R=0;R<m;R++){let I=R%3*2/3-1,M=R>2?0:-1,d=[I,M,0,I+2/3,M,0,I+2/3,M+1,0,I,M,0,I+2/3,M+1,0,I,M+1,0];S.set(d,_*x*R),A.set(u,g*x*R);let b=[R,R,R,R,R,R];y.set(b,p*x*R)}let k=new kt;k.setAttribute("position",new Ht(S,_)),k.setAttribute("uv",new Ht(A,g)),k.setAttribute("faceIndex",new Ht(y,p)),e.push(k),s>eo&&s--}return{lodPlanes:e,sizeLods:n,sigmas:i}}function Xd(t,e,n){let i=new xn(t,e,n);return i.texture.mapping=Gl,i.texture.name="PMREM.cubeUv",i.scissorTest=!0,i}function al(t,e,n,i,s){t.viewport.set(e,n,i,s),t.scissor.set(e,n,i,s)}function sv(t,e,n){let i=new Float32Array(mr),s=new Q(0,1,0);return new $t({name:"SphericalGaussianBlur",defines:{n:mr,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/n,CUBEUV_MAX_MIP:`${t}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:i},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:s}},vertexShader:Jf(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:Ki,depthTest:!1,depthWrite:!1})}function Yd(){return new $t({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:Jf(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:Ki,depthTest:!1,depthWrite:!1})}function $d(){return new $t({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:Jf(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Ki,depthTest:!1,depthWrite:!1})}function Jf(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function rv(t){let e=new WeakMap,n=null;function i(a){if(a&&a.isTexture){let l=a.mapping,c=l===Ih||l===Ph,h=l===oo||l===ao;if(c||h){let f=e.get(a),u=f!==void 0?f.texture.pmremVersion:0;if(a.isRenderTargetTexture&&a.pmremVersion!==u)return n===null&&(n=new Al(t)),f=c?n.fromEquirectangular(a,f):n.fromCubemap(a,f),f.texture.pmremVersion=a.pmremVersion,e.set(a,f),f.texture;if(f!==void 0)return f.texture;{let m=a.image;return c&&m&&m.height>0||h&&m&&s(m)?(n===null&&(n=new Al(t)),f=c?n.fromEquirectangular(a):n.fromCubemap(a),f.texture.pmremVersion=a.pmremVersion,e.set(a,f),a.addEventListener("dispose",r),f.texture):null}}}return a}function s(a){let l=0,c=6;for(let h=0;h<c;h++)a[h]!==void 0&&l++;return l===c}function r(a){let l=a.target;l.removeEventListener("dispose",r);let c=e.get(l);c!==void 0&&(e.delete(l),c.dispose())}function o(){e=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:i,dispose:o}}function ov(t){let e={};function n(i){if(e[i]!==void 0)return e[i];let s;switch(i){case"WEBGL_depth_texture":s=t.getExtension("WEBGL_depth_texture")||t.getExtension("MOZ_WEBGL_depth_texture")||t.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":s=t.getExtension("EXT_texture_filter_anisotropic")||t.getExtension("MOZ_EXT_texture_filter_anisotropic")||t.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":s=t.getExtension("WEBGL_compressed_texture_s3tc")||t.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||t.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":s=t.getExtension("WEBGL_compressed_texture_pvrtc")||t.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:s=t.getExtension(i)}return e[i]=s,s}return{has:function(i){return n(i)!==null},init:function(){n("EXT_color_buffer_float"),n("WEBGL_clip_cull_distance"),n("OES_texture_float_linear"),n("EXT_color_buffer_half_float"),n("WEBGL_multisampled_render_to_texture"),n("WEBGL_render_shared_exponent")},get:function(i){let s=n(i);return s===null&&na("THREE.WebGLRenderer: "+i+" extension not supported."),s}}}function av(t,e,n,i){let s={},r=new WeakMap;function o(f){let u=f.target;u.index!==null&&e.remove(u.index);for(let x in u.attributes)e.remove(u.attributes[x]);for(let x in u.morphAttributes){let _=u.morphAttributes[x];for(let g=0,p=_.length;g<p;g++)e.remove(_[g])}u.removeEventListener("dispose",o),delete s[u.id];let m=r.get(u);m&&(e.remove(m),r.delete(u)),i.releaseStatesOfGeometry(u),u.isInstancedBufferGeometry===!0&&delete u._maxInstanceCount,n.memory.geometries--}function a(f,u){return s[u.id]===!0||(u.addEventListener("dispose",o),s[u.id]=!0,n.memory.geometries++),u}function l(f){let u=f.attributes;for(let x in u)e.update(u[x],t.ARRAY_BUFFER);let m=f.morphAttributes;for(let x in m){let _=m[x];for(let g=0,p=_.length;g<p;g++)e.update(_[g],t.ARRAY_BUFFER)}}function c(f){let u=[],m=f.index,x=f.attributes.position,_=0;if(m!==null){let S=m.array;_=m.version;for(let A=0,y=S.length;A<y;A+=3){let k=S[A+0],R=S[A+1],I=S[A+2];u.push(k,R,R,I,I,k)}}else if(x!==void 0){let S=x.array;_=x.version;for(let A=0,y=S.length/3-1;A<y;A+=3){let k=A+0,R=A+1,I=A+2;u.push(k,R,R,I,I,k)}}else return;let g=new(L0(u)?fo:ho)(u,1);g.version=_;let p=r.get(f);p&&e.remove(p),r.set(f,g)}function h(f){let u=r.get(f);if(u){let m=f.index;m!==null&&u.version<m.version&&c(f)}else c(f);return r.get(f)}return{get:a,update:l,getWireframeAttribute:h}}function lv(t,e,n){let i;function s(u){i=u}let r,o;function a(u){r=u.type,o=u.bytesPerElement}function l(u,m){t.drawElements(i,m,r,u*o),n.update(m,i,1)}function c(u,m,x){x!==0&&(t.drawElementsInstanced(i,m,r,u*o,x),n.update(m,i,x))}function h(u,m,x){if(x===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,m,0,r,u,0,x);let g=0;for(let p=0;p<x;p++)g+=m[p];n.update(g,i,1)}function f(u,m,x,_){if(x===0)return;let g=e.get("WEBGL_multi_draw");if(g===null)for(let p=0;p<u.length;p++)c(u[p]/o,m[p],_[p]);else{g.multiDrawElementsInstancedWEBGL(i,m,0,r,u,0,_,0,x);let p=0;for(let S=0;S<x;S++)p+=m[S]*_[S];n.update(p,i,1)}}this.setMode=s,this.setIndex=a,this.render=l,this.renderInstances=c,this.renderMultiDraw=h,this.renderMultiDrawInstances=f}function cv(t){let e={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,o,a){switch(n.calls++,o){case t.TRIANGLES:n.triangles+=a*(r/3);break;case t.LINES:n.lines+=a*(r/2);break;case t.LINE_STRIP:n.lines+=a*(r-1);break;case t.LINE_LOOP:n.lines+=a*r;break;case t.POINTS:n.points+=a*r;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",o);break}}function s(){n.calls=0,n.triangles=0,n.points=0,n.lines=0}return{memory:e,render:n,programs:null,autoReset:!0,reset:s,update:i}}function hv(t,e,n){let i=new WeakMap,s=new Tt;function r(o,a,l){let c=o.morphTargetInfluences,h=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,f=h!==void 0?h.length:0,u=i.get(a);if(u===void 0||u.count!==f){let d=function(){I.dispose(),i.delete(a),a.removeEventListener("dispose",d)};u!==void 0&&u.texture.dispose();let m=a.morphAttributes.position!==void 0,x=a.morphAttributes.normal!==void 0,_=a.morphAttributes.color!==void 0,g=a.morphAttributes.position||[],p=a.morphAttributes.normal||[],S=a.morphAttributes.color||[],A=0;m===!0&&(A=1),x===!0&&(A=2),_===!0&&(A=3);let y=a.attributes.position.count*A,k=1;y>e.maxTextureSize&&(k=Math.ceil(y/e.maxTextureSize),y=e.maxTextureSize);let R=new Float32Array(y*k*4*f),I=new Ml(R,y,k,f);I.type=Zi,I.needsUpdate=!0;let M=A*4;for(let b=0;b<f;b++){let N=g[b],X=p[b],J=S[b],ie=y*k*4*b;for(let ae=0;ae<N.count;ae++){let V=ae*M;m===!0&&(s.fromBufferAttribute(N,ae),R[ie+V+0]=s.x,R[ie+V+1]=s.y,R[ie+V+2]=s.z,R[ie+V+3]=0),x===!0&&(s.fromBufferAttribute(X,ae),R[ie+V+4]=s.x,R[ie+V+5]=s.y,R[ie+V+6]=s.z,R[ie+V+7]=0),_===!0&&(s.fromBufferAttribute(J,ae),R[ie+V+8]=s.x,R[ie+V+9]=s.y,R[ie+V+10]=s.z,R[ie+V+11]=J.itemSize===4?s.w:1)}}u={count:f,texture:I,size:new tt(y,k)},i.set(a,u),a.addEventListener("dispose",d)}if(o.isInstancedMesh===!0&&o.morphTexture!==null)l.getUniforms().setValue(t,"morphTexture",o.morphTexture,n);else{let m=0;for(let _=0;_<c.length;_++)m+=c[_];let x=a.morphTargetsRelative?1:1-m;l.getUniforms().setValue(t,"morphTargetBaseInfluence",x),l.getUniforms().setValue(t,"morphTargetInfluences",c)}l.getUniforms().setValue(t,"morphTargetsTexture",u.texture,n),l.getUniforms().setValue(t,"morphTargetsTextureSize",u.size)}return{update:r}}function fv(t,e,n,i){let s=new WeakMap;function r(l){let c=i.render.frame,h=l.geometry,f=e.get(l,h);if(s.get(f)!==c&&(e.update(f),s.set(f,c)),l.isInstancedMesh&&(l.hasEventListener("dispose",a)===!1&&l.addEventListener("dispose",a),s.get(l)!==c&&(n.update(l.instanceMatrix,t.ARRAY_BUFFER),l.instanceColor!==null&&n.update(l.instanceColor,t.ARRAY_BUFFER),s.set(l,c))),l.isSkinnedMesh){let u=l.skeleton;s.get(u)!==c&&(u.update(),s.set(u,c))}return f}function o(){s=new WeakMap}function a(l){let c=l.target;c.removeEventListener("dispose",a),n.remove(c.instanceMatrix),c.instanceColor!==null&&n.remove(c.instanceColor)}return{update:r,dispose:o}}var Rl=class extends qn{constructor(e,n,i,s,r,o,a,l,c,h=no){if(h!==no&&h!==co)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");i===void 0&&h===no&&(i=vr),i===void 0&&h===co&&(i=lo),super(null,s,r,o,a,l,h,i,c),this.isDepthTexture=!0,this.image={width:e,height:n},this.magFilter=a!==void 0?a:ri,this.minFilter=l!==void 0?l:ri,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.compareFunction=e.compareFunction,this}toJSON(e){let n=super.toJSON(e);return this.compareFunction!==null&&(n.compareFunction=this.compareFunction),n}},F0=new qn,Zd=new Rl(1,1),O0=new Ml,B0=new ff,z0=new El,Kd=[],Jd=[],jd=new Float32Array(16),Qd=new Float32Array(9),e0=new Float32Array(4);function vo(t,e,n){let i=t[0];if(i<=0||i>0)return t;let s=e*n,r=Kd[s];if(r===void 0&&(r=new Float32Array(s),Kd[s]=r),e!==0){i.toArray(r,0);for(let o=1,a=0;o!==e;++o)a+=n,t[o].toArray(r,a)}return r}function ln(t,e){if(t.length!==e.length)return!1;for(let n=0,i=t.length;n<i;n++)if(t[n]!==e[n])return!1;return!0}function cn(t,e){for(let n=0,i=e.length;n<i;n++)t[n]=e[n]}function Yl(t,e){let n=Jd[e];n===void 0&&(n=new Int32Array(e),Jd[e]=n);for(let i=0;i!==e;++i)n[i]=t.allocateTextureUnit();return n}function uv(t,e){let n=this.cache;n[0]!==e&&(t.uniform1f(this.addr,e),n[0]=e)}function dv(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y)&&(t.uniform2f(this.addr,e.x,e.y),n[0]=e.x,n[1]=e.y);else{if(ln(n,e))return;t.uniform2fv(this.addr,e),cn(n,e)}}function pv(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z)&&(t.uniform3f(this.addr,e.x,e.y,e.z),n[0]=e.x,n[1]=e.y,n[2]=e.z);else if(e.r!==void 0)(n[0]!==e.r||n[1]!==e.g||n[2]!==e.b)&&(t.uniform3f(this.addr,e.r,e.g,e.b),n[0]=e.r,n[1]=e.g,n[2]=e.b);else{if(ln(n,e))return;t.uniform3fv(this.addr,e),cn(n,e)}}function mv(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z||n[3]!==e.w)&&(t.uniform4f(this.addr,e.x,e.y,e.z,e.w),n[0]=e.x,n[1]=e.y,n[2]=e.z,n[3]=e.w);else{if(ln(n,e))return;t.uniform4fv(this.addr,e),cn(n,e)}}function gv(t,e){let n=this.cache,i=e.elements;if(i===void 0){if(ln(n,e))return;t.uniformMatrix2fv(this.addr,!1,e),cn(n,e)}else{if(ln(n,i))return;e0.set(i),t.uniformMatrix2fv(this.addr,!1,e0),cn(n,i)}}function xv(t,e){let n=this.cache,i=e.elements;if(i===void 0){if(ln(n,e))return;t.uniformMatrix3fv(this.addr,!1,e),cn(n,e)}else{if(ln(n,i))return;Qd.set(i),t.uniformMatrix3fv(this.addr,!1,Qd),cn(n,i)}}function yv(t,e){let n=this.cache,i=e.elements;if(i===void 0){if(ln(n,e))return;t.uniformMatrix4fv(this.addr,!1,e),cn(n,e)}else{if(ln(n,i))return;jd.set(i),t.uniformMatrix4fv(this.addr,!1,jd),cn(n,i)}}function vv(t,e){let n=this.cache;n[0]!==e&&(t.uniform1i(this.addr,e),n[0]=e)}function _v(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y)&&(t.uniform2i(this.addr,e.x,e.y),n[0]=e.x,n[1]=e.y);else{if(ln(n,e))return;t.uniform2iv(this.addr,e),cn(n,e)}}function bv(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z)&&(t.uniform3i(this.addr,e.x,e.y,e.z),n[0]=e.x,n[1]=e.y,n[2]=e.z);else{if(ln(n,e))return;t.uniform3iv(this.addr,e),cn(n,e)}}function Mv(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z||n[3]!==e.w)&&(t.uniform4i(this.addr,e.x,e.y,e.z,e.w),n[0]=e.x,n[1]=e.y,n[2]=e.z,n[3]=e.w);else{if(ln(n,e))return;t.uniform4iv(this.addr,e),cn(n,e)}}function wv(t,e){let n=this.cache;n[0]!==e&&(t.uniform1ui(this.addr,e),n[0]=e)}function Sv(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y)&&(t.uniform2ui(this.addr,e.x,e.y),n[0]=e.x,n[1]=e.y);else{if(ln(n,e))return;t.uniform2uiv(this.addr,e),cn(n,e)}}function Tv(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z)&&(t.uniform3ui(this.addr,e.x,e.y,e.z),n[0]=e.x,n[1]=e.y,n[2]=e.z);else{if(ln(n,e))return;t.uniform3uiv(this.addr,e),cn(n,e)}}function Ev(t,e){let n=this.cache;if(e.x!==void 0)(n[0]!==e.x||n[1]!==e.y||n[2]!==e.z||n[3]!==e.w)&&(t.uniform4ui(this.addr,e.x,e.y,e.z,e.w),n[0]=e.x,n[1]=e.y,n[2]=e.z,n[3]=e.w);else{if(ln(n,e))return;t.uniform4uiv(this.addr,e),cn(n,e)}}function Av(t,e,n){let i=this.cache,s=n.allocateTextureUnit();i[0]!==s&&(t.uniform1i(this.addr,s),i[0]=s);let r;this.type===t.SAMPLER_2D_SHADOW?(Zd.compareFunction=P0,r=Zd):r=F0,n.setTexture2D(e||r,s)}function Rv(t,e,n){let i=this.cache,s=n.allocateTextureUnit();i[0]!==s&&(t.uniform1i(this.addr,s),i[0]=s),n.setTexture3D(e||B0,s)}function Cv(t,e,n){let i=this.cache,s=n.allocateTextureUnit();i[0]!==s&&(t.uniform1i(this.addr,s),i[0]=s),n.setTextureCube(e||z0,s)}function kv(t,e,n){let i=this.cache,s=n.allocateTextureUnit();i[0]!==s&&(t.uniform1i(this.addr,s),i[0]=s),n.setTexture2DArray(e||O0,s)}function Iv(t){switch(t){case 5126:return uv;case 35664:return dv;case 35665:return pv;case 35666:return mv;case 35674:return gv;case 35675:return xv;case 35676:return yv;case 5124:case 35670:return vv;case 35667:case 35671:return _v;case 35668:case 35672:return bv;case 35669:case 35673:return Mv;case 5125:return wv;case 36294:return Sv;case 36295:return Tv;case 36296:return Ev;case 35678:case 36198:case 36298:case 36306:case 35682:return Av;case 35679:case 36299:case 36307:return Rv;case 35680:case 36300:case 36308:case 36293:return Cv;case 36289:case 36303:case 36311:case 36292:return kv}}function Pv(t,e){t.uniform1fv(this.addr,e)}function Lv(t,e){let n=vo(e,this.size,2);t.uniform2fv(this.addr,n)}function Dv(t,e){let n=vo(e,this.size,3);t.uniform3fv(this.addr,n)}function Uv(t,e){let n=vo(e,this.size,4);t.uniform4fv(this.addr,n)}function Nv(t,e){let n=vo(e,this.size,4);t.uniformMatrix2fv(this.addr,!1,n)}function Fv(t,e){let n=vo(e,this.size,9);t.uniformMatrix3fv(this.addr,!1,n)}function Ov(t,e){let n=vo(e,this.size,16);t.uniformMatrix4fv(this.addr,!1,n)}function Bv(t,e){t.uniform1iv(this.addr,e)}function zv(t,e){t.uniform2iv(this.addr,e)}function Hv(t,e){t.uniform3iv(this.addr,e)}function Vv(t,e){t.uniform4iv(this.addr,e)}function Wv(t,e){t.uniform1uiv(this.addr,e)}function Gv(t,e){t.uniform2uiv(this.addr,e)}function qv(t,e){t.uniform3uiv(this.addr,e)}function Xv(t,e){t.uniform4uiv(this.addr,e)}function Yv(t,e,n){let i=this.cache,s=e.length,r=Yl(n,s);ln(i,r)||(t.uniform1iv(this.addr,r),cn(i,r));for(let o=0;o!==s;++o)n.setTexture2D(e[o]||F0,r[o])}function $v(t,e,n){let i=this.cache,s=e.length,r=Yl(n,s);ln(i,r)||(t.uniform1iv(this.addr,r),cn(i,r));for(let o=0;o!==s;++o)n.setTexture3D(e[o]||B0,r[o])}function Zv(t,e,n){let i=this.cache,s=e.length,r=Yl(n,s);ln(i,r)||(t.uniform1iv(this.addr,r),cn(i,r));for(let o=0;o!==s;++o)n.setTextureCube(e[o]||z0,r[o])}function Kv(t,e,n){let i=this.cache,s=e.length,r=Yl(n,s);ln(i,r)||(t.uniform1iv(this.addr,r),cn(i,r));for(let o=0;o!==s;++o)n.setTexture2DArray(e[o]||O0,r[o])}function Jv(t){switch(t){case 5126:return Pv;case 35664:return Lv;case 35665:return Dv;case 35666:return Uv;case 35674:return Nv;case 35675:return Fv;case 35676:return Ov;case 5124:case 35670:return Bv;case 35667:case 35671:return zv;case 35668:case 35672:return Hv;case 35669:case 35673:return Vv;case 5125:return Wv;case 36294:return Gv;case 36295:return qv;case 36296:return Xv;case 35678:case 36198:case 36298:case 36306:case 35682:return Yv;case 35679:case 36299:case 36307:return $v;case 35680:case 36300:case 36308:case 36293:return Zv;case 36289:case 36303:case 36311:case 36292:return Kv}}var pf=class{constructor(e,n,i){this.id=e,this.addr=i,this.cache=[],this.type=n.type,this.setValue=Iv(n.type)}},mf=class{constructor(e,n,i){this.id=e,this.addr=i,this.cache=[],this.type=n.type,this.size=n.size,this.setValue=Jv(n.type)}},gf=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,n,i){let s=this.seq;for(let r=0,o=s.length;r!==o;++r){let a=s[r];a.setValue(e,n[a.id],i)}}},vh=/(\w+)(\])?(\[|\.)?/g;function t0(t,e){t.seq.push(e),t.map[e.id]=e}function jv(t,e,n){let i=t.name,s=i.length;for(vh.lastIndex=0;;){let r=vh.exec(i),o=vh.lastIndex,a=r[1],l=r[2]==="]",c=r[3];if(l&&(a=a|0),c===void 0||c==="["&&o+2===s){t0(n,c===void 0?new pf(a,t,e):new mf(a,t,e));break}else{let f=n.map[a];f===void 0&&(f=new gf(a),t0(n,f)),n=f}}}var so=class{constructor(e,n){this.seq=[],this.map={};let i=e.getProgramParameter(n,e.ACTIVE_UNIFORMS);for(let s=0;s<i;++s){let r=e.getActiveUniform(n,s),o=e.getUniformLocation(n,r.name);jv(r,o,this)}}setValue(e,n,i,s){let r=this.map[n];r!==void 0&&r.setValue(e,i,s)}setOptional(e,n,i){let s=n[i];s!==void 0&&this.setValue(e,i,s)}static upload(e,n,i,s){for(let r=0,o=n.length;r!==o;++r){let a=n[r],l=i[a.id];l.needsUpdate!==!1&&a.setValue(e,l.value,s)}}static seqWithValue(e,n){let i=[];for(let s=0,r=e.length;s!==r;++s){let o=e[s];o.id in n&&i.push(o)}return i}};function n0(t,e,n){let i=t.createShader(e);return t.shaderSource(i,n),t.compileShader(i),i}var Qv=37297,e_=0;function t_(t,e){let n=t.split(`
`),i=[],s=Math.max(e-6,0),r=Math.min(e+6,n.length);for(let o=s;o<r;o++){let a=o+1;i.push(`${a===e?">":" "} ${a}: ${n[o]}`)}return i.join(`
`)}var i0=new ut;function n_(t){St._getMatrix(i0,St.workingColorSpace,t);let e=`mat3( ${i0.elements.map(n=>n.toFixed(4))} )`;switch(St.getTransfer(t)){case ql:return[e,"LinearTransferOETF"];case Nt:return[e,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",t),[e,"LinearTransferOETF"]}}function s0(t,e,n){let i=t.getShaderParameter(e,t.COMPILE_STATUS),s=t.getShaderInfoLog(e).trim();if(i&&s==="")return"";let r=/ERROR: 0:(\d+)/.exec(s);if(r){let o=parseInt(r[1]);return n.toUpperCase()+`

`+s+`

`+t_(t.getShaderSource(e),o)}else return s}function i_(t,e){let n=n_(e);return[`vec4 ${t}( vec4 value ) {`,`	return ${n[1]}( vec4( value.rgb * ${n[0]}, value.a ) );`,"}"].join(`
`)}function s_(t,e){let n;switch(e){case kg:n="Linear";break;case Ig:n="Reinhard";break;case Pg:n="Cineon";break;case Lg:n="ACESFilmic";break;case Ug:n="AgX";break;case Ng:n="Neutral";break;case Dg:n="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),n="Linear"}return"vec3 "+t+"( vec3 color ) { return "+n+"ToneMapping( color ); }"}var ll=new Q;function r_(){St.getLuminanceCoefficients(ll);let t=ll.x.toFixed(4),e=ll.y.toFixed(4),n=ll.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${t}, ${e}, ${n} );`,"	return dot( weights, rgb );","}"].join(`
`)}function o_(t){return[t.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",t.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(ia).join(`
`)}function a_(t){let e=[];for(let n in t){let i=t[n];i!==!1&&e.push("#define "+n+" "+i)}return e.join(`
`)}function l_(t,e){let n={},i=t.getProgramParameter(e,t.ACTIVE_ATTRIBUTES);for(let s=0;s<i;s++){let r=t.getActiveAttrib(e,s),o=r.name,a=1;r.type===t.FLOAT_MAT2&&(a=2),r.type===t.FLOAT_MAT3&&(a=3),r.type===t.FLOAT_MAT4&&(a=4),n[o]={type:r.type,location:t.getAttribLocation(e,o),locationSize:a}}return n}function ia(t){return t!==""}function r0(t,e){let n=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return t.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function o0(t,e){return t.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var c_=/^[ \t]*#include +<([\w\d./]+)>/gm;function xf(t){return t.replace(c_,f_)}var h_=new Map;function f_(t,e){let n=_t[e];if(n===void 0){let i=h_.get(e);if(i!==void 0)n=_t[i],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,i);else throw new Error("Can not resolve #include <"+e+">")}return xf(n)}var u_=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function a0(t){return t.replace(u_,d_)}function d_(t,e,n,i){let s="";for(let r=parseInt(e);r<parseInt(n);r++)s+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return s}function l0(t){let e=`precision ${t.precision} float;
	precision ${t.precision} int;
	precision ${t.precision} sampler2D;
	precision ${t.precision} samplerCube;
	precision ${t.precision} sampler3D;
	precision ${t.precision} sampler2DArray;
	precision ${t.precision} sampler2DShadow;
	precision ${t.precision} samplerCubeShadow;
	precision ${t.precision} sampler2DArrayShadow;
	precision ${t.precision} isampler2D;
	precision ${t.precision} isampler3D;
	precision ${t.precision} isamplerCube;
	precision ${t.precision} isampler2DArray;
	precision ${t.precision} usampler2D;
	precision ${t.precision} usampler3D;
	precision ${t.precision} usamplerCube;
	precision ${t.precision} usampler2DArray;
	`;return t.precision==="highp"?e+=`
#define HIGH_PRECISION`:t.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:t.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function p_(t){let e="SHADOWMAP_TYPE_BASIC";return t.shadowMapType===b0?e="SHADOWMAP_TYPE_PCF":t.shadowMapType===Vf?e="SHADOWMAP_TYPE_PCF_SOFT":t.shadowMapType===ps&&(e="SHADOWMAP_TYPE_VSM"),e}function m_(t){let e="ENVMAP_TYPE_CUBE";if(t.envMap)switch(t.envMapMode){case oo:case ao:e="ENVMAP_TYPE_CUBE";break;case Gl:e="ENVMAP_TYPE_CUBE_UV";break}return e}function g_(t){let e="ENVMAP_MODE_REFLECTION";if(t.envMap)switch(t.envMapMode){case ao:e="ENVMAP_MODE_REFRACTION";break}return e}function x_(t){let e="ENVMAP_BLENDING_NONE";if(t.envMap)switch(t.combine){case Wl:e="ENVMAP_BLENDING_MULTIPLY";break;case Rg:e="ENVMAP_BLENDING_MIX";break;case Cg:e="ENVMAP_BLENDING_ADD";break}return e}function y_(t){let e=t.envMapCubeUVHeight;if(e===null)return null;let n=Math.log2(e)-2,i=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,n),7*16)),texelHeight:i,maxMip:n}}function v_(t,e,n,i){let s=t.getContext(),r=n.defines,o=n.vertexShader,a=n.fragmentShader,l=p_(n),c=m_(n),h=g_(n),f=x_(n),u=y_(n),m=o_(n),x=a_(r),_=s.createProgram(),g,p,S=n.glslVersion?"#version "+n.glslVersion+`
`:"";n.isRawShaderMaterial?(g=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,x].filter(ia).join(`
`),g.length>0&&(g+=`
`),p=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,x].filter(ia).join(`
`),p.length>0&&(p+=`
`)):(g=[l0(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,x,n.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",n.batching?"#define USE_BATCHING":"",n.batchingColor?"#define USE_BATCHING_COLOR":"",n.instancing?"#define USE_INSTANCING":"",n.instancingColor?"#define USE_INSTANCING_COLOR":"",n.instancingMorph?"#define USE_INSTANCING_MORPH":"",n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.map?"#define USE_MAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+h:"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.displacementMap?"#define USE_DISPLACEMENTMAP":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.mapUv?"#define MAP_UV "+n.mapUv:"",n.alphaMapUv?"#define ALPHAMAP_UV "+n.alphaMapUv:"",n.lightMapUv?"#define LIGHTMAP_UV "+n.lightMapUv:"",n.aoMapUv?"#define AOMAP_UV "+n.aoMapUv:"",n.emissiveMapUv?"#define EMISSIVEMAP_UV "+n.emissiveMapUv:"",n.bumpMapUv?"#define BUMPMAP_UV "+n.bumpMapUv:"",n.normalMapUv?"#define NORMALMAP_UV "+n.normalMapUv:"",n.displacementMapUv?"#define DISPLACEMENTMAP_UV "+n.displacementMapUv:"",n.metalnessMapUv?"#define METALNESSMAP_UV "+n.metalnessMapUv:"",n.roughnessMapUv?"#define ROUGHNESSMAP_UV "+n.roughnessMapUv:"",n.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+n.anisotropyMapUv:"",n.clearcoatMapUv?"#define CLEARCOATMAP_UV "+n.clearcoatMapUv:"",n.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+n.clearcoatNormalMapUv:"",n.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+n.clearcoatRoughnessMapUv:"",n.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+n.iridescenceMapUv:"",n.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+n.iridescenceThicknessMapUv:"",n.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+n.sheenColorMapUv:"",n.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+n.sheenRoughnessMapUv:"",n.specularMapUv?"#define SPECULARMAP_UV "+n.specularMapUv:"",n.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+n.specularColorMapUv:"",n.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+n.specularIntensityMapUv:"",n.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+n.transmissionMapUv:"",n.thicknessMapUv?"#define THICKNESSMAP_UV "+n.thicknessMapUv:"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexColors?"#define USE_COLOR":"",n.vertexAlphas?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.flatShading?"#define FLAT_SHADED":"",n.skinning?"#define USE_SKINNING":"",n.morphTargets?"#define USE_MORPHTARGETS":"",n.morphNormals&&n.flatShading===!1?"#define USE_MORPHNORMALS":"",n.morphColors?"#define USE_MORPHCOLORS":"",n.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+n.morphTextureStride:"",n.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+n.morphTargetsCount:"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+l:"",n.sizeAttenuation?"#define USE_SIZEATTENUATION":"",n.numLightProbes>0?"#define USE_LIGHT_PROBES":"",n.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",n.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(ia).join(`
`),p=[l0(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,x,n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",n.map?"#define USE_MAP":"",n.matcap?"#define USE_MATCAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+c:"",n.envMap?"#define "+h:"",n.envMap?"#define "+f:"",u?"#define CUBEUV_TEXEL_WIDTH "+u.texelWidth:"",u?"#define CUBEUV_TEXEL_HEIGHT "+u.texelHeight:"",u?"#define CUBEUV_MAX_MIP "+u.maxMip+".0":"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoat?"#define USE_CLEARCOAT":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.dispersion?"#define USE_DISPERSION":"",n.iridescence?"#define USE_IRIDESCENCE":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaTest?"#define USE_ALPHATEST":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.sheen?"#define USE_SHEEN":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexColors||n.instancingColor||n.batchingColor?"#define USE_COLOR":"",n.vertexAlphas?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.gradientMap?"#define USE_GRADIENTMAP":"",n.flatShading?"#define FLAT_SHADED":"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+l:"",n.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",n.numLightProbes>0?"#define USE_LIGHT_PROBES":"",n.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",n.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",n.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",n.reverseDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",n.toneMapping!==Ji?"#define TONE_MAPPING":"",n.toneMapping!==Ji?_t.tonemapping_pars_fragment:"",n.toneMapping!==Ji?s_("toneMapping",n.toneMapping):"",n.dithering?"#define DITHERING":"",n.opaque?"#define OPAQUE":"",_t.colorspace_pars_fragment,i_("linearToOutputTexel",n.outputColorSpace),r_(),n.useDepthPacking?"#define DEPTH_PACKING "+n.depthPacking:"",`
`].filter(ia).join(`
`)),o=xf(o),o=r0(o,n),o=o0(o,n),a=xf(a),a=r0(a,n),a=o0(a,n),o=a0(o),a=a0(a),n.isRawShaderMaterial!==!0&&(S=`#version 300 es
`,g=[m,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+g,p=["#define varying in",n.glslVersion===Md?"":"layout(location = 0) out highp vec4 pc_fragColor;",n.glslVersion===Md?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+p);let A=S+g+o,y=S+p+a,k=n0(s,s.VERTEX_SHADER,A),R=n0(s,s.FRAGMENT_SHADER,y);s.attachShader(_,k),s.attachShader(_,R),n.index0AttributeName!==void 0?s.bindAttribLocation(_,0,n.index0AttributeName):n.morphTargets===!0&&s.bindAttribLocation(_,0,"position"),s.linkProgram(_);function I(N){if(t.debug.checkShaderErrors){let X=s.getProgramInfoLog(_).trim(),J=s.getShaderInfoLog(k).trim(),ie=s.getShaderInfoLog(R).trim(),ae=!0,V=!0;if(s.getProgramParameter(_,s.LINK_STATUS)===!1)if(ae=!1,typeof t.debug.onShaderError=="function")t.debug.onShaderError(s,_,k,R);else{let he=s0(s,k,"vertex"),ne=s0(s,R,"fragment");console.error("THREE.WebGLProgram: Shader Error "+s.getError()+" - VALIDATE_STATUS "+s.getProgramParameter(_,s.VALIDATE_STATUS)+`

Material Name: `+N.name+`
Material Type: `+N.type+`

Program Info Log: `+X+`
`+he+`
`+ne)}else X!==""?console.warn("THREE.WebGLProgram: Program Info Log:",X):(J===""||ie==="")&&(V=!1);V&&(N.diagnostics={runnable:ae,programLog:X,vertexShader:{log:J,prefix:g},fragmentShader:{log:ie,prefix:p}})}s.deleteShader(k),s.deleteShader(R),M=new so(s,_),d=l_(s,_)}let M;this.getUniforms=function(){return M===void 0&&I(this),M};let d;this.getAttributes=function(){return d===void 0&&I(this),d};let b=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return b===!1&&(b=s.getProgramParameter(_,Qv)),b},this.destroy=function(){i.releaseStatesOfProgram(this),s.deleteProgram(_),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=e_++,this.cacheKey=e,this.usedTimes=1,this.program=_,this.vertexShader=k,this.fragmentShader=R,this}var __=0,yf=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){let n=e.vertexShader,i=e.fragmentShader,s=this._getShaderStage(n),r=this._getShaderStage(i),o=this._getShaderCacheForMaterial(e);return o.has(s)===!1&&(o.add(s),s.usedTimes++),o.has(r)===!1&&(o.add(r),r.usedTimes++),this}remove(e){let n=this.materialCache.get(e);for(let i of n)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let n=this.materialCache,i=n.get(e);return i===void 0&&(i=new Set,n.set(e,i)),i}_getShaderStage(e){let n=this.shaderCache,i=n.get(e);return i===void 0&&(i=new vf(e),n.set(e,i)),i}},vf=class{constructor(e){this.id=__++,this.code=e,this.usedTimes=0}};function b_(t,e,n,i,s,r,o){let a=new Sl,l=new yf,c=new Set,h=[],f=s.logarithmicDepthBuffer,u=s.vertexTextures,m=s.precision,x={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function _(d){return c.add(d),d===0?"uv":`uv${d}`}function g(d,b,N,X,J){let ie=X.fog,ae=J.geometry,V=d.isMeshStandardMaterial?X.environment:null,he=(d.isMeshStandardMaterial?n:e).get(d.envMap||V),ne=he&&he.mapping===Gl?he.image.height:null,we=x[d.type];d.precision!==null&&(m=s.getMaxPrecision(d.precision),m!==d.precision&&console.warn("THREE.WebGLProgram.getParameters:",d.precision,"not supported, using",m,"instead."));let E=ae.morphAttributes.position||ae.morphAttributes.normal||ae.morphAttributes.color,C=E!==void 0?E.length:0,$=0;ae.morphAttributes.position!==void 0&&($=1),ae.morphAttributes.normal!==void 0&&($=2),ae.morphAttributes.color!==void 0&&($=3);let te,W,B,de;if(we){let gt=Yi[we];te=gt.vertexShader,W=gt.fragmentShader}else te=d.vertexShader,W=d.fragmentShader,l.update(d),B=l.getVertexShaderID(d),de=l.getFragmentShaderID(d);let xe=t.getRenderTarget(),F=t.state.buffers.depth.getReversed(),Y=J.isInstancedMesh===!0,K=J.isBatchedMesh===!0,Z=!!d.map,G=!!d.matcap,re=!!he,U=!!d.aoMap,me=!!d.lightMap,ee=!!d.bumpMap,Se=!!d.normalMap,Ie=!!d.displacementMap,Fe=!!d.emissiveMap,ze=!!d.metalnessMap,O=!!d.roughnessMap,T=d.anisotropy>0,ue=d.clearcoat>0,fe=d.dispersion>0,Ce=d.iridescence>0,Ee=d.sheen>0,Xe=d.transmission>0,v=T&&!!d.anisotropyMap,w=ue&&!!d.clearcoatMap,D=ue&&!!d.clearcoatNormalMap,P=ue&&!!d.clearcoatRoughnessMap,z=Ce&&!!d.iridescenceMap,se=Ce&&!!d.iridescenceThicknessMap,j=Ee&&!!d.sheenColorMap,ce=Ee&&!!d.sheenRoughnessMap,_e=!!d.specularMap,ke=!!d.specularColorMap,Ue=!!d.specularIntensityMap,q=Xe&&!!d.transmissionMap,Pe=Xe&&!!d.thicknessMap,pe=!!d.gradientMap,be=!!d.alphaMap,He=d.alphaTest>0,Be=!!d.alphaHash,st=!!d.extensions,Et=Ji;d.toneMapped&&(xe===null||xe.isXRRenderTarget===!0)&&(Et=t.toneMapping);let vt={shaderID:we,shaderType:d.type,shaderName:d.name,vertexShader:te,fragmentShader:W,defines:d.defines,customVertexShaderID:B,customFragmentShaderID:de,isRawShaderMaterial:d.isRawShaderMaterial===!0,glslVersion:d.glslVersion,precision:m,batching:K,batchingColor:K&&J._colorsTexture!==null,instancing:Y,instancingColor:Y&&J.instanceColor!==null,instancingMorph:Y&&J.morphTexture!==null,supportsVertexTextures:u,outputColorSpace:xe===null?t.outputColorSpace:xe.isXRRenderTarget===!0?xe.texture.colorSpace:Ws,alphaToCoverage:!!d.alphaToCoverage,map:Z,matcap:G,envMap:re,envMapMode:re&&he.mapping,envMapCubeUVHeight:ne,aoMap:U,lightMap:me,bumpMap:ee,normalMap:Se,displacementMap:u&&Ie,emissiveMap:Fe,normalMapObjectSpace:Se&&d.normalMapType===zg,normalMapTangentSpace:Se&&d.normalMapType===Kf,metalnessMap:ze,roughnessMap:O,anisotropy:T,anisotropyMap:v,clearcoat:ue,clearcoatMap:w,clearcoatNormalMap:D,clearcoatRoughnessMap:P,dispersion:fe,iridescence:Ce,iridescenceMap:z,iridescenceThicknessMap:se,sheen:Ee,sheenColorMap:j,sheenRoughnessMap:ce,specularMap:_e,specularColorMap:ke,specularIntensityMap:Ue,transmission:Xe,transmissionMap:q,thicknessMap:Pe,gradientMap:pe,opaque:d.transparent===!1&&d.blending===to&&d.alphaToCoverage===!1,alphaMap:be,alphaTest:He,alphaHash:Be,combine:d.combine,mapUv:Z&&_(d.map.channel),aoMapUv:U&&_(d.aoMap.channel),lightMapUv:me&&_(d.lightMap.channel),bumpMapUv:ee&&_(d.bumpMap.channel),normalMapUv:Se&&_(d.normalMap.channel),displacementMapUv:Ie&&_(d.displacementMap.channel),emissiveMapUv:Fe&&_(d.emissiveMap.channel),metalnessMapUv:ze&&_(d.metalnessMap.channel),roughnessMapUv:O&&_(d.roughnessMap.channel),anisotropyMapUv:v&&_(d.anisotropyMap.channel),clearcoatMapUv:w&&_(d.clearcoatMap.channel),clearcoatNormalMapUv:D&&_(d.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:P&&_(d.clearcoatRoughnessMap.channel),iridescenceMapUv:z&&_(d.iridescenceMap.channel),iridescenceThicknessMapUv:se&&_(d.iridescenceThicknessMap.channel),sheenColorMapUv:j&&_(d.sheenColorMap.channel),sheenRoughnessMapUv:ce&&_(d.sheenRoughnessMap.channel),specularMapUv:_e&&_(d.specularMap.channel),specularColorMapUv:ke&&_(d.specularColorMap.channel),specularIntensityMapUv:Ue&&_(d.specularIntensityMap.channel),transmissionMapUv:q&&_(d.transmissionMap.channel),thicknessMapUv:Pe&&_(d.thicknessMap.channel),alphaMapUv:be&&_(d.alphaMap.channel),vertexTangents:!!ae.attributes.tangent&&(Se||T),vertexColors:d.vertexColors,vertexAlphas:d.vertexColors===!0&&!!ae.attributes.color&&ae.attributes.color.itemSize===4,pointsUvs:J.isPoints===!0&&!!ae.attributes.uv&&(Z||be),fog:!!ie,useFog:d.fog===!0,fogExp2:!!ie&&ie.isFogExp2,flatShading:d.flatShading===!0,sizeAttenuation:d.sizeAttenuation===!0,logarithmicDepthBuffer:f,reverseDepthBuffer:F,skinning:J.isSkinnedMesh===!0,morphTargets:ae.morphAttributes.position!==void 0,morphNormals:ae.morphAttributes.normal!==void 0,morphColors:ae.morphAttributes.color!==void 0,morphTargetsCount:C,morphTextureStride:$,numDirLights:b.directional.length,numPointLights:b.point.length,numSpotLights:b.spot.length,numSpotLightMaps:b.spotLightMap.length,numRectAreaLights:b.rectArea.length,numHemiLights:b.hemi.length,numDirLightShadows:b.directionalShadowMap.length,numPointLightShadows:b.pointShadowMap.length,numSpotLightShadows:b.spotShadowMap.length,numSpotLightShadowsWithMaps:b.numSpotLightShadowsWithMaps,numLightProbes:b.numLightProbes,numClippingPlanes:o.numPlanes,numClipIntersection:o.numIntersection,dithering:d.dithering,shadowMapEnabled:t.shadowMap.enabled&&N.length>0,shadowMapType:t.shadowMap.type,toneMapping:Et,decodeVideoTexture:Z&&d.map.isVideoTexture===!0&&St.getTransfer(d.map.colorSpace)===Nt,decodeVideoTextureEmissive:Fe&&d.emissiveMap.isVideoTexture===!0&&St.getTransfer(d.emissiveMap.colorSpace)===Nt,premultipliedAlpha:d.premultipliedAlpha,doubleSided:d.side===Ii,flipSided:d.side===Gn,useDepthPacking:d.depthPacking>=0,depthPacking:d.depthPacking||0,index0AttributeName:d.index0AttributeName,extensionClipCullDistance:st&&d.extensions.clipCullDistance===!0&&i.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(st&&d.extensions.multiDraw===!0||K)&&i.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:i.has("KHR_parallel_shader_compile"),customProgramCacheKey:d.customProgramCacheKey()};return vt.vertexUv1s=c.has(1),vt.vertexUv2s=c.has(2),vt.vertexUv3s=c.has(3),c.clear(),vt}function p(d){let b=[];if(d.shaderID?b.push(d.shaderID):(b.push(d.customVertexShaderID),b.push(d.customFragmentShaderID)),d.defines!==void 0)for(let N in d.defines)b.push(N),b.push(d.defines[N]);return d.isRawShaderMaterial===!1&&(S(b,d),A(b,d),b.push(t.outputColorSpace)),b.push(d.customProgramCacheKey),b.join()}function S(d,b){d.push(b.precision),d.push(b.outputColorSpace),d.push(b.envMapMode),d.push(b.envMapCubeUVHeight),d.push(b.mapUv),d.push(b.alphaMapUv),d.push(b.lightMapUv),d.push(b.aoMapUv),d.push(b.bumpMapUv),d.push(b.normalMapUv),d.push(b.displacementMapUv),d.push(b.emissiveMapUv),d.push(b.metalnessMapUv),d.push(b.roughnessMapUv),d.push(b.anisotropyMapUv),d.push(b.clearcoatMapUv),d.push(b.clearcoatNormalMapUv),d.push(b.clearcoatRoughnessMapUv),d.push(b.iridescenceMapUv),d.push(b.iridescenceThicknessMapUv),d.push(b.sheenColorMapUv),d.push(b.sheenRoughnessMapUv),d.push(b.specularMapUv),d.push(b.specularColorMapUv),d.push(b.specularIntensityMapUv),d.push(b.transmissionMapUv),d.push(b.thicknessMapUv),d.push(b.combine),d.push(b.fogExp2),d.push(b.sizeAttenuation),d.push(b.morphTargetsCount),d.push(b.morphAttributeCount),d.push(b.numDirLights),d.push(b.numPointLights),d.push(b.numSpotLights),d.push(b.numSpotLightMaps),d.push(b.numHemiLights),d.push(b.numRectAreaLights),d.push(b.numDirLightShadows),d.push(b.numPointLightShadows),d.push(b.numSpotLightShadows),d.push(b.numSpotLightShadowsWithMaps),d.push(b.numLightProbes),d.push(b.shadowMapType),d.push(b.toneMapping),d.push(b.numClippingPlanes),d.push(b.numClipIntersection),d.push(b.depthPacking)}function A(d,b){a.disableAll(),b.supportsVertexTextures&&a.enable(0),b.instancing&&a.enable(1),b.instancingColor&&a.enable(2),b.instancingMorph&&a.enable(3),b.matcap&&a.enable(4),b.envMap&&a.enable(5),b.normalMapObjectSpace&&a.enable(6),b.normalMapTangentSpace&&a.enable(7),b.clearcoat&&a.enable(8),b.iridescence&&a.enable(9),b.alphaTest&&a.enable(10),b.vertexColors&&a.enable(11),b.vertexAlphas&&a.enable(12),b.vertexUv1s&&a.enable(13),b.vertexUv2s&&a.enable(14),b.vertexUv3s&&a.enable(15),b.vertexTangents&&a.enable(16),b.anisotropy&&a.enable(17),b.alphaHash&&a.enable(18),b.batching&&a.enable(19),b.dispersion&&a.enable(20),b.batchingColor&&a.enable(21),d.push(a.mask),a.disableAll(),b.fog&&a.enable(0),b.useFog&&a.enable(1),b.flatShading&&a.enable(2),b.logarithmicDepthBuffer&&a.enable(3),b.reverseDepthBuffer&&a.enable(4),b.skinning&&a.enable(5),b.morphTargets&&a.enable(6),b.morphNormals&&a.enable(7),b.morphColors&&a.enable(8),b.premultipliedAlpha&&a.enable(9),b.shadowMapEnabled&&a.enable(10),b.doubleSided&&a.enable(11),b.flipSided&&a.enable(12),b.useDepthPacking&&a.enable(13),b.dithering&&a.enable(14),b.transmission&&a.enable(15),b.sheen&&a.enable(16),b.opaque&&a.enable(17),b.pointsUvs&&a.enable(18),b.decodeVideoTexture&&a.enable(19),b.decodeVideoTextureEmissive&&a.enable(20),b.alphaToCoverage&&a.enable(21),d.push(a.mask)}function y(d){let b=x[d.type],N;if(b){let X=Yi[b];N=yo.clone(X.uniforms)}else N=d.uniforms;return N}function k(d,b){let N;for(let X=0,J=h.length;X<J;X++){let ie=h[X];if(ie.cacheKey===b){N=ie,++N.usedTimes;break}}return N===void 0&&(N=new v_(t,b,d,r),h.push(N)),N}function R(d){if(--d.usedTimes===0){let b=h.indexOf(d);h[b]=h[h.length-1],h.pop(),d.destroy()}}function I(d){l.remove(d)}function M(){l.dispose()}return{getParameters:g,getProgramCacheKey:p,getUniforms:y,acquireProgram:k,releaseProgram:R,releaseShaderCache:I,programs:h,dispose:M}}function M_(){let t=new WeakMap;function e(o){return t.has(o)}function n(o){let a=t.get(o);return a===void 0&&(a={},t.set(o,a)),a}function i(o){t.delete(o)}function s(o,a,l){t.get(o)[a]=l}function r(){t=new WeakMap}return{has:e,get:n,remove:i,update:s,dispose:r}}function w_(t,e){return t.groupOrder!==e.groupOrder?t.groupOrder-e.groupOrder:t.renderOrder!==e.renderOrder?t.renderOrder-e.renderOrder:t.material.id!==e.material.id?t.material.id-e.material.id:t.z!==e.z?t.z-e.z:t.id-e.id}function c0(t,e){return t.groupOrder!==e.groupOrder?t.groupOrder-e.groupOrder:t.renderOrder!==e.renderOrder?t.renderOrder-e.renderOrder:t.z!==e.z?e.z-t.z:t.id-e.id}function h0(){let t=[],e=0,n=[],i=[],s=[];function r(){e=0,n.length=0,i.length=0,s.length=0}function o(f,u,m,x,_,g){let p=t[e];return p===void 0?(p={id:f.id,object:f,geometry:u,material:m,groupOrder:x,renderOrder:f.renderOrder,z:_,group:g},t[e]=p):(p.id=f.id,p.object=f,p.geometry=u,p.material=m,p.groupOrder=x,p.renderOrder=f.renderOrder,p.z=_,p.group=g),e++,p}function a(f,u,m,x,_,g){let p=o(f,u,m,x,_,g);m.transmission>0?i.push(p):m.transparent===!0?s.push(p):n.push(p)}function l(f,u,m,x,_,g){let p=o(f,u,m,x,_,g);m.transmission>0?i.unshift(p):m.transparent===!0?s.unshift(p):n.unshift(p)}function c(f,u){n.length>1&&n.sort(f||w_),i.length>1&&i.sort(u||c0),s.length>1&&s.sort(u||c0)}function h(){for(let f=e,u=t.length;f<u;f++){let m=t[f];if(m.id===null)break;m.id=null,m.object=null,m.geometry=null,m.material=null,m.group=null}}return{opaque:n,transmissive:i,transparent:s,init:r,push:a,unshift:l,finish:h,sort:c}}function S_(){let t=new WeakMap;function e(i,s){let r=t.get(i),o;return r===void 0?(o=new h0,t.set(i,[o])):s>=r.length?(o=new h0,r.push(o)):o=r[s],o}function n(){t=new WeakMap}return{get:e,dispose:n}}function T_(){let t={};return{get:function(e){if(t[e.id]!==void 0)return t[e.id];let n;switch(e.type){case"DirectionalLight":n={direction:new Q,color:new We};break;case"SpotLight":n={position:new Q,direction:new Q,color:new We,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":n={position:new Q,color:new We,distance:0,decay:0};break;case"HemisphereLight":n={direction:new Q,skyColor:new We,groundColor:new We};break;case"RectAreaLight":n={color:new We,position:new Q,halfWidth:new Q,halfHeight:new Q};break}return t[e.id]=n,n}}}function E_(){let t={};return{get:function(e){if(t[e.id]!==void 0)return t[e.id];let n;switch(e.type){case"DirectionalLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new tt};break;case"SpotLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new tt};break;case"PointLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new tt,shadowCameraNear:1,shadowCameraFar:1e3};break}return t[e.id]=n,n}}}var A_=0;function R_(t,e){return(e.castShadow?2:0)-(t.castShadow?2:0)+(e.map?1:0)-(t.map?1:0)}function C_(t){let e=new T_,n=E_(),i={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)i.probe.push(new Q);let s=new Q,r=new Mt,o=new Mt;function a(c){let h=0,f=0,u=0;for(let d=0;d<9;d++)i.probe[d].set(0,0,0);let m=0,x=0,_=0,g=0,p=0,S=0,A=0,y=0,k=0,R=0,I=0;c.sort(R_);for(let d=0,b=c.length;d<b;d++){let N=c[d],X=N.color,J=N.intensity,ie=N.distance,ae=N.shadow&&N.shadow.map?N.shadow.map.texture:null;if(N.isAmbientLight)h+=X.r*J,f+=X.g*J,u+=X.b*J;else if(N.isLightProbe){for(let V=0;V<9;V++)i.probe[V].addScaledVector(N.sh.coefficients[V],J);I++}else if(N.isDirectionalLight){let V=e.get(N);if(V.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let he=N.shadow,ne=n.get(N);ne.shadowIntensity=he.intensity,ne.shadowBias=he.bias,ne.shadowNormalBias=he.normalBias,ne.shadowRadius=he.radius,ne.shadowMapSize=he.mapSize,i.directionalShadow[m]=ne,i.directionalShadowMap[m]=ae,i.directionalShadowMatrix[m]=N.shadow.matrix,S++}i.directional[m]=V,m++}else if(N.isSpotLight){let V=e.get(N);V.position.setFromMatrixPosition(N.matrixWorld),V.color.copy(X).multiplyScalar(J),V.distance=ie,V.coneCos=Math.cos(N.angle),V.penumbraCos=Math.cos(N.angle*(1-N.penumbra)),V.decay=N.decay,i.spot[_]=V;let he=N.shadow;if(N.map&&(i.spotLightMap[k]=N.map,k++,he.updateMatrices(N),N.castShadow&&R++),i.spotLightMatrix[_]=he.matrix,N.castShadow){let ne=n.get(N);ne.shadowIntensity=he.intensity,ne.shadowBias=he.bias,ne.shadowNormalBias=he.normalBias,ne.shadowRadius=he.radius,ne.shadowMapSize=he.mapSize,i.spotShadow[_]=ne,i.spotShadowMap[_]=ae,y++}_++}else if(N.isRectAreaLight){let V=e.get(N);V.color.copy(X).multiplyScalar(J),V.halfWidth.set(N.width*.5,0,0),V.halfHeight.set(0,N.height*.5,0),i.rectArea[g]=V,g++}else if(N.isPointLight){let V=e.get(N);if(V.color.copy(N.color).multiplyScalar(N.intensity),V.distance=N.distance,V.decay=N.decay,N.castShadow){let he=N.shadow,ne=n.get(N);ne.shadowIntensity=he.intensity,ne.shadowBias=he.bias,ne.shadowNormalBias=he.normalBias,ne.shadowRadius=he.radius,ne.shadowMapSize=he.mapSize,ne.shadowCameraNear=he.camera.near,ne.shadowCameraFar=he.camera.far,i.pointShadow[x]=ne,i.pointShadowMap[x]=ae,i.pointShadowMatrix[x]=N.shadow.matrix,A++}i.point[x]=V,x++}else if(N.isHemisphereLight){let V=e.get(N);V.skyColor.copy(N.color).multiplyScalar(J),V.groundColor.copy(N.groundColor).multiplyScalar(J),i.hemi[p]=V,p++}}g>0&&(t.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=Ve.LTC_FLOAT_1,i.rectAreaLTC2=Ve.LTC_FLOAT_2):(i.rectAreaLTC1=Ve.LTC_HALF_1,i.rectAreaLTC2=Ve.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=f,i.ambient[2]=u;let M=i.hash;(M.directionalLength!==m||M.pointLength!==x||M.spotLength!==_||M.rectAreaLength!==g||M.hemiLength!==p||M.numDirectionalShadows!==S||M.numPointShadows!==A||M.numSpotShadows!==y||M.numSpotMaps!==k||M.numLightProbes!==I)&&(i.directional.length=m,i.spot.length=_,i.rectArea.length=g,i.point.length=x,i.hemi.length=p,i.directionalShadow.length=S,i.directionalShadowMap.length=S,i.pointShadow.length=A,i.pointShadowMap.length=A,i.spotShadow.length=y,i.spotShadowMap.length=y,i.directionalShadowMatrix.length=S,i.pointShadowMatrix.length=A,i.spotLightMatrix.length=y+k-R,i.spotLightMap.length=k,i.numSpotLightShadowsWithMaps=R,i.numLightProbes=I,M.directionalLength=m,M.pointLength=x,M.spotLength=_,M.rectAreaLength=g,M.hemiLength=p,M.numDirectionalShadows=S,M.numPointShadows=A,M.numSpotShadows=y,M.numSpotMaps=k,M.numLightProbes=I,i.version=A_++)}function l(c,h){let f=0,u=0,m=0,x=0,_=0,g=h.matrixWorldInverse;for(let p=0,S=c.length;p<S;p++){let A=c[p];if(A.isDirectionalLight){let y=i.directional[f];y.direction.setFromMatrixPosition(A.matrixWorld),s.setFromMatrixPosition(A.target.matrixWorld),y.direction.sub(s),y.direction.transformDirection(g),f++}else if(A.isSpotLight){let y=i.spot[m];y.position.setFromMatrixPosition(A.matrixWorld),y.position.applyMatrix4(g),y.direction.setFromMatrixPosition(A.matrixWorld),s.setFromMatrixPosition(A.target.matrixWorld),y.direction.sub(s),y.direction.transformDirection(g),m++}else if(A.isRectAreaLight){let y=i.rectArea[x];y.position.setFromMatrixPosition(A.matrixWorld),y.position.applyMatrix4(g),o.identity(),r.copy(A.matrixWorld),r.premultiply(g),o.extractRotation(r),y.halfWidth.set(A.width*.5,0,0),y.halfHeight.set(0,A.height*.5,0),y.halfWidth.applyMatrix4(o),y.halfHeight.applyMatrix4(o),x++}else if(A.isPointLight){let y=i.point[u];y.position.setFromMatrixPosition(A.matrixWorld),y.position.applyMatrix4(g),u++}else if(A.isHemisphereLight){let y=i.hemi[_];y.direction.setFromMatrixPosition(A.matrixWorld),y.direction.transformDirection(g),_++}}}return{setup:a,setupView:l,state:i}}function f0(t){let e=new C_(t),n=[],i=[];function s(h){c.camera=h,n.length=0,i.length=0}function r(h){n.push(h)}function o(h){i.push(h)}function a(){e.setup(n)}function l(h){e.setupView(n,h)}let c={lightsArray:n,shadowsArray:i,camera:null,lights:e,transmissionRenderTarget:{}};return{init:s,state:c,setupLights:a,setupLightsView:l,pushLight:r,pushShadow:o}}function k_(t){let e=new WeakMap;function n(s,r=0){let o=e.get(s),a;return o===void 0?(a=new f0(t),e.set(s,[a])):r>=o.length?(a=new f0(t),o.push(a)):a=o[r],a}function i(){e=new WeakMap}return{get:n,dispose:i}}var _f=class extends _s{static get type(){return"MeshDepthMaterial"}constructor(e){super(),this.isMeshDepthMaterial=!0,this.depthPacking=Og,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},bf=class extends _s{static get type(){return"MeshDistanceMaterial"}constructor(e){super(),this.isMeshDistanceMaterial=!0,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}},I_=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,P_=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function L_(t,e,n){let i=new oa,s=new tt,r=new tt,o=new Tt,a=new _f({depthPacking:Bg}),l=new bf,c={},h=n.maxTextureSize,f={[Os]:Gn,[Gn]:Os,[Ii]:Ii},u=new $t({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new tt},radius:{value:4}},vertexShader:I_,fragmentShader:P_}),m=u.clone();m.defines.HORIZONTAL_PASS=1;let x=new kt;x.setAttribute("position",new Ht(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let _=new Ct(x,u),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=b0;let p=this.type;this.render=function(R,I,M){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||R.length===0)return;let d=t.getRenderTarget(),b=t.getActiveCubeFace(),N=t.getActiveMipmapLevel(),X=t.state;X.setBlending(Ki),X.buffers.color.setClear(1,1,1,1),X.buffers.depth.setTest(!0),X.setScissorTest(!1);let J=p!==ps&&this.type===ps,ie=p===ps&&this.type!==ps;for(let ae=0,V=R.length;ae<V;ae++){let he=R[ae],ne=he.shadow;if(ne===void 0){console.warn("THREE.WebGLShadowMap:",he,"has no shadow.");continue}if(ne.autoUpdate===!1&&ne.needsUpdate===!1)continue;s.copy(ne.mapSize);let we=ne.getFrameExtents();if(s.multiply(we),r.copy(ne.mapSize),(s.x>h||s.y>h)&&(s.x>h&&(r.x=Math.floor(h/we.x),s.x=r.x*we.x,ne.mapSize.x=r.x),s.y>h&&(r.y=Math.floor(h/we.y),s.y=r.y*we.y,ne.mapSize.y=r.y)),ne.map===null||J===!0||ie===!0){let C=this.type!==ps?{minFilter:ri,magFilter:ri}:{};ne.map!==null&&ne.map.dispose(),ne.map=new xn(s.x,s.y,C),ne.map.texture.name=he.name+".shadowMap",ne.camera.updateProjectionMatrix()}t.setRenderTarget(ne.map),t.clear();let E=ne.getViewportCount();for(let C=0;C<E;C++){let $=ne.getViewport(C);o.set(r.x*$.x,r.y*$.y,r.x*$.z,r.y*$.w),X.viewport(o),ne.updateMatrices(he,C),i=ne.getFrustum(),y(I,M,ne.camera,he,this.type)}ne.isPointLightShadow!==!0&&this.type===ps&&S(ne,M),ne.needsUpdate=!1}p=this.type,g.needsUpdate=!1,t.setRenderTarget(d,b,N)};function S(R,I){let M=e.update(_);u.defines.VSM_SAMPLES!==R.blurSamples&&(u.defines.VSM_SAMPLES=R.blurSamples,m.defines.VSM_SAMPLES=R.blurSamples,u.needsUpdate=!0,m.needsUpdate=!0),R.mapPass===null&&(R.mapPass=new xn(s.x,s.y)),u.uniforms.shadow_pass.value=R.map.texture,u.uniforms.resolution.value=R.mapSize,u.uniforms.radius.value=R.radius,t.setRenderTarget(R.mapPass),t.clear(),t.renderBufferDirect(I,null,M,u,_,null),m.uniforms.shadow_pass.value=R.mapPass.texture,m.uniforms.resolution.value=R.mapSize,m.uniforms.radius.value=R.radius,t.setRenderTarget(R.map),t.clear(),t.renderBufferDirect(I,null,M,m,_,null)}function A(R,I,M,d){let b=null,N=M.isPointLight===!0?R.customDistanceMaterial:R.customDepthMaterial;if(N!==void 0)b=N;else if(b=M.isPointLight===!0?l:a,t.localClippingEnabled&&I.clipShadows===!0&&Array.isArray(I.clippingPlanes)&&I.clippingPlanes.length!==0||I.displacementMap&&I.displacementScale!==0||I.alphaMap&&I.alphaTest>0||I.map&&I.alphaTest>0){let X=b.uuid,J=I.uuid,ie=c[X];ie===void 0&&(ie={},c[X]=ie);let ae=ie[J];ae===void 0&&(ae=b.clone(),ie[J]=ae,I.addEventListener("dispose",k)),b=ae}if(b.visible=I.visible,b.wireframe=I.wireframe,d===ps?b.side=I.shadowSide!==null?I.shadowSide:I.side:b.side=I.shadowSide!==null?I.shadowSide:f[I.side],b.alphaMap=I.alphaMap,b.alphaTest=I.alphaTest,b.map=I.map,b.clipShadows=I.clipShadows,b.clippingPlanes=I.clippingPlanes,b.clipIntersection=I.clipIntersection,b.displacementMap=I.displacementMap,b.displacementScale=I.displacementScale,b.displacementBias=I.displacementBias,b.wireframeLinewidth=I.wireframeLinewidth,b.linewidth=I.linewidth,M.isPointLight===!0&&b.isMeshDistanceMaterial===!0){let X=t.properties.get(b);X.light=M}return b}function y(R,I,M,d,b){if(R.visible===!1)return;if(R.layers.test(I.layers)&&(R.isMesh||R.isLine||R.isPoints)&&(R.castShadow||R.receiveShadow&&b===ps)&&(!R.frustumCulled||i.intersectsObject(R))){R.modelViewMatrix.multiplyMatrices(M.matrixWorldInverse,R.matrixWorld);let J=e.update(R),ie=R.material;if(Array.isArray(ie)){let ae=J.groups;for(let V=0,he=ae.length;V<he;V++){let ne=ae[V],we=ie[ne.materialIndex];if(we&&we.visible){let E=A(R,we,d,b);R.onBeforeShadow(t,R,I,M,J,E,ne),t.renderBufferDirect(M,null,J,E,R,ne),R.onAfterShadow(t,R,I,M,J,E,ne)}}}else if(ie.visible){let ae=A(R,ie,d,b);R.onBeforeShadow(t,R,I,M,J,ae,null),t.renderBufferDirect(M,null,J,ae,R,null),R.onAfterShadow(t,R,I,M,J,ae,null)}}let X=R.children;for(let J=0,ie=X.length;J<ie;J++)y(X[J],I,M,d,b)}function k(R){R.target.removeEventListener("dispose",k);for(let M in c){let d=c[M],b=R.target.uuid;b in d&&(d[b].dispose(),delete d[b])}}}var D_={[Sh]:Th,[Eh]:Ch,[Ah]:kh,[ro]:Rh,[Th]:Sh,[Ch]:Eh,[kh]:Ah,[Rh]:ro};function U_(t,e){function n(){let q=!1,Pe=new Tt,pe=null,be=new Tt(0,0,0,0);return{setMask:function(He){pe!==He&&!q&&(t.colorMask(He,He,He,He),pe=He)},setLocked:function(He){q=He},setClear:function(He,Be,st,Et,vt){vt===!0&&(He*=Et,Be*=Et,st*=Et),Pe.set(He,Be,st,Et),be.equals(Pe)===!1&&(t.clearColor(He,Be,st,Et),be.copy(Pe))},reset:function(){q=!1,pe=null,be.set(-1,0,0,0)}}}function i(){let q=!1,Pe=!1,pe=null,be=null,He=null;return{setReversed:function(Be){if(Pe!==Be){let st=e.get("EXT_clip_control");Pe?st.clipControlEXT(st.LOWER_LEFT_EXT,st.ZERO_TO_ONE_EXT):st.clipControlEXT(st.LOWER_LEFT_EXT,st.NEGATIVE_ONE_TO_ONE_EXT);let Et=He;He=null,this.setClear(Et)}Pe=Be},getReversed:function(){return Pe},setTest:function(Be){Be?xe(t.DEPTH_TEST):F(t.DEPTH_TEST)},setMask:function(Be){pe!==Be&&!q&&(t.depthMask(Be),pe=Be)},setFunc:function(Be){if(Pe&&(Be=D_[Be]),be!==Be){switch(Be){case Sh:t.depthFunc(t.NEVER);break;case Th:t.depthFunc(t.ALWAYS);break;case Eh:t.depthFunc(t.LESS);break;case ro:t.depthFunc(t.LEQUAL);break;case Ah:t.depthFunc(t.EQUAL);break;case Rh:t.depthFunc(t.GEQUAL);break;case Ch:t.depthFunc(t.GREATER);break;case kh:t.depthFunc(t.NOTEQUAL);break;default:t.depthFunc(t.LEQUAL)}be=Be}},setLocked:function(Be){q=Be},setClear:function(Be){He!==Be&&(Pe&&(Be=1-Be),t.clearDepth(Be),He=Be)},reset:function(){q=!1,pe=null,be=null,He=null,Pe=!1}}}function s(){let q=!1,Pe=null,pe=null,be=null,He=null,Be=null,st=null,Et=null,vt=null;return{setTest:function(gt){q||(gt?xe(t.STENCIL_TEST):F(t.STENCIL_TEST))},setMask:function(gt){Pe!==gt&&!q&&(t.stencilMask(gt),Pe=gt)},setFunc:function(gt,Ot,Yt){(pe!==gt||be!==Ot||He!==Yt)&&(t.stencilFunc(gt,Ot,Yt),pe=gt,be=Ot,He=Yt)},setOp:function(gt,Ot,Yt){(Be!==gt||st!==Ot||Et!==Yt)&&(t.stencilOp(gt,Ot,Yt),Be=gt,st=Ot,Et=Yt)},setLocked:function(gt){q=gt},setClear:function(gt){vt!==gt&&(t.clearStencil(gt),vt=gt)},reset:function(){q=!1,Pe=null,pe=null,be=null,He=null,Be=null,st=null,Et=null,vt=null}}}let r=new n,o=new i,a=new s,l=new WeakMap,c=new WeakMap,h={},f={},u=new WeakMap,m=[],x=null,_=!1,g=null,p=null,S=null,A=null,y=null,k=null,R=null,I=new We(0,0,0),M=0,d=!1,b=null,N=null,X=null,J=null,ie=null,ae=t.getParameter(t.MAX_COMBINED_TEXTURE_IMAGE_UNITS),V=!1,he=0,ne=t.getParameter(t.VERSION);ne.indexOf("WebGL")!==-1?(he=parseFloat(/^WebGL (\d)/.exec(ne)[1]),V=he>=1):ne.indexOf("OpenGL ES")!==-1&&(he=parseFloat(/^OpenGL ES (\d)/.exec(ne)[1]),V=he>=2);let we=null,E={},C=t.getParameter(t.SCISSOR_BOX),$=t.getParameter(t.VIEWPORT),te=new Tt().fromArray(C),W=new Tt().fromArray($);function B(q,Pe,pe,be){let He=new Uint8Array(4),Be=t.createTexture();t.bindTexture(q,Be),t.texParameteri(q,t.TEXTURE_MIN_FILTER,t.NEAREST),t.texParameteri(q,t.TEXTURE_MAG_FILTER,t.NEAREST);for(let st=0;st<pe;st++)q===t.TEXTURE_3D||q===t.TEXTURE_2D_ARRAY?t.texImage3D(Pe,0,t.RGBA,1,1,be,0,t.RGBA,t.UNSIGNED_BYTE,He):t.texImage2D(Pe+st,0,t.RGBA,1,1,0,t.RGBA,t.UNSIGNED_BYTE,He);return Be}let de={};de[t.TEXTURE_2D]=B(t.TEXTURE_2D,t.TEXTURE_2D,1),de[t.TEXTURE_CUBE_MAP]=B(t.TEXTURE_CUBE_MAP,t.TEXTURE_CUBE_MAP_POSITIVE_X,6),de[t.TEXTURE_2D_ARRAY]=B(t.TEXTURE_2D_ARRAY,t.TEXTURE_2D_ARRAY,1,1),de[t.TEXTURE_3D]=B(t.TEXTURE_3D,t.TEXTURE_3D,1,1),r.setClear(0,0,0,1),o.setClear(1),a.setClear(0),xe(t.DEPTH_TEST),o.setFunc(ro),ee(!1),Se(pd),xe(t.CULL_FACE),U(Ki);function xe(q){h[q]!==!0&&(t.enable(q),h[q]=!0)}function F(q){h[q]!==!1&&(t.disable(q),h[q]=!1)}function Y(q,Pe){return f[q]!==Pe?(t.bindFramebuffer(q,Pe),f[q]=Pe,q===t.DRAW_FRAMEBUFFER&&(f[t.FRAMEBUFFER]=Pe),q===t.FRAMEBUFFER&&(f[t.DRAW_FRAMEBUFFER]=Pe),!0):!1}function K(q,Pe){let pe=m,be=!1;if(q){pe=u.get(Pe),pe===void 0&&(pe=[],u.set(Pe,pe));let He=q.textures;if(pe.length!==He.length||pe[0]!==t.COLOR_ATTACHMENT0){for(let Be=0,st=He.length;Be<st;Be++)pe[Be]=t.COLOR_ATTACHMENT0+Be;pe.length=He.length,be=!0}}else pe[0]!==t.BACK&&(pe[0]=t.BACK,be=!0);be&&t.drawBuffers(pe)}function Z(q){return x!==q?(t.useProgram(q),x=q,!0):!1}let G={[dr]:t.FUNC_ADD,[fg]:t.FUNC_SUBTRACT,[ug]:t.FUNC_REVERSE_SUBTRACT};G[dg]=t.MIN,G[pg]=t.MAX;let re={[mg]:t.ZERO,[gg]:t.ONE,[xg]:t.SRC_COLOR,[Mh]:t.SRC_ALPHA,[wg]:t.SRC_ALPHA_SATURATE,[bg]:t.DST_COLOR,[vg]:t.DST_ALPHA,[yg]:t.ONE_MINUS_SRC_COLOR,[wh]:t.ONE_MINUS_SRC_ALPHA,[Mg]:t.ONE_MINUS_DST_COLOR,[_g]:t.ONE_MINUS_DST_ALPHA,[Sg]:t.CONSTANT_COLOR,[Tg]:t.ONE_MINUS_CONSTANT_COLOR,[Eg]:t.CONSTANT_ALPHA,[Ag]:t.ONE_MINUS_CONSTANT_ALPHA};function U(q,Pe,pe,be,He,Be,st,Et,vt,gt){if(q===Ki){_===!0&&(F(t.BLEND),_=!1);return}if(_===!1&&(xe(t.BLEND),_=!0),q!==hg){if(q!==g||gt!==d){if((p!==dr||y!==dr)&&(t.blendEquation(t.FUNC_ADD),p=dr,y=dr),gt)switch(q){case to:t.blendFuncSeparate(t.ONE,t.ONE_MINUS_SRC_ALPHA,t.ONE,t.ONE_MINUS_SRC_ALPHA);break;case ji:t.blendFunc(t.ONE,t.ONE);break;case md:t.blendFuncSeparate(t.ZERO,t.ONE_MINUS_SRC_COLOR,t.ZERO,t.ONE);break;case gd:t.blendFuncSeparate(t.ZERO,t.SRC_COLOR,t.ZERO,t.SRC_ALPHA);break;default:console.error("THREE.WebGLState: Invalid blending: ",q);break}else switch(q){case to:t.blendFuncSeparate(t.SRC_ALPHA,t.ONE_MINUS_SRC_ALPHA,t.ONE,t.ONE_MINUS_SRC_ALPHA);break;case ji:t.blendFunc(t.SRC_ALPHA,t.ONE);break;case md:t.blendFuncSeparate(t.ZERO,t.ONE_MINUS_SRC_COLOR,t.ZERO,t.ONE);break;case gd:t.blendFunc(t.ZERO,t.SRC_COLOR);break;default:console.error("THREE.WebGLState: Invalid blending: ",q);break}S=null,A=null,k=null,R=null,I.set(0,0,0),M=0,g=q,d=gt}return}He=He||Pe,Be=Be||pe,st=st||be,(Pe!==p||He!==y)&&(t.blendEquationSeparate(G[Pe],G[He]),p=Pe,y=He),(pe!==S||be!==A||Be!==k||st!==R)&&(t.blendFuncSeparate(re[pe],re[be],re[Be],re[st]),S=pe,A=be,k=Be,R=st),(Et.equals(I)===!1||vt!==M)&&(t.blendColor(Et.r,Et.g,Et.b,vt),I.copy(Et),M=vt),g=q,d=!1}function me(q,Pe){q.side===Ii?F(t.CULL_FACE):xe(t.CULL_FACE);let pe=q.side===Gn;Pe&&(pe=!pe),ee(pe),q.blending===to&&q.transparent===!1?U(Ki):U(q.blending,q.blendEquation,q.blendSrc,q.blendDst,q.blendEquationAlpha,q.blendSrcAlpha,q.blendDstAlpha,q.blendColor,q.blendAlpha,q.premultipliedAlpha),o.setFunc(q.depthFunc),o.setTest(q.depthTest),o.setMask(q.depthWrite),r.setMask(q.colorWrite);let be=q.stencilWrite;a.setTest(be),be&&(a.setMask(q.stencilWriteMask),a.setFunc(q.stencilFunc,q.stencilRef,q.stencilFuncMask),a.setOp(q.stencilFail,q.stencilZFail,q.stencilZPass)),Fe(q.polygonOffset,q.polygonOffsetFactor,q.polygonOffsetUnits),q.alphaToCoverage===!0?xe(t.SAMPLE_ALPHA_TO_COVERAGE):F(t.SAMPLE_ALPHA_TO_COVERAGE)}function ee(q){b!==q&&(q?t.frontFace(t.CW):t.frontFace(t.CCW),b=q)}function Se(q){q!==lg?(xe(t.CULL_FACE),q!==N&&(q===pd?t.cullFace(t.BACK):q===cg?t.cullFace(t.FRONT):t.cullFace(t.FRONT_AND_BACK))):F(t.CULL_FACE),N=q}function Ie(q){q!==X&&(V&&t.lineWidth(q),X=q)}function Fe(q,Pe,pe){q?(xe(t.POLYGON_OFFSET_FILL),(J!==Pe||ie!==pe)&&(t.polygonOffset(Pe,pe),J=Pe,ie=pe)):F(t.POLYGON_OFFSET_FILL)}function ze(q){q?xe(t.SCISSOR_TEST):F(t.SCISSOR_TEST)}function O(q){q===void 0&&(q=t.TEXTURE0+ae-1),we!==q&&(t.activeTexture(q),we=q)}function T(q,Pe,pe){pe===void 0&&(we===null?pe=t.TEXTURE0+ae-1:pe=we);let be=E[pe];be===void 0&&(be={type:void 0,texture:void 0},E[pe]=be),(be.type!==q||be.texture!==Pe)&&(we!==pe&&(t.activeTexture(pe),we=pe),t.bindTexture(q,Pe||de[q]),be.type=q,be.texture=Pe)}function ue(){let q=E[we];q!==void 0&&q.type!==void 0&&(t.bindTexture(q.type,null),q.type=void 0,q.texture=void 0)}function fe(){try{t.compressedTexImage2D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function Ce(){try{t.compressedTexImage3D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function Ee(){try{t.texSubImage2D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function Xe(){try{t.texSubImage3D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function v(){try{t.compressedTexSubImage2D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function w(){try{t.compressedTexSubImage3D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function D(){try{t.texStorage2D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function P(){try{t.texStorage3D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function z(){try{t.texImage2D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function se(){try{t.texImage3D.apply(t,arguments)}catch(q){console.error("THREE.WebGLState:",q)}}function j(q){te.equals(q)===!1&&(t.scissor(q.x,q.y,q.z,q.w),te.copy(q))}function ce(q){W.equals(q)===!1&&(t.viewport(q.x,q.y,q.z,q.w),W.copy(q))}function _e(q,Pe){let pe=c.get(Pe);pe===void 0&&(pe=new WeakMap,c.set(Pe,pe));let be=pe.get(q);be===void 0&&(be=t.getUniformBlockIndex(Pe,q.name),pe.set(q,be))}function ke(q,Pe){let be=c.get(Pe).get(q);l.get(Pe)!==be&&(t.uniformBlockBinding(Pe,be,q.__bindingPointIndex),l.set(Pe,be))}function Ue(){t.disable(t.BLEND),t.disable(t.CULL_FACE),t.disable(t.DEPTH_TEST),t.disable(t.POLYGON_OFFSET_FILL),t.disable(t.SCISSOR_TEST),t.disable(t.STENCIL_TEST),t.disable(t.SAMPLE_ALPHA_TO_COVERAGE),t.blendEquation(t.FUNC_ADD),t.blendFunc(t.ONE,t.ZERO),t.blendFuncSeparate(t.ONE,t.ZERO,t.ONE,t.ZERO),t.blendColor(0,0,0,0),t.colorMask(!0,!0,!0,!0),t.clearColor(0,0,0,0),t.depthMask(!0),t.depthFunc(t.LESS),o.setReversed(!1),t.clearDepth(1),t.stencilMask(4294967295),t.stencilFunc(t.ALWAYS,0,4294967295),t.stencilOp(t.KEEP,t.KEEP,t.KEEP),t.clearStencil(0),t.cullFace(t.BACK),t.frontFace(t.CCW),t.polygonOffset(0,0),t.activeTexture(t.TEXTURE0),t.bindFramebuffer(t.FRAMEBUFFER,null),t.bindFramebuffer(t.DRAW_FRAMEBUFFER,null),t.bindFramebuffer(t.READ_FRAMEBUFFER,null),t.useProgram(null),t.lineWidth(1),t.scissor(0,0,t.canvas.width,t.canvas.height),t.viewport(0,0,t.canvas.width,t.canvas.height),h={},we=null,E={},f={},u=new WeakMap,m=[],x=null,_=!1,g=null,p=null,S=null,A=null,y=null,k=null,R=null,I=new We(0,0,0),M=0,d=!1,b=null,N=null,X=null,J=null,ie=null,te.set(0,0,t.canvas.width,t.canvas.height),W.set(0,0,t.canvas.width,t.canvas.height),r.reset(),o.reset(),a.reset()}return{buffers:{color:r,depth:o,stencil:a},enable:xe,disable:F,bindFramebuffer:Y,drawBuffers:K,useProgram:Z,setBlending:U,setMaterial:me,setFlipSided:ee,setCullFace:Se,setLineWidth:Ie,setPolygonOffset:Fe,setScissorTest:ze,activeTexture:O,bindTexture:T,unbindTexture:ue,compressedTexImage2D:fe,compressedTexImage3D:Ce,texImage2D:z,texImage3D:se,updateUBOMapping:_e,uniformBlockBinding:ke,texStorage2D:D,texStorage3D:P,texSubImage2D:Ee,texSubImage3D:Xe,compressedTexSubImage2D:v,compressedTexSubImage3D:w,scissor:j,viewport:ce,reset:Ue}}function u0(t,e,n,i){let s=N_(i);switch(n){case E0:return t*e;case R0:return t*e;case C0:return t*e*2;case Xf:return t*e/s.components*s.byteLength;case Yf:return t*e/s.components*s.byteLength;case k0:return t*e*2/s.components*s.byteLength;case $f:return t*e*2/s.components*s.byteLength;case A0:return t*e*3/s.components*s.byteLength;case Pi:return t*e*4/s.components*s.byteLength;case Zf:return t*e*4/s.components*s.byteLength;case dl:case pl:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*8;case ml:case gl:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*16;case Uh:case Fh:return Math.max(t,16)*Math.max(e,8)/4;case Dh:case Nh:return Math.max(t,8)*Math.max(e,8)/2;case Oh:case Bh:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*8;case zh:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*16;case Hh:return Math.floor((t+3)/4)*Math.floor((e+3)/4)*16;case Vh:return Math.floor((t+4)/5)*Math.floor((e+3)/4)*16;case Wh:return Math.floor((t+4)/5)*Math.floor((e+4)/5)*16;case Gh:return Math.floor((t+5)/6)*Math.floor((e+4)/5)*16;case qh:return Math.floor((t+5)/6)*Math.floor((e+5)/6)*16;case Xh:return Math.floor((t+7)/8)*Math.floor((e+4)/5)*16;case Yh:return Math.floor((t+7)/8)*Math.floor((e+5)/6)*16;case $h:return Math.floor((t+7)/8)*Math.floor((e+7)/8)*16;case Zh:return Math.floor((t+9)/10)*Math.floor((e+4)/5)*16;case Kh:return Math.floor((t+9)/10)*Math.floor((e+5)/6)*16;case Jh:return Math.floor((t+9)/10)*Math.floor((e+7)/8)*16;case jh:return Math.floor((t+9)/10)*Math.floor((e+9)/10)*16;case Qh:return Math.floor((t+11)/12)*Math.floor((e+9)/10)*16;case ef:return Math.floor((t+11)/12)*Math.floor((e+11)/12)*16;case xl:case tf:case nf:return Math.ceil(t/4)*Math.ceil(e/4)*16;case I0:case sf:return Math.ceil(t/4)*Math.ceil(e/4)*8;case rf:case of:return Math.ceil(t/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${n} format.`)}function N_(t){switch(t){case ys:case w0:return{byteLength:1,components:1};case ra:case S0:case oi:return{byteLength:2,components:1};case Gf:case qf:return{byteLength:2,components:4};case vr:case Wf:case Zi:return{byteLength:4,components:1};case T0:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${t}.`)}function F_(t,e,n,i,s,r,o){let a=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new tt,h=new WeakMap,f,u=new WeakMap,m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function x(O,T){return m?new OffscreenCanvas(O,T):_l("canvas")}function _(O,T,ue){let fe=1,Ce=ze(O);if((Ce.width>ue||Ce.height>ue)&&(fe=ue/Math.max(Ce.width,Ce.height)),fe<1)if(typeof HTMLImageElement<"u"&&O instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&O instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&O instanceof ImageBitmap||typeof VideoFrame<"u"&&O instanceof VideoFrame){let Ee=Math.floor(fe*Ce.width),Xe=Math.floor(fe*Ce.height);f===void 0&&(f=x(Ee,Xe));let v=T?x(Ee,Xe):f;return v.width=Ee,v.height=Xe,v.getContext("2d").drawImage(O,0,0,Ee,Xe),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+Ce.width+"x"+Ce.height+") to ("+Ee+"x"+Xe+")."),v}else return"data"in O&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+Ce.width+"x"+Ce.height+")."),O;return O}function g(O){return O.generateMipmaps}function p(O){t.generateMipmap(O)}function S(O){return O.isWebGLCubeRenderTarget?t.TEXTURE_CUBE_MAP:O.isWebGL3DRenderTarget?t.TEXTURE_3D:O.isWebGLArrayRenderTarget||O.isCompressedArrayTexture?t.TEXTURE_2D_ARRAY:t.TEXTURE_2D}function A(O,T,ue,fe,Ce=!1){if(O!==null){if(t[O]!==void 0)return t[O];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+O+"'")}let Ee=T;if(T===t.RED&&(ue===t.FLOAT&&(Ee=t.R32F),ue===t.HALF_FLOAT&&(Ee=t.R16F),ue===t.UNSIGNED_BYTE&&(Ee=t.R8)),T===t.RED_INTEGER&&(ue===t.UNSIGNED_BYTE&&(Ee=t.R8UI),ue===t.UNSIGNED_SHORT&&(Ee=t.R16UI),ue===t.UNSIGNED_INT&&(Ee=t.R32UI),ue===t.BYTE&&(Ee=t.R8I),ue===t.SHORT&&(Ee=t.R16I),ue===t.INT&&(Ee=t.R32I)),T===t.RG&&(ue===t.FLOAT&&(Ee=t.RG32F),ue===t.HALF_FLOAT&&(Ee=t.RG16F),ue===t.UNSIGNED_BYTE&&(Ee=t.RG8)),T===t.RG_INTEGER&&(ue===t.UNSIGNED_BYTE&&(Ee=t.RG8UI),ue===t.UNSIGNED_SHORT&&(Ee=t.RG16UI),ue===t.UNSIGNED_INT&&(Ee=t.RG32UI),ue===t.BYTE&&(Ee=t.RG8I),ue===t.SHORT&&(Ee=t.RG16I),ue===t.INT&&(Ee=t.RG32I)),T===t.RGB_INTEGER&&(ue===t.UNSIGNED_BYTE&&(Ee=t.RGB8UI),ue===t.UNSIGNED_SHORT&&(Ee=t.RGB16UI),ue===t.UNSIGNED_INT&&(Ee=t.RGB32UI),ue===t.BYTE&&(Ee=t.RGB8I),ue===t.SHORT&&(Ee=t.RGB16I),ue===t.INT&&(Ee=t.RGB32I)),T===t.RGBA_INTEGER&&(ue===t.UNSIGNED_BYTE&&(Ee=t.RGBA8UI),ue===t.UNSIGNED_SHORT&&(Ee=t.RGBA16UI),ue===t.UNSIGNED_INT&&(Ee=t.RGBA32UI),ue===t.BYTE&&(Ee=t.RGBA8I),ue===t.SHORT&&(Ee=t.RGBA16I),ue===t.INT&&(Ee=t.RGBA32I)),T===t.RGB&&ue===t.UNSIGNED_INT_5_9_9_9_REV&&(Ee=t.RGB9_E5),T===t.RGBA){let Xe=Ce?ql:St.getTransfer(fe);ue===t.FLOAT&&(Ee=t.RGBA32F),ue===t.HALF_FLOAT&&(Ee=t.RGBA16F),ue===t.UNSIGNED_BYTE&&(Ee=Xe===Nt?t.SRGB8_ALPHA8:t.RGBA8),ue===t.UNSIGNED_SHORT_4_4_4_4&&(Ee=t.RGBA4),ue===t.UNSIGNED_SHORT_5_5_5_1&&(Ee=t.RGB5_A1)}return(Ee===t.R16F||Ee===t.R32F||Ee===t.RG16F||Ee===t.RG32F||Ee===t.RGBA16F||Ee===t.RGBA32F)&&e.get("EXT_color_buffer_float"),Ee}function y(O,T){let ue;return O?T===null||T===vr||T===lo?ue=t.DEPTH24_STENCIL8:T===Zi?ue=t.DEPTH32F_STENCIL8:T===ra&&(ue=t.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):T===null||T===vr||T===lo?ue=t.DEPTH_COMPONENT24:T===Zi?ue=t.DEPTH_COMPONENT32F:T===ra&&(ue=t.DEPTH_COMPONENT16),ue}function k(O,T){return g(O)===!0||O.isFramebufferTexture&&O.minFilter!==ri&&O.minFilter!==$i?Math.log2(Math.max(T.width,T.height))+1:O.mipmaps!==void 0&&O.mipmaps.length>0?O.mipmaps.length:O.isCompressedTexture&&Array.isArray(O.image)?T.mipmaps.length:1}function R(O){let T=O.target;T.removeEventListener("dispose",R),M(T),T.isVideoTexture&&h.delete(T)}function I(O){let T=O.target;T.removeEventListener("dispose",I),b(T)}function M(O){let T=i.get(O);if(T.__webglInit===void 0)return;let ue=O.source,fe=u.get(ue);if(fe){let Ce=fe[T.__cacheKey];Ce.usedTimes--,Ce.usedTimes===0&&d(O),Object.keys(fe).length===0&&u.delete(ue)}i.remove(O)}function d(O){let T=i.get(O);t.deleteTexture(T.__webglTexture);let ue=O.source,fe=u.get(ue);delete fe[T.__cacheKey],o.memory.textures--}function b(O){let T=i.get(O);if(O.depthTexture&&(O.depthTexture.dispose(),i.remove(O.depthTexture)),O.isWebGLCubeRenderTarget)for(let fe=0;fe<6;fe++){if(Array.isArray(T.__webglFramebuffer[fe]))for(let Ce=0;Ce<T.__webglFramebuffer[fe].length;Ce++)t.deleteFramebuffer(T.__webglFramebuffer[fe][Ce]);else t.deleteFramebuffer(T.__webglFramebuffer[fe]);T.__webglDepthbuffer&&t.deleteRenderbuffer(T.__webglDepthbuffer[fe])}else{if(Array.isArray(T.__webglFramebuffer))for(let fe=0;fe<T.__webglFramebuffer.length;fe++)t.deleteFramebuffer(T.__webglFramebuffer[fe]);else t.deleteFramebuffer(T.__webglFramebuffer);if(T.__webglDepthbuffer&&t.deleteRenderbuffer(T.__webglDepthbuffer),T.__webglMultisampledFramebuffer&&t.deleteFramebuffer(T.__webglMultisampledFramebuffer),T.__webglColorRenderbuffer)for(let fe=0;fe<T.__webglColorRenderbuffer.length;fe++)T.__webglColorRenderbuffer[fe]&&t.deleteRenderbuffer(T.__webglColorRenderbuffer[fe]);T.__webglDepthRenderbuffer&&t.deleteRenderbuffer(T.__webglDepthRenderbuffer)}let ue=O.textures;for(let fe=0,Ce=ue.length;fe<Ce;fe++){let Ee=i.get(ue[fe]);Ee.__webglTexture&&(t.deleteTexture(Ee.__webglTexture),o.memory.textures--),i.remove(ue[fe])}i.remove(O)}let N=0;function X(){N=0}function J(){let O=N;return O>=s.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+O+" texture units while this GPU supports only "+s.maxTextures),N+=1,O}function ie(O){let T=[];return T.push(O.wrapS),T.push(O.wrapT),T.push(O.wrapR||0),T.push(O.magFilter),T.push(O.minFilter),T.push(O.anisotropy),T.push(O.internalFormat),T.push(O.format),T.push(O.type),T.push(O.generateMipmaps),T.push(O.premultiplyAlpha),T.push(O.flipY),T.push(O.unpackAlignment),T.push(O.colorSpace),T.join()}function ae(O,T){let ue=i.get(O);if(O.isVideoTexture&&Ie(O),O.isRenderTargetTexture===!1&&O.version>0&&ue.__version!==O.version){let fe=O.image;if(fe===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(fe.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{W(ue,O,T);return}}n.bindTexture(t.TEXTURE_2D,ue.__webglTexture,t.TEXTURE0+T)}function V(O,T){let ue=i.get(O);if(O.version>0&&ue.__version!==O.version){W(ue,O,T);return}n.bindTexture(t.TEXTURE_2D_ARRAY,ue.__webglTexture,t.TEXTURE0+T)}function he(O,T){let ue=i.get(O);if(O.version>0&&ue.__version!==O.version){W(ue,O,T);return}n.bindTexture(t.TEXTURE_3D,ue.__webglTexture,t.TEXTURE0+T)}function ne(O,T){let ue=i.get(O);if(O.version>0&&ue.__version!==O.version){B(ue,O,T);return}n.bindTexture(t.TEXTURE_CUBE_MAP,ue.__webglTexture,t.TEXTURE0+T)}let we={[yr]:t.REPEAT,[gr]:t.CLAMP_TO_EDGE,[Lh]:t.MIRRORED_REPEAT},E={[ri]:t.NEAREST,[Fg]:t.NEAREST_MIPMAP_NEAREST,[Va]:t.NEAREST_MIPMAP_LINEAR,[$i]:t.LINEAR,[Gc]:t.LINEAR_MIPMAP_NEAREST,[xr]:t.LINEAR_MIPMAP_LINEAR},C={[Hg]:t.NEVER,[Yg]:t.ALWAYS,[Vg]:t.LESS,[P0]:t.LEQUAL,[Wg]:t.EQUAL,[Xg]:t.GEQUAL,[Gg]:t.GREATER,[qg]:t.NOTEQUAL};function $(O,T){if(T.type===Zi&&e.has("OES_texture_float_linear")===!1&&(T.magFilter===$i||T.magFilter===Gc||T.magFilter===Va||T.magFilter===xr||T.minFilter===$i||T.minFilter===Gc||T.minFilter===Va||T.minFilter===xr)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),t.texParameteri(O,t.TEXTURE_WRAP_S,we[T.wrapS]),t.texParameteri(O,t.TEXTURE_WRAP_T,we[T.wrapT]),(O===t.TEXTURE_3D||O===t.TEXTURE_2D_ARRAY)&&t.texParameteri(O,t.TEXTURE_WRAP_R,we[T.wrapR]),t.texParameteri(O,t.TEXTURE_MAG_FILTER,E[T.magFilter]),t.texParameteri(O,t.TEXTURE_MIN_FILTER,E[T.minFilter]),T.compareFunction&&(t.texParameteri(O,t.TEXTURE_COMPARE_MODE,t.COMPARE_REF_TO_TEXTURE),t.texParameteri(O,t.TEXTURE_COMPARE_FUNC,C[T.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(T.magFilter===ri||T.minFilter!==Va&&T.minFilter!==xr||T.type===Zi&&e.has("OES_texture_float_linear")===!1)return;if(T.anisotropy>1||i.get(T).__currentAnisotropy){let ue=e.get("EXT_texture_filter_anisotropic");t.texParameterf(O,ue.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(T.anisotropy,s.getMaxAnisotropy())),i.get(T).__currentAnisotropy=T.anisotropy}}}function te(O,T){let ue=!1;O.__webglInit===void 0&&(O.__webglInit=!0,T.addEventListener("dispose",R));let fe=T.source,Ce=u.get(fe);Ce===void 0&&(Ce={},u.set(fe,Ce));let Ee=ie(T);if(Ee!==O.__cacheKey){Ce[Ee]===void 0&&(Ce[Ee]={texture:t.createTexture(),usedTimes:0},o.memory.textures++,ue=!0),Ce[Ee].usedTimes++;let Xe=Ce[O.__cacheKey];Xe!==void 0&&(Ce[O.__cacheKey].usedTimes--,Xe.usedTimes===0&&d(T)),O.__cacheKey=Ee,O.__webglTexture=Ce[Ee].texture}return ue}function W(O,T,ue){let fe=t.TEXTURE_2D;(T.isDataArrayTexture||T.isCompressedArrayTexture)&&(fe=t.TEXTURE_2D_ARRAY),T.isData3DTexture&&(fe=t.TEXTURE_3D);let Ce=te(O,T),Ee=T.source;n.bindTexture(fe,O.__webglTexture,t.TEXTURE0+ue);let Xe=i.get(Ee);if(Ee.version!==Xe.__version||Ce===!0){n.activeTexture(t.TEXTURE0+ue);let v=St.getPrimaries(St.workingColorSpace),w=T.colorSpace===ii?null:St.getPrimaries(T.colorSpace),D=T.colorSpace===ii||v===w?t.NONE:t.BROWSER_DEFAULT_WEBGL;t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,T.flipY),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,T.premultiplyAlpha),t.pixelStorei(t.UNPACK_ALIGNMENT,T.unpackAlignment),t.pixelStorei(t.UNPACK_COLORSPACE_CONVERSION_WEBGL,D);let P=_(T.image,!1,s.maxTextureSize);P=Fe(T,P);let z=r.convert(T.format,T.colorSpace),se=r.convert(T.type),j=A(T.internalFormat,z,se,T.colorSpace,T.isVideoTexture);$(fe,T);let ce,_e=T.mipmaps,ke=T.isVideoTexture!==!0,Ue=Xe.__version===void 0||Ce===!0,q=Ee.dataReady,Pe=k(T,P);if(T.isDepthTexture)j=y(T.format===co,T.type),Ue&&(ke?n.texStorage2D(t.TEXTURE_2D,1,j,P.width,P.height):n.texImage2D(t.TEXTURE_2D,0,j,P.width,P.height,0,z,se,null));else if(T.isDataTexture)if(_e.length>0){ke&&Ue&&n.texStorage2D(t.TEXTURE_2D,Pe,j,_e[0].width,_e[0].height);for(let pe=0,be=_e.length;pe<be;pe++)ce=_e[pe],ke?q&&n.texSubImage2D(t.TEXTURE_2D,pe,0,0,ce.width,ce.height,z,se,ce.data):n.texImage2D(t.TEXTURE_2D,pe,j,ce.width,ce.height,0,z,se,ce.data);T.generateMipmaps=!1}else ke?(Ue&&n.texStorage2D(t.TEXTURE_2D,Pe,j,P.width,P.height),q&&n.texSubImage2D(t.TEXTURE_2D,0,0,0,P.width,P.height,z,se,P.data)):n.texImage2D(t.TEXTURE_2D,0,j,P.width,P.height,0,z,se,P.data);else if(T.isCompressedTexture)if(T.isCompressedArrayTexture){ke&&Ue&&n.texStorage3D(t.TEXTURE_2D_ARRAY,Pe,j,_e[0].width,_e[0].height,P.depth);for(let pe=0,be=_e.length;pe<be;pe++)if(ce=_e[pe],T.format!==Pi)if(z!==null)if(ke){if(q)if(T.layerUpdates.size>0){let He=u0(ce.width,ce.height,T.format,T.type);for(let Be of T.layerUpdates){let st=ce.data.subarray(Be*He/ce.data.BYTES_PER_ELEMENT,(Be+1)*He/ce.data.BYTES_PER_ELEMENT);n.compressedTexSubImage3D(t.TEXTURE_2D_ARRAY,pe,0,0,Be,ce.width,ce.height,1,z,st)}T.clearLayerUpdates()}else n.compressedTexSubImage3D(t.TEXTURE_2D_ARRAY,pe,0,0,0,ce.width,ce.height,P.depth,z,ce.data)}else n.compressedTexImage3D(t.TEXTURE_2D_ARRAY,pe,j,ce.width,ce.height,P.depth,0,ce.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else ke?q&&n.texSubImage3D(t.TEXTURE_2D_ARRAY,pe,0,0,0,ce.width,ce.height,P.depth,z,se,ce.data):n.texImage3D(t.TEXTURE_2D_ARRAY,pe,j,ce.width,ce.height,P.depth,0,z,se,ce.data)}else{ke&&Ue&&n.texStorage2D(t.TEXTURE_2D,Pe,j,_e[0].width,_e[0].height);for(let pe=0,be=_e.length;pe<be;pe++)ce=_e[pe],T.format!==Pi?z!==null?ke?q&&n.compressedTexSubImage2D(t.TEXTURE_2D,pe,0,0,ce.width,ce.height,z,ce.data):n.compressedTexImage2D(t.TEXTURE_2D,pe,j,ce.width,ce.height,0,ce.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):ke?q&&n.texSubImage2D(t.TEXTURE_2D,pe,0,0,ce.width,ce.height,z,se,ce.data):n.texImage2D(t.TEXTURE_2D,pe,j,ce.width,ce.height,0,z,se,ce.data)}else if(T.isDataArrayTexture)if(ke){if(Ue&&n.texStorage3D(t.TEXTURE_2D_ARRAY,Pe,j,P.width,P.height,P.depth),q)if(T.layerUpdates.size>0){let pe=u0(P.width,P.height,T.format,T.type);for(let be of T.layerUpdates){let He=P.data.subarray(be*pe/P.data.BYTES_PER_ELEMENT,(be+1)*pe/P.data.BYTES_PER_ELEMENT);n.texSubImage3D(t.TEXTURE_2D_ARRAY,0,0,0,be,P.width,P.height,1,z,se,He)}T.clearLayerUpdates()}else n.texSubImage3D(t.TEXTURE_2D_ARRAY,0,0,0,0,P.width,P.height,P.depth,z,se,P.data)}else n.texImage3D(t.TEXTURE_2D_ARRAY,0,j,P.width,P.height,P.depth,0,z,se,P.data);else if(T.isData3DTexture)ke?(Ue&&n.texStorage3D(t.TEXTURE_3D,Pe,j,P.width,P.height,P.depth),q&&n.texSubImage3D(t.TEXTURE_3D,0,0,0,0,P.width,P.height,P.depth,z,se,P.data)):n.texImage3D(t.TEXTURE_3D,0,j,P.width,P.height,P.depth,0,z,se,P.data);else if(T.isFramebufferTexture){if(Ue)if(ke)n.texStorage2D(t.TEXTURE_2D,Pe,j,P.width,P.height);else{let pe=P.width,be=P.height;for(let He=0;He<Pe;He++)n.texImage2D(t.TEXTURE_2D,He,j,pe,be,0,z,se,null),pe>>=1,be>>=1}}else if(_e.length>0){if(ke&&Ue){let pe=ze(_e[0]);n.texStorage2D(t.TEXTURE_2D,Pe,j,pe.width,pe.height)}for(let pe=0,be=_e.length;pe<be;pe++)ce=_e[pe],ke?q&&n.texSubImage2D(t.TEXTURE_2D,pe,0,0,z,se,ce):n.texImage2D(t.TEXTURE_2D,pe,j,z,se,ce);T.generateMipmaps=!1}else if(ke){if(Ue){let pe=ze(P);n.texStorage2D(t.TEXTURE_2D,Pe,j,pe.width,pe.height)}q&&n.texSubImage2D(t.TEXTURE_2D,0,0,0,z,se,P)}else n.texImage2D(t.TEXTURE_2D,0,j,z,se,P);g(T)&&p(fe),Xe.__version=Ee.version,T.onUpdate&&T.onUpdate(T)}O.__version=T.version}function B(O,T,ue){if(T.image.length!==6)return;let fe=te(O,T),Ce=T.source;n.bindTexture(t.TEXTURE_CUBE_MAP,O.__webglTexture,t.TEXTURE0+ue);let Ee=i.get(Ce);if(Ce.version!==Ee.__version||fe===!0){n.activeTexture(t.TEXTURE0+ue);let Xe=St.getPrimaries(St.workingColorSpace),v=T.colorSpace===ii?null:St.getPrimaries(T.colorSpace),w=T.colorSpace===ii||Xe===v?t.NONE:t.BROWSER_DEFAULT_WEBGL;t.pixelStorei(t.UNPACK_FLIP_Y_WEBGL,T.flipY),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,T.premultiplyAlpha),t.pixelStorei(t.UNPACK_ALIGNMENT,T.unpackAlignment),t.pixelStorei(t.UNPACK_COLORSPACE_CONVERSION_WEBGL,w);let D=T.isCompressedTexture||T.image[0].isCompressedTexture,P=T.image[0]&&T.image[0].isDataTexture,z=[];for(let be=0;be<6;be++)!D&&!P?z[be]=_(T.image[be],!0,s.maxCubemapSize):z[be]=P?T.image[be].image:T.image[be],z[be]=Fe(T,z[be]);let se=z[0],j=r.convert(T.format,T.colorSpace),ce=r.convert(T.type),_e=A(T.internalFormat,j,ce,T.colorSpace),ke=T.isVideoTexture!==!0,Ue=Ee.__version===void 0||fe===!0,q=Ce.dataReady,Pe=k(T,se);$(t.TEXTURE_CUBE_MAP,T);let pe;if(D){ke&&Ue&&n.texStorage2D(t.TEXTURE_CUBE_MAP,Pe,_e,se.width,se.height);for(let be=0;be<6;be++){pe=z[be].mipmaps;for(let He=0;He<pe.length;He++){let Be=pe[He];T.format!==Pi?j!==null?ke?q&&n.compressedTexSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,He,0,0,Be.width,Be.height,j,Be.data):n.compressedTexImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,He,_e,Be.width,Be.height,0,Be.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):ke?q&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,He,0,0,Be.width,Be.height,j,ce,Be.data):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,He,_e,Be.width,Be.height,0,j,ce,Be.data)}}}else{if(pe=T.mipmaps,ke&&Ue){pe.length>0&&Pe++;let be=ze(z[0]);n.texStorage2D(t.TEXTURE_CUBE_MAP,Pe,_e,be.width,be.height)}for(let be=0;be<6;be++)if(P){ke?q&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,0,0,0,z[be].width,z[be].height,j,ce,z[be].data):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,0,_e,z[be].width,z[be].height,0,j,ce,z[be].data);for(let He=0;He<pe.length;He++){let st=pe[He].image[be].image;ke?q&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,He+1,0,0,st.width,st.height,j,ce,st.data):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,He+1,_e,st.width,st.height,0,j,ce,st.data)}}else{ke?q&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,0,0,0,j,ce,z[be]):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,0,_e,j,ce,z[be]);for(let He=0;He<pe.length;He++){let Be=pe[He];ke?q&&n.texSubImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,He+1,0,0,j,ce,Be.image[be]):n.texImage2D(t.TEXTURE_CUBE_MAP_POSITIVE_X+be,He+1,_e,j,ce,Be.image[be])}}}g(T)&&p(t.TEXTURE_CUBE_MAP),Ee.__version=Ce.version,T.onUpdate&&T.onUpdate(T)}O.__version=T.version}function de(O,T,ue,fe,Ce,Ee){let Xe=r.convert(ue.format,ue.colorSpace),v=r.convert(ue.type),w=A(ue.internalFormat,Xe,v,ue.colorSpace),D=i.get(T),P=i.get(ue);if(P.__renderTarget=T,!D.__hasExternalTextures){let z=Math.max(1,T.width>>Ee),se=Math.max(1,T.height>>Ee);Ce===t.TEXTURE_3D||Ce===t.TEXTURE_2D_ARRAY?n.texImage3D(Ce,Ee,w,z,se,T.depth,0,Xe,v,null):n.texImage2D(Ce,Ee,w,z,se,0,Xe,v,null)}n.bindFramebuffer(t.FRAMEBUFFER,O),Se(T)?a.framebufferTexture2DMultisampleEXT(t.FRAMEBUFFER,fe,Ce,P.__webglTexture,0,ee(T)):(Ce===t.TEXTURE_2D||Ce>=t.TEXTURE_CUBE_MAP_POSITIVE_X&&Ce<=t.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&t.framebufferTexture2D(t.FRAMEBUFFER,fe,Ce,P.__webglTexture,Ee),n.bindFramebuffer(t.FRAMEBUFFER,null)}function xe(O,T,ue){if(t.bindRenderbuffer(t.RENDERBUFFER,O),T.depthBuffer){let fe=T.depthTexture,Ce=fe&&fe.isDepthTexture?fe.type:null,Ee=y(T.stencilBuffer,Ce),Xe=T.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,v=ee(T);Se(T)?a.renderbufferStorageMultisampleEXT(t.RENDERBUFFER,v,Ee,T.width,T.height):ue?t.renderbufferStorageMultisample(t.RENDERBUFFER,v,Ee,T.width,T.height):t.renderbufferStorage(t.RENDERBUFFER,Ee,T.width,T.height),t.framebufferRenderbuffer(t.FRAMEBUFFER,Xe,t.RENDERBUFFER,O)}else{let fe=T.textures;for(let Ce=0;Ce<fe.length;Ce++){let Ee=fe[Ce],Xe=r.convert(Ee.format,Ee.colorSpace),v=r.convert(Ee.type),w=A(Ee.internalFormat,Xe,v,Ee.colorSpace),D=ee(T);ue&&Se(T)===!1?t.renderbufferStorageMultisample(t.RENDERBUFFER,D,w,T.width,T.height):Se(T)?a.renderbufferStorageMultisampleEXT(t.RENDERBUFFER,D,w,T.width,T.height):t.renderbufferStorage(t.RENDERBUFFER,w,T.width,T.height)}}t.bindRenderbuffer(t.RENDERBUFFER,null)}function F(O,T){if(T&&T.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(n.bindFramebuffer(t.FRAMEBUFFER,O),!(T.depthTexture&&T.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");let fe=i.get(T.depthTexture);fe.__renderTarget=T,(!fe.__webglTexture||T.depthTexture.image.width!==T.width||T.depthTexture.image.height!==T.height)&&(T.depthTexture.image.width=T.width,T.depthTexture.image.height=T.height,T.depthTexture.needsUpdate=!0),ae(T.depthTexture,0);let Ce=fe.__webglTexture,Ee=ee(T);if(T.depthTexture.format===no)Se(T)?a.framebufferTexture2DMultisampleEXT(t.FRAMEBUFFER,t.DEPTH_ATTACHMENT,t.TEXTURE_2D,Ce,0,Ee):t.framebufferTexture2D(t.FRAMEBUFFER,t.DEPTH_ATTACHMENT,t.TEXTURE_2D,Ce,0);else if(T.depthTexture.format===co)Se(T)?a.framebufferTexture2DMultisampleEXT(t.FRAMEBUFFER,t.DEPTH_STENCIL_ATTACHMENT,t.TEXTURE_2D,Ce,0,Ee):t.framebufferTexture2D(t.FRAMEBUFFER,t.DEPTH_STENCIL_ATTACHMENT,t.TEXTURE_2D,Ce,0);else throw new Error("Unknown depthTexture format")}function Y(O){let T=i.get(O),ue=O.isWebGLCubeRenderTarget===!0;if(T.__boundDepthTexture!==O.depthTexture){let fe=O.depthTexture;if(T.__depthDisposeCallback&&T.__depthDisposeCallback(),fe){let Ce=()=>{delete T.__boundDepthTexture,delete T.__depthDisposeCallback,fe.removeEventListener("dispose",Ce)};fe.addEventListener("dispose",Ce),T.__depthDisposeCallback=Ce}T.__boundDepthTexture=fe}if(O.depthTexture&&!T.__autoAllocateDepthBuffer){if(ue)throw new Error("target.depthTexture not supported in Cube render targets");F(T.__webglFramebuffer,O)}else if(ue){T.__webglDepthbuffer=[];for(let fe=0;fe<6;fe++)if(n.bindFramebuffer(t.FRAMEBUFFER,T.__webglFramebuffer[fe]),T.__webglDepthbuffer[fe]===void 0)T.__webglDepthbuffer[fe]=t.createRenderbuffer(),xe(T.__webglDepthbuffer[fe],O,!1);else{let Ce=O.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,Ee=T.__webglDepthbuffer[fe];t.bindRenderbuffer(t.RENDERBUFFER,Ee),t.framebufferRenderbuffer(t.FRAMEBUFFER,Ce,t.RENDERBUFFER,Ee)}}else if(n.bindFramebuffer(t.FRAMEBUFFER,T.__webglFramebuffer),T.__webglDepthbuffer===void 0)T.__webglDepthbuffer=t.createRenderbuffer(),xe(T.__webglDepthbuffer,O,!1);else{let fe=O.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,Ce=T.__webglDepthbuffer;t.bindRenderbuffer(t.RENDERBUFFER,Ce),t.framebufferRenderbuffer(t.FRAMEBUFFER,fe,t.RENDERBUFFER,Ce)}n.bindFramebuffer(t.FRAMEBUFFER,null)}function K(O,T,ue){let fe=i.get(O);T!==void 0&&de(fe.__webglFramebuffer,O,O.texture,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,0),ue!==void 0&&Y(O)}function Z(O){let T=O.texture,ue=i.get(O),fe=i.get(T);O.addEventListener("dispose",I);let Ce=O.textures,Ee=O.isWebGLCubeRenderTarget===!0,Xe=Ce.length>1;if(Xe||(fe.__webglTexture===void 0&&(fe.__webglTexture=t.createTexture()),fe.__version=T.version,o.memory.textures++),Ee){ue.__webglFramebuffer=[];for(let v=0;v<6;v++)if(T.mipmaps&&T.mipmaps.length>0){ue.__webglFramebuffer[v]=[];for(let w=0;w<T.mipmaps.length;w++)ue.__webglFramebuffer[v][w]=t.createFramebuffer()}else ue.__webglFramebuffer[v]=t.createFramebuffer()}else{if(T.mipmaps&&T.mipmaps.length>0){ue.__webglFramebuffer=[];for(let v=0;v<T.mipmaps.length;v++)ue.__webglFramebuffer[v]=t.createFramebuffer()}else ue.__webglFramebuffer=t.createFramebuffer();if(Xe)for(let v=0,w=Ce.length;v<w;v++){let D=i.get(Ce[v]);D.__webglTexture===void 0&&(D.__webglTexture=t.createTexture(),o.memory.textures++)}if(O.samples>0&&Se(O)===!1){ue.__webglMultisampledFramebuffer=t.createFramebuffer(),ue.__webglColorRenderbuffer=[],n.bindFramebuffer(t.FRAMEBUFFER,ue.__webglMultisampledFramebuffer);for(let v=0;v<Ce.length;v++){let w=Ce[v];ue.__webglColorRenderbuffer[v]=t.createRenderbuffer(),t.bindRenderbuffer(t.RENDERBUFFER,ue.__webglColorRenderbuffer[v]);let D=r.convert(w.format,w.colorSpace),P=r.convert(w.type),z=A(w.internalFormat,D,P,w.colorSpace,O.isXRRenderTarget===!0),se=ee(O);t.renderbufferStorageMultisample(t.RENDERBUFFER,se,z,O.width,O.height),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+v,t.RENDERBUFFER,ue.__webglColorRenderbuffer[v])}t.bindRenderbuffer(t.RENDERBUFFER,null),O.depthBuffer&&(ue.__webglDepthRenderbuffer=t.createRenderbuffer(),xe(ue.__webglDepthRenderbuffer,O,!0)),n.bindFramebuffer(t.FRAMEBUFFER,null)}}if(Ee){n.bindTexture(t.TEXTURE_CUBE_MAP,fe.__webglTexture),$(t.TEXTURE_CUBE_MAP,T);for(let v=0;v<6;v++)if(T.mipmaps&&T.mipmaps.length>0)for(let w=0;w<T.mipmaps.length;w++)de(ue.__webglFramebuffer[v][w],O,T,t.COLOR_ATTACHMENT0,t.TEXTURE_CUBE_MAP_POSITIVE_X+v,w);else de(ue.__webglFramebuffer[v],O,T,t.COLOR_ATTACHMENT0,t.TEXTURE_CUBE_MAP_POSITIVE_X+v,0);g(T)&&p(t.TEXTURE_CUBE_MAP),n.unbindTexture()}else if(Xe){for(let v=0,w=Ce.length;v<w;v++){let D=Ce[v],P=i.get(D);n.bindTexture(t.TEXTURE_2D,P.__webglTexture),$(t.TEXTURE_2D,D),de(ue.__webglFramebuffer,O,D,t.COLOR_ATTACHMENT0+v,t.TEXTURE_2D,0),g(D)&&p(t.TEXTURE_2D)}n.unbindTexture()}else{let v=t.TEXTURE_2D;if((O.isWebGL3DRenderTarget||O.isWebGLArrayRenderTarget)&&(v=O.isWebGL3DRenderTarget?t.TEXTURE_3D:t.TEXTURE_2D_ARRAY),n.bindTexture(v,fe.__webglTexture),$(v,T),T.mipmaps&&T.mipmaps.length>0)for(let w=0;w<T.mipmaps.length;w++)de(ue.__webglFramebuffer[w],O,T,t.COLOR_ATTACHMENT0,v,w);else de(ue.__webglFramebuffer,O,T,t.COLOR_ATTACHMENT0,v,0);g(T)&&p(v),n.unbindTexture()}O.depthBuffer&&Y(O)}function G(O){let T=O.textures;for(let ue=0,fe=T.length;ue<fe;ue++){let Ce=T[ue];if(g(Ce)){let Ee=S(O),Xe=i.get(Ce).__webglTexture;n.bindTexture(Ee,Xe),p(Ee),n.unbindTexture()}}}let re=[],U=[];function me(O){if(O.samples>0){if(Se(O)===!1){let T=O.textures,ue=O.width,fe=O.height,Ce=t.COLOR_BUFFER_BIT,Ee=O.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT,Xe=i.get(O),v=T.length>1;if(v)for(let w=0;w<T.length;w++)n.bindFramebuffer(t.FRAMEBUFFER,Xe.__webglMultisampledFramebuffer),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+w,t.RENDERBUFFER,null),n.bindFramebuffer(t.FRAMEBUFFER,Xe.__webglFramebuffer),t.framebufferTexture2D(t.DRAW_FRAMEBUFFER,t.COLOR_ATTACHMENT0+w,t.TEXTURE_2D,null,0);n.bindFramebuffer(t.READ_FRAMEBUFFER,Xe.__webglMultisampledFramebuffer),n.bindFramebuffer(t.DRAW_FRAMEBUFFER,Xe.__webglFramebuffer);for(let w=0;w<T.length;w++){if(O.resolveDepthBuffer&&(O.depthBuffer&&(Ce|=t.DEPTH_BUFFER_BIT),O.stencilBuffer&&O.resolveStencilBuffer&&(Ce|=t.STENCIL_BUFFER_BIT)),v){t.framebufferRenderbuffer(t.READ_FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.RENDERBUFFER,Xe.__webglColorRenderbuffer[w]);let D=i.get(T[w]).__webglTexture;t.framebufferTexture2D(t.DRAW_FRAMEBUFFER,t.COLOR_ATTACHMENT0,t.TEXTURE_2D,D,0)}t.blitFramebuffer(0,0,ue,fe,0,0,ue,fe,Ce,t.NEAREST),l===!0&&(re.length=0,U.length=0,re.push(t.COLOR_ATTACHMENT0+w),O.depthBuffer&&O.resolveDepthBuffer===!1&&(re.push(Ee),U.push(Ee),t.invalidateFramebuffer(t.DRAW_FRAMEBUFFER,U)),t.invalidateFramebuffer(t.READ_FRAMEBUFFER,re))}if(n.bindFramebuffer(t.READ_FRAMEBUFFER,null),n.bindFramebuffer(t.DRAW_FRAMEBUFFER,null),v)for(let w=0;w<T.length;w++){n.bindFramebuffer(t.FRAMEBUFFER,Xe.__webglMultisampledFramebuffer),t.framebufferRenderbuffer(t.FRAMEBUFFER,t.COLOR_ATTACHMENT0+w,t.RENDERBUFFER,Xe.__webglColorRenderbuffer[w]);let D=i.get(T[w]).__webglTexture;n.bindFramebuffer(t.FRAMEBUFFER,Xe.__webglFramebuffer),t.framebufferTexture2D(t.DRAW_FRAMEBUFFER,t.COLOR_ATTACHMENT0+w,t.TEXTURE_2D,D,0)}n.bindFramebuffer(t.DRAW_FRAMEBUFFER,Xe.__webglMultisampledFramebuffer)}else if(O.depthBuffer&&O.resolveDepthBuffer===!1&&l){let T=O.stencilBuffer?t.DEPTH_STENCIL_ATTACHMENT:t.DEPTH_ATTACHMENT;t.invalidateFramebuffer(t.DRAW_FRAMEBUFFER,[T])}}}function ee(O){return Math.min(s.maxSamples,O.samples)}function Se(O){let T=i.get(O);return O.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&T.__useRenderToTexture!==!1}function Ie(O){let T=o.render.frame;h.get(O)!==T&&(h.set(O,T),O.update())}function Fe(O,T){let ue=O.colorSpace,fe=O.format,Ce=O.type;return O.isCompressedTexture===!0||O.isVideoTexture===!0||ue!==Ws&&ue!==ii&&(St.getTransfer(ue)===Nt?(fe!==Pi||Ce!==ys)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",ue)),T}function ze(O){return typeof HTMLImageElement<"u"&&O instanceof HTMLImageElement?(c.width=O.naturalWidth||O.width,c.height=O.naturalHeight||O.height):typeof VideoFrame<"u"&&O instanceof VideoFrame?(c.width=O.displayWidth,c.height=O.displayHeight):(c.width=O.width,c.height=O.height),c}this.allocateTextureUnit=J,this.resetTextureUnits=X,this.setTexture2D=ae,this.setTexture2DArray=V,this.setTexture3D=he,this.setTextureCube=ne,this.rebindTextures=K,this.setupRenderTarget=Z,this.updateRenderTargetMipmap=G,this.updateMultisampleRenderTarget=me,this.setupDepthRenderbuffer=Y,this.setupFrameBufferTexture=de,this.useMultisampledRTT=Se}function O_(t,e){function n(i,s=ii){let r,o=St.getTransfer(s);if(i===ys)return t.UNSIGNED_BYTE;if(i===Gf)return t.UNSIGNED_SHORT_4_4_4_4;if(i===qf)return t.UNSIGNED_SHORT_5_5_5_1;if(i===T0)return t.UNSIGNED_INT_5_9_9_9_REV;if(i===w0)return t.BYTE;if(i===S0)return t.SHORT;if(i===ra)return t.UNSIGNED_SHORT;if(i===Wf)return t.INT;if(i===vr)return t.UNSIGNED_INT;if(i===Zi)return t.FLOAT;if(i===oi)return t.HALF_FLOAT;if(i===E0)return t.ALPHA;if(i===A0)return t.RGB;if(i===Pi)return t.RGBA;if(i===R0)return t.LUMINANCE;if(i===C0)return t.LUMINANCE_ALPHA;if(i===no)return t.DEPTH_COMPONENT;if(i===co)return t.DEPTH_STENCIL;if(i===Xf)return t.RED;if(i===Yf)return t.RED_INTEGER;if(i===k0)return t.RG;if(i===$f)return t.RG_INTEGER;if(i===Zf)return t.RGBA_INTEGER;if(i===dl||i===pl||i===ml||i===gl)if(o===Nt)if(r=e.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===dl)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===pl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===ml)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===gl)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=e.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===dl)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===pl)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===ml)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===gl)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===Dh||i===Uh||i===Nh||i===Fh)if(r=e.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===Dh)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===Uh)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===Nh)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Fh)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===Oh||i===Bh||i===zh)if(r=e.get("WEBGL_compressed_texture_etc"),r!==null){if(i===Oh||i===Bh)return o===Nt?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===zh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(i===Hh||i===Vh||i===Wh||i===Gh||i===qh||i===Xh||i===Yh||i===$h||i===Zh||i===Kh||i===Jh||i===jh||i===Qh||i===ef)if(r=e.get("WEBGL_compressed_texture_astc"),r!==null){if(i===Hh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===Vh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===Wh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Gh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===qh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Xh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Yh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===$h)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Zh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===Kh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===Jh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===jh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Qh)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===ef)return o===Nt?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===xl||i===tf||i===nf)if(r=e.get("EXT_texture_compression_bptc"),r!==null){if(i===xl)return o===Nt?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===tf)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===nf)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===I0||i===sf||i===rf||i===of)if(r=e.get("EXT_texture_compression_rgtc"),r!==null){if(i===xl)return r.COMPRESSED_RED_RGTC1_EXT;if(i===sf)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===rf)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===of)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===lo?t.UNSIGNED_INT_24_8:t[i]!==void 0?t[i]:null}return{convert:n}}var Mf=class extends Rn{constructor(e=[]){super(),this.isArrayCamera=!0,this.cameras=e}},si=class extends Cn{constructor(){super(),this.isGroup=!0,this.type="Group"}},B_={type:"move"},sa=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new si,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new si,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new Q,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new Q),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new si,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new Q,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new Q),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let n=this._hand;if(n)for(let i of e.hand.values())this._getHandJoint(n,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,n,i){let s=null,r=null,o=null,a=this._targetRay,l=this._grip,c=this._hand;if(e&&n.session.visibilityState!=="visible-blurred"){if(c&&e.hand){o=!0;for(let _ of e.hand.values()){let g=n.getJointPose(_,i),p=this._getHandJoint(c,_);g!==null&&(p.matrix.fromArray(g.transform.matrix),p.matrix.decompose(p.position,p.rotation,p.scale),p.matrixWorldNeedsUpdate=!0,p.jointRadius=g.radius),p.visible=g!==null}let h=c.joints["index-finger-tip"],f=c.joints["thumb-tip"],u=h.position.distanceTo(f.position),m=.02,x=.005;c.inputState.pinching&&u>m+x?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&u<=m-x&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(r=n.getPose(e.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1));a!==null&&(s=n.getPose(e.targetRaySpace,i),s===null&&r!==null&&(s=r),s!==null&&(a.matrix.fromArray(s.transform.matrix),a.matrix.decompose(a.position,a.rotation,a.scale),a.matrixWorldNeedsUpdate=!0,s.linearVelocity?(a.hasLinearVelocity=!0,a.linearVelocity.copy(s.linearVelocity)):a.hasLinearVelocity=!1,s.angularVelocity?(a.hasAngularVelocity=!0,a.angularVelocity.copy(s.angularVelocity)):a.hasAngularVelocity=!1,this.dispatchEvent(B_)))}return a!==null&&(a.visible=s!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=o!==null),this}_getHandJoint(e,n){if(e.joints[n.jointName]===void 0){let i=new si;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[n.jointName]=i,e.add(i)}return e.joints[n.jointName]}},z_=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,H_=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,wf=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,n,i){if(this.texture===null){let s=new qn,r=e.properties.get(s);r.__webglTexture=n.texture,(n.depthNear!=i.depthNear||n.depthFar!=i.depthFar)&&(this.depthNear=n.depthNear,this.depthFar=n.depthFar),this.texture=s}}getMesh(e){if(this.texture!==null&&this.mesh===null){let n=e.cameras[0].viewport,i=new $t({vertexShader:z_,fragmentShader:H_,uniforms:{depthColor:{value:this.texture},depthWidth:{value:n.z},depthHeight:{value:n.w}}});this.mesh=new Ct(new Hs(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Sf=class extends Bs{constructor(e,n){super();let i=this,s=null,r=1,o=null,a="local-floor",l=1,c=null,h=null,f=null,u=null,m=null,x=null,_=new wf,g=n.getContextAttributes(),p=null,S=null,A=[],y=[],k=new tt,R=null,I=new Rn;I.viewport=new Tt;let M=new Rn;M.viewport=new Tt;let d=[I,M],b=new Mf,N=null,X=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(W){let B=A[W];return B===void 0&&(B=new sa,A[W]=B),B.getTargetRaySpace()},this.getControllerGrip=function(W){let B=A[W];return B===void 0&&(B=new sa,A[W]=B),B.getGripSpace()},this.getHand=function(W){let B=A[W];return B===void 0&&(B=new sa,A[W]=B),B.getHandSpace()};function J(W){let B=y.indexOf(W.inputSource);if(B===-1)return;let de=A[B];de!==void 0&&(de.update(W.inputSource,W.frame,c||o),de.dispatchEvent({type:W.type,data:W.inputSource}))}function ie(){s.removeEventListener("select",J),s.removeEventListener("selectstart",J),s.removeEventListener("selectend",J),s.removeEventListener("squeeze",J),s.removeEventListener("squeezestart",J),s.removeEventListener("squeezeend",J),s.removeEventListener("end",ie),s.removeEventListener("inputsourceschange",ae);for(let W=0;W<A.length;W++){let B=y[W];B!==null&&(y[W]=null,A[W].disconnect(B))}N=null,X=null,_.reset(),e.setRenderTarget(p),m=null,u=null,f=null,s=null,S=null,te.stop(),i.isPresenting=!1,e.setPixelRatio(R),e.setSize(k.width,k.height,!1),i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(W){r=W,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(W){a=W,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||o},this.setReferenceSpace=function(W){c=W},this.getBaseLayer=function(){return u!==null?u:m},this.getBinding=function(){return f},this.getFrame=function(){return x},this.getSession=function(){return s},this.setSession=async function(W){if(s=W,s!==null){if(p=e.getRenderTarget(),s.addEventListener("select",J),s.addEventListener("selectstart",J),s.addEventListener("selectend",J),s.addEventListener("squeeze",J),s.addEventListener("squeezestart",J),s.addEventListener("squeezeend",J),s.addEventListener("end",ie),s.addEventListener("inputsourceschange",ae),g.xrCompatible!==!0&&await n.makeXRCompatible(),R=e.getPixelRatio(),e.getSize(k),s.renderState.layers===void 0){let B={antialias:g.antialias,alpha:!0,depth:g.depth,stencil:g.stencil,framebufferScaleFactor:r};m=new XRWebGLLayer(s,n,B),s.updateRenderState({baseLayer:m}),e.setPixelRatio(1),e.setSize(m.framebufferWidth,m.framebufferHeight,!1),S=new xn(m.framebufferWidth,m.framebufferHeight,{format:Pi,type:ys,colorSpace:e.outputColorSpace,stencilBuffer:g.stencil})}else{let B=null,de=null,xe=null;g.depth&&(xe=g.stencil?n.DEPTH24_STENCIL8:n.DEPTH_COMPONENT24,B=g.stencil?co:no,de=g.stencil?lo:vr);let F={colorFormat:n.RGBA8,depthFormat:xe,scaleFactor:r};f=new XRWebGLBinding(s,n),u=f.createProjectionLayer(F),s.updateRenderState({layers:[u]}),e.setPixelRatio(1),e.setSize(u.textureWidth,u.textureHeight,!1),S=new xn(u.textureWidth,u.textureHeight,{format:Pi,type:ys,depthTexture:new Rl(u.textureWidth,u.textureHeight,de,void 0,void 0,void 0,void 0,void 0,void 0,B),stencilBuffer:g.stencil,colorSpace:e.outputColorSpace,samples:g.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1})}S.isXRRenderTarget=!0,this.setFoveation(l),c=null,o=await s.requestReferenceSpace(a),te.setContext(s),te.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(s!==null)return s.environmentBlendMode},this.getDepthTexture=function(){return _.getDepthTexture()};function ae(W){for(let B=0;B<W.removed.length;B++){let de=W.removed[B],xe=y.indexOf(de);xe>=0&&(y[xe]=null,A[xe].disconnect(de))}for(let B=0;B<W.added.length;B++){let de=W.added[B],xe=y.indexOf(de);if(xe===-1){for(let Y=0;Y<A.length;Y++)if(Y>=y.length){y.push(de),xe=Y;break}else if(y[Y]===null){y[Y]=de,xe=Y;break}if(xe===-1)break}let F=A[xe];F&&F.connect(de)}}let V=new Q,he=new Q;function ne(W,B,de){V.setFromMatrixPosition(B.matrixWorld),he.setFromMatrixPosition(de.matrixWorld);let xe=V.distanceTo(he),F=B.projectionMatrix.elements,Y=de.projectionMatrix.elements,K=F[14]/(F[10]-1),Z=F[14]/(F[10]+1),G=(F[9]+1)/F[5],re=(F[9]-1)/F[5],U=(F[8]-1)/F[0],me=(Y[8]+1)/Y[0],ee=K*U,Se=K*me,Ie=xe/(-U+me),Fe=Ie*-U;if(B.matrixWorld.decompose(W.position,W.quaternion,W.scale),W.translateX(Fe),W.translateZ(Ie),W.matrixWorld.compose(W.position,W.quaternion,W.scale),W.matrixWorldInverse.copy(W.matrixWorld).invert(),F[10]===-1)W.projectionMatrix.copy(B.projectionMatrix),W.projectionMatrixInverse.copy(B.projectionMatrixInverse);else{let ze=K+Ie,O=Z+Ie,T=ee-Fe,ue=Se+(xe-Fe),fe=G*Z/O*ze,Ce=re*Z/O*ze;W.projectionMatrix.makePerspective(T,ue,fe,Ce,ze,O),W.projectionMatrixInverse.copy(W.projectionMatrix).invert()}}function we(W,B){B===null?W.matrixWorld.copy(W.matrix):W.matrixWorld.multiplyMatrices(B.matrixWorld,W.matrix),W.matrixWorldInverse.copy(W.matrixWorld).invert()}this.updateCamera=function(W){if(s===null)return;let B=W.near,de=W.far;_.texture!==null&&(_.depthNear>0&&(B=_.depthNear),_.depthFar>0&&(de=_.depthFar)),b.near=M.near=I.near=B,b.far=M.far=I.far=de,(N!==b.near||X!==b.far)&&(s.updateRenderState({depthNear:b.near,depthFar:b.far}),N=b.near,X=b.far),I.layers.mask=W.layers.mask|2,M.layers.mask=W.layers.mask|4,b.layers.mask=I.layers.mask|M.layers.mask;let xe=W.parent,F=b.cameras;we(b,xe);for(let Y=0;Y<F.length;Y++)we(F[Y],xe);F.length===2?ne(b,I,M):b.projectionMatrix.copy(I.projectionMatrix),E(W,b,xe)};function E(W,B,de){de===null?W.matrix.copy(B.matrixWorld):(W.matrix.copy(de.matrixWorld),W.matrix.invert(),W.matrix.multiply(B.matrixWorld)),W.matrix.decompose(W.position,W.quaternion,W.scale),W.updateMatrixWorld(!0),W.projectionMatrix.copy(B.projectionMatrix),W.projectionMatrixInverse.copy(B.projectionMatrixInverse),W.isPerspectiveCamera&&(W.fov=lf*2*Math.atan(1/W.projectionMatrix.elements[5]),W.zoom=1)}this.getCamera=function(){return b},this.getFoveation=function(){if(!(u===null&&m===null))return l},this.setFoveation=function(W){l=W,u!==null&&(u.fixedFoveation=W),m!==null&&m.fixedFoveation!==void 0&&(m.fixedFoveation=W)},this.hasDepthSensing=function(){return _.texture!==null},this.getDepthSensingMesh=function(){return _.getMesh(b)};let C=null;function $(W,B){if(h=B.getViewerPose(c||o),x=B,h!==null){let de=h.views;m!==null&&(e.setRenderTargetFramebuffer(S,m.framebuffer),e.setRenderTarget(S));let xe=!1;de.length!==b.cameras.length&&(b.cameras.length=0,xe=!0);for(let Y=0;Y<de.length;Y++){let K=de[Y],Z=null;if(m!==null)Z=m.getViewport(K);else{let re=f.getViewSubImage(u,K);Z=re.viewport,Y===0&&(e.setRenderTargetTextures(S,re.colorTexture,u.ignoreDepthValues?void 0:re.depthStencilTexture),e.setRenderTarget(S))}let G=d[Y];G===void 0&&(G=new Rn,G.layers.enable(Y),G.viewport=new Tt,d[Y]=G),G.matrix.fromArray(K.transform.matrix),G.matrix.decompose(G.position,G.quaternion,G.scale),G.projectionMatrix.fromArray(K.projectionMatrix),G.projectionMatrixInverse.copy(G.projectionMatrix).invert(),G.viewport.set(Z.x,Z.y,Z.width,Z.height),Y===0&&(b.matrix.copy(G.matrix),b.matrix.decompose(b.position,b.quaternion,b.scale)),xe===!0&&b.cameras.push(G)}let F=s.enabledFeatures;if(F&&F.includes("depth-sensing")){let Y=f.getDepthInformation(de[0]);Y&&Y.isValid&&Y.texture&&_.init(e,Y,s.renderState)}}for(let de=0;de<A.length;de++){let xe=y[de],F=A[de];xe!==null&&F!==void 0&&F.update(xe,B,c||o)}C&&C(W,B),B.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:B}),x=null}let te=new N0;te.setAnimationLoop($),this.setAnimationLoop=function(W){C=W},this.dispose=function(){}}},fr=new yn,V_=new Mt;function W_(t,e){function n(g,p){g.matrixAutoUpdate===!0&&g.updateMatrix(),p.value.copy(g.matrix)}function i(g,p){p.color.getRGB(g.fogColor.value,U0(t)),p.isFog?(g.fogNear.value=p.near,g.fogFar.value=p.far):p.isFogExp2&&(g.fogDensity.value=p.density)}function s(g,p,S,A,y){p.isMeshBasicMaterial||p.isMeshLambertMaterial?r(g,p):p.isMeshToonMaterial?(r(g,p),f(g,p)):p.isMeshPhongMaterial?(r(g,p),h(g,p)):p.isMeshStandardMaterial?(r(g,p),u(g,p),p.isMeshPhysicalMaterial&&m(g,p,y)):p.isMeshMatcapMaterial?(r(g,p),x(g,p)):p.isMeshDepthMaterial?r(g,p):p.isMeshDistanceMaterial?(r(g,p),_(g,p)):p.isMeshNormalMaterial?r(g,p):p.isLineBasicMaterial?(o(g,p),p.isLineDashedMaterial&&a(g,p)):p.isPointsMaterial?l(g,p,S,A):p.isSpriteMaterial?c(g,p):p.isShadowMaterial?(g.color.value.copy(p.color),g.opacity.value=p.opacity):p.isShaderMaterial&&(p.uniformsNeedUpdate=!1)}function r(g,p){g.opacity.value=p.opacity,p.color&&g.diffuse.value.copy(p.color),p.emissive&&g.emissive.value.copy(p.emissive).multiplyScalar(p.emissiveIntensity),p.map&&(g.map.value=p.map,n(p.map,g.mapTransform)),p.alphaMap&&(g.alphaMap.value=p.alphaMap,n(p.alphaMap,g.alphaMapTransform)),p.bumpMap&&(g.bumpMap.value=p.bumpMap,n(p.bumpMap,g.bumpMapTransform),g.bumpScale.value=p.bumpScale,p.side===Gn&&(g.bumpScale.value*=-1)),p.normalMap&&(g.normalMap.value=p.normalMap,n(p.normalMap,g.normalMapTransform),g.normalScale.value.copy(p.normalScale),p.side===Gn&&g.normalScale.value.negate()),p.displacementMap&&(g.displacementMap.value=p.displacementMap,n(p.displacementMap,g.displacementMapTransform),g.displacementScale.value=p.displacementScale,g.displacementBias.value=p.displacementBias),p.emissiveMap&&(g.emissiveMap.value=p.emissiveMap,n(p.emissiveMap,g.emissiveMapTransform)),p.specularMap&&(g.specularMap.value=p.specularMap,n(p.specularMap,g.specularMapTransform)),p.alphaTest>0&&(g.alphaTest.value=p.alphaTest);let S=e.get(p),A=S.envMap,y=S.envMapRotation;A&&(g.envMap.value=A,fr.copy(y),fr.x*=-1,fr.y*=-1,fr.z*=-1,A.isCubeTexture&&A.isRenderTargetTexture===!1&&(fr.y*=-1,fr.z*=-1),g.envMapRotation.value.setFromMatrix4(V_.makeRotationFromEuler(fr)),g.flipEnvMap.value=A.isCubeTexture&&A.isRenderTargetTexture===!1?-1:1,g.reflectivity.value=p.reflectivity,g.ior.value=p.ior,g.refractionRatio.value=p.refractionRatio),p.lightMap&&(g.lightMap.value=p.lightMap,g.lightMapIntensity.value=p.lightMapIntensity,n(p.lightMap,g.lightMapTransform)),p.aoMap&&(g.aoMap.value=p.aoMap,g.aoMapIntensity.value=p.aoMapIntensity,n(p.aoMap,g.aoMapTransform))}function o(g,p){g.diffuse.value.copy(p.color),g.opacity.value=p.opacity,p.map&&(g.map.value=p.map,n(p.map,g.mapTransform))}function a(g,p){g.dashSize.value=p.dashSize,g.totalSize.value=p.dashSize+p.gapSize,g.scale.value=p.scale}function l(g,p,S,A){g.diffuse.value.copy(p.color),g.opacity.value=p.opacity,g.size.value=p.size*S,g.scale.value=A*.5,p.map&&(g.map.value=p.map,n(p.map,g.uvTransform)),p.alphaMap&&(g.alphaMap.value=p.alphaMap,n(p.alphaMap,g.alphaMapTransform)),p.alphaTest>0&&(g.alphaTest.value=p.alphaTest)}function c(g,p){g.diffuse.value.copy(p.color),g.opacity.value=p.opacity,g.rotation.value=p.rotation,p.map&&(g.map.value=p.map,n(p.map,g.mapTransform)),p.alphaMap&&(g.alphaMap.value=p.alphaMap,n(p.alphaMap,g.alphaMapTransform)),p.alphaTest>0&&(g.alphaTest.value=p.alphaTest)}function h(g,p){g.specular.value.copy(p.specular),g.shininess.value=Math.max(p.shininess,1e-4)}function f(g,p){p.gradientMap&&(g.gradientMap.value=p.gradientMap)}function u(g,p){g.metalness.value=p.metalness,p.metalnessMap&&(g.metalnessMap.value=p.metalnessMap,n(p.metalnessMap,g.metalnessMapTransform)),g.roughness.value=p.roughness,p.roughnessMap&&(g.roughnessMap.value=p.roughnessMap,n(p.roughnessMap,g.roughnessMapTransform)),p.envMap&&(g.envMapIntensity.value=p.envMapIntensity)}function m(g,p,S){g.ior.value=p.ior,p.sheen>0&&(g.sheenColor.value.copy(p.sheenColor).multiplyScalar(p.sheen),g.sheenRoughness.value=p.sheenRoughness,p.sheenColorMap&&(g.sheenColorMap.value=p.sheenColorMap,n(p.sheenColorMap,g.sheenColorMapTransform)),p.sheenRoughnessMap&&(g.sheenRoughnessMap.value=p.sheenRoughnessMap,n(p.sheenRoughnessMap,g.sheenRoughnessMapTransform))),p.clearcoat>0&&(g.clearcoat.value=p.clearcoat,g.clearcoatRoughness.value=p.clearcoatRoughness,p.clearcoatMap&&(g.clearcoatMap.value=p.clearcoatMap,n(p.clearcoatMap,g.clearcoatMapTransform)),p.clearcoatRoughnessMap&&(g.clearcoatRoughnessMap.value=p.clearcoatRoughnessMap,n(p.clearcoatRoughnessMap,g.clearcoatRoughnessMapTransform)),p.clearcoatNormalMap&&(g.clearcoatNormalMap.value=p.clearcoatNormalMap,n(p.clearcoatNormalMap,g.clearcoatNormalMapTransform),g.clearcoatNormalScale.value.copy(p.clearcoatNormalScale),p.side===Gn&&g.clearcoatNormalScale.value.negate())),p.dispersion>0&&(g.dispersion.value=p.dispersion),p.iridescence>0&&(g.iridescence.value=p.iridescence,g.iridescenceIOR.value=p.iridescenceIOR,g.iridescenceThicknessMinimum.value=p.iridescenceThicknessRange[0],g.iridescenceThicknessMaximum.value=p.iridescenceThicknessRange[1],p.iridescenceMap&&(g.iridescenceMap.value=p.iridescenceMap,n(p.iridescenceMap,g.iridescenceMapTransform)),p.iridescenceThicknessMap&&(g.iridescenceThicknessMap.value=p.iridescenceThicknessMap,n(p.iridescenceThicknessMap,g.iridescenceThicknessMapTransform))),p.transmission>0&&(g.transmission.value=p.transmission,g.transmissionSamplerMap.value=S.texture,g.transmissionSamplerSize.value.set(S.width,S.height),p.transmissionMap&&(g.transmissionMap.value=p.transmissionMap,n(p.transmissionMap,g.transmissionMapTransform)),g.thickness.value=p.thickness,p.thicknessMap&&(g.thicknessMap.value=p.thicknessMap,n(p.thicknessMap,g.thicknessMapTransform)),g.attenuationDistance.value=p.attenuationDistance,g.attenuationColor.value.copy(p.attenuationColor)),p.anisotropy>0&&(g.anisotropyVector.value.set(p.anisotropy*Math.cos(p.anisotropyRotation),p.anisotropy*Math.sin(p.anisotropyRotation)),p.anisotropyMap&&(g.anisotropyMap.value=p.anisotropyMap,n(p.anisotropyMap,g.anisotropyMapTransform))),g.specularIntensity.value=p.specularIntensity,g.specularColor.value.copy(p.specularColor),p.specularColorMap&&(g.specularColorMap.value=p.specularColorMap,n(p.specularColorMap,g.specularColorMapTransform)),p.specularIntensityMap&&(g.specularIntensityMap.value=p.specularIntensityMap,n(p.specularIntensityMap,g.specularIntensityMapTransform))}function x(g,p){p.matcap&&(g.matcap.value=p.matcap)}function _(g,p){let S=e.get(p).light;g.referencePosition.value.setFromMatrixPosition(S.matrixWorld),g.nearDistance.value=S.shadow.camera.near,g.farDistance.value=S.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:s}}function G_(t,e,n,i){let s={},r={},o=[],a=t.getParameter(t.MAX_UNIFORM_BUFFER_BINDINGS);function l(S,A){let y=A.program;i.uniformBlockBinding(S,y)}function c(S,A){let y=s[S.id];y===void 0&&(x(S),y=h(S),s[S.id]=y,S.addEventListener("dispose",g));let k=A.program;i.updateUBOMapping(S,k);let R=e.render.frame;r[S.id]!==R&&(u(S),r[S.id]=R)}function h(S){let A=f();S.__bindingPointIndex=A;let y=t.createBuffer(),k=S.__size,R=S.usage;return t.bindBuffer(t.UNIFORM_BUFFER,y),t.bufferData(t.UNIFORM_BUFFER,k,R),t.bindBuffer(t.UNIFORM_BUFFER,null),t.bindBufferBase(t.UNIFORM_BUFFER,A,y),y}function f(){for(let S=0;S<a;S++)if(o.indexOf(S)===-1)return o.push(S),S;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function u(S){let A=s[S.id],y=S.uniforms,k=S.__cache;t.bindBuffer(t.UNIFORM_BUFFER,A);for(let R=0,I=y.length;R<I;R++){let M=Array.isArray(y[R])?y[R]:[y[R]];for(let d=0,b=M.length;d<b;d++){let N=M[d];if(m(N,R,d,k)===!0){let X=N.__offset,J=Array.isArray(N.value)?N.value:[N.value],ie=0;for(let ae=0;ae<J.length;ae++){let V=J[ae],he=_(V);typeof V=="number"||typeof V=="boolean"?(N.__data[0]=V,t.bufferSubData(t.UNIFORM_BUFFER,X+ie,N.__data)):V.isMatrix3?(N.__data[0]=V.elements[0],N.__data[1]=V.elements[1],N.__data[2]=V.elements[2],N.__data[3]=0,N.__data[4]=V.elements[3],N.__data[5]=V.elements[4],N.__data[6]=V.elements[5],N.__data[7]=0,N.__data[8]=V.elements[6],N.__data[9]=V.elements[7],N.__data[10]=V.elements[8],N.__data[11]=0):(V.toArray(N.__data,ie),ie+=he.storage/Float32Array.BYTES_PER_ELEMENT)}t.bufferSubData(t.UNIFORM_BUFFER,X,N.__data)}}}t.bindBuffer(t.UNIFORM_BUFFER,null)}function m(S,A,y,k){let R=S.value,I=A+"_"+y;if(k[I]===void 0)return typeof R=="number"||typeof R=="boolean"?k[I]=R:k[I]=R.clone(),!0;{let M=k[I];if(typeof R=="number"||typeof R=="boolean"){if(M!==R)return k[I]=R,!0}else if(M.equals(R)===!1)return M.copy(R),!0}return!1}function x(S){let A=S.uniforms,y=0,k=16;for(let I=0,M=A.length;I<M;I++){let d=Array.isArray(A[I])?A[I]:[A[I]];for(let b=0,N=d.length;b<N;b++){let X=d[b],J=Array.isArray(X.value)?X.value:[X.value];for(let ie=0,ae=J.length;ie<ae;ie++){let V=J[ie],he=_(V),ne=y%k,we=ne%he.boundary,E=ne+we;y+=we,E!==0&&k-E<he.storage&&(y+=k-E),X.__data=new Float32Array(he.storage/Float32Array.BYTES_PER_ELEMENT),X.__offset=y,y+=he.storage}}}let R=y%k;return R>0&&(y+=k-R),S.__size=y,S.__cache={},this}function _(S){let A={boundary:0,storage:0};return typeof S=="number"||typeof S=="boolean"?(A.boundary=4,A.storage=4):S.isVector2?(A.boundary=8,A.storage=8):S.isVector3||S.isColor?(A.boundary=16,A.storage=12):S.isVector4?(A.boundary=16,A.storage=16):S.isMatrix3?(A.boundary=48,A.storage=48):S.isMatrix4?(A.boundary=64,A.storage=64):S.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",S),A}function g(S){let A=S.target;A.removeEventListener("dispose",g);let y=o.indexOf(A.__bindingPointIndex);o.splice(y,1),t.deleteBuffer(s[A.id]),delete s[A.id],delete r[A.id]}function p(){for(let S in s)t.deleteBuffer(s[S]);o=[],s={},r={}}return{bind:l,update:c,dispose:p}}var Cl=class{constructor(e={}){let{canvas:n=Zg(),context:i=null,depth:s=!0,stencil:r=!1,alpha:o=!1,antialias:a=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:f=!1,reverseDepthBuffer:u=!1}=e;this.isWebGLRenderer=!0;let m;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");m=i.getContextAttributes().alpha}else m=o;let x=new Uint32Array(4),_=new Int32Array(4),g=null,p=null,S=[],A=[];this.domElement=n,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this._outputColorSpace=yi,this.toneMapping=Ji,this.toneMappingExposure=1;let y=this,k=!1,R=0,I=0,M=null,d=-1,b=null,N=new Tt,X=new Tt,J=null,ie=new We(0),ae=0,V=n.width,he=n.height,ne=1,we=null,E=null,C=new Tt(0,0,V,he),$=new Tt(0,0,V,he),te=!1,W=new oa,B=!1,de=!1,xe=new Mt,F=new Mt,Y=new Q,K=new Tt,Z={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},G=!1;function re(){return M===null?ne:1}let U=i;function me(L,oe){return n.getContext(L,oe)}try{let L={alpha:!0,depth:s,stencil:r,antialias:a,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:f};if("setAttribute"in n&&n.setAttribute("data-engine",`three.js r${Hf}`),n.addEventListener("webglcontextlost",be,!1),n.addEventListener("webglcontextrestored",He,!1),n.addEventListener("webglcontextcreationerror",Be,!1),U===null){let oe="webgl2";if(U=me(oe,L),U===null)throw me(oe)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(L){throw console.error("THREE.WebGLRenderer: "+L.message),L}let ee,Se,Ie,Fe,ze,O,T,ue,fe,Ce,Ee,Xe,v,w,D,P,z,se,j,ce,_e,ke,Ue,q;function Pe(){ee=new ov(U),ee.init(),ke=new O_(U,ee),Se=new ev(U,ee,e,ke),Ie=new U_(U,ee),Se.reverseDepthBuffer&&u&&Ie.buffers.depth.setReversed(!0),Fe=new cv(U),ze=new M_,O=new F_(U,ee,Ie,ze,Se,ke,Fe),T=new nv(y),ue=new rv(y),fe=new g1(U),Ue=new jy(U,fe),Ce=new av(U,fe,Fe,Ue),Ee=new fv(U,Ce,fe,Fe),j=new hv(U,Se,O),P=new tv(ze),Xe=new b_(y,T,ue,ee,Se,Ue,P),v=new W_(y,ze),w=new S_,D=new k_(ee),se=new Jy(y,T,ue,Ie,Ee,m,l),z=new L_(y,Ee,Se),q=new G_(U,Fe,Se,Ie),ce=new Qy(U,ee,Fe),_e=new lv(U,ee,Fe),Fe.programs=Xe.programs,y.capabilities=Se,y.extensions=ee,y.properties=ze,y.renderLists=w,y.shadowMap=z,y.state=Ie,y.info=Fe}Pe();let pe=new Sf(y,U);this.xr=pe,this.getContext=function(){return U},this.getContextAttributes=function(){return U.getContextAttributes()},this.forceContextLoss=function(){let L=ee.get("WEBGL_lose_context");L&&L.loseContext()},this.forceContextRestore=function(){let L=ee.get("WEBGL_lose_context");L&&L.restoreContext()},this.getPixelRatio=function(){return ne},this.setPixelRatio=function(L){L!==void 0&&(ne=L,this.setSize(V,he,!1))},this.getSize=function(L){return L.set(V,he)},this.setSize=function(L,oe,ye=!0){if(pe.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}V=L,he=oe,n.width=Math.floor(L*ne),n.height=Math.floor(oe*ne),ye===!0&&(n.style.width=L+"px",n.style.height=oe+"px"),this.setViewport(0,0,L,oe)},this.getDrawingBufferSize=function(L){return L.set(V*ne,he*ne).floor()},this.setDrawingBufferSize=function(L,oe,ye){V=L,he=oe,ne=ye,n.width=Math.floor(L*ye),n.height=Math.floor(oe*ye),this.setViewport(0,0,L,oe)},this.getCurrentViewport=function(L){return L.copy(N)},this.getViewport=function(L){return L.copy(C)},this.setViewport=function(L,oe,ye,ve){L.isVector4?C.set(L.x,L.y,L.z,L.w):C.set(L,oe,ye,ve),Ie.viewport(N.copy(C).multiplyScalar(ne).round())},this.getScissor=function(L){return L.copy($)},this.setScissor=function(L,oe,ye,ve){L.isVector4?$.set(L.x,L.y,L.z,L.w):$.set(L,oe,ye,ve),Ie.scissor(X.copy($).multiplyScalar(ne).round())},this.getScissorTest=function(){return te},this.setScissorTest=function(L){Ie.setScissorTest(te=L)},this.setOpaqueSort=function(L){we=L},this.setTransparentSort=function(L){E=L},this.getClearColor=function(L){return L.copy(se.getClearColor())},this.setClearColor=function(){se.setClearColor.apply(se,arguments)},this.getClearAlpha=function(){return se.getClearAlpha()},this.setClearAlpha=function(){se.setClearAlpha.apply(se,arguments)},this.clear=function(L=!0,oe=!0,ye=!0){let ve=0;if(L){let le=!1;if(M!==null){let Oe=M.texture.format;le=Oe===Zf||Oe===$f||Oe===Yf}if(le){let Oe=M.texture.type,qe=Oe===ys||Oe===vr||Oe===ra||Oe===lo||Oe===Gf||Oe===qf,Je=se.getClearColor(),je=se.getClearAlpha(),dt=Je.r,xt=Je.g,Qe=Je.b;qe?(x[0]=dt,x[1]=xt,x[2]=Qe,x[3]=je,U.clearBufferuiv(U.COLOR,0,x)):(_[0]=dt,_[1]=xt,_[2]=Qe,_[3]=je,U.clearBufferiv(U.COLOR,0,_))}else ve|=U.COLOR_BUFFER_BIT}oe&&(ve|=U.DEPTH_BUFFER_BIT),ye&&(ve|=U.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),U.clear(ve)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){n.removeEventListener("webglcontextlost",be,!1),n.removeEventListener("webglcontextrestored",He,!1),n.removeEventListener("webglcontextcreationerror",Be,!1),w.dispose(),D.dispose(),ze.dispose(),T.dispose(),ue.dispose(),Ee.dispose(),Ue.dispose(),q.dispose(),Xe.dispose(),pe.dispose(),pe.removeEventListener("sessionstart",ss),pe.removeEventListener("sessionend",Dn),Un.stop()};function be(L){L.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),k=!0}function He(){console.log("THREE.WebGLRenderer: Context Restored."),k=!1;let L=Fe.autoReset,oe=z.enabled,ye=z.autoUpdate,ve=z.needsUpdate,le=z.type;Pe(),Fe.autoReset=L,z.enabled=oe,z.autoUpdate=ye,z.needsUpdate=ve,z.type=le}function Be(L){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",L.statusMessage)}function st(L){let oe=L.target;oe.removeEventListener("dispose",st),Et(oe)}function Et(L){vt(L),ze.remove(L)}function vt(L){let oe=ze.get(L).programs;oe!==void 0&&(oe.forEach(function(ye){Xe.releaseProgram(ye)}),L.isShaderMaterial&&Xe.releaseShaderCache(L))}this.renderBufferDirect=function(L,oe,ye,ve,le,Oe){oe===null&&(oe=Z);let qe=le.isMesh&&le.matrixWorld.determinant()<0,Je=Om(L,oe,ye,ve,le);Ie.setMaterial(ve,qe);let je=ye.index,dt=1;if(ve.wireframe===!0){if(je=Ce.getWireframeAttribute(ye),je===void 0)return;dt=2}let xt=ye.drawRange,Qe=ye.attributes.position,At=xt.start*dt,Bt=(xt.start+xt.count)*dt;Oe!==null&&(At=Math.max(At,Oe.start*dt),Bt=Math.min(Bt,(Oe.start+Oe.count)*dt)),je!==null?(At=Math.max(At,0),Bt=Math.min(Bt,je.count)):Qe!=null&&(At=Math.max(At,0),Bt=Math.min(Bt,Qe.count));let Vt=Bt-At;if(Vt<0||Vt===1/0)return;Ue.setup(le,ve,Je,ye,je);let zn,Lt=ce;if(je!==null&&(zn=fe.get(je),Lt=_e,Lt.setIndex(zn)),le.isMesh)ve.wireframe===!0?(Ie.setLineWidth(ve.wireframeLinewidth*re()),Lt.setMode(U.LINES)):Lt.setMode(U.TRIANGLES);else if(le.isLine){let et=ve.linewidth;et===void 0&&(et=1),Ie.setLineWidth(et*re()),le.isLineSegments?Lt.setMode(U.LINES):le.isLineLoop?Lt.setMode(U.LINE_LOOP):Lt.setMode(U.LINE_STRIP)}else le.isPoints?Lt.setMode(U.POINTS):le.isSprite&&Lt.setMode(U.TRIANGLES);if(le.isBatchedMesh)if(le._multiDrawInstances!==null)Lt.renderMultiDrawInstances(le._multiDrawStarts,le._multiDrawCounts,le._multiDrawCount,le._multiDrawInstances);else if(ee.get("WEBGL_multi_draw"))Lt.renderMultiDraw(le._multiDrawStarts,le._multiDrawCounts,le._multiDrawCount);else{let et=le._multiDrawStarts,rs=le._multiDrawCounts,Dt=le._multiDrawCount,Ti=je?fe.get(je).bytesPerElement:1,Dr=ze.get(ve).currentProgram.getUniforms();for(let jn=0;jn<Dt;jn++)Dr.setValue(U,"_gl_DrawID",jn),Lt.render(et[jn]/Ti,rs[jn])}else if(le.isInstancedMesh)Lt.renderInstances(At,Vt,le.count);else if(ye.isInstancedBufferGeometry){let et=ye._maxInstanceCount!==void 0?ye._maxInstanceCount:1/0,rs=Math.min(ye.instanceCount,et);Lt.renderInstances(At,Vt,rs)}else Lt.render(At,Vt)};function gt(L,oe,ye){L.transparent===!0&&L.side===Ii&&L.forceSinglePass===!1?(L.side=Gn,L.needsUpdate=!0,Ua(L,oe,ye),L.side=Os,L.needsUpdate=!0,Ua(L,oe,ye),L.side=Ii):Ua(L,oe,ye)}this.compile=function(L,oe,ye=null){ye===null&&(ye=L),p=D.get(ye),p.init(oe),A.push(p),ye.traverseVisible(function(le){le.isLight&&le.layers.test(oe.layers)&&(p.pushLight(le),le.castShadow&&p.pushShadow(le))}),L!==ye&&L.traverseVisible(function(le){le.isLight&&le.layers.test(oe.layers)&&(p.pushLight(le),le.castShadow&&p.pushShadow(le))}),p.setupLights();let ve=new Set;return L.traverse(function(le){if(!(le.isMesh||le.isPoints||le.isLine||le.isSprite))return;let Oe=le.material;if(Oe)if(Array.isArray(Oe))for(let qe=0;qe<Oe.length;qe++){let Je=Oe[qe];gt(Je,ye,le),ve.add(Je)}else gt(Oe,ye,le),ve.add(Oe)}),A.pop(),p=null,ve},this.compileAsync=function(L,oe,ye=null){let ve=this.compile(L,oe,ye);return new Promise(le=>{function Oe(){if(ve.forEach(function(qe){ze.get(qe).currentProgram.isReady()&&ve.delete(qe)}),ve.size===0){le(L);return}setTimeout(Oe,10)}ee.get("KHR_parallel_shader_compile")!==null?Oe():setTimeout(Oe,10)})};let Ot=null;function Yt(L){Ot&&Ot(L)}function ss(){Un.stop()}function Dn(){Un.start()}let Un=new N0;Un.setAnimationLoop(Yt),typeof self<"u"&&Un.setContext(self),this.setAnimationLoop=function(L){Ot=L,pe.setAnimationLoop(L),L===null?Un.stop():Un.start()},pe.addEventListener("sessionstart",ss),pe.addEventListener("sessionend",Dn),this.render=function(L,oe){if(oe!==void 0&&oe.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(k===!0)return;if(L.matrixWorldAutoUpdate===!0&&L.updateMatrixWorld(),oe.parent===null&&oe.matrixWorldAutoUpdate===!0&&oe.updateMatrixWorld(),pe.enabled===!0&&pe.isPresenting===!0&&(pe.cameraAutoUpdate===!0&&pe.updateCamera(oe),oe=pe.getCamera()),L.isScene===!0&&L.onBeforeRender(y,L,oe,M),p=D.get(L,A.length),p.init(oe),A.push(p),F.multiplyMatrices(oe.projectionMatrix,oe.matrixWorldInverse),W.setFromProjectionMatrix(F),de=this.localClippingEnabled,B=P.init(this.clippingPlanes,de),g=w.get(L,S.length),g.init(),S.push(g),pe.enabled===!0&&pe.isPresenting===!0){let Oe=y.xr.getDepthSensingMesh();Oe!==null&&nr(Oe,oe,-1/0,y.sortObjects)}nr(L,oe,0,y.sortObjects),g.finish(),y.sortObjects===!0&&g.sort(we,E),G=pe.enabled===!1||pe.isPresenting===!1||pe.hasDepthSensing()===!1,G&&se.addToRenderList(g,L),this.info.render.frame++,B===!0&&P.beginShadows();let ye=p.state.shadowsArray;z.render(ye,L,oe),B===!0&&P.endShadows(),this.info.autoReset===!0&&this.info.reset();let ve=g.opaque,le=g.transmissive;if(p.setupLights(),oe.isArrayCamera){let Oe=oe.cameras;if(le.length>0)for(let qe=0,Je=Oe.length;qe<Je;qe++){let je=Oe[qe];Vu(ve,le,L,je)}G&&se.render(L);for(let qe=0,Je=Oe.length;qe<Je;qe++){let je=Oe[qe];Lr(g,L,je,je.viewport)}}else le.length>0&&Vu(ve,le,L,oe),G&&se.render(L),Lr(g,L,oe);M!==null&&(O.updateMultisampleRenderTarget(M),O.updateRenderTargetMipmap(M)),L.isScene===!0&&L.onAfterRender(y,L,oe),Ue.resetDefaultState(),d=-1,b=null,A.pop(),A.length>0?(p=A[A.length-1],B===!0&&P.setGlobalState(y.clippingPlanes,p.state.camera)):p=null,S.pop(),S.length>0?g=S[S.length-1]:g=null};function nr(L,oe,ye,ve){if(L.visible===!1)return;if(L.layers.test(oe.layers)){if(L.isGroup)ye=L.renderOrder;else if(L.isLOD)L.autoUpdate===!0&&L.update(oe);else if(L.isLight)p.pushLight(L),L.castShadow&&p.pushShadow(L);else if(L.isSprite){if(!L.frustumCulled||W.intersectsSprite(L)){ve&&K.setFromMatrixPosition(L.matrixWorld).applyMatrix4(F);let qe=Ee.update(L),Je=L.material;Je.visible&&g.push(L,qe,Je,ye,K.z,null)}}else if((L.isMesh||L.isLine||L.isPoints)&&(!L.frustumCulled||W.intersectsObject(L))){let qe=Ee.update(L),Je=L.material;if(ve&&(L.boundingSphere!==void 0?(L.boundingSphere===null&&L.computeBoundingSphere(),K.copy(L.boundingSphere.center)):(qe.boundingSphere===null&&qe.computeBoundingSphere(),K.copy(qe.boundingSphere.center)),K.applyMatrix4(L.matrixWorld).applyMatrix4(F)),Array.isArray(Je)){let je=qe.groups;for(let dt=0,xt=je.length;dt<xt;dt++){let Qe=je[dt],At=Je[Qe.materialIndex];At&&At.visible&&g.push(L,qe,At,ye,K.z,Qe)}}else Je.visible&&g.push(L,qe,Je,ye,K.z,null)}}let Oe=L.children;for(let qe=0,Je=Oe.length;qe<Je;qe++)nr(Oe[qe],oe,ye,ve)}function Lr(L,oe,ye,ve){let le=L.opaque,Oe=L.transmissive,qe=L.transparent;p.setupLightsView(ye),B===!0&&P.setGlobalState(y.clippingPlanes,ye),ve&&Ie.viewport(N.copy(ve)),le.length>0&&Da(le,oe,ye),Oe.length>0&&Da(Oe,oe,ye),qe.length>0&&Da(qe,oe,ye),Ie.buffers.depth.setTest(!0),Ie.buffers.depth.setMask(!0),Ie.buffers.color.setMask(!0),Ie.setPolygonOffset(!1)}function Vu(L,oe,ye,ve){if((ye.isScene===!0?ye.overrideMaterial:null)!==null)return;p.state.transmissionRenderTarget[ve.id]===void 0&&(p.state.transmissionRenderTarget[ve.id]=new xn(1,1,{generateMipmaps:!0,type:ee.has("EXT_color_buffer_half_float")||ee.has("EXT_color_buffer_float")?oi:ys,minFilter:xr,samples:4,stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:St.workingColorSpace}));let Oe=p.state.transmissionRenderTarget[ve.id],qe=ve.viewport||N;Oe.setSize(qe.z,qe.w);let Je=y.getRenderTarget();y.setRenderTarget(Oe),y.getClearColor(ie),ae=y.getClearAlpha(),ae<1&&y.setClearColor(16777215,.5),y.clear(),G&&se.render(ye);let je=y.toneMapping;y.toneMapping=Ji;let dt=ve.viewport;if(ve.viewport!==void 0&&(ve.viewport=void 0),p.setupLightsView(ve),B===!0&&P.setGlobalState(y.clippingPlanes,ve),Da(L,ye,ve),O.updateMultisampleRenderTarget(Oe),O.updateRenderTargetMipmap(Oe),ee.has("WEBGL_multisampled_render_to_texture")===!1){let xt=!1;for(let Qe=0,At=oe.length;Qe<At;Qe++){let Bt=oe[Qe],Vt=Bt.object,zn=Bt.geometry,Lt=Bt.material,et=Bt.group;if(Lt.side===Ii&&Vt.layers.test(ve.layers)){let rs=Lt.side;Lt.side=Gn,Lt.needsUpdate=!0,Wu(Vt,ye,ve,zn,Lt,et),Lt.side=rs,Lt.needsUpdate=!0,xt=!0}}xt===!0&&(O.updateMultisampleRenderTarget(Oe),O.updateRenderTargetMipmap(Oe))}y.setRenderTarget(Je),y.setClearColor(ie,ae),dt!==void 0&&(ve.viewport=dt),y.toneMapping=je}function Da(L,oe,ye){let ve=oe.isScene===!0?oe.overrideMaterial:null;for(let le=0,Oe=L.length;le<Oe;le++){let qe=L[le],Je=qe.object,je=qe.geometry,dt=ve===null?qe.material:ve,xt=qe.group;Je.layers.test(ye.layers)&&Wu(Je,oe,ye,je,dt,xt)}}function Wu(L,oe,ye,ve,le,Oe){L.onBeforeRender(y,oe,ye,ve,le,Oe),L.modelViewMatrix.multiplyMatrices(ye.matrixWorldInverse,L.matrixWorld),L.normalMatrix.getNormalMatrix(L.modelViewMatrix),le.onBeforeRender(y,oe,ye,ve,L,Oe),le.transparent===!0&&le.side===Ii&&le.forceSinglePass===!1?(le.side=Gn,le.needsUpdate=!0,y.renderBufferDirect(ye,oe,ve,le,L,Oe),le.side=Os,le.needsUpdate=!0,y.renderBufferDirect(ye,oe,ve,le,L,Oe),le.side=Ii):y.renderBufferDirect(ye,oe,ve,le,L,Oe),L.onAfterRender(y,oe,ye,ve,le,Oe)}function Ua(L,oe,ye){oe.isScene!==!0&&(oe=Z);let ve=ze.get(L),le=p.state.lights,Oe=p.state.shadowsArray,qe=le.state.version,Je=Xe.getParameters(L,le.state,Oe,oe,ye),je=Xe.getProgramCacheKey(Je),dt=ve.programs;ve.environment=L.isMeshStandardMaterial?oe.environment:null,ve.fog=oe.fog,ve.envMap=(L.isMeshStandardMaterial?ue:T).get(L.envMap||ve.environment),ve.envMapRotation=ve.environment!==null&&L.envMap===null?oe.environmentRotation:L.envMapRotation,dt===void 0&&(L.addEventListener("dispose",st),dt=new Map,ve.programs=dt);let xt=dt.get(je);if(xt!==void 0){if(ve.currentProgram===xt&&ve.lightsStateVersion===qe)return qu(L,Je),xt}else Je.uniforms=Xe.getUniforms(L),L.onBeforeCompile(Je,y),xt=Xe.acquireProgram(Je,je),dt.set(je,xt),ve.uniforms=Je.uniforms;let Qe=ve.uniforms;return(!L.isShaderMaterial&&!L.isRawShaderMaterial||L.clipping===!0)&&(Qe.clippingPlanes=P.uniform),qu(L,Je),ve.needsLights=zm(L),ve.lightsStateVersion=qe,ve.needsLights&&(Qe.ambientLightColor.value=le.state.ambient,Qe.lightProbe.value=le.state.probe,Qe.directionalLights.value=le.state.directional,Qe.directionalLightShadows.value=le.state.directionalShadow,Qe.spotLights.value=le.state.spot,Qe.spotLightShadows.value=le.state.spotShadow,Qe.rectAreaLights.value=le.state.rectArea,Qe.ltc_1.value=le.state.rectAreaLTC1,Qe.ltc_2.value=le.state.rectAreaLTC2,Qe.pointLights.value=le.state.point,Qe.pointLightShadows.value=le.state.pointShadow,Qe.hemisphereLights.value=le.state.hemi,Qe.directionalShadowMap.value=le.state.directionalShadowMap,Qe.directionalShadowMatrix.value=le.state.directionalShadowMatrix,Qe.spotShadowMap.value=le.state.spotShadowMap,Qe.spotLightMatrix.value=le.state.spotLightMatrix,Qe.spotLightMap.value=le.state.spotLightMap,Qe.pointShadowMap.value=le.state.pointShadowMap,Qe.pointShadowMatrix.value=le.state.pointShadowMatrix),ve.currentProgram=xt,ve.uniformsList=null,xt}function Gu(L){if(L.uniformsList===null){let oe=L.currentProgram.getUniforms();L.uniformsList=so.seqWithValue(oe.seq,L.uniforms)}return L.uniformsList}function qu(L,oe){let ye=ze.get(L);ye.outputColorSpace=oe.outputColorSpace,ye.batching=oe.batching,ye.batchingColor=oe.batchingColor,ye.instancing=oe.instancing,ye.instancingColor=oe.instancingColor,ye.instancingMorph=oe.instancingMorph,ye.skinning=oe.skinning,ye.morphTargets=oe.morphTargets,ye.morphNormals=oe.morphNormals,ye.morphColors=oe.morphColors,ye.morphTargetsCount=oe.morphTargetsCount,ye.numClippingPlanes=oe.numClippingPlanes,ye.numIntersection=oe.numClipIntersection,ye.vertexAlphas=oe.vertexAlphas,ye.vertexTangents=oe.vertexTangents,ye.toneMapping=oe.toneMapping}function Om(L,oe,ye,ve,le){oe.isScene!==!0&&(oe=Z),O.resetTextureUnits();let Oe=oe.fog,qe=ve.isMeshStandardMaterial?oe.environment:null,Je=M===null?y.outputColorSpace:M.isXRRenderTarget===!0?M.texture.colorSpace:Ws,je=(ve.isMeshStandardMaterial?ue:T).get(ve.envMap||qe),dt=ve.vertexColors===!0&&!!ye.attributes.color&&ye.attributes.color.itemSize===4,xt=!!ye.attributes.tangent&&(!!ve.normalMap||ve.anisotropy>0),Qe=!!ye.morphAttributes.position,At=!!ye.morphAttributes.normal,Bt=!!ye.morphAttributes.color,Vt=Ji;ve.toneMapped&&(M===null||M.isXRRenderTarget===!0)&&(Vt=y.toneMapping);let zn=ye.morphAttributes.position||ye.morphAttributes.normal||ye.morphAttributes.color,Lt=zn!==void 0?zn.length:0,et=ze.get(ve),rs=p.state.lights;if(B===!0&&(de===!0||L!==b)){let mi=L===b&&ve.id===d;P.setState(ve,L,mi)}let Dt=!1;ve.version===et.__version?(et.needsLights&&et.lightsStateVersion!==rs.state.version||et.outputColorSpace!==Je||le.isBatchedMesh&&et.batching===!1||!le.isBatchedMesh&&et.batching===!0||le.isBatchedMesh&&et.batchingColor===!0&&le.colorTexture===null||le.isBatchedMesh&&et.batchingColor===!1&&le.colorTexture!==null||le.isInstancedMesh&&et.instancing===!1||!le.isInstancedMesh&&et.instancing===!0||le.isSkinnedMesh&&et.skinning===!1||!le.isSkinnedMesh&&et.skinning===!0||le.isInstancedMesh&&et.instancingColor===!0&&le.instanceColor===null||le.isInstancedMesh&&et.instancingColor===!1&&le.instanceColor!==null||le.isInstancedMesh&&et.instancingMorph===!0&&le.morphTexture===null||le.isInstancedMesh&&et.instancingMorph===!1&&le.morphTexture!==null||et.envMap!==je||ve.fog===!0&&et.fog!==Oe||et.numClippingPlanes!==void 0&&(et.numClippingPlanes!==P.numPlanes||et.numIntersection!==P.numIntersection)||et.vertexAlphas!==dt||et.vertexTangents!==xt||et.morphTargets!==Qe||et.morphNormals!==At||et.morphColors!==Bt||et.toneMapping!==Vt||et.morphTargetsCount!==Lt)&&(Dt=!0):(Dt=!0,et.__version=ve.version);let Ti=et.currentProgram;Dt===!0&&(Ti=Ua(ve,oe,le));let Dr=!1,jn=!1,Bo=!1,Wt=Ti.getUniforms(),qi=et.uniforms;if(Ie.useProgram(Ti.program)&&(Dr=!0,jn=!0,Bo=!0),ve.id!==d&&(d=ve.id,jn=!0),Dr||b!==L){Ie.buffers.depth.getReversed()?(xe.copy(L.projectionMatrix),Jg(xe),jg(xe),Wt.setValue(U,"projectionMatrix",xe)):Wt.setValue(U,"projectionMatrix",L.projectionMatrix),Wt.setValue(U,"viewMatrix",L.matrixWorldInverse);let Rs=Wt.map.cameraPosition;Rs!==void 0&&Rs.setValue(U,Y.setFromMatrixPosition(L.matrixWorld)),Se.logarithmicDepthBuffer&&Wt.setValue(U,"logDepthBufFC",2/(Math.log(L.far+1)/Math.LN2)),(ve.isMeshPhongMaterial||ve.isMeshToonMaterial||ve.isMeshLambertMaterial||ve.isMeshBasicMaterial||ve.isMeshStandardMaterial||ve.isShaderMaterial)&&Wt.setValue(U,"isOrthographic",L.isOrthographicCamera===!0),b!==L&&(b=L,jn=!0,Bo=!0)}if(le.isSkinnedMesh){Wt.setOptional(U,le,"bindMatrix"),Wt.setOptional(U,le,"bindMatrixInverse");let mi=le.skeleton;mi&&(mi.boneTexture===null&&mi.computeBoneTexture(),Wt.setValue(U,"boneTexture",mi.boneTexture,O))}le.isBatchedMesh&&(Wt.setOptional(U,le,"batchingTexture"),Wt.setValue(U,"batchingTexture",le._matricesTexture,O),Wt.setOptional(U,le,"batchingIdTexture"),Wt.setValue(U,"batchingIdTexture",le._indirectTexture,O),Wt.setOptional(U,le,"batchingColorTexture"),le._colorsTexture!==null&&Wt.setValue(U,"batchingColorTexture",le._colorsTexture,O));let zo=ye.morphAttributes;if((zo.position!==void 0||zo.normal!==void 0||zo.color!==void 0)&&j.update(le,ye,Ti),(jn||et.receiveShadow!==le.receiveShadow)&&(et.receiveShadow=le.receiveShadow,Wt.setValue(U,"receiveShadow",le.receiveShadow)),ve.isMeshGouraudMaterial&&ve.envMap!==null&&(qi.envMap.value=je,qi.flipEnvMap.value=je.isCubeTexture&&je.isRenderTargetTexture===!1?-1:1),ve.isMeshStandardMaterial&&ve.envMap===null&&oe.environment!==null&&(qi.envMapIntensity.value=oe.environmentIntensity),jn&&(Wt.setValue(U,"toneMappingExposure",y.toneMappingExposure),et.needsLights&&Bm(qi,Bo),Oe&&ve.fog===!0&&v.refreshFogUniforms(qi,Oe),v.refreshMaterialUniforms(qi,ve,ne,he,p.state.transmissionRenderTarget[L.id]),so.upload(U,Gu(et),qi,O)),ve.isShaderMaterial&&ve.uniformsNeedUpdate===!0&&(so.upload(U,Gu(et),qi,O),ve.uniformsNeedUpdate=!1),ve.isSpriteMaterial&&Wt.setValue(U,"center",le.center),Wt.setValue(U,"modelViewMatrix",le.modelViewMatrix),Wt.setValue(U,"normalMatrix",le.normalMatrix),Wt.setValue(U,"modelMatrix",le.matrixWorld),ve.isShaderMaterial||ve.isRawShaderMaterial){let mi=ve.uniformsGroups;for(let Rs=0,Cs=mi.length;Rs<Cs;Rs++){let Xu=mi[Rs];q.update(Xu,Ti),q.bind(Xu,Ti)}}return Ti}function Bm(L,oe){L.ambientLightColor.needsUpdate=oe,L.lightProbe.needsUpdate=oe,L.directionalLights.needsUpdate=oe,L.directionalLightShadows.needsUpdate=oe,L.pointLights.needsUpdate=oe,L.pointLightShadows.needsUpdate=oe,L.spotLights.needsUpdate=oe,L.spotLightShadows.needsUpdate=oe,L.rectAreaLights.needsUpdate=oe,L.hemisphereLights.needsUpdate=oe}function zm(L){return L.isMeshLambertMaterial||L.isMeshToonMaterial||L.isMeshPhongMaterial||L.isMeshStandardMaterial||L.isShadowMaterial||L.isShaderMaterial&&L.lights===!0}this.getActiveCubeFace=function(){return R},this.getActiveMipmapLevel=function(){return I},this.getRenderTarget=function(){return M},this.setRenderTargetTextures=function(L,oe,ye){ze.get(L.texture).__webglTexture=oe,ze.get(L.depthTexture).__webglTexture=ye;let ve=ze.get(L);ve.__hasExternalTextures=!0,ve.__autoAllocateDepthBuffer=ye===void 0,ve.__autoAllocateDepthBuffer||ee.has("WEBGL_multisampled_render_to_texture")===!0&&(console.warn("THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided"),ve.__useRenderToTexture=!1)},this.setRenderTargetFramebuffer=function(L,oe){let ye=ze.get(L);ye.__webglFramebuffer=oe,ye.__useDefaultFramebuffer=oe===void 0},this.setRenderTarget=function(L,oe=0,ye=0){M=L,R=oe,I=ye;let ve=!0,le=null,Oe=!1,qe=!1;if(L){let je=ze.get(L);if(je.__useDefaultFramebuffer!==void 0)Ie.bindFramebuffer(U.FRAMEBUFFER,null),ve=!1;else if(je.__webglFramebuffer===void 0)O.setupRenderTarget(L);else if(je.__hasExternalTextures)O.rebindTextures(L,ze.get(L.texture).__webglTexture,ze.get(L.depthTexture).__webglTexture);else if(L.depthBuffer){let Qe=L.depthTexture;if(je.__boundDepthTexture!==Qe){if(Qe!==null&&ze.has(Qe)&&(L.width!==Qe.image.width||L.height!==Qe.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");O.setupDepthRenderbuffer(L)}}let dt=L.texture;(dt.isData3DTexture||dt.isDataArrayTexture||dt.isCompressedArrayTexture)&&(qe=!0);let xt=ze.get(L).__webglFramebuffer;L.isWebGLCubeRenderTarget?(Array.isArray(xt[oe])?le=xt[oe][ye]:le=xt[oe],Oe=!0):L.samples>0&&O.useMultisampledRTT(L)===!1?le=ze.get(L).__webglMultisampledFramebuffer:Array.isArray(xt)?le=xt[ye]:le=xt,N.copy(L.viewport),X.copy(L.scissor),J=L.scissorTest}else N.copy(C).multiplyScalar(ne).floor(),X.copy($).multiplyScalar(ne).floor(),J=te;if(Ie.bindFramebuffer(U.FRAMEBUFFER,le)&&ve&&Ie.drawBuffers(L,le),Ie.viewport(N),Ie.scissor(X),Ie.setScissorTest(J),Oe){let je=ze.get(L.texture);U.framebufferTexture2D(U.FRAMEBUFFER,U.COLOR_ATTACHMENT0,U.TEXTURE_CUBE_MAP_POSITIVE_X+oe,je.__webglTexture,ye)}else if(qe){let je=ze.get(L.texture),dt=oe||0;U.framebufferTextureLayer(U.FRAMEBUFFER,U.COLOR_ATTACHMENT0,je.__webglTexture,ye||0,dt)}d=-1},this.readRenderTargetPixels=function(L,oe,ye,ve,le,Oe,qe){if(!(L&&L.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Je=ze.get(L).__webglFramebuffer;if(L.isWebGLCubeRenderTarget&&qe!==void 0&&(Je=Je[qe]),Je){Ie.bindFramebuffer(U.FRAMEBUFFER,Je);try{let je=L.texture,dt=je.format,xt=je.type;if(!Se.textureFormatReadable(dt)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!Se.textureTypeReadable(xt)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}oe>=0&&oe<=L.width-ve&&ye>=0&&ye<=L.height-le&&U.readPixels(oe,ye,ve,le,ke.convert(dt),ke.convert(xt),Oe)}finally{let je=M!==null?ze.get(M).__webglFramebuffer:null;Ie.bindFramebuffer(U.FRAMEBUFFER,je)}}},this.readRenderTargetPixelsAsync=async function(L,oe,ye,ve,le,Oe,qe){if(!(L&&L.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Je=ze.get(L).__webglFramebuffer;if(L.isWebGLCubeRenderTarget&&qe!==void 0&&(Je=Je[qe]),Je){let je=L.texture,dt=je.format,xt=je.type;if(!Se.textureFormatReadable(dt))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!Se.textureTypeReadable(xt))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");if(oe>=0&&oe<=L.width-ve&&ye>=0&&ye<=L.height-le){Ie.bindFramebuffer(U.FRAMEBUFFER,Je);let Qe=U.createBuffer();U.bindBuffer(U.PIXEL_PACK_BUFFER,Qe),U.bufferData(U.PIXEL_PACK_BUFFER,Oe.byteLength,U.STREAM_READ),U.readPixels(oe,ye,ve,le,ke.convert(dt),ke.convert(xt),0);let At=M!==null?ze.get(M).__webglFramebuffer:null;Ie.bindFramebuffer(U.FRAMEBUFFER,At);let Bt=U.fenceSync(U.SYNC_GPU_COMMANDS_COMPLETE,0);return U.flush(),await Kg(U,Bt,4),U.bindBuffer(U.PIXEL_PACK_BUFFER,Qe),U.getBufferSubData(U.PIXEL_PACK_BUFFER,0,Oe),U.deleteBuffer(Qe),U.deleteSync(Bt),Oe}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")}},this.copyFramebufferToTexture=function(L,oe=null,ye=0){L.isTexture!==!0&&(na("WebGLRenderer: copyFramebufferToTexture function signature has changed."),oe=arguments[0]||null,L=arguments[1]);let ve=Math.pow(2,-ye),le=Math.floor(L.image.width*ve),Oe=Math.floor(L.image.height*ve),qe=oe!==null?oe.x:0,Je=oe!==null?oe.y:0;O.setTexture2D(L,0),U.copyTexSubImage2D(U.TEXTURE_2D,ye,0,0,qe,Je,le,Oe),Ie.unbindTexture()},this.copyTextureToTexture=function(L,oe,ye=null,ve=null,le=0){L.isTexture!==!0&&(na("WebGLRenderer: copyTextureToTexture function signature has changed."),ve=arguments[0]||null,L=arguments[1],oe=arguments[2],le=arguments[3]||0,ye=null);let Oe,qe,Je,je,dt,xt,Qe,At,Bt,Vt=L.isCompressedTexture?L.mipmaps[le]:L.image;ye!==null?(Oe=ye.max.x-ye.min.x,qe=ye.max.y-ye.min.y,Je=ye.isBox3?ye.max.z-ye.min.z:1,je=ye.min.x,dt=ye.min.y,xt=ye.isBox3?ye.min.z:0):(Oe=Vt.width,qe=Vt.height,Je=Vt.depth||1,je=0,dt=0,xt=0),ve!==null?(Qe=ve.x,At=ve.y,Bt=ve.z):(Qe=0,At=0,Bt=0);let zn=ke.convert(oe.format),Lt=ke.convert(oe.type),et;oe.isData3DTexture?(O.setTexture3D(oe,0),et=U.TEXTURE_3D):oe.isDataArrayTexture||oe.isCompressedArrayTexture?(O.setTexture2DArray(oe,0),et=U.TEXTURE_2D_ARRAY):(O.setTexture2D(oe,0),et=U.TEXTURE_2D),U.pixelStorei(U.UNPACK_FLIP_Y_WEBGL,oe.flipY),U.pixelStorei(U.UNPACK_PREMULTIPLY_ALPHA_WEBGL,oe.premultiplyAlpha),U.pixelStorei(U.UNPACK_ALIGNMENT,oe.unpackAlignment);let rs=U.getParameter(U.UNPACK_ROW_LENGTH),Dt=U.getParameter(U.UNPACK_IMAGE_HEIGHT),Ti=U.getParameter(U.UNPACK_SKIP_PIXELS),Dr=U.getParameter(U.UNPACK_SKIP_ROWS),jn=U.getParameter(U.UNPACK_SKIP_IMAGES);U.pixelStorei(U.UNPACK_ROW_LENGTH,Vt.width),U.pixelStorei(U.UNPACK_IMAGE_HEIGHT,Vt.height),U.pixelStorei(U.UNPACK_SKIP_PIXELS,je),U.pixelStorei(U.UNPACK_SKIP_ROWS,dt),U.pixelStorei(U.UNPACK_SKIP_IMAGES,xt);let Bo=L.isDataArrayTexture||L.isData3DTexture,Wt=oe.isDataArrayTexture||oe.isData3DTexture;if(L.isRenderTargetTexture||L.isDepthTexture){let qi=ze.get(L),zo=ze.get(oe),mi=ze.get(qi.__renderTarget),Rs=ze.get(zo.__renderTarget);Ie.bindFramebuffer(U.READ_FRAMEBUFFER,mi.__webglFramebuffer),Ie.bindFramebuffer(U.DRAW_FRAMEBUFFER,Rs.__webglFramebuffer);for(let Cs=0;Cs<Je;Cs++)Bo&&U.framebufferTextureLayer(U.READ_FRAMEBUFFER,U.COLOR_ATTACHMENT0,ze.get(L).__webglTexture,le,xt+Cs),L.isDepthTexture?(Wt&&U.framebufferTextureLayer(U.DRAW_FRAMEBUFFER,U.COLOR_ATTACHMENT0,ze.get(oe).__webglTexture,le,Bt+Cs),U.blitFramebuffer(je,dt,Oe,qe,Qe,At,Oe,qe,U.DEPTH_BUFFER_BIT,U.NEAREST)):Wt?U.copyTexSubImage3D(et,le,Qe,At,Bt+Cs,je,dt,Oe,qe):U.copyTexSubImage2D(et,le,Qe,At,Bt+Cs,je,dt,Oe,qe);Ie.bindFramebuffer(U.READ_FRAMEBUFFER,null),Ie.bindFramebuffer(U.DRAW_FRAMEBUFFER,null)}else Wt?L.isDataTexture||L.isData3DTexture?U.texSubImage3D(et,le,Qe,At,Bt,Oe,qe,Je,zn,Lt,Vt.data):oe.isCompressedArrayTexture?U.compressedTexSubImage3D(et,le,Qe,At,Bt,Oe,qe,Je,zn,Vt.data):U.texSubImage3D(et,le,Qe,At,Bt,Oe,qe,Je,zn,Lt,Vt):L.isDataTexture?U.texSubImage2D(U.TEXTURE_2D,le,Qe,At,Oe,qe,zn,Lt,Vt.data):L.isCompressedTexture?U.compressedTexSubImage2D(U.TEXTURE_2D,le,Qe,At,Vt.width,Vt.height,zn,Vt.data):U.texSubImage2D(U.TEXTURE_2D,le,Qe,At,Oe,qe,zn,Lt,Vt);U.pixelStorei(U.UNPACK_ROW_LENGTH,rs),U.pixelStorei(U.UNPACK_IMAGE_HEIGHT,Dt),U.pixelStorei(U.UNPACK_SKIP_PIXELS,Ti),U.pixelStorei(U.UNPACK_SKIP_ROWS,Dr),U.pixelStorei(U.UNPACK_SKIP_IMAGES,jn),le===0&&oe.generateMipmaps&&U.generateMipmap(et),Ie.unbindTexture()},this.copyTextureToTexture3D=function(L,oe,ye=null,ve=null,le=0){return L.isTexture!==!0&&(na("WebGLRenderer: copyTextureToTexture3D function signature has changed."),ye=arguments[0]||null,ve=arguments[1]||null,L=arguments[2],oe=arguments[3],le=arguments[4]||0),na('WebGLRenderer: copyTextureToTexture3D function has been deprecated. Use "copyTextureToTexture" instead.'),this.copyTextureToTexture(L,oe,ye,ve,le)},this.initRenderTarget=function(L){ze.get(L).__webglFramebuffer===void 0&&O.setupRenderTarget(L)},this.initTexture=function(L){L.isCubeTexture?O.setTextureCube(L,0):L.isData3DTexture?O.setTexture3D(L,0):L.isDataArrayTexture||L.isCompressedArrayTexture?O.setTexture2DArray(L,0):O.setTexture2D(L,0),Ie.unbindTexture()},this.resetState=function(){R=0,I=0,M=null,Ie.reset(),Ue.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return gs}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let n=this.getContext();n.drawingBufferColorspace=St._getDrawingBufferColorSpace(e),n.unpackColorSpace=St._getUnpackColorSpace()}};var kl=class t{constructor(e,n=1,i=1e3){this.isFog=!0,this.name="",this.color=new We(e),this.near=n,this.far=i}clone(){return new t(this.color,this.near,this.far)}toJSON(){return{type:"Fog",name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},Il=class extends Cn{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new yn,this.environmentIntensity=1,this.environmentRotation=new yn,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,n){return super.copy(e,n),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let n=super.toJSON(e);return this.fog!==null&&(n.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(n.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(n.object.backgroundIntensity=this.backgroundIntensity),n.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(n.object.environmentIntensity=this.environmentIntensity),n.object.environmentRotation=this.environmentRotation.toArray(),n}};var Tf=class extends qn{constructor(e=null,n=1,i=1,s,r,o,a,l,c=ri,h=ri,f,u){super(null,o,a,l,c,h,s,r,f,u),this.isDataTexture=!0,this.image={data:e,width:n,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Pl=class extends Ht{constructor(e,n,i,s=1){super(e,n,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=s}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Qr=new Mt,d0=new Mt,cl=[],p0=new vs,q_=new Mt,Qo=new Ct,ea=new zs,Vs=class extends Ct{constructor(e,n,i){super(e,n),this.isInstancedMesh=!0,this.instanceMatrix=new Pl(new Float32Array(i*16),16),this.instanceColor=null,this.morphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let s=0;s<i;s++)this.setMatrixAt(s,q_)}computeBoundingBox(){let e=this.geometry,n=this.count;this.boundingBox===null&&(this.boundingBox=new vs),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<n;i++)this.getMatrixAt(i,Qr),p0.copy(e.boundingBox).applyMatrix4(Qr),this.boundingBox.union(p0)}computeBoundingSphere(){let e=this.geometry,n=this.count;this.boundingSphere===null&&(this.boundingSphere=new zs),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<n;i++)this.getMatrixAt(i,Qr),ea.copy(e.boundingSphere).applyMatrix4(Qr),this.boundingSphere.union(ea)}copy(e,n){return super.copy(e,n),this.instanceMatrix.copy(e.instanceMatrix),e.morphTexture!==null&&(this.morphTexture=e.morphTexture.clone()),e.instanceColor!==null&&(this.instanceColor=e.instanceColor.clone()),this.count=e.count,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}getColorAt(e,n){n.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,n){n.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,n){let i=n.morphTargetInfluences,s=this.morphTexture.source.data.data,r=i.length+1,o=e*r+1;for(let a=0;a<i.length;a++)i[a]=s[o+a]}raycast(e,n){let i=this.matrixWorld,s=this.count;if(Qo.geometry=this.geometry,Qo.material=this.material,Qo.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),ea.copy(this.boundingSphere),ea.applyMatrix4(i),e.ray.intersectsSphere(ea)!==!1))for(let r=0;r<s;r++){this.getMatrixAt(r,Qr),d0.multiplyMatrices(i,Qr),Qo.matrixWorld=d0,Qo.raycast(e,cl);for(let o=0,a=cl.length;o<a;o++){let l=cl[o];l.instanceId=r,l.object=this,n.push(l)}cl.length=0}}setColorAt(e,n){this.instanceColor===null&&(this.instanceColor=new Pl(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),n.toArray(this.instanceColor.array,e*3)}setMatrixAt(e,n){n.toArray(this.instanceMatrix.array,e*16)}setMorphAt(e,n){let i=n.morphTargetInfluences,s=i.length+1;this.morphTexture===null&&(this.morphTexture=new Tf(new Float32Array(s*this.count),s,this.count,Xf,Zi));let r=this.morphTexture.source.data.data,o=0;for(let c=0;c<i.length;c++)o+=i[c];let a=this.geometry.morphTargetsRelative?1:1-o,l=s*e;r[l]=a,r.set(i,l+1)}updateMorphTargets(){}dispose(){return this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null),this}};var Ef=class extends _s{static get type(){return"PointsMaterial"}constructor(e){super(),this.isPointsMaterial=!0,this.color=new We(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},m0=new Mt,Af=new wl,hl=new zs,fl=new Q,mo=class extends Cn{constructor(e=new kt,n=new Ef){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=n,this.updateMorphTargets()}copy(e,n){return super.copy(e,n),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,n){let i=this.geometry,s=this.matrixWorld,r=e.params.Points.threshold,o=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),hl.copy(i.boundingSphere),hl.applyMatrix4(s),hl.radius+=r,e.ray.intersectsSphere(hl)===!1)return;m0.copy(s).invert(),Af.copy(e.ray).applyMatrix4(m0);let a=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=a*a,c=i.index,f=i.attributes.position;if(c!==null){let u=Math.max(0,o.start),m=Math.min(c.count,o.start+o.count);for(let x=u,_=m;x<_;x++){let g=c.getX(x);fl.fromBufferAttribute(f,g),g0(fl,g,l,s,e,n,this)}}else{let u=Math.max(0,o.start),m=Math.min(f.count,o.start+o.count);for(let x=u,_=m;x<_;x++)fl.fromBufferAttribute(f,x),g0(fl,x,l,s,e,n,this)}}updateMorphTargets(){let n=this.geometry.morphAttributes,i=Object.keys(n);if(i.length>0){let s=n[i[0]];if(s!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,o=s.length;r<o;r++){let a=s[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=r}}}}};function g0(t,e,n,i,s,r,o){let a=Af.distanceSqToPoint(t);if(a<n){let l=new Q;Af.closestPointToPoint(t,l),l.applyMatrix4(i);let c=s.ray.origin.distanceTo(l);if(c<s.near||c>s.far)return;r.push({distance:c,distanceToRay:Math.sqrt(a),point:l,index:e,face:null,faceIndex:null,barycoord:null,object:o})}}var br=class extends qn{constructor(e,n,i,s,r,o,a,l,c){super(e,n,i,s,r,o,a,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var Ll=class t extends kt{constructor(e=1,n=32,i=0,s=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:n,thetaStart:i,thetaLength:s},n=Math.max(3,n);let r=[],o=[],a=[],l=[],c=new Q,h=new tt;o.push(0,0,0),a.push(0,0,1),l.push(.5,.5);for(let f=0,u=3;f<=n;f++,u+=3){let m=i+f/n*s;c.x=e*Math.cos(m),c.y=e*Math.sin(m),o.push(c.x,c.y,c.z),a.push(0,0,1),h.x=(o[u]/e+1)/2,h.y=(o[u+1]/e+1)/2,l.push(h.x,h.y)}for(let f=1;f<=n;f++)r.push(f,f+1,0);this.setIndex(r),this.setAttribute("position",new it(o,3)),this.setAttribute("normal",new it(a,3)),this.setAttribute("uv",new it(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.radius,e.segments,e.thetaStart,e.thetaLength)}},Mr=class t extends kt{constructor(e=1,n=1,i=1,s=32,r=1,o=!1,a=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:n,height:i,radialSegments:s,heightSegments:r,openEnded:o,thetaStart:a,thetaLength:l};let c=this;s=Math.floor(s),r=Math.floor(r);let h=[],f=[],u=[],m=[],x=0,_=[],g=i/2,p=0;S(),o===!1&&(e>0&&A(!0),n>0&&A(!1)),this.setIndex(h),this.setAttribute("position",new it(f,3)),this.setAttribute("normal",new it(u,3)),this.setAttribute("uv",new it(m,2));function S(){let y=new Q,k=new Q,R=0,I=(n-e)/i;for(let M=0;M<=r;M++){let d=[],b=M/r,N=b*(n-e)+e;for(let X=0;X<=s;X++){let J=X/s,ie=J*l+a,ae=Math.sin(ie),V=Math.cos(ie);k.x=N*ae,k.y=-b*i+g,k.z=N*V,f.push(k.x,k.y,k.z),y.set(ae,I,V).normalize(),u.push(y.x,y.y,y.z),m.push(J,1-b),d.push(x++)}_.push(d)}for(let M=0;M<s;M++)for(let d=0;d<r;d++){let b=_[d][M],N=_[d+1][M],X=_[d+1][M+1],J=_[d][M+1];(e>0||d!==0)&&(h.push(b,N,J),R+=3),(n>0||d!==r-1)&&(h.push(N,X,J),R+=3)}c.addGroup(p,R,0),p+=R}function A(y){let k=x,R=new tt,I=new Q,M=0,d=y===!0?e:n,b=y===!0?1:-1;for(let X=1;X<=s;X++)f.push(0,g*b,0),u.push(0,b,0),m.push(.5,.5),x++;let N=x;for(let X=0;X<=s;X++){let ie=X/s*l+a,ae=Math.cos(ie),V=Math.sin(ie);I.x=d*V,I.y=g*b,I.z=d*ae,f.push(I.x,I.y,I.z),u.push(0,b,0),R.x=ae*.5+.5,R.y=V*.5*b+.5,m.push(R.x,R.y),x++}for(let X=0;X<s;X++){let J=k+X,ie=N+X;y===!0?h.push(ie,ie+1,J):h.push(ie+1,ie,J),M+=3}c.addGroup(p,M,y===!0?1:2),p+=M}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},aa=class t extends Mr{constructor(e=1,n=1,i=32,s=1,r=!1,o=0,a=Math.PI*2){super(0,e,n,i,s,r,o,a),this.type="ConeGeometry",this.parameters={radius:e,height:n,radialSegments:i,heightSegments:s,openEnded:r,thetaStart:o,thetaLength:a}}static fromJSON(e){return new t(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Rf=class t extends kt{constructor(e=[],n=[],i=1,s=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:n,radius:i,detail:s};let r=[],o=[];a(s),c(i),h(),this.setAttribute("position",new it(r,3)),this.setAttribute("normal",new it(r.slice(),3)),this.setAttribute("uv",new it(o,2)),s===0?this.computeVertexNormals():this.normalizeNormals();function a(S){let A=new Q,y=new Q,k=new Q;for(let R=0;R<n.length;R+=3)m(n[R+0],A),m(n[R+1],y),m(n[R+2],k),l(A,y,k,S)}function l(S,A,y,k){let R=k+1,I=[];for(let M=0;M<=R;M++){I[M]=[];let d=S.clone().lerp(y,M/R),b=A.clone().lerp(y,M/R),N=R-M;for(let X=0;X<=N;X++)X===0&&M===R?I[M][X]=d:I[M][X]=d.clone().lerp(b,X/N)}for(let M=0;M<R;M++)for(let d=0;d<2*(R-M)-1;d++){let b=Math.floor(d/2);d%2===0?(u(I[M][b+1]),u(I[M+1][b]),u(I[M][b])):(u(I[M][b+1]),u(I[M+1][b+1]),u(I[M+1][b]))}}function c(S){let A=new Q;for(let y=0;y<r.length;y+=3)A.x=r[y+0],A.y=r[y+1],A.z=r[y+2],A.normalize().multiplyScalar(S),r[y+0]=A.x,r[y+1]=A.y,r[y+2]=A.z}function h(){let S=new Q;for(let A=0;A<r.length;A+=3){S.x=r[A+0],S.y=r[A+1],S.z=r[A+2];let y=g(S)/2/Math.PI+.5,k=p(S)/Math.PI+.5;o.push(y,1-k)}x(),f()}function f(){for(let S=0;S<o.length;S+=6){let A=o[S+0],y=o[S+2],k=o[S+4],R=Math.max(A,y,k),I=Math.min(A,y,k);R>.9&&I<.1&&(A<.2&&(o[S+0]+=1),y<.2&&(o[S+2]+=1),k<.2&&(o[S+4]+=1))}}function u(S){r.push(S.x,S.y,S.z)}function m(S,A){let y=S*3;A.x=e[y+0],A.y=e[y+1],A.z=e[y+2]}function x(){let S=new Q,A=new Q,y=new Q,k=new Q,R=new tt,I=new tt,M=new tt;for(let d=0,b=0;d<r.length;d+=9,b+=6){S.set(r[d+0],r[d+1],r[d+2]),A.set(r[d+3],r[d+4],r[d+5]),y.set(r[d+6],r[d+7],r[d+8]),R.set(o[b+0],o[b+1]),I.set(o[b+2],o[b+3]),M.set(o[b+4],o[b+5]),k.copy(S).add(A).add(y).divideScalar(3);let N=g(k);_(R,b+0,S,N),_(I,b+2,A,N),_(M,b+4,y,N)}}function _(S,A,y,k){k<0&&S.x===1&&(o[A]=S.x-1),y.x===0&&y.z===0&&(o[A]=k/2/Math.PI+.5)}function g(S){return Math.atan2(S.z,-S.x)}function p(S){return Math.atan2(-S.y,Math.sqrt(S.x*S.x+S.z*S.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.vertices,e.indices,e.radius,e.details)}};var la=class t extends Rf{constructor(e=1,n=0){let i=(1+Math.sqrt(5))/2,s=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],r=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(s,r,e,n),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:n}}static fromJSON(e){return new t(e.radius,e.detail)}};var Dl=class t extends kt{constructor(e=.5,n=1,i=32,s=1,r=0,o=Math.PI*2){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:n,thetaSegments:i,phiSegments:s,thetaStart:r,thetaLength:o},i=Math.max(3,i),s=Math.max(1,s);let a=[],l=[],c=[],h=[],f=e,u=(n-e)/s,m=new Q,x=new tt;for(let _=0;_<=s;_++){for(let g=0;g<=i;g++){let p=r+g/i*o;m.x=f*Math.cos(p),m.y=f*Math.sin(p),l.push(m.x,m.y,m.z),c.push(0,0,1),x.x=(m.x/n+1)/2,x.y=(m.y/n+1)/2,h.push(x.x,x.y)}f+=u}for(let _=0;_<s;_++){let g=_*(i+1);for(let p=0;p<i;p++){let S=p+g,A=S,y=S+i+1,k=S+i+2,R=S+1;a.push(A,y,R),a.push(y,k,R)}}this.setIndex(a),this.setAttribute("position",new it(l,3)),this.setAttribute("normal",new it(c,3)),this.setAttribute("uv",new it(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}};var Ul=class t extends kt{constructor(e=1,n=32,i=16,s=0,r=Math.PI*2,o=0,a=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:n,heightSegments:i,phiStart:s,phiLength:r,thetaStart:o,thetaLength:a},n=Math.max(3,Math.floor(n)),i=Math.max(2,Math.floor(i));let l=Math.min(o+a,Math.PI),c=0,h=[],f=new Q,u=new Q,m=[],x=[],_=[],g=[];for(let p=0;p<=i;p++){let S=[],A=p/i,y=0;p===0&&o===0?y=.5/n:p===i&&l===Math.PI&&(y=-.5/n);for(let k=0;k<=n;k++){let R=k/n;f.x=-e*Math.cos(s+R*r)*Math.sin(o+A*a),f.y=e*Math.cos(o+A*a),f.z=e*Math.sin(s+R*r)*Math.sin(o+A*a),x.push(f.x,f.y,f.z),u.copy(f).normalize(),_.push(u.x,u.y,u.z),g.push(R+y,1-A),S.push(c++)}h.push(S)}for(let p=0;p<i;p++)for(let S=0;S<n;S++){let A=h[p][S+1],y=h[p][S],k=h[p+1][S],R=h[p+1][S+1];(p!==0||o>0)&&m.push(A,y,R),(p!==i-1||l<Math.PI)&&m.push(y,k,R)}this.setIndex(m),this.setAttribute("position",new it(x,3)),this.setAttribute("normal",new it(_,3)),this.setAttribute("uv",new it(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var Nl=class t extends kt{constructor(e=1,n=.4,i=12,s=48,r=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:n,radialSegments:i,tubularSegments:s,arc:r},i=Math.floor(i),s=Math.floor(s);let o=[],a=[],l=[],c=[],h=new Q,f=new Q,u=new Q;for(let m=0;m<=i;m++)for(let x=0;x<=s;x++){let _=x/s*r,g=m/i*Math.PI*2;f.x=(e+n*Math.cos(g))*Math.cos(_),f.y=(e+n*Math.cos(g))*Math.sin(_),f.z=n*Math.sin(g),a.push(f.x,f.y,f.z),h.x=e*Math.cos(_),h.y=e*Math.sin(_),u.subVectors(f,h).normalize(),l.push(u.x,u.y,u.z),c.push(x/s),c.push(m/i)}for(let m=1;m<=i;m++)for(let x=1;x<=s;x++){let _=(s+1)*m+x-1,g=(s+1)*(m-1)+x-1,p=(s+1)*(m-1)+x,S=(s+1)*m+x;o.push(_,g,S),o.push(g,p,S)}this.setIndex(o),this.setAttribute("position",new it(a,3)),this.setAttribute("normal",new it(l,3)),this.setAttribute("uv",new it(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new t(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}};var Fl=class extends _s{static get type(){return"MeshPhongMaterial"}constructor(e){super(),this.isMeshPhongMaterial=!0,this.color=new We(16777215),this.specular=new We(1118481),this.shininess=30,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new We(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Kf,this.normalScale=new tt(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new yn,this.combine=Wl,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.specular.copy(e.specular),this.shininess=e.shininess,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var Fn=class extends _s{static get type(){return"MeshLambertMaterial"}constructor(e){super(),this.isMeshLambertMaterial=!0,this.color=new We(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new We(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Kf,this.normalScale=new tt(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new yn,this.combine=Wl,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};function ul(t,e,n){return!t||!n&&t.constructor===e?t:typeof e.BYTES_PER_ELEMENT=="number"?new e(t):Array.prototype.slice.call(t)}function X_(t){return ArrayBuffer.isView(t)&&!(t instanceof DataView)}var go=class{constructor(e,n,i,s){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=s!==void 0?s:new n.constructor(i),this.sampleValues=n,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(e){let n=this.parameterPositions,i=this._cachedIndex,s=n[i],r=n[i-1];n:{e:{let o;t:{i:if(!(e<s)){for(let a=i+2;;){if(s===void 0){if(e<r)break i;return i=n.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===a)break;if(r=s,s=n[++i],e<s)break e}o=n.length;break t}if(!(e>=r)){let a=n[1];e<a&&(i=2,r=a);for(let l=i-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(s=r,r=n[--i-1],e>=r)break e}o=i,i=0;break t}break n}for(;i<o;){let a=i+o>>>1;e<n[a]?o=a:i=a+1}if(s=n[i],r=n[i-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(s===void 0)return i=n.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,r,s)}return this.interpolate_(i,r,e,s)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let n=this.resultBuffer,i=this.sampleValues,s=this.valueSize,r=e*s;for(let o=0;o!==s;++o)n[o]=i[r+o];return n}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},Cf=class extends go{constructor(e,n,i,s){super(e,n,i,s),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:xd,endingEnd:xd}}intervalChanged_(e,n,i){let s=this.parameterPositions,r=e-2,o=e+1,a=s[r],l=s[o];if(a===void 0)switch(this.getSettings_().endingStart){case yd:r=e,a=2*n-i;break;case vd:r=s.length-2,a=n+s[r]-s[r+1];break;default:r=e,a=i}if(l===void 0)switch(this.getSettings_().endingEnd){case yd:o=e,l=2*i-n;break;case vd:o=1,l=i+s[1]-s[0];break;default:o=e-1,l=n}let c=(i-n)*.5,h=this.valueSize;this._weightPrev=c/(n-a),this._weightNext=c/(l-i),this._offsetPrev=r*h,this._offsetNext=o*h}interpolate_(e,n,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=this._offsetPrev,f=this._offsetNext,u=this._weightPrev,m=this._weightNext,x=(i-n)/(s-n),_=x*x,g=_*x,p=-u*g+2*u*_-u*x,S=(1+u)*g+(-1.5-2*u)*_+(-.5+u)*x+1,A=(-1-m)*g+(1.5+m)*_+.5*x,y=m*g-m*_;for(let k=0;k!==a;++k)r[k]=p*o[h+k]+S*o[c+k]+A*o[l+k]+y*o[f+k];return r}},kf=class extends go{constructor(e,n,i,s){super(e,n,i,s)}interpolate_(e,n,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=e*a,c=l-a,h=(i-n)/(s-n),f=1-h;for(let u=0;u!==a;++u)r[u]=o[c+u]*f+o[l+u]*h;return r}},If=class extends go{constructor(e,n,i,s){super(e,n,i,s)}interpolate_(e){return this.copySampleValue_(e-1)}},Li=class{constructor(e,n,i,s){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(n===void 0||n.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=ul(n,this.TimeBufferType),this.values=ul(i,this.ValueBufferType),this.setInterpolation(s||this.DefaultInterpolation)}static toJSON(e){let n=e.constructor,i;if(n.toJSON!==this.toJSON)i=n.toJSON(e);else{i={name:e.name,times:ul(e.times,Array),values:ul(e.values,Array)};let s=e.getInterpolation();s!==e.DefaultInterpolation&&(i.interpolation=s)}return i.type=e.ValueTypeName,i}InterpolantFactoryMethodDiscrete(e){return new If(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new kf(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Cf(this.times,this.values,this.getValueSize(),e)}setInterpolation(e){let n;switch(e){case yl:n=this.InterpolantFactoryMethodDiscrete;break;case af:n=this.InterpolantFactoryMethodLinear;break;case qc:n=this.InterpolantFactoryMethodSmooth;break}if(n===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return console.warn("THREE.KeyframeTrack:",i),this}return this.createInterpolant=n,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return yl;case this.InterpolantFactoryMethodLinear:return af;case this.InterpolantFactoryMethodSmooth:return qc}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let n=this.times;for(let i=0,s=n.length;i!==s;++i)n[i]+=e}return this}scale(e){if(e!==1){let n=this.times;for(let i=0,s=n.length;i!==s;++i)n[i]*=e}return this}trim(e,n){let i=this.times,s=i.length,r=0,o=s-1;for(;r!==s&&i[r]<e;)++r;for(;o!==-1&&i[o]>n;)--o;if(++o,r!==0||o!==s){r>=o&&(o=Math.max(o,1),r=o-1);let a=this.getValueSize();this.times=i.slice(r,o),this.values=this.values.slice(r*a,o*a)}return this}validate(){let e=!0,n=this.getValueSize();n-Math.floor(n)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),e=!1);let i=this.times,s=this.values,r=i.length;r===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),e=!1);let o=null;for(let a=0;a!==r;a++){let l=i[a];if(typeof l=="number"&&isNaN(l)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,a,l),e=!1;break}if(o!==null&&o>l){console.error("THREE.KeyframeTrack: Out of order keys.",this,a,l,o),e=!1;break}o=l}if(s!==void 0&&X_(s))for(let a=0,l=s.length;a!==l;++a){let c=s[a];if(isNaN(c)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,a,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),n=this.values.slice(),i=this.getValueSize(),s=this.getInterpolation()===qc,r=e.length-1,o=1;for(let a=1;a<r;++a){let l=!1,c=e[a],h=e[a+1];if(c!==h&&(a!==1||c!==e[0]))if(s)l=!0;else{let f=a*i,u=f-i,m=f+i;for(let x=0;x!==i;++x){let _=n[f+x];if(_!==n[u+x]||_!==n[m+x]){l=!0;break}}}if(l){if(a!==o){e[o]=e[a];let f=a*i,u=o*i;for(let m=0;m!==i;++m)n[u+m]=n[f+m]}++o}}if(r>0){e[o]=e[r];for(let a=r*i,l=o*i,c=0;c!==i;++c)n[l+c]=n[a+c];++o}return o!==e.length?(this.times=e.slice(0,o),this.values=n.slice(0,o*i)):(this.times=e,this.values=n),this}clone(){let e=this.times.slice(),n=this.values.slice(),i=this.constructor,s=new i(this.name,e,n);return s.createInterpolant=this.createInterpolant,s}};Li.prototype.TimeBufferType=Float32Array;Li.prototype.ValueBufferType=Float32Array;Li.prototype.DefaultInterpolation=af;var wr=class extends Li{constructor(e,n,i){super(e,n,i)}};wr.prototype.ValueTypeName="bool";wr.prototype.ValueBufferType=Array;wr.prototype.DefaultInterpolation=yl;wr.prototype.InterpolantFactoryMethodLinear=void 0;wr.prototype.InterpolantFactoryMethodSmooth=void 0;var Pf=class extends Li{};Pf.prototype.ValueTypeName="color";var Lf=class extends Li{};Lf.prototype.ValueTypeName="number";var Df=class extends go{constructor(e,n,i,s){super(e,n,i,s)}interpolate_(e,n,i,s){let r=this.resultBuffer,o=this.sampleValues,a=this.valueSize,l=(i-n)/(s-n),c=e*a;for(let h=c+a;c!==h;c+=4)Xn.slerpFlat(r,0,o,c-a,o,c,l);return r}},Ol=class extends Li{InterpolantFactoryMethodLinear(e){return new Df(this.times,this.values,this.getValueSize(),e)}};Ol.prototype.ValueTypeName="quaternion";Ol.prototype.InterpolantFactoryMethodSmooth=void 0;var Sr=class extends Li{constructor(e,n,i){super(e,n,i)}};Sr.prototype.ValueTypeName="string";Sr.prototype.ValueBufferType=Array;Sr.prototype.DefaultInterpolation=yl;Sr.prototype.InterpolantFactoryMethodLinear=void 0;Sr.prototype.InterpolantFactoryMethodSmooth=void 0;var Uf=class extends Li{};Uf.prototype.ValueTypeName="vector";var Nf=class{constructor(e,n,i){let s=this,r=!1,o=0,a=0,l,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=n,this.onError=i,this.itemStart=function(h){a++,r===!1&&s.onStart!==void 0&&s.onStart(h,o,a),r=!0},this.itemEnd=function(h){o++,s.onProgress!==void 0&&s.onProgress(h,o,a),o===a&&(r=!1,s.onLoad!==void 0&&s.onLoad())},this.itemError=function(h){s.onError!==void 0&&s.onError(h)},this.resolveURL=function(h){return l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,f){return c.push(h,f),this},this.removeHandler=function(h){let f=c.indexOf(h);return f!==-1&&c.splice(f,2),this},this.getHandler=function(h){for(let f=0,u=c.length;f<u;f+=2){let m=c[f],x=c[f+1];if(m.global&&(m.lastIndex=0),m.test(h))return x}return null}}},Y_=new Nf,Ff=class{constructor(e){this.manager=e!==void 0?e:Y_,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,n){let i=this;return new Promise(function(s,r){i.load(e,s,n,r)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}};Ff.DEFAULT_MATERIAL_NAME="__DEFAULT";var ca=class extends Cn{constructor(e,n=1){super(),this.isLight=!0,this.type="Light",this.color=new We(e),this.intensity=n}dispose(){}copy(e,n){return super.copy(e,n),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let n=super.toJSON(e);return n.object.color=this.color.getHex(),n.object.intensity=this.intensity,this.groundColor!==void 0&&(n.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(n.object.distance=this.distance),this.angle!==void 0&&(n.object.angle=this.angle),this.decay!==void 0&&(n.object.decay=this.decay),this.penumbra!==void 0&&(n.object.penumbra=this.penumbra),this.shadow!==void 0&&(n.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(n.object.target=this.target.uuid),n}},Bl=class extends ca{constructor(e,n,i){super(e,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Cn.DEFAULT_UP),this.updateMatrix(),this.groundColor=new We(n)}copy(e,n){return super.copy(e,n),this.groundColor.copy(e.groundColor),this}},_h=new Mt,x0=new Q,y0=new Q,zl=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new tt(512,512),this.map=null,this.mapPass=null,this.matrix=new Mt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new oa,this._frameExtents=new tt(1,1),this._viewportCount=1,this._viewports=[new Tt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let n=this.camera,i=this.matrix;x0.setFromMatrixPosition(e.matrixWorld),n.position.copy(x0),y0.setFromMatrixPosition(e.target.matrixWorld),n.lookAt(y0),n.updateMatrixWorld(),_h.multiplyMatrices(n.projectionMatrix,n.matrixWorldInverse),this._frustum.setFromProjectionMatrix(_h),i.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),i.multiply(_h)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}};var v0=new Mt,ta=new Q,bh=new Q,Of=class extends zl{constructor(){super(new Rn(90,1,.5,500)),this.isPointLightShadow=!0,this._frameExtents=new tt(4,2),this._viewportCount=6,this._viewports=[new Tt(2,1,1,1),new Tt(0,1,1,1),new Tt(3,1,1,1),new Tt(1,1,1,1),new Tt(3,0,1,1),new Tt(1,0,1,1)],this._cubeDirections=[new Q(1,0,0),new Q(-1,0,0),new Q(0,0,1),new Q(0,0,-1),new Q(0,1,0),new Q(0,-1,0)],this._cubeUps=[new Q(0,1,0),new Q(0,1,0),new Q(0,1,0),new Q(0,1,0),new Q(0,0,1),new Q(0,0,-1)]}updateMatrices(e,n=0){let i=this.camera,s=this.matrix,r=e.distance||i.far;r!==i.far&&(i.far=r,i.updateProjectionMatrix()),ta.setFromMatrixPosition(e.matrixWorld),i.position.copy(ta),bh.copy(i.position),bh.add(this._cubeDirections[n]),i.up.copy(this._cubeUps[n]),i.lookAt(bh),i.updateMatrixWorld(),s.makeTranslation(-ta.x,-ta.y,-ta.z),v0.multiplyMatrices(i.projectionMatrix,i.matrixWorldInverse),this._frustum.setFromProjectionMatrix(v0)}},Hl=class extends ca{constructor(e,n,i=0,s=2){super(e,n),this.isPointLight=!0,this.type="PointLight",this.distance=i,this.decay=s,this.shadow=new Of}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){this.shadow.dispose()}copy(e,n){return super.copy(e,n),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}},Bf=class extends zl{constructor(){super(new po(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},xo=class extends ca{constructor(e,n){super(e,n),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Cn.DEFAULT_UP),this.updateMatrix(),this.target=new Cn,this.shadow=new Bf}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}};var Vl=class{constructor(e=!0){this.autoStart=e,this.startTime=0,this.oldTime=0,this.elapsedTime=0,this.running=!1}start(){this.startTime=_0(),this.oldTime=this.startTime,this.elapsedTime=0,this.running=!0}stop(){this.getElapsedTime(),this.running=!1,this.autoStart=!1}getElapsedTime(){return this.getDelta(),this.elapsedTime}getDelta(){let e=0;if(this.autoStart&&!this.running)return this.start(),0;if(this.running){let n=_0();e=(n-this.oldTime)/1e3,this.oldTime=n,this.elapsedTime+=e}return e}};function _0(){return performance.now()}var jf="\\[\\]\\.:\\/",$_=new RegExp("["+jf+"]","g"),Qf="[^"+jf+"]",Z_="[^"+jf.replace("\\.","")+"]",K_=/((?:WC+[\/:])*)/.source.replace("WC",Qf),J_=/(WCOD+)?/.source.replace("WCOD",Z_),j_=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Qf),Q_=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Qf),eb=new RegExp("^"+K_+J_+j_+Q_+"$"),tb=["material","materials","bones","map"],zf=class{constructor(e,n,i){let s=i||Xt.parseTrackName(n);this._targetGroup=e,this._bindings=e.subscribe_(n,s)}getValue(e,n){this.bind();let i=this._targetGroup.nCachedObjects_,s=this._bindings[i];s!==void 0&&s.getValue(e,n)}setValue(e,n){let i=this._bindings;for(let s=this._targetGroup.nCachedObjects_,r=i.length;s!==r;++s)i[s].setValue(e,n)}bind(){let e=this._bindings;for(let n=this._targetGroup.nCachedObjects_,i=e.length;n!==i;++n)e[n].bind()}unbind(){let e=this._bindings;for(let n=this._targetGroup.nCachedObjects_,i=e.length;n!==i;++n)e[n].unbind()}},Xt=class t{constructor(e,n,i){this.path=n,this.parsedPath=i||t.parseTrackName(n),this.node=t.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,n,i){return e&&e.isAnimationObjectGroup?new t.Composite(e,n,i):new t(e,n,i)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace($_,"")}static parseTrackName(e){let n=eb.exec(e);if(n===null)throw new Error("PropertyBinding: Cannot parse trackName: "+e);let i={nodeName:n[2],objectName:n[3],objectIndex:n[4],propertyName:n[5],propertyIndex:n[6]},s=i.nodeName&&i.nodeName.lastIndexOf(".");if(s!==void 0&&s!==-1){let r=i.nodeName.substring(s+1);tb.indexOf(r)!==-1&&(i.nodeName=i.nodeName.substring(0,s),i.objectName=r)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+e);return i}static findNode(e,n){if(n===void 0||n===""||n==="."||n===-1||n===e.name||n===e.uuid)return e;if(e.skeleton){let i=e.skeleton.getBoneByName(n);if(i!==void 0)return i}if(e.children){let i=function(r){for(let o=0;o<r.length;o++){let a=r[o];if(a.name===n||a.uuid===n)return a;let l=i(a.children);if(l)return l}return null},s=i(e.children);if(s)return s}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,n){e[n]=this.targetObject[this.propertyName]}_getValue_array(e,n){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)e[n++]=i[s]}_getValue_arrayElement(e,n){e[n]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,n){this.resolvedProperty.toArray(e,n)}_setValue_direct(e,n){this.targetObject[this.propertyName]=e[n]}_setValue_direct_setNeedsUpdate(e,n){this.targetObject[this.propertyName]=e[n],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,n){this.targetObject[this.propertyName]=e[n],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,n){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[n++]}_setValue_array_setNeedsUpdate(e,n){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[n++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,n){let i=this.resolvedProperty;for(let s=0,r=i.length;s!==r;++s)i[s]=e[n++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,n){this.resolvedProperty[this.propertyIndex]=e[n]}_setValue_arrayElement_setNeedsUpdate(e,n){this.resolvedProperty[this.propertyIndex]=e[n],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,n){this.resolvedProperty[this.propertyIndex]=e[n],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,n){this.resolvedProperty.fromArray(e,n)}_setValue_fromArray_setNeedsUpdate(e,n){this.resolvedProperty.fromArray(e,n),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,n){this.resolvedProperty.fromArray(e,n),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,n){this.bind(),this.getValue(e,n)}_setValue_unbound(e,n){this.bind(),this.setValue(e,n)}bind(){let e=this.node,n=this.parsedPath,i=n.objectName,s=n.propertyName,r=n.propertyIndex;if(e||(e=t.findNode(this.rootNode,n.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(i){let c=n.objectIndex;switch(i){case"materials":if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[i]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[i]}if(c!==void 0){if(e[c]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let o=e[s];if(o===void 0){let c=n.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+c+"."+s+" but it wasn't found.",e);return}let a=this.Versioning.None;this.targetObject=e,e.needsUpdate!==void 0?a=this.Versioning.NeedsUpdate:e.matrixWorldNeedsUpdate!==void 0&&(a=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(s==="morphTargetInfluences"){if(!e.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[r]!==void 0&&(r=e.morphTargetDictionary[r])}l=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=r}else o.fromArray!==void 0&&o.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(l=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=s;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][a]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Xt.Composite=zf;Xt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Xt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Xt.prototype.GetterByBindingType=[Xt.prototype._getValue_direct,Xt.prototype._getValue_array,Xt.prototype._getValue_arrayElement,Xt.prototype._getValue_toArray];Xt.prototype.SetterByBindingTypeAndVersioning=[[Xt.prototype._setValue_direct,Xt.prototype._setValue_direct_setNeedsUpdate,Xt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Xt.prototype._setValue_array,Xt.prototype._setValue_array_setNeedsUpdate,Xt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Xt.prototype._setValue_arrayElement,Xt.prototype._setValue_arrayElement_setNeedsUpdate,Xt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Xt.prototype._setValue_fromArray,Xt.prototype._setValue_fromArray_setNeedsUpdate,Xt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var EM=new Float32Array(1);typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:Hf}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=Hf);var hn={box:new _r(1,1,1),cyl:new Mr(.5,.5,1,8),cyl6:new Mr(.5,.5,1,6),taper:new Mr(.3,.5,1,7),cone:new aa(.5,1,8),cone4:new aa(.5,1,4),sph:new Ul(.5,12,8),ico:new la(.5,0),ico1:new la(.5,1),torus:new Nl(.5,.07,6,24),plane:new Hs(1,1),disc:new Ll(.5,24),ring:new Dl(.42,.5,32)},H0=new yn,V0=new Xn,nb=new Q,ib=new Q;function Ui(t=0,e=0,n=0,i=1,s=1,r=1,o=0,a=0,l=0){return H0.set(o,a,l),V0.setFromEuler(H0),new Mt().compose(nb.set(t,e,n),V0,ib.set(i,s,r))}var sb=new We;var Di=class{constructor(){this.pos=[],this.nor=[],this.col=[],this.idx=[],this.n=0}add(e,n,i,s=1){let r=i instanceof We?i:sb.set(i),o=r.r*s,a=r.g*s,l=r.b*s,c=e.attributes.position,h=e.attributes.normal,f=new ut().getNormalMatrix(n),u=new Q;for(let m=0;m<c.count;m++)u.fromBufferAttribute(c,m).applyMatrix4(n),this.pos.push(u.x,u.y,u.z),u.fromBufferAttribute(h,m).applyMatrix3(f).normalize(),this.nor.push(u.x,u.y,u.z),this.col.push(o,a,l);if(e.index){let m=e.index;for(let x=0;x<m.count;x++)this.idx.push(m.getX(x)+this.n)}else for(let m=0;m<c.count;m++)this.idx.push(m+this.n);return this.n+=c.count,this}p(e,n,i,s,r,o,a,l,c=0,h=0,f=0,u=1){return this.add(hn[e],Ui(i,s,r,o,a,l,c,h,f),n,u)}get empty(){return this.n===0}build(){let e=new kt;return e.setAttribute("position",new it(this.pos,3)),e.setAttribute("normal",new it(this.nor,3)),e.setAttribute("color",new it(this.col,3)),e.setIndex(this.n>65535?new fo(this.idx,1):new ho(this.idx,1)),e.computeBoundingSphere(),e}},$l=new Map;function nt(t,e=0,n=1){let i=t+"|"+e+"|"+n,s=$l.get(i);return s||(s=new Fn({color:t}),e&&(s.emissive=new We(e),s.emissiveIntensity=n),s.userData.key=i,$l.set(i,s)),s}function lt(t,e=2,n=1){let i="g"+t+"|"+e+"|"+n,s=$l.get(i);return s||(s=new Yn({color:new We(t).multiplyScalar(e),toneMapped:!0}),n<1&&(s.transparent=!0,s.opacity=n,s.depthWrite=!1),s.userData.key=i,s.userData.glow=!0,$l.set(i,s)),s}function _o(t,e,n){let i=Math.imul(t|0,374761393)+Math.imul(e|0,668265263)+Math.imul(n|0,1274126177)|0;return i=Math.imul(i^i>>>13,1274126177),i^=i>>>16,(i>>>0)/4294967296}function rb(t,e,n,i){let s=Math.floor(t),r=Math.floor(e),o=t-s,a=e-r,l=_=>(_%i+i)%i,c=_o(l(s),l(r),n),h=_o(l(s+1),l(r),n),f=_o(l(s),l(r+1),n),u=_o(l(s+1),l(r+1),n),m=o*o*(3-2*o),x=a*a*(3-2*a);return c+(h-c)*m+(f-c)*x+(c-h-f+u)*m*x}function eu(t,e,n,i=4,s=4){let r=0,o=.5,a=0,l=i;for(let c=0;c<s;c++)r+=rb(t*l,e*l,n+c*13,l)*o,a+=o,o*=.5,l*=2;return r/a}function W0(t=256){let e=document.createElement("canvas");e.width=e.height=t;let n=e.getContext("2d"),i=n.createImageData(t,t),s=i.data;for(let o=0;o<t;o++)for(let a=0;a<t;a++){let l=a/t,c=o/t,h=eu(l,c,3,4,5),f=_o(a,o,9),u=.72+(h-.5)*.55+(f-.5)*.16,m=eu(l,c,21,8,3);Math.abs(m-.5)<.012&&(u-=.14),u=Math.max(0,Math.min(1,u))*255;let x=(o*t+a)*4;s[x]=s[x+1]=s[x+2]=u,s[x+3]=255}n.putImageData(i,0,0);let r=new br(e);return r.wrapS=r.wrapT=yr,r.colorSpace=ii,r.anisotropy=4,r}function G0(t=256){let e=document.createElement("canvas");e.width=e.height=t;let n=e.getContext("2d");n.fillStyle="#5a5a5a",n.fillRect(0,0,t,t);let i=8,s=t/i;for(let l=0;l<i;l++){let h=t/4,f=l%2*h*.5;for(let u=-1;u<5;u++){let m=150+Math.floor(_o(u&3,l,5)*95);n.fillStyle=`rgb(${m},${m},${m})`,n.fillRect(u*h+f+2,l*s+2,h-4,s-4)}}let r=n.getImageData(0,0,t,t),o=r.data;for(let l=0;l<o.length;l+=4){let c=(Math.random()-.5)*26;o[l]+=c,o[l+1]+=c,o[l+2]+=c}n.putImageData(r,0,0);let a=new br(e);return a.wrapS=a.wrapT=yr,a.colorSpace=ii,a.anisotropy=4,a}function q0(t=128){let e=document.createElement("canvas");e.width=e.height=t;let n=e.getContext("2d"),i=n.createImageData(t,t),s=i.data,r=(a,l)=>eu((a+t)%t/t,(l+t)%t/t,77,4,4);for(let a=0;a<t;a++)for(let l=0;l<t;l++){let c=(r(l+1,a)-r(l-1,a))*6,h=(r(l,a+1)-r(l,a-1))*6,f=Math.hypot(c,h,1),u=(a*t+l)*4;s[u]=(-c/f*.5+.5)*255,s[u+1]=(-h/f*.5+.5)*255,s[u+2]=(1/f*.5+.5)*255,s[u+3]=255}n.putImageData(i,0,0);let o=new br(e);return o.wrapS=o.wrapT=yr,o.colorSpace=ii,o}function Zl(t=64){let e=document.createElement("canvas");e.width=e.height=t;let n=e.getContext("2d");n.fillStyle="#000",n.fillRect(0,0,t,t);let i=n.createRadialGradient(t/2,t/2,0,t/2,t/2,t/2);i.addColorStop(0,"rgba(255,255,255,1)"),i.addColorStop(.25,"rgba(255,255,255,0.55)"),i.addColorStop(.6,"rgba(255,255,255,0.12)"),i.addColorStop(1,"rgba(255,255,255,0)"),n.fillStyle=i,n.fillRect(0,0,t,t);let s=new br(e);return s.colorSpace=ii,s}var tu=t=>Math.PI/2-t;function X0(t,e,n){let i=e-t;for(;i>Math.PI;)i-=2*Math.PI;for(;i<-Math.PI;)i+=2*Math.PI;return t+i*n}var bo=32,ob=[0,2.3,4.3,5.9,7.2,8.2,9,9.5],Tr=7,It=t=>new We(t),ct={grassA:It(7301708),grassB:It(9075794),grassC:It(5592383),moss:It(4151872),mossB:It(3099204),deadgrass:It(6053992),road:It(8745818),mudroad:It(5920582),cobble:It(8156266),cobbleB:It(6774616),mud:It(3687482),mudB:It(2898488),bed:It(924702),stone:It(8751766),stoneB:It(7106944),arena:It(3421244),arenaB:It(2500141),arenaR:It(5903384),dirt:It(5983805),colddirt:It(5526878),rock1:It(4933183),rock2:It(3162684),rock3:It(4672346),rock4:It(2499883),wallTown:It(8221284),wallField:It(6774869),wallAbbey:It(8357266),wallArena:It(3947076),hearth:It(9071189),wood:It(5061675),woodB:It(3812641)};function Y0(t,e){let n=e.W,i=e.H,s=e.tiles,r=(C,$)=>C>=0&&$>=0&&C<n&&$<i,o=(C,$)=>r(C,$)?s[$*n+C]:Te.CLIFF,a=(C,$)=>e.zoneAt(C+.5,$+.5),l=new si;l.name="terrain",t.add(l);let c=new Uint8Array(n*i).fill(255),h=new Uint8Array(n*i);{let C=[],$=new Int32Array(n*i);for(let te=0;te<n*i;te++)s[te]!==Te.CLIFF&&(c[te]=0,$[te]=te,C.push(te));for(let te=1;te<=Tr&&C.length;te++){let W=[];for(let B of C){let de=B%n,xe=B/n|0;for(let F=-1;F<=1;F++)for(let Y=-1;Y<=1;Y++){let K=de+Y,Z=xe+F;if(!r(K,Z))continue;let G=Z*n+K;if(c[G]!==255)continue;c[G]=te,$[G]=$[B],W.push(G);let re=$[B]%n,U=$[B]/n|0;h[G]=re-K+(U-Z)<0?1:0}}C=W}}let f=n+1,u=i+1,m=new Float32Array(f*u),x=new Float32Array(f*u),_=new Float32Array(f*u),g=new Uint8Array(f*u),p=C=>C===Te.ROAD||C===Te.COBBLE||C===Te.STONE||C===Te.ARENA||C===Te.WALL||C===Te.HEARTH||C===Te.PILLAR||C===Te.GRAVE;for(let C=0;C<u;C++)for(let $=0;$<f;$++){let te=Tr+1,W=0,B=0,de=!1;for(let Y=-1;Y<=0;Y++)for(let K=-1;K<=0;K++){let Z=$+K,G=C+Y,re=o(Z,G),U=r(Z,G)?Math.min(c[G*n+Z],Tr+1):Tr+1;U<te&&(te=U,W=r(Z,G)?h[G*n+Z]:0),(re===Te.WATER||re===Te.BRIDGE)&&B++,p(re)&&(de=!0)}let xe=C*f+$,F;if(te===0)B===4?F=-.95:B>0?F=-.12:de?F=0:F=(Ei($*.31,C*.31,5)-.5)*.2;else{let Y=Math.min(te,Tr),K=Ei($*.23,C*.23,11,3),Z=qt($,C,77);F=ob[Y]*(.7+K*.7)*(W?.4:1)+(Z-.5)*.9*Math.min(Y,2),x[xe]=(qt($,C,3)-.5)*.7,_[xe]=(qt($,C,4)-.5)*.7}m[xe]=F,g[xe]=te}let S=new We;function A(C,$,te,W){let B=a($,te),de=Ei($*.09,te*.09,41);switch(C){case Te.GRASS:B===2?W.copy(ct.moss).lerp(ct.mossB,de):B>=3?W.copy(ct.deadgrass):W.copy(ct.grassA).lerp(de>.5?ct.grassB:ct.grassC,Math.abs(de-.5)*1.9);break;case Te.ROAD:W.copy(B===2?ct.mudroad:ct.road);break;case Te.COBBLE:W.copy(ct.cobble).lerp(ct.cobbleB,qt($,te,8));break;case Te.MUD:W.copy(ct.mud).lerp(ct.mudB,de);break;case Te.WATER:case Te.BRIDGE:W.copy(ct.bed);break;case Te.STONE:W.copy(ct.stone).lerp(ct.stoneB,qt($>>1,te>>1,9)*.8);break;case Te.ARENA:{let xe=e.pois.arena,F=Math.hypot($+.5-xe.x,te+.5-xe.y);Math.abs(F-9.5)<.55||Math.abs(F-13.6)<.5||F<1.3?W.copy(ct.arenaR):W.copy(ct.arena).lerp(ct.arenaB,qt($>>1,te>>1,9));break}case Te.DIRT:W.copy(B>=3?ct.colddirt:ct.dirt);break;default:B===0?W.copy(ct.cobbleB):B===1?W.copy(ct.grassC):B===2?W.copy(ct.mudB):B===3?W.copy(ct.stoneB):W.copy(ct.arenaB)}return W}let y=(C,$)=>{let te=a(C,$);return te<=1?ct.rock1:te===2?ct.rock2:te===3?ct.rock3:ct.rock4},k=W0(256),R=new Fn({vertexColors:!0,map:k}),I=new Fn({vertexColors:!0,map:k,flatShading:!0}),M=G0(256),d=new Fn({vertexColors:!0,map:M}),b=(C,$)=>{let te=o(C,$);if(te===Te.HEARTH)return .55;if(te!==Te.WALL)return 0;let W=a(C,$),B=qt(C,$,23);return $>=380?2.7+B*.2:W===1?.8+B*1.9:W===4||$<48?2.3+B*.9:$===150||$===151?3.3+B*.2:(C===103||C===121)&&$<98?3.4+B*.3:1.1+B*2.3},N=(C,$)=>{if(o(C,$)===Te.HEARTH)return ct.hearth;let W=a(C,$);return $>=380?ct.wallTown:W===1?ct.wallField:W===4||$<48?ct.wallArena:ct.wallAbbey},X=new We,J=new We,ie=(C,$,te)=>{let W=0;te.setRGB(0,0,0);for(let de=-1;de<=0;de++)for(let xe=-1;xe<=0;xe++){let F=C+xe,Y=$+de,K=o(F,Y);K!==Te.CLIFF&&(A(K,F,Y,X),te.r+=X.r,te.g+=X.g,te.b+=X.b,W++)}W===0&&(te.copy(y(C,$)),W=1);let B=(.8+.4*Ei(C*.19,$*.19,31))/W;return te.r*=B,te.g*=B,te.b*=B,te};for(let C=0;C<i;C+=bo)for(let $=0;$<n;$+=bo){let te=!1,W=!1,B=!1;for(let F=C;F<Math.min(i,C+bo);F++)for(let Y=$;Y<Math.min(n,$+bo);Y++){let K=s[F*n+Y];K!==Te.CLIFF?te=!0:c[F*n+Y]<=Tr&&(W=!0),(K===Te.WALL||K===Te.HEARTH)&&(B=!0)}let de=Math.min(n,$+bo),xe=Math.min(i,C+bo);if(te){let F=de-$+1,Y=xe-C+1,K=new Float32Array(F*Y*3),Z=new Float32Array(F*Y*3),G=new Float32Array(F*Y*3),re=new Float32Array(F*Y*2);for(let Se=0;Se<Y;Se++)for(let Ie=0;Ie<F;Ie++){let Fe=$+Ie,ze=C+Se,O=ze*f+Fe,T=Se*F+Ie;K[T*3]=Fe,K[T*3+1]=m[O],K[T*3+2]=ze,ie(Fe,ze,J),Z[T*3]=J.r,Z[T*3+1]=J.g,Z[T*3+2]=J.b;let ue=m[ze*f+Math.max(0,Fe-1)],fe=m[ze*f+Math.min(n,Fe+1)],Ce=m[Math.max(0,ze-1)*f+Fe],Ee=m[Math.min(i,ze+1)*f+Fe],Xe=ue-fe,v=Ce-Ee;g[O]>0&&(Xe=0,v=0);let w=Math.hypot(Xe,2,v);G[T*3]=Xe/w,G[T*3+1]=2/w,G[T*3+2]=v/w,re[T*2]=Fe/6,re[T*2+1]=ze/6}let U=[];for(let Se=C;Se<xe;Se++)for(let Ie=$;Ie<de;Ie++){if(s[Se*n+Ie]===Te.CLIFF)continue;let Fe=(Se-C)*F+(Ie-$),ze=Fe+1,O=Fe+F,T=O+1;U.push(Fe,O,ze,ze,O,T)}let me=new kt;me.setAttribute("position",new Ht(K,3)),me.setAttribute("color",new Ht(Z,3)),me.setAttribute("normal",new Ht(G,3)),me.setAttribute("uv",new Ht(re,2)),me.setIndex(U),me.computeBoundingSphere();let ee=new Ct(me,R);ee.receiveShadow=!0,ee.matrixAutoUpdate=!1,l.add(ee)}if(W){let F=[],Y=[],K=[],Z=(G,re)=>{let U=re*f+G;F.push(G+x[U],m[U],re+_[U]),K.push((G+m[U]*.5)/5,(re+m[U]*.5)/5)};for(let G=C;G<xe;G++)for(let re=$;re<de;re++){let U=G*n+re;if(s[U]!==Te.CLIFF||c[U]>Tr)continue;let me=y(re,G),ee=c[U],Se=Math.max(0,1-(ee-1.5)/5.2),Ie=qt(re,G,6)<.5;for(let Fe=0;Fe<2;Fe++){let ze=(.62+qt(re*2+Fe,G,15)*.55)*Se;Ie?Fe===0?(Z(re,G),Z(re,G+1),Z(re+1,G)):(Z(re+1,G),Z(re,G+1),Z(re+1,G+1)):Fe===0?(Z(re,G),Z(re,G+1),Z(re+1,G+1)):(Z(re,G),Z(re+1,G+1),Z(re+1,G));for(let O=0;O<3;O++)Y.push(me.r*ze,me.g*ze,me.b*ze)}}if(F.length){let G=new kt;G.setAttribute("position",new it(F,3)),G.setAttribute("color",new it(Y,3)),G.setAttribute("uv",new it(K,2)),G.computeVertexNormals(),G.computeBoundingSphere();let re=new Ct(G,I);re.receiveShadow=!0,re.castShadow=!0,re.matrixAutoUpdate=!1,l.add(re)}}if(B){let F=[],Y=[],K=[],Z=[],G=[],re=0,U=(me,ee,Se,Ie,Fe,ze,O,T,ue,fe,Ce,Ee,Xe,v,w,D,P,z,se,j,ce,_e)=>{F.push(me,ee,Se,Ie,Fe,ze,O,T,ue,fe,Ce,Ee);for(let ke=0;ke<4;ke++)K.push(Xe,v,w);Y.push(D.r*P,D.g*P,D.b*P,D.r*P,D.g*P,D.b*P,D.r*z,D.g*z,D.b*z,D.r*z,D.g*z,D.b*z),Z.push(se,j,ce,j,ce,_e,se,_e),G.push(re,re+1,re+2,re,re+2,re+3),re+=4};for(let me=C;me<xe;me++)for(let ee=$;ee<de;ee++){let Se=b(ee,me);if(!Se)continue;let Ie=N(ee,me),Fe=.78+qt(ee,me,29)*.3;U(ee,Se,me+1,ee+1,Se,me+1,ee+1,Se,me,ee,Se,me,0,1,0,Ie,Fe*.9,Fe*.9,ee/2,me/2,(ee+1)/2,(me+1)/2);let ze=[[0,1],[1,0],[0,-1],[-1,0]];for(let[O,T]of ze){let ue=b(ee+O,me+T);if(ue>=Se-.01)continue;let fe=ue,Ce=Fe*(ue>0?.8:.5),Ee=Fe;T===1?U(ee,fe,me+1,ee+1,fe,me+1,ee+1,Se,me+1,ee,Se,me+1,0,0,1,Ie,Ce,Ee,ee/2,fe/2,(ee+1)/2,Se/2):O===1?U(ee+1,fe,me+1,ee+1,fe,me,ee+1,Se,me,ee+1,Se,me+1,1,0,0,Ie,Ce,Ee,me/2+.5,fe/2,(me+1)/2+.5,Se/2):T===-1?U(ee+1,fe,me,ee,fe,me,ee,Se,me,ee+1,Se,me,0,0,-1,Ie,Ce,Ee,ee/2,fe/2,(ee+1)/2,Se/2):U(ee,fe,me,ee,fe,me+1,ee,Se,me+1,ee,Se,me,-1,0,0,Ie,Ce,Ee,me/2+.5,fe/2,(me+1)/2+.5,Se/2)}}if(re){let me=new kt;me.setAttribute("position",new it(F,3)),me.setAttribute("color",new it(Y,3)),me.setAttribute("normal",new it(K,3)),me.setAttribute("uv",new it(Z,2)),me.setIndex(G),me.computeBoundingSphere();let ee=new Ct(me,d);ee.receiveShadow=!0,ee.castShadow=!0,ee.matrixAutoUpdate=!1,l.add(ee)}}}{let C=new Set;for(let te of e.props)(te.t==="lantern"||te.t==="anvil"||te.t==="wagon"||te.t==="well")&&C.add(Math.floor(te.y)*n+Math.floor(te.x));let $=new Di;for(let te=0;te<i;te++)for(let W=0;W<n;W++){if(s[te*n+W]!==Te.FENCE||C.has(te*n+W))continue;let B=qt(W,te,51),de=qt(W,te,52),xe=W+.5+(B-.5)*.2,F=te+.5+(de-.5)*.2;$.p("box",B<.5?ct.wood:ct.woodB,xe,.5,F,.16,1+de*.2,.16,(B-.5)*.25,de*3,(de-.5)*.25);let Y=!1;o(W+1,te)===Te.FENCE&&(Y=!0,$.p("box",ct.wood,W+1,.42,te+.5,1,.1,.07,0,0,(B-.5)*.12),$.p("box",ct.woodB,W+1,.8,te+.5,1,.1,.07,0,0,(de-.5)*.12)),o(W,te+1)===Te.FENCE&&(Y=!0,$.p("box",ct.wood,W+.5,.42,te+1,.07,.1,1,(B-.5)*.12,0,0),$.p("box",ct.woodB,W+.5,.8,te+1,.07,.1,1,(de-.5)*.12,0,0)),!Y&&o(W-1,te)!==Te.FENCE&&o(W,te-1)!==Te.FENCE&&$.p("box",ct.woodB,xe+.3,.25,F+.1,.7,.09,.09,0,B*6,.5)}if(!$.empty){let te=new Ct($.build(),new Fn({vertexColors:!0}));te.castShadow=!0,te.receiveShadow=!0,te.matrixAutoUpdate=!1,l.add(te)}}let ae=1e9,V=-1e9,he=1e9,ne=-1e9;{let C=new Di,$=1e9,te=-1e9,W=1e9,B=-1e9;for(let de=0;de<i;de++)for(let xe=0;xe<n;xe++){let F=s[de*n+xe];(F===Te.WATER||F===Te.BRIDGE)&&(ae=Math.min(ae,xe),V=Math.max(V,xe+1),he=Math.min(he,de),ne=Math.max(ne,de+1)),F===Te.BRIDGE&&($=Math.min($,xe),te=Math.max(te,xe+1),W=Math.min(W,de),B=Math.max(B,de+1))}if(te>$){let de=te-$,xe=($+te)/2;for(let Y=W-1;Y<B+1;Y+=.5){let K=qt(0,Math.round(Y*2),61);C.p("box",K<.5?ct.wood:ct.woodB,xe+(K-.5)*.15,.03,Y+.25,de+.3,.12,.46,0,(K-.5)*.04,0)}for(let Y of[$-.1,te+.1]){C.p("box",ct.woodB,Y,.9,(W+B)/2,.12,.12,B-W+2),C.p("box",ct.wood,Y,.5,(W+B)/2,.08,.1,B-W+2);for(let K=W-1;K<=B+1;K+=2)C.p("box",ct.wood,Y,.3,K,.2,1.4,.2);for(let K=W;K<=B;K+=4)C.p("box",ct.woodB,Y,-.6,K,.3,1.4,.3)}let F=new Ct(C.build(),new Fn({vertexColors:!0}));F.castShadow=!0,F.receiveShadow=!0,F.matrixAutoUpdate=!1,l.add(F)}}let we=null,E=null;if(V>ae){E=q0(128),E.repeat.set((V-ae)/9,(ne-he)/9);let C=new Hs(V-ae+4,ne-he+4);C.rotateX(-Math.PI/2);let $=new Fl({color:729638,specular:2901072,shininess:160,normalMap:E,normalScale:new tt(.4,.4),transparent:!0,opacity:.86});we=new Ct(C,$),we.position.set((ae+V)/2,-.3,(he+ne)/2),we.receiveShadow=!0,l.add(we)}return{group:l,heightAt:()=>0,update(C){E&&E.offset.set(C*.012,C*.02)}}}var Kl=3813416,Jl=2827296,Ni=8027268,vi=6053480,Mo=5915952,Kt=4141090,Fi=3816516,nu=12170144,fa=16747056,iu=16734744,su=9421055,ab=4587464,ua=7333631,Z0=(()=>{let t=new kt,e=[-.5,0,.5,.5,0,.5,.5,1,0,-.5,0,.5,.5,1,0,-.5,1,0,.5,0,-.5,-.5,0,-.5,-.5,1,0,.5,0,-.5,-.5,1,0,.5,1,0,-.5,0,-.5,-.5,0,.5,-.5,1,0,.5,0,.5,.5,0,-.5,.5,1,0];return t.setAttribute("position",new it(e,3)),t.computeVertexNormals(),t})(),$0={deadtree(t,e,n,i){let s=mn(100+n*31),r=(s()-.5)*.25,o=3+s()*1.4;t.p("taper",Kl,0,o/2,0,.5,o,.5,r,0,r*.6);let a=4+Math.floor(s()*3);for(let l=0;l<a;l++){let c=l/a*6.28+s(),h=o*(.5+s()*.5),f=1+s()*1.3,u=.7+s()*.5,m=new Mt().makeRotationY(c).multiply(Ui(0,h,0,1,1,1,0,0,-u)).multiply(Ui(0,f/2,0,.13,f,.13));i.add(hn.taper,m,l%2?Kl:Jl);let x=new Mt().makeRotationY(c+.5).multiply(Ui(0,h+Math.cos(u)*f*.7,0,1,1,1,0,0,-u-.6)).multiply(Ui(Math.sin(u)*f*.5,f*.25,0,.07,f*.6,.07));i.add(hn.taper,x,Jl)}t.p("cone",Jl,0,.15,0,1,.4,1)},swamptree(t,e,n,i){let s=mn(200+n*17),r=3.8+s()*1.2;t.p("taper",2764328,0,r/2,0,.75,r,.75,(s()-.5)*.15,0,(s()-.5)*.15);for(let o=0;o<5;o++){let a=o*1.256+s();t.add(hn.taper,new Mt().makeRotationY(a).multiply(Ui(.45,.3,0,.22,1.1,.22,0,0,-1)),2369578)}for(let o=0;o<4;o++){let a=o*1.57+s()*1.2,l=.35+s()*.5,c=r+.1+s()*.9,h=.8+s()*.5;i.p("ico1",o%2?1980980:2376762,Math.cos(a)*l,c,Math.sin(a)*l,h,h*.45,h,0,a,0);for(let f=0;f<2;f++){let u=a+(s()-.5)*1.2,m=l+.3+s()*.3,x=.7+s()*1.1;i.p("box",3102024,Math.cos(u)*m,c-x/2-.1,Math.sin(u)*m,.05,x,.05)}}},deadpine(t,e,n,i){let s=mn(300+n*13),r=4.6+s()*1.5;t.p("taper",2894382,0,r/2,0,.36,r,.36,(s()-.5)*.1,0,(s()-.5)*.1);for(let o=0;o<4;o++){let a=r*(.5+o*.14),l=1.45-o*.3;i.p("cone",o%2?2765888:3292490,0,a,0,l,.9,l,0,s()*3,0)}for(let o=0;o<3;o++){let a=s()*6.28;t.add(hn.taper,new Mt().makeRotationY(a).multiply(Ui(.35,1+o*.6,0,.07,.8,.07,0,0,-1.3)),2894382)}},rock(t,e,n){let i=mn(400+n*7);t.p("ico",vi,0,.3,0,1.1+i()*.4,.8+i()*.5,.9+i()*.4,i(),i()*3,i()),n>0&&t.p("ico",6974582,.45,.2,.3,.6,.5,.7,i()*2,i()*3,0),n>1&&t.p("ico",5263964,-.4,.15,-.25,.5,.4,.5,i()*2,i()*3,0)},hearth(t,e){t.p("cyl",7034184,0,.55+.25,0,3.3,.5,3.3),t.p("cyl",2759700,0,.55+.52,0,2.7,.06,2.7);for(let i=0;i<12;i++){let s=i/12*6.28;t.p("box",i%2?9072732:7823439,Math.cos(s)*1.6,.55+.5,Math.sin(s)*1.6,.55,.5,.75,0,-s,0)}for(let i=0;i<5;i++){let s=i*1.256;t.p("cyl6",3022872,Math.cos(s)*.45,.55+.95,Math.sin(s)*.45,.24,1.7,.24,.55,-s,0)}e.p("cyl",iu,0,.55+.58,0,2.3,.08,2.3,0,0,0,1.5),e.p("ico",fa,0,.55+.9,0,.9,.6,.9,0,0,0,1.5);for(let i=0;i<4;i++){let s=i*1.57+.785;t.p("box",Fi,Math.cos(s)*2.25,.7,Math.sin(s)*2.25,.14,1.4,.14)}},torch(t,e){t.p("cyl6",Kt,0,1.1,0,.12,2.2,.12),t.p("cyl6",Fi,0,2.25,0,.32,.22,.32),e.p("ico",fa,0,2.5,0,.3,.42,.3,0,0,0,2.6)},lantern(t,e){t.p("cyl6",Kt,0,1.4,0,.13,2.8,.13),t.p("box",Kt,.3,2.7,0,.75,.09,.09),t.p("box",Fi,.6,2.42,0,.26,.06,.26),t.p("box",Fi,.6,2.08,0,.26,.05,.26),e.p("box",16756832,.6,2.25,0,.2,.3,.2,0,0,0,2.4)},campfire(t,e){for(let n=0;n<8;n++){let i=n/8*6.28;t.p("ico",n%2?Ni:vi,Math.cos(i)*.62,.1,Math.sin(i)*.62,.34,.26,.34,i,i,0)}for(let n=0;n<4;n++){let i=n*1.57;t.p("cyl6",3022872,Math.cos(i)*.2,.3,Math.sin(i)*.2,.13,.9,.13,.9,-i,0)}e.p("cyl",iu,0,.08,0,.9,.06,.9,0,0,0,1.6),e.p("ico",fa,0,.35,0,.4,.4,.4,0,0,0,2.4)},wagon(t,e){t.p("box",Mo,0,.75,0,2.3,.14,1.3,0,0,.16),t.p("box",Kt,0,1.05,.62,2.3,.5,.08,0,0,.16),t.p("box",Kt,0,1.05,-.62,2.3,.5,.08,0,0,.16),t.p("cyl",Kt,.7,.55,.75,1.1,.1,1.1,Math.PI/2,0,0),t.p("cyl",Kt,.7,.55,-.75,1.1,.1,1.1,Math.PI/2,0,0),t.p("cyl",Kt,-1,.2,.9,1.1,.1,1.1,.3,0,.2),t.p("box",Mo,1.7,.75,0,1.3,.08,.08,0,0,-.3),e.p("ico",iu,.1,.95,0,.9,.3,.7,0,0,.16,1.6)},stall(t,e,n){let i=n?5913194:9058852,s=n?8018570:11558970;for(let[r,o]of[[-1.3,-.9],[1.3,-.9],[-1.3,.9],[1.3,.9]])t.p("box",Kt,r,1.2,o,.12,2.4+(o<0?.5:0),.12);t.p("box",Mo,0,.95,.7,2.8,.12,.7),t.p("box",Kt,0,.5,.95,2.7,.9,.1);for(let r=0;r<5;r++)t.p("box",r%2?i:s,-1.2+r*.6,2.62,0,.6,.06,2.3,.26,0,0);t.p("box",9407098,-.7,1.12,.7,.4,.22,.3),t.p("cyl",6959136,.4,1.16,.7,.22,.3,.22),t.p("cyl",2775654,.85,1.13,.75,.16,.24,.16),e.p("box",16756832,1.3,2.2,.9,.16,.22,.16,0,0,0,2)},anvil(t){t.p("cyl",Kt,0,.3,0,.7,.6,.7),t.p("box",Fi,0,.72,0,.36,.26,.3),t.p("box",4869206,0,.94,0,.9,.2,.36),t.p("cone",4869206,.6,.94,0,.3,.36,.2,0,0,-Math.PI/2)},well(t){t.p("cyl",Ni,0,.45,0,1.7,.9,1.7),t.p("cyl",657936,0,.91,0,1.3,.02,1.3),t.p("box",Kt,-.8,1.4,0,.14,2,.14),t.p("box",Kt,.8,1.4,0,.14,2,.14),t.p("box",Mo,0,2.3,0,1.9,.12,.2),t.add(Z0,Ui(0,2.4,0,2.2,.6,1.4),Kt)},crate(t){t.p("box",Mo,0,.4,0,.8,.8,.8),t.p("box",Kt,0,.4,0,.84,.1,.84),t.p("box",Kt,0,.78,0,.84,.06,.84)},barrel(t){t.p("cyl",Mo,0,.5,0,.72,1,.72),t.p("cyl",Fi,0,.25,0,.76,.07,.76),t.p("cyl",Fi,0,.75,0,.76,.07,.76)},banner(t,e){t.p("cyl6",Kt,0,2,0,.1,4,.1),t.p("box",Kt,0,3.85,.3,.08,.08,.9),t.p("box",10107416,0,2.9,.42,.04,1.8,.62),t.p("box",8006162,0,1.95,.42,.04,.3,.4),e.p("sph",16756800,.03,3.05,.42,.06,.34,.34,0,0,0,1.6)},gatearch(t,e,n){let i=n?8357266:8221284,s=n?6580856:6642768;for(let r of[-1,1])t.p("box",i,r*4.15,2.3,0,1.3,4.6,2.3),t.p("box",s,r*4.15,4.75,0,1.6,.35,2.6),t.p("cyl6",Fi,r*4.15,5.05,0,.6,.3,.6),e.p("ico",n?su:fa,r*4.15,5.4,0,.5,.6,.5,0,0,0,2.4);t.p("box",s,0,4.6,0,7.2,.9,1.5);for(let r=-3;r<=3;r++)t.p("box",r%2?i:s,r*1,5.25,0,.6,.5,1.5);if(!n){e.p("sph",16751168,0,4.6,.78,.9,.9,.06,0,0,0,1.4);for(let r=-3;r<=3;r++)t.p("box",Fi,r*.95,3.9,0,.1,.6,.1)}},pillar(t){t.p("box",vi,0,.2,0,1,.4,1),t.p("cyl",Ni,0,2.3,0,.66,3.9,.66),t.p("box",vi,0,4.4,0,1,.36,1)},brokenpillar(t){t.p("box",vi,0,.2,0,1,.4,1),t.p("cyl",Ni,0,1,0,.66,1.4,.66),t.p("cyl",Ni,.05,1.75,0,.66,.3,.66,.3,0,.2),t.p("cyl",7369340,1,.33,.5,.66,1.2,.66,Math.PI/2,.6,0)},statue(t,e){t.p("box",vi,0,.4,0,1.2,.8,1.2),t.p("taper",Ni,0,1.7,0,.9,1.9,.9),t.p("sph",Ni,0,2.85,0,.5,.56,.5),t.p("cone",vi,0,3,-.05,.66,.6,.66),t.p("box",9079956,0,1.6,.45,.12,2.2,.06),t.p("box",9079956,0,2.3,.45,.6,.1,.08),e.p("sph",su,0,2.86,.22,.2,.05,.05,0,0,0,1.2)},grave(t,e,n){t.p("sph",5131336,0,0,.5,.8,.22,1.4),n===0?(t.p("box",Ni,0,.5,0,.7,1,.16),t.p("cyl",Ni,0,1,0,.7,.16,.7,Math.PI/2,0,0)):n===1?(t.p("box",vi,0,.65,0,.16,1.3,.14),t.p("box",vi,0,.92,0,.62,.15,.14)):(t.p("taper",Ni,0,.7,0,.5,1.4,.5),t.p("cone4",vi,0,1.5,0,.32,.3,.32))},candles(t,e){let n=mn(5);for(let i=0;i<9;i++){let s=(n()-.5)*1.3,r=(n()-.5)*1.3,o=.2+n()*.45;t.p("cyl6",13222056,s,o/2,r,.1,o,.1),e.p("ico",11061503,s,o+.09,r,.08,.16,.08,0,0,0,2.6)}},brazier(t,e,n){for(let i=0;i<3;i++){let s=i*2.094;t.add(hn.box,new Mt().makeRotationY(s).multiply(Ui(.3,.6,0,.09,1.3,.09,0,0,.3)),Fi)}t.p("cyl",Fi,0,1.25,0,1,.3,1),t.p("cyl",2434604,0,1.4,0,.84,.05,.84),e.p("ico",n?su:fa,0,1.6,0,.55,.5,.55,0,0,0,2.4)},altar(t,e){t.p("box",3810344,0,.2,0,6.5,.4,3.6),t.p("box",4466989,0,.6,0,5.2,.4,2.6),t.p("box",2759198,0,1.3,0,3.6,1,1.6);for(let n of[-1,1])t.p("taper",2759198,n*2.7,2.2,0,.7,3.6,.7,0,0,-n*.12),t.p("cone4",1839124,n*2.9,4.4,0,.44,1.1,.44,0,0,-n*.3);e.p("torus",16726554,0,2.9,0,2.2,2.2,1,0,0,0,1.8),e.p("sph",0,0,2.9,0,1.75,1.75,.1),e.p("box",16730656,0,1.3,.81,2.6,.08,.02,0,0,0,1.6)},waystone(t,e){t.p("cyl",vi,0,.1,0,2.6,.2,2.6),t.p("taper",4871520,0,1.4,0,.9,2.6,.6),t.p("cone4",3950160,0,2.95,0,.5,.6,.36),e.p("box",ua,0,1.5,.27,.1,1.3,.04,0,0,0,2.2),e.p("box",ua,0,1.75,.27,.46,.09,.04,0,0,0,2.2),e.p("box",ua,.36,1.5,0,.04,1.3,.1,0,0,0,2.2),e.p("box",ua,.36,1.25,0,.04,.09,.46,0,0,0,2.2),e.p("torus",ua,0,.24,0,2.2,2.2,.6,Math.PI/2,0,0,1.5)},mushroom(t,e){let n=mn(9);for(let i=0;i<4;i++){let s=(n()-.5)*.9,r=(n()-.5)*.9,o=.25+n()*.5;t.p("cyl6",10148036,s,o/2,r,.09,o,.09),e.p("sph",ab,s,o+.04,r,.3+n()*.2,.16,.3+n()*.2,0,0,0,1.5)}},reeds(t){let e=mn(11);for(let n=0;n<7;n++)t.p("box",n%2?5595194:6974020,(e()-.5)*.7,.55,(e()-.5)*.7,.04,1+e()*.5,.04,(e()-.5)*.4,0,(e()-.5)*.4)},deadbush(t){let e=mn(13);for(let n=0;n<8;n++)t.p("box",n%2?Kl:4866098,(e()-.5)*.3,.3,(e()-.5)*.3,.035,.7+e()*.4,.035,(e()-.5)*1.6,0,(e()-.5)*1.6)},bones(t){t.p("sph",nu,.4,.14,.1,.3,.26,.26),t.p("box",nu,-.1,.05,0,.9,.06,.07,0,.3,0);for(let e=0;e<4;e++)t.p("torus",nu,-.35+e*.16,.12,0,.36,.36,.36,0,Math.PI/2,0)},stump(t){t.p("cyl",Kl,0,.22,0,.7,.45,.7),t.p("cyl",6048312,0,.455,0,.6,.02,.6),t.p("cone",Jl,0,.1,0,1.1,.25,1.1)},rubble(t){let e=mn(17);for(let n=0;n<5;n++)t.p("box",n%2?Ni:vi,(e()-.5)*1,.12,(e()-.5)*1,.3+e()*.3,.22+e()*.2,.3+e()*.3,e(),e()*3,e())}},lb={deadtree:4,swamptree:4,deadpine:4,rock:3,grave:3,stall:2,gatearch:2,brazier:2},cb=new Set(["reeds","deadbush","bones","rubble","mushroom","candles","stump"]);function K0(t,e){let n=new si;n.name="props",t.add(n);let i=new Fn({vertexColors:!0}),s=new Yn({vertexColors:!0}),r={value:new Q(0,0,0)},o=new Fn({vertexColors:!0});o.onBeforeCompile=M=>{M.uniforms.uPlayer=r,M.vertexShader=M.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vCanopyW;`).replace("#include <project_vertex>",`#include <project_vertex>
{ vec4 cwp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
cwp = instanceMatrix * cwp;
#endif
cwp = modelMatrix * cwp; vCanopyW = cwp.xyz; }`),M.fragmentShader=M.fragmentShader.replace("#include <common>",`#include <common>
uniform vec3 uPlayer; varying vec3 vCanopyW;`).replace("#include <clipping_planes_fragment>",`#include <clipping_planes_fragment>
{ float cd = distance(vCanopyW.xz, uPlayer.xz + vec2(1.5, 1.5)); float keep = clamp((cd - 5.5) / 4.5, 0.13, 1.0); float dth = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (dth > keep) discard; }`)};let a=new Map;for(let M of e.props){if(!$0[M.t])continue;let d=lb[M.t]||1,b=d>1?((M.v|0)%d+d)%d:0,N=M.t+":"+b,X=a.get(N);X||a.set(N,X={t:M.t,v:b,list:[]}),X.list.push(M)}let l=new Mt,c=new Xn,h=new yn,f=new Q,u=new Q;for(let M of a.values()){let d=new Di,b=new Di,N=new Di;$0[M.t](d,b,M.v,N);let X=M.list.length,J=[];if(!d.empty){let ie=new Vs(d.build(),i,X);ie.castShadow=!cb.has(M.t),ie.receiveShadow=!0,J.push(ie)}if(!b.empty){let ie=new Vs(b.build(),s,X);J.push(ie)}if(!N.empty){let ie=new Vs(N.build(),o,X);ie.castShadow=!0,ie.receiveShadow=!0,J.push(ie)}for(let ie=0;ie<X;ie++){let ae=M.list[ie];h.set(0,ae.r||0,0),c.setFromEuler(h);let V=ae.s||1;l.compose(f.set(ae.x,0,ae.y),c,u.set(V,V,V));for(let he of J)he.setMatrixAt(ie,l)}for(let ie of J)ie.instanceMatrix.needsUpdate=!0,ie.frustumCulled=!1,ie.matrixAutoUpdate=!1,n.add(ie)}{let M=new Di,d=new Di,b=[4011058,4535338,3421758,4864558];for(let N of e.props){if(N.t!=="house")continue;let X=N.w,J=N.h,ie=2.75,ae=mn(900+(N.v|0)),V=X>=J,he=b[(N.v|0)%b.length];M.add(Z0,Ui(N.x,ie,N.y,V?X+.9:J+.9,2+ae()*.5,V?J+.9:X+.9,0,V?0:Math.PI/2,0),he),M.p("box",2761762,N.x,ie+.05,N.y,X+.3,.12,J+.3),M.p("box",5589572,N.x+(ae()-.5)*X*.5,ie+1.6,N.y+(ae()-.5)*J*.3,.7,2.2,.7);let ne=N.y+J/2+.03,we=N.x+X/2+.03,E=Math.max(1,Math.floor(X/3.2));for(let $=0;$<E;$++){let te=N.x-X/2+($+.5)*(X/E)+($===0&&E>1?-.3:.3);ae()<.8&&(d.p("box",16754768,te,1.55,ne,.55,.7,.05,0,0,0,1.7),M.p("box",Kt,te,1.55,ne+.02,.07,.74,.05),M.p("box",Kt,te,1.55,ne+.02,.6,.07,.05))}M.p("box",Kt,N.x,.95,ne,.9,1.9,.08);let C=Math.max(1,Math.floor(J/3.2));for(let $=0;$<C;$++){let te=N.y-J/2+($+.5)*(J/C);ae()<.75&&(d.p("box",16754768,we,1.55,te,.05,.7,.55,0,0,0,1.7),M.p("box",Kt,we+.02,1.55,te,.05,.74,.07))}}if(!M.empty){let N=new Ct(M.build(),i);N.castShadow=!0,N.receiveShadow=!0,N.matrixAutoUpdate=!1,n.add(N)}if(!d.empty){let N=new Ct(d.build(),s);N.matrixAutoUpdate=!1,n.add(N)}}let m=Zl(64),x=e.lights,_=x.length,g=new Float32Array(_*3),p=new Float32Array(_*3),S=new Float32Array(_*2),A=new We;for(let M=0;M<_;M++){let d=x[M];g[M*3]=d.x,g[M*3+1]=(d.h||1)+(d.k==="hearth"?-1.6:.1),g[M*3+2]=d.y,A.set(d.c),p[M*3]=A.r,p[M*3+1]=A.g,p[M*3+2]=A.b,S[M*2]=d.k==="hearth"?9:d.k==="shroom"?2.2:d.k==="way"?4:3.2,S[M*2+1]=M*1.618%6.28}let y=new kt;y.setAttribute("position",new Ht(g,3)),y.setAttribute("color",new Ht(p,3)),y.setAttribute("info",new Ht(S,2));let k=new $t({uniforms:{map:{value:m},time:{value:0},scale:{value:500},dim:{value:1}},vertexShader:`attribute vec2 info; uniform float time; uniform float scale; varying vec3 vC; varying float vF;
      void main(){ vC = color; float fl = 0.85 + 0.15 * sin(time * 9.0 + info.y * 7.0) * sin(time * 5.3 + info.y); vF = fl;
        vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = info.x * fl * scale / -mv.z; }`,fragmentShader:"uniform sampler2D map; uniform float dim; varying vec3 vC; varying float vF; void main(){ float a = texture2D(map, gl_PointCoord).r; gl_FragColor = vec4(vC * a * 0.5 * vF * dim, 1.0); }",vertexColors:!0,blending:ji,depthWrite:!1,transparent:!0}),R=new mo(y,k);R.frustumCulled=!1,n.add(R);let I=[];for(let M of x)I.push({x:M.x,y:M.h||1,z:M.y,k:M.k,i:M.i});return{group:n,emitters:I,glowMat:s,update(M,d,b,N){k.uniforms.time.value=M,k.uniforms.scale.value=d,b!==void 0&&r.value.set(b,0,N)}}}var J0=14,j0=4,hb=6,ru=11,fb=1.5;function Q0(t,e){let n=new Bl(9085144,2761760,.55);t.add(n);let i=new xo(10336511,1.3);i.castShadow=!0,i.shadow.mapSize.set(2048,2048);let s=i.shadow.camera;s.left=-46,s.right=46,s.top=46,s.bottom=-46,s.near=1,s.far=160,i.shadow.bias=-6e-4,i.shadow.normalBias=.04,t.add(i),t.add(i.target);let r=new xo(16765594,0);t.add(r),t.add(r.target);let o=new xo(9416959,.5);t.add(o),t.add(o.target);let a=()=>{let g=new Hl(16777215,0,10,fb);return g.castShadow=!1,t.add(g),g},l=[];for(let g=0;g<J0;g++)l.push({light:a(),src:null,fade:0});let c=[];for(let g=0;g<j0;g++)c.push(a());let h=[];for(let g=0;g<hb;g++)h.push({light:a(),t:0,dur:0,i0:0});let f=e.lights.map((g,p)=>({...g,idx:p,on:!0})),u=new Map,m=0,x=[];function _(g,p,S){return g==="hearth"?.9+.1*Math.sin(p*7+S)*Math.sin(p*3.1)+.05*Math.sin(p*17+S):g==="torch"||g==="fire"||g==="lantern"||g==="brazier"?.86+.12*Math.sin(p*11+S*5)*Math.sin(p*4.3+S)+.06*Math.sin(p*23+S):g==="cold"?.9+.08*Math.sin(p*6+S*3):g==="shroom"?.75+.25*Math.sin(p*1.3+S*2):g==="way"?.85+.15*Math.sin(p*2+S):1}return{hemi:n,moon:i,sun:r,rim:o,setDynamic(g,p){p?(p.idx=1e3+u.size%50,u.set(g,p)):u.delete(g)},flash(g,p,S,A,y,k,R){let I=h[0];for(let M of h){if(M.t>=M.dur){I=M;break}M.dur-M.t<I.dur-I.t&&(I=M)}I.light.position.set(g,p,S),I.light.color.set(A),I.light.distance=k,I.i0=y*ru,I.t=0,I.dur=R},update(g,p,S,A,y,k){let R=Math.round(S),I=Math.round(A);if(i.target.position.set(R,0,I),i.position.set(R+34,62,I-22),i.target.updateMatrixWorld(),r.target.position.set(S,0,A),r.position.set(S-30,16,A-30),r.target.updateMatrixWorld(),o.target.position.set(S,0,A),o.position.set(S-30,20,A-30),o.target.updateMatrixWorld(),m-=g,m<=0){m=.25,x.length=0;let M=[];for(let d of f){let b=Math.hypot(d.x-S,d.y-A);b<46+d.r&&M.push([b-d.r*.6-(d.k==="hearth"?30:0),d])}for(let d of u.values()){let b=Math.hypot(d.x-S,d.y-A);b<50&&M.push([b-20,d])}M.sort((d,b)=>d[0]-b[0]);for(let d=0;d<Math.min(J0,M.length);d++)x.push(M[d][1]);for(let d of l)d.src&&!x.includes(d.src)?d.want=!1:d.src&&(d.want=!0);for(let d of x){if(l.some(N=>N.src===d))continue;let b=l.find(N=>!N.src);if(!b)break;b.src=d,b.fade=0,b.want=!0,b.light.position.set(d.x,d.h||1.5,d.y),b.light.color.set(d.c),b.light.distance=d.r*1.25}}for(let M of l){if(!M.src){M.light.intensity=0;continue}if(M.fade+=(M.want?g:-g)*2.2,M.fade>1&&(M.fade=1),M.fade<=0){M.src=null,M.light.intensity=0;continue}let d=M.src;M.light.position.set(d.x,d.h||1.5,d.y),M.light.intensity=d.i*ru*M.fade*_(d.k,p,d.idx)*(d.k==="hearth"||d.k==="brazier"?1:k)}for(let M=0;M<j0;M++){let d=c[M],b=y[M];if(!b){d.intensity=0;continue}d.position.set(b.x,2.3,b.z),d.color.set(b.c||16763024),d.distance=b.r||13,d.intensity=(b.i||1)*ru*(.94+.06*Math.sin(p*9+M*2))}for(let M of h){if(M.t>=M.dur){M.light.intensity=0;continue}M.t+=g;let d=Math.max(0,1-M.t/M.dur);M.light.intensity=M.i0*d*d}}}}var jl={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};var Oi=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},ub=new po(-1,1,1,-1,0,1),ou=class extends kt{constructor(){super(),this.setAttribute("position",new it([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new it([0,2,0,0,2,0],2))}},db=new ou,wo=class{constructor(e){this._mesh=new Ct(db,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,ub)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}};var So=class extends Oi{constructor(e,n){super(),this.textureID=n!==void 0?n:"tDiffuse",e instanceof $t?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=yo.clone(e.uniforms),this.material=new $t({name:e.name!==void 0?e.name:"unspecified",defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this.fsQuad=new wo(this.material)}render(e,n,i){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=i.texture),this.fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(n),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}};var da=class extends Oi{constructor(e,n){super(),this.scene=e,this.camera=n,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,n,i){let s=e.getContext(),r=e.state;r.buffers.color.setMask(!1),r.buffers.depth.setMask(!1),r.buffers.color.setLocked(!0),r.buffers.depth.setLocked(!0);let o,a;this.inverse?(o=0,a=1):(o=1,a=0),r.buffers.stencil.setTest(!0),r.buffers.stencil.setOp(s.REPLACE,s.REPLACE,s.REPLACE),r.buffers.stencil.setFunc(s.ALWAYS,o,4294967295),r.buffers.stencil.setClear(a),r.buffers.stencil.setLocked(!0),e.setRenderTarget(i),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(n),this.clear&&e.clear(),e.render(this.scene,this.camera),r.buffers.color.setLocked(!1),r.buffers.depth.setLocked(!1),r.buffers.color.setMask(!0),r.buffers.depth.setMask(!0),r.buffers.stencil.setLocked(!1),r.buffers.stencil.setFunc(s.EQUAL,1,4294967295),r.buffers.stencil.setOp(s.KEEP,s.KEEP,s.KEEP),r.buffers.stencil.setLocked(!0)}},Ql=class extends Oi{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}};var ec=class{constructor(e,n){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),n===void 0){let i=e.getSize(new tt);this._width=i.width,this._height=i.height,n=new xn(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:oi}),n.texture.name="EffectComposer.rt1"}else this._width=n.width,this._height=n.height;this.renderTarget1=n,this.renderTarget2=n.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new So(jl),this.copyPass.material.blending=Ki,this.clock=new Vl}swapBuffers(){let e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,n){this.passes.splice(n,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){let n=this.passes.indexOf(e);n!==-1&&this.passes.splice(n,1)}isLastEnabledPass(e){for(let n=e+1;n<this.passes.length;n++)if(this.passes[n].enabled)return!1;return!0}render(e){e===void 0&&(e=this.clock.getDelta());let n=this.renderer.getRenderTarget(),i=!1;for(let s=0,r=this.passes.length;s<r;s++){let o=this.passes[s];if(o.enabled!==!1){if(o.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(s),o.render(this.renderer,this.writeBuffer,this.readBuffer,e,i),o.needsSwap){if(i){let a=this.renderer.getContext(),l=this.renderer.state.buffers.stencil;l.setFunc(a.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),l.setFunc(a.EQUAL,1,4294967295)}this.swapBuffers()}da!==void 0&&(o instanceof da?i=!0:o instanceof Ql&&(i=!1))}}this.renderer.setRenderTarget(n)}reset(e){if(e===void 0){let n=this.renderer.getSize(new tt);this._pixelRatio=this.renderer.getPixelRatio(),this._width=n.width,this._height=n.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,n){this._width=e,this._height=n;let i=this._width*this._pixelRatio,s=this._height*this._pixelRatio;this.renderTarget1.setSize(i,s),this.renderTarget2.setSize(i,s);for(let r=0;r<this.passes.length;r++)this.passes[r].setSize(i,s)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};var tc=class extends Oi{constructor(e,n,i=null,s=null,r=null){super(),this.scene=e,this.camera=n,this.overrideMaterial=i,this.clearColor=s,this.clearAlpha=r,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new We}render(e,n,i){let s=e.autoClear;e.autoClear=!1;let r,o;this.overrideMaterial!==null&&(o=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(r=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:i),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(r),this.overrideMaterial!==null&&(this.scene.overrideMaterial=o),e.autoClear=s}};var ep={name:"LuminosityHighPassShader",shaderID:"luminosityHighPass",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new We(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};var To=class t extends Oi{constructor(e,n,i,s){super(),this.strength=n!==void 0?n:1,this.radius=i,this.threshold=s,this.resolution=e!==void 0?new tt(e.x,e.y):new tt(256,256),this.clearColor=new We(0,0,0),this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let r=Math.round(this.resolution.x/2),o=Math.round(this.resolution.y/2);this.renderTargetBright=new xn(r,o,{type:oi}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let f=0;f<this.nMips;f++){let u=new xn(r,o,{type:oi});u.texture.name="UnrealBloomPass.h"+f,u.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(u);let m=new xn(r,o,{type:oi});m.texture.name="UnrealBloomPass.v"+f,m.texture.generateMipmaps=!1,this.renderTargetsVertical.push(m),r=Math.round(r/2),o=Math.round(o/2)}let a=ep;this.highPassUniforms=yo.clone(a.uniforms),this.highPassUniforms.luminosityThreshold.value=s,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new $t({uniforms:this.highPassUniforms,vertexShader:a.vertexShader,fragmentShader:a.fragmentShader}),this.separableBlurMaterials=[];let l=[3,5,7,9,11];r=Math.round(this.resolution.x/2),o=Math.round(this.resolution.y/2);for(let f=0;f<this.nMips;f++)this.separableBlurMaterials.push(this.getSeperableBlurMaterial(l[f])),this.separableBlurMaterials[f].uniforms.invSize.value=new tt(1/r,1/o),r=Math.round(r/2),o=Math.round(o/2);this.compositeMaterial=this.getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=n,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new Q(1,1,1),new Q(1,1,1),new Q(1,1,1),new Q(1,1,1),new Q(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors;let h=jl;this.copyUniforms=yo.clone(h.uniforms),this.blendMaterial=new $t({uniforms:this.copyUniforms,vertexShader:h.vertexShader,fragmentShader:h.fragmentShader,blending:ji,depthTest:!1,depthWrite:!1,transparent:!0}),this.enabled=!0,this.needsSwap=!1,this._oldClearColor=new We,this.oldClearAlpha=1,this.basic=new Yn,this.fsQuad=new wo(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this.basic.dispose(),this.fsQuad.dispose()}setSize(e,n){let i=Math.round(e/2),s=Math.round(n/2);this.renderTargetBright.setSize(i,s);for(let r=0;r<this.nMips;r++)this.renderTargetsHorizontal[r].setSize(i,s),this.renderTargetsVertical[r].setSize(i,s),this.separableBlurMaterials[r].uniforms.invSize.value=new tt(1/i,1/s),i=Math.round(i/2),s=Math.round(s/2)}render(e,n,i,s,r){e.getClearColor(this._oldClearColor),this.oldClearAlpha=e.getClearAlpha();let o=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),r&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this.fsQuad.material=this.basic,this.basic.map=i.texture,e.setRenderTarget(null),e.clear(),this.fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=i.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this.fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this.fsQuad.render(e);let a=this.renderTargetBright;for(let l=0;l<this.nMips;l++)this.fsQuad.material=this.separableBlurMaterials[l],this.separableBlurMaterials[l].uniforms.colorTexture.value=a.texture,this.separableBlurMaterials[l].uniforms.direction.value=t.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[l]),e.clear(),this.fsQuad.render(e),this.separableBlurMaterials[l].uniforms.colorTexture.value=this.renderTargetsHorizontal[l].texture,this.separableBlurMaterials[l].uniforms.direction.value=t.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[l]),e.clear(),this.fsQuad.render(e),a=this.renderTargetsVertical[l];this.fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this.fsQuad.render(e),this.fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,r&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(i),this.fsQuad.render(e)),e.setClearColor(this._oldClearColor,this.oldClearAlpha),e.autoClear=o}getSeperableBlurMaterial(e){let n=[];for(let i=0;i<e;i++)n.push(.39894*Math.exp(-.5*i*i/(e*e))/e);return new $t({defines:{KERNEL_RADIUS:e},uniforms:{colorTexture:{value:null},invSize:{value:new tt(.5,.5)},direction:{value:new tt(.5,.5)},gaussianCoefficients:{value:n}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`#include <common>
				varying vec2 vUv;
				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float gaussianCoefficients[KERNEL_RADIUS];

				void main() {
					float weightSum = gaussianCoefficients[0];
					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * weightSum;
					for( int i = 1; i < KERNEL_RADIUS; i ++ ) {
						float x = float(i);
						float w = gaussianCoefficients[i];
						vec2 uvOffset = direction * invSize * x;
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += (sample1 + sample2) * w;
						weightSum += 2.0 * w;
					}
					gl_FragColor = vec4(diffuseSum/weightSum, 1.0);
				}`})}getCompositeMaterial(e){return new $t({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`varying vec2 vUv;
				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor(const in float factor) {
					float mirrorFactor = 1.2 - factor;
					return mix(factor, mirrorFactor, bloomRadius);
				}

				void main() {
					gl_FragColor = bloomStrength * ( lerpBloomFactor(bloomFactors[0]) * vec4(bloomTintColors[0], 1.0) * texture2D(blurTexture1, vUv) +
						lerpBloomFactor(bloomFactors[1]) * vec4(bloomTintColors[1], 1.0) * texture2D(blurTexture2, vUv) +
						lerpBloomFactor(bloomFactors[2]) * vec4(bloomTintColors[2], 1.0) * texture2D(blurTexture3, vUv) +
						lerpBloomFactor(bloomFactors[3]) * vec4(bloomTintColors[3], 1.0) * texture2D(blurTexture4, vUv) +
						lerpBloomFactor(bloomFactors[4]) * vec4(bloomTintColors[4], 1.0) * texture2D(blurTexture5, vUv) );
				}`})}};To.BlurDirectionX=new tt(1,0);To.BlurDirectionY=new tt(0,1);var pb={uniforms:{tDiffuse:{value:null},time:{value:0},exposure:{value:1},tint:{value:new Q(1,1,1)},vignette:{value:.9},grain:{value:.035},sat:{value:1.05},flash:{value:new Q(0,0,0)},dark:{value:0}},vertexShader:"varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`
    uniform sampler2D tDiffuse; uniform float time, exposure, vignette, grain, sat, dark; uniform vec3 tint, flash; varying vec2 vUv;
    vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb * exposure;
      c *= tint;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, sat);
      // lift shadows slightly toward blue so darkness reads as night, not as nothing
      c += vec3(0.004, 0.007, 0.014) * (1.0 - dark);
      c = aces(c);
      vec2 q = vUv - 0.5; float v = smoothstep(0.86, 0.22, length(q * vec2(1.0, 1.12)));
      c *= mix(1.0, v, vignette);
      c += flash * (1.0 - v * 0.6);
      c = pow(c, vec3(1.0 / 2.2));
      c += (hash(vUv * vec2(1920.0, 1080.0) + fract(time) * 91.7) - 0.5) * grain;
      gl_FragColor = vec4(c, 1.0);
    }`};function tp(t,e,n){let i=t.getDrawingBufferSize(new tt),s=new xn(i.x,i.y,{type:oi,samples:4}),r=new ec(t,s);r.addPass(new tc(e,n));let o=new To(new tt(i.x,i.y),.55,.6,1.08);r.addPass(o);let a=new So(pb);return r.addPass(a),{composer:r,bloom:o,grade:a,setSize(l,c,h){r.setPixelRatio(h),r.setSize(l,c)},render(l,c){a.uniforms.time.value=c,r.render(l)}}}var mb=[13617336,5941759,16766810,16742954],gb={warden:14263361,kindler:16742970,nightjar:8376761},xb={husk:"biped",hound:"quad",ashwing:"fly",bloat:"blob",thorn:"plant",witch:"biped",rootling:"crawl",brute:"biped",knight:"biped",wraith:"float",chanter:"biped",eye:"float",suneater:"biped"},yb={quarter:[6965802,13213808],gambler:[4864602,10128048],keeper:[9058844,16756848],smith:[3816516,11569776]},pa=new Mt,nc=new Xn,ic=new yn,rp=new Q,op=new Q,Gs=new Q,np=new ut,au=class{constructor(){this.pos=[],this.nor=[],this.col=[],this.emi=[],this.idx=[],this.n=0}add(e,n,i){let s=e.attributes.position,r=e.attributes.normal;np.getNormalMatrix(n);let o=0,a=0,l=0,c,h,f;if(i.userData.glow)c=i.color.r,h=i.color.g,f=i.color.b;else{o=i.color.r,a=i.color.g,l=i.color.b;let m=i.emissive?i.emissiveIntensity:0;c=m?i.emissive.r*m:0,h=m?i.emissive.g*m:0,f=m?i.emissive.b*m:0}for(let m=0;m<s.count;m++)Gs.fromBufferAttribute(s,m).applyMatrix4(n),this.pos.push(Gs.x,Gs.y,Gs.z),Gs.fromBufferAttribute(r,m).applyMatrix3(np).normalize(),this.nor.push(Gs.x,Gs.y,Gs.z),this.col.push(o,a,l),this.emi.push(c,h,f);let u=e.index;if(u)for(let m=0;m<u.count;m++)this.idx.push(u.getX(m)+this.n);else for(let m=0;m<s.count;m++)this.idx.push(m+this.n);this.n+=s.count}build(){let e=new kt;return e.setAttribute("position",new it(this.pos,3)),e.setAttribute("normal",new it(this.nor,3)),e.setAttribute("color",new it(this.col,3)),e.setAttribute("emi",new it(this.emi,3)),e.setIndex(this.idx),e.computeBoundingSphere(),e}};function vb(t){t.uniforms.uAdd=this.userData.uAdd,t.uniforms.uTint=this.userData.uTint,t.uniforms.uEmiK=this.userData.uEmiK,t.vertexShader=t.vertexShader.replace("#include <common>",`#include <common>
attribute vec3 emi; varying vec3 vEmi;`).replace("#include <begin_vertex>",`#include <begin_vertex>
vEmi = emi;`),t.fragmentShader=t.fragmentShader.replace("#include <common>",`#include <common>
uniform vec3 uAdd; uniform vec4 uTint; uniform float uEmiK; varying vec3 vEmi;`).replace("#include <color_fragment>",`#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, uTint.rgb, uTint.a);`).replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
totalEmissiveRadiance += vEmi * uEmiK + uAdd;`)}function Er(t,e,n,i,s){let r=new Fn({vertexColors:!0}),o=new We(t).multiplyScalar(e),a=new We(n);return r.userData.uAdd={value:new Q(o.r,o.g,o.b)},r.userData.uTint={value:new Tt(a.r,a.g,a.b,i)},r.userData.uEmiK={value:s?0:1},r.onBeforeCompile=vb,s&&(r.transparent=!0,r.opacity=.27,r.depthWrite=!1),r}var lu={"":Er(0,0,0,0),flash:Er(16770764,.42,0,0),frost:Er(1718886,.6,9422079,.55),phased:Er(4877008,.35,9417983,.75,!0),hover:Er(16769712,.16,0,0),burn:Er(16734736,.3,0,0),fuse:Er(16738832,.8,0,0)},ip={biped:[.75,1.9,.5],quad:[.55,1,1.4],fly:[1.6,.3,.7],blob:[1.4,1.7,1.4],plant:[.8,1.9,.8],float:[.9,1.9,.9],crawl:[.7,.7,.8],none:[.6,1.6,.6]},_b={rotation:{x:0,y:0,z:0}};function Re(t,e,n,i,s,r,o,a,l,c,h=0,f=0,u=0){if(t&&!i.transparent){ic.set(h,f,u),nc.setFromEuler(ic),pa.compose(rp.set(s,r,o),nc,op.set(a,l,c));let x=e;e.isVirtual&&(pa.premultiply(e.m),x=e.target);let _=x.userData.bucket;return _||(_=x.userData.bucket=new au,t.groups.push(x)),_.add(hn[n]||hn.box,pa,i),null}let m=new Ct(hn[n]||hn.box,i);return m.position.set(s,r,o),m.scale.set(a,l,c),m.rotation.set(h,f,u),m.castShadow=!1,m.userData.base=i,(e.isVirtual?e.target:e).add(m),m}function vn(t,e=0,n=0,i=0){let s=new si;return s.position.set(e,n,i),t.add(s),s}function Ar(t,e=0,n=0,i=0){let s=new Mt().makeTranslation(e,n,i);return t.isVirtual?{isVirtual:!0,target:t.target,m:t.m.clone().multiply(s)}:{isVirtual:!0,target:t,m:s}}function bb(t){for(let e of t.groups){let n=e.userData.bucket;if(e.userData.bucket=null,!n||!n.n)continue;let i=new Ct(n.build(),lu[""]);i.castShadow=!1,e.add(i),t.meshes.push(i)}t.groups.length=0}function qs(t,e){let n=e.w||1,i=t.body,s=e.emi||0,r=f=>s?nt(f,f,s):nt(f),o=r(e.skin),a=r(e.cloth),l=r(e.legs||e.cloth);e.robe?(Re(t,i,"taper",a,0,.55,0,.95*n,1.1,.95*n),t.legL=vn(i,-.18,.5,0),t.legR=vn(i,.18,.5,0)):(t.legL=vn(i,-.17*n,.85,0),t.legR=vn(i,.17*n,.85,0),Re(t,t.legL,"box",l,0,-.42,0,.23*n,.86,.26),Re(t,t.legR,"box",l,0,-.42,0,.23*n,.86,.26)),t.torso=Re(t,i,"box",a,0,1.22,0,.64*n,.72,.38*(e.d||1)),t.head=Ar(i,0,1.8,.02),Re(t,t.head,"sph",o,0,0,0,.4,.42,.4),t.armL=vn(i,-.42*n,1.5,0),t.armR=vn(i,.42*n,1.5,0);let c=e.arm||.18,h=e.armLen||.68;Re(t,t.armL,"box",e.sleeve?a:o,0,-h/2,0,c,h,c),Re(t,t.armR,"box",e.sleeve?a:o,0,-h/2,0,c,h,c),t.handL=Ar(t.armL,0,-h,0),t.handR=Ar(t.armR,0,-h,0)}function cu(t,e,n,i,s){let r=s>=3?nt(14725248,16738848,1.45):s===2?nt(14209184,16760896,.55):s===1?nt(11057360,3170464,.25):nt(10527916);s>=3&&(t.sunforged=!0);let o=nt(4863526),a=1+i*.15;if(n==="sword")Re(t,e,"box",r,0,0,.62*a,.09,.03,1.05*a),Re(t,e,"box",o,0,0,.08,.34,.06,.07);else if(n==="axe")Re(t,e,"box",o,0,0,.45*a,.07,.07,1.05*a),Re(t,e,"box",r,0,.12,.85*a,.05,.42+i*.1,.34);else if(n==="mace")Re(t,e,"box",o,0,0,.42*a,.07,.07,.95*a),Re(t,e,i?"cyl":"ico",r,0,0,.92*a,.3+i*.08,.3+i*.08,.3+i*.08);else if(n==="staff")Re(t,e,"cyl6",o,0,.35,.08,.08,2.1,.08),Re(t,e,"ico",lt(s>=3?16756800:16742960,2.4),0,1.5,.08,.24+i*.06,.3,.24+i*.06);else if(n==="wand")Re(t,e,"cyl6",o,0,0,.3,.06,.06,.6,Math.PI/2),Re(t,e,"ico",lt(i?16769152:16742960,2.4),0,0,.66,.15,.15,.15);else if(n==="bow"){let l=s>=2?r:nt(i===2?2762288:5914664);Re(t,e,"box",l,0,.36,.12,.06,.8*a,.07,.38),Re(t,e,"box",l,0,-.36,.12,.06,.8*a,.07,-.38),Re(t,e,"box",nt(14209216),0,0,-.02,.015,1.4*a,.015)}}function Mb(t,e){let n=pt[e.c]?e.c:"warden",i=e.look||[],[s,r,o,a,l,c,h,f,u,m]=i,x=gb[n],_=n==="warden"?9073752:n==="kindler"?10107424:4156e3,g=n==="warden"?1.22:n==="kindler"?.98:.9;if(c==="plate"?_=h?10791608:9080730:c==="hide"?_=h?6968384:8019522:c==="robe"&&(_=h?11023434:n==="kindler"?10107424:6705786),qs(t,{emi:.18,w:g,skin:14202004,cloth:_,legs:n==="kindler"?_:4867650,robe:n==="kindler"||c==="robe",sleeve:!0,arm:n==="warden"?.22:.17}),Re(t,t.body,"box",nt(x,x,.6),0,1,0,.68*g,.12,.42),Re(t,t.body,"box",nt(x,x,.6),0,1.45,-.2,.5*g,.5,.04),n==="warden"||c==="plate"){let y=nt(f>=2?12623968:9080732,f>=2?16756800:0,.4);Re(t,t.body,"sph",y,-.46*g,1.55,0,.36,.26,.4),Re(t,t.body,"sph",y,.46*g,1.55,0,.36,.26,.4)}n==="nightjar"&&Re(t,t.body,"box",nt(2372399),0,1.15,-.24,.6,1,.05,.12);let p=y=>nt(y,l>=2?16756800:0,.35);if(a==="helm")Re(t,t.head,"sph",p(9080732),0,.06,0,.47,.44,.47),Re(t,t.head,"box",p(6975096),0,.02,.2,.3,.08,.1);else if(a==="circlet")Re(t,t.head,"torus",lt(16760912,1.8),0,.13,0,.46,.46,.5,Math.PI/2);else if(a==="cowl"||a==="hood"||n==="nightjar"||n==="kindler"){let y=a==="cowl"?4864556:n==="kindler"?5906452:2372399;Re(t,t.head,"cone",p(y),0,.14,-.04,.54,.6,.56)}else Re(t,t.head,"box",nt(3812384),0,.14,-.03,.4,.18,.4);let S=i.length>0,A=S?s:n==="warden"?"sword":n==="kindler"?"staff":"bow";if(A==="bow"?cu(t,t.handL,"bow",r|0,o|0):A&&cu(t,t.handR,A,r|0,o|0),n==="nightjar"&&(t.ranged=!0),n==="kindler"&&(t.ranged=!0),u==="shield"||!S&&n==="warden"){let y=nt(m>=2?12098128:6975612,m>=2?16756800:0,.4);Re(t,t.handL,"box",y,-.08,.2,.16,.08,.85,.66),Re(t,t.handL,"sph",nt(x,x,.4),-.14,.2,.16,.08,.26,.26)}else u==="lantern"?Re(t,t.handL,"box",lt(16756832,2.2),0,-.12,.1,.16,.22,.16):(u==="quiver"||!S&&n==="nightjar")&&Re(t,t.body,"cyl6",nt(4863526),.16,1.4,-.3,.16,.7,.16,0,0,.35);n==="kindler"&&Re(t,t.body,"ico",lt(16744496,2.2),0,1.3,.21,.13,.13,.08),t.h=2.1*1.15,t.scale=1.15,t.rig="biped"}var sp={husk(t){qs(t,{emi:.16,w:1.05,skin:11843740,cloth:8814700,legs:6973014,arm:.17,armLen:.9}),t.pose="shamble",Re(t,t.head,"box",lt(14221200,2.2),0,.03,.19,.24,.07,.04),Re(t,t.body,"box",lt(12116080,1.3),0,1.3,.2,.12,.3,.02)},hound(t){let e=nt(10120792,10120792,.16),n=t.body;Re(t,n,"box",e,0,.75,0,.55,.55,1.4),Re(t,n,"box",lt(16734744,2),0,1.05,-.1,.16,.08,1),t.head=Ar(n,0,.9,.75),Re(t,t.head,"box",e,0,0,.15,.4,.36,.55),Re(t,t.head,"box",lt(16752688,2.4),0,.06,.41,.34,.07,.05),t.legs=[[-.2,.5],[.2,.5],[-.2,-.5],[.2,-.5]].map(([i,s])=>{let r=vn(n,i,.6,s);return Re(t,r,"box",e,0,-.3,0,.14,.6,.14),r}),Re(t,n,"box",e,0,.9,-.8,.08,.08,.5,.6)},ashwing(t){let e=t.body,n=nt(9077908,9077908,.16);Re(t,e,"ico",n,0,0,0,.45,.4,.7),Re(t,e,"box",lt(16740400,2),0,.05,.33,.24,.05,.05),t.wings=[-1,1].map(i=>{let s=vn(e,i*.15,.05,0);return Re(t,s,"box",nt(6445680,6445680,.14),i*.6,0,0,1.2,.04,.7),s}),t.flyH=1.7},bloat(t){let e=t.body;t.belly=Re(t,e,"sph",nt(9067066,16734736,.35),0,.95,0,1.5,1.4,1.5);for(let n=0;n<6;n++){let i=n*1.05;Re(t,e,"sph",lt(16747040,1.8),Math.cos(i)*.6,.95+Math.sin(n*2.3)*.45,Math.sin(i)*.6,.28,.28,.28)}Re(t,e,"sph",nt(6965812),0,1.75,.2,.45,.4,.45),Re(t,e,"box",nt(4863014),-.3,.15,0,.22,.3,.3),Re(t,e,"box",nt(4863014),.3,.15,0,.22,.3,.3)},thorn(t){let e=t.body,n=nt(6064732,6064732,.16);Re(t,e,"taper",n,0,.7,0,.5,1.4,.5),t.head=Ar(e,0,1.5,.1),Re(t,t.head,"ico",nt(8824924,8824924,.16),0,0,0,.7,.6,.8),Re(t,t.head,"sph",lt(13172560,2.2),0,0,.34,.3,.3,.16);for(let i=0;i<7;i++){let s=i*.9;Re(t,t.head,"cone4",nt(2108962),Math.cos(s)*.36,.2+Math.sin(i)*.15,Math.sin(s)*.36,.1,.5,.1,Math.sin(s)*1.1,0,-Math.cos(s)*1.1)}for(let i=0;i<4;i++){let s=i*1.57+.5;Re(t,e,"box",n,Math.cos(s)*.4,.1,Math.sin(s)*.4,.12,.14,.7,0,-s+1.57,0)}},witch(t){qs(t,{emi:.15,w:.9,skin:11061420,cloth:4877922,robe:!0,sleeve:!0}),Re(t,t.head,"cone",nt(1845284),0,.42,0,.7,.95,.7,-.15),Re(t,t.head,"cyl",nt(1845284),0,.1,0,.85,.05,.85),Re(t,t.handR,"cyl6",nt(3813414),0,.3,.06,.07,1.9,.07),Re(t,t.handR,"ico",lt(5308336,2.2),0,1.35,.06,.26,.26,.26),t.ranged=!0},rootling(t){let e=t.body;Re(t,e,"ico",nt(9072720,9072720,.16),0,.45,0,.7,.6,.8),Re(t,e,"box",lt(16765008,1.8),0,.5,.36,.3,.07,.05),t.legs=[[-.3,.2],[.3,.2],[-.3,-.2],[.3,-.2]].map(([n,i])=>{let s=Ar(e,n,.4,i);return Re(t,s,"box",nt(3352604),n*.5,-.2,0,.08,.5,.08,0,0,n*1.2),_b}),Re(t,e,"cone4",nt(3494458),0,.95,-.1,.16,.5,.16)},brute(t){qs(t,{emi:.15,w:1.55,d:1.5,skin:9347198,cloth:6715486,legs:5135432,arm:.34,armLen:.95}),Re(t,t.body,"sph",nt(8031340,8031340,.15),0,1.55,-.15,1.2,.8,.9),Re(t,t.handR,"taper",nt(3813414),0,0,.55,.32,1.3,.32,Math.PI/2),Re(t,t.handR,"ico",nt(6053480),0,0,1.2,.6,.6,.6),Re(t,t.head,"box",lt(12582768,2.2),0,.02,.19,.26,.07,.04)},knight(t){qs(t,{emi:.15,w:1.15,skin:11581124,cloth:9081508,legs:6975616,sleeve:!0,arm:.2}),Re(t,t.head,"sph",nt(11054780,11054780,.15),0,.05,0,.48,.5,.48),Re(t,t.head,"box",lt(8433919,2.4),0,.02,.22,.28,.06,.04),Re(t,t.head,"cone4",nt(6975612),0,.4,0,.14,.4,.14),Re(t,t.body,"box",nt(10134194,10134194,.15),0,.95,.52,.95,1.6,.1),Re(t,t.body,"box",lt(8433919,1.2),0,1.1,.58,.1,.7,.02),Re(t,t.body,"box",lt(8433919,1.2),0,1.25,.58,.4,.1,.02),cu(t,t.handR,"sword",1,0)},wraith(t){let e=t.body,n=nt(6971552,8018144,.55);Re(t,e,"cone",n,0,.2,0,1,2,1,Math.PI),Re(t,e,"sph",n,0,1.25,0,.7,.6,.6),t.head=Ar(e,0,1.6,.05),Re(t,t.head,"cone",nt(4866672,4866672,.3),0,.1,0,.6,.7,.6),Re(t,t.head,"box",lt(13152511,2.6),0,0,.2,.3,.08,.05),t.armL=vn(e,-.4,1.3,0),t.armR=vn(e,.4,1.3,0),Re(t,t.armL,"box",n,0,-.4,.1,.1,.9,.1),Re(t,t.armR,"box",n,0,-.4,.1,.1,.9,.1),t.flyH=.6},chanter(t){qs(t,{w:1,skin:12103840,cloth:11577488,robe:!0,sleeve:!0}),Re(t,t.head,"cone",nt(9077360),0,.3,0,.5,.9,.5),Re(t,t.handR,"cyl",nt(12095552,16756800,.5),0,-.2,.15,.5,.5,.5),Re(t,t.handR,"sph",nt(12095552,16756800,.5),0,.06,.15,.5,.3,.5),t.ring=Re(null,t.root,"ring",lt(7067135,1.4,.5),0,.08,0,5,5,1,-Math.PI/2),t.ranged=!0},eye(t){let e=t.body;Re(t,e,"sph",nt(4860506,3807840,.5),0,0,0,1.3,1.3,1.3),Re(t,e,"sph",lt(13664511,2.2),0,0,.5,.7,.7,.4),Re(t,e,"sph",nt(525324),0,0,.66,.3,.42,.12);for(let n=0;n<5;n++){let i=n*1.256;Re(t,e,"taper",nt(2759220),Math.cos(i)*.35,-.9,Math.sin(i)*.35,.14,1,.14,Math.sin(i)*.3,0,-Math.cos(i)*.3)}t.flyH=1.7},suneater(t){qs(t,{emi:.3,w:1.3,d:1.3,skin:4862008,cloth:5909040,robe:!0,sleeve:!0,arm:.24,armLen:.9}),Re(t,t.body,"box",lt(16730648,1.8),0,1.25,.2,.3,.42,.04);for(let e=0;e<7;e++){let n=(e/6-.5)*2.6;Re(t,t.head,"cone4",lt(16756784,2),Math.sin(n)*.26,.32,Math.cos(n)*.26-.05,.09,.4+e%2*.16,.09)}Re(t,t.head,"box",lt(16734752,2.4),0,.02,.19,.24,.05,.03),t.halo=vn(t.body,0,2,-.45),Re(t,t.halo,"torus",lt(16738848,1.7),0,0,0,2.1,2.1,1.2),Re(t,t.halo,"disc",nt(0),0,0,-.02,1.9,1.9,1);for(let e=0;e<12;e++){let n=e*.5236;Re(t,t.halo,"box",lt(16747056,1.5),Math.cos(n)*1.3,Math.sin(n)*1.3,0,.5,.05,.03,0,0,n)}Re(t,t.handR,"cyl6",nt(1708052),0,.3,.1,.09,2.4,.09),Re(t,t.handR,"cone4",lt(16734752,2.2),0,1.7,.1,.22,.6,.22)}};function ap(t){let e=t.G,n=t.scene,i=new Map,s=new Map,r=lt(16773312,1.2,.35),o=[],a=new Vs(hn.cyl,new Yn({colorWrite:!1,depthWrite:!1}),320);a.castShadow=!0,a.frustumCulled=!1,a.count=0,n.add(a);let l=0;function c(x){if(!x||i.has(x.id))return;let _={e:x,root:new si,meshes:[],groups:[],var:"",phase:Math.random()*6,ry:tu(x.f||0),h:1.9,scale:1,flyH:0,rig:"none"};_.body=vn(_.root);try{if(x.k==="p")Mb(_,x);else if(x.k==="m"){let g=Rt[x.t]||Rt.husk;if((sp[x.t]||sp.husk)(_),_.rig=xb[x.t]||"biped",_.scale=(g.scale||1)*(x.el===2?1.28:1),_.h=(_.rig==="biped"?2.1:1.4)*_.scale+_.flyH,x.el===2||x.el===3){let p=x.el===3?16734752:parseInt(((Is[(x.af||[])[0]]||{}).color||"#ffd75a").slice(1),16);_.aura=Re(null,_.root,"ring",lt(p,1.6,.7),0,.07,0,g.r*3.6+.6,g.r*3.6+.6,1,-Math.PI/2),_.auraC=p}}else if(x.k==="n"){let g=yb[x.t]||[5921370,12632256];qs(_,{w:1.05,skin:13214596,cloth:g[0],robe:x.t!=="smith",sleeve:!0}),Re(_,_.head,"cone",nt(g[0]),0,.14,-.04,.54,.5,.56),_.marker=Re(null,_.root,"cone4",lt(16769184,1.8),0,2.9,0,.3,.4,.3,Math.PI),_.rig="biped",_.h=2.1}else if(x.k==="l"){let g=x.it?x.it.rar|0:0,p=x.g?16764992:x.fl?16728128:mb[g];if(x.g)for(let y=0;y<5;y++)Re(_,_.body,"cyl",lt(16760880,1.5),Math.cos(y*1.3)*.16,.05+y%2*.05,Math.sin(y*1.3)*.16,.2,.05,.2);else x.fl?(Re(_,_.body,"sph",lt(16724016,1.7),0,.2,0,.3,.34,.3),Re(_,_.body,"cyl6",nt(9076848),0,.42,0,.1,.16,.1)):(Re(_,_.body,"box",nt(5917240,p,.5),0,.2,0,.5,.34,.36,0,.5,0),Re(_,_.body,"box",lt(p,1.5),0,.2,0,.54,.08,.4,0,.5,0));let S=x.it?1.6+g*1.7:.9;_.beam=Re(null,_.root,"cyl",lt(p,1+g*.5,.3+g*.08),0,S/2,0,.1+g*.05,S,.1+g*.05),_.rig="loot",_.h=.6,_.born=t.time;let A=s.get(x.id);A&&(_.drop=A,s.delete(x.id))}else if(x.k==="o"){let g=nt(3027e3);for(let p=0;p<3;p++)Re(_,_.body,"box",g,Math.cos(p*2.094)*.3,.6,Math.sin(p*2.094)*.3,.1,1.3,.1);Re(_,_.body,"cyl",g,0,1.3,0,1.2,.34,1.2),_.flame=Re(null,_.root,"ico",lt(16752704,1.7),0,1.7,0,.5,.65,.5),_.rig="obj",_.h=2}}catch(g){console.error("actor build",x.k,x.t,g),_.rig="none"}try{bb(_)}catch(g){console.error("actor merge",g)}_.sh=ip[_.rig]||(_.rig==="loot"||_.rig==="obj"?null:ip.none),_.root.scale.setScalar(_.scale),_.root.position.set(x.x||0,_.flyH,x.y||0),n.add(_.root),i.set(x.id,_)}function h(x){let _=i.get(x.id);if(_){n.remove(_.root),i.delete(x.id);for(let g of _.meshes)g.geometry.dispose();x.k==="o"&&t.lights.setDynamic(x.id,null)}}function f(x,_){if(x.var===_)return;x.var=_;let g=lu[_]||lu[""];for(let p of x.meshes)p.material=g}function u(x,_){let g=e.now||_,p=e.mouse?e.mouse.hover:0,S=e.me,A=t.lanterns;o.length=0,l=0,S&&!(S.st&Ze.DEAD)&&A.push({x:S.x,z:S.y,i:.5,r:14,c:16758904});for(let y of i.values()){let k=y.e,R=y.root,I=y.body,M=k.st|0,d=!!(k.dead||M&Ze.DEAD);if(Math.abs(k.x-t.tx)>45||Math.abs(k.y-t.tz)>45){R.visible=!1;continue}if(R.visible=!0,y.rig==="loot"){let B=k.x,de=k.y,xe=0;if(y.drop){let F=(t.time-y.drop.t)/.45;F>=1?y.drop=null:(B=y.drop.x+(k.x-y.drop.x)*F,de=y.drop.y+(k.y-y.drop.y)*F,xe=Math.sin(F*Math.PI)*1.6)}R.position.set(B,xe,de),I.rotation.y=_*1.5+y.phase,I.position.y=.12+Math.sin(_*3+y.phase)*.06,y.beam.material=y.beam.userData.base,y.beam.scale.x=y.beam.scale.z=(.12+((k.it?k.it.rar:0)|0)*.05)*(p===k.id?2:1)*(.85+.15*Math.sin(_*5+y.phase));continue}if(y.rig==="obj"){R.position.set(k.x,0,k.y);let B=!!k.s;y.flame.visible=B,B&&(y.flame.scale.y=1+Math.sin(_*13+y.phase)*.2,y.flame.rotation.y=_*3),B!==y.lit&&(y.lit=B,t.lights.setDynamic(k.id,B?{x:k.x,y:k.y,c:16752704,r:17,i:1.9,h:2.4,k:"brazier"}:null));continue}y.ry=X0(y.ry,tu(k.f||0),Math.min(1,x*14)),R.rotation.y=y.ry;let b=Math.hypot(k.vx||0,k.vy||0),N=!!k.moving&&!d;y.phase+=x*(N?Math.max(5,b*1.7)/Math.sqrt(y.scale):0);let X=N?Math.sin(y.phase):0,J=0,ie=0,ae="",V=k.act;if(V&&!d){let B=g-V.t0,de=Math.max(.12,V.dur||.3);if(ae=V.key,V.type==="matk"){if(B<de)J=B/de;else if(B<de+.28&&(ie=1-(B-de)/.28,y.swT!==V.t0&&(ae==="melee"||ae==="cleave"||ae==="swoop"))){y.swT=V.t0;let xe=((Rt[k.t]||{}).range||1.6)+.5;t.fx.swoosh(k.x,k.y,V.dir!=null?V.dir:k.f||0,xe,1.7,16763040)}}else{let xe=B/de;xe<.3?J=xe/.3:xe<1&&(ie=1-(xe-.3)/.7)}}let he=g-(k.hitT||-9),ne=k.x,we=k.y,E=y.flyH*y.scale;if(he<.14&&he>=0){let B=(1-he/.14)*.22;ne+=Math.cos(k.hitDir||0)*B,we+=Math.sin(k.hitDir||0)*B}I.rotation.set(0,0,0),I.position.set(0,0,0),I.scale.set(1,1,1);let C=M&Ze.STUN&&!d;C&&(I.rotation.z=Math.sin(_*9+y.phase)*.12);let $=y.rig;if($==="biped"){let B=y.pose==="shamble"?-1.1:0;I.position.y=N?Math.abs(Math.sin(y.phase))*.07:Math.sin(_*2+y.phase)*.018,I.rotation.x=(N?.1:0)-J*.18+ie*.32,I.position.z=ie*.3,y.legL.rotation.x=X*.75,y.legR.rotation.x=-X*.75,y.ranged?(y.armL.rotation.x=-X*.4-(J+ie)*1.5,y.armR.rotation.x=X*.4-J*1.2-ie*1.5,y.armR.rotation.z=0):(y.armL.rotation.x=-X*.6+B-(ae==="slam"||ae==="quake"?J*2.6-ie*.6:0),y.armR.rotation.x=X*.6+B-J*2.7-ie*.9,y.armR.rotation.z=(J-ie)*.5),y.halo&&(y.halo.rotation.z=_*.25,y.halo.scale.setScalar(1+Math.sin(_*2)*.04+J*.15)),y.ring&&y.ring.scale.setScalar(1.5+Math.sin(_*2.2)*.15)}else if($==="quad"||$==="crawl"){let B=y.legs;B[0].rotation.x=X*.8,B[3].rotation.x=X*.8,B[1].rotation.x=-X*.8,B[2].rotation.x=-X*.8,I.position.y=(N?Math.abs(Math.sin(y.phase*2))*.06:0)-J*.2+ie*.5,I.rotation.x=J*.25-ie*.4,I.position.z=-J*.25+ie*.4}else if($==="fly"){let B=Math.sin(_*19+y.phase)*.8;y.wings[0].rotation.z=-B,y.wings[1].rotation.z=B,E+=Math.sin(_*3+y.phase)*.2-ie*.9,I.rotation.x=ie*.6-J*.3}else if($==="blob"){let B=ae==="fuse"?Math.max(J,ie):0,de=1+Math.sin(_*(4+B*22)+y.phase)*(.04+B*.08)+B*.3;I.scale.set(de,1/Math.sqrt(de)+(N?Math.sin(y.phase*2)*.05:0),de),I.rotation.z=X*.1,y.fusing=B>0}else $==="plant"?(I.rotation.z=Math.sin(_*1.7+y.phase)*.06+X*.08,I.rotation.x=-J*.45+ie*.5,I.scale.y=1+J*.12):$==="float"&&(E+=Math.sin(_*2.2+y.phase)*.15,I.rotation.x=-J*.25+ie*.35,y.armR&&(y.armR.rotation.x=-.5-J*2.2-ie*.8,y.armL.rotation.x=-.5-J*.6),k.t==="eye"&&I.scale.setScalar(1+J*.18));if(d){let B=Math.max(0,g-(k.deadT||0));if(k.k==="p")I.rotation.x=-Math.min(1,B/.4)*1.45,I.position.y=.2;else{let de=Math.min(1,B/.35);$==="biped"?(I.rotation.x=-de*1.5,I.position.y=de*.25):(I.scale.set(1+de*.3,1-de*.75,1+de*.3),E*=1-de);let xe=B<.9?0:Math.min(1,(B-.9)/1);if(xe!==y.dis&&(y.dis=xe,R.scale.setScalar(y.scale*(1-xe*.97)),xe>0&&xe<1&&Math.random()<.3&&t.fx.emit(ne+(Math.random()-.5)*.6,.3,we+(Math.random()-.5)*.6,0,1.2+Math.random(),0,16742960,1,.22,.5,0)),xe>=1){R.visible=!1;continue}}y.aura&&(y.aura.visible=!1),y.ring&&(y.ring.visible=!1)}else if(y.aura){y.aura.rotation.z=_*.6;let B=(y.e.el===3?2.6:3)*(1+Math.sin(_*3+y.phase)*.06);y.aura.scale.set(B,B,1)}if(R.position.set(ne,E,we),y.sh&&l<320){let B=y.sh,de=B[1]*y.scale*(d?.3:1);ic.set(0,y.ry,0),nc.setFromEuler(ic),pa.compose(rp.set(ne,E+de/2,we),nc,op.set(B[0]*y.scale,de,B[2]*y.scale)),a.setMatrixAt(l++,pa)}let te="";if(he>=0&&he<.09?te="flash":M&Ze.PHASED?te="phased":y.fusing?te="fuse":p===k.id&&!d?te="hover":M&Ze.SLOW?te="frost":M&Ze.BURN&&(te="burn"),f(y,te),C){if(!y.stars){y.stars=vn(R,0,0,0);for(let B=0;B<5;B++)Re(null,y.stars,"ico",lt(16773248,2.4),Math.cos(B*1.2566)*.6,0,Math.sin(B*1.2566)*.6,.2,.2,.2)}y.stars.visible=!0,y.stars.position.y=(y.h-y.flyH*y.scale)/y.scale+.3,y.stars.rotation.y=_*5}else y.stars&&(y.stars.visible=!1);if(M&(Ze.WARDED|Ze.SHIELD|Ze.INVULN)&&!d&&k.el!==3?(y.bubble||(y.bubble=Re(null,R,"sph",lt(7067135,.45,.12),0,1,0,2,2.4,2)),y.bubble.visible=!0):y.bubble&&(y.bubble.visible=!1),M&Ze.MARKED&&!d?(y.mark||(y.mark=vn(R),Re(null,y.mark,"ring",lt(16724048,2.2),0,0,0,1,1,1),Re(null,y.mark,"cone4",lt(16724048,2.2),0,-.05,0,.3,.5,.06,Math.PI)),y.mark.visible=!0,y.mark.position.y=(y.h-y.flyH*y.scale)/y.scale+.5,y.mark.rotation.y=_*2):y.mark&&(y.mark.visible=!1),M&(Ze.BUFF|Ze.ENRAGE)&&!d?(y.buffR||(y.buffR=Re(null,R,"ring",lt(M&Ze.ENRAGE?16724e3:16760928,.9,.3),0,.06,0,2,2,1,-Math.PI/2)),y.buffR.visible=!0,y.buffR.scale.setScalar(1.5+Math.sin(_*6)*.12)):y.buffR&&(y.buffR.visible=!1),y.whirlUntil>g&&!d){if(!y.whirl){y.whirl=vn(R,0,1,0);for(let B=0;B<4;B++)Re(null,y.whirl,"box",lt(16752704,2.2),Math.cos(B*1.57)*1.9,0,Math.sin(B*1.57)*1.9,1.5,.05,.14,0,-B*1.57+1.57,0)}y.whirl.visible=!0,y.whirl.rotation.y=-_*16}else y.whirl&&(y.whirl.visible=!1);if(M&Ze.SLOW&&!d){if(!y.ice){y.ice=vn(R);for(let B=0;B<5;B++)Re(null,y.ice,"cone4",lt(11066623,1.3),Math.cos(B*1.2566)*.55,.22,Math.sin(B*1.2566)*.55,.16,.5,.16,Math.sin(B*1.2566)*.4,0,-Math.cos(B*1.2566)*.4)}y.ice.visible=!0,y.ice.position.y=-y.flyH}else y.ice&&(y.ice.visible=!1);if(M&Ze.ROOT&&!d){if(!y.rootR){y.rootR=vn(R),Re(null,y.rootR,"torus",lt(8028296,.8),0,.12,0,1.7,1.7,1.2,Math.PI/2);for(let B=0;B<6;B++)Re(null,y.rootR,"cone4",lt(5922920,.8),Math.cos(B*1.047)*.85,.22,Math.sin(B*1.047)*.85,.1,.3,.1)}y.rootR.visible=!0,y.rootR.position.y=-y.flyH,y.rootR.rotation.y=_*.7}else y.rootR&&(y.rootR.visible=!1);M&Ze.BURN&&!d&&Math.random()<x*16&&t.fx.emit(ne+(Math.random()-.5)*.6*y.scale,E+(.4+Math.random()*1.3)*y.scale,we+(Math.random()-.5)*.6*y.scale,0,1.4+Math.random()*1.2,0,Math.random()<.5?16742944:16756800,1.4,.36,.4,-.5);let W=!!(M&Ze.PHASED);y.wasPh&&!W&&!d&&(t.fx.burst(ne,we,13152511,12,3.5,1*y.scale,.3,.3,2),t.lights.flash(ne,1.5,we,11571455,.8,9,.3)),y.wasPh=W,k.k==="p"&&(d?(y.beacon||(y.beacon=Re(null,R,"cyl",r,0,3,0,.5,6,.5)),y.beacon.visible=!0,y.beacon.rotation.y=-y.ry):y.beacon&&(y.beacon.visible=!1),!d&&Math.abs(k.x-t.tx)+Math.abs(k.y-t.tz)<26&&(y.sunforged?(A.length<4&&A.push({x:k.x+Math.cos(k.f||0)*.5,z:k.y+Math.sin(k.f||0)*.5,i:.4,r:8,c:16742954}),Math.random()<x*9&&t.fx.emit(k.x+Math.cos(k.f||0)*.6+(Math.random()-.5)*.3,1+Math.random()*.8,k.y+Math.sin(k.f||0)*.6+(Math.random()-.5)*.3,0,.5+Math.random()*.6,0,16747056,1.3,.2,.6,0)):k!==S&&o.length<4&&o.push(k))),y.marker&&(y.marker.position.y=2.9+Math.sin(_*2.5)*.12,y.marker.rotation.y=_*2)}a.count=l,a.instanceMatrix.needsUpdate=!0;for(let y=0;y<o.length&&A.length<4;y++)A.push({x:o[y].x,z:o[y].y,i:.35,r:11,c:16758904})}function m(x){let _=x[0];if(_==="look"){let g=e.entities.get(x[1]);g&&i.has(g.id)&&(h(g),c(g))}else if(_==="drop"){let g={x:x[2],y:x[3],t:t.time},p=i.get(x[1]);p?p.drop=g:(s.set(x[1],g),s.size>200&&s.clear())}else if(_==="buff"&&x[2]==="whirl"){let g=i.get(x[1]);g&&(g.whirlUntil=(e.now||t.time)+(x[3]||3))}else if(_==="tp"){let g=i.get(x[1]);g&&g.root.position.set(x[4],g.root.position.y,x[5])}}return{add:c,remove:h,update:u,onEvent:m,onLocalCast(){},heightOf(x){let _=i.get(x.id);return _?_.h:1.9},get(x){return i.get(x)}}}var Bi=4e3,wb=16723992,Sb={quake:16752720,sunfall:16752688,hearth:16748608,snare:12109008,mark:16721992,barrage:10127615,stepburst:16744496,rally:16765024,heartnova:16740400,slam:16732192,blast:16738840,nova:10189823,molten:16734750,meteor:16730648,safe:16767120,killburst:16732208,cleave:16771272,flare:16740384,bash:13163775,bosscleave:16723992,charge:16765056,tumble:9502672,sunlance:16773280,bosslance:16723992},Tb={sunfall:1,meteor:1,blast:1,slam:1,quake:1,killburst:1,heartnova:1,stepburst:1,nova:1},lp={ember:16747056,arrow:15787208,thorn:12123984,hex:6356912,orb:12615935};function cp(t,e=48){let n=[0,0,0],i=[];for(let r=0;r<=e;r++){let o=-t/2+t*r/e;n.push(Math.cos(o),0,Math.sin(o))}for(let r=0;r<e;r++)i.push(0,r+1,r+2);let s=new kt;return s.setAttribute("position",new it(n,3)),s.setIndex(i),s}var Eb=(()=>{let t=new kt;return t.setAttribute("position",new it([0,0,-.5,1,0,-.5,1,0,.5,0,0,.5],3)),t.setIndex([0,1,2,0,2,3]),t})(),Ab="varying vec2 vL; void main(){ vL = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",Rb=`
uniform vec3 color; uniform vec4 P; uniform vec4 A; varying vec2 vL;
void main(){
  float a = 0.0;
  if (P.w < 0.5) {
    float r = P.x; float d = length(vL) * r; float th = A.w;
    float ring = smoothstep(r - th - 0.06, r - th, d) * (1.0 - smoothstep(r - 0.04, r, d));
    float pr = P.z * r;
    float fill = 1.0 - step(pr, d);
    float lead = P.z < 0.999 ? fill * smoothstep(pr - 0.3, pr, d) : 0.0;
    a = ring * A.x + fill * A.y + lead * A.y;
    if (A.z > 0.5 && A.z < 1.5) {          // wire: spokes and concentric strands
      float ang = atan(vL.y, vL.x);
      float spoke = 1.0 - smoothstep(0.0, 0.05, abs(sin(ang * 3.0)) * d / 3.0);
      float cr = abs(fract(d / r * 3.0 + 0.5) - 0.5) * r / 3.0;
      float strands = 1.0 - smoothstep(0.0, 0.05, cr);
      a += max(spoke, strands) * A.x * 0.55 * (1.0 - step(r, d));
    } else if (A.z > 1.5 && A.z < 2.5) {   // cracks
      float ang = atan(vL.y, vL.x);
      float k = ang * 5.0 + sin(d * 2.1) * 0.7;
      float dist = abs(sin(k)) * d / 5.0;
      float len = r * (0.55 + 0.45 * fract(sin(floor(k / 3.14159 + 0.5) * 12.9898) * 43758.5453));
      a += (1.0 - smoothstep(0.0, 0.07, dist)) * (1.0 - step(len, d)) * A.x;
    } else if (A.z > 2.5) {                // swoosh crescent
      float t = clamp((d / r - 0.72) / 0.28, 0.0, 1.0);
      a = t * t * t * A.x * (1.0 - smoothstep(r - 0.05, r, d));
    }
  } else {
    vec2 q = vec2(vL.x * P.x, (vL.y + 0.5) * P.y);
    float bd = min(min(q.x, P.x - q.x), min(q.y, P.y - q.y));
    float ring = 1.0 - smoothstep(A.w, A.w + 0.05, bd);
    float fill = 1.0 - step(P.z, vL.x);
    a = ring * A.x + fill * A.y;
  }
  gl_FragColor = vec4(color * a, 1.0);
}`;function hp(t){let e=t.G,n=t.scene,i=new We,s=new Float32Array(Bi*3),r=new Float32Array(Bi*3),o=new Float32Array(Bi),a=new Float32Array(Bi*3),l=new Float32Array(Bi),c=new Float32Array(Bi),h=new Float32Array(Bi),f=new Float32Array(Bi),u=new Float32Array(Bi*3),m=0,x=new kt;x.setAttribute("position",new Ht(s,3).setUsage(Xl)),x.setAttribute("color",new Ht(r,3).setUsage(Xl)),x.setAttribute("size",new Ht(o,1).setUsage(Xl));let _=new $t({uniforms:{map:{value:Zl(64)},scale:{value:500}},vertexShader:"attribute float size; uniform float scale; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = size * scale / -mv.z; }",fragmentShader:"uniform sampler2D map; varying vec3 vC; void main(){ float a = texture2D(map, gl_PointCoord).r; gl_FragColor = vec4(vC * a, 1.0); }",vertexColors:!0,blending:ji,depthWrite:!1,transparent:!0}),g=new mo(x,_);g.frustumCulled=!1,n.add(g);function p(F,Y,K,Z,G,re,U,me,ee,Se,Ie=0){let Fe=m;m=(m+1)%Bi,s[Fe*3]=F,s[Fe*3+1]=Y,s[Fe*3+2]=K,a[Fe*3]=Z,a[Fe*3+1]=G,a[Fe*3+2]=re,i.set(U),u[Fe*3]=i.r*me,u[Fe*3+1]=i.g*me,u[Fe*3+2]=i.b*me,f[Fe]=ee,l[Fe]=Se,c[Fe]=Se,h[Fe]=Ie}function S(F,Y,K,Z=14,G=4,re=1,U=.4,me=.5,ee=2){for(let Se=0;Se<Z;Se++){let Ie=Math.random()*6.283,Fe=G*(.3+Math.random()*.7);p(F,re+Math.random()*.4,Y,Math.cos(Ie)*Fe,ee*(.2+Math.random()),Math.sin(Ie)*Fe,K,1.1,U*(.6+Math.random()*.8),me*(.5+Math.random()*.8),6)}}function A(F,Y,K,Z,G=20,re=.3){for(let U=0;U<G;U++){let me=U/G*6.283;p(F+Math.cos(me)*K,re,Y+Math.sin(me)*K,Math.cos(me)*1.5,1+Math.random()*1.5,Math.sin(me)*1.5,Z,1.2,.35,.4+Math.random()*.3,3)}}let y=new Map,k=[];function R(F){let Y=k.pop();Y||(Y=new Ct(hn.ico,lt(16777215,1)),n.add(Y)),Y.geometry=F==="arrow"||F==="thorn"?hn.box:hn.ico1,Y.material=lt(lp[F]||16777215,F==="arrow"?1.5:2.2);let K=F==="orb"?.8:.45;return F==="arrow"?Y.scale.set(.05,.05,2.2):F==="thorn"?Y.scale.set(.12,.12,.8):Y.scale.set(K,K,K),Y.visible=!0,Y.userData.px=null,Y}let I=[],M=[],d=new Map,b=cp(Math.PI*2,64);function N(F){let Y=Math.round(F*20),K=d.get(Y);return K||d.set(Y,K=cp(Math.min(6.283,Math.max(.1,F)),32)),K}function X(){let F=new $t({uniforms:{color:{value:new We(1,1,1)},P:{value:new Tt(1,1,1,0)},A:{value:new Tt(0,0,0,.1)}},vertexShader:Ab,fragmentShader:Rb,transparent:!0,depthWrite:!1,blending:ji,side:Ii,polygonOffset:!0,polygonOffsetFactor:-2}),Y=new Ct(b,F);return Y.renderOrder=2,Y.frustumCulled=!1,n.add(Y),{mesh:Y,P:F.uniforms.P.value,A:F.uniforms.A.value,col:F.uniforms.color.value}}function J(F,Y,K,Z,G,re,U,me){if(I.length>80)return null;let ee=M.pop()||X();ee.type=F,ee.kind=Y,ee.hostile=!!K,ee.delay=Math.max(0,Z||0),ee.dur=Math.max(0,G||0),ee.t=0,ee.landed=!1,ee.acc=0,ee.x=re,ee.z=U,ee.r=me.r||1,ee.len=me.len||1,ee.w=me.w||1,ee.dir=me.dir||0,ee.arc=me.arc||0,ee.dx=me.dx||0,ee.dz=me.dz||0,ee.color=K?wb:Sb[Y]||16769200,ee.col.set(ee.color),ee.style=0,ee.mode="std";let Se=ee.mesh;return Se.visible=!0,Se.position.set(re,.07,U),F==="line"?(Se.geometry=Eb,Se.rotation.y=-ee.dir,Se.scale.set(ee.len,1,ee.w),ee.P.set(ee.len,ee.w,0,1),ee.A.set(0,0,0,.07)):(Se.geometry=F==="cone"?N(ee.arc):b,Se.rotation.y=F==="cone"?-ee.dir:0,Se.scale.set(ee.r,1,ee.r),ee.P.set(ee.r,1,0,0),ee.A.set(0,0,0,Math.min(.16,.07+ee.r*.012))),Y==="rally"?(ee.mode="expand",ee.life=.6):Y==="mark"?(ee.mode="fade",ee.life=.9,ee.ringA=.7,ee.A.w=.07):Y==="cleave"||Y==="bash"?K||(ee.mode="fade",ee.life=.18,ee.ringA=.32,ee.A.z=3):Y==="charge"||Y==="tumble"?K||(ee.mode="streak",ee.life=.3):Y==="snare"&&(ee.A.z=1),I.push(ee),ee}function ie(F){F.mesh.visible=!1,M.push(F)}let ae=[],V=[],he=new Map;function ne(F,Y){let K=F+"|"+Y,Z=he.get(K);return Z||(Z=new Yn({color:new We(F).multiplyScalar(Y),transparent:!0,opacity:.55,depthWrite:!1,blending:ji}),he.set(K,Z)),Z}function we(F,Y,K,Z,G,re){if(ae.length>90)return;let U=V.pop();U||(U=new Ct(hn.cyl,ne(16777215,1)),U.frustumCulled=!1,n.add(U)),U.geometry=hn[F],U.material=ne(Y,K),U.visible=!0,U.rotation.set(0,0,0),U.scale.set(1,1,1),G(U),ae.push({m:U,t:0,life:Z,step:re})}function E(F,Y,K,Z,G,re,U){we("box",U,.8,.36,me=>{me.position.set(F+K*G/2,1.2,Y+Z*G/2),me.rotation.y=-Math.atan2(Z,K),me.scale.set(G,.16,re),me.userData.w=re},(me,ee)=>{let Se=ee<.55?1:1-(ee-.55)/.45;me.scale.y=.16*Se+.01,me.scale.z=me.userData.w*Se+.01}),we("box",16774360,1,.28,me=>{me.position.set(F+K*G/2,1.2,Y+Z*G/2),me.rotation.y=-Math.atan2(Z,K),me.scale.set(G,.08,re*.3),me.userData.w=re*.3},(me,ee)=>{let Se=1-ee;me.scale.y=.08*Se+.005,me.scale.z=me.userData.w*Se+.005})}function C(F,Y,K,Z,G,re){let U=J("cone","cleave",0,0,0,F,Y,{r:Z,dir:K,arc:G});U&&(U.color=re||16771272,U.col.set(U.color),U.mode="fade",U.life=.18,U.ringA=.28,U.A.z=3)}function $(F){let Y=F.kind,K=F.x,Z=F.z,G=F.r,re=F.color;if(F.type==="aoe")if(Tb[Y]){S(K,Z,re,Math.min(34,10+G*5),2.5+G*1.3,.4,.45,.55,4),A(K,Z,G*.92,re,Math.min(30,10+G*4)),t.lights.flash(K,2,Z,re,.8+G*.2,9+G*2.5,.35);let U=Math.hypot(K-t.tx,Z-t.tz);if(U<22&&t.shake((Y==="sunfall"||Y==="meteor"||Y==="slam"||Y==="quake"?.35:.15)*(1-U/30)),Y==="quake"||Y==="slam")for(let me=0;me<26;me++){let ee=Math.random()*6.283;p(K+Math.cos(ee)*G*.8,.2,Z+Math.sin(ee)*G*.8,Math.cos(ee)*2.5,.6+Math.random()*1.2,Math.sin(ee)*2.5,9075302,.5,.8+Math.random()*.6,.7+Math.random()*.5,1)}Y==="quake"&&(F.dur=1.3,F.A.z=2,F.cracks=!0),(Y==="sunfall"||Y==="meteor")&&we("ico1",re,.6,.28,me=>{me.position.set(K,.7,Z)},(me,ee)=>{let Se=.5+ee*G*1.1;me.scale.set(Se,Se*.5*(1-ee),Se)})}else Y==="safe"&&A(K,Z,G,re,24);else if(F.type==="cone"){if(Y==="flare"||F.hostile){let U=Y==="flare"?46:16;for(let me=0;me<U;me++){let ee=F.dir+(Math.random()-.5)*F.arc,Se=F.r*(1.2+Math.random()*1.4);p(K+Math.cos(ee)*.6,.8+Math.random()*.7,Z+Math.sin(ee)*.6,Math.cos(ee)*Se,.4+Math.random()*1.6,Math.sin(ee)*Se,Math.random()<.3?16760912:re,1.4,.5+Math.random()*.6,.3+Math.random()*.3,-1)}t.lights.flash(K+Math.cos(F.dir)*2.5,1.5,Z+Math.sin(F.dir)*2.5,re,1.4,11,.3)}}else if(F.type==="line"){let U=Math.min(40,Math.ceil(F.len*2));for(let me=0;me<U;me++){let ee=Math.random();p(K+F.dx*F.len*ee,.4+Math.random()*1.2,Z+F.dz*F.len*ee,(Math.random()-.5)*2,.6+Math.random()*1.6,(Math.random()-.5)*2,re,1.3,.35,.3+Math.random()*.35,0)}(Y==="sunlance"||Y==="bosslance")&&(E(K,Z,F.dx,F.dz,F.len,Math.min(.4,F.w*.28),re),t.lights.flash(K+F.dx*F.len*.4,2,Z+F.dz*F.len*.4,re,1.2,16,.35),t.shake(.22))}}function te(F){let Y=F[0];if(Y==="aoe"){let[,K,Z,G,re,U,me,ee]=F;if(K==="whirl"||K==="eclipse")return;K==="stepburst"&&!ee&&S(Z,G,16748592,22,5,.8,.4,.45,3),J("aoe",K,ee,U,me,Z,G,{r:re||1}),(K==="sunfall"||K==="meteor")&&U>.05&&we("box",ee?16730648:16760896,.9,U,Ie=>{Ie.scale.set(.12,3.2,.12),Ie.rotation.z=.3,Ie.position.set(Z+7,24,G)},(Ie,Fe)=>{let ze=1-Fe;Ie.position.set(Z+7*ze*1.05,24*ze+2.2,G),Math.random()<.7&&p(Ie.position.x-.7,Ie.position.y+2.2,G,0,.5,0,16751152,1.2,.6,.3,0)})}else if(Y==="cone"){let[,K,Z,G,re,U,me,ee,Se]=F;J("cone",K,Se,ee,0,Z,G,{r:me||1,dir:re,arc:U||1})}else if(Y==="line"){let[,K,Z,G,re,U,me,ee,Se]=F,Ie=Math.hypot(re-Z,U-G)||.01;J("line",K,Se,ee,0,Z,G,{len:Ie,w:me||1,dx:(re-Z)/Ie,dz:(U-G)/Ie,dir:Math.atan2(U-G,re-Z)})}else if(Y==="hit"){let K=e.entities.get(F[1]);if(!K)return;let Z=F[3]|0;if(Z&(ft.DODGE|ft.BLOCK))return;if(Z&ft.HEAL){Math.random()<.5&&p(K.x+(Math.random()-.5),.3,K.y+(Math.random()-.5),0,2.5,0,6356864,1,.3,.6,0);return}if(Z&ft.DOT||S(K.x,K.y,Z&ft.FIRE?16747056:Z&ft.FROST?10539263:Z&ft.GLOAM?11571455:16771264,Z&ft.CRIT?7:3,Z&ft.CRIT?5:3,1.2,Z&ft.CRIT?.26:.18,.24,2),F[1]===e.myId&&!(Z&ft.DOT)){let G=(F[2]||0)/Math.max(1,K.mhp||100);t.shake(Math.min(.5,.1+G*2)),t.screenFlash(.3,.02,0,Math.min(.4,.08+G*1.5))}else Z&ft.CRIT&&F[4]===e.myId&&t.shake(.08)}else if(Y==="die"){let K=e.entities.get(F[1]);if(!K)return;let Z=K.el>=2||(Rt[K.t]||{}).heavy;S(K.x,K.y,K.k==="p"?16773312:16742960,Z?30:10,Z?6:3.5,.8,.4,.7,4),S(K.x,K.y,8024168,Z?16:6,2.5,.6,.6,.9,2),Z&&(t.lights.flash(K.x,2,K.y,16747072,1.6,14,.45),Math.hypot(K.x-t.tx,K.y-t.tz)<20&&t.shake(K.el===3?.9:.22))}else if(Y==="pend")F[4]&&S(F[2],F[3],16756832,6,3.5,1,.35,.28,2);else if(Y==="tp"){let[,,K,Z,G,re]=F;for(let U=0;U<20;U++){let me=U/19;p(K+(G-K)*me,.6+Math.random()*1.2,Z+(re-Z)*me,(Math.random()-.5)*1.5,1+Math.random(),(Math.random()-.5)*1.5,16751168,1.3,.4,.3+me*.4,0)}S(G,re,16756832,12,4,1),t.lights.flash(G,1.5,re,16751168,1.2,10,.3)}else if(Y==="lvl"||Y==="rez"||Y==="way"){let K,Z;if(Y==="way"){let re=(e.world.pois.waypoints||[]).find(U=>U.id===F[1]);if(!re)return;K=re.x,Z=re.y}else{let re=e.entities.get(F[1]);if(!re)return;K=re.x,Z=re.y}let G=Y==="lvl"?16769162:Y==="rez"?10551232:8380671;we("cyl",G,.4,.9,re=>{re.position.set(K,3.6,Z),re.scale.set(.2,7,.2)},(re,U)=>{let me=1-U;re.scale.set(.2*me+.01,7,.2*me+.01)}),A(K,Z,1,G,10),t.lights.flash(K,2.5,Z,G,Y==="rez"?1.4:.7,Y==="rez"?14:10,.45),Y==="rez"&&S(K,Z,G,18,3.5,.6,.35,.6,4)}else if(Y==="buff"){let K=e.entities.get(F[1]);K&&F[2]!=="whirl"&&A(K.x,K.y,.9,F[2]==="enrage"?16724e3:F[2]==="mark"?16724048:16765040,12,.2)}else if(Y==="cast"){let K=e.entities.get(F[1]);if(!K)return;let Z=K.c==="kindler"?16744496:K.c==="nightjar"?9502672:16769200,G=F[3]||0;for(let re=0;re<4;re++)p(K.x+Math.cos(G)*.8,1.2+Math.random()*.4,K.y+Math.sin(G)*.8,Math.cos(G)*3+(Math.random()-.5)*2,.5+Math.random(),Math.sin(G)*3+(Math.random()-.5)*2,Z,1.2,.3,.22,0)}else if(Y==="pick"){let K=e.entities.get(F[1]);if(K)for(let Z=0;Z<5;Z++)p(K.x,.3,K.y,(Math.random()-.5)*2,3+Math.random()*2,(Math.random()-.5)*2,16769152,1.2,.3,.45,0)}else if(Y==="boss"&&F[1]==="dead"){let K=e.world.pois.arena;for(let Z=0;Z<46;Z++)p(K.x+(Math.random()-.5)*22,Math.random()*2,K.y+(Math.random()-.5)*22,0,.8+Math.random()*1.6,0,16765056,1,.3,3+Math.random()*3,-.2);t.screenFlash(1,.9,.7,.22)}}let W=0,B=0,de=[16751184,16751184,5308352,11059455,16734768];function xe(F,Y){_.uniforms.scale.value=t.pxScale||500,W+=F*24;let K=de[t.zone]||de[0];for(;W>1;){W-=1;let Z=t.tx+(Math.random()-.5)*60,G=t.tz+(Math.random()-.5)*50,re=Math.random()<(t.zone===1||t.zone===4?.3:t.zone===0?.18:.55);p(Z,Math.random()*5,G,.6+Math.random()*.8,re?.4+Math.random()*.6:-.15,-.3+Math.random()*.4,re?K:10130572,re?1.2:.45,.16+Math.random()*.14,3+Math.random()*3,0)}if(B+=F,B>.045){B=0;for(let Z of t.props.emitters){if(Math.abs(Z.x-t.tx)+Math.abs(Z.z-t.tz)>55)continue;let G=Z.k;if(G==="hearth")for(let re=0;re<5;re++){let U=Math.random()*6.28,me=Math.random()*1;p(Z.x+Math.cos(U)*me,1.3+Math.random()*.4,Z.z+Math.sin(U)*me,(Math.random()-.5)*.6,2.4+Math.random()*2.6,(Math.random()-.5)*.6,Math.random()<.5?16742944:16756800,1.4,1.2+Math.random()*.7,.6+Math.random()*.7,-1)}else G==="torch"||G==="fire"||G==="lantern"?p(Z.x+(G==="lantern"?0:(Math.random()-.5)*.2),Z.y+(G==="fire"?-.3:.1),Z.z+(Math.random()-.5)*.2,(Math.random()-.5)*.3,1.2+Math.random()*1.2,(Math.random()-.5)*.3,16747056,1.4,G==="lantern"?.25:.5,.35+Math.random()*.35,-.5):G==="cold"&&Math.random()<.4?p(Z.x+(Math.random()-.5)*.3,Z.y,Z.z+(Math.random()-.5)*.3,0,.8+Math.random(),0,10274047,1.3,.35,.5,0):(G==="shroom"||G==="way")&&Math.random()<.12&&p(Z.x+(Math.random()-.5),.4,Z.z+(Math.random()-.5),0,.5+Math.random()*.5,0,G==="way"?8380671:5308352,1.1,.25,1.5,0)}for(let Z of e.entities.values())Z.k==="o"&&Z.s&&p(Z.x+(Math.random()-.5)*.4,1.7,Z.y+(Math.random()-.5)*.4,(Math.random()-.5)*.3,1.6+Math.random()*1.8,(Math.random()-.5)*.3,Math.random()<.5?16747056:16758864,1.4,.6+Math.random()*.4,.45+Math.random()*.35,-1)}for(let[Z,G]of y)e.projectiles.has(Z)||(G.visible=!1,k.push(G),y.delete(Z));for(let Z of e.projectiles.values()){let G=y.get(Z.id);G||(G=R(Z.kind),y.set(Z.id,G));let re=Z.kind==="orb"?1.4:1.25,U=G.userData;G.position.set(Z.x,re,Z.y);let me=lp[Z.kind]||16777215;if(Z.kind==="arrow"||Z.kind==="thorn"){if(G.rotation.set(0,Math.PI/2-Math.atan2(Z.vy,Z.vx),0),U.px!==null)for(let ee=0;ee<3;ee++){let Se=ee/3;p(U.px+(Z.x-U.px)*Se,re,U.py+(Z.y-U.py)*Se,0,0,0,me,Z.kind==="arrow"?.55:.9,.2,.16,0)}}else G.rotation.y=Y*6,G.rotation.x=Y*4,p(Z.x+(Math.random()-.5)*.15,re+(Math.random()-.5)*.15,Z.y+(Math.random()-.5)*.15,0,.3,0,me,1.2,Z.kind==="orb"?.7:.45,.26,0);U.px=Z.x,U.py=Z.y}for(let Z=I.length-1;Z>=0;Z--){let G=I[Z];G.t+=F;let re=G.A,U=G.P,me=!1;if(G.mode==="expand"){let ee=Math.min(1,G.t/G.life),Se=1-(1-ee)*(1-ee);G.mesh.scale.set(G.r*Se+.01,1,G.r*Se+.01),U.x=G.r*Se+.01,U.z=0,re.x=.45*(1-ee),re.y=0,me=ee>=1}else if(G.mode==="fade"){let ee=Math.min(1,G.t/G.life);U.z=0,re.x=G.ringA*(1-ee),re.y=0,me=ee>=1}else if(G.mode==="streak"){let ee=Math.min(1,G.t/G.life);if(U.z=1,re.x=0,re.y=.04*(1-ee),me=ee>=1,!G.landed){G.landed=!0;try{$(G)}catch(Se){console.error(Se)}}}else if(G.landed){let ee=Math.max(0,1-G.t/.25);if(U.z=1,G.dur>0){let Se=Math.max(0,Math.min(1,(G.dur-G.t)/.5)),Ie=G.kind;G.cracks?(re.x=.4*Se,re.y=ee*.06,re.w=0):G.hostile?(re.x=.36*Se,re.y=(.012+ee*.05)*Se):(re.x=(Ie==="safe"?.5+.1*Math.sin(G.t*3):Ie==="hearth"?.22:.24)*Se,re.y=((Ie==="safe"?.022:.01)+ee*.035)*Se);let Fe=Ie==="barrage"?34:Ie==="hearth"?6:Ie==="safe"?8:Ie==="molten"?4:Ie==="snare"||G.cracks?0:3;for(G.acc+=F*Fe;G.acc>1;){G.acc-=1;let ze=Math.random()*6.283,O=Math.sqrt(Math.random())*G.r,T=G.x+Math.cos(ze)*O,ue=G.z+Math.sin(ze)*O;Ie==="barrage"?(we("box",11575551,.9,.16,fe=>{fe.scale.set(.05,1.8,.05),fe.rotation.z=.18,fe.position.set(T+1.6,9,ue)},(fe,Ce)=>{fe.position.set(T+1.6*(1-Ce),9*(1-Ce)+.9,ue)}),Math.random()<.5&&p(T,.15,ue,0,.6,0,11575551,.9,.3,.2,0)):p(T,.2,ue,(Math.random()-.5)*.3,1+Math.random()*1.4,(Math.random()-.5)*.3,G.color,1.2,.3,.7,-.4)}me=G.t>=G.dur}else re.x=(G.hostile?.45:.26)*ee,re.y=(G.hostile?.08:.045)*ee,me=G.t>.25}else{let ee=G.delay>0?Math.min(1,G.t/G.delay):1;if(U.z=ee,G.hostile?(re.x=.45+.2*Math.sin(G.t*16),re.y=.012+.03*ee):(re.x=G.kind==="safe"?.5:.26,re.y=.008+.014*ee),ee>=1){G.landed=!0,G.t=0;try{$(G)}catch(Se){console.error(Se)}}}me&&(ie(G),I.splice(Z,1))}for(let Z=ae.length-1;Z>=0;Z--){let G=ae[Z];G.t+=F;let re=Math.min(1,G.t/G.life);G.step(G.m,re),re>=1&&(G.m.visible=!1,V.push(G.m),ae.splice(Z,1))}for(let Z=0;Z<Bi;Z++){let G=l[Z];if(G<=0){o[Z]!==0&&(o[Z]=0);continue}G-=F,l[Z]=G;let re=Z*3;a[re+1]-=h[Z]*F,s[re]+=a[re]*F,s[re+1]+=a[re+1]*F,s[re+2]+=a[re+2]*F,s[re+1]<.03&&(s[re+1]=.03,a[re+1]*=-.3);let U=G<=0?0:Math.min(1,G/c[Z]*2.2)*Math.min(1,(c[Z]-G)*12);r[re]=u[re]*U,r[re+1]=u[re+1]*U,r[re+2]=u[re+2]*U,o[Z]=f[Z]*(.6+.4*U)}x.attributes.position.needsUpdate=!0,x.attributes.color.needsUpdate=!0,x.attributes.size.needsUpdate=!0}return{update:xe,onEvent:te,onLocalCast(){},burst:S,emit:p,swoosh:C}}var ma="'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif",Xs=new Q;function fp(t){let e=t.G,n=document.createElement("canvas");n.style.cssText="position:fixed;inset:0;width:100%;height:100%;pointer-events:none",(t.canvas.parentNode||document.body).insertBefore(n,t.canvas.nextSibling);let i=n.getContext("2d"),s=1,r=1,o=1,a=[],l=new Map,c={x:0,y:0,on:!1},h=new Map;function f(p,S){let A=p+S,y=h.get(A);return y===void 0&&(h.size>600&&h.clear(),i.font=p,y=i.measureText(S).width,h.set(A,y)),y}function u(p,S,A){return Xs.set(p,A,S).project(t.camera),c.x=(Xs.x*.5+.5)*s,c.y=(-Xs.y*.5+.5)*r,c.on=Xs.z<1&&Xs.x>-1.05&&Xs.x<1.05&&Xs.y>-1.1&&Xs.y<1.1,c}function m(p,S,A,y,k,R){i.font=(R?"bold ":"")+k+"px "+ma,i.lineWidth=3,i.strokeStyle="rgba(0,0,0,0.85)",i.strokeText(p,S,A),i.fillStyle=y,i.fillText(p,S,A)}function x(p,S,A,y,k,R){i.fillStyle="rgba(0,0,0,0.7)",i.fillRect(p-A/2-1,S-1,A+2,y+2),i.fillStyle=R,i.fillRect(p-A/2,S,A*Math.max(0,Math.min(1,k)),y)}function _(p){if(p[0]==="hit"){let S=e.entities.get(p[1]);if(!S)return;let A=p[3]|0,y=p[2],k,R="#f4efe2",I=17;if(A&ft.DODGE)k="dodge",R="#b8c8d8",I=14;else if(A&ft.BLOCK)k="block",R="#b8c8d8",I=14;else{if(!y)return;k=String(Math.round(y)),A&ft.HEAL?(R="#6fe07a",k="+"+k,I=15):A&ft.MANA?(R="#6aa8ff",k="+"+k,I=14):p[1]===e.myId?(R="#ff5040",I=19):A&ft.CRIT?(R="#ffd84a",I=26,k+="!"):A&ft.DOT?(R=A&ft.FIRE?"#ff9a50":"#d8c0a0",I=13):A&ft.FIRE?R="#ffc890":A&ft.FROST?R="#a8d8ff":A&ft.GLOAM&&(R="#c8a8ff")}a.length>90&&a.shift();let M=t.actors.heightOf(S);a.push({x:S.x+(Math.random()-.5)*.7,y:S.y+(Math.random()-.5)*.4,h:M+.2,str:k,color:R,size:I,t:0,vx:(Math.random()-.5)*40,crit:!!(A&ft.CRIT)})}else if(p[0]==="say")l.set(p[1],{text:String(p[2]||"").slice(0,80),t:0});else if(p[0]==="lvl"){let S=e.entities.get(p[1]);S&&a.push({x:S.x,y:S.y,h:2.6,str:"LEVEL "+p[2],color:"#ffe08a",size:24,t:-.3,vx:0,crit:!0,slow:!0})}}function g(p,S){i.setTransform(o,0,0,o,0,0),i.clearRect(0,0,s,r),i.textAlign="center",i.textBaseline="alphabetic";let A=e.mouse?e.mouse.hover:0,y=e.party&&e.party.members?e.party.members:null;for(let k of e.entities.values()){if(Math.abs(k.x-t.tx)+Math.abs(k.y-t.tz)>60)continue;let R=!!(k.dead||k.st&Ze.DEAD);if(k.k==="p"){if(u(k.x,k.y,R?1:2.45),!c.on)continue;let I=y&&k.id!==e.myId&&y.some(X=>X.id===k.id),M=(pt[k.c]||{}).color||"#ddd",d=c.x,b=c.y;(k.id!==e.myId||R)&&(m((k.n||"?")+"  "+(k.l||1),d,b,R?"#a09888":I?"#8ff0a0":M,13,!0),!R&&k.mhp&&x(d,b+4,44,4,k.hp/k.mhp,I?"#58d070":"#b83a30"),R&&m("fallen",d,b+14,"#d0a070",11,!1));let N=l.get(k.id);if(N)if(N.t+=p,N.t>4.5)l.delete(k.id);else{i.globalAlpha=Math.min(1,(4.5-N.t)*2);let X=Math.min(320,f("14px "+ma,N.text))+16;i.font="14px "+ma,i.fillStyle="rgba(18,14,12,0.86)",i.strokeStyle="rgba(200,160,100,0.7)",i.lineWidth=1,i.beginPath(),i.rect(d-X/2,b-44,X,24),i.fill(),i.stroke(),i.fillStyle="#f0e6d2",i.fillText(N.text,d,b-27,304),i.globalAlpha=1}}else if(k.k==="m"){if(R)continue;let I=k.el|0;if(!(k.mhp&&k.hp<k.mhp)&&I<2&&A!==k.id||(u(k.x,k.y,t.actors.heightOf(k)+.35),!c.on))continue;let d=Rt[k.t]||{};if(I===3){m(k.n||d.name||"",c.x,c.y,"#ff9a50",18,!0);continue}let b=I===2?76:44;k.mhp&&x(c.x,c.y,b,I===2?6:4,k.hp/k.mhp,I===2?"#ffb030":k.st&Ze.WARDED?"#6bd5ff":"#c8342c"),I===2?(m(k.n||d.name||"",c.x,c.y-6,"#ffd75a",14,!0),k.af&&k.af.length&&m(k.af.map(N=>(Is[N]||{}).name||N).join(" \xB7 "),c.x,c.y-22,(Is[k.af[0]]||{}).color||"#ccc",11,!1)):A===k.id&&m((d.name||k.t)+"  "+(k.l||""),c.x,c.y-5,I===1?"#a8c8ff":"#e0d8c8",12,!1)}else if(k.k==="l"){if(u(k.x,k.y,.9),!c.on)continue;let I,M;k.g?(I=k.g+" gold",M="#ffd75a"):k.fl?(I="Flask",M="#ff7a70"):(I=k.it&&k.it.name||"Item",M=Ur[(k.it&&k.it.rar)|0]||"#ccc");let d=f("bold 12px "+ma,I)+10;i.font="bold 12px "+ma,i.fillStyle=A===k.id?"rgba(60,44,24,0.92)":"rgba(8,6,8,0.72)",i.fillRect(c.x-d/2,c.y-13,d,17),i.fillStyle=M,i.fillText(I,c.x,c.y)}else if(k.k==="n"){if(u(k.x,k.y,2.6),!c.on)continue;let I=Qn[k.t]||{};m(I.name||k.t,c.x,c.y-12,"#ffe0a0",14,!0),m(I.title||"",c.x,c.y+2,"#c0b090",11,!1)}}for(let k=a.length-1;k>=0;k--){let R=a[k];R.t+=p;let I=R.slow?2:.9;if(R.t>I){a.splice(k,1);continue}if(R.t<0||(u(R.x,R.y,R.h),!c.on))continue;let M=R.t/I,d=R.crit?1+Math.max(0,.18-R.t)*4:1;i.globalAlpha=M>.65?(1-M)/.35:1,m(R.str,c.x+R.vx*M,c.y-M*46-(R.crit?8:0),R.color,Math.round(R.size*d),!0)}i.globalAlpha=1}return{canvas:n,onEvent:_,draw:g,resize(p,S){s=p,r=S,o=Math.min(window.devicePixelRatio||1,2),n.width=Math.round(p*o),n.height=Math.round(S*o)}}}var mp=30,up=51*Math.PI/180,dp=Math.PI/4,Cb=37,kn=[{fog:789266,near:46,far:120,sky:8426700,gnd:3943458,hemi:.62,moonC:10336511,moon:1.25,tint:[1.05,1,.95],bloom:.58,amb:0},{fog:1447196,near:44,far:112,sky:9412303,gnd:4077354,hemi:.72,moonC:11452671,moon:1.55,tint:[1.03,1,.96],bloom:.5,amb:1},{fog:795680,near:36,far:92,sky:6469796,gnd:1911844,hemi:.66,moonC:8839368,moon:1.15,tint:[.93,1.04,1],bloom:.6,amb:2},{fog:1053994,near:44,far:110,sky:10268912,gnd:2895422,hemi:.74,moonC:12899583,moon:1.7,tint:[.94,.99,1.08],bloom:.52,amb:3},{fog:722955,near:46,far:118,sky:8423594,gnd:2366496,hemi:.62,moonC:11844838,moon:1.3,tint:[1.02,.98,.98],bloom:.55,amb:4}],Me=null,Eo=new Q,Ys=new Q,Zs=new We,pp=new We;function hu(t,e){let n=new Cl({canvas:t,antialias:!1,powerPreference:"high-performance",alpha:!1,stencil:!1});n.shadowMap.enabled=!0,n.shadowMap.type=Vf,n.toneMapping=Ji,n.outputColorSpace=Ws;let i=new Il;i.background=new We(kn[0].fog),i.fog=new kl(kn[0].fog,kn[0].near,kn[0].far);let s=new Rn(mp,16/9,4,400),r=e.world,o=Y0(i,r),a=K0(i,r),l=Q0(i,r),c=tp(n,i,s),h=r.pois.hearth;Me={G:e,canvas:t,renderer:n,scene:i,camera:s,world:r,terrain:o,props:a,lights:l,post:c,time:0,w:1,h:1,pr:1,tx:h.x,tz:h.y,hasTarget:!1,look:{fog:new We(kn[0].fog),near:kn[0].near,far:kn[0].far,sky:new We(kn[0].sky),gnd:new We(kn[0].gnd),hemi:kn[0].hemi,moonC:new We(kn[0].moonC),moon:kn[0].moon,tint:[...kn[0].tint],bloom:kn[0].bloom},zone:0,trauma:0,eclipse:0,eclipseTarget:0,sunrise:0,sunriseT:-1,flash:0,flashC:[1,1,1],shake(f){Me.trauma=Math.min(1,Me.trauma+f)},screenFlash(f,u,m,x){Me.flash=Math.max(Me.flash,x),Me.flashC=[f,u,m]},lanterns:[]},Me.fx=hp(Me),Me.actors=ap(Me),Me.overlay=fp(Me),e.on("ev",f=>{try{f[0]==="boss"&&(f[1]==="eclipse"?Me.eclipseTarget=1:f[1]==="eclipse_end"||f[1]==="reset"?Me.eclipseTarget=0:f[1]==="dead"?(Me.eclipseTarget=0,Me.sunriseT=Me.time,Me.shake(.8)):f[1]==="phase"&&Me.shake(.5)),Me.actors.onEvent(f),Me.fx.onEvent(f),Me.overlay.onEvent(f)}catch(u){console.error("render ev",f&&f[0],u)}}),e.on("add",f=>{try{Me.actors.add(f)}catch(u){console.error("render add",u)}}),e.on("remove",f=>{try{Me.actors.remove(f)}catch(u){console.error("render remove",u)}}),e.on("localcast",(f,u,m,x,_)=>{try{Me.actors.onLocalCast(f,u,m,x,_),Me.fx.onLocalCast(f,u,m,x,_)}catch(g){console.error("render localcast",g)}});for(let f of e.entities.values())try{Me.actors.add(f)}catch(u){console.error(u)}return Ao(),window.addEventListener("resize",Ao),window.__lhRender=Me,Me}function Ao(){if(!Me)return;let t=Me.canvas.clientWidth||window.innerWidth,e=Me.canvas.clientHeight||window.innerHeight,n=Math.min(window.devicePixelRatio||1,1.5);Me.w=t,Me.h=e,Me.pr=n,Me.renderer.setPixelRatio(n),Me.renderer.setSize(t,e,!1),Me.post.setSize(t,e,n),Me.camera.aspect=t/e,Me.camera.updateProjectionMatrix(),Me.overlay.resize(t,e)}function kb(t){let e=kn[Me.zone]||kn[0],n=1-Math.exp(-t*1.4),i=Me.look;i.fog.lerp(Zs.set(e.fog),n),i.sky.lerp(Zs.set(e.sky),n),i.gnd.lerp(Zs.set(e.gnd),n),i.moonC.lerp(Zs.set(e.moonC),n),i.near+=(e.near-i.near)*n,i.far+=(e.far-i.far)*n,i.hemi+=(e.hemi-i.hemi)*n,i.moon+=(e.moon-i.moon)*n,i.bloom+=(e.bloom-i.bloom)*n;for(let s=0;s<3;s++)i.tint[s]+=(e.tint[s]-i.tint[s])*n}function fu(t){if(!Me)return;t=Math.min(.1,Math.max(0,t||.016));let e=Me.G;Me.time+=t;let n=Me.time,i=e.cam||{},s=e.me,r=dp+(i.yaw||0),o=i.zoom||1,a,l;if(s)a=s.x+(i.lookX||0),l=s.y+(i.lookY||0),(!Me.hasTarget||Math.hypot(a-Me.tx,l-Me.tz)>25)&&(Me.tx=a,Me.tz=l,Me.hasTarget=!0);else{let X=Me.world.pois.hearth;a=X.x,l=X.y-4,r=dp+n*.05,o=.82,Me.hasTarget=!1}let c=1-Math.exp(-t*12);Me.tx+=(a-Me.tx)*c,Me.tz+=(l-Me.tz)*c,Me.zone=Me.world.zoneAt(Me.tx,Me.tz),kb(t),Me.eclipse+=(Me.eclipseTarget-Me.eclipse)*(1-Math.exp(-t*1.8));let h=0;if(Me.sunriseT>=0){let X=n-Me.sunriseT;h=X<1.5?X/1.5:X<5.5?1:Math.max(0,1-(X-5.5)/3),X>8.5&&(Me.sunriseT=-1)}Me.sunrise=h;let f=Me.eclipse*.93,u=Me.look,m=Me.scene;Zs.copy(u.fog).multiplyScalar(1-f),h>0&&Zs.lerp(pp.set(4863008),h*.6),m.fog.color.copy(Zs),m.background.copy(Zs),m.fog.near=u.near/Math.min(1.2,o)+0,m.fog.far=u.far/Math.min(1.1,o);let x=Me.lights;x.hemi.color.copy(u.sky),x.hemi.groundColor.copy(u.gnd),x.hemi.intensity=u.hemi*(1-f)+h*.5,h>0&&x.hemi.color.lerp(pp.set(16767392),h*.65),x.moon.color.copy(u.moonC),x.moon.intensity=u.moon*(1-f)*(1-h*.3),x.sun.intensity=h*2.8,x.rim.intensity=.75*(1-f),Me.trauma=Math.max(0,Me.trauma-t*1.6);let g=!e.settings||e.settings.shake!==!1?Me.trauma*Me.trauma*.9+(i.shake||0):0,p=Cb/o,S=Math.cos(up),A=Math.sin(up),y=Me.tx+Math.sin(r)*S*p,k=Me.tz+Math.cos(r)*S*p,R=A*p+1,I=g?Math.sin(n*71.3)*g:0,M=g?Math.sin(n*87.7+1.3)*g:0,d=g?Math.sin(n*59.1+2.1)*g:0;Me.camera.position.set(y+I,R+M,k+d),Me.camera.lookAt(Me.tx+I*.6,1+M*.6,Me.tz+d*.6),Me.camera.updateMatrixWorld(),Me.lanterns.length=0;try{Me.actors.update(t,n)}catch(X){Me.errA||(Me.errA=1,console.error("actors.update",X))}try{Me.fx.update(t,n)}catch(X){Me.errF||(Me.errF=1,console.error("fx.update",X))}Me.terrain.update(n);let b=Me.h*Me.pr/(2*Math.tan(mp*Math.PI/360));Me.pxScale=b,Me.props.update(n,b,s?s.x:Me.tx,s?s.y:Me.tz),x.update(t,n,Me.tx,Me.tz,Me.lanterns,1-f*.9);let N=Me.post.grade.uniforms;N.tint.value.set(u.tint[0]+h*.12,u.tint[1]+h*.05,u.tint[2]-h*.08),N.exposure.value=1+h*.08-Me.eclipse*.3,N.dark.value=f,Me.flash=Math.max(0,Me.flash-t*2.5),N.flash.value.set(Me.flashC[0]*Me.flash,Me.flashC[1]*Me.flash,Me.flashC[2]*Me.flash),Me.post.bloom.strength=u.bloom+Me.eclipse*.2+h*.1,Me.post.render(t,n);try{Me.overlay.draw(t,n)}catch(X){Me.errO||(Me.errO=1,console.error("overlay.draw",X))}}function sc(t,e){if(!Me)return{x:0,y:0};let n=Me.camera;Eo.set(t/Me.w*2-1,-(e/Me.h)*2+1,.5).unproject(n),Eo.sub(n.position);let i=Eo.y<-1e-6?-n.position.y/Eo.y:0;return{x:n.position.x+Eo.x*i,y:n.position.z+Eo.z*i}}function ga(t,e,n=0,i){let s=i||{x:0,y:0,on:!1};return Me&&(Ys.set(t,n,e).project(Me.camera),s.x=(Ys.x*.5+.5)*Me.w,s.y=(-Ys.y*.5+.5)*Me.h,s.on=Ys.z<1&&Ys.x>-1.15&&Ys.x<1.15&&Ys.y>-1.2&&Ys.y<1.2),s}var ai={x:0,y:0,on:!1},$s={x:0,y:0,on:!1};function rc(t,e){if(!Me)return 0;let n=Me.G,i=0,s=1e9;for(let r of n.entities.values()){if(r.id===n.myId)continue;let o=r.dead||r.st&Ze.DEAD;if(r.k==="m"&&o)continue;let a=1.9,l=0,c=16;if(r.k==="m"?(a=Me.actors.heightOf(r),l=26,c=20):r.k==="l"?(a=.5,l=12,c=26):r.k==="n"?(l=8,c=22):r.k==="o"?(a=1.6,c=20):r.k==="p"&&(l=o?10:0,o&&(a=.6)),ga(r.x,r.y,0,ai),!ai.on)continue;ga(r.x,r.y,a,$s);let h=Math.max(1,ai.y-$s.y),f=Math.max(c,h*.38),u=((t-ai.x)*($s.x-ai.x)+(e-ai.y)*($s.y-ai.y))/(($s.x-ai.x)**2+($s.y-ai.y)**2||1);u=u<0?0:u>1?1:u;let m=Math.hypot(t-(ai.x+($s.x-ai.x)*u),e-(ai.y+($s.y-ai.y)*u));if(m>f)continue;let x=m-l;x<s&&(s=x,i=r.id)}return i}function Ib(){return Me}var Lu={};Cc(Lu,{addUpdater:()=>y2,initUI:()=>Iu,uiHit:()=>wc,updateUI:()=>Pu});var Pb=`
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
`;function gp(){if(document.getElementById("lh-css"))return;let t=document.createElement("style");t.id="lh-css",t.textContent=Pb,document.head.appendChild(t)}var Ae={G:null,root:null,zoom:1,panels:{},stack:[],drag:null,npcOpen:null,forgeIdx:-1,lastTarget:0,lastTargetT:0};function ot(t){try{Ae.G.emit("uisound",t)}catch{}}function H(t,e,...n){let i=document.createElement(t);e&&(i.className=e);for(let s of n)s==null||s===!1||i.append(s.nodeType?s:document.createTextNode(String(s)));return i}function sn(t,e,n=""){let i=H("button","lh-btn "+n,t);return i.type="button",i.addEventListener("click",s=>{s.stopPropagation(),!i.disabled&&e(s)}),i}function Ft(t,e){e=String(e),t.__t!==e&&(t.__t=e,t.textContent=e)}function Qt(t,e,n=""){e=!!e,t.__s!==e&&(t.__s=e,t.style.display=e?n:"none")}function In(t,e,n){n=!!n;let i="__c_"+e;t[i]!==n&&(t[i]=n,t.classList.toggle(e,n))}function Ks(t,e){let n=Math.max(0,Math.min(100,e)).toFixed(1);t.__w!==n&&(t.__w=n,t.style.width=n+"%")}function _i(t){for(;t.firstChild;)t.removeChild(t.firstChild)}var pn=t=>Math.round(t).toLocaleString("en-US");function $n(t,e,n={}){let i=H("div","lh-panel lh-p-"+t),s=H("div","lh-ph",e),r=H("div","lh-px","\xD7");r.addEventListener("click",()=>_n(t)),s.append(r);let o=H("div","lh-pb");i.append(s,o),Ae.root.append(i),i.addEventListener("contextmenu",l=>l.preventDefault());let a={name:t,el:i,head:s,body:o,titleEl:s.firstChild,open:!1,group:n.group||null,onOpen:n.onOpen,onClose:n.onClose,render:n.render,dirty:!0};return Ae.panels[t]=a,a}function oc(t,e){let n=Ae.panels[t];n&&(n.titleEl.nodeValue=e)}function es(t){let e=Ae.panels[t];return!!(e&&e.open)}function li(t,e){let n=Ae.panels[t];if(n){if(n.group)for(let i of Object.values(Ae.panels))i!==n&&i.open&&i.group===n.group&&_n(i.name,!0);n.open||(n.open=!0,n.el.classList.add("open"),Ae.stack.push(t),e||ot("open"),n.onOpen&&n.onOpen()),n.dirty=!0,n.render&&(n.render(),n.dirty=!1)}}function _n(t,e){let n=Ae.panels[t];if(!n||!n.open)return;n.open=!1,n.el.classList.remove("open");let i=Ae.stack.indexOf(t);i>=0&&Ae.stack.splice(i,1),Qi(),e||ot("close"),n.onClose&&n.onClose()}function Pn(t){es(t)?_n(t):li(t)}function yp(){return Ae.stack.length?(_n(Ae.stack[Ae.stack.length-1]),!0):!1}function bn(t){let e=Ae.panels[t];e&&(e.dirty=!0)}function vp(){for(let t of Object.values(Ae.panels))if(t.open&&t.dirty&&t.render){t.dirty=!1;try{t.render()}catch(e){console.error("ui render",t.name,e)}}}var zi,On,Ro=null;function _p(){zi=H("div","lh-tip"),On=H("div","lh-tip"),Ae.root.append(zi,On)}function Qi(){zi&&(zi.style.display="none",On.style.display="none",Ro=null)}function bp(){Ro&&!Ro.isConnected&&Qi()}function xp(t,e){let n=Ae.zoom,i=window.innerWidth/n,s=window.innerHeight/n;t/=n,e/=n,zi.style.display="block";let r=zi.offsetWidth,o=zi.offsetHeight,a=On.__on;a&&(On.style.display="block");let l=a?On.offsetWidth+6:0,c=a?On.offsetHeight:0,h=t+18;h+r+l>i-6&&(h=t-18-r),h<6&&(h=6);let f=e+14;if(f+Math.max(o,c)>s-6&&(f=s-6-Math.max(o,c)),f<6&&(f=6),zi.style.left=h+"px",zi.style.top=f+"px",a){let u=h+r+6;u+On.offsetWidth>i-6&&(u=h-On.offsetWidth-6),On.style.left=Math.max(6,u)+"px",On.style.top=f+"px"}else On.style.display="none"}function Mn(t,e){let n=i=>{if(Ae.drag&&Ae.drag.active)return;let s=e(i);if(!s){Qi();return}let r=Array.isArray(s)?s:[s];_i(zi),zi.append(r[0]),_i(On),On.__on=!!r[1],r[1]&&On.append(r[1]),Ro=t,xp(i.clientX,i.clientY)};t.addEventListener("mouseenter",n),t.addEventListener("mousemove",i=>{Ro===t?xp(i.clientX,i.clientY):n(i)}),t.addEventListener("mouseleave",()=>{Ro===t&&Qi()})}function Js(t,e){let n=H("div");t&&n.append(H("div","tl name r0",t));for(let i of[].concat(e||[]))n.append(H("div","tl desc",i));return n}function Ms(t,e,n){let i=Ae.G,s=H("div");e&&s.append(H("div","hd",e));let r=i.char?i.char.level:99,o=i.char?i.char.cls:null;for(let a of cd(t)){let l=H("div","tl "+a.c,a.t);a.c==="req"&&(/Requires level/.test(a.t)&&t.req>r||/ only$/.test(a.t)&&t.cls&&o&&t.cls!==o)&&l.classList.add("no"),s.append(l)}return n&&s.append(H("div","hint",n)),s}function Mp(t,e,n){let i=Ae.G,s=!n&&i.inv&&i.inv.equip?i.inv.equip[t.slot]:null,r=Ms(t,null,e);if(s&&s.id!==t.id){let o=i.char?i.char.cls:null,a=ls(t,o)-ls(s,o);if(!(t.cls&&o&&t.cls!==o)){let l=H("div","tl "+(a>.5?"lh-good":a<-.5?"lh-bad":"lh-dim"),a>.5?"\u25B2 Likely an upgrade":a<-.5?"\u25BC Likely worse than equipped":"\u25C6 About the same");l.style.marginTop="4px",r.insertBefore(l,r.querySelector(".hint"))}return[r,Ms(s,"Equipped")]}return r}function ac(t){let e=Ae.G.char;return e?!(t.cls&&t.cls!==e.cls)&&t.req<=e.level:!0}function Zn(t){return pt[t]&&pt[t].color||"#ccc"}function wp(t){t=String(t||"").toLowerCase();for(let e of Ae.G.entities.values())if(e.k==="p"&&e.n&&e.n.toLowerCase()===t)return e;if(Ae.G.party){for(let e of Ae.G.party.members)if(e.name.toLowerCase()===t)return e}return null}var js=new Map;function cc(t=64){let e=document.createElement("canvas");e.width=e.height=t;let n=e.getContext("2d");return n.lineJoin="round",n.lineCap="round",[e,n]}function Ut(t,e,n,i,s=1){t.beginPath(),t.moveTo(e[0],e[1]);for(let r=2;r<e.length;r+=2)t.lineTo(e[r],e[r+1]);t.closePath(),n&&(t.fillStyle=n,t.fill()),i&&(t.strokeStyle=i,t.lineWidth=s,t.stroke())}function on(t,e,n,i,s,r,o=1){t.beginPath(),t.arc(e,n,i,0,6.2832),s&&(t.fillStyle=s,t.fill()),r&&(t.strokeStyle=r,t.lineWidth=o,t.stroke())}function Pt(t,e,n,i,s,...r){let o=t.createLinearGradient(e,n,i,s);return r.forEach((a,l)=>o.addColorStop(l/(r.length-1),a)),o}function Kn(t,e,n,i,s,...r){let o=t.createRadialGradient(e,n,i,e,n,s);return r.forEach((a,l)=>o.addColorStop(l/(r.length-1),a)),o}function ws(t,e,n,i,s){t.save(),t.globalCompositeOperation="lighter",on(t,e,n,i,Kn(t,e,n,0,i,s,"rgba(0,0,0,0)")),t.restore()}var va=[["#b8b0a0","#6d675c","#3a362f"],["#e6e3da","#9a988f","#4a4841"],["#fff2c4","#cfb468","#6e5a22"]],ts=["#8a6238","#4a3018"],bi=["#94683e","#4d3219"],du=["#7a4a40","#3a211c"],Lb=["#5d5578","#2a2540"],ns=(t,e,n,i,s,r)=>Pt(t,n,i,s,r,...va[Math.min(2,e|0)]),Sp=[["#2a2420","#0c0a09"],["#1c2c44","#080b12"],["#3d3212","#0e0b05"],["#56260c","#120603"]];function Db(t,e){t.fillStyle=Kn(t,32,28,2,46,Sp[e][0],Sp[e][1]),t.fillRect(0,0,64,64),e>=2&&ws(t,32,34,30,e===3?"rgba(255,120,40,.33)":"rgba(255,210,80,.2)")}function xa(t,e){t.save(),t.translate(32,32),t.rotate(Math.PI/4),e(),t.restore()}function rn(t,e){t.save(),t.shadowColor="rgba(0,0,0,.8)",t.shadowBlur=5,t.shadowOffsetY=2,e(),t.restore()}var _a={sword(t,e){xa(t,()=>rn(t,()=>{let n=e===2?5:e===1?4:3.6;Ut(t,[-n,11,-n,-20,0,-28,n,-20,n,11],ns(t,e,-n,0,n,0),"#1a1815",.8),t.strokeStyle="rgba(0,0,0,.35)",t.lineWidth=1,t.beginPath(),t.moveTo(0,-22),t.lineTo(0,9),t.stroke();let i=e>=1?12:9;Ut(t,[-i,10,i,10,i-1,14,-i+1,14],Pt(t,0,10,0,14,"#d9a85a","#6a4a1c"),"#1a120a",.8),t.fillStyle=Pt(t,-2,0,2,0,bi[0],bi[1]),t.fillRect(-2.2,14,4.4,10),on(t,0,26,3.2,e===2?"#ffd27a":"#b98a48","#1a120a",.8)}))},axe(t,e){xa(t,()=>rn(t,()=>{t.fillStyle=Pt(t,-2,0,2,0,ts[0],ts[1]),t.fillRect(-2,-24,4,50);let n=i=>{t.beginPath(),t.moveTo(i*2,-22),t.quadraticCurveTo(i*12,-27,i*19,-24),t.quadraticCurveTo(i*15,-13,i*19,-2),t.quadraticCurveTo(i*12,-5,i*2,-8),t.closePath(),t.fillStyle=ns(t,e,i*2,0,i*19,0),t.fill(),t.strokeStyle="#1a1815",t.lineWidth=.8,t.stroke()};n(1),e>=1&&n(-1),t.fillStyle="#3a2a18",t.fillRect(-2.6,-22,5.2,3),t.fillRect(-2.6,-9,5.2,3)}))},mace(t,e){xa(t,()=>rn(t,()=>{if(t.fillStyle=Pt(t,-2,0,2,0,ts[0],ts[1]),t.fillRect(-2,-12,4,38),e>=1)Ut(t,[-7,-26,7,-26,11,-9,-11,-9],ns(t,2,-11,0,11,0),"#1a1508",.8),t.fillStyle="#6e5a22",t.fillRect(-12,-10,24,3.5),on(t,0,-5,2.4,"#3a2f10");else{for(let n=0;n<8;n++){let i=n/8*6.283;Ut(t,[Math.cos(i-.22)*7,-17+Math.sin(i-.22)*7,Math.cos(i)*12,-17+Math.sin(i)*12,Math.cos(i+.22)*7,-17+Math.sin(i+.22)*7],"#8a8478")}on(t,0,-17,8,Kn(t,-3,-20,1,10,"#d0c9ba","#4a463e"),"#1a1815",.8)}}))},staff(t,e){xa(t,()=>{rn(t,()=>{t.fillStyle=Pt(t,-2,0,2,0,ts[0],ts[1]),t.fillRect(-1.8,-14,3.6,42)}),t.strokeStyle=e?"#d9a85a":"#8a6238",t.lineWidth=2.6,t.beginPath(),t.arc(0,-20,7.5,.6,Math.PI*2-.9),t.stroke(),ws(t,0,-20,e?17:13,"rgba(255,130,40,.9)"),on(t,0,-20,e?4.8:4,Kn(t,-1,-21,0,5,"#fff6d0","#ff8a2a"))})},wand(t,e){xa(t,()=>{rn(t,()=>{t.fillStyle=Pt(t,-2,0,2,0,e?"#b98a48":ts[0],e?"#5a3c14":ts[1]),Ut(t,[-1.6,-8,1.6,-8,2.6,24,-2.6,24],t.fillStyle)}),ws(t,0,-15,14,e?"rgba(255,220,90,.9)":"rgba(255,110,40,.85)"),Ut(t,[0,-25,4.5,-15,0,-7,-4.5,-15],Pt(t,-4,0,4,0,"#fff8d8",e?"#ffc93a":"#ff7a2a"),"rgba(60,20,0,.6)",.7)})},bow(t,e){t.save(),t.translate(32,32),t.rotate(-.5),rn(t,()=>{t.strokeStyle=Pt(t,0,-26,0,26,e===2?"#3a3550":ts[0],e===2?"#8a80b0":"#6a4622",e===2?"#3a3550":ts[0]),t.lineWidth=e?4:3.4,t.beginPath(),t.moveTo(-8,-26),t.quadraticCurveTo(18,-14,8,0),t.quadraticCurveTo(18,14,-8,26),t.stroke()}),t.strokeStyle="rgba(240,235,220,.75)",t.lineWidth=.9,t.beginPath(),t.moveTo(-8,-26),t.lineTo(-8,26),t.stroke(),t.strokeStyle="#d0c4a8",t.lineWidth=1.5,t.beginPath(),t.moveTo(-9,0),t.lineTo(20,0),t.stroke(),Ut(t,[20,-3,26,0,20,3],"#cfcabd"),t.restore()},shield(t,e){rn(t,()=>{t.beginPath(),t.moveTo(13,9),t.lineTo(51,9),t.lineTo(51,30),t.quadraticCurveTo(50,48,32,57),t.quadraticCurveTo(14,48,13,30),t.closePath(),t.fillStyle=ns(t,e,13,9,51,50),t.fill(),t.strokeStyle="#14110d",t.lineWidth=1,t.stroke()}),t.beginPath(),t.moveTo(17,13),t.lineTo(47,13),t.lineTo(47,30),t.quadraticCurveTo(46,45,32,52),t.quadraticCurveTo(18,45,17,30),t.closePath(),t.fillStyle=Pt(t,17,13,47,50,e?"#6a2a1a":"#4a3a2a",e?"#2a0f08":"#22190f"),t.fill(),e&&(t.fillStyle="#c9a85a",t.fillRect(30,13,4,38),t.fillRect(17,25,30,4)),on(t,32,27,5,Kn(t,30,25,0,6,"#f0e8d0","#6d675c"),"#14110d",.8)},lantern(t,e){t.strokeStyle="#b98a48",t.lineWidth=2,t.beginPath(),t.arc(32,14,6,Math.PI,0),t.stroke(),ws(t,32,34,24,e?"rgba(255,220,120,.85)":"rgba(255,130,40,.8)"),rn(t,()=>{Ut(t,[22,20,42,20,45,24,19,24],"#8a6534","#1a120a",.8),Ut(t,[20,46,44,46,41,53,23,53],"#8a6534","#1a120a",.8)}),t.fillStyle=Kn(t,32,36,1,13,"#fff8d8",e?"#ffd24a":"#ff8a2a","rgba(120,40,0,.7)"),t.fillRect(22,24,20,22),t.strokeStyle="#5a3c14",t.lineWidth=2;for(let n of[22,32,42])t.beginPath(),t.moveTo(n,24),t.lineTo(n,46),t.stroke()},quiver(t,e){t.save(),t.translate(32,34),t.rotate(.45);for(let[n,i]of[[-5,"#c23a2b"],[0,"#e8dcc4"],[5,e?"#3fbf9a":"#c98a3a"]])t.strokeStyle="#cdbb96",t.lineWidth=1.4,t.beginPath(),t.moveTo(n,-8),t.lineTo(n,-26),t.stroke(),Ut(t,[n-3,-17,n,-26,n+3,-17,n,-14],i);rn(t,()=>{Ut(t,[-9,-10,9,-10,6,24,-6,24],Pt(t,-9,0,9,0,bi[0],bi[1]),"#1a120a",.8)}),t.fillStyle=e?"#c9a85a":"#6a4a2a",t.fillRect(-9,-10,18,4),t.fillRect(-7,8,14,3),t.restore()},hood(t){rn(t,()=>{t.beginPath(),t.moveTo(32,8),t.bezierCurveTo(8,10,10,40,14,54),t.lineTo(50,54),t.bezierCurveTo(54,40,56,10,32,8),t.closePath(),t.fillStyle=Pt(t,12,10,52,54,du[0],du[1]),t.fill(),t.strokeStyle="#140c0a",t.lineWidth=1,t.stroke()}),t.beginPath(),t.ellipse(32,33,11,15,0,0,6.283),t.fillStyle=Kn(t,32,33,2,15,"#0a0606","#1c1010"),t.fill()},cowl(t){rn(t,()=>{t.beginPath(),t.moveTo(32,9),t.bezierCurveTo(10,12,11,38,15,52),t.lineTo(49,52),t.bezierCurveTo(53,38,54,12,32,9),t.closePath(),t.fillStyle=Pt(t,12,10,52,54,bi[0],bi[1]),t.fill(),t.strokeStyle="#140c0a",t.lineWidth=1,t.stroke()}),t.beginPath(),t.ellipse(32,29,10,9,0,0,6.283),t.fillStyle="#0c0807",t.fill(),Ut(t,[20,36,44,36,41,50,23,50],Pt(t,0,36,0,50,"#5a3c20","#2a1a0c")),t.strokeStyle="rgba(230,200,150,.5)",t.lineWidth=1,t.setLineDash([2,2]),t.beginPath(),t.moveTo(32,10),t.lineTo(32,19),t.stroke(),t.setLineDash([])},helm(t,e){rn(t,()=>{e?(t.beginPath(),t.moveTo(17,52),t.lineTo(17,26),t.quadraticCurveTo(17,9,32,9),t.quadraticCurveTo(47,9,47,26),t.lineTo(47,52),t.closePath(),t.fillStyle=ns(t,1,17,0,47,0),t.fill(),t.strokeStyle="#14110d",t.lineWidth=1,t.stroke()):(t.beginPath(),t.arc(32,32,16,Math.PI,0),t.closePath(),t.fillStyle=ns(t,0,16,16,48,34),t.fill(),t.strokeStyle="#14110d",t.lineWidth=1,t.stroke(),t.beginPath(),t.ellipse(32,33,23,5.5,0,0,6.283),t.fillStyle=ns(t,0,9,30,55,38),t.fill(),t.stroke())}),e?(t.fillStyle="#0a0806",t.fillRect(20,26,24,3.6),t.fillRect(30.4,14,3.2,34),t.fillStyle="#c9a85a",t.fillRect(17,20,30,2)):(t.fillStyle="#4a463e",t.fillRect(30.5,33,3,13))},circlet(t){t.strokeStyle=Pt(t,10,0,54,0,"#8a6a22","#ffe9a0","#8a6a22"),t.lineWidth=4.5,rn(t,()=>{t.beginPath(),t.ellipse(32,34,20,9,0,0,6.283),t.stroke()}),ws(t,32,40,14,"rgba(255,120,40,.9)"),Ut(t,[32,33,37,41,32,49,27,41],Pt(t,27,0,37,0,"#fff2c0","#ff7a2a"),"#4a1a04",.8)},robe(t,e){let n=e?Lb:du;rn(t,()=>Ut(t,[24,8,40,8,56,22,50,30,43,25,46,57,18,57,21,25,14,30,8,22],Pt(t,8,8,56,57,n[0],n[1]),"#120b0a",1)),Ut(t,[28,8,36,8,32,17],"#0c0807"),t.fillStyle=e?"#c9a85a":"#a8743a",t.fillRect(30.5,17,3,40),t.fillRect(21,36,22,3)},hide(t,e){rn(t,()=>Ut(t,[22,9,28,9,32,15,36,9,42,9,53,17,48,27,44,24,45,55,19,55,20,24,16,27,11,17],Pt(t,11,9,53,55,e?"#6a5a44":bi[0],e?"#2a2318":bi[1]),"#120b0a",1)),t.strokeStyle="rgba(235,215,170,.7)",t.lineWidth=1.1;for(let n=0;n<5;n++)t.beginPath(),t.moveTo(29,22+n*6),t.lineTo(35,25+n*6),t.moveTo(35,22+n*6),t.lineTo(29,25+n*6),t.stroke();e&&(t.fillStyle="#1c1610",t.fillRect(19,40,26,3.5),on(t,32,41.7,2.4,"#c9a85a"))},plate(t,e){rn(t,()=>{Ut(t,[21,12,43,12,47,30,43,55,21,55,17,30],ns(t,e?1:0,17,12,47,55),"#14110d",1),on(t,15,18,9,Kn(t,12,15,1,10,va[e?1:0][0],va[e?1:0][2]),"#14110d",1),on(t,49,18,9,Kn(t,46,15,1,10,va[e?1:0][0],va[e?1:0][2]),"#14110d",1)}),t.strokeStyle="rgba(0,0,0,.45)",t.lineWidth=1.2,t.beginPath(),t.moveTo(32,14),t.lineTo(32,54),t.moveTo(19,38),t.quadraticCurveTo(32,44,45,38),t.moveTo(20,46),t.quadraticCurveTo(32,51,44,46),t.stroke(),e&&(t.strokeStyle="#c9a85a",t.lineWidth=1.6,t.beginPath(),t.moveTo(22,13),t.lineTo(32,24),t.lineTo(42,13),t.stroke())},gloves(t,e){let n=e?ns(t,0,14,10,50,54):Pt(t,14,10,50,54,bi[0],bi[1]);rn(t,()=>{t.beginPath(),t.moveTo(22,56),t.lineTo(20,40),t.quadraticCurveTo(13,34,15,26),t.quadraticCurveTo(18,24,21,30),t.lineTo(22,14),t.quadraticCurveTo(25,10,27,14),t.lineTo(28,11),t.quadraticCurveTo(31,7,33,11),t.lineTo(34,13),t.quadraticCurveTo(37,9,39,13),t.lineTo(40,17),t.quadraticCurveTo(43,14,45,18),t.lineTo(44,40),t.lineTo(42,56),t.closePath(),t.fillStyle=n,t.fill(),t.strokeStyle="#120d0a",t.lineWidth=1,t.stroke()}),t.fillStyle=e?"#4a463e":"#3a2412",t.fillRect(20.5,44,23,3.5),t.strokeStyle="rgba(0,0,0,.4)",t.lineWidth=1;for(let i of[27.5,33.5,39.5])t.beginPath(),t.moveTo(i,16),t.lineTo(i,30),t.stroke()},boots(t,e){let n=e?ns(t,0,14,8,52,56):Pt(t,14,8,52,56,bi[0],bi[1]);rn(t,()=>{t.beginPath(),t.moveTo(20,8),t.lineTo(36,8),t.lineTo(36,36),t.quadraticCurveTo(52,38,53,50),t.lineTo(53,55),t.lineTo(19,55),t.lineTo(19,38),t.closePath(),t.fillStyle=n,t.fill(),t.strokeStyle="#120d0a",t.lineWidth=1,t.stroke()}),t.fillStyle="#1a120a",t.fillRect(18,53,36,4),t.fillStyle=e?"#c9a85a":"#3a2412",t.fillRect(20,12,16,3),t.fillRect(19.5,34,17,3)},ring(t){t.strokeStyle=Pt(t,16,20,48,56,"#ffe9a0","#b98a2a","#5a3c10"),t.lineWidth=5.5,rn(t,()=>{t.beginPath(),t.ellipse(32,38,13,14,0,0,6.283),t.stroke()}),ws(t,32,20,13,"rgba(120,200,255,.8)"),Ut(t,[32,12,39,20,32,28,25,20],Pt(t,25,12,39,28,"#e8fbff","#3a9fd8"),"#0a2a44",.8)},amulet(t){t.strokeStyle="#c9a85a",t.lineWidth=1.8,t.setLineDash([3,2]),t.beginPath(),t.moveTo(12,8),t.quadraticCurveTo(32,40,52,8),t.stroke(),t.setLineDash([]),ws(t,32,40,16,"rgba(255,110,40,.85)"),rn(t,()=>Ut(t,[32,26,42,40,32,56,22,40],Pt(t,22,26,42,56,"#ffe9a0","#b9842a"),"#3a2208",1)),Ut(t,[32,32,37,40,32,49,27,40],Pt(t,27,32,37,49,"#fff2c0","#ff6a1a"))}};function Ub(t,e,n,i){return"i:"+t+":"+e+":"+n+(i?":u":"")}function pu(t){let e=Fr[t.base]||{};return Ep(e.vis||t.slot,e.tier||0,t.rar|0,!!t.u)}function Ep(t,e,n,i){let s=Ub(t,e,n,i),r=js.get(s);if(r)return r;let[o,a]=cc(64);Db(a,n);let l=_a[t]||_a.ring;try{l(a,e)}catch{}return i&&(a.save(),a.globalCompositeOperation="lighter",a.fillStyle=Kn(a,32,60,0,40,"rgba(255,130,40,.4)","rgba(0,0,0,0)"),a.fillRect(0,0,64,64),a.restore()),r=o.toDataURL(),js.set(s,r),r}var Nb={weapon:"sword",offhand:"shield",helm:"helm",chest:"plate",gloves:"gloves",boots:"boots",ring:"ring",amulet:"amulet"};function Ap(t){return Ep(Nb[t]||"ring",0,0,!1)}function hc(){let t=js.get("flask");if(t)return t;let[e,n]=cc(64);return n.fillStyle=Kn(n,32,30,2,44,"#2a1614","#0c0707"),n.fillRect(0,0,64,64),ws(n,32,40,24,"rgba(255,50,40,.45)"),n.beginPath(),n.moveTo(27,12),n.lineTo(37,12),n.lineTo(37,22),n.quadraticCurveTo(50,28,49,42),n.quadraticCurveTo(48,56,32,56),n.quadraticCurveTo(16,56,15,42),n.quadraticCurveTo(14,28,27,22),n.closePath(),n.fillStyle="rgba(200,220,230,.16)",n.fill(),n.strokeStyle="rgba(230,240,250,.6)",n.lineWidth=1.3,n.stroke(),n.save(),n.clip(),n.fillStyle=Pt(n,0,30,0,56,"#ff5a3a","#8a0f0c"),n.fillRect(10,31,44,30),n.fillStyle="rgba(255,200,180,.5)",n.fillRect(10,31,44,1.6),n.restore(),n.fillStyle="#7a5630",n.fillRect(26,7,12,6),n.strokeStyle="rgba(255,255,255,.5)",n.lineWidth=2,n.beginPath(),n.arc(30,40,11,2.4,3.6),n.stroke(),t=e.toDataURL(),js.set("flask",t),t}var Tp={warden:["#6a3a14","#1c0d05"],kindler:["#7a1f0a","#1c0503"],nightjar:["#0f4a44","#04120f"]};function Zt(t,e,n,i){t.save(),t.shadowColor=e,t.shadowBlur=n,i(),t.restore()}function ya(t,e,n,i,s,r="#f3ead6",o=2){let a=Math.atan2(s-n,i-e);t.strokeStyle=r,t.lineWidth=o,t.beginPath(),t.moveTo(e,n),t.lineTo(i,s),t.stroke(),Ut(t,[i+Math.cos(a)*4,s+Math.sin(a)*4,i+Math.cos(a+2.5)*6,s+Math.sin(a+2.5)*6,i+Math.cos(a-2.5)*6,s+Math.sin(a-2.5)*6],r),t.lineWidth=1.2;for(let l of[0,4])t.beginPath(),t.moveTo(e+Math.cos(a)*l,n+Math.sin(a)*l),t.lineTo(e+Math.cos(a)*l+Math.cos(a+2.4)*5,n+Math.sin(a)*l+Math.sin(a+2.4)*5),t.moveTo(e+Math.cos(a)*l,n+Math.sin(a)*l),t.lineTo(e+Math.cos(a)*l+Math.cos(a-2.4)*5,n+Math.sin(a)*l+Math.sin(a-2.4)*5),t.stroke()}function lc(t,e,n,i,s="#fff4c0",r="#ff8a2a",o="#c22a0a"){t.beginPath(),t.moveTo(e,n-14*i),t.bezierCurveTo(e+3*i,n-6*i,e+11*i,n-2*i,e+8*i,n+8*i),t.bezierCurveTo(e+6*i,n+14*i,e-6*i,n+14*i,e-8*i,n+8*i),t.bezierCurveTo(e-11*i,n,e-2*i,n-2*i,e,n-14*i),t.closePath(),t.fillStyle=Pt(t,e,n-14*i,e,n+12*i,r,r,o),t.fill(),t.beginPath(),t.moveTo(e,n-4*i),t.bezierCurveTo(e+5*i,n+2*i,e+4*i,n+10*i,e,n+10*i),t.bezierCurveTo(e-4*i,n+10*i,e-5*i,n+2*i,e,n-4*i),t.fillStyle=s,t.fill()}var Fb={cleave(t){Zt(t,"#ffb060",8,()=>{t.strokeStyle=Pt(t,10,50,54,14,"rgba(255,240,200,0)","#fff0c8","#ffb060"),t.lineWidth=7,t.beginPath(),t.arc(26,44,26,-1.75,.15),t.stroke(),t.lineWidth=2.5,t.strokeStyle="rgba(255,230,190,.6)",t.beginPath(),t.arc(26,44,17,-1.6,0),t.stroke()})},bash(t){t.save(),t.translate(-5,2),t.scale(.8,.8),t.translate(4,6),_a.shield(t,1),t.restore(),Zt(t,"#fff",6,()=>{t.strokeStyle="#fff2c8",t.lineWidth=2.6;for(let[e,n,i,s]of[[46,12,56,6],[50,24,60,22],[48,36,57,42]])t.beginPath(),t.moveTo(e,n),t.lineTo(i,s),t.stroke()})},charge(t){Zt(t,"#ffb060",8,()=>{for(let e=0;e<3;e++){let n=e*14;t.strokeStyle=`rgba(255,${230-e*30},${190-e*40},${.45+e*.27})`,t.lineWidth=6,t.beginPath(),t.moveTo(8+n,14),t.lineTo(24+n,32),t.lineTo(8+n,50),t.stroke()}})},rally(t){Zt(t,"#ffd27a",8,()=>{Ut(t,[10,26,22,26,34,14,34,50,22,38,10,38],"#f3dba8","#5a3c14",1),t.strokeStyle="#ffe2a8",t.lineWidth=3;for(let e of[8,15,22])t.beginPath(),t.arc(36,32,e,-.75,.75),t.stroke()})},quake(t){t.fillStyle="#3a2a1a",Ut(t,[4,40,60,40,60,60,4,60],"#2a1c10"),Zt(t,"#ff8a2a",10,()=>{t.strokeStyle="#ffb050",t.lineWidth=3,t.beginPath(),t.moveTo(32,30),t.lineTo(28,40),t.lineTo(36,46),t.lineTo(30,58),t.moveTo(28,40),t.lineTo(14,44),t.lineTo(8,54),t.moveTo(36,46),t.lineTo(50,44),t.lineTo(57,52),t.stroke()}),Zt(t,"#fff",4,()=>{Ut(t,[26,8,38,8,40,26,32,32,24,26],Pt(t,24,8,40,30,"#f0e8d8","#8a8478"),"#1a1815",1)})},whirl(t){Zt(t,"#ff8a2a",9,()=>{for(let e=0;e<3;e++)t.strokeStyle=["#fff0c8","#ffb060","#ff6a1a"][e],t.lineWidth=5-e,t.beginPath(),t.arc(32,32,10+e*7,e*2.1,e*2.1+3.9),t.stroke()}),on(t,32,32,3.5,"#fff6d8")},bolt(t){Zt(t,"#ff8a2a",12,()=>{t.save(),t.translate(36,28),t.rotate(.9),lc(t,0,0,1.25),t.restore(),t.strokeStyle="rgba(255,170,80,.7)",t.lineWidth=2;for(let[e,n]of[[10,44],[16,54],[6,54]])t.beginPath(),t.moveTo(e,n),t.lineTo(e+10,n-9),t.stroke()})},flare(t){Zt(t,"#ff8a2a",10,()=>{t.beginPath(),t.moveTo(8,56),t.lineTo(20,12),t.quadraticCurveTo(44,12,58,34),t.closePath(),t.fillStyle=Kn(t,8,56,4,56,"#fff6c8","#ffa030","rgba(200,40,10,.75)"),t.fill()}),t.strokeStyle="rgba(255,240,200,.6)",t.lineWidth=1.5;for(let[e,n]of[[26,16],[42,22],[52,32]])t.beginPath(),t.moveTo(8,56),t.lineTo(e,n),t.stroke()},step(t){Zt(t,"#ffb060",8,()=>{t.strokeStyle="rgba(255,190,110,.75)",t.lineWidth=3,t.setLineDash([3,6]),t.beginPath(),t.moveTo(12,50),t.quadraticCurveTo(22,20,46,18),t.stroke(),t.setLineDash([]),on(t,12,50,5,"rgba(255,120,40,.55)");let e=(n,i,s)=>Ut(t,[n,i-s,n+s*.28,i-s*.28,n+s,i,n+s*.28,i+s*.28,n,i+s,n-s*.28,i+s*.28,n-s,i,n-s*.28,i-s*.28],"#fff6d8");e(46,18,13),e(30,30,5)})},hearth(t){t.strokeStyle="#7a5630",t.lineWidth=5,t.beginPath(),t.moveTo(14,54),t.lineTo(50,44),t.moveTo(14,44),t.lineTo(50,54),t.stroke(),Zt(t,"#ffb040",14,()=>lc(t,32,30,1.45,"#fffbe0","#ffc040","#ff6a1a")),on(t,32,34,27,null,"rgba(160,255,170,.5)",1.6)},sunfall(t){Zt(t,"#ffd060",12,()=>{t.fillStyle=Pt(t,50,6,26,40,"rgba(255,200,90,0)","rgba(255,170,60,.9)"),Ut(t,[56,4,62,10,34,46,20,34],t.fillStyle),on(t,25,42,11,Kn(t,23,40,1,12,"#fffbe0","#ffb030","#c23a0a"))}),t.strokeStyle="rgba(255,140,60,.8)",t.lineWidth=2,t.beginPath(),t.ellipse(25,56,18,4,0,0,6.283),t.stroke()},lance(t){Zt(t,"#fff0a0",14,()=>{t.fillStyle=Pt(t,4,60,60,4,"rgba(255,200,90,.2)","#fff8d8","#ffffff"),Ut(t,[4,56,8,60,62,8,56,2],t.fillStyle)}),t.strokeStyle="#fff",t.lineWidth=2,t.beginPath(),t.moveTo(8,56),t.lineTo(58,6),t.stroke(),on(t,10,54,7,"rgba(255,220,130,.8)")},loose(t){Zt(t,"#bff",5,()=>ya(t,12,52,48,16,"#f3ead6",2.6))},volley(t){Zt(t,"#bff",5,()=>{ya(t,14,54,20,12,"#f3ead6",2),ya(t,14,54,44,18,"#f3ead6",2),ya(t,14,54,54,40,"#f3ead6",2)})},tumble(t){Zt(t,"#8fe",7,()=>{t.strokeStyle="#d8fff2",t.lineWidth=4,t.beginPath(),t.arc(30,34,17,2.6,6.6),t.stroke(),Ut(t,[50,30,54,46,40,42],"#d8fff2"),t.fillStyle="rgba(200,255,240,.35)";for(let[e,n,i]of[[14,50,3],[9,42,2.2],[20,56,2]])on(t,e,n,i,t.fillStyle)})},snare(t){t.strokeStyle="#b9b3a4",t.lineWidth=2.4,Zt(t,"#000",3,()=>{t.beginPath(),t.ellipse(32,36,22,12,0,0,6.283),t.stroke();for(let e=0;e<10;e++){let n=e/10*6.283,i=32+Math.cos(n)*22,s=36+Math.sin(n)*12;Ut(t,[i-2.5,s,i,s-9,i+2.5,s],"#e8e2d2")}}),Zt(t,"#f44",8,()=>on(t,32,36,4,"#d8452f"))},mark(t){Zt(t,"#ff5a4a",9,()=>{t.strokeStyle="#ff6a5a",t.lineWidth=3,t.beginPath(),t.arc(32,32,19,0,6.283),t.stroke();for(let[e,n,i,s]of[[32,5,32,17],[32,47,32,59],[5,32,17,32],[47,32,59,32]])t.beginPath(),t.moveTo(e,n),t.lineTo(i,s),t.stroke()}),t.fillStyle="#f0e8d8",t.beginPath(),t.arc(32,30,8,0,6.283),t.fill(),t.fillRect(27.5,34,9,7),on(t,29,30,2.2,"#1a0a08"),on(t,35,30,2.2,"#1a0a08")},barrage(t){Zt(t,"#8fe",5,()=>{for(let[e,n]of[[16,6],[30,2],[44,8],[22,22],[38,24],[52,20]])ya(t,e,n,e-6,n+26,"#dfeee6",1.8)}),t.strokeStyle="rgba(120,255,220,.7)",t.lineWidth=2,t.beginPath(),t.ellipse(30,56,24,4.5,0,0,6.283),t.stroke()}};function fc(t){let e="s:"+t,n=js.get(e);if(n)return n;let i=zt[t]||{},s=Tp[i.cls]||Tp.warden,[r,o]=cc(64);o.fillStyle=Kn(o,32,26,2,48,s[0],s[1]),o.fillRect(0,0,64,64);try{(Fb[t]||(()=>{}))(o)}catch{}return o.fillStyle=Pt(o,0,0,0,64,"rgba(255,255,255,.1)","rgba(255,255,255,0)","rgba(0,0,0,.25)"),o.fillRect(0,0,64,64),n=r.toDataURL(),js.set(e,n),n}function ba(t){let e="c:"+t,n=js.get(e);if(n)return n;let[i,s]=cc(128);s.scale(2,2);let r=pt[t]&&pt[t].color||"#fff";if(ws(s,32,32,30,r+"55"),on(s,32,32,27,"rgba(10,8,6,.8)",r,1.4),on(s,32,32,23.5,null,r+"55",.7),s.save(),s.beginPath(),s.arc(32,32,23,0,6.283),s.clip(),t==="warden")s.translate(32,32),s.scale(.62,.62),s.translate(-32,-31),_a.shield(s,1),s.setTransform(2,0,0,2,0,0),Zt(s,"#ffb040",8,()=>lc(s,32,31,.5));else if(t==="kindler"){Zt(s,"#ff8a2a",12,()=>lc(s,32,33,1.15,"#fffbe0","#ffa030","#d2360a")),s.strokeStyle=r,s.lineWidth=1.2;for(let o=0;o<8;o++){let a=o/8*6.283+.39;s.beginPath(),s.moveTo(32+Math.cos(a)*18,32+Math.sin(a)*18),s.lineTo(32+Math.cos(a)*22,32+Math.sin(a)*22),s.stroke()}}else s.translate(32,32),s.scale(.72,.72),s.translate(-32,-32),_a.bow(s,2),s.setTransform(2,0,0,2,0,0),Zt(s,r,6,()=>{s.strokeStyle=r,s.lineWidth=1.6,s.beginPath(),s.moveTo(14,44),s.quadraticCurveTo(24,46,30,38),s.stroke()});return s.restore(),n=i.toDataURL(),js.set(e,n),n}var Co=t=>Math.round(t*100)+"%";function Ob(){let t=Ae.G.char&&Ae.G.char.stats;return!t||!t.cdr?0:Math.min(.75,t.cdr>1?t.cdr/100:t.cdr)}function uc(t,e){let n=zt[t],i=Math.max(1,e)-1,s=[];if(n.mult){let r=n.mult+n.perRank*i;n.kind==="zone"||n.kind==="channel"?s.push(`${Co(r)} weapon damage every ${n.tick}s`):n.kind==="fan"?s.push(`${n.count} arrows, ${Co(r)} weapon damage each`):s.push(`${Co(r)} weapon damage`)}return n.heal&&s.push(`Heals ${(n.heal*100).toFixed(1)}% of life every ${n.tick}s`),n.burn&&s.push(`Burns for ${Co(n.burn)} weapon damage per second for ${n.burnDur}s`),n.dr&&s.push(`${Co(n.dr+n.perRank*i)} less damage taken for ${n.dur}s`),n.amp&&s.push(`Marked foes take ${Co(n.amp+n.perRank*i)} more damage for ${n.dur}s`),n.stun&&s.push(`Stuns for ${n.stun}s`),n.root&&s.push(`Roots for ${n.root}s`),n.radius&&s.push(`Radius ${n.radius} yards`),s}function dc(t){let e=Ae.G,n=zt[t];if(!n)return null;let i=e.char,s=i&&i.skills&&i.skills[t]||0,r=i&&i.stats&&i.stats.ranks&&i.stats.ranks[t]!=null?i.stats.ranks[t]:s,o=H("div");o.append(H("div","tl name r2",n.name));let a=Nr[n.slot];o.append(H("div","tl sub",(s>0?`Rank ${r}`:"Not learned")+"  \xB7  "+(a==="LMB"?"Left mouse":a==="RMB"?"Right mouse":"Key "+a)));let l=[];n.cost&&l.push(`${n.cost} spirit`),n.cd&&l.push(`${(n.cd*(1-Ob())).toFixed(1).replace(/\.0$/,"")}s cooldown`),n.range&&n.kind!=="arc"&&l.push(`range ${n.range}`),l.length&&o.append(H("div","tl num",l.join("  \xB7  "))),o.append(H("div","tl desc",n.desc));for(let c of uc(t,Math.max(1,r)))o.append(H("div","tl base",c));if(s>0&&s<10&&n.perRank){let c=uc(t,r+1)[0];c&&o.append(H("div","tl next","Next rank: "+c))}return i&&i.level<n.lvl?o.append(H("div","tl req no","Requires level "+n.lvl)):i&&s===0&&o.append(H("div","tl next","Spend a skill point to learn (K)")),o}var Ye,ge={},Pp=[],ko=1,pc=0,Rp=0,Ma={},Bb=!1,mc=0;function Lp(t){Ye=t;try{Ma=JSON.parse(localStorage.getItem("lh_tips")||"{}")||{}}catch{Ma={}}ge.vig=H("div","lh-vig"),ge.flash=H("div","lh-flash"),Ae.root.append(ge.vig,ge.flash),ge.hud=H("div","lh-hud"),ge.life=Cp("life","Life"),ge.spirit=Cp("spirit","Spirit");let e=H("div","lh-bar");ge.skills=H("div","lh-skills");for(let r=0;r<6;r++){let o=H("div","lh-sk");o.append(H("div","key",Nr[r]),o._rank=H("div","rank"),o._cd=H("div","cd"),o._cdt=H("div","cdt"),o._lock=H("div","lock"),H("div","pip","+")),o.addEventListener("click",a=>{let l=Ye.char;if(l){if(o.classList.contains("canup")||!l.skills[o._id]){Pn("skills");return}r>=2&&Ye.act.castSlot&&Ye.act.castSlot(r)}}),Mn(o,()=>o._id?dc(o._id):null),Pp.push(o),ge.skills.append(o),r===1&&ge.skills.append(H("div","lh-sep"))}ge.skills.append(H("div","lh-sep")),ge.flask=H("div","lh-sk lh-flask"),ge.flask.style.backgroundImage=`url(${hc()})`,ge.flask.append(H("div","key","Q"),ge.flaskCnt=H("div","cnt","0"),ge.flask._cd=H("div","cd"),ge.flask._cdt=H("div","cdt")),ge.flask.addEventListener("click",()=>Ye.act.flask&&Ye.act.flask()),Mn(ge.flask,()=>Js("Hearth Flask",["Restores 45% of your life over 2.5 seconds.",`You carry ${Ye.char?Ye.char.flasks:0} of ${8}. Marrow the Quartermaster sells more.`])),ge.skills.append(ge.flask),ge.xp=H("div","lh-xp"),ge.xpf=H("i","f"),ge.xp.append(ge.xpf);for(let r=1;r<10;r++){let o=H("div","tk");o.style.left=r*10+"%",ge.xp.append(o)}Mn(ge.xp,()=>Ye.char?Js("Level "+Ye.char.level,[`${pn(Ye.char.xp)} / ${pn(Ye.char.xpNext)} experience`]):null);let n=H("div","lh-under");ge.lvl=H("b",null,""),ge.gold=H("span","g","0");let i=H("span",null,H("span","lh-coin"),ge.gold);n.append(ge.lvl,i),e.append(ge.skills,ge.xp,n),ge.hud.append(ge.life,e,ge.spirit),Ae.root.append(ge.hud),ge.menu=H("div","lh-menu");let s=(r,o,a,l)=>{let c=H("div","lh-mb",r,H("div","dot"));return c.dataset.k=r,c.addEventListener("click",()=>{l()}),Mn(c,()=>Js(o,a?["Hotkey: "+a]:[])),ge.menu.append(c),c};ge.mbChar=s("C","Character","C",()=>Pn("char")),ge.mbSkills=s("K","Skills & Talents","K",()=>Pn("skills")),ge.mbInv=s("I","Inventory","I",()=>Pn("inv")),s("M","World Map","M",()=>Pn("map")),s("?","Help","H",()=>Pn("help")),s("\u266A","Sound",null,()=>Pn("set")),ge.ping=H("div","lh-ping"),Ae.root.append(ge.menu,ge.ping),ge.target=H("div","lh-target"),ge.tn=H("div","tn"),ge.ts=H("div","ts"),ge.thp=H("div","lh-hpbar"),ge.thpf=H("i"),ge.thpt=H("span"),ge.thp.append(ge.thpf,ge.thpt),ge.taf=H("div","af"),ge.ttip=H("div","tip"),ge.target.append(ge.tn,ge.ts,ge.thp,ge.taf,ge.ttip),ge.boss=H("div","lh-boss"),ge.bn=H("div","bn"),ge.bb=H("div","bb"),ge.bbf=H("i"),ge.bb.append(ge.bbf);for(let r of[70,35]){let o=H("u");o.style.left=r+"%",ge.bb.append(o)}ge.bp=H("div","bp"),ge.boss.append(ge.bn,ge.bb,ge.bp),Ae.root.append(ge.target,ge.boss),ge.zone=H("div","lh-zone"),ge.zname=H("div","zn"),ge.zsub=H("div","zs"),ge.zone.append(ge.zname,H("div","zl"),ge.zsub),ge.toasts=H("div","lh-toasts"),ge.feed=H("div","lh-feed"),Ae.root.append(ge.zone,ge.toasts,ge.feed),ge.death=H("div","lh-death"),ge.death.append(H("h1",null,"You have fallen"),ge.deathP=H("p",null,"The Gloam closes over you. An ally standing beside you can raise you \u2014 or let the Hearth call you home."),sn("Wake at the Hearth",()=>{ot("click"),Ye.act.respawn&&Ye.act.respawn()},"big ember")),Ae.root.append(ge.death),Ye.on("zone",r=>Hb(r)),Ye.on("sys",(r,o)=>zb(r,o)),Ye.on("levelup",r=>{Dp("Level "+(r||Ye.char&&Ye.char.level||""),"level","The fire in you grows")}),Ye.on("dead",()=>mu(!0)),Ye.on("alive",()=>mu(!1)),Ye.on("ev",Vb),Ye.on("cd",r=>{})}function Cp(t,e){let n=H("div","lh-orb "+t);return n._fill=H("div","fill"),n._num=H("div","num"),n._v=H("span"),n._l=H("small",null,e),n._num.append(n._v,n._l),n.append(n._fill,H("div","glass"),n._num),n}function kp(t,e,n){let s=((n>0?Math.max(0,Math.min(1,e/n)):0)*100).toFixed(1);t.__h!==s&&(t.__h=s,t._fill.style.height=s+"%"),Ft(t._v,Math.max(0,Math.ceil(e))+" / "+Math.round(n))}function mu(t){ge.death.classList.toggle("on",!!t)}function Dp(t,e="quest",n){let i=H("div","lh-toast "+e,t);for(n&&i.append(H("small",null,n)),ge.toasts.append(i);ge.toasts.children.length>3;)ge.toasts.firstChild.remove();setTimeout(()=>i.remove(),4300)}function zb(t,e){if(e=e||"info",e==="quest"||e==="boss"){t=String(t);let i=t.indexOf(" \u2014 "),s=null;i>0?(s=t.slice(i+3),t=t.slice(0,i)):t.length>52&&(i=t.indexOf(". "))>0&&(s=t.slice(i+2),t=t.slice(0,i+1)),Dp(t,e,s);return}let n=H("div",e,t);for(ge.feed.append(n);ge.feed.children.length>6;)ge.feed.firstChild.remove();setTimeout(()=>n.remove(),6100)}function Hb(t){let e=Tn[t];e&&(ge.zname.textContent=e.name,ge.zsub.textContent=e.sub,ge.zone.classList.remove("on"),ge.zone.offsetWidth,ge.zone.classList.add("on"))}function Vb(t){let e=t[0];if(e==="hit"){let n=Ye.me;if(!n)return;if(t[1]===Ye.myId&&!(t[3]&(ft.HEAL|ft.DODGE|ft.MANA))){let i=Ye.char&&Ye.char.stats&&Ye.char.stats.hp||n.mhp||100;t[2]>=i*.12&&(ge.flash.classList.remove("on"),ge.flash.offsetWidth,ge.flash.classList.add("on"))}else if(t[4]===Ye.myId&&!(t[3]&ft.HEAL)){let i=Ye.entities.get(t[1]);i&&i.k==="m"&&(Ae.lastTarget=t[1],Ae.lastTargetT=Ye.now)}}else e==="boss"&&(t[1]==="phase"?ko=t[2]||1:(t[1]==="reset"||t[1]==="dead")&&(ko=1))}function Wb(){let t=Ye.char,e=Ye.me;if(!t)return;let n=pt[t.cls].skills,i=e?e.mp:0;for(let s=0;s<6;s++){let r=Pp[s],o=n[s],a=zt[o];r._id!==o&&(r._id=o,r.style.backgroundImage=`url(${fc(o)})`);let l=t.skills[o]||0,c=t.stats&&t.stats.ranks&&t.stats.ranks[o]!=null?t.stats.ranks[o]:l,h=t.level<a.lvl;In(r,"locked",l<=0),Ft(r._lock,h?"Lv "+a.lvl:l<=0?"Learn":""),Ft(r._rank,l>0?c:""),In(r,"canup",t.skillPts>0&&!h&&l<=0),In(r,"nomana",l>0&&a.cost>0&&i<a.cost),Ip(r,Ye.cds[o])}Ip(ge.flask,Ye.cds.flask),Ft(ge.flaskCnt,t.flasks|0),In(ge.flask,"empty",!(t.flasks>0))}function Ip(t,e){let n=e?e.end-Ye.now:0;if(n>.02){In(t,"cding",!0);let i=(1-Math.min(1,n/Math.max(.01,e.dur))).toFixed(3);t.__p!==i&&(t.__p=i,t._cd.style.setProperty("--p",i)),Ft(t._cdt,n>=1?Math.ceil(n):n.toFixed(1)),t.__was=!0}else t.__was&&(t.__was=!1,In(t,"cding",!1),e&&e.dur>=1.5&&(t.classList.remove("ready"),t.offsetWidth,t.classList.add("ready")))}function Gb(t){return t.k==="p"?t.n||"Wanderer":t.k==="m"?t.n||(Rt[t.t]?Rt[t.t].name:t.t):t.k==="n"?Qn[t.t]?Qn[t.t].name:t.t:""}function qb(){let t=Ye.mouse&&Ye.mouse.hover?Ye.entities.get(Ye.mouse.hover):null;if(t&&(t.k==="l"||t.k==="o")&&(t=null),!t&&Ae.lastTarget&&Ye.now-Ae.lastTargetT<4&&(t=Ye.entities.get(Ae.lastTarget),t&&t.st&Ze.DEAD&&(t=null)),t&&t.k==="m"&&t.el===3&&(t=null),!t||t.id===Ye.myId){Qt(ge.target,!1,"block");return}Qt(ge.target,!0,"block"),Ft(ge.tn,Gb(t));let e="#f3ead6",n="";if(t.k==="m"){let o=Rt[t.t]||{};e=t.el===2?"#ffd75a":t.el===1?"#7cc4ff":"#f3ead6",n=`Level ${t.l} ${t.n&&o.name||""}${t.el===2?" \xB7 Pack Leader":t.el===1?" \xB7 Pack":""}`}else t.k==="p"?(e=Zn(t.c),n=`Level ${t.l} ${pt[t.c]?pt[t.c].name:""}`):t.k==="n"&&(e="#ffd9a0",n=Qn[t.t]?Qn[t.t].title:"");ge.tn.__col!==e&&(ge.tn.__col=e,ge.tn.style.color=e),Ft(ge.ts,n);let i=t.k!=="n"&&t.mhp>0;Qt(ge.thp,i,"block"),i&&(Ks(ge.thpf,t.hp/t.mhp*100),Ft(ge.thpt,Math.max(0,Math.ceil(t.hp))+" / "+Math.round(t.mhp)));let s=t.k==="m"&&t.af?t.af.join(","):"";if(ge.taf.__k!==s&&(ge.taf.__k=s,ge.taf.textContent="",s))for(let o of t.af){let a=Is[o];if(!a)continue;let l=H("span",null,a.name);l.style.color=a.color,l.style.textShadow=`0 0 8px ${a.color}, 0 1px 2px #000`,ge.taf.append(l)}let r="";if(t.k==="m"&&Rt[t.t]&&Rt[t.t].tip){let o=Ma[t.t]||0;if(o<4){if(r=Rt[t.t].tip,ge.ttip.__for!==t.id){ge.ttip.__for=t.id,Ma[t.t]=o+1;try{localStorage.setItem("lh_tips",JSON.stringify(Ma))}catch{}}}else ge.ttip.__for===t.id&&(r=Rt[t.t].tip)}Qt(ge.ttip,!!r,"inline-block"),Ft(ge.ttip,r)}function Xb(){let t=null;if(Ye.boss&&Ye.boss.id&&(t=Ye.entities.get(Ye.boss.id)||Ye.boss,Ye.boss.phase&&(ko=Ye.boss.phase)),!t){if(Ye.now-Rp>.4){Rp=Ye.now,pc=0;for(let n of Ye.entities.values())if(n.k==="m"&&n.el===3&&!(n.st&Ze.DEAD)){pc=n.id;break}}t=pc?Ye.entities.get(pc):null}if(!t||t.hp<=0||t.st&Ze.DEAD){Qt(ge.boss,!1,"block"),t||(ko=1);return}Qt(ge.boss,!0,"block"),Ft(ge.bn,t.name||t.n||(Rt[t.t]?Rt[t.t].name:"Oruun, the Sun-Eater")),Ks(ge.bbf,t.hp/Math.max(1,t.mhp)*100);let e=ko||1;In(ge.boss,"p2",e===2),In(ge.boss,"p3",e===3),Ft(ge.bp,e===1?"The King in Ash":e===2?"Eclipse":"The Dying Sun"),Qt(ge.target,!1,"block")}function Up(t){let e=Ye.char,n=Ye.me,i=!!(Ye.joined&&e&&n);if(Qt(ge.hud,i,"flex"),Qt(ge.menu,i,"flex"),!i){Qt(ge.target,!1,"block"),Qt(ge.boss,!1,"block"),ge.vig.style.opacity=0;return}let s=e.stats&&e.stats.hp||n.mhp||1,r=e.stats&&e.stats.mp||n.mmp||1;kp(ge.life,n.hp,s),kp(ge.spirit,n.mp==null?r:n.mp,r);let o=n.hp/s,l=!(Ye.dead||(n.st&Ze.DEAD)!==0)&&o<.35&&o>0;In(ge.life,"low",l),In(ge.vig,"low",l),!l&&ge.vig.__o!==0?(ge.vig.__o=0,ge.vig.style.opacity=0):l&&(ge.vig.__o=1),l?(mc-=t,mc<=0&&(mc=.85,Ye.emit("uisound","heartbeat"))):mc=0,Bb=l,ge.death.classList.contains("on")!==!!Ye.dead&&mu(Ye.dead),Wb(),Ks(ge.xpf,e.xpNext>0?e.xp/e.xpNext*100:0),Ft(ge.lvl,`Level ${e.level} ${pt[e.cls].name}`),Ft(ge.gold,pn(e.gold||0)),In(ge.mbChar,"pts",e.attrPts>0),In(ge.mbSkills,"pts",e.skillPts>0||Yb(e)),Ft(ge.ping,Ye.ping?Math.round(Ye.ping)+" ms":""),qb(),Xb()}function Yb(t){if(!t||!t.talents)return!1;for(let e=0;e<ks.length;e++)if(t.level>=ks[e]&&(t.talents[e]==null||t.talents[e]<0))return!0;return!1}var mt,Ta=null,wa,zp,ci,Hp,Sa=2,rt={},gu=0,xu=0,Jt=2,Vp=212,Np=62,Fp=[[9,8,10],[44,47,36],[96,78,54],[78,73,66],[30,42,34],[20,40,60],[60,60,70],[150,142,128],[20,44,28],[96,72,42],[128,96,54],[84,38,34],[58,50,38],[92,88,80],[112,112,130],[165,162,172],[255,140,50]];function $b(){let t=mt.world,e=t.W,n=t.H,i=document.createElement("canvas");i.width=e*Jt,i.height=n*Jt;let s=i.getContext("2d"),r=s.createImageData(e*Jt,n*Jt),o=r.data;for(let a=0;a<n;a++)for(let l=0;l<e;l++){let c=t.tiles[a*e+l],h=Fp[c]||Fp[0],f=0;c!==0&&(l>0&&t.tiles[a*e+l-1]===0||l<e-1&&t.tiles[a*e+l+1]===0||a>0&&t.tiles[(a-1)*e+l]===0||a<n-1&&t.tiles[(a+1)*e+l]===0)&&(f=26);for(let u=0;u<Jt;u++)for(let m=0;m<Jt;m++){let x=(qt(l*Jt+m,a*Jt+u,7)-.5)*(c===0?5:16)+f,_=((a*Jt+u)*e*Jt+l*Jt+m)*4;o[_]=Math.max(0,Math.min(255,h[0]+x)),o[_+1]=Math.max(0,Math.min(255,h[1]+x)),o[_+2]=Math.max(0,Math.min(255,h[2]+x)),o[_+3]=255}}s.putImageData(r,0,0),s.globalCompositeOperation="lighter";for(let a of t.lights){let l=a.r*Jt*.7,c=s.createRadialGradient(a.x*Jt,a.y*Jt,0,a.x*Jt,a.y*Jt,l),h=a.c>>16&255,f=a.c>>8&255,u=a.c&255;c.addColorStop(0,`rgba(${h},${f},${u},${a.k==="hearth"?.5:.28})`),c.addColorStop(1,"rgba(0,0,0,0)"),s.fillStyle=c,s.fillRect(a.x*Jt-l,a.y*Jt-l,l*2,l*2)}return s.globalCompositeOperation="source-over",i}function Wp(t){mt=t,Ta=$b(),rt.tr=H("div","lh-tr"),rt.mm=H("div","lh-mm"),wa=document.createElement("canvas"),wa.width=wa.height=Vp*2,zp=wa.getContext("2d"),rt.mm.append(wa),rt.mm.addEventListener("click",()=>Pn("map")),Mn(rt.mm,()=>Js(Tn[mt.zone]?Tn[mt.zone].name:"Map",["Click or press M for the world map."])),rt.zn=H("div","lh-zn"),rt.quest=H("div","lh-quest"),rt.qt=H("div","qt"),rt.qx=H("div","qx"),rt.qp=H("div","qp"),rt.qbar=H("div","qbar"),rt.qbf=H("i"),rt.qbar.append(rt.qbf),rt.qd=H("div","qd"),rt.quest.append(rt.qt,rt.qx,rt.qp,rt.qbar,rt.qd),rt.tr.append(rt.mm,rt.zn,rt.quest),Ae.root.append(rt.tr);let e=$n("map","The Road North",{render:()=>{Zb(),qp()}});rt.wrap=H("div","lh-mapwrap"),ci=document.createElement("canvas"),Hp=ci.getContext("2d"),rt.wrap.append(ci),rt.labels=[];let n=[410,326,208,124,30];Tn.forEach((i,s)=>{let r=H("div","lh-maplabel "+(s%2?"l":"r"),i.name,H("small",null,i.lvl[1]?`levels ${i.lvl[0]}${i.lvl[1]!==i.lvl[0]?"\u2013"+i.lvl[1]:""} \xB7 ${i.sub}`:i.sub));r._y=n[s],rt.labels.push(r),rt.wrap.append(r)}),e.body.style.padding="0",e.body.style.overflow="visible",e.body.append(rt.wrap)}function Zb(){let t=mt.world,e=window.innerHeight/Ae.zoom;Sa=Math.max(1.2,Math.min(2.3,(e-120)/t.H));let n=Math.round(t.W*Sa),i=Math.round(t.H*Sa);(ci.width!==n||ci.height!==i)&&(ci.width=n,ci.height=i,ci.style.width=n+"px",ci.style.height=i+"px");for(let s of rt.labels)s.style.top=Math.round(s._y*Sa-12)+"px"}function Ss(t,e,n,i,s,r){t.beginPath(),t.arc(e,n,i,0,6.2832),t.fillStyle=s,t.fill(),r&&(t.strokeStyle=r,t.lineWidth=1.5,t.stroke())}function Ea(t,e,n,i,s,r){t.beginPath(),t.moveTo(e,n-i),t.lineTo(e+i*.7,n),t.lineTo(e,n+i),t.lineTo(e-i*.7,n),t.closePath(),t.fillStyle=s,t.fill(),r&&(t.strokeStyle=r,t.lineWidth=1.2,t.stroke())}var Io=null,Op=-9,yu="";function vu(){let t=mt.char,e=mt.me,n=t&&t.quest?Bc[t.quest.i]:null;if(!n||!e)return Io=null,yu="",null;let i=n.id;if(i===yu&&mt.now-Op<2)return Io;yu=i,Op=mt.now;let s=mt.world;if(n.type==="reach")Io=s.pois.waypoints.find(r=>r.id===n.target)||null;else if(n.type==="boss")Io=s.pois.arena;else{let r=null,o=1e18;for(let a of s.camps){if(n.type==="elite"?!a.elite:n.target&&n.target!=="any"&&!a.mobs.some(c=>c[0]===n.target))continue;let l=(a.x-e.x)*(a.x-e.x)+(a.y-e.y)*(a.y-e.y);l<o&&(o=l,r=a)}Io=r}return Io}function Gp(t){let e=mt.me,n=mt.world;return t&&n.inTown(e.x,e.y)&&!n.inTown(t.x,t.y)?{x:n.pois.outside.x,y:n.pois.outside.y,gate:!0}:t}var Kb=["east","north-east","north","north-west","west","south-west","south","south-east"],Jb=["\u2192","\u2197","\u2191","\u2196","\u2190","\u2199","\u2193","\u2198"],Bp=t=>(Math.round(t/(Math.PI/4))%8+8)%8;function jb(){let t=vu(),e=mt.me;if(!t||!e)return"";let n=Gp(t),i=n.x-e.x,s=n.y-e.y,r=Math.hypot(i,s);if(!n.gate&&r<9)return"\u25C6 It is here \u2014 look around you";let o=Jb[Bp(Math.atan2(-(i+s),i-s))],a=Kb[Bp(Math.atan2(-s,i))];return n.gate?`${o} Out through the Cinder Gate, ${Math.round(r)} paces ${a}`:`${o} ${Math.round(r)} paces ${a}`}function Qb(){let t=mt.me;if(!t)return;let e=Vp*2,n=e/Np,i=e/2,s=zp;s.fillStyle="#070606",s.fillRect(0,0,e,e),s.imageSmoothingEnabled=!0;let r=Np*.72;s.save(),s.translate(i,i),s.rotate(Math.PI/4),s.drawImage(Ta,(t.x-r)*Jt,(t.y-r)*Jt,2*r*Jt,2*r*Jt,-r*n,-r*n,2*r*n,2*r*n),s.restore();let o=Math.SQRT1_2*n,a=(u,m)=>{let x=u-t.x,_=m-t.y;return[i+(x-_)*o,i+(x+_)*o]},l=(u,m,x)=>{let _=u-i,g=m-i,p=Math.hypot(_,g);return p>x?[i+_*x/p,i+g*x/p,!0,Math.atan2(g,_)]:[u,m,!1,0]},c=mt.char&&mt.char.wps||[];for(let u of mt.world.pois.waypoints){let[m,x]=a(u.x,u.y);if(Math.hypot(m-i,x-i)>i+10)continue;let _=c.includes(u.id);Ea(s,m,x,9,_?"#8fe8ff":"#3a5560",_?"#e8fbff":"#111")}let h=new Set;if(mt.party)for(let u of mt.party.members)h.add(u.id);for(let u of mt.entities.values()){if(u.id===mt.myId)continue;let[m,x]=a(u.x,u.y);if(u.k==="m"){if(u.st&Ze.DEAD)continue;u.el===3?Ss(s,m,x,9,"#ff7a2a","#fff0c0"):u.el===2?Ss(s,m,x,6,"#ffcf4a","#7a2a0a"):Ss(s,m,x,u.el===1?4:3.4,u.el===1?"#ff7a5a":"#d8352a")}else u.k==="p"?h.has(u.id)?Ss(s,m,x,6,Zn(u.c),"#fff"):Ss(s,m,x,4.5,"#cfe8d0","#1a2a1c"):u.k==="n"?Ss(s,m,x,5,"#ffd75a","#3a2a08"):u.k==="l"&&u.it&&u.it.rar>=2&&Ea(s,m,x,6,Ur[u.it.rar],"#000")}if(mt.party)for(let u of mt.party.members){if(u.id===mt.myId||mt.entities.has(u.id))continue;let m=mt.partyPos.get(u.id);if(!m)continue;let[x,_]=a(m.x,m.y),[g,p]=l(x,_,i-14);Ss(s,g,p,6,Zn(u.cls),"#fff")}let f=vu();if(f){let u=Gp(f),[m,x]=a(u.x,u.y),[_,g,p,S]=l(m,x,i-18);if(p)s.save(),s.translate(_,g),s.rotate(S),s.beginPath(),s.moveTo(15,0),s.lineTo(-8,-10),s.lineTo(-3,0),s.lineTo(-8,10),s.closePath(),s.fillStyle="#ffcf4a",s.fill(),s.strokeStyle="#3a2208",s.lineWidth=2,s.stroke(),s.restore();else{let A=12+Math.sin(mt.now*4)*3;s.beginPath(),s.arc(m,x,A,0,6.2832),s.strokeStyle="rgba(255,207,74,.7)",s.lineWidth=2,s.stroke(),Ea(s,m,x,9,"#ffcf4a","#3a2208")}}s.save(),s.translate(i,i),s.rotate((t.f||0)+Math.PI/4),s.beginPath(),s.moveTo(11,0),s.lineTo(-7,-7),s.lineTo(-3,0),s.lineTo(-7,7),s.closePath(),s.fillStyle="#fff",s.fill(),s.strokeStyle="#000",s.lineWidth=1.5,s.stroke(),s.restore()}function qp(){let t=mt.me,e=Hp,n=Sa;e.imageSmoothingEnabled=!0,e.drawImage(Ta,0,0,Ta.width,Ta.height,0,0,ci.width,ci.height),e.fillStyle="rgba(10,6,4,.18)",e.fillRect(0,0,ci.width,ci.height);let i=mt.char&&mt.char.wps||[];e.font="12px Georgia, serif",e.textAlign="center";for(let o of mt.world.pois.waypoints){let a=i.includes(o.id);Ea(e,o.x*n,o.y*n,7,a?"#8fe8ff":"#44565c",a?"#fff":"#000")}if(mt.party)for(let o of mt.party.members){if(o.id===mt.myId)continue;let a=mt.entities.get(o.id)||mt.partyPos.get(o.id);a&&(Ss(e,a.x*n,a.y*n,5,Zn(o.cls),"#fff"),e.fillStyle="#fff",e.strokeStyle="#000",e.lineWidth=3,e.strokeText(o.name,a.x*n,a.y*n-9),e.fillText(o.name,a.x*n,a.y*n-9))}let s=vu();if(s){let o=11+Math.sin(mt.now*4)*3;e.beginPath(),e.arc(s.x*n,s.y*n,o,0,6.2832),e.strokeStyle="rgba(255,207,74,.8)",e.lineWidth=2,e.stroke(),Ea(e,s.x*n,s.y*n,8,"#ffcf4a","#3a2208")}if(t){let o=5+Math.sin(mt.now*5)*2;e.beginPath(),e.arc(t.x*n,t.y*n,o+6,0,6.2832),e.strokeStyle="rgba(255,230,170,.75)",e.lineWidth=1.5,e.stroke(),Ss(e,t.x*n,t.y*n,4.5,"#fff","#c2361a")}let r=mt.zone|0;rt.labels.forEach((o,a)=>o.classList.toggle("cur",a===r))}function e2(){let t=mt.char,e=t&&t.quest?Bc[t.quest.i]:null;if(!t||Ae.panels.inv&&Ae.panels.inv.open){Qt(rt.quest,!1,"block");return}Qt(rt.quest,!0,"block");{let i=e?jb():"";Qt(rt.qd,!!i,"block"),Ft(rt.qd,i)}if(!e){Ft(rt.qt,"The Vigil Continues"),Ft(rt.qx,"Oruun is dead. He will not stay dead. Hunt, gather, and keep the fire fed."),Qt(rt.qp,!1,"block"),Qt(rt.qbar,!1,"block");return}Ft(rt.qt,e.title),Ft(rt.qx,e.text);let n=e.n||0;if(Qt(rt.qp,n>0,"block"),Qt(rt.qbar,n>0,"block"),n>0){let i=Math.min(n,t.quest.n|0);Ft(rt.qp,`${i} / ${n}`),Ks(rt.qbf,i/n*100)}}function Xp(t){let e=!!(mt.joined&&mt.me);Qt(rt.tr,e,"flex"),e&&(gu-=t,gu<=0&&(gu=.1,Qb(),Ft(rt.zn,Tn[mt.zone]?Tn[mt.zone].name:""),e2()),Ae.panels.map.open&&(xu-=t,xu<=0&&(xu=.2,qp())))}var jt,Hi,Mi,en,Ra,gc="say",_u="",$p=120;function Zp(t){jt=t,Hi=H("div","lh-chat"),Mi=H("div","lh-chatlog");let e=H("div","lh-chatrow");Ra=H("div","lh-chtab say","Say"),Ra.addEventListener("click",()=>xc(gc==="say"?"party":"say")),en=H("input","lh-in lh-chatin"),en.type="text",en.maxLength=160,en.placeholder="Press Enter to talk  \xB7  /p party  \xB7  /w name",en.spellcheck=!1,en.autocomplete="off",e.append(Ra,en),Hi.append(Mi,e),Ae.root.append(Hi),Hi.style.display="none",jt.film&&(Hi.classList.add("film"),$p=4),en.addEventListener("focus",()=>Hi.classList.add("active")),en.addEventListener("blur",()=>{Hi.classList.remove("active"),Mi.scrollTop=Mi.scrollHeight}),en.addEventListener("keydown",n=>{if(n.stopPropagation(),n.key==="Enter"){let i=en.value.trim();en.value="",i&&n2(i),en.blur()}else n.key==="Escape"?(en.value="",en.blur()):n.key==="Tab"&&(n.preventDefault(),xc(gc==="say"?"party":"say"))}),en.addEventListener("keyup",n=>n.stopPropagation()),en.addEventListener("keypress",n=>n.stopPropagation()),jt.on("chat",n=>Yp(n)),jt.on("sys",(n,i)=>bu("sys "+(i||"info"),null,null,n)),jt.on("join",()=>{Hi.style.display=""});for(let n of jt.chatLog||[])Yp(n);jt.joined&&(Hi.style.display="")}function xc(t){gc=t,Ra.className="lh-chtab "+t,Ra.textContent=t==="party"?"Party":"Say"}function Po(t){if(Hi.style.display==="none")return;t!=null&&(en.value=t),en.focus();let e=en.value.length;try{en.setSelectionRange(e,e)}catch{}}function bu(t,e,n,i,s){let r=Mi.scrollTop+Mi.clientHeight>=Mi.scrollHeight-30,o=H("div","lh-cl "+t);if(s&&o.append(s),e){let a=H("span","who",e);n&&pt[n]&&(a.style.color=Zn(n)),a.addEventListener("click",()=>Po("/w "+e+" ")),o.append(a,": ")}for(o.append(document.createTextNode(String(i))),Mi.append(o);Mi.children.length>$p;)Mi.firstChild.remove();(r||!Hi.classList.contains("active"))&&(Mi.scrollTop=Mi.scrollHeight)}function Aa(t,e="info"){bu("sys "+e,null,null,t)}function Yp(t){if(!t)return;let e=t.ch==="party"?"party":t.ch==="w"?"w":"say",n=e==="party"?"[Party] ":e==="w"?t.fromId===jt.myId?"[To "+(t.to||"")+"] ":"[Whisper] ":"";bu(e,t.from,t.cls,t.text,n),e==="w"&&t.fromId!==jt.myId&&(_u=t.from,ot("whisper"))}function t2(t){let e=wp(t);return e?e.id:0}function n2(t){if(t[0]!=="/"){jt.act.chat&&jt.act.chat(gc,t);return}let e=t.indexOf(" "),n=(e<0?t:t.slice(0,e)).toLowerCase(),i=e<0?"":t.slice(e+1).trim(),s=r=>{let o=t2(r);return o||(Aa(r?`No one called "${r}" is nearby.`:"Whom?","warn"),ot("error")),o};switch(n){case"/p":case"/party":i?jt.act.chat("party",i):xc("party");break;case"/s":case"/say":i?jt.act.chat("say",i):xc("say");break;case"/w":case"/whisper":case"/tell":{let r=i.indexOf(" ");if(r<0){Aa("Usage: /w name message","warn");break}jt.act.chat("w",i.slice(r+1),i.slice(0,r));break}case"/r":_u&&i&&jt.act.chat("w",i,_u);break;case"/invite":case"/inv":{let r=s(i);r&&jt.act.party("invite",r);break}case"/kick":{let r=s(i);r&&jt.act.party("kick",r);break}case"/leave":jt.act.party("leave");break;case"/trade":{let r=s(i);r&&jt.act.trade("req",r);break}case"/who":{let r=[];for(let o of jt.entities.values())o.k==="p"&&r.push(`${o.n} (${o.l} ${pt[o.c]?pt[o.c].name:""})`);Aa(r.length?"Nearby: "+r.join(", "):"No one is nearby.");break}case"/recall":jt.act.recall&&jt.act.recall();break;case"/help":case"/?":Aa("Commands: /p text \xB7 /w name text \xB7 /r text \xB7 /invite name \xB7 /kick name \xB7 /leave \xB7 /trade name \xB7 /who");break;default:Aa("Unknown command. Try /help","warn")}}var i2={warden:["Sword, shield and heavy armor","Stuns, taunts, shelters allies","Earns spirit with every blow"],kindler:["Fire from afar, wide and bright","Blinks out of danger","Hearthfire heals the whole party"],nightjar:["Bow: fast, far and fragile","Tumbles through attacks","Marks and snares the pack"]},hi,Ts,Ln,Cr,Ca,Rr="warden",Lo=!1,Kp={};function s2(){try{if(hi.act.knownChars)return hi.act.knownChars()||[];let t=JSON.parse(localStorage.getItem("lh_chars")||"[]");return Array.isArray(t)?t:[]}catch{return[]}}function Mu(t){Rr=t;for(let e of Fc)Kp[e].classList.toggle("sel",e===t);try{localStorage.setItem("lh_lastcls",t)}catch{}}function Do(t){Cr.textContent=t||"",Lo=!1,Ca.disabled=!1,t&&ot("error")}function yc(t,e){if(t=String(t||"").trim().replace(/\s+/g," "),t.length<2||t.length>16)return Do("Choose a name between 2 and 16 letters.");if(!/^[A-Za-z][A-Za-z0-9 '\-]*$/.test(t))return Do("Names start with a letter and use letters, digits, spaces, ' or -.");if(!Lo){if(!hi.act.join)return Do("Still connecting to the Hearth\u2026");Lo=!0,Ca.disabled=!0,Cr.textContent=hi.connected===!1?"Connecting\u2026":"",ot("click");try{hi.act.join(t,e)}catch{Do("Could not reach the server.")}setTimeout(()=>{Lo&&!hi.joined&&(Lo=!1,Ca.disabled=!1,(!Cr.textContent||Cr.textContent==="Connecting\u2026")&&(Cr.textContent="No answer from the server yet \u2014 try again."))},6e3)}}function Jp(t){if(hi=t,hi.film)return;Ts=H("div","lh-login"),Ts.append(H("h1","lh-title","LASTHEARTH"),H("div","lh-tag","The sun was eaten. One fire still burns."),H("div","lh-tline"));let e=H("div","lh-cards");for(let r of Fc){let o=pt[r],a=H("div","lh-card");a.style.setProperty("--cc",o.color);let l=H("img");l.src=ba(r),l.draggable=!1;let c=H("ul");for(let h of i2[r]||[])c.append(H("li",null,h));a.append(l,H("div","cn",o.name),H("div","cb",o.blurb),c),a.addEventListener("click",()=>{Mu(r),ot("click"),Ln.focus()}),a.addEventListener("dblclick",()=>yc(Ln.value,Rr)),Kp[r]=a,e.append(a)}let n=H("div","lh-namerow");Ln=H("input","lh-in lh-name"),Ln.type="text",Ln.maxLength=16,Ln.placeholder="Name your wanderer",Ln.spellcheck=!1,Ln.autocomplete="off",Ln.addEventListener("keydown",r=>{r.stopPropagation(),r.key==="Enter"&&yc(Ln.value,Rr)}),Ca=sn("Enter the Gate",()=>yc(Ln.value,Rr),"big ember"),n.append(Ln,Ca),Cr=H("div","lh-err");let i=H("div","lh-cont");Ts.append(e,n,Cr,i,H("div","lh-foot","Left click to move and strike  \xB7  Right click and 1\u20134 for skills  \xB7  Q flask  \xB7  H for help")),Ae.root.append(Ts);let s=s2().filter(r=>r&&r.name&&pt[r.cls]);if(s.length){i.append(H("div","lbl","Return to the fire"));for(let r of s.slice(0,8)){let o=sn(`${r.name}  \xB7  ${r.level?"Lv "+r.level+" ":""}${pt[r.cls].name}`,()=>{Ln.value=r.name,Mu(r.cls),yc(r.name,r.cls)});o.style.borderColor=pt[r.cls].color,i.append(o)}Ln.value=s[0].name,Rr=s[0].cls}else try{let r=localStorage.getItem("lh_lastcls");pt[r]&&(Rr=r)}catch{}Mu(Rr),setTimeout(()=>{hi.joined||Ln.focus()},50),hi.on("reject",r=>Do(String(r||"The gate stays shut."))),hi.on("join",()=>{Lo=!1,Ts.classList.add("gone"),Ln.blur(),setTimeout(()=>{Ts.style.display="none"},750)}),hi.on("disconnected",r=>{r&&(Ts.style.display="",Ts.classList.remove("gone"),Do("Connection lost. Your character is safe \u2014 enter again."))}),hi.joined&&(Ts.style.display="none")}var yt,wu,Su,Tu,Eu,Qs,ka=[],Qp={};function kr(t,e,n){let i=e?e.id+":"+e.rar+":"+e.base:"";t.__k!==i&&(t.__k=i,t.className="lh-slot"+(e?" has r"+e.rar:""),t.style.backgroundImage=e?`url(${pu(e)})`:"",t._ph&&(t._ph.style.display=e?"none":"")),t._it=e||null}function er(t){let e=H("div","lh-slot");return t&&(e._ph=H("div","ph",t),e.append(e._ph)),e._arr=H("div","arr"),e.append(e._arr),e}function em(){return yt.trade?"Click: offer in trade":Ae.npcOpen==="quarter"?"Right-click: sell  \xB7  Shift-click: drop":Ae.npcOpen==="smith"?"Click: choose for reforging":"Right-click: equip  \xB7  Drag to move  \xB7  Shift-click: drop"}function tm(t,e){let n=yt.inv&&yt.inv.items[t];if(n){if(e.shiftKey){yt.act.drop(t),ot("drop");return}if(yt.trade){yt.act.trade("add",t),ot("click");return}if(Ae.npcOpen==="smith"){Ae.forgeIdx=t,Ae.forgeId=n.id,bn("npc"),bn("inv"),ot("click");return}}}function jp(t){let e=yt.inv&&yt.inv.items[t];if(e){if(Qi(),yt.trade){yt.act.trade("add",t),ot("click");return}if(Ae.npcOpen==="quarter"){yt.act.sell(t),ot("sell");return}if(!ac(e)){ot("error"),yt.emit("sys",e.cls&&yt.char&&e.cls!==yt.char.cls?"Your class cannot use that.":"You are not yet strong enough for that.","warn");return}yt.act.equip(t),ot("equip")}}function r2(t,e){let n=yt.inv&&yt.inv.items[t];!n||e.button!==0||e.shiftKey||(Ae.drag={from:t,x0:e.clientX,y0:e.clientY,active:!1,it:n},window.addEventListener("mousemove",nm),window.addEventListener("mouseup",im))}function nm(t){let e=Ae.drag;e&&(!e.active&&Math.hypot(t.clientX-e.x0,t.clientY-e.y0)>6&&(e.active=!0,Qi(),Qs.style.backgroundImage=`url(${pu(e.it)})`,Qs.style.display="block",ka[e.from].style.opacity=.3),e.active&&(Qs.style.left=t.clientX/Ae.zoom-26+"px",Qs.style.top=t.clientY/Ae.zoom-26+"px"))}function im(t){let e=Ae.drag;if(Ae.drag=null,window.removeEventListener("mousemove",nm),window.removeEventListener("mouseup",im),Qs.style.display="none",!e)return;if(ka[e.from]&&(ka[e.from].style.opacity=""),!e.active){tm(e.from,t);return}let n=document.elementFromPoint(t.clientX,t.clientY),i=n&&n.closest?n.closest(".lh-slot"):null;i&&i._bag!=null?i._bag!==e.from&&(yt.act.swap(e.from,i._bag),ot("click")):i&&i._eq?ac(e.it)&&e.it.slot===i._eq?(yt.act.equip(e.from),ot("equip")):ot("error"):(!n||!n.closest||!n.closest(".lh-panel"))&&(yt.act.drop(e.from),ot("drop"))}function o2(){let t=yt.inv;if(!t)return;let e=yt.char?yt.char.cls:null;for(let i of os)kr(Qp[i],t.equip?t.equip[i]:null);Ae.forgeIdx>=0&&(!t.items[Ae.forgeIdx]||t.items[Ae.forgeIdx].id!==Ae.forgeId)&&(Ae.forgeIdx=t.items.findIndex(i=>i&&i.id===Ae.forgeId));let n=yt.trade&&yt.trade.mine?new Set((yt.trade.mine.items||[]).map(i=>i.id)):null;for(let i=0;i<40;i++){let s=t.items[i],r=ka[i];kr(r,s);let o="",a="";if(s){let l=ac(s);if(r.classList.toggle("bad",!l),l){let c=t.equip?t.equip[s.slot]:null,h=ls(s,e)-ls(c,e);h>.5?(o="\u25B2",a="#7fd17a"):c&&h<-.5&&(o="\u25BC",a="#e0584a")}r.classList.toggle("sel",Ae.npcOpen==="smith"&&Ae.forgeIdx===i||n&&n.has(s.id))}r._arr.__t!==o&&(r._arr.__t=o,r._arr.textContent=o,r._arr.style.color=a)}Ft(Tu,pn(yt.char?yt.char.gold:0)),Ft(Eu,em())}function sm(t){yt=t;let e=$n("inv","Inventory",{render:o2});Su=H("div","lh-doll");for(let o of os){let a=er(ir[o]);a._eq=o,Qp[o]=a;let l=c=>{c.preventDefault(),a._it&&(Qi(),yt.act.unequip(o),ot("equip"))};a.addEventListener("contextmenu",l),a.addEventListener("dblclick",l),Mn(a,()=>a._it?Ms(a._it,"Equipped","Right-click: unequip"):null),Su.append(a)}wu=H("div","lh-bag");for(let o=0;o<40;o++){let a=er();a._bag=o,ka.push(a),a.addEventListener("mousedown",l=>{l.button===0&&l.shiftKey?(tm(o,l),l.preventDefault()):r2(o,l)}),a.addEventListener("contextmenu",l=>{l.preventDefault(),jp(o)}),a.addEventListener("dblclick",()=>jp(o)),Mn(a,()=>a._it?Mp(a._it,em()):null),wu.append(a)}let n=H("div","lh-invfoot");Eu=H("span","lh-dim lh-sm"),Tu=H("span","lh-gold"),n.append(Eu,H("span",null,H("span","lh-coin"),Tu)),e.body.append(H("div","lh-sec","Worn"),Su,H("div","lh-sec","Carried"),wu,n),Qs=H("div","lh-ghost"),Qs.style.display="none",Ae.root.append(Qs);let i=H("div","lh-loot");Ae.root.append(i);let s=null,r=()=>{let o=new Map;if(yt.inv){for(let a of yt.inv.items)a&&o.set(a.id,a);for(let a in yt.inv.equip)yt.inv.equip[a]&&o.set(yt.inv.equip[a].id,yt.inv.equip[a])}return o};yt.on("join",()=>{s=r()}),yt.on("inv",()=>{bn("inv");let o=r();if(s&&yt.joined)for(let[a,l]of o){if(s.has(a)||!(l.rar>=2))continue;let c=H("div",null,l.name,H("small",null,es("inv")?Vo[l.rar]:Vo[l.rar]+" \xB7 press I"));for(c.style.color=Ur[l.rar],i.append(c);i.children.length>3;)i.firstChild.remove();setTimeout(()=>c.remove(),5100);let h=Ae.root.querySelector('.lh-mb[data-k="I"]');h&&!es("inv")&&(h.classList.remove("pulse"),h.offsetWidth,h.classList.add("pulse"),setTimeout(()=>h.classList.remove("pulse"),5e3)),ot("loot")}s=o}),yt.on("char",()=>bn("inv")),yt.on("trade",()=>bn("inv"))}var bt,Uo=null,vc="",Ia=null;function a2(){let t=bt.char,e=Ae.panels.char.body;if(!t)return;let n=e.scrollTop;_i(e);let i=t.stats||{},s=H("img");s.src=ba(t.cls);let r=H("div","cn",t.name);r.style.color=Zn(t.cls),e.append(H("div","lh-chead",s,H("div",null,r,H("div","lh-dim",`Level ${t.level} ${pt[t.cls].name}`),H("div","lh-dim lh-sm",`${pn(t.xp)} / ${pn(t.xpNext)} experience`)))),e.append(H("div","lh-sec","Attributes")),t.attrPts>0&&e.append(H("div","lh-pts",`${t.attrPts} point${t.attrPts>1?"s":""} to spend  \xB7  shift-click for 5`));for(let c of td){let h=i.attrs&&i.attrs[c]!=null?i.attrs[c]:t.attrs[c],f=H("div","lh-attr",H("div","an",Nc[c]+(pt[t.cls].primary===c?" \u2605":"")),H("div","av",h),H("div","ad",nd[c])),u=H("button","lh-plus","+");u.disabled=!(t.attrPts>0),u.addEventListener("click",m=>{bt.act.attr(c,m.shiftKey?Math.min(5,t.attrPts):1),ot("click")}),f.append(u),h!==t.attrs[c]&&Mn(f,()=>Js(Nc[c],[`${t.attrs[c]} trained, +${h-t.attrs[c]} from gear`])),e.append(f)}e.append(H("div","lh-sec","Offence"));let o=c=>{let h=H("div","lh-stats");for(let[f,u]of c)h.append(H("div",null,H("span",null,f),H("span",null,u)));return h},a=c=>c==null?"\u2014":(+c).toFixed(1).replace(/\.0$/,""),l=i.dmg||[0,0];e.append(o([["Damage",`${l[0]}\u2013${l[1]}`],["Attacks / sec",(+(i.aps||1)).toFixed(2)],["Critical chance",a(i.crit)+"%"],["Critical damage",a(i.critDmg)+"%"],["Skill area","+"+a(i.aoe||0)+"%"],["Cooldowns","\u2212"+a(i.cdr||0)+"%"],["Life on hit",a(i.loh||0)],["Thorns",a(i.thorns||0)]])),e.append(H("div","lh-sec","Defence")),e.append(o([["Life",pn(i.hp||0)],["Spirit",pn(i.mp||0)],["Armor",pn(i.armor||0)],["Damage reduced",a(i.dr||0)+"%"],["Dodge",a(i.dodge||0)+"%"],["Block",a(i.block||0)+"%"],["Life / sec",a(i.regen||0)],["Spirit / sec",a(i.mpRegen||0)]])),e.append(H("div","lh-sec","Wandering")),e.append(o([["Movement",Math.round((i.move||6.2)/6.2*100)+"%"],["Better loot","+"+a(i.mf||0)+"%"],["Gold found","+"+a(i.gf||0)+"%"],["Flasks",`${t.flasks} / ${8}`]])),e.scrollTop=n}function l2(){let t=bt.char,e=Ae.panels.skills.body;if(!t)return;let n=e.scrollTop;_i(e),t.skillPts>0&&e.append(H("div","lh-pts",`${t.skillPts} skill point${t.skillPts>1?"s":""} to spend`));for(let s of pt[t.cls].skills){let r=zt[s],o=t.skills[s]||0,a=t.stats&&t.stats.ranks&&t.stats.ranks[s]!=null?t.stats.ranks[s]:o,l=t.level<r.lvl,c=H("div","lh-skrow"+(l?" locked":"")),h=H("img");h.src=fc(s);let f=Nr[r.slot],u=H("div","sm",H("div","sn",r.name,H("small",null,`${f}${r.cost?" \xB7 "+r.cost+" spirit":""}${r.cd?" \xB7 "+r.cd+"s":""}`)),H("div","sd",r.desc)),m=uc(s,Math.max(1,a));u.append(H("div","sr",l?"Unlocks at level "+r.lvl:m.slice(0,2).join("  \xB7  ")));let x=H("div","sk-r",H("div","rk",o>0?a:"\u2013",H("small",null," /"+10))),_=H("button","lh-plus","+");_.disabled=!(t.skillPts>0&&!l&&o<10),_.addEventListener("click",()=>{bt.act.skillUp(s),ot("click")}),x.append(_),c.append(h,u,x),Mn(h,()=>dc(s)),e.append(c)}e.append(H("div","lh-sec","Talents \u2014 choose one of each pair"));let i=pt[t.cls].talents;for(let s=0;s<i.length;s++){let r=t.talents?t.talents[s]:-1,o=ks[s],a=t.level>=o,l=H("div","lh-tal",H("div","tlv",a?r>=0?"Chosen":"Choose":"Level "+o));i[s].forEach((c,h)=>{let f=id[c],u=H("div","lh-talopt",H("div","tn",f.name),H("div","td",f.desc));a?r===h?u.classList.add("on"):r>=0?u.classList.add("off"):(u.classList.add("can"),u.addEventListener("click",()=>{bt.act.talent(s,h),ot("equip")})):u.classList.add("lockd"),l.append(u)}),e.append(l)}e.scrollTop=n}function c2(){let t=bt.char,e=Ae.panels.npc.body,n=Qn[Uo];if(!t||!n)return;_i(e),oc("npc",`${n.name} \xB7 ${n.title}`),e.append(H("div","lh-speech","\u201C"+(vc||n.lines[0])+"\u201D"));let i=t.gold||0;if(n.role==="vendor"){let s=8-(t.flasks||0),r=H("div","lh-slot has r0");r.style.backgroundImage=`url(${hc()})`;let o=sn(`Buy 1 \xB7 ${sr}g`,()=>{bt.act.buyFlask(1),ot("buy")});o.disabled=s<1||i<sr;let a=Math.min(s,Math.floor(i/sr)),l=sn(`Fill \xB7 ${a*sr}g`,()=>{bt.act.buyFlask(a),ot("buy")});l.disabled=a<1,e.append(H("div","lh-sec","Hearth Flasks"),H("div","lh-row",r,H("div","gr",H("div",null,`You carry ${t.flasks} of ${8}`),H("div","lh-dim lh-sm","45% life over 2.5s")),o,l)),e.append(H("div","lh-sec","Sell"));let c=bt.inv&&bt.inv.items||[],h=0,f=0;c.forEach(m=>{m&&m.rar===0&&(h++,f+=m.val||0)});let u=sn(`Sell all Common (${h}) \xB7 ${pn(f)}g`,()=>{c.forEach((m,x)=>{m&&m.rar===0&&bt.act.sell(x)}),ot("sell")});u.disabled=!h,e.append(H("div","lh-dim","Right-click anything in your bag to sell it."),H("div","lh-row",u)),li("inv",!0)}else if(n.role==="gamble"){e.append(H("div","lh-sec","Unseen Goods"));let s=H("div","lh-gamble");for(let r of sd){let o=rd(t.level,r),a=H("img");a.src=Ap(r);let l=H("div","lh-gb"+(i<o?" poor":""),a,H("div",null,H("div","gn",ir[r]),H("div","gp",pn(o)+" gold")));l.addEventListener("click",()=>{if(i<o){ot("error");return}bt.act.gamble(r),ot("buy")}),s.append(l)}e.append(s,H("div","lh-dim lh-sm","You pay first and look after. Most of it is rags. Some of it is not.")),e.lastChild.style.marginTop="10px"}else if(n.role==="smith"){e.append(H("div","lh-sec","Reforge"));let s=Ae.forgeIdx>=0&&bt.inv?bt.inv.items[Ae.forgeIdx]:null,r=H("div","lh-forge");if(s&&s.id===Ae.forgeId){let o=(s.val||0)*4+50,a=er();kr(a,s),Mn(a,()=>Ms(s));let l=H("div",null,s.name);l.style.color=["#cfc8b8","#5aa9ff","#ffd75a","#ff7a2a"][s.rar];let c=sn(`Reforge \xB7 ${pn(o)}g`,()=>{bt.act.reforge(Ae.forgeIdx),ot("equip")},"ember");c.disabled=i<o||s.rar===0||!!s.u,r.append(a,H("div","gr",l,H("div","lh-dim lh-sm",s.u?"Sunforged things cannot be re-sung.":s.rar===0?"Common metal has no song to change.":"Keeps the item, rerolls its magic.")),c)}else Ae.forgeIdx=-1,r.append(H("div","lh-dim","Click an item in your bag to lay it on the anvil."));e.append(r),li("inv",!0)}else if(n.role==="healer"){let s=40*t.level,r=sn("Warm yourself (heal)",()=>{bt.act.heal(),ot("buy")},"ember"),o=sn(`Unlearn everything \xB7 ${pn(s)}g`,()=>{bt.act.respec(),ot("click")});o.disabled=i<s,e.append(H("div","lh-row",r,H("div","gr lh-dim lh-sm","Free. Restores life and spirit.")),H("div","lh-row",o,H("div","gr lh-dim lh-sm","Refunds all attribute, skill and talent choices.")))}}function rm(t){Qn[t]&&(Uo=t,Ae.npcOpen=t,vc=Qn[t].lines[Math.floor(Math.random()*Qn[t].lines.length)],Ae.forgeIdx=-1,li("npc"),bn("inv"))}function h2(){let t=bt.char,e=Ae.panels.way.body;if(!t)return;_i(e);let n=t.wps||[];for(let i of bt.world.pois.waypoints){let s=n.includes(i.id),r=Ia===i.id,o=H("div","lh-way "+(r?"here":s?"ok":"no"),H("div","wi"),H("div","wn",i.name),H("div","wz",r?"you are here":s?Tn[i.zone]?Tn[i.zone].name:"":"not yet woken"));s&&!r&&o.addEventListener("click",()=>{bt.act.waypoint(i.id),ot("click"),_n("way",!0)}),e.append(o)}e.append(H("div","lh-dim lh-sm","Touch a waystone out in the dark to wake it."))}function f2(t){let e=Ae.panels.inspect.body;_i(e);let n=H("div","cn",t.name);n.style.color=Zn(t.cls);let i=H("img");i.src=ba(t.cls),e.append(H("div","lh-chead",i,H("div",null,n,H("div","lh-dim",`Level ${t.level} ${pt[t.cls]?pt[t.cls].name:""}`))));let s=H("div","lh-doll");for(let r of os){let o=er(ir[r]),a=t.equip?t.equip[r]:null;kr(o,a),a&&Mn(o,()=>Ms(a)),s.append(o)}e.append(s)}function u2(){let t=Ae.panels.help.body,e=(...r)=>{let o=H("div");return r.forEach(a=>o.append(H("span","lh-key",a))),o},n=H("div","lh-keys"),i=[[e("Left click"),"Walk there. Click a foe to attack it, loot to take it, a townsperson to talk."],[e("Hold left"),"Keep walking / keep attacking."],[e("Right click"),"Your second skill, aimed at the cursor."],[e("1","2","3","4"),"Your other skills, aimed at the cursor."],[e("Q"),"Drink a Hearth Flask."],[e("Shift"),"Stand still and attack where you point."],[e("T"),"Recall to Lasthearth (3 seconds, broken by damage)."],[e("I"),"Inventory. Right-click to equip; \u25B2 marks likely upgrades."],[e("C","K","M"),"Character, Skills & Talents, World map."],[e("Enter"),"Chat. /p party, /w name whisper, /invite name, /trade name."],[e("Click a player"),"Invite to party, trade, inspect."]];for(let[r,o]of i)n.append(r,H("div",null,o));t.append(n,H("div","lh-sec","Staying alive"),H("div","lh-dim","Red marks on the ground are about to hurt \u2014 walk out of them. Packs follow a named leader; kill it and the rest falter. When you fall, an ally can raise you by standing over you. Spend your points: the orange pips on C and K mean you have some."));let s=sn("Into the dark",()=>_n("help"),"ember");s.style.cssText="display:block;margin:14px auto 0",t.append(s)}function d2(){let t=Ae.panels.set.body,e=()=>{try{localStorage.setItem("lh_settings",JSON.stringify(bt.settings))}catch{}bt.emit("settings")};for(let[i,s]of[["sfx","Sound"],["music","Music"]]){let r=H("input");r.type="range",r.min=0,r.max=100,r.value=Math.round((bt.settings[i]??.7)*100),r.addEventListener("input",()=>{bt.settings[i]=r.value/100,e()}),r.addEventListener("change",()=>ot("click")),t.append(H("div","lh-setrow",H("span",null,s),r))}let n=H("input");n.type="checkbox",n.checked=bt.settings.shake!==!1,n.style.cssText="flex:none;pointer-events:auto",n.addEventListener("change",()=>{bt.settings.shake=n.checked,e()}),t.append(H("div","lh-setrow",H("span",null,"Shake"),n,H("div","lh-dim lh-sm","screen shake on heavy hits")))}function om(t){bt=t,$n("char","Character",{group:"left",render:a2}),$n("skills","Skills & Talents",{group:"left",render:l2}),$n("npc","",{group:"left",render:c2,onClose:()=>{Ae.npcOpen=null,Uo=null,Ae.forgeIdx=-1,bn("inv")}}),$n("inspect","Inspect",{group:"left"}),$n("way","Waystones",{render:h2,onClose:()=>{Ia=null}}),$n("help","How to Survive"),u2(),$n("set","Sound"),d2(),bt.on("char",()=>{bn("char"),bn("skills"),bn("npc"),bn("way")}),bt.on("inv",()=>{bn("npc")}),bt.on("npc",e=>rm(e)),bt.on("dialog",(e,n)=>{Qn[e]&&(Uo!==e&&rm(e),vc=n||vc,bn("npc"))}),bt.on("waystone",e=>{Ia=e,li("way")}),bt.on("inspect",e=>{e&&(f2(e),li("inspect"))}),bt.on("join",()=>{let e=bt.char,n=!1;try{n=!!localStorage.getItem("lh_helped")}catch{}if(!bt.film&&e&&e.level<=1&&!(e.xp>0)&&!n){li("help",!0);try{localStorage.setItem("lh_helped","1")}catch{}}}),bt.on("dead",()=>{_n("npc",!0),_n("way",!0)})}var Au=0;function am(t){if(Au-=t,Au>0)return;Au=.25;let e=bt.me;if(e){if(Uo&&es("npc")){let n=bt.world.pois.npcs.find(i=>i.id===Uo);n&&Math.hypot(n.x-e.x,n.y-e.y)>7.5&&_n("npc")}if(Ia&&es("way")){let n=bt.world.pois.waypoints.find(i=>i.id===Ia);n&&Math.hypot(n.x-e.x,n.y-e.y)>7.5&&_n("way")}}}var at,tr,bc,wi=null,Cu=new Map,ku="",lm,_c=new Map;function m2(){let t=at.party,e=t?t.leader+"|"+t.members.map(i=>i.id+":"+i.lvl).join(","):"";if(e===ku||(ku=e,_i(tr),Cu.clear(),!t))return;let n=t.leader===at.myId;for(let i of t.members){if(i.id===at.myId)continue;let s=H("div","lh-pf");s.style.borderLeftColor=Zn(i.cls);let r=H("span",null,(t.leader===i.id?"\u2605 ":"")+i.name);if(r.style.color=Zn(i.cls),s._lvl=H("span","pl","Lv "+i.lvl),s._hp=H("i"),s.append(H("div","pn",r,s._lvl),H("div","hb",s._hp)),n){let o=H("div","kx","remove");o.addEventListener("click",a=>{a.stopPropagation(),at.act.party("kick",i.id),ot("click")}),s.append(o)}s.addEventListener("contextmenu",o=>{o.preventDefault(),um(i.id,o.clientX,o.clientY,i.name)}),Cu.set(i.id,s),tr.append(s)}lm=sn(n&&t.members.length>1?"\u2605 Leave party":"Leave party",()=>{at.act.party("leave"),ot("click")},"sm lh-pleave"),tr.append(lm)}function fm(){if(m2(),!!at.party)for(let[t,e]of Cu){let n=at.entities.get(t),i=at.partyPos.get(t),s=1,r=1,o=!1,a=!n,l=null;n?(s=n.hp,r=n.mhp||1,o=(n.st&Ze.DEAD)!==0,l=n.l):i&&(s=i.hp,r=i.mhp||1,o=s<=0,l=i.lvl),Ks(e._hp,s/r*100),In(e,"dead",o),In(e,"far",a),l!=null&&Ft(e._lvl,a&&i&&Tn[i.zone]?`Lv ${l} \xB7 ${Tn[i.zone].name.replace(/^The /,"")}`:"Lv "+l)}}function cm(t,e,n,i,s){if(at.film||_c.has(t))return;let r=H("b",null,e),o=H("div","lh-popup",H("div","pt",r,n)),a=()=>{o.remove(),_c.delete(t)};o.append(sn("Accept",()=>{i(),ot("click"),a()},"ember"),sn("Decline",()=>{s(),ot("click"),a()})),_c.set(t,a),bc.append(o),ot("invite"),setTimeout(()=>{_c.get(t)===a&&a()},3e4)}function Mc(){return wi?(wi.remove(),wi=null,!0):!1}function um(t,e,n,i){if(Mc(),t===at.myId)return;let s=at.entities.get(t),r=s&&s.n||i||"Wanderer";wi=H("div","lh-ctx",H("div","ch",r));let o=(f,u)=>{let m=H("div","ci",f);m.addEventListener("click",()=>{Mc(),ot("click"),u()}),wi.append(m)},a=at.party&&at.party.members.some(f=>f.id===t);!a&&(!at.party||at.party.leader===at.myId&&at.party.members.length<5)&&o("Invite to party",()=>at.act.party("invite",t)),o("Trade",()=>at.act.trade("req",t)),o("Inspect",()=>at.act.inspect(t)),o("Whisper",()=>Po("/w "+r+" ")),a&&at.party.leader===at.myId&&o("Remove from party",()=>at.act.party("kick",t)),Ae.root.append(wi);let l=Ae.zoom,c=window.innerWidth/l,h=window.innerHeight/l;wi.style.left=Math.min(e/l+4,c-wi.offsetWidth-6)+"px",wi.style.top=Math.min(n/l+4,h-wi.offsetHeight-6)+"px"}var fi,tn={};function hm(t){let e=H("div","lh-tside");return e._t=H("span",null,t),e._st=H("span",null,""),e._items=H("div","lh-titems"),e._gold=H("div","lh-row"),e.append(H("div","th",e._t,e._st),e._items,e._gold),e}function g2(){let t=at.trade;if(!t)return;oc("trade","Trade with "+(t.with?t.with.name:""));let e=(s,r,o)=>{s.className="lh-tside"+(r.ok?" ok":r.locked?" locked":""),s._st.textContent=r.ok?"confirmed":r.locked?"locked in":"choosing\u2026",_i(s._items),(r.items||[]).forEach((a,l)=>{let c=er();kr(c,a),Mn(c,()=>Ms(a,null,o&&!r.locked?"Click: take back":null)),o&&c.addEventListener("click",()=>{r.locked||(at.act.trade("remove",l),ot("click"))}),s._items.append(c)});for(let a=(r.items||[]).length;a<8;a++)s._items.append(er())};tn.theirs._t.textContent=t.with?t.with.name+" offers":"They offer",e(tn.theirs,t.theirs||{},!1),e(tn.mine,t.mine||{},!0),_i(tn.theirs._gold),tn.theirs._gold.append(H("span","lh-coin"),H("span","lh-gold",pn(t.theirs&&t.theirs.gold||0)+" gold"));let n=t.mine||{};document.activeElement!==fi&&(fi.value=n.gold||0),fi.disabled=!!n.locked;let i=n.locked&&t.theirs&&t.theirs.locked;tn.lock.textContent=n.locked?"Unlock":"Lock in",tn.confirm.disabled=!i||!!n.ok,tn.confirm.textContent=n.ok?"Waiting\u2026":"Confirm trade",tn.note.textContent=i?"Both offers are locked. Check them, then confirm.":n.locked?"Waiting for them to lock in.":"Click items in your bag to offer them. Lock in when ready."}function x2(){let t=$n("trade","Trade",{render:g2,onClose:()=>{at.trade&&at.act.trade("cancel")}});tn.theirs=hm("They offer"),tn.mine=hm("You offer"),fi=H("input","lh-in"),fi.type="number",fi.min=0,fi.style.width="110px",fi.addEventListener("keydown",i=>i.stopPropagation());let e=()=>{let i=Math.max(0,Math.min(at.char&&at.char.gold||0,Math.floor(+fi.value||0)));fi.value=i,at.act.trade("gold",i)};fi.addEventListener("change",e),tn.mine._gold.append(H("span","lh-coin"),H("span",null,"Gold"),fi),tn.note=H("div","lh-dim lh-sm"),tn.note.style.margin="0 0 10px",tn.lock=sn("Lock in",()=>{let i=at.trade&&at.trade.mine;document.activeElement===fi&&e(),at.act.trade(i&&i.locked?"unlock":"lock"),ot("click")}),tn.confirm=sn("Confirm trade",()=>{at.act.trade("confirm"),ot("click")},"ember");let n=H("div","lh-row",tn.lock,tn.confirm,H("div","gr"),sn("Cancel",()=>_n("trade")));t.body.append(tn.theirs,tn.mine,tn.note,n)}function dm(t){at=t,tr=H("div","lh-party"),bc=H("div","lh-pops"),Ae.root.append(tr,bc),x2(),Ae.ctxClose=Mc,window.addEventListener("mousedown",e=>{wi&&!wi.contains(e.target)&&Mc()},!0),at.on("party",()=>{ku="?",at.joined&&fm()}),at.on("pinv",(e,n)=>cm("p"+e,n," invites you to join their party.",()=>at.act.party("accept",e),()=>at.act.party("decline",e))),at.on("treq",(e,n)=>cm("t"+e,n," wants to trade with you.",()=>at.act.trade("accept",e),()=>at.act.trade("decline",e))),at.on("playermenu",(e,n,i)=>um(e,n,i)),at.on("trade",()=>{at.trade?(es("trade")||(li("trade"),li("inv",!0)),bn("trade")):es("trade")&&_n("trade",!0)});for(let e of at.invites||[])at.emit("pinv",e.id,e.name)}var Ru=0;function pm(t){if(Ru-=t,Ru>0)return;Ru=.15;let e=!!at.joined;tr.__on!==e&&(tr.__on=e,tr.style.display=e?"":"none",bc.style.display=e?"":"none"),e&&fm()}var ui=null,gm=[];function y2(t){gm.push(t)}function mm(){let t=Math.max(.6,Math.min(1.2,Math.min(window.innerWidth/1920,window.innerHeight/1080)));Ae.zoom=t,Ae.root.style.zoom=t}function v2(){let t=document.activeElement;return!!(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"))}function _2(t){if(t.ctrlKey||t.metaKey||t.altKey||v2()||!ui.joined)return;let e=t.key;if(e==="Escape"){if(Ae.ctxClose&&Ae.ctxClose())return;yp()&&t.preventDefault();return}if(e==="Enter"){Po(),t.preventDefault();return}if(e==="/"){Po("/"),t.preventDefault();return}let n=e.length===1?e.toLowerCase():e;n==="i"||n==="b"?Pn("inv"):n==="c"?Pn("char"):n==="k"?Pn("skills"):n==="m"?Pn("map"):(n==="h"||e==="?")&&Pn("help")}function Iu(t){ui=t,Ae.G=t,Ae.root=document.getElementById("ui"),Ae.root||(Ae.root=document.createElement("div"),Ae.root.id="ui",Ae.root.style.cssText="position:fixed;inset:0;pointer-events:none",document.body.appendChild(Ae.root)),gp(),mm(),window.addEventListener("resize",mm);try{let n=JSON.parse(localStorage.getItem("lh_settings")||"null");n&&Object.assign(ui.settings,n)}catch{}let e=(n,i)=>{try{i()}catch(s){console.error("[ui] init "+n,s)}};e("hud",()=>Lp(ui)),e("minimap",()=>Wp(ui)),e("chat",()=>Zp(ui)),e("social",()=>dm(ui)),e("inventory",()=>sm(ui)),e("panels",()=>om(ui)),e("login",()=>Jp(ui)),e("tips",()=>_p()),window.addEventListener("keydown",_2),Ae.root.addEventListener("contextmenu",n=>n.preventDefault()),ui.on("dead",()=>{for(let n of Ae.stack.slice())_n(n,!0);Qi(),Ae.ctxClose&&Ae.ctxClose()}),ui.on("filmui",n=>{if(n==="close")for(let i of Ae.stack.slice())_n(i,!0);else n&&li(n==="inv"?"inv":n,!0)})}function Pu(t){if(ui){try{Up(t)}catch(e){console.error("[ui] hud",e)}try{Xp(t)}catch(e){console.error("[ui] minimap",e)}try{am(t),pm(t)}catch(e){console.error("[ui] panels",e)}for(let e of gm)try{e(t)}catch(n){console.error("[ui] update",n)}vp(),bp()}}function wc(t){if(Ae.drag)return!0;let e=t&&t.target;return!e||!Ae.root||e===Ae.root?!1:Ae.root.contains(e)}var Hu={};Cc(Hu,{SOUNDS:()=>Ir,initAudio:()=>zu,levelOf:()=>Cm,sfx:()=>Ke});var xm=new Map;function Sc(t){let e=t>>>0;return()=>(e=Math.imul(e,1664525)+1013904223>>>0)/4294967296}function Uu(t,e){let n=xm.get(t);return n||(n=e(),xm.set(t,n)),n}function Du(t,e){return Uu(t+"|n|"+e,()=>{let n=Math.floor(t*3),i=new AudioBuffer({length:n,sampleRate:t,numberOfChannels:1}),s=i.getChannelData(0),r=Sc(e.length*7919+13);if(e==="white")for(let l=0;l<n;l++)s[l]=r()*2-1;else if(e==="pink"){let l=0,c=0,h=0,f=0,u=0,m=0,x=0;for(let _=0;_<n;_++){let g=r()*2-1;l=.99886*l+g*.0555179,c=.99332*c+g*.0750759,h=.969*h+g*.153852,f=.8665*f+g*.3104856,u=.55*u+g*.5329522,m=-.7616*m-g*.016898,s[_]=(l+c+h+f+u+m+x+g*.5362)*.11,x=g*.115926}}else{let l=0;for(let h=0;h<n;h++){let f=r()*2-1;l=(l+.02*f)/1.02,s[h]=l*3.5}let c=s[n-1]-s[0];for(let h=0;h<n;h++)s[h]-=c*h/n}let o=0;for(let l=0;l<n;l++)o=Math.max(o,Math.abs(s[l]));let a=.95/(o||1);for(let l=0;l<n;l++)s[l]*=a;return i})}function b2(t){return Uu(t+"|crackle",()=>{let e=Math.floor(t*6),n=new AudioBuffer({length:e,sampleRate:t,numberOfChannels:1}),i=n.getChannelData(0),s=Sc(4242),r=0;for(;r<e-600&&(r+=Math.floor(-Math.log(1-s()*.999)/16*t)+8,!(r>=e-600));){let o=Math.pow(s(),3)*.9+.05,a=Math.floor(t*(8e-4+s()*.004)),l=0,c=.3+s()*.6;for(let h=0;h<a&&r+h<e;h++){let f=s()*2-1;l+=(f-l)*c,i[r+h]+=l*o*Math.exp(-5*h/a)}}return n})}function M2(t){return Uu(t+"|ir",()=>{let e=Math.floor(t*2.9),n=new AudioBuffer({length:e,sampleRate:t,numberOfChannels:2});for(let i=0;i<2;i++){let s=n.getChannelData(i),r=Sc(977+i*131),o=Math.floor(t*.012),a=0;for(let l=o;l<e;l++){let c=(l-o)/t,h=r()*2-1,f=.55*Math.exp(-c*1.3)+.06;a+=(h-a)*f,s[l]=a*Math.exp(-c/.62)*(c<.004?c/.004:1)}for(let l=0;l<6;l++){let c=o+Math.floor(t*(.007+r()*.06));s[c]+=(r()<.5?-1:1)*(.5-l*.06)}}return n})}function _m(t,e=2048){let n=new Float32Array(e);for(let i=0;i<e;i++)n[i]=t(i/(e-1)*2-1);return n}var w2=_m(t=>Math.tanh(3*t)),ym=.885,S2=_m(t=>ym*Math.tanh(2*t/ym));function bm(t,e={}){let n=t.sampleRate,i={ctx:t,offline:!!e.offline,rnd:e.seed!=null?Sc(e.seed):Math.random,noise:{white:Du(n,"white"),pink:Du(n,"pink"),brown:Du(n,"brown")},crackle:b2(n),dist:w2},s=h=>{let f=t.createGain();return f.gain.value=h,f};i.sfxBus=s(1),i.musicBus=s(1),i.ambBus=s(1),i.sfxVol=s(.8),i.musicVol=s(.5),i.ambVol=s(.8),i.duck=t.createBiquadFilter(),i.duck.type="lowpass",i.duck.frequency.value=2e4,i.duck.Q.value=.5,i.rev=s(1);let r=t.createConvolver();r.buffer=M2(n);let o=s(e.reverb??.9);if(i.rev.connect(r),r.connect(o),i.musicRev=s(.5),i.ambRev=s(.4),i.sfxBus.connect(i.sfxVol),i.musicBus.connect(i.musicVol),i.ambBus.connect(i.ambVol),i.musicBus.connect(i.musicRev),i.musicRev.connect(i.rev),i.ambBus.connect(i.ambRev),i.ambRev.connect(i.rev),i.sfxVol.connect(i.duck),i.ambVol.connect(i.duck),o.connect(i.duck),i.musicDuck=s(1),i.musicVol.connect(i.musicDuck),i.musicDuck.connect(i.duck),e.bare)return i.duck.connect(t.destination),i.master=i.duck,i;i.master=s(e.master??.5);let a=t.createDynamicsCompressor();a.threshold.value=-12,a.knee.value=10,a.ratio.value=3,a.attack.value=.005,a.release.value=.25;let l=s(.5),c=t.createWaveShaper();return c.curve=S2,c.oversample="2x",i.duck.connect(i.master),i.master.connect(a),a.connect(l),l.connect(c),c.connect(t.destination),i.comp=a,i.out=c,i}function Tc(t,e,n,i,s,r,o){n=Math.max(.001,Math.min(n,i*.9)),t.setValueAtTime(0,e),t.linearRampToValueAtTime(s,e+n),r&&n+r<i&&t.setValueAtTime(s,e+n+r),o?t.linearRampToValueAtTime(0,e+i):(t.exponentialRampToValueAtTime(Math.max(s*.0012,1e-5),e+i),t.linearRampToValueAtTime(0,e+i+.02))}function Ec(t,e,n,i,s,r){n=Math.max(.002,Math.min(n,i*.6)),s=Math.max(.005,Math.min(s,i-n)),t.setValueAtTime(0,e),t.linearRampToValueAtTime(r,e+n),t.setValueAtTime(r,e+i-s),t.linearRampToValueAtTime(0,e+i)}var Gt=t=>Math.max(18,Math.min(19e3,t));function De(t,e,n,i){let s=t.ctx,r=i.dur??.2,o=i.g??.3,a=s.createOscillator();if(a.type=i.type||"sine",a.frequency.setValueAtTime(Gt(i.f),n),i.fm&&a.frequency.exponentialRampToValueAtTime(Gt(i.fm),n+r*(i.mp??.4)),i.f2&&a.frequency.exponentialRampToValueAtTime(Gt(i.f2),n+(i.ft??r)),i.det&&a.detune.setValueAtTime(i.det,n),i.vib){let h=s.createOscillator(),f=s.createGain();h.frequency.value=i.vib,f.gain.value=i.vibD??i.f*.02,i.vibA&&(f.gain.setValueAtTime(0,n),f.gain.linearRampToValueAtTime(i.vibD??i.f*.02,n+i.vibA)),h.connect(f),f.connect(a.frequency),h.start(n),h.stop(n+r+.06)}let l=s.createGain();i.r?Ec(l.gain,n,i.a??.01,r,i.r,o):Tc(l.gain,n,i.a??.004,r,o,i.hold,i.lin);let c=a;if(i.lp){let h=s.createBiquadFilter();h.type="lowpass",h.Q.value=i.q??.7,h.frequency.setValueAtTime(Gt(i.lp),n),i.lp2&&h.frequency.exponentialRampToValueAtTime(Gt(i.lp2),n+(i.lpt??r)),c.connect(h),c=h}c.connect(l),l.connect(e),a.start(n),a.stop(n+r+.06)}function Ne(t,e,n,i){let s=t.ctx,r=i.dur??.2,o=i.g??.3,a=s.createBufferSource();a.buffer=t.noise[i.color||"white"],a.loop=!0,i.rate&&(a.playbackRate.value=i.rate);let l=s.createBiquadFilter();l.type=i.ft||"bandpass",l.Q.value=i.q??1,l.frequency.setValueAtTime(Gt(i.f??1e3),n),i.fm&&l.frequency.exponentialRampToValueAtTime(Gt(i.fm),n+r*(i.mp??.4)),i.f2&&l.frequency.exponentialRampToValueAtTime(Gt(i.f2),n+r);let c=s.createGain();i.r?Ec(c.gain,n,i.a??.01,r,i.r,o):Tc(c.gain,n,i.a??.003,r,o,i.hold,i.lin),a.connect(l);let h=l;if(i.am){let f=s.createGain(),u=s.createOscillator(),m=s.createGain(),x=i.amD??.45;f.gain.value=1-x,u.type=i.amT||"sine",u.frequency.value=i.am,m.gain.value=x,i.am2&&u.frequency.linearRampToValueAtTime(i.am2,n+r),u.connect(m),m.connect(f.gain),u.start(n),u.stop(n+r+.06),h.connect(f),h=f}h.connect(c),c.connect(e),a.start(n,t.rnd()*2.2),a.stop(n+r+.06)}function wn(t,e,n,i){let s=i.ratios||[1,2.76,5.4,8.93,11.34],r=i.dur??.4,o=i.g??.2;for(let a=0;a<s.length;a++){let l=i.f*s[a];if(l>15e3)break;De(t,e,n,{f:l*(1+(t.rnd()-.5)*.006),dur:r/(1+a*(i.damp??.7)),a:.001,g:o/(1+a*(i.bright?.25:.6))})}}var vm=[.5,1,1.19,1.5,2,2.51,3.01,4.17],T2=[.45,1,.55,.3,.45,.22,.16,.08],E2=[1.2,1,.8,.6,.5,.35,.28,.2];function Vi(t,e,n,i){let s=i.dur??2.5,r=i.g??.2;for(let o=0;o<vm.length;o++){let a=i.f*vm[o];if(a>14e3)break;De(t,e,n,{f:a,dur:s*E2[o],a:.002,g:r*T2[o]})}i.strike!==!1&&Ne(t,e,n,{ft:"bandpass",f:i.f*3,q:1.5,dur:.03,g:r*.5})}function Sn(t,e,n,i){let s=t.ctx,r=i.dur??.4,o=i.f??100,a=i.g??.3,l=i.f2??o*.7,c=s.createOscillator(),h=s.createOscillator();c.type="sawtooth",h.type="square",c.frequency.setValueAtTime(Gt(o),n),h.frequency.setValueAtTime(Gt(o*.503),n),i.fm&&(c.frequency.exponentialRampToValueAtTime(Gt(i.fm),n+r*.35),h.frequency.exponentialRampToValueAtTime(Gt(i.fm*.503),n+r*.35)),c.frequency.exponentialRampToValueAtTime(Gt(l),n+r),h.frequency.exponentialRampToValueAtTime(Gt(l*.503),n+r);let f=s.createGain();f.gain.value=.6;let u=s.createOscillator(),m=s.createGain();u.type="sawtooth",u.frequency.value=(i.rough??28)*(.9+t.rnd()*.2),m.gain.value=.4,u.connect(m),m.connect(f.gain);let x=s.createWaveShaper();x.curve=t.dist;let _=s.createBiquadFilter();_.type="bandpass",_.Q.value=i.q??1.4,_.frequency.setValueAtTime(Gt(i.form??600),n),i.form2&&_.frequency.exponentialRampToValueAtTime(Gt(i.form2),n+r);let g=s.createBiquadFilter();g.type="lowpass",g.frequency.value=i.lp??260;let p=s.createGain();p.gain.value=i.body??.5;let S=s.createGain();Tc(S.gain,n,i.a??.03,r,a,i.hold),c.connect(f),h.connect(f),f.connect(x),x.connect(_),_.connect(S),x.connect(g),g.connect(p),p.connect(S),S.connect(e);for(let A of[c,h,u])A.start(n),A.stop(n+r+.06)}var A2={ah:[[650,1],[1080,.5],[2650,.2]],oo:[[350,1],[800,.4],[2400,.1]],ee:[[300,1],[2200,.35],[3e3,.2]]};function Wi(t,e,n,i){let s=t.ctx,r=Array.isArray(i.f)?i.f:[i.f],o=i.dur??2,a=(i.g??.15)/Math.sqrt(r.length),l=s.createGain();l.gain.value=.5;for(let h of r)for(let f of[-8,7]){let u=s.createOscillator();u.type="sawtooth",u.frequency.setValueAtTime(Gt(h),n),u.detune.value=f;let m=s.createOscillator(),x=s.createGain();m.frequency.value=4.6+t.rnd()*1.2,x.gain.value=h*.004,m.connect(x),x.connect(u.frequency),u.connect(l),u.start(n),u.stop(n+o+.06),m.start(n),m.stop(n+o+.06)}let c=s.createGain();Ec(c.gain,n,i.a??.5,o,i.r??.8,a);for(let[h,f]of A2[i.vowel||"ah"]){let u=s.createBiquadFilter();u.type="bandpass",u.frequency.value=h,u.Q.value=5;let m=s.createGain();m.gain.value=f*2.2,l.connect(u),u.connect(m),m.connect(c)}c.connect(e)}function Pa(t,e,n,i){let s=t.ctx,r=i.dur??3,o=i.g??.1,a=i.cut??800,l=i.a??1,c=s.createBiquadFilter();c.type="lowpass",c.Q.value=.8,c.frequency.setValueAtTime(Gt(a*.45),n),c.frequency.linearRampToValueAtTime(Gt(a),n+l),c.frequency.linearRampToValueAtTime(Gt(a*.6),n+r);let h=s.createGain();Ec(h.gain,n,l,r,i.r??1.4,o);for(let f of i.dets||[-9,0,8]){let u=s.createOscillator();if(u.type=i.type||"sawtooth",u.frequency.setValueAtTime(Gt(i.f),n),u.detune.value=f+(t.rnd()-.5)*3,i.vib){let m=s.createOscillator(),x=s.createGain();m.frequency.value=i.vib,x.gain.setValueAtTime(0,n),x.gain.linearRampToValueAtTime(i.f*.006,n+Math.min(r*.5,.6)),m.connect(x),x.connect(u.frequency),m.start(n),m.stop(n+r+.06)}u.connect(c),u.start(n),u.stop(n+r+.06)}c.connect(h),h.connect(e)}function Es(t,e,n,i){let s=t.ctx,r=i.dur??1.2,o=i.g??.2,a=s.createOscillator(),l=s.createOscillator(),c=s.createGain();a.type="triangle",l.type="sawtooth",a.frequency.setValueAtTime(Gt(i.f),n),l.frequency.setValueAtTime(Gt(i.f),n),l.detune.value=4,c.gain.value=.35;let h=s.createBiquadFilter();h.type="lowpass",h.Q.value=1.2,h.frequency.setValueAtTime(Gt(i.f*(i.bright??7)),n),h.frequency.exponentialRampToValueAtTime(Gt(i.f*1.3),n+r*.55);let f=s.createGain();Tc(f.gain,n,.003,r,o),a.connect(h),l.connect(c),c.connect(h),h.connect(f),f.connect(e),a.start(n),l.start(n),a.stop(n+r+.06),l.stop(n+r+.06)}function wt(t,e,n,i={}){let s=i.dur??.4,r=i.g??.5;De(t,e,n,{f:i.f??95,f2:i.f2??42,ft:s*.5,dur:s,a:.002,g:r}),(i.n??.5)>0&&Ne(t,e,n,{color:"brown",ft:"lowpass",f:i.nf??420,dur:s*.5,g:r*(i.n??.5)})}function di(t,e,n,i={}){let s=i.n??8,r=i.dur??.5;for(let o=0;o<s;o++){let a=n+t.rnd()*r;Ne(t,e,a,{ft:"highpass",f:(i.f??1800)*(.7+t.rnd()*.9),dur:.006+t.rnd()*.02,a:5e-4,g:(i.g??.2)*(.3+t.rnd()*.7)})}}var fn=t=>440*Math.pow(2,(t-69)/12);var Ir={},Le=(t,e,n,i)=>{Ir[t]={len:e,fn:n,gap:i??.05}};Le("sk_cleave",.35,(t,e,n)=>{Ne(t,e,n,{f:350,fm:2e3,f2:500,q:1.2,dur:.26,a:.04,g:.24}),Ne(t,e,n,{ft:"highpass",f:3500,dur:.14,a:.05,g:.06}),De(t,e,n,{type:"triangle",f:130,f2:62,dur:.2,g:.14})});Le("sk_bash",.7,(t,e,n)=>{Ne(t,e,n,{f:300,f2:900,dur:.12,a:.05,g:.12});let i=n+.13;wn(t,e,i,{f:310,dur:.55,g:.13}),wt(t,e,i,{f:150,f2:55,dur:.22,g:.26,n:.5,nf:900}),Ne(t,e,i,{ft:"highpass",f:2500,dur:.05,g:.1})});Le("sk_charge",.6,(t,e,n)=>{Ne(t,e,n,{color:"brown",ft:"lowpass",f:180,f2:1100,dur:.5,a:.08,g:.28,am:17,amD:.5}),De(t,e,n,{type:"sawtooth",f:62,f2:150,dur:.45,a:.05,g:.12,lp:500}),Ne(t,e,n+.05,{f:900,fm:2200,f2:700,dur:.4,a:.1,g:.1})});Le("sk_rally",1.3,(t,e,n)=>{for(let[i,s]of[[146.8,.13],[220,.1],[293.7,.05]])De(t,e,n,{type:"sawtooth",f:i*.94,fm:i,mp:.12,dur:1.15,a:.09,r:.35,g:s,lp:500,lp2:1500,lpt:.35,vib:5,vibD:i*.006,vibA:.5});Sn(t,e,n,{f:150,fm:190,f2:120,dur:.7,g:.1,form:900,form2:700,rough:34}),wt(t,e,n,{f:90,f2:45,dur:.4,g:.18})},.3);Le("sk_quake",.5,(t,e,n)=>{Ne(t,e,n,{f:250,fm:1400,f2:300,dur:.4,a:.15,g:.16}),Sn(t,e,n,{f:120,fm:170,f2:90,dur:.35,g:.12,form:800})});Le("sk_whirl",3.1,(t,e,n)=>{Ne(t,e,n,{f:700,fm:1100,mp:.1,f2:800,q:1.5,dur:3,a:.15,r:.3,g:.17,am:6.5,amD:.85,amT:"sawtooth"}),Ne(t,e,n,{ft:"highpass",f:4200,dur:3,a:.2,r:.3,g:.035,am:13,amD:.9}),De(t,e,n,{type:"sawtooth",f:92,dur:3,a:.2,r:.4,g:.05,lp:420,vib:6.5,vibD:8});for(let i=0;i<5;i++)wn(t,e,n+.25+i*.56,{f:1400+t.rnd()*500,dur:.14,g:.03,bright:1})},.5);Le("sk_bolt",.3,(t,e,n)=>{Ne(t,e,n,{color:"pink",f:500,fm:2600,f2:900,q:.9,dur:.24,a:.03,g:.2,am:45,amD:.35}),De(t,e,n,{f:620,f2:190,dur:.2,g:.07}),di(t,e,n,{dur:.15,n:3,g:.07,f:2600})});Le("sk_flare",.8,(t,e,n)=>{Ne(t,e,n,{color:"pink",f:400,fm:1700,mp:.3,f2:600,q:.6,dur:.7,a:.12,g:.26,am:27,amD:.4}),Ne(t,e,n,{color:"brown",ft:"lowpass",f:260,dur:.6,a:.1,g:.14}),di(t,e,n+.05,{dur:.6,n:12,g:.09,f:2200})});Le("sk_step",.5,(t,e,n)=>{Ne(t,e,n,{ft:"highpass",f:1200,f2:6500,dur:.16,a:.01,g:.14});for(let i=0;i<7;i++)De(t,e,n+.02+i*.035+t.rnd()*.02,{f:1700+t.rnd()*3200,dur:.12+t.rnd()*.15,a:.002,g:.045});De(t,e,n,{f:300,f2:1500,dur:.14,g:.07})});Le("sk_hearth",1.9,(t,e,n)=>{Wi(t,e,n,{f:[196,293.7],dur:1.8,a:.3,r:.9,g:.14}),De(t,e,n,{f:98,dur:1.6,a:.2,r:.8,g:.1}),Ne(t,e,n+.25,{color:"brown",ft:"lowpass",f:500,dur:.5,a:.05,g:.14}),di(t,e,n+.3,{dur:1.2,n:14,g:.07,f:2e3})},.3);Le("sk_sunfall",1.2,(t,e,n)=>{De(t,e,n,{f:440,f2:1320,dur:.25,a:.05,g:.07}),De(t,e,n+.2,{f:2600,f2:420,dur:.9,a:.25,g:.09,vib:11,vibD:40}),Ne(t,e,n+.2,{f:5e3,f2:700,q:2,dur:.9,a:.5,g:.09})});Le("sk_lance",1.3,(t,e,n)=>{De(t,e,n,{f:300,f2:1800,dur:.45,a:.4,g:.08}),Ne(t,e,n,{ft:"highpass",f:6e3,f2:2e3,dur:.45,a:.4,g:.06});let i=n+.42;for(let[s,r]of[[440,.07],[660,.06],[880,.05],[1320,.03]])De(t,e,i,{type:"sawtooth",f:s,dur:.75,a:.01,r:.4,g:r,lp:900,lp2:7e3,lpt:.12,vib:31,vibD:s*.01});Ne(t,e,i,{ft:"highpass",f:3500,dur:.7,a:.01,g:.1,am:60,amD:.3}),wt(t,e,i,{f:140,f2:50,dur:.3,g:.18})},.3);Le("sk_loose",.3,(t,e,n)=>{De(t,e,n,{type:"triangle",f:260,f2:150,dur:.11,a:.001,g:.18}),De(t,e,n,{type:"sawtooth",f:520,f2:300,dur:.05,g:.05,lp:2500}),Ne(t,e,n+.02,{ft:"highpass",f:2800,f2:6e3,dur:.2,a:.01,g:.1})});Le("sk_volley",.5,(t,e,n)=>{for(let i=0;i<5;i++){let s=n+i*.028;De(t,e,s,{type:"triangle",f:230+i*22,f2:140+i*12,dur:.1,a:.001,g:.1}),Ne(t,e,s+.02,{ft:"highpass",f:2600+i*300,f2:6500,dur:.22,a:.01,g:.055})}Ne(t,e,n,{f:800,f2:300,dur:.12,g:.08})});Le("sk_tumble",.4,(t,e,n)=>{Ne(t,e,n,{color:"pink",f:900,fm:350,mp:.5,f2:1100,q:.8,dur:.32,a:.05,g:.2}),Ne(t,e,n+.2,{color:"brown",ft:"lowpass",f:300,dur:.1,g:.12})});Le("sk_snare",.6,(t,e,n)=>{Ne(t,e,n,{f:1200,f2:600,dur:.14,a:.04,g:.07});let i=n+.15;wn(t,e,i,{f:880,dur:.22,g:.12,bright:1,ratios:[1,1.6,2.9,4.3,6.1]}),Ne(t,e,i,{ft:"highpass",f:3e3,dur:.03,a:5e-4,g:.2});for(let s=0;s<6;s++)wn(t,e,i+.05+s*.045,{f:2100+t.rnd()*1400,dur:.05,g:.03,bright:1})});Le("sk_mark",1,(t,e,n)=>{De(t,e,n,{type:"sawtooth",f:116.5,f2:110,dur:.9,a:.02,g:.13,lp:1400,lp2:300}),De(t,e,n,{type:"sawtooth",f:164.8,f2:155.6,dur:.8,a:.02,g:.09,lp:1200,lp2:300}),Ne(t,e,n,{f:3e3,f2:300,q:3,dur:.5,a:.01,g:.1}),De(t,e,n,{f:55,dur:.6,g:.14})},.3);Le("sk_barrage",1.6,(t,e,n)=>{for(let i=0;i<5;i++)De(t,e,n+i*.03,{type:"triangle",f:210+i*15,f2:130,dur:.1,g:.07});for(let i=0;i<16;i++){let s=n+.25+t.rnd()*1.2;Ne(t,e,s,{f:6500,f2:1800,q:2.5,dur:.16+t.rnd()*.1,a:.06,g:.07}),i%2&&Ne(t,e,s+.18,{color:"brown",ft:"lowpass",f:700,dur:.04,g:.08})}},.3);Le("m_growl",.5,(t,e,n,i)=>Sn(t,e,n,{f:85*(i.p||1),fm:105*(i.p||1),f2:70*(i.p||1),dur:.45,form:500,form2:350,g:.16}),.12);Le("m_bite",.3,(t,e,n)=>{Sn(t,e,n,{f:190,fm:240,f2:130,dur:.22,form:1100,rough:45,g:.14,a:.01}),Ne(t,e,n+.16,{ft:"highpass",f:2200,dur:.03,a:5e-4,g:.12})},.1);Le("m_snarl",.45,(t,e,n)=>Sn(t,e,n,{f:150,fm:280,f2:200,dur:.4,form:900,form2:1500,rough:40,g:.15}),.12);Le("m_swoop",.45,(t,e,n)=>{Ne(t,e,n,{color:"pink",ft:"lowpass",f:600,dur:.4,a:.05,g:.14,am:15,amD:.9}),De(t,e,n+.05,{type:"sawtooth",f:1900,f2:1300,dur:.2,a:.02,g:.045,lp:3200})},.12);Le("m_fuse",1,(t,e,n,i)=>{let s=Math.max(.3,Math.min(2,i.dur||.9));Ne(t,e,n,{ft:"highpass",f:2200,f2:5200,dur:s,a:s*.8,g:.14}),De(t,e,n,{f:180,f2:540,dur:s,a:s*.7,g:.06,vib:14,vibD:20})},.15);Le("m_inhale",.4,(t,e,n)=>Ne(t,e,n,{f:500,f2:1600,q:2,dur:.38,a:.3,g:.07}),.15);Le("m_spit",.2,(t,e,n)=>{Ne(t,e,n,{f:1600,f2:500,dur:.12,a:.005,g:.15}),De(t,e,n,{f:330,f2:140,dur:.1,g:.1})},.08);Le("m_hex",.5,(t,e,n)=>{De(t,e,n,{f:700,f2:330,dur:.45,a:.03,g:.09,vib:18,vibD:60}),De(t,e,n,{type:"triangle",f:466,f2:220,dur:.4,a:.03,g:.05}),Ne(t,e,n,{f:2500,q:6,dur:.3,a:.05,g:.04})},.12);Le("m_orb",.5,(t,e,n)=>{De(t,e,n,{f:220,f2:110,dur:.45,a:.01,g:.14,vib:24,vibD:14}),Ne(t,e,n,{f:1800,f2:500,q:2,dur:.3,g:.07})},.12);Le("m_eye",1,(t,e,n,i)=>{let s=Math.max(.3,Math.min(2,i.dur||.8));De(t,e,n,{type:"sawtooth",f:70,f2:260,dur:s,a:s*.8,g:.1,lp:300,lp2:1800}),De(t,e,n,{f:800,f2:1600,dur:s,a:s*.75,g:.04})},.15);Le("m_roar",1,(t,e,n)=>{Sn(t,e,n,{f:75,fm:95,f2:55,dur:.95,form:450,form2:300,rough:22,g:.22,hold:.3,body:.7}),Ne(t,e,n,{color:"brown",ft:"lowpass",f:400,dur:.8,a:.1,g:.1})},.2);Le("m_chitter",.2,(t,e,n)=>{for(let i=0;i<4;i++)De(t,e,n+i*.035,{type:"square",f:1500+t.rnd()*1100,dur:.022,a:.001,g:.035})},.1);Le("m_steel",.3,(t,e,n)=>{Ne(t,e,n,{f:500,fm:2200,f2:600,dur:.22,a:.05,g:.14}),wn(t,e,n+.02,{f:620,dur:.18,g:.05})},.1);Le("m_whisper",.6,(t,e,n)=>{Ne(t,e,n,{f:2600,q:3.5,dur:.55,a:.15,g:.1,am:8,amD:.8}),De(t,e,n,{f:233,f2:208,dur:.5,a:.1,g:.03})},.15);Le("m_bell",2.2,(t,e,n)=>Vi(t,e,n,{f:196,dur:2.2,g:.11}),.5);Le("m_chant",1.1,(t,e,n)=>Wi(t,e,n,{f:[220,233],dur:1,a:.15,r:.4,g:.12,vowel:"oo"}),.4);Le("m_nova",.6,(t,e,n)=>{Ne(t,e,n,{f:4e3,f2:400,q:2,dur:.5,a:.01,g:.14}),De(t,e,n,{f:1400,f2:250,dur:.45,g:.07})},.15);Le("boss_roar",1.8,(t,e,n)=>{Sn(t,e,n,{f:52,fm:70,f2:40,dur:1.7,form:380,form2:240,rough:17,g:.28,hold:.5,body:.8}),Ne(t,e,n,{color:"brown",ft:"lowpass",f:300,dur:1.5,a:.2,g:.16}),De(t,e,n,{f:38,dur:1.6,a:.1,g:.16})},.6);Le("boss_cleave",.9,(t,e,n,i)=>{let s=Math.max(.3,Math.min(1.6,i.dur||.8));Ne(t,e,n,{f:200,fm:1500,mp:.8,f2:300,dur:s+.15,a:s*.85,g:.22}),Sn(t,e,n,{f:70,fm:90,f2:55,dur:s,form:420,g:.14,rough:20})},.25);Le("boss_lance",1.2,(t,e,n,i)=>{let s=Math.max(.4,Math.min(2,i.dur||1));De(t,e,n,{type:"sawtooth",f:50,f2:200,dur:s,a:s*.8,g:.12,lp:300,lp2:2500}),Ne(t,e,n,{ft:"highpass",f:5e3,f2:1500,dur:s,a:s*.85,g:.07})},.3);Le("boss_dark",6,(t,e,n,i)=>{let s=Math.max(1.5,Math.min(9,i.dur||5));Ne(t,e,n,{color:"brown",ft:"lowpass",f:90,f2:900,dur:s+.1,a:s*.97,g:.26}),De(t,e,n,{f:46,f2:58,dur:s,a:s*.5,r:.15,g:.12}),De(t,e,n,{f:1100,f2:1760,dur:s,a:s*.95,g:.03,vib:7,vibD:12})},3);Le("boss_eclipse",3.4,(t,e,n)=>{Ne(t,e,n,{color:"brown",ft:"lowpass",f:120,f2:2500,dur:.45,a:.4,g:.28}),Ne(t,e,n,{ft:"highpass",f:7e3,f2:1500,dur:.45,a:.4,g:.06});let i=n+.4;De(t,e,i,{f:90,f2:24,ft:2.2,dur:2.6,a:.01,g:.3}),wt(t,e,i,{f:70,f2:25,dur:1.2,g:.26,n:.8,nf:250}),Wi(t,e,i,{f:[73.4,77.8,110],dur:2.8,a:.3,r:1.5,g:.12,vowel:"oo"})},3);Le("boss_meteor",1,(t,e,n,i)=>{let s=Math.max(.3,Math.min(2,i.dur||.9));De(t,e,n,{f:1800,f2:300,dur:s,a:s*.4,g:.08,vib:9,vibD:30}),Ne(t,e,n,{f:4e3,f2:500,q:2,dur:s,a:s*.6,g:.08})},.2);Le("boss_summon",1.5,(t,e,n)=>{Wi(t,e,n,{f:[98,116.5],dur:1.4,a:.2,r:.6,g:.14,vowel:"oo"}),Sn(t,e,n,{f:60,f2:45,dur:1,form:350,g:.12,rough:14})},.5);Le("boss_phase",2.4,(t,e,n)=>{for(let[i,s]of[[73.4,.12],[110,.1],[155.6,.07],[220,.05]])De(t,e,n,{type:"sawtooth",f:i,dur:2.2,a:.05,r:1.2,g:s,lp:400,lp2:1600,lpt:.6,vib:5,vibD:i*.005});wt(t,e,n,{f:80,f2:28,dur:1.1,g:.28,n:.7,nf:300}),wt(t,e,n+.45,{f:70,f2:26,dur:1,g:.22,n:.6,nf:260}),wn(t,e,n,{f:140,dur:1.6,g:.06})},1);Le("boss_light",2,(t,e,n)=>{for(let[i,s]of[293.7,440,587.3,880].entries())De(t,e,n+i*.07,{f:s,dur:1.7,a:.3,r:1,g:.06});Ne(t,e,n,{ft:"highpass",f:2500,f2:8e3,dur:1.2,a:.5,g:.05})},1);Le("boss_win",5,(t,e,n)=>{for(let[i,s]of[293.7,370,440,587.3,740,880,1174.7].entries())Es(t,e,n+.5+i*.16,{f:s,dur:2.4,g:.1,bright:6});Vi(t,e,n+.4,{f:293.7,dur:4,g:.07})},3);Le("aoe_quake",1.2,(t,e,n)=>{wt(t,e,n,{f:75,f2:27,dur:.9,g:.3,n:.7,nf:300}),Ne(t,e,n,{color:"brown",ft:"lowpass",f:160,dur:1.1,a:.01,g:.22,am:13,amD:.3}),di(t,e,n+.04,{dur:.5,n:9,g:.1,f:900}),wn(t,e,n,{f:95,dur:.5,g:.06})},.15);Le("aoe_sunfall",1.4,(t,e,n)=>{wt(t,e,n,{f:110,f2:30,dur:1,g:.3,n:.8,nf:500}),Ne(t,e,n,{color:"pink",ft:"lowpass",f:6e3,f2:300,dur:1.1,a:.005,g:.26}),di(t,e,n+.05,{dur:.7,n:14,g:.1,f:2e3}),De(t,e,n,{type:"sawtooth",f:55,dur:.9,g:.1,lp:300})},.15);Le("aoe_meteor",1.4,(t,e,n)=>{wt(t,e,n,{f:85,f2:26,dur:1.1,g:.3,n:.8,nf:350}),Ne(t,e,n,{color:"pink",ft:"lowpass",f:3500,f2:200,dur:1.2,a:.005,g:.24}),di(t,e,n+.05,{dur:.8,n:10,g:.09,f:1200})},.12);Le("aoe_slam",.9,(t,e,n)=>{wt(t,e,n,{f:80,f2:30,dur:.6,g:.3,n:.7,nf:350}),Ne(t,e,n,{color:"brown",ft:"lowpass",f:220,dur:.7,g:.2}),di(t,e,n+.03,{dur:.35,n:7,g:.09,f:800})},.12);Le("aoe_blast",.8,(t,e,n)=>{wt(t,e,n,{f:130,f2:40,dur:.5,g:.28,n:.6,nf:600}),Ne(t,e,n,{color:"pink",ft:"lowpass",f:4e3,f2:300,dur:.6,a:.004,g:.22}),Ne(t,e,n+.02,{f:900,q:.7,dur:.4,g:.1,am:30,amD:.6})},.1);Le("aoe_killburst",.6,(t,e,n)=>{wt(t,e,n,{f:120,f2:45,dur:.35,g:.22,n:.5,nf:700}),Ne(t,e,n,{f:700,f2:250,q:.8,dur:.35,g:.16,am:35,amD:.5})},.1);Le("aoe_nova",.8,(t,e,n)=>{Ne(t,e,n,{f:5e3,f2:500,q:1.5,dur:.6,a:.01,g:.14}),De(t,e,n,{f:1600,f2:300,dur:.5,g:.06});for(let i=0;i<5;i++)De(t,e,n+.05+i*.06,{f:2500+t.rnd()*3e3,dur:.12,a:.002,g:.03})},.12);Le("aoe_molten",.6,(t,e,n)=>{Ne(t,e,n,{color:"pink",ft:"lowpass",f:800,dur:.5,a:.05,g:.12,am:20,amD:.5}),di(t,e,n,{dur:.5,n:6,g:.06,f:1800})},.3);Le("aoe_eclipse",2,(t,e,n)=>{wt(t,e,n,{f:60,f2:22,dur:1.6,g:.3,n:.8,nf:220}),Ne(t,e,n,{color:"brown",ft:"lowpass",f:1500,f2:120,dur:1.6,a:.01,g:.24})},.5);Le("aoe_safe",1,(t,e,n)=>{De(t,e,n,{f:587.3,dur:.9,a:.05,g:.07}),De(t,e,n+.12,{f:880,dur:.9,a:.05,g:.05})},.5);Le("aoe_hearth",.6,(t,e,n)=>{Ne(t,e,n,{color:"brown",ft:"lowpass",f:300,f2:700,dur:.5,a:.1,g:.12}),di(t,e,n,{dur:.5,n:6,g:.05})},.3);Le("aoe_snare",.2,(t,e,n)=>wn(t,e,n,{f:1300,dur:.1,g:.06,bright:1}),.2);Le("aoe_barrage",1.2,(t,e,n,i)=>{let s=Math.max(.5,Math.min(4,i.dur||3));for(let r=0;r<Math.round(s*6);r++){let o=n+t.rnd()*s;Ne(t,e,o,{color:"brown",ft:"lowpass",f:900,dur:.05,a:.001,g:.1}),De(t,e,o,{type:"triangle",f:180+t.rnd()*80,f2:90,dur:.05,g:.05})}},.4);Le("aoe_stepburst",.5,(t,e,n)=>{Ne(t,e,n,{color:"pink",f:2e3,f2:400,q:.7,dur:.3,a:.004,g:.2}),wt(t,e,n,{f:140,f2:55,dur:.25,g:.16})},.1);Le("aoe_heartnova",.6,(t,e,n)=>{Ne(t,e,n,{color:"pink",f:500,fm:2500,f2:600,q:.7,dur:.5,a:.03,g:.2}),wt(t,e,n,{f:120,f2:45,dur:.3,g:.16})},.15);Le("aoe_bosscleave",.7,(t,e,n)=>{Ne(t,e,n,{f:300,fm:2400,f2:400,dur:.45,a:.04,g:.26}),wt(t,e,n,{f:90,f2:35,dur:.5,g:.24,n:.6}),wn(t,e,n,{f:210,dur:.5,g:.06})},.15);Le("aoe_bosslance",1,(t,e,n)=>{for(let[i,s]of[[110,.09],[165,.07],[220,.06],[466,.03]])De(t,e,n,{type:"sawtooth",f:i,dur:.8,a:.01,r:.4,g:s,lp:700,lp2:5e3,lpt:.1,vib:27,vibD:i*.012});Ne(t,e,n,{ft:"highpass",f:2500,dur:.7,a:.01,g:.1,am:50,amD:.4}),wt(t,e,n,{f:100,f2:35,dur:.5,g:.22})},.2);Le("hit_flesh",.15,(t,e,n)=>{wt(t,e,n,{f:150+t.rnd()*40,f2:70,dur:.1,g:.17,n:0}),Ne(t,e,n,{ft:"lowpass",f:1100+t.rnd()*500,dur:.06,a:.001,g:.14})},.055);Le("hit_crit",.3,(t,e,n)=>{wt(t,e,n,{f:170,f2:50,dur:.2,g:.24,n:.4,nf:700}),Ne(t,e,n,{ft:"highpass",f:1800,dur:.07,a:5e-4,g:.2}),di(t,e,n+.01,{dur:.08,n:4,g:.12,f:1500}),De(t,e,n,{type:"square",f:95,f2:60,dur:.12,g:.07,lp:900}),De(t,e,n,{f:1760,f2:1320,dur:.18,g:.035})},.07);Le("hit_block",.35,(t,e,n)=>{wn(t,e,n,{f:500+t.rnd()*80,dur:.3,g:.13,bright:1}),Ne(t,e,n,{ft:"highpass",f:2800,dur:.03,a:5e-4,g:.14}),wt(t,e,n,{f:180,f2:90,dur:.08,g:.12,n:0})},.08);Le("hit_dodge",.2,(t,e,n)=>Ne(t,e,n,{f:1500,f2:450,q:1.4,dur:.15,a:.04,g:.1}),.1);Le("hit_heal",.6,(t,e,n)=>{De(t,e,n,{f:880,dur:.5,a:.02,g:.05}),De(t,e,n+.07,{f:1318.5,dur:.5,a:.02,g:.04})},.45);Le("hit_dot",.1,(t,e,n)=>Ne(t,e,n,{f:2400,q:2,dur:.06,a:.005,g:.05}),.22);Le("hit_fire",.3,(t,e,n)=>{Ne(t,e,n,{ft:"highpass",f:3e3,f2:6e3,dur:.22,a:.01,g:.06,am:50,amD:.5})},.12);Le("hurt",.4,(t,e,n)=>{wt(t,e,n,{f:95,f2:38,dur:.35,g:.3,n:.6,nf:300}),De(t,e,n,{type:"triangle",f:220,f2:110,dur:.18,g:.07})},.25);Le("heart",.4,(t,e,n)=>{wt(t,e,n,{f:62,f2:36,dur:.16,g:.24,n:.15,nf:150}),wt(t,e,n+.17,{f:54,f2:32,dur:.2,g:.17,n:.15,nf:150})},.3);Le("die_small",.3,(t,e,n)=>{Ne(t,e,n,{f:1200,f2:300,q:.8,dur:.18,g:.14,am:40,amD:.5}),De(t,e,n,{type:"sawtooth",f:900,f2:300,dur:.15,g:.05,lp:2e3})},.07);Le("die_med",.6,(t,e,n,i)=>{let s=i.p||1;Sn(t,e,n,{f:130*s,f2:55*s,dur:.5,form:700,form2:300,g:.15,a:.01}),Ne(t,e,n+.25,{color:"brown",ft:"lowpass",f:400,dur:.14,g:.14})},.08);Le("die_heavy",1.2,(t,e,n)=>{Sn(t,e,n,{f:90,f2:35,dur:1,form:500,form2:200,g:.2,rough:18,body:.8}),wt(t,e,n+.55,{f:70,f2:28,dur:.6,g:.28,n:.7,nf:300}),di(t,e,n+.56,{dur:.3,n:5,g:.06,f:700})},.15);Le("die_boss",5,(t,e,n)=>{Sn(t,e,n,{f:80,fm:110,f2:22,dur:3.2,form:600,form2:150,g:.28,rough:15,hold:.8,body:.9}),Ne(t,e,n,{color:"brown",ft:"lowpass",f:200,f2:60,dur:3.5,a:.3,g:.2,am:9,amD:.4});for(let i=0;i<4;i++)wt(t,e,n+.6+i*.75,{f:70-i*6,f2:24,dur:.9,g:.24,n:.7,nf:260});di(t,e,n+.5,{dur:2.8,n:26,g:.08,f:900}),Ne(t,e,n+2.9,{ft:"highpass",f:1500,f2:9e3,dur:1.6,a:.6,g:.07}),Vi(t,e,n+3.2,{f:146.8,dur:4,g:.1})},3);Le("die_player",1.6,(t,e,n)=>{for(let[i,s]of[[220,.1],[261.6,.08],[311.1,.06]])De(t,e,n,{type:"sawtooth",f:i,f2:i*.5,ft:1.4,dur:1.5,a:.02,g:s,lp:1800,lp2:250});wt(t,e,n,{f:80,f2:30,dur:.8,g:.26,n:.5})},1);Le("pend_ember",.3,(t,e,n)=>{Ne(t,e,n,{color:"pink",f:1800,f2:400,q:.7,dur:.22,a:.003,g:.15}),De(t,e,n,{f:200,f2:80,dur:.12,g:.08})},.06);Le("pend_arrow",.15,(t,e,n)=>{De(t,e,n,{type:"triangle",f:320,f2:120,dur:.06,a:.001,g:.12}),Ne(t,e,n,{ft:"lowpass",f:1800,dur:.04,a:.001,g:.1})},.06);Le("pend_goo",.25,(t,e,n)=>{Ne(t,e,n,{f:800,f2:250,q:1,dur:.16,g:.12,am:45,amD:.5}),De(t,e,n,{f:400,f2:150,dur:.1,g:.06})},.07);Le("tp",.4,(t,e,n)=>{Ne(t,e,n,{f:3e3,f2:600,q:2,dur:.3,a:.02,g:.1}),De(t,e,n,{f:1200,f2:300,dur:.25,g:.05})},.1);Le("lvl",1.8,(t,e,n)=>{for(let[i,s]of[293.7,370,440,587.3,740,1174.7].entries()){let r=n+i*.085;De(t,e,r,{type:"triangle",f:s,dur:.9,a:.005,g:.1}),De(t,e,r,{f:s*2,dur:.5,a:.005,g:.035})}for(let i of[293.7,440,587.3])De(t,e,n+.5,{type:"sawtooth",f:i,dur:1.2,a:.08,r:.8,g:.04,lp:2200});Ne(t,e,n+.4,{ft:"highpass",f:5e3,f2:9e3,dur:.9,a:.2,g:.035}),wt(t,e,n,{f:110,f2:55,dur:.3,g:.14})},.8);Le("quest",1,(t,e,n)=>{for(let[i,s]of[440,587.3,740].entries())Es(t,e,n+i*.11,{f:s,dur:.9,g:.11})},.5);Le("drop0",.1,(t,e,n)=>{De(t,e,n,{type:"triangle",f:700,f2:420,dur:.05,a:.001,g:.07}),Ne(t,e,n,{ft:"lowpass",f:2e3,dur:.03,g:.05})},.08);Le("drop1",.6,(t,e,n)=>{De(t,e,n,{f:880,dur:.5,a:.003,g:.08}),De(t,e,n+.09,{f:1318.5,dur:.5,a:.003,g:.07})},.12);Le("drop2",1,(t,e,n)=>{for(let[i,s]of[987.8,1318.5,1975.5].entries())De(t,e,n+i*.08,{f:s,dur:.8,a:.003,g:.08});Vi(t,e,n,{f:987.8,dur:.9,g:.04,strike:!1})},.15);Le("drop3",2.4,(t,e,n)=>{for(let[i,s]of[587.3,740,880,1174.7,1480,1760,2349.3].entries()){let r=n+i*.1;De(t,e,r,{f:s,dur:1.3,a:.004,g:.075}),De(t,e,r,{type:"triangle",f:s*2.005,dur:.6,a:.004,g:.02})}Wi(t,e,n+.2,{f:[293.7,440],dur:2,a:.5,r:1,g:.1}),Ne(t,e,n,{ft:"highpass",f:3e3,f2:1e4,dur:1.4,a:.9,g:.05}),Vi(t,e,n+.7,{f:587.3,dur:1.6,g:.06,strike:!1}),wt(t,e,n,{f:120,f2:60,dur:.3,g:.12})},.6);Le("drop_gold",.2,(t,e,n)=>{for(let i=0;i<2;i++)wn(t,e,n+i*.05,{f:2400+t.rnd()*900,dur:.1,g:.04,bright:1})},.1);Le("drop_flask",.2,(t,e,n)=>{De(t,e,n,{f:1900,f2:2300,dur:.12,a:.002,g:.06}),De(t,e,n+.05,{f:2850,dur:.1,a:.002,g:.035})},.1);Le("pick",.2,(t,e,n)=>{De(t,e,n,{type:"triangle",f:420,f2:840,dur:.09,a:.003,g:.09}),Ne(t,e,n,{f:1500,dur:.05,g:.04})},.06);Le("coins",.4,(t,e,n)=>{for(let i=0;i<4;i++)wn(t,e,n+i*.045+t.rnd()*.015,{f:2200+t.rnd()*1400,dur:.12,g:.045,bright:1})},.08);Le("flask",.7,(t,e,n)=>{for(let i=0;i<3;i++)De(t,e,n+i*.13,{f:300+i*40,f2:520+i*60,dur:.1,a:.01,g:.08});De(t,e,n+.42,{f:660,dur:.4,a:.03,g:.04})},.5);Le("rez",1.6,(t,e,n)=>{Wi(t,e,n,{f:[220,330],dur:1.5,a:.4,r:.7,g:.12});for(let[i,s]of[440,554.4,659.3,880].entries())De(t,e,n+.3+i*.1,{f:s,dur:.8,a:.005,g:.06})},.6);Le("way",2.2,(t,e,n)=>{Vi(t,e,n,{f:392,dur:2.2,g:.09});for(let i=0;i<6;i++)De(t,e,n+.1+i*.07,{f:1568+i*196,dur:.5,a:.003,g:.03});Ne(t,e,n,{ft:"highpass",f:4e3,f2:9e3,dur:.9,a:.4,g:.04})},.6);Le("recall",3,(t,e,n,i)=>{let s=Math.max(.5,Math.min(4,i.dur||3));De(t,e,n,{f:196,f2:392,dur:s,a:s*.7,g:.06,vib:6,vibD:3}),Ne(t,e,n,{f:1500,f2:5e3,q:2,dur:s,a:s*.8,g:.05})},1);Le("buff_glint",.3,(t,e,n)=>{De(t,e,n,{f:2093,dur:.25,a:.002,g:.05}),De(t,e,n+.04,{f:3136,dur:.2,a:.002,g:.035})},.3);Le("buff_phoenix",1.6,(t,e,n)=>{Ne(t,e,n,{color:"pink",f:400,f2:3500,q:.8,dur:.9,a:.6,g:.2,am:30,amD:.3});for(let[i,s]of[440,659.3,880,1318.5].entries())De(t,e,n+.5+i*.08,{f:s,dur:.9,a:.005,g:.07})},1);Le("buff_enrage",.9,(t,e,n)=>Sn(t,e,n,{f:100,fm:150,f2:80,dur:.8,form:600,form2:900,g:.17,rough:30}),.3);Le("buff_ward",.9,(t,e,n)=>{Vi(t,e,n,{f:523.3,dur:.9,g:.05})},.4);Le("step_stone",.08,(t,e,n)=>{Ne(t,e,n,{ft:"lowpass",f:1400+t.rnd()*500,dur:.035,a:.001,g:.055}),De(t,e,n,{f:150,f2:90,dur:.03,g:.03})},.12);Le("step_grass",.1,(t,e,n)=>Ne(t,e,n,{f:2600+t.rnd()*900,q:.8,dur:.06,a:.008,g:.04}),.12);Le("step_mud",.12,(t,e,n)=>{Ne(t,e,n,{ft:"lowpass",f:600,dur:.07,a:.006,g:.06}),De(t,e,n+.02,{f:260,f2:120,dur:.05,g:.025})},.12);Le("ui_click",.06,(t,e,n)=>{De(t,e,n,{type:"triangle",f:1100,f2:700,dur:.035,a:.001,g:.07})},.03);Le("ui_open",.2,(t,e,n)=>{Ne(t,e,n,{f:900,f2:2400,q:1,dur:.12,a:.03,g:.06}),De(t,e,n,{type:"triangle",f:330,f2:495,dur:.1,g:.05})},.05);Le("ui_close",.2,(t,e,n)=>{Ne(t,e,n,{f:2200,f2:800,q:1,dur:.1,a:.02,g:.05}),De(t,e,n,{type:"triangle",f:440,f2:293,dur:.09,g:.05})},.05);Le("ui_equip",.3,(t,e,n)=>{wn(t,e,n,{f:700,dur:.18,g:.07,bright:1}),Ne(t,e,n,{color:"pink",ft:"lowpass",f:1200,dur:.08,g:.09}),wt(t,e,n,{f:160,f2:80,dur:.07,g:.08,n:0})},.05);Le("ui_sell",.4,(t,e,n)=>Ir.coins.fn(t,e,n,{}),.06);Le("ui_buy",.3,(t,e,n)=>{wn(t,e,n,{f:2600,dur:.12,g:.045,bright:1}),De(t,e,n+.05,{type:"triangle",f:660,f2:880,dur:.1,g:.06})},.05);Le("ui_error",.25,(t,e,n)=>{De(t,e,n,{type:"square",f:196,dur:.08,g:.05,lp:900}),De(t,e,n+.1,{type:"square",f:155.6,dur:.12,g:.05,lp:900})},.25);Le("ui_notify",.5,(t,e,n)=>{De(t,e,n,{f:659.3,dur:.3,a:.004,g:.07}),De(t,e,n+.12,{f:987.8,dur:.4,a:.004,g:.06})},.3);Le("ui_chat",.1,(t,e,n)=>De(t,e,n,{f:1318.5,dur:.07,a:.002,g:.03}),.2);var Mm={sk_cleave:.114,sk_bash:.402,sk_charge:.13,sk_rally:.194,sk_quake:.06,sk_whirl:.107,sk_bolt:.056,sk_flare:.096,sk_step:.168,sk_hearth:.18,sk_sunfall:.085,sk_lance:.251,sk_loose:.133,sk_volley:.108,sk_tumble:.037,sk_snare:.359,sk_mark:.263,sk_barrage:.059,m_growl:.075,m_bite:.094,m_snarl:.074,m_swoop:.058,m_fuse:.199,m_inhale:.02,m_spit:.106,m_hex:.106,m_orb:.115,m_eye:.106,m_roar:.193,m_chitter:.028,m_steel:.073,m_whisper:.033,m_bell:.224,m_chant:.066,m_nova:.09,boss_roar:.302,boss_cleave:.085,boss_lance:.159,boss_eclipse:.37,boss_meteor:.077,boss_summon:.075,boss_phase:.37,boss_light:.208,boss_win:.175,aoe_quake:.284,aoe_sunfall:.315,aoe_meteor:.299,aoe_slam:.289,aoe_blast:.261,aoe_killburst:.193,aoe_nova:.109,aoe_molten:.051,aoe_eclipse:.334,aoe_safe:.06,aoe_hearth:.044,aoe_snare:.136,aoe_barrage:.051,aoe_stepburst:.151,aoe_heartnova:.13,aoe_bosscleave:.28,aoe_bosslance:.255,hit_flesh:.128,hit_crit:.341,hit_block:.327,hit_dodge:.028,hit_heal:.046,hit_dot:.016,hit_fire:.042,hurt:.251,heart:.197,die_small:.056,die_med:.085,die_heavy:.262,die_boss:.385,die_player:.328,pend_ember:.08,pend_arrow:.09,pend_goo:.054,tp:.054,lvl:.187,quest:.14,drop0:.054,drop1:.075,drop2:.146,drop3:.178,drop_gold:.068,drop_flask:.047,pick:.068,coins:.063,flask:.062,rez:.118,way:.198,recall:.063,buff_glint:.041,buff_phoenix:.101,buff_enrage:.093,buff_ward:.104,step_stone:.028,step_grass:.023,step_mud:.019,ui_click:.051,ui_open:.037,ui_close:.042,ui_equip:.188,ui_sell:.063,ui_buy:.075,ui_error:.044,ui_notify:.056,ui_chat:.023};var wm={sk_tumble:.18,sk_quake:.2,sk_whirl:.2,sk_bolt:.22,sk_loose:.22,m_inhale:.08,m_chitter:.08,m_whisper:.12,m_bell:.16,m_roar:.22,aoe_nova:.2,aoe_molten:.1,aoe_safe:.1,aoe_hearth:.12,aoe_snare:.1,aoe_barrage:.14,aoe_stepburst:.22,aoe_heartnova:.22,aoe_killburst:.22,hit_flesh:.2,hit_crit:.3,hit_block:.25,hit_dodge:.1,hit_heal:.08,hit_dot:.05,hit_fire:.08,hurt:.28,heart:.2,die_small:.14,die_med:.2,die_heavy:.28,die_boss:.34,die_player:.3,tp:.12,lvl:.22,quest:.14,drop0:.08,drop1:.12,drop2:.16,drop3:.22,drop_gold:.09,drop_flask:.08,pick:.1,coins:.1,flask:.1,rez:.16,way:.2,recall:.1,buff_glint:.07,buff_phoenix:.2,buff_enrage:.16,ui_equip:.12,ui_sell:.1,ui_buy:.09,ui_chat:.035,boss_meteor:.2,boss_summon:.2,boss_win:.2,boss_light:.2,boss_cleave:.24,boss_lance:.22};function R2(t){return wm[t]?wm[t]:t.startsWith("sk_")?.26:t.startsWith("boss_")?.3:t.startsWith("m_")?.17:t.startsWith("aoe_")?.28:t.startsWith("ui_")?.065:t.startsWith("step_")?.05:t.startsWith("pend_")?.14:t.startsWith("buff_")?.12:.2}function Cm(t){let e=Mm[t];return e>.004?Math.min(7,Math.max(.3,R2(t)/e)):1}var Ge={G:null,A:null,ctx:null,started:!1,voices:[],last:new Map,projKind:new Map},Si=(t,e,n)=>t<e?e:t>n?n:t,km=()=>typeof document<"u"&&document.hidden;function Ke(t,e){try{let n=Ge.A;if(!n||Ge.ctx.state!=="running"||km())return!1;let i=Ir[t];if(!i)return!1;e=e||{};let s=Ge.G,r=Ge.ctx.currentTime,o=Si(+e.delay||0,0,8),a=e.g??1,l=0,c=i.k??(i.k=Cm(t));if(e.x!=null&&e.y!=null&&s&&s.me&&isFinite(e.x)&&isFinite(e.y)){let g=e.x-s.me.x,p=e.y-s.me.y,S=Math.hypot(g,p);if(S>30&&!e.far)return!1;let A=Math.max(e.far?.45:0,1-S/30);a*=Math.pow(A,1.5),l=Si((g-p)*.7071/15,-.85,.85)}if(!(a>.012))return!1;let h=e.key||t,f=r+o,u=Ge.last.get(h);if(u!=null&&Math.abs(f-u)<i.gap)return!1;let m=Ge.voices,x=0;for(let g=0;g<m.length;g++)m[g]>r&&(m[x++]=m[g]);if(m.length=x,x>=32&&!e.pri||x>=22&&!e.pri&&a<.2||x>=44)return!1;Ge.last.set(h,f),m.push(f+i.len),Ge.trace&&Ge.trace.push([t,+f.toFixed(2),+(a*c).toFixed(2)]);let _=Ge.ctx.createGain();if(_.gain.value=Math.min(a,1.3)*c,l&&Ge.ctx.createStereoPanner){let g=Ge.ctx.createStereoPanner();g.pan.value=l,_.connect(g),g.connect(n.sfxBus)}else _.connect(n.sfxBus);return i.fn(n,_,f+.004,e),!0}catch{return!1}}var pi=t=>Ge.G&&Ge.G.entities?Ge.G.entities.get(t):null,Sm={husk:1,hound:1.4,ashwing:1.9,bloat:.85,thorn:1.25,witch:1.5,rootling:2,brute:.6,knight:.9,wraith:1.7,chanter:1.1,eye:.7,suneater:.45},C2={melee:"boss_cleave",cleave:"boss_cleave",lance:"boss_lance",eclipse:"boss_dark",meteor:"boss_meteor",summon:"boss_summon",roar:"boss_roar",slam:"boss_roar",charge:"boss_roar",nova:"m_nova"},k2={husk:"m_growl",hound:"m_bite",ashwing:"m_swoop",rootling:"m_chitter",knight:"m_steel",wraith:"m_whisper",brute:"m_roar",bloat:"m_growl",chanter:"m_bell",eye:"m_eye"},I2={leap:"m_snarl",swoop:"m_swoop",fuse:"m_fuse",slam:"m_roar",raise:"m_chant",charge:"m_snarl",nova:"m_nova",appear:"m_whisper",fade:"m_whisper",roar:"m_roar",summon:"m_chant",cleave:"m_steel",lance:"m_eye",eclipse:"m_nova",meteor:"m_nova"},Fu={id:"",t:-9},Im=-99,Ou=-1e9;function P2(t){Fu={id:t,t:performance.now()/1e3},Ke("sk_"+t,{pri:1})}function L2(t){try{D2(t)}catch{}}function D2(t){if(!t||!Ge.A)return;let e=Ge.G;switch(t[0]){case"cast":{let i=t[1],s=t[2];if(i===e.myId){if(Fu.id===s&&performance.now()/1e3-Fu.t<.8)return;Ke("sk_"+s,{pri:1});return}let r=pi(i);r&&Ke("sk_"+s,{x:r.x,y:r.y,g:.75});break}case"matk":{let i=pi(t[1]);if(!i)return;let s=t[2],r=i.t,o={x:i.x,y:i.y,dur:+t[6]||.6,p:Sm[r]||1,g:i.el>=2?1.15:.9},a;r==="suneater"?(a=C2[s]||"boss_cleave",o.pri=1,o.far=1):s==="melee"?a=k2[r]||"m_growl":s==="shoot"?a=r==="eye"?"m_eye":r==="thorn"?"m_inhale":r==="chanter"?"m_bell":"m_hex":a=I2[s]||"m_growl",Ke(a,o);break}case"hit":{let i=pi(t[1]);if(!i)return;let s=+t[2]||0,r=t[3]|0,o=t[4]===e.myId,a=t[1]===e.myId,l={x:i.x,y:i.y,g:o||a?1:.5,pri:o||a?1:0};if(r&ft.MANA)return;if(r&ft.HEAL){a&&Ke("hit_heal",l);return}if((o||a)&&(Im=Ge.ctx.currentTime),r&ft.DODGE?Ke("hit_dodge",l):r&ft.BLOCK?Ke("hit_block",l):r&ft.DOT?(l.g*=.6,l.pri=0,Ke("hit_dot",l)):r&ft.CRIT?(Ke("hit_crit",l),r&ft.FIRE&&Ke("hit_fire",l)):(Ke("hit_flesh",l),r&ft.FIRE&&Ke("hit_fire",l)),a&&!(r&(ft.DODGE|ft.DOT))&&e.me){let c=e.me.mhp||100;s>c*.1&&(Ke("hurt",{pri:1,g:Si(.6+s/c*1.5,.6,1.1)}),Pm(Si(s/c,.1,.5)))}break}case"die":{let i=pi(t[1]);if(!i)return;let s={x:i.x,y:i.y,p:Sm[i.t]||1,g:t[2]===e.myId?1:.7};if(i.k==="p"){t[1]===e.myId?Lm():Ke("die_player",{...s,g:.6});return}let r=Rt[i.t]||{};r.boss?Ke("die_boss",{pri:1}):r.heavy?Ke("die_heavy",s):i.t==="rootling"||i.t==="ashwing"?Ke("die_small",s):Ke("die_med",s);break}case"proj":{let i=t[2];Ge.projKind.set(t[1],i),Ge.projKind.size>600&&Ge.projKind.clear(),i==="thorn"?Ke("m_spit",{x:t[3],y:t[4]}):i==="hex"?Ke("m_hex",{x:t[3],y:t[4],g:.7,key:"hexfly"}):i==="orb"&&Ke("m_orb",{x:t[3],y:t[4]});break}case"pend":{let i=Ge.projKind.get(t[1]);if(Ge.projKind.delete(t[1]),!t[4])return;Ke(i==="ember"?"pend_ember":i==="arrow"?"pend_arrow":"pend_goo",{x:t[2],y:t[3],g:.8});break}case"aoe":{let i="aoe_"+t[1];if(!Ir[i])return;Ke(i,{x:t[2],y:t[3],delay:+t[5]||0,dur:+t[6]||0,pri:t[7]?1:0,far:t[1]==="eclipse"?1:0});break}case"cone":t[1]==="bosscleave"&&Ke("aoe_bosscleave",{x:t[2],y:t[3],delay:+t[7]||0,pri:1});break;case"line":t[1]==="bosslance"&&Ke("aoe_bosslance",{x:(t[2]+t[4])/2,y:(t[3]+t[5])/2,delay:+t[7]||0,pri:1});break;case"tp":{let i=pi(t[1]);if(i&&i.k==="p")return;Ke("tp",{x:t[4],y:t[5]});break}case"lvl":{if(t[1]===e.myId){Ge.lvlT=performance.now(),Ke("lvl",{pri:1});break}let i=pi(t[1]);if(!i)break;let s={x:i.x,y:i.y,g:.55};setTimeout(()=>{performance.now()-(Ge.lvlT??-1e9)>1500&&(Ge.lvlT=performance.now(),Ke("lvl",s))},150);break}case"buff":{let i=pi(t[1]),s=t[2],r=t[1]===e.myId,o=i?{x:i.x,y:i.y}:{};s==="critnext"?r&&Ke("buff_glint",{}):s==="phoenix"?Ke("buff_phoenix",{...o,pri:1}):s==="enrage"?Ke("buff_enrage",o):s==="ward"?Ke("buff_ward",{...o,g:.7}):s==="recall"&&Ke("recall",{...o,dur:+t[3]||3,g:r?1:.6});break}case"drop":{let i=t[1],s=t[2],r=t[3],o=()=>{try{let a=pi(i),l={x:a?a.x:s,y:a?a.y:r};if(a&&a.g)Ke("drop_gold",l);else if(a&&a.fl)Ke("drop_flask",l);else{let c=a&&a.it?a.it.rar|0:0;Ke("drop"+Si(c,0,3),c>=3?{...l,pri:1,far:1}:c>=2?{...l,pri:1}:l)}}catch{}};pi(i)?o():setTimeout(o,70);break}case"pick":{let i=pi(t[1]),s=t[2]===e.myId,r=pi(t[2]);s?Ke(i&&i.g?"coins":i&&i.fl?"drop_flask":"pick",{pri:1}):r&&Ke("pick",{x:r.x,y:r.y,g:.5});break}case"rez":{let i=pi(t[1]);Ke("rez",i?{x:i.x,y:i.y,pri:1}:{pri:1});break}case"way":{let i=pi(t[2]);Ke("way",i?{x:i.x,y:i.y,pri:1}:{pri:1});break}case"boss":{let i=t[1];i==="phase"?($e.phase=Si(t[2]|0,1,3),Ke("boss_phase",{pri:1}),Ke("boss_roar",{pri:1,delay:.5})):i==="eclipse"?($e.eclipse=!0,Ke("boss_eclipse",{pri:1})):i==="eclipse_end"?($e.eclipse=!1,Ke("boss_light",{pri:1})):i==="dead"?($e.eclipse=!1,q2()):i==="reset"&&($e.phase=1,$e.eclipse=!1);break}}}function Pm(t){try{let e=Ge.A,n=Ge.ctx.currentTime,i=e.duck.frequency;i.cancelScheduledValues(n),i.setValueAtTime(Math.min(i.value||2e4,2e4),n),i.exponentialRampToValueAtTime(Si(2400-t*3600,500,2400),n+.03),i.exponentialRampToValueAtTime(2e4,n+.25+t*1.1)}catch{}}var Tm=-99;function Lm(){let t=performance.now()/1e3;t-Tm<1.5||(Tm=t,Ke("die_player",{pri:1}),Pm(.5))}var U2={click:"ui_click",open:"ui_open",close:"ui_close",equip:"ui_equip",sell:"ui_sell",buy:"ui_buy",error:"ui_error",coins:"coins",drop:"drop0",invite:"ui_notify",whisper:"ui_notify",notify:"ui_notify",flask:"flask",quest:"quest",pick:"pick"},Bn={zone:-1,group:null,srcs:[],nextShot:0};function Jn(t,e){let n=Ge.ctx,i=Ge.A,s=n.currentTime,r=n.createBufferSource();r.buffer=e.buf||i.noise[e.color||"pink"],r.loop=!0,e.rate&&(r.playbackRate.value=e.rate);let o=n.createBiquadFilter();o.type=e.ft||"bandpass",o.frequency.value=e.f,o.Q.value=e.q??.8;let a=n.createGain(),l=e.lfoD??0;if(a.gain.value=e.g*(1-l*.5),r.connect(o),o.connect(a),a.connect(t),r.start(s,Math.random()*2),Bn.srcs.push(r),e.lfo){let c=n.createOscillator(),h=n.createGain();if(c.frequency.value=e.lfo,h.gain.value=e.g*l*.5,c.connect(h),h.connect(a.gain),c.start(s),Bn.srcs.push(c),e.sweep){let f=n.createGain();f.gain.value=e.sweep,c.connect(f),f.connect(o.frequency)}}if(e.am){let c=n.createOscillator(),h=n.createGain();c.frequency.value=e.am,h.gain.value=e.g*.5,c.connect(h),h.connect(a.gain),c.start(s),Bn.srcs.push(c)}}function Nu(t,e,n,i){let s=Ge.ctx,r=s.createOscillator(),o=s.createGain();r.type=i||"sine",r.frequency.value=e,o.gain.value=n,r.connect(o),o.connect(t),r.start(),Bn.srcs.push(r)}var N2=[(t,e)=>{Jn(t,{buf:e.crackle,ft:"highpass",f:700,g:.2}),Jn(t,{color:"brown",ft:"lowpass",f:320,g:.12,lfo:.7,lfoD:.5}),Jn(t,{color:"pink",f:380,q:1.6,g:.035,lfo:.23,lfoD:.7})},t=>{Jn(t,{color:"pink",f:480,q:.7,g:.1,lfo:.11,lfoD:.8,sweep:160}),Jn(t,{color:"pink",f:1100,q:1.2,g:.03,lfo:.07,lfoD:.9,sweep:300}),Jn(t,{color:"white",ft:"highpass",f:4200,g:.01,lfo:.37,lfoD:.9})},t=>{Jn(t,{color:"pink",ft:"lowpass",f:520,g:.07,lfo:.09,lfoD:.6}),Jn(t,{color:"white",f:5200,q:14,g:.012,am:21,lfo:.13,lfoD:.8}),Jn(t,{color:"white",f:3600,q:18,g:.007,am:33})},t=>{Jn(t,{color:"pink",f:900,q:2.2,g:.045,lfo:.08,lfoD:.8,sweep:250}),Jn(t,{color:"white",ft:"highpass",f:6500,g:.004,lfo:.21,lfoD:.9}),Jn(t,{color:"brown",ft:"lowpass",f:140,g:.06})},t=>{Nu(t,41.2,.1),Nu(t,41.9,.08),Nu(t,61.7,.03,"triangle"),Jn(t,{color:"brown",ft:"lowpass",f:120,g:.09,lfo:.2,lfoD:.6}),Jn(t,{color:"pink",f:2400,q:6,g:.008,lfo:.05,lfoD:.9,sweep:600})}];function F2(t){let e=Ge.A,n=Ge.ctx,i=n.currentTime+.05,s=Math.random,r=n.createGain();if(r.gain.value=1,n.createStereoPanner){let o=n.createStereoPanner();o.pan.value=s()*1.6-.8,r.connect(o),o.connect(e.ambBus)}else r.connect(e.ambBus);if(t===0){let o=2+(s()*3|0);for(let a=0;a<o;a++)wn(e,r,i+a*.42,{f:760+s()*30,dur:.3,g:.025,bright:1}),Ne(e,r,i+a*.42,{ft:"highpass",f:2500,dur:.02,g:.02});return 4+s()*7}if(t===1){let o=1+(s()*3|0),a=520+s()*160;for(let l=0;l<o;l++)Sn(e,r,i+l*.36,{f:a,fm:a*1.12,f2:a*.8,dur:.24,form:1500,form2:1100,q:2,rough:55,g:.03,body:0});return 6+s()*10}if(t===2){if(s()<.6){let o=1+(s()*3|0);for(let a=0;a<o;a++){let l=1100+s()*900;De(e,r,i+a*(.18+s()*.3),{f:l,f2:l*1.7,dur:.07,a:.002,g:.04})}}else{let o=150+s()*60;for(let a=0;a<2+(s()*2|0);a++)Sn(e,r,i+a*.3,{f:o,f2:o*.9,dur:.14,form:700,rough:42,g:.035,body:.2})}return 1.5+s()*4}return t===3?(s()<.45?Vi(e,r,i,{f:146.8,dur:5,g:.035}):Ne(e,r,i,{f:2400+s()*900,q:4,dur:1.4,a:.5,r:.6,g:.022,am:6+s()*4,amD:.8}),5+s()*8):(Ne(e,r,i,{color:"brown",ft:"lowpass",f:90,dur:3,a:1.2,r:1.5,g:.1}),6+s()*6)}var O2=[1.7,3.6,3,1.7,.6];function B2(t){let e=Ge.G,n=Si((e&&e.zone)|0,0,4);if(n!==Bn.zone){let i=Ge.ctx,s=Ge.A;if(Bn.group){let o=Bn.group,a=Bn.srcs;o.gain.cancelScheduledValues(t),o.gain.setValueAtTime(o.gain.value,t),o.gain.linearRampToValueAtTime(0,t+2.5);for(let l of a)try{l.stop(t+2.6)}catch{}setTimeout(()=>{try{o.disconnect()}catch{}},3e3)}let r=i.createGain();r.gain.setValueAtTime(0,t),r.gain.linearRampToValueAtTime(O2[n],t+(Bn.zone<0?.4:2)),r.connect(s.ambBus),Bn.group=r,Bn.srcs=[],Bn.zone=n,N2[n](r,s),Bn.nextShot=t+2+Math.random()*3,s.sfxRev.gain.setTargetAtTime([.12,.1,.14,.32,.36][n]*(e.settings?e.settings.sfx??.8:.8),t,.5),Ge.zoneRev=[.12,.1,.14,.32,.36][n]}t>=Bn.nextShot&&(Bn.nextShot=t+F2(n))}var No={dor:[0,2,3,5,7,9,10],aeo:[0,2,3,5,7,8,10],phr:[0,1,3,5,7,8,10],har:[0,2,3,5,7,8,11]},Pr=[[0,4],[2,2],[3,4],[6,7]],Fo=[[1,7],[3,4],[4,2],[6,0]],Oo=[[0,2],[4,4],[5,3],[6,2]],As=[[2,0],[6,4]],Bu=[[0,7],[2,6],[4,4],[5,2],[6,4]],z2=[{key:"town",root:50,sc:No.dor,prog:[0,3,6,0,0,2,3,4],bar:5.2,cut:950,lead:"pluck",choir:0,motifs:[Pr,As,Fo,null,Pr,As,Oo,As],padG:.05},{key:"fields",root:45,sc:No.aeo,prog:[0,5,3,4,0,5,6,4],bar:4.8,cut:800,lead:"pluck",choir:0,motifs:[Oo,null,Pr,As,Fo,null,Bu,null],padG:.05},{key:"wood",root:40,sc:No.phr,prog:[0,1,6,0,0,3,1,0],bar:5.6,cut:650,lead:"string",choir:1,motifs:[As,null,Fo,null,Oo,null,As,Pr],padG:.055},{key:"abbey",root:47,sc:No.har,prog:[0,3,5,4,0,5,3,4],bar:6,cut:720,lead:"bell",choir:2,motifs:[As,null,Pr,null,Fo,null,As,null],padG:.05},{key:"altar",root:38,sc:No.phr,prog:[0,1,0,6],bar:5,cut:600,lead:"string",choir:1,motifs:[As,null,null,Oo],padG:.06}],Em={key:"boss",root:38,sc:No.phr,prog:[0,1,0,6,0,5,1,0],bar:3.2,cut:1100,lead:"string",choir:2,motifs:[Bu,Fo,Pr,Oo,Bu,Fo,Oo,Pr],padG:.055,boss:!0},$e={cfg:null,bar:0,step:0,nextT:0,sec:null,phase:1,eclipse:!1,bossSeen:!1,holdUntil:0,scan:0},is=(t,e)=>t.root+t.sc[(e%7+7)%7]+12*Math.floor(e/7);function Dm(t,e){let n=Ge.ctx;if($e.sec){let s=$e.sec;s.gain.cancelScheduledValues(t),s.gain.setValueAtTime(s.gain.value,t),s.gain.linearRampToValueAtTime(0,t+e),setTimeout(()=>{try{s.disconnect()}catch{}},(e+9)*1e3)}let i=n.createGain();return i.gain.setValueAtTime(1e-4,t),i.gain.linearRampToValueAtTime(1,t+.2),i.connect(Ge.A.musicBus),$e.sec=i,i}function H2(t){return Si(1-(t-Im-4)/2.2,0,1)}function V2(t,e){let n=Ge.A,i=$e.cfg,s=$e.sec,r=i.bar,o=i.prog[$e.bar%i.prog.length],a=$e.eclipse?.5:1;De(n,s,t,{type:"triangle",f:fn(is(i,o)-12),dur:r*1.05,a:.5,r:r*.4,g:.085});let l=[is(i,o),is(i,o+4),is(i,o+2)+12];for(let h of l)Pa(n,s,t,{f:fn(h),dur:r*1.18,a:e?.45:Math.min(1.6,r*.3),r:r*.45,g:i.padG,cut:i.cut*a,vib:i.boss?0:4.5});e&&(Es(n,s,t,{f:fn(is(i,o)),dur:2.6,g:.11,bright:5}),Es(n,s,t+.03,{f:fn(is(i,o)-12),dur:3,g:.1,bright:4}),i.boss&&wt(n,s,t,{f:70,f2:30,dur:.9,g:.18,n:.6,nf:260})),i.choir&&$e.bar%(i.choir===2?2:4)===1&&Wi(n,s,t+r*.25,{f:[fn(is(i,o)+12),fn(is(i,o+4)+12)],dur:r*1.2,a:r*.35,r:r*.5,g:.05,vowel:i.key==="town"?"ah":"oo"});let c=i.motifs[$e.bar%i.motifs.length];if(c){let h=Math.floor($e.bar/i.motifs.length)%2,f=i.lead==="string"?12:24;for(let u=0;u<c.length;u++){let[m,x]=c[u];if(h&&u===c.length-1&&(x+=2),h&&u===1&&c.length>3)continue;let _=fn(is(i,o+x)+f-(i.lead==="pluck"?12:0)),g=t+m*r/8;i.lead==="pluck"?Es(n,s,g,{f:_,dur:2.2,g:.1}):i.lead==="bell"?(De(n,s,g,{f:_/2,dur:3,a:.004,g:.06}),De(n,s,g,{f:_*1.003,dur:1.4,a:.004,g:.025})):Pa(n,s,g,{f:_,dur:Math.max(1.2,r*.3),a:.25,r:.7,g:.045,cut:1500*a,dets:[-5,4],vib:5})}}}function W2(t,e){let n=Ge.A,i=$e.cfg,s=$e.sec,r=i.bar/8,o=$e.step,a=i.boss?[0,.6,.8,1][$e.phase]||.6:H2(e);if(a<.08)return;let l=fn(is(i,i.prog[$e.bar%i.prog.length])-12);for(let c=0;c<2;c++){let h=t+c*r*.5,f=o*2+c;f===0||f===6||f===8||f===14?wt(n,s,h,{f:78,f2:36,dur:.45,g:.17*a,n:.5,nf:260}):(f===3||f===10||f===12)&&wt(n,s,h,{f:128,f2:72,dur:.22,g:.09*a,n:.3,nf:500}),a>.45&&(f%2===0||i.boss&&$e.phase>=3)&&De(n,s,h,{type:"sawtooth",f:l,dur:Math.min(.22,r*.45),a:.004,g:.055*a,lp:520,lp2:200}),i.boss&&$e.phase>=2&&f%4===2&&Ne(n,s,h,{ft:"highpass",f:6e3,dur:.05,a:.001,g:.025*a})}}function G2(){let t=Ge.G;if(!t||!t.entities)return!1;if(t.boss&&t.boss.hp>0)return!0;for(let e of t.entities.values())if(e&&e.k==="m"&&e.el===3&&!(e.st&Ze.DEAD))return!0;return!1}function q2(){let t=Ge.A,e=Ge.ctx.currentTime;Ou=e,$e.bossSeen=!1,$e.phase=1;let n=Dm(e,.4),i=e+.15;De(t,n,i,{type:"triangle",f:fn(38),dur:9,a:.3,r:4,g:.09});for(let s of[50,57,62,66,69])Pa(t,n,i,{f:fn(s),dur:9,a:.9,r:4.5,g:.05,cut:1500,vib:4.5});Es(t,n,i,{f:fn(50),dur:3,g:.11,bright:5}),Es(t,n,i+.04,{f:fn(66),dur:3,g:.08,bright:5}),Wi(t,n,i+.5,{f:[fn(62),fn(66),fn(69)],dur:7.5,a:1.3,r:3,g:.07}),Ke("boss_win",{pri:1,delay:.8}),$e.holdUntil=e+7,$e.cfg=null}function X2(t,e){if(t-$e.scan>.25&&($e.scan=t,$e.bossSeen=t-Ou>12&&G2()),t<$e.holdUntil){$e.nextT=0;return}let n=Ge.G,i=Si((n&&n.zone)|0,0,4);i===4&&t-Ou<120&&(i=0);let s=$e.bossSeen?Em:z2[i];s!==$e.want&&($e.want=s,$e.wantT=t);let r=$e.cfg||s;$e.cfg&&s!==$e.cfg&&t-$e.wantT>=(n&&n.film?.15:s===Em?.3:1.5)&&(r=s,$e.step=0,$e.nextT=t+.08),$e.nextT<t+.02&&($e.nextT=t+.08,$e.step=0);let o=0;for(;$e.nextT<t+e&&o++<48;){if($e.step===0){let a=!1;r!==$e.cfg&&(a=!!$e.cfg,$e.cfg=r,$e.bar=0,Dm(t,1.4)),V2($e.nextT,a)}W2($e.nextT,t),$e.nextT+=$e.cfg.bar/8,$e.step=($e.step+1)%8,$e.step===0&&$e.bar++}}var Ac=0,Am=0,Rm=0;function Y2(){let t=Ge.A,e=Ge.ctx,n=e.currentTime+.03,i=e.createGain();i.gain.value=1,i.connect(t.musicBus),Vi(t,i,n,{f:146.8,dur:3,g:.13}),De(t,i,n,{f:73.4,dur:2.8,a:.02,g:.1});for(let[s,r]of[[50,.06],[57,.055],[62,.05],[64,.035]])Pa(t,i,n+.05,{f:fn(s),dur:2.9,a:1.9,r:.9,g:r,cut:1800,vib:4.5});Wi(t,i,n+.3,{f:[fn(62),fn(69)],dur:2.6,a:1.4,r:.9,g:.05})}function Rc(){if(!(Ge.kicked||!Ge.ctx||Ge.ctx.state!=="running")){Ge.kicked=!0,Ge.kickT=Ge.ctx.currentTime;try{Y2()}catch{}Um(!0)}}function Um(t){try{let e=Ge.ctx,n=Ge.A,i=Ge.G;if(!e||!n)return;if(e.state!=="running"){La();return}if(!Ge.kicked){Rc();return}if(km()&&t!==!0)return;let s=e.currentTime,r=Math.min(.3,s-Rm);Rm=s;let o=i&&i.settings||{},a=Si(o.sfx??.8,0,1),l=Si(o.music??.5,0,1);n.sfxVol.gain.setTargetAtTime(a,s,.05),n.ambVol.gain.setTargetAtTime(a*.9,s,.05),n.musicVol.gain.setTargetAtTime(l*1.5,s,.05),n.musicRev.gain.setTargetAtTime(.55*l,s,.05),n.ambRev.gain.setTargetAtTime(.35*a,s,.05),n.sfxRev.gain.setTargetAtTime((Ge.zoneRev??.12)*a,s,.2),B2(s),l>.001?X2(s,t===!0?9:1.2):$e.nextT=0;let c=i&&i.me;if(c&&i.joined!==!1){let h=!!i.dead||!!(c.st&Ze.DEAD);if(c.moving&&!h){if(Ac-=r,Ac<=0){Ac=.3;let m=i.zone|0;Ke(m===1?"step_grass":m===2?"step_mud":"step_stone",{g:.8+Math.random()*.3})}}else Ac=.08;let f=c.mhp||0,u=f>0?c.hp/f:1;!h&&u>0&&u<.35&&s>=Am&&(Ke("heart",{pri:1,g:.75+(.35-u)*1.2}),Am=s+.48+u/.35*.55)}}catch{}}function La(){try{if(!Ge.ctx)return;if(Ge.ctx.state==="running"){Rc();return}let t=Ge.ctx.resume();t&&t.then&&t.then(Rc,()=>{})}catch{}}function zu(t){if(Ge.started)return Ge;Ge.started=!0,Ge.G=t;try{let n=window.AudioContext||window.webkitAudioContext;if(!n)return Ge;let i=new n({latencyHint:"interactive"});Ge.ctx=i;let s=bm(i,{master:1.1});s.sfxBus.gain.value=1,s.sfxRev=i.createGain(),s.sfxRev.gain.value=.1,s.sfxBus.connect(s.sfxRev),s.sfxRev.connect(s.rev),Ge.A=s,La();for(let r of["pointerdown","mousedown","keydown","touchstart","click"])window.addEventListener(r,La,{capture:!0,passive:!0});document.addEventListener("visibilitychange",()=>{document.hidden||(La(),$e.nextT=0)}),i.onstatechange=()=>{try{Rc()}catch{}},Ir.lvl.gap=1.2,setInterval(Um,100),setInterval(La,250)}catch(n){return console.warn("audio init failed",n),Ge}let e=n=>(...i)=>{try{n(...i)}catch{}};return t.on("ev",L2),t.on("localcast",e(n=>P2(n))),t.on("dead",e(()=>Lm())),t.on("alive",e(()=>Ke("rez",{pri:1,g:.7}))),t.on("levelup",e(()=>{Ge.lvlT=performance.now(),Ke("lvl",{pri:1})})),t.on("sys",e((n,i)=>{i==="warn"?Ke("ui_error",{}):i==="quest"?Ke("quest",{pri:1}):i==="party"&&Ke("ui_notify",{})})),t.on("uisound",e(n=>{n!=="heartbeat"&&Ke(U2[n]||"ui_"+n,{pri:1})})),t.on("pinv",e(()=>Ke("ui_notify",{}))),t.on("treq",e(()=>Ke("ui_notify",{}))),t.on("chat",e(n=>{n&&n.ch==="w"?Ke("ui_notify",{}):Ke("ui_chat",{})})),t.on("cd",e(n=>{n==="flask"&&Ke("flask",{pri:1})})),typeof window<"u"&&(window.__audio=Ge),Ge}var Nm=new Set;function Gi(t,e){try{return e()}catch(n){Nm.has(t)||(Nm.add(t),console.error("["+t+"]",n))}}function Fm(){let t=document.getElementById("game"),e=new URLSearchParams(location.search);ei.film=e.has("film")&&e.get("film")!=="0";let n=(location.protocol==="https:"?"wss://":"ws://")+location.host+"/ws",i=Ba(ei,{url:n});Gi("initRender",()=>hu(t,ei)),Gi("initAudio",()=>zu(ei)),Gi("initUI",()=>Iu(ei));let s={screenToWorld:(c,h)=>sc(c,h),pickEntity:(c,h)=>rc(c,h),uiHit:c=>wc?wc(c):!1},r=null,o=null;ei.film?o=Gi("startFilm",()=>dd(ei,i,{url:n,render:uu,ui:Lu,audio:Hu})):r=Gi("initInput",()=>fd(ei,t,s)),window.addEventListener("resize",()=>Gi("resize",()=>Ao&&Ao())),i.connect();let a=performance.now()/1e3;function l(){requestAnimationFrame(l);let c=performance.now()/1e3,h=c-a;a=c,h>.25&&(h=.25),h<0&&(h=0),ei.now=c,ei.dt=h,Gi("net",()=>i.frame(c)),o&&Gi("film",()=>o.update(c,h)),r&&Gi("input",()=>r.update(c)),Gi("render",()=>fu(h)),Gi("ui",()=>Pu(h))}requestAnimationFrame(l),window.LH={G:ei,net:i,film:o,input:r,render:{screenToWorld:sc,worldToScreen:ga,pickEntity:rc}}}document.readyState==="loading"?document.addEventListener("DOMContentLoaded",Fm):Fm();
