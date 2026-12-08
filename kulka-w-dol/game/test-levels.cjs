const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Levels=require('./levels.js');

const source=fs.readFileSync(require.resolve('./game.js'),'utf8').replace(
  'text();requestAnimationFrame(frame);',
  'globalThis.inspect=()=>({state,ball:{...ball},course,elapsed});globalThis.testJump=jump;text();requestAnimationFrame(frame);'
);

function run(level,removeHazards=false,assist=true,removeWalls=false,details=false){
  const elements=new Map();
  function element(id){
    if(!elements.has(id))elements.set(id,{
      textContent:'',hidden:false,classList:{toggle(){}},
      setAttribute(){},addEventListener(){},closest(){return null}
    });
    return elements.get(id);
  }
  const gradient=()=>({addColorStop(){}});
  const canvasContext=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{
    get(target,key){return target[key]||(()=>{})}
  });
  element('scene').getContext=()=>canvasContext;
  const context={
    DownBallLevels:{get(n){const data=Levels.get(n);if(removeHazards)data.hazards=[];if(removeWalls)data.walls=[];return data}},
    document:{getElementById:element,documentElement:{},addEventListener(){}},
    window:{addEventListener(){}},
    localStorage:{getItem(key){return key==='kulka-w-dol-level-v3'?String(level):null},setItem(){}},
    performance:{now(){return context.time}},requestAnimationFrame(callback){context.next=callback},
    time:0,console
  };
  vm.runInNewContext(source,context);
  context.testJump(); // start przez spację
  let landingFrame=null;
  for(let frame=1;frame<=1800;frame++){
    const snapshot=context.inspect();
    if(snapshot.state==='landing'&&landingFrame===null)landingFrame=frame;
    if(snapshot.state!=='playing'&&snapshot.state!=='landing'){
      if(snapshot.state==='dead'&&assist)console.log('FAILED',level,frame,snapshot.ball,snapshot.course.pieces,snapshot.course.hazards);
      return details?{state:snapshot.state,landingFrames:landingFrame===null?0:frame-landingFrame,mechanisms:snapshot.course.mechanisms}:snapshot.state;
    }
    const {ball,course}=snapshot;
    if(assist&&snapshot.state==='playing'&&ball.support){
      const direction=course.ramps[ball.support.ramp].dir;
      const ahead=[...course.hazards.filter(h=>h.ramp===ball.support.ramp&&h.type!=='ceiling'),...course.gaps.filter(g=>g.ramp===ball.support.ramp),...course.mechanisms.filter(m=>m.ramp===ball.support.ramp&&(m.kind==='crumble'||m.kind==='door'))]
        .map(h=>(h.x-ball.x)*direction).filter(distance=>distance>0);
      if(ahead.length){const nearest=Math.min(...ahead);if(nearest>48&&nearest<53)context.testJump()}
    }
    context.time=frame*1000/60;
    context.next(context.time);
  }
  const snapshot=context.inspect();
  return details?{state:snapshot.state,landingFrames:0,mechanisms:snapshot.course.mechanisms}:snapshot.state;
}

assert.equal(run(1,true,false),'won','Trasa bez przeszkód musi prowadzić do mety');
assert.equal(run(1,false,false),'won','Pierwszy poziom uczy ruchu bez skakania');
assert.equal(run(2,false,false),'dead','Przeszkoda na drugim poziomie musi wymagać skoku');
assert.equal(run(3,true,false),'won','Przez dziurę można spaść na dalszą część toru');
assert.equal(run(4,true,false),'won','Ściana powinna prowadzić kulkę dalej');
assert.equal(run(4,true,false,true),'dead','Bez ściany kulka powinna wypaść z trasy');
assert(run(6,true,false,false,true).mechanisms.some(item=>item.kind==='door'&&!item.active),'Otwierana podłoga musi się otworzyć');
assert(run(7,true,false,false,true).mechanisms.some(item=>item.kind==='crumble'&&!item.active),'Kruchy odcinek musi pęknąć');
assert(run(9,true,false,false,true).mechanisms.some(item=>item.kind==='booster'&&item.used),'Odbijacz musi zadziałać');
assert(run(1,false,false,false,true).landingFrames>=55,'Wynik pojawia się po około sekundzie w mecie');
const authored=Array.from({length:12},(_,i)=>Levels.get(i+1));
assert.equal(new Set(authored.map(course=>JSON.stringify(course.segments))).size,12,'Ręczne poziomy muszą mieć różne trasy');
assert(authored.some(course=>course.walls.length>0),'Trasy muszą zawierać ściany');
assert(authored.some(course=>course.gaps.length>0),'Trasy muszą zawierać dziury');
const generated=Array.from({length:38},(_,i)=>Levels.get(i+13));
assert(generated.some((course,i)=>i>0&&course.goal.y<generated[i-1].goal.y),'Generator może mieszać długości tras');
for(let level=1;level<=200;level++){
  assert.equal(run(level),'won',`Poziom ${level} powinien dać się ukończyć prostymi skokami`);
}
console.log('12 ręcznych tras i poziomy 1–200: ukończone w symulacji');
