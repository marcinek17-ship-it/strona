(()=>{
  'use strict';
  const W=420,H=760,R=13,ROLL_SPEED=145,GRAVITY=1050,JUMP=-400;
  const $=id=>document.getElementById(id);
  const canvas=$('scene'),ctx=canvas.getContext('2d'),overlay=$('overlay');
  const copy={
    pl:{name:'Kulka w Dół',intro:'Spadaj po rampach, skacz nad kolcami i uważaj na ruchome oraz kruche odcinki toru.',dead:'Spróbuj ponownie',deadText:'Przeszkoda zatrzymała kulkę. Spróbuj jeszcze raz.',win:'Poziom ukończony!',winText:'Dobra robota! Następny tor już czeka.',play:'Graj',retry:'Jeszcze raz',next:'Następny poziom',level:'Poziom',hint:'Spacja, kliknięcie lub dotyk = skok'},
    en:{name:'Down Ball',intro:'Roll down the ramps, jump over spikes, and watch for moving or crumbling parts of the course.',dead:'Try again',deadText:'An obstacle stopped the ball. Give it another try.',win:'Level complete!',winText:'Nice work! The next course is ready.',play:'Play',retry:'Retry',next:'Next level',level:'Level',hint:'Space, click or tap = jump'}
  };
  let language='pl',soundEnabled=true,audioContext=null,level=1,maxUnlocked=1,course=DownBallLevels.get(1);
  let state='ready',elapsed=0,lastTime=0,lastSupport=-10,cameraY=0,landingElapsed=0;
  let ball={x:course.start.x,y:course.start.y,vx:0,vy:0,support:null};
  try{
    const saved=Number(localStorage.getItem('kulka-w-dol-level-v3'));
    if(Number.isSafeInteger(saved)&&saved>1)level=maxUnlocked=saved;
  }catch(_error){}
  try{soundEnabled=localStorage.getItem('kulka-w-dol-sound-v1')!=='off'}catch(_error){}
  course=DownBallLevels.get(level);ball.x=course.start.x;ball.y=course.start.y;

  function panel(title,message,button){$('title').textContent=title;$('message').textContent=message;$('play').textContent=button;overlay.hidden=false}
  function text(){
    const t=copy[language];document.documentElement.lang=language;
    $('level-label').textContent=t.level;$('level-number').textContent=level;$('hint').textContent=t.hint;
    $('picker-label').textContent=t.level;
    const picker=$('level-picker');
    picker.setAttribute('aria-label',language==='pl'?'Wybierz poziom':'Choose level');
    picker.innerHTML=Array.from({length:maxUnlocked},(_,index)=>`<option value="${index+1}">${index+1}</option>`).join('');
    picker.value=String(level);
    $('language').textContent=language==='pl'?'EN':'PL';
    $('language').setAttribute('aria-label',language==='pl'?'Switch to English':'Zmień na polski');
    $('sound').textContent=soundEnabled?'🔊':'🔇';$('sound').setAttribute('aria-pressed',String(soundEnabled));
    $('sound').setAttribute('aria-label',language==='pl'?(soundEnabled?'Wyłącz dźwięk':'Włącz dźwięk'):(soundEnabled?'Mute sound':'Turn on sound'));
    if(state==='ready')panel(t.name,t.intro,t.play);
    else if(state==='dead')panel(t.dead,t.deadText,t.retry);
    else if(state==='won')panel(t.win,t.winText,t.next);
  }
  function beep(from,to,duration,volume){
    if(!soundEnabled)return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    try{
      if(!audioContext)audioContext=new Audio();
      if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
      const time=audioContext.currentTime,osc=audioContext.createOscillator(),gain=audioContext.createGain();
      osc.type='triangle';osc.frequency.setValueAtTime(from,time);osc.frequency.exponentialRampToValueAtTime(to,time+duration);
      gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(volume,time+.015);gain.gain.exponentialRampToValueAtTime(.0001,time+duration);
      osc.connect(gain);gain.connect(audioContext.destination);osc.start(time);osc.stop(time+duration+.01);
      osc.onended=()=>{osc.disconnect();gain.disconnect()};
    }catch(_error){}
  }
  function start(){course=DownBallLevels.get(level);ball={x:course.start.x,y:course.start.y,vx:0,vy:0,support:null};elapsed=0;landingElapsed=0;lastSupport=-10;cameraY=0;state='playing';$('level-number').textContent=level;overlay.hidden=true;lastTime=performance.now()}
  function advance(){if(state==='landing')return;if(state==='won')level++;start()}
  function jump(){
    if(state==='landing')return;
    if(state!=='playing'){advance();return}
    if(!ball.support&&elapsed-lastSupport>.08)return;
    ball.vy=JUMP;ball.support=null;lastSupport=-10;beep(540,800,.1,.05);
  }
  function lose(){if(state!=='playing')return;state='dead';beep(320,130,.26,.09);text()}
  function win(){
    if(state!=='landing')return;
    state='won';beep(620,940,.2,.08);
    maxUnlocked=Math.max(maxUnlocked,level+1);
    try{localStorage.setItem('kulka-w-dol-level-v3',String(maxUnlocked))}catch(_error){}
    text();
  }
  function surface(segment,x){return segment.y1+(segment.y2-segment.y1)*(x-segment.x1)/(segment.x2-segment.x1)}
  function spikeTriangles(hazard){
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
      if(item.kind==='booster'){
        if(!item.used&&ball.support?.ramp===item.ramp&&Math.abs(ball.x-item.x)<R+8){
          item.used=true;ball.vy=-310;ball.support=null;lastSupport=-10;beep(380,780,.14,.065);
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
        item.active=false;item.openedAt=elapsed;
        if(ball.support===item.segment){ball.support=null;ball.vy=35;lastSupport=-10}
        beep(240,150,.12,.04);
      }
    }
  }
  function hits(hazard){return spikeTriangles(hazard).some(circleTriangle)}
  function update(dt){
    elapsed+=dt;
    if(state==='landing'){
      landingElapsed+=dt;ball.vy+=GRAVITY*dt;
      ball.y=Math.min(course.goal.y+7-R,ball.y+ball.vy*dt);
      ball.x+=(course.goal.x+course.goal.width/2-ball.x)*Math.min(1,dt*3);
      if(landingElapsed>=1)win();
      return;
    }
    if(state!=='playing')return;
    updateMechanisms();
    const previousX=ball.x,previousBottom=ball.y+R;
    if(ball.support){
      const segment=ball.support,ramp=course.ramps[segment.ramp];
      if(!segmentActive(segment)){ball.support=null;ball.vy=35;lastSupport=-10}
    }
    if(ball.support){
      const segment=ball.support,ramp=course.ramps[segment.ramp];
      ball.vx=ramp.dir*ROLL_SPEED;ball.x+=ball.vx*dt;
      const edge=ramp.dir===1?segment.x2:segment.x1;
      if(ramp.dir===1?ball.x>=edge:ball.x<=edge){
        const next=course.segments.find(other=>segmentActive(other)&&other!==segment&&other.ramp===segment.ramp&&
          Math.abs((ramp.dir===1?other.x1:other.x2)-edge)<.1&&Math.abs(surface(other,edge)-surface(segment,edge))<.1);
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
        for(const segment of course.segments){
          if(!segmentActive(segment))continue;
          if(ball.x<segment.x1||ball.x>segment.x2)continue;
          if(previousBottom<=surface(segment,previousX)+3&&ball.y+R>=surface(segment,ball.x)){
            ball.y=surface(segment,ball.x)-R;ball.vy=0;ball.support=segment;
            ball.vx=course.ramps[segment.ramp].dir*ROLL_SPEED;lastSupport=elapsed;
            break;
          }
        }
      }
    }
    if(!ball.support){
      for(const wall of course.walls){
        const before=(previousX+wall.dir*R-wall.x)*wall.dir;
        const after=(ball.x+wall.dir*R-wall.x)*wall.dir;
        if(ball.vx*wall.dir>0&&before<0&&after>=0&&ball.y+R>wall.y1&&ball.y-R<wall.y2){
          ball.x=wall.x-wall.dir*R;ball.vx=-ball.vx;beep(420,290,.09,.045);break;
        }
      }
    }
    if(course.hazards.some(hits)){lose();return}
    if(ball.y+R>=course.goal.y){
      if(ball.x>=course.goal.x-5&&ball.x<=course.goal.x+course.goal.width+5){state='landing';landingElapsed=0;ball.vx=0}
      else lose();
      return;
    }
    if(ball.x<-25||ball.x>W+25||ball.y>course.worldHeight+30)lose();
  }
  function background(){
    const sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#1c5560');sky.addColorStop(.55,'#1d4a52');sky.addColorStop(1,'#15333e');
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='#ffffff0b';ctx.lineWidth=1;
    for(let x=28;x<W;x+=42){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}
    for(let y=48-(cameraY%42);y<H;y+=42){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
    ctx.fillStyle='#b8e3d418';ctx.fillRect(0,0,18,H);ctx.fillRect(W-18,0,18,H);
  }
  function platforms(){
    for(const segment of course.segments){
      if(segment.y1-cameraY>H+30||segment.y2-cameraY<-30)continue;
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
      ctx.lineCap='round';ctx.strokeStyle='#d9dccb';ctx.lineWidth=10;
      ctx.beginPath();ctx.moveTo(segment.x1,segment.y1);ctx.lineTo(segment.x2,segment.y2);ctx.stroke();
      if(mechanism){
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
    ctx.fillStyle='#d9f6c6';ctx.textAlign='center';ctx.font='900 16px system-ui';ctx.fillText('★',goal.x+goal.width/2,goal.y-12);
  }
  function walls(){
    for(const wall of course.walls){
      ctx.lineCap='round';ctx.lineWidth=10;ctx.strokeStyle='#d9dccb';
      ctx.beginPath();ctx.moveTo(wall.x,wall.y1);ctx.lineTo(wall.x,wall.y2);ctx.stroke();
      ctx.strokeStyle='#546965';ctx.lineWidth=2;
      for(let y=wall.y1+13;y<wall.y2-8;y+=24){ctx.beginPath();ctx.moveTo(wall.x-wall.dir*5,y);ctx.lineTo(wall.x-wall.dir*10,y+5);ctx.lineTo(wall.x-wall.dir*5,y+10);ctx.stroke()}
    }
  }
  function hazards(){
    for(const hazard of course.hazards){
      if(hazard.y-cameraY<-35||hazard.y-cameraY>H+35)continue;
      if(hazard.type==='ceiling'){
        ctx.strokeStyle='#d9dccb';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(hazard.x-27,hazard.y);ctx.lineTo(hazard.x+27,hazard.y);ctx.stroke();
      }
      ctx.fillStyle='#d9dccb';
      for(const [a,b,c] of spikeTriangles(hazard)){
        ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y);ctx.closePath();ctx.fill();
      }
    }
    for(const mechanism of course.mechanisms){
      if(mechanism.kind!=='booster')continue;
      ctx.fillStyle=mechanism.used?'#8faaa0':'#d9dccb';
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
    ctx.fillStyle='#ffffffb0';ctx.beginPath();ctx.arc(-5,-6,3,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function draw(){
    cameraY=Math.max(0,Math.min(course.worldHeight-H,ball.y-230));
    background();ctx.save();ctx.translate(0,-cameraY);
    platforms();walls();hazards();drawBall();ctx.restore();
  }
  function frame(time){const dt=Math.min(.032,Math.max(0,(time-lastTime)/1000||0));lastTime=time;update(dt);draw();requestAnimationFrame(frame)}
  $('play').addEventListener('click',event=>{event.stopPropagation();advance()});
  $('level-picker').addEventListener('change',event=>{
    const selected=Number(event.target.value);
    if(!Number.isSafeInteger(selected)||selected<1||selected>maxUnlocked)return;
    level=selected;course=DownBallLevels.get(level);
    ball={x:course.start.x,y:course.start.y,vx:0,vy:0,support:null};
    state='ready';text();
  });
  $('language').addEventListener('click',event=>{event.stopPropagation();language=language==='pl'?'en':'pl';text()});
  $('sound').addEventListener('click',event=>{event.stopPropagation();soundEnabled=!soundEnabled;try{localStorage.setItem('kulka-w-dol-sound-v1',soundEnabled?'on':'off')}catch(_error){}text()});
  $('game').addEventListener('pointerdown',event=>{if(event.target.closest('button'))return;if(state==='playing'){event.preventDefault();jump()}});
  window.addEventListener('keydown',event=>{if(event.code!=='Space'&&event.code!=='ArrowUp')return;if(event.target===$('language')||event.target===$('sound'))return;event.preventDefault();if(!event.repeat)jump()});
  document.addEventListener('visibilitychange',()=>{lastTime=performance.now()});
  text();requestAnimationFrame(frame);
})();
