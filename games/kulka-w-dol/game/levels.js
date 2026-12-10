/* Ręcznie dobrane układy uczą typów przejść. Generator składa gotowe motywy
   trasy w różnej kolejności; nie powiększa jednego, powtarzalnego zygzaka. */
const DownBallLevels=(()=>{
  'use strict';
  const W=420;
  const P=(kind,hazard,extra={})=>({kind,...(hazard?{hazard}:{}),...extra});
  const unlock={gap:3,wall:5,stair:21,curve:21,kink:21,ceiling:6,feint:6,ring:7,door:8,booster:9,ice:10,moving:11,crumble:12,saw:13,portal:14,slow:15,vanish:16,pendulum:17,lift:18,double:4};
  const S=(kind='slide',at=.68)=>P(kind,'spike',{hazardAt:at});
  const authored={
    1:[P('slide'),P('short')],
    2:[P('slide','spike')],
    3:[P('gap'),S('slide',.72)],
    4:[P('double')],
    5:[P('wall','spike'),S()],
    6:[P('feint'),S('slide',.72),S('short')],
    7:[P('ring'),S('short')],
    8:[S('short'),P('door'),S('slide',.72)],
    9:[P('booster'),S('slide',.68),P('wall','spike')],
    10:[P('ice','spike'),P('ring'),P('wall','spike')],
    11:[P('moving'),P('drop'),S('slide',.72)],
    12:[P('wall','spike'),P('crumble'),S('slide',.72)],
    13:[P('saw'),P('feint'),S('slide',.72),S('short')],
    14:[P('portal'),P('ring'),S('slide',.72),P('wall','spike')],
    15:[P('slow','spike'),P('double'),P('door'),S('slide',.72)],
    16:[P('vanish'),S('slide',.72),P('ring'),S('short')],
    17:[P('pendulum'),P('wall','spike'),P('ring'),S('slide',.72)],
    18:[P('lift'),S('slide',.72),P('moving'),P('ring')],
    19:[P('ring'),P('portal'),P('saw'),P('feint'),S('slide',.72)],
    20:[P('double'),P('booster'),P('pendulum'),P('ring'),P('wall','spike')],
    24:[P('stair'),P('ring'),P('curve','spike',{hazardAt:.68}),S('slide',.72)],
    29:[P('ceiling'),P('portal'),P('moving'),S('short'),S('slide',.72)],
    32:[P('feint'),P('ring'),P('wall','spike'),S()],
    45:[P('ice','spike'),P('ring'),P('portal'),P('wall','spike'),S()],
    55:[P('slow','spike'),P('pendulum'),S(),P('wall','spike'),S('short')],
    60:[P('moving'),P('ring'),P('wall','spike'),S('short')],
    70:[P('saw'),P('portal'),P('ring'),P('wall','spike'),S('short')],
    85:[P('vanish'),S('slide',.72),P('ring'),P('wall','spike'),S('short')],
    100:[P('lift'),S('slide',.72),P('pendulum'),P('ring'),S('short')]
  };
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
    ['precision-chain',['short','kink','slide','short','curve']],
    ['short-pair',['short','slide']],['long-pair',['slide','slide']],['offset-pair',['short','short','slide']],['long-drop',['drop','slide','short']],['zig-short',['slide','short','short']],['calm-drop',['short','drop','slide']],
    ['ice-run',['ice','slide','wall','short']],['slow-run',['slow','slide','wall','short']],['moving-gate',['moving','slide','short','wall']],['saw-chain',['saw','slide','wall','short']],['blink',['vanish','slide','wall','short','slide']],['elevator',['lift','slide','wall','short','slide']],['mixed-speed',['ice','slow','slide','wall','short']],['timed-mix',['moving','saw','slide','wall','short']],['timed-floor',['vanish','lift','slide','wall','short','slide']],['false-jump',['slide','feint','wall','slide','short']],['low-passage',['feint','slide','short','wall','slide']],
    ['ring-route',['ring','wall','ring','short']],['portal-route',['portal','ring','moving','short']],['swing-route',['pendulum','portal','ring','slide']],['double-trouble',['double','ring','saw','short']],['air-trial',['ring','pendulum','feint','ring','short']],['warp-trial',['portal','vanish','double','ring','slide']],['short-air',['ring','moving','short']],['mixed-air',['ice','portal','pendulum','ring','short']],['quick-twin',['double','short']],['boost-ring',['booster','ring','wall']],['portal-double',['portal','double','short']],['pendulum-trap',['pendulum','feint','wall','short']]
  ];
  const specials={35:['portal','ring','crumble','slide','wall','short'],50:['booster','ice','gap','wall','pendulum','short'],75:['saw','crumble','wall','moving','ceiling','ring','slide'],90:['vanish','portal','wall','slow','ring','slide']};
  function randomFor(level){
    let seed=(level+0x6D2B79F5)>>>0;
    return ()=>{seed=(seed+0x6D2B79F5)>>>0;let value=seed;value=Math.imul(value^(value>>>15),value|1);value^=value+Math.imul(value^(value>>>7),value|61);return ((value^(value>>>14))>>>0)/4294967296};
  }
  function profile(level){return level<=4?0:level<=12?1:level<=25?2:level<=50?3:level<=100?4:5}
  function minimum(level){return level===1?0:level<=3?1:level<=8?2:level<=19?2:level<=39?3:4;}
  function allowed(kind,level){return !unlock[kind]||level>=unlock[kind];}
  function generated(level,attempt=0,forced=null,seed=0){
    const random=randomFor(level*101+attempt*7919+seed*3571),tier=profile(level),parity=level%2;
    const pool=motifs.filter((m,i)=>i%2===parity&&m[1].every(k=>allowed(k,level)));
    const motif=forced||pool[(Math.floor(randomFor(level*65537+seed*3571)()*pool.length)+attempt)%pool.length];
    const kinds=motif[1].slice();
    if(level<=4&&kinds.length>3)kinds.length=3;
    if(level>=14&&!['long-pair','short-pair'].includes(motif[0])&&random()<.25)kinds.push('short');
    return makeSpec(level,kinds,motif[0],attempt,random);
  }
  function makeSpec(level,kinds,name,attempt,random=randomFor(level*101+attempt*7919)){
    const tier=profile(level),pieces=kinds.map(kind=>P(kind,null,{variation:Math.floor(random()*25)-12}));
    const eligible=pieces.filter(p=>['slide','short','curve','kink','wall','ice','slow'].includes(p.kind));
    const fixed=pieces.reduce((n,p)=>n+(['ceiling','moving','saw','ring','pendulum'].includes(p.kind)?1:p.kind==='double'?2:0),0),min=minimum(level);
    while(eligible.length+fixed<min){const p=P('slide',null,{variation:Math.floor(random()*25)-12});pieces.push(p);eligible.push(p);}
    let marked=0;
    for(const p of eligible){
      if(marked<min-fixed||random()<(.15+tier*.10)){
        p.hazard=tier>=2&&p.kind!=='short'&&p.kind!=='slow'&&random()<.40?'strip':'spike';
        p.hazardAt=p.kind==='ice'||p.kind==='slow'?.50:p.kind==='short'?.66+random()*.035:pieces.indexOf(p)===0?.40+random()*.10:.62+random()*.08;marked++;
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
      }else if(['door','crumble','vanish','lift','ice','slow'].includes(option.kind)){
        const speed=['ice','slow'].includes(option.kind),left=speed?.20:option.kind==='door'?.42:.43,right=speed?.80:option.kind==='door'?.61:.66;
        const before=point(left),after=point(right);
        segments.push(segment(point(0),before,index));
        const moving=segment(before,after,index);segments.push(moving);
        segments.push(segment(after,point(1),index));
        if(speed)moving.speed=option.kind==='ice'?180:115;else mechanisms.push({kind:option.kind,ramp:index,segment:moving,x:(before.x+after.x)/2,y:(before.y+after.y)/2,active:true,triggeredAt:null,openedAt:null,baseY1:moving.y1,baseY2:moving.y2,phase:0});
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
      if(piece.kind==='portal'){
        const firstEnd=highX+dir*Math.min(125,dir===1?310-highX:highX-110),firstY=highY+36;
        const a=ramp(highX,highY,firstEnd,firstY,{kind:'portal'});
        const outDir=-dir,outX=outDir===1?45:375,outY=firstY+205;
        endX=outDir===1?310:110;endY=outY+57;
        lastRamp=ramp(outX,outY,endX,endY,{kind:'portal'});
        mechanisms.push({kind:'portal',ramp:a,x:firstEnd-dir*14,y:firstY-4,exitRamp:lastRamp,exitX:outX+outDir*25,exitY:outY+6,used:false});
      }else if(piece.kind==='drop'){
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
        if(piece.kind==='ring'){
          const pt=onRamp(lastRamp,.52);mechanisms.push({kind:'ring',ramp:lastRamp,x:pt.x,y:pt.y-74,radius:14,used:false});
        }else if(piece.kind==='double'){addHazard(lastRamp,'spike',.30);addHazard(lastRamp,'spike',.80);}
        else if(piece.kind==='pendulum'){
          const pt=onRamp(lastRamp,.52);hazards.push({ramp:lastRamp,type:'pendulum',x:pt.x,y:pt.y-8,width:24,height:24,radius:12,amplitude:19,phase:0,anchorY:pt.y-105});
        }else if(piece.kind==='moving'||piece.kind==='saw'){
          const point=onRamp(lastRamp,.52);hazards.push({ramp:lastRamp,type:piece.kind,x:point.x,y:point.y-9,width:22,height:20,radius:10,amplitude:piece.kind==='moving'?9:5,phase:0});
        }else if(piece.kind==='feint'){addHazard(lastRamp,'ceiling',.58);}
        else if(piece.kind==='ceiling'){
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
    const goalWidth=profile(level)>=4?100+(level%3)*6:112;const goal={x:Math.max(10,Math.min(W-goalWidth-10,goalCenter-goalWidth/2)),y:last.lowY+136,width:goalWidth};
    return {number:level,ramps,segments,hazards,walls,gaps,mechanisms,start:{x:ramps[0].highX+ramps[0].dir*24,y:ramps[0].highY-95},goal,worldHeight:goal.y+105,pieces:spec.pieces.map(item=>item.kind),motif:spec.motif||'authored-'+level,tier:profile(level),version:6};
  }
  const cache=new Map();
  function raw(level,attempt=0,forced=null,seed=0){
    if(authored[level]&&!forced&&!seed){const pieces=authored[level].map(p=>({...p,...(attempt?{variation:(attempt%7-3)*4}: {})}));return build(level,{mirror:level%2===0,pieces,motif:'authored-'+level});}
    if(specials[level]&&!forced&&!seed)return build(level,makeSpec(level,specials[level],'special-'+level,attempt));
    return build(level,generated(level,attempt,forced,seed));
  }
  function get(value,seed=0){
    const level=Math.max(1,Math.min(1000000,Math.floor(Number(value)||1))),key=level+':'+seed;
    if(cache.has(key))return clone(cache.get(key));
    let c,validation,attempt=0;
    for(;attempt<16;attempt++){
      c=raw(level,attempt,null,seed);validation=DownBallSolver.validate(c,level);
      if(validation.ok)break;
    }
    if(!validation?.ok) {
      const kinds=level%2?['slide','short','slide','short','slide']:['short','slide','short','slide','short','slide'];
      for(let j=0;j<16;j++){c=build(level,makeSpec(level,kinds,'fallback-'+level%2,j));validation=DownBallSolver.validate(c,level);if(validation.ok)break;}
      if(!validation?.ok)throw Error('No validated route for level '+level);
    }
    c.validation={...validation,attempts:attempt+1,fallback:attempt===16};
    if(cache.size>=80)cache.delete(cache.keys().next().value);cache.set(key,c);return clone(c);
  }
  function endless(seed,index){return get(101+((seed>>>0)%10000)*2+index,Math.max(1,seed>>>0));}
  function clone(c){
    const segments=c.segments.map(s=>({...s}));return {...c,start:{...c.start},goal:{...c.goal},ramps:c.ramps.map(x=>({...x})),segments,hazards:c.hazards.map(x=>({...x})),walls:c.walls.map(x=>({...x})),gaps:c.gaps.map(x=>({...x})),mechanisms:c.mechanisms.map(m=>({...m,...(m.segment?{segment:segments[c.segments.indexOf(m.segment)]}:{})})),pieces:c.pieces.slice(),validation:c.validation?{...c.validation,inputs:c.validation.inputs.slice()}:undefined};
  }
  function signature(c){return c.pieces.join('/')+'|'+c.ramps.map(r=>Math.round(Math.abs(r.lowX-r.highX)/65)+':'+Math.round((r.lowY-r.highY)/30)).join(',')+'|'+c.hazards.map(h=>h.ramp+':'+h.type).join(',');}
  return {get,raw,clone,profile,minimum,unlock,allowed,endless,motifs,signature,authoredCount:Object.keys(authored).length,authoredNumbers:[...Object.keys(authored).map(Number),...Object.keys(specials).map(Number)].sort((a,b)=>a-b)};
})();
if(typeof module!=='undefined')module.exports=DownBallLevels;
