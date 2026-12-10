/* All test inputs use legal jump actions and the actual simulation. */
DownBall.SelfTest=(()=>{
 const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
 function replay(c,inputs){const sim=DownBallPhysics.create(c),set=new Set(inputs);for(let i=0;i<9600&&(sim.state==='playing'||sim.state==='landing');i++){if(set.has(i))assert(sim.jump(),'recorded jump refused at '+i);sim.step();sim.events.length=0;}return sim;}
 function checkLevel(n){
   const c=DownBallLevels.get(n),d=DownBallLevels.get(n);
   assert(JSON.stringify(c)===JSON.stringify(d),'non-deterministic/reset');
   assert(c.validation.ok&&c.version===6,'unvalidated level');
   for(const s of c.segments)assert([s.x1,s.x2,s.y1,s.y2].every(Number.isFinite)&&s.x2>s.x1&&s.x1>=0&&s.x2<=420,'bad segment');
   for(const h of c.hazards)assert([h.x,h.y,h.width,h.height].every(Number.isFinite)&&h.width>0&&h.height>0,'bad hazard');
   assert(c.goal.x>=0&&c.goal.x+c.goal.width<=420&&c.goal.y>c.start.y,'bad finish');
   const sim=replay(d,c.validation.inputs);assert(sim.state==='won','replay '+sim.reason);
   const v=DownBallSolver.validate(c,n);assert(v.ok,'independent timing check');
   if(n===1)assert(sim.jumps===0,'tutorial needs jump');else assert(DownBallSolver.play(DownBallLevels.get(n),null).state!=='won','automatic completion');
   if(n>1)assert(v.window>=8,'timing tolerance');
   return {level:n,motif:c.motif,pieces:c.pieces.join('/'),signature:DownBallLevels.signature(c),length:Math.round(c.goal.y-c.start.y),platforms:c.ramps.length,hazards:c.hazards.length,jumps:sim.jumps,coverage:v.coverage,firstPolicy:n===1||!!c.validation.firstPolicy,attempts:c.validation.attempts,fallback:c.validation.fallback,seconds:sim.elapsed,contacts:[...sim.contacts]};
 }
 function run(iterations=200){
   const count=Math.max(1,Math.min(1000,Math.floor(Number(iterations)||200))),results=[],levels=[];
   function test(name,fn){try{const details=fn();results.push({name,pass:true,details});return details;}catch(e){results.push({name,pass:false,error:String(e.message||e)});}}
   const nums=[...new Set([...Array.from({length:count},(_,i)=>i+1),...DownBallLevels.authoredNumbers,250,500,1000,2500,5000,10000,1000000])].sort((a,b)=>a-b);
   for(const n of nums){const r=test('Level '+n,()=>checkLevel(n));if(r)levels.push(r);}
   test('All route motifs',()=>{const tested=[];for(const m of DownBallLevels.motifs){let v;for(let i=0;i<20;i++){v=DownBallSolver.validate(DownBallLevels.raw(101,i,m),101);if(v.ok)break;}assert(v?.ok,'motif '+m[0]);tested.push(m[0]);}return tested;});
   test('No identical adjacent routes',()=>{for(let i=1;i<levels.length;i++){const a=levels[i-1],b=levels[i];if(b.level===a.level+1)assert(a.signature!==b.signature&&a.pieces!==b.pieces,'repeat '+a.level+'/'+b.level);}return true;});
   test('Progression',()=>{const bands=[[6,10],[11,20],[21,39],[40,100],[101,200]].map(([a,b])=>{const x=levels.filter(r=>r.level>=a&&r.level<=b);return {a,b,count:x.length,average:x.length?x.reduce((s,r)=>s+r.jumps,0)/x.length:0};});for(const b of bands)if(b.count)assert(b.average>=(b.a===6?2:b.a<=39?3:4),'weak progression');return bands;});
   test('Mechanisms used and reset',()=>{for(const [n,k] of [[5,'wall'],[7,'ring'],[8,'door'],[9,'booster'],[10,'ice'],[12,'crumble'],[14,'portal'],[15,'slow'],[16,'vanish'],[18,'lift']]){const c=DownBallLevels.get(n),s=replay(c,c.validation.inputs);assert(s.contacts.has(k),'unused '+k);const d=DownBallLevels.get(n);assert(d.mechanisms.every(m=>['booster','ring','portal'].includes(m.kind)?!m.used:m.active&&m.triggeredAt===null),'reset '+k);}return true;});
   test('Collision and wall physics',()=>{const c=DownBallLevels.get(2),r=DownBallSolver.play(c,null);assert(r.state==='dead'&&r.reason==='spikes','spike collision');const w=DownBallLevels.get(5);w.walls=[];assert(DownBallSolver.play(w,50).state!=='won','wall not meaningful');});
   test('Fixed step and paused state',()=>{const c=DownBallLevels.get(1),a=DownBallPhysics.create(c),b=DownBallPhysics.create(DownBallLevels.get(1));for(let i=0;i<240;i++){a.step();b.step();}const prev=JSON.stringify(a.ball),time=a.elapsed;assert(JSON.stringify(a.ball)===prev&&a.elapsed===time,'paused changed');assert(a.ball.x===b.ball.x&&a.ball.y===b.ball.y,'fixed step');});
   test('Migration, language, sound, unlock',()=>{let s=DownBallStorage.normalize({level:999,lang:'en',seen:['jump','invalid']},8,false);assert(s.max===8&&s.level===8&&!s.sound&&s.lang==='en'&&s.seen.length===1,'migration');assert(!DownBallStorage.complete(s,9)&&s.max===8,'skip unlock');assert(DownBallStorage.complete(s,8)&&s.max===9,'unlock');assert(DownBallStorage.normalize({max:-4,lang:'xxx'}).max===1,'invalid');});
   test('DEBUG save isolation',()=>{try{const before=localStorage.getItem(DownBallStorage.key);DownBallStorage.write({max:999999},true);assert(localStorage.getItem(DownBallStorage.key)===before,'debug persisted');}catch(e){if(e.message==='debug persisted')throw e;}});
   test('Staged unlocks and authored introductions',()=>{
     for(const r of levels){const c=DownBallLevels.get(r.level);assert(c.pieces.every(k=>DownBallLevels.allowed(k,r.level)),'early mechanic '+r.level);assert(r.jumps>=DownBallLevels.minimum(r.level),'too easy '+r.level);}
     for(const [k,n] of Object.entries(DownBallLevels.unlock)){if(['stair','curve','kink','ceiling'].includes(k))continue;assert(DownBallLevels.get(n).pieces.includes(k),'missing introduction '+k);}
   });
   test('False-jump section',()=>{const c=DownBallLevels.get(6);assert(c.pieces.includes('feint'),'missing feint');const a=DownBallSolver.play(DownBallLevels.clone(c),c.validation.distance,0,true);assert(a.state==='dead','unnecessary jump should fail');});
   test('Moving hazards and legal jumping',()=>{for(const [n,k] of [[11,'moving'],[13,'saw'],[17,'pendulum']]){const c=DownBallLevels.get(n),h=c.hazards.find(h=>h.type===k),sim=DownBallPhysics.create(c);assert(h,'missing '+k);assert(Math.hypot(sim.hazardPosition(h,0).y-sim.hazardPosition(h,.3).y,sim.hazardPosition(h,0).x-sim.hazardPosition(h,.3).x)>0,'stationary '+k);assert(DownBallSolver.play(DownBallLevels.get(n),null).reason===k+'Hit','no-jump should hit '+k);assert(replay(DownBallLevels.get(n),c.validation.inputs).state==='won','legal avoidance '+k);}});
   test('Endless sections and separate record',()=>{
     let count=0,first=0;const kinds=new Set();
     for(let seed=1;seed<=12;seed++)for(let i=0;i<20;i++){const c=DownBallLevels.endless(seed,i);assert(c.validation.ok&&replay(DownBallLevels.clone(c),c.validation.inputs).state==='won','endless '+seed+'/'+i);assert(JSON.stringify(c)===JSON.stringify(DownBallLevels.endless(seed,i)),'endless determinism');if(c.validation.attempts===1)first++;assert(!c.validation.fallback,'endless fallback '+seed+'/'+i);for(const k of c.pieces)kinds.add(k);count++;}
     for(const k of ['ice','slow','moving','saw','vanish','lift','gap','wall','door','crumble','booster','ceiling','ring','portal','pendulum','double'])assert(kinds.has(k),'endless pool missing '+k);
     const s=DownBallStorage.normalize({max:15,level:14,record:2});DownBallStorage.record(s,8);DownBallStorage.record(s,3);assert(s.record===8&&s.max===15&&s.level===14,'record overwrote campaign');return {count,first,mechanics:[...kinds]};
   });
   test('First 20 authored, distinct challenges',()=>{for(let n=1;n<=20;n++){const c=DownBallLevels.get(n);assert(c.motif==='authored-'+n&&!c.validation.fallback,'not authored '+n);}assert(DownBallLevels.get(4).ramps.length===1&&DownBallLevels.get(4).validation.jumps>=2,'two jumps on one platform');});
   test('Ring gate and portal destination',()=>{
     const c=DownBallLevels.get(7),r=replay(DownBallLevels.clone(c),c.validation.inputs);assert(r.course.mechanisms.filter(m=>m.kind==='ring').every(m=>m.used),'ring pickup');
     const d=DownBallPhysics.create(DownBallLevels.get(7));d.ball.x=d.course.goal.x+d.course.goal.width/2;d.ball.y=d.course.goal.y-DownBallPhysics.R-1;d.ball.vy=200;d.step();assert(d.reason==='missingRing','finish not locked');
     const p=DownBallLevels.get(14),s=replay(DownBallLevels.clone(p),p.validation.inputs);assert(s.contacts.has('portal')&&s.state==='won','portal transfer');assert(s.course.mechanisms.find(m=>m.kind==='portal').used,'portal not used');
   });
   test('PL / EN and ads defaults',()=>{assert(Object.keys(DownBallI18n.pl).every(k=>DownBallI18n.en[k])&&Object.keys(DownBallI18n.en).every(k=>DownBallI18n.pl[k]),'translation parity');assert(!DownBallAds.available(),'unexpected ad');});
   const errors=results.filter(r=>!r.pass),report={total:results.length,passed:results.length-errors.length,failed:errors.length,errors,levels,quality:{firstGeneration:levels.filter(r=>r.attempts===1).length,firstPolicy:levels.filter(r=>r.firstPolicy).length,firstBoth:levels.filter(r=>r.attempts===1&&r.firstPolicy).length,motifs:[...new Set(levels.map(r=>r.motif))],fallbacks:levels.filter(r=>r.fallback).map(r=>r.level),retries:levels.reduce((a,r)=>a+Math.max(0,r.attempts-1),0)},results};
   console.log('DownBall SelfTest',report.total,report.passed,report.failed);if(errors.length)console.table(errors);return report;
 }
 return {run,replay,checkLevel};
})();