const DownBallStorage=(()=>{
 const key='down-ball-save-v4',limit=1000000,integer=(v,f=1)=>Number.isSafeInteger(v)?Math.max(1,Math.min(limit,v)):f;
 const known=['jump','spike','gap','wall','door','crumble','ceiling','booster','ice','slow','moving','saw','vanish','lift','ring','portal','pendulum'];
 function normalize(raw,legacy=1,legacySound=true){
   const r=raw&&typeof raw==='object'?raw:{},max=Math.max(integer(r.max),integer(legacy));
   return {version:6,max,record:Number.isSafeInteger(r.record)?Math.max(0,Math.min(limit,r.record)):0,level:Math.min(max,integer(r.level,max)),lang:r.lang==='pl'||r.lang==='en'?r.lang:null,
     sound:typeof r.sound==='boolean'?r.sound:legacySound,seen:known.filter(k=>Array.isArray(r.seen)&&r.seen.includes(k))};
 }
 function load(){let r=null,legacy=1,sound=true;try{legacy=Number(localStorage.getItem('kulka-w-dol-level-v3'))||1;sound=localStorage.getItem('kulka-w-dol-sound-v1')!=='off';try{r=JSON.parse(localStorage.getItem(key));}catch{}}catch{}return normalize(r,legacy,sound);}
 function write(s,debug=false){if(!debug)try{localStorage.setItem(key,JSON.stringify(normalize(s)));}catch{}}
 function complete(s,n){if(Number.isSafeInteger(n)&&n>=1&&n<=s.max){s.max=Math.max(s.max,Math.min(limit,n+1));return true;}return false;}
 function record(s,n){if(Number.isSafeInteger(n)&&n>=0)s.record=Math.max(s.record||0,Math.min(limit,n));return s.record;}
 return {key,limit,normalize,load,write,complete,record,known};
})();