/* Ręcznie dobrane układy uczą typów przejść. Generator składa gotowe motywy
   trasy w różnej kolejności; nie powiększa jednego, powtarzalnego zygzaka. */
const DownBallLevels=(()=>{
  'use strict';
  const W=420;
  const P=(kind,hazard,extra={})=>({kind,...(hazard?{hazard}:{}),...extra});
  const authored=[
    [P('slide'),P('short')],
    [P('slide','spike')],
    [P('gap'),P('slide','spike', {hazardAt:.72})],
    [P('wall'),P('slide','spike')],
    [P('stair'),P('curve','spike')],
    [P('short','spike'),P('door'),P('slide','strip',{hazardAt:.72})],
    [P('wall','spike'),P('crumble'),P('short')],
    [P('ceiling'),P('curve','spike')],
    [P('booster'),P('slide','spike')],
    [P('stair','spike'),P('door'),P('ceiling'),P('curve')],
    [P('wall'),P('kink','spike'),P('crumble'),P('slide','spike')],
    [P('gap'),P('ceiling'),P('wall'),P('slide','spike')]
  ];
  // Distinct compositions, including same-direction steps, long drops and bounces.
  const motifs=[
    ['alternating',['slide','slide','short']],
    ['cascade',['stair','short','stair']],
    ['long-short',['slide','short','slide','short']],
    ['curved-steps',['curve','stair','curve']],
    ['gap-crossing',['gap','slide','short']],
    ['double-gap',['gap','slide','gap','curve','slide']],
    ['wall-turn',['wall','curve','short']],
    ['double-bounce',['wall','short','wall','slide']],
    ['trapdoor',['door','slide','curve']],
    ['fragile',['crumble','slide','curve','slide']],
    ['low-ceiling',['ceiling','curve','slide']],
    ['spring',['booster','slide','short']],
    ['switchbacks',['kink','wall','kink','slide']],
    ['drop-shaft',['drop','short','slide']],
    ['offset-ledges',['stair','drop','curve','short']],
    ['spring-and-gap',['booster','gap','slide','short']],
    ['door-and-crumble',['door','crumble','slide','short']],
    ['bounce-and-drop',['wall','drop','slide','wall']],
    ['technical',['ceiling','wall','kink','short','slide']],
    ['long-chain',['gap','door','curve','booster','short','slide']],
    ['twin-ceilings',['ceiling','slide','ceiling','short']],
    ['broken-stairs',['stair','crumble','slide','gap','curve','slide']],
    ['freefall-mix',['drop','booster','wall','curve','short']],
    ['precision-chain',['short','kink','slide','short','curve']]
  ];
  const specials={20:['wall','gap','ceiling','slide'],35:['door','drop','wall','crumble','slide'],50:['booster','ceiling','gap','wall','short'],75:['drop','crumble','wall','booster','ceiling','slide'],100:['wall','gap','door','ceiling','crumble','booster','slide']};
  function randomFor(level){
    let seed=(level+0x6D2B79F5)>>>0;
    return ()=>{seed=(seed+0x6D2B79F5)>>>0;let value=seed;value=Math.imul(value^(value>>>15),value|1);value^=value+Math.imul(value^(value>>>7),value|61);return ((value^(value>>>14))>>>0)/4294967296};
  }
  function profile(level){return level<=5?0:level<=12?1:level<=25?2:level<=50?3:level<=100?4:5}
  function generated(level,attempt=0,forced=null){
    const random=randomFor(level*101+attempt*7919),tier=profile(level),pool=tier===2?12:tier===3?18:24;
    // Alternating disjoint motif pools prevent adjacent dominant repeats, including direct access.
    const parity=level%2,slot=(Math.floor(level/2)*5+attempt)%Math.ceil(pool/2);
    const motif=forced||motifs[(slot*2+parity)%pool];
    const kinds=motif[1].slice();
    if(tier>=3&&random()<.38)kinds.push(random()<.5?'short':'curve');
    if(tier>=4&&random()<.24)kinds.push(random()<.5?'wall':'gap');
    return makeSpec(level,kinds,motif[0],attempt,random);
  }
  function makeSpec(level,kinds,name,attempt,random=randomFor(level*101+attempt*7919)){
    const tier=profile(level),pieces=kinds.map(kind=>P(kind,null,{variation:Math.floor(random()*25)-12}));
    const eligible=pieces.filter(p=>['slide','short','curve','kink','wall'].includes(p.kind));
    const fixed=pieces.filter(p=>p.kind==='ceiling').length;
    const min=tier<=2?1:tier===3?2:3;
    
    // Reserve enough ordinary ramps for distinct, required jumps.
    while(eligible.length+fixed<min){const p=P('slide',null,{variation:Math.floor(random()*25)-12});pieces.push(p);eligible.push(p);}
    let marked=0;
    for(const p of eligible){
      if(marked<min-fixed||random()<(.15+tier*.10)){
        p.hazard=tier>=3&&p.kind!=='short'&&random()<.48?'strip':'spike';
        p.hazardAt=p.kind==='short'?.66+random()*.035:pieces.indexOf(p)===0?.40+random()*.10:.62+random()*.08;marked++;
      }
    }
    return {mirror:random()<.5,pieces,motif:name,tier};
  }
  function segment(a,b,ramp){return a.x<b.x?{x1:a.x,y1:a.y,x2:b.x,y2:b.y,ramp}:{x1:b.x,y1:b.y,x2:a.x,y2:a.y,ramp}}
  function build(level,spec){
    const ramps=[],segments=[],hazards=[],walls=[],gaps=[],mechanisms=[];
    let dir=spec.mirror?-1:1,entryX=dir===1?55:365,entryY=170;
    function ramp(highX,highY,lowX,lowY,option={}){
      const index=ramps.length,track={highX,highY,lowX,lowY,dir:Math.sign(lowX-highX),index,kind:option.kind||'slide'};
      ramps.push(track);
      const point=t=>({x:highX+(lowX-highX)*t,y:highY+(lowY-highY)*t});
      if(option.kind==='gap'){
        const half=option.gapWidth/(2*Math.abs(lowX-highX)),before=point(.5-half),after=point(.5+half);
        segments.push(segment(point(0),before,index),segment(after,point(1),index));
        gaps.push({ramp:index,x:point(.5).x,y:point(.5).y,width:option.gapWidth});
      }else if(option.kind==='door'||option.kind==='crumble'){
        const left=option.kind==='door'?.42:.43,right=option.kind==='door'?.61:.66;
        const before=point(left),after=point(right);
        segments.push(segment(point(0),before,index));
        const moving=segment(before,after,index);segments.push(moving);
        segments.push(segment(after,point(1),index));
        mechanisms.push({kind:option.kind,ramp:index,segment:moving,x:(before.x+after.x)/2,y:(before.y+after.y)/2,active:true,triggeredAt:null,openedAt:null});
      }else if(option.kind==='curve'){
        let previous=point(0);
        for(let i=1;i<=8;i++){
          const t=i/8,next={x:highX+(lowX-highX)*t,y:highY+(lowY-highY)*t+15*Math.sin(Math.PI*t)};
          segments.push(segment(previous,next,index));previous=next;
        }
      }else if(option.kind==='kink'){
        const middle={x:point(.52).x,y:highY+12};
        segments.push(segment(point(0),middle,index),segment(middle,point(1),index));
      }else segments.push(segment(point(0),point(1),index));
      return index;
    }
    function onRamp(index,fraction){
      const track=ramps[index],x=track.highX+(track.lowX-track.highX)*fraction;
      const part=segments.find(item=>item.ramp===index&&x>=item.x1-.1&&x<=item.x2+.1);
      const y=part?part.y1+(part.y2-part.y1)*(x-part.x1)/(part.x2-part.x1):track.highY+(track.lowY-track.highY)*fraction;
      return {x,y};
    }
    function addHazard(index,type,fraction=.5){
      const point=onRamp(index,fraction);
      if(type==='ceiling')hazards.push({ramp:index,type:'ceiling',x:point.x,y:point.y-65,width:48,height:18,teeth:4});
      else hazards.push({ramp:index,type,x:point.x,y:point.y,width:type==='strip'?56:34,height:18,teeth:type==='strip'?5:3});
    }
    for(const piece of spec.pieces){
      const variation=piece.variation||0,highX=entryX,highY=entryY;
      let endX,endY,lastRamp;
      if(piece.kind==='drop'){
        endX=dir===1?270:150;endY=highY+43;lastRamp=ramp(highX,highY,endX,endY);if(piece.hazard)addHazard(lastRamp,piece.hazard,.48);
      }else if(piece.kind==='stair'){
        const available=dir===1?320-highX:highX-100;
        const scale=Math.max(.35,Math.min(1,available/260));
        const firstEnd=highX+dir*(122+variation*.3)*scale,firstY=highY+33;
        const first=ramp(highX,highY,firstEnd,firstY);
        const secondStart=firstEnd+dir*43*scale,secondY=firstY+81;
        endX=secondStart+dir*95*scale;endY=secondY+39;
        lastRamp=ramp(secondStart,secondY,endX,endY);
        if(piece.hazard&&scale>.8)addHazard(first,piece.hazard,.72);
      }else if(piece.kind==='wall'){
        const firstEnd=dir===1?298:122,firstY=highY+49;
        ramp(highX,highY,firstEnd,firstY);
        const wallX=dir===1?349:71;
        walls.push({x:wallX,y1:firstY+9,y2:firstY+133,dir});
        const secondStart=wallX-dir*14,secondY=firstY+135;
        endX=dir===1?105:315;endY=secondY+54;
        lastRamp=ramp(secondStart,secondY,endX,endY);
        if(piece.hazard)addHazard(lastRamp,piece.hazard,piece.hazardAt??.5);
      }else{
        const short=piece.kind==='short';
        endX=short?highX+dir*(165+variation*.4):(dir===1?310+variation*.6:110-variation*.6);
        endY=highY+(piece.kind==='kink'?70:piece.kind==='curve'?68:piece.kind==='gap'?48:short?61:54)+variation*.35;
        lastRamp=ramp(highX,highY,endX,endY,{kind:piece.kind,gapWidth:42});
        if(piece.kind==='ceiling'){
          addHazard(lastRamp,'spike',.38);
          addHazard(lastRamp,'ceiling',.78);
        }else if(piece.hazard)addHazard(lastRamp,piece.hazard,piece.hazardAt??(piece.kind==='gap'?.77:piece.kind==='curve'?.38:.52));
        if(piece.kind==='booster'){
          const point=onRamp(lastRamp,.34);
          mechanisms.push({kind:'booster',ramp:lastRamp,x:point.x,y:point.y,used:false});
        }
      }
      const exitDir=ramps[lastRamp].dir;
      entryX=Math.max(22,Math.min(W-22,endX+exitDir*(piece.kind==='drop'?105:75)));
      entryY=endY+(piece.kind==='drop'?165:106)+(piece.variation||0)*.35;
      dir=-exitDir;
    }
    const last=ramps[ramps.length-1],goalCenter=Math.max(52,Math.min(W-52,last.lowX+last.dir*76));
    const goalWidth=profile(level)>=4?100:112;const goal={x:Math.max(10,Math.min(W-goalWidth-10,goalCenter-goalWidth/2)),y:last.lowY+136,width:goalWidth};
    return {number:level,ramps,segments,hazards,walls,gaps,mechanisms,start:{x:ramps[0].highX+ramps[0].dir*24,y:ramps[0].highY-95},goal,worldHeight:goal.y+105,pieces:spec.pieces.map(item=>item.kind),motif:spec.motif||'authored-'+level,tier:profile(level),version:4};
  }
  const cache=new Map();
  function raw(level,attempt=0,forced=null){
    if(level<=12&&!forced){const pieces=authored[level-1].map(p=>({...p,...(attempt?{variation:(attempt%5-2)*4}: {})}));return build(level,{mirror:level%2===0,pieces,motif:'authored-'+level});}
    if(specials[level]&&!forced)return build(level,makeSpec(level,specials[level],'special-'+level,attempt));
    return build(level,generated(level,attempt,forced));
  }
  function get(value){
    const level=Math.max(1,Math.min(1000000,Math.floor(Number(value)||1)));
    if(cache.has(level))return clone(cache.get(level));
    let c,validation,attempt=0;
    for(;attempt<12;attempt++){
      c=raw(level,attempt);validation=DownBallSolver.validate(c,level);
      if(validation.ok)break;
    }
    if(!validation?.ok) {
      // Tested alternative, preserving parity and number of required jumps.
      const kinds=level%2?['wall','slide','short','slide']:['curve','stair','slide','short','slide'];
      for(let j=0;j<12;j++){c=build(level,makeSpec(level,kinds,'fallback-'+level%2,j));validation=DownBallSolver.validate(c,level);if(validation.ok)break;}
      if(!validation?.ok)throw Error('No validated route for level '+level);
    }
    c.validation={...validation,attempts:attempt+1,fallback:attempt===12};
    if(cache.size>=80)cache.delete(cache.keys().next().value);cache.set(level,c);return clone(c);
  }
  function clone(c){
    const segments=c.segments.map(s=>({...s}));return {...c,start:{...c.start},goal:{...c.goal},ramps:c.ramps.map(x=>({...x})),segments,hazards:c.hazards.map(x=>({...x})),walls:c.walls.map(x=>({...x})),gaps:c.gaps.map(x=>({...x})),mechanisms:c.mechanisms.map(m=>({...m,...(m.segment?{segment:segments[c.segments.indexOf(m.segment)]}:{})})),pieces:c.pieces.slice(),validation:c.validation?{...c.validation,inputs:c.validation.inputs.slice()}:undefined};
  }
  function signature(c){return c.pieces.join('/')+'|'+c.ramps.map(r=>Math.round(Math.abs(r.lowX-r.highX)/65)+':'+Math.round((r.lowY-r.highY)/30)).join(',')+'|'+c.hazards.map(h=>h.ramp+':'+h.type).join(',');}
  return {get,raw,clone,profile,motifs,signature,authoredCount:12,authoredNumbers:[...Array.from({length:12},(_,i)=>i+1),...Object.keys(specials).map(Number)]};
})();
if(typeof module!=='undefined')module.exports=DownBallLevels;
