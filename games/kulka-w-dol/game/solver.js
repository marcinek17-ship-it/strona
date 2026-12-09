const DownBallSolver=(()=>{
 function play(course,distance=50,offset=0){const sim=DownBallPhysics.create(course);const inputs=[];let last=-999;for(let i=0;i<9600&&(sim.state==='playing'||sim.state==='landing');i++){
  const b=sim.ball;if(distance!==null&&sim.state==='playing'&&b.support){const dir=course.ramps[b.support.ramp].dir;
    const ahead=course.hazards.filter(h=>h.ramp===b.support.ramp&&h.type!=='ceiling').map(h=>(h.x-b.x)*dir).filter(d=>d>0);
    if(ahead.length&&Math.min(...ahead)<=distance+offset&&Math.min(...ahead)>=20&&i-last>30){if(sim.jump()){last=i;inputs.push(i);}}
  }sim.step();sim.events.length=0;
 }return {state:sim.state,jumps:sim.jumps,inputs,elapsed:sim.elapsed,visited:sim.visited.size,reason:sim.reason,contacts:[...sim.contacts],mechanisms:course.mechanisms.map(m=>({kind:m.kind,used:m.used,active:m.active}))};}
 function validate(course,level){
 const copy=()=>DownBallLevels.clone(course);
 const none=play(copy(),null);
 const minimum=level===1?0:level<=25?1:level<=50?2:3;
 if(level===1)return {ok:none.state==='won',jumps:0,inputs:[],seconds:none.elapsed,coverage:none.visited/course.ramps.length,window:0};
 if(none.state==='won')return {ok:false,reason:'automatic'};
 for(const d of [50,54,46,58,42,62]){
   const a=play(copy(),d),b=play(copy(),d,-4),c=play(copy(),d,4);
   if([a,b,c].every(r=>r.state==='won'&&r.jumps>=minimum&&r.visited>=Math.ceil(course.ramps.length*.65))){
      return {ok:true,jumps:a.jumps,inputs:a.inputs,seconds:a.elapsed,coverage:a.visited/course.ramps.length,window:8,distance:d,contacts:a.contacts};
   }
 }
 return {ok:false,reason:'timing or quality'};
}
return {play,validate};})();