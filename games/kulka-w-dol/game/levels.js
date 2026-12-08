/* Ręcznie dobrane układy uczą typów przejść. Generator składa gotowe motywy
   trasy w różnej kolejności; nie powiększa jednego, powtarzalnego zygzaka. */
const DownBallLevels=(()=>{
  'use strict';
  const W=420;
  const authored=[
    {pieces:[{kind:'slide'},{kind:'short'}]},
    {mirror:true,pieces:[{kind:'stair'},{kind:'curve',hazard:'spike'}]},
    {pieces:[{kind:'gap'},{kind:'short',hazard:'spike'}]},
    {pieces:[{kind:'wall'},{kind:'slide',hazard:'strip'}]},
    {mirror:true,pieces:[{kind:'curve',hazard:'spike'},{kind:'stair'}]},
    {pieces:[{kind:'short',hazard:'spike'},{kind:'door'},{kind:'slide',hazard:'strip',hazardAt:.72}]},
    {mirror:true,pieces:[{kind:'wall',hazard:'spike'},{kind:'crumble'},{kind:'short'}]},
    {pieces:[{kind:'ceiling'},{kind:'curve',hazard:'strip'}]},
    {mirror:true,pieces:[{kind:'gap'},{kind:'wall'},{kind:'booster'},{kind:'short',hazard:'spike'}]},
    {pieces:[{kind:'stair',hazard:'spike'},{kind:'door'},{kind:'ceiling'},{kind:'curve'}]},
    {mirror:true,pieces:[{kind:'kink',hazard:'strip'},{kind:'wall',hazard:'spike'},{kind:'crumble'}]},
    {pieces:[{kind:'gap'},{kind:'ceiling'},{kind:'wall'},{kind:'door'},{kind:'short',hazard:'strip'}]}
  ];
  function randomFor(level){
    let seed=(level+0x6D2B79F5)>>>0;
    return ()=>{seed=(seed+0x6D2B79F5)>>>0;let value=seed;value=Math.imul(value^(value>>>15),value|1);value^=value+Math.imul(value^(value>>>7),value|61);return ((value^(value>>>14))>>>0)/4294967296};
  }
  function generated(level){
    const random=randomFor(level),pick=items=>items[Math.floor(random()*items.length)];
    const block=Math.floor((level-authored.length-1)/6),slot=(level-authored.length-1)%6;
    const order=['gap','door','crumble','wall','booster','ceiling'],shuffle=randomFor(1000+block);
    for(let i=order.length-1;i>0;i--){const j=Math.floor(shuffle()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
    const focus=order[slot];
    const follow={gap:['short','slide','curve'],door:['slide','curve'],crumble:['wall','slide','short'],wall:['curve','stair','slide'],booster:['slide','short','kink'],ceiling:['wall','slide','curve']}[focus];
    const kinds=focus==='ceiling'?[focus,pick(follow)]:[pick(['slide','curve','short','stair','kink']),focus,pick(follow)];
    if(random()<.36)kinds.push(pick(['slide','curve','short']));
    const pieces=kinds.map((kind,index)=>({kind,variation:Math.floor(random()*31)-15,index}));
    let hazardCount=0;
    for(let i=0;i<pieces.length;i++){
      const piece=pieces[i];
      if(['gap','door','crumble','wall','booster','ceiling','stair'].includes(piece.kind))continue;
      if(random()<(i===0?.8:.65)){
        piece.hazard=random()<.3&&piece.kind!=='short'?'strip':'spike';
        piece.hazardAt=piece.kind==='short'?.64+random()*.07:i===0?.4+random()*.15:.62+random()*.08;
        hazardCount++;
      }
    }
    if(!hazardCount&&focus!=='ceiling'){
      const piece=pieces.find(item=>['slide','curve','short','kink'].includes(item.kind));
      if(piece){piece.hazard='spike';piece.hazardAt=piece.kind==='short'?.67:.5}
    }
    return {mirror:random()<.5,pieces};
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
      if(piece.kind==='stair'){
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
        if(piece.hazard)addHazard(lastRamp,piece.hazard,.5);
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
      entryX=Math.max(22,Math.min(W-22,endX+exitDir*75));
      entryY=endY+106;
      dir=-exitDir;
    }
    const last=ramps[ramps.length-1],goalCenter=Math.max(52,Math.min(W-52,last.lowX+last.dir*76));
    const goal={x:goalCenter-52,y:last.lowY+136,width:104};
    return {number:level,ramps,segments,hazards,walls,gaps,mechanisms,start:{x:ramps[0].highX+ramps[0].dir*24,y:ramps[0].highY-95},goal,worldHeight:goal.y+105,pieces:spec.pieces.map(item=>item.kind)};
  }
  function get(value){const level=Math.max(1,Math.floor(Number(value)||1));return build(level,level<=authored.length?authored[level-1]:generated(level))}
  return {get,authoredCount:authored.length};
})();
if(typeof module!=='undefined')module.exports=DownBallLevels;
