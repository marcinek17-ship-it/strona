(()=>{
  'use strict';
  const W=420,H=680,GROUND=610,BIRD_X=112,RADIUS=16,PIPE_WIDTH=76,PIPE_SPACING=245;
  const GRAVITY=1050,FLAP=-350,PIPE_SPEED=170,PIPE_GAP=195;
  const canvas=document.getElementById('scene'),ctx=canvas.getContext('2d');
  const root=document.getElementById('game'),overlay=document.getElementById('overlay');
  const $=id=>document.getElementById(id);
  const copy={pl:{title:'Ptasi Lot',intro:'Omijaj przeszkody i leć jak najdalej.',over:'Koniec lotu!',record:'Nowy rekord!',play:'Graj',again:'Graj ponownie',score:'Wynik',best:'Rekord',hint:'Spacja lub dotknięcie ekranu = podskok'},en:{title:'Bird Flight',intro:'Dodge obstacles and fly as far as you can.',over:'Flight over!',record:'New record!',play:'Play',again:'Play again',score:'Score',best:'Best',hint:'Space or tap = flap'}};
  let language='pl',state='ready',score=0,best=0,newRecord=false,birdY=H*.43,velocity=0,pipes=[],elapsed=0,lastTime=0,wingPhase=0,sceneShift=0;
  let audioContext=null,soundEnabled=true;
  try{best=Number(localStorage.getItem('ptasi-lot-best-v1'))||0}catch(_error){}
  try{soundEnabled=localStorage.getItem('ptasi-lot-sound-v1')!=='off'}catch(_error){}
  function setText(){const t=copy[language];document.documentElement.lang=language;$('score-label').textContent=t.score;$('best-label').textContent=t.best;$('result-score-label').textContent=t.score;$('result-best-label').textContent=t.best;$('hint').textContent=t.hint;$('language').textContent=language==='pl'?'EN':'PL';$('language').setAttribute('aria-label',language==='pl'?'Switch to English':'Zmień na polski');$('sound').textContent=soundEnabled?'🔊':'🔇';$('sound').setAttribute('aria-pressed',String(soundEnabled));$('sound').setAttribute('aria-label',language==='pl'?(soundEnabled?'Wyłącz dźwięk':'Włącz dźwięk'):(soundEnabled?'Mute sound':'Turn on sound'));$('score').textContent=score;$('best').textContent=best;$('result-score').textContent=score;$('result-best').textContent=best;if(state==='ready')showOverlay(t.title,t.intro,t.play,false);else if(state==='over')showOverlay(t.over,newRecord?t.record:'',t.again,true)}
  function showOverlay(title,message,button,showResults){$('title').textContent=title;$('message').textContent=message;$('message').classList.toggle('new-record',showResults&&newRecord);$('play').textContent=button;$('results').hidden=!showResults;overlay.hidden=false}
  function tone(from,to,duration,kind,volume,delay=0){
    if(!soundEnabled)return;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    try{
      if(!audioContext)audioContext=new Audio();
      if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});
      const startAt=audioContext.currentTime+delay;
      const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();
      oscillator.type=kind;
      oscillator.frequency.setValueAtTime(from,startAt);
      oscillator.frequency.exponentialRampToValueAtTime(to,startAt+duration);
      gain.gain.setValueAtTime(0.0001,startAt);
      gain.gain.exponentialRampToValueAtTime(volume,startAt+.012);
      gain.gain.exponentialRampToValueAtTime(0.0001,startAt+duration);
      oscillator.connect(gain);gain.connect(audioContext.destination);
      oscillator.start(startAt);oscillator.stop(startAt+duration+.01);
      oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
    }catch(_error){}
  }
  function sound(name){
    if(name==='flap')tone(520,780,.09,'triangle',.055);
    else if(name==='point'){tone(720,930,.09,'sine',.065);tone(950,1180,.11,'sine',.045,.085)}
    else if(name==='fail'){tone(300,155,.26,'triangle',.09);tone(180,105,.24,'sine',.045,.11)}
  }
  function start(){score=0;newRecord=false;elapsed=0;sceneShift=0;birdY=H*.43;velocity=FLAP*.8;pipes=[];state='playing';$('score').textContent='0';overlay.hidden=true;lastTime=performance.now();sound('flap')}
  function flap(){if(state==='ready'||state==='over'){start();return}velocity=FLAP;wingPhase=0;sound('flap')}
  function end(){if(state!=='playing')return;state='over';sound('fail');const t=copy[language];newRecord=score>best;if(newRecord){best=score;try{localStorage.setItem('ptasi-lot-best-v1',String(best))}catch(_error){}}$('best').textContent=best;$('result-score').textContent=score;$('result-best').textContent=best;showOverlay(t.over,newRecord?t.record:'',t.again,true)}
  function addPipe(){const previous=pipes[pipes.length-1],previousCenter=previous?previous.top+previous.gap/2:GROUND*.48;const min=88+PIPE_GAP/2,max=GROUND-88-PIPE_GAP/2;const center=Math.max(min,Math.min(max,previousCenter+(Math.random()-.5)*190));pipes.push({x:W+30,top:center-PIPE_GAP/2,gap:PIPE_GAP,passed:false})}
  function hitsPipe(pipe){const left=pipe.x,right=pipe.x+PIPE_WIDTH;if(BIRD_X+RADIUS<=left||BIRD_X-RADIUS>=right)return false;return birdY-RADIUS<pipe.top||birdY+RADIUS>pipe.top+pipe.gap}
  function update(dt){elapsed+=dt;wingPhase+=dt*13;sceneShift+=dt*28;if(state!=='playing')return;velocity+=GRAVITY*dt;birdY+=velocity*dt;if(pipes.length===0||pipes[pipes.length-1].x<W+30-PIPE_SPACING)addPipe();for(const pipe of pipes){pipe.x-=PIPE_SPEED*dt;if(!pipe.passed&&pipe.x+PIPE_WIDTH<BIRD_X){pipe.passed=true;score++;$('score').textContent=score;sound('point')}if(hitsPipe(pipe)){end();break}}pipes=pipes.filter(pipe=>pipe.x+PIPE_WIDTH>-10);if(birdY+RADIUS>=GROUND||birdY-RADIUS<=0){birdY=Math.min(GROUND-RADIUS,Math.max(RADIUS,birdY));end()}}
  function cloud(x,y,size){ctx.fillStyle='#e7fcf5b5';ctx.beginPath();ctx.ellipse(x,y,size*.55,size*.3,0,0,Math.PI*2);ctx.ellipse(x-size*.32,y+size*.12,size*.37,size*.24,0,0,Math.PI*2);ctx.ellipse(x+size*.3,y+size*.12,size*.4,size*.23,0,0,Math.PI*2);ctx.fill()}
  function background(){const sky=ctx.createLinearGradient(0,0,0,GROUND);sky.addColorStop(0,'#61b8d5');sky.addColorStop(.7,'#a5e2d9');sky.addColorStop(1,'#daf0c3');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);ctx.fillStyle='#ffecaa';ctx.beginPath();ctx.arc(338,105,43,0,Math.PI*2);ctx.fill();for(let i=0;i<5;i++){const x=((i*138-sceneShift*.7)%(W+180)+W+180)%(W+180)-75;cloud(x,95+i%3*72,45+i%2*17)}ctx.fillStyle='#7cc5a8';ctx.beginPath();ctx.moveTo(0,GROUND);for(let x=0;x<=W+20;x+=10)ctx.lineTo(x,GROUND-75-Math.sin((x+sceneShift*.9)*.018)*22-Math.sin(x*.038)*9);ctx.lineTo(W,GROUND);ctx.fill();ctx.fillStyle='#4b9e8d';ctx.beginPath();ctx.moveTo(0,GROUND);for(let x=0;x<=W+20;x+=10)ctx.lineTo(x,GROUND-34-Math.sin((x+sceneShift*1.3)*.024)*17);ctx.lineTo(W,GROUND);ctx.fill();ctx.fillStyle='#d3a86b';ctx.fillRect(0,GROUND,W,H-GROUND);ctx.fillStyle='#e9c78e';ctx.fillRect(0,GROUND,W,8);ctx.fillStyle='#b88a55';for(let x=-(sceneShift*2%30);x<W;x+=30)ctx.fillRect(x,GROUND+26,15,4)}
  function pillar(x,y,height,capAtBottom){if(height<=0)return;const body=ctx.createLinearGradient(x,0,x+PIPE_WIDTH,0);body.addColorStop(0,'#246f75');body.addColorStop(.18,'#5bb1a5');body.addColorStop(.52,'#318b88');body.addColorStop(1,'#1d5e66');ctx.fillStyle=body;ctx.fillRect(x,y,PIPE_WIDTH,height);ctx.fillStyle='#b2e0ba55';ctx.fillRect(x+12,y,7,height);ctx.fillStyle='#164c56';ctx.fillRect(x+PIPE_WIDTH-9,y,9,height);const capY=capAtBottom?y+height-18:y;ctx.fillStyle='#1f6970';ctx.fillRect(x-7,capY,PIPE_WIDTH+14,18);ctx.fillStyle='#78bdad';ctx.fillRect(x-7,capY,PIPE_WIDTH+14,5);ctx.fillStyle='#14444e';ctx.fillRect(x-7,capY+14,PIPE_WIDTH+14,4)}
  function bird(){
    const angle=state==='playing'?Math.max(-.35,Math.min(1.05,velocity/440)):-.1;
    ctx.save();
    ctx.translate(BIRD_X,birdY+(state==='ready'?Math.sin(elapsed*3)*6:0));
    ctx.rotate(angle);

    // Ogon i czubek nadają sylwetce kształt ptaka także przy małym ekranie.
    ctx.fillStyle='#d87538';
    ctx.beginPath();ctx.moveTo(-14,-3);ctx.lineTo(-25,-9);ctx.lineTo(-21,1);ctx.lineTo(-25,7);ctx.lineTo(-13,6);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(-8,-12);ctx.lineTo(-11,-22);ctx.lineTo(-4,-16);ctx.lineTo(-1,-23);ctx.lineTo(2,-14);ctx.closePath();ctx.fill();

    const body=ctx.createLinearGradient(-14,-14,14,16);
    body.addColorStop(0,'#ffe690');body.addColorStop(.55,'#ffca55');body.addColorStop(1,'#e9983e');
    ctx.fillStyle=body;ctx.strokeStyle='#84512f';ctx.lineWidth=2;
    ctx.beginPath();ctx.ellipse(0,0,18,15,-.08,0,Math.PI*2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff0c4';ctx.beginPath();ctx.ellipse(4,8,9,4,-.14,0,Math.PI*2);ctx.fill();

    // Skrzydło obraca się wokół nasady zamiast zmieniać kształt całego ptaka.
    ctx.save();ctx.translate(-5,1);ctx.rotate(Math.cos(wingPhase)*.55);
    ctx.fillStyle='#e9763f';ctx.strokeStyle='#a75231';ctx.lineWidth=1.6;
    ctx.beginPath();ctx.moveTo(4,-2);ctx.quadraticCurveTo(-10,-13,-16,-7);ctx.quadraticCurveTo(-18,1,-9,10);ctx.quadraticCurveTo(0,12,5,5);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle='#ffc06b';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(-12,-1);ctx.quadraticCurveTo(-6,4,-1,5);ctx.stroke();ctx.restore();

    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(8,-6,5.7,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#183d4b';ctx.beginPath();ctx.arc(10,-6,2.7,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(10.8,-7,1,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#ef733d';ctx.strokeStyle='#9d4b2d';ctx.lineWidth=1.3;
    ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(26,4);ctx.lineTo(14,8);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.restore();
  }
  function draw(){background();for(const pipe of pipes){pillar(pipe.x,0,pipe.top,true);pillar(pipe.x,pipe.top+pipe.gap,GROUND-pipe.top-pipe.gap,false)}bird()}
  function frame(time){const dt=Math.min(.032,Math.max(0,(time-lastTime)/1000||0));lastTime=time;update(dt);draw();requestAnimationFrame(frame)}
  $('play').addEventListener('click',event=>{event.stopPropagation();start()});$('language').addEventListener('click',event=>{event.stopPropagation();language=language==='pl'?'en':'pl';setText()});$('sound').addEventListener('click',event=>{event.stopPropagation();soundEnabled=!soundEnabled;try{localStorage.setItem('ptasi-lot-sound-v1',soundEnabled?'on':'off')}catch(_error){}setText()});root.addEventListener('pointerdown',event=>{if(event.target.closest('button'))return;if(state==='playing'){event.preventDefault();flap()}});window.addEventListener('keydown',event=>{if(event.code!=='Space'&&event.code!=='ArrowUp')return;if(event.target===$('language')||event.target===$('sound'))return;event.preventDefault();if(event.repeat)return;flap()});document.addEventListener('visibilitychange',()=>{lastTime=performance.now()});setText();requestAnimationFrame(frame);
})();
