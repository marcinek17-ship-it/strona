/* UI adapter for the same fixed-step simulation used by the solver. */
const DownBall=(()=>{
 'use strict';
 const {W,H,R,STEP}=DownBallPhysics,$=id=>document.getElementById(id);
 const canvas=$('scene'),ctx=canvas.getContext('2d'),panel=$('panel'),overlay=$('overlay');
 const debug=new URLSearchParams(location.search).get('debug')==='1';
 const data=DownBallStorage.load(),save=()=>DownBallStorage.write(data,debug);
 let level=data.level,sim=null,screen=data.lang?'menu':'language',cameraY=0,last=performance.now(),acc=0,particles=[],pending=[],auto=false,stepIndex=0,deathDelay=0,adBusy=false,error='',debugLevel=level,preview=false,hitboxes=false,trajectory=false,roundEnded=false,audioContext=null,mode='campaign',endlessSeed=1,endlessScore=0,newRecord=false;
 let levelPage=Math.floor((level-1)/20);
 const t=k=>DownBallI18n.t(data.lang||'pl',k);
 function make(tag,text,cls,parent=panel){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;parent.append(e);return e;}
 function button(key,fn,parent=panel,cls='',disabled=false){const e=make('button',t(key),cls,parent);e.type='button';e.disabled=disabled;e.addEventListener('click',()=>{if(!adBusy)fn();});return e;}
 function row(parent=panel){return make('div',null,'actions',parent);}
 function title(key){make('h1',t(key));}
 function langChoice(parent=panel){const a=row(parent);for(const [k,name] of [['pl','Polski'],['en','English']]){const e=button(k,()=>{data.lang=k;save();go(screen==='language'?'menu':screen);},a);e.textContent=name;e.setAttribute('aria-pressed',String(data.lang===k));}}
 function sound(parent=panel){const b=button('sound',()=>{data.sound=!data.sound;save();renderScreen();},parent);b.textContent=t('sound')+': '+t(data.sound?'on':'off');b.setAttribute('aria-pressed',String(data.sound));}
 function numberField(value,min,max,onChange,parent=panel,label='choose'){const l=make('label',t(label),'picker',parent),i=make('input',null,'',l);i.type='number';i.min=min;i.max=max;i.step=1;i.value=value;i.inputMode='numeric';i.addEventListener('change',()=>{const v=Math.max(min,Math.min(max,Math.floor(Number(i.value)||min)));i.value=v;onChange(v);});return i;}
 function go(s){screen=s;acc=0;last=performance.now();renderScreen();}
 function selectLevel(n){level=n;data.level=n;save();prepare(n);}
 function prepare(n){try{sim=DownBallPhysics.create(mode==='endless'?DownBallLevels.endless(endlessSeed,endlessScore):DownBallLevels.get(n));cameraY=0;particles=[];stepIndex=0;roundEnded=false;error='';return true;}catch(e){error=t('invalid');return false;}}
 function mechanics(c){const keys=[];if(c.hazards.length||c.mechanisms.some(m=>m.kind==='ring'))keys.push('jump');if(c.hazards.some(h=>['spike','strip'].includes(h.type)))keys.push('spike');if(c.gaps.length)keys.push('gap');if(c.walls.length)keys.push('wall');for(const k of ['door','crumble','booster','vanish','lift','ring','portal'])if(c.mechanisms.some(m=>m.kind===k))keys.push(k);if(c.hazards.some(h=>h.type==='ceiling'))keys.push('ceiling');for(const k of ['ice','slow','moving','saw','pendulum'])if(c.pieces.includes(k))keys.push(k);return keys;}
 function begin(n=level,automated=false){
   mode='campaign';if(!debug&&n>data.max)return;
   level=n;auto=debug&&automated;preview=false;deathDelay=0;
   if(!prepare(n)){go(debug?'debug':'menu');return;}
   if(!debug){data.level=n;save();}
   pending=debug?[]:mechanics(sim.course).filter(k=>!data.seen.includes(k));
   go(pending.length?'tutorial':'playing');
 }
 function startEndless(automated=false){mode='endless';endlessSeed=(Math.floor(Math.random()*4294967295)>>>0)||1;endlessScore=0;newRecord=false;auto=debug&&automated;preview=false;deathDelay=0;if(!prepare(1)){returnMenu();return;}go('playing');}
 function advanceEndless(){endlessScore++;if(endlessScore>data.record){newRecord=true;if(!debug){DownBallStorage.record(data,endlessScore);save();}}if(!prepare(1)){endRound();go('dead');return;}go('playing');}
 function acknowledge(){const k=pending.shift();if(k&&!data.seen.includes(k))data.seen.push(k);save();go(pending.length?'tutorial':'playing');}
 function returnMenu(){mode='campaign';auto=false;preview=false;deathDelay=0;level=debug?Math.min(data.max,data.level):data.level;prepare(level);go('menu');}
 async function nextAttempt(n){if(adBusy)return;if(!debug&&DownBallAds.available()){adBusy=true;go('ad');try{await DownBallAds.show();}finally{adBusy=false;}}if(mode==='endless')startEndless(auto);else begin(n);}
 function renderScreen(){
   const lang=data.lang||'pl';document.documentElement.lang=lang;document.title=t('name');canvas.setAttribute('aria-label',t('canvas'));$('game').setAttribute('aria-label',t('name'));
   $('level-label').textContent=t(mode==='endless'?'score':'level');$('pause').textContent=t('pause');$('pause').setAttribute('aria-label',t('pause'));$('progress').setAttribute('aria-label',t('progress'));
   overlay.hidden=screen==='playing'||screen==='dying'||screen==='preview';$('hud').hidden=screen!=='playing';panel.replaceChildren();panel.className=screen==='menu'?'panel home-menu':screen==='campaign'?'panel campaign-panel':'panel';overlay.className=screen==='menu'?'overlay home-overlay':screen==='campaign'?'overlay campaign-overlay':'overlay';
   debugBar.hidden=screen!=='preview'&&!(debug&&screen==='playing');if(debug){debugBack.textContent=t('debug');debugNormal.textContent=t('normal');}
   if(screen==='playing'||screen==='dying'||screen==='preview'){hud();return;}
   if(screen==='language'){title('chooseLanguage');langChoice();return;}
   if(screen==='menu'){
     const brand=make('div',null,'home-brand');
     const art=make('div',null,'home-art',brand);art.setAttribute('aria-hidden','true');
     make('div',null,'art-ramp ramp-top',art);make('div',null,'art-ramp ramp-bottom',art);make('div',null,'art-trail',art);make('div',null,'art-ball',art);
     make('h1',t('name'),'home-title',brand);
     const actions=make('div',null,'home-buttons');
     const campaign=button('campaign',()=>{mode='campaign';level=data.level;levelPage=Math.floor((level-1)/20);go('campaign');},actions,'home-play');
     const endless=button('endless',()=>startEndless(),actions,'home-endless');
     campaign.setAttribute('aria-label',t('campaign'));endless.setAttribute('aria-label',t('endless'));
     make('span',t('level')+' '+data.level,'home-meta',campaign);
     make('span',t('record')+': '+data.record,'home-meta',endless);
     const footer=make('div',null,'home-footer');button('help',()=>go('help'),footer);button('settings',()=>go('settings'),footer);
     if(debug){const a=row();button('debug',()=>{mode='campaign';debugLevel=level;go('debug');},a);button('auto',()=>startEndless(true),a);}
     if(error)make('p',error);
   }else if(screen==='campaign'){
     const head=make('div',null,'campaign-head');const back=button('back',()=>go('menu'),head,'back-arrow');back.textContent='‹';back.setAttribute('aria-label',t('back'));make('h1',t('campaign'),'',head);
     const current=make('div',null,'campaign-current');make('small',t('level'),'',current);make('strong',level,'',current);
     button('play',()=>begin(level),panel,'primary');
     make('h2',t('choose'),'level-heading');
     const grid=make('div',null,'level-grid');const first=levelPage*20+1;
     for(let n=first;n<first+20&&n<=DownBallStorage.limit;n++){
       const b=button(String(n),()=>{selectLevel(n);renderScreen();},grid,'level-tile'+(n===level?' selected':n<data.max?' completed':''),n>data.max);
       b.setAttribute('aria-label',t('level')+' '+n);b.setAttribute('aria-pressed',String(n===level));
       if(n>data.max)b.setAttribute('aria-label',t('level')+' '+n+' – '+t('locked'));
     }
     const nav=make('div',null,'level-pages');const prev=button('previous',()=>{levelPage--;renderScreen();},nav,'page-arrow',levelPage===0);prev.textContent='‹';prev.setAttribute('aria-label',t('previous'));
     make('span',first+'–'+Math.min(first+19,DownBallStorage.limit),'',nav);
     const next=button('next',()=>{levelPage++;renderScreen();},nav,'page-arrow',(levelPage+1)*20>=data.max);next.textContent='›';next.setAttribute('aria-label',t('next'));
     numberField(level,1,data.max,n=>{selectLevel(n);levelPage=Math.floor((n-1)/20);renderScreen();},panel,'level');
     if(error)make('p',error);
   }else if(screen==='settings'){
     title('settings');make('p',t('language'));langChoice();sound(row());button('back',()=>go('menu'),row());
   }else if(screen==='help'){
     title('help');const list=make('ul',null,'help-list');for(const k of DownBallStorage.known)make('li',t(k),'',list);button('back',()=>go('menu'),row());
   }else if(screen==='tutorial'){
     title('tutorial');make('p',t(pending[0]));button('gotIt',acknowledge,panel,'primary');button('menu',returnMenu,row());
   }else if(screen==='paused'){
     title('pause');button('resume',()=>go('playing'),panel,'primary');button('retry',()=>mode==='endless'?startEndless(auto):begin(level,auto),row());button('menu',returnMenu,row());if(debug)button('debug',()=>{mode='campaign';debugLevel=level;go('debug');},row());
   }else if(screen==='dead'||screen==='won'){
     title(screen);if(mode==='endless'){make('p',t('score')+': '+endlessScore);make('p',t('record')+': '+Math.max(data.record,endlessScore));if(newRecord)make('p',t('newRecord'));}else make('p',t('level')+' '+level);if(screen==='dead')make('p',t(sim.reason||'out'));
     button(screen==='won'?'next':'retry',()=>nextAttempt(screen==='won'?Math.min(DownBallStorage.limit,level+1):level),panel,'primary',screen==='won'&&level===DownBallStorage.limit);
     const a=row();if(screen==='won')button('repeat',()=>nextAttempt(level),a);button('menu',returnMenu,a);if(debug)button('debug',()=>{debugLevel=level;go('debug');},a);
   }else if(screen==='ad'){title('ad');}
   else if(screen==='debug'){
     title('debug');const input=numberField(debugLevel,1,DownBallStorage.limit,n=>debugLevel=n,panel,'level');
     const read=()=>debugLevel=Math.max(1,Math.min(DownBallStorage.limit,Math.floor(Number(input.value)||1)));
     const a=row();button('previous',()=>{read();debugLevel=Math.max(1,debugLevel-1);debugLoad();},a);button('next',()=>{read();debugLevel=Math.min(DownBallStorage.limit,debugLevel+1);debugLoad();},a);button('load',()=>{read();debugLoad();},a);
     const l=make('label',t('authored'),'debug-field'),select=make('select',null,'',l);for(const n of DownBallLevels.authoredNumbers){const o=make('option',n,'',select);o.value=n;}select.value=DownBallLevels.authoredNumbers.includes(debugLevel)?debugLevel:1;select.addEventListener('change',()=>{debugLevel=Number(select.value);debugLoad();});
     for(const [k,get,set] of [['hitboxes',()=>hitboxes,v=>hitboxes=v],['trajectory',()=>trajectory,v=>trajectory=v]]){const l=make('label',t(k),'debug-field'),i=make('input',null,'',l);i.type='checkbox';i.checked=get();i.addEventListener('change',()=>set(i.checked));}
     if(sim){const c=sim.course;make('pre',JSON.stringify({level:c.number,version:c.version,motif:c.motif,pieces:c.pieces,tier:c.tier,length:Math.round(c.goal.y),ramps:c.ramps.length,hazards:c.hazards.length,validation:{...c.validation,inputs:undefined}},null,1),'debug-info');}
     if(error)make('p',error);
     button('normal',()=>begin(read()),panel,'primary');const b=row();button('preview',()=>{read();if(prepare(debugLevel)){level=debugLevel;preview=true;go('preview');}},b);button('auto',()=>begin(read(),true),b);button('back',returnMenu,row());
   }
 }
 function debugLoad(){level=debugLevel;prepare(level);renderScreen();}
 function hud(){if(!sim)return;const rings=sim.course.mechanisms.filter(m=>m.kind==='ring');ringHud.hidden=!rings.length;ringHud.textContent='○ '+rings.filter(m=>m.used).length+'/'+rings.length;ringHud.setAttribute('aria-label',t('rings')+' '+rings.filter(m=>m.used).length+'/'+rings.length);$('level-number').textContent=mode==='endless'?endlessScore:level;$('progress-fill').style.width=Math.max(0,Math.min(100,(sim.ball.y-sim.course.start.y)/(sim.course.goal.y-sim.course.start.y)*100))+'%';}
 function beep(e){
   if(!data.sound)return;const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
   try{audioContext??=new Audio();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
     const now=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain();
     osc.type='triangle';osc.frequency.setValueAtTime(e.from,now);osc.frequency.exponentialRampToValueAtTime(e.to,now+e.duration);
     gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(e.volume,now+.015);gain.gain.exponentialRampToValueAtTime(.0001,now+e.duration);
     osc.connect(gain);gain.connect(audioContext.destination);osc.start(now);osc.stop(now+e.duration+.01);osc.onended=()=>{osc.disconnect();gain.disconnect();};
   }catch{}
 }
 function burst(x,y,color,n=8){for(let i=0;i<n&&particles.length<100;i++){const a=Math.random()*Math.PI*2,v=30+Math.random()*110;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,size:1.6+Math.random()*2.5,color,life:.45,max:.45});}}
 function events(){
   for(const e of sim.events.splice(0)){
     const b=sim.ball;
     if(e.type==='sound')beep(e);
     else if(e.type==='jump'||e.type==='land')burst(b.x,b.y+R,'#e1eadc',e.type==='jump'?6:4);
     else if(e.type==='wall'||e.type==='booster')burst(b.x,b.y,'#95edc9',9);
     else if(e.type==='door'||e.type==='crumble')burst(e.x,e.y,'#efca8b',10);
     else if(e.type==='ring')burst(e.x,e.y,'#ffd77e',18);
     else if(e.type==='portal'){cameraY=Math.max(0,Math.min(Math.max(0,sim.course.worldHeight-H),b.y-225));burst(e.x,e.y,'#b3a5ff',20);}
     else if(e.type==='finish'){burst(b.x,b.y,'#9bffc4',22);beep({from:620,to:940,duration:.2,volume:.08});}
     else if(e.type==='dead'){burst(b.x,b.y,'#ffb769',24);beep({from:320,to:130,duration:.26,volume:.09});endRound();deathDelay=.48;go('dying');}
     else if(e.type==='won'){if(mode==='endless'){advanceEndless();return;}if(!debug){DownBallStorage.complete(data,level);data.level= Math.min(data.max,level+1);save();}endRound();go('won');}
   }
 }
 function endRound(){if(!roundEnded){roundEnded=true;if(!debug)DownBallAds.end();}}
 function jump(){if(screen==='playing'&&!auto&&sim.state==='playing')sim.jump();}
 function pause(){if(screen==='playing'){go('paused');}}
 function frame(now){
   const dt=Math.max(0,Math.min(.10,(now-last)/1000||0));last=now;
   if(screen==='playing'&&sim){acc+=dt;while(acc>=STEP&&screen==='playing'){acc-=STEP;if(auto&&sim.course.validation.inputs.includes(stepIndex))sim.jump();sim.step();stepIndex++;events();}hud();}
   if(screen==='dying'){deathDelay-=dt;if(deathDelay<=0)go('dead');}
   if(sim&&(screen==='playing'||screen==='dying')){
     const target=Math.max(0,Math.min(Math.max(0,sim.course.worldHeight-H),sim.ball.y-225+Math.max(0,sim.ball.vy)*.10));
     cameraY+=(target-cameraY)*Math.min(1,dt*10);
     for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=120*dt;p.life-=dt;}particles=particles.filter(p=>p.life>0);
   }
   if(sim)DownBallRenderer.render(ctx,sim,cameraY,particles,{finish:t('finish'),preview,hitboxes:debug&&hitboxes,trajectory:debug&&trajectory});
   requestAnimationFrame(frame);
 }
 const ringHud=make('div','','ring-hud',$('hud'));
 const debugBar=make('div',null,'debug-bar',$('game')),debugBack=button('debug',()=>{mode='campaign';preview=false;debugLevel=level;go('debug');},debugBar),debugNormal=button('normal',()=>begin(level),debugBar);
 $('pause').addEventListener('click',pause);canvas.addEventListener('pointerdown',e=>{if(screen==='playing'){e.preventDefault();jump();}});
 window.addEventListener('keydown',e=>{if(e.repeat)return;if(e.code==='Escape'){if(screen==='playing')pause();else if(screen==='paused')go('playing');return;}if(screen==='playing'&&['Space','ArrowUp'].includes(e.code)&&!['INPUT','SELECT','BUTTON'].includes(e.target?.tagName)){e.preventDefault();jump();}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();last=performance.now();});window.addEventListener('blur',pause);
 prepare(level);renderScreen();requestAnimationFrame(frame);
 return {debug,Ads:DownBallAds,inspect:()=>debug?{sim,screen,level,data,stepIndex,mode,endlessScore,endlessSeed}:null};
})();