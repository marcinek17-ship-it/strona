const DownBallSolver=(()=>{
 function play(course,distance=50,offset=0,trap=false){const sim=DownBallPhysics.create(course);const inputs=[];let last=-999;for(let i=0;i<9600&&(sim.state==='playing'||sim.state==='landing');i++){
  const b=sim.ball;if(distance!==null&&sim.state==='playing'&&b.support){const dir=course.ramps[b.support.ramp].dir;
    const targets=[...course.hazards.filter(h=>h.ramp===b.support.ramp&&h.type!=='ceiling'),...course.mechanisms.filter(m=>m.kind==='ring'&&!m.used&&m.ramp===b.support.ramp)];
    const ahead=targets.map(h=>(h.x-b.x)*dir-(b.support.speed? (b.support.speed-145)*.20:0)).filter(d=>d>0);
    if(trap&&course.ramps[b.support.ramp].kind==='feint'&&course.hazards.some(h=>h.ramp===b.support.ramp&&h.type==='ceiling'&&(h.x-b.x)*dir>25&&(h.x-b.x)*dir<43)&&i-last>30){if(sim.jump()){last=i;inputs.push(i);}}
    else if(ahead.length&&Math.min(...ahead)<=distance+offset&&Math.min(...ahead)>=20&&i-last>30){if(sim.jump()){last=i;inputs.push(i);}}
  }sim.step();sim.events.length=0;
 }return {state:sim.state,jumps:sim.jumps,inputs,elapsed:sim.elapsed,visited:sim.visited.size,reason:sim.reason,contacts:[...sim.contacts],mechanisms:course.mechanisms.map(m=>({kind:m.kind,used:m.used,active:m.active}))};}
 function validate(course,level){
 const copy=()=>DownBallLevels.clone(course);
 const none=play(copy(),null);
 const minimum=DownBallLevels.minimum(level);
 if(level===1)return {ok:none.state==='won',jumps:0,inputs:[],seconds:none.elapsed,coverage:none.visited/course.ramps.length,window:0};
 if(none.state==='won')return {ok:false,reason:'automatic'};
 for(const d of [50,54,46,58,42,62,38,66]){
   const a=play(copy(),d),b=play(copy(),d,-4),c=play(copy(),d,4);
   if([a,b,c].every(r=>r.state==='won'&&r.jumps>=minimum&&r.visited>=Math.ceil(course.ramps.length*.75))&&(!course.pieces.includes('feint')||play(copy(),d,0,true).state==='dead')){
      return {ok:true,jumps:a.jumps,inputs:a.inputs,seconds:a.elapsed,coverage:a.visited/course.ramps.length,window:8,distance:d,contacts:a.contacts,firstPolicy:d===50};
   }
 }
 return {ok:false,reason:'timing or quality'};
}
return {play,validate};})();