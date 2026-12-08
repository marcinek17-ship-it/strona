/* Tests exercise the same RUN/WORLD/PHYSICS/storage modules; no persistent writes. */
OrbitHop.SelfTest=(()=>{
 function run(iterations=150){
   const count=Math.max(1,Math.min(1000,Math.floor(Number(iterations)||150)));
   const results=[];const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
   function test(name,fn){try{const details=fn();results.push({name,pass:true,details});}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
   const signatures=w=>JSON.stringify([w.getPlanets(),w.getCrystals(),w.getBlackHoles()]);
   for(let seed=1;seed<=count;seed++)test('Generator seed '+seed,()=>{
     const mode=Object.keys(MODES)[seed%3],w=WORLD.create(seed,mode);w.ensureAhead(-1300);
     const duplicate=WORLD.create(seed,mode);duplicate.ensureAhead(-1300);
     assert(signatures(w)===signatures(duplicate),'non-deterministic seed '+seed);
     const ps=w.getPlanets();for(let i=1;i<ps.length;i++){
       const p=ps[i];assert(p.route,'missing route seed '+seed+' planet '+p.index);assert(p.radius>=24&&p.radius<=42&&p.y<ps[i-1].y,'invalid planet seed '+seed);
     }
     return {seed,mode,planets:ps.length};
   });
   test('Actual launch and orbit capture',()=>{
     const r=RUN.create('classic',42),p=r.world.getPlanets()[1],a=r.ship.planet,route=PHYSICS.validate(a,p,r.world.getBlackHoles(),0,{angle:r.ship.angle},r.world.getPlanets());
     assert(route,'route');for(let i=0;i<Math.round(route.wait/STEP);i++)r.step();assert(r.launch(),'launch');
     for(let i=0;i<200&&r.ship.state==='FLYING'&&r.phase==='playing';i++)r.step();
     assert(r.ship.planet?.id===p.id&&r.score===1,'capture');
   });
   test('Swept collisions / black hole / asteroid',()=>{
     assert(PHYSICS.segment(-30,0,30,0,0,0,5)!==Infinity,'tunnel');
     let s={x:-25,y:0,vx:640,vy:0,flightTime:0};assert(PHYSICS.fly(s,[],[{x:0,y:0,coreRadius:15,pullRadius:125}],0,.05).dead,'hole');
     const p={id:1,baseX:0,y:0,moveAmp:0,moveFreq:0,movePhase:0,guardPhase:0,guardSpeed:0,hasGuard:true,guardRadius:7.5,orbitRadius:50,orbitDir:1,orbitSpeed:2};
     PHYSICS.place(s,p,0,0);assert(!PHYSICS.orbit(s,0,STEP),'guard');
   });
   test('Crystal collected once by runtime',()=>{const r=RUN.create('classic',1);r.cooldown=0;r.launch();const c={x:r.ship.x,y:r.ship.y,radius:9,collected:false};r.world.getCrystals().push(c);r.step();r.step();assert(c.collected&&r.crystals===1,'crystal');});
   test('Score high-water / skipping / return',()=>{const r=RUN.create('classic',2),p=r.world.getPlanets();r.land(p[4]);r.land(p[2]);r.land(p[4]);assert(r.score===4,'double score');});
   test('Pause and Rush 60s',()=>{const r=RUN.create('rush',3);r.pause();r.step(30);assert(r.time===0&&r.remaining===60,'pause');r.resume();for(let i=0;i<7200;i++)r.step();assert(r.phase==='over'&&r.reason==='time'&&r.remaining===0,'timer');});
   test('Magma and revive',()=>{const r=RUN.create('classic',4,{nextType:'magma'}),p=r.world.getPlanets()[1];assert(p.type==='magma','magma fixture');PHYSICS.place(r.ship,p,0,0);r.lastSafe=p;for(let i=0;i<420;i++)r.step();assert(r.phase==='over'&&p.collapsed,'magma');assert(r.revive()&&!p.collapsed&&r.shield>0,'revive');r.end('crash');assert(!r.revive(),'duplicate');assert(!RUN.create('hardcore',1).revive(),'hardcore');});
   test('Storage migration, validation, isolated records and purchases',()=>{const d=STORAGE.normalize({bestScore:8,crystals:80,unlockedShips:['swift'],selectedShip:'swift'});assert(d.records.classic===8&&d.crystals===80&&d.selectedShip==='swift','migration');STORAGE.score(d,'rush',9);assert(d.records.classic===8&&d.records.rush===9&&d.records.hardcore===0,'records');assert(!STORAGE.select(d,'nebula')&&STORAGE.select(d,'titan')&&d.crystals===45,'purchase');assert(STORAGE.select(d,'titan')&&d.crystals===45,'duplicate purchase');assert(STORAGE.normalize({crystals:-99,selectedShip:'unknown',unlockedShips:7}).selectedShip==='viper','invalid save');});
   test('Debug write isolation',()=>{let before;try{before=localStorage.getItem(CONFIG.storageKey);}catch{return 'localStorage unavailable';}STORAGE.write({crystals:987654321},true);assert(localStorage.getItem(CONFIG.storageKey)===before,'debug changed save');});
   test('Ads inactive without provider',()=>{if(!OrbitHop.debug){assert(!ADS.available()&&!ADS.shouldShowInterstitial(),'ads active');}else return 'provider may be configured in debug';});
   test('Long world cleanup',()=>{const r=RUN.create('hardcore',99);r.jump(150);assert(r.score===150,'jump');const stats=r.world.stats();assert(stats.planets<20&&stats.crystals<20&&stats.holes<20,'unbounded world');return stats;});
   test('600 live transfers from real arrival angles',()=>{
     let transfers=0,repairs=0;
     for(const mode of ['classic','hardcore'])for(let seed=1;seed<=10;seed++){
       const r=RUN.create(mode,seed);
       for(let n=0;n<30;n++){
         const p=r.ship.planet,next=r.world.getPlanets().find(p2=>p2.index===p.index+1);
         const info=mode+' seed '+seed+' planet '+p.index;
         const route=PHYSICS.validate(p,next,r.world.getBlackHoles(),r.time,{angle:r.ship.angle},r.world.getPlanets());
         assert(route,'No route '+info);
         for(let i=0;i<Math.round(route.wait/STEP);i++)r.step();
         assert(r.launch(),'Launch refused '+info);
         for(let i=0;i<200&&r.ship.state==='FLYING'&&r.phase==='playing';i++)r.step();
         assert(r.phase==='playing'&&r.ship.planet?.id===next.id,'Failed transfer '+info);transfers++;
       }
       repairs+=r.world.stats().repairs;
     }
     return {transfers,repairs};
   });
   test('PL / EN key parity',()=>{assert(Object.keys(I18N.pl).every(k=>I18N.en[k])&&Object.keys(I18N.en).every(k=>I18N.pl[k]),'missing translation');});
   const failed=results.filter(r=>!r.pass),report={total:results.length,passed:results.length-failed.length,failed:failed.length,errors:failed,results};
   console.log('OrbitHop SelfTest',report.total,report.passed,report.failed);if(failed.length)console.table(failed);return report;
 }
 return {run};
})();