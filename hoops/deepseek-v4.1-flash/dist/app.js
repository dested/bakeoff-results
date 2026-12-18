var Th=0,ic=1,Eh=2;var ts=1,wh=2,Gs=3,Gn=0,ai=1,yi=2,Sn=0,Vn=1,Di=2,nc=3,sc=4,Ah=5;var es=100,Rh=101,Ch=102,Ph=103,Ih=104,Lh=200,Dh=201,Nh=202,Oh=203,rc=204,ac=205,Uh=206,Fh=207,kh=208,Bh=209,zh=210,Hh=211,Gh=212,Vh=213,Wh=214,La=0,Da=1,Na=2,ws=3,Oa=4,Ua=5,Fa=6,ka=7,oc=0,qh=1,Xh=2,sn=0,Rr=1,Cr=2,Pr=3,is=4,Ir=5,Lr=6,Dr=7;var lc=300,ns=301,Vs=302,co=303,ho=304,As=1e3,Ii=1001,Ba=1002,ni=1003,Yh=1004;var Nr=1005;var gi=1006,uo=1007;var Tn=1008;var Ei=1009,cc=1010,hc=1011,Ws=1012,fo=1013,Yi=1014,$i=1015,Je=1016,po=1017,mo=1018,ss=1020,uc=35902,dc=35899,fc=1021,pc=1022,Zi=1023,xn=1026,En=1027,mc=1028,go=1029,Wn=1030,xo=1031;var _o=1033,Or=33776,Ur=33777,Fr=33778,kr=33779,yo=35840,vo=35841,bo=35842,Mo=35843,So=36196,To=37492,Eo=37496,wo=37488,Ao=37489,Br=37490,Ro=37491,Co=37808,Po=37809,Io=37810,Lo=37811,Do=37812,No=37813,Oo=37814,Uo=37815,Fo=37816,ko=37817,Bo=37818,zo=37819,Ho=37820,Go=37821,Vo=36492,Wo=36494,qo=36495,Xo=36283,Yo=36284,zr=36285,$o=36286;var ar=2300,za=2301,Pa=2302,Yl=2303,$l=2400,Zl=2401,Kl=2402;var $h=3200;var Zo=0,Zh=1,wn="",We="srgb",or="srgb-linear",lr="linear",ve="srgb";var Ia=7680;var Kh=519,Jh=512,jh=513,Qh=514,gc=515,tu=516,eu=517,xc=518,_c=519,yc=35044;var vc="300 es",ki=2e3,Rs=2001;function Pd(s){for(let t=s.length-1;t>=0;--t)if(s[t]>=65535)return!0;return!1}function Id(s){return ArrayBuffer.isView(s)&&!(s instanceof DataView)}function cr(s){return document.createElementNS("http://www.w3.org/1999/xhtml",s)}function iu(){let s=cr("canvas");return s.style.display="block",s}var Xc={},Cs=null;function hr(...s){let t="THREE."+s.shift();Cs?Cs("log",t,...s):console.log(t,...s)}function nu(s){let t=s[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=s[1];e&&e.isStackTrace?s[0]+=" "+e.getLocation():s[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return s}function te(...s){s=nu(s);let t="THREE."+s.shift();if(Cs)Cs("warn",t,...s);else{let e=s[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...s)}}function ie(...s){s=nu(s);let t="THREE."+s.shift();if(Cs)Cs("error",t,...s);else{let e=s[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...s)}}function jn(...s){let t=s.join(" ");t in Xc||(Xc[t]=!0,te(...s))}function su(s,t,e){return new Promise(function(i,n){function r(){switch(s.clientWaitSync(t,s.SYNC_FLUSH_COMMANDS_BIT,0)){case s.WAIT_FAILED:n();break;case s.TIMEOUT_EXPIRED:setTimeout(r,e);break;default:i()}}setTimeout(r,e)})}var ru={[La]:La,[Na]:Fa,[Oa]:Oa,[ws]:Ua,[Da]:Da,[Fa]:Na,[ka]:ka,[Ua]:ws},tn=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[t]===void 0&&(i[t]=[]),i[t].indexOf(e)===-1&&i[t].push(e)}hasEventListener(t,e){let i=this._listeners;return i===void 0?!1:i[t]!==void 0&&i[t].indexOf(e)!==-1}removeEventListener(t,e){let i=this._listeners;if(i===void 0)return;let n=i[t];if(n!==void 0){let r=n.indexOf(e);r!==-1&&n.splice(r,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let i=e[t.type];if(i!==void 0){t.target=this;let n=i.slice(0);for(let r=0,a=n.length;r<a;r++)n[r].call(this,t);t.target=null}}},ci=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Sl=Math.PI/180,Ha=180/Math.PI;function rs(){let s=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(ci[s&255]+ci[s>>8&255]+ci[s>>16&255]+ci[s>>24&255]+"-"+ci[t&255]+ci[t>>8&255]+"-"+ci[t>>16&15|64]+ci[t>>24&255]+"-"+ci[e&63|128]+ci[e>>8&255]+"-"+ci[e>>16&255]+ci[e>>24&255]+ci[i&255]+ci[i>>8&255]+ci[i>>16&255]+ci[i>>24&255]).toLowerCase()}function xe(s,t,e){return Math.max(t,Math.min(e,s))}function Ld(s,t){return(s%t+t)%t}function Tl(s,t,e){return(1-e)*s+e*t}function au(s){return Math.pow(2,Math.floor(Math.log(s)/Math.LN2))}function Ko(s){switch(s.constructor){case Uint32Array:return 4294967295;case Uint16Array:return 65535;case Uint8Array:case Uint8ClampedArray:return 255;case Int32Array:return 2147483647;case Int16Array:return 32767;case Int8Array:return 127;default:return}}function ou(s,t){if(t.constructor===Float32Array)return s;let e=Ko(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.max(s/e,-1)}function lu(s,t){if(t.constructor===Float32Array)return s;let e=Ko(t);if(e===void 0)throw new Error("THREE.MathUtils: Invalid component type.");return Math.round(s*e)}var Wt=class{static{this.prototype.isVector2=!0}constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,i=this.y,n=t.elements;return this.x=n[0]*e+n[3]*i+n[6],this.y=n[1]*e+n[4]*i+n[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=xe(this.x,t.x,e.x),this.y=xe(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=xe(this.x,t,e),this.y=xe(this.y,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(xe(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(xe(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y;return e*e+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let i=Math.cos(e),n=Math.sin(e),r=this.x-t.x,a=this.y-t.y;return this.x=r*i-a*n+t.x,this.y=r*n+a*i+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},en=class{constructor(t=0,e=0,i=0,n=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=i,this._w=n}static slerpFlat(t,e,i,n,r,a,o){let l=i[n+0],c=i[n+1],h=i[n+2],d=i[n+3],u=r[a+0],f=r[a+1],p=r[a+2],g=r[a+3];if(d!==g||l!==u||c!==f||h!==p){let m=l*u+c*f+h*p+d*g;m<0&&(u=-u,f=-f,p=-p,g=-g,m=-m);let x=1-o;if(m<.9995){let y=Math.acos(m),A=Math.sin(y);x=Math.sin(x*y)/A,o=Math.sin(o*y)/A,l=l*x+u*o,c=c*x+f*o,h=h*x+p*o,d=d*x+g*o}else{l=l*x+u*o,c=c*x+f*o,h=h*x+p*o,d=d*x+g*o;let y=1/Math.sqrt(l*l+c*c+h*h+d*d);l*=y,c*=y,h*=y,d*=y}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=d}static multiplyQuaternionsFlat(t,e,i,n,r,a){let o=i[n],l=i[n+1],c=i[n+2],h=i[n+3],d=r[a],u=r[a+1],f=r[a+2],p=r[a+3];return t[e]=o*p+h*d+l*f-c*u,t[e+1]=l*p+h*u+c*d-o*f,t[e+2]=c*p+h*f+o*u-l*d,t[e+3]=h*p-o*d-l*u-c*f,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,i,n){return this._x=t,this._y=e,this._z=i,this._w=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let i=t._x,n=t._y,r=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(i/2),h=o(n/2),d=o(r/2),u=l(i/2),f=l(n/2),p=l(r/2);switch(a){case"XYZ":this._x=u*h*d+c*f*p,this._y=c*f*d-u*h*p,this._z=c*h*p+u*f*d,this._w=c*h*d-u*f*p;break;case"YXZ":this._x=u*h*d+c*f*p,this._y=c*f*d-u*h*p,this._z=c*h*p-u*f*d,this._w=c*h*d+u*f*p;break;case"ZXY":this._x=u*h*d-c*f*p,this._y=c*f*d+u*h*p,this._z=c*h*p+u*f*d,this._w=c*h*d-u*f*p;break;case"ZYX":this._x=u*h*d-c*f*p,this._y=c*f*d+u*h*p,this._z=c*h*p-u*f*d,this._w=c*h*d+u*f*p;break;case"YZX":this._x=u*h*d+c*f*p,this._y=c*f*d+u*h*p,this._z=c*h*p-u*f*d,this._w=c*h*d-u*f*p;break;case"XZY":this._x=u*h*d-c*f*p,this._y=c*f*d-u*h*p,this._z=c*h*p+u*f*d,this._w=c*h*d+u*f*p;break;default:te("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let i=e/2,n=Math.sin(i);return this._x=t.x*n,this._y=t.y*n,this._z=t.z*n,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,i=e[0],n=e[4],r=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],d=e[10],u=i+o+d;if(u>0){let f=.5/Math.sqrt(u+1);this._w=.25/f,this._x=(h-l)*f,this._y=(r-c)*f,this._z=(a-n)*f}else if(i>o&&i>d){let f=2*Math.sqrt(1+i-o-d);this._w=(h-l)/f,this._x=.25*f,this._y=(n+a)/f,this._z=(r+c)/f}else if(o>d){let f=2*Math.sqrt(1+o-i-d);this._w=(r-c)/f,this._x=(n+a)/f,this._y=.25*f,this._z=(l+h)/f}else{let f=2*Math.sqrt(1+d-i-o);this._w=(a-n)/f,this._x=(r+c)/f,this._y=(l+h)/f,this._z=.25*f}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let i=t.dot(e)+1;return i<1e-8?(i=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=i):(this._x=0,this._y=-t.z,this._z=t.y,this._w=i)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=i),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(xe(this.dot(t),-1,1)))}rotateTowards(t,e){let i=this.angleTo(t);if(i===0)return this;let n=Math.min(1,e/i);return this.slerp(t,n),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let i=t._x,n=t._y,r=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=i*h+a*o+n*c-r*l,this._y=n*h+a*l+r*o-i*c,this._z=r*h+a*c+i*l-n*o,this._w=a*h-i*o-n*l-r*c,this._onChangeCallback(),this}slerp(t,e){let i=t._x,n=t._y,r=t._z,a=t._w,o=this.dot(t);o<0&&(i=-i,n=-n,r=-r,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+i*e,this._y=this._y*l+n*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+i*e,this._y=this._y*l+n*e,this._z=this._z*l+r*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,i){return this.copy(t).slerp(e,i)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),i=Math.random(),n=Math.sqrt(1-i),r=Math.sqrt(i);return this.set(n*Math.sin(t),n*Math.cos(t),r*Math.sin(e),r*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},H=class{static{this.prototype.isVector3=!0}constructor(t=0,e=0,i=0){this.x=t,this.y=e,this.z=i}set(t,e,i){return i===void 0&&(i=this.z),this.x=t,this.y=e,this.z=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(Yc.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(Yc.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,i=this.y,n=this.z,r=t.elements;return this.x=r[0]*e+r[3]*i+r[6]*n,this.y=r[1]*e+r[4]*i+r[7]*n,this.z=r[2]*e+r[5]*i+r[8]*n,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,r=t.elements,a=1/(r[3]*e+r[7]*i+r[11]*n+r[15]);return this.x=(r[0]*e+r[4]*i+r[8]*n+r[12])*a,this.y=(r[1]*e+r[5]*i+r[9]*n+r[13])*a,this.z=(r[2]*e+r[6]*i+r[10]*n+r[14])*a,this}applyQuaternion(t){let e=this.x,i=this.y,n=this.z,r=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*n-o*i),h=2*(o*e-r*n),d=2*(r*i-a*e);return this.x=e+l*c+a*d-o*h,this.y=i+l*h+o*c-r*d,this.z=n+l*d+r*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,i=this.y,n=this.z,r=t.elements;return this.x=r[0]*e+r[4]*i+r[8]*n,this.y=r[1]*e+r[5]*i+r[9]*n,this.z=r[2]*e+r[6]*i+r[10]*n,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=xe(this.x,t.x,e.x),this.y=xe(this.y,t.y,e.y),this.z=xe(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=xe(this.x,t,e),this.y=xe(this.y,t,e),this.z=xe(this.z,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(xe(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let i=t.x,n=t.y,r=t.z,a=e.x,o=e.y,l=e.z;return this.x=n*l-r*o,this.y=r*a-i*l,this.z=i*o-n*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let i=t.dot(this)/e;return this.copy(t).multiplyScalar(i)}projectOnPlane(t){return El.copy(this).projectOnVector(t),this.sub(El)}reflect(t){return this.sub(El.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(xe(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y,n=this.z-t.z;return e*e+i*i+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,i){let n=Math.sin(e)*t;return this.x=n*Math.sin(i),this.y=Math.cos(e)*t,this.z=n*Math.cos(i),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,i){return this.x=t*Math.sin(e),this.y=i,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),i=this.setFromMatrixColumn(t,1).length(),n=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=i,this.z=n,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,i=Math.sqrt(1-e*e);return this.x=i*Math.cos(t),this.y=e,this.z=i*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},El=new H,Yc=new en,re=class{static{this.prototype.isMatrix3=!0}constructor(t,e,i,n,r,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,i,n,r,a,o,l,c)}set(t,e,i,n,r,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=n,h[2]=o,h[3]=e,h[4]=r,h[5]=l,h[6]=i,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],this}extractBasis(t,e,i){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,r=this.elements,a=i[0],o=i[3],l=i[6],c=i[1],h=i[4],d=i[7],u=i[2],f=i[5],p=i[8],g=n[0],m=n[3],x=n[6],y=n[1],A=n[4],b=n[7],w=n[2],E=n[5],_=n[8];return r[0]=a*g+o*y+l*w,r[3]=a*m+o*A+l*E,r[6]=a*x+o*b+l*_,r[1]=c*g+h*y+d*w,r[4]=c*m+h*A+d*E,r[7]=c*x+h*b+d*_,r[2]=u*g+f*y+p*w,r[5]=u*m+f*A+p*E,r[8]=u*x+f*b+p*_,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[1],n=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-i*r*h+i*o*l+n*r*c-n*a*l}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],d=h*a-o*c,u=o*l-h*r,f=c*r-a*l,p=e*d+i*u+n*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let g=1/p;return t[0]=d*g,t[1]=(n*c-h*i)*g,t[2]=(o*i-n*a)*g,t[3]=u*g,t[4]=(h*e-n*l)*g,t[5]=(n*r-o*e)*g,t[6]=f*g,t[7]=(i*l-c*e)*g,t[8]=(a*e-i*r)*g,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,i,n,r,a,o){let l=Math.cos(r),c=Math.sin(r);return this.set(i*l,i*c,-i*(l*a+c*o)+a+t,-n*c,n*l,-n*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return jn("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(wl.makeScale(t,e)),this}rotate(t){return jn("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(wl.makeRotation(-t)),this}translate(t,e){return jn("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(wl.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,i,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<9;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<9;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t}clone(){return new this.constructor().fromArray(this.elements)}},wl=new re,$c=new re().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Zc=new re().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Dd(){let s={enabled:!0,workingColorSpace:or,spaces:{},convert:function(n,r,a){return this.enabled===!1||r===a||!r||!a||(this.spaces[r].transfer===ve&&(n.r=gn(n.r),n.g=gn(n.g),n.b=gn(n.b)),this.spaces[r].primaries!==this.spaces[a].primaries&&(n.applyMatrix3(this.spaces[r].toXYZ),n.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===ve&&(n.r=Es(n.r),n.g=Es(n.g),n.b=Es(n.b))),n},workingToColorSpace:function(n,r){return this.convert(n,this.workingColorSpace,r)},colorSpaceToWorking:function(n,r){return this.convert(n,r,this.workingColorSpace)},getPrimaries:function(n){return this.spaces[n].primaries},getTransfer:function(n){return n===wn?lr:this.spaces[n].transfer},getToneMappingMode:function(n){return this.spaces[n].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(n,r=this.workingColorSpace){return n.fromArray(this.spaces[r].luminanceCoefficients)},define:function(n){Object.assign(this.spaces,n)},_getMatrix:function(n,r,a){return n.copy(this.spaces[a].fromXYZ).multiply(this.spaces[r].toXYZ)},_getDrawingBufferColorSpace:function(n){return this.spaces[n].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(n=this.workingColorSpace){return this.spaces[n].workingColorSpaceConfig.unpackColorSpace}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],i=[.3127,.329];return s.define({[or]:{primaries:t,whitePoint:i,transfer:lr,toXYZ:$c,fromXYZ:Zc,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:We},outputColorSpaceConfig:{drawingBufferColorSpace:We}},[We]:{primaries:t,whitePoint:i,transfer:ve,toXYZ:$c,fromXYZ:Zc,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:We}}}),s}var pe=Dd();function gn(s){return s<.04045?s*.0773993808:Math.pow(s*.9478672986+.0521327014,2.4)}function Es(s){return s<.0031308?s*12.92:1.055*Math.pow(s,.41666)-.055}var ls,Ga=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let i;if(t instanceof HTMLCanvasElement)i=t;else{ls===void 0&&(ls=cr("canvas")),ls.width=t.width,ls.height=t.height;let n=ls.getContext("2d");t instanceof ImageData?n.putImageData(t,0,0):n.drawImage(t,0,0,t.width,t.height),i=ls}return i.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=cr("canvas");e.width=t.width,e.height=t.height;let i=e.getContext("2d");i.drawImage(t,0,0,t.width,t.height);let n=i.getImageData(0,0,t.width,t.height),r=n.data;for(let a=0;a<r.length;a++)r[a]=gn(r[a]/255)*255;return i.putImageData(n,0,0),e}else if(t.data){let e=t.data.slice(0);for(let i=0;i<e.length;i++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[i]=Math.floor(gn(e[i]/255)*255):e[i]=gn(e[i]);return{data:e,width:t.width,height:t.height}}else return te("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Nd=0,Ps=class{constructor(t=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Nd++}),this.uuid=rs(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width||0,e.height||0,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let i={uuid:this.uuid,url:""},n=this.data;if(n!==null){let r;if(Array.isArray(n)){r=[];for(let a=0,o=n.length;a<o;a++)n[a].isDataTexture?r.push(Al(n[a].image)):r.push(Al(n[a]))}else r=Al(n);i.url=r}return e||(t.images[this.uuid]=i),i}};function Al(s){return typeof HTMLImageElement<"u"&&s instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&s instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&s instanceof ImageBitmap?Ga.getDataURL(s):s.data?{data:Array.from(s.data),width:s.width,height:s.height,type:s.data.constructor.name}:(te("Texture: Unable to serialize Texture."),{})}var Od=0,Rl=new H,xi=class s extends tn{constructor(t=s.DEFAULT_IMAGE,e=s.DEFAULT_MAPPING,i=Ii,n=Ii,r=gi,a=Tn,o=Zi,l=Ei,c=s.DEFAULT_ANISOTROPY,h=wn){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Od++}),this.uuid=rs(),this.name="",this.source=new Ps(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=i,this.wrapT=n,this.magFilter=r,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new Wt(0,0),this.repeat=new Wt(1,1),this.center=new Wt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new re,this.generateMipmaps=!0,this.mipmapsAutoUpdate=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.isPMREMTexture=!1,this.normalized=!1}get width(){return this.source.getSize(Rl).x}get height(){return this.source.getSize(Rl).y}get depth(){return this.source.getSize(Rl).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.mipmapsAutoUpdate=t.mipmapsAutoUpdate,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isPMREMTexture=t.isPMREMTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let i=t[e];if(i===void 0){te(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let n=this[e];if(n===void 0){te(`Texture.setValues(): property '${e}' does not exist.`);continue}n&&i&&n.isVector2&&i.isVector2||n&&i&&n.isVector3&&i.isVector3||n&&i&&n.isMatrix3&&i.isMatrix3?n.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,mipmapsAutoUpdate:this.mipmapsAutoUpdate,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),e||(t.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==lc)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case As:t.x=t.x-Math.floor(t.x);break;case Ii:t.x=t.x<0?0:1;break;case Ba:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case As:t.y=t.y-Math.floor(t.y);break;case Ii:t.y=t.y<0?0:1;break;case Ba:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};xi.DEFAULT_IMAGE=null;xi.DEFAULT_MAPPING=lc;xi.DEFAULT_ANISOTROPY=1;var Be=class{static{this.prototype.isVector4=!0}constructor(t=0,e=0,i=0,n=1){this.x=t,this.y=e,this.z=i,this.w=n}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,i,n){return this.x=t,this.y=e,this.z=i,this.w=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,r=this.w,a=t.elements;return this.x=a[0]*e+a[4]*i+a[8]*n+a[12]*r,this.y=a[1]*e+a[5]*i+a[9]*n+a[13]*r,this.z=a[2]*e+a[6]*i+a[10]*n+a[14]*r,this.w=a[3]*e+a[7]*i+a[11]*n+a[15]*r,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);let e=Math.sqrt(1-t.w*t.w);return e<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/e,this.y=t.y/e,this.z=t.z/e),this}setAxisAngleFromRotationMatrix(t){let e,i,n,r,l=t.elements,c=l[0],h=l[4],d=l[8],u=l[1],f=l[5],p=l[9],g=l[2],m=l[6],x=l[10];if(Math.abs(h-u)<.01&&Math.abs(d-g)<.01&&Math.abs(p-m)<.01){if(Math.abs(h+u)<.1&&Math.abs(d+g)<.1&&Math.abs(p+m)<.1&&Math.abs(c+f+x-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let A=(c+1)/2,b=(f+1)/2,w=(x+1)/2,E=(h+u)/4,_=(d+g)/4,S=(p+m)/4;return A>b&&A>w?A<.01?(i=0,n=.707106781,r=.707106781):(i=Math.sqrt(A),n=E/i,r=_/i):b>w?b<.01?(i=.707106781,n=0,r=.707106781):(n=Math.sqrt(b),i=E/n,r=S/n):w<.01?(i=.707106781,n=.707106781,r=0):(r=Math.sqrt(w),i=_/r,n=S/r),this.set(i,n,r,e),this}let y=Math.sqrt((m-p)*(m-p)+(d-g)*(d-g)+(u-h)*(u-h));return Math.abs(y)<.001&&(y=1),this.x=(m-p)/y,this.y=(d-g)/y,this.z=(u-h)/y,this.w=Math.acos((c+f+x-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=xe(this.x,t.x,e.x),this.y=xe(this.y,t.y,e.y),this.z=xe(this.z,t.z,e.z),this.w=xe(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=xe(this.x,t,e),this.y=xe(this.y,t,e),this.z=xe(this.z,t,e),this.w=xe(this.w,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(xe(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this.w=t.w+(e.w-t.w)*i,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},Va=class extends tn{constructor(t=1,e=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:gi,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=i.depth,this.scissor=new Be(0,0,t,e),this.scissorTest=!1,this.viewport=new Be(0,0,t,e),this.textures=[];let n=i.count;for(let r=0;r<n;r++)this.textures[r]=new xi({width:t,height:e,depth:i.depth}),this.textures[r].isRenderTargetTexture=!0,this.textures[r].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveColorBuffer=i.resolveColorBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this.storeMultisampledColorBuffer=i.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=i.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=i.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:gi,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.mipmapsAutoUpdate!==void 0&&(e.mipmapsAutoUpdate=t.mipmapsAutoUpdate),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),t!==null&&t.renderTarget===null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,i=1){if(this.width!==t||this.height!==e||this.depth!==i){this.width=t,this.height=e,this.depth=i;for(let n=0,r=this.textures.length;n<r;n++)this.textures[n].image.width=t,this.textures[n].image.height=e,this.textures[n].image.depth=i,this.textures[n].isData3DTexture!==!0&&(this.textures[n].isArrayTexture=this.textures[n].image.depth>1);this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,i=t.textures.length;e<i;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let n=Object.assign({},t.textures[e].image);this.textures[e].source=new Ps(n)}if(this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveColorBuffer=t.resolveColorBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,this.storeMultisampledColorBuffer=t.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=t.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=t.storeMultisampledStencilBuffer,t.depthTexture!==null)if(t.depthTexture.renderTarget===t){let e=t.depthTexture.clone();e.renderTarget=null,this.depthTexture=e}else this.depthTexture=t.depthTexture;else this.depthTexture=null;return this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},qe=class extends Va{constructor(t=1,e=1,i={}){super(t,e,i),this.isWebGLRenderTarget=!0}},ur=class extends xi{constructor(t=null,e=1,i=1,n=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:i,depth:n},this.magFilter=ni,this.minFilter=ni,this.wrapR=Ii,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}};var Wa=class extends xi{constructor(t=null,e=1,i=1,n=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:i,depth:n},this.magFilter=ni,this.minFilter=ni,this.wrapR=Ii,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(t){return super.copy(t),this.wrapR=t.wrapR,this}};var Ie=class s{static{this.prototype.isMatrix4=!0}constructor(t,e,i,n,r,a,o,l,c,h,d,u,f,p,g,m){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,i,n,r,a,o,l,c,h,d,u,f,p,g,m)}set(t,e,i,n,r,a,o,l,c,h,d,u,f,p,g,m){let x=this.elements;return x[0]=t,x[4]=e,x[8]=i,x[12]=n,x[1]=r,x[5]=a,x[9]=o,x[13]=l,x[2]=c,x[6]=h,x[10]=d,x[14]=u,x[3]=f,x[7]=p,x[11]=g,x[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new s().fromArray(this.elements)}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],e[9]=i[9],e[10]=i[10],e[11]=i[11],e[12]=i[12],e[13]=i[13],e[14]=i[14],e[15]=i[15],this}copyPosition(t){let e=this.elements,i=t.elements;return e[12]=i[12],e[13]=i[13],e[14]=i[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,i){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),i.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(t,e,i){return this.set(t.x,e.x,i.x,0,t.y,e.y,i.y,0,t.z,e.z,i.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,i=t.elements,n=1/cs.setFromMatrixColumn(t,0).length(),r=1/cs.setFromMatrixColumn(t,1).length(),a=1/cs.setFromMatrixColumn(t,2).length();return e[0]=i[0]*n,e[1]=i[1]*n,e[2]=i[2]*n,e[3]=0,e[4]=i[4]*r,e[5]=i[5]*r,e[6]=i[6]*r,e[7]=0,e[8]=i[8]*a,e[9]=i[9]*a,e[10]=i[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,i=t.x,n=t.y,r=t.z,a=Math.cos(i),o=Math.sin(i),l=Math.cos(n),c=Math.sin(n),h=Math.cos(r),d=Math.sin(r);if(t.order==="XYZ"){let u=a*h,f=a*d,p=o*h,g=o*d;e[0]=l*h,e[4]=-l*d,e[8]=c,e[1]=f+p*c,e[5]=u-g*c,e[9]=-o*l,e[2]=g-u*c,e[6]=p+f*c,e[10]=a*l}else if(t.order==="YXZ"){let u=l*h,f=l*d,p=c*h,g=c*d;e[0]=u+g*o,e[4]=p*o-f,e[8]=a*c,e[1]=a*d,e[5]=a*h,e[9]=-o,e[2]=f*o-p,e[6]=g+u*o,e[10]=a*l}else if(t.order==="ZXY"){let u=l*h,f=l*d,p=c*h,g=c*d;e[0]=u-g*o,e[4]=-a*d,e[8]=p+f*o,e[1]=f+p*o,e[5]=a*h,e[9]=g-u*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let u=a*h,f=a*d,p=o*h,g=o*d;e[0]=l*h,e[4]=p*c-f,e[8]=u*c+g,e[1]=l*d,e[5]=g*c+u,e[9]=f*c-p,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let u=a*l,f=a*c,p=o*l,g=o*c;e[0]=l*h,e[4]=g-u*d,e[8]=p*d+f,e[1]=d,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=f*d+p,e[10]=u-g*d}else if(t.order==="XZY"){let u=a*l,f=a*c,p=o*l,g=o*c;e[0]=l*h,e[4]=-d,e[8]=c*h,e[1]=u*d+g,e[5]=a*h,e[9]=f*d-p,e[2]=p*d-f,e[6]=o*h,e[10]=g*d+u}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(Ud,t,Fd)}lookAt(t,e,i){let n=this.elements;return Ci.subVectors(t,e),Ci.lengthSq()===0&&(Ci.z=1),Ci.normalize(),In.crossVectors(i,Ci),In.lengthSq()===0&&(Math.abs(i.z)===1?Ci.x+=1e-4:Ci.z+=1e-4,Ci.normalize(),In.crossVectors(i,Ci)),In.normalize(),na.crossVectors(Ci,In),n[0]=In.x,n[4]=na.x,n[8]=Ci.x,n[1]=In.y,n[5]=na.y,n[9]=Ci.y,n[2]=In.z,n[6]=na.z,n[10]=Ci.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,r=this.elements,a=i[0],o=i[4],l=i[8],c=i[12],h=i[1],d=i[5],u=i[9],f=i[13],p=i[2],g=i[6],m=i[10],x=i[14],y=i[3],A=i[7],b=i[11],w=i[15],E=n[0],_=n[4],S=n[8],L=n[12],I=n[1],C=n[5],R=n[9],k=n[13],N=n[2],X=n[6],z=n[10],q=n[14],rt=n[3],$=n[7],et=n[11],Z=n[15];return r[0]=a*E+o*I+l*N+c*rt,r[4]=a*_+o*C+l*X+c*$,r[8]=a*S+o*R+l*z+c*et,r[12]=a*L+o*k+l*q+c*Z,r[1]=h*E+d*I+u*N+f*rt,r[5]=h*_+d*C+u*X+f*$,r[9]=h*S+d*R+u*z+f*et,r[13]=h*L+d*k+u*q+f*Z,r[2]=p*E+g*I+m*N+x*rt,r[6]=p*_+g*C+m*X+x*$,r[10]=p*S+g*R+m*z+x*et,r[14]=p*L+g*k+m*q+x*Z,r[3]=y*E+A*I+b*N+w*rt,r[7]=y*_+A*C+b*X+w*$,r[11]=y*S+A*R+b*z+w*et,r[15]=y*L+A*k+b*q+w*Z,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[4],n=t[8],r=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],d=t[6],u=t[10],f=t[14],p=t[3],g=t[7],m=t[11],x=t[15],y=l*f-c*u,A=o*f-c*d,b=o*u-l*d,w=a*f-c*h,E=a*u-l*h,_=a*d-o*h;return e*(g*y-m*A+x*b)-i*(p*y-m*w+x*E)+n*(p*A-g*w+x*_)-r*(p*b-g*E+m*_)}determinantAffine(){let t=this.elements,e=t[0],i=t[4],n=t[8],r=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-i*(r*h-o*l)+n*(r*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,i){let n=this.elements;return t.isVector3?(n[12]=t.x,n[13]=t.y,n[14]=t.z):(n[12]=t,n[13]=e,n[14]=i),this}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],r=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],d=t[9],u=t[10],f=t[11],p=t[12],g=t[13],m=t[14],x=t[15],y=e*o-i*a,A=e*l-n*a,b=e*c-r*a,w=i*l-n*o,E=i*c-r*o,_=n*c-r*l,S=h*g-d*p,L=h*m-u*p,I=h*x-f*p,C=d*m-u*g,R=d*x-f*g,k=u*x-f*m,N=y*k-A*R+b*C+w*I-E*L+_*S;if(N===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let X=1/N;return t[0]=(o*k-l*R+c*C)*X,t[1]=(n*R-i*k-r*C)*X,t[2]=(g*_-m*E+x*w)*X,t[3]=(u*E-d*_-f*w)*X,t[4]=(l*I-a*k-c*L)*X,t[5]=(e*k-n*I+r*L)*X,t[6]=(m*b-p*_-x*A)*X,t[7]=(h*_-u*b+f*A)*X,t[8]=(a*R-o*I+c*S)*X,t[9]=(i*I-e*R-r*S)*X,t[10]=(p*E-g*b+x*y)*X,t[11]=(d*b-h*E-f*y)*X,t[12]=(o*L-a*C-l*S)*X,t[13]=(e*C-i*L+n*S)*X,t[14]=(g*A-p*w-m*y)*X,t[15]=(h*w-d*A+u*y)*X,this}scale(t){let e=this.elements,i=t.x,n=t.y,r=t.z;return e[0]*=i,e[4]*=n,e[8]*=r,e[1]*=i,e[5]*=n,e[9]*=r,e[2]*=i,e[6]*=n,e[10]*=r,e[3]*=i,e[7]*=n,e[11]*=r,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],i=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],n=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,i,n))}makeTranslation(t,e,i){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,i,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),i=Math.sin(t);return this.set(1,0,0,0,0,e,-i,0,0,i,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,0,i,0,0,1,0,0,-i,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,0,i,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let i=Math.cos(e),n=Math.sin(e),r=1-i,a=t.x,o=t.y,l=t.z,c=r*a,h=r*o;return this.set(c*a+i,c*o-n*l,c*l+n*o,0,c*o+n*l,h*o+i,h*l-n*a,0,c*l-n*o,h*l+n*a,r*l*l+i,0,0,0,0,1),this}makeScale(t,e,i){return this.set(t,0,0,0,0,e,0,0,0,0,i,0,0,0,0,1),this}makeShear(t,e,i,n,r,a){return this.set(1,i,r,0,t,1,a,0,e,n,1,0,0,0,0,1),this}compose(t,e,i){let n=this.elements,r=e._x,a=e._y,o=e._z,l=e._w,c=r+r,h=a+a,d=o+o,u=r*c,f=r*h,p=r*d,g=a*h,m=a*d,x=o*d,y=l*c,A=l*h,b=l*d,w=i.x,E=i.y,_=i.z;return n[0]=(1-(g+x))*w,n[1]=(f+b)*w,n[2]=(p-A)*w,n[3]=0,n[4]=(f-b)*E,n[5]=(1-(u+x))*E,n[6]=(m+y)*E,n[7]=0,n[8]=(p+A)*_,n[9]=(m-y)*_,n[10]=(1-(u+g))*_,n[11]=0,n[12]=t.x,n[13]=t.y,n[14]=t.z,n[15]=1,this}decompose(t,e,i){let n=this.elements;t.x=n[12],t.y=n[13],t.z=n[14];let r=this.determinantAffine();if(r===0)return i.set(1,1,1),e.identity(),this;let a=cs.set(n[0],n[1],n[2]).length(),o=cs.set(n[4],n[5],n[6]).length(),l=cs.set(n[8],n[9],n[10]).length();r<0&&(a=-a),Gi.copy(this);let c=1/a,h=1/o,d=1/l;return Gi.elements[0]*=c,Gi.elements[1]*=c,Gi.elements[2]*=c,Gi.elements[4]*=h,Gi.elements[5]*=h,Gi.elements[6]*=h,Gi.elements[8]*=d,Gi.elements[9]*=d,Gi.elements[10]*=d,e.setFromRotationMatrix(Gi),i.x=a,i.y=o,i.z=l,this}makePerspective(t,e,i,n,r,a,o=ki,l=!1){let c=this.elements,h=2*r/(e-t),d=2*r/(i-n),u=(e+t)/(e-t),f=(i+n)/(i-n),p,g;if(l)p=r/(a-r),g=a*r/(a-r);else if(o===ki)p=-(a+r)/(a-r),g=-2*a*r/(a-r);else if(o===Rs)p=-a/(a-r),g=-a*r/(a-r);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=u,c[12]=0,c[1]=0,c[5]=d,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=g,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,i,n,r,a,o=ki,l=!1){let c=this.elements,h=2/(e-t),d=2/(i-n),u=-(e+t)/(e-t),f=-(i+n)/(i-n),p,g;if(l)p=1/(a-r),g=a/(a-r);else if(o===ki)p=-2/(a-r),g=-(a+r)/(a-r);else if(o===Rs)p=-1/(a-r),g=-r/(a-r);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);return c[0]=h,c[4]=0,c[8]=0,c[12]=u,c[1]=0,c[5]=d,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=g,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<16;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<16;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t[e+9]=i[9],t[e+10]=i[10],t[e+11]=i[11],t[e+12]=i[12],t[e+13]=i[13],t[e+14]=i[14],t[e+15]=i[15],t}},cs=new H,Gi=new Ie,Ud=new H(0,0,0),Fd=new H(1,1,1),In=new H,na=new H,Ci=new H,Kc=new Ie,Jc=new en,_n=class s{constructor(t=0,e=0,i=0,n=s.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=i,this._order=n}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,i,n=this._order){return this._x=t,this._y=e,this._z=i,this._order=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,i=!0){let n=t.elements,r=n[0],a=n[4],o=n[8],l=n[1],c=n[5],h=n[9],d=n[2],u=n[6],f=n[10];switch(e){case"XYZ":this._y=Math.asin(xe(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,f),this._z=Math.atan2(-a,r)):(this._x=Math.atan2(u,c),this._z=0);break;case"YXZ":this._x=Math.asin(-xe(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-d,r),this._z=0);break;case"ZXY":this._x=Math.asin(xe(u,-1,1)),Math.abs(u)<.9999999?(this._y=Math.atan2(-d,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,r));break;case"ZYX":this._y=Math.asin(-xe(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(u,f),this._z=Math.atan2(l,r)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(xe(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-d,r)):(this._x=0,this._y=Math.atan2(o,f));break;case"XZY":this._z=Math.asin(-xe(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(u,c),this._y=Math.atan2(o,r)):(this._x=Math.atan2(-h,f),this._y=0);break;default:te("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,i===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,i){return Kc.makeRotationFromQuaternion(t),this.setFromRotationMatrix(Kc,e,i)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return Jc.setFromEuler(this),this.setFromQuaternion(Jc,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};_n.DEFAULT_ORDER="XYZ";var dr=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},kd=0,jc=new H,hs=new en,hn=new Ie,sa=new H,js=new H,Bd=new H,zd=new en,Qc=new H(1,0,0),th=new H(0,1,0),eh=new H(0,0,1),ih={type:"added"},Hd={type:"removed"},us={type:"childadded",child:null},Cl={type:"childremoved",child:null},Xe=class s extends tn{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:kd++}),this.uuid=rs(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=s.DEFAULT_UP.clone();let t=new H,e=new _n,i=new en,n=new H(1,1,1);function r(){i.setFromEuler(e,!1)}function a(){e.setFromQuaternion(i,void 0,!1)}e._onChange(r),i._onChange(a),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:n},modelViewMatrix:{value:new Ie},normalMatrix:{value:new re}}),this.matrix=new Ie,this.matrixWorld=new Ie,this.matrixAutoUpdate=s.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=s.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new dr,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale),this.pivot!==null&&this.position.copy(this.pivot).applyMatrix4(this.matrix).sub(this.pivot)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return hs.setFromAxisAngle(t,e),this.quaternion.multiply(hs),this}rotateOnWorldAxis(t,e){return hs.setFromAxisAngle(t,e),this.quaternion.premultiply(hs),this}rotateX(t){return this.rotateOnAxis(Qc,t)}rotateY(t){return this.rotateOnAxis(th,t)}rotateZ(t){return this.rotateOnAxis(eh,t)}translateOnAxis(t,e){return jc.copy(t).applyQuaternion(this.quaternion),this.position.add(jc.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(Qc,t)}translateY(t){return this.translateOnAxis(th,t)}translateZ(t){return this.translateOnAxis(eh,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(hn.copy(this.matrixWorld).invert())}lookAt(t,e,i){t.isVector3?sa.copy(t):sa.set(t,e,i);let n=this.parent;this.updateWorldMatrix(!0,!1),js.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?hn.lookAt(js,sa,this.up):hn.lookAt(sa,js,this.up),this.quaternion.setFromRotationMatrix(hn),n&&(hn.extractRotation(n.matrixWorld),hs.setFromRotationMatrix(hn),this.quaternion.premultiply(hs.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(ie("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(ih),us.child=t,this.dispatchEvent(us),us.child=null):ie("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Hd),Cl.child=t,this.dispatchEvent(Cl),Cl.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),hn.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),hn.multiply(t.parent.matrixWorld)),t.applyMatrix4(hn),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(ih),us.child=t,this.dispatchEvent(us),us.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let i=0,n=this.children.length;i<n;i++){let a=this.children[i].getObjectByProperty(t,e);if(a!==void 0)return a}}getObjectsByProperty(t,e,i=[]){this[t]===e&&i.push(this);let n=this.children;for(let r=0,a=n.length;r<a;r++)n[r].getObjectsByProperty(t,e,i);return i}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(js,t,Bd),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(js,zd,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}intersectsFrustum(){return!0}traverse(t){t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,i=t.y,n=t.z,r=this.matrix.elements;r[12]+=e-r[0]*e-r[4]*i-r[8]*n,r[13]+=i-r[1]*e-r[5]*i-r[9]*n,r[14]+=n-r[2]*e-r[6]*i-r[10]*n}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].updateMatrixWorld(t)}updateWorldMatrix(t,e,i=!1){let n=this.parent;if(t===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),e===!0){let r=this.children;for(let a=0,o=r.length;a<o;a++)r[a].updateWorldMatrix(!1,!0,i)}}toJSON(t){let e=t===void 0||typeof t=="string",i={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let n={};n.uuid=this.uuid,n.type=this.type,n.name=this.name,n.castShadow=this.castShadow,n.receiveShadow=this.receiveShadow,n.visible=this.visible,n.frustumCulled=this.frustumCulled,n.renderOrder=this.renderOrder,n.static=this.static,n.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(n.userData=this.userData),n.layers=this.layers.mask,n.matrix=this.matrix.toArray(),n.up=this.up.toArray(),this.pivot!==null&&(n.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(n.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(n.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(n.type="InstancedMesh",n.count=this.count,n.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(n.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(n.type="BatchedMesh",n.perObjectFrustumCulled=this.perObjectFrustumCulled,n.sortObjects=this.sortObjects,n.drawRanges=this._drawRanges,n.reservedRanges=this._reservedRanges,n.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),n.instanceInfo=this._instanceInfo.map(o=>({...o})),n.availableInstanceIds=this._availableInstanceIds.slice(),n.availableGeometryIds=this._availableGeometryIds.slice(),n.nextIndexStart=this._nextIndexStart,n.nextVertexStart=this._nextVertexStart,n.geometryCount=this._geometryCount,n.maxInstanceCount=this._maxInstanceCount,n.maxVertexCount=this._maxVertexCount,n.maxIndexCount=this._maxIndexCount,n.geometryInitialized=this._geometryInitialized,n.matricesTexture=this._matricesTexture.toJSON(t),n.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(n.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(n.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(n.boundingBox=this.boundingBox.toJSON()));function r(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(this.isScene)this.background&&(this.background.isColor?n.background=this.background.toJSON():this.background.isTexture&&(n.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(n.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){n.geometry=r(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let d=l[c];r(t.shapes,d)}else r(t.shapes,l)}}if(this.isSkinnedMesh&&(n.bindMode=this.bindMode,n.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(r(t.skeletons,this.skeleton),n.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(r(t.materials,this.material[l]));n.material=o}else n.material=r(t.materials,this.material);if(this.children.length>0){n.children=[];for(let o=0;o<this.children.length;o++)n.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){n.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];n.animations.push(r(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),d=a(t.shapes),u=a(t.skeletons),f=a(t.animations),p=a(t.nodes);o.length>0&&(i.geometries=o),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),d.length>0&&(i.shapes=d),u.length>0&&(i.skeletons=u),f.length>0&&(i.animations=f),p.length>0&&(i.nodes=p)}return i.object=n,i;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let i=0;i<t.children.length;i++){let n=t.children[i];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:"dispose"})}};Xe.DEFAULT_UP=new H(0,1,0);Xe.DEFAULT_MATRIX_AUTO_UPDATE=!0;Xe.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var Pe=class extends Xe{constructor(){super(),this.isGroup=!0,this.type="Group"}},Gd={type:"move"},Is=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Pe,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Pe,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new H,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new H),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Pe,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new H,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new H,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let i of t.hand.values())this._getHandJoint(e,i)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,i){let n=null,r=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let g of t.hand.values()){let m=e.getJointPose(g,i),x=this._getHandJoint(c,g);m!==null&&(x.matrix.fromArray(m.transform.matrix),x.matrix.decompose(x.position,x.quaternion,x.scale),x.matrixWorldNeedsUpdate=!0,x.jointRadius=m.radius),x.visible=m!==null}let h=c.joints["index-finger-tip"],d=c.joints["thumb-tip"],u=h.position.distanceTo(d.position),f=.02,p=.005;c.inputState.pinching&&u>f+p?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&u<=f-p&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(r=e.getPose(t.gripSpace,i),r!==null&&(l.matrix.fromArray(r.transform.matrix),l.matrix.decompose(l.position,l.quaternion,l.scale),l.matrixWorldNeedsUpdate=!0,r.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(r.linearVelocity)):l.hasLinearVelocity=!1,r.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(r.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(n=e.getPose(t.targetRaySpace,i),n===null&&r!==null&&(n=r),n!==null&&(o.matrix.fromArray(n.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.matrixWorldNeedsUpdate=!0,n.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(n.linearVelocity)):o.hasLinearVelocity=!1,n.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(n.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(Gd)))}return o!==null&&(o.visible=n!==null),l!==null&&(l.visible=r!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let i=new Pe;i.matrixAutoUpdate=!1,i.visible=!1,t.joints[e.jointName]=i,t.add(i)}return t.joints[e.jointName]}},cu={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ln={h:0,s:0,l:0},ra={h:0,s:0,l:0};function Pl(s,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?s+(t-s)*6*e:e<1/2?t:e<2/3?s+(t-s)*6*(2/3-e):s}var Vt=class{constructor(t,e,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,i)}set(t,e,i){if(e===void 0&&i===void 0){let n=t;n&&n.isColor?this.copy(n):typeof n=="number"?this.setHex(n):typeof n=="string"&&this.setStyle(n)}else this.setRGB(t,e,i);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=We){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,pe.colorSpaceToWorking(this,e),this}setRGB(t,e,i,n=pe.workingColorSpace){return this.r=t,this.g=e,this.b=i,pe.colorSpaceToWorking(this,n),this}setHSL(t,e,i,n=pe.workingColorSpace){if(t=Ld(t,1),e=xe(e,0,1),i=xe(i,0,1),e===0)this.r=this.g=this.b=i;else{let r=i<=.5?i*(1+e):i+e-i*e,a=2*i-r;this.r=Pl(a,r,t+1/3),this.g=Pl(a,r,t),this.b=Pl(a,r,t-1/3)}return pe.colorSpaceToWorking(this,n),this}setStyle(t,e=We){function i(r){r!==void 0&&parseFloat(r)<1&&te("Color: Alpha component of "+t+" will be ignored.")}let n;if(n=/^(\w+)\(([^\)]*)\)/.exec(t)){let r,a=n[1],o=n[2];switch(a){case"rgb":case"rgba":if(r=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(255,parseInt(r[1],10))/255,Math.min(255,parseInt(r[2],10))/255,Math.min(255,parseInt(r[3],10))/255,e);if(r=/^\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setRGB(Math.min(100,parseFloat(r[1]))/100,Math.min(100,parseFloat(r[2]))/100,Math.min(100,parseFloat(r[3]))/100,e);break;case"hsl":case"hsla":if(r=/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*,\s*(\d+(?:\.\d+)?|\.\d+)\%\s*(?:,\s*(\d+(?:\.\d+)?|\.\d+)\s*)?$/.exec(o))return i(r[4]),this.setHSL(parseFloat(r[1])/360,parseFloat(r[2])/100,parseFloat(r[3])/100,e);break;default:te("Color: Unknown color model "+t)}}else if(n=/^\#([A-Fa-f\d]+)$/.exec(t)){let r=n[1],a=r.length;if(a===3)return this.setRGB(parseInt(r.charAt(0),16)/15,parseInt(r.charAt(1),16)/15,parseInt(r.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(r,16),e);te("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=We){let i=cu[t.toLowerCase()];return i!==void 0?this.setHex(i,e):te("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=gn(t.r),this.g=gn(t.g),this.b=gn(t.b),this}copyLinearToSRGB(t){return this.r=Es(t.r),this.g=Es(t.g),this.b=Es(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=We){return pe.workingToColorSpace(hi.copy(this),t),Math.round(xe(hi.r*255,0,255))*65536+Math.round(xe(hi.g*255,0,255))*256+Math.round(xe(hi.b*255,0,255))}getHexString(t=We){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=pe.workingColorSpace){pe.workingToColorSpace(hi.copy(this),e);let i=hi.r,n=hi.g,r=hi.b,a=Math.max(i,n,r),o=Math.min(i,n,r),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let d=a-o;switch(c=h<=.5?d/(a+o):d/(2-a-o),a){case i:l=(n-r)/d+(n<r?6:0);break;case n:l=(r-i)/d+2;break;case r:l=(i-n)/d+4;break}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=pe.workingColorSpace){return pe.workingToColorSpace(hi.copy(this),e),t.r=hi.r,t.g=hi.g,t.b=hi.b,t}getStyle(t=We){pe.workingToColorSpace(hi.copy(this),t);let e=hi.r,i=hi.g,n=hi.b;return t!==We?`color(${t} ${e.toFixed(3)} ${i.toFixed(3)} ${n.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(i*255)},${Math.round(n*255)})`}offsetHSL(t,e,i){return this.getHSL(Ln),this.setHSL(Ln.h+t,Ln.s+e,Ln.l+i)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,i){return this.r=t.r+(e.r-t.r)*i,this.g=t.g+(e.g-t.g)*i,this.b=t.b+(e.b-t.b)*i,this}lerpHSL(t,e){this.getHSL(Ln),t.getHSL(ra);let i=Tl(Ln.h,ra.h,e),n=Tl(Ln.s,ra.s,e),r=Tl(Ln.l,ra.l,e);return this.setHSL(i,n,r),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,i=this.g,n=this.b,r=t.elements;return this.r=r[0]*e+r[3]*i+r[6]*n,this.g=r[1]*e+r[4]*i+r[7]*n,this.b=r[2]*e+r[5]*i+r[8]*n,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},hi=new Vt;Vt.NAMES=cu;var fr=class extends Xe{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new _n,this.environmentIntensity=1,this.environmentRotation=new _n,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),this.background=t.background!==null?t.background.clone():null,this.environment=t.environment!==null?t.environment.clone():null,this.fog=t.fog!==null?t.fog.clone():null,this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),this.overrideMaterial=t.overrideMaterial!==null?t.overrideMaterial.clone():null,this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),e.object.backgroundBlurriness=this.backgroundBlurriness,e.object.backgroundIntensity=this.backgroundIntensity,e.object.backgroundRotation=this.backgroundRotation.toArray(),e.object.environmentIntensity=this.environmentIntensity,e.object.environmentRotation=this.environmentRotation.toArray(),e}},Vi=new H,un=new H,Il=new H,dn=new H,ds=new H,fs=new H,nh=new H,Ll=new H,Dl=new H,Nl=new H,Ol=new Be,Ul=new Be,Fl=new Be,mn=class s{constructor(t=new H,e=new H,i=new H){this.a=t,this.b=e,this.c=i}static getNormal(t,e,i,n){n.subVectors(i,e),Vi.subVectors(t,e),n.cross(Vi);let r=n.lengthSq();return r>0?n.multiplyScalar(1/Math.sqrt(r)):n.set(0,0,0)}static getBarycoord(t,e,i,n,r){Vi.subVectors(n,e),un.subVectors(i,e),Il.subVectors(t,e);let a=Vi.dot(Vi),o=Vi.dot(un),l=Vi.dot(Il),c=un.dot(un),h=un.dot(Il),d=a*c-o*o;if(d===0)return r.set(0,0,0),null;let u=1/d,f=(c*l-o*h)*u,p=(a*h-o*l)*u;return r.set(1-f-p,p,f)}static containsPoint(t,e,i,n){return this.getBarycoord(t,e,i,n,dn)===null?!1:dn.x>=0&&dn.y>=0&&dn.x+dn.y<=1}static getInterpolation(t,e,i,n,r,a,o,l){return this.getBarycoord(t,e,i,n,dn)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(r,dn.x),l.addScaledVector(a,dn.y),l.addScaledVector(o,dn.z),l)}static getInterpolatedAttribute(t,e,i,n,r,a){return Ol.setScalar(0),Ul.setScalar(0),Fl.setScalar(0),Ol.fromBufferAttribute(t,e),Ul.fromBufferAttribute(t,i),Fl.fromBufferAttribute(t,n),a.setScalar(0),a.addScaledVector(Ol,r.x),a.addScaledVector(Ul,r.y),a.addScaledVector(Fl,r.z),a}static isFrontFacing(t,e,i,n){return Vi.subVectors(i,e),un.subVectors(t,e),Vi.cross(un).dot(n)<0}set(t,e,i){return this.a.copy(t),this.b.copy(e),this.c.copy(i),this}setFromPointsAndIndices(t,e,i,n){return this.a.copy(t[e]),this.b.copy(t[i]),this.c.copy(t[n]),this}setFromAttributeAndIndices(t,e,i,n){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,i),this.c.fromBufferAttribute(t,n),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return Vi.subVectors(this.c,this.b),un.subVectors(this.a,this.b),Vi.cross(un).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return s.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return s.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,i,n,r){return s.getInterpolation(t,this.a,this.b,this.c,e,i,n,r)}containsPoint(t){return s.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return s.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let i=this.a,n=this.b,r=this.c,a,o;ds.subVectors(n,i),fs.subVectors(r,i),Ll.subVectors(t,i);let l=ds.dot(Ll),c=fs.dot(Ll);if(l<=0&&c<=0)return e.copy(i);Dl.subVectors(t,n);let h=ds.dot(Dl),d=fs.dot(Dl);if(h>=0&&d<=h)return e.copy(n);let u=l*d-h*c;if(u<=0&&l>=0&&h<=0&&l-h>0)return a=l/(l-h),e.copy(i).addScaledVector(ds,a);Nl.subVectors(t,r);let f=ds.dot(Nl),p=fs.dot(Nl);if(p>=0&&f<=p)return e.copy(r);let g=f*c-l*p;if(g<=0&&c>=0&&p<=0)return o=c/(c-p),e.copy(i).addScaledVector(fs,o);let m=h*p-f*d;if(m<=0&&d-h>=0&&f-p>=0)return nh.subVectors(r,n),o=(d-h)/(d-h+(f-p)),e.copy(n).addScaledVector(nh,o);let x=1/(m+g+u);return a=g*x,o=u*x,e.copy(i).addScaledVector(ds,a).addScaledVector(fs,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},Un=class{constructor(t=new H(1/0,1/0,1/0),e=new H(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e+=3)this.expandByPoint(Wi.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,i=t.count;e<i;e++)this.expandByPoint(Wi.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let i=Wi.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(i),this.max.copy(t).add(i),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let i=t.geometry;if(i!==void 0){let r=i.getAttribute("position");if(e===!0&&r!==void 0&&t.isInstancedMesh!==!0&&t.isBatchedMesh!==!0)for(let a=0,o=r.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,Wi):Wi.fromBufferAttribute(r,a),Wi.applyMatrix4(t.matrixWorld),this.expandByPoint(Wi);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),aa.copy(t.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),aa.copy(i.boundingBox)),aa.applyMatrix4(t.matrixWorld),this.union(aa)}let n=t.children;for(let r=0,a=n.length;r<a;r++)this.expandByObject(n[r],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return this.clampPoint(t.center,Wi),Wi.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,i;return t.normal.x>0?(e=t.normal.x*this.min.x,i=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,i=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,i+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,i+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,i+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,i+=t.normal.z*this.min.z),e<=-t.constant&&i>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(Qs),oa.subVectors(this.max,Qs),ps.subVectors(t.a,Qs),ms.subVectors(t.b,Qs),gs.subVectors(t.c,Qs),Dn.subVectors(ms,ps),Nn.subVectors(gs,ms),$n.subVectors(ps,gs);let e=[0,-Dn.z,Dn.y,0,-Nn.z,Nn.y,0,-$n.z,$n.y,Dn.z,0,-Dn.x,Nn.z,0,-Nn.x,$n.z,0,-$n.x,-Dn.y,Dn.x,0,-Nn.y,Nn.x,0,-$n.y,$n.x,0];return!kl(e,ps,ms,gs,oa)||(e=[1,0,0,0,1,0,0,0,1],!kl(e,ps,ms,gs,oa))?!1:(la.crossVectors(Dn,Nn),e=[la.x,la.y,la.z],kl(e,ps,ms,gs,oa))}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Wi).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Wi).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(fn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),fn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),fn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),fn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),fn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),fn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),fn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),fn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(fn),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},fn=[new H,new H,new H,new H,new H,new H,new H,new H],Wi=new H,aa=new Un,ps=new H,ms=new H,gs=new H,Dn=new H,Nn=new H,$n=new H,Qs=new H,oa=new H,la=new H,Zn=new H;function kl(s,t,e,i,n){for(let r=0,a=s.length-3;r<=a;r+=3){Zn.fromArray(s,r);let o=n.x*Math.abs(Zn.x)+n.y*Math.abs(Zn.y)+n.z*Math.abs(Zn.z),l=t.dot(Zn),c=e.dot(Zn),h=i.dot(Zn);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var Ke=new H,ca=new Wt,Vd=0,Ae=class extends tn{constructor(t,e,i=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Vd++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=i,this.usage=yc,this.updateRanges=[],this.gpuType=$i,this.version=0,this._normalizationScale=t!==void 0?Ko(t):void 0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this._normalizationScale=t._normalizationScale,this}copyAt(t,e,i){t*=this.itemSize,i*=e.itemSize;for(let n=0,r=this.itemSize;n<r;n++)this.array[t+n]=e.array[i+n];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,i=this.count;e<i;e++)ca.fromBufferAttribute(this,e),ca.applyMatrix3(t),this.setXY(e,ca.x,ca.y);else if(this.itemSize===3)for(let e=0,i=this.count;e<i;e++)Ke.fromBufferAttribute(this,e),Ke.applyMatrix3(t),this.setXYZ(e,Ke.x,Ke.y,Ke.z);return this}applyMatrix4(t){for(let e=0,i=this.count;e<i;e++)Ke.fromBufferAttribute(this,e),Ke.applyMatrix4(t),this.setXYZ(e,Ke.x,Ke.y,Ke.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)Ke.fromBufferAttribute(this,e),Ke.applyNormalMatrix(t),this.setXYZ(e,Ke.x,Ke.y,Ke.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)Ke.fromBufferAttribute(this,e),Ke.transformDirection(t),this.setXYZ(e,Ke.x,Ke.y,Ke.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let i=this.array[t*this.itemSize+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.array[t*this.itemSize+e]=i,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=this._denormalize(e)),e}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=this._denormalize(e)),e}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=this._denormalize(e)),e}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=this._denormalize(e)),e}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,i){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.array[t+0]=e,this.array[t+1]=i,this}setXYZ(t,e,i,n){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this}setXYZW(t,e,i,n,r){return t*=this.itemSize,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n),r=this._normalize(r)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this.array[t+3]=r,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return t.name=this.name,t.usage=this.usage,t.gpuType=this.gpuType,t}dispose(){this.dispatchEvent({type:"dispose"})}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):ou(t,this.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):lu(t,this.array)}};var pr=class extends Ae{constructor(t,e,i){super(new Uint16Array(t),e,i)}};var mr=class extends Ae{constructor(t,e,i){super(new Uint32Array(t),e,i)}};var Te=class extends Ae{constructor(t,e,i){super(new Float32Array(t),e,i)}},Wd=new Un,tr=new H,Bl=new H,Fn=class{constructor(t=new H,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let i=this.center;e!==void 0?i.copy(e):Wd.setFromPoints(t).getCenter(i);let n=0;for(let r=0,a=t.length;r<a;r++)n=Math.max(n,i.distanceToSquared(t[r]));return this.radius=Math.sqrt(n),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let i=this.center.distanceToSquared(t);return e.copy(t),i>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;tr.subVectors(t,this.center);let e=tr.lengthSq();if(e>this.radius*this.radius){let i=Math.sqrt(e),n=(i-this.radius)*.5;this.center.addScaledVector(tr,n/i),this.radius+=n}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(Bl.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(tr.copy(t.center).add(Bl)),this.expandByPoint(tr.copy(t.center).sub(Bl))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},qd=0,Fi=new Ie,zl=new Xe,xs=new H,Pi=new Un,er=new Un,ii=new H,Oe=class s extends tn{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:qd++}),this.uuid=rs(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(Pd(t)?mr:pr)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,i=0){this.groups.push({start:t,count:e,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let r=new re().getNormalMatrix(t);i.applyNormalMatrix(r),i.needsUpdate=!0}let n=this.attributes.tangent;return n!==void 0&&(n.transformDirection(t),n.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return Fi.makeRotationFromQuaternion(t),this.applyMatrix4(Fi),this}rotateX(t){return Fi.makeRotationX(t),this.applyMatrix4(Fi),this}rotateY(t){return Fi.makeRotationY(t),this.applyMatrix4(Fi),this}rotateZ(t){return Fi.makeRotationZ(t),this.applyMatrix4(Fi),this}translate(t,e,i){return Fi.makeTranslation(t,e,i),this.applyMatrix4(Fi),this}scale(t,e,i){return Fi.makeScale(t,e,i),this.applyMatrix4(Fi),this}lookAt(t){return zl.lookAt(t),zl.updateMatrix(),this.applyMatrix4(zl.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(xs).negate(),this.translate(xs.x,xs.y,xs.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let i=[];for(let n=0,r=t.length;n<r;n++){let a=t[n];i.push(a.x,a.y,a.z||0)}this.setAttribute("position",new Te(i,3))}else{let i=Math.min(t.length,e.count);for(let n=0;n<i;n++){let r=t[n];e.setXYZ(n,r.x,r.y,r.z||0)}t.length>e.count&&te("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Un);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){ie("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new H(-1/0,-1/0,-1/0),new H(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let i=0,n=e.length;i<n;i++){let r=e[i];Pi.setFromBufferAttribute(r),this.morphTargetsRelative?(ii.addVectors(this.boundingBox.min,Pi.min),this.boundingBox.expandByPoint(ii),ii.addVectors(this.boundingBox.max,Pi.max),this.boundingBox.expandByPoint(ii)):(this.boundingBox.expandByPoint(Pi.min),this.boundingBox.expandByPoint(Pi.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&ie('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Fn);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){ie("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new H,1/0);return}if(t){let i=this.boundingSphere.center;if(Pi.setFromBufferAttribute(t),e)for(let r=0,a=e.length;r<a;r++){let o=e[r];er.setFromBufferAttribute(o),this.morphTargetsRelative?(ii.addVectors(Pi.min,er.min),Pi.expandByPoint(ii),ii.addVectors(Pi.max,er.max),Pi.expandByPoint(ii)):(Pi.expandByPoint(er.min),Pi.expandByPoint(er.max))}Pi.getCenter(i);let n=0;for(let r=0,a=t.count;r<a;r++)ii.fromBufferAttribute(t,r),n=Math.max(n,i.distanceToSquared(ii));if(e)for(let r=0,a=e.length;r<a;r++){let o=e[r],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)ii.fromBufferAttribute(o,c),l&&(xs.fromBufferAttribute(t,c),ii.add(xs)),n=Math.max(n,i.distanceToSquared(ii))}this.boundingSphere.radius=Math.sqrt(n),isNaN(this.boundingSphere.radius)&&ie('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0){ie("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=e.position,n=e.normal,r=e.uv,a=this.getAttribute("tangent");(a===void 0||a.count!==i.count)&&(a=new Ae(new Float32Array(4*i.count),4),this.setAttribute("tangent",a));let o=[],l=[],c=new Uint8Array(i.count);for(let L=0;L<i.count;L++)o[L]=new H,l[L]=new H;let h=new H,d=new H,u=new H,f=new Wt,p=new Wt,g=new Wt,m=new H,x=new H;function y(L,I,C){c[L]=c[I]=c[C]=1,h.fromBufferAttribute(i,L),d.fromBufferAttribute(i,I),u.fromBufferAttribute(i,C),f.fromBufferAttribute(r,L),p.fromBufferAttribute(r,I),g.fromBufferAttribute(r,C),d.sub(h),u.sub(h),p.sub(f),g.sub(f);let R=1/(p.x*g.y-g.x*p.y);isFinite(R)&&(m.copy(d).multiplyScalar(g.y).addScaledVector(u,-p.y).multiplyScalar(R),x.copy(u).multiplyScalar(p.x).addScaledVector(d,-g.x).multiplyScalar(R),o[L].add(m),o[I].add(m),o[C].add(m),l[L].add(x),l[I].add(x),l[C].add(x))}let A=this.groups;A.length===0&&(A=[{start:0,count:t.count}]);for(let L=0,I=A.length;L<I;++L){let C=A[L],R=C.start,k=C.count;for(let N=R,X=R+k;N<X;N+=3)y(t.getX(N+0),t.getX(N+1),t.getX(N+2))}let b=new H,w=new H,E=new H,_=new H;function S(L){E.fromBufferAttribute(n,L),_.copy(E);let I=o[L];b.copy(I),b.sub(E.multiplyScalar(E.dot(I))).normalize(),w.crossVectors(_,I);let R=w.dot(l[L])<0?-1:1;a.setXYZW(L,b.x,b.y,b.z,R)}for(let L=0,I=i.count;L<I;++L)c[L]&&S(L);this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==e.count)i=new Ae(new Float32Array(e.count*3),3),this.setAttribute("normal",i);else for(let u=0,f=i.count;u<f;u++)i.setXYZ(u,0,0,0);let n=new H,r=new H,a=new H,o=new H,l=new H,c=new H,h=new H,d=new H;if(t)for(let u=0,f=t.count;u<f;u+=3){let p=t.getX(u+0),g=t.getX(u+1),m=t.getX(u+2);n.fromBufferAttribute(e,p),r.fromBufferAttribute(e,g),a.fromBufferAttribute(e,m),h.subVectors(a,r),d.subVectors(n,r),h.cross(d),o.fromBufferAttribute(i,p),l.fromBufferAttribute(i,g),c.fromBufferAttribute(i,m),o.add(h),l.add(h),c.add(h),i.setXYZ(p,o.x,o.y,o.z),i.setXYZ(g,l.x,l.y,l.z),i.setXYZ(m,c.x,c.y,c.z)}else for(let u=0,f=e.count;u<f;u+=3)n.fromBufferAttribute(e,u+0),r.fromBufferAttribute(e,u+1),a.fromBufferAttribute(e,u+2),h.subVectors(a,r),d.subVectors(n,r),h.cross(d),i.setXYZ(u+0,h.x,h.y,h.z),i.setXYZ(u+1,h.x,h.y,h.z),i.setXYZ(u+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,i=t.count;e<i;e++)ii.fromBufferAttribute(t,e),ii.normalize(),t.setXYZ(e,ii.x,ii.y,ii.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,d=o.normalized,u=new c.constructor(l.length*h),f=0,p=0;for(let g=0,m=l.length;g<m;g++){o.isInterleavedBufferAttribute?f=l[g]*o.data.stride+o.offset:f=l[g]*h;for(let x=0;x<h;x++)u[p++]=c[f++]}return new Ae(u,h,d)}if(this.index===null)return te("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new s,i=this.index.array,n=this.attributes;for(let o in n){let l=n[o],c=t(l,i);e.setAttribute(o,c)}let r=this.morphAttributes;for(let o in r){let l=[],c=r[o];for(let h=0,d=c.length;h<d;h++){let u=c[h],f=t(u,i);l.push(f)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,t.name=this.name,Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let i=this.attributes;for(let l in i){let c=i[l];t.data.attributes[l]=c.toJSON(t.data)}let n={},r=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let d=0,u=c.length;d<u;d++){let f=c[d];h.push(f.toJSON(t.data))}h.length>0&&(n[l]=h,r=!0)}r&&(t.data.morphAttributes=n,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let i=t.index;i!==null&&this.setIndex(i.clone());let n=t.attributes;for(let c in n){let h=n[c];this.setAttribute(c,h.clone(e))}let r=t.morphAttributes;for(let c in r){let h=[],d=r[c];for(let u=0,f=d.length;u<f;u++)h.push(d[u].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let d=a[c];this.addGroup(d.start,d.count,d.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},gr=class{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=yc,this.updateRanges=[],this.version=0,this.uuid=rs()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,i){t*=this.stride,i*=e.stride;for(let n=0,r=this.stride;n<r;n++)this.array[t+n]=e.array[i+n];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=sh(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=this.array.slice(0).buffer);let i=new this.array.constructor(t.arrayBuffers[e]),n=new this.constructor(i,this.stride);return n.setUsage(this.usage),n}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){t.arrayBuffers===void 0&&(t.arrayBuffers={});let e=sh(this.array);t.arrayBuffers[e]===void 0&&(t.arrayBuffers[e]=Array.from(new Uint32Array(this.array.slice(0).buffer)));let i={uuid:this.uuid,buffer:e,type:this.array.constructor.name,stride:this.stride};return i.usage=this.usage,i}};function sh(s){return s.buffer._uuid===void 0&&(s.buffer._uuid=rs()),s.byteOffset===0&&s.byteLength===s.buffer.byteLength?s.buffer._uuid:s.buffer._uuid+":"+s.byteOffset+":"+s.byteLength}var mi=new H,Ls=class s{constructor(t,e,i,n=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=i,this.normalized=n,this._normalizationScale=t!==void 0?Ko(t.array):void 0}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,i=this.data.count;e<i;e++)mi.fromBufferAttribute(this,e),mi.applyMatrix4(t),this.setXYZ(e,mi.x,mi.y,mi.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)mi.fromBufferAttribute(this,e),mi.applyNormalMatrix(t),this.setXYZ(e,mi.x,mi.y,mi.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)mi.fromBufferAttribute(this,e),mi.transformDirection(t),this.setXYZ(e,mi.x,mi.y,mi.z);return this}getComponent(t,e){let i=this.array[t*this.data.stride+this.offset+e];return this.normalized&&(i=this._denormalize(i)),i}setComponent(t,e,i){return this.normalized&&(i=this._normalize(i)),this.data.array[t*this.data.stride+this.offset+e]=i,this}setX(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=this._normalize(e)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=this._denormalize(e)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=this._denormalize(e)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=this._denormalize(e)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=this._denormalize(e)),e}setXY(t,e,i){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i)),this.data.array[t+0]=e,this.data.array[t+1]=i,this}setXYZ(t,e,i,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this}setXYZW(t,e,i,n,r){return t=t*this.data.stride+this.offset,this.normalized&&(e=this._normalize(e),i=this._normalize(i),n=this._normalize(n),r=this._normalize(r)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this.data.array[t+3]=r,this}clone(t){if(t===void 0){hr("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[n+r])}return new Ae(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new s(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){hr("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let r=0;r<this.itemSize;r++)e.push(this.data.array[n+r])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}_denormalize(t){let e=this._normalizationScale;return e!==void 0?Math.max(t/e,-1):ou(t,this.data.array)}_normalize(t){let e=this._normalizationScale;return e!==void 0?Math.round(t*e):lu(t,this.data.array)}},Hl=new H,Xd=new H,Yd=new re,qi=class{constructor(t=new H(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,i,n){return this.normal.set(t,e,i),this.constant=n,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,i){let n=Hl.subVectors(i,e).cross(Xd.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(n,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,i=!0){let n=t.delta(Hl),r=this.normal.dot(n);if(r===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/r;return i===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(n,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),i=this.distanceToPoint(t.end);return e<0&&i>0||i<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let i=e||Yd.getNormalMatrix(t),n=this.coplanarPoint(Hl).applyMatrix4(t),r=this.normal.applyMatrix3(i).normalize();return this.constant=-n.dot(r),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(t){return this.normal.fromArray(t.normal),this.constant=t.constant,this}},$d=0,Xi=class extends tn{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:$d++}),this.uuid=rs(),this.name="",this.type="Material",this.blending=Vn,this.side=Gn,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=rc,this.blendDst=ac,this.blendEquation=es,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Vt(0,0,0),this.blendAlpha=0,this.depthFunc=ws,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=Kh,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Ia,this.stencilZFail=Ia,this.stencilZPass=Ia,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let i=t[e];if(i===void 0){te(`Material: parameter '${e}' has value of undefined.`);continue}let n=this[e];if(n===void 0){te(`Material: '${e}' is not a property of THREE.${this.type}.`);continue}n&&n.isColor?n.set(i):n&&n.isVector2&&i&&i.isVector2||n&&n.isEuler&&i&&i.isEuler||n&&n.isVector3&&i&&i.isVector3?n.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,i.blending=this.blending,i.side=this.side,i.shadowSide=this.shadowSide,i.vertexColors=this.vertexColors,i.opacity=this.opacity,i.transparent=this.transparent,i.blendSrc=this.blendSrc,i.blendDst=this.blendDst,i.blendEquation=this.blendEquation,i.blendSrcAlpha=this.blendSrcAlpha,i.blendDstAlpha=this.blendDstAlpha,i.blendEquationAlpha=this.blendEquationAlpha,i.blendColor=this.blendColor.getHex(),i.blendAlpha=this.blendAlpha,i.depthFunc=this.depthFunc,i.depthTest=this.depthTest,i.depthWrite=this.depthWrite,i.colorWrite=this.colorWrite,i.clipIntersection=this.clipIntersection,i.clipShadows=this.clipShadows,i.stencilWriteMask=this.stencilWriteMask,i.stencilFunc=this.stencilFunc,i.stencilRef=this.stencilRef,i.stencilFuncMask=this.stencilFuncMask,i.stencilFail=this.stencilFail,i.stencilZFail=this.stencilZFail,i.stencilZPass=this.stencilZPass,i.stencilWrite=this.stencilWrite,i.polygonOffset=this.polygonOffset,i.polygonOffsetFactor=this.polygonOffsetFactor,i.polygonOffsetUnits=this.polygonOffsetUnits,i.dithering=this.dithering,i.alphaTest=this.alphaTest,i.alphaHash=this.alphaHash,i.alphaToCoverage=this.alphaToCoverage,i.premultipliedAlpha=this.premultipliedAlpha,i.forceSinglePass=this.forceSinglePass,i.allowOverride=this.allowOverride,i.visible=this.visible,i.toneMapped=this.toneMapped,i.name=this.name,this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.diffuseRoughness!==void 0&&(i.diffuseRoughness=this.diffuseRoughness),this.diffuseRoughnessMap&&this.diffuseRoughnessMap.isTexture&&(i.diffuseRoughnessMap=this.diffuseRoughnessMap.toJSON(t).uuid),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(i.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessMinimum!==void 0&&(i.iridescenceThicknessMinimum=this.iridescenceThicknessMinimum),this.iridescenceThicknessMaximum!==void 0&&(i.iridescenceThicknessMaximum=this.iridescenceThicknessMaximum),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(t).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(t).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(t).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(t).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(t).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(i.clippingPlanes=this.clippingPlanes.map(r=>r.toJSON())),this.rotation!==void 0&&(i.rotation=this.rotation),this.depthPacking!==void 0&&(i.depthPacking=this.depthPacking),this.linewidth!==void 0&&(i.linewidth=this.linewidth),this.linecap!==void 0&&(i.linecap=this.linecap),this.linejoin!==void 0&&(i.linejoin=this.linejoin),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.wireframe!==void 0&&(i.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(i.flatShading=this.flatShading),this.fog!==void 0&&(i.fog=this.fog),Object.keys(this.userData).length>0&&(i.userData=this.userData);function n(r){let a=[];for(let o in r){let l=r[o];delete l.metadata,a.push(l)}return a}if(e){let r=n(t.textures),a=n(t.images);r.length>0&&(i.textures=r),a.length>0&&(i.images=a)}return i}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new Vt().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.diffuseRoughness!==void 0&&(this.diffuseRoughness=t.diffuseRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.retroreflectivity!==void 0&&(this.retroreflectivity=t.retroreflectivity),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessMinimum!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum),t.iridescenceThicknessMaximum!==void 0&&(this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessMinimum=t.iridescenceThicknessRange[0],this.iridescenceThicknessMaximum=t.iridescenceThicknessRange[1]),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.clippingPlanes!==void 0&&(this.clippingPlanes=t.clippingPlanes.map(i=>new qi().fromJSON(i))),t.clipIntersection!==void 0&&(this.clipIntersection=t.clipIntersection),t.clipShadows!==void 0&&(this.clipShadows=t.clipShadows),t.depthPacking!==void 0&&(this.depthPacking=t.depthPacking),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.linecap!==void 0&&(this.linecap=t.linecap),t.linejoin!==void 0&&(this.linejoin=t.linejoin),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let i=t.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new Wt().fromArray(i)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new Wt().fromArray(t.clearcoatNormalScale)),t.diffuseRoughnessMap!==void 0&&(this.diffuseRoughnessMap=e[t.diffuseRoughnessMap]||null),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,i=null;if(e!==null){let n=e.length;i=new Array(n);for(let r=0;r!==n;++r)i[r]=e[r].clone()}return this.clippingPlanes=i,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}},Ds=class extends Xi{constructor(t){super(),this.isSpriteMaterial=!0,this.type="SpriteMaterial",this.color=new Vt(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.rotation=t.rotation,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},_s,ir=new H,ys=new H,vs=new H,bs=new Wt,nr=new Wt,hu=new Ie,ha=new H,sr=new H,ua=new H,rh=new Wt,Gl=new Wt,ah=new Wt,xr=class extends Xe{constructor(t=new Ds){if(super(),this.isSprite=!0,this.type="Sprite",_s===void 0){_s=new Oe;let e=new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),i=new gr(e,5);_s.setIndex([0,1,2,0,2,3]),_s.setAttribute("position",new Ls(i,3,0,!1)),_s.setAttribute("uv",new Ls(i,2,3,!1))}this.geometry=_s,this.material=t,this.center=new Wt(.5,.5),this.count=1}intersectsFrustum(t){return t.intersectsSprite(this)}raycast(t,e){t.camera===null&&ie('Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.'),ys.setFromMatrixScale(this.matrixWorld),hu.copy(t.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(t.camera.matrixWorldInverse,this.matrixWorld),vs.setFromMatrixPosition(this.modelViewMatrix),t.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&ys.multiplyScalar(-vs.z);let i=this.material.rotation,n,r;i!==0&&(r=Math.cos(i),n=Math.sin(i));let a=this.center;da(ha.set(-.5,-.5,0),vs,a,ys,n,r),da(sr.set(.5,-.5,0),vs,a,ys,n,r),da(ua.set(.5,.5,0),vs,a,ys,n,r),rh.set(0,0),Gl.set(1,0),ah.set(1,1);let o=t.ray.intersectTriangle(ha,sr,ua,!1,ir);if(o===null&&(da(sr.set(-.5,.5,0),vs,a,ys,n,r),Gl.set(0,1),o=t.ray.intersectTriangle(ha,ua,sr,!1,ir),o===null))return;let l=t.ray.origin.distanceTo(ir);l<t.near||l>t.far||e.push({distance:l,point:ir.clone(),uv:mn.getInterpolation(ir,ha,sr,ua,rh,Gl,ah,new Wt),face:null,object:this})}copy(t,e){return super.copy(t,e),t.center!==void 0&&this.center.copy(t.center),this.material=t.material,this}toJSON(t){let e=super.toJSON(t);return e.object.center=this.center.toArray(),e}};function da(s,t,e,i,n,r){bs.subVectors(s,e).addScalar(.5).multiply(i),n!==void 0?(nr.x=r*bs.x-n*bs.y,nr.y=n*bs.x+r*bs.y):nr.copy(bs),s.copy(t),s.x+=nr.x,s.y+=nr.y,s.applyMatrix4(hu)}var pn=new H,Vl=new H,fa=new H,pa=new H,Ns=class{constructor(t=new H,e=new H(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,pn)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let i=e.dot(this.direction);return i<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=pn.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(pn.copy(this.origin).addScaledVector(this.direction,e),pn.distanceToSquared(t))}distanceSqToSegment(t,e,i,n){Vl.copy(t).add(e).multiplyScalar(.5),fa.copy(e).sub(t).normalize(),pa.copy(this.origin).sub(Vl);let r=t.distanceTo(e)*.5,a=-this.direction.dot(fa),o=pa.dot(this.direction),l=-pa.dot(fa),c=pa.lengthSq(),h=Math.abs(1-a*a),d,u,f,p;if(h>0)if(d=a*l-o,u=a*o-l,p=r*h,d>=0)if(u>=-p)if(u<=p){let g=1/h;d*=g,u*=g,f=d*(d+a*u+2*o)+u*(a*d+u+2*l)+c}else u=r,d=Math.max(0,-(a*u+o)),f=-d*d+u*(u+2*l)+c;else u=-r,d=Math.max(0,-(a*u+o)),f=-d*d+u*(u+2*l)+c;else u<=-p?(d=Math.max(0,-(-a*r+o)),u=d>0?-r:Math.min(Math.max(-r,-l),r),f=-d*d+u*(u+2*l)+c):u<=p?(d=0,u=Math.min(Math.max(-r,-l),r),f=u*(u+2*l)+c):(d=Math.max(0,-(a*r+o)),u=d>0?r:Math.min(Math.max(-r,-l),r),f=-d*d+u*(u+2*l)+c);else u=a>0?-r:r,d=Math.max(0,-(a*u+o)),f=-d*d+u*(u+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,d),n&&n.copy(Vl).addScaledVector(fa,u),f}intersectSphere(t,e){if(t.radius<0)return null;pn.subVectors(t.center,this.origin);let i=pn.dot(this.direction),n=pn.dot(pn)-i*i,r=t.radius*t.radius;if(n>r)return null;let a=Math.sqrt(r-n),o=i-a,l=i+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(t.normal)+t.constant)/e;return i>=0?i:null}intersectPlane(t,e){let i=this.distanceToPlane(t);return i===null?null:this.at(i,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0||t.normal.dot(this.direction)*e<0}intersectBox(t,e){let i,n,r,a,o,l,c=1/this.direction.x,h=1/this.direction.y,d=1/this.direction.z,u=this.origin;return c>=0?(i=(t.min.x-u.x)*c,n=(t.max.x-u.x)*c):(i=(t.max.x-u.x)*c,n=(t.min.x-u.x)*c),h>=0?(r=(t.min.y-u.y)*h,a=(t.max.y-u.y)*h):(r=(t.max.y-u.y)*h,a=(t.min.y-u.y)*h),i>a||r>n||((r>i||isNaN(i))&&(i=r),(a<n||isNaN(n))&&(n=a),d>=0?(o=(t.min.z-u.z)*d,l=(t.max.z-u.z)*d):(o=(t.max.z-u.z)*d,l=(t.min.z-u.z)*d),i>l||o>n)||((o>i||i!==i)&&(i=o),(l<n||n!==n)&&(n=l),n<0)?null:this.at(i>=0?i:n,e)}intersectsBox(t){return this.intersectBox(t,pn)!==null}intersectTriangle(t,e,i,n,r){let a=this.origin,o=this.direction,l=o.x,c=o.y,h=o.z,d=t.x-a.x,u=t.y-a.y,f=t.z-a.z,p=e.x-a.x,g=e.y-a.y,m=e.z-a.z,x=i.x-a.x,y=i.y-a.y,A=i.z-a.z,b=Math.abs(l),w=Math.abs(c),E=Math.abs(h),_,S,L,I,C,R,k,N,X,z,q,rt;if(b>=w&&b>=E?(L=l,R=d,X=p,rt=x,l>=0?(_=c,S=h,I=u,C=f,k=g,N=m,z=y,q=A):(_=h,S=c,I=f,C=u,k=m,N=g,z=A,q=y)):w>=E?(L=c,R=u,X=g,rt=y,c>=0?(_=h,S=l,I=f,C=d,k=m,N=p,z=A,q=x):(_=l,S=h,I=d,C=f,k=p,N=m,z=x,q=A)):(L=h,R=f,X=m,rt=A,h>=0?(_=l,S=c,I=d,C=u,k=p,N=g,z=x,q=y):(_=c,S=l,I=u,C=d,k=g,N=p,z=y,q=x)),L===0)return null;let $=_/L,et=S/L,Z=1/L,Tt=I-$*R,It=C-et*R,K=k-$*X,pt=N-et*X,yt=z-$*rt,Et=q-et*rt,ct=yt*pt-Et*K,J=Tt*Et-It*yt,Dt=K*It-pt*Tt;if(n){if(ct<0||J<0||Dt<0)return null}else if((ct<0||J<0||Dt<0)&&(ct>0||J>0||Dt>0))return null;let wt=ct+J+Dt;if(wt===0)return null;let Jt=Z*(ct*R+J*X+Dt*rt);return(wt>0?Jt<0:Jt>0)?null:this.at(Jt/wt,r)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ee=class extends Xi{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Vt(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new _n,this.combine=oc,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},oh=new Ie,Kn=new Ns,ma=new Fn,lh=new H,ga=new H,xa=new H,_a=new H,Wl=new H,ya=new H,ch=new H,va=new H,kt=class extends Xe{constructor(t=new Oe,e=new Ee){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=n.length;r<a;r++){let o=n[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}getVertexPosition(t,e){let i=this.geometry,n=i.attributes.position,r=i.morphAttributes.position,a=i.morphTargetsRelative;e.fromBufferAttribute(n,t);let o=this.morphTargetInfluences;if(r&&o){ya.set(0,0,0);for(let l=0,c=r.length;l<c;l++){let h=o[l],d=r[l];h!==0&&(Wl.fromBufferAttribute(d,t),a?ya.addScaledVector(Wl,h):ya.addScaledVector(Wl.sub(e),h))}e.add(ya)}return e}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.material,r=this.matrixWorld;n!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),ma.copy(i.boundingSphere),ma.applyMatrix4(r),Kn.copy(t.ray).recast(t.near),!(ma.containsPoint(Kn.origin)===!1&&(Kn.intersectSphere(ma,lh)===null||Kn.origin.distanceToSquared(lh)>(t.far-t.near)**2))&&(oh.copy(r).invert(),Kn.copy(t.ray).applyMatrix4(oh),!(i.boundingBox!==null&&Kn.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(t,e,Kn)))}_computeIntersections(t,e,i){let n,r=this.geometry,a=this.material,o=r.index,l=r.attributes.position,c=r.attributes.uv,h=r.attributes.uv1,d=r.attributes.normal,u=r.groups,f=r.drawRange;if(o!==null)if(Array.isArray(a))for(let p=0,g=u.length;p<g;p++){let m=u[p],x=a[m.materialIndex],y=Math.max(m.start,f.start),A=Math.min(o.count,Math.min(m.start+m.count,f.start+f.count));for(let b=y,w=A;b<w;b+=3){let E=o.getX(b),_=o.getX(b+1),S=o.getX(b+2);n=ba(this,x,t,i,c,h,d,E,_,S),n&&(n.faceIndex=Math.floor(b/3),n.face.materialIndex=m.materialIndex,e.push(n))}}else{let p=Math.max(0,f.start),g=Math.min(o.count,f.start+f.count);for(let m=p,x=g;m<x;m+=3){let y=o.getX(m),A=o.getX(m+1),b=o.getX(m+2);n=ba(this,a,t,i,c,h,d,y,A,b),n&&(n.faceIndex=Math.floor(m/3),e.push(n))}}else if(l!==void 0)if(Array.isArray(a))for(let p=0,g=u.length;p<g;p++){let m=u[p],x=a[m.materialIndex],y=Math.max(m.start,f.start),A=Math.min(l.count,Math.min(m.start+m.count,f.start+f.count));for(let b=y,w=A;b<w;b+=3){let E=b,_=b+1,S=b+2;n=ba(this,x,t,i,c,h,d,E,_,S),n&&(n.faceIndex=Math.floor(b/3),n.face.materialIndex=m.materialIndex,e.push(n))}}else{let p=Math.max(0,f.start),g=Math.min(l.count,f.start+f.count);for(let m=p,x=g;m<x;m+=3){let y=m,A=m+1,b=m+2;n=ba(this,a,t,i,c,h,d,y,A,b),n&&(n.faceIndex=Math.floor(m/3),e.push(n))}}}};function Zd(s,t,e,i,n,r,a,o){let l;if(t.side===ai?l=i.intersectTriangle(a,r,n,!0,o):l=i.intersectTriangle(n,r,a,t.side===Gn,o),l===null)return null;va.copy(o),va.applyMatrix4(s.matrixWorld);let c=e.ray.origin.distanceTo(va);return c<e.near||c>e.far?null:{distance:c,point:va.clone(),object:s}}function ba(s,t,e,i,n,r,a,o,l,c){s.getVertexPosition(o,ga),s.getVertexPosition(l,xa),s.getVertexPosition(c,_a);let h=Zd(s,t,e,i,ga,xa,_a,ch);if(h){let d=new H;mn.getBarycoord(ch,ga,xa,_a,d),n&&(h.uv=mn.getInterpolatedAttribute(n,o,l,c,d,new Wt)),r&&(h.uv1=mn.getInterpolatedAttribute(r,o,l,c,d,new Wt)),a&&(h.normal=mn.getInterpolatedAttribute(a,o,l,c,d,new H),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let u={a:o,b:l,c,normal:new H,materialIndex:0};mn.getNormal(ga,xa,_a,u.normal),h.face=u,h.barycoord=d}return h}var qa=class extends xi{constructor(t=null,e=1,i=1,n,r,a,o,l,c=ni,h=ni,d,u){super(null,a,o,l,c,h,n,r,d,u),this.isDataTexture=!0,this.image={data:t,width:e,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Jn=new Fn,Kd=new Wt(.5,.5),Ma=new H,kn=class{constructor(t=new qi,e=new qi,i=new qi,n=new qi,r=new qi,a=new qi){this.planes=[t,e,i,n,r,a]}set(t,e,i,n,r,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(i),o[3].copy(n),o[4].copy(r),o[5].copy(a),this}copy(t){let e=this.planes;for(let i=0;i<6;i++)e[i].copy(t.planes[i]);return this}setFromProjectionMatrix(t,e=ki,i=!1){let n=this.planes,r=t.elements,a=r[0],o=r[1],l=r[2],c=r[3],h=r[4],d=r[5],u=r[6],f=r[7],p=r[8],g=r[9],m=r[10],x=r[11],y=r[12],A=r[13],b=r[14],w=r[15];if(n[0].setComponents(c-a,f-h,x-p,w-y).normalize(),n[1].setComponents(c+a,f+h,x+p,w+y).normalize(),n[2].setComponents(c+o,f+d,x+g,w+A).normalize(),n[3].setComponents(c-o,f-d,x-g,w-A).normalize(),i)n[4].setComponents(l,u,m,b).normalize(),n[5].setComponents(c-l,f-u,x-m,w-b).normalize();else if(n[4].setComponents(c-l,f-u,x-m,w-b).normalize(),e===ki)n[5].setComponents(c+l,f+u,x+m,w+b).normalize();else if(e===Rs)n[5].setComponents(l,u,m,b).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),Jn.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),Jn.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(Jn)}intersectsSprite(t){Jn.center.set(0,0,0);let e=Kd.distanceTo(t.center);return Jn.radius=.7071067811865476+e,Jn.applyMatrix4(t.matrixWorld),this.intersectsSphere(Jn)}intersectsSphere(t){let e=this.planes,i=t.center,n=-t.radius;for(let r=0;r<6;r++)if(e[r].distanceToPoint(i)<n)return!1;return!0}intersectsBox(t){let e=this.planes;for(let i=0;i<6;i++){let n=e[i];if(Ma.x=n.normal.x>0?t.max.x:t.min.x,Ma.y=n.normal.y>0?t.max.y:t.min.y,Ma.z=n.normal.z>0?t.max.z:t.min.z,n.distanceToPoint(Ma)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let i=0;i<6;i++)if(e[i].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},hh=new Ie,Xa=class s{constructor(){this.coordinateSystem=ki,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,i=this._frustums;for(let n=0;n<e.length;n++){let r=e[n];hh.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse),i[n]===void 0&&(i[n]=new kn),i[n].setFromProjectionMatrix(hh,r.coordinateSystem,r.reversedDepth)}return this._count=e.length,this}getFrustum(t){return this._frustums[t]}intersectsObject(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,i=t._frustums;for(let n=0;n<t._count;n++)e[n]===void 0&&(e[n]=new kn),e[n].copy(i[n]);return this._count=t._count,this}clone(){return new s().copy(this)}};var Os=class extends Xi{constructor(t){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new Vt(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.linewidth=t.linewidth,this.linecap=t.linecap,this.linejoin=t.linejoin,this.fog=t.fog,this}},Ya=new H,$a=new H,uh=new Ie,rr=new Ns,Sa=new Fn,ql=new H,dh=new H,Za=class extends Xe{constructor(t=new Oe,e=new Os){super(),this.isLine=!0,this.type="Line",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,i=[0];for(let n=1,r=e.count;n<r;n++)Ya.fromBufferAttribute(e,n-1),$a.fromBufferAttribute(e,n),i[n]=i[n-1],i[n]+=Ya.distanceTo($a);t.setAttribute("lineDistance",new Te(i,1))}else te("Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.matrixWorld,r=t.params.Line.threshold,a=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Sa.copy(i.boundingSphere),Sa.applyMatrix4(n),Sa.radius+=r,t.ray.intersectsSphere(Sa)===!1)return;uh.copy(n).invert(),rr.copy(t.ray).applyMatrix4(uh);let o=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=this.isLineSegments?2:1,h=i.index,u=i.attributes.position;if(h!==null){let f=Math.max(0,a.start),p=Math.min(h.count,a.start+a.count);for(let g=f,m=p-1;g<m;g+=c){let x=h.getX(g),y=h.getX(g+1),A=Ta(this,t,rr,l,x,y,g);A&&e.push(A)}if(this.isLineLoop){let g=h.getX(p-1),m=h.getX(f),x=Ta(this,t,rr,l,g,m,p-1);x&&e.push(x)}}else{let f=Math.max(0,a.start),p=Math.min(u.count,a.start+a.count);for(let g=f,m=p-1;g<m;g+=c){let x=Ta(this,t,rr,l,g,g+1,g);x&&e.push(x)}if(this.isLineLoop){let g=Ta(this,t,rr,l,p-1,f,p-1);g&&e.push(g)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=n.length;r<a;r++){let o=n[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function Ta(s,t,e,i,n,r,a){let o=s.geometry.attributes.position;if(Ya.fromBufferAttribute(o,n),$a.fromBufferAttribute(o,r),e.distanceSqToSegment(Ya,$a,ql,dh)>i)return;ql.applyMatrix4(s.matrixWorld);let c=t.ray.origin.distanceTo(ql);if(!(c<t.near||c>t.far))return{distance:c,point:dh.clone().applyMatrix4(s.matrixWorld),index:a,face:null,faceIndex:null,barycoord:null,object:s}}var fh=new H,ph=new H,_r=class extends Za{constructor(t,e){super(t,e),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let t=this.geometry;if(t.index===null){let e=t.attributes.position,i=[];for(let n=0,r=e.count;n<r;n+=2)fh.fromBufferAttribute(e,n),ph.fromBufferAttribute(e,n+1),i[n]=n===0?0:i[n-1],i[n+1]=i[n]+fh.distanceTo(ph);t.setAttribute("lineDistance",new Te(i,1))}else te("LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}};var Us=class extends Xi{constructor(t){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Vt(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.alphaMap=t.alphaMap,this.size=t.size,this.sizeAttenuation=t.sizeAttenuation,this.fog=t.fog,this}},mh=new Ie,Jl=new Ns,Ea=new Fn,wa=new H,yn=class extends Xe{constructor(t=new Oe,e=new Us){super(),this.isPoints=!0,this.type="Points",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0?this.morphTargetInfluences=t.morphTargetInfluences.slice():this.morphTargetInfluences=void 0,t.morphTargetDictionary!==void 0?this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary):this.morphTargetDictionary=void 0,this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}intersectsFrustum(t){return t.intersectsObject(this)}raycast(t,e){let i=this.geometry,n=this.matrixWorld,r=t.params.Points.threshold,a=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Ea.copy(i.boundingSphere),Ea.applyMatrix4(n),Ea.radius+=r,t.ray.intersectsSphere(Ea)===!1)return;mh.copy(n).invert(),Jl.copy(t.ray).applyMatrix4(mh);let o=r/((this.scale.x+this.scale.y+this.scale.z)/3),l=o*o,c=i.index,d=i.attributes.position;if(c!==null){let u=Math.max(0,a.start),f=Math.min(c.count,a.start+a.count);for(let p=u,g=f;p<g;p++){let m=c.getX(p);wa.fromBufferAttribute(d,m),gh(wa,m,l,n,t,e,this)}}else{let u=Math.max(0,a.start),f=Math.min(d.count,a.start+a.count);for(let p=u,g=f;p<g;p++)wa.fromBufferAttribute(d,p),gh(wa,p,l,n,t,e,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,i=Object.keys(e);if(i.length>0){let n=e[i[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let r=0,a=n.length;r<a;r++){let o=n[r].name||String(r);this.morphTargetInfluences.push(0),this.morphTargetDictionary[o]=r}}}}};function gh(s,t,e,i,n,r,a){let o=Jl.distanceSqToPoint(s);if(o<e){let l=new H;Jl.closestPointToPoint(s,l),l.applyMatrix4(i);let c=n.ray.origin.distanceTo(l);if(c<n.near||c>n.far)return;r.push({distance:c,distanceToRay:Math.sqrt(o),point:l,index:t,face:null,faceIndex:null,barycoord:null,object:a})}}var yr=class extends xi{constructor(t=[],e=ns,i,n,r,a,o,l,c,h){super(t,e,i,n,r,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},vn=class extends xi{constructor(t,e,i,n,r,a,o,l,c){super(t,e,i,n,r,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var bn=class extends xi{constructor(t,e,i=Yi,n,r,a,o=ni,l=ni,c,h=xn,d=1){if(h!==xn&&h!==En)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let u={width:t,height:e,depth:d};super(u,n,r,a,o,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new Ps(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return e.compareFunction=this.compareFunction,e}},vr=class extends bn{constructor(t,e=Yi,i=ns,n,r,a=ni,o=ni,l,c=xn){let h={width:t,height:t,depth:1},d=[h,h,h,h,h,h];super(t,t,e,i,n,r,a,o,l,c),this.image=d,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},br=class extends xi{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},Yt=class s extends Oe{constructor(t=1,e=1,i=1,n=1,r=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:i,widthSegments:n,heightSegments:r,depthSegments:a};let o=this;n=Math.floor(n),r=Math.floor(r),a=Math.floor(a);let l=[],c=[],h=[],d=[],u=0,f=0;p("z","y","x",-1,-1,i,e,t,a,r,0),p("z","y","x",1,-1,i,e,-t,a,r,1),p("x","z","y",1,1,t,i,e,n,a,2),p("x","z","y",1,-1,t,i,-e,n,a,3),p("x","y","z",1,-1,t,e,i,n,r,4),p("x","y","z",-1,-1,t,e,-i,n,r,5),this.setIndex(l),this.setAttribute("position",new Te(c,3)),this.setAttribute("normal",new Te(h,3)),this.setAttribute("uv",new Te(d,2));function p(g,m,x,y,A,b,w,E,_,S,L){let I=b/_,C=w/S,R=b/2,k=w/2,N=E/2,X=_+1,z=S+1,q=0,rt=0,$=new H;for(let et=0;et<z;et++){let Z=et*C-k;for(let Tt=0;Tt<X;Tt++){let It=Tt*I-R;$[g]=It*y,$[m]=Z*A,$[x]=N,c.push($.x,$.y,$.z),$[g]=0,$[m]=0,$[x]=E>0?1:-1,h.push($.x,$.y,$.z),d.push(Tt/_),d.push(1-et/S),q+=1}}for(let et=0;et<S;et++)for(let Z=0;Z<_;Z++){let Tt=u+Z+X*et,It=u+Z+X*(et+1),K=u+(Z+1)+X*(et+1),pt=u+(Z+1)+X*et;l.push(Tt,It,pt),l.push(It,K,pt),rt+=6}o.addGroup(f,rt,L),f+=rt,u+=q}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},nn=class s extends Oe{constructor(t=1,e=1,i=4,n=8,r=1){super(),this.type="CapsuleGeometry",this.parameters={radius:t,height:e,capSegments:i,radialSegments:n,heightSegments:r},e=Math.max(0,e),i=Math.max(1,Math.floor(i)),n=Math.max(3,Math.floor(n)),r=Math.max(1,Math.floor(r));let a=[],o=[],l=[],c=[],h=e/2,d=Math.PI/2*t,u=e,f=2*d+u,p=i*2+r,g=n+1,m=new H,x=new H;for(let y=0;y<=p;y++){let A=0,b=0,w=0,E=0;if(y<=i){let L=y/i,I=L*Math.PI/2;b=-h-t*Math.cos(I),w=t*Math.sin(I),E=-t*Math.cos(I),A=L*d}else if(y<=i+r){let L=(y-i)/r;b=-h+L*e,w=t,E=0,A=d+L*u}else{let L=(y-i-r)/i,I=L*Math.PI/2;b=h+t*Math.sin(I),w=t*Math.cos(I),E=t*Math.sin(I),A=d+u+L*d}let _=Math.max(0,Math.min(1,A/f)),S=0;y===0?S=.5/n:y===p&&(S=-.5/n);for(let L=0;L<=n;L++){let I=L/n,C=I*Math.PI*2,R=Math.sin(C),k=Math.cos(C);x.x=-w*k,x.y=b,x.z=w*R,o.push(x.x,x.y,x.z),m.set(-w*k,E,w*R),m.normalize(),l.push(m.x,m.y,m.z),c.push(I+S,_)}if(y>0){let L=(y-1)*g;for(let I=0;I<n;I++){let C=L+I,R=L+I+1,k=y*g+I,N=y*g+I+1;a.push(C,R,k),a.push(R,N,k)}}}this.setIndex(a),this.setAttribute("position",new Te(o,3)),this.setAttribute("normal",new Te(l,3)),this.setAttribute("uv",new Te(c,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.radius,t.height,t.capSegments,t.radialSegments,t.heightSegments)}};var Bi=class s extends Oe{constructor(t=1,e=1,i=1,n=32,r=1,a=!1,o=0,l=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:i,radialSegments:n,heightSegments:r,openEnded:a,thetaStart:o,thetaLength:l};let c=this;n=Math.floor(n),r=Math.floor(r);let h=[],d=[],u=[],f=[],p=0,g=[],m=i/2,x=0;y(),a===!1&&(t>0&&A(!0),e>0&&A(!1)),this.setIndex(h),this.setAttribute("position",new Te(d,3)),this.setAttribute("normal",new Te(u,3)),this.setAttribute("uv",new Te(f,2));function y(){let b=new H,w=new H,E=0,_=(e-t)/i;for(let S=0;S<=r;S++){let L=[],I=S/r,C=I*(e-t)+t;for(let R=0;R<=n;R++){let k=R/n,N=k*l+o,X=Math.sin(N),z=Math.cos(N);w.x=C*X,w.y=-I*i+m,w.z=C*z,d.push(w.x,w.y,w.z),b.set(X,_,z).normalize(),u.push(b.x,b.y,b.z),f.push(k,1-I),L.push(p++)}g.push(L)}for(let S=0;S<n;S++)for(let L=0;L<r;L++){let I=g[L][S],C=g[L+1][S],R=g[L+1][S+1],k=g[L][S+1];(t>0||L!==0)&&(h.push(I,C,k),E+=3),(e>0||L!==r-1)&&(h.push(C,R,k),E+=3)}c.addGroup(x,E,0),x+=E}function A(b){let w=p,E=new Wt,_=new H,S=0,L=b===!0?t:e,I=b===!0?1:-1;for(let R=1;R<=n;R++)d.push(0,m*I,0),u.push(0,I,0),f.push(.5,.5),p++;let C=p;for(let R=0;R<=n;R++){let N=R/n*l+o,X=Math.cos(N),z=Math.sin(N);_.x=L*z,_.y=m*I,_.z=L*X,d.push(_.x,_.y,_.z),u.push(0,I,0),E.x=X*.5+.5,E.y=z*.5*I+.5,f.push(E.x,E.y),p++}for(let R=0;R<n;R++){let k=w+R,N=C+R;b===!0?h.push(N,N+1,k):h.push(N+1,N,k),S+=3}c.addGroup(x,S,b===!0?1:2),x+=S}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},Mn=class s extends Bi{constructor(t=1,e=1,i=32,n=1,r=!1,a=0,o=Math.PI*2){super(0,t,e,i,n,r,a,o),this.type="ConeGeometry",this.parameters={radius:t,height:e,radialSegments:i,heightSegments:n,openEnded:r,thetaStart:a,thetaLength:o}}static fromJSON(t){return new s(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}};var ri=class s extends Oe{constructor(t=1,e=1,i=1,n=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:i,heightSegments:n};let r=t/2,a=e/2,o=Math.floor(i),l=Math.floor(n),c=o+1,h=l+1,d=t/o,u=e/l,f=[],p=[],g=[],m=[];for(let x=0;x<h;x++){let y=x*u-a;for(let A=0;A<c;A++){let b=A*d-r;p.push(b,-y,0),g.push(0,0,1),m.push(A/o),m.push(1-x/l)}}for(let x=0;x<l;x++)for(let y=0;y<o;y++){let A=y+c*x,b=y+c*(x+1),w=y+1+c*(x+1),E=y+1+c*x;f.push(A,b,E),f.push(b,w,E)}this.setIndex(f),this.setAttribute("position",new Te(p,3)),this.setAttribute("normal",new Te(g,3)),this.setAttribute("uv",new Te(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.width,t.height,t.widthSegments,t.heightSegments)}};var ze=class s extends Oe{constructor(t=1,e=32,i=16,n=0,r=Math.PI*2,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:i,phiStart:n,phiLength:r,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),i=Math.max(2,Math.floor(i));let l=Math.min(a+o,Math.PI),c=0,h=[],d=new H,u=new H,f=[],p=[],g=[],m=[];for(let x=0;x<=i;x++){let y=[],A=x/i,b=a+A*o,w=t*Math.cos(b),E=Math.sqrt(t*t-w*w),_=0;x===0&&a===0?_=.5/e:x===i&&l===Math.PI&&(_=-.5/e);for(let S=0;S<=e;S++){let L=S/e,I=n+L*r;d.x=-E*Math.cos(I),d.y=w,d.z=E*Math.sin(I),p.push(d.x,d.y,d.z),u.copy(d).normalize(),g.push(u.x,u.y,u.z),m.push(L+_,1-A),y.push(c++)}h.push(y)}for(let x=0;x<i;x++)for(let y=0;y<e;y++){let A=h[x][y+1],b=h[x][y],w=h[x+1][y],E=h[x+1][y+1];(x!==0||a>0)&&f.push(A,b,E),(x!==i-1||l<Math.PI)&&f.push(b,w,E)}this.setIndex(f),this.setAttribute("position",new Te(p,3)),this.setAttribute("normal",new Te(g,3)),this.setAttribute("uv",new Te(m,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}};var _i=class s extends Oe{constructor(t=1,e=.4,i=12,n=48,r=Math.PI*2,a=0,o=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:i,tubularSegments:n,arc:r,thetaStart:a,thetaLength:o},i=Math.floor(i),n=Math.floor(n);let l=[],c=[],h=[],d=[],u=new H,f=new H,p=new H;for(let g=0;g<=i;g++){let m=a+g/i*o;for(let x=0;x<=n;x++){let y=x/n*r;f.x=(t+e*Math.cos(m))*Math.cos(y),f.y=(t+e*Math.cos(m))*Math.sin(y),f.z=e*Math.sin(m),c.push(f.x,f.y,f.z),u.x=t*Math.cos(y),u.y=t*Math.sin(y),p.subVectors(f,u).normalize(),h.push(p.x,p.y,p.z),d.push(x/n),d.push(g/i)}}for(let g=1;g<=i;g++)for(let m=1;m<=n;m++){let x=(n+1)*g+m-1,y=(n+1)*(g-1)+m-1,A=(n+1)*(g-1)+m,b=(n+1)*g+m;l.push(x,y,b),l.push(y,A,b)}this.setIndex(l),this.setAttribute("position",new Te(c,3)),this.setAttribute("normal",new Te(h,3)),this.setAttribute("uv",new Te(d,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new s(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}};function as(s){let t={};for(let e in s){t[e]={};for(let i in s[e]){let n=s[e][i];if(xh(n))n.isRenderTargetTexture?(te("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][i]=null):t[e][i]=n.clone();else if(Array.isArray(n))if(xh(n[0])){let r=[];for(let a=0,o=n.length;a<o;a++)r[a]=n[a].clone();t[e][i]=r}else t[e][i]=n.slice();else t[e][i]=n}}return t}function di(s){let t={};for(let e=0;e<s.length;e++){let i=as(s[e]);for(let n in i)t[n]=i[n]}return t}function xh(s){return s&&(s.isColor||s.isMatrix3||s.isMatrix4||s.isVector2||s.isVector3||s.isVector4||s.isTexture||s.isQuaternion)}function Jd(s){let t=[];for(let e=0;e<s.length;e++)t.push(s[e].clone());return t}function bc(s){let t=s.getRenderTarget();return t===null?s.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:pe.workingColorSpace}var An={clone:as,merge:di},jd=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Qd=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Fe=class extends Xi{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=jd,this.fragmentShader=Qd,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=as(t.uniforms),this.uniformsGroups=Jd(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let n in this.uniforms){let a=this.uniforms[n].value;a&&a.isTexture?e.uniforms[n]={type:"t",value:a.toJSON(t).uuid}:a&&a.isColor?e.uniforms[n]={type:"c",value:a.getHex()}:a&&a.isVector2?e.uniforms[n]={type:"v2",value:a.toArray()}:a&&a.isVector3?e.uniforms[n]={type:"v3",value:a.toArray()}:a&&a.isVector4?e.uniforms[n]={type:"v4",value:a.toArray()}:a&&a.isMatrix3?e.uniforms[n]={type:"m3",value:a.toArray()}:a&&a.isMatrix4?e.uniforms[n]={type:"m4",value:a.toArray()}:e.uniforms[n]={value:a}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let i={};for(let n in this.extensions)this.extensions[n]===!0&&(i[n]=!0);return Object.keys(i).length>0&&(e.extensions=i),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let i in t.uniforms){let n=t.uniforms[i];switch(this.uniforms[i]={},n.type){case"t":this.uniforms[i].value=e[n.value]||null;break;case"c":this.uniforms[i].value=new Vt().setHex(n.value);break;case"v2":this.uniforms[i].value=new Wt().fromArray(n.value);break;case"v3":this.uniforms[i].value=new H().fromArray(n.value);break;case"v4":this.uniforms[i].value=new Be().fromArray(n.value);break;case"m3":this.uniforms[i].value=new re().fromArray(n.value);break;case"m4":this.uniforms[i].value=new Ie().fromArray(n.value);break;default:this.uniforms[i].value=n.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let i in t.extensions)this.extensions[i]=t.extensions[i];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},Fs=class extends Fe{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}},ke=class extends Xi{constructor(t){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Vt(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Vt(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=Zo,this.normalScale=new Wt(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new _n,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.defines={STANDARD:""},this.color.copy(t.color),this.roughness=t.roughness,this.metalness=t.metalness,this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.roughnessMap=t.roughnessMap,this.metalnessMap=t.metalnessMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.envMapIntensity=t.envMapIntensity,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}},Mr=class extends ke{constructor(t){super(),this.isMeshPhysicalMaterial=!0,this.defines={STANDARD:"",PHYSICAL:""},this.type="MeshPhysicalMaterial",this.anisotropyRotation=0,this.anisotropyMap=null,this.clearcoatMap=null,this.clearcoatRoughness=0,this.clearcoatRoughnessMap=null,this.clearcoatNormalScale=new Wt(1,1),this.clearcoatNormalMap=null,this.diffuseRoughnessMap=null,this.ior=1.5,Object.defineProperty(this,"reflectivity",{get:function(){return xe(2.5*(this.ior-1)/(this.ior+1),0,1)},set:function(e){this.ior=(1+.4*e)/(1-.4*e)}}),this.iridescenceMap=null,this.iridescenceIOR=1.3,this.iridescenceThicknessMinimum=100,this.iridescenceThicknessMaximum=400,this.iridescenceThicknessMap=null,this.sheenColor=new Vt(0),this.sheenColorMap=null,this.sheenRoughness=1,this.sheenRoughnessMap=null,this.transmissionMap=null,this.thickness=0,this.thicknessMap=null,this.attenuationDistance=1/0,this.attenuationColor=new Vt(1,1,1),this.specularIntensity=1,this.specularIntensityMap=null,this.specularColor=new Vt(1,1,1),this.specularColorMap=null,this._anisotropy=0,this._clearcoat=0,this._diffuseRoughness=0,this._dispersion=0,this._iridescence=0,this._retroreflectivity=0,this._sheen=0,this._transmission=0,this.setValues(t)}get anisotropy(){return this._anisotropy}set anisotropy(t){this._anisotropy>0!=t>0&&this.version++,this._anisotropy=t}get clearcoat(){return this._clearcoat}set clearcoat(t){this._clearcoat>0!=t>0&&this.version++,this._clearcoat=t}get diffuseRoughness(){return this._diffuseRoughness}set diffuseRoughness(t){this._diffuseRoughness>0!=t>0&&this.version++,this._diffuseRoughness=t}get iridescence(){return this._iridescence}set iridescence(t){this._iridescence>0!=t>0&&this.version++,this._iridescence=t}get dispersion(){return this._dispersion}set dispersion(t){this._dispersion>0!=t>0&&this.version++,this._dispersion=t}get retroreflectivity(){return this._retroreflectivity}set retroreflectivity(t){this._retroreflectivity>0!=t>0&&this.version++,this._retroreflectivity=t}get sheen(){return this._sheen}set sheen(t){this._sheen>0!=t>0&&this.version++,this._sheen=t}get transmission(){return this._transmission}set transmission(t){this._transmission>0!=t>0&&this.version++,this._transmission=t}get iridescenceThicknessRange(){return jn('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),[this.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum]}set iridescenceThicknessRange(t){jn('MeshPhysicalMaterial: The "iridescenceThicknessRange" property has been replaced by "iridescenceThicknessMinimum" and "iridescenceThicknessMaximum".'),this.iridescenceThicknessMinimum=t[0],this.iridescenceThicknessMaximum=t[1]}copy(t){return super.copy(t),this.defines={STANDARD:"",PHYSICAL:""},this.anisotropy=t.anisotropy,this.anisotropyRotation=t.anisotropyRotation,this.anisotropyMap=t.anisotropyMap,this.clearcoat=t.clearcoat,this.clearcoatMap=t.clearcoatMap,this.clearcoatRoughness=t.clearcoatRoughness,this.clearcoatRoughnessMap=t.clearcoatRoughnessMap,this.clearcoatNormalMap=t.clearcoatNormalMap,this.clearcoatNormalScale.copy(t.clearcoatNormalScale),this.diffuseRoughness=t.diffuseRoughness,this.diffuseRoughnessMap=t.diffuseRoughnessMap,this.dispersion=t.dispersion,this.ior=t.ior,this.iridescence=t.iridescence,this.iridescenceMap=t.iridescenceMap,this.iridescenceIOR=t.iridescenceIOR,this.iridescenceThicknessMinimum=t.iridescenceThicknessMinimum,this.iridescenceThicknessMaximum=t.iridescenceThicknessMaximum,this.iridescenceThicknessMap=t.iridescenceThicknessMap,this.retroreflectivity=t.retroreflectivity,this.sheen=t.sheen,this.sheenColor.copy(t.sheenColor),this.sheenColorMap=t.sheenColorMap,this.sheenRoughness=t.sheenRoughness,this.sheenRoughnessMap=t.sheenRoughnessMap,this.transmission=t.transmission,this.transmissionMap=t.transmissionMap,this.thickness=t.thickness,this.thicknessMap=t.thicknessMap,this.attenuationDistance=t.attenuationDistance,this.attenuationColor.copy(t.attenuationColor),this.specularIntensity=t.specularIntensity,this.specularIntensityMap=t.specularIntensityMap,this.specularColor.copy(t.specularColor),this.specularColorMap=t.specularColorMap,this}};var Ka=class extends Xi{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=$h,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},Ja=class extends Xi{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};function Ms(s,t){return!s||s.constructor===t?s:typeof t.BYTES_PER_ELEMENT=="number"?new t(s):Array.prototype.slice.call(s)}function Aa(s){return s!==void 0&&s.inTangents!==void 0&&s.outTangents!==void 0}var Bn=class{constructor(t,e,i,n){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=n!==void 0?n:new e.constructor(i),this.sampleValues=e,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,i=this._cachedIndex,n=e[i],r=e[i-1];i:{t:{let a;e:{n:if(!(t<n)){for(let o=i+2;;){if(n===void 0){if(t<r)break n;return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===o)break;if(r=n,n=e[++i],t<n)break t}a=e.length;break e}if(!(t>=r)){let o=e[1];t<o&&(i=2,r=o);for(let l=i-2;;){if(r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(n=r,r=e[--i-1],t>=r)break t}a=i,i=0;break e}break i}for(;i<a;){let o=i+a>>>1;t<e[o]?a=o:i=o+1}if(n=e[i],r=e[i-1],r===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===void 0)return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,r,n)}return this.interpolate_(i,r,t,n)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,i=this.sampleValues,n=this.valueSize,r=t*n;for(let a=0;a!==n;++a)e[a]=i[r+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},ja=class extends Bn{constructor(t,e,i,n){super(t,e,i,n),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:$l,endingEnd:$l}}intervalChanged_(t,e,i){let n=this.parameterPositions,r=t-2,a=t+1,o=n[r],l=n[a];if(o===void 0)switch(this.getSettings_().endingStart){case Zl:r=t,o=2*e-i;break;case Kl:r=n.length-2,o=e+n[r]-n[r+1];break;default:r=t,o=i}if(l===void 0)switch(this.getSettings_().endingEnd){case Zl:a=t,l=2*i-e;break;case Kl:a=1,l=i+n[1]-n[0];break;default:a=t-1,l=e}let c=(i-e)*.5,h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-i),this._offsetPrev=r*h,this._offsetNext=a*h}interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,d=this._offsetNext,u=this._weightPrev,f=this._weightNext,p=(i-e)/(n-e),g=p*p,m=g*p,x=-u*m+2*u*g-u*p,y=(1+u)*m+(-1.5-2*u)*g+(-.5+u)*p+1,A=(-1-f)*m+(1.5+f)*g+.5*p,b=f*m-f*g;for(let w=0;w!==o;++w)r[w]=x*a[h+w]+y*a[c+w]+A*a[l+w]+b*a[d+w];return r}},Qa=class extends Bn{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(i-e)/(n-e),d=1-h;for(let u=0;u!==o;++u)r[u]=a[c+u]*d+a[l+u]*h;return r}},to=class extends Bn{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t){return this.copySampleValue_(t-1)}},eo=class extends Bn{interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this.inTangents,d=this.outTangents;if(!h||!d){let p=(i-e)/(n-e),g=1-p;for(let m=0;m!==o;++m)r[m]=a[c+m]*g+a[l+m]*p;return r}let u=o*2,f=t-1;for(let p=0;p!==o;++p){let g=a[c+p],m=a[l+p],x=f*u+p*2,y=d[x],A=d[x+1],b=t*u+p*2,w=h[b],E=h[b+1],_=ef(i,e,y,w,n);r[p]=uu(_,g,A,E,m)}return r}};function uu(s,t,e,i,n){let r=1-s;return r*r*r*t+3*r*r*s*e+3*r*s*s*i+s*s*s*n}function tf(s,t,e,i,n){let r=1-s;return 3*r*r*(e-t)+6*r*s*(i-e)+3*s*s*(n-i)}function ef(s,t,e,i,n){let r=(s-t)/(n-t);for(let a=0;a<8;a++){let o=uu(r,t,e,i,n)-s;if(Math.abs(o)<1e-10)break;let l=tf(r,t,e,i,n);if(Math.abs(l)<1e-10)break;r=Math.max(0,Math.min(1,r-o/l))}return r}var Li=class{constructor(t,e,i,n){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Ms(e,this.TimeBufferType),this.values=Ms(i,this.ValueBufferType),this.setInterpolation(n||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,i;if(e.toJSON!==this.toJSON)i=e.toJSON(t);else{i={name:t.name,times:Ms(t.times,Array),values:Ms(t.values,Array)};let n=t.getInterpolation();n!==t.DefaultInterpolation&&(i.interpolation=n),Aa(t.settings)&&(i.settings={inTangents:Ms(t.settings.inTangents,Array),outTangents:Ms(t.settings.outTangents,Array)})}return i.type=t.ValueTypeName,i}InterpolantFactoryMethodDiscrete(t){return new to(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new Qa(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new ja(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new eo(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case ar:e=this.InterpolantFactoryMethodDiscrete;break;case za:e=this.InterpolantFactoryMethodLinear;break;case Pa:e=this.InterpolantFactoryMethodSmooth;break;case Yl:e=this.InterpolantFactoryMethodBezier;break}if(e===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return te("KeyframeTrack:",i),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return ar;case this.InterpolantFactoryMethodLinear:return za;case this.InterpolantFactoryMethodSmooth:return Pa;case this.InterpolantFactoryMethodBezier:return Yl}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]+=t;Aa(this.settings)&&(_h(this.settings.inTangents,t),_h(this.settings.outTangents,t))}return this}scale(t){if(t!==1){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]*=t;Aa(this.settings)&&(yh(this.settings.inTangents,t),yh(this.settings.outTangents,t))}return this}trim(t,e){let i=this.times,n=i.length,r=0,a=n-1;for(;r!==n&&i[r]<t;)++r;for(;a!==-1&&i[a]>e;)--a;if(++a,r!==0||a!==n){r>=a&&(a=Math.max(a,1),r=a-1);let o=this.getValueSize();this.times=i.slice(r,a),this.values=this.values.slice(r*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(ie("KeyframeTrack: Invalid value size in track.",this),t=!1);let i=this.times,n=this.values,r=i.length;r===0&&(ie("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==r;o++){let l=i[o];if(typeof l=="number"&&isNaN(l)){ie("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){ie("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(n!==void 0&&Id(n))for(let o=0,l=n.length;o!==l;++o){let c=n[o];if(isNaN(c)){ie("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),i=this.getValueSize(),n=this.getInterpolation()===Pa,r=t.length-1,a=1;for(let o=1;o<r;++o){let l=!1,c=t[o],h=t[o+1];if(c!==h&&(o!==1||c!==t[0]))if(n)l=!0;else{let d=o*i,u=d-i,f=d+i;for(let p=0;p!==i;++p){let g=e[d+p];if(g!==e[u+p]||g!==e[f+p]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let d=o*i,u=a*i;for(let f=0;f!==i;++f)e[u+f]=e[d+f]}++a}}if(r>0){t[a]=t[r];for(let o=r*i,l=a*i,c=0;c!==i;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*i)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),i=this.constructor,n=new i(this.name,t,e);return n.createInterpolant=this.createInterpolant,Aa(this.settings)&&(n.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),n}};function _h(s,t){for(let e=0,i=s.length;e!==i;e+=2)s[e]+=t}function yh(s,t){for(let e=0,i=s.length;e!==i;e+=2)s[e]*=t}Li.prototype.ValueTypeName="";Li.prototype.TimeBufferType=Float32Array;Li.prototype.ValueBufferType=Float32Array;Li.prototype.DefaultInterpolation=za;var zn=class extends Li{constructor(t,e,i){super(t,e,i)}};zn.prototype.ValueTypeName="bool";zn.prototype.ValueBufferType=Array;zn.prototype.DefaultInterpolation=ar;zn.prototype.InterpolantFactoryMethodLinear=void 0;zn.prototype.InterpolantFactoryMethodSmooth=void 0;var io=class extends Li{constructor(t,e,i,n){super(t,e,i,n)}};io.prototype.ValueTypeName="color";var no=class extends Li{constructor(t,e,i,n){super(t,e,i,n)}};no.prototype.ValueTypeName="number";var so=class extends Bn{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let r=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(i-e)/(n-e),c=t*o;for(let h=c+o;c!==h;c+=4)en.slerpFlat(r,0,a,c-o,a,c,l);return r}},Sr=class extends Li{constructor(t,e,i,n){super(t,e,i,n)}InterpolantFactoryMethodLinear(t){return new so(this.times,this.values,this.getValueSize(),t)}};Sr.prototype.ValueTypeName="quaternion";Sr.prototype.InterpolantFactoryMethodSmooth=void 0;var Hn=class extends Li{constructor(t,e,i){super(t,e,i)}};Hn.prototype.ValueTypeName="string";Hn.prototype.ValueBufferType=Array;Hn.prototype.DefaultInterpolation=ar;Hn.prototype.InterpolantFactoryMethodLinear=void 0;Hn.prototype.InterpolantFactoryMethodSmooth=void 0;var ro=class extends Li{constructor(t,e,i,n){super(t,e,i,n)}};ro.prototype.ValueTypeName="vector";var ao=class{constructor(t,e,i){let n=this,r=!1,a=0,o=0,l,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=i,this._abortController=null,this.itemStart=function(h){o++,r===!1&&n.onStart!==void 0&&n.onStart(h,a,o),r=!0},this.itemEnd=function(h){a++,n.onProgress!==void 0&&n.onProgress(h,a,o),a===o&&(r=!1,n.onLoad!==void 0&&n.onLoad())},this.itemError=function(h){n.onError!==void 0&&n.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),l?l(h):h},this.setURLModifier=function(h){return l=h,this},this.addHandler=function(h,d){return c.push(h,d),this},this.removeHandler=function(h){let d=c.indexOf(h);return d!==-1&&c.splice(d,2),this},this.getHandler=function(h){for(let d=0,u=c.length;d<u;d+=2){let f=c[d],p=c[d+1];if(f.global&&(f.lastIndex=0),f.test(h))return p}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},du=new ao,oo=class{constructor(t){this.manager=t!==void 0?t:du,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},this.priority="auto",this.cache="default",typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let i=this;return new Promise(function(n,r){i.load(t,n,e,r)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}setPriority(t){return this.priority=t,this}setCache(t){return this.cache=t,this}abort(){return this}};oo.DEFAULT_MATERIAL_NAME="__DEFAULT";var ks=class extends Xe{static registerNode(t){this.prototype._lightNode=t}constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new Vt(t),this.intensity=e}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},Tr=class extends ks{constructor(t,e,i){super(t,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Xe.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Vt(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},Xl=new Ie,vh=new H,bh=new H,Er=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Wt(512,512),this.mapType=Ei,this.map=null,this.mapPass=null,this.matrix=new Ie,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new kn,this._frameExtents=new Wt(1,1),this._viewportCount=1,this._viewports=[new Be(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera;vh.setFromMatrixPosition(t.matrixWorld),e.position.copy(vh),bh.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(bh),e.updateMatrixWorld(),this._updateMatrix(e,this.matrix,this._frustum)}_updateMatrix(t,e,i,n){Xl.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),i.setFromProjectionMatrix(Xl,t.coordinateSystem,t.reversedDepth);let r=this._frameExtents,a=n?n.z/r.x:1,o=n?n.w/r.y:1,l=n?n.x/r.x:0,c=n?n.y/r.y:0;t.coordinateSystem===Rs||t.reversedDepth?e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):e.set(.5*a,0,0,.5*a+l,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),e.multiply(Xl)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.mapType=t.mapType,this.biasNode=t.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return t.intensity=this.intensity,t.bias=this.bias,t.normalBias=this.normalBias,t.radius=this.radius,t.blurSamples=this.blurSamples,t.mapSize=this.mapSize.toArray(),t.mapType=this.mapType,t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},Ra=new H,Ca=new en,Qi=new H,wr=class extends Xe{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Ie,this.projectionMatrix=new Ie,this.projectionMatrixInverse=new Ie,this.coordinateSystem=ki,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(Ra,Ca,Qi),Qi.x===1&&Qi.y===1&&Qi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Ra,Ca,Qi.set(1,1,1)).invert()}updateWorldMatrix(t,e,i=!1){super.updateWorldMatrix(t,e,i),this.matrixWorld.decompose(Ra,Ca,Qi),Qi.x===1&&Qi.y===1&&Qi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Ra,Ca,Qi.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},On=new H,Mh=new Wt,Sh=new Wt,ui=class extends wr{constructor(t=50,e=1,i=.1,n=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=i,this.far=n,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=Ha*2*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(Sl*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return Ha*2*Math.atan(Math.tan(Sl*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,i){On.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(On.x,On.y).multiplyScalar(-t/On.z),On.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(On.x,On.y).multiplyScalar(-t/On.z)}getViewSize(t,e){return this.getViewBounds(t,Mh,Sh),e.subVectors(Sh,Mh)}setViewOffset(t,e,i,n,r,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=n,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(Sl*.5*this.fov)/this.zoom,i=2*e,n=this.aspect*i,r=-.5*n,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;r+=a.offsetX*n/l,e-=a.offsetY*i/c,n*=a.width/l,i*=a.height/c}let o=this.filmOffset;o!==0&&(r+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(r,r+n,e,e-i,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}};var jl=class extends Er{constructor(){super(new ui(90,1,.5,500)),this.isPointLightShadow=!0}},Bs=class extends ks{constructor(t,e,i=0,n=2){super(t,e),this.isPointLight=!0,this.type="PointLight",this.distance=i,this.decay=n,this.shadow=new jl}get power(){return this.intensity*4*Math.PI}set power(t){this.intensity=t/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(t,e){return super.copy(t,e),this.distance=t.distance,this.decay=t.decay,this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.distance=this.distance,e.object.decay=this.decay,e.object.shadow=this.shadow.toJSON(),e}},Qn=class extends wr{constructor(t=-1,e=1,i=1,n=-1,r=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=i,this.bottom=n,this.near=r,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,i,n,r,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=n,this.view.width=r,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,n=(this.top+this.bottom)/2,r=i-t,a=i+t,o=n+e,l=n-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;r+=c*this.view.offsetX,a=r+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(r,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},Ql=class extends Er{constructor(){super(new Qn(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},zs=class extends ks{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Xe.DEFAULT_UP),this.updateMatrix(),this.target=new Xe,this.shadow=new Ql}dispose(){super.dispose(),this.shadow.dispose()}copy(t){return super.copy(t),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}};var Ss=-90,Ts=1,Hs=class extends Xe{constructor(t,e,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let n=new ui(Ss,Ts,t,e);n.layers=this.layers,this.add(n);let r=new ui(Ss,Ts,t,e);r.layers=this.layers,this.add(r);let a=new ui(Ss,Ts,t,e);a.layers=this.layers,this.add(a);let o=new ui(Ss,Ts,t,e);o.layers=this.layers,this.add(o);let l=new ui(Ss,Ts,t,e);l.layers=this.layers,this.add(l);let c=new ui(Ss,Ts,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[i,n,r,a,o,l]=e;for(let c of e)this.remove(c);if(t===ki)i.up.set(0,1,0),i.lookAt(1,0,0),n.up.set(0,1,0),n.lookAt(-1,0,0),r.up.set(0,0,-1),r.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else if(t===Rs)i.up.set(0,-1,0),i.lookAt(-1,0,0),n.up.set(0,-1,0),n.lookAt(1,0,0),r.up.set(0,0,1),r.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:n}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[r,a,o,l,c,h]=this.children,d=t.getRenderTarget(),u=t.getActiveCubeFace(),f=t.getActiveMipmapLevel(),p=t.xr.enabled;t.xr.enabled=!1;let g=i.texture.mipmapsAutoUpdate;i.texture.mipmapsAutoUpdate=!1;let m=!1;t.isWebGLRenderer===!0?m=t.state.buffers.depth.getReversed():m=t.reversedDepthBuffer,t.setRenderTarget(i,0,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,r),t.setRenderTarget(i,1,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(i,2,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(i,3,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(i,4,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),i.texture.mipmapsAutoUpdate=g,t.setRenderTarget(i,5,n),m&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(d,u,f),t.xr.enabled=p,i.texture.needsPMREMUpdate=!0}},lo=class extends ui{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t,this.perCameraFrustumCulled=!1}},Ar=class{constructor(){this._previousTime=0,this._currentTime=0,this._startTime=performance.now(),this._delta=0,this._elapsed=0,this._timescale=1,this._document=null,this._pageVisibilityHandler=null}connect(t){this._document=t,t.hidden!==void 0&&(this._pageVisibilityHandler=nf.bind(this),t.addEventListener("visibilitychange",this._pageVisibilityHandler,!1))}disconnect(){this._pageVisibilityHandler!==null&&(this._document.removeEventListener("visibilitychange",this._pageVisibilityHandler),this._pageVisibilityHandler=null),this._document=null}getDelta(){return this._delta/1e3}getElapsed(){return this._elapsed/1e3}getTimescale(){return this._timescale}setTimescale(t){return this._timescale=t,this}reset(){return this._currentTime=performance.now()-this._startTime,this}dispose(){this.disconnect()}update(t){return this._pageVisibilityHandler!==null&&this._document.hidden===!0?this._delta=0:(this._previousTime=this._currentTime,this._currentTime=(t!==void 0?t:performance.now())-this._startTime,this._delta=(this._currentTime-this._previousTime)*this._timescale,this._elapsed+=this._delta),this}};function nf(){this._document.hidden===!1&&this.reset()}var Mc="\\[\\]\\.:\\/",sf=new RegExp("["+Mc+"]","g"),Sc="[^"+Mc+"]",rf="[^"+Mc.replace("\\.","")+"]",af=/((?:WC+[\/:])*)/.source.replace("WC",Sc),of=/(WCOD+)?/.source.replace("WCOD",rf),lf=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Sc),cf=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Sc),hf=new RegExp("^"+af+of+lf+cf+"$"),uf=["material","materials","bones","map"],tc=class{constructor(t,e,i){let n=i||Ue.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,n)}getValue(t,e){this.bind();let i=this._targetGroup.nCachedObjects_,n=this._bindings[i];n!==void 0&&n.getValue(t,e)}setValue(t,e){let i=this._bindings;for(let n=this._targetGroup.nCachedObjects_,r=i.length;n!==r;++n)i[n].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].unbind()}},Ue=class s{constructor(t,e,i){this.path=e,this.parsedPath=i||s.parseTrackName(e),this.node=s.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,i){return t&&t.isAnimationObjectGroup?new s.Composite(t,e,i):new s(t,e,i)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(sf,"")}static parseTrackName(t){let e=hf.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let i={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},n=i.nodeName&&i.nodeName.lastIndexOf(".");if(n!==void 0&&n!==-1){let r=i.nodeName.substring(n+1);uf.indexOf(r)!==-1&&(i.nodeName=i.nodeName.substring(0,n),i.objectName=r)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return i}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let i=t.skeleton.getBoneByName(e);if(i!==void 0)return i}if(t.children){let i=function(r){for(let a=0;a<r.length;a++){let o=r[a];if(o.name===e||o.uuid===e)return o;let l=i(o.children);if(l)return l}return null},n=i(t.children);if(n)return n}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)t[e++]=i[n]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)i[n]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)i[n]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,r=i.length;n!==r;++n)i[n]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,i=e.objectName,n=e.propertyName,r=e.propertyIndex;if(t||(t=s.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){te("PropertyBinding: No target node found for track: "+this.path+".");return}if(i){let c=e.objectIndex;switch(i){case"materials":if(!t.material){ie("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){ie("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){ie("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){ie("PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){ie("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[i]===void 0){ie("PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[i]}if(c!==void 0){if(t[c]===void 0){ie("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[c]}}let a=t[n];if(a===void 0){let c=e.nodeName;ie("PropertyBinding: Trying to update property for track: "+c+"."+n+" but it wasn't found.",t);return}let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(r!==void 0){if(n==="morphTargetInfluences"){if(!t.geometry){ie("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){ie("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[r]!==void 0&&(r=t.morphTargetDictionary[r])}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=r}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=n;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};Ue.Composite=tc;Ue.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};Ue.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};Ue.prototype.GetterByBindingType=[Ue.prototype._getValue_direct,Ue.prototype._getValue_array,Ue.prototype._getValue_arrayElement,Ue.prototype._getValue_toArray];Ue.prototype.SetterByBindingTypeAndVersioning=[[Ue.prototype._setValue_direct,Ue.prototype._setValue_direct_setNeedsUpdate,Ue.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[Ue.prototype._setValue_array,Ue.prototype._setValue_array_setNeedsUpdate,Ue.prototype._setValue_array_setMatrixWorldNeedsUpdate],[Ue.prototype._setValue_arrayElement,Ue.prototype._setValue_arrayElement_setNeedsUpdate,Ue.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[Ue.prototype._setValue_fromArray,Ue.prototype._setValue_fromArray_setNeedsUpdate,Ue.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Bx=new Float32Array(1);var ec=class{static{this.prototype.isMatrix2=!0}constructor(t,e,i,n){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,i,n)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let i=0;i<4;i++)this.elements[i]=t[i+e];return this}set(t,e,i,n){let r=this.elements;return r[0]=t,r[2]=e,r[1]=i,r[3]=n,this}};function Tc(s,t,e,i){let n=df(i);switch(e){case fc:return s*t;case mc:return s*t/n.components*n.byteLength;case go:return s*t/n.components*n.byteLength;case Wn:return s*t*2/n.components*n.byteLength;case xo:return s*t*2/n.components*n.byteLength;case pc:return s*t*3/n.components*n.byteLength;case Zi:return s*t*4/n.components*n.byteLength;case _o:return s*t*4/n.components*n.byteLength;case Or:case Ur:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*8;case Fr:case kr:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*16;case vo:case Mo:return Math.max(s,16)*Math.max(t,8)/4;case yo:case bo:return Math.max(s,8)*Math.max(t,8)/2;case So:case To:case wo:case Ao:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*8;case Eo:case Br:case Ro:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*16;case Co:return Math.floor((s+3)/4)*Math.floor((t+3)/4)*16;case Po:return Math.floor((s+4)/5)*Math.floor((t+3)/4)*16;case Io:return Math.floor((s+4)/5)*Math.floor((t+4)/5)*16;case Lo:return Math.floor((s+5)/6)*Math.floor((t+4)/5)*16;case Do:return Math.floor((s+5)/6)*Math.floor((t+5)/6)*16;case No:return Math.floor((s+7)/8)*Math.floor((t+4)/5)*16;case Oo:return Math.floor((s+7)/8)*Math.floor((t+5)/6)*16;case Uo:return Math.floor((s+7)/8)*Math.floor((t+7)/8)*16;case Fo:return Math.floor((s+9)/10)*Math.floor((t+4)/5)*16;case ko:return Math.floor((s+9)/10)*Math.floor((t+5)/6)*16;case Bo:return Math.floor((s+9)/10)*Math.floor((t+7)/8)*16;case zo:return Math.floor((s+9)/10)*Math.floor((t+9)/10)*16;case Ho:return Math.floor((s+11)/12)*Math.floor((t+9)/10)*16;case Go:return Math.floor((s+11)/12)*Math.floor((t+11)/12)*16;case Vo:case Wo:case qo:return Math.ceil(s/4)*Math.ceil(t/4)*16;case Xo:case Yo:return Math.ceil(s/4)*Math.ceil(t/4)*8;case zr:case $o:return Math.ceil(s/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}function df(s){switch(s){case Ei:case cc:return{byteLength:1,components:1};case Ws:case hc:case Je:return{byteLength:2,components:1};case po:case mo:return{byteLength:2,components:4};case Yi:case fo:case $i:return{byteLength:4,components:1};case uc:case dc:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${s}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"187"}}));typeof window<"u"&&(window.__THREE__?te("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="187");function Nu(){let s=null,t=!1,e=null,i=null;function n(r,a){i=s.requestAnimationFrame(n),e(r,a)}return{start:function(){t!==!0&&e!==null&&s!==null&&(i=s.requestAnimationFrame(n),t=!0)},stop:function(){s!==null&&s.cancelAnimationFrame(i),t=!1},setAnimationLoop:function(r){e=r},setContext:function(r){s=r}}}function yf(s){let t=new WeakMap;function e(o,l){let c=o.array,h=o.usage,d=c.byteLength,u=s.createBuffer();s.bindBuffer(l,u),s.bufferData(l,c,h),o.onUploadCallback();let f;if(c instanceof Float32Array)f=s.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)f=s.HALF_FLOAT;else if(c instanceof Uint16Array)o.isFloat16BufferAttribute?f=s.HALF_FLOAT:f=s.UNSIGNED_SHORT;else if(c instanceof Int16Array)f=s.SHORT;else if(c instanceof Uint32Array)f=s.UNSIGNED_INT;else if(c instanceof Int32Array)f=s.INT;else if(c instanceof Int8Array)f=s.BYTE;else if(c instanceof Uint8Array)f=s.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)f=s.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:u,type:f,bytesPerElement:c.BYTES_PER_ELEMENT,version:o.version,size:d}}function i(o,l,c){let h=l.array,d=l.updateRanges;if(s.bindBuffer(c,o),d.length===0)s.bufferSubData(c,0,h);else{d.sort((f,p)=>f.start-p.start);let u=0;for(let f=1;f<d.length;f++){let p=d[u],g=d[f];g.start<=p.start+p.count+1?p.count=Math.max(p.count,g.start+g.count-p.start):(++u,d[u]=g)}d.length=u+1;for(let f=0,p=d.length;f<p;f++){let g=d[f];s.bufferSubData(c,g.start*h.BYTES_PER_ELEMENT,h,g.start,g.count)}l.clearUpdateRanges()}l.onUploadCallback()}function n(o){return o.isInterleavedBufferAttribute&&(o=o.data),t.get(o)}function r(o){o.isInterleavedBufferAttribute&&(o=o.data);let l=t.get(o);l&&(s.deleteBuffer(l.buffer),t.delete(o))}function a(o,l){if(o.isInterleavedBufferAttribute&&(o=o.data),o.isGLBufferAttribute){let h=t.get(o);(!h||h.version<o.version)&&t.set(o,{buffer:o.buffer,type:o.type,bytesPerElement:o.elementSize,version:o.version});return}let c=t.get(o);if(c===void 0)t.set(o,e(o,l));else if(c.version<o.version){if(c.size!==o.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(c.buffer,o,l),c.version=o.version}}return{get:n,remove:r,update:a}}var vf=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,bf=`#ifdef USE_ALPHAHASH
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
#endif`,Mf=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Sf=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Tf=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Ef=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,wf=`#ifdef USE_AOMAP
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
#endif`,Af=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Rf=`#ifdef USE_BATCHING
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
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,Cf=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,Pf=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,If=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Lf=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,Df=`#ifdef USE_IRIDESCENCE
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
#endif`,Nf=`#ifdef USE_BUMPMAP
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
#endif`,Of=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,Uf=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,Ff=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,kf=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Bf=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,zf=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,Hf=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,Gf=`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,Vf=`#define PI 3.141592653589793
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
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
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
} // validated`,Wf=`vec3 transformedNormal = objectNormal;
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
#endif`,qf=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Xf=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,Yf=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,$f=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Zf="gl_FragColor = linearToOutputTexel( gl_FragColor );",Kf=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,Jf=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,jf=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	uniform samplerCube envMap;
	#ifdef ENVMAP_TYPE_PMREM
		float roughnessToMip( const in float roughness ) {
			float r = clamp( roughness, 0.0, 1.0 );
			return ENVMAP_MAX_LOD * r * ( 2.0 - r );
		}
	#endif
#endif`,Qf=`#ifdef USE_ENVMAP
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
#endif`,tp=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,ep=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,ip=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,np=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,sp=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,rp=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,ap=`#ifdef USE_GRADIENTMAP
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
}`,op=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lp=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,cp=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,hp=`uniform bool receiveShadow;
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
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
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
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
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
#endif
#include <lightprobes_pars_fragment>`,up=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_PMREM
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureLod( envMap, envMapRotation * retroVec, roughnessToMip( roughness ) );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_PMREM
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_PMREM
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,dp=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,fp=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,pp=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,mp=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,gp=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.045 );
material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef USE_DIFFUSE_ROUGHNESS
	float diffuseRoughnessFactor = diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		diffuseRoughnessFactor *= texture2D( diffuseRoughnessMap, vDiffuseRoughnessMapUv ).r;
	#endif
	material.diffuseRoughness = saturate( diffuseRoughnessFactor );
#endif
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
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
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
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.045 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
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
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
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
#endif`,xp=`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float diffuseRoughness;
	#endif
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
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
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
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
#ifdef USE_DIFFUSE_ROUGHNESS
	const float EON_EPSILON = 1e-7;
	float FON_DirectionalAlbedo( const in float mu, const in float roughness, const in float A ) {
		float muComp = 1.0 - mu;
		float gOverPi = muComp * ( 0.0571085289 + muComp * ( 0.491881867 + muComp * ( - 0.332181442 + muComp * 0.0714429953 ) ) );
		return A * ( 1.0 + roughness * gOverPi );
	}
	vec3 BRDF_EON( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 diffuseColor, const in float roughness ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return BRDF_Lambert( rho );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float s = dot( lightDir, viewDir ) - dotNL * dotNV;
		float sOverT = ( s > 0.0 ) ? s / max( max( dotNL, dotNV ), EON_EPSILON ) : s;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		vec3 singleScatter = rho * RECIPROCAL_PI * A * ( 1.0 + roughness * sOverT );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		float albedoV = FON_DirectionalAlbedo( dotNV, roughness, A );
		float albedoL = FON_DirectionalAlbedo( dotNL, roughness, A );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		vec3 multiScatter = rhoMultiScatter * RECIPROCAL_PI
			* max( EON_EPSILON, 1.0 - albedoV )
			* max( EON_EPSILON, 1.0 - albedoL )
			/ max( EON_EPSILON, 1.0 - averageAlbedo );
		return singleScatter + multiScatter;
	}
	vec3 EON_DirectionalAlbedo( const in vec3 diffuseColor, const in float roughness, const in float dotNV ) {
		vec3 rho = saturate( diffuseColor );
		if ( roughness <= EON_EPSILON ) return rho;
		float A = 1.0 / ( 1.0 + ( 0.5 - 2.0 / ( 3.0 * PI ) ) * roughness );
		float directionalAlbedo = FON_DirectionalAlbedo( dotNV, roughness, A );
		float averageAlbedo = A * ( 1.0 + ( 2.0 / 3.0 - 28.0 / ( 15.0 * PI ) ) * roughness );
		vec3 rhoMultiScatter = rho * rho * averageAlbedo / max( vec3( EON_EPSILON ), vec3( 1.0 ) - rho * ( 1.0 - averageAlbedo ) );
		return rho * directionalAlbedo + rhoMultiScatter * ( 1.0 - directionalAlbedo );
	}
#endif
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
		return 0.5 / max( gv + gl, EPSILON );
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
		float roughness = max( material.clearcoatRoughness, 0.045 );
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
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = max( material.roughness, 0.045 );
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
		float alphaT = max( material.alphaT, alpha );
		float V = V_GGX_SmithCorrelated_Anisotropic( alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( alphaT, alpha, dotNH, dotTH, dotBH );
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
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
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
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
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
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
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
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		vec3 diffuseBRDF = BRDF_EON( directLight.direction, geometryViewDir, geometryNormal, material.diffuseColor, material.diffuseRoughness ) * ( 1.0 - material.metalness );
	#else
		vec3 diffuseBRDF = BRDF_Lambert( material.diffuseContribution );
	#endif
	reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuseAlbedo = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness );
		vec3 diffuse = irradiance * RECIPROCAL_PI * diffuseAlbedo * ( 1.0 - singleScattering - multiScattering );
	#else
		vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#endif
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	#ifdef USE_DIFFUSE_ROUGHNESS
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		vec3 diffuse = EON_DirectionalAlbedo( material.diffuseColor, material.diffuseRoughness, dotNV ) * ( 1.0 - material.metalness ) * ( 1.0 - totalScatteringDielectric );
	#else
		vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	#endif
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,_p=`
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
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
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
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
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
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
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
	#if NUM_LIGHT_PROBE_GRIDS > 0
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,yp=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,vp=`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,bp=`#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
bool isInsideLightProbeGrid( vec3 worldPos, vec3 worldNormal, vec3 probesMin, vec3 probesMax, vec3 probesResolution ) {
	vec3 spacing = ( probesMax - probesMin ) / probesResolution;
	vec3 samplePos = worldPos + worldNormal * spacing * 0.5;
	vec3 margin = spacing * 0.01;
	return all( greaterThanEqual( samplePos, probesMin - margin ) ) && all( lessThanEqual( samplePos, probesMax + margin ) );
}
vec3 getLightProbeGridIrradiance( highp sampler3D probesSH, vec3 probesMin, vec3 probesMax, vec3 probesResolution, vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 probeSpacing = gridRange / res;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.5 / res, 1.0 - 0.5 / res );
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,Mp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Sp=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Tp=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Ep=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,wp=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Ap=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Rp=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,Cp=`#if defined( USE_POINTS_UV )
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
#endif`,Pp=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Ip=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Lp=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Dp=`#if defined( USE_MORPHCOLORS )
	#if defined( USE_COLOR_ALPHA )
		vColor *= morphTargetBaseInfluence;
	#elif defined( USE_COLOR )
		vColor.rgb *= morphTargetBaseInfluence;
	#endif
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor.rgb += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Np=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Op=`#ifdef USE_MORPHTARGETS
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
#endif`,Up=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,Fp=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
	#ifdef DOUBLE_SIDED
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
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,kp=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,Bp=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,zp=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Hp=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,Gp=`#ifdef USE_NORMALMAP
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
#endif`,Vp=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Wp=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,qp=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,Xp=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,Yp=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,$p=`vec3 packNormalToRGB( const in vec3 normal ) {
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
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,Zp=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,Kp=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,Jp=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,jp=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,Qp=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,t0=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,e0=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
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
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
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
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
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
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				vec2 radius = shadowRadius * texelSize;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float lightDistance = length( lightToPosition );
			float depthRange = shadowCameraFar - shadowCameraNear;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float depthA = - shadowCameraNear / depthRange - shadowBias;
				float depthB = shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#else
				float depthA = shadowCameraFar / depthRange + shadowBias;
				float depthB = - shadowCameraNear * shadowCameraFar / ( depthRange * lightDistance );
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			shadow = 0.0;
			for ( int i = 0; i < 5; i ++ ) {
				vec2 offset = vogelDiskSample( i, 5, phi );
				vec3 direction = bd3D + ( tangent * offset.x + bitangent * offset.y ) * texelSize;
				vec3 absDirection = abs( direction );
				float dp = depthA + depthB / max( max( absDirection.x, absDirection.y ), absDirection.z );
				shadow += texture( shadowMap, vec4( direction, dp ) );
			}
			shadow *= 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,i0=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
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
#endif`,n0=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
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
#endif`,s0=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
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
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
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
}`,r0=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,a0=`#ifdef USE_SKINNING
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
#endif`,o0=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,l0=`#ifdef USE_SKINNING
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
#endif`,c0=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,h0=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,u0=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,d0=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,f0=`#ifdef USE_TRANSMISSION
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
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,p0=`#ifdef USE_TRANSMISSION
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
#endif`,m0=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	varying vec2 vDiffuseRoughnessMapUv;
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
#endif`,g0=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	uniform mat3 diffuseRoughnessMapTransform;
	varying vec2 vDiffuseRoughnessMapUv;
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
#endif`,x0=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#ifdef USE_DIFFUSE_ROUGHNESSMAP
	vDiffuseRoughnessMapUv = ( diffuseRoughnessMapTransform * vec3( DIFFUSE_ROUGHNESSMAP_UV, 1 ) ).xy;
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
#endif`,_0=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,y0=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,v0=`uniform sampler2D t2D;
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
}`,b0=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,M0=`uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <envmap_common_pars_fragment>
void main() {
	#ifdef ENVMAP_TYPE_PMREM
		vec4 texColor = textureLod( envMap, backgroundRotation * vWorldDirection, roughnessToMip( backgroundBlurriness ) );
	#else
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,S0=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,T0=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,E0=`#include <common>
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
}`,w0=`#if DEPTH_PACKING == 3200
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
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,A0=`#define DISTANCE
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
}`,R0=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,C0=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,P0=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,I0=`uniform float scale;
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
}`,L0=`uniform vec3 diffuse;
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
}`,D0=`#include <common>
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
}`,N0=`uniform vec3 diffuse;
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
}`,O0=`#define LAMBERT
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
}`,U0=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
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
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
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
}`,F0=`#define MATCAP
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
}`,k0=`#define MATCAP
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
}`,B0=`#define NORMAL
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
}`,z0=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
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
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,H0=`#define PHONG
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
}`,G0=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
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
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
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
}`,V0=`#define STANDARD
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
}`,W0=`#define STANDARD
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
#ifdef USE_DIFFUSE_ROUGHNESS
	uniform float diffuseRoughness;
	#ifdef USE_DIFFUSE_ROUGHNESSMAP
		uniform sampler2D diffuseRoughnessMap;
	#endif
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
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
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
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
}`,q0=`#define TOON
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
}`,X0=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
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
}`,Y0=`uniform float size;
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
}`,$0=`uniform vec3 diffuse;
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
}`,Z0=`#include <common>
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
}`,K0=`uniform vec3 color;
uniform float opacity;
#include <common>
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
	#include <premultiplied_alpha_fragment>
}`,J0=`uniform float rotation;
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
}`,j0=`uniform vec3 diffuse;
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
}`,de={alphahash_fragment:vf,alphahash_pars_fragment:bf,alphamap_fragment:Mf,alphamap_pars_fragment:Sf,alphatest_fragment:Tf,alphatest_pars_fragment:Ef,aomap_fragment:wf,aomap_pars_fragment:Af,batching_pars_vertex:Rf,batching_vertex:Cf,begin_vertex:Pf,beginnormal_vertex:If,bsdfs:Lf,iridescence_fragment:Df,bumpmap_pars_fragment:Nf,clipping_planes_fragment:Of,clipping_planes_pars_fragment:Uf,clipping_planes_pars_vertex:Ff,clipping_planes_vertex:kf,color_fragment:Bf,color_pars_fragment:zf,color_pars_vertex:Hf,color_vertex:Gf,common:Vf,defaultnormal_vertex:Wf,displacementmap_pars_vertex:qf,displacementmap_vertex:Xf,emissivemap_fragment:Yf,emissivemap_pars_fragment:$f,colorspace_fragment:Zf,colorspace_pars_fragment:Kf,envmap_fragment:Jf,envmap_common_pars_fragment:jf,envmap_pars_fragment:Qf,envmap_pars_vertex:tp,envmap_physical_pars_fragment:up,envmap_vertex:ep,fog_vertex:ip,fog_pars_vertex:np,fog_fragment:sp,fog_pars_fragment:rp,gradientmap_pars_fragment:ap,lightmap_pars_fragment:op,lights_lambert_fragment:lp,lights_lambert_pars_fragment:cp,lights_pars_begin:hp,lights_toon_fragment:dp,lights_toon_pars_fragment:fp,lights_phong_fragment:pp,lights_phong_pars_fragment:mp,lights_physical_fragment:gp,lights_physical_pars_fragment:xp,lights_fragment_begin:_p,lights_fragment_maps:yp,lights_fragment_end:vp,lightprobes_pars_fragment:bp,logdepthbuf_fragment:Mp,logdepthbuf_pars_fragment:Sp,logdepthbuf_pars_vertex:Tp,logdepthbuf_vertex:Ep,map_fragment:wp,map_pars_fragment:Ap,map_particle_fragment:Rp,map_particle_pars_fragment:Cp,metalnessmap_fragment:Pp,metalnessmap_pars_fragment:Ip,morphinstance_vertex:Lp,morphcolor_vertex:Dp,morphnormal_vertex:Np,morphtarget_pars_vertex:Op,morphtarget_vertex:Up,normal_fragment_begin:Fp,normal_fragment_maps:kp,normal_pars_fragment:Bp,normal_pars_vertex:zp,normal_vertex:Hp,normalmap_pars_fragment:Gp,clearcoat_normal_fragment_begin:Vp,clearcoat_normal_fragment_maps:Wp,clearcoat_pars_fragment:qp,iridescence_pars_fragment:Xp,opaque_fragment:Yp,packing:$p,premultiplied_alpha_fragment:Zp,project_vertex:Kp,dithering_fragment:Jp,dithering_pars_fragment:jp,roughnessmap_fragment:Qp,roughnessmap_pars_fragment:t0,shadowmap_pars_fragment:e0,shadowmap_pars_vertex:i0,shadowmap_vertex:n0,shadowmask_pars_fragment:s0,skinbase_vertex:r0,skinning_pars_vertex:a0,skinning_vertex:o0,skinnormal_vertex:l0,specularmap_fragment:c0,specularmap_pars_fragment:h0,tonemapping_fragment:u0,tonemapping_pars_fragment:d0,transmission_fragment:f0,transmission_pars_fragment:p0,uv_pars_fragment:m0,uv_pars_vertex:g0,uv_vertex:x0,worldpos_vertex:_0,background_vert:y0,background_frag:v0,backgroundCube_vert:b0,backgroundCube_frag:M0,cube_vert:S0,cube_frag:T0,depth_vert:E0,depth_frag:w0,distance_vert:A0,distance_frag:R0,equirect_vert:C0,equirect_frag:P0,linedashed_vert:I0,linedashed_frag:L0,meshbasic_vert:D0,meshbasic_frag:N0,meshlambert_vert:O0,meshlambert_frag:U0,meshmatcap_vert:F0,meshmatcap_frag:k0,meshnormal_vert:B0,meshnormal_frag:z0,meshphong_vert:H0,meshphong_frag:G0,meshphysical_vert:V0,meshphysical_frag:W0,meshtoon_vert:q0,meshtoon_frag:X0,points_vert:Y0,points_frag:$0,shadow_vert:Z0,shadow_frag:K0,sprite_vert:J0,sprite_frag:j0},Ot={common:{diffuse:{value:new Vt(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new re},alphaMap:{value:null},alphaMapTransform:{value:new re},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new re}},envmap:{envMap:{value:null},envMapRotation:{value:new re},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new re}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new re}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new re},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new re},normalScale:{value:new Wt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new re},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new re}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new re}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new re}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Vt(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:[]},probesMin:{value:[]},probesMax:{value:[]},probesResolution:{value:[]}},points:{diffuse:{value:new Vt(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new re},alphaTest:{value:0},uvTransform:{value:new re}},sprite:{diffuse:{value:new Vt(16777215)},opacity:{value:1},center:{value:new Wt(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new re},alphaMap:{value:null},alphaMapTransform:{value:new re},alphaTest:{value:0}}},an={basic:{uniforms:di([Ot.common,Ot.specularmap,Ot.envmap,Ot.aomap,Ot.lightmap,Ot.fog]),vertexShader:de.meshbasic_vert,fragmentShader:de.meshbasic_frag},lambert:{uniforms:di([Ot.common,Ot.specularmap,Ot.envmap,Ot.aomap,Ot.lightmap,Ot.emissivemap,Ot.bumpmap,Ot.normalmap,Ot.displacementmap,Ot.fog,Ot.lights,{emissive:{value:new Vt(0)},envMapIntensity:{value:1}}]),vertexShader:de.meshlambert_vert,fragmentShader:de.meshlambert_frag},phong:{uniforms:di([Ot.common,Ot.specularmap,Ot.envmap,Ot.aomap,Ot.lightmap,Ot.emissivemap,Ot.bumpmap,Ot.normalmap,Ot.displacementmap,Ot.fog,Ot.lights,{emissive:{value:new Vt(0)},specular:{value:new Vt(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:de.meshphong_vert,fragmentShader:de.meshphong_frag},standard:{uniforms:di([Ot.common,Ot.envmap,Ot.aomap,Ot.lightmap,Ot.emissivemap,Ot.bumpmap,Ot.normalmap,Ot.displacementmap,Ot.roughnessmap,Ot.metalnessmap,Ot.fog,Ot.lights,{emissive:{value:new Vt(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:de.meshphysical_vert,fragmentShader:de.meshphysical_frag},toon:{uniforms:di([Ot.common,Ot.aomap,Ot.lightmap,Ot.emissivemap,Ot.bumpmap,Ot.normalmap,Ot.displacementmap,Ot.gradientmap,Ot.fog,Ot.lights,{emissive:{value:new Vt(0)}}]),vertexShader:de.meshtoon_vert,fragmentShader:de.meshtoon_frag},matcap:{uniforms:di([Ot.common,Ot.bumpmap,Ot.normalmap,Ot.displacementmap,Ot.fog,{matcap:{value:null}}]),vertexShader:de.meshmatcap_vert,fragmentShader:de.meshmatcap_frag},points:{uniforms:di([Ot.points,Ot.fog]),vertexShader:de.points_vert,fragmentShader:de.points_frag},dashed:{uniforms:di([Ot.common,Ot.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:de.linedashed_vert,fragmentShader:de.linedashed_frag},depth:{uniforms:di([Ot.common,Ot.displacementmap]),vertexShader:de.depth_vert,fragmentShader:de.depth_frag},normal:{uniforms:di([Ot.common,Ot.bumpmap,Ot.normalmap,Ot.displacementmap,{opacity:{value:1}}]),vertexShader:de.meshnormal_vert,fragmentShader:de.meshnormal_frag},sprite:{uniforms:di([Ot.sprite,Ot.fog]),vertexShader:de.sprite_vert,fragmentShader:de.sprite_frag},background:{uniforms:{uvTransform:{value:new re},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:de.background_vert,fragmentShader:de.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new re}},vertexShader:de.backgroundCube_vert,fragmentShader:de.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:de.cube_vert,fragmentShader:de.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:de.equirect_vert,fragmentShader:de.equirect_frag},distance:{uniforms:di([Ot.common,Ot.displacementmap,{referencePosition:{value:new H},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:de.distance_vert,fragmentShader:de.distance_frag},shadow:{uniforms:di([Ot.lights,Ot.fog,{color:{value:new Vt(0)},opacity:{value:1}}]),vertexShader:de.shadow_vert,fragmentShader:de.shadow_frag}};an.physical={uniforms:di([an.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new re},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new re},clearcoatNormalScale:{value:new Wt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new re},diffuseRoughness:{value:0},diffuseRoughnessMap:{value:null},diffuseRoughnessMapTransform:{value:new re},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new re},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new re},sheen:{value:0},sheenColor:{value:new Vt(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new re},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new re},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new re},transmissionSamplerSize:{value:new Wt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new re},attenuationDistance:{value:0},attenuationColor:{value:new Vt(0)},specularColor:{value:new Vt(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new re},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new re},anisotropyVector:{value:new Wt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new re}}]),vertexShader:de.meshphysical_vert,fragmentShader:de.meshphysical_frag};var Jo={r:0,b:0,g:0},Q0=new Ie,Ou=new re;Ou.set(-1,0,0,0,1,0,0,0,1);function tm(s,t,e,i,n,r){let a=new Vt(0),o=n===!0?0:1,l,c,h=null,d=0,u=null;function f(y){let A=y.isScene===!0?y.background:null;if(A&&A.isTexture){let b=y.backgroundBlurriness>0;A=t.get(A,b)}return A}function p(y){let A=!1,b=f(y);b===null?m(a,o):b&&b.isColor&&(m(b,1),A=!0);let w=s.xr.getEnvironmentBlendMode();w==="additive"?e.buffers.color.setClear(0,0,0,1,r):w==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,r),(s.autoClear||A)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),s.clear(s.autoClearColor,s.autoClearDepth,s.autoClearStencil))}function g(y,A){let b=f(A);b&&b.isCubeTexture?(c===void 0&&(c=new kt(new Yt(1,1,1),new Fe({name:"BackgroundCubeMaterial",uniforms:as(an.backgroundCube.uniforms),vertexShader:an.backgroundCube.vertexShader,fragmentShader:an.backgroundCube.fragmentShader,side:ai,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),c.geometry.deleteAttribute("uv"),c.onBeforeRender=function(w,E,_){this.matrixWorld.copyPosition(_.matrixWorld)},Object.defineProperty(c.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(c)),c.material.uniforms.envMap.value=b,c.material.uniforms.backgroundBlurriness.value=A.backgroundBlurriness,c.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,c.material.uniforms.backgroundRotation.value.setFromMatrix4(Q0.makeRotationFromEuler(A.backgroundRotation)).transpose(),b.isRenderTargetTexture===!1&&c.material.uniforms.backgroundRotation.value.premultiply(Ou),c.material.toneMapped=pe.getTransfer(b.colorSpace)!==ve,(h!==b||d!==b.version||u!==s.toneMapping)&&(c.material.needsUpdate=!0,h=b,d=b.version,u=s.toneMapping),c.layers.enableAll(),y.unshift(c,c.geometry,c.material,0,0,null)):b&&b.isTexture&&(l===void 0&&(l=new kt(new ri(2,2),new Fe({name:"BackgroundMaterial",uniforms:as(an.background.uniforms),vertexShader:an.background.vertexShader,fragmentShader:an.background.fragmentShader,side:Gn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),Object.defineProperty(l.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(l)),l.material.uniforms.t2D.value=b,l.material.uniforms.backgroundIntensity.value=A.backgroundIntensity,l.material.toneMapped=pe.getTransfer(b.colorSpace)!==ve,b.matrixAutoUpdate===!0&&b.updateMatrix(),l.material.uniforms.uvTransform.value.copy(b.matrix),(h!==b||d!==b.version||u!==s.toneMapping)&&(l.material.needsUpdate=!0,h=b,d=b.version,u=s.toneMapping),l.layers.enableAll(),y.unshift(l,l.geometry,l.material,0,0,null))}function m(y,A){y.getRGB(Jo,bc(s)),e.buffers.color.setClear(Jo.r,Jo.g,Jo.b,A,r)}function x(){c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0),l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0)}return{getClearColor:function(){return a},setClearColor:function(y,A=1){a.set(y),o=A,m(a,o)},getClearAlpha:function(){return o},setClearAlpha:function(y){o=y,m(a,o)},render:p,addToRenderList:g,dispose:x}}function em(s,t){let e=s.getParameter(s.MAX_VERTEX_ATTRIBS),i={},n=u(null),r=n,a=!1;function o(C,R,k,N,X){let z=!1,q=d(C,N,k,R);r!==q&&(r=q,c(r.object)),z=f(C,N,k,X),z&&p(C,N,k,X),X!==null&&t.update(X,s.ELEMENT_ARRAY_BUFFER),(z||a)&&(a=!1,b(C,R,k,N),X!==null&&s.bindBuffer(s.ELEMENT_ARRAY_BUFFER,t.get(X).buffer))}function l(){return s.createVertexArray()}function c(C){return s.bindVertexArray(C)}function h(C){return s.deleteVertexArray(C)}function d(C,R,k,N){let X=N.wireframe===!0,z=i[R.id];z===void 0&&(z={},i[R.id]=z);let q=C.isInstancedMesh===!0?C.id:0,rt=z[q];rt===void 0&&(rt={},z[q]=rt);let $=rt[k.id];$===void 0&&($={},rt[k.id]=$);let et=$[X];return et===void 0&&(et=u(l()),$[X]=et),et}function u(C){let R=[],k=[],N=[];for(let X=0;X<e;X++)R[X]=0,k[X]=0,N[X]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:R,enabledAttributes:k,attributeDivisors:N,object:C,attributes:{},index:null}}function f(C,R,k,N){let X=r.attributes,z=R.attributes,q=0,rt=k.getAttributes();for(let $ in rt)if(rt[$].location>=0){let Z=X[$],Tt=z[$];if(Tt===void 0&&($==="instanceMatrix"&&C.instanceMatrix&&(Tt=C.instanceMatrix),$==="instanceColor"&&C.instanceColor&&(Tt=C.instanceColor)),Z===void 0||Z.attribute!==Tt||Tt&&Z.data!==Tt.data)return!0;q++}return r.attributesNum!==q||r.index!==N}function p(C,R,k,N){let X={},z=R.attributes,q=0,rt=k.getAttributes();for(let $ in rt)if(rt[$].location>=0){let Z=z[$];Z===void 0&&($==="instanceMatrix"&&C.instanceMatrix&&(Z=C.instanceMatrix),$==="instanceColor"&&C.instanceColor&&(Z=C.instanceColor));let Tt={};Tt.attribute=Z,Z&&Z.data&&(Tt.data=Z.data),X[$]=Tt,q++}r.attributes=X,r.attributesNum=q,r.index=N}function g(){let C=r.newAttributes;for(let R=0,k=C.length;R<k;R++)C[R]=0}function m(C){x(C,0)}function x(C,R){let k=r.newAttributes,N=r.enabledAttributes,X=r.attributeDivisors;k[C]=1,N[C]===0&&(s.enableVertexAttribArray(C),N[C]=1),X[C]!==R&&(s.vertexAttribDivisor(C,R),X[C]=R)}function y(){let C=r.newAttributes,R=r.enabledAttributes;for(let k=0,N=R.length;k<N;k++)R[k]!==C[k]&&(s.disableVertexAttribArray(k),R[k]=0)}function A(C,R,k,N,X,z,q){q===!0?s.vertexAttribIPointer(C,R,k,X,z):s.vertexAttribPointer(C,R,k,N,X,z)}function b(C,R,k,N){g();let X=N.attributes,z=k.getAttributes(),q=R.defaultAttributeValues;for(let rt in z){let $=z[rt];if($.location>=0){let et=X[rt];if(et===void 0&&(rt==="instanceMatrix"&&C.instanceMatrix&&(et=C.instanceMatrix),rt==="instanceColor"&&C.instanceColor&&(et=C.instanceColor)),et!==void 0){let Z=et.normalized,Tt=et.itemSize,It=t.get(et);if(It===void 0)continue;let K=It.buffer,pt=It.type,yt=It.bytesPerElement,Et=pt===s.INT||pt===s.UNSIGNED_INT||et.gpuType===fo;if(et.isInterleavedBufferAttribute){let ct=et.data,J=ct.isInterleavedBuffer===!0?ct.stride:ct.itemSize,Dt=et.offset;if(ct.isInstancedInterleavedBuffer||ct.isInstancedBufferAttribute){for(let wt=0;wt<$.locationSize;wt++)x($.location+wt,ct.meshPerAttribute);C.isInstancedMesh!==!0&&N._maxInstanceCount===void 0&&(N._maxInstanceCount=ct.meshPerAttribute*ct.count)}else for(let wt=0;wt<$.locationSize;wt++)m($.location+wt);s.bindBuffer(s.ARRAY_BUFFER,K);for(let wt=0;wt<$.locationSize;wt++)A($.location+wt,Tt/$.locationSize,pt,Z,J*yt,(Dt+Tt/$.locationSize*wt)*yt,Et)}else{if(et.isInstancedBufferAttribute){for(let ct=0;ct<$.locationSize;ct++)x($.location+ct,et.meshPerAttribute);C.isInstancedMesh!==!0&&N._maxInstanceCount===void 0&&(N._maxInstanceCount=et.meshPerAttribute*et.count)}else for(let ct=0;ct<$.locationSize;ct++)m($.location+ct);s.bindBuffer(s.ARRAY_BUFFER,K);for(let ct=0;ct<$.locationSize;ct++)A($.location+ct,Tt/$.locationSize,pt,Z,Tt*yt,Tt/$.locationSize*ct*yt,Et)}}else if(q!==void 0){let Z=q[rt];if(Z!==void 0)switch(Z.length){case 2:s.vertexAttrib2fv($.location,Z);break;case 3:s.vertexAttrib3fv($.location,Z);break;case 4:s.vertexAttrib4fv($.location,Z);break;default:s.vertexAttrib1fv($.location,Z)}}}}y()}function w(){L();for(let C in i){let R=i[C];for(let k in R){let N=R[k];for(let X in N){let z=N[X];for(let q in z)h(z[q].object),delete z[q];delete N[X]}}delete i[C]}}function E(C){if(i[C.id]===void 0)return;let R=i[C.id];for(let k in R){let N=R[k];for(let X in N){let z=N[X];for(let q in z)h(z[q].object),delete z[q];delete N[X]}}delete i[C.id]}function _(C){for(let R in i){let k=i[R];for(let N in k){let X=k[N];if(X[C.id]===void 0)continue;let z=X[C.id];for(let q in z)h(z[q].object),delete z[q];delete X[C.id]}}}function S(C){for(let R in i){let k=i[R],N=C.isInstancedMesh===!0?C.id:0,X=k[N];if(X!==void 0){for(let z in X){let q=X[z];for(let rt in q)h(q[rt].object),delete q[rt];delete X[z]}delete k[N],Object.keys(k).length===0&&delete i[R]}}}function L(){I(),a=!0,r!==n&&(r=n,c(r.object))}function I(){n.geometry=null,n.program=null,n.wireframe=!1}return{setup:o,reset:L,resetDefaultState:I,dispose:w,releaseStatesOfGeometry:E,releaseStatesOfObject:S,releaseStatesOfProgram:_,initAttributes:g,enableAttribute:m,disableUnusedAttributes:y}}function im(s,t,e){let i;function n(l){i=l}function r(l,c){s.drawArrays(i,l,c),e.update(c,i,1)}function a(l,c,h){h!==0&&(s.drawArraysInstanced(i,l,c,h),e.update(c,i,h))}function o(l,c,h){if(h===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,l,0,c,0,h);let u=0;for(let f=0;f<h;f++)u+=c[f];e.update(u,i,1)}this.setMode=n,this.render=r,this.renderInstances=a,this.renderMultiDraw=o}function nm(s,t,e,i){let n;function r(){if(n!==void 0)return n;if(t.has("EXT_texture_filter_anisotropic")===!0){let _=t.get("EXT_texture_filter_anisotropic");n=s.getParameter(_.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else n=0;return n}function a(_){return!(_!==Zi&&i.convert(_)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_FORMAT))}function o(_){let S=_===Je&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(_!==Ei&&_!==$i&&!S&&i.convert(_)!==s.getParameter(s.IMPLEMENTATION_COLOR_READ_TYPE))}function l(_){if(_==="highp"){if(s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.HIGH_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.HIGH_FLOAT).precision>0)return"highp";_="mediump"}return _==="mediump"&&s.getShaderPrecisionFormat(s.VERTEX_SHADER,s.MEDIUM_FLOAT).precision>0&&s.getShaderPrecisionFormat(s.FRAGMENT_SHADER,s.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=e.precision!==void 0?e.precision:"highp",h=l(c);h!==c&&(te("WebGLRenderer:",c,"not supported, using",h,"instead."),c=h);let d=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),u=e.logarithmicDepthBuffer===!0&&d===!1;e.reversedDepthBuffer===!0&&d===!1&&te("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),e.logarithmicDepthBuffer===!0&&d===!0&&te("WebGLRenderer: Logarithmic depth buffer is ignored when reversed depth buffer is enabled.");let f=s.getParameter(s.MAX_TEXTURE_IMAGE_UNITS),p=s.getParameter(s.MAX_VERTEX_TEXTURE_IMAGE_UNITS),g=s.getParameter(s.MAX_TEXTURE_SIZE),m=s.getParameter(s.MAX_CUBE_MAP_TEXTURE_SIZE),x=s.getParameter(s.MAX_VERTEX_ATTRIBS),y=s.getParameter(s.MAX_VERTEX_UNIFORM_VECTORS),A=s.getParameter(s.MAX_VARYING_VECTORS),b=s.getParameter(s.MAX_FRAGMENT_UNIFORM_VECTORS),w=s.getParameter(s.MAX_SAMPLES),E=s.getParameter(s.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:r,getMaxPrecision:l,textureFormatReadable:a,textureTypeReadable:o,precision:c,logarithmicDepthBuffer:u,reversedDepthBuffer:d,maxTextures:f,maxVertexTextures:p,maxTextureSize:g,maxCubemapSize:m,maxAttributes:x,maxVertexUniforms:y,maxVaryings:A,maxFragmentUniforms:b,maxSamples:w,samples:E}}function sm(s){let t=this,e=null,i=0,n=!1,r=!1,a=new qi,o=new re,l={value:null,needsUpdate:!1};this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(d,u){let f=d.length!==0||u||i!==0||n;return n=u,i=d.length,f},this.beginShadows=function(){r=!0,h(null)},this.endShadows=function(){r=!1},this.setGlobalState=function(d,u){e=h(d,u,0)},this.setState=function(d,u,f){let p=d.clippingPlanes,g=d.clipIntersection,m=d.clipShadows,x=s.get(d);if(!n||p===null||p.length===0||r&&!m)r?h(null):c();else{let y=r?0:i,A=y*4,b=x.clippingState||null;l.value=b,b=h(p,u,A,f);for(let w=0;w!==A;++w)b[w]=e[w];x.clippingState=b,this.numIntersection=g?this.numPlanes:0,this.numPlanes+=y}};function c(){l.value!==e&&(l.value=e,l.needsUpdate=i>0),t.numPlanes=i,t.numIntersection=0}function h(d,u,f,p){let g=d!==null?d.length:0,m=null;if(g!==0){if(m=l.value,p!==!0||m===null){let x=f+g*4,y=u.matrixWorldInverse;o.getNormalMatrix(y),(m===null||m.length<x)&&(m=new Float32Array(x));for(let A=0,b=f;A!==g;++A,b+=4)a.copy(d[A]).applyMatrix4(y,o),a.normal.toArray(m,b),m[b+3]=a.constant}l.value=m,l.needsUpdate=!0}return t.numPlanes=g,t.numIntersection=0,m}}var Vr=class extends qe{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let i={width:t,height:t,depth:1},n=[i,i,i,i,i,i];this.texture=new yr(n),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},n=new Yt(5,5,5),r=new Fe({name:"CubemapFromEquirect",uniforms:as(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:ai,blending:Sn});r.uniforms.tEquirect.value=e;let a=new kt(n,r),o=e.minFilter;return e.minFilter===Tn&&(e.minFilter=gi),new Hs(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,i=!0,n=!0){let r=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,i,n);t.setRenderTarget(r)}},fu=256,rm=3,am=20,Uu=256,Fu=16,om=3,lm=new H,cm=new Vt,Qo=class s{constructor(t){this._renderer=t,this._cubeSize=0,this._sourceTarget=null,this._cubeCamera=new Hs(1,10,null),this._boxMesh=new kt(new Yt(5,5,5),null),this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null,this._integrationMaterial=null}fromScene(t,e=0,i=.1,n=100,r={}){let{size:a=256,position:o=lm}=r,l=this._renderer;this._setSize(a);let c=this._allocateTarget(),h=this._getSourceTarget(!0);e>0&&(h.texture.mipmapsAutoUpdate=!1);let d=l.autoClear,u=l.autoClearColor,f=l.autoClearDepth,p=l.autoClearStencil,g=t.background;l.autoClear=!0,l.autoClearColor=!0,l.autoClearDepth=!0,l.autoClearStencil=!0,g===null&&(t.background=l.getClearColor(cm));let m=new Hs(i,n,h);return m.position.copy(o),m.update(l,t),l.autoClear=d,l.autoClearColor=u,l.autoClearDepth=f,l.autoClearStencil=p,t.background=g,e>0&&(h.texture.mipmapsAutoUpdate=!0,this._blur(c,e)),this._applyPMREM(c),c}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=gu(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=mu(),this._compileMaterial(this._equirectMaterial))}dispose(){this._sourceTarget!==null&&this._sourceTarget.dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._integrationMaterial!==null&&this._integrationMaterial.dispose(),this._boxMesh.geometry.dispose()}static lodToRoughness(t,e){return e>0?1-Math.sqrt(1-t/e):0}_setSize(t){this._cubeSize=Math.max(fu,au(t))}_fromTexture(t,e){t.mapping===ns||t.mapping===Vs?this._setSize(t.image.length===0?fu:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4);let i=e||this._allocateTarget();return this._textureToCubemap(t),this._applyPMREM(i),i}_allocateTarget(){let t=this._cubeSize,e=pu(t,!1,!1),i=Math.log2(t)-rm;for(let n=0;n<=i;n++)e.texture.mipmaps.push({width:t>>n,height:t>>n});return e.texture.name="PMREM",e.texture.isPMREMTexture=!0,e}_getSourceTarget(t=!1){let e=this._cubeSize,i=this._sourceTarget;return(i===null||i.width!==e||t&&i.depthBuffer===!1)&&(i!==null&&i.dispose(),this._sourceTarget=pu(e,!0,t)),this._sourceTarget}_compileMaterial(t){this._boxMesh.material=t,this._renderer.compile(this._boxMesh,this._cubeCamera.children[0])}_renderCube(t,e,i){let n=this._boxMesh,r=this._cubeCamera;n.material=i,r.renderTarget=t,r.activeMipmapLevel=e;let a=t.width>>e;t.viewport.set(0,0,a,a),r.update(this._renderer,n),t.viewport.set(0,0,t.width,t.height)}_textureToCubemap(t){let e;t.mapping===ns||t.mapping===Vs?(this._cubemapMaterial===null&&(this._cubemapMaterial=gu()),e=this._cubemapMaterial,e.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):(this._equirectMaterial===null&&(this._equirectMaterial=mu()),e=this._equirectMaterial),e.uniforms.envMap.value=t,this._renderCube(this._getSourceTarget(),0,e)}_applyPMREM(t){this._ggxMaterial===null&&(this._ggxMaterial=hm(),this._integrationMaterial=um());let e=this._cubeSize,i=t.texture.mipmaps.length-1,n=this._ggxMaterial.uniforms;n.envMap.value=this._sourceTarget.texture;let r=this._integrationMaterial.uniforms;r.envMap.value=this._sourceTarget.texture,r.sourceLod.value=Math.log2(e/Fu);for(let a=0;a<=i;a++){let o=s.lodToRoughness(a,i);if(a>i-om)r.roughness.value=o,this._renderCube(t,a,this._integrationMaterial);else{let l=o>0?Math.log2(e)+.5*Math.log2(6/(Uu*Math.pow(o,4)))+.5:0;n.roughness.value=o,n.lodBias.value=l,this._renderCube(t,a,this._ggxMaterial)}}}_blur(t,e){this._blurMaterial===null&&(this._blurMaterial=dm());let i=this._blurMaterial,n=i.uniforms,r=this._sourceTarget;n.sigma.value=Math.min(e,Math.PI)/Math.SQRT2,n.envMap.value=r.texture,this._renderCube(t,0,i),n.envMap.value=t.texture,this._renderCube(r,0,i)}};function pu(s,t,e){return new Vr(s,{minFilter:Tn,generateMipmaps:t,type:Je,colorSpace:or,depthBuffer:e})}function Wr(s,t,e){return new Fe({name:s,uniforms:t,vertexShader:de.cube_vert,fragmentShader:e,side:ai,blending:Sn,depthTest:!1,depthWrite:!1})}function hm(){return Wr("PMREMGGXConvolution",{envMap:{value:null},roughness:{value:0},lodBias:{value:0}},`

		#define GGX_SAMPLES ${Uu}u

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float lodBias;

		#include <common>

		// Van der Corput radical inverse
		float radicalInverse_VdC( uint bits ) {

			bits = ( bits << 16u ) | ( bits >> 16u );
			bits = ( ( bits & 0x55555555u ) << 1u ) | ( ( bits & 0xAAAAAAAAu ) >> 1u );
			bits = ( ( bits & 0x33333333u ) << 2u ) | ( ( bits & 0xCCCCCCCCu ) >> 2u );
			bits = ( ( bits & 0x0F0F0F0Fu ) << 4u ) | ( ( bits & 0xF0F0F0F0u ) >> 4u );
			bits = ( ( bits & 0x00FF00FFu ) << 8u ) | ( ( bits & 0xFF00FF00u ) >> 8u );
			return float( bits ) * 2.3283064365386963e-10; // / 0x100000000

		}

		// Hammersley sequence
		vec2 hammersley( uint i, uint N ) {

			return vec2( float( i ) / float( N ), radicalInverse_VdC( i ) );

		}

		void main() {

			vec3 N = normalize( vWorldDirection );

			// For very low roughness, just sample the environment directly
			if ( roughness < 0.001 ) {

				gl_FragColor = vec4( textureLod( envMap, N, 0.0 ).rgb, 1.0 );
				return;

			}

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			// Tangent space basis for VNDF sampling
			vec3 up = abs( N.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, N ) );
			vec3 bitangent = cross( N, tangent );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			for ( uint i = 0u; i < GGX_SAMPLES; i ++ ) {

				vec2 Xi = hammersley( i, GGX_SAMPLES );

				// With V = N, sample the reflected direction directly.
				float invQ = 1.0 / ( 1.0 - Xi.x + alpha2 * Xi.x );
				float NdotL = ( 1.0 - Xi.x - alpha2 * Xi.x ) * invQ;

				if ( NdotL > 0.0 ) {

					float phi = 2.0 * PI * Xi.y;
					float sinTheta = 2.0 * alpha * sqrt( Xi.x * ( 1.0 - Xi.x ) ) * invQ;
					vec3 L = N * NdotL + ( tangent * cos( phi ) + bitangent * sin( phi ) ) * sinTheta;

					// Match the source mip to the sample's solid angle. The terms
					// independent of the sample are precomputed in lodBias.
					float d = alpha2 * invQ;
					float lod = max( log2( d ) + lodBias, 0.0 );

					// Weight by NdotL for the split-sum approximation
					prefilteredColor += textureLod( envMap, L, lod ).rgb * NdotL;
					totalWeight += NdotL;

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function um(){return Wr("PMREMGGXIntegration",{envMap:{value:null},roughness:{value:0},sourceLod:{value:0},sourceSize:{value:Fu}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float roughness;
		uniform float sourceLod;
		uniform int sourceSize;

		void main() {

			vec3 N = normalize( vWorldDirection );

			float alpha = roughness * roughness;
			float alpha2 = alpha * alpha;

			float texelSize = 2.0 / float( sourceSize );

			vec3 prefilteredColor = vec3( 0.0 );
			float totalWeight = 0.0;

			// Pair opposite texels: only the one in N's hemisphere contributes.
			for ( int face = 0; face < 3; face ++ ) {

				for ( int y = 0; y < sourceSize; y ++ ) {

					for ( int x = 0; x < sourceSize; x ++ ) {

						vec2 uv = ( vec2( x, y ) + 0.5 ) * texelSize - 1.0;
						vec3 texelDirection = face == 0 ? vec3( 1.0, uv ) : ( face == 1 ? vec3( uv.x, 1.0, uv.y ) : vec3( uv, 1.0 ) );

						float invDistance = inversesqrt( 1.0 + dot( uv, uv ) );
						float NdotL = dot( N, texelDirection );
						texelDirection *= NdotL < 0.0 ? - 1.0 : 1.0;
						NdotL = abs( NdotL ) * invDistance;

						// With V = N, NdotH squared is ( 1 + NdotL ) / 2. Common factors
						// in the GGX distribution and texel solid angle cancel when normalized.
						float d = 1.0 + alpha2 + ( alpha2 - 1.0 ) * NdotL;
						float weight = NdotL * invDistance * invDistance * invDistance / ( d * d );

						prefilteredColor += textureLod( envMap, texelDirection, sourceLod ).rgb * weight;
						totalWeight += weight;

					}

				}

			}

			gl_FragColor = vec4( prefilteredColor / totalWeight, 1.0 );

		}
	`)}function dm(){return Wr("PMREMSphericalGaussianBlur",{envMap:{value:null},sigma:{value:0}},`

		#define SAMPLES ${am}
		#define GOLDEN_ANGLE 2.39996322973

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float sigma;

		#include <common>

		void main() {

			vec3 outputDirection = normalize( vWorldDirection );

			vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
			vec3 tangent = normalize( cross( up, outputDirection ) );
			vec3 bitangent = cross( outputDirection, tangent );

			// Truncate the kernel at three standard deviations or at the antipode.
			float thetaMax = min( 3.0 * sigma, PI );
			float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

			vec3 accumColor = vec3( 0.0 );
			float accumWeight = 0.0;

			for ( int i = 0; i < SAMPLES; i ++ ) {

				// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
				float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
				float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
				float phi = float( i ) * GOLDEN_ANGLE;

				vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
				vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

				// Correct the planar sample density to solid angle.
				float weight = sin( theta ) / theta;

				accumColor += weight * textureLod( envMap, sampleDirection, 0.0 ).rgb;
				accumWeight += weight;

			}

			gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

		}
	`)}function mu(){return Wr("PMREMEquirectangularToCubemap",{envMap:{value:null}},`

		varying vec3 vWorldDirection;

		uniform sampler2D envMap;

		#include <common>

		void main() {

			// Average four subpixel samples to preserve small, bright features.
			vec3 direction = normalize( vWorldDirection );
			vec3 dx = dFdx( direction ) * 0.25;
			vec3 dy = dFdy( direction ) * 0.25;

			vec3 color = textureLod( envMap, equirectUv( normalize( direction - dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx - dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction - dx + dy ) ), 0.0 ).rgb;
			color += textureLod( envMap, equirectUv( normalize( direction + dx + dy ) ), 0.0 ).rgb;
			gl_FragColor = vec4( color * 0.25, 1.0 );

		}
	`)}function gu(){return Wr("PMREMCubemapToCubemap",{envMap:{value:null},flipEnvMap:{value:-1}},`

		varying vec3 vWorldDirection;

		uniform samplerCube envMap;
		uniform float flipEnvMap;

		void main() {

			gl_FragColor = vec4( textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) ).rgb, 1.0 );

		}
	`)}function fm(s){let t=new WeakMap,e=new WeakMap,i=null;function n(u,f=!1){return u==null?null:f?a(u):r(u)}function r(u){if(u&&u.isTexture){let f=u.mapping;if(f===co||f===ho)if(t.has(u)){let p=t.get(u).texture;return o(p,u.mapping)}else{let p=u.image;if(p&&p.height>0){let g=new Vr(p.height);return g.fromEquirectangularTexture(s,u),t.set(u,g),u.addEventListener("dispose",c),o(g.texture,u.mapping)}else return null}}return u}function a(u){if(u&&u.isTexture&&u.isPMREMTexture!==!0){let f=u.mapping,p=f===co||f===ho,g=f===ns||f===Vs;if(p||g){let m=e.get(u),x=m!==void 0?m.texture.pmremVersion:0;if(u.isRenderTargetTexture&&u.pmremVersion!==x)return i===null&&(i=new Qo(s)),m=p?i.fromEquirectangular(u,m):i.fromCubemap(u,m),m.texture.pmremVersion=u.pmremVersion,e.set(u,m),m.texture;if(m!==void 0)return m.texture;{let y=u.image;return p&&y&&y.height>0||g&&y&&l(y)?(i===null&&(i=new Qo(s)),m=p?i.fromEquirectangular(u):i.fromCubemap(u),m.texture.pmremVersion=u.pmremVersion,e.set(u,m),u.addEventListener("dispose",h),m.texture):null}}}return u}function o(u,f){return f===co?u.mapping=ns:f===ho&&(u.mapping=Vs),u}function l(u){let f=0,p=6;for(let g=0;g<p;g++)u[g]!==void 0&&f++;return f===p}function c(u){let f=u.target;f.removeEventListener("dispose",c);let p=t.get(f);p!==void 0&&(t.delete(f),p.dispose())}function h(u){let f=u.target;f.removeEventListener("dispose",h);let p=e.get(f);p!==void 0&&(e.delete(f),p.dispose())}function d(){t=new WeakMap,e=new WeakMap,i!==null&&(i.dispose(),i=null)}return{get:n,dispose:d}}function pm(s){let t={};function e(i){if(t[i]!==void 0)return t[i];let n=s.getExtension(i);return t[i]=n,n}return{has:function(i){return e(i)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(i){let n=e(i);return n===null&&jn("WebGLRenderer: "+i+" extension not supported."),n}}}function mm(s,t,e,i){let n={},r=new WeakMap,a=new FinalizationRegistry(p=>delete n[p]);function o(p){l(p.target)}function l(p){p.index!==null&&t.remove(p.index);for(let m in p.attributes)t.remove(p.attributes[m]);p.removeEventListener("dispose",o),delete n[p.id],a.unregister(p);let g=r.get(p);g&&(t.remove(g),r.delete(p)),i.releaseStatesOfGeometry(p),p.isInstancedBufferGeometry===!0&&delete p._maxInstanceCount,e.memory.geometries--}function c(p,g){return n[g.id]!==void 0||(g.addEventListener("dispose",o),n[g.id]=new WeakRef(g),a.register(g,g.id,g),e.memory.geometries++),g}function h(p){let g=p.attributes;for(let m in g)t.update(g[m],s.ARRAY_BUFFER)}function d(p){let g=p.index,m=p.attributes.position,x=0;if(m===void 0)return;let y=g!==null?g.array.length:m.array.length/3-1,A=m.count>=65535?mr:pr,b=new A(Math.ceil(y/3)*6,1),w=b.array;if(g!==null){let _=g.array;x=g.version;for(let S=0,L=0;S<y;S+=3){let I=_[S+0],C=_[S+1],R=_[S+2];w[L++]=I,w[L++]=C,w[L++]=C,w[L++]=R,w[L++]=R,w[L++]=I}}else{x=m.version;for(let _=0,S=0;_<y;_+=3){let L=_+0,I=_+1,C=_+2;w[S++]=L,w[S++]=I,w[S++]=I,w[S++]=C,w[S++]=C,w[S++]=L}}b.version=x;let E=r.get(p);E&&t.remove(E),r.set(p,b)}function u(p){let g=r.get(p);if(g){let m=p.index;m!==null&&g.version<m.version&&d(p)}else d(p);return r.get(p)}function f(){for(let p in n){let g=n[p].deref();g!==void 0&&l(g)}}return{get:c,update:h,getWireframeAttribute:u,dispose:f}}function gm(s,t,e){let i;function n(d){i=d}let r,a;function o(d){r=d.type,a=d.bytesPerElement}function l(d,u){s.drawElements(i,u,r,d*a),e.update(u,i,1)}function c(d,u,f){f!==0&&(s.drawElementsInstanced(i,u,r,d*a,f),e.update(u,i,f))}function h(d,u,f){if(f===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,u,0,r,d,0,f);let g=0;for(let m=0;m<f;m++)g+=u[m];e.update(g,i,1)}this.setMode=n,this.setIndex=o,this.render=l,this.renderInstances=c,this.renderMultiDraw=h}function xm(s){let t={geometries:0,textures:0},e={frame:0,calls:0,triangles:0,points:0,lines:0};function i(r,a,o){switch(e.calls++,a){case s.TRIANGLES:e.triangles+=o*(r/3);break;case s.LINES:e.lines+=o*(r/2);break;case s.LINE_STRIP:e.lines+=o*(r-1);break;case s.LINE_LOOP:e.lines+=o*r;break;case s.POINTS:e.points+=o*r;break;default:ie("WebGLInfo: Unknown draw mode:",a);break}}function n(){e.calls=0,e.triangles=0,e.points=0,e.lines=0}return{memory:t,render:e,programs:null,autoReset:!0,reset:n,update:i}}function _m(s,t,e){let i=new WeakMap,n=new Be;function r(a,o,l){let c=a.morphTargetInfluences,h=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,d=h!==void 0?h.length:0,u=i.get(o);if(u===void 0||u.count!==d){let L=function(){_.dispose(),i.delete(o),o.removeEventListener("dispose",L)};u!==void 0&&u.texture.dispose();let f=o.morphAttributes.position!==void 0,p=o.morphAttributes.normal!==void 0,g=o.morphAttributes.color!==void 0,m=o.morphAttributes.position||[],x=o.morphAttributes.normal||[],y=o.morphAttributes.color||[],A=0;f===!0&&(A=1),p===!0&&(A=2),g===!0&&(A=3);let b=o.attributes.position.count*A,w=1;b>t.maxTextureSize&&(w=Math.ceil(b/t.maxTextureSize),b=t.maxTextureSize);let E=new Float32Array(b*w*4*d),_=new ur(E,b,w,d);_.type=$i,_.needsUpdate=!0;let S=A*4;for(let I=0;I<d;I++){let C=m[I],R=x[I],k=y[I],N=b*w*4*I;for(let X=0;X<C.count;X++){let z=X*S;f===!0&&(n.fromBufferAttribute(C,X),E[N+z+0]=n.x,E[N+z+1]=n.y,E[N+z+2]=n.z,E[N+z+3]=0),p===!0&&(n.fromBufferAttribute(R,X),E[N+z+4]=n.x,E[N+z+5]=n.y,E[N+z+6]=n.z,E[N+z+7]=0),g===!0&&(n.fromBufferAttribute(k,X),E[N+z+8]=n.x,E[N+z+9]=n.y,E[N+z+10]=n.z,E[N+z+11]=k.itemSize===4?n.w:1)}}u={count:d,texture:_,size:new Wt(b,w)},i.set(o,u),o.addEventListener("dispose",L)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)l.getUniforms().setValue(s,"morphTexture",a.morphTexture,e);else{let f=0;for(let g=0;g<c.length;g++)f+=c[g];let p=o.morphTargetsRelative?1:1-f;l.getUniforms().setValue(s,"morphTargetBaseInfluence",p),l.getUniforms().setValue(s,"morphTargetInfluences",c)}l.getUniforms().setValue(s,"morphTargetsTexture",u.texture,e),l.getUniforms().setValue(s,"morphTargetsTextureSize",u.size)}return{update:r}}function ym(s,t,e,i,n){let r=new WeakMap;function a(c){let h=n.render.frame,d=c.geometry,u=t.get(c,d);if(r.get(u)!==h&&(t.update(u),r.set(u,h)),c.isInstancedMesh&&(c.hasEventListener("dispose",l)===!1&&c.addEventListener("dispose",l),r.get(c)!==h&&(e.update(c.instanceMatrix,s.ARRAY_BUFFER),c.instanceColor!==null&&e.update(c.instanceColor,s.ARRAY_BUFFER),r.set(c,h))),c.isSkinnedMesh){let f=c.skeleton;r.get(f)!==h&&(f.update(),r.set(f,h))}return u}function o(){r=new WeakMap}function l(c){let h=c.target;h.removeEventListener("dispose",l),i.releaseStatesOfObject(h),e.remove(h.instanceMatrix),h.instanceColor!==null&&e.remove(h.instanceColor)}return{update:a,dispose:o}}var vm={[Rr]:"LINEAR_TONE_MAPPING",[Cr]:"REINHARD_TONE_MAPPING",[Pr]:"CINEON_TONE_MAPPING",[is]:"ACES_FILMIC_TONE_MAPPING",[Lr]:"AGX_TONE_MAPPING",[Dr]:"NEUTRAL_TONE_MAPPING",[Ir]:"CUSTOM_TONE_MAPPING"};function bm(s,t,e,i,n,r){let a=new qe(t,e,{type:s,depthBuffer:n,stencilBuffer:r,samples:i?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),o=null,l=null,c=null,h=new Oe;h.setAttribute("position",new Te([-1,3,0,-1,-1,0,3,-1,0],3)),h.setAttribute("uv",new Te([0,2,0,0,2,0],2));let d=new Fs({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),u=new kt(h,d),f=new Qn(-1,1,1,-1,0,1),p=null,g=null,m=!1,x,y=null,A=[],b=!1;this.setSize=function(w,E){a.setSize(w,E),o!==null&&o.setSize(w,E),l!==null&&l.setSize(w,E);for(let _=0;_<A.length;_++){let S=A[_];S.setSize&&S.setSize(w,E)}},this.setEffects=function(w){A=w,b=A.length>0&&A[0].isRenderPass===!0;let E=a.width,_=a.height;A.length>0&&o===null&&(o=new qe(E,_,{type:Je,depthBuffer:!1,stencilBuffer:!1}),l=new qe(E,_,{type:Je,depthBuffer:!1,stencilBuffer:!1}));let S=n===!0&&A.some(L=>L.needsDepthTexture===!0);S!==(a.depthTexture!==null)&&(S===!0&&c===null&&(c=new bn(E,_),r===!0&&(c.format=En,c.type=ss)),a.dispose(),a.depthTexture=S?c:null,a.resolveDepthBuffer=S,a.storeMultisampledDepthBuffer=S);for(let L=0;L<A.length;L++){let I=A[L];I.setSize&&I.setSize(E,_),S&&I.needsDepthTexture===!0&&I.setDepthTexture&&I.setDepthTexture(c)}},this.begin=function(w,E){if(m||w.toneMapping===sn&&A.length===0)return!1;if(y=E,E!==null){let _=E.width,S=E.height;(a.width!==_||a.height!==S)&&this.setSize(_,S)}return b===!1&&w.setRenderTarget(a),x=w.toneMapping,w.toneMapping=sn,!0},this.hasRenderPass=function(){return b},this.end=function(w,E){w.toneMapping=x,m=!0;let _=a,S=o;for(let L=0;L<A.length;L++){let I=A[L];I.enabled!==!1&&(I.render(w,S,_,E),I.needsSwap!==!1&&(_=S,S=S===o?l:o))}if(p!==w.outputColorSpace||g!==w.toneMapping){p=w.outputColorSpace,g=w.toneMapping,d.defines={},pe.getTransfer(p)===ve&&(d.defines.SRGB_TRANSFER="");let L=vm[g];L&&(d.defines[L]=""),d.needsUpdate=!0}d.uniforms.tDiffuse.value=_.texture,w.setRenderTarget(y),w.render(u,f),y=null,m=!1},this.isCompositing=function(){return m},this.dispose=function(){a.dispose(),o!==null&&o.dispose(),l!==null&&l.dispose(),h.dispose(),d.dispose()}}var ku=new xi,Bu=new bn(1,1),zu=new vr(1),Hu=new ur,Gu=new Wa,Vu=new yr,xu=[],_u=[],yu=new Float32Array(16),vu=new Float32Array(9),bu=new Float32Array(4);function Xs(s,t,e){let i=s[0];if(i<=0||i>0)return s;let n=t*e,r=xu[n];if(r===void 0&&(r=new Float32Array(n),xu[n]=r),t!==0){i.toArray(r,0);for(let a=1,o=0;a!==t;++a)o+=e,s[a].toArray(r,o)}return r}function je(s,t){if(s.length!==t.length)return!1;for(let e=0,i=s.length;e<i;e++)if(s[e]!==t[e])return!1;return!0}function Qe(s,t){for(let e=0,i=t.length;e<i;e++)s[e]=t[e]}function el(s,t){let e=_u[t];e===void 0&&(e=new Int32Array(t),_u[t]=e);for(let i=0;i!==t;++i)e[i]=s.allocateTextureUnit();return e}function Mm(s,t){let e=this.cache;e[0]!==t&&(s.uniform1f(this.addr,t),e[0]=t)}function Sm(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(s.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(je(e,t))return;s.uniform2fv(this.addr,t),Qe(e,t)}}function Tm(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(s.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)(e[0]!==t.r||e[1]!==t.g||e[2]!==t.b)&&(s.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(je(e,t))return;s.uniform3fv(this.addr,t),Qe(e,t)}}function Em(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(s.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(je(e,t))return;s.uniform4fv(this.addr,t),Qe(e,t)}}function wm(s,t){let e=this.cache,i=t.elements;if(i===void 0){if(je(e,t))return;s.uniformMatrix2fv(this.addr,!1,t),Qe(e,t)}else{if(je(e,i))return;bu.set(i),s.uniformMatrix2fv(this.addr,!1,bu),Qe(e,i)}}function Am(s,t){let e=this.cache,i=t.elements;if(i===void 0){if(je(e,t))return;s.uniformMatrix3fv(this.addr,!1,t),Qe(e,t)}else{if(je(e,i))return;vu.set(i),s.uniformMatrix3fv(this.addr,!1,vu),Qe(e,i)}}function Rm(s,t){let e=this.cache,i=t.elements;if(i===void 0){if(je(e,t))return;s.uniformMatrix4fv(this.addr,!1,t),Qe(e,t)}else{if(je(e,i))return;yu.set(i),s.uniformMatrix4fv(this.addr,!1,yu),Qe(e,i)}}function Cm(s,t){let e=this.cache;e[0]!==t&&(s.uniform1i(this.addr,t),e[0]=t)}function Pm(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(s.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(je(e,t))return;s.uniform2iv(this.addr,t),Qe(e,t)}}function Im(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(s.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(je(e,t))return;s.uniform3iv(this.addr,t),Qe(e,t)}}function Lm(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(s.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(je(e,t))return;s.uniform4iv(this.addr,t),Qe(e,t)}}function Dm(s,t){let e=this.cache;e[0]!==t&&(s.uniform1ui(this.addr,t),e[0]=t)}function Nm(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y)&&(s.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(je(e,t))return;s.uniform2uiv(this.addr,t),Qe(e,t)}}function Om(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z)&&(s.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(je(e,t))return;s.uniform3uiv(this.addr,t),Qe(e,t)}}function Um(s,t){let e=this.cache;if(t.x!==void 0)(e[0]!==t.x||e[1]!==t.y||e[2]!==t.z||e[3]!==t.w)&&(s.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(je(e,t))return;s.uniform4uiv(this.addr,t),Qe(e,t)}}function il(s){return s.version===0&&(s.compareFunction=_c,s.needsUpdate=!0),s}function Fm(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n);let r;this.type===s.SAMPLER_2D_SHADOW?r=il(Bu):r=ku,e.setTexture2D(t||r,n)}function km(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n),e.setTexture3D(t||Gu,n)}function Bm(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n);let r;this.type===s.SAMPLER_CUBE_SHADOW?r=il(zu):r=Vu,e.setTextureCube(t||r,n)}function zm(s,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(s.uniform1i(this.addr,n),i[0]=n),e.setTexture2DArray(t||Hu,n)}function Hm(s){switch(s){case 5126:return Mm;case 35664:return Sm;case 35665:return Tm;case 35666:return Em;case 35674:return wm;case 35675:return Am;case 35676:return Rm;case 5124:case 35670:return Cm;case 35667:case 35671:return Pm;case 35668:case 35672:return Im;case 35669:case 35673:return Lm;case 5125:return Dm;case 36294:return Nm;case 36295:return Om;case 36296:return Um;case 35678:case 36198:case 36298:case 36306:case 35682:return Fm;case 35679:case 36299:case 36307:return km;case 35680:case 36300:case 36308:case 36293:return Bm;case 36289:case 36303:case 36311:case 36292:return zm}}function Gm(s,t){s.uniform1fv(this.addr,t)}function Vm(s,t){let e=Xs(t,this.size,2);s.uniform2fv(this.addr,e)}function Wm(s,t){let e=Xs(t,this.size,3);s.uniform3fv(this.addr,e)}function qm(s,t){let e=Xs(t,this.size,4);s.uniform4fv(this.addr,e)}function Xm(s,t){let e=Xs(t,this.size,4);s.uniformMatrix2fv(this.addr,!1,e)}function Ym(s,t){let e=Xs(t,this.size,9);s.uniformMatrix3fv(this.addr,!1,e)}function $m(s,t){let e=Xs(t,this.size,16);s.uniformMatrix4fv(this.addr,!1,e)}function Zm(s,t){s.uniform1iv(this.addr,t)}function Km(s,t){s.uniform2iv(this.addr,t)}function Jm(s,t){s.uniform3iv(this.addr,t)}function jm(s,t){s.uniform4iv(this.addr,t)}function Qm(s,t){s.uniform1uiv(this.addr,t)}function tg(s,t){s.uniform2uiv(this.addr,t)}function eg(s,t){s.uniform3uiv(this.addr,t)}function ig(s,t){s.uniform4uiv(this.addr,t)}function ng(s,t,e){let i=this.cache,n=t.length,r=el(e,n);je(i,r)||(s.uniform1iv(this.addr,r),Qe(i,r));let a;this.type===s.SAMPLER_2D_SHADOW?a=il(Bu):a=ku;for(let o=0;o!==n;++o)e.setTexture2D(t[o]||a,r[o])}function sg(s,t,e){let i=this.cache,n=t.length,r=el(e,n);je(i,r)||(s.uniform1iv(this.addr,r),Qe(i,r));for(let a=0;a!==n;++a)e.setTexture3D(t[a]||Gu,r[a])}function rg(s,t,e){let i=this.cache,n=t.length,r=el(e,n);je(i,r)||(s.uniform1iv(this.addr,r),Qe(i,r));let a;this.type===s.SAMPLER_CUBE_SHADOW?a=il(zu):a=Vu;for(let o=0;o!==n;++o)e.setTextureCube(t[o]||a,r[o])}function ag(s,t,e){let i=this.cache,n=t.length,r=el(e,n);je(i,r)||(s.uniform1iv(this.addr,r),Qe(i,r));for(let a=0;a!==n;++a)e.setTexture2DArray(t[a]||Hu,r[a])}function og(s){switch(s){case 5126:return Gm;case 35664:return Vm;case 35665:return Wm;case 35666:return qm;case 35674:return Xm;case 35675:return Ym;case 35676:return $m;case 5124:case 35670:return Zm;case 35667:case 35671:return Km;case 35668:case 35672:return Jm;case 35669:case 35673:return jm;case 5125:return Qm;case 36294:return tg;case 36295:return eg;case 36296:return ig;case 35678:case 36198:case 36298:case 36306:case 35682:return ng;case 35679:case 36299:case 36307:return sg;case 35680:case 36300:case 36308:case 36293:return rg;case 36289:case 36303:case 36311:case 36292:return ag}}var Ac=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.setValue=Hm(e.type)}},Rc=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=og(e.type)}},Cc=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,i){let n=this.seq;for(let r=0,a=n.length;r!==a;++r){let o=n[r];o.setValue(t,e[o.id],i)}}},Ec=/(\w+)(\])?(\[|\.)?/g;function Mu(s,t){s.seq.push(t),s.map[t.id]=t}function lg(s,t,e){let i=s.name,n=i.length;for(Ec.lastIndex=0;;){let r=Ec.exec(i),a=Ec.lastIndex,o=r[1],l=r[2]==="]",c=r[3];if(l&&(o=o|0),c===void 0||c==="["&&a+2===n){Mu(e,c===void 0?new Ac(o,s,t):new Rc(o,s,t));break}else{let d=e.map[o];d===void 0&&(d=new Cc(o),Mu(e,d)),e=d}}}var qs=class{constructor(t,e){this.seq=[],this.map={};let i=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let o=t.getActiveUniform(e,a),l=t.getUniformLocation(e,o.name);lg(o,l,this)}let n=[],r=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?n.push(a):r.push(a);n.length>0&&(this.seq=n.concat(r))}setValue(t,e,i,n){let r=this.map[e];r!==void 0&&r.setValue(t,i,n)}setOptional(t,e,i){let n=e[i];n!==void 0&&this.setValue(t,i,n)}static upload(t,e,i,n){for(let r=0,a=e.length;r!==a;++r){let o=e[r],l=i[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,n)}}static seqWithValue(t,e){let i=[];for(let n=0,r=t.length;n!==r;++n){let a=t[n];a.id in e&&i.push(a)}return i}};function Su(s,t,e){let i=s.createShader(t);return s.shaderSource(i,e),s.compileShader(i),i}var cg=37297,hg=0;function ug(s,t){let e=s.split(`
`),i=[],n=Math.max(t-6,0),r=Math.min(t+6,e.length);for(let a=n;a<r;a++){let o=a+1;i.push(`${o===t?">":" "} ${o}: ${e[a]}`)}return i.join(`
`)}var Tu=new re;function dg(s){pe._getMatrix(Tu,pe.workingColorSpace,s);let t=`mat3( ${Tu.elements.map(e=>e.toFixed(4))} )`;switch(pe.getTransfer(s)){case lr:return[t,"LinearTransferOETF"];case ve:return[t,"sRGBTransferOETF"];default:return te("WebGLProgram: Unsupported color space: ",s),[t,"LinearTransferOETF"]}}function Eu(s,t,e){let i=s.getShaderParameter(t,s.COMPILE_STATUS),r=(s.getShaderInfoLog(t)||"").trim();if(i&&r==="")return"";let a=/ERROR: 0:(\d+)/.exec(r);if(a){let o=parseInt(a[1]);return e.toUpperCase()+`

`+r+`

`+ug(s.getShaderSource(t),o)}else return r}function fg(s,t){let e=dg(t);return[`vec4 ${s}( vec4 value ) {`,`	return ${e[1]}( vec4( ${e[0]} * value.rgb, value.a ) );`,"}"].join(`
`)}var pg={[Rr]:"Linear",[Cr]:"Reinhard",[Pr]:"Cineon",[is]:"ACESFilmic",[Lr]:"AgX",[Dr]:"Neutral",[Ir]:"Custom"};function mg(s,t){let e=pg[t];return e===void 0?(te("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+s+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+s+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var jo=new H;function gg(){pe.getLuminanceCoefficients(jo);let s=jo.x.toFixed(4),t=jo.y.toFixed(4),e=jo.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${s}, ${t}, ${e} );`,"	return dot( weights, rgb );","}"].join(`
`)}function xg(s){return[s.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",s.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(Gr).join(`
`)}function _g(s){let t=[];for(let e in s){let i=s[e];i!==!1&&t.push("#define "+e+" "+i)}return t.join(`
`)}function yg(s,t){let e={},i=s.getProgramParameter(t,s.ACTIVE_ATTRIBUTES);for(let n=0;n<i;n++){let r=s.getActiveAttrib(t,n),a=r.name,o=1;r.type===s.FLOAT_MAT2&&(o=2),r.type===s.FLOAT_MAT3&&(o=3),r.type===s.FLOAT_MAT4&&(o=4),e[a]={type:r.type,location:s.getAttribLocation(t,a),locationSize:o}}return e}function Gr(s){return s!==""}function wu(s,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return s.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows).replace(/NUM_LIGHT_PROBE_GRIDS/g,t.numLightProbeGrids)}function Au(s,t){return s.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var vg=/^[ \t]*#include +<([\w\d./]+)>/gm;function Pc(s){return s.replace(vg,bg)}function bg(s,t){let e=de[t];if(e===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");return Pc(e)}var Mg=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Ru(s){return s.replace(Mg,Sg)}function Sg(s,t,e,i){let n="";for(let r=parseInt(t);r<parseInt(e);r++)n+=i.replace(/\[\s*i\s*\]/g,"[ "+r+" ]").replace(/UNROLLED_LOOP_INDEX/g,r);return n}function Cu(s){let t=`precision ${s.precision} float;
	precision ${s.precision} int;
	precision ${s.precision} sampler2D;
	precision ${s.precision} samplerCube;
	precision ${s.precision} sampler3D;
	precision ${s.precision} sampler2DArray;
	precision ${s.precision} sampler2DShadow;
	precision ${s.precision} samplerCubeShadow;
	precision ${s.precision} sampler2DArrayShadow;
	precision ${s.precision} isampler2D;
	precision ${s.precision} isampler3D;
	precision ${s.precision} isamplerCube;
	precision ${s.precision} isampler2DArray;
	precision ${s.precision} usampler2D;
	precision ${s.precision} usampler3D;
	precision ${s.precision} usamplerCube;
	precision ${s.precision} usampler2DArray;
	`;return s.precision==="highp"?t+=`
#define HIGH_PRECISION`:s.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:s.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}var Tg={[ts]:"SHADOWMAP_TYPE_PCF",[Gs]:"SHADOWMAP_TYPE_VSM"};function Eg(s){return Tg[s.shadowMapType]||"SHADOWMAP_TYPE_BASIC"}var wg={[Vs]:"ENVMAP_MODE_REFRACTION"};function Ag(s){return s.envMap===!1?"ENVMAP_MODE_REFLECTION":wg[s.envMapMode]||"ENVMAP_MODE_REFLECTION"}var Rg={[oc]:"ENVMAP_BLENDING_MULTIPLY",[qh]:"ENVMAP_BLENDING_MIX",[Xh]:"ENVMAP_BLENDING_ADD"};function Cg(s){return s.envMap===!1?"ENVMAP_BLENDING_NONE":Rg[s.combine]||"ENVMAP_BLENDING_NONE"}function Pg(s,t,e,i){let n=s.getContext(),r=e.defines,a=e.vertexShader,o=e.fragmentShader,l=Eg(e),c=e.envMapPMREM===!0?"ENVMAP_TYPE_PMREM":"ENVMAP_TYPE_CUBE",h=Ag(e),d=Cg(e),u=xg(e),f=_g(r),p=n.createProgram(),g,m,x=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(g=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(Gr).join(`
`),g.length>0&&(g+=`
`),m=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f].filter(Gr).join(`
`),m.length>0&&(m+=`
`)):(g=[Cu(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.diffuseRoughnessMapUv?"#define DIFFUSE_ROUGHNESSMAP_UV "+e.diffuseRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(Gr).join(`
`),m=[Cu(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,f,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+d:"",e.envMapPMREM?"#define ENVMAP_MAX_LOD "+e.envMapMaxLod+".0":"",e.envMapPMREM?"#define ENVMAP_SIZE "+e.envMapSize+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.diffuseRoughness?"#define USE_DIFFUSE_ROUGHNESS":"",e.diffuseRoughnessMap?"#define USE_DIFFUSE_ROUGHNESSMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.retroreflection?"#define USE_RETROREFLECTION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==sn?"#define TONE_MAPPING":"",e.toneMapping!==sn?de.tonemapping_pars_fragment:"",e.toneMapping!==sn?mg("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",de.colorspace_pars_fragment,fg("linearToOutputTexel",e.outputColorSpace),gg(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(Gr).join(`
`)),a=Pc(a),a=wu(a,e),a=Au(a,e),o=Pc(o),o=wu(o,e),o=Au(o,e),a=Ru(a),o=Ru(o),e.isRawShaderMaterial!==!0&&(x=`#version 300 es
`,g=[u,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+g,m=["#define varying in",e.glslVersion===vc?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===vc?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+m);let y=x+g+a,A=x+m+o,b=Su(n,n.VERTEX_SHADER,y),w=Su(n,n.FRAGMENT_SHADER,A);n.attachShader(p,b),n.attachShader(p,w),e.index0AttributeName!==void 0?n.bindAttribLocation(p,0,e.index0AttributeName):e.hasPositionAttribute===!0&&n.bindAttribLocation(p,0,"position"),n.linkProgram(p);function E(I){if(s.debug.checkShaderErrors){let C=n.getProgramInfoLog(p)||"",R=n.getShaderInfoLog(b)||"",k=n.getShaderInfoLog(w)||"",N=C.trim(),X=R.trim(),z=k.trim(),q=!0,rt=!0;if(n.getProgramParameter(p,n.LINK_STATUS)===!1)if(q=!1,typeof s.debug.onShaderError=="function")s.debug.onShaderError(n,p,b,w);else{let $=Eu(n,b,"vertex"),et=Eu(n,w,"fragment");ie("WebGLProgram: Shader Error "+n.getError()+" - VALIDATE_STATUS "+n.getProgramParameter(p,n.VALIDATE_STATUS)+`

Material Name: `+I.name+`
Material Type: `+I.type+`

Program Info Log: `+N+`
`+$+`
`+et)}else N!==""?te("WebGLProgram: Program Info Log:",N):(X===""||z==="")&&(rt=!1);rt&&(I.diagnostics={runnable:q,programLog:N,vertexShader:{log:X,prefix:g},fragmentShader:{log:z,prefix:m}})}n.deleteShader(b),n.deleteShader(w),_=new qs(n,p),S=yg(n,p)}let _;this.getUniforms=function(){return _===void 0&&E(this),_};let S;this.getAttributes=function(){return S===void 0&&E(this),S};let L=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return L===!1&&(L=n.getProgramParameter(p,cg)),L},this.destroy=function(){i.releaseStatesOfProgram(this),n.deleteProgram(p),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=hg++,this.cacheKey=t,this.usedTimes=1,this.program=p,this.vertexShader=b,this.fragmentShader=w,this}var Ig=0,Ic=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,i){let n=this._getShaderCacheForMaterial(t);return n.has(e)===!1&&(n.add(e),e.usedTimes++),n.has(i)===!1&&(n.add(i),i.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let i of e)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,i=e.get(t);return i===void 0&&(i=new Set,e.set(t,i)),i}_getShaderStage(t){let e=this.shaderCache,i=e.get(t);return i===void 0&&(i=new Lc(t),e.set(t,i)),i}},Lc=class{constructor(t){this.id=Ig++,this.code=t,this.usedTimes=0}};function Lg(s){return s===Wn||s===Br||s===zr}function Dg(s,t,e,i,n,r){let a=new dr,o=new Ic,l=new Set,c=[],h=new Map,d=i.logarithmicDepthBuffer,u={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function f(_){return l.add(_),_===0?"uv":`uv${_}`}function p(_,S,L,I,C,R){let k=I.fog,N=C.geometry,X=_.isMeshStandardMaterial||_.isMeshLambertMaterial||_.isMeshPhongMaterial?I.environment:null,z=_.isMeshStandardMaterial||_.isMeshLambertMaterial&&!_.envMap||_.isMeshPhongMaterial&&!_.envMap,q=t.get(_.envMap||X,z),rt=u[_.type],$=i.precision;_.precision!==null&&($=i.getMaxPrecision(_.precision),$!==_.precision&&te("WebGLProgram.getParameters:",_.precision,"not supported, using",$,"instead."));let et=N.morphAttributes.position||N.morphAttributes.normal||N.morphAttributes.color,Z=et!==void 0?et.length:0,Tt=0;N.morphAttributes.position!==void 0&&(Tt=1),N.morphAttributes.normal!==void 0&&(Tt=2),N.morphAttributes.color!==void 0&&(Tt=3);let It,K,pt,yt;if(rt){let Nt=an[rt];It=Nt.vertexShader,K=Nt.fragmentShader}else{It=_.vertexShader,K=_.fragmentShader;let Nt=o.getVertexShaderStage(_),be=o.getFragmentShaderStage(_);o.update(_,Nt,be),pt=Nt.id,yt=be.id}let Et=s.getRenderTarget(),ct=s.state.buffers.depth.getReversed(),J=C.isInstancedMesh===!0,Dt=C.isBatchedMesh===!0,wt=!!_.map,Jt=!!_.matcap,ce=!!q,ee=ce&&q.isPMREMTexture===!0,Ut=!!_.aoMap,Re=!!_.lightMap,Ge=!!_.bumpMap&&_.wireframe===!1,we=!!_.normalMap,Ui=!!_.displacementMap,Ye=!!_.emissiveMap,bi=!!_.metalnessMap,Mi=!!_.roughnessMap,Si=_.anisotropy>0,B=_.clearcoat>0,Ti=_.diffuseRoughness>0,Le=_.dispersion>0,De=_.retroreflectivity>0,Lt=_.iridescence>0,Ve=_.sheen>0,jt=_.transmission>0,ne=Si&&!!_.anisotropyMap,P=B&&!!_.clearcoatMap,T=B&&!!_.clearcoatNormalMap,Y=B&&!!_.clearcoatRoughnessMap,ft=Ti&&!!_.diffuseRoughnessMap,at=Lt&&!!_.iridescenceMap,vt=Lt&&!!_.iridescenceThicknessMap,Ct=Ve&&!!_.sheenColorMap,it=Ve&&!!_.sheenRoughnessMap,nt=!!_.specularMap,At=!!_.specularColorMap,O=!!_.specularIntensityMap,st=jt&&!!_.transmissionMap,tt=jt&&!!_.thicknessMap,bt=!!_.gradientMap,gt=!!_.alphaMap,_t=_.alphaTest>0,Gt=!!_.alphaHash,he=!!_.extensions,dt=sn;_.toneMapped&&(Et===null||Et.isXRRenderTarget===!0)&&(dt=s.toneMapping);let qt=ee?q.isCompressedCubeTexture?q.image[0].mipmaps:q.mipmaps:null,oe={shaderID:rt,shaderType:_.type,shaderName:_.name,vertexShader:It,fragmentShader:K,defines:_.defines,customVertexShaderID:pt,customFragmentShaderID:yt,isRawShaderMaterial:_.isRawShaderMaterial===!0,glslVersion:_.glslVersion,precision:$,batching:Dt,batchingColor:Dt&&C._colorsTexture!==null,instancing:J,instancingColor:J&&C.instanceColor!==null,instancingMorph:J&&C.morphTexture!==null,outputColorSpace:Et===null?s.outputColorSpace:Et.isXRRenderTarget===!0?Et.texture.colorSpace:pe.workingColorSpace,alphaToCoverage:!!_.alphaToCoverage,map:wt,matcap:Jt,envMap:ce,envMapMode:ce&&q.mapping,envMapPMREM:ee,envMapMaxLod:ee?qt.length-1:null,envMapSize:ee?qt[0].width:null,aoMap:Ut,lightMap:Re,bumpMap:Ge,normalMap:we,displacementMap:Ui,emissiveMap:Ye,normalMapObjectSpace:we&&_.normalMapType===Zh,normalMapTangentSpace:we&&_.normalMapType===Zo,packedNormalMap:we&&_.normalMapType===Zo&&Lg(_.normalMap.format),metalnessMap:bi,roughnessMap:Mi,anisotropy:Si,anisotropyMap:ne,clearcoat:B,clearcoatMap:P,clearcoatNormalMap:T,clearcoatRoughnessMap:Y,diffuseRoughness:Ti,diffuseRoughnessMap:ft,dispersion:Le,retroreflection:De,iridescence:Lt,iridescenceMap:at,iridescenceThicknessMap:vt,sheen:Ve,sheenColorMap:Ct,sheenRoughnessMap:it,specularMap:nt,specularColorMap:At,specularIntensityMap:O,transmission:jt,transmissionMap:st,thicknessMap:tt,gradientMap:bt,opaque:_.transparent===!1&&_.blending===Vn&&_.alphaToCoverage===!1,alphaMap:gt,alphaTest:_t,alphaHash:Gt,combine:_.combine,mapUv:wt&&f(_.map.channel),aoMapUv:Ut&&f(_.aoMap.channel),lightMapUv:Re&&f(_.lightMap.channel),bumpMapUv:Ge&&f(_.bumpMap.channel),normalMapUv:we&&f(_.normalMap.channel),displacementMapUv:Ui&&f(_.displacementMap.channel),emissiveMapUv:Ye&&f(_.emissiveMap.channel),metalnessMapUv:bi&&f(_.metalnessMap.channel),roughnessMapUv:Mi&&f(_.roughnessMap.channel),anisotropyMapUv:ne&&f(_.anisotropyMap.channel),clearcoatMapUv:P&&f(_.clearcoatMap.channel),clearcoatNormalMapUv:T&&f(_.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Y&&f(_.clearcoatRoughnessMap.channel),diffuseRoughnessMapUv:ft&&f(_.diffuseRoughnessMap.channel),iridescenceMapUv:at&&f(_.iridescenceMap.channel),iridescenceThicknessMapUv:vt&&f(_.iridescenceThicknessMap.channel),sheenColorMapUv:Ct&&f(_.sheenColorMap.channel),sheenRoughnessMapUv:it&&f(_.sheenRoughnessMap.channel),specularMapUv:nt&&f(_.specularMap.channel),specularColorMapUv:At&&f(_.specularColorMap.channel),specularIntensityMapUv:O&&f(_.specularIntensityMap.channel),transmissionMapUv:st&&f(_.transmissionMap.channel),thicknessMapUv:tt&&f(_.thicknessMap.channel),alphaMapUv:gt&&f(_.alphaMap.channel),vertexTangents:!!N.attributes.tangent&&(we||Si),vertexNormals:!!N.attributes.normal,vertexColors:_.vertexColors,vertexAlphas:_.vertexColors===!0&&!!N.attributes.color&&N.attributes.color.itemSize===4,pointsUvs:C.isPoints===!0&&!!N.attributes.uv&&(wt||gt),fog:!!k,useFog:_.fog===!0,fogExp2:!!k&&k.isFogExp2,flatShading:_.wireframe===!1&&(_.flatShading===!0||N.attributes.normal===void 0&&we===!1&&(_.isMeshLambertMaterial||_.isMeshPhongMaterial||_.isMeshStandardMaterial||_.isMeshPhysicalMaterial)),sizeAttenuation:_.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:ct,skinning:C.isSkinnedMesh===!0,hasPositionAttribute:N.attributes.position!==void 0,morphTargets:N.morphAttributes.position!==void 0,morphNormals:N.morphAttributes.normal!==void 0,morphColors:N.morphAttributes.color!==void 0,morphTargetsCount:Z,morphTextureStride:Tt,numSunLights:S.sun.length,numDirLights:S.directional.length,numPointLights:S.point.length,numSpotLights:S.spot.length,numSpotLightMaps:S.spotLightMap.length,numRectAreaLights:S.rectArea.length,numHemiLights:S.hemi.length,numSunLightShadows:S.sunShadowMap.length,numDirLightShadows:S.directionalShadowMap.length,numPointLightShadows:S.pointShadowMap.length,numSpotLightShadows:S.spotShadowMap.length,numSpotLightShadowsWithMaps:S.numSpotLightShadowsWithMaps,numLightProbes:S.numLightProbes,numLightProbeGrids:R.filter(Nt=>Nt.texture!==null).length,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:_.dithering,shadowMapEnabled:s.shadowMap.enabled&&L.length>0,shadowMapType:s.shadowMap.type,toneMapping:dt,decodeVideoTexture:wt&&_.map.isVideoTexture===!0&&pe.getTransfer(_.map.colorSpace)===ve,decodeVideoTextureEmissive:Ye&&_.emissiveMap.isVideoTexture===!0&&pe.getTransfer(_.emissiveMap.colorSpace)===ve,premultipliedAlpha:_.premultipliedAlpha,doubleSided:_.side===yi,flipSided:_.side===ai,useDepthPacking:_.depthPacking>=0,depthPacking:_.depthPacking||0,index0AttributeName:_.index0AttributeName,extensionClipCullDistance:he&&_.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(he&&_.extensions.multiDraw===!0||Dt)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:_.customProgramCacheKey()};return oe.vertexUv1s=l.has(1),oe.vertexUv2s=l.has(2),oe.vertexUv3s=l.has(3),l.clear(),oe}function g(_){let S=[];if(_.shaderID?S.push(_.shaderID):(S.push(_.customVertexShaderID),S.push(_.customFragmentShaderID)),_.defines!==void 0)for(let L in _.defines)S.push(L),S.push(_.defines[L]);return _.isRawShaderMaterial===!1&&(m(S,_),x(S,_),S.push(s.outputColorSpace)),S.push(_.customProgramCacheKey),S.join()}function m(_,S){_.push(S.precision),_.push(S.outputColorSpace),_.push(S.envMapMode),_.push(S.envMapPMREM),_.push(S.envMapMaxLod),_.push(S.envMapSize),_.push(S.mapUv),_.push(S.alphaMapUv),_.push(S.lightMapUv),_.push(S.aoMapUv),_.push(S.bumpMapUv),_.push(S.normalMapUv),_.push(S.displacementMapUv),_.push(S.emissiveMapUv),_.push(S.metalnessMapUv),_.push(S.roughnessMapUv),_.push(S.anisotropyMapUv),_.push(S.clearcoatMapUv),_.push(S.clearcoatNormalMapUv),_.push(S.clearcoatRoughnessMapUv),_.push(S.diffuseRoughnessMapUv),_.push(S.iridescenceMapUv),_.push(S.iridescenceThicknessMapUv),_.push(S.sheenColorMapUv),_.push(S.sheenRoughnessMapUv),_.push(S.specularMapUv),_.push(S.specularColorMapUv),_.push(S.specularIntensityMapUv),_.push(S.transmissionMapUv),_.push(S.thicknessMapUv),_.push(S.combine),_.push(S.fogExp2),_.push(S.sizeAttenuation),_.push(S.morphTargetsCount),_.push(S.numSunLights),_.push(S.numDirLights),_.push(S.numPointLights),_.push(S.numSpotLights),_.push(S.numSpotLightMaps),_.push(S.numHemiLights),_.push(S.numRectAreaLights),_.push(S.numSunLightShadows),_.push(S.numDirLightShadows),_.push(S.numPointLightShadows),_.push(S.numSpotLightShadows),_.push(S.numSpotLightShadowsWithMaps),_.push(S.numLightProbes),_.push(S.numLightProbeGrids),_.push(S.shadowMapType),_.push(S.toneMapping),_.push(S.numClippingPlanes),_.push(S.numClipIntersection),_.push(S.depthPacking)}function x(_,S){a.disableAll(),S.instancing&&a.enable(0),S.instancingColor&&a.enable(1),S.instancingMorph&&a.enable(2),S.matcap&&a.enable(3),S.envMap&&a.enable(4),S.normalMapObjectSpace&&a.enable(5),S.normalMapTangentSpace&&a.enable(6),S.clearcoat&&a.enable(7),S.iridescence&&a.enable(8),S.alphaTest&&a.enable(9),S.vertexColors&&a.enable(10),S.vertexAlphas&&a.enable(11),S.vertexUv1s&&a.enable(12),S.vertexUv2s&&a.enable(13),S.vertexUv3s&&a.enable(14),S.vertexTangents&&a.enable(15),S.anisotropy&&a.enable(16),S.alphaHash&&a.enable(17),S.batching&&a.enable(18),S.dispersion&&a.enable(19),S.retroreflection&&a.enable(24),S.diffuseRoughness&&a.enable(25),S.batchingColor&&a.enable(20),S.gradientMap&&a.enable(21),S.packedNormalMap&&a.enable(22),S.vertexNormals&&a.enable(23),_.push(a.mask),a.disableAll(),S.fog&&a.enable(0),S.useFog&&a.enable(1),S.flatShading&&a.enable(2),S.logarithmicDepthBuffer&&a.enable(3),S.reversedDepthBuffer&&a.enable(4),S.skinning&&a.enable(5),S.morphTargets&&a.enable(6),S.morphNormals&&a.enable(7),S.morphColors&&a.enable(8),S.premultipliedAlpha&&a.enable(9),S.shadowMapEnabled&&a.enable(10),S.doubleSided&&a.enable(11),S.flipSided&&a.enable(12),S.useDepthPacking&&a.enable(13),S.dithering&&a.enable(14),S.transmission&&a.enable(15),S.sheen&&a.enable(16),S.opaque&&a.enable(17),S.pointsUvs&&a.enable(18),S.decodeVideoTexture&&a.enable(19),S.decodeVideoTextureEmissive&&a.enable(20),S.alphaToCoverage&&a.enable(21),S.numLightProbeGrids>0&&a.enable(22),S.hasPositionAttribute&&a.enable(23),_.push(a.mask)}function y(_){let S=u[_.type],L;if(S){let I=an[S];L=An.clone(I.uniforms)}else L=_.uniforms;return L}function A(_,S){let L=h.get(S);return L!==void 0?++L.usedTimes:(L=new Pg(s,S,_,n),c.push(L),h.set(S,L)),L}function b(_){if(--_.usedTimes===0){let S=c.indexOf(_);c[S]=c[c.length-1],c.pop(),h.delete(_.cacheKey),_.destroy()}}function w(_){o.remove(_)}function E(){o.dispose()}return{getParameters:p,getProgramCacheKey:g,getUniforms:y,acquireProgram:A,releaseProgram:b,releaseShaderCache:w,programs:c,dispose:E}}function Ng(){let s=new WeakMap;function t(a){return s.has(a)}function e(a){let o=s.get(a);return o===void 0&&(o={},s.set(a,o)),o}function i(a){s.delete(a)}function n(a,o,l){s.get(a)[o]=l}function r(){s=new WeakMap}return{has:t,get:e,remove:i,update:n,dispose:r}}function Og(s,t){return s.groupOrder!==t.groupOrder?s.groupOrder-t.groupOrder:s.renderOrder!==t.renderOrder?s.renderOrder-t.renderOrder:s.material.id!==t.material.id?s.material.id-t.material.id:s.materialVariant!==t.materialVariant?s.materialVariant-t.materialVariant:s.z!==t.z?s.z-t.z:s.id-t.id}function Pu(s,t){return s.groupOrder!==t.groupOrder?s.groupOrder-t.groupOrder:s.renderOrder!==t.renderOrder?s.renderOrder-t.renderOrder:s.z!==t.z?t.z-s.z:s.id-t.id}function Iu(){let s=[],t=0,e=[],i=[],n=[];function r(){t=0,e.length=0,i.length=0,n.length=0}function a(u){let f=0;return u.isInstancedMesh&&(f+=2),u.isSkinnedMesh&&(f+=1),f}function o(u,f,p,g,m,x){let y=s[t];return y===void 0?(y={id:u.id,object:u,geometry:f,material:p,materialVariant:a(u),groupOrder:g,renderOrder:u.renderOrder,z:m,group:x},s[t]=y):(y.id=u.id,y.object=u,y.geometry=f,y.material=p,y.materialVariant=a(u),y.groupOrder=g,y.renderOrder=u.renderOrder,y.z=m,y.group=x),t++,y}function l(u,f,p,g,m,x,y){y.reversedDepth===!0&&(m=-m);let A=o(u,f,p,g,m,x);p.transmission>0?i.push(A):p.transparent===!0?n.push(A):e.push(A)}function c(u,f,p,g,m,x){let y=o(u,f,p,g,m,x);p.transmission>0?i.unshift(y):p.transparent===!0?n.unshift(y):e.unshift(y)}function h(u,f){e.length>1&&e.sort(u||Og),i.length>1&&i.sort(f||Pu),n.length>1&&n.sort(f||Pu)}function d(){for(let u=t,f=s.length;u<f;u++){let p=s[u];if(p.id===null)break;p.id=null,p.object=null,p.geometry=null,p.material=null,p.group=null}}return{opaque:e,transmissive:i,transparent:n,init:r,push:l,unshift:c,finish:d,sort:h}}function Ug(){let s=new WeakMap;function t(i,n){let r=s.get(i),a;return r===void 0?(a=new Iu,s.set(i,[a])):n>=r.length?(a=new Iu,r.push(a)):a=r[n],a}function e(){s=new WeakMap}return{get:t,dispose:e}}function Fg(){let s={};return{get:function(t){if(s[t.id]!==void 0)return s[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={direction:new H,color:new Vt};break;case"SpotLight":e={position:new H,direction:new H,color:new Vt,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new H,color:new Vt,distance:0,decay:0};break;case"HemisphereLight":e={direction:new H,skyColor:new Vt,groundColor:new Vt};break;case"RectAreaLight":e={color:new Vt,position:new H,halfWidth:new H,halfHeight:new H};break}return s[t.id]=e,e}}}function kg(){let s={};return{get:function(t){if(s[t.id]!==void 0)return s[t.id];let e;switch(t.type){case"SunLight":case"DirectionalLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Wt};break;case"SpotLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Wt};break;case"PointLight":e={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Wt,shadowCameraNear:1,shadowCameraFar:1e3};break}return s[t.id]=e,e}}}var Bg=0;function zg(s,t){return(t.castShadow?2:0)-(s.castShadow?2:0)+(t.map?1:0)-(s.map?1:0)}function Hg(s){let t=new Fg,e=kg(),i={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)i.probe.push(new H);let n=new H,r=new Ie,a=new Ie;function o(c){let h=0,d=0,u=0;for(let R=0;R<9;R++)i.probe[R].set(0,0,0);let f=0,p=0,g=0,m=0,x=0,y=0,A=0,b=0,w=0,E=0,_=0,S=0,L=0,I=0;c.sort(zg);for(let R=0,k=c.length;R<k;R++){let N=c[R],X=N.color,z=N.intensity,q=N.distance,rt=null;if(N.shadow&&N.shadow.map&&(N.shadow.map.texture.format===Wn?rt=N.shadow.map.texture:rt=N.shadow.map.depthTexture||N.shadow.map.texture),N.isAmbientLight)h+=X.r*z,d+=X.g*z,u+=X.b*z;else if(N.isLightProbe){for(let $=0;$<9;$++)i.probe[$].addScaledVector(N.sh.coefficients[$],z);I++}else if(N.isSunLight){let $=t.get(N);if($.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let et=N.shadow,Z=e.get(N);Z.shadowIntensity=et.intensity,Z.shadowBias=et.bias,Z.shadowNormalBias=et.normalBias,Z.shadowRadius=et.radius,Z.shadowMapSize.copy(et.mapSize).multiply(et.getFrameExtents()),i.sunShadow[p]=Z,i.sunShadowMap[p]=rt;let Tt=et.getViewportCount();for(let It=0;It<Tt;It++)i.sunShadowMatrix[g+It]=et.getMatrix(It),i.sunShadowCascade[g+It]=et._cascadeData[It];g+=Tt,p++}i.sun[f]=$,f++}else if(N.isDirectionalLight){let $=t.get(N);if($.color.copy(N.color).multiplyScalar(N.intensity),N.castShadow){let et=N.shadow,Z=e.get(N);Z.shadowIntensity=et.intensity,Z.shadowBias=et.bias,Z.shadowNormalBias=et.normalBias,Z.shadowRadius=et.radius,Z.shadowMapSize=et.mapSize,i.directionalShadow[m]=Z,i.directionalShadowMap[m]=rt,i.directionalShadowMatrix[m]=N.shadow.matrix,w++}i.directional[m]=$,m++}else if(N.isSpotLight){let $=t.get(N);$.position.setFromMatrixPosition(N.matrixWorld),$.color.copy(X).multiplyScalar(z),$.distance=q,$.coneCos=Math.cos(N.angle),$.penumbraCos=Math.cos(N.angle*(1-N.penumbra)),$.decay=N.decay,i.spot[y]=$;let et=N.shadow;if(N.map&&(i.spotLightMap[S]=N.map,S++,et.updateMatrices(N),N.castShadow&&L++),i.spotLightMatrix[y]=et.matrix,N.castShadow){let Z=e.get(N);Z.shadowIntensity=et.intensity,Z.shadowBias=et.bias,Z.shadowNormalBias=et.normalBias,Z.shadowRadius=et.radius,Z.shadowMapSize=et.mapSize,i.spotShadow[y]=Z,i.spotShadowMap[y]=rt,_++}y++}else if(N.isRectAreaLight){let $=t.get(N);$.color.copy(X).multiplyScalar(z),$.halfWidth.set(N.width*.5,0,0),$.halfHeight.set(0,N.height*.5,0),i.rectArea[A]=$,A++}else if(N.isPointLight){let $=t.get(N);if($.color.copy(N.color).multiplyScalar(N.intensity),$.distance=N.distance,$.decay=N.decay,N.castShadow){let et=N.shadow,Z=e.get(N);Z.shadowIntensity=et.intensity,Z.shadowBias=et.bias,Z.shadowNormalBias=et.normalBias,Z.shadowRadius=et.radius,Z.shadowMapSize=et.mapSize,Z.shadowCameraNear=et.camera.near,Z.shadowCameraFar=et.camera.far,i.pointShadow[x]=Z,i.pointShadowMap[x]=rt,i.pointShadowMatrix[x]=N.shadow.matrix,E++}i.point[x]=$,x++}else if(N.isHemisphereLight){let $=t.get(N);$.skyColor.copy(N.color).multiplyScalar(z),$.groundColor.copy(N.groundColor).multiplyScalar(z),i.hemi[b]=$,b++}}A>0&&(s.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=Ot.LTC_FLOAT_1,i.rectAreaLTC2=Ot.LTC_FLOAT_2):(i.rectAreaLTC1=Ot.LTC_HALF_1,i.rectAreaLTC2=Ot.LTC_HALF_2)),i.ambient[0]=h,i.ambient[1]=d,i.ambient[2]=u;let C=i.hash;(C.sunLength!==f||C.directionalLength!==m||C.pointLength!==x||C.spotLength!==y||C.rectAreaLength!==A||C.hemiLength!==b||C.numSunShadows!==p||C.numDirectionalShadows!==w||C.numPointShadows!==E||C.numSpotShadows!==_||C.numSpotMaps!==S||C.numLightProbes!==I)&&(i.sun.length=f,i.directional.length=m,i.spot.length=y,i.rectArea.length=A,i.point.length=x,i.hemi.length=b,i.sunShadow.length=p,i.sunShadowMap.length=p,i.sunShadowMatrix.length=g,i.sunShadowCascade.length=g,i.directionalShadow.length=w,i.directionalShadowMap.length=w,i.directionalShadowMatrix.length=w,i.pointShadow.length=E,i.pointShadowMap.length=E,i.pointShadowMatrix.length=E,i.spotShadow.length=_,i.spotShadowMap.length=_,i.spotLightMatrix.length=_+S-L,i.spotLightMap.length=S,i.numSpotLightShadowsWithMaps=L,i.numLightProbes=I,C.sunLength=f,C.directionalLength=m,C.pointLength=x,C.spotLength=y,C.rectAreaLength=A,C.hemiLength=b,C.numSunShadows=p,C.numDirectionalShadows=w,C.numPointShadows=E,C.numSpotShadows=_,C.numSpotMaps=S,C.numLightProbes=I,i.version=Bg++)}function l(c,h){let d=0,u=0,f=0,p=0,g=0,m=0,x=h.matrixWorldInverse;for(let y=0,A=c.length;y<A;y++){let b=c[y];if(b.isSunLight){let w=i.sun[d];w.direction.setFromMatrixPosition(b.matrixWorld),w.direction.transformDirection(x),d++}else if(b.isDirectionalLight){let w=i.directional[u];w.direction.setFromMatrixPosition(b.matrixWorld),n.setFromMatrixPosition(b.target.matrixWorld),w.direction.sub(n),w.direction.transformDirection(x),u++}else if(b.isSpotLight){let w=i.spot[p];w.position.setFromMatrixPosition(b.matrixWorld),w.position.applyMatrix4(x),w.direction.setFromMatrixPosition(b.matrixWorld),n.setFromMatrixPosition(b.target.matrixWorld),w.direction.sub(n),w.direction.transformDirection(x),p++}else if(b.isRectAreaLight){let w=i.rectArea[g];w.position.setFromMatrixPosition(b.matrixWorld),w.position.applyMatrix4(x),a.identity(),r.copy(b.matrixWorld),r.premultiply(x),a.extractRotation(r),w.halfWidth.set(b.width*.5,0,0),w.halfHeight.set(0,b.height*.5,0),w.halfWidth.applyMatrix4(a),w.halfHeight.applyMatrix4(a),g++}else if(b.isPointLight){let w=i.point[f];w.position.setFromMatrixPosition(b.matrixWorld),w.position.applyMatrix4(x),f++}else if(b.isHemisphereLight){let w=i.hemi[m];w.direction.setFromMatrixPosition(b.matrixWorld),w.direction.transformDirection(x),m++}}}return{setup:o,setupView:l,state:i}}function Lu(s){let t=new Hg(s),e=[],i=[],n=[];function r(d){h.camera=d,e.length=0,i.length=0,n.length=0}function a(d){d.isLightProbeGrid?n.push(d):e.push(d)}function o(d){i.push(d)}function l(){t.setup(e),n.sort((d,u)=>d.priority-u.priority||d.id-u.id)}function c(d){t.setupView(e,d)}let h={lightsArray:e,shadowsArray:i,lightProbeGridArray:n,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:r,state:h,setupLights:l,setupLightsView:c,pushLight:a,pushShadow:o}}function Gg(s){let t=new WeakMap;function e(n,r=0){let a=t.get(n),o;return a===void 0?(o=new Lu(s),t.set(n,[o])):r>=a.length?(o=new Lu(s),a.push(o)):o=a[r],o}function i(){t=new WeakMap}return{get:e,dispose:i}}var Vg=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,Wg=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,qg=[new H(1,0,0),new H(-1,0,0),new H(0,1,0),new H(0,-1,0),new H(0,0,1),new H(0,0,-1)],Xg=[new H(0,-1,0),new H(0,-1,0),new H(0,0,1),new H(0,0,-1),new H(0,-1,0),new H(0,-1,0)],Du=new Ie,Hr=new H,wc=new H;function Yg(s,t,e){let i=new kn,n=new Wt,r=new Wt,a=new Be,o=new Ka,l=new Ja,c={},h=e.maxTextureSize,d={[Gn]:ai,[ai]:Gn,[yi]:yi},u=new Fe({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Wt},radius:{value:4}},vertexShader:Vg,fragmentShader:Wg}),f=u.clone();f.defines.HORIZONTAL_PASS=1;let p=new Oe;p.setAttribute("position",new Ae(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let g=new kt(p,u),m=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ts;let x=this.type;this.render=function(E,_,S){if(m.enabled===!1||m.autoUpdate===!1&&m.needsUpdate===!1||E.length===0)return;this.type===wh&&(te("WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead."),this.type=ts);let L=s.getRenderTarget(),I=s.getActiveCubeFace(),C=s.getActiveMipmapLevel(),R=s.state;R.setBlending(Sn),R.buffers.depth.getReversed()===!0?R.buffers.color.setClear(0,0,0,0):R.buffers.color.setClear(1,1,1,1),R.buffers.depth.setTest(!0),R.setScissorTest(!1);let k=x!==this.type;k&&_.traverse(function(N){N.material&&(Array.isArray(N.material)?N.material.forEach(X=>X.needsUpdate=!0):N.material.needsUpdate=!0)});for(let N=0,X=E.length;N<X;N++){let z=E[N],q=z.shadow;if(q===void 0){te("WebGLShadowMap:",z,"has no shadow.");continue}if(q.autoUpdate===!1&&q.needsUpdate===!1)continue;n.copy(q.mapSize);let rt=q.getFrameExtents();n.multiply(rt),r.copy(q.mapSize),(n.x>h||n.y>h)&&(n.x>h&&(r.x=Math.floor(h/rt.x),n.x=r.x*rt.x,q.mapSize.x=r.x),n.y>h&&(r.y=Math.floor(h/rt.y),n.y=r.y*rt.y,q.mapSize.y=r.y));let $=s.state.buffers.depth.getReversed();if(q.camera._reversedDepth=$,q.map===null||k===!0){if(q.map!==null&&(q.map.depthTexture!==null&&(q.map.depthTexture.dispose(),q.map.depthTexture=null),q.map.dispose()),this.type===Gs){if(z.isPointLight){te("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}q.map=new qe(n.x,n.y,{format:Wn,type:Je,minFilter:gi,magFilter:gi,generateMipmaps:!1}),q.map.texture.name=z.name+".shadowMap",q.map.depthTexture=new bn(n.x,n.y,$i),q.map.depthTexture.name=z.name+".shadowMapDepth",q.map.depthTexture.format=xn,q.map.depthTexture.compareFunction=null,q.map.depthTexture.minFilter=ni,q.map.depthTexture.magFilter=ni}else z.isPointLight?(q.map=new Vr(n.x),q.map.depthTexture=new vr(n.x,Yi)):(q.map=new qe(n.x,n.y),q.map.depthTexture=new bn(n.x,n.y,Yi)),q.map.depthTexture.name=z.name+".shadowMap",q.map.depthTexture.format=xn,this.type===ts?(q.map.depthTexture.compareFunction=$?xc:gc,q.map.depthTexture.minFilter=gi,q.map.depthTexture.magFilter=gi):(q.map.depthTexture.compareFunction=null,q.map.depthTexture.minFilter=ni,q.map.depthTexture.magFilter=ni);q.camera.updateProjectionMatrix()}q.map.isWebGLCubeRenderTarget!==!0&&(q.map.width!==n.x||q.map.height!==n.y)&&q.map.setSize(n.x,n.y);let et=q.map.isWebGLCubeRenderTarget?6:q.getViewportCount();z.isPointLight!==!0&&q.updateMatrices(z,S);let Z=(q.camera.layers.mask&4294967294)!==0?q.camera.layers:S.layers;for(let Tt=0;Tt<et;Tt++){let It=q.getCamera(Tt);if(z.isPointLight){let K=q.camera,pt=q.matrix,yt=z.distance||K.far;yt!==K.far&&(K.far=yt,K.updateProjectionMatrix()),Hr.setFromMatrixPosition(z.matrixWorld),K.position.copy(Hr),wc.copy(K.position),wc.add(qg[Tt]),K.up.copy(Xg[Tt]),K.lookAt(wc),K.updateMatrixWorld(),pt.makeTranslation(-Hr.x,-Hr.y,-Hr.z),Du.multiplyMatrices(K.projectionMatrix,K.matrixWorldInverse),q._frustum.setFromProjectionMatrix(Du,K.coordinateSystem,K.reversedDepth)}if(q.map.isWebGLCubeRenderTarget)s.setRenderTarget(q.map,Tt),s.clear();else{Tt===0&&(s.setRenderTarget(q.map),s.clear());let K=q.getViewport(Tt);a.set(r.x*K.x,r.y*K.y,r.x*K.z,r.y*K.w),R.viewport(a)}i=q.getFrustum(Tt),b(_,S,It,z,Z,this.type)}q.isPointLightShadow!==!0&&this.type===Gs&&y(q,S),q.needsUpdate=!1}x=this.type,m.needsUpdate=!1,s.setRenderTarget(L,I,C)};function y(E,_){let S=t.update(g);u.defines.VSM_SAMPLES!==E.blurSamples&&(u.defines.VSM_SAMPLES=E.blurSamples,f.defines.VSM_SAMPLES=E.blurSamples,u.needsUpdate=!0,f.needsUpdate=!0),E.mapPass===null?E.mapPass=new qe(n.x,n.y,{format:Wn,type:Je}):(E.mapPass.width!==E.map.width||E.mapPass.height!==E.map.height)&&E.mapPass.setSize(E.map.width,E.map.height),u.uniforms.shadow_pass.value=E.map.depthTexture,u.uniforms.resolution.value.set(E.map.width,E.map.height),u.uniforms.radius.value=E.radius,s.setRenderTarget(E.mapPass),s.clear(),s.renderBufferDirect(_,null,S,u,g,null),f.uniforms.shadow_pass.value=E.mapPass.texture,f.uniforms.resolution.value.set(E.map.width,E.map.height),f.uniforms.radius.value=E.radius,s.setRenderTarget(E.map),s.clear(),s.renderBufferDirect(_,null,S,f,g,null)}function A(E,_,S,L){let I=null,C=S.isPointLight===!0?E.customDistanceMaterial:E.customDepthMaterial;if(C!==void 0)I=C;else if(I=S.isPointLight===!0?l:o,s.localClippingEnabled&&_.clipShadows===!0&&Array.isArray(_.clippingPlanes)&&_.clippingPlanes.length!==0||_.displacementMap&&_.displacementScale!==0||_.alphaMap&&_.alphaTest>0||_.map&&_.alphaTest>0||_.alphaToCoverage===!0){let R=I.uuid,k=_.uuid,N=c[R];N===void 0&&(N={},c[R]=N);let X=N[k];X===void 0&&(X=I.clone(),N[k]=X,_.addEventListener("dispose",w)),I=X}if(I.visible=_.visible,I.wireframe=_.wireframe,L===Gs?I.side=_.shadowSide!==null?_.shadowSide:_.side:I.side=_.shadowSide!==null?_.shadowSide:d[_.side],I.alphaMap=_.alphaMap,I.alphaTest=_.alphaToCoverage===!0?.5:_.alphaTest,I.map=_.map,I.clipShadows=_.clipShadows,I.clippingPlanes=_.clippingPlanes,I.clipIntersection=_.clipIntersection,I.displacementMap=_.displacementMap,I.displacementScale=_.displacementScale,I.displacementBias=_.displacementBias,I.wireframeLinewidth=_.wireframeLinewidth,I.linewidth=_.linewidth,S.isPointLight===!0&&I.isMeshDistanceMaterial===!0){let R=s.properties.get(I);R.light=S}return I}function b(E,_,S,L,I,C){if(E.visible===!1)return;if(E.layers.test(I)&&(E.isMesh||E.isLine||E.isPoints)&&(E.castShadow||E.receiveShadow&&C===Gs)&&(!E.frustumCulled||E.intersectsFrustum(i))){E.modelViewMatrix.multiplyMatrices(S.matrixWorldInverse,E.matrixWorld);let N=t.update(E),X=E.material;if(Array.isArray(X)){let z=N.groups;for(let q=0,rt=z.length;q<rt;q++){let $=z[q],et=X[$.materialIndex];if(et&&et.visible){let Z=A(E,et,L,C);E.onBeforeShadow(s,E,_,S,N,Z,$),s.renderBufferDirect(S,null,N,Z,E,$),E.onAfterShadow(s,E,_,S,N,Z,$)}}}else if(X.visible){let z=A(E,X,L,C);E.onBeforeShadow(s,E,_,S,N,z,null),s.renderBufferDirect(S,null,N,z,E,null),E.onAfterShadow(s,E,_,S,N,z,null)}}let k=E.children;for(let N=0,X=k.length;N<X;N++)b(k[N],_,S,L,I,C)}function w(E){E.target.removeEventListener("dispose",w);for(let S in c){let L=c[S],I=E.target.uuid;I in L&&(L[I].dispose(),delete L[I])}}}function $g(s,t){function e(){let O=!1,st=new Be,tt=null,bt=new Be(0,0,0,0);return{setMask:function(gt){tt!==gt&&!O&&(s.colorMask(gt,gt,gt,gt),tt=gt)},setLocked:function(gt){O=gt},setClear:function(gt,_t,Gt,he,dt){dt===!0&&(gt*=he,_t*=he,Gt*=he),st.set(gt,_t,Gt,he),bt.equals(st)===!1&&(s.clearColor(gt,_t,Gt,he),bt.copy(st))},reset:function(){O=!1,tt=null,bt.set(-1,0,0,0)}}}function i(){let O=!1,st=!1,tt=null,bt=null,gt=null;return{setReversed:function(_t){if(st!==_t){let Gt=t.get("EXT_clip_control");_t?Gt.clipControlEXT(Gt.LOWER_LEFT_EXT,Gt.ZERO_TO_ONE_EXT):Gt.clipControlEXT(Gt.LOWER_LEFT_EXT,Gt.NEGATIVE_ONE_TO_ONE_EXT),st=_t;let he=gt;gt=null,this.setClear(he)}},getReversed:function(){return st},setTest:function(_t){_t?ct(s.DEPTH_TEST):J(s.DEPTH_TEST)},setMask:function(_t){tt!==_t&&!O&&(s.depthMask(_t),tt=_t)},setFunc:function(_t){if(st&&(_t=ru[_t]),bt!==_t){switch(_t){case La:s.depthFunc(s.NEVER);break;case Da:s.depthFunc(s.ALWAYS);break;case Na:s.depthFunc(s.LESS);break;case ws:s.depthFunc(s.LEQUAL);break;case Oa:s.depthFunc(s.EQUAL);break;case Ua:s.depthFunc(s.GEQUAL);break;case Fa:s.depthFunc(s.GREATER);break;case ka:s.depthFunc(s.NOTEQUAL);break;default:s.depthFunc(s.LEQUAL)}bt=_t}},setLocked:function(_t){O=_t},setClear:function(_t){gt!==_t&&(gt=_t,st&&(_t=1-_t),s.clearDepth(_t))},reset:function(){O=!1,tt=null,bt=null,gt=null,st=!1}}}function n(){let O=!1,st=null,tt=null,bt=null,gt=null,_t=null,Gt=null,he=null,dt=null;return{setTest:function(qt){O||(qt?ct(s.STENCIL_TEST):J(s.STENCIL_TEST))},setMask:function(qt){st!==qt&&!O&&(s.stencilMask(qt),st=qt)},setFunc:function(qt,oe,Nt){(tt!==qt||bt!==oe||gt!==Nt)&&(s.stencilFunc(qt,oe,Nt),tt=qt,bt=oe,gt=Nt)},setOp:function(qt,oe,Nt){(_t!==qt||Gt!==oe||he!==Nt)&&(s.stencilOp(qt,oe,Nt),_t=qt,Gt=oe,he=Nt)},setLocked:function(qt){O=qt},setClear:function(qt){dt!==qt&&(s.clearStencil(qt),dt=qt)},reset:function(){O=!1,st=null,tt=null,bt=null,gt=null,_t=null,Gt=null,he=null,dt=null}}}let r=new e,a=new i,o=new n,l={},c=new WeakMap,h={},d={},u={},f=new WeakMap,p=[],g=null,m=!1,x=null,y=null,A=null,b=null,w=null,E=null,_=null,S=new Vt(0,0,0),L=0,I=!1,C=null,R=null,k=null,N=null,X=null,z=s.getParameter(s.MAX_COMBINED_TEXTURE_IMAGE_UNITS),q=!1,rt=0,$=s.getParameter(s.VERSION);$.indexOf("WebGL")!==-1?(rt=parseFloat(/^WebGL (\d)/.exec($)[1]),q=rt>=1):$.indexOf("OpenGL ES")!==-1&&(rt=parseFloat(/^OpenGL ES (\d)/.exec($)[1]),q=rt>=2);let et=null,Z={},Tt=s.getParameter(s.SCISSOR_BOX),It=s.getParameter(s.VIEWPORT),K=new Be().fromArray(Tt),pt=new Be().fromArray(It);function yt(O,st,tt,bt){let gt=new Uint8Array(4),_t=s.createTexture();s.bindTexture(O,_t),s.texParameteri(O,s.TEXTURE_MIN_FILTER,s.NEAREST),s.texParameteri(O,s.TEXTURE_MAG_FILTER,s.NEAREST);for(let Gt=0;Gt<tt;Gt++)O===s.TEXTURE_3D||O===s.TEXTURE_2D_ARRAY?s.texImage3D(st,0,s.RGBA,1,1,bt,0,s.RGBA,s.UNSIGNED_BYTE,gt):s.texImage2D(st+Gt,0,s.RGBA,1,1,0,s.RGBA,s.UNSIGNED_BYTE,gt);return _t}let Et={};Et[s.TEXTURE_2D]=yt(s.TEXTURE_2D,s.TEXTURE_2D,1),Et[s.TEXTURE_CUBE_MAP]=yt(s.TEXTURE_CUBE_MAP,s.TEXTURE_CUBE_MAP_POSITIVE_X,6),Et[s.TEXTURE_2D_ARRAY]=yt(s.TEXTURE_2D_ARRAY,s.TEXTURE_2D_ARRAY,1,1),Et[s.TEXTURE_3D]=yt(s.TEXTURE_3D,s.TEXTURE_3D,1,1),r.setClear(0,0,0,1),a.setClear(1),o.setClear(0),ct(s.DEPTH_TEST),a.setFunc(ws),Ge(!1),we(ic),ct(s.CULL_FACE),Ut(Sn);function ct(O){h[O]!==!0&&(s.enable(O),h[O]=!0)}function J(O){h[O]!==!1&&(s.disable(O),h[O]=!1)}function Dt(O,st){return u[O]!==st?(s.bindFramebuffer(O,st),u[O]=st,O===s.DRAW_FRAMEBUFFER&&(u[s.FRAMEBUFFER]=st),O===s.FRAMEBUFFER&&(u[s.DRAW_FRAMEBUFFER]=st),!0):!1}function wt(O,st){let tt=p,bt=!1;if(O){tt=f.get(st),tt===void 0&&(tt=[],f.set(st,tt));let gt=O.textures;if(tt.length!==gt.length||tt[0]!==s.COLOR_ATTACHMENT0){for(let _t=0,Gt=gt.length;_t<Gt;_t++)tt[_t]=s.COLOR_ATTACHMENT0+_t;tt.length=gt.length,bt=!0}}else tt[0]!==s.BACK&&(tt[0]=s.BACK,bt=!0);bt&&s.drawBuffers(tt)}function Jt(O){return g!==O?(s.useProgram(O),g=O,!0):!1}let ce={[es]:s.FUNC_ADD,[Rh]:s.FUNC_SUBTRACT,[Ch]:s.FUNC_REVERSE_SUBTRACT};ce[Ph]=s.MIN,ce[Ih]=s.MAX;let ee={[Lh]:s.ZERO,[Dh]:s.ONE,[Nh]:s.SRC_COLOR,[rc]:s.SRC_ALPHA,[zh]:s.SRC_ALPHA_SATURATE,[kh]:s.DST_COLOR,[Uh]:s.DST_ALPHA,[Oh]:s.ONE_MINUS_SRC_COLOR,[ac]:s.ONE_MINUS_SRC_ALPHA,[Bh]:s.ONE_MINUS_DST_COLOR,[Fh]:s.ONE_MINUS_DST_ALPHA,[Hh]:s.CONSTANT_COLOR,[Gh]:s.ONE_MINUS_CONSTANT_COLOR,[Vh]:s.CONSTANT_ALPHA,[Wh]:s.ONE_MINUS_CONSTANT_ALPHA};function Ut(O,st,tt,bt,gt,_t,Gt,he,dt,qt){if(O===Sn){m===!0&&(J(s.BLEND),m=!1);return}if(m===!1&&(ct(s.BLEND),m=!0),O!==Ah){if(O!==x||qt!==I){if((y!==es||w!==es)&&(s.blendEquation(s.FUNC_ADD),y=es,w=es),qt)switch(O){case Vn:s.blendFuncSeparate(s.ONE,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case Di:s.blendFunc(s.ONE,s.ONE);break;case nc:s.blendFuncSeparate(s.ZERO,s.ONE_MINUS_SRC_COLOR,s.ZERO,s.ONE);break;case sc:s.blendFuncSeparate(s.DST_COLOR,s.ONE_MINUS_SRC_ALPHA,s.ZERO,s.ONE);break;default:ie("WebGLState: Invalid blending: ",O);break}else switch(O){case Vn:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE_MINUS_SRC_ALPHA,s.ONE,s.ONE_MINUS_SRC_ALPHA);break;case Di:s.blendFuncSeparate(s.SRC_ALPHA,s.ONE,s.ONE,s.ONE);break;case nc:ie("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case sc:ie("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:ie("WebGLState: Invalid blending: ",O);break}A=null,b=null,E=null,_=null,S.set(0,0,0),L=0,x=O,I=qt}return}gt=gt||st,_t=_t||tt,Gt=Gt||bt,(st!==y||gt!==w)&&(s.blendEquationSeparate(ce[st],ce[gt]),y=st,w=gt),(tt!==A||bt!==b||_t!==E||Gt!==_)&&(s.blendFuncSeparate(ee[tt],ee[bt],ee[_t],ee[Gt]),A=tt,b=bt,E=_t,_=Gt),(he.equals(S)===!1||dt!==L)&&(s.blendColor(he.r,he.g,he.b,dt),S.copy(he),L=dt),x=O,I=!1}function Re(O,st){O.side===yi?J(s.CULL_FACE):ct(s.CULL_FACE);let tt=O.side===ai;st&&(tt=!tt),Ge(tt),O.blending===Vn&&O.transparent===!1?Ut(Sn):Ut(O.blending,O.blendEquation,O.blendSrc,O.blendDst,O.blendEquationAlpha,O.blendSrcAlpha,O.blendDstAlpha,O.blendColor,O.blendAlpha,O.premultipliedAlpha),a.setFunc(O.depthFunc),a.setTest(O.depthTest),a.setMask(O.depthWrite),r.setMask(O.colorWrite);let bt=O.stencilWrite;o.setTest(bt),bt&&(o.setMask(O.stencilWriteMask),o.setFunc(O.stencilFunc,O.stencilRef,O.stencilFuncMask),o.setOp(O.stencilFail,O.stencilZFail,O.stencilZPass)),Ye(O.polygonOffset,O.polygonOffsetFactor,O.polygonOffsetUnits),O.alphaToCoverage===!0?ct(s.SAMPLE_ALPHA_TO_COVERAGE):J(s.SAMPLE_ALPHA_TO_COVERAGE)}function Ge(O){C!==O&&(O?s.frontFace(s.CW):s.frontFace(s.CCW),C=O)}function we(O){O!==Th?(ct(s.CULL_FACE),O!==R&&(O===ic?s.cullFace(s.BACK):O===Eh?s.cullFace(s.FRONT):s.cullFace(s.FRONT_AND_BACK))):J(s.CULL_FACE),R=O}function Ui(O){O!==k&&(q&&s.lineWidth(O),k=O)}function Ye(O,st,tt){O?(ct(s.POLYGON_OFFSET_FILL),(N!==st||X!==tt)&&(N=st,X=tt,a.getReversed()&&(st=-st,tt=-tt),s.polygonOffset(st,tt))):J(s.POLYGON_OFFSET_FILL)}function bi(O){O?ct(s.SCISSOR_TEST):J(s.SCISSOR_TEST)}function Mi(O){O===void 0&&(O=s.TEXTURE0+z-1),et!==O&&(s.activeTexture(O),et=O)}function Si(O,st,tt){tt===void 0&&(et===null?tt=s.TEXTURE0+z-1:tt=et);let bt=Z[tt];bt===void 0&&(bt={type:void 0,texture:void 0},Z[tt]=bt),(bt.type!==O||bt.texture!==st)&&(et!==tt&&(s.activeTexture(tt),et=tt),s.bindTexture(O,st||Et[O]),bt.type=O,bt.texture=st)}function B(){let O=Z[et];O!==void 0&&O.type!==void 0&&(s.bindTexture(O.type,null),O.type=void 0,O.texture=void 0)}function Ti(){try{s.compressedTexImage2D(...arguments)}catch(O){ie("WebGLState:",O)}}function Le(){try{s.compressedTexImage3D(...arguments)}catch(O){ie("WebGLState:",O)}}function De(){try{s.texSubImage2D(...arguments)}catch(O){ie("WebGLState:",O)}}function Lt(){try{s.texSubImage3D(...arguments)}catch(O){ie("WebGLState:",O)}}function Ve(){try{s.compressedTexSubImage2D(...arguments)}catch(O){ie("WebGLState:",O)}}function jt(){try{s.compressedTexSubImage3D(...arguments)}catch(O){ie("WebGLState:",O)}}function ne(){try{s.texStorage2D(...arguments)}catch(O){ie("WebGLState:",O)}}function P(){try{s.texStorage3D(...arguments)}catch(O){ie("WebGLState:",O)}}function T(){try{s.texImage2D(...arguments)}catch(O){ie("WebGLState:",O)}}function Y(){try{s.texImage3D(...arguments)}catch(O){ie("WebGLState:",O)}}function ft(O){return d[O]!==void 0?d[O]:s.getParameter(O)}function at(O,st){d[O]!==st&&(s.pixelStorei(O,st),d[O]=st)}function vt(O){K.equals(O)===!1&&(s.scissor(O.x,O.y,O.z,O.w),K.copy(O))}function Ct(O){pt.equals(O)===!1&&(s.viewport(O.x,O.y,O.z,O.w),pt.copy(O))}function it(O,st){let tt=c.get(st);tt===void 0&&(tt=new WeakMap,c.set(st,tt));let bt=tt.get(O);bt===void 0&&(bt=s.getUniformBlockIndex(st,O.name),s.uniformBlockBinding(st,bt,bt),tt.set(O,bt))}function nt(O,st,tt){let gt=c.get(st).get(O);l[gt]!==tt&&(s.bindBufferBase(s.UNIFORM_BUFFER,gt,tt),l[gt]=tt)}function At(){s.disable(s.BLEND),s.disable(s.CULL_FACE),s.disable(s.DEPTH_TEST),s.disable(s.POLYGON_OFFSET_FILL),s.disable(s.SCISSOR_TEST),s.disable(s.STENCIL_TEST),s.disable(s.SAMPLE_ALPHA_TO_COVERAGE),s.blendEquation(s.FUNC_ADD),s.blendFunc(s.ONE,s.ZERO),s.blendFuncSeparate(s.ONE,s.ZERO,s.ONE,s.ZERO),s.blendColor(0,0,0,0),s.colorMask(!0,!0,!0,!0),s.clearColor(0,0,0,0),s.depthMask(!0),s.depthFunc(s.LESS),a.setReversed(!1),s.clearDepth(1),s.stencilMask(4294967295),s.stencilFunc(s.ALWAYS,0,4294967295),s.stencilOp(s.KEEP,s.KEEP,s.KEEP),s.clearStencil(0),s.cullFace(s.BACK),s.frontFace(s.CCW),s.polygonOffset(0,0),s.activeTexture(s.TEXTURE0),s.bindFramebuffer(s.FRAMEBUFFER,null),s.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),s.bindFramebuffer(s.READ_FRAMEBUFFER,null),s.useProgram(null),s.lineWidth(1),s.scissor(0,0,s.canvas.width,s.canvas.height),s.viewport(0,0,s.canvas.width,s.canvas.height),s.pixelStorei(s.PACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_ALIGNMENT,4),s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,!1),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),s.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,s.BROWSER_DEFAULT_WEBGL),s.pixelStorei(s.PACK_ROW_LENGTH,0),s.pixelStorei(s.PACK_SKIP_PIXELS,0),s.pixelStorei(s.PACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_ROW_LENGTH,0),s.pixelStorei(s.UNPACK_IMAGE_HEIGHT,0),s.pixelStorei(s.UNPACK_SKIP_PIXELS,0),s.pixelStorei(s.UNPACK_SKIP_ROWS,0),s.pixelStorei(s.UNPACK_SKIP_IMAGES,0),h={},d={},et=null,Z={},u={},l={},f=new WeakMap,p=[],g=null,m=!1,x=null,y=null,A=null,b=null,w=null,E=null,_=null,S=new Vt(0,0,0),L=0,I=!1,C=null,R=null,k=null,N=null,X=null,K.set(0,0,s.canvas.width,s.canvas.height),pt.set(0,0,s.canvas.width,s.canvas.height),r.reset(),a.reset(),o.reset()}return{buffers:{color:r,depth:a,stencil:o},enable:ct,disable:J,bindFramebuffer:Dt,drawBuffers:wt,useProgram:Jt,setBlending:Ut,setMaterial:Re,setFlipSided:Ge,setCullFace:we,setLineWidth:Ui,setPolygonOffset:Ye,setScissorTest:bi,activeTexture:Mi,bindTexture:Si,unbindTexture:B,compressedTexImage2D:Ti,compressedTexImage3D:Le,texImage2D:T,texImage3D:Y,pixelStorei:at,getParameter:ft,updateUBOMapping:it,uniformBlockBinding:nt,texStorage2D:ne,texStorage3D:P,texSubImage2D:De,texSubImage3D:Lt,compressedTexSubImage2D:Ve,compressedTexSubImage3D:jt,scissor:vt,viewport:Ct,reset:At}}function Zg(s,t,e,i,n,r,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new Wt,h=new WeakMap,d=new Set,u,f=new WeakMap,p=new Set,g=new FinalizationRegistry(P=>p.delete(P)),m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function x(P,T){return m?new OffscreenCanvas(P,T):cr("canvas")}function y(P,T,Y){let ft=1,at=ne(P);if((at.width>Y||at.height>Y)&&(ft=Y/Math.max(at.width,at.height)),ft<1)if(typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&P instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&P instanceof ImageBitmap||typeof VideoFrame<"u"&&P instanceof VideoFrame){let vt=Math.floor(ft*at.width),Ct=Math.floor(ft*at.height);u===void 0&&(u=x(vt,Ct));let it=T?x(vt,Ct):u;return it.width=vt,it.height=Ct,it.getContext("2d").drawImage(P,0,0,vt,Ct),te("WebGLRenderer: Texture has been resized from ("+at.width+"x"+at.height+") to ("+vt+"x"+Ct+")."),it}else return"data"in P&&te("WebGLRenderer: Image in DataTexture is too big ("+at.width+"x"+at.height+")."),P;return P}function A(P){return P.generateMipmaps}function b(P){s.generateMipmap(P)}function w(P){return P.isWebGLCubeRenderTarget?s.TEXTURE_CUBE_MAP:P.isWebGL3DRenderTarget?s.TEXTURE_3D:P.isWebGLArrayRenderTarget||P.isCompressedArrayTexture?s.TEXTURE_2D_ARRAY:s.TEXTURE_2D}function E(P,T,Y,ft,at,vt=!1){if(P!==null){if(s[P]!==void 0)return s[P];te("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+P+"'")}let Ct;ft&&(Ct=t.get("EXT_texture_norm16"),Ct||te("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let it=T;if(T===s.RED&&(Y===s.FLOAT&&(it=s.R32F),Y===s.HALF_FLOAT&&(it=s.R16F),Y===s.UNSIGNED_BYTE&&(it=s.R8),Y===s.UNSIGNED_SHORT&&Ct&&(it=Ct.R16_EXT),Y===s.SHORT&&Ct&&(it=Ct.R16_SNORM_EXT)),T===s.RED_INTEGER&&(Y===s.UNSIGNED_BYTE&&(it=s.R8UI),Y===s.UNSIGNED_SHORT&&(it=s.R16UI),Y===s.UNSIGNED_INT&&(it=s.R32UI),Y===s.BYTE&&(it=s.R8I),Y===s.SHORT&&(it=s.R16I),Y===s.INT&&(it=s.R32I)),T===s.RG&&(Y===s.FLOAT&&(it=s.RG32F),Y===s.HALF_FLOAT&&(it=s.RG16F),Y===s.UNSIGNED_BYTE&&(it=s.RG8),Y===s.UNSIGNED_SHORT&&Ct&&(it=Ct.RG16_EXT),Y===s.SHORT&&Ct&&(it=Ct.RG16_SNORM_EXT)),T===s.RG_INTEGER&&(Y===s.UNSIGNED_BYTE&&(it=s.RG8UI),Y===s.UNSIGNED_SHORT&&(it=s.RG16UI),Y===s.UNSIGNED_INT&&(it=s.RG32UI),Y===s.BYTE&&(it=s.RG8I),Y===s.SHORT&&(it=s.RG16I),Y===s.INT&&(it=s.RG32I)),T===s.RGB_INTEGER&&(Y===s.UNSIGNED_BYTE&&(it=s.RGB8UI),Y===s.UNSIGNED_SHORT&&(it=s.RGB16UI),Y===s.UNSIGNED_INT&&(it=s.RGB32UI),Y===s.BYTE&&(it=s.RGB8I),Y===s.SHORT&&(it=s.RGB16I),Y===s.INT&&(it=s.RGB32I)),T===s.RGBA_INTEGER&&(Y===s.UNSIGNED_BYTE&&(it=s.RGBA8UI),Y===s.UNSIGNED_SHORT&&(it=s.RGBA16UI),Y===s.UNSIGNED_INT&&(it=s.RGBA32UI),Y===s.BYTE&&(it=s.RGBA8I),Y===s.SHORT&&(it=s.RGBA16I),Y===s.INT&&(it=s.RGBA32I)),T===s.RGB&&(Y===s.UNSIGNED_SHORT&&Ct&&(it=Ct.RGB16_EXT),Y===s.SHORT&&Ct&&(it=Ct.RGB16_SNORM_EXT),Y===s.UNSIGNED_INT_5_9_9_9_REV&&(it=s.RGB9_E5),Y===s.UNSIGNED_INT_10F_11F_11F_REV&&(it=s.R11F_G11F_B10F)),T===s.RGBA){let nt=vt?lr:pe.getTransfer(at);Y===s.FLOAT&&(it=s.RGBA32F),Y===s.HALF_FLOAT&&(it=s.RGBA16F),Y===s.UNSIGNED_BYTE&&(it=nt===ve?s.SRGB8_ALPHA8:s.RGBA8),Y===s.UNSIGNED_SHORT&&Ct&&(it=Ct.RGBA16_EXT),Y===s.SHORT&&Ct&&(it=Ct.RGBA16_SNORM_EXT),Y===s.UNSIGNED_SHORT_4_4_4_4&&(it=s.RGBA4),Y===s.UNSIGNED_SHORT_5_5_5_1&&(it=s.RGB5_A1)}return(it===s.R16F||it===s.R32F||it===s.RG16F||it===s.RG32F||it===s.RGBA16F||it===s.RGBA32F)&&t.get("EXT_color_buffer_float"),it}function _(P,T){let Y;return P?T===null||T===Yi||T===ss?Y=s.DEPTH24_STENCIL8:T===$i?Y=s.DEPTH32F_STENCIL8:T===Ws&&(Y=s.DEPTH24_STENCIL8,te("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):T===null||T===Yi||T===ss?Y=s.DEPTH_COMPONENT24:T===$i?Y=s.DEPTH_COMPONENT32F:T===Ws&&(Y=s.DEPTH_COMPONENT16),Y}function S(P,T){return A(P)===!0||P.isFramebufferTexture&&P.minFilter!==ni&&P.minFilter!==gi?Math.log2(Math.max(T.width,T.height))+1:P.mipmaps.length>0?P.mipmaps.length:P.isCompressedTexture&&Array.isArray(P.image)?T.mipmaps.length:1}function L(P){let T=new WeakRef(P);i.get(P).__ref=T,p.add(T),g.register(P,T,T)}function I(P){let T=i.get(P).__ref;T!==void 0&&(p.delete(T),g.unregister(T))}function C(P){k(P.target)}function R(P){N(P.target)}function k(P){P.removeEventListener("dispose",C),I(P),z(P),P.isVideoTexture&&h.delete(P),P.isHTMLTexture&&d.delete(P)}function N(P){P.removeEventListener("dispose",R),I(P),rt(P)}function X(){for(let P of p){let T=P.deref();T!==void 0&&(T.isRenderTarget===!0?N(T):k(T))}p.clear(),d.clear()}function z(P){let T=i.get(P);if(T.__webglInit===void 0)return;let Y=P.source,ft=f.get(Y);if(ft){let at=ft[T.__cacheKey];at.usedTimes--,at.usedTimes===0&&q(P),Object.keys(ft).length===0&&f.delete(Y)}i.remove(P)}function q(P){let T=i.get(P);s.deleteTexture(T.__webglTexture);let Y=P.source,ft=f.get(Y);delete ft[T.__cacheKey],a.memory.textures--}function rt(P){let T=i.get(P);T.__depthDisposeCallback&&T.__depthDisposeCallback();let Y=P.depthTexture;if(Y&&Y.renderTarget===P&&k(Y),P.isWebGLCubeRenderTarget)for(let at=0;at<6;at++){if(Array.isArray(T.__webglFramebuffer[at]))for(let vt=0;vt<T.__webglFramebuffer[at].length;vt++)s.deleteFramebuffer(T.__webglFramebuffer[at][vt]);else s.deleteFramebuffer(T.__webglFramebuffer[at]);T.__webglDepthbuffer&&s.deleteRenderbuffer(T.__webglDepthbuffer[at])}else{if(Array.isArray(T.__webglFramebuffer))for(let at=0;at<T.__webglFramebuffer.length;at++)s.deleteFramebuffer(T.__webglFramebuffer[at]);else s.deleteFramebuffer(T.__webglFramebuffer);if(T.__webglDepthbuffer&&s.deleteRenderbuffer(T.__webglDepthbuffer),T.__webglMultisampledFramebuffer&&s.deleteFramebuffer(T.__webglMultisampledFramebuffer),T.__webglColorRenderbuffer)for(let at=0;at<T.__webglColorRenderbuffer.length;at++)T.__webglColorRenderbuffer[at]&&s.deleteRenderbuffer(T.__webglColorRenderbuffer[at]);T.__webglDepthRenderbuffer&&s.deleteRenderbuffer(T.__webglDepthRenderbuffer)}let ft=P.textures;for(let at=0,vt=ft.length;at<vt;at++){let Ct=i.get(ft[at]);Ct.__webglTexture&&(s.deleteTexture(Ct.__webglTexture),a.memory.textures--),i.remove(ft[at])}i.remove(P)}let $=0;function et(){$=0}function Z(){return $}function Tt(P){$=P}function It(){let P=$;return P>=n.maxTextures&&te("WebGLTextures: Trying to use "+(P+1)+" texture units while this GPU supports only "+n.maxTextures),$+=1,P}function K(P){let T=[];return T.push(P.wrapS),T.push(P.wrapT),T.push(P.wrapR||0),T.push(P.magFilter),T.push(P.minFilter),T.push(P.anisotropy),T.push(P.internalFormat),T.push(P.format),T.push(P.type),T.push(P.generateMipmaps),T.push(P.mipmapsAutoUpdate),T.push(P.premultiplyAlpha),T.push(P.flipY),T.push(P.unpackAlignment),T.push(P.colorSpace),T.join()}function pt(P,T){let Y=i.get(P);if(P.isVideoTexture&&Ve(P),P.isRenderTargetTexture===!1&&P.isExternalTexture!==!0&&P.version>0&&Y.__version!==P.version){let ft=P.image;if(ft===null)te("WebGLRenderer: Texture marked for update but no image data found.");else if(ft.complete===!1)te("WebGLRenderer: Texture marked for update but image is incomplete");else{Re(Y,P,T);return}}else P.isExternalTexture&&(Y.__webglTexture=P.sourceTexture?P.sourceTexture:null);e.bindTexture(s.TEXTURE_2D,Y.__webglTexture,s.TEXTURE0+T)}function yt(P,T){let Y=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&Y.__version!==P.version){Re(Y,P,T);return}else P.isExternalTexture&&(Y.__webglTexture=P.sourceTexture?P.sourceTexture:null);e.bindTexture(s.TEXTURE_2D_ARRAY,Y.__webglTexture,s.TEXTURE0+T)}function Et(P,T){let Y=i.get(P);if(P.isRenderTargetTexture===!1&&P.version>0&&Y.__version!==P.version){Re(Y,P,T);return}e.bindTexture(s.TEXTURE_3D,Y.__webglTexture,s.TEXTURE0+T)}function ct(P,T){let Y=i.get(P);if(P.version>0&&Y.__version!==P.version){Ge(Y,P,T);return}e.bindTexture(s.TEXTURE_CUBE_MAP,Y.__webglTexture,s.TEXTURE0+T)}let J={[As]:s.REPEAT,[Ii]:s.CLAMP_TO_EDGE,[Ba]:s.MIRRORED_REPEAT},Dt={[ni]:s.NEAREST,[Yh]:s.NEAREST_MIPMAP_NEAREST,[Nr]:s.NEAREST_MIPMAP_LINEAR,[gi]:s.LINEAR,[uo]:s.LINEAR_MIPMAP_NEAREST,[Tn]:s.LINEAR_MIPMAP_LINEAR},wt={[Jh]:s.NEVER,[_c]:s.ALWAYS,[jh]:s.LESS,[gc]:s.LEQUAL,[Qh]:s.EQUAL,[xc]:s.GEQUAL,[tu]:s.GREATER,[eu]:s.NOTEQUAL};function Jt(P,T){if(T.type===$i&&t.has("OES_texture_float_linear")===!1&&(T.magFilter===gi||T.magFilter===uo||T.magFilter===Nr||T.magFilter===Tn||T.minFilter===gi||T.minFilter===uo||T.minFilter===Nr||T.minFilter===Tn)&&te("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),s.texParameteri(P,s.TEXTURE_WRAP_S,J[T.wrapS]),s.texParameteri(P,s.TEXTURE_WRAP_T,J[T.wrapT]),(P===s.TEXTURE_3D||P===s.TEXTURE_2D_ARRAY)&&s.texParameteri(P,s.TEXTURE_WRAP_R,J[T.wrapR]),s.texParameteri(P,s.TEXTURE_MAG_FILTER,Dt[T.magFilter]),s.texParameteri(P,s.TEXTURE_MIN_FILTER,Dt[T.minFilter]),T.compareFunction&&(s.texParameteri(P,s.TEXTURE_COMPARE_MODE,s.COMPARE_REF_TO_TEXTURE),s.texParameteri(P,s.TEXTURE_COMPARE_FUNC,wt[T.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(T.magFilter===ni||T.minFilter!==Nr&&T.minFilter!==Tn||T.type===$i&&t.has("OES_texture_float_linear")===!1)return;if(T.anisotropy>1||i.get(T).__currentAnisotropy){let Y=t.get("EXT_texture_filter_anisotropic");s.texParameterf(P,Y.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(T.anisotropy,n.getMaxAnisotropy())),i.get(T).__currentAnisotropy=T.anisotropy}}}function ce(P,T){let Y=!1;P.__webglInit===void 0&&(P.__webglInit=!0,T.addEventListener("dispose",C),L(T));let ft=T.source,at=f.get(ft);at===void 0&&(at={},f.set(ft,at));let vt=K(T);if(vt!==P.__cacheKey){at[vt]===void 0&&(at[vt]={texture:s.createTexture(),usedTimes:0},a.memory.textures++,Y=!0),at[vt].usedTimes++;let Ct=at[P.__cacheKey];Ct!==void 0&&(at[P.__cacheKey].usedTimes--,Ct.usedTimes===0&&q(T)),P.__cacheKey=vt,P.__webglTexture=at[vt].texture}return Y}function ee(P,T,Y){return Math.floor(Math.floor(P/Y)/T)}function Ut(P,T,Y,ft){let vt=P.updateRanges;if(vt.length===0)e.texSubImage2D(s.TEXTURE_2D,0,0,0,T.width,T.height,Y,ft,T.data);else{vt.sort((O,st)=>O.start-st.start);let Ct=0;for(let O=1;O<vt.length;O++){let st=vt[Ct],tt=vt[O],bt=st.start+st.count,gt=ee(tt.start,T.width,4),_t=ee(st.start,T.width,4);tt.start<=bt+1&&gt===_t&&ee(tt.start+tt.count-1,T.width,4)===gt?st.count=Math.max(st.count,tt.start+tt.count-st.start):(++Ct,vt[Ct]=tt)}vt.length=Ct+1;let it=e.getParameter(s.UNPACK_ROW_LENGTH),nt=e.getParameter(s.UNPACK_SKIP_PIXELS),At=e.getParameter(s.UNPACK_SKIP_ROWS);e.pixelStorei(s.UNPACK_ROW_LENGTH,T.width);for(let O=0,st=vt.length;O<st;O++){let tt=vt[O],bt=Math.floor(tt.start/4),gt=Math.ceil(tt.count/4),_t=bt%T.width,Gt=Math.floor(bt/T.width),he=gt,dt=1;e.pixelStorei(s.UNPACK_SKIP_PIXELS,_t),e.pixelStorei(s.UNPACK_SKIP_ROWS,Gt),e.texSubImage2D(s.TEXTURE_2D,0,_t,Gt,he,dt,Y,ft,T.data)}P.clearUpdateRanges(),e.pixelStorei(s.UNPACK_ROW_LENGTH,it),e.pixelStorei(s.UNPACK_SKIP_PIXELS,nt),e.pixelStorei(s.UNPACK_SKIP_ROWS,At)}}function Re(P,T,Y){let ft=s.TEXTURE_2D;(T.isDataArrayTexture||T.isCompressedArrayTexture)&&(ft=s.TEXTURE_2D_ARRAY),T.isData3DTexture&&(ft=s.TEXTURE_3D);let at=ce(P,T),vt=T.source;e.bindTexture(ft,P.__webglTexture,s.TEXTURE0+Y);let Ct=i.get(vt);if(vt.version!==Ct.__version||at===!0){if(e.activeTexture(s.TEXTURE0+Y),(typeof ImageBitmap<"u"&&T.image instanceof ImageBitmap)===!1){let dt=pe.getPrimaries(pe.workingColorSpace),qt=T.colorSpace===wn?null:pe.getPrimaries(T.colorSpace),oe=T.colorSpace===wn||dt===qt?s.NONE:s.BROWSER_DEFAULT_WEBGL;e.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,T.flipY),e.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,T.premultiplyAlpha),e.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,oe)}e.pixelStorei(s.UNPACK_ALIGNMENT,T.unpackAlignment);let nt=y(T.image,!1,n.maxTextureSize);nt=jt(T,nt);let At=r.convert(T.format,T.colorSpace),O=r.convert(T.type),st=E(T.internalFormat,At,O,T.normalized,T.colorSpace,T.isVideoTexture);Jt(ft,T);let tt,bt=T.mipmaps,gt=T.isVideoTexture!==!0,_t=Ct.__version===void 0||at===!0,Gt=vt.dataReady,he=S(T,nt);if(T.isDepthTexture)st=_(T.format===En,T.type),_t&&(gt?e.texStorage2D(s.TEXTURE_2D,1,st,nt.width,nt.height):e.texImage2D(s.TEXTURE_2D,0,st,nt.width,nt.height,0,At,O,null));else if(T.isDataTexture)if(bt.length>0){gt&&_t&&e.texStorage2D(s.TEXTURE_2D,he,st,bt[0].width,bt[0].height);for(let dt=0,qt=bt.length;dt<qt;dt++)tt=bt[dt],gt?Gt&&e.texSubImage2D(s.TEXTURE_2D,dt,0,0,tt.width,tt.height,At,O,tt.data):e.texImage2D(s.TEXTURE_2D,dt,st,tt.width,tt.height,0,At,O,tt.data);T.generateMipmaps=!1}else gt?(_t&&e.texStorage2D(s.TEXTURE_2D,he,st,nt.width,nt.height),Gt&&Ut(T,nt,At,O)):e.texImage2D(s.TEXTURE_2D,0,st,nt.width,nt.height,0,At,O,nt.data);else if(T.isCompressedTexture)if(T.isCompressedArrayTexture){gt&&_t&&e.texStorage3D(s.TEXTURE_2D_ARRAY,he,st,bt[0].width,bt[0].height,nt.depth);for(let dt=0,qt=bt.length;dt<qt;dt++)if(tt=bt[dt],T.format!==Zi)if(At!==null)if(gt){if(Gt)if(T.layerUpdates.size>0){let oe=Tc(tt.width,tt.height,T.format,T.type);for(let Nt of T.layerUpdates){let be=tt.data.subarray(Nt*oe/tt.data.BYTES_PER_ELEMENT,(Nt+1)*oe/tt.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,dt,0,0,Nt,tt.width,tt.height,1,At,be)}}else e.compressedTexSubImage3D(s.TEXTURE_2D_ARRAY,dt,0,0,0,tt.width,tt.height,nt.depth,At,tt.data)}else e.compressedTexImage3D(s.TEXTURE_2D_ARRAY,dt,st,tt.width,tt.height,nt.depth,0,tt.data,0,0);else te("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else gt?Gt&&e.texSubImage3D(s.TEXTURE_2D_ARRAY,dt,0,0,0,tt.width,tt.height,nt.depth,At,O,tt.data):e.texImage3D(s.TEXTURE_2D_ARRAY,dt,st,tt.width,tt.height,nt.depth,0,At,O,tt.data);T.layerUpdates.size>0&&T.clearLayerUpdates()}else{gt&&_t&&e.texStorage2D(s.TEXTURE_2D,he,st,bt[0].width,bt[0].height);for(let dt=0,qt=bt.length;dt<qt;dt++)tt=bt[dt],T.format!==Zi?At!==null?gt?Gt&&e.compressedTexSubImage2D(s.TEXTURE_2D,dt,0,0,tt.width,tt.height,At,tt.data):e.compressedTexImage2D(s.TEXTURE_2D,dt,st,tt.width,tt.height,0,tt.data):te("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):gt?Gt&&e.texSubImage2D(s.TEXTURE_2D,dt,0,0,tt.width,tt.height,At,O,tt.data):e.texImage2D(s.TEXTURE_2D,dt,st,tt.width,tt.height,0,At,O,tt.data)}else if(T.isDataArrayTexture)if(gt){if(_t&&e.texStorage3D(s.TEXTURE_2D_ARRAY,he,st,nt.width,nt.height,nt.depth),Gt)if(T.layerUpdates.size>0){let dt=Tc(nt.width,nt.height,T.format,T.type);for(let qt of T.layerUpdates){let oe=nt.data.subarray(qt*dt/nt.data.BYTES_PER_ELEMENT,(qt+1)*dt/nt.data.BYTES_PER_ELEMENT);e.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,qt,nt.width,nt.height,1,At,O,oe)}T.clearLayerUpdates()}else e.texSubImage3D(s.TEXTURE_2D_ARRAY,0,0,0,0,nt.width,nt.height,nt.depth,At,O,nt.data)}else e.texImage3D(s.TEXTURE_2D_ARRAY,0,st,nt.width,nt.height,nt.depth,0,At,O,nt.data);else if(T.isData3DTexture)gt?(_t&&e.texStorage3D(s.TEXTURE_3D,he,st,nt.width,nt.height,nt.depth),Gt&&e.texSubImage3D(s.TEXTURE_3D,0,0,0,0,nt.width,nt.height,nt.depth,At,O,nt.data)):e.texImage3D(s.TEXTURE_3D,0,st,nt.width,nt.height,nt.depth,0,At,O,nt.data);else if(T.isFramebufferTexture){if(_t)if(gt)e.texStorage2D(s.TEXTURE_2D,he,st,nt.width,nt.height);else{let dt=nt.width,qt=nt.height;for(let oe=0;oe<he;oe++)e.texImage2D(s.TEXTURE_2D,oe,st,dt,qt,0,At,O,null),dt>>=1,qt>>=1}}else if(T.isHTMLTexture){if("texElementImage2D"in s){let dt=s.canvas;if(dt.hasAttribute("layoutsubtree")||dt.setAttribute("layoutsubtree","true"),nt.parentNode!==dt){dt.appendChild(nt),d.add(T),dt.onpaint=qt=>{let oe=qt.changedElements;for(let Nt of d)oe.includes(Nt.image)&&(Nt.needsUpdate=!0)},dt.requestPaint();return}if(s.texElementImage2D.length===3)s.texElementImage2D(s.TEXTURE_2D,s.RGBA8,nt);else{let oe=s.RGBA,Nt=s.RGBA,be=s.UNSIGNED_BYTE;s.texElementImage2D(s.TEXTURE_2D,0,oe,Nt,be,nt)}s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE)}}else if(bt.length>0){if(gt&&_t){let dt=ne(bt[0]);e.texStorage2D(s.TEXTURE_2D,he,st,dt.width,dt.height)}for(let dt=0,qt=bt.length;dt<qt;dt++)tt=bt[dt],gt?Gt&&e.texSubImage2D(s.TEXTURE_2D,dt,0,0,At,O,tt):e.texImage2D(s.TEXTURE_2D,dt,st,At,O,tt);T.generateMipmaps=!1}else if(gt){if(_t){let dt=ne(nt);e.texStorage2D(s.TEXTURE_2D,he,st,dt.width,dt.height)}Gt&&e.texSubImage2D(s.TEXTURE_2D,0,0,0,At,O,nt)}else e.texImage2D(s.TEXTURE_2D,0,st,At,O,nt);A(T)&&T.mipmapsAutoUpdate===!0&&b(ft),Ct.__version=vt.version,T.onUpdate&&T.onUpdate(T)}P.__version=T.version}function Ge(P,T,Y){if(T.image.length!==6)return;let ft=ce(P,T),at=T.source;e.bindTexture(s.TEXTURE_CUBE_MAP,P.__webglTexture,s.TEXTURE0+Y);let vt=i.get(at);if(at.version!==vt.__version||ft===!0){e.activeTexture(s.TEXTURE0+Y);let Ct=pe.getPrimaries(pe.workingColorSpace),it=T.colorSpace===wn?null:pe.getPrimaries(T.colorSpace),nt=T.colorSpace===wn||Ct===it?s.NONE:s.BROWSER_DEFAULT_WEBGL;e.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,T.flipY),e.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,T.premultiplyAlpha),e.pixelStorei(s.UNPACK_ALIGNMENT,T.unpackAlignment),e.pixelStorei(s.UNPACK_COLORSPACE_CONVERSION_WEBGL,nt);let At=T.isCompressedTexture||T.image[0].isCompressedTexture,O=T.image[0]&&T.image[0].isDataTexture,st=[];for(let Nt=0;Nt<6;Nt++)!At&&!O?st[Nt]=y(T.image[Nt],!0,n.maxCubemapSize):st[Nt]=O?T.image[Nt].image:T.image[Nt],st[Nt]=jt(T,st[Nt]);let tt=st[0],bt=r.convert(T.format,T.colorSpace),gt=r.convert(T.type),_t=E(T.internalFormat,bt,gt,T.normalized,T.colorSpace),Gt=T.isVideoTexture!==!0,he=vt.__version===void 0||ft===!0,dt=at.dataReady,qt=S(T,tt);Jt(s.TEXTURE_CUBE_MAP,T);let oe;if(T.isDepthTexture){if(_t=_(T.format===En,T.type),he)if(Gt)e.texStorage2D(s.TEXTURE_CUBE_MAP,1,_t,tt.width,tt.height);else for(let Nt=0;Nt<6;Nt++)e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,0,_t,tt.width,tt.height,0,bt,gt,null)}else if(At){Gt&&he&&e.texStorage2D(s.TEXTURE_CUBE_MAP,qt,_t,tt.width,tt.height);for(let Nt=0;Nt<6;Nt++){oe=st[Nt].mipmaps;for(let be=0;be<oe.length;be++){let $e=oe[be];T.format!==Zi?bt!==null?Gt?dt&&e.compressedTexSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,be,0,0,$e.width,$e.height,bt,$e.data):e.compressedTexImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,be,_t,$e.width,$e.height,0,$e.data):te("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):Gt?dt&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,be,0,0,$e.width,$e.height,bt,gt,$e.data):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,be,_t,$e.width,$e.height,0,bt,gt,$e.data)}}}else{if(oe=T.mipmaps,Gt&&he){oe.length>0&&qt++;let Nt=ne(st[0]);e.texStorage2D(s.TEXTURE_CUBE_MAP,qt,_t,Nt.width,Nt.height)}for(let Nt=0;Nt<6;Nt++)if(O){Gt?dt&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,0,0,0,st[Nt].width,st[Nt].height,bt,gt,st[Nt].data):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,0,_t,st[Nt].width,st[Nt].height,0,bt,gt,st[Nt].data);for(let be=0;be<oe.length;be++){let ji=oe[be].image[Nt].image;Gt?dt&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,be+1,0,0,ji.width,ji.height,bt,gt,ji.data):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,be+1,_t,ji.width,ji.height,0,bt,gt,ji.data)}}else{Gt?dt&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,0,0,0,bt,gt,st[Nt]):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,0,_t,bt,gt,st[Nt]);for(let be=0;be<oe.length;be++){let $e=oe[be];Gt?dt&&e.texSubImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,be+1,0,0,bt,gt,$e.image[Nt]):e.texImage2D(s.TEXTURE_CUBE_MAP_POSITIVE_X+Nt,be+1,_t,bt,gt,$e.image[Nt])}}}A(T)&&T.mipmapsAutoUpdate===!0&&b(s.TEXTURE_CUBE_MAP),vt.__version=at.version,T.onUpdate&&T.onUpdate(T)}P.__version=T.version}function we(P,T,Y,ft,at,vt){let Ct=r.convert(Y.format,Y.colorSpace),it=r.convert(Y.type),nt=E(Y.internalFormat,Ct,it,Y.normalized,Y.colorSpace),At=i.get(T),O=i.get(Y);if(O.__renderTarget=T,!At.__hasExternalTextures){let st=Math.max(1,T.width>>vt),tt=Math.max(1,T.height>>vt);at===s.TEXTURE_3D||at===s.TEXTURE_2D_ARRAY?e.texImage3D(at,vt,nt,st,tt,T.depth,0,Ct,it,null):e.texImage2D(at,vt,nt,st,tt,0,Ct,it,null)}e.bindFramebuffer(s.FRAMEBUFFER,P),Lt(T)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,ft,at,O.__webglTexture,0,De(T)):(at===s.TEXTURE_2D||at>=s.TEXTURE_CUBE_MAP_POSITIVE_X&&at<=s.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&s.framebufferTexture2D(s.FRAMEBUFFER,ft,at,O.__webglTexture,vt),e.bindFramebuffer(s.FRAMEBUFFER,null)}function Ui(P,T,Y){if(s.bindRenderbuffer(s.RENDERBUFFER,P),T.depthBuffer){let ft=T.depthTexture,at=ft&&ft.isDepthTexture?ft.type:null,vt=_(T.stencilBuffer,at),Ct=T.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;Lt(T)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,De(T),vt,T.width,T.height):Y?s.renderbufferStorageMultisample(s.RENDERBUFFER,De(T),vt,T.width,T.height):s.renderbufferStorage(s.RENDERBUFFER,vt,T.width,T.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,Ct,s.RENDERBUFFER,P)}else{let ft=T.textures;for(let at=0;at<ft.length;at++){let vt=ft[at],Ct=r.convert(vt.format,vt.colorSpace),it=r.convert(vt.type),nt=E(vt.internalFormat,Ct,it,vt.normalized,vt.colorSpace);Lt(T)?o.renderbufferStorageMultisampleEXT(s.RENDERBUFFER,De(T),nt,T.width,T.height):Y?s.renderbufferStorageMultisample(s.RENDERBUFFER,De(T),nt,T.width,T.height):s.renderbufferStorage(s.RENDERBUFFER,nt,T.width,T.height)}}s.bindRenderbuffer(s.RENDERBUFFER,null)}function Ye(P,T,Y){let ft=T.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(s.FRAMEBUFFER,P),!(T.depthTexture&&T.depthTexture.isDepthTexture))throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let at=i.get(T.depthTexture);at.__renderTarget=T;let vt=ft?T.depthTexture.image[0]:T.depthTexture.image;(!at.__webglTexture||vt.width!==T.width||vt.height!==T.height)&&(vt.width=T.width,vt.height=T.height,T.depthTexture.needsUpdate=!0),ft?ct(T.depthTexture,0):pt(T.depthTexture,0);let Ct=at.__webglTexture,it=De(T),nt=ft?s.TEXTURE_CUBE_MAP_POSITIVE_X+Y:s.TEXTURE_2D,At=T.depthTexture.format===En?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;if(T.depthTexture.format===xn)Lt(T)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,At,nt,Ct,0,it):s.framebufferTexture2D(s.FRAMEBUFFER,At,nt,Ct,0);else if(T.depthTexture.format===En)Lt(T)?o.framebufferTexture2DMultisampleEXT(s.FRAMEBUFFER,At,nt,Ct,0,it):s.framebufferTexture2D(s.FRAMEBUFFER,At,nt,Ct,0);else throw new Error("THREE.WebGLTextures: Unknown depthTexture format.")}function bi(P){let T=i.get(P),Y=P.isWebGLCubeRenderTarget===!0;if(T.__boundDepthTexture!==P.depthTexture){let ft=P.depthTexture;if(T.__depthDisposeCallback&&T.__depthDisposeCallback(),ft){let at=()=>{delete T.__boundDepthTexture,delete T.__depthDisposeCallback,ft.removeEventListener("dispose",at)};ft.addEventListener("dispose",at),T.__depthDisposeCallback=at}T.__boundDepthTexture=ft}if(P.depthTexture&&!T.__autoAllocateDepthBuffer)if(Y)for(let ft=0;ft<6;ft++)Ye(T.__webglFramebuffer[ft],P,ft);else P.texture.mipmaps.length>0?Ye(T.__webglFramebuffer[0],P,0):Ye(T.__webglFramebuffer,P,0);else if(Y){T.__webglDepthbuffer=[];for(let ft=0;ft<6;ft++)if(e.bindFramebuffer(s.FRAMEBUFFER,T.__webglFramebuffer[ft]),T.__webglDepthbuffer[ft]===void 0)T.__webglDepthbuffer[ft]=s.createRenderbuffer(),Ui(T.__webglDepthbuffer[ft],P,!1);else{let at=P.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,vt=T.__webglDepthbuffer[ft];s.bindRenderbuffer(s.RENDERBUFFER,vt),s.framebufferRenderbuffer(s.FRAMEBUFFER,at,s.RENDERBUFFER,vt)}}else if(P.texture.mipmaps.length>0?e.bindFramebuffer(s.FRAMEBUFFER,T.__webglFramebuffer[0]):e.bindFramebuffer(s.FRAMEBUFFER,T.__webglFramebuffer),T.__webglDepthbuffer===void 0)T.__webglDepthbuffer=s.createRenderbuffer(),Ui(T.__webglDepthbuffer,P,!1);else{let at=P.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,vt=T.__webglDepthbuffer;s.bindRenderbuffer(s.RENDERBUFFER,vt),s.framebufferRenderbuffer(s.FRAMEBUFFER,at,s.RENDERBUFFER,vt)}e.bindFramebuffer(s.FRAMEBUFFER,null)}function Mi(P,T,Y){let ft=i.get(P);T!==void 0&&we(ft.__webglFramebuffer,P,P.texture,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,0),Y!==void 0&&bi(P)}function Si(P){let T=P.texture,Y=i.get(P),ft=i.get(T);P.addEventListener("dispose",R),L(P);let at=P.textures,vt=P.isWebGLCubeRenderTarget===!0,Ct=at.length>1;if(Ct||(ft.__webglTexture===void 0&&(ft.__webglTexture=s.createTexture()),ft.__version=T.version,a.memory.textures++),vt){Y.__webglFramebuffer=[];for(let it=0;it<6;it++)if(T.mipmaps.length>0){Y.__webglFramebuffer[it]=[];for(let nt=0;nt<T.mipmaps.length;nt++)Y.__webglFramebuffer[it][nt]=s.createFramebuffer()}else Y.__webglFramebuffer[it]=s.createFramebuffer()}else{if(T.mipmaps.length>0){Y.__webglFramebuffer=[];for(let it=0;it<T.mipmaps.length;it++)Y.__webglFramebuffer[it]=s.createFramebuffer()}else Y.__webglFramebuffer=s.createFramebuffer();if(Ct)for(let it=0,nt=at.length;it<nt;it++){let At=i.get(at[it]);At.__webglTexture===void 0&&(At.__webglTexture=s.createTexture(),a.memory.textures++)}if(P.samples>0&&Lt(P)===!1){Y.__webglMultisampledFramebuffer=s.createFramebuffer(),Y.__webglColorRenderbuffer=[],e.bindFramebuffer(s.FRAMEBUFFER,Y.__webglMultisampledFramebuffer);for(let it=0;it<at.length;it++){let nt=at[it];Y.__webglColorRenderbuffer[it]=s.createRenderbuffer(),s.bindRenderbuffer(s.RENDERBUFFER,Y.__webglColorRenderbuffer[it]);let At=r.convert(nt.format,nt.colorSpace),O=r.convert(nt.type),st=E(nt.internalFormat,At,O,nt.normalized,nt.colorSpace,P.isXRRenderTarget===!0),tt=De(P);s.renderbufferStorageMultisample(s.RENDERBUFFER,tt,st,P.width,P.height),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+it,s.RENDERBUFFER,Y.__webglColorRenderbuffer[it])}s.bindRenderbuffer(s.RENDERBUFFER,null),P.depthBuffer&&(Y.__webglDepthRenderbuffer=s.createRenderbuffer(),Ui(Y.__webglDepthRenderbuffer,P,!0)),e.bindFramebuffer(s.FRAMEBUFFER,null)}}if(vt){e.bindTexture(s.TEXTURE_CUBE_MAP,ft.__webglTexture),Jt(s.TEXTURE_CUBE_MAP,T);for(let it=0;it<6;it++)if(T.mipmaps.length>0)for(let nt=0;nt<T.mipmaps.length;nt++)we(Y.__webglFramebuffer[it][nt],P,T,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+it,nt);else we(Y.__webglFramebuffer[it],P,T,s.COLOR_ATTACHMENT0,s.TEXTURE_CUBE_MAP_POSITIVE_X+it,0);A(T)?b(s.TEXTURE_CUBE_MAP):T.mipmaps.length>0&&s.texParameteri(s.TEXTURE_CUBE_MAP,s.TEXTURE_MAX_LEVEL,T.mipmaps.length-1),e.unbindTexture()}else if(Ct){for(let it=0,nt=at.length;it<nt;it++){let At=at[it],O=i.get(At),st=s.TEXTURE_2D;(P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(st=P.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),e.bindTexture(st,O.__webglTexture),Jt(st,At),we(Y.__webglFramebuffer,P,At,s.COLOR_ATTACHMENT0+it,st,0),A(At)&&b(st)}e.unbindTexture()}else{let it=s.TEXTURE_2D;if((P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(it=P.isWebGL3DRenderTarget?s.TEXTURE_3D:s.TEXTURE_2D_ARRAY),e.bindTexture(it,ft.__webglTexture),Jt(it,T),T.mipmaps.length>0)for(let nt=0;nt<T.mipmaps.length;nt++)we(Y.__webglFramebuffer[nt],P,T,s.COLOR_ATTACHMENT0,it,nt);else we(Y.__webglFramebuffer,P,T,s.COLOR_ATTACHMENT0,it,0);A(T)?b(it):T.mipmaps.length>0&&s.texParameteri(it,s.TEXTURE_MAX_LEVEL,T.mipmaps.length-1),e.unbindTexture()}P.depthBuffer&&bi(P)}function B(P){let T=P.textures;for(let Y=0,ft=T.length;Y<ft;Y++){let at=T[Y];if(A(at)&&at.mipmapsAutoUpdate===!0){let vt=w(P),Ct=i.get(at).__webglTexture;e.bindTexture(vt,Ct),b(vt),e.unbindTexture()}}}let Ti=[];function Le(P){if(P.samples>0){if(Lt(P)===!1){let T=P.textures,Y=P.width,ft=P.height,at=s.COLOR_BUFFER_BIT,vt=P.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT,Ct=i.get(P),it=T.length>1;if(it)for(let At=0;At<T.length;At++)e.bindFramebuffer(s.FRAMEBUFFER,Ct.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+At,s.RENDERBUFFER,null),e.bindFramebuffer(s.FRAMEBUFFER,Ct.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+At,s.TEXTURE_2D,null,0);e.bindFramebuffer(s.READ_FRAMEBUFFER,Ct.__webglMultisampledFramebuffer),P.texture.mipmaps.length>0?e.bindFramebuffer(s.DRAW_FRAMEBUFFER,Ct.__webglFramebuffer[0]):e.bindFramebuffer(s.DRAW_FRAMEBUFFER,Ct.__webglFramebuffer);for(let At=0;At<T.length;At++){if(P.resolveDepthBuffer&&(P.depthBuffer&&(at|=s.DEPTH_BUFFER_BIT),P.stencilBuffer&&P.resolveStencilBuffer&&(at|=s.STENCIL_BUFFER_BIT)),it){s.framebufferRenderbuffer(s.READ_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.RENDERBUFFER,Ct.__webglColorRenderbuffer[At]);let O=i.get(T[At]).__webglTexture;s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,O,0)}s.blitFramebuffer(0,0,Y,ft,0,0,Y,ft,at,s.NEAREST),l===!0&&(Ti.length=0,Ti.push(s.COLOR_ATTACHMENT0+At),P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&Ti.push(vt),s.invalidateFramebuffer(s.READ_FRAMEBUFFER,Ti))}if(e.bindFramebuffer(s.READ_FRAMEBUFFER,null),e.bindFramebuffer(s.DRAW_FRAMEBUFFER,null),it)for(let At=0;At<T.length;At++){e.bindFramebuffer(s.FRAMEBUFFER,Ct.__webglMultisampledFramebuffer),s.framebufferRenderbuffer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0+At,s.RENDERBUFFER,Ct.__webglColorRenderbuffer[At]);let O=i.get(T[At]).__webglTexture;e.bindFramebuffer(s.FRAMEBUFFER,Ct.__webglFramebuffer),s.framebufferTexture2D(s.DRAW_FRAMEBUFFER,s.COLOR_ATTACHMENT0+At,s.TEXTURE_2D,O,0)}e.bindFramebuffer(s.DRAW_FRAMEBUFFER,Ct.__webglMultisampledFramebuffer)}else if(P.depthBuffer&&P.storeMultisampledDepthBuffer===!1&&l){let T=P.stencilBuffer?s.DEPTH_STENCIL_ATTACHMENT:s.DEPTH_ATTACHMENT;s.invalidateFramebuffer(s.DRAW_FRAMEBUFFER,[T])}}}function De(P){return Math.min(n.maxSamples,P.samples)}function Lt(P){let T=i.get(P);return P.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&T.__useRenderToTexture!==!1}function Ve(P){let T=a.render.frame;h.get(P)!==T&&(h.set(P,T),P.update())}function jt(P,T){let Y=P.colorSpace,ft=P.format,at=P.type;return P.isCompressedTexture===!0||P.isVideoTexture===!0||Y!==or&&Y!==wn&&(pe.getTransfer(Y)===ve?(ft!==Zi||at!==Ei)&&te("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):ie("WebGLTextures: Unsupported texture color space:",Y)),T}function ne(P){return typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement?(c.width=P.naturalWidth||P.width,c.height=P.naturalHeight||P.height):typeof VideoFrame<"u"&&P instanceof VideoFrame?(c.width=P.displayWidth,c.height=P.displayHeight):(c.width=P.width,c.height=P.height),c}this.allocateTextureUnit=It,this.resetTextureUnits=et,this.getTextureUnits=Z,this.setTextureUnits=Tt,this.setTexture2D=pt,this.setTexture2DArray=yt,this.setTexture3D=Et,this.setTextureCube=ct,this.rebindTextures=Mi,this.setupRenderTarget=Si,this.updateRenderTargetMipmap=B,this.updateMultisampleRenderTarget=Le,this.setupDepthRenderbuffer=bi,this.setupFrameBufferTexture=we,this.useMultisampledRTT=Lt,this.dispose=X}function Kg(s,t){function e(i,n=wn){let r,a=pe.getTransfer(n);if(i===Ei)return s.UNSIGNED_BYTE;if(i===po)return s.UNSIGNED_SHORT_4_4_4_4;if(i===mo)return s.UNSIGNED_SHORT_5_5_5_1;if(i===uc)return s.UNSIGNED_INT_5_9_9_9_REV;if(i===dc)return s.UNSIGNED_INT_10F_11F_11F_REV;if(i===cc)return s.BYTE;if(i===hc)return s.SHORT;if(i===Ws)return s.UNSIGNED_SHORT;if(i===fo)return s.INT;if(i===Yi)return s.UNSIGNED_INT;if(i===$i)return s.FLOAT;if(i===Je)return s.HALF_FLOAT;if(i===fc)return s.ALPHA;if(i===pc)return s.RGB;if(i===Zi)return s.RGBA;if(i===xn)return s.DEPTH_COMPONENT;if(i===En)return s.DEPTH_STENCIL;if(i===mc)return s.RED;if(i===go)return s.RED_INTEGER;if(i===Wn)return s.RG;if(i===xo)return s.RG_INTEGER;if(i===_o)return s.RGBA_INTEGER;if(i===Or||i===Ur||i===Fr||i===kr)if(a===ve)if(r=t.get("WEBGL_compressed_texture_s3tc_srgb"),r!==null){if(i===Or)return r.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===Ur)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===Fr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===kr)return r.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(r=t.get("WEBGL_compressed_texture_s3tc"),r!==null){if(i===Or)return r.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===Ur)return r.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===Fr)return r.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===kr)return r.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===yo||i===vo||i===bo||i===Mo)if(r=t.get("WEBGL_compressed_texture_pvrtc"),r!==null){if(i===yo)return r.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===vo)return r.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===bo)return r.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Mo)return r.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===So||i===To||i===Eo||i===wo||i===Ao||i===Br||i===Ro)if(r=t.get("WEBGL_compressed_texture_etc"),r!==null){if(i===So||i===To)return a===ve?r.COMPRESSED_SRGB8_ETC2:r.COMPRESSED_RGB8_ETC2;if(i===Eo)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:r.COMPRESSED_RGBA8_ETC2_EAC;if(i===wo)return r.COMPRESSED_R11_EAC;if(i===Ao)return r.COMPRESSED_SIGNED_R11_EAC;if(i===Br)return r.COMPRESSED_RG11_EAC;if(i===Ro)return r.COMPRESSED_SIGNED_RG11_EAC}else return null;if(i===Co||i===Po||i===Io||i===Lo||i===Do||i===No||i===Oo||i===Uo||i===Fo||i===ko||i===Bo||i===zo||i===Ho||i===Go)if(r=t.get("WEBGL_compressed_texture_astc"),r!==null){if(i===Co)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:r.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===Po)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:r.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===Io)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:r.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===Lo)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:r.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===Do)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:r.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===No)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:r.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Oo)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:r.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===Uo)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:r.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===Fo)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:r.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===ko)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:r.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===Bo)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:r.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===zo)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:r.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Ho)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:r.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===Go)return a===ve?r.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:r.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Vo||i===Wo||i===qo)if(r=t.get("EXT_texture_compression_bptc"),r!==null){if(i===Vo)return a===ve?r.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:r.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===Wo)return r.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===qo)return r.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Xo||i===Yo||i===zr||i===$o)if(r=t.get("EXT_texture_compression_rgtc"),r!==null){if(i===Xo)return r.COMPRESSED_RED_RGTC1_EXT;if(i===Yo)return r.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===zr)return r.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===$o)return r.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===ss?s.UNSIGNED_INT_24_8:s[i]!==void 0?s[i]:null}return{convert:e}}var Jg=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,jg=`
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

}`,Dc=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let i=new br(t.texture);(t.depthNear!==e.depthNear||t.depthFar!==e.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=i}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,i=new Fe({vertexShader:Jg,fragmentShader:jg,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new kt(new ri(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Nc=class extends tn{constructor(t,e){super();let i=this,n=null,r=1,a=null,o="local-floor",l=1,c=null,h=null,d=null,u=null,f=null,p=null,g=typeof XRWebGLBinding<"u",m=new Dc,x={},y=e.getContextAttributes(),A=null,b=null,w=[],E=[],_=new Wt,S=null,L=null,I=new ui;I.viewport=new Be;let C=new ui;C.viewport=new Be;let R=[I,C],k=new lo,N=null,X=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(K){let pt=w[K];return pt===void 0&&(pt=new Is,w[K]=pt),pt.getTargetRaySpace()},this.getControllerGrip=function(K){let pt=w[K];return pt===void 0&&(pt=new Is,w[K]=pt),pt.getGripSpace()},this.getHand=function(K){let pt=w[K];return pt===void 0&&(pt=new Is,w[K]=pt),pt.getHandSpace()};function z(K){let pt=E.indexOf(K.inputSource);if(pt===-1)return;let yt=w[pt];yt!==void 0&&(yt.update(K.inputSource,K.frame,c||a),yt.dispatchEvent({type:K.type,data:K.inputSource}))}function q(){n.removeEventListener("select",z),n.removeEventListener("selectstart",z),n.removeEventListener("selectend",z),n.removeEventListener("squeeze",z),n.removeEventListener("squeezestart",z),n.removeEventListener("squeezeend",z),n.removeEventListener("end",q),n.removeEventListener("inputsourceschange",rt);for(let K=0;K<w.length;K++){let pt=E[K];pt!==null&&(E[K]=null,w[K].disconnect(pt))}N=null,X=null,m.reset();for(let K in x)delete x[K];if(t.setRenderTarget(A),f=null,u=null,d=null,n=null,b=null,It.stop(),i.isPresenting=!1,t.setPixelRatio(S),t.setSize(_.width,_.height,!1),L!==null){let K=L.camera;K.fov=L.fov,K.zoom=L.zoom,K.updateProjectionMatrix(),L=null}i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(K){r=K,i.isPresenting===!0&&te("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(K){o=K,i.isPresenting===!0&&te("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(K){c=K},this.getBaseLayer=function(){return u!==null?u:f},this.getBinding=function(){return d===null&&g&&(d=new XRWebGLBinding(n,e)),d},this.getFrame=function(){return p},this.getSession=function(){return n},this.setSession=async function(K){if(n=K,n!==null){if(A=t.getRenderTarget(),n.addEventListener("select",z),n.addEventListener("selectstart",z),n.addEventListener("selectend",z),n.addEventListener("squeeze",z),n.addEventListener("squeezestart",z),n.addEventListener("squeezeend",z),n.addEventListener("end",q),n.addEventListener("inputsourceschange",rt),y.xrCompatible!==!0&&await e.makeXRCompatible(),S=t.getPixelRatio(),t.getSize(_),g&&"createProjectionLayer"in XRWebGLBinding.prototype){let yt=null,Et=null,ct=null;y.depth&&(ct=y.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,yt=y.stencil?En:xn,Et=y.stencil?ss:Yi);let J={colorFormat:e.RGBA8,depthFormat:ct,scaleFactor:r};d=this.getBinding(),u=d.createProjectionLayer(J),n.updateRenderState({layers:[u]}),t.setPixelRatio(1),t.setSize(u.textureWidth,u.textureHeight,!1),b=new qe(u.textureWidth,u.textureHeight,{format:Zi,type:Ei,depthTexture:new bn(u.textureWidth,u.textureHeight,Et,void 0,void 0,void 0,void 0,void 0,void 0,yt),stencilBuffer:y.stencil,colorSpace:t.outputColorSpace,samples:y.antialias?4:0,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1,storeMultisampledDepthBuffer:u.ignoreDepthValues===!1,storeMultisampledStencilBuffer:u.ignoreDepthValues===!1})}else{let yt={antialias:y.antialias,alpha:!0,depth:y.depth,stencil:y.stencil,framebufferScaleFactor:r};f=new XRWebGLLayer(n,e,yt),n.updateRenderState({baseLayer:f}),t.setPixelRatio(1),t.setSize(f.framebufferWidth,f.framebufferHeight,!1),b=new qe(f.framebufferWidth,f.framebufferHeight,{format:Zi,type:Ei,colorSpace:t.outputColorSpace,stencilBuffer:y.stencil,resolveDepthBuffer:f.ignoreDepthValues===!1,resolveStencilBuffer:f.ignoreDepthValues===!1,storeMultisampledDepthBuffer:f.ignoreDepthValues===!1,storeMultisampledStencilBuffer:f.ignoreDepthValues===!1})}b.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await n.requestReferenceSpace(o),It.setContext(n),It.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(n!==null)return n.environmentBlendMode},this.getDepthTexture=function(){return m.getDepthTexture()};function rt(K){for(let pt=0;pt<K.removed.length;pt++){let yt=K.removed[pt],Et=E.indexOf(yt);Et>=0&&(E[Et]=null,w[Et].disconnect(yt))}for(let pt=0;pt<K.added.length;pt++){let yt=K.added[pt],Et=E.indexOf(yt);if(Et===-1){for(let J=0;J<w.length;J++)if(J>=E.length){E.push(yt),Et=J;break}else if(E[J]===null){E[J]=yt,Et=J;break}if(Et===-1)break}let ct=w[Et];ct&&ct.connect(yt)}}function $(K,pt){pt===null?K.matrixWorld.copy(K.matrix):K.matrixWorld.multiplyMatrices(pt.matrixWorld,K.matrix),K.matrixWorldInverse.copy(K.matrixWorld).invert()}this.updateCamera=function(K){if(n===null)return;let pt=K.near,yt=K.far;m.texture!==null&&(m.depthNear>0&&(pt=m.depthNear),m.depthFar>0&&(yt=m.depthFar)),k.near=C.near=I.near=pt,k.far=C.far=I.far=yt,(N!==k.near||X!==k.far)&&(n.updateRenderState({depthNear:k.near,depthFar:k.far}),N=k.near,X=k.far),k.layers.mask=K.layers.mask|6,I.layers.mask=k.layers.mask&-5,C.layers.mask=k.layers.mask&-3;let Et=K.parent,ct=k.cameras;$(k,Et);for(let J=0;J<ct.length;J++)$(ct[J],Et);k.projectionMatrix.copy(I.projectionMatrix),k.projectionMatrixInverse.copy(I.projectionMatrixInverse),L===null&&K.isPerspectiveCamera&&(L={camera:K,fov:K.fov,zoom:K.zoom}),et(K,k,Et)};function et(K,pt,yt){yt===null?K.matrix.copy(pt.matrixWorld):(K.matrix.copy(yt.matrixWorld),K.matrix.invert(),K.matrix.multiply(pt.matrixWorld)),K.matrix.decompose(K.position,K.quaternion,K.scale),K.updateMatrixWorld(!0),K.projectionMatrix.copy(pt.projectionMatrix),K.projectionMatrixInverse.copy(pt.projectionMatrixInverse),K.isPerspectiveCamera&&(K.fov=Ha*2*Math.atan(1/K.projectionMatrix.elements[5]),K.zoom=1)}this.getCamera=function(){return k},this.getFoveation=function(){if(!(u===null&&f===null))return l},this.setFoveation=function(K){l=K,u!==null&&(u.fixedFoveation=K),f!==null&&f.fixedFoveation!==void 0&&(f.fixedFoveation=K)},this.hasDepthSensing=function(){return m.texture!==null},this.getDepthSensingMesh=function(){return m.getMesh(k)},this.getCameraTexture=function(K){return x[K]};let Z=null;function Tt(K,pt){if(h=pt.getViewerPose(c||a),p=pt,h!==null){let yt=h.views;f!==null&&(t.setRenderTargetFramebuffer(b,f.framebuffer),t.setRenderTarget(b));let Et=!1;yt.length!==k.cameras.length&&(k.cameras.length=0,Et=!0);for(let wt=0;wt<yt.length;wt++){let Jt=yt[wt],ce=null;if(f!==null)ce=f.getViewport(Jt);else{let Ut=d.getViewSubImage(u,Jt);ce=Ut.viewport,wt===0&&(t.setRenderTargetTextures(b,Ut.colorTexture,Ut.depthStencilTexture),t.setRenderTarget(b))}let ee=R[wt];ee===void 0&&(ee=new ui,ee.layers.enable(wt),ee.viewport=new Be,R[wt]=ee),ee.matrix.fromArray(Jt.transform.matrix),ee.matrix.decompose(ee.position,ee.quaternion,ee.scale),ee.projectionMatrix.fromArray(Jt.projectionMatrix),ee.projectionMatrixInverse.copy(ee.projectionMatrix).invert(),ee.viewport.set(ce.x,ce.y,ce.width,ce.height),wt===0&&(k.matrix.copy(ee.matrix),k.matrix.decompose(k.position,k.quaternion,k.scale)),Et===!0&&k.cameras.push(ee)}let ct=n.enabledFeatures;if(ct&&ct.includes("depth-sensing")&&n.depthUsage=="gpu-optimized"&&g){d=i.getBinding();let wt=d.getDepthInformation(yt[0]);wt&&wt.isValid&&wt.texture&&m.init(wt,n.renderState)}if(ct&&ct.includes("camera-access")&&g){t.state.unbindTexture(),d=i.getBinding();for(let wt=0;wt<yt.length;wt++){let Jt=yt[wt].camera;if(Jt){let ce=x[Jt];ce||(ce=new br,x[Jt]=ce);let ee=d.getCameraImage(Jt);ce.sourceTexture=ee}}}}for(let yt=0;yt<w.length;yt++){let Et=E[yt],ct=w[yt];Et!==null&&ct!==void 0&&ct.update(Et,pt,c||a)}Z&&Z(K,pt),pt.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:pt}),p=null}let It=new Nu;It.setAnimationLoop(Tt),this.setAnimationLoop=function(K){Z=K},this.dispose=function(){}}},Qg=new Ie,Wu=new re;Wu.set(-1,0,0,0,1,0,0,0,1);function tx(s,t){function e(m,x){m.matrixAutoUpdate===!0&&m.updateMatrix(),x.value.copy(m.matrix)}function i(m,x){x.color.getRGB(m.fogColor.value,bc(s)),x.isFog?(m.fogNear.value=x.near,m.fogFar.value=x.far):x.isFogExp2&&(m.fogDensity.value=x.density)}function n(m,x,y,A,b){x.isNodeMaterial?x.uniformsNeedUpdate=!1:x.isMeshBasicMaterial?r(m,x):x.isMeshLambertMaterial?(r(m,x),x.envMap&&(m.envMapIntensity.value=x.envMapIntensity)):x.isMeshToonMaterial?(r(m,x),d(m,x)):x.isMeshPhongMaterial?(r(m,x),h(m,x),x.envMap&&(m.envMapIntensity.value=x.envMapIntensity)):x.isMeshStandardMaterial?(r(m,x),u(m,x),x.isMeshPhysicalMaterial&&f(m,x,b)):x.isMeshMatcapMaterial?(r(m,x),p(m,x)):x.isMeshDepthMaterial?r(m,x):x.isMeshDistanceMaterial?(r(m,x),g(m,x)):x.isMeshNormalMaterial?r(m,x):x.isLineBasicMaterial?(a(m,x),x.isLineDashedMaterial&&o(m,x)):x.isPointsMaterial?l(m,x,y,A):x.isSpriteMaterial?c(m,x):x.isShadowMaterial?(m.color.value.copy(x.color),m.opacity.value=x.opacity):x.isShaderMaterial&&(x.uniformsNeedUpdate=!1)}function r(m,x){m.opacity.value=x.opacity,x.color&&m.diffuse.value.copy(x.color),x.emissive&&m.emissive.value.copy(x.emissive).multiplyScalar(x.emissiveIntensity),x.map&&(m.map.value=x.map,e(x.map,m.mapTransform)),x.alphaMap&&(m.alphaMap.value=x.alphaMap,e(x.alphaMap,m.alphaMapTransform)),x.bumpMap&&(m.bumpMap.value=x.bumpMap,e(x.bumpMap,m.bumpMapTransform),m.bumpScale.value=x.bumpScale,x.side===ai&&(m.bumpScale.value*=-1)),x.normalMap&&(m.normalMap.value=x.normalMap,e(x.normalMap,m.normalMapTransform),m.normalScale.value.copy(x.normalScale),x.side===ai&&m.normalScale.value.negate()),x.displacementMap&&(m.displacementMap.value=x.displacementMap,e(x.displacementMap,m.displacementMapTransform),m.displacementScale.value=x.displacementScale,m.displacementBias.value=x.displacementBias),x.emissiveMap&&(m.emissiveMap.value=x.emissiveMap,e(x.emissiveMap,m.emissiveMapTransform)),x.specularMap&&(m.specularMap.value=x.specularMap,e(x.specularMap,m.specularMapTransform)),x.alphaTest>0&&(m.alphaTest.value=x.alphaTest);let y=t.get(x),A=y.envMap,b=y.envMapRotation;A&&(m.envMap.value=A,m.envMapRotation.value.setFromMatrix4(Qg.makeRotationFromEuler(b)).transpose(),A.isCubeTexture&&A.isRenderTargetTexture===!1&&m.envMapRotation.value.premultiply(Wu),m.reflectivity.value=x.reflectivity,m.ior.value=x.ior,m.refractionRatio.value=x.refractionRatio),x.lightMap&&(m.lightMap.value=x.lightMap,m.lightMapIntensity.value=x.lightMapIntensity,e(x.lightMap,m.lightMapTransform)),x.aoMap&&(m.aoMap.value=x.aoMap,m.aoMapIntensity.value=x.aoMapIntensity,e(x.aoMap,m.aoMapTransform))}function a(m,x){m.diffuse.value.copy(x.color),m.opacity.value=x.opacity,x.map&&(m.map.value=x.map,e(x.map,m.mapTransform))}function o(m,x){m.dashSize.value=x.dashSize,m.totalSize.value=x.dashSize+x.gapSize,m.scale.value=x.scale}function l(m,x,y,A){m.diffuse.value.copy(x.color),m.opacity.value=x.opacity,m.size.value=x.size*y,m.scale.value=A*.5,x.map&&(m.map.value=x.map,e(x.map,m.uvTransform)),x.alphaMap&&(m.alphaMap.value=x.alphaMap,e(x.alphaMap,m.alphaMapTransform)),x.alphaTest>0&&(m.alphaTest.value=x.alphaTest)}function c(m,x){m.diffuse.value.copy(x.color),m.opacity.value=x.opacity,m.rotation.value=x.rotation,x.map&&(m.map.value=x.map,e(x.map,m.mapTransform)),x.alphaMap&&(m.alphaMap.value=x.alphaMap,e(x.alphaMap,m.alphaMapTransform)),x.alphaTest>0&&(m.alphaTest.value=x.alphaTest)}function h(m,x){m.specular.value.copy(x.specular),m.shininess.value=Math.max(x.shininess,1e-4)}function d(m,x){x.gradientMap&&(m.gradientMap.value=x.gradientMap)}function u(m,x){m.metalness.value=x.metalness,x.metalnessMap&&(m.metalnessMap.value=x.metalnessMap,e(x.metalnessMap,m.metalnessMapTransform)),m.roughness.value=x.roughness,x.roughnessMap&&(m.roughnessMap.value=x.roughnessMap,e(x.roughnessMap,m.roughnessMapTransform)),x.envMap&&(m.envMapIntensity.value=x.envMapIntensity)}function f(m,x,y){m.ior.value=x.ior,x.diffuseRoughness>0&&(m.diffuseRoughness.value=x.diffuseRoughness,x.diffuseRoughnessMap&&(m.diffuseRoughnessMap.value=x.diffuseRoughnessMap,e(x.diffuseRoughnessMap,m.diffuseRoughnessMapTransform))),x.sheen>0&&(m.sheenColor.value.copy(x.sheenColor).multiplyScalar(x.sheen),m.sheenRoughness.value=x.sheenRoughness,x.sheenColorMap&&(m.sheenColorMap.value=x.sheenColorMap,e(x.sheenColorMap,m.sheenColorMapTransform)),x.sheenRoughnessMap&&(m.sheenRoughnessMap.value=x.sheenRoughnessMap,e(x.sheenRoughnessMap,m.sheenRoughnessMapTransform))),x.clearcoat>0&&(m.clearcoat.value=x.clearcoat,m.clearcoatRoughness.value=x.clearcoatRoughness,x.clearcoatMap&&(m.clearcoatMap.value=x.clearcoatMap,e(x.clearcoatMap,m.clearcoatMapTransform)),x.clearcoatRoughnessMap&&(m.clearcoatRoughnessMap.value=x.clearcoatRoughnessMap,e(x.clearcoatRoughnessMap,m.clearcoatRoughnessMapTransform)),x.clearcoatNormalMap&&(m.clearcoatNormalMap.value=x.clearcoatNormalMap,e(x.clearcoatNormalMap,m.clearcoatNormalMapTransform),m.clearcoatNormalScale.value.copy(x.clearcoatNormalScale),x.side===ai&&m.clearcoatNormalScale.value.negate())),x.dispersion>0&&(m.dispersion.value=x.dispersion),x.retroreflectivity>0&&(m.retroreflectivity.value=x.retroreflectivity),x.iridescence>0&&(m.iridescence.value=x.iridescence,m.iridescenceIOR.value=x.iridescenceIOR,m.iridescenceThicknessMinimum.value=x.iridescenceThicknessMinimum,m.iridescenceThicknessMaximum.value=x.iridescenceThicknessMaximum,x.iridescenceMap&&(m.iridescenceMap.value=x.iridescenceMap,e(x.iridescenceMap,m.iridescenceMapTransform)),x.iridescenceThicknessMap&&(m.iridescenceThicknessMap.value=x.iridescenceThicknessMap,e(x.iridescenceThicknessMap,m.iridescenceThicknessMapTransform))),x.transmission>0&&(m.transmission.value=x.transmission,m.transmissionSamplerMap.value=y.texture,m.transmissionSamplerSize.value.set(y.width,y.height),x.transmissionMap&&(m.transmissionMap.value=x.transmissionMap,e(x.transmissionMap,m.transmissionMapTransform)),m.thickness.value=x.thickness,x.thicknessMap&&(m.thicknessMap.value=x.thicknessMap,e(x.thicknessMap,m.thicknessMapTransform)),m.attenuationDistance.value=x.attenuationDistance,m.attenuationColor.value.copy(x.attenuationColor)),x.anisotropy>0&&(m.anisotropyVector.value.set(x.anisotropy*Math.cos(x.anisotropyRotation),x.anisotropy*Math.sin(x.anisotropyRotation)),x.anisotropyMap&&(m.anisotropyMap.value=x.anisotropyMap,e(x.anisotropyMap,m.anisotropyMapTransform))),m.specularIntensity.value=x.specularIntensity,m.specularColor.value.copy(x.specularColor),x.specularColorMap&&(m.specularColorMap.value=x.specularColorMap,e(x.specularColorMap,m.specularColorMapTransform)),x.specularIntensityMap&&(m.specularIntensityMap.value=x.specularIntensityMap,e(x.specularIntensityMap,m.specularIntensityMapTransform))}function p(m,x){x.matcap&&(m.matcap.value=x.matcap)}function g(m,x){let y=t.get(x).light;m.referencePosition.value.setFromMatrixPosition(y.matrixWorld),m.nearDistance.value=y.shadow.camera.near,m.farDistance.value=y.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:n}}function ex(s,t,e,i){let n={},r={};function a(y,A){let b=A.program;i.uniformBlockBinding(y,b,n[y.id])}function o(y,A){let b=n[y.id];b===void 0&&(p(y),b=l(y),n[y.id]=b,y.addEventListener("dispose",m));let w=A.program;i.updateUBOMapping(y,w);let E=t.render.frame;r[y.id]!==E&&(c(y),r[y.id]=E)}function l(y){let A=s.createBuffer(),b=y.__size,w=y.usage;return s.bindBuffer(s.UNIFORM_BUFFER,A),s.bufferData(s.UNIFORM_BUFFER,b,w),s.bindBuffer(s.UNIFORM_BUFFER,null),A}function c(y){let A=n[y.id],b=y.uniforms,w=y.__cache;s.bindBuffer(s.UNIFORM_BUFFER,A);for(let E=0,_=b.length;E<_;E++){let S=b[E];if(Array.isArray(S))for(let L=0,I=S.length;L<I;L++)h(S[L],E,L,w);else h(S,E,0,w)}s.bindBuffer(s.UNIFORM_BUFFER,null)}function h(y,A,b,w){if(u(y,A,b,w)===!0){let E=y.__offset,_=y.value;if(Array.isArray(_)){let S=0;for(let L=0;L<_.length;L++){let I=_[L],C=g(I,!0);d(I,y.__data,S),S+=C.storage/Float32Array.BYTES_PER_ELEMENT}}else d(_,y.__data,0);s.bufferSubData(s.UNIFORM_BUFFER,E,y.__data)}}function d(y,A,b){typeof y=="number"||typeof y=="boolean"?A[b]=y:y.isMatrix3?(A[b]=y.elements[0],A[b+1]=y.elements[1],A[b+2]=y.elements[2],A[b+3]=0,A[b+4]=y.elements[3],A[b+5]=y.elements[4],A[b+6]=y.elements[5],A[b+7]=0,A[b+8]=y.elements[6],A[b+9]=y.elements[7],A[b+10]=y.elements[8],A[b+11]=0):ArrayBuffer.isView(y)?A.set(y.subarray(0,A.length-b),b):y.toArray(A,b)}function u(y,A,b,w){let E=y.value,_=A+"_"+b;if(Array.isArray(E)){w[_]===void 0&&(w[_]=[]);let S=w[_],L=!1;for(let I=0;I<E.length;I++)f(E[I],S,I)===!0&&(L=!0);return L}return f(E,w,_)}function f(y,A,b){if(A[b]===void 0)return typeof y=="number"||typeof y=="boolean"?A[b]=y:ArrayBuffer.isView(y)?A[b]=y.slice():A[b]=y.clone(),!0;{let w=A[b];if(typeof y=="number"||typeof y=="boolean"){if(w!==y)return A[b]=y,!0}else{if(ArrayBuffer.isView(y))return!0;if(w.equals(y)===!1)return w.copy(y),!0}}return!1}function p(y){let A=y.uniforms,b=0,w=16;for(let _=0,S=A.length;_<S;_++){let L=Array.isArray(A[_])?A[_]:[A[_]];for(let I=0,C=L.length;I<C;I++){let R=L[I],k=Array.isArray(R.value)?R.value:[R.value],N=Array.isArray(A[_])||Array.isArray(R.value),X=b;for(let q=0,rt=k.length;q<rt;q++){let $=k[q],et=g($,N),Z=b%w,Tt=Z%et.boundary,It=Z+Tt;b+=Tt,It!==0&&w-It<et.storage&&(b+=w-It),q===0&&(X=b),b+=et.storage}let z=R.type==="int"?Int32Array:R.type==="uint"?Uint32Array:Float32Array;R.__data=new z((b-X)/Float32Array.BYTES_PER_ELEMENT),R.__offset=X}}let E=b%w;return E>0&&(b+=w-E),y.__size=b,y.__cache={},this}function g(y,A){let b={boundary:0,storage:0};return typeof y=="number"||typeof y=="boolean"?(b.boundary=4,b.storage=4):y.isVector2?(b.boundary=8,b.storage=8):y.isVector3||y.isColor?(b.boundary=16,b.storage=12):y.isVector4?(b.boundary=16,b.storage=16):y.isMatrix3?(b.boundary=16,b.storage=48):y.isMatrix4?(b.boundary=16,b.storage=64):y.isTexture?te("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(y)?(b.boundary=16,b.storage=y.byteLength):te("WebGLRenderer: Unsupported uniform value type.",y),A===!0&&(b.boundary=16,b.storage=Math.ceil(b.storage/16)*16),b}function m(y){let A=y.target;A.removeEventListener("dispose",m),s.deleteBuffer(n[A.id]),delete n[A.id],delete r[A.id]}function x(){for(let y in n)s.deleteBuffer(n[y]);n={},r={}}return{bind:a,update:o,dispose:x}}var ix=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),rn=null;function nx(){return rn===null&&(rn=new qa(ix,16,16,Wn,Je),rn.name="DFG_LUT",rn.minFilter=gi,rn.magFilter=gi,rn.wrapS=Ii,rn.wrapT=Ii,rn.generateMipmaps=!1,rn.needsUpdate=!0),rn}var tl=class{constructor(t={}){let{canvas:e=iu(),context:i=null,depth:n=!0,stencil:r=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:d=!1,reversedDepthBuffer:u=!1,outputBufferType:f=Ei}=t;this.isWebGLRenderer=!0;let p;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");p=i.getContextAttributes().alpha}else p=a;let g=f,m=new Set([_o,xo,go]),x=new Set([Ei,Yi,Ws,ss,po,mo]),y=new Uint32Array(4),A=new Int32Array(4),b={textures:[],min:[],max:[],resolution:[]},w=null,E=null,_=[],S=[],L=null;this.domElement=e,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=sn,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let I=this,C=!1,R=null,k=null,N=null,X=null;this._outputColorSpace=We;let z=0,q=0,rt=null,$=-1,et=null,Z=new Be,Tt=new Be,It=null,K=new Vt(0),pt=0,yt=e.width,Et=e.height,ct=1,J=null,Dt=null,wt=new Be(0,0,yt,Et),Jt=new Be(0,0,yt,Et),ce=!1,ee=new kn,Ut=new Xa,Re=!1,Ge=!1,we=new Ie,Ui=new H,Ye=new Be,bi={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Mi=!1;function Si(){return rt===null?ct:1}let B=i;function Ti(v,D){return e.getContext(v,D)}let Le,De,Lt,Ve,jt,ne,P,T,Y,ft,at,vt,Ct,it,nt,At,O,st,tt,bt,gt,_t,Gt;try{let v={alpha:!0,depth:n,stencil:r,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:d};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"187"}`),e.addEventListener("webglcontextlost",qt,!1),e.addEventListener("webglcontextrestored",oe,!1),e.addEventListener("webglcontextcreationerror",Nt,!1),B===null){let D="webgl2";if(B=Ti(D,v),B===null)throw Ti(D)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}he()}catch(v){throw e.removeEventListener("webglcontextlost",qt,!1),e.removeEventListener("webglcontextrestored",oe,!1),e.removeEventListener("webglcontextcreationerror",Nt,!1),ie("WebGLRenderer: "+v.message),v}function he(){Le=new pm(B),Le.init(),gt=new Kg(B,Le),De=new nm(B,Le,t,gt),Lt=new $g(B,Le),De.reversedDepthBuffer&&u&&Lt.buffers.depth.setReversed(!0),k=B.createFramebuffer(),N=B.createFramebuffer(),X=B.createFramebuffer(),Ve=new xm(B),jt=new Ng,ne=new Zg(B,Le,Lt,jt,De,gt,Ve),P=new fm(I),T=new yf(B),_t=new em(B,T),Y=new mm(B,T,Ve,_t),ft=new ym(B,Y,T,_t,Ve),st=new _m(B,De,ne),nt=new sm(jt),at=new Dg(I,P,Le,De,_t,nt),vt=new tx(I,jt),Ct=new Ug,it=new Gg(Le),O=new tm(I,P,Lt,ft,p,l),At=new Yg(I,ft,De),Gt=new ex(B,Ve,De,Lt),tt=new im(B,Le,Ve),bt=new gm(B,Le,Ve),Ve.programs=at.programs,I.capabilities=De,I.extensions=Le,I.properties=jt,I.renderLists=Ct,I.shadowMap=At,I.state=Lt,I.info=Ve}g!==Ei&&(L=new bm(g,e.width,e.height,o,n,r));let dt=new Nc(I,B);this.xr=dt,this.getContext=function(){return B},this.getContextAttributes=function(){return B.getContextAttributes()},this.forceContextLoss=function(){let v=Le.get("WEBGL_lose_context");v&&v.loseContext()},this.forceContextRestore=function(){let v=Le.get("WEBGL_lose_context");v&&v.restoreContext()},this.getPixelRatio=function(){return ct},this.setPixelRatio=function(v){v!==void 0&&(ct=v,this.setSize(yt,Et,!1))},this.getSize=function(v){return v.set(yt,Et)},this.setSize=function(v,D,G=!0){if(dt.isPresenting){te("WebGLRenderer: Can't change size while VR device is presenting.");return}yt=v,Et=D,e.width=Math.floor(v*ct),e.height=Math.floor(D*ct),G===!0&&(e.style.width=v+"px",e.style.height=D+"px"),L!==null&&L.setSize(e.width,e.height),this.setViewport(0,0,v,D)},this.getDrawingBufferSize=function(v){return v.set(yt*ct,Et*ct).floor()},this.setDrawingBufferSize=function(v,D,G){yt=v,Et=D,ct=G,e.width=Math.floor(v*G),e.height=Math.floor(D*G),this.setViewport(0,0,v,D)},this.setEffects=function(v){if(g===Ei){ie("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.");return}if(v){for(let D=0;D<v.length;D++)if(v[D].isOutputPass===!0){te("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}L.setEffects(v||[])},this.getCurrentViewport=function(v){return v.copy(Z)},this.getViewport=function(v){return v.copy(wt)},this.setViewport=function(v,D,G,F){v.isVector4?wt.set(v.x,v.y,v.z,v.w):wt.set(v,D,G,F),Lt.viewport(Z.copy(wt).multiplyScalar(Si()).round())},this.getScissor=function(v){return v.copy(Jt)},this.setScissor=function(v,D,G,F){v.isVector4?Jt.set(v.x,v.y,v.z,v.w):Jt.set(v,D,G,F),Lt.scissor(Tt.copy(Jt).multiplyScalar(Si()).round())},this.getScissorTest=function(){return ce},this.setScissorTest=function(v){Lt.setScissorTest(ce=v)},this.setOpaqueSort=function(v){J=v},this.setTransparentSort=function(v){Dt=v},this.getClearColor=function(v){return v.copy(O.getClearColor())},this.setClearColor=function(){O.setClearColor(...arguments)},this.getClearAlpha=function(){return O.getClearAlpha()},this.setClearAlpha=function(){O.setClearAlpha(...arguments)},this.clear=function(v=!0,D=!0,G=!0){let F=0;if(v){let V=!1;if(rt!==null){let mt=rt.texture.format;V=m.has(mt)}if(V){let mt=rt.texture.type,Ft=x.has(mt),xt=O.getClearColor(),Rt=O.getClearAlpha(),Bt=xt.r,ae=xt.g,me=xt.b;Ft?(y[0]=Bt,y[1]=ae,y[2]=me,y[3]=Rt,B.clearBufferuiv(B.COLOR,0,y)):(A[0]=Bt,A[1]=ae,A[2]=me,A[3]=Rt,B.clearBufferiv(B.COLOR,0,A))}else F|=B.COLOR_BUFFER_BIT}D&&(F|=B.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),G&&(F|=B.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),F!==0&&B.clear(F)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(v){v.setRenderer(this),R=v},this.dispose=function(){e.removeEventListener("webglcontextlost",qt,!1),e.removeEventListener("webglcontextrestored",oe,!1),e.removeEventListener("webglcontextcreationerror",Nt,!1),O.dispose(),Ct.dispose(),it.dispose(),ne.dispose(),jt.dispose(),P.dispose(),ft.dispose(),Y.dispose(),_t.dispose(),Gt.dispose(),at.dispose(),dt.dispose(),dt.removeEventListener("sessionstart",ta),dt.removeEventListener("sessionend",ea),ln.stop()};function qt(v){v.preventDefault(),hr("WebGLRenderer: Context Lost."),C=!0}function oe(){hr("WebGLRenderer: Context Restored."),C=!1;let v=Ve.autoReset,D=At.enabled,G=At.autoUpdate,F=At.needsUpdate,V=At.type;he(),Ve.autoReset=v,At.enabled=D,At.autoUpdate=G,At.needsUpdate=F,At.type=V}function Nt(v){ie("WebGLRenderer: A WebGL context could not be created. Reason: ",v.statusMessage)}function be(v){let D=v.target;D.removeEventListener("dispose",be),$e(D)}function $e(v){ji(v),jt.remove(v)}function ji(v){let D=jt.get(v).programs;D!==void 0&&(D.forEach(function(G){at.releaseProgram(G)}),v.isShaderMaterial&&at.releaseShaderCache(v))}this.renderBufferDirect=function(v,D,G,F,V,mt){D===null&&(D=bi);let Ft=V.isMesh&&V.matrixWorld.determinantAffine()<0,xt=Xt(v,D,G,F,V);Lt.setMaterial(F,Ft);let Rt=G.index,Bt=1;if(F.wireframe===!0){if(Rt=Y.getWireframeAttribute(G),Rt===void 0)return;Bt=2}let ae=G.drawRange,me=G.attributes.position,zt=ae.start*Bt,ge=(ae.start+ae.count)*Bt;mt!==null&&(zt=Math.max(zt,mt.start*Bt),ge=Math.min(ge,(mt.start+mt.count)*Bt)),Rt!==null?(zt=Math.max(zt,0),ge=Math.min(ge,Rt.count)):me!=null&&(zt=Math.max(zt,0),ge=Math.min(ge,me.count));let Ze=ge-zt;if(Ze<0||Ze===1/0)return;_t.setup(V,F,xt,G,Rt);let Ne,Ce=tt;if(Rt!==null&&(Ne=T.get(Rt),Ce=bt,Ce.setIndex(Ne)),V.isMesh)F.wireframe===!0?(Lt.setLineWidth(F.wireframeLinewidth*Si()),Ce.setMode(B.LINES)):Ce.setMode(B.TRIANGLES);else if(V.isLine){let oi=F.linewidth;oi===void 0&&(oi=1),Lt.setLineWidth(oi*Si()),V.isLineSegments?Ce.setMode(B.LINES):V.isLineLoop?Ce.setMode(B.LINE_LOOP):Ce.setMode(B.LINE_STRIP)}else V.isPoints?Ce.setMode(B.POINTS):V.isSprite&&Ce.setMode(B.TRIANGLES);if(V.isBatchedMesh)if(Le.get("WEBGL_multi_draw"))Ce.renderMultiDraw(V._multiDrawStarts,V._multiDrawCounts,V._multiDrawCount);else{let oi=V._multiDrawStarts,Ht=V._multiDrawCounts,pi=V._multiDrawCount,Me=Rt?T.get(Rt).bytesPerElement:1,Xn=jt.get(F).currentProgram.getUniforms();for(let li=0;li<pi;li++)Xn.setValue(B,"_gl_DrawID",li),Ce.render(oi[li]/Me,Ht[li])}else if(V.isInstancedMesh)Ce.renderInstances(zt,Ze,V.count);else if(G.isInstancedBufferGeometry){let oi=G._maxInstanceCount!==void 0?G._maxInstanceCount:1/0,Ht=Math.min(G.instanceCount,oi);Ce.renderInstances(zt,Ze,Ht)}else Ce.render(zt,Ze)};function jr(v,D,G,F){R!==null&&v.isNodeMaterial&&R.setObject(F,v),Re===!0&&nt.setState(v,G,!1),v.transparent===!0&&v.side===yi&&v.forceSinglePass===!1?(v.side=ai,v.needsUpdate=!0,ut(v,D,F),v.side=Gn,v.needsUpdate=!0,ut(v,D,F),v.side=yi):ut(v,D,F)}this.compile=function(v,D,G=null){G===null&&(G=v),R!==null&&R.renderStart(v,D,G),E=it.get(G),E.init(D),S.push(E),G.traverseVisible(function(V){V.isLight&&V.layers.test(D.layers)&&(E.pushLight(V),V.castShadow&&E.pushShadow(V))}),v!==G&&v.traverseVisible(function(V){V.isLight&&V.layers.test(D.layers)&&(E.pushLight(V),V.castShadow&&E.pushShadow(V))}),E.setupLights(),R!==null&&R.updateLights(E.state.lightsArray),Ge=this.localClippingEnabled,Re=nt.init(this.clippingPlanes,Ge),Re===!0&&nt.setGlobalState(this.clippingPlanes,D),R!==null&&At.render(E.state.shadowsArray,G,D);let F=new Set;return v.traverse(function(V){if(!(V.isMesh||V.isPoints||V.isLine||V.isSprite))return;let mt=V.material;if(mt)if(Array.isArray(mt))for(let Ft=0;Ft<mt.length;Ft++){let xt=mt[Ft];jr(xt,G,D,V),F.add(xt)}else jr(mt,G,D,V),F.add(mt)}),E=S.pop(),R!==null&&R.renderEnd(),F},this.compileAsync=function(v,D,G=null){let F=this.compile(v,D,G);return new Promise(V=>{function mt(){if(F.forEach(function(Ft){let Rt=jt.get(Ft).currentProgram;(Rt===void 0||Rt.isReady())&&F.delete(Ft)}),F.size===0){V(v);return}setTimeout(mt,10)}Le.get("KHR_parallel_shader_compile")!==null?mt():setTimeout(mt,10)})};let Js=null;function Qr(v){Js&&Js(v)}function ta(){ln.stop()}function ea(){ln.start()}let ln=new Nu;ln.setAnimationLoop(Qr),typeof self<"u"&&ln.setContext(self),this.setAnimationLoop=function(v){Js=v,dt.setAnimationLoop(v),v===null?ln.stop():ln.start()},dt.addEventListener("sessionstart",ta),dt.addEventListener("sessionend",ea),this.render=function(v,D){if(D!==void 0&&D.isCamera!==!0){ie("WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(C===!0)return;R!==null&&R.renderStart(v,D);let G=dt.enabled===!0&&dt.isPresenting===!0,F=L!==null&&(rt===null||G)&&L.begin(I,rt);if(v.matrixWorldAutoUpdate===!0&&v.updateMatrixWorld(),D.parent===null&&D.matrixWorldAutoUpdate===!0&&D.updateMatrixWorld(),dt.enabled===!0&&dt.isPresenting===!0&&(L===null||L.isCompositing()===!1)&&(dt.cameraAutoUpdate===!0&&dt.updateCamera(D),D=dt.getCamera()),v.isScene===!0&&v.onBeforeRender(I,v,D,rt),E=it.get(v,S.length),E.init(D),E.state.textureUnits=ne.getTextureUnits(),S.push(E),we.multiplyMatrices(D.projectionMatrix,D.matrixWorldInverse),D.isArrayCamera?Ut.setFromArrayCamera(D):ee.setFromProjectionMatrix(we,ki,D.reversedDepth),Ge=this.localClippingEnabled,Re=nt.init(this.clippingPlanes,Ge),w=Ct.get(v,_.length),w.init(),_.push(w),this.info.render.frame++,dt.enabled===!0&&dt.isPresenting===!0){let Ft=I.xr.getDepthSensingMesh();Ft!==null&&M(Ft,D,-1/0,I.sortObjects)}M(v,D,0,I.sortObjects),w.finish(),R!==null&&R.updateLights(E.state.lightsArray),I.sortObjects===!0&&w.sort(J,Dt),Mi=dt.enabled===!1||dt.isPresenting===!1||dt.hasDepthSensing()===!1,Mi&&O.addToRenderList(w,v),this.info.autoReset===!0&&this.info.reset(),Re===!0&&nt.beginShadows();let V=E.state.shadowsArray;if(At.render(V,v,D),Re===!0&&nt.endShadows(),(F&&L.hasRenderPass())===!1){let Ft=w.opaque,xt=w.transmissive;if(E.setupLights(),D.isArrayCamera){let Rt=D.cameras;if(xt.length>0)for(let Bt=0,ae=Rt.length;Bt<ae;Bt++){let me=Rt[Bt];W(Ft,xt,v,me)}Mi&&O.render(v);for(let Bt=0,ae=Rt.length;Bt<ae;Bt++){let me=Rt[Bt];U(w,v,me,me.viewport)}}else xt.length>0&&W(Ft,xt,v,D),Mi&&O.render(v),U(w,v,D)}rt!==null&&q===0&&(ne.updateMultisampleRenderTarget(rt),ne.updateRenderTargetMipmap(rt)),F&&L.end(I),v.isScene===!0&&v.onAfterRender(I,v,D),_t.resetDefaultState(),$=-1,et=null,S.pop(),S.length>0?(E=S[S.length-1],ne.setTextureUnits(E.state.textureUnits),Re===!0&&nt.setGlobalState(I.clippingPlanes,E.state.camera)):E=null,_.pop(),_.length>0?w=_[_.length-1]:w=null,R!==null&&R.renderEnd()};function M(v,D,G,F){if(v.visible===!1)return;if(v.layers.test(D.layers)){if(v.isGroup)G=v.renderOrder;else if(v.isLOD)v.autoUpdate===!0&&v.update(D);else if(v.isLight)E.pushLight(v),v.castShadow&&E.pushShadow(v);else if(v.isSprite){let Ft=D.isArrayCamera?Ut:ee;if(!v.frustumCulled||v.intersectsFrustum(Ft)){F&&Ye.setFromMatrixPosition(v.matrixWorld).applyMatrix4(we);let xt=ft.update(v),Rt=v.material;Rt.visible&&w.push(v,xt,Rt,G,Ye.z,null,D)}}else if(v.isMesh||v.isLine||v.isPoints){let Ft=D.isArrayCamera?Ut:ee;if(!v.frustumCulled||v.intersectsFrustum(Ft)){let xt=ft.update(v),Rt=v.material;if(F&&(v.boundingSphere!==void 0?(v.boundingSphere===null&&v.computeBoundingSphere(),Ye.copy(v.boundingSphere.center)):(xt.boundingSphere===null&&xt.computeBoundingSphere(),Ye.copy(xt.boundingSphere.center)),Ye.applyMatrix4(v.matrixWorld).applyMatrix4(we)),Array.isArray(Rt)){let Bt=xt.groups;for(let ae=0,me=Bt.length;ae<me;ae++){let zt=Bt[ae],ge=Rt[zt.materialIndex];ge&&ge.visible&&w.push(v,xt,ge,G,Ye.z,zt,D)}}else Rt.visible&&w.push(v,xt,Rt,G,Ye.z,null,D)}}}let mt=v.children;for(let Ft=0,xt=mt.length;Ft<xt;Ft++)M(mt[Ft],D,G,F)}function U(v,D,G,F){let{opaque:V,transmissive:mt,transparent:Ft}=v;E.setupLightsView(G),Re===!0&&nt.setGlobalState(I.clippingPlanes,G),F&&Lt.viewport(Z.copy(F)),V.length>0&&j(V,D,G),mt.length>0&&j(mt,D,G),Ft.length>0&&j(Ft,D,G),Lt.buffers.depth.setTest(!0),Lt.buffers.depth.setMask(!0),Lt.buffers.color.setMask(!0),Lt.setPolygonOffset(!1)}function W(v,D,G,F){if((G.isScene===!0?G.overrideMaterial:null)!==null)return;if(E.state.transmissionRenderTarget[F.id]===void 0){let zt=Le.has("EXT_color_buffer_half_float")||Le.has("EXT_color_buffer_float");E.state.transmissionRenderTarget[F.id]=new qe(1,1,{generateMipmaps:!0,type:zt?Je:Ei,minFilter:Tn,samples:Math.max(4,De.samples),stencilBuffer:r,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:pe.workingColorSpace})}let mt=E.state.transmissionRenderTarget[F.id],Ft=F.viewport||Z;mt.setSize(Ft.z*I.transmissionResolutionScale,Ft.w*I.transmissionResolutionScale);let xt=I.getRenderTarget(),Rt=I.getActiveCubeFace(),Bt=I.getActiveMipmapLevel();I.setRenderTarget(mt),I.getClearColor(K),pt=I.getClearAlpha(),pt<1&&I.setClearColor(16777215,.5),I.clear(),Mi&&O.render(G);let ae=I.toneMapping;I.toneMapping=sn;let me=F.viewport;if(F.viewport!==void 0&&(F.viewport=void 0),E.setupLightsView(F),Re===!0&&nt.setGlobalState(I.clippingPlanes,F),j(v,G,F),ne.updateMultisampleRenderTarget(mt),ne.updateRenderTargetMipmap(mt),Le.has("WEBGL_multisampled_render_to_texture")===!1){let zt=!1;for(let ge=0,Ze=D.length;ge<Ze;ge++){let Ne=D[ge],{object:Ce,geometry:oi,material:Ht,group:pi}=Ne;if(Ht.side===yi&&Ce.layers.test(F.layers)){let Me=Ht.side;Ht.side=ai,Ht.needsUpdate=!0,Q(Ce,G,F,oi,Ht,pi),Ht.side=Me,Ht.needsUpdate=!0,zt=!0}}zt===!0&&(ne.updateMultisampleRenderTarget(mt),ne.updateRenderTargetMipmap(mt))}I.setRenderTarget(xt,Rt,Bt),I.setClearColor(K,pt),me!==void 0&&(F.viewport=me),I.toneMapping=ae}function j(v,D,G){let F=D.isScene===!0?D.overrideMaterial:null;for(let V=0,mt=v.length;V<mt;V++){let Ft=v[V],{object:xt,geometry:Rt,group:Bt}=Ft,ae=Ft.material;ae.allowOverride===!0&&F!==null&&(ae=F),xt.layers.test(G.layers)&&Q(xt,D,G,Rt,ae,Bt)}}function Q(v,D,G,F,V,mt){R!==null&&V.isNodeMaterial&&R.setObject(v,V),v.onBeforeRender(I,D,G,F,V,mt),v.modelViewMatrix.multiplyMatrices(G.matrixWorldInverse,v.matrixWorld),v.normalMatrix.getNormalMatrix(v.modelViewMatrix),V.onBeforeRender(I,D,G,F,v,mt),V.transparent===!0&&V.side===yi&&V.forceSinglePass===!1?(V.side=ai,V.needsUpdate=!0,I.renderBufferDirect(G,D,F,V,v,mt),V.side=Gn,V.needsUpdate=!0,I.renderBufferDirect(G,D,F,V,v,mt),V.side=yi):I.renderBufferDirect(G,D,F,V,v,mt),v.onAfterRender(I,D,G,F,V,mt)}function lt(v){let D=0;for(let G of v)G.texture!==null&&D++;return D}function ut(v,D,G){D.isScene!==!0&&(D=bi);let F=jt.get(v),V=E.state.lights,mt=E.state.shadowsArray,Ft=V.state.version,xt=at.getParameters(v,V.state,mt,D,G,E.state.lightProbeGridArray),Rt=at.getProgramCacheKey(xt),Bt=F.programs;F.environment=v.isMeshStandardMaterial||v.isMeshLambertMaterial||v.isMeshPhongMaterial?D.environment:null,F.fog=D.fog;let ae=v.isMeshStandardMaterial||v.isMeshLambertMaterial&&!v.envMap||v.isMeshPhongMaterial&&!v.envMap;F.envMap=P.get(v.envMap||F.environment,ae),F.envMapRotation=F.environment!==null&&v.envMap===null?D.environmentRotation:v.envMapRotation,Bt===void 0&&(v.addEventListener("dispose",be),Bt=new Map,F.programs=Bt,F.programVariants=new Map);let me=Bt.get(Rt);if(me!==void 0){if(F.currentProgram===me&&F.lightsStateVersion===Ft)return Pt(v,xt),me}else xt.uniforms=at.getUniforms(v),R!==null&&v.isNodeMaterial&&R.build(v,G,xt),v.onBeforeCompile(xt,I),me=at.acquireProgram(xt,Rt),Bt.set(Rt,me),F.uniforms=xt.uniforms;let zt=F.uniforms;return(!v.isShaderMaterial&&!v.isRawShaderMaterial||v.clipping===!0)&&(zt.clippingPlanes=nt.uniform),Pt(v,xt),F.needsLights=Zt(v),F.lightsStateVersion=Ft,F.needsLights&&(zt.ambientLightColor.value=V.state.ambient,zt.lightProbe.value=V.state.probe,zt.sunLights.value=V.state.sun,zt.sunLightShadows.value=V.state.sunShadow,zt.directionalLights.value=V.state.directional,zt.directionalLightShadows.value=V.state.directionalShadow,zt.spotLights.value=V.state.spot,zt.spotLightShadows.value=V.state.spotShadow,zt.rectAreaLights.value=V.state.rectArea,zt.ltc_1.value=V.state.rectAreaLTC1,zt.ltc_2.value=V.state.rectAreaLTC2,zt.pointLights.value=V.state.point,zt.pointLightShadows.value=V.state.pointShadow,zt.hemisphereLights.value=V.state.hemi,zt.sunShadowMatrix.value=V.state.sunShadowMatrix,zt.sunShadowCascade.value=V.state.sunShadowCascade,zt.directionalShadowMatrix.value=V.state.directionalShadowMatrix,zt.spotLightMatrix.value=V.state.spotLightMatrix,zt.spotLightMap.value=V.state.spotLightMap,zt.pointShadowMatrix.value=V.state.pointShadowMatrix),F.numLightProbeGrids=lt(E.state.lightProbeGridArray),F.currentProgram=me,F.uniformsList=null,me}function Mt(v,D,G,F,V){let mt=jt.get(v),Ft=mt.currentProgram.id+","+F+","+V,xt=mt.programVariants.get(Ft);return xt===void 0?(xt=ut(v,D,G),mt.programVariants.set(Ft,xt)):(mt.currentProgram=xt,mt.uniformsList=null,mt.outputColorSpace=F,mt.toneMapping=V),xt}function ht(v){if(v.uniformsList===null){let D=v.currentProgram.getUniforms();v.uniformsList=qs.seqWithValue(D.seq,v.uniforms)}return v.uniformsList}function Pt(v,D){let G=jt.get(v);G.outputColorSpace=D.outputColorSpace,G.batching=D.batching,G.batchingColor=D.batchingColor,G.instancing=D.instancing,G.instancingColor=D.instancingColor,G.instancingMorph=D.instancingMorph,G.skinning=D.skinning,G.morphTargets=D.morphTargets,G.morphNormals=D.morphNormals,G.morphColors=D.morphColors,G.morphTargetsCount=D.morphTargetsCount,G.numClippingPlanes=D.numClippingPlanes,G.numIntersection=D.numClipIntersection,G.vertexAlphas=D.vertexAlphas,G.vertexTangents=D.vertexTangents,G.toneMapping=D.toneMapping}function Xt(v,D,G,F,V){D.isScene!==!0&&(D=bi),ne.resetTextureUnits();let mt=D.fog,Ft=F.isMeshStandardMaterial||F.isMeshLambertMaterial||F.isMeshPhongMaterial?D.environment:null,xt=rt===null?I.outputColorSpace:rt.isXRRenderTarget===!0?rt.texture.colorSpace:pe.workingColorSpace,Rt=F.isMeshStandardMaterial||F.isMeshLambertMaterial&&!F.envMap||F.isMeshPhongMaterial&&!F.envMap,Bt=P.get(F.envMap||Ft,Rt),ae=F.vertexColors===!0&&!!G.attributes.color&&G.attributes.color.itemSize===4,me=!!G.attributes.tangent&&(!!F.normalMap||F.anisotropy>0),zt=!!G.morphAttributes.position,ge=!!G.morphAttributes.normal,Ze=!!G.morphAttributes.color,Ne=sn;F.toneMapped&&(rt===null||rt.isXRRenderTarget===!0)&&(Ne=I.toneMapping);let Ce=G.morphAttributes.position||G.morphAttributes.normal||G.morphAttributes.color,oi=Ce!==void 0?Ce.length:0,Ht=jt.get(F),pi=E.state.lights;if(Re===!0&&(Ge===!0||v!==et)){let He=v===et&&F.id===$;nt.setState(F,v,He)}let Me=!1,Xn=!1;F.version===Ht.__version?Ht.needsLights&&Ht.lightsStateVersion!==pi.state.version||V.isBatchedMesh&&Ht.batching===!1||!V.isBatchedMesh&&Ht.batching===!0||V.isBatchedMesh&&Ht.batchingColor===!0&&V._colorsTexture===null||V.isBatchedMesh&&Ht.batchingColor===!1&&V._colorsTexture!==null||V.isInstancedMesh&&Ht.instancing===!1||!V.isInstancedMesh&&Ht.instancing===!0||V.isSkinnedMesh&&Ht.skinning===!1||!V.isSkinnedMesh&&Ht.skinning===!0||V.isInstancedMesh&&Ht.instancingColor===!0&&V.instanceColor===null||V.isInstancedMesh&&Ht.instancingColor===!1&&V.instanceColor!==null||V.isInstancedMesh&&Ht.instancingMorph===!0&&V.morphTexture===null||V.isInstancedMesh&&Ht.instancingMorph===!1&&V.morphTexture!==null||Ht.envMap!==Bt||F.fog===!0&&Ht.fog!==mt||Ht.numClippingPlanes!==void 0&&(Ht.numClippingPlanes!==nt.numPlanes||Ht.numIntersection!==nt.numIntersection)||Ht.vertexAlphas!==ae||Ht.vertexTangents!==me||Ht.morphTargets!==zt||Ht.morphNormals!==ge||Ht.morphColors!==Ze||Ht.morphTargetsCount!==oi||Ht.numLightProbeGrids!==lt(E.state.lightProbeGridArray)?Me=!0:(Ht.outputColorSpace!==xt||Ht.toneMapping!==Ne)&&(Xn=!0):(Me=!0,Ht.__version=F.version);let li=Ht.currentProgram;(Me===!0||Xn===!0)&&(li=Xn===!0?Mt(F,D,V,xt,Ne):ut(F,D,V),R&&F.isNodeMaterial&&R.onUpdateProgram(F,li,Ht));let ia=!1,Pn=!1,Yn=!1,_e=li.getUniforms(),si=Ht.uniforms;if(Lt.useProgram(li.program)&&(ia=!0,Pn=!0,Yn=!0),F.id!==$&&($=F.id,Pn=!0),ia||et!==v){Lt.buffers.depth.getReversed()&&v.reversedDepth!==!0&&(v._reversedDepth=!0,v.updateProjectionMatrix()),_e.setValue(B,"projectionMatrix",v.projectionMatrix),_e.setValue(B,"viewMatrix",v.matrixWorldInverse);let ei=_e.map.cameraPosition;ei!==void 0&&ei.setValue(B,Ui.setFromMatrixPosition(v.matrixWorld)),De.logarithmicDepthBuffer&&_e.setValue(B,"logDepthBufFC",2/(Math.log(v.far+1)/Math.LN2)),(F.isMeshPhongMaterial||F.isMeshToonMaterial||F.isMeshLambertMaterial||F.isMeshBasicMaterial||F.isMeshStandardMaterial||F.isShaderMaterial)&&_e.setValue(B,"isOrthographic",v.isOrthographicCamera===!0),et!==v&&(et=v,Pn=!0,Yn=!0)}if(Ht.needsLights&&(pi.state.sunShadowMap.length>0&&_e.setValue(B,"sunShadowMap",pi.state.sunShadowMap,ne),pi.state.directionalShadowMap.length>0&&_e.setValue(B,"directionalShadowMap",pi.state.directionalShadowMap,ne),pi.state.spotShadowMap.length>0&&_e.setValue(B,"spotShadowMap",pi.state.spotShadowMap,ne),pi.state.pointShadowMap.length>0&&_e.setValue(B,"pointShadowMap",pi.state.pointShadowMap,ne)),V.isSkinnedMesh){_e.setOptional(B,V,"bindMatrix"),_e.setOptional(B,V,"bindMatrixInverse");let He=V.skeleton;He&&(He.boneTexture===null&&He.computeBoneTexture(),_e.setValue(B,"boneTexture",He.boneTexture,ne))}V.isBatchedMesh&&(_e.setOptional(B,V,"batchingTexture"),_e.setValue(B,"batchingTexture",V._matricesTexture,ne),_e.setOptional(B,V,"batchingIdTexture"),_e.setValue(B,"batchingIdTexture",V._indirectTexture,ne),_e.setOptional(B,V,"batchingColorTexture"),V._colorsTexture!==null&&_e.setValue(B,"batchingColorTexture",V._colorsTexture,ne));let Hi=G.morphAttributes;if((Hi.position!==void 0||Hi.normal!==void 0||Hi.color!==void 0)&&st.update(V,G,li),(Pn||Ht.receiveShadow!==V.receiveShadow)&&(Ht.receiveShadow=V.receiveShadow,_e.setValue(B,"receiveShadow",V.receiveShadow)),(F.isMeshStandardMaterial||F.isMeshLambertMaterial||F.isMeshPhongMaterial)&&F.envMap===null&&D.environment!==null&&(si.envMapIntensity.value=D.environmentIntensity),si.dfgLUT!==void 0&&(si.dfgLUT.value=nx()),Pn){if(_e.setValue(B,"toneMappingExposure",I.toneMappingExposure),Ht.needsLights&&$t(si,Yn),mt&&F.fog===!0&&vt.refreshFogUniforms(si,mt),vt.refreshMaterialUniforms(si,F,ct,Et,E.state.transmissionRenderTarget[v.id]),Ht.needsLights&&Ht.numLightProbeGrids>0){let He=b,ei=0;for(let cn of E.state.lightProbeGridArray)cn.texture!==null&&(He.textures[ei]=cn.texture,He.min[ei]=cn.boundingBox.min,He.max[ei]=cn.boundingBox.max,He.resolution[ei]=cn.resolution,ei++);for(let cn in He)He[cn].length=ei;si.probesSH.value=He.textures,si.probesMin.value=He.min,si.probesMax.value=He.max,si.probesResolution.value=He.resolution}qs.upload(B,ht(Ht),si,ne)}if(F.isShaderMaterial&&F.uniformsNeedUpdate===!0&&(qs.upload(B,ht(Ht),si,ne),F.uniformsNeedUpdate=!1),F.isSpriteMaterial&&_e.setValue(B,"center",V.center),_e.setValue(B,"modelViewMatrix",V.modelViewMatrix),_e.setValue(B,"normalMatrix",V.normalMatrix),_e.setValue(B,"modelMatrix",V.matrixWorld),F.uniformsGroups!==void 0){let He=F.uniformsGroups;for(let ei=0,cn=He.length;ei<cn;ei++){let qc=He[ei];Gt.update(qc,li),Gt.bind(qc,li)}}return li}function $t(v,D){v.ambientLightColor.needsUpdate=D,v.lightProbe.needsUpdate=D,v.sunLights.needsUpdate=D,v.sunLightShadows.needsUpdate=D,v.directionalLights.needsUpdate=D,v.directionalLightShadows.needsUpdate=D,v.pointLights.needsUpdate=D,v.pointLightShadows.needsUpdate=D,v.spotLights.needsUpdate=D,v.spotLightShadows.needsUpdate=D,v.rectAreaLights.needsUpdate=D,v.hemisphereLights.needsUpdate=D}function Zt(v){return v.isMeshLambertMaterial||v.isMeshToonMaterial||v.isMeshPhongMaterial||v.isMeshStandardMaterial||v.isShadowMaterial||v.isShaderMaterial&&v.lights===!0}this.getActiveCubeFace=function(){return z},this.getActiveMipmapLevel=function(){return q},this.getRenderTarget=function(){return rt},this.setRenderTargetTextures=function(v,D,G){let F=jt.get(v);F.__autoAllocateDepthBuffer=v.resolveDepthBuffer===!1,F.__autoAllocateDepthBuffer===!1&&(F.__useRenderToTexture=!1),jt.get(v.texture).__webglTexture=D,jt.get(v.depthTexture).__webglTexture=F.__autoAllocateDepthBuffer?void 0:G,F.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(v,D){let G=jt.get(v);G.__webglFramebuffer=D,G.__useDefaultFramebuffer=D===void 0},this.setRenderTarget=function(v,D=0,G=0){rt=v,z=D,q=G;let F=null,V=!1,mt=!1;if(v){let xt=jt.get(v);if(xt.__useDefaultFramebuffer!==void 0){Lt.bindFramebuffer(B.FRAMEBUFFER,xt.__webglFramebuffer),Z.copy(v.viewport),Tt.copy(v.scissor),It=v.scissorTest,Lt.viewport(Z),Lt.scissor(Tt),Lt.setScissorTest(It),$=-1;return}else if(xt.__webglFramebuffer===void 0)ne.setupRenderTarget(v);else if(xt.__hasExternalTextures)ne.rebindTextures(v,jt.get(v.texture).__webglTexture,jt.get(v.depthTexture).__webglTexture);else if(v.depthBuffer){let ae=v.depthTexture;if(xt.__boundDepthTexture!==ae){if(ae!==null&&jt.has(ae)&&(v.width!==ae.image.width||v.height!==ae.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");ne.setupDepthRenderbuffer(v)}}let Rt=v.texture;(Rt.isData3DTexture||Rt.isDataArrayTexture||Rt.isCompressedArrayTexture)&&(mt=!0);let Bt=jt.get(v).__webglFramebuffer;v.isWebGLCubeRenderTarget?(Array.isArray(Bt[D])?F=Bt[D][G]:F=Bt[D],V=!0):v.samples>0&&ne.useMultisampledRTT(v)===!1?F=jt.get(v).__webglMultisampledFramebuffer:Array.isArray(Bt)?F=Bt[G]:F=Bt,Z.copy(v.viewport),Tt.copy(v.scissor),It=v.scissorTest}else Z.copy(wt).multiplyScalar(ct).floor(),Tt.copy(Jt).multiplyScalar(ct).floor(),It=ce;if(G!==0&&(F=k),Lt.bindFramebuffer(B.FRAMEBUFFER,F)&&Lt.drawBuffers(v,F),Lt.viewport(Z),Lt.scissor(Tt),Lt.setScissorTest(It),V){let xt=jt.get(v.texture);B.framebufferTexture2D(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_CUBE_MAP_POSITIVE_X+D,xt.__webglTexture,G)}else if(mt){let xt=D;for(let Rt=0;Rt<v.textures.length;Rt++){let Bt=jt.get(v.textures[Rt]);B.framebufferTextureLayer(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0+Rt,Bt.__webglTexture,G,xt)}}else if(v!==null&&G!==0){let xt=jt.get(v.texture);B.framebufferTexture2D(B.FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,xt.__webglTexture,G)}$=-1};function ue(v){let D=jt.get(v);return(D.__readFormat!==v.format||D.__readType!==v.type)&&(D.__readFormat=v.format,D.__readType=v.type,D.__formatReadable=De.textureFormatReadable(v.format),D.__typeReadable=De.textureTypeReadable(v.type)),D}this.readRenderTargetPixels=function(v,D,G,F,V,mt,Ft,xt=0){if(!(v&&v.isWebGLRenderTarget)){ie("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Rt=jt.get(v).__webglFramebuffer;if(v.isWebGLCubeRenderTarget&&Ft!==void 0&&(Rt=Rt[Ft],Array.isArray(Rt)&&(Rt=Rt[0])),Rt){Lt.bindFramebuffer(B.FRAMEBUFFER,Rt);try{let Bt=v.textures[xt],ae=Bt.format,me=Bt.type;v.textures.length>1&&B.readBuffer(B.COLOR_ATTACHMENT0+xt);let zt=ue(Bt);if(zt.__formatReadable===!1){ie("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(zt.__typeReadable===!1){ie("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}D>=0&&D<=v.width-F&&G>=0&&G<=v.height-V&&B.readPixels(D,G,F,V,gt.convert(ae),gt.convert(me),mt)}finally{let Bt=rt!==null?jt.get(rt).__webglFramebuffer:null;Lt.bindFramebuffer(B.FRAMEBUFFER,Bt)}}},this.readRenderTargetPixelsAsync=async function(v,D,G,F,V,mt,Ft,xt=0){if(!(v&&v.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Rt=jt.get(v).__webglFramebuffer;if(v.isWebGLCubeRenderTarget&&Ft!==void 0&&(Rt=Rt[Ft],Array.isArray(Rt)&&(Rt=Rt[0])),Rt)if(D>=0&&D<=v.width-F&&G>=0&&G<=v.height-V){Lt.bindFramebuffer(B.FRAMEBUFFER,Rt);let Bt=v.textures[xt],ae=Bt.format,me=Bt.type;v.textures.length>1&&B.readBuffer(B.COLOR_ATTACHMENT0+xt);let zt=ue(Bt);if(zt.__formatReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(zt.__typeReadable===!1)throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let ge=B.createBuffer();B.bindBuffer(B.PIXEL_PACK_BUFFER,ge),B.bufferData(B.PIXEL_PACK_BUFFER,mt.byteLength,B.STREAM_READ),B.readPixels(D,G,F,V,gt.convert(ae),gt.convert(me),0),B.bindBuffer(B.PIXEL_PACK_BUFFER,null);let Ze=rt!==null?jt.get(rt).__webglFramebuffer:null;Lt.bindFramebuffer(B.FRAMEBUFFER,Ze);let Ne=B.fenceSync(B.SYNC_GPU_COMMANDS_COMPLETE,0);return B.flush(),await su(B,Ne,4),B.bindBuffer(B.PIXEL_PACK_BUFFER,ge),B.getBufferSubData(B.PIXEL_PACK_BUFFER,0,mt),B.bindBuffer(B.PIXEL_PACK_BUFFER,null),B.deleteBuffer(ge),B.deleteSync(Ne),mt}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(v,D=null,G=0){let F=Math.pow(2,-G),V=Math.floor(v.image.width*F),mt=Math.floor(v.image.height*F),Ft=D!==null?D.x:0,xt=D!==null?D.y:0;ne.setTexture2D(v,0),B.copyTexSubImage2D(B.TEXTURE_2D,G,0,0,Ft,xt,V,mt),Lt.unbindTexture()},this.copyTextureToTexture=function(v,D,G=null,F=null,V=0,mt=0){let Ft,xt,Rt,Bt,ae,me,zt,ge,Ze,Ne=v.isCompressedTexture?v.mipmaps[mt]:v.image;if(G!==null)Ft=G.max.x-G.min.x,xt=G.max.y-G.min.y,Rt=G.isBox3?G.max.z-G.min.z:1,Bt=G.min.x,ae=G.min.y,me=G.isBox3?G.min.z:0;else{let _e=Math.pow(2,-V);Ft=Math.floor(Ne.width*_e),xt=Math.floor(Ne.height*_e),v.isDataArrayTexture?Rt=Ne.depth:v.isData3DTexture?Rt=Math.floor(Ne.depth*_e):Rt=1,Bt=0,ae=0,me=0}F!==null?(zt=F.x,ge=F.y,Ze=F.z):(zt=0,ge=0,Ze=0);let Ce=gt.convert(D.format),oi=gt.convert(D.type),Ht;D.isData3DTexture?(ne.setTexture3D(D,0),Ht=B.TEXTURE_3D):D.isDataArrayTexture||D.isCompressedArrayTexture?(ne.setTexture2DArray(D,0),Ht=B.TEXTURE_2D_ARRAY):(ne.setTexture2D(D,0),Ht=B.TEXTURE_2D),Lt.activeTexture(B.TEXTURE0),Lt.pixelStorei(B.UNPACK_FLIP_Y_WEBGL,D.flipY),Lt.pixelStorei(B.UNPACK_PREMULTIPLY_ALPHA_WEBGL,D.premultiplyAlpha),Lt.pixelStorei(B.UNPACK_ALIGNMENT,D.unpackAlignment);let pi=Lt.getParameter(B.UNPACK_ROW_LENGTH),Me=Lt.getParameter(B.UNPACK_IMAGE_HEIGHT),Xn=Lt.getParameter(B.UNPACK_SKIP_PIXELS),li=Lt.getParameter(B.UNPACK_SKIP_ROWS),ia=Lt.getParameter(B.UNPACK_SKIP_IMAGES);Lt.pixelStorei(B.UNPACK_ROW_LENGTH,Ne.width),Lt.pixelStorei(B.UNPACK_IMAGE_HEIGHT,Ne.height),Lt.pixelStorei(B.UNPACK_SKIP_PIXELS,Bt),Lt.pixelStorei(B.UNPACK_SKIP_ROWS,ae),Lt.pixelStorei(B.UNPACK_SKIP_IMAGES,me);let Pn=v.isDataArrayTexture||v.isData3DTexture,Yn=D.isDataArrayTexture||D.isData3DTexture;if(v.isDepthTexture){let _e=jt.get(v),si=jt.get(D),Hi=jt.get(_e.__renderTarget),He=jt.get(si.__renderTarget);Lt.bindFramebuffer(B.READ_FRAMEBUFFER,Hi.__webglFramebuffer),Lt.bindFramebuffer(B.DRAW_FRAMEBUFFER,He.__webglFramebuffer);for(let ei=0;ei<Rt;ei++)Pn&&(B.framebufferTextureLayer(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,jt.get(v).__webglTexture,V,me+ei),B.framebufferTextureLayer(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,jt.get(D).__webglTexture,mt,Ze+ei)),B.blitFramebuffer(Bt,ae,Bt+Ft,ae+xt,zt,ge,zt+Ft,ge+xt,B.DEPTH_BUFFER_BIT,B.NEAREST);Lt.bindFramebuffer(B.READ_FRAMEBUFFER,null),Lt.bindFramebuffer(B.DRAW_FRAMEBUFFER,null)}else if(V!==0||v.isRenderTargetTexture||jt.has(v)){let _e=jt.get(v),si=jt.get(D);Lt.bindFramebuffer(B.READ_FRAMEBUFFER,N),Lt.bindFramebuffer(B.DRAW_FRAMEBUFFER,X);for(let Hi=0;Hi<Rt;Hi++)Pn?B.framebufferTextureLayer(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,_e.__webglTexture,V,me+Hi):B.framebufferTexture2D(B.READ_FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,_e.__webglTexture,V),Yn?B.framebufferTextureLayer(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,si.__webglTexture,mt,Ze+Hi):B.framebufferTexture2D(B.DRAW_FRAMEBUFFER,B.COLOR_ATTACHMENT0,B.TEXTURE_2D,si.__webglTexture,mt),V!==0?B.blitFramebuffer(Bt,ae,Bt+Ft,ae+xt,zt,ge,zt+Ft,ge+xt,B.COLOR_BUFFER_BIT,B.NEAREST):Yn?B.copyTexSubImage3D(Ht,mt,zt,ge,Ze+Hi,Bt,ae,Ft,xt):B.copyTexSubImage2D(Ht,mt,zt,ge,Bt,ae,Ft,xt);Lt.bindFramebuffer(B.READ_FRAMEBUFFER,null),Lt.bindFramebuffer(B.DRAW_FRAMEBUFFER,null)}else Yn?v.isDataTexture||v.isData3DTexture?B.texSubImage3D(Ht,mt,zt,ge,Ze,Ft,xt,Rt,Ce,oi,Ne.data):D.isCompressedArrayTexture?B.compressedTexSubImage3D(Ht,mt,zt,ge,Ze,Ft,xt,Rt,Ce,Ne.data):B.texSubImage3D(Ht,mt,zt,ge,Ze,Ft,xt,Rt,Ce,oi,Ne):v.isDataTexture?B.texSubImage2D(B.TEXTURE_2D,mt,zt,ge,Ft,xt,Ce,oi,Ne.data):v.isCompressedTexture?B.compressedTexSubImage2D(B.TEXTURE_2D,mt,zt,ge,Ne.width,Ne.height,Ce,Ne.data):B.texSubImage2D(B.TEXTURE_2D,mt,zt,ge,Ft,xt,Ce,oi,Ne);Lt.pixelStorei(B.UNPACK_ROW_LENGTH,pi),Lt.pixelStorei(B.UNPACK_IMAGE_HEIGHT,Me),Lt.pixelStorei(B.UNPACK_SKIP_PIXELS,Xn),Lt.pixelStorei(B.UNPACK_SKIP_ROWS,li),Lt.pixelStorei(B.UNPACK_SKIP_IMAGES,ia),mt===0&&D.generateMipmaps===!0&&D.mipmapsAutoUpdate===!0&&B.generateMipmap(Ht),Lt.unbindTexture()},this.initRenderTarget=function(v){jt.get(v).__webglFramebuffer===void 0&&ne.setupRenderTarget(v)},this.initTexture=function(v){v.isCubeTexture?ne.setTextureCube(v,0):v.isData3DTexture?ne.setTexture3D(v,0):v.isDataArrayTexture||v.isCompressedArrayTexture?ne.setTexture2DArray(v,0):ne.setTexture2D(v,0),Lt.unbindTexture()},this.resetState=function(){z=0,q=0,rt=null,Lt.reset(),_t.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return ki}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=pe._getDrawingBufferColorSpace(t),e.unpackColorSpace=pe._getUnpackColorSpace()}};var Ys={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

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


		}`};var Ni=class{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}},sx=new Qn(-1,1,1,-1,0,1),Oc=class extends Oe{constructor(){super(),this.setAttribute("position",new Te([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new Te([0,2,0,0,2,0],2))}},rx=new Oc,qn=class{constructor(t){this._mesh=new kt(rx,t)}dispose(){this._mesh.geometry.dispose()}render(t){t.render(this._mesh,sx)}get material(){return this._mesh.material}set material(t){this._mesh.material=t}};var nl=class extends Ni{constructor(t,e="tDiffuse"){super(),this.textureID=e,this.uniforms=null,this.material=null,t instanceof Fe?(this.uniforms=t.uniforms,this.material=t):t&&(this.uniforms=An.clone(t.uniforms),this.material=new Fe({name:t.name!==void 0?t.name:"unspecified",defines:Object.assign({},t.defines),uniforms:this.uniforms,vertexShader:t.vertexShader,fragmentShader:t.fragmentShader})),this._fsQuad=new qn(this.material)}render(t,e,i){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=i.texture),this._fsQuad.material=this.material,this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};var Xr=class extends Ni{constructor(t,e){super(),this.scene=t,this.camera=e,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(t,e,i){let n=t.getContext(),r=t.state;r.buffers.color.setMask(!1),r.buffers.depth.setMask(!1),r.buffers.color.setLocked(!0),r.buffers.depth.setLocked(!0);let a,o;this.inverse?(a=0,o=1):(a=1,o=0),r.buffers.stencil.setTest(!0),r.buffers.stencil.setOp(n.REPLACE,n.REPLACE,n.REPLACE),r.buffers.stencil.setFunc(n.ALWAYS,a,4294967295),r.buffers.stencil.setClear(o),r.buffers.stencil.setLocked(!0),t.setRenderTarget(i),this.clear&&t.clear(),t.render(this.scene,this.camera),t.setRenderTarget(e),this.clear&&t.clear(),t.render(this.scene,this.camera),r.buffers.color.setLocked(!1),r.buffers.depth.setLocked(!1),r.buffers.color.setMask(!0),r.buffers.depth.setMask(!0),r.buffers.stencil.setLocked(!1),r.buffers.stencil.setFunc(n.EQUAL,1,4294967295),r.buffers.stencil.setOp(n.KEEP,n.KEEP,n.KEEP),r.buffers.stencil.setLocked(!0)}},sl=class extends Ni{constructor(){super(),this.needsSwap=!1}render(t){t.state.buffers.stencil.setLocked(!1),t.state.buffers.stencil.setTest(!1)}};var rl=class{constructor(t,e){if(this.renderer=t,this._pixelRatio=t.getPixelRatio(),e===void 0){let i=t.getSize(new Wt);this._width=i.width,this._height=i.height,e=new qe(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:Je}),e.texture.name="EffectComposer.rt1"}else this._width=e.width,this._height=e.height;this.renderTarget1=e,this.renderTarget2=e.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new nl(Ys),this.copyPass.material.blending=Sn,this.timer=new Ar}swapBuffers(){let t=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=t}addPass(t){this.passes.push(t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(t,e){this.passes.splice(e,0,t),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(t){let e=this.passes.indexOf(t);e!==-1&&this.passes.splice(e,1)}isLastEnabledPass(t){for(let e=t+1;e<this.passes.length;e++)if(this.passes[e].enabled)return!1;return!0}render(t){this.timer.update(),t===void 0&&(t=this.timer.getDelta());let e=this.renderer.getRenderTarget(),i=!1;for(let n=0,r=this.passes.length;n<r;n++){let a=this.passes[n];if(a.enabled!==!1){if(a.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(n),a.render(this.renderer,this.writeBuffer,this.readBuffer,t,i),a.needsSwap){if(i){let o=this.renderer.getContext(),l=this.renderer.state.buffers.stencil;l.setFunc(o.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,t),l.setFunc(o.EQUAL,1,4294967295)}this.swapBuffers()}Xr!==void 0&&(a instanceof Xr?i=!0:a instanceof sl&&(i=!1))}}this.renderer.setRenderTarget(e)}reset(t){if(t===void 0){let e=this.renderer.getSize(new Wt);this._pixelRatio=this.renderer.getPixelRatio(),this._width=e.width,this._height=e.height,t=this.renderTarget1.clone(),t.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=t,this.renderTarget2=t.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(t,e){this._width=t,this._height=e;let i=this._width*this._pixelRatio,n=this._height*this._pixelRatio;this.renderTarget1.setSize(i,n),this.renderTarget2.setSize(i,n);for(let r=0;r<this.passes.length;r++)this.passes[r].setSize(i,n)}setPixelRatio(t){this._pixelRatio=t,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}};var al=class extends Ni{constructor(t,e,i=null,n=null,r=null){super(),this.scene=t,this.camera=e,this.overrideMaterial=i,this.clearColor=n,this.clearAlpha=r,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this.isRenderPass=!0,this._oldClearColor=new Vt}render(t,e,i){let n=t.autoClear;t.autoClear=!1;let r,a;this.overrideMaterial!==null&&(a=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(t.getClearColor(this._oldClearColor),t.setClearColor(this.clearColor,t.getClearAlpha())),this.clearAlpha!==null&&(r=t.getClearAlpha(),t.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&t.clearDepth(),t.setRenderTarget(this.renderToScreen?null:i),this.clear===!0&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),t.render(this.scene,this.camera),this.clearColor!==null&&t.setClearColor(this._oldClearColor),this.clearAlpha!==null&&t.setClearAlpha(r),this.overrideMaterial!==null&&(this.scene.overrideMaterial=a),t.autoClear=n}};var qu={name:"LuminosityHighPassShader",uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new Vt(0)},defaultOpacity:{value:0}},vertexShader:`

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

		}`};var $s=class s extends Ni{constructor(t,e=1,i,n){super(),this.strength=e,this.radius=i,this.threshold=n,this.resolution=t!==void 0?new Wt(t.x,t.y):new Wt(256,256),this.clearColor=new Vt(0,0,0),this.needsSwap=!1,this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let r=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);this.renderTargetBright=new qe(r,a,{type:Je,depthBuffer:!1}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let h=0;h<this.nMips;h++){let d=new qe(r,a,{type:Je,depthBuffer:!1});d.texture.name="UnrealBloomPass.h"+h,d.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(d);let u=new qe(r,a,{type:Je,depthBuffer:!1});u.texture.name="UnrealBloomPass.v"+h,u.texture.generateMipmaps=!1,this.renderTargetsVertical.push(u),r=Math.round(r/2),a=Math.round(a/2)}let o=qu;this.highPassUniforms=An.clone(o.uniforms),this.highPassUniforms.luminosityThreshold.value=n,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new Fe({uniforms:this.highPassUniforms,vertexShader:o.vertexShader,fragmentShader:o.fragmentShader}),this.separableBlurMaterials=[];let l=[6,10,14,18,22];r=Math.round(this.resolution.x/2),a=Math.round(this.resolution.y/2);for(let h=0;h<this.nMips;h++)this.separableBlurMaterials.push(this._getSeparableBlurMaterial(l[h])),this.separableBlurMaterials[h].uniforms.invSize.value=new Wt(1/r,1/a),r=Math.round(r/2),a=Math.round(a/2);this.compositeMaterial=this._getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=e,this.compositeMaterial.uniforms.bloomRadius.value=.1;let c=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=c,this.bloomTintColors=[new H(1,1,1),new H(1,1,1),new H(1,1,1),new H(1,1,1),new H(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,this.copyUniforms=An.clone(Ys.uniforms),this.blendMaterial=new Fe({uniforms:this.copyUniforms,vertexShader:Ys.vertexShader,fragmentShader:Ys.fragmentShader,premultipliedAlpha:!0,blending:Di,depthTest:!1,depthWrite:!1,transparent:!0}),this._oldClearColor=new Vt,this._oldClearAlpha=1,this._basic=new Ee,this._fsQuad=new qn(null)}dispose(){for(let t=0;t<this.renderTargetsHorizontal.length;t++)this.renderTargetsHorizontal[t].dispose();for(let t=0;t<this.renderTargetsVertical.length;t++)this.renderTargetsVertical[t].dispose();this.renderTargetBright.dispose();for(let t=0;t<this.separableBlurMaterials.length;t++)this.separableBlurMaterials[t].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this._basic.dispose(),this._fsQuad.dispose()}setSize(t,e){let i=Math.round(t/2),n=Math.round(e/2);this.renderTargetBright.setSize(i,n);for(let r=0;r<this.nMips;r++)this.renderTargetsHorizontal[r].setSize(i,n),this.renderTargetsVertical[r].setSize(i,n),this.separableBlurMaterials[r].uniforms.invSize.value=new Wt(1/i,1/n),i=Math.round(i/2),n=Math.round(n/2)}render(t,e,i,n,r){t.getClearColor(this._oldClearColor),this._oldClearAlpha=t.getClearAlpha();let a=t.autoClear;t.autoClear=!1,t.setClearColor(this.clearColor,0),r&&t.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this._fsQuad.material=this._basic,this._basic.map=i.texture,t.setRenderTarget(null),t.clear(),this._fsQuad.render(t)),this.highPassUniforms.tDiffuse.value=i.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this._fsQuad.material=this.materialHighPassFilter,t.setRenderTarget(this.renderTargetBright),t.clear(),this._fsQuad.render(t);let o=this.renderTargetBright;for(let l=0;l<this.nMips;l++)this._fsQuad.material=this.separableBlurMaterials[l],this.separableBlurMaterials[l].uniforms.colorTexture.value=o.texture,this.separableBlurMaterials[l].uniforms.direction.value=s.BlurDirectionX,t.setRenderTarget(this.renderTargetsHorizontal[l]),t.clear(),this._fsQuad.render(t),this.separableBlurMaterials[l].uniforms.colorTexture.value=this.renderTargetsHorizontal[l].texture,this.separableBlurMaterials[l].uniforms.direction.value=s.BlurDirectionY,t.setRenderTarget(this.renderTargetsVertical[l]),t.clear(),this._fsQuad.render(t),o=this.renderTargetsVertical[l];this._fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,t.setRenderTarget(this.renderTargetsHorizontal[0]),t.clear(),this._fsQuad.render(t),this._fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,r&&t.state.buffers.stencil.setTest(!0),this.renderToScreen?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(i),this._fsQuad.render(t)),t.setClearColor(this._oldClearColor,this._oldClearAlpha),t.autoClear=a}_getSeparableBlurMaterial(t){let e=[],i=t/3;for(let a=0;a<t;a++)e.push(.39894*Math.exp(-.5*a*a/(i*i))/i);let n=[],r=[];for(let a=1;a<t;a+=2){let o=e[a],l=a+1<t?e[a+1]:0,c=o+l;n.push((a*o+(a+1)*l)/c),r.push(c)}return new Fe({defines:{KERNEL_PAIRS:n.length},uniforms:{colorTexture:{value:null},invSize:{value:new Wt(.5,.5)},direction:{value:new Wt(.5,.5)},centerWeight:{value:e[0]},gaussianOffsets:{value:n},gaussianWeights:{value:r}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				#include <common>

				varying vec2 vUv;

				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float centerWeight;
				uniform float gaussianOffsets[KERNEL_PAIRS];
				uniform float gaussianWeights[KERNEL_PAIRS];

				void main() {

					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * centerWeight;

					for ( int i = 0; i < KERNEL_PAIRS; i ++ ) {

						vec2 uvOffset = direction * invSize * gaussianOffsets[ i ];
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += ( sample1 + sample2 ) * gaussianWeights[ i ];

					}

					gl_FragColor = vec4( diffuseSum, 1.0 );

				}`})}_getCompositeMaterial(t){return new Fe({defines:{NUM_MIPS:t},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`

				varying vec2 vUv;

				void main() {

					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

				}`,fragmentShader:`

				varying vec2 vUv;

				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor( const in float factor ) {

					float mirrorFactor = 1.2 - factor;
					return mix( factor, mirrorFactor, bloomRadius );

				}

				void main() {

					// 3.0 for backwards compatibility with previous alpha-based intensity
					vec3 bloom = 3.0 * bloomStrength * (
						lerpBloomFactor( bloomFactors[ 0 ] ) * bloomTintColors[ 0 ] * texture2D( blurTexture1, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 1 ] ) * bloomTintColors[ 1 ] * texture2D( blurTexture2, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 2 ] ) * bloomTintColors[ 2 ] * texture2D( blurTexture3, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 3 ] ) * bloomTintColors[ 3 ] * texture2D( blurTexture4, vUv ).rgb +
						lerpBloomFactor( bloomFactors[ 4 ] ) * bloomTintColors[ 4 ] * texture2D( blurTexture5, vUv ).rgb
					);

					float bloomAlpha = max( bloom.r, max( bloom.g, bloom.b ) );
					gl_FragColor = vec4( bloom, bloomAlpha );

				}`})}};$s.BlurDirectionX=new Wt(1,0);$s.BlurDirectionY=new Wt(0,1);var Yr={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#elif defined( CUSTOM_TONE_MAPPING )

				gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};var ol=class extends Ni{constructor(){super(),this.isOutputPass=!0,this.uniforms=An.clone(Yr.uniforms),this.material=new Fs({name:Yr.name,uniforms:this.uniforms,vertexShader:Yr.vertexShader,fragmentShader:Yr.fragmentShader}),this._fsQuad=new qn(this.material),this._outputColorSpace=null,this._toneMapping=null}render(t,e,i){this.uniforms.tDiffuse.value=i.texture,this.uniforms.toneMappingExposure.value=t.toneMappingExposure,(this._outputColorSpace!==t.outputColorSpace||this._toneMapping!==t.toneMapping)&&(this._outputColorSpace=t.outputColorSpace,this._toneMapping=t.toneMapping,this.material.defines={},pe.getTransfer(this._outputColorSpace)===ve&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===Rr?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===Cr?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===Pr?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===is?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Lr?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===Dr?this.material.defines.NEUTRAL_TONE_MAPPING="":this._toneMapping===Ir&&(this.material.defines.CUSTOM_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(t.setRenderTarget(null),this._fsQuad.render(t)):(t.setRenderTarget(e),this.clear&&t.clear(t.autoClearColor,t.autoClearDepth,t.autoClearStencil),this._fsQuad.render(t))}dispose(){this.material.dispose(),this._fsQuad.dispose()}};function Uc(s,t=!1){let e=s[0].index!==null,i=new Set(Object.keys(s[0].attributes)),n=new Set(Object.keys(s[0].morphAttributes)),r={},a={},o=s[0].morphTargetsRelative,l=new Oe;l.morphTargetsRelative=o;let c=0;for(let h=0;h<s.length;++h){let d=s[h],u=0,f=0;if(e!==(d.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(let p in d.attributes){if(!i.has(p))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have compatible attributes; make sure "'+p+'" attribute exists among all geometries, or in none of them.'),null;r[p]===void 0&&(r[p]=[]),r[p].push(d.attributes[p]),u++}if(u!==i.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of attributes."),null;if(o!==d.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(let p in d.morphAttributes){if(!n.has(p))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+".  .morphAttributes must be consistent throughout all geometries."),null;if(d.morphAttributes[p].length!==s[0].morphAttributes[p].length)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+'. All geometries must have the same number of morph targets for the "'+p+'" morph attribute.'),null;a[p]===void 0&&(a[p]=[]),a[p].push(d.morphAttributes[p]),f++}if(f!==n.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". Make sure all geometries have the same number of morph attributes."),null;if(t){let p;if(e)p=d.index.count;else if(d.attributes.position!==void 0)p=d.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+h+". The geometry must have either an index or a position attribute"),null;l.addGroup(c,p,h),c+=p}}if(e){let h=0,d=[];for(let u=0;u<s.length;++u){let f=s[u].index;for(let p=0;p<f.count;++p)d.push(f.getX(p)+h);h+=s[u].attributes.position.count}l.setIndex(d)}for(let h in r){let d=Xu(r[h]);if(!d)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" attribute."),null;l.setAttribute(h,d)}for(let h in a){let d=a[h][0].length;if(d!==0){l.morphAttributes=l.morphAttributes||{},l.morphAttributes[h]=[];for(let u=0;u<d;++u){let f=[];for(let g=0;g<a[h].length;++g)f.push(a[h][g][u]);let p=Xu(f);if(!p)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+h+" morphAttribute."),null;l.morphAttributes[h].push(p)}}}return l}function Xu(s){let t,e,i,n=-1,r=0;for(let c=0;c<s.length;++c){let h=s[c];if(t===void 0&&(t=h.array.constructor),t!==h.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(e===void 0&&(e=h.itemSize),e!==h.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(i===void 0&&(i=h.normalized),i!==h.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;if(n===-1&&(n=h.gpuType),n!==h.gpuType)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;r+=h.count*e}let a=new t(r),o=new Ae(a,e,i),l=0;for(let c=0;c<s.length;++c){let h=s[c];if(h.isInterleavedBufferAttribute){let d=l/e;for(let u=0,f=h.count;u<f;u++)for(let p=0;p<e;p++){let g=h.getComponent(u,p);o.setComponent(u+d,p,g)}}else a.set(h.array,l);l+=h.count*e}return n!==void 0&&(o.gpuType=n),o}var $r="HYPERCOURT LEAGUE",le={quarterSeconds:120,overtimeSeconds:60,shotClock:14,offReboundShotClock:10,periods:4,maxOvertimes:8},St={halfL:14,halfW:7.5,hoopX:12.425,rimY:3.05,rimR:.2286,rimTube:.022,boardX:12.8,boardW:1.8,boardBottom:2.9,boardTop:3.95,threeR:6.75,cornerZ:6.6,keyHalfW:2.45,ftX:8.2,centerR:1.8,ballR:.121},Qt=[{id:"vipers",city:"BAY CITY",name:"VIPERS",abbr:"BAY",full:"Bay City Vipers",slogan:"STRIKE FAST",style:"RUN & SLAM",primary:"#10e3c4",secondary:"#07202b",accent:"#d8ff3a",ink:"#03141b",light:"#b9fff2",rimColor:"#19ffe0"},{id:"comets",city:"REDLINE",name:"COMETS",abbr:"RED",full:"Redline Comets",slogan:"BURN BRIGHT",style:"SHOOT & SLAM",primary:"#ff4338",secondary:"#2a080d",accent:"#ffd15c",ink:"#fff3dc",light:"#ffd8c8",rimColor:"#ff5a3c"},{id:"krakens",city:"COBALT",name:"KRAKENS",abbr:"COB",full:"Cobalt Krakens",slogan:"OWN THE DEEP",style:"LOCKDOWN CREW",primary:"#2c7dff",secondary:"#07143d",accent:"#9fe9ff",ink:"#eff8ff",light:"#cfe6ff",rimColor:"#49a8ff"},{id:"jackals",city:"SOLAR",name:"JACKALS",abbr:"SOL",full:"Solar Jackals",slogan:"BITE THE DUSK",style:"SNIPE & SWAT",primary:"#a044ff",secondary:"#1b0b30",accent:"#ffd03a",ink:"#fff6d8",light:"#ead4ff",rimColor:"#d27bff"}],Fc=[{id:"jaxx-volt",name:"JAXX VOLT",short:"VOLT",number:7,team:0,tag:"VOLTAGE",pos:"GUARD",height:1.88,weight:84,build:.94,skin:"#c98d63",hair:"mohawk",hairColor:"#d8ff3a",accessory:"headband",accColor:"#d8ff3a",stats:{speed:10,sht:7,tp:8,hnd:9,pwr:4,def:6},dunkStyle:"windmill"},{id:"mako-kane",name:"MAKO KANE",short:"KANE",number:33,team:0,tag:"THE TIDAL WAVE",pos:"FORWARD",height:2.06,weight:112,build:1.22,skin:"#7a4a2e",hair:"flattop",hairColor:"#141017",accessory:"wristband",accColor:"#d8ff3a",stats:{speed:6,sht:6,tp:3,hnd:4,pwr:10,def:8},dunkStyle:"tomahawk"},{id:"rico-blaze",name:"RICO BLAZE",short:"BLAZE",number:10,team:1,tag:"HEATWAVE",pos:"GUARD",height:1.93,weight:90,build:1.03,skin:"#e0a878",hair:"afro",hairColor:"#5a2412",accessory:"headband",accColor:"#fff1d6",stats:{speed:8,sht:9,tp:8,hnd:8,pwr:5,def:5},dunkStyle:"reverse"},{id:"titus-stone",name:"TITUS STONE",short:"STONE",number:50,team:1,tag:"THE MONOLITH",pos:"CENTER",height:2.11,weight:125,build:1.3,skin:"#5d3a24",hair:"bald",hairColor:"#1a1210",accessory:"beard",accColor:"#2a080d",stats:{speed:4,sht:5,tp:2,hnd:3,pwr:10,def:9},dunkStyle:"twohand"},{id:"kai-tide",name:"KAI TIDE",short:"TIDE",number:4,team:2,tag:"THE CURRENT",pos:"GUARD",height:1.85,weight:80,build:.92,skin:"#d9a273",hair:"dreads",hairColor:"#12203d",accessory:"sleeve",accColor:"#9fe9ff",stats:{speed:9,sht:6,tp:6,hnd:10,pwr:3,def:8},dunkStyle:"cradle"},{id:"bruiser-bell",name:"BRUISER BELL",short:"BELL",number:44,team:2,tag:"THE BATTERING RAM",pos:"FORWARD",height:2.03,weight:118,build:1.27,skin:"#8b5a3c",hair:"hightop",hairColor:"#0d1018",accessory:"beard",accColor:"#07143d",stats:{speed:5,sht:5,tp:3,hnd:4,pwr:9,def:9},dunkStyle:"poster"},{id:"ziggy-sable",name:"ZIGGY SABLE",short:"SABLE",number:21,team:3,tag:"THE ECLIPSE",pos:"GUARD",height:1.98,weight:88,build:.98,skin:"#6b4630",hair:"topknot",hairColor:"#17101c",accessory:"headband",accColor:"#ffd03a",stats:{speed:7,sht:8,tp:10,hnd:7,pwr:4,def:6},dunkStyle:"cradle"},{id:"onyx-okafor",name:"ONYX OKAFOR",short:"OKAFOR",number:55,team:3,tag:"THE NIGHT WALL",pos:"CENTER",height:2.08,weight:120,build:1.25,skin:"#3e2a22",hair:"visor",hairColor:"#0b0b10",accessory:"mask",accColor:"#ffd03a",stats:{speed:5,sht:6,tp:2,hnd:3,pwr:9,def:10},dunkStyle:"twohand"}],Yu=[{key:"speed",label:"SPD"},{key:"sht",label:"SHT"},{key:"tp",label:"3PT"},{key:"hnd",label:"HND"},{key:"pwr",label:"PWR"},{key:"def",label:"DEF"}],Oi={rookie:{key:"rookie",name:"ROOKIE",tagline:"WIDE OPEN LOOKS",aiSpeed:.9,reaction:.3,green:.38,contest:.55,steal:.55,block:.45,passIQ:.55,shotIQ:.55,dunkAggro:.75,help:.45},allstar:{key:"allstar",name:"ALL-STAR",tagline:"THE REAL DEAL",aiSpeed:.98,reaction:.17,green:.72,contest:.8,steal:.8,block:.75,passIQ:.8,shotIQ:.8,dunkAggro:1,help:.7},legend:{key:"legend",name:"LEGEND",tagline:"NO MERCY",aiSpeed:1.04,reaction:.09,green:.93,contest:1,steal:1,block:1,passIQ:.96,shotIQ:.95,dunkAggro:1.1,help:.9},showtime:{key:"showtime",name:"SHOWTIME",tagline:"CPU VS CPU",aiSpeed:1.02,reaction:.11,green:.88,contest:.92,steal:.88,block:.85,passIQ:.92,shotIQ:.88,dunkAggro:1.35,help:.8}},$u={tomahawk:"TOMAHAWK JAM",windmill:"WINDMILL SLAM",spin360:"360 CYCLONE",reverse:"REVERSE THUNDER",twohand:"TWO-HAND HAMMER",poster:"POSTERIZER",cradle:"CRADLE ROCKER",oop:"ALLEY-OOP SKY SLAM"},vi={dunk:["BOOM! HE JUST BROKE THE RIM!","GET OUT OF THE WAY!","THAT WAS FILTHY!","SKY HIGH AND SLAMMED!","THE BUILDING JUST SHOOK!"],dunkGeneric:["SLAM!","JAM!","HAMMERED HOME!","DOWN GOES THE RIM!"],three:["FROM DOWNTOWN!","SPLASH FROM THE PARKING LOT!","RAINING THREES!","BANG! FROM DEEP!"],threeFire:["ON FIRE FROM DEEP!","HE CANNOT MISS!","CALL THE FIRE DEPARTMENT!"],block:["REJECTED!","NOT IN MY HOUSE!","GET THAT OUTTA HERE!","SWATTED INTO NEXT WEEK!"],steal:["PICKED HIS POCKET!","HANDS LIKE GLUE!","STOLEN CLEAN!","GIMME THAT!"],shove:["GET OFF ME!","NO FOULS, NO PROBLEM!","BULLDOZED!","CLEAR THE LANE!"],oop:["SKY HIGH ALLEY-OOP!","LOW BRIDGE! LOB AND SLAM!","UP TOP AND THUNDER!","CONNECTED FOR THE JAM!"],goaltend:["GOALTENDING! TWO POINTS!","YOU CANNOT TOUCH THAT!"],fire:["HE IS ON FIRE!","CALL THE FIRE DEPARTMENT!","THE RIM IS MELTING!"],heating:["HEATING UP!","HE FEELS IT NOW!"],buzzer:["BUZZER BEATER!","AT THE HORN!","NO WAY! AT THE BUZZER!"],shotclock:["SHOT CLOCK VIOLATION!","TOO SLOW! SHOT CLOCK!"],stealLane:["PICKED OFF!","INTERCEPTED!","READ LIKE A BOOK!"],tip:["TIP-OFF!","AND THEY ARE UNDERWAY!"]};function ax(s){let t=s.stats;return(t.speed*.9+t.sht*1+t.tp*.95+t.hnd*.85+t.pwr*1.05+t.def*1.1)/5.85}function Zr(s){return Fc.filter(t=>t.team===s)}function Zu(s){let t=Zr(s);return t.reduce((e,i)=>e+ax(i),0)/t.length}var Se=Math.PI*2,ot=(s,t,e)=>s<t?t:s>e?e:s,Kt=(s,t,e)=>s+(t-s)*e;var Rn=(s,t,e,i)=>s+(t-s)*(1-Math.exp(-e*i)),fi=(s,t,e)=>{let i=ot((e-s)/(t-s),0,1);return i*i*(3-2*i)},kc=s=>1-Math.pow(1-ot(s,0,1),3);var Ku=s=>(s=ot(s,0,1),s<.5?2*s*s:1-Math.pow(-2*s+2,2)/2);function Ki(s){let t=s>>>0;return function(){t|=0,t=t+1831565813|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function Ju(s){if(typeof s=="number"&&Number.isFinite(s))return(Math.floor(s)^2654435769)>>>0;let t=String(s??"rimfire"),e=2166136261;for(let i=0;i<t.length;i++)e^=t.charCodeAt(i),e=Math.imul(e,16777619);return e>>>0}function ju(s,t){let e=0;for(let n of t)e+=n.w;let i=s()*e;for(let n of t)if(i-=n.w,i<=0)return n.v;return t[t.length-1].v}function wi(s,t){return t[Math.min(t.length-1,Math.floor(s()*t.length))]}function Qu(s){let t=Math.max(0,s);if(t<10)return"0:0"+t.toFixed(1);let e=Math.floor(t/60),i=Math.floor(t%60);return`${e}:${i<10?"0":""}${i}`}var ll=H,Ai=s=>new Vt(s);function Zs(s,t){let e=document.createElement("canvas");return e.width=s,e.height=t,e}function Ks(s){let t=new vn(s);return t.colorSpace=We,t.anisotropy=8,t}function ox(){let e=Zs(2048,1024),i=e.getContext("2d"),n=Ki(1996),r=E=>(E+14)/28*2048,a=E=>(E+7.5)/15*1024,o=2048/28,l=1024/15;i.fillStyle="#c98a4b",i.fillRect(0,0,2048,1024);let c=46,h=1024/c;for(let E=0;E<c;E++){let _=-n()*260;for(;_<2048;){let S=150+n()*280,L=24+n()*9,I=54+n()*13;i.fillStyle=`hsl(${L} ${56+n()*12}% ${I}%)`,i.fillRect(_,E*h,S+1,h+1);for(let C=0;C<4;C++){i.strokeStyle=`rgba(70,34,10,${.035+n()*.05})`,i.lineWidth=1+n()*1.4;let R=E*h+4+n()*(h-8);i.beginPath(),i.moveTo(_+4,R),i.bezierCurveTo(_+S*.3,R+n()*5-2.5,_+S*.65,R+n()*5-2.5,_+S-4,R+n()*4-2),i.stroke()}i.fillStyle="rgba(48,22,8,0.25)",i.fillRect(_+S-1.5,E*h,2.2,h),_+=S}i.fillStyle="rgba(48,22,8,0.20)",i.fillRect(0,E*h,2048,1.6)}let d=i.createLinearGradient(0,0,2048,1024);d.addColorStop(0,"rgba(255,244,210,0.14)"),d.addColorStop(.45,"rgba(255,255,255,0)"),d.addColorStop(1,"rgba(20,6,60,0.16)"),i.fillStyle=d,i.fillRect(0,0,2048,1024);function u(E,_,S,L,I){i.save(),I&&i.setLineDash(I),S&&(i.shadowColor=S,i.shadowBlur=14),i.strokeStyle=_,i.lineWidth=E,i.lineCap="round",i.beginPath(),L(),i.stroke(),i.restore()}function f(E,_,S,L,I,C){i.ellipse(r(E),a(_),S*o,L*l,0,I,C)}for(let E of[1,-1]){let _=E===1?8.2:-14,S=E===1?14:-8.2,L=r(_),I=r(S)-r(_),C=a(-St.keyHalfW),R=a(St.keyHalfW)-a(-St.keyHalfW),k=i.createLinearGradient(L,0,L+I,0);k.addColorStop(0,"rgba(13,22,74,0.94)"),k.addColorStop(.55,"rgba(21,36,110,0.93)"),k.addColorStop(1,"rgba(10,12,54,0.96)"),i.fillStyle=k,i.fillRect(L,C,I,R),i.save(),i.beginPath(),i.rect(L,C,I,R),i.clip(),i.strokeStyle="rgba(130,230,255,0.05)",i.lineWidth=9;for(let z=L-700;z<L+I+500;z+=46)i.beginPath(),i.moveTo(z,C+R+30),i.lineTo(z+240,C-30),i.stroke();let N=i.createRadialGradient(r(E*St.hoopX),a(0),4,r(E*St.hoopX),a(0),4.2*o);N.addColorStop(0,"rgba(255,160,60,0.22)"),N.addColorStop(1,"rgba(255,160,60,0)"),i.fillStyle=N,i.fillRect(L,C,I,R),i.restore(),u(7,"#f4fff8","#22f5e0",()=>{let z=r(_),q=r(S),rt=a(-St.keyHalfW),$=a(St.keyHalfW);i.moveTo(z,rt),i.lineTo(q,rt),i.lineTo(q,$),i.lineTo(z,$)});for(let z of[-1,1]){let q=z*(St.keyHalfW+.18);for(let rt=1;rt<=4;rt++){let $=E*(St.ftX+rt*.95);Math.abs($)>13.7||u(5,"#ffe66d",null,()=>{i.moveTo(r($),a(z*St.keyHalfW)),i.lineTo(r($),a(q))})}}i.save(),i.beginPath(),E===1?i.rect(r(St.ftX),0,400,1024):i.rect(0,0,r(-St.ftX),1024),i.clip(),u(6,"#f4fff8","#22f5e0",()=>f(E*St.ftX,0,St.centerR,St.centerR,0,Se)),i.restore(),u(6,"rgba(255,235,160,0.85)",null,()=>f(E*St.ftX,0,St.centerR,St.centerR,0,Se),[14,14]);let X=Math.asin(ot(1.25/2,-1,1));i.save(),i.beginPath(),E===1?i.rect(0,0,r(E*St.hoopX),1024):i.rect(r(E*St.hoopX),0,2048-r(E*St.hoopX),1024),i.clip(),u(6,"#ffe66d",null,()=>{i.beginPath();let z=E===1?Math.PI/2:-Math.PI/2,q=E===1?Math.PI*1.5:Math.PI/2;i.ellipse(r(E*St.hoopX),a(0),1.25*o,1.25*l,0,z,q)}),i.restore()}let p=Math.asin(St.cornerZ/St.threeR);for(let E of[1,-1]){let _=E*St.hoopX,S=0,L=E===1?Math.PI-p:-p,I=E===1?Math.PI+p:p;u(8,"#fff9ea","#22f5e0",()=>{i.beginPath(),i.ellipse(r(_),a(S),St.threeR*o,St.threeR*l,0,L,I)});let C=Math.abs(_)-Math.sqrt(St.threeR*St.threeR-St.cornerZ*St.cornerZ);for(let R of[-1,1])u(8,"#fff9ea","#22f5e0",()=>{i.moveTo(r(E*C),a(R*St.cornerZ)),i.lineTo(r(E*13.93),a(R*St.cornerZ))})}u(9,"#fffdf4","#ffe14a",()=>{i.rect(r(-13.94),a(-7.44),r(13.94)-r(-13.94),a(7.44)-a(-7.44))}),u(7,"#fffdf4","#22f5e0",()=>{i.moveTo(r(0),a(-7.44)),i.lineTo(r(0),a(7.44))}),i.save();let g=r(0),m=a(0),x=2.25*o,y=2.25*l,A=i.createRadialGradient(g,m,10,g,m,x);A.addColorStop(0,"rgba(44,30,118,0.96)"),A.addColorStop(.62,"rgba(14,34,96,0.95)"),A.addColorStop(1,"rgba(7,15,52,0.97)"),i.fillStyle=A,i.beginPath(),i.ellipse(g,m,x,y,0,0,Se),i.fill(),i.lineWidth=10,i.strokeStyle="#fffdf4",i.shadowColor="#25ffe3",i.shadowBlur=18,i.beginPath(),i.ellipse(g,m,x,y,0,0,Se),i.stroke(),i.shadowBlur=0,i.lineWidth=4,i.strokeStyle="#ffd84a",i.beginPath(),i.ellipse(g,m,1.96*o,1.96*l,0,0,Se),i.stroke(),i.lineWidth=3,i.strokeStyle="rgba(255,255,255,0.35)",i.beginPath(),i.ellipse(g,m,1.62*o,1.62*l,0,0,Se),i.stroke();for(let E=-1;E<=1;E+=2)i.save(),i.translate(g+E*128,m),i.rotate(E*-.12),i.fillStyle=E<0?"#ff4f9e":"#2cf2e2",i.shadowColor=i.fillStyle,i.shadowBlur=12,i.beginPath(),i.moveTo(-8*E,-56),i.lineTo(18*E,-56),i.lineTo(2*E,-8),i.lineTo(22*E,-8),i.lineTo(-12*E,58),i.lineTo(-1*E,8),i.lineTo(-20*E,8),i.closePath(),i.fill(),i.restore();i.translate(g,m),i.scale(1,l/o),i.rotate(-.055),i.textAlign="center",i.textBaseline="middle",i.font="400 56px Bungee, Impact, sans-serif";let b=i.createLinearGradient(0,-46,0,42);b.addColorStop(0,"#fff7c2"),b.addColorStop(.45,"#ffd43b"),b.addColorStop(.75,"#ff8e2b"),b.addColorStop(1,"#ff3f7d"),i.lineJoin="round",i.lineWidth=14,i.strokeStyle="#120a36",i.strokeText("RIMFIRE",0,-18),i.fillStyle=b,i.fillText("RIMFIRE",0,-18),i.font="700 15px Rajdhani, Arial, sans-serif",i.fillStyle="#bdfbff",i.fillText("H Y P E R C O U R T   L E A G U E",0,36),i.font="700 11px Rajdhani, Arial, sans-serif",i.fillStyle="rgba(255,255,255,0.6)",i.fillText("E S T .   1 9 9 6",0,56);for(let[E,_,S]of[[-122,-94,7],[126,94,6],[-104,96,5],[118,-98,5]]){i.fillStyle="#fff3b0",i.beginPath();for(let L=0;L<8;L++){let I=L/8*Se,C=L%2?S*.42:S;i.lineTo(E+Math.cos(I)*C,_+Math.sin(I)*C)}i.closePath(),i.fill()}i.restore(),i.save(),i.globalAlpha=.32,i.fillStyle="#141a4f",i.font="400 20px Bungee, Impact, sans-serif",i.textAlign="center",i.textBaseline="middle",i.fillText("RIMFIRE",r(-5.2),a(7.12)),i.fillText("RIMFIRE",r(5.2),a(-7.12)),i.fillText("HYPERCOURT LEAGUE",r(5.6),a(7.12)),i.fillText("HYPERCOURT LEAGUE",r(-5.6),a(-7.12)),i.restore();let w=Ks(e);return w.wrapS=w.wrapT=Ii,w.anisotropy=16,w}function lx(){let s=Ki(424242),t=[],e=[],i=0,n=["#f0c39a","#d9a273","#b97b4e","#8a5735","#68412a","#f5d3b3","#a2693f"],r=["#20140e","#3a2214","#0e0d12","#6a3a1e","#d7b56a","#2b2b35"],a=["#ffd23f","#ff4fa6","#22e6d2","#f4efff","#ff8a3c","#8a5cff","#67d9ff","#ff6a5c"];function o(p,g,m,x,y,A,b,w,E,_,S=0){let L=new Yt(p,g,m).toNonIndexed();S&&L.rotateY(S),L.translate(x,y,A);let I=L.attributes.position.count,C=Ai(b),R=new Float32Array(I*3),k=new Float32Array(I),N=new Float32Array(I),X=new Float32Array(I);for(let z=0;z<I;z++)R[z*3]=C.r,R[z*3+1]=C.g,R[z*3+2]=C.b,k[z]=E,N[z]=_,X[z]=w>=0?w:4;L.setAttribute("color",new Ae(R,3)),L.setAttribute("aPhase",new Ae(k,1)),L.setAttribute("aAmp",new Ae(N,1)),L.setAttribute("aKind",new Ae(X,1)),L.deleteAttribute("uv"),t.push(L)}function l(p,g,m,x,y){let A=s()*Se,b=.45+s()*.75+(y||0)*.15,w=s()<.42?0:s()<.72?1:2,E=-1,_="#ffd23f";w===0?E=s()<.22?1:0:w===1?E=s()<.22?3:2:_=a[Math.floor(s()*a.length)];let S=n[Math.floor(s()*n.length)],L=r[Math.floor(s()*r.length)],I=s()<.34,C=I&&s()<.62,R=I&&!C,k=s()<.5?1:-1,N=.86+s()*.2;function X(z,q,rt,$,et,Z,Tt,It){let K=Math.cos(x),pt=Math.sin(x),yt=p+$*K+Z*pt,Et=m-$*pt+Z*K;o(z,q,rt,yt,g+et,Et,Tt,It,A,b,x)}X(.42,.56,.26,0,.34+(N-.86)*.2,0,_,E),C?(X(.1,.52,.1,-.28,.82,.02,S,-1),X(.1,.52,.1,.28,.82,.02,S,-1)):R?(X(.1,.52,.1,k*.28,.82,.02,S,-1),X(.1,.42,.1,-k*.26,.36,.02,S,-1)):(X(.1,.44,.1,-.27,.38,.02,S,-1),X(.1,.44,.1,.27,.38,.02,S,-1)),X(.22,.22,.22,0,.76,0,S,-1),s()<.72&&X(.235,.085,.235,0,.885,-.01,L,-1),s()<.045&&X(.46,.34,.04,k*.3,1.12,.05,w===1?"#ffd23f":"#ffffff",-1),s()<.08&&e.push([p+(s()-.5)*.2,g+.95+s()*.55,m+.1,s()*Se])}let c=13,h=47;for(let p=0;p<c;p++){let g=.52+p*.37,m=9.75+p*.75;for(let x=0;x<h;x++){if(s()<.045)continue;let y=-16.4+x*.7+(s()-.5)*.12;l(y,g,m+(s()-.5)*.14,Math.PI+(s()-.5)*.3,p/c)}}let d=10,u=45;for(let p=0;p<d;p++){let g=.5+p*.37,m=-10.1-p*.76;for(let x=0;x<u;x++){if(s()<.12)continue;let y=-16+x*.72+(s()-.5)*.12;l(y,g,m+(s()-.5)*.14,(s()-.5)*.3,p/d)}}for(let p of[-1,1])for(let g=0;g<8;g++){let m=.48+g*.36,x=p*(16.2+g*.76);for(let y=0;y<19;y++){if(s()<.12)continue;let A=-6.5+y*.72+(s()-.5)*.12;l(x+(s()-.5)*.14,m,A,-p*Math.PI/2+(s()-.5)*.3,g/8)}}let f=Uc(t,!1);return t.forEach(p=>p.dispose()),{geometry:f,flashPositions:e}}var cl=class{constructor(t){this.scene=t,this.time=0,this.hype=.25,this.hypeTarget=.25,this.homeIdx=0,this.awayIdx=1,this.rng=Ki(777),this.buildSky(),this.buildCity(),this.buildFloor(),this.buildStandsAndCrowd(),this.buildStructure(),this.buildSigns(),this.buildHoops(),this.buildLights(),this.buildAtmosphere(),this.setTeams(0,1)}buildSky(){let t=new ze(190,32,18),e=new Fe({side:ai,depthWrite:!1,fog:!1,uniforms:{uTop:{value:Ai("#050218")},uMid:{value:Ai("#2a0a63")},uHorizon:{value:Ai("#ff3f7a")},uGlow:{value:Ai("#ff9a3c")},uSunDir:{value:new ll(.1,.08,-1).normalize()}},vertexShader:"varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",fragmentShader:`
        varying vec3 vDir; uniform vec3 uTop,uMid,uHorizon,uGlow,uSunDir;
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -0.2, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.24, h));
          col = mix(col, uTop, smoothstep(0.16, 0.72, h));
          float s = max(dot(d, uSunDir), 0.0);
          col += uGlow * pow(s, 18.0) * 0.85;
          col += uGlow * pow(s, 110.0) * 1.6;
          col += vec3(1.0,0.82,0.55) * pow(s, 600.0) * 2.2;
          // faint bands
          col += 0.024 * sin(h * 85.0) * vec3(0.8,0.5,1.0) * smoothstep(0.05, 0.4, h);
          gl_FragColor = vec4(col, 1.0);
        }`}),i=new kt(t,e);i.name="sky",this.sky=i,this.scene.add(i);let n=380,r=new Float32Array(n*3),a=Ki(99);for(let l=0;l<n;l++){let c=a()*Se,h=.2+a()*1.25,d=165;r[l*3]=Math.cos(h)*Math.cos(c)*d,r[l*3+1]=Math.sin(h)*d,r[l*3+2]=Math.cos(h)*Math.sin(c)*d}let o=new Oe;o.setAttribute("position",new Ae(r,3)),this.stars=new yn(o,new Us({color:13620991,size:1.1,sizeAttenuation:!1,transparent:!0,opacity:.85,fog:!1,depthWrite:!1})),this.scene.add(this.stars)}buildCity(){function t(r,a){let o=Zs(128,256),l=o.getContext("2d"),c=Ki(r);l.fillStyle="#0a0826",l.fillRect(0,0,128,256);let h=6,d=13;for(let u=0;u<d;u++)for(let f=0;f<h;f++){if(c()<.42)continue;let p=["#ffd67a","#ffb347","#7ff5ff","#ff6fb5","#fff3d6","#ff9a5c"];l.fillStyle=p[Math.floor(c()*p.length)],l.globalAlpha=.45+c()*.55,l.fillRect(8+f*19,12+u*18,10,10)}return l.globalAlpha=1,Ks(o)}let e=[t(11),t(22),t(33)],i=Ki(404),n=new Pe;this.city=n,this.cityLights=[];for(let r=0;r<26;r++){let a=3.2+i()*4.8,o=8+i()*22,l=3+i()*4,c=-62+r*4.8+(i()-.5)*3.2,h=-27-i()*18,d=new Ee({map:e[r%3],color:10130632,fog:!0}),u=new kt(new Yt(a,o,l),d);if(u.position.set(c,o/2-.5,h),n.add(u),i()<.55){let f=new kt(new Yt(.12,2+i()*4,.12),new Ee({color:1709376}));f.position.set(c+(i()-.5)*a*.5,o+1,h),n.add(f);let p=new kt(new ze(.12,6,4),new Ee({color:16724821,toneMapped:!1}));p.position.copy(f.position),p.position.y+=1.6+i()*1.6,n.add(p),this.cityLights.push(p)}if(i()<.4){let f=[16727966,2290402,16765503,10639871][Math.floor(i()*4)],p=new kt(new Yt(a*.86,.14,.1),new Ee({color:f,toneMapped:!1}));p.position.set(c,o-.45,h+l/2+.06),n.add(p)}}for(let r of[-1,1])for(let a=0;a<4;a++){let o=4+i()*3,l=9+i()*13,c=new kt(new Yt(o,l,o),new Ee({map:e[a%3],color:8486062}));c.position.set(r*(34+i()*14),l/2,-18-a*7),n.add(c)}this.scene.add(n)}buildFloor(){let t=ox();this.courtTex=t;let e=new ke({map:t,roughness:.4,metalness:.06}),i=new kt(new ri(28,15),e);i.rotation.x=-Math.PI/2,i.position.y=0,i.receiveShadow=!0,this.court=i,this.scene.add(i);let n=new ke({color:1182512,roughness:.52,metalness:.25}),r=new kt(new ri(60,44),n);r.rotation.x=-Math.PI/2,r.position.y=-.045,r.receiveShadow=!0,this.scene.add(r);let a=(o,l,c,h,d=0)=>{let u=new kt(new Yt(o,.035,.09),new Ee({color:h,toneMapped:!1}));return u.position.set(l,.015,c),u.rotation.y=d,this.scene.add(u),u};a(29.2,0,7.78,16727966),a(29.2,0,-7.78,2290402),a(16.2,14.28,0,16765503,Math.PI/2),a(16.2,-14.28,0,9067775,Math.PI/2)}buildStandsAndCrowd(){let t=new ke({color:1183021,roughness:.8,metalness:.15}),e=[],i=(f,p,g,m,x,y)=>{let A=new Yt(f,p,g);A.translate(m,x,y),e.push(A)};for(let f=0;f<13;f++){let p=.16+f*.37,g=9.45+f*.75;i(35,p+.45,.75,0,(p-.45)/2,g+.1)}for(let f=0;f<10;f++){let p=.14+f*.37,g=-9.8-f*.76;i(34,p+.45,.76,0,(p-.45)/2,g-.1)}for(let f of[-1,1])for(let p=0;p<8;p++){let g=.12+p*.36,m=f*(15.95+p*.76);i(.76,g+.45,15.5,m+f*.05,(g-.45)/2,0)}let n=new kt(Uc(e,!1),t);n.receiveShadow=!1,this.scene.add(n);for(let f=0;f<13;f+=2){let p=.18+f*.37,g=9.08+f*.75,m=new kt(new Yt(34.4,.035,.04),new Ee({color:f%4===0?16727966:2849791,toneMapped:!1}));m.position.set(0,p,g),this.scene.add(m)}let{geometry:r,flashPositions:a}=lx();this.crowdUniforms={uTime:{value:0},uHype:{value:.25},uHomeA:{value:Ai(Qt[0].primary)},uHomeB:{value:Ai(Qt[0].accent)},uAwayA:{value:Ai(Qt[1].primary)},uAwayB:{value:Ai(Qt[1].accent)},uFogColor:{value:Ai("#170a36")},uFogDensity:{value:.004}};let o=new Fe({uniforms:this.crowdUniforms,vertexShader:`
        attribute float aPhase; attribute float aAmp; attribute float aKind; attribute vec3 color;
        uniform float uTime, uHype;
        uniform vec3 uHomeA, uHomeB, uAwayA, uAwayB;
        varying vec3 vColor; varying float vFogDepth;
        void main(){
          vec3 p = position;
          float bob = sin(uTime * (2.4 + aAmp * 2.2) + aPhase) * (0.025 + uHype * 0.30 * aAmp);
          p.y += max(bob, -0.035);
          p.x += sin(uTime * 1.7 + aPhase * 1.7) * 0.045 * uHype * aAmp;
          vec3 base = color;
          if (aKind < 0.5) base = uHomeA;
          else if (aKind < 1.5) base = uHomeB;
          else if (aKind < 2.5) base = uAwayA;
          else if (aKind < 3.5) base = uAwayB;
          vec3 n = normalize(normal);
          float lit = 0.52 + 0.48 * max(dot(n, normalize(vec3(0.15, 0.82, 0.55))), 0.0);
          lit += 0.16 * max(dot(n, normalize(vec3(-0.6, 0.4, -0.4))), 0.0);
          vColor = base * lit * (0.82 + 0.30 * uHype);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vFogDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,fragmentShader:`
        varying vec3 vColor; varying float vFogDepth;
        uniform vec3 uFogColor; uniform float uFogDensity;
        void main(){
          float f = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          gl_FragColor = vec4(mix(vColor, uFogColor, clamp(f, 0.0, 0.7)), 1.0);
        }`});this.crowd=new kt(r,o),this.crowd.frustumCulled=!1,this.scene.add(this.crowd);let l=a.length,c=new Float32Array(l*3),h=new Float32Array(l);a.forEach((f,p)=>{c[p*3]=f[0],c[p*3+1]=f[1],c[p*3+2]=f[2],h[p]=f[3]});let d=new Oe;d.setAttribute("position",new Ae(c,3)),d.setAttribute("aPhase",new Ae(h,1));let u=new Fe({transparent:!0,depthWrite:!1,blending:Di,fog:!1,uniforms:{uTime:{value:0},uHype:{value:.25},uPixel:{value:1}},vertexShader:`attribute float aPhase; uniform float uTime,uHype,uPixel; varying float vB;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
          float cyc = fract(uTime * (0.55 + 0.35 * fract(aPhase * 3.1)) + aPhase * 5.3);
          float blink = smoothstep(0.0, 0.025, cyc) * (1.0 - smoothstep(0.025, 0.085, cyc));
          float gate = step(1.0 - (0.16 + 0.45 * uHype), fract(aPhase * 17.77 + floor(uTime * 2.0) * 0.371));
          vB = blink * gate * (0.7 + 0.6 * uHype);
          gl_PointSize = uPixel * (14.0 + 10.0 * fract(aPhase * 7.1)) * (14.0 / max(1.0, -mv.z)) * 1.7;
        }`,fragmentShader:"varying float vB; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(1.0,0.97,0.9) * a * vB * 2.2, a * vB); }"});this.flashes=new yn(d,u),this.flashes.frustumCulled=!1,this.scene.add(this.flashes)}buildStructure(){let t=new ke({color:1512494,roughness:.5,metalness:.65}),e=new ke({color:723232,roughness:.7,metalness:.3}),i=new Pe;this.scene.add(i);let n=-8.6,r=9.9;for(let u of[-.22,.22]){let f=new kt(new Yt(28,.1,.12),t);f.position.set(0,r+u,n),i.add(f)}for(let u=-13.5;u<=13.6;u+=1){let f=new kt(new Yt(.05,.66,.06),t);f.position.set(u,r,n),f.rotation.z=Math.round(u)%2===0?.62:-.62,i.add(f)}let a=new Ee({color:16774358,toneMapped:!1}),o=[-11.2,-6.4,-1.6,3.2,8,12.4];this.lamps=[],o.forEach((u,f)=>{let p=new kt(new Yt(1.1,.36,.62),e);p.position.set(u,r-.46,n+.16),p.rotation.x=.42,i.add(p);let g=new kt(new Yt(.92,.28,.04),new Ee({color:f%2?16771256:16767474,toneMapped:!1}));g.position.set(u,r-.51,n+.45),g.rotation.x=.42,i.add(g),this.lamps.push(g)});for(let u of[-1,1]){let f=new Pe;for(let m of[-.22,.22]){let x=new kt(new Yt(.12,12.5,.12),t);x.position.set(u*16.9+m,6.25,-8.9),f.add(x)}for(let m=.6;m<12.4;m+=1.15){let x=new kt(new Yt(.56,.06,.06),t);x.position.set(u*16.9,m,-8.9),x.rotation.z=Math.round(m)%2===0?.5:-.5,f.add(x)}let p=new kt(new Yt(.95,1.15,.45),e);p.position.set(u*16.5,11.4,-8.6),p.rotation.y=u*.45,f.add(p);let g=new kt(new Yt(.78,.9,.05),new Ee({color:u<0?16743377:8058367,toneMapped:!1}));g.position.set(u*16.35,11.4,-8.34),g.rotation.y=u*.45,f.add(g),i.add(f)}this.beams=[];let l=[{x:-9.5,z:-5.8,tx:-5,color:16736192,op:.055},{x:-1.6,z:-6.3,tx:-1,color:16769704,op:.042},{x:6.2,z:-6,tx:4.5,color:6550271,op:.055},{x:11.6,z:-5.8,tx:7,color:16765546,op:.04}];for(let u of l){let p=new Mn(3.4,12.5,28,1,!0);p.translate(0,-12.5/2,0);let g=new Ee({color:u.color,transparent:!0,opacity:u.op,blending:Di,depthWrite:!1,side:yi,fog:!1,toneMapped:!1}),m=new kt(p,g);m.position.set(u.x,10.4,u.z),m.lookAt(u.tx,0,0),m.rotateX(-Math.PI/2);let x=new ll(u.tx-u.x,-10.4,0-u.z).normalize();m.quaternion.setFromUnitVectors(new ll(0,-1,0),x),m.userData={baseOp:u.op,phase:this.rng()*Se,x:u.x,tx:u.tx,z:u.z},this.beams.push(m),this.scene.add(m)}let c=new Pe;this.ribbonCanvas=Zs(2048,128),this.ribbonTex=Ks(this.ribbonCanvas),this.ribbonTex.wrapS=As,this.ribbonTex.wrapT=Ii,this.ribbonTex.repeat.set(2,1);let h=new Ee({map:this.ribbonTex,toneMapped:!1,color:new Vt(1.45,1.45,1.45),fog:!1}),d=new ke({color:526104,roughness:.6,metalness:.4});for(let[u,f]of[[8.22,Math.PI],[-8.22,0]]){let p=new kt(new Yt(25.2,.92,.16),d);p.position.set(0,.52,u+(f===0?-.09:.09)),c.add(p);let g=new kt(new ri(24.8,.72),h);g.position.set(0,.52,u+0),g.rotation.y=f,g.rotation.y=f===Math.PI?0:Math.PI,g.position.z=u+(f===Math.PI?.005:-.005),c.add(g)}this.ribbon=c,this.scene.add(c),this.redrawRibbon()}redrawRibbon(){let t=this.ribbonCanvas.getContext("2d"),e=2048,i=128,n=Qt[this.homeIdx],r=Qt[this.awayIdx];t.clearRect(0,0,e,i);let a=t.createLinearGradient(0,0,e,0);a.addColorStop(0,"#160a3c"),a.addColorStop(.5,"#2a0f56"),a.addColorStop(1,"#160a3c"),t.fillStyle=a,t.fillRect(0,0,e,i),t.fillStyle="#ff3f9e",t.fillRect(0,0,e,5),t.fillStyle="#22f2e2",t.fillRect(0,i-5,e,5);let o=[["RIMFIRE","#ffe14a"],["\u2605","#ff5fb0"],[$r,"#7ff5ff"],["\u2605","#ff5fb0"],[`${n.city} ${n.name}`,n.primary],["VS","#ffffff"],[`${r.city} ${r.name}`,r.primary],["\u2605","#ff5fb0"],["NO FOULS","#ffe14a"],["\u2605","#ff5fb0"],["BRING THE HOUSE","#7ff5ff"],["\u2605","#ff5fb0"]],l=20;for(let[c,h]of o){t.font=c==="\u2605"?"400 52px Bungee, sans-serif":"400 54px Bungee, sans-serif";let d=t.measureText(c).width;if(t.textBaseline="middle",t.shadowColor=h,t.shadowBlur=12,t.fillStyle=h,t.fillText(c,l,i/2+4),t.shadowBlur=0,l+=d+44,l>e-120)break}this.ribbonTex.needsUpdate=!0}buildSigns(){let t=Zs(1536,384),e=t.getContext("2d");e.clearRect(0,0,1536,384),e.save(),e.translate(768,170),e.transform(1,0,-.08,1,0,0),e.textAlign="center",e.textBaseline="middle",e.font="400 196px Bungee, Impact, sans-serif",e.lineJoin="round",e.lineWidth=30,e.strokeStyle="#12062e",e.strokeText("RIMFIRE",0,0),e.lineWidth=12,e.strokeStyle="#ff3f9e",e.shadowColor="#ff3f9e",e.shadowBlur=28,e.strokeText("RIMFIRE",0,0),e.shadowBlur=0;let i=e.createLinearGradient(0,-110,0,110);i.addColorStop(0,"#ffffff"),i.addColorStop(.28,"#fff07a"),i.addColorStop(.58,"#ffb02e"),i.addColorStop(.82,"#ff4d4d"),i.addColorStop(1,"#ff2f8e"),e.fillStyle=i,e.fillText("RIMFIRE",0,0),e.globalAlpha=.35,e.fillStyle="#ffffff",e.fillText("RIMFIRE",0,-6),e.globalAlpha=1,e.font="700 42px Rajdhani, Arial, sans-serif",e.fillStyle="#9ff7ff",e.shadowColor="#22f2e2",e.shadowBlur=16,e.fillText("\u2605  H Y P E R C O U R T   L E A G U E  \u2605",0,148),e.restore();let n=Ks(t),r=new Ee({map:n,transparent:!0,toneMapped:!1,fog:!1,depthWrite:!1}),a=new kt(new ri(13.2,3.3),r);a.position.set(0,8.75,-17.9),this.scene.add(a),this.bigSign=a;let o=new ke({color:722976,roughness:.6,metalness:.5}),l=new kt(new Yt(13.7,3.75,.18),o);l.position.set(0,8.75,-18.06),this.scene.add(l),this.bulbs=[];let c=new ze(.09,8,6);for(let h=0;h<26;h++){let u=-6.75+h/25*13.5;for(let f of[6.93,10.57]){let p=new kt(c,new Ee({color:16765503,toneMapped:!1}));p.position.set(u,f,-18),this.scene.add(p),this.bulbs.push({m:p,phase:h*.42+(f>8?1.2:0)})}}this.sidePanels=[];for(let h of[-1,1]){let d=Zs(768,160),u=Ks(d),f=new Ee({map:u,transparent:!0,toneMapped:!1,fog:!1,depthWrite:!1}),p=new kt(new ri(6.2,1.3),f);p.position.set(h*10.6,8,-17.65),p.rotation.z=h*-.035,this.scene.add(p);let g=new kt(new Yt(6.5,1.58,.16),o);g.position.set(h*10.6,8,-17.82),g.rotation.z=h*-.035,this.scene.add(g),this.sidePanels.push({panel:p,canvas:d,tex:u,sx:h})}}redrawSidePanels(){for(let t of this.sidePanels){let e=Qt[t.sx<0?this.homeIdx:this.awayIdx],i=t.canvas.getContext("2d");i.clearRect(0,0,768,160),i.fillStyle="rgba(8,5,26,0.92)",i.fillRect(0,0,768,160),i.fillStyle=e.primary,i.fillRect(0,0,18,160),i.fillRect(750,0,18,160),i.textAlign="center",i.textBaseline="middle",i.font="400 50px Bungee, Impact, sans-serif",i.fillStyle=e.primary,i.shadowColor=e.primary,i.shadowBlur=16,i.fillText(e.city,384,54),i.fillStyle="#fff8e6",i.fillText(e.name,384,112),i.shadowBlur=0,t.tex.needsUpdate=!0}}buildHoops(){this.hoops={left:this.buildHoop(-1),right:this.buildHoop(1)}}buildHoop(t){let e=new Pe,i=t*St.hoopX,n=t*St.boardX,r=Ai(Qt[0].rimColor),a=new Mr({color:12577535,transparent:!0,opacity:.24,roughness:.06,metalness:0,clearcoat:1,clearcoatRoughness:.05,side:yi,depthWrite:!1}),o=new kt(new Yt(.055,St.boardTop-St.boardBottom,St.boardW),a);o.position.set(n,(St.boardTop+St.boardBottom)/2,0),e.add(o);let l=new Ee({color:new Vt(1.6,1.6,1.6),toneMapped:!1}),c=.055,h=n-t*.045,d=St.boardTop,u=St.boardBottom;for(let[ct,J]of[[d,c],[u,c]]){let Dt=new kt(new Yt(.035,J,St.boardW+.06),l);Dt.position.set(h,ct,0),e.add(Dt)}for(let ct of[-St.boardW/2,St.boardW/2]){let J=new kt(new Yt(.035,St.boardTop-St.boardBottom+c,c),l);J.position.set(h,(d+u)/2,ct),e.add(J)}let f=3.06,p=3.52,g=.3;for(let ct of[f,p]){let J=new kt(new Yt(.03,.05,g*2),l);J.position.set(h-t*.004,ct,0),e.add(J)}for(let ct of[-g,g]){let J=new kt(new Yt(.03,p-f+.05,.05),l);J.position.set(h-t*.004,(f+p)/2,ct),e.add(J)}let m=new ke({color:2757128,roughness:.34,metalness:.7,emissive:r,emissiveIntensity:2.4}),x=new ll(i,St.rimY,0),y=new kt(new _i(St.rimR,St.rimTube,12,40),m);y.rotation.x=Math.PI/2,y.position.copy(x),e.add(y);let A=new kt(new Yt(Math.abs(n-i)-St.rimR,.09,.16),new ke({color:1841208,roughness:.4,metalness:.8}));A.position.set((i+n)/2,St.rimY-.01,0),e.add(A);let b=12,w=6,E=[],_=[];for(let ct=0;ct<w;ct++){let J=ct/(w-1),Dt=St.rimR*(1-.34*Math.sin(J*Math.PI*.5)),wt=St.rimY-.015-J*.45;for(let Jt=0;Jt<b;Jt++){let ce=(Jt+ct%2*.5)/b*Se;_.push({x:i+Math.cos(ce)*Dt,y:wt,z:Math.sin(ce)*Dt,l:ct,a:ce})}}for(let ct=0;ct<w-1;ct++)for(let J=0;J<b;J++){let Dt=_[ct*b+J],wt=_[(ct+1)*b+J],Jt=_[(ct+1)*b+(J-1+b)%b];E.push([Dt,wt],[Dt,Jt])}let S=new Float32Array(E.length*2*3),L=new Oe;L.setAttribute("position",new Ae(S,3));let I=new Os({color:16777215,transparent:!0,opacity:.92}),C=new _r(L,I);C.frustumCulled=!1,e.add(C);let R=new ke({color:1512495,roughness:.45,metalness:.7}),k=t*15.25,N=new kt(new Yt(.34,3.5,.44),R);N.position.set(k,1.75,0),e.add(N);let X=Math.abs(n-k)+.5,z=new kt(new Yt(X,.2,.26),R);z.position.set((k+n)/2,3.72,0),e.add(z);let q=new kt(new Yt(X*.86,.1,.16),R);q.position.set((k+n)/2,3.36,0),q.rotation.z=t*.26,e.add(q);let rt=new ke({color:2102848,roughness:.7}),$=new kt(new Yt(1.15,1.7,1),rt);$.position.set(k,.85,0),e.add($);let et=new ke({color:r,emissive:r,emissiveIntensity:.8,roughness:.5}),Z=new kt(new Yt(1.18,.22,1.03),et);Z.position.set(k,1.18,0),e.add(Z);let Tt=Zs(256,128),It=Ks(Tt),K=new Ee({map:It,toneMapped:!1,fog:!1}),pt=new kt(new ri(1,.5),K);pt.position.set(n,4.42,.26),e.add(pt);let yt=new kt(new Yt(1.16,.64,.26),new ke({color:460314,roughness:.5}));yt.position.set(n,4.42,.12),e.add(yt);let Et=new kt(new Yt(.08,.64,.08),R);return Et.position.set(n,4.02,.05),e.add(Et),this.scene.add(e),{dir:t,group:e,rim:y,rimMat:m,rimBase:x,net:C,netGeo:L,segs:E,netPos:S,netKick:0,netT:0,boardGlass:o,padStripeMat:et,shotClock:{canvas:Tt,tex:It,last:null},shake:0,shakeT:0}}drawShotClock(t,e,i,n){let r=`${Math.ceil(e)}|${i?1:0}|${n}`;if(t.shotClock.last===r)return;t.shotClock.last=r;let a=t.shotClock.canvas.getContext("2d");a.fillStyle="#06051a",a.fillRect(0,0,256,128),a.strokeStyle="#2a2458",a.lineWidth=8,a.strokeRect(4,4,248,120),a.textAlign="center",a.textBaseline="middle",a.font="700 98px Rajdhani, Arial, sans-serif",a.shadowColor=i?"#ff3030":"#ff8a2a",a.shadowBlur=22,a.fillStyle=i?"#ff3b3b":"#ffb13b";let o=Math.max(0,Math.ceil(e));a.fillText(String(o).padStart(2,"0"),128,68),a.shadowBlur=0,t.shotClock.tex.needsUpdate=!0}kickNet(t,e=1,i=0){let n=this.hoops[t];n&&(n.netKick=Math.max(n.netKick,e),n.netT=0)}shakeHoop(t,e=1){let i=this.hoops[t];i&&(i.shake=Math.max(i.shake,e),i.shakeT=0)}buildLights(){let t=new Tr(10984703,2889784,1.25);this.scene.add(t);let e=new zs(16773596,2.35);e.position.set(7,19,13),e.target.position.set(0,0,0),e.castShadow=!0,e.shadow.mapSize.set(2048,2048),e.shadow.camera.left=-16,e.shadow.camera.right=16,e.shadow.camera.top=13,e.shadow.camera.bottom=-11,e.shadow.camera.near=2,e.shadow.camera.far=48,e.shadow.bias=-5e-4,e.shadow.normalBias=.02,this.scene.add(e),this.scene.add(e.target),this.keyLight=e;let i=new zs(8379647,.55);i.position.set(-10,8,6),this.scene.add(i),this.hoopLights=[];for(let r of[-1,1]){let a=new Bs(r<0?16732070:2618080,60,22,1.8);a.position.set(r*10.5,5.2,2.5),this.scene.add(a),this.hoopLights.push(a)}let n=new Bs(16757596,55,30,1.7);n.position.set(0,8.5,-9.5),this.scene.add(n),this.backLight=n}buildAtmosphere(){let e=new Float32Array(540),i=new Float32Array(180),n=Ki(555);for(let o=0;o<180;o++)e[o*3]=(n()-.5)*34,e[o*3+1]=1+n()*10,e[o*3+2]=(n()-.5)*20,i[o]=n();let r=new Oe;r.setAttribute("position",new Ae(e,3)),r.setAttribute("aSeed",new Ae(i,1));let a=new Fe({transparent:!0,depthWrite:!1,blending:Di,fog:!1,uniforms:{uTime:{value:0},uHype:{value:.3}},vertexShader:`attribute float aSeed; uniform float uTime,uHype; varying float vA;
        void main(){ vec3 p = position; p.x += sin(uTime*0.22 + aSeed*12.0)*0.9; p.y += sin(uTime*0.35 + aSeed*7.0)*0.5; p.z += cos(uTime*0.18 + aSeed*9.0)*0.7;
          vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv; vA = 0.22 + 0.3*aSeed + 0.3*uHype;
          gl_PointSize = (2.0 + aSeed*3.2) * (16.0 / max(1.0,-mv.z)) * 9.0; }`,fragmentShader:"varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(1.0,0.85,0.75)*a*vA, a*vA*0.7); }"});this.dust=new yn(r,a),this.dust.frustumCulled=!1,this.scene.add(this.dust)}setTeams(t,e){this.homeIdx=t,this.awayIdx=e;let i=Qt[t],n=Qt[e];this.crowdUniforms.uHomeA.value.set(i.primary),this.crowdUniforms.uHomeB.value.set(i.accent),this.crowdUniforms.uAwayA.value.set(n.primary),this.crowdUniforms.uAwayB.value.set(n.accent),this.setHoopColors("left",i.rimColor,i.primary),this.setHoopColors("right",n.rimColor,n.primary),this.hoopLights&&(this.hoopLights[0].color.set(i.primary),this.hoopLights[1].color.set(n.primary)),this.redrawRibbon(),this.redrawSidePanels()}setHoopColors(t,e,i){let n=this.hoops?.[t];n&&(n.rimColor=Ai(e),n.padColor=Ai(i),n.rimMat.emissive.copy(n.rimColor),n.padStripeMat.color.copy(n.padColor),n.padStripeMat.emissive.copy(n.padColor),n.shotClock.last=null)}update(t,e,i={}){this.time=e;let n=i.hype??.3;this.hypeTarget=n,this.hype=Rn(this.hype,n,2.6,t),this.crowdUniforms.uTime.value=e,this.crowdUniforms.uHype.value=this.hype,this.flashes&&(this.flashes.material.uniforms.uTime.value=e,this.flashes.material.uniforms.uHype.value=this.hype),this.dust&&(this.dust.material.uniforms.uTime.value=e,this.dust.material.uniforms.uHype.value=this.hype),this.stars.rotation.y=e*.003,this.ribbonTex.offset.x=(this.ribbonTex.offset.x+t*.018)%1;for(let o of this.bulbs){let l=Math.sin(e*4.2+o.phase)>-.25;o.m.visible=l,o.m.scale.setScalar(l?1:.001)}for(let o=0;o<this.cityLights.length;o++){let l=this.cityLights[o];l.visible=Math.sin(e*2.2+o*1.7)>.2}for(let o of this.beams)o.material.opacity=o.userData.baseOp*(.75+.35*Math.sin(e*.7+o.userData.phase))*(.8+this.hype*.6),o.rotation.y=e*.045*(o.userData.x>0?1:-1);let r=i.shotClock??14,a=r<=5;for(let o of["left","right"]){let l=this.hoops[o],c=0,h=0,d=0;if(l.shake>.01){l.shakeT+=t;let m=l.shake*Math.exp(-l.shakeT*7.5);h=Math.sin(l.shakeT*46)*.045*m,c=Math.sin(l.shakeT*37+.6)*.05*m,d=Math.sin(l.shakeT*53)*.03*m,m<.02&&(l.shake=0)}l.rim.position.set(l.rimBase.x+c*.4,l.rimBase.y+h,l.rimBase.z+d*.4);let u=a?.6+.5*Math.sin(e*11):0;a?(l.rimMat.emissive.copy(l.rimColor).lerp(Ai("#ff2a2a"),.72+.22*Math.sin(e*11)),l.rimMat.emissiveIntensity=2.4+u*1.4):(l.rimMat.emissive.copy(l.rimColor),l.rimMat.emissiveIntensity=2.35+.25*Math.sin(e*2.4+(o==="left"?0:1.6))),l.netT+=t,l.netKick*=Math.exp(-2.7*t);let f=l.netKick,p=l.netPos,g=0;for(let m=0;m<l.segs.length;m++)for(let x=0;x<2;x++){let y=l.segs[m][x],A=y.l/5,b=Math.sin(e*1.8+y.a*2+y.l*.8)*.006,w=f*Math.sin(y.l*1.25-l.netT*15)*.055*(.25+A),E=f*Math.sin(A*Math.PI)*.11,_=Math.cos(y.a)*(E+w),S=Math.sin(y.a)*(E+w);p[g++]=y.x+_+b+c*(.3+A),p[g++]=y.y+f*.05*Math.sin(A*Math.PI)+h*(.3+A),p[g++]=y.z+S+b+d*(.3+A)}l.netGeo.attributes.position.needsUpdate=!0,i.scores&&this.drawShotClock(l,r,a,o==="left"?Qt[this.homeIdx].rimColor:Qt[this.awayIdx].rimColor)}}};function hl(s,t){let e=document.createElement("canvas");return e.width=s,e.height=t,e}function ul(s){let t=new vn(s);return t.colorSpace=We,t}var dl=null;function td(){if(dl)return dl;let s=hl(64,64),t=s.getContext("2d"),e=t.createRadialGradient(32,32,1,32,32,32);e.addColorStop(0,"rgba(255,255,255,1)"),e.addColorStop(.35,"rgba(255,255,255,0.85)"),e.addColorStop(.7,"rgba(255,255,255,0.25)"),e.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=e,t.fillRect(0,0,64,64);let i=ul(s);s=hl(128,160),t=s.getContext("2d"),t.clearRect(0,0,128,160);function n(l,c,h,d,u,f,p,g){t.save(),t.globalAlpha=g;let m=t.createLinearGradient(l,c+d*.5,l,c-d*.5);m.addColorStop(0,p),m.addColorStop(.35,f),m.addColorStop(.75,u),m.addColorStop(1,"rgba(255,255,255,0)"),t.fillStyle=m,t.beginPath(),t.moveTo(l,c-d*.5),t.bezierCurveTo(l+h*.55,c-d*.18,l+h*.62,c+d*.25,l,c+d*.5),t.bezierCurveTo(l-h*.66,c+d*.25,l-h*.56,c-d*.12,l-h*.12,c-d*.22),t.bezierCurveTo(l-h*.04,c-d*.05,l+h*.08,c-d*.25,l,c-d*.5),t.closePath(),t.fill(),t.restore()}n(64,98,96,126,"rgba(255,244,180,1)","rgba(255,140,26,0.92)","rgba(255,36,24,0.4)",.95),n(58,108,52,78,"rgba(255,255,230,1)","rgba(255,226,96,0.96)","rgba(255,120,20,0.4)",.95);let r=ul(s);s=hl(128,128),t=s.getContext("2d"),t.clearRect(0,0,128,128),t.strokeStyle="white",t.lineWidth=7,t.shadowColor="white",t.shadowBlur=12,t.beginPath(),t.arc(64,64,48,0,Se),t.stroke();let a=ul(s);s=hl(32,32),t=s.getContext("2d"),t.fillStyle="white",t.fillRect(0,0,32,32);let o=ul(s);return dl={glow:i,flame:r,ring:a,square:o},dl}var fl=class{constructor(t,e,i){this.max=e,this.items=[],this.free=[];for(let a=0;a<e;a++)this.items.push({alive:!1,x:0,y:0,z:0,vx:0,vy:0,vz:0,life:0,maxLife:1,s0:.1,s1:.1,r:1,g:1,b:1,grav:0,drag:0,wind:0,flutter:0,phase:0,rot:0,fadeIn:.05}),this.free.push(e-1-a);this.pos=new Float32Array(e*3),this.col=new Float32Array(e*3),this.size=new Float32Array(e),this.alpha=new Float32Array(e);let n=new Oe;n.setAttribute("position",new Ae(this.pos,3)),n.setAttribute("aColor",new Ae(this.col,3)),n.setAttribute("aSize",new Ae(this.size,1)),n.setAttribute("aAlpha",new Ae(this.alpha,1)),this.geo=n;let r=new Fe({transparent:!0,depthWrite:!1,blending:i?Di:Vn,uniforms:{uPx:{value:800},uAdd:{value:i?1:0},uSquare:{value:i?0:1}},vertexShader:`
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha; uniform float uPx;
        varying vec3 vColor; varying float vAlpha;
        void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPx / max(0.5, -mv.z); vColor = aColor; vAlpha = aAlpha; }`,fragmentShader:`
        varying vec3 vColor; varying float vAlpha; uniform float uAdd, uSquare;
        void main(){
          vec2 c = gl_PointCoord - 0.5; float d = length(c);
          float soft = smoothstep(0.5, 0.05, d);
          float sq = 1.0 - smoothstep(0.48, 0.5, max(abs(c.x), abs(c.y)));
          float mask = mix(soft, sq, uSquare);
          if (vAlpha <= 0.002) discard;
          vec3 col = vColor;
          if (uAdd > 0.5) { gl_FragColor = vec4(col * mask * vAlpha * 1.6, mask * vAlpha); }
          else { gl_FragColor = vec4(col * (0.82 + 0.18 * (1.0 - d)), mask * vAlpha); }
        }`});this.points=new yn(n,r),this.points.frustumCulled=!1,this.points.renderOrder=i?5:4,t.add(this.points)}spawn(t){if(!this.free.length)return null;let e=this.free.pop(),i=this.items[e];return i.alive=!0,i.x=t.x,i.y=t.y,i.z=t.z,i.vx=t.vx||0,i.vy=t.vy||0,i.vz=t.vz||0,i.life=0,i.maxLife=t.life||.6,i.s0=t.s0??.12,i.s1=t.s1??i.s0,i.r=t.r??1,i.g=t.g??1,i.b=t.b??1,i.grav=t.grav??0,i.drag=t.drag??0,i.wind=t.wind??0,i.flutter=t.flutter??0,i.phase=Math.random()*Se,i.rot=Math.random()*Se,i.fadeIn=t.fadeIn??.06,e}update(t){let e=this.pos,i=this.col,n=this.size,r=this.alpha;for(let a=0;a<this.max;a++){let o=this.items[a];if(!o.alive){r[a]=0,n[a]=0;continue}if(o.life+=t,o.life>=o.maxLife){o.alive=!1,this.free.push(a),r[a]=0,n[a]=0;continue}if(o.vy+=o.grav*t,o.drag){let h=Math.exp(-o.drag*t);o.vx*=h,o.vy*=h,o.vz*=h}o.x+=(o.vx+(o.flutter?Math.sin(o.life*7+o.phase)*o.flutter:0))*t,o.z+=(o.vz+(o.wind?o.wind*t:0))*t,o.y+=o.vy*t,o.y<.02&&(o.y=.02,o.vy*=-.3,o.vx*=.6,o.vz*=.6);let l=o.life/o.maxLife;e[a*3]=o.x,e[a*3+1]=o.y,e[a*3+2]=o.z,i[a*3]=o.r,i[a*3+1]=o.g,i[a*3+2]=o.b,n[a]=Kt(o.s0,o.s1,l);let c=1;l<o.fadeIn&&(c=l/o.fadeIn),c*=1-Math.pow(l,2.2),r[a]=c}this.geo.attributes.position.needsUpdate=!0,this.geo.attributes.aColor.needsUpdate=!0,this.geo.attributes.aSize.needsUpdate=!0,this.geo.attributes.aAlpha.needsUpdate=!0}},pl=class{constructor(t){this.scene=t,this.tex=td(),this.add=new fl(t,520,!0),this.debris=new fl(t,280,!1),this.rings=[];for(let e=0;e<6;e++){let i=new Ee({map:this.tex.ring,color:16777215,transparent:!0,opacity:0,blending:Di,depthWrite:!1,side:yi,toneMapped:!1}),n=new kt(new ri(1,1),i);n.visible=!1,n.renderOrder=6,t.add(n),this.rings.push({m:n,active:!1,t:0,dur:.5,r0:.5,r1:3,color:new Vt})}this.pxPerM=900}setViewport(t,e){this.pxPerM=t/(2*Math.tan(e*Math.PI/180/2)),this.add.points.material.uniforms.uPx.value=this.pxPerM,this.debris.points.material.uniforms.uPx.value=this.pxPerM}ring(t,e,i,n,r=.4,a=3.2,o=.55){let l=this.rings.find(c=>!c.active)||this.rings[0];l.active=!0,l.t=0,l.dur=o,l.r0=r,l.r1=a,l.color.set(n),l.m.material.color.copy(l.color).multiplyScalar(1.8),l.m.position.set(t,e,i),l.m.visible=!0}sparks(t,e={}){let i=e.count??16,n=e.color||[1,.7,.25],r=e.speed??3.5;for(let a=0;a<i;a++){let o=Math.random()*Se,l=(Math.random()-.25)*1.4,c=r*(.35+Math.random()*.85);this.add.spawn({x:t.x+(Math.random()-.5)*.15,y:t.y+(Math.random()-.5)*.15,z:t.z+(Math.random()-.5)*.15,vx:Math.cos(o)*c,vy:Math.abs(l)*c*.7+.8,vz:Math.sin(o)*c,life:(e.life??.55)*(.6+Math.random()*.7),s0:(e.size??.11)*(.7+Math.random()*.8),s1:.01,r:n[0],g:n[1],b:n[2],grav:e.grav??-7,drag:1.2,fadeIn:.02})}}fireBurst(t,e=36){for(let i=0;i<e;i++){let n=Math.random()*Se,r=1.2+Math.random()*3.6,a=Math.random();this.add.spawn({x:t.x+(Math.random()-.5)*.4,y:t.y+Math.random()*1,z:t.z+(Math.random()-.5)*.4,vx:Math.cos(n)*r*.45,vy:1.5+Math.random()*4.4,vz:Math.sin(n)*r*.45,life:.5+Math.random()*.7,s0:.16+Math.random()*.2,s1:.02,r:1,g:a>.45?.55+a*.35:.28,b:a>.7?.3:.08,grav:1.5,drag:1.4,fadeIn:.03})}}emberTrail(t,e=2,i=!1){for(let n=0;n<e;n++)this.add.spawn({x:t.x+(Math.random()-.5)*.16,y:t.y+(Math.random()-.5)*.16,z:t.z+(Math.random()-.5)*.16,vx:(Math.random()-.5)*.7,vy:.6+Math.random()*1.3,vz:(Math.random()-.5)*.7,life:.3+Math.random()*.4,s0:.12+Math.random()*.12,s1:.01,r:1,g:i?.78:.5+Math.random()*.25,b:i?.3:.1,grav:.6,drag:1,fadeIn:.04})}dust(t,e=10,i=[1,.85,.6]){for(let n=0;n<e;n++){let r=Math.random()*Se,a=1+Math.random()*2.4;this.add.spawn({x:t.x+(Math.random()-.5)*.5,y:.06+Math.random()*.1,z:t.z+(Math.random()-.5)*.5,vx:Math.cos(r)*a,vy:.25+Math.random()*.5,vz:Math.sin(r)*a,life:.35+Math.random()*.35,s0:.16,s1:.42,r:i[0]*.65,g:i[1]*.65,b:i[2]*.65,grav:.2,drag:2.2,fadeIn:.12})}}confetti(t,e=120,i=["#ffd23f","#ff4fa6","#22f2e2","#fff5d6","#8a5cff"]){let n=i.map(r=>new Vt(r));for(let r=0;r<e;r++){let a=n[r%n.length],o=Math.random()*Se,l=Math.random()*(t.r||5);this.debris.spawn({x:t.x+Math.cos(o)*l,y:t.y+Math.random()*1.5,z:t.z+Math.sin(o)*l*.6,vx:(Math.random()-.5)*2.4,vy:-.8-Math.random()*2.2,vz:(Math.random()-.5)*2.2,life:2.4+Math.random()*2.2,s0:.11+Math.random()*.06,s1:.08+Math.random()*.05,r:a.r,g:a.g,b:a.b,grav:-1.6,drag:.55,flutter:1.6,fadeIn:.02})}}update(t,e){this.add.update(t),this.debris.update(t);for(let i of this.rings){if(!i.active)continue;i.t+=t;let n=i.t/i.dur;if(n>=1){i.active=!1,i.m.visible=!1;continue}let r=Kt(i.r0,i.r1,1-Math.pow(1-n,2.5));i.m.scale.setScalar(r*2),i.m.material.opacity=(1-n)*.85,i.m.rotation.z=e*.6+r*.2}}};function Bc(s=1){let t=td(),e=new Pe,i=[];return[{x:0,y:0,s:1,z:0,col:16747042},{x:-.22,y:-.06,s:.72,z:.06,col:16756782},{x:.2,y:-.02,s:.78,z:-.05,col:16734750},{x:.02,y:.12,s:.62,z:.02,col:16769658},{x:-.08,y:-.22,s:.95,z:-.02,col:16727326}].forEach((r,a)=>{let o=new Ds({map:t.flame,color:r.col,transparent:!0,blending:Di,depthWrite:!1,opacity:.95,toneMapped:!1}),l=new xr(o);l.userData={base:r,phase:a*1.37},l.scale.setScalar(r.s*s),l.position.set(r.x*s,r.y*s,r.z*s),l.renderOrder=7,e.add(l),i.push(l)}),{group:e,sprites:i,scale:s,update(r){for(let a of i){let o=a.userData.base,l=a.userData.phase,c=.82+.26*Math.sin(r*14+l)+.12*Math.sin(r*23+l*2);a.scale.set(o.s*s*(.9+.12*Math.sin(r*17+l)),o.s*s*1.38*c,1),a.position.x=o.x*s+Math.sin(r*9+l)*.045*s,a.position.y=o.y*s+Math.sin(r*11+l*1.7)*.05*s,a.material.opacity=.72+.24*Math.sin(r*18+l),a.material.rotation=Math.sin(r*4+l)*.2}}}}function ed(s,t=""){let e=new Pe,i=new Vt(s),n=new Ee({color:i.clone().multiplyScalar(1.7),transparent:!0,opacity:.95,toneMapped:!1,fog:!1}),r=new kt(new _i(.56,.035,8,36),n);r.rotation.x=Math.PI/2,r.position.y=.045,e.add(r);let a=new kt(new _i(.72,.016,6,36,Math.PI*1.35),n);a.rotation.x=Math.PI/2,a.position.y=.06,e.add(a);let o=new Ee({color:i.clone().multiplyScalar(1.8),toneMapped:!1,fog:!1}),l=new kt(new Mn(.15,.26,4),o);return l.rotation.x=Math.PI,l.position.y=2.42,e.add(l),e.visible=!1,e.renderOrder=8,{group:e,ring:r,ring2:a,arrow:l,mat:n,arrowMat:o}}var ti=(s,t,e)=>s<t?t:s>e?e:s,Ri=(s,t)=>typeof s=="number"&&Number.isFinite(s)?s:t,ml=(s,t=0)=>{let e=Number(s);return Number.isFinite(e)?ti(e,0,1):t},fe=(s,t)=>s+Math.random()*(t-s),on=s=>440*Math.pow(2,(s-69)/12);var zi=.13392857142857142,cx=.12,hx=[{root:38,tones:[50,57,60,65]},{root:34,tones:[46,53,58,62]},{root:41,tones:[53,57,60,64]},{root:36,tones:[48,55,60,64]}],ux={menu:{intensity:.55},game:{intensity:.7},film:{intensity:.72},final:{intensity:1}},dx={menu:[[0,-1,-1,-1,-1,-1,12,-1,-1,0,-1,-1,-1,7,-1,-1],[0,-1,-1,-1,-1,-1,12,-1,-1,0,-1,12,-1,7,-1,7]],game:[[0,-1,-1,0,-1,-1,12,-1,-1,0,-1,0,-1,12,7,-1],[0,-1,0,-1,-1,0,12,-1,-1,0,-1,0,12,-1,7,12]],film:[[0,-1,-1,-1,-1,-1,-1,-1,0,-1,-1,12,-1,-1,7,-1],[0,-1,-1,-1,-1,-1,12,-1,0,-1,-1,12,-1,7,-1,-1]],final:[[0,0,-1,12,-1,0,12,-1,0,0,-1,12,-1,12,7,12],[0,-1,0,12,0,-1,12,0,-1,0,12,-1,12,7,12,7]]},id={menu:[[[6,2,.55],[12,1,.45]],[[3,1,.45],[10,2,.55]]],game:[[[0,2,.9],[6,1,.75],[10,2,.85],[14,1,.7]],[[2,1,.7],[6,2,.85],[11,1,.7],[14,2,.8]]],film:[[[3,2,.65],[11,3,.75]],[[3,2,.6],[10,2,.65],[14,1,.5]]],final:[[[0,2,1],[3,1,.8],[6,1,.85],[8,2,.95],[11,1,.8],[14,2,.9]],[[0,1,.9],[3,1,.8],[6,2,.95],[10,1,.8],[12,2,.95],[15,1,.75]]]},fx={menu:{kick:{0:1,8:.85},kickOdd:{10:.55},snare:{4:.62,12:.62},clap:{12:.5},hats:{0:.8,2:.55,4:.75,6:.55,8:.8,10:.55,12:.75},open:{14:.55}},game:{kick:{0:1,6:.85,8:.95},kickOdd:{10:.7},kickEven:{11:.55},snare:{4:.95,12:1},clap:{4:.65,12:.7},ghostSnare:{15:.28},hats:{0:1,2:.55,4:.85,6:.55,8:.95,10:.55,12:.85},ghostHat:{1:.32,3:.28,5:.3,7:.26,9:.32,11:.28,13:.3,15:.3},open:{14:.62}},film:{kick:{0:1,7:.65,10:.85},kickOdd:{14:.45},snare:{8:.72},clap:{8:.55},stick:{4:.65,12:.6},hats:{0:.62,2:.42,4:.55,8:.62,10:.42,12:.55},ghostHat:{1:.18,3:.18,5:.18,7:.18,9:.18,11:.18,13:.18,15:.18},open:{6:.5,14:.55}},final:{kick:{0:1,6:.9,8:.95,10:.85},kickOdd:{14:.6},snare:{4:1,12:1},clap:{4:.8,12:.85},ghostSnare:{15:.35},hats:{0:1,2:.7,4:.9,8:1,10:.7,12:.9},ghostHat:{1:.45,3:.4,5:.42,7:.4,9:.45,11:.4,13:.42,15:.4},open:{6:.7,14:.75}}},nd=[[0,69,2,1],[3,72,1,.8],[4,74,3,1],[8,77,2,.95],[10,76,1,.8],[11,74,1,.85],[12,72,2,.9],[14,69,2,.9],[16,70,2,1],[19,74,1,.8],[20,77,3,1],[24,74,2,.9],[26,70,1,.8],[27,72,1,.85],[28,74,3,.95],[32,72,2,.95],[35,76,1,.85],[36,77,2,1],[38,81,2,1],[40,79,2,.95],[42,77,1,.85],[43,76,1,.85],[44,72,2,.9],[46,69,2,.9],[48,67,2,.95],[51,72,1,.85],[52,76,2,.95],[54,79,2,1],[56,76,2,.9],[58,74,2,.9],[60,72,2,.9],[62,74,1,.8],[63,76,1,.85]],px=[[0,69,2,.95],[4,74,3,1],[8,77,2,.95],[12,72,2,.9],[14,69,2,.85],[16,70,2,.95],[20,77,3,1],[24,74,2,.9],[28,74,3,.95],[32,72,2,.9],[36,77,2,.95],[38,81,2,1],[42,77,2,.9],[44,72,2,.88],[46,69,2,.88],[48,67,2,.9],[52,76,2,.92],[54,79,2,1],[56,76,2,.9],[60,72,2,.9],[62,74,1,.8],[63,76,1,.85]],mx=[[0,65,6,.85],[8,69,4,.8],[12,72,4,.85],[16,74,6,.9],[24,70,4,.8],[28,72,4,.82],[32,72,6,.88],[40,76,4,.85],[44,77,4,.88],[48,79,4,.9],[54,76,4,.85],[58,74,4,.82],[62,72,2,.8]];function gl(s){let t=Array.from({length:64},()=>[]);for(let e of s)t[e[0]&63].push(e);return t}var gx={menu:gl(nd),game:gl(px),film:gl(mx),final:gl(nd)},sd={A:[800,1250,2600],E:[500,1850,2600],I:[320,2250,2900],O:[520,920,2550],U:[350,850,2450],Y:[360,1900,2700]},xx={A:.115,E:.1,I:.085,O:.11,U:.085,Y:.085},_x={dunk:{text:"BOOM!",pitch:94,rate:1.02,bend:-.2,vol:1.15,sting:"brass",notes:[50,57,62,65,69],len:.5},three:{text:"THREE!",pitch:150,rate:1.15,bend:.16,vol:1,sting:"arp",notes:[72,76,79,84]},block:{text:"REJECTED!",pitch:104,rate:1.22,bend:-.16,vol:1,sting:"stab",notes:[52,48,45]},steal:{text:"MINE!",pitch:172,rate:1.2,bend:.24,vol:.95,sting:"zip",notes:[74,81]},fire:{text:"ON FIRE!",pitch:130,rate:1.1,bend:.3,vol:1.05,sting:"siren",notes:[62,66,69,74]},oop:{text:"ALLEY OOP!",pitch:122,rate:1.14,bend:.3,vol:1.05,sting:"arp",notes:[57,62,66,69,74]},buzzer:{text:"AT THE HORN!",pitch:112,rate:1.1,bend:.05,vol:1,sting:"horn",notes:[50,57],len:.45},goaltend:{text:"GOALTENDING!",pitch:110,rate:1.18,bend:-.2,vol:1,sting:"stab",notes:[55,54,52,50]},shove:{text:"HEY!",pitch:86,rate:.95,bend:-.1,vol:1.1,sting:"punch",notes:[38,45]},heating:{text:"HEATING UP!",pitch:136,rate:1.1,bend:.26,vol:1,sting:"arp",notes:[62,65,69,72,77]},final:{text:"THAT IS THE GAME!",pitch:100,rate:1.05,bend:-.08,vol:1.1,sting:"horn",notes:[50,57,62,66,69],len:.85},quarter:{text:"QUARTER!",pitch:128,rate:1.05,bend:0,vol:.95,sting:"chime",notes:[67,74]},halftime:{text:"HALFTIME!",pitch:120,rate:1.05,bend:-.12,vol:.95,sting:"chime",notes:[72,67,64]}},rd=new Map;function ad(s){let t=Math.round(ti(s,1,40)*10)/10,e=rd.get(t);if(!e){let n=Math.tanh(t);e=new Float32Array(1024);for(let r=0;r<1024;r++)e[r]=Math.tanh((r/1023*2-1)*t)/n;rd.set(t,e)}return e}function zc(s,t,e){let i=Math.floor(s.sampleRate*t),n=s.createBuffer(1,i,s.sampleRate),r=n.getChannelData(0);if(e==="pink"){let a=0,o=0,l=0,c=0,h=0,d=0,u=0;for(let f=0;f<i;f++){let p=Math.random()*2-1;a=.99886*a+p*.0555179,o=.99332*o+p*.0750759,l=.969*l+p*.153852,c=.8665*c+p*.3104856,h=.55*h+p*.5329522,d=-.7616*d-p*.016898,r[f]=(a+o+l+c+h+d+u+p*.5362)*.11,u=p*.115926}}else if(e==="brown"){let a=0;for(let o=0;o<i;o++)a=(a+.02*(Math.random()*2-1))/1.02,r[o]=a*3.2}else for(let a=0;a<i;a++)r[a]=Math.random()*2-1;return n}function yx(s){let t=[],e=String(s??"").toUpperCase().replace(/[^A-Z0-9!?.,' -]/g," ").split(/\s+/).filter(Boolean);for(let i of e){if(t.length>=28)break;if(/^[0-9]+$/.test(i)){for(let a=0;a<i.length&&t.length<28;a++)t.push({on:"T",v:"E"});continue}let n=i.replace(/[^A-Z]/g,"");if(!n)continue;let r=n.match(/[^AEIOUY]*[AEIOUY]+(?:[^AEIOUY]+(?=$|[AEIOUY]))?/g);if(!r){t.push({on:n[0],v:"E"});continue}for(let a of r){if(t.length>=28)break;let o=a.match(/[AEIOUY]/);t.push({on:a[0],v:o?o[0]:"E"})}}return t}function od(){let s=()=>{};return{unlock:()=>!1,isRunning:()=>!1,setMuted:s,setVolume:s,getContext:()=>null,getAnalyser:()=>null,startMusic:s,stopMusic:s,setIntensity:s,setHype:s,setFire:s,uiMove:s,uiSelect:s,uiBack:s,bounce:s,rim:s,backboard:s,swish:s,dunk:s,jump:s,land:s,pass:s,steal:s,shove:s,block:s,shootRelease:s,layup:s,buzzer:s,shotclockBuzzer:s,finalBuzzer:s,tipWhistle:s,fireIgnite:s,crowdCheer:s,crowdOoh:s,crowdGroan:s,tick:s,countdownBeep:s,callout:s,say:s}}function ld(){if(typeof window>"u")return od();let s=window.AudioContext||window.webkitAudioContext;if(!s)return od();let t=null,e=null,i=null,n=null,r=null,a=null,o=null,l=null,c=null,h=null,d=null,u=null,f=!1,p=.75,g=.2,m=0,x=.7,y=!1,A="off",b=0,w=0,E=0,_=0,S=0,L=0;function I(M,U){M.onended=()=>{for(let W of U)try{W.disconnect()}catch{}}}function C(M,U,W,j={}){let Q=t,lt=h[j.color||"white"],ut=Q.createBufferSource();ut.buffer=lt,ut.loop=!0;let Mt=Q.createBiquadFilter();Mt.type=j.type||"bandpass",Mt.Q.value=j.q==null?Mt.type==="bandpass"?1:.7:j.q,Mt.frequency.setValueAtTime(Math.max(20,j.freq||1200),M),j.freqEnd&&Mt.frequency.exponentialRampToValueAtTime(Math.max(20,j.freqEnd),M+U);let ht=Q.createGain(),Pt=Math.max(2e-4,W),Xt=Math.min(j.attack==null?.003:Math.max(5e-4,j.attack),U*.9);ht.gain.setValueAtTime(1e-4,M),ht.gain.exponentialRampToValueAtTime(Pt,M+Xt);let $t=j.hold?Math.max(0,Math.min(j.hold,U-Xt-.01)):0;$t>0&&ht.gain.setValueAtTime(Pt,M+Xt+$t),ht.gain.exponentialRampToValueAtTime(1e-4,M+U);let Zt=[ut,Mt,ht],ue=ht;if(j.pan!=null&&typeof Q.createStereoPanner=="function"){let v=Q.createStereoPanner();v.pan.value=ti(j.pan,-1,1),ht.connect(v),Zt.push(v),ue=v}ut.connect(Mt),Mt.connect(ht),ue.connect(j.dest||r),ut.start(M,Math.random()*Math.max(0,lt.duration-U-.1)),ut.stop(M+U+.02),I(ut,Zt)}function R(M,U,W,j={}){let Q=t,lt=Q.createOscillator();lt.type=j.type||"sine";let ut=Math.max(20,j.freq||440);lt.frequency.setValueAtTime(ut,M),j.freqEnd&&lt.frequency.exponentialRampToValueAtTime(Math.max(20,j.freqEnd),Math.min(M+U,M+(j.glide!=null?j.glide:U*.8))),j.detune&&(lt.detune.value=j.detune);let Mt=[lt],ht=lt;if(j.filter){let v=Q.createBiquadFilter();v.type=j.filter,v.Q.value=j.q==null?.8:j.q,v.frequency.setValueAtTime(Math.max(20,j.cutoff||1200),M),j.cutoffEnd&&v.frequency.exponentialRampToValueAtTime(Math.max(20,j.cutoffEnd),M+U),ht.connect(v),ht=v,Mt.push(v)}let Pt=Q.createGain(),Xt=Math.max(2e-4,W),$t=Math.min(j.attack==null?.004:Math.max(5e-4,j.attack),U*.9);Pt.gain.setValueAtTime(1e-4,M),Pt.gain.exponentialRampToValueAtTime(Xt,M+$t);let Zt=j.hold?Math.max(0,Math.min(j.hold,U-$t-.01)):0;Zt>0&&Pt.gain.setValueAtTime(Xt,M+$t+Zt),Pt.gain.exponentialRampToValueAtTime(1e-4,M+U),ht.connect(Pt),Mt.push(Pt);let ue=Pt;if(j.pan!=null&&typeof Q.createStereoPanner=="function"){let v=Q.createStereoPanner();v.pan.value=ti(j.pan,-1,1),Pt.connect(v),Mt.push(v),ue=v}ue.connect(j.dest||r),lt.start(M),lt.stop(M+U+.03),I(lt,Mt)}function k(M,U,W,j=1,Q=null){let lt=t,ut=ti(Ri(j,1),.1,1.6),Mt=Math.max(.05,W),ht=lt.createBiquadFilter();ht.type="lowpass",ht.Q.value=1.4,ht.frequency.setValueAtTime(340,M),ht.frequency.exponentialRampToValueAtTime(1700+1500*ut,M+.03),ht.frequency.exponentialRampToValueAtTime(680,M+Mt);let Pt=lt.createGain(),Xt=.06*ut*(4/Math.sqrt(Math.max(1,U.length))),$t=Math.max(.04,Math.min(Mt*.55,.1));Pt.gain.setValueAtTime(1e-4,M),Pt.gain.exponentialRampToValueAtTime(Xt,M+.014),Pt.gain.exponentialRampToValueAtTime(Xt*.55,M+$t),Pt.gain.setValueAtTime(Xt*.5,M+Mt),Pt.gain.exponentialRampToValueAtTime(1e-4,M+Mt+.07),ht.connect(Pt),Pt.connect(Q||r);let Zt=[ht,Pt],ue=M+Mt+.09,v=null;for(let D of U)for(let G of[-7,7]){let F=lt.createOscillator();F.type="sawtooth",F.frequency.value=on(D),F.detune.value=G,F.connect(ht),F.start(M),F.stop(ue),Zt.push(F),v=F}v&&I(v,Zt)}function N(M,U,W){R(M,.75,W,{type:"sine",freq:U,attack:.003}),R(M,.34,W*.35,{type:"sine",freq:U*2.76,attack:.002,pan:.2}),R(M,.5,W*.22,{type:"triangle",freq:U*1.5,attack:.002,pan:-.2})}function X(M,U,W=1,j=2250){let Q=t,lt=[],ut=Q.createGain(),Mt=.19*W,ht=Math.min(.012,U*.3);ut.gain.setValueAtTime(1e-4,M),ut.gain.exponentialRampToValueAtTime(Mt,M+ht),ut.gain.setValueAtTime(Mt,M+Math.max(ht+.01,U-.045)),ut.gain.exponentialRampToValueAtTime(1e-4,M+U);let Pt=Q.createBiquadFilter();Pt.type="bandpass",Pt.frequency.value=j,Pt.Q.value=.9,ut.connect(Pt),Pt.connect(r),lt.push(ut,Pt);let Xt=null;for(let $t=0;$t<2;$t++){let Zt=Q.createOscillator();Zt.type=$t===0?"square":"sine",Zt.frequency.value=j+($t===0?0:37);let ue=Q.createOscillator();ue.frequency.value=38+$t*3;let v=Q.createGain();v.gain.value=185+$t*30,ue.connect(v),v.connect(Zt.frequency);let D=Q.createGain();D.gain.value=$t===0?.45:.85,Zt.connect(D),D.connect(ut),Zt.start(M),ue.start(M),Zt.stop(M+U+.03),ue.stop(M+U+.03),lt.push(Zt,ue,v,D),Xt=Zt}Xt&&I(Xt,lt)}function z(M,U,W,j){let Q=t,lt=Q.createGain();lt.gain.value=.5;let ut=Q.createWaveShaper();ut.curve=ad(3.5),ut.oversample="2x";let Mt=Q.createBiquadFilter();Mt.type="lowpass",Mt.frequency.value=1900,Mt.Q.value=.8;let ht=Q.createGain(),Pt=.38*ti(W,.1,1.5),Xt=Math.min(.025,U*.25);ht.gain.setValueAtTime(1e-4,M),ht.gain.exponentialRampToValueAtTime(Pt,M+Xt),ht.gain.setValueAtTime(Pt,M+Math.max(Xt+.02,U-.07)),ht.gain.exponentialRampToValueAtTime(1e-4,M+U),lt.connect(ut),ut.connect(Mt),Mt.connect(ht),ht.connect(r);let $t=[lt,ut,Mt,ht],Zt=M+U+.04,ue=null;for(let[v,D,G]of j){let F=Q.createOscillator();F.type=G||"sawtooth",F.frequency.value=v;let V=Q.createGain();V.gain.value=D,F.connect(V),V.connect(lt),F.start(M),F.stop(Zt),$t.push(F,V),ue=F}ue&&I(ue,$t)}function q(M,U=1,W=null){let j=3+(Math.random()*3|0),Q=fe(-.65,.65),lt=fe(.009,.014);for(let ut=0;ut<j;ut++){let Mt=ut===j-1;C(M+ut*lt,Mt?.15:.032,(Mt?.15:.095)*U,{type:"bandpass",freq:fe(900,1500),q:1.5,attack:.001,pan:Q,dest:W||o})}}function rt(M,U=1){let W=t,j=fe(1750,2550),Q=W.createOscillator();Q.type="sine",Q.frequency.setValueAtTime(j*.82,M),Q.frequency.exponentialRampToValueAtTime(j*1.12,M+.07),Q.frequency.exponentialRampToValueAtTime(j,M+.22),Q.frequency.exponentialRampToValueAtTime(j*.86,M+.32);let lt=W.createOscillator();lt.frequency.value=fe(24,34);let ut=W.createGain();ut.gain.value=fe(45,85),lt.connect(ut),ut.connect(Q.frequency);let Mt=W.createGain(),ht=.07*ti(U,.1,1.5);Mt.gain.setValueAtTime(1e-4,M),Mt.gain.exponentialRampToValueAtTime(ht,M+.04),Mt.gain.setValueAtTime(ht,M+.22),Mt.gain.exponentialRampToValueAtTime(1e-4,M+.34);let Pt=[Q,lt,ut,Mt],Xt=Mt;if(typeof W.createStereoPanner=="function"){let $t=W.createStereoPanner();$t.pan.value=fe(-.6,.6),Mt.connect($t),Pt.push($t),Xt=$t}Xt.connect(o),Q.connect(Mt),Q.start(M),lt.start(M),Q.stop(M+.36),lt.stop(M+.36),I(lt,Pt)}function $(M,U,W){let j=ti(Ri(U,1),0,1.5),Q=ti(Ri(W,1.2),.15,5);if(j<=.001)return;let lt=Math.min(j,1.3),ut=Math.min(.14,Q*.3),Mt=Math.max(0,Math.min(Q*.22,Q-ut-.06));C(M,Q,.55*lt,{type:"bandpass",freq:700,freqEnd:1150,q:.5,attack:ut,hold:Mt,pan:-.25,dest:o}),C(M,Q,.3*lt,{type:"bandpass",freq:1900,freqEnd:2600,q:.7,attack:ut,hold:Mt,pan:.3,dest:o}),C(M,Q,.2*lt,{type:"lowpass",freq:360,freqEnd:420,q:.6,attack:ut,hold:Mt,pan:0,dest:o});let ht=Math.round(3+5*Math.min(j,1.2));for(let Pt=0;Pt<ht;Pt++)q(M+fe(.02,Math.max(.07,Q*.8)),fe(.55,1)*Math.min(j,1.2),o);if(j>.55){let Pt=1+(Math.random()*2|0);for(let Xt=0;Xt<Pt;Xt++)rt(M+fe(.05,Q*.6),.55+Math.random()*.5)}}function et(M,U=1){let W=t,j=a,Q=W.createOscillator(),lt=W.createGain();Q.type="sine",Q.frequency.setValueAtTime(158,M),Q.frequency.exponentialRampToValueAtTime(54,M+.085),Q.frequency.exponentialRampToValueAtTime(43,M+.24),lt.gain.setValueAtTime(1e-4,M),lt.gain.exponentialRampToValueAtTime(.9*U,M+.004),lt.gain.exponentialRampToValueAtTime(1e-4,M+.3),Q.connect(lt),lt.connect(j),Q.start(M),Q.stop(M+.32),I(Q,[Q,lt]),C(M,.015,.1*U,{type:"highpass",freq:2200,attack:.001,dest:j})}function Z(M,U=1){C(M,.17,.34*U,{type:"bandpass",freq:1850,freqEnd:1500,q:.8,attack:.002,dest:a,pan:.05}),C(M,.06,.13*U,{type:"highpass",freq:4200,q:.6,attack:.001,dest:a,pan:-.05}),R(M,.1,.22*U,{type:"triangle",freq:196,freqEnd:142,glide:.05,attack:.002,dest:a})}function Tt(M,U=1){let W=fe(-.2,.2);for(let j=0;j<4;j++)C(M+j*.011+fe(0,.004),j===3?.17:.03,(j===3?.22:.13)*U,{type:"bandpass",freq:1150+j*40,q:1.3,attack:.001,dest:a,pan:W})}function It(M,U,W=1,j=.15){C(M,U?.2:.038,(U?.12:.085)*W,{type:"highpass",freq:U?6800:7600,q:.8,attack:.001,dest:a,pan:j})}function K(M,U,W=1){R(M,.22,.32*W,{type:"sine",freq:U*1.45,freqEnd:U,glide:.05,attack:.003,dest:a}),C(M,.05,.07*W,{type:"lowpass",freq:600,q:.8,attack:.002,dest:a})}function pt(M,U=1){R(M,.06,.16*U,{type:"triangle",freq:330,freqEnd:250,glide:.03,attack:.001,dest:a,pan:.12}),C(M,.05,.12*U,{type:"bandpass",freq:1650,freqEnd:1200,q:1.6,attack:.001,dest:a,pan:.12})}function yt(M,U=1){C(M,1.3,.13*U,{type:"highpass",freq:5200,q:.6,attack:.004,dest:a,pan:-.15}),C(M,.9,.07*U,{type:"bandpass",freq:7800,freqEnd:6200,q:1.2,attack:.004,dest:a,pan:.2})}function Et(M,U){C(M,U,.17,{type:"bandpass",freq:320,freqEnd:6200,q:1.5,attack:U*.9,dest:a,pan:fe(-.2,.2)}),R(M,U,.05,{type:"sawtooth",freq:110,freqEnd:880,glide:U*.95,attack:U*.88,filter:"lowpass",cutoff:500,cutoffEnd:3800,dest:a})}function ct(M,U,W,j,Q=1){let lt=t,ut=a,Mt=on(U),ht=ti(j,.05,1.5),Pt=Math.max(.075,W),Xt=lt.createOscillator(),$t=lt.createOscillator(),Zt=lt.createOscillator(),ue=lt.createGain(),v=lt.createGain();Xt.type="sawtooth",Xt.frequency.value=Mt,$t.type="square",$t.frequency.value=Mt,$t.detune.value=-7,Zt.type="sine",Zt.frequency.value=Mt,ue.gain.value=.5,v.gain.value=.85;let D=lt.createBiquadFilter();D.type="lowpass",D.Q.value=4,D.frequency.setValueAtTime(700+850*ht*Q,M),D.frequency.exponentialRampToValueAtTime(Math.max(130,220+300*ti(x,0,1)*Q),M+Math.min(.15,Pt));let G=lt.createGain(),F=.27*ht,V=Math.max(.03,Math.min(Pt*.55,.09)),mt=Math.max(Pt-.025,V+.01);G.gain.setValueAtTime(1e-4,M),G.gain.exponentialRampToValueAtTime(F,M+.006),G.gain.exponentialRampToValueAtTime(F*.62,M+V),G.gain.setValueAtTime(F*.58,M+mt),G.gain.exponentialRampToValueAtTime(1e-4,M+mt+.045),Xt.connect(D),$t.connect(ue),ue.connect(D),Zt.connect(v),v.connect(D),D.connect(G),G.connect(ut);let Ft=M+mt+.06;for(let xt of[Xt,$t,Zt])xt.start(M),xt.stop(Ft);I(Zt,[Xt,$t,Zt,ue,v,D,G])}function J(M,U,W,j,Q={}){let lt=t,ut=on(U),Mt=ti(j,.05,1.5),ht=lt.createOscillator(),Pt=lt.createOscillator(),Xt=lt.createGain(),$t=lt.createBiquadFilter(),Zt=lt.createGain();ht.type="sawtooth",ht.frequency.value=ut,ht.detune.value=-6,Pt.type="square",Pt.frequency.value=ut,Pt.detune.value=7,Xt.gain.value=.5,$t.type="lowpass",$t.Q.value=2;let ue=Ri(Q.bright,1),v=Q.smooth?.08:.012,D=Math.max(W,v+.08);$t.frequency.setValueAtTime(800+700*Mt,M),$t.frequency.exponentialRampToValueAtTime((2500+1500*Mt)*ue,M+Math.max(.04,v+.02)),$t.frequency.exponentialRampToValueAtTime(1200,M+D);let G=.085*Mt,F=Math.min(Math.max(v+.04,.07),D*.7),V=Math.max(D-.04,F+.01);Zt.gain.setValueAtTime(1e-4,M),Zt.gain.exponentialRampToValueAtTime(G,M+v),Zt.gain.exponentialRampToValueAtTime(G*.72,M+F),Zt.gain.setValueAtTime(G*.68,M+V),Zt.gain.exponentialRampToValueAtTime(1e-4,M+V+.07),ht.connect($t),Pt.connect(Xt),Xt.connect($t),$t.connect(Zt),Zt.connect(a);let mt=[ht,Pt,Xt,$t,Zt],Ft=Ri(Q.echo,.25);if(Ft>0){let Rt=lt.createGain();Rt.gain.value=Ft,Zt.connect(Rt),Rt.connect(c),mt.push(Rt)}let xt=M+V+.09;if(Ri(Q.vib,0)>0){let Rt=lt.createOscillator(),Bt=lt.createGain();Rt.frequency.value=5.4,Bt.gain.value=Q.vib,Rt.connect(Bt),Bt.connect(ht.detune),Bt.connect(Pt.detune),Rt.start(M+Math.min(.12,D*.2)),Rt.stop(xt),mt.push(Rt,Bt)}ht.start(M),Pt.start(M),ht.stop(xt),Pt.stop(xt),I(Pt,mt)}function Dt(M,U,W,j=1,Q={}){let lt=t,ut=lt.createBiquadFilter();ut.type="lowpass",ut.Q.value=.7;let Mt=Ri(Q.cutoff,900),ht=Ri(Q.attack,.18);ut.frequency.setValueAtTime(Mt,M),ut.frequency.linearRampToValueAtTime(Mt*1.3,M+W*.5);let Pt=lt.createGain(),Xt=.05*ti(j,.1,2)*Ri(Q.level,1)*(4/Math.sqrt(Math.max(1,U.length))),$t=Math.max(ht+.05,W-.1);Pt.gain.setValueAtTime(1e-4,M),Pt.gain.exponentialRampToValueAtTime(Math.max(5e-4,Xt),M+ht),Pt.gain.setValueAtTime(Math.max(5e-4,Xt),M+$t),Pt.gain.exponentialRampToValueAtTime(1e-4,M+W+.22),ut.connect(Pt),Pt.connect(a);let Zt=[ut,Pt],ue=M+W+.25,v=null;for(let D of U)for(let G of[-8,8]){let F=lt.createOscillator();F.type="sawtooth",F.frequency.value=on(D),F.detune.value=G,F.connect(ut),F.start(M),F.stop(ue),Zt.push(F),v=F}v&&I(v,Zt)}function wt(M,U,W,j,Q,lt){let ut=t,Mt=[],ht=ut.createOscillator();ht.type=lt.wave||"sawtooth",ht.frequency.setValueAtTime(W*1.05,M),ht.frequency.exponentialRampToValueAtTime(W,M+Math.min(.045,U*.4)),ht.frequency.exponentialRampToValueAtTime(W*.93,M+U);let Pt=ut.createBiquadFilter();Pt.type="lowpass",Pt.frequency.value=2600,Pt.Q.value=.5,ht.connect(Pt),Mt.push(ht,Pt);let Xt=ut.createGain(),$t=Math.min(.018,U*.3),Zt=Math.max(4e-4,Q);Xt.gain.setValueAtTime(1e-4,M),Xt.gain.exponentialRampToValueAtTime(Zt,M+$t),Xt.gain.setValueAtTime(Zt*.85,M+Math.max($t+.01,U-.03)),Xt.gain.exponentialRampToValueAtTime(1e-4,M+U),Mt.push(Xt);let ue=sd[j.v]||sd.A,v=[5.5,7.5,8.5],D=[1,.65,.32];for(let F=0;F<3;F++){let V=ut.createBiquadFilter(),mt=ut.createGain();V.type="bandpass",V.frequency.setValueAtTime(ue[F]*(.95+Math.random()*.1),M),V.Q.value=v[F],mt.gain.value=D[F],Pt.connect(V),V.connect(mt),mt.connect(Xt),Mt.push(V,mt)}Xt.connect(l);let G=j.on||"";if(!lt.noCons&&"SPTKFBCH".indexOf(G)>=0){let F=Q/.22;"SCH".indexOf(G)>=0?C(M,.03,.035*F,{type:"bandpass",freq:4600,q:1.8,attack:.004,dest:l}):C(M,.022,.026*F,{type:"bandpass",freq:1900,q:1.4,attack:.001,dest:l})}ht.start(M),ht.stop(M+U+.02),I(ht,Mt)}function Jt(M,U,W={}){if(M<S)return 0;let j=yx(U);if(!j.length)return 0;let Q=ti(Ri(W.rate,1),.6,2.2),lt=ti(Ri(W.pitch,128),60,320),ut=Ri(W.bend,-.06),Mt=ti(Ri(W.vol,1),.2,1.5)*.22,ht=M,Pt=ht,Xt=j.length-1;for(let Zt=0;Zt<j.length;Zt++){let ue=j[Zt],v=Xt>0?Zt/Xt:0,D=(xx[ue.v]||.1)*(Zt===Xt?1.28:1)/Q,G=lt*(1+ut*v)*(Zt&1?1.035:.975);Zt===Xt&&Xt>0&&(G*=.94),wt(ht,D,G,ue,Mt,W),ht+=D+.016/Q}let $t=ht-Pt;return S=Pt+Math.max(.18,$t*.8),$t}function ce(M,U,W){let j=U.notes||[];switch(U.sting){case"brass":k(M,j,U.len||.42,1.15*W,r),R(M,.5,.25*W,{type:"sine",freq:110,freqEnd:40,glide:.16,attack:.005});break;case"horn":k(M,j,U.len||.5,.95*W,r),(U.len||.5)>.7&&k(M+.42,j,.6,1*W,r);break;case"arp":j.forEach((Q,lt)=>{R(M+lt*.06,.14,.13*W,{type:"square",freq:on(Q),attack:.004,filter:"lowpass",cutoff:3600,cutoffEnd:1800,pan:lt%2?.22:-.22}),R(M+lt*.06,.11,.07*W,{type:"triangle",freq:on(Q+12),attack:.003})});break;case"stab":j.forEach((Q,lt)=>{R(M+lt*.085,.17,.095*W,{type:"sawtooth",freq:on(Q),attack:.004,filter:"lowpass",cutoff:1500,cutoffEnd:420,q:3}),k(M+lt*.085,[Q,Q+7],.1,.6*W,r)});break;case"zip":R(M,.1,.14*W,{type:"square",freq:850,freqEnd:2400,attack:.004,filter:"lowpass",cutoff:3200,pan:-.15}),R(M+.085,.15,.14*W,{type:"square",freq:2400,freqEnd:620,attack:.004,filter:"lowpass",cutoff:3200,pan:.15}),R(M+.085,.15,.085*W,{type:"sine",freq:1200,freqEnd:310,attack:.004});break;case"siren":[0,.16,.32,.48].forEach((Q,lt)=>{let ut=j[Math.min(lt,j.length-1)]+12;R(M+Q,lt===3?.3:.17,.13*W,{type:"square",freq:on(ut-2),freqEnd:on(ut+2),attack:.01,filter:"lowpass",cutoff:3e3,q:1.5})});break;case"punch":k(M,[j[0],j[0]+7,j[1]],.2,.85*W,r),R(M,.25,.2*W,{type:"sine",freq:120,freqEnd:48,glide:.08,attack:.004});break;default:j.forEach((Q,lt)=>N(M+lt*.13,on(Q),.2*W));break}}function ee(M,U){let W=_x[U];if(!W){U&&Jt(M,String(U));return}M<L||(L=M+.16,ce(M,W,1),Jt(M+.02,W.text,{pitch:W.pitch,rate:W.rate,bend:W.bend,vol:W.vol}))}let Ut=M=>(...U)=>{if(!(!t||t.state!=="running"||f))try{M(t.currentTime+.005,...U)}catch{}};function Re(M){R(M,.055,.095,{type:"square",freq:880,freqEnd:1080,attack:.002,filter:"lowpass",cutoff:2600}),C(M,.02,.03,{type:"highpass",freq:5200,attack:.001})}function Ge(M){R(M,.075,.085,{type:"square",freq:660,freqEnd:990,attack:.003,filter:"lowpass",cutoff:3200}),R(M+.06,.13,.095,{type:"square",freq:990,freqEnd:1480,attack:.003,filter:"lowpass",cutoff:3600}),R(M+.06,.13,.05,{type:"triangle",freq:1320,attack:.003})}function we(M){R(M,.08,.1,{type:"square",freq:540,freqEnd:400,attack:.003,filter:"lowpass",cutoff:1900}),R(M+.06,.11,.095,{type:"square",freq:400,freqEnd:250,attack:.003,filter:"lowpass",cutoff:1500})}function Ui(M,U=.5){let W=ti(Ri(Number(U),.5),.08,1),j=fe(.95,1.06);R(M,.17,.62*W,{type:"sine",freq:150*j,freqEnd:52*j,glide:.085,attack:.004}),R(M,.05,.09*W,{type:"triangle",freq:225*j,freqEnd:170*j,attack:.002}),C(M,.055,.2*W,{type:"lowpass",freq:420,freqEnd:180,q:.7,attack:.002})}function Ye(M){let U=fe(420,500),W=[1,1.63,2.41,3.37,4.63,6.05];for(let j=0;j<W.length;j++)R(M+fe(0,.004),.42/(1+j*.55),.17/(1+j*.5),{type:"sine",freq:U*W[j]*(1+fe(-.02,.02)),attack:.001,pan:fe(-.3,.3)});R(M,.075,.1,{type:"triangle",freq:U*.5,freqEnd:U*.42,attack:.001}),C(M,.055,.09,{type:"bandpass",freq:fe(3e3,3800),q:3.5,attack:.001})}function bi(M){R(M,.2,.38,{type:"triangle",freq:130,freqEnd:68,glide:.06,attack:.003}),R(M,.1,.16,{type:"sine",freq:236,freqEnd:190,glide:.05,attack:.002}),C(M,.12,.2,{type:"bandpass",freq:780,freqEnd:520,q:1.3,attack:.002}),C(M,.04,.07,{type:"highpass",freq:2800,q:.7,attack:.001})}function Mi(M){let U=fe(-.12,.12);C(M,.36,.82,{type:"bandpass",freq:5400,freqEnd:1900,q:.8,attack:.055,pan:U}),C(M+.02,.26,.26,{type:"highpass",freq:4200,q:.5,attack:.05,pan:-U}),C(M+.12,.16,.18,{type:"bandpass",freq:7200,freqEnd:5200,q:1.2,attack:.02})}function Si(M){R(M,.55,.78,{type:"sine",freq:110,freqEnd:36,glide:.16,attack:.004}),R(M,.2,.35,{type:"triangle",freq:150,freqEnd:60,glide:.07,attack:.003}),C(M,.16,.38,{type:"lowpass",freq:900,freqEnd:200,q:.8,attack:.003}),C(M,.09,.22,{type:"bandpass",freq:1300,freqEnd:700,q:1.1,attack:.002});for(let U=0;U<5;U++)R(M+.01+U*fe(.04,.075),fe(.12,.25),fe(.06,.11),{type:"triangle",freq:fe(520,1400),freqEnd:fe(460,900),glide:.08,attack:.002,pan:fe(-.35,.35)});k(M+.02,[50,57,62,65,69],.42,.85,r),$(M+.02,.85,1)}function B(M){C(M,.17,.34,{type:"bandpass",freq:380,freqEnd:1300,q:1.3,attack:.04}),R(M,.14,.13,{type:"sine",freq:170,freqEnd:280,attack:.02})}function Ti(M){let U=fe(.92,1.08);R(M,.14,.26,{type:"sine",freq:96*U,freqEnd:44*U,glide:.07,attack:.004}),C(M,.07,.1,{type:"lowpass",freq:380,q:.8,attack:.003}),Math.random()<.25&&C(M+.01,.05,.035,{type:"bandpass",freq:2700,freqEnd:3300,q:4,attack:.005})}function Le(M){C(M,.16,.42,{type:"bandpass",freq:700,freqEnd:1700,q:1.8,attack:.03,pan:fe(-.25,.25)}),R(M+.01,.07,.16,{type:"triangle",freq:240,freqEnd:160,attack:.004})}function De(M){C(M,.11,.42,{type:"bandpass",freq:3e3,freqEnd:5600,q:1.6,attack:.02,pan:-.2}),C(M+.07,.13,.38,{type:"bandpass",freq:5200,freqEnd:2200,q:1.6,attack:.01,pan:.2}),R(M+.07,.1,.11,{type:"square",freq:1100,freqEnd:1650,attack:.003,filter:"lowpass",cutoff:3e3}),R(M,.05,.1,{type:"triangle",freq:700,freqEnd:1100,attack:.002})}function Lt(M){R(M,.22,.42,{type:"sine",freq:118,freqEnd:46,glide:.08,attack:.004}),R(M,.1,.12,{type:"triangle",freq:210,freqEnd:90,glide:.06,attack:.003}),C(M,.2,.22,{type:"lowpass",freq:620,freqEnd:260,q:1.1,attack:.012}),C(M+.02,.11,.1,{type:"bandpass",freq:1200,freqEnd:700,q:1.4,attack:.01})}function Ve(M){C(M,.09,.5,{type:"bandpass",freq:1900,freqEnd:900,q:1.1,attack:.001}),C(M,.04,.2,{type:"highpass",freq:3600,q:.7,attack:.001}),R(M,.16,.34,{type:"sine",freq:230,freqEnd:62,glide:.07,attack:.002}),R(M,.07,.12,{type:"square",freq:420,freqEnd:210,glide:.05,attack:.001,filter:"lowpass",cutoff:1500})}function jt(M){C(M,.14,.36,{type:"bandpass",freq:900,freqEnd:2600,q:1.4,attack:.03}),R(M,.08,.11,{type:"sine",freq:520,freqEnd:880,attack:.01})}function ne(M){C(M,.1,.28,{type:"bandpass",freq:1e3,freqEnd:650,q:1.5,attack:.003}),R(M,.1,.22,{type:"sine",freq:210,freqEnd:120,attack:.003}),C(M+.04,.26,.42,{type:"bandpass",freq:4800,freqEnd:2200,q:.9,attack:.04})}function P(M){z(M,.85,.9,[[146,.45,"sawtooth"],[148.2,.45,"sawtooth"],[220,.35,"sawtooth"],[73.4,.45,"square"]])}function T(M){z(M,.36,.7,[[233.1,.5,"sawtooth"],[235.4,.4,"sawtooth"],[349.2,.35,"sawtooth"],[116.5,.4,"square"]])}function Y(M){let U=[[110,.45,"sawtooth"],[110.8,.4,"sawtooth"],[73.4,.45,"square"],[146.8,.3,"sawtooth"],[220,.22,"sawtooth"]];z(M,.5,1,U),z(M+.58,1.15,1,U),$(M+.55,1.1,1.8)}function ft(M){X(M,.13,.9),X(M+.2,.42,1)}function at(M){C(M,.55,.38,{type:"bandpass",freq:260,freqEnd:1900,q:.7,attack:.12,hold:.05}),R(M,.5,.32,{type:"sine",freq:110,freqEnd:44,glide:.2,attack:.06}),C(M+.05,.7,.21,{type:"highpass",freq:2600,q:.5,attack:.12});for(let U=0;U<9;U++)C(M+fe(.18,.85),fe(.02,.05),fe(.06,.14),{type:"bandpass",freq:fe(2200,5200),q:2.2,attack:.001,pan:fe(-.4,.4)})}function vt(M,U,W){$(M,U,W)}function Ct(M){C(M,.65,.46,{type:"bandpass",freq:620,freqEnd:330,q:2.2,attack:.07,hold:.05,dest:o}),C(M,.6,.22,{type:"bandpass",freq:1150,freqEnd:760,q:3,attack:.06,hold:.04,dest:o,pan:.25}),R(M,.5,.09,{type:"sine",freq:300,freqEnd:190,attack:.06,dest:o})}function it(M){C(M,.95,.42,{type:"bandpass",freq:420,freqEnd:180,q:2,attack:.1,hold:.12,dest:o}),C(M,.9,.2,{type:"bandpass",freq:700,freqEnd:360,q:2.6,attack:.12,hold:.1,dest:o,pan:-.3}),R(M,.8,.14,{type:"sine",freq:150,freqEnd:88,attack:.1,dest:o})}function nt(M){R(M,.035,.11,{type:"square",freq:1180,freqEnd:980,attack:.001,filter:"lowpass",cutoff:2600}),C(M,.018,.06,{type:"bandpass",freq:3200,q:2,attack:.001})}function At(M,U=!1){U?(R(M,.38,.18,{type:"square",freq:1320,attack:.004,filter:"lowpass",cutoff:3200}),R(M,.38,.16,{type:"sine",freq:660,attack:.004})):(R(M,.13,.15,{type:"square",freq:880,attack:.003,filter:"lowpass",cutoff:2600}),R(M,.13,.08,{type:"sine",freq:1760,attack:.003}))}function O(M,U){Jt(M,U)}function st(M,U){ee(M,U)}function tt(){if(d||!t||t.state!=="running")return;let M=t,U=M.createGain();U.gain.value=1e-4;let W=M.createBiquadFilter();W.type="bandpass",W.frequency.value=420,W.Q.value=.45;let j=M.createBiquadFilter();j.type="lowpass",j.frequency.value=900,j.Q.value=.5;let Q=M.createBufferSource();Q.buffer=h.white,Q.loop=!0,Q.connect(W),W.connect(j),j.connect(U),U.connect(o),Q.start(0,Math.random()*2);let lt=M.createGain();lt.gain.value=1e-4;let ut=M.createBiquadFilter();ut.type="bandpass",ut.frequency.value=1500,ut.Q.value=.9;let Mt=M.createBufferSource();Mt.buffer=h.pink,Mt.loop=!0,Mt.connect(ut),ut.connect(lt),lt.connect(o),Mt.start(0,Math.random()*2),d={g1:U,g2:lt,bp1:W,bp2:ut,lp1:j,s1:Q,s2:Mt}}function bt(){if(!d||!t)return;let M=t.currentTime,U=.2,W=g;d.g1.gain.setTargetAtTime(.012+.25*Math.pow(W,1.35),M,U),d.g2.gain.setTargetAtTime(.004+.12*Math.pow(W,1.7),M,U),d.bp1.frequency.setTargetAtTime(330+390*W,M,U),d.lp1.frequency.setTargetAtTime(620+1100*W,M,U),d.bp2.frequency.setTargetAtTime(1250+950*W,M,U)}function gt(){if(u||!t||t.state!=="running")return;let M=t,U=M.createGain();U.gain.value=1e-4,U.connect(r);let W=M.createBufferSource();W.buffer=h.brown,W.loop=!0;let j=M.createBiquadFilter();j.type="lowpass",j.frequency.value=420,j.Q.value=.7;let Q=M.createGain();Q.gain.value=1e-4,W.connect(j),j.connect(Q),Q.connect(U);let lt=M.createBufferSource();lt.buffer=h.white,lt.loop=!0;let ut=M.createBiquadFilter();ut.type="bandpass",ut.frequency.value=2600,ut.Q.value=.7;let Mt=M.createGain();Mt.gain.value=1e-4,lt.connect(ut),ut.connect(Mt),Mt.connect(U);let ht=M.createOscillator(),Pt=M.createGain();ht.frequency.value=7.1,Pt.gain.value=0,ht.connect(Pt),Pt.connect(U.gain),W.start(0,Math.random()*1.5),lt.start(0,Math.random()*2),ht.start(),u={bus:U,s1:W,s2:lt,roarF:j,roarG:Q,hissF:ut,hissG:Mt,flick:ht,flickG:Pt}}function _t(){if(!u||!t)return;let M=t.currentTime,U=ti(m,0,1),W=u;W.bus.gain.setTargetAtTime(U>.001?.06*U+.3*U*U:1e-4,M,.1),W.roarG.gain.setTargetAtTime(.2+.6*U,M,.15),W.roarF.frequency.setTargetAtTime(240+520*U,M,.18),W.hissG.gain.setTargetAtTime(.04+.22*U,M,.12),W.hissF.frequency.setTargetAtTime(1700+1900*U,M,.18),W.flickG.gain.setTargetAtTime(U>.001?.05+.1*U:0,M,.2)}function Gt(){!t||t.state!=="running"||(d||(tt(),bt()),!u&&m>.001&&(gt(),_t()))}function he(M){if(g>.5){if(M>=E){let U=.4+(g-.45)*3.2;E=M+(.35+Math.random()*.9)/U;let W=M+.03,j=Math.random();j<.62?q(W,.4+Math.random()*.35+(g-.5)*.5,o):j<.86?rt(W,.5+Math.random()*.5):(q(W,.75,o),q(W+fe(.08,.2),.65,o))}}else E=M+.4;if(m>.04&&u){if(M>=_){_=M+(.05+Math.random()*.16)/(.4+m);let U=M+.02,W=1+(Math.random()*2|0);for(let j=0;j<W;j++)C(U+j*fe(.008,.03),fe(.015,.045),fe(.04,.1)*m,{type:"bandpass",freq:fe(1900,5200),q:2.4,attack:.001,pan:fe(-.5,.5)})}}else _=M+.1}function dt(M=.05){if(!t||!a)return;let U=t.currentTime,W=y&&!f?.5+.16*x:0;try{a.gain.cancelScheduledValues(U),a.gain.setTargetAtTime(W,U,M)}catch{}}function qt(M,U){let W=A,j=ti(x,0,1),Q=M&15,lt=M>>4&7,ut=hx[lt&3],Mt=lt&1,ht=fx[W];if(!ht)return;Q===0&&lt===0&&yt(U,W==="final"?1.1:.8),W==="final"&&Q===0&&lt===4&&yt(U,.9),ht.kick[Q]!=null&&et(U,ht.kick[Q]),Mt&&ht.kickOdd&&ht.kickOdd[Q]!=null&&et(U,ht.kickOdd[Q]),!Mt&&ht.kickEven&&ht.kickEven[Q]!=null&&et(U,ht.kickEven[Q]),ht.snare[Q]!=null&&Z(U,ht.snare[Q]),ht.clap[Q]!=null&&(j>.3||W!=="game")&&Tt(U,ht.clap[Q]*(.55+.45*j)),ht.stick&&ht.stick[Q]!=null&&pt(U,ht.stick[Q]),ht.ghostSnare&&ht.ghostSnare[Q]!=null&&j>.35&&Mt&&Z(U,ht.ghostSnare[Q]);let Pt=ht.open&&ht.open[Q];Pt!=null&&j>.3&&It(U,!0,Pt*(.6+.4*j),-.15);let Xt=ht.hats[Q];Xt!=null&&Pt==null&&It(U,!1,Xt*(.65+.35*j),Q%4===2?-.2:.18),ht.ghostHat&&ht.ghostHat[Q]!=null&&j>(W==="final"?.2:.4)&&It(U,!1,ht.ghostHat[Q]*j,Q&1?.25:-.25),(W==="game"||W==="final")&&(lt===3||lt===7)&&(Q===13&&Z(U,.4),Q===14&&(K(U,165,.55),Z(U,.5)),Q===15&&(K(U,120,.7),Z(U,.7),W==="final"&&K(U,92,.5)),W==="final"&&lt===7&&Q===12&&K(U,200,.5)),(W==="final"&&Q===8&&(lt===3||lt===7)||W==="game"&&lt===7&&Q===8)&&Et(U,zi*8);let $t=dx[W],Zt=$t[Mt&&$t.length>1?1:0],ue=Zt[Q];if(ue>=0){let G=Q===0?1:ue===12||ue===7?.86:.78,F=W==="film"?2.3:ue===12&&W!=="menu"?.95:1.55;W==="game"&&Q===0&&(F=1.8);let V=G*(W==="final"?1.05:W==="film"?.92:.95)*(.8+.2*j);ct(U,ut.root+ue,zi*F,V,W==="final"?1.15:W==="film"?.8:1)}Q===0&&(W==="menu"?Dt(U,ut.tones,zi*15,.85,{attack:.14,cutoff:900}):W==="film"?Dt(U,[ut.root+12,...ut.tones,ut.tones[2]+12,ut.tones[3]+12],zi*15.2,1.1,{attack:.26,cutoff:780}):W==="game"?(lt&3)===0&&Dt(U,ut.tones,zi*15.2,.75,{attack:.2,cutoff:820}):W==="final"&&(lt&3)===0&&Dt(U,[...ut.tones,ut.tones[3]+12],zi*15.2,1,{attack:.12,cutoff:1e3}));let v=id[W][Mt?1:0]||id[W][0];for(let G of v){if(G[0]!==Q)continue;let F=W==="film"?[...ut.tones,ut.tones[3]+12]:ut.tones,V=G[2]*(.55+.5*j)*(W==="final"?1.12:W==="film"?.95:1);k(U,F,zi*G[1]*.86+.03,V,a)}let D=gx[W][M&63];if(D&&D.length)for(let G of D){let F=G[3]*(W==="game"?.78:W==="final"?.95:W==="film"?.9:.92)*(.75+.25*j);W==="film"?J(U,G[1],zi*G[2]*.96,F,{smooth:!0,vib:13,echo:.5,bright:.82}):(J(U,G[1],zi*G[2]*.86,F,{echo:W==="menu"?.36:.24}),W==="final"&&G[3]>=.85&&J(U,G[1]+12,zi*G[2]*.7,F*.42,{echo:.18,bright:1.2}))}}function oe(){if(t)try{if(t.state!=="running"||f){w=0;return}Gt();let M=t.currentTime;if(y&&A!=="off"){(w<=0||w<M-.03)&&(w=M+.07);let U=0;for(;w<M+cx&&U++<8;)qt(b,w),b++,w+=zi}he(M)}catch{}}function Nt(){if(t)return t;try{let M=new s;t=M,e=M.createGain(),e.gain.value=1;let U=M.createDynamicsCompressor();U.threshold.value=-14,U.knee.value=22,U.ratio.value=3.5,U.attack.value=.004,U.release.value=.22,i=M.createGain(),i.gain.value=f?0:p,n=M.createAnalyser(),n.fftSize=1024,n.smoothingTimeConstant=.78,e.connect(U),U.connect(i),i.connect(n),n.connect(M.destination),r=M.createGain(),r.gain.value=.9,r.connect(e),o=M.createGain(),o.gain.value=.85,o.connect(e),a=M.createGain(),a.gain.value=1e-4,a.connect(e),l=M.createGain(),l.gain.value=1;let W=M.createBiquadFilter();W.type="highpass",W.frequency.value=150;let j=M.createWaveShaper();j.curve=ad(1.7);let Q=M.createBiquadFilter();Q.type="lowpass",Q.frequency.value=4200,l.connect(W),W.connect(j),j.connect(Q),Q.connect(e),h={white:zc(M,3,"white"),pink:zc(M,3,"pink"),brown:zc(M,2,"brown")},c=M.createDelay(1),c.delayTime.value=zi*2;let lt=M.createGain();lt.gain.value=.28;let ut=M.createBiquadFilter();ut.type="lowpass",ut.frequency.value=2300;let Mt=M.createGain();Mt.gain.value=.3,c.connect(ut),ut.connect(lt),lt.connect(c),ut.connect(Mt),Mt.connect(a);try{M.onstatechange=()=>{try{M.state==="running"&&(Gt(),y&&dt(.06))}catch{}}}catch{}setInterval(oe,25);try{let ht=M.resume();ht&&typeof ht.catch=="function"&&ht.catch(()=>{})}catch{}}catch{return t=null,null}return t}function be(){let M=Nt();if(!M)return!1;let U=!1;try{if(M.state!=="running"){let W=M.resume();U=!0,W&&typeof W.catch=="function"&&W.catch(()=>{})}}catch{}try{Gt()}catch{}if(M.state==="running")return!0;try{let W=typeof navigator<"u"&&navigator.userActivation;return!!(U&&W&&W.isActive)}catch{return!1}}function $e(){return!!t&&t.state==="running"}function ji(M){if(f=!!M,!(!t||!i))try{let U=t.currentTime;i.gain.cancelScheduledValues(U),i.gain.setTargetAtTime(f?0:p,U,.015),dt(.05)}catch{}}function jr(M){if(p=ml(M,p),!(!t||!i||f))try{let U=t.currentTime;i.gain.cancelScheduledValues(U),i.gain.setTargetAtTime(p,U,.02)}catch{}}function Js(M){if(M!=="menu"&&M!=="game"&&M!=="film"&&M!=="final"){Qr();return}if(!(y&&A===M))if(A=M,y=!0,b=0,x=ux[M].intensity,w=0,dt(.06),t&&t.state!=="running")try{let U=t.resume();U&&typeof U.catch=="function"&&U.catch(()=>{})}catch{}else Gt()}function Qr(){y=!1,A="off",b=0,w=0,dt(.045)}function ta(M){x=ml(M,x),dt(.12)}function ea(M){if(g=ml(M,g),!!t)try{t.state==="running"&&(tt(),bt())}catch{}}function ln(M){if(m=ml(M,m),!!t)try{t.state==="running"&&(m>.001&&gt(),_t())}catch{}}return Nt(),{unlock:be,isRunning:$e,setMuted:ji,setVolume:jr,getContext:()=>t,getAnalyser:()=>n,startMusic:Js,stopMusic:Qr,setIntensity:ta,setHype:ea,setFire:ln,uiMove:Ut(Re),uiSelect:Ut(Ge),uiBack:Ut(we),bounce:Ut(Ui),rim:Ut(Ye),backboard:Ut(bi),swish:Ut(Mi),dunk:Ut(Si),jump:Ut(B),land:Ut(Ti),pass:Ut(Le),steal:Ut(De),shove:Ut(Lt),block:Ut(Ve),shootRelease:Ut(jt),layup:Ut(ne),buzzer:Ut(P),shotclockBuzzer:Ut(T),finalBuzzer:Ut(Y),tipWhistle:Ut(ft),fireIgnite:Ut(at),crowdCheer:Ut(vt),crowdOoh:Ut(Ct),crowdGroan:Ut(it),tick:Ut(nt),countdownBeep:Ut(At),callout:Ut(st),say:Ut(O)}}var cd={up:["KeyW"],down:["KeyS"],left:["KeyA"],right:["KeyD"],shoot:["KeyJ","Space"],pass:["KeyK","KeyE"],turbo:["KeyL","ShiftLeft"],hustle:["KeyI","KeyQ","KeyF"]},hd={up:["ArrowUp"],down:["ArrowDown"],left:["ArrowLeft"],right:["ArrowRight"],shoot:["Period","Numpad1"],pass:["Slash","Numpad2"],turbo:["ShiftRight","Numpad3"],hustle:["Comma","Numpad4"]};function Hc(){return{x:0,y:0,shoot:!1,pass:!1,hustle:!1,turbo:!1,pause:!1,shootRaw:!1}}var xl=class{constructor(){this.keys=new Set,this.edgeCodes=new Set,this.padPrev=[{},{}],this.gamepadMode=!1,this.p1=this.makePlayerState(),this.p2=this.makePlayerState(),this.global={confirm:!1,pause:!1,back:!1,mute:!1,any:!1,up:!1,down:!1,left:!1,right:!1},this.onFirstGesture=null,this._gestured=!1,window.addEventListener("keydown",t=>{["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Slash","Quote","Tab"].includes(t.code)&&t.preventDefault(),t.repeat||(this.keys.add(t.code),this.edgeCodes.add(t.code)),this.gesture()}),window.addEventListener("keyup",t=>{this.keys.delete(t.code)}),window.addEventListener("blur",()=>{this.keys.clear()}),window.addEventListener("pointerdown",()=>this.gesture()),window.addEventListener("touchstart",()=>this.gesture(),{passive:!0}),window.addEventListener("gamepadconnected",()=>{this.gamepadMode=!0})}gesture(){this._gestured||(this._gestured=!0,this.onFirstGesture&&this.onFirstGesture()),this.onGesture&&this.onGesture()}makePlayerState(){return{x:0,y:0,shoot:!1,shootPressed:!1,shootReleased:!1,shootHeldTime:0,passPressed:!1,turbo:!1,turboPressed:!1,hustlePressed:!1,_prev:{shoot:!1,pass:!1,hustle:!1,turbo:!1}}}readPad(t){let e=navigator.getGamepads?navigator.getGamepads():[],i=e&&e[t],n=Hc();if(!i||!i.connected)return n;let r=i.axes[0]||0,a=i.axes[1]||0,o=.24,l=Math.hypot(r,a);if(l>o){let d=Math.min(1,(l-o)/(1-o))/l;n.x=r*d,n.y=a*d}let c=d=>!!(i.buttons[d]&&(i.buttons[d].pressed||i.buttons[d].value>.45));c(14)&&(n.x-=1),c(15)&&(n.x+=1),c(12)&&(n.y-=1),c(13)&&(n.y+=1);let h=Math.hypot(n.x,n.y);return h>1&&(n.x/=h,n.y/=h),n.shoot=c(0),n.pass=c(1),n.hustle=c(2),n.turbo=c(7)||c(5)||c(6)||c(4),n.pause=c(9),n.confirm=c(0)||c(9),n.dpad={up:c(12),down:c(13),left:c(14),right:c(15)},n}readPlayer(t,e,i){let n=c=>c.some(h=>this.keys.has(h)),r=(n(t.right)?1:0)-(n(t.left)?1:0),a=(n(t.down)?1:0)-(n(t.up)?1:0),o=Math.hypot(r,a);o>1&&(r/=o,a/=o);let l={x:r,y:a,shoot:n(t.shoot),pass:n(t.pass),turbo:n(t.turbo),hustle:n(t.hustle)};if(i){let c=this.readPad(e);Math.abs(c.x)+Math.abs(c.y)>.02&&(l.x=c.x,l.y=c.y),l.shoot=l.shoot||c.shoot,l.pass=l.pass||c.pass,l.turbo=l.turbo||c.turbo,l.hustle=l.hustle||c.hustle,l._pad=c}return l}sample(t){let e=navigator.getGamepads?navigator.getGamepads():[],i=[];for(let g=0;g<4;g++)i.push(!!(e&&e[g]&&e[g].connected&&e[g].mapping!==""));let n=this.readPlayer(cd,0,!0);!i[0]&&i[1]&&n._pad&&Math.abs(n._pad.x)+Math.abs(n._pad.y)+(n._pad.shoot?1:0)>0;let r=this.readPlayer(hd,1,!0);this.updatePlayerState(this.p1,n),this.updatePlayerState(this.p2,r);let a=this.edgeCodes,o=n._pad||Hc(),l=r._pad||Hc(),c=(g,m)=>{let x=navigator.getGamepads?navigator.getGamepads():[],y=x&&x[g];if(!y||!y.connected)return!1;let A=!!(y.buttons[m]&&(y.buttons[m].pressed||y.buttons[m].value>.45)),b=`b${m}`,w=!!this.padPrev[g][b];return this.padPrev[g][b]=A,A&&!w},h=g=>{let m=navigator.getGamepads?navigator.getGamepads():[],x=m&&m[g];return!x||!x.connected?{up:!1,down:!1,left:!1,right:!1,confirm:!1,pause:!1}:{up:c(g,12),down:c(g,13),left:c(g,14),right:c(g,15),confirm:c(g,0)||c(g,9),pause:c(g,9)}},d=h(0),u=h(1),f=c(0,0)||c(0,1)||c(0,9)||c(1,0),p=g=>g.some(m=>a.has(m));this.global.confirm=p(["Enter","NumpadEnter"])||d.confirm||u.confirm,this.global.pause=p(["Escape","KeyP"])||d.pause||u.pause,this.global.back=p(["Escape","Backspace"])||d.pause||u.pause,this.global.mute=p(["KeyM"]),this.global.any=a.size>0||f,this.global.up=p(["ArrowUp","KeyW"])||d.up,this.global.down=p(["ArrowDown","KeyS"])||d.down,this.global.left=p(["ArrowLeft","KeyA"])||d.left,this.global.right=p(["ArrowRight","KeyD"])||d.right,a.clear()}updatePlayerState(t,e){let i=t._prev;t.x=e.x,t.y=e.y,t.shoot=e.shoot,t.shootPressed=e.shoot&&!i.shoot,t.shootReleased=!e.shoot&&i.shoot,t.passPressed=e.pass&&!i.pass,t.hustlePressed=e.hustle&&!i.hustle,t.turbo=e.turbo,t.turboPressed=e.turbo&&!i.turbo,t._prev={shoot:e.shoot,pass:e.pass,hustle:e.hustle,turbo:e.turbo}}get(t){return t===1?this.p2:this.p1}flush(){this.edgeCodes.clear();for(let t of[this.p1,this.p2])t.shootPressed=!1,t.shootReleased=!1,t.passPressed=!1,t.hustlePressed=!1,t.turboPressed=!1;this.global.confirm=!1,this.global.pause=!1,this.global.back=!1,this.global.mute=!1,this.global.any=!1,this.global.up=!1,this.global.down=!1,this.global.left=!1,this.global.right=!1,this.refreshPrev()}refreshPrev(){let t=this.readPlayer(cd,0,!0),e=this.readPlayer(hd,1,!0);this.p1._prev={shoot:t.shoot,pass:t.pass,hustle:t.hustle,turbo:t.turbo},this.p2._prev={shoot:e.shoot,pass:e.pass,hustle:e.hustle,turbo:e.turbo};for(let i=0;i<2;i++){this.padPrev[i]={};let n=navigator.getGamepads?navigator.getGamepads():[],r=n&&n[i];if(r&&r.connected)for(let a=0;a<16;a++)this.padPrev[i][`b${a}`]=!!(r.buttons[a]&&(r.buttons[a].pressed||r.buttons[a].value>.45))}}};var Gc='<svg class="flame-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.6 1.4c.4 3.3 4.5 5.2 4.5 10.2 0 4.2-2.3 8.9-5.4 8.9-2.8 0-5-2.7-5-6 0-1.6.7-3 1.8-4.2.2 1.3.9 2.2 1.8 2.6-.6-3.7.7-7 2.3-11.5zm-.5 10.7c-1 1.4-1.6 2.7-1.6 4 0 1.5.8 2.6 1.9 2.6 1.2 0 2.1-1.4 2.1-3 0-1.2-.8-2.3-2.4-3.6z" fill="currentColor"/></svg>';var vx=`
<div class="howto-card">
  <div class="howto-head">
    <div>
      <div class="kicker">HYPERCOURT LEAGUE FIELD MANUAL</div>
      <h2>HOW TO PLAY</h2>
    </div>
    <button class="btn btn-ghost" data-action="close-howto">BACK</button>
  </div>
  <div class="howto-grid">
    <div class="howto-col">
      <h3>CONTROLS</h3>
      <table class="ctrl-table">
        <thead><tr><th></th><th>PLAYER 1</th><th>PLAYER 2</th><th>GAMEPAD</th></tr></thead>
        <tbody>
          <tr><td>MOVE</td><td><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></td><td><kbd>&uarr;</kbd><kbd>&larr;</kbd><kbd>&darr;</kbd><kbd>&rarr;</kbd></td><td>LEFT STICK</td></tr>
          <tr><td>SHOOT / BLOCK / REBOUND</td><td><kbd>J</kbd> or <kbd>SPACE</kbd></td><td><kbd>.</kbd></td><td><kbd>A</kbd></td></tr>
          <tr><td>PASS / ALLEY-OOP</td><td><kbd>K</kbd></td><td><kbd>/</kbd></td><td><kbd>B</kbd></td></tr>
          <tr><td>TURBO</td><td><kbd>L</kbd> or <kbd>L-SHIFT</kbd></td><td><kbd>R-SHIFT</kbd></td><td><kbd>RT</kbd> / <kbd>RB</kbd></td></tr>
          <tr><td>STEAL / SHOVE</td><td><kbd>I</kbd></td><td><kbd>,</kbd></td><td><kbd>X</kbd></td></tr>
          <tr><td>PAUSE</td><td colspan="2"><kbd>ESC</kbd> or <kbd>P</kbd> &nbsp;\xB7&nbsp; MUTE <kbd>M</kbd></td><td>START</td></tr>
        </tbody>
      </table>
      <h3>THE RULES</h3>
      <ul class="rules-list">
        <li><b>4 quarters &times; 2:00</b> with a <b>14-second shot clock</b> and a 10-second reset on offensive boards.</li>
        <li><b>No fouls. No free throws. No mercy.</b> Shove all you like.</li>
        <li>Tied after four quarters? <b>60-second overtimes</b> until somebody breaks.</li>
        <li><b>Goaltending counts.</b> Swat a shot on its way down near the rim and the bucket is awarded.</li>
      </ul>
    </div>
    <div class="howto-col">
      <h3>THE MOVES</h3>
      <ul class="moves-list">
        <li><span class="mv">JUMP SHOT</span> Hold <kbd>SHOOT</kbd>. Release when the meter hits the <b class="green-t">GREEN</b>. The live % shows your real make chance, including release, distance, contest and fire.</li>
        <li><span class="mv">LAY-UP</span> Hold <kbd>SHOOT</kbd> in the paint without turbo (outside close-dunk range). Same green release, softer touch.</li>
        <li><span class="mv">DUNKS &times; 8</span> Press <kbd>SHOOT</kbd> close to the rim. <b>Turbo + Shoot</b> extends your takeoff range. Push toward/away from the rim or hold turbo to steer the finish: Tomahawk, Windmill, 360 Cyclone, Reverse Thunder, Two-Hand Hammer, Posterizer, Cradle Rocker, Alley-Oop Sky Slam.</li>
        <li><span class="mv">ALLEY-OOP</span> As the ballhandler, hit <kbd>PASS</kbd> while your teammate is in the lob zone. Watch for the <b>ALLEY-OOP!</b> hint.</li>
        <li><span class="mv">PASS</span> <kbd>PASS</kbd> switches your control to the receiver. Lazy passes get picked off.</li>
        <li><span class="mv">STEAL</span> On defense, press <kbd>STEAL/SHOVE</kbd> next to the ballhandler. Timing and HND vs DEF decide it; a near miss can knock the ball loose.</li>
        <li><span class="mv">SHOVE</span> On offense it clears a defender off you. On defense, hold <b>Turbo + Hustle</b> to body-check. Strong players knock people over.</li>
        <li><span class="mv">BLOCK &amp; BOARD</span> On defense press <kbd>SHOOT</kbd> to jump. Jump before the release to contest/block; grab misses at the top of your reach. Don't touch it on the way down near the rim!</li>
        <li><span class="mv">ON FIRE</span> Make three in a row with the same player. Unlimited turbo, a hotter stroke and a flaming ball. A miss puts the fire out.</li>
      </ul>
      <div class="tip-strip"><b>TRY FIRST:</b> Pick the Bay City Vipers. Turbo + Shoot from the wing with Mako Kane, then throw a lob to him with Jaxx Volt.</div>
    </div>
  </div>
</div>`,_l=class{constructor(t){this.root=t,this.handlers={},this.setup={mode:"1p",home:0,away:1,difficulty:"allstar"},this.t=0,this.queue=[],this.curCallout=null,this.curCalloutEnd=0,this.howtoOpen=!1,this.muted=!1,this.matchInfo=null,this._hudCache={},this._feedbackTimer=0,this._hintText="",this._lastHover=null,this._build(),this._bind()}_build(){this.root.innerHTML=`
    <div id="hud" class="hidden">
      <div id="fire-vignette"></div>
      <div id="scoreboard">
        <div class="sb-team home">
          <span class="sb-abbr" id="sb-home-abbr">BAY</span>
          <span class="sb-tname" id="sb-home-name">VIPERS</span>
          <span class="sb-fire" id="sb-home-fire">${Gc}<b>ON FIRE</b></span>
        </div>
        <div class="sb-score home" id="sb-home-score">0</div>
        <div class="sb-mid">
          <div class="sb-q" id="sb-quarter">1ST QUARTER</div>
          <div class="sb-clock" id="sb-clock">2:00</div>
          <div class="sb-shot" id="sb-shot"><span>SHOT</span><b id="sb-shot-val">14</b></div>
        </div>
        <div class="sb-score away" id="sb-away-score">0</div>
        <div class="sb-team away">
          <span class="sb-abbr" id="sb-away-abbr">RED</span>
          <span class="sb-tname" id="sb-away-name">COMETS</span>
          <span class="sb-fire" id="sb-away-fire">${Gc}<b>ON FIRE</b></span>
        </div>
      </div>

      <div id="callout">
        <div class="callout-main"></div>
        <div class="callout-sub"></div>
      </div>

      <div class="player-cards home" id="cards-home"></div>
      <div class="player-cards away" id="cards-away"></div>

      <div id="shotmeter">
        <div class="sm-head"><span class="sm-label"></span><span class="sm-pct"></span></div>
        <div class="sm-bar"><div class="sm-good"></div><div class="sm-green"></div><div class="sm-fill"></div><div class="sm-tick"></div></div>
        <div class="sm-tip">RELEASE IN THE GREEN</div>
      </div>

      <div id="feedback"><div class="fb-main"></div><div class="fb-sub"></div></div>
      <div id="hint"></div>
      <div id="mute-tag">MUTED</div>
    </div>

    <div id="replay-overlay">
      <div class="lb top"></div><div class="lb bottom"></div>
      <div class="replay-tag"><span class="rec-dot"></span> INSTANT REPLAY <em id="replay-angle"></em></div>
      <div class="replay-scan"></div>
    </div>

    <div id="break-overlay"><div class="break-card" id="break-card"></div></div>
    <div id="pause-overlay"></div>
    <div id="final-overlay"></div>

    <div id="menu-layer">
      <div id="pane-title" class="menu-pane">
        <div class="title-stars" aria-hidden="true"></div>
        <div class="title-top">
          <div class="league-tag">\u2605 ${$r} \u2605 &nbsp;EST. 1996</div>
          <div class="logo-wrap">
            <div class="logo-shadow">RIMFIRE</div>
            <div class="logo-main"><span class="lg-rim">RIM</span><span class="lg-fire">FIRE</span></div>
            <div class="logo-bolt b1"></div><div class="logo-bolt b2"></div>
          </div>
          <div class="tagline">2-ON-2 ARCADE HOOPS</div>
          <div class="tag-chips"><span>4 TEAMS</span><span>8 BALLERS</span><span>NO FOULS</span><span>8 DUNKS</span></div>
        </div>
        <div class="title-menu">
          <button class="btn btn-primary btn-big" data-action="start-menu"><span class="btn-k">START GAME</span><small>1P vs CPU or 2P Versus</small></button>
          <div class="title-row">
            <button class="btn btn-ghost" data-action="howto"><span class="btn-k">HOW TO PLAY</span></button>
            <button class="btn btn-ghost" data-action="watch-demo"><span class="btn-k">WATCH CPU VS CPU</span></button>
          </div>
          <div class="press-enter">PRESS <kbd>ENTER</kbd> TO START &nbsp;\xB7&nbsp; <kbd>M</kbd> MUTE &nbsp;\xB7&nbsp; CLICK OR GAMEPAD WORKS TOO</div>
        </div>
        <div class="title-foot">
          <div class="foot-ctl"><b>P1</b> WASD MOVE \xB7 <kbd>J</kbd> SHOOT \xB7 <kbd>K</kbd> PASS \xB7 <kbd>L</kbd> TURBO \xB7 <kbd>I</kbd> STEAL/SHOVE</div>
          <div class="foot-ctl"><b>P2</b> ARROWS MOVE \xB7 <kbd>.</kbd> SHOOT \xB7 <kbd>/</kbd> PASS \xB7 <kbd>R-SHIFT</kbd> TURBO \xB7 <kbd>,</kbd> STEAL/SHOVE</div>
        </div>
      </div>

      <div id="pane-setup" class="menu-pane hidden"></div>

      <div id="pane-howto" class="modal-pane hidden">${vx}</div>
    </div>
    <div id="film-shade"></div>
    `;let t=e=>this.root.querySelector(e);this.$hud=t("#hud"),this.$menu=t("#menu-layer"),this.$title=t("#pane-title"),this.$setup=t("#pane-setup"),this.$howto=t("#pane-howto"),this.$break=t("#break-overlay"),this.$pause=t("#pause-overlay"),this.$final=t("#final-overlay"),this.$callout=t("#callout"),this.$feedback=t("#feedback"),this.$shotmeter=t("#shotmeter"),this.$hint=t("#hint"),this.$replay=t("#replay-overlay"),this.$fireVignette=t("#fire-vignette"),this.$muteTag=t("#mute-tag"),this.$scoreboard=t("#scoreboard")}_bind(){this.root.addEventListener("click",t=>{let e=t.target.closest("[data-action]");if(e){t.preventDefault(),e.blur(),this._action(e.dataset.action,e);return}let i=t.target.closest("[data-side]");i&&(t.preventDefault(),this._pickTeam(i.dataset.side,parseInt(i.dataset.team,10)))}),this.root.addEventListener("pointerover",t=>{let e=t.target.closest("button");e&&e!==this._lastHover&&!e.disabled&&(this._lastHover=e,this.handlers.onHover&&this.handlers.onHover())})}on(t,e){this.handlers[t]=e}_action(t,e){switch(this.handlers.onClick&&this.handlers.onClick(t),t){case"start-menu":this.openSetup();break;case"howto":this.openHowTo();break;case"close-howto":this.closeHowTo();break;case"watch-demo":this.handlers.onDemo&&this.handlers.onDemo();break;case"go-title":this.openTitle();break;case"set-mode":{let i=e.dataset.mode;i&&(this.setup.mode=i,this.renderSetup(),this.handlers.onSetupChange&&this.handlers.onSetupChange(this.setup));break}case"set-diff":{let i=e.dataset.diff;i&&(this.setup.difficulty=i,this.renderSetup(),this.handlers.onSetupChange&&this.handlers.onSetupChange(this.setup));break}case"tipoff":this.handlers.onTipOff&&this.handlers.onTipOff({...this.setup});break;case"rematch":this.handlers.onRematch&&this.handlers.onRematch();break;case"new-matchup":this.handlers.onNewMatchup&&this.handlers.onNewMatchup();break;case"main-menu":this.handlers.onMainMenu&&this.handlers.onMainMenu();break;case"resume":this.handlers.onResume&&this.handlers.onResume();break;case"pause-howto":this.openHowTo(!0);break;case"quit-menu":this.handlers.onQuit&&this.handlers.onQuit();break;case"toggle-mute":this.handlers.onMute&&this.handlers.onMute();break;default:break}}_pickTeam(t,e){if(Number.isNaN(e))return;let i=this.setup;t==="home"?(i.away===e&&(i.away=i.home),i.home=e):(i.home===e&&(i.home=i.away),i.away=e),this.renderSetup(),this.handlers.onSetupChange&&this.handlers.onSetupChange(this.setup)}openTitle(){this.showMenuLayer(!0),this.$title.classList.remove("hidden"),this.$setup.classList.add("hidden"),this.$howto.classList.add("hidden"),this.howtoOpen=!1,this.hideFinal(),this.hidePause()}openSetup(){this.showMenuLayer(!0),this.$title.classList.add("hidden"),this.$howto.classList.add("hidden"),this.howtoOpen=!1,this.$setup.classList.remove("hidden"),this.renderSetup(),this.handlers.onSetupChange&&this.handlers.onSetupChange(this.setup)}showMenuLayer(t){this.$menu.classList.toggle("hidden",!t)}hideMenus(){this.$menu.classList.add("hidden"),this.$title.classList.add("hidden"),this.$setup.classList.add("hidden"),this.$howto.classList.add("hidden"),this.howtoOpen=!1}openHowTo(t=!1){this.howtoOpen=!0,this._howtoFromPause=!!t,this.$howto.classList.remove("hidden")}closeHowTo(){this.howtoOpen=!1,this.$howto.classList.add("hidden"),this.handlers.onHowToClosed&&this.handlers.onHowToClosed(this._howtoFromPause)}renderSetup(){let t=this.setup,e=Oi[t.difficulty],i=(a,o,l)=>{let c=Qt[a],h=Zr(a);return`<button class="team-card ${l?"selected":""}" data-side="${o}" data-team="${a}" style="--tc:${c.primary};--tc2:${c.secondary};--ta:${c.accent};--ti:${c.ink}">
        <div class="tc-top">
          <div class="tc-logo"><span>${c.abbr}</span></div>
          <div class="tc-title"><div class="tc-city">${c.city}</div><div class="tc-name">${c.name}</div></div>
          <div class="tc-ovr"><small>OVR</small>${Math.round(Zu(a))}</div>
        </div>
        <div class="tc-style">${c.style} &nbsp;\xB7&nbsp; ${c.slogan}</div>
        <div class="tc-players">
          ${h.map(d=>`<div class="tc-player">
            <div class="tcp-head"><span class="tcp-num">#${d.number}</span><span class="tcp-name">${d.name}</span><span class="tcp-pos">${d.pos}</span></div>
            <div class="tcp-tag">${d.tag}</div>
            <div class="tcp-stats">${Yu.map(u=>`<div class="tcp-stat" title="${u.label} ${d.stats[u.key]}"><i style="height:${8+d.stats[u.key]*9.2}%"></i><b>${d.stats[u.key]}</b><em>${u.label}</em></div>`).join("")}</div>
          </div>`).join("")}
        </div>
      </button>`},n=Qt[t.home],r=Qt[t.away];this.$setup.innerHTML=`
      <div class="setup-head">
        <div>
          <div class="kicker">HYPERCOURT LEAGUE \xB7 MATCH SETUP</div>
          <h2>PICK YOUR SQUAD</h2>
        </div>
        <div class="setup-head-right">
          <div class="mode-tabs">
            <button class="mode-tab ${t.mode==="1p"?"active":""}" data-action="set-mode" data-mode="1p">1 PLAYER <small>vs CPU</small></button>
            <button class="mode-tab ${t.mode==="2p"?"active":""}" data-action="set-mode" data-mode="2p">2 PLAYERS <small>versus</small></button>
          </div>
          <button class="btn btn-ghost btn-sm" data-action="go-title">BACK</button>
        </div>
      </div>
      <div class="diff-row">
        <span class="diff-label">CPU DIFFICULTY</span>
        ${["rookie","allstar","legend"].map(a=>`<button class="diff-pill ${t.mode==="1p"&&t.difficulty===a?"active":""}" data-action="set-diff" data-diff="${a}" ${t.mode==="2p"?"disabled":""}>${Oi[a].name}<small>${Oi[a].tagline}</small></button>`).join("")}
        <span class="diff-note">${t.mode==="1p"?"Your CPU teammate plays ALL-STAR. Opponents play at the level above.":"Each human gets an ALL-STAR CPU teammate. CPU takes no nights off."}</span>
      </div>
      <div class="setup-cols">
        <div class="setup-col home">
          <div class="col-head" style="--c:${n.primary}">
            <div class="col-who">HOME \xB7 ${t.mode==="2p","PLAYER 1"}</div>
            <div class="col-pick"><b>${n.city} ${n.name}</b><span>${n.style}</span></div>
          </div>
          <div class="team-grid">${Qt.map((a,o)=>i(o,"home",o===t.home)).join("")}</div>
        </div>
        <div class="vs-divider"><div class="vs-bubble">VS</div></div>
        <div class="setup-col away">
          <div class="col-head" style="--c:${r.primary}">
            <div class="col-who">AWAY \xB7 ${t.mode==="2p"?"PLAYER 2":"CPU"}</div>
            <div class="col-pick"><b>${r.city} ${r.name}</b><span>${r.style}</span></div>
          </div>
          <div class="team-grid">${Qt.map((a,o)=>i(o,"away",o===t.away)).join("")}</div>
        </div>
      </div>
      <div class="setup-foot">
        <div class="setup-help">
          <div><b>P1</b> WASD move \xB7 <kbd>J</kbd> shoot/block \xB7 <kbd>K</kbd> pass/oop \xB7 <kbd>L</kbd> turbo \xB7 <kbd>I</kbd> steal/shove</div>
          <div class="${t.mode==="2p"?"":"dim"}"><b>P2</b> ARROWS \xB7 <kbd>.</kbd> shoot/block \xB7 <kbd>/</kbd> pass/oop \xB7 <kbd>R-SHIFT</kbd> turbo \xB7 <kbd>,</kbd> steal/shove</div>
          <div class="dim">STAT BARS: SPD \xB7 SHT \xB7 3PT \xB7 HND \xB7 PWR \xB7 DEF &nbsp;|&nbsp; TEAMS HAVE TWO BALLERS \u2014 BOTH PLAY BOTH ENDS.</div>
        </div>
        <button class="btn btn-primary btn-tip" data-action="tipoff"><span class="btn-k">TIP OFF!</span><small>${t.mode==="1p"?`You vs ${e.name} CPU`:"2P Versus \xB7 CPU teammates"}</small></button>
      </div>
    `}showHUD(t){this.$hud.classList.toggle("hidden",!t)}configureMatch({home:t,away:e,mode:i,difficulty:n,controllers:r,players:a}){let o=Qt[t],l=Qt[e];this.matchInfo={home:t,away:e,mode:i,difficulty:n,controllers:r,players:a};let c=this.root.style;c.setProperty("--home",o.primary),c.setProperty("--home2",o.secondary),c.setProperty("--home-ink",o.ink),c.setProperty("--home-acc",o.accent),c.setProperty("--away",l.primary),c.setProperty("--away2",l.secondary),c.setProperty("--away-ink",l.ink),c.setProperty("--away-acc",l.accent),this.root.querySelector("#sb-home-abbr").textContent=o.abbr,this.root.querySelector("#sb-home-name").textContent=o.name,this.root.querySelector("#sb-away-abbr").textContent=l.abbr,this.root.querySelector("#sb-away-name").textContent=l.name;let h=(d,u)=>`<div class="pcard" id="pcard-${u}" style="--c:${(u<2?o:l).primary};--c2:${(u<2?o:l).secondary};--ci:${(u<2?o:l).ink}">
        <div class="pc-num">${d.number}</div>
        <div class="pc-main">
          <div class="pc-top"><span class="pc-name">${d.name}</span><span class="pc-tag">${u<2?"HOME":"AWAY"}</span></div>
          <div class="pc-bottom"><span class="pc-ctrl" id="pctrl-${u}">CPU</span><div class="pc-turbo"><i id="pturbo-${u}"></i></div><span class="pc-pts" id="ppts-${u}">0</span></div>
        </div>
        <div class="pc-fire" id="pfire-${u}">${Gc}</div>
      </div>`;this.root.querySelector("#cards-home").innerHTML=a.slice(0,2).map((d,u)=>h(d,u)).join(""),this.root.querySelector("#cards-away").innerHTML=a.slice(2,4).map((d,u)=>h(d,u+2)).join(""),this._hudCache={};for(let d=0;d<4;d++){let u=r[d<2?0:1],f=u===0?"P1":u===1?"P2":"CPU",p=this.root.querySelector(`#pctrl-${d}`);p.textContent=f+(f!=="CPU"?" \xB7 "+(d<2?"WASD":"ARROWS"):"")}this._feedbackTimer=0,this.$feedback.classList.remove("show"),this.setShotMeter(null),this.setHint(""),this.queue=[],this.curCallout=null,this.$callout.className="",this.$final.classList.remove("show"),this.$break.classList.remove("show"),this.$pause.classList.remove("show")}_setText(t,e){if(this._hudCache[t]===e)return;this._hudCache[t]=e;let i=this.root.querySelector("#"+t);i&&(i.textContent=e)}updateHUD(t){this._setText("sb-home-score",String(t.score[0])),this._setText("sb-away-score",String(t.score[1])),this._setText("sb-quarter",t.quarterLabel),this._setText("sb-clock",t.clockText),this._setText("sb-shot-val",t.shotClockText);let e=this.root.querySelector("#sb-shot");this._hudCache._shotLow!==t.shotLow&&(this._hudCache._shotLow=t.shotLow,e.classList.toggle("low",!!t.shotLow)),this._hudCache._hFire!==t.homeFire&&(this._hudCache._hFire=t.homeFire,this.root.querySelector("#sb-home-fire").classList.toggle("on",!!t.homeFire),this.$scoreboard.classList.toggle("home-hot",!!t.homeFire)),this._hudCache._aFire!==t.awayFire&&(this._hudCache._aFire=t.awayFire,this.root.querySelector("#sb-away-fire").classList.toggle("on",!!t.awayFire),this.$scoreboard.classList.toggle("away-hot",!!t.awayFire));for(let i=0;i<4;i++){let n=t.players[i];if(!n)continue;this._setText("ppts-"+i,String(n.pts));let r=this.root.querySelector("#pturbo-"+i);if(r){let o=Math.round(ot(n.turbo,0,100));this._hudCache["tb"+i]!==o&&(this._hudCache["tb"+i]=o,r.style.width=o+"%"),r.classList.toggle("full",o>=99)}let a=this.root.querySelector("#pcard-"+i);if(a){let o=!!n.onFire;this._hudCache["fire"+i]!==o&&(this._hudCache["fire"+i]=o,a.classList.toggle("onfire",o));let l=!!n.controlled;this._hudCache["ctrl"+i]!==l&&(this._hudCache["ctrl"+i]=l,a.classList.toggle("controlled",l))}}this._hudCache._vignette!==t.anyFire&&(this._hudCache._vignette=t.anyFire,this.$fireVignette.classList.toggle("on",!!t.anyFire))}setShotMeter(t){if(!t){this._hudCache._meter&&(this._hudCache._meter=!1,this.$shotmeter.classList.remove("show"));return}this._hudCache._meter||(this._hudCache._meter=!0,this.$shotmeter.classList.add("show"));let{label:e,pct:i,progress:n,goodStart:r,greenStart:a,greenEnd:o,goodEnd:l,good:c,green:h,late:d}=t,u=this.$shotmeter;u.querySelector(".sm-label").textContent=e,u.querySelector(".sm-pct").textContent=`${i}%`,u.querySelector(".sm-pct").className="sm-pct "+(h?"green":c?"good":d?"late":""),u.querySelector(".sm-fill").style.width=`${ot(n,0,1)*100}%`;let f=u.querySelector(".sm-bar");f.style.setProperty("--gs",`${r*100}%`),f.style.setProperty("--ge",`${l*100}%`),f.style.setProperty("--gs2",`${a*100}%`),f.style.setProperty("--ge2",`${o*100}%`),u.classList.toggle("in-green",!!h),u.classList.toggle("in-good",!!c)}showShotFeedback(t,e,i="neutral"){this.$feedback.className="show k-"+i,this.$feedback.querySelector(".fb-main").textContent=t,this.$feedback.querySelector(".fb-sub").textContent=e||"",this._feedbackTimer=2.6}setHint(t){this._hintText!==t&&(this._hintText=t,this.$hint.innerHTML=t||"",this.$hint.classList.toggle("show",!!t))}callout(t,e="",i={}){let n={main:t,sub:e,kind:i.kind||"generic",priority:i.priority??3,duration:i.duration??1.5,voice:i.voice||null,voiceText:i.voiceText||null,sound:i.sound||i.kind||"generic"};if(this.curCallout&&this.t<this.curCalloutEnd)if(n.priority>this.curCallout.priority+1){let r=this.curCalloutEnd-this.t;r>.25&&this.queue.length<5&&this.queue.unshift({...this.curCallout,duration:Math.min(r,.9)}),this._showCallout(n)}else this.queue.length<5&&this.queue.push(n),this.queue.sort((r,a)=>a.priority-r.priority);else this._showCallout(n)}_showCallout(t){this.curCallout=t,this.curCalloutEnd=this.t+t.duration;let e=this.$callout;e.className="",e.querySelector(".callout-main").textContent=t.main,e.querySelector(".callout-sub").textContent=t.sub||"",e.offsetWidth,e.className=`show k-${t.kind}`,e.style.setProperty("--dur",`${t.duration}s`),this.handlers.onCallout&&this.handlers.onCallout(t)}clearCallout(){this.queue=[],this.curCallout=null,this.curCalloutEnd=0,this.$callout.className=""}setReplay(t,e=""){if(this.$replay.classList.toggle("active",!!t),this.root.classList.toggle("replay-on",!!t),t){let i=this.root.querySelector("#replay-angle");i&&(i.textContent=e?`\xB7 ${e}`:""),this.setShotMeter(null)}}showBreak(t){this.root.querySelector("#break-card").innerHTML=t,this.$break.classList.add("show")}hideBreak(){this.$break.classList.remove("show")}showPause(){this.$pause.innerHTML=`
      <div class="pause-card">
        <div class="kicker">TAKE A BREATHER</div>
        <h2>PAUSED</h2>
        <div class="pause-score">${Qt[this.matchInfo.home].abbr} ${this._hudCache["sb-home-score"]||0} \u2014 ${this._hudCache["sb-away-score"]||0} ${Qt[this.matchInfo.away].abbr}</div>
        <div class="pause-btns">
          <button class="btn btn-primary" data-action="resume"><span class="btn-k">RESUME</span><small>ESC / START</small></button>
          <button class="btn btn-ghost" data-action="pause-howto"><span class="btn-k">HOW TO PLAY</span></button>
          <button class="btn btn-ghost" data-action="quit-menu"><span class="btn-k">QUIT TO MENU</span></button>
        </div>
        <div class="pause-ctl">P1: WASD \xB7 J shoot \xB7 K pass \xB7 L turbo \xB7 I steal/shove &nbsp;&nbsp;|&nbsp;&nbsp; P2: ARROWS \xB7 . shoot \xB7 / pass \xB7 R-SHIFT turbo \xB7 , steal/shove</div>
      </div>`,this.$pause.classList.add("show")}hidePause(){this.$pause.classList.remove("show")}hideFinal(){this.$final.classList.remove("show")}showFinal(t){let{home:e,away:i,score:n,quarters:r,players:a,winner:o,modeLabel:l}=t,c=Qt[e],h=Qt[i],d=Qt[o],u=r.map((m,x)=>`<th>${x<4?"Q"+(x+1):x===4?"OT":x-3+"OT"}</th>`).join(""),f=m=>r.map(x=>`<td>${x[m]}</td>`).join(""),p=m=>{let x=a.filter(A=>A.team===e).reduce((A,b)=>A+(b[m]||0),0),y=a.filter(A=>A.team===i).reduce((A,b)=>A+(b[m]||0),0);return`<tr><td class="${x>y?"win":""}">${x}</td><th>${m.toUpperCase()}</th><td class="${y>x?"win":""}">${y}</td></tr>`},g=[...a].sort((m,x)=>x.pts-m.pts);this.$final.innerHTML=`
      <div class="final-wrap" style="--wc:${d.primary};--wc2:${d.secondary};--wi:${d.ink}">
        <div class="final-top">
          <div class="final-kicker">FINAL \xB7 ${l||"EXHIBITION"} \xB7 ${$r}</div>
          <div class="final-winner"><span class="final-star">\u2605</span> ${d.city} ${d.name} WIN <span class="final-star">\u2605</span></div>
          <div class="final-score">
            <div class="fs-team home ${o===e?"champ":""}">
              <div class="fs-abbr" style="color:${c.primary}">${c.abbr}</div>
              <div class="fs-name">${c.city} ${c.name}</div>
            </div>
            <div class="fs-nums"><span class="${o===e?"win":""}">${n[0]}</span><i>\u2014</i><span class="${o===i?"win":""}">${n[1]}</span></div>
            <div class="fs-team away ${o===i?"champ":""}">
              <div class="fs-abbr" style="color:${h.primary}">${h.abbr}</div>
              <div class="fs-name">${h.city} ${h.name}</div>
            </div>
          </div>
        </div>
        <div class="final-mid">
          <div class="final-panel quarters">
            <h3>SCORING BY PERIOD</h3>
            <table class="qtable">
              <thead><tr><th></th>${u}<th>T</th></tr></thead>
              <tbody>
                <tr class="row-home"><td><b style="color:${c.primary}">${c.abbr}</b></td>${f(0)}<td class="tot">${n[0]}</td></tr>
                <tr class="row-away"><td><b style="color:${h.primary}">${h.abbr}</b></td>${f(1)}<td class="tot">${n[1]}</td></tr>
              </tbody>
            </table>
            <div class="final-compare">
              <table class="ctable">
                ${p("dunks")}${p("tpm")}${p("reb")}${p("ast")}${p("stl")}${p("blk")}
              </table>
            </div>
            <div class="final-note">NO FOULS WERE CALLED. NONE WERE NEEDED.</div>
          </div>
          <div class="final-panel boxscore">
            <h3>BOX SCORE</h3>
            <table class="btable">
              <thead><tr><th>BALLER</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>DUNK</th><th>3PM</th></tr></thead>
              <tbody>
                ${g.map(m=>{let x=Qt[m.team];return`<tr><td><span class="bs-dot" style="background:${x.primary}"></span><b>${m.name}</b> <small>${x.abbr}</small></td><td class="hi">${m.pts}</td><td>${m.reb}</td><td>${m.ast}</td><td>${m.stl}</td><td>${m.blk}</td><td>${m.dunks}</td><td>${m.tpm}</td></tr>`}).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <div class="final-btns">
          <button class="btn btn-primary" data-action="rematch"><span class="btn-k">REMATCH</span><small>RUN IT BACK</small></button>
          <button class="btn btn-ghost" data-action="new-matchup"><span class="btn-k">CHANGE MATCH-UP</span></button>
          <button class="btn btn-ghost" data-action="main-menu"><span class="btn-k">MAIN MENU</span></button>
        </div>
      </div>`,this.$final.classList.add("show"),this.setShotMeter(null),this.setHint("")}handleGlobal(t,e){if(t.mute&&this.handlers.onMute&&this.handlers.onMute(),this.howtoOpen){(t.back||t.confirm)&&this.closeHowTo();return}e==="title"?t.confirm&&this._action("start-menu"):e==="setup"?t.back?this.openTitle():t.confirm&&this._action("tipoff"):e==="paused"?(t.pause||t.back||t.confirm)&&this.handlers.onResume&&this.handlers.onResume():e==="final"&&(t.confirm?this.handlers.onRematch&&this.handlers.onRematch():t.back&&this.handlers.onMainMenu&&this.handlers.onMainMenu())}setMuted(t){this.muted=t,this.$muteTag.classList.toggle("show",!!t)}update(t){if(this.t+=t,this._feedbackTimer>0&&(this._feedbackTimer-=t,this._feedbackTimer<=0&&this.$feedback.classList.remove("show")),this.curCallout&&this.t>=this.curCalloutEnd&&(this.curCallout=null,this.$callout.className="",this.queue.length)){let e=this.queue.shift();this._showCallout(e)}}};function bx(s,t){let e=document.createElement("canvas");return e.width=s,e.height=t,e}function ud(s,t,e){let i=bx(256,256),n=i.getContext("2d");n.textAlign="center",n.textBaseline="middle",n.lineJoin="round";let r=String(s.number);e?(n.font="400 150px Bungee, Impact, sans-serif",n.lineWidth=14,n.strokeStyle=t.secondary,n.strokeText(r,128,108),n.fillStyle=t.ink,n.fillText(r,128,108),n.font="700 36px Rajdhani, Arial, sans-serif",n.lineWidth=8,n.strokeStyle=t.secondary,n.strokeText(s.short,128,218),n.fillStyle=t.ink,n.fillText(s.short,128,218)):(n.font="400 68px Bungee, Impact, sans-serif",n.lineWidth=12,n.strokeStyle=t.secondary,n.strokeText(t.abbr,128,70),n.fillStyle=t.ink,n.fillText(t.abbr,128,70),n.font="400 116px Bungee, Impact, sans-serif",n.lineWidth=12,n.strokeStyle=t.secondary,n.strokeText(r,128,166),n.fillStyle=t.ink,n.fillText(r,128,166));let a=new vn(i);return a.colorSpace=We,a.anisotropy=4,a}var Ji=(s,t={})=>new ke({color:s,roughness:.62,metalness:.02,...t});function dd(s,t){let e=new Pe,i=new Pe;e.add(i);let n=new Pe;i.add(n);let r=s.height/2,a=s.build*(.9+.1*r);n.scale.set(a,r,a);let o=Ji(s.skin,{roughness:.58}),l=Ji(t.primary,{roughness:.55}),c=Ji(t.secondary,{roughness:.6}),h=Ji(t.accent,{roughness:.45,emissive:t.accent,emissiveIntensity:.22}),d=Ji(t.ink,{roughness:.5}),u=Ji("#f5f2ea",{roughness:.5}),f=Ji("#12101c",{roughness:.55}),p=Ji(s.hairColor,{roughness:.72}),g=Ji(s.accColor,{roughness:.5,emissive:s.accColor,emissiveIntensity:.16}),m=Ji(t.secondary,{roughness:.6}),x=new Ee({color:1314840}),y=Ji("#f2efe6",{roughness:.7}),A=[];function b(Z,Tt,It,K=0,pt=0,yt=0,Et=0,ct=0,J=0,Dt=1,wt=1,Jt=1,ce=!0){let ee=new kt(Tt,It);return ee.position.set(K,pt,yt),ee.rotation.set(Et,ct,J),ee.scale.set(Dt,wt,Jt),ce&&(ee.castShadow=!0),Z.add(ee),A.push(ee),ee}b(n,new Bi(.285,.305,.38,14),c,0,1,0,0,0,0,1,1,.7),b(n,new Bi(.272,.28,.075,14),h,0,1.2,0,0,0,0,1,1,.7,!1);for(let Z of[-1,1])b(n,new Yt(.035,.34,.16),h,Z*.275,1,0,0,0,0,1,1,1,!1);let w=new nn(.235,.25,7,16);b(n,w,l,0,1.4,0,0,0,0,1.18,.86,.67);for(let Z of[-1,1])b(n,new Yt(.03,.46,.2),h,Z*.274,1.39,0,0,0,0,1,1,1,!1);b(n,new Bi(.105,.125,.055,12),h,0,1.71,0,0,0,0,1,1,.9,!1);let E=ud(s,t,!0),_=ud(s,t,!1),S=new ke({map:E,transparent:!0,alphaTest:.06,roughness:.6,metalness:0,polygonOffset:!0,polygonOffsetFactor:-1}),L=new ke({map:_,transparent:!0,alphaTest:.06,roughness:.6,metalness:0,polygonOffset:!0,polygonOffsetFactor:-1}),I=b(n,new ri(.43,.43),S,0,1.4,-.166,0,Math.PI,0,1,1,1,!1),C=b(n,new ri(.38,.38),L,0,1.4,.166,0,0,0,1,1,1,!1);I.renderOrder=1,C.renderOrder=1,b(n,new Bi(.085,.095,.1,10),o,0,1.73,0);let R=new Pe;R.position.set(0,1.86,.015),n.add(R),b(R,new ze(.16,16,14),o,0,0,0,0,0,0,.96,1.08,1);for(let Z of[-1,1])b(R,new ze(.035,8,6),o,Z*.155,-.01,-.005,0,0,0,.6,1,1);for(let Z of[-1,1])b(R,new ze(.018,8,6),x,Z*.057,.025,.145,0,0,0,1.15,1,.6,!1),b(R,new Yt(.055,.013,.018),p,Z*.058,.062,.146,0,0,Z*-.16,1,1,1,!1);b(R,new ze(.022,6,5),o,0,-.005,.16,0,0,0,.9,1.15,1,!1);let k=s.hair;if(k==="mohawk"){for(let Z=0;Z<6;Z++){let Tt=-.14+Z*.052,It=.16+.09*Math.sin(Z/5*Math.PI);b(R,new Mn(.052,It,5),p,0,.185+It*.32,Tt,-.18,0,0)}b(R,new Yt(.2,.045,.25),p,0,.125,-.03,0,0,0,1,1,1,!1)}else if(k==="flattop")b(R,new Yt(.275,.19,.27),p,0,.195,-.012),b(R,new Yt(.288,.055,.282),p,0,.1,-.008);else if(k==="afro")b(R,new ze(.235,14,11),p,0,.135,-.025,0,0,0,1.06,.94,1.08),b(R,new ze(.2,12,9),p,0,.02,-.11,0,0,0,1.1,1.05,.8);else if(k==="bald")b(R,new ze(.135,10,8),p,0,-.1,.075,.25,0,0,1,.72,.82),b(R,new Yt(.1,.03,.04),p,0,-.035,.15,.1,0,0,1,1,1,!1);else if(k==="dreads"){b(R,new ze(.172,12,9),p,0,.05,-.02,0,0,0,1,.86,1.02);for(let Z=0;Z<11;Z++){let Tt=Z/10*Math.PI*1.25-Math.PI*.12,It=Math.cos(Tt)*.155*(Z<8?1:-.3),K=-Math.sin(Tt)*.14-.03,pt=.24+Z%3*.045,yt=Z===8||Z===9;b(R,new nn(.028,pt,3,6),p,yt?Z===8?-.15:.15:It,yt?-.06:-.02-pt*.25,yt?.05:K,yt?.12:-.12,0,yt?Z===8?.1:-.1:It*.9)}}else k==="hightop"?(b(R,new Yt(.255,.3,.245),p,0,.245,-.018),b(R,new Yt(.27,.075,.26),p,0,.11,-.012)):k==="topknot"?(b(R,new ze(.168,12,9),p,0,.06,-.025,0,0,0,1,.82,1.02),b(R,new ze(.075,10,8),p,0,.24,-.03),b(R,new Bi(.045,.055,.07,8),h,0,.19,-.03)):k==="visor"&&(b(R,new ze(.17,12,9,0,Se,0,Math.PI*.55),p,0,.015,-.008,0,0,0,1,.95,1.02),b(R,new Yt(.3,.07,.09),f,0,.03,.135,-.08,0,0),b(R,new Yt(.26,.028,.02),g,0,.03,.185,-.08,0,0,1,1,1,!1),b(R,new _i(.155,.016,5,14),f,0,-.01,0,0,0,0,1,1.06,1,!1));s.accessory==="headband"?b(R,new _i(.158,.027,6,18),g,0,.068,.004,Math.PI/2,0,0,1,1.06,1,!1):s.accessory==="beard"&&k!=="bald"?b(R,new ze(.12,9,7),p,0,-.1,.065,.3,0,0,1,.7,.8):s.accessory==="mask"&&b(R,new Yt(.32,.1,.05),f,0,-.02,.152,0,0,0);function N(Z){let Tt=Z==="L"?-1:1,It=new Pe;It.position.set(Tt*.355,1.595,0),n.add(It);let K=s.accessory==="sleeve"&&Z==="L",pt=K?g:o,yt=K?g:o;b(It,new ze(.105,10,8),l,0,-.01,0,0,0,0,1.06,.95,.9),b(It,new nn(.082,.2,5,9),pt,0,-.18,0);let Et=new Pe;Et.position.set(0,-.36,0),It.add(Et),b(Et,new nn(.068,.215,5,9),yt,0,-.165,0),b(Et,new ze(.095,10,8),K?g:o,0,-.375,0,0,0,0,.92,1.05,.9),s.accessory==="wristband"&&b(Et,new _i(.072,.024,6,12),g,0,-.3,0,Math.PI/2,0,0,1,1,1,!1),s.accessory==="sleeve"&&Z==="L"&&b(Et,new _i(.075,.02,6,12),u,0,-.31,0,Math.PI/2,0,0,1,1,1,!1);let ct=new Xe;return ct.position.set(0,-.4,.015),Et.add(ct),{shoulder:It,elbow:Et,hand:ct}}let X=N("L"),z=N("R");function q(Z){let Tt=Z==="L"?-1:1,It=new Pe;It.position.set(Tt*.145,.92,0),n.add(It),b(It,new Bi(.172,.185,.26,10),c,0,-.1,0,0,0,0,1,1,.84),b(It,new Yt(.03,.24,.13),h,Tt*.175,-.1,0,0,0,0,1,1,1,!1),b(It,new nn(.102,.23,5,9),o,0,-.23,0);let K=new Pe;return K.position.set(0,-.43,0),It.add(K),b(K,new nn(.077,.27,5,9),o,0,-.2,0),b(K,new Bi(.082,.078,.14,10),y,0,-.345,0),b(K,new Yt(.145,.105,.31),u,0,-.43,.075),b(K,new Yt(.155,.055,.17),h,0,-.408,.14,-.12,0,0),b(K,new Yt(.155,.035,.325),m,0,-.472,.078),{hip:It,knee:K}}let rt=q("L"),$=q("R"),et={outer:e,spinner:i,body:n,head:R,armL:X,armR:z,legL:rt,legR:$,handL:X.hand,handR:z.hand,s:{bodyX:0,bodyZ:0,bodyY:0,bodyPY:0,headX:0,headY:0,spinY:0,shLx:0,shLz:-.14,elLx:-.18,shRx:0,shRz:.14,elRx:-.18,hipLx:0,hipLz:-.03,kneeLx:.05,hipRx:0,hipRz:.03,kneeRx:.05},heightScale:r,widthScale:a,def:s,team:t,animNodes:[],dispose(){e.removeFromParent();for(let Z of A)Z.geometry.dispose();E.dispose(),_.dispose()}};return et.animNodes=[i,n,R,X.shoulder,X.elbow,z.shoulder,z.elbow,rt.hip,rt.knee,$.hip,$.knee],e.traverse(Z=>{Z.isMesh&&(Z.frustumCulled=!1)}),et}var Mx=16;function fd(s,t,e,i){let n={bodyX:0,bodyZ:0,bodyY:0,bodyPY:0,headX:0,headY:0,spinY:0,shLx:0,shLz:-.14,elLx:-.18,shRx:0,shRz:.14,elRx:-.18,hipLx:0,hipLz:-.03,kneeLx:.05,hipRx:0,hipRz:.03,kneeRx:.05},r=Math.hypot(t.vx||0,t.vz||0),a=ot(r/5,0,1.3),o=t.runPhase||0,l=t.action||"idle",c=t.actionT||0,h=t.actionDur>0?ot(c/t.actionDur,0,1):0,d=null,u=()=>{let g=Math.sin(o)*.92*Math.min(a,1.15),m=Math.cos(o);n.hipLx=-g-.05,n.hipRx=g-.05,n.kneeLx=.12+Math.max(0,-g*1.05)+.3*a,n.kneeRx=.12+Math.max(0,g*1.05)+.3*a,n.hipLz=-.04,n.hipRz=.04,n.bodyX=.05+.12*Math.min(a,1.2),n.bodyZ=m*.035*a,n.bodyPY=-.035*Math.min(a,1.2)+Math.abs(Math.sin(o))*.03*a,n.shLx=g*.62-.12,n.shRx=-g*.62-.12,n.shLz=-.2,n.shRz=.2,n.elLx=-.55-.35*a,n.elRx=-.55-.35*a,n.headX=-.03};if(l==="idle"||l==="run"||l==="inbound"||l==="stand"){if(a>.25)u();else{let g=Math.sin(e*2.2+t.idx*1.4)*.012;n.bodyX=.03+g,n.bodyPY=-.015+g,n.kneeLx=.1,n.kneeRx=.1,n.shLz=-.16,n.shRz=.16,n.elLx=-.22,n.elRx=-.22}if(t.stance==="defense"&&!t.hasBall)n.bodyPY=-.11+Math.sin(o*2)*.012*a,n.bodyX=.16+.12*Math.min(a,1.2),n.kneeLx=.66+Math.max(0,Math.sin(o)*.35)*a,n.kneeRx=.66+Math.max(0,-Math.sin(o)*.35)*a,n.hipLx=n.hipLx*.55-.22,n.hipRx=n.hipRx*.55-.22,n.hipLz=-.14,n.hipRz=.14,n.shLx=-.35,n.shRx=-.35,n.shLz=-1.02,n.shRz=1.02,n.elLx=-.52,n.elRx=-.52,n.headX=-.06;else if(t.hasBall){let g=t.dribblePhase||0;n.shRx=-.58+Math.sin(g*Se)*.2,n.shRz=.3,n.elRx=-1.08+Math.sin(g*Se+.6)*.24,n.shLx=-.42-Math.sin(o)*.12*a,n.shLz=-.62,n.elLx=-.85,n.bodyX=.12+.1*Math.min(a,1.2),n.headX=-.05}}else if(l==="charge"){let g=ot(t.chargeT||0,0,1.2),m=g>.66?Math.sin(e*38)*.008:0;n.bodyX=.08,n.bodyPY=-.12-.025*Math.min(g,1)+m,n.hipLx=-.34,n.hipRx=-.34,n.kneeLx=.72,n.kneeRx=.72,n.hipLz=-.1,n.hipRz=.1,t.chargeType==="layup"?(n.bodyX=.13,n.shRx=-1.05,n.shRz=.2,n.elRx=-1.62,n.shLx=-.9,n.shLz=-.35,n.elLx=-1.3,n.headX=-.1):(n.shRx=-2.25,n.shRz=.22,n.elRx=-1.42+m*4,n.shLx=-2.12,n.shLz=-.28,n.elLx=-1.52,n.headX=-.13,n.kneeLx-=.06,n.kneeRx-=.06)}else if(l==="jumpshot"){if(n.bodyX=-.04,n.bodyPY=-.01,n.shRx=-2.88,n.shRz=.14,n.elRx=-.32,n.shLx=-2.62,n.shLz=-.48,n.elLx=-.68,n.hipLx=-.22,n.hipRx=.08,n.kneeLx=.32,n.kneeRx=.24,n.hipLz=-.05,n.hipRz=.05,n.headX=-.14,h>.72){let g=fi(.72,1,h);n.shRx=Kt(n.shRx,-.4,g*.7),n.shLx=Kt(n.shLx,-.4,g*.6)}}else if(l==="layup"){let g=fi(0,.35,h),m=fi(.5,.8,h);if(n.bodyX=.06-.08*m,n.bodyPY=0,n.bodyZ=.1*g,n.hipRx=-1.12*g+.12,n.kneeRx=1*g+.12,n.hipLx=-.18+.32*m,n.kneeLx=.22+.28*g,n.hipLz=-.06,n.hipRz=.08,n.shRx=-2.98*g-.1,n.shRz=.12,n.elRx=-.25,n.shLx=-1.15+.5*m,n.shLz=-.62,n.elLx=-.72,n.headX=-.15,h>.8){let x=fi(.8,1,h);n.shRx=Kt(n.shRx,-.6,x)}}else if(l==="jump"||l==="oopJump"){let g=fi(0,.25,h);n.bodyX=l==="oopJump"?-.08:0,n.shRx=-3.02*g-.1,n.shRz=.18,n.shLx=-3.02*g-.1,n.shLz=-.18,n.elRx=-.12,n.elLx=-.12,n.hipLx=-.25,n.kneeLx=.42,n.hipRx=.08,n.kneeRx=.26,n.headX=-.2,l==="jump"&&t.jumpKind==="block"&&(n.shRx=-2.85*g-.15,n.shRz=.08,n.shLx=-1.4*g-.2,n.shLz=-.7,n.elLx=-.5)}else if(l==="steal"){let g=Math.sin(ot(c/.28,0,1)*Math.PI);n.bodyX=.24+.22*g,n.bodyPY=-.09-.07*g,n.shRx=-1.15-.35*g,n.shRz=.1,n.elRx=-.12,n.shLx=.25,n.shLz=-.62,n.elLx=-.7,n.hipLx=-.5-.2*g,n.kneeLx=.55,n.hipRx=.32,n.kneeRx=.38,n.headX=-.12}else if(l==="shove"){let g=Math.sin(ot(c/.34,0,1)*Math.PI);n.bodyX=.14+.2*g,n.bodyPY=-.08-.04*g,n.shRx=-1.25-.38*g,n.shRz=.12,n.elRx=-.12,n.shLx=-1.25-.38*g,n.shLz=-.12,n.elLx=-.12,n.hipLx=-.35-.25*g,n.kneeLx=.38,n.hipRx=.32,n.kneeRx=.25,n.headX=-.08}else if(l==="pass"){let g=Math.sin(ot(c/.2,0,1)*Math.PI);n.bodyX=.12+.1*g,n.shRx=-1.15-.2*g,n.shRz=.18,n.elRx=-.35,n.shLx=-.95-.15*g,n.shLz=-.2,n.elLx=-.5,t.passKind==="oop"&&(n.shRx=-2.55-.3*g,n.elRx=-.25,n.shRz=.12,n.bodyX=.02-.06*g,n.bodyPY=0)}else if(l==="stumble"){let g=Math.sin(c*18)*.12;n.bodyX=-.34+g*.5,n.bodyZ=g,n.bodyPY=-.1,n.shLx=-.7+g,n.shLz=-1.05,n.elLx=-.35,n.shRx=-.55-g,n.shRz=1.1,n.elRx=-.3,n.hipLx=-.22,n.kneeLx=.5,n.hipRx=.26,n.kneeRx=.42,n.headX=.18}else if(l==="celebrate"){let g=Math.sin(c*11)*.5+.5;n.bodyX=-.1+Math.sin(c*11)*.04,n.bodyZ=0,n.bodyPY=.01,n.shRx=-2.45-.3*g,n.shRz=.55,n.elRx=-1.35-.3*g,n.shLx=-1.15-.2*g,n.shLz=-1.2,n.elLx=-.55,n.hipLx=-.18,n.kneeLx=.3+.2*g,n.hipRx=-.12,n.kneeRx=.22,n.hipLz=-.12,n.hipRz=.12,n.headX=-.2}else if(l==="dejected")n.bodyX=.16,n.bodyPY=-.05,n.headX=.42,n.shLx=.06,n.shRx=.06,n.shLz=-.1,n.shRz=.1,n.elLx=-.15,n.elRx=-.15,n.kneeLx=.18,n.kneeRx=.18;else if(l==="oopRun"){u();let g=Math.sin(Math.min(1,c/.2)*Math.PI*.5);n.shRx=-2.7*g+(1-g)*n.shRx,n.shRz=.16,n.elRx=-.2,n.bodyX=.2,n.headX=-.18}else if(l==="dunk"){let g=ot(c/(t.dunkScoreAt||.56),0,1),m=t.dunkVariant||"tomahawk",x=ot((c-(t.dunkScoreAt||.56))/.35,0,1),y=fi(0,1,x);n.bodyPY=0,n.headX=-.15,n.hipLx=-.55-.25*g,n.kneeLx=.95,n.hipRx=.25,n.kneeRx=.3,n.hipLz=-.1,n.hipRz=.1;let A=fi(.42,.72,g),b=fi(.72,.95,g),w=(E,_)=>Kt(E,_,y*.75);if(m==="tomahawk")n.bodyX=.05+.2*A,n.shRx=Kt(-3.95,-1.6,A),n.shRz=.18,n.elRx=Kt(-.85,-.08,A),n.shLx=-.55,n.shLz=-1,n.elLx=-.42,b>0&&(n.shRx=w(Kt(n.shRx,-2.9,b),-.9),n.shLx=w(n.shLx,-.5),n.shLz=w(n.shLz,-.4),n.elLx=w(n.elLx,-.5));else if(m==="windmill"){let E=Ku(ot(g/.82,0,1));n.bodyX=.06+.16*A,n.shRx=-1.15-Se*.94*E,n.shRz=.16,n.elRx=-.12,n.shLx=-.55,n.shLz=-1.02,n.elLx=-.42,b>0&&(n.shRx=w(Kt(n.shRx+Se,-2.4,b),-.9),n.shLx=w(n.shLx,-.5),n.shLz=w(n.shLz,-.4),n.elLx=w(n.elLx,-.5))}else if(m==="spin360")d=Se*fi(.03,.74,g),n.bodyX=.02+.14*A,n.shRx=-3.12,n.shRz=.1,n.elRx=-.16,n.shLx=-.5,n.shLz=-1,n.elLx=-.4,b>0&&(n.shRx=w(-3.12,-.9),n.shLx=w(n.shLx,-.5),n.shLz=w(n.shLz,-.4),n.elLx=w(n.elLx,-.5));else if(m==="reverse")d=-Math.PI*fi(.06,.46,g),n.bodyX=.04+.1*A,n.shRx=Kt(-3,-3.55,A),n.shRz=.12,n.elRx=-.18,n.shLx=-.55,n.shLz=-1,n.elLx=-.42,b>0&&(n.shRx=w(n.shRx,-1.2),n.shLx=w(n.shLx,-.5),n.shLz=w(n.shLz,-.4),n.elLx=w(n.elLx,-.5));else if(m==="twohand")n.bodyX=.04+.16*A,n.shRx=Kt(-3.1,-2.15,A),n.shRz=.14,n.elRx=-.16,n.shLx=Kt(-3.1,-2.15,A),n.shLz=-.14,n.elLx=-.16,n.hipLx=-.35,n.hipRx=-.2,n.kneeLx=.6,n.kneeRx=.55,n.hipLz=-.16,n.hipRz=.16,b>0&&(n.shRx=w(n.shRx,-.9),n.shLx=w(n.shLx,-.9),n.shLz=w(n.shLz,-.35),n.shRz=w(n.shRz,.35));else if(m==="poster")n.bodyX=.16+.16*A,n.hipLx=-1.35,n.kneeLx=1.15,n.hipRx=.38,n.kneeRx=.3,n.shRx=Kt(-3.18,-2.25,A),n.shRz=.08,n.elRx=-.1,n.shLx=-.35,n.shLz=-1.15,n.elLx=-.3,b>0&&(n.shRx=w(n.shRx,-.9),n.shLx=w(n.shLx,-.5),n.shLz=w(n.shLz,-.4));else if(m==="cradle"){let E=fi(.35,.68,g);n.bodyX=.08+.12*A,n.bodyY=-.25*Math.sin(Math.PI*ot(g/.85,0,1)),n.shRx=Kt(-.55,-3.08,E),n.shRz=.16,n.elRx=Kt(-1.72,-.2,E),n.shLx=Kt(-.9,-2.2,E),n.shLz=-.5,n.elLx=Kt(-1,-.7,E),b>0&&(n.shRx=w(n.shRx,-.9),n.shLx=w(n.shLx,-.5),n.shLz=w(n.shLz,-.4))}else n.bodyX=.06+.14*A,n.shRx=Kt(-3.1,-2.3,A),n.shRz=.12,n.elRx=-.14,n.shLx=-2.45,n.shLz=-.55,n.elLx=-.72,b>0&&(n.shRx=w(n.shRx,-.9),n.shLx=w(n.shLx,-.5),n.shLz=w(n.shLz,-.4),n.elLx=w(n.elLx,-.5))}else l==="tip"?(n.bodyX=0,n.shRx=-3.05,n.shRz=.16,n.shLx=-3.05,n.shLz=-.16,n.elRx=-.08,n.elLx=-.08,n.headX=-.22,n.kneeLx=.2,n.kneeRx=.2):a>.25&&u();let f=s.s,p=l==="dunk"||l==="steal"||l==="shove"||l==="jumpshot"||l==="layup"?26:Mx;for(let g in n)g!=="spinY"&&(f[g]=Rn(f[g],n[g],p,i));d!==null?f.spinY=d:l!=="dunk"&&Math.abs(f.spinY)>.001&&(f.spinY=Rn(f.spinY,0,14,i)),s.body.position.y=f.bodyPY,s.body.rotation.set(f.bodyX,f.bodyY,f.bodyZ),s.spinner.rotation.y=f.spinY,s.head.rotation.set(f.headX,f.headY,0),s.armL.shoulder.rotation.set(f.shLx,0,f.shLz),s.armL.elbow.rotation.x=f.elLx,s.armR.shoulder.rotation.set(f.shRx,0,f.shRz),s.armR.elbow.rotation.x=f.elRx,s.legL.hip.rotation.set(f.hipLx,0,f.hipLz),s.legL.knee.rotation.x=f.kneeLx,s.legR.hip.rotation.set(f.hipRx,0,f.hipRz),s.legR.knee.rotation.x=f.kneeRx}var Cn=Oi.showtime,pd={vipers:{pace:1.08,three:1,mid:.9,layup:1.05,dunk:1.22,oop:1.35,steal:.95,block:.92,def:.96,reb:.95},comets:{pace:1.03,three:1.1,mid:1.12,layup:1,dunk:1,oop:.95,steal:.95,block:.95,def:.97,reb:1},krakens:{pace:1.12,three:1.15,mid:1.05,layup:1.16,dunk:1.2,oop:1.2,steal:1.15,block:1.08,def:1.09,reb:1.06},jackals:{pace:1,three:1.03,mid:1.02,layup:.98,dunk:.96,oop:.92,steal:1,block:1.12,def:1.07,reb:1.02}},ye={baseTime:2,passTime:.16,timeJitter:1.5,paceSpeed:.026,paceHnd:.014,lateWindow:40,heaveClock:2.2,holdWindow:15,leaveTime:2.5,pushPace:1.3,stallPace:.5,stallWinder:.65,violation:.4,pushBoost:.09,clampPush:.12,clampWindow:12,stallPen:.06,clampStall:.05,clutchBoost:.06,holdPen:.06,push3:2.2,shotTime:{dunk:-.6,oop:-.5,layup:-.25,mid:.15,three:.2,heave:0},wDunk:.026,oop:.35,wLayup:.16,wMid:.17,wThree:.125,contest:1,strip:.034,intercept:.028,oreb:.22,block:{dunk:.04,oop:.028,layup:.08,mid:.038,three:.006,heave:0}};function Sd(s){let t=typeof s=="string"?s:String(s),e=1779033703^t.length;for(let i=0;i<t.length;i++)e=Math.imul(e^t.charCodeAt(i),3432918353),e=e<<13|e>>>19;return e=Math.imul(e^e>>>16,2246822507),e=Math.imul(e^e>>>13,3266489909),(e^e>>>16)>>>0}function Td(s){return function(){s=s+1831565813|0;let e=Math.imul(s^s>>>15,1|s);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function os(s,t,e){return s<t?t:s>e?e:s}function Sx(s,t){let e=0;for(let n=0;n<t.length;n++)e+=t[n];let i=s()*e;for(let n=0;n<t.length;n++)if(i-=t[n],i<0)return n;for(let n=t.length-1;n>=0;n--)if(t[n]>0)return n;return 0}function md(){return typeof performance<"u"&&typeof performance.now=="function"?performance.now():Date.now()}function yl(s){return s.stats.pwr*.38+(s.height-1.85)*7+s.stats.def*.12}function gd(s,t){let e=Math.pow(yl(t[0]),1.3),i=Math.pow(yl(t[1]),1.3);return s()*(e+i)<e?t[0]:t[1]}function xd(s,t,e,i){let n=t[0].stats.def*e+t[0].stats.speed*i,r=t[1].stats.def*e+t[1].stats.speed*i;return s()*(n+r)<n?t[0]:t[1]}function _d(s){return .45+s.stats.def*.055+s.stats.speed*.025}function yd(s){return 1.35-s.stats.hnd*.06}function Tx(s,t){let e=Qt.length,i=o=>Number.isInteger(o)&&o>=0&&o<e,n=i(t.home)?t.home:-1,r=i(t.away)?t.away:-1,a=o=>Td(Sd(o+":"+String(s)));if(n<0&&r<0){let o=a("matchup");n=Math.floor(o()*e),r=Math.floor(o()*(e-1)),r>=n&&(r+=1)}else n<0?n=(r+1+Math.floor(a("home")()*(e-1)))%e:r<0?r=(n+1+Math.floor(a("away")()*(e-1)))%e:n===r&&(r=(n+1)%e);return[n,r]}function vd(s,t){let e=Qt[s],i=pd[e.id]||pd.vipers,n=Fc.filter(h=>h.team===s).map(h=>({id:h.id,name:h.name,team:s,pos:h.pos,height:h.height,stats:h.stats,box:{pts:0,reb:0,ast:0,stl:0,blk:0,dunks:0,tpm:0,fga:0,tpa:0}}));if(n.length!==2)throw new Error(`Team ${e.id} must have exactly 2 players`);let[r,a]=n,o=(r.stats.speed+a.stats.speed)/2,l=(r.stats.hnd+a.stats.hnd)/2,c=(1+(o-7)*ye.paceSpeed+(l-7)*ye.paceHnd)*i.pace;return{index:s,side:t,style:i,players:n,pace:c,avgHnd:l,avgReb:(yl(r)+yl(a))/2,fast:!1,score:0}}function bd(s,t,e){let i=t.stats;switch(s){case"dunk":return .74+(i.pwr-6)*.022+(i.speed-6)*.01;case"oop":return .76+(i.pwr-6)*.02+e.stats.hnd*.004;case"layup":return .6+(i.sht-6)*.018+(i.speed-6)*.014+(i.pwr-6)*.008;case"mid":return .46+(i.sht-6)*.026+(i.speed-6)*.004;case"three":return .335+(i.tp-6)*.026+(i.sht-6)*.006;default:return .05+Math.max(0,i.tp-5)*.013}}function Md(s,t,e){let[i,n]=s.players;if(t.heave){let y=i.stats.tp+2.5,A=n.stats.tp+2.5;return e()*(y+A)<y?{p:i,other:n,type:"heave"}:{p:n,other:i,type:"heave"}}let r=s.style,a=t.mode==="push",o=a?t.diff<=-3?ye.push3:1.3:1,l=a?t.diff>=-2?1.35:.85:1,c=(1+.55*(t.putback?1:0))*(1+.45*(t.fastBreak?1:0))*l,h=(1-.45*(t.putback?1:0))*(1+.05*(t.fastBreak?1:0))*o,d=t.buzzer,u=d?t.diff<=-3?1.5:t.diff<0?.6:1.25:1,f=d?t.diff<0&&t.diff>=-2?1.45:1.08:1,p=new Array(10);for(let y=0;y<2;y++){let A=y===0?i:n,b=y===0?n:i,w=A.stats,E=A.pos==="GUARD"?.86:1.34,_=ye.wDunk*Math.pow(Math.max(0,w.pwr-2),1.5)*(.55+w.speed*.045)*(1+(A.height-1.85)*.7)*r.dunk*Cn.dunkAggro*E*c*f,S=os(ye.oop*(.25+b.stats.hnd*.06+w.speed*.03)*r.oop*(t.putback?.25:1)*(d?.3:1)*(t.fastBreak?1.25:1),0,.6),L=_*S;_*=1-S;let I=ye.wLayup*(w.speed*.85+w.hnd*.85+w.sht*.35+w.pwr*.35)*(.8+w.pwr*.03)*r.layup*E*c*f,C=ye.wMid*(w.sht*1.15+w.tp*.18+w.speed*.22+w.hnd*.25)*r.mid*E*h*(A.height>=2?.85:1.05)*f,R=ye.wThree*Math.pow(w.tp,1.65)*(.75+w.sht*.035)*r.three*E*h*u;t.forced&&(_*=.15,L*=.1,I*=.35,C*=1.5,R*=1.4),p[y*5]=_,p[y*5+1]=L,p[y*5+2]=I,p[y*5+3]=C,p[y*5+4]=R}let g=Sx(e,p),m=g<5?0:1,x=["dunk","oop","layup","mid","three"][g%5];return m===0?{p:i,other:n,type:x}:{p:n,other:i,type:x}}function Ex(s,t,e){let i=e.rng,n=e.putback;for(let r=0;r<24;r++){e.putback=!1;let a=e.clock;if(a<=.001)return s.side;let o=s.score-t.score,l="normal";e.period>=le.periods-1&&a<=ye.lateWindow&&(o<0?l="push":o>0?l="stall":e.period===le.periods-1&&a<=ye.holdWindow&&(l="hold"));let c=s.fast;s.fast=!1;let h=.62*Cn.passIQ+(s.avgHnd-7)*.03-(l==="stall"?.08:0)+(l==="push"?.05:0)-(c?.1:0)-(n?.2:0);h=os(h,.1,.72);let d=0;for(;d<3&&i()<h;)d++;let u={mode:l,diff:o,putback:n,fastBreak:c,buzzer:!1,forced:!1,heave:!1},f=Md(s,u,i),p=s.pace*(l==="push"?ye.pushPace:l==="stall"?ye.stallPace:1)*(c?1.28:1),g=(ye.baseTime+d*ye.passTime+i()*ye.timeJitter+ye.shotTime[f.type])/p;if(l==="hold")g=a;else if(l==="stall"){i()<ye.stallWinder&&(g=e.shotClock+.01);let Ut=a-ye.leaveTime;Ut>1.5&&g>Ut&&(g=Ut)}g=Math.max(g,1);let m=!1,x=!1,y=!1;g>=a?(g=a,m=!0,a<=ye.heaveClock&&(y=!0)):g>=e.shotClock&&(g=e.shotClock,x=!0,e.shotClock<=1.4&&(y=!0)),(m||x||y)&&(u.buzzer=m,u.forced=x,u.heave=y,f=Md(s,u,i));let A=s.players[0].stats.hnd,b=s.players[1].stats.hnd,w=i()*(A+b)<A?s.players[0]:s.players[1],E=xd(i,t.players,.7,.4),_=xd(i,t.players,.8,.5),S=t.style.steal*Cn.steal,L=ye.strip*_d(E)*yd(w)*S*(l==="stall"?1.3:1),I=ye.intercept*_d(_)*yd(w)*S,C=null,R=0;if(i()<L)C=E,R=g*(.12+i()*.45);else for(let Ut=0;Ut<d;Ut++)if(i()<I){C=_,R=g*(.25+i()*.5);break}if(C)return R>=a-.001?(e.clock=0,t.side):(e.clock=a-R,C.box.stl+=1,t.fast=!0,t.side);if(x&&i()<ye.violation)return e.clock=a-g,t.side;let k=f.p,N=f.other,X=k.stats,z=f.type,q=z==="three"||z==="heave",rt=z==="dunk"||z==="oop"||z==="layup",$=q?3:2,[et,Z]=t.players,Tt=Ut=>Ut.stats.def*.5+Ut.stats.pwr*.35+(Ut.height-1.9)*12,It=Ut=>Ut.stats.def*.7+Ut.stats.speed*.3,K=Tt(et)>=Tt(Z),pt=It(et)>=It(Z),yt=rt?K?et:Z:pt?et:Z,Et=K?et:Z,ct=yt.stats.def*t.style.def,J=os((yt.height-k.height)*.9,-.6,.9),Dt;z==="three"?Dt=(ct-6)*.0075+.002*t.style.def:z==="mid"?Dt=(ct-6)*.011:z==="layup"?Dt=(ct-6)*.0145+J*.035:z==="dunk"?Dt=(ct-6)*.011+J*.03:z==="oop"?Dt=(ct-6)*.008+J*.02:Dt=0,Dt=Math.max(0,Dt)*Cn.contest*ye.contest;let wt=bd(z,k,N)-Dt*(.45+i()*.85);d>=2&&(wt+=.015*(Cn.green/.88)+(Cn.passIQ-.9)*.05),c&&rt&&(wt+=.035),n&&(wt-=.02),m&&!y&&(wt-=.02),x&&(wt-=.05),l==="push"&&(wt+=ye.pushBoost+(a<=ye.clampWindow?ye.clampPush:0)),l==="stall"&&(wt-=ye.stallPen+(a<=ye.clampWindow?ye.clampStall:0)),l==="hold"&&(wt-=ye.holdPen),m&&l==="push"&&(wt+=ye.clutchBoost),wt*=.95+Cn.shotIQ*.08,y&&(wt=bd("heave",k,N)),wt=os(wt,.02,.95);let Jt=!1,ce=ye.block[z]||0;if(ce>0){let Ut=Et.stats,Re=ce*(.45+Ut.def*.055+Ut.pwr*.04)*os(1-X.pwr*.045+X.speed*.015,.35,1.25)*os(1+(Et.height-k.height)*.9,.55,1.5)*t.style.block*Cn.block*(c?.6:1);i()<Re&&(Jt=!0)}if(k.box.fga+=1,q&&(k.box.tpa+=1),e.clock=Math.max(0,a-g),!Jt&&i()<wt){s.score+=$,e.q[s.side]+=$,k.box.pts+=$,q&&(k.box.tpm+=1,e.threes+=1),(z==="dunk"||z==="oop")&&(k.box.dunks+=1,e.dunks+=1);let Ut=z==="oop";if(!Ut&&d>0&&z!=="heave"){let Ge=(z==="dunk"?.8:z==="layup"?.58:z==="mid"?.48:.68)*(.55+d*.15)*(.72+Cn.passIQ*.36+(N.stats.hnd-7)*.04);i()<Ge&&(Ut=!0)}return Ut&&(N.box.ast+=1),t.side}if(Jt&&(Et.box.blk+=1),m||e.clock<=.02)return e.clock=0,t.side;let ee=os(ye.oreb+(n?.03:0)+(q?.02:0)-(Jt?.04:0)+(s.avgReb-t.avgReb)*.016,.08,.46);if(i()<ee){let Ut=.85+i()*.7;if(Ut>=e.clock)return e.clock=0,t.side;e.clock-=Ut,gd(i,s.players).box.reb+=1,e.shotClock=le.offReboundShotClock,n=!0;continue}return gd(i,t.players).box.reb+=1,e.shotClock=le.shotClock,e.clock=Math.max(0,e.clock-(.12+i()*.3)),t.side}return s.side}function wx(s){let{rng:t,sides:e}=s,i=f=>f.players.reduce((p,g)=>p+Math.pow(g.stats.sht+g.stats.tp*.4+g.stats.speed*.2,2),0),n=i(e[0]),r=i(e[1]),a=t()*(n+r)<n?0:1,o=e[a],[l,c]=o.players,h=l.stats.sht+l.stats.tp*.4,d=c.stats.sht+c.stats.tp*.4,u=t()*(h+d)<h?l:c;u.box.pts+=2,u.box.fga+=1,o.score+=2,s.q[a]+=2}function vl(s,t={}){let e=md(),i=Td(Sd(s)),n=t&&typeof t=="object"?t:{},[r,a]=Tx(s,n),o=[vd(r,0),vd(a,1)],l={rng:i,clock:0,shotClock:le.shotClock,period:0,putback:!1,q:[0,0],quarters:[],dunks:0,threes:0,sides:o},c=le.periods,h=i()<.5?0:1,d=0;for(let f=0;;f++){l.period=f,l.clock=f<c?le.quarterSeconds:le.overtimeSeconds,l.shotClock=le.shotClock,l.putback=!1,l.q=[0,0],o[0].fast=!1,o[1].fast=!1;let p=(h+f)%2;for(let m=0;m<2e3&&l.clock>.001;m++)l.shotClock=le.shotClock,p=Ex(o[p],o[1-p],l);let g=f>=c-1;if(g&&o[0].score===o[1].score&&(d+=1,d>=le.maxOvertimes?wx(l):g=!1),l.quarters.push([l.q[0],l.q[1]]),g)break}let u=[];for(let f of o)for(let p of f.players)u.push({id:p.id,name:p.name,team:p.team,pts:p.box.pts,reb:p.box.reb,ast:p.box.ast,stl:p.box.stl,blk:p.box.blk,dunks:p.box.dunks,tpm:p.box.tpm,fga:p.box.fga,tpa:p.box.tpa});return{score:[o[0].score,o[1].score],quarters:l.quarters,dunks:l.dunks,seconds:le.periods*le.quarterSeconds+d*le.overtimeSeconds,quarterCount:l.quarters.length,overtimes:d,teams:[r,a],wallMs:Math.max(0,md()-e),threes:l.threes,players:u}}var Vc={jumper:{goodStart:.37,greenStart:.46,greenEnd:.62,goodEnd:.72,max:1},layup:{goodStart:.29,greenStart:.4,greenEnd:.57,goodEnd:.67,max:.86}},Ax={key:"human",aiSpeed:1,reaction:.15,green:.86,contest:1,steal:1,block:1,passIQ:1,shotIQ:1,dunkAggro:1,help:1},Kr={vipers:{drive:.45,three:.2,mid:.12,pass:.23},comets:{drive:.33,three:.35,mid:.2,pass:.12},krakens:{drive:.32,three:.22,mid:.2,pass:.26},jackals:{drive:.2,three:.4,mid:.28,pass:.12}},Rx=[{x:7.3,z:0},{x:5,z:5.15},{x:5,z:-5.15},{x:1.25,z:6.95},{x:1.25,z:-6.95}],Cx=[{x:5.25,z:0},{x:3.85,z:2.85},{x:3.85,z:-2.85},{x:2.2,z:3.6},{x:2.2,z:-3.6}],Jr=Object.freeze({x:0,y:0,shoot:!1,shootPressed:!1,shootReleased:!1,passPressed:!1,hustlePressed:!1,turbo:!1,turboPressed:!1}),bl=Object.freeze({p1:Jr,p2:Jr}),Px=29,Ed=15.5,Ix=1.3,Lx=1.12;function Wc(s){return s<=1?"OT":`${s}OT`}function wd(s,t){return t?"SUDDEN DEATH":s<le.periods?["1ST QUARTER","2ND QUARTER","3RD QUARTER","4TH QUARTER"][s]:Wc(s-le.periods+1)}function Ad(s){let t=["TH","ST","ND","RD"],e=s%100;return s+(t[(e-20)%10]||t[e]||t[0])}function Rd(s){let t=s.s;s.body.position.y=t.bodyPY,s.body.rotation.set(t.bodyX,t.bodyY,t.bodyZ),s.spinner.rotation.y=t.spinY,s.head.rotation.set(t.headX,t.headY,0),s.armL.shoulder.rotation.set(t.shLx,0,t.shLz),s.armL.elbow.rotation.x=t.elLx,s.armR.shoulder.rotation.set(t.shRx,0,t.shRz),s.armR.elbow.rotation.x=t.elRx,s.legL.hip.rotation.set(t.hipLx,0,t.hipLz),s.legL.knee.rotation.x=t.kneeLx,s.legR.hip.rotation.set(t.hipRx,0,t.hipRz),s.legR.knee.rotation.x=t.kneeRx}function Dx(){let s=new Pe,t=new ke({color:"#ff7a1c",roughness:.56,metalness:.02,emissive:"#ff4a00",emissiveIntensity:.16}),e=new kt(new ze(St.ballR,22,16),t);e.castShadow=!0,s.add(e);let i=new ke({color:"#1b0c16",roughness:.7}),n=new _i(St.ballR*1.004,.0085,6,36),r=new kt(n,i),a=new kt(n,i);a.rotation.y=Math.PI/2;let o=new kt(n,i);return o.rotation.x=Math.PI/2,s.add(r,a,o),s.traverse(l=>{l.isMesh&&(l.frustumCulled=!1)}),{group:s,core:e,mat:t}}var Ml=class{constructor({scene:t,world:e,fx:i,audio:n,ui:r}){this.scene=t,this.world=e,this.fx=i,this.audio=n,this.ui=r,this.fastMode=!1,this.paused=!1,this.time=0,this.stateTime=0,this.phase="menu",this.sub="menu",this.clockLeft=0,this.scores=[0,0],this.period=0,this.quarters=[],this.periodScore=[0,0],this.shotClock=le.shotClock,this.possession=0,this.suddenDeath=!1,this.hornPending=!1,this.endingPeriod=!1,this.manualSwitch=[0,0],this.manualTarget=[-1,-1],this.activeLocal=[0,2],this.controllers=[-1,-1],this.selectedDiff="allstar",this.teamDiff=[Oi.allstar,Oi.allstar],this.teamStyle=[Kr.vipers,Kr.comets],this.config=null,this.homeIdx=0,this.awayIdx=1,this.showcaseTeams=[0,1],this.players=[],this.rng=Ki(1),this.hype=.34,this.tip=null,this.dead=null,this.replay=null,this.finalInfo=null,this.pendingRebound=null,this._preReplay=null,this.snapshots=[],this._snapAcc=0,this._prevClockSec=99,this._hintText="",this._confettiT=0,this._menuT=0,this._lastMeter=null,this._resultHold=0,this._emberT=0,this._rebKey=0,this._defPrimary=[-1,-1],this._curControls=bl,this._frameDt=1/60,this._menuBallT=0,this.breakT=0,this.breakDur=0,this.breakKind="quarter",this.camPos=new H(0,4.9,13.2),this.camLook=new H(0,2.2,-1),this.camFov=48,this._camPosT=new H(0,4.9,13.2),this._camLookT=new H(0,2.2,-1);let a=Dx();this.ball={group:a.group,core:a.core,mat:a.mat,state:"hidden",vx:0,vy:0,vz:0,shot:null,pass:null,holder:null,dunkP:null,looseT:0,lastTeam:0,hot:!1,spinX:0,spinZ:0,trailT:0,tipT:0,tipFrom:new H,tipTo:new H,tipPeak:3.8},this.scene.add(this.ball.group),this.ballAura=Bc(.55),this.ball.group.add(this.ballAura.group),this.ballAura.group.visible=!1,this.indicator=ed("#ffe14a"),this.scene.add(this.indicator.group),this._enterMenuWithTeams(0,1)}get quarter(){return this.phase==="menu"?1:this.period+1}get clock(){return this.phase==="menu"||this.phase==="break"||this.phase==="final"?0:Math.max(0,this.clockLeft)}get score(){return[this.scores[0],this.scores[1]]}get done(){return this.phase==="final"}simulate(t,e={}){return vl(t,e)}_sfx(t,...e){if(this.fastMode)return;let i=this.audio[t];typeof i=="function"&&i(...e)}_fxRing(t,e,i,n,r,a,o){this.fastMode||this.fx.ring(t,e,i,n,r,a,o)}_fxSparks(t,e){this.fastMode||this.fx.sparks(t,e)}_fxFireBurst(t,e){this.fastMode||this.fx.fireBurst(t,e)}_fxEmbers(t,e,i){this.fastMode||this.fx.emberTrail(t,e,i)}_fxDust(t,e,i){this.fastMode||this.fx.dust(t,e,i)}_fxConfetti(t,e){this.fastMode||this.fx.confetti(t,e)}_callout(t,e="",i={}){this.fastMode||this.ui.callout(t,e,i)}_feedback(t,e="",i="neutral"){this.fastMode||this.ui.showShotFeedback(t,e,i)}_setHint(t){this._hintText!==t&&(this._hintText=t,this.fastMode||this.ui.setHint(t))}_makeRuntime(t,e,i,n){let r=Qt[i],a=dd(t,r),o=Bc(1.05);o.group.position.y=1.28*a.heightScale,o.group.visible=!1,a.outer.add(o.group),this.scene.add(a.outer);let l={def:t,side:e,teamIdx:i,idx:n,local:n%2,rig:a,aura:o,x:0,z:0,y:0,vx:0,vz:0,heading:0,runPhase:0,action:"idle",actionT:0,actionDur:0,stance:"idle",hasBall:!1,dribblePhase:0,chargeActive:!1,chargeT:0,chargeType:"jumper",chargeForced:!1,chargePct:0,jump:null,jumpKind:null,passKind:null,dunkVariant:null,dunkScoreAt:.56,dunkData:null,oopTarget:null,oopPasser:null,oopPasserIdx:-1,passAnimT:0,turbo:100,turboLock:!1,onFire:!1,streak:0,controlled:!1,stumbleT:0,spinT:0,moveSpeed:0,_moved:!1,lastPassFrom:null,receiveT:-99,stats:{pts:0,reb:0,ast:0,stl:0,blk:0,dunks:0,tpm:0,fga:0,fgm:0,tpa:0},ai:{plan:"idle",planT:0,spot:null,driveZ:0,releaseAt:.5,oopCD:0,cutT:0,cutCD:1+Math.random()*2,cutSide:1,cutDrift:0,rebKey:0,rebZ:0,laneCD:0,afterPass:0,stealTryCD:0,shoveCD:0,jumpCD:0,thinkT:0,switchCD:0,holdT:0,cutReady:!1}};return a.outer.position.set(0,0,0),a.outer.rotation.y=0,l}_disposeRoster(){for(let t of this.players)t.rig&&t.rig.dispose();this.players=[]}_buildRoster(t,e){this._disposeRoster();let i=[t,e],n=[];for(let r=0;r<2;r++){let a=Zr(i[r]);for(let o=0;o<2;o++)n.push(this._makeRuntime(a[o%a.length],r,i[r],r*2+o))}this.players=n,this._byTeam=[n.slice(0,2),n.slice(2,4)]}_enterMenuWithTeams(t,e){let i=Qt.length,n=Number.isInteger(t)?t:0,r=Number.isInteger(e)?e:1;n=ot(n,0,i-1),r=ot(r,0,i-1),r===n&&(r=(n+1)%i),this.showcaseTeams=[n,r],this.homeIdx=n,this.awayIdx=r,this._buildRoster(n,r);let a=[[-2.55,2],[-1.05,2.95],[1.35,2.25],[2.95,3.15]];for(let o=0;o<this.players.length;o++){let l=this.players[o];l.x=a[o][0],l.z=a[o][1],l.heading=.12-o*.08,l.action="idle",l.actionT=0,l.actionDur=0,l.stance="idle",l.rig.outer.position.set(l.x,0,l.z),l.rig.outer.rotation.y=l.heading}this.world.setTeams(n,r),this.phase="menu",this.sub="menu",this.clockLeft=0,this.scores=[0,0],this.period=0,this.quarters=[],this.periodScore=[0,0],this.hornPending=!1,this.endingPeriod=!1,this.tip=null,this.dead=null,this.replay=null,this.finalInfo=null,this.pendingRebound=null,this.snapshots=[],this._preReplay=null,this.ball.state="menu",this.ball.shot=null,this.ball.pass=null,this.ball.holder=null,this.ball.vx=this.ball.vy=this.ball.vz=0,this.ball.group.visible=!0,this.ball.group.scale.setScalar(1),this.ball.hot=!1,this.ballAura.group.visible=!1,this.ball.mat.emissiveIntensity=.16,this.hype=.34,this.indicator.group.visible=!1,this.ui&&(this.ui.showHUD(!1),this.ui.setReplay(!1),this.ui.hideBreak(),this.ui.hideFinal(),this.ui.setShotMeter(null),this.ui.clearCallout(),this.ui.setHint("")),this._hintText=""}enterMenu(){let t=this.config?[this.config.home,this.config.away]:this.showcaseTeams;this.config=null,this.paused=!1,this._enterMenuWithTeams(t[0],t[1])}previewTeams(t,e){this.phase==="menu"&&(this.homeIdx===t&&this.awayIdx===e&&this.showcaseTeams[0]===t||this._enterMenuWithTeams(t,e))}startMatch(t={}){let e=Qt.length,i=Number.isInteger(t.home)?t.home:0,n=Number.isInteger(t.away)?t.away:1;i=(i%e+e)%e,n=(n%e+e)%e,n===i&&(n=(i+1)%e);let r=t.mode==="2p"||t.mode==="1p"||t.mode==="cpu"?t.mode:"1p";t.cpu&&(r="cpu");let a=r==="cpu"?"showtime":Oi[t.difficulty]&&t.difficulty!=="showtime"?t.difficulty:"allstar",o=r==="2p"?[0,1]:r==="cpu"?[-1,-1]:[0,-1],l=Oi[a];return this.selectedDiff=a,this.controllers=o,this.teamDiff=[o[0]>=0?Oi.allstar:l,o[1]>=0?Oi.allstar:l],this.config={home:i,away:n,mode:r,difficulty:a,controllers:o,seed:t.seed??`${Date.now()}-${Math.random()}`,music:t.music||(r==="cpu"?"film":"game"),modeLabel:t.modeLabel||(r==="cpu"?"CPU SHOWCASE":r==="2p"?"2P VERSUS":"1P VS CPU")},this.homeIdx=i,this.awayIdx=n,this.rng=Ki(Ju(this.config.seed)),this.teamStyle=[Kr[Qt[i].id],Kr[Qt[n].id]],this.fastMode=!1,this.paused=!1,this.stateTime=0,this.scores=[0,0],this.period=0,this.quarters=[],this.periodScore=[0,0],this.clockLeft=le.quarterSeconds,this.shotClock=le.shotClock,this.possession=0,this.suddenDeath=!1,this.hornPending=!1,this.endingPeriod=!1,this.manualSwitch=[0,0],this.activeLocal=[0,2],this.tip=null,this.dead=null,this.replay=null,this.finalInfo=null,this.pendingRebound=null,this.snapshots=[],this._preReplay=null,this._prevClockSec=99,this._lastMeter=null,this._resultHold=0,this.hype=.42,this._buildRoster(i,n),this.world.setTeams(i,n),this.ui&&(this.ui.hideMenus(),this.ui.setReplay(!1),this.ui.hideBreak(),this.ui.hideFinal(),this.ui.hidePause(),this.ui.setShotMeter(null),this.ui.clearCallout(),this.ui.setHint(""),this._hintText="",this.ui.configureMatch({home:i,away:n,mode:r,difficulty:a,controllers:o,players:this.players.map(c=>c.def)}),this.ui.showHUD(!0)),this._sfx("startMusic",this.config.music),this._startTipOff(),this}debugFastForward(t=60,e=6e4){let i=this.fastMode;this.fastMode=!0;let n=Math.max(1,Math.min(e,Math.ceil(t*30)));for(let a=0;a<n&&!(this.phase==="menu"||this.phase==="final");a++)this.update(1/30,bl);this.fastMode=i;let r=!!(this.ui&&this.ui.muted);return i||this.audio.setMuted(r),this.fastMode&&this.audio.setMuted(!0),{phase:this.phase,clock:this.clock,quarter:this.quarter,score:this.score}}_dirOf(t){return t===0?1:-1}_hoopOf(t){return this._dirOf(t)*St.hoopX}_sideOfHoopX(t){return t>=0?0:1}_attackX(t){return this._dirOf(t.side)*St.hoopX}_onOwnHalf(t){return t.x*this._dirOf(t.side)<.1}_isCourtSide(t){return this._dirOf(t.side)*t.x>.6}_distToHoop(t){return Math.hypot(this._hoopOf(t.side)-t.x,t.z)}_weightedPick(t){return ju(this.rng,t)}_padFor(t){if(!this.config)return null;let e=this.controllers[t.side];return e<0?null:t.controlled?e===1?this._curControls?.p2||Jr:this._curControls?.p1||Jr:null}_diffForAI(t){return this.teamDiff[t.side]}_diffForActor(t){return t.controlled?Ax:this.teamDiff[t.side]}_resetPlayerStance(t){t.hasBall=!1,t.action="idle",t.actionT=0,t.actionDur=0,t.chargeActive=!1,t.chargeT=0,t.chargePct=0,t.jump=null,t.jumpKind=null,t.dunkData=null,t.dunkVariant=null,t.passKind=null,t.oopTarget=null,t.oopPasser=null,t.oopPasserIdx=-1,t.oopRunStarted=!1,t.chargeType="jumper",t.stumbleT=0,t.vx=0,t.vz=0,t.y=0,t.lastPassFrom=null,t.receiveT=-99,t.ai.plan="idle",t.ai.planT=0,t.ai.spot=null,t.rig.outer.position.y=0}_resetPlayersForStoppage(){for(let t of this.players)this._resetPlayerStance(t),t.stance="idle"}_startTipOff(){this.phase==="break"&&this.ui&&this.ui.hideBreak(),this.phase="tipoff",this.sub="tipoff",this.endingPeriod=!1,this.hornPending=!1,this.replay=null,this.dead=null,this.pendingRebound=null,this.ball.shot=null,this.ball.pass=null,this.ball.holder=null,this.ball.dunkP=null,this.ball.vx=this.ball.vy=this.ball.vz=0,this.ball.looseT=0,this.ballAura.group.visible=!1,this.ball.hot=!1,this.ball.group.visible=!0,this.ball.group.scale.setScalar(1),this.ball.group.rotation.set(0,0,0),this.shotClock=le.shotClock,this.clockLeft=this.period<le.periods?le.quarterSeconds:le.overtimeSeconds,this._prevClockSec=99,this.snapshots=[],this._snapAcc=0,this._preReplay=null,this.manualSwitch=[0,0],this.manualTarget=[-1,-1],this._setHint(""),this.indicator.group.visible=!1,this.ui&&(this.ui.setReplay(!1),this.ui.setShotMeter(null),this.ui.clearCallout(),this.ui.hideBreak());for(let c of this.players)this._resetPlayerStance(c),c.onFire=!1,c.streak=0,c.aura.group.visible=!1,c.stance="idle";let t=this.players[1],e=this.players[3],i=this.players[0],n=this.players[2];i.x=-3.1,i.z=1.25,n.x=3.1,n.z=-1.25,t.x=-.78,t.z=0,e.x=.78,e.z=0;for(let c of this.players){let h=c===t||c===e?c.side===0?-.78:.78:0,d=c===t||c===e?0:c.side===0?.4:-.4;c.heading=Math.atan2(h-c.x,d-c.z),c.rig.outer.position.set(c.x,0,c.z),c.rig.outer.rotation.y=c.heading,c.rig.outer.position.y=0}this.activeLocal=[i.idx,n.idx];let r=Math.pow(t.def.stats.pwr*.55+t.def.height*4+this.rng()*2.2,1),a=Math.pow(e.def.stats.pwr*.55+e.def.height*4+this.rng()*2.2,1),o=this.rng()*(r+a)<r?t:e,l=o===t?i:n;this.possession=o.side,this.tip={t:0,jumped:!1,launched:!1,winner:o,receiver:l,catchX:o.side===0?-1.45:1.45,catchZ:o.side===0?.55:-.55,recvX:l.x,recvZ:l.z,tipFrom:this.ball.tipFrom,tipTo:this.ball.tipTo},this.ball.state="tip",this.ball.holder=null,this.ball.lastTeam=o.side,this.ball.group.position.set(0,2.95,0),this.ball.group.rotation.set(0,0,0),this.hype=Math.max(this.hype,.5),this._sfx("tipWhistle"),this._sfx("crowdCheer",.5)}_updateTipOff(t){let e=this.tip;if(!e){this._startTipOff();return}e.t+=t;let i=[this.players[1],this.players[3]];if(e.t>=.32&&!e.jumped){e.jumped=!0;for(let r of i)r.action="tip",r.actionT=0,r.actionDur=.92,r.jump={kind:"tip",t:0,dur:.92,h:1.02};this._sfx("jump")}for(let r of i)if(r.jump){r.actionT+=t,r.jump.t+=t;let a=ot(r.jump.t/r.jump.dur,0,1);r.y=4*r.jump.h*a*(1-a),r.rig.outer.position.y=r.y,a>=1&&(r.jump=null,r.action="idle",r.actionT=0,r.actionDur=0,r.y=0,r.rig.outer.position.y=0)}let n=e.receiver;if(e.t>=.72&&!e.launched&&(e.launched=!0,e.tipFrom.set(0,3.05,0),e.tipTo.set(e.catchX,1.34*n.rig.heightScale,e.catchZ),this.ball.state="tipFlight",n.action="run",n.actionDur=0,n.actionT=0,this._sfx("pass")),e.launched){let r=ot((e.t-.72)/.8,0,1),a=kc(r);n.x=Kt(e.recvX,e.catchX,a),n.z=Kt(e.recvZ,e.catchZ,a),n.vx=0,n.vz=0,n.heading=Math.atan2(-n.x,-n.z),n.rig.outer.position.set(n.x,0,n.z),n.rig.outer.rotation.y=n.heading;let o=this.ball.group.position;o.x=Kt(e.tipFrom.x,e.tipTo.x,a),o.z=Kt(e.tipFrom.z,e.tipTo.z,a),o.y=Kt(e.tipFrom.y,e.tipTo.y,a)+4*1.08*r*(1-r),this.ball.group.rotation.x-=t*9,this.ball.group.rotation.z+=t*5}e.t>=1.52&&(n.x=e.catchX,n.z=e.catchZ,n.heading=Math.atan2(-n.x,-n.z),n.rig.outer.position.set(n.x,0,n.z),n.action="idle",n.actionT=0,n.actionDur=0,n.hasBall=!0,n.receiveT=-99,this.ball.state="held",this.ball.holder=n,this.tip=null,this.possession=n.side,this.activeLocal[n.side]=n.idx,this.phase="play",this.sub="live",this.shotClock=le.shotClock,this._callout("TIP-OFF!",`${Qt[this.homeIdx].abbr} vs ${Qt[this.awayIdx].abbr}`,{kind:"generic",priority:3,duration:1.25,sound:"none",voiceText:wi(this.rng,vi.tip)}))}_hasPendingAttempt(){if(this.ball.state==="shot"||this.ball.state==="dunk"||this.ball.state==="pass"&&this.ball.pass&&this.ball.pass.oop)return!0;for(let t of this.players)if(t.action==="dunk"||t.dunkData&&!t.dunkData.resolved)return!0;return!1}_onHorn(){if(this._sfx("buzzer"),this._hasPendingAttempt()){this.hornPending=!0,this.ball.shot&&(this.ball.shot.buzzer=!0);return}this._finishPeriod()}_checkClockAndShotClock(t){if(this.hornPending)return;this.clockLeft=Math.max(0,this.clockLeft-t);let e=this.ball.state==="held",i=this.ball.state==="pass"&&this.ball.pass&&!this.ball.pass.oop,n=e||i;n&&(this.shotClock=Math.max(0,this.shotClock-t));let r=Math.ceil(this.clockLeft);if(this.clockLeft<=5.02&&r!==this._prevClockSec&&r>0&&(this._prevClockSec=r,this._sfx("tick")),this.clockLeft<=0){this.clockLeft=0,this._onHorn();return}n&&this.shotClock<=0&&(this.shotClock=0,this._shotClockViolation())}_shotClockViolation(){let t=this.ball.holder;this._sfx("shotclockBuzzer"),this._sfx("crowdOoh"),this._callout("SHOT CLOCK VIOLATION!","TURNOVER",{kind:"generic",priority:5,duration:1.45,sound:"none",voiceText:wi(this.rng,vi.shotclock)});for(let n of this.players)n.chargeActive&&this._cancelCharge(n),n.action==="charge"&&(n.action="idle",n.actionT=0,n.actionDur=0);let e=t?t.x:0,i=t?t.z:0;this.ball.state="drop",this.ball.holder=null,this.ball.pass=null,this.ball.shot=null,this.ball.group.position.set(e,.4,i),this.ball.vx=0,this.ball.vy=0,this.ball.vz=0;for(let n of this.players)n.hasBall=!1;this._beginDead("violation",1-this.possession,1.05,null,!1)}_beginDead(t,e,i,n=null,r=!1){this.sub="dead",this.dead={t:0,dur:i,nextTeam:e,reason:t,replayEvent:n,replayStarted:!1,endGame:r},this.pendingRebound=null,this.ball.pass=null,this.ball.holder=null;for(let a of this.players)a.hasBall=!1,a.chargeActive&&this._cancelCharge(a),a.action==="charge"&&(a.action="idle",a.actionT=0,a.actionDur=0);this.ui&&this.ui.setShotMeter(null),this._setHint("")}_updateDead(t){let e=this.dead;if(!e){this._inbound(this.possession);return}if(e.t+=t,this.ball.state!=="loose"&&this.ball.state!=="drop"&&this.ball.state==="held"&&(this.ball.state="drop"),this._advanceAll(t,!1),this._updateBall(t,!1),!(e.t>=.55&&e.replayEvent&&!e.replayStarted&&(e.replayStarted=!0,this._tryStartReplay(e.replayEvent,"dead")))&&e.t>=e.dur){if(e.endGame){this._finishPeriod();return}this._inbound(e.nextTeam)}}_inbound(t){t=t===0?0:1,this.phase="play",this.sub="live",this.dead=null,this.replay=null,this.pendingRebound=null,this.possession=t,this.shotClock=le.shotClock,this.endingPeriod=!1,this.ui&&(this.ui.setReplay(!1),this.ui.setShotMeter(null),this.ui.hideBreak(),this.ui.hideFinal()),this._setHint(""),this.ball.shot=null,this.ball.pass=null,this.ball.holder=null,this.ball.dunkP=null,this.ball.vx=this.ball.vy=this.ball.vz=0,this.ball.looseT=0,this.ball.group.visible=!0,this.ball.group.scale.setScalar(1),this.ball.state="held",this.ball.lastTeam=t,this.ball.hot=!1,this.ballAura.group.visible=!1,this.indicator.group.visible=!1,this.manualTarget=[-1,-1],this.snapshots=[],this._snapAcc=0;let e=this._byTeam[t],i=this._byTeam[1-t],n=this._dirOf(t),r=[[-11*n,.9*n],[-8.9*n,-2.35*n]],a=[[2.4*n,.8*n],[4.8*n,-1.9*n]];for(let l of this.players)this._resetPlayerStance(l),l.stance="idle",l.heading=Math.atan2(l.side===t?.5*n-l.x:-1*n,0);for(let l=0;l<2;l++){let c=e[l],h=i[l];c.x=r[l][0],c.z=ot(r[l][1],-6.5,6.5),h.x=a[l][0],h.z=ot(a[l][1],-6.5,6.5),c.heading=Math.atan2(.2*n-c.x,-c.z*.2),h.heading=Math.atan2(-h.x,-h.z),c.rig.outer.position.set(c.x,0,c.z),h.rig.outer.position.set(h.x,0,h.z),c.rig.outer.rotation.y=c.heading,h.rig.outer.rotation.y=h.heading}let o=e[0];o.hasBall=!0,o.receiveT=-99,o.heading=Math.atan2(n,0),o.rig.outer.rotation.y=o.heading,this.ball.holder=o,this.activeLocal[t]=o.idx,this.activeLocal[1-t]=i[0].idx,this.manualSwitch=[0,0]}_extinguishAllFire(){for(let t of this.players)t.onFire=!1,t.streak=0,t.aura.group.visible=!1;this.ball.hot=!1,this.ballAura.group.visible=!1}_finishPeriod(){if(this.phase==="final")return;let t=this.period;this.quarters.push([this.periodScore[0],this.periodScore[1]]),this.endingPeriod=!1,this.hornPending=!1,this.dead=null,this.replay=null,this.tip=null,this.pendingRebound=null,this.ball.shot=null,this.ball.pass=null,this.ball.holder=null,this.ball.state="hidden",this.ball.group.visible=!1,this.ball.hot=!1,this.ballAura.group.visible=!1,this.indicator.group.visible=!1,this.snapshots=[],this._preReplay=null,this._extinguishAllFire(),this._resetPlayersForStoppage(),this.ui&&(this.ui.setReplay(!1),this.ui.setShotMeter(null),this.ui.clearCallout(),this.ui.setHint("")),this._hintText="";let e=le.periods,i=this.scores[0]===this.scores[1];if(t+1>=e){if(i){if(this.suddenDeath){this.period=t+1,this._beginBreak("sudden",t,le.maxOvertimes+1);return}let n=t+1-e;if(n>=le.maxOvertimes){this.suddenDeath=!0,this.period=t+1,this._beginBreak("sudden",t,le.maxOvertimes);return}this.period=t+1,this._beginBreak("ot",t,n+1);return}this._beginFinal();return}this.period=t+1,this._beginBreak(t===1?"halftime":"quarter",t,0)}_beginBreak(t,e,i=0){this.phase="break",this.sub="break",this.breakT=0,this.breakDur=t==="halftime"?3.9:3.35,this.breakKind=t,this.hornPending=!1,this.dead=null,this.replay=null,this.ball.state="hidden",this.ball.group.visible=!1,this._resetPlayersForStoppage();let n=Qt[this.homeIdx],r=Qt[this.awayIdx],a=this.scores[0],o=this.scores[1],l="",c="",h="",d="",u=Math.abs(a-o),f=a>o?n:r;if(t==="halftime")l="AFTER 2 QUARTERS",c="HALFTIME",h="NEXT \xB7 3RD QUARTER";else if(t==="quarter")l=`AFTER ${Ad(e+1)} QUARTER`,c=`END OF ${Ad(e+1)} QUARTER`,h=`NEXT \xB7 ${wd(e+1,!1)}`;else if(t==="ot"){let x=e-le.periods+1;l=e<le.periods?"TIED AFTER REGULATION":"EXTRA BASKETBALL",c=e<le.periods?"END OF 4TH QUARTER":`END OF ${Wc(x)}`,h=`NEXT \xB7 ${Wc(i)}`}else l="OVERTIME EXHAUSTED",c="SUDDEN DEATH",h="NEXT BUCKET WINS";a===o?d="TIED UP \u2014 FREE BASKETBALL!":d=`${f.city} ${f.name} LEAD BY ${u}`;let p=[...this.players].sort((x,y)=>y.stats.pts-x.stats.pts)[0],g=`THIS PERIOD \xB7 ${n.abbr} ${this.periodScore[0]} \u2014 ${this.periodScore[1]} ${r.abbr} &nbsp;\xB7&nbsp; TOP SCORER \xB7 ${p?p.def.short:"\u2014"} ${p?p.stats.pts:0} PTS`,m=`
      <div class="break-kicker">${l}</div>
      <div class="break-title">${c}</div>
      <div class="break-score">
        <div class="br-team"><span class="br-abbr">${n.abbr}</span><span class="br-name">${n.name}</span></div>
        <div class="br-num">${a}</div>
        <div class="br-dash">\u2014</div>
        <div class="br-num">${o}</div>
        <div class="br-team away"><span class="br-abbr">${r.abbr}</span><span class="br-name">${r.name}</span></div>
      </div>
      <div class="break-sub">${d}</div>
      <div class="break-stats">${g}</div>
      <div class="break-next">${h}</div>
      <div class="break-bar"><i></i></div>
    `;this.ui&&this.ui.showBreak(m),this.hype=Math.max(.3,this.hype*.8)}_updateBreak(t){this.breakT+=t;let e=ot(this.breakT/this.breakDur,0,1);if(this.ui&&this.ui.$break){let i=this.ui.$break.querySelector(".break-bar i");i&&(i.style.width=`${(1-e)*100}%`)}for(let i of this.players)i.vx=0,i.vz=0;this.breakT>=this.breakDur&&(this.ui&&this.ui.hideBreak(),this._startTipOff())}_beginFinal(){this.phase="final",this.sub="final",this.endingPeriod=!1,this.hornPending=!1,this.dead=null,this.replay=null,this.tip=null,this.ball.state="hidden",this.ball.group.visible=!1,this.ballAura.group.visible=!1,this.indicator.group.visible=!1,this.snapshots=[],this._extinguishAllFire(),this._resetPlayersForStoppage();let t=this.scores[0]>this.scores[1]?0:1,e=t===0?this.homeIdx:this.awayIdx,i=this.players.filter(r=>r.side===t),n=this.players.filter(r=>r.side!==t);for(let r=0;r<i.length;r++){let a=i[r];a.x=-1.5+r*2.6,a.z=2+r*.5,a.heading=.35-r*.2,a.action="celebrate",a.actionT=r*.3,a.actionDur=99,a.stance="idle",a.rig.outer.position.set(a.x,0,a.z),a.rig.outer.rotation.y=a.heading}for(let r=0;r<n.length;r++){let a=n[r];a.x=-1.8+r*2.8,a.z=-1.8-r*.4,a.heading=.2+r*.3,a.action="dejected",a.actionT=0,a.actionDur=99,a.stance="idle",a.rig.outer.position.set(a.x,0,a.z),a.rig.outer.rotation.y=a.heading}this.finalInfo={home:this.homeIdx,away:this.awayIdx,score:[this.scores[0],this.scores[1]],quarters:this.quarters.map(r=>[r[0],r[1]]),players:this.players.map(r=>({name:r.def.name,team:r.teamIdx,pts:r.stats.pts,reb:r.stats.reb,ast:r.stats.ast,stl:r.stats.stl,blk:r.stats.blk,dunks:r.stats.dunks,tpm:r.stats.tpm})),winner:e,winnerSide:t,modeLabel:this.config?this.config.modeLabel:"EXHIBITION"},this._confettiT=0,this.hype=.82,this.ui&&(this.ui.setReplay(!1),this.ui.setShotMeter(null),this.ui.clearCallout(),this.ui.setHint(""),this.ui.hideBreak(),this.ui.showFinal(this.finalInfo)),this._hintText="",this._sfx("finalBuzzer"),this._sfx("crowdCheer",1),this._sfx("startMusic","final"),this._fxConfetti({x:0,y:8.5,z:0,r:5.5},150)}_updateFinal(t){if(this._confettiT-=t,this._confettiT<=0){this._confettiT=1.3;let e=(this.rng()-.5)*8;this._fxConfetti({x:e,y:8.5,z:2.5,r:4.2},55)}for(let e of this.players)this._advanceActions(e,t,!1)}_other(t){return this.players[t.idx^1]||null}_hasTurbo(t){return t.onFire||!t.turboLock&&t.turbo>1}_isLocked(t){if(t.stumbleT>0)return!0;let e=t.action;return e==="charge"||e==="jumpshot"||e==="layup"||e==="jump"||e==="tip"||e==="dunk"||e==="steal"||e==="shove"||e==="pass"||e==="stumble"||e==="oopRun"}_turboMult(t){return t.onFire?1.34:t.wantTurbo&&!t.turboLock&&t.turbo>0?Ix:1}_setMove(t,e,i,n={}){if(t._moved=!0,t.wantTurbo=!!n.turbo,this.sub!=="live"||this.phase!=="play"||t.stumbleT>0||this._isLocked(t))return;let r=Math.hypot(e||0,i||0);if(r<.06){t.vx=0,t.vz=0,t.moveSpeed=0;return}let a=4.55+t.def.stats.speed*.22,o=this._turboMult(t),l=e/r,c=i/r;t.vx=l*a*o,t.vz=c*a*o,t.moveSpeed=a*o,(t.action==="idle"||t.action==="run")&&(t.action="run",t.actionT=0,t.actionDur=0)}_autoOopRun(t){let e=t.oopTarget;if(t._moved=!0,t.wantTurbo=!1,!e){t.vx=0,t.vz=0;return}let i=e.x-t.x,n=e.z-t.z,r=Math.hypot(i,n);if(r<.2){t.vx=0,t.vz=0;return}let a=4.55+t.def.stats.speed*.22,o=t.onFire?1.34:1.16;t.vx=i/r*a*o,t.vz=n/r*a*o,t.heading=Math.atan2(i,n),t.action="oopRun",t.oopRunStarted||(t.actionT=0,t.oopRunStarted=!0)}_ensureMoves(t){for(let e of this.players){let i=e.action==="jump"||e.action==="dunk"||e.action==="tip";!e._moved&&!i&&(e.vx=Rn(e.vx,0,15,t),e.vz=Rn(e.vz,0,15,t)),e.stumbleT>0&&(e.vx*=Math.exp(-4.2*t),e.vz*=Math.exp(-4.2*t))}}_updateTurbo(t,e){if(t.onFire){t.turbo=100,t.turboLock=!1;return}t.turbo=ot(t.turbo,0,100);let i=t.wantTurbo&&t._moved&&(t.action==="run"||t.action==="idle"||t.action==="oopRun")&&Math.hypot(t.vx,t.vz)>1.2;t.turboLock?(t.turbo=Math.min(100,t.turbo+Ed*e),t.turbo>=22&&(t.turboLock=!1)):i?(t.turbo-=Px*e,t.turbo<=0&&(t.turbo=0,t.turboLock=!0)):t.turbo=Math.min(100,t.turbo+Ed*e)}_integratePlayers(t){let e=this.sub==="live";for(let i of this.players){if(i.action==="dunk"){i.vx=0,i.vz=0,i.rig.outer.position.set(i.x,i.y,i.z),i.rig.outer.rotation.y=i.heading,i.stance="idle";continue}i.x+=i.vx*t,i.z+=i.vz*t,i.x=ot(i.x,-13.35,13.35),i.z=ot(i.z,-7.05,7.05);let n=Math.hypot(i.vx,i.vz);if(i.stumbleT<=0&&(i.moveSpeed=n),n>.25&&i.stumbleT<=0){let o=Math.atan2(i.vx,i.vz)-i.heading;o=Math.atan2(Math.sin(o),Math.cos(o)),i.heading+=o*(1-Math.exp(-14*t)),i.runPhase+=t*(3+n*1.7),(i.action==="idle"||i.action==="run")&&(i.action="run")}else i.action==="run"&&n<=.25&&(i.action="idle",i.actionT=0,i.actionDur=0);let r=e&&!i.hasBall&&(this.ball.state==="held"&&this.ball.holder&&this.ball.holder.side!==i.side||this.ball.state==="pass"&&this.ball.pass&&this.ball.pass.team!==i.side);i.stance=r?"defense":"idle"}}_separatePlayers(){let t=this.players,e=1.16;for(let i=0;i<t.length;i++)for(let n=i+1;n<t.length;n++){let r=t[i],a=t[n];if(r.action==="dunk"&&a.action==="dunk")continue;let o=a.x-r.x,l=a.z-r.z,c=Math.hypot(o,l);if(c>=e)continue;c<1e-4&&(o=(i%2?1:-1)*.01,l=.01,c=.014);let h=o/c,d=l/c,u=e-c;r.action==="dunk"?(a.x+=h*u,a.z+=d*u):a.action==="dunk"?(r.x-=h*u,r.z-=d*u):(r.x-=h*u*.5,r.z-=d*u*.5,a.x+=h*u*.5,a.z+=d*u*.5),r.x=ot(r.x,-13.35,13.35),r.z=ot(r.z,-7.05,7.05),a.x=ot(a.x,-13.35,13.35),a.z=ot(a.z,-7.05,7.05)}}_nearestToPoint(t,e,i){let n=null,r=1/0;for(let a of t){if(a.stumbleT>.4)continue;let o=Math.hypot(a.x-e,a.z-i);o<r&&(r=o,n=a)}return n||t[0]}_assignControl(t){this.manualTarget||(this.manualTarget=[-1,-1],this.manualSwitch=[0,0]);let e=this.ball,i=e.state==="held"?e.holder:null;for(let n=0;n<2;n++){let r=this._byTeam[n],a=this.controllers[n]>=0;if(this.manualSwitch[n]>0&&(this.manualSwitch[n]=Math.max(0,this.manualSwitch[n]-(t||0)),this.manualSwitch[n]<=0&&(this.manualTarget[n]=-1)),!a){for(let c of r)c.controlled=!1;continue}let o=null;if(this.manualSwitch[n]>0&&this.manualTarget[n]>=0&&(o=r.find(c=>c.idx===this.manualTarget[n])||null),e.state==="held"&&i&&i.side===n?o=i:e.state==="dunk"&&e.dunkP&&e.dunkP.side===n?o=e.dunkP:e.state==="pass"&&e.pass&&e.pass.team===n?o=e.pass.receiver:o||(e.state==="held"&&i?o=this._nearestToPoint(r,i.x+i.vx*.16,i.z+i.vz*.16):o=this._nearestToPoint(r,e.group.position.x,e.group.position.z)),(e.state==="loose"||e.state==="shot"||e.state==="drop"||e.state==="pass"&&e.pass&&e.pass.team!==n)&&!(this.manualSwitch[n]>0)){let c=r.find(h=>h.idx===this.activeLocal[n]);if(c&&o&&c!==o){let h=e.group.position.x,d=e.group.position.z,u=Math.hypot(c.x-h,c.z-d),f=Math.hypot(o.x-h,o.z-d);u-f<.42&&(o=c)}}o&&(this.activeLocal[n]=o.idx);for(let c of r)c.controlled=c.idx===this.activeLocal[n]}}_manualSwitch(t){if(!this.players[t.idx])return;let e=this._byTeam[t.side];if(this.controllers[t.side]<0)return;let i=e[0]===t?e[1]:e[0];i&&(this.manualTarget||(this.manualTarget=[-1,-1],this.manualSwitch=[0,0]),this.activeLocal[t.side]=i.idx,this.manualSwitch[t.side]=1.45,this.manualTarget[t.side]=i.idx,t.controlled=!1,i.controlled=!0,this._sfx("uiMove"))}_isDefenseContext(t){let e=this.ball;return e.state==="held"?!!(e.holder&&e.holder.side!==t.side):e.state==="dunk"?!!(e.dunkP&&e.dunkP.side!==t.side):e.state==="pass"?!!(e.pass&&e.pass.team!==t.side):e.state==="shot"||e.state==="loose"||e.state==="drop"?this.possession!==t.side:!1}_jumpKindFor(t){let e=this.ball;return e.state==="shot"&&e.shot?e.shot.flightT<.78?"block":"rebound":e.state==="loose"||e.state==="drop"?"rebound":"block"}_humanControl(t,e,i){let n=this.ball;if(n.state==="held"&&n.holder===t){if(e.passPressed){t.chargeActive&&this._cancelCharge(t),this._tryPassHuman(t);return}if(t.chargeActive){if(t.wantTurbo=!1,e.shootReleased){this._releaseShot(t);return}e.hustlePressed&&(this._cancelCharge(t),this._tryShove(t,!1));return}if(this._setMove(t,e.x,e.y,{turbo:e.turbo}),e.shootPressed){this._tryStartShot(t,{turbo:e.turbo&&this._hasTurbo(t)});return}e.hustlePressed&&this._tryShove(t,!1);return}if(this._isDefenseContext(t)){if(this._setMove(t,e.x,e.y,{turbo:e.turbo}),e.passPressed){this._manualSwitch(t);return}if(e.shootPressed){this._tryJump(t,this._jumpKindFor(t));return}e.hustlePressed&&(e.turbo?this._tryShove(t,!0):this._trySteal(t));return}if(this._setMove(t,e.x,e.y,{turbo:e.turbo}),e.shootPressed){this._tryJump(t,"rebound");return}e.hustlePressed&&this._tryShove(t,!1)}_updateLive(t,e){if(this._curControls=e||bl,this._frameDt=t,this.sub==="dead"){this._updateDead(t);return}if(this.sub==="replay"){this._updateReplay(t);return}if(this.sub!=="live"||(this._checkClockAndShotClock(t),this.phase!=="play"))return;if(this.sub!=="live"){this._advanceAll(t,!1),this._updateBall(t,!1);return}this._assignControl(t);for(let n of this.players)n._moved=!1,n.wantTurbo=!1;let i=new Set;for(let n=0;n<2;n++){let r=this.controllers[n];if(r<0)continue;let a=this.players[this.activeLocal[n]];if(!a||a.side!==n)continue;i.add(a),a.controlled=!0;let o=(r===1?this._curControls.p2:this._curControls.p1)||Jr;a.action==="oopRun"&&a.oopTarget&&this.ball.state==="pass"?this._autoOopRun(a):this._humanControl(a,o,t)}for(let n of this.players)if(this.controllers[n.side]<0&&(n.controlled=!1),!i.has(n)){if(this.controllers[n.side]>=0){let r=this.players[this.activeLocal[n.side]];if(r&&n.idx===r.idx)continue}this._runAI(n,t)}this._ensureMoves(t);for(let n of this.players)this._updateTurbo(n,t);if(this._advanceAll(t,!0),!(this.phase!=="play"||this.sub==="break")&&(this._integratePlayers(t),this._separatePlayers(),this._updateBall(t,!0),this._emberT=(this._emberT||0)-t,this._emberT<=0)){this._emberT=.07;for(let n of this.players)n.onFire&&this._fxEmbers({x:n.x,y:1.3+n.y,z:n.z},1,!0);this.ball.hot&&this._fxEmbers(this.ball.group.position,1,!0)}}_airHeight(t){if(t.action==="jump"||t.action==="tip"){if(!t.jump)return 0;let e=ot(t.jump.t/t.jump.dur,0,1);return 4*t.jump.h*e*(1-e)}if(t.action==="jumpshot"){let e=ot(t.actionT/Math.max(.01,t.actionDur),0,1);return .38*Math.sin(Math.PI*e)}if(t.action==="layup"){let e=ot(t.actionT/Math.max(.01,t.actionDur),0,1);return .52*Math.sin(Math.PI*e)}if(t.action==="dunk"&&t.dunkData){let e=t.dunkData,i=ot(t.actionT/e.dur,0,1);return 4*e.peakH*i*(1-i)}return 0}_finishJump(t){t.jump=null,t.jumpKind=null,t.action="idle",t.actionT=0,t.actionDur=0,t.y=0,t.rig.outer.position.y=0,this._sfx("land"),this.fastMode||this._fxDust({x:t.x,y:.05,z:t.z},4)}_advanceActions(t,e,i){let n=t.ai;if(n.oopCD=Math.max(0,n.oopCD-e),n.laneCD=Math.max(0,n.laneCD-e),n.stealTryCD=Math.max(0,n.stealTryCD-e),n.shoveCD=Math.max(0,n.shoveCD-e),n.jumpCD=Math.max(0,n.jumpCD-e),n.afterPass=Math.max(0,n.afterPass-e),n.planT+=e,n.cutCD=Math.max(0,n.cutCD-e),t.stumbleT>0&&(t.stumbleT=Math.max(0,t.stumbleT-e),t.stumbleT<=0&&t.action==="stumble"&&(t.action="idle",t.actionT=0,t.actionDur=0)),t.actionT+=e,t.chargeActive){t.chargeT+=e,t.action="charge",t.actionT=t.chargeT,t.actionDur=0;let a=this._shotInfo(t,t.chargeType).window;if(i&&this.ball.state==="held"&&this.ball.holder===t){if(!t.controlled&&t.chargeT>=(t.ai.releaseT||a.max)){this._releaseShot(t);return}if(t.chargeT>a.max+.025){this._releaseShot(t);return}}else i||this._cancelCharge(t)}switch(t.action){case"jump":case"tip":t.jump?(t.jump.t=t.actionT,t.actionT>=t.actionDur&&this._finishJump(t)):t.actionT>=t.actionDur&&t.actionDur>0&&(t.action="idle",t.actionT=0,t.actionDur=0);break;case"dunk":t.dunkData&&this._advanceDunkPlayer(t),t.action==="dunk"&&t.actionT>=t.actionDur&&(t.dunkData=null,t.action="idle",t.actionT=0,t.actionDur=0);break;case"jumpshot":case"layup":t.actionT>=t.actionDur&&(t.action="idle",t.actionT=0,t.actionDur=0);break;case"steal":case"shove":case"pass":t.actionDur>0&&t.actionT>=t.actionDur&&(t.action="idle",t.actionT=0,t.actionDur=0);break;case"charge":t.chargeActive||(t.action="idle",t.actionT=0,t.actionDur=0);break;case"stumble":t.stumbleT<=0&&(t.action="idle",t.actionT=0,t.actionDur=0);break;default:break}t.y=this._airHeight(t),t.rig.outer.position.y=t.y}_advanceAll(t,e){for(let i of this.players)this._advanceActions(i,t,e)}_shotInfo(t,e){let i=t.def.stats,n=this._distToHoop(t);return e==="layup"?{key:"layup",label:"LAY-UP",points:2,cap:.34,window:Vc.layup,base:.64+(i.sht-6)*.016+(i.speed-6)*.012+(i.pwr-6)*.008,dist:n}:n>St.threeR||Math.abs(t.z)>=St.cornerZ&&Math.abs(t.x)>11?{key:"three",label:"THREE",points:3,cap:.25,window:Vc.jumper,base:.35+(i.tp-6)*.026+(i.sht-6)*.006,dist:n}:{key:"mid",label:"MID-RANGE",points:2,cap:.3,window:Vc.jumper,base:.47+(i.sht-6)*.024+(i.speed-6)*.004,dist:n}}_timingForPct(t,e){return t>=e.greenStart&&t<=e.greenEnd?{label:"green",mod:.11}:t>=e.goodStart&&t<=e.goodEnd?{label:"good",mod:.04}:t<e.goodStart?{label:"early",mod:-.12}:{label:"late",mod:-.14}}_computeContest(t){let e=0,n=this._hoopOf(t.side)-t.x,r=-t.z,a=Math.hypot(n,r)||1;for(let o of this.players){if(o.side===t.side||o.stumbleT>0)continue;let l=o.x-t.x,c=o.z-t.z,h=Math.hypot(l,c);if(h>3.15)continue;let d=ot((l*n+c*r)/(Math.max(h,.01)*a),-.25,1),u=ot(1-h/3.15,0,1)*(.32+.68*d)*(.55+o.def.stats.def*.06),f=this._diffForActor(o);u*=f.contest,o.action==="jump"&&(u*=1.32),u>e&&(e=u)}return ot(e,0,1.45)}_shotProb(t,e,i,n){let r=this._shotInfo(t,e),a=this._timingForPct(i,r.window),o=r.base+a.mod+(t.onFire?.09:0),l=Math.hypot(t.vx,t.vz);return e!=="layup"&&l>1.8&&(o-=.05),r.key==="three"&&r.dist>8.6&&(o-=ot(.03+(r.dist-8.6)*.035,.03,.16)),o-=n*r.cap,{prob:ot(o,.04,.97),timing:a.label,timingMod:a.mod,contest:n,info:r}}_pickCpuRelease(t){let i=this._shotInfo(t,t.chargeType).window,n=this.teamDiff[t.side],r=ot(n.green,.2,.97),a=(i.greenStart+i.greenEnd)/2,o=i.greenEnd-i.greenStart,l;if(this.rng()<r)l=a+(this.rng()-.5)*o*.72;else{let c=this.rng();c<.58?l=Kt(i.goodStart,i.goodEnd,.12+this.rng()*.76):c<.8?l=i.goodStart-.025-this.rng()*Math.max(.04,i.goodStart-.06):l=i.goodEnd+.025+this.rng()*Math.max(.05,i.max-i.goodEnd-.04)}if(l=ot(l,.04,.985),this.shotClock<=.9){let c=Math.max(.08,(this.shotClock-.15)/i.max);c<l&&(l=c)}return l}_startCharge(t,e){let i=this._shotInfo(t,e).window;t.chargeActive=!0,t.chargeT=0,t.chargeType=e,t.chargePct=0,t.action="charge",t.actionT=0,t.actionDur=0,t.vx=0,t.vz=0,t.jump=null,t.jumpKind=null;let n=this._hoopOf(t.side);if(t.heading=Math.atan2(n-t.x,-t.z),t.controlled)t.ai.releaseT=999;else{let r=this._pickCpuRelease(t);t.ai.releaseAt=r,t.ai.releaseT=r*i.max}}_cancelCharge(t){t.chargeActive=!1,t.chargeT=0,t.chargePct=0,t.chargeForced=!1,t.action==="charge"&&(t.action="idle",t.actionT=0,t.actionDur=0)}_dunkRange(t,e){return e?3.12+t.def.stats.speed*.055+(t.onFire?.42:0):2.12+(t.def.stats.pwr-5)*.055+(t.onFire?.2:0)}_tryStartShot(t,e={}){if(t.stumbleT>0||t.chargeActive||this.ball.state!=="held"||this.ball.holder!==t)return!1;let i=this._dirOf(t.side),n=this._hoopOf(t.side),r=this._distToHoop(t),a=i*t.x,o=a>.8&&a<St.hoopX-.3,l=e.turbo!==void 0?e.turbo:this._hasTurbo(t);if(!e.forceJumper){if(o&&r<=this._dunkRange(t,l))return this._startDunk(t,{}),!0;if(o&&r<=4.65)return this._startCharge(t,"layup"),!0}return this._startCharge(t,"jumper"),!0}_chooseDunkVariant(t,e={}){if(e.oop)return"oop";if(e.poster)return"poster";let i=t.def.stats,n=[],r=t.def.dunkStyle;return r&&n.push({v:r,w:4}),i.speed>=8&&n.push({v:"windmill",w:2},{v:"spin360",w:1.6}),i.pwr>=8&&n.push({v:"tomahawk",w:2},{v:"twohand",w:1.5}),(t.def.pos==="GUARD"||i.speed>=9)&&n.push({v:"reverse",w:1.4}),(t.def.pos==="FORWARD"||t.def.pos==="CENTER")&&n.push({v:"poster",w:.7}),r==="twohand"&&n.push({v:"twohand",w:1}),this._weightedPick(n)}_releaseShot(t){if(!t.chargeActive)return null;if(this.ball.state!=="held"||this.ball.holder!==t)return this._cancelCharge(t),null;let e=t.chargeType,i=this._shotInfo(t,e),n=i.window,r=ot(t.chargeT/n.max,0,1.05),a=this._computeContest(t),o=this._shotProb(t,e,r,a),l=this.rng()<o.prob,c=this._dirOf(t.side),h=this._hoopOf(t.side),d=i.dist,u=i.key==="three";t.chargeActive=!1,t.chargeT=0,t.chargePct=0,t.chargeForced=!1,t.stats.fga+=1,u&&(t.stats.tpa+=1);let f=h;t.heading=Math.atan2(f-t.x,-t.z);let p=.28,g=t.x+Math.sin(t.heading)*p,m=t.z+Math.cos(t.heading)*p,x=t.y+(e==="layup"?1.66:1.92)*t.rig.heightScale,y=h-c*.03,A=St.rimY-.04,b=(this.rng()-.5)*.05;if(!l){let L=this.rng()<.5?-1:1,I=this.rng()<.3,C=L*(.17+this.rng()*.14);I&&(C=L*(.29+this.rng()*.11)),u&&(C*=1.16),y=h-c*(this.rng()<.35?.1+this.rng()*.12:.04),b=C}let w=e==="layup"?.42+d*.032:.58+d*.058+(u?.05:0),E=e==="layup"?.26+d*.028:.66+d*.095+(u?.04:0);t.hasBall=!1,t.vx=0,t.vz=0,t.jump=null,t.jumpKind=null,t.action=e==="layup"?"layup":"jumpshot",t.actionT=0,t.actionDur=e==="layup"?.62:.64,t._moved=!0;let _=this.ball,S={key:i.key,label:i.label,points:i.points,shooter:t,team:t.side,prob:o.prob,timing:o.timing,contest:a,dist:d,willMake:l,onFire:t.onFire,start:{x:g,y:x,z:m},target:{x:y,y:A,z:b},arc:E,flightDur:w,flightT:0,resolved:!1,releasedT:this.stateTime,buzzer:this.hornPending||this.clockLeft<=.012,blockTried:null};return _.state="shot",_.holder=null,_.pass=null,_.dunkP=null,_.shot=S,_.vx=_.vy=_.vz=0,_.looseT=0,_.lastTeam=t.side,_.group.visible=!0,_.group.scale.setScalar(1),_.group.position.set(g,x,m),this.ui&&this.ui.setShotMeter(null),this._sfx(e==="layup"?"layup":"shootRelease"),S}_awardPoints(t,e,i={}){this.scores[t.side]+=e,this.periodScore[t.side]+=e,t.stats.pts+=e,t.stats.fgm+=1,i.noFga||(t.stats.fga+=1),i.three&&(t.stats.tpm+=1),i.dunk&&(t.stats.dunks+=1);let n=null;i.passer&&i.passer!==t&&i.passer.side===t.side?n=i.passer:t.lastPassFrom&&t.lastPassFrom!==t&&t.lastPassFrom.side===t.side&&this.stateTime-t.receiveT<4.6&&(n=t.lastPassFrom);let r=!1;n&&!i.noAssist&&(n.stats.ast+=1,r=!0),t.lastPassFrom=null,t.streak=(t.streak||0)+1;let a=!1,o=!1;return t.streak===2&&(a=!0),t.streak>=3&&(t.onFire||(o=!0),t.onFire=!0),{assisted:r,assister:n,heated:a,ignited:o,streak:t.streak}}_breakStreak(t){t.streak=0,t.onFire&&(t.onFire=!1,t.aura.group.visible=!1)}_applyFireResult(t,e){e.ignited?(t.turbo=100,t.turboLock=!1,t.aura.group.visible=!0,this._sfx("fireIgnite"),this._fxFireBurst({x:t.x,y:1.8+t.y,z:t.z},46),this._fxRing(t.x,.08,t.z,"#ff8a1a",.5,3.3,.65),this.hype=ot(this.hype+.25,0,1),this._callout("ON FIRE!",`${t.def.name} IS COOKING`,{kind:"fire",priority:10,duration:1.7,sound:"fire",voiceText:wi(this.rng,vi.fire)})):e.heated&&(this._sfx("fireIgnite"),this._callout("HEATING UP!",`${t.def.name} \xB7 2 IN A ROW`,{kind:"heating",priority:7,duration:1.3,sound:"heating",voiceText:wi(this.rng,vi.heating)}))}_makeReplayEvent(t,e={}){let i=e.focus||{x:t.x,z:t.z};return{time:this.stateTime,span:e.span??1.2,focus:{x:i.x,z:i.z},angle:e.angle||"COURTSIDE CAM",type:e.type||"play"}}_startDunk(t,e={}){let i=!!e.oop;if(t.stumbleT>0||!i&&!(this.ball.state==="held"&&this.ball.holder===t))return!1;t.chargeActive&&this._cancelCharge(t);let n=this._dirOf(t.side),r=this._hoopOf(t.side),a=9,o=null;for(let m of this.players){if(m.side===t.side)continue;let x=Math.hypot(m.x-t.x,m.z-t.z);x<a&&(a=x,o=m)}let l=!i&&a<1.95,c=this._chooseDunkVariant(t,{oop:i,poster:l}),h=r-n*(.76+this.rng()*.1),d=t.z*.24+(this.rng()-.5)*.32;i&&t.oopTarget&&(d=Kt(d,t.oopTarget.z*.3,.7)),d=ot(d,-1.25,1.25);let u=i?.92:1,f=.56,p=1.06+ot((t.def.height-1.9)*.65,0,.35)+(i?.12:0);t.action="dunk",t.actionT=0,t.actionDur=u,t.dunkVariant=c,t.dunkScoreAt=f,t.dunkData={variant:c,oop:i,passer:e.passer||null,fromX:t.x,fromZ:t.z,targetX:h,targetZ:d,peakH:p,dur:u,scoreAt:f,resolved:!1,poster:l,blocker:null},t.hasBall=!1,t.vx=0,t.vz=0,t.jump=null,t.jumpKind=null,t.stumbleT=0,t.oopTarget=null,t.oopPasser=null,t.stats.fga+=1,t.heading=Math.atan2(r-t.x,-t.z),t._moved=!0,t.controlled&&(this.activeLocal[t.side]=t.idx);let g=this.ball;return g.state="dunk",g.holder=null,g.shot=null,g.pass=null,g.dunkP=t,g.vx=g.vy=g.vz=0,g.lastTeam=t.side,g.looseT=0,g.group.visible=!0,g.group.scale.setScalar(1),this.possession=t.side,this.ui&&this.ui.setShotMeter(null),this._sfx("jump"),this._fxDust({x:t.x,y:.05,z:t.z},6),!0}_advanceDunkPlayer(t){let e=t.dunkData;if(!e)return;let i=ot(t.actionT/e.dur,0,1),n=kc(ot(i/e.scoreAt,0,1));t.x=Kt(e.fromX,e.targetX,n),t.z=Kt(e.fromZ,e.targetZ,n),t.y=this._airHeight(t);let r=this._hoopOf(t.side);t.heading=Math.atan2(r-t.x,-t.z),t.rig.outer.position.set(t.x,t.y,t.z),t.rig.outer.rotation.y=t.heading,!e.resolved&&i>=e.scoreAt&&this._resolveDunk(t)}_positionDunkBall(t){let e=t.dunkData,i=this.ball.group.position;if(!e)return;let n=ot(t.actionT/e.dur,0,1),r=fi(.22,.6,n),a=this._dirOf(t.side),o=this._hoopOf(t.side),l=t.x+Math.sin(t.heading)*.34,c=t.y+1.92*t.rig.heightScale,h=t.z+Math.cos(t.heading)*.24,d=St.rimY-.02,u=o-a*.06,f=e.targetZ*.62;i.x=Kt(l,u,r),i.z=Kt(h,f,r),i.y=Kt(c,d,r)+Math.sin(Math.PI*r)*.18,this.ball.group.rotation.x-=.19,this.ball.group.rotation.z+=.1}_dropBallAt(t,e,i,n,r,a,o="drop"){let l=this.ball;l.state=o,l.holder=null,l.shot=null,l.pass=null,l.dunkP=null,l.vx=n,l.vy=r,l.vz=a,l.looseT=0,l.group.position.set(t,e,i),l.group.visible=!0,l.group.scale.setScalar(1)}_resolveDunk(t){let e=t.dunkData;if(!e||e.resolved)return;e.resolved=!0;let i=this._dirOf(t.side),n=this._hoopOf(t.side),r=i>0?"right":"left",a=this.ball,o=null;for(let f of this.players){if(f.side===t.side||f.stumbleT>0||f.action!=="jump"||f.jumpKind!=="block"||!f.jump)continue;let p=f.jump.t/f.jump.dur;if(p<.1||p>.95||Math.hypot(f.x-t.x,f.z-t.z)>1.9)continue;let g=this._diffForActor(f),m=(.07+f.def.stats.def*.013+f.def.stats.pwr*.004)*g.block;if(e.oop&&(m*=1.1),e.poster&&(m*=.45),m=ot(m,.03,.45),this.rng()<m){o=f;break}}if(o){e.blocker=o,o.stats.blk+=1;let f=t.x-n,p=t.z,g=Math.hypot(f,p)||1;a.state="loose",a.holder=null,a.shot=null,a.pass=null,a.dunkP=null,a.group.position.set(t.x,Math.max(2.55,t.y+1.25),t.z),a.vx=f/g*2.6-i*1.1+(this.rng()-.5)*1.8,a.vz=p/g*2.4+(this.rng()-.5)*2.4-Math.sign(t.z||1)*.8,a.vy=1.4+this.rng()*1.8,a.looseT=0,a.lastTeam=t.side,this.pendingRebound=null,this._breakStreak(t),this._sfx("block"),this._sfx("crowdOoh"),this._fxRing(t.x,Math.max(2.2,t.y+1),t.z,Qt[o.teamIdx].primary,.3,2,.45),this._fxSparks({x:t.x,y:t.y+1.2,z:t.z},{count:14,color:[1,.85,.5],speed:3}),this._callout("REJECTED!",`${o.def.name} \xB7 ${Qt[o.teamIdx].abbr}`,{kind:"block",priority:7,duration:1.35,sound:"block",voiceText:wi(this.rng,vi.block)}),this._feedback("BLOCKED!","DENIED AT THE RIM","block"),this.hype=ot(this.hype+.22,0,1);return}let l=this._awardPoints(t,2,{dunk:!0,noFga:!0,passer:e.passer});this._dropBallAt(n-i*.06,St.rimY-.04,0,-i*.35,-.8,(this.rng()-.5)*.5,"drop"),this.world.kickNet(r,e.poster?1.8:1.45,0),this.world.shakeHoop(r,e.poster?1.8:1.15),this._sfx("dunk"),this._sfx("crowdCheer",1),this._fxRing(n,St.rimY+.05,0,Qt[t.teamIdx].rimColor,.4,3.8,.6),this._fxSparks({x:n-i*.1,y:St.rimY,z:0},{count:24,color:[1,.65,.25],speed:4.4}),this.hype=ot(this.hype+.24,0,1);let c=e.oop?"ALLEY-OOP!":e.poster?"POSTERIZED!":$u[e.variant]||"SLAM DUNK!",h=`${t.def.name} \xB7 ${Qt[t.teamIdx].abbr}${l.assisted?` \xB7 AST ${l.assister.def.short}`:""}`;if(this._callout(c,h,{kind:e.oop?"oop":"dunk",priority:e.poster?9:8,duration:1.45,sound:"dunk",voiceText:wi(this.rng,vi[e.oop?"oop":"dunk"])}),this._applyFireResult(t,l),e.poster)for(let f of this.players){if(f.side===t.side||f.stumbleT>0||f.action==="dunk")continue;let p=f.x-t.x,g=f.z-t.z,m=Math.hypot(p,g);if(m<2.5){let x=m||1;this._applyStumble(f,.55,p/x*2.8+(this.rng()-.5)*.8,g/x*2.8),this._sfx("land")}}let d=this._makeReplayEvent(t,{type:"dunk",span:1.22,focus:{x:n,z:0},angle:"RIM CAM"}),u=this.suddenDeath||this.hornPending;this._beginDead("dunk",1-t.side,.95,d,u)}_updateShotFlight(t){let e=this.ball,i=e.shot;if(!i)return;i.flightT+=t/i.flightDur;let n=ot(i.flightT,0,1),r=n,a=e.group.position;a.x=Kt(i.start.x,i.target.x,r),a.z=Kt(i.start.z,i.target.z,r),a.y=Kt(i.start.y,i.target.y,r)+i.arc*4*r*(1-r),e.group.rotation.x-=t*8.5,e.group.rotation.z+=t*3.2,n>.03&&this._checkBlockContact(i),!i.resolved&&n>=1&&this._resolveShot(i)}_checkBlockContact(t){if(t.resolved)return;let i=this.ball.group.position,n=t.flightT;if(!(n<.035))for(let r of this.players){if(r.side===t.team||r.stumbleT>0||r.action!=="jump"||!r.jump)continue;let a=r.jump,o=a.t/a.dur;if(o<.06||o>.97)continue;let l=i.x-r.x,c=i.z-r.z,h=Math.hypot(l,c),d=r.y+2.42*r.rig.heightScale;if(n>.8&&t.willMake&&h<1&&i.y>2.72&&i.y<3.72&&i.y<=d+.48){this._goaltend(r,t);return}if(a.kind!=="block"||h>1.16||i.y>d+.28||i.y<r.y+1.35||(t.blockTried||(t.blockTried=[]),t.blockTried.includes(r.idx)))continue;t.blockTried.push(r.idx);let u=this._diffForActor(r),f=ot(1.08-Math.abs(o-.46)*1.2,.4,1.08),p=(.17+r.def.stats.def*.042+r.def.stats.pwr*.004)*u.block*f;if(t.key==="layup"?p*=.86:t.key==="three"&&(p*=.82),p=ot(p,.03,.9),this.rng()<p){this._blockShot(r,t);return}}}_blockShot(t,e){e.resolved=!0;let i=e.shooter,n=this.ball,r={x:n.group.position.x,y:n.group.position.y,z:n.group.position.z},a=this._dirOf(i.side);n.shot=null,n.holder=null,n.pass=null,n.dunkP=null,n.state="loose",n.lastTeam=i.side,n.looseT=0,n.vx=-a*(1.4+this.rng()*2.6)+(this.rng()-.5)*1.2,n.vy=1.1+this.rng()*2.1,n.vz=(this.rng()-.5)*4.4,n.group.position.set(r.x,r.y,r.z);let o=i.onFire;this._breakStreak(i),t.stats.blk+=1,this.pendingRebound=null,this._sfx("block"),this._sfx("crowdOoh"),o&&this._sfx("crowdGroan"),this._fxRing(r.x,Math.max(1.2,r.y),r.z,Qt[t.teamIdx].primary,.25,1.8,.4),this._fxSparks(r,{count:14,color:[1,.85,.5],speed:3.2}),this._callout("REJECTED!",`${t.def.name} \xB7 ${Qt[t.teamIdx].abbr}`,{kind:"block",priority:7,duration:1.35,sound:"block",voiceText:wi(this.rng,vi.block)}),this._feedback("BLOCKED!",o?"FIRE EXTINGUISHED":"SHOT DENIED","block"),this.hype=ot(this.hype+.18,0,1),this.hornPending&&this._finishPeriod()}_goaltend(t,e){e.resolved=!0;let i=e.shooter,n=this.ball,r=this._dirOf(i.side),a=this._hoopOf(i.side),o=r>0?"right":"left";n.shot=null;let l=this._awardPoints(i,e.points,{three:e.key==="three",noFga:!0});this._callout("GOALTENDING!",`BASKET COUNTS \xB7 ${i.def.name}`,{kind:"generic",priority:8,duration:1.55,sound:"goaltend",voiceText:wi(this.rng,vi.goaltend)}),this._applyFireResult(i,l),this._sfx("crowdGroan"),this._sfx("crowdOoh"),this.world.kickNet(o,.7,0),this._dropBallAt(a-r*.03,St.rimY-.05,(this.rng()-.5)*.04,-r*.3,-.8,.1,"drop"),this.hype=ot(this.hype+.12,0,1);let c=this._makeReplayEvent(i,{type:"goaltend",span:1.1,focus:{x:a,z:0},angle:"RIM CAM"}),h=this.suddenDeath||this.hornPending;this._beginDead("goaltend",1-i.side,.95,c,h)}_resolveShot(t){if(t.resolved)return;t.resolved=!0;let e=t.shooter,i=this.ball,n=this._dirOf(e.side),r=this._hoopOf(e.side),a=n>0?"right":"left";if(i.shot=null,t.willMake){let u=this._awardPoints(e,t.points,{three:t.key==="three",noFga:!0});this._dropBallAt(r-n*.04,St.rimY-.06,(this.rng()-.5)*.05,-n*.3,-.7,(this.rng()-.5)*.4,"drop"),this.world.kickNet(a,t.key==="three"?1.2:1,0),this.world.shakeHoop(a,t.key==="three"?.45:.3),this._sfx("swish"),this._sfx("crowdCheer",t.key==="three"?1:.72),this._fxRing(r,St.rimY+.05,0,Qt[e.teamIdx].rimColor,.35,t.key==="three"?3.4:2.6,.55),this._fxSparks({x:r-n*.1,y:St.rimY,z:0},{count:t.key==="three"?20:12,color:t.key==="three"?[1,.85,.3]:[1,.6,.25]}),this.hype=ot(this.hype+(t.key==="three"?.2:.09)+(t.timing==="green"?.03:0),0,1);let f=`${e.def.name}${u.assisted?` \xB7 AST ${u.assister.def.short}`:""}`,p=t.buzzer||this.hornPending;if(p)this.hornPending=!0,this._callout("BUZZER BEATER!",`${e.def.name} \xB7 ${Qt[e.teamIdx].abbr}`,{kind:"buzzer",priority:9,duration:1.65,sound:"buzzer",voiceText:wi(this.rng,vi.buzzer)});else if(t.key==="three")this._callout("SPLASH!",`${f} \xB7 FROM DOWNTOWN`,{kind:"three",priority:6,duration:1.35,sound:"three",voiceText:wi(this.rng,t.onFire?vi.threeFire:vi.three)});else{let x=t.timing==="green"?"GREEN!":t.key==="layup"?"LAY-UP!":"BUCKET!",y=`${t.timing==="green"?"PERFECT RELEASE":t.timing==="good"?"GOOD RELEASE":"COUNT IT"} \xB7 ${f}`;this._feedback(x,y,t.timing==="green"?"green":"good")}this._applyFireResult(e,u);let g=null;p?g=this._makeReplayEvent(e,{type:"buzzer",span:1.35,focus:{x:r,z:0},angle:"COURTSIDE CAM"}):t.key==="three"&&(g=this._makeReplayEvent(e,{type:"three",span:1.2,focus:{x:(e.x+r)*.5,z:e.z*.5},angle:"BASELINE CAM"}));let m=this.suddenDeath||this.hornPending;this._beginDead(t.key,1-e.side,.95,g,m);return}let o=e.onFire;this._breakStreak(e);let l=t.timing==="early"?"EARLY RELEASE":t.timing==="late"?"LATE RELEASE":"IN AND OUT";this._feedback(o?"FIRE PUT OUT":"NO GOOD",l,"bad"),this._sfx("rim"),this.rng()<.4&&this._sfx("backboard");let c=this.rng()<.5?-1:1,h=ot(t.target.x+(this.rng()-.5)*.1,-13.9,13.9),d=ot(t.target.z+c*.12,-1.3,1.3);if(i.state="loose",i.holder=null,i.pass=null,i.shot=null,i.dunkP=null,i.lastTeam=e.side,i.looseT=0,i.group.position.set(h,St.rimY+(this.rng()-.5)*.08,d),i.vx=-n*(.8+this.rng()*2.3)+(this.rng()-.5)*1.2,i.vy=1.2+this.rng()*2.2,i.vz=c*(1+this.rng()*2.5)+(this.rng()-.5)*.8,this.pendingRebound={key:this._rebKey=(this._rebKey||0)+1,team:e.side,shooter:e,time:this.stateTime},this._fxSparks({x:r-n*.1,y:St.rimY,z:t.target.z*.8},{count:7,color:[1,.6,.3],speed:2.4}),this._sfx("crowdOoh"),o&&this._sfx("crowdGroan"),this.hype=Math.max(.26,this.hype-.03),this.hornPending){this._finishPeriod();return}}_canOop(t,e){if(!e||e===t||e.side!==t.side||e.stumbleT>0||e.chargeActive||!(e.action==="idle"||e.action==="run"))return!1;let i=this._dirOf(t.side),n=this._hoopOf(t.side),r=Math.hypot(n-e.x,e.z);if(r>4.35||r<1.15)return!1;let a=i*e.x;return!(!(a>.6&&a<St.hoopX-.45)||Math.hypot(n-t.x,t.z)<2.8)}_tryPassHuman(t){let e=this._other(t);if(!e)return!1;let i=this._canOop(t,e);return this._doPass(t,e,{oop:i})}_doPass(t,e,i={}){let n=this.ball;if(!e||n.state!=="held"||n.holder!==t)return!1;t.chargeActive&&this._cancelCharge(t);let r=!!i.oop,a=this._dirOf(t.side),o=this._hoopOf(t.side),l=t.rig.heightScale;t.hasBall=!1,t.vx=0,t.vz=0,t.jump=null,t.jumpKind=null,t.action="pass",t.actionT=0,t.actionDur=.22,t.passKind=r?"oop":"chest",t._moved=!0;let c=t.x+Math.sin(t.heading)*.3,h=t.y+(r?1.62:1.25)*l,d=t.z+Math.cos(t.heading)*.25,u,f,p,g,m;if(r){u=o-a*.62,f=St.rimY+.46,p=ot(e.z*.2+(this.rng()-.5)*.28,-.5,.5);let y=Math.hypot(u-t.x,p-t.z);g=ot(.58+y*.03,.58,.84),m=.5}else{u=ot(e.x+e.vx*.16,-13.2,13.2),f=1.3*e.rig.heightScale,p=ot(e.z+e.vz*.16,-7,7);let y=Math.hypot(u-t.x,p-t.z);g=ot(.24+y*.045,.26,.58),m=ot(.1+y*.03,.1,.32)}t.heading=Math.atan2((r?o:e.x)-t.x,(r?0:e.z)-t.z);let x={from:t,receiver:e,team:t.side,oop:r,start:{x:c,y:h,z:d},target:{x:u,y:f,z:p},dur:g,t:0,arc:m,interceptTried:[]};return n.state="pass",n.holder=null,n.shot=null,n.pass=x,n.dunkP=null,n.vx=n.vy=n.vz=0,n.lastTeam=t.side,n.looseT=0,n.group.visible=!0,n.group.scale.setScalar(1),n.group.position.set(c,h,d),r&&(e.action="oopRun",e.actionT=0,e.actionDur=0,e.oopRunStarted=!1,e.oopTarget={x:u-a*.15,z:p},e.oopPasser=t,e.oopPasserIdx=t.idx),this.controllers[t.side]>=0&&(t.controlled=!1,e.controlled=!0,this.activeLocal[t.side]=e.idx,this.manualSwitch[t.side]=0,this.manualTarget&&(this.manualTarget[t.side]=-1)),this._sfx("pass"),!0}_updatePass(t){let e=this.ball.pass;if(!e)return;let i=this.ball;e.t+=t/e.dur;let n=ot(e.t,0,1),r=e.receiver,a=e.target.x,o=e.target.y,l=e.target.z;if(!e.oop){let h=fi(.22,1,n);a=Kt(e.target.x,ot(r.x+r.vx*.08,-13.2,13.2),h),l=Kt(e.target.z,ot(r.z+r.vz*.08,-7,7),h),o=Kt(e.target.y,1.28*r.rig.heightScale,h)}let c=i.group.position;c.x=Kt(e.start.x,a,n),c.z=Kt(e.start.z,l,n),c.y=Kt(e.start.y,o,n)+4*e.arc*n*(1-n),i.group.rotation.x-=t*7,i.group.rotation.z+=t*2.5,!(n>=.12&&n<=.96&&this._checkPassInterception(e))&&n>=1&&this._catchPass(e)}_checkPassInterception(t){let e=this.ball.group.position;for(let i of this.players){if(i.side===t.team||i.stumbleT>0||!(i.action==="idle"||i.action==="run"||i.action==="jump")||i.ai.laneCD>0||t.interceptTried.includes(i.idx))continue;let n=Math.hypot(i.x-e.x,i.z-e.z),r=1.08+ot((i.def.height-1.9)*.2,0,.16);if(n>r)continue;let a=i.y||0;if(e.y<a+.55||e.y>a+2.95)continue;t.interceptTried.push(i.idx);let o;if(i.controlled)o=.38;else{let l=this._diffForActor(i);o=(.09+i.def.stats.def*.02+i.def.stats.speed*.006)*l.steal}if(o*=1-ot(t.from.def.stats.hnd*.026,0,.3),t.oop&&(o*=.7),t.from.onFire&&(o*=.75),o=ot(o,.02,.55),this.rng()<o)return this._interceptPass(i,t),!0}return!1}_interceptPass(t,e){let i=this.ball,n=e.receiver;i.pass=null,i.state="held",i.holder=t,i.shot=null,i.dunkP=null,t.hasBall=!0,t.receiveT=-99,t.lastPassFrom=null,t.action==="jump"||(t.action="idle",t.actionT=0,t.actionDur=0),n&&n.action==="oopRun"&&(n.action="idle",n.actionT=0,n.actionDur=0,n.oopTarget=null,n.oopPasser=null,n.oopRunStarted=!1),t.stats.stl+=1,this.possession=t.side,this.shotClock=le.shotClock,this.pendingRebound=null;let r=this._hoopOf(t.side);t.action!=="jump"&&(t.heading=Math.atan2(r-t.x,-t.z)),t.ai.plan="idle",t.ai.planT=0,t.ai.afterPass=.4,this.controllers[t.side]>=0&&(this.activeLocal[t.side]=t.idx,this.manualSwitch[t.side]=0,this.manualTarget&&(this.manualTarget[t.side]=-1)),this._sfx("steal"),this._sfx("crowdOoh"),this._fxRing(t.x,.08,t.z,Qt[t.teamIdx].primary,.35,2.3,.5),this._fxSparks({x:t.x,y:1.3,z:t.z},{count:10,color:[.6,1,.75],speed:2.6}),this._callout("PICKED OFF!",`${t.def.name} \xB7 ${Qt[t.teamIdx].abbr}`,{kind:"steal",priority:6,duration:1.3,sound:"steal",voiceText:wi(this.rng,vi.stealLane)}),this.hype=ot(this.hype+.16,0,1),this.hornPending&&this._finishPeriod()}_catchPass(t){let e=this.ball,i=t.receiver,n=t.from;if(e.pass=null,t.oop){this._completeOop(t);return}i.action==="oopRun"&&(i.action="idle",i.actionT=0,i.actionDur=0,i.oopTarget=null,i.oopRunStarted=!1),i.hasBall=!0,i.receiveT=this.stateTime,i.lastPassFrom=n,i.ai.plan="idle",i.ai.planT=0,i.ai.afterPass=.85,n.ai.afterPass=0,e.state="held",e.holder=i,e.lastTeam=i.side,e.dunkP=null,this.possession=i.side,this.controllers[i.side]>=0&&(i.controlled=!0,n.side===i.side&&(n.controlled=!1),this.activeLocal[i.side]=i.idx,this.manualSwitch[i.side]=0,this.manualTarget&&(this.manualTarget[i.side]=-1))}_completeOop(t){let e=t.receiver,i=t.from,n=this.ball;if(e.oopTarget=null,e.oopRunStarted=!1,e.lastPassFrom=i,e.receiveT=this.stateTime,e.ai.plan="idle",e.ai.planT=0,e.ai.afterPass=.85,i.ai.afterPass=0,e.stumbleT>0||e.action==="stumble"){e.action="idle",e.actionT=0,e.actionDur=0,e.hasBall=!0,n.state="held",n.holder=e,this.possession=e.side;return}e.hasBall=!1,this._startDunk(e,{oop:!0,passer:i})||(e.action="idle",e.actionT=0,e.actionDur=0,e.hasBall=!0,n.state="held",n.holder=e,this.possession=e.side)}_tryJump(t,e="block"){if(t.stumbleT>0||t.jump||t.chargeActive||t.ai.jumpCD>0)return!1;let i=t.action;if(!(i==="idle"||i==="run"))return!1;let n=e==="block"?.72:.64,r=e==="block"?.74+ot((t.def.height-1.9)*.25,0,.16):.82+ot((t.def.height-1.9)*.3,0,.2);return t.jumpKind=e,t.ai.jumpCD=e==="block"?.78:.66,t.jump={kind:e,t:0,dur:n,h:r},t.action="jump",t.actionT=0,t.actionDur=n,t._moved=!0,this._sfx("jump"),this._fxDust({x:t.x,y:.05,z:t.z},4),!0}_applyStumble(t,e,i=0,n=0){!t||t.action==="dunk"||(t.chargeActive&&this._cancelCharge(t),t.jump=null,t.jumpKind=null,t.y=0,t.rig.outer.position.y=0,t.dunkData=null,t.dunkVariant=null,t.oopTarget=null,t.oopPasser=null,t.oopRunStarted=!1,t.passKind=null,t.stumbleT=Math.max(t.stumbleT,e),t.action="stumble",t.actionT=0,t.actionDur=e,t.vx=i,t.vz=n,t._moved=!0)}_knockBallLoose(t,e,i){let n=this.ball;if(n.state!=="held"||n.holder!==t)return!1;t.hasBall=!1,t.chargeActive&&this._cancelCharge(t),t.action==="charge"&&(t.action="idle",t.actionT=0,t.actionDur=0),n.holder=null,n.shot=null,n.pass=null,n.dunkP=null,n.state="loose",n.lastTeam=t.side,n.looseT=0,this.pendingRebound=null;let r=t.rig.heightScale;return n.group.visible=!0,n.group.scale.setScalar(1),n.group.position.set(t.x+Math.sin(t.heading)*.3,.95*r,t.z+Math.cos(t.heading)*.3),n.vx=e,n.vz=i,n.vy=1.2+this.rng()*.9,!0}_stealBall(t,e){let i=this.ball;e.hasBall=!1;let n=e.x-t.x,r=e.z-t.z,a=Math.hypot(n,r)||1;this._applyStumble(e,.3,n/a*1.5,r/a*1.5),t.hasBall=!0,t.receiveT=-99,t.lastPassFrom=null,t.stats.stl+=1,t.oopTarget=null,t.oopPasser=null,t.oopRunStarted=!1,t.ai.plan="idle",t.ai.planT=0,t.ai.afterPass=0,i.state="held",i.holder=t,i.shot=null,i.pass=null,i.dunkP=null,i.lastTeam=t.side,i.vx=i.vy=i.vz=0,i.looseT=0,this.possession=t.side,this.shotClock=le.shotClock,this.pendingRebound=null,this.controllers[t.side]>=0&&(this.activeLocal[t.side]=t.idx,this.manualSwitch[t.side]=0,this.manualTarget&&(this.manualTarget[t.side]=-1)),this._sfx("steal"),this._sfx("crowdOoh"),this._fxRing(t.x,.08,t.z,Qt[t.teamIdx].primary,.35,2.4,.5),this._fxSparks({x:t.x,y:1.2,z:t.z},{count:10,color:[.6,1,.75],speed:2.8}),this._callout("PICKED HIS POCKET!",`${t.def.name} \xB7 ${Qt[t.teamIdx].abbr}`,{kind:"steal",priority:6,duration:1.3,sound:"steal",voiceText:wi(this.rng,vi.steal)}),this._feedback("STOLEN!",`${t.def.short} TAKES IT AWAY`,"block"),this.hype=ot(this.hype+.16,0,1)}_trySteal(t){if(t.stumbleT>0||t.ai.stealTryCD>0||!(t.action==="idle"||t.action==="run"))return!1;let e=this.ball.state==="held"?this.ball.holder:null;if(t.ai.stealTryCD=.5,t.action="steal",t.actionT=0,t.actionDur=.3,t.vx=0,t.vz=0,t._moved=!0,!e||e.side===t.side||e.action==="dunk")return!1;t.heading=Math.atan2(e.x-t.x,e.z-t.z);let i=Math.hypot(e.x-t.x,e.z-t.z);if(i>1.8)return!1;let n=this._diffForActor(t),r=1-ot(e.def.stats.hnd*.026,0,.28),a;if(t.controlled?a=(.16+t.def.stats.def*.014)*r:a=(.075+t.def.stats.def*.013)*n.steal*r,e.chargeActive&&(a*=1.25),e.onFire&&(a*=.82),a=ot(a,.02,.62),this.rng()<a)return this._stealBall(t,e),!0;if(i<1.55&&this.rng()<.07+t.def.stats.pwr*.004){let o=e.x-t.x,l=e.z-t.z,c=Math.hypot(o,l)||1;this._knockBallLoose(e,o/c*1.9+(this.rng()-.5)*1.4,l/c*1.9+(this.rng()-.5)*1.4)&&this._sfx("bounce")}return!1}_findShoveTarget(t,e){let i=this.ball,n=null,r=1/0;for(let a of this.players){if(a.side===t.side||a.stumbleT>0||a.action==="dunk")continue;let o=Math.hypot(a.x-t.x,a.z-t.z),l=e&&a===i.holder?2.15:1.95;if(o>l)continue;let c=o;e&&i.holder&&a===i.holder&&(c-=2),i.state==="held"&&i.holder===a&&(c-=1),c<r&&(r=c,n=a)}return n}_tryShove(t,e=!1){if(t.stumbleT>0||t.ai.shoveCD>0||!(t.action==="idle"||t.action==="run"))return!1;t.ai.shoveCD=.95,t.action="shove",t.actionT=0,t.actionDur=.34,t.vx=0,t.vz=0,t._moved=!0;let i=this._findShoveTarget(t,e);if(!i)return this._sfx("pass"),!1;t.heading=Math.atan2(i.x-t.x,i.z-t.z);let r=.28+(t.def.stats.pwr-i.def.stats.pwr)*.055+(t.onFire?.12:0)-(e?i.def.stats.def*.012:0);i.chargeActive&&(r+=.12),i.turbo<30&&(r+=.08),r=ot(r,.08,.82);let a=i.x-t.x,o=i.z-t.z,l=Math.hypot(a,o)||1,c=a/l,h=o/l;return this.rng()<r?(this.ball.state==="held"&&this.ball.holder===i&&this._knockBallLoose(i,c*(2.8+this.rng()*1.2),h*(2.8+this.rng()*1.2)),this._applyStumble(i,.72,c*3.6,h*3.6),this._sfx("shove"),this._sfx("crowdOoh"),this._fxDust({x:i.x,y:.05,z:i.z},10),this._callout("GET OFF ME!",`${t.def.name} \xB7 ${Qt[t.teamIdx].abbr}`,{kind:"shove",priority:5,duration:1.25,sound:"shove",voiceText:wi(this.rng,vi.shove)}),this.hype=ot(this.hype+.12,0,1)):(i.x=ot(i.x+c*.35,-13.35,13.35),i.z=ot(i.z+h*.35,-7.05,7.05),i.stumbleT<=0&&(i.action==="idle"||i.action==="run")&&(i.vx+=c*1.3,i.vz+=h*1.3),this._sfx("shove")),!0}_positionHeldBall(t,e){let i=this.ball,n=i.group.position,r=t.rig.heightScale,a=Math.sin(t.heading),o=Math.cos(t.heading),l=Math.hypot(t.vx,t.vz);if(t.chargeActive){let c=t.chargeType==="layup";n.x=t.x+a*(c?.26:.2),n.z=t.z+o*(c?.26:.2),n.y=t.y+(c?1.72:1.4)*r,i.group.rotation.set(.25,t.heading,.15)}else if(t.action==="jump"){let c=ot(t.actionT/Math.max(.01,t.actionDur),0,1);n.x=t.x+a*.2,n.z=t.z+o*.2,n.y=t.y+(1.55+.35*c)*r}else{t.dribblePhase+=e*(1.8+l*.22);let c=Math.abs(Math.sin(t.dribblePhase*Se)),h=.34+.04*Math.sin(t.dribblePhase*Se*2);n.x=t.x+o*h+a*.12,n.z=t.z-a*h+o*.12,n.y=t.y+.2+c*.62,i.group.rotation.x+=e*(1.3+l*.55),i.group.rotation.z+=e*.7}}_pickupLoose(t){let e=this.ball,i=!!this.pendingRebound,n=i&&this.pendingRebound.team===t.side;i?this.shotClock=n?Math.max(this.shotClock,le.offReboundShotClock):le.shotClock:this.shotClock=le.shotClock,t.hasBall=!0,t.receiveT=-99,t.lastPassFrom=null,t.stats.reb+=1,t.ai.plan="idle",t.ai.planT=0,t.ai.afterPass=.3,t.oopTarget=null,t.oopPasser=null,t.oopRunStarted=!1,t.dunkData=null,e.state="held",e.holder=t,e.lastTeam=t.side,e.vx=e.vy=e.vz=0,e.looseT=0,e.group.visible=!0,e.group.scale.setScalar(1),this.possession=t.side,this.pendingRebound=null;let r=this._hoopOf(t.side);t.action==="jump"||(t.heading=Math.atan2(r-t.x,-t.z),t.action="idle",t.actionT=0,t.actionDur=0),this.controllers[t.side]>=0&&(this.activeLocal[t.side]=t.idx,this.manualSwitch[t.side]=0,this.manualTarget&&(this.manualTarget[t.side]=-1)),this.hype=ot(this.hype+.04,0,1)}_ballOut(){let t=this.ball,i=1-(t.lastTeam===0||t.lastTeam===1?t.lastTeam:this.possession);this._sfx("bounce"),this._sfx("crowdOoh"),t.state="drop",t.holder=null,t.shot=null,t.pass=null,t.dunkP=null,t.vx=t.vy=t.vz=0,t.looseT=0,t.group.position.x=ot(t.group.position.x,-13.6,13.6),t.group.position.z=ot(t.group.position.z,-7.2,7.2),t.group.position.y=Math.max(St.ballR,t.group.position.y),this.pendingRebound=null,this._beginDead("out",i,.55,null,!1)}_updateLooseBall(t,e){let i=this.ball,n=i.group.position;i.looseT=(i.looseT||0)+t,i.vy-=10.5*t,n.x+=i.vx*t,n.y+=i.vy*t,n.z+=i.vz*t,i.group.rotation.x-=i.vx*t*2.2,i.group.rotation.z+=i.vz*t*2.2;let r=St.ballR;if(n.y<r&&(n.y=r,i.vy<-.7?(i.vy=-i.vy*.58,this._sfx("bounce")):i.vy=0,i.vx*=.84,i.vz*=.84),n.y<=r+.015){let h=Math.exp(-2*t);i.vx*=h,i.vz*=h,Math.hypot(i.vx,i.vz)<.15&&(i.vx=0,i.vz=0)}let a=Math.abs(n.x)>St.halfL+.22,o=Math.abs(n.z)>St.halfW+.22;if(a||o){if(e&&this.sub==="live"&&this.phase==="play"){this._ballOut();return}n.x=ot(n.x,-St.halfL-.2,St.halfL+.2),n.z=ot(n.z,-St.halfW-.2,St.halfW+.2),i.vx*=-.3,i.vz*=-.3}if(!e||i.looseT<.14||this.sub!=="live"||this.phase!=="play")return;let l=null,c=1/0;for(let h of this.players){if(h.stumbleT>0)continue;let d=h.action;if(!(d==="idle"||d==="run"||d==="jump"))continue;let u=n.x-h.x,f=n.z-h.z,p=Math.hypot(u,f),g=Lx+ot((h.def.height-1.9)*.22,0,.18)+(d==="jump"?.16:0);if(p>g)continue;let m=1.95*h.rig.heightScale+(d==="jump"?(h.y||0)+1:Math.min((h.y||0)*.5+.12,.3));if(n.y>m)continue;let x=p-ot((h.def.height-1.9)*.3,0,.2);x<c&&(c=x,l=h)}l&&this._pickupLoose(l)}_updateBallVisual(){let t=this.ball,e=t.state==="held"&&t.holder&&t.holder.onFire||t.state==="shot"&&t.shot&&t.shot.onFire||t.state==="pass"&&t.pass&&t.pass.from.onFire||t.state==="dunk"&&t.dunkP&&t.dunkP.onFire;t.hot=!!e,this.ballAura.group.visible!==!!e&&(this.ballAura.group.visible=!!e),t.mat.emissiveIntensity=e?1.45:.16}_updateBall(t,e){let i=this.ball;switch(i.state){case"held":{let n=i.holder;if(!n){i.state="loose",i.looseT=0;break}this._positionHeldBall(n,t);break}case"shot":i.shot&&this._updateShotFlight(t);break;case"pass":i.pass&&this._updatePass(t);break;case"dunk":i.dunkP&&i.dunkP.dunkData&&!i.dunkP.dunkData.resolved&&this._positionDunkBall(i.dunkP);break;case"loose":this._updateLooseBall(t,e);break;case"drop":this._updateLooseBall(t,!1);break;default:break}this._updateBallVisual()}_nearestOpponent(t){let e=null,i=1/0;for(let n of this.players){if(n.side===t.side)continue;let r=Math.hypot(n.x-t.x,n.z-t.z);r<i&&(i=r,e=n)}return{q:e,d:i}}_pickSpot(t,e){let i=this._dirOf(t.side),n=this._hoopOf(t.side),r=this._other(t),a=[];for(let o of e){let l=n-i*o.x,c=o.z,h=.55+this.rng()*.9;r&&Math.hypot(r.x-l,r.z-c)<2.6&&(h*=.25);let d=Math.hypot(l-t.x,c-t.z);h*=.72+.28*Math.exp(-d*.13),a.push({v:{x:l,z:c},w:h})}return this._weightedPick(a)}_aiDecideDrive(t){let e=this._dirOf(t.side),i=this._hoopOf(t.side),n=this._nearestOpponent(t),r=t.z>=0?-1:1;n.q&&Math.abs(n.q.z)>.45&&(r=n.q.z>0?-1:1),t.ai.plan="drive",t.ai.planT=0,t.ai.spot=null,t.ai.driveZ=ot(r*(.55+this.rng()*.7)+t.z*.15,-1.9,1.9)}_aiDecidePlan(t){let e=this._dirOf(t.side),i=this._hoopOf(t.side),n=this._distToHoop(t),r=t.def.stats,a=this.teamStyle[t.side]||Kr.vipers,o=this.period<le.periods,l=this.suddenDeath||o&&this.period===le.periods-1&&this.clockLeft<30||!o,c=this.scores[t.side]-this.scores[1-t.side],h=a.drive*(.8+r.speed*.06+r.pwr*.04),d=a.three*(.7+r.tp*.1),u=a.mid*(.7+r.sht*.11),f=a.pass*(.5+r.hnd*.1);t.ai.afterPass>.05&&(f*=.1),this.shotClock<5&&(h*=1.25,d*=1.1,u*=1.15,f*=.3),l&&c<0&&(d*=1.45,f*=.55,h*=1.1),l&&c>4&&(d*=.8,f*=1.15,h*=1.05),t.onFire&&(d*=1.3,u*=1.15),n<4.6&&(h*=1.35,u*=.65,d*=.5),r.tp<=3&&(d*=.45),r.sht<=4&&(u*=.6,d*=.75);let p=this._weightedPick([{v:"drive",w:h},{v:"three",w:d},{v:"mid",w:u},{v:"pass",w:f}]),g=this._other(t);if(p==="pass"&&(!g||g.stumbleT>0)&&(p="drive"),p==="pass"&&t.ai.afterPass>.25&&(p="drive"),p==="drive"){this._aiDecideDrive(t);return}if(p==="three"||p==="mid"){t.ai.plan=p,t.ai.planT=0,t.ai.spot=this._pickSpot(t,p==="three"?Rx:Cx);return}t.ai.plan="pass",t.ai.planT=0,t.ai.spot=null}_aiQuickShot(t){let e=this._dirOf(t.side),i=this._hoopOf(t.side),n=this._distToHoop(t),r=e*t.x,a=r>.8&&r<St.hoopX-.3,o=this._hasTurbo(t)&&t.turbo>25;if(a&&n<=this._dunkRange(t,o)&&(o||t.def.stats.pwr>=8||t.onFire)){this._startDunk(t,{});return}if(a&&n<=4.65){this._startCharge(t,"layup");return}this._startCharge(t,"jumper")}_aiOnBall(t,e){let i=this.ball;if(i.state!=="held"||i.holder!==t||t.chargeActive)return;let n=this._dirOf(t.side),r=this._hoopOf(t.side),a=this._other(t),o=this._distToHoop(t);if(this.shotClock<=1.45){this._aiQuickShot(t);return}if(a&&t.ai.oopCD<=0&&this._canOop(t,a)){if(this.rng()<.86){t.ai.oopCD=3.4,this._doPass(t,a,{oop:!0});return}t.ai.oopCD=1.3}let l=t.ai.plan;if((!l||l==="idle")&&(this._aiDecidePlan(t),l=t.ai.plan),(l==="drive"&&t.ai.planT>5.2||(l==="three"||l==="mid")&&t.ai.planT>3.3)&&(this._aiDecidePlan(t),l=t.ai.plan),l==="pass"){if(!a||a.stumbleT>0){this._aiDecidePlan(t);return}if(t.ai.afterPass>.25){this._aiDecideDrive(t);return}let x=this._canOop(t,a)&&t.ai.oopCD<=0;x&&this.rng()<.86&&(t.ai.oopCD=3.2),this._doPass(t,a,{oop:x&&t.ai.oopCD===3.2}),t.ai.plan="idle",t.ai.planT=0;return}if(l==="three"||l==="mid"){let x=t.ai.spot||{x:r-n*(l==="three"?7.3:5),z:0},y=Math.hypot(x.x-t.x,x.z-t.z);if(this._aiMoveTo(t,x.x,x.z,{stopDist:.3,turbo:y>3.4&&t.turbo>25&&t.ai.planT<2}),y<.42||t.ai.planT>2.25){let A=this._computeContest(t),b=this._distToHoop(t),w=l==="three"?b>6.5&&b<9.6:b<=6.75;if(A>.58&&this.shotClock>3.6&&t.ai.planT<2&&this.rng()<.045){t.ai.afterPass>.2||this.rng()<.55?this._aiDecideDrive(t):(t.ai.plan="pass",t.ai.planT=0);return}if(w){this._startCharge(t,"jumper");return}if(t.ai.planT>2.25){this._startCharge(t,"jumper");return}}return}let c=this._nearestOpponent(t),h=t.ai.driveZ||0;if(c.q){let x=n*(c.q.x-t.x);x>-.3&&x<2.8&&Math.abs(c.q.z-t.z)<1.6&&(h=ot(h+(c.q.z>h?-.85:.85),-2.4,2.4))}let d=r-n*1.45,u=h,f=t.turbo>26&&!t.turboLock,p=n*t.x;if(p>.8&&p<St.hoopX-.3&&(o<=this._dunkRange(t,f)+.15||o<=4.4||t.ai.planT>4.2||this.shotClock<2.6)){if(this.shotClock<1.6&&o>5){this._startCharge(t,"jumper");return}this._tryStartShot(t,{turbo:f});return}c.q&&c.d<1.75&&t.def.stats.pwr>=6&&t.ai.planT>.35&&this.rng()<e*1.5&&this._tryShove(t,!1)||this._aiMoveTo(t,d,u,{stopDist:.22,turbo:f})}_aiMoveTo(t,e,i,n={}){let r=e-t.x,a=i-t.z,o=Math.hypot(r,a),l=n.stopDist??.2;if(o<=l)return this._setMove(t,0,0,{turbo:!1}),!0;let c=!!n.turbo&&t.turbo>24&&!t.turboLock&&o>2;return this._setMove(t,r/o,a/o,{turbo:c}),!1}_aiSpace(t,e){let i=this._dirOf(t.side),n=this._hoopOf(t.side),r;e?(Math.abs(e.z)>.9&&(t.ai.weakSide=e.z>0?-1:1),t.ai.weakSide||(t.ai.weakSide=t.local===0?1:-1),r=t.ai.weakSide):r=t.z>=0?1:-1;let a=n-i*(t.local===0?5.25:6),o=ot(r*(t.local===0?4.75:3.2),-6.7,6.7);this._aiMoveTo(t,a,o,{stopDist:.3,turbo:!1})}_aiReboundPosition(t,e,i,n,r){let a=e.releasedT;if(t.ai.rebKey!==a){t.ai.rebKey=a;let c=(t.local===0?1:-1)*(r?-1:1);t.ai.rebX=i-n*(r?1.25+t.local*.55:1.12+t.local*.45),t.ai.rebZ=c*(r?1.5+this.rng()*.8:1.35+this.rng()*.65)}let o=Math.hypot(t.ai.rebX-t.x,t.ai.rebZ-t.z),l=e.key!=="three"&&o>1.9&&t.turbo>28;this._aiMoveTo(t,t.ai.rebX,t.ai.rebZ,{stopDist:.26,turbo:l})}_aiOffBallOffense(t,e){let i=this.ball,n=this._dirOf(t.side),r=this._hoopOf(t.side),a=i.state==="held"?i.holder:null;if(!a){if(i.state==="shot"&&i.shot){let o=i.shot;o.key!=="three"||t.local===1?this._aiReboundPosition(t,o,r,n,!0):this._aiSpace(t,null)}else this._aiSpace(t,null);return}if(t.ai.cutT>0){t.ai.cutT-=e;let o=r-n*1.15,l=ot(t.ai.cutSide*1,-2.2,2.2);Math.hypot(o-t.x,l-t.z)>.35?this._aiMoveTo(t,o,l,{stopDist:.18,turbo:!0}):(this._setMove(t,0,0,{turbo:!1}),t.heading=Math.atan2(r-t.x,-t.z)),t.ai.cutT<=0&&(t.ai.cutCD=2.2+this.rng()*2.6);return}if(t.ai.cutCD<=0&&a&&!a.chargeActive&&Math.hypot(r-a.x,a.z)>2.9&&this.rng()<e*.55){t.ai.cutT=1.15+this.rng()*.35,t.ai.cutSide=t.z>=0?1:-1,t.ai.cutCD=3;return}this._aiSpace(t,a)}_aiPrimaryDefenderId(t,e){let i=this._byTeam[t],n=i[0],r=1/0;for(let o of i){let l=Math.hypot(o.x-e.x,o.z-e.z);l<r&&(r=l,n=o)}this._defPrimary||(this._defPrimary=[-1,-1]);let a=this._defPrimary[t];if(a>=0&&a!==n.idx){let o=i.find(l=>l.idx===a);o&&Math.hypot(o.x-e.x,o.z-e.z)-r<.45&&(n=o)}return this._defPrimary[t]=n.idx,n.idx}_aiOnBallDefense(t,e,i){let n=this.teamDiff[t.side],r=-this._hoopOf(t.side),a=e.x-r,o=e.z,l=Math.hypot(a,o)||1,c=e.chargeActive,h=c?.88:1.18+t.def.stats.def*.035+Math.max(0,t.def.height-1.9)*.35,d=e.x-a/l*h,u=e.z-o/l*h,f=Math.hypot(e.x-t.x,e.z-t.z),p=Math.hypot(d-t.x,u-t.z);if(this._aiMoveTo(t,d,u,{stopDist:.12,turbo:p>2}),f<2.9&&(t.action==="idle"||t.action==="run")&&(t.heading=Math.atan2(e.x-t.x,e.z-t.z)),c&&f<2.15){let g=e.chargeType==="layup"?.18:.2;if(e.chargeT>=g+n.reaction&&t.ai.jumpCD<=0&&this._tryJump(t,"block"))return}if(!c&&f<1.62&&e.stumbleT<=0&&t.ai.stealTryCD<=0){let g=(.65+n.steal*.5+t.def.stats.def*.045)*.55;this.rng()<i*g&&this._trySteal(t)}}_aiOffBallDefense(t,e,i){let n=this.teamDiff[t.side],r=-this._hoopOf(t.side),a=this._other(e),o,l,c=!1;if(Math.hypot(e.x-r,e.z)<4.2){let d=e.x-r,u=e.z,f=Math.hypot(d,u)||1;if(o=e.x-d/f*1.5,l=e.z-u/f*1.5,c=!0,e.chargeActive&&e.chargeT>=.23+n.reaction&&t.ai.jumpCD<=0&&Math.hypot(t.x-e.x,t.z-e.z)<2.1&&this._tryJump(t,"block"))return}else if(a&&Math.hypot(r-a.x,a.z)<6.2&&a.action!=="dunk"){let d=a.x-r,u=a.z,f=Math.hypot(d,u)||1;o=a.x-d/f*1.3,l=a.z-u/f*1.3}else{let d=e.x-r,u=e.z,f=Math.hypot(d,u)||1,p=2.9-n.help*.6;o=r+d/f*p,l=u/f*p+(a?ot(a.z*.22,-1.6,1.6)*(1-n.help*.4):0)}this._aiMoveTo(t,ot(o,-13.1,13.1),ot(l,-6.8,6.8),{stopDist:.24,turbo:c&&Math.hypot(o-t.x,l-t.z)>2.4})}_aiDefenseScramble(t,e,i){let n=this.ball;if(i==="pass"&&n.pass){let r=n.pass,a=ot(Kt(r.target.x,r.receiver.x,.5),-13.2,13.2),o=ot(Kt(r.target.z,r.receiver.z,.5),-6.9,6.9);this._aiMoveTo(t,a,o,{stopDist:.1,turbo:!0});return}if(i==="dunk"&&n.dunkP){let r=n.dunkP,a=r.dunkData;if(!a||a.resolved)return;let o=r.actionT/a.dur,l=this._byTeam[t.side],c=Math.hypot(t.x-r.x,t.z-r.z),h=1/0;for(let d of l)d!==t&&(h=Math.min(h,Math.hypot(d.x-r.x,d.z-r.z)));if(c<=h+.15){if(o>=.1&&o<.32&&c<2.15&&t.ai.jumpCD<=0&&this._tryJump(t,"block"))return;let d=this._dirOf(r.side);this._aiMoveTo(t,r.x-d*.4,ot(r.z*.4,-2,2),{stopDist:.35,turbo:!1})}else{let d=this._dirOf(r.side);this._aiReboundPosition(t,{releasedT:1e3+r.idx,key:"dunk"},this._hoopOf(r.side),d,!1)}return}if(i==="shot"&&n.shot){let r=n.shot,a=this._dirOf(r.team),o=this._hoopOf(r.team);this._aiReboundPosition(t,r,o,a,!1)}}_aiChaseLoose(t,e){let i=this.ball,n=i.group.position;if(i.state==="drop"){this._setMove(t,0,0,{turbo:!1});return}let r=this._byTeam[t.side],a=r[0],o=1/0;for(let l of r){let c=Math.hypot(l.x-n.x,l.z-n.z);c<o&&(o=c,a=l)}if(a===t){let l=ot(n.x+i.vx*.14,-13.2,13.2),c=ot(n.z+i.vz*.14,-6.95,6.95),h=Math.hypot(l-t.x,c-t.z),d=n.y+i.vy*.12;(n.y>2.05||d>2.2)&&h<1.7&&t.ai.jumpCD<=0&&this._tryJump(t,"rebound"),this._aiMoveTo(t,l,c,{stopDist:.06,turbo:h>1.6&&t.turbo>24});return}if(this.possession===t.side)this._aiSpace(t,null);else{let l=-this._hoopOf(t.side),c=n.x>=l?1:-1,h=l+c*2.6,d=ot(n.z*.3+(t.local===0?1.5:-1.5),-5.5,5.5);this._aiMoveTo(t,h,d,{stopDist:.3,turbo:!1})}}_runAI(t,e){if(this.phase!=="play"||this.sub!=="live")return;let i=this.ball;if(t.stumbleT>0)return;if(t.action==="oopRun"&&t.oopTarget&&i.state==="pass"){this._autoOopRun(t);return}if(t.action==="dunk"||t.action==="jump"||t.action==="tip"||t.action==="steal"||t.action==="shove"||t.action==="pass"||t.action==="charge"||t.action==="stumble"||t.action==="jumpshot"||t.action==="layup")return;let n=i.state==="held"?i.holder:null;if(n===t){this._aiOnBall(t,e);return}if(n&&n.side!==t.side){let r;if(this.controllers[t.side]>=0){let o=this.players[this.activeLocal[t.side]];if(o&&o!==t&&o.side===t.side){let l=Math.hypot(o.x-n.x,o.z-n.z),c=Math.hypot(t.x-n.x,t.z-n.z);r=!(l<=c+.25)}else r=!0}else r=this._aiPrimaryDefenderId(t.side,n)===t.idx;r?this._aiOnBallDefense(t,n,e):this._aiOffBallDefense(t,n,e);return}if(i.state==="pass"&&i.pass){i.pass.team===t.side?i.pass.receiver===t?this._aiMoveTo(t,i.pass.target.x,i.pass.target.z,{stopDist:.15,turbo:!0}):this._aiOffBallOffense(t,e):this._aiDefenseScramble(t,e,"pass");return}if(n&&n.side===t.side){this._aiOffBallOffense(t,e);return}if(i.state==="shot"||i.state==="dunk"){i.state==="shot"&&i.shot&&i.shot.team===t.side?this._aiOffBallOffense(t,e):this._aiDefenseScramble(t,e,i.state);return}if(i.state==="loose"||i.state==="drop"){this._aiChaseLoose(t,e);return}this._setMove(t,0,0,{turbo:!1})}_takeSnapshot(){let t=this.ball;return{t:this.stateTime,players:this.players.map(e=>({x:e.x,y:e.y,z:e.z,heading:e.heading,onFire:!!e.onFire,s:{...e.rig.s}})),ball:{x:t.group.position.x,y:t.group.position.y,z:t.group.position.z,rx:t.group.rotation.x,ry:t.group.rotation.y,rz:t.group.rotation.z,visible:t.group.visible,hot:!!t.hot}}}_recordSnapshot(t){if(this.fastMode)return;this._snapAcc+=t;let e=1/30;if(this._snapAcc<e)return;this._snapAcc=Math.min(this._snapAcc-e,e),this.snapshots.push(this._takeSnapshot());let i=this.stateTime-5;for(;this.snapshots.length>2&&this.snapshots[0].t<i;)this.snapshots.shift()}_tryStartReplay(t,e="dead"){if(this.fastMode||!t||!this.snapshots||this.snapshots.length<2)return!1;let i=this.snapshots,n=i[0],r=i[i.length-1],a=t.time??this.stateTime,o=Math.max(n.t,a-(t.span??1.15)),l=Math.min(r.t,a+.34);if(l-o<.24&&(o=Math.max(n.t,a-(t.span??1.15)),l=r.t,l-o<.24))return!1;let c=i.filter(g=>g.t>=o-.1&&g.t<=l+.1);if(c.length<2||(o=Math.max(o,c[0].t),l=Math.min(l,c[c.length-1].t),l-o<.22))return!1;let h={players:this.players.map(g=>({s:{...g.rig.s},pos:g.rig.outer.position.clone(),rot:g.rig.outer.rotation.y,aura:g.aura.group.visible})),ball:{pos:this.ball.group.position.clone(),rot:this.ball.group.rotation.clone(),visible:this.ball.group.visible,scale:this.ball.group.scale.x,aura:this.ballAura.group.visible,emissive:this.ball.mat.emissiveIntensity}},d={x:t.focus?t.focus.x:0,z:t.focus?t.focus.z:0},u=d.x>=0?1:-1,f=.7,p=.1;return this._preReplay=h,this.replay={mode:e,event:t,snaps:c,t0:o,t1:l,speed:f,leadIn:p,duration:(l-o)/f,t:0,playT:0,index:0,focus:d,angle:t.angle||"COURTSIDE CAM",orbitBase:-.38*u,orbitDir:.95*u,pre:h},this.sub="replay",this.indicator.group.visible=!1,this.ui&&(this.ui.setShotMeter(null),this.ui.setReplay(!0,this.replay.angle)),this._lastMeter=null,this._setHint(""),this._applyReplayFrame(c[0],c[0],0),!0}_applyReplayFrame(t,e,i){let n=ot(i,0,1);for(let o=0;o<this.players.length;o++){let l=this.players[o],c=t.players[o],h=e.players[o];if(!c||!h)continue;let d=l.rig,u=h.heading-c.heading;u=Math.atan2(Math.sin(u),Math.cos(u)),d.outer.position.set(Kt(c.x,h.x,n),Kt(c.y,h.y,n),Kt(c.z,h.z,n)),d.outer.rotation.y=c.heading+u*n;let f=c.s,p=h.s,g=d.s;for(let x in p)g[x]=f[x]+(p[x]-f[x])*n;Rd(d);let m=n<.5?c.onFire:h.onFire;l.aura.group.visible!==!!m&&(l.aura.group.visible=!!m),m&&l.aura.update(this.time)}this.ball.group.position.set(Kt(t.ball.x,e.ball.x,n),Kt(t.ball.y,e.ball.y,n),Kt(t.ball.z,e.ball.z,n)),this.ball.group.rotation.set(Kt(t.ball.rx,e.ball.rx,n),Kt(t.ball.ry,e.ball.ry,n),Kt(t.ball.rz,e.ball.rz,n)),this.ball.group.visible=n<.5?t.ball.visible:e.ball.visible,this.ball.group.scale.setScalar(1);let a=n<.5?t.ball.hot:e.ball.hot;this.ballAura.group.visible=!!a,this.ball.mat.emissiveIntensity=a?1.45:.16,a&&this.ballAura.update(this.time)}_updateReplay(t){let e=this.replay;if(!e){this.sub="dead";return}e.t+=t;let i=ot((e.t-e.leadIn)/Math.max(.01,e.duration),0,1);e.playT=i;let n=e.t0+(e.t1-e.t0)*i,r=e.snaps,a=ot(e.index|0,0,Math.max(0,r.length-2));for(;a<r.length-2&&r[a+1].t<n;)a++;for(;a>0&&r[a].t>n;)a--;e.index=a;let o=r[a]||r[r.length-1],l=r[Math.min(a+1,r.length-1)]||o,c=Math.max(1e-4,l.t-o.t),h=o===l?0:ot((n-o.t)/c,0,1);this._applyReplayFrame(o,l,e.t<e.leadIn?0:h),e.t>=e.leadIn+e.duration+.03&&this._endReplay()}_endReplay(){let t=this.replay;if(!t)return;let e=t.pre||this._preReplay;if(e){for(let n=0;n<this.players.length;n++){let r=this.players[n],a=e.players[n];if(a){for(let o in a.s)r.rig.s[o]=a.s[o];Rd(r.rig),r.rig.outer.position.copy(a.pos),r.rig.outer.rotation.y=a.rot,r.aura.group.visible=a.aura}}this.ball.group.position.copy(e.ball.pos),this.ball.group.rotation.copy(e.ball.rot),this.ball.group.visible=e.ball.visible,this.ball.group.scale.setScalar(e.ball.scale),this.ballAura.group.visible=e.ball.aura,this.ball.mat.emissiveIntensity=e.ball.emissive}this.replay=null,this._preReplay=null,this.snapshots=[],this._snapAcc=0,this.sub="dead",this.indicator.group.visible=!1,this.ui&&this.ui.setReplay(!1);let i=this.dead;if(!i||i.endGame){this._finishPeriod();return}i.t=Math.max(i.t,i.dur-.05)}_updateCamera(t){let e=this.time,i,n,r,a,o,l,c,h,d,u;if(this.phase==="menu"){let g=e*.13;i=Math.sin(g)*7.6,n=4.75+Math.sin(e*.23)*.25,r=12.4+Math.cos(g)*1.3,a=Math.sin(e*.09)*.9,o=2.2,l=-1.5,c=48,h=1.35,d=1.7,u=1.6}else if(this.sub==="replay"&&this.replay){let g=this.replay,m=ot(g.playT??0,0,1),x=g.orbitBase+g.orbitDir*(m-.5)*1.55,y=g.event&&(g.event.type==="dunk"||g.event.type==="goaltend"),A=y?5:5.5;i=ot(g.focus.x+Math.sin(x)*A,-10.8,10.8),n=y?3.15:2.88,r=ot(g.focus.z+Math.cos(x)*A,4.35,13.2),a=g.focus.x,o=y?2.5:2.15,l=ot(g.focus.z*.4,-1.1,1.1),c=39,h=5.5,d=7,u=3.8}else if(this.phase==="break"||this.phase==="final"){let g=this.phase==="final",m=Math.sin(e*(g?.2:.16))*(g?.95:.85)+(g?.22:0),x=g?7:8.2,y=g?8:9;i=Math.sin(m)*x,n=(g?4.6:4.9)+Math.sin(e*.27)*.3,r=.2+Math.cos(m)*y,a=0,o=g?2.05:2.15,l=g?.25:.1,c=g?43:44.5,h=1.6,d=2,u=1.6}else if(this.phase==="tipoff")i=0,n=6.3,r=14.9,a=0,o=2.7,l=-1,c=45.5,h=2.3,d=2.9,u=2.4;else{let g=this.ball.group.position,m=fi(8,11.9,Math.abs(g.x));i=ot(g.x*.5+m*g.x*.17,-10.8,10.8),n=Math.max(5.55,7.35-m*1.25),r=Math.max(12.75,15.1-m*1.85),a=g.x*.9,o=2.15+m*.5,l=g.z*.12-.85,c=45.5-m*1.4,h=3.1,d=5.2,u=2.6}this._camPosT.set(i,n,r),this._camLookT.set(a,o,l);let f=1-Math.exp(-h*t),p=1-Math.exp(-d*t);this.camPos.x+=(i-this.camPos.x)*f,this.camPos.y+=(n-this.camPos.y)*f,this.camPos.z+=(r-this.camPos.z)*f,this.camLook.x+=(a-this.camLook.x)*p,this.camLook.y+=(o-this.camLook.y)*p,this.camLook.z+=(l-this.camLook.z)*p,this.camFov=Rn(this.camFov,c,u,t)}_updateMenu(t){this._menuT+=t;for(let n of this.players)n.vx=0,n.vz=0,n.y=0,n.hasBall=!1,n.controlled=!1,n.stance="idle",n.action!=="idle"&&(n.action="idle",n.actionT=0,n.actionDur=0),n.y=0,n.onFire&&(n.onFire=!1),n.aura.group.visible&&(n.aura.group.visible=!1);let e=this.ball;e.state="menu",e.holder=null,e.shot=null,e.pass=null,e.dunkP=null,e.hot=!1,e.group.position.set(1.82,.12+Math.abs(Math.sin(this.time*3))*1.22,2.35),e.group.rotation.set(this.time*1.8,0,this.time*.8),e.group.visible=!0,e.group.scale.setScalar(1),this.ballAura.group.visible=!1,e.mat.emissiveIntensity=.16,this.indicator.group.visible=!1}_animateAll(t){if(this.fastMode)return;let e=this.time;for(let i of this.players){fd(i.rig,i,e,t),i.rig.outer.position.set(i.x,i.y,i.z),i.rig.outer.rotation.y=i.heading;let n=!!i.onFire&&(this.phase==="play"||this.phase==="tipoff");i.aura.group.visible!==n&&(i.aura.group.visible=n),n&&i.aura.update(e)}this.ballAura.group.visible&&this.ballAura.update(e),this.indicator.group.visible&&(this.indicator.ring2.rotation.z=-e*1.9,this.indicator.arrow.position.y=2.42+Math.sin(e*4.6)*.08,this.indicator.ring.scale.setScalar(1+Math.sin(e*7.2)*.06))}_buildHint(){if(this.phase!=="play"||this.sub!=="live")return"";let t=!1,e=!1,i=!1,n=!1,r=!1,a=this.ball;for(let o=0;o<2;o++){if(this.controllers[o]<0)continue;let l=this.players[this.activeLocal[o]];if(!(!l||l.side!==o))if(t=!0,l.chargeActive&&(i=!0),a.state==="held"&&a.holder===l){e=!0,n=!0;let c=this._distToHoop(l);r=c<=4.65||c<=this._dunkRange(l,this._hasTurbo(l))}else l.side===this.possession&&a.state!=="loose"&&a.state!=="drop"&&(n=!0)}return!t||i?"":e?r?'<b>J</b> FINISH AT THE RIM <span class="sep">\xB7</span> <b>K</b> PASS / ALLEY-OOP <span class="sep">\xB7</span> <b>L</b> TURBO':'<b>J</b> HOLD, RELEASE IN THE GREEN <span class="sep">\xB7</span> <b>K</b> PASS <span class="sep">\xB7</span> <b>L</b> TURBO':a.state==="loose"||a.state==="drop"||n?'<b>L</b> TURBO <span class="sep">\xB7</span> <b>J</b> JUMP FOR THE REBOUND <span class="sep">\xB7</span> <b>K</b> SWITCH':'<b>J</b> JUMP / BLOCK <span class="sep">\xB7</span> <b>I</b> STEAL <span class="sep">\xB7</span> <b>I</b>+<b>L</b> SHOVE <span class="sep">\xB7</span> <b>K</b> SWITCH'}_quarterLabel(){return this.phase==="final"?"FINAL":this.phase==="menu"?"1ST QUARTER":this.suddenDeath?"SUDDEN DEATH":wd(Math.min(this.period,le.periods+le.maxOvertimes),!1)}_updateUI(t){if(!this.ui)return;if(this.phase==="menu"){this._lastMeter!==null&&(this._lastMeter=null,this.ui.setShotMeter(null)),this._setHint(""),this.indicator.group.visible=!1;return}let e=this.players.some(o=>o.side===0&&o.onFire),i=this.players.some(o=>o.side===1&&o.onFire),n=(this.phase==="final"||this.phase==="break")&&this.clockLeft<=0?"0:00":Qu(this.clockLeft),r=String(Math.max(0,Math.ceil(this.shotClock)));if(this.ui.updateHUD({score:[this.scores[0],this.scores[1]],quarterLabel:this._quarterLabel(),clockText:n,shotClockText:r,shotLow:this.shotClock<=5&&this.phase==="play"&&this.sub==="live",homeFire:e,awayFire:i,anyFire:e||i,players:this.players.map(o=>({pts:o.stats.pts,turbo:o.turbo,onFire:!!o.onFire,controlled:!!o.controlled}))}),this.sub==="replay")this._lastMeter!==null&&(this._lastMeter=null,this.ui.setShotMeter(null)),this._setHint("");else{let o=null;if(this.phase==="play"&&this.sub==="live"){for(let l of this.players)if(l.chargeActive&&l.controlled){o=l;break}}if(o){let l=this._shotInfo(o,o.chargeType),c=l.window,h=o.chargeT/c.max,d=ot(h,0,1),u=h>=c.greenStart&&h<=c.greenEnd,f=h>=c.goodStart&&h<=c.goodEnd,p=h>c.goodEnd,g=Math.round(d*100),m=o.chargeType==="layup"?"LAY-UP":l.label,x=`${m}|${g}|${u}|${f}|${p}`;x!==this._lastMeter&&(this._lastMeter=x,this.ui.setShotMeter({label:m,pct:g,progress:d,goodStart:c.goodStart,greenStart:c.greenStart,greenEnd:c.greenEnd,goodEnd:c.goodEnd,good:f,green:u,late:p}))}else this._lastMeter=null,this.ui.setShotMeter(null);this._setHint(this._buildHint())}let a=null;if(this.phase==="play"&&this.sub==="live"){let o=1/0,l=this.ball.group.position;for(let c=0;c<2;c++){if(this.controllers[c]<0)continue;let h=this.players[this.activeLocal[c]];if(!h||h.side!==c)continue;let d=Math.hypot(h.x-l.x,h.z-l.z);d<o&&(o=d,a=h)}}else if(this.phase==="tipoff")for(let o=0;o<2;o++){if(this.controllers[o]<0)continue;let l=this.players[this.activeLocal[o]];if(l&&l.side===o){a=l;break}}a?(this.indicator.group.visible=!0,this.indicator.group.position.set(a.x,a.y,a.z)):this.indicator.group.visible=!1}_updateHype(t){let e,i;this.phase==="final"?(e=.72,i=.05):this.phase==="break"?(e=.36,i=.1):this.phase==="tipoff"?(e=.42,i=.03):(e=this.suddenDeath?.56:.3,i=.038),this.hype>e&&(this.hype=Math.max(e,this.hype-t*i))}update(t,e){if(t=ot(Number.isFinite(t)?t:1/60,0,.05),this.paused)return;this.time+=t,this._frameDt=t;let i=e||bl;if(this._curControls=i,this.phase==="menu"){this._menuT+=t,this._updateMenu(t),this._updateCamera(t),this._animateAll(t),this._updateUI(t);return}if(this.phase==="tipoff"?this._updateTipOff(t):this.phase==="play"?(this.sub!=="replay"&&(this.stateTime+=t),this._updateLive(t,i)):this.phase==="break"?this._updateBreak(t):this.phase==="final"&&this._updateFinal(t),this.fastMode)return;this._updateCamera(t),this.phase==="play"&&(this.sub==="live"||this.sub==="dead")&&this._recordSnapshot(t),this.sub!=="replay"&&this._animateAll(t),this._updateUI(t),this._updateHype(t),this.audio.setHype(this.hype);let n=0;for(let r of this.players)r.onFire&&(n+=.45);this.ball.hot&&(n+=.1),this.audio.setFire(ot(n,0,1))}};var se=null,Cd={get quarter(){return se?se.quarter:1},get clock(){return se?se.clock:0},get score(){return se?se.score:[0,0]},get phase(){return se?se.phase:"menu"},get done(){return se?se.done:!1},sim(s,t={}){return se?se.simulate(s,t):vl(s,t)}};window.__hoops=Cd;var Nx=new Set(["dunk","three","block","steal","fire","oop","buzzer","goaltend","shove","heating","final","quarter","halftime"]);function Ox(s){return new Promise(t=>setTimeout(t,s))}async function Ux(){try{let s=[document.fonts.load("400 64px Bungee"),document.fonts.load("600 32px Rajdhani"),document.fonts.load("700 32px Rajdhani"),document.fonts.ready];await Promise.race([Promise.allSettled(s),Ox(2200)])}catch{}}function Fx(s){console.error("[RIMFIRE] boot failed",s);let t=document.querySelector("#boot .b2");t&&(t.textContent="BOOT FAILED \u2014 "+(s&&s.message?s.message:String(s)))}async function kx(){let s=new URLSearchParams(window.location.search),t=s.get("demo"),e=s.has("film")&&s.get("film")!=="0",i=t!==null||e,n=Math.min(4,Math.max(.25,parseFloat(s.get("speed")||"1")||1)),r=s.get("debug")==="1";await Ux();let a=document.getElementById("app"),o=document.getElementById("boot"),l=document.createElement("canvas");l.id="gl",l.tabIndex=0,a.appendChild(l);let c=document.createElement("div");c.id="ui",a.appendChild(c);let h=new tl({canvas:l,antialias:!1,alpha:!1,depth:!0,stencil:!1,powerPreference:"high-performance",preserveDrawingBuffer:!1}),d="";try{let J=h.getContext(),Dt=J.getExtension("WEBGL_debug_renderer_info");Dt&&(d=String(J.getParameter(Dt.UNMASKED_RENDERER_WEBGL)||""))}catch{}let u=/swiftshader|llvmpipe|software|basic render/i.test(d),f=(s.get("quality")||"").toLowerCase(),p=f==="low"||u&&f!=="high",g=!p,m=g?1:.7,x=()=>Math.min(window.devicePixelRatio||1,g?1.5:1)*m;h.setPixelRatio(x()),h.outputColorSpace=We,h.toneMapping=is,h.toneMappingExposure=1.04,h.shadowMap.enabled=g,h.shadowMap.type=ts;let y=new fr;y.background=new Vt("#05020f");let A=new ui(48,16/9,.1,420);A.position.set(0,4.9,13.2);let b=new cl(y),w=new pl(y),E=ld(),_=new xl,S=new _l(c),L=null,I=null;if(g){let J=new qe(1,1,{type:Je,samples:4});L=new rl(h,J),L.setPixelRatio(x());let Dt=new al(y,A);I=new $s(new Wt(1,1),.52,.55,.78);let wt=new ol;L.addPass(Dt),L.addPass(I),L.addPass(wt)}se=new Ml({scene:y,world:b,fx:w,audio:E,ui:S});let C=!1,R=!1,k=0,N=0;function X(){let J=Math.max(1,window.innerWidth),Dt=Math.max(1,window.innerHeight);h.setPixelRatio(x()),h.setSize(J,Dt,!1),L&&(L.setPixelRatio(h.getPixelRatio()),L.setSize(J,Dt),I&&I.setSize(J,Dt)),A.aspect=J/Dt,A.updateProjectionMatrix();let wt=h.getDrawingBufferSize(new Wt);w.setViewport(wt.y,A.fov)}window.addEventListener("resize",X),X();function z(){C=!C,E.setMuted(C),S.setMuted(C)}function q(){return`${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`}function rt(J={}){let Dt=J.mode==="2p"||J.mode==="1p"||J.mode==="cpu"?J.mode:"1p",wt={home:Number.isInteger(J.home)?J.home:0,away:Number.isInteger(J.away)?J.away:1,mode:Dt,difficulty:J.difficulty||"allstar",seed:J.seed??q(),music:J.music||(Dt==="cpu"?"film":"game"),modeLabel:J.modeLabel||(Dt==="cpu"?"CPU SHOWCASE":Dt==="2p"?"2P VERSUS":"1P VS CPU")};return R=Dt==="cpu",k=0,E.unlock(),se.startMatch(wt),R&&(S.setup.home=wt.home,S.setup.away=wt.away),_.flush(),wt}function $(){R=!1,se.paused=!1,se.enterMenu(),S.openTitle(),E.startMusic("menu"),_.flush()}function et(J,Dt,wt){return rt({mode:"cpu",home:0,away:1,difficulty:"showtime",seed:J??q(),music:Dt||"game",modeLabel:wt||"CPU SHOWCASE"})}S.on("onHover",()=>E.uiMove()),S.on("onClick",J=>{J==="close-howto"||J==="main-menu"||J==="quit-menu"||J==="go-title"?E.uiBack():J!=="toggle-mute"&&E.uiSelect()}),S.on("onSetupChange",J=>{se&&se.phase==="menu"&&!se.paused&&se.previewTeams(J.home,J.away)}),S.on("onTipOff",J=>{rt({home:J.home,away:J.away,mode:J.mode,difficulty:J.difficulty,seed:q(),music:J.mode==="cpu"?"film":"game",modeLabel:J.mode==="cpu"?"CPU SHOWCASE":J.mode==="2p"?"2P VERSUS":"1P VS CPU"})}),S.on("onDemo",()=>et(`demo-${q()}`,"game","CPU SHOWCASE")),S.on("onRematch",()=>{let J=se.config;if(!J){$();return}k++,rt({home:J.home,away:J.away,mode:J.mode,difficulty:J.difficulty==="showtime"?"showtime":J.difficulty,seed:`${J.seed}-r${k}`,music:J.music,modeLabel:J.modeLabel})}),S.on("onNewMatchup",()=>{let J=se.config;if(J){S.setup.home=J.home,S.setup.away=J.away;let Dt=J.mode==="cpu"?"1p":J.mode;(Dt==="1p"||Dt==="2p")&&(S.setup.mode=Dt),J.difficulty!=="showtime"&&["rookie","allstar","legend"].includes(J.difficulty)&&(S.setup.difficulty=J.difficulty)}R=!1,se.paused=!1,se.enterMenu(),S.openSetup(),E.startMusic("menu"),_.flush()}),S.on("onMainMenu",()=>$()),S.on("onResume",()=>{se.paused&&(se.paused=!1,S.hidePause(),_.flush())}),S.on("onQuit",()=>{se.paused=!1,S.hidePause(),$()}),S.on("onMute",z),S.on("onCallout",J=>{if(!J)return;let Dt=J.sound;Dt&&Dt!=="none"&&Nx.has(Dt)&&E.callout(Dt),J.voiceText&&setTimeout(()=>{se&&se.phase!=="menu"&&E.say(J.voiceText)},520)}),S.on("onHowToClosed",()=>{_.flush()}),_.onGesture=()=>{E.unlock()},E.setMuted(C),S.setMuted(C);function Z(){return S.howtoOpen?"title":S.$setup&&!S.$setup.classList.contains("hidden")?"setup":"title"}function Tt(){R||se.paused||(se.paused=!0,S.showPause(),E.uiBack(),_.flush())}function It(){let J=_.global;if(se.phase==="menu"){S.handleGlobal(J,Z());return}if(se.paused){S.handleGlobal(J,"paused");return}if(se.phase==="final"){S.handleGlobal(J,"final");return}J.mute&&z(),!R&&(J.pause||J.back)&&Tt()}i?(document.body.classList.add("film-mode"),e&&(document.documentElement.style.cursor="none"),et(t!==null&&t!==""?t:e?"film-1996":"demo-showcase",e?"film":"game",e?"FILM MODE":"CPU SHOWCASE")):E.startMusic("menu");let K=performance.now(),pt=!1,yt={p1:null,p2:null},Et={frames:0,renderMs:0,fps:0,acc:0};function ct(J){requestAnimationFrame(ct);let Dt=Math.min(.5,Math.max(5e-4,(J-K)/1e3));K=J,_.sample(!!(se.config&&se.config.mode==="2p")),It();let wt={p1:_.p1,p2:_.p2},Jt=0;if(!se.paused){Jt=Dt*n;let Ut=1/30,Re=Math.min(20,Math.max(1,Math.ceil(Jt/Ut))),Ge=Jt/Re;for(let we=0;we<Re;we++)se.update(Ge,we===0?wt:yt);Jt=Math.min(Jt,Ge*Re)}S.update(Dt);let ce=se.paused?Dt:Math.min(.25,Jt);N+=ce,b.update(ce,N,{hype:se.hype,shotClock:se.shotClock,scores:se.phase!=="menu"}),w.update(Math.min(ce,.1),N),A.position.copy(se.camPos),A.lookAt(se.camLook),Math.abs(A.fov-se.camFov)>.001&&(A.fov=se.camFov,A.updateProjectionMatrix()),w.setViewport(h.domElement.height,A.fov);let ee=performance.now();L?L.render(Dt):h.render(y,A),Et.renderMs=Et.renderMs*.85+(performance.now()-ee)*.15,Et.frames++,Et.acc+=Dt,Et.acc>=.5&&(Et.fps=Et.frames/Et.acc,Et.frames=0,Et.acc=0),pt||(pt=!0,o&&(o.classList.add("gone"),setTimeout(()=>{o&&o.parentNode&&o.parentNode.removeChild(o)},450)))}r&&(window.__rimfire={game:se,world:b,fx:w,audio:E,input:_,ui:S,renderer:h,camera:A,composer:L,bloom:I,scene:y,perf:Et,quality:{low:p,usePost:g,softwareGL:u,rendererName:d,renderScale:m},hooks:Cd,startGame:rt,startCpuShowcase:et,goMenu:$,pauseGame:Tt,toggleMute:z,get autoMode(){return R},get muted(){return C}}),requestAnimationFrame(ct)}kx().catch(Fx);
