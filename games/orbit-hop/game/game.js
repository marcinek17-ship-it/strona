/* UI and rendering adapter around RUN. */
const OrbitHop=(()=>{
 const $=id=>document.getElementById(id),canvas=$('gameCanvas'),ctx=canvas.getContext('2d'),panel=$('panel');
 const debug=new URLSearchParams(location.search).get('debug')==='1';
 let data=STORAGE.load(),run=null,screen='menu',fromSettings='menu',w=1,h=1,dpr=1,last=performance.now(),acc=0,visualTime=0;
 let particles=[],trail=[],deathLeft=0,hint=0,notice='',roundCounted=false,adBusy=false,debugOptions={seed:1,index:0,nextType:'',hole:false,asteroid:false,crystal:false,immortal:false,hitboxes:false,trajectory:false};
 const camera={x:0,y:-100,zoom:1};
 const t=k=>I18N.t(data.lang,k),write=()=>STORAGE.write(data,debug);
 const skin=()=>SHIPS.find(s=>s.id===data.selectedShip)||SHIPS[0];
 const seed=()=>Math.floor(Math.random()*4294967296);
 AUDIO.setMuted(data.muted);
 function element(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
 function add(tag,text,cls,parent=panel){const e=element(tag,text,cls);parent.append(e);return e;}
 function btn(key,fn,parent=panel,cls='',disabled=false){const e=add('button',t(key),cls,parent);e.type='button';e.disabled=disabled;e.addEventListener('click',()=>{if(adBusy)return;AUDIO.unlock();fn();});return e;}
 function actions(){return add('div',null,'actions');}
 function stats(values){const el=add('div',null,'stats');for(const [key,value] of values){const item=add('div',null,'',el);add('small',t(key),'',item);add('b',value,key==='crystals'||key==='earned'?'gold':'',item);}return el;}
 function translate(){document.documentElement.lang=data.lang;document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));canvas.setAttribute('aria-label',t('canvas'));}
 function modeButtons(parent){const group=add('div',null,'modes',parent);for(const m of Object.keys(MODES)){const b=btn(m,()=>{data.mode=m;write();renderScreen();},group,data.mode===m?'chosen':'');b.setAttribute('aria-pressed',String(data.mode===m));}}
 function soundButton(parent){btn('sound',()=>{data.muted=!data.muted;AUDIO.setMuted(data.muted);write();renderScreen();},parent).textContent=t('sound')+': '+t(data.muted?'off':'on');}
 function renderScreen(){
   translate();panel.replaceChildren();panel.className='panel screen-'+screen;$('screen').classList.toggle('hidden',screen==='playing'||screen==='dying');$('hud').classList.toggle('hidden',screen!=='playing');
   if(screen!=='playing')$('hint').classList.add('hidden');
   $('debugStats').classList.toggle('hidden',!debug||screen!=='playing');
   if(screen==='playing'||screen==='dying'){if(screen==='playing')hud();return;}
   if(screen==='menu'){
     const top=add('div',null,'menu-top');
     const brand=add('div',null,'brand',top);add('div',t('tag'),'tag',brand);add('h1','ORBIT HOP','',brand);
     const balance=add('div',null,'balance',top);add('small',t('crystals'),'',balance);add('b','◆ '+data.crystals,'gold',balance);
     const hero=add('div',null,'menu-hero');
     const shipPreview=add('canvas',null,'hero-ship',hero);shipPreview.width=220;shipPreview.height=115;shipPreview.setAttribute('aria-label',skin().name);RENDERER.preview(shipPreview.getContext('2d'),skin(),220,115);
     const heroInfo=add('div',null,'hero-info',hero);add('small',t('ship'),'',heroInfo);add('strong',skin().name,'',heroInfo);add('small',t('best')+' · '+t(data.mode),'hero-best',heroInfo);add('b',data.records[data.mode],'',heroInfo);
     add('h2',t('chooseMode'),'section-label');
     const modes=add('div',null,'mode-cards');
     const symbols={classic:'∞',rush:'◷',hardcore:'✦'};
     for(const m of Object.keys(MODES)){
       const b=btn(m,()=>{data.mode=m;write();renderScreen();},modes,'mode-card '+(m===data.mode?'chosen':''));
       b.textContent='';b.setAttribute('aria-label',t(m));b.setAttribute('aria-pressed',String(m===data.mode));
       const symbol=add('span',symbols[m],'mode-symbol mode-'+m,b);symbol.setAttribute('aria-hidden','true');
       add('strong',t(m),'',b);add('small',t(m+'Short'),'',b);
     }
     add('p',t(data.mode+'Desc'),'sub mode-description');
     btn('play',()=>start(),panel,'primary play-main');const a=actions();a.className='actions menu-nav';btn('hangar',()=>go('hangar'),a);btn('settings',()=>{fromSettings='menu';go('settings');},a);btn('help',()=>go('help'),a);
     if(debug)btn('debug',()=>go('debug'),actions());
   }else if(screen==='hangar'){
     const header=add('div',null,'hangar-header');const title=add('div',null,'',header);add('div',t('fleet'),'tag',title);add('h2',t('hangar'),'',title);const balance=add('div',null,'balance',header);add('small',t('crystals'),'',balance);add('b','◆ '+data.crystals,'gold',balance);add('p',t('cosmetic'),'sub');
     const grid=add('div',null,'hangar');
     for(const s of SHIPS){
       const own=data.unlockedShips.includes(s.id),selected=s.id===data.selectedShip,card=add('article',null,'ship-card'+(selected?' chosen':''),grid);
       const preview=add('canvas',null,'',card);preview.width=180;preview.height=96;preview.setAttribute('aria-label',s.name);RENDERER.preview(preview.getContext('2d'),s,180,96);
       const info=add('div',null,'ship-info',card);add('strong',s.name,'',info);add('small',selected?t('selected'):own?t('owned'):t('locked'),selected?'selected-label':'',info);add('div','◆ '+s.cost,'ship-price gold',card);
       btn(selected?'selected':own?'choose':'buy',()=>{if(STORAGE.select(data,s.id)){write();AUDIO.playCrystal();renderScreen();}},card,'',selected||(!own&&data.crystals<s.cost));
       if(!own&&data.crystals<s.cost)add('small',t('notEnough'),'',card);
     }
     btn('back',()=>go('menu'),actions());
   }else if(screen==='settings'){
     add('h2',t('settings'));const a=add('div',null,'settings');soundButton(a);
     const label=add('label',t('language'),'',a),select=add('select',null,'',label);
     for(const [id,name] of [['pl','Polski'],['en','English']]){const opt=add('option',name,'',select);opt.value=id;}select.value=data.lang;
     select.onchange=()=>{data.lang=select.value;write();renderScreen();};
     btn('back',()=>go(fromSettings),actions());
   }else if(screen==='help'){
     add('h2',t('help'));add('p',t('helpText'),'sub');const list=add('ul',null,'help-list');
     for(const k of ['normal','magma','moving','guarded','boost','reverse','hole','asteroid','collect','classicDesc','rushDesc','hardcoreDesc'])add('li',t(k),'',list);
     btn('back',()=>go('menu'),actions());
   }else if(screen==='paused'){
     add('h2',t('pause'));btn('resume',()=>{run.resume();AUDIO.resumeAfterAd();go('playing');},panel,'primary');
     const a=actions();btn('restart',()=>start(run.mode),a);btn('settings',()=>{fromSettings='paused';go('settings');},a);btn('menu',()=>leave(),a);if(debug)btn('debug',()=>go('debug'),actions());
   }else if(screen==='over'){
     add('div',t(run.mode),'tag');add('h2',t(run.reason==='time'?'timeout':'end'));
     if(run.newRecord)add('p',t('record'),'record');
     stats([['score',run.score],['best',data.records[run.mode]],['earned',run.crystals]]);
     if(notice)add('p',t(notice),'sub');
     if(run.rules.revive&&run.revives===0&&ADS.available())btn('revive',()=>reward(),panel,'');
     btn('restart',()=>nextRun(),panel,'primary');btn('menu',()=>leave(),actions());
   }else if(screen==='debug'){renderDebug();}
 }
 function go(s){screen=s;acc=0;renderScreen();}
 function start(mode=data.mode){
   if(run&&run.phase!=='over'&&screen!=='menu'&&screen!=='debug')finalizeRound();
   data.mode=mode;write();notice='';roundCounted=false;
   run=RUN.create(mode,debug?debugOptions.seed:seed(),debug?{nextType:debugOptions.nextType,hole:debugOptions.hole,asteroid:debugOptions.asteroid,crystal:debugOptions.crystal}:{});
   if(debug){run.immortal=debugOptions.immortal;run.jump(debugOptions.index);run.events.length=0;}
   particles=[];trail=[];deathLeft=0;camera.x=0;camera.y=run.ship.y-worldHeight()*.16;camera.zoom=baseZoom();hint=data.seenHelp?0:5;data.seenHelp=true;write();
   AUDIO.resumeAfterAd();go('playing');
 }
 function finalizeRound(){if(run?.phase==='over'&&!roundCounted){roundCounted=true;if(!debug)ADS.recordRoundEnd();}}
 function leave(){if(run)finalizeRound();AUDIO.resumeAfterAd();run=null;notice='';go('menu');}
 async function nextRun(){
   finalizeRound();
   if(!debug&&ADS.shouldShowInterstitial()){adBusy=true;$('adOverlay').classList.remove('hidden');try{await ADS.showInterstitial();}finally{adBusy=false;$('adOverlay').classList.add('hidden');}}
   start(run.mode);
 }
 async function reward(){
   const current=run;adBusy=true;$('adOverlay').classList.remove('hidden');
   let ok=false;try{ok=await ADS.showRewarded();}finally{adBusy=false;$('adOverlay').classList.add('hidden');}
   if(ok&&run===current&&run.revive()){notice='';trail=[];particles=[];deathLeft=0;go('playing');}else{notice='adFail';renderScreen();}
 }
 function pause(){if(screen!=='playing')return;run.pause();AUDIO.suspendForAd();go('paused');}
 function hud(){if(!run)return;if(debug)$('debugStats').textContent=JSON.stringify({...run.world.stats(),index:run.lastSafe?.index,time:Number(run.time.toFixed(2)),ship:run.ship.state,x:Math.round(run.ship.x),y:Math.round(run.ship.y)},null,1);$('scoreDisplay').textContent=run.score;$('bestScoreDisplay').textContent=data.records[run.mode];$('crystalsDisplay').textContent=data.crystals;
   const timer=$('timer');timer.classList.toggle('hidden',!run.rules.time);timer.classList.toggle('urgent',run.remaining<=10);timer.textContent=t('time')+' '+Math.ceil(run.remaining)+'s';
 }
 function burst(x,y,color,n=12){for(let i=0;i<n&&particles.length<150;i++){const a=Math.random()*6.283,v=60+Math.random()*150;particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,size:1.5+Math.random()*2.5,color,life:.45,maxLife:.45});}}
 function crashAnimation(reason){
   if(reason==='time'){go('over');return;}
   const s=run.ship,color=skin().color;
   AUDIO.playCrash();trail=[];particles=[];
   // Short visible breakup: metallic shards, sparks and a fading shockwave.
   for(let i=0;i<12;i++){
     const a=s.heading+i*Math.PI*2/12+(Math.random()-.5)*.4,v=45+Math.random()*115;
     particles.push({kind:'shard',x:s.x,y:s.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,size:2.5+Math.random()*3.5,
       color:i%3===0?'#eff7ff':color,angle:a,spin:(Math.random()-.5)*12,life:.72,maxLife:.72});
   }
   for(let i=0;i<24;i++){
     const a=Math.random()*Math.PI*2,v=55+Math.random()*150;
     particles.push({kind:'spark',x:s.x,y:s.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,size:1.2+Math.random()*2,
       color:i%2?'#ffcb83':'#ff776e',life:.38+Math.random()*.24,maxLife:.62});
   }
   particles.push({kind:'wave',x:s.x,y:s.y,vx:0,vy:0,size:36,color:'#ffe3ae',life:.35,maxLife:.35});
   if(reason==='magma'&&run.lastSafe){burst(run.lastSafe.x,run.lastSafe.y,'#ffad72',30);burst(run.lastSafe.x,run.lastSafe.y,'#ff5949',20);}
   deathLeft=.75;go('dying');
 }
 function events(){
   for(const e of run.events.splice(0)){
     if(e.type==='launch'){AUDIO.playLaunch();burst(e.x,e.y,skin().color,9);}
     if(e.type==='land'){if(run.score>data.records[run.mode]){run.newRecord=true;STORAGE.score(data,run.mode,run.score);write();}AUDIO.playLand(run.score);burst(e.x,e.y,'#b8eaff');trail=[];}
     if(e.type==='crystal'){data.crystals++;write();AUDIO.playCrystal();burst(e.x,e.y,'#ffd166');}
     if(e.type==='revive'){AUDIO.playLand();burst(e.x,e.y,'#a4f5ff',20);}
     if(e.type==='end')crashAnimation(e.reason);
   }
 }
 function baseZoom(){return Math.min(1,w/(CONFIG.maxHorizontalOut*2+24),h/650);}
 function worldHeight(){return h/baseZoom();}
 function resize(){w=Math.max(1,window.innerWidth);h=Math.max(1,window.innerHeight);dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);camera.x=0;camera.zoom=baseZoom();}
 function action(){if(screen==='playing'&&!adBusy){AUDIO.unlock();if(run.launch())hint=0;events();}}
 function frame(now){
   const dt=Math.max(0,Math.min(.25,(now-last)/1000));last=now;
   if(screen==='playing'&&!adBusy){
     acc+=dt;while(acc>=STEP&&screen==='playing'){acc-=STEP;run.step();events();}
     hud();hint=Math.max(0,hint-dt);$('hint').classList.toggle('hidden',hint<=0);
   }
   if(screen==='playing'||screen==='dying'||screen==='over'||screen==='menu'){
     visualTime+=dt;
     for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.kind==='shard'){p.angle+=p.spin*dt;p.vx*=Math.exp(-2*dt);p.vy*=Math.exp(-2*dt);}}particles=particles.filter(p=>p.life>0);
     if(run&&screen==='dying'){
       camera.y+=(run.ship.y-camera.y)*Math.min(1,dt*9);
       deathLeft=Math.max(0,deathLeft-dt);
       if(deathLeft<=0)go('over');
     }
     if(run&&screen==='playing'){
       const s=run.ship,orbit=s.state==='ORBIT',targetY=orbit?s.planet.y-worldHeight()*.16:s.y+s.vy*.14-worldHeight()*.1;
       camera.x=0;camera.y+=(targetY-camera.y)*Math.min(1,dt*7);camera.zoom=baseZoom();
       if(!orbit){trail.push({x:s.x,y:s.y});if(trail.length>18)trail.shift();}
     }
   }
   ctx.setTransform(dpr,0,0,dpr,0,0);
   const r=run||demo;
   if(!run){camera.x=0;camera.y=-worldHeight()*.16;camera.zoom=baseZoom();PHYSICS.place(demo.ship,demo.lastSafe,visualTime*.8,0);}
   RENDERER.render(ctx,w,h,camera,{planets:r.world.getPlanets(),blackHoles:r.world.getBlackHoles(),crystals:r.world.getCrystals()},r.ship,skin(),trail,particles,r.score,r.shield,run?run.time:visualTime,r.rules.guide,debug?debugOptions:{});
   requestAnimationFrame(frame);
 }
 function renderDebug(){
   add('h2',t('debug'));modeButtons(panel);const f=add('div',null,'settings');
   function field(key,prop,type,values){const l=add('label',t(key),'',f),input=add(type==='select'?'select':'input',null,'',l);
     if(type==='select'){for(const [v,k] of values){const opt=add('option',t(k),'',input);opt.value=v;}input.value=debugOptions[prop];}
     else{input.type=type;if(type==='checkbox')input.checked=debugOptions[prop];else{input.value=debugOptions[prop];input.min=0;input.max=prop==='index'?10000:4294967295;}}
     input.onchange=()=>debugOptions[prop]=type==='checkbox'?input.checked:type==='number'?Math.max(0,Number(input.value)||0):input.value;
   }
   field('seed','seed','number');field('index','index','number');field('next','nextType','select',[['','random'],...['normal','magma','moving','guarded','boost','reverse'].map(k=>[k,k+'Name'])]);
   for(const [k,p] of [['forceHole','hole'],['forceAsteroid','asteroid'],['forceCrystal','crystal'],['immortal','immortal'],['hitboxes','hitboxes'],['trajectory','trajectory']])field(k,p,'checkbox');
   const l=add('label',t('ship'),'',f),s=add('select',null,'',l);for(const ship of SHIPS){const o=add('option',ship.name,'',s);o.value=ship.id;}s.value=data.selectedShip;s.onchange=()=>{data.selectedShip=s.value;};
   add('pre',JSON.stringify(run?.world.stats()||{},null,2),'debug-info');
   btn('apply',()=>start(),panel,'primary');const a=actions();
   btn('testRevive',()=>{data.mode='classic';start();run.end('crash');events();run.revive();particles=[];deathLeft=0;go('playing');},a);
   btn('testAd',()=>{ADS.setProvider({rewarded:async()=>true,interstitial:async()=>true});data.mode='classic';start();run.end('crash');events();},a);
   btn('back',()=>go(run?.phase==='paused'?'paused':'menu'),actions());
 }
 const demo=RUN.create('classic',123);
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();action();});
 window.addEventListener('keydown',e=>{if(e.repeat)return;if(e.code==='Escape'&&screen==='playing'){pause();return;}if(screen==='playing'&&(e.code==='Space'||e.code==='ArrowUp')&&!['BUTTON','INPUT','SELECT'].includes(document.activeElement?.tagName)){e.preventDefault();action();}});
 $('pauseBtn').onclick=pause;document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('blur',pause);window.addEventListener('resize',resize);
 resize();renderScreen();requestAnimationFrame(frame);
 return {debug,ADS,inspect:()=>debug?{run,data,screen,options:debugOptions}:null};
})();