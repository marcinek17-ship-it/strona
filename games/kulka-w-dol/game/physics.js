/* Shared simulation, no DOM or persistence. */
const DownBallPhysics=(()=>{
 const W=420,H=760,R=13,ROLL_SPEED=145,GRAVITY=1050,JUMP=-400,STEP=1/120;
 function create(course){
 let state='playing',elapsed=0,lastSupport=-10,landingElapsed=0,reason='',jumpCount=0,rotation=0,events=[],visited=new Set(),contacts=new Set();
 const ball={x:course.start.x,y:course.start.y,vx:0,vy:0,support:null};
 const triangles=new Map(course.hazards.filter(h=>!['moving','saw','pendulum'].includes(h.type)).map(h=>[h,spikeTriangles(h)]));
 function hazardPosition(h,time=elapsed){if(h.type==='pendulum'){const a=Math.sin(time*2.7+(h.phase||0))*.20,len=h.y-h.anchorY;return {x:h.x+Math.sin(a)*len,y:h.anchorY+Math.cos(a)*len};}return {x:h.x,y:h.y+Math.sin(time*3+(h.phase||0))*(h.amplitude||0)};}
 function speed(segment){return segment?.speed||ROLL_SPEED;}
 function beep(from,to,duration,volume){events.push({type:'sound',from,to,duration,volume});}
 function lose(why){state='dead';reason=why;events.push({type:'dead'});}
 function win(){state='won';events.push({type:'won'});}
 function jump(){if(state!=='playing')return false;if(!ball.support&&elapsed-lastSupport>.08){return false;}ball.vy=JUMP;ball.support=null;lastSupport=-10;jumpCount++;beep(540,800,.1,.05);events.push({type:'jump'});return true;}
  function surface(segment,x){return segment.y1+(segment.y2-segment.y1)*(x-segment.x1)/(segment.x2-segment.x1)}
  function spikeTriangles(hazard){
    if(['moving','saw','pendulum'].includes(hazard.type))return [];
    const segment=course.segments.find(item=>item.ramp===hazard.ramp&&hazard.x>=item.x1-.1&&hazard.x<=item.x2+.1);
    const angle=hazard.type==='ceiling'||!segment?0:Math.atan2(segment.y2-segment.y1,segment.x2-segment.x1);
    const cosine=Math.cos(angle),sine=Math.sin(angle),step=hazard.width/hazard.teeth;
    const transform=(x,y)=>({x:hazard.x+x*cosine-y*sine,y:hazard.y+x*sine+y*cosine});
    const triangles=[];
    for(let i=0;i<hazard.teeth;i++){
      const left=-hazard.width/2+i*step,tip=hazard.type==='ceiling'?hazard.height:-hazard.height;
      triangles.push([transform(left,0),transform(left+step/2,tip),transform(left+step,0)]);
    }
    return triangles;
  }
  function lineDistanceSquared(point,a,b){
    const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy)));
    return (point.x-a.x-t*dx)**2+(point.y-a.y-t*dy)**2;
  }
  function circleTriangle(triangle){
    const point={x:ball.x,y:ball.y},[a,b,c]=triangle;
    const cross=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
    const signs=[cross(a,b,point),cross(b,c,point),cross(c,a,point)];
    if(signs.every(value=>value>=0)||signs.every(value=>value<=0))return true;
    return lineDistanceSquared(point,a,b)<R*R||lineDistanceSquared(point,b,c)<R*R||lineDistanceSquared(point,c,a)<R*R;
  }
  function segmentActive(segment){return !course.mechanisms.some(item=>item.segment===segment&&!item.active)}
  function updateMechanisms(){
    for(const item of course.mechanisms){
      if(item.kind==='ring'){
        if(!item.used&&Math.hypot(ball.x-item.x,ball.y-item.y)<R+item.radius){item.used=true;contacts.add('ring');events.push({type:'ring',x:item.x,y:item.y});beep(680,980,.12,.06);}
        continue;
      }
      if(item.kind==='portal'){
        if(!item.used&&ball.support?.ramp===item.ramp&&Math.abs(ball.x-item.x)<R+5){
          const exit=course.segments.find(s=>s.ramp===item.exitRamp&&item.exitX>=s.x1&&item.exitX<=s.x2);
          if(exit){item.used=true;contacts.add('portal');ball.x=item.exitX;ball.y=surface(exit,item.exitX)-R;ball.support=exit;ball.vx=course.ramps[exit.ramp].dir*speed(exit);ball.vy=0;lastSupport=elapsed;visited.add(exit.ramp);events.push({type:'portal',x:ball.x,y:ball.y});beep(310,820,.2,.06);}
        }continue;
      }
      if(item.kind==='vanish'||item.kind==='lift'){
        const was=item.active;
        if(item.kind==='vanish'){item.active=(elapsed%1.8)<1.02;if(was&&!item.active){item.openedAt=elapsed;if(ball.support?.ramp===item.ramp||Math.abs(ball.x-item.x)<70&&Math.abs(ball.y-item.y)<60)contacts.add('vanish');if(ball.support===item.segment){ball.support=null;ball.vy=35;lastSupport=-10;}}}
        else {const dy=10*Math.sin(elapsed*3);item.segment.y1=item.baseY1+dy;item.segment.y2=item.baseY2+dy;if(ball.support===item.segment)contacts.add('lift');}
        continue;
      }
      if(item.kind==='booster'){
        if(!item.used&&ball.support?.ramp===item.ramp&&Math.abs(ball.x-item.x)<R+8){
          item.used=true;contacts.add('booster');events.push({type:'booster'});ball.vy=-310;ball.support=null;lastSupport=-10;beep(380,780,.14,.065);
        }
        continue;
      }
      if(item.triggeredAt===null){
        if(item.kind==='door'&&ball.support?.ramp===item.ramp&&
          (item.x-ball.x)*course.ramps[item.ramp].dir>0&&
          (item.x-ball.x)*course.ramps[item.ramp].dir<58)item.triggeredAt=elapsed;
        if(item.kind==='crumble'&&ball.support===item.segment)item.triggeredAt=elapsed;
      }
      if(item.active&&item.triggeredAt!==null&&elapsed-item.triggeredAt>=(item.kind==='door'?.28:.28)){
        item.active=false;item.openedAt=elapsed;contacts.add(item.kind);events.push({type:item.kind,x:item.x,y:item.y});
        if(ball.support===item.segment){ball.support=null;ball.vy=35;lastSupport=-10}
        beep(240,150,.12,.04);
      }
    }
  }
  function hits(hazard){if(['moving','saw','pendulum'].includes(hazard.type)){const h=hazardPosition(hazard);if(hazard.type!=='moving')return Math.hypot(ball.x-h.x,ball.y-h.y)<R+hazard.radius;const dx=Math.max(0,Math.abs(ball.x-h.x)-hazard.width/2),dy=Math.max(0,Math.abs(ball.y-h.y)-hazard.height/2);return dx*dx+dy*dy<R*R;}return Math.abs(ball.x-hazard.x)<hazard.width/2+R+24&&Math.abs(ball.y-hazard.y)<hazard.height+R+24&&triangles.get(hazard).some(circleTriangle)}
  function update(dt){
    elapsed+=dt;
    if(state==='landing'){
      landingElapsed+=dt;ball.vy+=GRAVITY*dt;
      ball.y=Math.min(course.goal.y+7-R,ball.y+ball.vy*dt);
      ball.x+=(course.goal.x+course.goal.width/2-ball.x)*Math.min(1,dt*3);
      if(landingElapsed>=.45)win();
      return;
    }
    if(state!=='playing')return;
    updateMechanisms();
    const previousX=ball.x,previousY=ball.y,previousBottom=ball.y+R;
    if(ball.support){
      const segment=ball.support,ramp=course.ramps[segment.ramp];
      if(!segmentActive(segment)){ball.support=null;ball.vy=35;lastSupport=-10}
    }
    if(ball.support){
      const segment=ball.support,ramp=course.ramps[segment.ramp];
      ball.vx=ramp.dir*speed(segment);ball.x+=ball.vx*dt;
      const edge=ramp.dir===1?segment.x2:segment.x1;
      if(ramp.dir===1?ball.x>=edge:ball.x<=edge){
        const next=course.segments.find(other=>segmentActive(other)&&other!==segment&&other.ramp===segment.ramp&&
          Math.abs((ramp.dir===1?other.x1:other.x2)-edge)<.1&&Math.abs(surface(other,edge)-surface(segment,edge))<((course.ramps[segment.ramp].kind==='lift')?11:.1));
        if(next){ball.support=next;ball.y=surface(next,ball.x)-R}
        else{
          ball.y=surface(segment,edge)-R;
          ball.vy=(segment.y2-segment.y1)/(segment.x2-segment.x1)*ball.vx;
          ball.support=null;lastSupport=elapsed;
        }
      }else ball.y=surface(segment,ball.x)-R;
    }else{
      ball.vy+=GRAVITY*dt;ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
      if(ball.vy>=0){
        let hit=null,best=Infinity;
        for(const segment of course.segments){
          if(!segmentActive(segment))continue;
          const before=previousBottom-surface(segment,previousX),after=ball.y+R-surface(segment,ball.x);
          if(before>3||after<0||after<=before)continue;
          const t=Math.max(0,-before/(after-before)),x=previousX+(ball.x-previousX)*t;
          if(t<=1&&t<best&&x>=segment.x1-.001&&x<=segment.x2+.001&&ball.x>=segment.x1-.01&&ball.x<=segment.x2+.01){hit=segment;best=t;}
        }
        if(hit){ball.y=surface(hit,ball.x)-R;ball.vy=0;ball.support=hit;ball.vx=course.ramps[hit.ramp].dir*speed(hit);lastSupport=elapsed;}
      }
    }
    if(!ball.support){
      for(const wall of course.walls){
        const before=(previousX+wall.dir*R-wall.x)*wall.dir;
        const after=(ball.x+wall.dir*R-wall.x)*wall.dir;
        if(ball.vx*wall.dir>0&&before<0&&after>=0&&(previousY+(ball.y-previousY)*(-before/(after-before)))+R>wall.y1&&(previousY+(ball.y-previousY)*(-before/(after-before)))-R<wall.y2){
          ball.x=wall.x-wall.dir*R;ball.vx=-ball.vx;contacts.add('wall');events.push({type:'wall'});beep(420,290,.09,.045);break;
        }
      }
    }
    const collision=course.hazards.find(hits);if(collision){lose(collision.type==='moving'?'movingHit':collision.type==='saw'?'sawHit':collision.type==='pendulum'?'pendulumHit':'spikes');return}
    if(ball.y+R>=course.goal.y){
      const t=Math.max(0,Math.min(1,(course.goal.y-previousBottom)/(ball.y+R-previousBottom||1))),gx=previousX+(ball.x-previousX)*t;
      if(gx>=course.goal.x&&gx<=course.goal.x+course.goal.width){
        if(course.mechanisms.some(m=>m.kind==='ring'&&!m.used)){lose('missingRing');return;}state='landing';landingElapsed=0;ball.vx=0;events.push({type:'finish'})}
      else lose('miss');
      return;
    }
    if(ball.x<-25||ball.x>W+25||ball.y>course.worldHeight+30)lose('out');
  }

 function step(){if(state!=='playing'&&state!=='landing')return;const x=ball.x,previous=ball.support;update(STEP);rotation+=(ball.x-x)/R;if(ball.support){visited.add(ball.support.ramp);if(ball.support.speed)contacts.add(ball.support.speed>ROLL_SPEED?'ice':'slow');if(course.ramps[ball.support.ramp].kind==='vanish')contacts.add('vanish');if(previous!==ball.support)events.push({type:'land'});}if(events.length>64)events.splice(0,events.length-64);}
 return {course,ball,step,jump,events,visited,contacts,get state(){return state},get elapsed(){return elapsed},get reason(){return reason},get jumps(){return jumpCount},get rotation(){return rotation},triangles:spikeTriangles,surface,hazardPosition};
 }
 return {create,W,H,R,ROLL_SPEED,GRAVITY,JUMP,STEP};
})();
