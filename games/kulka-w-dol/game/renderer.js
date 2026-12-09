const DownBallRenderer=(()=>{
 const {W,H,R,GRAVITY,JUMP}=DownBallPhysics;
 const themes=[['#1c5560','#1d4a52','#15333e'],['#234768','#203952','#16283e'],['#49386a','#382c52','#211e38'],['#705039','#4e372d','#2d2726'],['#28594b','#24483d','#19332e'],['#414c60','#303a4b','#222a39']];
 function render(ctx,sim,cameraY,particles=[],opts={}){
 const course=sim.course,ball=sim.ball,elapsed=sim.elapsed,surface=sim.surface,spikeTriangles=sim.triangles,finish=opts.finish||'FINISH',visibleH=opts.preview?course.worldHeight:H;
   function background(){
    const sky=ctx.createLinearGradient(0,0,0,H),colors=themes[Math.floor((course.number-1)/15)%themes.length];sky.addColorStop(0,colors[0]);sky.addColorStop(.55,colors[1]);sky.addColorStop(1,colors[2]);
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#ffffff0b';ctx.lineWidth=1;
    for(let x=28;x<W;x+=42){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}
    for(let y=48-(cameraY%42);y<H;y+=42){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
    ctx.fillStyle='#b8e3d418';ctx.fillRect(0,0,18,H);ctx.fillRect(W-18,0,18,H);
  }
  function platforms(){
    for(const segment of course.segments){
      if(Math.min(segment.y1,segment.y2)-cameraY>visibleH+30||Math.max(segment.y1,segment.y2)-cameraY<-30)continue;
      const mechanism=course.mechanisms.find(item=>item.segment===segment);
      if(mechanism&&!mechanism.active){
        const progress=Math.min(1,(elapsed-mechanism.openedAt)/.35);
        if(mechanism.kind==='door'){
          ctx.save();ctx.translate(segment.x1,segment.y1);ctx.rotate(progress*1.1);
          ctx.lineCap='round';ctx.strokeStyle='#d9dccb';ctx.lineWidth=10;
          ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(segment.x2-segment.x1,segment.y2-segment.y1);ctx.stroke();ctx.restore();
        }else if(progress<1){
          ctx.strokeStyle='#d9dccb';ctx.lineWidth=7;
          const middle=(segment.x1+segment.x2)/2,fall=progress*progress*75;
          ctx.beginPath();ctx.moveTo(segment.x1,segment.y1+fall);ctx.lineTo(middle-3,surface(segment,middle-3)+fall);ctx.stroke();
          ctx.beginPath();ctx.moveTo(middle+3,surface(segment,middle+3)+fall+8);ctx.lineTo(segment.x2,segment.y2+fall+8);ctx.stroke();
        }
        continue;
      }
      ctx.lineCap='round';ctx.strokeStyle='#071d2990';ctx.lineWidth=15;
      ctx.beginPath();ctx.moveTo(segment.x1,segment.y1+4);ctx.lineTo(segment.x2,segment.y2+4);ctx.stroke();
      ctx.strokeStyle=mechanism?(mechanism.kind==='door'?'#75c6e8':'#d7ad77'):'#dce5da';ctx.lineWidth=10;
      ctx.beginPath();ctx.moveTo(segment.x1,segment.y1);ctx.lineTo(segment.x2,segment.y2);ctx.stroke();
      ctx.strokeStyle='#ffffff75';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(segment.x1,segment.y1-3);ctx.lineTo(segment.x2,segment.y2-3);ctx.stroke();
      if(mechanism){
        if(mechanism.triggeredAt!==null){const p=Math.max(0,1-(elapsed-mechanism.triggeredAt)/.28);ctx.strokeStyle='#ffcb6e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(segment.x1,segment.y1+7);ctx.lineTo(segment.x1+(segment.x2-segment.x1)*p,segment.y1+(segment.y2-segment.y1)*p+7);ctx.stroke();}
        ctx.fillStyle='#324a48';
        ctx.beginPath();ctx.arc(segment.x1,segment.y1,2.4,0,Math.PI*2);ctx.arc(segment.x2,segment.y2,2.4,0,Math.PI*2);ctx.fill();
        if(mechanism.kind==='crumble'){
          const center=(segment.x1+segment.x2)/2,base=surface(segment,center);
          ctx.strokeStyle=mechanism.triggeredAt===null?'#52635b':'#b95d38';ctx.lineWidth=2;
          ctx.beginPath();ctx.moveTo(center-9,base-3);ctx.lineTo(center-3,base+2);
          ctx.lineTo(center+1,base-3);ctx.lineTo(center+5,base+2);
          ctx.lineTo(center+10,base-2);ctx.stroke();
        }
      }
    }
    const goal=course.goal;
    ctx.strokeStyle='#82d5a9';ctx.lineWidth=11;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(goal.x,goal.y-12);ctx.lineTo(goal.x+17,goal.y+7);ctx.lineTo(goal.x+goal.width-17,goal.y+7);ctx.lineTo(goal.x+goal.width,goal.y-12);ctx.stroke();
    ctx.fillStyle='#d9f6c6';ctx.textAlign='center';ctx.font='900 16px system-ui';ctx.fillText('★ '+finish,goal.x+goal.width/2,goal.y-17);
  }
  function walls(){
    for(const wall of course.walls){
      if(wall.y1-cameraY>visibleH+30||wall.y2-cameraY<-30)continue;
      ctx.lineCap='round';ctx.lineWidth=10;ctx.strokeStyle='#d9dccb';
      ctx.beginPath();ctx.moveTo(wall.x,wall.y1);ctx.lineTo(wall.x,wall.y2);ctx.stroke();
      ctx.strokeStyle='#546965';ctx.lineWidth=2;
      for(let y=wall.y1+13;y<wall.y2-8;y+=24){ctx.beginPath();ctx.moveTo(wall.x-wall.dir*5,y);ctx.lineTo(wall.x-wall.dir*10,y+5);ctx.lineTo(wall.x-wall.dir*5,y+10);ctx.stroke()}
    }
  }
  function hazards(){
    for(const hazard of course.hazards){
      if(hazard.y-cameraY<-35||hazard.y-cameraY>visibleH+35)continue;
      if(hazard.type==='ceiling'){
        ctx.strokeStyle='#d9dccb';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(hazard.x-27,hazard.y);ctx.lineTo(hazard.x+27,hazard.y);ctx.stroke();
      }
      ctx.fillStyle=hazard.type==='ceiling'?'#ff8b9b':'#ff716b';ctx.strokeStyle='#ffc1aa';ctx.lineWidth=1;
      for(const [a,b,c] of spikeTriangles(hazard)){
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();ctx.fill();ctx.stroke();
      }
    }
    for(const mechanism of course.mechanisms){
      if(mechanism.kind!=='booster'||mechanism.y-cameraY<-40||mechanism.y-cameraY>visibleH+40)continue;
      ctx.fillStyle=mechanism.used?'#8faaa0':'#72f0bc';
      ctx.beginPath();ctx.arc(mechanism.x,mechanism.y-4,9,Math.PI,0);ctx.fill();
      ctx.strokeStyle='#4b6863';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(mechanism.x-4,mechanism.y-3);ctx.lineTo(mechanism.x,mechanism.y-9);ctx.lineTo(mechanism.x+4,mechanism.y-3);ctx.stroke();
    }
  }
  function drawBall(){
    ctx.save();ctx.translate(ball.x,ball.y);
    const gradient=ctx.createRadialGradient(-5,-6,2,0,0,17);
    gradient.addColorStop(0,'#fff6b8');gradient.addColorStop(.5,'#ffcb59');gradient.addColorStop(1,'#df8a3c');
    ctx.fillStyle=gradient;ctx.strokeStyle='#8c542d';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,R,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#ffffffb0';ctx.beginPath();ctx.arc(-5,-6,3,0,Math.PI*2);ctx.fill();ctx.rotate(sim.rotation);ctx.strokeStyle='#a46b3790';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,R-3,-.8,.8);ctx.stroke();ctx.beginPath();ctx.arc(0,0,R-3,Math.PI-.8,Math.PI+.8);ctx.stroke();ctx.restore();
  }

 background();ctx.save();
 if(opts.preview){const z=Math.min(W/W,H/course.worldHeight);ctx.translate((W-W*z)/2,0);ctx.scale(z,z);cameraY=0;}
 else ctx.translate(0,-cameraY);
 platforms();walls();hazards();
 if(sim.state!=='dead'||opts.preview)drawBall();
 for(const p of particles){ctx.save();ctx.globalAlpha=Math.max(0,p.life/p.max);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);ctx.fill();ctx.restore();}
 if(opts.hitboxes){ctx.strokeStyle='#9cfbbf';ctx.lineWidth=1;ctx.beginPath();ctx.arc(ball.x,ball.y,R,0,Math.PI*2);ctx.stroke();for(const h of course.hazards)for(const tr of spikeTriangles(h)){ctx.beginPath();ctx.moveTo(tr[0].x,tr[0].y);ctx.lineTo(tr[1].x,tr[1].y);ctx.lineTo(tr[2].x,tr[2].y);ctx.closePath();ctx.stroke();}}
 if(opts.trajectory){ctx.strokeStyle='#9ef3ff';ctx.setLineDash([4,5]);ctx.beginPath();ctx.moveTo(ball.x,ball.y);for(let t=.04;t<=.8;t+=.04)ctx.lineTo(ball.x+ball.vx*t,ball.y+JUMP*t+GRAVITY*t*t/2);ctx.stroke();ctx.setLineDash([]);}
 ctx.restore();
 }
 return {render};
})();